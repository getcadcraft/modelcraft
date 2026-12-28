/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * extendto.js — cc-nurbs (0.16, MW.1624): move one edge of a surface BACK by a distance, or take it UP TO a surface, a plane, a curve
 * or a body. DOM-free, written from the plain definitions.
 *
 * Everything works in a FRAME where the edge to move is u = 1 and both parameters run 0..1 (swap and reverse of the surface only, so
 * the front of the surface is kept when the frame is left again).
 *
 *   shorten(s, trim, edge, distance)                      → { surface, trim, report: { kind: 'shorter', taken } }
 *   lengthen(s, trim, edge, length)                       → { surface, trim, report }   natural extension, the trim stays where it was
 *   upTo(s, trim, edge, target, { tol })                  → { surface, trim, report }   the surface itself carried on or set back
 *   stripUpTo(s, edge, target, { angle, tol })            → { surface, trim, report }   a new strip from the edge to the target
 *
 * target = { surfaces: [{ surface, trim }] }  (one surface, a face, or all faces of a body)  |  { plane: { o, n } }  |  { curve }
 */
import * as C from './curve.js';
import * as S from './surface.js';
import * as V from './vec.js';
import * as X from './ssi.js';
import * as TR from './trim.js';
import * as F from './fit.js';
import * as B from './basis.js';
import * as K from './construct.js';
import * as PJ from './project.js';
import { cutAlong } from './mutual.js';
import { Refuse } from './analytic.js';

const { fail } = C;
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------------------------------------ the frame

/** s with `edge` as u = 1 over 0..1, and the maps of (u, v) there and back. */
function frame(s, edge) {
  S.edgeParams(s, edge);
  const dir = edge[0], flip = edge[1] === '0';
  const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s);
  let w = dir === 'v' ? S.swap(s) : s;
  if (flip) w = S.reverse(w, 'u');
  w = S.reparam(w);
  const into = (p) => {
    let a = (p[0] - ua) / (ub - ua), b = (p[1] - va) / (vb - va);
    if (dir === 'v') [a, b] = [b, a];
    return [flip ? 1 - a : a, b];
  };
  const out = (x) => { let r = flip ? S.reverse(x, 'u') : x; return dir === 'v' ? S.swap(r) : r; };
  const outUV = (p) => { let [a, b] = p; if (flip) a = 1 - a; return dir === 'v' ? [b, a] : [a, b]; };
  return { w, into, out, outUV };
}
const mapTrim = (trim, f) => (trim ? { outer: trim.outer ? trim.outer.map(f) : null, holes: trim.holes.map((h) => h.map(f)) } : null);
/** The frame's surface and trim back in the surface's own directions. */
function leave(fr, surface, trim) {
  const out = fr.out(surface);
  return { surface: out, trim: trim ? TR.cleanTrim(mapTrim(trim, fr.outUV), out) : null };
}
/** The length of the middle iso-curve across the edge from u = 0 to u. */
const midLength = (w, u = 1) => C.arcLength(S.isoCurve(w, 'v', 0.5), 0, u);

const onEdge = (p, k) => Math.abs(p[0] - k) < 1e-9;
/** The trim of a surface extended from u = k (the old edge, now inside) to u = 1: the outer loop grows with the edge it reaches. */
function grow(trim, k) {
  if (!trim) return null;
  const holes = trim.holes.map((h) => h.map((p) => [p[0] * k, p[1]]));
  if (!trim.outer) return { outer: null, holes };
  const L = trim.outer.map((p) => [p[0] * k, p[1]]), out = [];
  let grown = false;
  for (let i = 0; i < L.length; i++) {
    const p = L[i], q = L[(i + 1) % L.length];
    out.push(p);
    if (onEdge(p, k) && onEdge(q, k) && Math.abs(p[1] - q[1]) > 1e-12) { out.push([1, p[1]], [1, q[1]]); grown = true; }
  }
  if (!grown) fail('nurbs.err.extend_trim');
  return { outer: out, holes };
}

/** Natural extension in the frame: { w, trim, k } where k = the old edge's u. */
function longer(w, trim, length) {
  if (!(length > 0)) return { w, trim, k: 1 };
  const r = K.extend(w, 'u1', length), k = r.report.joint;
  return { w: r.surface, trim: grow(trim, k), k, length: r.report.length };
}

