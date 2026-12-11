/* SPDX-License-Identifier: Apache-2.0 */
/**
 * freehand.js: Freehand (0.14 MW.347): turning a stroke drawn by hand into a smooth curve with few points. DOM-free, no tool state;
 * the tool is freehand-tool.js. Our own fitting code:
 *
 *   fitStroke(pts, {tol, closeDist, snap}) → {kind: 'line', pts: [a, b]}
 *                                          | {kind: 'circle', c, r}
 *                                          | {kind: 'curve', closed, pts}  (the points the smooth curve passes through)
 *                                          | null  (not a stroke: fewer than two different points)
 *     pts        the stroke on its plane, [u, v] in meters, in the order it was drawn
 *     tol        how far the curve may stray from the hand (meters): the Smoothing setting, worked out for the zoom
 *     closeDist  a stroke that ends this near its start closes
 *     snap       a stroke that is nearly straight becomes a line, a closed one that is nearly round a circle
 *   smoothingTol(level, metersPerPixel) → tol: level 1..10 (1 follows the hand closely, 10 smooths most) as pixels on the screen
 *   planeBasis(n, hintX) → {u, v} unit vectors in the plane with normal n (u as near hintX as the plane allows)
 *   strokeError(stroke, fit) → the largest distance from a point of the stroke to the curve drawn through the fit's points
 *
 * How a curve is chosen: the stroke is cleaned (repeated points out), lightly averaged (the shake of a hand), then reduced with
 * Ramer-Douglas-Peucker to the fewest points that keep every point within `tol`; the smooth curve through those points (the same
 * centripetal Catmull-Rom the Curve tool draws) is measured against the stroke, and if it strays more than 1.5 x tol the
 * tolerance is cut down and it is done again. Numbers are 64-bit.
 */
import { smoothPts, SPLINE_SEGS } from './model.js';

export const SMOOTH_MIN = 1, SMOOTH_MAX = 10, SMOOTH_DEFAULT = 5;
const MAX_POINTS = 200000;

/** Smoothing 1..10 as a distance on the screen (1.5 px to 12 px), then in meters. */
export function smoothingTol(level, metersPerPixel) {
  const s = Math.max(SMOOTH_MIN, Math.min(SMOOTH_MAX, Number.isFinite(level) ? level : SMOOTH_DEFAULT));
  return (1.5 + (s - 1) * (10.5 / 9)) * Math.max(metersPerPixel, 1e-12);
}

const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len2 = (a) => Math.hypot(a[0], a[1]);

export function planeBasis(n, hintX = [1, 0, 0]) {
  const nl = Math.hypot(n[0], n[1], n[2]) || 1, N = [n[0] / nl, n[1] / nl, n[2] / nl];
  const d = hintX[0] * N[0] + hintX[1] * N[1] + hintX[2] * N[2];
  let U = [hintX[0] - d * N[0], hintX[1] - d * N[1], hintX[2] - d * N[2]];
  let ul = Math.hypot(U[0], U[1], U[2]);
  if (ul < 1e-9) { const alt = Math.abs(N[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], da = alt[0] * N[0] + alt[1] * N[1] + alt[2] * N[2]; U = [alt[0] - da * N[0], alt[1] - da * N[1], alt[2] - da * N[2]]; ul = Math.hypot(U[0], U[1], U[2]); }
  U = [U[0] / ul, U[1] / ul, U[2] / ul];
  const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
  return { u: U, v: V };
}

/** The distance from p to the segment ab. */
function distSeg(p, a, b) {
  const ab = sub2(b, a), L2 = ab[0] * ab[0] + ab[1] * ab[1];
  if (L2 < 1e-30) return len2(sub2(p, a));
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L2));
  return len2(sub2(p, [a[0] + ab[0] * t, a[1] + ab[1] * t]));
}
/** Ramer-Douglas-Peucker on P[i..j]: the indices to keep (both ends included), without recursion (a long stroke must not run out of stack). */
function rdp(P, i0, j0, tol) {
  const keep = new Set([i0, j0]), stack = [[i0, j0]];
  while (stack.length) {
    const [i, j] = stack.pop();
    let worst = -1, wd = tol;
    for (let k = i + 1; k < j; k++) { const d = distSeg(P[k], P[i], P[j]); if (d > wd) { wd = d; worst = k; } }
    if (worst >= 0) { keep.add(worst); stack.push([i, worst], [worst, j]); }
  }
  return [...keep].sort((a, b) => a - b);
}

