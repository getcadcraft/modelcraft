/* SPDX-License-Identifier: Apache-2.0 */
/**
 * select-look-mc.js: two selections ModelCraft lacked (0.13 ORS4.34, session model-13). DOM-free, no dependencies but model.js.
 *
 *   sameLookFaces(def, faceIds)   every visible face of the definition whose colour (a colour or a material) is the colour of any
 *                                 face in `faceIds` -> [ids]. A face with no colour counts as one look ("default"), so selecting a
 *                                 default face selects every default face. Nothing is painted.
 *   sharpEdges(def, deg)          every visible edge between exactly two faces whose faces turn away from each other by MORE than `deg`
 *                                 degrees (0 = flat) -> [{ id, turn }]. A soft edge, a hidden edge, an edge of one face (an open border)
 *                                 and an edge of three or more faces have no single angle and are left out. The turn is the angle
 *                                 between the two face normals, 0..180, 15 digits (no rounding here).
 *
 * One pass over the faces to build the edge map and one normal per face (cached): the cost is linear in faces and edges.
 */
import { edgeFaces, faceNormal } from './model.js';

const keyOf = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const lookOf = (f) => f.color || '';

export function sameLookFaces(def, faceIds) {
  const looks = new Set();
  for (const id of faceIds) { const f = def.faces.get(id); if (f) looks.add(lookOf(f)); }
  if (!looks.size) return [];
  const out = [];
  for (const [id, f] of def.faces) if (!f.hidden && looks.has(lookOf(f))) out.push(id);
  return out;
}

export function sharpEdges(def, deg) {
  const ef = edgeFaces(def), nrm = new Map();
  const normal = (fid) => { let n = nrm.get(fid); if (!n) { n = faceNormal(def, def.faces.get(fid)); nrm.set(fid, n); } return n; };
  const lim = Math.max(0, Math.min(180, deg)), out = [];
  for (const [id, e] of def.edges) {
    if (e.soft || e.hidden) continue;
    const fs = ef.get(keyOf(e.a, e.b));
    if (!fs || fs.length !== 2) continue;
    if (def.faces.get(fs[0])?.hidden || def.faces.get(fs[1])?.hidden) continue;
    const a = normal(fs[0]), b = normal(fs[1]);
    const c = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    const turn = (Math.acos(c) * 180) / Math.PI;
    if (turn > lim + 1e-9) out.push({ id, turn });
  }
  return out;
}
