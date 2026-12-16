/* SPDX-License-Identifier: Apache-2.0 */
/**
 * print-host.js — ModelCraft as a host of the print stage (roadmap PS.1; lib/printstage's copy in printstage/, loaded on first use).
 * The view is the stage: the top-level groups of the model are what lies on the bed, the usual tools move them, and everything shown
 * prints (print-mc.js, the same triangles as Check for 3D printing). One point in the model at 0,0 is the bed's corner.
 *
 * Several plates (printstage/ps-plates.js): plate 1 is that bed, the others stand to its right. How many, and which is current, is
 * kept in the model file with the add-on's data (docData); the plate of each thing is where it lies.
 *
 *   mountPrintStage({ anchor, model, view, cam, host, t, el, print, fileName, load, save, moreSlicers, moreLinks, docData, over, tool }) → { open(), addItem(uuid, version) }
 */
import { printStagePanel } from './printstage/ps-panel.js';
import { PrintOverlay } from '../../print-view.js';
import { printTriangles } from '../../print-mc.js';
import { meshFromTriangles, weld, threeMF, zipStored } from '../../print3d.js';
import { cleanPlates, plateLines, plateOrigin, plateMargin, bedAt } from './printstage/ps-plates.js';
import { placementTris, meshFromTris } from '../../print-solid.js';
import { manifold } from '../../solids.js';
import { translation, mmul, scaling } from '../../vec.js';

const MM = 1000;
/** A triangle for the stage with its color kept on it (MW.882: the purge estimate reads it), null = nobody colored it. */
const withColor = (x) => { x.p.color = x.color || null; return x.p; };

