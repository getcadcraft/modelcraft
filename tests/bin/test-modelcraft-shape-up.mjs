#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-shape-up.mjs — a shape of the Make tab (Box, Cylinder, …) sized with two clicks, the second straight up or
 * down the screen from the first (assets/apps/modelcraft/dev/tools.js, PlaceTool). There the pointer catches on the blue axis,
 * straight over the first corner. In the released 0.17 app that counted as the same spot, and the shape came out 20 mm instead
 * of the size clicked. Now it reaches the place under the pointer. No library needed.
 *
 *   node bin/test-modelcraft-shape-up.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)));

const I = await load('i18n.js');
I.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, addPolygon, rectPts, pushPull } = await load('model.js');
const { Camera } = await load('camera.js');
const { sceneOf, infer } = await load('infer.js');
const { Tools } = await load('tools.js');
const { buildShape } = await load('beginner.js');
const { apply, mmul, planeFrom, rayPlane, rotation, translation } = await load('vec.js');

let pass = 0, fail = 0;
const VERBOSE = process.argv.includes('--verbose');
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const mm = (s) => (s ? s.map((v) => (v * 1000).toFixed(1)).join(' x ') + ' mm' : 'nothing placed');

/** The page, as far as the Place tool sees it, with a shape in hand as the Make tab gives it (beginner-mc.js dropShape). view: {eye, target}, or none for the camera the app starts with. */
function page({ shape = 'box', view = null, before = null, touch = false, inside = null } = {}) {
  const model = new Model();
  model.units = 'm';
  if (before) model.change('before', before);
  const cam = new Camera();
  cam.setSize(1000, 800);
  if (view) { cam.eye = view.eye; cam.target = view.target; cam.clip(30); }
  let cache = null, time = 0;
  const host = {
    model, cam, path: inside ? [inside(model)] : [], sel: [], units: 'm', over: null,
    scene() { if (!cache || cache.version !== model.version) cache = sceneOf(model); return cache; },
    setSel(s) { host.sel = s; }, overlay(o) { host.over = o; }, tip() {}, vcb() {}, print() {}, changed() {}, openContext() {}, closeContext() {},
  };
  const T = new Tools(host), into = model.context(host.path), n0 = into.def.insts.size;
  T.touch = touch;
  const def = model.change('New shape', (m) => buildShape(m, shape, 'Shape'), []);
  T.set('place', { defId: def.id, align: true, size: true, hint: () => '' });
  const px = (p, d = [0, 0]) => { const s = cam.project(p); return { x: s[0] + d[0], y: s[1] + d[1] }; };
  const last = () => (into.def.insts.size > n0 ? [...into.def.insts.values()].at(-1) : null);
  return {
    model, host, T, cam, px,
    click: (e, mods = {}) => T.click(e.x, e.y, { ...mods, time: (time += 1000) }),
    drag: (a, b) => { T.move(a); T.down({ ...a, time: (time += 1000) }); T.move(b); T.up(b); },
    last,
    /** Width, depth and height of what was placed, in its own directions. */
    size: () => { const i = last(); if (!i) return null; const b = model.defBBox(model.def(i.def)); return [0, 1, 2].map((k) => (b.max[k] - b.min[k]) * Math.hypot(i.m[4 * k], i.m[4 * k + 1], i.m[4 * k + 2])); },
    /** Is world point p a corner of the footprint of what was placed? */
    corner: (p, tol = 1e-6) => { const i = last(), b = i && model.defBBox(model.def(i.def)), m = i && mmul(model.context(host.path).m, i.m);
      return !!i && [[0, 0], [0, 1], [1, 0], [1, 1]].some(([u, v]) => { const c = apply(m, [u ? b.max[0] : b.min[0], v ? b.max[1] : b.min[1], b.min[2]]); return Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) <= tol; }); },
    /** Where the pointer meets the plane through p square to n. */
    under: (e, p = [0, 0, 0], n = [0, 0, 1]) => { const r = cam.ray(e.x, e.y); return rayPlane(r.o, r.d, planeFrom(n, p)).p; },
  };
}
const ISO = { eye: [10, -10, 10], target: [0, 0, 0] };
const small = (s) => !!s && s.every((v) => near(v, 0.02));

