/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * mutual.js — cc-nurbs (0.16): TRIM two surfaces against each other along the line where they cross (ssi.js), keeping on each the
 * side that was clicked. DOM-free, written from the plain definitions.
 *
 *   trimBySurface(sa, trimA, sb, trimB, { keepA: [u, v], keepB: [u, v] | null, tol })
 *     → { trimA, trimB, curve, report: { length, dev, areaA, areaB, points, carried } }        (keepB null = only the first is cut)
 *
 * The crossing line is followed only where BOTH surfaces are shown (an earlier trim of either one counts). On each surface to be
 * cut the line, in that surface's own (u, v), is either a closed loop (kept inside = new outer loop, kept outside = a hole) or runs
 * from one point of the shown region's border to another: the region is then walked from end to end along the border on the side of
 * the clicked point, and that walk plus the line is the new outer loop. An end inside the surface means the other surface stops
 * short: a STRAIGHT line (in that surface's parameters) whose missing stretch is at most CARRY of its length is carried straight on
 * to the border (two sheets that stick out past each other); anything else is refused. A line across the seam of a closed surface is
 * refused.
 *
 *   trimSheets(facesA, facesB, { pickA: { face, uv }, pickB | null, tol })      (MW.1646: either side a sheet of several joined surfaces)
 *     → { a: [{ face, trims: [trim | null] }], b: [..] | null, curve, closed, report }      (a face with no trims is wholly dropped)
 * Every face of one sheet is intersected with every face of the other, the pieces are chained into whole lines, each face is split into
 * regions along its stretches of the line, and the kept region spreads over the shared edges. The line is carried on only past a FREE
 * edge of a sheet. More errors: trim_branches, trim_along_join {a, b}.
 *
 * Errors (NurbsError nurbs.err.*): trim_no_crossing, trim_many_lines, trim_not_across {n}, trim_crosses_hole {n},
 * trim_seam {n}, trim_pick_off {n}, trim_tangent, trim_close, trim_long  ({n} = 1 first surface, 2 second).
 */
import * as C from './curve.js';
import * as S from './surface.js';
import * as V from './vec.js';
import * as X from './ssi.js';
import * as TR from './trim.js';
import { sheetOf, pieceUV } from './sheet.js';
import { Refuse } from './analytic.js';

const { fail } = C;
export const CARRY = 0.25;   // the most a straight line is carried on past each end, as a share of its length

const WHY = { tangent: 'nurbs.err.trim_tangent', ssi_step: 'nurbs.err.trim_close', ssi_unresolved: 'nurbs.err.trim_close', ssi_long: 'nurbs.err.trim_long' };

export function inPoly(L, x, y) {
  let inside = false;
  for (let i = 0, j = L.length - 1; i < L.length; j = i++) {
    const a = L[i], b = L[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
/** Parameters of the crossing of p→q with r→s (t along p→q, u along r→s), or null. */
function crossAt(p, q, r, s) {
  const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
  if (d === 0) return null;
  const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
  const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null;
}
/** Distance in the unit square of the patch from p to the segment r→s, with the place along it. */
function nearSeg(P, p, r, s) {
  const x = (p[0] - r[0]) / P.du, y = (p[1] - r[1]) / P.dv, ex = (s[0] - r[0]) / P.du, ey = (s[1] - r[1]) / P.dv, l = ex * ex + ey * ey;
  const t = l > 0 ? Math.min(1, Math.max(0, (x * ex + y * ey) / l)) : 0;
  return { d: Math.hypot(x - t * ex, y - t * ey), t };
}
const ON = 1e-7;   // "on a loop", as a share of the patch's parameter range

/** What is known about one surface of the pair. key = 'a' | 'b' (which parameters of a marched point are its own). */
export function patch(surface, trim, key, n) {
  const [ua, ub] = S.domainU(surface), [va, vb] = S.domainV(surface);
  const W = X.wrap(surface);
  const rect = [[ua, va], [ub, va], [ub, vb], [ua, vb]];
  return { s: surface, trim: trim || null, key, n, W, ua, ub, va, vb, du: ub - ua, dv: vb - va, rect, outer: trim?.outer || rect, holes: trim?.holes || [] };
}
export const loopDist = (P, L, p) => {
  let best = { d: Infinity, i: 0, t: 0 };
  for (let i = 0; i < L.length; i++) { const h = nearSeg(P, p, L[i], L[(i + 1) % L.length]); if (h.d < best.d) best = { d: h.d, i, t: h.t }; }
  return best;
};
export const shown = (P, p) => loopDist(P, P.outer, p).d <= ON || (inPoly(P.outer, p[0], p[1]) && !P.holes.some((h) => loopDist(P, h, p).d > ON && inPoly(h, p[0], p[1])));

/** A marched point's parameters on a closed direction, moved by whole turns so the line starts inside the range. */
function bringIn(P, pts) {
  const k = P.key;
  const shift = [0, 1].map((d) => {
    const closed = d ? P.W.cv : P.W.cu;
    if (!closed) return 0;
    const lo = d ? P.va : P.ua, span = d ? P.dv : P.du;
    let min = Infinity, max = -Infinity;
    for (const q of pts) { min = Math.min(min, q[k][d]); max = Math.max(max, q[k][d]); }
    const by = -span * Math.floor((min - lo) / span + 1e-9);
    if (max + by > lo + span * (1 + 1e-9)) fail('nurbs.err.trim_seam', { n: P.n });
    return by;
  });
  if (shift[0] || shift[1]) for (const q of pts) q[k] = [q[k][0] + shift[0], q[k][1] + shift[1]];
}

const mid = (A, B, t) => {
  const a = [A.a[0] + (B.a[0] - A.a[0]) * t, A.a[1] + (B.a[1] - A.a[1]) * t], b = [A.b[0] + (B.b[0] - A.b[0]) * t, A.b[1] + (B.b[1] - A.b[1]) * t];
  const p = V.lerp(A.p, B.p, t), T = V.norm(V.lerp(A.T, B.T, t));
  return { a, b, p, T };
};

/** The line cut to what both surfaces show: [{ pts, closed }] (usually the line itself). */
export function clip(line, patches) {
  const pts = line.pts.slice();
  if (line.closed) pts.push(pts[0]);
  if (!patches.some((P) => P.trim)) return [{ pts: line.closed ? pts.slice(0, -1) : pts, closed: line.closed }];
  const fine = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const A = pts[i], B = pts[i + 1], cuts = [];
    for (const P of patches) {
      if (!P.trim) continue;
      for (const L of [...(P.trim.outer ? [P.trim.outer] : []), ...P.trim.holes]) for (let j = 0; j < L.length; j++) {
        const h = crossAt(A[P.key], B[P.key], L[j], L[(j + 1) % L.length]);
        if (h && h.t > 1e-9 && h.t < 1 - 1e-9) cuts.push(h.t);
      }
    }
    cuts.sort((x, y) => x - y);
    for (const t of cuts) fine.push(mid(A, B, t));
    fine.push(B);
  }
  const keep = [];
  for (let i = 0; i + 1 < fine.length; i++) { const m = mid(fine[i], fine[i + 1], 0.5); keep.push(patches.every((P) => shown(P, m[P.key]))); }
  if (keep.every(Boolean)) return [{ pts: line.closed ? fine.slice(0, -1) : fine, closed: line.closed }];
  const out = [];
  let run = null;
  keep.forEach((k, i) => {
    if (!k) { run = null; return; }
    if (!run) out.push(run = [fine[i]]);
    run.push(fine[i + 1]);
  });
  // a closed line that was cut: the piece running over its first point is one piece
  if (line.closed && out.length > 1 && keep[0] && keep[keep.length - 1]) { const last = out.pop(); out[0] = [...last, ...out[0].slice(1)]; }
  return out.map((p) => ({ pts: p, closed: false }));
}

/** Where p sits on the border of P's shown region: 'outer' | 'hole' | null. */
const borderOf = (P, p) => (P.holes.some((h) => loopDist(P, h, p).d <= ON) ? 'hole' : loopDist(P, P.outer, p).d <= ON ? 'outer' : null);

/** A straight stretch past an end inside P, to the first point of the shown region's border: [u, v] or null. */
export function reach(P, from, dir) {
  const far = 4 * Math.hypot(P.du, P.dv) / (Math.hypot(dir[0], dir[1]) || 1), to = [from[0] + dir[0] * far, from[1] + dir[1] * far];
  let best = null;
  for (const L of [P.outer, ...P.holes]) for (let j = 0; j < L.length; j++) {
    const h = crossAt(from, to, L[j], L[(j + 1) % L.length]);
    if (h && h.t > 0 && (!best || h.t < best.t)) best = { t: h.t, hole: L !== P.outer, p: [from[0] + (to[0] - from[0]) * h.t, from[1] + (to[1] - from[1]) * h.t] };
  }
  return best && !best.hole ? best.p : null;
}

/** The line in P's own parameters, as an open path whose ends are on the border (or a closed one). Refuses otherwise. */
function pathOn(P, piece) {
  const path = piece.pts.map((q) => q[P.key].slice());
  if (piece.closed) return { path, closed: true, carried: 0 };
  const ends = [path[0], path[path.length - 1]];
  const at = ends.map((p) => borderOf(P, p));
  if (at.includes('hole')) fail('nurbs.err.trim_crosses_hole', { n: P.n });
  let carried = 0;
  if (at.every(Boolean)) return { path, closed: false, carried };
  // the ends inside: carried straight on when the line is straight in these parameters and the gap is short
  const a = ends[0], b = ends[1], len = Math.hypot((b[0] - a[0]) / P.du, (b[1] - a[1]) / P.dv);
  if (!(len > ON) || path.some((p) => nearSeg(P, p, a, b).d > 1e-6 * len)) fail('nurbs.err.trim_not_across', { n: P.n });
  const size3 = (p, q) => V.dist(S.point(P.s, p[0], p[1]), S.point(P.s, q[0], q[1])), line3 = size3(a, b);
  for (const e of [0, 1]) {
    if (at[e]) continue;
    const d = e ? [b[0] - a[0], b[1] - a[1]] : [a[0] - b[0], a[1] - b[1]];
    const p = reach(P, ends[e], d);
    if (!p) fail('nurbs.err.trim_not_across', { n: P.n });
    const gap = size3(ends[e], p);
    if (!(gap <= CARRY * line3 * (1 + 1e-9))) fail('nurbs.err.trim_not_across', { n: P.n });
    carried = Math.max(carried, gap);
    if (e) path.push(p); else path.unshift(p);
  }
  return { path, closed: false, carried };
}

/** The line thinned by chord error (Douglas–Peucker, in millimetres through the surface's own stretch), never by plain skipping. */
export function thin(P, path, closed, tol, max) {
  const c = S.derivs(P.s, (P.ua + P.ub) / 2, (P.va + P.vb) / 2, 1);
  const lu = V.len(c[1][0]) || S.size(P.s) / P.du, lv = V.len(c[0][1]) || S.size(P.s) / P.dv;
  const q = path.map((p) => [p[0] * lu, p[1] * lv]);
  const dist = (p, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], l = ex * ex + ey * ey, t = l > 0 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / l)) : 0; return Math.hypot(p[0] - a[0] - t * ex, p[1] - a[1] - t * ey); };
  for (let eps = tol; ; eps *= 2) {
    const keep = new Uint8Array(path.length);
    keep[0] = keep[path.length - 1] = 1;
    const marks = closed ? [0, Math.floor(path.length / 3), Math.floor((2 * path.length) / 3), path.length - 1] : [0, path.length - 1];
    for (const m of marks) keep[m] = 1;
    const stack = marks.slice(1).map((m, i) => [marks[i], m]);
    while (stack.length) {
      const [i, j] = stack.pop();
      let worst = 0, at = -1;
      for (let k = i + 1; k < j; k++) { const d = dist(q[k], q[i], q[j]); if (d > worst) { worst = d; at = k; } }
      if (worst > eps) { keep[at] = 1; stack.push([i, at], [at, j]); }
    }
    const out = path.filter((_, i) => keep[i]);
    if (out.length <= max) return out;
  }
}

