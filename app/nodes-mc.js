/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nodes-mc.js — ModelCraft's thin adapter for the node editor (0.8 round 3, nodes_PART_3; DC.54). The graph engine is cc-nodes (./nodes/, byte copies
 * of lib/nodes via `node tools/nodes/sync.mjs modelcraft`) over cc-nurbs (./nurbs/); the editor window is the shell's assets/js/app-nodes.js.
 * What is ModelCraft's here, and only here:
 *   - the graph is kept in the .modelcraft file through the doc-data hook (`addons.nodes` = { graph }), outside the model's undo like the
 *     Surfaces patch set; the editor has its own Undo / Redo (one step per edit);
 *   - the model is in metres and cc-nodes in millimetres (display scale 0.001);
 *   - node errors go to the shell's Problems (source 'modelcraft.nodes').
 *
 *   - Bake to model (0.8, oltl2-c_PART_3): `bake(meshes)` (modelcraft.js, one undo step) makes ModelCraft groups from the surfaces and meshes that are shown
 *     (cc-nodes bake.js: surfaces tessellated, millimetres); points and curves are counted, not baked.
 *
 *   mountNodesMc({ parent, view, docData, t, bake, status }) → { window, graph(), show(), hide(), toggle() }      window.modelcraft.nodes = that object once mounted.
 */
import * as THREE from 'three';
import * as N from './nurbs/index.js';
import * as E from './nodes/index.js';
import { PadDetector } from './wheel-pad.js';   // D7.56: a trackpad's two-finger swipe pans

export async function mountNodesMc({ parent, view, docData, t, bake = null, status = () => {} }) {
  // FX.426: the shared window from this file's place (dev/ or a release folder -> assets/js/), so a packed edition finds it too;
  // the resolved address is still the one the page's import map names
  const { openNodesWindow } = await import(new URL('../../../js/app-nodes.js', import.meta.url).href);
  const store = docData.forAddon('nodes');
  // the solid nodes (0.9 SU.747c) run the Booleans on ModelCraft's own manifold-3d, handed over once; a failed load leaves them saying the engine is missing
  try { N.nodesSolid.setEngine(await import('./solids.js').then((L) => L.manifold())); } catch { /* i18n-ignore: no engine, the nodes say so */ }
  let engineUrl = null;   // MW.1421: the workers load the same engine from this address (an import map does not reach them)
  try { engineUrl = import.meta.resolve('manifold-3d'); } catch { /* i18n-ignore: no address, the Booleans stay on the page */ }
  const pad = new PadDetector();
  const w = openNodesWindow({
    isSwipe: (e) => pad.isSwipe(e),   // D7.56
    parent, E, N, THREE, scene: view.scene, scale: 0.001, t, problemsId: 'modelcraft.nodes', engineUrl,
    store: { get: () => store.data('graph'), set: (json) => store.setData('graph', json.nodes.length ? json : null) },
    redraw: () => view.invalidate(),
    // drag handles for the selected node: the overlay canvas takes the pointer, the camera (metres, z up) does the maths
    view3d: {
      el: view.over,
      ray: (x, y) => { const r = view.over.getBoundingClientRect(); return view.cam.ray(x - r.left, y - r.top); },
      project: (p) => view.cam.project(p),
      pixelSize: (p) => view.cam.pixelSize(p),
    },
    status,
    onBake: bake ? (shown) => {
      const r = E.bakeMeshes(N, shown);
      if (!r.meshes.length) return t('nodes.bake.none');
      bake(r.meshes);
      return t('nodes.baked', { n: r.meshes.length, tri: r.triangles, pts: r.skipped.points, crv: r.skipped.curves });
    } : null,
  });
  store.onOpen(() => w.reload());   // another file opened: its graph (or none)
  return { window: w, graph: () => w.panel.graph, show: () => w.show(), hide: () => w.hide(), toggle: () => w.toggle() };
}
