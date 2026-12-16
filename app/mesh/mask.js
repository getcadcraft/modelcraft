/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/mask.js — which points are inside a closed shape (MW.843: a Relief on part of the surface), DOM-free and our own.
 * A point is inside when a ray from it crosses the surface an odd number of times; three fixed skew directions are asked
 * and the majority counts (the third only when the first two differ), so a ray through an edge or a corner does not
 * decide. No random numbers, 64-bit throughout.
 *
 *   maskSolid({pos, tri, parts}) → {parts, open}   parts: where each mesh of the mask ends in `tri` (in triangles; left out:
 *                                                  one mesh). Each mesh that is closed becomes a part; `open` counts the rest.
 *   inside(part, p) → bool                         a point on the surface counts as inside
 *   maskWeights(solid, mesh, {side, fade, nearest}) → Float64Array, 0…1 per vertex
 *        side 'inside' | 'outside'; inside any part is inside. With fade > 0 (a length) the weight rises smoothly from 0 at
 *        the surface to 1 at that distance from it, on the side that gets the pattern. `nearest` is modifiers.js nearestOnTris.
 */
import { BoxTree } from '../bvh.js';

const DIRS = [[0.7548776662466927, 0.5698402909980532, 0.3247179572447461], [-0.4371160124702, 0.8192728340781, -0.3709944103295],
  [0.2237012419838, -0.4691735113902, -0.8543017661117]];

/** Every edge (corners at the same place are one) is used an even number of times. */
function closed(pos, tri) {
  const ids = new Map(), at = new Map(), edges = new Map();
  const id = (v) => {
    let k = at.get(v);
    if (k === undefined) {
      const key = pos[v * 3] + ',' + pos[v * 3 + 1] + ',' + pos[v * 3 + 2];
      k = ids.get(key);
      if (k === undefined) ids.set(key, k = ids.size);
      at.set(v, k);
    }
    return k;
  };
  for (let t = 0; t < tri.length; t += 3) {
    const c = [id(tri[t]), id(tri[t + 1]), id(tri[t + 2])];
    for (let e = 0; e < 3; e++) {
      const a = c[e], b = c[(e + 1) % 3];
      if (a === b) continue;
      const key = a < b ? a + ':' + b : b + ':' + a;
      edges.set(key, (edges.get(key) || 0) ^ 1);
    }
  }
  if (!edges.size) return false;
  for (const odd of edges.values()) if (odd) return false;
  return true;
}

function solidPart(pos, tri) {
  const n = tri.length / 3, T = new Float64Array(n * 9), flat = new Float64Array(n), boxes = new Float64Array(n * 6);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tri.length; i++) for (let k = 0; k < 3; k++) { const x = pos[tri[i] * 3 + k]; if (x < min[k]) min[k] = x; if (x > max[k]) max[k] = x; }
  const eps = 1e-9 * Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  for (let t = 0; t < n; t++) {
    const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3;
    for (let k = 0; k < 3; k++) {
      T[t * 9 + k] = pos[a + k]; T[t * 9 + 3 + k] = pos[b + k] - pos[a + k]; T[t * 9 + 6 + k] = pos[c + k] - pos[a + k];
      boxes[t * 6 + k] = Math.min(pos[a + k], pos[b + k], pos[c + k]) - eps;
      boxes[t * 6 + 3 + k] = Math.max(pos[a + k], pos[b + k], pos[c + k]) + eps;
    }
    const o = t * 9;
    flat[t] = 1e-12 * Math.hypot(T[o + 4] * T[o + 8] - T[o + 5] * T[o + 7], T[o + 5] * T[o + 6] - T[o + 3] * T[o + 8], T[o + 3] * T[o + 7] - T[o + 4] * T[o + 6]);
  }
  return { pos, tri, T, flat, eps, min, max, tree: new BoxTree(boxes), near: null };
}

export function maskSolid({ pos, tri, parts = [tri.length / 3] }) {
  const out = { parts: [], open: 0 };
  let from = 0;
  for (const to of parts) {
    if (to > from) {
      const mine = tri.subarray(from * 3, to * 3);
      if (closed(pos, mine)) out.parts.push(solidPart(pos, mine)); else out.open++;
    }
    from = to;
  }
  return out;
}

/** 1 odd, 0 even, 2 the point is on the surface. */
function crossings(S, p, d) {
  const { T, flat, eps } = S;
  let odd = 0, on = false;
  S.tree.ray(p, d, (t) => {
    const o = t * 9, ax = T[o + 3], ay = T[o + 4], az = T[o + 5], bx = T[o + 6], by = T[o + 7], bz = T[o + 8];
    const px = d[1] * bz - d[2] * by, py = d[2] * bx - d[0] * bz, pz = d[0] * by - d[1] * bx, det = ax * px + ay * py + az * pz;
    if (!(Math.abs(det) > flat[t])) return false;   // along the triangle, or no area
    const sx = p[0] - T[o], sy = p[1] - T[o + 1], sz = p[2] - T[o + 2], u = (sx * px + sy * py + sz * pz) / det;
    if (u < -1e-12 || u > 1 + 1e-12) return false;
    const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < -1e-12 || u + v > 1 + 1e-12) return false;
    const s = (bx * qx + by * qy + bz * qz) / det;
    if (Math.abs(s) <= eps) { on = true; return true; }
    if (s > 0) odd ^= 1;
    return false;
  });
  return on ? 2 : odd;
}

export function inside(S, p) {
  for (let k = 0; k < 3; k++) if (p[k] < S.min[k] - S.eps || p[k] > S.max[k] + S.eps) return false;
  const a = crossings(S, p, DIRS[0]);
  if (a === 2) return true;
  const b = crossings(S, p, DIRS[1]);
  if (b === 2) return true;
  if (a === b) return a === 1;
  return crossings(S, p, DIRS[2]) !== 0;
}

export function maskWeights(solid, mesh, { side = 'inside', fade = 0, nearest = null } = {}) {
  const P = mesh.P, W = new Float64Array(mesh.nv), out = side === 'outside', soft = fade > 0 && !!nearest;
  const rise = (d) => { const x = Math.min(1, d / fade); return x * x * (3 - 2 * x); };
  const distance = (S, p, limit) => (S.near || (S.near = nearest({ pos: S.pos, tri: S.tri }))).within(p, limit);
  for (let v = 0; v < mesh.nv; v++) {
    if (mesh.vertDead(v)) continue;
    const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    let w = 0;
    if (out) {
      if (solid.parts.some((S) => inside(S, p))) continue;
      w = 1;
      if (soft) { let d = fade; for (const S of solid.parts) d = distance(S, p, d); w = rise(d); }
    } else {
      for (const S of solid.parts) {
        if (!inside(S, p)) continue;
        w = soft ? Math.max(w, rise(distance(S, p, fade))) : 1;
        if (w >= 1) break;
      }
    }
    W[v] = w;
  }
  return W;
}
