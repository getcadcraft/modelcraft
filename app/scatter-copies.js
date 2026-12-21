/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scatter-copies.js — Scatter copies: where copies of an object stand over some faces or a ground shape, and how each one is turned
 * and sized (0.13 MW.116). Plain arrays, no DOM, no three.js; the window is scatter-copies-dialog.js. Every list of numbers comes from
 * a seeded generator (mulberry of scale-each.js), so the same seed and the same input always give the same places in the same order.
 * Points are {p: [x, y, z], n: [x, y, z]}; matrices are 4 × 4, 16 numbers, column by column (the translation in 12–14, as vec.js).
 *
 *   areaOfFaces(tris)             tris = [[a, b, c], …] corner points → {tris, normals, areas, total, centre, normal, frame: [u, v]}
 *   areaOfShape({kind, r | w, h, origin})   a circle (inscribed 128-gon) or a rectangle on the ground plane about origin
 *   scatterRandom(area, {count | perArea, minDist, seed})   → {points, unplaced}
 *   scatterSunflower(area, {count, spacing})                → {points, unplaced}   point k (0 first) at k × 137.50776°, spacing × √k
 *   scatterSpiral(area, {turns, r0, r1, step, rise})        → {points, unplaced}   straight distance `step` between neighbours
 *   vary(points, {sizeMin, sizeMax, turnMax, tiltMax, ramp, upright, seed}) → [matrix]  (second stream: places do not move)
 *   pickWeighted(n, weights, seed) → [index]
 *   tufts(points, {tuft, radius, seed}) → points   each place becomes `tuft` copies: the first on the place, the others inside `radius` in its plane (0.16 MW.1146)
 *   patternAt(p, size, seed) → 0…1   a smooth seeded pattern with patches about `size` wide; vary's `pattern: {size, strength}` and scatterRandom's `thick: {size, strength}` use it
 *   countFor(area, opts) → the number of copies a random layout asks for
 * Too many copies (above MAX_POINTS) throws a ScatterError with code 'too-many' and .count; the window says it in words.
 */
import { mulberry } from './scale-each.js';

export const MAX_POINTS = 20000;
export const GOLDEN_ANGLE = 137.50776405003785;   // degrees

export class ScatterError extends Error {
  constructor(code, extra = {}) { super(code); this.code = code; Object.assign(this, extra); }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a); return l > 1e-300 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; };

/** Two axes standing square to n: u level with the ground (when n is not vertical), v = n × u. */
export function frameOf(n) {
  n = unit(n);
  let u;
  if (Math.abs(n[2]) > 0.9999) u = [1, 0, 0];
  else u = unit(cross([0, 0, 1], n));
  return [u, cross(n, u)];
}

export function areaOfFaces(tris) {
  const t = [], normals = [], areas = [];
  let total = 0;
  const c = [0, 0, 0], nsum = [0, 0, 0];
  for (const tr of tris) {
    const x = cross(sub(tr[1], tr[0]), sub(tr[2], tr[0])), a = len(x) / 2;
    if (!(a > 1e-12)) continue;
    t.push(tr); areas.push(a); normals.push(unit(x)); total += a;
    for (let i = 0; i < 3; i++) { nsum[i] += x[i] / 2; c[i] += (a * (tr[0][i] + tr[1][i] + tr[2][i])) / 3; }
  }
  if (!t.length) throw new ScatterError('no-area');
  const centre = c.map((v) => v / total);
  const normal = len(nsum) > 1e-9 * total ? unit(nsum) : [0, 0, 1];
  return { tris: t, normals, areas, total, centre, normal, frame: frameOf(normal) };
}