export function lengthen(s, trim, edge, length) {
  if (!(length > 0)) fail('nurbs.err.length');
  if (!trim) return { ...K.extend(s, edge, length), trim: null };
  const fr = frame(s, edge), r = longer(fr.w, mapTrim(trim, fr.into), length);
  return { ...leave(fr, r.w, r.trim), report: { exact: true, length: r.length, joint: r.k } };
}

// ------------------------------------------------------------------------------------------------ set back by a distance

/** The loop cut to u ≤ at (Sutherland–Hodgman against one straight line). */
function clipLoop(L, at) {
  const out = [];
  for (let i = 0; i < L.length; i++) {
    const p = L[i], q = L[(i + 1) % L.length], pin = p[0] <= at + 1e-12, qin = q[0] <= at + 1e-12;
    if (pin) out.push(p);
    if (pin !== qin) { const t = (at - p[0]) / (q[0] - p[0]); out.push([at, lerp(p[1], q[1], t)]); }
  }
  return out;
}

export function shorten(s, trim, edge, distance) {
  if (!(distance > 0 && Number.isFinite(distance))) fail('nurbs.err.length');
  const fr = frame(s, edge), w = fr.w, total = midLength(w);
  if (!(distance < total * (1 - 1e-6))) fail('nurbs.err.extend_used_up', { mm: Math.round(total * 1000) / 1000 });
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (total - midLength(w, m) > distance) lo = m; else hi = m; }
  const at = (lo + hi) / 2, part = S.reparam(S.split(w, 'u', at)[0]);
  let t = mapTrim(trim, fr.into);
  if (t) {
    for (const h of t.holes) if (h.some((p) => p[0] < at - 1e-9) && h.some((p) => p[0] > at + 1e-9)) fail('nurbs.err.extend_hole');
    let outer = null;
    if (t.outer) {
      outer = clipLoop(t.outer, at);
      if (outer.length < 3 || Math.max(...outer.map((p) => p[0])) - Math.min(...outer.map((p) => p[0])) < 1e-9) fail('nurbs.err.extend_used_up', { mm: Math.round(total * 1000) / 1000 });
      outer = outer.map((p) => [p[0] / at, p[1]]);
    }
    t = { outer, holes: t.holes.filter((h) => h.every((p) => p[0] <= at + 1e-9)).map((h) => h.map((p) => [p[0] / at, p[1]])) };
  }
  return { ...leave(fr, part, t), report: { exact: true, kind: 'shorter', taken: total - midLength(w, at) } };
}

// ------------------------------------------------------------------------------------------------ the target

