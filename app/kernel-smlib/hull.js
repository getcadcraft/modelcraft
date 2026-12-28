/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * hull.js — cc-kernel-smlib: convex hulls and the Minkowski sum of convex flat-faced solids. This file works out WHICH faces
 * bound the hull (flat polygons; ruled developable patches between two circles); the kernel makes the faces and sews the solid
 * (feature 'surfaceSolid'), and index.js checks what came back against the definition before it is handed out.
 *
 *   hullOfPoints(points)            → { faces: [[p, …]] }   the corners of each flat face, in order, outward by the right hand
 *   minkowskiPoints(V, W)           → the vertex sums whose hull is the Minkowski sum of two convex polytopes
 *   hullOfCircles(c1, c2, n?)       → { faces: [face], support(n), samples }   faces as surface.js takes them
 *        circle: { c, x, y, r } (x ⟂ y unit; the circle's plane). The hull of two circles in general position is bounded by
 *        the developable surface their common tangent planes envelope and, where one circle's plane has the other circle on
 *        one side, by that circle's disk. A ruling joins the two points where one plane touches both circles. Each developable
 *        patch is written as a ruled B-spline through `n` + 1 of its rulings (cubic along the circles, straight across), so it
 *        is the developable surface to within the cubic's fit of a circular arc (about 1e-9 of the radius at the default n).
 *   Refused (returns null) for circles in one plane, touching the other's plane, or too close to those for the tracing.
 */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => mul(a, 1 / len(a));

// ------------------------------------------------------------------------------------------------ points

/** The most points a hull is worked out for (every plane through three of them is tried). */
export const HULL_POINTS = 400;

/** The convex hull of points, as its flat faces: [[corner, …]] counter-clockwise seen from outside; null when they span no volume. */
export function hullOfPoints(input) {
  // one of each point
  const size = Math.max(...input.map((p) => len(sub(p, input[0])))) || 0;
  if (!(size > 0) || input.length > HULL_POINTS) return null;
  const eps = 1e-9 * size, P = [];
  for (const p of input) if (!P.some((q) => len(sub(p, q)) <= eps)) P.push(p);
  const n = P.length, planes = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    let m = cross(sub(P[j], P[i]), sub(P[k], P[i]));
    const l = len(m);
    if (l <= 1e-12 * size * size) continue;
    m = mul(m, 1 / l);
    let above = false, below = false;
    for (let q = 0; q < n && !(above && below); q++) { const d = dot(sub(P[q], P[i]), m); if (d > eps) above = true; else if (d < -eps) below = true; }
    if (above && below) continue;
    if (!above && !below) return null;                      // all in one plane
    if (above) m = mul(m, -1);                              // outward: every point is behind the plane
    const d = dot(m, P[i]);
    if (!planes.some((pl) => dot(pl.n, m) > 1 - 1e-12 && Math.abs(pl.d - d) <= eps)) planes.push({ n: m, d });
  }
  if (planes.length < 4) return null;
  const faces = [];
  for (const pl of planes) {
    const on = P.filter((p) => Math.abs(dot(pl.n, p) - pl.d) <= eps);
    const x = unit(cross(Math.abs(pl.n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], pl.n)), y = cross(pl.n, x);
    const c = mul(on.reduce(add, [0, 0, 0]), 1 / on.length);
    const at = on.map((p) => ({ p, a: Math.atan2(dot(sub(p, c), y), dot(sub(p, c), x)) })).sort((a, b) => a.a - b.a).map((o) => o.p);
    // the corners only: a point on the straight between its neighbours is no corner
    const corners = at.filter((p, i) => { const a = at[(i + at.length - 1) % at.length], b = at[(i + 1) % at.length]; return dot(cross(sub(p, a), sub(b, p)), pl.n) > 1e-12 * size * size; });
    if (corners.length < 3) return null;
    faces.push(corners);
  }
  return { faces, size };
}

/** Every sum of a vertex of one convex polytope and a vertex of the other: their hull is the Minkowski sum. */
export const minkowskiPoints = (V, W) => V.flatMap((v) => W.map((w) => add(v, w)));

