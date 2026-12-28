/* SPDX-License-Identifier: Apache-2.0 */
/**
 * color-split-mc.js — Split by color in ModelCraft's model (0.16 MW.1426). DOM-free; ModelCraft's alone.
 *
 *   colorInput(model, path, sel) → {mesh, colors, sig-free data, iids, update: {id, iids} | null, settings} | null
 *       What prints now, welded, with the three corner colors of every triangle (brushed corner colors over the face's own
 *       paint). A selected piece of an earlier split stands for that split's source, as it is painted now.
 *   placeColorPieces(model, path, {src, update}, solids, settings, {label, toLocal}) → [{iid, color}]
 *       One object per solid, named by its color, the source hidden; one undo step. With `update` the pieces of that split are
 *       replaced and keep their names.
 */
import { cornerColor, standIn, srgbToLinear } from './mesh/paint.js';
import { faceTris, paintHex } from './model.js';
import { apply, mmul, translation } from './vec.js';
import { meshFromTriangles, weld, printCheck } from './print3d.js';
import { solidFromTris, meshFromTris } from './print-solid.js';

const MM = 1000;
const det3 = (m) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
const linear = (hex) => (/^#[0-9a-f]{6}$/i.test(hex || '') ? [1, 3, 5].map((o) => srgbToLinear(parseInt(hex.slice(o, o + 2), 16) / 255)) : [1, 1, 1]);

export function colorInput(model, path = [], sel = []) {
  const ctx = model.context(path) || model.context([]);
  const insts = ctx.def.insts, off = model.hiddenTags();
  let picked = sel.filter((s) => s && s.t === 'i' && insts.has(s.id)).map((s) => s.id);
  // a piece, or the hidden source shown again to be painted, stands for the split it belongs to
  const hid = picked.map((id) => insts.get(id).colorSplitHid).find(Boolean);
  const piece = picked.map((id) => insts.get(id).colorSplit).find(Boolean) || (hid && [...insts.values()].map((i) => i.colorSplit).find((c) => c?.id === hid)) || null;
  let update = null;
  if (piece) {
    picked = piece.src.filter((id) => insts.has(id));
    if (!picked.length) return null;
    update = { id: piece.id, iids: [...insts].filter(([, i]) => i.colorSplit?.id === piece.id).map(([id]) => id) };
  }
  const tris = [], cols = [];
  const add = (def, m, color) => {
    const mirror = det3(m) < 0;
    const M = def.mesh ? def.shown : null;
    const push = (p, c) => { if (mirror) { p = [p[0], p[2], p[1]]; c = [c[0], c[2], c[1]]; } tris.push({ p }); cols.push(c); };
    if (M) {
      const a = M.hasAttr?.('color') ? M.attrArray('color') : null, T = M.triangulate(), bases = new Map(), stands = new Map(), tmp = [0, 0, 0, 0];
      for (let i = 0; i < T.n; i++) {
        const f = T.face[i];
        if (!bases.has(f)) { const c = M.facePaint(f) || color; bases.set(f, linear(c && paintHex(c))); stands.set(f, a ? standIn(M, f) : false); }
        const base = bases.get(f);
        const p = [0, 1, 2].map((k) => { const v = M.hV[T.tri[i * 3 + k]]; return apply(m, [M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]]).map((c) => c * MM); });
        push(p, [0, 1, 2].map((k) => {
          if (!a || stands.get(f)) return base.slice();
          cornerColor(a, T.tri[i * 3 + k], tmp);
          return [tmp[0] * base[0], tmp[1] * base[1], tmp[2] * base[2]];
        }));
      }
      return;
    }
    for (const [, f] of def.faces) {
      if (f.hidden) continue;
      const c = f.color || color, rgb = linear(c && paintHex(c));
      for (const tr of faceTris(def, f)) push(tr.map((v) => apply(m, def.verts.get(v)).map((x) => x * MM)), [rgb, rgb, rgb]);
    }
  };
  const base = model.pathColor(path);
  const walk = (def, m, color) => model.walkShown((d, wm, p, c) => add(d, wm, c), def, m, [], 0, color);
  if (picked.length) {
    for (const id of picked) {
      const inst = insts.get(id), d = model.defs.get(inst.def);
      if (!d || (!update && (inst.hidden || (inst.tag && off.has(inst.tag))))) continue;
      walk(d, mmul(ctx.m, inst.m), inst.color || base);
    }
  } else walk(model.root, model.context([]).m, null);
  if (!tris.length) return null;
  const mesh = weld(meshFromTriangles(tris), 1e-4, { from: true });
  if (!mesh.indices.length) return null;
  return { mesh, colors: Array.from(mesh.from, (i) => cols[i]), iids: picked, update, settings: piece?.opts || null };
}

export function placeColorPieces(model, path, { src, update }, solids, settings, { label, toLocal = (p) => p.map((x) => x / MM) } = {}) {
  const out = [];
  model.change(label, (m) => {
    const d = m.context(path).def;
    const id = update?.id || 'cs' + m.version.toString(36) + '-' + Math.floor(performance.now()).toString(36);
    const was = (update?.iids || []).map((i) => d.insts.get(i)).filter(Boolean);
    // a color's piece that was cut for the printer since (several objects of one color) takes the new name
    const old = new Map(was.filter((i) => was.filter((o) => o.colorSplit.color === i.colorSplit.color).length === 1).map((i) => [i.colorSplit.color, { inst: i, name: m.defs.get(i.def)?.name }]));
    for (const i of update?.iids || []) d.insts.delete(i);
    m.purge?.();
    const tag = d.insts.get(src[0])?.tag;
    const taken = new Set([...m.defs.values()].map((x) => x.name));
    for (const sd of solids) {
      const P = sd.mesh.positions, I = sd.mesh.indices, tris = [];
      for (let i = 0; i < I.length; i += 3) tris.push([0, 1, 2].map((k) => toLocal([P[I[i + k] * 3], P[I[i + k] * 3 + 1], P[I[i + k] * 3 + 2]])));
      const before = old.get(sd.color);
      const want = before?.name || sd.name, name = taken.has(want) ? m.uniqueName(want) : want;
      taken.add(name);
      // a group of faces only when its faces still close as they will print (a face with a hole can triangulate with gaps), else a mesh
      let nd = solidFromTris(m, tris, name).def;
      if (nd && !printCheck(weld(meshFromTriangles([...nd.faces.values()].flatMap((f) => faceTris(nd, f).map((tr) => ({ p: tr.map((v) => nd.verts.get(v).map((x) => x * MM)) })))), 1e-4)).ok) { m.defs.delete(nd.id); nd = null; }
      nd ||= m.newMeshDef(meshFromTris(tris), name);
      const iid = m.place(d, nd.id, translation([0, 0, 0]));
      const inst = d.insts.get(iid);
      inst.color = sd.color;
      if (before?.inst.name) inst.name = before.inst.name;
      if (before?.inst.tag || tag) inst.tag = before?.inst.tag || tag;
      inst.colorSplit = { id, color: sd.color, src: src.slice(), opts: structuredClone(settings) };
      out.push({ iid, color: sd.color });
    }
    for (const i of src) { const inst = d.insts.get(i); if (inst) { inst.hidden = true; inst.colorSplitHid = id; } }
    m.purge?.();
  });
  return out;
}
