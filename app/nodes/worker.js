/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: nothing here is shown to a person. */
/**
 * worker.js — cc-nodes (MW.886): one unit of a graph worked out off the screen's thread, with the same code as there (graph.js computeJob).
 * In: { id, job, engine? }. Out: { id, progress: { pass, of } } now and then in a Repeat zone, then { id, result, ms } or { id, fallback:
 * reason, noEngine? }. `engine` = the address of the mesh engine for the solid Booleans (MW.1421), loaded once per worker.
 */
import { computeJob } from './graph.js';
import { setEngine } from '../nurbs/nodes-solid.js';

let loading = null;
function loadEngine(url) {
  loading ||= import(url).then(async (mod) => { const M = await (mod.default || mod)(); M.setup?.(); setEngine(M); }).catch((e) => { loading = null; throw e; });
  return loading;
}

/** The buffers of the meshes in a result: handed over, not copied (the worker has no more use for them). */
function buffers(v, out = new Set(), seen = new Set()) {
  if (!v || typeof v !== 'object' || ArrayBuffer.isView(v) || seen.has(v)) return out;
  seen.add(v);
  if (ArrayBuffer.isView(v.positions) && ArrayBuffer.isView(v.indices)) { out.add(v.positions.buffer); out.add(v.indices.buffer); return out; }
  for (const x of Object.values(v)) buffers(x, out, seen);
  return out;
}

self.onmessage = async ({ data: { id, job, engine } }) => {
  if (engine) {
    try { await loadEngine(engine); } catch (e) { self.postMessage({ id, fallback: 'no mesh engine: ' + String(e && e.message || e), noEngine: true }); return; }
  }
  try {
    const began = performance.now(), it = computeJob(job);
    let s, said = began;
    while (!(s = it.next()).done) {
      if (s.value && performance.now() - said > 100) { said = performance.now(); self.postMessage({ id, progress: s.value }); }
    }
    const done = { id, result: s.value, ms: performance.now() - began };
    try { self.postMessage(done, [...buffers(s.value)]); } catch { self.postMessage(done); }
  } catch (e) { self.postMessage({ id, fallback: String(e && e.message || e) }); }
};
