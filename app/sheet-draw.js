/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: SVG markup and file keys; every word on the page comes from the caller. */
/**
 * sheet-draw.js: the lines, arcs and tables drawn on a sheet's page: their shapes, snapping, picking, table editing and SVG.
 * DOM-free. Page millimeters, y down, 64-bit. What the file keeps of them is sheet-draw-data.js.
 */
import { CAP } from './annoscale.js';
import { cellText, MAX_COLS, MAX_ROWS, MIN_COL, MAX_COL, MIN_ROW, MAX_ROW } from './sheet-draw-data.js';

export { DRAW_KINDS, PENS, DEFAULT_PEN, MAX_DRAWN, MAX_ROWS, MAX_COLS, cleanDraw, nextDrawId, flat } from './sheet-draw-data.js';

/** A dashed line: dash and gap in mm. */
export const DASH = [3, 1.5];
/** How near to level, upright or 45 degrees a line is taken as that. */
export const ANGLE_SNAP = (5 * Math.PI) / 180;
const PAD = 1.2;   // table text from the cell's side, mm
const TAU = Math.PI * 2;
const r3 = (v) => Math.round(v * 1000) / 1000 || 0;
const f = (v) => String(r3(v));
const exact = (v) => String(+v.toPrecision(12));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const turn = (a) => ((a % TAU) + TAU) % TAU;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---- arcs ----
/**
 * The circle arc from a through m to b: { cx, cy, r, a0, sweep } (radians in page axes, so a positive sweep turns clockwise on
 * screen), or null when the three points make no arc.
 */
export function arcOf(a, m, b) {
  const d = 2 * (a[0] * (m[1] - b[1]) + m[0] * (b[1] - a[1]) + b[0] * (a[1] - m[1]));
  if (Math.abs(d) < 1e-9) return null;
  const sq = (p) => p[0] * p[0] + p[1] * p[1];
  const cx = (sq(a) * (m[1] - b[1]) + sq(m) * (b[1] - a[1]) + sq(b) * (a[1] - m[1])) / d;
  const cy = (sq(a) * (b[0] - m[0]) + sq(m) * (a[0] - b[0]) + sq(b) * (m[0] - a[0])) / d;
  const r = dist(a, [cx, cy]);
  if (!(r > 0.01 && r < 1e6)) return null;
  const angle = (p) => Math.atan2(p[1] - cy, p[0] - cx);
  const a0 = angle(a), toM = turn(angle(m) - a0), toB = turn(angle(b) - a0);
  // the way round that meets m before b
  return { cx, cy, r, a0, sweep: toM <= toB ? toB : toB - TAU };
}
/** The point a part t (0..1) of the way along the arc. */
export const arcPoint = (arc, t) => [arc.cx + arc.r * Math.cos(arc.a0 + arc.sweep * t), arc.cy + arc.r * Math.sin(arc.a0 + arc.sweep * t)];
/** The arc as SVG path words: one elliptical-arc command, a true arc. */
export function arcPath(arc) {
  const a = arcPoint(arc, 0), b = arcPoint(arc, 1);
  return 'M' + f(a[0]) + ' ' + f(a[1]) + 'A' + f(arc.r) + ' ' + f(arc.r) + ' 0 ' + (Math.abs(arc.sweep) > Math.PI ? 1 : 0) + ' ' + (arc.sweep > 0 ? 1 : 0) + ' ' + f(b[0]) + ' ' + f(b[1]);
}

// ---- tables ----
export const tableSize = (t) => [t.cols.reduce((s, w) => s + w, 0), t.rows.reduce((s, h) => s + h, 0)];
/** The box of a cell: [x, y, w, h]. */
export function cellRect(t, r, c) {
  const x = t.cols.slice(0, c).reduce((s, w) => s + w, t.x), y = t.rows.slice(0, r).reduce((s, h) => s + h, t.y);
  return [x, y, t.cols[c], t.rows[r]];
}
/** The cell under p: { r, c }, or null outside the table. */
export function cellAt(t, [px, py]) {
  const find = (list, from, v) => { let at = from; for (let i = 0; i < list.length; i++) { if (v >= at && v <= at + list[i]) return i; at += list[i]; } return -1; };
  const c = find(t.cols, t.x, px), r = find(t.rows, t.y, py);
  return r < 0 || c < 0 ? null : { r, c };
}
/**
 * The inner or outer border under p that drags a size: { col } (the right side of that column) or { row } (the bottom). A border
 * takes at most a fifth of its column or row, so the inside of a small cell still moves the table.
 */
