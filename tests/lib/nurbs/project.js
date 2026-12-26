/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * project.js — cc-nurbs (0.14 MW.409): put a curve onto a surface and keep it as a curve. DOM-free, our own design.
 *
 *   rayHit(s, origin, dir, uv0 = null, { trim, size }) → [{ u, v, t, point, normal }]   the hits of the LINE origin + t·dir with the surface
 *     (t of either sign, nearest first). Without uv0 every hit is found: the surface is cut into a coarse mesh, the line is run against
 *     the triangles and every triangle it crosses seeds a Newton solve of S(u, v) = origin + t·dir (so a far side of a closed surface is
 *     found too). With uv0 Newton starts there and gives at most one hit (the one that continues a curve).
 *   projectCurve(curve, s, trim, { dir, tol, both, extent, reach }) → { pieces, silhouette, samples }
 *     Samples the curve, hits every sample along dir (one sense, the nearest hit; both = every hit of the line in both senses), follows
 *     each sheet as a run, ends a run where a sample misses, leaves the trim or the surface, or the direction turns tangent to the surface
 *     (silhouette: the hit is ill-conditioned, the piece stops there). Each end is found by bisection on the curve parameter, so a piece
 *     ends on the border; each run is fitted in 3-D and its largest distance to the surface is measured, refitted tighter until within tol.
 *   pullCurve(curve, s, trim, { tol, extent, reach }) → the same with the nearest point of the surface instead of the ray.
 *   pieces: [{ curve, uv (the run in the surface's parameters), deviation, closed, points }]
 *   MW.1731, where a piece ends: extent 'edge' (the default) = at the edge of the face, as the trim leaves it; 'whole' = on the whole
 *     surface, the parts a trim took away included; 'beyond' = the whole surface, and on past its borders on a copy carried on by
 *     reach mm (carriedOn): the copy takes a piece on from the surface given (in a fold, a piece on the copy stays in front). With 'whole' and
 *     'beyond' the result also has extent, off (mm of the pieces that lie off the face) and borders (how many borders were carried
 *     on; null for 'whole'), and uv and deviation are those of the surface traced over. The surface given is not changed.
 *   carriedOn(s, reach) → { surface, box: [[u0, u1], [v0, v1]] (where s lies in the copy's parameters), borders }
 * Continuation is judged in space (a closed surface's seam jumps in (u, v), not in space).
 */
import * as C from './curve.js';
import * as V from './vec.js';
import * as F from './fit.js';
import * as S from './surface.js';
import * as TR from './trim.js';
import * as K from './construct.js';

const { fail } = C;
const SILHOUETTE = 0.15;   // |normal · dir| under this: the hit is ill-conditioned, no piece goes through it
const STEP = 0.04;         // a hit further than this share of the surface size from the last one is another sheet

const dom = (s) => [S.domainU(s), S.domainV(s)];
const clampTo = (x, [a, b]) => (x < a ? a : x > b ? b : x);

/** Newton on S(u, v) − origin − t·dir = 0 from (u, v, t); null when it does not settle inside the surface. */
function newton(s, o, d, u, v, t, size) {
  const [du_, dv_] = dom(s);
  const r0 = (p, tt) => V.len(V.sub(V.sub(p, o), V.mul(d, tt)));
  let res = Infinity;
  for (let it = 0; it < 50; it++) {
    const D = S.derivs(s, u, v, 1), Su = D[1][0], Sv = D[0][1];
    const F3 = V.sub(V.sub(D[0][0], o), V.mul(d, t));
    res = V.len(F3);
    if (res < 1e-11 * size) break;
    const c3 = V.mul(d, -1), b = V.mul(F3, -1);
    const det = V.dot(Su, V.cross(Sv, c3));
    if (!(Math.abs(det) > 1e-13 * V.len(Su) * V.len(Sv))) return null;
    const x1 = V.dot(b, V.cross(Sv, c3)) / det, x2 = V.dot(Su, V.cross(b, c3)) / det, x3 = V.dot(Su, V.cross(Sv, b)) / det;
    let k = 1, un = u, vn = v, tn = t;
    for (let h = 0; h < 6; h++) {
      un = clampTo(u + x1 * k, du_); vn = clampTo(v + x2 * k, dv_); tn = t + x3 * k;
      if (r0(S.point(s, un, vn), tn) <= res * (1 + 1e-12) || h === 5) break;
      k /= 2;
    }
    const moved = Math.abs(un - u) + Math.abs(vn - v) + Math.abs(tn - t) / size;
    u = un; v = vn; t = tn;
    if (moved < 1e-16) break;
  }
  const p = S.point(s, u, v);
  res = V.len(V.sub(V.sub(p, o), V.mul(d, t)));
  if (!(res < 1e-8 * size)) return null;
  return { u, v, t, point: p, normal: S.normal(s, u, v) };
}

/** The coarse mesh a surface's ray seeds come from (made once per surface and call). */
export function seedMesh(s) {
  const size = S.size(s);
  // at least 12 steps per knot span each way (a rational arc spans a wide angle in one span: a coarse mesh seeds Newton too far off)
  const grid = (ks, a, b) => { const u = [a], k = [...new Set(ks)].filter((x) => x > a && x < b).concat([b]).sort((x, y) => x - y); const per = Math.max(12, Math.ceil(48 / k.length)); let p0 = a; for (const x of k) { for (let i = 1; i <= per; i++) u.push(p0 + (x - p0) * i / per); p0 = x; } return u; };
  const [[ua, ub], [va, vb]] = dom(s);
  const m = S.tessellate(s, { uParams: grid(s.knotsU, ua, ub), vParams: grid(s.knotsV, va, vb) });
  return { size, pos: m.positions, uvs: m.uvs, idx: m.indices };
}

function seedHits(s, mesh, o, d) {
  const { pos, uvs, idx } = mesh, out = [];
  const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k], b = idx[k + 1], c = idx[k + 2];
    const A = P(a), e1 = V.sub(P(b), A), e2 = V.sub(P(c), A);
    const pv = V.cross(d, e2), det = V.dot(e1, pv);
    if (Math.abs(det) < 1e-14 * V.len(e1) * V.len(e2)) continue;
    const tv = V.sub(o, A), w1 = V.dot(tv, pv) / det;
    if (w1 < -0.06 || w1 > 1.06) continue;
    const qv = V.cross(tv, e1), w2 = V.dot(d, qv) / det;
    if (w2 < -0.06 || w1 + w2 > 1.06) continue;
    const t = V.dot(e2, qv) / det, w0 = 1 - w1 - w2;
    out.push({ u: w0 * uvs[a * 2] + w1 * uvs[b * 2] + w2 * uvs[c * 2], v: w0 * uvs[a * 2 + 1] + w1 * uvs[b * 2 + 1] + w2 * uvs[c * 2 + 1], t });
  }
  return out;
}

export function rayHit(s, origin, dir, uv0 = null, { trim = null, mesh = null } = {}) {
  const d = V.norm(dir), size = (mesh && mesh.size) || S.size(s);
  if (!(V.len(d) > 0.5)) fail('nurbs.err.project_dir');
  let hits = [];
  if (uv0) {
    const t0 = V.dot(V.sub(S.point(s, uv0[0], uv0[1]), origin), d);
    const h = newton(s, origin, d, uv0[0], uv0[1], t0, size);
    if (h) hits = [h];
  } else {
    const m = mesh || seedMesh(s);
    for (const sd of seedHits(s, m, origin, d)) {
      const h = newton(s, origin, d, sd.u, sd.v, sd.t, size);
      if (h && !hits.some((x) => V.dist(x.point, h.point) < 1e-7 * size)) hits.push(h);
    }
    hits.sort((a, b) => a.t - b.t);
  }
  return trim ? hits.filter((h) => TR.contains(s, trim, h.u, h.v)) : hits;
}

// ------------------------------------------------------------------------------------------------ tracing

/** The nearest point of the surface to p that is a true foot (not clamped to the border), or null. */
function foot(s, p, uv0, size) {
  const r = S.closestPoint(s, p, uv0 ? { uv0 } : {});
  const D = S.derivs(s, r.u, r.v, 1), q = V.sub(p, r.point), L = V.len(q);
  if (L > 1e-9 * size) for (const T of [D[1][0], D[0][1]]) { const l = V.len(T); if (l > 0 && Math.abs(V.dot(q, T)) / (l * L) > 2e-3) return null; }
  return { u: r.u, v: r.v, t: 0, point: r.point, normal: S.normal(s, r.u, r.v) };
}

function sampleParams(curve, tol, size) {
  const [a, b] = C.domain(curve);
  const set = new Set(C.tessellate(curve, { tol: tol / 4 }).params);
  const N = 128;
  for (let i = 0; i <= N; i++) set.add(a + (b - a) * i / N);
  let ts = [...set].sort((x, y) => x - y);
  const out = [ts[0]];
  for (let i = 1; i < ts.length && out.length < 6000; i++) {
    const p = C.point(curve, ts[i - 1]), q = C.point(curve, ts[i]);
    const n = Math.min(40, Math.max(1, Math.ceil(V.dist(p, q) / (size / 200))));
    for (let k = 1; k <= n; k++) out.push(ts[i - 1] + (ts[i] - ts[i - 1]) * k / n);
  }
  return out;
}

function trace(curve, s, trim, { mode, dir, tol, both, size = S.size(s), onFace = null, own = null }) {
  const [a0, b0] = C.domain(curve);
  const d = mode === 'project' ? V.norm(dir) : null;
  if (mode === 'project' && !(V.len(d) > 0.5)) fail('nurbs.err.project_dir');
  let lim = STEP * size;
  const seedsOf = new Map();   // the coarse mesh of a surface, made when a ray first needs it
  const seeds = (srf) => { if (!seedsOf.has(srf)) seedsOf.set(srf, seedMesh(srf)); return seedsOf.get(srf); };
  const inTrim = (h) => !trim || TR.contains(s, trim, h.u, h.v);
  let silhouette = false;
  const tiny = (h) => Math.abs(V.dot(h.normal, d)) < SILHOUETTE;

  // global candidates of one sample on a surface: { hits, met: the sample reaches the surface, silhouette hits included }
  const hitsOn = (srf, p, prevHit) => {
    if (mode === 'pull') { const h = foot(srf, p, prevHit ? [prevHit.u, prevHit.v] : null, size), met = !!h && inTrim(h); return { hits: met ? [h] : [], met }; }
    let hits = rayHit(srf, p, d, null, { trim, mesh: seeds(srf) });
    if (!both) { const nearest = hits.find((h) => h.t >= -1e-9 * size); hits = nearest ? [nearest] : []; }
    return { hits: hits.filter((h) => { if (tiny(h)) { silhouette = true; return false; } return true; }), met: hits.length > 0 };
  };
  const global = (t, prevHit) => hitsOn(s, C.point(curve, t), prevHit).hits;
  // a candidate that continues the hit h at curve parameter t
  const warm = (t, h) => {
    const p = C.point(curve, t);
    if (mode === 'pull') { const c = foot(s, p, [h.u, h.v], size); return c && inTrim(c) && V.dist(c.point, h.point) <= lim ? c : null; }
    const c = rayHit(s, p, d, [h.u, h.v])[0];
    if (!c || !inTrim(c) || tiny(c) || V.dist(c.point, h.point) > lim || (!both && c.t < -1e-9 * size)) return null;
    return c;
  };

  const ts = sampleParams(curve, tol, size);
  // carried on, a curve can be far longer than the surface given: its samples (their number is capped) then lie further apart
  // than STEP allows, and one step of the curve is still not another sheet
  if (own) lim = Math.max(lim, 2 * ts.reduce((m, t, i) => (i ? Math.max(m, V.dist(C.point(curve, ts[i - 1]), C.point(curve, t))) : 0), 0));
  const e0 = C.endsOf(curve), closedCurve = V.dist(e0.start, e0.end) <= Math.max(1e-9 * size, tol / 100);
  // 'beyond': s is a copy carried on from own.s. Where the curve meets the surface given, that is where the piece goes; the copy
  // takes it on from there (continuation from the neighbouring samples, both ways). A part of the copy that only lies nearer
  // captures nothing, but a piece already on the copy stays there where the copy passes in front of another part (a fold).
  let chosen = null;
  if (own) {
    let prev = null;
    const mine = ts.map((t) => {
      const found = hitsOn(own.s, C.point(curve, t), prev);
      prev = found.hits[0] || null;   // the next foot is sought from here, in the parameters of the surface given
      return { hits: found.hits.map(own.into), met: found.met };
    });
    if (both) chosen = ts.map((t, i) => [...mine[i].hits, ...global(t, null).filter((h) => !mine[i].hits.some((m) => V.dist(m.point, h.point) < 1e-7 * size))]);
    else {
      const best = mine.map((x) => x.hits[0] || null);
      const away = (h, p) => (mode === 'pull' ? V.dist(h.point, p) : h.t);
      // the piece carried on from a neighbour: where the sample misses the surface given, or passes over it on the way (nearer)
      const carry = (i, j) => {
        if (!best[j] || (!best[i] && mine[i].met)) return;
        const c = warm(ts[i], best[j]), p = c && C.point(curve, ts[i]);
        if (c && (!best[i] || away(c, p) < away(best[i], p) - 1e-7 * size)) best[i] = c;
      };
      // round a closed curve the last sample and the first are one point: the passes go on past it (twice round, to reach
      // everywhere), or the two ends of one loop could be left on two sheets
      const n = ts.length;
      for (let round = closedCurve ? 2 : 1; round > 0; round--) {
        for (let i = closedCurve ? 0 : 1; i < n; i++) carry(i, i ? i - 1 : n - 2);
        for (let i = closedCurve ? n - 1 : n - 2; i >= 0; i--) carry(i, i < n - 1 ? i + 1 : 1);
      }
      prev = null;
      chosen = ts.map((t, i) => { const h = best[i] ? [best[i]] : mine[i].met ? [] : global(t, prev); prev = h[0] || null; return h; });
    }
  }
  const runs = [], active = [];
  let prevHit = null;
  ts.forEach((t, i) => {
    const cands = chosen ? chosen[i] : global(t, prevHit);
    prevHit = cands[0] || null;
    const pairs = [];
    active.forEach((r, ri) => cands.forEach((c, ci) => { const dd = V.dist(r.pts[r.pts.length - 1].c.point, c.point); if (dd <= lim) pairs.push([dd, ri, ci]); }));
    pairs.sort((x, y) => x[0] - y[0]);
    const usedR = new Set(), usedC = new Set();
    for (const [, ri, ci] of pairs) if (!usedR.has(ri) && !usedC.has(ci)) { usedR.add(ri); usedC.add(ci); active[ri].pts.push({ t, c: cands[ci] }); }
    for (let ri = active.length - 1; ri >= 0; ri--) if (!usedR.has(ri)) { active[ri].endAt = i; active.splice(ri, 1); }
    cands.forEach((c, ci) => { if (!usedC.has(ci)) { const r = { pts: [{ t, c }], startAt: i, endAt: null }; runs.push(r); active.push(r); } });
  });
  // ends: bisect towards the next sample (the break) from the last good one
  const bisect = (good, tBad) => {
    let lo = good.t, hl = good.c, hi = tBad;
    for (let k = 0; k < 44; k++) { const m = (lo + hi) / 2, c = warm(m, hl); if (c) { lo = m; hl = c; } else hi = m; }
    return { t: lo, c: hl };
  };
  for (const r of runs) {
    if (r.endAt !== null) { const e = bisect(r.pts[r.pts.length - 1], ts[r.endAt]); if (e.t > r.pts[r.pts.length - 1].t) r.pts.push(e); }
    if (r.startAt > 0) { const e = bisect(r.pts[0], ts[r.startAt - 1]); if (e.t < r.pts[0].t) r.pts.unshift(e); }
  }
  // between two hits the curve may bow away from the chord more than tol / 4: add the hit at the middle where it does
  for (const r of runs) {
    const out = [];
    const rec = (p, q, depth) => {
      if (depth > 9 || V.dist(p.c.point, q.c.point) < tol / 20) return;
      const tm = (p.t + q.t) / 2, c = warm(tm, p.c);
      if (!c || V.dist(c.point, q.c.point) > lim) return;
      if (V.dist(V.mul(V.add(p.c.point, q.c.point), 0.5), c.point) <= tol / 4) return;
      const m = { t: tm, c };
      rec(p, m, depth + 1); out.push(m); rec(m, q, depth + 1);
    };
    const fine = [r.pts[0]];
    for (let i = 1; i < r.pts.length; i++) { out.length = 0; rec(r.pts[i - 1], r.pts[i], 0); fine.push(...out, r.pts[i]); }
    r.pts = fine;
  }
  // a closed curve whose run is cut at the curve's own start: join the two ends; whole or carried on, only where they do meet
  // (the two ends of one loop can lie on two sheets)
  const meets = (p, q) => !onFace || V.dist(p.c.point, q.c.point) <= Math.max(tol, 1e-6 * size);
  let list = runs.map((r) => ({ pts: r.pts, whole: r.startAt === 0 && r.endAt === null }));
  if (closedCurve) {
    const first = runs.find((r) => r.startAt === 0), last = first && runs.find((r) => r.endAt === null && meets(r.pts[r.pts.length - 1], first.pts[0]));
    if (first && last && first !== last) {
      const merged = { pts: [...last.pts, ...first.pts.slice(1)], whole: false };
      list = list.filter((x) => x.pts !== first.pts && x.pts !== last.pts); list.push(merged);
    }
  }
  const pieces = [];
  let off = 0;
  for (const r of list) {
    const P = r.pts.map((x) => x.c.point);
    let len = 0; for (let i = 1; i < P.length; i++) len += V.dist(P[i - 1], P[i]);
    if (P.length < 2 || len < 2 * tol) continue;
    const closed = closedCurve && ((r.whole && meets(r.pts[r.pts.length - 1], r.pts[0])) || V.dist(P[0], P[P.length - 1]) <= tol / 100);
    if (closed) P[P.length - 1] = P[0].slice();
    const uv = r.pts.map((x) => [x.c.u, x.c.v]);
    const fit = fitRun(s, P, uv, closed, tol);
    pieces.push({ curve: fit.curve, uv, deviation: fit.deviation, closed: !!closed, points: P.length });
    if (onFace) off += offFace(s, r.pts, onFace);
  }
  return { pieces, silhouette, samples: ts.length, ...(onFace ? { off } : {}) };
}

/** Fit a run of points on the surface; measure the fitted curve's distance to the surface; refit tighter until within tol. */
function fitRun(s, P, uv, closed, tol) {
  let ft = tol / 2, best = null;
  for (let k = 0; k < 5; k++) {
    const f = F.curveFromPolyline(P, ft);
    const n = Math.min(1500, Math.max(64, 8 * f.curve.cvs.length)), [a, b] = C.domain(f.curve);
    let dev = 0;
    for (let i = 0; i <= n; i++) {
      const q = C.point(f.curve, a + (b - a) * i / n);
      let bj = 0, bd = Infinity;
      for (let j = 0; j < P.length; j++) { const dd = V.dist(P[j], q); if (dd < bd) { bd = dd; bj = j; } }
      const r = S.closestPoint(s, q, { uv0: uv[bj] });
      if (r.d > dev) dev = r.d;
    }
    best = { curve: f.curve, deviation: dev };
    if (dev <= tol) break;
    ft /= 3;
  }
  return best;
}

// ------------------------------------------------------------------------------------------------ past the face (MW.1731)

export const EXTENTS = ['edge', 'whole', 'beyond'];

/** mm of a run that lie off the face. Where a step crosses the face's border the crossing is bisected along the step, each trial
 *  point put back on the surface from the end that is on the face: (u, v) itself runs unevenly across a joint of a carried-on
 *  copy, and two sheets of a copy that laps itself are far apart in it. */
function offFace(srf, pts, onFace) {
  let off = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1].c, b = pts[i].c, inA = onFace(a.u, a.v), inB = onFace(b.u, b.v);
    if (inA && inB) continue;
    let share = 1;
    if (inA !== inB) {
      const [p, q] = inA ? [a, b] : [b, a];   // p is the end on the face
      let lo = 0, hi = 1;
      for (let k = 0; k < 20; k++) {
        const m = (lo + hi) / 2, r = S.closestPoint(srf, V.lerp(p.point, q.point, m), { uv0: [p.u, p.v] });
        if (onFace(r.u, r.v)) lo = m; else hi = m;
      }
      share = 1 - lo;
    }
    off += share * V.dist(a.point, b.point);
  }
  return off;
}

/** Is there anything past this edge? Not when it meets the opposite one (closed that way) or is drawn together to a point (a pole). */
function isBorder(s, edge, size) {
  const e = S.edgeParams(s, edge), other = edge[0] + (edge[1] === '0' ? '1' : '0');
  const at = (name, k) => { const q = S.edgeParams(s, name); return S.point(s, ...S.edgeUV(s, name, q.a + (q.b - q.a) * k / 8)); };
  const first = S.point(s, ...S.edgeUV(s, edge, e.a));
  let closed = true, pole = true;
  for (let k = 0; k <= 8; k++) {
    const p = at(edge, k);
    if (V.dist(p, at(other, k)) > 1e-7 * size) closed = false;
    if (V.dist(p, first) > 1e-7 * size) pole = false;
  }
  return !closed && !pole;
}

/** The net with the span past the last joint in standard form (equal weights at its two ends): the same shape with another
 *  parameter, so that continuing it again is measured from its own middle. Only for a span that was itself added. */
function standardEnd(s, edge) {
  if (!s.w) return s;
  const u = edge[0] === 'u', H = S.hgrid(s), n = u ? H.length : H[0].length, p = u ? s.degU : s.degV;
  const at = (k) => (edge[1] === '1' ? n - 1 - p + k : p - k);   // k = 0 at the joint … p at the border
  const weight = (k) => (u ? H[at(k)][0] : H[0][at(k)])[3];
  const c = Math.pow(weight(0) / weight(p), 1 / p);
  for (let k = 1; k <= p; k++) for (let i = 0; i < (u ? H[0].length : H.length); i++) {
    const [a, b] = u ? [at(k), i] : [i, at(k)];
    H[a][b] = H[a][b].map((x) => x * c ** k);
  }
  return S.fromHGrid(s.degU, s.degV, s.knotsU, s.knotsV, H);
}

/** Does the added part [lo, hi] double back on itself? A polynomial continued far enough can turn round, and its length then
 *  counts the way back. Looked for along lines across the whole strip (its two sides, eight steps in every knot span between
 *  them, and the line the reach is measured on): one step between samples heads back against the one before (samples in every
 *  knot span along the line too: the spans of a long reach have very different parameter widths). */
function foldsBack(s, edge, lo, hi, at, size) {
  const u = edge[0] === 'u', ks = [lo, ...new Set((u ? s.knotsU : s.knotsV).filter((k) => k > lo && k < hi)), hi];
  const across = [...new Set(u ? s.knotsV : s.knotsU)];
  const lines = new Set([at, ...across.slice(1).flatMap((b, i) => Array.from({ length: 9 }, (_, k) => across[i] + (b - across[i]) * k / 8))]);
  return [...lines].some((other) => {
    let from = null, last = null;
    for (let i = 1; i < ks.length; i++) for (let k = 0; k <= 16; k++) {
      const x = ks[i - 1] + (ks[i] - ks[i - 1]) * k / 16, p = S.point(s, u ? x : other, u ? other : x);
      if (!from) { from = p; continue; }
      const step = V.sub(p, from);
      if (!(V.len(step) > 1e-7 * size)) continue;   // a side drawn to a point moves nowhere
      if (last && V.dot(last, step) < 0) return true;
      last = step; from = p;
    }
    return false;
  });
}

/** Still a surface to work with? Every extension squeezes the older spans together, until after many long ones their knots run
 *  out of digits; and a conic carried past the point where it goes off to infinity gets weights of zero or less. */
const sound = (s) => (!s.w || s.w.every((row) => row.every((x) => x > 0)))
  && [s.knotsU, s.knotsV].every((k) => k.every((x, i) => !i || x === k[i - 1] || x - k[i - 1] > 1e-9 * (k[k.length - 1] - k[0])));

/** One border carried on by reach mm with construct.extend, measured at share `at` of the other direction, in equal steps where
 *  one go cannot get there: a rational span (an arc) runs out of parameter part of the way round, and comes out short.
 *  → { surface, joints } or null (the surface cannot be carried on that far without falling short, breaking or doubling back). */
function carryEdge(s, edge, reach, at, size) {
  for (const n of [1, 2, 3, 4, 6, 8, 12, 16]) {
    const step = reach / n, joints = [];
    let w = s;
    while (joints.length < n) {
      let r;
      try { r = K.extend(joints.length ? standardEnd(w, edge) : w, edge, step, { at }); } catch { break; }
      if (!(Math.abs(r.report.length - step) <= 1e-6 * step) || !sound(r.surface)) break;
      w = r.surface; joints.push(r.report.joint);
    }
    if (joints.length === n) {
      const kept = joints.reduce((x, j) => (edge[1] === '0' ? j + x * (1 - j) : x * j), edge[1] === '0' ? 0 : 1);
      return foldsBack(w, edge, edge[1] === '0' ? 0 : kept, edge[1] === '0' ? kept : 1, at, size) ? null : { surface: w, joints };
    }
  }
  return null;
}

/** A copy of the surface carried on past each of its borders by reach mm (the last span's own polynomial, as Extend surface),
 *  the reach measured along the middle of each border of the surface given. */
export function carriedOn(s, reach) {
  if (!(reach > 0 && Number.isFinite(reach))) fail('nurbs.err.length');
  const size = S.size(s), box = [[0, 1], [0, 1]];
  let w = S.reparam(s), borders = 0;
  for (const edge of S.EDGES) {
    if (!isBorder(s, edge, size)) continue;
    const u = edge[0] === 'u', cross = box[u ? 1 : 0], end = box[u ? 0 : 1][edge[1] === '0' ? 0 : 1];
    // measured along the middle of the surface given, the other way (it has moved if that was carried on), or a quarter in from
    // one side where the middle of this border is a single point (a waist drawn to a point)
    const mids = [0.5, 0.25, 0.75].map((f) => cross[0] + f * (cross[1] - cross[0]));
    const at = mids.find((x) => V.len(S.derivs(w, u ? end : x, u ? x : end, 1)[u ? 1 : 0][u ? 0 : 1]) > 1e-9 * size) ?? mids[0];
    const r = carryEdge(w, edge, reach, at, size);
    if (!r) fail('nurbs.err.project_reach', { reach });
    w = r.surface; borders++;
    // the extension takes the domain [0, 1] again: move the box of the surface given along with each joint
    const b = box[edge[0] === 'u' ? 0 : 1];
    for (const j of r.joints) for (let k = 0; k < 2; k++) b[k] = edge[1] === '0' ? j + b[k] * (1 - j) : b[k] * j;
  }
  // the copy must still be the surface given where the two overlap: a long reach that lost digits on the way is refused
  const [[ua, ub], [va, vb]] = dom(s), [bu, bv] = box;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    const a = S.point(s, ua + (ub - ua) * i / 8, va + (vb - va) * j / 8), b = S.point(w, bu[0] + (bu[1] - bu[0]) * i / 8, bv[0] + (bv[1] - bv[0]) * j / 8);
    if (!(V.dist(a, b) <= 1e-6 * size)) fail('nurbs.err.project_reach', { reach });
  }
  return { surface: w, box, borders };
}

/** Trace over what `extent` asks for, and measure how much of the result lies off the face. */
function traceTo(curve, s, trim, { extent = 'edge', reach, ...o }) {
  if (extent === 'edge') return trace(curve, s, trim || null, o);
  if (!EXTENTS.includes(extent)) fail('nurbs.err.project_extent');
  const far = extent === 'beyond' ? carriedOn(s, reach) : null;
  const [du_, dv_] = dom(s);
  // a parameter of the traced surface as one of the surface given (a hair outside its domain is its border)
  const back = (x, [a, b], box) => {
    const y = box ? a + (b - a) * (x - box[0]) / (box[1] - box[0]) : x, hair = 1e-9 * (b - a);
    return y < a && y > a - hair ? a : y > b && y < b + hair ? b : y;
  };
  // an outer loop round the whole patch is no outer loop (as in trim.tessellate), and a point on a loop is on the face
  const face = trim && trim.outer && TR.wholePatch(s, trim.outer) ? { ...trim, outer: null } : trim || null;
  const hairU = 1e-7 * (du_[1] - du_[0]), hairV = 1e-7 * (dv_[1] - dv_[0]);
  const onFace = (u, v) => {
    const x = back(u, du_, far && far.box[0]), y = back(v, dv_, far && far.box[1]);
    if (!(x >= du_[0] && x <= du_[1] && y >= dv_[0] && y <= dv_[1])) return false;
    return TR.contains(s, face, x, y) || [[-1, -1], [-1, 1], [1, -1], [1, 1]].some(([i, j]) => TR.contains(s, face, x + i * hairU, y + j * hairV));
  };
  // a hit on the surface given, in the parameters of the copy carried on from it
  const into = (h) => ({ ...h, u: far.box[0][0] + (far.box[0][1] - far.box[0][0]) * (h.u - du_[0]) / (du_[1] - du_[0]), v: far.box[1][0] + (far.box[1][1] - far.box[1][0]) * (h.v - dv_[0]) / (dv_[1] - dv_[0]) });
  // runs are matched and sampled by the size of the surface given, so a long reach does not coarsen them
  const r = trace(curve, far ? far.surface : s, null, { ...o, size: S.size(s), onFace, own: far && { s, into } });
  return { ...r, extent, borders: far ? far.borders : null };
}

export function projectCurve(curve, s, trim, { dir = [0, 0, -1], tol = 0.01, both = false, extent = 'edge', reach = 10 } = {}) {
  return traceTo(curve, s, trim, { mode: 'project', dir, tol, both, extent, reach });
}

export function pullCurve(curve, s, trim, { tol = 0.01, extent = 'edge', reach = 10 } = {}) {
  return traceTo(curve, s, trim, { mode: 'pull', tol, extent, reach });
}
