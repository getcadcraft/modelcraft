/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh-reduce.js — fewer triangles that keep the shape (0.14 MW.149, the levels of detail of the Game engine set). No DOM, no imports.
 * Our own code for the published method of edge collapse by quadric error (M. Garland and P. Heckbert, "Surface Simplification
 * Using Quadric Error Metrics", 1997): every vertex carries the sum of the squared distances to the planes of its faces (weighted by
 * their area), the cheapest edge is collapsed first into the place with the least error, and the two sums are added. Open borders,
 * edges between two paints and UV seams get a strong plane across them, so they stay where they are. A collapse is refused when it
 * would turn a neighboring face by more than 90 degrees, flatten it, double a face or leave an edge with more than two faces.
 * All arithmetic is 64-bit, on a copy moved to the origin and scaled to a unit box.
 *
 *   reduce({positions, indices, paints?, uvs?}, {share | triangles, keepBorders = true})
 *       positions  flat x, y, z per vertex        indices  three vertex numbers per triangle
 *       paints     one value per triangle (compared with ===)        uvs  six numbers per triangle (u, v of each corner)
 *     → {ok: true, positions, indices, paints, uvs, stats: {before, after, deviation}} or {ok: false, code: 'too-small' | 'bad'}
 *     `deviation` is the largest distance from 2000 sample points of the original surface to the reduced one: a report figure
 *     taken at sample points, not a bound.
 */
const SAMPLES = 2000;
const BORDER_WEIGHT = 1000;

const dist2 = (P, a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;

function normalAt(ax, ay, az, bx, by, bz, cx, cy, cz, out) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
  out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx;
  return out;
}

/** Add w · (the squared distance to the plane n·p + d = 0) to vertex v's sum. */
function addPlane(Q, v, nx, ny, nz, d, w) {
  const o = v * 10;
  Q[o] += w * nx * nx; Q[o + 1] += w * nx * ny; Q[o + 2] += w * nx * nz; Q[o + 3] += w * nx * d;
  Q[o + 4] += w * ny * ny; Q[o + 5] += w * ny * nz; Q[o + 6] += w * ny * d;
  Q[o + 7] += w * nz * nz; Q[o + 8] += w * nz * d; Q[o + 9] += w * d * d;
}

const errorOf = (q, x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];

/** Binary heap of {key, a, b, …}, least key first; equal keys by the vertex numbers, so two runs are the same. */
class Heap {
  constructor() { this.h = []; }
  get size() { return this.h.length; }
  less(x, y) { return x.key < y.key || (x.key === y.key && (x.a < y.a || (x.a === y.a && x.b < y.b))); }
  push(e) {
    const h = this.h;
    let i = h.push(e) - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (!this.less(e, h[p])) break; h[i] = h[p]; i = p; }
    h[i] = e;
  }
  pop() {
    const h = this.h, top = h[0], last = h.pop();
    if (h.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= h.length) break;
        if (c + 1 < h.length && this.less(h[c + 1], h[c])) c++;
        if (!this.less(h[c], last)) break;
        h[i] = h[c]; i = c;
      }
      h[i] = last;
    }
    return top;
  }
}

/** Read and check the input; weld vertices that stand at the same place; drop triangles with a corner used twice. */
function read({ positions, indices, paints, uvs }) {
  if (!positions || !indices || positions.length % 3 || indices.length % 3 || !positions.length || !indices.length) return null;
  const nIn = positions.length / 3, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const x = positions[i];
    if (!Number.isFinite(x)) return null;
    const k = i % 3;
    if (x < mn[k]) mn[k] = x;
    if (x > mx[k]) mx[k] = x;
  }
  const diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
  if (!(diag > 0)) return null;
  if (uvs && uvs.length !== indices.length * 2) return null;
  if (paints && paints.length !== indices.length / 3) return null;
  const centre = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  const grid = diag * 1e-9, key = new Map(), orig = [], to = new Int32Array(nIn);
  for (let i = 0; i < nIn; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    const k = Math.round((x - mn[0]) / grid) + ',' + Math.round((y - mn[1]) / grid) + ',' + Math.round((z - mn[2]) / grid);
    let v = key.get(k);
    if (v === undefined) { v = orig.length / 3; key.set(k, v); orig.push(x, y, z); }
    to[i] = v;
  }
  const F = [], paint = [], uv = uvs ? [] : null;
  for (let t = 0; t < indices.length / 3; t++) {
    const c = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const i = indices[t * 3 + k];
      if (!Number.isInteger(i) || i < 0 || i >= nIn) return null;
      c[k] = to[i];
    }
    if (c[0] === c[1] || c[1] === c[2] || c[0] === c[2]) continue;
    F.push(c[0], c[1], c[2]);
    paint.push(paints ? paints[t] : null);
    if (uv) for (let k = 0; k < 6; k++) uv.push(+uvs[t * 6 + k] || 0);
  }
  const P = new Float64Array(orig.length);
  for (let i = 0; i < orig.length; i++) P[i] = (orig[i] - centre[i % 3]) / diag;
  return { P, orig, F: Int32Array.from(F), paint, uv: uv ? Float64Array.from(uv) : null, centre, diag, nv: orig.length / 3, nf: F.length / 3 };
}

