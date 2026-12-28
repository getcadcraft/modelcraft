/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mold-solid.js — Mold from a solid (0.14 MW.457): the two halves of a mold round a closed solid, with keys, a pour hole and
 * vents, or an open pouring frame for silicone. No DOM; our own design. Booleans by manifold-3d (the module `M` is handed in,
 * as wood-joint.js does). Lengths in the model's own unit (metres in ModelCraft); triangles are [[p, p, p] …], counter-clockwise
 * seen from outside; all maths in 64-bit, only the booleans use 32-bit floats near a frame centred on the solid.
 *
 *   MOLD_DEFAULTS                            every option below and its default (metres)
 *   SHRINK_MATERIALS                         [{id, percent, source: 'not-checked'}] starting points; a typed value always wins
 *   pullFrame(dir, c)                        → {u, v, w, c}: w = dir (unit), u × v = w
 *   undercuts(tris, dir, s)                  → {area, upper, lower, pieces [{tri, red, side}]}: the area (model unit²) of faces that
 *                                              point against the half that must release them, split at the plane dir·p = s
 *   sectionArea(tris, dir, s)                → area of the cut of the closed solid by the plane dir·p = s
 *   bestPlane(tris, dir, {samples})          → s: the largest cross-section along dir (nearest the middle when equal)
 *   stampAndDie(M, tris, o)                  → a stamp and its die (0.16 MW.1172): see the function; with stampStep, stampGrid
 *                                              (the triangle count of a step) and stampUndercuts(tris, dir)
 *   makeMold(M, tris, o)                     → {ok, lower, upper, stats, notes} | {ok: false, code}; lower/upper are triangles
 *       o: dir [x,y,z] (pull, default up), s (plane, default bestPlane), wall, shrink (percent), key 'cone'|'round'|'none',
 *          keyR, keyH, gap, pourD, vent 'top'|'local'|'none' (or points: [[x,y,z] …] model coordinates), ventD,
 *          pour 'u+'|'u-'|'v+'|'v-'|'top' (u, v: the frame's horizontal axes), layout 'open'|'place'
 *       stats: block (volume), cavity (volume of the scaled solid), lowerVolume, upperVolume, keys (made), keysWanted, plane (s),
 *              size [x, y, z] of the block, shrink
 *       notes: 'keys-fewer' (some corner had no room) | 'keys-none' | 'no-hole-start' (the pour line misses the solid)
 *       codes: open (not a closed solid) · empty · bad · split (a half is empty: the plane misses the solid)
 *   pouringFrame(M, tris, o)                 → {ok, tris, stats: {inner, outer, volume (silicone), solid}} | {ok: false, code}
 *       o: dir, wall, floor, clearance
 */

import { meshDef, solidInfo, softenEdges } from './model.js';
import { solidFromTris } from './print-solid.js';

export const MOLD_DEFAULTS = Object.freeze({
  dir: [0, 0, 1], wall: 0.006, shrink: 0, key: 'cone', keyR: 0.003, keyH: 0.0045, gap: 0.0003,
  pourD: 0.008, ventD: 0.003, vent: 'top', pour: 'u+', layout: 'open', floor: 0.005, clearance: 0.005, segments: 32,
});

/** Shrink percent per material: starting points only, none checked against a public table. A typed percent always wins. */
export const SHRINK_MATERIALS = Object.freeze([
  { id: 'none', percent: 0, source: 'not-checked' },
  { id: 'silicone', percent: 0.2, source: 'not-checked' },
  { id: 'resin-pu', percent: 0.3, source: 'not-checked' },
  { id: 'resin-epoxy', percent: 0.2, source: 'not-checked' },
  { id: 'plaster', percent: 0.1, source: 'not-checked' },
  { id: 'wax', percent: 1, source: 'not-checked' },
  { id: 'pla-print', percent: 0.3, source: 'not-checked' },
  { id: 'abs-print', percent: 0.8, source: 'not-checked' },
]);

const grid = (x) => Math.round(x * 1e6) / 1e6;   // the 1 µm grid of the solids tools: equal corners stay equal
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1]; };
const plain = (tris) => tris.map((x) => (Array.isArray(x) ? x : x.p));
// the round channels start turned a little, so their corners never lie along a meridian of a turned solid (the booleans make a bad mesh there)
const TURN = 5.7;
const EPS_N = 1e-4;   // a face this close to parallel with the pull is not an undercut

function bounds(tris) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const tri of tris) for (const p of tri) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  return { lo, hi };
}