/** The new trim of P: the line, and the side of it that holds `pick`. */
function cut(P, on, pick, tol) {
  const path = thin(P, on.path, on.closed, tol, TR.MAX_LOOP_POINTS - (on.closed ? 0 : P.outer.length + 2));
  const clamp = (p) => [Math.min(P.ub, Math.max(P.ua, p[0])), Math.min(P.vb, Math.max(P.va, p[1]))];
  if (!shown(P, pick)) fail('nurbs.err.trim_pick_off', { n: P.n });
  let next;
  if (on.closed) {
    const L = path.map(clamp);
    if (inPoly(L, pick[0], pick[1])) next = { outer: L, holes: P.holes.filter((h) => inPoly(L, h[0][0], h[0][1])) };
    else next = { outer: P.trim?.outer || null, holes: [...P.holes.filter((h) => !inPoly(L, h[0][0], h[0][1])), L] };
  } else {
    const B = P.outer, n = B.length;
    const place = (p) => { const h = loopDist(P, B, p); return { s: h.i + h.t, p: [B[h.i][0] + (B[(h.i + 1) % n][0] - B[h.i][0]) * h.t, B[h.i][1] + (B[(h.i + 1) % n][1] - B[h.i][1]) * h.t] }; };
    const e0 = place(path[0]), e1 = place(path[path.length - 1]);
    const line = [e0.p, ...path.slice(1, -1).map(clamp), e1.p];
    // the border from e1 back to e0, one way round and the other
    const walk = (dir) => {
      const out = [], gap = dir > 0 ? (((e0.s - e1.s) % n) + n) % n : (((e1.s - e0.s) % n) + n) % n;
      let k = dir > 0 ? Math.floor(e1.s) + 1 : Math.ceil(e1.s) - 1;
      for (let i = 0; i <= n; i++, k += dir) {
        const d = dir * (k - e1.s);
        if (!(d < gap)) break;
        out.push(B[((k % n) + n) % n]);
      }
      return out;
    };
    const side = [1, -1].map((dir) => [...line, ...walk(dir)]).find((L) => inPoly(L, pick[0], pick[1]));
    if (!side) fail('nurbs.err.trim_pick_off', { n: P.n });
    const inside = (h) => h.every((p) => inPoly(side, p[0], p[1]));
    next = { outer: side, holes: P.holes.filter(inside) };
  }
  // one pass through addLoop, so the result is checked as every other trim is (no loop crossing itself or another)
  let t = null;
  try {
    if (next.outer) t = TR.addLoop(P.s, t, next.outer);
    for (const h of next.holes) t = TR.addLoop(P.s, t, h, { hole: true });
  } catch (e) {
    if (e.code === 'nurbs.err.trim_self' || e.code === 'nurbs.err.trim_outside') fail(P.holes.length ? 'nurbs.err.trim_crosses_hole' : 'nurbs.err.trim_not_across', { n: P.n });
    if (e.code === 'nurbs.err.trim_loop') fail('nurbs.err.trim_pick_off', { n: P.n });
    throw e;
  }
  t = TR.cleanTrim(t, P.s);
  if (!TR.contains(P.s, t, pick[0], pick[1])) fail('nurbs.err.trim_pick_off', { n: P.n });
  return t;
}