export function borderAt(t, [px, py], tol = 1) {
  const [w, h] = tableSize(t);
  if (px < t.x - tol || px > t.x + w + tol || py < t.y - tol || py > t.y + h + tol) return null;
  let x = t.x, y = t.y;
  for (let c = 0; c < t.cols.length; c++) { x += t.cols[c]; if (Math.abs(px - x) <= Math.min(tol, t.cols[c] / 5)) return { col: c }; }
  for (let r = 0; r < t.rows.length; r++) { y += t.rows[r]; if (Math.abs(py - y) <= Math.min(tol, t.rows[r] / 5)) return { row: r }; }
  return null;
}
/** A table with empty cells, its top left corner at (x, y). */
export function newTable(x, y, rows = 4, cols = 3) {
  return { kind: 'table', x: r3(x), y: r3(y), cols: Array(cols).fill(30), rows: Array(rows).fill(7), cells: Array.from({ length: rows }, () => Array(cols).fill('')), pen: 0.25 };
}
/**
 * Cells from text as a spreadsheet copies it: a tab between cells, a line break between rows, and double quotes around a cell
 * that holds either. → [[string]]
 */
export function parseCells(text) {
  const s = String(text ?? '').replace(/\r\n?/g, '\n'), rows = [[]];
  let field = '', i = 0;
  const push = () => { rows[rows.length - 1].push(cellText(field.replace(/\n/g, ' '))); field = ''; };
  while (i < s.length) {
    if (field === '' && s[i] === '"') {
      let j = i + 1, word = '';
      for (; j < s.length; j++) {
        if (s[j] !== '"') word += s[j];
        else if (s[j + 1] === '"') { word += '"'; j++; } else break;
      }
      // a quoted cell ends at its quote; else the quote is part of the words
      if (s[j] === '"' && (j + 1 === s.length || s[j + 1] === '\t' || s[j + 1] === '\n')) { field = word; i = j + 1; continue; }
    }
    if (s[i] === '\t') push();
    else if (s[i] === '\n') { push(); rows.push([]); } else field += s[i];
    i++;
  }
  push();
  const last = rows[rows.length - 1];
  if (rows.length > 1 && last.length === 1 && last[0] === '') rows.pop();   // the line break a copy ends with
  return rows;
}
/** The block of cells put in from (r, c) on; the table grows rows and columns as far as it needs. */
export function pasteCells(t, r, c, block) {
  const rows = t.rows.slice(), cols = t.cols.slice(), cells = t.cells.map((line) => line.slice());
  // a spread over every pasted line would overflow the stack on a very long paste
  const wide = block.reduce((n, line) => Math.max(n, line.length), 1);
  const needRows = Math.min(MAX_ROWS, r + block.length), needCols = Math.min(MAX_COLS, c + wide);
  while (cols.length < needCols) { cols.push(cols[cols.length - 1]); for (const line of cells) line.push(''); }
  while (rows.length < needRows) { rows.push(rows[rows.length - 1]); cells.push(cols.map(() => '')); }
  block.forEach((line, i) => line.forEach((v, j) => { if (r + i < rows.length && c + j < cols.length) cells[r + i][c + j] = cellText(v); }));
  return { ...t, rows, cols, cells };
}
/** A new empty row before row `at` (rows.length = at the end), as high as the row above it. */
export function insertRow(t, at) {
  if (t.rows.length >= MAX_ROWS) return t;
  const i = clamp(at, 0, t.rows.length);
  return { ...t, rows: [...t.rows.slice(0, i), t.rows[Math.max(0, i - 1)], ...t.rows.slice(i)], cells: [...t.cells.slice(0, i), t.cols.map(() => ''), ...t.cells.slice(i)] };
}
export function removeRow(t, at) {
  if (t.rows.length <= 1 || at < 0 || at >= t.rows.length) return t;
  return { ...t, rows: t.rows.filter((_, i) => i !== at), cells: t.cells.filter((_, i) => i !== at) };
}
export function insertCol(t, at) {
  if (t.cols.length >= MAX_COLS) return t;
  const i = clamp(at, 0, t.cols.length);
  return { ...t, cols: [...t.cols.slice(0, i), t.cols[Math.max(0, i - 1)], ...t.cols.slice(i)], cells: t.cells.map((line) => [...line.slice(0, i), '', ...line.slice(i)]) };
}
export function removeCol(t, at) {
  if (t.cols.length <= 1 || at < 0 || at >= t.cols.length) return t;
  return { ...t, cols: t.cols.filter((_, i) => i !== at), cells: t.cells.map((line) => line.filter((_, i) => i !== at)) };
}
/** One column width or row height in mm, kept within bounds. which = { col } or { row }. */
export function sizeTable(t, which, mm) {
  if (which.col !== undefined) return { ...t, cols: t.cols.map((w, i) => (i === which.col ? r3(clamp(mm, MIN_COL, MAX_COL)) : w)) };
  return { ...t, rows: t.rows.map((h, i) => (i === which.row ? r3(clamp(mm, MIN_ROW, MAX_ROW)) : h)) };
}

