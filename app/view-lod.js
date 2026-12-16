/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: numbers and codes only; the words a person reads come from t() in view-lod-mc.js */
/**
 * view-lod.js — levels of detail for heavy objects in the 3D view (MW.716), DOM-free: the swap rule and the job that makes the
 * simpler copies. The copies are made from the view's own drawing buffers with mesh-reduce.js, live in memory only and are only
 * ever drawn (view-lod-mc.js); the model, picking, snapping, measuring, saving and export never see them.
 *
 *   screenPx(centre, radius, cam) → the diameter on screen in CSS pixels (Infinity when the eye is at or inside the sphere)
 *   pickLevel(current, px, quality, have) → 0 (the full object) … have, with a gap either side of each limit so it does not flicker
 *   lodJob({ parts, allEdges }, ctx) → { levels: [{ parts, edges, tris }] } | { levels: [] }   (compute's pool job)
 *       parts  [{ positions, indices | null, colors, uvs | null }]   the plain faces and each textured group of one object
 */
import { reduce } from './mesh-reduce.js';

export const LOD_MIN_TRIS = 100000, LOD_MAX_TRIS = 1500000;   // triangles of one object: outside this range it is always drawn full
export const LOD_SHARES = [0.25, 0.06];                       // of the full triangles, level 1 and level 2
export const LOD_QUALITIES = { fine: [350, 120], balanced: [600, 220], fast: [1000, 400] };   // px across below which level 1, 2 are used
export const LOD_GAP = 0.12;

const CREASE_EDGE = Math.cos((30 * Math.PI) / 180), CREASE_SMOOTH = Math.cos((40 * Math.PI) / 180);
const MAX_COLOURS = 512;   // more different corner colours than this: a painted object, left alone

export function screenPx(centre, radius, cam) {
  const d = Math.hypot(centre[0] - cam.eye[0], centre[1] - cam.eye[1], centre[2] - cam.eye[2]);
  if (cam.persp && d <= radius * 1.1) return Infinity;
  return (2 * radius) / cam.pixelSize(centre);
}

export function pickLevel(current, px, quality, have = 2) {
  const T = LOD_QUALITIES[quality];
  if (!T) return 0;
  have = Math.min(have, T.length);
  let l = Math.max(0, Math.min(current || 0, have));
  while (l < have && px < T[l] * (1 - LOD_GAP)) l++;
  while (l > 0 && px > T[l - 1] * (1 + LOD_GAP)) l--;
  return l;
}

/** One part's buffers → mesh-reduce's input. The paint of a triangle is its colour (so colour borders stay). null: too many colours. */
function inputOf({ positions, indices, colors, uvs }) {
  const n = indices ? indices.length : positions.length / 3;
  const idx = indices || Uint32Array.from({ length: n }, (_, i) => i);
  const palette = [], seen = new Map(), paints = new Array(n / 3);
  for (let t = 0; t < n / 3; t++) {
    const o = idx[t * 3] * 3, r = colors[o], g = colors[o + 1], b = colors[o + 2], key = r + ',' + g + ',' + b;
    let p = seen.get(key);
    if (p === undefined) { if (palette.length >= MAX_COLOURS) return null; p = palette.length; seen.set(key, p); palette.push([r, g, b]); }
    paints[t] = p;
  }
  let uv = null;
  if (uvs) {
    uv = new Float64Array(n * 2);
    for (let c = 0; c < n; c++) { uv[c * 2] = uvs[idx[c] * 2]; uv[c * 2 + 1] = uvs[idx[c] * 2 + 1]; }
  }
  return { input: { positions, indices: idx, paints, uvs: uv }, palette };
}

/** Unit normal and area × 2 of every triangle: four numbers each. */
function faceNormals(P, I) {
  const out = new Float64Array(I.length / 3 * 4);
  for (let t = 0; t < I.length / 3; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    out[t * 4] = x / l; out[t * 4 + 1] = y / l; out[t * 4 + 2] = z / l; out[t * 4 + 3] = l;
  }
  return out;
}

