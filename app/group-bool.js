/* SPDX-License-Identifier: Apache-2.0 */
/**
 * group-bool.js — Boolean in the modifier stack of a group or component (0.14 MW.514; owner approved the kernel change 2026-12-09).
 * DOM-free. The work is solids.js's (manifold-3d, the same code Union, Subtract and Intersect run on): this file only decides
 * what to hand it and where to put the answer.
 *
 * The data: a stack that holds a Boolean is `def.mods = {src, ops}` as ever (a boolean item is {type:'boolean', on, params:{op:
 * 'union'|'difference'|'intersect', target: the cutter's definition id}}), but its own definition then carries COMPUTED GEOMETRY:
 * the result as ordinary faces and edges, and no placements. So every reader that knows nothing of stacks sees a plain group, and an
 * older build that drops the stack it does not know keeps the result. With the Boolean off (or no cutter picked yet) the definition
 * is placements of the source again. Items act top to bottom: Scale, Array and Mirror above a Boolean make the body that is cut;
 * the same items below it repeat the cut body (copies are joined, a union). Faces keep the paint of the solid they came from and
 * the faces a cut makes take the cutter's (MW.1741, solid-paint.js); round sides stay smooth.
 *
 * Re-calculation: the model calls `refresh(model)` (MESH_HOOKS.refreshGroups) at the end of every change, inside the same undo step.
 * A stack whose source, cutter (shape, or place relative to the stack) or items changed is worked out again, and keeps its last result when
 * it cannot be (an operand is no longer a closed solid; `def.boolNote` says why). The item the user just changed (`def.boolFresh`)
 * throws instead, so the change is refused with a plain message. The cutter is the group's first placement; the stack's own
 * first placement gives the relation. manifold-3d must be loaded (`useManifold`): until then the page is told (MESH_HOOKS.needBool).
 *
 * Edit source: while `def.open` is set (page-side, not saved) the stack is placements of the source again and the cut is paused;
 * `needsWork` says when something is waiting to be worked out (a file saved in that state, a source edited before the module loaded).
 *
 *   useManifold(M) · hasBoolean(def) · prepare(model) · refresh(model) · needsWork(model) · cutterIds(model) → Set of definition ids
 */
import { isStacked, copyOwnGeometry, MESH_HOOKS } from './model.js';
import { defTris, defIsSolid, toManifold, trisOf, nothing, smoothIds, dress, painted } from './solids.js';
import { solidBodies, movePaint } from './solid-paint.js';
import { faceTable, joinSolids, facing, overlay } from './solid-union.js';
import { groupMatrices, stackBox } from './group-mods.js';
import { ident, mmul, invert, apply, det3 } from './vec.js';
import { t } from './i18n.js';

let MF = null;
/** Hand over the loaded manifold-3d module (solids.js manifold()). */
export function useManifold(M) { MF = M; }
export const hasManifold = () => !!MF;

/** Does this stack cut? An enabled Boolean with a cutter picked. */
export const hasBoolean = (d) => isStacked(d) && d.mods.ops.some((o) => o.on && o.type === 'boolean' && o.params.target);

/** The first placement of a definition: its matrix in the model and the paint it shows there, or null. */
function worldOf(model, id) {
  let found = null;
  model.walk((d, m, path, color) => { if (!found && d.id === id) { found = { m, color }; return false; } return undefined; });
  return found;
}
/** Does definition `from` (placements, a stack's source, a Boolean's cutter) lead to `id`? */
function reaches(model, from, id, seen = new Set()) {
  if (from === id) return true;
  if (seen.has(from)) return false;
  seen.add(from);
  const d = model.def(from);
  if (!d) return false;
  const next = [...[...d.insts.values()].map((i) => i.def)];
  if (isStacked(d)) { next.push(d.mods.src); for (const o of d.mods.ops) if (o.type === 'boolean' && o.params.target) next.push(o.params.target); }
  return next.some((n) => reaches(model, n, id, seen));
}
/** The definition ids that are a cutter of an enabled Boolean of a stack in use: drawn as an outline. Cached per model version. */
export function cutterIds(model) {
  if (model._cutters && model._cutters.v === model.version) return model._cutters.set;
  const set = new Set();
  for (const d of model.defs.values()) if (hasBoolean(d)) for (const o of d.mods.ops) if (o.on && o.type === 'boolean' && o.params.target) set.add(o.params.target);
  model._cutters = { v: model.version, set };
  return set;
}

