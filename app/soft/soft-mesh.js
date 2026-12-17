/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/soft-mesh.js — a soft object's skin as a Mesh (mesh.js). `normals`: keep the field's normals on the corners (for
 * showing and rendering; a mesh that will be edited or deformed goes without, so normals follow its points).
 */
import { Mesh } from '../mesh.js';
import { meshSoft } from './mesher.js';

export function softMesh(soft, { fineness, normals = false } = {}) {
  return meshOfSkin(meshSoft(soft, fineness ? { fineness } : {}), { normals });
}
/** The Mesh of what meshSoft returned (e.g. back from the worker). */
export function meshOfSkin(r, { normals = false } = {}) {
  const nf = r.triangles.length / 3;
  if (!nf) return new Mesh();
  const mesh = Mesh.fromArrays({ nv: r.positions.length / 3, nf, p: r.positions, fc: new Int32Array(nf).fill(3), fi: Int32Array.from(r.triangles) });
  if (normals) {
    mesh.addAttr('normal', 'corner', 3);
    const a = mesh.attrArray('normal');
    for (let h = 0; h < mesh.nh; h++) { const v = mesh.hV[h] * 3; a[h * 3] = r.normals[v]; a[h * 3 + 1] = r.normals[v + 1]; a[h * 3 + 2] = r.normals[v + 2]; }
  }
  return mesh;
}
