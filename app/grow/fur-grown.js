/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grow/fur-grown.js — a mesh definition's coat as it is now, kept until something it grew from changes: the recipe, the mesh
 * at rest (its painted maps too) or the mesh shown (a pose, a shape key, a modifier). No DOM: the view and the renderer use it.
 *
 *   furOf(def) → grown (grow/fur.js) | null
 */
import { growFur } from './fur.js';

const CACHE = new WeakMap();

export function furOf(def) {
  if (!def?.fur || !def.mesh) return null;
  const rest = def.mesh, shown = def.shown || rest;
  const key = [def.rev, rest.uid, rest.v, shown.uid, shown.v, shown.live].join(':');
  let c = CACHE.get(def);
  if (!c || c.fur !== def.fur || c.key !== key) CACHE.set(def, (c = { fur: def.fur, key, grown: growFur(def.fur, rest, shown) }));
  return c.grown;
}