/**
 * MW.1624: cut ONE surface along an open path given in its own (u, v), keeping the side of `keep`. The path is first cut to what the
 * surface shows; its ends must then be on the border. → the new trim.
 */
export function cutAlong(surface, trim, path, keep, tol = 0.001) {
  const P = patch(surface, trim, 'a', 1);
  const pts = path.map((q) => ({ p: S.point(surface, q[0], q[1]), a: q.slice(), b: q.slice(), T: [1, 0, 0] }));
  const pieces = clip({ pts, closed: false }, [P]).filter((c) => c.pts.length > 1);
  if (!pieces.length) fail('nurbs.err.trim_no_crossing');
  const long = (c) => c.pts.reduce((n, q, i) => (i ? n + V.dist(q.p, c.pts[i - 1].p) : 0), 0);
  return cut(P, pathOn(P, pieces.reduce((a, b) => (long(b) > long(a) ? b : a))), keep, tol);
}

/** MW.1671: cut ONE surface along a path in its own (u, v) whose ends are on the border (or a closed loop), keeping the side of `keep`. */
export function cutPath(surface, trim, path, closed, keep, tol = 0.001) {
  return cut(patch(surface, trim, 'a', 1), { path, closed }, keep, tol);
}

export function trimBySurface(sa, trimA, sb, trimB, { keepA, keepB = null, tol = 0.01 } = {}) {
  if (!keepA) fail('nurbs.err.trim_pick_off', { n: 1 });
  const t = tol > 0 ? tol : 0.01;
  const A = patch(sa, trimA, 'a', 1), B = patch(sb, trimB, 'b', 2);
  let found;
  try { found = X.intersect(sa, sb, { chord: Math.min(X.CHORD_REL * Math.max(A.W.size, B.W.size), t * 0.1) }); } catch (e) {
    if (e instanceof Refuse) fail(WHY[e.why] || 'nurbs.err.trim_close');
    throw e;
  }
  if (!found.curves.length) fail('nurbs.err.trim_no_crossing');
  let pieces = [];
  for (const line of found.curves) {
    const pts = line.pts.map((q) => ({ p: q.p, a: q.a.slice(), b: q.b.slice(), T: q.T }));
    // the seam matters where the line becomes a loop (a surface that is cut) or is compared with loops (one trimmed before)
    bringIn(A, pts); if (keepB || B.trim) bringIn(B, pts);
    pieces.push(...clip({ pts, closed: line.closed }, [A, B]).filter((c) => c.pts.length > 1));
  }
  if (!pieces.length) fail('nurbs.err.trim_no_crossing');
  const cuts = keepB ? [[A, keepA], [B, keepB]] : [[A, keepA]];
  if (pieces.length > 1) {
    // a line that ends on a hole is the clearer answer than "several lines"
    for (const [P] of cuts) for (const c of pieces) if (!c.closed && [c.pts[0], c.pts[c.pts.length - 1]].some((q) => P.holes.length && borderOf(P, q[P.key]) === 'hole')) fail('nurbs.err.trim_crosses_hole', { n: P.n });
    if (keepB) fail('nurbs.err.trim_many_lines', { n: pieces.length });
    const at = S.point(sa, keepA[0], keepA[1]);
    const far = (c) => Math.min(...c.pts.map((q) => V.dist(q.p, at)));
    pieces = [pieces.reduce((a, b) => (far(b) < far(a) ? b : a))];
  }
  const piece = pieces[0];
  // both worked out before anything is returned: a refusal leaves both as they were
  const ons = cuts.map(([P]) => pathOn(P, piece));
  const trims = cuts.map(([P, pick], i) => cut(P, ons[i], pick, t * 0.05));
  const f = X.fit(A.W, B.W, piece.pts, { closed: piece.closed, tol: Math.min(t, 0.001) });
  const outA = trims[0], outB = keepB ? trims[1] : trimB || null;
  return {
    trimA: outA, trimB: outB, curve: f.curve, closed: piece.closed,
    report: {
      length: C.arcLength(f.curve), dev: f.dev, points: piece.pts.length, carried: Math.max(0, ...ons.map((o) => o.carried)),
      areaA: TR.area(sa, outA, { tol: 0.005, hair: 1e-10 }), areaB: TR.area(sb, outB, { tol: 0.005, hair: 1e-10 }),
    },
  };
}

