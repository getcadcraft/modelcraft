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
import { cutPath } from './mutual.js';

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
  function ball(a, b, E, T, gA, gB) {
    const A = items[a].surface, B = items[b].surface;
    const got = rollingBall(A, B, E, T, r, 1, { uvA: gA || foot(a, E), uvB: gB || foot(b, E), sA: sgn(sideA, sigA, a), sB: sgn(sideB, sigB, b), size: Math.max(size, 1) });
    if (!got) return null;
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
    const current = new Map();
    for (const g of groups) {
      const it = items[g.face], s = it.surface;
      let uv = g.list.map((q) => q[uvKey].slice());
      const closedPath = closed && groups.length === 1;
      if (closedPath) uv.pop();
      let carried = false;
      if (!closedPath) {
        // an end inside the face (the fillet stopped there) is carried straight on to the face's edge
        for (const e of [0, 1]) {
          const at = e ? uv[uv.length - 1] : uv[0], p = S.point(s, ...at);
          if (toBorder(it, p) <= Math.max(0.02, t * 4)) continue;
          const back = e ? uv[uv.length - Math.min(uv.length, 6)] : uv[Math.min(uv.length, 6) - 1];
          const dir = [at[0] - back[0], at[1] - back[1]];
          const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s);
          let k = Infinity;
          if (dir[0] > 1e-12) k = Math.min(k, (ub - at[0]) / dir[0]); if (dir[0] < -1e-12) k = Math.min(k, (ua - at[0]) / dir[0]);
          if (dir[1] > 1e-12) k = Math.min(k, (vb - at[1]) / dir[1]); if (dir[1] < -1e-12) k = Math.min(k, (va - at[1]) / dir[1]);
          if (!Number.isFinite(k)) continue;
          const to = [Math.min(ub, Math.max(ua, at[0] + dir[0] * k)), Math.min(vb, Math.max(va, at[1] + dir[1] * k))];
          if (e) uv.push(to); else uv.unshift(to);
          carried = true;
        }
      }
      // the kept side: from the touch line away from the corner (toward the side the ball is on of the other surface)
      const mid = g.list[Math.floor(g.list.length / 2)];
      const own = sideI ? mid.nB : mid.nA, oth = sideI ? mid.nA : mid.nB;
      const d = V.norm(V.sub(oth, V.mul(own, V.dot(oth, own))));
      const D = S.derivs(s, ...mid[uvKey], 1), Su = D[1][0], Sv = D[0][1], eps = Math.max(0.02, Math.min(r * 0.05, size * 0.002), t * 6);
      const E = V.dot(Su, Su), F = V.dot(Su, Sv), G = V.dot(Sv, Sv), du = V.dot(d, Su), dv = V.dot(d, Sv), det = E * G - F * F;
      const keep = [mid[uvKey][0] + eps * (G * du - F * dv) / det, mid[uvKey][1] + eps * (E * dv - F * du) / det];
      try {
        const have = current.has(g.face) ? current.get(g.face) : it.trim || null;
        current.set(g.face, cutPath(s, have, uv, closedPath, keep, Math.max(t * 0.05, 1e-4)));
        if (carried) notes.push({ note: 'carried', name: nameOf(it) });
      } catch { notes.push({ note: 'whole', name: nameOf(it) }); }
    }
    for (const [i, tr] of current) cuts.push({ index: i, trim: tr });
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
        all = path.some((q) => V.dist(p, q.c) <= 1.5 * r);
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
