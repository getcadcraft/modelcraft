/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solids.js — Union, Subtract, Intersect (0.4 M9), Trim, Split and Outer shell (0.14 MW.229) on closed groups and components. DOM-free: bin/test-modelcraft.mjs
 * runs it in Node. The work is done by manifold-3d (Apache-2.0, vendored; the build's import map names it), loaded the
 * first time a solid tool runs — the same method as CadCraft's boolean3d.js (0.4 C12).
 *
 *   manifold(load?)                              → Promise<the manifold module> (once)
 *   solidOp(M, model, path, op, keep, cut = [])  op 'union' | 'subtract' | 'intersect' on placements of the open context
 *                                                `path`: keep = the solids to join or intersect (subtract: the ones cut);
 *                                                cut = the ones taken away (subtract only, any number). In one change of the
 *                                                model (one undo step) keep[0] takes the result as its shape and stays the same
 *                                                placement (MW.1741): its name, tag, colour, folder and the rest, and its place
 *                                                in sets, scenes and dimensions; the others are removed. A group or component
 *                                                of solids counts as one. → {iid, faces, volume, closed, missed: cutters that
 *                                                touched nothing and were left, pieces: the separate bodies in the result (more
 *                                                than iids when a placement holds several)}. Throws Error with a plain message
 *                                                when a placement is not a solid or the result is empty.
 *                                                Every op keeps each face's paint; faces a cut made take the cutter's.
 *                                                0.14 MW.229, three more values of op, each one undo step:
 *                                                'trim'  keep = [the solid cut], cut = [the cutter]: keep − cutter takes keep's
 *                                                        place, name, colour and tag; the cutter is not touched.
 *                                                'split' keep = [A, B]: A − B, B − A and A ∩ B ("A ∩ B", A's colour and tag);
 *                                                        an empty piece is not made. → also iids (the pieces).
 *                                                'shell' keep = one or more: their union with everything enclosed inside the
 *                                                        outer skin removed.
 *   isSolid(model, def, iid)                     → is that placement a closed solid (its geometry and everything in it)?
 *   bodyCount(def, m)                            → how many separate bodies its own faces make, placed at m
 *
 * Solids are welded and moved near their common middle before manifold sees them (its vertices are 32-bit floats), and
 * back after on a 1 µm grid; coplanar triangles of the result are merged into one face per flat side (mergeCoplanar).
 */
import { faceTris, meshDef, solidInfo, mergeCoplanar, meshFromGeometry, copyOwnGeometry, vAdd, eAdd, fAdd, edgeFaces, pruneSplines, isStacked, Def, isImagePaint } from './model.js';
import { LIMITS } from './mesh.js';
import { apply, mmul, translation, invert, det3, ident, newell, add, sub, mul, dot, cross, norm, perp, polyArea3 } from './vec.js';
import { BoxTree, boxesOf } from './bvh.js';
import { solidBodies, movePaint, hasUVs } from './solid-paint.js';
import { faceTable, faceNumbers, joinSolids, facing, volume6, overlay, mend, unwall, unfin, planeKey, normal, inside, shownUV, slack } from './solid-union.js';
import { t } from './i18n.js';

let modulePromise = null;
/** The manifold-3d module, set up once. `load` lets Node tests pass the vendored file. */
export function manifold(load = () => import('manifold-3d')) {
  modulePromise ??= load().then(async (mod) => { const M = await (mod.default || mod)(); M.setup(); return M; });
  return modulePromise;
}

/**
 * Every triangle of definition `d` placed at matrix `m0` (its faces and everything nested in it), in the coordinates `m0` leads to.
 * With more than one paint, `.ids` numbers them apart for toManifold (MW.1741).
 */
export function defTris(model, d0, m0) {
  const out = [], paint = [];
  // a mesh with UVs may show one picture placed differently face by face: numbered by what each shows, so no cut mixes them
  if (hasUVs(model, d0)) {
    for (const b of solidBodies(model, d0, m0)) b.tris.forEach((tri, i) => { out.push(tri); paint.push(b.paint[i]); });
    const ids = faceNumbers(out, paint);
    if (ids) out.ids = ids;
    return out;
  }
  const visit = (d, m, color, depth) => {
    if (!d || depth > 32) return;
    // a mirrored placement turns its triangles inside out: swap two corners so they face outwards again (0.14 MW.229)
    const mirrored = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
    for (const f of d.faces.values()) for (const tri of faceTris(d, f)) { const p = tri.map((v) => apply(m, d.verts.get(v))); out.push(mirrored ? [p[0], p[2], p[1]] : p); paint.push(f.color || color); }
    for (const sub of d.insts.values()) visit(model.def(sub.def), mmul(m, sub.m), sub.color || color, depth + 1);
  };
  visit(d0, m0, null, 0);
  const ids = faceNumbers(out, paint);
  if (ids) out.ids = ids;
  return out;
}
/** Every triangle of placement iid of `def` (its definition and what is nested in it), in def's coordinates. */
function placementTris(model, def, iid) {
  const inst = def.insts.get(iid);
  return inst ? defTris(model, model.def(inst.def), inst.m) : [];
}

/** Is definition d a closed solid (its geometry and everything in it)? 0.14 MW.514: also what a Boolean on a group asks of source and cutter. */
export function defIsSolid(model, d0) {
  let ok = true, any = false;
  const visit = (d, depth) => {
    if (!d || depth > 32 || !ok) return;
    if (d.faces.size) { any = true; if (!solidInfo(d).closed) ok = false; }
    for (const sub of d.insts.values()) visit(model.def(sub.def), depth + 1);
  };
  visit(d0, 0);
  return ok && any;
}
/** Is placement iid of def a closed solid? (Each definition inside it closed on its own, as SketchUp asks.) */
export function isSolid(model, def, iid) {
  const inst = def.insts.get(iid);
  return !!inst && defIsSolid(model, model.def(inst.def));
}

/** Triangles → a manifold Manifold near the origin `o`; throws when they do not close a volume. */
export function toManifold(M, tris, o, name, ids = tris.ids || null) {
  const key = new Map(), verts = [], idx = [], fid = [];
  const vid = (p) => {
    const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const k = q.map((x) => Math.round(x * 1e7)).join(',');   // weld to 0.1 µm
    let i = key.get(k);
    if (i === undefined) { i = verts.length / 3; key.set(k, i); verts.push(q[0], q[1], q[2]); }
    return i;
  };
  tris.forEach((tri, k) => {
    const a = vid(tri[0]), b = vid(tri[1]), c = vid(tri[2]);
    if (a !== b && b !== c && a !== c) { idx.push(a, b, c); if (ids) fid.push(ids[k]); }
  });
  const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(idx), ...(ids ? { faceID: new Uint32Array(fid) } : {}) });
  mesh.merge();
  const man = new M.Manifold(mesh);
  if (man.status() !== 'NoError' || man.isEmpty()) { man.delete?.(); throw new Error(t('app.solid.open', { name })); }
  return man;
}

