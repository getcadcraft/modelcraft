/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-cut.js (0.16 MW.1718): Shapes shelf pieces that cut. DOM-free.
 *
 *   markCutter(m, ctxDef, iid, id)   inside model.change: a placed cutter (shape id) is a hole, by the same mark as the
 *                                    Beginner style's holes; other shapes are left alone
 *   cutSplit(model, ctxDef, iids)    {solids, holes} when Group on these placements should cut: a shelf cutter and something
 *                                    else to cut it from; else null
 */
import { setHole, solidsAndHoles } from './beginner.js';
import { isCutter } from './shapes-shelf.js';

export function markCutter(m, ctxDef, iid, id) {
  if (isCutter(id)) setHole(m, ctxDef, [iid], true);
}

export function cutSplit(model, ctxDef, iids) {
  const split = solidsAndHoles(model, ctxDef, iids);
  const shelf = split.holes.some((iid) => isCutter(model.def(ctxDef.insts.get(iid).def)?.shape?.id));
  return shelf && split.solids.length ? split : null;
}
