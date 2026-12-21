/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/quad-remesh.js — Quad remesh (MW.1199 lane 2), DOM-free: a dense or triangle mesh made again as mostly four-sided faces
 * of even size whose rows follow the shape, on the old surface.
 *
 * Our own build from the published ideas of W. Jakob, M. Tarini, D. Panozzo, O. Sorkine-Hornung, "Instant Field-Aligned Meshes",
 * ACM Transactions on Graphics 34(6), 2015 (a field of positions that puts a grid of spacing s along the crosses of
 * mesh/quad-field.js, the grid read off as vertices, edges and faces). No program's code was read.
 *
 *   quadRemesh(mesh, { faces, sharp, edges, guides, seed }) → { mesh, faces, quads, tris, edge, runs, notes, ms } | { error }
 *   cleanQuadOpts(x, mesh) → options made safe | { error: 'count' | 'empty' | 'mesh' }
 */
import { Mesh, FL_SHARP } from '../mesh.js';
import { nearestOnTris } from './modifiers.js';
import { prepare, crossField, turnMatch, rng, shuffled } from './quad-field.js';

export const MIN_FACES = 20, MAX_FACES = 200000;

export function cleanQuadOpts(x, mesh) {
  if (!mesh || typeof mesh.info !== 'function') return { error: 'mesh' };
  let any = false;
  for (let f = 0; f < mesh.nf; f++) if (!mesh.faceDead(f)) { any = true; break; }
  if (!any) return { error: 'empty' };
  const n = Number(x?.faces);
  if (!Number.isFinite(n) || n < MIN_FACES || n > MAX_FACES) return { error: 'count' };
  const edges = [];
  for (const e of Array.isArray(x?.edges) ? x.edges : []) if (Array.isArray(e) && Number.isInteger(e[0]) && Number.isInteger(e[1]) && e[0] >= 0 && e[1] >= 0 && e[0] < mesh.nv && e[1] < mesh.nv) edges.push([e[0], e[1]]);
  const guides = [];
  for (const g of Array.isArray(x?.guides) ? x.guides : []) {
    const a = g?.a, b = g?.b;
    if (Array.isArray(a) && Array.isArray(b) && a.length === 3 && b.length === 3 && [...a, ...b].every(Number.isFinite)) guides.push({ a: [...a], b: [...b] });
  }
  return { faces: Math.round(n), sharp: x?.sharp !== false && x?.sharp !== 0, edges, guides, seed: Number.isInteger(x?.seed) ? x.seed : 1 };
}

