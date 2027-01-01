#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-round-inside-corner.mjs: Round and Chamfer of an edge that ends at an inside corner, and with a size that uses
 * up exactly half a face, and of one half of a divided edge: every face is flat and has an area, nothing is added, and the Solid tools take the result.
 * Without a browser.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.MC_APP || path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const M = await load('model.js'), V = await load('vec.js'), S = await load('solids.js'), RC = await load('round-corner.js');
const MF = await S.manifold(() => import(pathToFileURL(path.join(ROOT, 'public_html/assets/vendor/manifold-3d/current/manifold.js')).href));

let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (got === '' ? '' : ' - ' + got)); } };
const RINGS = {
  L: [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]],
  U: [[0, 0], [3, 0], [3, 4], [2, 4], [2, 1], [1, 1], [1, 4], [0, 4]],
  T: [[0, 0], [3, 0], [3, 1], [2, 1], [2, 3], [1, 3], [1, 1], [0, 1]],
  bar: [[0, 0], [4, 0], [4, 1], [0, 1]],
};
const block = (kind, h, k = 1) => {
  const m = new M.Model(), d = m.root;
  m.change('make', () => { M.addPolygon(d, RINGS[kind].map(([x, y]) => [x * k, y * k, 0]), [0, 0, 1]); M.pushPull(d, [...d.faces.keys()][0], h * k); });
  return { m, d };
};
const tris = (m) => S.defTris(m, m.root, V.ident());
/** What of solid A is not in solid B, or null where the Solid tools do not take one of them. */
const minus = (A, B) => {
  const made = [];
  try {
    const a = S.toManifold(MF, A, [0, 0, 0], 'a'); made.push(a);
    const b = S.toManifold(MF, B, [0, 0, 0], 'b'); made.push(b);
    const r = a.subtract(b); made.push(r);
    return r.volume();
  } catch { return null; } finally { for (const x of made) x.delete?.(); }
};
const signed = (T) => T.reduce((v, [a, b, c]) => v + V.dot(a, V.cross(b, c)) / 6, 0);
/** How far the corners of the worst face lie off its plane, and the smallest area of a face. */
const shape = (d) => {
  let off = 0, least = Infinity;
  for (const f of d.faces.values()) {
    const n = M.faceNormal(d, f), p = d.verts.get(f.loops[0][0]);
    for (const l of f.loops) for (const v of l) off = Math.max(off, Math.abs(V.dot(n, V.sub(d.verts.get(v), p))));
    least = Math.min(least, M.faceArea(d, f));
  }
  return { off, least };
};
/** Round or chamfer `edges`, all of them outside edges or not; → how much went. */
const run = (what, { m, d }, edges, opt, k = 1, outside = true) => {
  const was = tris(m), before = JSON.stringify(m.toJSON()), r = RC.roundCorner(d, edges, opt);
  ok(r.ok, what + ': it is made', r.code);
  if (!r.ok) return null;
  m.change('round', () => RC.applyRound(d, r));
  const s = shape(d), now = tris(m), gone = minus(was, now), added = minus(now, was);
  ok(M.solidInfo(d).closed, what + ': closed');
  ok(s.off < 1e-6 * k, what + ': every face is flat', s.off);
  ok(s.least > 1e-9 * k * k, what + ': every face has an area', s.least);
  ok(gone !== null, what + ': the Solid tools take it');
  if (gone !== null && outside) ok(added < 1e-7 * k ** 3, what + ': nothing is added', added);
  // an inside edge is filled, so there it is only asked that the solid does not overlap itself
  if (gone !== null) ok(Math.abs(gone - added - (signed(was) - signed(now))) < 1e-6 * k ** 3, what + ': its volume is what went less what came', [gone, added, signed(was) - signed(now)].join());
  const after = JSON.stringify(m.toJSON());
  m.undo(); ok(JSON.stringify(m.toJSON()) === before, what + ': Undo');
  m.redo(); ok(JSON.stringify(m.toJSON()) === after, what + ': Redo');
  return gone;
};
const edgeAt = (d, p, q) => { const at = (x) => [...d.verts].find(([, y]) => y.every((v, i) => Math.abs(v - x[i]) < 1e-9))[0]; return M.edgeBetween(d, at(p), at(q)); };
const near = (a, b, e) => a !== null && Math.abs(a - b) < e;

