// SPDX-License-Identifier: Apache-2.0
// 0.12 TW.14: Siemens S7 — a TPKT frame in, the plant's answer out. Every expected answer below is worked out by hand from Apache PLC4X's s7.mspec
// (apache/plc4x 32b77c96fe6984d1982bd556a5ac481493fdcf73): TPKT 03 00 + length; COTP length indicator + code; S7 32, message type, reference, lengths.
const { ok, section, mine } = globalThis.__flowTest;
const { Sim } = await mine('../../flow/sim.js');
const P = await mine('lib/plc.js');
const S = await mine('lib/s7.js');
const LK = await mine('lib/plc-link.js');

const L = (from, out, to, inn = 'in') => ({ from, out, to, in: inn });
const plant = () => ({
  elements: [
    { id: 'src', type: 'source', types: [{ type: 'A', weight: 1, length: 0.4 }], mode: 'saturate' },
    { id: 'c1', type: 'conveyor', length: 10, speed: 0.5, gap: 0.1 },
    { id: 'eye', type: 'sensor', on: 'c1', at: 9.8, name: 'Eye 1' },
    { id: 'g', type: 'gate', name: 'Stop 1', mode: 'plc' },
    { id: 'c2', type: 'conveyor', length: 2, speed: 0.5, gap: 0.1 },
    { id: 'out', type: 'sink' },
  ],
  links: [L('src', 'out', 'c1'), L('c1', 'out', 'g'), L('g', 'out', 'c2'), L('c2', 'out', 'out')],
});
const hex = (u8) => (u8 ? Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join(' ') : 'null');
const fromHex = (s) => Uint8Array.from(s.trim().split(/\s+/).map((x) => parseInt(x, 16)));
const h2 = (n) => [(n >> 8) & 255, n & 255].map((b) => b.toString(16).padStart(2, '0')).join(' ');
/** TPKT + COTP data (02 f0 80) around an S7 request: header 32 01 0000 ref plen dlen. */
const dt = (ref, param, data = '') => {
  const p = param.trim() ? param.trim().split(/\s+/).length : 0, d = data.trim() ? data.trim().split(/\s+/).length : 0;
  return fromHex(`03 00 ${h2(4 + 3 + 10 + p + d)} 02 f0 80 32 01 00 00 ${h2(ref)} ${h2(p)} ${h2(d)} ${param} ${data}`);
};
/** The expected ack-data answer: 32 03 0000 ref plen dlen 00 00. */
const ack = (ref, param, data = '') => {
  const p = param.trim().split(/\s+/).length, d = data.trim() ? data.trim().split(/\s+/).length : 0;
  return `03 00 ${h2(4 + 3 + 12 + p + d)} 02 f0 80 32 03 00 00 ${h2(ref)} ${h2(p)} ${h2(d)} 00 00 ${param}${d ? ' ' + data : ''}`.replace(/\s+/g, ' ').trim();
};
/** An S7AddressAny item: 12 0a 10, transport size, count, DB, area, byte address << 3 | bit (3 bytes). */
const item = (ts, count, db, area, byte, bit = 0) => { const a = (byte << 3) | bit; return `12 0a 10 ${ts.toString(16).padStart(2, '0')} ${h2(count)} ${h2(db)} ${area.toString(16)} ${[(a >> 16) & 255, (a >> 8) & 255, a & 255].map((b) => b.toString(16).padStart(2, '0')).join(' ')}`; };

section('S7: the driver table and the address list');
{
  const d = LK.driverFor('s7');
  ok(d.status === 'built' && d.framing === 'tpkt' && d.port === 1102 && d.devicePort === 102 && /plc4x/i.test(d.spec), 'S7 is a built driver now: TPKT framing, Studio port 1102, a PLC calls 102, the spec names PLC4X', JSON.stringify(d));
  ok(LK.builtDrivers().map((x) => x.id).join() === 'modbus-tcp,s7' && LK.driverFor().framing === 'modbus', 'both drivers are offered; Modbus keeps its own framing');
  const map = P.ioMap(plant()), rows = S.s7Map(map);
  ok(rows.map((r) => r.address).join() === 'I0.0,I0.1,I0.2,Q0.0,DB1.DBW0,DB1.DBW2,DB1.DBW4,DB1.DBW6,DB1.DBW8', 'the same 9 points: inputs I0.0-I0.2, the gate command Q0.0, the registers as DB1 words', rows.map((r) => r.address).join());
  ok(rows.filter((r) => r.write).map((r) => r.address).join() === 'Q0.0', 'only Q0.0 (the gate command) is writable');
  const csv = S.s7Csv(rows);
  ok(csv.startsWith('area,address,access,element,meaning\r\n') && csv.split('\r\n').length === 1 + 9 + 1 && /Q,Q0\.0,read and write,g,Stop 1: open command/.test(csv), 'the S7 address list as CSV');
}