// ---------------------------------------------------------------------------------------------------- the position field
/** For the work edge (i, j): the points of each one's grid nearest the point q both tangent planes share; out = [pix.., pjx..]. */
function pairMove(L, o, p, s, i, j, out) {
  const { pos, normal } = L;
  const nix = normal[i * 3], niy = normal[i * 3 + 1], niz = normal[i * 3 + 2], njx = normal[j * 3], njy = normal[j * 3 + 1], njz = normal[j * 3 + 2];
  const tj = out.tj;
  turnMatch(o[i * 3], o[i * 3 + 1], o[i * 3 + 2], o[j * 3], o[j * 3 + 1], o[j * 3 + 2], njx, njy, njz, tj);
  const mx = (pos[i * 3] + pos[j * 3]) / 2, my = (pos[i * 3 + 1] + pos[j * 3 + 1]) / 2, mz = (pos[i * 3 + 2] + pos[j * 3 + 2]) / 2;
  const ci = nix * (pos[i * 3] - mx) + niy * (pos[i * 3 + 1] - my) + niz * (pos[i * 3 + 2] - mz);
  const cj = njx * (pos[j * 3] - mx) + njy * (pos[j * 3 + 1] - my) + njz * (pos[j * 3 + 2] - mz);
  const dd = nix * njx + niy * njy + niz * njz, det = 1 - dd * dd;
  let qx, qy, qz;
  if (det < 1e-6) { qx = mx + ci * nix; qy = my + ci * niy; qz = mz + ci * niz; }
  else {
    const la = (ci - dd * cj) / det, mu = (cj - dd * ci) / det;
    qx = mx + la * nix + mu * njx; qy = my + la * niy + mu * njy; qz = mz + la * niz + mu * njz;
  }
  // i's grid
  const oix = o[i * 3], oiy = o[i * 3 + 1], oiz = o[i * 3 + 2];
  const ox2 = niy * oiz - niz * oiy, oy2 = niz * oix - nix * oiz, oz2 = nix * oiy - niy * oix;
  let xx = qx - p[i * 3], xy = qy - p[i * 3 + 1], xz = qz - p[i * 3 + 2];
  let a = Math.round((xx * oix + xy * oiy + xz * oiz) / s), b = Math.round((xx * ox2 + xy * oy2 + xz * oz2) / s);
  out[0] = p[i * 3] + s * (a * oix + b * ox2); out[1] = p[i * 3 + 1] + s * (a * oiy + b * oy2); out[2] = p[i * 3 + 2] + s * (a * oiz + b * oz2);
  // j's grid (turned)
  const ojx = tj[0], ojy = tj[1], ojz = tj[2];
  const px2 = njy * ojz - njz * ojy, py2 = njz * ojx - njx * ojz, pz2 = njx * ojy - njy * ojx;
  xx = qx - p[j * 3]; xy = qy - p[j * 3 + 1]; xz = qz - p[j * 3 + 2];
  a = Math.round((xx * ojx + xy * ojy + xz * ojz) / s); b = Math.round((xx * px2 + xy * py2 + xz * pz2) / s);
  out[3] = p[j * 3] + s * (a * ojx + b * px2); out[4] = p[j * 3 + 1] + s * (a * ojy + b * py2); out[5] = p[j * 3 + 2] + s * (a * ojz + b * pz2);
}
/** The point of j's grid (turned to match i's) nearest to p_i: out[3..5]. */
function moveNear(L, o, p, s, i, j, out) {
  const { normal } = L, tj = out.tj;
  const njx = normal[j * 3], njy = normal[j * 3 + 1], njz = normal[j * 3 + 2];
  turnMatch(o[i * 3], o[i * 3 + 1], o[i * 3 + 2], o[j * 3], o[j * 3 + 1], o[j * 3 + 2], njx, njy, njz, tj);
  const ojx = tj[0], ojy = tj[1], ojz = tj[2];
  const px2 = njy * ojz - njz * ojy, py2 = njz * ojx - njx * ojz, pz2 = njx * ojy - njy * ojx;
  const xx = p[i * 3] - p[j * 3], xy = p[i * 3 + 1] - p[j * 3 + 1], xz = p[i * 3 + 2] - p[j * 3 + 2];
  const a = Math.round((xx * ojx + xy * ojy + xz * ojz) / s), b = Math.round((xx * px2 + xy * py2 + xz * pz2) / s);
  out[3] = p[j * 3] + s * (a * ojx + b * px2); out[4] = p[j * 3 + 1] + s * (a * ojy + b * py2); out[5] = p[j * 3 + 2] + s * (a * ojz + b * pz2);
}
/** Put p_i in i's tangent plane, then move it by whole grid steps to the grid point nearest v_i; fixed: the grid line runs through v_i. */
function settle(L, o, p, s, i, fixed) {
  const { pos, normal } = L;
  const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
  const ox = o[i * 3], oy = o[i * 3 + 1], oz = o[i * 3 + 2];
  if (fixed) {
    // a grid line runs along the fixed direction through the pinned child's own place (on a coarse level that is not the node's)
    const f = L.fixPos, fx = f[i * 3], fy = f[i * 3 + 1], fz = f[i * 3 + 2];
    let a = (p[i * 3] - fx) * ox + (p[i * 3 + 1] - fy) * oy + (p[i * 3 + 2] - fz) * oz;
    const av = (pos[i * 3] - fx) * ox + (pos[i * 3 + 1] - fy) * oy + (pos[i * 3 + 2] - fz) * oz;
    a -= s * Math.round((a - av) / s);
    p[i * 3] = fx + a * ox; p[i * 3 + 1] = fy + a * oy; p[i * 3 + 2] = fz + a * oz;
    return;
  }
  let dx = p[i * 3] - pos[i * 3], dy = p[i * 3 + 1] - pos[i * 3 + 1], dz = p[i * 3 + 2] - pos[i * 3 + 2];
  const dn = dx * nx + dy * ny + dz * nz; dx -= dn * nx; dy -= dn * ny; dz -= dn * nz;
  const ux = ny * oz - nz * oy, uy = nz * ox - nx * oz, uz = nx * oy - ny * ox;
  let a = dx * ox + dy * oy + dz * oz, b = dx * ux + dy * uy + dz * uz;
  a -= s * Math.round(a / s); b -= s * Math.round(b / s);
  p[i * 3] = pos[i * 3] + a * ox + b * ux; p[i * 3 + 1] = pos[i * 3 + 1] + a * oy + b * uy; p[i * 3 + 2] = pos[i * 3 + 2] + a * oz + b * uz;
}
const PIN_WEIGHT = 3;
export function positionField(levels, field, s, seed) {
  const rand = rng(seed + 7), nl = levels.length;
  const out = { tj: [0, 0, 0] };
  let p = null;
  // the place each fixed node is pinned at: its own on the finest level, a fixed child's above
  levels[0].fixPos = levels[0].fixPos || levels[0].pos;
  for (let l = 1; l < nl; l++) {
    const L = levels[l], fp = new Float64Array(L.nv * 3);
    for (let i = 0; i < L.nv; i++) {
      fp.set(L.pos.subarray(i * 3, i * 3 + 3), i * 3);
      for (let k = 0; k < 2; k++) { const c = L.child[i * 2 + k]; if (c >= 0 && field.fixed_[l - 1][c]) { fp.set(levels[l - 1].fixPos.subarray(c * 3, c * 3 + 3), i * 3); break; } }
    }
    L.fixPos = fp;
  }
  for (let l = nl - 1; l >= 0; l--) {
    const L = levels[l], o = L.o, n = L.nv, fx = field.fixed_[l];
    const cur = new Float64Array(n * 3);
    if (l === nl - 1) {
      // a front from the pinned nodes (else one node): each node takes its neighbor's grid, so the start has no wall between two grids
      cur.set(L.pos);
      const done = new Uint8Array(n), queue = [];
      for (let i = 0; i < n; i++) if (fx[i]) { settle(L, o, cur, s, i, 1); done[i] = 1; queue.push(i); }
      for (let start = 0; start < n; start++) {
        if (!queue.length) { if (done[start]) continue; done[start] = 1; queue.push(start); }
        for (let qi = 0; qi < queue.length; qi++) {
          const i = queue[qi];
          for (let q = L.nbrStart[i]; q < L.nbrStart[i + 1]; q++) {
            const j = L.nbr[q]; if (done[j]) continue;
            moveNear(L, o, cur, s, j, i, out);   // i's grid point nearest p_j (j takes it, then moves to its own plane)
            cur[j * 3] = out[3]; cur[j * 3 + 1] = out[4]; cur[j * 3 + 2] = out[5];
            settle(L, o, cur, s, j, fx[j]); done[j] = 1; queue.push(j);
          }
        }
        queue.length = 0;
      }
    }
    if (l < nl - 1) {
      const par = levels[l + 1];
      for (let i = 0; i < par.nv; i++) for (let k = 0; k < 2; k++) { const c = par.child[i * 2 + k]; if (c >= 0) cur.set(p.subarray(i * 3, i * 3 + 3), c * 3); }
    }
    for (let i = 0; i < n; i++) settle(L, o, cur, s, i, fx[i]);
    const order = shuffled(n, rand), sweeps = l === 0 ? 26 : Math.max(6, Math.min(400, Math.round(60000 / n)));
    for (let sw = 0; sw < sweeps; sw++) {
      for (let oi = 0; oi < n; oi++) {
        const i = order[oi];
        let sx = cur[i * 3], sy = cur[i * 3 + 1], sz = cur[i * 3 + 2], c = 1;
        for (let q = L.nbrStart[i]; q < L.nbrStart[i + 1]; q++) {
          const j = L.nbr[q];
          moveNear(L, o, cur, s, i, j, out);
          const wt = fx[j] ? PIN_WEIGHT : 1;   // a pinned neighbor pulls harder
          sx += out[3] * wt; sy += out[4] * wt; sz += out[5] * wt; c += wt;
        }
        cur[i * 3] = sx / c; cur[i * 3 + 1] = sy / c; cur[i * 3 + 2] = sz / c;
        settle(L, o, cur, s, i, fx[i]);
      }
    }
    p = cur;
  }
  return p;
}

