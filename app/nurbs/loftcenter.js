/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * loftcenter.js — cc-nurbs: a loft that follows a centerline between its sections. DOM-free. Our own construction.
 *
 *   loftCenter(sections, centerline, { start, end, degree, tol, maxSections }) → { surface, report }
 *     sections  curves, or (first or last only) a { point, tip, fullness } as in loftends.js
 *     start/end the end conditions of loftends.js, meaning what they mean there
 *
 *   1. Every section gets a station: where the centerline crosses its plane (flat section), else the point nearest its middle.
 *   2. Every section is written in the least-turning frame at its station (construct.js frames) and the outlines are blended
 *      there, as a plain loft would blend them, against arc length along the centerline.
 *   3. Copies of the blended outline are placed along the curve (at most 15 degrees of turn apart, then doubled until the
 *      surface is within tol of a copy placed halfway) and the surface is interpolated through them, in pieces that meet at the
 *      joints where the curve's curvature jumps (a line into an arc stays straight beside the line). Each piece leaves its ends
 *      with the derivative of the placed outline itself.
 *   report = { exact: false, deviation, sections, copies, reversed, params, tol, start, end } — deviation is measured on the
 *     finished surface (away from an end that was given its own condition), sections = drawn, copies = placed in between.
 */
import * as C from './curve.js';
import * as S from './surface.js';
import * as K from './construct.js';
import * as G from './continuity.js';
import * as M from './match.js';
import * as LE from './loftends.js';
import * as V from './vec.js';

const { fail } = C;
const DEG = 180 / Math.PI;
const CORNER = 0.5;       // degrees at a joint of the centerline
const TURN = 15;          // degrees of turn between two copies, at most
const AT_END = 0.001;     // mm: a point section has to be where the centerline ends
const BLEND = 0.3;        // of the interval next to an end with a condition: no copies there, the surface eases into the curve
const FD = 1e-5;          // step (in the loft parameter) of the one-sided derivative at the end of a piece

const isPoint = (x) => !!x && Array.isArray(x.point);
const samples = (c, n) => { const [a, b] = C.domain(c); return Array.from({ length: n + 1 }, (_, i) => C.point(c, a + (b - a) * i / n)); };
const mean = (pts) => V.mul(pts.reduce((s, p) => V.add(s, p), [0, 0, 0]), 1 / pts.length);
const closedCurve = (c, size) => { const e = C.endsOf(c); return V.dist(e.start, e.end) <= 1e-6 * size + 1e-9; };
const xyz = (p) => ({ x: +p[0].toFixed(3), y: +p[1].toFixed(3), z: +p[2].toFixed(3) });

/** Middle, size and (when it has one) plane of a section. */
function shape(c) {
  let pts = samples(c, 96);
  if (V.dist(pts[0], pts[pts.length - 1]) < 1e-9) pts = pts.slice(0, -1);
  const mid = mean(pts), r = Math.max(...pts.map((p) => V.dist(p, mid)));
  let n = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) n = V.add(n, V.cross(V.sub(pts[i], mid), V.sub(pts[(i + 1) % pts.length], mid)));
  let plane = null;
  if (V.len(n) > 1e-6 * r * r) {
    n = V.norm(n);
    if (Math.max(...pts.map((p) => Math.abs(V.dot(V.sub(p, mid), n)))) <= 1e-3 * r + 1e-9) plane = n;
  }
  return { mid, r, plane };
}

/** Arc length along the curve, both ways, from a table. */
function measure(cl) {
  const [a, b] = C.domain(cl), us = new Set([a, b]);
  for (const k of cl.knots) if (k > a && k < b) us.add(k);
  for (let i = 1; i < 256; i++) us.add(a + (b - a) * i / 256);
  const u = [...us].sort((x, y) => x - y), s = [0];
  for (let i = 1; i < u.length; i++) s.push(s[i - 1] + C.arcLength(cl, u[i - 1], u[i]));
  const find = (list, x) => { let lo = 0, hi = list.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (list[m] <= x) lo = m; else hi = m; } return lo; };
  const length = s[s.length - 1];
  return {
    length,
    at(x) { const i = find(u, x); return s[i] + (x > u[i] ? C.arcLength(cl, u[i], x) : 0); },
    param(len) {
      if (len <= 0) return a;
      if (len >= length) return b;
      const i = find(s, len);
      let lo = u[i], hi = u[i + 1], x = lo + (hi - lo) * (len - s[i]) / (s[i + 1] - s[i] || 1);
      for (let it = 0; it < 20; it++) {
        const f = s[i] + C.arcLength(cl, u[i], x) - len;
        if (Math.abs(f) <= 1e-12 * length) break;
        if (f > 0) hi = x; else lo = x;
        const sp = V.len(C.derivs(cl, x, 1)[1]);
        let next = sp > 1e-300 ? x - f / sp : (lo + hi) / 2;
        if (!(next > lo && next < hi)) next = (lo + hi) / 2;
        x = next;
      }
      return x;
    },
  };
}

