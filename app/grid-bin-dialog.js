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
 * ctx = {root, t, units, formatLength, parseLength, cutTris, joinTris, letterTris, placeParts, say, done}.
 */
import { el } from './ui-util.js';
import { pref as platePref } from './plate-pieces-mc.js';   // 0.14 MW.474: One piece per plate
import { textStrokes } from './strokefont.js';
import { binSolid, baseplateSolids, labelSolid, labelWords, pocketWords, cleanFit, evenLayout, layoutRects, joinCells, splitCell, resizeLayout, GRID, MAX_BIN_UNITS, MAX_PLATE_UNITS, MAX_LAYOUT_CELLS, GROUP_MAX_TRIS } from './grid-bin-solid.js';

const STORE = 'mc.gridbin.v1';
const LAYOUTS = 'mc.gridbin.layouts.v1';   // saved layouts by name, kept apart so Save layout stays even when the window is closed
const KINDS = ['bin', 'open', 'plate'];
const DEFAULTS = {
  kind: 'bin', u: 2, v: 1, n: 3, lip: true, nx: 1, ny: 1, wall: GRID.wall, divider: GRID.divider, floor: GRID.floor, scoopFront: false, scoopBack: false, scoopLeft: false, scoopRight: false, scoopRad: 0, wedgeSide: 'front', wedgeAngle: GRID.wedgeAngle, label: 'shelf', labelText: '', labelStyle: 'raised', textH: GRID.letterH, textWeight: 'regular', holes: 'none',
  ridgeF: 0, ridgeB: 0, ridgeL: 0, ridgeR: 0, ridgeOut: GRID.ridgeOut,
  layoutMode: 'even', cols: 4, rows: 3,
  openH: 30, margin: GRID.margin, plateMode: 'plain', plateFloor: GRID.plateFloor, split: false, bedW: 220, bedD: 220, tabs: true, tabGap: GRID.tabGap,
  clearance: GRID.clearance, labelGap: GRID.labelGap, magnetD: GRID.magnetD, magnetH: GRID.magnetH, screwD: GRID.screwD, screwH: GRID.screwH,
};
const LEN = ['wall', 'divider', 'floor', 'openH', 'margin', 'plateFloor', 'bedW', 'bedD', 'tabGap', 'clearance', 'magnetD', 'magnetH', 'screwD', 'screwH', 'textH', 'labelGap', 'ridgeF', 'ridgeB', 'ridgeL', 'ridgeR', 'ridgeOut', 'scoopRad'];
const FITKEYS = ['clearance', 'labelGap', 'magnetD', 'magnetH', 'screwD', 'screwH', 'ridgeOut'];
const RIDGES = { ridgeF: 'front', ridgeB: 'back', ridgeL: 'left', ridgeR: 'right' };   // field → wall
const SCOOPS = { scoopFront: 'front', scoopBack: 'back', scoopLeft: 'left', scoopRight: 'right' };   // tick box → side
const PIECE_GAP = 15;
const LABELS = { none: 'none', shelf: 'shelf', slotFront: 'slot-front', slotBack: 'slot-back', 'pocket-front': 'pocket-front', 'pocket-back': 'pocket-back', wedge: 'wedge' };
const WEIGHTS = { thin: 0.1, regular: 0.14, bold: 0.18 };
const LABEL_GAP = 8, LABEL_ROW = 4, LABEL_COL = 8;   // label plates beside the bin: from the bin, between each other, plates in one column

