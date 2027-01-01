/* SPDX-License-Identifier: Apache-2.0 */
/**
 * similar-solids-dialog.js — Select similar solids… (0.13 MW.110; figures in similar-solids.js). One <dialog>: By Same shape (Tolerance %)
 * or Size (Volume or Longest side; Smaller than, Larger than, Between), a line "n solids found" worked out on open and on every change.
 * OK sets the selection and says one line. Cancel leaves the selection alone. Nothing in the model changes: no undo step.
 *   setFrom(ctx) → {ok, seeds: [iid…], skipped: n} | {ok: false, message}
 *   openSimilarDialog({root, t, sel, units, formatLength, parseLength, say, S (similar-solids.js), isSolid(iid), candidates() → [{id, key, tris()}],
 *                      apply(ids), done()})
 */
import { numberTyped, thousandsWords } from './typed-number.js';
import { el } from './ui-util.js';

export function setFrom(ctx) {
  const { t, sel } = ctx;
  const seeds = [], seen = new Set();
  let skipped = 0;
  for (const s of sel) {
    if (s.t === 'i') { if (seen.has(s.id)) continue; seen.add(s.id); if (ctx.isSolid(s.id)) seeds.push(s.id); else skipped++; }
    else skipped++;
  }
  if (!seeds.length) return { ok: false, message: t(sel.length ? 'sim.err.nosolid' : 'sim.err.none') };
  return { ok: true, seeds, skipped };
}

/** The length the volume field counts in cubes of: the unit of the model, feet and inches by the inch, miles by the foot, km by the metre. */
export function volumeUnit(units, unitScale) {
  const k = { 'ft-in': 'in', mi: 'ft', km: 'm' }[units] || units;
  return { k, L: unitScale(k) };
}

