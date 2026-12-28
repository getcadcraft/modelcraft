/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh-plane-cut-mc.js — Plane cut on objects of the model (MW.1703): the plane is given in world space and brought into
 * each mesh's own axes (position, turn and uneven scale kept), the mesh is cut by mesh/plane-cut.js, and Keep both makes
 * the second object beside the first. One undo step for any number of objects. DOM-free.
 *
 *   localPlane(worldMatrix, plane)                         the plane in the mesh's own space
 *   planeTargets(model, parentPath, iids)                  → {list} | {error (language key)}
 *   mirrorsAcross(def, localPlane)                         does a Mirror modifier reflect across this cut?
 *   cutObjects(model, {parentPath, iids, plane, keep, cap, faces, apply, label}) → {status, results, ids, missed}
 */
import { MESH_HOOKS, isStacked } from './model.js';
import * as SETS from './mesh/sets.js';
import { planeCut, planeCutBoth, planeStatus } from './mesh/plane-cut.js';
import { apply, applyDir, invert, mmul, dot, norm } from './vec.js';
import { isHole, setHole } from './beginner.js';
import { KEPT } from './mesh-parts-mc.js';

export function localPlane(M, plane) {
  const inv = invert(M), n = plane.n;
  // a plane's normal goes through by the transpose of the matrix: right under uneven scale and mirroring too
  return { p: apply(inv, plane.p), n: norm([dot(n, applyDir(M, [1, 0, 0])), dot(n, applyDir(M, [0, 1, 0])), dot(n, applyDir(M, [0, 0, 1]))]) };
}

export function planeTargets(model, parentPath, iids) {
  const ctx = model.context(parentPath);
  if (!ctx || !iids.length) return { error: 'app.mesh.planecut.pick' };
  if (isStacked(ctx.def)) return { error: 'm3d.model.mods_bake_first' };
  const list = [];
  for (const iid of iids) {
    const inst = ctx.def.insts.get(iid), def = inst && model.def(inst.def);
    if (!def) return { error: 'app.mesh.planecut.pick' };
    if (isStacked(def)) return { error: 'm3d.model.mods_bake_first' };
    if (!def.mesh) return { error: 'app.mesh.parts.not_mesh' };
    if (def.soft) return { error: 'app.soft.is_soft' };
    if (def.grow) return { error: 'app.grow.is_grown' };
    if (def.curve) return { error: 'app.mesh.parts.curve' };
    if (def.lattice) return { error: 'app.mesh.parts.lattice' };
    if (MESH_HOOKS.deforms?.(def)) return { error: 'app.mesh.parts.deforms' };
    list.push({ iid, inst, def, world: mmul(ctx.m, inst.m) });
  }
  return { list };
}

/** A Mirror copies the mesh across its own axis planes; a cut that is not symmetric about one would come back mirrored. */
export function mirrorsAcross(def, plane) {
  return (def.mods || []).some((m) => m.on && m.type === 'mirror' && ['x', 'y', 'z'].some((a, i) => m.params[a] && Math.abs(plane.n[i]) > 1e-6));
}

/** `name (2)`, or the next number nothing in the file has. */
function secondName(model, name) {
  const base = name.replace(/\s*\(\d+\)$/, ''), used = new Set();
  for (const d of model.defs.values()) { used.add(d.name); for (const i of d.insts.values()) if (i.name) used.add(i.name); }
  for (let k = 2; ; k++) if (!used.has(base + ' (' + k + ')')) return base + ' (' + k + ')';
}

export function cutObjects(model, { parentPath = [], iids, plane, keep = 'a', cap = null, faces = null, apply: applyMods = false, label = 'Plane cut' }) {
  const found = planeTargets(model, parentPath, iids);
  if (found.error) return { status: 'refused', error: found.error, results: [], ids: [] };
  const todo = [];
  let touch = false;
  for (const x of found.list) {
    const local = localPlane(x.world, plane), mirrored = mirrorsAcross(x.def, local);
    if (mirrored && !applyMods) return { status: 'refused', error: 'app.mesh.planecut.mirror', results: [], ids: [] };
    const st = planeStatus(mirrored ? x.def.shown : x.def.mesh, local, mirrored ? null : faces);
    if (st === 'ok') todo.push({ ...x, local, mirrored });
    else if (st === 'touch') touch = true;
  }
  const missed = found.list.length - todo.length;
  if (!todo.length) return { status: touch ? 'touch' : 'miss', results: [], ids: [], missed };
  const results = model.change(label, (mm) => {
    const parent = mm.context(parentPath).def, out = [];
    // in the object workspaces a copy of a shared mesh is cut on its own; in edit mode the mesh edited is the shared one
    for (const x of todo) {
      const shared = faces === null && (mm.instanceCounts().get(x.def.id) || 0) > 1;
      if (shared) mm.makeUnique(parent, x.iid);
      const inst = parent.insts.get(x.iid), def = mm.def(inst.def), me = def.mesh;
      const hole = isHole(mm, inst);
      const name = inst.name || def.name;
      let made = null, r, other = null, baked = null;
      if (x.mirrored) baked = def.shown;
      me.begin();
      try {
        if (baked) {
          // the modifiers applied first: the mesh shown becomes the mesh, then it is cut
          const all = [];
          for (let f = 0; f < me.nf; f++) if (!me.faceDead(f)) all.push(f);
          const copy = baked.clone();
          me.removeFaces(all);
          me.appendMesh(copy);
          def.mods = [];
        }
        const closed = () => { for (let h = 0; h < me.nh; h++) if (!me.heDead(h) && me.hTw[h] < 0) return false; return true; };
        const opts = { cap: cap === null ? closed() : cap, faces: x.mirrored ? null : faces };
        if (keep === 'both') {
          const both = planeCutBoth(me, x.local, opts);
          r = both.a; other = both.other;
          r = { ...both.a, b: both.b };
        } else r = planeCut(me, x.local, { ...opts, keep });
        SETS.dropEmpty(me);
      } catch (e) { me.cancel(); throw e; }
      me.end();
      if (other) {
        SETS.dropEmpty(other);
        const second = secondName(mm, name);
        const d = mm.newMeshDef(other, second);
        d.mods = structuredClone(def.mods);
        d.maps = def.maps && { ...def.maps };
        made = mm.place(parent, d.id, inst.m);
        const ni = parent.insts.get(made);
        for (const k of KEPT) if (inst[k] !== undefined) ni[k] = structuredClone(inst[k]);
        if (inst.name) ni.name = second;
        if (hole) { const own = ni.color; setHole(mm, parent, [made], true); if (own) ni.color = own; }
      }
      out.push({
        iid: x.iid, second: made, name, mods: def.mods.length, applied: !!x.mirrored,
        capped: r.capped + (r.b?.capped || 0), open: r.open + (r.b?.open || 0),
        faces: me.faceCount, secondFaces: other ? other.faceCount : 0, capFaces: r.capFaces,
      });
    }
    return out;
  });
  return { status: 'ok', results, ids: results.flatMap((r) => (r.second === null ? [r.iid] : [r.iid, r.second])), missed };
}
