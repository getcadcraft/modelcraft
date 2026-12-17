/* SPDX-License-Identifier: Apache-2.0 */
/** grow/grow-mesh.js — a grown object (`def.grow`: a plant's or blades' recipe) as a Mesh, and the vetting of a recipe. */
import { Mesh } from '../mesh.js';
import { cleanPlant, growPlant } from './branching.js';
import { cleanBlades, growBlades } from './blades.js';

export const cleanGrow = (x) => cleanPlant(x) || cleanBlades(x);
/** → {mesh, triangles, blades?, wanted?, area?, branches?, leaves?} */
export function growMesh(grow) {
  const r = grow.kind === 'blades' ? growBlades(grow) : growPlant(grow);
  return { mesh: r.nf ? Mesh.fromArrays(r) : new Mesh(), triangles: r.triangles, blades: r.blades, wanted: r.wanted, area: r.area, branches: r.branches, leaves: r.leaves };
}
