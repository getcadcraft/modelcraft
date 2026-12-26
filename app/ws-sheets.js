/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws-sheets.js: the Sheets workspace: a list of sheets in the side panel and the chosen page over the 3D view, where views of
 * the model are placed, moved and titled, and lines, arcs and tables are drawn (sheet-draw-ui.js). Registered with
 * workspaces.js; the data is sheet-model.js (model.sheets, one undo step per change), the drawings are sheet-views.js (hidden
 * line, vector) and the 3D view's own renderer (shaded, X-ray, wireframe).
 * A view is made again when the model, its scene or its own settings change; moving it only moves it.
 */
import { registerWorkspace } from './workspaces.js';
import { SheetWindow } from './sheetlist.js';
import {
  SHEET_SIZES, BLOCKS, VIEW_STYLES, VECTOR_STYLES, STD_VIEWS, pageMm, addSheet, removeSheet, setSheet, setProject, addView, setView,
  removeView, sheetNumber, commonScale, scaleText, sheetSvg,
} from './sheet-model.js';
import { resolveSource, extent, frameCamera, vectorView } from './sheet-views.js';
import { hatchFor } from './section-hatch.js';
import { overView, overLow, autoName, detailKey, detailWindow, cropDetail, notePointer, noteKey, drawPending, dropTool, placing, viewNotesPanel, stylePanel } from './sheet-notes-ui.js';
import { material as libMaterial } from './render/materials.js';
import { chosenSheets, savePdf, saveDxf, exportChoice } from './sheet-export-ui.js';
import { drawnSvg } from './sheet-draw.js';
import {
  TOOLS, textMm, currentTool, pickedNote, drawReset, clearPick, toSelect, onSheet, setTool, removePicked, drawPointer, drawMove, drawKey, drawAfterRender, drawMark, drawPanel, placeEditor,
} from './sheet-draw-ui.js';

const DPI = 200, MAX_PX = 3600;
const S = { host: null, el: null, page: null, note: null, sheet: null, view: null, list: null, cache: new Map(), stamp: 0, version: -1, run: 0, printing: false, byMouse: false };
// what the panel's "add a view" line holds, kept for the visit
const pick = { src: '', style: 'hidden', scale: 100 };

const sheets = () => S.host.model.sheets;
const current = () => sheets().list.find((s) => s.id === S.sheet) || sheets().list[0] || null;

/** One undo step. A change of the sheets alone leaves the drawn views as they are. */
function commit(labelKey, next) {
  const model = S.host.model, was = model.version === S.version;
  model.change(S.host.t(labelKey), (m) => { m.sheets = next; }, []);
  if (was) S.version = model.version;
  S.host.renderPanel();
}

const sizeName = (s) => (s.startsWith('ANSI') ? S.host.t('sheets.size.' + s.slice(5).toLowerCase()) : s);
const srcKey = (src) => (src.std ? 'std:' + src.std : 'scene:' + src.name);
const notesCtx = () => ({ host: S.host, sheets, sheet: current, page: () => S.page, commit });
const drawCtx = () => ({ host: S.host, sheets, sheet: current, el: () => S.el, page: () => S.page, commit, view: (id) => { S.view = id; mark(); } });
/** A view's name under it: its caption, else a detail's number or a section's letter, else what it shows. */
function viewName(sheet, v) { return v.caption || autoName(S.host.model, sheets(), sheet, v, S.host.t) || srcName(v.src); }
function srcName(src) {
  if (src.std) return S.host.t('sheets.std.' + src.std);
  return resolveSource(S.host.model, src)?.name || src.name;
}
function sources() {
  return [...S.host.model.scenes.map((s) => ({ key: 'scene:' + s.name, label: s.name, src: { name: s.name, ...(s.pid ? { pid: s.pid } : {}) } })),
    ...STD_VIEWS.map((v) => ({ key: 'std:' + v, label: S.host.t('sheets.std.' + v), src: { std: v } }))];
}

