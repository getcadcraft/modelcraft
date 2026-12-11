/* SPDX-License-Identifier: Apache-2.0 */
/**
 * swept-solid.js — Swept solid (0.14 MW.122): the space a closed solid passes through when it is slid along a straight line or
 * turned about an axis, as one faceted solid. No DOM; the work is done by manifold-3d (the module `M` is handed in). The mesh
 * is a list of triangles [[p, p, p] …] where the solid stands, lengths in the model's own unit (metres in ModelCraft).
 *
 *   slideSolid(M, tris, d)  → {ok: true, tris, volume} | {ok: false, code}
 *     The union of the solid, the solid moved by d, and for every triangle that faces the way of travel the convex hull of the
 *     triangle and its moved copy. (A point swept from inside the solid to outside it left through such a face, so the other
 *     faces add nothing.) For the facets this is the whole swept space.
 *   turnSolid(M, tris, axisPoint, axisDir, angleDeg, {maxGap = 1e-4})  → {ok: true, tris, volume, steps, gap, outside}
 *     | {ok: false, code}
 *     The angle is cut into `steps` equal steps, as few as keep the sagitta r_max·(1 − cos(step/2)) at most maxGap (capped at
 *     TURN_MAX_STEPS; `gap` is the sagitta really reached). One step is built (the solid at its start and end, and the hull of
 *     each forward-moving piece of a face at those two positions), then turned copies of it are unioned, doubling.
 *     The result is at most `gap` INSIDE the true swept space. The hull of a wide piece also reaches OUTSIDE it, by at most
 *     gap + step·w/4 (w the piece's width seen along the axis), so faces are halved until w ≤ 4·gap/step: `outside` is the
 *     bound really reached (2·gap or less, unless TURN_MAX_PIECES made the pieces wider).
 *   Codes: not-solid · zero-slide · zero-turn · axis (no direction) · too-fine (over SWEEP_MAX_TRIS triangles) · bad ·
 *     failed (the result did not close, or came out smaller than the solid).
 * The output corners are put on a 1 µm grid and slivers are tidied away (a corner moves a few µm at most). manifold-3d takes the solid's own corners as 32-bit floats, relative to a point
 * near it (slide) or on the axis (turn), so the error is about 6e-8 of that distance.
 */
import { geometryFromMesh, softenEdges, solidInfo, faceTris } from './model.js';
import { Mesh } from './mesh.js';
import { solidFromTris, SOLID_MAX_FACES } from './print-solid.js';

export const SWEEP_MAX_TRIS = 60000;
export const TURN_MAX_STEPS = 360;
export const TURN_MAX_PIECES = 60000;
const STEP_MAX_DEG = 45;     // never coarser than this, however large the allowed gap
const BATCH = 400;
const SHORT = 4e-6;          // edges shorter than this are taken out of the result (see tidy)
const FLAT = 1e-6;           // and triangles flatter than this
const THIN = 3e-12;          // m²: twice the area under which the model reads a triangle as nothing, with room to spare
const GRID = 2 ** 23;        // corners and travel on a binary grid (0.12 µm), so a corner plus the travel is a number held without rounding

