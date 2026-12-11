/* SPDX-License-Identifier: Apache-2.0 */
/**
 * game-set-names.js — how a game engine set is known (0.14 MW.149): by the names of the placements that stand side by side.
 * `X_LOD0` is the object; beside it `X_LOD1`… are its levels of detail and `UCX_X_01`… (convex hulls) or `UBX_X_01` (a box) its
 * collision shapes. No imports, so the file writers can read it too.
 */
export const nameOfPlacement = (model, inst) => inst.name || model.defs.get(inst.def)?.name || '';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Is `name` a level of detail or a collision shape of the set with this base name? */
export const isPartOf = (name, base) => new RegExp('^(?:' + esc(base) + '_LOD[1-9]\\d?|U(?:CX|BX)_' + esc(base) + '_\\d{2,3})$').test(name);

/** The placements of `def` that are levels or collision shapes of an object standing beside them. → Set of placement ids */
export function setMembers(model, def) {
  const out = new Set();
  if (!def?.insts?.size) return out;
  const names = [...def.insts].map(([id, i]) => [id, nameOfPlacement(model, i)]);
  const bases = new Set();
  for (const [, n] of names) if (n.length > 5 && n.endsWith('_LOD0')) bases.add(n.slice(0, -5));
  if (!bases.size) return out;
  for (const [id, n] of names) {
    const m = /^U(?:CX|BX)_(.+)_\d{2,3}$/.exec(n) || /^(.+)_LOD[1-9]\d?$/.exec(n);
    if (m && bases.has(m[1])) out.add(id);
  }
  return out;
}

export function hasGameSet(model) {
  for (const d of model.defs.values()) if (setMembers(model, d).size) return true;
  return false;
}

/**
 * Does a writer leave out this member of a set? `write` true: written, also on a hidden tag; false: left out; undefined: as the
 * model shows it (`off` = the hidden tag names).
 */
export const leaveOutMember = (inst, write, off) => write === false || (write === undefined && !!inst.tag && off.has(inst.tag));
