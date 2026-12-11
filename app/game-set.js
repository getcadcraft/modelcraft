/* SPDX-License-Identifier: Apache-2.0 */
/**
 * game-set.js — Game engine set (0.14 MW.149): levels of detail and collision shapes of an object, named for import into a game
 * engine. No DOM. The window is game-set-dialog.js; the triangles are reduced by mesh-reduce.js, hulls come from convex-hull.js.
 *
 *   planSet(model, path, sel)  → {ok: true, items: [{iid, base, renamed, shown, shared, old: [ids], tris, back}]}
 *                                or {ok: false, code: 'none' | 'loose' | 'stacked' | 'member' | 'empty', name}
 *   workOut(plan, {shares, collision})   collision: 'none' | 'box' | 'hull' | 'pieces'
 *                              → {ok: true, items: [{…, levels: [reduce()'s result], shapes: [triangles]}]}
 *                                or {ok: false, code: 'small' | 'flat' | 'pieces', name, n}
 *   makeSet(model, path, worked, {label, lodTag, colTag})   one undo step → {ids: [object ids], names: [made]}
 *
 * Triangles are taken in the object's own coordinates; they are reduced after the object's scale (so "strays by" is a length as it
 * stands in the model) and moved back, and every copy is placed with the object's own matrix.
 */
import { faceTris, isImagePaint, imageUV, isStacked } from './model.js';
import { Mesh, FL_SHARP } from './mesh.js';
import { apply, mmul, det3, invert, ident } from './vec.js';
import { reduce } from './mesh-reduce.js';
import { hullTris, boxTris } from './convex-hull.js';
import { nameOfPlacement, setMembers, isPartOf } from './game-set-names.js';

export const MAX_PIECES = 32;
export const MAX_LEVELS = 4;

/** Letters, digits and _ only. */
export const cleanBase = (raw) => { const s = String(raw).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 100); return /[A-Za-z0-9]/.test(s) ? s : 'Object'; };

/** The triangles of a definition and what it holds, as it shows, in its own coordinates. uvs: six numbers a triangle, or null. */
export function collect(model, def) {
  const positions = [], indices = [], paints = [], uvs = [], key = new Map(), off = model.hiddenTags();
  let anyUv = false, anyPaint = false;
  const vid = (p) => {
    const k = Math.round(p[0] * 1e7) + ',' + Math.round(p[1] * 1e7) + ',' + Math.round(p[2] * 1e7);
    let i = key.get(k);
    if (i === undefined) { i = positions.length / 3; key.set(k, i); positions.push(p[0], p[1], p[2]); }
    return i;
  };
  const add = (pts, paint, uv, mirror) => {
    const order = mirror ? [0, 2, 1] : [0, 1, 2];
    const v = order.map((k) => vid(pts[k]));
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) return;
    indices.push(...v);
    paints.push(paint || null);
    if (paint) anyPaint = true;
    if (uv) anyUv = true;
    for (const k of order) uvs.push(uv ? uv[k][0] : 0, uv ? uv[k][1] : 0);
  };
  const visit = (d, m, color, depth) => {
    if (!d || depth > 32) return;
    const mirror = det3(m) < 0;
    if (d.mesh) {
      const M = d.shown, UV = M.attrArray('uv'), T = M.triangulate({ hidden: false });
      for (let t = 0; t < T.n; t++) {
        const paint = M.facePaint(T.face[t]) || color;
        const hs = [0, 1, 2].map((c) => T.tri[t * 3 + c]);
        const local = hs.map((h) => M.pos(M.hV[h]));
        const uv = UV ? hs.map((h) => [UV[h * 2], UV[h * 2 + 1]]) : paint && isImagePaint(paint) ? local.map((p) => imageUV(paint, p)) : null;
        add(local.map((p) => apply(m, p)), paint, uv, mirror);
      }
    } else {
      for (const f of d.faces.values()) {
        if (f.hidden) continue;
        const paint = f.color || color;
        for (const tri of faceTris(d, f)) {
          const local = tri.map((v) => d.verts.get(v));
          add(local.map((p) => apply(m, p)), paint, paint && isImagePaint(paint) ? local.map((p) => imageUV(paint, p)) : null, mirror);
        }
      }
    }
    for (const sub of d.insts.values()) {
      if (sub.hidden || (sub.tag && off.has(sub.tag))) continue;
      visit(model.defs.get(sub.def), mmul(m, sub.m), sub.color || color, depth + 1);
    }
  };
  visit(def, ident(), null, 0);
  return { positions, indices, paints: anyPaint ? paints : null, uvs: anyUv ? uvs : null };
}