// ------------------------------------------------------------------------------------------------ two circles

const TAU = 2 * Math.PI;
/** Cubic B-spline through the points at the parameters k / n (averaged knots, The NURBS Book 9.2.1): { knots, cps }. */
function interpolate(points) {
  const n = points.length - 1, p = 3, u = points.map((_, k) => k / n);
  const knots = [0, 0, 0, 0];
  for (let j = 1; j <= n - p; j++) knots.push((u[j] + u[j + 1] + u[j + 2]) / 3);
  knots.push(1, 1, 1, 1);
  const basis = (span, t) => {
    const N = [1, 0, 0, 0], left = [0, 0, 0, 0], right = [0, 0, 0, 0];
    for (let j = 1; j <= p; j++) {
      left[j] = t - knots[span + 1 - j]; right[j] = knots[span + j] - t;
      let saved = 0;
      for (let r = 0; r < j; r++) { const tmp = N[r] / (right[r + 1] + left[j - r]); N[r] = saved + right[r + 1] * tmp; saved = left[j - r] * tmp; }
      N[j] = saved;
    }
    return N;
  };
  const A = points.map(() => new Float64Array(n + 1)), B = points.map((q) => q.slice());
  for (let k = 0; k <= n; k++) {
    let span = p;
    if (u[k] >= 1) span = n; else while (span < n && knots[span + 1] <= u[k]) span++;
    const N = basis(span, u[k]);
    for (let j = 0; j <= p; j++) A[k][span - p + j] = N[j];
  }
  // Gauss with partial pivoting (the matrix is banded and well conditioned)
  for (let c = 0; c <= n; c++) {
    let piv = c;
    for (let r = c + 1; r <= Math.min(n, c + 4); r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (piv !== c) { [A[c], A[piv]] = [A[piv], A[c]]; [B[c], B[piv]] = [B[piv], B[c]]; }
    for (let r = c + 1; r <= Math.min(n, c + 4); r++) {
      const f = A[r][c] / A[c][c];
      if (!f) continue;
      for (let k = c; k <= Math.min(n, c + 4); k++) A[r][k] -= f * A[c][k];
      for (let k = 0; k < 3; k++) B[r][k] -= f * B[c][k];
    }
  }
  for (let c = n; c >= 0; c--) {
    for (let k = c + 1; k <= Math.min(n, c + 4); k++) for (let d = 0; d < 3; d++) B[c][d] -= A[c][k] * B[k][d];
    for (let d = 0; d < 3; d++) B[c][d] /= A[c][c];
  }
  return { knots, cps: B };
}

/**
 * The faces of the convex hull of two circles. Worked from the first circle: a plane touching it at p₁(s) from outside has the
 * normal n(α) = cos α · e(s) + sin α · a₁ (e the outward radius there, a₁ the circle's axis, −90° < α < 90°), and it touches the
 * second circle too where F(s, α) = n · (c₂ − p₁(s)) + r₂ √(1 − (n · a₂)²) = 0 (the second circle's support along n). Each root
 * is one ruling, from p₁(s) to the second circle's own support point along n.
 */
export function hullOfCircles(c1, c2, N = 96) {
  const A = { ...c1, a: unit(cross(c1.x, c1.y)) }, B = { ...c2, a: unit(cross(c2.x, c2.y)) };
  const size = len(sub(A.c, B.c)) + A.r + B.r;
  const sinG = len(cross(A.a, B.a));
  if (sinG < 1e-6) {
    // parallel planes: coplanar circles have no hull with volume
    if (Math.abs(dot(A.a, sub(B.c, A.c))) < 1e-9 * size) return null;
  }
  const support = (C, n) => { const k = dot(n, C.a), w = Math.sqrt(Math.max(0, 1 - k * k)); return dot(n, C.c) + C.r * w; };
  const supportPoint = (C, n) => { const q = sub(n, mul(C.a, dot(n, C.a))), l = len(q); return l < 1e-9 ? null : add(C.c, mul(q, C.r / l)); };
  const p1 = (s) => add(A.c, add(mul(A.x, A.r * Math.cos(s)), mul(A.y, A.r * Math.sin(s))));
  const e1 = (s) => add(mul(A.x, Math.cos(s)), mul(A.y, Math.sin(s)));
  const normal = (s, al) => add(mul(e1(s), Math.cos(al)), mul(A.a, Math.sin(al)));
  const F = (s, al) => { const n = normal(s, al); return support(B, n) - dot(n, p1(s)); };
  // F at α = ±90° does not depend on s: how far the second circle reaches above (below) the first one's plane
  const up = F(0, Math.PI / 2), down = F(0, -Math.PI / 2), tiny = 1e-7 * size;
  if (Math.abs(up) < tiny || Math.abs(down) < tiny) return null;         // the second circle touches the first one's plane
  const upB = support(A, B.a) - dot(B.a, B.c), downB = support(A, mul(B.a, -1)) + dot(B.a, B.c);
  if (Math.abs(upB) < tiny || Math.abs(downB) < tiny) return null;
  const H = Math.PI / 2 - 1e-9;
  /** The root of F(s, ·) between two angles where it has opposite signs. */
  const rootBetween = (s, lo, hi) => {
    const flo = F(s, lo);
    for (let it = 0; it < 90; it++) { const m = (lo + hi) / 2; if ((F(s, m) < 0) === (flo < 0)) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
  /** The least value of F(s, ·) (the roots come and go in pairs where it passes nought). */
  const least = (s) => {
    let best = 0, fb = Infinity;
    const K = 180;
    for (let i = 0; i <= K; i++) { const a = -H + 2 * H * i / K, f = F(s, a); if (f < fb) { fb = f; best = a; } }
    let lo = best - 2 * H / K, hi = best + 2 * H / K;
    const g = (Math.sqrt(5) - 1) / 2;
    for (let it = 0; it < 90; it++) { const a = hi - g * (hi - lo), b = lo + g * (hi - lo); if (F(s, a) < F(s, b)) hi = b; else lo = a; }
    const a = Math.max(-H, Math.min(H, (lo + hi) / 2));
    return { a, f: F(s, a) };
  };
  const ruling = (s, al) => { const q = supportPoint(B, normal(s, al)); return q ? { s, al, a: p1(s), b: q, t: Math.atan2(dot(sub(q, B.c), B.y), dot(sub(q, B.c), B.x)) } : null; };

  // the branches: s-intervals over which one root runs continuously, each end either a fold (two roots meeting) or the whole turn
  const branches = [];
  const whole = (up < 0) !== (down < 0);
  if (whole) {
    // the second circle is on one side of the first one's plane: one root for every s, a closed band
    branches.push({ s0: 0, s1: TAU, pick: (s) => rootBetween(s, -H, H), closed: true });
  } else {
    // roots in pairs over some arcs of the first circle: find the arcs, then the lower and the upper root on each
    const M = 720, has = [];
    for (let i = 0; i < M; i++) has.push(least(TAU * i / M).f < 0);
    if (has.every((x) => x) || !has.some((x) => x)) return null;   // every plane or none: not the general position
    const edge = (i, j) => {             // between sample i (roots) and j (none): where the least value is nought
      let lo = TAU * i / M, hi = TAU * j / M;
      for (let it = 0; it < 70; it++) { const m = (lo + hi) / 2; if (least(m).f < 0) lo = m; else hi = m; }
      return (lo + hi) / 2;
    };
    for (let i = 0; i < M; i++) {
      if (!has[i] || has[(i + M - 1) % M]) continue;
      let j = i; while (has[(j + 1) % M]) j++;
      const s0 = edge(i, i - 1), s1 = edge(j, j + 1);
      // F is above nought at both ends and dips below between its two roots: one root on each side of its least value
      for (const k of [0, 1]) branches.push({ s0, s1, pick: (s) => { const m = least(s); return m.f >= 0 ? m.a : k ? rootBetween(s, m.a, H) : rootBetween(s, -H, m.a); }, fold0: true, fold1: true });
    }
  }
  // each branch cut where the ruling's end on the second circle turns back, then each piece sampled and written as a ruled patch
  const faces = [], samples = [];
  const patch = (br, sa, sb, foldA, foldB) => {
    // a parameter in which both ends of the rulings move smoothly: s runs as its square from an end where the roots fold
    const sOf = (w) => (foldA && foldB ? sa + (sb - sa) * (1 - Math.cos(Math.PI * w)) / 2 : foldA ? sa + (sb - sa) * w * w : foldB ? sb - (sb - sa) * (1 - w) * (1 - w) : sa + (sb - sa) * w);
    const rail1 = [], rail2 = [];
    for (let k = 0; k <= N; k++) {
      const s = sOf(k / N), al = br.pick(s);
      const r = al === null ? null : ruling(s, al);
      if (!r) return false;
      rail1.push(r.a); rail2.push(r.b);
    }
    const c1s = interpolate(rail1), c2s = interpolate(rail2);
    faces.push({ kind: 'bspline', degU: 3, degV: 1, knotsU: c1s.knots, knotsV: [0, 0, 1, 1], cps: c1s.cps.map((p, i) => [p, c2s.cps[i]]) });
    for (let k = 0; k <= N; k += 4) samples.push(rail1[k], rail2[k]);
    return true;
  };
  for (const br of branches) {
    const M = 360, ts = [];
    const span = br.s1 - br.s0;
    for (let i = 0; i <= M; i++) {
      // inside the interval (at a fold itself the two roots are one)
      const s = br.s0 + span * (br.fold0 || br.fold1 ? (i + 0.5) / (M + 1) : i / M), al = br.pick(s), r = al === null ? null : ruling(s, al);
      if (!r) return null;
      ts.push({ s, t: r.t });
    }
    for (let i = 1; i < ts.length; i++) { let d = ts[i].t - ts[i - 1].t; d -= TAU * Math.round(d / TAU); ts[i].t = ts[i - 1].t + d; }
    const tAt = (s) => { const al = br.pick(s), r = ruling(s, al); const near = ts.reduce((b, x) => (Math.abs(x.s - s) < Math.abs(b.s - s) ? x : b)); let t = r.t; t += TAU * Math.round((near.t - t) / TAU); return t; };
    const cuts = [];
    for (let i = 1; i + 1 < ts.length; i++) {
      const d0 = ts[i].t - ts[i - 1].t, d1 = ts[i + 1].t - ts[i].t;
      if ((d0 > 0) === (d1 > 0)) continue;
      // the turning point of t between the two neighbours (golden section on ±t)
      const sign = d0 > 0 ? -1 : 1, g = (Math.sqrt(5) - 1) / 2;
      let lo = ts[i - 1].s, hi = ts[i + 1].s;
      for (let it = 0; it < 80; it++) { const a = hi - g * (hi - lo), b = lo + g * (hi - lo); if (sign * tAt(a) < sign * tAt(b)) hi = b; else lo = a; }
      cuts.push((lo + hi) / 2);
    }
    let stops = [br.s0, ...cuts, br.s1];
    // a closed band with no turning point is still cut (a face does not close on itself), in three
    if (br.closed && stops.length < 4) stops = [0, TAU / 3, 2 * TAU / 3, TAU];
    for (let i = 0; i + 1 < stops.length; i++) if (!patch(br, stops[i], stops[i + 1], i === 0 && !!br.fold0, i + 2 === stops.length && !!br.fold1)) return null;
  }
  // a circle whose plane has the other circle on one side: its disk is a face
  const disk = (C) => ({ kind: 'planar', loops: [[{ kind: 'circle', c: C.c, x: C.x, y: C.y, r: C.r }]] });
  if (whole) faces.push(disk(A));
  if ((upB < 0) !== (downB < 0)) faces.push(disk(B));
  for (const C of [A, B]) for (let i = 0; i < 48; i++) { const s = TAU * i / 48; samples.push(add(C.c, add(mul(C.x, C.r * Math.cos(s)), mul(C.y, C.r * Math.sin(s))))); }
  return { faces, size, samples, support: (n) => Math.max(support(A, n), support(B, n)) };
}
