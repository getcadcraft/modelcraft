/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/pattern-skin.js — the Pattern modifier (MW.300), DOM-free and our own: a mesh turned into
 *   wireframe   a strut (round or square) on every edge and a joint (a small sphere or cube) at every vertex,
 *   perforated  every face (coplanar neighbours merged) cut with a round hole, the skin given a thickness inward,
 *   honeycomb   the same with the hole the face's own outline drawn in by half the wall (optionally on the dual mesh),
 *   balls       a sphere at every vertex (with struts: the wireframe too).
 * The methods are textbook: prisms along edges, an inset polygon (miter offset), the dual (a point per face, a cell per vertex),
 * ear-cut triangulation of a ring with a hole (earcut.js). Everything is built as triangles of closed pieces; the pieces of a
 * wireframe are joined into ONE shape with the page's mesh boolean when it is loaded and the count is small enough.
 *
 *   pattern(mesh, p, {manifold}) → {mesh, notes, info}   info = {estimate, tris, big, slivers, open, pieces, joined}
 *   estimate(mesh, p) → {tris, pieces, struts}           what pattern() will make, without making it (cheap)
 *   dualOf(P, polys) → {P, polys}                        the dual: a point per face, a cell per (interior) vertex
 *   mergeFlat(P, faces, deg) → [[v…]…]                   coplanar neighbours merged into polygons
 */
import { Mesh, FL_SHARP } from '../mesh.js';
import { earcut } from '../earcut.js';
import { evenOffset } from './ops.js';

export const PATTERN_KINDS = ['wireframe', 'perforated', 'honeycomb', 'balls'];
export const FACE_LIMIT = 400000;     // over this many triangles it asks first
export const JOIN_LIMIT = 3000;       // at most this many pieces are joined with the mesh boolean

// ---- small vector helpers ----
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };

/** The faces of a mesh as lists of vertex ids (live faces), and its positions. */
export function facesOf(mesh) {
  const faces = [], cs = [];
  for (let f = 0; f < mesh.nf; f++) {
    if (mesh.faceDead(f)) continue;
    const c = mesh.faceCorners(f, cs);
    if (c.length >= 3) faces.push(c.map((h) => mesh.hV[h]));
  }
  return { P: mesh.P, faces };
}
/** A polygon's normal (Newell, not unit) and the vertices it touches. */
function newell(P, poly) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i] * 3, b = poly[(i + 1) % poly.length] * 3;
    x += (P[a + 1] - P[b + 1]) * (P[a + 2] + P[b + 2]);
    y += (P[a + 2] - P[b + 2]) * (P[a] + P[b]);
    z += (P[a] - P[b]) * (P[a + 1] + P[b + 1]);
  }
  return [x, y, z];
}
const dkey = (a, b) => a * 1048576 * 1024 + b;   // a directed edge (vertex ids < 2^30)

/**
 * Coplanar neighbours merged into polygons. A region grows over edges from a first face while each face's normal stays within
 * `deg` of that first one (so a slowly curving surface does not chain into one piece); a region is kept only when its border
 * is one simple loop, else its faces stay as they were.
 */
export function mergeFlat(P, faces, deg = 10) {
  const n = faces.length, N = faces.map((f) => nrm(newell(P, f))), lim = Math.cos((Math.max(0, deg) * Math.PI) / 180);
  const at = new Map();
  faces.forEach((f, i) => { for (let k = 0; k < f.length; k++) at.set(dkey(f[k], f[(k + 1) % f.length]), i); });
  const reg = new Int32Array(n).fill(-1), out = [];
  for (let s = 0; s < n; s++) {
    if (reg[s] >= 0) continue;
    const members = [s], r = out.length;
    reg[s] = r;
    for (let q = 0; q < members.length; q++) {
      const f = faces[members[q]];
      for (let k = 0; k < f.length; k++) {
        const o = at.get(dkey(f[(k + 1) % f.length], f[k]));
        if (o === undefined || reg[o] >= 0) continue;
        if (dt(N[o], N[s]) >= lim) { reg[o] = r; members.push(o); }
      }
    }
    out.push(members);
  }
  const polys = [];
  for (const members of out) {
    if (members.length > 1) {
      const loop = borderLoop(faces, members, at);
      if (loop) { polys.push(loop); continue; }
      for (const m of members) polys.push(faces[m]);
    } else polys.push(faces[members[0]]);
  }
  return polys;
}
function borderLoop(faces, members, at) {
  const inR = new Set(members), next = new Map();
  let edges = 0;
  for (const m of members) {
    const f = faces[m];
    for (let k = 0; k < f.length; k++) {
      const a = f[k], b = f[(k + 1) % f.length], o = at.get(dkey(b, a));
      if (o !== undefined && inR.has(o)) continue;
      if (next.has(a)) return null;   // a pinch: two borders meet at a vertex
      next.set(a, b); edges++;
    }
  }
  if (!edges) return null;
  const start = next.keys().next().value, loop = [start];
  for (let v = next.get(start); v !== start; v = next.get(v)) { if (v === undefined || loop.length > edges) return null; loop.push(v); }
  return loop.length === edges ? loop : null;   // a region with holes in it has more border than one loop
}

