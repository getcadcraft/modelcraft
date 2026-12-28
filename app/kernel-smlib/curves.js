/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * curves.js — cc-kernel-smlib: the curves a profile, a path or a loft section is made of, as plain data, and helpers that write
 * them. DOM-free. All points and vectors are [x, y, z] in mm; angles are radians.
 *
 *   { kind: 'line', a, b }
 *   { kind: 'arc', c, x, y, r, t0, t1 }       C(t) = c + r (cos t · x + sin t · y), t0 → t1 (t1 > t0), x ⟂ y unit
 *   { kind: 'circle', c, x, y, r }            the whole circle, counter-clockwise about x × y, starting at c + r · x
 *   { kind: 'ellipse', c, x, y, a, b, t0?, t1? }   C(t) = c + a cos t · x + b sin t · y (the whole ellipse when t0, t1 are left out)
 *   { kind: 'nurbs', degree, knots, cps: [[x, y, z]], w? }
 * An exact edge of a solid ({ c: record, t: [t0, t1] }, the shape lib/nurbs/analytic.js and this engine's topology use) is taken
 * as it is: a line record { kind: 'line', p, d }, a circle or ellipse record { kind, c, x, y, a, b }.
 *
 *   line(a, b) · arc(c, x, y, r, t0, t1) · circle(c, normal, r) · ellipse(c, x, y, a, b) · polyline(points, closed = true) → [line]
 *   rectangle(corner, x, y, w, h) → [line × 4] · frame(normal) → { x, y } (the same perpendicular pair every time)
 *   nativeCurve(curve) → the form the WebAssembly module reads, or null when the curve is not one of the above
 */

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const isVec = (p) => Array.isArray(p) && p.length === 3 && p.every(isNum);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? mul(a, 1 / l) : null; };
const TAU = 2 * Math.PI;

/** A unit pair (x, y) perpendicular to `normal` with x × y = normal, chosen from the world axis the normal leans on least. */
export function frame(normal) {
  const n = unit(normal); if (!n) return null;
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
  const h = ax <= ay && ax <= az ? [1, 0, 0] : (ay <= az ? [0, 1, 0] : [0, 0, 1]);
  const x = unit(add(h, mul(n, -dot(h, n))));
  return { x, y: cross(n, x) };
}

export const line = (a, b) => ({ kind: 'line', a: a.slice(), b: b.slice() });
export const arc = (c, x, y, r, t0, t1) => ({ kind: 'arc', c: c.slice(), x: x.slice(), y: y.slice(), r, t0, t1 });
export function circle(c, normal, r) { const f = frame(normal); return f ? { kind: 'circle', c: c.slice(), x: f.x, y: f.y, r } : null; }
export const ellipse = (c, x, y, a, b) => ({ kind: 'ellipse', c: c.slice(), x: x.slice(), y: y.slice(), a, b });
export function polyline(points, closed = true) {
  const out = [];
  for (let i = 0; i + 1 < points.length; i++) out.push(line(points[i], points[i + 1]));
  if (closed && points.length > 2) out.push(line(points[points.length - 1], points[0]));
  return out;
}
export function rectangle(corner, x, y, w, h) {
  const p = (i, j) => add(corner, add(mul(x, w * i), mul(y, h * j)));
  return polyline([p(0, 0), p(1, 0), p(1, 1), p(0, 1)]);
}

const turned = (x, y, t) => ({ x: add(mul(x, Math.cos(t)), mul(y, Math.sin(t))), y: add(mul(y, Math.cos(t)), mul(x, -Math.sin(t))) });

