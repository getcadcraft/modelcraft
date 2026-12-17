#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-soft.mjs — ModelCraft's soft shapes (dev/soft/): the distance field, the mesher (closed, ball volume, a groove),
 * the soft object in the model (file round trip, undo, a modifier on top, Convert to mesh, STL).
 *   node bin/test-modelcraft-soft.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const section = (s) => console.log('\n== ' + s);

const I18N = await import(path.join(APP, 'i18n.js'));
I18N.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await import(path.join(APP, 'model.js'));
const F = await import(path.join(APP, 'soft/field.js'));
const { meshSoft, CASES } = await import(path.join(APP, 'soft/mesher.js'));
const { softMesh } = await import(path.join(APP, 'soft/soft-mesh.js'));
const P = await import(path.join(APP, 'soft/soft-panel.js'));
const T = await import(path.join(APP, 'soft/soft-tool.js'));
const E = await import(path.join(APP, 'mesh/mod-eval.js'));
const { Mesh } = await import(path.join(APP, 'mesh.js'));

const ball = (p, r, more = {}) => ({ id: 1, type: 'ball', p, r, ...more });
const soft = (shapes, blend = 0, fineness = 64) => F.cleanSoft({ blend, fineness, shapes });

section('field');
{
  const s = soft([ball([0, 0, 0], 1), { id: 2, type: 'box', p: [3, 0, 0], half: [1, 0.5, 0.25], round: 0.1, rot: [0, 0, 90] }]);
  const f = F.fieldOf(s);
  ok(Math.abs(f(0, 0, 2) - 1) < 1e-12, 'distance to a ball');
  ok(Math.abs(f(3, 1.5, 0) - 0.5) < 1e-12, 'a box turned 90 degrees about z has its long side along y');
  ok(F.smoothMin(1, 1, 0.4) < 1 && F.smoothMin(1, 1, 0) === 1 && F.smoothMin(0, 5, 0.4) === 0, 'blend melts only what is near');
  const dirty = F.cleanSoft({ blend: -3, fineness: 1e9, shapes: [{ type: 'ball', p: [NaN, 0, 0], r: -1 }, { type: 'nope' }, null] });
  ok(dirty.blend === 0 && dirty.fineness === F.FINENESS.max && dirty.shapes.length === 1 && dirty.shapes[0].r > 0 && dirty.shapes[0].p[0] === 0, 'a file is checked');
  ok(F.cleanSoft('x') === null, 'not a soft object');
}

section('mesher');
{
  ok(CASES.length === 256 && CASES[0].length === 0 && CASES[255].length === 0, 'the case table');
  const m = softMesh(soft([ball([0, 0, 0], 1)], 0, 128)), I = m.info();
  ok(I.closed && !I.boundary, 'ball closed');
  ok(Math.abs(I.volume / ((4 / 3) * Math.PI) - 1) < 0.01, 'ball volume within 1 percent at fineness 128: ' + I.volume);
  const r = meshSoft(soft([ball([0, 0, 0], 1)], 0, 32));
  let out = 0;
  for (let i = 0; i < r.positions.length; i += 3) out += r.positions[i] * r.normals[i] + r.positions[i + 1] * r.normals[i + 1] + r.positions[i + 2] * r.normals[i + 2];
  ok(Math.abs(out / (r.positions.length / 3) - 1) < 1e-3, 'normals from the field point outward');
  ok(r.samples < 40 ** 3 / 2, 'only near the surface is sampled: ' + r.samples);
  // two balls 1.5 radii apart: one peanut skin, pinched in the middle
  const two = soft([ball([0, 0, 0], 1), { ...ball([1.5, 0, 0], 1), id: 2 }], 0.3);
  const pm = softMesh(two);
  ok(pm.info().closed && pieces(pm) === 1, 'two balls: one closed skin');
  const f = F.fieldOf(two);
  ok(f(0.75, 0, 0.72) < 0 && f(0.75, 0, 0.9) > 0 && f(0, 0, 0.99) < 0, 'and a waist between them');
  ok(pieces(softMesh(soft([ball([0, 0, 0], 1), { ...ball([3, 0, 0], 1), id: 2 }]))) === 2, 'apart: two skins');
  // a carving capsule makes a groove
  const cut = soft([ball([0, 0, 0], 1), { id: 2, type: 'capsule', op: 'carve', p: [-2, 0, 1], q: [2, 0, 1], r: 0.3 }], 0.1);
  const gm = softMesh(cut), G = gm.info(), whole = softMesh(soft([ball([0, 0, 0], 1)])).info();
  ok(G.closed && pieces(gm) === 1 && G.volume < whole.volume - 0.1, 'groove: closed, one piece, less volume');
  ok(F.fieldOf(cut)(0, 0, 0.8) > 0, 'the groove is empty');
  const keep = soft([ball([0, 0, 0], 1), { ...ball([1, 0, 0], 1), id: 2, op: 'keep' }]);
  ok(softMesh(keep).info().closed && softMesh(keep).info().volume < whole.volume / 2, 'keep overlap');
  ok(softMesh(soft([ball([0, 0, 0], 1), { ...ball([0, 0, 0], 2), id: 2, op: 'carve' }])).faceCount === 0, 'all carved away: nothing');
  // many random mixes stay closed
  let seed = 7, open = 0;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 25; n++) {
    const shapes = Array.from({ length: 12 }, (_, i) => {
      const s = F.newShape(F.SOFT_TYPES[i % 3], [R() * 3, R() * 3, R() * 2], 0.3 + R() * 0.4, i + 1);
      if (i > 7) s.op = i === 11 ? 'keep' : 'carve';
      if (s.type === 'box') s.rot = [R() * 90, R() * 90, 0];
      return s;
    });
    shapes.at(-1).r = 3; shapes.at(-1).type = 'ball';
    const me = softMesh(soft(shapes, n % 2 ? 0.25 : 0, 20 + (n % 24)));
    if (!me.info().closed) open++;
  }
  ok(open === 0, '25 random mixes closed (open: ' + open + ')');
}
function pieces(m) {
  const at = Array.from({ length: m.nv }, (_, i) => i);
  const find = (i) => { while (at[i] !== i) i = at[i] = at[at[i]]; return i; };
  const vs = [];
  for (let f = 0; f < m.nf; f++) { m.faceVerts(f, vs); for (const v of vs) at[find(v)] = find(vs[0]); }
  return new Set(at.map((_, i) => find(i))).size;
}