/** The dual: a point (the centre) per face and a cell (counter-clockwise from outside) round every vertex that has a full fan. */
export function dualOf(P, polys) {
  const at = new Map(), fan = new Map();
  polys.forEach((f, i) => { for (let k = 0; k < f.length; k++) { at.set(dkey(f[k], f[(k + 1) % f.length]), i); if (!fan.has(f[k])) fan.set(f[k], []); fan.get(f[k]).push(i); } });
  const Q = new Float64Array(polys.length * 3);
  polys.forEach((f, i) => { for (const v of f) { Q[i * 3] += P[v * 3] / f.length; Q[i * 3 + 1] += P[v * 3 + 1] / f.length; Q[i * 3 + 2] += P[v * 3 + 2] / f.length; } });
  const cells = [];
  for (const [v, list] of fan) {
    const seq = [];
    let f = list[0];
    for (let guard = 0; guard <= list.length; guard++) {
      seq.push(f);
      const poly = polys[f], k = poly.indexOf(v), b = poly[(k + 1) % poly.length];
      const g = at.get(dkey(b, v));
      if (g === undefined) { seq.length = 0; break; }   // a border vertex: no cell
      f = g;
      if (f === list[0]) break;
    }
    if (seq.length >= 3 && seq.length === list.length && f === list[0]) cells.push(seq.reverse());
  }
  return { P: Q, polys: cells };
}

// ---- pieces: struts, joints, cubes ----
/** A triangle soup of closed pieces. */
class Soup {
  constructor() { this.pos = []; this.tri = []; this.pieces = 0; this.starts = []; }
  begin() { this.starts.push(this.tri.length); }
  add(x, y, z) { this.pos.push(x, y, z); return this.pos.length / 3 - 1; }
  t(a, b, c) { this.tri.push(a, b, c); }
}
const sphereTris = (seg) => 2 * seg * (Math.max(3, Math.ceil(seg / 2)) - 1);
const prismTris = (sides) => 4 * sides - 4;
function sphere(S, c, R, seg) {
  S.begin();
  const rings = Math.max(3, Math.ceil(seg / 2)), top = S.add(c[0], c[1], c[2] + R), ids = [];
  for (let i = 1; i < rings; i++) {
    const ph = (Math.PI * i) / rings, z = Math.cos(ph) * R, rr = Math.sin(ph) * R, row = [];
    for (let j = 0; j < seg; j++) { const th = (2 * Math.PI * j) / seg; row.push(S.add(c[0] + rr * Math.cos(th), c[1] + rr * Math.sin(th), c[2] + z)); }
    ids.push(row);
  }
  const bot = S.add(c[0], c[1], c[2] - R);
  for (let j = 0; j < seg; j++) S.t(top, ids[0][j], ids[0][(j + 1) % seg]);
  for (let i = 0; i + 1 < ids.length; i++) for (let j = 0; j < seg; j++) { const a = ids[i][j], b = ids[i][(j + 1) % seg], c2 = ids[i + 1][(j + 1) % seg], d = ids[i + 1][j]; S.t(a, d, c2); S.t(a, c2, b); }
  const last = ids[ids.length - 1];
  for (let j = 0; j < seg; j++) S.t(bot, last[(j + 1) % seg], last[j]);
  S.pieces++;
}
function cube(S, c, h) {
  S.begin();
  const v = [];
  for (let i = 0; i < 8; i++) v.push(S.add(c[0] + (i & 1 ? h : -h), c[1] + (i & 2 ? h : -h), c[2] + (i & 4 ? h : -h)));
  const q = (a, b, c2, d) => { S.t(v[a], v[b], v[c2]); S.t(v[a], v[c2], v[d]); };
  q(0, 4, 6, 2); q(1, 3, 7, 5); q(0, 1, 5, 4); q(2, 6, 7, 3); q(0, 2, 3, 1); q(4, 5, 7, 6);
  S.pieces++;
}
function strut(S, a, b, r, sides, square) {
  const d = nrm(sub(b, a));
  if (!(d[0] || d[1] || d[2])) return;
  S.begin();
  const ref = Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], u = nrm(crs(d, ref)), w = crs(d, u);   // u × w = d
  const rr = square ? r * Math.SQRT2 : r, off = square ? Math.PI / 4 : 0, A = [], B = [];
  for (let i = 0; i < sides; i++) {
    const th = off + (2 * Math.PI * i) / sides, cx = Math.cos(th) * rr, cy = Math.sin(th) * rr;
    const o = [u[0] * cx + w[0] * cy, u[1] * cx + w[1] * cy, u[2] * cx + w[2] * cy];
    A.push(S.add(a[0] + o[0], a[1] + o[1], a[2] + o[2])); B.push(S.add(b[0] + o[0], b[1] + o[1], b[2] + o[2]));
  }
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; S.t(A[i], A[j], B[j]); S.t(A[i], B[j], B[i]); }
  for (let i = 1; i + 1 < sides; i++) { S.t(A[0], A[i + 1], A[i]); S.t(B[0], B[i], B[i + 1]); }
  S.pieces++;
}