// ---- 0.14 MW.229: shells (edge-connected bodies) of a triangle soup, and which of them lie inside another. All 64-bit. ----
const weld = (p) => Math.round(p[0] * 1e7) + ',' + Math.round(p[1] * 1e7) + ',' + Math.round(p[2] * 1e7);

/** Triangles → one list per body (triangles that share an edge belong together). */
function shells(tris) {
  const up = tris.map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const edge = new Map();
  tris.forEach((tri, i) => {
    const k = tri.map(weld);
    for (let j = 0; j < 3; j++) {
      const a = k[j], b = k[(j + 1) % 3];
      if (a === b) continue;
      const e = a < b ? a + '|' + b : b + '|' + a, other = edge.get(e);
      if (other === undefined) edge.set(e, i); else up[find(i)] = find(other);
    }
  });
  const out = new Map();
  tris.forEach((tri, i) => { const r = find(i); if (!out.has(r)) out.set(r, []); out.get(r).push(tri); });
  return [...out.values()];
}

/** The bodies that do not lie inside another one (up to 64 corners of each are tried, so bodies that only overlap stay). */
function outerBodies(bodies) {
  if (bodies.length < 2) return bodies;
  const info = bodies.map((body) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], pts = new Map();
    for (const tri of body) for (const p of tri) { pts.set(weld(p), p); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
    const list = [...pts.values()], step = Math.max(1, Math.ceil(list.length / 64));
    return { lo, hi, samples: list.filter((_, i) => i % step === 0) };
  });
  const within = (i, j) => info[i].lo.every((v, k) => v >= info[j].lo[k] - 1e-7 && info[i].hi[k] <= info[j].hi[k] + 1e-7)
    && info[i].samples.every((p) => inside(p, bodies[j]));
  return bodies.filter((_, i) => !bodies.some((__, j) => j !== i && within(i, j) && !(j > i && within(j, i))));
}

/**
 * 0.15 MW.629: which triangles of one solid are one smooth surface. Triangles that share an edge and bend less than 25° there
 * (the rule a pulled circle uses for its soft edges) get the same number; a box corner (90°) keeps its faces apart. The numbers
 * start at `base` so two solids never share one. → {ids, next, flat}. Manifold carries them through Union, Subtract and Intersect.
 * `side`: the face each triangle is of. `flat`: the numbers that stand for one face, or for several that lie in one plane, all of
 * them together within 2 µm: after a cut, when the corners lie on their grid, a flat side can no longer be told from a fine round.
 */
export function smoothIds(tris, base = 1, side = null) {
  const up = tris.map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const nrm = tris.map(([a, b, c]) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  });
  const edge = new Map(), COS = Math.cos(25 * Math.PI / 180);
  tris.forEach((tri, i) => {
    const k = tri.map(weld);
    for (let j = 0; j < 3; j++) {
      const a = k[j], b = k[(j + 1) % 3];
      if (a === b) continue;
      const e = a < b ? a + '|' + b : b + '|' + a, list = edge.get(e);
      if (list) list.push(i); else edge.set(e, [i]);
    }
  });
  for (const list of edge.values()) {
    if (list.length !== 2) continue;   // open or doubled edge: leave it hard
    const [p, q] = list;
    if (nrm[p][0] * nrm[q][0] + nrm[p][1] * nrm[q][1] + nrm[p][2] * nrm[q][2] > COS) up[find(p)] = find(q);
  }
  const num = new Map(), ids = tris.map((_, i) => { const r = find(i); if (!num.has(r)) num.set(r, base + num.size); return num.get(r); });
  const all = new Map();
  tris.forEach(([a, b, c], i) => {
    const n = cross(sub(b, a), sub(c, a)), q = all.get(ids[i]);
    if (!q) all.set(ids[i], { n, area: 0, side: side?.[i], one: !!side, lo: Infinity, hi: -Infinity });
    else { q.n = add(q.n, n); if (q.one && side[i] !== q.side) q.one = false; }
    all.get(ids[i]).area += Math.hypot(...n);
  });
  // (round a whole circle the directions add up to nothing: that is no plane)
  for (const q of all.values()) { q.bent = Math.hypot(...q.n) < 0.99 * q.area; q.n = norm(q.n); }
  tris.forEach((tri, i) => { const q = all.get(ids[i]); if (!q.one) for (const p of tri) { const d = dot(q.n, p); if (d < q.lo) q.lo = d; if (d > q.hi) q.hi = d; } });
  return { ids, next: base + num.size, flat: [...all].filter(([, q]) => q.one || (!q.bent && q.hi - q.lo <= 2e-6)).map(([id]) => id) };
}

/** A manifold result as triangles: back from 32-bit floats, each corner on a 1 µm grid of the model (exact sizes stay exact), relative to o again. */
export function trisOf(r, o) {
  if (r.isEmpty()) return [];
  const g = r.getMesh();
  const r6 = (v, k) => Math.round((o[k] + v) * 1e6) / 1e6 - o[k];
  const P = (i) => [r6(g.vertProperties[i * g.numProp], 0), r6(g.vertProperties[i * g.numProp + 1], 1), r6(g.vertProperties[i * g.numProp + 2], 2)];
  const polys = [];
  for (let i = 0; i < g.triVerts.length; i += 3) polys.push([P(g.triVerts[i]), P(g.triVerts[i + 1]), P(g.triVerts[i + 2])]);
  if (g.faceID && g.faceID.length === polys.length) polys.ids = Array.from(g.faceID);   // 0.15 MW.629: the smooth surface of each triangle
  return polys;
}

/** A piece with no volume to speak of, or no more than 2 µm thick all over (the skin two solids only touch along). */
export const nothing = (polys) => Math.abs(volume6(polys)) / 6 < 1e-15 + 1e-6 * polys.reduce((a, tri) => a + polyArea3(tri), 0);

/**
 * How many separate bodies a definition's own faces make, placed at matrix `m`. Faces that share an edge are of one body, so
 * two bodies that only meet along a line or at a corner are two. A hollow inside a body (its skin faces the other way) and a
 * skin of no volume are none.
 */
export function bodyCount(def, m = ident()) {
  const up = new Map([...def.faces.keys()].map((id) => [id, id]));
  const find = (i) => { while (up.get(i) !== i) { up.set(i, up.get(up.get(i))); i = up.get(i); } return i; };
  for (const [first, ...rest] of edgeFaces(def).values()) for (const id of rest) up.set(find(id), find(first));
  const skins = new Map();
  for (const [id, f] of def.faces) { const r = find(id); if (!skins.has(r)) skins.set(r, []); skins.get(r).push(f); }
  if (skins.size < 2) return skins.size;
  const solid = [...skins.values()].map((fs) => fs.flatMap((f) => faceTris(def, f).map((tri) => tri.map((v) => apply(m, def.verts.get(v)))))).filter((tris) => !nothing(tris));
  const volumes = solid.map(volume6), most = volumes.reduce((a, v) => (Math.abs(v) > Math.abs(a) ? v : a), 0);   // the largest is never a hollow
  return volumes.filter((v) => v > 0 === most > 0).length;
}

