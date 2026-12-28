/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-svg-dialog.js: File › Export › The view as a line drawing… (0.14 MW.443, 0.16). One <dialog>: page, scale (parallel views),
 * the pens (weight, style, color per kind of line), hidden edges, shadows, shaded faces. "Save the SVG / PDF / DXF" writes the view as
 * it is now, with the section box or section plane that shows; Stop ends a long run. The only change to the model is the pens, which are
 * kept with it (one Undo step).
 *   openViewSvg({root, t, view, cam, model, base, download, say, isOpenGroup, focusView, changed})
 */
import { el } from './ui-util.js';
import { locale } from './i18n.js';
import { sunPosition } from './sun.js';
import { cleanPens, samePens, PEN_KINDS, PEN_STYLES } from './io/view-pens.js';
import { boxFaces } from './section-box.js';
import { hatchFor } from './section-hatch.js';
import { materialName } from './section-layers-ui.js';   // 0.16 MW.1442
import { material as libMaterial } from './render/materials.js';

const SHOW_STEPS = 50000;   // faces: past this the line under the buttons names the step at work (MW.1815)
const BIG = 20000;   // polygons: past this the dialog warns that the file will be large and slow
/** The planes that cut the view now: the section box, else the active section plane (none when cuts are off). */
export function viewPlanes(model) {
  const box = model.activeBox();
  if (box) return boxFaces(box).map((f) => ({ n: f.n, d: f.d }));
  const s = model.activeCut();
  return s ? [{ n: s.n, d: s.n[0] * s.p[0] + s.n[1] * s.p[1] + s.n[2] * s.p[2] }] : [];
}
const choice = { page: 'auto', scale: 10, hidden: 'none', shadows: null, shade: true };   // kept for the visit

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
  // the pens, from the model; crease and outline weights keep their old ids
  const pens = cleanPens(model.drawingPens), planes = viewPlanes(model);
  const weightId = { crease: 'edge', outline: 'outline' };
  const penIn = {};
  const penRows = PEN_KINDS.map((k) => {
    const name = t('vs.pen.' + k);
    const w = numIn(weightId[k] || 'w-' + k, pens[k].w, 0.01, 10, 0.05);
    const style = sel('style-' + k, PEN_STYLES.map((s) => [s, t('vs.style.' + s)]), pens[k].style);
    const color = el('input', { type: 'color', id: 'mc-vs-color-' + k, dataset: { vs: 'color-' + k }, value: pens[k].color });
    w.setAttribute('aria-label', t('vs.pen.weight', { name })); style.setAttribute('aria-label', t('vs.pen.style', { name })); color.setAttribute('aria-label', t('vs.pen.color', { name }));
    penIn[k] = { w, style, color };
    return el('div', { className: 'mc-row mc-vs-pen' }, el('span', { className: 'k' }, name), w, style, color);
  });
  const fillColor = el('input', { type: 'color', id: 'mc-vs-color-fill', dataset: { vs: 'color-fill' }, value: pens.fill.color });
  penRows.push(el('div', { className: 'mc-row' }, el('label', { className: 'k', for: 'mc-vs-color-fill' }, t('vs.pen.fill')), fillColor));
  const hidden = sel('hidden', ['none', 'dashed'].map((h) => [h, t('vs.hidden.' + h)]), choice.hidden);
  const shadows = check('shadows', t('vs.shadows'), choice.shadows), shade = check('shade', t('vs.shade'), choice.shade);
  const status = el('p', { className: 'mc-note', role: 'status', 'aria-live': 'polite', dataset: { vs: 'status' } });
  const n = countFaces(model);
  const took = el('p', { className: 'mc-note mc-dialog-text', role: 'status', 'aria-live': 'polite', hidden: true, dataset: { vs: 'took' } });   // MW.1815
  const nf = (v, o) => v.toLocaleString(locale(), o);
  const showTook = (text) => { took.textContent = text; took.hidden = !text; };
  const flat = !cam.persp;
  const save = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { vs: 'save' } }, t('vs.save'));
  const savePdf = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { vs: 'save-pdf' } }, t('vs.save.pdf'));
  const saveDxf = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { vs: 'save-dxf' } }, t('vs.save.dxf'));
  const close = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('vs.close'));
  const dlg = el('dialog', { className: 'mc-dialog mc-fv', 'aria-labelledby': 'mc-vs-h', dataset: { dialog: 'view-svg' } },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-vs-h' }, t('vs.title'))),
    el('div', { className: 'mc-dialog-text mc-fv-body' },
      el('p', { className: 'mc-note' }, t(flat ? 'vs.note.parallel' : 'vs.note.persp')),
      row('page', t('vs.page'), page), flat ? row('scale', t('vs.scale'), el('span', {}, '1 : ', scale)) : null,
      el('p', { className: 'mc-note' }, t('vs.pens')), ...penRows, el('p', { className: 'mc-note' }, t('vs.pens.note')), row('hidden', t('vs.hidden'), hidden),
      el('div', { className: 'mc-row' }, shadows), el('div', { className: 'mc-row' }, shade),
      el('p', { className: 'mc-note' }, t('vs.note')),
      planes.length ? el('p', { className: 'mc-note', dataset: { vs: 'cut' } }, t('vs.cut')) : null,
      el('p', { className: 'mc-note' }, t('vs.dxf.note')),
      ctx.isOpenGroup?.() ? el('p', { className: 'mc-note', dataset: { vs: 'group' } }, t('vs.group_open')) : null,
      n > BIG ? el('p', { className: 'mc-note', role: 'alert', dataset: { vs: 'big' } }, t('vs.big', { n })) : null,
      status),
    el('div', { className: 'mc-dialog-foot' }, close, saveDxf, savePdf, save),
    took);
  const read = () => {
    choice.page = page.value; choice.scale = Math.max(0.01, Number(scale.value) || 10); choice.hidden = hidden.value;
    choice.shadows = shadows.querySelector('input').checked; choice.shade = shade.querySelector('input').checked;
  };
  let busy = false, stop = false;
  const done = () => { dlg.remove(); ctx.focusView?.(); };
  const readPens = () => cleanPens({ ...Object.fromEntries(PEN_KINDS.map((k) => [k, { w: Number(penIn[k].w.value), style: penIn[k].style.value, color: penIn[k].color.value }])), fill: { color: fillColor.value } });
  const buttons = [save, savePdf, saveDxf];
  const run = async (kind) => {
    if (busy) return;
    read();
    if (!n) { status.textContent = t('vs.err.empty'); return; }
    busy = true; stop = false; for (const b of buttons) b.disabled = true; close.textContent = t('vs.stop');
    delete dlg.dataset.vsDone;
    const now = readPens();
    if (!samePens(model.drawingPens, now)) { model.change(t('vs.undo.pens'), (m) => { m.drawingPens = now; }, []); ctx.changed?.(); }
    status.textContent = t('vs.working', { n });
    let shownStep = '', shownAt = 0;
    showTook('');
    try {
      const s = view.style.sun || {};
      const r = await viewSvg(model, cam.toJSON(), {
        scale: choice.scale, page: choice.page, pens: now, planes, hatch: (id) => hatchFor(model.sectionHatch, id, libMaterial), materialName: (id) => materialName(t, id), hidden: choice.hidden, shadows: choice.shadows, shade: choice.shade,
        sun: sunPosition({ month: s.month || 6, day: s.day || 21, hour: s.hour ?? 15, lat: s.lat ?? 40, lon: s.lon ?? -105, tz: s.tz ?? -7 }).dir,
        labels: { ground: t('vs.layer.ground'), faces: t('vs.layer.faces'), fill: t('vs.layer.fill'), cut: t('vs.layer.cut'), edges: t('vs.layer.edges'), outline: t('vs.layer.outline'), hidden: t('vs.layer.hidden') },
        rootName: t('vs.root'), title: ctx.base(), cancel: () => stop, yieldMs: n > SHOW_STEPS ? 60 : 40, onProgress: (f, step) => {
          // on a large model a change of text on the page costs a redraw of its long object list: say it now and then
          if (n > SHOW_STEPS && step === shownStep && performance.now() - shownAt < 1000) return;
          shownStep = step; shownAt = performance.now();
          const pct = Math.round(f * 100);
          status.textContent = t('vs.progress', { pct });
          if (n > SHOW_STEPS && step) showTook(t('vs.took.working', { step: t('vs.step.' + step), pct }));
        },
      });
      if (stop) throw new Error('view-svg.cancel');
      if (!r.svg) { status.textContent = t('vs.err.empty'); showTook(''); }
      else {
        const lines = Object.values(r.drawing.lines).reduce((a, g) => a + g.reduce((b, o) => b + o.segs.length, 0), 0);
        const secs = r.info.ms / 1000;
        showTook(t('vs.took', { s: nf(secs, { minimumFractionDigits: secs < 0.095 ? 2 : 1, maximumFractionDigits: secs < 0.095 ? 2 : 1 }), faces: nf(r.info.faces), lines: nf(lines) }));
        dlg.dataset.vsMs = String(Math.round(r.info.ms));
        const name = ctx.base() + '.' + kind;
        if (kind === 'pdf') {
          const { drawingPdf } = await import('./io/view-pdf.js');
          await ctx.download(drawingPdf(r.drawing, { caption: r.info.scale ? t('vs.pdf.caption', { file: ctx.base(), scale: r.info.scale }) : ctx.base() }), name, 'application/pdf');
        } else if (kind === 'dxf') {
          const { drawingDxf } = await import('./io/view-dxf.js');
          await ctx.download(drawingDxf(r.drawing, { units: model.units }), name, 'image/vnd.dxf');
        } else await ctx.download(r.svg, name, 'image/svg+xml');
        const warn = r.info.warnings.map((w) => t('vs.warn.' + w)).join(' ');
        status.textContent = t('vs.done', { name, w: Math.round(r.info.width), h: Math.round(r.info.height), faces: r.info.visible }) + (warn ? ' ' + warn : '');
        ctx.say?.(status.textContent);
        dlg.dataset.vsDone = r.info.visible + '/' + r.info.merged;
      }
    } catch (err) { showTook(''); status.textContent = err.message === 'view-svg.cancel' ? t('vs.cancelled') : t('vs.failed', { error: err.message }); }
    busy = false; for (const b of buttons) b.disabled = false; close.textContent = t('vs.close');
  };
  save.addEventListener('click', () => run('svg'));
  savePdf.addEventListener('click', () => run('pdf'));
  saveDxf.addEventListener('click', () => run('dxf'));
  close.addEventListener('click', () => { if (busy) stop = true; else dlg.close(); });
  dlg.addEventListener('cancel', (e) => { if (busy) { e.preventDefault(); stop = true; } });
  dlg.addEventListener('close', done);
  root.append(dlg);
  dlg.showModal();
  save.focus();
  return dlg;
}
