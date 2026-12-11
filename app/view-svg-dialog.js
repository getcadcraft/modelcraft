/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-svg-dialog.js: File › Export › The view as an SVG with layers… (0.14 MW.443). One <dialog>: page, scale (parallel views),
 * line weights, hidden edges, shadows, shaded faces. "Save the SVG" writes io/view-svg.js's file for the view as it is now; Cancel stops
 * a long run. Nothing in the model changes.
 *   openViewSvg({root, t, view, cam, model, base, download, say, isOpenGroup, focusView})
 */
import { el } from './ui-util.js';
import { sunPosition } from './sun.js';

const BIG = 20000;   // polygons: past this the dialog warns that the file will be large and slow
const choice = { page: 'auto', scale: 10, edge: 0.25, outline: 0.7, hidden: 'none', shadows: null, shade: true };   // kept for the visit

export async function openViewSvg(ctx) {
  const { root, t, view, cam, model } = ctx;
  const { viewSvg, countFaces, PAGES } = await import('./io/view-svg.js');
  if (choice.shadows === null) choice.shadows = !!view.style.shadows;
  const sel = (key, items, value) => {
    const s = el('select', { className: 'mc-select', id: 'mc-vs-' + key, dataset: { vs: key } }, ...items.map(([v, label]) => el('option', { value: String(v) }, label)));
    s.value = String(value);
    return s;
  };
  const numIn = (key, value, min, max, step) => el('input', { type: 'number', className: 'mc-input', id: 'mc-vs-' + key, dataset: { vs: key }, min, max, step, value });
  const check = (key, label, on) => {
    const c = el('input', { type: 'checkbox', id: 'mc-vs-' + key, dataset: { vs: key } });
    c.checked = !!on;
    return el('label', { className: 'mc-fv-check' }, c, ' ', label);
  };
  const row = (key, label, control) => el('div', { className: 'mc-row' }, el('label', { className: 'k', for: 'mc-vs-' + key }, label), control);
  const page = sel('page', [['auto', t('vs.page.auto')], ...Object.keys(PAGES).map((p) => [p, t('vs.page.' + p)])], choice.page);
  const scale = numIn('scale', choice.scale, 0.01, 100000, 'any');
  const edge = numIn('edge', choice.edge, 0.01, 5, 0.05), outline = numIn('outline', choice.outline, 0.01, 10, 0.05);
  const hidden = sel('hidden', ['none', 'dashed'].map((h) => [h, t('vs.hidden.' + h)]), choice.hidden);
  const shadows = check('shadows', t('vs.shadows'), choice.shadows), shade = check('shade', t('vs.shade'), choice.shade);
  const status = el('p', { className: 'mc-note', role: 'status', 'aria-live': 'polite', dataset: { vs: 'status' } });
  const n = countFaces(model);
  const flat = !cam.persp;
  const save = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { vs: 'save' } }, t('vs.save'));
  const close = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('vs.close'));
  const dlg = el('dialog', { className: 'mc-dialog mc-fv', 'aria-labelledby': 'mc-vs-h', dataset: { dialog: 'view-svg' } },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-vs-h' }, t('vs.title'))),
    el('div', { className: 'mc-dialog-text mc-fv-body' },
      el('p', { className: 'mc-note' }, t(flat ? 'vs.note.parallel' : 'vs.note.persp')),
      row('page', t('vs.page'), page), flat ? row('scale', t('vs.scale'), el('span', {}, '1 : ', scale)) : null,
      row('edge', t('vs.edge'), edge), row('outline', t('vs.outline'), outline), row('hidden', t('vs.hidden'), hidden),
      el('div', { className: 'mc-row' }, shadows), el('div', { className: 'mc-row' }, shade),
      el('p', { className: 'mc-note' }, t('vs.note')),
      ctx.isOpenGroup?.() ? el('p', { className: 'mc-note', dataset: { vs: 'group' } }, t('vs.group_open')) : null,
      n > BIG ? el('p', { className: 'mc-note', role: 'alert', dataset: { vs: 'big' } }, t('vs.big', { n })) : null,
      status),
    el('div', { className: 'mc-dialog-foot' }, close, save));
  const read = () => {
    choice.page = page.value; choice.scale = Math.max(0.01, Number(scale.value) || 10); choice.edge = Math.max(0.01, Number(edge.value) || 0.25);
    choice.outline = Math.max(0.01, Number(outline.value) || 0.7); choice.hidden = hidden.value;
    choice.shadows = shadows.querySelector('input').checked; choice.shade = shade.querySelector('input').checked;
  };
  let busy = false, stop = false;
  const done = () => { dlg.remove(); ctx.focusView?.(); };
  save.addEventListener('click', async () => {
    if (busy) return;
    read();
    if (!n) { status.textContent = t('vs.err.empty'); return; }
    busy = true; stop = false; save.disabled = true; close.textContent = t('vs.stop');
    status.textContent = t('vs.working', { n });
    try {
      const s = view.style.sun || {};
      const r = await viewSvg(model, cam.toJSON(), {
        scale: choice.scale, page: choice.page, edgeWidth: choice.edge, outlineWidth: choice.outline, hidden: choice.hidden, shadows: choice.shadows, shade: choice.shade,
        sun: sunPosition({ month: s.month || 6, day: s.day || 21, hour: s.hour ?? 15, lat: s.lat ?? 40, lon: s.lon ?? -105, tz: s.tz ?? -7 }).dir,
        labels: { ground: t('vs.layer.ground'), faces: t('vs.layer.faces'), edges: t('vs.layer.edges'), outline: t('vs.layer.outline'), hidden: t('vs.layer.hidden') },
        rootName: t('vs.root'), title: ctx.base(), cancel: () => stop, onProgress: (f) => { status.textContent = t('vs.progress', { pct: Math.round(f * 100) }); },
      });
      if (!r.svg) { status.textContent = t('vs.err.empty'); }
      else {
        const name = ctx.base() + '.svg';
        await ctx.download(r.svg, name, 'image/svg+xml');
        const warn = r.info.warnings.map((w) => t('vs.warn.' + w)).join(' ');
        status.textContent = t('vs.done', { name, w: Math.round(r.info.width), h: Math.round(r.info.height), faces: r.info.visible }) + (warn ? ' ' + warn : '');
        ctx.say?.(status.textContent);
        dlg.dataset.vsDone = r.info.visible + '/' + r.info.merged;
      }
    } catch (err) { status.textContent = err.message === 'view-svg.cancel' ? t('vs.cancelled') : t('vs.failed', { error: err.message }); }
    busy = false; save.disabled = false; close.textContent = t('vs.close');
  });
  close.addEventListener('click', () => { if (busy) stop = true; else dlg.close(); });
  dlg.addEventListener('cancel', (e) => { if (busy) { e.preventDefault(); stop = true; } });
  dlg.addEventListener('close', done);
  root.append(dlg);
  dlg.showModal();
  save.focus();
  return dlg;
}