// ── the two clicks measured in the released app: 2 m apart both ways, one straight above the other on the screen ──
for (const shape of ['box', 'cylinder', 'sphere', 'cone', 'roof']) for (const [way, a, b] of [['up', [1, -1, 0], [-1, 1, 0]], ['down', [-1, 1, 0], [1, -1, 0]]]) {
  const p = page({ shape, view: ISO });
  p.click(p.px(a)); p.click(p.px(b));
  const s = p.size();
  ok(!!s && near(s[0], 2) && near(s[1], 2) && near(s[2], 2), `${shape}, second click straight ${way} the screen: 2 m, as clicked (${mm(s)})`);
}

// ── the app's own first camera: anywhere in the band where the blue axis catches, the shape reaches the pointer ──
for (const touch of [false, true]) {
  const A = [0.5, 0.5, 0], reach = touch ? 21 : 11, ups = touch ? [80, 100, 120] : [40, 60, 90, 120];
  let n = 0, bad = '';
  for (const up of ups) for (let off = -reach; off <= reach; off += 2) {
    const p = page({ touch }), e = p.px(A, [off, -up]);
    p.click(p.px(A)); p.click(e);
    n++;
    if (!(p.corner(A) && p.corner(p.under(e))) && !bad) bad = `${up} pixels up and ${off} across: ${mm(p.size())}`;
  }
  ok(!bad, `the app's first camera${touch ? ', by touch' : ''}: ${n} second clicks ${ups[0]} to 120 pixels up, each gives the corner under the pointer${bad && ` (${bad})`}`);
}

// ── the shape shown before the click is the one placed; a drag does the same as two clicks ──
{
  const p = page({ view: ISO }), b = p.px([-1, 1, 0]);
  p.click(p.px([1, -1, 0])); p.T.move(b);
  const g = p.host.over?.ghost?.m;
  p.click(b);
  const m = p.last()?.m;
  ok(!!g && !!m && g.every((v, k) => near(v, m[k])) && near(p.size()[0], 2), 'the shape shown under the pointer is the 2 m one that is placed');
  const q = page({ view: ISO });
  q.drag(q.px([1, -1, 0]), q.px([-1, 1, 0]));
  ok(!!q.size() && near(q.size()[0], 2), `press, drag straight up and let go: 2 m (${mm(q.size())})`);
}

// ── Shift and Ctrl ──
{
  const p = page({ view: ISO });
  p.click(p.px([1, -1, 0])); p.click(p.px([-1, 1, 0], [2, 0]), { shift: true });
  const s = p.size();
  ok(!!s && near(s[0], 2, 0.1) && near(s[1], s[0]) && near(s[2], s[0]), `Shift, straight up: equal sides (${mm(s)})`);
  const q = page({ view: ISO });
  q.click(q.px([0, 0, 0])); q.click(q.px([-1, 1, 0]), { ctrl: true });
  const c = q.size();
  ok(!!c && near(c[0], 2) && near(c[1], 2) && q.corner([-1, 1, 0]) && q.corner([1, -1, 0]), `Ctrl, straight up: from the center (${mm(c)})`);
}

// ── an edge on the ground, straight up from the first click: the shape ends on it, not a few pixels beside it ──
{
  const p = page({ view: ISO, before: (m) => addPolygon(m.root, rectPts([-2.6, 1, 0], [1, 0, 0], [0, 1, 0], 4, 1)) });
  p.click(p.px([1, -1, 0])); p.click(p.px([-1, 1, 0], [0, 3]));
  const s = p.size();
  ok(!!s && near(s[1], 2) && near(s[0], 2, 0.1), `3 pixels off an edge 2 m away: the depth is 2 m exactly (${mm(s)})`);
}

