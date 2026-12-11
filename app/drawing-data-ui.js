/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawing-data-ui.js — the read-only "From the drawing" box of Entity info for a group made from a DWG or DXF (0.14 MW.389; the data is
 * drawing-data.js). drawingPanel({mnt}, d) → an element, or null when the group has nothing from a drawing.
 */
import { el } from './ui-util.js';

export function drawingPanel(ctx, d) {
  const dr = d && d.drawing;
  if (!dr) return null;
  const { mnt } = ctx;
  const box = el('div', { className: 'mc-props mc-drawing', dataset: { mcDrawing: '' } }, el('span', { className: 'k' }, mnt.t('app.drawing.h')));
  const row = (label, value) => { if (value) box.append(el('span', { className: 'k' }, mnt.t(label)), el('span', { className: 'v', dataset: { mcDrawingField: label.split('.').pop() } }, value)); };
  row('app.drawing.layer', dr.layer);
  row('app.drawing.block', dr.block);
  row('app.drawing.handle', dr.handle);
  if (dr.layers) row('app.drawing.layers', dr.layers.join(', '));
  if (dr.attribs) row('app.drawing.attrs', dr.attribs.map(([k, v]) => (k ? k + ' = ' : '') + v).join('; '));
  box.append(el('p', { className: 'mc-note' }, mnt.t('app.drawing.note')));
  return box;
}