// ------------------------------------------------------------------------------------------------ MW.1646: sheets of several surfaces

/** What is known about one sheet: a patch per face and the sheet's shared and free edges. */
function sheetSide(items, key, n, tol) {
  const info = sheetOf(items, { tol });
  return { items, key, n, info, faces: items.map((it) => patch(it.surface, it.trim, key, n)) };
}
const boxOf = (s) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const row of s.cvs) for (const c of (Array.isArray(row[0]) ? row : [row])) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c[k]); hi[k] = Math.max(hi[k], c[k]); }
  return { lo, hi };
};
const apart = (a, b, tol) => [0, 1, 2].some((k) => a.lo[k] > b.hi[k] + tol || b.lo[k] > a.hi[k] + tol);
const nameOf = (side, i) => side.items[i].name || side.items[i].id || String(i + 1);
const uvLerp = (L, h) => { const a = L[h.i], b = L[(h.i + 1) % L.length]; return [a[0] + (b[0] - a[0]) * h.t, a[1] + (b[1] - a[1]) * h.t]; };
const at3 = (P, uv) => S.point(P.s, uv[0], uv[1]);
const long3 = (pts) => pts.reduce((n, q, i) => (i ? n + V.dist(q.p, pts[i - 1].p) : 0), 0);

/** The nearest place on the face's shown border: { uv, d (mm), hole }. */
export function onBorder(P, uv) {
  let best = null;
  [P.outer, ...P.holes].forEach((L, k) => {
    const h = loopDist(P, L, uv), q = uvLerp(L, h), d = V.dist(at3(P, q), at3(P, uv));
    if (!best || d < best.d) best = { uv: q, d, hole: k > 0 };
  });
  return best;
}
/** Is the point (on face i's border) on the sheet's free boundary? */
function onFree(side, i, uv, tol) {
  const P = side.faces[i], it = side.items[i], p = at3(P, uv);
  return side.info.runs.some((r) => {
    if (r.face !== i) return false;
    const ts = [r.t0];
    if (!r.piece.edge) for (let k = Math.floor(r.t0) + 1; k < r.t1; k++) ts.push(k);
    ts.push(r.t1);
    const q = ts.map((t) => pieceUV(it, r.piece, t));
    for (let k = 0; k + 1 < q.length; k++) {
      const h = nearSeg(P, uv, q[k], q[k + 1]);
      if (V.dist(at3(P, [q[k][0] + (q[k + 1][0] - q[k][0]) * h.t, q[k][1] + (q[k + 1][1] - q[k][1]) * h.t]), p) <= tol) return true;
    }
    return false;
  });
}

