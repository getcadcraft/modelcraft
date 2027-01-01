/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * setback.js — MW.1330: a SET-BACK corner where three rounded (or beveled) edges of three flat faces meet. Written from the plain
 * geometry; no other program's code or pages read.
 *
 * With the corner at P and the edges along the unit directions d1, d2, d3, face k holds the two edges other than k. A round of radius r_i
 * on edge i is a cylinder; a bevel of distance c is a flat strip. A set-back s_i cuts round i at the plane square to edge i at distance s_i
 * from P: its end is an arc (a straight line for a bevel) from the touch point on one face to the touch point on the other. On each face a
 * curve in the face (a cubic, tangent to the two touch lines; a straight line for a bevel) joins the two touch points. The three end arcs and
 * three face curves bound a six-sided opening. It is filled from one centre point C: a seam runs from C to the middle of each face curve and
 * of each arc, which gives three patches (one per arc), each split along the arc's middle seam into two four-sided faces: six in all. Each
 * face is a degree 11 Bézier patch whose edges are the curves above and whose tangent planes along every edge are given (the face, the
 * cylinder, or the seam's own blend of normals), solved as a small least-squares problem with a fairing term. The result is then measured:
 * the gap and the angle across every one of the twelve seams of the corner.
 *
 *   analyse(doc, solidId, edges [{a, b, r}], { chamfer, tol, chainsOf }) → { corners: [...], faces, sw }
 *   plan(corner, setback) → the lengths checked (refusals thrown) → { s: [s1, s2, s3], sphere: bool }
 *   apply(doc, solidId, jobs, { tol, filletSurfaces }) → { doc, corners: [{ gap, angle, faces, centre }], volume, area }
 */
import * as C from './curve.js';
import * as S from './surface.js';
import * as T from './trim.js';
import * as K from './construct.js';
import * as V from './vec.js';
import * as B from './solid.js';

const { fail } = C;
const DEG = 180 / Math.PI;
const N = 11;   // the patches' degree
const r4 = (x) => Math.round(x * 1e4) / 1e4;
export const pairKey = (a, b) => [a, b].sort().join('|');

/** The outward unit normal of a flat face (from the sewn mesh, which is oriented outward), or null when the face is not flat. */
function flatNormal(faces, sw, fi, size) {
  const s = faces[fi].surface, P = sw.positions, pos = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  const n = S.normal(s, ...[S.domainU(s), S.domainV(s)].map((d) => (d[0] + d[1]) / 2));
  const p0 = s.cvs[0][0];
  if (!s.cvs.every((row) => row.every((q) => Math.abs(V.dot(V.sub(q, p0), n)) <= 1e-7 * size))) return null;
  let sum = 0;
  for (let t = 0; t < sw.triangles; t++) {
    if (sw.triFace[t] !== fi) continue;
    const p = [0, 1, 2].map((j) => pos(sw.tris[t * 3 + j]));
    sum += V.dot(V.cross(V.sub(p[1], p[0]), V.sub(p[2], p[0])), n);
  }
  return sum >= 0 ? n : V.mul(n, -1);
}

/**
 * The corners of the picked edges: every point where picked edges end two or more at a time. `edges` = [{ a, b, r }] (face ids; r the
 * radius, or the bevel distance with `chamfer`). chainsOf(sw, ia, ib) is blend.js's edge finder. A corner that cannot be set back says why
 * in `why` (two: only two picked edges there; four; mixed; curved; angle).
 */
export function analyse(doc, solidId, edges, { chamfer = false, tol = B.TOL, chainsOf }) {
  const faces = B.facesOf(doc, solidId), sol = B.solid(doc, solidId) || fail('nurbs.err.no_solid', { id: solidId });
  const sw = B.sew(faces, { tol });
  if (!sw.closed) fail('nurbs.err.solid_open', { name: sol.name || sol.id, edges: sw.openEdges + sw.nonManifold, gap: r4(sw.gap || 0), tol });
  const P = sw.positions, pos = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  const size = Math.max(1e-9, V.dist(lo, hi)), eps = 1e-6 * size;
  const found = [];
  for (const e of edges) {
    const ia = faces.findIndex((f) => f.id === e.a), ib = faces.findIndex((f) => f.id === e.b);
    if (ia < 0 || ib < 0 || ia === ib) continue;
    const ch = chainsOf(sw, ia, ib);
    if (ch.length !== 1 || ch[0].closed) continue;
    const segs = ch[0].segs, v0 = segs[0].a, v1 = segs[segs.length - 1].b, p0 = pos(v0), p1 = pos(v1);
    const mid = segs[Math.floor(segs.length / 2)];
    const nb = flatNormal(faces, sw, ib, size), na = flatNormal(faces, sw, ia, size);
    const convex = nb ? V.dot(V.sub(pos(mid.third), V.lerp(pos(mid.a), pos(mid.b), 0.5)), nb) < 0 : true;
    const L = V.dist(p0, p1);
    found.push({ a: e.a, b: e.b, ia, ib, r: e.r, ends: [{ v: v0, P: p0 }, { v: v1, P: p1 }], L, convex, flat: !!(na && nb), straight: segs.every((s) => V.len(V.cross(V.sub(pos(s.a), p0), V.norm(V.sub(p1, p0)))) <= eps) });
  }
  const groups = [];
  found.forEach((e, i) => e.ends.forEach((q, k) => {
    let g = groups.find((x) => V.dist(x.P, q.P) <= eps);
    if (!g) groups.push(g = { P: q.P, v: q.v, list: [] });
    g.list.push({ i, k });
  }));
  const corners = [];
  for (const g of groups) {
    if (g.list.length < 2) continue;
    const near = new Set();
    for (let t = 0; t < sw.triangles; t++) for (let j = 0; j < 3; j++) if (V.dist(pos(sw.tris[t * 3 + j]), g.P) <= eps) near.add(sw.triFace[t]);
    const es = g.list.map(({ i, k }) => ({ ...found[i], far: found[i].ends[1 - k].P }));
    const c = { point: g.P, faces: [...near].map((i) => faces[i].id).sort(), edges: es, size, why: null, chamfer };
    c.key = c.faces.join('|');
    corners.push(c);
    if (near.size > 3 || es.length > 3) { c.why = 'four'; continue; }
    if (es.length < 3) { c.why = 'two'; continue; }
    if (!es.every((e) => e.flat && e.straight)) { c.why = 'curved'; continue; }
    if (!es.every((e) => e.convex === es[0].convex)) { c.why = 'mixed'; continue; }
    frame(c, faces, sw);
  }
  // what each edge leaves room for at its other end: that corner's own set-back (the caller gives it), else the meeting rounds there
  for (const c of corners) for (const e of c.edges) {
    const other = corners.find((o) => o !== c && V.dist(o.point, e.far) <= eps);
    e.farCorner = other ? other.key : null;
    e.farUse = other ? Math.max(0, ...other.edges.filter((x) => pairKey(x.a, x.b) !== pairKey(e.a, e.b)).map((x) => x.r)) : 0;
  }
  for (const c of corners) if (!c.why) limits(c, faces);
  return { corners, faces, sw, size };
}

/** The corner's own directions: d (edges from P), m (each face's normal towards the other edge: into the corner's three faces), angles. */
function frame(c, faces, sw) {
  const P = c.point;
  c.d = c.edges.map((e) => V.norm(V.sub(e.far, P)));
  c.faceIds = [null, null, null];
  c.edges.forEach((e, i) => e.pair = [e.a, e.b]);
  for (let k = 0; k < 3; k++) {
    // face k is the face that does not lie on edge k
    const onK = new Set(c.edges[k].pair), id = c.faces.find((f) => !onK.has(f));
    c.faceIds[k] = id;
  }
  c.m = [0, 1, 2].map((k) => {
    const [i, j] = [0, 1, 2].filter((x) => x !== k);
    let m = V.norm(V.cross(c.d[i], c.d[j]));
    if (V.dot(m, c.d[k]) < 0) m = V.mul(m, -1);
    return m;
  });
  c.convex = c.edges[0].convex;
  for (const [j, k] of [[0, 1], [1, 2], [0, 2]]) {
    const angle = 180 - Math.acos(Math.max(-1, Math.min(1, V.dot(c.m[j], c.m[k])))) * DEG;
    if (angle < 30 - 1e-6 || angle > 150 + 1e-6) { c.why = 'angle'; c.angle = r4(angle); }
  }
  void faces; void sw;
}

/** The touch line of edge i on face k: a point of it beside P (its direction is d_i). */
function touch(c, i, k) {
  const e = c.edges[i];
  if (c.chamfer) {   // in the face, square to the edge, towards the face
    const j = [0, 1, 2].find((x) => x !== i && x !== k);
    const w = V.norm(V.sub(c.d[j], V.mul(c.d[i], V.dot(c.d[j], c.d[i]))));
    return V.add(c.point, V.mul(w, e.r));
  }
  return V.add(c.point, V.sub(axisOffset(c, i), V.mul(c.m[k], e.r)));
}
/** The round's centre line: P + o + t d_i with o square to the edge and r away from both of its faces. */
function axisOffset(c, i) {
  const [j, k] = [0, 1, 2].filter((x) => x !== i), r = c.edges[i].r;
  const X = V.solve([c.m[j], c.m[k], c.d[i]], [[r], [r], [0]]);
  return X.map((x) => x[0]);
}
/** Where the touch lines of the two edges of face k cross: the distance along each edge, and the point. */
function crossing(c, k) {
  const [i, j] = [0, 1, 2].filter((x) => x !== k);
  const a = touch(c, i, k), b = touch(c, j, k), d = c.d[i], e = c.d[j], w = V.sub(b, a), de = V.dot(d, e), det = 1 - de * de;
  const t = (V.dot(w, d) - de * V.dot(w, e)) / det, u = (de * V.dot(w, d) - V.dot(w, e)) / det;
  return { i, j, X: V.add(a, V.mul(d, t)), [i]: t, [j]: u };
}

/** Is a point of round i's end section cut away (convex) or covered (concave) by round j? */
function hidden(c, j, p) {
  const [f, g] = [0, 1, 2].filter((x) => x !== j), r = c.edges[j].r;
  const q = V.sub(p, c.point), o = axisOffset(c, j), rad = V.sub(q, o), across = V.sub(rad, V.mul(c.d[j], V.dot(rad, c.d[j])));
  const h1 = V.dot(q, c.m[f]), h2 = V.dot(q, c.m[g]);
  return h1 < r - 1e-9 * r && h2 < r - 1e-9 * r && V.len(across) > r * (1 + 1e-9);
}

/** Point t (0 = on face j0, 1 = on face j1) of the end section of round i at distance s along its edge. */
function endPoint(c, i, s, t) {
  const [j, k] = [0, 1, 2].filter((x) => x !== i);
  if (c.chamfer) return V.add(V.lerp(touch(c, i, j), touch(c, i, k), t), V.mul(c.d[i], s));
  const u0 = V.mul(c.m[j], -1), u1 = V.mul(c.m[k], -1), ang = V.angle(u0, u1), sn = Math.sin(ang);
  const u = V.add(V.mul(u0, Math.sin((1 - t) * ang) / sn), V.mul(u1, Math.sin(t * ang) / sn));
  return V.add(c.point, V.add(axisOffset(c, i), V.add(V.mul(c.d[i], s), V.mul(u, c.edges[i].r))));
}

/** Each edge's least set-back (the face curve must not fold and no other round may reach the cut), default, sphere distance. */
function limits(c, faces) {
  const cross = [0, 1, 2].map((k) => crossing(c, k));
  const rMax = Math.max(...c.edges.map((e) => e.r));
  c.edges.forEach((e, i) => {
    const x = Math.max(...[0, 1, 2].filter((k) => k !== i).map((k) => cross[k][i]));
    let least = x + 0.1 * e.r;
    const clear = (s) => {
      if (c.chamfer) return true;
      for (let q = 0; q <= 16; q++) { const p = endPoint(c, i, s, q / 16); if ([0, 1, 2].some((j) => j !== i && hidden(c, j, p))) return false; }
      return true;
    };
    if (!clear(least)) {
      let a = least, b = Math.max(e.L, least * 4);
      for (let it = 0; it < 40; it++) { const m = (a + b) / 2; if (clear(m)) b = m; else a = m; }
      least = b + 0.02 * e.r;
    }
    e.mitre = x;
    e.least = Math.ceil(least * 100 - 1e-6) / 100;
    e.def = Math.max(e.least, Math.ceil((e.r + rMax) * 100 - 1e-6) / 100);
    e.most = e.L - e.farUse;
  });
  void faces;
  // today's sphere patch: three square faces, one radius
  const square = [[0, 1], [1, 2], [0, 2]].every(([j, k]) => Math.abs(V.dot(c.m[j], c.m[k])) < 1e-9);
  c.sphereable = !c.chamfer && square && c.edges.every((e) => Math.abs(e.r - c.edges[0].r) <= 1e-9 * e.r);
}

/**
 * The set-back lengths of one corner, checked. `want` = { distance, each: { 'faceA|faceB': mm } }; `farSet` = the set-back already asked for
 * at the other end of an edge (key → each), for the room an edge leaves. → { s: [s1, s2, s3], sphere }
 */
export function plan(c, want, names, farSet = () => null) {
  const nm = c.faces.map(names).join(', ');
  if (c.why) fail('nurbs.err.setback_' + c.why, { name: nm, angle: c.angle });
  const s = c.edges.map((e) => {
    const x = want.each && want.each[pairKey(e.a, e.b)];
    const v = x !== undefined && x !== null && x !== '' ? Number(x) : (want.distance !== undefined && want.distance !== null && want.distance !== '' ? Number(want.distance) : e.def);
    if (!Number.isFinite(v) || v < 0) fail('nurbs.err.setback_value', { name: nm });
    return v;
  });
  if (c.sphereable && (s.every((v) => v === 0) || s.every((v, i) => Math.abs(v - c.edges[i].r) <= 1e-9 * v))) return { s, sphere: true };
  c.edges.forEach((e, i) => {
    const far = farSet(e), most = far === null ? e.most : e.L - far;
    const max = Math.floor((most - 0.001 * e.L) * 100) / 100;
    const en = names(e.a) + ', ' + names(e.b);
    if (e.least > max) fail('nurbs.err.setback_room', { name: en, least: e.least, max: Math.max(0, max) });
    if (s[i] < e.least - 1e-9) fail('nurbs.err.setback_least', { name: en, least: e.least });
    if (s[i] > max + 1e-9) fail('nurbs.err.setback_long', { name: en, max });
  });
  return { s, sphere: false };
}

// ------------------------------------------------------------------------------------------------ curves and patches

const bern = (n, t) => { const b = new Array(n + 1).fill(0); b[0] = 1; for (let j = 1; j <= n; j++) { let prev = 0; for (let k = 0; k < j; k++) { const x = b[k]; b[k] = prev + (1 - t) * x; prev = t * x; } b[j] = prev; } return b; };
const bez = (Q, t) => { const b = bern(Q.length - 1, t); return [0, 1, 2].map((k) => Q.reduce((x, q, i) => x + q[k] * b[i], 0)); };
const bezD = (Q, t) => V.mul(bez(Q.slice(1).map((q, i) => V.sub(q, Q[i])), t), Q.length - 1);
const raise = (Q, n) => { let c = Q; while (c.length - 1 < n) { const m = c.length; c = Array.from({ length: m + 1 }, (_, i) => (i === 0 ? c[0] : i === m ? c[m - 1] : V.lerp(c[i], c[i - 1], i / m))); } return c; };
const splitHalf = (Q) => { const left = [], right = []; let c = Q; while (c.length) { left.push(c[0]); right.unshift(c[c.length - 1]); c = c.slice(1).map((q, i) => V.lerp(c[i], q, 0.5)); } return [left, right]; };

/** A degree N Bézier with the given ends through f(t), t in 0..1 (least squares at 48 places). */
function fitBez(f) {
  const a = f(0), b = f(1), M = Array.from({ length: N - 1 }, () => new Array(N - 1).fill(0)), R = Array.from({ length: N - 1 }, () => [0, 0, 0]);
  for (let s = 1; s < 48; s++) {
    const t = s / 48, w = bern(N, t), p = f(t), rest = [0, 1, 2].map((k) => p[k] - w[0] * a[k] - w[N] * b[k]);
    for (let i = 1; i < N; i++) { for (let j = 1; j < N; j++) M[i - 1][j - 1] += w[i] * w[j]; for (let k = 0; k < 3; k++) R[i - 1][k] += w[i] * rest[k]; }
  }
  return [a, ...V.solve(M, R), b];
}

const patchSurface = (G) => ({ degU: N, degV: N, knotsU: [...new Array(N + 1).fill(0), ...new Array(N + 1).fill(1)], knotsV: [...new Array(N + 1).fill(0), ...new Array(N + 1).fill(1)], cvs: G, w: null });

/**
 * One four-sided face: sides v0 (u), u1 (v), v1 (u), u0 (v) as degree N control rows, and the normal wanted along each side (or null:
 * position only). The inner control points come from the fairing term and, strongly weighted, "cross derivative square to the normal".
 */
function solvePatch(v0, u1, v1, u0, normals) {
  const G = Array.from({ length: N + 1 }, () => new Array(N + 1).fill(null));
  for (let i = 0; i <= N; i++) { G[i][0] = v0[i]; G[i][N] = v1[i]; }
  for (let j = 0; j <= N; j++) { G[0][j] = u0[j]; G[N][j] = u1[j]; }
  const inner = N - 1, n = inner * inner * 3;
  const M = Array.from({ length: n }, () => new Array(n).fill(0)), R = Array.from({ length: n }, () => [0]);
  const id = (i, j) => (i > 0 && i < N && j > 0 && j < N ? ((i - 1) * inner + (j - 1)) * 3 : -1);
  const rows = [];
  // one equation: Σ coef · (control point, dotted with `dir`)
  const add = (terms, dir, w) => {
    const vars = [], cf = []; let rhs = 0;
    for (const [i, j, c] of terms) {
      const at = id(i, j);
      for (let k = 0; k < 3; k++) {
        const x = c * dir[k] * w;
        if (x === 0) continue;
        if (at < 0) rhs -= x * G[i][j][k]; else { vars.push(at + k); cf.push(x); }
      }
    }
    for (let a = 0; a < vars.length; a++) { R[vars[a]][0] += cf[a] * rhs; for (let b = 0; b < vars.length; b++) M[vars[a]][vars[b]] += cf[a] * cf[b]; }
    rows.push({ terms, dir, w });
  };
  const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const ax of AX) {
    if (i > 0 && i < N) add([[i - 1, j, 1], [i, j, -2], [i + 1, j, 1]], ax, 1);
    if (j > 0 && j < N) add([[i, j - 1, 1], [i, j, -2], [i, j + 1, 1]], ax, 1);
    if (i < N && j < N) add([[i, j, 1], [i + 1, j, -1], [i, j + 1, -1], [i + 1, j + 1, 1]], ax, Math.SQRT2);
  }
  const SIDES = [(j) => [[1, j], [0, j]], (j) => [[N, j], [N - 1, j]], (i) => [[i, 1], [i, 0]], (i) => [[i, N], [i, N - 1]]];
  const order = [normals.u0, normals.u1, normals.v0, normals.v1];
  order.forEach((nf, side) => {
    if (!nf) return;
    for (let s = 1; s < 24; s++) {
      const t = s / 24, b = bern(N, t), nn = nf(t), terms = [];
      for (let q = 0; q <= N; q++) { const [hi, lo] = SIDES[side](q); terms.push([hi[0], hi[1], N * b[q]], [lo[0], lo[1], -N * b[q]]); }
      add(terms, nn, 200);
    }
  });
  for (let a = 0; a < n; a++) M[a][a] += 1e-12;
  const X = V.solve(M, R);
  if (!X) fail('nurbs.err.setback_fill');
  for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) { const at = id(i, j); G[i][j] = [X[at][0], X[at + 1][0], X[at + 2][0]]; }
  let energy = 0;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    if (i > 0 && i < N) energy += V.len(V.add(V.sub(G[i - 1][j], V.mul(G[i][j], 2)), G[i + 1][j])) ** 2;
    if (j > 0 && j < N) energy += V.len(V.add(V.sub(G[i][j - 1], V.mul(G[i][j], 2)), G[i][j + 1])) ** 2;
  }
  return { G, surface: patchSurface(G), energy };
}