function simplify(M, target, keepBorders) {
  const { P, F, uv, nv, nf } = M;
  const Q = new Float64Array(nv * 10), vf = Array.from({ length: nv }, () => []), dead = new Uint8Array(nf), moved = new Uint8Array(nv), ver = new Int32Array(nv), gone = new Uint8Array(nv);
  const n = [0, 0, 0];
  const faceNormalOf = (f, out) => { const a = F[f * 3] * 3, b = F[f * 3 + 1] * 3, c = F[f * 3 + 2] * 3; return normalAt(P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2], out); };
  const cornerOf = (f, v) => (F[f * 3] === v ? 0 : F[f * 3 + 1] === v ? 1 : F[f * 3 + 2] === v ? 2 : -1);
  for (let f = 0; f < nf; f++) {
    for (let k = 0; k < 3; k++) vf[F[f * 3 + k]].push(f);
    faceNormalOf(f, n);
    const l = Math.hypot(n[0], n[1], n[2]);
    if (!(l > 0)) continue;
    const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, a = F[f * 3] * 3, d = -(nx * P[a] + ny * P[a + 1] + nz * P[a + 2]);
    for (let k = 0; k < 3; k++) addPlane(Q, F[f * 3 + k], nx, ny, nz, d, l / 2);
  }
  // borders: open edges, edges between two paints and UV seams
  const edges = new Map();
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) {
    const a = F[f * 3 + k], b = F[f * 3 + ((k + 1) % 3)], key = a < b ? a * nv + b : b * nv + a;
    const e = edges.get(key);
    if (e) e.push(f); else edges.set(key, [f]);
  }
  const uvAt = (f, v) => { const o = (f * 3 + cornerOf(f, v)) * 2; return [uv[o], uv[o + 1]]; };
  const sameUV = (x, y) => Math.abs(x[0] - y[0]) < 1e-9 && Math.abs(x[1] - y[1]) < 1e-9;
  if (keepBorders) {
    for (const [key, fs] of edges) {
      const a = Math.floor(key / nv), b = key % nv;
      let border = fs.length !== 2;
      if (!border) border = M.paint[fs[0]] !== M.paint[fs[1]] || (!!uv && (!sameUV(uvAt(fs[0], a), uvAt(fs[1], a)) || !sameUV(uvAt(fs[0], b), uvAt(fs[1], b))));
      if (!border) continue;
      const ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2];
      for (const f of fs) {
        faceNormalOf(f, n);
        let px = ey * n[2] - ez * n[1], py = ez * n[0] - ex * n[2], pz = ex * n[1] - ey * n[0];
        const l = Math.hypot(px, py, pz);
        if (!(l > 0)) continue;
        px /= l; py /= l; pz /= l;
        const d = -(px * P[a * 3] + py * P[a * 3 + 1] + pz * P[a * 3 + 2]), w = BORDER_WEIGHT * (ex * ex + ey * ey + ez * ez);
        addPlane(Q, a, px, py, pz, d, w);
        addPlane(Q, b, px, py, pz, d, w);
      }
    }
  }

  const q = new Float64Array(10);
  /** The places edge a-b may collapse into, cheapest first: [{cost, p}] (an end wins a tie, so points and UVs stay). */
  const places = (a, b) => {
    for (let i = 0; i < 10; i++) q[i] = Q[a * 10 + i] + Q[b * 10 + i];
    const A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], B = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
    const len2 = dist2(P, a, b), out = [];
    const add = (p, rank) => out.push({ cost: Math.max(0, errorOf(q, p[0], p[1], p[2])), p, rank });
    add(A, 0); add(B, 1); add(mid, 2);
    // the least error: solve the 3 x 3 system; skipped when the planes do not fix a single point
    const [a11, a12, a13, b1, a22, a23, b2, a33, b3] = q;
    const c11 = a22 * a33 - a23 * a23, c12 = a13 * a23 - a12 * a33, c13 = a12 * a23 - a13 * a22;
    const det = a11 * c11 + a12 * c12 + a13 * c13, size = Math.max(Math.abs(a11), Math.abs(a22), Math.abs(a33));
    if (Math.abs(det) > 1e-9 * size * size * size) {
      const c22 = a11 * a33 - a13 * a13, c23 = a12 * a13 - a11 * a23, c33 = a11 * a22 - a12 * a12;
      const p = [-(c11 * b1 + c12 * b2 + c13 * b3) / det, -(c12 * b1 + c22 * b2 + c23 * b3) / det, -(c13 * b1 + c23 * b2 + c33 * b3) / det];
      if ((p[0] - mid[0]) ** 2 + (p[1] - mid[1]) ** 2 + (p[2] - mid[2]) ** 2 <= 4 * len2) add(p, 3);
    }
    out.sort((x, y) => (Math.abs(x.cost - y.cost) <= 1e-18 ? x.rank - y.rank : x.cost - y.cost));
    // among places of equal error the shorter edge goes first, which keeps flat areas in even triangles
    for (const c of out) c.key = c.cost + 1e-9 * len2 * len2;
    return out;
  };

  const heap = new Heap();
  const push = (a, b) => { const lo = a < b ? a : b, hi = a < b ? b : a; heap.push({ key: places(lo, hi)[0].key, a: lo, b: hi, va: ver[lo], vb: ver[hi], k: 0 }); };

  const around = (v) => { const s = new Set(); for (const f of vf[v]) for (let k = 0; k < 3; k++) if (F[f * 3 + k] !== v) s.add(F[f * 3 + k]); return s; };
  const isOpen = (v) => {
    const count = new Map();
    for (const f of vf[v]) for (let k = 0; k < 3; k++) { const w = F[f * 3 + k]; if (w !== v) count.set(w, (count.get(w) || 0) + 1); }
    for (const c of count.values()) if (c === 1) return true;
    return false;
  };

  /** May a and b become one point at all (whatever the place)? */
  const joinable = (a, b) => {
    const shared = vf[a].filter((f) => cornerOf(f, b) >= 0);
    if (shared.length < 1 || shared.length > 2) return null;
    const na = around(a), nb = around(b);
    let common = 0;
    for (const w of na) if (nb.has(w)) common++;
    if (common !== shared.length) return null;
    if (shared.length === 2 && isOpen(a) && isOpen(b)) return null;
    const seen = new Set();
    for (const v of [a, b]) for (const f of vf[v]) {
      if (cornerOf(f, a) >= 0 && cornerOf(f, b) >= 0) continue;
      const t = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]].map((x) => (x === b ? a : x)).sort((x, y) => x - y).join(',');
      if (seen.has(t)) return null;
      seen.add(t);
    }
    return shared;
  };
  const o0 = [0, 0, 0], o1 = [0, 0, 0];
  const keepsFaces = (a, b, p) => {
    for (const v of [a, b]) for (const f of vf[v]) {
      if (cornerOf(f, a) >= 0 && cornerOf(f, b) >= 0) continue;
      faceNormalOf(f, o0);
      const c = cornerOf(f, v), i = F[f * 3 + ((c + 1) % 3)] * 3, j = F[f * 3 + ((c + 2) % 3)] * 3;
      normalAt(p[0], p[1], p[2], P[i], P[i + 1], P[i + 2], P[j], P[j + 1], P[j + 2], o1);
      const was = o0[0] * o0[0] + o0[1] * o0[1] + o0[2] * o0[2];
      if (!(was > 0)) continue;
      const is = o1[0] * o1[0] + o1[1] * o1[1] + o1[2] * o1[2];
      const edge2 = (P[i] - p[0]) ** 2 + (P[i + 1] - p[1]) ** 2 + (P[i + 2] - p[2]) ** 2 + (P[j] - p[0]) ** 2 + (P[j + 1] - p[1]) ** 2 + (P[j + 2] - p[2]) ** 2 + dist2(P, i / 3, j / 3);
      if (!(is > 1e-10 * edge2 * edge2) || !(o0[0] * o1[0] + o0[1] * o1[1] + o0[2] * o1[2] > 0)) return false;
    }
    return true;
  };

  let live = nf;
  const collapse = (a, b, p, shared) => {
    if (uv) {
      // the corners that move take the UV of the end the new point is nearer to, matched across the faces that go
      const toA = [], toB = [];
      for (const f of shared) { const ua = uvAt(f, a), ub = uvAt(f, b); toA.push([ub, ua]); toB.push([ua, ub]); }
      const da = (p[0] - P[a * 3]) ** 2 + (p[1] - P[a * 3 + 1]) ** 2 + (p[2] - P[a * 3 + 2]) ** 2;
      const db = (p[0] - P[b * 3]) ** 2 + (p[1] - P[b * 3 + 1]) ** 2 + (p[2] - P[b * 3 + 2]) ** 2;
      const [from, map] = da <= db ? [b, toA] : [a, toB];
      for (const f of vf[from]) {
        if (shared.includes(f)) continue;
        const o = (f * 3 + cornerOf(f, from)) * 2, hit = map.find(([x]) => sameUV(x, [uv[o], uv[o + 1]]));
        if (hit) { uv[o] = hit[1][0]; uv[o + 1] = hit[1][1]; }
      }
    }
    P[a * 3] = p[0]; P[a * 3 + 1] = p[1]; P[a * 3 + 2] = p[2];
    moved[a] = 1;
    for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i];
    for (const f of shared) {
      dead[f] = 1; live--;
      for (let k = 0; k < 3; k++) { const v = F[f * 3 + k]; if (v !== b) { const at = vf[v].indexOf(f); if (at >= 0) vf[v].splice(at, 1); } }
    }
    for (const f of vf[b]) {
      if (dead[f]) continue;
      F[f * 3 + cornerOf(f, b)] = a;
      vf[a].push(f);
    }
    vf[b] = [];
    gone[b] = 1;
    ver[a]++; ver[b]++;
    for (const w of around(a)) push(a, w);
  };

  // pass after pass: an edge refused early may be fine once its neighbors have changed
  let first = true;
  while (live > target) {
    if (first) for (const key of edges.keys()) push(Math.floor(key / nv), key % nv);
    else for (let v = 0; v < nv; v++) if (!gone[v]) for (const w of around(v)) if (w > v) push(v, w);
    first = false;
    const before = live;
    while (live > target && heap.size) {
      const e = heap.pop();
      if (gone[e.a] || gone[e.b] || ver[e.a] !== e.va || ver[e.b] !== e.vb) continue;
      const shared = joinable(e.a, e.b);
      if (!shared) continue;
      const list = places(e.a, e.b);
      for (let k = e.k; k < list.length; k++) {
        if (list[k].key > e.key * (1 + 1e-9) + 1e-24) { heap.push({ ...e, key: list[k].key, k }); break; }
        if (keepsFaces(e.a, e.b, list[k].p)) { collapse(e.a, e.b, list[k].p, shared); break; }
      }
    }
    if (live === before) break;
  }
  return { dead, moved, live };
}