export function openGridBinDialog(ctx) {
  const { root, t, units: u, formatLength, parseLength } = ctx;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const S = { ...DEFAULTS, ...saved };
  if (!('label' in saved) && 'shelf' in saved) S.label = saved.shelf ? 'shelf' : 'none';   // settings kept by the shelf tick box
  delete S.shelf;
  if (saved.scoop === true && !('scoopFront' in saved)) S.scoopFront = true;   // settings kept by the one scoop tick box
  delete S.scoop;
  if (!KINDS.includes(S.kind)) S.kind = 'bin';
  if (!['even', 'drawn'].includes(S.layoutMode)) S.layoutMode = 'even';
  // the drawing as last edited; on a smaller grid it is shown cut off (resizeLayout), and nothing is lost until the next edit
  let master = null;
  try { if (S.layout) { layoutRects(S.layout); master = S.layout; } } catch { master = null; }
  delete S.layout;
  S.perPlate = platePref.perPlate;   // remembered for the visit, not saved with the sizes
  let built = null, yaw = -0.6, pitch = 0.5, timer = 0, page = 'make';
  // the grid is in millimetres and its fit values need every digit (0.25, 4.65): shown in exact mm, never rounded to the display places
  const mmTxt = (v) => +(+v).toFixed(4) + ' mm';
  void formatLength;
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
  let ownLabel = null;   // the label choice put aside while an open box offers only the sloped holder
  const styleSel = choice('labelStyle', ['raised', 'cut'], 'gridbin.letters.');
  const weightSel = choice('textWeight', Object.keys(WEIGHTS), 'gridbin.weight.');
  const prev = el('canvas', { width: 300, height: 260, className: 'mc-gridbin-prev', role: 'img', 'aria-label': t('gridbin.preview'), dataset: { gPreview: '' }, style: 'background:#f4f4f4;border:1px solid #888;touch-action:none;max-width:100%;cursor:grab' });
  const plan = el('canvas', { width: 300, height: 120, className: 'mc-gridbin-plan', role: 'img', 'aria-label': t('gridbin.plan'), dataset: { gPlan: '' }, style: 'background:#fff;border:1px solid #888;max-width:100%' });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { gLine: '' } });
  const pieces = el('p', { className: 'mc-note', role: 'status', dataset: { gPieces: '' } });
  const warn = el('p', { className: 'mc-note', role: 'status', dataset: { gWarn: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { gErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { gApply: '' } }, t('gridbin.apply'));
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
  /** The drawing: the inside of the bin seen from above, the back at the top; each compartment with its number. */
  const geo = () => {
    let lay;
    try { lay = layoutNow(); } catch { return null; }
    const units = (k) => { const v = Number(f[k].value); return v >= 1 && v <= MAX_BIN_UNITS ? v : 1; };
    const W = 300, H = Math.round(Math.max(90, Math.min(260, (W * units('v')) / units('u'))));
    return { lay, W, H, cw: (W - 8) / lay.cols, ch: (H - 8) / lay.rows };
  };
  const drawEditor = () => {
    const G2 = geo(), g = editor.getContext('2d');
    if (!G2) { g.clearRect(0, 0, editor.width, editor.height); count.textContent = ''; return; }
    const { lay, W, H, cw, ch } = G2;
    if (editor.width !== W) editor.width = W;
    if (editor.height !== H) editor.height = H;
    g.clearRect(0, 0, W, H);
    cur = [Math.min(cur[0], lay.cols - 1), Math.min(cur[1], lay.rows - 1)];
    const rects = layoutRects(lay);
    g.font = '12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    rects.forEach((q, i) => {
      const x = 4 + q.c0 * cw, y = 4 + q.r0 * ch, w = (q.c1 - q.c0 + 1) * cw, h = (q.r1 - q.r0 + 1) * ch;
      g.fillStyle = q.c1 > q.c0 || q.r1 > q.r0 ? '#dde3f0' : '#f1f1ee';
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
      g.strokeStyle = '#333'; g.lineWidth = 1.5; g.strokeRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle = '#333'; g.fillText(String(i + 1), x + w / 2, y + h / 2);
    });
    const box = (a, b) => [4 + Math.min(a[0], b[0]) * cw, 4 + Math.min(a[1], b[1]) * ch, (Math.abs(a[0] - b[0]) + 1) * cw, (Math.abs(a[1] - b[1]) + 1) * ch];
    if (anchor) { g.fillStyle = 'rgba(30,90,200,0.25)'; g.fillRect(...box(anchor, cur)); }
    if (document.activeElement === editor && !byPointer) { g.strokeStyle = '#1e5ac8'; g.lineWidth = 2.5; g.strokeRect(...box(cur, cur)); }
    count.textContent = t('gridbin.layout.count', { n: rects.length });
  };
  const cellAt = (ev) => {
    const G2 = geo(); if (!G2) return null;
    const r = editor.getBoundingClientRect();
    const x = ((ev.clientX - r.left - editor.clientLeft) * G2.W) / (editor.clientWidth || G2.W), y = ((ev.clientY - r.top - editor.clientTop) * G2.H) / (editor.clientHeight || G2.H);
    const at = (v, size, n) => Math.max(0, Math.min(n - 1, Math.floor((v - 4) / size)));
    return [at(x, G2.cw, G2.lay.cols), at(y, G2.ch, G2.lay.rows)];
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
    ev.preventDefault(); byPointer = true; editor.focus(); editor.setPointerCapture(ev.pointerId);
    anchor = at; cur = at; dragging = true; drawEditor();
  });
  editor.addEventListener('pointermove', (ev) => { if (!dragging) return; const at = cellAt(ev); if (at) { cur = at; drawEditor(); } });
  editor.addEventListener('pointerup', (ev) => {
    if (!dragging) return;
    const from = anchor, to = cellAt(ev) || cur;
    dragging = false; anchor = null; cur = to;
    finish(from, to);
  });
  editor.addEventListener('pointercancel', () => { dragging = false; anchor = null; drawEditor(); });
  editor.addEventListener('focus', () => drawEditor());
  editor.addEventListener('blur', () => { if (!dragging) { anchor = null; byPointer = false; } drawEditor(); });
  editor.addEventListener('keydown', (ev) => {
    const G2 = geo(); if (!G2) return;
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
  resetEven.addEventListener('click', () => { try { edited(evenLayout(gridCount('cols'), gridCount('rows'))); } catch { refresh(); } });
  savedSel.addEventListener('change', () => {
    const name = savedSel.value;
    delBtn.disabled = !name;
    if (!name) return;
    const lay = readSaved().get(name);
    try { layoutRects(lay); } catch (e) { layoutMsg.textContent = say(e); return; }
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

  const sections = [
    el('div', { className: 'mc-row', dataset: { gRow: 'pages' } }, tabMake, tabFit),
    row('kind', t('gridbin.kind'), kindSel),
    row('u', t('gridbin.u', { max: MAX_BIN_UNITS }), input('u', cnt)), row('v', t('gridbin.v', { max: MAX_BIN_UNITS }), input('v', cnt)),
    row('n', t('gridbin.n'), input('n', cnt)), row('openH', t('gridbin.openh'), input('openH')),
    row('lip', t('gridbin.lip'), check('lip')),
    row('layoutMode', t('gridbin.layout'), modeSel),
    row('nx', t('gridbin.nx'), input('nx', cnt)), row('ny', t('gridbin.ny'), input('ny', cnt)),
    row('cols', t('gridbin.cols', { max: MAX_LAYOUT_CELLS }), input('cols', cnt)), row('rows', t('gridbin.rows', { max: MAX_LAYOUT_CELLS }), input('rows', cnt)),
    // i18n-ignore: CSS style text
    (f['row.layout'] = el('div', { className: 'span', dataset: { gRow: 'layout' } }, el('p', { className: 'mc-note' }, t('gridbin.layout.how')), editor, count,
      el('div', { className: 'mc-row' }, resetEven), el('div', { className: 'mc-row' }, savedSel, delBtn), el('div', { className: 'mc-row' }, nameBox, saveBtn), layoutMsg)),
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
    row('margin', t('gridbin.margin'), input('margin')),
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
  const num = (key) => { const v = Number(String(f[key].value).replace(',', '.')); if (!Number.isFinite(v)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v; };
  const len = (key) => { const v = parseLength(f[key].value, u); if (v === null || !(v * 1000 >= 0)) throw Object.assign(new Error(key), { code: 'num', what: key }); return Math.round(v * 1e9) / 1e6; };
  const readFit = () => cleanFit(Object.fromEntries(FITKEYS.map((k) => [k, len(k)])));
  const read = () => {
    const kind = kindSel.value, fit = readFit();
    if (kind === 'plate') {
      const mode = plateSel.value, o = { u: Math.round(num('u')), v: Math.round(num('v')), margin: len('margin'), fit, tabs: f.tabs.checked, tabGap: len('tabGap'), join: ctx.joinTris, cut: ctx.cutTris };
      if (mode !== 'plain') { o.floor = len('plateFloor'); o.holes = mode; }
      if (f.split.checked) o.bed = { w: len('bedW'), d: len('bedD') };
      return { kind, o };
    }
    const o = { kind, u: Math.round(num('u')), v: Math.round(num('v')), wall: len('wall'), floor: len('floor'), holes: holesSel.value, fit, join: ctx.joinTris, cut: ctx.cutTris };
    const drawn = modeSel.value === 'drawn';
    o.ridge = Object.fromEntries(Object.entries(RIDGES).map(([key, side]) => [side, f[key].value.trim() === '' ? 0 : len(key)]));   // an empty field is no ridge
    if (kind === 'bin') Object.assign(o, { n: Math.round(num('n')), lip: f.lip.checked });
    else o.height = len('openH');
    if (labelSel.value === 'wedge') Object.assign(o, { label: 'wedge-' + wedgeSel.value, wedgeAngle: num('wedgeAngle') });
    if (drawn) o.layout = layoutNow();
    else if (kind === 'bin') Object.assign(o, { nx: Math.round(num('nx')), ny: Math.round(num('ny')) });
    if (kind === 'bin' || drawn) {
      Object.assign(o, { divider: len('divider'), scoops: Object.fromEntries(Object.entries(SCOOPS).map(([key, side]) => [side, f[key].checked])), scoopR: f.scoopRad.value.trim() === '' ? 0 : len('scoopRad') });
      if (labelSel.value !== 'wedge') o.label = LABELS[labelSel.value];
    }
    return { kind, o };
  };
  const saveState = () => {
    const out = { ...S };
    for (const k of Object.keys(DEFAULTS)) {
      const e = f[k]; if (!e) continue;
      if (e.type === 'checkbox') out[k] = e.checked;
      else if ((RIDGES[k] || k === 'scoopRad') && e.value.trim() === '') out[k] = 0;
      else if (LEN.includes(k)) { const v = parseLength(e.value, u); if (v !== null && v >= 0) out[k] = Math.round(v * 1e9) / 1e6; }
      else if (e.tagName === 'SELECT' || k === 'labelText') out[k] = e.value;
      else { const v = Number(String(e.value).replace(',', '.')); if (Number.isFinite(v)) out[k] = v; }
    }
    if (ownLabel !== null && out.label === 'none') out.label = ownLabel;   // an open box hid the choice; a holder picked there stays
    try { out.layout = layoutNow(); } catch { if (master) out.layout = master; }
    try { localStorage.setItem(STORE, JSON.stringify(out)); } catch { /* storage off */ }
  };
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
      const parts = [{ tris: b.res.tris, name: t('gridbin.name.' + b.kind), dx: 0, dy: 0, dz: 0 }], s = b.res.stats;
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
      if (wedged) on('wedgeSide', 'wedgeAngle', 'labelText', 'labelStyle', 'textH', 'textWeight');
      if ((bin || drawn) && (pocketed || labelSel.value.startsWith('slot'))) on('labelText', 'labelStyle', 'textH', 'textWeight', 'slotnote');
      f['row.slotnote'].textContent = t(pocketed ? (bin && f.lip.checked ? 'gridbin.pocket.note' : 'gridbin.pocket.note.open') : drawn ? 'gridbin.slot.note.drawn' : 'gridbin.slot.note');
      if (drawn) drawEditor();
      if (plate) { on('plateMode', 'margin', 'split', 'tabs'); if (plateSel.value !== 'plain') on('plateFloor'); if (f.split.checked) on('bedW', 'bedD', 'perPlate'); if (f.tabs.checked && f.split.checked) on('tabGap'); }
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
        if (s.wedge) { on('wedgenote'); f['row.wedgenote'].textContent = t('gridbin.wedge.note', { out: mmTxt(+s.wedge.out.toFixed(2)), angle: s.wedge.angle }); }
        if (s.ridges) { on('ridgenote'); f['row.ridgenote'].textContent = t('gridbin.ridge.note', { out: mmTxt(Math.max(...s.ridges.map((r) => r.out))) }); }
        line.textContent = t('gridbin.size', { w: mmTxt(s.width), d: mmTxt(s.depth), h: mmTxt(s.height), n: s.triangles, v: s.volume.toFixed(1) }) + ' ' + t(s.triangles > GROUP_MAX_TRIS ? 'gridbin.mesh' : 'gridbin.group');
        if (b.labels) {
          const short = (v) => +(+v).toFixed(2) + ' mm';
          const plate = s.wedge ? s.wedge.slot : s.slot || { w: s.pocket.w, d: s.pocket.h, t: s.pocket.t };
          const mixed = (plate.sizes || []).some(([w, d]) => Math.abs(w - plate.w) > 1e-6 || Math.abs(d - plate.d) > 1e-6);
          pieces.textContent = mixed ? t('gridbin.labels.sizes', { n: b.labels.length, h: short(plate.t) }) : t('gridbin.labels', { n: b.labels.length, w: short(plate.w), d: short(plate.d), h: short(plate.t) });
          const notes = b.labels.filter((p) => p.stats.shrunk).map((p) => t('gridbin.warn.shrunk', { text: p.words, size: short(p.stats.letter) }));
          if (b.labels.some((p) => p.stats.missing)) notes.push(t('gridbin.warn.glyph'));
          if (b.labels.some((p) => p.stats.letter > 0 && (p.stats.letter < GRID.letterMin || p.stats.letter * p.stats.weight < 0.4 - 1e-9))) notes.push(t('gridbin.warn.fine'));
          warn.textContent = notes.join(' ');
        }
      }
    } catch (e) {
      line.textContent = ''; drawPlan(null);
      err.textContent = e.code === 'num' ? t('gridbin.err.num', { what: t('gridbin.f.' + String(e.what).toLowerCase()) }) : say(e);
    }
  };
  const changed = () => { clearTimeout(timer); timer = setTimeout(refresh, 150); };
  for (const k of Object.keys(f)) {
    if (k.startsWith('row.')) continue;
    const e = f[k];
    e.addEventListener(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', changed);
  }
  const goPage = (p) => { page = p; refresh(); };
  tabMake.addEventListener('click', () => goPage('make'));
  tabFit.addEventListener('click', () => goPage('fit'));
  reset.addEventListener('click', () => { for (const k of FITKEYS) f[k].value = mmTxt(GRID[k]); refresh(); });
  let turn = null;
  prev.addEventListener('pointerdown', (ev) => { turn = [ev.clientX, ev.clientY]; prev.setPointerCapture(ev.pointerId); prev.style.cursor = 'grabbing'; });
  prev.addEventListener('pointermove', (ev) => { if (!turn) return; yaw += (ev.clientX - turn[0]) * 0.01; pitch = Math.max(-1.4, Math.min(1.4, pitch + (ev.clientY - turn[1]) * 0.01)); turn = [ev.clientX, ev.clientY]; if (built) { const parts = makeParts(built); draw(parts.map((p) => p.tris.map((tr) => tr.map((q) => [q[0] + p.dx, q[1] + p.dy, q[2]]))).flat()); } });
  prev.addEventListener('pointerup', () => { turn = null; prev.style.cursor = 'grab'; });

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-gridbin-h' }, t('gridbin.h'))),
    el('div', { className: 'mc-dialog-text mc-props', style: 'max-height:62vh;overflow:auto' }, prev, plan, line, pieces, warn, err, ...sections, el('p', { className: 'mc-note' }, t('gridbin.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-gridbin-h', dataset: { dialog: 'gridbin' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!built) { e.preventDefault(); return; } go = true; platePref.perPlate = f.perPlate.checked; saveState(); });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', async () => {
    clearTimeout(timer);
    dlg.remove();
    if (!go || !built) { ctx.done(null); return; }
    let r = null;
    try { r = await ctx.placeParts(makeParts(built), built.kind === 'plate' && f.split.checked && f.perPlate.checked ? { perPlate: true, bed: [built.o.bed.w, built.o.bed.d] } : {}); r.stats = built.kind === 'plate' ? built.res[0].stats : built.res.stats; } catch (e) { ctx.say?.(e.code ? say(e) : t('gridbin.err.place', { error: e.message })); }
    ctx.done(r);
  });
  fillSaved();
  refresh();
  root.append(dlg);
  dlg.showModal();
  kindSel.focus();
  return dlg;
}
