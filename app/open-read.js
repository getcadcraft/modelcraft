/* SPDX-License-Identifier: Apache-2.0 */
/**
 * open-read.js: a file read off the page under the shared card, with Stop (0.16).
 *   readInWorker(kind, bytes, name, { data, signal, onPage }) → the reader's plain data (open-read-kinds.js)
 *   carded(t, file, kind, { companions, bytesOf }) → the reader's data: the card "Opening <file>" around the read; a stopped read
 *   rejects with `openStopped` (open-stop.js). One worker per read, ended when the read is over or stopped, so nothing arrives later
 *   and the next read starts fresh. When a worker cannot start, or the answer cannot cross, the read runs on the page (`onPage`
 *   first: no Stop there).
 */
import { busy } from './app-busy.js';
import { orStopped, painted, throwIfStopped, stoppedError } from './open-stop.js';
import { put } from './open-read-pieces.js';
import * as i18n from './i18n.js';
import { sizeText } from './restore-mc.js';

const errorOf = (e) => (e.syntax ? new SyntaxError(e.message) : Object.assign(new Error(e.message), { name: e.name }, e.code ? { code: e.code, vars: e.vars || {} } : {}));

/** The page is cross-origin isolated: a worker started from a blob that imports the module takes the page's own policy. */
function startWorker() {
  const url = URL.createObjectURL(new Blob(['import ' + JSON.stringify(new URL('./open-read-worker.js', import.meta.url).href) + ';'], { type: 'text/javascript' }));
  const w = new Worker(url, { type: 'module', name: 'ModelCraft file reader' });   // i18n-ignore: worker name (developer tools)
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return w;
}

async function onThisThread(kind, bytes, name, data, signal, onPage) {
  if (signal?.aborted) throw stoppedError();
  onPage?.();
  await new Promise((r) => setTimeout(r, 30));
  return (await import('./open-read-kinds.js')).run(kind, bytes, name, data);
}

export function readInWorker(kind, bytes, name, { data = {}, signal = null, onPage = null, makeWorker = startWorker } = {}) {
  if (signal?.aborted) return Promise.reject(stoppedError());
  const here = () => onThisThread(kind, bytes, name, data, signal, onPage);
  let w;
  try { w = makeWorker(); } catch { return here(); }
  return new Promise((resolve, reject) => {
    let ready = false, over = false, head = null, left = 0;
    const end = (fn, v) => {
      if (over) return;
      over = true;
      signal?.removeEventListener('abort', stop);
      w.onmessage = w.onerror = null;
      try { w.terminate(); } catch { /* gone already */ }
      head = null;
      fn(v);
    };
    const stop = () => end(reject, stoppedError());
    signal?.addEventListener('abort', stop, { once: true });
    w.onmessage = (e) => {
      const m = e.data;
      if (m.ready) {
        ready = true;
        const copy = new Uint8Array(bytes);   // the caller keeps its own bytes
        w.postMessage({ kind, bytes: copy, name, data, lang: i18n.catalog() }, [copy.buffer]);
      } else if (m.error) end(reject, errorOf(m.error));
      else if (m.onPage) end(() => here().then(resolve, reject));
      else if (m.head) { head = m.head; left = m.count; if (!left) end(resolve, head); }
      else if (m.piece) { put(head, m.piece); if (!--left) end(resolve, head); }
      else end(resolve, m.out);
    };
    w.onerror = (e) => {
      e?.preventDefault?.();
      if (ready) end(reject, new Error(e?.message || 'worker error'));   // i18n-ignore: never shown to a person as it is
      else end(() => here().then(resolve, reject));
    };
  });
}

/** The read inside an open card's job (file-open-ui.js has its own card). */
export async function readForJob(t, job, file, kind, { companions = [], bytesOf }) {
  const bytes = await orStopped(job, bytesOf(file));
  const data = { companions: [] };
  for (const f of companions) data.companions.push({ name: f.name, bytes: await orStopped(job, bytesOf(f)) });
  return readInWorker(kind, bytes, file.name, { data, signal: job.signal, onPage: () => { job.canStop(false); job.stage(t('mc.open.on_page')); } });
}

export function carded(t, file, kind, opts) {
  // a small file waits longer for its card: a worker that has just been started takes a moment to load, and the card must not flash
  const small = (opts.companions || []).reduce((n, f) => n + (f.size || 0), file.size || 0) < 1048576;
  return busy({ title: t('mc.open.h', { file: file.name }), detail: file.size ? sizeText(file.size) : '', delayMs: small ? 1500 : 300 }, async (job) => {
    job.stage(t('mc.open.reading'));
    const out = await readForJob(t, job, file, kind, opts);
    await painted();   // a Stop pressed in this last moment still counts
    throwIfStopped(job);
    return out;
  });
}
