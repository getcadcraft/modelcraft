/* SPDX-License-Identifier: Apache-2.0 */
/**
 * group-bool-ui.js — the page's side of Boolean on a group (0.14 MW.514; group-bool.js does the work). Loads manifold-3d the
 * first time a stack needs it, works out a stack that was waiting for it (a file opened, a source edited before the module was
 * there) and closes "Edit source" when you leave the source.
 *
 *   const gb = mountGroupBool({model, host, solidsLib, print, t, afterHistory})
 *   gb.ensure() → Promise      manifold-3d loaded and handed to group-bool.js (throws a plain Error when it cannot load)
 *   gb.sync()                  called from the info refresh: closes an open source you have left, and works out what is waiting
 *   gb.hooks                   the model's MESH_HOOKS entries (setMeshHooks)
 */
import { useManifold, needsWork, prepare, refresh, cutterIds } from './group-bool.js';

export function mountGroupBool({ model, host, solidsLib, print, t, afterHistory }) {
  let loading = null, busy = false, mutedUntil = 0;
  const ensure = () => (loading ??= solidsLib().then((L) => L.manifold()).then((M) => { useManifold(M); }).catch(() => { loading = null; throw new Error(t('app.solid.noload')); }));
  /** Is definition `id` on the open path (is its source open for editing)? */
  const onPath = (id) => {
    let def = model.root;
    for (const iid of host.path) { const i = def.insts.get(iid); if (!i) return false; if (i.def === id) return true; def = model.def(i.def); }
    return false;
  };
  async function sync() {
    if (busy || Date.now() < mutedUntil) return;
    const open = [...model.defs.values()].filter((d) => d.open && !onPath(d.id));
    if (!open.length && !needsWork(model)) return;
    busy = true;
    try {
      await ensure();
      model.change(t('app.gmod.bool.update'), (m) => { for (const d of open) { const x = m.def(d.id); if (x) x.open = false; } });
    } catch (e) { print(e.message); mutedUntil = Date.now() + 5000; } finally { busy = false; afterHistory(); }
  }
  return { ensure, sync, hooks: { refreshGroups: refresh, prepareGroups: prepare, cutters: cutterIds, needBool: () => { ensure().then(sync, () => {}); } } };
}