const signedVolume = (tris, o = [0, 0, 0]) => {
  let v = 0;
  for (const t of tris) {
    const ax = t[0][0] - o[0], ay = t[0][1] - o[1], az = t[0][2] - o[2];
    const bx = t[1][0] - o[0], by = t[1][1] - o[1], bz = t[1][2] - o[2];
    const cx = t[2][0] - o[0], cy = t[2][1] - o[1], cz = t[2][2] - o[2];
    v += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return v;
};

/** Is every edge shared by exactly two triangles, once each way? (corners compared on the 1 µm grid) */
export function isClosed(tris) {
  const id = new Map(), edges = new Set();
  const vid = (p) => { const k = Math.round(p[0] * 1e6) + ',' + Math.round(p[1] * 1e6) + ',' + Math.round(p[2] * 1e6); let i = id.get(k); if (i === undefined) { i = id.size; id.set(k, i); } return i; };
  for (const t of tris) {
    const v = [vid(t[0]), vid(t[1]), vid(t[2])];
    for (let i = 0; i < 3; i++) {
      const a = v[i], b = v[(i + 1) % 3], k = a + '>' + b;
      if (a === b || edges.has(k)) return false;
      edges.add(k);
    }
  }
  for (const k of edges) { const [a, b] = k.split('>'); if (!edges.has(b + '>' + a)) return false; }
  return tris.length > 0;
}

/** manifold-3d takes a mesh's corners as 32-bit floats: the hulls must use the very same numbers, or the union leaves
 *  hair-thin walls between the solid and what it passes through. */
const single = (p) => p.map((x) => Math.fround(Math.round(x * GRID) / GRID));

function toManifold(M, tris) {
  const key = new Map(), verts = [], idx = [];
  const vid = (p) => {
    const k = Math.round(p[0] * 1e7) + ',' + Math.round(p[1] * 1e7) + ',' + Math.round(p[2] * 1e7);   // weld to 0.1 µm
    let i = key.get(k);
    if (i === undefined) { i = verts.length / 3; key.set(k, i); verts.push(p[0], p[1], p[2]); }
    return i;
  };
  for (const t of tris) {
    const a = vid(t[0]), b = vid(t[1]), c = vid(t[2]);
    if (a !== b && b !== c && a !== c) idx.push(a, b, c);
  }
  if (!idx.length) return null;
  const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(idx) });
  mesh.merge();
  let man;
  try { man = new M.Manifold(mesh); } catch { return null; }   // throws on an open or crossed mesh
  if (man.status() !== 'NoError' || man.isEmpty()) { man.delete?.(); return null; }
  return man;
}

const meshTris = (man) => {
  const g = man.getMesh(), P = (i) => [g.vertProperties[i * g.numProp], g.vertProperties[i * g.numProp + 1], g.vertProperties[i * g.numProp + 2]];
  const out = [];
  for (let i = 0; i < g.triVerts.length; i += 3) out.push([P(g.triVerts[i]), P(g.triVerts[i + 1]), P(g.triVerts[i + 2])]);
  return out;
};

/** Unions the parts BATCH at a time, so tens of thousands of small hulls stay workable. */
function makeUnion(M, made) {
  const done = [];
  let pending = [];
  const flush = () => {
    if (!pending.length) return;
    const u = M.Manifold.union(pending); made.push(u); done.push(u);
    for (const p of pending) if (p !== u) { p.delete?.(); made.splice(made.indexOf(p), 1); }
    pending = [];
  };
  return {
    add(m) { made.push(m); pending.push(m); if (pending.length >= BATCH) flush(); },
    result() { flush(); const u = M.Manifold.union(done); made.push(u); return u; },
  };
}

/** Common guards, then the triangles turned right side out. → {tris, volume} | {code} */
function ready(tris) {
  if (!Array.isArray(tris) || !tris.length) return { code: 'not-solid' };
  if (tris.length > SWEEP_MAX_TRIS) return { code: 'too-fine' };
  if (tris.some((t) => t.some((p) => !(Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]))))) return { code: 'bad' };
  const v = signedVolume(tris, tris[0][0]);
  if (!(Math.abs(v) > 0)) return { code: 'not-solid' };
  return { tris: v < 0 ? tris.map((t) => [t[0], t[2], t[1]]) : tris, volume: Math.abs(v) };   // a mirrored copy comes inside out
}

/*
 * manifold-3d hands back a surface that is closed by its vertex NUMBERS: two sheets may touch (two numbers, one place).
 * Joining corners by position would pinch such a place into something the model cannot call a solid, so the numbering is
 * kept to the end: T is a list of [i, j, k] into the corners P.
 */

