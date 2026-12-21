/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/quad-field.js — the work mesh and the direction (cross) field for Quad remesh (MW.1199 lane 1), DOM-free.
 *
 * Our own build from the published ideas: a field of crosses (a unit tangent and its three quarter turns) on the surface,
 * smoothed over a hierarchy of coarser graphs — W. Jakob, M. Tarini, D. Panozzo, O. Sorkine-Hornung, "Instant Field-Aligned
 * Meshes", ACM Transactions on Graphics 34(6), 2015 — pulled toward the stronger curvature direction, found by a least-squares
 * fit of the normal curvature over a vertex's neighbors: G. Taubin, "Estimating the tensor of curvature of a surface from a
 * polyhedral approximation", ICCV 1995. No program's code was read.
 *
 *   prepare(mesh, { edge, faces }) → work { pos, tri, nv, normal, area, nbrStart, nbr, border, size, surface, src }
 *   buildLevels(work) → [level0 (finest), …] each { nv, pos, normal, area, nbrStart, nbr, child (Int32Array 2/node) }
 *   crossField(work, { edge, guides, sharpEdges, seed }) → { dir, fixed, singular, levels, fixDir }
 *   turnMatch(a, bo, bn) → k (0…3): which quarter turn of tangent bo (normal bn) is nearest to the direction a
 */
import { decimateTris } from './modifiers.js';
import { nearestOnTris } from './modifiers.js';
import { FL_SHARP } from '../mesh.js';

