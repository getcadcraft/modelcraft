/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/decimate-guard.js — keeps a thinned surface from passing through or touching itself (MW.812). DOM-free.
 * decimateTris (modifiers.js, opts.guard) asks before every collapse: would the triangles that change meet a triangle they
 * did not meet before? What already crossed in the mesh as it came in is not held against it. Closer than a millionth of
 * the mesh's size counts as touching.
 *
 *   const g = wallGuard(P, nt, corners, alive)   P = positions (moved in place by the caller), corners(t) → its 3 vertex ids now
 *   g.blocks(before, after, a, b, p) → true when the collapse of b into a at place p must not happen; before: ids of the
 *                                              triangles round the edge, after: the vertex ids of the ones that stay
 *   g.moved(ids, a, live)                      after a collapse: a has moved, the boxes of its triangles again
 */
import { BoxTree } from '../bvh.js';

// scratch, so that a run of millions of tests makes nothing to collect
const PA = new Float64Array(9), PB = new Float64Array(9);

/** Is there room, more than eps, between the two pieces along (x, y, z)? A: na corners in PA, B: nb corners in PB. */
function apart(x, y, z, na, nb, eps) {
  const l2 = x * x + y * y + z * z;
  if (!(l2 > 0)) return false;
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (let i = 0; i < na * 3; i += 3) { const d = PA[i] * x + PA[i + 1] * y + PA[i + 2] * z; if (d < a0) a0 = d; if (d > a1) a1 = d; }
  for (let i = 0; i < nb * 3; i += 3) { const d = PB[i] * x + PB[i + 1] * y + PB[i + 2] * z; if (d < b0) b0 = d; if (d > b1) b1 = d; }
  const gap = b0 - a1 > a0 - b1 ? b0 - a1 : a0 - b1;
  return gap > 0 && gap * gap > eps * eps * l2;
}