const LABELS = { union: 'app.solid.union', subtract: 'app.solid.subtract', intersect: 'app.solid.intersect', trim: 'app.solid.trim', split: 'app.solid.split', shell: 'app.solid.shell' };

/**
 * Edges between two triangles of one smooth input surface turn soft (0.15 MW.629); edges where different surfaces meet stay as
 * meshDef left them. → the soft edges mergeCoplanar may take out. An edge between two paints is never one of them (MW.1741), and
 * on a flat side it turns hard, so each paint is a face of its own. `one`, when given, gets those that lie inside one flat side
 * of the input (polys.sides).
 */
export function softenSmooth(nd, polys, base = (c) => c, one = null) {
  const two = new Map();   // vertex pair → the colors of the faces on it
  for (const f of nd.faces.values()) for (const l of f.loops) for (let i = 0; i < l.length; i++) {
    const k = pair(l[i], l[(i + 1) % l.length]);
    if (!two.has(k)) two.set(k, []);
    two.get(k).push(f.color);
  }
  const differs = (e) => { const c = two.get(pair(e.a, e.b)); return !!c && c.length === 2 && c[0] !== c[1]; };
  // two mappings of one paint, as the corners of a textured mesh give, meet in an edge that is not drawn, but stay two faces
  const mapped = (e) => { const c = two.get(pair(e.a, e.b)); return base(c[0]) === base(c[1]); };
  const all = () => [...nd.edges].filter(([, e]) => { if (e.soft && differs(e)) delete e.soft; return e.soft; }).map(([id]) => id);
  if (!polys.ids) return all();
  const at = (p) => Math.round(p[0] * 1e5) + ',' + Math.round(p[1] * 1e5) + ',' + Math.round(p[2] * 1e5);
  const byTri = new Map();
  polys.forEach((tri, i) => byTri.set(tri.map(at).sort().join('|'), polys.ids[i]));
  const of = new Map();   // face id → smooth id
  for (const [fid, f] of nd.faces) {
    if (f.loops.length !== 1 || f.loops[0].length !== 3) continue;
    const id = byTri.get(f.loops[0].map((v) => at(nd.verts.get(v))).sort().join('|'));
    if (id !== undefined) of.set(fid, id);
  }
  const ef = new Map();
  for (const [fid, f] of nd.faces) {
    const l = f.loops[0];
    for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length], k = a < b ? a + '|' + b : b + '|' + a; if (!ef.has(k)) ef.set(k, []); ef.get(k).push(fid); }
  }
  // a smooth surface that is one flat plane (a side of the input) may be merged into one face; a curved one keeps its triangles
  // (flat: all its corners within 10 µm of one plane, as the points of a cut can lie several µm off it; mergeCoplanar joins
  // only what one plane holds. The plane is that of all its triangles together: one small triangle's own can lean so much that
  // the far side of a turned board seemed to leave it)
  const sum = new Map(), span = new Map(), flat = new Map();
  polys.forEach(([a, b, c], i) => {
    const n = cross(sub(b, a), sub(c, a)), id = polys.ids[i], s = sum.get(id);
    sum.set(id, s ? (dot(s, n) < 0 ? sub(s, n) : add(s, n)) : n);
  });
  for (const [id, n] of sum) { sum.set(id, norm(n)); span.set(id, [Infinity, -Infinity]); }
  polys.forEach((tri, i) => {
    const n = sum.get(polys.ids[i]), s = span.get(polys.ids[i]);
    for (const p of tri) { const d = dot(n, p); if (d < s[0]) s[0] = d; if (d > s[1]) s[1] = d; }
  });
  for (const [id, [lo, hi]] of span) flat.set(id, hi - lo <= 1e-5);
  const merge = [];
  for (const [eid, e] of nd.edges) {
    const fs = ef.get(e.a < e.b ? e.a + '|' + e.b : e.b + '|' + e.a) || [];
    if (fs.length !== 2) continue;
    if (of.has(fs[0]) && of.get(fs[0]) === of.get(fs[1])) {
      e.soft = true;
      if (flat.get(of.get(fs[0]))) { if (!differs(e)) { merge.push(eid); if (polys.sides?.has(of.get(fs[0]))) one?.add(eid); } else if (!mapped(e)) delete e.soft; }
    } else if (e.soft && !(of.has(fs[0]) && flat.get(of.get(fs[0])) === false) && !(of.has(fs[1]) && flat.get(of.get(fs[1])) === false)) {
      if (!differs(e)) merge.push(eid); else if (!mapped(e)) delete e.soft;
    }
  }
  return merge;
}

const pair = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

/** A result's faceIDs (MW.1741) back as each triangle's smooth surface (`ids`) and paint. */
export function dress(polys, table) {
  if (!polys.ids) return polys;
  const a = polys.ids.map((i) => table.get(i));
  polys.ids = a.map((x) => x.smooth);
  polys.sides = table.sides;
  polys.paint = a.map((x) => x.paint);
  return polys;
}

/**
 * Result triangles as the faces of a definition of their own: painted, smooth surfaces soft, one face per flat side of one
 * paint. `color` is the paint of the placement that takes it: a face with that same paint is left unpainted.
 * MW.1741: manifold's corners can be off by a hair, where solids touch or round a seam between two paints, and a flat side
 * then cannot always be rebuilt. When the result is not sound (judge), walls of no width are taken out; then the sides that
 * went wrong stay as triangles; then the sides with two paints too; then every triangle stays.
 */