section('in the model');
{
  const model = new M.Model();
  const ev = new E.ModEval(model, {});
  M.setMeshHooks({ clean: E.cleanMods, cleanLattice: E.cleanLattice, cleanCurve: E.cleanCurve, cleanSoft: E.cleanSoft, shown: (d) => ev.shown(d), rendered: (d) => ev.rendered(d) });
  const id = model.change('new', (m) => {
    const d = m.newMeshDef(new Mesh(), 'Soft');
    d.soft = soft([ball([0, 0, 1], 1)], 0.3);
    m.place(m.root, d.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return d.id;
  });
  const one = model.def(id).shown.faceCount;
  ok(one > 100 && model.def(id).faces.size > 100, 'it shows its skin, to picking and export too');
  model.change('add', (m) => { const d = m.def(id), next = structuredClone(d.soft); P.addShape(next, 'ball', 1); d.soft = next; }, [id]);
  const s = model.def(id).soft;
  ok(s.shapes.length === 2 && s.shapes[1].p[0] === 1.5, 'Add ball lands 1.5 radii beside');
  const two = model.def(id).shown.faceCount;
  ok(model.def(id).shown.bounds().max[0] > 2.4, 'the skin follows');
  model.undo();
  ok(model.def(id).soft.shapes.length === 1 && model.def(id).shown.faceCount === one, 'undo');
  model.redo();
  const file = JSON.parse(JSON.stringify(model.toJSON()));
  const back = new M.Model(); back.load(file);
  ok(back.def(id).soft?.shapes.length === 2 && back.def(id).soft.blend === 0.3, 'save and reopen: still soft shapes');
  ok(back.def(id).shown.faceCount === two, 'and the same skin');
  // drag preview: coarser while dragged, one undo step
  ev.softDrag = id;
  model.change('fine', (m) => { m.def(id).soft = { ...m.def(id).soft, fineness: 128 }; }, [id]);
  const coarse = model.def(id).shown.faceCount;
  ev.softDrag = '';
  ok(model.def(id).shown.faceCount > coarse * 3, 'coarser while dragged');
  model.undo();
  // a modifier on top
  model.change('mod', (m) => { m.def(id).mods = E.cleanMods([{ type: 'array', on: true, view: true, render: true, params: { count: 2, rel: [1.5, 0, 0] } }]); }, [id]);
  ok(model.def(id).shown.faceCount === two * 2, 'the modifier stack takes it');
  ok(!model.def(id).shown.hasAttr('normal'), 'no kept normals under modifiers');
  ok(ev.done(model.def(id), 0) === null && ev.now(model.def(id), { upTo: 0, full: true }).mesh.faceCount === two * 2, 'Apply works from the fine skin');
  model.undo();
  // Convert to mesh, as soft-mc.js does it
  const made = softMesh(model.def(id).soft);
  model.meshEdit(id, 'to mesh', (me, dd) => { me.appendMesh(made); dd.soft = null; });
  const info = model.def(id).mesh.info();
  ok(!model.def(id).soft && info.closed && info.faces === two, 'Convert to mesh: a closed mesh');
  model.undo();
  ok(model.def(id).soft?.shapes.length === 2, 'and undo brings the shapes back');
}

section('handles');
{
  const c = soft([ball([0, 0, 0], 1)]);
  P.addShape(c, 'capsule', 1); P.addShape(c, 'ball', c.shapes[1].id);
  ok(c.shapes[2].r === 1 && c.shapes[2].p[0] === 3, 'a shape after a capsule keeps the size');
  const s = F.newShape('capsule', [0, 0, 0], 1, 1);
  ok(T.handlesOf(s).length === 3 && T.shapeWire(s).length % 6 === 0, 'capsule handles and wire');
  ok(T.dragShape(s, 'body', [0, 0, 0], [1, 2, 3]).q[2] === 3, 'dragging the skin moves the shape');
  const b = F.newShape('ball', [0, 0, 0], 1, 2);
  ok(Math.abs(T.dragShape(b, 'size', [1, 0, 0], [2, 0, 0]).r - 2) < 1e-12, 'the size handle sizes');
  const x = F.newShape('box', [0, 0, 0], 1, 3);
  ok(Math.abs(T.dragShape(x, 'size', [1, 1, 1], [2, 2, 2]).half[1] - 2) < 1e-12, 'a box grows evenly');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