// ---------------------------------------------------------------------------------------------------- reading the grid off
export function readGrid(work, o, p, s, notes) {
  const { nv, pos, normal, area, nbrStart, nbr } = work;
  const out = { tj: [0, 0, 0] };
  const same = [], votes = [];   // same: [d, i, j]; votes: [i, j]
  for (let i = 0; i < nv; i++) for (let q = nbrStart[i]; q < nbrStart[i + 1]; q++) {
    const j = nbr[q]; if (j < i) continue;
    void out;
    const dx = p[j * 3] - p[i * 3], dy = p[j * 3 + 1] - p[i * 3 + 1], dz = p[j * 3 + 2] - p[i * 3 + 2];
    const oix = o[i * 3], oiy = o[i * 3 + 1], oiz = o[i * 3 + 2], nix = normal[i * 3], niy = normal[i * 3 + 1], niz = normal[i * 3 + 2];
    const ox2 = niy * oiz - niz * oiy, oy2 = niz * oix - nix * oiz, oz2 = nix * oiy - niy * oix;
    const a = (dx * oix + dy * oiy + dz * oiz) / s, b = (dx * ox2 + dy * oy2 + dz * oz2) / s;
    const ra = Math.round(a), rb = Math.round(b);
    if (Math.hypot(a - ra, b - rb) > 0.4) continue;
    if (ra === 0 && rb === 0) same.push([Math.hypot(dx, dy, dz), i, j]);
    else if (Math.abs(ra) + Math.abs(rb) === 1) votes.push(i, j);
  }
  same.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const par = new Int32Array(nv), cx = new Float64Array(nv * 3), cw = new Float64Array(nv);
  for (let i = 0; i < nv; i++) { par[i] = i; cw[i] = area[i]; cx[i * 3] = pos[i * 3] * area[i]; cx[i * 3 + 1] = pos[i * 3 + 1] * area[i]; cx[i * 3 + 2] = pos[i * 3 + 2] * area[i]; }
  const find = (v) => { while (par[v] !== v) { par[v] = par[par[v]]; v = par[v]; } return v; };
  // votes per vertex (list of the other ends) for the refusal rule
  const vl = Array.from({ length: nv }, () => null);
  for (let k = 0; k < votes.length; k += 2) { const a = votes[k], b = votes[k + 1]; (vl[a] || (vl[a] = [])).push(b); (vl[b] || (vl[b] = [])).push(a); }
  const members = Array.from({ length: nv }, (_, i) => [i]);
  for (const [, i, j] of same) {
    let a = find(i), b = find(j); if (a === b) continue;
    const ca = [cx[a * 3] / cw[a], cx[a * 3 + 1] / cw[a], cx[a * 3 + 2] / cw[a]], cb = [cx[b * 3] / cw[b], cx[b * 3 + 1] / cw[b], cx[b * 3 + 2] / cw[b]];
    const wx = (cx[a * 3] + cx[b * 3]) / (cw[a] + cw[b]), wy = (cx[a * 3 + 1] + cx[b * 3 + 1]) / (cw[a] + cw[b]), wz = (cx[a * 3 + 2] + cx[b * 3 + 2]) / (cw[a] + cw[b]);
    void ca; void cb;
    // refuse: the two clusters' centers more than 0.6 s apart (a cluster must stay one grid point)
    if (Math.hypot(ca[0] - cb[0], ca[1] - cb[1], ca[2] - cb[2]) > 1.2 * s) continue;
    void wx; void wy; void wz;
    // refuse: a new edge already runs between the two
    let join = true;
    const small = members[a].length <= members[b].length ? a : b, big = small === a ? b : a;
    for (const v of members[small]) { const l = vl[v]; if (l) for (const u of l) if (find(u) === big) { join = false; break; } if (!join) break; }
    if (!join) continue;
    par[small] = big; cw[big] += cw[small]; for (let k = 0; k < 3; k++) cx[big * 3 + k] += cx[small * 3 + k];
    for (const v of members[small]) members[big].push(v); members[small] = [];
  }
  // fragments (a few vertices where the grid shifts) go to the nearest neighboring cluster of a real size
  {
    let tot = 0, cnt = 0;
    for (let r = 0; r < nv; r++) if (find(r) === r && members[r].length >= 6) { tot += members[r].length; cnt++; }
    const mean = cnt ? tot / cnt : 0, small = Math.max(3, 0.3 * mean);
    for (let pass = 0; pass < 3 && mean; pass++) {
      const frags = [];
      for (let r = 0; r < nv; r++) if (find(r) === r && members[r].length < small) frags.push(r);
      frags.sort((x, y) => members[x].length - members[y].length || x - y);
      for (const r0 of frags) {
        const r = find(r0); if (members[r].length >= small || !members[r].length) continue;
        const fx = cx[r * 3] / cw[r], fy = cx[r * 3 + 1] / cw[r], fz = cx[r * 3 + 2] / cw[r];
        let best = -1, bd = Infinity;
        for (const v of members[r]) for (let q = nbrStart[v]; q < nbrStart[v + 1]; q++) {
          const b = find(nbr[q]); if (b === r) continue;
          const d = Math.hypot(cx[b * 3] / cw[b] - fx, cx[b * 3 + 1] / cw[b] - fy, cx[b * 3 + 2] / cw[b] - fz) * (members[b].length >= small ? 1 : 3);
          if (d < bd) { bd = d; best = b; }
        }
        if (best < 0 || bd > 0.75 * s) continue;
        par[r] = best; cw[best] += cw[r]; for (let k = 0; k < 3; k++) cx[best * 3 + k] += cx[r * 3 + k];
        for (const v of members[r]) members[best].push(v); members[r] = [];
      }
    }
  }
  // one grid point split in two (their centers closer than half a step) is made one again
  for (let pass = 0; pass < 4; pass++) {
    const pairs = new Map();
    for (let i = 0; i < nv; i++) for (let q = nbrStart[i]; q < nbrStart[i + 1]; q++) {
      const a = find(i), b = find(nbr[q]); if (a >= b) continue;
      const k = a * 4294967296 + b; if (pairs.has(k)) continue;
      pairs.set(k, Math.hypot(cx[a * 3] / cw[a] - cx[b * 3] / cw[b], cx[a * 3 + 1] / cw[a] - cx[b * 3 + 1] / cw[b], cx[a * 3 + 2] / cw[a] - cx[b * 3 + 2] / cw[b]));
    }
    const list = [...pairs].filter(([, d]) => d < 0.45 * s).sort((x, y) => x[1] - y[1] || x[0] - y[0]);
    let did = 0;
    for (const [k] of list) {
      const a0 = Math.floor(k / 4294967296), b0 = k - a0 * 4294967296, a = find(a0), b = find(b0); if (a === b) continue;
      const d = Math.hypot(cx[a * 3] / cw[a] - cx[b * 3] / cw[b], cx[a * 3 + 1] / cw[a] - cx[b * 3 + 1] / cw[b], cx[a * 3 + 2] / cw[a] - cx[b * 3 + 2] / cw[b]);
      if (d >= 0.45 * s) continue;
      const big = members[a].length >= members[b].length ? a : b, small = big === a ? b : a;
      par[small] = big; cw[big] += cw[small]; for (let q = 0; q < 3; q++) cx[big * 3 + q] += cx[small * 3 + q];
      for (const v of members[small]) members[big].push(v); members[small] = []; did++;
    }
    if (!did) break;
  }
  // clusters → new vertices
  const id = new Int32Array(nv).fill(-1), P = [], N = [];
  let nc = 0;
  for (let v = 0; v < nv; v++) {
    const r = find(v);
    if (id[r] < 0) { id[r] = nc++; P.push(cx[r * 3] / cw[r], cx[r * 3 + 1] / cw[r], cx[r * 3 + 2] / cw[r]); }
  }
  {   // a cluster sits at the mean of its members' grid points (a regular grid), not at the mean of their places
    const sum = new Float64Array(nc * 3), cn = new Int32Array(nc);
    for (let v = 0; v < nv; v++) { const c = id[find(v)]; cn[c]++; for (let k = 0; k < 3; k++) sum[c * 3 + k] += p[v * 3 + k]; }
    for (let c = 0; c < nc; c++) if (cn[c]) for (let k = 0; k < 3; k++) P[c * 3 + k] = sum[c * 3 + k] / cn[c];
  }
  const nrm = new Float64Array(nc * 3);
  for (let v = 0; v < nv; v++) { const c = id[find(v)]; for (let k = 0; k < 3; k++) nrm[c * 3 + k] += normal[v * 3 + k] * area[v]; }
  for (let c = 0; c < nc; c++) { const l = Math.hypot(nrm[c * 3], nrm[c * 3 + 1], nrm[c * 3 + 2]) || 1; nrm[c * 3] /= l; nrm[c * 3 + 1] /= l; nrm[c * 3 + 2] /= l; }
  const ev = new Map();
  for (let k = 0; k < votes.length; k += 2) {
    const a = id[find(votes[k])], b = id[find(votes[k + 1])];
    if (a === b) continue;
    const d = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    if (d < 0.5 * s || d > 1.6 * s) continue;
    const key = a < b ? a * 4294967296 + b : b * 4294967296 + a;
    ev.set(key, (ev.get(key) || 0) + 1);
  }
  {   // an edge runs along a row or a column of the field: not at a slant of the two (the angle test)
    const ref = new Int32Array(nc).fill(-1);
    for (let v = 0; v < nv; v++) { const c = id[find(v)]; if (ref[c] < 0 || area[v] > area[ref[c]]) ref[c] = v; }
    for (const [k] of [...ev]) {
      const a = Math.floor(k / 4294967296), b = k - a * 4294967296, r = ref[a];
      const dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], dz = P[b * 3 + 2] - P[a * 3 + 2];
      const ox = o[r * 3], oy = o[r * 3 + 1], oz = o[r * 3 + 2], nx = normal[r * 3], ny = normal[r * 3 + 1], nz = normal[r * 3 + 2];
      const ux = ny * oz - nz * oy, uy = nz * ox - nx * oz, uz = nx * oy - ny * ox;
      const x = Math.abs(dx * ox + dy * oy + dz * oz), y = Math.abs(dx * ux + dy * uy + dz * uz);
      if (Math.min(x, y) > Math.tan(30 * Math.PI / 180) * Math.max(x, y)) ev.delete(k);
    }
  }
  const cs = [...ev.values()].sort((x, y) => x - y), med = cs.length ? cs[Math.floor(cs.length / 2)] : 0, cut = Math.max(1, 0.15 * med);
  for (const [k, c] of [...ev]) if (c < cut) ev.delete(k);
  const edges = [...ev.keys()].sort((x, y) => x - y).map((k) => { const a = Math.floor(k / 4294967296); return [a, k - a * 4294967296]; });
  void notes;
  return { P, nrm, nc, edges };
}