export function pullFrame(dir, c = [0, 0, 0]) {
  const w = unit(dir);
  const a = Math.abs(w[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = unit(cross(a, w));   // horizontal-ish, perpendicular to w
  const v = cross(w, u);         // u × v = w
  return { u, v, w, c };
}
const toF = (F, p) => { const d = sub(p, F.c); return [dot(d, F.u), dot(d, F.v), dot(d, F.w)]; };
const fromF = (F, q) => [F.c[0] + q[0] * F.u[0] + q[1] * F.v[0] + q[2] * F.w[0], F.c[1] + q[0] * F.u[1] + q[1] * F.v[1] + q[2] * F.w[1], F.c[2] + q[0] * F.u[2] + q[1] * F.v[2] + q[2] * F.w[2]];

// ---------------------------------------------------------------- undercuts

/** Clip a triangle at dir·p = s: [{tri, side: 1 above | -1 below}] (up to three pieces). */
function clipAt(tri, w, s) {
  const d = tri.map((p) => { const x = dot(p, w) - s; return Math.abs(x) < 1e-10 ? 0 : x; });   // a corner within 0.1 nm is on the plane
  if (d.every((x) => x >= 0)) return [{ tri, side: 1 }];
  if (d.every((x) => x <= 0)) return [{ tri, side: -1 }];
  const out = [];
  // walk the outline: the polygon above and the polygon below
  const up = [], dn = [];
  for (let i = 0; i < 3; i++) {
    const a = tri[i], b = tri[(i + 1) % 3], da = d[i], db = d[(i + 1) % 3];
    (da >= 0 ? up : dn).push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      up.push(q); dn.push(q);
    }
  }
  for (const [poly, side] of [[up, 1], [dn, -1]]) for (let i = 1; i + 1 < poly.length; i++) out.push({ tri: [poly[0], poly[i], poly[i + 1]], side });
  return out;
}

export function undercuts(trisIn, dir, s) {
  const tris = plain(trisIn), w = unit(dir);
  let upper = 0, lower = 0;
  const pieces = [];
  for (const tri of tris) {
    for (const { tri: pc, side } of clipAt(tri, w, s)) {
      const c = cross(sub(pc[1], pc[0]), sub(pc[2], pc[0])), a2 = Math.hypot(c[0], c[1], c[2]);
      if (a2 < 1e-24) continue;
      const nw = dot(c, w) / a2;   // the face's normal along the pull
      // the half above leaves along +w: a face turned against it (nw < 0) is caught; below leaves along -w
      const red = side > 0 ? nw < -EPS_N : nw > EPS_N;
      if (red) { if (side > 0) upper += a2 / 2; else lower += a2 / 2; }
      pieces.push({ tri: pc, red, side });
    }
  }
  return { area: upper + lower, upper, lower, pieces };
}

export function sectionArea(trisIn, dir, s) {
  const tris = plain(trisIn), F = pullFrame(dir, [0, 0, 0]);
  let a = 0;
  for (const tri of tris) {
    const d = tri.map((p) => dot(p, F.w) - s), up = d.map((x) => x >= 0), n = up.filter(Boolean).length;
    if (n === 0 || n === 3) continue;
    const pts = [];   // the entry and the exit point, in walking order
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (up[i] !== up[j]) {
        const t = d[i] / (d[i] - d[j]), p = tri[i], q = tri[j];
        pts.push({ up: up[j], x: dot([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], F.u), y: dot([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], F.v) });
      }
    }
    if (pts.length !== 2) continue;
    const [e, x] = pts[0].up ? [pts[0], pts[1]] : [pts[1], pts[0]];   // from the point where the outline goes up to the one where it goes down
    a += (e.x * x.y - x.x * e.y) / 2;
  }
  return Math.abs(a);
}

export function bestPlane(trisIn, dir, { samples = 41, vertexCap = 300 } = {}) {
  const tris = plain(trisIn), w = unit(dir);
  let lo = Infinity, hi = -Infinity;
  const heights = new Map();   // rounded height → the exact height of one corner, so a cut goes through the ring, not 1e-8 beside it
  for (const tri of tris) for (const p of tri) { const x = dot(p, w); if (x < lo) lo = x; if (x > hi) hi = x; heights.set(Math.round(x * 1e7), x); }
  if (!(hi > lo)) return lo;
  const mid = (lo + hi) / 2, size = hi - lo;
  // the cut through a ring of corners is the widest of a faceted round shape: try the corner heights as well as an even spread
  const cands = [];
  for (let i = 0; i < samples; i++) cands.push(lo + size * (i + 0.5) / samples);
  const inner = [...heights.values()].filter((h) => h > lo + size * 1e-6 && h < hi - size * 1e-6).sort((a, b) => a - b);
  const stride = Math.max(1, Math.ceil(inner.length / vertexCap));
  inner.forEach((h, i) => { if (i % stride === 0) cands.push(h); });
  let best = null;
  for (const s of cands) {
    const a = sectionArea(tris, w, s);
    if (!best || a > best.a * (1 + 1e-6) || (a >= best.a * (1 - 1e-6) && Math.abs(s - mid) < Math.abs(best.s - mid))) best = { s, a };
  }
  return best.s;
}

// ---------------------------------------------------------------- manifold helpers (a frame centred on the solid)

function toManifold(M, tris) {
  const key = new Map(), verts = [], idx = [];
  const vid = (p) => {
    const k = p.map((x) => Math.round(x * 1e7)).join(',');
    let i = key.get(k);
    if (i === undefined) { i = verts.length / 3; key.set(k, i); verts.push(p[0], p[1], p[2]); }
    return i;
  };
  for (const tri of tris) { const a = vid(tri[0]), b = vid(tri[1]), c = vid(tri[2]); if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  try {
    const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(idx) });
    mesh.merge();
    const man = new M.Manifold(mesh);
    if (man.status() !== 'NoError' || man.isEmpty()) { man.delete?.(); return null; }
    return man;
  } catch { return null; }   // manifold throws on a mesh that is not closed
}
const trisOf = (m) => {
  if (m.isEmpty()) return [];
  const g = m.getMesh(), out = [], P = (i) => [g.vertProperties[i * g.numProp], g.vertProperties[i * g.numProp + 1], g.vertProperties[i * g.numProp + 2]];
  for (let i = 0; i < g.triVerts.length; i += 3) out.push([P(g.triVerts[i]), P(g.triVerts[i + 1]), P(g.triVerts[i + 2])]);
  return out;
};
const vol6 = (tris) => {
  if (!tris.length) return 0;
  const o = tris[0][0];
  let v = 0;
  for (const t of tris) { const a = sub(t[0], o), b = sub(t[1], o), c = sub(t[2], o); v += dot(a, cross(b, c)); }
  return v / 6;
};
const box = (M, lo, hi) => M.Manifold.cube([hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], false).translate(lo);
const cylZ = (M, r0, r1, z0, z1, seg) => M.Manifold.cylinder(z1 - z0, r0, r1, seg).translate([0, 0, z0]);
const volumeOf = (m) => (m.isEmpty() ? 0 : m.volume());