/** A picture from the 3D view's renderer: the view as the scene shows it, on white, without marks. */
function rasterImage(r, camJson, style, wmm, hmm) {
  const { view, model } = S.host;
  const dpmm = Math.min(DPI / 25.4, MAX_PX / Math.max(wmm, hmm));
  const W = Math.max(8, Math.round(wmm * dpmm)), H = Math.max(8, Math.round(hmm * dpmm));
  const out = document.createElement('canvas');
  const kept = { style: view.style, c: view.c, ui: view.ui, bg: view.scene.background, section: model.activeSection, cuts: model.sectionView.cuts, box: model.sectionBox };
  const hidden = [], shownHidden = [], tags = model.tags.map((g) => g.hidden);
  try {
    if (r.vis) {
      for (const d of model.defs.values()) for (const i of d.insts.values()) { if (i.hidden) hidden.push(i); delete i.hidden; }
      for (const p of r.vis.insts) {
        let def = model.root, inst = null;
        for (const iid of p) { inst = def?.insts.get(iid); if (!inst) break; def = model.def(inst.def); }
        if (inst) { inst.hidden = true; shownHidden.push(inst); }
      }
      const off = new Set(r.vis.tags.map((x) => x.toLowerCase()));
      for (const g of model.tags) g.hidden = off.has(g.name.toLowerCase());
      model.activeSection = r.vis.section !== null && model.sections.has(r.vis.section) ? r.vis.section : null;
      model.sectionView.cuts = r.vis.cuts !== false;
      model.sectionBox = r.vis.box || null;
    }
    view.style = { ...kept.style, ...(r.style || {}), mode: style };
    view.c = { ...kept.c, bg: '#ffffff', ink: '#17202b', front: '#f2efe7', back: '#a9bacb', cap: '#4b5866' };
    view.ui = () => ({ path: [], sel: [], anchor: null, overlay: {}, present: true, hideRest: false, showHidden: false, floorGrid: false, hideAxes: true, softDashed: false, pinsOn: false });
    view._matKey = null;
    view.scene.background = kept.bg.clone().set('#ffffff');
    view.build();
    view.extras.visible = false;
    view.renderFloatTo(camJson, out.getContext('2d'), { w: W, h: H, pr: 1 });
  } finally {
    if (r.vis) {
      for (const i of shownHidden) delete i.hidden;
      for (const i of hidden) i.hidden = true;
      model.tags.forEach((g, i) => { if (tags[i] === undefined) delete g.hidden; else g.hidden = tags[i]; });
      model.activeSection = kept.section; model.sectionView.cuts = kept.cuts; model.sectionBox = kept.box;
    }
    view.style = kept.style; view.c = kept.c; view.ui = kept.ui; view.scene.background = kept.bg; view.extras.visible = true;
    view._matKey = null; view.builtFor = null; view.invalidate();
  }
  return { body: '<image x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="none" href="' + out.toDataURL('image/png') + '"/>', viewBox: [0, 0, W, H], w: wmm, h: hmm };
}

/** What a view shows: { body, viewBox, w, h, ratio, gone?, empty? }. win = the window of a detail view (sheet-notes-ui.js). */
async function makeContent(v, win = null) {
  const { model, t } = S.host;
  const r = resolveSource(model, v.src);
  const blank = (word, extra) => ({ body: '<text x="50" y="27" font-size="6" text-anchor="middle" fill="#666" font-family="sans-serif">' + t(word) + '</text>', viewBox: [0, 0, 100, 50], w: 100, h: 50, ratio: null, ...extra });
  if (!r) return blank('sheets.gone', { gone: true });
  const persp = r.cam.persp !== false;
  if (VECTOR_STYLES.includes(v.style)) {
    const out = await vectorView(model, v.src, { style: v.style, scale: v.scale, box: { w: v.w, h: v.h }, hatch: (id) => hatchFor(model.sectionHatch, id, libMaterial) });
    if (out?.body === undefined) return blank('sheets.empty', { empty: true });
    return win ? cropDetail(model, v, out, win) : out;
  }
  if (persp) return { ...rasterImage(r, r.cam, v.style, v.w, v.h), ratio: null };
  const ext = win || extent(model, v.src);
  if (!ext) return blank('sheets.empty', { empty: true });
  const w = win ? win.size : Math.min(2000, (ext.w * 1000) / v.scale + 1), h = win ? win.size : Math.min(2000, (ext.h * 1000) / v.scale + 1);
  return { ...rasterImage(r, frameCamera(r.cam, ext, (h * v.scale) / 1000), v.style, w, h), ratio: v.scale };
}

