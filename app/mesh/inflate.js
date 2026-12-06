/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/inflate.js — Inflate (0.13 MW.84), DOM-free: a closed flat outline (or outlines with holes) becomes a soft, closed
 * solid. Our own method, from published geometry only:
 *   1. the outline is cut into pieces no longer than `detail`; an even grid of points at spacing `detail` (centred on the
 *      outline's box) fills the inside, kept half a spacing away from the outline; outer loops and holes by even-odd;
 *   2. the points are triangulated by Bowyer–Watson Delaunay insertion (A. Watson 1981, D. Bowyer 1981), on points moved by
 *      a hair (1e-4 of the spacing) so that grid points on one circle do not tie; triangles outside the shape (centre by
 *      even-odd) are dropped; an outline piece the triangulation lacks is split at its middle and the work redone
 *      (conforming Delaunay), so the rim of the result is exactly the outline;
 *   3. each inner point gets a height from its distance d to the nearest outline piece (holes count): D = the largest such
 *      distance; round = h·sqrt(1 − (1 − d/D)²), flat = the same reaching full height at d = 0.4 D, pointed = h·d/D;
 *   4. the heights are relaxed (each inner point moves half-way to the mean of its neighbours, 3 passes) so ridges where two
 *      distances meet are soft; the rim stays at 0.
 * Rim points are shared by top and bottom, so the mesh is closed; the back of 'one' is the same triangulation flat.
 * The faces are triangles (no quad pairing; sculpting and Subdivide work on triangles).
 *
 *   inflateOutline(loops, {height, heightMode 'length' | 'share', profile, sides, detail, z}) → Mesh   (throws Error with .code)
 *   inflateCurve(curve, settings) → Mesh    a curve's splines (mesh/curve.js data), refusing open or not flat curves
 *   cleanInflate(x) → settings | null · INFLATE_DEFAULTS · outlineProblem(loops) → 'crossing' | 'empty' | null
 */
import { Mesh } from '../mesh.js';
import { sample } from './curve.js';

export const PROFILES = ['round', 'flat', 'pointed'];
export const INFLATE_DEFAULTS = { height: 0.25, heightMode: 'length', profile: 'round', sides: 'both', detail: 0.05, follow: true, src: null };
const MAX_POINTS = 60000;
const fail = (code, msg) => { const e = new Error(msg || code); e.code = code; return e; };

/** Settings from a file (untrusted): clamped; null when not an object. */
export function cleanInflate(x) {
  if (!x || typeof x !== 'object') return null;
  const n = (v, d, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const D = INFLATE_DEFAULTS;
  const mode = x.heightMode === 'share' ? 'share' : 'length';
  return {
    height: n(x.height, D.height, 1e-9, 1e6), heightMode: mode, profile: PROFILES.includes(x.profile) ? x.profile : D.profile,
    sides: x.sides === 'one' ? 'one' : 'both', detail: n(x.detail, D.detail, 1e-6, 1e6), follow: x.follow !== false,
    src: typeof x.src === 'string' && x.src.length <= 64 ? x.src : null,
  };
}

// ---- 2D helpers ----
const segDist2 = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l > 0 ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + t * dx - px, y = ay + t * dy - py;
  return x * x + y * y;
};
function inside(loops, x, y) {
  let c = false;
  for (const L of loops) for (let i = 0, j = L.length - 1; i < L.length; j = i++) {
    const a = L[i], b = L[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
/** Two segments cross properly (sharing an end does not count). */
function cross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(a, b, c), d2 = o(a, b, d), d3 = o(c, d, a), d4 = o(c, d, b);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
/** 'empty' (fewer than 3 points or no area), 'crossing' (an outline crosses itself or another), or null. */
export function outlineProblem(loops) {
  if (!loops.length || loops.some((L) => L.length < 3)) return 'empty';
  const segs = [];
  for (const L of loops) for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; segs.push([a, b, Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]); }
  segs.sort((p, q) => p[2] - q[2]);
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length && segs[j][2] <= segs[i][3]; j++) {
    const p = segs[i], q = segs[j];
    if (q[4] > p[5] || q[5] < p[4]) continue;
    if (cross(p[0], p[1], q[0], q[1])) return 'crossing';
  }
  let area = 0;
  for (const L of loops) for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; area += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(area) < 1e-18 ? 'empty' : null;
}
/** Cut each loop so no piece is longer than `h`; drop repeated points. */
function resample(loops, h) {
  return loops.map((L) => {
    const P = L.filter((p, i) => { const q = L[(i + L.length - 1) % L.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-12; });
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / h));
      for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    return out;
  });
}

/** Bowyer–Watson on points (jittered copies are passed in). → triangles [a, b, c] CCW, over the real points only. */
function delaunay(P) {
  const n = P.length;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = Math.max(x1 - x0, y1 - y0, 1e-9) * 40, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const V = P.concat([[cx - s, cy - s], [cx + s, cy - s], [cx, cy + s]]);
  const tris = [];   // {a, b, c, x, y, r2, dead}
  const mk = (a, b, c) => {
    const ax = V[a][0], ay = V[a][1], bx = V[b][0] - ax, by = V[b][1] - ay, qx = V[c][0] - ax, qy = V[c][1] - ay;
    const d = 2 * (bx * qy - by * qx);
    const ux = (qy * (bx * bx + by * by) - by * (qx * qx + qy * qy)) / d, uy = (bx * (qx * qx + qy * qy) - qx * (bx * bx + by * by)) / d;
    return { a, b, c, x: ax + ux, y: ay + uy, r2: ux * ux + uy * uy, dead: false };
  };
  tris.push(mk(n, n + 1, n + 2));
  // insert in a grid-friendly order (sorted by x then y keeps cavities small)
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => P[i][0] - P[j][0] || P[i][1] - P[j][1]);
  let live = [tris[0]];
  for (const i of order) {
    const [px, py] = V[i], bad = [], keep = [];
    for (const t of live) { const dx = px - t.x, dy = py - t.y; if (dx * dx + dy * dy < t.r2) bad.push(t); else keep.push(t); }
    const edges = new Map();
    for (const t of bad) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
      const k = u < v ? u + ',' + v : v + ',' + u;
      if (edges.has(k)) edges.delete(k); else edges.set(k, [u, v]);
    }
    for (const [u, v] of edges.values()) {
      const ax = V[u][0], ay = V[u][1];
      keep.push(((V[v][0] - ax) * (py - ay) - (V[v][1] - ay) * (px - ax)) > 0 ? mk(u, v, i) : mk(v, u, i));
    }
    live = keep;
  }
  return live.filter((t) => t.a < n && t.b < n && t.c < n).map((t) => [t.a, t.b, t.c]);
}

