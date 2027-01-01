/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-tool.js: the Shapes shelf panel and tool (0.14 MW.445; the recipes are shapes-shelf.js, the placing maths
 * shapes-shelf-place.js). Choose Shapes: a panel opens over the view with a picture for every ready shape in groups (Basic
 * solids, Flat shapes, Building pieces) and a search box. Click a picture to choose it, then click on the ground or on a face
 * in the view, or drag the picture into the view: the shape lands there, standing on what is under the pointer (on a face it
 * stands along that face's normal). Insert puts it in the middle of the view. Sizes under the pictures can be typed (in the
 * model's unit) and apply to the shape just placed, as long as nothing newer has been done, and to the next ones. One undo
 * step per shape. The choice and the sizes are kept for this visit only.
 * Also on the shelf (shapes-shelf-extra.js): letters and digits (3D text, one solid each), five starter models (groups of the
 * shelf's own shapes) and My shapes (the selection kept under a name in this browser's store; a placed one is a copy in the file).
 * Choose tabs: which tabs the row shows, kept in the same store. The search still looks everywhere. A tab the app itself goes to
 * (keeping a shape goes to My shapes) is shown for the moment while hidden; the stored choice does not change.
 * Recently used (0.15 MW.837) shows the last things placed, with the sizes of shapes and letters; the list is in the same store.
 */
import { countTyped, thousandsWords } from './typed-number.js';
import { Tool, registerTool } from './tools.js';
import { mmul, norm, dot, sub, ident, apply } from './vec.js';
import { parseLength, formatLength } from './units.js';
import { el } from './ui-util.js';
import { t, has } from './i18n.js';
import { SHAPES, GROUPS, defaultSizes, clampSizes, makeShape, shapeSizes, entryStairPlan, gratedDeckPlan, gratedDeckThin, brickArchPlan, brickCapPlan, headFormPlan, studBrickPlan, houseRoofPlan, eggPlanOf, shapeProblem, isCutter, studPiecePlan } from './shapes-shelf.js';
import { markCutter } from './shapes-shelf-cut.js';
import { STUD_IDS } from './shapes-shelf-stud.js';
import { shapeMesh, placeMatrix, iconFaces, typedSizes, recipeOf, keepMiddle, loadFromMiddle, saveFromMiddle } from './shapes-shelf-place.js';
import { LETTERS, LETTER_SIZES, STARTERS, startParts, startSolid, hull2, loadMine, keepMine, renameMine, deleteMine, TAG_SIZES, TAG_SIDES, NAME_MAX, loadRecent, noteRecent, clearRecent, loadHiddenTabs, saveHiddenTabs, startSizes, keepStudFit, forgetStudFit } from './shapes-shelf-extra.js';
import { shWord, problemWords } from './shapes-shelf-words.js';
import { studBricks, fitAll } from './shapes-shelf-resize.js';
import { textStrokes } from './strokefont.js';
import { printTriangles } from './print-mc.js';
import { touchDrag } from './shapes-shelf-touch.js';
import { EXACT_SHAPES } from './shapes-shelf-exact.js';
import { makeExactBody } from './shapes-shelf-exact-ui.js';

const MIME = 'application/x-modelcraft-shape';
const cur = { id: 'box', sizes: defaultSizes('box'), group: 'basic', query: '', kind: 'shape', letter: 'A', lsizes: Object.fromEntries(LETTER_SIZES.map((q) => [q.k, q.def])), start: 'nameTag', mine: null, tag: { name: '', side: 'left', logo: null, file: '', cableOn: false, cable: 0.005, grip: 20, ringPlain: true, ringCable: false, ...Object.fromEntries(TAG_SIZES.map((q) => [q.k, q.def])) } };
const OTHER = ['recent', 'letters', 'starters', 'mine'];   // the tabs after the shape groups
const TABS = [...GROUPS, ...OTHER];
let panel = null, active = null, last = null;   // last: the shape just placed, while its step is still the newest
let fromMiddle = null;   // the "From the middle" switch: read from the browser's store the first time the panel shows it
const isRatio = (p) => !p.len && !p.choices && p.max <= 1;
/** 0.15 MW.682: what an entry stair of these sizes comes out as: "4 steps, each 150 mm high, up to the landing." */
const stairText = (sizes, units) => { const q = entryStairPlan(sizes); return t('sh.stair.steps', { n: q.steps, rise: formatLength(q.rise, units) }); };

/** 0.15 MW.865: a small length shown so that it is not rounded away (0.4 mm in a model in metres). */
const fineLength = (v, units) => {
  const s = formatLength(v, units), back = parseLength(s, units);
  return v < 0.01 && (back === null || Math.abs(back - v) > 1e-9) ? formatLength(v, 'mm') : s;
};
/** 0.16 MW.906: a length shown in mm when the model's unit would round it (a brick wall 102.5 mm deep in a model in metres). */
const exactLength = (v, units) => {
  const s = formatLength(v, units), back = parseLength(s, units);
  return back === null || Math.abs(back - v) > 1e-9 ? formatLength(v, 'mm') : s;
};
/** What is too thin to print on a grated deck of these sizes, in words (none when nothing is). */
const thinText = (sizes, units) => gratedDeckThin(sizes).map((q) => t('sh.deck.thin.' + q.part, { size: fineLength(q.size, units), min: fineLength(sizes.minprint, units) }));
/** The lines under a grated deck's sizes: the bars it comes out with, then what is thin. */
function deckNotes(sizes, units) {
  const q = gratedDeckPlan(sizes);
  return [
    el('p', { className: 'mc-note', role: 'status', dataset: { shDeck: '' } }, t('sh.deck.bars', { n: q.bars, gap: fineLength(q.gap, units) }) + (q.capped ? ' ' + t('sh.deck.capped', { n: q.bars }) : '')),
    ...thinText(sizes, units).map((s) => el('p', { className: 'mc-note mc-sh-warn', role: 'alert', dataset: { shDeckThin: '' } }, el('i', { className: 'bi bi-exclamation-triangle', 'aria-hidden': 'true' }), ' ', s)),
  ];
}
/** 0.16 MW.906: the lines under a brick arch's sizes: the bricks in each ring, then bricks far from the thickness asked for. */
function brickNotes(sizes) {
  const q = brickArchPlan(sizes);
  const rings = q.rings.map((r, i) => t('sh.brick.ring', { ring: i + 1, n: r.bricks })).join('; ');
  const lines = [el('p', { className: 'mc-note', role: 'status', dataset: { shBrick: '' } }, t('sh.brick.total', { rings: rings.charAt(0).toLocaleUpperCase() + rings.slice(1), n: q.total }) + (q.capped ? ' ' + t('sh.brick.capped') : ''))];
  if (q.uneven.length) lines.push(el('p', { className: 'mc-note mc-sh-warn', role: 'alert', dataset: { shBrickWarn: '' } }, el('i', { className: 'bi bi-exclamation-triangle', 'aria-hidden': 'true' }), ' ', t('sh.brick.uneven', { rings: q.uneven.join(', ') })));
  return lines;
}
/** 0.16 MW.907: the line under a brick capping's sizes: the bricks course by course, the height, and what is cut. */
function capNotes(sizes, units) {
  const q = brickCapPlan(sizes), all = q.courses.map((c) => c.whole + c.cut), edge = q.edge.whole + q.edge.cut;
  const cut = q.courses.reduce((n, c) => n + c.cut, q.edge.cut);
  const list = new Intl.ListFormat(document.documentElement.lang || 'en', { type: 'conjunction' }).format(all.map(String));
  const parts = [];
  if (all.length) parts.push(t('sh.brick.cap.courses', { n: all.length, list }));
  if (edge) parts.push(t(all.length ? 'sh.brick.cap.edge' : 'sh.brick.cap.alone', { n: edge }));
  const text = [t('sh.brick.cap.line', { bricks: parts.join(', '), height: exactLength(q.height, units) })];
  if (cut) text.push(t('sh.brick.cap.cut', { n: cut }));
  if (q.limited) text.push(t('sh.brick.cap.limited', { length: exactLength(q.length, units) }));
  return [el('p', { className: 'mc-note', role: 'status', dataset: { shCap: '' } }, text.join(' '))];
}
/** 0.16 MW.1265: the line under a studded brick's sizes: what it measures and how many studs it has. */
function studNotes(sizes, units) {
  const q = studBrickPlan(sizes);
  return [el('p', { className: 'mc-note', role: 'status', dataset: { shStud: '' } }, t('sh.stud.line', { n: q.studs.length, across: exactLength(q.W, units), along: exactLength(q.L, units), height: exactLength(q.H, units) })),
    el('p', { className: 'mc-note' }, t('sh.stud.note'))];
}
/** 0.16 MW.1718: the line under a piece's sizes: what it measures and how it is used. */
function pieceNotes(id, sizes, units) {
  const q = studPiecePlan(id, sizes), len = (v) => fineLength(v, units), n = q.studs.length;
  const text = id === 'studHoles' ? shWord('sh.piece.holes', { n, d: len(q.holeR * 2), deep: len(q.holeH) })
    : id === 'studUnder' ? shWord('sh.piece.under', { across: len(q.W - 2 * q.wall), along: len(q.L - 2 * q.wall), deep: len(q.depth), wall: len(q.wall) })
      : shWord('sh.piece.studs', { n, d: len(q.studR * 2) });
  return [el('p', { className: 'mc-note', role: 'status', dataset: { shPiece: '' } }, text)];
}
/** 0.16 MW.1717: the lines under a house roof's sizes: the size over the eaves, the ridge height, the seat, what is refused. */
function roofNotes(sizes, units) {
  const q = houseRoofPlan(sizes), len = (v) => exactLength(v, units);
  const text = [shWord('sh.roof.over', { x: len(q.over[0]), y: len(q.over[1]) }), shWord('sh.roof.ridge', { h: len(q.height) })];
  if (q.pyramid) text.push(shWord('sh.roof.pyramid'));
  if (sizes.seat && !q.problem) text.push(shWord('sh.roof.seat', { x: len(sizes.walllength + sizes.seatclear), y: len(sizes.wallwidth + sizes.seatclear), d: len(sizes.seatdepth) }));
  const out = [el('p', { className: 'mc-note', role: 'status', dataset: { shRoof: '' } }, text.join(' '))];
  if (q.problem) out.push(el('p', { className: 'mc-note mc-sh-warn', role: 'alert', dataset: { shRoofBad: '' } }, el('i', { className: 'bi bi-exclamation-triangle', 'aria-hidden': 'true' }), ' ', shWord('sh.roof.bad.' + q.problem)));
  return out;
}

/* ---------- 0.16 MW.1691: one fit for every studded brick, and the fit new bricks start with ---------- */

// English until the language files carry these keys (a translation run writes them)
const FIT_WORDS = {
  'sh.stud.all.button': 'Use for all bricks',
  'sh.stud.all.tip': 'Give this fit to every studded brick in the design',
  'sh.stud.all.none': 'There is no other studded brick in the design',
  'sh.stud.all.undo': 'Fit for all bricks',
  'sh.stud.all.one': 'Fit {fit} mm given to {n} brick.',
  'sh.stud.all.done': 'Fit {fit} mm given to {n} bricks.',
  'sh.stud.all.edited-one': '{n} brick was edited by hand since it was made and was left as it is.',
  'sh.stud.all.edited': '{n} bricks were edited by hand since they were made and were left as they are.',
  'sh.stud.all.locked-one': '{n} brick is locked and was left as it is.',
  'sh.stud.all.locked': '{n} bricks are locked and were left as they are.',
  'sh.stud.all.standard': 'Standard fit',
  'sh.stud.all.standard-tip': 'Set 0.1 mm and forget the kept fit',
  'sh.stud.all.standard-done': 'Fit is back to 0.1 mm, also for new bricks.',
};
const fitWord = (key, vars = {}) => (has(key) ? t(key, vars) : FIT_WORDS[key].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)));
let fitLine = null;   // {text, version}: what Use for all bricks did, shown until the model changes