async function content(sheet, v) {
  const model = S.host.model;
  if (model.version !== S.version) { S.version = model.version; S.stamp++; }
  const r = resolveSource(model, v.src);
  const key = JSON.stringify([S.stamp, v.src, v.style, v.scale, v.w, v.h, r && [r.cam, r.vis, r.style], model.drawingPens, detailKey(model, sheets(), sheet, v)]);
  let c = S.cache.get(key);
  if (!c) {
    c = await makeContent(v, v.detail ? detailWindow(model, sheets(), sheet, v) : null);
    S.cache.set(key, c);
    if (S.cache.size > 60) S.cache.delete(S.cache.keys().next().value);
  }
  return c;
}

/** The page of one sheet as SVG text, its views made as needed. */
async function pageOf(sheet) {
  const { t } = S.host, sh = sheets(), views = [], ratios = [];
  for (const v of sheet.views) {
    const c = await content(sheet, v);
    const name = viewName(sheet, v);
    const scale = c.gone || c.empty ? '' : c.ratio === null ? t('sheets.nts') : scaleText(c.ratio);
    if (!c.gone && !c.empty) ratios.push(c.ratio);
    views.push({ id: v.id, x: v.x, y: v.y, w: c.w, h: c.h, body: c.body, viewBox: c.viewBox, caption: scale ? t('sheets.caption', { name, scale }) : name,
      over: c.gone || c.empty ? '' : overView(S.host.model, sh, sheet, v, t),
      low: c.gone || c.empty ? 0 : overLow(S.host.model, sh, sheet, v) });
  }
  const common = commonScale(ratios), info = S.host.info || {};
  const words = {}, at = sh.list.findIndex((s) => s.id === sheet.id) + 1;
  for (const k of ['company', 'project', 'title', 'number', 'date', 'scale', 'by', 'checked']) words[k] = t('sheets.field.' + k);
  const values = {
    project: sh.project || S.host.fileBase, company: sh.company || info.org || '', by: sh.by || info.author || '', checked: sh.checked, date: sh.date,
    title: sheet.title, number: t('sheets.number.of', { number: sheetNumber(sh, sheet), at, total: sh.list.length }),
    scale: common === 'mixed' ? t('sheets.scale.mixed') : common || (ratios.length ? t('sheets.nts') : ''),
  };
  return sheetSvg(sheet, views, { words, values, title: sheetNumber(sh, sheet), over: drawnSvg(sheet.draw, textMm(sh)) });
}

function fit() {
  const svg = S.page?.querySelector('svg'), sheet = current();
  if (!svg || !sheet) return;
  const [pw, ph] = pageMm(sheet), box = S.el.getBoundingClientRect();
  const k = Math.max(0.2, Math.min((box.width - 32) / pw, (box.height - 32) / ph));
  S.page.style.width = svg.style.width = pw * k + 'px';
  S.page.style.height = svg.style.height = ph * k + 'px';
  placeEditor(drawCtx());
}

