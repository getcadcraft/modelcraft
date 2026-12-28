/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-lights-ui.js — MW.1729: the Light sources block of Settings (PartCraft and ModelCraft).
 * Canonical in lib/view-lights/ (node tools/view-lights/sync.mjs).
 *
 *   mountViewLights({ box, key: () => lookKey, get: () => storedValue, set(value, save), status, tr,
 *                     note: () => text ('' = none), locked: () => reason the main direction is held ('' = free) }) → { sync() }
 *
 * The English stands here until the keys are in lang/en.json (a translator note stands above each).
 */
import { AIMED, LIGHTS, MAX_STRENGTH, BALANCED, resolveLights, withLight, withSet } from './view-lights.js';

export const LIGHT_WORDS = {
  // translator: heading of the block of light controls under Settings, 3D look
  'mw1729.legend': 'Light sources',
  // translator: names of the four lights: the main one, the weaker one that lifts the shadow side, the one behind the model, the light from all around
  'mw1729.main': 'Main',
  'mw1729.fill': 'Fill',
  'mw1729.back': 'Back',
  'mw1729.around': 'Surrounding',
  // translator: tick box that switches one light on
  'mw1729.on': 'On',
  // translator: slider label: how bright the light is
  'mw1729.strength': 'Strength',
  // translator: slider label: the direction the light comes from, turned left or right, in degrees
  'mw1729.az': 'Direction around',
  // translator: slider label: the direction the light comes from, raised or lowered, in degrees
  'mw1729.el': 'Direction up',
  // translator: what the light stays with when the view is turned
  'mw1729.follow': 'Fixed to',
  'mw1729.follow_view': 'My view',
  'mw1729.follow_model': 'The model',
  // translator: button: a ready set of the four lights
  'mw1729.balanced': 'Balanced',
  // translator: button: put the lights back as they were
  'mw1729.defaults': 'Defaults',
  // translator: status line after the Balanced button
  'mw1729.said_balanced': 'Light sources: balanced.',
  // translator: status line after the Defaults button
  'mw1729.said_defaults': 'Light sources: back to the defaults.',
  // translator: line under the block
  'mw1729.hint': 'Your changes are kept in this browser and change the picture on screen and pictures taken of the view.',
  // translator: line shown while the simple software view is on
  'mw1729.safe': 'These do not apply in the safe view, which has one light of its own.',
  // translator: line under the main light while the date and time of the sun decide where it comes from
  'mw1729.sun': 'The sun study decides where the main light comes from: the date and time under the view’s shadows.',
  // translator: line under the main light while the Realistic style is on
  'mw1729.realistic': 'The Realistic style has its own lighting: its sun and sky stay where the date and time put them, and Fill, Back and Surrounding do not apply.',
};

const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v[k] === undefined ? m : String(v[k])));

export function mountViewLights({ box, key, get, set, status = () => {}, tr, note = () => '', locked = () => '' }) {
  if (!box) return { sync() {} };
  const doc = box.ownerDocument;
  const w = (k, v = {}) => { const s = tr?.(k); return fill(s && s !== k ? s : LIGHT_WORDS[k], v); };
  const el = (tag, attrs = {}, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    n.append(...kids);
    return n;
  };
  const rows = {};
  const slider = (name, field, min, max, step) => {
    const id = `vl-${name}-${field}`;
    const input = el('input', { type: 'range', id, min, max, step, 'data-vl-light': name, 'data-vl-field': field });
    const out = el('output', { class: 'tabular', for: id });
    return { row: el('div', { class: 'shell-row' }, el('label', { for: id }, w('mw1729.' + field)), input, out), input, out };
  };
  box.textContent = '';
  box.append(el('p', {}, el('strong', {}, w('mw1729.legend'))));
  const warn = el('p', { class: 'shell-hint-text', 'data-vl-note': '' });
  box.append(warn);
  for (const name of LIGHTS) {
    const on = el('input', { type: 'checkbox', 'data-vl-light': name, 'data-vl-field': 'on', 'aria-label': `${w('mw1729.' + name)}: ${w('mw1729.on')}` });
    const r = rows[name] = { on, strength: slider(name, 'strength', 0, MAX_STRENGTH, 0.05) };
    const group = el('div', { 'data-vl-row': name, class: 'mb-2' },
      el('label', { class: 'shell-check' }, on, ' ', el('strong', {}, w('mw1729.' + name))), r.strength.row);
    if (AIMED.includes(name)) {
      r.az = slider(name, 'az', -180, 180, 1);
      r.el = slider(name, 'el', -90, 90, 1);
      r.follow = ['view', 'model'].map((v) => el('input', { type: 'radio', name: 'vlFollow-' + name, value: v, 'data-vl-light': name, 'data-vl-field': 'follow' }));
      const seg = el('div', { class: 'shell-seg', role: 'radiogroup', 'aria-label': `${w('mw1729.' + name)}: ${w('mw1729.follow')}` },
        el('label', {}, r.follow[0], ' ' + w('mw1729.follow_view')), el('label', {}, r.follow[1], ' ' + w('mw1729.follow_model')));
      r.why = el('p', { class: 'shell-hint-text', 'data-vl-why': name });
      group.append(r.az.row, r.el.row, el('div', { class: 'shell-row' }, el('span', {}, w('mw1729.follow')), seg), r.why);
    }
    box.append(group);
  }
  const balanced = el('button', { type: 'button', class: 'btn-line btn-sm-cc', 'data-vl-set': 'balanced' }, w('mw1729.balanced'));
  const defaults = el('button', { type: 'button', class: 'btn-line btn-sm-cc', 'data-vl-set': 'defaults' }, w('mw1729.defaults'));
  box.append(el('p', { class: 'shell-btns' }, balanced, ' ', defaults), el('p', { class: 'shell-hint-text' }, w('mw1729.hint')));

  function sync() {
    const cfg = resolveLights(key(), get()?.[key()]);
    const held = locked();
    const text = note();
    warn.textContent = text; warn.hidden = !text;
    for (const name of LIGHTS) {
      const r = rows[name], c = cfg[name];
      r.on.checked = c.on;
      for (const f of AIMED.includes(name) ? ['strength', 'az', 'el'] : ['strength']) {
        r[f].input.value = String(f === 'strength' ? c[f] : Math.round(c[f]));
        r[f].out.textContent = f === 'strength' ? c[f].toFixed(2) : Math.round(c[f]) + '°';
      }
      if (!r.follow) continue;
      for (const radio of r.follow) radio.checked = radio.value === c.follow;
      const why = name === 'main' ? held : '';
      for (const n of [r.az.input, r.el.input, ...r.follow]) n.disabled = !!why;
      r.why.textContent = why; r.why.hidden = !why;
    }
  }
  const change = (e, save) => {
    const t = e.target, name = t?.dataset?.vlLight, field = t?.dataset?.vlField;
    if (!name || !field) return;
    e.stopPropagation();
    const value = field === 'on' ? t.checked : field === 'follow' ? t.value : Number(t.value);
    set(withLight(get(), key(), name, field, value), save);
    sync();
  };
  box.addEventListener('input', (e) => change(e, false));
  box.addEventListener('change', (e) => change(e, true));
  box.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-vl-set]');
    if (!b) return;
    const all = b.dataset.vlSet === 'balanced';
    set(withSet(get(), key(), all ? BALANCED : null), true);
    status(w(all ? 'mw1729.said_balanced' : 'mw1729.said_defaults'));
    sync();
  });
  sync();
  return { sync };
}