/** The unique edges worth a strut: [a, b] pairs; with `outline` the edges between faces within `deg` of flat are left out. */
function edgesOf(P, faces, outline, deg) {
  const seen = new Map(), N = outline ? faces.map((f) => nrm(newell(P, f))) : null, lim = Math.cos((deg * Math.PI) / 180);
  faces.forEach((f, i) => {
    for (let k = 0; k < f.length; k++) {
      const a = f[k], b = f[(k + 1) % f.length], key = a < b ? dkey(a, b) : dkey(b, a), e = seen.get(key);
      if (!e) seen.set(key, { a: Math.min(a, b), b: Math.max(a, b), f: [i] }); else e.f.push(i);
    }
  });
  const out = [];
  for (const e of seen.values()) {
    if (outline && e.f.length === 2 && dt(N[e.f[0]], N[e.f[1]]) >= lim) continue;
    out.push(e);
  }
  return out;
}

function wireSoup(S, P, faces, p, withBalls) {
  const sides = p.section === 'square' ? 4 : p.detail, r = p.thickness / 2, edges = p.kind === 'balls' && !p.struts ? [] : edgesOf(P, faces, p.outline, p.coplanar), used = new Set();
  for (const e of edges) { used.add(e.a); used.add(e.b); }
  if (withBalls) for (const f of faces) for (const v of f) used.add(v);
  const at = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  for (const e of edges) strut(S, at(e.a), at(e.b), r, sides, p.section === 'square');
  for (const v of used) {
    if (withBalls) sphere(S, at(v), p.ball / 2, p.detail);
    else if (p.section === 'square') cube(S, at(v), r * 1.5);
    else sphere(S, at(v), r * 1.15, p.detail);
  }
}

// ---- skins (perforated, honeycomb) ----
/** Inset a counter-clockwise 2D polygon by w (mitred). → points or null when it collapses. */
function inset2(q, w) {
  const n = q.length, out = [], nm = [];
  for (let i = 0; i < n; i++) {
    const a = q[i], b = q[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    if (!(l > 1e-12)) return null;
    nm.push([-dy / l, dx / l]);
  }
  for (let i = 0; i < n; i++) {
    const n1 = nm[(i + n - 1) % n], n2 = nm[i], c = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    if (c < 0.05) return null;   // a spike
    out.push([q[i][0] + ((n1[0] + n2[0]) * w) / c, q[i][1] + ((n1[1] + n2[1]) * w) / c]);
  }
  for (let i = 0; i < n; i++) {   // every edge must still run the way it did
    const a = q[i], b = q[(i + 1) % n], c = out[i], d = out[(i + 1) % n];
    if ((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]) <= 0) return null;
  }
  return area2(out) > 0 ? out : null;
}
function area2(q) { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function centroid2(q) {
  let A = 0, x = 0, y = 0;
  for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], c = a[0] * b[1] - b[0] * a[1]; A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; }
  return A ? [x / (3 * A), y / (3 * A)] : [q[0][0], q[0][1]];
}
/** The largest distance from c to which a circle stays inside the convex-ish polygon (≤ 0 when c is outside). */
function clearance2(q, c) {
  let m = Infinity;
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    m = Math.min(m, ((c[0] - a[0]) * -dy + (c[1] - a[1]) * dx) / l);
  }
  return m;
}

