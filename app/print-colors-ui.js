/* SPDX-License-Identifier: Apache-2.0 */
/**
 * print-colors-ui.js — the "Colors" choice of the 3MF download in Check for 3D printing (0.14 MW.319).
 *   colorsSection({ el, t, mesh }) → { node, read() } or null when the mesh has no color
 *   read() → { oneColor, mergeTo, colorNames } for print3d.js threeMF; the choice is remembered in this browser.
 */
import { mergeColors } from './print3d.js';

const KEY = 'mc.print3mf.colors';
const HEX = /^#[0-9a-f]{6}$/i;

export function colorsSection({ el, t, mesh }) {
  const cols = Array.isArray(mesh.colors) && mesh.colors.some(Boolean) ? mesh.colors : null;
  if (!cols) return null;
  const counts = new Map();
  for (const c of cols) { const k = HEX.test(c || '') ? c.toLowerCase() : '#c8c8c8'; counts.set(k, (counts.get(k) || 0) + 1); }
  const list = [...counts].map(([color, n]) => ({ color, n })).sort((a, b) => b.n - a.n);
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { kept = {}; }
  const st = { oneColor: kept.mode === 'one', mergeTo: kept.merge >= 2 ? Math.min(16, kept.merge | 0) : list.length, names: {} };
  if (st.mergeTo > list.length) st.mergeTo = list.length;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ mode: st.oneColor ? 'one' : 'keep', merge: st.mergeTo })); } catch { /* private mode: not remembered */ } };
  const rows = el('ul', { className: 'mc-print-colors', dataset: { printColors: '' } });
  const sel = el('select', { dataset: { printMerge: '' }, 'aria-label': t('app.print3d.colors.merge') });
  for (let n = list.length; n >= Math.min(2, list.length); n--) sel.append(el('option', { value: String(n) }, String(n)));
  sel.value = String(st.mergeTo);
  const shown = () => {
    const map = st.mergeTo < list.length ? mergeColors(list, st.mergeTo) : null, out = new Map();
    for (const c of list) { const k = map ? map.get(c.color) : c.color; out.set(k, (out.get(k) || 0) + c.n); }
    return [...out].map(([color, n]) => ({ color, n })).sort((a, b) => b.n - a.n);
  };
  const draw = () => {
    rows.replaceChildren(...(st.oneColor ? [] : shown().map((c) => el('li', { className: 'mc-print-color', dataset: { color: c.color } },
      el('span', { className: 'mc-print-swatch', style: 'display:inline-block;width:1em;height:1em;border:1px solid currentColor;background:' + c.color, 'aria-hidden': 'true' }), ' ',
      el('input', { type: 'text', value: st.names[c.color] || '', placeholder: c.color, maxLength: 60, 'aria-label': t('app.print3d.colors.name', { color: c.color }), dataset: { colorName: c.color }, oninput: (e) => { st.names[c.color] = e.target.value.trim(); } }), ' ',
      el('span', {}, t('app.print3d.colors.tris', { n: c.n }))))));
    sel.disabled = st.oneColor;
  };
  sel.onchange = () => { st.mergeTo = Number(sel.value); save(); draw(); };
  const radio = (v, label) => el('label', {}, el('input', { type: 'radio', name: 'mc-print-colors', value: v, checked: (v === 'one') === st.oneColor, dataset: { printColorMode: v }, onchange: () => { st.oneColor = v === 'one'; save(); draw(); } }), ' ', label);
  const node = el('div', { className: 'mc-print-colorbox', dataset: { printColorBox: '' } },
    el('h3', { className: 'mc-prep-h' }, t('app.print3d.colors.h')),
    el('p', {}, radio('keep', t('app.print3d.colors.keep')), ' ', radio('one', t('app.print3d.colors.one'))),
    el('p', { className: 'mc-note' }, t('app.print3d.colors.note')),
    el('p', {}, el('label', {}, t('app.print3d.colors.merge'), ' ', sel)),
    rows);
  draw();
  return {
    node,
    read() {
      const names = {};
      for (const [k, v] of Object.entries(st.names)) if (v) names[k] = v;
      return { oneColor: st.oneColor, mergeTo: st.mergeTo < list.length ? st.mergeTo : 0, colorNames: names };
    },
  };
}
