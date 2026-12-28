/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: worker plumbing; errors go back as they are, the page words them. */
/**
 * open-read-worker.js: one file read off the page (0.16) by open-read-kinds.js. Started by open-read.js; Stop on the card ends this worker.
 *   ← { ready: true }   → { kind, bytes, name, data, lang }
 *   ← { out } | { head, count } then { piece } … | { error: { code, vars, message, name, syntax } } | { onPage: true }
 */
import { run } from './open-read-kinds.js';
import { split } from './open-read-pieces.js';
import { init } from './i18n.js';

self.onmessage = async (e) => {
  const { kind, bytes, name, data, lang } = e.data;
  try {
    if (lang) init(lang);
    const out = await run(kind, bytes, name, data);
    try {
      if (kind === 'model' || kind === 'usdOpen') {
        const { head, pieces } = split(out);
        self.postMessage({ head, count: pieces.length });
        for (const piece of pieces) self.postMessage({ piece });
      } else self.postMessage({ out });
    } catch (err) {
      if (err && err.name === 'DataCloneError') { self.postMessage({ onPage: true }); return; }   // something that cannot cross: the page reads it itself
      throw err;
    }
  } catch (err) {
    self.postMessage({ error: { code: err?.code || null, vars: err?.vars || null, message: String(err?.message || err), name: err?.name || 'Error', syntax: err instanceof SyntaxError } });
  }
};
self.postMessage({ ready: true });