/** Studded bricks in the design other than the one in hand (the shape just placed). */
function otherBricks(h) {
  const inHand = STUD_IDS.includes(last?.id) && h.model.lastStep() === last.step ? { def: h.model.context(last.path)?.def, iid: last.iid } : null;
  return studBricks(h.model).reduce((n, q) => n + q.n - (inHand && q.def === inHand.def && q.iid === inHand.iid ? 1 : 0), 0);
}
/** A fit typed but not yet taken (the buttons keep the focus in the box, so no change event has run). → false: unreadable */
function takeTypedFit() {
  const input = panel?.querySelector('[data-sh-size="fit"]'), p = shapeSizes(cur.id).find((q) => q.k === 'fit');
  if (!input || input.value === sizeText(p, cur.sizes.fit, active.h.units)) return true;
  const typed = input.value;
  applySizes();
  return !thousandsWords(typed) && (/^\s*\d*[.,]?\d+\s*$/.test(typed) || parseLength(typed.trim().replace(',', '.'), active.h.units) !== null);
}
function useForAll() {
  const h = active?.h;
  if (!h || !panel || !takeTypedFit()) return;
  const fit = cur.sizes.fit;
  let res;
  try { h.model.change(fitWord('sh.stud.all.undo'), (m) => { res = fitAll(m, fit); }); } catch (err) { if (!err.locked) h.print(t('sh.failed', { error: err.message })); return; }
  keepStudFit(store(), fit);
  cur.fitTyped = false;
  const say = (key, one, n, vars = {}) => fitWord(n === 1 ? one : key, { ...vars, n });
  const lines = [say('sh.stud.all.done', 'sh.stud.all.one', res.given, { fit: mmText(fit) })];
  if (res.edited) lines.push(say('sh.stud.all.edited', 'sh.stud.all.edited-one', res.edited));
  if (res.locked) lines.push(say('sh.stud.all.locked', 'sh.stud.all.locked-one', res.locked));
  h.changed();
  fitLine = { text: lines.join(' '), version: h.model.version };
  showSizes();
  h.print(fitLine.text);
}
function standardFit() {
  const input = panel?.querySelector('[data-sh-size="fit"]');
  if (!input) return;
  input.value = mmText(defaultSizes('studBrick').fit);
  applySizes();
  forgetStudFit(store());
  cur.fitTyped = false;
  active?.h.print(fitWord('sh.stud.all.standard-done'));
}
/** The button and the link under the Fit box, and the line of the last run. */
function fitControls() {
  const use = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shFitAll: '' } }, fitWord('sh.stud.all.button'));
  const std = el('button', { type: 'button', className: 'mc-linkbtn', title: fitWord('sh.stud.all.standard-tip'), dataset: { shFitStandard: '' } }, fitWord('sh.stud.all.standard'));
  // the focus stays in the Fit box: a change event on blur would draw the panel again under the pointer and lose the click
  for (const b of [use, std]) b.addEventListener('mousedown', (e) => e.preventDefault());
  use.addEventListener('click', useForAll);
  std.addEventListener('click', standardFit);
  const wrap = el('span', { dataset: { shFitWrap: '' } }, use);
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { shFitLine: '' } });
  const box = el('div', { className: 'mc-sh-fit', dataset: { shFit: '' } }, el('div', { className: 'mc-sh-row' }, wrap, std), line);
  refreshFit(box);
  return box;
}
let fitSeen = '';
/** The button follows the design: off (with a tip) while there is no brick but the one in hand. */
function refreshFit(box) {
  const h = active?.h, use = box.querySelector('[data-sh-fit-all]');
  if (!h || !use) return;
  const n = otherBricks(h), line = box.querySelector('[data-sh-fit-line]');
  use.disabled = !n;
  use.title = box.querySelector('[data-sh-fit-wrap]').title = fitWord(n ? 'sh.stud.all.tip' : 'sh.stud.all.none');
  if (fitLine && fitLine.version !== h.model.version) fitLine = null;
  line.textContent = fitLine?.text || '';
  line.hidden = !fitLine;
}
// placing, erasing, undo and redo do not draw the panel again, so the button is looked at when the design has changed
setInterval?.(() => {
  const box = panel?.querySelector('[data-sh-fit]'), h = active?.h;
  if (!box || !h) return;
  const now = h.model.version + ':' + h.model.undoStack.length + ':' + h.model.redoStack.length + ':' + h.model.root.insts.size;
  if (now === fitSeen) return;
  fitSeen = now;
  refreshFit(box);
}, 300);
/** A status line, with the thin warning of a grated deck after it. */
const withThin = (line, id, sizes, units) => (id === 'gratedDeck' ? [line, ...thinText(sizes, units)].join(' ') : line);
const kebab = (id) => id.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());   // lang keys are lower case words
const name = (id) => shWord('sh.shape.' + kebab(id));
function drawIcon(canvas, id) {
  const solid = makeShape(id, defaultSizes(id));
  const c = canvas.getContext('2d');
  if (!c || !solid) return;
  const S = canvas.width;
  c.clearRect(0, 0, S, S);
  c.lineJoin = 'round'; c.lineWidth = 0.6;
  for (const f of iconFaces(solid)) {
    const g = Math.round(70 + 150 * f.shade);
    c.fillStyle = `rgb(${g - 20},${g},${Math.min(255, g + 25)})`; c.strokeStyle = `rgb(${Math.round(g * 0.45)},${Math.round(g * 0.5)},${Math.round(g * 0.6)})`;
    c.beginPath();
    f.loop.forEach(([x, y], i) => (i ? c.lineTo(x * S * 0.92 + S * 0.04, y * S * 0.92 + S * 0.04) : c.moveTo(x * S * 0.92 + S * 0.04, y * S * 0.92 + S * 0.04)));
    c.closePath(); c.fill();
    if (f.loop.length < 60) { if (solid.faces.length > 2000) c.strokeStyle = c.fillStyle; c.stroke(); }   // thousands of small faces: dark edges would blot out the picture
  }
}

/** One placement: a new mesh object for shape `id` at `sizes`, in the context at `path`, with local matrix `local`. */
const putShape = (m, id, sizes, path, local) => {
  const c = m.context(path) || m.context([]);
  const d = m.newMeshDef(shapeMesh(makeShape(id, sizes)), name(id));
  d.shape = recipeOf(id, sizes, d.mesh);   // 0.15 MW.608: the recipe stays with the shape, so its handles can size it again
  const iid = m.place(c.def, d.id, local);
  markCutter(m, c.def, iid, id);
  return iid;
};

/** The browser store, or null where the page may not use one. */
const store = () => { try { return window.localStorage; } catch { return null; } };

