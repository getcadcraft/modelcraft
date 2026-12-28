/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh-parts-mc.js — Separate loose pieces, Separate selection and Combine meshes (0.15), on top of mesh/pieces.js.
 * Each is one undo step. Separate keeps the placement (same position, paint, tag) and the modifiers; Combine works in the
 * first selected mesh's own axes and, after asking, applies what its sources carry (modifiers, shape keys, a skeleton).
 * A hole (beginner.js) stays a hole. A ready-made hole shape is taken as it is (made into a mesh in the same step), and so is
 * a ready-made solid shape that is combined with a hole.
 */
import { MESH_HOOKS, isStacked } from './model.js';
import * as SETS from './mesh/sets.js';
import { splitMesh, takeFaces, joinMeshes } from './mesh/pieces.js';
import { invert, mmul } from './vec.js';
import { t } from './i18n.js';
import { isHole, setHole, SHAPES, HOLE, HOLE_COLOR } from './beginner.js';

export const MAX_PIECES = 10000;
export const KEPT = ['color', 'hidden', 'tag', 'rule', 'secStyle', 'folder', 'ifcClass', 'ifcStatus', 'userText'];
const numbered = (name, i) => name.replace(/\s+\d+$/, '') + ' ' + i;
const READY = new Set(SHAPES.map((s) => (s.startsWith('hole-') ? HOLE + '-' + s.slice(5) : 'beginner-' + s)));
/** A copy of `mesh` without the face paint `only` (null: without any face paint). */
function unpainted(mesh, only) {
  const out = mesh.clone();
  for (let f = 0; f < out.nf; f++) if (!out.faceDead(f) && (only === null || out.facePaint(f) === only)) out.fMat[f] = -1;
  return out;
}
/** A hole's placement paint is its gray mark, not a paint of its own. */
const ownPaint = (x) => (x.hole && x.inst.color === HOLE_COLOR ? null : x.inst.color || null);

