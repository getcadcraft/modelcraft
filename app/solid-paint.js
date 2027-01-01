/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solid-paint.js — the paint of faces, carried through the solid tools and the Boolean modifier (MW.1741). DOM-free.
 *
 *   movePaint(c, T)                              → paint c after its points are moved by T (only a picture's mapping changes)
 *   solidBodies(model, d0, m0, color?, into?, bases?, kept?, own?) → [{tris, paint}]  one list per solid under definition d0 placed at m0
 *   mappedPaint(c, pts, uvs, seen)               → paint c as a mesh triangle's own corner UVs map it
 *   onePaint(bodies)                             → the paint all of it shows, or undefined
 *   hasUVs(model, d0)                            → is there a mesh under definition d0 that draws pictures from its UVs?
 *   carryPaint(tris, bodies, {other?, where?})   → paint for triangles a tool worked out itself (Punch, Channel, …)
 *   cutByPaint(tris, bodies)                     → such triangles, cut where one lies over two paints (Wood joint)
 */
import { faceTris, isImagePaint, imagePaint, imageUV, imageId } from './model.js';
import { apply, mmul, invert, ident, det3 } from './vec.js';
import { BoxTree, boxesOf } from './bvh.js';
import { uvMap, uvAt, planeKey, volume6, holds, overlay } from './solid-union.js';

const IDENT = ident();

/** A picture on a face is placed by u = U·p + u0 in its definition's coordinates: express it again after the points move by T. */
export function movePaint(c, T) {
  if (!isImagePaint(c) || T.every((x, i) => Math.abs(x - IDENT[i]) < 1e-9)) return c;   // unmoved: keep the paint as it is, letter for letter
  const back = invert(T);
  const at = (p) => imageUV(c, apply(back, p));
  const o = at([0, 0, 0]), U = [], V = [];
  for (let k = 0; k < 3; k++) { const e = [0, 0, 0]; e[k] = 1; const q = at(e); U.push(q[0] - o[0]); V.push(q[1] - o[1]); }
  const tidy = (x) => (Math.abs(x) < 1e-9 ? 0 : x);
  return imagePaint(imageId(c), [...U, o[0]].map(tidy), [...V, o[1]].map(tidy), c.slice(c.lastIndexOf('|') + 1) || null);
}

/**
 * The paint of a mesh triangle (corners pts, UVs uvs) whose picture may sit where its UVs say and not where its paint says (an
 * imported model): the same picture, mapped as the UVs map it. `seen` gives the triangles of one flat side one paint.
 */
export function mappedPaint(c, pts, uvs, seen) {
  // a ten-thousandth of the picture, and more far from the origin, where a mesh's 32-bit corners are coarser
  const follows = (m) => pts.every((p, k) => uvAt(m, p).every((v, j) => Math.abs(v - uvs[k][j]) < 1e-4 + 1e-6 * (Math.abs(m[4 * j] * p[0]) + Math.abs(m[4 * j + 1] * p[1]) + Math.abs(m[4 * j + 2] * p[2]) + Math.abs(m[4 * j + 3]))));
  const mapping = (x) => x.split('|')[1].split(',').map(Number);
  if (follows(mapping(c))) return c;
  const key = c + planeKey(pts);
  if (!seen.has(key)) seen.set(key, { all: [], at: new Map() });
  const side = seen.get(key), corners = pts.map((p) => p.map((v) => Math.round(v * 1e5)).join());
  // a picture's triangles hang together, so look at those sharing a corner, then at a few of the side's others: comparing
  // with every mapping of the side takes minutes on a mesh whose every quad has its own
  const fits = (e) => follows(e.m);
  let found = corners.flatMap((k) => side.at.get(k) || []).find(fits) || side.all.slice(-4).find(fits) || side.all.slice(0, 4).find(fits);
  if (!found) {
    const m = uvMap(pts, uvs);
    if (!m) return c;
    found = { paint: imagePaint(imageId(c), m.slice(0, 4), m.slice(4), c.slice(c.lastIndexOf('|') + 1) || null) };
    found.m = mapping(found.paint);
    side.all.push(found);
  }
  for (const k of corners) {
    if (!side.at.has(k)) side.at.set(k, []);
    if (!side.at.get(k).includes(found)) side.at.get(k).push(found);
  }
  return found.paint;
}

/**
 * Every solid under definition d0 placed at matrix m0: its own faces, and those of each thing placed in it, one list each,
 * in the coordinates m0 leads to, facing outwards also where mirrored. `color` is the paint of the placement that holds d0.
 * paint[i] = what triangle i shows (its face's paint, else the nearest placement's; none = undefined), its picture mapping
 * moved into the coordinates `into` leads to. `bases`, when given, gets for each paint made from a mesh's UVs the paint the
 * face itself has. `kept` = d0 stays the object: if it is a mesh with UVs, every face of it is given its corners' mapping,
 * under a stand-in picture where its paint is none. `own` = the object's paint, for a tool that leaves the object's own
 * faces without one (in place of `color`): a part inside it shows that paint mapped in the part's own coordinates, which
 * is paint of its own where the object's would sit elsewhere. side[i] = which face of its definition triangle i is of.
 */
export function solidBodies(model, d0, m0, color = null, into = IDENT, bases = null, kept = false, own = null) {
  const out = [], object = own && movePaint(own, mmul(into, m0));
  const visit = (d, m, col, depth) => {
    if (!d || depth > 32) return;
    const mirrored = det3(m) < 0, T = mmul(into, m), tris = [], paint = [], side = [], done = new Map();
    const moved = (c) => (c ? done.get(c) || done.set(c, movePaint(c, T)).get(c) : undefined);   // the paint of many triangles is one
    // a part inside maps the object's paint by its own points; where that puts it just as the object's sits, it stays the object's
    const inherited = depth ? own : null;
    const at = (c, theirs = !c) => { const p = moved(c || inherited); return theirs && p === object ? undefined : p; };
    const add = (local, c, f) => {
      const p = local.map((q) => apply(m, q));
      tris.push(mirrored ? [p[0], p[2], p[1]] : p);
      paint.push(c);
      side.push(f);
    };
    const mesh = d.mesh && d.shown;
    if (mesh?.attrArray('uv')) {   // a mesh's own picture mapping is in its corners, not in its faces
      const tri = mesh.triangulate({ hidden: true }), seen = new Map(), stands = new Map(), every = kept && !depth;
      const standFor = (key) => stands.get(key) || stands.set(key, imagePaint('uvkeep' + stands.size, [0, 0, 0, 0], [0, 0, 0, 0])).get(key);
      for (let i = 0; i < tri.n; i++) {
        const corners = [0, 1, 2].map((k) => tri.tri[3 * i + k]), local = corners.map((h) => mesh.pos(mesh.hV[h])), face = mesh.facePaint(tri.face[i]) || null;
        // on the object that is kept, a face that shows the object's paint, or a plain one of its own, keeps that apart from
        // its mapping: the stand-in says which it was
        const shown = face || col || inherited, from = every && !(face && isImagePaint(face)) ? standFor(`${face || ''}\n${shown}`) : shown;
        const c = isImagePaint(from) ? mappedPaint(from, local, corners.map((h) => mesh.uv(h)), seen) : from;
        const shows = at(c, !face && !col);
        if (c !== shown) bases?.set(shows, every ? face : shown);
        add(local, shows, tri.face[i]);
      }
    } else {
      for (const [fid, f] of d.faces) {
        const shows = at(f.color || col);
        for (const tri of faceTris(d, f)) add(tri.map((v) => d.verts.get(v)), shows, fid);
      }
    }
    if (tris.length) out.push({ tris, paint, side });
    for (const sub of d.insts.values()) visit(model.def(sub.def), mmul(m, sub.m), sub.color || col, depth + 1);
  };
  visit(d0, m0, color, 0);
  return out;
}

/** Does definition d, or anything placed in it, draw its pictures from the UVs of a mesh? */
export function hasUVs(model, d, depth = 0) {
  return !!d && depth <= 32 && (!!(d.mesh && d.shown?.attrArray('uv')) || [...d.insts.values()].some((i) => hasUVs(model, model.def(i.def), depth + 1)));
}

/** The paint all the faces of these bodies show, or undefined when they differ (or show none). */
export function onePaint(bodies) {
  const all = bodies.flatMap((b) => b.paint);
  return all.length && all.every((x) => x === all[0]) ? all[0] : undefined;
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** The unit normal of a triangle, its part along `axis` taken off when one is given; null when nothing is left. */
function facing([a, b, c], axis = null) {
  const u = sub(b, a), v = sub(c, a);
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (axis) { const k = dot(n, axis); n = [n[0] - k * axis[0], n[1] - k * axis[1], n[2] - k * axis[2]]; }
  const l = Math.hypot(n[0], n[1], n[2]);
  return l > 0 ? [n[0] / l, n[1] / l, n[2] / l] : null;
}
/**
 * Such triangles cut where one lies over two paints of the faces under it, or over a painted face and past its edge (a
 * tongue reaches a little into its board), so that carryPaint can give each piece its own. → tris itself when none does.
 */
export function cutByPaint(tris, bodies) {
  const r = overlay(tris, tris.map(() => undefined), { tris: bodies.flatMap((b) => b.tris), paint: bodies.flatMap((b) => b.paint) });
  return r ? r.tris : tris;
}

/**
 * Paint for the triangles a tool has worked out by itself (Punch, Channel, Stretch, Wood joint, Flexi links): each takes
 * that of the face it lies on. bodies = solidBodies() of the solid as it was, in the triangles' coordinates. where(c) →
 * {p, axis?, move?}: where on the old solid to look for a triangle centred on c (Stretch moves parts and draws a section
 * out along `axis`); `move` brings a picture from there. A triangle that lies on no face is new (the wall of a hole, a
 * tongue) and takes `other`. → paint per triangle, or null when the solid shows none and `other` gives none.
 */
export function carryPaint(tris, bodies, { other = onePaint(bodies), where = (c) => ({ p: c }) } = {}) {
  const src = bodies.flatMap((b) => b.tris), paint = bodies.flatMap((b) => b.paint);
  if (!other && !paint.some(Boolean)) return null;
  const tree = new BoxTree(boxesOf(src.length, (i) => src[i], 1e-5));
  const turned = volume6(tris) < 0 ? -1 : 1;   // a mirrored placement hands the tool its triangles inside out
  return tris.map((tri) => {
    const { p, axis = null, move = null } = where([0, 1, 2].map((k) => (tri[0][k] + tri[1][k] + tri[2][k]) / 3));
    const n = facing(tri, axis);
    // the face it lies on that looks the same way; else one that looks the other way, as those of a mirrored part do. A
    // point moved along `axis` is as far off a face that slants to it as it was moved: up to 20 µm
    let hit = -1, back = -1;
    const reach = axis ? 3e-5 : 1e-5;
    if (n) tree.box(p.map((x) => x - reach), p.map((x) => x + reach), (i) => {
      const m = facing(src[i], axis), d = m ? turned * dot(n, m) : 0;
      if (Math.abs(d) > 0.99 && holds(src[i], p, reach)) { if (d > 0) hit = i; else back = i; }
      return hit >= 0;
    });
    if (hit < 0) hit = back;
    if (hit < 0) return other || undefined;
    return move && paint[hit] ? movePaint(paint[hit], move) : paint[hit];
  });
}
