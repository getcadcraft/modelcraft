/* SPDX-License-Identifier: Apache-2.0 */
/**
 * addon-tools-mc.js — ModelCraft's end of assistant tools from add-ons (MW.599; add-on API 1.6; docs/ADDONS-SPEC.md § 11).
 *
 * ModelCraft runs the shell's shared add-on loader (addons.js, scripts/app-addons.js). This file registers the app's tool hub on
 * window.ccAddonTools before that loader is made, which is what makes the loader offer api.tools here (and nowhere else):
 *   installAddonTools({ getModel })   once, from init(), before the loader starts
 * The grants, the tool registry and api.tools are addons/tool-hub.js (one implementation with BimCraft, CadCraft and PartCraft); the
 * grant list in Settings › Add-ons is addons/tools-ui.js. What is ModelCraft's own: the storage key, and that an `edit` tool is ONE
 * undo step however many changes it makes.
 */
import { getHost } from './host.js';
import { makeToolHub, makeToolsApi } from './addons/tool-hub.js';
import { mountAddonToolGrants } from './addons/tools-ui.js';
import { PERMISSION as KINDS_PERMISSION, makeComponentsApi } from './component-kinds-mc.js';   // MW.593: api.components
import { HATCHES_PERMISSION, LOCATION_PERMISSION, makeHatchesApi, addLocationApi } from './addon-hatches-mc.js';   // 0.16 MW.1103: api.hatches, api.model.location

export const GRANTS_KEY = 'modelcraft.addonToolGrants';
export const ADDON_API = '1.9';   // 1.9 (MW.1402): a tool may answer with a card · 1.6 (MW.599): api.tools.add / granted · 1.7 (MW.507): api.model.pickPoint · 1.8 (MW.1382): api.model.crs, toCrs, fromCrs

/**
 * The undo steps made since `top` (the newest step before an edit tool ran) become one, labelled `label`. Left alone when `top` has
 * gone (another file was opened), when a step is kept beside the model (sideStep), or in a live session, whose undo is its own.
 */
export function foldSteps(model, top, label) {
  if (Object.prototype.hasOwnProperty.call(model, 'canUndo')) return;
  const steps = model.undoStack, i = top ? steps.lastIndexOf(top) : -1;
  if (top && i < 0) return;
  const made = steps.slice(i + 1);
  if (!made.length || made.some((s) => s.side)) return;
  made[0].a = made[made.length - 1].a;
  made[0].label = label;
  steps.length = i + 2;
}

/** run(args, ctx) of an edit tool, with everything it changes folded into one undo step (also when it fails half way). */
export function oneStep(getModel, label, run) {
  return async (args, ctx) => {
    const model = getModel(), top = model.lastStep();
    try { return await run(args, ctx); } finally { foldSteps(model, top, label); }
  };
}

/** The object window.ccAddonTools carries. */
export function makeAddonToolHost({ getModel, control = null, storage = null, place = null }) {
  let loader = null;
  const info = (id) => {
    const e = loader && loader.list().find((x) => x.id === id && (x.state === 'active' || x.state === 'ready'));
    return e ? { name: e.name, version: e.version, signed: e.reason !== 'unsigned-dev' } : null;
  };
  const hub = makeToolHub({ control, storage, info, grantsKey: GRANTS_KEY });
  return {
    app: 'modelcraft',
    apiVersion: ADDON_API,
    hub,
    loader(l) {
      loader = l;
      // MW.593: api.components, ModelCraft's own, laid over the shell's API for add-ons whose manifest asks for it
      const make = l.makeApi;
      if (typeof make === 'function') l.makeApi = (base, addon) => {
        const api = make(base, addon);
        if (api && (addon.manifest.permissions || []).includes(KINDS_PERMISSION)) api.components = makeComponentsApi(base, addon, api.ui, { workerUrl: new URL('./addon-job-worker.js', import.meta.url).href });
        // 0.16 MW.1103: hatch patterns of an add-on, and the model's place on the map, each with its own permission
        if (api && (addon.manifest.permissions || []).includes(HATCHES_PERMISSION)) api.hatches = makeHatchesApi(base, addon);
        if (api && place && api.model && (addon.manifest.permissions || []).includes(LOCATION_PERMISSION)) addLocationApi(api.model, place, (f) => base.onDeactivate(f));
        return api;
      };
      l.on(() => hub.refresh());   // a granted add-on's tools once it is active, and gone when it is switched off
    },
    api(id, track) {
      const tools = makeToolsApi({ id, toolHub: hub, track });
      return {
        add(def) {
          if (!def || def.group !== 'edit' || typeof def.run !== 'function') return tools.add(def);
          return tools.add({ ...def, run: oneStep(getModel, 'Assistant: ' + String(def.title || def.name).slice(0, 80), def.run) });
        },
        granted: tools.granted,
      };
    },
  };
}

export function installAddonTools({ getModel, place = null }) {
  if (typeof window === 'undefined') return null;
  const host = makeAddonToolHost({ getModel, place, control: getHost({ app: 'modelcraft' }).control, storage: (() => { try { return window.localStorage; } catch { return null; } })() });
  window.ccAddonTools = host;
  try { mountAddonToolGrants({ toolHub: host.hub }); } catch (e) { console.warn('add-on tool settings:', e); }
  return host;
}