/** The distances t (along d from o) where a line crosses the closed triangles, largest first. */
function crossings(tris, o, d) {
  const out = [];
  for (const [a, b, c] of tris) {
    const e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
    if (Math.abs(det) < 1e-18) continue;
    const s = sub(o, a), u = dot(s, h) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(s, e1), v = dot(d, q) / det;
    if (v < 0 || u + v > 1) continue;
    out.push(dot(e2, q) / det);
  }
  return out.sort((x, y) => y - x);
}

/** The highest point of the solid: the middle of the top when it is flat (the vertices within 1 nm of the highest). */
function highest(tris) {
  let z = -Infinity;
  for (const t of tris) for (const p of t) if (p[2] > z) z = p[2];
  let n = 0, x = 0, y = 0;
  for (const t of tris) for (const p of t) if (p[2] >= z - 1e-9) { n++; x += p[0]; y += p[1]; }
  return [x / n, y / n, z];
}

/** Local high points (by the frame's z) of the vertices of a welded triangle soup, highest first, apart by `sep`. */
function highPoints(tris, sep, max) {
  const key = (p) => p.map((x) => Math.round(x * 1e7)).join(','), pts = new Map(), nb = new Map();
  for (const t of tris) for (let i = 0; i < 3; i++) {
    const k = key(t[i]);
    pts.set(k, t[i]);
    if (!nb.has(k)) nb.set(k, new Set());
    nb.get(k).add(key(t[(i + 1) % 3])); nb.get(k).add(key(t[(i + 2) % 3]));
  }
  const highs = [];
  for (const [k, p] of pts) {
    let ge = true, gt = false;
    for (const n of nb.get(k)) { const z = pts.get(n)[2]; if (z > p[2] + 1e-9) { ge = false; break; } if (z < p[2] - 1e-9) gt = true; }
    if (ge && gt) highs.push(p);
  }
  highs.sort((a, b) => b[2] - a[2]);
  const out = [];
  for (const p of highs) if (out.length < max && out.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) >= sep)) out.push(p);
  return out;
}

// ---------------------------------------------------------------- the mold

