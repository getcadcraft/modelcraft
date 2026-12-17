#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Fur and hair (grow/fur.js, the curve records of compute/bvh-core.js, the path tracer's packing). node bin/test-modelcraft-fur.mjs */
const APP = '../public_html/assets/apps/modelcraft/dev/';
const { Mesh } = await import(APP + 'mesh.js');
const F = await import(APP + 'grow/fur.js');
const B = await import(APP + 'compute/bvh-core.js');
const S = await import(APP + 'compute/bvh-scene.js');

let pass = 0, fail = 0;
const ok = (c, what) => { if (c) pass++; else { fail++; console.log('FAIL', what); } };
const near = (a, b, e = 1e-4) => Math.abs(a - b) <= e;

/** A flat n × n square of side s in z = 0. */
function plane(n = 10, s = 1) {
  const p = [], fc = [], fi = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push((i / n) * s, (j / n) * s, 0);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; fc.push(4); fi.push(a, a + 1, a + n + 2, a + n + 1); }
  return Mesh.fromArrays({ nv: (n + 1) ** 2, nf: n * n, p: Float64Array.from(p), fc: Int32Array.from(fc), fi: Int32Array.from(fi), fm: new Int32Array(n * n).fill(-1), paints: [] });
}
const tip = (G, i) => { const K = G.segs + 1; return [0, 1, 2].map((c) => G.pts[(i * K + G.segs) * 3 + c] - G.pts[i * K * 3 + c]); };

const M = plane(), fur = { ...F.newFur(1, 7), density: 2000, length: 0.1, frizz: 0 };
const A = F.growFur(fur, M), A2 = F.growFur(fur, M), A3 = F.growFur({ ...fur, seed: 8 }, M);
ok(A.n > 1800 && A.n < 2200, 'about density × area strands: ' + A.n);
ok(A.n === A2.n && A.pts.every((v, i) => v === A2.pts[i]), 'the same seed grows the same strands');
ok(A3.pts.some((v, i) => v !== A.pts[i]), 'another seed differs');
ok(near(tip(A, 0)[0], 0) && tip(A, 0)[2] > 0.08, 'strands stand out');
ok(F.cleanFur({ kind: 'fur', length: 1e9, guides: [{ p: [NaN, 0, 0], d: [1, 0, 0], r: 1 }] }).guides.length === 0 && F.cleanFur({ kind: 'x' }) === null, 'a bad recipe is bounded or refused');

const combed = F.growFur({ ...fur, guides: F.addGuide([], [0.5, 0.5, 0], [1, 0, 0], 0.3) }, M);
let under = 0, far = 0, nu = 0, nf = 0;
for (let i = 0; i < combed.n; i++) {
  const d = Math.hypot(combed.bases[i * 3] - 0.5, combed.bases[i * 3 + 1] - 0.5), t = tip(combed, i), l = Math.hypot(...t);
  if (d < 0.1) { under += t[0] / l; nu++; } else if (d > 0.35) { far += t[0] / l; nf++; }
}
ok(under / nu > 0.8 && Math.abs(far / nf) < 0.05, 'the comb lays the neighbours over, not the far ones: ' + (under / nu).toFixed(2));

M.addAttr(F.LAYER_LENGTH, 'vertex', 1, 'f32', 1);
for (let v = 0; v < M.nv; v++) if (M.P[v * 3] <= 0.5) M.setAttr(F.LAYER_LENGTH, v, [0]);
const bald = F.growFur(fur, M);
let inBald = 0;
for (let i = 0; i < bald.n; i++) if (bald.bases[i * 3] < 0.49) inBald++;
ok(inBald === 0 && bald.n > 700, 'length painted to zero is a bald patch');

// posed: the plane stood up on its edge; the strands go with it
const R = plane(), P = R.clone();
for (let v = 0; v < P.nv; v++) { const y = P.P[v * 3 + 1]; P.P[v * 3 + 1] = 0; P.P[v * 3 + 2] = y; }
const posed = F.growFur(fur, R, P);
ok(posed.n === A.n && Math.abs(tip(posed, 0)[1]) > 0.08 && near(posed.bases[1], 0), 'posed fur follows the surface');
const curly = F.growFur({ ...fur, curl: 0.8, clump: 0.7 }, plane());
ok(curly.n === A.n && curly.pts.every(Number.isFinite), 'curl and clumps');
const cards = F.furCards(A, fur), cm = Mesh.fromArrays(cards);
ok(cards.cards > 100 && cm.faceCount === cards.cards * fur.segments, 'cards: one strip per tuft');

// the curve primitive: a segment along x of radius 0.1 seen from above
const seg = new Float32Array([0, 0, 0, 0, 1, 0, 0, 0, 0.1, 0.1, 0, B.CURVE]), out = {};
ok(B.intersectTri(seg, 0, 0.5, 0, 1, 0, 0, -1, 0, 10, out) && near(out.t, 0.9) && near(out.u, 0.5), 'ray meets the round strand at its surface: ' + out.t);
ok(B.intersectTri(seg, 0, 0.5, 0.06, 1, 0, 0, -1, 0, 10, out) && near(out.t, 1 - 0.08), 'off centre, the round side');
ok(!B.intersectTri(seg, 0, 0.5, 0.2, 1, 0, 0, -1, 0, 10, out), 'passes beside');
ok(!B.intersectTri(seg, 0, 1.5, 0, 1, 0, 0, -1, 0, 10, out), 'passes beyond the end');
ok(!B.intersectTri(seg, 0, 0.5, 0, 0.1, 0, 0, 1, 0, 10, out), 'a ray leaving the surface does not hit it again');
ok(B.intersectTri(seg, 0, 0.5, 0, 1000, 0, 0, -1, 0, 1e4, out) && near(out.t, 999.9, 1e-3), 'far away');
const box = B.triBoxes(seg);
ok(near(box[1], -0.1) && near(box[4], 0.1) && near(box[0], -0.1) && near(box[3], 1.1), 'the box holds the radius');

// the whole coat through the tree: the same answers as trying every segment
const segs = F.strandSegments(A), n = segs.length / 8, tris = new Float32Array(n * 12);
for (let i = 0; i < n; i++) { const s = i * 8, o = i * 12; tris.set([segs[s], segs[s + 1], segs[s + 2], 0, segs[s + 4] - segs[s], segs[s + 5] - segs[s + 1], segs[s + 6] - segs[s + 2], 0, segs[s + 3], segs[s + 7], 0, B.CURVE], o); }
const scene = S.buildScene({ meshes: [{ tris }] });
let same = 0, hits = 0;
for (let r = 0; r < 60; r++) {
  const s = (r * 137 % n) * 8, d = [0.01, 0.02, -1], o = [0, 1, 2].map((k) => (segs[s + k] + segs[s + 4 + k]) / 2 - d[k]);
  let best = Infinity;
  for (let i = 0; i < n; i++) if (B.intersectTri(tris, i, ...o, ...d, 0, best, out)) best = out.t;
  const h = S.sceneHit(scene, o, d);
  if (h ? near(h.t, best) : best === Infinity) same++;
  if (h) hits++;
}
ok(same === 60 && hits > 20, `tree and brute force agree: ${same}/60, ${hits} hits`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
