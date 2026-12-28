/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * construct.js — cc-nurbs (0.8 SU.747b, session `nurbs`): untrimmed surfaces from curves. DOM-free.
 *
 * Every constructor returns { surface, report } where report says what was exact and, where a construction is fitted, the
 * deviation it measured (mm, sampled between the fitting samples) — never a claim that was not checked.
 *
 * Sources (published, cited): The NURBS Book (Piegl & Tiller, 2nd ed.) § 8.3 extruded and ruled surfaces, A8.1 surface of
 * revolution, § 10.3 skinning (common degree and knots, § 5.5 and A5.4; parameters averaged over the columns), § 10.4 swept
 * surfaces (by skinning placed copies of the section); rotation-minimising frames by double reflection (Wang, Jüttler, Zheng,
 * Liu, "Computation of rotation minimizing frames", ACM TOG 27(1), 2008); Gordon surfaces (W. J. Gordon, "Spline-blended surface
 * interpolation through curve networks", J. Math. Mech. 18, 1969: S = Lu + Lv − T); bilinearly blended Coons patches
 * (S. A. Coons, MIT Project MAC TR-41, 1967); Fritsch–Carlson monotone cubic interpolation (SIAM J. Numer. Anal. 17, 1980) for
 * the reparametrisation in Gordon's step 3.
 *
 *   compatible(curves) → curves of one degree and one knot vector on [0, 1] (exact: elevation + knot insertion)
 *   extrude(curve, dir) · ruled(a, b) · revolve(profile, axisPoint, axisDir, angle = 2π)  (all exact)
 *   loft(sections, { degree = 3, params, kind, d0, d1 }) — sections are curves in u, the result passes through each at its v
 *   sweep1(profile, rail, { tol, frame: 'rmf' | 'fixed', scale(t), twist(t), maxSections }) — the profile as drawn at the rail's
 *     start, carried along by a rotation-minimising frame (or a fixed one), skinned through more sections until the surface at
 *     the mid-sections is within tol of the true placement
 *   sweep2(profile, rail1, rail2, { tol, keepHeight, maxSections }) — the profile's ends ride on the two rails (scaled to the gap)
 *   network(profiles, guides, { tol, fitTol }) → a Gordon surface through a grid of curves (each profile meets each guide once)
 *   coons(c0, c1, d0, d1, { tol }) — four boundary curves meeting at the corners (c0 = S(u,0), c1 = S(u,1), d0 = S(0,v), d1 = S(1,v))
 *   coons3(a, b, c) — a triangle of curves (one side of the patch shrunk to a point) · crown(s, h, { order }) — the middle lifted, edges kept
 *   offset(s, d, { tol }) · extend(s, edge, length, { at }) (exact: the edge span's own polynomial carried on) · rebuild(s, nu, nv, du, dv)
 *   extendStraight(s, edge, { length, lengthEnd, vary, angle, tol }) — a new strip leaving an edge tangent or at an angle (MW.1368)
 *   planarPatch(corners) (a bilinear patch through 4 points) · polynomial(curve, tol) (a rational curve fitted as a polynomial one)
 *   fromNet(grid, { degU, degV, weights, knotsU, knotsV, through }) — a surface from a grid of points: as its control net, or through them
 */
import * as B from './basis.js';
import * as C from './curve.js';
import * as F from './fit.js';
import * as K0 from './continuity.js';
import * as S from './surface.js';
import * as V from './vec.js';

const { fail } = C;

// ------------------------------------------------------------------------------------------------ compatibility

function unionKnots(list) {
  const map = new Map();
  for (const U of list) for (const k of B.distinctKnots(U)) {
    const key = Math.round(k.u * 1e12) / 1e12;
    map.set(key, Math.max(map.get(key) || 0, k.m));
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0]);
}

/** Bring curves to one degree and one knot vector on [0, 1] (no curve moves). */
export function compatible(curves) {
  if (!curves.length) return [];
  const p = Math.max(...curves.map((c) => c.deg));
  let cs = curves.map((c) => C.elevate(C.reparam(c, 0, 1), p - c.deg));
  const all = unionKnots(cs.map((c) => c.knots));
  cs = cs.map((c) => {
    let out = c;
    for (const [u, m] of all) {
      if (u <= 0 || u >= 1) continue;
      const have = B.multiplicity(out.knots, u, 1e-12);
      if (m > have) out = C.insertKnot(out, u, m - have);
    }
    // snap knot values that differ only by rounding, so every curve carries the identical vector
    return out;
  });
  const K = cs[0].knots;
  return cs.map((c) => ({ ...c, knots: K.slice() }));
}

const rowsToSurface = (degU, degV, knotsU, knotsV, H) => S.fromHGrid(degU, degV, knotsU, knotsV, H);

// ------------------------------------------------------------------------------------------------ exact constructions

export function extrude(curve, dir) {
  const H = C.hcvs(curve);
  const cvs = H.map((q) => [q, [q[0] + dir[0] * q[3], q[1] + dir[1] * q[3], q[2] + dir[2] * q[3], q[3]]]);
  return { surface: rowsToSurface(curve.deg, 1, curve.knots, [0, 0, 1, 1], cvs), report: { exact: true } };
}

export function ruled(a, b) {
  const [ca, cb] = compatible([a, b]), Ha = C.hcvs(ca), Hb = C.hcvs(cb);
  return { surface: rowsToSurface(ca.deg, 1, ca.knots, [0, 0, 1, 1], Ha.map((q, i) => [q, Hb[i]])), report: { exact: true } };
}

/** A8.1: revolve a profile about an axis; the profile runs in u, the rotation in v. */
export function revolve(profile, axisPoint, axisDir, angle = 2 * Math.PI) {
  const Z = V.norm(axisDir);
  if (V.len(Z) === 0) fail('nurbs.err.axis');
  const H = C.hcvs(profile);
  let ref = null;
  const rows = profile.cvs.map((p, i) => {
    const o = V.add(axisPoint, V.mul(Z, V.dot(V.sub(p, axisPoint), Z)));
    const x = V.sub(p, o), r = V.len(x);
    if (r > 1e-14 && !ref) ref = V.norm(x);
    return { o, x: r > 1e-14 ? V.norm(x) : null, r, w: H[i][3] };
  });
  if (!ref) fail('nurbs.err.on_axis');
  let arcKnots = null;
  const cvs = rows.map((row) => {
    const X = row.x || ref, Y = V.cross(Z, X);
    const a = C.arc(row.o, X, Y, row.r, 0, angle);
    arcKnots = a.knots;
    return C.hcvs(a).map((q) => V.mul(q, row.w));
  });
  return { surface: rowsToSurface(profile.deg, 2, profile.knots, arcKnots, cvs), report: { exact: true } };
}

export function planarPatch([p00, p10, p11, p01]) {
  return { degU: 1, degV: 1, knotsU: [0, 0, 1, 1], knotsV: [0, 0, 1, 1], cvs: [[p00.slice(), p01.slice()], [p10.slice(), p11.slice()]], w: null };
}

// ------------------------------------------------------------------------------------------------ from a net of points

/** MW.1367: a surface from grid[i][j] = a point, rows along u (i), places in a row along v (j).
 *  By default the points are the control net (degree 3, lowered to count − 1; knots clamped and even unless given). through: the
 *  surface passes through them instead: a curve through each row (all rows share the averaged chord parameters, so they share one
 *  knot vector), then skinned through those curves; weights and given knots play no part. → { surface, report } */
export function fromNet(grid, { degU = 3, degV = 3, weights = null, knotsU = null, knotsV = null, through = false } = {}) {
  if (!Array.isArray(grid) || grid.length < 2) fail('nurbs.err.net_few');
  const nu = grid.length, nv = Array.isArray(grid[0]) ? grid[0].length : 0;
  if (nv < 2) fail('nurbs.err.net_few');
  for (let i = 1; i < nu; i++) { const n = Array.isArray(grid[i]) ? grid[i].length : 0; if (n !== nv) fail('nurbs.err.net_rows', { row: i + 1, have: n, want: nv }); }
  if (nu * nv > C.MAX_CVS) fail('nurbs.err.too_many', { max: C.MAX_CVS });
  const pts = grid.map((row) => row.map((p) => {
    if (!Array.isArray(p) || p.length < 2 || p.length > 3 || !p.every(Number.isFinite)) fail('nurbs.err.cv_value');
    return [p[0], p[1], p.length > 2 ? p[2] : 0];
  }));
  for (let i = 1; i < nu; i++) if (pts[i].every((p, j) => V.dist(p, pts[i - 1][j]) <= 1e-9)) fail('nurbs.err.net_doubled', { a: i, b: i + 1 });
  for (const d of [degU, degV]) if (!Number.isInteger(d) || d < 1 || d > C.MAX_DEG) fail('nurbs.err.degree', { max: C.MAX_DEG });
  const du = Math.min(degU, nu - 1), dv = Math.min(degV, nv - 1);
  if (!through) {
    const surface = S.cleanSurface({ degU: du, degV: dv, knotsU: knotsU || B.clampedUniform(nu, du), knotsV: knotsV || B.clampedUniform(nv, dv), cvs: pts, w: weights });
    return { surface, report: { through: false } };
  }
  const tv = new Array(nv).fill(0);
  for (const row of pts) F.params(row, 'chord').forEach((t, j) => { tv[j] += t / nu; });
  tv[0] = 0; tv[nv - 1] = 1;
  for (let j = 1; j < nv; j++) if (!(tv[j] > tv[j - 1])) fail('nurbs.err.net_doubled_col', { a: j, b: j + 1 });
  const curves = pts.map((row) => F.interpolate(row, dv, { params: tv }));
  const r = loft(curves, { degree: du });
  const surface = S.cleanSurface(S.swap(r.surface));   // loft runs u along the sections; here u is across the rows, as in the other way
  let deviation = 0;
  const tu = r.report.params;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) deviation = Math.max(deviation, V.dist(S.point(surface, tu[i], tv[j]), pts[i][j]));
  return { surface, report: { through: true, deviation } };
}

