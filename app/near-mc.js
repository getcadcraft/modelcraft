/* SPDX-License-Identifier: Apache-2.0 */
/**
 * near-mc.js: Find nearby (0.16 MW.1196). DOM-free. Every object at one level of the model that lies within a distance of a chosen
 * object, nearest first. The distance is the least gap between the SURFACES (triangle sets), in meters; the boxes of the objects are
 * only the first filter, so a long bar whose box overlaps the chosen one but whose surface stays away is not listed.
 *
 *   nearObjects(model, id, distance, { level = [] }) -> { rows: [{ id, name, distance, pointA, pointB, touching }], checked, skipped }
 *       id        the placement (group or component copy) in the open level; level = the path of the group being edited ([] = the model)
 *       rows      nearest first; pointA lies on the chosen object, pointB on the other one (meters, model coordinates)
 *       touching  the surfaces meet or cross (gap under 1e-6 m): distance 0. An object wholly inside another is NOT touching: the
 *                 distance is to the inner wall of the outer one.
 *       checked   objects looked at (not counting the chosen one); skipped: hidden objects and objects with no faces
 *   triDist(a, b) -> { d, pa, pb, hit }   the least distance between two triangles (each 9 numbers)
 */
import { worldFaces } from './io/ply.js';
import { BoxTree } from './bvh.js';

const TOUCH = 1e-6;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const at = (a, k) => [a[k * 3], a[k * 3 + 1], a[k * 3 + 2]];

/** Closest point of the triangle abc to p (Ericson). */
function closestOnTri(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
}

/** Closest points of the segments p1q1 and p2q2 (Ericson). */
function closestSegSeg(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  if (a <= 1e-24 && e <= 1e-24) { s = 0; t = 0; }
  else if (a <= 1e-24) { s = 0; t = clamp(f / e); }
  else {
    const c = dot(d1, r);
    if (e <= 1e-24) { t = 0; s = clamp(-c / a); }
    else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > 1e-24 * a * e ? clamp((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  return [[p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t]];
}

/** Where the segment pq crosses the triangle abc, or null. */
function segTri(p, q, a, b, c) {
  const d = sub(q, p), e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
  if (Math.abs(det) < 1e-30) return null;
  const f = 1 / det, s = sub(p, a), u = f * dot(s, h);
  if (u < -1e-12 || u > 1 + 1e-12) return null;
  const qv = cross(s, e1), v = f * dot(d, qv);
  if (v < -1e-12 || u + v > 1 + 1e-12) return null;
  const tt = f * dot(e2, qv);
  if (tt < -1e-12 || tt > 1 + 1e-12) return null;
  return [p[0] + d[0] * tt, p[1] + d[1] * tt, p[2] + d[2] * tt];
}

const d2of = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export function triDist(A, B) {
  const a = [at(A, 0), at(A, 1), at(A, 2)], b = [at(B, 0), at(B, 1), at(B, 2)];
  for (let i = 0; i < 3; i++) {
    const x = segTri(a[i], a[(i + 1) % 3], b[0], b[1], b[2]) || segTri(b[i], b[(i + 1) % 3], a[0], a[1], a[2]);
    if (x) return { d: 0, pa: x, pb: x, hit: true };
  }
  let best = Infinity, pa = null, pb = null;
  const take = (x, y) => { const k = d2of(x, y); if (k < best) { best = k; pa = x; pb = y; } };
  for (let i = 0; i < 3; i++) {
    take(a[i], closestOnTri(a[i], b[0], b[1], b[2]));
    const c = closestOnTri(b[i], a[0], a[1], a[2]); take(c, b[i]);
    for (let j = 0; j < 3; j++) { const [x, y] = closestSegSeg(a[i], a[(i + 1) % 3], b[j], b[(j + 1) % 3]); take(x, y); }
  }
  return { d: Math.sqrt(best), pa, pb, hit: false };
}

/** The triangles of every placement at `level`, world coordinates: Map(id -> { tris: Float64Array (9 per triangle), min, max }). */
function collect(model, level) {
  const def = model.context(level).def;
  const hidden = new Set([...def.insts].filter(([, i]) => i.hidden).map(([id]) => id));
  const lists = new Map();
  const n = level.length;
  worldFaces(model, (c, path) => {
    if (path.length <= n || level.some((p, k) => path[k] !== p)) return;
    const key = path[n];
    if (hidden.has(key)) return;
    let l = lists.get(key); if (!l) lists.set(key, l = []);
    for (let k = 0; k < 3; k++) l.push(c[k].pos[0], c[k].pos[1], c[k].pos[2]);
  }, { triangles: true });
  const out = new Map();
  for (const [key, l] of lists) {
    const tris = Float64Array.from(l), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) { const v = tris[i + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    out.set(key, { tris, min, max });
  }
  return { def, objs: out, hidden };
}

const boxGap = (p, q) => {
  let s = 0;
  for (let k = 0; k < 3; k++) { const g = Math.max(p.min[k] - q.max[k], q.min[k] - p.max[k], 0); s += g * g; }
  return Math.sqrt(s);
};

function treeOf(o) {
  if (o.tree) return o.tree;
  const n = o.tris.length / 9, b = new Float64Array(n * 6);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const v = [o.tris[i * 9 + k], o.tris[i * 9 + 3 + k], o.tris[i * 9 + 6 + k]];
    b[i * 6 + k] = Math.min(...v); b[i * 6 + 3 + k] = Math.max(...v);
  }
  o.boxes = b;
  return (o.tree = new BoxTree(b));
}

/** Least distance between two objects' surfaces, looked for only up to `limit` (null when it is over). */
function objDist(P, Q, limit) {
  const [S, L, swap] = P.tris.length <= Q.tris.length ? [P, Q, false] : [Q, P, true];
  const tree = treeOf(L), n = S.tris.length / 9;
  let best = limit + 1e-12, found = null;
  const tmp = new Float64Array(9);
  for (let i = 0; i < n && best > 0; i++) {
    const t = S.tris.subarray(i * 9, i * 9 + 9);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) { const x = t[v * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
    const g = best === Infinity ? 0 : best;
    tree.box([lo[0] - g, lo[1] - g, lo[2] - g], [hi[0] + g, hi[1] + g, hi[2] + g], (j) => {
      tmp.set(L.tris.subarray(j * 9, j * 9 + 9));
      const r = triDist(t, tmp);
      if (r.d <= best) { best = r.d; found = r; }
      return best <= 0;
    });
  }
  if (!found) return null;
  return swap ? { d: found.d, pa: found.pb, pb: found.pa, hit: found.hit } : found;
}

export function nearObjects(model, id, distance, { level = [] } = {}) {
  const { def, objs, hidden } = collect(model, level);
  const me = objs.get(id);
  const rows = [];
  let checked = 0, skipped = 0;
  for (const [iid, inst] of def.insts) {
    if (iid === id) continue;
    if (!objs.has(iid)) { skipped++; continue; }
    checked++;
    const o = objs.get(iid);
    if (!me) continue;
    if (boxGap(me, o) > distance) continue;
    const r = objDist(me, o, distance);
    if (!r || r.d > distance) continue;
    const touching = r.hit || r.d < TOUCH;
    rows.push({ id: iid, name: inst.name || model.defs.get(inst.def)?.name || '', distance: touching ? 0 : r.d, pointA: r.pa, pointB: r.pb, touching });
  }
  rows.sort((a, b) => a.distance - b.distance || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { rows, checked, skipped, found: !!me };
}
