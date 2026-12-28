/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * nfill.js — cc-nurbs (MW.1538): fill a hole bounded by five to eight edges with untrimmed four-sided patches that meet each
 * neighbour in position, tangent or curvature, measured afterwards. DOM-free. Our own construction from plain geometry.
 *
 * Each of the N edges is cut at its middle (by length). From the N middles a seam runs to one middle point M, so the hole becomes
 * N four-sided patches, one at each corner of the ring: patch i has the corner V_i, half of edge i (v = 0, u towards the middle
 * E_i), half of edge i−1 (u = 0, v towards E_{i−1}) and the two seams to M (u = 1 is seam i, v = 1 is seam i−1). All patches
 * are solved TOGETHER as one least-squares problem: the unknowns are every control point that is not on the ring (a seam's
 * points are one set, shared by both patches). The equations are
 *   - a fairness term on each patch (the third derivatives squared, with a little thin plate),
 *   - on an outer edge matched in tangent: the cross derivative square to the neighbour's normal; in curvature also the normal
 *     part of the second cross derivative equal to the neighbour's normal curvature in that direction,
 *   - along each seam: both patches' derivatives square to ONE normal field, and at M square to one tangent plane.
 * The seam normals are not known beforehand: a first round only asks the two sides to carry on into each other, then the normals
 * are read from the solved patches (the mean of the two sides) and held more firmly round by round until both sides agree. When a limit is still missed the patches get more spans (as matchSurface refines). Every outer
 * edge and seam is then measured on the exact surfaces (gap, angle, curvature difference, as continuity.surfaceEdge defines
 * them); what misses is reported `met: false` with its value — the result is returned all the same.
 *
 *   orderRing(curves, tol) → [{ i, flip }] the curves in ring order (refuses in codes)
 *   fillHole({ edges: [{ curve, neighbor: surface | null, match }], height, tol }) → { surfaces, edges, seams, centre, normal,
 *     spans, order, met }
 */
import * as B from './basis.js';
import * as C from './curve.js';
import * as F from './fit.js';
import * as G from './continuity.js';
import * as S from './surface.js';
import * as V from './vec.js';

const { fail } = C;
export const MIN_EDGES = 5;
export const MAX_EDGES = 8;
/** How far apart two edge ends may be and still be one corner of the ring (mm). */
export const CLOSE = 0.01;
/** The least the ring must turn at each corner (degrees). */
const MIN_TURN = 3;
const DEGREE = 7;
const LEVELS = [1, 2, 4];          // spans per patch direction, refined while a limit is missed
const SIDE = 24;                   // equations along one patch side
const CHECK = 33;                  // measuring places along one half edge
const W_TAN = 3000, W_CURV = 4;
// how firmly the seams are held, round by round: loose at first, so that the fairness and the neighbours decide the normal field
const W_SEAM = [3, 3, 10, 30, 100, 300, 1000, 3000, 10000, 10000];
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const DEG = 180 / Math.PI;
const LEVEL = { position: 0, tangent: 1, curvature: 2 };

/** The curves of one closed ring, in order: [{ i, flip }]. Three and four edges belong to the four-sided patch. */
export function orderRing(curves, tol = CLOSE) {
  const n = curves.length;
  if (n === 3 || n === 4) fail('nurbs.err.fill_use_patch', { n });
  if (n < MIN_EDGES || n > MAX_EDGES) fail('nurbs.err.fill_count', { n, min: MIN_EDGES, max: MAX_EDGES });
  const ends = curves.map((c) => C.endsOf(c));
  const used = new Array(n).fill(false), out = [{ i: 0, flip: false }];
  used[0] = true;
  let tail = ends[0].end, widest = 0;
  while (out.length < n) {
    let hit = null;
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      const a = V.dist(tail, ends[i].start), b = V.dist(tail, ends[i].end), d = Math.min(a, b);
      if (!hit || d < hit.d) hit = { i, flip: b < a, d };
    }
    if (hit.d > tol) fail('nurbs.err.fill_open', { gap: +hit.d.toPrecision(3), tol });
    widest = Math.max(widest, hit.d);
    used[hit.i] = true;
    out.push({ i: hit.i, flip: hit.flip });
    tail = ends[hit.i][hit.flip ? 'start' : 'end'];
  }
  const close = V.dist(tail, ends[0].start);
  if (close > tol) fail('nurbs.err.fill_open', { gap: +close.toPrecision(3), tol });
  return out;
}