// ── up the edge of a post that rises from the first corner: every place on it is straight over that corner ──
{
  const post = (m) => { addPolygon(m.root, rectPts([-1, 0, 0], [1, 0, 0], [0, 1, 0], 1, 1)); pushPull(m.root, [...m.root.faces.keys()][0], 3); };
  for (const [what, z] of [['an edge', 1.1], ['its middle', 1.5], ['its top end', 3]]) {
    const p = page({ view: ISO, before: post }), e = p.px([0, 0, z]);
    p.click(p.px([0, 0, 0], [0, 4]));
    const f = p.T.tool.first?.r;
    p.click(e);
    ok(f && !f.face && near(Math.hypot(...f.p), 0) && p.corner([0, 0, 0]) && p.corner(p.under(e)), `on the corner of a post, then on ${what} straight above: not the small one (${mm(p.size())})`);
  }
}

// ── an edge that passes over the first corner, 3 m up: its shadow is on that corner, which is no size either ──
{
  const p = page({ view: { eye: [12, -5, 8], target: [0, 0, 1] }, before: (m) => addPolygon(m.root, [[-2, -2, 3], [2, 2, 3], [2, 2.4, 3], [-2, -1.6, 3]]) }), A = [0.3, 0.3, 0], e = p.px([0.3, 0.3, 3], [0, 4]);
  p.click(p.px(A)); p.click(e);
  ok(p.corner(A) && p.corner(p.under(e)), `4 pixels beside an edge straight above the first corner: the corner is under the pointer (${mm(p.size())})`);
}

// ── on sloping faces the blue axis catches as well, and its shadow on the face is not where the pointer is ──
for (const [what, g] of [['a floor with a fall of 2%', 0.02], ['a roof of 30 degrees', Math.tan(Math.PI / 6)], ['a roof of 60 degrees', Math.sqrt(3)]]) {
  let n = 0, bad = '';
  for (const up of [60, 90, 120]) for (const off of [-9, -4, 0, 4, 9]) {
    const p = page({ view: ISO, before: (m) => addPolygon(m.root, [[-4, -4, -4 * g], [4, -4, -4 * g], [4, 4, 4 * g], [-4, 4, 4 * g]]) }), A = [0.5, 0.5, 0.5 * g], e = p.px(A, [off, -up]);
    p.click(p.px(A)); p.click(e);
    n++;
    if (!(p.corner(A) && p.corner(p.under(e, A, [0, -g, 1]))) && !bad) bad = `${up} pixels up and ${off} across: ${mm(p.size())}`;
  }
  ok(!bad, `on ${what}, ${n} second clicks straight up the screen: each gives the corner under the pointer${bad && ` (${bad})`}`);
}

// ── from above, straight out from the middle of the view is up the blue axis too ──
{
  const p = page({ view: { eye: [0.001, -0.001, 12], target: [0, 0, 0] } });
  p.click(p.px([1, 1, 0])); p.click(p.px([2, 2, 0]));
  const s = p.size();
  ok(!!s && s.every((v) => near(v, 1)), `from above, 1 m out from the middle of the view: 1 m (${mm(s)})`);
}

// ── on a wall: there the direction square to the wall is the one that catches ──
{
  const wall = (m) => { addPolygon(m.root, rectPts([0, 3, 0], [1, 0, 0], [0, 1, 0], 6, 1)); pushPull(m.root, [...m.root.faces.keys()][0], 4); };
  const p = page({ view: { eye: [10, -6, 9], target: [2, 3, 1.5] }, before: wall }), A = [2, 3, 2.5];
  p.click(p.px(A));
  const e = p.px([2, 2, 2.5]), q = p.under(e, A, [0, 1, 0]);   // the way the wall faces, seen on the screen
  p.click(e);
  const s = p.size();
  ok(p.corner(A) && p.corner(q) && s[0] > 0.3 && s[1] > 0.3, `on a wall, along the way it faces: the corner is under the pointer, on the wall (${mm(s)})`);
}