// ---------------------------------------------------------------------------------------------------- faces from the graph
/** A polygon (list of vertex ids) cut into four-sided and three-sided faces by its shortest inner diagonals. */
function cutPolygon(poly, P, out, taken = null) {
  if (poly.length <= 4) { out.push(poly); return; }
  const n = poly.length, k = n % 2 ? 2 : 3;   // an even polygon is cut into four-sided faces only; an odd one loses one ear first
  const ek = (a, b) => (a < b ? a * 4294967296 + b : b * 4294967296 + a);
  let best = -1, bd = Infinity, free = -1, fd = Infinity;
  const d = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + k) % n], dl = d(a, b);
    if (dl < bd) { bd = dl; best = i; }
    // a cut between two points that are already joined by an edge would make a second edge between them (two faces lying double): not used while another cut is possible
    if (taken && a !== b && !taken.has(ek(a, b)) && dl < fd) { fd = dl; free = i; }
  }
  if (free >= 0) best = free;
  if (taken) taken.add(ek(poly[best], poly[(best + k) % n]));
  const part1 = [], part2 = [];
  for (let t = 0; t <= k; t++) part1.push(poly[(best + t) % n]);
  for (let t = k; t <= n; t++) part2.push(poly[(best + t) % n]);
  cutPolygon(part1, P, out, taken); cutPolygon(part2, P, out, taken);
}
/** Two odd polygons sharing an edge are one even polygon (3 + 3 → 4, 3 + 5 → 6): joined, longest shared edge first. */
function joinOdd(polys, P) {
  const dirE = new Map();
  polys.forEach((pl, i) => { for (let k = 0; k < pl.length; k++) dirE.set(pl[k] * 4294967296 + pl[(k + 1) % pl.length], i); });
  const len = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  const cand = [];
  polys.forEach((pl, i) => {
    if (pl.length % 2 === 0 || pl.length > 7) return;
    let mean = 0; for (let k = 0; k < pl.length; k++) mean += len(pl[k], pl[(k + 1) % pl.length]); mean /= pl.length;
    for (let k = 0; k < pl.length; k++) {
      const a = pl[k], b = pl[(k + 1) % pl.length], j = dirE.get(b * 4294967296 + a);
      if (j === undefined || j <= i || polys[j].length % 2 === 0 || polys[j].length > 7) continue;
      cand.push({ i, j, a, b, score: len(a, b) / (mean || 1) });
    }
  });
  cand.sort((x, y) => y.score - x.score || x.i - y.i || x.j - y.j);
  const gone = new Set(), add = [];
  for (const c of cand) {
    if (gone.has(c.i) || gone.has(c.j)) continue;
    const p1 = polys[c.i], p2 = polys[c.j];
    const r1 = p1.indexOf(c.b), r2 = p2.indexOf(c.a);
    const q1 = p1.slice(r1).concat(p1.slice(0, r1)), q2 = p2.slice(r2).concat(p2.slice(0, r2));
    const m = q1.concat(q2.slice(1, q2.length - 1));
    if (new Set(m).size !== m.length) continue;
    gone.add(c.i); gone.add(c.j); add.push(m);
  }
  return polys.filter((_, i) => !gone.has(i)).concat(add);
}
function buildFaces(g, notes) {
  const { P, nrm, nc } = g;
  let edges = g.edges;
  // drop clusters with fewer than two edges, again and again
  let alive = new Uint8Array(nc).fill(1);
  for (;;) {
    const deg = new Int32Array(nc);
    for (const [a, b] of edges) { deg[a]++; deg[b]++; }
    let drop = 0;
    for (let c = 0; c < nc; c++) if (alive[c] && deg[c] < 2) { alive[c] = 0; drop++; }
    if (!drop) break;
    edges = edges.filter(([a, b]) => alive[a] && alive[b]);
  }
  const adj = Array.from({ length: nc }, () => []);
  for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); }
  // sort by angle around the normal
  const ang = (c, j) => {
    const nx = nrm[c * 3], ny = nrm[c * 3 + 1], nz = nrm[c * 3 + 2];
    const ax0 = Math.abs(nx) < 0.9 ? 1 : 0, ay0 = ax0 ? 0 : 1;
    let ux = ay0 * nz, uy = -ax0 * nz, uz = ax0 * ny - ay0 * nx; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    const ex = P[j * 3] - P[c * 3], ey = P[j * 3 + 1] - P[c * 3 + 1], ez = P[j * 3 + 2] - P[c * 3 + 2];
    return Math.atan2(ex * vx + ey * vy + ez * vz, ex * ux + ey * uy + ez * uz);
  };
  const pos = new Map();   // c*… → index of neighbor in its sorted list
  for (let c = 0; c < nc; c++) {
    if (!alive[c]) continue;
    const a = adj[c].map((j) => [ang(c, j), j]).sort((x, y) => x[0] - y[0]);
    adj[c] = a.map((x) => x[1]);
    adj[c].forEach((j, k) => pos.set(c * 4294967296 + j, k));
  }
  const used = new Set(), faces = [], polys = [];
  let holes = 0;
  const turn = (a, b) => { const l = adj[b], k = pos.get(b * 4294967296 + a); return l[(k + l.length - 1) % l.length]; };
  for (let a = 0; a < nc; a++) if (alive[a]) for (const b0 of adj[a]) {
    const key0 = a * 4294967296 + b0;
    if (used.has(key0)) continue;
    const walk = []; let x = a, y = b0, ok = false;
    for (let guard = 0; guard < 10; guard++) {
      walk.push(x);
      const z = turn(x, y); x = y; y = z;
      if (x === a && y === b0) { ok = true; break; }
    }
    if (ok && new Set(walk).size !== walk.length) ok = false;
    if (!ok || walk.length < 3 || walk.length > 8) { holes++; continue; }
    // orientation against the cluster normals
    let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < walk.length; k++) {
      const u = walk[k], v = walk[(k + 1) % walk.length];
      nx += (P[u * 3 + 1] - P[v * 3 + 1]) * (P[u * 3 + 2] + P[v * 3 + 2]); ny += (P[u * 3 + 2] - P[v * 3 + 2]) * (P[u * 3] + P[v * 3]); nz += (P[u * 3] - P[v * 3]) * (P[u * 3 + 1] + P[v * 3 + 1]);
    }
    let dn = 0; for (const c of walk) dn += nx * nrm[c * 3] + ny * nrm[c * 3 + 1] + nz * nrm[c * 3 + 2];
    for (let k = 0; k < walk.length; k++) used.add(walk[k] * 4294967296 + walk[(k + 1) % walk.length]);
    if (dn <= 0) { holes++; continue; }   // the wrong side: a real border seen from outside
    polys.push(walk);
  }
  for (const pl of joinOdd(polys, P)) cutPolygon(pl, P, faces);
  return { faces, alive, holes };
}

