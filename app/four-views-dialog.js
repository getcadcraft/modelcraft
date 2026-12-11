/* SPDX-License-Identifier: Apache-2.0 */
/**
 * four-views-dialog.js: File › Export › Four views in one picture… (0.14 MW.282). One <dialog>: the size of the picture, the background,
 * the colors (materials or one clay color), whether each view carries its name and a scale bar, the corner view's direction and
 * perspective. "Make the picture" draws it (four-views-gl.js), shows it, and "Save the PNG" writes the file. Nothing in the model changes.
 *   openFourViews({root, t, view, model, formatLength, base, download, say, isOpenGroup, focusView})
 */
import { el } from './ui-util.js';
import { SIZES, BACKGROUNDS, CORNERS } from './four-views.js';

const choice = { size: 0, background: 'white', look: 'materials', names: true, scaleBar: true, corner: 'front-right', persp: true };   // kept for the visit

export async function openFourViews(ctx) {
  const { root, t, view, model } = ctx;
  const { makeFourViews, isSoftwareRenderer } = await import('./four-views-gl.js');
  const sel = (key, items, value) => {
    const s = el('select', { className: 'mc-select', id: 'mc-fv-' + key, dataset: { fv: key } }, ...items.map(([v, label]) => el('option', { value: String(v) }, label)));
    s.value = String(value);
    return s;
  };
  const check = (key, label, on) => {
    const c = el('input', { type: 'checkbox', id: 'mc-fv-' + key, dataset: { fv: key } });
    c.checked = !!on;
    return el('label', { className: 'mc-fv-check' }, c, ' ', label);
  };
  const row = (key, label, control) => el('div', { className: 'mc-row' }, el('label', { className: 'k', for: 'mc-fv-' + key }, label), control);
  const size = sel('size', SIZES.map(([w, h], i) => [i, t('fv.size.' + i, { w, h })]), choice.size);
  const bg = sel('background', BACKGROUNDS.map((b) => [b, t('fv.bg.' + b)]), choice.background);
  const look = sel('look', ['materials', 'clay'].map((b) => [b, t('fv.look.' + b)]), choice.look);
  const corner = sel('corner', Object.keys(CORNERS).map((k) => [k, t('fv.corner.' + k)]), choice.corner);
  const names = check('names', t('fv.names'), choice.names), bar = check('scaleBar', t('fv.bar'), choice.scaleBar), persp = check('persp', t('fv.persp'), choice.persp);
  const soft = isSoftwareRenderer(view.renderer);
  const status = el('p', { className: 'mc-note', role: 'status', 'aria-live': 'polite', dataset: { fv: 'status' } });
  const preview = el('img', { className: 'mc-fv-preview', alt: t('fv.preview'), hidden: true, dataset: { fv: 'preview' } });
  const make = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { fv: 'make' } }, t('fv.make'));
  const save = el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: true, dataset: { fv: 'save' } }, t('fv.save'));
  const close = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('fv.close'));
  const dlg = el('dialog', { className: 'mc-dialog mc-fv', 'aria-labelledby': 'mc-fv-h', dataset: { dialog: 'four-views' } },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-fv-h' }, t('fv.title'))),
    el('div', { className: 'mc-dialog-text mc-fv-body' },
      row('size', t('fv.size'), size), row('background', t('fv.bg'), bg), row('look', t('fv.look'), look),
      row('corner', t('fv.corner'), corner), el('div', { className: 'mc-row' }, persp), el('div', { className: 'mc-row' }, names), el('div', { className: 'mc-row' }, bar),
      el('p', { className: 'mc-note' }, t('fv.note')),
      ctx.isOpenGroup?.() ? el('p', { className: 'mc-note', dataset: { fv: 'group' } }, t('fv.group_open')) : null,
      soft ? el('p', { className: 'mc-note', dataset: { fv: 'software' } }, t('fv.software')) : null,
      status, preview),
    el('div', { className: 'mc-dialog-foot' }, close, save, make));
  let blob = null, url = '', busy = false, name = '';
  const read = () => {
    choice.size = Number(size.value) || 0; choice.background = bg.value; choice.look = look.value; choice.corner = corner.value;
    choice.names = names.querySelector('input').checked; choice.scaleBar = bar.querySelector('input').checked; choice.persp = persp.querySelector('input').checked;
  };
  const stale = () => { if (busy) return; blob = null; save.disabled = true; };
  for (const c of [size, bg, look, corner, names, bar, persp]) c.addEventListener('change', () => { read(); stale(); });
  const done = () => { if (url) URL.revokeObjectURL(url); url = ''; dlg.remove(); ctx.focusView?.(); };
  make.addEventListener('click', async () => {
    if (busy) return;
    read();
    busy = true; make.disabled = true; save.disabled = true; preview.hidden = true; status.textContent = t('fv.progress', { n: 1, total: 4, name: t('fv.name.front') });
    try {
      const r = await makeFourViews({ view, model, t, formatLength: ctx.formatLength, opts: { ...choice }, progress: (n, total, nm) => { status.textContent = t('fv.progress', { n, total, name: nm }); } });
      blob = await r.blob();
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      preview.src = url; preview.hidden = false;
      name = ctx.base() + '-four-views.png';
      save.disabled = false;
      status.textContent = t('fv.done', { s: r.seconds.toFixed(1), w: r.width, h: r.height });
      dlg.dataset.fvDone = r.width + 'x' + r.height;
    } catch (err) { status.textContent = t('fv.failed', { error: err.message }); }
    busy = false; make.disabled = false;
  });
  save.addEventListener('click', async () => {
    if (!blob) return;
    await ctx.download(blob, name, 'image/png');
    ctx.say?.(t('fv.saved', { name }));
  });
  close.addEventListener('click', () => { if (!busy) dlg.close(); });
  dlg.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); });
  dlg.addEventListener('close', done);
  root.append(dlg);
  dlg.showModal();
  make.focus();
  return dlg;
}
