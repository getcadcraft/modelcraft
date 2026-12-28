/* SPDX-License-Identifier: Apache-2.0 */
/** finishes-ui.js: LAB PROOF (docs/LIBRARY-FINISHES-SPEC.md). Entity info › Finishes for a placed Library block, and the finish takeoff table. */
import { setFinish, finishTakeoff, zoneIsCustom } from './finishes-mc.js';
import { material } from './render/materials.js';
import { el } from './ui-util.js';
import { t } from './i18n.js';

const LAB = new URL(import.meta.url).pathname.includes('/dev/');
// i18n-ignore: lab-only proof, its words are not translated
const word = (f) => (f === null ? 'Custom (hand painted)' : f.startsWith('#') ? 'Color ' + f.toUpperCase() : t('render.mat.' + f));
const swatch = (f) => el('span', { style: `display:inline-block;width:14px;height:14px;border-radius:3px;border:1px solid #8888;vertical-align:-2px;margin-right:6px;background:${!f ? 'transparent' : f.startsWith('#') ? f : material(f)?.color || '#ccc'}` });
let all = false;

export function finishesBox({ model, host, parent, iid, afterHistory, scheduleInfo, print }) {
  const d = LAB && model.def(parent.insts.get(iid)?.def), rec = d && d.finishRec;
  if (!rec) return null;
  const box = el('div', { className: 'mc-finishes', dataset: { finishes: '' }, style: 'border:1px solid #8886;border-radius:6px;padding:8px;margin:0 0 8px' }, el('h3', { className: 'mc-h', style: 'margin:0 0 6px' }, 'Finishes'));
  const change = (z, f) => {
    let n = 0;
    model.change('Change finish', (m) => { n = setFinish(m, m.context(host.path).def, iid, z.key, f, all); });
    afterHistory(); scheduleInfo(); print(`${z.label}: ${word(f)}${all ? ` (${n} kind${n === 1 ? '' : 's'} of block)` : ' (this copy only)'}`);
  };
  if (!rec.zones.length) box.append(el('p', { className: 'mc-note' }, 'This block cannot be customized.'));
  for (const z of rec.zones) {
    const custom = zoneIsCustom(d, z), sel = el('select', { className: 'mc-input', dataset: { zone: z.key }, 'aria-label': z.label, style: 'flex:1;min-width:0' });
    for (const a of z.allow) sel.append(el('option', { value: a, selected: !custom && a === z.finish }, word(a)));
    if (custom || z.finish.startsWith('#')) sel.append(el('option', { value: z.finish, selected: true }, word(custom ? null : z.finish)));
    sel.addEventListener('change', () => change(z, sel.value));
    const line = el('div', { style: 'display:flex;align-items:center;gap:4px' }, swatch(custom ? null : z.finish), sel);
    if (z.color) { const pick = el('input', { type: 'color', dataset: { zoneColor: z.key }, title: 'Any color', 'aria-label': z.label + ', any color', value: z.finish.startsWith('#') ? z.finish : material(z.finish)?.color || '#cccccc' }); pick.addEventListener('change', () => change(z, pick.value)); line.append(pick); }
    box.append(el('div', { style: 'margin:0 0 6px' }, el('div', { className: 'mc-note', style: 'margin:0' }, z.label), line));
  }
  if (rec.zones.length) {
    const cb = el('input', { type: 'checkbox', checked: all, dataset: { finishAll: '' } });
    cb.addEventListener('change', () => { all = cb.checked; });
    box.append(el('label', { className: 'mc-check', style: 'display:block;margin:0 0 6px' }, cb, ' Apply to all matching blocks'));
  }
  box.append(el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { takeoff: '' }, onclick: () => takeoffDialog(model) }, 'Finish takeoff…'));
  return box;
}

export function takeoffDialog(model) {
  const rows = finishTakeoff(model);
  const cell = (tag, ...c) => el(tag, { style: 'border:1px solid #8886;padding:6px 10px;text-align:left;vertical-align:top' }, ...c);
  const table = el('table', { dataset: { finishTakeoff: '' }, style: 'border-collapse:collapse;width:100%' }, el('tr', {}, cell('th', 'Qty'), cell('th', 'Library block'), cell('th', 'Finishes')),
    ...rows.map((r) => el('tr', {}, cell('td', String(r.qty)), cell('td', r.name), cell('td', ...Object.entries(r.zones).map(([k, f]) => el('div', {}, swatch(f), `${k}: ${word(f)}`))))));
  const csv = () => {
    const q = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?([eE][+-]?\d+)?$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const text = [['Qty', 'Library item', 'Name', 'Zone', 'Finish'], ...rows.flatMap((r) => Object.entries(r.zones).map(([k, f]) => [r.qty, r.item, r.name, k, word(f)]))].map((l) => l.map(q).join(',')).join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: 'finish-takeoff.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const dlg = el('dialog', { className: 'mc-dialog', dataset: { finishDialog: '' }, style: 'width:min(720px,92vw);max-width:none' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h' }, 'Finish takeoff')), el('div', { className: 'mc-dialog-text' }, table),
    el('div', { className: 'mc-dialog-foot' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', onclick: csv }, 'Download CSV'), el('button', { type: 'button', className: 'btn-plot btn-sm-cc', onclick: () => dlg.close() }, 'Close')));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
}
