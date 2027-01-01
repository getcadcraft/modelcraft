/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/pieces.js — one mesh into several, several into one (0.15). DOM-free: Node runs it as is.
 *
 *   pieceFaces(mesh)        → [[face, …], …]  the connected pieces (faces joined by shared points), in face order
 *   splitMesh(mesh, max)    → {count, meshes}  a new Mesh per piece; meshes is null when count > max (nothing built).
 *                             Loose points stay with the first piece. A mesh of one piece gives one mesh.
 *   takeFaces(mesh, faces)  → a new Mesh of just those faces (the source is left as it is)
 *   joinMeshes(list)        → one Mesh of [{mesh, m, paint}], m the column-major 4×4 that puts that mesh in the result's
 *                             frame, paint the paint its unpainted faces take (null: they stay unpainted)
 * Paint per face, UVs, colors and every other layer go with the faces; a piece keeps only the paints it uses.
 */
import { Mesh } from '../mesh.js';

/** Union-find over the points of toArrays(): → the root of every point. */
function roots(a) {
  const up = new Int32Array(a.nv);
  for (let v = 0; v < a.nv; v++) up[v] = v;
  const find = (v) => { while (up[v] !== v) { up[v] = up[up[v]]; v = up[v]; } return v; };
  for (let f = 0, c = 0; f < a.nf; c += a.fc[f], f++) {
    for (let q = 1; q < a.fc[f]; q++) { const x = find(a.fi[c]), y = find(a.fi[c + q]); if (x !== y) up[y] = x; }
  }
  for (let v = 0; v < a.nv; v++) up[v] = find(v);
  return up;
}
/** Face numbers of toArrays() grouped by piece. */
function groups(a) {
  const root = roots(a), at = new Map(), out = [];
  for (let f = 0, c = 0; f < a.nf; c += a.fc[f], f++) {
    const r = root[a.fi[c]];
    let g = at.get(r);
    if (g === undefined) { g = out.length; at.set(r, g); out.push([]); }
    out[g].push(f);
  }
  return out;
}
const liveFaces = (mesh) => { const out = []; for (let f = 0; f < mesh.nf; f++) if (!mesh.faceDead(f)) out.push(f); return out; };
export function pieceFaces(mesh) {
  const ids = liveFaces(mesh);   // toArrays numbers the living faces in this order
  return groups(mesh.toArrays()).map((g) => g.map((i) => ids[i]));
}

/** The arrays of faces `list` (toArrays numbering) of `a`; `start` = first corner of every face; `extra` = loose points to keep. */
function subset(a, start, list, extra = []) {
  const vmap = new Map(), verts = [];
  const vert = (v) => { let k = vmap.get(v); if (k === undefined) { k = verts.length; vmap.set(v, k); verts.push(v); } return k; };
  let nc = 0;
  for (const f of list) nc += a.fc[f];
  const nf = list.length, fc = new Int32Array(nf), fi = new Int32Array(nc), fm = new Int32Array(nf), ff = new Uint8Array(nf), hf = new Uint8Array(nc);
  const corners = new Int32Array(nc), paints = [], pmap = new Map();
  let k = 0;
  list.forEach((f, i) => {
    fc[i] = a.fc[f]; ff[i] = a.ff[f];
    const m = a.fm[f];
    if (m >= 0 && m < a.paints.length) { if (!pmap.has(m)) { pmap.set(m, paints.length); paints.push(a.paints[m]); } fm[i] = pmap.get(m); } else fm[i] = -1;
    for (let q = 0; q < a.fc[f]; q++, k++) { const c = start[f] + q; corners[k] = c; fi[k] = vert(a.fi[c]); hf[k] = a.hf[c]; }
  });
  for (const v of extra) vert(v);
  const nv = verts.length, p = new Float64Array(nv * 3), vf = new Uint8Array(nv);
  verts.forEach((v, i) => { p[i * 3] = a.p[v * 3]; p[i * 3 + 1] = a.p[v * 3 + 1]; p[i * 3 + 2] = a.p[v * 3 + 2]; vf[i] = a.vf[v]; });
  const attrs = a.attrs.map((L) => {
    const from = L.domain === 'vertex' ? verts : L.domain === 'face' ? list : corners, s = L.size;
    const data = new L.data.constructor(from.length * s);
    for (let i = 0; i < from.length; i++) for (let j = 0; j < s; j++) data[i * s + j] = L.data[from[i] * s + j];
    return { name: L.name, domain: L.domain, size: s, type: L.type, data };
  });
  return { nv, nf, p, fc, fi, fm, ff, vf, hf, paints, attrs };
}
function starts(a) {
  const out = new Int32Array(a.nf);
  for (let f = 0, c = 0; f < a.nf; c += a.fc[f], f++) out[f] = c;
  return out;
}

export function splitMesh(mesh, max = Infinity) {
  const a = mesh.toArrays(), g = groups(a);
  if (g.length > max) return { count: g.length, meshes: null };
  const used = new Uint8Array(a.nv), loose = [];
  for (let c = 0; c < a.fi.length; c++) used[a.fi[c]] = 1;
  for (let v = 0; v < a.nv; v++) if (!used[v]) loose.push(v);
  const start = starts(a);
  return { count: g.length, meshes: g.map((list, i) => Mesh.fromArrays(subset(a, start, list, i ? [] : loose))) };
}

export function takeFaces(mesh, faces) {
  const a = mesh.toArrays(), at = new Map(liveFaces(mesh).map((f, i) => [f, i]));
  return Mesh.fromArrays(subset(a, starts(a), faces.filter((f) => at.has(f)).map((f) => at.get(f))));
}