// ── an edge that ends at the inside corner of an L: the cut runs on past the corner until it leaves the block ──
for (const k of [0.01, 1, 50]) for (const [name, p, q] of [['one side', [2, 1, 1], [1, 1, 1]], ['the other side', [1, 2, 1], [1, 1, 1]], ['below', [2, 1, 0], [1, 1, 0]]]) {
  const b = block('L', 1, k), s = 0.2 * k, e = [edgeAt(b.d, p.map((x) => x * k), q.map((x) => x * k))], at = `L of ${2 * k} m, ${name}`;
  const gone = run(at + ', Chamfer', b, e, { size: s, chamfer: true }, k);
  // a prism as long as the edge and, past the corner, one that ends on the plane of the chamfer
  ok(near(gone, (s * s / 2) * k, s * s * s), at + ': Chamfer takes what its size says', gone);
}
for (const segments of [4, 8]) {
  const b = block('L', 1), gone = run(`L, Round with ${segments} sides`, b, [edgeAt(b.d, [2, 1, 1], [1, 1, 1])], { size: 0.2, segments });
  ok(near(gone, 0.04 * (1 - Math.PI / 4), 0.004), `L, Round with ${segments} sides takes what its size says`, gone);
}
for (const chamfer of [true, false]) {   // every edge of the blocks with an inside corner, one at a time
  for (const kind of ['L', 'U', 'T']) { const n = block(kind, 1).d.edges.size; for (let i = 0; i < n; i++) { const b = block(kind, 1), id = [...b.d.edges.keys()][i], r = RC.roundCorner(b.d, [id], { size: 0.1, chamfer, segments: 4 }); if (!r.ok) { ok(false, `${kind}, edge ${i}: refused`, r.code); continue; } b.m.change('round', () => RC.applyRound(b.d, r)); const s = shape(b.d), T = tris(b.m); ok(M.solidInfo(b.d).closed && s.off < 1e-6 && s.least > 1e-9 && minus(T, T) !== null, `${kind}, ${chamfer ? 'Chamfer' : 'Round'} of edge ${i}: a sound solid`, JSON.stringify(s)); } }
}

// ── one half of an edge that a corner divides: the cut ends square there ──
for (const k of [0.01, 1, 50]) for (const chamfer of [true, false]) {
  const went = [1, 2].map((n) => {
    const b = block('bar', 1, k), { d } = b, e = edgeAt(d, [0, 0, k], [4 * k, 0, k]);
    b.m.change('divide', () => M.splitEdge(d, e, M.vAdd(d, [2 * k, 0, k])));
    const ids = [edgeAt(d, [0, 0, k], [2 * k, 0, k]), edgeAt(d, [2 * k, 0, k], [4 * k, 0, k])].slice(0, n);
    return run(`bar of ${4 * k} m, ${n === 1 ? 'half of' : 'all of'} a divided edge, ${chamfer ? 'Chamfer' : 'Round'}`, b, ids, { size: 0.2 * k, chamfer, segments: 4 }, k);
  });
  ok(near(went[0], went[1] / 2, 1e-7 * k ** 3), `bar of ${4 * k} m, ${chamfer ? 'Chamfer' : 'Round'}: half of the edge takes half as much`, went.join());
}

// ── a size that uses up just half of a face ──
for (const [kind, h] of [['U', 2], ['T', 1], ['bar', 1]]) for (const chamfer of [true, false]) {
  const b = block(kind, h);
  run(`${kind}, all edges, ${chamfer ? 'Chamfer' : 'Round'} of half a side`, b, [...b.d.edges.keys()], { size: 0.5, chamfer, segments: 4 }, 1, kind === 'bar');
}
{
  const b = block('bar', 1), r = RC.roundCorner(b.d, [...b.d.edges.keys()], { size: 0.6, chamfer: true });
  ok(!r.ok && r.code === 'size' && near(r.max, 0.5, 1e-6), 'more than half a side is still refused, with the size that fits', JSON.stringify({ code: r.code, max: r.max }));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
