/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * scatter.js — cc-nurbs: a smooth surface across loose points. DOM-free.
 *
 *   fitSurfaceScattered(points, { du, dv, smooth, tol, maxCvs, maxPoints }) → { surface, deviation: { max, mean, at } }
 *     The best plane of the points (covariance; the axis of least spread is its normal), (u, v) = each point's place in the smallest
 *     rectangle round them in that plane, a clamped uniform net grown from 4 × 4 while the largest distance is above tol and the net
 *     has no more unknowns than there are points, solved as least squares plus the second differences of the net. Distances are
 *     closest-point distances; `at` is the index of the furthest point.
 */
import { findSpan, basisFuns, clampedUniform, greville } from './basis.js';
import { fail } from './curve.js';
import * as V from './vec.js';
import { closestPoint } from './surface.js';

// ------------------------------------------------------------------------------------------------ a surface across loose points

export const SCATTER_MAX_POINTS = 2000, SCATTER_MAX_CVS = 400;

/** The three axes of a symmetric 3 × 3 matrix (Jacobi rotations), the axis with the largest spread first. */
function axes3(M) {
  const a = M.map((r) => r.slice()), v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 30; sweep++) {
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(a[p][q]) <= 1e-300) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (th < 0 ? -1 : 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
    }
  }
  return [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]).map((i) => [v[0][i], v[1][i], v[2][i]]);
}

/** Turned so that its largest component is positive: the same points always give the same side. */
const upward = (n) => { const k = [2, 1, 0].reduce((b, i) => (Math.abs(n[i]) > Math.abs(n[b]) + 1e-9 ? i : b), 2); return n[k] < 0 ? V.mul(n, -1) : n; };

/** The angle of the smallest rectangle round flat points (its side lies on an edge of their convex hull), turned to lie nearest the first axis. */
function rectAngle(P) {
  const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  const hull = [...half(S), ...half(S.slice().reverse())];
  const Q = Math.PI / 2;
  let best = 0, area = Infinity;
  hull.forEach((a, i) => {
    const b = hull[(i + 1) % hull.length];
    let th = Math.atan2(b[1] - a[1], b[0] - a[0]);
    th -= Q * Math.round(th / Q);
    const c = Math.cos(th), s = Math.sin(th);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, y] of hull) { const u = c * x + s * y, v = c * y - s * x; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const A = (u1 - u0) * (v1 - v0);
    if (A < area * (1 - 1e-9) || (A <= area * (1 + 1e-9) && Math.abs(th) < Math.abs(best))) { area = Math.min(A, area); best = th; }
  });
  return best;
}

/** Where each point lies: the best plane of the points, the smallest rectangle round them in it, (u, v) = the place in that rectangle. */
function scatterFrame(pts) {
  const N = pts.length, o = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / N);
  const Q = pts.map((p) => V.sub(p, o));
  const M = [0, 1, 2].map((i) => [0, 1, 2].map((j) => Q.reduce((s, q) => s + q[i] * q[j], 0) / N));
  const [a, b0] = axes3(M);
  const size = Math.max(...Q.map((q) => V.len(q)));
  if (!(size > 1e-9) || Math.max(...Q.map((q) => V.len(V.cross(q, a)))) <= 1e-6 * size) fail('nurbs.err.fit_points_line');
  const n = upward(V.norm(V.cross(a, b0)));
  // in the plane, start from the world axis that lies flattest in it
  const world = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const w = world.reduce((best, x) => (Math.abs(V.dot(x, n)) < Math.abs(V.dot(best, n)) - 1e-9 ? x : best), world[0]);
  const f1 = V.norm(V.sub(w, V.mul(n, V.dot(w, n)))), f2 = V.cross(n, f1);
  const flat = Q.map((q) => [V.dot(q, f1), V.dot(q, f2)]);
  const th = rectAngle(flat), c = Math.cos(th), s = Math.sin(th);
  const uv = flat.map(([x, y]) => [c * x + s * y, c * y - s * x]);
  const lo = [0, 1].map((k) => uv.reduce((m, p) => Math.min(m, p[k]), Infinity)), hi = [0, 1].map((k) => uv.reduce((m, p) => Math.max(m, p[k]), -Infinity));
  const span = [hi[0] - lo[0], hi[1] - lo[1]];
  return { o, Q, size, span, uv: uv.map((p) => [(p[0] - lo[0]) / span[0], (p[1] - lo[1]) / span[1]]), height: Q.map((q) => V.dot(q, n)) };
}