/** Tidy the face lists: holes not on a source border closed; pairs of triangles joined; → faces */
function closeHoles(faces, P, nv, borderNear, s, notes) {
  const dir = new Map();
  for (const f of faces) for (let k = 0; k < f.length; k++) dir.set(f[k] * 4294967296 + f[(k + 1) % f.length], 1);
  const out = new Map();   // boundary edges a→b (no b→a): hole walks go b→a
  for (const f of faces) for (let k = 0; k < f.length; k++) {
    const a = f[k], b = f[(k + 1) % f.length];
    if (!dir.has(b * 4294967296 + a)) { (out.get(b) || out.set(b, []).get(b)).push(a); }
  }
  const usedE = new Set(), loops = [];
  // each boundary edge: the shortest way back to its start along unused boundary edges (a pinch can then not trap the walk)
  const keys = [];
  for (const [from, list] of out) for (const to of list) keys.push([from, to]);
  keys.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  for (const [from, to] of keys) {
    if (usedE.has(from * 4294967296 + to)) continue;
    const prev = new Map([[to, from]]); let frontier = [to], found = to === from;
    for (let depth = 0; depth < 300 && !found && frontier.length; depth++) {
      const next = [];
      for (const a of frontier) for (const c of out.get(a) || []) {
        if (usedE.has(a * 4294967296 + c) || prev.has(c)) { if (c === from && !prev.has(c)) { prev.set(c, a); found = true; } continue; }
        prev.set(c, a); next.push(c); if (c === from) { found = true; break; }
      }
      frontier = next;
    }
    if (!found) continue;
    const loop = []; let v = from;
    do { loop.push(v); v = prev.get(v); } while (v !== from && loop.length < 400);
    loop.reverse();   // from → … in walking order
    if (loop.length < 3 || v !== from) continue;
    const ordered = [from, ...loop.filter((x) => x !== from)];
    for (let k = 0; k < ordered.length; k++) usedE.add(ordered[k] * 4294967296 + ordered[(k + 1) % ordered.length]);
    loops.push(ordered);
  }
  let filled = 0;
  const taken = new Set();   // the edges there are (a to b, either way), the cuts made so far added
  for (const f of faces) for (let k = 0; k < f.length; k++) { const a = f[k], b = f[(k + 1) % f.length]; taken.add(a < b ? a * 4294967296 + b : b * 4294967296 + a); }
  for (const loop of loops) {
    // a long loop that runs along a border of the source is a real border; a small one is a hole and is closed
    if (loop.length > 400) continue;
    const onBorder = loop.length > 10 && loop.every((v) => borderNear(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) < s);
    if (onBorder) continue;
    const parts = []; cutPolygon(loop, P, parts, taken);
    for (const f of parts) faces.push(f);
    filled++;
  }
  if (filled) notes.push('filled');
  return faces;
}
function joinTriangles(faces, P) {
  const ek = new Map();
  faces.forEach((f, i) => { if (f.length === 3) for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3]; ek.set(a * 4294967296 + b, i); } });
  const cand = [];
  faces.forEach((f, i) => {
    if (f.length !== 3) return;
    for (let k = 0; k < 3; k++) {
      const a = f[k], b = f[(k + 1) % 3], j = ek.get(b * 4294967296 + a);
      if (j === undefined || j <= i) continue;
      const g = faces[j]; const c = f[(k + 2) % 3];
      let d = -1; for (const v of g) if (v !== a && v !== b) d = v;
      const quad = [a, d, b, c];   // a → d → b → c : check the ring a, c?, order: f = a b c, g = b a d
      const ring = [c, a, d, b];
      cand.push({ i, j, ring, score: quadScore(ring, P) });
    }
  });
  cand.sort((x, y) => y.score - x.score);
  const gone = new Set(); let n = 0;
  const add = [];
  for (const c of cand) {
    if (c.score <= 0 || gone.has(c.i) || gone.has(c.j)) continue;
    gone.add(c.i); gone.add(c.j); add.push(c.ring); n++;
  }
  const res = faces.filter((_, i) => !gone.has(i)); for (const r of add) res.push(r);
  return res;
}
/** How square a ring of four points is (0 or below: not convex or an angle over 150 degrees). */
function quadScore(r, P) {
  let nx = 0, ny = 0, nz = 0;
  const V = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  const pts = r.map(V);
  for (let k = 0; k < 4; k++) { const a = pts[k], b = pts[(k + 1) % 4]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
  let worst = 0;
  for (let k = 0; k < 4; k++) {
    const a = pts[(k + 3) % 4], b = pts[k], c = pts[(k + 1) % 4];
    const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - b[0], vy = c[1] - b[1], vz = c[2] - b[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * nx + cy * ny + cz * nz >= 0 === false) { /* reflex: with the polygon's sense it is negative */ }
    const dot = (ux * vx + uy * vy + uz * vz) / (Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz) || 1);
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
    const turn = cx * nx + cy * ny + cz * nz;
    if (turn >= 0) return 0;   // the corner is reflex (or flat) as seen along the face's sense
    worst = Math.max(worst, Math.abs(angle - Math.PI / 2));
    if (angle > 150 * Math.PI / 180) return 0;
  }
  return 1 - worst / Math.PI + 1e-3;
}