// ------------------------------------------------------------------------------------------------ skinning

/** § 10.3: v parameters averaged over the control-point columns (chord or centripetal). */
function skinParams(H, kind) {
  const ns = H.length, t = new Array(ns).fill(0);
  if (ns < 2) return [0];
  const cols = H[0].length;
  for (let j = 0; j < cols; j++) {
    const pts = H.map((row) => row[j].slice(0, 3).map((x) => x / row[j][3]));
    const tj = F.params(pts, kind);
    for (let k = 0; k < ns; k++) t[k] += tj[k] / cols;
  }
  t[0] = 0; t[ns - 1] = 1;
  return t;
}

export function loft(sections, { degree = 3, params = null, kind = 'chord', d0 = null, d1 = null, dd0 = null, dd1 = null, closed = false, inner = null } = {}) {
  if (sections.length < 2) fail('nurbs.err.sections', { min: 2 });
  if (closed) return loftClosed(sections, { degree, params, kind, inner });
  const cs = compatible(sections), H = cs.map((c) => C.hcvs(c));
  const t = params ? params.slice() : skinParams(H, kind);
  for (let k = 1; k < t.length; k++) if (!(t[k] > t[k - 1])) fail('nurbs.err.sections_order');
  // one interpolation per control-point column, all with the same matrix; homogeneous values, so rational sections stay exact
  const cols = H[0].map((_, i) => H.map((row) => row[i]));
  const dd = (d) => (d ? d.map((x) => [x[0], x[1], x[2], x.length > 3 ? x[3] : 0]) : null);
  // MW.408: d0 / d1 may be a function of the made-compatible sections and their parameters (loftends.js builds the rows from those)
  const e0 = typeof d0 === 'function' ? d0({ cs, H, t }) : d0, e1 = typeof d1 === 'function' ? d1({ cs, H, t }) : d1;
  const g0 = typeof dd0 === 'function' ? dd0({ cs, H, t }) : dd0, g1 = typeof dd1 === 'function' ? dd1({ cs, H, t }) : dd1;
  const r = F.interpolateMany(cols, t, degree, { d0: dd(e0), d1: dd(e1), dd0: dd(g0), dd1: dd(g1), di: innerRows(inner, H) });
  const surface = rowsToSurface(cs[0].deg, r.deg, cs[0].knots, r.knots, r.rows);
  return { surface, report: { exact: true, params: t } };
}

/** MW.1775: `inner` = [{ i, v }]: the surface runs with the derivative v (per unit of loft parameter) at every point of section i.
 *  The rows are homogeneous (weight times v, weight unchanged), so they hold exactly on arcs as well. */
function innerRows(inner, H) {
  if (!inner || !inner.length) return null;
  return Object.fromEntries(inner.map(({ i, v }) => [i, H[i].map((q) => [v[0] * q[3], v[1] * q[3], v[2] * q[3], 0])]));
}

/** MW.1662: a ring. The last section joins the first; the surface is periodic in the loft direction (degree 1: straight between
 *  neighbors). `params`: one per section and the one at which the first comes round again, from 0 to 1. */
function loftClosed(sections, { degree, params, kind, inner }) {
  if (sections.length < 3) fail('nurbs.err.sections', { min: 3 });
  const cs = compatible(sections), H = cs.map((c) => C.hcvs(c)), m = H.length;
  const t = params ? params.slice() : skinParams([...H, H[0]], kind);
  for (let k = 1; k < t.length; k++) if (!(t[k] > t[k - 1])) fail('nurbs.err.sections_order');
  const cols = H[0].map((_, i) => H.map((row) => row[i]));
  const r = F.interpolateClosed(cols, t, degree, { di: innerRows(inner, H) });
  if (m !== t.length - 1) fail('nurbs.err.sections_order');
  const surface = rowsToSurface(cs[0].deg, r.deg, cs[0].knots, r.knots, r.rows);
  return { surface, report: { exact: true, params: t, closed: true } };
}

// ------------------------------------------------------------------------------------------------ sweeps

/** Frames along a curve at parameters ts: rotation-minimising (double reflection) from the start's frame, or fixed. */
export function frames(rail, ts, { frame = 'rmf', up = null } = {}) {
  const fine = [];
  const [a, b] = C.domain(rail), N = Math.max(64, ts.length * 8);
  for (let i = 0; i <= N; i++) fine.push(a + (b - a) * i / N);
  const all = [...new Set([...fine, ...ts])].sort((x, y) => x - y);
  const T0 = C.tangent(rail, all[0]);
  let r = up ? V.norm(V.sub(up, V.mul(T0, V.dot(up, T0)))) : null;
  if (!r || V.len(r) < 1e-9) {
    const kv = C.curvatureVector(rail, all[0]);
    r = V.len(kv) > 1e-9 ? V.norm(kv) : V.perp(T0);
  }
  const out = new Map();
  let x = C.point(rail, all[0]), t = T0;
  out.set(all[0], { o: x, t, r, s: V.cross(t, r) });
  for (let i = 1; i < all.length; i++) {
    const x1 = C.point(rail, all[i]), t1 = C.tangent(rail, all[i]);
    if (frame === 'fixed') r = V.norm(V.sub(r, V.mul(t1, V.dot(r, t1))));
    else {
      const v1 = V.sub(x1, x), c1 = V.dot(v1, v1);
      if (c1 > 1e-300) {
        const rL = V.sub(r, V.mul(v1, 2 / c1 * V.dot(v1, r))), tL = V.sub(t, V.mul(v1, 2 / c1 * V.dot(v1, t)));
        const v2 = V.sub(t1, tL), c2 = V.dot(v2, v2);
        r = c2 > 1e-300 ? V.sub(rL, V.mul(v2, 2 / c2 * V.dot(v2, rL))) : rL;
      }
      r = V.norm(V.sub(r, V.mul(t1, V.dot(r, t1))));
    }
    x = x1; t = t1;
    out.set(all[i], { o: x1, t: t1, r, s: V.cross(t1, r) });
  }
  return ts.map((u) => out.get(u));
}