/** Joints of the centerline: a corner is refused; where only the curvature jumps the surface is built in two pieces. */
function joints(cl, size) {
  const [a, b] = C.domain(cl), eps = (b - a) * 1e-9, breaks = [];
  for (const k of [...new Set(cl.knots)]) {
    if (!(k > a + eps && k < b - eps)) continue;
    const turn = V.angle(C.tangent(cl, k - eps), C.tangent(cl, k + eps)) * DEG;
    if (turn > CORNER) fail('nurbs.err.center_corner', { ...xyz(C.point(cl, k)), deg: +turn.toFixed(1) });
    if (V.dist(C.curvatureVector(cl, k - eps), C.curvatureVector(cl, k + eps)) * size > 1e-3) breaks.push(k);
  }
  return breaks;
}

/** Where on the centerline a section belongs. → curve parameter */
function station(cl, sh, n) {
  let u = null, best = Infinity;
  if (sh.plane) {
    const [a, b] = C.domain(cl), N = 1024, f = (x) => V.dot(V.sub(C.point(cl, x), sh.mid), sh.plane), zero = 1e-7 * sh.r + 1e-9;
    const take = (x) => { const d = V.dist(C.point(cl, x), sh.mid); if (d < best) { best = d; u = x; } };
    let x0 = a, f0 = f(a);
    if (Math.abs(f0) <= zero) take(a);
    for (let i = 1; i <= N; i++) {
      const x1 = i === N ? b : a + (b - a) * i / N, f1 = f(x1);
      if (Math.abs(f1) <= zero) take(x1);
      else if (Math.abs(f0) > zero && f0 * f1 < 0) {
        let lo = x0, hi = x1;
        for (let it = 0; it < 60; it++) { const m = (lo + hi) / 2; if (f(m) * f0 > 0) lo = m; else hi = m; }
        take((lo + hi) / 2);
      }
      x0 = x1; f0 = f1;
    }
  } else { const near = C.closestParam(cl, sh.mid); u = near.u; best = near.d; }
  if (u === null || best > 2 * sh.r + 1e-6) fail('nurbs.err.center_miss', { n });
  return u;
}

const toLocal = (c, f) => ({ deg: c.deg, knots: c.knots.slice(), w: c.w ? c.w.slice() : null, cvs: c.cvs.map((p) => { const d = V.sub(p, f.o); return [V.dot(d, f.r), V.dot(d, f.s), V.dot(d, f.t)]; }) });
const toWorld = (c, f) => ({ deg: c.deg, knots: c.knots.slice(), w: c.w ? c.w.slice() : null, cvs: c.cvs.map((p) => V.add(f.o, V.add(V.add(V.mul(f.r, p[0]), V.mul(f.s, p[1])), V.mul(f.t, p[2])))) });

