/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solid-union.js — what the solid tools and both Boolean modifiers hand to manifold so that paint comes out (MW.1741). DOM-free,
 * and without the model kernel: the mesh modifiers also run in a worker.
 *
 *   faceTable()                → the numbers manifold carries on its triangles (faceID) ↔ {smooth, paint}
 *   faceNumbers(tris, paint)   → faceIDs that keep a cut face from being redrawn across two paints (null: one paint, not needed)
 *   overlay(tris, paint, on)   → tris cut up where they lie on differently painted triangles of `on`, whose paint wins there
 *   mend(tris)                 → corners within 20 µm as one and no triangle of no area, nothing opened by it
 *   unwall(tris)               → without the walls of no width two solids that only touch can leave
 *   unfin(tris)                → without the triangles that lie on themselves turned round
 *   joinSolids(M, solids, …)   → the solids of one pick (a group's, a component's) as one, hollows taken out; facing(solids)
 *   uvMap(tri, uv), uvAt       → a picture mapped by a mesh's own corner UVs, as an image paint says it (mapPaint puts it in one)
 *   shownUV(c, pts)            → the corner UVs a face without any shows paint c by
 *   normal(tri), holds(tri, p), inside(p, body)
 */
import { BoxTree, boxesOf } from './bvh.js';
import { newell } from './vec.js';
import { material, planarUV } from './render/materials.js';

/** One number for each different (smooth surface, paint): manifold hands the number back on every triangle of a result. */
export function faceTable() {
  const list = [], by = new Map();
  return {
    sides: new Set(),   // the smooth surfaces that were one flat side before the cut (smoothIds)
    id(smooth, paint) {
      const k = JSON.stringify([smooth, paint ?? null]);
      let i = by.get(k);
      if (i === undefined) { i = list.length; by.set(k, i); list.push({ smooth, paint }); }
      return i;
    },
    get(i) { return list[i]; },
  };
}

/** The plane a triangle lies in, as a key (rounded: the same flat side, the same key). */
export function planeKey(tri) {
  const n = normal(tri) || [0, 0, 0], [p] = tri;
  return n.map((x) => Math.round(x * 1e4)).join() + ':' + Math.round((n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) * 1e4);
}

/**
 * Manifold cuts a face up as it likes unless its triangles carry numbers, so a boundary between two paints on one flat side
 * would be lost. One number for each plane and paint; null when there is only one paint and nothing to keep apart.
 */
export function faceNumbers(tris, paint) {
  if (new Set(paint).size < 2) return null;
  const table = faceTable();
  return tris.map((tri, i) => table.id(planeKey(tri), paint[i]));
}

/** A triangle's unit normal, or null when it has no area. */
export function normal([a, b, c]) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]);
  return l ? [n[0] / l, n[1] / l, n[2] / l] : null;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Does triangle t hold point p (on its plane, give or take 10 µm)? */
export function holds([a, b, c], p, reach = 1e-5) {
  const u = sub(b, a), v = sub(c, a), w = sub(p, a);
  const uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), wu = dot(w, u), wv = dot(w, v), D = uu * vv - uv * uv;
  if (!(D > 0)) return false;
  const s = (vv * wu - uv * wv) / D, t = (uu * wv - uv * wu) / D, off = sub(w, [s * u[0] + t * v[0], s * u[1] + t * v[1], s * u[2] + t * v[2]]);
  return s >= -1e-6 && t >= -1e-6 && s + t <= 1 + 1e-6 && dot(off, off) < reach * reach;
}

const low = (pts) => [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])));
const high = (pts) => [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])));
const TINY = 1e-6;   // the 1 µm grid of a result

/** How far off a result's corners may be: that grid twice, and more where 32-bit floats are coarser (tens of metres). */
export function slack(tris) {
  let far = 0;
  for (const tri of tris) for (const p of tri) for (let k = 0; k < 3; k++) far = Math.max(far, Math.abs(p[k]));
  return 2 * TINY + 1.2e-7 * far;
}