export function nativeCurve(c) {
  if (!c || typeof c !== 'object') return null;
  if (c.c && typeof c.c === 'object' && !Array.isArray(c.c) && Array.isArray(c.t)) {        // an exact edge: { c: record, t }
    const r = c.c, [t0, t1] = c.t;
    if (!isNum(t0) || !isNum(t1) || !(t1 > t0)) return null;
    if (r.kind === 'line') return isVec(r.p) && isVec(r.d) ? { k: 'line', a: add(r.p, mul(r.d, t0)), b: add(r.p, mul(r.d, t1)) } : null;
    if (r.kind === 'circle' || r.kind === 'ellipse') return nativeCurve(r.a === r.b ? { kind: 'arc', c: r.c, x: r.x, y: r.y, r: r.a, t0, t1 } : { kind: 'ellipse', c: r.c, x: r.x, y: r.y, a: r.a, b: r.b, t0, t1 });
    if (r.kind === 'nurbs') return nativeCurve(r);
    return null;
  }
  if (c.kind === 'line') return isVec(c.a) && isVec(c.b) ? { k: 'line', a: c.a, b: c.b } : null;
  if (c.kind === 'arc' || c.kind === 'circle') {
    if (!isVec(c.c) || !isVec(c.x) || !isVec(c.y) || !(isNum(c.r) && c.r > 0)) return null;
    const t0 = c.kind === 'circle' ? 0 : c.t0, t1 = c.kind === 'circle' ? TAU : c.t1;
    if (!isNum(t0) || !isNum(t1) || !(t1 > t0) || t1 - t0 > TAU * (1 + 1e-12)) return null;
    const f = t0 === 0 ? { x: c.x, y: c.y } : turned(c.x, c.y, t0);
    return { k: 'arc', c: c.c, x: f.x, y: f.y, r: c.r, sweep: Math.min(TAU, t1 - t0) };
  }
  if (c.kind === 'ellipse') {
    if (!isVec(c.c) || !isVec(c.x) || !isVec(c.y) || !(isNum(c.a) && c.a > 0) || !(isNum(c.b) && c.b > 0)) return null;
    const t0 = c.t0 === undefined ? 0 : c.t0, t1 = c.t1 === undefined ? t0 + TAU : c.t1;
    if (!isNum(t0) || !isNum(t1) || !(t1 > t0)) return null;
    return { k: 'ellipse', c: c.c, x: c.x, y: c.y, a: c.a, b: c.b, t0, t1 };
  }
  if (c.kind === 'nurbs') {
    if (!Number.isInteger(c.degree) || !Array.isArray(c.knots) || !Array.isArray(c.cps)) return null;
    const cps = c.cps.length && isNum(c.cps[0]) ? Array.from({ length: c.cps.length / 3 }, (_, i) => c.cps.slice(i * 3, i * 3 + 3)) : c.cps;
    if (!cps.every(isVec)) return null;
    const out = { k: 'nurbs', degree: c.degree, knots: c.knots, cps };
    if (Array.isArray(c.w) && c.w.length) out.w = c.w;
    return out;
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ a sweep along a free curve

/** SMLib's free-curve sweep (bind_make.cpp: SmApiCreateCurveSweep with bMoveToProfile and no bMoveProfileCenterToPath) turns the
 *  profile about THE START POINT OF ITS FIRST CURVE, not about the path: with that point off the path's start, the path is in
 *  effect moved to run through it (a circle round the path swept about its own rim: wrong volume, past the end of the path). The
 *  module has no option for the pivot, so it is said through the profile: which curve comes first. → the profiles to try, in
 *  order (native curves, as nativeCurve gives them):
 *    a curve already starts at the path's start: that curve first;
 *    else a curve of length 1e-9 mm at the path's start is put first. SMLib reads the pivot from it and then leaves it out
 *    (SmCompositeCurve: a curve alone and shorter than the kernel's tolerance is skipped). The binding checks that every profile
 *    curve lies on the result, so this is refused (sweep_anchor) when the path starts in a hole of the profile or outside it;
 *    then, for a path in one plane, the profile started where it crosses the line through the path's start along the plane's
 *    normal: the profile's turning leaves that line where it is, so such a point pivots as well as the path's own (lines and arcs). */
export function sweepProfiles(profile, path) {
  if (path.length !== 1 || path[0].k !== 'nurbs') return [profile];   // lines and arcs go to SMLib's planar-path sweep
  const { degree: p, knots, cps } = path[0];
  if (!(Number.isInteger(p) && p >= 1 && cps.length > p && knots.length === cps.length + p + 1)) return [profile];   // the module refuses it
  const P0 = splineStart(path[0]);
  // a straight path never turns the profile: any pivot gives the same solid
  const far = cps.reduce((a, q) => (dist(q, P0) > dist(a, P0) ? q : a), P0);
  if (cps.every((q) => Math.hypot(...cross(sub(q, P0), sub(far, P0))) <= 1e-9 * dist(far, P0) ** 2)) return [profile];
  const rest = (i) => [...profile.slice(i + 1), ...profile.slice(0, i)];
  const at = profile.findIndex((c) => dist(startOf(c), P0) <= 1e-5);
  if (at >= 0) return [[profile[at], ...rest(at)]];
  const out = [[{ k: 'line', a: P0, b: add(P0, [1e-9, 0, 0]) }, ...profile]];
  const n = planeNormalOf(path[0].cps);
  if (n) {
    for (let i = 0; i < profile.length; i++) {
      const cut = splitOnLine(profile[i], P0, n);
      if (cut) { out.push([cut[0], ...rest(i), ...cut.slice(1)]); break; }
    }
  }
  return out;
}
/** Native lines and arcs of a profile run the other way round: SMLib's planar-path sweep squares a profile to the path by the
 *  normal its winding gives, so a profile wound one way can be turned over; the other winding is the same section. → the
 *  reversed list, or null when a curve is not a line or an arc. */
export function reversed(profile) {
  if (!profile.every((c) => c.k === 'line' || c.k === 'arc')) return null;
  return profile.slice().reverse().map((c) => {
    if (c.k === 'line') return { k: 'line', a: c.b, b: c.a };
    const s = c.sweep, x = add(mul(c.x, Math.cos(s)), mul(c.y, Math.sin(s))), y = add(mul(c.x, Math.sin(s)), mul(c.y, -Math.cos(s)));
    return { ...c, x, y };
  });
}

/** A sweep along one arc whose profile lies in the plane through the arc's axis at the arc's start IS a turn of the profile about
 *  that axis (exact, where the general sweep approximates). → { base, axis, angle } or null. */
export function asRevolution(profile, path) {
  if (path.length !== 1 || path[0].k !== 'arc') return null;
  const { c, x, y, r, sweep } = path[0], axis = cross(x, y), eps = 1e-9 * (1 + r);
  if (sweep >= TAU * (1 - 1e-12)) return null;
  const inPlane = (q) => Math.abs(dot(sub(q, c), y)) <= eps, dirIn = (d) => Math.abs(dot(d, y)) <= 1e-12;
  const lies = profile.every((s) => (s.k === 'line' ? inPlane(s.a) && inPlane(s.b)
    : s.k === 'arc' ? inPlane(s.c) && dirIn(s.x) && dirIn(s.y)
      : s.k === 'ellipse' ? inPlane(s.c) && dirIn(s.x) && dirIn(s.y) : s.cps.every(inPlane)));
  // wholly on the path's side of the axis (a profile that reaches across it would fold the solid onto itself)
  const near = lies && profile.every((s) => along(s).every((q) => dot(sub(q, c), x) > eps));
  return near ? { base: c, axis, angle: sweep } : null;
}
const sub = (a, b) => add(a, mul(b, -1));
const dist = (a, b) => Math.hypot(...sub(a, b));
const arcAt = (c, t) => add(c.c, add(mul(c.x, c.r * Math.cos(t)), mul(c.y, c.r * Math.sin(t))));
function startOf(c) {
  if (c.k === 'line') return c.a;
  if (c.k === 'arc') return arcAt(c, 0);
  if (c.k === 'ellipse') return add(c.c, add(mul(c.x, c.a * Math.cos(c.t0)), mul(c.y, c.b * Math.sin(c.t0))));
  return splineStart(c);
}
/** The first point of a spline: de Boor at knots[degree] (homogeneous, so weights count; knots need not be clamped). */
function splineStart({ degree: p, knots: U, cps, w }) {
  const u = U[p];
  let k = p;
  while (k + 1 < cps.length && U[k + 1] <= u) k++;
  const d = [];
  for (let j = 0; j <= p; j++) { const i = k - p + j, wi = w ? w[i] : 1; d.push([...mul(cps[i], wi), wi]); }
  for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) {
    const i = k - p + j, a = (u - U[i]) / (U[i + p - r + 1] - U[i] || 1);
    d[j] = d[j].map((x, q) => (1 - a) * d[j - 1][q] + a * x);
  }
  return [d[p][0] / d[p][3], d[p][1] / d[p][3], d[p][2] / d[p][3]];
}
/** The unit normal of the one plane all the points lie in, or null (they span space, or only a straight line). */
function planeNormalOf(pts) {
  const o = pts[0], size = Math.max(...pts.map((q) => dist(q, o))) || 1;
  let n = null, best = 1e-9 * size * size;
  for (const a of pts) for (const b of pts) { const c = cross(sub(a, o), sub(b, o)), l = Math.hypot(...c); if (l > best) { best = l; n = unit(c); } }
  return n && pts.every((q) => Math.abs(dot(sub(q, o), n)) <= 1e-9 * size) ? n : null;
}
/** A line or an arc cut where it meets the line o + s n → [the piece starting there, …the piece ending there], or null. */
function splitOnLine(c, o, n) {
  const off = (q) => { const d = sub(q, o); return sub(d, mul(n, dot(d, n))); };   // the part of q − o square to n
  const onIt = (q) => Math.hypot(...off(q)) <= 1e-9 * (1 + dist(q, o));
  if (c.k === 'line') {
    const a = off(c.a), ab = sub(off(c.b), a), l2 = dot(ab, ab);
    if (!(l2 > 0)) return null;
    const s = -dot(a, ab) / l2;
    if (!(s > 1e-9 && s < 1 - 1e-9)) return null;
    const q = add(c.a, mul(sub(c.b, c.a), s));
    return onIt(q) ? [{ k: 'line', a: q, b: c.b }, { k: 'line', a: c.a, b: q }] : null;
  }
  if (c.k !== 'arc') return null;
  // where the circle meets the line: the point of the circle in the direction of n (or −n) from its centre's foot on the line
  const foot = add(o, mul(n, dot(sub(c.c, o), n)));
  if (dist(foot, c.c) > 1e-9 * (1 + c.r)) return null;
  for (const sign of [1, -1]) {
    let t = Math.atan2(sign * dot(n, c.y), sign * dot(n, c.x));
    if (t < 0) t += TAU;
    if (t > c.sweep || !onIt(arcAt(c, t))) continue;
    const full = c.sweep >= TAU * (1 - 1e-12);
    if (!full && !(t > 1e-9 && t < c.sweep - 1e-9)) continue;
    const f = turned(c.x, c.y, t), first = { ...c, x: f.x, y: f.y, sweep: full ? TAU : c.sweep - t };
    return full ? [first] : [first, { ...c, sweep: t }];
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ is a free sweep what was asked

/** Point and unit tangent of a native nurbs curve at u. */
function splineAt({ degree: p, knots: U, cps, w }, u) {
  let k = p;
  while (k + 1 < cps.length && U[k + 1] <= u) k++;
  const d = [];
  for (let j = 0; j <= p; j++) { const i = k - p + j, wi = w ? w[i] : 1; d.push([...mul(cps[i], wi), wi]); }
  let t = null;
  for (let r = 1; r <= p; r++) {
    if (r === p) t = d[p].map((x, q) => (x - d[p - 1][q]) * p / (U[k + 1] - U[k] || 1));
    for (let j = p; j >= r; j--) {
      const i = k - p + j, a = (u - U[i]) / (U[i + p - r + 1] - U[i] || 1);
      d[j] = d[j].map((x, q) => (1 - a) * d[j - 1][q] + a * x);
    }
  }
  const h = d[p][3], C = [d[p][0] / h, d[p][1] / h, d[p][2] / h];
  return { C, T: unit([t[0] - t[3] * C[0], t[1] - t[3] * C[1], t[2] - t[3] * C[2]]) || [0, 0, 0] };
}
/** Points along a native profile curve, both ends included. */
function along(c, n = 64) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n;
    if (c.k === 'line') return add(c.a, mul(sub(c.b, c.a), s));
    if (c.k === 'arc') return arcAt(c, c.sweep * s);
    if (c.k === 'ellipse') { const t = c.t0 + (c.t1 - c.t0) * s; return add(c.c, add(mul(c.x, c.a * Math.cos(t)), mul(c.y, c.b * Math.sin(t)))); }
    const U = c.knots, p = c.degree;
    return splineAt(c, U[p] + (U[c.cps.length] - U[p]) * s).C;
  });
}
/**
 * A sweep carries the profile rigidly along the path, so a point q of its side faces belongs to some parameter t where
 * (q − C(t))·T(t) and |q − C(t)| are those of a profile point at the path's start, whatever way the frame turns about the
 * tangent. → the largest distance (mm) by which any of `points` misses that, over the best t for each: 0 for a true sweep, to
 * rounding. A lower bound on how far the surface is from the right one: a frame turned wrongly ABOUT the tangent is not seen.
 */
