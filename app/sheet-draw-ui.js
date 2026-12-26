/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-draw-ui.js: drawing on a sheet's page with the mouse (Line, Arc, Table) and the Select tool, which picks, moves and
 * deletes what is drawn there, and notes and dimensions (views are picked by ws-sheets.js). The shapes are sheet-draw.js.
 * ctx = { host, sheets(), sheet(), el() (the scrolling box), page() (the element holding the sheet's SVG),
 *         commit(labelKey, next), view(id) (the view whose lines the panel shows; null = none) }
 */
import { setSheet, pageMm } from './sheet-model.js';
import { cleanStyle } from './sheet-note-data.js';
import { viewMap, snapPoint, anchorAt, chainGeometry, chainSvg, noteSvg } from './sheet-notes.js';
import { removeNote, dropTool } from './sheet-notes-ui.js';
import { formatLength } from './units.js';
import {
  PENS, DEFAULT_PEN, MAX_DRAWN, flat, nextDrawId, arcOf, arcPath, itemSvg, snapAt, hitDraw, moveOnPage, cellAt, cellRect, borderAt,
  newTable, tableSize, parseCells, pasteCells, insertRow, removeRow, insertCol, removeCol, sizeTable, MAX_ROWS, MAX_COLS,
} from './sheet-draw.js';

export const TOOLS = ['select', 'line', 'arc', 'table'];
const DRAFT = '#d9480f';
// pts: the points clicked for the shape in hand. chain: the lines of the chain so far, each with its ends; undone: those Undo took.
const S = { tool: 'select', pts: [], chain: [], undone: [], picked: null, cell: null, sheet: null, editor: null, last: null };
// what is drawn next is drawn with, kept for the visit
const opt = { pen: DEFAULT_PEN, dash: false };
const endChain = () => { S.pts = []; S.chain = []; S.undone = []; };

const itemsOf = (sheet) => sheet?.draw || [];
const item = (ctx, id) => itemsOf(ctx.sheet()).find((d) => d.id === id) || null;
// an id is free again once its item is deleted, so a line of the chain is known by its ends too
const isLine = (d, x) => d?.kind === 'line' && String(d.a) === String(x.a) && String(d.b) === String(x.b);
const noteOf = (ctx, id) => (ctx.sheet()?.notes || []).find((n) => n.id === id) || null;
export const textMm = (sheets) => cleanStyle(sheets.style).text;
export const currentTool = () => S.tool;
export const pickedNote = () => S.picked?.note || null;

export function drawReset() { closeEditor(); endChain(); Object.assign(S, { tool: 'select', picked: null, cell: null, last: null }); }
export function clearPick() { closeEditor(); S.picked = null; S.cell = null; }
/** Back to the Select tool, nothing half drawn (a view was chosen). */
export function toSelect(ctx) { S.tool = 'select'; endChain(); syncTool(ctx); }
/** The page follows the tool in use: its pointer, the picked mark and the half-drawn shape. */
function syncTool(ctx) {
  const el = ctx.el();
  if (el) el.dataset.drawTool = S.tool;   // not data-tool: that names the app's toolbar buttons
  drawMark(ctx);
  draft(ctx, null);
}
/** Another sheet or model is shown (key names both): nothing of the old one stays picked or half drawn. */
export function onSheet(key) { if (S.sheet !== key) { S.sheet = key; endChain(); clearPick(); } }

export function setTool(ctx, name) {
  if (!TOOLS.includes(name) || !ctx.sheet()) return;
  S.tool = name; endChain();
  dropTool();   // a note being placed is given up
  clearPick();
  ctx.view(null);
  syncTool(ctx);
  ctx.host.renderPanel();
  ctx.el()?.focus({ preventScroll: true });
}

// ---- the file ----
function commitItems(ctx, labelKey, list) {
  const sheet = ctx.sheet();
  ctx.commit(labelKey, setSheet(ctx.sheets(), sheet.id, { draw: list }));
}
const replaceItem = (ctx, labelKey, next) => commitItems(ctx, labelKey, itemsOf(ctx.sheet()).map((d) => (d.id === next.id ? next : d)));
function addItem(ctx, next) {
  const list = itemsOf(ctx.sheet());
  if (list.length >= MAX_DRAWN) { ctx.host.print(ctx.host.t('sheets.draw.full')); return null; }
  const id = nextDrawId(list);
  commitItems(ctx, 'sheets.undo.draw', [...list, { id, ...next }]);
  return id;
}
function patchNote(ctx, id, patch) {
  const sheet = ctx.sheet();
  ctx.commit('sheets.notes.undo.edit', setSheet(ctx.sheets(), sheet.id, { notes: sheet.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
}
/** Delete what is picked. → true when something was. */
export function removePicked(ctx) {
  const d = S.picked?.draw && item(ctx, S.picked.draw), n = S.picked?.note && noteOf(ctx, S.picked.note);
  clearPick();
  if (d) commitItems(ctx, 'sheets.undo.draw_delete', itemsOf(ctx.sheet()).filter((x) => x.id !== d.id));
  else if (n) {
    removeNote({ host: ctx.host, sheets: ctx.sheets, sheet: ctx.sheet, commit: ctx.commit }, n);
    ctx.view(null);   // the note's view was chosen with it: a second Delete must not take the view
  }
  return !!(d || n);
}

// ---- where the pointer is ----
function paperAt(ctx, ev) {
  const svg = ctx.page()?.querySelector('svg');
  if (!svg) return null;
  const box = svg.getBoundingClientRect(), k = pageMm(ctx.sheet())[0] / box.width;
  return { p: [(ev.clientX - box.left) * k, (ev.clientY - box.top) * k], k };
}
/** The click point of the tool in use: snapped to ends, and for a second point to level, upright or 45 degrees. */
function snapped(ctx, at, ev) {
  const from = (S.tool === 'line' || S.tool === 'arc') && S.pts.length === 1 ? S.pts[0] : null;
  return snapAt(itemsOf(ctx.sheet()), at.p, { tol: 8 * at.k, from, lock: !!from && ev.shiftKey });
}

// ---- drawing with a tool ----
function place(ctx, ev, at) {
  const [pw, ph] = pageMm(ctx.sheet());
  if (at.p[0] < 0 || at.p[0] > pw || at.p[1] < 0 || at.p[1] > ph) return;   // nothing is drawn in the margin around the page
  const { p } = snapped(ctx, at, ev);
  const same = (q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3;
  const style = { pen: opt.pen, ...(opt.dash ? { dash: true } : {}) };
  if (S.tool === 'table') {
    // the new table is picked, with the Select tool, ready to be typed in
    const list = itemsOf(ctx.sheet());
    if (list.length < MAX_DRAWN) { S.tool = 'select'; S.picked = { draw: nextDrawId(list) }; S.cell = { r: 0, c: 0 }; }
    addItem(ctx, { ...newTable(p[0], p[1]), pen: opt.pen });
  } else if (S.tool === 'line') {
    if (!S.pts.length) S.pts = [p];
    else if (same(S.pts[0])) endChain();   // a click on the start ends the chain of lines
    else {
      const a = S.pts[0]; S.pts = [p];
      const id = addItem(ctx, { kind: 'line', a, b: p, ...style });
      if (id) { S.chain.push({ id, a, b: p }); S.undone = []; }
    }
  } else if (S.pts.length < 2) {
    if (!S.pts.length || !same(S.pts[0])) S.pts.push(p);
  } else if (flat(S.pts[0], p, S.pts[1])) {
    ctx.host.print(ctx.host.t('sheets.draw.arc.flat'));
  } else {
    const [a, b] = S.pts; S.pts = [];
    addItem(ctx, { kind: 'arc', a, m: p, b, ...style });
  }
  syncTool(ctx);
  ctx.host.renderPanel();
  draft(ctx, p);
}

/** The shape being drawn, and the mark on the point a click would take. */
function draft(ctx, p, kind = '') {
  const svg = ctx.page()?.querySelector('svg');
  if (!svg) return;
  svg.querySelector('[data-draft]')?.remove();
  if (S.tool === 'select') return;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('data-draft', '');
  g.setAttribute('pointer-events', 'none');
  const add = (tag, attrs) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries({ fill: 'none', stroke: DRAFT, 'stroke-width': 0.35, ...attrs })) n.setAttribute(k, v);
    g.append(n);
  };
  const seg = (a, b) => add('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
  for (const q of S.pts) add('circle', { cx: q[0], cy: q[1], r: 0.9, fill: DRAFT });
  if (p) {
    if (S.tool === 'table') { const [w, h] = tableSize(newTable(p[0], p[1])); add('rect', { x: p[0], y: p[1], width: w, height: h }); }
    else if (S.tool === 'line' && S.pts.length) seg(S.pts[0], p);
    else if (S.tool === 'arc' && S.pts.length === 1) seg(S.pts[0], p);
    else if (S.tool === 'arc' && S.pts.length === 2) {
      const arc = flat(S.pts[0], p, S.pts[1]) ? null : arcOf(S.pts[0], p, S.pts[1]);
      if (arc) add('path', { d: arcPath(arc) }); else seg(S.pts[0], S.pts[1]);
    }
    if (kind === 'end') add('rect', { x: p[0] - 1.2, y: p[1] - 1.2, width: 2.4, height: 2.4 });
    else if (kind === 'angle') add('circle', { cx: p[0], cy: p[1], r: 1.2 });
  }
  svg.append(g);
}
export function drawMove(ctx, ev) {
  if (S.tool === 'select' || !ctx.sheet()) return;
  const at = paperAt(ctx, ev);
  if (!at) return;
  const hit = snapped(ctx, at, ev);
  draft(ctx, hit.p, hit.kind);
}

// ---- the Select tool ----
/** Follow a drag from this pointer event: live(dx, dy) as it moves (mm), then done(dx, dy) or, for a mere click, clicked(). */
function drag(ev, k, live, done, clicked) {
  const x0 = ev.clientX, y0 = ev.clientY;
  let moved = false;
  const delta = (e) => [(e.clientX - x0) * k, (e.clientY - y0) * k];
  const move = (e) => { moved = moved || Math.hypot(e.clientX - x0, e.clientY - y0) > 3; if (moved) live(...delta(e)); };
  const up = (e) => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    if (e.type === 'pointerup' && moved) done(...delta(e)); else clicked?.();
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}

function pickDrawn(ctx, ev, at, it) {
  const again = S.picked?.draw === it.id;
  const cell = it.kind === 'table' ? cellAt(it, at.p) : null;
  const twice = cell && S.last && S.last.id === it.id && S.last.r === cell.r && S.last.c === cell.c && ev.timeStamp - S.last.time < 500;
  S.last = cell ? { id: it.id, ...cell, time: ev.timeStamp } : null;
  const border = again && it.kind === 'table' ? borderAt(it, at.p, Math.max(0.5, 3 * at.k)) : null;
  closeEditor(ctx);
  S.picked = { draw: it.id };
  if (cell) S.cell = cell;
  if (!again) { S.cell = cell; ctx.view(null); ctx.host.renderPanel(); }
  const live = () => ctx.page()?.querySelector('[data-draw="' + it.id + '"]');
  // a press that does not move: the second one on a cell opens it, on a border too
  const clicked = () => { if (twice) openEditor(ctx, it.id, cell.r, cell.c); else if (again) ctx.host.renderPanel(); };
  if (border) {
    const was = border.col !== undefined ? it.cols[border.col] : it.rows[border.row];
    const sized = (dx, dy) => sizeTable(it, border, was + (border.col !== undefined ? dx : dy));
    drag(ev, at.k, (dx, dy) => { const g = live(); if (g) g.outerHTML = itemSvg(sized(dx, dy), textMm(ctx.sheets())); },
      (dx, dy) => replaceItem(ctx, 'sheets.undo.table', sized(dx, dy)), clicked);
    return;
  }
  drag(ev, at.k, (dx, dy) => live()?.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')'),
    (dx, dy) => { const now = item(ctx, it.id); if (now) replaceItem(ctx, 'sheets.undo.draw_move', moveOnPage(now, dx, dy, ...pageMm(ctx.sheet()))); }, clicked);
}

/** The words of a note moved by (dx, dy) mm: what changes in it. A callout takes the point under its new center. */
function movedNote(ctx, note, dx, dy, k) {
  const view = ctx.sheet().views.find((v) => v.id === note.view), round = (n) => Math.round(n * 10) / 10;
  const map = view && viewMap(ctx.host.model, ctx.sheets(), ctx.sheet(), view);
  if (note.kind === 'note') return { dx: round(note.dx + dx), dy: round(note.dy + dy) };
  if (!map) return null;
  if (note.kind === 'chain') { const g = chainGeometry(ctx.host.model, map, note); return { off: round(note.off + dx * g.n[0] + dy * g.n[1]) }; }
  const c = map.toPage(anchorAt(ctx.host.model, note.at));
  return { at: snapPoint(ctx.host.model, map, [c[0] + dx, c[1] + dy], 8 * k).anchor };
}
/** A note drawn as it would be after the move. */
function noteShape(ctx, note) {
  const sheet = ctx.sheet(), view = sheet.views.find((v) => v.id === note.view), model = ctx.host.model;
  const map = view && viewMap(model, ctx.sheets(), sheet, view), style = cleanStyle(ctx.sheets().style);
  if (!map) return '';
  if (note.kind === 'chain') return chainSvg(model, map, note, style, (m) => formatLength(m, model.units));
  return noteSvg(model, map, note, style);
}
function pickNote(ctx, ev, at, note) {
  const again = S.picked?.note === note.id;
  closeEditor(ctx);
  S.picked = { note: note.id }; S.cell = null;
  ctx.view(note.view);
  if (!again) ctx.host.renderPanel();
  const live = () => ctx.page()?.querySelector('[data-note="' + note.id + '"]');
  // a callout takes a point of the model only where it is dropped: looking for one on every move would be slow
  const show = note.kind === 'callout' ? (dx, dy) => live()?.setAttribute('transform', 'translate(' + dx + ' ' + dy + ')')
    : (dx, dy) => { const patch = movedNote(ctx, note, dx, dy, at.k), g = live(); if (patch && g) g.outerHTML = noteShape(ctx, { ...note, ...patch }); };
  drag(ev, at.k, show, (dx, dy) => { const patch = movedNote(ctx, note, dx, dy, at.k); if (patch) patchNote(ctx, note.id, patch); });
}

/** A press on the page. → true when a tool or the Select tool took it; false leaves it to the views. */
export function drawPointer(ctx, ev) {
  const at = ctx.sheet() && paperAt(ctx, ev);
  if (!at) return false;
  if (S.tool !== 'select') { ev.preventDefault(); place(ctx, ev, at); return true; }
  const items = itemsOf(ctx.sheet()), tol = Math.max(1, 5 * at.k);
  const noteId = ev.target.closest?.('[data-note]')?.dataset.note, note = noteId && noteOf(ctx, noteId);
  // thin lines first, then notes and dimensions, then tables, which cover a wide area
  const thin = hitDraw(items, at.p, tol, ['line', 'arc']), table = !thin && !note ? hitDraw(items, at.p, tol, ['table']) : null;
  if (thin || table) { ev.preventDefault(); pickDrawn(ctx, ev, at, thin || table); return true; }
  if (note) { ev.preventDefault(); pickNote(ctx, ev, at, note); return true; }
  if (S.picked) { clearPick(); ctx.host.renderPanel(); }
  return false;
}

/** Esc, Enter and the arrows (the keys that erase are ws-sheets.js's). → true when used. */
export function drawKey(ctx, ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return false;
  const step = ev.shiftKey ? 10 : 1;
  const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
  if (ev.key === 'Escape' && (S.pts.length || S.tool !== 'select' || S.picked)) {
    if (S.pts.length) { endChain(); draft(ctx, null); ctx.host.renderPanel(); }
    else if (S.tool !== 'select') setTool(ctx, 'select');
    else { clearPick(); ctx.view(null); ctx.host.renderPanel(); }
  } else if (ev.key === 'Enter' && S.tool === 'line' && S.pts.length) {
    endChain(); draft(ctx, null); ctx.host.renderPanel();
  } else if (S.picked && d) {
    const it = S.picked.draw && item(ctx, S.picked.draw), note = S.picked.note && noteOf(ctx, S.picked.note);
    if (it) replaceItem(ctx, 'sheets.undo.draw_move', moveOnPage(it, d[0], d[1], ...pageMm(ctx.sheet())));
    // a nudge takes a corner only when it lands on one, so it cannot fall back onto the corner it left
    else if (note) { const patch = movedNote(ctx, note, d[0], d[1], 0.05); if (patch) patchNote(ctx, note.id, patch); }
  } else return false;
  ev.preventDefault(); ev.stopPropagation();
  return true;
}

// ---- after the page is drawn again ----
/** Wider targets for the thin lines of notes (on screen only), the picked mark, and the half-drawn shape. */
export function drawAfterRender(ctx) {
  const page = ctx.page();
  if (!page) return;
  for (const n of page.querySelectorAll('[data-note] :is(line, circle, polyline, polygon, path)')) {
    const grab = n.cloneNode(false);
    for (const [k, v] of Object.entries({ fill: 'none', stroke: 'transparent', 'stroke-width': 3, 'data-grab': '' })) grab.setAttribute(k, v);
    grab.removeAttribute('stroke-dasharray');
    n.after(grab);
  }
  ctx.el().dataset.drawTool = S.tool;
  // Undo took the last line of the chain in hand, or Redo brought it back: the chain goes on from where it now ends
  while (S.chain.length && !item(ctx, S.chain.at(-1).id)) { const gone = S.chain.pop(); S.undone.push(gone); S.pts = [gone.a]; }
  while (S.undone.length && isLine(item(ctx, S.undone.at(-1).id), S.undone.at(-1))) { const back = S.undone.pop(); S.chain.push(back); S.pts = [back.b]; }
  drawMark(ctx);
  draft(ctx, null);
}
export function drawMark(ctx) {
  const page = ctx.page();
  if (!page) return;
  for (const g of page.querySelectorAll('[data-draw]')) g.classList.toggle('is-picked', g.dataset.draw === S.picked?.draw);
  for (const g of page.querySelectorAll('[data-note]')) g.classList.toggle('is-picked', g.dataset.note === S.picked?.note);
}

// ---- typing in a table ----
function closeEditor() {
  const e = S.editor;
  if (!e) return;
  S.editor = null;
  e.save?.();
  e.input.remove();
}
/** The open box over its cell, at the size the page has now. */
export function placeEditor(ctx) {
  const e = S.editor, t = e && item(ctx, e.at.id), svg = ctx.page()?.querySelector('svg');
  if (!t || !svg || e.at.r >= t.rows.length || e.at.c >= t.cols.length) return;
  const k = svg.getBoundingClientRect().width / pageMm(ctx.sheet())[0], [x, y, w, h] = cellRect(t, e.at.r, e.at.c);
  e.input.style.cssText = 'left:' + (ctx.page().offsetLeft + x * k) + 'px;top:' + (ctx.page().offsetTop + y * k) + 'px;width:' + Math.max(40, w * k) + 'px;height:' + Math.max(18, h * k) + 'px';
}
/** A box over the cell: Enter goes down, Tab goes right, a paste from a spreadsheet fills the cells from here. */
function openEditor(ctx, id, r, c) {
  closeEditor();
  const t = item(ctx, id), svg = ctx.page()?.querySelector('svg');
  if (!t || !svg || r >= t.rows.length || c >= t.cols.length) return;
  const sheetId = ctx.sheet().id;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'mc-sheets-cell';
  input.maxLength = 200;
  input.value = t.cells[r][c];
  input.setAttribute('aria-label', ctx.host.t('sheets.draw.cell', { row: r + 1, col: c + 1 }));
  const me = { input, at: { id, r, c } }, doc = ctx.host.model.uid, first = input.value;
  me.save = () => {
    me.save = null;
    if (input.value === first) return;   // nothing typed: a cell changed elsewhere meanwhile keeps that change
    const now = ctx.host.model.uid === doc && ctx.sheet()?.id === sheetId && item(ctx, id);
    if (now && now.cells[r]?.[c] !== undefined && input.value !== now.cells[r][c]) replaceItem(ctx, 'sheets.undo.table', pasteCells(now, r, c, [[input.value]]));
  };
  S.editor = me;
  S.cell = { r, c };
  placeEditor(ctx);
  input.addEventListener('pointerdown', (e) => e.stopPropagation());
  input.addEventListener('dblclick', (e) => e.stopPropagation());
  // switching to another window also blurs, with the box still the focused one: it stays open for what is copied there
  input.addEventListener('blur', () => { if (S.editor === me && document.activeElement !== input) closeEditor(); });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;   // Enter and Esc belong to the input method while it composes a word
    if (e.key === 'Escape') { e.preventDefault(); me.save = null; closeEditor(); ctx.el().focus({ preventScroll: true }); return; }
    if (e.key !== 'Enter' && e.key !== 'Tab') return;
    e.preventDefault();
    const next = e.key === 'Enter' ? [r + 1, c] : [r, c + (e.shiftKey ? -1 : 1)];
    closeEditor();
    const now = item(ctx, id);
    if (now && next[0] < now.rows.length && next[1] >= 0 && next[1] < now.cols.length) openEditor(ctx, id, next[0], next[1]);
    else ctx.el().focus({ preventScroll: true });
  });
  input.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text/plain') || '';
    if (!/[\t\n]/.test(text.replace(/\r?\n$/, ''))) return;
    e.preventDefault();
    me.save = null;
    closeEditor();
    const now = item(ctx, id);
    if (now) replaceItem(ctx, 'sheets.undo.table', pasted(ctx, now, r, c, text));
    ctx.el().focus({ preventScroll: true });
  });
  ctx.el().append(input);
  input.focus({ preventScroll: true });
  input.select();
  ctx.host.renderPanel();   // the panel's row and column buttons act on this cell
}
/** The table with a pasted block put in from (r, c); says so when part of the block does not fit. */
function pasted(ctx, t, r, c, text) {
  const block = parseCells(text);
  if (r + block.length > MAX_ROWS || block.some((line) => c + line.length > MAX_COLS)) ctx.host.print(ctx.host.t('sheets.draw.paste.cut', { rows: MAX_ROWS, cols: MAX_COLS }));
  return pasteCells(t, r, c, block);
}

