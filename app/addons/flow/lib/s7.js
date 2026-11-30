/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — DOM-free library: its literals are protocol data and developer messages. */
/**
 * s7.js — the plant's side of a Siemens S7 conversation (0.12 TW.14; owner chose S7 2026-11-06). The model answers as an S7 partner station: a PLC (or a
 * PLC tool) connects, sets up communication and reads or writes variables (S7 "PUT/GET"), as it would with another CPU. No network in it: the bytes of
 * one TPKT frame come in, the bytes of the answer go out. The socket is Studio's (desktop-shell plc.rs, TPKT framing); the model side is plc.js, so S7
 * and Modbus TCP see the very same signals.
 *
 * Source. Every field layout and code below is taken from Apache PLC4X's machine-readable S7 description, Apache-2.0:
 *   protocols/s7/src/main/resources/protocols/s7/s7.mspec at apache/plc4x commit 32b77c96fe6984d1982bd556a5ac481493fdcf73 (read 2026-11-29)
 *   (types TPKTPacket, COTPPacket, COTPParameter, COTPTpduSize, S7Message, S7Parameter, S7VarRequestParameterItem, S7AddressAny, S7VarPayloadDataItem,
 *   S7VarPayloadStatusItem; enums TransportSize (the `code` column is what goes on the wire), DataTransportSize, DataTransportErrorCode, MemoryArea).
 * Nothing here is from Siemens documents, Snap7, libnodave or the Wireshark dissector, and nothing was written from memory.
 *
 *   createS7({ plc, pdu = 480 }) → { handle(frame) → Uint8Array | null, map: s7Map(plc.map) }     plc = createPlc(…) of plc.js
 *   s7Map(map) → [{ area: 'I'|'Q'|'DB1', address: 'I0.0' | 'Q0.0' | 'DB1.DBW0', write, element, label }]      s7Csv(rows) → CSV for the PLC programmer
 *
 * What is mapped (the same points as Modbus, laid out the S7 way):
 *   inputs  I (area 0x81)   bit k = discrete input k: I0.0 is discrete input 0, I0.7 is 7, I1.0 is 8. Read only.
 *   outputs Q (area 0x82)   bit k = coil k (a gate's open command): Q0.0 is coil 0. Read and write.
 *   DB1     (area 0x84)     word k = input register k, big-endian, at byte 2k: DB1.DBW0 = model seconds (low 16 bits). Read only.
 * Anything else is answered per item with the description's return codes: an address past the end or a bit address on a byte read = INVALID_ADDRESS
 * (0x05), another DB = NOT_FOUND (0x0A), a write to I or DB1 (or any write while writes are off) = ACCESS_DENIED (0x03), a type other than BOOL, BYTE, CHAR,
 * WORD, INT, DWORD, DINT, REAL, or BOOL with more than one element = DATA_TYPE_NOT_SUPPORTED (0x06). A frame that is not TPKT + COTP + S7 as described gets
 * no answer, as on a real device. User data (CPU functions, SZL, alarms) is not answered.
 */
import { FC, request } from './plc.js';

export const TPKT_VERSION = 0x03;
export const COTP = { DATA: 0xf0, CR: 0xe0, CC: 0xd0, DR: 0x80, DC: 0xc0 };
export const COTP_PARAM = { TPDU_SIZE: 0xc0, CALLING_TSAP: 0xc1, CALLED_TSAP: 0xc2 };
export const TPDU_SIZE = { 0x07: 128, 0x08: 256, 0x09: 512, 0x0a: 1024, 0x0b: 2048, 0x0c: 4096, 0x0d: 8192 };
export const S7_ID = 0x32;
export const MSG = { REQUEST: 0x01, ACK: 0x02, ACK_DATA: 0x03, USER_DATA: 0x07 };
export const FN = { SETUP: 0xf0, READ: 0x04, WRITE: 0x05 };
export const AREA = { I: 0x81, Q: 0x82, M: 0x83, DB: 0x84 };
/** TransportSize, by its wire code: bytes per element (0 = a bit) and the DataTransportSize the answer carries. */
export const TS = {
  0x01: { name: 'BOOL', bytes: 0, dts: 0x03 }, 0x02: { name: 'BYTE', bytes: 1, dts: 0x04 }, 0x03: { name: 'CHAR', bytes: 1, dts: 0x09 },
  0x04: { name: 'WORD', bytes: 2, dts: 0x04 }, 0x05: { name: 'INT', bytes: 2, dts: 0x05 }, 0x06: { name: 'DWORD', bytes: 4, dts: 0x04 },
  0x07: { name: 'DINT', bytes: 4, dts: 0x05 }, 0x08: { name: 'REAL', bytes: 4, dts: 0x07 },
};
/** DataTransportSize: true = the payload's length field counts bits (BIT, BYTE_WORD_DWORD, INTEGER), false = bytes. */
export const DTS_BITS = { 0x00: false, 0x03: true, 0x04: true, 0x05: true, 0x06: false, 0x07: false, 0x09: false };
export const RC = { OK: 0xff, ACCESS_DENIED: 0x03, INVALID_ADDRESS: 0x05, TYPE_NOT_SUPPORTED: 0x06, NOT_FOUND: 0x0a };
export const MAX_ITEMS = 20;
export const MAX_FRAME = 1024;