let unsavedHidden = null;   // the choice for this visit while the store cannot be written
const hiddenTabs = () => unsavedHidden ?? loadHiddenTabs(store(), TABS);
function setHiddenTabs(list) { unsavedHidden = saveHiddenTabs(store(), list, TABS) ? null : list; }
let forMoment = false;   // the tab in view is a hidden one that the app went to (see keepSelection)
let redrawTabs = () => {};   // draws the row of tabs and the ticks again from the stored choice
/** A placing that succeeded goes to the front of Recently used; the tab is drawn again if it is showing. */
function remember(kind, id, sizes) {
  noteRecent(store(), kind, id, sizes);
  if (cur.group === 'recent' && !cur.query.trim()) showTiles();
}

const shift = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
/** Put the current choice (a shape, letter, starter model or kept shape) on world point p standing along n. */
function place(tool, p, n, onFace = false) {
  last = null;
  // 0.16 MW.1718: a cutter put on a face goes into the body, not out of it (on the ground it stands upward as any shape)
  if (onFace && cur.kind === 'shape' && isCutter(cur.id)) n = [-n[0], -n[1], -n[2]];
  if (cur.kind === 'letter') { placeLetter(tool, p, n); return true; }
  if (cur.kind === 'starter') { if (cur.start === 'nameTag' && tagFilled()) { placeNameTag(tool, p, n); return true; } return placeStarter(tool, p, n); }
  if (cur.kind === 'mine') return placeMine(tool, p, n);
  return placeShape(tool, p, n);
}
function ctxMatrix(tool, p, n) {
  const h = tool.h, path = h.path.slice(), ctx = h.model.context(path) || h.model.context([]);
  return { h, path, local: mmul(ctx.inv, placeMatrix(p, n, tool.T.axes().x)), ctx };
}
function placeStarter(tool, p, n) {
  const { h, path, local } = ctxMatrix(tool, p, n), id = cur.start, parts = startParts(id);
  if (!parts) return false;
  let iid;
  try {
    iid = h.model.change(t('sh.undo', { name: t('sh.start.' + kebab(id)) }), (m) => {
      const c = m.context(path) || m.context([]), g = m.newDef('group', t('sh.start.' + kebab(id)));
      for (const q of parts) m.place(g, m.newMeshDef(shapeMesh(q.solid), name(q.shape)).id, q.m);
      return m.place(c.def, g.id, local);
    });
  } catch (err) { h.print(t('sh.failed', { error: err.message })); return false; }
  h.changed(); h.setSel([{ t: 'i', id: iid }]);
  h.print(t('sh.placed', { name: t('sh.start.' + kebab(id)) }));
  remember('starter', id);
  return true;
}
function placeMine(tool, p, n) {
  const e = loadMine(localStorage).find((q) => q.id === cur.mine);
  if (!e) { tool.h.print(t('sh.mine.gone')); return false; }
  const { h, path, ctx } = ctxMatrix(tool, p, n), b = e.clip.box, ok3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  const off = b && ok3(b.min) && ok3(b.max) ? shift(-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, -b.min[2]) : ident();
  const M = mmul(placeMatrix(p, n, tool.T.axes().x), off);
  let sel;
  try { sel = h.model.change(t('sh.undo', { name: e.name }), (m) => m.pasteClip(path, e.clip, M), [ctx.def.id]); } catch (err) { h.print(t('sh.failed', { error: err.message })); return false; }
  h.changed(); h.setSel(sel);
  h.print(t('sh.placed', { name: e.name }));
  remember('mine', e.id);
  return true;
}
/* ---------- the name tag with a name and a logo (0.15 MW.751) ---------- */

