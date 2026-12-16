/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/relief.js — the Relief modifier's maths (MW.130), DOM-free and our own: a pattern as real shape. Each pattern is a
 * pure, tiling height(u, v) → 0…1 (u, v in copies of the pattern's size); every vertex moves along its averaged normal by
 * depth × height, so the topology does not change and a closed mesh stays closed. 64-bit throughout; no Math.random.
 *
 *   PATTERNS, PERIOD[pattern] → [pu, pv]          the pattern repeats after pu along u and pv along v (picture: [1, h / w])
 *   height(pattern, u, v, {sharp, seed, image})   image = {w, h, data (grey bytes, top row first)}; white is high
 *   samplePicture(image, u, v)                    bilinear and repeating; one copy is 1 × h / w, its bottom at v = 0
 *   edgeLengths(mesh) → {mean, longest}
 *   coarseLimit(pattern, size)                    the mean edge length above which the mesh is too coarse for the pattern
 *   levelsFor(longest, pattern, size, corners)    levels of flat subdivision that make the mesh fine enough (1…8)
 *   relief(mesh, params, image, weights) → {mesh, edge, longest, noUV}      params: modifiers.js MODS.relief
 *        weights(mesh) → 0…1 per vertex, multiplied into the depth (a mask, mask.js); left out: all of the surface
 *
 * Lays: 'box' projects along red, green and blue from the mesh's bounds and blends the three by the normal (a picture reads
 * the right way round from outside on every side); 'uv' follows the mesh's UVs, scaled by their average size on the surface;
 * 'ball' maps each vertex by its direction from the middle of the bounds onto the six faces of a cube round the middle, each
 * face warped (equal steps of angle) so equal areas of the ball get nearly equal areas of pattern: one size from pole to pole.
 */
import { vertexNormals } from './ops.js';

export const PATTERNS = ['grooves', 'knurl', 'honeycomb', 'bumps', 'cells', 'bricks', 'picture'];
const R3 = Math.sqrt(3), CELLS = 8;   // the cell pattern repeats after 8 cells each way
export const PERIOD = { grooves: [1, 1], knurl: [1, 1], honeycomb: [1, R3], bumps: [1, 1], cells: [CELLS, CELLS], bricks: [1, 2 / 3], picture: [1, 1] };

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const frac = (x) => x - Math.floor(x);
const mod = (a, n) => ((a % n) + n) % n;
const wave = (x) => 1 - Math.abs(2 * frac(x) - 1);   // 0 at whole numbers, 1 half way
function hash(i, j, seed, k) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1442695041) + Math.imul(k, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function samplePicture(im, u, v) {
  const { w, h, data } = im, tall = h / w;
  const x = frac(u) * w - 0.5, y = (1 - frac(v / tall)) * h - 0.5;
  const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi;
  const x0 = mod(xi, w), x1 = mod(xi + 1, w), y0 = mod(yi, h) * w, y1 = mod(yi + 1, h) * w;
  return ((data[y0 + x0] * (1 - tx) + data[y0 + x1] * tx) * (1 - ty) + (data[y1 + x0] * (1 - tx) + data[y1 + x1] * tx) * ty) / 255;
}

const BASE = {
  grooves: (u) => wave(u),
  knurl: (u, v) => Math.min(wave(u + v), wave(u - v)),
  honeycomb(u, v) {
    // hexagon cells 1 across the flats, centres on a lattice of rows R3 / 2 apart; 0 on the walls, 1 inside
    const row = R3 / 2, j0 = Math.round(v / row);
    let bx = 0, by = 0, best = Infinity;
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const off = mod(j, 2) / 2, dx = u - (Math.round(u - off) + off), dy = v - j * row, d = dx * dx + dy * dy;
      if (d < best) { best = d; bx = dx; by = dy; }
    }
    const hex = Math.max(Math.abs(bx), Math.abs(bx / 2 + by * row), Math.abs(bx / 2 - by * row));
    return clamp01((0.47 - hex) / 0.12);
  },
  bumps(u, v) {
    const r = Math.hypot(frac(u) - 0.5, frac(v) - 0.5) / 0.45;
    return r < 1 ? Math.sqrt(1 - r * r) : 0;
  },
  cells(u, v, seed) {
    // one point in every unit square, placed by the seed; the height rises away from the line between the two nearest
    const iu = Math.floor(u), iv = Math.floor(v);
    let f1 = Infinity, f2 = Infinity;
    for (let j = iv - 2; j <= iv + 2; j++) for (let i = iu - 2; i <= iu + 2; i++) {
      const a = mod(i, CELLS), b = mod(j, CELLS);
      const d = Math.hypot(u - i - 0.1 - 0.8 * hash(a, b, seed, 1), v - j - 0.1 - 0.8 * hash(a, b, seed, 2));
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return clamp01((f2 - f1) / 0.35);
  },
  bricks(u, v) {
    // bricks 1 long and 1/3 high, every other course half a brick along; 0 in the mortar
    const k = Math.floor(v * 3), fu = frac(u + mod(k, 2) / 2), fv = frac(v * 3);
    const d = Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv) / 3);
    return clamp01((d - 0.02) / 0.04);
  },
};

