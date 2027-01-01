/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cut-list-panel.js: Edit › Cut list… (0.14 MW.247): the groups and components as boards, with lumber names, board feet,
 * sticks and sheets to buy and totals. The reading and the figures are cut-list.js.
 *   openCutList(ctx)  a panel over the view (not modal: orbit and zoom keep working); it follows the model as it changes.
 *   ctx = {ui, model, host, view, print, t, docData, colorLabel, download, base, selectParts(path, ids), setTool,
 *          solidsLib, afterHistory, focusView}
 * The only thing stored is the panel's settings, in the model file (the `addons.cutlist` key older builds pass through).
 */
import { numberTyped, thousandsWords } from './typed-number.js';
import { el } from './ui-util.js';
import { pointed, says } from './decimal-comma.js';   // MW.1746
import { formatLength, parseLength } from './units.js';
import { readParts, groupParts, cutReport, cutCsv, isImperial, namesByDefault, volumeText, areaText, IN } from './cut-list.js';

let open = null;
const STOCK = { imp: "8', 10', 12', 14', 16'", met: '2.4 m, 3 m, 3.6 m, 4.2 m, 4.8 m' };
const SHEET = { imp: "4' x 8'", met: '1220 mm x 2440 mm' };
const SHEET_MAX = '20 mm';
const TEXT_LINES = 50;   // what 3D text takes