/** The neighbour's normal (and where asked its normal curvature along `dir`) at the point of it nearest p. */
function near(nb, p, hint = null) {
  let r = S.closestPoint(nb, p, hint ? { uv0: hint } : undefined);
  if (hint && r.d > CLOSE / 2) r = S.closestPoint(nb, p);     // the place last found is no guide: search the whole neighbour
  return { uv: [r.u, r.v], n: S.normal(nb, r.u, r.v), d: r.d };
}

const patchOf = (knots, G0) => ({ degU: DEGREE, degV: DEGREE, knotsU: knots.slice(), knotsV: knots.slice(), cvs: G0, w: null });

/** The non-zero basis functions and their derivatives at t: { at: first control point, d: [values, 1st, 2nd] }. */
function basis(knots, n, t) {
  const span = B.findSpan(n - 1, DEGREE, t, knots);
  return { at: span - DEGREE, d: B.dersBasisFuns(span, t, DEGREE, 3, knots) };
}

/** Least-squares system over points: equations Σ coef·(P·dir) = 0, fixed points moved to the right side; solved by Cholesky. */
function system(free, fixed) {
  const size = free * 3;
  const M = new Float64Array(size * size), R = new Float64Array(size);
  return {
    add(terms, dir, rhs = 0, w = 1) {
      const vars = [], cf = [];
      let r = rhs * w;
      for (const [id, c] of terms) {
        if (c === 0) continue;
        if (id < 0) { const p = fixed[-1 - id]; r -= c * w * V.dot(p, dir); continue; }
        for (let k = 0; k < 3; k++) if (dir[k] !== 0) { vars.push(id * 3 + k); cf.push(c * w * dir[k]); }
      }
      for (let a = 0; a < vars.length; a++) {
        R[vars[a]] += cf[a] * r;
        const row = vars[a] * size;
        for (let b = 0; b < vars.length; b++) if (vars[b] <= vars[a]) M[row + vars[b]] += cf[a] * cf[b];
      }
    },
    /** A scalar quadratic form (the fairness), the same for x, y and z. `ids` of the points, Q their matrix. */
    addForm(ids, Q) {
      const n = ids.length;
      for (let a = 0; a < n; a++) {
        const ia = ids[a];
        if (ia < 0) continue;
        for (let b = 0; b < n; b++) {
          const q = Q[a * n + b];
          if (q === 0) continue;
          const ib = ids[b];
          if (ib < 0) { const p = fixed[-1 - ib]; for (let k = 0; k < 3; k++) R[ia * 3 + k] -= q * p[k]; }
          else if (ib <= ia) for (let k = 0; k < 3; k++) M[(ia * 3 + k) * size + ib * 3 + k] += q;
        }
      }
    },
    solve() {
      for (let i = 0; i < size; i++) M[i * size + i] += 1e-10;
      // the envelope: nothing left of a row's first entry ever fills in
      const first = new Int32Array(size);
      for (let i = 0; i < size; i++) { let k = 0; while (k < i && M[i * size + k] === 0) k++; first[i] = k; }
      for (let i = 0; i < size; i++) {
        const ir = i * size;
        for (let j = first[i]; j <= i; j++) {
          const jr = j * size;
          let s = M[ir + j];
          for (let k = Math.max(first[i], first[j]); k < j; k++) s -= M[ir + k] * M[jr + k];
          if (j < i) M[ir + j] = s / M[jr + j];
          else if (s > 0) M[ir + i] = Math.sqrt(s);
          else return null;
        }
      }
      for (let i = 0; i < size; i++) { let s = R[i]; for (let k = first[i]; k < i; k++) s -= M[i * size + k] * R[k]; R[i] = s / M[i * size + i]; }
      for (let i = size - 1; i >= 0; i--) { R[i] /= M[i * size + i]; for (let k = first[i]; k < i; k++) R[k] -= M[i * size + k] * R[i]; }
      return R;
    },
  };
}