export function openSimilarDialog(ctx) {
  const { root, t, units, S } = ctx;
  const set = setFrom(ctx);
  if (!set.ok) { ctx.say?.(set.message); ctx.done?.(); return null; }
  const vu = volumeUnit(units, ctx.unitScale), vlab = t('sim.vol.in', { u: vu.k + '³' });
  const fl = (v) => ctx.formatLength(v, units);
  const cand = ctx.candidates();
  const meas = S.makeMeasurer();
  const shape = new Map();   // iid -> figures (cache by definition and scale)
  const figs = (c) => { if (!shape.has(c.id)) shape.set(c.id, meas.measure(c)); return shape.get(c.id); };
  const withBox = (c) => meas.withBox(c);
  const seedItems = set.seeds.map((id) => cand.find((c) => c.id === id) || { id, key: 'seed|' + id, tris: () => ctx.seedTris(id) });
  const seedFigs = seedItems.map((c) => withBox(c));
  const first = seedFigs[0];
  const by = el('select', { className: 'mc-select', dataset: { sim: 'by' }, 'aria-label': t('sim.by') },
    el('option', { value: 'shape', selected: true }, t('sim.by.shape')), el('option', { value: 'size' }, t('sim.by.size')));
  by.value = 'shape';
  const tol = el('input', { type: 'text', className: 'mc-input', value: '1', autocomplete: 'off', inputMode: 'decimal', dataset: { sim: 'tol' }, 'aria-label': t('sim.tol') });
  const mirror = el('p', { className: 'mc-note', dataset: { sim: 'mirror' } }, t('sim.mirror'));
  const what = el('select', { className: 'mc-select', dataset: { sim: 'what' }, 'aria-label': t('sim.what') },
    el('option', { value: 'volume', selected: true }, t('sim.what.volume')), el('option', { value: 'longest' }, t('sim.what.longest')));
  what.value = 'volume';
  const cmp = el('select', { className: 'mc-select', dataset: { sim: 'cmp' }, 'aria-label': t('sim.cmp') },
    el('option', { value: 'lt', selected: true }, t('sim.cmp.lt')), el('option', { value: 'gt' }, t('sim.cmp.gt')), el('option', { value: 'between' }, t('sim.cmp.between')));
  cmp.value = 'lt';
  const v1 = el('input', { type: 'text', className: 'mc-input', autocomplete: 'off', inputMode: 'decimal', dataset: { sim: 'v1' }, 'aria-label': t('sim.v1') });
  const v2 = el('input', { type: 'text', className: 'mc-input', autocomplete: 'off', inputMode: 'decimal', dataset: { sim: 'v2' }, 'aria-label': t('sim.v2') });
  const unitNote = el('span', { className: 'mc-note', dataset: { sim: 'unit' } });
  const skip = el('p', { className: 'mc-note', dataset: { sim: 'skip' } });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { sim: 'line' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { sim: 'err' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { sim: 'apply' } }, t('sim.apply'));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const rowTol = field(t('sim.tol'), tol), rowWhat = field(t('sim.what'), what), rowCmp = field(t('sim.cmp'), cmp),
    rowV1 = field(t('sim.v1'), v1, unitNote), rowV2 = field(t('sim.v2'), v2);
  const num = (s) => { const x = numberTyped(s); return String(s).trim() !== '' && Number.isFinite(x) ? x : null; };
  const prefill = () => {
    if (what.value === 'volume') { v1.value = String(+(first.volume / vu.L ** 3).toPrecision(8)); v2.value = String(+(first.volume * 1.5 / vu.L ** 3).toPrecision(8)); unitNote.textContent = vlab; }
    else { v1.value = fl(first.longest); v2.value = fl(first.longest * 1.5); unitNote.textContent = ''; }
  };
  const lenVal = (txt) => (what.value === 'volume' ? (num(txt) === null ? null : num(txt) * vu.L ** 3) : ctx.parseLength(txt, units));
  let cur = null;
  const refresh = () => {
    cur = null; line.textContent = ''; err.textContent = ''; ok.disabled = true;
    const shapeMode = by.value === 'shape';
    for (const r of [rowTol, mirror]) r.hidden = !shapeMode;
    for (const r of [rowWhat, rowCmp, rowV1]) r.hidden = shapeMode;
    rowV2.hidden = shapeMode || cmp.value !== 'between';
    rowV1.querySelector('.k').textContent = cmp.value === 'between' ? t('sim.v1') : t('sim.v1.one');
    let ids;
    if (shapeMode) {
      const p = num(tol.value);
      if (p === null || !(p >= 0) || p > 100) { err.textContent = thousandsWords(tol.value) || t('sim.err.tol'); return; }
      ids = S.findAlike(seedItems.map((c, k) => ({ id: c.id, m: seedFigs[k] })), cand.map((c) => ({ id: c.id, m: figs(c) })), p);
    } else {
      const a = lenVal(v1.value), b = cmp.value === 'between' ? lenVal(v2.value) : null;
      if (a === null || !(a >= 0) || (cmp.value === 'between' && (b === null || !(b >= 0)))) { err.textContent = (what.value === 'volume' && thousandsWords(v1.value, ...(cmp.value === 'between' ? [v2.value] : []))) || t('sim.err.value'); return; }
      const lim = cmp.value === 'lt' ? { max: a } : cmp.value === 'gt' ? { min: a } : { min: Math.min(a, b), max: Math.max(a, b) };
      const items = cand.map((c) => ({ id: c.id, m: what.value === 'longest' ? withBox(c) : figs(c) }));
      ids = S.findBySize(items, { by: what.value, ...lim });
    }
    cur = { ids };
    line.textContent = t(ids.length === 1 ? 'sim.line.one' : 'sim.line.many', { n: ids.length });
    ok.disabled = !ids.length;
  };
  skip.textContent = set.skipped ? t(set.skipped === 1 ? 'sim.skip.one' : 'sim.skip.many', { n: set.skipped }) : '';
  for (const c of [by, what, cmp]) c.addEventListener('change', () => { if (c !== cmp) prefill(); refresh(); });
  for (const c of [tol, v1, v2]) c.addEventListener('input', refresh);
  prefill();
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-sim-h' }, t('sim.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      field(t('sim.by'), by), rowTol, mirror, rowWhat, rowCmp, rowV1, rowV2, skip, line, err, el('p', { className: 'mc-note' }, t('sim.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-sim-h', dataset: { dialog: 'similar' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur || !cur.ids.length) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (go && cur) ctx.apply(cur.ids, { mode: by.value, skipped: set.skipped });
    ctx.done?.();
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  by.focus();
  return dlg;
}