/** A ground shape about origin ([x, y, z], default 0,0,0): {kind: 'circle', r} or {kind: 'rect', w, h} (w along x, h along y, origin in the middle). */
export function areaOfShape(shape) {
  const o = shape.origin || [0, 0, 0];
  if (shape.kind === 'circle') {
    const r = Number(shape.r);
    if (!(r > 0)) throw new ScatterError('bad-shape');
    const N = 128, P = [];
    for (let i = 0; i < N; i++) { const a = (2 * Math.PI * i) / N; P.push([o[0] + r * Math.cos(a), o[1] + r * Math.sin(a), o[2]]); }
    return areaOfFaces(P.map((p, i) => [o.slice(), p, P[(i + 1) % N]]));
  }
  if (shape.kind === 'rect') {
    const w = Number(shape.w) / 2, h = Number(shape.h) / 2;
    if (!(w > 0 && h > 0)) throw new ScatterError('bad-shape');
    const q = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [o[0] + x, o[1] + y, o[2]]);
    return areaOfFaces([[q[0], q[1], q[2]], [q[0], q[2], q[3]]]);
  }
  throw new ScatterError('bad-shape');
}

// smooth seeded value noise, the same as noise3 of mesh/modifiers.js (copied here so this file stays free of the mesh code)
function hash3(x, y, z, seed) { let h = (x * 374761393 + y * 668265263 + z * 1274126177 + seed * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function noise3(x, y, z, seed = 1) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const sm = (t) => t * t * (3 - 2 * t), u = sm(xf), v = sm(yf), w = sm(zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz, seed);
  return 2 * L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) - 1;
}
/** The pattern's value 0…1 at point p: patches about `size` wide; stretched (the raw noise seldom nears its ends) so small and large values both occur. */
export function patternAt(p, size, seed) {
  if (!(size > 0)) throw new ScatterError('bad-patch');
  const sd = ((Number(seed) | 0) % 100003) + 1;
  return Math.min(1, Math.max(0, 0.5 + 0.9 * noise3(p[0] / size + 0.37, p[1] / size + 0.61, p[2] / size + 0.13, sd)));
}
const mixSeedP = (seed, salt) => ((Number(seed) | 0) ^ salt) >>> 0;

const checkCount = (n) => { if (!(n <= MAX_POINTS)) throw new ScatterError('too-many', { count: n, max: MAX_POINTS }); };

export function countFor(area, opts = {}) {
  if (opts.count !== undefined && opts.count !== null && opts.count !== '') return Math.max(0, Math.floor(Number(opts.count)) || 0);
  return Math.max(0, Math.round((Number(opts.perArea) || 0) * area.total));
}

export function scatterRandom(area, opts = {}) {
  const count = countFor(area, opts);
  checkCount(count);
  const rnd = mulberry(opts.seed ?? 1);
  const cum = [];
  let s = 0;
  for (const a of area.areas) { s += a; cum.push(s); }
  const minDist = Number(opts.minDist) > 0 ? Number(opts.minDist) : 0, md2 = minDist * minDist;
  const grid = new Map();
  const cellKey = (i, j, k) => i + ',' + j + ',' + k;
  const near = (p) => {
    const i = Math.floor(p[0] / minDist), j = Math.floor(p[1] / minDist), k = Math.floor(p[2] / minDist);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const l = grid.get(cellKey(i + a, j + b, k + c));
      if (l) for (const q of l) if ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2 < md2) return true;
    }
    return false;
  };
  const points = [];
  let unplaced = 0;
  // thickness follows the pattern: a tried place is kept with the chance 1 - strength × (1 - pattern there), from a stream of its own
  const th = opts.thick && Number(opts.thick.strength) > 0 ? opts.thick : null;
  if (th && !(Number(th.size) > 0)) throw new ScatterError('bad-patch');
  const keepRnd = th ? mulberry(mixSeedP(opts.seed ?? 1, 0x1b873593)) : null;
  const maxTries = th ? 500 : minDist ? 30 : 1;
  for (let n = 0; n < count; n++) {
    let got = null;
    for (let tries = 0; tries < maxTries && !got; tries++) {
      const x = rnd() * s, r1 = rnd(), r2 = rnd();
      let lo = 0, hi = cum.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] > x) hi = mid; else lo = mid + 1; }
      const T = area.tris[lo], q = Math.sqrt(r1), w0 = 1 - q, w1 = q * (1 - r2), w2 = q * r2;
      const p = [0, 1, 2].map((i) => w0 * T[0][i] + w1 * T[1][i] + w2 * T[2][i]);
      if (th && keepRnd() >= 1 - Math.min(1, Number(th.strength)) * (1 - patternAt(p, Number(th.size), mixSeedP(opts.seed ?? 1, 0x2545f491)))) continue;
      if (minDist && near(p)) continue;
      got = { p, n: area.normals[lo].slice() };
    }
    if (!got) { unplaced++; continue; }
    points.push(got);
    if (minDist) {
      const key = cellKey(Math.floor(got.p[0] / minDist), Math.floor(got.p[1] / minDist), Math.floor(got.p[2] / minDist));
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(got.p);
    }
  }
  return { points, unplaced };
}

