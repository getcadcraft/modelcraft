/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * loftends.js — cc-nurbs (0.14 MW.408): how a loft leaves its first and last section. DOM-free. Our own construction: the end
 * derivatives of the skinning interpolation (fit.js interpolateMany takes one derivative row per control point of the
 * made-compatible sections) are chosen from the condition; the neighbour's frame comes from match.js targetFrame.
 *
 *   loftEnds(sections, { start, end, degree, params, kind }) → { surface, report }
 *     start / end = null | { kind: 'free' | 'normal' | 'direction' | 'tangent' | 'curvature', dir, surface, edge, strength = 1 }
 *       free       no condition: the result is exactly loft(sections)
 *       normal     square to the section: along the normal of the section's best-fit plane, towards the other sections
 *                  (refused when the section is not flat: nurbs.err.loft_end_flat)
 *       direction  along the vector dir
 *       tangent    the surface's cross-boundary direction at the edge `surface.edge`, away from that surface (the section must lie
 *                  on that edge: nurbs.err.loft_end_edge)
 *       curvature  tangent, then match.js matchSurface G2 on that end edge
 *       G3         tangent, then matchSurface G3 (MW.1713): the curvature also changes at the neighbour's rate. Never refused: the
 *                  report's `level` says what was reached and dk3 by how much the rates differ
 *       field      the caller says the direction at every point: at(point, sectionTangent) → unit vector (taken in the sense given,
 *                  towards increasing loft parameter), and `speed` (a length per unit of loft parameter) replaces strength × chord,
 *                  so that skins built side by side from parts of one section leave with the same derivative where they meet.
 *                  MW.1662: `bend`(point, sectionTangent, d1) → the second derivative with respect to the loft parameter there, so the
 *                  surface also takes up a curvature (degree 3 or more).
 *     strength   speed of the surface leaving the section = strength × chord to the next section ÷ parameter span (a straight
 *                line to the next section has strength 1); 0 means free
 *   report.start / report.end = { kind, strength, dir?, gap?, angle?, dk?, rel? } — gap, angle (degrees) and curvature difference
 *     are measured on the finished surface by continuity.js across the edge, never just asked for.
 *
 *   MW.1633, a loft that ends in a point: the first or the last section (never both) may be { point: [x, y, z], tip, fullness }.
 *     It is built with the neighbour section's degree, knots and weights and every control point on the point, so arcs stay exact.
 *     tip 'sharp' (default) leaves the end free. tip 'rounded' gives the end derivative rows lying in one plane through the point (normal:
 *     from the neighbour's middle to the point), each towards its own control point of the neighbour, times fullness (default 1) and the
 *     weight: the surface is smooth at the top. report.start / report.end = { kind: 'round', fullness, axis }.
 *
 * The derivative is with respect to the loft parameter, so Strength means the same for every loft.
 */
import * as B from './basis.js';
import * as C from './curve.js';
import * as S from './surface.js';
import * as K from './construct.js';
import * as G from './continuity.js';
import * as M from './match.js';
import * as V from './vec.js';

const { fail } = C;
const KINDS = ['free', 'normal', 'direction', 'tangent', 'curvature', 'G3', 'field'];
const MEETS = ['tangent', 'curvature', 'G3'];   // the conditions that meet a surface edge
const EDGE_TOL = G.TOL.g0;

function plain(spec) {
  if (!spec) return null;
  const kind = spec.kind || 'free';
  if (!KINDS.includes(kind)) fail('nurbs.err.loft_end_kind');
  const strength = spec.strength === undefined || spec.strength === null ? 1 : Number(spec.strength);
  if (!Number.isFinite(strength) || strength < 0) fail('nurbs.err.loft_end_strength');
  if (kind === 'free' || strength === 0) return null;
  if (kind === 'direction' && !(Array.isArray(spec.dir) && spec.dir.length === 3 && spec.dir.every(Number.isFinite) && V.len(spec.dir) > 1e-12)) fail('nurbs.err.loft_end_dir');
  if (MEETS.includes(kind) && !(spec.surface && S.EDGES.includes(spec.edge))) fail('nurbs.err.loft_end_need');
  if (kind === 'field' && !(typeof spec.at === 'function' && spec.speed > 0)) fail('nurbs.err.loft_end_need');
  if (spec.bend && !(kind === 'field' && typeof spec.bend === 'function')) fail('nurbs.err.loft_end_need');
  return { kind, strength, dir: spec.dir, surface: spec.surface, edge: spec.edge, at: spec.at, speed: spec.speed, bend: spec.bend };
}

const samples = (c, n) => { const [a, b] = C.domain(c); return Array.from({ length: n + 1 }, (_, i) => C.point(c, a + (b - a) * i / n)); };
const centroid = (pts) => V.mul(pts.reduce((s, p) => V.add(s, p), [0, 0, 0]), 1 / pts.length);

/** Unit normal of the best-fit plane of a closed or open run of points (area-weighted, Newell) and how far the points lie off it. */
function planeOf(pts) {
  const c = centroid(pts);
  let n = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) n = V.add(n, V.cross(V.sub(pts[i], c), V.sub(pts[(i + 1) % pts.length], c)));
  const r = Math.max(...pts.map((p) => V.dist(p, c)));
  if (!(V.len(n) > 1e-12 * Math.max(r * r, 1e-300)) || !(r > 0)) fail('nurbs.err.loft_end_flat');
  n = V.norm(n);
  const dev = Math.max(...pts.map((p) => Math.abs(V.dot(V.sub(p, c), n))));
  return { n, c, dev, r };
}

