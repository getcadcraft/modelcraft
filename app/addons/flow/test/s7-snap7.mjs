#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
/**
 * s7-snap7.mjs — 0.12 TW.14: an S7 client written by other people talks to the model. python-snap7 (MIT, a test tool only: never shipped, never imported by
 * the add-on) connects to a small TPKT listener in this file that hands each frame to lib/s7.js, the way Studio's plc.rs does (read a TPKT header, read the
 * rest, give the page the frame, write its answer back). It connects (COTP + setup communication), reads the inputs, writes the gate command, reads it
 * back, reads DB1 and is refused DB2. The model's own state is checked from this side.
 *   S7_PYTHON=<python with python-snap7 3.x> node public_html/assets/apps/modelcraft/0.14.2/addons/flow/test/s7-snap7.mjs
 * Without S7_PYTHON (or without the package) it says so and exits 0: the known-answer frames in t-s7.mjs still run with the add-on's tests.
 */
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ADDON = path.join(HERE, '..');
const mine = (f) => import(pathToFileURL(path.join(ADDON, f)).href);
const PY = process.env.S7_PYTHON || '';
if (!PY || spawnSync(PY, ['-I', '-c', 'import snap7.client'], { stdio: 'ignore' }).status !== 0) { console.log('s7-snap7: skipped (set S7_PYTHON to a python with python-snap7 3.x)'); process.exit(0); }

const { Sim } = await mine('../../flow/sim.js');
const P = await mine('lib/plc.js'), S = await mine('lib/s7.js');
const L = (from, out, to, inn = 'in') => ({ from, out, to, in: inn });
const graph = {
  elements: [
    { id: 'src', type: 'source', types: [{ type: 'A', weight: 1, length: 0.4 }], mode: 'saturate' },
    { id: 'c1', type: 'conveyor', length: 10, speed: 0.5, gap: 0.1 },
    { id: 'eye', type: 'sensor', on: 'c1', at: 9.8, name: 'Eye 1' },
    { id: 'g', type: 'gate', name: 'Stop 1', mode: 'plc' },
    { id: 'c2', type: 'conveyor', length: 2, speed: 0.5, gap: 0.1 },
    { id: 'out', type: 'sink' },
  ],
  links: [L('src', 'out', 'c1'), L('c1', 'out', 'g'), L('g', 'out', 'c2'), L('c2', 'out', 'out')],
};
const sim = new Sim(graph, { until: 3600 }); sim.begin();
sim.advance(30);   // 30 s with the gate shut: loads have reached the eye and stand there, so inputs and counters are not all zero
const plc = P.createPlc({ sim, graph }), s7 = S.createS7({ plc });
let frames = 0, answered = 0; const silent = [];
const server = net.createServer((sock) => {
  let buf = Buffer.alloc(0);
  sock.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 4) {
      if (buf[0] !== 3 || buf[1] !== 0) { sock.destroy(); return; }
      const len = buf.readUInt16BE(2); if (len < 7 || len > 1024) { sock.destroy(); return; }
      if (buf.length < len) break;
      const f = new Uint8Array(buf.subarray(0, len)); buf = buf.subarray(len); frames++;
      const out = s7.handle(f); if (out) { answered++; sock.write(Buffer.from(out)); } else silent.push(Buffer.from(f).toString('hex').match(/../g).join(' '));
    }
  });
  sock.on('error', () => {});
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const script = `
import json, sys
import snap7
from snap7.client import Client
from snap7.type import Area
out = {}
c = Client()
c.connect('127.0.0.1', 0, 2, tcp_port=int(sys.argv[1]))
out['connected'] = c.get_connected()
out['pdu'] = c.get_pdu_length()
out['I'] = list(c.read_area(Area.PE, 0, 0, 1))
c.write_area(Area.PA, 0, 0, bytearray([1]))
out['I_after_on'] = list(c.read_area(Area.PE, 0, 0, 1))
out['Q_after_on'] = list(c.read_area(Area.PA, 0, 0, 1))
out['DB1'] = list(c.db_read(1, 0, 10))
try:
    c.db_read(2, 0, 2); out['DB2'] = 'read'
except Exception as e:
    out['DB2'] = 'refused: ' + str(e)[:80]
try:
    c.write_area(Area.PE, 0, 0, bytearray([1])); out['writeI'] = 'written'
except Exception as e:
    out['writeI'] = 'refused: ' + str(e)[:80]
c.write_area(Area.PA, 0, 0, bytearray([0]))
out['Q_after_off'] = list(c.read_area(Area.PA, 0, 0, 1))
c.disconnect()
print(json.dumps(out))
`;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 's7snap7-')), file = path.join(tmp, 'client.py');
fs.writeFileSync(file, script);
const child = spawn(PY, ['-I', file, String(port)], { cwd: tmp, stdio: ['ignore', 'pipe', 'pipe'] });
let so = '', se = ''; child.stdout.on('data', (d) => { so += d; }); child.stderr.on('data', (d) => { se += d; });
const code = await new Promise((r) => { const t = setTimeout(() => { child.kill(); r(-1); }, 30000); child.on('close', (c) => { clearTimeout(t); r(c); }); });
server.close(); fs.rmSync(tmp, { recursive: true, force: true });

let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } };
let r = null; try { r = JSON.parse(so.trim().split('\n').pop()); } catch { /* below */ }
ok(code === 0 && r, 'python-snap7 ran to the end', `exit ${code}: ${se.slice(-400)}`);
if (r) {
  plc.refresh(); const v = plc.values();
  ok(r.connected === true && r.pdu === 480, 'connected (COTP + setup communication) and the PDU agreed is 480', JSON.stringify([r.connected, r.pdu]));
  ok(r.I[0] === 0b011, 'input byte 0 before the gate opens: eye covered (bit 0) and standing (bit 1), gate shut (bit 2 = 0)', JSON.stringify(r.I));
  ok(r.Q_after_on[0] === 1 && r.I_after_on[0] === 0b111, 'snap7 wrote Q byte 0 = 1: it reads back 1, and the gate-open input (bit 2) is 1', JSON.stringify([r.Q_after_on, r.I_after_on]));
  const words = []; for (let k = 0; k < 5; k++) words.push((r.DB1[2 * k] << 8) | r.DB1[2 * k + 1]);
  ok(JSON.stringify(words) === JSON.stringify(v.ir) && words[0] === 30 && words[3] > 0, `DB1 as five big-endian words equals the model's registers: seconds ${words[0]}, high ${words[1]}, done ${words[2]}, in system ${words[3]}, eye count ${words[4]}`, JSON.stringify([words, v.ir]));
  ok(/^refused/.test(r.DB2), 'DB2 is refused by snap7 (item return code not found)', r.DB2);
  ok(/^refused/.test(r.writeI), 'a write to the inputs is refused by snap7 (access denied)', r.writeI);
  ok(r.Q_after_off[0] === 0 && sim.els.get('g').isOpen === false, 'snap7 wrote Q byte 0 = 0: the gate in the model is closed', JSON.stringify(r.Q_after_off));
}
console.log(`\ns7-snap7: ${pass} passed, ${fail} failed (${frames} frames, ${answered} answered)`);
for (const f of silent) console.log('  not answered: ' + f);
process.exit(fail ? 1 : 0);