/** A reduced part as the view draws it: one vertex per corner, smooth across folds under 40 degrees. */
function drawn({ positions: P, indices: I, paints, uvs }, palette) {
  const n = I.length, N = faceNormals(P, I);
  const at = Array.from({ length: P.length / 3 }, () => []);
  for (let c = 0; c < n; c++) at[I[c]].push((c / 3) | 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let c = 0; c < n; c++) {
    const t = (c / 3) | 0, v = I[c], o = c * 3, f = t * 4;
    let x = 0, y = 0, z = 0;
    for (const u of at[v]) {
      const g = u * 4;
      if (N[f] * N[g] + N[f + 1] * N[g + 1] + N[f + 2] * N[g + 2] < CREASE_SMOOTH) continue;
      x += N[g] * N[g + 3]; y += N[g + 1] * N[g + 3]; z += N[g + 2] * N[g + 3];
    }
    const l = Math.hypot(x, y, z) || 1, rgb = palette[paints[t]];
    pos[o] = P[v * 3]; pos[o + 1] = P[v * 3 + 1]; pos[o + 2] = P[v * 3 + 2];
    nor[o] = x / l; nor[o + 1] = y / l; nor[o + 2] = z / l;
    col[o] = rgb[0]; col[o + 1] = rgb[1]; col[o + 2] = rgb[2];
  }
  return { positions: pos, normals: nor, colors: col, uvs: uvs ? Float32Array.from(uvs) : null };
}

/** The hard lines of a level: open edges and folds over 30 degrees (every edge when the full object draws nearly all of its own). */
function edgesOf(parts, allEdges) {
  const ids = new Map(), P = [], E = new Map();
  for (const r of parts) {
    const N = faceNormals(r.positions, r.indices);
    const id = Array.from({ length: r.positions.length / 3 }, (_, v) => {
      const key = r.positions[v * 3] + ',' + r.positions[v * 3 + 1] + ',' + r.positions[v * 3 + 2];
      let i = ids.get(key);
      if (i === undefined) { i = ids.size; ids.set(key, i); P.push(r.positions[v * 3], r.positions[v * 3 + 1], r.positions[v * 3 + 2]); }
      return i;
    });
    for (let t = 0; t < r.indices.length / 3; t++) for (let k = 0; k < 3; k++) {
      const a = id[r.indices[t * 3 + k]], b = id[r.indices[t * 3 + (k + 1) % 3]];
      const key = a < b ? a + ':' + b : b + ':' + a, e = E.get(key);
      if (!e) E.set(key, { a, b, n: 1, nx: N[t * 4], ny: N[t * 4 + 1], nz: N[t * 4 + 2], fold: false });
      else { e.n++; if (e.nx * N[t * 4] + e.ny * N[t * 4 + 1] + e.nz * N[t * 4 + 2] < CREASE_EDGE) e.fold = true; }
    }
  }
  const out = [];
  for (const e of E.values()) if (allEdges || e.n !== 2 || e.fold) out.push(P[e.a * 3], P[e.a * 3 + 1], P[e.a * 3 + 2], P[e.b * 3], P[e.b * 3 + 1], P[e.b * 3 + 2]);
  return Float32Array.from(out);
}

export function lodJob({ parts, allEdges = false, edges = true }, ctx) {
  const cancelled = () => !!(ctx && ctx.cancelled && ctx.cancelled());
  let from = [], full = 0;
  for (const p of parts) {
    const n = (p.indices ? p.indices.length : p.positions.length / 3) / 3;
    full += n;
    if (!n) { from.push(null); continue; }
    const x = inputOf(p);
    if (!x) return { levels: [] };
    from.push(x);
  }
  const levels = [];
  let last = full;
  for (const share of LOD_SHARES) {
    // level 2 is made from level 1, which is quicker than from the full object
    const made = from.map((x) => {
      if (!x || cancelled()) return x;
      const n = x.input.indices.length / 3, r = reduce(x.input, { triangles: Math.round(full * share * (n / last)) });
      return r.ok ? { input: { positions: r.positions, indices: r.indices, paints: r.paints, uvs: r.uvs }, palette: x.palette } : x;
    });
    if (cancelled()) return { levels: [] };
    const tris = made.reduce((s, x) => s + (x ? x.input.indices.length / 3 : 0), 0);
    if (tris > last * 0.7) break;   // borders hold the triangles: a copy that saves this little is not worth its memory
    levels.push({
      tris,
      parts: made.map((x) => (x ? drawn(x.input, x.palette) : { positions: new Float32Array(0), normals: new Float32Array(0), colors: new Float32Array(0), uvs: null })),
      edges: edges ? edgesOf(made.filter(Boolean).map((x) => x.input), allEdges) : new Float32Array(0),
    });
    from = made;
    last = tris;
  }
  return { levels };
}