function endRows(side, spec, { cs, H, t }) {
  const last = cs.length - 1, k = side === 'start' ? 0 : last, o = side === 'start' ? 1 : last - 1;
  const c = cs[k], cvs = H[k], w = cvs.map((q) => q[3]);
  const cK = centroid(cvs.map((q) => q.slice(0, 3).map((x) => x / q[3]))), cO = centroid(H[o].map((q) => q.slice(0, 3).map((x) => x / q[3])));
  const along = side === 'start' ? V.sub(cO, cK) : V.sub(cK, cO);
  const mag = spec.strength * V.dist(cK, cO) / Math.abs(t[k] - t[o]);
  const sec = samples(c, 64);
  let rows, info = {}, second = null;
  if (spec.kind === 'normal') {
    const P = planeOf(sec);
    if (P.dev > 1e-3 * P.r + 1e-9) fail('nurbs.err.loft_end_flat');
    const n = V.dot(P.n, along) < 0 ? V.mul(P.n, -1) : P.n;
    rows = w.map((wi) => V.mul(n, mag * wi)); info = { dir: n };
  } else if (spec.kind === 'direction') {
    const d = V.norm(spec.dir);
    rows = w.map((wi) => V.mul(d, mag * wi)); info = { dir: d };
  } else {
    // tangent | curvature: the section must lie on the neighbour's edge; the wanted derivative follows the edge's cross direction
    // field: the caller gives the direction at every point of the section
    const field = spec.kind === 'field', tc = field ? null : S.edgeCurve(spec.surface, spec.edge);
    if (tc) for (const p of samples(c, 32)) if (V.dist(C.closestParam(tc, p).point, p) > EDGE_TOL) fail('nurbs.err.loft_end_edge');
    const n = cvs.length, U = c.knots, p = c.deg, gre = B.greville(U, p, n);
    const A = gre.map((g) => {
      const span = B.findSpan(n - 1, p, g, U), N = B.basisFuns(span, g, p, U), row = new Array(n).fill(0);
      N.forEach((v, j) => { row[span - p + j] = v; });
      return row;
    });
    const sign = side === 'start' ? 1 : -1;   // at the end the surface runs towards the neighbour
    const want = gre.map((g, j) => {
      const pt = C.point(c, g);
      const wg = A[j].reduce((s, v, i) => s + v * w[i], 0);   // rational sections: the homogeneous derivative carries the weight
      if (field) return V.mul(spec.at(pt, C.tangent(c, g)), spec.speed * wg);
      return V.mul(M.targetFrame(spec.surface, spec.edge, tc, pt).d, sign * mag * wg);
    });
    rows = V.solve(A, want);
    if (!rows) fail('nurbs.err.fit_singular');
    // MW.1662: the second derivative across the end as well (curvature): the caller gives it from the first derivative there
    if (field && spec.bend) {
      second = V.solve(A, gre.map((g, j) => {
        const pt = C.point(c, g), tan = C.tangent(c, g), wg = A[j].reduce((s, v, i) => s + v * w[i], 0);
        return V.mul(spec.bend(pt, tan, V.mul(spec.at(pt, tan), spec.speed)), wg);
      }));
      if (!second) fail('nurbs.err.fit_singular');
    }
  }
  return { rows, info, second };
}