// ── inside an open group that is turned: its sides, the same place under the pointer ──
{
  const group = (m) => { return m.change('group', (x) => { const d = x.newDef('group'); addPolygon(d, rectPts([4, 4, 0], [1, 0, 0], [0, 1, 0], 1, 1)); return x.place(x.root, d.id, mmul(translation([0.3, 0.2, 0]), rotation([0, 0, 1], 0.4))); }); };
  const p = page({ view: ISO, inside: group }), e = p.px([-1, 1, 0]);
  p.click(p.px([1, -1, 0])); p.click(e);
  ok(p.corner([1, -1, 0]) && p.corner(p.under(e)), `in an open turned group: both clicks are corners of the box (${mm(p.size())})`);
}

// ── what stays as it was ──
for (const [what, d] of [['the same spot', [0, 0]], ['3 pixels straight up', [0, -3]], ['5 pixels straight up', [0, -5]]]) {
  const p = page({ view: ISO });
  p.click(p.px([1, -1, 0])); p.click(p.px([1, -1, 0], d));
  ok(small(p.size()), `a second click in ${what} still gives the small default (${mm(p.size())})`);
}
{
  // the first click catches a corner up to 14 pixels away: a hand that moves a little is still in the same spot
  let n = 0, bad = '';
  for (let a = 0; a < 12; a++) for (let b = 0; b < 8; b++) for (const j of [1, 3, 5]) {
    const p = page({ view: ISO, before: (m) => addPolygon(m.root, rectPts([-2, 0, 0], [1, 0, 0], [0, 1, 0], 4, 1)) }), C = [-2, 0, 0];
    const at = [14 * Math.cos(a * Math.PI / 6), 14 * Math.sin(a * Math.PI / 6)], e = p.px(C, at), e2 = p.px(C, [at[0] + j * Math.cos(b * Math.PI / 4), at[1] + j * Math.sin(b * Math.PI / 4)]);
    p.click(e);
    if (p.T.snap(e2, { from: C, plane: planeFrom([0, 0, 1], C) }).kind !== 'axis-z') continue;
    p.click(e2);
    n++;
    if (!small(p.size()) && !bad) bad = mm(p.size());
  }
  ok(n > 10 && !bad, `first click 14 pixels from the corner it catches, second within 5 pixels of the first (${n} clicks on the blue axis): the small default${bad && ` (${bad})`}`);
}
{
  const p = page({ view: { eye: [9, -12, 1], target: [0, 0, 0] } }), e = p.px([0.5, 0.5, 0], [0, -200]);
  p.click(p.px([0.5, 0.5, 0])); p.click(e);
  ok(p.cam.ray(e.x, e.y).d[2] > 0 && small(p.size()), `straight up into the sky, where there is no ground: the small default, as before (${mm(p.size())})`);
}
{
  // seen from the front, up the screen is the green axis as well: in line with a side, so the shape would be flat
  let flat = 0, thin = 0, n = 0;
  for (let up = 40; up <= 200; up += 20) for (let off = -4; off <= 4; off++) {
    const p = page({ view: { eye: [0, -12, 6], target: [0, 0, 0] } }), A = [0, 0.5, 0];
    p.click(p.px(A));
    const blue = p.T.snap(p.px(A, [off, -up]), { from: A, plane: planeFrom([0, 0, 1], A) }).kind === 'axis-z';
    p.click(p.px(A, [off, -up]));
    const s = p.size();
    if (!blue) continue;
    n++;
    if (s && Math.min(...s) < 1e-6) flat++;
    else if (s && !small(s)) thin++;
  }
  ok(n > 20 && !flat && !thin, `seen from the front, caught on the blue axis (${n} clicks): no flat object and no sliver a few pixels wide (${flat} flat, ${thin} slivers)`);
}
{
  const p = page({ view: ISO }), e = p.px([-1, 1, 0]), o = { from: [1, -1, 0], plane: planeFrom([0, 0, 1], [0, 0, 0]) };
  const was = infer(p.host.scene(), p.cam, e.x, e.y, o), now = infer(p.host.scene(), p.cam, e.x, e.y, { ...o, inPlane: true });
  ok(was.kind === 'axis-z' && now.kind === 'plane', `other tools still catch the blue axis there; asked for the plane only, the pointer is on the plane (${was.kind}, ${now.kind})`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