/** How far along the side a–b point p lies, 0 to 1, or null when it is not part way along it (within `tol`). */
function along(p, a, b, tol) {
  const d = sub(b, a), w = sub(p, a), k = dot(w, d) / (dot(d, d) || 1);
  if (k <= 0 || k >= 1 || Math.hypot(w[0] - k * d[0], w[1] - k * d[1], w[2] - k * d[2]) >= tol) return null;
  return Math.hypot(...w) > tol / 2 && Math.hypot(...sub(p, b)) > tol / 2 ? k : null;
}

/**
 * Cut every triangle where a point of `points` = [{at, use}] lies on one of its sides (at), taking `use` as the new corner,
 * so that no corner sits part way along a neighbour's side. Only the triangle's own sides are looked at, never a cut made
 * here, so a sliver cannot set off cut after cut.
 */
function conform(tris, points, tol, ...lists) {
  if (!points.length) return;
  const tree = new BoxTree(boxesOf(points.length, (i) => [points[i].at], 2 * tol));
  const same = (p, q) => Math.hypot(...sub(p, q)) <= tol / 2;
  const on = (a, b) => {
    const found = new Map();
    tree.box(low([a, b]), high([a, b]), (i) => {
      const { at, use } = points[i], k = same(use, a) || same(use, b) ? null : along(at, a, b, tol);
      if (k !== null) found.set(use, k);
      return false;
    });
    return [...found].sort((x, y) => x[1] - y[1]).map((x) => x[0]);
  };
  // [a, b, c] with the points on its sides ab, bc and ca, cut at them one at a time from the corner across
  const split = (a, b, c, ab, bc, ca, out) => {
    if (ab.length) {
      const m = ab.length >> 1, q = ab[m];
      split(a, q, c, ab.slice(0, m), [], ca, out);
      split(q, b, c, ab.slice(m + 1), bc, [], out);
    } else if (bc.length) split(b, c, a, bc, ca, ab, out);
    else if (ca.length) split(c, a, b, ca, ab, bc, out);
    else out.push([a, b, c]);
  };
  for (let t = 0, n = tris.length; t < n; t++) {
    const [a, b, c] = tris[t], ab = on(a, b), bc = on(b, c), ca = on(c, a);
    if (!ab.length && !bc.length && !ca.length) continue;
    const out = [];
    split(a, b, c, ab, bc, ca, out);
    tris[t] = out[0];
    for (let k = 1; k < out.length; k++) {
      tris.push(out[k]);
      for (const list of lists) list.push(list[t]);
    }
  }
}

/**
 * A model welds corners within 10 µm and leaves a triangle of no area out, either of which can open a surface or leave
 * slivers that cannot be merged into faces. So corners within 20 µm become one; the middle corner of a triangle thinner
 * than a result's corners are exact is moved onto its long side; and a triangle of no area is taken out, its neighbours cut at its
 * corners instead. → {tris, from: the triangle each came from}, or null when nothing changes.
 */
export function mend(tris) {
  const snap = snapper([], NEAR), tol = slack(tris);
  let welded = tris.map((tri) => tri.map(snap));
  const onto = new Map();   // corner → where it goes
  for (const tri of welded) {
    if (new Set(tri).size < 3) continue;
    const long = [0, 1, 2].map((k) => Math.hypot(...sub(tri[(k + 1) % 3], tri[k]))), k = long.indexOf(Math.max(...long));
    const a = tri[k], b = tri[(k + 1) % 3], v = tri[(k + 2) % 3], d = sub(b, a);
    const thick = Math.hypot(...cross(d, sub(v, a))) / long[k];
    if (thick > 1e-9 && thick <= tol && ![a, b, v].some((p) => onto.has(p))) {
      const t = dot(sub(v, a), d) / (long[k] * long[k]);
      onto.set(v, [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]);
    }
  }
  if (onto.size) welded = welded.map((tri) => tri.map((p) => onto.get(p) || p));
  const moved = welded.some((tri, i) => tri.some((p, k) => p !== tris[i][k] && (p[0] !== tris[i][k][0] || p[1] !== tris[i][k][1] || p[2] !== tris[i][k][2])));
  const whole = welded.map((tri) => new Set(tri).size === 3);
  const flat = welded.map((tri, i) => whole[i] && Math.hypot(...cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))) <= 2e-12);
  if (!moved && !flat.includes(true) && !whole.includes(false)) return null;
  const out = [], from = [], points = [];
  welded.forEach((tri, i) => { if (flat[i]) points.push(...tri.map((p) => ({ at: p, use: p }))); else if (whole[i]) { out.push(tri); from.push(i); } });
  conform(out, points, tol, from);
  return { tris: out, from };
}

