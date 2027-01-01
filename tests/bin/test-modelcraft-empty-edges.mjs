#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-empty-edges.mjs: drawing near an edge of no length (two corners at one point) does not freeze the app (model.js):
 * each new line split every edge again and again. Follow me made such edges where a bend uses up a side of the sweep and on the
 * axis of a turned shape, and so did a line drawn through the point where two edges cross. Without a browser.
 *
 *   node bin/test-modelcraft-empty-edges.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' - ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300))); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { Model, addPolygon, addEdge, eAdd, vAdd, followMe, followMeMany, eraseEdges, faceTris, faceArea, edgeFaces } = await load('model.js');
const { dist, dot, cross } = await load('vec.js');

const empty = (d) => [...d.edges.values()].filter((e) => dist(d.verts.get(e.a), d.verts.get(e.b)) <= 1e-9).length;
const numbers = (d) => [...d.verts.values()].every((p) => p.every(Number.isFinite));
const volume = (d) => { let v = 0; for (const f of d.faces.values()) for (const t of faceTris(d, f)) { const [a, b, c] = t.map((i) => d.verts.get(i)); v += dot(a, cross(b, c)) / 6; } return v; };
/** Edges that do not have a face on both sides. */
const open = (d) => [...edgeFaces(d).values()].filter((f) => f.length !== 2).length;
const path3 = (d, pts) => { const v = pts.map((p) => vAdd(d, p)); return v.slice(1).map((b, i) => eAdd(d, v[i], b)); };
const ring = (c, r, n = 12) => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos(i * 2 * Math.PI / n), c[1] + r * Math.sin(i * 2 * Math.PI / n), c[2]]);