/**
 * The corner's curves and faces for the lengths s and the centre at `lambda` of the way from P to the mean of the three arc middles.
 * → { patches: [{ surface, sides }], springs, measure }
 */
function fill(c, s, lambda, position) {
  const P = c.point;
  const T3 = [0, 1, 2].map((k) => { const o = {}; for (const i of [0, 1, 2]) if (i !== k) o[i] = V.add(touch(c, i, k), V.mul(c.d[i], s[i])); return o; });
  // the face curve on face k from edge i's touch point to edge j's, i < j
  const springs = [0, 1, 2].map((k) => {
    const x = crossing(c, k), { i, j } = x, a = T3[k][i], b = T3[k][j];
    const lam = c.chamfer ? null : 0.6;
    const full = lam === null ? [a, b] : [a, V.lerp(a, x.X, lam), V.lerp(b, x.X, lam), b];
    const cubic = raise(full, 3);
    const [h0, h1] = splitHalf(cubic);
    return { i, j, X: x.X, cubic, M: h0[h0.length - 1], half: { [i]: raise(h0, N), [j]: raise(h1.slice().reverse(), N) }, tanM: V.norm(bezD(cubic, 0.5)) };
  });
  const arcMid = [0, 1, 2].map((i) => endPoint(c, i, s[i], 0.5));
  const mean = V.mul(arcMid.reduce((a, b) => V.add(a, b), [0, 0, 0]), 1 / 3);
  const Cp = V.lerp(P, mean, lambda);
  // normals point from the corner's air (convex) or solid (concave) side towards P's faces: face k's is −m_k
  const axis = (i) => V.add(P, axisOffset(c, i));
  const cylN = (i, x) => { const q = V.sub(x, axis(i)); return V.norm(V.sub(q, V.mul(c.d[i], V.dot(q, c.d[i])))); };
  const bevelN = (i) => { const [j, k] = [0, 1, 2].filter((x) => x !== i); let n = V.norm(V.cross(c.d[i], V.sub(touch(c, i, k), touch(c, i, j)))); if (V.dot(n, V.add(c.m[j], c.m[k])) > 0) n = V.mul(n, -1); return n; };
  const midN = [0, 1, 2].map((i) => (c.chamfer ? bevelN(i) : cylN(i, arcMid[i])));
  const nC = V.norm(midN.reduce((a, b) => V.add(a, b), [0, 0, 0]));
  const planar = (v, n) => V.sub(v, V.mul(n, V.dot(v, n)));
  // a seam from the boundary point Q (its normal n0, leaving it along `tau`) to the centre
  const seam = (Q, n0, tau) => {
    const h = V.dist(Q, Cp) / 3;
    const out = V.norm(planar(V.sub(Q, Cp), nC));
    const cub = [Q, V.add(Q, V.mul(tau, h)), V.add(Cp, V.mul(out, h)), Cp];
    const ctl = raise(cub, N);
    const normal = (t) => { const u = t * t * (3 - 2 * t), n = V.lerp(n0, nC, u), d = V.norm(bezD(cub, t)); return V.norm(planar(n, d)); };
    return { toC: ctl, fromC: ctl.slice().reverse(), normal, fromCNormal: (t) => normal(1 - t) };
  };
  const mSeam = springs.map((sp, k) => {
    const n0 = V.mul(c.m[k], -1);
    let tau = V.norm(V.cross(c.m[k], sp.tanM));
    if (V.dot(tau, V.sub(Cp, sp.M)) < 0) tau = V.mul(tau, -1);
    return seam(sp.M, n0, tau);
  });
  const nSeam = [0, 1, 2].map((i) => {
    let tau = V.mul(c.d[i], -1);
    if (c.chamfer) tau = V.norm(planar(V.sub(Cp, arcMid[i]), midN[i]));
    return seam(arcMid[i], midN[i], tau);
  });
  const patches = [];
  for (let i = 0; i < 3; i++) for (const k of [0, 1, 2]) {
    if (k === i) continue;
    const [j0] = [0, 1, 2].filter((x) => x !== i), end = k === j0 ? 0 : 1;   // the section runs from face j0 (t = 0) to the other (t = 1)
    const atArc = (t) => endPoint(c, i, s[i], 0.5 + (end - 0.5) * t);
    const v0 = fitBez(atArc), sp = springs[k], u1 = sp.half[i], v1 = mSeam[k].fromC, u0 = nSeam[i].toC;
    const normals = position ? {} : {
      v0: (t) => (c.chamfer ? midN[i] : cylN(i, atArc(t))),
      u1: () => V.mul(c.m[k], -1),
      v1: mSeam[k].fromCNormal,
      u0: nSeam[i].normal,
    };
    const p = solvePatch(v0, u1, v1, u0, normals);
    patches.push({ ...p, i, k });
  }
  return { patches, springs, arcMid, centre: Cp, midN, cylN, bevelN, s, T3, position };
}