/** Draw the chosen sheet again. Runs one after another; only the newest reaches the page. */
let chain = Promise.resolve();
function refresh() {
  const run = ++S.run;
  if (!S.el) return chain;
  S.el.dataset.busy = '1';
  chain = chain.then(async () => {
    if (run !== S.run || !S.el) return;
    const sheet = current();
    if (!sheet) { S.page.replaceChildren(); S.page.style.width = S.page.style.height = '0'; S.note.textContent = S.host.t('sheets.none'); S.note.hidden = false; delete S.el.dataset.busy; return; }
    S.note.textContent = S.host.t('sheets.working'); S.note.hidden = !!S.el.querySelector('svg');
    try {
      const svg = await pageOf(sheet);
      if (run !== S.run || !S.el) return;
      S.page.innerHTML = svg;
      S.page.dataset.sheet = sheet.id;
      fit(); mark(); drawPending(notesCtx()); drawAfterRender(drawCtx());
      S.note.hidden = true;
    } catch (e) {
      if (!S.el) return;
      S.note.textContent = S.host.t('sheets.failed', { error: e.message }); S.note.hidden = false;
    }
    delete S.el.dataset.busy;
  });
  return chain;
}

function mark() {
  // a picked note keeps its view's lines in the panel, but only the note is marked on the page
  for (const g of S.page.querySelectorAll('[data-view]')) g.classList.toggle('is-picked', g.dataset.view === S.view && !pickedNote());
  drawMark(drawCtx());
}
function choose(viewId) {
  const hadNote = !!pickedNote();   // the panel then says a note is picked, and has to be drawn again
  if (viewId !== null) { toSelect(drawCtx()); clearPick(); }
  if (S.view !== viewId || hadNote) { S.view = viewId; mark(); S.host.renderPanel(); } else mark();
}
function moveView(viewId, dx, dy) {
  const sheet = current(), v = sheet?.views.find((x) => x.id === viewId);
  if (!v) return;
  const [pw, ph] = pageMm(sheet), round = (n) => Math.round(n * 10) / 10;
  commit('sheets.undo.move', setView(sheets(), sheet.id, viewId, { x: round(Math.min(pw, Math.max(0, v.x + dx))), y: round(Math.min(ph, Math.max(0, v.y + dy))) }));
}

