/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-notes-ui.js: placing and editing what explains a view on a sheet (sheet-notes.js draws it): the panel lines of the Sheets
 * workspace for dimension chains, detail callouts and notes, and the clicks on the page while one is being placed.
 * ctx = { host, sheets(), sheet(), pick (the chosen view's id), page() (the element holding the sheet's SVG), commit(labelKey, next),
 *         choose(viewId) }
 */
import { addView, setSheet, setView, removeView, sheetNumber, pageMm } from './sheet-model.js';
import { formatLength } from './units.js';
import {
  AXES, ENDS, DETAIL_SCALE, MAX_POINTS, cleanStyle, nextNoteId, viewMap, snapPoint, chainOffset, callouts, calloutOf, viewSection,
  sectionCode, notesSvg, notesLow, anchorAt,
} from './sheet-notes.js';
import { extent, PAD } from './sheet-views.js';

/** The note being placed: { kind, view, sheet, pts: [{anchor, tied}] }, or null. */
let tool = null;
let noteText = '';

export function dropTool() { tool = null; }
export const placing = (sheetId) => !!tool && (sheetId === undefined || tool.sheet === sheetId);

/** The SVG drawn over one view of a sheet. */
export function overView(model, sheets, sheet, view, t) {
  return notesSvg(model, sheets, sheet, view, {
    style: cleanStyle(sheets.style), fmt: (m) => formatLength(m, model.units), numberOf: (s) => sheetNumber(sheets, s), none: t('sheets.notes.no_sheet'),
  });
}
export const overLow = (model, sheets, sheet, view) => notesLow(model, sheets, sheet, view, cleanStyle(sheets.style));
/** A view's caption when none is typed: a detail's number, a section's letter; else ''. */
export function autoName(model, sheets, sheet, view, t) {
  if (view.detail) { const c = calloutOf(sheets, sheet, view.id); return c ? t('sheets.notes.detail_name', { n: c.n }) : ''; }
  // a level cut is a plan and keeps its scene's name; an upright cut is a section and is named by its letter
  const id = viewSection(model, view), s = id === null ? null : model.sections.get(id);
  return !s || Math.abs(s.n[2]) > 0.5 ? '' : t('sheets.notes.section_name', { code: sectionCode(s.name) });
}
/** What a detail view's content depends on, besides the view itself. */
export function detailKey(model, sheets, sheet, view) {
  const c = view.detail ? calloutOf(sheets, sheet, view.id) : null;
  return c ? [anchorAt(model, c.note.at), c.note.r] : null;
}
/** The window of a detail view: { cx, cy (meters on the view plane), size (paper mm) } or null. */
export function detailWindow(model, sheets, sheet, view) {
  const map = viewMap(model, sheets, sheet, view);
  return map ? { cx: map.ext.cx, cy: map.ext.cy, size: map.w } : null;
}
/** Cut a detail's window out of the whole view's vector drawing at the detail's scale. */
export function cropDetail(model, view, full, win) {
  const e = extent(model, view.src), k = 1000 / view.scale;
  if (!e || full?.body === undefined) return full;
  const x = PAD - 0.5 + full.w / 2 + (win.cx - e.cx) * k, y = PAD - 0.5 + full.h / 2 - (win.cy - e.cy) * k;
  return { ...full, viewBox: [x - win.size / 2, y - win.size / 2, win.size, win.size], w: win.size, h: win.size };
}

