/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: numbers and codes only; the words a person reads come from the import dialog's t() calls */
/**
 * import-reduce.js — Reduce on import (0.14 MW.512), DOM-free. A heavy file's meshes are thinned object by object with the
 * quadric edge collapse the Decimate modifier uses (mesh/modifiers.js decimateTris), with these held:
 *   - open borders, edges between two materials, creases (sharp edges that really fold), seam edges and UV (or custom normal) seams: their vertices are locked and
 *     never move, so the outline of every part, its colour regions and its texture seams stay exactly where they were;
 *   - closed surfaces stay closed (a collapse that would pinch the surface is skipped), so a closed shell is still a closed shell;
 *   - names, groups, placements, materials (per face), UVs and the other layers stay: a surviving corner keeps its own values.
 * Faces with more than three corners come out as triangles (a mesh that is reduced is a triangle mesh). Positions are 64-bit.
 *
 *   countTris(arrays) → triangles a mesh (Mesh.toArrays form) holds
 *   planKeep(counts, {share | target}) → how many triangles each object keeps (small objects keep theirs, the heavy ones give most)
 *   reduceArrays(arrays, target) → { arrays, before, after, locked, open: [before, after], box: [before, after] } | null (nothing to do)
 *   reduceJob({ mesh, target }, ctx) → the same, for compute's pool (ctx.cancelled())
 */
import { earcut } from './earcut.js';
import { decimateTris } from './mesh/modifiers.js';

export const DEFAULT_LIMIT = 2000000;   // triangles: above this the import asks
const FL_SHARP = 8, FL_SEAM = 16;       // mesh.js

export function countTris(a) { let n = 0; for (let i = 0; i < a.nf; i++) n += a.fc[i] - 2; return n; }

/**
 * Water level: every object keeps at most `level` triangles (and every object under it all of them), the level chosen so the total is
 * `target`. share (0…1) of the whole, or a number of triangles; never below 4 per object, never more than an object has.
 */
export function planKeep(counts, { share = null, target = null } = {}) {
  const total = counts.reduce((s, n) => s + n, 0);
  let want = target != null ? Math.floor(target) : Math.round(total * share);
  want = Math.max(0, Math.min(total, want));
  const order = counts.map((n, i) => i).sort((a, b) => counts[a] - counts[b]);
  let left = want, rest = counts.length, level = 0;
  for (const i of order) {
    const fair = left / rest;
    if (counts[i] <= fair) { left -= counts[i]; rest--; } else { level = fair; break; }
    level = Infinity;
  }
  if (rest === 0) level = Infinity;
  else if (level === Infinity) level = left / rest;
  return counts.map((n) => (n <= 4 ? n : Math.min(n, Math.max(4, Math.floor(level)))));
}