const be16 = (b, o) => (b[o] << 8) | b[o + 1];
const bitName = (area, k) => `${area}${k >> 3}.${k & 7}`;
const q = (s) => (/[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);

/** The S7 address list for the same points plc.js maps for Modbus. */
export function s7Map(map) {
  const rows = [];
  for (const p of map.di) rows.push({ area: 'I', address: bitName('I', p.address), write: false, element: p.element || '', label: p.label });
  for (const p of map.coils) rows.push({ area: 'Q', address: bitName('Q', p.address), write: true, element: p.element || '', label: p.label });
  for (const p of map.ir) rows.push({ area: 'DB1', address: `DB1.DBW${2 * p.address}`, write: false, element: p.element || '', label: p.label });
  return rows;
}
export function s7Csv(rows) {
  const out = [['area', 'address', 'access', 'element', 'meaning']];
  for (const r of rows) out.push([r.area, r.address, r.write ? 'read and write' : 'read', r.element, r.label]);
  return out.map((r) => r.map((c) => q(String(c))).join(',')).join('\r\n') + '\r\n';
}

/** One TPKT frame around a COTP header (its bytes after the length indicator) and an optional S7 message. */
function tpkt(cotpRest, s7 = null) {
  const n = 4 + 1 + cotpRest.length + (s7 ? s7.length : 0), f = new Uint8Array(n);
  f[0] = TPKT_VERSION; f[1] = 0; f[2] = n >> 8; f[3] = n & 255; f[4] = cotpRest.length; f.set(cotpRest, 5);
  if (s7) f.set(s7, 5 + cotpRest.length);
  return f;
}
/** An S7 ack-data message: header (12 bytes, error class/code 0) + parameter + payload. */
function ackData(ref, param, payload) {
  const m = new Uint8Array(12 + param.length + payload.length);
  m[0] = S7_ID; m[1] = MSG.ACK_DATA; m[4] = ref >> 8; m[5] = ref & 255;
  m[6] = param.length >> 8; m[7] = param.length & 255; m[8] = payload.length >> 8; m[9] = payload.length & 255;
  m.set(param, 12); m.set(payload, 12 + param.length);
  return m;
}

/** An S7AddressAny item (12 bytes from `o`): { ts, count, db, area, byte, bit } | null when it is not that syntax. */
export function readItem(b, o) {
  if (b[o] !== 0x12 || b[o + 1] !== 10 || b[o + 2] !== 0x10) return null;
  const addr = (b[o + 9] << 16) | (b[o + 10] << 8) | b[o + 11];
  return { ts: b[o + 3], count: be16(b, o + 4), db: be16(b, o + 6), area: b[o + 8], byte: (addr >> 3) & 0xffff, bit: addr & 7 };
}

export function createS7({ plc, pdu = 480 } = {}) {
  if (!plc || !plc.map || typeof plc.values !== 'function') throw new Error('createS7 needs the plant from plc.js createPlc');
  const map = s7Map(plc.map);
  const PDU = Math.max(240, Math.min(960, pdu));

  /** The bytes of an area now: I = the discrete inputs packed 8 to a byte, Q = the coils, DB1 = the input registers big-endian. */
  function image(area, db) {
    plc.refresh();
    const v = plc.values();
    const pack = (bits) => { const o = new Uint8Array(Math.ceil(bits.length / 8)); bits.forEach((x, k) => { if (x) o[k >> 3] |= 1 << (k & 7); }); return o; };
    if (area === AREA.I) return { bytes: pack(v.di), bits: v.di.length };
    if (area === AREA.Q) return { bytes: pack(v.coils), bits: v.coils.length };
    if (area === AREA.DB && db === 1) { const o = new Uint8Array(v.ir.length * 2); v.ir.forEach((x, k) => { o[2 * k] = x >> 8; o[2 * k + 1] = x & 255; }); return { bytes: o, bits: o.length * 8 }; }
    return null;
  }
  /** Why an item cannot be served (a return code), or null when it can. */
  function check(it, write) {
    const ts = TS[it.ts];
    if (!ts || (ts.bytes === 0 && it.count !== 1) || it.count < 1) return RC.TYPE_NOT_SUPPORTED;
    if (it.area === AREA.DB && it.db !== 1) return RC.NOT_FOUND;
    if (![AREA.I, AREA.Q, AREA.DB].includes(it.area)) return RC.INVALID_ADDRESS;
    if (ts.bytes > 0 && it.bit !== 0) return RC.INVALID_ADDRESS;
    const img = image(it.area, it.db);
    if (!img) return RC.INVALID_ADDRESS;
    const lastBit = ts.bytes === 0 ? it.byte * 8 + it.bit : (it.byte + it.count * ts.bytes) * 8 - 1;
    if (lastBit >= (ts.bytes === 0 ? img.bits : img.bytes.length * 8)) return RC.INVALID_ADDRESS;
    if (write && it.area !== AREA.Q) return RC.ACCESS_DENIED;
    return null;
  }
  function readOne(it) {
    const rc = check(it, false); if (rc) return { rc };
    const ts = TS[it.ts], img = image(it.area, it.db);
    if (ts.bytes === 0) return { rc: RC.OK, dts: ts.dts, data: Uint8Array.of((img.bytes[it.byte] >> it.bit) & 1) };
    return { rc: RC.OK, dts: ts.dts, data: img.bytes.slice(it.byte, it.byte + it.count * ts.bytes) };
  }
  /** Set coil k through plc.js (its own checks and its writes switch). → true when the plant took it. */
  const setCoil = (k, on) => { const r = plc.handle(request(FC.WRITE_COIL, [k >> 8, k & 255, on ? 0xff : 0, 0], { unit: plc.unit || 1 })); return !!r && r[7] === FC.WRITE_COIL; };
  function writeOne(it, dts, data) {
    const rc = check(it, true); if (rc) return rc;
    const ts = TS[it.ts], img = image(it.area, it.db);
    if (ts.bytes === 0) { if (data.length !== 1) return RC.TYPE_NOT_SUPPORTED; return setCoil(it.byte * 8 + it.bit, data[0] & 1) ? RC.OK : RC.ACCESS_DENIED; }
    if (data.length !== it.count * ts.bytes) return RC.TYPE_NOT_SUPPORTED;
    // a byte-wide write touches eight coils at a time; bits past the last coil must stay 0 (there is nothing there)
    for (let k = 0; k < data.length * 8; k++) { const on = (data[k >> 3] >> (k & 7)) & 1, idx = it.byte * 8 + k; if (idx >= img.bits && on) return RC.INVALID_ADDRESS; }
    for (let k = 0; k < data.length * 8; k++) { const idx = it.byte * 8 + k; if (idx < img.bits && !setCoil(idx, (data[k >> 3] >> (k & 7)) & 1)) return RC.ACCESS_DENIED; }
    return RC.OK;
  }

  /** One S7 request message (from its first byte) → the S7 answer message, or null. */
  function s7(m) {
    if (m.length < 10 || m[0] !== S7_ID || m[1] !== MSG.REQUEST) return null;
    const ref = be16(m, 4), pl = be16(m, 6), dl = be16(m, 8);
    if (10 + pl + dl !== m.length || pl < 1) return null;
    const P = m.subarray(10, 10 + pl), D = m.subarray(10 + pl);
    if (P[0] === FN.SETUP) {
      if (pl !== 8) return null;
      const amq = (o) => Math.max(1, Math.min(8, be16(P, o))), neg = Math.max(240, Math.min(PDU, be16(P, 6)));
      const a1 = amq(2), a2 = amq(4);
      return ackData(ref, Uint8Array.of(FN.SETUP, 0, a1 >> 8, a1 & 255, a2 >> 8, a2 & 255, neg >> 8, neg & 255), new Uint8Array(0));
    }
    if (P[0] === FN.READ || P[0] === FN.WRITE) {
      const n = P[1];
      if (n < 1 || n > MAX_ITEMS || pl !== 2 + 12 * n) return null;
      const items = [];
      for (let i = 0; i < n; i++) { const it = readItem(P, 2 + 12 * i); if (!it) return null; items.push(it); }
      if (P[0] === FN.READ) {
        if (dl !== 0) return null;
        const parts = []; let size = 12 + 2;
        items.forEach((it, i) => {
          let r = readOne(it);
          const len = r.rc === RC.OK ? 4 + r.data.length + (i < n - 1 && r.data.length % 2 ? 1 : 0) : 4;
          if (r.rc === RC.OK && size + len > PDU) r = { rc: RC.INVALID_ADDRESS };   // does not fit the agreed PDU: said per item
          const bytes = r.rc === RC.OK ? r.data.length : 0, lenField = r.rc === RC.OK ? (DTS_BITS[r.dts] ? (r.dts === 0x03 ? 1 : bytes * 8) : bytes) : 0;
          const part = new Uint8Array(4 + bytes + (r.rc === RC.OK && i < n - 1 && bytes % 2 ? 1 : 0));
          part[0] = r.rc; part[1] = r.rc === RC.OK ? r.dts : 0; part[2] = lenField >> 8; part[3] = lenField & 255;
          if (bytes) part.set(r.data, 4);
          parts.push(part); size += part.length;
        });
        const payload = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parts) { payload.set(p, o); o += p.length; }
        return ackData(ref, Uint8Array.of(FN.READ, n), payload);
      }
      // write: one data item per address item, in order
      const codes = []; let o = 0;
      for (let i = 0; i < n; i++) {
        if (o + 4 > D.length) return null;
        const dts = D[o + 1], lenField = be16(D, o + 2), bits = DTS_BITS[dts];
        if (bits === undefined) return null;
        const bytes = bits ? (dts === 0x03 ? lenField : Math.ceil(lenField / 8)) : lenField;
        if (o + 4 + bytes > D.length) return null;
        codes.push(writeOne(items[i], dts, D.subarray(o + 4, o + 4 + bytes)));
        o += 4 + bytes + (i < n - 1 && bytes % 2 ? 1 : 0);
      }
      if (o !== D.length) return null;
      return ackData(ref, Uint8Array.of(FN.WRITE, n), Uint8Array.from(codes));
    }
    return null;
  }

  /** A whole TPKT frame → the answer frame, or null. */
  function handle(frame) {
    if (!(frame instanceof Uint8Array) || frame.length < 7 || frame.length > MAX_FRAME) return null;
    if (frame[0] !== TPKT_VERSION || frame[1] !== 0 || be16(frame, 2) !== frame.length) return null;
    const li = frame[4], code = frame[5] & 0xf0;
    if (li < 2 || 5 + li > frame.length) return null;
    if (code === COTP.CR) {
      if (li < 6) return null;
      const srcRef = be16(frame, 8), params = [];
      for (let o = 11; o < 5 + li;) {
        const t = frame[o], l = frame[o + 1]; if (o + 2 + l > 5 + li) return null;
        if (t === COTP_PARAM.TPDU_SIZE && l === 1) params.push(t, 1, TPDU_SIZE[frame[o + 2]] ? Math.min(frame[o + 2], 0x0a) : 0x0a);
        else if (t === COTP_PARAM.CALLING_TSAP || t === COTP_PARAM.CALLED_TSAP) params.push(t, l, ...frame.subarray(o + 2, o + 2 + l));
        o += 2 + l;
      }
      return tpkt(Uint8Array.of(COTP.CC, srcRef >> 8, srcRef & 255, 0x00, 0x01, 0x00, ...params));
    }
    if (code === COTP.DR) return null;   // the PLC hangs up: nothing to say; Studio closes the socket when the other side does
    if (code !== COTP.DATA || li !== 2 || (frame[6] & 0x80) === 0) return null;   // only whole (EOT) data units: S7 PDUs fit one
    const out = s7(frame.subarray(7));
    return out ? tpkt(Uint8Array.of(COTP.DATA, 0x80), out) : null;
  }
  return { handle, map, pdu: PDU };
}