// ---- placing ----
/** Paper millimeters under the pointer, and how many millimeters a screen pixel is. */
function paperAt(ctx, ev) {
  const svg = ctx.page().querySelector('svg'), box = svg.getBoundingClientRect(), k = pageMm(ctx.sheet())[0] / box.width;
  return { at: [(ev.clientX - box.left) * k, (ev.clientY - box.top) * k], k };
}
function mapOf(ctx, viewId) {
  const sheet = ctx.sheet(), view = sheet?.views.find((v) => v.id === viewId);
  return view ? viewMap(ctx.host.model, ctx.sheets(), sheet, view) : null;
}
/** The marks of the points already clicked. */
export function drawPending(ctx) {
  const svg = ctx.page()?.querySelector('svg');
  if (!svg) return;
  svg.querySelector('[data-pending]')?.remove();
  const sheet = ctx.sheet();
  if (!tool || tool.sheet !== sheet?.id) return;
  const map = mapOf(ctx, tool.view);
  if (!map) return;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('data-pending', '');
  for (const p of tool.pts) {
    const [x, y] = map.toPage(anchorAt(ctx.host.model, p.anchor)), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    for (const [k, v] of Object.entries({ cx: x, cy: y, r: 1.2, fill: p.tied ? '#d9480f' : 'none', stroke: '#d9480f', 'stroke-width': 0.4 })) c.setAttribute(k, v);
    g.append(c);
  }
  svg.append(g);
}
function addNote(ctx, note, sheets = ctx.sheets()) {
  const sheet = sheets.list.find((s) => s.id === tool.sheet);
  const next = setSheet(sheets, sheet.id, { notes: [...(sheet.notes || []), { id: nextNoteId(sheet), view: tool.view, ...note }] });
  const kind = tool.kind;
  tool = null;
  ctx.commit('sheets.notes.undo.' + kind, next);
}
export function finishChain(ctx) {
  if (tool?.kind !== 'chain') return;
  if (tool.pts.length < 2) { ctx.host.print(ctx.host.t('sheets.notes.chain_short')); return; }
  const model = ctx.host.model, map = mapOf(ctx, tool.view), pts = tool.pts.map((p) => p.anchor);
  const [a, b] = [map.toPage(anchorAt(model, pts[0])), map.toPage(anchorAt(model, pts[1]))];
  const axis = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 'x' : 'y';
  addNote(ctx, { kind: 'chain', pts, axis, off: chainOffset(map, pts, axis, model) });
}
/** A callout and, beside it, its own view at 1:10, as one undo step. */
function addCallout(ctx, at, r) {
  const sheet = ctx.sheet(), parent = sheet.views.find((v) => v.id === tool.view);
  const [pw, ph] = pageMm(sheet), size = Math.min(pw, ph) * 0.3;
  const made = addView(ctx.sheets(), sheet.id, {
    src: parent.src, style: parent.style, scale: DETAIL_SCALE, detail: true, x: Math.round(pw - size * 0.75 - 10), y: Math.round(size * 0.75 + 10),
  });
  if (!made.id) { tool = null; ctx.host.print(ctx.host.t('sheets.full')); return; }
  addNote(ctx, { kind: 'callout', at, r, target: made.id }, made.sheets);
}
/** A click on the page while placing. → true when it was used. */
export function notePointer(ctx, ev) {
  if (!tool || tool.sheet !== ctx.sheet()?.id) return false;
  ev.preventDefault();
  const map = mapOf(ctx, tool.view);
  if (!map) { tool = null; return false; }
  const { at, k } = paperAt(ctx, ev), snap = snapPoint(ctx.host.model, map, at, 8 * k);
  if (tool.kind === 'chain') {
    const last = tool.pts.at(-1), same = last && Math.hypot(...map.toPage(anchorAt(ctx.host.model, last.anchor)).map((v, i) => v - map.toPage(snap.anchor.p)[i])) < 0.3;
    if (!same && tool.pts.length < MAX_POINTS) tool.pts.push(snap);
    drawPending(ctx); ctx.host.renderPanel();
  } else if (tool.kind === 'callout') {
    if (!tool.pts.length) { tool.pts.push(snap); drawPending(ctx); ctx.host.renderPanel(); }
    else {
      const c = map.toPage(anchorAt(ctx.host.model, tool.pts[0].anchor)), r = Math.hypot(at[0] - c[0], at[1] - c[1]) / map.k;
      if (r > 0.001) addCallout(ctx, tool.pts[0].anchor, Math.round(r * 1000) / 1000);
    }
  } else if (!tool.pts.length) { tool.pts.push(snap); drawPending(ctx); ctx.host.renderPanel(); }
  else {
    const p = map.toPage(anchorAt(ctx.host.model, tool.pts[0].anchor)), round = (n) => Math.round(n * 10) / 10;
    addNote(ctx, { kind: 'note', at: tool.pts[0].anchor, dx: round(at[0] - p[0]), dy: round(at[1] - p[1]), text: noteText.trim() || ctx.host.t('sheets.notes.note_default') });
  }
  return true;
}
/** Enter finishes a chain, Esc gives up. → true when used. */
export function noteKey(ctx, ev) {
  if (!tool) return false;
  if (ev.key === 'Enter' && tool.kind === 'chain') finishChain(ctx);
  else if (ev.key === 'Escape') { tool = null; drawPending(ctx); ctx.host.renderPanel(); }
  else return false;
  ev.preventDefault(); ev.stopPropagation();
  return true;
}