/** Edges shorter than SHORT are collapsed and triangles flatter than FLAT flipped, only where the surface stays closed. */
function tidy(P, T) {
  const at = P.map(() => new Set());
  T.forEach((t, k) => { for (const v of t) at[v].add(k); });
  const d2 = (a, b) => (P[a][0] - P[b][0]) ** 2 + (P[a][1] - P[b][1]) ** 2 + (P[a][2] - P[b][2]) ** 2;
  const around = (v) => { const n = new Set(); for (const k of at[v]) for (const w of T[k]) if (w !== v) n.add(w); return n; };
  const collapse = (u, v) => {   // v goes onto u
    const both = [...at[v]].filter((k) => T[k].includes(u));
    if (both.length !== 2) return false;
    const nu = around(u);
    let shared = 0;
    for (const w of around(v)) if (nu.has(w)) shared++;
    if (shared !== 2) return false;
    for (const k of both) { for (const x of T[k]) at[x].delete(k); T[k] = null; }
    for (const k of at[v]) { T[k][T[k].indexOf(v)] = u; at[u].add(k); }
    at[v].clear();
    return true;
  };
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let k = 0; k < T.length; k++) {
      for (let i = 0; i < 3 && T[k]; i++) {
        const a = T[k][i], b = T[k][(i + 1) % 3];
        if (d2(a, b) < SHORT * SHORT && (collapse(a, b) || collapse(b, a))) changed = true;
      }
      if (!T[k]) continue;
      let e = 0;
      for (let i = 1; i < 3; i++) if (d2(T[k][i], T[k][(i + 1) % 3]) > d2(T[k][e], T[k][(e + 1) % 3])) e = i;
      const a = T[k][e], b = T[k][(e + 1) % 3], c = T[k][(e + 2) % 3];
      const ux = P[b][0] - P[a][0], uy = P[b][1] - P[a][1], uz = P[b][2] - P[a][2], vx = P[c][0] - P[a][0], vy = P[c][1] - P[a][1], vz = P[c][2] - P[a][2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > FLAT * Math.sqrt(d2(a, b))) continue;
      const other = [...at[a]].filter((j) => j !== k && T[j].includes(b));
      if (other.length !== 1) continue;
      const j = other[0], d = T[j].find((v) => v !== a && v !== b);
      if (d === c || around(c).has(d)) continue;
      for (const v of T[k]) at[v].delete(k);
      for (const v of T[j]) at[v].delete(j);
      T[k] = [a, d, c]; T[j] = [d, b, c];
      for (const x of [k, j]) for (const v of T[x]) at[v].add(x);
      changed = true;
    }
    if (!changed) break;
  }
  return T.filter(Boolean);
}

