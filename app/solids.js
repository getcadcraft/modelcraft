/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solids.js — Union, Subtract, Intersect (0.4 M9), Trim, Split and Outer shell (0.14 MW.229) on closed groups and components. DOM-free: bin/test-modelcraft.mjs
 * runs it in Node. The work is done by manifold-3d (Apache-2.0, vendored; the build's import map names it), loaded the
 * first time a solid tool runs — the same method as CadCraft's boolean3d.js (0.4 C12).
 *
 *   manifold(load?)                              → Promise<the manifold module> (once)
 *   solidOp(M, model, path, op, keep, cut = [])  op 'union' | 'subtract' | 'intersect' on placements of the open context
 *                                                `path`: keep = the solids to join or intersect (subtract: the ones cut);
 *                                                cut = the ones taken away (subtract only). One new group in their place,
 *                                                in one change of the model (one undo step); it keeps the first one's name,
 *                                                colour and tag. → {iid, faces, volume, closed}. Throws Error with a plain
 *                                                message when a placement is not a solid or the result is empty.
 *                                                0.14 MW.229, three more values of op, each one undo step:
 *                                                'trim'  keep = [the solid cut], cut = [the cutter]: keep − cutter takes keep's
 *                                                        place, name, colour and tag; the cutter is not touched.
 *                                                'split' keep = [A, B]: A − B, B − A and A ∩ B ("A ∩ B", A's colour and tag);
 *                                                        an empty piece is not made. → also iids (the pieces).
 *                                                'shell' keep = one or more: their union with everything enclosed inside the
 *                                                        outer skin removed. → also pieces (separate bodies in the group).
 *   isSolid(model, def, iid)                     → is that placement a closed solid (its geometry and everything in it)?
 *
 * Solids are welded and moved near their common middle before manifold sees them (its vertices are 32-bit floats), and
 * back after on a 1 µm grid; coplanar triangles of the result are merged into one face per flat side (mergeCoplanar).
 */
import { faceTris, meshDef, solidInfo, mergeCoplanar } from './model.js';
import { apply, mmul, translation } from './vec.js';
import { t } from './i18n.js';

let modulePromise = null;
/** The manifold-3d module, set up once. `load` lets Node tests pass the vendored file. */
export function manifold(load = () => import('manifold-3d')) {
  modulePromise ??= load().then(async (mod) => { const M = await (mod.default || mod)(); M.setup(); return M; });
  return modulePromise;
}

/** Every triangle of definition `d` placed at matrix `m0` (its faces and everything nested in it), in the coordinates `m0` leads to. */
export function defTris(model, d0, m0) {
  const out = [];
  const visit = (d, m, depth) => {
    if (!d || depth > 32) return;
    // a mirrored placement turns its triangles inside out: swap two corners so they face outwards again (0.14 MW.229)
    const mirrored = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
    for (const f of d.faces.values()) for (const tri of faceTris(d, f)) { const p = tri.map((v) => apply(m, d.verts.get(v))); out.push(mirrored ? [p[0], p[2], p[1]] : p); }
    for (const sub of d.insts.values()) visit(model.def(sub.def), mmul(m, sub.m), depth + 1);
  };
  visit(d0, m0, 0);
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
export function toManifold(M, tris, o, name, ids = null) {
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

/** Is point p inside the closed body? A ray in a direction no drawn face is likely to hold: odd crossings = inside. */
function insideBody(p, body) {
  const d = [0.5718, 0.4673, 0.6742];
  let n = 0;
  for (const [a, b, c] of body) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
    const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
    if (det === 0) continue;
    const s = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det;
    if (u < 0 || u > 1) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
    if (v < 0 || u + v > 1) continue;
    if ((e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 0) n++;
  }
  return n % 2 === 1;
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
    && info[i].samples.every((p) => insideBody(p, bodies[j]));
  return bodies.filter((_, i) => !bodies.some((__, j) => j !== i && within(i, j) && !(j > i && within(j, i))));
}

/** Six times the signed volume of a closed body, taken about its first corner. */
function volume6(body) {
  if (!body.length) return 0;
  const o = body[0][0];
  let v = 0;
  for (const tri of body) {
    const [a, b, c] = tri.map((p) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return v;
}

/**
 * 0.15 MW.629: which triangles of one solid are one smooth surface. Triangles that share an edge and bend less than 25° there
 * (the rule a pulled circle uses for its soft edges) get the same number; a box corner (90°) keeps its faces apart. The numbers
 * start at `base` so two solids never share one. → {ids, next}. Manifold carries them through Union, Subtract and Intersect.
 */
export function smoothIds(tris, base = 1) {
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
  return { ids, next: base + num.size };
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

/** A piece with no volume to speak of (under 1e-15 m³: the skin two solids only touch along). */
export const nothing = (polys) => Math.abs(volume6(polys)) / 6 < 1e-15;

const LABELS = { union: 'app.solid.union', subtract: 'app.solid.subtract', intersect: 'app.solid.intersect', trim: 'app.solid.trim', split: 'app.solid.split', shell: 'app.solid.shell' };

/** Edges between two triangles of one smooth input surface turn soft (0.15 MW.629); edges where different surfaces meet stay as meshDef left them. */
export function softenSmooth(nd, polys) {
  const all = () => [...nd.edges].filter(([, e]) => e.soft).map(([id]) => id);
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
  const plane = new Map(), flat = new Map();
  polys.forEach((tri, i) => {
    const [a, b, c] = tri, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    if (!l) return;
    const nn = n.map((x) => x / l), d = nn[0] * a[0] + nn[1] * a[1] + nn[2] * a[2], id = polys.ids[i], q = plane.get(id);
    if (!q) { plane.set(id, { n: nn, d }); flat.set(id, true); }
    else if (nn[0] * q.n[0] + nn[1] * q.n[1] + nn[2] * q.n[2] < 1 - 1e-9 || Math.abs(d - q.d) > 1e-6) flat.set(id, false);
  });
  const merge = [];
  for (const [eid, e] of nd.edges) {
    const fs = ef.get(e.a < e.b ? e.a + '|' + e.b : e.b + '|' + e.a) || [];
    if (fs.length !== 2) continue;
    if (of.has(fs[0]) && of.get(fs[0]) === of.get(fs[1])) { e.soft = true; if (flat.get(of.get(fs[0]))) merge.push(eid); }
    else if (e.soft && !(of.has(fs[0]) && flat.get(of.get(fs[0])) === false) && !(of.has(fs[1]) && flat.get(of.get(fs[1])) === false)) merge.push(eid);
  }
  return merge;
}

export function solidOp(M, model, path, op, keep, cut = [], opts = {}) {
  const ctx = model.context(path);
  if (!ctx) throw new Error(t('app.solid.gone'));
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
  const tris = new Map(all.map((iid) => [iid, placementTris(model, def, iid)]));
  // the origin: the middle of everything, so the 32-bit vertices keep their precision
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const ts of tris.values()) for (const tri of ts) for (const p of tri) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const o = lo.map((v, k) => (v + hi[k]) / 2);
  const made = [];
  const track = (m) => { made.push(m); return m; };
  try {
    // 0.15 MW.629: every input's smooth surfaces get their own numbers; manifold keeps them on the result's triangles
    const sm = new Map();
    let nextId = 1;
    for (const iid of all) { const r = smoothIds(tris.get(iid), nextId); sm.set(iid, r.ids); nextId = r.next; }
    const of = (iid) => track(toManifold(M, tris.get(iid), o, nameOf(iid), sm.get(iid)));
    // each part: the triangles of one new group, the name it asks for and the placement whose colour and tag it takes
    const parts = [];
    const like = (iid, polys, name = nameOf(iid)) => parts.push({ polys, name, from: def.insts.get(iid) });
    let gone = all, bodies = 1;
    if (op === 'split' && keepCutter) {
      const [a, ...cs] = keep.map(of), cutters = keep.slice(1);
      const rest = trisOf(track(a.subtract(M.Manifold.union(cs))), o), shared = [];
      cs.forEach((c, i) => { const part = trisOf(track(M.Manifold.intersection([a, c])), o); if (!nothing(part)) shared.push([cutters[i], part]); });
      if (!shared.length) throw new Error(t('app.solid.split.apart'));
      if (!nothing(rest)) like(keep[0], rest);
      for (const [iid, part] of shared) like(keep[0], part, t('app.solid.split.common', { a: nameOf(keep[0]), b: nameOf(iid) }));
      gone = [keep[0]];   // the cutters stay as they are
    } else if (op === 'split') {
      const [a, b] = keep.map(of);
      const both = trisOf(track(M.Manifold.intersection([a, b])), o);
      if (nothing(both)) throw new Error(t('app.solid.split.apart'));
      for (const [iid, x, y] of [[keep[0], a, b], [keep[1], b, a]]) { const rest = trisOf(track(x.subtract(y)), o); if (!nothing(rest)) like(iid, rest); }
      like(keep[0], both, t('app.solid.split.common', { a: nameOf(keep[0]), b: nameOf(keep[1]) }));
    } else if (op === 'trim') {
      const target = of(keep[0]), cutter = of(cut[0]);
      if (nothing(trisOf(track(M.Manifold.intersection([target, cutter])), o))) throw new Error(t('app.solid.trim.apart'));
      const rest = trisOf(track(target.subtract(cutter)), o);
      if (nothing(rest)) throw new Error(t('app.solid.empty'));
      like(keep[0], rest);
      gone = keep;   // the cutter stays as it is
    } else if (op === 'shell') {
      // each body of each pick on its own, hollows left out and turned outwards, then joined; what the joining closes in goes too
      const solid = [];
      let hollows = 0;
      for (const iid of all) {
        const found = shells(tris.get(iid)), outer = outerBodies(found);
        hollows += found.length - outer.length;
        for (const body of outer) solid.push(track(toManifold(M, volume6(body) < 0 ? body.map(([a, b, c]) => [a, c, b]) : body, o, nameOf(iid))));
      }
      const joined = shells(trisOf(solid.length > 1 ? track(M.Manifold.union(solid)) : solid[0], o)), skin = outerBodies(joined);
      if (all.length === 1 && solid.length === 1 && !hollows && joined.length === skin.length) throw new Error(t('app.solid.shell.nothing', { name: nameOf(all[0]) }));
      if (!skin.length) throw new Error(t('app.solid.empty'));
      bodies = skin.length;
      like(keep[0], skin.flat());
    } else {
      const A = keep.map(of), B = cut.map(of);
      let r;
      if (op === 'union') r = M.Manifold.union(A);
      else if (op === 'intersect') r = M.Manifold.intersection(A);
      else {
        const UA = track(M.Manifold.union(A)), UB = track(M.Manifold.union(B));
        // FX.1191: a cutter that shares no volume with the shapes cuts nothing; refuse and keep every shape (like Trim and Split)
        if (nothing(trisOf(track(M.Manifold.intersection([UA, UB])), o))) throw new Error(t('app.solid.subtract.apart'));
        r = UA.subtract(UB);
      }
      made.push(r);
      if (r.isEmpty()) throw new Error(t(op === 'intersect' ? 'app.solid.empty.intersect' : 'app.solid.empty'));
      like(keep[0], trisOf(r, o));
    }
    // Trim, Split and Outer shell give the exact name back when the old group is gone; the 0.4 tools number a new one
    const exact = op === 'trim' || op === 'split' || op === 'shell';
    const stem = (name) => name.replace(/\s*#\d+$/, '');
    const iids = [];
    model.change(t(LABELS[op]), (m) => {
      const d = m.context(path).def;
      for (const id of gone) d.insts.delete(id);   // (their definitions stay until the purge, so uniqueName still counts them)
      if (exact) m.purge?.();
      for (const part of parts) {
        const taken = exact && [...m.defs.values()].some((x) => x.name === part.name);
        const nd = meshDef(m, part.polys, exact && !taken ? part.name : m.uniqueName(stem(part.name)), 'group');
        const mergeable = softenSmooth(nd, part.polys);
        // one face per flat side, as drawn faces are (manifold hands back triangles)
        mergeCoplanar(nd, mergeable);
        const iid = m.place(d, nd.id, translation(o));
        const inst = d.insts.get(iid);
        if (part.from.color) inst.color = part.from.color;
        if (part.from.tag) inst.tag = part.from.tag;
        iids.push(iid);
      }
      m.purge?.();
    });
    const infos = iids.map((iid) => solidInfo(model.def(model.context(path).def.insts.get(iid).def)));
    return { iid: iids[0], iids, pieces: bodies, faces: infos.reduce((n, i) => n + i.faces, 0), volume: infos.reduce((n, i) => n + Math.abs(i.volume), 0), closed: infos.every((i) => i.closed) };
  } finally {
    for (const m of made) m.delete?.();
  }
}