const tagRing = () => (cur.tag.cableOn ? cur.tag.ringCable : cur.tag.ringPlain);
const tagFilled = () => !!(cur.tag.name.trim() || cur.tag.logo || cur.tag.cableOn || !tagRing());
const tagLibs = () => Promise.all([import('./shapes-shelf-nametag.js'), import('./solids.js').then((L) => L.manifold()), import('./text3d.js')]);
const tagOptions = () => ({ name: cur.tag.name, letter: cur.tag.letter, logo: cur.tag.logo, logoHeight: cur.tag.logoHeight, side: cur.tag.side, ring: tagRing(), cable: cur.tag.cableOn ? { diameter: cur.tag.cable, grip: cur.tag.grip } : null });
const tagError = (e) => (/^logo\./.test(e.message) ? t('sh.tag.err.' + e.message.slice(5)) : /^cable\./.test(e.message) ? t('sh.tag.cable-err.' + e.message.slice(6)) : t('sh.failed', { error: e.message }));
const dropTag = (q) => { q?.name?.delete?.(); q?.logo?.delete?.(); };
let tagBusy = false;
async function placeNameTag(tool, p, n) {
  const h = tool.h, opts = tagOptions(), raise = cur.tag.raise, title = t('sh.start.name-tag');
  if (tagBusy) return;
  tagBusy = true;
  let q = null;
  try {
    let N, M, T3;
    try { h.print(t('sh.tag.loading')); [N, M, T3] = await tagLibs(); } catch { h.print(t('sh.tag.noload')); return; }
    const { path, local } = ctxMatrix(tool, p, n);
    let iid;
    try {
      q = N.tagPieces(M, opts);
      iid = h.model.change(t('sh.undo', { name: title }), (m) => {
        const c = m.context(path) || m.context([]), g = m.newDef('group', title);
        if (q.body) m.place(g, m.newMeshDef(shapeMesh(q.body), t('sh.tag.cable-part')).id, ident());
        for (const r of [q.plate, q.ring]) if (r) m.place(g, m.newMeshDef(shapeMesh(makeShape(r.shape, r.sizes)), name(r.shape)).id, shift(...r.at));
        if (q.name) m.place(g, T3.crossDef(M, m, q.name, { depth: raise, name: opts.name.trim().slice(0, NAME_MAX) }).id, shift(0, 0, q.top));
        if (q.logo) m.place(g, T3.crossDef(M, m, q.logo, { depth: raise, name: t('sh.tag.logo') }).id, shift(0, 0, q.top));
        return m.place(c.def, g.id, local);
      });
    } catch (err) { h.print(tagError(err)); return; }
    h.changed(); h.setSel([{ t: 'i', id: iid }]);
    h.print(t('sh.placed', { name: title }) + (q.missing ? ' ' + t('sh.tag.missing', { n: q.missing }) : ''));
    remember('starter', 'nameTag');
  } finally { dropTag(q); tagBusy = false; }
}
/** A picture our own readers cannot open, read by the page's decoder: three channels on white. */
async function decodePicture(bytes) {
  const bmp = await createImageBitmap(new Blob([bytes]));
  try {
    if (bmp.width * bmp.height > 25e6) return null;
    const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, bmp.width, bmp.height); g.drawImage(bmp, 0, 0);
    const rgba = g.getImageData(0, 0, bmp.width, bmp.height).data, data = new Uint8Array(bmp.width * bmp.height * 3);
    for (let i = 0, o = 0; o < data.length; i += 4, o += 3) { data[o] = rgba[i]; data[o + 1] = rgba[i + 1]; data[o + 2] = rgba[i + 2]; }
    return { w: bmp.width, h: bmp.height, channels: 3, data };
  } finally { bmp.close(); }
}
let fileTurn = 0;
async function loadLogo(file) {
  const h = active?.h, turn = ++fileTurn;
  if (!h || !file) return;
  let N, M;
  try { h.print(t('sh.tag.loading')); [N, M] = await tagLibs(); } catch { h.print(t('sh.tag.noload')); return; }
  try {
    if (file.size > N.MAX_IMAGE) throw new Error('logo.big');   // before the file is read into memory
    const logo = await N.readLogo(new Uint8Array(await file.arrayBuffer()), { decodeJpeg: decodePicture });
    N.logoCross(M, logo, cur.tag.logoHeight).delete();   // the outlines must make a solid before the file is taken
    if (turn !== fileTurn) return;
    cur.tag.logo = logo; cur.tag.file = String(file.name).slice(0, 80);
    showSizes();
    h.print(t('sh.tag.loaded', { name: cur.tag.file }) + (logo.left ? ' ' + t('sh.tag.left-out', { n: logo.left }) : ''));
  } catch (err) {
    if (turn !== fileTurn) return;
    showSizes();
    h.print(tagError(err));
  }
}
let previewTurn = 0;
/** The tag as it will come in, seen from above; hidden while there is neither a name nor a logo (the plain tag). */
async function drawTag() {
  const turn = ++previewTurn, box = panel?.querySelector('[data-sh-tag-view]');
  if (!box) return;
  const cv = box.querySelector('canvas'), note = box.querySelector('[data-sh-tag-size]');
  const end = box.querySelector('[data-sh-tag-end]');
  end.hidden = true;
  if (!tagFilled()) { box.hidden = true; return; }
  let q = null;
  try {
    const [N, M] = await tagLibs();
    if (turn !== previewTurn) return;
    q = N.tagPieces(M, tagOptions());
    const x0 = q.ring ? q.ring.at[0] - q.ring.sizes.size / 2 : -q.w / 2, x1 = q.w / 2, pad = 6, k = Math.min((320 - 2 * pad) / (x1 - x0), (240 - 2 * pad) / q.h);
    cv.width = 320; cv.height = Math.ceil(q.h * k + 2 * pad);
    const c = cv.getContext('2d'), ox = (320 - (x1 - x0) * k) / 2 - x0 * k, oy = cv.height / 2, X = (x) => ox + x * k, Y = (y) => oy - y * k;
    c.fillStyle = 'rgb(170,198,224)';
    c.beginPath(); c.roundRect(X(-q.w / 2), Y(q.h / 2), q.w * k, q.h * k, q.plate ? q.plate.sizes.corner * Math.min(q.w, q.h) * k : 0); c.fill();
    if (q.ring) {
      const ro = (q.ring.sizes.size / 2) * k;
      c.beginPath(); c.arc(X(q.ring.at[0]), Y(0), ro, 0, 7); c.arc(X(q.ring.at[0]), Y(0), ro * (1 - q.ring.sizes.wall), 0, 7, true); c.fill('evenodd');
    }
    if (q.section) drawEnd(end, q.section);
    c.fillStyle = 'rgb(40,66,94)';
    for (const cs of [q.name, q.logo]) {
      if (!cs) continue;
      c.beginPath();
      for (const l of cs.toPolygons()) { l.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.closePath(); }
      c.fill('evenodd');
    }
    const units = active?.h.units || 'm';
    note.textContent = t('sh.tag.plate', { width: formatLength(q.w, units), height: formatLength(q.h, units) }) + (q.missing ? ' ' + t('sh.tag.missing', { n: q.missing }) : '');
    cv.hidden = false; box.hidden = false;
  } catch (err) {
    if (turn !== previewTurn) return;
    cv.hidden = true; box.hidden = false; note.textContent = tagError(err);
  } finally { dropTag(q); }
}
/** The cable label seen from its end, to scale: plate and clip, and the cable dashed in the bore. */
function drawEnd(cv, s) {
  const xs = s.loop.map((q) => q[0]), ys = s.loop.map((q) => q[1]), pad = 6;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), top = Math.max(...ys), k = Math.min((320 - 2 * pad) / (x1 - x0), (160 - 2 * pad) / top);
  cv.width = 320; cv.height = Math.ceil(top * k + 2 * pad);
  const c = cv.getContext('2d'), X = (x) => (320 - (x1 - x0) * k) / 2 + (x - x0) * k, Y = (y) => pad + (top - y) * k;
  c.fillStyle = 'rgb(170,198,224)';
  c.beginPath(); s.loop.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.closePath(); c.fill();
  c.strokeStyle = 'rgb(40,66,94)'; c.lineWidth = 1.5; c.stroke();
  c.setLineDash([4, 3]); c.strokeStyle = 'rgb(255,150,50)';   // the cable
  c.beginPath(); c.arc(X(0), Y(s.center), ((s.bore - 0.0002) / 2) * k, 0, 7); c.stroke();
  cv.hidden = false;
}
/** The Name tag card: a name, its sizes, the Logo section and the preview. */
function tagCard() {
  const units = active?.h.units || 'm', tag = cur.tag;
  const row = (key, id, input) => el('label', { className: 'mc-sh-row', for: id }, el('span', {}, t(key)), input);
  const sizeRow = (k, key) => {
    const p = TAG_SIZES.find((q) => q.k === k), id = 'mc-sh-tag-' + k;
    const input = el('input', { type: 'text', className: 'mc-input', id, value: formatLength(tag[k], units), autocomplete: 'off', dataset: { shTag: k, comma: '' } });   // MW.1746: data-comma reads 2,5
    input.addEventListener('change', () => {
      const v = parseLength(input.value, units);
      if (v === null || !Number.isFinite(v)) active?.h.print(t('sh.size.bad', { names: t(key) })); else tag[k] = Math.max(p.min, Math.min(p.max, v));
      input.value = formatLength(tag[k], units);
      drawTag();
    });
    return row(key, id, input);
  };
  const nameIn = el('input', { type: 'text', className: 'mc-input', id: 'mc-sh-tag-name', value: tag.name, maxLength: NAME_MAX, placeholder: t('sh.tag.name-ph'), autocomplete: 'off', dataset: { shTag: 'name' } });
  nameIn.addEventListener('input', () => { tag.name = nameIn.value; drawTag(); });
  const file = el('input', { type: 'file', className: 'mc-input', id: 'mc-sh-tag-file', accept: '.svg,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg', dataset: { shTag: 'file' } });
  file.addEventListener('change', () => loadLogo(file.files[0]));
  const side = el('select', { className: 'mc-input', id: 'mc-sh-tag-side', dataset: { shTag: 'side' } }, ...TAG_SIDES.map((v) => el('option', { value: v }, t('sh.tag.side.' + v))));
  side.value = tag.side;
  side.addEventListener('change', () => { tag.side = side.value; drawTag(); });
  let loaded = null;
  if (tag.logo) {
    const off = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shTagRemove: '' } }, t('sh.tag.remove'));
    off.addEventListener('click', () => { ++fileTurn; tag.logo = null; tag.file = ''; showSizes(); });
    loaded = el('div', { className: 'mc-sh-row', dataset: { shTagLoaded: '' } }, el('span', { className: 'mc-sh-tag-file' }, tag.file), off);
  }
  const tick = (key, id, on, set) => {
    const input = el('input', { type: 'checkbox', id: 'mc-sh-tag-' + id, checked: on, dataset: { shTag: id } });
    input.addEventListener('change', () => { set(input.checked); showSizes(); panel?.querySelector('#mc-sh-tag-' + id)?.focus(); });
    return el('label', { className: 'mc-sh-row', for: 'mc-sh-tag-' + id }, el('span', {}, t(key)), input);
  };
  const cableRows = [tick('sh.tag.cable', 'cableOn', tag.cableOn, (v) => { tag.cableOn = v; })];
  if (tag.cableOn) {
    // not held to the limits: a size outside them is kept and refused in words under the preview
    const numberRow = (k, key, id, show, read) => {
      const input = el('input', { type: 'text', className: 'mc-input', id, value: show(tag[k]), autocomplete: 'off', inputMode: 'decimal', dataset: { shTag: k } });
      input.addEventListener('change', () => {
        const v = read(input.value);
        if (v === null || !Number.isFinite(v) || v <= 0) active?.h.print(t('sh.size.bad', { names: t(key) })); else tag[k] = v;
        input.value = show(tag[k]);
        drawTag();
      });
      return row(key, id, input);
    };
    cableRows.push(numberRow('cable', 'sh.tag.cable-size', 'mc-sh-tag-cable', (v) => formatLength(v, units), (s) => parseLength(s, units)),
      numberRow('grip', 'sh.tag.grip', 'mc-sh-tag-grip', (v) => String(v), (s) => Number(String(s).replace('%', '').replace(',', '.').trim())));
  }
  cableRows.push(tick('sh.tag.ring', 'ring', tagRing(), (v) => { if (tag.cableOn) tag.ringCable = v; else tag.ringPlain = v; }));
  return [
    el('strong', {}, t('sh.start.name-tag')),
    row('sh.tag.name', 'mc-sh-tag-name', nameIn), sizeRow('letter', 'sh.tag.letter'), sizeRow('raise', 'sh.tag.raise'),
    el('strong', {}, t('sh.tag.logo')),
    el('label', { className: 'mc-note', for: 'mc-sh-tag-file' }, t('sh.tag.file')), file,
    ...(loaded ? [loaded] : []),
    row('sh.tag.side', 'mc-sh-tag-side', side), sizeRow('logoHeight', 'sh.tag.logo-height'),
    ...cableRows,
    el('div', { className: 'mc-sh-tag-view', hidden: true, dataset: { shTagView: '' } },
      el('canvas', { width: 320, height: 200, role: 'img', 'aria-label': t('sh.tag.preview') }),
      el('canvas', { width: 320, height: 160, role: 'img', hidden: true, 'aria-label': t('sh.tag.end-view'), dataset: { shTagEnd: '' } }), el('p', { className: 'mc-note', role: 'status', dataset: { shTagSize: '' } })),
    el('p', { className: 'mc-note' }, t('sh.tag.note')),
    ...(tag.cableOn ? [el('p', { className: 'mc-note', dataset: { shTagCableNote: '' } }, t('sh.tag.cable-note'))] : []),
  ];
}

let letterBusy = false;
async function placeLetter(tool, p, n) {
  const h = tool.h, ch = cur.letter, sz = { ...cur.lsizes };
  if (letterBusy) return;
  letterBusy = true;
  try {
    let T3, M;
    try { h.print(t('sh.letter.loading')); [T3, M] = await Promise.all([import('./text3d.js'), import('./solids.js').then((L) => L.manifold())]); } catch { h.print(t('sh.letter.noload')); return; }
    const { path, local } = ctxMatrix(tool, p, n);
    let iid;
    try {
      iid = h.model.change(t('sh.undo', { name: ch }), (m) => {
        const d = T3.textDef(M, m, ch, { height: sz.height, depth: sz.depth, name: ch }), c = m.context(path) || m.context([]), bb = m.bbox(d, ident());
        return m.place(c.def, d.id, mmul(local, bb ? shift(-(bb.min[0] + bb.max[0]) / 2, -(bb.min[1] + bb.max[1]) / 2, 0) : ident()));
      });
    } catch (err) { h.print(t('sh.failed', { error: err.message })); return; }
    h.changed(); h.setSel([{ t: 'i', id: iid }]);
    h.print(t('sh.placed', { name: ch }));
    remember('letter', ch, sz);
  } finally { letterBusy = false; }
}