/** A flat patch on the plane, large enough to stand behind anything within `reach` of `near`. */
function planePatch({ o, n }, near, reach) {
  const N = V.norm(n);
  if (!(V.len(N) > 0.5)) fail('nurbs.err.extend_target');
  const e1 = V.norm(V.cross(N, Math.abs(N[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), e2 = V.cross(N, e1);
  const c = V.sub(near, V.mul(N, V.dot(V.sub(near, o), N)));
  const P = (a, b) => V.add(c, V.add(V.mul(e1, a * reach), V.mul(e2, b * reach)));
  return { degU: 1, degV: 1, knotsU: [0, 0, 2 * reach, 2 * reach], knotsV: [0, 0, 2 * reach, 2 * reach], cvs: [[P(-1, -1), P(-1, 1)], [P(1, -1), P(1, 1)]], w: null };
}

const boxOf = (list) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const q of list) for (let i = 0; i < 3; i++) { if (q[i] < min[i]) min[i] = q[i]; if (q[i] > max[i]) max[i] = q[i]; }
  return { min, max };
};
/** How far the edge may have to go: past the target's far side, with room to spare. */
function reachOf(s, target) {
  const a = S.bbox(s), size = S.size(s);
  let pts = [a.min, a.max];
  if (target.surfaces) for (const f of target.surfaces) { const b = S.bbox(f.surface); pts.push(b.min, b.max); }
  if (target.curve) pts.push(...target.curve.cvs);
  if (target.plane) pts.push(V.sub(V.mul(V.add(a.min, a.max), 0.5), V.mul(V.norm(target.plane.n), V.dot(V.sub(V.mul(V.add(a.min, a.max), 0.5), target.plane.o), V.norm(target.plane.n)))));
  const b = boxOf(pts);
  return 1.5 * V.dist(b.min, b.max) + size;
}
function facesOf(target, s, reach) {
  if (target.plane) return [{ surface: planePatch(target.plane, S.point(s, ...[S.domainU(s), S.domainV(s)].map((d) => (d[0] + d[1]) / 2)), 3 * reach), trim: null }];
  if (!target.surfaces || !target.surfaces.length) fail('nurbs.err.extend_target');
  return target.surfaces;
}

/** The part of a marched line that the target face shows: runs of points { p, uv (on E), t (on the face) }. */
function shownRuns(line, face) {
  const pts = line.pts.map((q) => ({ p: q.p, uv: q.a.slice(), t: q.b.slice() }));
  if (line.closed) pts.push({ ...pts[0] });
  if (!face.trim) return [pts];
  const inside = (q) => TR.contains(face.surface, face.trim, q.t[0], q.t[1]);
  const mix = (a, b, x) => ({ p: V.lerp(a.p, b.p, x), uv: [lerp(a.uv[0], b.uv[0], x), lerp(a.uv[1], b.uv[1], x)], t: [lerp(a.t[0], b.t[0], x), lerp(a.t[1], b.t[1], x)] });
  // a face's outline may lie on the patch's own border: a point there counts as shown
  const [ua, ub] = S.domainU(face.surface), [va, vb] = S.domainV(face.surface), eu = 1e-7 * (ub - ua), ev = 1e-7 * (vb - va);
  const shown = (q) => inside(q) || [[eu, 0], [-eu, 0], [0, ev], [0, -ev]].some(([du, dv]) => TR.contains(face.surface, face.trim, q.t[0] + du, q.t[1] + dv));
  const runs = [];
  let run = null, last = null, was = false;
  /** The point where the line leaves or enters what the face shows, between a and b (a is on the side `side`). */
  const border = (a, b, side) => { let lo = a, hi = b; for (let n = 0; n < 40; n++) { const m = mix(lo, hi, 0.5); if (inside(m) === side) lo = m; else hi = m; } return mix(lo, hi, 0.5); };
  for (let i = 0; i < pts.length; i++) {
    // fine steps, so a short stretch across a hole or a corner of the outline is seen
    const steps = i === 0 ? [pts[0]] : Array.from({ length: 8 }, (_, k) => mix(pts[i - 1], pts[i], (k + 1) / 8));
    for (const q of steps) {
      const is = shown(q);
      if (is) {
        if (!run) { runs.push(run = []); if (last && !was) run.push(border(last, q, false)); }
        run.push(q);
      } else if (run) { if (was) run.push(border(last, q, true)); run = null; }
      last = q; was = is;
    }
  }
  return runs.filter((r) => r.length > 1);
}

/** Every crossing piece of E with the target faces, in E's (u, v). */
function crossings(E, faces) {
  const pieces = [];
  faces.forEach((face, j) => {
    let found;
    try { found = X.intersect(E, face.surface, { chord: X.CHORD_REL * Math.max(S.size(E), Math.min(S.size(face.surface), 4 * S.size(E))) }); } catch (e) {
      if (e instanceof Refuse) fail('nurbs.err.extend_touch');
      throw e;
    }
    for (const line of found.curves) for (const run of shownRuns(line, face)) pieces.push({ pts: run, face: j });
  });
  return pieces;
}

/** Pieces that meet end to end (neighbouring faces of a body) joined into chains. */
function chain(pieces, tol) {
  const left = pieces.map((p) => ({ pts: p.pts.map((q) => ({ ...q, face: p.face })) })), chains = [];
  while (left.length) {
    let pts = left.shift().pts, grew = true;
    while (grew) {
      grew = false;
      const head = pts[0].p, tail = pts[pts.length - 1].p;
      if (V.dist(head, tail) <= tol && pts.length > 2) break;
      for (let i = 0; i < left.length && !grew; i++) {
        const o = left[i].pts, a = o[0].p, b = o[o.length - 1].p;
        if (V.dist(tail, a) <= tol || V.dist(tail, b) <= tol) pts[pts.length - 1] = { ...pts[pts.length - 1], joint: true };
        else if (V.dist(head, a) <= tol || V.dist(head, b) <= tol) pts[0] = { ...pts[0], joint: true };
        if (V.dist(tail, a) <= tol) pts = [...pts, ...o.slice(1)];
        else if (V.dist(tail, b) <= tol) pts = [...pts, ...o.slice().reverse().slice(1)];
        else if (V.dist(head, b) <= tol) pts = [...o.slice(0, -1), ...pts];
        else if (V.dist(head, a) <= tol) pts = [...o.slice().reverse().slice(0, -1), ...pts];
        else continue;
        left.splice(i, 1); grew = true;
      }
    }
    chains.push(pts);
  }
  return chains;
}

const SIDE = 2e-4;   // an end this near v = 0 or 1 has reached the side edge
/** The chain's stretch from one side edge to the other (ordered v = 0 → 1), or null. */
function across(pts) {
  const lo = (q) => q.uv[1] <= SIDE, hi = (q) => q.uv[1] >= 1 - SIDE;
  let best = null;
  const list = V.dist(pts[0].p, pts[pts.length - 1].p) < 1e-9 ? [...pts, ...pts.slice(1)] : pts;   // a closed line may hold a side-to-side stretch over its start
  for (let i = 0; i < list.length; i++) {
    if (!lo(list[i]) && !hi(list[i])) continue;
    const want = lo(list[i]) ? hi : lo;
    for (let j = i + 1; j < list.length; j++) {
      if ((lo(list[i]) && lo(list[j])) || (hi(list[i]) && hi(list[j]))) break;
      if (want(list[j])) { const part = list.slice(i, j + 1); if (!best || part.length < best.length) best = lo(list[i]) ? part : part.slice().reverse(); break; }
    }
    if (best) break;
  }
  if (!best) return null;
  const out = best.map((q) => ({ ...q, uv: q.uv.slice() }));
  out[0].uv[1] = 0; out[out.length - 1].uv[1] = 1;
  return out;
}

/** The path that takes the edge: of those reaching both side edges, the one nearest the old edge u = k. { path } | { partly } */
function pick(chains, k) {
  const paths = chains.map(across).filter(Boolean);
  if (!paths.length) return { partly: chains.length > 0 };
  const far = (p) => p.reduce((a, q) => a + Math.abs(q.uv[0] - k), 0) / p.length;
  const usable = paths.filter((p) => p.every((q) => q.uv[0] > 1e-6));
  if (!usable.length) return { partly: true };
  return { path: usable.reduce((a, b) => (far(b) < far(a) ? b : a)) };
}

function curvePieces(E, curve) {
  const r = PJ.pullCurve(curve, E, null, { tol: 0.001 });
  return r.pieces.map((p) => ({ face: 0, pts: p.uv.map((uv) => ({ uv: uv.slice(), p: S.point(E, uv[0], uv[1]) })) }));
}

// ------------------------------------------------------------------------------------------------ the new edge

/** E(a, b) on a target face, b held: Newton on E(a, b) − T(s, t) = 0. null when it does not settle. */
function solve(E, T, a, b, st) {
  let [s, t] = st;
  const du = S.domainU(T), dv = S.domainV(T), size = S.size(E);
  const cl = (x, d) => Math.min(d[1], Math.max(d[0], x));
  for (let it = 0; it < 30; it++) {
    const P = S.derivs(E, a, b, 1), Q = S.derivs(T, s, t, 1), r = V.sub(Q[0][0], P[0][0]);
    if (V.len(r) < 1e-11 * size) return a;
    const c1 = P[1][0], c2 = V.mul(Q[1][0], -1), c3 = V.mul(Q[0][1], -1), det = V.dot(c1, V.cross(c2, c3));
    if (!(Math.abs(det) > 1e-14 * V.len(c1) * V.len(c2) * V.len(c3))) return null;
    a = Math.min(1, Math.max(0, a + V.dot(r, V.cross(c2, c3)) / det));
    s = cl(s + V.dot(c1, V.cross(r, c3)) / det, du);
    t = cl(t + V.dot(c1, V.cross(c2, r)) / det, dv);
  }
  return V.dist(S.point(E, a, b), S.point(T, s, t)) < 1e-7 * size ? a : null;
}

/** u of the path at b, as a function; null when the path turns back in b (it is then only good as a trim edge). */
function graph(E, path, faces) {
  const pts = [path[0]];
  for (const q of path.slice(1)) {
    const last = pts[pts.length - 1].uv[1];
    if (q.uv[1] < last - 1e-7) return null;
    if (q.uv[1] > last + 1e-9) pts.push(q); else if (q.uv[1] >= 1 || q.joint) pts[pts.length - 1] = q.joint ? { ...q, uv: [q.uv[0], last] } : q;
  }
  if (pts.length < 2) return null;
  pts[0] = { ...pts[0], uv: [pts[0].uv[0], 0] };
  const f = (b) => {
    let i = 0, j = pts.length - 1;
    while (j - i > 1) { const m = (i + j) >> 1; if (pts[m].uv[1] <= b) i = m; else j = m; }
    const A = pts[i], Bq = pts[j], x = Math.min(1, Math.max(0, (b - A.uv[1]) / (Bq.uv[1] - A.uv[1])));
    const a = lerp(A.uv[0], Bq.uv[0], x);
    if (faces && A.t && Bq.t) {
      // between two faces (at a joint) the point that is not the joint says which face this stretch is on
      const from = A.face === Bq.face ? A : A.joint ? Bq : Bq.joint ? A : x < 0.5 ? A : Bq;
      const st = A.face === Bq.face ? [lerp(A.t[0], Bq.t[0], x), lerp(A.t[1], Bq.t[1], x)] : from.t;
      const got = solve(E, faces[from.face].surface, a, b, st);
      if (got !== null && Math.abs(got - a) < 0.02) return got;
    }
    return a;
  };
  // where the path goes over from one face to the next: a corner the new edge must keep
  const corners = pts.filter((q) => q.joint).map((q) => q.uv[1]).filter((c) => c > 1e-6 && c < 1 - 1e-6);
  f.corners = corners;
  return f;
}

/** The surface E(s · f(b), b) as a B-spline within tol (exact split where f does not change). { surface, deviation } | null */
function reshape(E, f, tol) {
  const samples = Array.from({ length: 65 }, (_, i) => f(i / 64));
  const lo = Math.min(...samples), hi = Math.max(...samples);
  const size = S.size(E);
  if (hi - lo < 1e-9 && !f.corners.length) {
    const u = (lo + hi) / 2;
    return { surface: u > 1 - 1e-12 ? E : S.reparam(S.split(E, 'u', u)[0]), deviation: 0 };
  }
  const corners = f.corners.filter((c, i, l) => i === 0 || c - l[i - 1] > 1e-6);
  const inner = B.distinctKnots(E.knotsV).map((k) => k.u).slice(1, -1);
  const breaks = [...new Set([0, ...corners, ...inner, 1])].sort((a, b) => a - b).filter((x, i, l) => i === 0 || x - l[i - 1] > 1e-6);
  const oneSpan = B.distinctKnots(E.knotsU).length === 2;
  const p = oneSpan ? E.degU : Math.max(E.degU, 3), q = Math.max(E.degV, 3);
  const clamped = (deg, stops, m, full) => {
    const K0 = new Array(deg + 1).fill(stops[0]);
    for (let i = 0; i + 1 < stops.length; i++) {
      for (let j = 1; j < m; j++) K0.push(lerp(stops[i], stops[i + 1], j / m));
      if (i + 2 < stops.length) for (let j = 0; j < full; j++) K0.push(stops[i + 1]);
    }
    for (let i = 0; i <= deg; i++) K0.push(stops[stops.length - 1]);
    return K0;
  };
  const params = (stops, m, per) => {
    const out = [];
    for (let i = 0; i + 1 < stops.length; i++) for (let j = 0; j < m * per; j++) out.push(lerp(stops[i], stops[i + 1], j / (m * per)));
    out.push(stops[stops.length - 1]);
    return out;
  };
  const at = (s, b) => S.point(E, Math.min(1, s * f(b)), b);
  let best = null;
  for (let nu = oneSpan ? 1 : 4, nv = 1; nv <= 32 && nu <= 32; nu *= 2, nv *= 2) {
    const tu = params([0, 1], nu, p + 3), tv = params(breaks, nv, q + 3);
    const out = F.fitSurfaceGrid(tu.map((u) => tv.map((v) => at(u, v))), tu, tv, p, q, clamped(p, [0, 1], nu, 1), clamped(q, breaks, nv, q));
    let dev = 0;
    for (let i = 0; i + 1 < tu.length; i += 2) for (let j = 0; j + 1 < tv.length; j++) {
      const u = (tu[i] + tu[i + 1]) / 2, v = (tv[j] + tv[j + 1]) / 2;
      dev = Math.max(dev, V.dist(S.point(out, u, v), at(u, v)));
    }
    for (let j = 0; j + 1 < tv.length; j++) { const v = (tv[j] + tv[j + 1]) / 2; dev = Math.max(dev, V.dist(S.point(out, 1, v), at(1, v))); }
    if (!best || dev < best.deviation) best = { surface: out, deviation: dev };
    if (dev <= tol) break;
  }
  return best && best.deviation <= Math.max(tol, 1e-9 * size) ? best : null;
}

/** Loop points with the straight stretches subdivided, so a curved change of parameters bends them as it should. */
const dense = (L) => L.flatMap((p, i) => { const q = L[(i + 1) % L.length]; return [0, 0.25, 0.5, 0.75].map((x) => [lerp(p[0], q[0], x), lerp(p[1], q[1], x)]); });

/** E (with its trim) ended on the path: a true four-sided edge where it can be, else a trim edge. */
function endOn(E, trim, path, faces, tol) {
  const f = graph(E, path, faces);
  if (f && !(trim && trim.outer)) {
    const got = reshape(E, f, tol);
    if (got) {
      let holes = [];
      for (const h of trim ? trim.holes : []) {
        const past = h.map((p) => p[0] - f(p[1]));
        if (past.every((d) => d > 0)) continue;
        if (past.some((d) => d >= -1e-9)) fail('nurbs.err.extend_hole');
        holes.push(dense(h).map((p) => [Math.min(1, p[0] / f(p[1])), p[1]]));
      }
      const exact = !got.deviation && holes.length;
      if (exact) { const u = f(0.5); holes = trim.holes.filter((h) => h.every((p) => p[0] < u)).map((h) => h.map((p) => [p[0] / u, p[1]])); }
      return { surface: got.surface, trim: holes.length ? { outer: null, holes } : null, deviation: got.deviation, trimEdge: false, f };
    }
  }
  // a trim edge: the line in E's own parameters, and the side of it away from the old edge
  let line = path.map((q) => q.uv.slice());
  if (f) line = Array.from({ length: 257 }, (_, i) => [f(i / 256), i / 256]);
  const uMin = Math.min(...line.map((p) => p[0]));
  let keep = null;
  for (const a of [0.02, 0.2, 0.5, 0.8, 0.98]) for (const b of [0.5, 0.11, 0.89, 0.31, 0.71]) if (!keep && TR.contains(E, trim, a * uMin, b)) keep = [a * uMin, b];
  if (!keep) fail('nurbs.err.extend_trim');
  return { surface: E, trim: cutAlong(E, trim, line, keep, 1e-4), deviation: 0, trimEdge: true, f };
}

/** How far the new edge is from the target (greatest over 41 points). */
function gapOf(E, f, path, target, faces) {
  let gap = 0;
  const pts = f ? Array.from({ length: 41 }, (_, i) => { const b = i / 40; return S.point(E, f(b), b); }) : path.map((q) => S.point(E, q.uv[0], q.uv[1]));
  for (const p of pts) {
    let d = Infinity;
    if (target.curve) d = curveDist(target.curve, p);
    else for (const face of faces) d = Math.min(d, S.closestPoint(face.surface, p).d);
    gap = Math.max(gap, d);
  }
  return gap;
}
function curveDist(curve, p) {
  const [a, b] = C.domain(curve);
  let best = a, d = Infinity;
  for (let i = 0; i <= 400; i++) { const t = lerp(a, b, i / 400), x = V.dist(C.point(curve, t), p); if (x < d) { d = x; best = t; } }
  for (let h = (b - a) / 400, n = 0; n < 40; n++, h /= 2) for (const t of [best - h, best + h]) if (t >= a && t <= b) { const x = V.dist(C.point(curve, t), p); if (x < d) { d = x; best = t; } }
  return d;
}

/**
 * Grow E until the target crosses it from side edge to side edge, then end it there. build(L) → { w, trim, k }.
 * For a curve the gap is to the line pulled onto the surface, so it is not measured against the curve itself.
 */
function seek(build, base, target, faces, reach, tol, first) {
  const tries = first ? [0] : [];
  for (let L = base; L < reach * 1.001; L *= 2) tries.push(L);
  if (tries[tries.length - 1] < reach) tries.push(reach);
  let partly = false;
  for (const L of tries) {
    let E;
    try { E = build(L); } catch (e) { if (e && e.code === 'nurbs.err.extend_trim') throw e; if (L > 0 && partly) break; throw e; }
    const chains = chain(target.curve ? curvePieces(E.w, target.curve) : crossings(E.w, faces), 2e-4 * Math.max(1, S.size(E.w)));
    const got = pick(chains, E.k);
    if (got.path) return { E, path: got.path };
    partly = partly || got.partly;
  }
  if (partly) fail('nurbs.err.extend_narrow');
  fail('nurbs.err.extend_no_hit', { mm: Math.round(reach) });
}

function finish(E, got, target, faces, tol) {
  const r = endOn(E.w, E.trim, got.path, target.curve ? null : faces, tol);
  const gap = target.curve ? null : gapOf(E.w, r.f, got.path, target, faces);
  const uMid = r.f ? r.f(0.5) : got.path.reduce((a, q) => (Math.abs(q.uv[1] - 0.5) < Math.abs(a.uv[1] - 0.5) ? q : a)).uv[0];
  return { ...r, gap, uMid };
}

const sizeTol = (tol) => (tol > 0 ? Number(tol) : 0.01);

export function upTo(s, trim, edge, target, { tol = 0.01 } = {}) {
  const fr = frame(s, edge), w = fr.w, t = mapTrim(trim, fr.into);
  const reach = reachOf(w, target), faces = target.curve ? null : facesOf(target, w, reach), total = midLength(w);
  const got = seek((L) => longer(w, t, L), Math.max(total / 4, 1e-3), target, faces, reach, sizeTol(tol), true);
  const r = finish(got.E, got, target, faces, sizeTol(tol));
  const moved = midLength(got.E.w, r.uMid) - total;
  return { ...leave(fr, r.surface, r.trim), report: { kind: 'upTo', moved, trimEdge: r.trimEdge, deviation: r.deviation, gap: r.gap } };
}

export function stripUpTo(s, edge, target, { angle = 0, tol = 0.01 } = {}) {
  const want = sizeTol(tol);
  const e = S.edgeParams(s, edge), len = C.arcLength(S.edgeCurve(s, edge));
  const reach = reachOf(s, target), faces = target.curve ? null : facesOf(target, s, reach);
  if (!e) fail('nurbs.err.extend_opt');
  // the strip: its edge v0 lies on the surface's edge, so the edge to move is v1
  let strip = null, fr = null;
  const build = (L) => {
    strip = K.extendStraight(s, edge, { length: L, angle, tol: want });
    fr = frame(strip.surface, 'v1');
    return { w: fr.w, trim: null, k: 1 };
  };
  const got = seek(build, Math.max(len / 8, 1), target, faces, reach, want, false);
  const r = finish(got.E, got, target, faces, want);
  return { ...leave(fr, r.surface, r.trim), report: { kind: 'upToStrip', moved: midLength(got.E.w, r.uMid), trimEdge: r.trimEdge, deviation: Math.max(r.deviation, strip.report.fitError), gap: r.gap, meets: strip.report.meets } };
}
