/* SPDX-License-Identifier: Apache-2.0 */
/**
 * model-report-panel.js: Model › Model report… (0.14 MW.283): what the model is made of, by tag, material or component.
 * The figures are model-report.js. A panel over the view (not modal: orbit and zoom keep working) that follows the model as it
 * changes; a click on a line selects what it counts; Copy and Save as CSV give the table as shown.
 *   openModelReport(ctx)  ctx = {ui, model, host, view, print, t, colorLabel, download, base, selectParts(path, items), focusView}
 * Nothing in the model changes, so there is no undo step; the choices (grouping, hidden things) are kept for the visit only.
 */
import { el } from './ui-util.js';
import { formatArea, formatVolume } from './units.js';
import { buildReport, reportCsv, BY } from './model-report.js';

let open = null;
const choice = { by: 'tag', hidden: false };
let place = null;   // 0.15 FX.1103: the size the panel was last left at {width, height}, kept for the visit

export function openModelReport(ctx) {
  const { ui, model, host, view, print, t, colorLabel, download, base, focusView } = ctx;
  const selected = () => host.sel.filter((s) => s.t === 'i' || s.t === 'f').map((s) => ({ t: s.t, id: s.id }));
  const fromSelection = () => (selected().length ? { sel: selected(), path: host.path.slice() } : null);
  if (open) { open.rescope(fromSelection()); return; }

  let scope = fromSelection(), report = null, timer = 0;
  const area = (v) => formatArea(v, model.units), vol = (v) => formatVolume(v, model.units);
  const label = (c) => colorLabel(c || null);

  const scopeLine = el('p', { className: 'mc-note', role: 'status', 'aria-live': 'polite', dataset: { mrep: 'scope' } });
  const all = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { mrep: 'all' } }, t('mrep.scope.all'));
  const ofSel = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { mrep: 'selection' } }, t('mrep.scope.selection'));
  const by = el('select', { className: 'mc-select', id: 'mc-mrep-by', dataset: { mrep: 'by' } }, ...BY.map((k) => el('option', { value: k }, t('mrep.by.' + k))));
  const hid = el('input', { type: 'checkbox', id: 'mc-mrep-hidden', dataset: { mrep: 'hidden' } });
  const body = el('div', { className: 'mc-mrep-lists', dataset: { mrep: 'lists' } });
  const x = el('button', { type: 'button', className: 'mc-cutl-x', 'aria-label': t('mrep.close'), dataset: { mrep: 'close' } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
  const copy = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { mrep: 'copy' } }, t('mrep.copy'));
  const save = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { mrep: 'csv' } }, t('mrep.csv'));
  const dlg = el('dialog', { className: 'mc-dialog mc-mrep', 'aria-labelledby': 'mc-mrep-h', dataset: { dialog: 'model-report' } },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-mrep-h' }, t('mrep.title')), x),
    el('div', { className: 'mc-dialog-text' },
      el('div', { className: 'mc-cutl-scope' }, scopeLine, all, ofSel),
      el('div', { className: 'mc-mrep-opts' },
        el('label', { for: 'mc-mrep-by' }, t('mrep.by')), by,
        el('label', { className: 'mc-cutl-check' }, hid, ' ', t('mrep.hidden'))),
      body),
    el('div', { className: 'mc-dialog-foot' }, copy, save));

  /** Select what a line counts: the things that share the most common place in the model (one group can be open at a time). */
  const pick = (r) => {
    const at = new Map();
    for (const f of r.refs) {
      const k = f.path.join('/');
      if (!at.has(k)) at.set(k, { path: f.path, items: [] });
      at.get(k).items.push({ t: f.t, id: f.id });
    }
    const best = [...at.values()].sort((a, b) => b.items.length - a.items.length)[0];
    if (!best) return;
    ctx.selectParts(best.path, best.items);
    print(t(at.size > 1 ? 'mrep.picked.some' : 'mrep.picked', { n: best.items.length, total: r.refs.length }));
  };
  const num = (n) => (n ? String(n) : '–');
  const table = (heads, rows, foot) => el('table', { className: 'mc-cutl-table mc-mrep-table', dataset: { mrep: 'table' } },
    el('thead', {}, el('tr', {}, ...heads.map((h) => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, ...rows), el('tfoot', {}, foot));
  const cells = (list) => list.map((c) => el('td', {}, String(c)));
  const lineRow = (r, list) => {
    const tr = el('tr', { className: r.refs.length ? 'is-pick' : '', dataset: { mrepLine: r.key } }, ...cells(list));
    if (r.refs.length) {
      tr.tabIndex = 0;
      tr.addEventListener('click', () => pick(r));
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(r); } });
    }
    return tr;
  };
  const volText = (r) => (r.solids ? vol(r.volume) : '–');

  function render() {
    const r = report, T = r.totals, out = [];
    const note = (s, key) => el('p', { className: 'mc-note', dataset: { mrepNote: key } }, s);
    const anything = r.rows.some((x) => x.area > 0 || x.groups || x.components || x.meshes || x.copies) || T.area > 0 || T.groups || T.components || T.meshes;
    if (!anything) out.push(note(t('mrep.none'), 'none'));
    else if (r.by === 'tag') {
      const meshes = T.meshes > 0;
      out.push(table([t('mrep.col.tag'), t('mrep.col.area'), t('mrep.col.volume'), t('mrep.col.groups'), t('mrep.col.components'), ...(meshes ? [t('mrep.col.meshes')] : []), t('mrep.col.open')],
        r.rows.map((x) => lineRow(x, [x.key === '' ? t('mrep.untagged') : x.name, area(x.area), volText(x), num(x.groups), num(x.components), ...(meshes ? [num(x.meshes)] : []), num(x.open)])),
        el('tr', { dataset: { mrepTotal: 'all' } }, ...cells([t('mrep.total'), area(T.area), T.solids ? vol(T.volume) : '–', num(T.groups), num(T.components), ...(meshes ? [num(T.meshes)] : []), num(T.open)]))));
    } else if (r.by === 'material') {
      out.push(table([t('mrep.col.material'), t('mrep.col.area'), t('mrep.col.volume'), t('mrep.col.solids'), t('mrep.col.open')],
        r.rows.map((x) => lineRow(x, [x.name, area(x.area), volText(x), num(x.solids), num(x.open)])),
        el('tr', { dataset: { mrepTotal: 'all' } }, ...cells([t('mrep.total'), area(T.area), T.solids ? vol(T.volume) : '–', num(T.solids), num(T.open)]))));
    } else {
      out.push(table([t('mrep.col.component'), t('mrep.col.copies'), t('mrep.col.area_one'), t('mrep.col.volume_one'), t('mrep.col.area_all'), t('mrep.col.volume_all'), t('mrep.col.open')],
        r.rows.map((x) => lineRow(x, [x.name || t('mrep.unnamed'), x.copies, area(x.areaOne), x.volumeOne ? vol(x.volumeOne) : '–', area(x.area), x.volume ? vol(x.volume) : '–', num(x.open)])),
        el('tr', { dataset: { mrepTotal: 'all' } }, ...cells([t('mrep.total') + ' (' + t('mrep.model') + ')', T.components, '', '', area(T.area), T.solids ? vol(T.volume) : '–', num(T.open)]))));
      out.push(note(t('mrep.note.component'), 'rule'));
    }
    if (anything && r.by === 'tag') out.push(note(t('mrep.note.tag'), 'rule'));
    if (anything && r.by === 'material') out.push(note(t('mrep.note.material'), 'rule'));
    if (T.open) out.push(note(t(T.open === 1 ? 'mrep.note.open.one' : 'mrep.note.open.many', { n: T.open }), 'open'));
    if (T.loose) out.push(note(t(T.loose === 1 ? 'mrep.note.loose.one' : 'mrep.note.loose.many', { n: T.loose }), 'loose'));
    if (r.cut) out.push(note(t('mrep.note.cut'), 'cut'));
    body.replaceChildren(...out);
    copy.disabled = save.disabled = !anything;
  }

  function refresh() {
    if (scope && !(scope.path.length === 0 || model.context(scope.path))) scope = null;
    by.value = choice.by; hid.checked = choice.hidden;
    report = buildReport(model, { by: choice.by, hidden: choice.hidden ? 'count' : 'skip', sel: scope ? scope.sel : null, path: scope ? scope.path : [], label: (c) => label(c) });
    scopeLine.textContent = t(scope ? 'mrep.scope.of_selection' : 'mrep.scope.of_all');
    all.setAttribute('aria-pressed', String(!scope));
    ofSel.setAttribute('aria-pressed', String(!!scope));
    render();
  }
  const rescope = (s) => { scope = s; refresh(); };

  const rows = (sep) => reportCsv(report, { tr: t, area, volume: vol, sep });
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(rows('\t')); print(t('mrep.copied')); }
    catch { print(t('mrep.copy_failed')); }
  });
  save.addEventListener('click', async () => {
    const name = base() + '-model-report-' + choice.by + '.csv';
    await download(new Blob(['﻿' + rows(',')], { type: 'text/csv;charset=utf-8' }), name, 'text/csv');
    print(t('mrep.saved_file', { name }));
  });
  function close() {
    if (!open) return;
    open = null;
    clearInterval(timer);
    dlg.close();
    dlg.remove();
    view.invalidate();
    focusView();
  }
  x.addEventListener('click', close);
  all.addEventListener('click', () => rescope(null));
  ofSel.addEventListener('click', () => { const s = fromSelection(); if (s) rescope(s); else print(t('mrep.nothing_selected')); });
  by.addEventListener('change', () => { choice.by = BY.includes(by.value) ? by.value : 'tag'; refresh(); });
  hid.addEventListener('change', () => { choice.hidden = hid.checked; refresh(); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  // what happens in the panel is not a click, a key or a wheel turn in the view
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'dblclick', 'contextmenu']) dlg.addEventListener(type, (e) => e.stopPropagation());

  ui.stage.append(dlg);
  dlg.show();
  // 0.15 FX.1103: the shell moves a dialog by its title bar (app-shell.js, remembered); the corner resizes it (CSS resize), and the size is kept for the visit
  if (place) { const s0 = ui.stage.getBoundingClientRect(); dlg.style.width = Math.min(place.width, s0.width) + 'px'; dlg.style.height = Math.min(place.height, s0.height) + 'px'; }
  new ResizeObserver(() => { if (dlg.isConnected && dlg.style.width) { const r = dlg.getBoundingClientRect(); place = { width: r.width, height: r.height }; } }).observe(dlg);
  open = { rescope: (s) => { rescope(s); x.focus(); } };
  refresh();
  // follow the model: edits, undo, other units, another file. The selection is not followed: the scope is what it was when asked.
  let uid = model.uid;
  const modelStamp = () => [model.uid, model.version, model.units].join('|');
  let lastModel = modelStamp();
  timer = setInterval(() => {
    if (!dlg.isConnected) { clearInterval(timer); open = null; return; }
    const now = modelStamp();
    if (now === lastModel) return;
    lastModel = now;
    if (model.uid !== uid) { uid = model.uid; scope = null; }
    refresh();
  }, 400);
  x.focus();
}