// ---- snapping and picking ----
/** The points a click may take: the ends of lines and arcs, and the corners of tables. */
export function endsOf(items, except = null) {
  const out = [];
  for (const it of items) {
    if (it.id === except) continue;
    if (it.kind === 'table') { const [w, h] = tableSize(it); out.push([it.x, it.y], [it.x + w, it.y], [it.x, it.y + h], [it.x + w, it.y + h]); } else out.push(it.a, it.b);
  }
  return out;
}
/**
 * Where a click at p goes: an end within tol mm; else, from a start point, level, upright or 45 degrees when the line is within
 * ANGLE_SNAP of it (lock: always the nearest of them). → { p, kind: 'end' | 'angle' | '' }
 */
export function snapAt(items, p, { tol = 2, from = null, lock = false, except = null } = {}) {
  let best = null, near = tol;
  for (const e of endsOf(items, except)) { const d = dist(e, p); if (d <= near) { best = e; near = d; } }
  if (best) return { p: [best[0], best[1]], kind: 'end' };
  if (from) {
    const dx = p[0] - from[0], dy = p[1] - from[1];
    if (dx || dy) {
      const a = Math.atan2(dy, dx), q = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
      if (lock || Math.abs(a - q) <= ANGLE_SNAP) {
        const along = dx * Math.cos(q) + dy * Math.sin(q);
        return { p: [r3(from[0] + along * Math.cos(q)), r3(from[1] + along * Math.sin(q))], kind: 'angle' };
      }
    }
  }
  return { p: [r3(p[0]), r3(p[1])], kind: '' };
}
function segmentDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l, 0, 1) : 0;
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
}
/** How far p is from a drawn item, in mm; 0 inside a table. */
export function distTo(it, p) {
  if (it.kind === 'line') return segmentDist(p, it.a, it.b);
  if (it.kind === 'table') {
    const [w, h] = tableSize(it);
    return Math.hypot(Math.max(it.x - p[0], 0, p[0] - it.x - w), Math.max(it.y - p[1], 0, p[1] - it.y - h));
  }
  const arc = arcOf(it.a, it.m, it.b);
  if (!arc) return Infinity;
  const angle = Math.atan2(p[1] - arc.cy, p[0] - arc.cx), along = turn(arc.sweep > 0 ? angle - arc.a0 : arc.a0 - angle);
  return along <= Math.abs(arc.sweep) ? Math.abs(dist(p, [arc.cx, arc.cy]) - arc.r) : Math.min(dist(p, it.a), dist(p, it.b));
}
/** The topmost item of the given kinds within tol mm of p, or null. */
export function hitDraw(items, p, tol = 1.5, kinds = ['line', 'arc', 'table']) {
  for (let i = items.length - 1; i >= 0; i--) if (kinds.includes(items[i].kind) && distTo(items[i], p) <= tol) return items[i];
  return null;
}
export function moveDrawn(it, dx, dy) {
  const m = (p) => [r3(p[0] + dx), r3(p[1] + dy)];
  if (it.kind === 'table') return { ...it, x: r3(it.x + dx), y: r3(it.y + dy) };
  return { ...it, a: m(it.a), b: m(it.b), ...(it.kind === 'arc' ? { m: m(it.m) } : {}) };
}
/** moveDrawn held to a page of pw x ph mm: a move stops when the middle of the item reaches the edge, as a view's does; a middle already past it only moves back. */
export function moveOnPage(it, dx, dy, pw, ph) {
  const pts = it.kind === 'table' ? (([w, h]) => [[it.x, it.y], [it.x + w, it.y + h]])(tableSize(it)) : [it.a, it.b, ...(it.kind === 'arc' ? [it.m] : [])];
  const held = (d, i, size) => { const at = pts.map((p) => p[i]), mid = (Math.min(...at) + Math.max(...at)) / 2; return Math.min(Math.max(size - mid, 0), Math.max(Math.min(-mid, 0), d)); };
  return moveDrawn(it, held(dx, 0, pw), held(dy, 1, ph));
}

