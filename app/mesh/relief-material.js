/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/relief-material.js (MW.1787) — the Relief pattern From the material: the heights come from the height picture of the
 * material each face is painted with, laid where that material is drawn. DOM-free and our own.
 *
 *   heightField(paint) → {data (Float32 0…1, row 0 at v = 0), w, h, tile [u, v] metres, stretch [u, v], box} | null
 *                        a library material's texture height, or a node material's baked displacement height, each stretched
 *                        to its own 0…1 span. null: a plain color, a picture, or a material with no height (or a flat one)
 *   sampleField(field, u, v)          bilinear and repeating, u and v in copies of the material's tile
 *   placementPaints(model, def)       → Set of the paints ('' none) the placements of def show it in
 *   materialData(model, def, stored)  → {paint, scale, fields: Map paint → field} for relief() (plain data: it goes to a worker)
 *   signature(model, def, stored)     the string that changes when materialData would
 *   materialHeights(mesh, data, H, {sharp, write, shape}) → {found, detail}   fills H per vertex; `write` adds the mesh's 'uv'
 *                        layer (one unit = one tile, as the views read it) when it has none, so the drawn picture stays on the shape
 */
import { material, planarUV, boxStretch, uvStretch, uvTile } from '../render/materials.js';
import { makeTexture } from '../render/textures.js';

const SIZE = 512;
const cache = new Map();   // paint|revision → field | null
export const isMat = (p) => typeof p === 'string' && p.startsWith('mat:') && !!material(p.slice(4));
const revOf = (p) => (isMat(p) ? p + '@' + (material(p.slice(4)).rev || 0) : p);

/** The values stretched to 0…1 (a veneer varies only a little); null when they are all but the same. */
export function normalise(src) {
  let lo = Infinity, hi = -Infinity;
  for (const x of src) { if (x < lo) lo = x; if (x > hi) hi = x; }
  if (!(hi - lo > 1e-4)) return null;
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = (src[i] - lo) / (hi - lo);
  return out;
}

function makeField(paint) {
  const m = material(paint.slice(4));
  let raw, w, h, size;
  if (m.node) {
    const b = m.bake(SIZE);
    if (!b?.height) return null;
    raw = b.height; w = h = Math.round(Math.sqrt(raw.length)); size = b.size || m.size;
  } else {
    if (!m.tex) return null;
    const t = makeTexture(m.tex, SIZE);
    raw = t.height; w = t.w; h = t.h; size = m.tex.size;
  }
  const data = normalise(raw);
  if (!data || !Array.isArray(size)) return null;
  const box = boxStretch(paint), s = uvStretch(paint) || box;
  return { data, w, h, tile: uvTile(paint, size).slice(0, 2), stretch: s ? [s[0], s[1]] : [1, 1], box: box ? box.slice() : null };
}
export function heightField(paint) {
  if (!isMat(paint)) return null;
  const key = revOf(paint);
  if (cache.has(key)) return cache.get(key);
  let f = null;
  try { f = makeField(paint); } catch { f = null; }
  if (cache.size >= 24) cache.delete(cache.keys().next().value);
  cache.set(key, f);
  return f;
}

export function sampleField(f, u, v) {
  const { data, w, h } = f;
  const x = (u - Math.floor(u)) * w - 0.5, y = (v - Math.floor(v)) * h - 0.5;
  const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi;
  const x0 = (xi + w) % w, x1 = (xi + 1 + w) % w, y0 = ((yi + h) % h) * w, y1 = ((yi + 1 + h) % h) * w;
  return (data[y0 + x0] * (1 - tx) + data[y0 + x1] * tx) * (1 - ty) + (data[y1 + x0] * (1 - tx) + data[y1 + x1] * tx) * ty;
}

export function placementPaints(model, def) {
  const out = new Set();
  model.walk((d, m, path, paint) => { if (d === def) out.add(paint || ''); });
  return out;
}
/** Face paint first; else the placements' paint; when they differ, the one kept with the modifier. */
export function fallbackPaint(model, def, stored = '') {
  const all = placementPaints(model, def);
  if (all.size === 1) return all.values().next().value;
  return stored || all.values().next().value || '';
}
const paintsOf = (def, paint) => new Set([paint, ...(def.mesh?.paints || [])].filter(isMat));

export function materialData(model, def, stored = '') {
  const paint = fallbackPaint(model, def, stored), fields = new Map();
  for (const p of paintsOf(def, paint)) { const f = heightField(p); if (f) fields.set(p, f); }
  return { paint, scale: def.texScale || 1, fields };
}
export function signature(model, def, stored = '') {
  const paint = fallbackPaint(model, def, stored);
  return paint + '*' + (def.texScale || 1) + '*' + [...paintsOf(def, paint)].map(revOf).join(',');
}

/** Metres per UV unit of the whole mesh: the surface's area against the UVs' area. */
function metresPerUv(m, uv) {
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

export function materialHeights(m, data, H, { sharp = 0, write = false } = {}) {
  const own = m.attrArray('uv'), P = m.P, hV = m.hV, fields = data?.fields, scale = data?.scale > 0 ? data.scale : 1;
  const count = new Int32Array(m.nv), made = own ? null : new Map(), n = [0, 0, 0], cs = [], used = new Set();
  const shape = (h) => (sharp > 0 ? Math.min(1, Math.max(0, (h - 0.5) / (1 - 0.95 * sharp) + 0.5)) : h);
  for (let f = 0; f < m.nf; f++) {
    if (m.faceDead(f)) continue;
    const paint = m.facePaint(f) || data?.paint || '', F = fields?.get(paint);
    if (F) used.add(F);
    if (!own) m.faceNormal(f, n);
    for (const c of m.faceCorners(f, cs)) {
      const v = hV[c];
      count[v]++;
      let u = 0, w = 0;
      if (own) { u = own[c * 2]; w = own[c * 2 + 1]; }
      else if (F) { const q = planarUV([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], n, undefined, F.box); u = q[0] / F.tile[0]; w = q[1] / F.tile[1]; }
      else if (isMat(paint)) { const s = material(paint.slice(4)), size = (s.node ? s.size : s.tex?.size) || [1, 1], q = planarUV([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], n, undefined, boxStretch(paint)), tile = uvTile(paint, size); u = q[0] / tile[0]; w = q[1] / tile[1]; }
      else if (paint.startsWith('img:')) { const k = paint.split('|')[1]?.split(',').map(Number); if (k?.length === 8) { u = k[0] * P[v * 3] + k[1] * P[v * 3 + 1] + k[2] * P[v * 3 + 2] + k[3]; w = k[4] * P[v * 3] + k[5] * P[v * 3 + 1] + k[6] * P[v * 3 + 2] + k[7]; } }
      made?.set(c, [u, w]);
      if (F) H[v] += shape(sampleField(F, u / F.stretch[0] / scale, w / F.stretch[1] / scale));
    }
  }
  if (!used.size) return { found: false, detail: 0 };
  const per = own ? metresPerUv(m, own) : 0;
  let detail = Infinity;
  for (const F of used) detail = Math.min(detail, ...[0, 1].map((k) => (own ? per : F.tile[k]) * F.stretch[k] * scale));
  for (let v = 0; v < m.nv; v++) if (count[v]) H[v] /= count[v];
  if (write && made) for (const [c, q] of made) m.setUV(c, q[0], q[1]);
  return { found: true, detail };
}