function skinSoup(S, P, polys, p, info) {
  const t = p.thickness, honey = p.kind === 'honeycomb', circle = Math.max(6, p.detail * 2), w = p.wall / 2;
  // the way inward from each corner: as far from every face round it as the skin is thick
  const round = new Map(), vn = new Map();
  for (const poly of polys) {
    const nn = newell(P, poly), a = Math.hypot(nn[0], nn[1], nn[2]);
    // not a face hardly higher than a line
    if (a > 1e-9 * Math.max(...poly.map((v, i) => { const w = poly[(i + 1) % poly.length]; return (P[v * 3] - P[w * 3]) ** 2 + (P[v * 3 + 1] - P[w * 3 + 1]) ** 2 + (P[v * 3 + 2] - P[w * 3 + 2]) ** 2; }))) for (const v of poly) { if (!round.has(v)) round.set(v, []); round.get(v).push([nn[0] / a, nn[1] / a, nn[2] / a, a]); }
  }
  for (const [v, faces] of round) vn.set(v, evenOffset(faces) || nrm(faces.reduce((s, f) => [s[0] + f[0] * f[3], s[1] + f[1] * f[3], s[2] + f[2] * f[3]], [0, 0, 0])));
  const outerId = new Map(), innerId = new Map();
  const outer = (v) => { let i = outerId.get(v); if (i === undefined) { i = S.add(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); outerId.set(v, i); } return i; };
  const inner = (v) => {
    let i = innerId.get(v);
    if (i === undefined) { const n = vn.get(v) || [0, 0, 0]; i = S.add(P[v * 3] - n[0] * t, P[v * 3 + 1] - n[1] * t, P[v * 3 + 2] - n[2] * t); innerId.set(v, i); }
    return i;
  };
  for (const poly of polys) {
    const k = poly.length, nn = newell(P, poly), n = nrm(nn);
    const ring = poly.map(outer), ring2 = poly.map(inner);
    let hole = null, under = null, flat2 = null, c3 = null, U = null, V = null;   // under: the hole on the inner side
    if (k >= 3 && (n[0] || n[1] || n[2])) {
      const ref = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      U = nrm(crs(ref, n)); V = crs(n, U);   // U × V = n
      c3 = [0, 0, 0];
      for (const v of poly) { c3[0] += P[v * 3] / k; c3[1] += P[v * 3 + 1] / k; c3[2] += P[v * 3 + 2] / k; }
      const q = poly.map((v) => { const d = [P[v * 3] - c3[0], P[v * 3 + 1] - c3[1], P[v * 3 + 2] - c3[2]]; return [dt(d, U), dt(d, V)]; });
      const ins = inset2(q, w);
      // the face's inner side: narrower or wider than the face at an edge of the shape. The hole goes straight through where it stays inside
      // that too, else it gets narrower toward the inner side; where there is no room for one, none
      const q2 = poly.map((v, i) => { const m = vn.get(v) || n; return [q[i][0] - dt(m, U) * t, q[i][1] - dt(m, V) * t]; });
      flat2 = q2.flat();
      if (ins && honey) {
        const fits = q.every((A, i) => { const j = (i + 1) % k, B = q[j], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy); return [i, j].every((o) => ((q2[o][0] - q[o][0]) * -dy + (q2[o][1] - q[o][1]) * dx) / l < w * 0.98); });
        under = fits ? ins : inset2(q2, w) || inset2(q2, w / 2) || inset2(q2, w / 4) || inset2(q2, w / 8);
        if (under) hole = ins;
      } else if (ins) {
        const c = centroid2(ins), cl = clearance2(ins, c), rr = Math.min(p.hole / 2, cl * 0.98), room = clearance2(q2, c);
        const round = (r) => Array.from({ length: circle }, (_, j) => { const th = (2 * Math.PI * j) / circle; return [c[0] + r * Math.cos(th), c[1] + r * Math.sin(th)]; });
        if (cl > 1e-9 && rr > 1e-9 && room > 1e-9) { hole = round(rr); under = room > rr + w * 0.02 ? hole : round(Math.max(room - w, room / 2)); }
      }
    }
    if (!hole) {   // a sliver, or no room: the face stays whole (a skin without a hole) and is counted
      info.slivers++;
      const flat = [];
      for (const v of poly) { const d = [P[v * 3] - P[poly[0] * 3], P[v * 3 + 1] - P[poly[0] * 3 + 1], P[v * 3 + 2] - P[poly[0] * 3 + 2]]; flat.push(dt(d, U || [1, 0, 0]), dt(d, V || [0, 1, 0])); }
      for (const [a, b, c] of earTris(flat, [], k)) { S.t(ring[a], ring[b], ring[c]); S.t(ring2[a], ring2[c], ring2[b]); }
      continue;
    }
    const hn = hole.length, h1 = [], h2 = [];
    const put = ([x, y], d) => S.add(c3[0] + U[0] * x + V[0] * y - n[0] * d, c3[1] + U[1] * x + V[1] * y - n[1] * d, c3[2] + U[2] * x + V[2] * y - n[2] * d);
    hole.forEach((c, j) => { h1.push(put(c, 0)); h2.push(put(under[j], t)); });
    const flat = [];
    for (const v of poly) { const d = [P[v * 3] - c3[0], P[v * 3 + 1] - c3[1], P[v * 3 + 2] - c3[2]]; flat.push(dt(d, U), dt(d, V)); }
    for (const [x, y] of hole) flat.push(x, y);
    for (const [x, y] of under) flat2.push(x, y);
    const top = ring.concat(h1), bot = ring2.concat(h2);
    for (const [a, b, c] of earTris(flat, [k], k + hn)) S.t(top[a], top[b], top[c]);
    for (const [a, b, c] of earTris(flat2, [k], k + hn)) S.t(bot[a], bot[c], bot[b]);
    for (let j = 0; j < hn; j++) { const j2 = (j + 1) % hn; S.t(h1[j], h1[j2], h2[j2]); S.t(h1[j], h2[j2], h2[j]); }
  }
}
/** Triangles (indices) of a polygon with holes, each counter-clockwise in the plane. */
function earTris(flat, holes, count) {
  const idx = earcut(flat, holes, 2), out = [];
  for (let i = 0; i < idx.length; i += 3) {
    let [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    const ar = (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1]) - (flat[c * 2] - flat[a * 2]) * (flat[b * 2 + 1] - flat[a * 2 + 1]);
    if (ar < 0) [b, c] = [c, b];
    out.push([a, b, c]);
  }
  return out;
}