export function makeMold(M, trisIn, opts = {}) {
  const o = { ...MOLD_DEFAULTS, ...opts };
  const src = plain(trisIn);
  if (!src.length || !(o.wall > 0) || !(o.gap >= 0) || !(o.shrink > -50 && o.shrink < 50) || !(o.pourD > 0) || !(o.ventD > 0)) return { ok: false, code: 'bad' };
  const w = unit(o.dir), B0 = bounds(src), c0 = B0.lo.map((v, k) => (v + B0.hi[k]) / 2);
  const F = pullFrame(w, c0);
  const q = src.map((t) => t.map((p) => toF(F, p)));
  const Bq = bounds(q);
  const cs = Bq.lo.map((v, k) => (v + Bq.hi[k]) / 2), f = 1 + o.shrink / 100;
  const scaled = q.map((t) => t.map((p) => [cs[0] + (p[0] - cs[0]) * f, cs[1] + (p[1] - cs[1]) * f, cs[2] + (p[2] - cs[2]) * f]));
  const Bs = bounds(scaled);
  const s0 = o.s ?? bestPlane(src, w);
  const zq = s0 - dot(F.c, w);   // the plane in the frame (z = dir·p − dir·c)
  const zp = cs[2] + (zq - cs[2]) * f;
  const seg = o.segments;
  const made = [], track = (m) => { made.push(m); return m; };
  try {
    const solid = toManifold(M, scaled);
    if (!solid) return { ok: false, code: 'open' };
    track(solid);
    const lo = Bs.lo.map((v) => v - o.wall), hi = Bs.hi.map((v) => v + o.wall);
    if (!(zp > Bs.lo[2] + 1e-9 && zp < Bs.hi[2] - 1e-9)) return { ok: false, code: 'split' };
    const block = track(box(M, lo, hi));
    const notes = [];
    // ---- pour hole and funnel
    const cy = [(Bs.lo[0] + Bs.hi[0]) / 2, (Bs.lo[1] + Bs.hi[1]) / 2];
    const holes = [];
    const r = o.pourD / 2;
    const axisOf = { 'u+': [1, 0, 0], 'u-': [-1, 0, 0], 'v+': [0, 1, 0], 'v-': [0, -1, 0], top: [0, 0, 1] };
    const pd = axisOf[o.pour] || axisOf['u+'];
    const origin = o.pour === 'top' ? null : [cy[0], cy[1], zp];
    let start, end;
    if (o.pour === 'top') {
      const top = highest(scaled);
      start = top[2] - r; end = hi[2]; holes.push({ at: [top[0], top[1]], z0: start, z1: end });
    } else {
      const hits = crossings(scaled, origin, pd);
      start = hits.length ? hits[0] - r * 0.5 : 0;
      if (!hits.length) notes.push('no-hole-start');
      end = Math.abs(pd[0]) ? (pd[0] > 0 ? hi[0] - origin[0] : origin[0] - lo[0]) : (pd[1] > 0 ? hi[1] - origin[1] : origin[1] - lo[1]);
    }
    const fl = Math.min(o.wall * 0.75, o.pourD * 1.5), mouth = o.pourD;
    const holeAlong = (z0, z1) => {
      const parts = [cylZ(M, r, r, z0, z1, seg), cylZ(M, r, mouth, z1 - fl, z1 + 1e-4, seg)];
      return M.Manifold.union(parts);
    };
    let pourM;
    if (o.pour === 'top') {
      const h = holes[0];
      pourM = holeAlong(h.z0, h.z1).rotate([0, 0, TURN]).translate([h.at[0], h.at[1], 0]);
    } else {
      const m0 = holeAlong(start, end);
      const rot = o.pour === 'u+' ? [0, 90, 0] : o.pour === 'u-' ? [0, -90, 0] : o.pour === 'v+' ? [-90, 0, 0] : [90, 0, 0];
      pourM = m0.rotate(rot).translate(origin);
    }
    holes.length = 0; holes.push(track(pourM));
    // ---- vents: thin channels straight up from the points
    let ventPts = [];
    if (Array.isArray(o.vent)) ventPts = o.vent.map((p) => toF(F, p)).map((p) => [cs[0] + (p[0] - cs[0]) * f, cs[1] + (p[1] - cs[1]) * f, cs[2] + (p[2] - cs[2]) * f]);
    else if (o.vent === 'top') ventPts = [highest(scaled)];
    else if (o.vent === 'local') { ventPts = highPoints(scaled, o.ventD * 3, 4); if (!ventPts.length) ventPts = [highest(scaled)]; }
    const vr = o.ventD / 2;
    for (const p of ventPts) {
      const z0 = Math.min(p[2] - vr, hi[2] - 1e-4);
      holes.push(track(cylZ(M, vr, vr, z0, hi[2] + 1e-4, 16).rotate([0, 0, TURN]).translate([p[0], p[1], 0])));
    }
    // a vent that lands on the pour hole's own funnel is still just a channel: nothing to check
    const holeAll = track(M.Manifold.union(holes));
    // ---- cavity, holes, then the cut
    const mold = track(track(block.subtract(solid)).subtract(holeAll));
    const [above, below] = mold.splitByPlane([0, 0, 1], zp);
    track(above); track(below);
    if (above.isEmpty() || below.isEmpty()) return { ok: false, code: 'split' };
    // ---- keys on the lower half, sockets in the upper, at the corners of the parting face, clear of the cavity
    let lowerM = below, upperM = above, keys = 0, wanted = 0;
    if (o.key !== 'none' && o.keyR > 0) {
      const inset = o.keyR + o.gap + Math.min(0.0005, o.wall * 0.1);
      const kh = o.keyH, gap = o.gap, kr = o.keyR;
      const cone = (rad, h, z0) => (o.key === 'round' ? cylZ(M, rad, rad, z0, z0 + h, 24) : cylZ(M, rad, rad * 0.5 + (rad - kr) * 0.5, z0, z0 + h, 24));
      const keyShape = (x, y) => M.Manifold.union([cylZ(M, kr, kr, zp - kr, zp, 24), cone(kr, kh, zp)]).translate([x, y, 0]);
      const sockShape = (x, y) => M.Manifold.union([cylZ(M, kr + gap, kr + gap, zp - kr, zp, 24), cone(kr + gap, kh + gap, zp)]).translate([x, y, 0]);
      const keyList = [], sockList = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        wanted++;
        const x = sx < 0 ? lo[0] + inset : hi[0] - inset, y = sy < 0 ? lo[1] + inset : hi[1] - inset;
        const sock = sockShape(x, y);
        made.push(sock);
        // clear of the cavity and the channels, and standing in material of both halves
        const bump = M.Manifold.intersection([sock, solid]), hit = volumeOf(bump); bump.delete?.();
        const ch = M.Manifold.intersection([sock, holeAll]), chv = volumeOf(ch); ch.delete?.();
        const mat = M.Manifold.intersection([sock, mold]), mv = volumeOf(mat); mat.delete?.();
        const full = volumeOf(sock);
        if (hit > 1e-12 || chv > 1e-12 || mv < full * 0.999 - 1e-12 || x - o.keyR - gap < lo[0] || x + o.keyR + gap > hi[0] || y - o.keyR - gap < lo[1] || y + o.keyR + gap > hi[1]) continue;
        // the socket must leave a wall above it
        if (zp + kh + gap > hi[2] - 1e-6) continue;
        keyList.push(track(keyShape(x, y))); sockList.push(sock); keys++;
      }
      if (keys) {
        lowerM = track(M.Manifold.union([below, ...keyList]));
        upperM = track(above.subtract(M.Manifold.union(sockList)));
        if (keys < wanted) notes.push('keys-fewer');
      } else notes.push('keys-none');
    }
    let lowerT = trisOf(lowerM), upperT = trisOf(upperM);
    const lowerVol = volumeOf(lowerM), upperVol = volumeOf(upperM);
    // lay open: the upper half turned over about a line along v through the block's middle, beside the lower one
    if (o.layout === 'open') {
      const bx = (lo[0] + hi[0]) / 2, shift = hi[0] - lo[0] + Math.max(o.wall, 0.005);
      upperT = upperT.map((t) => t.map((p) => [2 * bx - p[0] + shift, p[1], 2 * zp - p[2]]));
    }
    // out to the model's frame on the 1 µm grid, then made a valid closed mesh again on that grid (rounding can fold a sliver the booleans made)
    const c = F.c.map(grid);
    const back = (tris) => {
      const world = tris.map((t) => t.map((p) => fromF(F, p).map(grid)));
      const local = world.map((t) => t.map((p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]]));
      const man = toManifold(M, local);
      if (!man) return world;
      const out = trisOf(man).map((t) => t.map((p) => [grid(p[0] + c[0]), grid(p[1] + c[1]), grid(p[2] + c[2])]));
      man.delete?.();
      return out.length ? out : world;
    };
    const stats = {
      block: (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]), cavity: Math.abs(vol6(scaled)), lowerVolume: lowerVol, upperVolume: upperVol,
      keys, keysWanted: o.key === 'none' ? 0 : wanted, plane: s0, size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], shrink: o.shrink,
      holes: volumeOf(holeAll), channelsInBlock: volumeOf(M.Manifold.intersection([block, holeAll])),
    };
    return { ok: true, lower: back(lowerT), upper: back(upperT), lowerFrame: lowerT, upperFrame: upperT, stats, notes, frame: F };
  } finally { for (const m of made) m.delete?.(); }
}