/** Triangles of a polygon mesh in arrays form: vertex ids, the corner each comes from, its face, and the edge flags (0 on a diagonal). */
function triangles(a) {
  const nt = countTris(a), tv = new Uint32Array(nt * 3), tc = new Int32Array(nt * 3), tf = new Int32Array(nt), te = new Uint8Array(nt * 3), tp = new Uint8Array(nt * 3);
  let k = 0, c0 = 0;
  const P = a.p;
  for (let f = 0; f < a.nf; f++) {
    const n = a.fc[f];
    const put = (i, j, l, fe) => {
      tv[k * 3] = a.fi[c0 + i]; tv[k * 3 + 1] = a.fi[c0 + j]; tv[k * 3 + 2] = a.fi[c0 + l];
      tc[k * 3] = c0 + i; tc[k * 3 + 1] = c0 + j; tc[k * 3 + 2] = c0 + l;
      // an edge is a polygon edge (carries the sharp flags) when its corners follow each other round the face
      const isE = (x, y) => y === x + 1 || (x === n - 1 && y === 0);
      const e = (x, y) => (isE(x, y) && a.hf ? a.hf[c0 + x] : 0);
      te[k * 3] = e(i, j); te[k * 3 + 1] = e(j, l); te[k * 3 + 2] = e(l, i);
      tp[k * 3] = isE(i, j) ? 1 : 0; tp[k * 3 + 1] = isE(j, l) ? 1 : 0; tp[k * 3 + 2] = isE(l, i) ? 1 : 0;
      tf[k++] = f;
    };
    if (n === 3) put(0, 1, 2);
    else {
      // a fan, unless a triangle of it points the wrong way (a concave face): then earcut on the face's own plane
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < n; i++) {
        const u = a.fi[c0 + i] * 3, v = a.fi[c0 + (i + 1) % n] * 3;
        nx += (P[u + 1] - P[v + 1]) * (P[u + 2] + P[v + 2]); ny += (P[u + 2] - P[v + 2]) * (P[u] + P[v]); nz += (P[u] - P[v]) * (P[u + 1] + P[v + 1]);
      }
      let fan = true;
      const o = a.fi[c0] * 3;
      for (let i = 1; i + 1 < n && fan; i++) {
        const u = a.fi[c0 + i] * 3, v = a.fi[c0 + i + 1] * 3;
        const ax = P[u] - P[o], ay = P[u + 1] - P[o + 1], az = P[u + 2] - P[o + 2], bx = P[v] - P[o], by = P[v + 1] - P[o + 1], bz = P[v + 2] - P[o + 2];
        if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) fan = false;
      }
      if (fan) for (let i = 1; i + 1 < n; i++) put(0, i, i + 1);
      else {
        const l = Math.hypot(nx, ny, nz) || 1, N = [nx / l, ny / l, nz / l], ax = Math.abs(N[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        let ux = N[1] * ax[2] - N[2] * ax[1], uy = N[2] * ax[0] - N[0] * ax[2], uz = N[0] * ax[1] - N[1] * ax[0];
        const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
        const vx = N[1] * uz - N[2] * uy, vy = N[2] * ux - N[0] * uz, vz = N[0] * uy - N[1] * ux;
        const flat = [];
        for (let i = 0; i < n; i++) { const q = a.fi[c0 + i] * 3; flat.push(P[q] * ux + P[q + 1] * uy + P[q + 2] * uz, P[q] * vx + P[q + 1] * vy + P[q + 2] * vz); }
        const ts = earcut(flat);
        let made = 0;
        for (let i = 0; i + 2 < ts.length && made < n - 2; i += 3, made++) put(ts[i], ts[i + 1], ts[i + 2]);
        for (; made < n - 2; made++) put(0, 1, 2);   // a degenerate face keeps its count
      }
    }
    c0 += n;
  }
  return { nt, tv, tc, tf, te, tp };
}

function triNormal(P, tv, t) {
  const a = tv[t * 3] * 3, b = tv[t * 3 + 1] * 3, c = tv[t * 3 + 2] * 3;
  const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
  return l > 0 ? [x / l, y / l, z / l] : null;
}

/** Vertices the reduction must not move (see the head of this file). */
function lockedVertices(a, T) {
  const lock = new Uint8Array(a.nv), nv = a.nv;
  // the polygon edges: key a*nv+b with a < b → {count, face, mat, flags}
  const E = new Map();
  for (let t = 0; t < T.nt; t++) for (let q = 0; q < 3; q++) {
    const f = T.te[t * 3 + q];
    const x = T.tv[t * 3 + q], y = T.tv[t * 3 + (q + 1) % 3];
    if (!T.tp[t * 3 + q] || x === y) continue;   // a diagonal made by triangulating a polygon is no edge of the model
    const lo = x < y ? x : y, hi = x < y ? y : x, key = lo * nv + hi;
    const m = a.fm ? a.fm[T.tf[t]] : -1;
    const nrm = triNormal(a.p, T.tv, t);
    const e = E.get(key);
    if (!e) E.set(key, { n: 1, m, fl: f, lo, hi, nrm });
    else { e.n++; if (e.m !== m) e.mixed = true; e.fl |= f; if (e.n === 2 && e.nrm && nrm) e.fold = e.nrm[0] * nrm[0] + e.nrm[1] * nrm[1] + e.nrm[2] * nrm[2]; }
  }
  // a flagged-sharp edge is a crease only when the two faces really fold (more than 30 degrees): an importer that flags every edge of a
  // faceted file as sharp (flat shading) describes shading, not shape, and would otherwise hold every vertex
  const COS = Math.cos((30 * Math.PI) / 180);
  for (const e of E.values()) if (e.n === 1 || e.n > 2 || e.mixed || (e.fl & 16) || ((e.fl & 8) && e.fold !== undefined && e.fold < COS)) { lock[e.lo] = 1; lock[e.hi] = 1; }
  // seams of the corner layers (UVs, custom normals, colours): the vertex's corners do not all agree
  for (const L of a.attrs || []) {
    if (L.domain !== 'corner' || !/^(uv|normal$|color$)/.test(L.name)) continue;
    const s = L.size, first = new Int32Array(nv).fill(-1);
    for (let c = 0; c < a.fi.length; c++) {
      const v = a.fi[c], f0 = first[v];
      if (f0 < 0) { first[v] = c; continue; }
      if (lock[v]) continue;
      for (let q = 0; q < s; q++) if (Math.abs(L.data[c * s + q] - L.data[f0 * s + q]) > 1e-6) { lock[v] = 1; break; }
    }
  }
  let n = 0;
  for (let v = 0; v < nv; v++) n += lock[v];
  return { lock, n };
}

