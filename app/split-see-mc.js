/* SPDX-License-Identifier: Apache-2.0 */
/**
 * split-see-mc.js — the See-through tick of Split for printing (0.15 MW.858), DOM-free: which placements are being cut, by
 * the same rule print-mc.js printTriangles uses (the selected groups or components and loose faces of the open context, else
 * everything in it). The view (view3d.js `seeCut`) draws those see-through; display only, nothing in the model changes.
 *
 *   seeCutFor(model, path, sel) → { sig, cuts(placementPath) → boolean }   placementPath = the instance ids from the root
 */
export function seeCutFor(model, path = [], sel = []) {
  const ctx = model.context(path), base = ctx ? path.slice() : [], c = ctx || model.context([]);
  const ids = sel.filter((s) => s && s.t === 'i' && c.def.insts.has(s.id)).map((s) => s.id);
  const own = sel.some((s) => s && s.t === 'f' && c.def.faces.has(s.id));
  const all = !ids.length && !own, set = new Set(ids);
  return {
    sig: base.join('/') + ':' + (all ? '*' : ids.join(',') + (own ? '+faces' : '')),
    cuts: (p) => p.length >= base.length && base.every((x, i) => p[i] === x)
      && (all || (p.length > base.length ? set.has(p[base.length]) : own)),
  };
}