/** A small seeded generator of our own (mulberry32): the same seed, the same numbers. */
export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A shuffled 0…n−1 (seeded). */
export function shuffled(n, rand) {
  const a = new Int32Array(n);
  for (let i = 0; i < n; i++) a[i] = i;
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

/** The one helper for comparing crosses: the quarter turn k (0…3) of the tangent (bx,by,bz) about normal (nx,ny,nz) that is
 *  nearest the direction a. Writes the turned vector into out (when given). */
export function turnMatch(ax, ay, az, bx, by, bz, nx, ny, nz, out) {
  // turns of b: b, n×b, −b, −n×b
  const cx = ny * bz - nz * by, cy = nz * bx - nx * bz, cz = nx * by - ny * bx;
  const d0 = ax * bx + ay * by + az * bz, d1 = ax * cx + ay * cy + az * cz;
  let k;
  if (Math.abs(d0) >= Math.abs(d1)) k = d0 >= 0 ? 0 : 2; else k = d1 >= 0 ? 1 : 3;
  if (out) {
    if (k === 0) { out[0] = bx; out[1] = by; out[2] = bz; } else if (k === 2) { out[0] = -bx; out[1] = -by; out[2] = -bz; }
    else if (k === 1) { out[0] = cx; out[1] = cy; out[2] = cz; } else { out[0] = -cx; out[1] = -cy; out[2] = -cz; }
  }
  return k;
}

/** The mesh's triangles (hidden faces too) as welded points + indices. */
function trisOf(m) {
  const T = m.triangulate({ hidden: true }), tri = new Uint32Array(T.n * 3);
  for (let i = 0; i < T.n * 3; i++) tri[i] = m.hV[T.tri[i]];
  return { pos: m.P.subarray(0, m.nv * 3), tri };
}
/** Weld points by place (a grid of tol), drop degenerate triangles → { pos, tri }. */
export function weld(pos, tri, tol) {
  const map = new Map(), re = new Int32Array(pos.length / 3), out = [];
  for (let v = 0; v < pos.length / 3; v++) {
    const key = Math.round(pos[v * 3] / tol) + ',' + Math.round(pos[v * 3 + 1] / tol) + ',' + Math.round(pos[v * 3 + 2] / tol);
    let id = map.get(key);
    if (id === undefined) { id = out.length / 3; map.set(key, id); out.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); }
    re[v] = id;
  }
  const t2 = [], P = Float64Array.from(out);
  for (let t = 0; t < tri.length / 3; t++) {
    const a = re[tri[t * 3]], b = re[tri[t * 3 + 1]], c = re[tri[t * 3 + 2]];
    if (a === b || b === c || a === c) continue;
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
    if (cx * cx + cy * cy + cz * cz < tol * tol * tol * tol) continue;
    t2.push(a, b, c);
  }
  return { pos: P, tri: Uint32Array.from(t2), map: re };
}
/** Every edge longer than maxLen is split at its middle until none is. */
export function splitLong(pos, tri, maxLen, maxVerts = 4e6) {
  let P = Array.from(pos), T = Array.from(tri);
  for (let pass = 0; pass < 12; pass++) {
    const mid = new Map();
    let any = false;
    const len = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    const mp = (a, b) => {
      const k = a < b ? a * 4294967296 + b : b * 4294967296 + a;
      let v = mid.get(k);
      if (v === undefined) { v = P.length / 3; mid.set(k, v); P.push((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2); }
      return v;
    };
    const N = [];
    for (let t = 0; t < T.length; t += 3) {
      const a = T[t], b = T[t + 1], c = T[t + 2];
      const lab = len(a, b) > maxLen, lbc = len(b, c) > maxLen, lca = len(c, a) > maxLen;
      const n = (lab ? 1 : 0) + (lbc ? 1 : 0) + (lca ? 1 : 0);
      if (!n) { N.push(a, b, c); continue; }
      any = true;
      if (n === 3) { const ab = mp(a, b), bc = mp(b, c), ca = mp(c, a); N.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
      else if (n === 1) {
        if (lab) { const m = mp(a, b); N.push(a, m, c, m, b, c); } else if (lbc) { const m = mp(b, c); N.push(b, m, a, m, c, a); } else { const m = mp(c, a); N.push(c, m, b, m, a, b); }
      } else {
        // two marked: rotate so that the unmarked edge is (c,a)
        let x = a, y = b, z = c;
        if (!lab) { x = b; y = c; z = a; } else if (!lbc) { x = c; y = a; z = b; }
        // now edges (x,y) and (y,z) marked, (z,x) not
        const m1 = mp(x, y), m2 = mp(y, z);
        N.push(m1, y, m2, x, m1, z, m1, m2, z);
      }
    }
    T = N;
    if (!any || P.length / 3 > maxVerts) break;
  }
  return { pos: Float64Array.from(P), tri: Uint32Array.from(T) };
}

/** The graph, area and normals of triangles. */
function graphOf(pos, tri) {
  const nv = pos.length / 3, nt = tri.length / 3;
  const normal = new Float64Array(nv * 3), area = new Float64Array(nv), cnt = new Int32Array(nv + 1);
  for (let t = 0; t < nt; t++) {
    const a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], wx = pos[c * 3] - pos[a * 3], wy = pos[c * 3 + 1] - pos[a * 3 + 1], wz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx, ar = Math.hypot(cx, cy, cz) / 2;
    for (const v of [a, b, c]) { normal[v * 3] += cx; normal[v * 3 + 1] += cy; normal[v * 3 + 2] += cz; area[v] += ar / 3; }
  }
  for (let v = 0; v < nv; v++) { const l = Math.hypot(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]) || 1; normal[v * 3] /= l; normal[v * 3 + 1] /= l; normal[v * 3 + 2] /= l; }
  // neighbors + border (an edge with one triangle)
  const ek = new Map();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const a = tri[t * 3 + k], b = tri[t * 3 + (k + 1) % 3], key = a < b ? a * 4294967296 + b : b * 4294967296 + a;
    ek.set(key, (ek.get(key) || 0) + 1);
  }
  const border = new Uint8Array(nv), deg = new Int32Array(nv);
  for (const [key, c] of ek) {
    const a = Math.floor(key / 4294967296), b = key - a * 4294967296;
    deg[a]++; deg[b]++;
    if (c === 1) { border[a] = 1; border[b] = 1; }
  }
  const nbrStart = new Int32Array(nv + 1);
  for (let v = 0; v < nv; v++) nbrStart[v + 1] = nbrStart[v] + deg[v];
  const fill = nbrStart.slice(0, nv), nbr = new Int32Array(nbrStart[nv]);
  for (const key of ek.keys()) {
    const a = Math.floor(key / 4294967296), b = key - a * 4294967296;
    nbr[fill[a]++] = b; nbr[fill[b]++] = a;
  }
  for (let v = 0; v < nv; v++) nbr.subarray(nbrStart[v], nbrStart[v + 1]).sort();
  return { nv, pos, normal, area, nbrStart, nbr, border };
}