export function height(pattern, u, v, { sharp = 0, seed = 1, image = null } = {}) {
  let h;
  if (pattern === 'picture') h = image ? samplePicture(image, u, v) : 0;
  else h = (BASE[pattern] || BASE.grooves)(u, v, seed);
  // sharper = the slopes take less of the height's range: flat tops and bottoms, steep sides
  return sharp > 0 ? clamp01((h - 0.5) / (1 - 0.95 * sharp) + 0.5) : clamp01(h);
}

export function edgeLengths(m) {
  const P = m.P;
  let sum = 0, n = 0, longest = 0;
  for (let h = 0; h < m.nh; h++) {
    if (m.heDead(h) || m.edgeOf(h) !== h) continue;
    const a = m.hV[h] * 3, b = m.head(h) * 3, l = Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]);
    sum += l; n++;
    if (l > longest) longest = l;
  }
  return { mean: n ? sum / n : 0, longest };
}

// the mesh must be finer than the narrowest thing in the pattern: mortar and honeycomb walls are thin, and a picture carries
// its detail inside one copy. [too coarse above size / a, subdivide to size / b]
const FINE = { picture: [32, 64], bricks: [8, 12], honeycomb: [4, 8] };
export const coarseLimit = (pattern, size) => size / (FINE[pattern]?.[0] || 2);

export function levelsFor(longest, pattern, size, corners) {
  const want = size / (FINE[pattern]?.[1] || 3);
  let L = longest > want && want > 0 ? Math.min(8, Math.ceil(Math.log2(longest / want))) : 1;
  while (L > 1 && corners * 4 ** (L - 1) > 150000) L--;   // at most about 300,000 triangles from one press
  return Math.max(1, L);
}

/**
 * The ball lay's map. A direction d (any length) → [face, X, Y]: the face of the cube it leaves through, and the place on it in
 * metres on a ball of radius R (a face spans R·π/2 across its middle, so X, Y run 0…R·π/2 and the pattern's size is metres).
 * The warp u = 4/π·atan(a) gives equal steps of angle along the face's middle lines; the area of the ball per unit area of
 * pattern then varies by under 1.4× between the middle of a face and its corner.
 */
export function ballFace(dx, dy, dz, k, sgn, R) {
  const d = [dx, dy, dz], i = (k + 1) % 3, j = (k + 2) % 3, m = sgn * d[k], q = (R * Math.PI) / 4;
  return [(4 / Math.PI * Math.atan(sgn * d[i] / m) + 1) * q, (4 / Math.PI * Math.atan(d[j] / m) + 1) * q];
}
/** How the ball lay fits the mesh: the middle, the mean radius, the whole count of periods across a face, the notes. */
export function ballPlan(m, b, size) {
  const c = [0, 1, 2].map((a) => (b.min[a] + b.max[a]) / 2), P = m.P;
  let sum = 0, n = 0, lo = Infinity, hi = 0;
  for (let v = 0; v < m.nv; v++) {
    if (m.vertDead(v)) continue;
    const r = Math.hypot(P[v * 3] - c[0], P[v * 3 + 1] - c[1], P[v * 3 + 2] - c[2]);
    sum += r; n++; lo = Math.min(lo, r); hi = Math.max(hi, r);
  }
  const R = n ? sum / n : 0, side = [0, 1, 2].map((a) => b.max[a] - b.min[a]);
  const periods = Math.max(1, Math.round((R * Math.PI) / 2 / size)), sz = (R * Math.PI) / 2 / periods;
  return { c, R, size: sz, periods, adjust: Math.abs(sz / size - 1), far: Math.max(...side) > 1.5 * Math.min(...side) || (R > 0 && (hi - lo) / R > 0.25) };
}