function pointer(ev) {
  if (ev.button !== 0 || ev.target.closest?.('.mc-sheets-cell')) return;
  S.el.focus({ preventScroll: true });
  // another sheet was chosen and its page is still being drawn: a press on the old picture is not for it
  if (S.page.dataset.sheet !== String(current()?.id ?? '')) return;
  if (notePointer(notesCtx(), ev)) return;
  if (drawPointer(drawCtx(), ev)) return;
  const g = ev.target.closest?.('[data-view]');
  if (!g) { choose(null); return; }
  ev.preventDefault();
  choose(g.dataset.view);
  const svg = S.page.querySelector('svg'), sheet = current(), k = pageMm(sheet)[0] / svg.getBoundingClientRect().width;
  const x0 = ev.clientX, y0 = ev.clientY, id = g.dataset.view, live = () => S.page.querySelector('[data-view="' + id + '"]');
  const move = (e) => live()?.setAttribute('transform', 'translate(' + (e.clientX - x0) * k + ' ' + (e.clientY - y0) * k + ')');
  const up = (e) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    if (e.type === 'pointerup' && Math.hypot(e.clientX - x0, e.clientY - y0) > 3) moveView(id, (e.clientX - x0) * k, (e.clientY - y0) * k);
    else live()?.removeAttribute('transform');
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
/** The keys that erase in 3D: Delete, Backspace and, with the Modeler keys, X. None may reach the model behind the page. */
function erases(ev) {
  if (ev.ctrlKey || ev.metaKey) return false;
  return ev.key === 'Delete' || ev.key === 'Backspace' || (S.host.settings?.keys === 'blender' && !ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'x');
}
/** Remove what is picked on the sheet, else (withView) the chosen view. One press removes one thing: a held key does no more. */
function erase(ev, withView) {
  if (ev.repeat || ev.altKey || placing(current()?.id)) return;   // a note being placed takes no key that erases
  if (!removePicked(drawCtx()) && withView) remove();
}
function keys(ev) {
  if (erases(ev)) { ev.preventDefault(); ev.stopPropagation(); erase(ev, true); return; }
  if (noteKey(notesCtx(), ev) || drawKey(drawCtx(), ev)) return;
  if (!S.view || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const step = ev.shiftKey ? 10 : 1;
  const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
  if (d) moveView(S.view, d[0], d[1]);
  else if (ev.key === 'Escape') choose(null);
  else return;
  ev.preventDefault(); ev.stopPropagation();
}
function remove() {
  const sheet = current();
  if (!sheet || !S.view) return;
  const id = S.view; S.view = null;
  commit('sheets.undo.view_delete', removeView(sheets(), sheet.id, id));
}

function newSheet() {
  const last = current();
  const r = addSheet(sheets(), last ? { size: last.size, orient: last.orient } : {});
  S.sheet = r.id; S.view = null;
  commit('sheets.undo.sheet_new', r.sheets);
}
function newView() {
  let sheet = current();
  let data = sheets();
  if (!sheet) { const r = addSheet(data, {}); data = r.sheets; S.sheet = r.id; sheet = data.list.at(-1); }
  const all = sources(), chosen = all.find((s) => s.key === pick.src) || all[0];
  // a new view goes to the next free quarter of the page
  const [pw, ph] = pageMm(sheet), n = sheet.views.length % 4;
  const r = addView(data, sheet.id, { src: chosen.src, style: pick.style, scale: pick.scale, x: Math.round(pw * (n % 2 ? 0.73 : 0.28)), y: Math.round(ph * (n > 1 ? 0.65 : 0.3)), w: Math.round(pw * 0.38), h: Math.round(ph * 0.34) });
  if (!r.id) { S.host.print(S.host.t('sheets.full')); return; }
  toSelect(drawCtx()); clearPick();   // the new view is what is chosen now
  S.view = r.id;
  commit('sheets.undo.view_new', r.sheets);
}

const exportCtx = () => ({ host: S.host, sheets, current, pageOf });

/** Every chosen sheet on its own page through the browser's print (Save as PDF is one of its printers). */
async function printSheets() {
  const chosen = S.printing ? null : chosenSheets(exportCtx());
  if (!chosen) return;
  S.printing = true;
  try {
    const box = document.createElement('div'), style = document.createElement('style');
    box.className = 'mc-sheets-print';
    let css = '';
    for (const [i, sheet] of chosen.entries()) {
      const [pw, ph] = pageMm(sheet), page = document.createElement('div');
      page.innerHTML = await pageOf(sheet);
      page.style.cssText = 'page:mcsheet' + i + ';width:' + pw + 'mm;height:' + (ph - 0.5) + 'mm;overflow:hidden';
      css += '@page mcsheet' + i + '{size:' + pw + 'mm ' + ph + 'mm;margin:0}';   // i18n-ignore: CSS
      box.append(page);
    }
    style.textContent = css;
    document.body.append(style, box);
    document.body.classList.add('mc-printing-sheets');
    const done = () => { box.remove(); style.remove(); document.body.classList.remove('mc-printing-sheets'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  } finally { S.printing = false; }
}
async function saveSvg() {
  const sheet = current();
  if (!sheet) return;
  const svg = await pageOf(sheet);
  await S.host.download('<?xml version="1.0" encoding="UTF-8"?>\n' + svg, S.host.fileBase + '-' + sheetNumber(sheets(), sheet) + '.svg', 'image/svg+xml');
}

function enter(host) {
  S.host = host; S.cache.clear(); S.version = -1;
  S.el = host.el('div', { className: 'mc-sheets', tabindex: '0', role: 'region', 'aria-label': host.t('sheets.page'), dataset: { sheetsView: '' } });
  S.page = host.el('div', { className: 'mc-sheets-page' });
  S.note = host.el('p', { className: 'mc-sheets-note', role: 'status' });
  S.el.append(S.note, S.page);
  S.el.addEventListener('pointerdown', pointer);
  S.el.addEventListener('pointermove', (ev) => drawMove(drawCtx(), ev));
  S.el.addEventListener('keydown', keys);
  host.stage.append(S.el);
  S.ro = new ResizeObserver(fit);
  S.ro.observe(S.el);
  return true;
}
function leave() {
  dropTool(); drawReset();
  S.ro?.disconnect(); S.list?.destroy(); S.el?.remove();
  S.el = S.page = S.note = S.list = null; S.run++; S.cache.clear();
}

function panel(host, box) {
  S.host = host;
  // the panel is made anew after every change: a field being typed in, and a list or box worked with the keys, keep the focus,
  // so the next key still goes to them; after a press of the mouse on a list or box the keys are the sheet's again
  box.addEventListener('pointerdown', () => { S.byMouse = true; }, true);
  box.addEventListener('keydown', () => { S.byMouse = false; }, true);
  const on = document.activeElement, held = on?.closest?.('[data-ws-panel]') && on.matches(S.byMouse ? 'input[type=text]' : 'input, select') ? on.dataset.sh : '';
  if (held) queueMicrotask(() => {
    const again = box.querySelector('[data-sh="' + held + '"]');
    again?.focus({ preventScroll: true });
    if (again?.type === 'text') again.setSelectionRange(again.value.length, again.value.length);
  });
  const { el, t } = host, sh = sheets(), sheet = current();
  if (sheet) S.sheet = sheet.id;
  onSheet(sheet ? host.model.uid + ' ' + sheet.id : null);
  if (S.view && !sheet?.views.some((v) => v.id === S.view)) S.view = null;
  const button = (key, label, fn, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { sh: key }, onclick: fn }, label);
  const sel = (key, items, value, fn) => {
    const s = el('select', { className: 'mc-select', dataset: { sh: key } }, ...items.map(([v, label]) => el('option', { value: v }, label)));
    s.value = value;
    if (fn) s.addEventListener('change', () => fn(s.value));
    return s;
  };
  const input = (key, value, fn, attrs = {}) => {
    const i = el('input', { type: 'text', className: 'mc-input', dataset: { sh: key }, value: String(value), ...attrs });
    i.addEventListener('change', () => fn(i.value));
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } e.stopPropagation(); });
    return i;
  };
  const row = (label, control) => el('label', { className: 'mc-sheets-row' }, el('span', { className: 'k' }, label), control);
  box.append(button('new', t('sheets.new'), newSheet, 'btn-plot'));
  const ol = el('ol', { className: 'mc-sheets-list', dataset: { sh: 'list' } });
  box.append(ol);
  S.list?.destroy();
  S.list = new SheetWindow({ list: ol, estimate: () => 30, renderRow: (e) => el('li', {}, el('button', { type: 'button', className: 'mc-linkbtn', dataset: { shSheet: e.id }, 'aria-current': e.id === S.sheet ? 'true' : 'false', onclick: () => { S.sheet = e.id; S.view = null; host.renderPanel(); } }, e.label)) });
  S.list.set(sh.list.map((s) => ({ id: s.id, label: t('sheets.row', { number: sheetNumber(sh, s), name: s.title || sizeName(s.size) }) })));
  if (sheet) {
    const change = (patch) => commit('sheets.undo.sheet', setSheet(sheets(), sheet.id, patch));
    box.append(
      row(t('sheets.size'), sel('size', SHEET_SIZES.map((s) => [s, sizeName(s)]), sheet.size, (v) => change({ size: v }))),
      row(t('sheets.orient'), sel('orient', ['landscape', 'portrait'].map((o) => [o, t('sheets.orient.' + o)]), sheet.orient, (v) => change({ orient: v }))),
      row(t('sheets.block'), sel('block', BLOCKS.map((b) => [b, t('sheets.block.' + b)]), sheet.block, (v) => change({ block: v }))),
      row(t('sheets.field.title'), input('title', sheet.title, (v) => change({ title: v }))),
      row(t('sheets.field.number'), input('number', sheet.number, (v) => change({ number: v }), { placeholder: sheetNumber(sh, { ...sheet, number: '' }) })),
      button('delete', t('sheets.delete'), () => { const id = sheet.id; S.sheet = null; S.view = null; commit('sheets.undo.sheet_delete', removeSheet(sheets(), id)); }),
    );
    drawPanel(drawCtx(), box);
    box.append(el('h3', { className: 'mc-h' }, t('sheets.project.h')));
    for (const k of ['project', 'company', 'by', 'checked', 'date']) {
      box.append(row(t('sheets.field.' + k), input(k, sh[k], (v) => commit('sheets.undo.fields', setProject(sheets(), { [k]: v })), { placeholder: k === 'project' ? host.fileBase : k === 'company' ? host.info?.org || '' : k === 'by' ? host.info?.author || '' : '' })));
    }
    box.append(el('p', { className: 'mc-note' }, t('sheets.project.note')));
  }
  // add a view
  box.append(el('h3', { className: 'mc-h' }, t('sheets.views.h')));
  const all = sources();
  if (!all.some((s) => s.key === pick.src)) pick.src = all[0].key;
  box.append(
    row(t('sheets.view.of'), sel('add-src', all.map((s) => [s.key, s.label]), pick.src, (v) => { pick.src = v; host.renderPanel(); })),
    row(t('sheets.view.style'), sel('add-style', VIEW_STYLES.map((s) => [s, t('sheets.style.' + s)]), pick.style, (v) => { pick.style = v; host.renderPanel(); })),
    row(t('sheets.view.scale'), el('span', {}, '1 : ', input('add-scale', pick.scale, (v) => { const n = Number(v); if (n >= 0.01 && n <= 100000) pick.scale = n; }, { inputmode: 'decimal', size: 6 }))),
    button('add', t('sheets.view.add'), newView, 'btn-plot'),
  );
  if (sheet?.views.length) {
    box.append(el('ul', { className: 'mc-sheets-list', dataset: { sh: 'views' } }, ...sheet.views.map((v) => el('li', {}, el('button', { type: 'button', className: 'mc-linkbtn', dataset: { shView: v.id }, 'aria-current': v.id === S.view ? 'true' : 'false', onclick: () => { choose(v.id); S.el?.focus({ preventScroll: true }); } },
      t('sheets.row', { number: viewName(sheet, v), name: t('sheets.style.' + v.style) }))))));
  }
  const v = sheet?.views.find((x) => x.id === S.view);
  if (v) {
    const change = (patch) => commit('sheets.undo.view', setView(sheets(), sheet.id, v.id, patch));
    const persp = resolveSource(host.model, v.src)?.cam.persp !== false;
    const nIn = (key, value, set) => input(key, value, (x) => { const n = Number(x); if (x.trim() !== '' && Number.isFinite(n)) set(n); else host.renderPanel(); }, { inputmode: 'decimal', size: 6 });
    const key = srcKey(v.src);
    box.append(el('div', { dataset: { sh: 'picked' } },
      row(t('sheets.view.of'), sel('src', [...(all.some((s) => s.key === key) ? [] : [[key, srcName(v.src)]]), ...all.map((s) => [s.key, s.label])], key, (x) => { const s = all.find((a) => a.key === x); if (s) change({ src: s.src }); })),
      row(t('sheets.view.style'), sel('style', VIEW_STYLES.map((s) => [s, t('sheets.style.' + s)]), v.style, (x) => change({ style: x }))),
      persp ? el('p', { className: 'mc-note', dataset: { sh: 'persp' } }, t('sheets.persp.note')) : row(t('sheets.view.scale'), el('span', {}, '1 : ', nIn('scale', v.scale, (n) => change({ scale: n })))),
      row(t('sheets.view.x'), nIn('x', v.x, (n) => change({ x: n }))),
      row(t('sheets.view.y'), nIn('y', v.y, (n) => change({ y: n }))),
      persp ? row(t('sheets.view.w'), nIn('w', v.w, (n) => change({ w: n }))) : null,
      persp ? row(t('sheets.view.h'), nIn('h', v.h, (n) => change({ h: n }))) : null,
      row(t('sheets.view.caption'), input('caption', v.caption, (x) => change({ caption: x }), { placeholder: srcName(v.src) })),
      button('remove', t('sheets.view.remove'), remove)));
    viewNotesPanel(notesCtx(), box, v, persp);
  }
  if (sheet) stylePanel(notesCtx(), box);
  if (sheet) {
    exportChoice(exportCtx(), box);
    box.append(el('div', { className: 'mc-actions' }, button('pdf', t('sheets.pdf'), () => savePdf(exportCtx()), 'btn-plot'), button('print', t('sheets.print'), printSheets),
      button('dxf', t('sheets.dxf'), () => saveDxf(exportCtx())), button('svg', t('sheets.svg'), saveSvg)));
  }
  refresh();
  return t('sheets.ws.heading');
}