// third derivatives (the change of curvature), so that a neighbour's curve carries on across the hole instead of flattening; a
// little thin plate beside it keeps the net even
const ENERGY = [[3, 0, 1], [2, 1, 3], [1, 2, 3], [0, 3, 1], [2, 0, 0.05], [1, 1, 0.1], [0, 2, 0.05]];

/** The fairness matrix of one patch on its own control grid (n² × n²). */
function fairness(knots, n) {
  const Q = new Float64Array(n * n * n * n);
  const GX = [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526];
  const GW = [0.3478548451374538, 0.6521451548625461, 0.6521451548625461, 0.3478548451374538];
  const ks = B.distinctKnots(knots).map((k) => k.u), at = [];
  for (let s = 0; s + 1 < ks.length; s++) GX.forEach((x, i) => at.push({ t: ks[s] + (ks[s + 1] - ks[s]) * (x + 1) / 2, w: GW[i] * (ks[s + 1] - ks[s]) / 2 }));
  const bs = at.map((a) => basis(knots, n, a.t));
  for (let x = 0; x < at.length; x++) for (let y = 0; y < at.length; y++) {
    const bu = bs[x], bv = bs[y], w = at[x].w * at[y].w;
    for (const [du, dv, f] of ENERGY) {
      const ids = [], cf = [];
      for (let i = 0; i <= DEGREE; i++) for (let j = 0; j <= DEGREE; j++) { ids.push((bu.at + i) * n + bv.at + j); cf.push(bu.d[du][i] * bv.d[dv][j]); }
      for (let a = 0; a < ids.length; a++) for (let b = 0; b < ids.length; b++) Q[ids[a] * n * n + ids[b]] += w * f * cf[a] * cf[b];
    }
  }
  return Q;
}