// ---------------------------------------------------------------------------------------------------- geometry helpers
function segmentIndex(segs, cell) {
  const grid = new Map(), key = (x, y, z) => x + ',' + y + ',' + z;
  segs.forEach((sg, i) => {
    const l = Math.hypot(sg[3] - sg[0], sg[4] - sg[1], sg[5] - sg[2]), n = Math.max(1, Math.ceil(l / (cell / 2)));
    const seen = new Set();
    for (let k = 0; k <= n; k++) {
      const t = k / n, kk = key(Math.floor((sg[0] + (sg[3] - sg[0]) * t) / cell), Math.floor((sg[1] + (sg[4] - sg[1]) * t) / cell), Math.floor((sg[2] + (sg[5] - sg[2]) * t) / cell));
      if (seen.has(kk)) continue; seen.add(kk);
      (grid.get(kk) || grid.set(kk, []).get(kk)).push(i);
    }
  });
  return (x, y, z, reach = 1) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    let best = null, bd = Infinity;
    const seen = new Set();
    for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) for (let c = -reach; c <= reach; c++) {
      const l = grid.get(key(cx + a, cy + b, cz + c)); if (!l) continue;
      for (const i of l) {
        if (seen.has(i)) continue; seen.add(i);
        const sg = segs[i], ex = sg[3] - sg[0], ey = sg[4] - sg[1], ez = sg[5] - sg[2], l2 = ex * ex + ey * ey + ez * ez || 1;
        const t = Math.max(0, Math.min(1, ((x - sg[0]) * ex + (y - sg[1]) * ey + (z - sg[2]) * ez) / l2));
        const qx = sg[0] + ex * t, qy = sg[1] + ey * t, qz = sg[2] + ez * t, d = Math.hypot(x - qx, y - qy, z - qz);
        if (d < bd) { bd = d; best = [qx, qy, qz, d]; }
      }
    }
    return best;
  };
}
/** Source segments: open border edges (of the welded triangles) and the sharp or creased edges of the mesh. */
function sourceSegments(work, mesh, sharp) {
  const { pos, tri } = work.surface, ek = new Map();
  for (let t = 0; t < tri.length / 3; t++) for (let k = 0; k < 3; k++) { const a = tri[t * 3 + k], b = tri[t * 3 + (k + 1) % 3], key = a < b ? a * 4294967296 + b : b * 4294967296 + a; ek.set(key, (ek.get(key) || 0) + 1); }
  const border = [];
  for (const [key, c] of ek) if (c === 1) { const a = Math.floor(key / 4294967296), b = key - a * 4294967296; border.push([pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2], pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]]); }
  const sh = [];
  if (sharp) {
    const cr = mesh.attrArray('crease');
    for (let h = 0; h < mesh.nh; h++) {
      if (mesh.heDead(h) || mesh.edgeOf(h) !== h || mesh.hTw[h] < 0) continue;
      if (!(mesh.edgeFlag(h, FL_SHARP) || (cr && cr[h] > 0))) continue;
      const a = mesh.hV[h], b = mesh.head(h);
      sh.push([mesh.P[a * 3], mesh.P[a * 3 + 1], mesh.P[a * 3 + 2], mesh.P[b * 3], mesh.P[b * 3 + 1], mesh.P[b * 3 + 2]]);
    }
  }
  return { border, sharp: sh };
}

