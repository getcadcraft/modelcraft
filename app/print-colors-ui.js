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
 */
import { mergeColors, filamentSlots, FILAMENT_MAX } from './print3d.js';
import { cleanFilaments } from './filament-keep.js';

const KEY = 'mc.print3mf.colors';
const HEX = /^#[0-9a-f]{6}$/i;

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
  const save = () => { try { localStorage.setItem(storeKey, JSON.stringify({ mode: st.oneColor ? 'one' : 'keep', merge: st.mergeTo < list.length ? st.mergeTo : 0, ...(Object.keys(st.filaments).length ? { filaments: st.filaments } : {}) })); } catch { /* private mode: not remembered */ } };
  const rows = el('ul', { className: 'mc-print-colors', style: 'list-style:none;padding-left:0', dataset: { printColors: '' } });
  const sel = el('select', { dataset: { printMerge: '' }, 'aria-label': t('app.print3d.colors.merge') });
  for (let n = list.length; n >= Math.min(2, list.length); n--) sel.append(el('option', { value: String(n) }, String(n)));
  sel.value = String(st.mergeTo);
  const shown = () => {
    const map = st.mergeTo < list.length ? mergeColors(list, st.mergeTo) : null, out = new Map();
    for (const c of list) { const k = map ? map.get(c.color) : c.color; out.set(k, (out.get(k) || 0) + c.n); }
    return [...out].map(([color, n]) => ({ color, n })).sort((a, b) => b.n - a.n);
  };
  // 0.15 MW.746: the number each color will have, typed or the lowest free one (shown greyed in its box once any number is typed)
  const boxes = new Map(), count_ = el('p', { className: 'mc-note', dataset: { printColorCount: '' } });
  const numbers = () => {
    const now = shown(), any = now.some((c) => st.filaments[c.color]), { at } = filamentSlots(now, st.filaments);
    for (const [color, box] of boxes) box.placeholder = any ? String(at.get(color) + 1) : '';
  };
  const filament = (c) => {
    const box = el('input', { type: 'number', min: '1', max: String(FILAMENT_MAX), step: '1', value: st.filaments[c.color] ? String(st.filaments[c.color]) : '', style: 'width:4.5em', 'aria-label': t('app.print3d.colors.filament_for', { color: c.color }), dataset: { colorFilament: c.color },
      oninput: (e) => {
        const n = Number(e.target.value);
        if (Number.isInteger(n) && n >= 1 && n <= FILAMENT_MAX) st.filaments[c.color] = n; else delete st.filaments[c.color];
        touched = true; save(); numbers();
      },
      onchange: (e) => { e.target.value = st.filaments[c.color] ? String(st.filaments[c.color]) : ''; } });   // out of range: the box says what is kept
    boxes.set(c.color, box);
    return el('label', {}, t('app.print3d.colors.filament'), ' ', box);
  };
  const draw = () => {
    boxes.clear();
    count_.textContent = st.oneColor ? '' : t('app.print3d.colors.count', { n: shown().length });
    rows.replaceChildren(...(st.oneColor ? [] : shown().map((c) => el('li', { className: 'mc-print-color', dataset: { color: c.color } },
      el('span', { className: 'mc-print-swatch', style: 'display:inline-block;width:1em;height:1em;border:1px solid currentColor;background:' + c.color, 'aria-hidden': 'true' }), ' ',
      el('input', { type: 'text', value: st.names[c.color] || '', placeholder: c.color, maxLength: 60, 'aria-label': t('app.print3d.colors.name', { color: c.color }), dataset: { colorName: c.color }, oninput: (e) => { st.names[c.color] = e.target.value.trim(); } }), ' ',
      el('span', {}, t(count, { n: c.n })), ' ', filament(c)))));
    numbers();
    sel.disabled = st.oneColor;
  };
  sel.onchange = () => { st.mergeTo = Number(sel.value); save(); draw(); };
  const radio = (v, label) => el('label', {}, el('input', { type: 'radio', name: 'mc-print-colors', value: v, checked: (v === 'one') === st.oneColor, dataset: { printColorMode: v }, onchange: () => { st.oneColor = v === 'one'; save(); draw(); } }), ' ', label);
  const node = el('div', { className: 'mc-print-colorbox', dataset: { printColorBox: '' } },
    el('h3', { className: 'mc-prep-h' }, t('app.print3d.colors.h')),
    el('p', {}, radio('keep', t('app.print3d.colors.keep')), ' ', radio('one', t('app.print3d.colors.one'))),
    el('p', { className: 'mc-note' }, t('app.print3d.colors.note')),
    el('p', {}, el('label', {}, t('app.print3d.colors.merge'), ' ', sel)),
    count_,
    rows,
    el('p', { className: 'mc-note' }, t('app.print3d.colors.filament_note')),
    design ? el('p', { className: 'mc-note', dataset: { printColorKept: '' } }, t('app.print3d.colors.kept_note')) : null);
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
      const names = {};
      for (const [k, v] of Object.entries(st.names)) if (v) names[k] = v;
      const filaments = {};
      for (const c of shown()) if (st.filaments[c.color]) filaments[c.color] = st.filaments[c.color];
      return { oneColor: st.oneColor, mergeTo: st.mergeTo < list.length ? st.mergeTo : 0, colorNames: names, filaments };
    },
  };
}
