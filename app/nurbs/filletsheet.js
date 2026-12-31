/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * filletsheet.js — cc-nurbs (MW.1671): a rolling-ball fillet between two surfaces that are not faces of one solid, carried on over
 * the faces that join them smoothly, with each crossed face trimmed back (no Boolean). DOM-free, written from the plain definitions.
 *
 *   filletBetween(items, ia, ib, { radius, pickA: [u, v], pickB: [u, v], flipA, flipB, carry, trim: 'both'|'a'|'b'|'none', one, tol })
 *     items: the loose surfaces that may take part [{ id, name, surface, trim? }]; ia / ib: the two picked ones.
 *     → { strips: [surface], cuts: [{ index, trim }], drop: [index], report }
 *
 * The ball's centre keeps distance r from both surfaces, on the chosen side of each. The side of one surface is the side on which the
 * other surface was clicked; Flip turns it. The centre line is marched: each step is the ball in the plane square to the line, solved
 * on the exact surfaces (blend.js rollingBall). When a touch point runs off its face onto a face that joins it smoothly (normals
 * within CHAIN_DEGREES) the march goes on there; the place is found by halving and becomes a station both faces share.
 *
 * A face closed on itself (a pipe) is cut on both sides of its seam. A face the touch line does not part in two, or whose cut would end
 * on the edge of a hole, is left whole: report.notes names it.
 *
 * Errors (NurbsError nurbs.err.*): fb_radius, fb_same, fb_none {radius}, fb_tight {name, radius}
 * Stops (report.stops, not errors): crease {name, other, angle}, tight {name, radius}, edge (a free edge: the plain end).
 */
import * as C from './curve.js';
import * as S from './surface.js';
import * as V from './vec.js';
import * as K from './construct.js';
import * as TR from './trim.js';
import { sheetOf, pieceUV } from './sheet.js';
import { rollingBall, arcIn, CHAIN_DEGREES } from './blend.js';
import { cutPath, inPoly, loopDist, patch, reach } from './mutual.js';
import { wrap } from './ssi.js';

const { fail } = C;
const DEG = 180 / Math.PI;
const MAX_STEPS = 4000;
const MAX_STATIONS = 257;
const round = (x, k = 1e4) => Math.round(x * k) / k;
const nameOf = (it) => it.name || it.id || '';

const boxOf = (s) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const row of s.cvs) for (const c of (Array.isArray(row[0]) ? row : [row])) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c[k]); hi[k] = Math.max(hi[k], c[k]); }
  return { lo, hi };
};

/** How two surfaces meet along edges: { angle (deg, worst), sense (±1 of the normals), parts: [3D polylines of the shared edge] } | null. */
function joinOf(a, b, tol = 0.05) {
  let sh;
  try { sh = sheetOf([a, b], { tol }); } catch { return null; }
  if (!sh.shared.length) return null;
  const items = [a, b];
  return {
    angle: sh.angle, sense: sh.neighbours[0][0].sense,
    parts: sh.shared.map((e) => Array.from({ length: 33 }, (_, k) => S.point(items[e.a].surface, ...pieceUV(items[e.a], e.piece, e.t0 + (e.t1 - e.t0) * k / 32)))),
  };
}

/** The faces of one side: the picked one and, when carrying on, everything joined to it smoothly. Creased neighbors are kept to say so. */
function sideOf(items, start, other, carry, joinTol = null) {
  const flip = new Map([[start, 1]]), links = new Map(), creases = new Map(), queue = [start];
  const boxes = items.map((it) => boxOf(it.surface));
  const touch = (i, j) => [0, 1, 2].every((k) => boxes[i].lo[k] <= boxes[j].hi[k] + 0.05 && boxes[j].lo[k] <= boxes[i].hi[k] + 0.05);
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    links.set(i, links.get(i) || []); creases.set(i, creases.get(i) || []);
    for (let j = 0; j < items.length; j++) {
      if (j === i || j === other || !touch(i, j)) continue;
      const jn = joinOf(items[i], items[j], joinTol?.(i, j) || 0.05);   // MW.1723: two faces of one stitched sheet join within its tolerance
      if (!jn) continue;
      if (jn.angle > CHAIN_DEGREES) { creases.get(i).push({ face: j, angle: jn.angle, parts: jn.parts }); continue; }
      links.get(i).push({ face: j, parts: jn.parts });
      if (!flip.has(j) && carry) { flip.set(j, flip.get(i) * jn.sense); queue.push(j); }
    }
  }
  return { flip, links, creases };
}

const segDist = (p, a, b) => { const d = V.sub(b, a), l = V.dot(d, d), t = l > 0 ? Math.min(1, Math.max(0, V.dot(V.sub(p, a), d) / l)) : 0; return V.dist(p, V.add(a, V.mul(d, t))); };
const polyDist = (p, L) => { let d = Infinity; for (let i = 0; i + 1 < L.length; i++) d = Math.min(d, segDist(p, L[i], L[i + 1])); return d; };