/**
 * The work mesh. `edge` is s (the settled edge length); faces the count asked (to reduce a very dense source).
 * The source triangles stay the surface the result is put on (`surface`).
 */
export function prepare(mesh, { edge, faces = 0 } = {}) {
  const src = trisOf(mesh);
  const b = mesh.bounds();
  const size = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) || 1;
  const w = weld(src.pos, src.tri, 1e-9 * size);
  const surface = { pos: w.pos, tri: w.tri };
  let pos = w.pos, tri = w.tri;
  if (faces && tri.length / 3 > 60 * faces) {
    const r = decimateTris(pos, tri, 40 * faces, {});
    pos = r.pos; tri = r.tri;
    const c = weld(pos, tri, 1e-9 * size); pos = c.pos; tri = c.tri;
  }
  if (edge) { const s = splitLong(pos, tri, 0.35 * edge); pos = s.pos; tri = s.tri; }
  const g = graphOf(pos, tri);
  let surfaceArea = 0;
  for (let v = 0; v < g.nv; v++) surfaceArea += g.area[v];
  return { ...g, tri, size, surface, surfaceArea, src: mesh };
}

/** One coarser level: each vertex paired with its nearest unpaired neighbor. */
function coarsen(L) {
  const { nv, pos, normal, area, nbrStart, nbr } = L;
  const node = new Int32Array(nv).fill(-1);
  const order = Array.from({ length: nv }, (_, i) => i).sort((a, b) => area[a] - area[b] || a - b);
  let nn = 0;
  const kids = [];
  for (const v of order) {
    if (node[v] >= 0) continue;
    let best = -1, bd = Infinity;
    for (let k = nbrStart[v]; k < nbrStart[v + 1]; k++) {
      const j = nbr[k];
      if (node[j] >= 0) continue;
      const d = Math.hypot(pos[v * 3] - pos[j * 3], pos[v * 3 + 1] - pos[j * 3 + 1], pos[v * 3 + 2] - pos[j * 3 + 2]);
      if (d < bd) { bd = d; best = j; }
    }
    node[v] = nn; if (best >= 0) node[best] = nn;
    kids.push(v, best);
    nn++;
  }
  const P = new Float64Array(nn * 3), N = new Float64Array(nn * 3), A = new Float64Array(nn);
  for (let i = 0; i < nn; i++) {
    const a = kids[i * 2], b = kids[i * 2 + 1];
    const wa = area[a], wb = b >= 0 ? area[b] : 0, ws = wa + wb || 1;
    for (let k = 0; k < 3; k++) {
      P[i * 3 + k] = (pos[a * 3 + k] * wa + (b >= 0 ? pos[b * 3 + k] * wb : 0)) / ws;
      N[i * 3 + k] = normal[a * 3 + k] * wa + (b >= 0 ? normal[b * 3 + k] * wb : 0);
    }
    const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l;
    A[i] = wa + wb;
  }
  const adj = Array.from({ length: nn }, () => new Set());
  for (let v = 0; v < nv; v++) for (let k = nbrStart[v]; k < nbrStart[v + 1]; k++) { const a = node[v], b = node[nbr[k]]; if (a !== b) adj[a].add(b); }
  const ns = new Int32Array(nn + 1);
  for (let i = 0; i < nn; i++) ns[i + 1] = ns[i] + adj[i].size;
  const nb = new Int32Array(ns[nn]);
  for (let i = 0; i < nn; i++) { let k = ns[i]; for (const j of [...adj[i]].sort((x, y) => x - y)) nb[k++] = j; }
  const border = new Uint8Array(nn);
  for (let i = 0; i < nn; i++) border[i] = L.border[kids[i * 2]] || (kids[i * 2 + 1] >= 0 && L.border[kids[i * 2 + 1]]) ? 1 : 0;
  return { nv: nn, pos: P, normal: N, area: A, nbrStart: ns, nbr: nb, border, child: Int32Array.from(kids), parentOf: node };
}
/** The levels, finest first, until under about 200 nodes. */
export function buildLevels(work) {
  const levels = [work];
  while (levels[levels.length - 1].nv > 200) {
    const c = coarsen(levels[levels.length - 1]);
    if (c.nv > levels[levels.length - 1].nv * 0.9) break;
    levels.push(c);
  }
  return levels;
}