/** Drops plane positions (x, y in the area's frame about its centre) onto the faces along the area's normal; null when it misses. */
function dropper(area) {
  const [u, v] = area.frame, n = area.normal, c = area.centre;
  const proj = area.tris.map((T, idx) => {
    const P = T.map((q) => { const d = sub(q, c); return [dot(d, u), dot(d, v), dot(d, n)]; });
    return { P, idx, x0: Math.min(P[0][0], P[1][0], P[2][0]), x1: Math.max(P[0][0], P[1][0], P[2][0]), y0: Math.min(P[0][1], P[1][1], P[2][1]), y1: Math.max(P[0][1], P[1][1], P[2][1]) };
  });
  let X0 = Infinity, X1 = -Infinity, Y0 = Infinity, Y1 = -Infinity;
  for (const t of proj) { X0 = Math.min(X0, t.x0); X1 = Math.max(X1, t.x1); Y0 = Math.min(Y0, t.y0); Y1 = Math.max(Y1, t.y1); }
  const G = Math.max(1, Math.min(128, Math.ceil(Math.sqrt(proj.length))));
  const cw = (X1 - X0) / G || 1, ch = (Y1 - Y0) / G || 1;
  const cells = Array.from({ length: G * G }, () => []);
  const ci = (x, y) => [Math.min(G - 1, Math.max(0, Math.floor((x - X0) / cw))), Math.min(G - 1, Math.max(0, Math.floor((y - Y0) / ch)))];
  for (const t of proj) {
    const [a, b] = ci(t.x0, t.y0), [e, f] = ci(t.x1, t.y1);
    for (let i = a; i <= e; i++) for (let j = b; j <= f; j++) cells[j * G + i].push(t);
  }
  return (x, y) => {
    if (x < X0 - 1e-9 || x > X1 + 1e-9 || y < Y0 - 1e-9 || y > Y1 + 1e-9) return null;
    const [i, j] = ci(x, y);
    let best = null, bh = Infinity;
    for (const t of cells[j * G + i]) {
      const [A, B, C] = t.P;
      const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
      if (Math.abs(d) < 1e-18) continue;   // standing on edge, along the normal
      const w0 = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / d, w1 = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / d, w2 = 1 - w0 - w1;
      const e = -1e-9;
      if (w0 < e || w1 < e || w2 < e) continue;
      const h = w0 * A[2] + w1 * B[2] + w2 * C[2];
      if (Math.abs(h) < Math.abs(bh)) { bh = h; best = t; }
    }
    if (!best) return null;
    return { p: [0, 1, 2].map((q) => c[q] + u[q] * x + v[q] * y + n[q] * bh), n: area.normals[best.idx].slice() };
  };
}