export function painted(model, polys, name, color = undefined, bases = null, walls = true) {
  const uncut = polys.uncut, sides = polys.sides;   // the triangles before their paint cut them up; the surfaces that were one flat side
  // a wall of no width, as manifold, mend() or unwall() can leave one, goes before anything is built
  const bare = (list) => {
    const r = unfin(list);
    if (!r) return list;
    if (list.ids) r.tris.ids = r.from.map((i) => list.ids[i]);
    if (list.paint) r.tris.paint = r.from.map((i) => list.paint[i]);
    return r.tris;
  };
  polys = bare(polys);
  const shown = (list) => list.map((_, i) => (list.paint?.[i] === color ? undefined : list.paint?.[i]));
  const soften = bases ? (c) => (bases.has(c) ? bases.get(c) : c) || color || null : undefined;
  const make = (list, paint, which = (nd, eids) => eids) => {
    const nd = meshDef(model, list.map((tri, i) => ({ loops: [tri], color: paint[i] })), name, 'group');
    const one = new Set();
    list.sides = sides;
    mergeCoplanar(nd, which(nd, softenSmooth(nd, list, soften, one)), one);
    return nd;
  };
  // the triangles as they come, first: where that is sound, nothing needs mending
  const whole = make(polys, shown(polys));
  if (judge(polys, shown(polys))(whole)) return whole;
  // a triangle of no area would be left out of the faces and open the surface: its neighbours are cut at its corners instead
  const fixed = mend(polys);
  if (fixed) {
    const { ids, paint } = polys;
    polys = fixed.tris;
    if (ids) polys.ids = fixed.from.map((i) => ids[i]);
    if (paint) polys.paint = fixed.from.map((i) => paint[i]);
    polys = bare(polys);
  }
  const colors = shown(polys);
  const build = (paint, which) => make(polys, paint, which);
  const sound = judge(polys, colors);
  const first = fixed ? build(colors) : whole;
  const only = (nd) => { for (const other of [whole, first]) if (other !== nd) model.defs.delete(other.id); return nd; };
  if (fixed && sound(first)) return only(first);
  const tried = (nd, ok) => { if (ok) return only(nd); model.defs.delete(nd.id); return null; };
  // two solids that only touch can leave a wall of no width, which two paints keep the merging from cancelling: it is taken
  // out before anything keeps triangles as they are, which would keep the wall with them
  const open = walls && unwall(polys);
  if (open) {
    open.tris.paint = open.from.map((i) => polys.paint?.[i]);
    if (polys.ids) open.tris.ids = open.from.map((i) => polys.ids[i]);
    open.tris.sides = sides;
    const nd = painted(model, open.tris, name, color, bases, false);
    const made = tried(nd, judge(open.tris, open.from.map((i) => colors[i]))(nd));
    if (made) return made;
  }
  const bad = wrongSides(first, polys);
  const tries = [
    ...(bad.length ? [() => build(colors, (nd, eids) => offSides(nd, eids, bad))] : []),
    ...(new Set(colors).size > 1 ? [() => build(colors, onePaintSides)] : []),
    () => build(colors, () => []),
  ];
  for (const again of tries) {
    const nd = again(), made = tried(nd, sound(nd));
    if (made) return made;
  }
  // solids that only touch along a line share an edge there, which is not solid as it stands
  for (const again of [() => build(colors), ...tries]) {
    const nd = again(), made = tried(nd, unpinch(nd) && sound(nd));
    if (made) return made;
  }
  // far from the middle, the cuts the paint made may not close: the solid without them, each face in one of its paints
  if (uncut) {
    const nd = painted(model, uncut, name, color, bases, walls), made = tried(nd, judge(uncut, shown(uncut))(nd));
    if (made) return made;
  }
  // nothing is sound: manifold's own triangles do not close either. The closed one, if only one of the two is
  return only(!solidInfo(whole).closed && solidInfo(first).closed ? first : whole);
}

/**
 * Is a definition built from these triangles, shown in these paints, sound (MW.1741)? It returns that test: the faces close
 * the volume the triangles do, turned one way round, as the next solid tool needs them; each is cut cleanly; and each paint
 * covers what it did.
 */
export function judge(tris, colors) {
  const volume = Math.abs(volume6(tris)) / 6, tol = slack(tris);
  const want = new Set(colors).size > 1 ? byPaint(tris.map((tri, i) => [colors[i], polyArea3(tri)])) : null;
  return (nd) => {
    const info = solidInfo(nd);
    if (!info.closed || !(Math.abs(Math.abs(info.volume) - volume) <= 1e-4 * volume + 1e-12)) return false;
    if (!oneWay(nd) || [...nd.faces.values()].some((f) => cutBadly(nd, f, tol))) return false;
    if (!want) return true;
    const got = byPaint([...nd.faces.values()].map((f) => [f.color, f.loops.reduce((a, l, i) => a + (i ? -1 : 1) * polyArea3(l.map((v) => nd.verts.get(v))), 0)]));
    return [...new Set([...want.keys(), ...got.keys()])].every((c) => Math.abs((want.get(c) || 0) - (got.get(c) || 0)) <= 1e-4 * (want.get(c) || 0) + 1e-8);
  };
}
/** [[paint, area] …] → paint → its area. */
const byPaint = (list) => list.reduce((out, [c, a]) => out.set(c, (out.get(c) || 0) + a), new Map());

/** Do the triangles the faces are drawn with meet side to side, each side run once each way? */
function oneWay(nd) {
  const runs = new Set();
  for (const f of nd.faces.values()) {
    for (const [a, b, c] of faceTris(nd, f)) {
      if (a === b || b === c || a === c) continue;
      for (const k of [a + '>' + b, b + '>' + c, c + '>' + a]) {
        if (runs.has(k)) return false;
        runs.add(k);
      }
    }
  }
  return [...runs].every((k) => { const i = k.indexOf('>'); return runs.has(k.slice(i + 1) + '>' + k.slice(0, i)); });
}

/**
 * An edge with four faces, where two solids only touch along a line: the two faces that bound one of them there get a
 * corner half way along it, so each has sides of its own and two faces at each. → was there any such edge?
 */
function unpinch(nd) {
  const uses = new Map();   // edge → the places it is used
  for (const f of nd.faces.values()) for (const loop of f.loops) loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length], k = pair(a, b);
    if (!uses.has(k)) uses.set(k, []);
    uses.get(k).push({ f, loop, a, b });
  });
  let found = false;
  for (const at of uses.values()) {
    if (at.length !== 4) continue;
    const { a, b } = at[0], p = nd.verts.get(a), e = norm(sub(nd.verts.get(b), p)), u = perp(e), v = cross(e, u);
    // each face's turn round the edge, from the direction that leads into it
    const round = at.map((x) => {
      const into = cross(newell(x.f.loops[0].map((i) => nd.verts.get(i))), sub(nd.verts.get(x.b), nd.verts.get(x.a)));
      return { ...x, forward: x.a === a, turn: Math.atan2(dot(into, v), dot(into, u)) };
    }).sort((x, y) => x.turn - y.turn);
    // the solid lies counterclockwise from a face that runs b→a, up to the next one, which runs a→b
    const i = round.findIndex((x, i) => !x.forward && round[(i + 1) % 4].forward);
    if (i < 0) continue;
    const m = vAdd(nd, mul(add(p, nd.verts.get(b)), 0.5)), had = nd.edges.get(eAdd(nd, a, b));
    for (const id of [eAdd(nd, a, m), eAdd(nd, m, b)]) Object.assign(nd.edges.get(id), had.soft ? { soft: true } : {}, had.hidden ? { hidden: true } : {});
    for (const x of [round[i], round[(i + 1) % 4]]) x.loop.splice(x.loop.findIndex((c, j) => c === x.a && x.loop[(j + 1) % x.loop.length] === x.b) + 1, 0, m);
    found = true;
  }
  return found;
}

