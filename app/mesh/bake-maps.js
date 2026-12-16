/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/bake-maps.js — bake maps (0.14 MW.596 lane 2): the detail of a heavy mesh carried onto a simple one with UVs.
 * Since 0.15 (MW.633) the work is in two parts: bakePack reads the two meshes into plain typed arrays (on the page), bakeCore
 * (bake-core.js) does the sums and can run in a worker (bake-job.js, in the page's job pool; bake-maps-dialog.js shows it on the
 * working card with progress and Stop).
 * For each texel of the simple mesh's UV layer ('uv', or the second set 'uv.1') a ray is cast along the interpolated normal
 * both ways to the detailed mesh (a BoxTree over its triangles, bvh.js); the nearest hit gives
 *   normal  the hit's smooth normal in the simple mesh's tangent space (OpenGL / glTF: +Y up in the picture), RGB = n × ½ + ½
 *   ao      ambient occlusion at the hit: `rays` cosine-weighted rays over the hemisphere, the share blocked within `aoDist`
 *   color   the hit face's paint, or its 'color' layer (corners, linear), interpolated
 * Texels no triangle covers are filled outward `margin` pixels (dilation) so filtering and mip-maps show no seam lines; a texel
 * with no hit is a flat normal, white occlusion and the simple mesh's own paint.
 *
 *   bakeMaps(low, high, opts) → Promise<{size, normal?, ao?, color? (Uint8ClampedArray RGBA, rows top first), covered, hits,
 *     texels, cancelled}>                                                       (on this thread: pack + core)
 *   opts: size 64…4096 (BAKE.size) · maps {normal, ao, color} (all true) · rays (AO, 1…256, 16) · margin (px, 0…64, 8) ·
 *     reach (each way, share of the detailed mesh's diagonal, 0.1) · aoDist (share of the diagonal, 0.1) · layer ('uv') ·
 *     progress(frac) · signal {cancelled} · pause() → Promise (called now and then so a page stays alive)
 *   bakePack(low, high, {layer}) → {high, low}, transfer []       what bakeCore reads; transfer = the buffers a worker may take
 *   bakeError(low, high, opts) → null | 'no-uv' | 'no-faces' | 'same'    why a bake can't start
 * Numbers: doubles throughout; only the pictures are 8-bit.
 */
import { paintHex } from '../model.js';
import { linearToSrgb } from './paint.js';
import { bakeCore, BAKE } from './bake-core.js';

export { BAKE, bakeCore };
const hex2 = (h) => { const n = parseInt(String(h).slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const DEFAULT_COLOR = '#c8c4bc';

export function bakeError(low, high, o = {}) {
  if (!low || !high || low === high) return 'same';
  if (!low.hasAttr(o.layer || 'uv')) return 'no-uv';
  if (low.triangulate().n < 1 || high.triangulate().n < 1) return 'no-faces';
  return null;
}

/** The two meshes as typed arrays (see bake-core.js). Throws 'bake:<why>' when a bake can't start. */
export function bakePack(low, high, { layer = 'uv' } = {}) {
  const err = bakeError(low, high, { layer });
  if (err) throw new Error('bake:' + err);
  // ---- the detailed mesh: triangles, smooth normals, colors
  const HT = high.triangulate(), HN = high.cornerNormals(), HP = high.P, HV = high.hV, nT = HT.n;
  const HC = high.attrArray('color');
  const tp = new Float64Array(nT * 9), tn = new Float64Array(nT * 9), tc = new Float64Array(nT * 9);   // positions, normals, colors (sRGB 0-255)
  const paintRGB = new Map();
  for (let i = 0; i < nT; i++) {
    const f = HT.face[i], pnt = high.facePaint(f);
    let rgb = paintRGB.get(pnt ?? '');
    if (!rgb) { rgb = hex2(pnt ? paintHex(pnt) || DEFAULT_COLOR : DEFAULT_COLOR); paintRGB.set(pnt ?? '', rgb); }
    for (let q = 0; q < 3; q++) {
      const h = HT.tri[i * 3 + q], v = HV[h] * 3, o = i * 9 + q * 3;
      for (let k = 0; k < 3; k++) { tp[o + k] = HP[v + k]; tn[o + k] = HN[h * 3 + k]; }
      if (HC && (HC[h * 4] || HC[h * 4 + 1] || HC[h * 4 + 2] || HC[h * 4 + 3])) for (let k = 0; k < 3; k++) tc[o + k] = linearToSrgb(Math.min(1, Math.max(0, HC[h * 4 + k]))) * 255;
      else for (let k = 0; k < 3; k++) tc[o + k] = rgb[k];
    }
  }
  // ---- the simple mesh: per triangle, its corners, normals, UVs and paint
  const LT = low.triangulate(), LN = low.cornerNormals(), LP = low.P, LV = low.hV, UV = low.attrArray(layer), n = LT.n;
  const P = new Float64Array(n * 9), N = new Float64Array(n * 9), U = new Float64Array(n * 6), rgb = new Uint8Array(n * 3);
  const lowPaint = hex2(DEFAULT_COLOR);
  for (let ti = 0; ti < n; ti++) {
    for (let q = 0; q < 3; q++) {
      const h = LT.tri[ti * 3 + q], v = LV[h] * 3;
      for (let k = 0; k < 3; k++) { P[ti * 9 + q * 3 + k] = LP[v + k]; N[ti * 9 + q * 3 + k] = LN[h * 3 + k]; }
      U[ti * 6 + q * 2] = UV[h * 2]; U[ti * 6 + q * 2 + 1] = UV[h * 2 + 1];
    }
    const lp = LT.face[ti] >= 0 ? low.facePaint(LT.face[ti]) : null, c = lp ? hex2(paintHex(lp) || DEFAULT_COLOR) : lowPaint;
    rgb[ti * 3] = c[0]; rgb[ti * 3 + 1] = c[1]; rgb[ti * 3 + 2] = c[2];
  }
  const data = { high: { n: nT, tp, tn, tc }, low: { n, P, N, UV: U, rgb } };
  return { ...data, transfer: [tp.buffer, tn.buffer, tc.buffer, P.buffer, N.buffer, U.buffer, rgb.buffer] };
}

export async function bakeMaps(low, high, opts = {}) {
  const { high: H, low: L } = bakePack(low, high, { layer: opts.layer || 'uv' });
  return bakeCore({ high: H, low: L }, opts);
}