/** Gap (mm) and angle (degrees) across the twelve seams: three arcs and three face curves (six halves each) and six inner seams. */
function measure(c, f) {
  let gap = 0, angle = 0, inner = 0, folded = false;
  const K = 32;
  const ang = (a, b) => Math.atan2(V.len(V.cross(a, b)), Math.abs(V.dot(a, b))) * DEG;
  const nAt = (p, u, v) => S.normal(p.surface, u, v);
  for (const p of f.patches) {
    for (let q = 1; q < K; q++) {
      const t = q / K;
      // the arc (v = 0): distance to the round (or the bevel's plane), normal against it
      const a = S.point(p.surface, t, 0);
      if (c.chamfer) { const i = p.i, [j] = [0, 1, 2].filter((x) => x !== i); gap = Math.max(gap, Math.abs(V.dot(V.sub(a, touch(c, i, j)), f.midN[i]))); if (!f.position) angle = Math.max(angle, ang(nAt(p, t, 0), f.midN[i])); }
      else {
        const x = V.sub(a, V.add(c.point, axisOffset(c, p.i))), rad = V.sub(x, V.mul(c.d[p.i], V.dot(x, c.d[p.i])));
        gap = Math.max(gap, Math.abs(V.len(rad) - c.edges[p.i].r), Math.abs(V.dot(V.sub(a, c.point), c.d[p.i]) - f.s[p.i]));
        angle = Math.max(angle, ang(nAt(p, t, 0), V.norm(rad)));
      }
      // the face curve (u = 1): distance to the face's plane, normal against it
      const b = S.point(p.surface, 1, t);
      gap = Math.max(gap, Math.abs(V.dot(V.sub(b, c.point), c.m[p.k])));
      if (!f.position) angle = Math.max(angle, ang(nAt(p, 1, t), c.m[p.k]));
    }
  }
  // the inner seams: each is shared by two faces
  const shared = [];
  for (const p of f.patches) { shared.push({ key: 'n' + p.i, p, at: (t) => [0, t] }, { key: 'm' + p.k, p, at: (t) => [1 - t, 1] }); }
  for (const a of shared) for (const b of shared) {
    if (a.key !== b.key || f.patches.indexOf(a.p) >= f.patches.indexOf(b.p)) continue;
    for (let q = 0; q <= K; q++) {
      const t = q / K, ua = a.at(t), ub = b.at(t);
      gap = Math.max(gap, V.dist(S.point(a.p.surface, ...ua), S.point(b.p.surface, ...ub)));
      if (!f.position && q > 0) inner = Math.max(inner, ang(nAt(a.p, ...ua), nAt(b.p, ...ub)));
    }
  }
  // a fold: a face whose own normal turns over
  for (const p of f.patches) {
    let ref = null;
    for (let u = 1; u < 8 && !folded; u++) for (let v = 1; v < 8; v++) {
      const n = nAt(p, u / 8, v / 8), m = nAt(p, (u - 0.5) / 8, (v - 0.5) / 8);
      if (V.dot(n, m) < 0.5) { folded = true; break; }
      ref = n;
    }
    void ref;
  }
  return { gap, angle: Math.max(angle, inner), outer: angle, inner, folded };
}

