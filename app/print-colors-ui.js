/* SPDX-License-Identifier: Apache-2.0 */
/**
 * print-colors-ui.js — the "Colors" choice of the 3MF download in Check for 3D printing (0.14 MW.319).
 *   colorsSection({ el, t, mesh, design }) → { node, read(), keep(exporting) } or null when the mesh has no color
 *   design { get() → the file's filaments, set(map) }  0.15 MW.796: the numbers kept with the design. Numbers in the file win; a
 *          color the file does not name takes the number remembered in this browser when the file does not use it.
 *   keep(exporting)  call once when the window closed: writes to the design if a number box was changed, or on export
 *   read() → { oneColor, mergeTo, colorNames, filaments } for print3d.js threeMF; the choice (and, 0.15 MW.746, the filament
 *   number given to each color) is remembered in this browser.
 *   PartCraft shows the same section for objects instead of triangles: it passes `list` [{ color '#rrggbb', n }] instead of a
 *   mesh, the key of its count line and its own storage key. PartCraft holds a copy (tools/modelcraft-test/print3d-sync.mjs).
 *   0.16 MW.1446: "My spools" (print-spools.js): the person's own spool list, kept in this browser for both apps (never in the design),
 *   the nearest spool beside each color, snapping close colors to it and a grid of spool colors. read() then also gives colorMap.
 */
import { mergeColors, filamentSlots, FILAMENT_MAX } from './print3d.js';
import { cleanFilaments } from './filament-keep.js';
import { cleanSpools, spoolsCsv, readSpoolsCsv, nearest, snapColors, SPOOL_MAX } from './print-spools.js';

const KEY = 'mc.print3mf.colors';
const HEX = /^#[0-9a-f]{6}$/i;
const SPOOLS_KEY = 'cc.print.spools';   // one list for every app of this site
const BTN = 'pc-btn btn-line btn-xs-cc';
const loadSpools = () => { try { return cleanSpools(JSON.parse(localStorage.getItem(SPOOLS_KEY) || '[]')); } catch { return []; } };
const storeSpools = (list) => { try { localStorage.setItem(SPOOLS_KEY, JSON.stringify(list)); } catch { /* private mode or full: kept for this window only */ } };