export function planSet(model, path, sel) {
  if (!sel.length) return { ok: false, code: 'none' };
  if (sel.some((s) => s.t !== 'i')) return { ok: false, code: 'loose' };
  const ctx = model.context(path);
  if (!ctx) return { ok: false, code: 'none' };
  if (isStacked(ctx.def)) return { ok: false, code: 'stacked' };
  const ids = [...new Set(sel.map((s) => s.id))].filter((id) => ctx.def.insts.has(id));
  if (!ids.length) return { ok: false, code: 'none' };
  const members = setMembers(model, ctx.def), counts = model.instanceCounts(), claimed = [], items = [];
  for (const iid of ids) {
    const inst = ctx.def.insts.get(iid), def = model.defs.get(inst.def), shown = nameOfPlacement(model, inst);
    if (members.has(iid)) return { ok: false, code: 'member', name: shown };
    const tris = collect(model, def);
    if (!tris.indices.length) return { ok: false, code: 'empty', name: shown };
    const isSet = shown.length > 5 && shown.endsWith('_LOD0'), raw = isSet ? shown.slice(0, -5) : shown;
    // the set it already has, found by the names (not when another object beside it carries the same name)
    const twin = [...ctx.def.insts].some(([id, i]) => id !== iid && nameOfPlacement(model, i) === shown);
    const old = isSet && !twin ? [...ctx.def.insts].filter(([id, i]) => id !== iid && members.has(id) && isPartOf(nameOfPlacement(model, i), raw)).map(([id]) => id) : [];
    // a name another set holds anywhere in the model is not taken again
    const others = [...claimed];
    for (const d of model.defs.values()) for (const [id, i] of d.insts) if (!(d === ctx.def && (id === iid || old.includes(id)))) others.push(nameOfPlacement(model, i));
    const clean = cleanBase(raw);
    let base = clean;
    for (let k = 2; others.some((n) => n === base + '_LOD0' || isPartOf(n, base)); k++) base = clean + '_' + k;
    claimed.push(base + '_LOD0');
    // the linear part of where the object stands: sizes as in the model, the origin left at the object's own
    const w = mmul(ctx.m, inst.m);
    let linear = [w[0], w[1], w[2], 0, w[4], w[5], w[6], 0, w[8], w[9], w[10], 0, 0, 0, 0, 1];
    if (!(Math.abs(det3(linear)) > 1e-12)) linear = ident();
    items.push({ iid, base, renamed: base !== raw, shown, shared: counts.get(inst.def) || 1, old, tris, linear });
  }
  return { ok: true, items };
}

const moved = (positions, m) => {
  const out = new Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) { const p = apply(m, [positions[i], positions[i + 1], positions[i + 2]]); out[i] = p[0]; out[i + 1] = p[1]; out[i + 2] = p[2]; }
  return out;
};

/** The points of each loose piece (triangles joined by shared corners), largest first. */
export function loosePieces({ positions, indices }) {
  const up = Array.from({ length: positions.length / 3 }, (_, i) => i);
  const find = (a) => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
  for (let t = 0; t < indices.length; t += 3) for (let k = 1; k < 3; k++) { const a = find(indices[t]), b = find(indices[t + k]); if (a !== b) up[b] = a; }
  const pieces = new Map(), seen = new Uint8Array(up.length);
  for (const v of indices) {
    if (seen[v]) continue;
    seen[v] = 1;
    const r = find(v);
    if (!pieces.has(r)) pieces.set(r, []);
    pieces.get(r).push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
  }
  return [...pieces.values()].sort((a, b) => b.length - a.length);
}

