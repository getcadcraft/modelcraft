/* SPDX-License-Identifier: Apache-2.0 */
/**
 * section-styles-ui.js (0.14 MW.487): the Section styles box in Entity info for a section plane (the list: add, rename, duplicate,
 * delete, edit fill / outline / weight, "Give to selection"), and the style choice for placements and tags. Every change is one
 * undo step; the words come from the app's language file (app.secstyle.*).
 */
import { el } from './ui-util.js';
import { addStyle, editStyle, deleteStyle, giveStyle, giveTagStyle, styleById, WEIGHT_MIN, WEIGHT_MAX } from './section-styles.js';

/** A <select> of the styles: `value` = a style id, 0 = none, or 'mixed'. onPick(id|null). */
export function styleSelect(model, mnt, value, onPick, attrs = {}) {
  const sel = el('select', { className: 'mc-select', ...attrs },
    ...(value === 'mixed' ? [el('option', { value: 'mixed', disabled: true }, mnt.t('app.secstyle.mixed'))] : []),
    el('option', { value: '0' }, mnt.t('app.secstyle.none')),
    ...model.sectionStyles.map((s) => el('option', { value: String(s.id) }, s.name)));
  sel.value = value === 'mixed' ? 'mixed' : String(value || 0);
  sel.addEventListener('change', () => onPick(Number(sel.value) || null));
  return sel;
}

/** The style row for the selected placements of `def` (iids): "Section style" and a chooser; several with different styles read as mixed. */
export function placementStyleRow(props, ctx, def, iids) {
  const { model, mnt, afterHistory, scheduleInfo } = ctx;
  if (!model.sectionStyles.length) return;
  const set = new Set(iids.map((id) => def.insts.get(id)?.secStyle || 0));
  props.append(el('label', { for: 'mc-secstyle' }, mnt.t('app.secstyle.row')));
  props.append(styleSelect(model, mnt, set.size > 1 ? 'mixed' : [...set][0], (id) => {
    model.change(mnt.t('app.undo.secstyle_give'), (m) => giveStyle(m.context(ctx.host.path).def, iids, id), [def.id]);
    afterHistory(); scheduleInfo();
  }, { id: 'mc-secstyle', dataset: { secStyleChoose: '' } }));
}