/** Unit tangent: v with its normal part taken off. */
function tangent(out, o, v, n) {
  const d = v[0] * n[o] + v[1] * n[o + 1] + v[2] * n[o + 2];
  let x = v[0] - d * n[o], y = v[1] - d * n[o + 1], z = v[2] - d * n[o + 2];
  const l = Math.hypot(x, y, z);
  if (l < 1e-12) { // any tangent
    const ax = Math.abs(n[o]) < 0.9 ? 1 : 0, ay = ax ? 0 : 1;
    x = ay * n[o + 2] - 0 * n[o + 1]; y = 0 * n[o] - ax * n[o + 2]; z = ax * n[o + 1] - ay * n[o];
    const l2 = Math.hypot(x, y, z) || 1; return [x / l2, y / l2, z / l2];
  }
  return [x / l, y / l, z / l];
}

/** The stronger curvature direction d (3 per vertex) and weight w (0…1) of every vertex of a level. */
export function curvature(L, reach, size) {
  const { nv, pos, normal, nbrStart, nbr } = L;
  const T = new Float64Array(nv * 6);   // symmetric 3×3: xx yy zz xy xz yz
  for (let i = 0; i < nv; i++) {
    const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
    const ux0 = Math.abs(nx) < 0.9 ? 1 : 0, uy0 = ux0 ? 0 : 1;
    let ux = uy0 * nz, uy = -ux0 * nz, uz = ux0 * ny - uy0 * nx;
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    // least squares of k = a tx² + 2b tx ty + c ty²
    const M = new Float64Array(9), R = new Float64Array(3);
    for (let q = nbrStart[i]; q < nbrStart[i + 1]; q++) {
      const j = nbr[q];
      const ex = pos[j * 3] - pos[i * 3], ey = pos[j * 3 + 1] - pos[i * 3 + 1], ez = pos[j * 3 + 2] - pos[i * 3 + 2];
      const l2 = ex * ex + ey * ey + ez * ez; if (l2 < 1e-30) continue;
      const k = -2 * (nx * ex + ny * ey + nz * ez) / l2;
      let tx = ex * ux + ey * uy + ez * uz, ty = ex * vx + ey * vy + ez * vz;
      const tl = Math.hypot(tx, ty); if (tl < 1e-12) continue; tx /= tl; ty /= tl;
      const f = [tx * tx, 2 * tx * ty, ty * ty];
      for (let r = 0; r < 3; r++) { R[r] += f[r] * k; for (let c = 0; c < 3; c++) M[r * 3 + c] += f[r] * f[c]; }
    }
    // solve 3×3 (ridge for few neighbors)
    for (let r = 0; r < 3; r++) M[r * 3 + r] += 1e-6;
    const sol = solve3(M, R);
    const a = sol[0], b = sol[1], c = sol[2];
    // tensor in 3D: a uu + b (uv + vu) + c vv
    T[i * 6] = a * ux * ux + 2 * b * ux * vx + c * vx * vx;
    T[i * 6 + 1] = a * uy * uy + 2 * b * uy * vy + c * vy * vy;
    T[i * 6 + 2] = a * uz * uz + 2 * b * uz * vz + c * vz * vz;
    T[i * 6 + 3] = a * ux * uy + b * (ux * vy + uy * vx) + c * vx * vy;
    T[i * 6 + 4] = a * ux * uz + b * (ux * vz + uz * vx) + c * vx * vz;
    T[i * 6 + 5] = a * uy * uz + b * (uy * vz + uz * vy) + c * vy * vz;
  }
  // average over neighbors (reach): about reach / mean edge rounds
  let me = 0, mc = 0;
  for (let i = 0; i < nv; i++) for (let q = nbrStart[i]; q < nbrStart[i + 1]; q++) { const j = nbr[q]; me += Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]); mc++; }
  me = mc ? me / mc : 1;
  const rounds = Math.max(1, Math.min(6, Math.round(reach / (me || 1))));
  let A = T, B = new Float64Array(nv * 6);
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < nv; i++) {
      const cnt = nbrStart[i + 1] - nbrStart[i] + 1;
      for (let k = 0; k < 6; k++) {
        let s = A[i * 6 + k];
        for (let q = nbrStart[i]; q < nbrStart[i + 1]; q++) s += A[nbr[q] * 6 + k];
        B[i * 6 + k] = s / cnt;
      }
    }
    [A, B] = [B, A];
  }
  const d = new Float64Array(nv * 3), w = new Float64Array(nv);
  for (let i = 0; i < nv; i++) {
    const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
    const ux0 = Math.abs(nx) < 0.9 ? 1 : 0, uy0 = ux0 ? 0 : 1;
    let ux = uy0 * nz, uy = -ux0 * nz, uz = ux0 * ny - uy0 * nx;
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    const mul = (px, py, pz) => [A[i * 6] * px + A[i * 6 + 3] * py + A[i * 6 + 4] * pz, A[i * 6 + 3] * px + A[i * 6 + 1] * py + A[i * 6 + 5] * pz, A[i * 6 + 4] * px + A[i * 6 + 5] * py + A[i * 6 + 2] * pz];
    const mu = mul(ux, uy, uz), mv = mul(vx, vy, vz);
    const a = mu[0] * ux + mu[1] * uy + mu[2] * uz, b = mu[0] * vx + mu[1] * vy + mu[2] * vz, c = mv[0] * vx + mv[1] * vy + mv[2] * vz;
    const tr = (a + c) / 2, df = Math.hypot((a - c) / 2, b), k1 = tr + df, k2 = tr - df;
    const th = 0.5 * Math.atan2(2 * b, a - c);   // direction of k1
    const big = Math.abs(k1) >= Math.abs(k2);
    const ang = big ? th : th + Math.PI / 2;
    d[i * 3] = Math.cos(ang) * ux + Math.sin(ang) * vx; d[i * 3 + 1] = Math.cos(ang) * uy + Math.sin(ang) * vy; d[i * 3 + 2] = Math.cos(ang) * uz + Math.sin(ang) * vz;
    w[i] = Math.min(1, Math.abs(k1 - k2) * size / 2);
  }
  return { d, w };
}
function solve3(M, R) {
  const [a, b, c, d, e, f, g, h, i] = M;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-30) return [0, 0, 0];
  const inv = [(e * i - f * h), (c * h - b * i), (b * f - c * e), (f * g - d * i), (a * i - c * g), (c * d - a * f), (d * h - e * g), (b * g - a * h), (a * e - b * d)];
  return [(inv[0] * R[0] + inv[1] * R[1] + inv[2] * R[2]) / det, (inv[3] * R[0] + inv[4] * R[1] + inv[5] * R[2]) / det, (inv[6] * R[0] + inv[7] * R[1] + inv[8] * R[2]) / det];
}