export function scatterSunflower(area, opts = {}) {
  const count = Math.max(0, Math.floor(Number(opts.count)) || 0), spacing = Number(opts.spacing);
  checkCount(count);
  if (!(spacing > 0)) throw new ScatterError('bad-spacing');
  const drop = dropper(area), points = [];
  let unplaced = 0;
  for (let k = 0; k < count; k++) {
    const a = (k * GOLDEN_ANGLE * Math.PI) / 180, r = spacing * Math.sqrt(k);
    const q = drop(r * Math.cos(a), r * Math.sin(a));
    if (q) { q.k = k; points.push(q); } else unplaced++;
  }
  return { points, unplaced };
}

export function scatterSpiral(area, opts = {}) {
  const turns = Number(opts.turns), r0 = Number(opts.r0) || 0, r1 = Number(opts.r1), step = Number(opts.step), rise = Number(opts.rise) || 0;
  if (!(turns > 0) || !(r1 >= 0) || !(step > 0) || r0 < 0) throw new ScatterError('bad-spiral');
  const T = turns * 2 * Math.PI, rAt = (th) => r0 + ((r1 - r0) * th) / T;
  const xy = (th) => [rAt(th) * Math.cos(th), rAt(th) * Math.sin(th)];
  const drop = rise === 0 ? dropper(area) : null;
  const [u, v] = area.frame, n = area.normal, c = area.centre;
  const points = [];
  let unplaced = 0, th = 0, last = xy(0);
  const emit = (th, q) => {
    if (points.length + unplaced >= MAX_POINTS) throw new ScatterError('too-many', { count: Math.ceil(T * (r0 + r1) / 2 / step), max: MAX_POINTS });
    if (drop) { const d = drop(q[0], q[1]); if (d) points.push(d); else unplaced++; return; }
    const z = (rise * th) / (2 * Math.PI);
    points.push({ p: [0, 1, 2].map((i) => c[i] + u[i] * q[0] + v[i] * q[1] + n[i] * z), n: n.slice() });
  };
  emit(0, last);
  // the next point is where the straight distance from the last one is `step` (found by halving), so neighbours stand `step` apart
  while (th < T) {
    const far = (t) => { const q = xy(t); return Math.hypot(q[0] - last[0], q[1] - last[1]); };
    let hi = th + 1e-9, grew = 0;
    while (far(Math.min(hi, T)) < step && hi < T) { hi = th + (hi - th) * 2 + 1e-6; if (++grew > 200) break; }
    if (hi >= T && far(T) < step) break;
    let lo = th;
    hi = Math.min(hi, T);
    for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (far(mid) < step) lo = mid; else hi = mid; }
    th = hi; last = xy(th);
    emit(th, last);
  }
  return { points, unplaced };
}

/** Each place becomes `tuft` copies (1 to 50): the first on the place, the others at seeded spots inside `radius` in the place's own plane, spread evenly over the disc. A stream of its own: the places do not move. A spot may fall past the edge of the faces by up to `radius`. */
export function tufts(points, o = {}) {
  const k = Math.max(1, Math.floor(Number(o.tuft)) || 1), R = Number(o.radius);
  checkCount(points.length * k);
  if (k === 1) return points;
  if (!(R > 0)) throw new ScatterError('bad-tuft-radius');
  const rnd = mulberry(mixSeed(o.seed ?? 1, 0x3c6ef372)), out = [];
  for (const q of points) {
    out.push(q);
    const [u, v] = frameOf(q.n);
    for (let i = 1; i < k; i++) {
      const d = R * Math.sqrt(rnd()), a = rnd() * 2 * Math.PI, c = d * Math.cos(a), s = d * Math.sin(a);
      const c2 = { p: [0, 1, 2].map((j) => q.p[j] + u[j] * c + v[j] * s), n: q.n.slice() };
      out.push(c2);
    }
  }
  return out;
}

const rotAbout = (a, ang) => {   // 3 × 3 rows, Rodrigues
  const c = Math.cos(ang), s = Math.sin(ang), t = 1 - c, [x, y, z] = a;
  return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
};
const mv = (M, p) => [dot(M[0], p), dot(M[1], p), dot(M[2], p)];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mixSeed = (seed, salt) => ((Number(seed) | 0) ^ salt) >>> 0;