/** Is (u, v) on the shown part of the face (the border counts)? */
function shownAt(it, uv) {
  if (!it.trim) return true;
  if (TR.contains(it.surface, it.trim, uv[0], uv[1])) return true;
  const p = S.point(it.surface, uv[0], uv[1]);
  return [...(it.trim.outer ? [it.trim.outer] : []), ...it.trim.holes].some((L) => polyDist(p, [...L, L[0]].map((q) => S.point(it.surface, q[0], q[1]))) < 1e-4);
}
/** Distance in mm from a place on a face to its border (patch edges or loops). */
function toBorder(it, p) {
  const s = it.surface;
  let loops = [];
  if (it.trim) loops = [...(it.trim.outer ? [it.trim.outer] : []), ...it.trim.holes].map((L) => [...L, L[0]].map((q) => S.point(s, q[0], q[1])));
  if (!it.trim || !it.trim.outer) loops.push(...S.EDGES.map((e) => { const q = S.edgeParams(s, e); return Array.from({ length: 33 }, (_, k) => S.point(s, ...S.edgeUV(s, e, q.a + (q.b - q.a) * k / 32))); }));
  return loops.reduce((d, L) => Math.min(d, polyDist(p, L)), Infinity);
}
/** The largest radius that fits the face's bend toward the ball side (sampled): Infinity when it never bends toward it. */
function bendRadius(it, sign) {
  const [ua, ub] = S.domainU(it.surface), [va, vb] = S.domainV(it.surface);
  let k = 0;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
    const u = ua + (ub - ua) * (i + 0.5) / 13, v = va + (vb - va) * (j + 0.5) / 13;
    if (!shownAt(it, [u, v])) continue;
    const c = S.curvature(it.surface, u, v);
    k = Math.max(k, c.k1 * sign, c.k2 * sign);
  }
  return k > 1e-12 ? 1 / k : Infinity;
}

/** Strips with the same section knots, end to end along v, as one surface (a triple knot at each join); null when the ends differ. */
function joinStrips(list, tol) {
  const F = list[0].s, deg = F.degV;
  if (list.some((q) => q.s.degV !== deg || q.s.degU !== F.degU || q.s.cvs.length !== F.cvs.length)) return null;
  const total = list.reduce((n, q) => n + q.len, 0);
  const cvs = F.cvs.map(() => []), w = F.cvs.map(() => []);
  const knotsV = new Array(deg + 1).fill(0);
  let done = 0;
  for (const [k, q] of list.entries()) {
    const sf = q.s, a = sf.knotsV[deg], b = sf.knotsV[sf.cvs[0].length];
    const at = (x) => (done + q.len * (x - a) / (b - a)) / total;
    for (let i = 0; i < cvs.length; i++) {
      const row = sf.cvs[i], wr = sf.w ? sf.w[i] : row.map(() => 1);
      let from = 0;
      if (k) {
        const last = cvs[i][cvs[i].length - 1];
        if (V.dist(last, row[0]) > tol || Math.abs(w[i][w[i].length - 1] - wr[0]) > 1e-6) return null;
        cvs[i][cvs[i].length - 1] = V.lerp(last, row[0], 0.5);
        from = 1;
      }
      for (let j = from; j < row.length; j++) { cvs[i].push(row[j].slice()); w[i].push(wr[j]); }
    }
    for (let j = deg + 1; j < sf.cvs[0].length; j++) knotsV.push(at(sf.knotsV[j]));
    done += q.len;
    for (let m = 0; m < (k === list.length - 1 ? deg + 1 : deg); m++) knotsV.push(k === list.length - 1 ? 1 : done / total);
  }
  return S.cleanSurface({ degU: F.degU, degV: deg, knotsU: F.knotsU.slice(), knotsV, cvs, w });
}

/** Which side of each picked surface the ball goes on: the side on which the other one was clicked; Flip turns it. With arrows for the view. */
export function ballSides(itA, itB, { pickA = null, pickB = null, flipA = false, flipB = false, size = 0 } = {}) {
  const centreUV = (s) => { const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s); return [(ua + ub) / 2, (va + vb) / 2]; };
  const uvA = pickA || centreUV(itA.surface), uvB = pickB || centreUV(itB.surface);
  const P3A = S.point(itA.surface, ...uvA), P3B = S.point(itB.surface, ...uvB);
  const scale = size || Math.max(S.size(itA.surface), S.size(itB.surface));
  const sign = (it, p) => { const s = it.surface, f = S.closestPoint(s, p); return V.dot(V.sub(p, f.point), S.normal(s, f.u, f.v)) < -1e-6 * scale ? -1 : 1; };
  const sigA = sign(itA, P3B) * (flipA ? -1 : 1), sigB = sign(itB, P3A) * (flipB ? -1 : 1);
  const arrow = (it, uv, p, sig) => ({ from: p, dir: V.mul(V.norm(S.normal(it.surface, ...uv)), sig), length: scale * 0.12 });
  return { sigA, sigB, P3A, P3B, arrows: [arrow(itA, uvA, P3A, sigA), arrow(itB, uvB, P3B, sigB)] };
}

/** The two directions of a surface's parameters: is it closed on itself that way (on), where they start and how far they run. */
const turnsOf = (s) => { const W = wrap(s); return [[W.cu, W.du], [W.cv, W.dv]].map(([on, [a, b]]) => ({ on, lo: a, span: b - a })); };
/** A path in (u, v) unrolled: each point is taken on the side of the seam nearest the one before it. */
function unrolled(dirs, path) {
  const q = path.map((p) => p.slice());
  dirs.forEach(({ on, span }, d) => { if (on) for (let i = 1; i < q.length; i++) q[i][d] += span * Math.round((q[i - 1][d] - q[i][d]) / span); });
  return q;
}
/**
 * A path in (u, v) split where it runs over the seam of a closed surface, so that every piece lies within the parameter range and ends
 * on the seam: [{ uv, closed, ids: which point of the path each one is (-1 = a place on the seam) }]. Without a seam it is one piece.
 */