/** Solve the whole ring with `spans` spans per patch direction. */
function solveLevel(ring, M, navg, spans, tol) {
  const N = ring.length, n = DEGREE + spans;
  const knots = B.clampedUniform(n, DEGREE);
  // each half edge in the patch's basis, parametrised from the ring corner to the edge middle and on to the next corner
  const tv = Array.from({ length: 65 }, (_, q) => q / 64);
  const halves = ring.map((e) => [[0, e.um], [e.um, 1]].map(([a, b]) => F.fitFixedKnots(tv.map((t) => C.point(e.curve, a + (b - a) * t)), tv, DEGREE, knots).cvs));
  const fixed = [];
  const fix = (p) => { fixed.push(p); return -fixed.length; };
  let free = 0;
  const mid = fix(M), edgeMid = ring.map((e, i) => fix(halves[i][0][n - 1]));
  // each patch's own points are numbered first and the seams last: the matrix is then an arrow, which the solver keeps sparse
  const own = N * (n - 2) * (n - 2);
  const seams = ring.map((_, i) => Array.from({ length: n }, (_, b) => (b === 0 ? edgeMid[i] : b === n - 1 ? mid : own + i * (n - 2) + b - 1)));
  const grids = ring.map((_, i) => {
    const prev = (i + N - 1) % N, H = halves[i][0], Hp = halves[prev][1].slice().reverse();
    const ids = Array.from({ length: n }, () => new Array(n).fill(null));
    for (let b = 0; b < n; b++) { ids[n - 1][b] = seams[i][b]; ids[b][n - 1] = seams[prev][b]; }
    const corner = fix(H[0]);
    ids[0][0] = corner;
    for (let a = 1; a < n - 1; a++) { ids[a][0] = fix(H[a]); ids[0][a] = fix(Hp[a]); }
    for (let a = 1; a < n - 1; a++) for (let b = 1; b < n - 1; b++) ids[a][b] = free++;
    return ids;
  });
  free += N * (n - 2);
  const Q = fairness(knots, n);
  const terms = (i, u, v, du, dv) => {
    const bu = basis(knots, n, u), bv = basis(knots, n, v), out = [];
    for (let a = 0; a <= DEGREE; a++) for (let b = 0; b <= DEGREE; b++) out.push([grids[i][bu.at + a][bv.at + b], bu.d[du][a] * bv.d[dv][b]]);
    return out;
  };
  // the neighbour's normal along each half edge at the equation places (it does not change between rounds)
  const places = Array.from({ length: SIDE + 1 }, (_, q) => q / SIDE);
  const outer = ring.map((e, i) => {
    const prev = (i + N - 1) % N, list = [];
    // v = 0 is the first half of edge i, u = 0 the second half of edge i−1 (run backwards)
    for (const [edge, along] of [[i, 'u'], [prev, 'v']]) {
      const x = ring[edge];
      if (!x.neighbor || x.level < 1) continue;
      for (const t of places) {
        const u = along === 'u' ? t : 0, v = along === 'u' ? 0 : t;
        const [a, b] = along === 'u' ? [0, x.um] : [1, x.um];
        const nb = near(x.neighbor, C.point(x.curve, a + (b - a) * t));
        list.push({ u, v, du: along === 'u' ? 0 : 1, dv: along === 'u' ? 1 : 0, n: nb.n, nb: x.neighbor, uv: nb.uv, curv: x.level >= 2 });
      }
    }
    return list;
  });
  let surfaces = null;
  // the seam normal fields and the tangent plane at M
  let nC = navg, fields = null;
  let best = null, curvAt = null;
  const rounds = 16;
  for (let round = 0; round < rounds; round++) {
    const sys = system(free, fixed);
    for (let i = 0; i < N; i++) {
      sys.addForm(grids[i].flat(), Q);
      outer[i].forEach((o, q) => {
        sys.add(terms(i, o.u, o.v, o.du, o.dv), o.n, 0, W_TAN);
        if (o.curv && curvAt) sys.add(terms(i, o.u, o.v, o.du * 2, o.dv * 2), o.n, curvAt[i][q], W_CURV);
      });
    }
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      for (let q = 0; q <= SIDE; q++) {
        const t = q / SIDE;
        if (round === 0) {
          // the first round: the two sides only carry on into each other (their cross derivatives opposite), no normal asked
          const two = [...terms(i, 1, t, 1, 0), ...terms(j, t, 1, 0, 1)];
          for (const ax of AXES) sys.add(two, ax, 0, W_SEAM[0]);
          continue;
        }
        const nn = q === SIDE ? nC : fields[i][q], w = W_SEAM[Math.min(round, W_SEAM.length - 1)];
        sys.add(terms(i, 1, t, 1, 0), nn, 0, w);
        sys.add(terms(j, t, 1, 0, 1), nn, 0, w);
        sys.add(terms(i, 1, t, 0, 1), nn, 0, w);
      }
    }
    const X = sys.solve();
    if (!X) fail('nurbs.err.fill_solve');
    const pt = (id) => (id < 0 ? fixed[-1 - id].slice() : [X[id * 3], X[id * 3 + 1], X[id * 3 + 2]]);
    surfaces = grids.map((ids) => patchOf(knots, ids.map((r) => r.map(pt))));
    // the next round's normals: the mean of the two sides of each seam, and of all patches at M
    fields = ring.map((_, i) => {
      const j = (i + 1) % N;
      return Array.from({ length: SIDE + 1 }, (_, q) => {
        const t = q / SIDE, a = S.normal(surfaces[i], 1, t);
        let b = S.normal(surfaces[j], t, 1);
        if (V.dot(a, b) < 0) b = V.mul(b, -1);
        return V.norm(V.add(a, b));
      });
    });
    let sum = [0, 0, 0];
    for (const s of surfaces) sum = V.add(sum, S.normal(s, 1, 1));
    if (V.len(sum) > 1e-9) nC = V.norm(sum);
    // the normal part of the second cross derivative each curvature edge asks for, at the cross derivative just found
    curvAt = outer.map((list, i) => list.map((o) => {
      if (!o.curv) return 0;
      const D = S.derivs(surfaces[i], o.u, o.v, 1), d = o.du ? D[1][0] : D[0][1];
      const nbN = S.normal(o.nb, ...o.uv), t = V.sub(d, V.mul(nbN, V.dot(d, nbN)));
      return S.normalCurvature(o.nb, ...o.uv, V.norm(t)) * V.dot(t, t) * (V.dot(nbN, o.n) < 0 ? -1 : 1);
    }));
    if (round < 8) continue;                                       // the seams are still loose: nothing to judge yet
    const m = measure(ring, surfaces, tol);
    m.surfaces = surfaces; m.spans = spans;
    const score = worstOf(m, tol);
    if (!best || score < best.score) best = { ...m, score };
    else if (round >= 12 && score > best.score * 0.98) break;
    if (score <= 0.5) break;
  }
  return best;
}