function placeProfile(profile, f0, f, scale = 1, twist = 0) {
  // profile coordinates in the start frame (r, s, t), turned by `twist` about t, scaled, set in frame f
  const c = Math.cos(twist), sn = Math.sin(twist);
  return {
    deg: profile.deg, knots: profile.knots.slice(), w: profile.w ? profile.w.slice() : null,
    cvs: profile.cvs.map((p) => {
      const d = V.sub(p, f0.o);
      let a = V.dot(d, f0.r), b = V.dot(d, f0.s);
      const z = V.dot(d, f0.t);
      [a, b] = [a * c - b * sn, a * sn + b * c];
      return V.add(f.o, V.add(V.add(V.mul(f.r, a * scale), V.mul(f.s, b * scale)), V.mul(f.t, z * scale)));
    }),
  };
}

function sweepBy(place, { tol, maxSections, degree = 3 }) {
  // place(t) → the section at rail parameter t ∈ [0, 1]; sections added until the mid-sections are within tol
  let n = 4, last = null;
  for (;;) {
    const ts = Array.from({ length: n + 1 }, (_, i) => i / n);
    const secs = place(ts);
    const { surface } = loft(secs, { degree, params: ts });
    const mids = ts.slice(0, -1).map((x, i) => (x + ts[i + 1]) / 2), ref = place(mids);
    let dev = 0;
    mids.forEach((v, k) => {
      const sec = ref[k], [a, b] = C.domain(sec);
      for (let i = 0; i <= 12; i++) { const u = a + (b - a) * i / 12; dev = Math.max(dev, V.dist(S.point(surface, (u - a) / (b - a), v), C.point(sec, u))); }
    });
    last = { surface, report: { exact: false, deviation: dev, sections: n + 1, tol } };
    if (dev <= tol || n >= maxSections) return last;
    n = Math.min(maxSections, n * 2);
  }
}

export function sweep1(profile, rail, { tol = 0.01, frame = 'rmf', scale = null, twist = null, up = null, maxSections = 256, toPoint = false } = {}) {
  const r = C.reparam(rail, 0, 1), pr = C.reparam(profile, 0, 1);
  if (toPoint) {   // MW.1633: the section runs down to nothing at the rail's far end
    if (V.dist(C.point(r, 0), C.point(r, 1)) <= 1e-6 * (C.arcLength(r) || 1)) fail('nurbs.err.sweep_point_closed');
    scale = (t) => 1 - t;
  }
  const f0 = frames(r, [0], { frame, up })[0];
  return sweepBy((ts) => {
    const fs = frames(r, ts, { frame, up });
    return ts.map((t, k) => placeProfile(pr, f0, fs[k], scale ? scale(t) : 1, twist ? twist(t) : 0));
  }, { tol, maxSections });
}

export function sweep2(profile, rail1, rail2, { tol = 0.01, keepHeight = false, maxSections = 256, toPoint = false } = {}) {
  const r1 = C.reparam(rail1, 0, 1), r2 = C.reparam(rail2, 0, 1), pr = C.reparam(profile, 0, 1);
  // MW.1633: how far apart the rails start, and whether they meet at their far ends
  const wide = V.dist(C.point(r1, 0), C.point(r2, 0)), meet = Math.max(1e-6 * wide, 1e-9);
  const endsMeet = V.dist(C.point(r1, 1), C.point(r2, 1)) <= meet;
  if (toPoint && !endsMeet) fail('nurbs.err.sweep_point_apart');
  if (!toPoint && endsMeet && wide > meet) fail('nurbs.err.rails_meet_end');
  if (toPoint) {
    if (V.dist(C.point(r1, 0), C.point(r1, 1)) <= 1e-6 * (C.arcLength(r1) || 1)) fail('nurbs.err.sweep_point_closed');
    let last = null;
    for (let i = 0; i < 256; i++) {   // they may meet at the far ends only, and must not cross on the way
      const x = V.sub(C.point(r2, i / 256), C.point(r1, i / 256));
      if (V.len(x) <= meet || (last && V.dot(x, last) < 0 && V.len(x) < wide * 0.05)) fail('nurbs.err.rails_meet');
      last = x;
    }
  }
  const frameAt = (t) => {
    const A = C.point(r1, t), Bp = C.point(r2, t), x = V.sub(Bp, A), d = V.len(x);
    if (toPoint && t >= 1) return { o: V.mul(V.add(A, Bp), 0.5), X: [0, 0, 0], Y: [0, 0, 0], Z: [0, 0, 0], d: 0 };
    if (d < 1e-12) fail('nurbs.err.rails_meet');
    const X = V.mul(x, 1 / d);
    let Z = V.add(C.tangent(r1, t), C.tangent(r2, t));
    Z = V.sub(Z, V.mul(X, V.dot(Z, X)));
    if (V.len(Z) < 1e-12) Z = V.perp(X);
    Z = V.norm(Z);
    return { o: A, X, Y: V.cross(Z, X), Z, d };
  };
  const g0 = frameAt(0);
  const e = C.endsOf(pr);
  if (V.dist(e.start, g0.o) > Math.max(tol, 1e-6 * g0.d) * 10 || V.dist(e.end, V.add(g0.o, V.mul(g0.X, g0.d))) > Math.max(tol, 1e-6 * g0.d) * 10) fail('nurbs.err.profile_off_rails');
  const local = pr.cvs.map((p) => { const q = V.sub(p, g0.o); return [V.dot(q, g0.X), V.dot(q, g0.Y), V.dot(q, g0.Z)]; });
  return sweepBy((ts) => ts.map((t) => {
    const g = frameAt(t), s = g.d / g0.d, sh = keepHeight ? (toPoint ? 1 - t : 1) : s;
    return { deg: pr.deg, knots: pr.knots.slice(), w: pr.w ? pr.w.slice() : null, cvs: local.map(([a, b, c]) => V.add(g.o, V.add(V.add(V.mul(g.X, a * s), V.mul(g.Y, b * sh)), V.mul(g.Z, c * sh)))) };
  }), { tol, maxSections });
}

// ------------------------------------------------------------------------------------------------ networks

/** A rational curve as a polynomial one within tol (Gordon and Coons sums need one weight everywhere). */
export function polynomial(c, tol = 1e-6) {
  if (!c.w) return { curve: c, deviation: 0 };
  const r = C.reparam(c, 0, 1);
  return F.fitTo((t) => C.point(r, t), Math.max(3, c.deg), tol, { start: c.cvs.length * 2 });
}

