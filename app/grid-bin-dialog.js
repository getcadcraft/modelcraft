/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grid-bin-dialog.js — Grid bin and baseplate… (0.13 MW.102; maths in grid-bin-solid.js). One <dialog>: what to make (Bin,
 * Open box, Baseplate), the fields of that kind, a Fit page (clearance and hole sizes, with Reset), a turnable grey preview,
 * a line of sizes, and for a baseplate the pieces drawn in plan. OK places each solid as its own group, one undo step.
 * Lengths are typed in the unit the app shows (parseLength), built in millimetres. Last settings kept in localStorage.
 * A bin's label: none, the fixed shelf, or a slot at the front or back with printed label plates beside the bin, one for each
 * name typed (grid-bin-solid.js labelSolid; the letters are the app's own, ctx.letterTris → triangles from z = 0 to 1). Or a
 * pocket in the outside of the front or back wall, with one plate. Or a sloped holder outside any wall (a wall and an angle),
 * with one plate. Each plate placed keeps its text and sizes (grid-label.js), so its text can be changed afterwards.
 * Finger scoops on any of a compartment's four sides, with one radius (empty = automatic).
 * A bin or open box can have a pull ridge on the outside of any wall, its height typed for each (0 = none).
 * Compartments of a bin or open box: even (across × along), or drawn from above on a grid of small cells (MW.679): drag joins
 * cells, a click splits, layouts are saved by name (grid-bin-solid.js evenLayout / joinCells / splitCell / layoutRects).
 * Dividers where you want them (MW.1705): a divider line of the picture is picked, typed (from the left or front wall, or as
 * the width of the compartment before it) or dragged; Equal puts them all back. The layout keeps shares, not lengths.
 * ctx = {root, t, units, formatLength, parseLength, cutTris, joinTris, letterTris, placeParts, say, done, edit}: edit is the
 * settings kept on a placed bin, to change that bin (no label plates are placed then).
 */
import { numberTyped, thousandsWords } from './typed-number.js';
import { el } from './ui-util.js';
import { pref as platePref } from './plate-pieces-mc.js';   // 0.14 MW.474: One piece per plate
import { textStrokes } from './strokefont.js';
import { binWord } from './grid-bin-words.js';   // MW.1705
import { binSolid, baseplateSolids, labelSolid, labelWords, pocketWords, cleanFit, evenLayout, layoutRects, joinCells, splitCell, resizeLayout, dividerCentres, moveDivider, lineHidden, equalDividers, GRID, MAX_BIN_UNITS, MAX_PLATE_UNITS, MAX_LAYOUT_CELLS, GROUP_MAX_TRIS, drawerFit, drawerMargins } from './grid-bin-solid.js';

const STORE = 'mc.gridbin.v1';
const LAYOUTS = 'mc.gridbin.layouts.v1';   // saved layouts by name, kept apart so Save layout stays even when the window is closed
const KINDS = ['bin', 'open', 'plate'];
const DEFAULTS = {
  kind: 'bin', u: 2, v: 1, n: 3, lip: true, nx: 1, ny: 1, wall: GRID.wall, divider: GRID.divider, floor: GRID.floor, scoopFront: false, scoopBack: false, scoopLeft: false, scoopRight: false, scoopRad: 0, wedgeSide: 'front', wedgeAngle: GRID.wedgeAngle, wedgeOpen: 'none', label: 'shelf', labelText: '', labelStyle: 'raised', textH: GRID.letterH, textWeight: 'regular', holes: 'none',
  ridgeF: 0, ridgeB: 0, ridgeL: 0, ridgeR: 0, ridgeOut: GRID.ridgeOut,
  layoutMode: 'even', cols: 4, rows: 3,
  openH: 30, margin: GRID.margin, plateMode: 'plain', plateFloor: GRID.plateFloor, split: false, bedW: 220, bedD: 220, tabs: true, tabGap: GRID.tabGap,
  drawerW: 370, drawerD: 290, drawerSide: 'share', mL: '', mR: '', mF: '', mB: '',
  clearance: GRID.clearance, labelGap: GRID.labelGap, magnetD: GRID.magnetD, magnetH: GRID.magnetH, screwD: GRID.screwD, screwH: GRID.screwH,
};
const LEN = ['drawerW', 'drawerD', 'wall', 'divider', 'floor', 'openH', 'margin', 'plateFloor', 'bedW', 'bedD', 'tabGap', 'clearance', 'magnetD', 'magnetH', 'screwD', 'screwH', 'textH', 'labelGap', 'ridgeF', 'ridgeB', 'ridgeL', 'ridgeR', 'ridgeOut', 'scoopRad'];
const FITKEYS = ['clearance', 'labelGap', 'magnetD', 'magnetH', 'screwD', 'screwH', 'ridgeOut'];
const SIDES = { mL: 'l', mR: 'r', mF: 'f', mB: 'b' };   // field → side of a baseplate's margin
const RIDGES = { ridgeF: 'front', ridgeB: 'back', ridgeL: 'left', ridgeR: 'right' };   // field → wall
const SCOOPS = { scoopFront: 'front', scoopBack: 'back', scoopLeft: 'left', scoopRight: 'right' };   // tick box → side
const PIECE_GAP = 15;
const LABELS = { none: 'none', shelf: 'shelf', slotFront: 'slot-front', slotBack: 'slot-back', 'pocket-front': 'pocket-front', 'pocket-back': 'pocket-back', wedge: 'wedge' };
const WEIGHTS = { thin: 0.1, regular: 0.14, bold: 0.18 };
const LABEL_GAP = 8, LABEL_ROW = 4, LABEL_COL = 8;   // label plates beside the bin: from the bin, between each other, plates in one column

export function openGridBinDialog(ctx) {
  const { root, t, units: u, formatLength, parseLength } = ctx;
  const editing = !!ctx.edit;   // MW.1705: a placed bin's own settings take the place of the last ones used
  let saved = {};
  try { saved = editing ? structuredClone(ctx.edit) : JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const S = { ...DEFAULTS, ...saved };
  if (!('label' in saved) && 'shelf' in saved) S.label = saved.shelf ? 'shelf' : 'none';   // settings kept by the shelf tick box
  delete S.shelf;
  if (saved.scoop === true && !('scoopFront' in saved)) S.scoopFront = true;   // settings kept by the one scoop tick box
  delete S.scoop;
  if (!KINDS.includes(S.kind)) S.kind = 'bin';
  if (editing && S.kind === 'plate') S.kind = 'bin';
  if (!['even', 'drawn'].includes(S.layoutMode)) S.layoutMode = 'even';
  // the drawing as last edited; on a smaller grid it is shown cut off (resizeLayout), and nothing is lost until the next edit
  let master = null;
  try { if (S.layout) { layoutRects(S.layout); master = S.layout; } } catch { master = null; }
  delete S.layout;
  S.perPlate = platePref.perPlate;   // remembered for the visit, not saved with the sizes
  let built = null, yaw = -0.6, pitch = 0.5, timer = 0, page = 'make';
  // the grid is in millimetres and its fit values need every digit (0.25, 4.65): shown in exact mm, never rounded to the display places
  const mmTxt = (v) => +(+v).toFixed(4) + ' mm';
  const f = {};
  const input = (key, extra = {}) => (f[key] = el('input', { type: 'text', className: 'mc-input', value: LEN.includes(key) ? mmTxt(S[key]) : String(S[key]), autocomplete: 'off', dataset: { gField: key, ...(key === 'labelText' ? {} : { comma: '' }) }, ...extra }));   // MW.1746: data-comma reads 2,5
  const choice = (key, items, pre) => { const s = (f[key] = el('select', { className: 'mc-select', dataset: { gField: key } }, ...items.map((k) => el('option', { value: k }, t(pre + k))))); s.value = S[key]; return s; };
  const check = (key) => { const c = (f[key] = el('input', { type: 'checkbox', dataset: { gField: key } })); c.checked = !!S[key]; return c; };
  const row = (key, label, ...kids) => (f['row.' + key] = el('div', { className: 'mc-row', dataset: { gRow: key } }, el('span', { className: 'k' }, label), ...kids));
  // i18n-ignore: CSS style text
  const head = (key, txt) => (f['row.' + key] = el('h3', { className: 'mc-h', style: 'margin:.6em 0 .2em', dataset: { gRow: key } }, txt));
  const cnt = { inputMode: 'numeric' };

  const kindSel = choice('kind', KINDS, 'gridbin.kind.');
  const holesSel = choice('holes', ['none', 'magnet', 'screw', 'both'], 'gridbin.holes.');
  const plateSel = choice('plateMode', ['plain', 'magnet', 'screw', 'both'], 'gridbin.plate.');
  const labelSel = choice('label', Object.keys(LABELS), 'gridbin.label.');
  const wedgeSel = choice('wedgeSide', ['front', 'back', 'left', 'right'], 'gridbin.wedge.');
  const openSel = choice('wedgeOpen', ['none', 'left', 'right'], 'gridbin.wedge.goes.');
  if (!openSel.value) openSel.value = 'none';
  let ownLabel = null;   // the label choice put aside while an open box offers only the sloped holder
  const styleSel = choice('labelStyle', ['raised', 'cut'], 'gridbin.letters.');
  const weightSel = choice('textWeight', Object.keys(WEIGHTS), 'gridbin.weight.');
  const prev = el('canvas', { width: 300, height: 260, className: 'mc-gridbin-prev', role: 'img', 'aria-label': t('gridbin.preview'), dataset: { gPreview: '' }, style: 'background:#f4f4f4;border:1px solid #888;touch-action:none;max-width:100%;cursor:grab' });
  const plan = el('canvas', { width: 300, height: 120, className: 'mc-gridbin-plan', role: 'img', 'aria-label': t('gridbin.plan'), dataset: { gPlan: '' }, style: 'background:#fff;border:1px solid #888;max-width:100%' });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { gLine: '' } });
  const pieces = el('p', { className: 'mc-note', role: 'status', dataset: { gPieces: '' } });
  const warn = el('p', { className: 'mc-note', role: 'status', dataset: { gWarn: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { gErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { gApply: '' } }, editing ? binWord('gridbin.edit.apply') : t('gridbin.apply'));
  if (editing) for (const o of kindSel.options) if (o.value === 'plate') o.disabled = o.hidden = true;
  const reset = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gReset: '' } }, t('gridbin.fit.reset'));
  const tabMake = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gPage: 'make' }, 'aria-pressed': 'true' }, t('gridbin.page.make'));
  const tabFit = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gPage: 'fit' }, 'aria-pressed': 'false' }, t('gridbin.page.fit'));

  /* ---------- the drawing from above ---------- */
  const modeSel = choice('layoutMode', ['even', 'drawn'], 'gridbin.layout.');
  const editor = el('canvas', { width: 300, height: 200, className: 'mc-gridbin-layout', role: 'application', tabIndex: 0, 'aria-label': t('gridbin.layout.editor'), dataset: { gEditor: '' }, style: 'background:#fff;border:1px solid #888;touch-action:none;max-width:100%;cursor:crosshair' });
  const count = el('p', { className: 'mc-note', role: 'status', dataset: { gCount: '' } });
  const resetEven = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gEven: '' } }, t('gridbin.layout.reset'));
  const savedSel = el('select', { className: 'mc-select', 'aria-label': t('gridbin.layout.saved'), dataset: { gSaved: '' } });
  const delBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gDelete: '' } }, t('gridbin.layout.delete'));
  const nameBox = el('input', { type: 'text', className: 'mc-input', maxLength: 40, autocomplete: 'off', 'aria-label': t('gridbin.layout.name'), placeholder: t('gridbin.layout.name'), dataset: { gName: '' } });
  const saveBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gSave: '' } }, t('gridbin.layout.save'));
  const layoutMsg = el('p', { className: 'mc-note', role: 'status', dataset: { gLayoutMsg: '' } });
  // MW.1705: the two lengths of the picked divider, and Equal
  const lenBox = (name, key) => el('input', { type: 'text', className: 'mc-input', autocomplete: 'off', 'aria-label': binWord(key), dataset: { [name]: '' } });
  const posBox = lenBox('gPos', 'gridbin.divider.pos.none'), widthBox = lenBox('gWidth', 'gridbin.divider.width');
  const posLabel = el('span', { className: 'k' }), posRow = el('div', { className: 'mc-row' }, posLabel, posBox);
  const widthRow = el('div', { className: 'mc-row' }, el('span', { className: 'k' }, binWord('gridbin.divider.width')), widthBox);
  const posTip = el('p', { className: 'mc-note' }, binWord('gridbin.divider.tip'));
  const posMsg = el('p', { className: 'mc-note', role: 'status', dataset: { gDividerMsg: '' } });
  const equalBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gEqual: '' } }, binWord('gridbin.divider.equal'));
  const howNote = el('p', { className: 'mc-note' }, t('gridbin.layout.how'));
  let pick = null, drag = null;   // the picked divider {axis, i}; a drag of one

  const readSaved = () => {
    try { const o = JSON.parse(localStorage.getItem(LAYOUTS) || '{}'); return new Map(o && typeof o === 'object' ? Object.entries(o) : []); } catch { return new Map(); }
  };
  const writeSaved = (map) => { try { localStorage.setItem(LAYOUTS, JSON.stringify(Object.fromEntries(map))); return true; } catch { return false; } };
  const fillSaved = (pick = '') => {
    const names = [...readSaved().keys()].sort((a, b) => a.localeCompare(b));
    savedSel.replaceChildren(el('option', { value: '' }, t(names.length ? 'gridbin.layout.choose' : 'gridbin.layout.nosaved')), ...names.map((n) => el('option', { value: n }, n)));
    savedSel.value = names.includes(pick) ? pick : '';
    delBtn.disabled = !savedSel.value;
  };
  const gridCount = (key) => Math.round(num(key));
  /** The layout on the grid typed now (throws when a count is out of range). */
  const layoutNow = () => {
    const c = gridCount('cols'), r = gridCount('rows');
    return master ? resizeLayout(master, c, r) : evenLayout(c, r);
  };
  let cur = [0, 0], anchor = null, dragging = false, byPointer = false;   // the keyboard's cell, the other end of a selection, a pointer drag; the pointer hides the keyboard's frame
  /* ---------- dividers where you want them (MW.1705) ---------- */
  /** Equal sizes with dividers to move: a bin of 2 to 144 compartments shows the picture too. */
  const evenPicture = () => {
    if (kindSel.value !== 'bin' || modeSel.value !== 'even') return false;
    const x = Number(f.nx.value), y = Number(f.ny.value);
    return Number.isInteger(x) && Number.isInteger(y) && x >= 1 && x <= MAX_LAYOUT_CELLS && y >= 1 && y <= MAX_LAYOUT_CELLS && x * y > 1;
  };
  const viewLayout = () => (modeSel.value === 'drawn' ? layoutNow() : evenLayout(Math.round(num('nx')), Math.round(num('ny'))));
  /** The inside of the bin in hand, mm: {x, y, wall, div}, or null while a field cannot be read. */
  const inside = () => {
    try {
      const U = Math.round(num('u')), V = Math.round(num('v')), fit = readFit(), wall = len('wall'), div = len('divider');
      const x = GRID.pitch * U - 2 * fit.clearance - 2 * wall, y = GRID.pitch * V - 2 * fit.clearance - 2 * wall;
      return U >= 1 && U <= MAX_BIN_UNITS && V >= 1 && V <= MAX_BIN_UNITS && wall > 0 && div > 0 && x > 0 && y > 0 ? { x, y, wall, div } : null;
    } catch { return null; }
  };
  /** The dividers there are, in Tab order: across from the left, then along from the front. A line with no wall is left out. */
  const lines = (lay) => [...Array.from({ length: lay.cols - 1 }, (_, i) => ({ axis: 'x', i })), ...Array.from({ length: lay.rows - 1 }, (_, i) => ({ axis: 'y', i: lay.rows - 2 - i }))]
    .filter((l) => !lineHidden(lay, l.axis, l.i));
  const same = (a, b) => !!a && !!b && a.axis === b.axis && a.i === b.i;
  /** The edges of the picture's cells, 0 to 1: a moved axis at its divider places, an even one in equal steps. */
  const edges = (lay, axis) => {
    const n = axis === 'y' ? lay.rows : lay.cols, list = axis === 'y' ? lay.ys : lay.xs;
    return [0, ...(list || Array.from({ length: n - 1 }, (_, i) => (i + 1) / n)), 1];
  };
  const centres = (lay, g, axis) => dividerCentres(axis === 'y' ? lay.ys : lay.xs, axis === 'y' ? lay.rows : lay.cols, g[axis], g.div);
  /** Millimetres from the left wall, or from the front wall (the list runs from the back). */
  const fromWall = (lay, g, l) => { const c = centres(lay, g, l.axis)[l.i]; return l.axis === 'x' ? c : g.y - c; };
  /** The face the compartment before divider l begins at, measured like fromWall. */
  const faceBefore = (lay, g, l) => {
    const c = centres(lay, g, l.axis);
    if (l.axis === 'x') return l.i ? c[l.i - 1] + g.div / 2 : 0;
    return l.i < lay.rows - 2 ? g.y - c[l.i + 1] + g.div / 2 : 0;
  };
  const fmt = (mm) => formatLength(mm / 1000, u);
  const setBox = (box, text) => {
    if (document.activeElement === box && box.value !== (box.dataset.shown ?? '')) return;   // being typed in
    box.value = text; box.dataset.shown = text;
  };
  const showDivider = (lay, g) => {
    const all = lay ? lines(lay) : [], have = all.length > 0 && !!g;
    if (pick && !all.some((l) => same(l, pick))) pick = null;
    posRow.hidden = widthRow.hidden = posTip.hidden = !have;
    equalBtn.disabled = !(modeSel.value === 'drawn' && lay && (lay.xs || lay.ys));
    posLabel.textContent = binWord('gridbin.divider.pos.' + (pick ? pick.axis : 'none'));
    posBox.setAttribute('aria-label', posLabel.textContent);
    setBox(posBox, have && pick ? fmt(fromWall(lay, g, pick)) : '');
    setBox(widthBox, have && pick ? fmt(fromWall(lay, g, pick) - g.div / 2 - faceBefore(lay, g, pick)) : '');
  };
  /** Put the picked (or dragged) divider at `d` mm from its wall, counted from the layout `base`. */
  const place = (base, g, l, d) => {
    const r = moveDivider(base, l.axis, l.i, l.axis === 'x' ? d : g.y - d, g[l.axis], g.div, 2 * g.wall);
    if (r.pos === null) return;
    const moved = Math.abs(r.pos - centres(base, g, l.axis)[l.i]) > 1e-6, notes = [];
    if (r.limit) notes.push(binWord('gridbin.divider.limit', { min: fmt(2 * g.wall) }));
    if (moved) {
      if (modeSel.value === 'even') { modeSel.value = 'drawn'; f.cols.value = String(base.cols); f.rows.value = String(base.rows); anchor = null; posMsg.dataset.converted = '1'; }
      master = r.layout; savedSel.value = ''; delBtn.disabled = true; layoutMsg.textContent = '';
    }
    if (posMsg.dataset.converted) notes.push(binWord('gridbin.divider.converted'));
    posMsg.textContent = notes.join(' ');
  };
  /** A length typed in one of the two boxes (the same reader as every length of this window). */
  const commit = (box) => {
    if (!pick || box.value === (box.dataset.shown ?? '')) return;
    const g = inside(); if (!g) return;
    let lay; try { lay = viewLayout(); } catch { return; }
    const v = parseLength(box.value, u);
    box.dataset.shown = box.value;
    if (v === null || !(v >= 0)) { posMsg.textContent = binWord('gridbin.divider.bad'); box.value = ''; box.dataset.shown = ''; showDivider(lay, g); return; }
    const mm = Math.round(v * 1e9) / 1e6;
    delete posMsg.dataset.converted;
    place(lay, g, pick, box === posBox ? mm : faceBefore(lay, g, pick) + mm + g.div / 2);
    box.value = box.dataset.shown = '';   // written again from the layout, also when the box keeps the focus
    refresh();
  };
  const choose = (l) => { pick = l; posBox.value = posBox.dataset.shown = ''; widthBox.value = widthBox.dataset.shown = ''; drawEditor(); };
  for (const box of [posBox, widthBox]) {
    box.addEventListener('change', () => commit(box));
    box.addEventListener('focus', () => {
      if (pick) return;
      let lay; try { lay = viewLayout(); } catch { return; }
      const first = lines(lay)[0];
      if (first) { choose(first); box.select(); }   // typing replaces what was just written in
    });
    box.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); commit(box); box.select(); return; }
      if (ev.key !== 'Tab') return;
      // Tab goes box to box and on to the next divider, so a whole layout is typed without the mouse
      commit(box);
      let lay; try { lay = viewLayout(); } catch { return; }
      const all = lines(lay), at = all.findIndex((l) => same(l, pick)), step = ev.shiftKey ? -1 : 1;
      if (at < 0 || (ev.shiftKey ? box !== posBox : box !== widthBox) || !all[at + step]) return;
      ev.preventDefault(); choose(all[at + step]);
      const to = ev.shiftKey ? widthBox : posBox; to.focus(); to.select();
    });
  }
  /** The drawing: the inside of the bin seen from above, the back at the top; each compartment with its number. */
  const geo = () => {
    let lay;
    try { lay = viewLayout(); } catch { return null; }
    const units = (k) => { const v = Number(f[k].value); return v >= 1 && v <= MAX_BIN_UNITS ? v : 1; };
    const W = 300, H = Math.round(Math.max(90, Math.min(260, (W * units('v')) / units('u'))));
    const ex = edges(lay, 'x'), ey = edges(lay, 'y');
    return { lay, W, H, X: (i) => 4 + ex[i] * (W - 8), Y: (i) => 4 + ey[i] * (H - 8) };
  };
  const drawEditor = () => {
    const G2 = geo(), g = editor.getContext('2d');
    if (!G2) { g.clearRect(0, 0, editor.width, editor.height); count.textContent = ''; showDivider(null, null); return; }
    const { lay, W, H, X, Y } = G2;
    if (editor.width !== W) editor.width = W;
    if (editor.height !== H) editor.height = H;
    g.clearRect(0, 0, W, H);
    cur = [Math.min(cur[0], lay.cols - 1), Math.min(cur[1], lay.rows - 1)];
    const rects = layoutRects(lay);
    g.font = '12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    rects.forEach((q, i) => {
      const x = X(q.c0), y = Y(q.r0), w = X(q.c1 + 1) - x, h = Y(q.r1 + 1) - y;
      g.fillStyle = q.c1 > q.c0 || q.r1 > q.r0 ? '#dde3f0' : '#f1f1ee';
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
      g.strokeStyle = '#333'; g.lineWidth = 1.5; g.strokeRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle = '#333'; g.fillText(String(i + 1), x + w / 2, y + h / 2);
    });
    const box = (a, b) => [X(Math.min(a[0], b[0])), Y(Math.min(a[1], b[1])), X(Math.max(a[0], b[0]) + 1) - X(Math.min(a[0], b[0])), Y(Math.max(a[1], b[1]) + 1) - Y(Math.min(a[1], b[1]))];
    if (anchor) { g.fillStyle = 'rgba(30,90,200,0.25)'; g.fillRect(...box(anchor, cur)); }
    if (document.activeElement === editor && !byPointer && modeSel.value === 'drawn') { g.strokeStyle = '#1e5ac8'; g.lineWidth = 2.5; g.strokeRect(...box(cur, cur)); }
    const inner = inside();
    showDivider(lay, inner);
    if (pick) {   // the whole grid line lights up, also where cells are joined across it
      g.strokeStyle = '#1e5ac8'; g.lineWidth = 3; g.beginPath();
      if (pick.axis === 'x') { g.moveTo(X(pick.i + 1), 2); g.lineTo(X(pick.i + 1), H - 2); } else { g.moveTo(2, Y(pick.i + 1)); g.lineTo(W - 2, Y(pick.i + 1)); }
      g.stroke();
    }
    if (drag?.moved && pick && inner) {   // the length beside the pointer
      const text = fmt(fromWall(lay, inner, pick)), tw = g.measureText(text).width + 8;
      const x = Math.max(1, Math.min(W - tw - 1, drag.at[0] + 10)), y = Math.max(1, Math.min(H - 19, drag.at[1] - 24));
      g.fillStyle = '#fff'; g.fillRect(x, y, tw, 18); g.strokeStyle = '#1e5ac8'; g.lineWidth = 1; g.strokeRect(x, y, tw, 18);
      g.fillStyle = '#111'; g.fillText(text, x + tw / 2, y + 9);
      editor.dataset.gLength = text;
    } else delete editor.dataset.gLength;
    count.textContent = t('gridbin.layout.count', { n: rects.length });
  };
  /** The pointer in the picture's own units: [x, y, units per screen pixel]. */
  const pointAt = (ev, G2) => {
    const r = editor.getBoundingClientRect(), k = G2.W / (editor.clientWidth || G2.W);
    return [(ev.clientX - r.left - editor.clientLeft) * k, ((ev.clientY - r.top - editor.clientTop) * G2.H) / (editor.clientHeight || G2.H), k];
  };
  /** The divider line under the pointer (4 screen pixels to each side), or null. */
  const lineAt = (ev) => {
    const G2 = geo(); if (!G2 || !inside()) return null;
    const [x, y, k] = pointAt(ev, G2);
    let best = null, off = 4 * k + 1e-6;
    for (const l of lines(G2.lay)) {
      const d = Math.abs(l.axis === 'x' ? x - G2.X(l.i + 1) : y - G2.Y(l.i + 1));
      if (d <= off) { best = l; off = d; }
    }
    return best;
  };
  const cellAt = (ev) => {
    const G2 = geo(); if (!G2) return null;
    const [x, y] = pointAt(ev, G2);
    const at = (v, edge, n) => { let i = 0; while (i < n - 1 && v >= edge(i + 1)) i++; return i; };
    return [at(x, G2.X, G2.lay.cols), at(y, G2.Y, G2.lay.rows)];
  };
  /** A drag of a divider: it catches at even spacing and at whole millimetres (sixteenths of an inch); Alt: no catch. */
  const dragTo = (ev) => {
    const G2 = geo(), g = inside(); if (!G2 || !g) return;
    const [x, y] = pointAt(ev, G2), l = drag.line, span = g[l.axis], px = (l.axis === 'x' ? G2.W : G2.H) - 8;
    let d = l.axis === 'x' ? ((x - 4) / px) * span : span - ((y - 4) / px) * span;
    if (!ev.altKey) {
      const even = dividerCentres(undefined, l.axis === 'x' ? drag.base.cols : drag.base.rows, span, g.div)[l.i], at = l.axis === 'x' ? even : span - even;
      const step = u === 'in' || u === 'ft-in' ? 25.4 / 16 : 1;
      d = Math.abs(d - at) * (px / span) <= 4 ? at : Math.round(d / step) * step;
    }
    drag.at = [x, y];
    if (posMsg.textContent && !posMsg.dataset.converted) posMsg.textContent = '';
    place(drag.base, g, l, d);
    drawEditor();
  };
  const edited = (next) => { master = next; savedSel.value = ''; delBtn.disabled = true; layoutMsg.textContent = ''; drawEditor(); changed(); };
  /** The end of a drag or of a keyboard selection: two different cells join, one cell alone splits its compartment. */
  const finish = (a, b) => {
    const lay = layoutNow();
    if (a[0] !== b[0] || a[1] !== b[1]) { edited(joinCells(lay, a, b)); return; }
    const id = lay.cells[a[1]][a[0]];
    if (lay.cells.flat().filter((v) => v === id).length > 1) edited(splitCell(lay, a)); else drawEditor();
  };
  editor.addEventListener('pointerdown', (ev) => {
    const at = cellAt(ev); if (!at || ev.button > 0) return;
    ev.preventDefault(); byPointer = true;
    const line = lineAt(ev);
    editor.focus(); editor.setPointerCapture(ev.pointerId);
    if (line) {
      delete posMsg.dataset.converted; posMsg.textContent = ''; anchor = null;
      drag = { line, base: viewLayout(), from: [ev.clientX, ev.clientY], moved: false, at: [0, 0] };
      choose(line); return;
    }
    if (pick) { pick = null; drawEditor(); }
    if (modeSel.value !== 'drawn') return;   // equal sizes: only the dividers are worked here
    anchor = at; cur = at; dragging = true; drawEditor();
  });
  editor.addEventListener('pointermove', (ev) => {
    if (drag) {
      if (!drag.moved && Math.hypot(ev.clientX - drag.from[0], ev.clientY - drag.from[1]) < 3) return;   // a click only picks
      drag.moved = true; dragTo(ev); changed(); return;
    }
    if (!dragging) {
      const l = lineAt(ev);
      editor.style.cursor = l ? (l.axis === 'x' ? 'col-resize' : 'row-resize') : modeSel.value === 'drawn' ? 'crosshair' : 'default';
      return;
    }
    const at = cellAt(ev); if (at) { cur = at; drawEditor(); }
  });
  editor.addEventListener('pointerup', (ev) => {
    if (drag) { const moved = drag.moved; drag = null; if (moved) refresh(); else drawEditor(); return; }
    if (!dragging) return;
    const from = anchor, to = cellAt(ev) || cur;
    dragging = false; anchor = null; cur = to;
    finish(from, to);
  });
  editor.addEventListener('pointercancel', () => { dragging = false; drag = null; anchor = null; drawEditor(); });
  editor.addEventListener('focus', () => drawEditor());
  editor.addEventListener('blur', () => { if (!dragging) { anchor = null; byPointer = false; } drawEditor(); });
  editor.addEventListener('keydown', (ev) => {
    const G2 = geo(); if (!G2 || modeSel.value !== 'drawn') return;
    if (ev.key !== 'Tab') byPointer = false;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (step) {
      if (ev.shiftKey) anchor = anchor || cur; else anchor = null;
      cur = [Math.max(0, Math.min(G2.lay.cols - 1, cur[0] + step[0])), Math.max(0, Math.min(G2.lay.rows - 1, cur[1] + step[1]))];
      drawEditor();
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      const from = anchor || cur; anchor = null; finish(from, cur);
    } else if (ev.key === 'Escape' && anchor) { anchor = null; drawEditor(); }
    else return;
    ev.preventDefault(); ev.stopPropagation();
  });
  resetEven.addEventListener('click', () => { posMsg.textContent = ''; delete posMsg.dataset.converted; try { edited(evenLayout(gridCount('cols'), gridCount('rows'))); } catch { refresh(); } });
  equalBtn.addEventListener('click', () => { posMsg.textContent = ''; delete posMsg.dataset.converted; try { edited(equalDividers(layoutNow())); } catch { refresh(); } });
  savedSel.addEventListener('change', () => {
    const name = savedSel.value;
    delBtn.disabled = !name;
    if (!name) return;
    const lay = readSaved().get(name);
    try { layoutRects(lay); } catch (e) { layoutMsg.textContent = say(e); return; }
    pick = null; posMsg.textContent = ''; delete posMsg.dataset.converted;
    master = lay; f.cols.value = String(lay.cols); f.rows.value = String(lay.rows); nameBox.value = name; layoutMsg.textContent = ''; anchor = null;
    refresh();
  });
  const saveLayout = () => {
    const name = nameBox.value.trim();
    if (!name) { layoutMsg.textContent = t('gridbin.layout.needname'); nameBox.focus(); return; }
    let lay;
    try { lay = layoutNow(); } catch (e) { layoutMsg.textContent = e.code === 'num' ? t('gridbin.err.num', { what: t('gridbin.f.' + e.what) }) : say(e); return; }
    const map = readSaved(), was = map.has(name);
    map.set(name, lay);
    if (!writeSaved(map)) { layoutMsg.textContent = t('gridbin.layout.nostore'); return; }
    fillSaved(name);
    layoutMsg.textContent = t(was ? 'gridbin.layout.replaced' : 'gridbin.layout.kept', { name });
  };
  saveBtn.addEventListener('click', saveLayout);
  nameBox.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); saveLayout(); } });   // not Make
  delBtn.addEventListener('click', () => {
    const name = savedSel.value, map = readSaved();
    if (!name || !map.delete(name)) return;
    writeSaved(map); fillSaved(); layoutMsg.textContent = t('gridbin.layout.deleted', { name });
  });

  /* ---------- a baseplate for a drawer that was measured ---------- */
  const drawerNote = el('p', { className: 'mc-note', role: 'status', dataset: { gDrawerNote: '' } });
  const fillBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gFill: '' } }, t('gridbin.drawer.fill'));
  const drawerSide = choice('drawerSide', ['share', 'one'], 'gridbin.drawer.side.');
  if (!drawerSide.value) drawerSide.value = 'share';
  const inner = (key, label, kid) => el('div', { className: 'mc-row', dataset: { gRow: key } }, el('span', { className: 'k' }, label), kid);
  // i18n-ignore: CSS style text
  f['row.drawer'] = el('details', { className: 'span', style: 'grid-column:1/-1;min-width:0', dataset: { gRow: 'drawer' } }, el('summary', {}, t('gridbin.drawer.h')),
    inner('drawerW', t('gridbin.drawer.w'), input('drawerW')), inner('drawerD', t('gridbin.drawer.d'), input('drawerD')), inner('drawerSide', t('gridbin.drawer.side'), drawerSide),
    drawerNote, el('div', { className: 'mc-row' }, fillBtn));
  const marginFields = el('span', { style: 'display:flex;flex-wrap:wrap;gap:.3em .6em;min-width:0' }, ...Object.entries(SIDES).map(([key, side]) =>   // i18n-ignore: CSS style text
    // i18n-ignore: CSS style text
    el('label', { style: 'white-space:nowrap' }, t('gridbin.margin.' + side) + ' ', input(key, { value: S[key] === '' || S[key] == null ? '' : mmTxt(S[key]), style: 'width:5.5em' }))));
  const perSide = () => Object.keys(SIDES).some((k) => f[k].value.trim() !== '');
  const readDrawer = () => {
    const mm = (k) => { const v = parseLength(f[k].value, u); return v === null || !(v > 0) ? NaN : Math.round(v * 1e9) / 1e6; };
    const w = mm('drawerW'), d = mm('drawerD');
    return Number.isFinite(w) && Number.isFinite(d) ? drawerFit(w, d, GRID.pitch, MAX_PLATE_UNITS) : null;
  };
  const showDrawer = () => {
    const fit = readDrawer(), txt = (v) => +(+v).toFixed(2);
    fillBtn.disabled = !(fit && fit.nx >= 1 && fit.ny >= 1);
    if (!fit) { drawerNote.textContent = t('gridbin.drawer.need'); return; }
    if (fillBtn.disabled) { drawerNote.textContent = t('gridbin.drawer.small', { u: GRID.pitch }); return; }
    const out = [t('gridbin.drawer.fits', { x: fit.wholeX, y: fit.wholeY, w: txt(fit.wholeX * GRID.pitch), d: txt(fit.wholeY * GRID.pitch), lx: txt(fit.leftX), ly: txt(fit.leftY) })];
    if (fit.restX > 0) out.push(t('gridbin.drawer.over.w', { max: MAX_PLATE_UNITS, mm: txt(fit.restX) }));
    if (fit.restY > 0) out.push(t('gridbin.drawer.over.d', { max: MAX_PLATE_UNITS, mm: txt(fit.restY) }));
    out.push(t('gridbin.drawer.snug'));
    drawerNote.textContent = out.join(' ');
  };
  fillBtn.addEventListener('click', () => {
    const fit = readDrawer(); if (!fit || !(fit.nx >= 1 && fit.ny >= 1)) return;
    const m = drawerMargins(fit, drawerSide.value);
    f.u.value = String(fit.nx); f.v.value = String(fit.ny);
    for (const [key, side] of Object.entries(SIDES)) f[key].value = mmTxt(m[side]);
    refresh();
  });

  let drawnOnly = [];
  const sections = [
    el('div', { className: 'mc-row', dataset: { gRow: 'pages' } }, tabMake, tabFit),
    row('kind', t('gridbin.kind'), kindSel),
    row('u', t('gridbin.u', { max: MAX_BIN_UNITS }), input('u', cnt)), row('v', t('gridbin.v', { max: MAX_BIN_UNITS }), input('v', cnt)),
    f['row.drawer'],
    row('n', t('gridbin.n'), input('n', cnt)), row('openH', t('gridbin.openh'), input('openH')),
    row('lip', t('gridbin.lip'), check('lip')),
    row('layoutMode', t('gridbin.layout'), modeSel),
    row('nx', t('gridbin.nx'), input('nx', cnt)), row('ny', t('gridbin.ny'), input('ny', cnt)),
    row('cols', t('gridbin.cols', { max: MAX_LAYOUT_CELLS }), input('cols', cnt)), row('rows', t('gridbin.rows', { max: MAX_LAYOUT_CELLS }), input('rows', cnt)),
    // i18n-ignore: CSS style text
    (f['row.layout'] = el('div', { className: 'span', dataset: { gRow: 'layout' } }, howNote, editor, count, posRow, widthRow, posTip, posMsg,
      ...(drawnOnly = [el('div', { className: 'mc-row' }, resetEven, equalBtn), el('div', { className: 'mc-row' }, savedSel, delBtn), el('div', { className: 'mc-row' }, nameBox, saveBtn), layoutMsg]))),
    row('wall', t('gridbin.wall'), input('wall')), row('divider', t('gridbin.divider'), input('divider')), row('floor', t('gridbin.floor'), input('floor')),
    // i18n-ignore: CSS style text
    row('scoop', t('gridbin.scoop.h'), el('span', { style: 'display:flex;flex-wrap:wrap;gap:.3em .6em;min-width:0' }, ...Object.entries(SCOOPS).map(([key, side]) =>
      // i18n-ignore: CSS style text
      el('label', { style: 'white-space:nowrap' }, check(key), ' ' + t('gridbin.scoop.' + side))),
      // i18n-ignore: CSS style text
      el('label', { style: 'white-space:nowrap' }, t('gridbin.scoop.radius') + ' ', input('scoopRad', { style: 'width:5.5em', placeholder: t('gridbin.scoop.auto') })))),
    (f['row.scoopnote'] = el('p', { className: 'mc-note', dataset: { gRow: 'scoopnote' } })),
    row('label', t('gridbin.label'), labelSel),
    row('wedgeSide', t('gridbin.wedge.side'), wedgeSel), row('wedgeAngle', t('gridbin.wedge.angle'), input('wedgeAngle', cnt)),
    row('wedgeOpen', t('gridbin.wedge.goes'), openSel),
    (f['row.wedgenote'] = el('p', { className: 'mc-note', dataset: { gRow: 'wedgenote' } })),
    row('labelText', t('gridbin.labeltext'), input('labelText')), row('labelStyle', t('gridbin.letters'), styleSel),
    row('textH', t('gridbin.texth'), input('textH')), row('textWeight', t('gridbin.weight'), weightSel),
    (f['row.slotnote'] = el('p', { className: 'mc-note', dataset: { gRow: 'slotnote' } }, t('gridbin.slot.note'))),
    row('holes', t('gridbin.holes'), holesSel),
    // i18n-ignore: CSS style text
    row('ridge', t('gridbin.ridge'), el('span', { style: 'display:flex;flex-wrap:wrap;gap:.3em .6em;min-width:0' }, ...Object.entries(RIDGES).map(([key, side]) =>
      // i18n-ignore: CSS style text
      el('label', { style: 'white-space:nowrap' }, t('gridbin.ridge.' + side) + ' ', input(key, { style: 'width:5.5em' }))))),
    (f['row.ridgenote'] = el('p', { className: 'mc-note', dataset: { gRow: 'ridgenote' } })),
    row('plateMode', t('gridbin.platemode'), plateSel), row('plateFloor', t('gridbin.platefloor'), input('plateFloor')),
    row('margin', t('gridbin.margin'), input('margin')), row('margins', t('gridbin.margins'), marginFields),
    row('split', t('gridbin.split'), check('split')), row('perPlate', t('ppp.label'), check('perPlate')), row('bedW', t('gridbin.bedw'), input('bedW')), row('bedD', t('gridbin.bedd'), input('bedD')),
    row('tabs', t('gridbin.tabs'), check('tabs')), row('tabGap', t('gridbin.tabgap'), input('tabGap')),
    head('h.fit', t('gridbin.h.fit')), el('p', { className: 'mc-note', dataset: { gRow: 'fitnote' } }, t('gridbin.fit.note')),
    row('clearance', t('gridbin.clearance'), input('clearance')), row('labelGap', t('gridbin.labelgap'), input('labelGap')), row('magnetD', t('gridbin.magnetd'), input('magnetD')), row('magnetH', t('gridbin.magneth'), input('magnetH')),
    row('screwD', t('gridbin.screwd'), input('screwD')), row('screwH', t('gridbin.screwh'), input('screwH')),
    row('ridgeOut', t('gridbin.ridgeout'), input('ridgeOut')),
    el('div', { className: 'mc-row', dataset: { gRow: 'resetrow' } }, reset),
  ];
  f['row.fitnote'] = sections.find((e) => e.dataset && e.dataset.gRow === 'fitnote');
  f['row.pages'] = sections[0]; f['row.resetrow'] = sections[sections.length - 1];

  if (!(Number(S.scoopRad) > 0)) f.scoopRad.value = '';   // empty = the automatic size
  const num = (key) => { const v = numberTyped(f[key].value); if (!Number.isFinite(v)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v; };
  const len = (key) => { const v = parseLength(f[key].value, u); if (v === null || !(v * 1000 >= 0)) throw Object.assign(new Error(key), { code: 'num', what: key }); return Math.round(v * 1e9) / 1e6; };
  const readFit = () => cleanFit(Object.fromEntries(FITKEYS.map((k) => [k, len(k)])));
  const read = () => {
    const kind = kindSel.value, fit = readFit();
    if (kind === 'plate') {
      const mode = plateSel.value, o = { u: Math.round(num('u')), v: Math.round(num('v')), margin: perSide() ? Object.fromEntries(Object.entries(SIDES).map(([key, side]) => [side, f[key].value.trim() === '' ? len('margin') : len(key)])) : len('margin'), fit, tabs: f.tabs.checked, tabGap: len('tabGap'), join: ctx.joinTris, cut: ctx.cutTris };
      if (mode !== 'plain') { o.floor = len('plateFloor'); o.holes = mode; }
      if (f.split.checked) o.bed = { w: len('bedW'), d: len('bedD') };
      return { kind, o };
    }
    const o = { kind, u: Math.round(num('u')), v: Math.round(num('v')), wall: len('wall'), floor: len('floor'), holes: holesSel.value, fit, join: ctx.joinTris, cut: ctx.cutTris };
    const drawn = modeSel.value === 'drawn';
    o.ridge = Object.fromEntries(Object.entries(RIDGES).map(([key, side]) => [side, f[key].value.trim() === '' ? 0 : len(key)]));   // an empty field is no ridge
    if (kind === 'bin') Object.assign(o, { n: Math.round(num('n')), lip: f.lip.checked });
    else o.height = len('openH');
    if (labelSel.value === 'wedge') Object.assign(o, { label: 'wedge-' + wedgeSel.value, wedgeAngle: num('wedgeAngle'), wedgeOpen: openSel.value });
    if (drawn) o.layout = layoutNow();
    else if (kind === 'bin') Object.assign(o, { nx: Math.round(num('nx')), ny: Math.round(num('ny')) });
    if (kind === 'bin' || drawn) {
      Object.assign(o, { divider: len('divider'), scoops: Object.fromEntries(Object.entries(SCOOPS).map(([key, side]) => [side, f[key].checked])), scoopR: f.scoopRad.value.trim() === '' ? 0 : len('scoopRad') });
      if (labelSel.value !== 'wedge') o.label = LABELS[labelSel.value];
    }
    return { kind, o };
  };
  const state = () => {
    const out = { ...S };
    for (const k of Object.keys(DEFAULTS)) {
      const e = f[k]; if (!e) continue;
      if (e.type === 'checkbox') out[k] = e.checked;
      else if ((RIDGES[k] || k === 'scoopRad') && e.value.trim() === '') out[k] = 0;
      else if (SIDES[k]) { const v = e.value.trim() === '' ? null : parseLength(e.value, u); out[k] = v !== null && v >= 0 ? Math.round(v * 1e9) / 1e6 : ''; }
      else if (LEN.includes(k)) { const v = parseLength(e.value, u); if (v !== null && v >= 0) out[k] = Math.round(v * 1e9) / 1e6; }
      else if (e.tagName === 'SELECT' || k === 'labelText') out[k] = e.value;
      else { const v = numberTyped(e.value); if (Number.isFinite(v)) out[k] = v; }
    }
    if (ownLabel !== null && out.label === 'none') out.label = ownLabel;   // an open box hid the choice; a holder picked there stays
    try { out.layout = layoutNow(); } catch { if (master) out.layout = master; }
    return out;
  };
  const saveState = () => { try { localStorage.setItem(STORE, JSON.stringify(state())); } catch { /* storage off */ } };
  const say = (e) => {
    const p = { min: e.min != null ? +(+e.min).toFixed(2) : '', max: e.max != null ? +(+e.max).toFixed(1) : '', triangles: e.triangles ?? '', limit: 100000, what: e.what ? t('gridbin.f.' + String(e.what).toLowerCase()) : '', error: e.message };
    // the outside pocket has its own sentences: what is too small (why), and one label only
    const sub = e.why ? '.' + e.why : e.pocket ? '.pocket' : '';
    return t('gridbin.err.' + (e.code || 'x') + sub, p);
  };

  /** A preview of the grey solids: painter's order, flat shading, turned with the pointer. */
  const draw = (tris) => {
    const g = prev.getContext('2d'), W = prev.width, Hh = prev.height;
    g.clearRect(0, 0, W, Hh);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const tr of tris) for (const p of tr) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const c = lo.map((v, k) => (v + hi[k]) / 2), size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), k = (Math.min(W, Hh) * 0.9) / size;
    const proj = (p) => {
      const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
      const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      return [W / 2 + x1 * k, Hh / 2 - (z * cp - y1 * sp) * k, y1 * cp + z * sp];
    };
    const L = [-0.4, -0.5, 0.75], ll = Math.hypot(...L), list = [];
    for (const tr of tris) {
      const a = proj(tr[0]), b = proj(tr[1]), d = proj(tr[2]);
      if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) continue;
      const e1 = [tr[1][0] - tr[0][0], tr[1][1] - tr[0][1], tr[1][2] - tr[0][2]], e2 = [tr[2][0] - tr[0][0], tr[2][1] - tr[0][1], tr[2][2] - tr[0][2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const lx = nx * cy - ny * sy, ly = nx * sy + ny * cy;
      const sh = Math.max(0, (lx * L[0] + (ly * cp + nz * sp) * L[1] + (-ly * sp + nz * cp) * L[2]) / ll);
      list.push([a, b, d, (a[2] + b[2] + d[2]) / 3, sh]);
    }
    list.sort((p, q) => q[3] - p[3]);
    for (const [a, b, d, , sh] of list) {
      const v = Math.round(90 + 140 * sh);
      g.fillStyle = `rgb(${v},${v},${v})`; g.strokeStyle = g.fillStyle; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill(); g.stroke();
    }
  };
  /** The pieces of a baseplate in plan, numbered. */
  const drawPlan = (parts) => {
    const g = plan.getContext('2d'), W = plan.width, Hh = plan.height;
    g.clearRect(0, 0, W, Hh);
    if (!parts) return;
    let x1 = 0, y1 = 0;
    for (const p of parts) { x1 = Math.max(x1, p.stats.hi[0]); y1 = Math.max(y1, p.stats.hi[1]); }
    const k = Math.min((W - 10) / x1, (Hh - 10) / y1);
    g.strokeStyle = '#333'; g.fillStyle = '#333'; g.font = '11px sans-serif';
    parts.forEach((p, i) => {
      const x = 5 + p.stats.lo[0] * k, y = Hh - 5 - p.stats.hi[1] * k;
      g.fillStyle = i % 2 ? '#dde' : '#eed'; g.fillRect(x, y, p.stats.width * k, p.stats.depth * k);
      g.strokeRect(x, y, p.stats.width * k, p.stats.depth * k);
      g.fillStyle = '#333'; g.fillText(String(i + 1), x + 4, y + 13);
    });
  };

  /** What to place: each solid as its own part, pieces side by side with a gap, flat on z = 0. */
  const makeParts = (b) => {
    if (b.kind !== 'plate') {
      const parts = [{ tris: b.res.tris, name: t('gridbin.name.' + b.kind), dx: 0, dy: 0, dz: 0, bin: true }], s = b.res.stats;
      const lw = Math.max(0, ...(b.labels || []).map((p) => p.stats.width)), ld = Math.max(0, ...(b.labels || []).map((p) => p.stats.depth));
      (b.labels || []).forEach((p, i) => parts.push({ tris: p.tris, name: p.words ? t('gridbin.name.label', { text: p.words }) : t('gridbin.name.blank'), label: p.keep,
        dx: s.hi[0] + LABEL_GAP + lw / 2 + Math.floor(i / LABEL_COL) * (lw + LABEL_ROW), dy: s.lo[1] + (i % LABEL_COL) * (ld + LABEL_ROW), dz: 0 }));
      return parts;
    }
    const n = b.res.length;
    return b.res.map((p, i) => ({ tris: p.tris, name: n === 1 ? t('gridbin.name.plate') : t('gridbin.name.piece', { i: i + 1, n }), dx: p.index[0] * PIECE_GAP, dy: p.index[1] * PIECE_GAP, dz: 0 }));
  };
  const build = () => {
    const { kind, o } = read();
    if (typeof ctx.cutTris !== 'function') throw Object.assign(new Error('lib'), { code: 'cut' });
    const res = kind === 'plate' ? baseplateSolids(o) : binSolid(o);
    let labels = null;
    if (kind !== 'plate' && (res.stats.slot || res.stats.pocket || res.stats.wedge)) {
      const height = len('textH'), weight = WEIGHTS[weightSel.value] || WEIGHTS.regular;
      const font = { strokes: (s, h) => textStrokes(s, { h }), solid: ctx.letterTris };
      // a drawn layout: name 1, 2, 3 … goes to compartment 1, 2, 3 … (round again when there are more names); no name at all
      // gives one blank plate of every size of slot
      const pocket = res.stats.pocket, wedge = res.stats.wedge, slot = wedge ? wedge.slot : res.stats.slot || { w: pocket.w, d: pocket.h }, sizes = slot.sizes || [[slot.w, slot.d]];
      let words;
      try { words = pocket || wedge ? pocketWords(f.labelText.value) : labelWords(f.labelText.value); } catch (e) { if (wedge && e.pocket) e.why = 'wedge'; throw e; }
      let at = words.map((_, i) => sizes[i % sizes.length]);
      if (words.length === 1 && !words[0].length) {
        at = [...new Map(sizes.map((z) => [z.map((v) => v.toFixed(3)).join('×'), z])).values()];
        words = at.map(() => []);
      }
      labels = words.map((lines, i) => {
        const size = { ...(pocket ? { pocket } : { slot: { ...slot, w: at[i][0], d: at[i][1] } }), style: styleSel.value, height, weight };
        return { ...labelSolid({ ...size, lines, font, join: ctx.joinTris, cut: ctx.cutTris }), words: lines.join(' '),
          keep: { v: 1, text: lines.join('|'), kind: pocket ? 'pocket' : wedge ? 'wedge' : 'slot', size } };   // kept on the placed plate (grid-label.js)
      });
    }
    return { kind, o, res, labels };
  };
  const refresh = () => {
    const kind = kindSel.value, plate = kind === 'plate', bin = kind === 'bin', open = kind === 'open', fitPage = page === 'fit';
    const show = (k, v) => { f['row.' + k].hidden = !v || (k !== 'pages' && k !== 'kind' ? false : false); };
    for (const k of Object.keys(f)) if (k.startsWith('row.')) f[k].hidden = true;
    const on = (...ks) => { for (const k of ks) f['row.' + k].hidden = false; };
    on('pages');
    if (fitPage) on('h.fit', 'fitnote', ...FITKEYS, 'resetrow');
    else {
      const drawn = !plate && modeSel.value === 'drawn';
      on('kind', 'u', 'v');
      if (bin) on('n', 'lip', 'layoutMode', 'wall', 'divider', 'floor', 'scoop', 'label', 'holes');
      if (open) on('openH', 'layoutMode', 'wall', 'floor', 'holes');
      if (bin || open) on('ridge');
      if (bin && !drawn) on('nx', 'ny');
      if (drawn) on('cols', 'rows', 'layout', 'divider', 'scoop', 'label');
      // an open box without a drawing has no compartments to label, but takes the sloped holder outside a wall
      const bare = open && !drawn;
      if (bare) on('label');
      for (const opt of labelSel.options) { opt.disabled = opt.hidden = bare && opt.value !== 'none' && opt.value !== 'wedge'; }
      if (bare && labelSel.selectedOptions[0]?.disabled) { ownLabel = labelSel.value; labelSel.value = 'none'; }
      else if (!bare && ownLabel !== null) { if (labelSel.value === 'none') labelSel.value = ownLabel; ownLabel = null; }
      const pocketed = labelSel.value.startsWith('pocket'), wedged = !plate && labelSel.value === 'wedge';
      if (wedged) on('wedgeSide', 'wedgeAngle', 'wedgeOpen', 'labelText', 'labelStyle', 'textH', 'textWeight');
      if ((bin || drawn) && (pocketed || labelSel.value.startsWith('slot'))) on('labelText', 'labelStyle', 'textH', 'textWeight', 'slotnote');
      f['row.slotnote'].textContent = t(pocketed ? (bin && f.lip.checked ? 'gridbin.pocket.note' : 'gridbin.pocket.note.open') : drawn ? 'gridbin.slot.note.drawn' : 'gridbin.slot.note');
      const shown = evenPicture();
      if (shown) on('layout');
      for (const e of drawnOnly) e.hidden = !drawn;
      count.hidden = !drawn;
      howNote.textContent = drawn ? t('gridbin.layout.how') : binWord('gridbin.divider.how.even');
      editor.tabIndex = drawn ? 0 : -1;
      if (drawn || shown) drawEditor();
      if (plate) { on('drawer'); showDrawer(); if (perSide()) on('margins'); on('plateMode', 'margin', 'split', 'tabs'); if (plateSel.value !== 'plain') on('plateFloor'); if (f.split.checked) on('bedW', 'bedD', 'perPlate'); if (f.tabs.checked && f.split.checked) on('tabGap'); }
    }
    void show;
    tabMake.setAttribute('aria-pressed', String(!fitPage)); tabFit.setAttribute('aria-pressed', String(fitPage));
    f.u.closest('.mc-row').querySelector('.k').textContent = t('gridbin.u', { max: plate ? MAX_PLATE_UNITS : MAX_BIN_UNITS });
    f.v.closest('.mc-row').querySelector('.k').textContent = t('gridbin.v', { max: plate ? MAX_PLATE_UNITS : MAX_BIN_UNITS });
    err.textContent = ''; warn.textContent = ''; pieces.textContent = ''; built = null; ok.disabled = true;
    try {
      const b = build();
      built = b; ok.disabled = false;
      const parts = makeParts(b);
      const sh = parts.map((p) => p.tris.map((tr) => tr.map((q) => [q[0] + p.dx, q[1] + p.dy, q[2]]))).flat();
      draw(sh);
      if (plate) {
        drawPlan(b.res);
        const all = b.res, tri = all.reduce((a, p) => a + p.stats.triangles, 0), vol = all.reduce((a, p) => a + p.stats.volume, 0);
        const wd = Math.max(...all.map((p) => p.stats.width)), dp = Math.max(...all.map((p) => p.stats.depth)), hh = Math.max(...all.map((p) => p.stats.height));
        pieces.textContent = t('gridbin.pieces', { n: all.length, w: all.map((p) => p.cells.join('×')).join(', ') });
        line.textContent = t('gridbin.size.plate', { w: mmTxt(wd), d: mmTxt(dp), h: mmTxt(hh), n: tri, v: vol.toFixed(1) }) + ' ' + t(all.some((p) => p.stats.triangles > GROUP_MAX_TRIS) ? 'gridbin.mesh' : 'gridbin.group');
        const bed = b.o.bed;
        if (bed && all.length === 1) warn.textContent = t('gridbin.warn.whole');
      } else {
        drawPlan(null);
        const s = b.res.stats;
        if (s.scoop) { on('scoopnote'); f['row.scoopnote'].textContent = t('gridbin.scoop.cut', { r: mmTxt(s.scoop.r), asked: mmTxt(s.scoop.asked) }); }
        if (s.wedge) { on('wedgenote'); const w = s.wedge; f['row.wedgenote'].textContent = t(w.open ? 'gridbin.wedge.note.' + w.open : 'gridbin.wedge.note', { out: mmTxt(+w.out.toFixed(2)), angle: w.angle, len: mmTxt(+w.slot.w.toFixed(1)) }); }
        if (s.ridges) { on('ridgenote'); f['row.ridgenote'].textContent = t('gridbin.ridge.note', { out: mmTxt(Math.max(...s.ridges.map((r) => r.out))) }); }
        line.textContent = t('gridbin.size', { w: mmTxt(s.width), d: mmTxt(s.depth), h: mmTxt(s.height), n: s.triangles, v: s.volume.toFixed(1) }) + ' ' + t(s.triangles > GROUP_MAX_TRIS ? 'gridbin.mesh' : 'gridbin.group');
        if (s.wedge?.open) line.textContent += ' ' + t('gridbin.wedge.open.' + s.wedge.open);
        if (b.labels) {
          const short = (v) => +(+v).toFixed(2) + ' mm';
          const plate = s.wedge ? s.wedge.slot : s.slot || { w: s.pocket.w, d: s.pocket.h, t: s.pocket.t };
          const mixed = (plate.sizes || []).some(([w, d]) => Math.abs(w - plate.w) > 1e-6 || Math.abs(d - plate.d) > 1e-6);
          pieces.textContent = mixed ? t('gridbin.labels.sizes', { n: b.labels.length, h: short(plate.t) }) : t('gridbin.labels', { n: b.labels.length, w: short(plate.w), d: short(plate.d), h: short(plate.t) });
          const notes = b.labels.filter((p) => p.stats.shrunk).map((p) => t('gridbin.warn.shrunk', { text: p.words, size: short(p.stats.letter) }));
          if (b.labels.some((p) => p.stats.missing)) notes.push(t('gridbin.warn.glyph'));
          if (b.labels.some((p) => p.stats.letter > 0 && (p.stats.letter < GRID.letterMin || p.stats.letter * p.stats.weight < 0.4 - 1e-9))) notes.push(t('gridbin.warn.fine'));
          warn.textContent = notes.join(' ');
          if (editing) pieces.textContent = binWord('gridbin.edit.plates');
        }
      }
    } catch (e) {
      line.textContent = ''; drawPlan(null);
      err.textContent = e.code === 'num' ? [t('gridbin.err.num', { what: t('gridbin.f.' + String(e.what).toLowerCase()) }), thousandsWords(f[e.what]?.value)].filter(Boolean).join(' ') : say(e);
    }
  };
  const changed = () => { clearTimeout(timer); timer = setTimeout(refresh, 150); };
  for (const k of Object.keys(f)) {
    if (k.startsWith('row.')) continue;
    const e = f[k];
    e.addEventListener(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', changed);
  }
  f.margin.addEventListener('input', () => { for (const k of Object.keys(SIDES)) f[k].value = ''; });   // one margin typed again: on every side
  const goPage = (p) => { page = p; refresh(); };
  tabMake.addEventListener('click', () => goPage('make'));
  tabFit.addEventListener('click', () => goPage('fit'));
  reset.addEventListener('click', () => { for (const k of FITKEYS) f[k].value = mmTxt(GRID[k]); refresh(); });
  let turn = null;
  prev.addEventListener('pointerdown', (ev) => { turn = [ev.clientX, ev.clientY]; prev.setPointerCapture(ev.pointerId); prev.style.cursor = 'grabbing'; });
  prev.addEventListener('pointermove', (ev) => { if (!turn) return; yaw += (ev.clientX - turn[0]) * 0.01; pitch = Math.max(-1.4, Math.min(1.4, pitch + (ev.clientY - turn[1]) * 0.01)); turn = [ev.clientX, ev.clientY]; if (built) { const parts = makeParts(built); draw(parts.map((p) => p.tris.map((tr) => tr.map((q) => [q[0] + p.dx, q[1] + p.dy, q[2]]))).flat()); } });
  prev.addEventListener('pointerup', () => { turn = null; prev.style.cursor = 'grab'; });

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-gridbin-h' }, editing ? binWord('gridbin.edit.h') : t('gridbin.h'))),
    el('div', { className: 'mc-dialog-text mc-props', style: 'max-height:62vh;overflow:auto' }, prev, plan, line, pieces, warn, err, ...sections, el('p', { className: 'mc-note' }, t('gridbin.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-gridbin-h', dataset: { dialog: 'gridbin' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!built) { e.preventDefault(); return; } go = true; platePref.perPlate = f.perPlate.checked; if (!editing) saveState(); });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', async () => {
    clearTimeout(timer);
    dlg.remove();
    if (!go || !built) { ctx.done(null); return; }
    let r = null;
    let parts = makeParts(built);
    // the bin keeps the settings it was made with, so it can be changed later (grid-bin-edit.js)
    if (built.kind !== 'plate') { const keep = state(); delete keep.perPlate; parts = parts.map((p) => (p.bin ? { ...p, keepBin: keep } : p)); if (editing) parts = parts.filter((p) => p.bin); }
    try { r = await ctx.placeParts(parts, built.kind === 'plate' && f.split.checked && f.perPlate.checked ? { perPlate: true, bed: [built.o.bed.w, built.o.bed.d] } : {}); r.stats = built.kind === 'plate' ? built.res[0].stats : built.res.stats; } catch (e) { ctx.say?.(e.code ? say(e) : t('gridbin.err.place', { error: e.message })); }
    ctx.done(r);
  });
  fillSaved();
  refresh();
  root.append(dlg);
  dlg.showModal();
  kindSel.focus();
  return dlg;
}