/** A least-squares circle through the points (Kasa): {c: [u, v], r} or null when they are in a line. */
export function fitCircle(P) {
  const n = P.length;
  if (n < 3) return null;
  let mx = 0, my = 0;
  for (const p of P) { mx += p[0]; my += p[1]; }
  mx /= n; my /= n;
  let suu = 0, suv = 0, svv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const p of P) {
    const u = p[0] - mx, v = p[1] - my;
    suu += u * u; suv += u * v; svv += v * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
  }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-18 * Math.max(1, suu * svv)) return null;
  const a = (suuu + suvv) / 2, b = (svvv + svuu) / 2;
  const uc = (a * svv - b * suv) / det, vc = (b * suu - a * suv) / det;
  const r = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);
  return Number.isFinite(r) && r > 0 ? { c: [uc + mx, vc + my], r } : null;
}

/** The curve a fit is drawn as, as a polyline of [u, v] (same code as the model's addSpline). */
export function curvePolyline(fit) {
  if (fit.kind === 'line') return fit.pts.map((p) => p.slice());
  if (fit.kind === 'circle') { const out = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; out.push([fit.c[0] + fit.r * Math.cos(a), fit.c[1] + fit.r * Math.sin(a)]); } return out; }
  return smoothPts(fit.pts.map((p) => [p[0], p[1], 0]), fit.closed, SPLINE_SEGS).map((p) => [p[0], p[1]]);
}

export function strokeError(stroke, fit, samples = Infinity) {
  const poly = curvePolyline(fit), closed = fit.kind === 'circle' || (fit.kind === 'curve' && fit.closed);
  const stride = Math.max(1, Math.ceil(stroke.length / samples));
  let worst = 0;
  for (let k = 0; k < stroke.length; k += stride) {
    const p = stroke[k];
    let best = Infinity;
    for (let i = 0; i + 1 < poly.length + (closed ? 1 : 0); i++) best = Math.min(best, distSeg(p, poly[i], poly[(i + 1) % poly.length]));
    if (best > worst) worst = best;
  }
  return worst;
}

export function fitStroke(raw, { tol = 0.01, closeDist = null, snap = true } = {}) {
  if (!Array.isArray(raw) || raw.length < 2) return null;
  tol = Math.max(tol, 1e-9);
  const closeAt = closeDist === null ? tol * 4 : Math.max(closeDist, 0);
  // clean: a point that did not move is not a point
  const P = [];
  for (const p of raw.slice(0, MAX_POINTS)) {
    if (!(Number.isFinite(p[0]) && Number.isFinite(p[1]))) continue;
    if (!P.length || len2(sub2(p, P[P.length - 1])) > tol * 0.05) P.push([p[0], p[1]]);
  }
  if (P.length < 2) return null;
  let path = 0;
  for (let i = 1; i < P.length; i++) path += len2(sub2(P[i], P[i - 1]));
  if (path < tol * 2) return null;
  const closed = P.length >= 4 && len2(sub2(P[0], P[P.length - 1])) <= closeAt && path > closeAt * 3;
  if (closed && len2(sub2(P[0], P[P.length - 1])) <= tol * 0.5 + 1e-12) P.pop();
  // the shake of the hand: a light average, more for a high smoothing (the ends of an open stroke stay)
  const passes = Math.max(1, Math.round(tol / Math.max(path / Math.max(P.length, 1), 1e-12)));
  let Q = P.map((p) => p.slice());
  for (let k = 0; k < Math.min(passes, 3); k++) {
    const n = Q.length, R = Q.map((p) => p.slice());
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) continue;
      const a = Q[(i - 1 + n) % n], b = Q[i], c = Q[(i + 1) % n];
      R[i] = [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4];
    }
    Q = R;
  }
  if (snap) {
    if (!closed) {
      const a = Q[0], b = Q[Q.length - 1];
      let dev = 0;
      for (const p of Q) dev = Math.max(dev, distSeg(p, a, b) === 0 ? 0 : lineDist(p, a, b));
      if (len2(sub2(b, a)) >= tol * 3 && dev <= tol * 0.75) return { kind: 'line', pts: [a, b] };
    } else {
      const c = fitCircle(Q);
      if (c && c.r > tol * 2) {
        let err = 0;
        for (const p of Q) err = Math.max(err, Math.abs(len2(sub2(p, c.c)) - c.r));
        if (err <= Math.max(0.06 * c.r, tol * 0.8)) return { kind: 'circle', c: c.c, r: c.r };
      }
    }
  }
  // the fewest points that keep the curve within tol of the hand
  let t = tol, fit = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    fit = simplify(Q, closed, t);
    if (!fit) return null;
    if (strokeError(Q, fit, 3000) <= tol * 1.5 || fit.pts.length >= Q.length) break;
    t *= 0.7;
  }
  return fit;
}