/**
 * The flat triangulated shape: {pts: [[x, y]], rim: count (the first `rim` points are the outline's, loop after loop),
 * loops: [[indices]], tris}. Throws 'toomany' when the work would pass the limit.
 */
function triangulate(loops0, detail) {
  let loops = resample(loops0, detail);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const L of loops) for (const [x, y] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (((x1 - x0) / detail + 1) * ((y1 - y0) / detail + 1) > MAX_POINTS * 3) throw fail('toomany');
  const flat = loops.flat();
  const segs = [];
  for (const L of loops) for (let i = 0; i < L.length; i++) segs.push([L[i][0], L[i][1], L[(i + 1) % L.length][0], L[(i + 1) % L.length][1]]);
  const near2 = (x, y) => { let m = Infinity; for (const s of segs) { const d = segDist2(x, y, s[0], s[1], s[2], s[3]); if (d < m) m = d; } return m; };
  const grid = [];
  const kx = Math.ceil((cx - x0) / detail), ky = Math.ceil((cy - y0) / detail), lim2 = (0.5 * detail) ** 2;
  for (let i = -kx; i <= kx; i++) for (let j = -ky; j <= ky; j++) {
    const x = cx + i * detail, y = cy + j * detail;
    if (inside(loops, x, y) && near2(x, y) >= lim2) grid.push([x, y]);
  }
  if (flat.length + grid.length > MAX_POINTS) throw fail('toomany');
  for (let pass = 0; pass < 10; pass++) {
    const rimN = loops.reduce((s, L) => s + L.length, 0);
    const pts = loops.flat().concat(grid);
    const J = pts.map((p, i) => [p[0] + detail * 1e-4 * (((i * 2654435761) % 1000) / 1000 - 0.5), p[1] + detail * 1e-4 * (((i * 40503 + 17) % 997) / 997 - 0.5)]);
    const all = delaunay(J);
    const keepT = all.filter(([a, b, c]) => inside(loops, (pts[a][0] + pts[b][0] + pts[c][0]) / 3, (pts[a][1] + pts[b][1] + pts[c][1]) / 3));
    const have = new Set();
    for (const [a, b, c] of keepT) for (const [u, v] of [[a, b], [b, c], [c, a]]) have.add(u + ',' + v);
    // every outline piece must be an edge of a kept triangle (either direction), else it is split at its middle
    let base = 0, missing = 0;
    const idx = [], next = [];
    for (const L of loops) {
      const ids = L.map((_, i) => base + i), out = [];
      for (let i = 0; i < L.length; i++) {
        const u = ids[i], v = ids[(i + 1) % L.length];
        out.push(L[i]);
        if (!have.has(u + ',' + v) && !have.has(v + ',' + u)) { missing++; const a = L[i], b = L[(i + 1) % L.length]; out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
      }
      idx.push(ids); next.push(out); base += L.length;
    }
    if (!missing) return { pts, rim: rimN, loops: idx, tris: keepT, segs };
    loops = next;
    if (loops.flat().length + grid.length > MAX_POINTS) throw fail('toomany');
  }
  throw fail('failed');
}

/** loops: closed flat outlines ([[x, y]…], not repeating the first point); even-odd. → a closed Mesh. */
export function inflateOutline(loops0, opt = {}) {
  const s = { ...INFLATE_DEFAULTS, ...opt };
  const bad = outlineProblem(loops0);
  if (bad) throw fail(bad);
  const detail = Math.max(1e-6, s.detail);
  const T = triangulate(loops0, detail);
  const { pts, rim, tris, segs } = T, n = pts.length;
  // distances and D
  const d = new Float64Array(n);
  let D = 0;
  for (let i = rim; i < n; i++) {
    let m = Infinity;
    for (const g of segs) { const q = segDist2(pts[i][0], pts[i][1], g[0], g[1], g[2], g[3]); if (q < m) m = q; }
    d[i] = Math.sqrt(m); if (d[i] > D) D = d[i];
  }
  if (!(D > 0)) throw fail('thin');
  const height = s.heightMode === 'share' ? s.height * 2 * D : s.height;
  const prof = (dd) => {
    const u = dd / D;
    if (s.profile === 'pointed') return u;
    const v = s.profile === 'flat' ? Math.min(1, u / 0.4) : u;
    return Math.sqrt(Math.max(0, 1 - (1 - v) * (1 - v)));
  };
  const h = new Float64Array(n);
  for (let i = rim; i < n; i++) h[i] = prof(d[i]);
  // relax: neighbours from the triangles
  const nb = Array.from({ length: n }, () => new Set());
  for (const [a, b, c] of tris) { nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  for (let pass = 0; pass < 3; pass++) {
    const g = h.slice();
    for (let i = rim; i < n; i++) { let m = 0; for (const j of nb[i]) m += h[j]; if (nb[i].size) g[i] = 0.5 * h[i] + 0.5 * (m / nb[i].size); }
    h.set(g);
  }
  const z0 = opt.z || 0, both = s.sides !== 'one';
  const P = [], F = [];
  for (let i = 0; i < n; i++) P.push([pts[i][0], pts[i][1], z0 + (i < rim ? 0 : h[i] * height)]);
  // bottom: the rim is shared; inner points are their own (mirrored for both sides, flat for one)
  const bot = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (i < rim) bot[i] = i;
    else { bot[i] = P.length; P.push([pts[i][0], pts[i][1], z0 - (both ? h[i] * height : 0)]); }
  }
  for (const [a, b, c] of tris) { F.push([a, b, c]); F.push([bot[a], bot[c], bot[b]]); }
  return Mesh.fromLists(P, F);
}

/** The outlines of a curve's splines (closed, flat, mesh/curve.js `sample`) → {loops, z}; throws 'open' | 'notflat' | 'empty'. */
export function curveOutlines(curve) {
  const loops = [];
  let z = null, scale = 0;
  for (const sp of curve?.splines || []) {
    const S = sample(sp);
    if (S.pts.length < 2) continue;
    if (!S.closed) throw fail('open');
    for (const q of S.pts) { if (z === null) z = q.p[2]; scale = Math.max(scale, Math.abs(q.p[0]), Math.abs(q.p[1])); if (Math.abs(q.p[2] - z) > 1e-6 * Math.max(1, scale)) throw fail('notflat'); }
    let pts = S.pts.map((q) => [q.p[0], q.p[1]]);
    const a = pts[0], b = pts[pts.length - 1];
    if (pts.length > 2 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-12) pts = pts.slice(0, -1);
    loops.push(pts);
  }
  if (!loops.length) throw fail('empty');
  return { loops, z: z || 0 };
}
/** The curve an inflated object is made from: following its source (a curve object in `defs`), the source's splines. */
export function effectiveCurve(defs, curve) {
  const i = curve?.inflate;
  if (!i || !i.follow || !i.src) return curve;
  const src = defs.get(i.src)?.curve;
  return src && !src.inflate ? { ...curve, splines: src.splines } : curve;
}
export function inflateCurve(curve, settings) {
  const { loops, z } = curveOutlines(curve);
  return inflateOutline(loops, { ...settings, z });
}