/** Put the current shape on world point p standing along n (one undo step). */
function placeShape(tool, p, n) {
  const T = tool.T, h = tool.h, path = h.path.slice();
  const ctx = h.model.context(path) || h.model.context([]);
  const local = mmul(ctx.inv, placeMatrix(p, n, T.axes().x));
  const id = cur.id, sizes = { ...cur.sizes };
  let iid;
  try { iid = h.model.change(t('sh.undo', { name: name(id) }), (m) => putShape(m, id, sizes, path, local)); } catch (err) { h.print(t('sh.failed', { error: err.message })); return false; }
  last = { step: h.model.lastStep(), id, path, local, iid };
  keepTyped(id, sizes);
  fitLine = null;
  h.changed();
  h.setSel([{ t: 'i', id: iid }]);
  h.print(withThin(t('sh.placed', { name: name(id) }), id, sizes, h.units));
  remember('shape', id, sizes);
  return true;
}
/** Where the pointer's ray lands: the ground or a face, and which way is up there. */
function landing(tool, ev) {
  const r = tool.T.snap(ev);
  let n = r.face ? norm(r.face.n) : tool.T.axes().z;
  if (r.face && dot(n, sub(tool.h.cam.eye, r.p)) < 0) n = [-n[0], -n[1], -n[2]];
  return { p: r.p, n, face: !!r.face };
}
function insertMiddle() {
  if (!active) return;
  const c = active.h.cam.target || [0, 0, 0], ax = active.T.axes();
  place(active, [c[0], c[1], ax.o ? ax.o[2] : 0], ax.z);
}
function dropAt(e) {
  if (!active || !e.dataTransfer?.types?.includes(MIME)) return;
  e.preventDefault(); e.stopPropagation();
  const [kind, id] = e.dataTransfer.getData(MIME).split(':');
  dropPoint(kind, id, e.clientX, e.clientY);
}
/** Choose a picture and put it down where the point (client coordinates) is in the view; the mouse drop and the touch drop both end here. */
function dropPoint(kind, id, clientX, clientY) {
  if (!active || !pick(kind, id)) return false;
  const r = window.modelcraft.ui.over.getBoundingClientRect();
  const l = landing(active, { x: clientX - r.left, y: clientY - r.top, shift: false, ctrl: false, alt: false });
  place(active, l.p, l.n, l.face);
  return true;
}
/** 0.16 MW.1091: is this client point on the view itself (not on the shelf or another panel)? */
function overView(x, y) {
  const over = window.modelcraft?.ui?.over, hit = document.elementFromPoint(x, y);
  return !!(over && hit && over.contains(hit) && !hit.closest('.mc-sh, .mc-panel, dialog, [role="dialog"]'));
}
/**
 * 0.16 MW.1091: a finger or a pen on a tile. Press and hold a quarter second, then drag: a ghost follows the pointer a little above
 * it and lifting over the view puts the shape down at the pointer's point. A quick swipe stays the browser's scroll. Mouse unchanged.
 */
function touchTile(b, kind, id) {
  let hold = null, pid = null, ghost = null, drag = null, armedNow = false;
  const end = (place) => {
    const g = ghost;
    clearTimeout(hold); hold = null;
    if (g) g.remove();
    ghost = null;
    if (pid != null) { try { b.releasePointerCapture(pid); } catch {} }
    pid = null; drag = null;
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onOther, true);
    if (armedNow) { armedNow = false; b.draggable = true; }
    return place;
  };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } };
  const onOther = (e) => { if (e.pointerId !== pid) end(false); };   // a second finger ends it, nothing placed
  const follow = (x, y) => { if (ghost) { ghost.style.left = x + 'px'; ghost.style.top = y + 'px'; } };
  const arm = (x, y) => {
    if (!drag || armedNow) return;
    armedNow = true;
    pick(kind, id);
    b.dispatchEvent(new Event('touchdragstart'));   // a recent entry brings its sizes back
    try { b.setPointerCapture(pid); } catch {}
    const src = b.querySelector('canvas'), cv = el('canvas', { width: 64, height: 64, className: 'mc-sh-ghost', 'aria-hidden': 'true', dataset: { shGhost: '' } });
    if (src) cv.getContext('2d').drawImage(src, 0, 0);
    document.body.append(cv); ghost = cv; follow(x, y);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onOther, true);
  };
  b.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (e.isPrimary === false) return;
    end(false);
    pid = e.pointerId; drag = touchDrag();
    drag.down(e.clientX, e.clientY, e.timeStamp);
    b.draggable = false;
    const x = e.clientX, y = e.clientY;
    hold = setTimeout(() => { hold = null; if (drag && drag.arm(performance.now() + 5)) arm(x, y); }, 250);
    b.addEventListener('pointerup', up, { once: true }); b.addEventListener('pointercancel', cancel, { once: true });
  });
  const lastXY = { x: 0, y: 0 };
  b.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== pid) return;
    lastXY.x = e.clientX; lastXY.y = e.clientY;
    const r = drag.move(e.clientX, e.clientY, e.timeStamp);
    if (r === 'scroll') { clearTimeout(hold); hold = null; end(false); return; }   // the browser keeps the gesture
    if (armedNow) { e.preventDefault(); follow(e.clientX, e.clientY); }
  });
  function up(e) {
    b.removeEventListener('pointercancel', cancel);
    if (!armedNow) { end(false); b.draggable = true; return; }   // a tap: the click event chooses it
    const x = e.clientX, y = e.clientY, r = b.getBoundingClientRect();
    const onTile = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    end(true);
    if (!onTile && overView(x, y)) dropPoint(kind, id, x, y);
    b.draggable = true;
  }
  function cancel() { b.removeEventListener('pointerup', up); end(false); b.draggable = true; }
  // once armed the page must neither scroll nor open its own drag or menu
  b.addEventListener('touchmove', (e) => { if (armedNow && e.cancelable) e.preventDefault(); }, { passive: false });
  b.addEventListener('contextmenu', (e) => { if (drag || armedNow) e.preventDefault(); });
}

