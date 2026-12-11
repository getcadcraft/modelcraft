#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-followmany.mjs — Follow me with several faces in one go (0.14 MW.312, modelcraft/dev/model.js followMeMany, DOM-free):
 * two touching faces swept together keep their own colors, are joined along the shared edge (no wall inside), the result is a closed solid of
 * the right volume, a bent path, a closed path, a face that lies along the path is left out while the others go, one undo step, one face = followMe.
 *   node bin/test-modelcraft-followmany.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

const M = await import(path.join(APP, 'model.js'));
const RED = '#ff0000', GREEN = '#00ff00', BLUE = '#0000ff';

/** Two 1 x 1 squares standing in the plane x = 0 side by side (y 0..1 red, 1..2 green), and a path along +x (optionally bending to +y). */
function scene(pathPts, { third = false, map = (p) => p, hint = null } = {}) {
  const m = new M.Model(), d = m.root;
  const paint = (fid, c) => { d.faces.get(fid).color = c; };
  const made = (pts, n) => { const f0 = new Set(d.faces.keys()); M.addPolygon(d, pts.map(map), hint || n); return [...d.faces.keys()].find((k) => !f0.has(k)); };
  const fa = made([[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], [1, 0, 0]);
  const fb = made([[0, 1, 0], [0, 2, 0], [0, 2, 1], [0, 1, 1]], [1, 0, 0]);
  paint(fa, RED); paint(fb, GREEN);
  let fc = null;
  if (third) { fc = made([[0, 2, 0], [-1, 2, 0], [-1, 3, 0], [0, 3, 0]], [0, 0, 1]); paint(fc, BLUE); }
  const e0 = new Set(d.edges.keys());
  for (let i = 0; i + 1 < pathPts.length; i++) M.addEdge(d, pathPts[i], pathPts[i + 1], {});
  const path = [...d.edges.keys()].filter((id) => !e0.has(id));
  return { m, d, fa, fb, fc, path };
}
const solid = (d, ids) => {
  const sub = { faces: new Map(ids.map((id) => [id, d.faces.get(id)])), verts: d.verts, edges: d.edges, insts: new Map() };
  return sub;
};
const volume = (d, ids) => { let v = 0; for (const id of ids) for (const [a, b, c] of M.faceTris(d, d.faces.get(id))) { const A = d.verts.get(a), B = d.verts.get(b), C = d.verts.get(c); v += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; } return v; };
const colors = (d, ids) => { const c = {}; for (const id of ids) { const k = d.faces.get(id).color || 'none'; c[k] = (c[k] || 0) + 1; } return c; };

// 1: a straight path of 3 m: two profile faces, six walls (the shared edge has none), two end faces
{
  const { m, d, fa, fb, path } = scene([[0, 0, 0], [3, 0, 0]]);
  const before = d.faces.size;
  const r = m.change('follow', () => M.followMeMany(d, [fa, fb], path));
  ok(r.swept.length === 2 && r.skipped.length === 0 && !r.closed, 'both faces were swept');
  ok(d.faces.size === before + 6 + 2, 'two end faces and six walls (no wall on the shared edge): ' + d.faces.size, String(d.faces.size));
  const body = [fa, fb, ...r.faces];
  ok(near(Math.abs(volume(d, body)), 6, 1e-9) && volume(d, body) > 0, 'the solid is 2 x 1 x 3 = 6 and faces outward', String(volume(d, body)));
  const c = colors(d, r.faces);
  ok(c[RED] === 4 && c[GREEN] === 4 && !c.none, 'each new face keeps its own color: 3 walls + 1 end face of each', JSON.stringify(c));
  // the line between them is kept: the two end faces share an edge, and so do the starting faces
  const ef = M.edgeFaces(d);
  const shared = [...ef.values()].filter((fs) => fs.length === 2 && fs.every((x) => [fa, fb].includes(x)));
  ok(shared.length === 1, 'the line between the two profile faces is kept', String(shared.length));
  const caps = r.faces.slice(-2);
  const capShared = [...ef.values()].filter((fs) => fs.length === 2 && fs.every((x) => caps.includes(x)));
  ok(capShared.length === 1, 'and between the two end faces', String(capShared.length));
  // closed: every edge of the body has two faces
  const bad = [...ef.entries()].filter(([k, fs]) => fs.some((x) => body.includes(x)) && fs.filter((x) => body.includes(x)).length !== 2);
  ok(bad.length === 0, 'a closed solid: every edge of the body has exactly two of its faces', String(bad.length));
  // one undo step
  m.undo();
  ok(m.root.faces.size === before, 'one undo takes all of it away (' + m.root.faces.size + ' faces)');
  m.redo();
  ok(m.root.faces.size === before + 8, 'and redo brings it back');
}

// 2: a bent path (3 m, then 2 m to -y, away from the profile): more walls, still a closed solid
{
  const { m, d, fa, fb, path } = scene([[0, 0, 0], [3, 0, 0], [3, -2, 0]]);
  const before = d.faces.size;
  const r = m.change('follow', () => M.followMeMany(d, [fa, fb], path));
  ok(d.faces.size === before + 6 * 2 + 2, 'a path with a bend: 12 walls and two end faces', String(d.faces.size - before));
  const body = [fa, fb, ...r.faces], v = volume(d, body);
  ok(v > 7, 'the volume grows round the bend (' + v.toFixed(3) + ')');
  const ef = M.edgeFaces(d);
  const bad = [...ef.entries()].filter(([k, fs]) => fs.some((x) => body.includes(x)) && fs.filter((x) => body.includes(x)).length !== 2);
  ok(bad.length === 0, 'a closed solid after the bend', String(bad.length));
}

// 3: a face along the path is left out; the others still go
{
  const { m, d, fa, fb, fc, path } = scene([[0, 0, 0], [3, 0, 0]], { third: true });
  const r = m.change('follow', () => M.followMeMany(d, [fa, fb, fc], path));
  ok(r.swept.length === 2 && r.skipped.length === 1 && r.skipped[0].fid === fc && r.skipped[0].why.length > 10, 'a face lying along the path is left out and named', JSON.stringify(r.skipped));
  ok(d.faces.has(fc) && d.faces.get(fc).color === BLUE, 'and is left as it was');
  let threw = null;
  try { M.followMeMany(d, [fc], path); } catch (e) { threw = e.message; }
  ok(threw && threw.length > 10, 'only faces that cannot follow: a clear message, nothing drawn', String(threw));
}

// 4: a closed path (a 4 x 4 ring in the level plane, the faces standing across its first corner): a ring, the faces used up
{
  const sq = [[-2, -2, 0], [2, -2, 0], [2, 2, 0], [-2, 2, 0], [-2, -2, 0]];
  const k = Math.SQRT1_2, { m, d, fa, fb, path } = scene(sq, { map: (p) => [-2 + p[1] * k, -2 - p[1] * k, p[2] + 0.5], hint: [k, k, 0] });
  const before = d.faces.size;
  const r = m.change('ring', () => M.followMeMany(d, [fa, fb], path));
  ok(r.closed && !m.root.faces.has(fa) && !m.root.faces.has(fb), 'a closed path makes a ring and uses the faces up');
  ok(r.faces.length === 6 * 4, 'six walls on each of the four sides: ' + r.faces.length);
  ok(volume(m.root, r.faces) > 20, 'a ring with a positive volume (' + volume(m.root, r.faces).toFixed(2) + ')');
  const c = colors(m.root, r.faces);
  ok(c[RED] === 12 && c[GREEN] === 12, 'colors stay apart: 12 red, 12 green walls', JSON.stringify(c));
  const ef = M.edgeFaces(m.root);
  const bad = [...ef.entries()].filter(([k, fs]) => fs.some((x) => r.faces.includes(x)) && fs.filter((x) => r.faces.includes(x)).length !== 2);
  ok(bad.length === 0, 'a closed ring: every edge has two faces', String(bad.length));
  m.undo();
  ok(m.root.faces.size === before && m.root.faces.has(fa) && m.root.faces.has(fb), 'one undo gives the two faces back');
}

// 5: one face is the same as followMe
{
  const A = scene([[0, 0, 0], [3, 0, 0]]), B = scene([[0, 0, 0], [3, 0, 0]]);
  const ra = A.m.change('a', () => M.followMeMany(A.d, [A.fa], A.path));
  const rb = B.m.change('b', () => M.followMe(B.d, B.fa, B.path));
  ok(ra.faces.length === rb.faces.length && near(volume(A.d, [A.fa, ...ra.faces]), volume(B.d, [B.fa, ...rb.faces])), 'one face gives the same faces and volume as the one-face Follow me', [ra.faces.length, rb.faces.length].join(' '));
}

// 6: nothing to sweep, a bad path
{
  const { d, path } = scene([[0, 0, 0], [3, 0, 0]]);
  let e1 = null, e2 = null;
  try { M.followMeMany(d, [], path); } catch (e) { e1 = e.message; }
  try { M.followMeMany(d, [...d.faces.keys()], []); } catch (e) { e2 = e.message; }
  ok(e1 && e2, 'no face, or no path: refused in words', JSON.stringify([e1, e2]));
}

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