/** The centre's place: from half way, moved to the least angle error (ties within 0.05 degree go to the fairer patches). */
function bestFill(c, s, position) {
  const tried = [];
  const run = (l) => {
    if (tried.some((x) => Math.abs(x.l - l) < 1e-9)) return;
    const f = fill(c, s, l, position), m = measure(c, f);
    tried.push({ l, f, m, energy: f.patches.reduce((a, p) => a + p.energy, 0) });
  };
  const good = () => {
    const ok = tried.filter((x) => !x.m.folded);
    const list = ok.length ? ok : tried;
    const least = Math.min(...list.map((x) => x.m.angle));
    return list.filter((x) => x.m.angle <= least + 0.05).sort((a, b) => a.energy - b.energy)[0];
  };
  for (const l of [0.5, 0.65, 0.8, 0.95]) run(l);
  for (const d of [0.07, 0.035]) { const at = good().l; run(at - d); run(at + d); }
  return good();
}

/** The six touch points in one plane? → its normal, else null (a bevel corner is then one flat face). */
function onePlane(c, s) {
  const pts = [];
  for (let k = 0; k < 3; k++) for (const i of [0, 1, 2]) if (i !== k) pts.push({ p: V.add(touch(c, i, k), V.mul(c.d[i], s[i])), i, k });
  const at = (i, k) => pts.find((x) => x.i === i && x.k === k).p;
  const n = V.norm(V.cross(V.sub(at(1, 2), at(0, 2)), V.sub(at(2, 0), at(0, 2))));
  if (!pts.every((x) => Math.abs(V.dot(V.sub(x.p, at(0, 2)), n)) <= 1e-9 * c.size)) return null;
  return { n, loop: [at(0, 2), at(1, 2), at(1, 0), at(2, 0), at(2, 1), at(0, 1)] };
}