/** Do triangles a (normal n) and b (normal m) lie on one plane, give or take `off`? Either one's plane may tell: a thin
 *  triangle's normal is too coarse to measure the other by. */
const flush = (a, n, b, m, off) => a.every((p) => Math.abs(dot(m, sub(p, b[0]))) < off) || b.every((p) => Math.abs(dot(n, sub(p, a[0]))) < off);

/**
 * Triangle tri (in the plane of normal n) cut along the sides of the convex polygons `over`: a piece on one of them takes
 * its place in the list, the first that holds it, and every other piece -1. The pieces share their corners, so a corner a cut
 * puts between two of them belongs to both. → {pieces: [[corners, place]], on: corner → the sides of tri it is on, a bit each}
 */
function cutUp(tri, n, over, tol) {
  const k = [1, 2].reduce((x, y) => (Math.abs(n[y]) > Math.abs(n[x]) ? y : x), 0), u = (k + 1) % 3, v = (k + 2) % 3;
  const turn = (a, b, p) => (b[u] - a[u]) * (p[v] - a[v]) - (b[v] - a[v]) * (p[u] - a[u]);
  const empty = (poly) => poly.length < 3 || Math.abs(poly.reduce((s, p, i) => s + turn(poly[0], p, poly[(i + 1) % poly.length]), 0)) < 2e-11;
  const at = (p, q, a, b) => [0, 1, 2].map((x) => p[x] + (q[x] - p[x]) * (a / (a - b)));
  const clip = (poly, f) => poly.flatMap((p, i) => {   // the part of a convex polygon where f >= 0, give or take tol
    const q = poly[(i + 1) % poly.length], a = f(p), b = f(q);
    return [...(a >= -tol ? [p] : []), ...((a > tol && b < -tol) || (a < -tol && b > tol) ? [at(p, q, a, b)] : [])];
  });
  const on = new Map(tri.map((p, i) => [p, (1 << i) | (1 << ((i + 2) % 3))]));
  const ids = new Map(tri.map((p, i) => [p, i])), edges = new Map();   // an edge → the pieces on it
  const name = (p, q) => (ids.get(p) < ids.get(q) ? ids.get(p) + '|' + ids.get(q) : ids.get(q) + '|' + ids.get(p));
  const each = (piece, fn) => piece.c.forEach((p, i) => fn(name(p, piece.c[(i + 1) % piece.c.length])));
  const enter = (piece) => each(piece, (e) => { if (!edges.has(e)) edges.set(e, new Set()); edges.get(e).add(piece); });
  const leave = (piece) => each(piece, (e) => edges.get(e).delete(piece));
  const list = [{ c: tri.slice(), place: -1 }];
  enter(list[0]);
  const between = (p, q, w) => {   // w, a new corner on the edge p–q, for every piece that has that edge
    ids.set(w, ids.size);
    on.set(w, on.get(p) & on.get(q));
    for (const piece of [...edges.get(name(p, q))]) {
      leave(piece);
      const c = piece.c, i = c.findIndex((x, i) => (x === p && c[(i + 1) % c.length] === q) || (x === q && c[(i + 1) % c.length] === p));
      c.splice(i + 1, 0, w);
      enter(piece);
    }
  };
  // a piece cut in two by the line f = 0: [the part where f >= 0, the other]; a part that would have no area is null
  const split = (piece, f) => {
    const kind = (p) => { const a = f(p); return a > tol ? 1 : a < -tol ? -1 : 0; };
    const c = piece.c;
    for (let i = 0; i < c.length; i++) {   // (the new corners come into c as it goes)
      const p = c[i], q = c[(i + 1) % c.length];
      if (kind(p) * kind(q) < 0) between(p, q, at(p, q, f(p), f(q)));
    }
    const kinds = c.map(kind);
    if (!kinds.includes(-1)) return [piece, null];
    if (!kinds.includes(1)) return [null, piece];
    // a corner on the line goes with each part it borders: the nearest corner off the line, either way round, says which
    const next = (i, step) => { for (let j = 1; j < c.length; j++) { const s = kinds[(i + step * j + c.length) % c.length]; if (s) return s; } return 0; };
    const [a, b] = [1, -1].map((s) => c.filter((_, i) => kinds[i] === s || (!kinds[i] && (next(i, 1) === s || next(i, -1) === s))));
    if (empty(a)) return [null, piece];
    if (empty(b)) return [piece, null];
    leave(piece);
    const A = { c: a, place: -1 }, B = { c: b, place: -1 };
    enter(A);
    enter(B);
    list.splice(list.indexOf(piece), 1, A, B);
    return [A, B];
  };
  let rest = list.slice();
  over.forEach((F, j) => {
    const way = Math.sign(turn(F[0], F[1], F[2]));
    if (!way) return;
    const lines = F.map((a, e) => { const b = F[(e + 1) % F.length], l = Math.hypot(b[u] - a[u], b[v] - a[v]) || 1; return (p) => (way * turn(a, b, p)) / l; });
    rest = rest.flatMap((piece) => {
      if (empty(lines.reduce((poly, f) => (poly.length ? clip(poly, f) : poly), piece.c))) return [piece];
      const out = [];
      let left = piece;
      for (const f of lines) {
        const [inside, outside] = split(left, f);
        if (outside) out.push(outside);
        left = inside;
        if (!left) return out;
      }
      left.place = j;
      return out;
    });
  });
  return { pieces: list.map((p) => [p.c, p.place]), on };
}

