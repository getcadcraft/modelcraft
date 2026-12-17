/* SPDX-License-Identifier: Apache-2.0 */
/**
 * import-reduce-ui.js — 0.14 MW.512: after a file is read, a heavy one (more triangles than the limit in Settings) asks what to do:
 * bring it in as it is, or Reduce to a share or a number of triangles, object by object (import-reduce.js, in the page's worker
 * pool, with Stop). The choice can be remembered (Settings › Heavy files on import). The reduced objects replace the imported
 * ones in ONE more undo step, "Reduce import": Undo brings the full objects back.
 *
 *   offerReduce({ model, top, file, settings, setSettings, ask, print, t }) → { before, after, objects } | null
 */
import { el } from './ui-util.js';
import { Mesh } from './mesh.js';
import { countTris, planKeep, DEFAULT_LIMIT } from './import-reduce.js';

export const REDUCE_DEFAULTS = { reduceLimit: DEFAULT_LIMIT, reduceMode: 'ask', reduceBy: 'share', reduceShare: 50, reduceCount: 500000 };
const fmt = (n) => Math.round(n).toLocaleString();

/** The mesh definitions under (and including) `top` that a reduction may replace: no modifiers, lattice or curve. */
export function meshDefsUnder(model, top) {
  const seen = new Set(), out = [];
  const visit = (d) => {
    if (!d || seen.has(d.id)) return;
    seen.add(d.id);
    if (d.mesh) { if (!d.mods?.length && !d.lattice && !d.curve && !d.soft && !d.grow) out.push(d); return; }
    for (const i of d.insts.values()) visit(model.def(i.def));
  };
  visit(top);
  return out;
}

function transferList(a) {
  const bufs = new Set();
  for (const k of ['p', 'fc', 'fi', 'fm', 'ff', 'vf', 'hf']) if (a[k] && a[k].buffer instanceof ArrayBuffer) bufs.add(a[k].buffer);
  for (const L of a.attrs || []) if (L.data.buffer instanceof ArrayBuffer) bufs.add(L.data.buffer);
  return [...bufs];
}