/** Turn the local outline c (and, closed, move its start) so that it runs the same way as prev: no twist and no fold. */
function align(c, prev) {
  const sc = shape(c), size = Math.max(sc.r, 1e-9);
  const area = (q) => { const p = samples(q, 96), m = mean(p.slice(0, -1)); let z = 0; for (let i = 0; i + 1 < p.length; i++) z += (p[i][0] - m[0]) * (p[i + 1][1] - m[1]) - (p[i][1] - m[1]) * (p[i + 1][0] - m[0]); return z; };
  const e = C.endsOf(c), f = C.endsOf(prev);
  const rel = (p, m) => [p[0] - m[0], p[1] - m[1], 0];
  const pm = shape(prev).mid;
  if (!closedCurve(c, size) || !closedCurve(prev, size)) {
    const a = V.dist(rel(e.start, sc.mid), rel(f.start, pm)) + V.dist(rel(e.end, sc.mid), rel(f.end, pm));
    const b = V.dist(rel(e.end, sc.mid), rel(f.start, pm)) + V.dist(rel(e.start, sc.mid), rel(f.end, pm));
    return b < a - 1e-9 ? C.reverse(c) : c;
  }
  let out = area(c) * area(prev) < 0 ? C.reverse(c) : c;
  const want = rel(f.start, pm), have = rel(C.endsOf(out).start, sc.mid);
  if (V.len(want) < 1e-9 || V.len(have) < 1e-9 || V.angle(want, have) * DEG <= 45) return out;
  // the seams are far apart: start this outline at the point (a corner or joint, where it has them) that faces the other seam
  const [a, b] = C.domain(out), target = V.norm(want);
  const facing = (u) => V.angle(rel(C.point(out, u), sc.mid), target);
  const count = new Map();
  for (const k of out.knots) if (k > a && k < b) count.set(k, (count.get(k) || 0) + 1);
  const corners = [...count].filter(([k, m]) => m >= out.deg && V.angle(C.tangent(out, k - (b - a) * 1e-9), C.tangent(out, k + (b - a) * 1e-9)) * DEG > 5).map(([k]) => k);
  let at = null, best = Infinity;
  for (const u of corners.length ? corners : Array.from({ length: 719 }, (_, i) => a + (b - a) * (i + 1) / 720)) { const d = facing(u); if (d < best) { best = d; at = u; } }
  if (!corners.length) {   // settle on the exact point
    let step = (b - a) / 720;
    for (let it = 0; it < 40; it++) { step /= 2; for (const u of [at - step, at + step]) if (u > a && u < b && facing(u) < facing(at)) at = u; }
    for (const [k] of count) if (Math.abs(k - at) < (b - a) * 1e-6) at = k;
  }
  const [head, tail] = C.split(out, at);
  return C.join([tail, head], 1e-6 * size + 1e-9);
}

/** Pieces that meet end to end in v made one surface (the shared row once). */
function joinV(pieces) {
  if (pieces.length === 1) return pieces[0];
  let out = pieces[0];
  for (let k = 1; k < pieces.length; k++) {
    let b = pieces[k];
    const p = Math.max(out.degV, b.degV);
    if (out.degV < p) out = S.elevate(out, 'v', p - out.degV);
    if (b.degV < p) b = S.elevate(b, 'v', p - b.degV);
    const w = out.w || b.w, weights = (s) => s.w || s.cvs.map((row) => row.map(() => 1));
    out = {
      degU: out.degU, degV: p, knotsU: out.knotsU.slice(), knotsV: [...out.knotsV.slice(0, -1), ...b.knotsV.slice(p + 1)],
      cvs: out.cvs.map((row, i) => [...row, ...b.cvs[i].slice(1)]),
      w: w ? (() => { const x = weights(out), y = weights(b); return x.map((row, i) => [...row, ...y[i].slice(1)]); })() : null,
    };
  }
  return out;
}

/** Distance of p from the surface along the line u = const, started at v. */
function offV(surface, u, v, p) {
  let x = v, best = V.dist(S.point(surface, u, v), p);
  for (let it = 0; it < 8; it++) {
    const d = S.derivs(surface, u, x, 1), q = d[0][0], dv = d[0][1], l = V.dot(dv, dv);
    best = Math.min(best, V.dist(q, p));
    if (l < 1e-20) break;
    const next = Math.min(1, Math.max(0, x - V.dot(V.sub(q, p), dv) / l));
    if (Math.abs(next - x) < 1e-12) break;
    x = next;
  }
  return Math.min(best, V.dist(S.point(surface, u, x), p));
}