// ---- the whole thing ----
const clampP = (p) => ({ kind: p.kind, thickness: p.thickness, section: p.section, detail: p.detail, join: p.join, outline: p.outline, coplanar: p.coplanar, wall: p.wall, hole: p.hole, dual: p.dual, ball: p.ball, struts: p.struts, allow: p.allow });

function source(mesh, p) {
  const { P, faces } = facesOf(mesh);
  return { P, faces };
}
function skinPolys(src, p) {
  if (p.dual) { const d = dualOf(src.P, src.faces); return { P: d.P, polys: d.polys }; }
  return { P: src.P, polys: mergeFlat(src.P, src.faces, p.coplanar) };
}

/** What pattern() will make: triangles, pieces (joint and strut count), struts. Cheap. */
export function estimate(mesh, p) {
  const src = source(mesh, p), skin = p.kind === 'perforated' || p.kind === 'honeycomb';
  if (skin) {
    const { polys } = skinPolys(src, p), circle = Math.max(6, p.detail * 2);
    let tris = 0;
    for (const poly of polys) { const h = p.kind === 'honeycomb' ? poly.length : circle; tris += 2 * (poly.length + h) + 2 * h; }
    return { tris, pieces: 1, struts: 0 };
  }
  const sides = p.section === 'square' ? 4 : p.detail, balls = p.kind === 'balls';
  const edges = balls && !p.struts ? [] : edgesOf(src.P, src.faces, p.outline, p.coplanar), used = new Set();
  for (const e of edges) { used.add(e.a); used.add(e.b); }
  if (balls) for (const f of src.faces) for (const v of f) used.add(v);
  const joint = balls ? sphereTris(p.detail) : p.section === 'square' ? 12 : sphereTris(p.detail);
  return { tris: edges.length * prismTris(sides) + used.size * joint, pieces: edges.length + used.size, struts: edges.length };
}

