/* SPDX-License-Identifier: Apache-2.0 */
/**
 * recipe-commands.js — Mirror, Array, Array around an axis and Cut as one-step commands that make a component kept by its
 * recipe (0.16 MW.1095), and Back to the original. DOM-free; the stack itself is group-mods.js's (def.mods = {src, ops}).
 *
 *   RECIPES = ['mirror', 'array', 'radial', 'cut']
 *   recipeStart(kind) → the first item of the stack, cleaned by cleanGroupOps (Mirror: across red · Array: 3 copies in a row, one
 *       size of the result apart · radial: 6 copies sharing a whole turn about the blue axis, center at the source's origin · Cut:
 *       a Boolean, difference, no cutter yet)
 *   canRecipe({ selected, dyn }) → { ok: true } | { ok: false, why }       why = words for the status line
 *   makeRecipe(model, parent, sel, kind) → { iid, def, how }               call inside ONE model.change (the group, if one is needed, is
 *       made in the same change). `parent` = the open definition, `sel` = [{t, id}]. how: 'wrapped' (a group was made of the selection),
 *       'started' (one group or component got its first item: the same path as Add a modifier) or 'added' (a stacked component took the
 *       item under what it has)
 *   backToOriginal(model, parent, iid) → { iid, src, others }              call inside ONE model.change: the placement points at the source
 *       again (same matrix: the result's own origin is the source's origin), the stack is gone; `others` = placements that still use it
 *   stackedAt(model, parent, sel) → the placement id when the selection is one placement of a stacked component, else null
 *
 * A group's origin is the lowest corner of what was grouped (model.makeGroup): the mirror plane and the ring's center start there.
 */
import { newMod, cleanGroupOps, canModify, modifierDef, setModifiers } from './group-mods.js';
import { isStacked } from './model.js';
import { t } from './i18n.js';

export const RECIPES = ['mirror', 'array', 'radial', 'cut'];

export function recipeStart(kind) {
  let item;
  if (kind === 'mirror') { item = newMod('mirror'); item.params = { ...item.params, x: true, y: false, z: false }; }
  else if (kind === 'array') { item = newMod('array'); item.params = { ...item.params, mode: 'linear', count: 3, rel: [1, 0, 0], abs: [0, 0, 0] }; }
  else if (kind === 'radial') { item = newMod('array'); item.params = { ...item.params, mode: 'radial', count: 6, axis: 'z', angle: 360, fill: true, center: [0, 0, 0] }; }
  else if (kind === 'cut') { item = newMod('boolean'); item.params = { ...item.params, op: 'difference', target: '' }; }
  else return null;
  return cleanGroupOps([item])[0] || null;
}

export function canRecipe(facts = {}) {
  if (!(facts.selected > 0)) return { ok: false, why: t('app.group.none') };
  if (facts.dyn) return { ok: false, why: t('m3d.model.mods_source_only') };
  return { ok: true };
}

/** The placement id when the selection is exactly one placement, in `parent`, of a component that has a stack; else null. */
export function stackedAt(model, parent, sel) {
  const one = sel.length === 1 && sel[0].t === 'i' ? sel[0] : null;
  const inst = one && parent.insts.get(one.id), d = inst && model.def(inst.def);
  return d && isStacked(d) ? one.id : null;
}

export function makeRecipe(model, parent, sel, kind) {
  const item = recipeStart(kind);
  if (!item) throw new Error(t('app.gmod.bad_stack'));
  const picked = sel.filter((s) => s.t === 'e' || s.t === 'f' || s.t === 'i');
  const one = picked.length === 1 && picked[0].t === 'i' ? picked[0] : null;
  const inst = one && parent.insts.get(one.id), d = inst && model.def(inst.def);
  const check = canRecipe({ selected: picked.length, dyn: !!(d && d.dyn) });
  if (!check.ok) throw new Error(check.why);
  if (d && isStacked(d)) {   // one more item under what is there
    setModifiers(model, d, [...d.mods.ops, item]);
    return { iid: one.id, def: d, how: 'added' };
  }
  if (d && canModify(d)) {   // the placement becomes a derived component of the group or component, as Add a modifier does it
    const out = modifierDef(model, d, [item]);
    inst.def = out.id;
    return { iid: one.id, def: out, how: 'started' };
  }
  // loose faces and edges, several things, or a mesh object: a group of them first (as Make group), in the same change
  const iid = model.makeGroup(parent, picked, 'group');
  if (!iid) throw new Error(t('app.group.none'));
  const g = parent.insts.get(iid), src = model.def(g.def), out = modifierDef(model, src, [item]);
  g.def = out.id;
  return { iid, def: out, how: 'wrapped' };
}

export function backToOriginal(model, parent, iid) {
  const inst = parent.insts.get(iid), d = inst && model.def(inst.def);
  if (!d || !isStacked(d)) throw new Error(t('app.recipe.not_stacked'));
  const src = model.def(d.mods.src);
  if (!src) throw new Error(t('app.gmod.bool.src_gone'));
  const others = Math.max(0, (model.instanceCounts().get(d.id) || 0) - 1);
  inst.def = src.id;   // the same matrix: the result's own origin is the source's origin
  if (!model.instanceCounts().get(d.id)) model.defs.delete(d.id);   // nothing else uses the recipe: it goes (the source stays, it is placed)
  return { iid, src, others };
}
