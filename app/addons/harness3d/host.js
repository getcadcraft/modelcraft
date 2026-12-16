/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Harness in 3-D adapter for ModelCraft (copied from tools/panels/src/harness3d/hosts/modelcraft.js by tools/panels/sync.mjs). 0.12 EC.3.2.
 * The model is read from an OBJ or STL file (ModelCraft's open model is not read: its reader belongs to the app). Routed bundles are shown as tubes in the
 * model's own axes (x, y plan, z up) through api.model.addBodies, as one tagged group that the next run replaces, when this build offers it.
 */
import { groupMesh, clipMesh } from './lib/harness.js';

const COLORS = ['#c2410c', '#1f6fd0', '#2e9a48', '#7d4bc2', '#b45309', '#0e7490'];

export function makeHost(api) {
  const t = api.t;
  const can = () => !!(api.model && typeof api.model.addBodies === 'function' && (typeof api.model.capabilities !== 'function' || api.model.capabilities().includes('bodies')));
  return {
    id: 'modelcraft', notes: [t('harness3d.mc.note')],
    // add-on API 1.7: one click on the model. It answers in millimeters in the model's axes (x, y plan, z up), which are the panel's.
    pickPoint: api.model && typeof api.model.pickPoint === 'function' ? async (opts) => { const hit = await api.model.pickPoint(opts); return hit ? { at: hit.point, normal: hit.normal } : null; } : undefined,
    show: can() ? async (groups, options, clips = []) => {
      const bodies = groups.map((g, i) => ({ name: g.from + ' - ' + g.to, color: COLORS[i % COLORS.length], mesh: groupMesh(g) }));
      if (!bodies.length) throw new Error(t('harness3d.part.nopaths'));
      for (const c of clips) bodies.push({ name: t('harness3d.via.clip', { size: c.size }) + ' ' + c.id, color: '#475569', mesh: clipMesh(c.at, c.normal, c.along, c.size) });
      const n = await api.model.addBodies('harness', bodies, { name: t('harness3d.part.group'), label: t('harness3d.part.label') });
      return t('harness3d.part.shown', { n: groups.length });
    } : undefined,
  };
}
