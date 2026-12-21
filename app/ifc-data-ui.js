/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-data-ui.js — the read-only "From the IFC file" box of Entity info for an element opened from an IFC file
 * (inst.ifc, made by io/ifc-graft.js). ifcPanel(ctx, inst) → an element, or null when the placement has none.
 */
import { el } from './ui-util.js';

export function ifcPanel({ mnt }, inst) {
  const d = inst && inst.ifc;
  if (!d) return null;
  const box = el('div', { className: 'mc-usertext', dataset: { mcIfc: '' } }, el('h4', {}, mnt.t('ifc.data.h')));
  box.style.overflowWrap = 'anywhere';   // property names are long single words
  const row = (label, value) => { if (value) box.append(el('p', { className: 'mc-note' }, el('strong', {}, label), ' ', el('span', {}, value))); };
  row(mnt.t('ifc.data.class'), d.cls);
  row(mnt.t('ifc.data.layer'), d.layer);
  row(mnt.t('ifc.data.type'), d.type);
  row(mnt.t('ifc.data.mark'), d.mark);
  row(mnt.t('ifc.data.level'), d.level);
  row(mnt.t('ifc.data.materials'), d.materials?.join(', '));
  row(mnt.t('ifc.data.guid'), d.guid);
  for (const [k, v] of d.props || []) row(k, v);   // names and values as the file has them
  return box;
}