// ---------------------------------------------------------------- the pouring frame

export function pouringFrame(M, trisIn, opts = {}) {
  const o = { ...MOLD_DEFAULTS, ...opts };
  const src = plain(trisIn);
  if (!src.length || !(o.wall > 0) || !(o.floor > 0) || !(o.clearance >= 0)) return { ok: false, code: 'bad' };
  const w = unit(o.dir), B0 = bounds(src), c0 = B0.lo.map((v, k) => (v + B0.hi[k]) / 2);
  const F = pullFrame(w, c0), q = src.map((t) => t.map((p) => toF(F, p))), B = bounds(q);
  const solidVol = Math.abs(vol6(q));
  if (!(solidVol > 0)) return { ok: false, code: 'open' };
  const il = [B.lo[0] - o.clearance, B.lo[1] - o.clearance, B.lo[2]], ih = [B.hi[0] + o.clearance, B.hi[1] + o.clearance, B.hi[2] + o.clearance];
  const ol = [il[0] - o.wall, il[1] - o.wall, il[2] - o.floor], oh = [ih[0] + o.wall, ih[1] + o.wall, ih[2]];
  const made = [], track = (m) => { made.push(m); return m; };
  try {
    // the cut goes a little above the top so no face lies in the open top
    const tall = [ih[0], ih[1], ih[2] + 1e-3];
    const m = track(track(box(M, ol, [oh[0], oh[1], oh[2]])).subtract(track(box(M, il, tall))));
    if (m.isEmpty()) return { ok: false, code: 'empty' };
    const dims = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const inner = dims(il, ih), vIn = inner[0] * inner[1] * inner[2];
    return { ok: true, tris: trisOf(m).map((t) => t.map((p) => fromF(F, p).map(grid))), stats: { inner, outer: dims(ol, oh), volume: vIn - solidVol, solid: solidVol, innerVolume: vIn, frameVolume: volumeOf(m) } };
  } finally { for (const x of made) x.delete?.(); }
}

/**
 * A result as a closed solid in the model, or null (nothing left behind). The usual way merges flat faces; where that folds a
 * sliver the booleans made on a curved part (merging near-flat neighbours can leave an edge that three faces share), every
 * triangle stays its own face: still a closed solid, only more faces.
 *   keepSolid(model, tris, name, {sharpDeg}) → the new definition | null      (call inside model.change)
 */
export function keepSolid(model, tris, name, { sharpDeg = 30 } = {}) {
  const r = solidFromTris(model, tris, name, { sharpDeg });
  if (r.def) return r.def;
  const g = (x) => Math.round(x * 1e6) / 1e6;
  const d = meshDef(model, tris.map((t) => t.map((p) => [g(p[0]), g(p[1]), g(p[2])])), name, 'group');
  const info = solidInfo(d);
  let want = 0;
  for (const [a, b, c] of tris) want += dot(a, cross(b, c)) / 6;
  if (!info.closed || !(Math.abs(info.volume - Math.abs(want)) <= Math.abs(want) * 1e-4 + 1e-15)) { model.defs.delete(d.id); return null; }
  softenEdges(d, [...d.edges.keys()], sharpDeg);
  return d;
}

// ---------------------------------------------------------------- a stamp and its die (0.16 MW.1172)

export const STAMP_DEFAULTS = Object.freeze({
  dir: [0, 0, 1], sheet: 0.001, wall: 0.01, base: 0.005, step: 0, key: 'cone', keyR: 0.003, keyH: 0.0045, gap: 0.0003,
  grip: 'none', layout: 'open', maxTris: 600000,
});

/** The sampling step when none is typed: 0.4 mm, or the longest side of the solid / 300 if that is larger. */
export function stampStep(trisIn) {
  const B = bounds(plain(trisIn));
  return Math.max(0.0004, Math.max(B.hi[0] - B.lo[0], B.hi[1] - B.lo[1], B.hi[2] - B.lo[2]) / 300);
}

const gridCount = (w, d, step) => {
  const nx = Math.max(1, Math.ceil(w / step - 1e-9)), ny = Math.max(1, Math.ceil(d / step - 1e-9));
  return { nx, ny, triangles: 2 * (2 * nx * ny + 6 * (nx + ny)) };   // two blocks: a face, four walls, a back
};

/**
 * The grid a step gives, without building anything: {nx, ny, triangles, fit}. `fit` is null when the count is within
 * `maxTris`, else the smallest step (in steps of 0.01 mm) that is.
 */