section('S7: frames (known answers from the PLC4X description)');
{
  const sim = new Sim(plant(), { until: 3600 }); sim.begin();
  const plc = P.createPlc({ sim, graph: plant() }), s7 = S.createS7({ plc });
  // COTP connection request: refs 0000 / 0001, class 0, TPDU size 0a (1024), calling TSAP 0100, called TSAP 0102 (rack 0, slot 2)
  ok(hex(s7.handle(fromHex('03 00 00 16 11 e0 00 00 00 01 00 c0 01 0a c1 02 01 00 c2 02 01 02'))) === '03 00 00 16 11 d0 00 01 00 01 00 c0 01 0a c1 02 01 00 c2 02 01 02',
    'connection request → connection confirm: their reference as ours to them, class 0, TPDU size and both TSAPs echoed');
  ok(hex(s7.handle(fromHex('03 00 00 16 11 e0 00 00 00 07 00 c0 01 0d c1 02 01 00 c2 02 01 02'))).includes('c0 01 0a'), 'a TPDU size of 8192 asked: 1024 given');
  // setup communication: AMQ 1/1, PDU 960 asked → 480 given
  ok(hex(s7.handle(dt(1, 'f0 00 00 01 00 01 03 c0'))) === ack(1, 'f0 00 00 01 00 01 01 e0'), 'setup communication: PDU 960 asked, 480 given, reference echoed');
  ok(hex(s7.handle(dt(2, 'f0 00 00 01 00 01 00 f0'))) === ack(2, 'f0 00 00 01 00 01 00 f0'), 'setup communication: PDU 240 asked, 240 given');
  // write Q0.0 = 1 (BOOL, data: return code 00, transport size 03 BIT, length 0001 bit, 01)
  ok(hex(s7.handle(dt(3, `05 01 ${item(0x01, 1, 0, 0x82, 0, 0)}`, '00 03 00 01 01'))) === ack(3, '05 01', 'ff'), 'write Q0.0 = 1: one status, ff (success)');
  ok(sim.els.get('g').isOpen === true, 'and the gate in the model is open');
  // read three things at once: I0.2 (gate is open), DB1.DBW0 + DBW2 as one WORD x 2 (model seconds lo, hi), Q0.0
  const r3 = s7.handle(dt(4, `04 03 ${item(0x01, 1, 0, 0x81, 0, 2)} ${item(0x04, 2, 1, 0x84, 0)} ${item(0x01, 1, 0, 0x82, 0, 0)}`));
  ok(hex(r3) === ack(4, '04 03', 'ff 03 00 01 01 00  ff 04 00 20 00 00 00 00  ff 03 00 01 01'),
    'read I0.2, DB1.DBW0 x 2, Q0.0: a bit (length 1, padded to even before the next item), 4 bytes (length 32 bits), a bit (last: no pad)', hex(r3));
  // a counter as INT: DB1.DBW8 (the eye's count) → transport size 05 INTEGER, length 16 bits; as REAL (4 bytes from DBW6) → 07 REAL, length in bytes
  const cnt = sim.els.get('eye').count || 0;
  ok(hex(s7.handle(dt(5, `04 01 ${item(0x05, 1, 1, 0x84, 8)}`))) === ack(5, '04 01', `ff 05 00 10 ${h2(cnt & 0xffff)}`), 'read DB1.DBW8 as INT: INTEGER, 16 bits');
  const rr = s7.handle(dt(6, `04 01 ${item(0x08, 1, 1, 0x84, 6)}`));   // TPKT 4 + COTP 3 + ack header 12 + parameter 2 = the item at byte 21
  ok(rr && rr.length === 21 + 8 && hex(rr.subarray(21, 25)) === 'ff 07 00 04', 'read 4 bytes as REAL: REAL, length in bytes (4)', hex(rr));
  // per-item refusals, one request: DB2, M0.0, TIMER type, BOOL x 2, a byte read at bit 3, past the end of DB1
  const bad = s7.handle(dt(7, `04 06 ${item(0x02, 1, 2, 0x84, 0)} ${item(0x01, 1, 0, 0x83, 0)} ${item(0x1d, 1, 0, 0x81, 0)} ${item(0x01, 2, 0, 0x81, 0)} ${item(0x02, 1, 0, 0x81, 0, 3)} ${item(0x04, 1, 1, 0x84, 10)}`));
  ok(hex(bad) === ack(7, '04 06', '0a 00 00 00 05 00 00 00 06 00 00 00 06 00 00 00 05 00 00 00 05 00 00 00'),
    'refused per item: DB2 not found (0a), M not mapped (05), TIMER and BOOL x 2 not supported (06), byte read at a bit address (05), past the end (05)', hex(bad));
  ok(hex(s7.handle(dt(8, `05 01 ${item(0x01, 1, 0, 0x81, 0, 0)}`, '00 03 00 01 01'))) === ack(8, '05 01', '03'), 'write I0.0: access denied (03)');
  ok(hex(s7.handle(dt(9, `05 01 ${item(0x02, 1, 0, 0x82, 0)}`, '00 04 00 08 00'))) === ack(9, '05 01', 'ff') && sim.els.get('g').isOpen === false, 'write QB0 = 00 (a byte): ff, the gate closes');
  ok(hex(s7.handle(dt(10, `05 01 ${item(0x02, 1, 0, 0x82, 0)}`, '00 04 00 08 02'))) === ack(10, '05 01', '05'), 'write QB0 = 02 (bit 1 has no coil): invalid address (05), nothing changed');
  ok(hex(s7.handle(dt(11, `05 02 ${item(0x01, 1, 0, 0x82, 0, 0)} ${item(0x01, 1, 1, 0x84, 0, 0)}`, '00 03 00 01 01 00  00 03 00 01 01'))) === ack(11, '05 02', 'ff 03') && sim.els.get('g').isOpen === true,
    'two writes in one request (the odd first item padded): Q0.0 ff, DB1 denied 03');
  // no answer for what is not TPKT + COTP + S7 as described
  ok(s7.handle(fromHex('04 00 00 07 02 f0 80')) === null, 'TPKT version other than 3: no answer');
  ok(s7.handle(fromHex('03 00 00 09 02 f0 80 00 00')) === null, 'a TPKT length that does not match: no answer');
  ok(s7.handle(fromHex('03 00 00 0b 06 80 00 01 00 02 00')) === null, 'disconnect request: no answer');
  ok(s7.handle(fromHex('03 00 00 07 02 f0 00')) === null, 'a data unit without end of transmission: no answer');
  const ud = fromHex('03 00 00 1d 02 f0 80 32 07 00 00 00 0c 00 08 00 04 00 01 12 04 11 44 01 00 ff 09 00 00');
  ok(s7.handle(ud) === null, 'user data (CPU functions): not answered');
  ok(s7.handle(dt(12, `04 01 ${item(0x02, 1, 0, 0x81, 0).replace(/^12/, '13')}`)) === null, 'an item that is not S7 ANY syntax: no answer');
  const ro = S.createS7({ plc: P.createPlc({ sim, graph: plant(), writes: false }) });
  ok(hex(ro.handle(dt(13, `05 01 ${item(0x01, 1, 0, 0x82, 0, 0)}`, '00 03 00 01 01'))) === ack(13, '05 01', '03'), 'with writes off a write to Q is denied (03)');
  // fuzz: nothing throws
  let thrown = 0, seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < 3000; i++) { const f = dt(i & 0xffff, `04 01 ${item(0x02, 1, 1, 0x84, 0)}`); for (let k = 0; k < 4; k++) f[7 + Math.floor(rnd() * (f.length - 7))] = Math.floor(rnd() * 256); try { s7.handle(f); } catch { thrown++; } }
  ok(thrown === 0, '3000 damaged frames: none throws');
}
