/* SPDX-License-Identifier: Apache-2.0 */
/**
 * quad-remesh-dialog.js — Quad remesh… (0.16 MW.1199; the work is in mesh/quad-remesh.js, run by ws-mesh.js). One <dialog>: Faces (a number),
 * two ticks (Follow sharp and creased edges, Follow the selected edges; each switched off with its reason when there is nothing to follow)
 * and a list Guide curve (None, or a curve of the model). OK hands back {faces, sharp, selected, guide}; Cancel hands back null.
 * ctx = {root, t, faces, min, max, hasSharp, hasSelected, guides: [[value, label]], done(result|null)}.
 */
import { el } from './ui-util.js';

export const FACE_STEPS = [500, 1000, 2000, 5000, 10000];
/** The nearest of 500, 1,000, 2,000, 5,000 and 10,000 to a quarter of the triangles there are (at least 500). */
export function defaultFaces(tris) {
  const want = Math.max(500, (tris || 0) / 4);
  let best = FACE_STEPS[0];
  for (const s of FACE_STEPS) if (Math.abs(s - want) < Math.abs(best - want)) best = s;
  return best;
}

export function openQuadRemeshDialog(ctx) {
  const { root, t } = ctx;
  const faces = el('input', { type: 'number', id: 'mc-quad-faces', className: 'mc-input', min: String(ctx.min), max: String(ctx.max), step: '1', value: String(ctx.faces), dataset: { quadFaces: '' }, inputMode: 'numeric' });
  const sharp = el('input', { type: 'checkbox', id: 'mc-quad-sharp', checked: !!ctx.hasSharp, disabled: !ctx.hasSharp, dataset: { quadSharp: '' } });
  const selected = el('input', { type: 'checkbox', id: 'mc-quad-sel', checked: !!ctx.hasSelected, disabled: !ctx.hasSelected, dataset: { quadSelected: '' } });
  const guide = el('select', { id: 'mc-quad-guide', className: 'mc-select', dataset: { quadGuide: '' } }, el('option', { value: '' }, t('app.mod.o.none')), ...ctx.guides.map(([v, l]) => el('option', { value: v }, l)));
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { quadErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { quadApply: '' } }, t('app.mesh.quad.ok'));
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-quad-h' }, t('app.mesh.quad.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      el('label', { for: 'mc-quad-faces' }, t('app.mesh.quad.faces')), faces,
      el('p', { className: 'mc-note' }, t('app.mesh.quad.faces.hint')),
      el('div', { className: 'mc-check' }, sharp, el('label', { for: 'mc-quad-sharp' }, t('app.mesh.quad.sharp'))),
      ctx.hasSharp ? '' : el('p', { className: 'mc-note' }, t('app.mesh.quad.sharp.none')),
      el('div', { className: 'mc-check' }, selected, el('label', { for: 'mc-quad-sel' }, t('app.mesh.quad.selected'))),
      ctx.hasSelected ? '' : el('p', { className: 'mc-note' }, t('app.mesh.quad.selected.none')),
      el('label', { for: 'mc-quad-guide' }, t('app.mesh.quad.guide')), guide,
      el('p', { className: 'mc-note' }, t('app.mesh.quad.note')), err),
    el('div', { className: 'mc-dialog-foot' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-quad-h', dataset: { dialog: 'quad-remesh' } }, form);
  let go = false;
  const read = () => { const n = Number(String(faces.value).replace(',', '.')); return Number.isFinite(n) && n >= ctx.min && n <= ctx.max ? Math.round(n) : null; };
  form.addEventListener('submit', (e) => {
    if (read() === null) { e.preventDefault(); err.textContent = t('app.mesh.quad.bad', { min: ctx.min.toLocaleString('en-US'), max: ctx.max.toLocaleString('en-US') }); return; }
    go = true;
  });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    const r = go ? { faces: read(), sharp: sharp.checked && !sharp.disabled, selected: selected.checked && !selected.disabled, guide: guide.value } : null;
    dlg.remove();
    ctx.done(r);
  });
  root.append(dlg);
  dlg.showModal();
  faces.focus(); faces.select();
  return dlg;
}