export function stampGrid(trisIn, dir, wall, step, maxTris = STAMP_DEFAULTS.maxTris) {
  const src = plain(trisIn), B0 = bounds(src), F = pullFrame(dir, B0.lo.map((v, k) => (v + B0.hi[k]) / 2));
  const B = bounds(src.map((t) => t.map((p) => toF(F, p))));
  const w = B.hi[0] - B.lo[0] + 2 * wall, d = B.hi[1] - B.lo[1] + 2 * wall;
  const g = gridCount(w, d, step);
  let fit = null;
  if (g.triangles > maxTris) {
    let s = Math.ceil(Math.sqrt(4 * w * d / maxTris) * 1e5) / 1e5;
    while (gridCount(w, d, s).triangles > maxTris) s = Math.round((s + 1e-5) * 1e5) / 1e5;
    fit = s;
  }
  return { ...g, fit };
}

/** Triangles in a frame sorted into square cells of the plane across the press, for heights and rays. */
function cellsOf(q, B, size) {
  const nx = Math.max(1, Math.ceil((B.hi[0] - B.lo[0]) / size)), ny = Math.max(1, Math.ceil((B.hi[1] - B.lo[1]) / size));
  const at = (x, y) => [Math.min(nx - 1, Math.max(0, Math.floor((x - B.lo[0]) / size))), Math.min(ny - 1, Math.max(0, Math.floor((y - B.lo[1]) / size)))];
  const cells = Array.from({ length: nx * ny }, () => []);
  for (const t of q) {
    const [i0, j0] = at(Math.min(t[0][0], t[1][0], t[2][0]), Math.min(t[0][1], t[1][1], t[2][1]));
    const [i1, j1] = at(Math.max(t[0][0], t[1][0], t[2][0]), Math.max(t[0][1], t[1][1], t[2][1]));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * nx + i].push(t);
  }
  return (x, y) => { const [i, j] = at(x, y); return cells[j * nx + i]; };
}

/**
 * The faces a press from +dir cannot reach: those turned away from it, and those with more of the solid above them. The flat
 * faces at the lowest level are the base: they stand on the die and are not counted.
 *   → {area (unreached), total (all faces but the base), share (0…1), pieces [{tri, red}]}   (tris in model coordinates)
 */
export function stampUndercuts(trisIn, dir) {
  const src = plain(trisIn), B0 = bounds(src), F = pullFrame(dir, B0.lo.map((v, k) => (v + B0.hi[k]) / 2));
  const q = src.map((t) => t.map((p) => toF(F, p))), B = bounds(q);
  const long = Math.max(B.hi[0] - B.lo[0], B.hi[1] - B.lo[1], B.hi[2] - B.lo[2]) || 1;
  const near = cellsOf(q, B, long / 60);
  const covered = (x, y, z) => near(x, y).some(([a, b, c]) => {
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(det) < 1e-18) return false;
    const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det, l3 = 1 - l1 - l2;
    return l1 >= -1e-9 && l2 >= -1e-9 && l3 >= -1e-9 && l1 * a[2] + l2 * b[2] + l3 * c[2] > z + long * 1e-6;
  });
  // long triangles are halved until a side is at most 1/30 of the solid, so a partly shaded face is shown in part
  const pieces = [], maxEdge = long / 30;
  let budget = 8000 - q.length, area = 0, total = 0;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const visit = (t) => {
    const l = [0, 1, 2].map((i) => Math.hypot(...sub(t[(i + 1) % 3], t[i])));
    const i = l.indexOf(Math.max(...l));
    if (l[i] > maxEdge && budget > 0) {
      budget--;
      const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], m = mid(a, b);
      visit([a, m, c]); visit([m, b, c]);
      return;
    }
    const n = cross(sub(t[1], t[0]), sub(t[2], t[0])), a2 = Math.hypot(n[0], n[1], n[2]);
    if (a2 < 1e-24) return;
    const nw = n[2] / a2, base = nw < -0.999 && t.every((p) => p[2] <= B.lo[2] + long * 1e-6);
    let red = false;
    if (!base) {
      red = nw < -EPS_N;
      if (!red) {   // stand just off the face, outside the solid, and look back at the press
        const e = long * 2e-6;
        red = covered((t[0][0] + t[1][0] + t[2][0]) / 3 + n[0] / a2 * e, (t[0][1] + t[1][1] + t[2][1]) / 3 + n[1] / a2 * e, (t[0][2] + t[1][2] + t[2][2]) / 3 + n[2] / a2 * e);
      }
      total += a2 / 2;
      if (red) area += a2 / 2;
    }
    pieces.push({ tri: t.map((p) => fromF(F, p)), red });
  };
  q.forEach(visit);
  return { area, total, share: total > 0 ? area / total : 0, pieces };
}

/** Heights at the grid nodes: the highest point of the solid above each node, `rim` where it is missed. */
function heightField(q, nx, ny, x0, y0, dx, dy, rim) {
  const W = nx + 1, h = new Float64Array(W * (ny + 1)).fill(-Infinity), eps = 1e-9;
  for (const [a, b, c] of q) {
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(det) < 1e-18) continue;   // standing on edge: its top edge belongs to a neighbor
    const i0 = Math.max(0, Math.ceil((Math.min(a[0], b[0], c[0]) - x0) / dx - 1e-6)), i1 = Math.min(nx, Math.floor((Math.max(a[0], b[0], c[0]) - x0) / dx + 1e-6));
    const j0 = Math.max(0, Math.ceil((Math.min(a[1], b[1], c[1]) - y0) / dy - 1e-6)), j1 = Math.min(ny, Math.floor((Math.max(a[1], b[1], c[1]) - y0) / dy + 1e-6));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + i * dx, y = y0 + j * dy;
      const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det, l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det, l3 = 1 - l1 - l2;
      if (l1 < -eps || l2 < -eps || l3 < -eps) continue;
      const z = l1 * a[2] + l2 * b[2] + l3 * c[2];
      if (z > h[j * W + i]) h[j * W + i] = z;
    }
  }
  for (let k = 0; k < h.length; k++) if (h[k] === -Infinity || h[k] < rim) h[k] = rim;
  return h;
}