export function mountMeshParts({ model, host, print, ask, settle, refresh }) {
  const picked = () => host.sel.filter((s) => s.t === 'i');
  /** Placements `ids` of the open context as [{iid, inst, def, hole, ready}]; a missing one is undefined. `ready`: a ready-made
   *  shape that is taken without being a mesh: a hole one, and with `withSolids` a solid one among holes. */
  function look(ids, withSolids) {
    const ctx = model.context(host.path);
    const out = ids.map((id) => { const inst = ctx.def.insts.get(id); return inst && { iid: id, inst, def: model.def(inst.def), hole: isHole(model, inst) }; });
    const anyHole = out.some((x) => x?.hole);
    for (const x of out) if (x) x.ready = !x.def.mesh && READY.has(x.def.starter) && (x.hole || (withSolids && anyHole));
    return out;
  }
  /** Would Separate (or, with `combine`, Combine) take these placements? For the menus and Entity info. */
  const takes = (ids, combine = false) => ids.length > 0 && look(ids, combine).every((x) => x && (x.def.mesh || x.ready));
  /** The selected placements as look() gives them, or null (said why) unless every one is a plain mesh or a ready shape. */
  function meshes(min, none, withSolids = false) {
    const ctx = model.context(host.path);
    const out = look(picked().map((s) => s.id), withSolids);
    if (out.length < min || out.some((x) => !x)) { print(t(none)); return null; }
    if (isStacked(ctx.def) || out.some((x) => x.ready && isStacked(x.def))) { print(t('m3d.model.mods_bake_first')); return null; }
    if (out.some((x) => !x.def.mesh && !x.ready)) { print(t('app.mesh.parts.not_mesh')); return null; }
    if (out.some((x) => x.def.soft)) { print(t('app.soft.is_soft')); return null; }
    if (out.some((x) => x.def.grow)) { print(t('app.grow.is_grown')); return null; }
    if (out.some((x) => x.def.curve)) { print(t('app.mesh.parts.curve')); return null; }
    if (out.some((x) => x.def.lattice)) { print(t('app.mesh.parts.lattice')); return null; }
    return out;
  }
  /** The mesh a source stands for: a ready-made shape's is made here, its gray hole paint left to the hole mark. */
  function sourceMesh(x, shown) {
    if (!x.ready) return shown ? x.def.shown : x.def.mesh;
    const { mesh } = model.flatMesh(x.def);
    return x.hole ? unpainted(mesh, HOLE_COLOR) : mesh;
  }
  /** Mark placement `iid` of `parent` as a hole; a paint of its own stays on it. */
  function markHole(mm, parent, iid) {
    const inst = parent.insts.get(iid), own = inst.color;
    setHole(mm, parent, [iid], true);
    if (own) inst.color = own;
  }
  /** A new mesh object beside `src` (its placement's matrix and look; its definition's modifiers and baked maps). */
  function addBeside(mm, parent, src, mesh, name) {
    const d = mm.newMeshDef(mesh, name);
    if (src.def.mesh) {
      d.mods = structuredClone(src.def.mods);
      d.maps = src.def.maps && { ...src.def.maps };
    }
    const iid = mm.place(parent, d.id, src.inst.m);
    const ni = parent.insts.get(iid);
    for (const k of KEPT) if (src.inst[k] !== undefined) ni[k] = structuredClone(src.inst[k]);
    return iid;
  }
  function done(ids) {
    host.setSel(ids.map((id) => ({ t: 'i', id })));
    refresh();
  }

  function separate() {
    const list = meshes(1, 'app.mesh.parts.pick_one');
    if (!list) return false;
    if (list.some((x) => !x.ready && MESH_HOOKS.deforms?.(x.def))) { print(t('app.mesh.parts.deforms')); return false; }
    const split = [];
    for (const x of list) {
      const r = splitMesh(sourceMesh(x), MAX_PIECES);
      if (!r.meshes) { print(t('app.mesh.parts.too_many', { n: r.count, max: MAX_PIECES })); return false; }
      if (r.count > 1) split.push({ ...x, parts: r.meshes });
    }
    if (!split.length) { print(t('app.mesh.parts.one_piece')); return false; }
    let ids = [], holes = 0;
    try {
      ids = model.change(t('app.mesh.undo.separate'), (mm) => {
        const parent = mm.context(host.path).def, made = [];
        for (const x of split) {
          const base = x.inst.name || x.def.name;
          x.parts.forEach((mesh, i) => {
            const iid = addBeside(mm, parent, x, mesh, numbered(base, i + 1));
            if (x.hole) { markHole(mm, parent, iid); holes++; }
            made.push(iid);
          });
          parent.insts.delete(x.iid);
        }
        mm.purge();
        return made;
      });
    } catch (e) { print(e.message); return false; }
    done(ids);
    print(t(!holes ? 'app.mesh.parts.separated' : holes === ids.length ? 'app.mesh.parts.separated_holes' : 'app.mesh.parts.separated_mixed', { n: ids.length, h: holes }));
    return true;
  }

  /** Mesh edit › Separate selection: the selected faces leave the mesh being edited and become an object beside it. */
  function separateSelection(tool) {
    const me = tool.mesh, faces = tool.sel.faces();
    if (!faces.length) { print(t('app.mesh.need.faces')); return false; }
    if (faces.length === me.faceCount) { print(t('app.mesh.parts.whole')); return false; }
    const parentPath = tool.path.slice(0, -1), iid = tool.path[tool.path.length - 1];
    const ctx = model.context(parentPath), inst = ctx?.def.insts.get(iid), def = inst && model.def(inst.def);
    if (!def?.mesh) return false;
    if (isStacked(ctx.def)) { print(t('m3d.model.mods_bake_first')); return false; }
    if (def.lattice) { print(t('app.mesh.parts.lattice')); return false; }
    if (MESH_HOOKS.deforms?.(def)) { print(t('app.mesh.parts.deforms')); return false; }
    const hole = isHole(model, inst);
    let name = '';
    try {
      model.change(t('app.mesh.undo.separate_sel'), (mm) => {
        const part = takeFaces(def.mesh, faces);
        def.mesh.begin();
        try { def.mesh.removeFaces(faces); SETS.dropEmpty(def.mesh); } catch (e) { def.mesh.cancel(); throw e; }
        def.mesh.end();
        const parent = mm.context(parentPath).def;
        name = mm.uniqueName((inst.name || def.name).replace(/#\d+$/, ''));
        const made = addBeside(mm, parent, { inst, def }, part, name);
        if (hole) markHole(mm, parent, made);
      });
    } catch (e) { print(e.message); return false; }
    tool.sel.fit(); tool.sel.clear(); tool.hover = null; tool.pk = null;
    tool.selChanged();
    settle();
    print(t((faces.length === 1 ? 'app.mesh.parts.separated_sel_one' : 'app.mesh.parts.separated_sel') + (hole ? '_hole' : ''), { n: faces.length, name }));
    return true;
  }

  async function combine() {
    let list = meshes(2, 'app.mesh.parts.pick_two', true);
    if (!list) return false;
    const carries = (x) => !x.ready && (x.def.mods.length > 0 || x.def.shown !== x.def.mesh);
    if (list.some(carries)) {
      const k = await ask({ title: t('app.mesh.parts.apply.h'), text: t('app.mesh.parts.apply.text'),
        buttons: [['cancel', t('app.btn.cancel'), 'btn-line'], ['apply', t('app.mesh.parts.apply.yes'), 'btn-plot']] });
      if (k !== 'apply') return false;
      list = meshes(2, 'app.mesh.parts.pick_two', true);
      if (!list) return false;
    }
    // all holes make a hole, all solids a solid; of both, the person says which
    let hole = list.every((x) => x.hole);
    const mixed = !hole && list.some((x) => x.hole);
    if (mixed) {
      const k = await ask({ title: t('app.mesh.parts.kind.h'), text: t('app.mesh.parts.kind.text'), focus: 'solid',
        buttons: [['cancel', t('app.btn.cancel'), 'btn-line'], ['hole', t('app.mesh.parts.kind.hole'), 'btn-line'], ['solid', t('app.mesh.parts.kind.solid'), 'btn-plot']] });
      if (k !== 'hole' && k !== 'solid') return false;
      hole = k === 'hole';
      list = meshes(2, 'app.mesh.parts.pick_two', true);
      if (!list) return false;
    }
    const first = list[0], inv = invert(first.inst.m);
    // one paint over every object stays on the placement; different ones go onto each object's unpainted faces
    // a hole made of holes and solids is gray all over, so no paint of theirs comes along
    const paintOf = (x) => (hole && mixed ? null : ownPaint(x));
    const same = list.every((x) => paintOf(x) === paintOf(first));
    const bakedMaps = list.some((x) => x.def.maps);
    const source = (x) => {
      const m = sourceMesh(x, true);
      return hole && mixed ? unpainted(m, null) : x.hole && !x.ready ? unpainted(m, HOLE_COLOR) : m;
    };
    let ids = [], faces = 0;
    try {
      const mesh = joinMeshes(list.map((x) => ({ mesh: source(x), m: mmul(inv, x.inst.m), paint: same ? null : paintOf(x) })));
      faces = mesh.faceCount;
      ids = model.change(t('app.mesh.undo.combine'), (mm) => {
        const parent = mm.context(host.path).def;
        const d = mm.newMeshDef(mesh, first.inst.name || first.def.name);
        const iid = mm.place(parent, d.id, first.inst.m);
        const ni = parent.insts.get(iid);
        for (const k of ['name', ...KEPT]) if (k !== 'color' && first.inst[k] !== undefined) ni[k] = structuredClone(first.inst[k]);
        if (same && paintOf(first)) ni.color = paintOf(first);
        if (hole) markHole(mm, parent, iid);
        for (const x of list) parent.insts.delete(x.iid);
        mm.purge();
        return [iid];
      });
    } catch (e) { print(e.message); return false; }
    done(ids);
    print(t(hole ? 'app.mesh.parts.combined_hole' : 'app.mesh.parts.combined', { n: list.length, faces }) + (bakedMaps ? ' ' + t('app.mesh.parts.maps_dropped') : ''));
    return true;
  }
  return { separate, separateSelection, combine, takes };
}
