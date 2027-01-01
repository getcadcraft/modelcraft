#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-3dm-meshes.mjs: a model exported as .3dm and opened again (engine-export.js, io/3dm/write.js, io/3dm/scene.js): far from
 * the origin it keeps its size, and what has no paint comes back without paint. The record with the exact points is compared with the bytes
 * of a file another library wrote (fixtures/showcase/3dm-sampler.3dm). Without a browser.
 *
 *   node bin/test-modelcraft-3dm-meshes.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' - ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300))); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const { Model, addPolygon } = await load('model.js');
const { meshesOf } = await load('engine-export.js');
const { write3dm } = await load('io/3dm/write.js');
const { read3dm } = await load('io/3dm/index.js');
const { import3dm, read3dmFile } = await load('io/3dm-import.js');
const { worldFaces } = await load('io/ply.js');

/** A box as six faces; `paint` colors the first `n` of them. */
function box(def, [x, y, z], [w, d, h], paint = null, n = 6) {
  const q = [[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0], [0, 0, h], [w, 0, h], [w, d, h], [0, d, h]].map((p) => [p[0] + x, p[1] + y, p[2] + z]), had = new Set(def.faces.keys());
  for (const f of [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) addPolygon(def, f.map((i) => q[i]));
  [...def.faces].filter(([id]) => !had.has(id)).forEach(([, f], i) => { if (paint && i < n) f.color = paint; });
}
const write = (m, more = {}) => { const { objects, layers } = meshesOf(m, 'Part'); return write3dm({ application: 'ModelCraft', layers, objects, ...more }); };
const open = (bytes) => { const m = new Model(), r = import3dm(m, read3dmFile(bytes), 'back'); m.place(m.root, r.def.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); return m; };
/** What is in a model: its box, and the area of each paint ('' for none). */
function facts(m) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], paint = {};
  worldFaces(m, (cs) => {
    const [a, b, c] = cs.map((x) => x.pos), u = b.map((x, k) => x - a[k]), v = c.map((x, k) => x - a[k]);
    for (const p of [a, b, c]) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const key = cs[0].col ? '#' + cs[0].col.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('') : '';
    paint[key] = (paint[key] || 0) + Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }, { triangles: true });
  return { lo, hi, size: hi.map((h, k) => h - lo[k]), paint: Object.entries(paint).sort().map(([k, a]) => k + ' ' + a.toFixed(3)).join(', ') };
}

// ── far from the origin ──
for (const [what, at, size] of [['at a site\'s coordinates', [500000, 4200000, 120], [2, 3, 4]], ['7 km away', [7000.1234, 5000.3217, 0.007], [0.2, 0.1, 0.05]], ['100 m away, where 32 bits are 0.003 mm off', [100.0123, 0, 0], [0.01, 0.01, 0.01]], ['30 m away', [30.0123, 0, 0], [0.01, 0.01, 0.01]], ['below and behind', [-500000, -4200000, -12], [2, 3, 4]]]) {
  const m = new Model();
  box(m.root, at, size);
  const b = facts(open(write(m))), off = Math.max(...size.map((s, k) => Math.abs(b.size[k] - s)), ...at.map((p, k) => Math.abs(b.lo[k] - p)));
  ok(off < 1e-6, `${what}: size and place are kept`, `${b.size} at ${b.lo}`);
}
{
  const m = new Model(), d = m.newDef('component', 'Post');
  box(d, [0, 0, 0], [0.1, 0.1, 2]);
  for (let i = 0; i < 3; i++) m.place(m.root, d.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 500000 + i * 0.25, 4200000, 0, 1]);
  const s = facts(open(write(m))).size;
  ok(Math.abs(s[0] - 0.6) < 1e-6 && Math.abs(s[1] - 0.1) < 1e-6, 'three posts a quarter of a meter apart stay apart', s);
}