export function colorsSection({ el, t, mesh, list: given = null, count = 'app.print3d.colors.tris', storeKey = KEY, design = null }) {
  let list = given;
  if (!list) {
    const cols = Array.isArray(mesh.colors) && mesh.colors.some(Boolean) ? mesh.colors : null;
    if (!cols) return null;
    const counts = new Map();
    for (const c of cols) { const k = HEX.test(c || '') ? c.toLowerCase() : '#c8c8c8'; counts.set(k, (counts.get(k) || 0) + 1); }
    list = [...counts].map(([color, n]) => ({ color, n }));
  }
  if (!list.length) return null;
  list = [...list].sort((a, b) => b.n - a.n);
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(storeKey) || '{}') || {}; } catch { kept = {}; }
  const st = { oneColor: kept.mode === 'one', mergeTo: kept.merge >= 2 ? Math.min(16, kept.merge | 0) : list.length, names: {}, filaments: {} };
  if (st.mergeTo > list.length) st.mergeTo = list.length;
  for (const [k, v] of Object.entries(kept.filaments || {})) if (HEX.test(k) && Number.isInteger(v) && v >= 1 && v <= FILAMENT_MAX) st.filaments[k] = v;
  const own = design ? cleanFilaments(design.get()) : {};
  const taken = new Set(Object.values(own));
  for (const [k, v] of Object.entries(st.filaments)) if (taken.has(v) && !own[k]) delete st.filaments[k];
  Object.assign(st.filaments, own);
  let touched = false;
  let spools = loadSpools(), focused = null;   // focused: the colors of the color row that last had the focus
  st.snap = kept.snap === true;
  st.picks = {};   // { color: spool id } given by hand in the grid
  for (const [k, v] of Object.entries(kept.picks || {})) if (HEX.test(k) && typeof v === 'string') st.picks[k] = v;
  const save = () => { try { localStorage.setItem(storeKey, JSON.stringify({ mode: st.oneColor ? 'one' : 'keep', merge: st.mergeTo < list.length ? st.mergeTo : 0, ...(Object.keys(st.filaments).length ? { filaments: st.filaments } : {}), ...(st.snap ? { snap: true } : {}), ...(Object.keys(st.picks).length ? { picks: st.picks } : {}) })); } catch { /* private mode: not remembered */ } };
  const rows = el('ul', { className: 'mc-print-colors', style: 'list-style:none;padding-left:0', dataset: { printColors: '' } });
  const sel = el('select', { dataset: { printMerge: '' }, 'aria-label': t('app.print3d.colors.merge') });
  for (let n = list.length; n >= Math.min(2, list.length); n--) sel.append(el('option', { value: String(n) }, String(n)));
  sel.value = String(st.mergeTo);
  const shown = () => {
    const map = st.mergeTo < list.length ? mergeColors(list, st.mergeTo) : null, out = new Map();
    for (const c of list) { const k = map ? map.get(c.color) : c.color; out.set(k, (out.get(k) || 0) + c.n); }
    return [...out].map(([color, n]) => ({ color, n })).sort((a, b) => b.n - a.n);
  };
  // MW.1446: the colors the file will hold, after the snap. Each says which colors of the file it stands for (`from`); names and filament
  // numbers stay keyed by those, so undoing the snap (or the next open) finds them again.
  const plan = () => (spools.length && (st.snap || Object.keys(st.picks).length) ? snapColors(shown(), spools, { picks: st.picks, all: st.snap }) : null);
  const final = (p = plan()) => {
    const out = new Map();
    for (const c of shown()) {
      const color = p?.map[c.color] || c.color, row = out.get(color) || { color, n: 0, from: [] };
      row.n += c.n; row.from.push(c.color); out.set(color, row);
    }
    return [...out.values()].sort((a, b) => b.n - a.n);
  };
  const numberOf = (c) => Math.min(...c.from.map((k) => st.filaments[k] || Infinity));   // two numbered colors that join: the lower
  const typedName = (c) => c.from.map((k) => st.names[k]).find(Boolean) || '';
  // 0.15 MW.746: the number each color will have, typed or the lowest free one (shown greyed in its box once any number is typed)
  const boxes = new Map(), count_ = el('p', { className: 'mc-note', dataset: { printColorCount: '' } });
  const numbers = () => {
    const now = final(), own = numbersOf(now), any = Object.keys(own).length > 0, { at } = filamentSlots(now, own);
    for (const [color, box] of boxes) box.placeholder = any ? String(at.get(color) + 1) : '';
  };
  const numbersOf = (rows_) => Object.fromEntries(rows_.filter((c) => numberOf(c) !== Infinity).map((c) => [c.color, numberOf(c)]));
  const filament = (c) => {
    const kept_ = () => (numberOf(c) !== Infinity ? String(numberOf(c)) : '');
    const box = el('input', { type: 'number', min: '1', max: String(FILAMENT_MAX), step: '1', value: kept_(), style: 'width:4.5em', 'aria-label': t('app.print3d.colors.filament_for', { color: c.color }), dataset: { colorFilament: c.color },
      oninput: (e) => {
        const n = Number(e.target.value);
        for (const k of c.from) if (Number.isInteger(n) && n >= 1 && n <= FILAMENT_MAX) st.filaments[k] = n; else delete st.filaments[k];
        touched = true; save(); numbers();
      },
      onchange: (e) => { e.target.value = kept_(); } });   // out of range: the box says what is kept
    boxes.set(c.color, box);
    return el('label', {}, t('app.print3d.colors.filament'), ' ', box);
  };
  const swatch = (color) => el('span', { className: 'mc-print-swatch', style: 'display:inline-block;width:1em;height:1em;border:1px solid currentColor;vertical-align:middle;background:' + color, 'aria-hidden': 'true' });
  // MW.1446: the nearest spool beside one color
  const match = (color) => {
    const near = nearest(color, spools);
    if (!near) return null;
    return el('span', { className: 'mc-print-near', style: 'display:block', dataset: { spoolNear: near.word } },
      swatch(color), swatch(near.spool.color), ' ', near.spool.name, ' · ', t('app.print3d.spools.word.' + near.word));
  };
  const colorRow = (c, p) => {
    const typed = typedName(c);
    const row = el('li', { className: 'mc-print-color', dataset: { color: c.color }, ...(spools.length ? { tabindex: '-1' } : {}) },
      swatch(c.color), ' ',
      el('input', { type: 'text', value: typed || p?.names[c.color] || '', placeholder: c.color, maxLength: 60, 'aria-label': t('app.print3d.colors.name', { color: c.color }), dataset: { colorName: c.color }, oninput: (e) => { st.names[c.from[0]] = e.target.value.trim(); } }), ' ',
      el('span', {}, t(count, { n: c.n })), ' ', filament(c), match(c.color));
    row.spoolFrom = c.from;
    if (spools.length) row.addEventListener('focusin', () => { focused = c.from; mark(); });
    return row;
  };
  const mark = () => { for (const li of rows.children) { const on = !!focused && li.spoolFrom.some((k) => focused.includes(k)); li.style.outline = on ? '1px dashed currentColor' : ''; } };
  const draw = () => {
    boxes.clear();
    const p = plan(), now = final(p);
    count_.textContent = st.oneColor ? '' : t('app.print3d.colors.count', { n: now.length });
    rows.replaceChildren(...(st.oneColor ? [] : now.map((c) => colorRow(c, p))));
    numbers();
    mark();
    sel.disabled = st.oneColor;
    drawSnap(p, now);
  };

  // ---- MW.1446: the snap and the grid (under the color list), and the fold "My spools" ----
  const snapBox = el('div', { dataset: { spoolSnapBox: '' } });
  const said = el('p', { className: 'mc-note', role: 'status', dataset: { spoolSaid: '' } });
  const tip = (node, box) => { window.bootstrap?.Tooltip?.getOrCreateInstance(node, { container: box }); return node; };
  const changed = () => { save(); said.textContent = ''; draw(); };
  function drawSnap(p, now) {
    if (st.oneColor || !spools.length) { snapBox.replaceChildren(); return; }
    const todo = Object.keys(snapColors(shown().filter((c) => !st.picks[c.color]), spools).map).length;
    const undo = st.snap || Object.keys(st.picks).length > 0;
    const grid = el('div', { style: 'display:flex;flex-wrap:wrap;gap:.25rem', role: 'group', 'aria-label': t('app.print3d.spools.grid'), dataset: { spoolGrid: '' } });
    for (const s of spools) grid.append(el('button', { type: 'button', title: s.name, 'aria-label': s.name, style: 'width:1.6rem;height:1.6rem;padding:0;border:1px solid currentColor;border-radius:.2rem;cursor:pointer;background:' + s.color, dataset: { spoolPick: s.id },
      onclick: (e) => {
        window.bootstrap?.Tooltip?.getInstance(e.currentTarget)?.hide();
        const from = focused && shown().filter((c) => focused.includes(c.color)).map((c) => c.color);
        if (!from?.length) { said.textContent = t('app.print3d.spools.pick_first'); return; }
        for (const k of from) st.picks[k] = s.id;
        changed();
        [...rows.children].find((li) => li.dataset.color === s.color)?.focus();
      } }));
    const left = st.snap && p ? p.left : [];
    snapBox.replaceChildren(...[
      el('p', {},
        st.snap ? null : el('button', { type: 'button', className: BTN, disabled: !todo, dataset: { spoolSnap: String(todo) }, onclick: () => { st.snap = true; changed(); } }, t('app.print3d.spools.snap', { n: todo })),
        ' ', undo ? el('button', { type: 'button', className: BTN, dataset: { spoolUndo: '' }, onclick: () => { st.snap = false; st.picks = {}; changed(); } }, t('app.print3d.spools.undo')) : null),
      left.length ? el('p', { className: 'mc-note', dataset: { spoolLeft: left.join(' ') } }, t('app.print3d.spools.left', { colors: left.join(', ') })) : null,
      ...(p ? now.filter((c) => c.from.length > 1).map((c) => el('p', { className: 'mc-note', dataset: { spoolJoined: c.color } }, t('app.print3d.spools.joined', { colors: c.from.join(', '), name: typedName(c) || p.names[c.color] || c.color }))) : []),
      el('p', { className: 'mc-note' }, t('app.print3d.spools.grid_note')),
      grid,
    ].filter(Boolean));
    for (const b of grid.children) tip(b, grid);
  }

  let open = false;
  const listBox = el('div', { dataset: { spoolList: '' } });
  const caret = el('span', { 'aria-hidden': 'true', style: 'margin-inline-start:auto' });
  const headText = el('span', {});
  const body = el('div', { dataset: { spoolBody: '' } });
  const head = el('button', { type: 'button', 'aria-expanded': 'false', className: BTN, style: 'display:flex;width:100%;text-align:start;gap:.5rem', dataset: { spoolFold: '' }, onclick: () => { open = !open; drawFold(); } }, headText, caret);
  const drawFold = () => {
    headText.textContent = t('app.print3d.spools.h', { n: spools.length });
    caret.textContent = open ? '▾' : '▴';
    head.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
  };
  const put = (next) => { spools = cleanSpools(next); storeSpools(spools); said.textContent = ''; draw(); drawFold(); };
  const FIELDS = [['name', 80, '12em'], ['maker', 40, '8em'], ['material', 40, '6em']];
  const spoolInput = (key, max, width, value, extra = {}) => el('input', { type: 'text', maxLength: max, value, style: 'width:' + width, placeholder: t('app.print3d.spools.' + key), 'aria-label': t('app.print3d.spools.' + key), dataset: { spoolField: key }, ...extra });
  const colorInput = (value, extra = {}) => el('input', { type: 'color', value, 'aria-label': t('app.print3d.spools.color'), dataset: { spoolField: 'color' }, ...extra });
  const spoolLine = (s) => {
    const set = (key) => (e) => { put(spools.map((x) => (x.id === s.id ? { ...x, [key]: e.target.value } : x))); };
    return el('li', { dataset: { spool: s.id }, style: 'display:flex;flex-wrap:wrap;gap:.25rem;margin-bottom:.25rem' },
      colorInput(s.color, { onchange: set('color') }),
      ...FIELDS.map(([key, max, width]) => spoolInput(key, max, width, s[key], { onchange: set(key) })),
      el('button', { type: 'button', className: BTN, 'aria-label': t('app.print3d.spools.delete', { name: s.name }), title: t('app.print3d.spools.delete', { name: s.name }), dataset: { spoolDelete: '' }, onclick: () => { put(spools.filter((x) => x.id !== s.id)); drawList(); } }, '×'));
  };
  const drawList = () => { listBox.replaceChildren(spools.length ? el('ul', { style: 'list-style:none;padding-left:0;max-height:14rem;overflow:auto' }, ...spools.map(spoolLine)) : el('p', { className: 'mc-note' }, t('app.print3d.spools.empty'))); };
  const addColor = colorInput('#808080'), addFields = FIELDS.map(([key, max, width]) => spoolInput(key, max, width, '', { onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } } }));
  function add() {
    if (spools.length >= SPOOL_MAX) { said.textContent = t('app.print3d.spools.full', { n: SPOOL_MAX }); return; }
    const [name, maker, material] = addFields.map((f) => f.value);
    put([...spools, { name, maker, material, color: addColor.value }]);
    drawList();
    for (const f of addFields) f.value = '';
  }
  const headWords = () => ['name', 'color', 'maker', 'material'].map((k) => t('app.print3d.spools.' + k));
  const file = el('input', { type: 'file', accept: '.csv,.txt,text/csv', hidden: true, dataset: { spoolFile: '' }, onchange: async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    let read = [];
    try { if (f.size <= 1 << 20) read = readSpoolsCsv(await f.text(), headWords()); } catch { read = []; }
    const key = (s) => JSON.stringify([s.name, s.color, s.maker, s.material]), have = new Set(spools.map(key));
    const fresh = read.filter((s) => !have.has(key(s))).map((s) => ({ ...s, id: '' })).slice(0, SPOOL_MAX - spools.length);
    put([...spools, ...fresh]);
    drawList();
    said.textContent = read.length ? t('app.print3d.spools.read_done', { n: fresh.length }) : t('app.print3d.spools.read_none');
  } });
  const saveCsv = () => {
    const url = URL.createObjectURL(new Blob([spoolsCsv(spools, headWords())], { type: 'text/csv;charset=utf-8' }));
    const a = el('a', { href: url, download: 'my-spools.csv' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  body.append(el('p', { className: 'mc-note' }, t('app.print3d.spools.note')), listBox,
    el('p', { dataset: { spoolAdd: '' }, style: 'display:flex;flex-wrap:wrap;gap:.25rem' }, addColor, ...addFields,
      el('button', { type: 'button', className: BTN, dataset: { spoolAddGo: '' }, onclick: add }, t('app.print3d.spools.add'))),
    el('p', { style: 'display:flex;flex-wrap:wrap;gap:.25rem' },
      el('button', { type: 'button', className: BTN, dataset: { spoolRead: '' }, onclick: () => file.click() }, t('app.print3d.spools.read')),
      el('button', { type: 'button', className: BTN, dataset: { spoolSave: '' }, onclick: saveCsv }, t('app.print3d.spools.save'))),
    file);
  sel.onchange = () => { st.mergeTo = Number(sel.value); save(); draw(); };
  const radio = (v, label) => el('label', {}, el('input', { type: 'radio', name: 'mc-print-colors', value: v, checked: (v === 'one') === st.oneColor, dataset: { printColorMode: v }, onchange: () => { st.oneColor = v === 'one'; save(); draw(); } }), ' ', label);
  const node = el('div', { className: 'mc-print-colorbox', dataset: { printColorBox: '' } },
    el('h3', { className: 'mc-prep-h' }, t('app.print3d.colors.h')),
    el('p', {}, radio('keep', t('app.print3d.colors.keep')), ' ', radio('one', t('app.print3d.colors.one'))),
    el('p', { className: 'mc-note' }, t('app.print3d.colors.note')),
    el('p', {}, el('label', {}, t('app.print3d.colors.merge'), ' ', sel)),
    count_,
    rows,
    snapBox,
    said,
    el('div', { dataset: { spoolFoldBox: '' } }, head, body),
    el('p', { className: 'mc-note' }, t('app.print3d.colors.filament_note')),
    design ? el('p', { className: 'mc-note', dataset: { printColorKept: '' } }, t('app.print3d.colors.kept_note')) : null);
  drawList();
  drawFold();
  draw();
  return {
    node,
    keep(exporting = false) {
      if (!design || !(touched || (exporting && !st.oneColor))) return;
      const was = cleanFilaments(design.get()), next = { ...was };
      for (const c of list) { const k = c.color.toLowerCase(); if (st.filaments[c.color]) next[k] = st.filaments[c.color]; else delete next[k]; }
      const clean = cleanFilaments(next);
      if (JSON.stringify(clean) !== JSON.stringify(was)) design.set(clean);
    },
    read() {
      const p = plan(), now = final(p), names = {};
      if (!p) { for (const [k, v] of Object.entries(st.names)) if (v) names[k] = v; }
      else for (const c of now) { const name = typedName(c) || p.names[c.color]; if (name) names[c.color] = name; }
      const map = p && Object.keys(p.map).length ? { colorMap: p.map } : {};
      return { oneColor: st.oneColor, mergeTo: st.mergeTo < list.length ? st.mergeTo : 0, colorNames: names, filaments: numbersOf(now), ...map };
    },
  };
}