/** How far the worst outer edge or seam is past its limit (≤ 1: all met). */
function worstOf(m, tol) {
  let w = 0;
  for (const e of m.edges) {
    w = Math.max(w, e.gap / tol.g0);
    if (e.level >= 1) w = Math.max(w, e.angle / tol.g1);
    if (e.level >= 2) w = Math.max(w, Math.min(e.dk / tol.g2, e.rel / tol.g2rel));
  }
  return Math.max(w, m.seams.angle / tol.g1, m.seams.gap / tol.g0, m.folded ? 1e6 : 0);
}

const angleBetween = (a, b) => Math.atan2(V.len(V.cross(a, b)), Math.abs(V.dot(a, b))) * DEG;

/** Gap, angle and curvature difference of every outer edge (both its halves) and of every seam, on the exact patches. */
function measure(ring, surfaces, tol) {
  const N = ring.length;
  const edges = ring.map((e, i) => {
    let gap = 0, angle = 0, dk = 0, rel = 0;
    const next = (i + 1) % N;
    for (const [k, along] of [[i, 'u'], [next, 'v']]) {
      const s = surfaces[k];
      for (let q = 0; q < CHECK; q++) {
        const t = q / (CHECK - 1), u = along === 'u' ? t : 0, v = along === 'u' ? 0 : t;
        const p = S.point(s, u, v), cp = C.closestParam(e.curve, p);
        gap = Math.max(gap, cp.d);
        if (!e.neighbor) continue;
        const key = k + along + q;
        const nb = near(e.neighbor, p, e.seen.get(key));
        e.seen.set(key, nb.uv);
        gap = Math.max(gap, nb.d);
        if (e.level < 1) continue;
        const nA = S.normal(s, u, v);
        angle = Math.max(angle, angleBetween(nA, nb.n));
        if (e.level < 2) continue;
        const d = V.norm(V.cross(nA, C.derivs(e.curve, cp.u, 1)[1]));
        const flip = V.dot(nA, nb.n) < 0, nB = flip ? V.mul(nb.n, -1) : nb.n;
        const kA = S.normalCurvature(s, u, v, d);
        const kB = S.normalCurvature(e.neighbor, ...nb.uv, V.norm(V.sub(d, V.mul(nB, V.dot(d, nB))))) * (flip ? -1 : 1);
        const diff = Math.abs(kA - kB), big = Math.max(Math.abs(kA), Math.abs(kB));
        if (diff > dk) { dk = diff; rel = big > 1e-300 ? diff / big : 0; }
      }
    }
    const met = gap <= tol.g0 && (e.level < 1 || angle <= tol.g1) && (e.level < 2 || dk <= tol.g2 || rel <= tol.g2rel);
    return { index: e.index, level: e.level, match: ['position', 'tangent', 'curvature'][e.level], gap, angle, dk, rel, met };
  });
  let angle = 0, gap = 0, worst = 0, folded = false;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let q = 0; q < CHECK; q++) {
      const t = q / (CHECK - 1);
      gap = Math.max(gap, V.dist(S.point(surfaces[i], 1, t), S.point(surfaces[j], t, 1)));
      const a = angleBetween(S.normal(surfaces[i], 1, t), S.normal(surfaces[j], t, 1));
      if (a > angle) { angle = a; worst = i; }
    }
    // a fold: the patch's own normal turns over between neighbouring places
    for (let u = 1; u < 8; u++) for (let v = 1; v < 8; v++) {
      if (V.dot(S.normal(surfaces[i], u / 8, v / 8), S.normal(surfaces[i], (u - 0.5) / 8, (v - 0.5) / 8)) < 0.3) folded = true;
    }
  }
  return { edges, seams: { angle, gap, worst, met: angle <= tol.g1 && gap <= tol.g0 }, folded };
}