const FIXED_WEIGHT = 3;
/** One smoothing sweep of the crosses of a level (Gauss-Seidel, seeded order). fixed: 1 = never changed. */
function sweepCross(L, o, fixed, dcur, wcur, order, pull) {
  const { pos, normal, nbrStart, nbr, area } = L;
  const turned = [0, 0, 0];
  for (let oi = 0; oi < order.length; oi++) {
    const i = order[oi];
    if (fixed[i]) continue;
    const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
    let sx = o[i * 3], sy = o[i * 3 + 1], sz = o[i * 3 + 2];
    for (let q = nbrStart[i]; q < nbrStart[i + 1]; q++) {
      const j = nbr[q];
      turnMatch(sx, sy, sz, o[j * 3], o[j * 3 + 1], o[j * 3 + 2], normal[j * 3], normal[j * 3 + 1], normal[j * 3 + 2], turned);
      const wt = fixed[j] ? FIXED_WEIGHT : 1;   // a pinned neighbor (a border, a guide) pulls harder
      sx += turned[0] * wt; sy += turned[1] * wt; sz += turned[2] * wt;
    }
    if (dcur && wcur[i] > 0) {
      const deg = nbrStart[i + 1] - nbrStart[i];
      turnMatch(sx, sy, sz, dcur[i * 3], dcur[i * 3 + 1], dcur[i * 3 + 2], nx, ny, nz, turned);
      const f = pull * deg * wcur[i];
      sx += turned[0] * f; sy += turned[1] * f; sz += turned[2] * f;
    }
    const dd = sx * nx + sy * ny + sz * nz;
    sx -= dd * nx; sy -= dd * ny; sz -= dd * nz;
    const l = Math.hypot(sx, sy, sz);
    if (l > 1e-12) { o[i * 3] = sx / l; o[i * 3 + 1] = sy / l; o[i * 3 + 2] = sz / l; }
  }
}