/** The eighth of the sphere at a square corner of one radius: a quarter circle from face 1 to face 0 turned a quarter turn about edge 2. */
function sphereOctant(c) {
  const r = c.edges[0].r, centre = V.add(c.point, V.mul(V.add(V.add(c.d[0], c.d[1]), c.d[2]), r));
  const arc = C.arc(centre, V.mul(c.d[0], -1), V.mul(c.d[2], -1), r, 0, Math.PI / 2);
  const turn = V.dot(V.cross(c.d[2], V.mul(c.d[0], -1)), V.mul(c.d[1], -1)) > 0 ? 1 : -1;
  return K.revolve(arc, centre, V.mul(c.d[2], turn), Math.PI / 2).surface;
}

// ------------------------------------------------------------------------------------------------ an inside corner, built directly

/*
 * Three rounds added at one inside corner do not come out of the mesh Boolean closed, so these edges are built without it: each round is
 * its exact cylinder strip, the three faces are redrawn along the touch lines and face curves, and the face at each far end takes the
 * arc. A far end is either another inside corner built the same way, or a flat face square to the edge.
 */
function strip(c, i, from, to) {
  const [j, k] = [0, 1, 2].filter((x) => x !== i), r = c.edges[i].r;
  const u0 = V.mul(c.m[j], -1), u1 = V.mul(c.m[k], -1), y = V.norm(V.sub(u1, V.mul(u0, V.dot(u0, u1))));
  const centre = V.add(c.point, V.add(axisOffset(c, i), V.mul(c.d[i], from)));
  return K.extrude(C.arc(centre, u0, y, r, 0, V.angle(u0, u1)), V.mul(c.d[i], to - from)).surface;
}

