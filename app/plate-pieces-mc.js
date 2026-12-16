/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plate-pieces-mc.js — "One piece per plate" (0.14 MW.474): the pieces of a split, or of a split grid baseplate, each square in the
 * middle of a print plate of its own. DOM-free; ModelCraft's alone. The plate maths is the print stage's (addons/print3d/printstage/
 * ps-plates.js: plateOrigin, plateOf, piecePlates); nothing of it is copied here. The plate count is kept where the stage keeps it
 * (the model file's add-on data `print3d` › `plates`), written only when the switch was used.
 *
 *   pref                                   { perPlate } — the switch, remembered for the visit (both cards read and write it)
 *   stageBed(docData, fallback) → { bed: [x, y, z], from: 'stage' | 'plates' | 'own' }   the print stage's bed if it is open or kept in
 *                                          the file, else `fallback` (the card's own)
 *   usedPlates(model, bed, skip = []) → n   plates already holding something (skipping placements `skip`), counted from the left
 *   layout(model, items, { docData, fallback, skip, gap }) → { shift: [[dx, dy, dz] mm | null], first, count, bed, from, oversize, over, plan }
 *       items: [{ tris (world mm), near?: index of the piece a loose item belongs beside }]
 *   keep(docData, layout)                  sets the model's plate count (never lowered)
 */
import { piecePlates, plateOf, plateOrigin, cleanPlates, bedsOf, MAX_PLATES, DEFAULT_GAP } from './addons/print3d/printstage/ps-plates.js';
import { placementTris } from './print-solid.js';

const MM = 1000;
export const pref = { perPlate: false };

export function boxOfTris(tris) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const tri of tris) for (const p of tri) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  return { min: lo, max: hi };
}

export function stageBed(docData, fallback) {
  const live = typeof window !== 'undefined' ? window.ccPrintStageBed?.() : null;
  if (live && live.length >= 2 && live[0] > 0 && live[1] > 0) return { bed: [live[0], live[1], live[2] ?? Infinity], from: 'stage' };
  const kept = cleanPlates(docData?.data?.('plates'));
  if (kept?.bed) return { bed: [kept.bed[0], kept.bed[1], fallback?.[2] ?? Infinity], from: 'plates' };
  return { bed: fallback, from: 'own' };
}

export function usedPlates(model, bed, skip = []) {
  const def = model.context([]).def, off = model.hiddenTags(), gone = new Set(skip);
  let n = 0;
  for (const [id, inst] of def.insts) {
    if (gone.has(id) || inst.hidden || (inst.tag && off.has(inst.tag))) continue;
    const b = boxOfTris(placementTris(model, def, id).map((tri) => tri.map((p) => p.map((v) => v * MM))));
    if (!Number.isFinite(b.min[0])) continue;
    const i = plateOf(b, bed, MAX_PLATES);
    if (i !== null) n = Math.max(n, i + 1);
  }
  return n;
}

export function layout(model, items, { docData = null, fallback = [220, 220, 250], skip = [], gap = DEFAULT_GAP } = {}) {
  const { bed, from } = stageBed(docData, fallback);
  const kept = cleanPlates(docData?.data?.('plates'));
  // plates with a printer of their own have that bed (the open stage says so; else what the file keeps)
  const beds = (typeof window !== 'undefined' && window.ccPrintStageBeds?.()) || bedsOf(kept, bed);
  const first = usedPlates(model, beds, skip);
  const boxes = items.map((it) => boxOfTris(it.tris));
  const plan = piecePlates(items.map((it, i) => ({ size: boxes[i].max.map((v, k) => v - boxes[i].min[k]), near: it.near })), beds, { first, gap: kept?.gap ?? gap });
  const shift = boxes.map((b, i) => {
    if (plan.plate[i] === null) return null;
    const o = plateOrigin(plan.plate[i], beds);
    return [o[0] + plan.at[i][0] - b.min[0], o[1] + plan.at[i][1] - b.min[1], -b.min[2]];
  });
  return { shift, first, count: plan.count, bed, from, oversize: plan.oversize, over: plan.over, plan, boxes };
}

export function keep(docData, lay) {
  if (!docData?.setData) return;
  const was = cleanPlates(docData.data('plates'));
  const count = Math.max(1, was?.count ?? 1, lay.count);
  docData.setData('plates', cleanPlates({ ...(was || {}), count, current: was?.current ?? 0, bed: [lay.bed[0], lay.bed[1]] }));
}