const isPoint = (x) => !!x && Array.isArray(x.point);

/** MW.1633: the rows of a rounded tip at `side`: in the plane square to the axis, towards each control point of the neighbour section. */
function roundRows(side, fullness, middle, { H, t }) {
  const last = H.length - 1, k = side === 'start' ? 0 : last, o = side === 'start' ? 1 : last - 1;
  const T = H[k][0].slice(0, 3).map((x) => x / H[k][0][3]);
  const P = H[o].map((q) => q.slice(0, 3).map((x) => x / q[3]));
  const axis = V.norm(V.sub(T, middle));
  const speed = 2 * fullness * (side === 'start' ? 1 : -1) / Math.abs(t[k] - t[o]);
  const rows = P.map((p, i) => { const d = V.sub(p, T); return V.mul(V.sub(d, V.mul(axis, V.dot(d, axis))), speed * H[k][i][3]); });
  return { rows, info: { axis } };
}
/** MW.1633: turn point sections at the ends into curve sections collapsed on the point. → { sections, tips: { start, end }, middle: {…} } */
function pointSections(sections) {
  const n = sections.length, at = sections.map(isPoint), tips = {}, middle = {};
  if (!at.some(Boolean)) return { sections, tips, middle };
  if (at.slice(1, n - 1).some(Boolean)) fail('nurbs.err.loft_point_middle');
  if (at[0] && at[n - 1] && n > 1) fail('nurbs.err.loft_point_both');
  if (n < 2) fail('nurbs.err.loft_point_alone');
  const out = sections.slice();
  for (const [side, k, o] of [['start', 0, 1], ['end', n - 1, n - 2]]) {
    if (!at[k]) continue;
    const { point, tip = 'sharp', fullness = 1 } = sections[k], c = sections[o];
    if (!(point.length === 3 && point.every(Number.isFinite))) fail('nurbs.err.loft_point_xyz');
    if (tip !== 'sharp' && tip !== 'rounded') fail('nurbs.err.loft_point_tip');
    const f = fullness === null || fullness === '' ? 1 : Number(fullness);
    if (!(f > 0 && f <= 100)) fail('nurbs.err.loft_point_fullness');
    let pts = samples(c, 64);
    if (V.dist(pts[0], pts[pts.length - 1]) < 1e-9) pts = pts.slice(0, -1);
    const mid = centroid(pts), r = Math.max(...pts.map((p) => V.dist(p, mid)));
    let plane = null;
    try { plane = planeOf(pts); } catch { plane = null; }   // a straight section has no plane of its own
    if (plane && plane.dev <= 1e-6 * plane.r + 1e-9 && Math.abs(V.dot(V.sub(point, plane.c), plane.n)) <= 1e-6 * r + 1e-9) fail('nurbs.err.loft_point_flat');
    if (!plane) {   // a straight section: the point must be off its line
      const a = pts[0], d = V.norm(V.sub(pts[pts.length - 1], a)), w = V.sub(point, a);
      if (V.len(V.sub(w, V.mul(d, V.dot(w, d)))) <= 1e-6 * r + 1e-9) fail('nurbs.err.loft_point_flat');
    }
    out[k] = { deg: c.deg, knots: c.knots.slice(), w: c.w ? c.w.slice() : null, cvs: c.cvs.map(() => point.slice()) };
    if (tip === 'rounded') { if (!(V.dist(point, mid) > 1e-6 * r + 1e-9)) fail('nurbs.err.loft_point_flat'); tips[side] = f; middle[side] = mid; }
  }
  return { sections: out, tips, middle };
}

