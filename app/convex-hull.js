/* SPDX-License-Identifier: Apache-2.0 */
/**
 * convex-hull.js — the convex hull of a cloud of points, and the box round it (0.13 MW.105, the Wrap command). No DOM, no imports.
 * Our own incremental hull: weld equal points on a grid, start from a tetrahedron of extreme points, then add the furthest outside
 * point of a face, remove the faces it sees and fill the hole it leaves. Faces on one plane are merged into one flat polygon and
 * cut into a fan again, and a point that only lies on an edge between two planes is dropped, so a cube is 8 corners and 12
 * triangles however many points lie on its faces.
 *
 *   hullTris(points, {eps})   points = flat [x, y, z, x, y, z, …] in model units
 *                             → {ok: true, tris, stats} or {ok: false, code}; code 'empty' | 'point' | 'line' | 'flat' |
 *                             'too-many' | 'degenerate'. tris = [[a, b, c], …], each a [x, y, z], facing outward.
 *   boxTris(points, margin)   the 12 triangles of the axis-aligned box, grown by margin on every side; same result shape.
 *   stats                     {size: [dx, dy, dz], volume, triangles, pointsIn, pointsWelded, pointsOnHull}
 *   MAX_POINTS                400000 (after welding)
 */
export const MAX_POINTS = 400000;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

function boxOf(P) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const p of P) for (let k = 0; k < 3; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; }
  return { mn, mx };
}

function readPoints(points) {
  const P = [];
  for (let i = 0; i + 2 < points.length; i += 3) {
    const x = +points[i], y = +points[i + 1], z = +points[i + 2];
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) P.push([x, y, z]);
  }
  return P;
}

function volumeOf(tris) {
  let v = 0;
  for (const [a, b, c] of tris) v += dot(a, cross(b, c));
  return v / 6;
}

function statsOf(tris, sizeBox, pointsIn, pointsWelded) {
  const key = new Set();
  for (const t of tris) for (const p of t) key.add(p[0] + ',' + p[1] + ',' + p[2]);
  return { size: [0, 1, 2].map((k) => sizeBox.mx[k] - sizeBox.mn[k]), volume: volumeOf(tris), triangles: tris.length, pointsIn, pointsWelded, pointsOnHull: key.size };
}

/** Weld points that fall in the same grid cell of width eps (the first one of a cell stays). */
function weld(P, eps) {
  const seen = new Map(), out = [];
  for (const p of P) {
    const k = Math.round(p[0] / eps) + ',' + Math.round(p[1] / eps) + ',' + Math.round(p[2] / eps);
    if (!seen.has(k)) { seen.set(k, 1); out.push(p); }
  }
  return out;
}

