// SPDX-License-Identifier: Apache-2.0
// MW.1014: the Position block of Entity info (Pivot, Position, Turn by) for one group or component, and the small cross that
// marks its turning point while it is selected. The maths is pivot.js; numbers are in the open group's own coordinates.
import { el } from './ui-util.js';
import { apply } from './vec.js';
import { formatLength, parseLength } from './units.js';
import { moveTo, ownPivots, pivotIn, setPivotFrom, turnAbout } from './pivot.js';

const XYZ = ['X', 'Y', 'Z'];
let turnAxis = 2;   // the axis last used with Turn (blue first), kept while the panel is redrawn

/** The rows, appended to Entity info's grid `props` for the one selected placement `iid` of definition `d`. */
export function pivotRows({ model, host, mnt, print, afterHistory, ui }, { props, notes, iid, d, u }) {
  const inst = model.context(host.path)?.def.insts.get(iid);
  if (!inst) return;
  const lock = model.lockOf(model.context(host.path).def, iid), bb = model.bbox(d);
  const show = (x) => formatLength(Math.abs(x) < 1e-9 ? 0 : x, u);
  /** One undo step on this placement. */
  const edit = (label, fn) => {
    try {
      const scope = [model.context(host.path).def.id];
      model.change(label, (m) => { const i = m.context(host.path).def.insts.get(iid); if (i) fn(i); }, scope);
    } catch (err) { print(err.locked ? err.message : mnt.t('app.failed', { error: err.message })); return false; }
    afterHistory();
    return true;
  };
  // Tab / Shift+Tab from a box goes on to the next size or position box, also after the panel was redrawn (as the size boxes do)
  const tabOn = (inp) => inp.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const all = [...props.querySelectorAll('input[data-mc-len]')], nx = all[all.indexOf(inp) + (e.shiftKey ? -1 : 1)];
    if (!nx) return;
    inp.dataset.mcTab = '1';
    const want = nx.id;
    setTimeout(() => { const n = document.getElementById(want); if (n && document.activeElement !== n) { n.focus({ preventScroll: true }); n.select?.(); } }, 120);
  });
  const box = (label, id, value, fn) => {
    props.append(el('label', { for: id }, label));
    const inp = el('input', { type: 'text', id, className: 'mc-input', value, spellcheck: false, autocomplete: 'off', inputMode: 'text' });
    inp.dataset.mcLen = id;
    inp.dataset.comma = '';   // MW.1746: data-comma reads 2,5
    if (lock) inp.readOnly = true;
    inp.addEventListener('focus', () => { if (host.selectSizeOnEntry?.() !== false) setTimeout(() => { if (document.activeElement === inp) inp.select(); }, 0); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { inp.value = value; inp.blur(); ui.over.focus({ preventScroll: true }); } });
    tabOn(inp);
    if (fn) inp.addEventListener('change', () => fn(inp));
    props.append(inp);
    return inp;
  };
  /** A coordinate box: a length that may be below zero. */
  const coord = (key, id, at, q, fn) => box(mnt.t(key, { axis: XYZ[q] }), id, show(at[q]), (inp) => {
    const neg = /^\s*-/.test(inp.value), L0 = parseLength(inp.value.replace(/^\s*-/, ''), u), L = L0 === null ? null : neg ? -L0 : L0;
    if (L === null || !Number.isFinite(L)) { print(mnt.t('app.len.bad')); inp.value = show(at[q]); return; }
    const p = at.slice(); p[q] = L;
    if (!fn(p)) inp.value = show(at[q]);
    else if (!inp.dataset.mcTab) ui.over.focus({ preventScroll: true });
  });

  const at = pivotIn(inst, bb);
  props.append(el('strong', { className: 'mc-subhead', style: 'grid-column: 1 / -1', dataset: { pivotHead: '' } }, mnt.t('app.info.pivot.head')));
  [0, 1, 2].forEach((q) => coord('app.info.pivot.at', 'mc-pivot' + q, at, q, (p) => edit(mnt.t('app.undo.set_pivot'), (i) => { i.pivot = setPivotFrom(i, p); })));
  if (inst.pivot) {
    const reset = el('button', { type: 'button', className: 'mc-linkbtn', id: 'mc-pivot-reset', disabled: !!lock, onclick: () => edit(mnt.t('app.undo.reset_pivot'), (i) => { delete i.pivot; }) }, mnt.t('app.info.pivot.reset'));
    props.append(el('span'), el('span', { className: 'v' }, reset));
  }
  [0, 1, 2].forEach((q) => coord('app.info.pivot.position', 'mc-pos' + q, at, q, (p) => edit(mnt.t('m3d.undo.move'), (i) => { i.m = moveTo(i, bb, p); })));

  const angle = box(mnt.t('app.info.pivot.turnby'), 'mc-turnby', '', null);
  angle.inputMode = 'decimal';
  angle.placeholder = '90';
  const axis = el('select', { id: 'mc-turnaxis', className: 'mc-select', disabled: !!lock, 'aria-label': mnt.t('app.info.pivot.axis') },
    ...[[2, 'app.info.pivot.blue'], [0, 'app.info.pivot.red'], [1, 'app.info.pivot.green']].map(([q, k]) => el('option', { value: String(q) }, mnt.t(k))));
  axis.value = String(turnAxis);
  axis.addEventListener('change', () => { turnAxis = Number(axis.value); });
  const go = () => {
    const text = angle.value.trim().replace(/°$/, '').replace(',', '.'), deg = text ? Number(text) : NaN;
    if (lock) return;
    if (!Number.isFinite(deg)) { print(mnt.t('app.info.pivot.badangle')); return; }
    const dir = [0, 0, 0]; dir[turnAxis] = 1;
    edit(mnt.t('m3d.undo.rotate'), (i) => { i.m = turnAbout(i, bb, dir, deg * Math.PI / 180); });
  };
  angle.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  const turn = el('button', { type: 'button', className: 'mc-linkbtn', id: 'mc-turn', disabled: !!lock, onclick: go }, mnt.t('app.info.pivot.turn'));
  props.append(el('span'), el('span', { className: 'mc-inline' }, axis, ' ', turn));
  if (lock) notes.push(el('p', { className: 'mc-note', dataset: { pivotLocked: '' } }, mnt.t('m3d.folder.locked', { folder: lock.name })));
}