export function openCutList(ctx) {
  const { ui, model, host, view, print, t, docData, colorLabel, download, base, focusView } = ctx;
  const selected = () => host.sel.filter((s) => s.t === 'i').map((s) => s.id);
  const fromSelection = () => (selected().length ? { ids: selected(), path: host.path.slice() } : null);
  if (open) { open.rescope(fromSelection()); return; }

  const store = docData.forAddon('cutlist');
  let settings = {}, scope = fromSelection(), report = null, parts = null, timer = 0, seen = '';
  const readSettings = () => { const s = store.data('settings'); settings = s && typeof s === 'object' ? s : {}; };
  const str = (k, d) => (typeof settings[k] === 'string' ? settings[k].slice(0, 200) : d);
  const set = (k, v) => {
    if (v === null || v === undefined) delete settings[k]; else settings[k] = v;
    store.setData('settings', Object.keys(settings).length ? settings : null);
    refresh();
  };

  // ---- the settings ----
  const field = (key, label, attrs = {}) => {
    const input = el('input', { type: 'text', className: 'mc-input', id: 'mc-cutl-' + key, autocomplete: 'off', spellcheck: false, dataset: { cutl: key }, ...attrs });
    const lab = el('label', { for: 'mc-cutl-' + key }, label);
    return { input, lab };
  };
  const inside = field('inside', t('cutl.inside'), { type: 'number', min: 0, max: 8, step: 1 });
  const names = el('input', { type: 'checkbox', id: 'mc-cutl-names', dataset: { cutl: 'names' } });
  const sheetMax = field('sheetmax', t('cutl.sheetmax'), { 'data-comma': '' });   // MW.1746: data-comma reads 2,5
  const stock = field('stock', says(t('cutl.stock')));
  const sheet = field('sheet', t('cutl.sheetsize'));
  const waste = field('waste', t('cutl.waste'), { inputMode: 'decimal' });
  const price = field('price', '', { inputMode: 'decimal' });
  const priceSheet = field('pricesheet', t('cutl.price.sheet'), { inputMode: 'decimal' });
  const imp = () => isImperial(model.units);
  const keyFor = (k) => k + (imp() ? 'Imp' : 'Met');
  inside.input.addEventListener('change', () => { const n = Math.max(0, Math.min(8, Math.round(Number(inside.input.value) || 0))); set('inside', n || null); });
  names.addEventListener('change', () => set(keyFor('names'), names.checked === namesByDefault(model.units) ? null : names.checked));
  const text = (f, key, dflt, read = (s) => s) => f.input.addEventListener('change', () => { const v = read(f.input.value).trim(); set(key(), !v || v === dflt() ? null : v); });
  text(sheetMax, () => 'sheetMax', () => SHEET_MAX);
  text(stock, () => keyFor('stock'), () => STOCK[imp() ? 'imp' : 'met'], (s) => pointed(s));
  text(sheet, () => keyFor('sheet'), () => SHEET[imp() ? 'imp' : 'met'], (s) => pointed(s, /(\s*[x×]\s*|\s*;\s*|,\s+)/i));
  text(waste, () => 'waste', () => '0');
  text(price, () => (imp() ? 'priceBf' : 'priceM3'), () => '');
  text(priceSheet, () => 'priceSheet', () => '');

  /** What is typed, as figures; a field that cannot be read is marked and its start value used. */
  const options = () => {
    const u = model.units, side = imp() ? 'imp' : 'met', bad = [];
    const mark = (f, ok) => { f.input.setAttribute('aria-invalid', String(!ok)); if (!ok) bad.push(f.lab.textContent); };
    const len = (s) => { const v = parseLength(s.trim(), u); return v > 0 ? v : null; };
    const num = (f, s) => { if (!s.trim()) { mark(f, true); return null; } const v = numberTyped(pointed(s)); mark(f, v >= 0 && Number.isFinite(v)); return v >= 0 && Number.isFinite(v) ? v : null; };
    const max = len(str('sheetMax', SHEET_MAX));
    mark(sheetMax, max !== null);
    const list = (s) => s.split(/[;,]/).map((x) => x.trim()).filter(Boolean).slice(0, 30).map(len);
    let lengths = list(str(keyFor('stock'), STOCK[side]));
    mark(stock, lengths.length > 0 && lengths.every((v) => v !== null));
    if (!lengths.length || lengths.some((v) => v === null)) lengths = list(STOCK[side]);
    const two = (s) => s.split(/[x×]/i).map(len);
    let size = two(str(keyFor('sheet'), SHEET[side]));
    mark(sheet, size.length === 2 && size.every((v) => v !== null));
    if (size.length !== 2 || size.some((v) => v === null)) size = two(SHEET[side]);
    return {
      bad,
      figures: {
        imperial: imp(), names: typeof settings[keyFor('names')] === 'boolean' ? settings[keyFor('names')] : namesByDefault(u),
        sheetMax: max ?? 0.02, stock: lengths, sheet: size, waste: num(waste, str('waste', '0')) || 0,
        priceLumber: num(price, str(imp() ? 'priceBf' : 'priceM3', '')), priceSheet: num(priceSheet, str('priceSheet', '')),
      },
    };
  };
  const fill = () => {
    const side = imp() ? 'imp' : 'met';
    inside.input.value = String(settings.inside || 0);
    names.checked = typeof settings[keyFor('names')] === 'boolean' ? settings[keyFor('names')] : namesByDefault(model.units);
    sheetMax.input.value = str('sheetMax', SHEET_MAX);
    stock.input.value = str(keyFor('stock'), STOCK[side]);
    sheet.input.value = str(keyFor('sheet'), SHEET[side]);
    waste.input.value = str('waste', '0');
    price.lab.textContent = t(imp() ? 'cutl.price.bf' : 'cutl.price.m3');
    price.input.value = str(imp() ? 'priceBf' : 'priceM3', '');
    priceSheet.input.value = str('priceSheet', '');
  };

  // ---- the panel ----
  const length = (v) => formatLength(v, model.units);
  const matName = (c) => colorLabel(c);
  const scopeLine = el('p', { className: 'mc-note', role: 'status', 'aria-live': 'polite', dataset: { cutl: 'scope' } });
  const all = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { cutl: 'all' } }, t('cutl.scope.all'));
  const ofSel = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { cutl: 'selection' } }, t('cutl.scope.selection'));
  const body = el('div', { className: 'mc-cutl-lists', dataset: { cutl: 'lists' } });
  const x = el('button', { type: 'button', className: 'mc-cutl-x', 'aria-label': t('cutl.close'), dataset: { cutl: 'close' } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
  const copy = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { cutl: 'copy' } }, t('cutl.copy'));
  const save = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { cutl: 'csv' } }, t('cutl.csv'));
  const place = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { cutl: 'place' } }, t('cutl.place'));
  const pair = (f) => el('div', { className: 'mc-cutl-field' }, f.lab, f.input);
  const dlg = el('dialog', { className: 'mc-dialog mc-cutl', 'aria-labelledby': 'mc-cutl-h' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-cutl-h' }, t('cutl.title')), x),
    el('div', { className: 'mc-dialog-text' },
      el('div', { className: 'mc-cutl-scope' }, scopeLine, all, ofSel),
      body,
      el('h3', { className: 'mc-cutl-h' }, t('cutl.settings')),
      el('div', { className: 'mc-cutl-grid' }, pair(inside), el('label', { className: 'mc-cutl-check' }, names, ' ', t('cutl.names')), pair(sheetMax), pair(sheet), pair(stock), pair(waste), pair(price), pair(priceSheet)),
      el('p', { className: 'mc-note' }, t('cutl.saved')),
      el('p', { className: 'mc-note' }, t('cutl.limits'))),
    el('div', { className: 'mc-dialog-foot' }, copy, place, save));

  /** Select the parts of a line: those that share the most common place in the model (one group can be open at a time). */
  const pick = (line) => {
    const at = new Map();
    for (const p of line.parts) {
      const k = p.ref.path.join('/');
      if (!at.has(k)) at.set(k, { path: p.ref.path, ids: new Set() });
      at.get(k).ids.add(p.ref.id);
    }
    const best = [...at.values()].sort((a, b) => b.ids.size - a.ids.size)[0];
    if (!best) return;
    ctx.selectParts(best.path, [...best.ids]);
    print(t(at.size > 1 ? 'cutl.picked.some' : 'cutl.picked', { n: best.ids.size, total: line.count }));
    seen = stamp();
  };
  const table = (heads, rows) => el('table', { className: 'mc-cutl-table' },
    el('thead', {}, el('tr', {}, ...heads.map((h) => el('th', { scope: 'col' }, h)))),
    el('tbody', {}, ...rows));
  const lineRow = (line, cells) => {
    const tr = el('tr', { tabindex: 0, className: 'is-pick', dataset: { cutlLine: '' } }, ...cells.map((c) => el('td', {}, ...[].concat(c))));
    tr.addEventListener('click', () => pick(line));
    tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(line); } });
    return tr;
  };
  const sub = (line) => {
    const bits = [line.name, line.material ? matName(line.material) : ''].filter(Boolean);
    return bits.length ? el('span', { className: 'mc-cutl-sub' }, bits.join(' · ')) : '';
  };
  const section = (s) => (s.lumber ? s.lumber.name : length(s.t) + ' × ' + length(s.w));
  const money = (v) => (v === null ? '–' : v.toFixed(2));

  function render(bad) {
    const r = report, impv = r.imperial, vol = t(impv ? 'cutl.col.bf' : 'cutl.col.m3'), area = t(impv ? 'cutl.col.sqft' : 'cutl.col.m2');
    const out = [];
    const head = (k) => el('h3', { className: 'mc-cutl-h' }, t(k));
    const note = (s, key) => el('p', { className: 'mc-note', dataset: key ? { cutlNote: key } : {} }, s);
    if (bad.length) out.push(el('p', { className: 'mc-note', role: 'alert' }, [t('cutl.bad', { what: bad.join(', ') }), thousandsWords(...[waste, price, priceSheet].map((f) => f.input.value))].filter(Boolean).join(' ')));
    if (!r.boards.length && !r.sheets.length) out.push(note(t('cutl.none'), 'none'));
    if (r.boards.length) {
      out.push(head('cutl.boards'), el('div', { dataset: { cutl: 'boards' } }, table([t('cutl.col.size'), t('cutl.col.count'), t('cutl.col.l'), vol], r.boards.map((b) => lineRow(b, [[section({ lumber: b.lumber, t: b.size[0], w: b.size[1] }), sub(b)], String(b.count), length(b.size[2]), volumeText(b.qty, impv)])))),
        note(t(!impv ? 'cutl.note.m3' : r.boards.some((b) => b.basis === 'nominal') ? 'cutl.note.nominal' : 'cutl.note.measured'), 'basis'));
    }
    if (r.sheets.length) {
      out.push(head('cutl.sheets'), el('div', { dataset: { cutl: 'sheets' } }, table([t('cutl.col.size'), t('cutl.col.count'), area], r.sheets.map((p) => lineRow(p, [[p.size.map(length).join(' × '), sub(p)], String(p.count), areaText(p.area, impv)])))));
    }
    if (r.sticks.length || r.over.length || r.buy.length) {
      const items = [
        ...r.sticks.map((s) => t('cutl.buy.stick', { n: s.count, size: section(s), len: length(s.stock) }) + (s.material ? ' · ' + matName(s.material) : '')),
        ...r.over.map((s) => section(s) + ': ' + t('cutl.over', { len: length(s.length) })),
        ...r.buy.map((b) => t('cutl.buy.sheet', { n: b.count, t: length(b.t) }) + (b.material ? ' · ' + matName(b.material) : '') + (b.tooBig ? ' · ' + t('cutl.toobig', { n: b.tooBig }) : '')),
      ];
      out.push(head('cutl.buy'), el('ul', { className: 'mc-cutl-buy', dataset: { cutl: 'buy' } }, ...items.map((s) => el('li', {}, s))));
    }
    if (r.totals.pieces) {
      const row = (name, m, key) => el('tr', { dataset: { cutlTotal: key } }, ...[name, String(m.pieces), volumeText(m.volume, impv), volumeText(m.volumeWaste, impv), areaText(m.area, impv), money(m.cost)].map((c) => el('td', {}, c)));
      out.push(head('cutl.totals'), table([t('cutl.col.material'), t('cutl.col.count'), vol, t('cutl.col.waste', { n: r.waste }), area, t('cutl.col.cost')],
        [...(r.materials.length > 1 || r.materials[0].material ? r.materials.map((m) => row(matName(m.material), m, 'material')) : []), row(t('cutl.total'), r.totals, 'all')]));
      if (r.totals.cost !== null && r.totals.unpriced) out.push(note(t('cutl.unpriced'), 'unpriced'));
    }
    if (parts.loose) out.push(note(t('cutl.loose', { n: parts.loose }), 'loose'));
    if (parts.flat + parts.empty) out.push(note(t('cutl.left_out', { n: parts.flat + parts.empty }), 'left'));
    if (parts.cut) out.push(note(t('cutl.too_many'), 'cut'));
    body.replaceChildren(...out);
    copy.disabled = save.disabled = place.disabled = !r.totals.pieces;
  }

  const stamp = () => [model.uid, model.version, model.units].join('|');
  function refresh() {
    seen = stamp();
    fill();
    const o = options();
    if (scope && !model.context(scope.path)) scope = null;
    parts = readParts(model, { ids: scope ? scope.ids : null, path: scope ? scope.path : [], inside: settings.inside || 0, autoNames: [t('m3d.mesh.name')] });
    report = cutReport(groupParts(parts.parts), o.figures);
    scopeLine.textContent = t(scope ? 'cutl.scope.of_selection' : 'cutl.scope.of_all', { n: report.totals.pieces });
    all.setAttribute('aria-pressed', String(!scope));
    ofSel.setAttribute('aria-pressed', String(!!scope));
    render(o.bad);
  }
  const rescope = (s) => { scope = s; refresh(); };

  // ---- out of the panel ----
  const rows = (sep) => cutCsv(report, { length, tr: t, matName, sep });
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(rows('\t')); print(t('cutl.copied')); }
    catch { print(t('cutl.copy_failed')); }
  });
  save.addEventListener('click', async () => {
    const name = base() + '-cut-list.csv';
    await download(new Blob([rows(',')], { type: 'text/csv;charset=utf-8' }), name, 'text/csv');
    print(t('cutl.saved_file', { name }));
  });
  /** The list as a few short lines (the 3D text letters are plain: x for ×, m3 for m³). */
  const textLines = () => {
    const r = report, unit = t(r.imperial ? 'cutl.unit.bf' : 'cutl.unit.m3'), sq = t(r.imperial ? 'cutl.unit.sqft' : 'cutl.unit.m2');
    const plain = (s) => String(s).replace(/×/g, 'x').replace(/µ/g, 'u').replace(/³/g, '3').replace(/²/g, '2');
    const lines = [
      ...r.boards.map((b) => `${b.count} x ${section({ lumber: b.lumber, t: b.size[0], w: b.size[1] })}  ${length(b.size[2])}  ${volumeText(b.qty, r.imperial)} ${unit}`),
      ...r.sheets.map((p) => `${p.count} x ${p.size.map(length).join(' x ')}  ${areaText(p.area, r.imperial)} ${sq}`),
    ];
    const totals = [];
    if (r.boards.length) totals.push(volumeText(r.totals.volume, r.imperial) + ' ' + unit);
    if (r.sheets.length) totals.push(areaText(r.totals.area, r.imperial) + ' ' + sq);
    if (r.totals.cost !== null) totals.push(t('cutl.col.cost') + ' ' + money(r.totals.cost));
    const room = TEXT_LINES - 2;
    const shown = lines.length > room ? [...lines.slice(0, room - 1), t('cutl.more', { n: lines.length - room + 1 })] : lines;
    return [t('cutl.title'), ...shown, t('cutl.total') + ': ' + totals.join(', ')].map(plain).join('\n');
  };
  place.addEventListener('click', async () => {
    const words = textLines(), height = imp() ? 1.5 * IN : 0.04;
    let M, T3;
    try { print(t('app.text3d.loading')); [T3, M] = await Promise.all([import('./text3d.js'), ctx.solidsLib().then((L) => L.manifold())]); }
    catch { print(t('app.solid.noload')); return; }
    let defId;
    try { defId = model.change(t('cutl.undo.place'), (m) => T3.textDef(M, m, words, { height, depth: 0, name: t('cutl.title') }).id, []); }
    catch (err) { print(err.message); return; }
    close();
    ctx.afterHistory();
    ctx.setTool('place', { defId, align: true, hint: () => t('cutl.where') });
    print(t('cutl.where'));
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
  ofSel.addEventListener('click', () => { const s = fromSelection(); if (s) rescope(s); else print(t('cutl.nothing_selected')); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  // what happens in the panel is not a click, a key or a wheel turn in the view
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'dblclick', 'contextmenu']) dlg.addEventListener(type, (e) => e.stopPropagation());

  readSettings();
  ui.stage.append(dlg);
  dlg.show();
  open = { rescope: (s) => { rescope(s); x.focus(); } };
  refresh();
  // follow the model: edits, undo, other units, another file
  let uid = model.uid;
  timer = setInterval(() => {
    if (!dlg.isConnected) { clearInterval(timer); open = null; return; }
    if (stamp() === seen) return;
    if (model.uid !== uid) { uid = model.uid; scope = null; }
    readSettings();
    refresh();
  }, 400);
  x.focus();
}