function seamPieces(s, path, closed) {
  const dirs = turnsOf(s), N = path.length, all = path.map((_, i) => i);
  if (!dirs.some((x) => x.on)) return [{ uv: path, closed, ids: all }];
  const turn = (p, d) => { const x = (p[d] - dirs[d].lo) / dirs[d].span; return Math.abs(x - Math.round(x)) < 1e-9 ? null : Math.floor(x); };   // null = on the seam
  const first = closed ? Math.max(0, path.findIndex((p) => dirs.every((x, d) => !x.on || turn(p, d) !== null))) : 0;   // a loop is read from a point off the seam
  const ids = [...all.slice(first), ...all.slice(0, closed ? first + 1 : 0)], q = unrolled(dirs, ids.map((i) => path[i])), last = q.length - 1;
  const cuts = [];   // places on the path: a point's number, and the share of the step after it
  dirs.forEach(({ on, lo, span }, d) => {
    if (on) for (let from = 0, i = 1; i <= last; i++) {
      const a = turn(q[from], d), b = turn(q[i], d);
      if (b === null) continue;
      if (a !== null && a !== b) cuts.push(i > from + 1 ? from + 1 : from + (lo + span * Math.max(a, b) - q[from][d]) / (q[i][d] - q[from][d]));
      from = i;
    }
  });
  cuts.sort((x, y) => x - y);
  const home = (list) => {   // back into the range by whole turns
    dirs.forEach(({ on, lo, span }, d) => {
      const by = on ? span * Math.floor((list.reduce((n, p) => n + p[d], 0) / list.length - lo) / span) : 0;
      for (const p of list) p[d] = Math.min(lo + span, Math.max(lo, p[d] - by));
    });
    return list;
  };
  if (closed && !cuts.length) return [{ uv: home(q.slice(0, -1)), closed, ids: ids.slice(0, -1) }];
  const point = (i) => (i <= last ? q[i].slice() : q[i - last].map((c, d) => c + q[last][d] - q[0][d])), idOf = (i) => ids[i <= last ? i : i - last];
  const place = (x) => { const i = Math.floor(x), f = x - i, a = point(i); return f < 1e-9 ? a : V.lerp(a, point(i + 1), f); };
  const ends = closed ? [...cuts, cuts[0] + last] : [0, ...cuts, last], out = [];
  for (let k = 0; k + 1 < ends.length; k++) {
    const a = ends[k], b = ends[k + 1], inner = [];
    for (let i = Math.floor(a + 1e-9) + 1; i < b - 1e-9; i++) inner.push(i);
    const uv = home([place(a), ...(inner.length ? inner.map(point) : [place((a + b) / 2)]), place(b)]);
    if (uv.length < 5 && uv.reduce((n, p, i) => (i ? n + V.dist(S.point(s, ...p), S.point(s, ...uv[i - 1])) : 0), 0) < 1e-3) continue;   // it only grazes the seam
    out.push({ uv, closed: false, ids: [closed || k ? -1 : 0, ...(inner.length ? inner : [Math.round((a + b) / 2)]).map(idOf), closed || k + 2 < ends.length ? -1 : N - 1] });
  }
  return out;
}
/** The way an open path runs past its end (e = 1) or its start (e = 0), in (u, v). */
const onward = (uv, e) => { const n = Math.min(uv.length, 6), at = e ? uv[uv.length - 1] : uv[0], back = e ? uv[uv.length - n] : uv[n - 1]; return [at[0] - back[0], at[1] - back[1]]; };
/** An open path on a closed face whose two ends, carried straight on, meet each other on the shown part (a post half on a plate): the points still missing, or null. */
function comesRound(it, uv, near) {
  const s = it.surface, dirs = turnsOf(s);
  const inside = (p) => p.map((c, d) => (dirs[d].on ? c - dirs[d].span * Math.floor((c - dirs[d].lo) / dirs[d].span) : c));
  for (const d of [0, 1]) {
    const { on, span } = dirs[d], o = dirs[1 - d];
    if (!on) continue;
    const q = unrolled(dirs, uv), end = q[q.length - 1], out = onward(q, 1), back = onward(q, 0), way = Math.sign(out[d]), to = q[0].slice();
    to[d] += way * span * Math.ceil(way * (end[d] - to[d]) / span);
    const gap = to[d] - end[d];
    if (!(way * gap > 1e-9 * span && way * back[d] < 0)) continue;
    const line = (from, dir) => (x) => { const k = (x - from[d]) / dir[d]; return [from[0] + dir[0] * k, from[1] + dir[1] * k]; }, go = line(end, out), come = line(to, back);
    const apart = (x) => come(x)[1 - d] - go(x)[1 - d], f = apart(end[d]) / (apart(end[d]) - apart(to[d]));   // the share of the way at which the two lines cross
    const close = (p, w) => V.dist(S.point(s, ...inside(p)), S.point(s, ...inside(w))) <= near;
    const via = f > 0 && f < 1 ? go(end[d] + gap * f) : close(go(to[d]), to) && close(come(end[d]), end) ? V.lerp(end, to, 0.5) : null;
    if (!via || !(o.on || (via[1 - d] >= o.lo && via[1 - d] <= o.lo + o.span))) continue;
    const leg = (a, b) => Array.from({ length: 31 }, (_, i) => V.lerp(a, b, (i + 1) / 32)), rest = [...leg(end, via), via, ...leg(via, to)].map(inside);
    if (rest.every((p) => shownAt(it, p))) return rest;
  }
  return null;
}
/** Does the border of this trim still run along the touch line (within `near` mm)? Not where one end's stretch was carried on over the line itself. */
function follows(s, trim, touch, near) {
  const loops = [...(trim.outer ? [trim.outer] : []), ...trim.holes], step = Math.max(1, Math.floor(touch.length / 128));
  return touch.every((uv, i) => {
    if (i % step) return true;
    const D = S.derivs(s, uv[0], uv[1], 1), mm = { du: 1 / V.len(D[1][0]), dv: 1 / V.len(D[0][1]) };   // distances in mm at this place
    return loops.some((L) => loopDist(mm, L, uv).d <= near);
  });
}
/** Would this trim end a closed face along its seam, for more than `near` mm, where the face ran on before? Then the line did not part it. */
function endsOnSeam(it, trim, near) {
  const s = it.surface, dirs = turnsOf(s), loops = [it.trim, trim].flatMap((tr) => (tr ? [...(tr.outer ? [tr.outer] : []), ...tr.holes] : []));
  return dirs.some(({ on, lo, span }, d) => {
    if (!on) return false;
    const o = dirs[1 - d], sides = [lo + span * 1e-8, lo + span * (1 - 1e-8)], marks = [o.lo, o.lo + o.span];   // just inside the seam, and where the loops cross there
    const at = (c, x) => (d ? [x, c] : [c, x]), has = (tr, c, x) => TR.contains(s, tr, ...at(c, x));
    for (const c of sides) for (const L of loops) L.forEach((p, i) => { const q = L[(i + 1) % L.length]; if (p[d] > c !== q[d] > c) marks.push(p[1 - d] + (q[1 - d] - p[1 - d]) * (c - p[d]) / (q[d] - p[d])); });
    marks.sort((x, y) => x - y);
    return marks.some((x, i) => {
      if (!i) return false;
      const m = (marks[i - 1] + x) / 2, [P, M, Q] = [marks[i - 1], m, x].map((y) => S.point(s, ...at(sides[0], y)));
      return V.dist(P, M) + V.dist(M, Q) > near && sides.every((c) => has(it.trim, c, m)) && has(trim, sides[0], m) !== has(trim, sides[1], m);
    });
  });
}