export function loftEnds(input, { start = null, end = null, degree = 3, params = null, kind = 'chord', d0 = null, d1 = null, inner = null } = {}) {
  const PS = pointSections(input), sections = PS.sections;
  const sa = plain(start), sb = plain(end);
  if ((sa && isPoint(input[0])) || (sb && isPoint(input[input.length - 1]))) fail('nurbs.err.loft_point_cond');
  const opts = { degree, params, kind };
  if (inner) opts.inner = inner;   // MW.1775: derivative rows at inner sections (construct.js)
  if (d0) opts.d0 = d0;   // derivative rows the caller already knows (loftcenter.js), for an end given no condition
  if (d1) opts.d1 = d1;
  const info = { start: null, end: null };
  const curved = { start: null, end: null };   // second derivative rows (field with bend), made with the first ones
  if (sa) opts.d0 = (ctx) => { const r = endRows('start', sa, ctx); info.start = r.info; curved.start = r.second; return r.rows; };
  if (sb) opts.d1 = (ctx) => { const r = endRows('end', sb, ctx); info.end = r.info; curved.end = r.second; return r.rows; };
  if (sa && sa.bend) opts.dd0 = () => curved.start;
  if (sb && sb.bend) opts.dd1 = () => curved.end;
  for (const [side, key] of [['start', 'd0'], ['end', 'd1']]) if (PS.tips[side]) opts[key] = (ctx) => {
    const x = roundRows(side, PS.tips[side], PS.middle[side], ctx); info[side] = x.info; return x.rows;
  };
  const r = K.loft(sections, opts);
  let surface = r.surface;
  const report = { ...r.report, start: { kind: 'free' }, end: { kind: 'free' } };
  for (const side of ['start', 'end']) if (PS.tips[side]) report[side] = { kind: 'round', fullness: PS.tips[side], ...info[side] };
  for (const [side, spec] of [['start', sa], ['end', sb]]) {
    if (!spec) continue;
    const name = side === 'start' ? 'v0' : 'v1';
    // MW.1713: a tangent end whose edge bends too much for the control points of the section is matched along the edge as well
    const short = spec.kind === 'tangent' && G.surfaceEdge(surface, name, spec.surface, spec.edge).angle > G.TOL.g1;
    if (spec.kind !== 'curvature' && spec.kind !== 'G3' && !short) continue;
    // MW.1713: the rows that change stay between this end and the nearest section (half way when there are two sections and both
    // ends are matched), so the loft still passes through its sections. G2 on two sections is left as it always was.
    const t = r.report.params, n = t.length, len = t[n - 1] - t[0];
    let keep = (side === 'start' ? t[1] - t[0] : t[n - 1] - t[n - 2]) / len;
    const other = side === 'start' ? sb : sa;
    if (n === 2 && other && (other.kind === 'curvature' || other.kind === 'G3')) keep = 0.5;
    if (spec.kind === 'curvature' && n === 2) keep = null;
    surface = M.matchSurface(surface, name, spec.surface, spec.edge, { continuity: spec.kind === 'G3' ? 'G3' : short ? 'G1' : 'G2', keep }).surface;
  }
  for (const [side, spec] of [['start', sa], ['end', sb]]) {
    if (!spec) continue;
    const name = side === 'start' ? 'v0' : 'v1', rep = { kind: spec.kind, strength: spec.strength, ...(info[side] || {}) };
    if (MEETS.includes(spec.kind)) {
      const m = G.surfaceEdge(surface, name, spec.surface, spec.edge);
      Object.assign(rep, { gap: m.gap, angle: m.angle, dk: m.dk.max, rel: m.rel, measured: spec.kind === 'G3' ? m.level : m.cls, dk3: m.dk3.max, rel3: m.rel3, level: m.level });
    }
    report[side] = rep;
  }
  return { surface, report };
}
