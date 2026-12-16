/* SPDX-License-Identifier: Apache-2.0 */
/**
 * print-mc.js — what ModelCraft hands print3d.js (0.5 SG.4, suggestion #531). DOM-free; ModelCraft's alone (not part
 * of the m3d kernel other apps copy).
 *
 *   printTriangles(model, {path, sel}) → {tris: [{p: [[x,y,z] ×3] mm, color}], what: 'selection' | 'all', brushed (how many
 *                                      colors the brushed triangles came to, 0 = none)}
 *
 * What prints is what is on screen: hidden faces, hidden placements and placements on hidden tags are left out. With
 * groups, components or faces selected (in the open group `path`) only they print; otherwise everything shown does.
 * Meters → millimeters, Z up as in ModelCraft (a printer's bed is XY too). Colours as the view shows them: a face's
 * own, else the paint of the nearest placement around it. 0.15 MW.746: a mesh's brushed colors go in too, one per triangle
 * (mesh/paint-export.js), at most 16 over the whole selection.
 */

import { faceTris, paintHex } from './model.js';
import { apply, det3, mmul } from './vec.js';
import { brushedTriangles, BRUSH_MAX } from './mesh/paint-export.js';
import { limitColors } from './print3d.js';

const MM = 1000;

/**
 * The SubD cage for cc-nurbs (0.9 D9.8): the quads of each selected mesh placement's BASE mesh (not the modifier result), vertices in world
 * space in millimetres, windings kept (a mirrored placement is flipped back). Faces with other than four corners are not quads and are left out.
 *   cageQuads(model, {path, sel}) → { verts: [[x,y,z]…], quads: [[a,b,c,d]…] } | null
 */
export function cageQuads(model, { path = [], sel = [] } = {}) {
  const ctx = model.context(path) || model.context([]);
  const verts = [], quads = [];
  for (const s of sel) {
    if (!s || s.t !== 'i' || !ctx.def.insts.has(s.id)) continue;
    const inst = ctx.def.insts.get(s.id), d = model.defs.get(inst.def), M = d && d.mesh;
    if (!M || inst.hidden) continue;
    const m = mmul(ctx.m, inst.m), mirror = det3(m) < 0, at = new Map();
    const vid = (v) => { if (!at.has(v)) { at.set(v, verts.length); verts.push(apply(m, [M.P[3 * v], M.P[3 * v + 1], M.P[3 * v + 2]]).map((c) => c * MM)); } return at.get(v); };
    for (let f = 0; f < M.nf; f++) {
      if (M.fFl[f] & 1) continue;   // FL_DEAD
      const fv = M.faceVerts(f);
      if (fv.length !== 4) continue;
      const q = fv.map(vid);
      quads.push(mirror ? [q[0], q[3], q[2], q[1]] : q);
    }
  }
  return quads.length ? { verts, quads } : null;
}

export function printTriangles(model, { path = [], sel = [] } = {}) {
  const ctx = model.context(path) || model.context([]);
  const tris = [], groupNames = [], groupOf = new Map();
  let cur = null;   // 0.14 MW.319: the top-level group or component the triangles being added belong to (null = loose geometry)
  const grp = (key, name) => { if (key == null) return null; if (!groupOf.has(key)) { groupOf.set(key, groupNames.length); groupNames.push(name || ''); } return groupOf.get(key); };
  const brushedTris = [];
  const add = (def, m, color, onlyFaces = null) => {
    const mirror = det3(m) < 0;
    // a brushed mesh is read from the mesh itself, where the corner colors are
    const M = def.mesh && !onlyFaces ? def.shown : null;
    const paintOfFace = (f) => M.facePaint(f) || color || null;
    const brushed = M && brushedTriangles(M, (f) => { const c = paintOfFace(f); return c && paintHex(c); });
    if (brushed) {
      const { T, hex } = brushed;
      for (let i = 0; i < T.n; i++) {
        let p = [0, 1, 2].map((k) => { const v = M.hV[T.tri[i * 3 + k]]; return apply(m, [M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]]).map((c) => c * MM); });
        if (mirror) p = [p[0], p[2], p[1]];
        const base = paintOfFace(T.face[i]), tri = { p, color: hex[i] || (base && paintHex(base)), group: cur };
        if (hex[i]) brushedTris.push(tri);
        tris.push(tri);
      }
      return;
    }
    for (const [fid, f] of def.faces) {
      if (f.hidden || (onlyFaces && !onlyFaces.has(fid))) continue;
      for (const t of faceTris(def, f)) {
        let p = t.map((v) => apply(m, def.verts.get(v)).map((c) => c * MM));
        if (mirror) p = [p[0], p[2], p[1]];
        const c = f.color || color || null;
        tris.push({ p, color: c && paintHex(c), group: cur });   // a library material prints as its colour (0.5 RC.7)
      }
    }
  };
  /** The brushed triangles' colors brought to at most BRUSH_MAX → how many colors they are. */
  const settle = () => {
    const map = limitColors(brushedTris.map((x) => x.color), BRUSH_MAX);
    for (const x of brushedTris) x.color = map.get(x.color) || x.color;
    return new Set(brushedTris.map((x) => x.color)).size;
  };
  let rootInsts = ctx.def.insts, pick = null;
  const topGroup = (p, def) => { const id = pick != null ? pick : p[0]; if (id == null) return null; const inst = rootInsts.get(id), d = inst && model.defs.get(inst.def); return grp(id, (inst && inst.name) || (d && d.name) || ''); };
  const shown = (def, m, color) => model.walkShown((d, wm, p, c) => { cur = topGroup(p); add(d, wm, c); }, def, m, [], 0, color);
  const insts = sel.filter((s) => s && s.t === 'i' && ctx.def.insts.has(s.id));
  const faces = new Set(sel.filter((s) => s && s.t === 'f' && ctx.def.faces.has(s.id)).map((s) => s.id));
  const base = model.pathColor(path);
  if (insts.length || faces.size) {
    const off = model.hiddenTags();
    for (const s of insts) {
      const inst = ctx.def.insts.get(s.id), d = model.defs.get(inst.def);
      if (!d || inst.hidden || (inst.tag && off.has(inst.tag))) continue;
      pick = s.id; shown(d, mmul(ctx.m, inst.m), inst.color || base); pick = null;
    }
    if (faces.size) { cur = null; add(ctx.def, ctx.m, base, faces); }
    return { tris, what: 'selection', groupNames, brushed: settle() };
  }
  rootInsts = model.root.insts;
  shown(model.root, model.context([]).m, null);
  return { tris, what: 'all', groupNames, brushed: settle() };
}