/** Closest pair of parameters between two curves (polylines first, then Newton on |A(s) − B(t)|²). */
export function curveCurve(A, Bc) {
  const [a0, a1] = C.domain(A), [b0, b1] = C.domain(Bc);
  const K = 96;
  let best = { s: a0, t: b0, d: Infinity };
  for (let i = 0; i <= K; i++) {
    const s = a0 + (a1 - a0) * i / K, p = C.point(A, s), q = C.closestParam(Bc, p);
    if (q.d < best.d) best = { s, t: q.u, d: q.d };
  }
  let { s, t } = best;
  for (let it = 0; it < 40; it++) {
    const da = C.derivs(A, s, 2), db = C.derivs(Bc, t, 2), r = V.sub(da[0], db[0]);
    const f = V.dot(r, da[1]), g = -V.dot(r, db[1]);
    const J00 = V.dot(da[1], da[1]) + V.dot(r, da[2]), J01 = -V.dot(da[1], db[1]), J11 = V.dot(db[1], db[1]) - V.dot(r, db[2]);
    const det = J00 * J11 - J01 * J01;
    if (Math.abs(det) < 1e-300) break;
    const ds = -(J11 * f - J01 * g) / det, dt = -(J00 * g - J01 * f) / det;
    const sn = Math.min(a1, Math.max(a0, s + ds)), tn = Math.min(b1, Math.max(b0, t + dt));
    const moved = Math.abs(sn - s) + Math.abs(tn - t);
    s = sn; t = tn;
    if (moved < 1e-15) break;
  }
  const d = V.dist(C.point(A, s), C.point(Bc, t));
  return d <= best.d ? { s, t, d } : best;
}

function pchip(x, y) {
  const n = x.length, h = [], dlt = [], m = new Array(n).fill(0);
  for (let i = 0; i + 1 < n; i++) { h.push(x[i + 1] - x[i]); dlt.push((y[i + 1] - y[i]) / h[i]); }
  if (n === 2) { m[0] = m[1] = dlt[0]; }
  else {
    for (let i = 1; i + 1 < n; i++) {
      if (dlt[i - 1] * dlt[i] <= 0) m[i] = 0;
      else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / dlt[i - 1] + w2 / dlt[i]); }
    }
    m[0] = ((2 * h[0] + h[1]) * dlt[0] - h[0] * dlt[1]) / (h[0] + h[1]);
    if (Math.sign(m[0]) !== Math.sign(dlt[0])) m[0] = 0; else if (Math.sign(dlt[0]) !== Math.sign(dlt[1]) && Math.abs(m[0]) > 3 * Math.abs(dlt[0])) m[0] = 3 * dlt[0];
    const k = n - 1;
    m[k] = ((2 * h[k - 1] + h[k - 2]) * dlt[k - 1] - h[k - 1] * dlt[k - 2]) / (h[k - 1] + h[k - 2]);
    if (Math.sign(m[k]) !== Math.sign(dlt[k - 1])) m[k] = 0; else if (Math.sign(dlt[k - 1]) !== Math.sign(dlt[k - 2]) && Math.abs(m[k]) > 3 * Math.abs(dlt[k - 1])) m[k] = 3 * dlt[k - 1];
  }
  return (t) => {
    let i = 0;
    while (i + 2 < n && t > x[i + 1]) i++;
    const hh = h[i], s = (t - x[i]) / hh, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * hh * m[i] + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * hh * m[i + 1];
  };
}

/** A family whose curves meet the other family at their own parameters `own[k][j]`, brought onto shared parameters `common[j]`. */
function family(curves, own, common, fitTol) {
  let exact = true;
  const out = curves.map((c, k) => {
    const same = own[k].every((x, j) => Math.abs(x - common[j]) <= 1e-9);
    if (same && !c.w) return c;
    exact = false;
    const r = pchip(common, own[k]);
    return F.fitTo((t) => C.point(c, r(t)), Math.max(3, c.deg), fitTol, { start: c.cvs.length + common.length }).curve;
  });
  return { curves: out, exact };
}

function makeSame(surfs) {
  // one degree each way and one knot vector each way (exact)
  const du = Math.max(...surfs.map((s) => s.degU)), dv = Math.max(...surfs.map((s) => s.degV));
  let ss = surfs.map((s) => { let o = s; if (o.degU < du) o = S.elevate(o, 'u', du - o.degU); if (o.degV < dv) o = S.elevate(o, 'v', dv - o.degV); return o; });
  for (const dir of ['u', 'v']) {
    const all = unionKnots(ss.map((s) => (dir === 'u' ? s.knotsU : s.knotsV)));
    ss = ss.map((s) => {
      let o = s;
      for (const [x, m] of all) {
        if (x <= 0 || x >= 1) continue;
        const have = B.multiplicity(dir === 'u' ? o.knotsU : o.knotsV, x, 1e-12);
        if (m > have) o = S.insertKnot(o, dir, x, m - have);
      }
      return o;
    });
    const K = dir === 'u' ? ss[0].knotsU : ss[0].knotsV;
    ss = ss.map((s) => (dir === 'u' ? { ...s, knotsU: K.slice() } : { ...s, knotsV: K.slice() }));
  }
  return ss;
}

function sumNets(a, b, c) {
  // a + b − c, control point by control point (polynomial nets of one shape)
  return { ...a, cvs: a.cvs.map((row, i) => row.map((p, j) => V.sub(V.add(p, b.cvs[i][j]), c.cvs[i][j]))), w: null };
}

export function network(profiles, guides, { tol = 0.01, fitTol = null } = {}) {
  if (profiles.length < 2 || guides.length < 2) fail('nurbs.err.network_size');
  fitTol = fitTol == null ? tol / 10 : fitTol;
  let P = profiles.map((c) => C.reparam(c, 0, 1)), G = guides.map((c) => C.reparam(c, 0, 1));
  // order: guides along the first profile, profiles along the first guide; curves running backwards turned round
  const orderBy = (list, ref) => list.map((c, i) => ({ c, i, at: curveCurve(ref, c) })).sort((x, y) => x.at.s - y.at.s);
  G = orderBy(G, P[0]).map((x) => x.c);
  P = orderBy(P, G[0]).map((x) => x.c);
  const X = P.map((p) => G.map((g) => curveCurve(p, g)));
  let gap = 0;
  for (const row of X) for (const x of row) gap = Math.max(gap, x.d);
  if (gap > tol) fail('nurbs.err.network_gap', { gap });
  P = P.map((p, k) => (X[k][X[k].length - 1].s < X[k][0].s ? C.reverse(p) : p));
  G = G.map((g, j) => (X[X.length - 1][j].t < X[0][j].t ? C.reverse(g) : g));
  const Y = P.map((p) => G.map((g) => curveCurve(p, g)));
  const ownU = Y.map((row) => row.map((x) => x.s)), ownV = G.map((_, j) => Y.map((row) => row[j].t));
  const ubar = G.map((_, j) => ownU.reduce((s, r) => s + r[j], 0) / P.length), vbar = P.map((_, k) => ownV.reduce((s, r) => s + r[k], 0) / G.length);
  // the outer curves bound the surface: ū and v̄ run 0…1 between the first and last curve of the other family
  const norm01 = (a) => a.map((x) => (x - a[0]) / (a[a.length - 1] - a[0]));
  const ub = norm01(ubar), vb = norm01(vbar);
  const trimTo = (c, a, b) => C.reparam(C.segment(c, Math.max(a, 0), Math.min(b, 1)), 0, 1);
  const Pt = P.map((p, k) => trimTo(p, ownU[k][0], ownU[k][G.length - 1]));
  const Gt = G.map((g, j) => trimTo(g, ownV[j][0], ownV[j][P.length - 1]));
  const ownU2 = Pt.map((_, k) => norm01(ownU[k])), ownV2 = Gt.map((_, j) => norm01(ownV[j]));
  const fp = family(Pt, ownU2, ub, fitTol), fg = family(Gt, ownV2, vb, fitTol);
  const Lu = loft(fp.curves, { params: vb, degree: Math.min(3, P.length - 1) }).surface;
  const Lv = S.swap(loft(fg.curves, { params: ub, degree: Math.min(3, G.length - 1) }).surface);
  // T: tensor interpolation of the crossing points (the average of the two curves' points there)
  const Q = ub.map((u, j) => vb.map((v, k) => V.mul(V.add(C.point(fp.curves[k], u), C.point(fg.curves[j], v)), 0.5)));
  const du = Math.min(3, G.length - 1), dv = Math.min(3, P.length - 1);
  const rowsV = F.interpolateMany(Q, vb, dv);
  const cols = rowsV.rows[0].map((_, jj) => rowsV.rows.map((r) => r[jj]));
  const colsU = F.interpolateMany(cols, ub, du);
  const T = { degU: colsU.deg, degV: rowsV.deg, knotsU: colsU.knots, knotsV: rowsV.knots, cvs: colsU.rows[0].map((_, i) => colsU.rows.map((col) => col[i])), w: null };
  const [a, b, c] = makeSame([Lu, Lv, T]);
  const surface = sumNets(a, b, c);
  // measured: every curve of the network against the surface
  let dev = 0;
  fp.curves.forEach((cv, k) => { for (let i = 0; i <= 24; i++) dev = Math.max(dev, V.dist(S.point(surface, i / 24, vb[k]), C.point(Pt[k], ownU2[k].length ? pchip(ub, ownU2[k])(i / 24) : i / 24))); });
  fg.curves.forEach((cv, j) => { for (let i = 0; i <= 24; i++) dev = Math.max(dev, V.dist(S.point(surface, ub[j], i / 24), C.point(Gt[j], pchip(vb, ownV2[j])(i / 24)))); });
  return { surface, report: { exact: fp.exact && fg.exact, deviation: dev, gap, profiles: P.length, guides: G.length, uParams: ub, vParams: vb } };
}

