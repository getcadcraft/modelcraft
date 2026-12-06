/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lights-solo-mc.js: solo one lamp and duplicate a lamp (0.13 ORS4.44, session model-13). Pure functions over the model's lamp map
 * (id -> {kind, p, on, name, ...}); the panel in paint-lights-ui.js applies the result in ONE undo step.
 *
 *   isSolo(lights, id)             true when `id` is on and every other lamp is off (and there is more than one lamp)
 *   soloPlan(lights, id, was)      what to set: { patches: [[id, {on}], ...], was }  - not solo yet: only `id` on, `was` = the on-states
 *                                  before (id -> bool); already solo: every lamp back to `was` (a lamp with no record stays as it is)
 *   duplicateLight(L, step)        a copy of a lamp moved by `step` metres along X, named "<name> copy" when it has a name
 */
export function isSolo(lights, id) {
  if (!lights.has(id) || lights.size < 2) return false;
  for (const [k, L] of lights) if ((k === id) !== !!L.on) return false;
  return true;
}
export function soloPlan(lights, id, was = null) {
  if (!lights.has(id)) return { patches: [], was: null };
  if (isSolo(lights, id)) {
    const patches = [];
    for (const [k, L] of lights) { const w = was && was.has(k) ? was.get(k) : undefined; if (w !== undefined && w !== !!L.on) patches.push([k, { on: w }]); }
    return { patches, was: null };
  }
  const prev = new Map([...lights].map(([k, L]) => [k, !!L.on])), patches = [];
  for (const [k, L] of lights) { const want = k === id; if (want !== !!L.on) patches.push([k, { on: want }]); }
  return { patches, was: prev };
}
export function duplicateLight(L, step = 0.5) {
  return { ...L, p: [L.p[0] + step, L.p[1], L.p[2]], dir: L.dir.slice(), size: L.size.slice(), name: L.name ? L.name + ' copy' : '' };   // i18n-ignore: a lamp name
}