/** Without the shells thinner than a micrometre (slivers a union of many touching pieces can leave inside or beside it). */
function solidShells(P, T) {
  const up = P.map((_, i) => i);
  const find = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
  for (const t of T) { up[find(t[1])] = find(t[0]); up[find(t[2])] = find(t[0]); }
  const shells = new Map();
  for (const t of T) {
    const k = find(t[0]);
    let s = shells.get(k);
    if (!s) shells.set(k, s = { T: [], area: 0, o: P[t[0]] });
    const a = P[t[0]], b = P[t[1]], c = P[t[2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    s.area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    s.T.push(t);
  }
  const out = [];
  for (const s of shells.values()) if (Math.abs(signedVolume(s.T.map((t) => t.map((i) => P[i])), s.o)) > s.area * 1e-6) for (const t of s.T) out.push(t);
  return out;
}

/** Corners on the 1 µm grid, no two in one place: where sheets touch, a corner steps a micrometre or two into its own side. */
function apart(P, T) {
  const n = P.map(() => [0, 0, 0]), used = new Uint8Array(P.length);
  for (const t of T) {
    const a = P[t[0]], b = P[t[1]], c = P[t[2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of t) { used[i] = 1; n[i][0] += f[0]; n[i][1] += f[1]; n[i][2] += f[2]; }
  }
  const taken = new Set(), out = new Array(P.length);
  const grid = (p) => p.map((x) => Math.round(x * 1e6) / 1e6);
  for (let i = 0; i < P.length; i++) {
    if (!used[i]) continue;
    let q = grid(P[i]);
    const len = Math.hypot(...n[i]), dir = len > 0 ? n[i].map((x) => -x / len) : [1, 0, 0];
    for (let k = 1; taken.has(q.join()); k++) q = grid(P[i].map((x, j) => x + dir[j] * k * 1.8e-6 + (k > 8 && j === k % 3 ? (k - 8) * 1e-6 : 0)));
    taken.add(q.join());
    out[i] = q;
  }
  return out;
}

/** No triangle without area (the model reads such a face as nothing, which opens the solid): its middle corner steps aside. */
function widen(Q, T) {
  const used = new Set();
  for (const t of T) for (const i of t) used.add(Q[i].join());
  for (let pass = 0; pass < 6; pass++) {
    let flat = 0;
    for (const t of T) {
      const a = Q[t[0]], b = Q[t[1]], c = Q[t[2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > THIN) continue;
      flat++;
      let e = 0, w = -1;
      for (let i = 0; i < 3; i++) { const p = Q[t[i]], q = Q[t[(i + 1) % 3]], x = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (x > w) { w = x; e = i; } }
      const p = Q[t[e]], q = Q[t[(e + 1) % 3]], m = t[(e + 2) % 3], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      // a step at right angles to the long side
      const k = pass % 3, ax = [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0];
      let n = [d[1] * ax[2] - d[2] * ax[1], d[2] * ax[0] - d[0] * ax[2], d[0] * ax[1] - d[1] * ax[0]];
      if (!(Math.hypot(...n) > 1e-3 * w)) n = [d[1], d[2], d[0]].map((x, i) => x - d[i] * (d[0] * d[1] + d[1] * d[2] + d[2] * d[0]) / (w * w));
      const len = Math.hypot(...n) || 1, step = Math.max(1.5e-6, 2 * THIN / w) * (pass + 1);
      const moved = Q[m].map((x, i) => Math.round((x + n[i] / len * step) * 1e6) / 1e6);
      if (used.has(moved.join())) continue;
      used.add(moved.join());
      Q[m] = moved;
    }
    if (!flat) break;
  }
}

/**
 * The union as triangles in model space (`back` takes a local corner there), checked. Corners of the triangles that are
 * joined are the very same array, so who is joined to whom does not depend on comparing positions.
 */
function finish(man, back, own) {
  const g = man.getMesh(), P = [];
  for (let i = 0; i < g.vertProperties.length; i += g.numProp) P.push(back([g.vertProperties[i], g.vertProperties[i + 1], g.vertProperties[i + 2]]));
  const join = new Int32Array(P.length).map((_, i) => i);
  if (g.mergeFromVert) for (let i = 0; i < g.mergeFromVert.length; i++) join[g.mergeFromVert[i]] = g.mergeToVert[i];
  let T = [];
  for (let i = 0; i < g.triVerts.length; i += 3) T.push([join[g.triVerts[i]], join[g.triVerts[i + 1]], join[g.triVerts[i + 2]]]);
  T = solidShells(P, tidy(P, T));
  const Q = apart(P, T);
  widen(Q, T);
  const tris = T.map((t) => [Q[t[0]], Q[t[1]], Q[t[2]]]);
  if (!tris.length || !isClosed(tris)) return { ok: false, code: 'failed' };
  const volume = signedVolume(tris, tris[0][0]);
  if (!(volume >= own * (1 - 1e-3))) return { ok: false, code: 'failed' };
  return { ok: true, tris, volume };
}

export function slideSolid(M, input, travel) {
  if (!Array.isArray(travel) || travel.length !== 3 || !travel.every(Number.isFinite)) return { ok: false, code: 'bad' };
  const d = single(travel);
  const len = Math.hypot(d[0], d[1], d[2]);
  if (!(len > 1e-6)) return { ok: false, code: 'zero-slide' };
  const r = ready(input);
  if (r.code) return { ok: false, code: r.code };
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of r.tris) for (const p of t) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  const o = lo.map((v, k) => (v + hi[k]) / 2);
  const local = r.tris.map((t) => t.map((p) => single([p[0] - o[0], p[1] - o[1], p[2] - o[2]])));
  const made = [];
  try {
    const A = toManifold(M, local);
    if (!A) return { ok: false, code: 'not-solid' };
    made.push(A);
    const U = makeUnion(M, made);
    const own = A.volume();
    for (const [a, b, c] of local) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const along = nx * d[0] + ny * d[1] + nz * d[2];
      if (!(along > 1e-9 * Math.hypot(nx, ny, nz) * len)) continue;   // faces back, or the prism would be flat
      U.add(M.Manifold.hull([a, b, c, ...[a, b, c].map((p) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]])]));
    }
    const moved = A.translate(d); made.push(moved);
    const all = M.Manifold.union([A, moved, U.result()]); made.push(all);
    return finish(all, (p) => [o[0] + p[0], o[1] + p[1], o[2] + p[2]], own);
  } finally {
    for (const m of made) m.delete?.();
  }
}

