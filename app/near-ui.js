/* SPDX-License-Identifier: Apache-2.0 */
/**
 * near-ui.js: the Find nearby panel (0.16 MW.1196; the search is near-mc.js). A small panel that stays open beside the model: a distance
 * field (in the unit of the model), the list nearest first, Select all. A click on a row selects that object and draws the line between
 * the two closest points; Select all goes through the app's own selection. Nothing in the model changes: no undo step.
 *   openNearPanel({ root, t, model, level, id, formatLength, parseLength, say, select(ids), focus(id), show(a, b, tip) | show(null) })
 */
import { el } from './ui-util.js';
import { nearObjects } from './near-mc.js';

let lastText = '';

export function openNearPanel(ctx) {
  const { root, t, model, level, id } = ctx, units = model.units;
  root.querySelector('[data-dialog="near"]')?.remove();
  const fl = (v) => ctx.formatLength(v, units);
  const inst = model.context(level).def.insts.get(id);
  const name = inst?.name || model.defs.get(inst?.def)?.name || '';
  const field = el('input', { type: 'text', className: 'mc-input', autocomplete: 'off', inputMode: 'decimal', dataset: { near: 'dist' }, 'aria-label': t('near.dist'), value: lastText || fl(0.1) });
  const go = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { near: 'go' } }, t('near.go'));
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { near: 'line' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { near: 'err' } });
  const list = el('div', { className: 'mc-near-list', dataset: { near: 'list' }, style: 'display:flex;flex-direction:column;gap:2px;max-height:40vh;overflow:auto' });
  const all = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { near: 'all' }, disabled: true }, t('near.select'));
  const close = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { near: 'close' } }, t('near.close'));
  let rows = [], active = null;
  const draw = (r) => {
    active = r.id;
    ctx.focus(r.id);
    ctx.show(r.pointA, r.pointB, t('near.pts', { d: r.touching ? t('near.touching') : fl(r.distance) }));
    for (const b of list.children) b.setAttribute('aria-pressed', b.dataset.id === String(r.id) ? 'true' : 'false');
  };
  const run = () => {
    ctx.show(null); active = null;
    err.textContent = ''; line.textContent = ''; list.replaceChildren(); rows = []; all.disabled = true;
    const text = field.value;
    const d = ctx.parseLength(text, units);
    if (typeof d !== 'number' || !Number.isFinite(d) || !(d > 0)) { err.textContent = t('near.err.dist'); return; }
    lastText = text.trim();
    const res = nearObjects(model, id, d, { level });
    if (!res.found) { err.textContent = t('near.err.empty', { name }); return; }
    rows = res.rows;
    const dtxt = fl(d);
    line.textContent = (rows.length ? t(rows.length === 1 ? 'near.one' : 'near.many', { n: rows.length, name, d: dtxt }) : t('near.none', { name, d: dtxt })) + (res.skipped ? ' ' + t('near.skip', { n: res.skipped }) : '');
    for (const r of rows) {
      const lab = r.touching ? t('near.touching') : fl(r.distance);
      list.append(el('button', { type: 'button', className: 'btn-line btn-sm-cc', style: 'text-align:start;display:flex;justify-content:space-between;gap:1rem', dataset: { near: 'row', id: String(r.id), dist: String(r.distance), touching: r.touching ? '1' : '0' }, 'aria-pressed': 'false', 'aria-label': t('near.row', { name: r.name, d: lab }) },
        el('span', {}, r.name), el('span', {}, lab)));
    }
    all.disabled = !rows.length;
  };
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-near-h' }, t('near.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      el('div', { className: 'mc-row' }, el('span', { className: 'k' }, t('near.dist')), field, go), err, line, list, el('p', { className: 'mc-note' }, t('near.inside'))),
    el('div', { className: 'mc-dialog-foot' }, close, all));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-near-h', dataset: { dialog: 'near' }, style: 'position:fixed;inset-block-start:4rem;inset-inline-end:1rem;inset-inline-start:auto;margin:0;max-width:min(26rem,92vw)' }, form);
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  list.addEventListener('click', (e) => { const b = e.target.closest('[data-near="row"]'); const r = b && rows.find((x) => String(x.id) === b.dataset.id); if (r) draw(r); });
  all.addEventListener('click', () => { if (rows.length) { ctx.show(null); ctx.select(rows.map((r) => r.id)); active = null; for (const b of list.children) b.setAttribute('aria-pressed', 'false'); } });
  close.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { ctx.show(null); dlg.remove(); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); dlg.close(); } });
  root.append(dlg);
  dlg.show();
  field.focus(); field.select();
  run();
  return dlg;
}