/** Squared distance from p to the triangle at offset o of T (nine numbers a triangle). */
function pointTri2(px, py, pz, T, o) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2];
  const abx = T[o + 3] - ax, aby = T[o + 4] - ay, abz = T[o + 5] - az, acx = T[o + 6] - ax, acy = T[o + 7] - ay, acz = T[o + 8] - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  const at = (v, w) => (apx - v * abx - w * acx) ** 2 + (apy - v * aby - w * acy) ** 2 + (apz - v * abz - w * acz) ** 2;
  if (d1 <= 0 && d2 <= 0) return at(0, 0);
  const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return at(1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(d1 / (d1 - d3), 0);
  const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return at(0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return at(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return at(1 - w, w); }
  const s = va + vb + vc;
  return at(vb / s, vc / s);
}

/** The largest distance from SAMPLES points spread over the original surface (triangles A) to the reduced one (triangles B). */
function deviationOf(A, B) {
  const nA = A.length / 9, nB = B.length / 9;
  if (!nA || !nB) return 0;
  const area = new Float64Array(nA);
  let total = 0;
  const n = [0, 0, 0];
  for (let t = 0; t < nA; t++) {
    const o = t * 9;
    normalAt(A[o], A[o + 1], A[o + 2], A[o + 3], A[o + 4], A[o + 5], A[o + 6], A[o + 7], A[o + 8], n);
    total += Math.hypot(n[0], n[1], n[2]);
    area[t] = total;
  }
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < B.length; i++) { const k = i % 3; if (B[i] < mn[k]) mn[k] = B[i]; if (B[i] > mx[k]) mx[k] = B[i]; }
  const res = Math.max(1, Math.min(48, Math.round(Math.sqrt(nB) / 2)));
  const cell = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2], 1e-12) / res;
  const dim = [0, 1, 2].map((k) => Math.max(1, Math.ceil((mx[k] - mn[k]) / cell)));
  const ix = (x, k) => Math.max(0, Math.min(dim[k] - 1, Math.floor((x - mn[k]) / cell)));
  const cells = new Map();
  for (let t = 0; t < nB; t++) {
    const o = t * 9, lo = [0, 0, 0], hi = [0, 0, 0];
    for (let k = 0; k < 3; k++) { lo[k] = ix(Math.min(B[o + k], B[o + 3 + k], B[o + 6 + k]), k); hi[k] = ix(Math.max(B[o + k], B[o + 3 + k], B[o + 6 + k]), k); }
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const key = x + dim[0] * (y + dim[1] * z), c = cells.get(key);
      if (c) c.push(t); else cells.set(key, [t]);
    }
  }
  const nearest2 = (p) => {
    const c = [ix(p[0], 0), ix(p[1], 1), ix(p[2], 2)], far = Math.max(dim[0], dim[1], dim[2]);
    let best = Infinity;
    for (let r = 0; r <= far; r++) {
      for (let x = Math.max(0, c[0] - r); x <= Math.min(dim[0] - 1, c[0] + r); x++) {
        for (let y = Math.max(0, c[1] - r); y <= Math.min(dim[1] - 1, c[1] + r); y++) {
          const inner = Math.abs(x - c[0]) < r && Math.abs(y - c[1]) < r;   // only the shell of the cube of radius r is new
          for (let z = c[2] - r; z <= c[2] + r; z += inner && r > 0 ? 2 * r : 1) {
            if (z < 0 || z >= dim[2]) continue;
            for (const t of cells.get(x + dim[0] * (y + dim[1] * z)) || []) { const d = pointTri2(p[0], p[1], p[2], B, t * 9); if (d < best) best = d; }
          }
        }
      }
      if (best <= (r * cell) ** 2) break;
    }
    return best;
  };
  let worst = 0, t = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const want = ((k + 0.5) / SAMPLES) * total;
    while (t < nA - 1 && area[t] < want) t++;
    // an even spread of places inside the triangle (the same every run)
    let u = (0.5 + k * 0.7548776662466927) % 1, v = (0.5 + k * 0.5698402909980532) % 1;
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const o = t * 9, p = [0, 1, 2].map((j) => A[o + j] + u * (A[o + 3 + j] - A[o + j]) + v * (A[o + 6 + j] - A[o + j]));
    const d = nearest2(p);
    if (d > worst) worst = d;
  }
  return Math.sqrt(worst);
}