export function filletBetween(items, ia, ib, { radius = 5, pickA = null, pickB = null, flipA = false, flipB = false, carry = true, trim = 'both', one = false, tol = 0.01, joinTol = null } = {}) {
  const r = Number(radius);
  if (!(r > 1e-4 && r < 1e5)) fail('nurbs.err.fb_radius');
  if (ia === ib || !items[ia] || !items[ib]) fail('nurbs.err.fb_same');
  const t = tol > 0 ? tol : 0.01;
  const sideA = sideOf(items, ia, ib, carry, joinTol), sideB = sideOf(items, ib, ia, carry, joinTol);
  for (const i of sideB.flip.keys()) if (sideA.flip.has(i)) fail('nurbs.err.fb_same');   // the two picks are one smooth sheet: no corner
  const boxes = [...sideA.flip.keys(), ...sideB.flip.keys()].map((i) => boxOf(items[i].surface));
  const size = V.dist([0, 1, 2].map((k) => Math.min(...boxes.map((b) => b.lo[k]))), [0, 1, 2].map((k) => Math.max(...boxes.map((b) => b.hi[k]))));

  const { sigA, sigB, P3A, P3B } = ballSides(items[ia], items[ib], { pickA, pickB, flipA, flipB, size });
  const sgn = (side, sig, i) => sig * side.flip.get(i);   // the ball side of member i, against its own surface normal

  // ---- one ball on a pair of faces
  const foot = (i, p) => { const f = S.closestPoint(items[i].surface, p); return [f.u, f.v]; };
  // the same place on the other side of the seam of a surface closed both ways (a ring): the search for a touch point stops there
  const across = (i, uv) => { const W = wrap(items[i].surface); return W.cu && W.cv ? uv.map((c, d) => { const [lo, hi] = d ? W.dv : W.du; return c === lo ? hi : c === hi ? lo : c; }) : uv; };
  function ball(a, b, E, T, gA, gB) {
    const A = items[a].surface, B = items[b].surface;
    const solve = (uvA, uvB) => rollingBall(A, B, E, T, r, 1, { uvA, uvB, sA: sgn(sideA, sigA, a), sB: sgn(sideB, sigB, b), size: Math.max(size, 1) });
    let got = solve(gA || foot(a, E), gB || foot(b, E));
    if (!got) return null;
    if (!got.okA || !got.okB) {
      const uvA = got.okA ? got.uvA : across(a, got.uvA), uvB = got.okB ? got.uvB : across(b, got.uvB);
      if (uvA.some((c, d) => c !== got.uvA[d]) || uvB.some((c, d) => c !== got.uvB[d])) { const q = solve(uvA, uvB); if (q && q.okA && q.okB) got = q; }
    }
    const nA = V.mul(S.normal(A, ...got.uvA), sgn(sideA, sigA, a)), nB = V.mul(S.normal(B, ...got.uvB), sgn(sideB, sigB, b));
    return { ...got, a, b, nA, nB, ok: got.okA && got.okB && shownAt(items[a], got.uvA) && shownAt(items[b], got.uvB) };
  }
  const tangentAt = (b, ref) => {
    let d = V.cross(b.nA, b.nB);
    if (V.len(d) < 1e-9) return null;   // the two faces are parallel there
    d = V.norm(d);
    return ref && V.dot(d, ref) < 0 ? V.mul(d, -1) : d;
  };

  // ---- the first ball: samples on a face of each side whose offsets nearly meet, then solved
  function seed() {
    const tries = [];
    const aList = [ia, ...[...sideA.flip.keys()].filter((i) => i !== ia)], bList = [ib, ...[...sideB.flip.keys()].filter((i) => i !== ib)];
    for (const [as, bs] of [[[ia], [ib]], [aList, bList]]) {
      for (const a of as) for (const b of bs) {
        const A = items[a].surface, [ua, ub] = S.domainU(A), [va, vb] = S.domainV(A), N = 16;
        const near = [];
        for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
          const uv = [ua + (ub - ua) * (i + 0.5) / (N + 1), va + (vb - va) * (j + 0.5) / (N + 1)];
          if (!shownAt(items[a], uv)) continue;
          const p = S.point(A, ...uv), n = V.mul(S.normal(A, ...uv), sgn(sideA, sigA, a)), c = V.add(p, V.mul(n, r));
          const fb = S.closestPoint(items[b].surface, c), nb = V.mul(S.normal(items[b].surface, fb.u, fb.v), sgn(sideB, sigB, b));
          const g = V.dot(V.sub(c, fb.point), nb) - r;
          near.push({ a, b, uv, uvB: [fb.u, fb.v], c, n, nb, score: Math.abs(g) + 0.02 * (V.dist(p, P3A) + V.dist(c, P3B)) });
        }
        near.sort((x, y) => x.score - y.score);
        for (const q of near.slice(0, 12)) {
          const T = V.cross(q.n, q.nb);
          if (V.len(T) < 1e-9) continue;
          const got = ball(q.a, q.b, q.c, V.norm(T), q.uv, q.uvB);
          if (got && got.ok) tries.push(got);
        }
      }
      if (tries.length) break;
    }
    if (!tries.length) return null;
    const near = (x) => V.dist(x.pA, P3A) + V.dist(x.pB, P3B);
    return tries.reduce((x, y) => (near(y) < near(x) ? y : x));
  }

  const first = seed();
  if (!first) {
    for (const [side, sig] of [[sideA, sigA], [sideB, sigB]]) for (const i of side.flip.keys()) {
      const m = bendRadius(items[i], sig * side.flip.get(i));
      if (m <= r) fail('nurbs.err.fb_tight', { name: nameOf(items[i]), radius: round(m * 0.999, 1000) });
    }
    fail('nurbs.err.fb_none', { radius: round(r) });
  }
  const bent = (b) => {   // the face of a ball that bends toward it more than the radius allows
    for (const [i, side, sig] of [[b.a, sideA, sigA], [b.b, sideB, sigB]]) {
      const m = bendRadius(items[i], sig * side.flip.get(i));
      if (m <= r * (1 + 1e-9)) return { name: nameOf(items[i]), radius: round(m * 0.999, 1000) };
    }
    return null;
  };
  const tight0 = bent(first);
  if (tight0) fail('nurbs.err.fb_tight', tight0);

  // ---- the march
  const H = Math.min(r * 0.4, Math.max(size * 0.015, r * 0.02));
  const stops = [];
  const next = (cur, T, h, a, b) => {
    const E = V.add(cur.c, V.mul(T, h));
    const got = ball(a, b, E, T, a === cur.a ? cur.uvA : null, b === cur.b ? cur.uvB : null);
    if (!got || !got.ok || V.dist(got.c, cur.c) > 4 * h + 1e-9) return null;
    return got;
  };
  const linked = (side, i) => (side.links.get(i) || []).map((l) => l.face).filter((j) => side.flip.has(j));
  const pairsAfter = (cur) => {
    const la = linked(sideA, cur.a), lb = linked(sideB, cur.b);
    return [...la.map((a) => [a, cur.b]), ...lb.map((b) => [cur.a, b]), ...la.flatMap((a) => lb.map((b) => [a, b]))];
  };
  /** Where a march ended: is it at a crease, or at a plain free edge? */
  function why(cur, T, h) {
    for (const [side, i, p] of [[sideA, cur.a, cur.pA], [sideB, cur.b, cur.pB]]) {
      const reach = Math.max(1e-3 * size, 0.05) + 0.5 * h;
      for (const c of side.creases.get(i) || []) if (c.parts.some((L) => polyDist(p, L) < reach)) return { why: 'crease', name: nameOf(items[i]), other: nameOf(items[c.face]), angle: round(c.angle, 100) };
    }
    return { why: 'edge' };
  }
  function march(start, T0) {
    const list = [start];
    let cur = start, T = T0, h = H, travel = 0;
    for (let step = 0; step < MAX_STEPS; step++) {
      let got = next(cur, T, h, cur.a, cur.b);
      if (got) {
        const Tn = tangentAt(got, T);
        if (Tn && V.angle(T, Tn) > 0.15 && h > H / 64) { h /= 2; continue; }
        // round to the start again?
        travel += V.dist(cur.c, got.c);
        if (travel > 4 * H && got.a === start.a && got.b === start.b && V.dot(V.sub(got.c, start.c), T0) >= -1e-9 && V.dot(V.sub(cur.c, start.c), T0) < 0 && V.dist(got.c, start.c) < 2 * H) {
          list.push({ ...start }); return { list, closed: true };
        }
        list.push(got); cur = got; if (Tn) T = Tn; h = Math.min(H, h * 1.5);
        continue;
      }
      // where does the pair we are on end?
      let lo = 0, hi = h, last = cur;
      for (let k = 0; k < 36; k++) { const m = (lo + hi) / 2, q = next(cur, T, m, cur.a, cur.b); if (q) { lo = m; last = q; } else hi = m; }
      if (lo > 1e-9 * size) { list.push(last); travel += V.dist(cur.c, last.c); }
      const Tl = tangentAt(last, T) || T;
      // is there a smooth neighbor to go on with?
      let on = null;
      for (const step2 of [1e-4, 1e-2, 0.25, 1]) {
        for (const [a, b] of pairsAfter(last)) {
          const q = next(last, Tl, H * step2, a, b);
          if (q) { on = q; break; }
        }
        if (on) break;
      }
      if (!on) {
        // a tight bend next door?
        for (const [a, b] of pairsAfter(last)) {
          const tight = bent({ a, b });
          if (tight && [[sideA, last.a, a, last.pA], [sideB, last.b, b, last.pB]].some(([side, i, j, p]) => i !== j && (side.links.get(i) || []).some((l) => l.face === j && l.parts.some((L) => polyDist(p, L) < H)))) { stops.push({ why: 'tight', ...tight }); return { list, closed: false }; }
        }
        stops.push(why(last, Tl, H));
        return { list, closed: false };
      }
      const tight = bent(on);
      if (tight) { stops.push({ why: 'tight', ...tight }); return { list, closed: false }; }
      // the shared place on the new faces: the same ball, its feet taken on them
      const jn = { ...last, a: on.a, b: on.b, uvA: on.a === last.a ? last.uvA : foot(on.a, last.pA), uvB: on.b === last.b ? last.uvB : foot(on.b, last.pB), joinOf: true };
      jn.pA = S.point(items[jn.a].surface, ...jn.uvA); jn.pB = S.point(items[jn.b].surface, ...jn.uvB);
      jn.nA = V.mul(S.normal(items[jn.a].surface, ...jn.uvA), sgn(sideA, sigA, jn.a)); jn.nB = V.mul(S.normal(items[jn.b].surface, ...jn.uvB), sgn(sideB, sigB, jn.b));
      list.push(jn);
      cur = jn; T = tangentAt(jn, Tl) || Tl; h = H / 4;
      if (travel > 4 * H && jn.a === start.a && jn.b === start.b && V.dist(jn.c, start.c) < 2 * H && V.dot(V.sub(start.c, jn.c), T) >= 0) { list.push({ ...start }); return { list, closed: true }; }
    }
    return { list, closed: false };
  }

  const T0 = tangentAt(first, null);
  if (!T0) fail('nurbs.err.fb_none', { radius: round(r) });
  const fwd = march(first, T0);
  let path = fwd.list, closed = fwd.closed;
  if (!closed) {
    const back = march(first, V.mul(T0, -1));
    path = [...back.list.slice(1).reverse(), ...fwd.list];
    closed = back.closed;
    if (closed) path = [...back.list].reverse().concat(fwd.list.slice(1));
  }

  // a closed run starts where two faces change, so no pair of faces is cut into two strips
  if (closed) {
    const loop = path.slice(0, -1), i = loop.findIndex((q, k) => k && (q.a !== loop[k - 1].a || q.b !== loop[k - 1].b));
    if (i > 0) path = [...loop.slice(i), ...loop.slice(0, i)];
    if (i > 0 && path[0].a === path[path.length - 1].a && path[0].b === path[path.length - 1].b) path.push(path[0]);
  }

  // ---- runs of one pair of faces
  const runs = [];
  for (const q of path) {
    const run = runs[runs.length - 1];
    if (run && run.a === q.a && run.b === q.b) run.list.push(q);
    else runs.push({ a: q.a, b: q.b, list: [q] });
  }
  for (let i = runs.length - 1; i >= 0; i--) {   // a run of one station is a touch; runs that meet share their end station
    if (runs[i].list.length > 1) continue;
    runs.splice(i, 1);
  }
  if (!runs.length) fail('nurbs.err.fb_none', { radius: round(r) });
  for (const run of runs) {
    let l = 0;
    run.at = run.list.map((q, i) => (i ? (l += V.dist(q.c, run.list[i - 1].c)) : 0));
    run.len = l;
  }
  const solveAt = (run, s) => {
    const L = run.list, at = run.at;
    if (s <= 0) return L[0];
    if (s >= run.len) return L[L.length - 1];
    let i = 0;
    while (i + 2 < L.length && at[i + 1] < s) i++;
    const f = (s - at[i]) / Math.max(1e-300, at[i + 1] - at[i]);
    if (f < 1e-9) return L[i];
    const E = V.lerp(L[i].c, L[i + 1].c, f), T = V.norm(V.sub(L[i + 1].c, L[i].c));
    const q = ball(run.a, run.b, E, T, L[i].uvA, L[i].uvB);
    return q || L[i];
  };

  // ---- the sections of one run, doubled until the lofted surface is within tol / 4 of the exact arcs half-way between them
  const angleOf = (b) => V.angle(V.sub(b.pA, b.c), V.sub(b.pB, b.c));
  const maxAng = Math.max(...runs.flatMap((q) => q.list.map(angleOf)));
  const pieces = maxAng < 0.6 * Math.PI ? 1 : maxAng < 1.2 * Math.PI ? 2 : 3;
  const section = (b) => {
    const x = V.sub(b.pA, b.c), y0 = V.sub(b.pB, b.c), yv = V.sub(y0, V.mul(V.norm(x), V.dot(y0, V.norm(x)))), ang = V.angle(x, y0);
    if (!(ang > 1e-6)) fail('nurbs.err.fb_none', { radius: round(r) });
    return arcIn(b.c, x, yv, r, ang, pieces);
  };
  for (const run of runs) {
    let n = Math.max(3, Math.min(64, Math.ceil(run.len / Math.max(t * 40, r * 0.6))));
    for (;;) {
      run.balls = Array.from({ length: n + 1 }, (_, i) => solveAt(run, run.len * i / n));
      run.secs = run.balls.map(section);
      run.ts = run.balls.map((_, i) => i / n);
      const closedRun = closed && runs.length === 1;
      let d0 = null, d1 = null, secs = run.secs;
      if (closedRun) {
        const cs = K.compatible(secs), Hc = cs.map((c) => C.hcvs(c)), dt = 2 / n;
        d0 = Hc[0].map((_, j) => V.mul(V.sub(Hc[1][j], Hc[n - 1][j]), 1 / dt).slice(0, 3)); d1 = d0; secs = cs;
      }
      else {   // the ends' own slopes, from two balls just inside: no flattening at a join of two faces
        const h = 1e-4, at = (x) => C.hcvs(section(solveAt(run, run.len * x)));
        const slope = (x, s) => { const p0 = at(x), p1 = at(x + s * h), p2 = at(x + 2 * s * h); return p0.map((q, j) => [0, 1, 2, 3].map((k) => s * (-3 * q[k] + 4 * p1[j][k] - p2[j][k]) / (2 * h))); };
        d0 = slope(0, 1); d1 = slope(1, -1);
      }
      run.surface = K.loft(secs, { degree: 3, params: run.ts, d0, d1 }).surface;
      let dev = 0, off = 0;
      const [ua, ub] = S.domainU(run.surface);
      for (let i = 0; i < n; i++) {
        const b = solveAt(run, run.len * (i + 0.5) / n), arc = section(b);
        for (const [u, nb] of [[ua, b.nA], [ub, b.nB]]) { const nf = S.normal(run.surface, u, (i + 0.5) / n); if (V.len(nf) > 0.5) off = Math.max(off, Math.min(V.angle(nf, nb), V.angle(nf, V.mul(nb, -1))) * DEG); }
        for (let j = 0; j <= 6; j++) dev = Math.max(dev, S.closestPoint(run.surface, C.point(arc, j / 6), { uv0: [ua + (ub - ua) * j / 6, (i + 0.5) / n] }).d);
      }
      run.dev = dev;
      if ((dev <= t / 4 && off <= 0.05) || 2 * n + 1 > MAX_STATIONS) break;
      n *= 2;
    }
  }

  // ---- one surface over all runs, when asked: the strips joined knot to knot (exact), if their shared sections agree within tol
  let strips = runs.map((q) => q.surface), single = strips.length === 1, oneTried = false;
  if (one && runs.length > 1) {
    oneTried = true;
    const whole = joinStrips(runs.map((q) => ({ s: q.surface, len: q.len })), t);
    if (whole) { strips = [whole]; single = true; }
  }

  // ---- what was built, measured: the touch lines against both faces, the radius
  let gapA = 0, gapB = 0, angle = 0, radiusErr = 0, len = 0;
  for (const run of runs) {
    len += run.len;
    const F = run.surface, [u0, u1] = S.domainU(F), n = run.balls.length - 1;
    for (let i = 0; i <= 2 * n; i++) {
      const b = i % 2 === 0 ? run.balls[i / 2] : solveAt(run, run.len * i / (2 * n)), v = i / (2 * n);
      for (const [u, idx, nb] of [[u0, run.a, b.nA], [u1, run.b, b.nB]]) {
        const p = S.point(F, u, v), f = S.closestPoint(items[idx].surface, p, { uv0: idx === run.a ? b.uvA : b.uvB });
        if (idx === run.a) gapA = Math.max(gapA, f.d); else gapB = Math.max(gapB, f.d);
        const nf = S.normal(F, u, v);
        if (V.len(nf) > 0.5) angle = Math.max(angle, Math.min(V.angle(nf, nb), V.angle(nf, V.mul(nb, -1))) * DEG);
      }
      const q = S.point(F, (u0 + u1) / 2, v);
      radiusErr = Math.max(radiusErr, Math.abs(V.dist(q, b.c) - r));
    }
  }

  // ---- the faces cut back along their piece of the touch line
  const notes = [];
  const cuts = [], drop = [];
  const touched = new Set();
  for (const [sideKey, side, sig, other, osig, sideI] of [['A', sideA, sigA, sideB, sigB, 0], ['B', sideB, sigB, sideA, sigA, 1]]) {
    const wanted = trim === 'both' || trim.toUpperCase() === sideKey;
    const uvKey = sideI ? 'uvB' : 'uvA', pKey = sideI ? 'pB' : 'pA', faceKey = sideI ? 'b' : 'a';
    const groups = [];
    for (const run of runs) {
      const n = run.balls.length - 1, fine = [];
      const m = Math.max(n * 4, Math.min(1024, Math.ceil(run.len / Math.max(r * 0.15, size * 0.004))));
      for (let i = 0; i <= m; i++) { const b = solveAt(run, run.len * i / m); fine.push(b); }
      const last = groups[groups.length - 1];
      if (last && last.face === run[faceKey]) last.list.push(...fine.slice(1)); else groups.push({ face: run[faceKey], list: fine });
    }
    if (closed && groups.length > 1 && groups[0].face === groups[groups.length - 1].face) { const tail = groups.pop(); groups[0].list = [...tail.list, ...groups[0].list.slice(1)]; }
    for (const g of groups) touched.add(g.face);
    if (!wanted) continue;
    const current = new Map(), along = new Map(), whole = new Set(), carried = new Set(), near = Math.max(0.05, t * 8);
    for (const g of groups) {
      const it = items[g.face], s = it.surface;
      const uv = g.list.map((q) => q[uvKey].slice());
      let ring = closed && groups.length === 1;
      if (ring) uv.pop();
      const balls = uv.length, rest = ring ? null : comesRound(it, uv, near);
      if (rest) { uv.push(...rest); ring = true; carried.add(g.face); }
      try {
        let have = current.has(g.face) ? current.get(g.face) : it.trim || null;
        const pieces = seamPieces(s, uv, ring);
        if (!pieces.length) fail('nurbs.err.trim_not_across', { n: sideI + 1 });
        for (const [k, piece] of pieces.entries()) {
          const P = patch(s, have, 'a', 1);
          const touch = piece.ids.flatMap((id, i) => (id >= 0 && id < balls ? [i] : [])), m = touch[touch.length >> 1], mid = g.list[piece.ids[m]], at = piece.uv[m];
          along.set(g.face, [...(along.get(g.face) || []), ...touch.map((i) => piece.uv[i])]);
          if (!piece.closed) for (const e of [0, 1]) {
            let tip = e ? piece.uv[piece.uv.length - 1] : piece.uv[0];
            // an end inside the face (the fillet stopped there) is carried straight on to the face's edge
            if (!ring && k === (e ? pieces.length - 1 : 0) && toBorder(it, S.point(s, ...tip)) > Math.max(0.02, t * 4)) {
              const to = reach(P, tip, onward(piece.uv, e));
              if (!to) fail('nurbs.err.trim_not_across', { n: sideI + 1 });
              if (e) piece.uv.push(to); else piece.uv.unshift(to);
              tip = to; carried.add(g.face);
            }
            // an end on the edge of a hole: a cut from there to the outline would not follow the fillet
            const h = loopDist(P, P.outer, tip), edge = V.lerp(P.outer[h.i], P.outer[(h.i + 1) % P.outer.length], h.t);
            if (V.dist(S.point(s, ...tip), S.point(s, ...edge)) > near) fail('nurbs.err.trim_crosses_hole', { n: sideI + 1 });
          }
          // the kept side: from the touch line away from the corner (toward the side the ball is on of the other surface)
          const own = sideI ? mid.nB : mid.nA, oth = sideI ? mid.nA : mid.nB;
          const d = V.norm(V.sub(oth, V.mul(own, V.dot(oth, own))));
          const D = S.derivs(s, ...mid[uvKey], 1), Su = D[1][0], Sv = D[0][1], eps = Math.max(0.02, Math.min(r * 0.05, size * 0.002), t * 6);
          const E = V.dot(Su, Su), F = V.dot(Su, Sv), G = V.dot(Sv, Sv), du = V.dot(d, Su), dv = V.dot(d, Sv), det = E * G - F * F;
          const keep = [at[0] + eps * (G * du - F * dv) / det, at[1] + eps * (E * dv - F * du) / det];
          have = cutPath(s, have, piece.uv, piece.closed, keep, Math.max(t * 0.05, 1e-4));
          // a small hole the line ran over between two of its points would be filled up
          const within = (L, loop) => L.filter((p) => inPoly(loop, p[0], p[1])).length;
          if (piece.closed ? P.holes.some((L) => within(L, piece.uv) % L.length) : P.holes.filter((L) => within(L, have.outer)).length > have.holes.length) fail('nurbs.err.trim_crosses_hole', { n: sideI + 1 });
        }
        current.set(g.face, have);
      } catch { whole.add(g.face); }
    }
    for (const [i, tr] of current) if (endsOnSeam(items[i], tr, near) || !follows(items[i].surface, tr, along.get(i), near)) whole.add(i);
    for (const i of new Set(groups.map((g) => g.face))) {
      if (whole.has(i)) { current.delete(i); notes.push({ note: 'whole', name: nameOf(items[i]) }); }
      else if (carried.has(i)) notes.push({ note: 'carried', name: nameOf(items[i]) });
    }
    for (const [i, tr] of current) cuts.push({ index: i, trim: tr });
    // is a place past the end of an open fillet, where it covers nothing?
    const past = (p) => !closed && [path, path.slice().reverse()].some((L) => {
      const end = L[0].c, before = L.find((q) => V.dist(q.c, end) > 1e-6 * size);
      return before && V.dot(V.sub(p, end), V.norm(V.sub(end, before.c))) > Math.max(0.05, t * 4) && L.every((q) => V.dist(p, q.c) >= V.dist(p, end) - 1e-9 * size);
    });
    // a smoothly joined face on the cut-away side that the fillet covers entirely is used up
    for (const i of current.keys()) for (const l of side.links.get(i) || []) {
      const j = l.face;
      if (touched.has(j) || drop.includes(j) || !side.flip.has(j)) continue;
      const midEdge = l.parts[0][16], f = S.closestPoint(items[i].surface, midEdge);
      if (TR.contains(items[i].surface, current.get(i), f.u, f.v)) continue;
      const s = items[j].surface, [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s);
      let all = true;
      for (let a = 0; a <= 4 && all; a++) for (let b = 0; b <= 4 && all; b++) {
        const p = S.point(s, ua + (ub - ua) * a / 4, va + (vb - va) * b / 4);
        all = path.some((q) => V.dist(p, q.c) <= 1.5 * r) && !past(p);
      }
      if (all) drop.push(j);
    }
  }
  const stopList = stops.filter((q) => q.why !== 'edge');
  return {
    strips, cuts, drop,
    report: {
      radius: r, sideA: sigA, sideB: sigB, strips: strips.length, pairs: runs.length, length: len, closed,
      facesA: new Set(runs.map((q) => q.a)).size, facesB: new Set(runs.map((q) => q.b)).size,
      gapA, gapB, angle, radiusError: radiusErr, dev: Math.max(...runs.map((q) => q.dev)), tol: t,
      one: oneTried ? single : null, stops: stopList, notes,
    },
  };
}
