// SPDX-License-Identifier: Apache-2.0
// MW.1014: the turning point of a placement (a group or component), DOM-free.
// The point is stored on the placement as inst.pivot = [x, y, z] in the DEFINITION's own coordinates, so it rides along with every
// move, turn and scale of the placement; absent = the middle of the bottom of the definition's box. "In" coordinates below are those
// of the group the placement sits in (the open context), the ones a typed [x,y,z] uses.
import { apply, det3, invert, mmul, rotation } from './vec.js';
import { t } from './i18n.js';

/** The middle of the bottom of a definition's box {min, max}; the origin when the definition is empty. */
export function defaultPivot(bbox) {
  return bbox ? [(bbox.min[0] + bbox.max[0]) / 2, (bbox.min[1] + bbox.max[1]) / 2, bbox.min[2]] : [0, 0, 0];
}
/** The pivot in the definition's own coordinates. */
export function pivotLocal(inst, bbox) { return inst.pivot ? inst.pivot.slice() : defaultPivot(bbox); }
/** The pivot in the coordinates of the group the placement sits in. */
export function pivotIn(inst, bbox) { return apply(inst.m, pivotLocal(inst, bbox)); }
/** The definition-coordinate point that sits at `p` (context coordinates). Throws for a placement squashed flat. */
export function setPivotFrom(inst, p) {
  const m = inst.m, k = Math.hypot(m[0], m[1], m[2]) * Math.hypot(m[4], m[5], m[6]) * Math.hypot(m[8], m[9], m[10]);
  if (!(Math.abs(det3(m)) > k * 1e-9)) throw new Error(t('m3d.pivot.flat'));
  return apply(invert(m), p);
}
/** The placement matrix that puts the pivot on `target`: only the place (m[12..14]) changes. */
export function moveTo(inst, bbox, target) {
  const at = pivotIn(inst, bbox), m = inst.m.slice();
  for (let k = 0; k < 3; k++) m[12 + k] += target[k] - at[k];
  return m;
}
/** The placement matrix after a turn of `angle` (radians, right hand) about the line through the pivot along `axis`. */
export function turnAbout(inst, bbox, axis, angle) { return mmul(rotation(axis, angle, pivotIn(inst, bbox)), inst.m); }

/** The most turning points marked in one open group; the rest are not drawn. */
export const MARK_LIMIT = 500;
/** The shown placements of the open group `context` ({def, m}) that have a turning point of their own: [{iid, at}], `at` in world
 *  coordinates. Only that group's own placements; hidden ones and those on a hidden tag are left out. */
export function ownPivots(model, context) {
  const out = [], off = model.hiddenTags();
  for (const [iid, inst] of context?.def.insts || []) {
    if (!inst.pivot || inst.hidden || (inst.tag && off.has(inst.tag))) continue;
    out.push({ iid, at: apply(context.m, apply(inst.m, inst.pivot)) });
    if (out.length === MARK_LIMIT) break;
  }
  return out;
}