export function coons(c0, c1, d0, d1, { tol = 1e-6 } = {}) {
  let [a, b, l, r] = [c0, c1, d0, d1].map((c) => C.reparam(c, 0, 1));
  // orient: a and b run from l to r; l and r run from a to b
  const near = (p, q) => V.dist(p, q);
  const E = (c) => C.endsOf(c);
  if (near(E(a).start, E(l).start) > near(E(a).end, E(l).start) && near(E(a).end, E(l).start) < near(E(a).start, E(l).end)) a = C.reverse(a);
  if (near(E(l).start, E(a).start) > near(E(l).end, E(a).start)) l = C.reverse(l);
  if (near(E(r).start, E(a).end) > near(E(r).end, E(a).end)) r = C.reverse(r);
  if (near(E(b).start, E(l).end) > near(E(b).end, E(l).end)) b = C.reverse(b);
  const P00 = E(a).start, P10 = E(a).end, P01 = E(b).start, P11 = E(b).end;
  const gap = Math.max(near(P00, E(l).start), near(P10, E(r).start), near(P01, E(l).end), near(P11, E(r).end));
  const size = Math.max(near(P00, P11), near(P10, P01), 1e-9);
  if (gap > Math.max(tol, 1e-9 * size) * 1e3) fail('nurbs.err.corners', { gap });
  let dev = 0;
  [a, b, l, r] = [a, b, l, r].map((c) => { const q = polynomial(c, tol); dev = Math.max(dev, q.deviation); return q.curve; });
  const Ru = ruled(a, b).surface, Rv = S.swap(ruled(l, r).surface);
  const T = planarPatch([P00, P10, P11, P01]);
  const [x, y, z] = makeSame([Ru, Rv, T]);
  return { surface: sumNets(x, y, z), report: { exact: dev === 0, deviation: dev, cornerGap: gap } };
}

// ------------------------------------------------------------------------------------------------ MW.1258: three curves, and a crown

/** A triangle of curves as a four-sided patch with one side shrunk to the shared corner (a degenerate edge v1). The first curve is
 *  the edge v0, the other two are u0 and u1 (whichever starts at the first curve's start is u0). report.sides names the surface edge of
 *  each curve in the order given; report.corner is the point the degenerate edge sits at. */
export function coons3(a, b, c, { tol = 1e-6 } = {}) {
  const ends = [a, b, c].map((x) => C.endsOf(x));
  const d = (p, q) => V.dist(p, q);
  const A = ends[0];
  const nearest = (P, e) => Math.min(d(P, e.start), d(P, e.end));
  // the second curve is the left side when it starts from the first curve's start, else the third one is
  const swapped = nearest(A.start, ends[1]) + nearest(A.end, ends[2]) > nearest(A.start, ends[2]) + nearest(A.end, ends[1]);
  const left = swapped ? c : b, right = swapped ? b : c;
  const far = (x, from) => { const e = C.endsOf(x); return d(e.start, from) < d(e.end, from) ? e.end : e.start; };
  const pl = far(left, A.start), pr = far(right, A.end);
  const size = Math.max(d(A.start, A.end), d(pl, A.start), 1e-9);
  if (d(pl, pr) > Math.max(tol, 1e-9 * size) * 1e3) fail('nurbs.err.corners3', { gap: d(pl, pr) });
  const apex = V.mul(V.add(pl, pr), 0.5);
  if (d(apex, A.start) < 1e-9 * size || d(apex, A.end) < 1e-9 * size || d(A.start, A.end) < 1e-9 * size) fail('nurbs.err.corners3', { gap: 0 });
  const point = { deg: 1, knots: [0, 0, 1, 1], cvs: [apex.slice(), apex.slice()], w: null };
  const r = coons(a, point, left, right, { tol });
  return { surface: r.surface, report: { ...r.report, corner: apex, sides: swapped ? ['v0', 'u1', 'u0'] : ['v0', 'u0', 'u1'] } };
}

const greville = (U, p, i) => { let t = 0; for (let k = 1; k <= p; k++) t += U[i + k]; return t / p; };

/** Enough control points in one direction for the edge orders o0 (at 0) and o1 (at 1): degree at least 3 and at least o0 + o1 + 5
 *  control points, by exact degree elevation and by inserting knots in the middle of the widest span. */
function roomFor(s, dir, o0, o1) {
  let out = s;
  const deg = () => (dir === 'u' ? out.degU : out.degV), n = () => (dir === 'u' ? out.cvs.length : out.cvs[0].length);
  if (deg() < 3) out = S.elevate(out, dir, 3 - deg());
  while (n() < o0 + o1 + 5) {
    const ks = B.distinctKnots(dir === 'u' ? out.knotsU : out.knotsV);
    let at = 0.5, w = 0;
    for (let i = 0; i + 1 < ks.length; i++) if (ks[i + 1].u - ks[i].u > w + 1e-9) { w = ks[i + 1].u - ks[i].u; at = (ks[i].u + ks[i + 1].u) / 2; }
    out = S.insertKnot(out, dir, at, 1);
  }
  return out;
}

/** Lift the middle of a surface by h (mm) along its normal at the middle (parameters ½, ½), its edges kept. order = the continuity
 *  to keep on the edges [v0, v1, u0, u1]: 0 the edge itself, 1 also its tangent plane, 2 also its curvature (1, 2 or 3 rows of control
 *  points stay where they are). Each control point moves along the normal by h · k · b(u) · b(v) at its Greville parameters, where
 *  b(t) = t^(order at 0 + 1) · (1 − t)^(order at 1 + 1), and k makes the middle move by exactly h. Positive h goes to the side of
 *  the normal with +Z (where it has no Z part: +Y, then +X). h = 0 returns the surface itself. */