/**
 * A frame with the axis as Z: for X, Y and Z a renaming of coordinates (exact), else a right-handed basis.
 * → {to(p) → local, back(q) → model}
 */
function axisFrame(o, dir) {
  const len = Math.hypot(...dir), k = dir.map((x) => x / len);
  let e = null;
  for (let i = 0; i < 3; i++) if (dir[(i + 1) % 3] === 0 && dir[(i + 2) % 3] === 0) e = i;
  let u, v, w;
  if (e !== null) {
    const unit = (i, s = 1) => [0, 1, 2].map((j) => (j === i ? s : 0));
    const s = Math.sign(dir[e]);
    w = unit(e, s); u = unit((e + 1) % 3); v = unit((e + 2) % 3, s);
  } else {
    w = k;
    const a = Math.abs(w[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const c = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const x = c(a, w), n = Math.hypot(...x);
    u = x.map((q) => q / n); v = c(w, u);
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return {
    to: (p) => { const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; return [dot(q, u), dot(q, v), dot(q, w)]; },
    back: (q) => [0, 1, 2].map((i) => o[i] + q[0] * u[i] + q[1] * v[i] + q[2] * w[i]),
  };
}

/** The steps a turn is cut into: → {steps, gap} (gap = r·(1 − cos(step/2)), written so that small angles keep their digits). */
export function turnSteps(rMax, angleDeg, maxGap) {
  const a = Math.min(360, Math.abs(angleDeg)) * Math.PI / 180;
  let steps = Math.ceil(a / (STEP_MAX_DEG * Math.PI / 180) - 1e-9);
  if (rMax > 0 && maxGap < 2 * rMax) steps = Math.max(steps, Math.ceil(a / (4 * Math.asin(Math.sqrt(maxGap / (2 * rMax)))) - 1e-9));
  steps = Math.max(1, Math.min(TURN_MAX_STEPS, steps));
  const s = Math.sin(a / steps / 4);
  return { steps, gap: 2 * rMax * s * s };
}

/** The part of a triangle where the surface moves outward (w >= 0, w linear over it): a polygon of 0, 3 or 4 corners. */
function forwardPart(t, w) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, a = t[i], b = t[j], wa = w[i], wb = w[j];
    if (wa >= 0) out.push(a);
    if ((wa > 0 && wb < 0) || (wa < 0 && wb > 0)) { const s = wa / (wa - wb); out.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]); }
  }
  return out;
}

/** Halves the widest side (seen along Z) until no side is wider than `max`; null when that takes over `cap` pieces. */
function cutNarrow(tris, max, cap) {
  const out = [], stack = [...tris], m2 = max * max;
  let widest = 0;
  while (stack.length) {
    const t = stack.pop();
    let k = 0, w = -1;
    for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3], x = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
      if (x > w) { w = x; k = i; }
    }
    if (w <= m2) { out.push(t); if (w > widest) widest = w; } else {
      const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], h = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      stack.push([a, h, c], [h, b, c]);
    }
    if (out.length + stack.length > cap) return null;
  }
  return { pieces: out, widest: Math.sqrt(widest) };
}