export function hullTris(points, { eps } = {}) {
  const raw = readPoints(points || []);
  if (!raw.length) return { ok: false, code: 'empty' };
  const box0 = boxOf(raw);
  const diag = len(sub(box0.mx, box0.mn));
  const e = eps > 0 ? eps : (diag > 0 ? 1e-7 * diag : 1e-12);
  const P = weld(raw, e);
  if (P.length > MAX_POINTS) return { ok: false, code: 'too-many' };
  if (P.length < 2) return { ok: false, code: 'point' };

  // first tetrahedron from extreme points
  let i0 = 0, i1 = 0;
  {
    const ext = [];
    for (let k = 0; k < 3; k++) {
      let lo = 0, hi = 0;
      for (let i = 1; i < P.length; i++) { if (P[i][k] < P[lo][k]) lo = i; if (P[i][k] > P[hi][k]) hi = i; }
      ext.push(lo, hi);
    }
    let best = -1;
    for (const a of ext) for (const b of ext) { const d = len(sub(P[a], P[b])); if (d > best) { best = d; i0 = a; i1 = b; } }
    if (best <= e) return { ok: false, code: 'point' };
  }
  const ax = sub(P[i1], P[i0]), axl = len(ax);
  let i2 = -1, bestD = e;
  for (let i = 0; i < P.length; i++) { const d = len(cross(ax, sub(P[i], P[i0]))) / axl; if (d > bestD) { bestD = d; i2 = i; } }
  if (i2 < 0) return { ok: false, code: 'line' };
  let nrm = cross(ax, sub(P[i2], P[i0])); nrm = nrm.map((v) => v / len(nrm));
  let i3 = -1; bestD = e;
  for (let i = 0; i < P.length; i++) { const d = Math.abs(dot(nrm, sub(P[i], P[i0]))); if (d > bestD) { bestD = d; i3 = i; } }
  if (i3 < 0) return { ok: false, code: 'flat' };

  // faces: {v: [a, b, c], n, d, out: [point indexes], live}
  const faces = [];
  const mid = [0, 1, 2].map((k) => (P[i0][k] + P[i1][k] + P[i2][k] + P[i3][k]) / 4);
  const make = (a, b, c) => {
    let n = cross(sub(P[b], P[a]), sub(P[c], P[a]));
    const l = len(n); n = [n[0] / l, n[1] / l, n[2] / l];
    const f = { v: [a, b, c], n, d: dot(n, P[a]), out: [], live: true };
    faces.push(f);
    return f;
  };
  const edges = new Map();   // "a,b" → face having the directed edge a→b
  const link = (f) => { const [a, b, c] = f.v; edges.set(a + ',' + b, f); edges.set(b + ',' + c, f); edges.set(c + ',' + a, f); };
  const unlink = (f) => { const [a, b, c] = f.v; edges.delete(a + ',' + b); edges.delete(b + ',' + c); edges.delete(c + ',' + a); };
  const first = [];
  for (const t of [[i0, i1, i2], [i0, i1, i3], [i1, i2, i3], [i0, i2, i3]]) {
    let [a, b, c] = t;
    const n = cross(sub(P[b], P[a]), sub(P[c], P[a]));
    if (dot(n, sub(mid, P[a])) > 0) [b, c] = [c, b];
    first.push(make(a, b, c));
  }
  for (const f of first) link(f);
  const used = new Set([i0, i1, i2, i3]);
  const dist = (f, i) => dot(f.n, P[i]) - f.d;
  const assign = (i, list) => { for (const f of list) if (f.live && dist(f, i) > e) { f.out.push(i); return; } };
  for (let i = 0; i < P.length; i++) if (!used.has(i)) assign(i, first);

  const queue = faces.filter((f) => f.out.length);
  while (queue.length) {
    const f0 = queue.pop();
    if (!f0.live || !f0.out.length) continue;
    let pi = f0.out[0], pd = dist(f0, pi);
    for (const i of f0.out) { const d = dist(f0, i); if (d > pd) { pd = d; pi = i; } }
    // faces the point sees, joined through shared edges
    const seen = new Set([f0]), stack = [f0];
    while (stack.length) {
      const f = stack.pop();
      const [a, b, c] = f.v;
      for (const [x, y] of [[a, b], [b, c], [c, a]]) {
        const g = edges.get(y + ',' + x);
        if (g && !seen.has(g) && dist(g, pi) > e) { seen.add(g); stack.push(g); }
      }
    }
    const horizon = [];
    for (const f of seen) {
      const [a, b, c] = f.v;
      for (const [x, y] of [[a, b], [b, c], [c, a]]) { const g = edges.get(y + ',' + x); if (!seen.has(g)) horizon.push([x, y]); }
    }
    const orphans = [];
    for (const f of seen) { for (const i of f.out) if (i !== pi) orphans.push(i); f.live = false; unlink(f); }
    const fresh = horizon.map(([x, y]) => make(x, y, pi));
    for (const f of fresh) link(f);
    for (const i of orphans) assign(i, fresh);
    for (const f of fresh) if (f.out.length) queue.push(f);
  }
  const live = faces.filter((f) => f.live);
  for (const f of live) {   // every edge must have its twin, else the run broke down on bad numbers
    const [a, b, c] = f.v;
    for (const [x, y] of [[a, b], [b, c], [c, a]]) if (!edges.get(y + ',' + x)) return { ok: false, code: 'degenerate' };
  }

  // merge faces on one plane (normals agree within 1e-9) that touch along an edge
  const gid = new Map(live.map((f, i) => [f, i]));
  const par = live.map((_, i) => i);
  const root = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  for (const f of live) {
    const [a, b, c] = f.v;
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      const g = edges.get(y + ',' + x);
      if (g && Math.hypot(f.n[0] - g.n[0], f.n[1] - g.n[1], f.n[2] - g.n[2]) < 1e-9) par[root(gid.get(f))] = root(gid.get(g));
    }
  }
  const group = (f) => root(gid.get(f));
  // a point that touches fewer than three planes lies on an edge or inside a plane: it is not a corner
  const touch = new Map();
  for (const f of live) for (const v of f.v) { if (!touch.has(v)) touch.set(v, new Set()); touch.get(v).add(group(f)); }
  const corner = (v) => touch.get(v).size >= 3;
  const byGroup = new Map();
  for (const f of live) { const g = group(f); if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(f); }
  const tris = [];
  const hullPts = new Set();
  for (const fs of byGroup.values()) {
    if (fs.length === 1) {
      const f = fs[0];
      if (f.v.every(corner)) { tris.push(f.v.map((i) => P[i])); f.v.forEach((i) => hullPts.add(i)); continue; }
    }
    const g = group(fs[0]), next = new Map();
    for (const f of fs) {
      const [a, b, c] = f.v;
      for (const [x, y] of [[a, b], [b, c], [c, a]]) { const t = edges.get(y + ',' + x); if (!t || group(t) !== g) next.set(x, y); }
    }
    const start = next.keys().next().value;
    const loop = [];
    let cur = start;
    do { loop.push(cur); cur = next.get(cur); } while (cur !== undefined && cur !== start && loop.length <= next.size);
    const cs = loop.filter(corner);
    if (cs.length < 3) return { ok: false, code: 'degenerate' };
    for (let k = 1; k + 1 < cs.length; k++) tris.push([P[cs[0]], P[cs[k]], P[cs[k + 1]]]);
    cs.forEach((i) => hullPts.add(i));
  }
  const stats = statsOf(tris, boxOf(P), raw.length, P.length);
  stats.pointsOnHull = hullPts.size;
  return { ok: true, tris, stats };
}

export function boxTris(points, margin = 0) {
  const raw = readPoints(points || []);
  if (!raw.length) return { ok: false, code: 'empty' };
  const m = Number.isFinite(+margin) && +margin > 0 ? +margin : 0;
  const { mn, mx } = boxOf(raw);
  const lo = mn.map((v) => v - m), hi = mx.map((v) => v + m);
  const diag = len(sub(mx, mn));
  const e = diag > 0 ? 1e-7 * diag : 1e-12;
  if (m === 0 && [0, 1, 2].some((k) => hi[k] - lo[k] <= e)) return { ok: false, code: 'flat' };
  const c = (i) => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]];
  // faces listed as corner index quads, counter-clockwise seen from outside
  const quads = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]];
  const tris = [];
  for (const [a, b, d, f] of quads) tris.push([c(a), c(b), c(d)], [c(a), c(d), c(f)]);
  const stats = { size: [0, 1, 2].map((k) => hi[k] - lo[k]), volume: volumeOf(tris), triangles: 12, pointsIn: raw.length, pointsWelded: raw.length, pointsOnHull: 8 };
  return { ok: true, tris, stats };
}