// ---- the panel ----
export function drawPanel(ctx, box) {
  const { el, t } = ctx.host;
  // what was picked may be gone (Undo, or Remove in the notes list): drop the pick, and the view that came with a note
  if (S.picked && !(S.picked.draw ? item(ctx, S.picked.draw) : noteOf(ctx, S.picked.note))) {
    if (S.picked.note) ctx.view(null);
    clearPick();
  }
  // What is being typed (a cell on the page or a field here) keeps the focus through a press on any button of the panel, which
  // would otherwise be redrawn under the press; it is saved at the click, before the button acts
  const typing = () => { const on = document.activeElement; return box.contains(on) && on.matches('input[type=text]') ? on : null; };
  box.addEventListener('mousedown', (e) => { if (e.target.closest('button') && (S.editor || typing())) e.preventDefault(); });
  box.addEventListener('click', (e) => { if (e.target.closest('button')) { closeEditor(); typing()?.blur(); } }, true);
  const button = (key, label, fn, attrs = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { sh: key }, onclick: fn, ...attrs }, label);
  const row = (label, control) => el('label', { className: 'mc-sheets-row' }, el('span', { className: 'k' }, label), control);
  const number = (key, value, fn) => {
    const i = el('input', { type: 'text', className: 'mc-input', inputmode: 'decimal', size: 6, dataset: { sh: key }, value: String(value) });
    i.addEventListener('change', () => { const n = Number(i.value); if (i.value.trim() !== '' && Number.isFinite(n)) fn(n); else ctx.host.renderPanel(); });
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } e.stopPropagation(); });
    return i;
  };
  const wrap = el('div', { dataset: { sh: 'draw' } }, el('h3', { className: 'mc-h' }, t('sheets.draw.h')));
  box.append(wrap);
  wrap.append(el('div', { className: 'mc-seg', role: 'group', 'aria-label': t('sheets.draw.h') }, ...TOOLS.map((name) =>
    button('tool-' + name, t('sheets.ws.cmd.' + name), () => setTool(ctx, name), { 'aria-pressed': String(S.tool === name), title: t('sheets.ws.cmd.' + name + '.title') }))));
  const step = S.tool === 'select' ? null : S.tool === 'table' ? 'table' : S.tool + (S.pts.length + 1);
  if (step) wrap.append(el('p', { className: 'mc-note', role: 'status', dataset: { sh: 'draw-step' } }, t('sheets.draw.step.' + step)));

  const it = S.picked?.draw ? item(ctx, S.picked.draw) : null;
  // the pen and dashes of what is picked, else of what is drawn next
  const style = it || opt;
  const pen = el('select', { className: 'mc-select', dataset: { sh: 'pen' } }, ...PENS.map((w) => el('option', { value: String(w) }, String(w))));
  pen.value = String(style.pen);
  // the picked item as it is when the control is used: the panel may have been drawn before a last change to it
  const restyle = (patch) => { const now = item(ctx, it.id); if (now) { const next = { ...now, ...patch }; if (!next.dash) delete next.dash; replaceItem(ctx, 'sheets.undo.draw_style', next); } };
  // with nothing picked the panel is drawn again too: its rule then says whether the keys stay on the control or are the sheet's
  pen.addEventListener('change', () => { if (it) restyle({ pen: Number(pen.value) }); else { opt.pen = Number(pen.value); ctx.host.renderPanel(); } });
  wrap.append(row(t('sheets.draw.pen'), pen));
  if (!it || it.kind !== 'table') {
    const dash = el('input', { type: 'checkbox', dataset: { sh: 'dash' }, checked: !!style.dash });
    dash.addEventListener('change', () => { if (it) restyle({ dash: dash.checked }); else { opt.dash = dash.checked; ctx.host.renderPanel(); } });
    wrap.append(el('label', { className: 'mc-row' }, dash, el('span', {}, t('sheets.draw.dash'))));
  }
  if (S.picked?.note) wrap.append(el('p', { className: 'mc-note', dataset: { sh: 'picked-note' } }, t('sheets.draw.picked.note')));
  if (!it) return;
  wrap.append(el('p', { className: 'mc-note', role: 'status', dataset: { sh: 'picked-item' } }, t('sheets.draw.picked.' + it.kind)));
  if (it.kind === 'table') tablePanel(ctx, wrap, it, { button, row, number });
  wrap.append(button('draw-delete', t('sheets.draw.delete'), () => removePicked(ctx)));
}