const G = (cmd, icon) => ({ cmd: 'sheets-' + cmd, icon, labelKey: 'sheets.ws.cmd.' + cmd, titleKey: 'sheets.ws.cmd.' + cmd + '.title' });
export const SHEETS_WS = registerWorkspace({
  id: 'sheets', labelKey: 'sheets.ws.name', icon: 'file-earmark-ruled',
  groups: [{ labelKey: 'sheets.ws.group', items: [G('new', 'file-earmark-plus'), G('view', 'window-plus'), G('print', 'printer'), G('pdf', 'file-earmark-pdf'), G('dxf', 'file-earmark-arrow-down')] },
    { labelKey: 'sheets.ws.draw', items: [G('select', 'cursor'), G('line', 'slash-lg'), G('arc', 'bezier2'), G('table', 'table')] }],
  enter,
  exit() { leave(); },
  command(cmd) {
    const tool = cmd.slice('sheets-'.length);
    if (TOOLS.includes(tool)) setTool(drawCtx(), tool);
    else if (cmd === 'sheets-new') newSheet(); else if (cmd === 'sheets-view') newView(); else if (cmd === 'sheets-print') printSheets(); else if (cmd === 'sheets-pdf') savePdf(exportCtx()); else if (cmd === 'sheets-dxf') saveDxf(exportCtx()); else return false;
    return true;
  },
  // Keys pressed while the focus is not on the page (after a toolbar button it is on the 3D view behind it): what erases stays
  // on the sheet, and Esc, Enter and the arrows go to the sheet when it uses them
  keydown(ev) {
    if (erases(ev)) { erase(ev, false); return true; }
    if (ev.key === 'Enter' && ev.target.closest?.('button, a, summary')) return false;   // Enter presses the focused button
    return noteKey(notesCtx(), ev) || drawKey(drawCtx(), ev);
  },
  renderPanel(host, box) { return panel(host, box); },
  toolState(cmd) {
    const tool = cmd.slice('sheets-'.length);
    if (TOOLS.includes(tool)) return { ok: !!sheets().list.length, why: '', pressed: !!sheets().list.length && currentTool() === tool };
    return ['sheets-print', 'sheets-pdf', 'sheets-dxf'].includes(cmd) && !sheets().list.length ? { ok: false, why: '' } : { ok: true };
  },
});