const segDist = (p, a, b) => { const d = V.sub(b, a), t = Math.max(0, Math.min(1, V.dot(V.sub(p, a), d) / Math.max(1e-300, V.dot(d, d)))); return V.dist(p, V.add(a, V.mul(d, t))); };
const onFace = (s, p) => { const r = S.closestPoint(s, p); if (r.d > 1e-6 * Math.max(1, S.size(s))) fail('nurbs.err.setback_far'); return [r.u, r.v]; };
const springPoints = (c, k, s) => {
  const x = crossing(c, k), { i, j } = x, a = V.add(touch(c, i, k), V.mul(c.d[i], s[i])), b = V.add(touch(c, j, k), V.mul(c.d[j], s[j]));
  return { i, j, pts: Array.from({ length: 97 }, (_, q) => bez([a, V.lerp(a, x.X, 0.6), V.lerp(b, x.X, 0.6), b], q / 96)) };
};

/** A loop with some corners replaced: `swaps` = [{ at, before: (prevPoint) → the points to put there, drop: (p) → gone }]. */
function swap(s, loop, swaps, near) {
  let pts = loop.map((q) => ({ uv: q, p: S.point(s, q[0], q[1]) }));
  for (const w of swaps) {
    let hit = -1;
    for (let q = 0; q < pts.length; q++) if (V.dist(pts[q].p, w.at) <= near) { hit = q; break; }
    if (hit < 0) {   // the vertex is inside a straight run of the loop: put it in
      for (let q = 0; q < pts.length; q++) if (segDist(w.at, pts[q].p, pts[(q + 1) % pts.length].p) <= near) { pts.splice(q + 1, 0, { uv: onFace(s, w.at), p: w.at }); hit = q + 1; break; }
    }
    if (hit < 0) return null;
    const turned = [...pts.slice(hit + 1), ...pts.slice(0, hit)].filter((q) => V.dist(q.p, w.at) > near);
    const kept = turned.filter((q) => !w.drop(q.p));
    const prev = turned[turned.length - 1];
    pts = [...kept, ...w.put(prev.p).map((p) => ({ uv: onFace(s, p), p }))];
  }
  return pts.map((q) => q.uv);
}

/** The inside corners in `jobs` (those with `build`): → { loops: Map(faceId → outer), surfaces: [{ surface, job }] } */
function buildInside(jobs, faces, trimOf, tol) {
  const out = [], near = Math.max(10 * tol, 1e-5);
  const byFace = new Map();   // face id → swaps
  const put = (id, w) => { if (!byFace.has(id)) byFace.set(id, []); byFace.get(id).push(w); };
  const done = new Set();
  jobs.forEach((job, jn) => {
    if (!job.build) return;
    const c = job.corner, s = job.s;
    const springs = job.sphere ? null : [0, 1, 2].map((k) => springPoints(c, k, s));
    // the far end of each edge: another built corner, or the face there
    const far = c.edges.map((e, i) => {
      const other = jobs.find((o) => o !== job && o.build && V.dist(o.corner.point, e.far) <= near);
      if (!other) return { to: e.L, other: null };
      const oi = other.corner.edges.findIndex((x) => pairKey(x.a, x.b) === pairKey(e.a, e.b));
      return { to: e.L - other.s[oi], other };
    });
    for (let k = 0; k < 3; k++) {
      const [i, j] = [0, 1, 2].filter((x) => x !== k);
      const ei = c.d[i], ej = c.d[j];
      const Ti = V.add(touch(c, i, k), V.mul(ei, s[i])), Tj = V.add(touch(c, j, k), V.mul(ej, s[j]));
      const chain = springs ? springs[k].pts : [crossing(c, k).X];
      void Ti; void Tj;
      const onEdge = (q) => segDist(q, c.point, c.edges[i].far) <= near && V.dist(q, c.edges[i].far) > near || segDist(q, c.point, c.edges[j].far) <= near && V.dist(q, c.edges[j].far) > near;
      put(c.faceIds[k], { at: c.point, drop: onEdge, put: (prev) => (segDist(prev, c.point, c.edges[i].far) < segDist(prev, c.point, c.edges[j].far) ? chain : chain.slice().reverse()) });
      // the far vertices of this face's two edges move onto the touch lines
      for (const x of [i, j]) if (!far[x].other) {
        const T0 = V.add(touch(c, x, k), V.mul(c.d[x], c.edges[x].L)), F = c.edges[x].far;
        const shift = V.sub(T0, F);
        put(c.faceIds[k], { at: F, later: true, drop: (q) => segDist(q, F, T0) <= near, put: () => [V.add(F, shift)] });
      }
    }
    for (let i = 0; i < 3; i++) {
      const e = c.edges[i], key = pairKey(e.a, e.b);
      if (!far[i].other) {
        const F = e.far, [j, k] = [0, 1, 2].filter((x) => x !== i);
        const end = faces.find((f) => {
          if (f.id === e.a || f.id === e.b) return false;
          const s0 = f.surface, p0 = s0.cvs[0][0], n = S.normal(s0, ...[S.domainU(s0), S.domainV(s0)].map((d) => (d[0] + d[1]) / 2));
          if (!(Math.abs(V.dot(n, c.d[i])) > 0.999999 && s0.cvs.every((row) => row.every((q) => Math.abs(V.dot(V.sub(q, p0), n)) <= near)) && Math.abs(V.dot(V.sub(F, p0), n)) <= near)) return false;
          return [trimOf(f).outer, ...trimOf(f).holes].some((uv) => { const loop = uv.map((q) => S.point(s0, q[0], q[1])); return loop.some((q, x) => segDist(F, q, loop[(x + 1) % loop.length]) <= near); });
        });
        if (!end) fail('nurbs.err.setback_far');
        const arc = Array.from({ length: 49 }, (_, q) => V.add(endPoint(c, i, 0, q / 48), V.mul(c.d[i], e.L)));
        const Tj = arc[0], Tk = arc[arc.length - 1];
        put(end.id, { at: F, drop: (q) => segDist(q, F, Tj) <= near || segDist(q, F, Tk) <= near, put: (prev) => (Math.abs(V.dot(V.sub(prev, c.point), c.m[j])) < Math.abs(V.dot(V.sub(prev, c.point), c.m[k])) ? arc : arc.slice().reverse()) });
      }
      if (!done.has(key)) {
        done.add(key);
        if (!(far[i].to - s[i] > 1e-6)) fail('nurbs.err.setback_long', { name: key, max: Math.max(0, Math.floor(far[i].to * 100) / 100) });
        out.push({ surface: strip(c, i, job.sphere ? c.edges[i].r : s[i], far[i].to), job: jn, edge: e });
      }
    }
  });
  const loops = new Map();
  for (const [id, list] of byFace) {
    const face = faces.find((f) => f.id === id), t = trimOf(face);
    // corners first (their two edges go), then the far vertices
    const all = [t.outer, ...t.holes];   // a far end can lie on the rim of a hole (the top of a pocket)
    for (const w of [...list.filter((x) => !x.later), ...list.filter((x) => x.later)]) {
      let next = null, at = 0;
      for (; at < all.length && !next; at++) next = swap(face.surface, all[at], [w], near);
      if (!next) fail('nurbs.err.setback_face', { name: face.name || face.id });
      all[at - 1] = next;
    }
    loops.set(id, { outer: all[0], holes: all.slice(1) });
  }
  return { loops, surfaces: out };
}
// ------------------------------------------------------------------------------------------------ surgery