export function fillHole({ edges, height = 0, tol = G.TOL }) {
  const curves = edges.map((e) => C.reparam(e.curve, 0, 1));
  const order = orderRing(curves, CLOSE);
  const h = Number(height);
  if (!Number.isFinite(h) || Math.abs(h) > 1e6) fail('nurbs.err.fill_height');
  let ring = order.map(({ i, flip }) => {
    const curve = flip ? C.reverse(curves[i]) : curves[i];
    const neighbor = edges[i].neighbor || null;
    const match = edges[i].match || (neighbor ? 'tangent' : 'position');
    if (!(match in LEVEL)) fail('nurbs.err.continuity');
    return { index: i, curve, neighbor, level: neighbor ? LEVEL[match] : 0, seen: new Map() };
  });
  const middle = (c) => { const L = C.arcLength(c); if (!(L > CLOSE)) fail('nurbs.err.fill_short'); return C.paramAtLength(c, L / 2); };
  // the ring's own normal (Newell, over points along the edges)
  const loop = ring.flatMap((e) => Array.from({ length: 8 }, (_, q) => C.point(e.curve, q / 8)));
  let nw = [0, 0, 0];
  for (let q = 0; q < loop.length; q++) nw = V.add(nw, V.cross(loop[q], loop[(q + 1) % loop.length]));
  let navg = V.norm(nw);
  // turn the ring so the fill faces the way its neighbours do
  let agree = 0;
  for (const e of ring) if (e.neighbor) agree += V.dot(near(e.neighbor, C.point(e.curve, 0.5)).n, navg);
  if (agree < 0) { ring = ring.reverse().map((e) => ({ ...e, curve: C.reverse(e.curve) })); navg = V.mul(navg, -1); }
  ring = ring.map((e) => ({ ...e, um: middle(e.curve) }));
  // two edges that run straight into each other leave their patch a corner of 180 degrees, where it has no normal
  ring.forEach((e, i) => {
    const prev = ring[(i + ring.length - 1) % ring.length];
    const a = C.tangent(prev.curve, 1), b = C.tangent(e.curve, 0);
    const turn = V.angle(a, b) * DEG;
    if (turn < MIN_TURN || turn > 180 - MIN_TURN) fail('nurbs.err.fill_straight', { at: C.point(e.curve, 0).map((v) => +v.toPrecision(5)).join(', ') });
  });
  // the middle point: the mean of the edge middles, lifted as the neighbours' tangent planes ask. For each tangent edge the height
  // is that of the circle that leaves the edge middle in the neighbour's tangent plane and arrives level (exact on a sphere).
  const mids = ring.map((e) => C.point(e.curve, e.um));
  const M0 = V.mul(mids.reduce((a, b) => V.add(a, b), [0, 0, 0]), 1 / mids.length);
  let lift = 0, count = 0;
  ring.forEach((e, i) => {
    if (!e.neighbor || e.level < 1) return;
    let nb = near(e.neighbor, mids[i]).n;
    if (V.dot(nb, navg) < 0) nb = V.mul(nb, -1);
    const c = V.dot(nb, navg);
    if (c < 0.2) return;                                             // a wall across the hole says nothing about the height
    const to = V.sub(M0, mids[i]), up = V.dot(to, navg), flat = V.sub(to, V.mul(navg, up));
    const theta = Math.acos(Math.min(1, c)), side = -V.dot(flat, nb);   // > 0: the tangent plane rises towards the middle
    lift += -up + Math.sign(side) * V.len(flat) * Math.tan(theta / 2);
    count++;
  });
  const centre = V.add(M0, V.mul(navg, (count ? lift / count : 0) + h));
  let best = null, last = Infinity;
  for (const spans of LEVELS) {
    const r = solveLevel(ring, centre, navg, spans, tol);
    if (!best || r.score < best.score) best = r;
    // a limit that more spans do not bring nearer (two neighbours that disagree at a corner) is left as it is
    if (best.score <= 1 || r.score > last * 0.9) break;
    last = r.score;
  }
  return {
    surfaces: best.surfaces,
    edges: best.edges.map(({ level, ...e }) => e).sort((a, b) => a.index - b.index),
    order: ring.map((e) => e.index),
    seams: best.seams, folded: best.folded, centre, normal: navg, spans: best.spans, height: h,
    met: best.edges.every((e) => e.met) && best.seams.met,
  };
}