/* `mm`: a length that is typed and shown as a bare number of millimetres, whatever the model's unit. */
const mmText = (v) => String(+(v * 1000).toFixed(3));
const sizeText = (p, v, units) => (p.angle ? +v.toFixed(1) + '°' : p.mm ? mmText(v) : p.auto && !v ? t('sh.auto') : p.int ? String(v) : isRatio(p) ? Math.round(v * 100) + ' %' : p.fine ? fineLength(v, units) : p.exact ? exactLength(v, units) : formatLength(v, units));
/** A fit the person changed becomes the start of new bricks once a brick has it. */
function keepTyped(id, sizes) {
  if (!STUD_IDS.includes(id) || !cur.fitTyped) return;
  keepStudFit(store(), sizes.fit);
  cur.fitTyped = false;
}
/** Typed sizes: read, keep inside the limits, show what was kept, and change the shape just placed if nothing newer was done. */
function applySizes() {
  const h = active?.h;
  if (!h || !panel) return;
  const fields = {};
  panel.querySelectorAll('[data-sh-size]').forEach((i) => { fields[i.dataset.shSize] = i.value; });
  // sizes the form does not show keep their values
  for (const p of shapeSizes(cur.id) || []) if (!(p.k in fields)) fields[p.k] = p.choices ? String(cur.sizes[p.k]) : sizeText(p, cur.sizes[p.k], h.units);
  // an angle outside its range is refused in words, not forced into it
  for (const p of shapeSizes(cur.id) || []) {
    if (!p.angle) continue;
    const v = Number(fields[p.k].trim().replace(',', '.').replace(/\s*(°|deg)$/i, '') || NaN);
    if (Number.isFinite(v) && (v < p.min || v > p.max)) { showSizes(); h.print(shWord('sh.roof.bad.angle', { name: shWord('sh.size.' + p.k), min: p.min, max: p.max })); return; }
  }
  const { sizes, errors } = typedSizes(cur.id, fields, (text, p) => {
    if (thousandsWords(text)) return p.int && /^\s*\d/.test(text) ? countTyped(text) : null;   // 1,000: a count is a thousand, a size is refused
    const s = text.trim().replace(',', '.');
    if (p.choices) return Number(s);
    if (text === sizeText(p, cur.sizes[p.k], h.units)) return cur.sizes[p.k];   // not typed in: keep every digit
    if (p.mm && /^\d*\.?\d+$/.test(s)) return Number(s) / 1000;
    if (p.auto && (!s || s.toLowerCase() === t('sh.auto').toLowerCase())) return 0;
    if (p.angle) { const m = /^(\d+(\.\d+)?)\s*(°|deg)?$/i.exec(s); return m ? Number(m[1]) : null; }
    if (p.int) return /^\d+(\.\d+)?$/.test(s) ? Math.round(Number(s)) : null;
    if (isRatio(p)) { const m = /^(\d+(\.\d+)?)\s*%?$/.exec(s); return m ? Number(m[1]) / 100 : null; }
    return parseLength(s, h.units);
  }, cur.sizes);
  for (const k of errors) delete sizes[k];   // a size that could not be read keeps what it was
  const kept = { ...cur.sizes, ...sizes };
  // a studded brick: leaving the kind that fixes a count gives that count its usual value again
  if (cur.id === 'studBrick' && kept.kind !== cur.sizes.kind) {
    const d = defaultSizes('studBrick');
    if (cur.sizes.kind === 1) kept.plates = d.plates;
    if (cur.sizes.kind === 4) { kept.nx = d.nx; kept.ny = d.ny; }
  }
  if (STUD_IDS.includes(cur.id) && sizes.fit !== undefined && sizes.fit !== cur.sizes.fit) cur.fitTyped = true;
  let refused = shapeProblem(cur.id, kept), lowered = null;
  // the seat switched on with a depth that does not fit: its box was hidden until now, so a depth that fits is taken
  if (refused === 'deep' && kept.seat && !cur.sizes.seat) {
    kept.seatdepth = Math.max(1e-4, houseRoofPlan({ ...kept, seatdepth: 1e-4 }).seatRoom / 2);
    refused = shapeProblem(cur.id, kept);
    if (!refused) lowered = shWord('sh.roof.seat.less', { d: exactLength(kept.seatdepth, h.units) });
  }
  if (refused) { showSizes(); h.print(problemWords(refused, (v) => fineLength(Math.ceil(v * 1e4) / 1e4, h.units))); return; }
  cur.sizes = clampSizes(cur.id, kept);
  fitLine = null;
  showSizes();
  if (errors.length) { h.print(thousandsWords(...errors.map((k) => fields[k])) || t('sh.size.bad', { names: errors.map((k) => shWord('sh.size.' + (shapeSizes(cur.id).find((p) => p.k === k)?.word || k))).join(', ') })); return; }
  if (last && last.id === cur.id) {
    const { step, id, path, local } = last, sz = { ...cur.sizes };
    let iid = null, at = local;
    if (fromMiddle) {   // the middle of the shape as it stands now stays where it is
      const placed = (h.model.context(path) || h.model.context([])).def.insts.get(last.iid), mesh = placed && h.model.def(placed.def)?.mesh;
      if (mesh) at = keepMiddle(placed.m, mesh, shapeMesh(makeShape(id, sz)));
    }
    if (h.model.amendLast(step, (m) => { iid = putShape(m, id, sz, path, at); })) {
      last = { ...last, step: h.model.lastStep(), local: at, iid };
      h.changed(); h.setSel([{ t: 'i', id: iid }]);
      keepTyped(id, sz);
      h.print([withThin(t('sh.resized', { name: name(id) }), id, sz, h.units), lowered].filter(Boolean).join(' '));
      remember('shape', id, sz);
      return;
    }
    last = null;
  }
  h.print([withThin(t('sh.size.next', { name: name(cur.id) }), cur.id, cur.sizes, h.units), lowered].filter(Boolean).join(' '));
}
function applyLetterSizes() {
  const h = active?.h;
  if (!h || !panel) return;
  const bad = [];
  for (const p of LETTER_SIZES) {
    const f = panel.querySelector(`[data-sh-size="${p.k}"]`), v = f ? parseLength(f.value, h.units) : null;
    if (v === null || !Number.isFinite(v)) bad.push(p.k); else cur.lsizes[p.k] = Math.max(p.min, Math.min(p.max, v));
  }
  showSizes();
  h.print(bad.length ? t('sh.size.bad', { names: bad.map((k) => t('sh.size.' + k)).join(', ') }) : t('sh.size.next', { name: cur.letter }));
}
/** 0.16 MW.1719: what lies where, what to print how, and the joint. */
function eggNotes(sizes, units) {
  const q = eggPlanOf(sizes), lines = [shWord('sh.egg.halves')];
  lines.push(sizes.base ? shWord('sh.egg.flats', { d: fineLength(Math.max(sizes.hole ? sizes.holed + 0.002 : 0, 0.003), units) }) : shWord('sh.egg.points'));
  if (!q.problem) lines.push(shWord('sh.egg.joint.' + ['slipfit', 'clickbead', 'thread'][sizes.joint], { p: fineLength(q.pitch, units) }) + (q.slits ? ' ' + shWord('sh.egg.slits') : ''));
  return lines.map((s) => el('p', { className: 'mc-note', role: 'status', dataset: { shEgg: '' } }, s));
}
/** 0.16 MW.1739: the selected arrow (the one just placed is) as an exact body in Surfaces. */
function exactButton() {
  const b = el('button', { type: 'button', className: 'btn-line btn-sm-cc', title: t('sh.exact.title'), dataset: { shExact: '' } }, t('sh.exact.make'));
  b.addEventListener('click', () => {
    const h = active?.h, sel = h?.sel || [];
    if (h) makeExactBody({ model: h.model, path: h.path.slice(), iid: sel.length === 1 && sel[0].t === 'i' ? sel[0].id : null, print: (s) => h.print(s) });
  });
  return b;
}
function showSizes() {
  const box = panel?.querySelector('[data-sh-sizes]');
  if (!box) return;
  const units = active?.h.units || 'm';
  if (cur.kind === 'starter' && cur.start === 'nameTag') { box.replaceChildren(...tagCard()); drawTag(); return; }
  if (cur.kind === 'starter' || cur.kind === 'mine') { box.replaceChildren(el('p', { className: 'mc-note' }, t(cur.kind === 'starter' ? 'sh.start.note' : 'sh.mine.note'))); return; }
  if (cur.kind === 'letter') {
    box.replaceChildren(el('strong', {}, t('sh.sizes', { name: cur.letter })), ...LETTER_SIZES.map((p) => {
      const input = el('input', { type: 'text', className: 'mc-input', id: 'mc-sh-l-' + p.k, value: formatLength(cur.lsizes[p.k], units), autocomplete: 'off', dataset: { shSize: p.k, comma: '' } });
      input.addEventListener('change', applyLetterSizes);
      return el('label', { className: 'mc-sh-row', for: 'mc-sh-l-' + p.k }, el('span', {}, t('sh.size.' + p.k)), input);
    }), el('p', { className: 'mc-note' }, t('sh.letter.note')));
    return;
  }
  box.replaceChildren(el('strong', {}, t('sh.sizes', { name: name(cur.id) })),
    ...(shapeSizes(cur.id) || []).filter((p) => !p.show || p.show(cur.sizes)).map((p) => {
      const input = p.choices
        ? el('select', { className: 'mc-input', id: 'mc-sh-' + p.k, dataset: { shSize: p.k } }, ...p.choices.map((c, i) => el('option', { value: String(i) }, shWord('sh.choice.' + c))))
        : el('input', { type: 'text', className: 'mc-input', id: 'mc-sh-' + p.k, value: sizeText(p, cur.sizes[p.k], units), autocomplete: 'off', dataset: { shSize: p.k, comma: '' } });
      if (p.choices) input.value = String(cur.sizes[p.k]);
      input.addEventListener('change', applySizes);
      return el('label', { className: 'mc-sh-row', for: 'mc-sh-' + p.k }, el('span', {}, shWord('sh.size.' + (p.word || p.k))), input);
    }));
  if (STUD_IDS.includes(cur.id)) box.querySelector('[data-sh-size="fit"]')?.closest('label').after(fitControls());
  if (fromMiddle === null) fromMiddle = loadFromMiddle(store());
  const mid = el('input', { type: 'checkbox', id: 'mc-sh-frommiddle', checked: fromMiddle, dataset: { shFromMiddle: '' } });
  mid.addEventListener('change', () => {
    fromMiddle = mid.checked;
    saveFromMiddle(store(), fromMiddle);
    midNote.hidden = !fromMiddle;
    active?.h.print(t(fromMiddle ? 'sh.middle.on' : 'sh.middle.off'));
  });
  const midNote = el('p', { className: 'mc-note', hidden: !fromMiddle, dataset: { shMiddleNote: '' } }, t('sh.middle.note'));
  box.append(el('label', { className: 'mc-ptool-opt', for: 'mc-sh-frommiddle' }, mid, ' ', t('sh.middle.label')), midNote);
  if (EXACT_SHAPES.includes(cur.id)) box.append(exactButton());
  if (cur.id === 'gratedDeck') box.append(...deckNotes(cur.sizes, units));
  if (cur.id === 'brickArch' && !cur.sizes.piece) box.append(...brickNotes(cur.sizes));
  if (cur.id === 'brickCap') box.append(...capNotes(cur.sizes, units));
  if (cur.id === 'studBrick') box.append(...studNotes(cur.sizes, units));
  else if (STUD_IDS.includes(cur.id)) box.append(...pieceNotes(cur.id, cur.sizes, units));
  if (cur.id === 'houseRoof') box.append(...roofNotes(cur.sizes, units));
  if (cur.id === 'egg' && cur.sizes.make) box.append(...eggNotes(cur.sizes, units));
  if (cur.id === 'headForm') box.append(el('p', { className: 'mc-note', role: 'status', dataset: { shHead: '' } }, t('sh.head.round', { length: exactLength(headFormPlan(cur.sizes).round, units) })));
  if (cur.id === 'entryStair') box.append(el('p', { className: 'mc-note', role: 'status', dataset: { shStair: '' } }, stairText(cur.sizes, units)));
}
/** Choose one thing on the shelf: kind shape | letter | starter | mine. → false for an id that is not there. */
function pick(kind, id) {
  if (kind === 'shape' && SHAPES.some((s) => s.id === id)) { if (cur.id !== id) { cur.id = id; cur.sizes = startSizes(id, store()); cur.fitTyped = false; fitLine = null; } }
  else if (kind === 'letter' && LETTERS.includes(id)) cur.letter = id;
  else if (kind === 'starter' && STARTERS.some((s) => s.id === id)) cur.start = id;
  else if (kind === 'mine' && loadMine(localStorage).some((s) => s.id === id)) cur.mine = id;
  else return false;
  cur.kind = kind;
  const now = kind + ':' + id;
  panel?.querySelectorAll('[data-sh-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shPick === now)));
  showSizes();
  return true;
}
const choose = (id) => pick('shape', id);

function drawLetter(canvas, ch) {
  const c = canvas.getContext('2d'), S = canvas.width, st = textStrokes(ch, { h: 1 }).lines;
  if (!c) return;
  c.clearRect(0, 0, S, S);
  let x0 = Infinity, x1 = -Infinity;
  for (const l of st) for (const [x] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const k = (S * 0.7) / Math.max(1, x1 - x0, 1), ox = (S - (x1 - x0) * k) / 2 - x0 * k;
  c.strokeStyle = getComputedStyle(canvas).color || '#555'; c.lineWidth = S * 0.1; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const l of st) { c.beginPath(); l.forEach(([x, y], i) => (i ? c.lineTo(ox + x * k, S * 0.85 - y * k) : c.moveTo(ox + x * k, S * 0.85 - y * k))); c.stroke(); }
}
function drawSolid(canvas, solid) {
  const c = canvas.getContext('2d'), S = canvas.width;
  if (!c || !solid) return;
  c.clearRect(0, 0, S, S); c.lineJoin = 'round'; c.lineWidth = 0.6;
  for (const f of iconFaces(solid)) {
    const g = Math.round(70 + 150 * f.shade);
    c.fillStyle = `rgb(${g - 20},${g},${Math.min(255, g + 25)})`; c.strokeStyle = `rgb(${Math.round(g * 0.45)},${Math.round(g * 0.5)},${Math.round(g * 0.6)})`;
    c.beginPath(); f.loop.forEach(([x, y], i) => (i ? c.lineTo(x * S * 0.92 + S * 0.04, y * S * 0.92 + S * 0.04) : c.moveTo(x * S * 0.92 + S * 0.04, y * S * 0.92 + S * 0.04))); c.closePath(); c.fill(); if (f.loop.length < 60) c.stroke();
  }
}
function drawPic(canvas, pic) {
  const c = canvas.getContext('2d'), S = canvas.width;
  c.clearRect(0, 0, S, S);
  if (!pic.length) return;
  c.fillStyle = 'rgb(140,170,200)'; c.strokeStyle = 'rgb(60,80,100)'; c.lineWidth = 1; c.lineJoin = 'round';
  c.beginPath(); pic.forEach(([x, y], i) => (i ? c.lineTo(x * S * 0.9 + S * 0.05, y * S * 0.9 + S * 0.05) : c.moveTo(x * S * 0.9 + S * 0.05, y * S * 0.9 + S * 0.05))); c.closePath(); c.fill(); c.stroke();
}

/** A tile: kind, id, label and how to draw it. */
function tile(kind, id, label, draw, extra = null) {
  const cv = el('canvas', { width: 64, height: 64, 'aria-hidden': 'true' });
  const b = el('button', { type: 'button', className: 'mc-sh-tile', title: label, draggable: 'true', 'aria-pressed': String(cur.kind === kind && ({ shape: cur.id, letter: cur.letter, starter: cur.start, mine: cur.mine })[kind] === id), dataset: { shPick: kind + ':' + id, ...(kind === 'shape' ? { shShape: id } : {}) } }, cv, el('span', {}, label));
  draw(cv);
  b.addEventListener('click', () => pick(kind, id));
  touchTile(b, kind, id);
  b.addEventListener('dragstart', (e) => { pick(kind, id); e.dataTransfer.setData(MIME, kind + ':' + id); e.dataTransfer.setData('text/plain', label); e.dataTransfer.effectAllowed = 'copy'; });
  return extra ? el('div', { className: 'mc-sh-cell' }, b, extra) : b;
}
const shapeTile = (s) => tile('shape', s.id, name(s.id), (cv) => drawIcon(cv, s.id));
const starterTile = (s) => tile('starter', s.id, t('sh.start.' + kebab(s.id)), (cv) => drawSolid(cv, startSolid(s.id)));
const letterTile = (ch) => tile('letter', ch, ch, (cv) => drawLetter(cv, ch));

/** The sizes a shape or letter was placed with, back in the size boxes. */
function recall(e) {
  if (e.kind === 'shape') cur.sizes = clampSizes(e.id, { ...defaultSizes(e.id), ...e.sizes });
  else for (const p of LETTER_SIZES) cur.lsizes[p.k] = e.sizes[p.k] ?? p.def;
  showSizes();
}
/** A tile of Recently used: the tile of its own tab; choosing it also brings back the sizes. */
function recentTile(e, mine) {
  const node = e.kind === 'shape' ? shapeTile(SHAPES.find((s) => s.id === e.id)) : e.kind === 'letter' ? letterTile(e.id)
    : e.kind === 'starter' ? starterTile(STARTERS.find((s) => s.id === e.id)) : mineTile(mine.find((m) => m.id === e.id));
  const b = node.matches('[data-sh-pick]') ? node : node.querySelector('[data-sh-pick]');
  // after the tile's own listeners, which choose it
  if (e.sizes) for (const type of ['click', 'dragstart', 'touchdragstart']) b.addEventListener(type, () => recall(e));
  return node;
}

function mineTile(e) {
  const rn = el('button', { type: 'button', className: 'btn-icon-cc', title: t('sh.mine.rename'), 'aria-label': t('sh.mine.rename') + ': ' + e.name, dataset: { shMineRename: e.id } }, el('i', { className: 'bi bi-pencil', 'aria-hidden': 'true' }));
  const del = el('button', { type: 'button', className: 'btn-icon-cc', title: t('sh.mine.delete'), 'aria-label': t('sh.mine.delete') + ': ' + e.name, dataset: { shMineDelete: e.id } }, el('i', { className: 'bi bi-trash', 'aria-hidden': 'true' }));
  rn.addEventListener('click', async () => {
    let nm = null;
    try { nm = await active?.h.askText(t('sh.mine.rename'), t('sh.mine.name'), e.name); } catch { nm = null; }
    if (nm == null) return;
    const r = renameMine(localStorage, e.id, nm);
    active?.h.print(r.ok ? t('sh.mine.renamed') : t('sh.mine.err.' + kebab(r.error)));
    showTiles();
  });
  del.addEventListener('click', () => {
    const r = deleteMine(localStorage, e.id);
    if (cur.mine === e.id) cur.mine = null;
    active?.h.print(r.ok ? t('sh.mine.deleted', { name: e.name }) : t('sh.mine.err.' + kebab(r.error)));
    showTiles();
  });
  return tile('mine', e.id, e.name, (cv) => drawPic(cv, e.pic), el('span', { className: 'mc-sh-cell-btns' }, rn, del));
}
/** A flat picture of the world points (mm) of the selection: the convex outline seen from the front right and above, fitted to 0..1. */
function picOf(tris) {
  const pts = [];
  for (const q of tris) for (const [x, y, z] of q.p) pts.push([(x - y) * 0.866, z + (x + y) * 0.5 * 0.5]);
  const hl = hull2(pts);
  if (hl.length < 3) return [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of hl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = 1 / (Math.max(x1 - x0, y1 - y0) || 1), ox = (1 - (x1 - x0) * k) / 2, oy = (1 - (y1 - y0) * k) / 2;
  return hl.slice(0, 200).map(([x, y]) => [+(ox + (x - x0) * k).toFixed(4), +(oy + (y1 - y) * k).toFixed(4)]);
}
function keepSelection(input) {
  const h = active?.h;
  if (!h) return;
  const sel = (h.sel || []).filter((s) => s.t !== 'g');
  if (!sel.length) { h.print(t('sh.mine.nosel')); return; }
  const clip = h.model.copyClip(h.path, sel);
  if (!clip) { h.print(t('sh.mine.err.no-clip')); return; }
  let pic = [];
  try { pic = picOf(printTriangles(h.model, { path: h.path, sel }).tris); } catch { pic = []; }
  const r = keepMine(localStorage, input.value, clip, pic);
  if (!r.ok) { h.print(t('sh.mine.err.' + kebab(r.error))); return; }
  input.value = '';
  h.print(t(r.plain ? 'sh.mine.kept_plain' : 'sh.mine.kept', { name: r.list.find((e) => e.id === r.id).name }));
  cur.group = 'mine'; cur.query = '';
  forMoment = hiddenTabs().includes('mine');
  redrawTabs();   // another window may have changed the choice
  const s = panel?.querySelector('[data-sh-search]'); if (s) s.value = '';
  showTiles();
  pick('mine', r.id);
}
function showTiles() {
  const box = panel?.querySelector('[data-sh-tiles]');
  if (!box) return;
  const q = cur.query.trim().toLowerCase(), has = (label, id) => label.toLowerCase().includes(q) || id.toLowerCase().includes(q);
  panel.querySelectorAll('[data-sh-group]').forEach((b) => b.setAttribute('aria-pressed', String(!q && b.dataset.shGroup === cur.group)));
  const keep = panel.querySelector('[data-sh-keep]');
  if (keep) keep.hidden = !!q || cur.group !== 'mine';
  const recent = !q && cur.group === 'recent' ? loadRecent(store()) : null;
  const bar = panel.querySelector('[data-sh-recent-bar]');
  if (bar) { bar.hidden = !recent; bar.querySelector('button').disabled = !recent?.length; }
  let items;
  if (q) items = [...SHAPES.filter((s) => has(name(s.id), s.id)).map(shapeTile), ...STARTERS.filter((s) => has(t('sh.start.' + kebab(s.id)), s.id)).map(starterTile), ...loadMine(localStorage).filter((e) => has(e.name, e.id)).map(mineTile)];
  else if (recent) { const mine = loadMine(store()); items = recent.map((e) => recentTile(e, mine)); }
  else if (cur.group === 'letters') items = LETTERS.map(letterTile);
  else if (cur.group === 'starters') items = STARTERS.map(starterTile);
  else if (cur.group === 'mine') items = loadMine(localStorage).map(mineTile);
  else items = SHAPES.filter((s) => s.group === cur.group).map(shapeTile);
  if (q) markHidden(items);
  box.replaceChildren(...items);
  if (!items.length) box.append(el('p', { className: 'mc-note', dataset: q ? { shNone: '' } : { shEmpty: '' } }, t(q ? 'sh.none' : recent ? 'sh.recent.empty' : 'sh.mine.empty')));
}

/** A found tile whose tab is hidden says which tab it is on. */
function markHidden(items) {
  const hidden = hiddenTabs();
  if (!hidden.length) return;
  for (const node of items) {
    const b = node.matches('[data-sh-pick]') ? node : node.querySelector('[data-sh-pick]');
    const [kind, id] = b.dataset.shPick.split(':');
    const tab = kind === 'shape' ? SHAPES.find((s) => s.id === id).group : kind === 'starter' ? 'starters' : 'mine';
    if (!hidden.includes(tab)) continue;
    const from = t('sh.tabs.from', { tab: t('sh.group.' + tab) });
    b.title += ' · ' + from;
    b.append(el('small', { className: 'mc-sh-from', dataset: { shFrom: tab } }, from));
  }
}

/** The row of tabs without the hidden ones, the Choose tabs button after it, and the list it opens under the row. */
function tabRow(search) {
  const buttons = new Map(TABS.map((g) => {
    const b = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shGroup: g } }, t('sh.group.' + g));
    b.addEventListener('click', () => { cur.group = g; cur.query = ''; search.value = ''; forMoment = false; showTiles(); });
    return [g, b];
  }));
  const choose = el('button', { type: 'button', className: 'btn-line btn-sm-cc', id: 'mc-sh-choose', 'aria-expanded': 'false', 'aria-controls': 'mc-sh-tablist', dataset: { shChoose: '' } },
    t('sh.tabs.choose') + ' ', el('i', { className: 'bi bi-caret-right', 'aria-hidden': 'true' }));
  const row = el('div', { className: 'mc-sh-tabs', role: 'group', 'aria-label': t('sh.groups') });
  const boxes = TABS.map((g) => el('input', { type: 'checkbox', dataset: { shTabBox: g } }));
  const all = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shTabsAll: '' } }, t('sh.tabs.all'));
  const labels = boxes.map((box) => el('label', {}, box, el('span', {}, t('sh.group.' + box.dataset.shTabBox))));
  const list = el('div', { className: 'mc-sh-tabpick', id: 'mc-sh-tablist', hidden: true, role: 'group', 'aria-label': t('sh.tabs.title'), dataset: { shTabList: '' } },
    el('strong', {}, t('sh.tabs.title')), ...labels, all);
  const draw = () => {
    const hidden = hiddenTabs(), shown = TABS.filter((g) => !hidden.includes(g));
    const had = row.contains(document.activeElement) ? document.activeElement : null;
    row.replaceChildren(...shown.map((g) => buttons.get(g)), choose);
    had?.focus();
    boxes.forEach((box, i) => {
      const g = box.dataset.shTabBox, last = shown.length === 1 && shown[0] === g;
      box.checked = !hidden.includes(g);
      box.disabled = last;
      box.title = labels[i].title = last ? t('sh.tabs.last') : '';
    });
  };
  const change = (hidden) => {
    const was = hiddenTabs();
    setHiddenTabs(hidden);
    // the tab in view was just hidden: the first one still shown is taken
    if (hidden.includes(cur.group) && !was.includes(cur.group)) { cur.group = TABS.find((g) => !hidden.includes(g)); forMoment = false; }
    if (!hidden.includes(cur.group)) forMoment = false;
    draw();
    showTiles();
  };
  for (const box of boxes) box.addEventListener('change', () => change(TABS.filter((g) => !boxes.find((b) => b.dataset.shTabBox === g).checked)));
  all.addEventListener('click', () => change([]));
  const open = (yes) => {
    list.hidden = !yes;
    choose.setAttribute('aria-expanded', String(yes));
    choose.querySelector('i').className = 'bi bi-caret-' + (yes ? 'down' : 'right');
  };
  choose.addEventListener('click', () => open(list.hidden));
  for (const node of [choose, list]) node.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || list.hidden) return;
    e.preventDefault(); e.stopPropagation();
    open(false); choose.focus();
  });
  // on opening the shelf: a hidden tab is not taken up again, unless the app went to it
  const hidden = hiddenTabs();
  if (hidden.includes(cur.group) && !forMoment) cur.group = TABS.find((g) => !hidden.includes(g));
  draw();
  redrawTabs = draw;
  return [row, list];
}