// ── the record ──
{
  const near = new Model(), far = new Model();
  box(near.root, [0, 0, 0], [2, 3, 4]);
  box(far.root, [500000, 4200000, 0], [2, 3, 4]);
  const a = write(near).length, b = write(far).length;
  ok(b - a > 24 * 8 && b - a < 24 * 8 + 300, 'only a mesh that 32 bits would move holds its points twice', `${a} and ${b} bytes`);
  const sampler = fs.readFileSync(path.join(ROOT, 'fixtures/showcase/3dm-sampler.3dm')), mesh = read3dm(new Uint8Array(sampler)).objects.map((o) => o.geom).find((g) => g.cls === 'mesh');
  const tri = []; for (let i = 0; i < mesh.nf; i++) { const [p, q, r, s] = mesh.F.slice(i * 4, i * 4 + 4); tri.push(p, q, r); if (s !== r) tri.push(p, r, s); }
  const ours = Buffer.from(write3dm({ tolerance: -1, objects: [{ type: 'mesh', positions: [...mesh.V], indices: tri }] }));
  const pts = Buffer.from(new Float64Array(mesh.V).buffer), end = ours.indexOf(pts) + pts.length + 4, start = ours.indexOf(pts) - 238;   // from the end of the plain record to the points
  const tail = ours.subarray(start, end);
  ok(ours.indexOf(pts) > 0 && ours.readUInt32LE(start) === 0 && sampler.includes(tail), 'and that part of the record is byte for byte what another library writes for the same points', tail.subarray(0, 60).toString('hex'));
}

// ── paint ──
{
  const m = new Model(), bare = m.newDef('component', 'Bare'), red = m.newDef('component', 'Red');
  box(bare, [0, 0, 0], [1, 1, 1]);
  box(red, [3, 0, 0], [1, 1, 1], '#cc3311');
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const i = m.place(m.root, bare.id, I);
  m.place(m.root, red.id, I);
  const was = facts(m).paint;
  ok(facts(open(write(m))).paint === was && was === '#cc3311 6.000,  6.000', 'what has no paint comes back without paint', facts(open(write(m))).paint);
  m.addTag('Walls');
  m.root.insts.get(i).tag = 'Walls';
  const back = open(write(m));
  ok(facts(back).paint === was && back.tags.some((g) => g.name === 'Walls'), 'also on a tag without a color of its own', facts(back).paint);
  m.setTagColor('Walls', '#2255aa');
  const layer = read3dm(write(m)).layers.find((l) => l.name === 'Walls');
  ok(layer && [...layer.color].slice(0, 3).join() === '34,85,170', 'a tag\'s own color is its layer\'s color', layer?.color);
  for (const first of ['A::B', 'A']) {
    const n = new Model(), d = n.newDef('component', 'Part');
    box(d, [0, 0, 0], [1, 1, 1]);
    for (const tag of first === 'A' ? ['A', 'A::B'] : ['A::B', 'A']) { n.addTag(tag); n.root.insts.get(n.place(n.root, d.id, I)).tag = tag; }
    n.setTagColor('A', '#ff0000');
    const got = read3dm(write(n)).layers.filter((l) => l.name === 'A');
    ok(got.length === 1 && [...got[0].color].slice(0, 3).join() === '255,0,0', `a tag above another keeps its color (${first} met first)`, got.map((l) => l.color));
  }
  {
    const n = new Model();
    box(n.root, [0, 0, 0], [1, 1, 1]);
    const older = Buffer.from(write(n)), id = Buffer.from([0x34, 0x39, 0x57, 0x4d, 0x03, 0x00]), at = older.indexOf(id);   // the layer's id as the file holds it: 4D573934-0003-
    older[at + 4] = 1;
    const L = read3dm(older).layers;
    ok(at > 0 && older.indexOf(id) < 0 && L.length === 1 && /^4D573934-0001-/i.test(L[0].id) && facts(open(older)).paint === ' 6.000', 'nor is a bare model painted from a file an older version saved', L.map((l) => l.id + ' ' + l.color).join() + ' ' + facts(open(older)).paint);
  }
  const half = new Model();
  box(half.root, [0, 0, 0], [1, 1, 1], '#cc3311', 2);
  ok(facts(open(write(half))).paint === '#cc3311 2.000,  4.000', 'a box painted on two sides keeps four bare ones', facts(open(write(half))).paint);
  const black = new Model();
  box(black.root, [0, 0, 0], [1, 1, 1], '#000000');
  ok(facts(open(write(black))).paint === '#000000 6.000', 'black paint stays black', facts(open(write(black))).paint);
  const other = facts(open(write3dm({ layers: [{ name: 'Black', color: [0, 0, 0] }], objects: [{ type: 'mesh', positions: [0, 0, 0, 1000, 0, 0, 0, 1000, 0], indices: [0, 1, 2] }] }))).paint;
  ok(other === '#000000 0.500', 'and a layer that is black gives its color, as before', other);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
