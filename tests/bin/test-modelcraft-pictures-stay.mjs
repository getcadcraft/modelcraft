#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-pictures-stay.mjs: a picture on a face (an imported texture) stays where it is on that face, whatever moves the face or
 * its coordinates (model.js movePaint, frame-face.js): Move, Rotate, Scale, Flip, copies, Make group, Explode, Stretch, a typed size,
 * Bake, Mesh, and turning a group's axes. Without a browser.
 *
 *   node bin/test-modelcraft-pictures-stay.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' - ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400))); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { Model, addPolygon, imagePaint, imageUV, isImagePaint, transformSel, copySel, flipSel, stretch, movePaint } = await load('model.js');
const { mmul, apply, translation, ident } = await load('vec.js');
const { rebase } = await load('frame-face.js');
const SP = await load('solid-paint.js');
const { scaleSel, setZone } = await load('scale-zones.js');

const turn = (deg, p = [0, 0, 0]) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return mmul(translation(p), [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const scale = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const PIC = imagePaint('pic', [0.5, 0, 0, 0.1], [0, 0.25, 0.5, 0], '#808080');
/** A model with one box (w × d × h at p); its top shows the picture, in `into` (the model itself if left out). */
function boxIn(m, def = m.root, p = [2, 3, 0], [w, d, h] = [2, 1, 0.5]) {
  const q = [[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0], [0, 0, h], [w, 0, h], [w, d, h], [0, d, h]].map((c) => c.map((v, k) => v + p[k]));
  const ids = [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map((f) => addPolygon(def, f.map((i) => q[i])));
  const top = [...def.faces.values()].filter((f) => f.loops[0].every((v) => Math.abs(def.verts.get(v)[2] - p[2] - h) < 1e-9) && !f.color);
  for (const f of top) f.color = PIC;
  return ids;
}
const all = (d) => [...[...d.faces.keys()].map((id) => ({ t: 'f', id })), ...[...d.edges.keys()].map((id) => ({ t: 'e', id }))];
/** Where each corner of each face with a picture is in the model, and where on the picture: [[x, y, z, u, v]]. */
function shows(m) {
  const out = [];
  m.walk((d, w, _path, paint) => {
    if (d.mesh) {   // a mesh draws a picture from its corners' UVs
      const ms = d.shown, uv = ms.attrArray('uv'), cs = [];
      for (let k = 0; k < ms.nf; k++) if (!ms.faceDead(k) && isImagePaint(ms.facePaint(k) || paint)) for (const c of ms.faceCorners(k, cs)) { const v = ms.hV[c] * 3; out.push([...apply(w, [ms.P[v], ms.P[v + 1], ms.P[v + 2]]), uv[c * 2], uv[c * 2 + 1]]); }
      return;
    }
    const g = d;
    for (const f of g.faces.values()) { const c = f.color || paint; if (isImagePaint(c)) for (const v of f.loops.flat()) { const p = g.verts.get(v); out.push([...apply(w, p), ...imageUV(c, p)]); } }
  });
  return out;
}
/** Do two pictures of the model agree: the same corners (moved by T), each at the same spot of the picture? */
function same(now, was, T = ident()) {
  const want = was.map((r) => [...apply(T, r.slice(0, 3)), r[3], r[4]]), near = (a, b) => a.every((v, k) => Math.abs(v - b[k]) < 1e-5);
  return now.length >= want.length && want.every((w) => now.some((n) => near(n, w))) && now.every((n) => want.some((w) => near(n, w)));
}
const brief = (rows) => rows.map((r) => r.map((v) => +v.toFixed(3)).join(' ')).join(' | ');

// ── moving, turning, scaling, flipping ──
for (const [what, T] of [['moved', translation([5, -2, 1])], ['turned', turn(30, [1, 1, 0])], ['scaled', scale(2, 1, 1)], ['scaled and flattened no further than it goes', scale(1, 0.5, 3)], ['mirrored', scale(-1, 1, 1)]]) {
  const m = new Model();
  boxIn(m);
  const was = shows(m);
  ok(was.length === 4, 'one face shows the picture', was.length);
  m.change('x', () => transformSel(m.root, all(m.root), T));
  ok(same(shows(m), was, T), `a box that is ${what} takes its picture along`, brief(shows(m)));
  m.undo();
  ok(same(shows(m), was), 'and Undo brings both back', brief(shows(m)));
}
{
  const m = new Model();
  boxIn(m);
  const was = shows(m), T = turn(90, [10, 0, 0]);
  const sel = copySel(m.root, all(m.root));
  transformSel(m.root, sel, T);
  const now = shows(m);
  ok(now.length === 8 && same(now.filter((r) => was.some((w) => w.every((v, k) => Math.abs(v - r[k]) < 1e-5))), was) && same(now.slice(4), was, T), 'a turned copy shows it as the original does, which stays as it was', brief(now));
  const f = new Model();
  boxIn(f);
  const before = shows(f);
  flipSel(f.root, all(f.root), [0, 0, 0], [1, 0, 0]);
  ok(same(shows(f), before, scale(-1, 1, 1)), 'Flip mirrors it', brief(shows(f)));
}
{
  // part of a face moves: its picture stays as it is placed
  const m = new Model();
  boxIn(m);
  const right = [...m.root.edges].filter(([, e]) => [e.a, e.b].every((v) => m.root.verts.get(v)[0] > 3.9)).map(([id]) => ({ t: 'e', id }));
  transformSel(m.root, right, translation([1, 0, 0]));
  ok([...m.root.faces.values()].filter((f) => f.color).every((f) => f.color === PIC), 'a face that only grows keeps its picture as placed', [...m.root.faces.values()].map((f) => f.color || '').join(' '));
}

// ── groups ──
{
  const m = new Model();
  boxIn(m);
  const was = shows(m), g = m.makeGroup(m.root, all(m.root));
  ok(same(shows(m), was), 'Make group leaves the picture where it was', brief(shows(m)));
  const T = mmul(translation([7, 0, 2]), turn(45));
  m.root.insts.get(g).m = mmul(T, m.root.insts.get(g).m);
  ok(same(shows(m), was, T), 'the group is moved and turned');
  const def = m.def(m.root.insts.get(g).def), fr = mmul(translation([0.5, 0.5, 0]), turn(20));
  ok(rebase(m, def.id, fr) && same(shows(m), was, T), 'turning its axes moves nothing', brief(shows(m)));
  m.explode(m.root, g);
  ok(m.root.insts.size === 0 && same(shows(m), was, T), 'Explode leaves the picture where it was', brief(shows(m)));
}
{
  // the picture on the whole group
  const m = new Model(), d = m.newDef('group', 'Plate');
  addPolygon(d, [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]]);
  const i = m.place(m.root, d.id, translation([4, 4, 0]));
  m.root.insts.get(i).color = PIC;
  const was = shows(m);
  rebase(m, d.id, turn(90, [1, 0, 0]));
  ok(was.length === 4 && same(shows(m), was), 'a picture on the whole group also stays when its axes are turned', brief(shows(m)));
}
{
  const m = new Model(), outer = m.newDef('group', 'Outer'), inner = m.newDef('group', 'Inner');
  boxIn(m, inner, [1, 1, 0]); boxIn(m, outer, [5, 0, 0]);
  m.place(outer, inner.id, turn(90, [3, 0, 0]));
  const i = m.place(m.root, outer.id, translation([0, 0, 2])), was = shows(m);
  m.change('Mesh', () => m.toMesh(m.root, i));
  ok([...m.defs.values()].some((d) => d.mesh) && was.length === 8 && same(shows(m), was), 'a group with a group in it, as a mesh', { was: brief(was), now: brief(shows(m)) });
}
{
  // many copies of one picture are one paint in the mesh, which holds 4,096 of them at most
  const m = new Model(), tile = m.newDef('component', 'Tile'), wall = m.newDef('group', 'Wall');
  addPolygon(tile, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  [...tile.faces.values()][0].color = PIC;
  for (let i = 0; i < 4200; i++) m.place(wall, tile.id, translation([(i % 70) * 1.5, Math.floor(i / 70) * 1.5, 0]));
  const i = m.place(m.root, wall.id, ident());
  let err = '';
  try { m.change('Mesh', () => m.toMesh(m.root, i)); } catch (e) { err = e.message; }
  const d = [...m.defs.values()].find((x) => x.mesh);
  ok(!err && d?.mesh.paints.length === 1, 'a wall of 4,200 tiles with one picture becomes a mesh with one paint', err || d?.mesh.paints.length);
}
{
  const m = new Model(), d = m.newDef('group', 'Part');
  boxIn(m, d, [1, 2, 0]);
  const i = m.place(m.root, d.id, mmul(turn(30, [3, 1, 0]), scale(-1, 2, 1))), was = shows(m);
  m.explode(m.root, i);
  ok(was.length === 4 && same(shows(m), was), 'Explode of a mirrored and stretched group too', brief(shows(m)));
}

// ── a scale with a part that keeps its size ──
{
  const m = new Model(), hold = m.newDef('group', 'Hold');
  boxIn(m, m.root, [0, 0, 0], [2, 1, 1]); boxIn(m, m.root, [10, 0, 0], [1, 1, 1]);
  boxIn(m, hold, [0, 0, 0], [3, 3, 3]);
  for (const f of hold.faces.values()) delete f.color;
  const z = m.place(m.root, hold.id, translation([9, -1, -1]));
  setZone(m.root, [z], true);
  const was = shows(m), near = was.filter((r) => r[0] < 5), held = was.filter((r) => r[0] > 5);
  scaleSel(m, m.root, all(m.root), scale(2, 1, 1));
  const now = shows(m), c = 10.5;
  ok(near.length === 4 && same(now.filter((r) => r[0] < 5), near, scale(2, 1, 1)), 'Scale with a part held: the scaled face takes its picture along', brief(now));
  ok(held.length === 4 && same(now.filter((r) => r[0] > 5), held, translation([c, 0, 0])), 'and so does the face that only moves', brief(now));
}

// ── sizes ──
{
  const m = new Model(), d = m.newDef('group', 'Box');
  boxIn(m, d, [1, 0, 0]);
  m.place(m.root, d.id, ident());
  const was = shows(m);
  m.setDefSize(d.id, 0, 4);
  ok(same(shows(m), was, mmul(translation([1, 0, 0]), mmul(scale(2, 1, 1), translation([-1, 0, 0])))), 'a typed size stretches the picture with the box', brief(shows(m)));
  const s = new Model();
  boxIn(s);
  const before = shows(s);
  stretch(s.root, [0, 0, 1], 0.3, 1);
  ok(same(shows(s), before, translation([0, 0, 1])), 'Stretch takes it along on a face beyond the cut', brief(shows(s)));
}

// ── Bake ──
{
  const m = new Model(), src = m.newDef('group', 'Part'), row = m.newDef('group', 'Row');
  boxIn(m, src, [0, 0, 0]);
  for (const T of [ident(), turn(90, [5, 0, 0])]) m.place(row, src.id, T);
  m.place(m.root, row.id, ident());
  const was = shows(m);
  row.mods = { src: src.id, ops: [] };   // a stack: its placements are the copies it made
  ok(m.bakeModifiers(row.id) && m.def(row.id).faces.size === 12 && was.length === 8 && same(shows(m), was), 'baked copies show it as they did', brief(shows(m)));
}

// ── the paint itself ──
ok(movePaint('#ff0000', turn(30)) === '#ff0000' && movePaint('mat:oak', turn(30)) === 'mat:oak' && movePaint(undefined, turn(30)) === undefined && movePaint(PIC, ident()) === PIC, 'other paints, and what does not move, stay letter for letter');
ok(movePaint(PIC, scale(1, 1, 0)) === PIC, 'a picture on something pressed flat stays as it was', movePaint(PIC, scale(1, 1, 0)));
ok(SP.movePaint === movePaint, 'the solid tools use the same');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
