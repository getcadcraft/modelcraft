/* SPDX-License-Identifier: Apache-2.0 */
/**
 * building-class-ui.js: the Building class and Status boxes of Entity info (0.14 MW.313; the data and the IFC words are building-class.js).
 * Shown for one or several selected groups or components, under their Tag: a box with a blank first choice when the selection differs.
 * A choice is one undo step for all of them. Mounted by info-ui.js (tagPicker).
 *   classPicker(props, mnt)   props = Entity info's property grid; mnt = the page's context (model, host, t, print, afterHistory)
 */
import { el } from './ui-util.js';
import { CLASSES, STATUSES, setBuildingClass } from './building-class.js';

export function classPicker(props, mnt) {
  const { model, host } = mnt;
  const ctx = model.context(host.path);
  if (!ctx) return;
  const ids = host.sel.filter((s) => s.t === 'i' && ctx.def.insts.has(s.id)).map((s) => s.id);
  if (!ids.length) return;
  const insts = ids.map((id) => ctx.def.insts.get(id));
  const make = (id, label, key, values, word, picked) => {
    const same = new Set(insts.map((i) => i[key] || ''));
    props.append(el('label', { for: id }, label));
    const sel = el('select', { id, className: 'mc-select', dataset: { bclass: key } },
      ...(same.size > 1 ? [el('option', { value: '\u0000', disabled: true }, mnt.t('bc.mixed'))] : []),
      el('option', { value: '' }, mnt.t(key === 'ifcClass' ? 'bc.plain' : 'bc.status.none')),
      ...values.map((v) => el('option', { value: v }, mnt.t(word + v))));
    sel.value = same.size > 1 ? '\u0000' : [...same][0];
    sel.addEventListener('change', () => {
      const v = sel.value === '' ? null : sel.value;
      model.change(mnt.t('bc.undo'), (m) => setBuildingClass(m.context(host.path).def, ids, { [picked]: v }), [ctx.def.id]);
      mnt.print(v ? mnt.t(ids.length === 1 ? 'bc.done.one' : 'bc.done.many', { n: ids.length, value: mnt.t(word + v) }) : mnt.t('bc.cleared', { n: ids.length }));
      mnt.afterHistory();
    });
    props.append(sel);
  };
  make('mc-bclass', mnt.t('bc.class'), 'ifcClass', CLASSES, 'bc.class.', 'cls');
  make('mc-bstatus', mnt.t('bc.status'), 'ifcStatus', STATUSES, 'bc.status.', 'status');
}