/** Do two convex pieces (PA, PB: a triangle, or a segment as its two ends) come within eps of each other? Separating axes. */
function overlap(na, nb, eps) {
  const ea = na === 3 ? 3 : 1, eb = nb === 3 ? 3 : 1;
  // the triangles' own planes first: most pairs part there
  for (let side = 0; side < 2; side++) {
    const T = side ? PB : PA;
    if ((side ? nb : na) !== 3) continue;
    const ux = T[3] - T[0], uy = T[4] - T[1], uz = T[5] - T[2], vx = T[6] - T[0], vy = T[7] - T[1], vz = T[8] - T[2];
    if (apart(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, na, nb, eps)) return false;
  }
  for (let i = 0; i < ea; i++) {
    const i1 = ((i + 1) % na) * 3, ax = PA[i1] - PA[i * 3], ay = PA[i1 + 1] - PA[i * 3 + 1], az = PA[i1 + 2] - PA[i * 3 + 2];
    for (let j = 0; j < eb; j++) {
      const j1 = ((j + 1) % nb) * 3, bx = PB[j1] - PB[j * 3], by = PB[j1 + 1] - PB[j * 3 + 1], bz = PB[j1 + 2] - PB[j * 3 + 2];
      if (apart(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx, na, nb, eps)) return false;
    }
  }
  // and, for pieces lying in one plane, the directions square to each side within it
  for (let side = 0; side < 2; side++) {
    const T = side ? PB : PA;
    if ((side ? nb : na) !== 3) continue;
    const ux = T[3] - T[0], uy = T[4] - T[1], uz = T[5] - T[2], vx = T[6] - T[0], vy = T[7] - T[1], vz = T[8] - T[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (let w = 0; w < 2; w++) {
      const S = w ? PB : PA, n = w ? nb : na, m = w ? eb : ea;
      for (let i = 0; i < m; i++) {
        const i1 = ((i + 1) % n) * 3, ex = S[i1] - S[i * 3], ey = S[i1 + 1] - S[i * 3 + 1], ez = S[i1 + 2] - S[i * 3 + 2];
        if (apart(ny * ez - nz * ey, nz * ex - nx * ez, nx * ey - ny * ex, na, nb, eps)) return false;
      }
    }
  }
  return true;
}

const put = (out, i, P, v) => { out[i * 3] = P[v * 3]; out[i * 3 + 1] = P[v * 3 + 1]; out[i * 3 + 2] = P[v * 3 + 2]; };

/**
 * Do two triangles meet anywhere but at what they share? ia / ib: their vertex ids, A / B: flat positions, at these offsets
 * (in vertex ids into the arrays).
 */
export function conflict(ia, A, a0, a1, a2, ib, B, b0, b1, b2, eps) {
  let n = 0, i0 = -1, j0 = -1, i1 = -1, j1 = -1;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (ia[i] === ib[j]) { if (n === 0) { i0 = i; j0 = j; } else { i1 = i; j1 = j; } n++; }
  const va = [a0, a1, a2], vb = [b0, b1, b2];
  if (n === 0) {
    for (let k = 0; k < 3; k++) { put(PA, k, A, va[k]); put(PB, k, B, vb[k]); }
    return overlap(3, 3, eps);
  }
  if (n === 1) {   // one corner in common: the side across from it must stay clear of the other triangle
    put(PA, 0, A, va[(i0 + 1) % 3]); put(PA, 1, A, va[(i0 + 2) % 3]);
    for (let k = 0; k < 3; k++) put(PB, k, B, vb[k]);
    if (overlap(2, 3, eps)) return true;
    put(PA, 0, B, vb[(j0 + 1) % 3]); put(PA, 1, B, vb[(j0 + 2) % 3]);
    for (let k = 0; k < 3; k++) put(PB, k, A, va[k]);
    return overlap(2, 3, eps);
  }
  if (n === 2) {   // a side in common: they meet only when folded flat onto each other
    put(PA, 0, A, va[i0]); put(PA, 1, A, va[i1]); put(PA, 2, A, va[3 - i0 - i1]); put(PB, 0, B, vb[3 - j0 - j1]);
    const sx = PA[0], sy = PA[1], sz = PA[2], ex = PA[3] - sx, ey = PA[4] - sy, ez = PA[5] - sz;
    const ux = PA[6] - sx, uy = PA[7] - sy, uz = PA[8] - sz, wx = PB[0] - sx, wy = PB[1] - sy, wz = PB[2] - sz;
    const px = ey * uz - ez * uy, py = ez * ux - ex * uz, pz = ex * uy - ey * ux;
    const qx = ey * wz - ez * wy, qy = ez * wx - ex * wz, qz = ex * wy - ey * wx;
    const l = Math.hypot(px, py, pz);
    return l > 0 && Math.abs(wx * px + wy * py + wz * pz) <= eps * l && px * qx + py * qy + pz * qz > 0;
  }
  return true;
}

export function wallGuard(P, nt, corners, alive) {
  const boxes = new Float64Array(6), leaf = new Int32Array(nt), slot = new Int32Array(nt);
  let tree = null, up = null, built = 0, ids = null;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
  const eps = 1e-6 * (Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1);
  const boxOf = (S, v0, v1, v2, out, o) => {
    for (let k = 0; k < 3; k++) {
      const a = S[v0 * 3 + k], b = S[v1 * 3 + k], c = S[v2 * 3 + k];
      out[o + k] = a < b ? (a < c ? a : c) : b < c ? b : c;
      out[o + 3 + k] = a > b ? (a > c ? a : c) : b > c ? b : c;
    }
  };
  // a tree over the live triangles; boxes only grow as triangles move, so it is built anew once half are gone
  const build = () => {
    ids = [];
    for (let t = 0; t < nt; t++) if (alive[t]) ids.push(t);
    const own = new Float64Array(ids.length * 6);
    slot.fill(-1);
    ids.forEach((t, i) => { const v = corners(t); boxOf(P, v[0], v[1], v[2], own, i * 6); slot[t] = i; });
    tree = new BoxTree(own);
    up = new Int32Array(tree.count).fill(-1);
    for (let n = 0; n < tree.count; n++) {
      const a = tree.kid[n * 2], c = tree.kid[n * 2 + 1];
      if (a >= 0) { up[a] = n; up[c] = n; } else for (let k = -1 - a; k < -1 - a + c; k++) leaf[ids[tree.idx[k]]] = n;
    }
    built = ids.length;
  };
  build();
  // the places after a collapse: a copy of the positions with the two ends set to the new place
  const Q = P.slice();
  const meeting = (vs, S, box, skip, found) => tree.walk(
    (a, b) => a[0] <= box[3] + eps && b[0] >= box[0] - eps && a[1] <= box[4] + eps && b[1] >= box[1] - eps && a[2] <= box[5] + eps && b[2] >= box[2] - eps,
    (i) => {
      const u = ids[i];
      if (!alive[u] || skip.has(u)) return false;
      const w = corners(u);
      // a triangle outside the ring has neither end of the edge, so its places are the same before and after
      return conflict(vs, S, vs[0], vs[1], vs[2], w, P, w[0], w[1], w[2], eps) && found(u) === true;
    });
  return {
    blocks(before, after, a, b, p) {
      for (const v of [a, b]) { Q[v * 3] = p[0]; Q[v * 3 + 1] = p[1]; Q[v * 3 + 2] = p[2]; }
      const ring = new Set(before);
      let old = null, hit = false;   // `old` is worked out only when something is met
      const was = (u) => {
        if (!old) {
          old = new Set();
          const box = new Float64Array(6);
          for (const t of ring) { const v = corners(t); boxOf(P, v[0], v[1], v[2], box, 0); meeting(v, P, box, ring, (w) => { old.add(w); return false; }); }
        }
        return old.has(u);
      };
      for (let i = 0; i < after.length && !hit; i++) {
        const v = after[i];
        boxOf(Q, v[0], v[1], v[2], boxes, 0);
        hit = meeting(v, Q, boxes, ring, (u) => !was(u)) === true;
        for (let j = i + 1; j < after.length && !hit; j++) { const w = after[j]; hit = conflict(v, Q, v[0], v[1], v[2], w, Q, w[0], w[1], w[2], eps); }
      }
      for (const v of [a, b]) { Q[v * 3] = P[v * 3]; Q[v * 3 + 1] = P[v * 3 + 1]; Q[v * 3 + 2] = P[v * 3 + 2]; }
      return hit;
    },
    moved(list, a, live) {
      Q[a * 3] = P[a * 3]; Q[a * 3 + 1] = P[a * 3 + 1]; Q[a * 3 + 2] = P[a * 3 + 2];
      if (live < built / 2) { build(); return; }
      for (const t of list) {
        const i = slot[t];
        if (i < 0) continue;
        const v = corners(t);
        boxOf(P, v[0], v[1], v[2], tree.boxes, i * 6);
        for (let n = leaf[t]; n >= 0; n = up[n]) for (let k = 0; k < 3; k++) {
          if (tree.boxes[i * 6 + k] < tree.nb[n * 6 + k]) tree.nb[n * 6 + k] = tree.boxes[i * 6 + k];
          if (tree.boxes[i * 6 + 3 + k] > tree.nb[n * 6 + 3 + k]) tree.nb[n * 6 + 3 + k] = tree.boxes[i * 6 + 3 + k];
        }
      }
    },
  };
}