/** The field moved off by `g` square to itself (a ball of radius g rolled over it): at each node the highest h + √(g² − r²). */
function rollBall(h, nx, ny, dx, dy, g) {
  if (!(g > 0)) return h.slice();
  const W = nx + 1, off = [];
  const ri = Math.floor(g / dx + 1e-9), rj = Math.floor(g / dy + 1e-9);
  for (let j = -rj; j <= rj; j++) for (let i = -ri; i <= ri; i++) {
    const r2 = (i * dx) ** 2 + (j * dy) ** 2;
    if (r2 <= g * g * (1 + 1e-9)) off.push([i, j, Math.sqrt(Math.max(0, g * g - r2))]);
  }
  off.sort((a, b) => b[2] - a[2]);
  let top = -Infinity;
  for (const v of h) if (v > top) top = v;
  const s = new Float64Array(h.length);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    let best = -Infinity;
    for (const [di, dj, lift] of off) {
      if (top + lift <= best) break;   // nothing further out can be higher
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a > nx || b > ny) continue;
      const v = h[b * W + a] + lift;
      if (v > best) best = v;
    }
    s[j * W + i] = best;
  }
  return s;
}

/**
 * A closed block between a height field and a flat back below it: two triangles a cell (split along `diag`), four walls and a
 * fan for the back. `over`: the block lies above the field instead (the back at the top), in the same cells.
 */
function fieldBlock(f, nx, ny, x0, y0, dx, dy, back, diag, over) {
  const W = nx + 1, out = [];
  const P = (i, j) => [x0 + i * dx, y0 + j * dy, f[j * W + i]], B = (i, j) => [x0 + i * dx, y0 + j * dy, back];
  const add = (a, b, c) => out.push(over ? [a, c, b] : [a, b, c]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
    if (diag[j * nx + i]) { add(a, b, c); add(a, c, d); } else { add(a, b, d); add(b, c, d); }
  }
  const mid = [x0 + nx * dx / 2, y0 + ny * dy / 2, back];
  const rim = [];   // the outline, counter-clockwise seen from +z
  for (let i = 0; i < nx; i++) rim.push([i, 0]);
  for (let j = 0; j < ny; j++) rim.push([nx, j]);
  for (let i = nx; i > 0; i--) rim.push([i, ny]);
  for (let j = ny; j > 0; j--) rim.push([0, j]);
  for (let k = 0; k < rim.length; k++) {
    const p = rim[k], q = rim[(k + 1) % rim.length];
    add(B(...p), B(...q), P(...q)); add(B(...p), P(...q), P(...p));
    add(mid, B(...q), B(...p));
  }
  return out;
}

/**
 * A stamp and its die: two blocks that press a sheet `sheet` thick into the top of the solid, seen from +dir.
 *   → {ok, die, stamp, notes, stats: {step, nx, ny, triangles, undercutShare, gap (the sheet), keys, keysWanted, dieBack,
 *      stampBack, size}, field: {h, s, nx, ny, x0, y0, dx, dy}, frame} | {ok: false, code, step?}
 *   o: STAMP_DEFAULTS; sheet: the space between the two faces, square to them; gap: between peg and socket; layout 'open'
 *      (the stamp turned over beside the die, both backs at one level) | 'place' (closed, as they meet)
 *   codes: open · bad · detail (more than maxTris triangles; `step` is one that fits) · pegs (no room for them)
 */