/** A convex polygon as triangles, straight corners kept: ears are cut off where that leaves an area behind. */
function triangles(poly, tol) {
  const p = poly.slice(), out = [];
  const off = (q, a, c) => Math.hypot(...cross(sub(q, a), sub(c, a))) / (Math.hypot(...sub(c, a)) || 1);
  while (p.length > 3) {
    let best = -1, most = tol;
    for (let i = 0; i < p.length; i++) {
      const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], h = off(p[i], a, c);
      if (h > most && p.some((q, j) => j !== i && off(q, a, c) > tol)) { most = h; best = i; }
    }
    if (best < 0) break;   // all on one line: nothing has an area
    out.push([p[(best + p.length - 1) % p.length], p[best], p[(best + 1) % p.length]]);
    p.splice(best, 1);
  }
  for (let i = 1; i + 1 < p.length; i++) out.push([p[0], p[i], p[i + 1]]);
  return out;
}

/**
 * The pieces cut from some triangles of a closed surface and the triangles left whole, joined up: a corner the pieces put on
 * a side of a triangle goes to both triangles on that side, so nothing opens. cut[i] = cutUp's answer for triangle i, else it
 * stays whole, tag -1. Corners within `tol` of each other on one side are one. → {tris, from, tag}
 */
function stitch(tris, cut, tol) {
  const key = (p) => p.join(), sides = new Map(), away = (p, q) => Math.hypot(...sub(p, q));
  const nameOf = (a, b) => (key(a) < key(b) ? key(a) + '|' + key(b) : key(b) + '|' + key(a));
  const side = (a, b) => {   // from its lower end to its higher, whichever triangle asks
    const k = nameOf(a, b);
    if (!sides.has(k)) sides.set(k, { a: key(a) < key(b) ? a : b, b: key(a) < key(b) ? b : a, found: [], points: null });
    return sides.get(k);
  };
  const sideOf = (bit) => (bit === 1 ? 0 : bit === 2 ? 1 : 2);
  tris.forEach((tri, i) => {
    const seen = new Set(tri);
    for (const [poly] of cut[i]?.pieces || []) for (const p of poly) {
      const bit = seen.has(p) ? 0 : cut[i].on.get(p);
      seen.add(p);
      if (!bit) continue;   // a corner of the triangle, or one inside it
      const e = side(tri[sideOf(bit)], tri[(sideOf(bit) + 1) % 3]), d = sub(e.b, e.a);
      e.found.push([dot(sub(p, e.a), d) / dot(d, d), p]);
    }
  });
  const taken = new Map();   // a corner on a side → the one taken for it
  for (const e of sides.values()) {
    e.points = [e.a];
    for (const [, p] of e.found.sort((x, y) => x[0] - y[0])) {
      const last = e.points.at(-1), use = away(p, last) <= tol ? last : away(p, e.b) <= tol ? e.b : p;
      if (use === p) e.points.push(p);
      taken.set(p, use);
    }
    e.points.push(e.b);
  }
  const out = [], from = [], tag = [];
  const put = (tri, i, j) => { if (new Set(tri.map(key)).size === 3) { out.push(tri); from.push(i); tag.push(j); } };
  tris.forEach((tri, i) => {
    // each side of this triangle as the list of its corners, from one end to the other
    const ring = [0, 1, 2].map((k) => {
      const a = tri[k], b = tri[(k + 1) % 3], e = sides.get(nameOf(a, b));
      if (!e) return [a, b];
      return [a, ...(key(e.a) === key(a) ? e.points : e.points.slice().reverse()).slice(1, -1), b];
    });
    if (!cut[i] && ring.every((l) => l.length === 2)) return put(tri, i, -1);
    const corner = (k) => (1 << k) | (1 << ((k + 2) % 3));
    const { pieces, on } = cut[i] || { pieces: [[tri, -1]], on: new Map(tri.map((p, k) => [p, corner(k)])) };
    for (const [poly, j] of pieces) {
      const now = poly.map((p) => { const q = taken.get(p) || p, k = tri.findIndex((c) => key(c) === key(q)); return k < 0 ? { at: q, on: on.get(p) } : { at: tri[k], on: corner(k) }; });
      const corners = now.flatMap(({ at: a, on: bits }, x) => {
        const { at: b, on: next } = now[(x + 1) % now.length];
        if (a === b) return [];
        if (!(bits & next)) return [a];
        const l = ring[sideOf(bits & next)], p = l.indexOf(a), q = l.indexOf(b);   // along a side: all of that side between
        return p < q ? l.slice(p, q) : l.slice(q + 1, p + 1).reverse();
      });
      for (const t of triangles(corners, tol)) put(t, i, j);
    }
  });
  return { tris: out, from, tag };
}