export function crown(s, h, { order = [0, 0, 0, 0] } = {}) {
  if (!Number.isFinite(h)) fail('nurbs.err.crown');
  if (h === 0) return { surface: s, report: { crown: 0, height: 0 } };
  const o = [0, 1, 2, 3].map((i) => Math.min(2, Math.max(0, Math.trunc(order[i]) || 0)));
  let w = S.reparam(s);
  w = roomFor(w, 'u', o[2], o[3]);
  w = roomFor(w, 'v', o[0], o[1]);
  let N = S.normal(w, 0.5, 0.5);
  if (!(V.len(N) > 0.5)) fail('nurbs.err.crown');
  const up = Math.abs(N[2]) > 1e-6 ? N[2] : Math.abs(N[1]) > 1e-6 ? N[1] : N[0];
  if (up < 0) N = V.mul(N, -1);
  const nu = w.cvs.length, nv = w.cvs[0].length;
  const bump = (U, p, n, o0, o1) => Array.from({ length: n }, (_, i) => {
    if (i <= o0 || i >= n - 1 - o1) return 0;   // these rows carry the edge (and its tangent, its curvature): they never move
    const t = greville(U, p, i);
    return t ** (o0 + 1) * (1 - t) ** (o1 + 1);
  });
  const bu = bump(w.knotsU, w.degU, nu, o[2], o[3]), bv = bump(w.knotsV, w.degV, nv, o[0], o[1]);
  const moved = (amount) => ({ ...w, cvs: w.cvs.map((row, i) => row.map((p, j) => (bu[i] * bv[j] === 0 ? p.slice() : V.add(p, V.mul(N, amount * bu[i] * bv[j]))))) });
  const before = S.point(w, 0.5, 0.5);
  const unit = V.dot(V.sub(S.point(moved(1), 0.5, 0.5), before), N);   // one evaluation: how far a factor of 1 moves the middle
  if (!(unit > 1e-12)) fail('nurbs.err.crown');
  const surface = moved(h / unit);
  return { surface, report: { crown: h, height: V.dot(V.sub(S.point(surface, 0.5, 0.5), before), N), normal: N } };
}

// ------------------------------------------------------------------------------------------------ edits that make a new surface

export function offset(s, d, { tol = 0.01, maxCvs = 60 } = {}) {
  const s01 = S.reparam(s);
  const r = F.fitSurfaceTo((u, v) => V.add(S.point(s01, u, v), V.mul(S.normal(s01, u, v), d)), Math.max(3, s.degU), Math.max(3, s.degV), tol, { maxCvs, start: [s.cvs.length, s.cvs[0].length] });
  return { surface: r.surface, report: { exact: false, deviation: r.deviation, tol } };
}

export function rebuild(s, nu, nv, du = 3, dv = 3) {
  const s01 = S.reparam(s), Su = Math.max(nu * 4, 16), Sv = Math.max(nv * 4, 16);
  const tu = Array.from({ length: Su + 1 }, (_, i) => i / Su), tv = Array.from({ length: Sv + 1 }, (_, j) => j / Sv);
  const out = F.fitSurfaceGrid(tu.map((u) => tv.map((v) => S.point(s01, u, v))), tu, tv, Math.min(du, nu - 1), Math.min(dv, nv - 1), B.clampedUniform(nu, Math.min(du, nu - 1)), B.clampedUniform(nv, Math.min(dv, nv - 1)));
  let dev = 0;
  for (let i = 0; i < Su; i++) for (let j = 0; j < Sv; j++) { const u = (i + 0.5) / Su, v = (j + 0.5) / Sv; dev = Math.max(dev, V.dist(S.point(out, u, v), S.point(s01, u, v))); }
  return { surface: out, report: { exact: false, deviation: dev } };
}

// MW.1035: Rebuild surface by spans or control points, kept only when the new surface stays within a typed tolerance.
const spansOf = (U, n, p) => B.distinctKnots(U).length - 1;
const MEASURE_PER_SPAN = 12;   // sample points per knot span (of both surfaces together); the help says "at least 8"

/** The greatest distance between two surfaces at equal parameters over [0, 1]²: a grid with MEASURE_PER_SPAN points in each span
 *  of the union of both knot vectors (knot lines, corners and edges included), then the best few points are climbed locally.
 *  A sampled measure, not a proof. → { max, samples: [nu, nv] } */
export function surfaceDistance(a, b) {
  const lines = (A, B2) => {
    const set = [...A, ...B2].map((x) => Math.round(x * 1e12) / 1e12).filter((x) => x >= 0 && x <= 1);
    const ks = [...new Set(set)].sort((x, y) => x - y), out = [];
    for (let i = 0; i + 1 < ks.length; i++) for (let k = 0; k < MEASURE_PER_SPAN; k++) out.push(ks[i] + (ks[i + 1] - ks[i]) * k / MEASURE_PER_SPAN);
    out.push(1);
    return out;
  };
  const us = lines(a.knotsU, b.knotsU), vs = lines(a.knotsV, b.knotsV);
  const d = (u, v) => V.dist(S.point(a, u, v), S.point(b, u, v));
  let max = 0; const best = [];
  for (let i = 0; i < us.length; i++) for (let j = 0; j < vs.length; j++) {
    const x = d(us[i], vs[j]);
    if (x > max) max = x;
    if (best.length < 6 || x > best[best.length - 1][0]) { best.push([x, i, j]); best.sort((p, q) => q[0] - p[0]); if (best.length > 6) best.pop(); }
  }
  for (const [x0, i, j] of best) {   // climb from the best grid points, keeping to the unit square
    let u = us[i], v = vs[j], f = x0, hu = (us[Math.min(i + 1, us.length - 1)] - us[Math.max(i - 1, 0)]) / 2 || 0.01, hv = (vs[Math.min(j + 1, vs.length - 1)] - vs[Math.max(j - 1, 0)]) / 2 || 0.01;
    for (let it = 0; it < 40 && Math.max(hu, hv) > 1e-9; it++) {
      let moved = false;
      for (const [du, dv] of [[hu, 0], [-hu, 0], [0, hv], [0, -hv], [hu, hv], [-hu, -hv], [hu, -hv], [-hu, hv]]) {
        const uu = Math.min(1, Math.max(0, u + du)), vv = Math.min(1, Math.max(0, v + dv)), g = d(uu, vv);
        if (g > f) { f = g; u = uu; v = vv; moved = true; }
      }
      if (!moved) { hu /= 2; hv /= 2; }
    }
    if (f > max) max = f;
  }
  return { max, samples: [us.length, vs.length] };
}

/** Rebuild surface with a size in control points or spans, or the fewest control points within a tolerance.
 *  o = { method: 'count' | 'tolerance', by: 'points' | 'spans', nu, nv, du, dv, tol }. With tol > 0 the result is refused (nurbs.err.rebuild_surface_tol)
 *  when the measured distance is over it. Weights are not carried (the surface is fitted as points). */