/** A join of one sheet that lies ON the other for part of its way would give pieces twice or not at all: refused by name. */
function alongJoins(side, other, tol) {
  const boxes = other.items.map((it) => boxOf(it.surface));
  for (const e of side.info.shared) {
    const it = side.items[e.a];
    let run = 0, from = null, uv0 = [];
    for (let k = 0; k <= 48; k++) {
      const p = S.point(it.surface, ...pieceUV(it, e.piece, e.t0 + (e.t1 - e.t0) * k / 48));
      const on = other.faces.some((P, j) => {
        if (apart({ lo: p, hi: p }, boxes[j], tol)) return false;
        const r = S.closestPoint(P.s, p, uv0[j] ? { uv0: uv0[j] } : {});
        uv0[j] = [r.u, r.v];
        return r.d <= tol && shown(P, [r.u, r.v]);
      });
      if (!on) { run = 0; continue; }
      if (!run++) from = p;
      if (run >= 3 && V.dist(from, p) > 4 * tol) fail('nurbs.err.trim_along_join', { a: nameOf(side, e.a), b: nameOf(side, e.b) });
    }
  }
}

/** Pieces joined end to end: [{ list: [{ piece, back }], closed }]. Three ends at one place = the line branches. */
function chains(pieces, join) {
  const nodes = [];
  const nodeAt = (p) => {
    let n = nodes.find((x) => V.dist(x.p, p) <= join);
    if (!n) nodes.push(n = { p, ends: [] });
    return n;
  };
  const out = [], used = new Set();
  for (const c of pieces) {
    if (c.closed) { out.push({ list: [{ piece: c, back: false }], closed: true }); used.add(c); continue; }
    c.node = [nodeAt(c.pts[0].p), nodeAt(c.pts[c.pts.length - 1].p)];
    c.node[0].ends.push({ c, e: 0 }); c.node[1].ends.push({ c, e: 1 });
  }
  if (nodes.some((n) => n.ends.length > 2)) fail('nurbs.err.trim_branches');
  const walk = (c, e) => {
    const list = [], start = c.node[e];
    for (;;) {
      used.add(c); list.push({ piece: c, back: e === 1 });
      const n = c.node[1 - e];
      if (n === start) return { list, closed: true };
      const next = n.ends.find((x) => !used.has(x.c));
      if (!next) return { list, closed: false };
      ({ c, e } = next);
    }
  };
  for (const n of nodes) if (n.ends.length === 1 && !used.has(n.ends[0].c)) out.push(walk(n.ends[0].c, n.ends[0].e));
  for (const c of pieces) if (!used.has(c)) out.push(walk(c, 0));
  return out;
}