export function sweepMiss(points, profile, path) {
  const s = path[0], p = s.degree, U = s.knots;
  const start = splineAt(s, U[p]);
  let d0 = Infinity, d1 = 0, h0 = Infinity, h1 = -Infinity;
  for (const c of profile) for (const q of along(c)) {
    const v = sub(q, start.C), d = Math.hypot(...v), h = dot(v, start.T);
    d0 = Math.min(d0, d); d1 = Math.max(d1, d); h0 = Math.min(h0, h); h1 = Math.max(h1, h);
  }
  const us = [];
  for (let i = p; i < s.cps.length; i++) if (U[i + 1] > U[i]) for (let j = 0; j < 12; j++) us.push(U[i] + (U[i + 1] - U[i]) * j / 12);
  us.push(U[s.cps.length]);
  const at = us.map((u) => splineAt(s, u));
  const miss = (q, { C, T }) => { const v = sub(q, C), d = Math.hypot(...v), h = dot(v, T); return Math.max(0, d0 - d, d - d1) + Math.max(0, h0 - h, h - h1); };
  let worst = 0;
  for (const q of points) {
    let best = Infinity;
    const f = at.map(({ C, T }) => dot(sub(q, C), T));
    for (let i = 0; i < at.length && best > 0; i++) {
      best = Math.min(best, miss(q, at[i]));
      if (i + 1 === at.length) break;
      // too far from this stretch of the path for any profile point of it to reach q
      if (dist(q, at[i].C) > d1 + 2 * dist(at[i].C, at[i + 1].C)) continue;
      // where the tangential offset passes a value the profile has, find the parameter
      for (const h of h1 - h0 > 1e-12 ? [h0, h1, (h0 + h1) / 2] : [h0]) {
        let a = us[i], b = us[i + 1], fa = f[i] - h;
        if (fa * (f[i + 1] - h) > 0) continue;
        for (let k = 0; k < 40; k++) { const m = (a + b) / 2, x = splineAt(s, m), fm = dot(sub(q, x.C), x.T) - h; if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
        best = Math.min(best, miss(q, splineAt(s, (a + b) / 2)));
      }
    }
    worst = Math.max(worst, best);
  }
  return worst;
}