// ---------------------------------------------------------------------------------------------------- one run and the count loop
function oneRun(work, field, s, ctx) {
  const { opts, near, segIdx, borderIdx, sharpIdx, notes } = ctx;
  const p = positionField(field.levels, field, s, opts.seed);
  const g = readGrid(work, field.levels[0].o, p, s, notes);
  const { faces: f0, alive } = buildFaces(g, notes);
  const P = new Float64Array(g.P);
  const bnear = (x, y, z) => { const r = borderIdx ? borderIdx(x, y, z, 2) : null; return r ? r[3] : Infinity; };
  let faces = closeHoles(f0, P, g.nc, bnear, s, notes);
  faces = joinTriangles(faces, P);
  // compact the vertices
  const re = new Int32Array(g.nc).fill(-1), pts = [];
  for (const f of faces) for (const v of f) if (re[v] < 0) { re[v] = pts.length / 3; pts.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
  const F = faces.map((f) => f.map((v) => re[v]));
  const nv = pts.length / 3, X = Float64Array.from(pts);
  // neighbors, border
  const nb = Array.from({ length: nv }, () => new Set()), dirE = new Set();
  for (const f of F) for (let k = 0; k < f.length; k++) { const a = f[k], b = f[(k + 1) % f.length]; nb[a].add(b); nb[b].add(a); dirE.add(a * 4294967296 + b); }
  const isBorder = new Uint8Array(nv);
  for (const f of F) for (let k = 0; k < f.length; k++) { const a = f[k], b = f[(k + 1) % f.length]; if (!dirE.has(b * 4294967296 + a)) { isBorder[a] = 1; isBorder[b] = 1; } }
  // sharp: vertices near a sharp edge
  const nearSharp = new Uint8Array(nv);
  if (sharpIdx) for (let v = 0; v < nv; v++) { const r = sharpIdx(X[v * 3], X[v * 3 + 1], X[v * 3 + 2], 1); if (r && r[3] < 0.35 * s) nearSharp[v] = 1; }
  const guideLock = new Uint8Array(nv);
  const snap = (v) => {
    if (isBorder[v] && borderIdx) { const r = borderIdx(X[v * 3], X[v * 3 + 1], X[v * 3 + 2], 2); if (r && r[3] < 0.6 * s) { X[v * 3] = r[0]; X[v * 3 + 1] = r[1]; X[v * 3 + 2] = r[2]; return; } }
    if (nearSharp[v] && sharpIdx) { const r = sharpIdx(X[v * 3], X[v * 3 + 1], X[v * 3 + 2], 1); if (r) { X[v * 3] = r[0]; X[v * 3 + 1] = r[1]; X[v * 3 + 2] = r[2]; return; } }
    const r = near([X[v * 3], X[v * 3 + 1], X[v * 3 + 2]]);
    if (r) { X[v * 3] = r.q[0]; X[v * 3 + 1] = r.q[1]; X[v * 3 + 2] = r.q[2]; }
  };
  void guideLock; void segIdx;
  for (let round = 0; round < 8; round++) {
    const N = new Float64Array(X.length);
    for (let v = 0; v < nv; v++) {
      let cx = 0, cy = 0, cz = 0, c = 0;
      for (const u of nb[v]) {
        if (isBorder[v] && !isBorder[u]) continue;
        cx += X[u * 3]; cy += X[u * 3 + 1]; cz += X[u * 3 + 2]; c++;
      }
      if (!c || nearSharp[v] && sharpIdx) { N[v * 3] = X[v * 3]; N[v * 3 + 1] = X[v * 3 + 1]; N[v * 3 + 2] = X[v * 3 + 2]; continue; }
      N[v * 3] = X[v * 3] * 0.5 + cx / c * 0.5; N[v * 3 + 1] = X[v * 3 + 1] * 0.5 + cy / c * 0.5; N[v * 3 + 2] = X[v * 3 + 2] * 0.5 + cz / c * 0.5;
    }
    X.set(N);
    for (let v = 0; v < nv; v++) snap(v);
  }
  return { pts: X, faces: F, nv };
}

/** True when no directed edge is used by two faces and no face repeats a corner (the half-edge mesh then takes the faces and so does a mesh they replace). */
function holdsTogether(faces) {
  const seen = new Set();
  for (const f of faces) {
    if (new Set(f).size !== f.length) return false;
    for (let k = 0; k < f.length; k++) {
      const key = f[k] * 4294967296 + f[(k + 1) % f.length];
      if (seen.has(key)) return false;
      seen.add(key);
    }
  }
  return true;
}

/**
 * Smoothing and snapping can bring two vertices to the same place (a zero-length edge); left alone they make faces with no area, or a closed pair of
 * them, that Mesh.appendMesh refuses ("nonmanifold") when the faces replace the old ones. Vertices within `tol` are one vertex; a face that then
 * repeats a corner loses it, and one with fewer than three corners goes. Unused vertices are dropped. → { pts, faces }
 */
function weldCoincident(pts, faces, tol) {
  const nv = pts.length / 3, map = new Int32Array(nv), cells = new Map();
  let merged = 0;
  for (let v = 0; v < nv; v++) {
    const x = pts[v * 3], y = pts[v * 3 + 1], z = pts[v * 3 + 2], cx = Math.floor(x / tol), cy = Math.floor(y / tol), cz = Math.floor(z / tol);
    let at = -1;
    for (let i = -1; i <= 1 && at < 0; i++) for (let j = -1; j <= 1 && at < 0; j++) for (let k = -1; k <= 1 && at < 0; k++) {
      for (const u of cells.get((cx + i) + ',' + (cy + j) + ',' + (cz + k)) || []) if (Math.hypot(pts[u * 3] - x, pts[u * 3 + 1] - y, pts[u * 3 + 2] - z) <= tol) { at = u; break; }
    }
    if (at < 0) { const key = cx + ',' + cy + ',' + cz; (cells.get(key) || cells.set(key, []).get(key)).push(v); map[v] = v; } else { map[v] = at; merged++; }
  }
  if (!merged) return { pts, faces };
  const used = new Int32Array(nv).fill(-1), out = [], P = [];
  for (const f of faces) {
    const g = [];
    for (const v of f) { const u = map[v]; if (g[g.length - 1] !== u) g.push(u); }
    if (g.length > 1 && g[0] === g[g.length - 1]) g.pop();
    if (g.length < 3 || new Set(g).size !== g.length) continue;
    out.push(g.map((u) => { if (used[u] < 0) { used[u] = P.length / 3; P.push(pts[u * 3], pts[u * 3 + 1], pts[u * 3 + 2]); } return used[u]; }));
  }
  return { pts: Float64Array.from(P), faces: out };
}

function stats(F) { let q = 0, t = 0; for (const f of F) { if (f.length === 4) q++; else if (f.length === 3) t++; } return { q, t }; }

function buildMesh(pts, faces, notes) {
  // each directed edge once; a vertex with one fan only: drop the faces that break it, then report
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const P = []; for (let i = 0; i < pts.length; i += 3) P.push([pts[i], pts[i + 1], pts[i + 2]]);
      const m = Mesh.fromLists(P, faces);
      return m;
    } catch (e) {
      const bad = e?.detail?.faces || null;
      if (!bad) { notes.push('lost'); throw e; }
      faces = faces.filter((_, i) => !bad.includes(i));
    }
  }
  throw new Error('quad remesh: the faces would not join');   // i18n-ignore: internal
}

