/* SPDX-License-Identifier: Apache-2.0 */
/**
 * section-hatch-ui.js (0.15 MW.417): the Section hatch box in Entity info for a section plane: the whole-model choice (By material,
 * One color, One hatch) and, for each material the file uses, its hatch kind, line color and scale. The settings are saved in the
 * file (the drawing keeps them); a Library material is never edited, the file holds its own row. Every change is one undo step.
 * Words: app.sechatch.*.
 */
import { el } from './ui-util.js';
import { material } from './render/materials.js';
import { listPatterns, onPatternsChange, isCustomKind, splitKind } from './section-hatch-custom.js';   // 0.16 MW.1103
import { HATCH_KINDS, HATCH_MODES, HATCH_INK, SCALE_MIN, SCALE_MAX, defaultKind, setMode, setOne, setMaterial, clearMaterial } from './section-hatch.js';

const KEY = /^mat:[a-z0-9][a-z0-9-]{0,39}$/;

/** The materials the file uses (paints of faces and placements, and the rows already in the table), as 'mat:<id>' in a steady order. */
export function materialsUsed(model) {
  const seen = new Set(Object.keys(model.sectionHatch.table));
  const add = (c) => { if (typeof c === 'string' && KEY.test(c)) seen.add(c); };
  for (const d of model.defs.values()) {
    for (const f of d.faces ? d.faces.values() : []) add(f.color);
    for (const p of d.mesh && d.mesh.paints ? d.mesh.paints : []) add(p);
    for (const i of d.insts.values()) add(i.color);
  }
  for (const b of model.buildUps || []) for (const l of b.layers) add(l.material);   // 0.16 MW.1442: the materials of the layers
  return [...seen].sort();
}

export function sectionHatchBox(ctx) {
  const { model, mnt, afterHistory, scheduleInfo, print } = ctx;
  const sh = model.sectionHatch;
  const box = el('div', { className: 'mc-sechatch', dataset: { secHatch: '' } }, el('h4', {}, mnt.t('app.sechatch.title')));
  const go = (fn) => { try { model.change(mnt.t('app.undo.sechatch'), fn, []); } catch (e) { print(e.message); } afterHistory(); scheduleInfo(); };
  const nameOf = (key) => { const k = 'render.mat.' + key.slice(4), w = mnt.t(k); return w && w !== k ? w : key.slice(4); };
  const kindSelect = (value, attrs, onPick) => {
    // 0.16 MW.1103: after the nine, the patterns of the add-ons that are running, a group for each add-on under its name; a pattern the file holds lines for but no add-on offers shows only where it is in use (here)
    const groups = new Map();
    for (const p of listPatterns()) (groups.get(p.addonName) || groups.set(p.addonName, []).get(p.addonName)).push(p);
    const opts = [...HATCH_KINDS.map((k) => el('option', { value: k }, mnt.t('app.sechatch.kind.' + k)))];
    for (const [name, list] of groups) opts.push(el('optgroup', { label: name, dataset: { shGroup: name } }, ...list.map((p) => el('option', { value: p.kind, dataset: { shCustom: p.kind } }, p.name))));
    if (isCustomKind(value) && !listPatterns().some((p) => p.kind === value)) opts.push(el('optgroup', { label: mnt.t('app.sechatch.group.file') }, el('option', { value }, splitKind(value).id)));
    const sel = el('select', { className: 'mc-select', ...attrs }, ...opts);
    sel.value = value; sel.addEventListener('change', () => onPick(sel.value));
    return sel;
  };
  const scaleInput = (value, attrs, onPick) => {
    const n = el('input', { type: 'number', className: 'mc-input', min: String(SCALE_MIN), max: String(SCALE_MAX), step: '0.25', value: String(value), 'aria-label': mnt.t('app.sechatch.scale'), ...attrs });
    n.addEventListener('change', () => onPick(Number(n.value)));
    return n;
  };
  const modeSel = el('select', { className: 'mc-select', dataset: { shMode: '' }, 'aria-label': mnt.t('app.sechatch.mode') }, ...HATCH_MODES.map((m) => el('option', { value: m }, mnt.t('app.sechatch.mode.' + m))));
  modeSel.value = sh.mode;
  modeSel.addEventListener('change', () => go((m) => setMode(m, modeSel.value)));
  box.append(el('div', { className: 'mc-inline' }, el('label', {}, mnt.t('app.sechatch.mode') + ' '), modeSel));
  if (sh.mode === 'one') {
    const ink = el('input', { type: 'color', value: sh.one.color || HATCH_INK, dataset: { shOneInk: '' }, 'aria-label': mnt.t('app.sechatch.ink') });
    ink.addEventListener('change', () => go((m) => setOne(m, { color: ink.value })));
    box.append(el('div', { className: 'mc-inline' }, kindSelect(sh.one.kind, { dataset: { shOneKind: '' } }, (v) => go((m) => setOne(m, { kind: v }))), ' ', ink, ' ',
      scaleInput(sh.one.scale, { dataset: { shOneScale: '' } }, (v) => go((m) => setOne(m, { scale: v })))));
  }
  if (sh.mode === 'material') {
    const used = materialsUsed(model);
    for (const key of used) {
      const row = sh.table[key];
      const kind = row ? row.kind : (defaultKind(material(key.slice(4))) || 'none');
      const ink = el('input', { type: 'color', value: (row && row.color) || HATCH_INK, dataset: { shInk: key }, 'aria-label': mnt.t('app.sechatch.ink') });
      ink.addEventListener('change', () => go((m) => setMaterial(m, key, { color: ink.value }, material)));
      box.append(el('div', { className: 'mc-secstyle-row', dataset: { shRow: key } },
        el('div', { className: 'mc-inline' }, el('strong', {}, nameOf(key))),
        el('div', { className: 'mc-inline' }, kindSelect(kind, { dataset: { shKind: key } }, (v) => go((m) => setMaterial(m, key, { kind: v }, material))), ' ', ink, ' ',
          scaleInput(row ? row.scale : 1, { dataset: { shScale: key } }, (v) => go((m) => setMaterial(m, key, { scale: v }, material))), ' ',
          row ? el('button', { type: 'button', className: 'mc-linkbtn', dataset: { shReset: key }, onclick: () => go((m) => clearMaterial(m, key)) }, mnt.t('app.sechatch.reset')) : '')));
    }
    if (!used.length) box.append(el('p', { className: 'mc-note' }, mnt.t('app.sechatch.none_yet')));
  }
  box.append(el('p', { className: 'mc-note' }, mnt.t('app.sechatch.note')));
  return box;
}
