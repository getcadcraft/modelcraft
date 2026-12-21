/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/quad-guides.js — the curves of a model a Quad remesh can follow (MW.1199), and their segments in the edited mesh's own space.
 *   guideChoices(model, defId, t) → [[value, label]]   curve objects ('obj:<id>') and curves drawn in a group ('<id>/<curve>')
 *   guideSegments(model, defId, value) → [{ a, b }]    in the space of definition defId (the mesh being edited)
 */
import { FL_SHARP } from '../mesh.js';
import { worldOf, resolveRef } from './mod-eval.js';
import { curveLines } from './curve.js';
import { effectiveCurve } from './inflate.js';
import { apply, invert, mmul } from '../vec.js';

export { FL_SHARP };

export function guideChoices(model, defId, t) {
  const placed = new Set(), out = [];
  model.walk((d) => { placed.add(d.id); });
  for (const d of model.defs.values()) {
    if (d.id === 'root' || d.id === defId || !placed.has(d.id)) continue;
    if (d.curve) out.push(['obj:' + d.id, d.name]);
    else if (!d.mesh) {
      const seen = new Set();
      for (const e of d.edges.values()) if (e.curve && !seen.has(e.curve)) { seen.add(e.curve); out.push([d.id + '/' + e.curve, d.name + ' › ' + t('app.mod.curve.' + e.curve.split(':')[0]) + ' ' + e.curve.split(':')[1]]); }
    }
  }
  return out;
}

export function guideSegments(model, defId, value) {
  const def = model.def(defId);
  if (!def || !value) return [];
  if (value.startsWith('obj:')) {
    const id = value.slice(4), target = model.def(id), meW = worldOf(model, defId), tW = worldOf(model, id);
    if (!target?.curve || !meW || !tW) return [];
    const M = mmul(invert(meW), tW), L = curveLines(effectiveCurve(model.defs, target.curve)), out = [];
    for (let i = 0; i + 5 < L.length; i += 6) out.push({ a: apply(M, [L[i], L[i + 1], L[i + 2]]), b: apply(M, [L[i + 3], L[i + 4], L[i + 5]]) });
    return out;
  }
  const r = resolveRef(model, def, { kind: 'curve', ref: value });
  const out = [];
  if (r?.pts) for (let i = 0; i + 1 < r.pts.length; i++) out.push({ a: r.pts[i], b: r.pts[i + 1] });
  return out;
}