export function reduce(input, { share, triangles, keepBorders = true } = {}) {
  const M = read(input || {});
  if (!M) return { ok: false, code: 'bad' };
  const before = M.nf;
  let target = triangles;
  if (target === undefined) {
    if (!(share > 0 && share <= 1)) return { ok: false, code: 'bad' };
    target = Math.round(before * share);
  }
  if (!Number.isFinite(target)) return { ok: false, code: 'bad' };
  target = Math.max(4, Math.round(target));
  if (before < 8 || target >= before) return { ok: false, code: 'too-small' };
  const surface = (live) => {
    const T = new Float64Array((live ? live.live : M.nf) * 9);
    let o = 0;
    for (let f = 0; f < M.nf; f++) {
      if (live && live.dead[f]) continue;
      for (let k = 0; k < 3; k++) { const v = M.F[f * 3 + k] * 3; T[o++] = M.P[v]; T[o++] = M.P[v + 1]; T[o++] = M.P[v + 2]; }
    }
    return T;
  };
  const A = surface(null);
  const done = simplify(M, target, keepBorders);
  const deviation = deviationOf(A, surface(done)) * M.diag;
  const to = new Int32Array(M.nv).fill(-1), pos = [], idx = [], paints = [], uvs = M.uv ? [] : null;
  for (let f = 0; f < M.nf; f++) {
    if (done.dead[f]) continue;
    for (let k = 0; k < 3; k++) {
      const v = M.F[f * 3 + k];
      if (to[v] < 0) {
        to[v] = pos.length / 3;
        for (let j = 0; j < 3; j++) pos.push(done.moved[v] ? M.P[v * 3 + j] * M.diag + M.centre[j] : M.orig[v * 3 + j]);
      }
      idx.push(to[v]);
    }
    paints.push(M.paint[f]);
    if (uvs) for (let k = 0; k < 6; k++) uvs.push(M.uv[f * 6 + k]);
  }
  return { ok: true, positions: pos, indices: idx, paints: input.paints ? paints : null, uvs, stats: { before, after: idx.length / 3, deviation } };
}