// a model welds corners within a 10 µm cell, so mend() does not leave two that close
const NEAR = 20 * TINY;

/** Corners as one: a point within `reach` of one met before is that one. Those of `tris` are met first, as they are. */
function snapper(tris, reach) {
  const cell = 2 * reach, grid = new Map(), seen = new Map(), key = (c) => c.join();
  const at = (p) => p.map((x) => Math.floor(x / cell));
  const add = (p) => { const k = key(at(p)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); seen.set(key(p), p); return p; };
  for (const tri of tris) for (const p of tri) if (!seen.has(key(p))) add(p);
  return (p) => {
    const same = seen.get(key(p));
    if (same) return same;
    const c = at(p);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const q = grid.get(key([c[0] + i, c[1] + j, c[2] + k]))?.find((x) => Math.hypot(...sub(x, p)) <= reach);
      if (q) { seen.set(key(p), q); return q; }
    }
    return add(p);
  };
}

/**
 * Where triangles of `tris` lie on differently painted triangles of `on` = {tris, paint} that face the same way, cut them
 * there: the part that lies on one takes its paint, the earlier in `on` first. For a Boolean's result: manifold shares a
 * patch where two solids lie on each other between them as it likes, and may draw one triangle across its edge.
 * → {tris, paint, from: the triangle each came from, by: the one of `on` whose paint it took, or -1}, or null: no change.
 */