/** The chain's stretches on each face of `side`, as open paths ending on the face's border (or one closed path). */
function facePaths(side, other, chain, tol, join) {
  const key = side.key, face = (c) => (key === 'a' ? c.i : c.j);
  let parts = chain.list.map((x) => ({ x, f: face(x.piece), pts: x.back ? x.piece.pts.slice().reverse() : x.piece.pts }));
  if (chain.list.length === 1 && chain.list[0].piece.closed) return { paths: [{ face: parts[0].f, path: parts[0].pts.map((q) => q[key].slice()), closed: true }], carried: 0 };
  if (chain.closed) {   // start where the line enters a face, so a face's stretch is not cut in two
    const k = parts.findIndex((q, i) => q.f !== parts[(i + parts.length - 1) % parts.length].f);
    if (k > 0) parts = [...parts.slice(k), ...parts.slice(0, k)];
  }
  const groups = [];
  for (const q of parts) { const g = groups[groups.length - 1]; if (g && g[0].f === q.f) g.push(q); else groups.push([q]); }
  const total = chain.list.reduce((n, x) => n + long3(x.piece.pts), 0);
  let carried = 0;
  const paths = groups.map((g, gi) => {
    const i = g[0].f, P = side.faces[i], path = [];
    for (const q of g) for (const pt of q.pts.slice(path.length ? 1 : 0)) path.push(pt[key].slice());
    for (let k = 1; k < path.length; k++) if ((P.W.cu && Math.abs(path[k][0] - path[k - 1][0]) > P.du / 2) || (P.W.cv && Math.abs(path[k][1] - path[k - 1][1]) > P.dv / 2)) fail('nurbs.err.trim_seam', { n: side.n });
    if (chain.closed && groups.length === 1) return { face: i, path, closed: true };
    for (const e of [0, 1]) {
      const end = e ? path.length - 1 : 0, b = onBorder(P, path[end]);
      const chainEnd = !chain.closed && (e ? gi === groups.length - 1 : gi === 0);
      if (b.d <= join) {
        if (b.hole) fail('nurbs.err.trim_crosses_hole', { n: side.n });
        if (chainEnd && !onFree(side, i, b.uv, join)) fail('nurbs.err.trim_not_across', { n: side.n });
        path[end] = b.uv;
        continue;
      }
      if (!chainEnd) fail('nurbs.err.trim_not_across', { n: side.n });
      // the line ends inside this face: only where the other sheet itself ends (never at one of its joins) is it carried straight on
      const part = e ? g[g.length - 1] : g[0], last = e ? part.pts[part.pts.length - 1] : part.pts[0];
      const c = part.x.piece, oi = key === 'a' ? c.j : c.i, ok = onBorder(other.faces[oi], last[other.key]);
      if (ok.d <= join && !onFree(other, oi, ok.uv, join)) fail('nurbs.err.trim_not_across', { n: side.n });
      const leg = part.pts.map((q) => q[key]);
      const a = e ? leg[0] : leg[leg.length - 1], z = e ? leg[leg.length - 1] : leg[0];
      const len = Math.hypot((z[0] - a[0]) / P.du, (z[1] - a[1]) / P.dv);
      if (!(len > ON) || leg.some((p) => nearSeg(P, p, a, z).d > 1e-6 * Math.max(len, 0.01))) fail('nurbs.err.trim_not_across', { n: side.n });
      const to = reach(P, path[end], [z[0] - a[0], z[1] - a[1]]);
      if (!to || !onFree(side, i, to, join)) fail('nurbs.err.trim_not_across', { n: side.n });
      const gap = V.dist(at3(P, path[end]), at3(P, to));
      if (!(gap <= CARRY * total * (1 + 1e-9))) fail('nurbs.err.trim_not_across', { n: side.n });
      carried = Math.max(carried, gap);
      if (e) path.push(to); else path.unshift(to);
    }
    return { face: i, path, closed: false };
  });
  return { paths, carried };
}

/** A region { outer, holes } cut along a path: the two regions. */
function split(P, R, path, closed) {
  const clamp = (p) => [Math.min(P.ub, Math.max(P.ua, p[0])), Math.min(P.vb, Math.max(P.va, p[1]))];
  if (closed) {
    const L = path.map(clamp), inL = (h) => inPoly(L, h[0][0], h[0][1]);
    return [{ outer: L, holes: R.holes.filter(inL) }, { outer: R.outer, holes: [...R.holes.filter((h) => !inL(h)), L] }];
  }
  const B = R.outer, n = B.length;
  const place = (p) => { const h = loopDist(P, B, p); if (h.d > 1e-5) fail('nurbs.err.trim_branches'); return { s: h.i + h.t, p: uvLerp(B, h) }; };
  const e0 = place(path[0]), e1 = place(path[path.length - 1]);
  const line = [e0.p, ...path.slice(1, -1).map(clamp), e1.p];
  return [1, -1].map((dir) => {   // the border from the path's end back to its start, one way round and the other
    const out = [], gap = dir > 0 ? (((e0.s - e1.s) % n) + n) % n : (((e1.s - e0.s) % n) + n) % n;
    let k = dir > 0 ? Math.floor(e1.s) + 1 : Math.ceil(e1.s) - 1;
    for (let i = 0; i <= n; i++, k += dir) {
      if (!(dir * (k - e1.s) < gap)) break;
      out.push(B[((k % n) + n) % n]);
    }
    const outer = [...line, ...out];
    return { outer, holes: R.holes.filter((h) => h.every((p) => inPoly(outer, p[0], p[1]))) };
  });
}
const holds = (R, p) => inPoly(R.outer, p[0], p[1]) && !R.holes.some((h) => inPoly(h, p[0], p[1]));