function openEdges(tv, nt, nv) {
  const m = new Map();
  for (let t = 0; t < nt; t++) for (let q = 0; q < 3; q++) {
    const x = tv[t * 3 + q], y = tv[t * 3 + (q + 1) % 3];
    if (x === y) continue;
    const key = x < y ? x * nv + y : y * nv + x;
    m.set(key, (m.get(key) || 0) + 1);
  }
  let open = 0;
  for (const c of m.values()) if (c !== 2) open++;
  return open;
}

function boxOf(p, used) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const v of used) for (let k = 0; k < 3; k++) { const x = p[v * 3 + k]; if (x < b[k]) b[k] = x; if (x > b[k + 3]) b[k + 3] = x; }
  return b;
}

/**
 * One mesh (Mesh.toArrays form) down to about `target` triangles. null when it already has no more than that (or fewer than 8).
 * `after` can be above `target`: what is locked (borders, material edges, seams) and what would pinch a closed surface stays.
 */
export function reduceArrays(a, target, { cancelled = () => false } = {}) {
  const T = triangles(a);
  target = Math.max(4, Math.floor(target));
  if (T.nt <= target || T.nt < 8) return null;
  const { lock, n: locked } = lockedVertices(a, T);
  const open0 = openEdges(T.tv, T.nt, a.nv);
  const r = decimateTris(a.p, T.tv, target, { lock, manifold: true });
  if (cancelled()) return { cancelled: true };
  const nt = r.tri.length / 3, nvn = r.pos.length / 3;
  const fc = new Int32Array(nt).fill(3), fm = new Int32Array(nt), ff = new Uint8Array(nt), hf = new Uint8Array(nt * 3), vf = new Uint8Array(nvn);
  for (let j = 0; j < nt; j++) {
    const t = r.keep[j];
    if (a.fm) fm[j] = a.fm[T.tf[t]]; else fm[j] = -1;
    if (a.ff) ff[j] = a.ff[T.tf[t]];
    for (let q = 0; q < 3; q++) hf[j * 3 + q] = T.te[t * 3 + q];
  }
  if (a.vf) for (let v = 0; v < nvn; v++) vf[v] = a.vf[r.vsrc[v]];
  const attrs = (a.attrs || []).map((L) => {
    const s = L.size, Type = L.data.constructor;
    let out;
    if (L.domain === 'vertex') { out = new Type(nvn * s); for (let v = 0; v < nvn; v++) for (let q = 0; q < s; q++) out[v * s + q] = L.data[r.vsrc[v] * s + q]; }
    else if (L.domain === 'face') { out = new Type(nt * s); for (let j = 0; j < nt; j++) for (let q = 0; q < s; q++) out[j * s + q] = L.data[T.tf[r.keep[j]] * s + q]; }
    else { out = new Type(nt * 3 * s); for (let j = 0; j < nt; j++) for (let k = 0; k < 3; k++) { const c = T.tc[r.keep[j] * 3 + k]; for (let q = 0; q < s; q++) out[(j * 3 + k) * s + q] = L.data[c * s + q]; } }
    return { name: L.name, domain: L.domain, size: s, type: L.type, data: out };
  });
  const used0 = new Set(T.tv), used1 = new Set(); for (let v = 0; v < nvn; v++) used1.add(v);
  const out = { nv: nvn, nf: nt, p: r.pos, fc, fi: r.tri, fm, ff, vf, hf, paints: a.paints.slice(), attrs };
  return { arrays: out, before: T.nt, after: nt, locked, open: [open0, openEdges(r.tri, nt, nvn)], box: [boxOf(a.p, used0), boxOf(r.pos, used1)] };
}

/** compute's pool job: args {mesh (arrays), target} → reduceArrays' answer ({cancelled: true} when told to stop, null when nothing was done). */
export function reduceJob(args, ctx) {
  return reduceArrays(args.mesh, args.target, { cancelled: () => !!(ctx && ctx.cancelled && ctx.cancelled()) });
}