export function rebuildSurface(s, o = {}) {
  const { method = 'count', by = 'points', du = 3, dv = 3 } = o, tol = Number(o.tol) || 0;
  if (!['count', 'tolerance'].includes(method)) fail('nurbs.err.rebuild_surface_opt');
  if (!['points', 'spans'].includes(by)) fail('nurbs.err.rebuild_surface_opt');
  if (!(tol >= 0)) fail('nurbs.err.rebuild_surface_tolerance');
  const was = { nu: s.cvs.length, nv: s.cvs[0].length, du: s.degU, dv: s.degV, spansU: spansOf(s.knotsU), spansV: spansOf(s.knotsV) };
  const s01 = S.reparam(s);
  const MAX = 1000;
  let out, nu, nv, p, q;
  if (method === 'tolerance') {
    if (!(tol > 0)) fail('nurbs.err.rebuild_surface_tolerance');
    if (!(du >= 1 && du <= 15 && dv >= 1 && dv <= 15 && Number.isInteger(du) && Number.isInteger(dv))) fail('nurbs.err.degree', { max: 15 });
    p = du; q = dv;
    const f = (u, v) => S.point(s01, u, v);
    let target = tol, got = null, last = null;
    for (let k = 0; k < 4; k++, target /= 2) {   // the fit's own check is coarser than ours: tighten until ours agrees
      const r = F.fitSurfaceTo(f, p, q, target, { maxCvs: 60, start: [p + 1, q + 1] });
      last = { surface: r.surface, ...surfaceDistance(s01, r.surface) };
      if (last.max <= tol) { got = last; break; }
      if (r.surface.cvs.length >= 60 && r.surface.cvs[0].length >= 60) break;
    }
    if (!got) fail('nurbs.err.rebuild_surface_tol', { mm: Math.ceil(last.max * 1e6) / 1e6, tol });
    out = got.surface; nu = out.cvs.length; nv = out.cvs[0].length;
    return finish(out, got.max, got.samples);
  }
  if (!Number.isInteger(nu = o.nu) || !Number.isInteger(nv = o.nv) || nu < 1 || nv < 1) fail('nurbs.err.rebuild_surface_size');
  if (!(du >= 1 && du <= 15 && dv >= 1 && dv <= 15 && Number.isInteger(du) && Number.isInteger(dv))) fail('nurbs.err.degree', { max: 15 });
  p = du; q = dv;
  if (by === 'spans') { nu += p; nv += q; }
  else if (nu < p + 1 || nv < q + 1) fail('nurbs.err.rebuild_surface_points', { min: Math.max(p + 1, q + 1), du: p, dv: q });
  if (nu > MAX || nv > MAX) fail('nurbs.err.too_many', { max: MAX });
  const Su = Math.max(nu * 4, 16), Sv = Math.max(nv * 4, 16);
  const tu = Array.from({ length: Su + 1 }, (_, i) => i / Su), tv = Array.from({ length: Sv + 1 }, (_, j) => j / Sv);
  out = F.fitSurfaceGrid(tu.map((u) => tv.map((v) => S.point(s01, u, v))), tu, tv, p, q, B.clampedUniform(nu, p), B.clampedUniform(nv, q));
  const m = surfaceDistance(s01, out);
  if (tol > 0 && m.max > tol) fail('nurbs.err.rebuild_surface_tol', { mm: Math.ceil(m.max * 1e6) / 1e6, tol });
  return finish(out, m.max, m.samples);
  function finish(surface, dev, samples) {
    const now = { nu: surface.cvs.length, nv: surface.cvs[0].length, du: surface.degU, dv: surface.degV, spansU: spansOf(surface.knotsU), spansV: spansOf(surface.knotsV) };
    return { surface, report: { exact: false, deviation: dev, rebuildSurface: { ...now, was, deviation: dev, tol: tol > 0 ? tol : null, samples } } };
  }
}

/** Carry the surface on past an edge by `length` (mm, measured along the cross direction at the edge's middle). Exact: the
 *  last knot span's own polynomial is continued (de Casteljau past the end), so the joint is as smooth as the span itself;
 *  the joint knot is left at multiplicity p (the shape there is the same polynomial on both sides). */
export function extend(s, edge, length, { at = 0.5 } = {}) {   // at: where the length is measured, as a share of the other direction
  if (!(length > 0)) fail('nurbs.err.length');
  S.edgeParams(s, edge);
  const dir = edge[0], flip = edge[1] === '0';
  let w = s;
  if (dir === 'v') w = S.swap(w);
  if (flip) w = S.reverse(w, 'u');
  w = S.reparam(w);
  const p = w.degU, ks = B.distinctKnots(w.knotsU), last = ks[ks.length - 2].u;
  const piece = last > 0 ? S.split(w, 'u', last)[1] : w;
  const Hp = S.hgrid(piece);
  const build = (du) => {
    const t = (1 + du - last) / (1 - last), sCut = (1 - last) / (1 + du - last);
    const extRows = Hp[0].map((_, j) => {
      // Bézier points of the span's polynomial on [last, 1 + du]: the left chain of de Casteljau at t > 1 …
      let q = Hp.map((r) => r[j].slice());
      const left = [q[0]];
      for (let r = 1; r <= p; r++) { const nx = []; for (let i = 0; i + 1 < q.length; i++) nx.push(V.comb(q[i], 1 - t, q[i + 1], t)); q = nx; left.push(q[0]); }
      // … split at sCut (the old end, u = 1): the right part is the extension on [1, 1 + du]
      let z = left;
      const right = [];
      for (let r = 1; r <= p; r++) { right.push(z[z.length - 1]); const nx = []; for (let i = 0; i + 1 < z.length; i++) nx.push(V.comb(z[i], 1 - sCut, z[i + 1], sCut)); z = nx; }
      right.push(z[0]);
      return right.reverse();
    });
    const knotsU = w.knotsU.slice(0, w.knotsU.length - 1);
    for (let i = 0; i <= p; i++) knotsU.push(1 + du);
    const net = S.hgrid(w);
    for (let i = 1; i <= p; i++) net.push(extRows.map((row) => row[i]));
    const ext = S.fromHGrid(p, w.degV, [...new Array(p + 1).fill(0), ...new Array(p + 1).fill(1)], w.knotsV, extRows[0].map((_, i) => extRows.map((row) => row[i])));
    return { out: S.fromHGrid(p, w.degV, knotsU.map((x) => x / (1 + du)), w.knotsV, net), ext };
  };
  // the added length is measured along the iso-curve across the edge at `at` (the middle by default); secant steps on du until it is `length`
  const lenOf = (du) => C.arcLength(S.isoCurve(build(du).ext, 'v', at));
  let d0 = length / (V.len(S.derivs(w, 1, at, 1)[1][0]) || 1), l0 = lenOf(d0), d1 = d0 * length / Math.max(l0, 1e-300), l1 = lenOf(d1);
  for (let it = 0; it < 30 && Math.abs(l1 - length) > 1e-10 * length; it++) {
    const dn = l1 === l0 ? d1 * length / l1 : d1 + (length - l1) * (d1 - d0) / (l1 - l0);
    d0 = d1; l0 = l1; d1 = dn > 0 ? dn : d1 / 2; l1 = lenOf(d1);
  }
  let out = build(d1).out;
  if (flip) out = S.reverse(out, 'u');
  if (dir === 'v') out = S.swap(out);
  return { surface: out, report: { exact: true, length: l1, joint: flip ? d1 / (1 + d1) : 1 / (1 + d1) } };
}

/** MW.1368: a new surface that leaves `edge` of `s` straight, tangent to it (angle 0) or tilted by `angle` degrees about the edge
 *  towards the front of the surface (the side S.normal points to). `length` (mm) at the start of the edge; `lengthEnd` (blank = the
 *  same) at its end, changing evenly ('linear') or eased ('smooth', 3f² − 2f³) with the distance f along the edge. The strip is the
 *  ruled surface from the edge curve to a far curve fitted to P + L·D within `tol` (on the edge curve's own knots and weights, more
 *  knots when needed), its front on the same side as the first surface. → { surface, report } (the strip's edge v0 is on the edge). */