export function quadRemesh(mesh, rawOpts) {
  const t0 = Date.now();
  const opts = cleanQuadOpts(rawOpts, mesh);
  if (opts.error) return { error: opts.error };
  const notes = [];
  const N = opts.faces;
  // surface area first (a coarse work mesh), then the settled edge
  const w0 = prepare(mesh, { edge: 0, faces: N });
  let s = Math.sqrt(w0.surfaceArea / N);
  if (!(s > 0)) return { error: 'empty' };
  const work = prepare(mesh, { edge: s, faces: N });
  const seg = sourceSegments(work, mesh, opts.sharp);
  const sharpEdges = opts.sharp ? seg.sharp.map((g) => [[g[0], g[1], g[2]], [g[3], g[4], g[5]]]) : [];
  const selEdges = (opts.edges || []).map(([a, b]) => [[mesh.P[a * 3], mesh.P[a * 3 + 1], mesh.P[a * 3 + 2]], [mesh.P[b * 3], mesh.P[b * 3 + 1], mesh.P[b * 3 + 2]]]);
  // the curves the rows should run on: sharp edges, selected edges, guides (their new vertices are put on them and not smoothed)
  for (const [a, b] of selEdges) seg.sharp.push([a[0], a[1], a[2], b[0], b[1], b[2]]);
  for (const g of opts.guides) seg.sharp.push([g.a[0], g.a[1], g.a[2], g.b[0], g.b[1], g.b[2]]);
  // A run can end with faces lying double along some edges (they could not replace the old faces): the direction field is made again from another start, up to five times,
  // and the first sound result inside the count asked is kept (else the sound one nearest the count, else the nearest).
  let keep = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const field = crossField(work, { edge: s, guides: opts.guides, sharpEdges: [...sharpEdges.map(([a, b]) => ({ a, b })), ...selEdges.map(([a, b]) => ({ a, b }))].map((e) => [e.a, e.b]), seed: opts.seed + attempt });
    // fixed flags per level (crossField keeps them)
    const r = finish(mesh, { ...opts, seed: opts.seed + attempt }, work, field, s, seg, [...notes], t0);
    const score = (x) => x.off + (x.sound ? 0 : 0.1);
    if (!keep || score(r) < score(keep)) keep = r;
    if (r.sound && r.off <= 0.1) break;
  }
  notes.push(...keep.notes);
  return { ...keep, notes: [...new Set(notes)] };
}

function finish(mesh, opts, work, field, s0, seg, notes, t0) {
  const N = opts.faces;
  const near = nearestOnTris(work.surface);
  const cell = Math.max(s0, 1e-9);
  const borderIdx = seg.border.length ? segmentIndex(seg.border, cell) : null;
  const sharpIdx = seg.sharp.length ? segmentIndex(seg.sharp, cell) : null;
  const ctx = { opts, near, borderIdx, sharpIdx, notes };
  let best = null, s = s0, runs = 0, sound = null;
  for (let k = 0; k < 8; k++) {
    runs++;
    const r = oneRun(work, field, s, ctx);
    const F = r.faces.length, off = Math.abs(F - N) / N, ok = holdsTogether(r.faces);
    if (!best || off < best.off) best = { ...r, off, s };
    // a run whose faces lie double along an edge (two faces run the same way over it) cannot become a mesh that replaces another: that run is not used while another is sound
    if (ok && (!sound || off < sound.off)) sound = { ...r, off, s };
    if (k >= 3 && sound) break;
    if (ok && off <= 0.05) break;
    s *= k < 3 ? Math.sqrt(F / N) : 1.03;
  }
  if (sound && sound.off - best.off <= 0.1) best = sound;   // a sound run, unless its count is far worse than the other's
  const isSound = best === sound;
  const w = weldCoincident(best.pts, best.faces, 1e-3 * best.s);
  best.pts = w.pts; best.faces = w.faces;
  const m = buildMesh(best.pts, best.faces, notes);
  const st = stats(best.faces);
  return { mesh: m, faces: best.faces.length, quads: st.q, tris: st.t, edge: best.s, runs, notes: [...new Set(notes)], ms: Date.now() - t0, sound: isSound, off: best.off };
}
