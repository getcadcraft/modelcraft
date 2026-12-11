/* SPDX-License-Identifier: Apache-2.0 */
/**
 * game-set-dialog.js — Game engine set… (0.14 MW.149; the work is game-set.js). One <dialog>: how many levels of detail and the
 * share of triangles each keeps, the collision shape, and a table with the triangles of each level and how far it strays, worked
 * out on open and on each change (above BIG triangles: on the Work out button). OK makes the set in one undo step.
 *   openGameSetDialog({root, t, G, model, path, sel, units, formatLength, say, done(r|null)})   G = game-set.js
 *   askWriteSet({root, t}) → Promise<true | false | null>   FBX / glTF export of a model with a set: write it? (null: cancelled)
 */
import { el } from './ui-util.js';

const BIG = 100000;
const SHARES = [50, 25, 12, 6];

export function openGameSetDialog(ctx) {
  const { root, t, G, model, path, sel, units } = ctx;
  const plan = G.planSet(model, path, sel);
  if (!plan.ok) { ctx.say?.(t('gs.err.' + plan.code, { name: plan.name || '' })); ctx.done(null); return null; }
  const num = (v) => v.toLocaleString();
  // a length too small for the model's unit is given in millimeters or inches, never as zero
  const length = (d) => {
    const s = ctx.formatLength(d, units);
    if (!(d > 0) || s !== ctx.formatLength(0, units)) return s;
    const inch = ['ft-in', 'ft', 'yd', 'mi', 'in', 'mil'].includes(units);
    return (inch ? d / 0.0254 : d * 1000).toLocaleString(undefined, { maximumSignificantDigits: 2 }) + (inch ? ' in' : ' mm');   // i18n-ignore: unit signs
  };
  const total = plan.items.reduce((n, it) => n + it.tris.indices.length / 3, 0);
  const big = total > BIG;

  const levels = el('select', { className: 'mc-select', dataset: { gs: 'levels' }, 'aria-label': t('gs.levels') },
    ...[0, 1, 2, 3, 4].map((n) => el('option', { value: String(n) }, num(n))));
  levels.value = '3';
  const shares = SHARES.map((v, i) => el('input', { type: 'text', className: 'mc-input', value: String(v), autocomplete: 'off', inputMode: 'decimal', size: 4, dataset: { gs: 'share' + (i + 1) }, 'aria-label': t('gs.share', { n: i + 1 }) }));
  const collision = el('select', { className: 'mc-select', dataset: { gs: 'collision' }, 'aria-label': t('gs.collision') },
    ...['none', 'box', 'hull', 'pieces'].map((v) => el('option', { value: v }, t('gs.collision.' + v))));
  collision.value = 'hull';
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const shareRows = shares.map((inp, i) => field(t('gs.share', { n: i + 1 }), inp));
  const body = el('tbody', {});
  const table = el('table', { className: 'mc-gs-table', dataset: { gs: 'table' } },
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, t('gs.col.level')), el('th', { scope: 'col' }, t('gs.col.tris')), el('th', { scope: 'col' }, t('gs.col.strays')))), body);
  const shapes = el('p', { className: 'mc-note', dataset: { gs: 'shapes' } });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { gs: 'line' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { gs: 'err' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { gs: 'apply' } }, t('gs.apply'));
  const work = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gs: 'work' } }, t('gs.work'));
  const notes = [];
  for (const it of plan.items) {
    if (it.renamed) notes.push(t('gs.renamed', { name: it.shown, base: it.base }));
    if (it.shared > 1) notes.push(t('gs.shared', { name: it.shown, n: it.shared }));
    if (it.old.length) notes.push(t('gs.replace', { name: it.base }));
  }

  let cur = null, timer = 0;
  const settings = () => {
    const n = +levels.value, out = [];
    for (let i = 0; i < n; i++) {
      const v = Number(shares[i].value.trim().replace(',', '.'));
      if (!(v > 0 && v < 100) || (i && !(v / 100 < out[i - 1]))) return null;
      out.push(v / 100);
    }
    return { shares: out, collision: collision.value };
  };
  const row = (name, tris, strays) => el('tr', {}, el('th', { scope: 'row' }, name), el('td', {}, tris), el('td', {}, strays));
  const show = (w) => {
    const rows = [];
    for (const it of w.items) {
      rows.push(row(it.base + '_LOD0', num(it.tris.indices.length / 3), '—'));
      it.levels.forEach((l, k) => rows.push(row(it.base + '_LOD' + (k + 1), num(l.stats.after), length(l.stats.deviation))));
    }
    body.replaceChildren(...rows);
    const names = w.items.flatMap((it) => it.shapes.map((_, k) => (w.collision === 'box' ? 'UBX_' : 'UCX_') + it.base + '_' + String(k + 1).padStart(2, '0')));
    shapes.textContent = names.length ? t('gs.shapes', { names: names.join(', ') }) : '';
  };
  const compute = () => {
    const o = settings();
    if (!o) return;
    const w = G.workOut(plan, o);
    line.textContent = '';
    if (!w.ok) { err.textContent = t('gs.err.' + w.code, { name: w.name, n: num(w.n || 0) }); return; }
    if (!o.shares.length && o.collision === 'none') { err.textContent = t('gs.err.nothing'); return; }
    cur = w;
    show(w);
    ok.disabled = false;
  };
  const refresh = (auto) => {
    clearTimeout(timer);
    cur = null; ok.disabled = true; err.textContent = ''; line.textContent = ''; shapes.textContent = '';
    body.replaceChildren();
    shareRows.forEach((r, i) => { r.hidden = i >= +levels.value; });
    if (!settings()) { err.textContent = t('gs.bad'); return; }
    if (big && !auto) { line.textContent = t('gs.big', { n: num(total) }); return; }
    line.textContent = t('gs.working');
    timer = setTimeout(compute, 120);
  };
  work.hidden = !big;
  work.addEventListener('click', () => refresh(true));
  for (const c of [levels, collision]) c.addEventListener('change', () => refresh(false));
  for (const c of shares) c.addEventListener('input', () => refresh(false));

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-gs-h' }, t('gs.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      field(t('gs.levels'), levels), ...shareRows, field(t('gs.collision'), collision),
      work, table, shapes, line, err,
      ...notes.map((n) => el('p', { className: 'mc-note', dataset: { gs: 'warn' } }, n)),
      el('p', { className: 'mc-note' }, t('gs.note', { lod: t('gs.tag.lod'), col: t('gs.tag.col') }))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog mc-gs', 'aria-labelledby': 'mc-gs-h', dataset: { dialog: 'game-set' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    clearTimeout(timer);
    dlg.remove();
    if (!go || !cur) { ctx.done(null); return; }
    let made = null;
    try { made = G.makeSet(model, path, cur, { label: t('gs.undo'), lodTag: t('gs.tag.lod'), colTag: t('gs.tag.col') }); }
    catch (e) { ctx.say?.(String(e?.message || e)); }
    ctx.done(made);
  });
  root.append(dlg);
  dlg.showModal();
  refresh(false);
  levels.focus();
  return dlg;
}

export function askWriteSet({ root, t }) {
  return new Promise((resolve) => {
    const box = el('input', { type: 'checkbox', dataset: { gs: 'write' } });
    box.checked = true;
    const form = el('form', { method: 'dialog' },
      el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-gsx-h' }, t('gs.export.h'))),
      el('div', { className: 'mc-dialog-text mc-props' },
        el('label', { className: 'mc-row' }, box, ' ', t('gs.export.write')),
        el('p', { className: 'mc-note' }, t('gs.export.note'))),
      el('div', { className: 'mc-dialog-foot' },
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')),
        el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { gs: 'export' } }, t('gs.export.go'))));
    const dlg = el('dialog', { className: 'mc-dialog mc-gs', 'aria-labelledby': 'mc-gsx-h', dataset: { dialog: 'game-set-export' } }, form);
    let go = false;
    form.addEventListener('submit', () => { go = true; });
    dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
    dlg.addEventListener('close', () => { dlg.remove(); resolve(go ? box.checked : null); });
    root.append(dlg);
    dlg.showModal();
  });
}