export async function offerReduce({ model, top, file, settings, setSettings, ask, print, t }) {
  const defs = meshDefsUnder(model, top);
  const counts = defs.map((d) => countTris(d.mesh.toArrays()));
  const total = counts.reduce((s, n) => s + n, 0);
  const lim = Number(settings.reduceLimit), limit = Number.isFinite(lim) && lim >= 0 ? Math.floor(lim) : DEFAULT_LIMIT;   // 0 = never ask
  if (limit === 0 || total <= limit || settings.reduceMode === 'keep') return null;
  let by = settings.reduceBy === 'count' ? 'count' : 'share', share = settings.reduceShare, count = settings.reduceCount;
  if (settings.reduceMode !== 'reduce') {
    const mode = el('input', { type: 'radio', name: 'mcRedMode', value: 'reduce', checked: true, dataset: { reduceMode: 'reduce' } });
    const keep = el('input', { type: 'radio', name: 'mcRedMode', value: 'keep', dataset: { reduceMode: 'keep' } });
    const byShare = el('input', { type: 'radio', name: 'mcRedBy', value: 'share', checked: by === 'share', dataset: { reduceBy: 'share' } });
    const byCount = el('input', { type: 'radio', name: 'mcRedBy', value: 'count', checked: by === 'count', dataset: { reduceBy: 'count' } });
    const shareIn = el('input', { type: 'number', className: 'mc-input field-cc', min: 1, max: 99, step: 1, value: String(share), dataset: { reduceShare: '' }, 'aria-label': t('import.reduce.share') });
    const countIn = el('input', { type: 'number', className: 'mc-input field-cc', min: 8, max: total, step: 1, value: String(Math.min(count, total - 1)), dataset: { reduceCount: '' }, 'aria-label': t('import.reduce.count') });
    const remember = el('input', { type: 'checkbox', dataset: { reduceRemember: '' } });
    const body = el('div', { dataset: { importReduce: '' } },
      el('p', {}, t('import.reduce.text', { file: file.name, n: fmt(total), objects: fmt(defs.length), limit: fmt(limit) })),
      el('label', { className: 'mc-inline' }, mode, ' ', t('import.reduce.do')),
      el('div', { className: 'mc-inline' }, byShare, ' ', t('import.reduce.share'), ' ', shareIn),
      el('div', { className: 'mc-inline' }, byCount, ' ', t('import.reduce.count'), ' ', countIn),
      el('label', { className: 'mc-inline' }, keep, ' ', t('import.reduce.keep')),
      el('p', { className: 'mc-note' }, t('import.reduce.note')),
      el('label', { className: 'mc-inline' }, remember, ' ', t('import.reduce.remember')));
    const go = await ask({ title: t('import.reduce.h', { file: file.name }), body, buttons: [['cancel', t('app.btn.cancel'), 'btn-line'], ['go', t('import.reduce.go'), 'btn-plot']] });
    if (go !== 'go' || keep.checked) { if (go === 'go' && remember.checked) setSettings({ reduceMode: 'keep' }); return null; }
    by = byCount.checked ? 'count' : 'share';
    share = Math.round(Number(shareIn.value)); count = Math.round(Number(countIn.value));
    if (by === 'share' ? !(share >= 1 && share <= 99) : !(count >= 8)) { print(t('import.reduce.bad')); return null; }
    if (remember.checked) setSettings({ reduceMode: 'reduce', reduceBy: by, reduceShare: share, reduceCount: count });
  }
  const keepN = planKeep(counts, by === 'share' ? { share: share / 100 } : { target: count });

  // the work, off the page, one object per job, with Stop
  const ctl = new AbortController();
  const status = el('p', { dataset: { reduceStatus: '' } }, t('import.reduce.working', { file: file.name, done: 0, n: defs.length }));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-red-h' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-red-h' }, t('import.reduce.h', { file: file.name }))),
    el('div', { className: 'mc-dialog-text' }, status),
    el('div', { className: 'mc-dialog-foot' }, el('button', { type: 'button', className: 'btn-line btn-danger btn-sm-cc', dataset: { reduceStop: '' }, onclick: () => ctl.abort() }, t('import.reduce.stop'))));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); ctl.abort(); });
  document.body.append(dlg);
  dlg.showModal();
  const results = new Array(defs.length).fill(null);
  let stopped = false, done = 0;
  try {
    const rt = await import('./compute/runtime.js');
    const pool = await rt.pagePool({ sceneBytes: 0 });
    const url = rt.jobUrl('../import-reduce.js');
    const todo = defs.map((d, i) => i).filter((i) => keepN[i] < counts[i]);
    const lanes = Math.max(1, Math.min(pool.size || 2, 4));
    let next = 0;
    const lane = async () => {
      while (!ctl.signal.aborted) {
        const k = next++;
        if (k >= todo.length) return;
        const i = todo[k], arrays = defs[i].mesh.toArrays();
        results[i] = await pool.run(url, 'reduceJob', { mesh: arrays, target: keepN[i] }, { priority: 5, transfer: transferList(arrays), signal: ctl.signal });
        done++;
        status.textContent = t('import.reduce.working', { file: file.name, done, n: todo.length });
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    await Promise.all(Array.from({ length: lanes }, lane));
    stopped = ctl.signal.aborted;
  } catch (e) {
    if (e && e.code === 'cancelled') stopped = true;
    else { dlg.close(); dlg.remove(); throw e; }
  }
  dlg.close(); dlg.remove();
  if (stopped) { print(t('import.reduce.stopped', { file: file.name })); return null; }

  const made = results.map((r, i) => (r && r.arrays ? { i, r } : null)).filter(Boolean);
  if (!made.length) { print(t('import.reduce.nothing', { file: file.name })); return null; }
  model.change(t('import.reduce.undo'), (m) => {
    const swap = new Map();
    for (const { i, r } of made) {
      const old = defs[i], md = m.newMeshDef(Mesh.fromArrays(r.arrays), old.name);
      swap.set(old.id, md.id);
    }
    for (const d of m.defs.values()) for (const inst of d.insts.values()) if (swap.has(inst.def)) inst.def = swap.get(inst.def);
    m.purge();
  }, null);
  let after = total, held = 0, open0 = 0, open1 = 0;
  for (const { i, r } of made) { after += r.after - counts[i]; held += r.locked; open0 += r.open[0]; open1 += r.open[1]; }
  const out = { before: total, after, objects: made.length, held, open: [open0, open1] };
  print(t('import.reduce.done', { file: file.name, before: fmt(total), after: fmt(after), objects: fmt(made.length), share: Math.round((after / total) * 1000) / 10, held: fmt(held), open0, open1 }));
  return out;
}