/** The cross field. guides: [{a,b}] in the mesh's space; sharpEdges: [[p,q]] point pairs of edges to follow. */
export function crossField(work, { edge, guides = [], sharpEdges = [], seed = 1, pull = 1 } = {}) {
  const rand = rng(seed);
  const levels = buildLevels(work);
  const nl = levels.length;
  const fixDir = [], fixed = [];
  // finest: border + edges + guides
  const L0 = work, n0 = L0.nv;
  const f0 = new Uint8Array(n0), fd = new Float64Array(n0 * 3), fp0 = new Float64Array(n0 * 3);
  fp0.set(L0.pos);
  const setFix = (v, d, force, at) => {
    const n = L0.normal; const t = tangent(null, v * 3, d, n);
    if (f0[v] && !force) {
      const dt = Math.abs(fd[v * 3] * t[0] + fd[v * 3 + 1] * t[1] + fd[v * 3 + 2] * t[2]), dn = Math.hypot(...[0, 1, 2].map((k) => fd[v * 3 + k] - (fd[v * 3] * t[0] + fd[v * 3 + 1] * t[1] + fd[v * 3 + 2] * t[2]) * t[k]));
      // two fixed directions: quarter turns equal if dot near 0 or ±1
      const ang = Math.acos(Math.min(1, dt)), off = Math.min(ang, Math.PI / 2 - ang);
      if (off > 20 * Math.PI / 180) { f0[v] = 2; }   // disagree: free (marked 2, cleared below)
      return;
    }
    f0[v] = 1; fd[v * 3] = t[0]; fd[v * 3 + 1] = t[1]; fd[v * 3 + 2] = t[2];
    if (at) { fp0[v * 3] = at[0]; fp0[v * 3 + 1] = at[1]; fp0[v * 3 + 2] = at[2]; }
  };
  // border directions: along the border edge
  for (let v = 0; v < n0; v++) if (L0.border[v]) {
    // the direction of the border edges at v: average of the border neighbors' directions (folded to a cross-free mean)
    let bx = 0, by = 0, bz = 0, c = 0, first = null;
    for (let q = L0.nbrStart[v]; q < L0.nbrStart[v + 1]; q++) {
      const j = L0.nbr[q]; if (!L0.border[j]) continue;
      let ex = L0.pos[j * 3] - L0.pos[v * 3], ey = L0.pos[j * 3 + 1] - L0.pos[v * 3 + 1], ez = L0.pos[j * 3 + 2] - L0.pos[v * 3 + 2];
      const l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l;
      if (!first) first = [ex, ey, ez];
      const sg = ex * first[0] + ey * first[1] + ez * first[2] < 0 ? -1 : 1;
      bx += sg * ex; by += sg * ey; bz += sg * ez; c++;
    }
    if (c) {
      // a corner (the border's directions disagree by more than 20 degrees) stays free
      const bl = Math.hypot(bx, by, bz) || 1; let straight = true;
      for (let q = L0.nbrStart[v]; q < L0.nbrStart[v + 1]; q++) {
        const j = L0.nbr[q]; if (!L0.border[j]) continue;
        const ex = L0.pos[j * 3] - L0.pos[v * 3], ey = L0.pos[j * 3 + 1] - L0.pos[v * 3 + 1], ez = L0.pos[j * 3 + 2] - L0.pos[v * 3 + 2];
        if (Math.abs(ex * bx + ey * by + ez * bz) / ((Math.hypot(ex, ey, ez) || 1) * bl) < Math.cos(20 * Math.PI / 180)) straight = false;
      }
      if (straight) setFix(v, [bx, by, bz], false);
    }
  }
  if (sharpEdges.length || guides.length) {
    const near = nearestOnTris({ pos: L0.pos, tri: L0.tri });
    let seg = null;
    const onSeg = (v) => {   // the grid line is pinned to the guide itself, not to the vertex beside it
      const { a, b } = seg, ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], l2 = ex * ex + ey * ey + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((L0.pos[v * 3] - a[0]) * ex + (L0.pos[v * 3 + 1] - a[1]) * ey + (L0.pos[v * 3 + 2] - a[2]) * ez) / l2));
      return [a[0] + ex * t, a[1] + ey * t, a[2] + ez * t];
    };
    const hit = (p, dir) => {
      const r = near(p); if (!r) return;
      const tt = r.t; for (let k = 0; k < 3; k++) { const v = L0.tri[tt * 3 + k]; setFix(v, dir, false, onSeg(v)); }
    };
    for (const g of [...guides, ...sharpEdges.map(([a, b]) => ({ a, b }))]) {
      seg = g;
      const d = [g.b[0] - g.a[0], g.b[1] - g.a[1], g.b[2] - g.a[2]], l = Math.hypot(...d);
      if (l < 1e-12) continue;
      const steps = Math.max(1, Math.ceil(l / ((edge || l) / 4)));
      // every work vertex within a third of a step of the segment too (a band, not only the triangles the walk touched)
      const ew = (edge || l) * 0.3, l2 = l * l;
      for (let v = 0; v < n0; v++) {
        const t = Math.max(0, Math.min(1, ((L0.pos[v * 3] - g.a[0]) * d[0] + (L0.pos[v * 3 + 1] - g.a[1]) * d[1] + (L0.pos[v * 3 + 2] - g.a[2]) * d[2]) / l2));
        if (Math.hypot(L0.pos[v * 3] - g.a[0] - d[0] * t, L0.pos[v * 3 + 1] - g.a[1] - d[1] * t, L0.pos[v * 3 + 2] - g.a[2] - d[2] * t) <= ew) setFix(v, d, false, onSeg(v));
      }
      for (let k = 0; k <= steps; k++) hit([g.a[0] + d[0] * k / steps, g.a[1] + d[1] * k / steps, g.a[2] + d[2] * k / steps], d);
    }
  }
  for (let v = 0; v < n0; v++) if (f0[v] === 2) f0[v] = 0;
  fixed.push(f0); fixDir.push(fd); work.fixPos = fp0;
  for (let l = 1; l < nl; l++) {
    const L = levels[l], P = levels[l - 1], f = new Uint8Array(L.nv), d = new Float64Array(L.nv * 3);
    for (let i = 0; i < L.nv; i++) {
      for (let k = 0; k < 2; k++) {
        const c = L.child[i * 2 + k]; if (c < 0) continue;
        if (fixed[l - 1][c]) { f[i] = 1; d.set(fixDir[l - 1].subarray(c * 3, c * 3 + 3), i * 3); break; }
      }
      if (f[i]) { const t = tangent(null, i * 3, [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]], L.normal); d[i * 3] = t[0]; d[i * 3 + 1] = t[1]; d[i * 3 + 2] = t[2]; }
    }
    fixed.push(f); fixDir.push(d); void P;
  }
  // curvature per level
  const curv = levels.map((L, l) => (l === 0 ? curvature(L, edge || 0.1, work.size) : curvature(L, edge || 0.1, work.size)));
  let o = null;
  for (let l = nl - 1; l >= 0; l--) {
    const L = levels[l], n = L.nv, cv = curv[l];
    const cur = new Float64Array(n * 3);
    if (l === nl - 1) {
      // seeds: fixed nodes and strongly curved ones; the rest takes the direction of the nearest seed (a front from the seeds,
      // each node the transport of the first neighbor to reach it), so the start has no twist a few sweeps cannot undo
      const done = new Uint8Array(n), queue = [];
      for (let i = 0; i < n; i++) {
        if (fixed[l][i]) { cur.set(fixDir[l].subarray(i * 3, i * 3 + 3), i * 3); done[i] = 1; queue.push(i); }
      }
      for (let i = 0; i < n; i++) if (!done[i] && cv.w[i] > 0.5) { cur.set(tangent(null, i * 3, [cv.d[i * 3], cv.d[i * 3 + 1], cv.d[i * 3 + 2]], L.normal), i * 3); done[i] = 1; queue.push(i); }
      const tm = [0, 0, 0];
      for (let start = 0; start < n; start++) {
        if (!queue.length && !done[start]) {   // no seed reachable: a seeded random direction here
          const t = tangent(null, start * 3, [rand() - 0.5, rand() - 0.5, rand() - 0.5], L.normal); cur.set(t, start * 3); done[start] = 1; queue.push(start);
        }
        for (let qi = 0; qi < queue.length; qi++) {
          const i = queue[qi];
          for (let q = L.nbrStart[i]; q < L.nbrStart[i + 1]; q++) {
            const j = L.nbr[q]; if (done[j]) continue;
            const t = tangent(null, j * 3, [cur[i * 3], cur[i * 3 + 1], cur[i * 3 + 2]], L.normal);
            void tm; cur.set(t, j * 3); done[j] = 1; queue.push(j);
          }
        }
        queue.length = 0;
      }
    } else {
      const par = levels[l + 1];
      for (let i = 0; i < par.nv; i++) for (let k = 0; k < 2; k++) {
        const c = par.child[i * 2 + k]; if (c < 0) continue;
        const t = tangent(null, c * 3, [o[i * 3], o[i * 3 + 1], o[i * 3 + 2]], L.normal); cur.set(t, c * 3);
      }
    }
    for (let i = 0; i < n; i++) if (fixed[l][i]) cur.set(fixDir[l].subarray(i * 3, i * 3 + 3), i * 3);
    const order = shuffled(n, rand);
    const sweeps = l === 0 ? 20 : Math.max(6, Math.min(400, Math.round(60000 / n)));
    for (let s = 0; s < sweeps + (l === 0 ? 6 : 0); s++) sweepCross(L, cur, fixed[l], cv.d, cv.w, order, pull);
    o = cur;
    levels[l].o = cur;
  }
  // singular triangles: a quarter turn round the triangle
  let singular = 0;
  const tmp = [0, 0, 0];
  for (let t = 0; t < work.tri.length / 3; t++) {
    const a = work.tri[t * 3], b = work.tri[t * 3 + 1], c = work.tri[t * 3 + 2];
    const seq = [a, b, c, a]; let sum = 0;
    for (let k = 0; k < 3; k++) {
      const i = seq[k], j = seq[k + 1];
      const kk = turnMatch(o[i * 3], o[i * 3 + 1], o[i * 3 + 2], o[j * 3], o[j * 3 + 1], o[j * 3 + 2], work.normal[j * 3], work.normal[j * 3 + 1], work.normal[j * 3 + 2], tmp);
      sum += kk;
    }
    if ((((sum % 4) + 4) % 4) !== 0) singular++;
  }
  return { dir: o, fixed: fixed[0], fixed_: fixed, singular, levels, fixDir, curv };
}

export { FL_SHARP };
