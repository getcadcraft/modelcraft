/* SPDX-License-Identifier: Apache-2.0 */
/**
 * section-box-ui.js: the Sections part of the Info panel for the section box (0.14 MW.317): on or off, fit to the selection or
 * the model, six typed distances, turn, and for each section plane a tick "on in this scene".
 */
import { el } from './ui-util.js';
import { formatLength, parseLength } from './units.js';
import { makeBox } from './section-box-tool.js';
import { setFace, turnBox, faceValue, copyBox } from './section-box.js';

const NAMES = ['xmin', 'xmax', 'ymin', 'ymax', 'zmin', 'zmax'];

export function sectionBoxPanel({ model, host, mnt, afterHistory, scheduleInfo, print, tools, syncTool, units }) {
  const box = el('div', { className: 'mc-sbox', dataset: { sbox: '' } });
  box.append(el('h4', { className: 'mc-h' }, mnt.t('app.sbox.title')));
  const b = model.sectionBox;
  const set = (nb, label) => { model.setSectionBox(nb, label); if (nb && nb.on && model.activeSection !== null && model.sections.has(model.activeSection)) print(mnt.t('app.sbox.wins')); mnt.syncSectionMenu?.(); afterHistory(); scheduleInfo(); };
  const on = el('input', { type: 'checkbox', id: 'mc-sbox-on', checked: !!(b && b.on), dataset: { sbox: 'on' } });
  on.addEventListener('change', () => {
    if (!model.sectionBox) { if (!on.checked) return; if (makeBox(model, host, print)) { afterHistory(); scheduleInfo(); } else on.checked = false; return; }
    set({ ...copyBox(model.sectionBox), on: on.checked }, mnt.t(on.checked ? 'app.undo.sbox_on' : 'app.undo.sbox_off'));
  });
  box.append(el('label', { className: 'mc-check' }, on, ' ' + mnt.t('app.sbox.on')));
  const row = el('div', { className: 'mc-btnrow' });
  for (const [k, key] of [['selection', 'app.sbox.fit_sel'], ['model', 'app.sbox.fit_model']]) {
    const bt = el('button', { type: 'button', className: 'mc-btn', dataset: { sbox: 'fit-' + k } }, mnt.t(key));
    bt.addEventListener('click', () => { if (makeBox(model, host, print, k)) { afterHistory(); scheduleInfo(); } });
    row.append(bt);
  }
  const tb = el('button', { type: 'button', className: 'mc-btn', dataset: { sbox: 'tool' } }, mnt.t('app.sbox.tool'));
  tb.addEventListener('click', () => { tools.set('sectionbox'); syncTool(); });
  row.append(tb);
  box.append(row);
  if (b) {
    const grid = el('div', { className: 'mc-props' });
    NAMES.forEach((nm, f) => {
      const id = 'mc-sbox-' + nm;
      grid.append(el('label', { for: id }, mnt.t('app.sbox.' + nm)));
      const inp = el('input', { type: 'text', id, className: 'mc-input', value: formatLength(faceValue(b, f), units), spellcheck: false, autocomplete: 'off', dataset: { sbox: nm, comma: '' } });   // MW.1746: data-comma reads 2,5
      inp.addEventListener('change', () => {
        const neg = /^\s*-/.test(inp.value), L0 = parseLength(inp.value.replace(/^\s*-/, ''), units), L = L0 === null ? null : neg ? -L0 : L0;
        if (L === null || !Number.isFinite(L)) { print(mnt.t('app.len.bad')); inp.value = formatLength(faceValue(b, f), units); return; }
        set(setFace(model.sectionBox, f, L), mnt.t('app.undo.sbox_face'));
      });
      grid.append(inp);
    });
    grid.append(el('label', { for: 'mc-sbox-turn' }, mnt.t('app.sbox.turn')));
    const tn = el('input', { type: 'text', id: 'mc-sbox-turn', className: 'mc-input', value: String(Math.round(((b.turn * 180) / Math.PI) * 1000) / 1000), spellcheck: false, autocomplete: 'off', dataset: { sbox: 'turn', comma: '' } });
    tn.addEventListener('change', () => {
      const v = Number(tn.value.replace(/°/g, '').trim());
      if (!Number.isFinite(v)) { print(mnt.t('app.len.bad')); return; }
      set(turnBox(model.sectionBox, (v * Math.PI) / 180), mnt.t('app.undo.sbox_turn'));
    });
    grid.append(tn);
    box.append(grid);
  }
  // each section plane: on in this scene (one at a time; the box wins while it is on)
  if (model.sections.size) {
    const list = el('div', { className: 'mc-sbox-planes' });
    for (const [id, s] of model.sections) {
      const c = el('input', { type: 'checkbox', checked: model.activeSection === id, dataset: { sboxPlane: String(id) } });
      c.addEventListener('change', () => { model.change(mnt.t('app.undo.sec_active'), (m) => { m.activeSection = c.checked ? id : null; if (c.checked) m.sectionView.cuts = true; }, []); if (c.checked && model.activeBox()) print(mnt.t('app.sbox.wins')); mnt.syncSectionMenu?.(); afterHistory(); scheduleInfo(); });
      list.append(el('label', { className: 'mc-check' }, c, ' ' + mnt.t('app.sbox.plane_on', { name: s.name })));
    }
    box.append(list);
  }
  box.append(el('p', { className: 'mc-note' }, mnt.t('app.sbox.note')));
  return box;
}
