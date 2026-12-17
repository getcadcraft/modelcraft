/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only */
/**
 * ifc-worker.js — the module Worker behind ifc-import.js: reads one IFC file (ifc-read.js) off the page's thread and
 * hands the package back. A worker has no import map, so the page sends the URL of manifold-3d (openings and booleans).
 *   → { bytes (ArrayBuffer), manifoldUrl }   ← { progress: [done, total] } … then { pkg, booleans } | { error, code }
 */
import { IfcAPI } from '../ifc/api.js';
import { readIfc } from './ifc-read.js';

self.onmessage = async (e) => {
  const { bytes, manifoldUrl } = e.data || {};
  try {
    let manifold = false;
    if (manifoldUrl) {
      try { const mod = await import(manifoldUrl); manifold = await (mod.default || mod)(); manifold.setup?.(); } catch { manifold = false; }
    }
    const api = new IfcAPI();
    await api.Init({ manifold });
    const pkg = await readIfc(new Uint8Array(bytes), { api, onProgress: (done, total) => self.postMessage({ progress: [done, total] }) });
    const transfer = [];
    for (const s of pkg.shapes) transfer.push(s.pos.buffer, s.idx.buffer);
    self.postMessage({ pkg, booleans: !!manifold }, transfer);
  } catch (err) {
    self.postMessage({ error: String(err?.message || err), code: err?.code || null });
  }
};
