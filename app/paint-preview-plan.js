/* SPDX-License-Identifier: Apache-2.0 */
/**
 * paint-preview-plan.js: what a color preview on the selection has to draw (0.16). Pure: it reads the model and writes nothing.
 *   paintPreviewPlan(model, path, sel, c, max) → what to draw, {over: n} above the size limit, or null
 */
import { wholeScope } from './model.js';

/** Above this many faces no preview is shown (the click still paints). Building 20,000 faces takes well under a second. */
export const PREVIEW_MAX_FACES = 20000;

export function paintPreviewPlan(model, path, sel, c, max = PREVIEW_MAX_FACES) {
  const ctx = model.context(path);
  if (!ctx) return null;
  const def = ctx.def;
  const faces = sel.filter((x) => x.t === 'f' && def.faces.has(x.id)).map((x) => x.id);
  const insts = sel.filter((x) => x.t === 'i' && def.insts.has(x.id)).map((x) => x.id);
  if (!faces.length && !insts.length) return null;
  // the placements down to the open context, and the color a face with none of its own takes there
  const chain = [];
  let d = model.root, dflt = null;
  for (const iid of path) {
    const inst = d.insts.get(iid);
    if (!inst) return null;
    chain.push(inst);
    dflt = inst.color || dflt;
    d = model.def(inst.def);
    if (!d) return null;
  }
  const own = new Set(wholeScope(model, def, insts));   // the same shapes the click takes their own face colors from
  const counted = new Map();
  const count = (d2, depth) => {
    let n = counted.get(d2.id);
    if (n !== undefined) return n;
    n = d2.mesh ? (d2.shown || d2.mesh).faceCount : d2.faces.size;
    if (depth < 32) for (const inst of d2.insts.values()) { const k = model.def(inst.def); if (k && !inst.hidden && n <= max) n += count(k, depth + 1); }
    counted.set(d2.id, n);
    return n;
  };
  let n = faces.length;
  for (const iid of insts) { const k = model.def(def.insts.get(iid).def); if (k) n += count(k, 0); if (n > max) return { over: n }; }
  if (n > max) return { over: n };
  return { c: c || null, def, chain, dflt, faces, insts, own, n };
}