// a 53-bit string hash (cyrb53): the stamp of what a result was made from
function hash(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** What the result is made from: the operands' solids (triangles, 64-bit, as drawn, and their paint), checked closed. Throws a plain Error. */
function inputs(model, D) {
  const src = model.def(D.mods.src);
  if (!src) throw new Error(t('app.gmod.bool.src_gone'));
  const wd = worldOf(model, D.id);
  if (!wd) return null;   // placed nowhere: nothing to work out
  const inv = invert(wd.m), cuts = new Map();
  if (!defIsSolid(model, src)) throw new Error(t('app.solid.open', { name: src.name }));
  D.mods.ops.forEach((o, i) => {
    if (!o.on || o.type !== 'boolean' || !o.params.target) return;
    const tg = model.def(o.params.target);
    if (!tg) throw new Error(t('app.gmod.bool.cutter_gone'));
    if (tg.id === D.id || tg.id === src.id || reaches(model, tg.id, D.id)) throw new Error(t('app.gmod.bool.cycle'));
    const wc = worldOf(model, tg.id);
    if (!wc) throw new Error(t('app.gmod.bool.cutter_unplaced', { name: tg.name }));
    if (!defIsSolid(model, tg)) throw new Error(t('app.solid.open', { name: tg.name }));
    cuts.set(i, solidBodies(model, tg, mmul(inv, wc.m), wc.color));
  });
  const shape = (solids) => solids.map((s) => [s.tris, s.paint]);   // painting an operand works the cut out again
  const key = hash(JSON.stringify([D.mods.ops, shape(solidBodies(model, src, ident())), [...cuts].map(([i, solids]) => [i, shape(solids)])]));
  return { src, cuts, key };
}

const boxOf = (tris) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const tri of tris) for (const p of tri) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
  return { min, max };
};
const moveTris = (tris, m) => {
  const mirrored = det3(m) < 0;
  return tris.map((tri) => { const p = tri.map((q) => apply(m, q)); return mirrored ? [p[0], p[2], p[1]] : p; });
};

/** The stack's items worked through manifold: → triangles of the result (the definition's own coordinates), with their paint. Throws a plain Error. */
function build(model, D, { src, cuts }) {
  const made = [], track = (m) => { made.push(m); return m; };
  // each triangle carries one number through manifold: its smooth surface and its paint
  const table = faceTable();
  let next = 1;
  const numbered = (solid) => { const r = smoothIds(solid.tris, next, solid.side); next = r.next; for (const id of r.flat) table.sides.add(id); return { tris: solid.tris, paint: solid.paint, ids: r.ids.map((id, i) => table.id(id, solid.paint[i])) }; };
  try {
    // the middle of everything, so manifold's 32-bit vertices keep their precision
    const all = [...cuts.values()].flat().flatMap((s) => s.tris).concat(defTris(model, src, ident()));
    const b = boxOf(all), o = b.min.map((v, k) => (v + b.max[k]) / 2);
    const back = (r) => { const out = trisOf(r, o); return { tris: out.map((tri) => tri.map((p) => p.map((v, k) => Math.round((v + o[k]) * 1e6) / 1e6))), ids: out.ids, paint: out.ids.map((i) => table.get(i).paint) }; };
    const flipped = (tris) => tris.map(([a, b, c]) => [a, c, b]);
    const man = (s, name, turned = false) => track(toManifold(MF, turned ? flipped(s.tris) : s.tris, o, name, s.ids));
    // where a face of a result lies on one of `on`, facing the same way, it shows that paint, the first of `on` first
    const paintedBy = (body, on) => {
      const r = overlay(body.tris, body.paint, { tris: on.flatMap((x) => x.tris), paint: on.flatMap((x) => x.paint) });
      return r ? { tris: r.tris, paint: r.paint, ids: r.from.map((f, i) => table.id(table.get(body.ids[f]).smooth, r.paint[i])) } : body;
    };
    const joined = (solids, name) => {
      if (solids.length === 1) return { ...solids[0], tris: facing(solids)[0].tris };
      const r = joinSolids(MF, solids, (s, turned) => man(s, name, turned), track);
      if (r.isEmpty()) throw new Error(t('app.solid.empty'));
      return paintedBy(back(r), facing(solids));
    };
    // the body moved as a copy: its pictures move with it, and its surfaces are its own
    const copy = (body, m, n) => {
      const ids = body.ids.map((i) => { const a = table.get(i), id = a.smooth + ':' + n; if (table.sides.has(a.smooth)) table.sides.add(id); return table.id(id, a.paint && movePaint(a.paint, m)); });
      return { tris: moveTris(body.tris, m), ids, paint: ids.map((i) => table.get(i).paint) };
    };
    const source = () => joined(groupMatrices(pend, stackBox(model, src)).flatMap((m) => solidBodies(model, src, m).map(numbered)), src.name);
    let body = null;   // the body so far once a Boolean has run
    let pend = [];     // placement items while the body is still just the source
    D.mods.ops.forEach((op, i) => {
      if (!op.on) return;
      if (op.type !== 'boolean') {
        if (!body) { pend.push(op); return; }
        const ms = groupMatrices([op], boxOf(body.tris));
        body = joined(ms.map((m, n) => copy(body, m, n)), D.name);
        return;
      }
      if (!op.params.target) return;
      if (!body) { body = source(); pend = []; }
      const cutter = model.def(op.params.target)?.name || '';
      const other = joined(cuts.get(i).map(numbered), cutter);
      const A = man(body, D.name), B = man(other, cutter);
      const r = track(op.params.op === 'union' ? MF.Manifold.union([A, B]) : op.params.op === 'intersect' ? A.intersect(B) : A.subtract(B));
      if (r.isEmpty() || nothing(trisOf(r, o))) throw new Error(t(op.params.op === 'intersect' ? 'app.solid.empty.intersect' : 'app.solid.empty'));
      // the body's faces keep their paint; the cutter's come after them, turned round where they are the faces of a cut
      body = paintedBy(back(r), [body, op.params.op === 'subtract' ? { tris: flipped(other.tris), paint: other.paint } : other]);
    });
    if (!body) body = source();
    const polys = body.tris.slice();
    polys.ids = body.ids;
    return dress(polys, table);
  } finally { for (const m of made) m.delete?.(); }
}