export function overlay(tris, paint, on) {
  if (!tris.length || !on.tris.length || new Set([...paint, ...on.paint]).size < 2) return null;   // (a result of nothing has no paint list)
  on.tree ||= new BoxTree(boxesOf(on.tris.length, (i) => on.tris[i], 1e-5));
  const tol = slack(tris);
  // a triangle thinner than a result's corners are exact is manifold's way of joining two sides: it has nothing to paint,
  // and cutting it would take it out, so it stays as it is for mend()
  const sliver = ([a, b, c]) => Math.hypot(...cross(sub(b, a), sub(c, a))) <= tol * Math.max(Math.hypot(...sub(b, a)), Math.hypot(...sub(c, a)), Math.hypot(...sub(c, b)));
  on.normals ||= on.tris.map((tri) => (sliver(tri) ? null : normal(tri)));
  const cut = [];
  let changed = false;
  tris.forEach((tri, i) => {
    const n = sliver(tri) ? null : normal(tri), under = [];
    if (n) on.tree.box(low(tri), high(tri), (j) => {
      const m = on.normals[j];
      if (m && dot(n, m) > 0.9999 && tri.every((p) => Math.abs(dot(m, sub(p, on.tris[j][0]))) < 1e-5)) under.push(j);
      return false;
    });
    if (!under.some((j) => on.paint[j] !== paint[i])) return;
    under.sort((x, y) => x - y);
    const made = cutUp(tri, n, under.map((j) => on.tris[j]), tol);
    const pieces = made.pieces.map(([poly, k]) => [poly, k < 0 || on.paint[under[k]] === paint[i] ? -1 : under[k]]);
    const shows = (j) => (j < 0 ? paint[i] : on.paint[j]), one = pieces[0][1];
    // (one paint all over: not cut up)
    cut[i] = pieces.every(([, j]) => shows(j) === shows(one))
      ? { pieces: [[tri, one]], on: new Map(tri.map((p, k) => [p, (1 << k) | (1 << ((k + 2) % 3))])) }
      : { pieces, on: made.on };
    changed ||= cut[i].pieces.length > 1 || one >= 0;
  });
  if (!changed) return null;
  const { tris: out, from, tag: by } = stitch(tris, cut, tol);
  return { tris: out, paint: from.map((i, x) => (by[x] < 0 ? paint[i] : on.paint[by[x]])), from, by };
}

/**
 * Manifold can leave a wall of no width where two solids only touch: two sheets on one plane, facing each other. With one
 * paint the merging of faces cancels it; with two it cannot, and the result is not solid. So what one triangle has of
 * another facing the other way is taken out of both, and every neighbour is cut at the sheets' corners. → {tris, from}, or
 * null when there is no such wall.
 */