/** Does an outline of face f touch itself or another of its outlines? */
function touches(nd, f, tol) {
  const near = (p, a, b) => { const d = sub(b, a), w = sub(p, a), k = Math.max(0, Math.min(1, dot(w, d) / (dot(d, d) || 1))); return Math.hypot(w[0] - k * d[0], w[1] - k * d[1], w[2] - k * d[2]) < tol; };
  const corners = f.loops.flat();
  if (corners.length < 4) return false;
  if (new Set(corners).size < corners.length) return true;
  const sides = f.loops.flatMap((l) => l.map((a, i) => [a, l[(i + 1) % l.length]]));
  const tree = new BoxTree(boxesOf(sides.length, (i) => sides[i].map((v) => nd.verts.get(v)), tol));
  return corners.some((v) => {
    const p = nd.verts.get(v);
    let found = false;
    tree.box(p, p, (i) => { const [a, b] = sides[i]; found = a !== v && b !== v && near(p, nd.verts.get(a), nd.verts.get(b)); return found; });
    return found;
  });
}

/**
 * Does faceTris cut face f cleanly: triangles that face its way, cover just its area and meet side to side up to its
 * outlines? It does for most faces whose outlines touch (two squares of another paint meeting at a corner), not for all,
 * and nothing is to be made of an outline that runs back over itself.
 */
function cutsClean(nd, f, tol) {
  const at = (v) => nd.verts.get(v), loops = f.loops.map((l) => l.map(at)), n = newell(loops[0]);
  const want = loops.reduce((a, l, i) => a + (i ? -1 : 1) * polyArea3(l), 0);
  if (runsBack(loops.flatMap((l) => l.map((p, i) => [p, l[(i + 1) % l.length]])), tol)) return false;
  const open = new Map();   // a side run one way more often than the other
  let got = 0;
  for (const [a, b, c] of faceTris(nd, f)) {
    const area = dot(cross(sub(at(b), at(a)), sub(at(c), at(a))), n) / 2;
    if (area < -1e-9 * want) return false;
    got += area;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      const back = open.get(v + '>' + u);
      if (back) open.set(v + '>' + u, back - 1);
      else open.set(u + '>' + v, (open.get(u + '>' + v) || 0) + 1);
    }
  }
  for (const l of f.loops) for (let i = 0; i < l.length; i++) {
    const k = l[i] + '>' + l[(i + 1) % l.length], had = open.get(k);
    if (!had) return false;
    open.set(k, had - 1);
  }
  return Math.abs(got - want) <= 1e-7 * want + 1e-12 && [...open.values()].every((x) => !x);
}
const cutBadly = (nd, f, tol) => touches(nd, f, tol) && !cutsClean(nd, f, tol);
/** Do two of these sides [a, b] lie along one another for more than a point, as near as `tol`? */
function runsBack(sides, tol) {
  const tree = new BoxTree(boxesOf(sides.length, (i) => sides[i], tol));
  return sides.some(([a, b], j) => {
    const d = sub(b, a), l = Math.hypot(d[0], d[1], d[2]);
    if (!l) return false;
    const u = mul(d, 1 / l), along = (p) => dot(sub(p, a), u), off = (p) => { const w = sub(p, a), k = dot(w, u); return Math.hypot(w[0] - k * u[0], w[1] - k * u[1], w[2] - k * u[2]); };
    let found = false;
    tree.box([0, 1, 2].map((k) => Math.min(a[k], b[k])), [0, 1, 2].map((k) => Math.max(a[k], b[k])), (i) => {
      const [c, e] = sides[i];
      found = i !== j && off(c) < tol && off(e) < tol && Math.min(l, Math.max(along(c), along(e))) - Math.max(0, Math.min(along(c), along(e))) > tol;
      return found;
    });
    return found;
  });
}

/**
 * The flat sides {n, p} where merging went wrong: a face that is not cut cleanly, or faces of another area than the triangles
 * they were made from, facing the same way (where two skins lie on each other, neither way round can be rebuilt, and a face
 * turned round counts for neither).
 */
function wrongSides(nd, polys) {
  const tol = slack(polys), sides = new Map();   // a plane and the way it faces → its area in the triangles and in the faces
  const side = (n, p) => {
    const k = n.map((x) => Math.round(x * 1e4)).join() + ':' + Math.round(dot(n, p) * 1e4);
    if (!sides.has(k)) sides.set(k, { n, p, was: 0, is: 0 });
    return sides.get(k);
  };
  for (const tri of polys) { const n = normal(tri); if (n) side(n, tri[0]).was += polyArea3(tri); }
  for (const f of nd.faces.values()) {
    const loops = f.loops.map((l) => l.map((v) => nd.verts.get(v))), at = side(newell(loops[0]), loops[0][0]);
    at.is += loops.reduce((a, l, i) => a + (i ? -1 : 1) * polyArea3(l), 0);
    at.touch ||= cutBadly(nd, f, tol);
  }
  return [...sides.values()].filter((x) => x.touch || Math.abs(x.was - x.is) > 1e-5 * x.was + 1e-10);
}

/** Of the edges to merge away, those off the sides in `bad`. */
function offSides(nd, eids, bad) {
  const on = (fid) => { const pts = nd.faces.get(fid).loops[0].map((v) => nd.verts.get(v)); return bad.some(({ n, p }) => pts.every((q) => Math.abs(dot(n, sub(q, p))) < 1e-5)); };
  const ef = edgeFaces(nd);
  return eids.filter((id) => { const e = nd.edges.get(id); return !(ef.get(pair(e.a, e.b)) || []).some(on); });
}

/** Of the edges to merge away, those on flat sides that show one paint. */
function onePaintSides(nd, eids) {
  const side = new Map(), paints = new Map();
  for (const [fid, f] of nd.faces) {
    const k = planeKey(f.loops[0].map((v) => nd.verts.get(v)));
    side.set(fid, k);
    if (!paints.has(k)) paints.set(k, new Set());
    paints.get(k).add(f.color);
  }
  const ef = edgeFaces(nd);
  return eids.filter((id) => { const e = nd.edges.get(id); return !(ef.get(pair(e.a, e.b)) || []).some((fid) => paints.get(side.get(fid)).size > 1); });
}

/**
 * Put shape's faces into `def` in place of its own (MW.1741). `toDef` takes shape's coordinates to def's, `toShape` def's old
 * ones to shape's. A corner that stays where one was keeps its number and its exact place, so a dimension stays on it; a
 * number that goes is not used again. A round curve keeps its tag on the edges that stay; an editable curve cut into is no
 * longer editable.
 */