/** One matrix per point: Z on the point's normal (or up), turned about it, tilted, scaled. Four numbers per point are always drawn, so changing one setting leaves the others as they were. */
export function vary(points, o = {}) {
  const sMin = o.sizeMin ?? 1, sMax = o.sizeMax ?? sMin, turnMax = ((o.turnMax || 0) * Math.PI) / 180, tiltMax = ((o.tiltMax || 0) * Math.PI) / 180;
  const ramp = Math.max(-1, Math.min(1, Number(o.ramp) || 0));
  if (!(sMin > 0) || !(sMax > 0)) throw new ScatterError('bad-size');
  const rnd = mulberry(mixSeed(o.seed ?? 1, 0x5bd1e995));
  const cen = [0, 0, 0];
  for (const q of points) for (let i = 0; i < 3; i++) cen[i] += q.p[i] / points.length;
  const dist = points.map((q) => len(sub(q.p, cen)));
  const dmax = Math.max(1e-12, ...dist);
  // a smooth pattern across the area (strength 0 to 1): size, turn and tilt each follow patches of their own; strength 0 draws and changes nothing
  const pat = o.pattern && Number(o.pattern.strength) > 0 ? o.pattern : null;
  if (pat && !(Number(pat.size) > 0)) throw new ScatterError('bad-patch');
  const ps = pat ? Math.min(1, Number(pat.strength)) : 0;
  return points.map((q, idx) => {
    const r = [rnd(), rnd(), rnd(), rnd()];
    if (pat) for (let i = 0; i < 3; i++) r[i] = (1 - ps) * r[i] + ps * patternAt(q.p, Number(pat.size), mixSeed(o.seed ?? 1, [0x68e31da4, 0xb5297a4d, 0x1b56c4e9][i]));
    const z = o.upright ? [0, 0, 1] : unit(q.n), [x, y] = frameOf(z);
    const d = dist[idx] / dmax;
    const mix = clamp01((1 - Math.abs(ramp)) * r[0] + (ramp >= 0 ? ramp * d : -ramp * (1 - d)));
    const f = sMin + mix * (sMax - sMin);
    const turn = (r[1] * 2 - 1) * turnMax, tilt = r[2] * tiltMax, tdir = r[3] * 2 * Math.PI;
    // axes in the face's frame: turn about Z, then lean about a level axis at a random heading
    const Rz = rotAbout([0, 0, 1], turn), Rt = rotAbout([Math.cos(tdir), Math.sin(tdir), 0], tilt);
    const loc = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => mv(Rt, mv(Rz, e)));
    const ax = loc.map((e) => [0, 1, 2].map((i) => x[i] * e[0] + y[i] * e[1] + z[i] * e[2]));
    return [ax[0][0] * f, ax[0][1] * f, ax[0][2] * f, 0, ax[1][0] * f, ax[1][1] * f, ax[1][2] * f, 0, ax[2][0] * f, ax[2][1] * f, ax[2][2] * f, 0, q.p[0], q.p[1], q.p[2], 1];
  });
}

/** Which thing each of n copies is, by weights (more weight, more copies); the same seed gives the same list. */
export function pickWeighted(n, weights, seed = 1) {
  if (!weights.length || weights.some((w) => !(w >= 0)) || !(weights.reduce((a, b) => a + b, 0) > 0)) throw new ScatterError('bad-weights');
  checkCount(n);
  const rnd = mulberry(mixSeed(seed, 0x27d4eb2f)), cum = [];
  let s = 0;
  for (const w of weights) { s += w; cum.push(s); }
  return Array.from({ length: n }, () => { const x = rnd() * s; let i = 0; while (i < cum.length - 1 && cum[i] <= x) i++; return i; });
}