/** The cross at the pivot of the one selected group or component: drawn with the view's own marks; it takes no clicks. */
export function mountPivotCross({ view, model, host }) {
  const before = view.drawExtra;
  /** The faint crosses of turning points that were set, for placements that are not selected: never in a picture, never picked. */
  const drawMarks = (g, project, c) => {
    view.pivotMarks = [];   // tests read where they were drawn
    if (view.toPicture || host.pivotMarks?.() === false) return;
    const picked = new Set(host.sel.filter((s) => s.t === 'i').map((s) => s.id));
    g.save(); g.setLineDash([]); g.lineCap = 'round'; g.lineWidth = 1.25; g.strokeStyle = c.ink2; g.globalAlpha = 0.55;
    g.beginPath();
    for (const { iid, at } of ownPivots(model, model.context(host.path))) {
      const s = !picked.has(iid) && project(at);
      if (!s) continue;
      view.pivotMarks.push({ iid, x: s[0], y: s[1] });
      g.moveTo(s[0] - 6, s[1]); g.lineTo(s[0] + 6, s[1]); g.moveTo(s[0], s[1] - 6); g.lineTo(s[0], s[1] + 6);
    }
    g.stroke(); g.restore();
  };
  let box = null;   // the definition's box, kept while the model stays as it is
  view.drawExtra = (g, project, c) => {
    before?.(g, project, c);
    view.pivotCross = null;
    drawMarks(g, project, c);
    const o = host.overlayState;
    if (view.toPicture || host.sel.length !== 1 || host.sel[0].t !== 'i' || (o && (o.lines || o.poly || o.grips || o.rect || o.lasso))) return;   // a tool's own marks take the overlay
    const ctx = model.context(host.path), inst = ctx?.def.insts.get(host.sel[0].id), d = inst && model.def(inst.def);
    if (!d || d.mesh || inst.hidden) return;
    let bb = null;
    if (!inst.pivot) {
      if (box?.d !== d || box.v !== model.version) box = { d, v: model.version, bb: model.bbox(d) };
      bb = box.bb;
    }
    const at = apply(ctx.m, pivotIn(inst, bb)), s = project(at);
    if (!s) return;
    view.pivotCross = { at, x: s[0], y: s[1] };   // tests read where it was drawn
    g.save(); g.setLineDash([]); g.lineCap = 'round';
    for (const [w, color] of [[4, c.bg], [1.75, c.sel]]) {   // a halo first, so it reads on any surface
      g.lineWidth = w; g.strokeStyle = color; g.beginPath();
      g.moveTo(s[0] - 8, s[1]); g.lineTo(s[0] + 8, s[1]); g.moveTo(s[0], s[1] - 8); g.lineTo(s[0], s[1] + 8); g.stroke();
    }
    g.restore();
  };
}