const lineDist = (p, a, b) => { const ab = sub2(b, a), L = len2(ab); return L < 1e-30 ? len2(sub2(p, a)) : Math.abs((p[0] - a[0]) * ab[1] - (p[1] - a[1]) * ab[0]) / L; };

function simplify(Q, closed, tol) {
  if (!closed) {
    const keep = rdp(Q, 0, Q.length - 1, tol).map((i) => Q[i].slice());
    return keep.length >= 2 ? { kind: 'curve', closed: false, pts: keep } : null;
  }
  // a closed stroke: cut it at the point farthest from the first, simplify both halves, join
  let far = 0, fd = -1;
  for (let i = 1; i < Q.length; i++) { const d = len2(sub2(Q[i], Q[0])); if (d > fd) { fd = d; far = i; } }
  const wrap = [...Q, Q[0]];
  const a = rdp(wrap, 0, far, tol), b = rdp(wrap, far, wrap.length - 1, tol);
  const idx = [...a, ...b.slice(1, -1)];
  const pts = idx.map((i) => wrap[i].slice());
  return pts.length >= 3 ? { kind: 'curve', closed: true, pts } : null;
}

/** A point well inside a polygon (outer loop first, holes after): the grid sample farthest from every edge; the middle of the corners if the grid misses. */
export function interiorPoint(loops) {
  const inside = (p) => {
    let c = false;
    for (let k = 0; k < loops.length; k++) {
      const L = loops[k];
      for (let i = 0, j = L.length - 1; i < L.length; j = i++) {
        if ((L[i][1] > p[1]) !== (L[j][1] > p[1]) && p[0] < ((L[j][0] - L[i][0]) * (p[1] - L[i][1])) / (L[j][1] - L[i][1]) + L[i][0]) c = !c;
      }
    }
    return c;
  };
  const edgeDist = (p) => {
    let d = Infinity;
    for (const L of loops) for (let i = 0; i < L.length; i++) d = Math.min(d, distSeg(p, L[i], L[(i + 1) % L.length]));
    return d;
  };
  const all = loops.flat();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of all) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  let best = null, bd = -1;
  const N = 24;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const p = [x0 + ((x1 - x0) * (i + 0.5)) / (N + 1), y0 + ((y1 - y0) * (j + 0.5)) / (N + 1)];
    if (!inside(p)) continue;
    const d = edgeDist(p);
    if (d > bd) { bd = d; best = p; }
  }
  if (best) return best;
  const L = loops[0], c = [0, 0];
  for (const p of L) { c[0] += p[0] / L.length; c[1] += p[1] / L.length; }
  return c;
}

export const SETTINGS_KEY = 'modelcraft.freehand';
/** The stored options (untrusted): {smoothing 1..10, pullUp, snap}; anything wrong is the start value. */
export function cleanSettings(v) {
  const out = { smoothing: SMOOTH_DEFAULT, pullUp: false, snap: true };
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  if (Number.isInteger(v.smoothing) && v.smoothing >= SMOOTH_MIN && v.smoothing <= SMOOTH_MAX) out.smoothing = v.smoothing;
  if (typeof v.pullUp === 'boolean') out.pullUp = v.pullUp;
  if (typeof v.snap === 'boolean') out.snap = v.snap;
  return out;
}