export function extendStraight(s, edge, { length, lengthEnd = '', vary = 'linear', angle = 0, tol = 0.01 } = {}) {
  const l0 = Number(length), l1 = lengthEnd === '' || lengthEnd == null ? l0 : Number(lengthEnd), deg = Number(angle), want = Number(tol);
  if (!(l0 > 0 && l1 > 0 && Number.isFinite(l0) && Number.isFinite(l1))) fail('nurbs.err.length');
  if (!(deg >= -90 && deg <= 90)) fail('nurbs.err.extend_angle');
  if (!['linear', 'smooth'].includes(vary) || !(want > 0)) fail('nurbs.err.extend_opt');
  const e = S.edgeParams(s, edge);
  let c = C.reparam(S.edgeCurve(s, edge));
  const size = S.size(s), len = C.arcLength(c);
  if (!(len > 1e-7 * size)) fail('nurbs.err.extend_pole');
  const th = deg * Math.PI / 180, cos = Math.cos(th), sin = Math.sin(th);
  const along = e.dir === 'u';   // a u edge (u fixed) runs along v; the cross derivative is Su
  // the frame at edge parameter t (0..1): the point, the unit tangent T, the unit outward cross direction D (angle 0), the normal N
  const raw = (t) => {
    const uv = S.edgeUV(s, edge, e.a + (e.b - e.a) * t), d = S.derivs(s, uv[0], uv[1], 1);
    const Dc = V.mul(along ? d[1][0] : d[0][1], -e.inward), T = along ? d[0][1] : d[1][0];
    return { uv, P: d[0][0], Dc, T };
  };
  const span = (d) => d[1] - d[0];
  const tiny = 1e-9 * size / Math.max(span(S.domainU(s)), span(S.domainV(s)));
  const frame = (t) => {
    let f = raw(t);
    // one point where the net pinches (a corner beside a collapsed edge): read the direction just inside the edge
    for (const h of [1e-7, 1e-5, 1e-3]) {
      if (V.len(f.Dc) > tiny && V.len(f.T) > tiny) break;
      const g = raw(t < 0.5 ? t + h : t - h); f = { ...g, P: f.P, uv: g.uv };
    }
    if (!(V.len(f.Dc) > tiny)) fail('nurbs.err.extend_flat');
    if (!(V.len(f.T) > tiny)) fail('nurbs.err.extend_pole');
    const T = V.norm(f.T), D = V.norm(f.Dc), N = S.normal(s, f.uv[0], f.uv[1]);
    return { P: f.P, T, D, N };
  };
  // D turned about T towards N: the part along the edge is kept, the part across it turns
  const turned = ({ T, D, N }) => {
    if (th === 0) return D;
    const par = V.mul(T, V.dot(D, T)), perp = V.sub(D, par), r = V.len(perp);
    if (!(r > 1e-9)) fail('nurbs.err.extend_flat');
    return V.add(par, V.add(V.mul(perp, cos), V.mul(N, r * sin)));
  };
  // how far along the edge (0..1 of its arc length) parameter t is
  const fraction = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.abs(l1 - l0) === 0 ? t : C.arcLength(c, 0, t) / len);
  const lengthAt = (t) => { if (l1 === l0) return l0; let f = fraction(t); if (vary === 'smooth') f = f * f * (3 - 2 * f); return l0 + (l1 - l0) * f; };
  const far = new Map();
  const target = (t) => {
    let q = far.get(t);
    if (!q) { const f = frame(t); q = V.add(f.P, V.mul(turned(f), lengthAt(t))); far.set(t, q); }
    return q;
  };
  // tight enough that a short strip still meets the surface within the continuity angle
  const goal = Math.min(want, 5e-4 * Math.min(l0, l1));
  const MAX = 200;
  let best = null;
  for (;;) {
    const got = farCurve(c, target);
    if (!best || got.error < best.error) best = got;
    if (got.error <= goal) break;
    if (c.deg < 3) { c = C.elevate(c, 3 - c.deg, { removeKnots: false }); continue; }
    const ks = B.distinctKnots(c.knots);
    if (c.cvs.length + ks.length - 1 > MAX) break;
    c = C.refine(c, ks.slice(0, -1).map((k, i) => (k.u + ks[i + 1].u) / 2));
  }
  let surface = ruled(best.edge, best.far).surface;
  // the strip's normal is T × D (before any turn): point it the same way as the first surface's
  let side = 0;
  for (const t of [0.5, 0.25, 0.75, 0.1, 0.9]) { const f = frame(t); side = V.dot(V.cross(f.T, f.D), f.N); if (Math.abs(side) > 1e-6) break; }
  const reversed = side < 0;
  if (reversed) surface = S.reverse(surface, 'u');
  const m = K0.surfaceEdge(s, edge, surface, 'v0', { samples: 33 });
  const meets = { gap: m.gap, angle: m.angle, cls: !(m.gap <= m.tol.g0) ? 'none' : m.angle <= m.tol.g1 ? 'G1' : 'G0' };
  return { surface, report: { kind: 'straight', angle: deg, lengthStart: l0, lengthEnd: l1, vary, fitError: best.error, tol: want, meets, reversed } };
}

/** The curve on c's knots and weights whose points are nearest target(t), ends exact. → { edge: c, far, error (greatest) } */
function farCurve(c, target) {
  const p = c.deg, U = c.knots, n = c.cvs.length, w = c.w || c.cvs.map(() => 1);
  const ks = B.distinctKnots(U), ts = [];
  const PER = Math.max(8, 2 * p + 2);
  for (let i = 0; i + 1 < ks.length; i++) for (let k = 0; k < PER; k++) ts.push(ks[i].u + (ks[i + 1].u - ks[i].u) * k / PER);
  ts.push(1);
  const basis = (t) => {
    const k = B.findSpan(n - 1, p, t, U), N = B.basisFuns(k, t, p, U), row = new Array(n).fill(0);
    let sum = 0;
    for (let a = 0; a <= p; a++) { const i = k - p + a; row[i] = N[a] * w[i]; sum += row[i]; }
    return row.map((x) => x / sum);
  };
  const first = target(0), last = target(1);
  const cvs = Array.from({ length: n }, (_, i) => (i === 0 ? first.slice() : i === n - 1 ? last.slice() : [0, 0, 0]));
  const m = n - 2;
  if (m > 0) {
    const A = Array.from({ length: m }, () => new Array(m).fill(0)), R = Array.from({ length: m }, () => [0, 0, 0]);
    for (const t of ts) {
      const row = basis(t), q = V.sub(target(t), V.add(V.mul(first, row[0]), V.mul(last, row[n - 1])));
      for (let a = 0; a < m; a++) {
        if (!row[a + 1]) continue;
        for (let b = 0; b < m; b++) A[a][b] += row[a + 1] * row[b + 1];
        for (let d = 0; d < 3; d++) R[a][d] += row[a + 1] * q[d];
      }
    }
    const X = V.solve(A, R);
    if (!X) fail('nurbs.err.fit_singular');
    X.forEach((x, i) => { cvs[i + 1] = x.slice(0, 3); });
  }
  const far = { deg: p, knots: U.slice(), cvs, w: c.w ? c.w.slice() : null };
  let error = 0;
  for (let i = 0; i + 1 < ts.length; i++) for (const t of [ts[i], (ts[i] + ts[i + 1]) / 2]) error = Math.max(error, V.dist(C.point(far, t), target(t)));
  return { edge: c, far, error };
}