// ── a file with such an edge ──
{
  const m = new Model(), d = m.root;
  addPolygon(d, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  const a = vAdd(d, [5, 5, 5]), b = vAdd(d, [5, 5, 5]);
  eAdd(d, a, b);
  const file = JSON.parse(JSON.stringify(m.toJSON())), other = new Model();
  other.load(file);
  const r = other.root, v0 = r.verts.size, P = ring([-3, 4, -2], 1);
  let grown = false;
  for (let i = 0; i < P.length && !grown; i++) { addEdge(r, P[i], P[(i + 1) % P.length], { faces: false }); grown = r.verts.size > v0 + 2 * P.length; }   // (stops instead of running on and on)
  ok(!grown && r.verts.size === v0 + 12 && numbers(r), 'a circle drawn in a model with an edge of no length has its 12 corners and no more', { before: v0, after: r.verts.size, numbers: numbers(r) });
  if (!grown) {
    addPolygon(r, ring([0.5, 0.5, 0], 0.2));
    ok(r.faces.size === 2 && numbers(r), 'and a circle on a face still cuts it', r.faces.size);
  }
}

// ── a line through the point where two edges cross ──
{
  const m = new Model(), d = m.root;
  for (const [p, q] of [[[-1, -1, 0], [1, 1, 0]], [[-1, 1, 0], [1, -1, 0]], [[-1, 0.3, 0], [1, -0.3, 0]]]) eAdd(d, vAdd(d, p), vAdd(d, q));   // crossing without a corner, as moved lines do
  addEdge(d, [-1, 0, 0], [1, 0, 0]);
  const mid = [...d.verts].filter(([, p]) => dist(p, [0, 0, 0]) < 1e-9).map(([id]) => id);
  ok(mid.length === 1 && empty(d) === 0, 'gets one corner there', { corners: mid.length, empty: empty(d) });
  ok(d.edges.size === 8 && [...d.edges.values()].every((e) => e.a === mid[0] || e.b === mid[0]), 'which all four lines meet in', d.edges.size);
}

// ── Follow me round a bend that uses up a side ──
/** A 1 × 1 face at the origin swept up 1 m and then along x: the side on the inside of the bend has no height. */
for (const [what, sweep] of [['one face', (d, f, e) => followMe(d, f[0], e)], ['two faces at once', (d, f, e) => followMeMany(d, f, e)]]) {
  const m = new Model(), d = m.root;
  if (what === 'one face') addPolygon(d, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]);
  else { addPolygon(d, [[0, 0, 0], [0, 0.5, 0], [1, 0.5, 0], [1, 0, 0]]); addPolygon(d, [[0, 0.5, 0], [0, 1, 0], [1, 1, 0], [1, 0.5, 0]]); }
  const faces = [...d.faces.keys()], line = path3(d, [[0, 3, 0], [0, 3, 1], [4, 3, 1]]), r = sweep(d, faces, line);
  ok(empty(d) === 0 && r.faces.length > 0 && r.faces.every((id) => d.faces.has(id) && faceArea(d, d.faces.get(id)) > 1e-6), `${what}: no edge without length and no face without size`, { empty: empty(d), faces: r.faces.map((id) => d.faces.has(id) && faceArea(d, d.faces.get(id))) });
  ok(Math.abs(volume(d) - 4) < 1e-9 && open(d) === 0, `${what}: the sweep is closed and has its volume`, { volume: volume(d), open: open(d) });
  const v0 = d.verts.size;
  addEdge(d, [-5, -5, -5], [-6, -5, -5]);
  ok(d.verts.size === v0 + 2, `${what}: and the next line drawn is just that line`, d.verts.size - v0);
}
// ── what was sound before stays sound: the sweep does not join what only touches ──
const SQUARE = [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]];
for (const [what, pts, vol] of [['a path that starts at a corner of the face', [[0, 0, 0], [0, 0, 1], [4, 0, 1]], 4], ['two legs that touch', [[0, 3, 0], [0, 3, 3], [2, 3, 3], [2, 3, 0]], null], ['a bend that overshoots', [[0, 3, 0], [0, 3, 0.5], [3, 3, 0.5], [3, 3, -0.5]], null]]) for (const [how, sweep] of [['', (d, f, e) => followMe(d, f[0], e)], [', several faces', (d, f, e) => followMeMany(d, f, e)]]) {
  const m = new Model(), d = m.root;
  addPolygon(d, SQUARE);
  const face = [...d.faces.keys()], line = what.includes('corner') ? pts.slice(1).flatMap((p, i) => addEdge(d, pts[i], p)) : path3(d, pts);
  sweep(d, face, line);
  const was = open(d), v0 = volume(d);
  eraseEdges(d, line);
  ok(was === 0 && open(d) === 0 && Math.abs(volume(d) - (vol ?? v0)) < 1e-9, what + how + ': the sweep is closed, also when the path is erased', { open: [was, open(d)], volume: [v0, volume(d)] });
}
for (const [how, sweep] of [['', (d, f, e) => followMe(d, f[0], e)], [', several faces', (d, f, e) => followMeMany(d, f, e)]]) {
  // a turned shape: the face's side on the axis is a line of the profile only
  const m = new Model(), d = m.root;
  addPolygon(d, [[0, 0, 0], [1, 0, 0], [1, 0, 2], [0, 0, 2]]);
  const face = [...d.faces.keys()], P = ring([0, 0, -1], 1, 24), ids = P.map((p) => vAdd(d, p)), line = ids.map((v, i) => eAdd(d, v, ids[(i + 1) % 24]));
  sweep(d, face, line);
  eraseEdges(d, line);
  const sides = new Set(edgeFaces(d).keys());
  ok(open(d) === 0 && empty(d) === 0 && d.edges.size === sides.size, 'a turned shape' + how + ': closed, with no line left on its axis', { open: open(d), empty: empty(d), edges: d.edges.size, sides: sides.size });
  ok(Math.abs(Math.abs(volume(d)) - 24 * Math.sin(Math.PI / 12)) < 1e-6, 'a turned shape' + how + ': has its volume', volume(d));
}
{
  // a line across many edges
  const m = new Model(), d = m.root;
  for (let i = 0; i < 6000; i++) eAdd(d, vAdd(d, [i, -1, 0]), vAdd(d, [i, 1, 0]));
  const t0 = process.hrtime.bigint();
  addEdge(d, [-1, 0, 0], [6001, 0, 0], { faces: false });
  const s = Number(process.hrtime.bigint() - t0) / 1e9;
  ok(d.edges.size === 18001 && s < 20, 'a line across 6,000 edges meets every one', { edges: d.edges.size, seconds: s });
  if (VERBOSE) console.log('  ' + s.toFixed(2) + ' s');
}
{
  // an ordinary sweep stays as it was: nothing is joined that does not have to be
  const m = new Model(), d = m.root;
  addPolygon(d, [[0, 0, 0], [0, 0.5, 0], [0.5, 0.5, 0], [0.5, 0, 0]]);
  const touch = vAdd(d, [0, 0, 2.5]);
  eAdd(d, touch, vAdd(d, [0, -1, 2.5]));
  const f = [...d.faces.keys()][0], r = followMe(d, f, path3(d, [[0, 3, 0], [0, 3, 2.5]]));
  ok(r.faces.length === 5 && d.verts.has(touch) && Math.abs(Math.abs(volume(d)) - 0.625) < 1e-9 && empty(d) === 0, 'an ordinary sweep is as before', { faces: r.faces.length, volume: volume(d) });
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