const uvIn = (s, p) => { const r = S.closestPoint(s, p); return [r.u, r.v]; };
const rectOf = (s) => { const [a, b] = S.domainU(s), [c, d] = S.domainV(s); return [[a, c], [b, c], [b, d], [a, d]]; };

/** Keep the part of a uv loop with sign · (v − at) ≥ 0. */
function clipV(loop, at, sign) {
  const out = [], inside = (p) => sign * (p[1] - at) >= 0;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length];
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) out.push([a[0] + (b[0] - a[0]) * (at - a[1]) / (b[1] - a[1]), at]);
  }
  return out;
}

/** In a face's loop, the part from one touch point to the other that runs round the corner is replaced by the face curve. */
function bite(face, loop, a, b, X, curve, reach) {
  const s = face.surface, pts = loop.map((q) => S.point(s, q[0], q[1]));
  const n = loop.length;
  const nearest = (p) => {
    let best = null;
    for (let i = 0; i < n; i++) {
      const u = pts[i], v = pts[(i + 1) % n], d = V.sub(v, u), L2 = V.dot(d, d), t = L2 > 0 ? Math.max(0, Math.min(1, V.dot(V.sub(p, u), d) / L2)) : 0;
      const dist = V.dist(p, V.add(u, V.mul(d, t)));
      if (!best || dist < best.dist) best = { i, t, dist };
    }
    return best;
  };
  const A = nearest(a), Bb = nearest(b);
  if (A.dist > reach || Bb.dist > reach) return null;
  // the loop as a list with both points put in
  const list = [];
  for (let i = 0; i < n; i++) {
    list.push({ uv: loop[i], p: pts[i] });
    const here = [];
    if (A.i === i) here.push({ uv: uvIn(s, a), p: a, t: A.t, tag: 'a' });
    if (Bb.i === i) here.push({ uv: uvIn(s, b), p: b, t: Bb.t, tag: 'b' });
    here.sort((x, y) => x.t - y.t);
    list.push(...here);
  }
  const ia = list.findIndex((q) => q.tag === 'a'), ib = list.findIndex((q) => q.tag === 'b');
  const chain = (from, to) => { const out = []; for (let i = from; ; i = (i + 1) % list.length) { out.push(list[i]); if (i === to) return out; } };
  const ab = chain(ia, ib), ba = chain(ib, ia);
  const toX = (ch) => Math.min(...ch.map((q, i) => { if (!i) return V.dist(q.p, X); const u = ch[i - 1].p, d = V.sub(q.p, u), L2 = V.dot(d, d), t = L2 > 0 ? Math.max(0, Math.min(1, V.dot(V.sub(X, u), d) / L2)) : 0; return V.dist(X, V.add(u, V.mul(d, t))); }));
  const dropAB = toX(ab) < toX(ba);
  const keep = dropAB ? ba : ab;   // ba runs b → a; ab runs a → b
  const inner = curve.map((p) => uvIn(s, p));
  const add = dropAB ? inner.slice(1, -1) : inner.slice(1, -1).reverse();
  const res = [];
  const gapped = (p, q) => Math.hypot(...V.sub(S.point(s, p[0], p[1]), S.point(s, q[0], q[1]))) > reach / 50;
  for (const q of [...keep.map((x) => ({ uv: x.uv, tag: x.tag })), ...add.map((uv) => ({ uv }))]) {
    const last = res[res.length - 1];
    if (last && !gapped(last.uv, q.uv)) { if (q.tag) res[res.length - 1] = q; continue; }
    res.push(q);
  }
  while (res.length > 3 && !gapped(res[0].uv, res[res.length - 1].uv)) { if (res[res.length - 1].tag) res.shift(); else res.pop(); }
  return res.map((q) => q.uv);
}

/**
 * Cut the filleted solid's corner and fill it. `jobs` = [{ corner, s, faceSurfaces: [3] (the flat faces' surfaces), rounds: [3] (the round
 * surfaces) }]. → { doc, corners: [{ point, s, gap, angle, faces, centre, flat }], volume, area }
 */