function toMesh(pos, tri, deg = 30) {
  const pts = [], faces = [];
  for (let i = 0; i < pos.length; i += 3) pts.push([pos[i], pos[i + 1], pos[i + 2]]);
  for (let i = 0; i < tri.length; i += 3) faces.push([tri[i], tri[i + 1], tri[i + 2]]);
  const m = Mesh.fromLists(pts, faces), lim = Math.cos((deg * Math.PI) / 180), A = [0, 0, 0], B = [0, 0, 0];
  for (let h = 0; h < m.nh; h++) { const t = m.hTw[h]; if (m.heDead(h) || t < h) continue; m.faceNormal(m.hF[h], A); m.faceNormal(m.hF[t], B); if (dt(A, B) < lim) { m.hFl[h] |= FL_SHARP; m.hFl[t] |= FL_SHARP; } }
  return m;
}
const openEdges = (m) => { let n = 0; for (let h = 0; h < m.nh; h++) if (!m.heDead(h) && m.hTw[h] < 0) n++; return n; };

export function pattern(mesh, params, { manifold = null } = {}) {
  const p = clampP(params), notes = [], info = { estimate: 0, tris: 0, big: false, slivers: 0, open: 0, pieces: 0, joined: false };
  const est = estimate(mesh, p);
  info.estimate = est.tris; info.pieces = est.pieces;
  if (est.tris > FACE_LIMIT && !p.allow) { info.big = true; notes.push('pattern_big'); return { mesh: mesh.clone(), notes, info }; }
  if (!est.tris) return { mesh: mesh.clone(), notes, info };
  const src = source(mesh, p), S = new Soup(), skin = p.kind === 'perforated' || p.kind === 'honeycomb';
  if (skin) { const sk = skinPolys(src, p); skinSoup(S, sk.P, sk.polys, p, info); }
  else wireSoup(S, src.P, src.faces, p, p.kind === 'balls');
  let pos = Float64Array.from(S.pos), tri = Uint32Array.from(S.tri);
  if (!skin && p.join && S.pieces > 1) {
    if (S.pieces > JOIN_LIMIT) notes.push('pattern_pieces');   // too many to join: overlapping closed pieces, said in the panel
    else if (manifold) {   // (without the solid modeler loaded the page tries again once it is)
      try {
        const joined = unionPieces(manifold, S);
        pos = joined.pos; tri = joined.tri; info.joined = true;
      } catch (e) { notes.push('pattern_join_failed'); info.why = String(e?.message || e).slice(0, 120); }
    }
  }
  const out = toMesh(pos, tri);
  info.tris = tri.length / 3; info.open = openEdges(out);
  return { mesh: out, notes, info };
}

/** The union of every closed piece of the soup, through the page's mesh boolean (manifold-3d). */
function unionPieces(manifold, S) {
  const { Manifold, Mesh: MMesh } = manifold;
  // the pieces: each one's triangles are a run of the soup (Soup.begin marks where it starts)
  const groups = S.starts.map((st, k) => { const g = [], end = k + 1 < S.starts.length ? S.starts[k + 1] : S.tri.length; for (let i = st; i < end; i += 3) g.push(i); return g; });
  const mk = [];
  try {
    for (const g of groups) {
      const map = new Map(), vp = [], tv = [];
      for (const i of g) for (let k = 0; k < 3; k++) {
        const v = S.tri[i + k];
        if (!map.has(v)) { map.set(v, vp.length / 3); vp.push(S.pos[v * 3], S.pos[v * 3 + 1], S.pos[v * 3 + 2]); }
        tv.push(map.get(v));
      }
      mk.push(new Manifold(new MMesh({ numProp: 3, vertProperties: Float32Array.from(vp), triVerts: Uint32Array.from(tv) })));
    }
    const R = Manifold.union(mk), g = R.getMesh(), np = g.numProp, pos = new Float64Array((g.vertProperties.length / np) * 3);
    for (let i = 0; i < pos.length / 3; i++) { pos[i * 3] = g.vertProperties[i * np]; pos[i * 3 + 1] = g.vertProperties[i * np + 1]; pos[i * 3 + 2] = g.vertProperties[i * np + 2]; }
    const tri = Uint32Array.from(g.triVerts);
    R.delete?.();
    return { pos, tri };
  } finally { for (const m of mk) m.delete?.(); }
}