// ---- the panel ----
function parts(ctx) {
  const { el, t } = ctx.host;
  const button = (key, label, fn, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { sh: key }, onclick: fn }, label);
  const input = (key, value, fn, attrs = {}) => {
    const i = el('input', { type: 'text', className: 'mc-input', dataset: { sh: key }, value: String(value), ...attrs });
    i.addEventListener('change', () => fn(i.value));
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } e.stopPropagation(); });
    return i;
  };
  const number = (key, value, set) => input(key, value, (x) => { const n = Number(x); if (x.trim() !== '' && Number.isFinite(n)) set(n); else ctx.host.renderPanel(); }, { inputmode: 'decimal', size: 6 });
  const sel = (key, items, value, fn) => {
    const s = el('select', { className: 'mc-select', dataset: { sh: key } }, ...items.map(([v, label]) => el('option', { value: v }, label)));
    s.value = value;
    s.addEventListener('change', () => fn(s.value));
    return s;
  };
  const row = (label, control) => el('label', { className: 'mc-row' }, el('span', { className: 'k' }, label), control);
  return { el, t, button, input, number, sel, row };
}
const patchNote = (ctx, id, patch) => {
  const sheet = ctx.sheet();
  ctx.commit('sheets.notes.undo.edit', setSheet(ctx.sheets(), sheet.id, { notes: (sheet.notes || []).map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
};
export function removeNote(ctx, note) {
  const sheet = ctx.sheet();
  const next = note.kind === 'callout' ? removeView(ctx.sheets(), sheet.id, note.target) : ctx.sheets();
  ctx.commit('sheets.notes.undo.delete', setSheet(next, sheet.id, { notes: (next.list.find((s) => s.id === sheet.id).notes || []).filter((n) => n.id !== note.id) }));
}

/** The lines for the chosen view. persp = the view is a perspective (nothing can be measured on it). */
export function viewNotesPanel(ctx, box, view, persp) {
  const { el, t, button, input, number, sel, row } = parts(ctx), sheet = ctx.sheet();
  const wrap = el('div', { dataset: { sh: 'notes' } }, el('h3', { className: 'mc-h' }, t('sheets.notes.h')));
  box.append(wrap);
  if (tool && (tool.view !== view.id || tool.sheet !== sheet.id)) tool = null;
  if (persp) { wrap.append(el('p', { className: 'mc-note' }, t('sheets.notes.persp'))); return; }
  const start = (kind) => () => { tool = { kind, view: view.id, sheet: sheet.id, pts: [] }; drawPending(ctx); ctx.host.renderPanel(); ctx.page()?.parentElement?.focus({ preventScroll: true }); };
  if (tool) {
    const step = tool.kind === 'chain' ? 'sheets.notes.step.chain' : 'sheets.notes.step.' + tool.kind + (tool.pts.length ? '2' : '1');
    wrap.append(el('p', { className: 'mc-note', role: 'status', dataset: { sh: 'step' } }, t(step, { n: tool.pts.length })));
    wrap.append(el('div', { className: 'mc-row' }, tool.kind === 'chain' ? button('note-finish', t('sheets.notes.finish'), () => finishChain(ctx), 'btn-plot') : null,
      button('note-cancel', t('sheets.notes.cancel'), () => { tool = null; drawPending(ctx); ctx.host.renderPanel(); })));
  } else {
    const add = el('div', { className: 'mc-row' }, button('add-chain', t('sheets.notes.add.chain'), start('chain')),
      view.detail ? null : button('add-callout', t('sheets.notes.add.callout'), start('callout')), button('add-note', t('sheets.notes.add.note'), start('note')));
    add.style.flexWrap = 'wrap';   // a narrow panel takes them on two lines
    wrap.append(add);
  }
  wrap.append(row(t('sheets.notes.text'), input('note-new-text', noteText, (v) => { noteText = v; }, { maxlength: 200 })));
  if (!view.detail) {
    const tick = el('input', { type: 'checkbox', dataset: { sh: 'marks' }, checked: view.marks !== false });
    tick.addEventListener('change', () => ctx.commit('sheets.notes.undo.edit', setView(ctx.sheets(), sheet.id, view.id, { marks: tick.checked })));
    wrap.append(el('label', { className: 'mc-row' }, tick, el('span', {}, t('sheets.notes.marks'))));
  }
  const all = callouts(ctx.sheets());
  for (const n of (sheet.notes || []).filter((x) => x.view === view.id)) {
    const label = n.kind === 'chain' ? t('sheets.notes.row.chain', { n: n.pts.length - 1 })
      : n.kind === 'callout' ? t('sheets.notes.detail_name', { n: all.find((c) => c.sheet.id === sheet.id && c.note.id === n.id)?.n ?? '' }) : t('sheets.notes.row.note');
    const fields = n.kind === 'chain' ? [row(t('sheets.notes.axis'), sel('axis-' + n.id, AXES.map((a) => [a, t('sheets.notes.axis.' + a)]), n.axis, (v) => patchNote(ctx, n.id, { axis: v }))),
      row(t('sheets.notes.off'), number('off-' + n.id, n.off, (v) => patchNote(ctx, n.id, { off: v })))]
      : n.kind === 'callout' ? [row(t('sheets.notes.radius'), number('radius-' + n.id, n.r, (v) => patchNote(ctx, n.id, { r: v })))]
        : [row(t('sheets.notes.text'), input('text-' + n.id, n.text, (v) => patchNote(ctx, n.id, { text: v }), { maxlength: 200 }))];
    wrap.append(el('div', { dataset: { shNote: n.id, kind: n.kind } }, el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), button('note-remove', t('sheets.notes.remove'), () => removeNote(ctx, n))), ...fields));
  }
}

/** Text height and line ends of every note in the set. */
export function stylePanel(ctx, box) {
  const { el, t, number, sel, row } = parts(ctx), style = cleanStyle(ctx.sheets().style);
  const set = (patch) => ctx.commit('sheets.notes.undo.style', { ...ctx.sheets(), style: cleanStyle({ ...style, ...patch }) });
  box.append(el('h3', { className: 'mc-h' }, t('sheets.notes.style.h')),
    row(t('sheets.notes.style.text'), number('style-text', style.text, (v) => set({ text: v }))),
    row(t('sheets.notes.style.end'), sel('style-end', ENDS.map((e) => [e, t('sheets.notes.end.' + e)]), style.end, (v) => set({ end: v }))),
    row(t('sheets.notes.style.size'), number('style-size', style.size, (v) => set({ size: v }))));
}