export function rewrite(def, shape, toDef, toShape) {
  let far = 0;
  for (const p of shape.verts.values()) for (const x of p) far = Math.max(far, Math.abs(x));
  const tol = 2e-6 + far * 3e-7, cell = 4 * tol;   // the 1 µm grid of a result, and manifold's 32-bit corners
  const spot = (p) => p.map((x) => Math.floor(x / cell));
  const grid = new Map();
  for (const [id, p] of def.verts) {
    const q = apply(toShape, p), k = spot(q).join();
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push({ id, p, q });
  }
  const curves = new Map([...def.edges.values()].filter((e) => e.curve).map((e) => [pair(e.a, e.b), e.curve]));
  const perCurve = () => [...def.edges.values()].reduce((n, e) => (e.curve ? n.set(e.curve, (n.get(e.curve) || 0) + 1) : n), new Map());
  const had = perCurve();
  const ids = new Map(), taken = new Map();
  for (const [v, p] of shape.verts) {
    const c = spot(p);
    let best = null, d = tol;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      for (const old of grid.get([c[0] + i, c[1] + j, c[2] + k].join()) || []) {
        const gap = Math.hypot(old.q[0] - p[0], old.q[1] - p[1], old.q[2] - p[2]);
        if (gap <= d && !taken.has(old.id)) { best = old; d = gap; }
      }
    }
    if (best) { ids.set(v, best.id); taken.set(best.id, best.p); }
  }
  def.verts.clear(); def.edges.clear(); def.faces.clear(); def._ek = null;
  for (const [v, p] of shape.verts) {
    if (ids.has(v)) def.verts.set(ids.get(v), taken.get(ids.get(v)));
    else ids.set(v, vAdd(def, apply(toDef, p)));
  }
  for (const e of shape.edges.values()) { const a = ids.get(e.a), b = ids.get(e.b); eAdd(def, a, b, e.soft, curves.get(pair(a, b)), e.hidden); }
  const mirrored = det3(toDef) < 0;
  for (const f of shape.faces.values()) {
    const loops = f.loops.map((l) => l.map((v) => ids.get(v)));
    fAdd(def, mirrored ? loops.map((l) => l.reverse()) : loops, f.color, undefined, f.hidden);
  }
  const has = perCurve();
  for (const id of def.splines.keys()) if (has.get(id) !== had.get(id)) def.splines.delete(id);
  pruneSplines(def);
  def.rev++;
}

/**
 * Union, Subtract and Intersect (MW.1741): the first pick stays the same object. Its placement is kept with all it carries,
 * matrix included, and the result (`polys`, round `o` in the context's coordinates) becomes its shape, in its own
 * coordinates. The shape is rewritten where it is when only this placement shows it; else the placement gets a shape of its
 * own, so the other copies stay as they were.
 */