function closePanel() { if (panel) { panel.remove(); panel = null; } }
function openPanel() {
  closePanel();
  const stage = window.modelcraft?.ui?.stage;
  if (!stage) return;
  const search = el('input', { type: 'search', className: 'mc-input', id: 'mc-sh-search', placeholder: t('sh.search'), 'aria-label': t('sh.search'), autocomplete: 'off', dataset: { shSearch: '' } });
  search.value = cur.query;
  search.addEventListener('input', () => { cur.query = search.value; showTiles(); });
  const kname = el('input', { type: 'text', className: 'mc-input', id: 'mc-sh-keepname', placeholder: t('sh.mine.name'), 'aria-label': t('sh.mine.name'), maxLength: 60, autocomplete: 'off', dataset: { shKeepName: '' } });
  const kbtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shKeepBtn: '' } }, t('sh.mine.keep'));
  kbtn.addEventListener('click', () => keepSelection(kname));
  kname.addEventListener('keydown', (e) => { if (e.key === 'Enter') keepSelection(kname); });
  const keep = el('div', { className: 'mc-sh-keep', hidden: true, dataset: { shKeep: '' } }, kname, kbtn);
  const wipe = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shRecentClear: '' } }, t('sh.recent.clear'));
  wipe.addEventListener('click', () => { clearRecent(store()); active?.h.print(t('sh.recent.cleared')); showTiles(); });
  const recentBar = el('div', { className: 'mc-sh-keep', hidden: true, dataset: { shRecentBar: '' } }, wipe);
  const insert = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shInsert: '' } }, t('sh.insert'));
  insert.addEventListener('click', insertMiddle);
  panel = el('div', { className: 'mc-sh', role: 'group', 'aria-label': t('sh.title'), dataset: { shPanel: '' } },
    el('strong', {}, t('sh.title')), search, ...tabRow(search),
    el('div', { className: 'mc-sh-tiles', dataset: { shTiles: '' } }), keep, recentBar,
    el('div', { className: 'mc-sh-sizes', dataset: { shSizes: '' } }),
    insert, el('p', { className: 'mc-note' }, t('sh.note')));
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'dblclick', 'contextmenu']) panel.addEventListener(type, (e) => e.stopPropagation());
  stage.append(panel);
  showTiles(); showSizes();
}
// 0.15 MW.608: a handle drag ended on a placed shape: the panel shows that shape's recipe and sizes (nothing newer to amend)
window.addEventListener('cc-mc-shape-sizes', (e) => {
  const d = e.detail;
  last = null;
  if (!panel || !d || !SHAPES.some((s) => s.id === d.id)) return;
  cur.kind = 'shape'; cur.id = d.id; cur.sizes = clampSizes(d.id, d.sizes); cur.fitTyped = false;
  panel.querySelectorAll('[data-sh-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shPick === 'shape:' + d.id)));
  showSizes();
});
window.addEventListener('cc-mc-tool', (e) => { if (e.detail !== 'shapes') { closePanel(); active = null; last = null; } });
document.addEventListener('dragover', (e) => { if (active && e.dataTransfer?.types?.includes(MIME)) e.preventDefault(); });
document.addEventListener('drop', (e) => { if (active && window.modelcraft?.ui?.over?.contains(e.target)) dropAt(e); }, true);

class ShapesTool extends Tool {
  constructor(T, nm) { super(T, nm); active = this; last = null; openPanel(); }
  get lockable() { return false; }
  get hint() { return t('sh.hint'); }
  move(ev) { const r = this.T.snap(ev); this.h.overlay({ marker: this.marker(r), tip: cur.kind === 'shape' && cur.id === 'entryStair' ? name(cur.id) + ': ' + stairText(cur.sizes, this.h.units) : name(cur.id) }); }
  down(ev) { const l = landing(this, ev); place(this, l.p, l.n, l.face); }
  cancel() { this.busy = false; this.h.overlay(null); }
}
registerTool('shapes', ShapesTool);
