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
 */
import { Tool, registerTool } from './tools.js';
import { mmul, norm, dot, sub, ident, apply } from './vec.js';
import { parseLength, formatLength } from './units.js';
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { SHAPES, GROUPS, defaultSizes, clampSizes, makeShape, shapeSizes } from './shapes-shelf.js';
import { shapeMesh, placeMatrix, iconFaces, typedSizes, recipeOf } from './shapes-shelf-place.js';
import { LETTERS, LETTER_SIZES, STARTERS, startParts, startSolid, hull2, loadMine, keepMine, renameMine, deleteMine } from './shapes-shelf-extra.js';
import { textStrokes } from './strokefont.js';
import { printTriangles } from './print-mc.js';

const MIME = 'application/x-modelcraft-shape';
const cur = { id: 'box', sizes: defaultSizes('box'), group: 'basic', query: '', kind: 'shape', letter: 'A', lsizes: Object.fromEntries(LETTER_SIZES.map((q) => [q.k, q.def])), start: 'nameTag', mine: null };
const OTHER = ['letters', 'starters', 'mine'];   // the tabs after the shape groups
let panel = null, active = null, last = null;   // last: the shape just placed, while its step is still the newest
const isRatio = (p) => p.max <= 1;

const kebab = (id) => id.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());   // lang keys are lower case words
const name = (id) => t('sh.shape.' + kebab(id));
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
    c.closePath(); c.fill(); if (f.loop.length < 60) c.stroke();
  }
}

/** One placement: a new mesh object for shape `id` at `sizes`, in the context at `path`, with local matrix `local`. */
const putShape = (m, id, sizes, path, local) => {
  const c = m.context(path) || m.context([]);
  const d = m.newMeshDef(shapeMesh(makeShape(id, sizes)), name(id));
  d.shape = recipeOf(id, sizes, d.mesh);   // 0.15 MW.608: the recipe stays with the shape, so its handles can size it again
  return m.place(c.def, d.id, local);
};

const shift = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
/** Put the current choice (a shape, letter, starter model or kept shape) on world point p standing along n. */
function place(tool, p, n) {
  last = null;
  if (cur.kind === 'letter') { placeLetter(tool, p, n); return true; }
  if (cur.kind === 'starter') return placeStarter(tool, p, n);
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
  return true;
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
  last = { step: h.model.lastStep(), id, path, local };
  h.changed();
  h.setSel([{ t: 'i', id: iid }]);
  h.print(t('sh.placed', { name: name(id) }));
  return true;
}
/** Where the pointer's ray lands: the ground or a face, and which way is up there. */
function landing(tool, ev) {
  const r = tool.T.snap(ev);
  let n = r.face ? norm(r.face.n) : tool.T.axes().z;
  if (r.face && dot(n, sub(tool.h.cam.eye, r.p)) < 0) n = [-n[0], -n[1], -n[2]];
  return { p: r.p, n };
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
  if (!pick(kind, id)) return;
  const r = window.modelcraft.ui.over.getBoundingClientRect();
  const l = landing(active, { x: e.clientX - r.left, y: e.clientY - r.top, shift: false, ctrl: false, alt: false });
  place(active, l.p, l.n);
}

