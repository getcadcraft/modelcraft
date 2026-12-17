/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-import.js — File › Open and Import of an IFC building model: the file is read in a worker (ifc-worker.js), the
 * meshes are built in slices and grafted into the model in one undo step (ifc-graft.js), a panel shows the progress
 * with Cancel, and a report says what came in.
 *
 *   await importIfc(file, { model, path, name, bytes, t, print, ask }) → { def, report } | null (cancelled)
 */
import { el } from '../ui-util.js';
import { ident } from '../vec.js';
import { openCue } from '../convert/cue.js';
import { buildMeshes, graftIfc } from './ifc-graft.js';

function read(bytes, { onProgress, signal, t }) {
  return new Promise((resolve, reject) => {
    let manifoldUrl = null;
    try { manifoldUrl = import.meta.resolve('manifold-3d'); } catch { /* no import map entry: openings stay uncut, and the report says so */ }
    const w = new Worker(new URL('./ifc-worker.js', import.meta.url), { type: 'module' });
    const stop = (fn, v) => { w.terminate(); signal.removeEventListener('abort', onAbort); fn(v); };
    const onAbort = () => stop(resolve, null);
    signal.addEventListener('abort', onAbort);
    w.onmessage = (e) => {
      const d = e.data || {};
      if (d.progress) onProgress(...d.progress);
      else if (d.pkg) stop(resolve, { ...d.pkg, booleans: d.booleans });
      else stop(reject, new Error(d.code ? t('ifc.in.err.' + d.code.replace(/^ifc\./, '')) : d.error));
    };
    w.onerror = (e) => stop(reject, new Error(e.message || t('ifc.in.err.worker')));
    w.postMessage({ bytes: bytes.buffer, manifoldUrl }, [bytes.buffer]);
  });
}

export async function importIfc(file, { model, path, name, bytes, t, print, ask }) {
  const own = new AbortController();
  const cue = openCue({ t, kind: 'open', name: 'IFC', why: t('ifc.in.why'), onCancel: () => own.abort() });
  const line = () => document.querySelector('[data-convert-cue] [data-convert-step]');
  const count = (x) => x.toLocaleString();
  const step = (key) => (done, total) => { const n = line(); if (n) { n.textContent = t(key, { done: count(done), total: count(total) }); n.dataset.ifcStep = key.split('.').pop(); } };
  try {
    { const n = line(); if (n) n.textContent = t('ifc.in.opening'); }
    const pkg = await read(bytes, { onProgress: step('ifc.in.reading'), signal: own.signal, t });
    if (!pkg) return null;
    const meshes = await buildMeshes(pkg.shapes, { onProgress: step('ifc.in.building'), signal: own.signal });
    if (!meshes) return null;
    cue.noCancel();
    { const n = line(); if (n) n.textContent = t('ifc.in.placing', { total: count(pkg.elements.length) }); }
    await cue.paint();
    let r;
    try {
      r = model.change(t('ifc.in.undo'), (m) => { const x = graftIfc(m, pkg, meshes, { name, t }); m.place(m.context(path).def, x.def.id, ident()); return x; }, [model.context(path).def.id]);
    } catch (e) { if (e.code === 'ifc.empty') throw new Error(t('ifc.in.err.empty')); throw e; }
    cue.close();
    const R = r.report;
    print(t('ifc.in.done', { file: file.name, n: count(R.elements), levels: R.levels }));
    report(file, pkg, R, { t, ask });
    return r;
  } finally { cue.close(); }
}

/** The report dialog. It is not waited for: the model is on screen behind it. */
function report(file, pkg, R, { t, ask }) {
  const lines = [t('ifc.in.report.counts', { n: R.elements.toLocaleString(), levels: R.levels, shapes: R.shapes.toLocaleString(), schema: R.schema })];
  lines.push(t('ifc.in.report.classes', { list: Object.entries(R.byClass).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, n]) => k + ' ' + n.toLocaleString()).join(', ') }));
  if (R.materials.length) lines.push(t('ifc.in.report.materials', { list: R.materials.slice(0, 20).join(', ') + (R.materials.length > 20 ? ', …' : '') }));
  if (pkg.origin) lines.push(t('ifc.in.report.moved', { x: pkg.origin[0], y: pkg.origin[1], z: pkg.origin[2] }));
  if (pkg.noShape) lines.push(t('ifc.in.report.noshape', { n: pkg.noShape }));
  if (!pkg.booleans) lines.push(t('ifc.in.report.noopenings'));
  for (const note of pkg.notes.slice(0, 8)) lines.push(t('ifc.in.report.note', { note }));
  lines.push(t('ifc.in.report.kept'));
  const body = el('div', { dataset: { ifcReport: '' } }, el('ul', {}, ...lines.map((x) => el('li', {}, x))));
  ask({ title: t('ifc.in.report.title', { file: file.name }), body, buttons: [['close', t('app.btn.close'), 'btn-plot']] });
}