/** Put triangles into the definition as its own faces (one face per flat side and paint) and drop its placements. */
function write(model, D, tris) {
  const tmp = painted(model, tris, '__bool');
  wipe(D);
  D.insts.clear();
  copyOwnGeometry(tmp, D);
  model.defs.delete(tmp.id);
  D.rev++;
}
function wipe(D) {
  D.verts.clear(); D.edges.clear(); D.faces.clear(); D.splines.clear(); D._ek = null; D.next = 1; D.rev++;
}
/** The source placed by the items (the stack as it is with no Boolean working). */
function placeSource(model, D) {
  const src = model.def(D.mods.src);
  D.insts.clear(); D.next = Math.max(D.next, 1);
  for (const m of groupMatrices(D.mods.ops.filter((o) => o.type !== 'boolean'), stackBox(model, src))) model.place(D, src.id, m);
  D.rev++;
}

/** Called by the model at the end of every change (MESH_HOOKS.refreshGroups). */
export function refresh(model) {
  if (![...model.defs.values()].some(isStacked)) return;
  for (let pass = 0; pass < 3; pass++) {
    let again = false;
    for (const D of [...model.defs.values()]) {
      if (!isStacked(D)) continue;
      if (!hasBoolean(D)) {
        if (D.verts.size || D.faces.size) { wipe(D); if (!D.insts.size) placeSource(model, D); }
        D.boolNote = ''; D.boolStamp = null; D.boolFresh = false;
        continue;
      }
      if (D.open) { if (D.verts.size || D.faces.size) wipe(D); if (!D.insts.size) placeSource(model, D); D.boolFresh = false; continue; }
      const strict = !!D.boolFresh;
      D.boolFresh = false;
      let info;
      try { info = inputs(model, D); } catch (e) { if (strict) throw e; D.boolNote = e.message; continue; }
      if (!info) continue;
      const done = D.faces.size > 0 && !D.insts.size;
      if (done && D.boolStamp === info.key) continue;
      if (!done && D.boolStamp === info.key && D.boolNote && !strict) continue;      // already tried with these operands
      if (!MF) {
        if (strict) throw new Error(t('app.gmod.bool.loading'));
        D.boolWait = true;
        MESH_HOOKS.needBool?.();
        continue;
      }
      try {
        write(model, D, build(model, D, info));
        D.boolStamp = info.key; D.boolNote = ''; D.boolWait = false; again = true;
      } catch (e) {
        if (strict) throw e;
        D.boolStamp = info.key; D.boolNote = e.message; D.boolWait = false;
      }
    }
    if (!again) break;
  }
}

/** Before an edit: a stack that came from a file or an undo copy has its stored result taken as right and stamped with what it is made from. */
export function prepare(model) {
  for (const D of model.defs.values()) {
    if (!hasBoolean(D) || D.open || D.boolStamp || !D.faces.size || D.insts.size) continue;
    try { const info = inputs(model, D); if (info) D.boolStamp = info.key; } catch { /* the refresh says why */ }
  }
}

/** Is a stack waiting to be worked out (its placements are showing though a Boolean is on and the stack is not open)? */
export function needsWork(model) {
  for (const D of model.defs.values()) if (hasBoolean(D) && !D.open && ((D.insts.size && !D.boolNote) || D.boolWait)) return true;
  return false;
}