// ---- drawing ----
const stroke = (it) => ' fill="none" stroke="#000" stroke-width="' + it.pen + '" stroke-linecap="' + (it.dash ? 'butt' : 'round') + '"' + (it.dash ? ' stroke-dasharray="' + DASH.join(' ') + '"' : '');
const line = (a, b, it) => '<line x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '"' + stroke(it) + '/>';

/** About how wide words are in Helvetica, in em: capitals and digits are wider than the run of letters. */
function textEm(s) {
  let em = 0;
  for (const c of s) em += /[ijlI.,:;'|!]/.test(c) ? 0.28 : /[ frt()[\]/\\-]/.test(c) ? 0.34 : /[mMW@%]/.test(c) ? 0.87 : /[A-Z&#]/.test(c) ? 0.69 : c.codePointAt(0) > 0x2e7f ? 1 : 0.56;
  return em;
}
/** The words of one cell, squeezed when they would run over its side; textMm = capital height. */
function cellSvg(t, r, c, textMm) {
  const s = t.cells[r][c];
  if (!s) return '';
  const [x, y, w, h] = cellRect(t, r, c), size = Math.min(textMm, Math.max(0.5, h - 1)) / CAP, max = Math.max(0.5, w - 2 * PAD);
  const fit = textEm(s) * size > max ? ' textLength="' + f(max) + '" lengthAdjust="spacingAndGlyphs"' : '';
  return '<text x="' + f(x + PAD) + '" y="' + f(y + h / 2 + (size * CAP) / 2) + '" font-size="' + f(size) + '" font-family="Helvetica, Arial, sans-serif" fill="#000" stroke="none"' + fit + '>' + esc(s) + '</text>';
}
/** One drawn item as SVG in page millimeters. textMm = the capital height of table text. */
export function itemSvg(it, textMm = 2) {
  let body = '';
  if (it.kind === 'line') body = line(it.a, it.b, it);
  else if (it.kind === 'arc') {
    const arc = arcOf(it.a, it.m, it.b);
    if (!arc) return '';
    body = '<path d="' + arcPath(arc) + '" data-arc="' + [arc.cx, arc.cy, arc.r, arc.a0, arc.sweep].map(exact).join(' ') + '"' + stroke(it) + '/>';
  } else {
    const [w, h] = tableSize(it);
    body = '<rect x="' + f(it.x) + '" y="' + f(it.y) + '" width="' + f(w) + '" height="' + f(h) + '"' + stroke(it) + '/>';
    let x = it.x, y = it.y;
    for (const cw of it.cols.slice(0, -1)) { x += cw; body += line([x, it.y], [x, it.y + h], it); }
    for (const rh of it.rows.slice(0, -1)) { y += rh; body += line([it.x, y], [it.x + w, y], it); }
    it.cells.forEach((row, r) => row.forEach((_, c) => { body += cellSvg(it, r, c, textMm); }));
  }
  return '<g data-draw="' + esc(it.id) + '" data-kind="' + it.kind + '" data-pen="' + it.pen + '">' + body + '</g>';
}
export const drawnSvg = (items, textMm) => (items || []).map((it) => itemSvg(it, textMm)).join('');
