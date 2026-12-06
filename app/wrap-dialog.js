/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wrap-dialog.js — Wrap… (0.13 MW.105; maths in convex-hull.js). One <dialog>: Shape (Convex hull · Box), Margin (box only), Keep
 * the originals, a line with what will be made (worked out on open and on each change), OK. OK hands the triangles to ctx.place in
 * one step; the result is a new solid and does not follow later changes to the originals.
 *   collectPoints(model, path, sel)   → {pts (flat xyz in the units of the open group), iids, fids, eids, solids, curves}
 *   openWrapDialog({root, t, model, path, sel, units, formatLength, parseLength, formatVolume, say, place(tris, {keep}), done(r|null)})
 */
import { el } from './ui-util.js';
import { hullTris, boxTris } from './convex-hull.js';
import { placementTris } from './print-solid.js';
import { faceTris } from './model.js';

/** The corner points of everything selected where it stands, in the coordinates of the group being edited. */
export function collectPoints(model, path, sel) {
  const d = model.context(path).def, pts = [], iids = [], fids = [], eids = [];
  let solids = 0, curves = 0;
  for (const s of sel) {
    if (s.t === 'i') {
      const inst = d.insts.get(s.id);
      if (!inst || inst.hidden) continue;
      const tris = placementTris(model, d, s.id);
      if (!tris.length) { curves++; continue; }
      for (const tr of tris) for (const p of tr) pts.push(p[0], p[1], p[2]);
      iids.push(s.id); solids++;
    } else if (s.t === 'f') {
      const f = d.faces.get(s.id);
      if (!f) continue;
      for (const tr of faceTris(d, f)) for (const v of tr) { const p = d.verts.get(v); pts.push(p[0], p[1], p[2]); }
      fids.push(s.id); solids++;
    } else if (s.t === 'e') { if (d.edges.get(s.id)) { eids.push(s.id); curves++; } }
  }
  return { pts, iids, fids, eids, solids, curves };
}

export function openWrapDialog(ctx) {
  const { root, t, model, path, sel, units } = ctx;
  const got = collectPoints(model, path, sel);
  if (!sel.length) { ctx.say?.(t('wrap.none')); ctx.done(null); return null; }
  if (!got.pts.length) { ctx.say?.(t('wrap.curves')); ctx.done(null); return null; }
  const shape = el('select', { className: 'mc-select', dataset: { wShape: '' }, 'aria-label': t('wrap.shape') },
    el('option', { value: 'hull' }, t('wrap.shape.hull')), el('option', { value: 'box' }, t('wrap.shape.box')));
  const margin = el('input', { type: 'text', className: 'mc-input', value: ctx.formatLength(0, units), autocomplete: 'off', inputMode: 'decimal', dataset: { wMargin: '' }, 'aria-label': t('wrap.margin') });
  const keep = el('input', { type: 'checkbox', dataset: { wKeep: '' } }); keep.checked = true;
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { wLine: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { wErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { wApply: '' } }, t('wrap.apply'));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const marginRow = field(t('wrap.margin'), margin);
  const cache = new Map();
  let cur = null;   // the result on show: {tris, stats} or null
  const make = () => {
    const box = shape.value === 'box';
    const m = box ? ctx.parseLength(margin.value, units) : 0;
    if (box && (m === null || !(m >= 0))) return { bad: true };
    const k = shape.value + '|' + m;
    if (!cache.has(k)) cache.set(k, box ? boxTris(got.pts, m) : hullTris(got.pts));
    return cache.get(k);
  };
  const refresh = () => {
    marginRow.hidden = shape.value !== 'box';
    const r = make();
    cur = null; line.textContent = ''; err.textContent = '';
    if (r.bad) err.textContent = t('wrap.bad');
    else if (!r.ok) err.textContent = t('wrap.err.' + (r.code === 'too-many' ? 'many' : r.code));
    else { cur = r; const s = r.stats; line.textContent = t('wrap.line', { n: s.pointsOnHull, tris: s.triangles, w: ctx.formatLength(s.size[0], units), d: ctx.formatLength(s.size[1], units), h: ctx.formatLength(s.size[2], units), vol: ctx.formatVolume(s.volume, units) }); }
    ok.disabled = !cur;
  };
  shape.addEventListener('change', refresh);
  margin.addEventListener('input', refresh);
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-wr-h' }, t('wrap.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      field(t('wrap.shape'), shape), marginRow,
      el('label', { className: 'mc-row' }, keep, ' ', t('wrap.keep')),
      line, err, el('p', { className: 'mc-note' }, t('wrap.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-wr-h', dataset: { dialog: 'wrap' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (!go || !cur) { ctx.done(null); return; }
    ctx.done(ctx.place(cur.tris, { keep: keep.checked, iids: got.iids, fids: got.fids, eids: got.eids, stats: cur.stats }));
  });
  refresh();
  if (!cur && shape.value === 'hull') ctx.say?.(err.textContent);
  root.append(dlg);
  dlg.showModal();
  shape.focus();
  return dlg;
}