export function stampAndDie(M, trisIn, opts = {}) {
  const o = { ...STAMP_DEFAULTS, ...opts };
  const src = plain(trisIn);
  if (!src.length || !(o.sheet >= 0) || !(o.wall > 0) || !(o.base > 0) || !(o.step >= 0) || !(o.gap >= 0) || (o.key !== 'none' && !(o.keyR > 0 && o.keyH > 0))) return { ok: false, code: 'bad' };
  const w = unit(o.dir), B0 = bounds(src), c0 = B0.lo.map((v, k) => (v + B0.hi[k]) / 2);
  const F = pullFrame(w, c0), q = src.map((t) => t.map((p) => toF(F, p))), B = bounds(q);
  const step = o.step || stampStep(src);
  const count = stampGrid(src, w, o.wall, step, o.maxTris);
  if (count.fit !== null) return { ok: false, code: 'detail', step: count.fit, triangles: count.triangles };
  const made = [], track = (m) => { made.push(m); return m; };
  try {
    const solid = toManifold(M, q);
    if (!solid) return { ok: false, code: 'open' };
    track(solid);
    const { nx, ny } = count, W = nx + 1;
    const x0 = B.lo[0] - o.wall, y0 = B.lo[1] - o.wall, x1 = B.hi[0] + o.wall, y1 = B.hi[1] + o.wall;
    const dx = (x1 - x0) / nx, dy = (y1 - y0) / ny, rim = B.lo[2], dieBack = rim - o.base;
    const h = heightField(q, nx, ny, x0, y0, dx, dy, rim);
    const s = rollBall(h, nx, ny, dx, dy, o.sheet);
    let sTop = -Infinity;
    for (const v of s) if (v > sTop) sTop = v;
    const stampBack = sTop + o.base;
    // each cell split along the diagonal that climbs less, the same in both blocks, so the faces never cross
    const diag = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) diag[j * nx + i] = Math.abs(h[j * W + i] - h[(j + 1) * W + i + 1]) <= Math.abs(h[j * W + i + 1] - h[(j + 1) * W + i]) ? 1 : 0;
    let die = fieldBlock(h, nx, ny, x0, y0, dx, dy, dieBack, diag, false);
    let stamp = fieldBlock(s, nx, ny, x0, y0, dx, dy, stampBack, diag, true);
    const notes = [];
    let keys = 0, wanted = 0, dieM = null, stampM = null;
    const solidOf = (tris) => { const m = toManifold(M, tris); if (!m) throw new Error('block'); return track(m); };
    // ---- pegs on the die's rim, sockets in the stamp, at the corners where both faces are the flat rim
    if (o.key !== 'none') {
      const kr = o.keyR, gap = o.gap, kh = o.keyH, z1 = rim + o.sheet, reach = kr + gap;
      const inset = reach + Math.min(0.0005, o.wall * 0.1);
      const flat = (x, y) => {
        if (x - reach < x0 || x + reach > x1 || y - reach < y0 || y + reach > y1 || z1 + kh + gap > stampBack - 1e-4) return false;
        const far = reach + Math.hypot(dx, dy);
        for (let j = Math.max(0, Math.floor((y - far - y0) / dy)); j <= Math.min(ny, Math.ceil((y + far - y0) / dy)); j++) {
          for (let i = Math.max(0, Math.floor((x - far - x0) / dx)); i <= Math.min(nx, Math.ceil((x + far - x0) / dx)); i++) {
            if (Math.hypot(x0 + i * dx - x, y0 + j * dy - y) <= far && (h[j * W + i] > rim + 1e-9 || s[j * W + i] > z1 + 1e-9)) return false;
          }
        }
        return true;
      };
      const taper = (r, hh) => (o.key === 'round' ? cylZ(M, r, r, z1, z1 + hh, 24) : cylZ(M, r, r * 0.5 + (r - kr) * 0.5, z1, z1 + hh, 24));
      const root = Math.min(kr, o.base * 0.8);   // a peg's root stays inside the die's base
      const peg = (r, hh, x, y) => M.Manifold.union([cylZ(M, r, r, rim - root, z1 + 1e-6, 24), taper(r, hh)]).translate([x, y, 0]);
      const pegs = [], socks = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        wanted++;
        const x = sx < 0 ? x0 + inset : x1 - inset, y = sy < 0 ? y0 + inset : y1 - inset;
        if (!flat(x, y)) continue;
        pegs.push(track(peg(kr, kh, x, y)));
        socks.push(track(peg(reach, kh + gap, x, y)));
        keys++;
      }
      if (keys < 2) return { ok: false, code: 'pegs' };
      if (keys < wanted) notes.push('keys-fewer');
      dieM = track(M.Manifold.union([solidOf(die), ...pegs]));
      stampM = track(solidOf(stamp).subtract(track(M.Manifold.union(socks))));
    }
    // ---- a bar across the stamp's back, out past two sides, flush with the back so it still lies flat on the bed
    let bar = 0;
    if (o.grip === 'bar') {
      bar = 0.012;
      const t = Math.min(o.base, 0.008), half = Math.min(0.02, (y1 - y0) * 0.4) / 2, cy = (y0 + y1) / 2;
      stampM = track(M.Manifold.union([stampM || solidOf(stamp), track(box(M, [x0 - bar, cy - half, stampBack - t], [x1 + bar, cy + half, stampBack]))]));
    }
    // the booleans can leave slivers thinner than the 1 µm grid, which rounding would fold: collapse them first
    const tidy = (m) => (m.simplify ? trisOf(track(m.simplify(1.5e-6))) : trisOf(m));
    if (dieM) die = tidy(dieM);
    if (stampM) stamp = tidy(stampM);
    // lay open: the stamp turned over about a line along v, beside the die, its back at the level of the die's
    if (o.layout === 'open') {
      const shift = x1 - x0 + 2 * bar + 0.005, mx = x0 + x1, mz = dieBack + stampBack;
      stamp = stamp.map((t) => t.map((p) => [mx - p[0] + shift, p[1], mz - p[2]]));
    }
    const c = F.c.map(grid);
    const back = (tris) => tris.map((t) => t.map((p) => fromF(F, p).map(grid)));
    // the booleans' result is welded once more on the 1 µm grid, as the mold does it
    const clean = (tris, boolean) => {
      const world = back(tris);
      if (!boolean) return world;
      const man = toManifold(M, world.map((t) => t.map((p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]])));
      if (!man) return world;
      const out = trisOf(man).map((t) => t.map((p) => [grid(p[0] + c[0]), grid(p[1] + c[1]), grid(p[2] + c[2])]));
      man.delete?.();
      return out.length ? out : world;
    };
    const uc = stampUndercuts(src, w);
    return {
      ok: true, die: clean(die, !!dieM), stamp: clean(stamp, !!stampM), dieFrame: die, stampFrame: stamp, notes, frame: F,
      stats: { step, nx, ny, triangles: die.length + stamp.length, undercutShare: uc.share, gap: o.sheet, keys, keysWanted: o.key === 'none' ? 0 : wanted, dieBack, stampBack, size: [x1 - x0, y1 - y0] },
      field: { h, s, nx, ny, x0, y0, dx, dy },
    };
  } catch { return { ok: false, code: 'failed' }; } finally { for (const m of made) m.delete?.(); }
}
