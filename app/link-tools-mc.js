/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — tool answers are read by the other program's script; what the person sees goes through t(). */
/**
 * link-tools-mc.js: the two tools of the live .3dm link (0.9 SU.810b) as ModelCraft registers them at start (agents.js). What a push
 * needs, link-mc.js with the .3dm reader (io/3dm/), loads at the first push (PERF.51). DOM-free.
 *
 *   linkedPlacements(model, link) → [{ def, id, inst }]
 *   modelLinkTools(app) → the tool definitions
 */
import { createLinkStore, linkTools } from './3dm-link/index.js';
import { part } from './io-parts.js';
import { t } from './i18n.js';

export function linkedPlacements(model, link) {
  const out = [];
  for (const def of model.defs.values()) for (const [id, inst] of def.insts) if (inst.link === link) out.push({ def, id, inst });
  return out;
}

export function modelLinkTools(app) {
  const { model } = app;
  let L = null;   // link-mc.js, from the first push on
  const tools = linkTools({
    app: 'ModelCraft',
    store: createLinkStore(),
    open: (bytes) => L.read3dmFile(bytes),
    find: (link) => { const p = linkedPlacements(model, link); return p.length ? { placements: p.length, instance: p[0].id } : null; },
    apply: async (scene, a) => {
      const r = L.applyLink(model, scene, a);
      app.changed();
      if (app.say) app.say(t('ccdm.app.link_done', { name: a.name, meshes: r.meshes, faces: r.faces, curves: r.curves }) + (r.notes.length ? ' ' + t('ccdm.app.notes', { notes: r.notes.join(' ') }) : ''));
      if (r.created && app.frame) app.frame();
      return r;
    },
  });
  // loaded before the push is taken: when that fails, no part of the file is lost and the script can send it again
  return tools.map((d) => (d.name !== 'link_push' ? d : { ...d, run: async (a, ctx) => { if (!L && !ctx?.preview) L = await part('link'); return d.run(a, ctx); } }));
}