/** Metres per UV unit: the surface's area against the UVs' area (0 without UVs). */
function uvScale(m, uv) {
  const P = m.P, T = m.triangulate({ hidden: true });
  let a3 = 0, a2 = 0;
  for (let t = 0; t < T.n; t++) {
    const c0 = T.tri[t * 3], c1 = T.tri[t * 3 + 1], c2 = T.tri[t * 3 + 2];
    const a = m.hV[c0] * 3, b = m.hV[c1] * 3, c = m.hV[c2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    a3 += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    a2 += Math.abs((uv[c1 * 2] - uv[c0 * 2]) * (uv[c2 * 2 + 1] - uv[c0 * 2 + 1]) - (uv[c2 * 2] - uv[c0 * 2]) * (uv[c1 * 2 + 1] - uv[c0 * 2 + 1]));
  }
  return a2 > 0 ? Math.sqrt(a3 / a2) : 0;
}

export function relief(mesh, p, image = null, weights = null) {
  const m = mesh.clone(), { mean, longest } = edgeLengths(m);
  const out = { mesh: m, edge: mean, longest, noUV: false };
  const b = m.bounds();
  if (!b || !(p.size > 0) || !p.depth || (p.pattern === 'picture' && !image)) return out;
  const rad = (p.angle * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad), opts = { sharp: p.sharp, seed: p.seed, image };
  let sz = p.size;   // the ball lay may adjust it so that a whole number of periods fits across a face
  const at = (a, c) => height(p.pattern, (a * cos + c * sin) / sz, (c * cos - a * sin) / sz, opts);   // a, c in metres
  const N = vertexNormals(m), P = m.P, H = new Float64Array(m.nv);
  if (p.lay === 'uv') {
    const uv = m.attrArray('uv'), s = uv ? uvScale(m, uv) : 0;
    if (!(s > 0)) { out.noUV = true; return out; }
    // a vertex on a seam has several places in the UVs: it moves once, by their average
    const count = new Int32Array(m.nv);
    for (let h = 0; h < m.nh; h++) { if (m.heDead(h)) continue; const v = m.hV[h]; H[v] += at(uv[h * 2] * s, uv[h * 2 + 1] * s); count[v]++; }
    for (let v = 0; v < m.nv; v++) if (count[v]) H[v] /= count[v];
  } else if (p.lay === 'ball') {
    const bp = ballPlan(m, b, p.size);
    out.ball = { adjust: bp.adjust, far: bp.far, periods: bp.periods };
    if (!(bp.R > 0)) return out;
    sz = bp.size;
    for (let v = 0; v < m.nv; v++) {
      if (m.vertDead(v)) continue;
      const d = [P[v * 3] - bp.c[0], P[v * 3 + 1] - bp.c[1], P[v * 3 + 2] - bp.c[2]], len = Math.hypot(d[0], d[1], d[2]);
      if (!(len > 0)) continue;
      // weights |d|^8 over the (up to three) faces the direction leans on: one face in the middle of a face, a narrow blend at an edge
      const w = [0, 0, 0, 0, 0, 0];
      let all = 0;
      for (let k = 0; k < 3; k++) { const c = d[k] / len, a = c ** 8; if (c > 0) w[k * 2] = a; else w[k * 2 + 1] = a; all += a; }
      let s = 0, tot = 0;
      for (let f = 0; f < 6; f++) {
        if (!(w[f] > 1e-3 * all)) continue;
        const [X, Y] = ballFace(d[0], d[1], d[2], f >> 1, f & 1 ? -1 : 1, bp.R);
        s += w[f] * at(X, Y); tot += w[f];
      }
      H[v] = s / tot;
    }
  } else {
    const lo = b.min, hi = b.max;
    for (let v = 0; v < m.nv; v++) {
      if (m.vertDead(v)) continue;
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
      // weights |n|^8: one projection on a flat side, a narrow blend where the surface turns
      const wx = nx ** 8, wy = ny ** 8, wz = nz ** 8, all = wx + wy + wz;
      if (!(all > 0)) continue;
      let s = 0;
      if (wx > 1e-3 * all) s += wx * at(nx > 0 ? y - lo[1] : hi[1] - y, z - lo[2]);
      if (wy > 1e-3 * all) s += wy * at(ny > 0 ? hi[0] - x : x - lo[0], z - lo[2]);
      if (wz > 1e-3 * all) s += wz * at(x - lo[0], nz > 0 ? y - lo[1] : hi[1] - y);
      H[v] = s / ((wx > 1e-3 * all ? wx : 0) + (wy > 1e-3 * all ? wy : 0) + (wz > 1e-3 * all ? wz : 0));
    }
  }
  const W = weights ? weights(m) : null;   // on the positions before anything moves
  for (let v = 0; v < m.nv; v++) {
    if (m.vertDead(v)) continue;
    const d = W ? p.depth * H[v] * W[v] : p.depth * H[v];
    P[v * 3] += N[v * 3] * d; P[v * 3 + 1] += N[v * 3 + 1] * d; P[v * 3 + 2] += N[v * 3 + 2] * d;
  }
  if (m.hasAttr('normal')) m.removeAttr('normal');   // stored normals would hide the new shape
  return out;
}