function keepObject(m, d, iid, polys, o, bases) {
  const inst = d.insts.get(iid), was = m.def(inst.def);
  // the result shows, even where the first pick was hidden; and it is no longer what another program sends updates for,
  // which would put that shape in its place and lose the solids this one has used up
  delete inst.hidden;
  delete inst.link;
  const shape = painted(m, polys, '__solid', inst.color, bases);
  const toDef = mmul(invert(inst.m), translation(o)), toShape = mmul(translation(o.map((v) => -v)), inst.m);
  const shared = (m.instanceCounts().get(was.id) || 0) > 1 || [...m.defs.values()].some((x) => (isStacked(x) && x.mods.src === was.id) || x.dyn?.src === was.id);
  const name = shared && was.kind !== 'group' ? m.uniqueName(was.name.replace(/\s*#\d+$/, '')) : was.name;
  if (was.mesh) {
    const local = new Def(was.id, 'group', was.name);
    rewrite(local, shape, toDef, toShape);
    // Without UVs of its own a mesh is painted by its paints alone, a picture's mapping in the paint. With them the view
    // draws every texture from the corners, so every face gets corners and the paint itself
    const layer = !!was.shown.attrArray('uv');
    const own = (c) => (bases.has(c) ? bases.get(c) : c);   // the face's own paint, where `c` is a mapping made from UVs
    // a mesh holds only so many paints: past that, mappings give way to the paint, then pictures to their average colour
    const faces = [...local.faces.values()];
    const fits = (paint) => new Set(faces.map((f) => paint(f.color)).filter(Boolean)).size <= LIMITS.paints;
    const average = (c) => (isImagePaint(c) ? c.slice(c.lastIndexOf('|') + 1) || null : c);
    const paintOf = [...(layer ? [] : [(c) => c]), own].find(fits) || ((c) => average(own(c)));
    const uvFor = layer ? (c, pts) => shownUV(isImagePaint(c) ? c : own(c) || inst.color, pts) : () => null;
    const { mesh } = meshFromGeometry(local, null, paintOf, uvFor);
    if (shared) {
      const made = m.newMeshDef(mesh, name);
      if (was.fur) made.fur = structuredClone(was.fur);
      inst.def = made.id;
    } else {
      // the same definition, so what names it (a Boolean on another mesh) still finds it; what made its shape is done with
      was.mesh = mesh;
      m.meshes.set(mesh.uid, mesh);
      was.mods = [];
      was.curve = was.soft = was.grow = was.lattice = was.shape = was.maps = null;
      delete was.starter;
    }
  } else {
    let def = was;
    if (shared) {
      def = m.newDef(was.kind, name);
      copyOwnGeometry(was, def);   // the old corners first, so the numbers dimensions hold carry over
      def.name = name;
      inst.def = def.id;
    }
    rewrite(def, shape, toDef, toShape);
    def.insts.clear();   // the solids that were inside are part of the result now
    // a copy's own attribute values sit apart from the table, which may be on the component it was made from: both go along
    const table = (was.dyn && m.def(was.dyn.src)?.attrs) || was.attrs, own = was.dyn?.values || {};
    for (const k of RECIPES) delete def[k];
    const cuts = keptCuts(def);
    if (cuts.length) def.cuts = cuts; else delete def.cuts;
    // attribute values stay; their rules and sizes named parts and lengths of the old shape, so Scale scales the result as drawn
    if (table) def.attrs = { ...structuredClone(table), list: table.list.map(({ axis, ...a }) => (own[a.name] === undefined ? structuredClone(a) : { ...structuredClone(a), text: own[a.name] })), rules: [] };
  }
  m.defs.delete(shape.id);
}

/** What would make a definition's geometry again from something else, or marks it as a ready-made: gone once a solid tool rewrites it. */
const RECIPES = ['mods', 'dyn', 'made', 'gridLabel', 'starter'];

/** The window openings whose hole the result still has, with the side faces it has now (openings.js looks for both). */
function keptCuts(def) {
  return (def.cuts || []).filter((r) => {
    const rims = [r.front, r.back].filter((l) => l.length);
    if (!rims.every((l) => [...def.faces.values()].some((f) => f.loops.slice(1).some((h) => h.length === l.length && h.every((v) => l.includes(v)))))) return false;
    if (!r.jambs.length) return true;
    const rim = new Set([...r.front, ...r.back]), front = new Set(r.front);
    r.jambs = [...def.faces].filter(([, f]) => f.loops[0].every((v) => rim.has(v)) && f.loops[0].some((v) => front.has(v)) && f.loops[0].some((v) => !front.has(v))).map(([id]) => id);
    return r.jambs.length >= r.front.length;
  });
}

/** What holds on to a corner of placement `path` by its number, in any copy of what it stands in: dimensions, leaders, notes. */
function anchorsOn(model, path) {
  const def = model.context(path.slice(0, -1))?.def, iid = path.at(-1), out = [];
  const on = (p) => p.at(-1) === iid && model.context(p.slice(0, -1))?.def === def;
  const visit = (a) => {
    if (!a || typeof a !== 'object') return;
    if (Array.isArray(a.path) && (a.v !== undefined || a.mv !== undefined) && on(a.path)) out.push(a);
    else for (const x of Object.values(a)) visit(x);
  };
  visit([...model.dims.values()]);
  visit(model.sheets);
  return out;
}

export function solidOp(M, model, path, op, keep, cut = [], opts = {}) {
  const ctx = model.context(path);
  if (!ctx) throw new Error(t('app.solid.gone'));
  if (op === 'subtract') cut = [...new Set(cut)].filter((iid) => !keep.includes(iid));   // a solid cannot be taken from itself
  const def = ctx.def, all = [...keep, ...cut];
  // 0.15 MW.629: Split takes keep = [the solid, cutter, cutter, …]; the cutters stay whole when opts.keepCutter (default: with two or more cutters)
  const keepCutter = op === 'split' && (opts.keepCutter ?? keep.length > 2);
  if (op === 'trim' || op === 'split') {
    const right = op === 'trim' ? keep.length === 1 && cut.length === 1 : keep.length >= 2 && !cut.length && (keepCutter || keep.length === 2);
    if (!right || new Set(all).size !== all.length || (op === 'trim' && all.length !== 2)) throw new Error(t('app.solid.pick_two', { op: t(LABELS[op]) }));
  } else if (op === 'shell') {
    if (!all.length) throw new Error(t('app.solid.need.shell'));
  } else if (op === 'subtract' ? !(keep.length && cut.length) : all.length < 2) throw new Error(t(op === 'subtract' ? 'app.solid.need.subtract' : 'app.solid.need.two'));
  const nameOf = (iid) => model.def(def.insts.get(iid)?.def)?.name || t('app.solid.a_solid');
  for (const iid of all) if (!isSolid(model, def, iid)) throw new Error(t('app.solid.open', { name: nameOf(iid) }));
  // MW.1741: Union, Subtract and Intersect keep the first pick; a locked folder refuses that, as it refuses its removal
  const keeps = op === 'union' || op === 'subtract' || op === 'intersect';
  const folder = keeps && model.lockOf(def, keep[0]);
  if (folder) throw new Error(t('m3d.folder.locked', { folder: folder.name }));
  // the origin: the middle of everything, so the 32-bit vertices keep their precision
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const iid of all) for (const tri of placementTris(model, def, iid)) for (const p of tri) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const o = lo.map((v, k) => (v + hi[k]) / 2);
  const made = [];
  const track = (m) => { made.push(m); return m; };
  try {
    // 0.15 MW.629: every input's smooth surfaces get their own numbers; manifold keeps them on the result's triangles.
    // MW.1741: each number stands for a smooth surface and its paint. Each solid inside a pick is taken on its own, so a
    // group of solids that overlap or touch works as one. A picture's mapping goes to the coordinates of the result.
    const first = def.insts.get(keep[0]);
    const into = keeps ? invert(first.m) : translation(o.map((v) => -v));
    const table = faceTable(), picks = new Map(), bases = new Map();
    let nextId = 1;
    for (const iid of all) {
      // the object that is kept: a mesh among them keeps the mapping of its own UVs on every face
      const inst = def.insts.get(iid), solids = solidBodies(model, model.def(inst.def), inst.m, inst.color || null, into, bases, keeps && iid === keep[0]);
      for (const s of solids) {
        const r = smoothIds(s.tris, nextId, s.side);
        for (const id of r.flat) table.sides.add(id);
        s.ids = r.ids.map((id, i) => table.id(id, s.paint[i]));
        nextId = r.next;
      }
      picks.set(iid, solids);
    }
    // A face of a result that lies on a face of an operand, facing the same way, shows that operand's paint: `on` lists such
    // faces {tris, paint} round o, the winner first. Manifold shares a patch where solids lie on each other between them as it likes
    const back = (man, on = []) => {
      const polys = dress(trisOf(man, o), table);
      const r = overlay(polys, polys.paint, { tris: on.flatMap((x) => x.tris), paint: on.flatMap((x) => x.paint) });
      if (!r) return polys;
      r.tris.ids = r.from.map((i) => polys.ids[i]);
      r.tris.sides = polys.sides;
      r.tris.paint = r.paint;
      r.tris.uncut = polys;
      return r.tris;
    };
    const mans = (list) => list.map((x) => x.man);
    const faces = (list) => list.map((x) => x.face);
    const join = (list) => (list.length === 1 ? list[0].man : track(M.Manifold.union(mans(list))));
    const near = (tris) => tris.map((tri) => tri.map((p) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]));
    const flipped = (face) => ({ tris: face.tris.map(([a, b, c]) => [a, c, b]), paint: face.paint });
    // what shows on the surface of several solids joined: nothing of the walls inside them, the earlier one's paint on top
    const surface = (man, list) => { if (list.length === 1) return list[0]; const r = back(man, list); return { tris: r, paint: r.paint }; };
    // a pick: its manifold, and the faces its surface shows
    const of = (iid) => {
      const solids = picks.get(iid);
      const man = joinSolids(M, solids, (s, turned) => track(toManifold(M, turned ? s.tris.map(([a, b, c]) => [a, c, b]) : s.tris, o, nameOf(iid), s.ids)), track);
      return { man, face: surface(man, facing(solids).map((s) => ({ tris: near(s.tris), paint: s.paint }))) };
    };
    // each part: the triangles of one new group, the name it asks for and the pick whose colour and tag it takes
    const parts = [];
    const like = (iid, polys, name = nameOf(iid)) => parts.push({ polys, name, from: def.insts.get(iid) });
    let gone = all, missed = 0;
    if (op === 'split' && keepCutter) {
      const picked = keep.map(of), [a, ...cs] = mans(picked), cutters = keep.slice(1);
      const rest = back(track(a.subtract(M.Manifold.union(cs))), [picked[0].face, ...picked.slice(1).map((c) => flipped(c.face))]), shared = [];
      cs.forEach((c, i) => { const part = back(track(M.Manifold.intersection([a, c])), [picked[0].face, picked[i + 1].face]); if (!nothing(part)) shared.push([cutters[i], part]); });
      if (!shared.length) throw new Error(t('app.solid.split.apart'));
      if (!nothing(rest)) like(keep[0], rest);
      for (const [iid, part] of shared) like(keep[0], part, t('app.solid.split.common', { a: nameOf(keep[0]), b: nameOf(iid) }));
      gone = [keep[0]];   // the cutters stay as they are
    } else if (op === 'split') {
      const picked = keep.map(of), [a, b] = mans(picked);
      const both = back(track(M.Manifold.intersection([a, b])), faces(picked));
      if (nothing(both)) throw new Error(t('app.solid.split.apart'));
      for (const [iid, x, y, mine, other] of [[keep[0], a, b, ...picked], [keep[1], b, a, picked[1], picked[0]]]) { const rest = back(track(x.subtract(y)), [mine.face, flipped(other.face)]); if (!nothing(rest)) like(iid, rest); }
      like(keep[0], both, t('app.solid.split.common', { a: nameOf(keep[0]), b: nameOf(keep[1]) }));
    } else if (op === 'trim') {
      const first = of(keep[0]), other = of(cut[0]), target = first.man, cutter = other.man;
      if (nothing(trisOf(track(M.Manifold.intersection([target, cutter])), o))) throw new Error(t('app.solid.trim.apart'));
      const rest = back(track(target.subtract(cutter)), [first.face, flipped(other.face)]);
      if (nothing(rest)) throw new Error(t('app.solid.empty'));
      like(keep[0], rest);
      gone = keep;   // the cutter stays as it is
    } else if (op === 'shell') {
      // each body of each pick on its own, hollows left out and turned outwards, then joined; what the joining closes in goes too
      const solid = [];
      let hollows = 0;
      for (const iid of all) {
        const id = new Map(picks.get(iid).flatMap((s) => s.tris.map((tri, i) => [tri, s.ids[i]])));
        // the solids of a pick one by one: two that share an edge would be taken for one body that runs through itself
        const found = picks.get(iid).flatMap((s) => shells(s.tris)), outer = outerBodies(found);
        hollows += found.length - outer.length;
        for (const body of outer) {
          const ids = body.map((tri) => id.get(tri));
          const out = volume6(body) < 0 ? body.map(([a, b, c]) => [a, c, b]) : body;
          solid.push({ man: track(toManifold(M, out, o, nameOf(iid), ids)), face: { tris: near(out), paint: ids.map((i) => table.get(i).paint) } });
        }
      }
      // every solid's faces, those of a body left out too: one that lies flush with the skin shows there, as in Union
      const all3 = back(join(solid), all.flatMap((iid) => facing(picks.get(iid)).map((s) => ({ tris: near(s.tris), paint: s.paint }))));
      const at = new Map(all3.map((tri, i) => [tri, i]));
      const joined = shells(all3), skin = outerBodies(joined);
      if (all.length === 1 && solid.length === 1 && !hollows && joined.length === skin.length) throw new Error(t('app.solid.shell.nothing', { name: nameOf(all[0]) }));
      if (!skin.length) throw new Error(t('app.solid.empty'));
      const polys = skin.flat(), was = polys.map((tri) => at.get(tri));
      polys.ids = was.map((i) => all3.ids[i]);
      polys.paint = was.map((i) => all3.paint[i]);
      polys.sides = all3.sides;
      like(keep[0], polys);
    } else {
      const A = keep.map(of), B = cut.map(of);
      let r, on = faces(A);
      if (op === 'union') r = join(A);
      else if (op === 'intersect') r = A.length > 1 ? track(M.Manifold.intersection(mans(A))) : A[0].man;
      else {
        const UA = join(A);
        // FX.1191: a cutter that shares no volume with the shapes cuts nothing. MW.1741: of several cutters, those are left
        // where they are; when none of them shares any, refuse and keep every shape (like Trim and Split)
        const hits = B.map((b, i) => [cut[i], b]).filter(([, b]) => !nothing(trisOf(track(M.Manifold.intersection([UA, b.man])), o)));
        if (!hits.length) throw new Error(t('app.solid.subtract.apart'));
        r = track(UA.subtract(join(hits.map(([, b]) => b))));
        // the faces of the shapes first, then the cut faces, the earlier cutter's paint where two cutters lie on each other
        on = [surface(UA, faces(A)), ...hits.map(([, b]) => flipped(b.face))];
        missed = cut.length - hits.length;
        gone = [...keep, ...hits.map(([iid]) => iid)];
      }
      // (solids that only touch share a skin of no volume, which must not replace the first one)
      if (r.isEmpty() || nothing(trisOf(r, o))) throw new Error(t(op === 'intersect' ? 'app.solid.empty.intersect' : 'app.solid.empty'));
      gone = gone.filter((iid) => iid !== keep[0]);
      like(keep[0], back(r, on));
    }
    // Trim, Split and Outer shell give the exact name back when the old group is gone
    const stem = (name) => name.replace(/\s*#\d+$/, '');
    const iids = [];
    model.change(t(LABELS[op]), (m) => {
      const d = m.context(path).def;
      for (const id of gone) d.insts.delete(id);   // (their definitions stay until the purge, so uniqueName still counts them)
      m.purge?.();
      if (keeps) {
        // a mesh's corners are numbered anew: what held one by number is found again by its place
        const held = m.def(d.insts.get(keep[0]).def).mesh ? anchorsOn(m, [...path, keep[0]]) : [];
        for (const a of held) {
          const ctx = m.context(a.path), P = ctx.def.mesh.P, q = a.mv !== undefined ? [P[3 * a.mv], P[3 * a.mv + 1], P[3 * a.mv + 2]] : ctx.def.verts.get(a.v);
          if (q) a.p = apply(ctx.m, q);
          delete a.v;
          delete a.mv;
        }
        keepObject(m, d, keep[0], parts[0].polys, o, bases);
        for (const a of held) m.endAt(a);
        iids.push(keep[0]);
      } else {
        for (const part of parts) {
          const taken = [...m.defs.values()].some((x) => x.name === part.name);
          // one face per flat side, as drawn faces are (manifold hands back triangles)
          // a picture on the whole pick stays where it was: its mapping moves with the new group's origin, at o
          const color = part.from.color && movePaint(part.from.color, mmul(translation(o.map((v) => -v)), part.from.m));
          const nd = painted(m, part.polys, !taken ? part.name : m.uniqueName(stem(part.name)), color);
          const iid = m.place(d, nd.id, translation(o));
          const inst = d.insts.get(iid);
          if (color) inst.color = color;
          if (part.from.tag) inst.tag = part.from.tag;
          iids.push(iid);
        }
      }
      m.purge?.();
    });
    const infos = iids.map((iid) => {
      const inst = model.context(path).def.insts.get(iid), made = model.def(inst.def), info = solidInfo(made);
      return { ...info, bodies: bodyCount(made, inst.m), volume: Math.abs(info.volume * det3(inst.m)) };   // in the context, whatever the placement's size
    });
    return { iid: iids[0], iids, pieces: infos.reduce((n, i) => n + i.bodies, 0), missed, faces: infos.reduce((n, i) => n + i.faces, 0), volume: infos.reduce((n, i) => n + i.volume, 0), closed: infos.every((i) => i.closed) };
  } finally {
    for (const m of made) m.delete?.();
  }
}