/** The Section styles box (for the notes of a section plane's Entity info). */
export function sectionStylesBox(ctx) {
  const { model, host, mnt, afterHistory, scheduleInfo, print } = ctx;
  const box = el('div', { className: 'mc-secstyles', dataset: { secStyles: '' } }, el('h4', {}, mnt.t('app.secstyle.title')));
  const go = (label, fn, scope = []) => { try { model.change(mnt.t(label), fn, scope); } catch (e) { print(e.message); } afterHistory(); scheduleInfo(); };
  const selIids = () => host.sel.filter((x) => x.t === 'i').map((x) => x.id);
  model.sectionStyles.forEach((s) => {
    const name = el('input', { type: 'text', className: 'mc-input', value: s.name, maxLength: 80, dataset: { ssName: String(s.id) }, 'aria-label': mnt.t('app.secstyle.name') });
    name.addEventListener('change', () => { const v = name.value.trim(); if (!v) { name.value = s.name; return; } go('app.undo.secstyle_edit', (m) => editStyle(m, s.id, { name: v })); });
    const fillOn = el('input', { type: 'checkbox', checked: !!s.fill, dataset: { ssFillOn: String(s.id) } });
    const fill = el('input', { type: 'color', value: s.fill || '#8d96a0', dataset: { ssFill: String(s.id) }, 'aria-label': mnt.t('app.secstyle.fill') });
    const setFill = () => go('app.undo.secstyle_edit', (m) => editStyle(m, s.id, { fill: fillOn.checked ? fill.value : null }));
    fillOn.addEventListener('change', setFill); fill.addEventListener('change', setFill);
    const olOn = el('input', { type: 'checkbox', checked: !!s.outline, dataset: { ssOutlineOn: String(s.id) } });
    const ol = el('input', { type: 'color', value: s.outline || '#1b1f24', dataset: { ssOutline: String(s.id) }, 'aria-label': mnt.t('app.secstyle.outline') });
    const wt = el('input', { type: 'number', className: 'mc-input', min: String(WEIGHT_MIN), max: String(WEIGHT_MAX), step: '0.5', value: String(s.weight), dataset: { ssWeight: String(s.id) }, 'aria-label': mnt.t('app.secstyle.weight') });
    const setOl = () => go('app.undo.secstyle_edit', (m) => editStyle(m, s.id, { outline: olOn.checked ? ol.value : null, weight: Number(wt.value) }));
    olOn.addEventListener('change', setOl); ol.addEventListener('change', setOl); wt.addEventListener('change', setOl);
    const btn = (key, attr, fn) => el('button', { type: 'button', className: 'mc-linkbtn', dataset: { [attr]: String(s.id) }, onclick: fn }, mnt.t(key));
    const layers = el('input', { type: 'checkbox', checked: s.layers !== false, dataset: { ssLayers: String(s.id) } });   // 0.16 MW.1442
    layers.addEventListener('change', () => go('app.undo.secstyle_edit', (m) => editStyle(m, s.id, { layers: layers.checked })));
    box.append(el('div', { className: 'mc-secstyle-row' },
      el('div', { className: 'mc-inline' }, name),
      el('div', { className: 'mc-inline' }, el('label', { className: 'mc-check' }, fillOn, ' ' + mnt.t('app.secstyle.fill')), ' ', fill),
      el('div', { className: 'mc-inline' }, el('label', { className: 'mc-check' }, olOn, ' ' + mnt.t('app.secstyle.outline')), ' ', ol, ' ', mnt.t('app.secstyle.weight'), ' ', wt),
      el('div', { className: 'mc-inline' }, el('label', { className: 'mc-check' }, layers, ' ' + mnt.t('app.secstyle.layers'))),
      el('div', { className: 'mc-inline' },
        btn('app.secstyle.give', 'ssGive', () => {
          const ids = selIids();
          if (!ids.length) { print(mnt.t('app.secstyle.pick')); return; }
          go('app.undo.secstyle_give', (m) => giveStyle(m.context(host.path).def, ids, s.id), [model.context(host.path).def.id]);
        }), ' ',
        btn('app.secstyle.dup', 'ssDup', () => go('app.undo.secstyle_add', (m) => addStyle(m, s.name + ' 2', styleById(m, s.id)))), ' ',
        btn('app.secstyle.delete', 'ssDelete', () => go('app.undo.secstyle_delete', (m) => deleteStyle(m, s.id), null)))));
  });
  if (!model.sectionStyles.length) box.append(el('p', { className: 'mc-note' }, mnt.t('app.secstyle.none_yet')));
  box.append(el('div', { className: 'mc-inline' }, el('button', { type: 'button', className: 'mc-linkbtn', dataset: { ssAdd: '' },
    onclick: () => go('app.undo.secstyle_add', (m) => addStyle(m, mnt.t('app.secstyle.default_name', { n: m.sectionStyles.length + 1 }))) }, mnt.t('app.secstyle.add'))));
  box.append(el('p', { className: 'mc-note' }, mnt.t('app.secstyle.note')));
  return box;
}

/** The style chooser of a tag row (Tags panel): "No style" or one of the styles. */
export function tagStyleSelect(model, mnt, tag, afterHistory) {
  return styleSelect(model, mnt, tag.secStyle || 0, (id) => {
    model.change(mnt.t('app.undo.secstyle_give'), (m) => giveTagStyle(m, tag.name, id), []);
    afterHistory();
  }, { dataset: { tagStyle: tag.name }, 'aria-label': mnt.t('app.secstyle.row') });
}