/** Put mesh `made` in the place of all there is in `me`, inside its edit (`made` may be `me`, as modifiers that change nothing give). */
export function replaceMesh(me, made) {
  const from = made === me ? me.clone() : made, all = [];
  for (let f = 0; f < me.nf; f++) if (!me.faceDead(f)) all.push(f);
  if (all.length) me.removeFaces(all);
  for (let v = 0; v < me.nv; v++) if (!me.vertDead(v)) me.setVertFlag(v, 1, true);   // loose points too
  me.appendMesh(from);
}

export function joinMeshes(list) {
  const parts = list.map((x) => ({ ...x, a: x.mesh.toArrays() }));
  let nv = 0, nf = 0, nc = 0;
  for (const { a } of parts) { nv += a.nv; nf += a.nf; nc += a.fi.length; }
  const p = new Float64Array(nv * 3), vf = new Uint8Array(nv), fc = new Int32Array(nf), fi = new Int32Array(nc), fm = new Int32Array(nf), ff = new Uint8Array(nf), hf = new Uint8Array(nc);
  const paints = [], pmap = new Map();
  const paint = (s) => { if (!s) return -1; if (!pmap.has(s)) { pmap.set(s, paints.length); paints.push(s); } return pmap.get(s); };
  // the layers of any part; custom normals only when every part has them (a zero normal would shade black)
  const layers = new Map();
  for (const { a } of parts) for (const L of a.attrs) if (!layers.has(L.name)) layers.set(L.name, L);
  if (!parts.every(({ a }) => a.attrs.some((L) => L.name === 'normal'))) layers.delete('normal');
  const attrs = [...layers.values()].map((L) => {
    const n = L.domain === 'vertex' ? nv : L.domain === 'face' ? nf : nc, data = new L.data.constructor(n * L.size);
    if (L.name === 'color') data.fill(1);   // an unpainted part is white, as a mesh without the layer
    return { name: L.name, domain: L.domain, size: L.size, type: L.type, data };
  });
  let v0 = 0, f0 = 0, c0 = 0;
  for (const { a, m, paint: own } of parts) {
    const det = m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
    for (let v = 0; v < a.nv; v++) {
      const x = a.p[v * 3], y = a.p[v * 3 + 1], z = a.p[v * 3 + 2], o = (v0 + v) * 3;
      p[o] = m[0] * x + m[4] * y + m[8] * z + m[12];
      p[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      p[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      vf[v0 + v] = a.vf[v];
    }
    // a mirrored part's faces are wound the other way round so they still face out: corner k is the old corner
    // (n − k) mod n, and the edge leaving it is the old edge n − 1 − k
    const from = new Int32Array(a.fi.length), edgeFrom = new Int32Array(a.fi.length);
    for (let f = 0, c = 0; f < a.nf; c += a.fc[f], f++) {
      const n = a.fc[f];
      for (let k = 0; k < n; k++) { from[c + k] = det < 0 ? c + ((n - k) % n) : c + k; edgeFrom[c + k] = det < 0 ? c + n - 1 - k : c + k; }
      fc[f0 + f] = n; ff[f0 + f] = a.ff[f];
      fm[f0 + f] = paint(a.fm[f] >= 0 ? a.paints[a.fm[f]] || own : own);
    }
    for (let c = 0; c < a.fi.length; c++) { fi[c0 + c] = a.fi[from[c]] + v0; hf[c0 + c] = a.hf[edgeFrom[c]]; }
    for (const L of a.attrs) {
      const out = attrs.find((x) => x.name === L.name);
      if (!out || out.domain !== L.domain || out.size !== L.size || out.type !== L.type) continue;
      const s = L.size;
      if (L.domain === 'vertex') out.data.set(L.data.subarray(0, a.nv * s), v0 * s);
      else if (L.domain === 'face') out.data.set(L.data.subarray(0, a.nf * s), f0 * s);
      else {
        const map = L.domain === 'edge' ? edgeFrom : from;
        for (let c = 0; c < a.fi.length; c++) for (let j = 0; j < s; j++) out.data[(c0 + c) * s + j] = L.data[map[c] * s + j];
        if (L.name === 'normal') turnNormals(out.data, c0, a.fi.length, m, det);
      }
    }
    v0 += a.nv; f0 += a.nf; c0 += a.fi.length;
  }
  return Mesh.fromArrays({ nv, nf, p, fc, fi, fm, ff, vf, hf, paints, attrs });
}
/** Custom normals by the inverse transpose of the matrix's 3×3 part (its cofactors, signed by the determinant). */
function turnNormals(data, c0, n, m, det) {
  const s = det < 0 ? -1 : 1;
  const c = [m[5] * m[10] - m[9] * m[6], m[9] * m[2] - m[1] * m[10], m[1] * m[6] - m[5] * m[2],
    m[8] * m[6] - m[4] * m[10], m[0] * m[10] - m[8] * m[2], m[4] * m[2] - m[0] * m[6],
    m[4] * m[9] - m[8] * m[5], m[8] * m[1] - m[0] * m[9], m[0] * m[5] - m[4] * m[1]];
  for (let i = c0; i < c0 + n; i++) {
    const x = data[i * 3], y = data[i * 3 + 1], z = data[i * 3 + 2];
    const u = s * (c[0] * x + c[3] * y + c[6] * z), v = s * (c[1] * x + c[4] * y + c[7] * z), w = s * (c[2] * x + c[5] * y + c[8] * z);
    const l = Math.hypot(u, v, w) || 1;
    data[i * 3] = u / l; data[i * 3 + 1] = v / l; data[i * 3 + 2] = w / l;
  }
}