/** A region as a trim of its surface, checked as every other trim is. */
export function trimOf(P, R, n) {
  let t = null;
  const whole = R.outer === P.rect;
  try {
    if (!whole) t = TR.addLoop(P.s, t, R.outer);
    for (const h of R.holes) t = TR.addLoop(P.s, t, h, { hole: true });
  } catch (e) {
    if (e.code === 'nurbs.err.trim_self' || e.code === 'nurbs.err.trim_outside') fail(P.holes.length ? 'nurbs.err.trim_crosses_hole' : 'nurbs.err.trim_not_across', { n });
    if (e.code === 'nurbs.err.trim_loop') fail('nurbs.err.trim_pick_off', { n });
    throw e;
  }
  return t ? TR.cleanTrim(t, P.s) : null;
}

/** One sheet cut along its face paths: per face the trims of what stays on the picked side. */
function cutSheet(side, paths, pick, tol, join) {
  const regions = side.faces.map((P) => [{ outer: P.outer, holes: P.holes, cut: false }]);
  const thinned = paths.map((q) => {
    const P = side.faces[q.face];
    return { ...q, path: thin(P, q.path, q.closed, tol, Math.max(16, TR.MAX_LOOP_POINTS - (q.closed ? 0 : P.outer.length + 2))) };
  });
  for (const q of thinned) {
    const P = side.faces[q.face], list = regions[q.face], L = q.path;
    const a = L[Math.floor((L.length - 1) / 2)], b = L[Math.floor((L.length - 1) / 2) + 1];
    const mid = q.closed ? null : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const k = q.closed ? list.findIndex((R) => holds(R, L[0])) : list.findIndex((R) => holds(R, mid) && [L[0], L[L.length - 1]].every((p) => loopDist(P, R.outer, p).d <= 1e-5));
    if (k < 0) fail('nurbs.err.trim_branches');
    list.splice(k, 1, ...split(P, list[k], L, q.closed).map((R) => ({ ...R, cut: true })));
  }
  // join the regions over the shared edges
  const all = [], start = [];
  regions.forEach((list) => { start.push(all.length); for (const R of list) all.push(R); });
  const up = all.map((_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const regionAt = (f, uv) => {
    const list = regions[f];
    if (list.length === 1) return start[f];
    let best = 0, d = Infinity;
    list.forEach((R, k) => { for (const L of [R.outer, ...R.holes]) { const h = loopDist(side.faces[f], L, uv); if (h.d < d) { d = h.d; best = k; } } });
    return start[f] + best;
  };
  const crossings = [];
  for (const q of thinned) if (!q.closed) for (const p of [q.path[0], q.path[q.path.length - 1]]) crossings.push(at3(side.faces[q.face], p));
  for (const e of side.info.shared) {
    const it = side.items[e.a], P = side.faces[e.b];
    const at = (t) => S.point(it.surface, ...pieceUV(it, e.piece, t));
    const cuts = [e.t0, e.t1];
    for (const c of crossings) {   // where the line meets this edge, as the edge's own parameter
      let best = e.t0, d = Infinity, h = (e.t1 - e.t0) / 64;
      for (let k = 0; k <= 64; k++) { const x = V.dist(at(e.t0 + h * k), c); if (x < d) { d = x; best = e.t0 + h * k; } }
      for (let r = 0; r < 30; r++, h /= 2) for (const t of [best - h / 2, best + h / 2]) { if (t < e.t0 || t > e.t1) continue; const x = V.dist(at(t), c); if (x < d) { d = x; best = t; } }
      if (d <= join) cuts.push(best);
    }
    cuts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < cuts.length; k++) {
      if (V.dist(at(cuts[k]), at(cuts[k + 1])) <= join && V.dist(at(cuts[k]), at((cuts[k] + cuts[k + 1]) / 2)) <= join) continue;
      const t = (cuts[k] + cuts[k + 1]) / 2, uv = pieceUV(it, e.piece, t), r = S.closestPoint(P.s, at(t));
      if (r.d > join) continue;
      const i = regionAt(e.a, uv), j = regionAt(e.b, [r.u, r.v]);
      up[root(i)] = root(j);
    }
  }
  const P0 = side.faces[pick.face];
  if (!pick.uv || !shown(P0, pick.uv)) fail('nurbs.err.trim_pick_off', { n: side.n });
  const k0 = regions[pick.face].findIndex((R) => holds(R, pick.uv));
  if (k0 < 0) fail('nurbs.err.trim_pick_off', { n: side.n });
  const kept = root(start[pick.face] + k0);
  // the line must really part what is kept from what is dropped
  for (const q of thinned) {
    const P = side.faces[q.face], L = q.path, m = Math.floor((L.length - 1) / 2), a = L[m], b = L[(m + 1) % L.length];
    const dx = (b[0] - a[0]) / P.du, dy = (b[1] - a[1]) / P.dv, l = Math.hypot(dx, dy) || 1;
    const sides = [1, -1].map((s) => [(a[0] + b[0]) / 2 - s * (dy / l) * 2e-6 * P.du, (a[1] + b[1]) / 2 + s * (dx / l) * 2e-6 * P.dv])
      .map((p) => regions[q.face].findIndex((R) => holds(R, p))).map((k) => k >= 0 && root(start[q.face] + k) === kept);
    if (sides[0] && sides[1]) fail('nurbs.err.trim_not_across', { n: side.n });
  }
  return regions.map((list, f) => {
    const stay = list.filter((_, k) => root(start[f] + k) === kept);
    if (stay.length === 1 && !stay[0].cut) return { face: f, trims: [side.items[f].trim || null], same: true };
    return { face: f, trims: stay.map((R) => trimOf(side.faces[f], R, side.n)) };
  });
}

export function trimSheets(facesA, facesB, { pickA, pickB = null, tol = 0.01, joinA = 0, joinB = 0 } = {}) {
  if (!pickA) fail('nurbs.err.trim_pick_off', { n: 1 });
  const t = tol > 0 ? tol : 0.01, near = Math.max(0.05, t), join = Math.max(0.05, t * 5, joinA * 1.01, joinB * 1.01);
  const A = sheetSide(facesA, 'a', 1, Math.max(near, joinA)), B = sheetSide(facesB, 'b', 2, Math.max(near, joinB));   // MW.1723: a stitched sheet joins within its own tolerance
  alongJoins(A, B, t); alongJoins(B, A, t);
  const boxB = facesB.map((it) => boxOf(it.surface));
  let pieces = [];
  facesA.forEach((fa, i) => facesB.forEach((fb, j) => {
    const ba = boxOf(fa.surface), bb = boxB[j];
    if (apart(ba, bb, join)) return;
    // two faces that only meet in one plane of space, each reaching away from it, can touch there but not cross
    if ([0, 1, 2].some((k) => ba.hi[k] - ba.lo[k] > join && bb.hi[k] - bb.lo[k] > join && Math.min(ba.hi[k], bb.hi[k]) - Math.max(ba.lo[k], bb.lo[k]) <= join)) return;
    const Pa = A.faces[i], Pb = B.faces[j];
    let found;
    try { found = X.intersect(fa.surface, fb.surface, { chord: Math.min(X.CHORD_REL * Math.max(Pa.W.size, Pb.W.size), t * 0.1) }); } catch (e) {
      if (e instanceof Refuse) fail(WHY[e.why] || 'nurbs.err.trim_close');
      throw e;
    }
    for (const line of found.curves) {
      const pts = line.pts.map((q) => ({ p: q.p, a: q.a.slice(), b: q.b.slice(), T: q.T }));
      bringIn(Pa, pts); if (pickB || Pb.trim) bringIn(Pb, pts);
      for (const c of clip({ pts, closed: line.closed }, [Pa, Pb])) if (c.pts.length > 1 && long3(c.pts) > join) pieces.push({ ...c, i, j });
    }
  }));
  if (!pieces.length) fail('nurbs.err.trim_no_crossing');
  let lines = chains(pieces, join);
  const cuts = pickB ? [[A, B, pickA], [B, A, pickB]] : [[A, B, pickA]];
  if (lines.length > 1) {
    for (const [side] of cuts) for (const c of pieces) {
      const P = side.faces[side.key === 'a' ? c.i : c.j];
      if (!c.closed && P.holes.length && [c.pts[0], c.pts[c.pts.length - 1]].some((q) => { const b = onBorder(P, q[side.key]); return b.hole && b.d <= join; })) fail('nurbs.err.trim_crosses_hole', { n: side.n });
    }
    if (pickB) fail('nurbs.err.trim_many_lines', { n: lines.length });
    const at = at3(A.faces[pickA.face], pickA.uv);
    const far = (l) => Math.min(...l.list.flatMap((x) => x.piece.pts.map((q) => V.dist(q.p, at))));
    lines = [lines.reduce((a, b) => (far(b) < far(a) ? b : a))];
  }
  const line = lines[0];
  // everything is worked out before anything is returned: a refusal leaves every surface as it was
  const worked = cuts.map(([side, other, pick]) => {
    const fp = facePaths(side, other, line, t, join);
    return { carried: fp.carried, faces: cutSheet(side, fp.paths, pick, t * 0.05, join) };
  });
  let dev = 0, points = 0;
  const curves = line.list.map(({ piece }) => {
    const f = X.fit(A.faces[piece.i].W, B.faces[piece.j].W, piece.pts, { closed: piece.closed, tol: Math.min(t, 0.001) });
    dev = Math.max(dev, f.dev); points += piece.pts.length;
    return f.curve;
  });
  const curve = curves.length > 1 ? C.join(curves, join) : curves[0];
  const areaOf = (side, faces) => faces.reduce((n, f) => n + f.trims.reduce((m, tr) => m + TR.area(side.faces[f.face].s, tr, { tol: 0.005, hair: 1e-10 }), 0), 0);
  return {
    a: worked[0].faces, b: pickB ? worked[1].faces : null, curve, closed: line.closed,
    report: {
      length: C.arcLength(curve), dev, points, carried: Math.max(0, ...worked.map((w) => w.carried)),
      areaA: areaOf(A, worked[0].faces), areaB: pickB ? areaOf(B, worked[1].faces) : areaOf(B, facesB.map((it, f) => ({ face: f, trims: [it.trim || null] }))),
    },
  };
}