/** One solve: a clamped uniform net of nu × nv control points, least squares to the points plus the bend of the net. */
function scatterSolve(F, du, dv, nu, nv, lambda) {
  const U = clampedUniform(nu, du), W = clampedUniform(nv, dv), gu = greville(U, du, nu), gv = greville(W, dv, nv);
  const n = nu * nv, A = Array.from({ length: n }, () => new Array(n).fill(0)), R = Array.from({ length: n }, () => [0, 0, 0]);
  const add = (terms, w, r) => {
    for (const [i, a] of terms) {
      for (const [j, b] of terms) A[i][j] += w * a * b;
      if (r) for (let d = 0; d < 3; d++) R[i][d] += w * a * r[d];
    }
  };
  const N = F.Q.length;
  F.Q.forEach((q, i) => {
    const [u, v] = F.uv[i], ku = findSpan(nu - 1, du, u, U), kv = findSpan(nv - 1, dv, v, W);
    const Bu = basisFuns(ku, u, du, U), Bv = basisFuns(kv, v, dv, W), terms = [];
    for (let a = 0; a <= du; a++) for (let b = 0; b <= dv; b++) terms.push([(ku - du + a) * nv + kv - dv + b, Bu[a] * Bv[b]]);
    add(terms, 1 / N, q);
  });
  // second differences on the places the control points act at (Greville), so a flat net costs nothing
  const bend = (g, i) => { const a = g[i] - g[i - 1], b = g[i + 1] - g[i]; return [2 / (a * (a + b)), -2 / (a * b), 2 / (b * (a + b))]; };
  for (let i = 1; i + 1 < nu; i++) { const c = bend(gu, i); for (let j = 0; j < nv; j++) add(c.map((x, k) => [(i - 1 + k) * nv + j, x]), lambda / ((nu - 2) * nv)); }
  for (let j = 1; j + 1 < nv; j++) { const c = bend(gv, j); for (let i = 0; i < nu; i++) add(c.map((x, k) => [i * nv + j - 1 + k, x]), lambda / ((nv - 2) * nu)); }
  for (let i = 0; i + 1 < nu; i++) for (let j = 0; j + 1 < nv; j++) {
    const x = 1 / ((gu[i + 1] - gu[i]) * (gv[j + 1] - gv[j]));
    add([[i * nv + j, x], [i * nv + j + 1, -x], [(i + 1) * nv + j, -x], [(i + 1) * nv + j + 1, x]], 2 * lambda / ((nu - 1) * (nv - 1)));
  }
  const X = V.solve(A, R);
  if (!X) fail('nurbs.err.fit_singular');
  const cvs = Array.from({ length: nu }, (_, i) => Array.from({ length: nv }, (_, j) => V.add(X[i * nv + j], F.o)));
  return { degU: du, degV: dv, knotsU: U, knotsV: W, cvs, w: null };
}

export function fitSurfaceScattered(points, { du = 3, dv = 3, smooth = 1, tol = 0.01, maxCvs = SCATTER_MAX_CVS, maxPoints = SCATTER_MAX_POINTS } = {}) {
  const pts = Array.isArray(points) ? points : [];
  if (pts.length < 6) fail('nurbs.err.fit_points_few', { min: 6, have: pts.length });
  if (pts.length > maxPoints) fail('nurbs.err.fit_points_many', { max: maxPoints, have: pts.length });
  if (!pts.every((p) => Array.isArray(p) && p.length === 3 && p.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e9))) fail('nurbs.err.cv_value');
  if (!(tol > 0) || !(smooth >= 0)) fail('nurbs.err.fit_points_option');
  const F = scatterFrame(pts);
  // two points over one place in the plane at different heights: no single surface over that plane passes both
  const order = F.uv.map((_, i) => i).sort((a, b) => F.uv[a][0] - F.uv[b][0]);
  // (near-coincident places, or a step far steeper than it is wide: noise in measured points is neither)
  const near = 1e-4, apart = Math.max(tol, 1e-6 * F.size), tall = Math.max(tol, 0.05 * F.size);
  for (let a = 0; a < order.length; a++) for (let b = a + 1; b < order.length && F.uv[order[b]][0] - F.uv[order[a]][0] <= 0.01; b++) {
    const i = order[a], j = order[b];
    const du0 = Math.abs(F.uv[i][0] - F.uv[j][0]), dv0 = Math.abs(F.uv[i][1] - F.uv[j][1]), dh = Math.abs(F.height[i] - F.height[j]);
    if ((du0 <= near && dv0 <= near && dh > apart) || (dv0 <= 0.01 && dh > tall && dh > 10 * Math.hypot(du0 * F.span[0], dv0 * F.span[1]))) fail('nurbs.err.fit_points_fold', { a: Math.min(i, j) + 1, b: Math.max(i, j) + 1 });
  }
  const lambda = Math.max(1e-9, smooth * 1e-8);
  let best = null;
  for (let k = 4; ; k = Math.ceil(k * 1.25)) {
    const surface = scatterSolve(F, Math.min(du, k - 1), Math.min(dv, k - 1), k, k, lambda);
    let max = 0, sum = 0, at = 0;
    pts.forEach((p, i) => {
      const d = closestPoint(surface, p, { uv0: F.uv[i] }).d;
      sum += d; if (d > max) { max = d; at = i; }
    });
    if (!best || max < best.deviation.max) best = { surface, deviation: { max, mean: sum / pts.length, at } };
    const next = Math.ceil(k * 1.25);
    if (max <= tol || next * next > pts.length || next * next > maxCvs) return best;
  }
}