export function loftCenter(input, centerline, { start = null, end = null, degree = 3, tol = 0.01, maxSections = 256 } = {}) {
  if (!Array.isArray(input) || input.length < 2) fail('nurbs.err.sections', { min: 2 });
  const count = input.length, points = input.map(isPoint);
  if (points.slice(1, -1).some(Boolean)) fail('nurbs.err.loft_point_middle');
  if (points[0] && points[count - 1]) fail('nurbs.err.loft_point_both');
  if ((start && start.kind !== 'free' && points[0]) || (end && end.kind !== 'free' && points[count - 1])) fail('nurbs.err.loft_point_cond');
  let cl = C.reparam(centerline, 0, 1);
  for (const c of input) if (!isPoint(c) && c.cvs && C.sameCurve(c, cl) && C.sameCurve(cl, c)) fail('nurbs.err.center_is_section');
  let len = measure(cl);
  if (!(len.length > 1e-9) || closedCurve(cl, len.length)) fail('nurbs.err.center_closed');
  const shapes = input.map((c) => (isPoint(c) ? null : shape(c)));
  const size = Math.max(...shapes.map((s) => (s ? s.r : 0)));
  let breaks = joints(cl, size);

  // stations, as lengths along the curve; all running the same way
  let at = input.map((c, k) => {
    if (!isPoint(c)) return len.at(station(cl, shapes[k], k + 1));
    if (!(c.point.length === 3 && c.point.every(Number.isFinite))) fail('nurbs.err.loft_point_xyz');
    const ends = C.endsOf(cl), a = V.dist(c.point, ends.start), b = V.dist(c.point, ends.end);
    if (Math.min(a, b) > AT_END) fail('nurbs.err.center_point', { d: +Math.min(a, b).toFixed(3) });
    return a <= b ? 0 : len.length;
  });
  const down = at.every((s, k) => !k || s < at[k - 1] - 1e-6 * len.length);
  const up = at.every((s, k) => !k || s > at[k - 1] + 1e-6 * len.length);
  if (!up && !down) fail('nurbs.err.center_order');
  if (down) {
    at = at.map((s) => len.length - s);
    cl = C.reverse(cl);
    breaks = breaks.map((u) => 1 - u);
    len = measure(cl);
  }
  const s0 = at[0], span = at[count - 1] - s0;
  const vs = at.map((s) => (s - s0) / span); vs[0] = 0; vs[count - 1] = 1;
  const uAlong = (a) => len.param(s0 + a);
  const uOf = (v) => uAlong(v * span);

  // frames: one walk for everything a pass needs, so that copies and their derivatives agree
  const grid = Array.from({ length: 257 }, (_, i) => i / 256);
  const framesAt = (list, us = list.map(uOf)) => {
    const f = K.frames(cl, [...grid, ...us]);
    return f.slice(grid.length);
  };

  // the outlines in the frame at their stations, running the same way, blended there as a plain loft blends them
  const home = framesAt(vs);
  const local = [];
  for (let k = 0; k < count; k++) {
    if (points[k]) continue;
    let c = toLocal(C.reparam(input[k], 0, 1), home[k]);
    const prev = local.filter(Boolean).at(-1);
    if (prev) c = align(c, prev);
    local[k] = c;
  }
  const made = K.compatible(local.filter(Boolean));
  // blended "straightened out": the distance along the curve is added to the third coordinate, so a tip is rounded as it is on a
  // straight loft and the point is off the plane of the section beside it
  let j = 0;
  const outlines = input.map((c, k) => {
    const along = at[k] - s0;
    if (!points[k]) { const m = made[j++]; return { ...m, cvs: m.cvs.map((p) => [p[0], p[1], p[2] + along]) }; }
    const d = V.sub(c.point, home[k].o);
    return { point: [V.dot(d, home[k].r), V.dot(d, home[k].s), V.dot(d, home[k].t) + along], tip: c.tip, fullness: c.fullness };
  });
  const deg = Math.max(1, Math.min(degree, 15));
  const flow = LE.loftEnds(outlines, { degree: deg, params: vs });
  const vDir = S.edgeParams(flow.surface, 'v0').dir;
  const rounded = ['start', 'end'].some((side) => flow.report[side].kind === 'round');
  const iso = (v) => S.isoCurve(flow.surface, vDir, v);
  /** How far along the curve the outline at v stands: evenly, but following the outline where a rounded tip slows down. */
  const alongAt = (v) => {
    if (!rounded || vs.includes(v)) return v * span;
    const c = iso(v);
    return Math.min(span, Math.max(0, c.cvs.reduce((t, p) => t + p[2], 0) / c.cvs.length));
  };
  /** The copies at the parameters in list, placed on the curve. */
  const place = (list) => {
    const arcs = list.map(alongAt), fs = framesAt(list, arcs.map(uAlong));
    return { frames: fs, curves: list.map((v, i) => { const c = iso(v); return toWorld({ ...c, cvs: c.cvs.map((p) => [p[0], p[1], p[2] - arcs[i]]) }, fs[i]); }) };
  };
  const vOfArc = (a) => { if (!rounded) return a / span; let lo = 0, hi = 1; for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (alongAt(m) < a) lo = m; else hi = m; } return (lo + hi) / 2; };
  const breakV = breaks.map((u) => len.at(u) - s0).filter((a) => a > 1e-6 * span && a < span * (1 - 1e-6)).map(vOfArc).sort((a, b) => a - b);

  // the curve must not bend tighter than the outline reaches towards the inside of the bend
  {
    const list = [];
    for (let i = 0; i <= 96; i++) list.push(i / 96);
    list.push(...vs);
    const P = place(list);
    list.forEach((v, i) => {
      const kv = C.curvatureVector(cl, uAlong(alongAt(v))), k = V.len(kv);
      if (!(k > 1e-9)) return;
      const n = V.mul(kv, 1 / k), o = P.frames[i].o;
      for (const p of samples(P.curves[i], 48)) if (V.dot(V.sub(p, o), n) * k >= 1 - 1e-9) fail('nurbs.err.center_tight', { ...xyz(o), r: +(1 / k).toFixed(3) });
    });
  }

  // end conditions. Square to a section that already is square to the curve is what the copies do by themselves.
  const given = [start, end], spec = [null, null], told = [null, null], zone = [0, 0];
  for (const side of [0, 1]) {
    const x = given[side], k = side ? count - 1 : 0;
    if (!x || !x.kind || x.kind === 'free') continue;
    const strength = x.strength === undefined || x.strength === null ? 1 : Number(x.strength);
    if (x.kind === 'normal' && strength === 1 && shapes[k].plane) {
      const t = C.tangent(cl, uOf(vs[k]));
      if (Math.abs(V.dot(t, shapes[k].plane)) > Math.cos(0.5 / DEG)) { told[side] = { kind: 'normal', strength, dir: V.dot(shapes[k].plane, t) < 0 ? V.mul(shapes[k].plane, -1) : shapes[k].plane }; continue; }
    }
    if (!(strength === 0)) {
      spec[side] = x.kind === 'curvature' || x.kind === 'G3' ? { ...x, kind: 'tangent' } : x;
      zone[side] = BLEND * (side ? 1 - vs[count - 2] : vs[1]);
    }
  }
  const inZone = (v, wide = 1) => (spec[0] && v < wide * zone[0]) || (spec[1] && v > 1 - wide * zone[1]);

  // where the copies stand: the sections, the joints, never more than TURN degrees of turn apart, four steps between sections
  const pieceEnds = deg >= 3 ? breakV.slice() : [];
  const fixed = [...new Set([...vs, ...breakV])].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-9);
  let stops = [0];
  for (let i = 0; i + 1 < fixed.length; i++) {
    const a = fixed[i], b = fixed[i + 1];
    let turn = 0, prev = C.tangent(cl, uOf(a));
    for (let k = 1; k <= 64; k++) { const t = C.tangent(cl, uOf(a + (b - a) * k / 64)); turn += V.angle(prev, t) * DEG; prev = t; }
    const n = Math.max(1, Math.ceil(turn / TURN - 1e-6), Math.ceil(4 * (b - a) / Math.min(1, 1 / (count - 1))));
    for (let k = 1; k <= n; k++) stops.push(k === n ? b : a + (b - a) * k / n);
  }
  const keep = (v) => vs.includes(v) || pieceEnds.includes(v) || !inZone(v);
  stops = stops.filter(keep);

  const build = (list) => {
    const cuts = [0, ...pieceEnds, 1], want = list.slice(), ends = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], b = cuts[i + 1], h = Math.min(FD, (b - a) / 10);
      ends.push({ a, b, h, at: want.length });
      want.push(a + h, a + 2 * h, b - h, b - 2 * h);
    }
    const copies = place(want).curves;
    const measured = {};
    const pieces = ends.map(({ a, b, h, at: n }, i) => {
      const mine = [];
      list.forEach((v, k) => { if (v >= a - 1e-12 && v <= b + 1e-12) mine.push(k); });
      const H = (k) => C.hcvs(copies[k]), first = H(mine[0]), last = H(mine[mine.length - 1]), span1 = b - a;
      const rows = (c0, c1, c2, sign) => c0.map((q, k) => q.map((x, d) => sign * span1 * (-3 * x + 4 * c1[k][d] - c2[k][d]) / (2 * h)));
      const params = mine.map((k) => (list[k] - a) / span1); params[0] = 0; params[params.length - 1] = 1;
      const secs = mine.map((k) => copies[k]);
      const sa = i === 0 ? spec[0] : null, sb = i === ends.length - 1 ? spec[1] : null;
      const d0 = deg >= 3 && !sa ? rows(first, H(n), H(n + 1), 1) : null, d1 = deg >= 3 && !sb ? rows(last, H(n + 2), H(n + 3), -1) : null;
      let r;
      if (sa || sb) r = LE.loftEnds(secs, { degree: deg, params, start: sa, end: sb, d0, d1 });
      else r = K.loft(secs, { degree: deg, params, d0, d1 });
      if (sa) measured.start = r.report.start;
      if (sb) measured.end = r.report.end;
      return S.reparam(r.surface, [0, 1], [a, b]);
    });
    let surface = joinV(pieces);
    for (const side of [0, 1]) {
      const x = given[side];
      if (spec[side] && x.kind === 'curvature') surface = M.matchSurface(surface, side ? 'v1' : 'v0', x.surface, x.edge, { continuity: 'G2' }).surface;
      // MW.1713: the rows that change stay between this end and the nearest section
      if (spec[side] && x.kind === 'G3') surface = M.matchSurface(surface, side ? 'v1' : 'v0', x.surface, x.edge, { continuity: 'G3', keep: side ? 1 - vs[count - 2] : vs[1] }).surface;
    }
    let deviation = 0;
    const mids = [];
    for (let i = 0; i + 1 < list.length; i++) {
      const v = (list[i] + list[i + 1]) / 2;
      if (!inZone(list[i], 2) && !inZone(list[i + 1], 2)) mids.push(v);
    }
    const halfway = place(mids).curves;
    mids.forEach((v, i) => {
      const sec = halfway[i], [a, b] = C.domain(sec), [ua, ub] = S.domainU(surface);
      for (let k = 0; k <= 16; k++) deviation = Math.max(deviation, offV(surface, ua + (ub - ua) * k / 16, v, C.point(sec, a + (b - a) * k / 16)));
    });
    return { surface, deviation, measured };
  };

  let out;
  for (;;) {
    out = build(stops);
    if (out.deviation <= tol || stops.length >= maxSections) break;
    const more = [];
    for (let i = 0; i + 1 < stops.length; i++) {
      more.push(stops[i]);
      const v = (stops[i] + stops[i + 1]) / 2;
      if (keep(v) && more.length + (stops.length - i - 1) < maxSections) more.push(v);
    }
    more.push(1);
    if (more.length === stops.length) break;
    stops = more;
  }

  const surface = S.cleanSurface(out.surface);
  const report = { exact: false, deviation: out.deviation, sections: count, copies: stops.filter((v) => !vs.includes(v)).length, reversed: down, params: vs, tol, start: { kind: 'free' }, end: { kind: 'free' } };
  for (const side of [0, 1]) {
    const name = side ? 'end' : 'start', x = given[side], k = side ? count - 1 : 0;
    if (points[k] && flow.report[name].kind === 'round') {
      report[name] = { ...flow.report[name], axis: C.tangent(cl, uOf(vs[k])) };
      if (!side) report[name].axis = V.mul(report[name].axis, -1);
    } else if (told[side]) report[name] = told[side];
    else if (spec[side]) report[name] = { ...out.measured[name], kind: x.kind };
    if ((told[side] || spec[side]) && (x.kind === 'tangent' || x.kind === 'curvature' || x.kind === 'G3')) {
      const m = G.surfaceEdge(surface, side ? 'v1' : 'v0', x.surface, x.edge);
      Object.assign(report[name], { gap: m.gap, angle: m.angle, dk: m.dk.max, rel: m.rel, measured: x.kind === 'G3' ? m.level : m.cls, dk3: m.dk3.max, rel3: m.rel3, level: m.level });
    }
  }
  return { surface, report };
}