export function unwall(tris) {
  const tree = new BoxTree(boxesOf(tris.length, (i) => tris[i], 5e-5)), normals = tris.map(normal), tol = slack(tris);
  const cut = [];
  tris.forEach((tri, i) => {
    const n = normals[i], against = [];
    if (n) tree.box(low(tri), high(tri), (j) => {
      const m = normals[j];
      if (m && dot(n, m) < -0.9999 && flush(tri, n, tris[j], m, 5e-5)) against.push(j);   // (mend() may have moved a corner 20 µm)
      return false;
    });
    const made = against.length ? cutUp(tri, n, against.map((j) => tris[j]), tol) : null;
    if (made && made.pieces.some(([, k]) => k >= 0)) cut[i] = made;
  });
  if (!cut.length) return null;
  const { tris: all, from: of, tag } = stitch(tris, cut, tol);
  // the sheets have corners of their own: each gets the other's, within tol
  const snap = snapper(tris, tol), points = [];
  const out = [], from = [];
  all.forEach((tri, x) => {
    const near = tri.map(snap);
    points.push(...tri.map((p, k) => ({ at: p, use: near[k] })));
    if (tag[x] < 0) { out.push(near); from.push(of[x]); }
  });
  conform(out, points, 2 * tol, from);
  const whole = out.map(([a, b, c]) => Math.hypot(...sub(a, b)) > TINY / 2 && Math.hypot(...sub(b, c)) > TINY / 2 && Math.hypot(...sub(c, a)) > TINY / 2);
  return { tris: out.filter((_, i) => whole[i]), from: from.filter((_, i) => whole[i]) };
}

/**
 * `tris` without each pair that is one triangle run both ways round: a wall of no width, with nothing to show, that would
 * stand in the way of the faces beside it. → {tris, from}, or null when there is no such pair.
 */
export function unfin(tris) {
  const at = (p) => Math.round(p[0] * 1e7) + ',' + Math.round(p[1] * 1e7) + ',' + Math.round(p[2] * 1e7);
  const run = new Map(), gone = new Set();   // three corners, as run from the least of them → the triangles that run them
  tris.forEach((tri, i) => {
    const k = tri.map(at), s = k.indexOf(k.reduce((a, b) => (b < a ? b : a))), [a, b, c] = [0, 1, 2].map((j) => k[(s + j) % 3]);
    const back = run.get(a + '|' + c + '|' + b);
    if (back?.length) { gone.add(i).add(back.pop()); return; }
    const key = a + '|' + b + '|' + c;
    if (!run.has(key)) run.set(key, []);
    run.get(key).push(i);
  });
  if (!gone.size) return null;
  const from = tris.map((_, i) => i).filter((i) => !gone.has(i));
  return { tris: from.map((i) => tris[i]), from };
}