export function mountPrintStage({ anchor, model, view, cam, host, t, el, print, fileName, load, save, moreSlicers, moreLinks, docData = null, over = null, tool = () => 'select' }) {
  const overlay = new PrintOverlay(view);
  const card = el('section', { className: 'mc-guide ps-card', dataset: { printStage: '', helper: '' }, hidden: true, 'aria-labelledby': 'ps-h' });
  anchor.parentElement.insertBefore(card, anchor);
  if (!document.querySelector('link[data-ps-css]')) document.head.append(el('link', { rel: 'stylesheet', href: new URL('./printstage/ps-panel.css', import.meta.url).href, dataset: { psCss: '' } }));
  let bed = null, open = false, small = false, regions = [];
  /** The stronger-region boxes as solid lines in the view, on the current plate. */
  function drawRegions() {
    const s = cleanPlates(docData?.data('plates')), dx = s && bed ? plateOrigin(s.current, bed)[0] : 0, lines = [];
    for (const r of open ? regions : []) {
      const [a, b] = [r.min, r.max], c = (i, j, k) => [(dx + (i ? b[0] : a[0])) / MM, (j ? b[1] : a[1]) / MM, (k ? b[2] : a[2]) / MM];
      for (const [p, q] of [[0, 0], [0, 1], [1, 0], [1, 1]]) lines.push(...c(0, p, q), ...c(1, p, q), ...c(p, 0, q), ...c(p, 1, q), ...c(p, q, 0), ...c(p, q, 1));
    }
    overlay.set('psregion', lines.length ? { lines: Float32Array.from(lines), color: overlay.token('--layer-blue', '#1e48c8') } : null);
    view.invalidate();
  }

  const rootDef = () => model.context([]).def;
  const boxOf = (iid) => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const tri of placementTris(model, rootDef(), iid)) for (const p of tri) for (let k = 0; k < 3; k++) { const v = p[k] * MM; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    return { min, max };
  };
  const shown = (inst) => !inst.hidden && !(inst.tag && model.hiddenTags().has(inst.tag));
  let pending = null;
  const edit = (label, fn) => (pending ? fn(pending) : model.change(label, fn));
  const inst = (m, id) => m.context([]).def.insts.get(id);

  // ---- the bed, or the row of plates, as lines in the view
  const platesNow = () => cleanPlates(docData?.data('plates'));
  function drawBed(b, fit) {
    const s = platesNow(), count = s ? s.count : 1, now = s ? s.current : 0;
    const lines = [], mine = [], numbers = [], flat = (out, a) => { for (let i = 0; i < a.length; i += 2) out.push(a[i] / MM, a[i + 1] / MM, 0); };
    for (let i = 0; i < count; i++) {
      const p = plateLines(i, b), out = s && i === now ? mine : lines;
      flat(out, p.outline);
      if (s) flat(i === now ? mine : numbers, p.number);   // figures are solid: dashes would break them up
    }
    overlay.set('bed', lines.length ? { lines: Float32Array.from(lines), color: overlay.token('--ink-2', '#34404e'), dashed: true } : null);
    overlay.set('platenum', numbers.length ? { lines: Float32Array.from(numbers), color: overlay.token('--ink-2', '#34404e') } : null);
    overlay.set('plate', mine.length ? { lines: Float32Array.from(mine), color: overlay.token('--layer-blue', '#1e48c8') } : null);
    // plates may have printers of their own, so their beds differ
    const each = Array.from({ length: count }, (_, i) => bedAt(b, i)), widest = Math.max(...each.map((x) => x[0])), deepest = Math.max(...each.map((x) => x[1]));
    if (fit) cam.fit({ min: [0, s ? -plateMargin([widest]) / MM : 0, 0], max: [(plateOrigin(count - 1, b)[0] + each[count - 1][0]) / MM, deepest / MM, Math.min(Math.max(...each.map((x) => x[2] ?? 250)), Math.max(widest, deepest) / 2) / MM] });
    // a row of plates is wide: frame it in the part of the view the card (top left) leaves free
    const f = fit && s && !card.hidden ? (card.offsetWidth + 16) / cam.w : 0;
    if (f > 0 && f < 0.6) { cam.zoomAt(1 / (1 - f)); cam.pan(f * cam.w / 2 / (cam.panSpeed || 1), 0); }
    view.invalidate();
  }
  const plates = docData ? {
    get: () => docData.data('plates'),
    set: (v) => { docData.setData('plates', v); },
    trisOf: (ids) => (ids.length ? printTriangles(model, { path: [], sel: ids.map((id) => ({ t: 'i', id })) }).tris.map(withColor) : []),
    looseTris: () => { const ids = [...rootDef().faces.keys()]; return ids.length ? printTriangles(model, { path: [], sel: ids.map((id) => ({ t: 'f', id })) }).tris.map(withColor) : []; },
    draw: (b, { fit = false } = {}) => { bed = b; if (open) drawBed(b, fit); },
    zip: (files) => zipStored(files),
    threeMF: (tris, name, extra = [], modifiers = null) => {
      const mesh = (list) => weld(meshFromTriangles(list.map((p) => ({ p }))), 1e-4);
      return threeMF(mesh(tris), { name, extra, modifiers: modifiers && { family: modifiers.family, list: modifiers.list.map((r) => ({ ...r, mesh: mesh(r.tris) })) } });
    },
  } : undefined;

  const stage = printStagePanel({
    el, t,
    cls: { block: 'ps-block', note: 'ps-note', head: 'ps-head', btn: 'btn-line btn-sm-cc', primary: 'btn-plot btn-sm-cc', link: 'mc-linkbtn', select: 'mc-input', input: 'mc-input', error: 'ps-error', list: 'ps-list', row: 'ps-row', field: 'ps-field', check: 'ps-check', send: 'ps-send', steps: 'ps-steps' },
    objects: () => {
      const out = [];
      for (const [id, i] of rootDef().insts) {
        if (!shown(i)) continue;
        const b = boxOf(id);
        if (Number.isFinite(b.min[0])) out.push({ id, name: model.def(i.def)?.name || t('ps.title'), ...b });
      }
      return out;
    },
    plate: () => printTriangles(model, { path: [], sel: [] }).tris.map(withColor),
    place: (name, tris, { scale, at }) => edit(t('ps.undo.add'), (m) => {
      const taken = [...m.defs.values()].some((d) => d.name === name);   // the model's "#n" only when the name is already used
      const def = m.newMeshDef(meshFromTris(tris.map((tri) => tri.map((p) => p.map((v) => v / MM)))), taken ? m.uniqueName(name) : name);
      return m.place(m.context([]).def, def.id, mmul(translation([at[0] / MM, at[1] / MM, 0]), scaling(scale)));
    }),
    moveTo: (id, x, y) => {
      const b = boxOf(id), dx = (x - (b.min[0] + b.max[0]) / 2) / MM, dy = (y - (b.min[1] + b.max[1]) / 2) / MM;
      edit(t('ps.undo.arrange'), (m) => { const i = inst(m, id); if (i) i.m = mmul(translation([dx, dy, 0]), i.m); });
    },
    drop: (id) => { const dz = -boxOf(id).min[2] / MM; if (Math.abs(dz) > 1e-7) edit(t('ps.undo.arrange'), (m) => { const i = inst(m, id); if (i) i.m = mmul(translation([0, 0, dz]), i.m); }); },
    rescale: (id, f) => {
      const b = boxOf(id), about = [(b.min[0] + b.max[0]) / 2 / MM, (b.min[1] + b.max[1]) / 2 / MM, b.min[2] / MM];
      edit(t('ps.undo.fit'), (m) => { const i = inst(m, id); if (i) i.m = mmul(scaling(f, about), i.m); });
    },
    remove: (id) => edit(t('ps.undo.remove'), (m) => { m.context([]).def.insts.delete(id); m.purge?.(); }),
    select: (id) => { host.setSel([{ t: 'i', id }]); },
    batch: (label, fn) => model.change(label, (m) => { pending = m; try { fn(); } finally { pending = null; } }),
    showBed: () => { bed = stage.beds(); drawBed(bed, true); },
    plates,
    objectTris: (id) => (plates ? plates.trisOf([id]) : printTriangles(model, { path: [], sel: [{ t: 'i', id }] }).tris.map(withColor)),
    revision: () => model.version,
    // vase mode, pauses and stronger regions stay with the model (MW.647)
    extras: docData ? { get: () => docData.data('print-extras'), set: (v) => { docData.setData('print-extras', v); } } : undefined,
    showRegions: (list) => { regions = list; drawRegions(); },
    manifold: () => manifold(),
    // CadCraft basic slices on a worker thread when the page can name manifold's file (import maps do not reach a worker); otherwise on the page
    worker: (() => { try { const m = import.meta.resolve?.('manifold-3d'); return m ? { url: new URL('./printstage/ps-worker.js', import.meta.url).href, manifoldUrl: m } : null; } catch { return null; } })(),
    fetchFn: (...a) => fetch(...a),
    serial: navigator.serial || null,
    load, save,
    moreSlicers, moreLinks,
    studio: window.cadcraftStudio?.engines || null,
    download: (name, text, type) => { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); },
    print, fileName,
    confirm: (paragraphs, opts = {}) => new Promise((done) => {
      let yes = false;
      const finish = (v) => { yes = v; dlg.close(); };
      const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'ps-ask-h', dataset: { psConfirm: '' } },
        el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'ps-ask-h' }, opts.title || t('ps.send.button'))),
        el('div', { className: 'mc-dialog-text' }, ...paragraphs.map((x) => el('p', {}, x))),
        el('div', { className: 'mc-dialog-foot' },
          el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { psYes: '' }, onclick: () => finish(true) }, opts.yes || t('ps.send.button')),
          el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { psNo: '' }, onclick: () => finish(false) }, t('ps.send.cancel'))));
      dlg.addEventListener('close', () => { dlg.remove(); done(yes); });
      anchor.closest('.mc-app, [data-app-root]')?.append(dlg) ?? document.body.append(dlg);
      dlg.showModal();
      dlg.querySelector('[data-ps-no]').focus();
    }),
    rerender: () => { if (open) draw(); },
  });

  // taking out a field that has focus makes the browser blur it, and a change event on the way out asks for another draw: one at a time, the second after the first
  let drawing = false, drawAgain = false;
  function draw() {
    if (drawing) { drawAgain = true; return; }
    drawing = true;
    try { drawNow(); } finally { drawing = false; }
    if (drawAgain) { drawAgain = false; draw(); }
  }
  function drawNow() {
    // a redraw keeps the search box's focus and text from being lost mid-typing: the panel holds the query
    const scroll = card.scrollTop;
    card.replaceChildren(
      el('div', { className: 'mc-guide-top' },
        el('p', { className: 'mc-guide-step' }, t('ps.eyebrow')),
        el('button', { type: 'button', className: 'mc-linkbtn', dataset: { psSmall: small ? '1' : '0' }, onclick: () => { small = !small; draw(); } }, t(small ? 'ps.show' : 'ps.hide')),
        el('button', { type: 'button', className: 'mc-linkbtn', dataset: { psClose: '' }, title: t('ps.close'), 'aria-label': t('ps.close'), onclick: close }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('h2', { className: 'mc-guide-h', id: 'ps-h' }, t('ps.title')),
      ...(small ? [] : [el('p', { className: 'ps-note' }, t('ps.lab'))]),
      ...stage.panel({ small }));
    card.scrollTop = scroll;
  }
  function close() { open = false; card.hidden = true; bed = null; overlay.set('bed', null); overlay.set('plate', null); overlay.set('platenum', null); overlay.set('psregion', null); view.invalidate(); }
  // a click on a plate's number or outline in the view makes it the current one (with the Select tool; the click still selects as usual)
  let press = null;
  const down = (e) => { press = e.button === 0 ? [e.clientX, e.clientY] : null; };
  const up = (e) => {
    const from = press; press = null;
    const s = platesNow();
    if (!open || !from || !s || s.count < 2 || tool() !== 'select' || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 4) return;
    const r = over.getBoundingClientRect(), ray = cam.ray(e.clientX - r.left, e.clientY - r.top);
    const k = ray.d[2] ? -ray.o[2] / ray.d[2] : -1;
    if (!(k > 0)) return;
    const x = (ray.o[0] + ray.d[0] * k) * MM, y = (ray.o[1] + ray.d[1] * k) * MM, beds = stage.beds();
    for (let i = 0; i < s.count; i++) {
      const b = bedAt(beds, i), m = plateMargin(b), tol = Math.max(3, b[0] * 0.025);
      const u = x - plateOrigin(i, beds)[0];
      const number = Math.abs(u - b[0] / 2) < m * 0.6 && y < 0 && y > -m;
      const edge = u > -tol && u < b[0] + tol && y > -tol && y < b[1] + tol && (u < tol || u > b[0] - tol || y < tol || y > b[1] - tol);
      if (number || edge) { stage.choosePlate(i); return; }
    }
  };
  over?.addEventListener('pointerdown', down);
  over?.addEventListener('pointerup', up);
  // another file, or New: its own plates
  const offOpen = docData?.onOpen(() => setTimeout(() => { if (open) { bed = stage.beds(); drawBed(bed, false); draw(); } }, 0));
  // things move under the usual tools: the list and its off-the-bed marks follow, but never while someone is typing in the card
  addEventListener('cc-print-slicers', () => { if (open) draw(); });
  let seen = -1;
  const watch = setInterval(() => { if (open && model.version !== seen) { seen = model.version; if (!card.contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') draw(); } }, 400);
  return {
    open() {
      if (!anchor.hidden) anchor.querySelector('[data-guide-close]')?.click();   // the first-model guide uses the same corner of the view
      open = true; card.hidden = false;
      bed = stage.beds();
      drawBed(bed, false);
      draw();
    },
    addItem: (uuid, version) => stage.addItem(uuid, version),
    stage, dispose() { clearInterval(watch); offOpen?.(); over?.removeEventListener('pointerdown', down); over?.removeEventListener('pointerup', up); close(); card.remove(); stage.dispose(); },
  };
}
