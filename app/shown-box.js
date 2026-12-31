/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shown-box.js: the box of what the view shows, for Zoom extents and the standard views: the model, and the curves, surfaces and
 * solids that are only in the Surfaces panel (surfaces-mc.js box()). DOM-free.
 *
 *   shownBox(model, surfaces) → { min, max } in the model's meters, or null when there is nothing (surfaces = the mounted panel or null)
 */
import { bboxAdd } from './vec.js';

export function shownBox(model, surfaces) {
  const bb = model.bbox(), s = surfaces ? surfaces.box() : null;
  return s ? bboxAdd(bboxAdd(bb, s.min), s.max) : bb;
}