/** Six times the signed volume of a closed body, taken about its first corner: under zero when it is inside out. */
export function volume6(body) {
  if (!body.length) return 0;
  const o = body[0][0];
  let v = 0;
  for (const tri of body) {
    const [a, b, c] = tri.map((p) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return v;
}

/** Is point p inside the closed body? A ray in a direction no drawn face is likely to hold: odd crossings = inside. */
export function inside(p, body) {
  const d = [0.5718, 0.4673, 0.6742];
  let n = 0;
  for (const [a, b, c] of body) {
    const e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
    if (det === 0) continue;
    const s = sub(p, a), u = dot(s, h) / det;
    if (u < 0 || u > 1) continue;
    const q = cross(s, e1), v = dot(d, q) / det;
    if (v < 0 || u + v > 1) continue;
    if (dot(e2, q) / det > 0) n++;
  }
  return n % 2 === 1;
}

/** Does body a lie within the closed body b? Its box must, and up to 16 of its corners. */
function within(a, b) {
  const box = (body) => [Math.min, Math.max].map((f) => [0, 1, 2].map((k) => body.reduce((x, tri) => f(x, tri[0][k], tri[1][k], tri[2][k]), body[0][0][k])));
  const [lo, hi] = box(a), [lo2, hi2] = box(b);
  if (!lo.every((v, k) => v >= lo2[k] - 1e-7 && hi[k] <= hi2[k] + 1e-7)) return false;
  const corners = a.flat(), step = Math.max(1, Math.ceil(corners.length / 16));
  return corners.every((p, i) => i % step !== 0 || inside(p, b));
}

/** Which solids of a pick are turned inside out, the ones each lies within, and which are hollows. */
function lie(solids) {
  const turned = solids.map((s) => volume6(s.tris) < 0), all = solids.map((_, i) => i);
  if (!turned.some(Boolean)) return { turned, all };
  // of two that lie within each other, the earlier one holds the later
  const holders = all.map((i) => all.filter((j) => j !== i && within(solids[i].tris, solids[j].tris) && !(j > i && within(solids[j].tris, solids[i].tris))));
  const winding = (i) => [i, ...holders[i]].reduce((n, j) => n + (turned[j] ? -1 : 1), 0);   // 0: nothing is solid there
  return { turned, all, holders, hollow: all.map((i) => !winding(i)) };
}

/** The triangles of each solid of a pick, facing as they do in the joined solid: one drawn inside out is turned, a hollow is not. */
export function facing(solids) {
  const { turned, hollow } = lie(solids);
  return solids.map((s, i) => ({ tris: turned[i] && !hollow?.[i] ? s.tris.map(([a, b, c]) => [a, c, b]) : s.tris, paint: s.paint }));
}

/**
 * The solids of one pick as one (MW.1741): man(solid, turned) makes a manifold of one, keep() notes it for deletion. A solid
 * turned inside out and lying within others is a hollow in them, as it was when all were one list of triangles; on its own
 * it is a solid drawn inside out. What lies within a hollow is added after the hollow is made. solid = {tris}.
 */
export function joinSolids(M, solids, man, keep) {
  const { turned, all, holders, hollow } = lie(solids);
  const join = (list) => (list.length === 1 ? man(solids[list[0]], turned[list[0]]) : keep(M.Manifold.union(list.map((i) => man(solids[i], turned[i])))));
  if (!holders) return join(all);
  let out = null;
  for (let d = 0; d <= Math.max(...holders.map((h) => h.length)); d++) {
    const level = all.filter((i) => holders[i].length === d);
    const holes = level.filter((i) => hollow[i]), adds = level.filter((i) => !hollow[i]);
    if (holes.length && out) out = keep(out.subtract(join(holes)));
    if (adds.length) out = out ? keep(M.Manifold.union(out, join(adds))) : join(adds);
  }
  return out;
}

/**
 * The mapping the corner UVs of a flat triangle follow, as an image paint's eight numbers [U, u0, V, v0] with U and V along
 * the triangle: u = U·p + u0. null when the triangle has no area.
 */
export function uvMap([a, b, c], uv) {
  const e = sub(b, a), f = sub(c, a), n = cross(e, f), d = dot(n, n);
  if (!(d > 0)) return null;
  const fn = cross(f, n), ne = cross(n, e);
  return [0, 1].flatMap((k) => {
    const U = [0, 1, 2].map((q) => ((uv[1][k] - uv[0][k]) * fn[q] + (uv[2][k] - uv[0][k]) * ne[q]) / d);
    return [...U, uv[0][k] - U[0] * a[0] - U[1] * a[1] - U[2] * a[2]];
  });
}
/** [u, v] of point p under such a mapping. */
export const uvAt = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7]];

/** Image paint c with the mapping m (uvMap's eight numbers) in place of its own. */
export const mapPaint = (c, m) => c.slice(0, c.indexOf('|') + 1) + m.map((x) => Number(x.toPrecision(7))).join(',') + c.slice(c.lastIndexOf('|'));

/**
 * [u, v] for each corner of a flat face that has no UVs of its own, as the view draws paint `c` there: a picture by its
 * mapping, anything else projected on the face's plane, a material in copies of its tile. For a mesh that keeps UVs.
 */
export function shownUV(c, pts) {
  if (c?.startsWith('img:')) { const m = c.split('|')[1].split(',').map(Number); return pts.map((p) => uvAt(m, p)); }
  const mat = c?.startsWith('mat:') ? material(c.slice(4)) : null;
  const tile = (mat && (mat.node ? mat.size : mat.tex?.size)) || [1, 1], n = newell(pts);
  return pts.map((p) => { const [u, v] = planarUV(p, n); return [u / tile[0], v / tile[1]]; });
}