export function apply(doc, solidId, jobs, options = {}) {
  // a face curve runs tangent into its touch lines, so at some sizes the loop's tessellation leaves a sliver open: the curve is then
  // taken at another number of points (the same curve, the same patches)
  let last = null;
  for (const samples of [96, 48, 40, 64, 24, 128]) {
    try { return applyAt(doc, solidId, jobs, { ...options, samples }); } catch (e) { if (!e || e.code !== 'nurbs.err.setback_open') throw e; last = e; }
  }
  throw last;
}
function applyAt(doc, solidId, jobs, { tol = B.TOL, samples = 96 } = {}) {
  const sol = B.solid(doc, solidId), faces = B.facesOf(doc, solidId);
  const loops = new Map();   // face id → { outer, holes } as it stands
  const trimOf = (f) => {
    if (!loops.has(f.id)) loops.set(f.id, f.trim && f.trim.outer ? { outer: f.trim.outer, holes: f.trim.holes || [] } : { outer: rectOf(f.surface), holes: (f.trim && f.trim.holes) || [] });
    return loops.get(f.id);
  };
  const gone = new Set(), added = [], reports = [];
  const reach = Math.max(20 * tol, 1e-4);
  const built = buildInside(jobs, faces, trimOf, tol);
  for (const [id, t] of built.loops) loops.set(id, t);
  for (const job of jobs) {
    const c = job.corner, s = job.s;
    const flat = c.chamfer ? onePlane(c, s) : null;
    let best = null, f;
    if (flat || job.sphere) f = null; else { best = bestFill(c, s, c.chamfer); f = best.f; }
    // the rounds are cut at their planes
    for (let i = 0; i < (job.build ? 0 : 3); i++) {
      const rs = job.rounds[i];
      let hit = 0;
      for (const face of faces) {
        if (face.surface !== rs || gone.has(face.id)) continue;
        const at = uvIn(rs, endPoint(c, i, s[i], 0.5)), inward = uvIn(rs, endPoint(c, i, s[i] + 0.02 * c.edges[i].r, 0.5));
        const sign = Math.sign(inward[1] - at[1]) || 1;
        const t = trimOf(face), outer = clipV(t.outer, at[1], sign);
        if (outer.length < 3) { gone.add(face.id); continue; }
        loops.set(face.id, { outer, holes: t.holes });
        hit++;
      }
      if (!hit) fail('nurbs.err.setback_open', { edges: 0 });
    }
    // the flat faces lose the piece between the two touch points and the corner
    for (let k = 0; k < (job.sphere || job.build ? 0 : 3); k++) {   // a sphere corner: the faces already end where the rounds cross
      const x = crossing(c, k), { i, j } = x;
      const a = V.add(touch(c, i, k), V.mul(c.d[i], s[i])), b = V.add(touch(c, j, k), V.mul(c.d[j], s[j]));
      const cubic = c.chamfer ? [a, b] : [a, V.lerp(a, x.X, 0.6), V.lerp(b, x.X, 0.6), b];
      const curve = c.chamfer ? Array.from({ length: 9 }, (_, q) => V.lerp(a, b, q / 8)) : Array.from({ length: samples + 1 }, (_, q) => bez(cubic, q / samples));
      let done = false;
      for (const face of faces) {
        if (face.surface !== job.faceSurfaces[k] || gone.has(face.id)) continue;
        const t = trimOf(face), next = bite(face, t.outer, a, b, x.X, curve, reach);
        if (!next) continue;
        loops.set(face.id, { outer: next, holes: t.holes });
        done = true;
        break;
      }
      if (!done) fail('nurbs.err.setback_face', { name: c.faces.join(', ') });
    }
    for (const q of built.surfaces) if (jobs[q.job] === job) added.push({ surface: q.surface, trim: null, job: reports.length, round: true, edge: q.edge });
    if (job.sphere) {
      added.push({ surface: sphereOctant(c), trim: null, job: reports.length });
      reports.push({ point: c.point, s, gap: 0, angle: 0, flat: false, count: 1 });
    } else if (flat) {
      // one flat face through the six touch points
      const [p0] = flat.loop, ux = V.norm(V.sub(flat.loop[1], p0)), uy = V.cross(flat.n, ux);
      const xy = flat.loop.map((p) => [V.dot(V.sub(p, p0), ux), V.dot(V.sub(p, p0), uy)]);
      const x0 = Math.min(...xy.map((q) => q[0])), x1 = Math.max(...xy.map((q) => q[0])), y0 = Math.min(...xy.map((q) => q[1])), y1 = Math.max(...xy.map((q) => q[1]));
      const at = (x, y) => V.add(p0, V.add(V.mul(ux, x), V.mul(uy, y)));
      const surface = { degU: 1, degV: 1, knotsU: [0, 0, 1, 1], knotsV: [0, 0, 1, 1], cvs: [[at(x0, y0), at(x0, y1)], [at(x1, y0), at(x1, y1)]], w: null };
      added.push({ surface, trim: { outer: xy.map((q) => [(q[0] - x0) / (x1 - x0), (q[1] - y0) / (y1 - y0)]), holes: [] }, job: reports.length });
      reports.push({ point: c.point, s, gap: 0, angle: null, flat: true, count: 1, centre: null });
    } else {
      for (const p of f.patches) added.push({ surface: p.surface, trim: null, job: reports.length });
      reports.push({ point: c.point, s, gap: best.m.gap, angle: c.chamfer ? null : best.m.angle, flat: false, count: f.patches.length, centre: best.l, folded: best.m.folded });
    }
  }
  const items = doc.items.filter((i) => !gone.has(i.id)).map((i) => {
    const t = loops.get(i.id);
    if (!t) return i;
    const trim = T.cleanTrim(t, i.surface);
    return { ...i, trim };
  });
  const used = new Set([...doc.items.map((i) => i.id), ...B.solids(doc).map((x) => x.id)]);
  let n = doc.items.length + 1;
  const nextId = () => { while (used.has('s' + n)) n++; used.add('s' + n); return 's' + n; };
  const news = added.map((a) => { const it = { id: nextId(), name: sol.name || '', kind: 'surface', surface: S.cleanSurface(a.surface) }; if (a.trim) it.trim = T.cleanTrim(a.trim, it.surface); Object.assign(it, a.edge ? jobs[a.job].edgeLook?.(a.edge) : jobs[a.job].look);   /* MW.1742 */ if (!a.round) (reports[a.job].faces ||= []).push(it.id); else (reports[a.job].rounds ||= []).push(it.id); return it; });
  const ids = [...sol.faces.filter((x) => !gone.has(x)), ...news.map((x) => x.id)];
  const solids = B.solids(doc).map((x) => (x.id === solidId ? { id: x.id, name: x.name, faces: ids } : x));
  const links = doc.links.filter((l) => !gone.has(l.a) && !gone.has(l.b));
  const out = { ...doc, items: [...items, ...news], links, solids };
  const sw = B.sew(B.facesOf(out, solidId), { tol });
  if (!sw.closed) fail('nurbs.err.setback_open', { edges: sw.openEdges + sw.nonManifold });
  return { doc: out, corners: reports, volume: sw.volume, area: sw.area, sew: sw };
}
