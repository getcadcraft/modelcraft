/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/bake-maps.js — bake maps (0.14 MW.596 lane 2), DOM-free: the detail of a heavy mesh carried onto a simple one with UVs.
 * For each texel of the simple mesh's UV layer ('uv', or the second set 'uv.1') a ray is cast along the interpolated normal
 * both ways to the detailed mesh (a BoxTree over its triangles, bvh.js); the nearest hit gives
 *   normal  the hit's smooth normal in the simple mesh's tangent space (OpenGL / glTF: +Y up in the picture), RGB = n × ½ + ½
 *   ao      ambient occlusion at the hit: `rays` cosine-weighted rays over the hemisphere, the share blocked within `aoDist`
 *   color   the hit face's paint, or its 'color' layer (corners, linear), interpolated
 * Texels no triangle covers are filled outward `margin` pixels (dilation) so filtering and mip-maps show no seam lines; a texel
 * with no hit is a flat normal, white occlusion and the simple mesh's own paint.
 *
 *   bakeMaps(low, high, opts) → Promise<{size, normal?, ao?, color? (Uint8ClampedArray RGBA, rows top first), covered, hits,
 *     texels, cancelled}>
 *   opts: size 64…4096 (BAKE.size) · maps {normal, ao, color} (all true) · rays (AO, 1…256, 16) · margin (px, 0…64, 8) ·
 *     reach (each way, share of the detailed mesh's diagonal, 0.1) · aoDist (share of the diagonal, 0.1) · layer ('uv') ·
 *     progress(frac) · signal {cancelled} · pause() → Promise (called now and then so a page stays alive)
 *   bakeError(low, high, opts) → null | 'no-uv' | 'no-faces' | 'same'    why a bake can't start
 * Numbers: doubles throughout; only the pictures are 8-bit.
 */
import { BoxTree } from '../bvh.js';
import { paintHex } from '../model.js';
import { linearToSrgb } from './paint.js';

export const BAKE = { size: [64, 4096], rays: [1, 256], margin: [0, 64], def: { size: 1024, rays: 16, margin: 8, reach: 0.1, aoDist: 0.1 } };
const clampInt = (x, [lo, hi], d) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : d);
const hex2 = (h) => { const n = parseInt(String(h).slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const DEFAULT_COLOR = '#c8c4bc';

export function bakeError(low, high, o = {}) {
  if (!low || !high || low === high) return 'same';
  if (!low.hasAttr(o.layer || 'uv')) return 'no-uv';
  if (low.triangulate().n < 1 || high.triangulate().n < 1) return 'no-faces';
  return null;
}

export async function bakeMaps(low, high, opts = {}) {
  const size = clampInt(opts.size, BAKE.size, BAKE.def.size), rays = clampInt(opts.rays, BAKE.rays, BAKE.def.rays), margin = clampInt(opts.margin, BAKE.margin, BAKE.def.margin);
  const want = { normal: true, ao: true, color: true, ...(opts.maps || {}) };
  const layer = opts.layer || 'uv', sig = opts.signal || { cancelled: false }, pause = opts.pause || (() => Promise.resolve());
  const err = bakeError(low, high, { layer });
  if (err) throw new Error('bake:' + err);

  // ---- the detailed mesh: triangles, smooth normals, colors, a tree
  const HT = high.triangulate(), HN = high.cornerNormals(), HP = high.P, HV = high.hV, nT = HT.n;
  const HC = high.attrArray('color');
  const tp = new Float64Array(nT * 9), tn = new Float64Array(nT * 9), tc = new Float64Array(nT * 9);   // positions, normals, colors (sRGB 0-255)
  const boxes = new Float64Array(nT * 6);
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const paintRGB = new Map();
  for (let i = 0; i < nT; i++) {
    const f = HT.face[i], pnt = high.facePaint(f);
    let rgb = paintRGB.get(pnt ?? '');
    if (!rgb) { rgb = hex2(pnt ? paintHex(pnt) || DEFAULT_COLOR : DEFAULT_COLOR); paintRGB.set(pnt ?? '', rgb); }
    for (let q = 0; q < 3; q++) {
      const h = HT.tri[i * 3 + q], v = HV[h] * 3, o = i * 9 + q * 3;
      for (let k = 0; k < 3; k++) { tp[o + k] = HP[v + k]; tn[o + k] = HN[h * 3 + k]; if (HP[v + k] < lo[k]) lo[k] = HP[v + k]; if (HP[v + k] > hi[k]) hi[k] = HP[v + k]; }
      if (HC && (HC[h * 4] || HC[h * 4 + 1] || HC[h * 4 + 2] || HC[h * 4 + 3])) for (let k = 0; k < 3; k++) tc[o + k] = linearToSrgb(Math.min(1, Math.max(0, HC[h * 4 + k]))) * 255;
      else for (let k = 0; k < 3; k++) tc[o + k] = rgb[k];
    }
    for (let k = 0; k < 3; k++) {
      boxes[i * 6 + k] = Math.min(tp[i * 9 + k], tp[i * 9 + 3 + k], tp[i * 9 + 6 + k]);
      boxes[i * 6 + 3 + k] = Math.max(tp[i * 9 + k], tp[i * 9 + 3 + k], tp[i * 9 + 6 + k]);
    }
  }
  const diag = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
  const tree = new BoxTree(boxes);
  const reach = Math.max(0, Number.isFinite(opts.reach) ? opts.reach : BAKE.def.reach) * diag;
  const aoDist = Math.max(1e-9, (Number.isFinite(opts.aoDist) ? opts.aoDist : BAKE.def.aoDist) * diag), eps = diag * 1e-6;

  /** Möller–Trumbore against triangle i → t (and the barycentrics in hitB), or -1. */
  const hitB = [0, 0];
  const tri = (i, o, d, tmax) => {
    const a = i * 9, e1x = tp[a + 3] - tp[a], e1y = tp[a + 4] - tp[a + 1], e1z = tp[a + 5] - tp[a + 2], e2x = tp[a + 6] - tp[a], e2y = tp[a + 7] - tp[a + 1], e2z = tp[a + 8] - tp[a + 2];
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-300) return -1;
    const iv = 1 / det, tx = o[0] - tp[a], ty = o[1] - tp[a + 1], tz = o[2] - tp[a + 2], u = (tx * px + ty * py + tz * pz) * iv;
    if (u < -1e-9 || u > 1 + 1e-9) return -1;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * iv;
    if (v < -1e-9 || u + v > 1 + 1e-9) return -1;
    const t = (e2x * qx + e2y * qy + e2z * qz) * iv;
    if (t < 0 || t > tmax) return -1;
    hitB[0] = u; hitB[1] = v;
    return t;
  };
  const best = { i: -1, t: 0, u: 0, v: 0 };
  /** The nearest hit along o + t·d, 0 ≤ t ≤ tmax → best (i = -1 when none). */
  const nearest = (o, d, tmax) => {
    best.i = -1;
    const lim = { t: tmax };
    tree.ray(o, d, (i) => { const t = tri(i, o, d, lim.t); if (t >= 0) { lim.t = t; best.i = i; best.t = t; best.u = hitB[0]; best.v = hitB[1]; } return false; }, lim);
    return best.i >= 0;
  };
  const blocked = (o, d, tmax) => {
    let any = false;
    tree.ray(o, d, (i) => { if (tri(i, o, d, tmax) > eps) { any = true; return true; } return false; }, tmax);
    return any;
  };

  // ---- the simple mesh: triangles in UV space
  const LT = low.triangulate(), LN = low.cornerNormals(), LP = low.P, LV = low.hV, UV = low.attrArray(layer);
  const lowPaint = hex2(DEFAULT_COLOR);
  const N = size * size;
  const covered = new Uint8Array(N), hasN = want.normal, hasA = want.ao, hasC = want.color;
  const out = {};
  const mk = (fill) => { const a = new Uint8ClampedArray(N * 4); for (let i = 0; i < N; i++) { a[i * 4] = fill[0]; a[i * 4 + 1] = fill[1]; a[i * 4 + 2] = fill[2]; a[i * 4 + 3] = 255; } return a; };
  if (hasN) out.normal = mk([128, 128, 255]);
  if (hasA) out.ao = mk([255, 255, 255]);
  if (hasC) out.color = mk(lowPaint);
  const hitDone = new Uint8Array(N);
  let hits = 0, texels = 0, done = 0, tick = 0;
  const totalTris = LT.n;
  const o = [0, 0, 0], dir = [0, 0, 0], nrm = [0, 0, 0], T = [0, 0, 0], B = [0, 0, 0], hn = [0, 0, 0];
  for (let ti = 0; ti < totalTris; ti++) {
    if (sig.cancelled) return { size, ...out, covered, hits, texels, cancelled: true };
    const c = [LT.tri[ti * 3], LT.tri[ti * 3 + 1], LT.tri[ti * 3 + 2]];
    const uv = c.map((h) => [UV[h * 2], UV[h * 2 + 1]]), pp = c.map((h) => [LP[LV[h] * 3], LP[LV[h] * 3 + 1], LP[LV[h] * 3 + 2]]);
    const lp = LT.face[ti] >= 0 ? low.facePaint(LT.face[ti]) : null;
    const lrgb = lp ? hex2(paintHex(lp) || DEFAULT_COLOR) : lowPaint;
    const area = (uv[1][0] - uv[0][0]) * (uv[2][1] - uv[0][1]) - (uv[2][0] - uv[0][0]) * (uv[1][1] - uv[0][1]);
    if (!(Math.abs(area) > 1e-14) || !uv.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))) continue;
    // dP/du, dP/dv of this triangle
    const e1 = [0, 1, 2].map((k) => pp[1][k] - pp[0][k]), e2 = [0, 1, 2].map((k) => pp[2][k] - pp[0][k]);
    const du1 = uv[1][0] - uv[0][0], dv1 = uv[1][1] - uv[0][1], du2 = uv[2][0] - uv[0][0], dv2 = uv[2][1] - uv[0][1], r = 1 / (du1 * dv2 - du2 * dv1);
    const dPu = [0, 1, 2].map((k) => (e1[k] * dv2 - e2[k] * dv1) * r), dPv = [0, 1, 2].map((k) => (e2[k] * du1 - e1[k] * du2) * r);
    const minx = Math.max(0, Math.floor(Math.min(uv[0][0], uv[1][0], uv[2][0]) * size - 1)), maxx = Math.min(size - 1, Math.ceil(Math.max(uv[0][0], uv[1][0], uv[2][0]) * size + 1));
    const miny = Math.max(0, Math.floor(Math.min(uv[0][1], uv[1][1], uv[2][1]) * size - 1)), maxy = Math.min(size - 1, Math.ceil(Math.max(uv[0][1], uv[1][1], uv[2][1]) * size + 1));
    for (let py = miny; py <= maxy; py++) for (let px = minx; px <= maxx; px++) {
      const u = (px + 0.5) / size, v = (py + 0.5) / size;
      const w1 = ((u - uv[0][0]) * dv2 - (v - uv[0][1]) * du2) * (1 / (du1 * dv2 - du2 * dv1)), w2 = ((v - uv[0][1]) * du1 - (u - uv[0][0]) * dv1) * (1 / (du1 * dv2 - du2 * dv1)), w0 = 1 - w1 - w2;
      if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
      const row = size - 1 - py, idx = row * size + px;
      if (!covered[idx]) texels++;
      covered[idx] = 1;
      for (let k = 0; k < 3; k++) { o[k] = pp[0][k] * w0 + pp[1][k] * w1 + pp[2][k] * w2; nrm[k] = LN[c[0] * 3 + k] * w0 + LN[c[1] * 3 + k] * w1 + LN[c[2] * 3 + k] * w2; }
      let nl = Math.hypot(nrm[0], nrm[1], nrm[2]) || 1; nrm[0] /= nl; nrm[1] /= nl; nrm[2] /= nl;
      if (hasC) { const q = idx * 4; out.color[q] = lrgb[0]; out.color[q + 1] = lrgb[1]; out.color[q + 2] = lrgb[2]; }
      // the nearest hit either way along the normal
      let found = false, ht = 0, hb;
      const org = [o[0], o[1], o[2]];
      for (const s of [1, -1]) {
        dir[0] = nrm[0] * s; dir[1] = nrm[1] * s; dir[2] = nrm[2] * s;
        if (nearest(org, dir, reach) && (!found || best.t < ht)) { found = true; ht = best.t; hb = { i: best.i, u: best.u, v: best.v }; }
      }
      if (!found) continue;
      if (!hitDone[idx]) { hitDone[idx] = 1; hits++; }
      const i = hb.i, a = i * 9, w = 1 - hb.u - hb.v;
      for (let k = 0; k < 3; k++) hn[k] = tn[a + k] * w + tn[a + 3 + k] * hb.u + tn[a + 6 + k] * hb.v;
      nl = Math.hypot(hn[0], hn[1], hn[2]) || 1; hn[0] /= nl; hn[1] /= nl; hn[2] /= nl;
      const q = idx * 4;
      if (hasN) {
        // tangent frame: T from dP/du made square to the normal, B = N × T turned to follow dP/dv
        const dd = dPu[0] * nrm[0] + dPu[1] * nrm[1] + dPu[2] * nrm[2];
        for (let k = 0; k < 3; k++) T[k] = dPu[k] - nrm[k] * dd;
        let tl = Math.hypot(T[0], T[1], T[2]);
        if (!(tl > 1e-30)) { const ax = Math.abs(nrm[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; T[0] = nrm[1] * ax[2] - nrm[2] * ax[1]; T[1] = nrm[2] * ax[0] - nrm[0] * ax[2]; T[2] = nrm[0] * ax[1] - nrm[1] * ax[0]; tl = Math.hypot(T[0], T[1], T[2]); }
        T[0] /= tl; T[1] /= tl; T[2] /= tl;
        B[0] = nrm[1] * T[2] - nrm[2] * T[1]; B[1] = nrm[2] * T[0] - nrm[0] * T[2]; B[2] = nrm[0] * T[1] - nrm[1] * T[0];
        if (B[0] * dPv[0] + B[1] * dPv[1] + B[2] * dPv[2] < 0) { B[0] = -B[0]; B[1] = -B[1]; B[2] = -B[2]; }
        const nx = hn[0] * T[0] + hn[1] * T[1] + hn[2] * T[2], ny = hn[0] * B[0] + hn[1] * B[1] + hn[2] * B[2], nz = hn[0] * nrm[0] + hn[1] * nrm[1] + hn[2] * nrm[2];
        out.normal[q] = (nx * 0.5 + 0.5) * 255; out.normal[q + 1] = (ny * 0.5 + 0.5) * 255; out.normal[q + 2] = (Math.max(nz, 0) * 0.5 + 0.5) * 255;
      }
      if (hasC) { for (let k = 0; k < 3; k++) out.color[q + k] = tc[a + k] * w + tc[a + 3 + k] * hb.u + tc[a + 6 + k] * hb.v; }
      if (hasA) {
        const hp = [0, 0, 0];
        for (let k = 0; k < 3; k++) hp[k] = (tp[a + k] * w + tp[a + 3 + k] * hb.u + tp[a + 6 + k] * hb.v) + hn[k] * diag * 1e-5;
        // a frame round the normal, turned a little differently at each texel so the sampling shows as noise, not bands
        const ax = Math.abs(hn[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        let s0 = [hn[1] * ax[2] - hn[2] * ax[1], hn[2] * ax[0] - hn[0] * ax[2], hn[0] * ax[1] - hn[1] * ax[0]];
        const sl = Math.hypot(...s0); s0 = s0.map((x) => x / sl);
        const s1 = [hn[1] * s0[2] - hn[2] * s0[1], hn[2] * s0[0] - hn[0] * s0[2], hn[0] * s0[1] - hn[1] * s0[0]];
        const rot = ((px * 0.06711056 + py * 0.00583715) % 1 + 1) % 1 * 6.283185307179586 + (Math.sqrt(px * px + py * py) % 1);
        let open = 0;
        for (let s = 0; s < rays; s++) {
          const rr = Math.sqrt((s + 0.5) / rays), ang = s * 2.399963229728653 + rot;   // cosine-weighted, golden-angle spiral
          const lx = rr * Math.cos(ang), ly = rr * Math.sin(ang), lz = Math.sqrt(Math.max(0, 1 - rr * rr));
          dir[0] = s0[0] * lx + s1[0] * ly + hn[0] * lz; dir[1] = s0[1] * lx + s1[1] * ly + hn[1] * lz; dir[2] = s0[2] * lx + s1[2] * ly + hn[2] * lz;
          if (!blocked(hp, dir, aoDist)) open++;
        }
        const g = (open / rays) * 255;
        out.ao[q] = out.ao[q + 1] = out.ao[q + 2] = g;
      }
    }
    if (++tick % 64 === 0) { opts.progress?.(ti / totalTris * 0.9); await pause(); }
    done++;
  }
  void done;
  // ---- margin: grow the covered texels outward, a pixel at a time
  const pics = Object.values(out);
  let cov = covered;
  for (let m = 0; m < margin; m++) {
    const next = cov.slice();
    let grew = false;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (cov[i]) continue;
      let from = -1;
      for (let dy = -1; dy <= 1 && from < 0; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if ((dx || dy) && xx >= 0 && yy >= 0 && xx < size && yy < size && cov[yy * size + xx]) { from = yy * size + xx; break; }
      }
      if (from >= 0) { for (const p of pics) { p[i * 4] = p[from * 4]; p[i * 4 + 1] = p[from * 4 + 1]; p[i * 4 + 2] = p[from * 4 + 2]; } next[i] = 1; grew = true; }
    }
    cov = next;
    if (!grew) break;
    if (m % 2 === 1) { opts.progress?.(0.9 + 0.1 * (m / margin)); await pause(); if (sig.cancelled) return { size, ...out, covered, hits, texels, cancelled: true }; }
  }
  opts.progress?.(1);
  return { size, ...out, covered, filled: cov, hits, texels, cancelled: false };
}