export function turnSolid(M, input, axisPoint, axisDir, angleDeg, { maxGap = 1e-4 } = {}) {
  const vec = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  if (!vec(axisPoint) || !vec(axisDir) || !Number.isFinite(angleDeg) || !(maxGap > 0)) return { ok: false, code: 'bad' };
  if (!(Math.hypot(...axisDir) > 1e-9)) return { ok: false, code: 'axis' };
  if (!(Math.abs(angleDeg) > 1e-6)) return { ok: false, code: 'zero-turn' };
  const r = ready(input);
  if (r.code) return { ok: false, code: r.code };
  const F = axisFrame(axisPoint, axisDir);
  const local = r.tris.map((t) => t.map((p) => single(F.to(p))));
  let rMax = 0;
  for (const t of local) for (const p of t) rMax = Math.max(rMax, Math.hypot(p[0], p[1]));
  const angle = Math.sign(angleDeg) * Math.min(360, Math.abs(angleDeg));
  const { steps, gap } = turnSteps(rMax, angle, maxGap);
  const th = angle / steps * Math.PI / 180, co = Math.cos(th), si = Math.sin(th), way = Math.sign(angle);
  const rot = (p) => [p[0] * co - p[1] * si, p[0] * si + p[1] * co, p[2]];
  const turned = (m, k) => { const a = th * k, c = Math.cos(a), s = Math.sin(a); return m.transform([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const made = [];
  const keep = (m) => { made.push(m); return m; };
  try {
    const A = toManifold(M, local);
    if (!A) return { ok: false, code: 'not-solid' };
    keep(A);
    const own = A.volume();
    const U = makeUnion(M, made);
    const front = [];
    for (const t of local) {
      const [a, b, c] = t;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      // how fast each corner moves outward through the face, per radian: n · (k × p)
      const eps = 1e-9 * Math.hypot(nx, ny, nz) * rMax;
      const w = t.map((p) => { const x = way * (ny * p[0] - nx * p[1]); return Math.abs(x) <= eps ? 0 : x; });
      if (!(Math.max(...w) > 0)) continue;   // faces back, or slides within itself
      const poly = forwardPart(t, w);
      for (let i = 1; i + 1 < poly.length; i++) front.push([poly[0], poly[i], poly[i + 1]]);
    }
    let wide = 4 * gap / Math.abs(th), cut = null;
    while (!(cut = cutNarrow(front, wide, Math.max(TURN_MAX_PIECES, 4 * front.length)))) wide *= 1.5;
    for (const t of cut.pieces) U.add(M.Manifold.hull([...t, ...t.map(rot)]));
    const outside = gap + Math.abs(th) * cut.widest / 4;
    // one step: the solid at its start and its end, and what the faces pass through in between
    let block = keep(M.Manifold.union([A, keep(turned(A, 1)), U.result()]));
    let acc = null, done = 0;
    for (let n = steps, m = 1; n > 0; n = Math.floor(n / 2), m *= 2) {   // block covers m steps
      if (n % 2) {
        const part = done ? keep(turned(block, done)) : block;
        acc = acc ? keep(acc.add(part)) : part;
        done += m;
      }
      if (n > 1) block = keep(block.add(keep(turned(block, m))));
    }
    const res = finish(acc, F.back, own);
    return res.ok ? { ...res, steps, gap, outside } : res;
  } finally {
    for (const m of made) m.delete?.();
  }
}

/**
 * The swept triangles as a solid of the model (a group of faces, not placed), inside model.change; null when the model
 * cannot hold it as one (too big). Flat sides become single faces where that keeps the solid closed; otherwise the
 * triangles are kept as they are, joined as the engine joined them, with the flat joins smoothed over.
 */
export function keepSolid(model, tris, name) {
  const want = signedVolume(tris, tris[0][0]);
  // closed as the next tool will read it (every face in triangles), not only by its edges
  const good = (d) => {
    const info = solidInfo(d);
    if (!info.closed || !(Math.abs(info.volume - want) <= want * 1e-3)) return false;
    const read = [];
    for (const f of d.faces.values()) for (const t of faceTris(d, f)) read.push(t.map((v) => d.verts.get(v)));
    return isClosed(read);
  };
  const r = solidFromTris(model, tris, name);
  if (r.def) { if (good(r.def)) return r.def; model.defs.delete(r.def.id); }
  if (tris.length > SOLID_MAX_FACES) return null;
  const id = new Map(), points = [];
  const faces = tris.map((t) => t.map((p) => { let i = id.get(p); if (i === undefined) { i = points.length; id.set(p, i); points.push(p); } return i; }));
  const d = model.newDef('group', name);
  geometryFromMesh(Mesh.fromLists(points, faces), d);
  if (!good(d)) { model.defs.delete(d.id); return null; }
  softenEdges(d, [...d.edges.keys()], 30);
  return d;
}
