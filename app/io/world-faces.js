/* SPDX-License-Identifier: Apache-2.0 */
/**
 * world-faces.js: the model's faces in world coordinates, for the file writers and everything else that needs them (moved out of
 * ply.js unchanged, PERF.51: part of what is read at start needs this and none of the file formats). DOM-free.
 */
import { paintHex, faceNormal as fN, faceTris as fT } from '../model.js';
import { det3 as det } from '../vec.js';
import { linearToSrgb as linToSrgb } from '../mesh/paint.js';

/**
 * Every face of the model in world coordinates, as corner lists [{pos [3], nor [3], col [r, g, b] 0–255 sRGB | null (no
 * paint, no colour layer), uv | null}]: a mesh's own n-gons, push/pull faces as their outline (or triangles when they have
 * holes). { triangles: true } hands out triangles only (STL). `each(corners, path)`: path = the instance ids from the model down to the
 * group or component the face is in ([] = loose in the model; 0.16 MW.1087).
 */
export function worldFaces(model, each, { triangles = false, from = 0, to = Infinity, normals = true } = {}) {
  model.walk((d, wm, path, pc) => {
    const mirror = det(wm) < 0;
    const P = (p) => [wm[0] * p[0] + wm[4] * p[1] + wm[8] * p[2] + wm[12], wm[1] * p[0] + wm[5] * p[1] + wm[9] * p[2] + wm[13], wm[2] * p[0] + wm[6] * p[1] + wm[10] * p[2] + wm[14]];
    const D = (n) => { const x = wm[0] * n[0] + wm[4] * n[1] + wm[8] * n[2]; const y = wm[1] * n[0] + wm[5] * n[1] + wm[9] * n[2]; const z = wm[2] * n[0] + wm[6] * n[1] + wm[10] * n[2]; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    const rgb = (paint) => { if (!paint) return null; const h = paintHex(paint); return [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)); };
    if (d.mesh) {
      const M = d.mesh;
      const NC = normals ? M.cornerNormals() : null;
      const UV = M.attrArray('uv');
      const COL = M.attrArray('color');
      const corner = (h, base) => {
        const v = M.hV[h];
        const col = COL ? [0, 1, 2].map((k) => Math.round(linToSrgb(Math.min(1, Math.max(0, COL[h * 4 + k]))) * 255)) : base;
        return { pos: P([M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]]), nor: NC ? D([NC[h * 3], NC[h * 3 + 1], NC[h * 3 + 2]]) : null, col, uv: UV ? [UV[h * 2], UV[h * 2 + 1]] : null };
      };
      if (triangles) {
        const { tri, face } = M.triangulate({ hidden: false });
        for (let k = 0; k < tri.length; k += 3) {
          const base = rgb(M.facePaint(face[k / 3]) || pc || null);
          const seq = mirror ? [tri[k], tri[k + 2], tri[k + 1]] : [tri[k], tri[k + 1], tri[k + 2]];
          each(seq.map((h) => corner(h, base)), path);
        }
      } else {
        const cs = [];
        for (let f = from, end = Math.min(to, M.nf); f < end; f++) {   // from/to: a large mesh in slices (MW.1815)
          if (M.fFl[f] & 1) continue;
          cs.length = 0;
          M.faceCorners(f, cs);
          if (cs.length < 3) continue;
          const base = rgb(M.facePaint(f) || pc || null);
          each((mirror ? cs.slice().reverse() : cs).map((h) => corner(h, base)), path);
        }
      }
    } else {
      for (const [, f] of d.faces) {
        const loops = f.loops.length === 1 && !triangles ? [f.loops[0]] : null;
        const base = rgb(f.color || pc || null);
        const n = faceNormalOf(d, f);
        if (!n) continue;
        const pieces = loops || trisOf(d, f);
        for (let loop of pieces) {
          if (mirror) loop = loop.slice().reverse();
          each(loop.map((v) => ({ pos: P(d.verts.get(v)), nor: D(n), col: base, uv: null })), path);
        }
      }
    }
  });
}
const faceNormalOf = (d, f) => { const n = fN(d, f); return Math.hypot(n[0], n[1], n[2]) > 0 ? n : null; };
const trisOf = (d, f) => fT(d, f);