export function workOut(plan, { shares = [], collision = 'none' } = {}) {
  const items = [];
  for (const it of plan.items) {
    const levels = [];
    if (shares.length) {
      const scaled = { ...it.tris, positions: moved(it.tris.positions, it.linear) }, back = invert(it.linear);
      for (const share of shares.slice(0, MAX_LEVELS)) {
        const r = reduce(scaled, { share });
        if (!r.ok) return { ok: false, code: 'small', name: it.shown, n: it.tris.indices.length / 3 };
        levels.push({ ...r, positions: moved(r.positions, back) });
      }
    }
    const shapes = [];
    if (collision !== 'none') {
      let clouds = [it.tris.positions];
      if (collision === 'pieces') {
        clouds = loosePieces(it.tris);
        if (clouds.length > MAX_PIECES) return { ok: false, code: 'pieces', name: it.shown, n: clouds.length };
      }
      for (const cloud of clouds) {
        const r = collision === 'box' ? boxTris(cloud, 0) : hullTris(cloud);
        if (!r.ok || !(r.stats.volume > 0)) return { ok: false, code: 'flat', name: it.shown };
        shapes.push(r.tris);
      }
    }
    items.push({ ...it, levels, shapes });
  }
  return { ok: true, items, collision };
}

/** A mesh from triangles: paints per face, UVs per corner, edges sharper than 30 degrees kept sharp. */
function meshOf({ positions, indices, paints, uvs }) {
  const mesh = new Mesh(), nf = indices.length / 3;
  const keep = mesh._bulk(Float64Array.from(positions), positions.length / 3, new Int32Array(nf).fill(3), Int32Array.from(indices));
  if (uvs) mesh.addAttr('uv', 'corner', 2);
  const corners = [];
  for (let i = 0; i < nf; i++) {
    const f = keep.faceOf[i];
    if (f < 0) continue;
    if (paints?.[i]) mesh.fMat[f] = mesh.paintIndex(paints[i]);
    if (uvs) { const a = mesh.attrArray('uv'); mesh.faceCorners(f, corners).forEach((c, k) => { a[c * 2] = uvs[i * 6 + k * 2]; a[c * 2 + 1] = uvs[i * 6 + k * 2 + 1]; }); }
  }
  const cos = Math.cos(Math.PI / 6);
  for (let h = 0; h < mesh.nh; h++) {
    const tw = mesh.hTw[h];
    if (tw < h) continue;
    const a = mesh.faceNormal(mesh.hF[h]), b = mesh.faceNormal(mesh.hF[tw]);
    if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < cos) { mesh.hFl[h] |= FL_SHARP; mesh.hFl[tw] |= FL_SHARP; }
  }
  return mesh;
}

const fromTris = (tris) => {
  const key = new Map(), positions = [], indices = [];
  for (const t of tris) for (const p of t) {
    const k = p[0] + ',' + p[1] + ',' + p[2];
    let i = key.get(k);
    if (i === undefined) { i = positions.length / 3; key.set(k, i); positions.push(p[0], p[1], p[2]); }
    indices.push(i);
  }
  return { positions, indices, paints: null, uvs: null };
};

export function makeSet(model, path, worked, { label, lodTag, colTag }) {
  return model.change(label, (m) => {
    const def = m.context(path).def, ids = [], names = [];
    const tag = (name) => { const g = m.tag(name); const nm = g ? g.name : m.addTag(name); m.setTagHidden(nm, true); return nm; };
    for (const it of worked.items) {
      const inst = def.insts.get(it.iid);
      for (const id of it.old) def.insts.delete(id);
      // a component placed elsewhere too: this one gets its own copy, so the others keep their name
      if ([...m.defs.values()].reduce((n, d) => n + [...d.insts.values()].filter((i) => i.def === inst.def).length, 0) > 1) m.makeUnique(def, it.iid);
      m.defs.get(inst.def).name = it.base + '_LOD0';
      delete inst.name;
      ids.push(it.iid);
      names.push(it.base + '_LOD0');
      const put = (data, name, tagName, color) => {
        const nd = m.newMeshDef(meshOf(data), name);
        const copy = def.insts.get(m.place(def, nd.id, inst.m));
        copy.tag = tagName;
        if (color) copy.color = color;
        names.push(name);
      };
      if (it.levels.length) { const g = tag(lodTag); it.levels.forEach((l, k) => put(l, it.base + '_LOD' + (k + 1), g, inst.color)); }
      if (it.shapes.length) {
        const g = tag(colTag), pre = worked.collision === 'box' ? 'UBX_' : 'UCX_';
        it.shapes.forEach((tris, k) => put(fromTris(tris), pre + it.base + '_' + String(k + 1).padStart(2, '0'), g, null));
      }
    }
    m.purge();
    return { ids, names };
  });
}