const sizeText = (p, v, units) => (p.int ? String(v) : isRatio(p) ? Math.round(v * 100) + ' %' : formatLength(v, units));
/** Typed sizes: read, keep inside the limits, show what was kept, and change the shape just placed if nothing newer was done. */
function applySizes() {
  const h = active?.h;
  if (!h || !panel) return;
  const fields = {};
  panel.querySelectorAll('[data-sh-size]').forEach((i) => { fields[i.dataset.shSize] = i.value; });
  const { sizes, errors } = typedSizes(cur.id, fields, (text, p) => {
    const s = text.trim().replace(',', '.');
    if (p.int) return /^\d+(\.\d+)?$/.test(s) ? Math.round(Number(s)) : null;
    if (isRatio(p)) { const m = /^(\d+(\.\d+)?)\s*%?$/.exec(s); return m ? Number(m[1]) / 100 : null; }
    return parseLength(s, h.units);
  });
  for (const k of errors) delete sizes[k];   // a size that could not be read keeps what it was
  const kept = { ...cur.sizes, ...sizes };
  cur.sizes = clampSizes(cur.id, kept);
  showSizes();
  if (errors.length) { h.print(t('sh.size.bad', { names: errors.map((k) => t('sh.size.' + k)).join(', ') })); return; }
  if (last && last.id === cur.id) {
    const { step, id, path, local } = last, sz = { ...cur.sizes };
    let iid = null;
    if (h.model.amendLast(step, (m) => { iid = putShape(m, id, sz, path, local); })) {
      last = { ...last, step: h.model.lastStep() };
      h.changed(); h.setSel([{ t: 'i', id: iid }]);
      h.print(t('sh.resized', { name: name(id) }));
      return;
    }
    last = null;
  }
  h.print(t('sh.size.next', { name: name(cur.id) }));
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
function showSizes() {
  const box = panel?.querySelector('[data-sh-sizes]');
  if (!box) return;
  const units = active?.h.units || 'm';
  if (cur.kind === 'starter' || cur.kind === 'mine') { box.replaceChildren(el('p', { className: 'mc-note' }, t(cur.kind === 'starter' ? 'sh.start.note' : 'sh.mine.note'))); return; }
  if (cur.kind === 'letter') {
    box.replaceChildren(el('strong', {}, t('sh.sizes', { name: cur.letter })), ...LETTER_SIZES.map((p) => {
      const input = el('input', { type: 'text', className: 'mc-input', id: 'mc-sh-l-' + p.k, value: formatLength(cur.lsizes[p.k], units), autocomplete: 'off', dataset: { shSize: p.k } });
      input.addEventListener('change', applyLetterSizes);
      return el('label', { className: 'mc-sh-row', for: 'mc-sh-l-' + p.k }, el('span', {}, t('sh.size.' + p.k)), input);
    }), el('p', { className: 'mc-note' }, t('sh.letter.note')));
    return;
  }
  box.replaceChildren(el('strong', {}, t('sh.sizes', { name: name(cur.id) })),
    ...(shapeSizes(cur.id) || []).map((p) => {
      const input = el('input', { type: 'text', className: 'mc-input', id: 'mc-sh-' + p.k, value: sizeText(p, cur.sizes[p.k], units), autocomplete: 'off', dataset: { shSize: p.k } });
      input.addEventListener('change', applySizes);
      return el('label', { className: 'mc-sh-row', for: 'mc-sh-' + p.k }, el('span', {}, t('sh.size.' + p.k)), input);
    }));
}
/** Choose one thing on the shelf: kind shape | letter | starter | mine. → false for an id that is not there. */
function pick(kind, id) {
  if (kind === 'shape' && SHAPES.some((s) => s.id === id)) { if (cur.id !== id) { cur.id = id; cur.sizes = defaultSizes(id); } }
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
  b.addEventListener('dragstart', (e) => { pick(kind, id); e.dataTransfer.setData(MIME, kind + ':' + id); e.dataTransfer.setData('text/plain', label); e.dataTransfer.effectAllowed = 'copy'; });
  return extra ? el('div', { className: 'mc-sh-cell' }, b, extra) : b;
}
const shapeTile = (s) => tile('shape', s.id, name(s.id), (cv) => drawIcon(cv, s.id));
const starterTile = (s) => tile('starter', s.id, t('sh.start.' + kebab(s.id)), (cv) => drawSolid(cv, startSolid(s.id)));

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
  h.print(t('sh.mine.kept', { name: r.list.find((e) => e.id === r.id).name }));
  cur.group = 'mine'; cur.query = '';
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
  let items;
  if (q) items = [...SHAPES.filter((s) => has(name(s.id), s.id)).map(shapeTile), ...STARTERS.filter((s) => has(t('sh.start.' + kebab(s.id)), s.id)).map(starterTile), ...loadMine(localStorage).filter((e) => has(e.name, e.id)).map(mineTile)];
  else if (cur.group === 'letters') items = LETTERS.map((ch) => tile('letter', ch, ch, (cv) => drawLetter(cv, ch)));
  else if (cur.group === 'starters') items = STARTERS.map(starterTile);
  else if (cur.group === 'mine') items = loadMine(localStorage).map(mineTile);
  else items = SHAPES.filter((s) => s.group === cur.group).map(shapeTile);
  box.replaceChildren(...items);
  if (!items.length) box.append(el('p', { className: 'mc-note', dataset: q ? { shNone: '' } : { shEmpty: '' } }, t(q ? 'sh.none' : 'sh.mine.empty')));
}

function closePanel() { if (panel) { panel.remove(); panel = null; } }
function openPanel() {
  closePanel();
  const stage = window.modelcraft?.ui?.stage;
  if (!stage) return;
  const search = el('input', { type: 'search', className: 'mc-input', id: 'mc-sh-search', placeholder: t('sh.search'), 'aria-label': t('sh.search'), autocomplete: 'off', dataset: { shSearch: '' } });
  search.value = cur.query;
  search.addEventListener('input', () => { cur.query = search.value; showTiles(); });
  const tabs = el('div', { className: 'mc-sh-tabs', role: 'group', 'aria-label': t('sh.groups') },
    ...[...GROUPS, ...OTHER].map((g) => { const b = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shGroup: g } }, t('sh.group.' + g)); b.addEventListener('click', () => { cur.group = g; cur.query = ''; search.value = ''; showTiles(); }); return b; }));
  const kname = el('input', { type: 'text', className: 'mc-input', id: 'mc-sh-keepname', placeholder: t('sh.mine.name'), 'aria-label': t('sh.mine.name'), maxLength: 60, autocomplete: 'off', dataset: { shKeepName: '' } });
  const kbtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shKeepBtn: '' } }, t('sh.mine.keep'));
  kbtn.addEventListener('click', () => keepSelection(kname));
  kname.addEventListener('keydown', (e) => { if (e.key === 'Enter') keepSelection(kname); });
  const keep = el('div', { className: 'mc-sh-keep', hidden: true, dataset: { shKeep: '' } }, kname, kbtn);
  const insert = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { shInsert: '' } }, t('sh.insert'));
  insert.addEventListener('click', insertMiddle);
  panel = el('div', { className: 'mc-sh', role: 'group', 'aria-label': t('sh.title'), dataset: { shPanel: '' } },
    el('strong', {}, t('sh.title')), search, tabs,
    el('div', { className: 'mc-sh-tiles', dataset: { shTiles: '' } }), keep,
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
  cur.kind = 'shape'; cur.id = d.id; cur.sizes = clampSizes(d.id, d.sizes);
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
  move(ev) { const r = this.T.snap(ev); this.h.overlay({ marker: this.marker(r), tip: name(cur.id) }); }
  down(ev) { const l = landing(this, ev); place(this, l.p, l.n); }
  cancel() { this.busy = false; this.h.overlay(null); }
}
registerTool('shapes', ShapesTool);