function tablePanel(ctx, wrap, it, { button, row, number }) {
  const { el, t } = ctx.host;
  const r = Math.min(S.cell?.r ?? it.rows.length - 1, it.rows.length - 1), c = Math.min(S.cell?.c ?? it.cols.length - 1, it.cols.length - 1);
  // make(table) works on the table as it is when the control is used: a cell typed just before the click is in it
  const change = (make, cell) => { const now = item(ctx, it.id); if (!now) return; if (cell) S.cell = cell; replaceItem(ctx, 'sheets.undo.table', make(now)); };
  const words = el('input', { type: 'text', className: 'mc-input', maxlength: 200, dataset: { sh: 'cell' }, value: it.cells[r][c] });
  words.addEventListener('change', () => change((now) => pasteCells(now, r, c, [[words.value]]), { r, c }));
  words.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); words.blur(); } e.stopPropagation(); });
  words.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text/plain') || '';
    if (!/[\t\n]/.test(text.replace(/\r?\n$/, ''))) return;
    e.preventDefault();
    change((now) => pasted(ctx, now, r, c, text), { r, c });
  });
  const buttons = el('div', { className: 'mc-row' },
    button('row-add', t('sheets.draw.row.add'), () => change((now) => insertRow(now, r + 1), { r: r + 1, c })),
    button('row-remove', t('sheets.draw.row.remove'), () => change((now) => removeRow(now, r), { r: Math.max(0, r - 1), c })),
    button('col-add', t('sheets.draw.col.add'), () => change((now) => insertCol(now, c + 1), { r, c: c + 1 })),
    button('col-remove', t('sheets.draw.col.remove'), () => change((now) => removeCol(now, c), { r, c: Math.max(0, c - 1) })));
  buttons.style.flexWrap = 'wrap';
  wrap.append(
    row(t('sheets.draw.cell', { row: r + 1, col: c + 1 }), words),
    el('p', { className: 'mc-note' }, t('sheets.draw.cell.hint')),
    buttons,
    row(t('sheets.draw.col.w'), number('col-w', it.cols[c], (n) => change((now) => sizeTable(now, { col: c }, n), { r, c }))),
    row(t('sheets.draw.row.h'), number('row-h', it.rows[r], (n) => change((now) => sizeTable(now, { row: r }, n), { r, c }))),
  );
}
