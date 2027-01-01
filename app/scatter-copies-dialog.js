/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scatter-copies-dialog.js — Scatter copies… (0.13 MW.116; the places and matrices come from scatter-copies.js). One <dialog>:
 * the things to copy (a list of the open group's groups and components, each with a weight; the ones selected when the command
 * started are ticked), the area (the faces selected when it started, or a circle / rectangle on the ground about the group's own
 * origin), Layout (Random · Sunflower · Spiral) with its fields, Vary (size from/to, turn, tilt, ramp, Upright), Seed with New seed,
 * and a line "n copies" worked out on every change without building anything. OK builds one new group of instances (one undo step)
 * and selects it. Scatter again takes a new seed and replaces the group it just made (one undo step each time).
 * ctx = {root, t, model, path, sel, units, formatLength, parseLength, label, say, changed, done(result|null)}
 */
import { numberTyped, countTyped, thousandsWords } from './typed-number.js';
import { el } from './ui-util.js';
import { faceTris } from './model.js';
import { ident, mmul, translation } from './vec.js';
import * as S from './scatter-copies.js';

const newSeed = () => (globalThis.crypto?.getRandomValues ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 100000 : Date.now() % 100000);
export const WARN_AT = 5000;

/** The area the faces selected in the open group make, or null when none are selected. */
export function areaFromSel(model, path, sel) {
  const def = model.context(path)?.def;
  if (!def) return null;
  const tris = [];
  for (const s of sel) {
    if (s.t !== 'f' || !def.faces.has(s.id)) continue;
    for (const [a, b, c] of faceTris(def, def.faces.get(s.id))) tris.push([def.verts.get(a), def.verts.get(b), def.verts.get(c)]);
  }
  return tris.length ? S.areaOfFaces(tris) : null;
}

/** The things the window can copy: placements in the open group (not hidden), with their names. */
export function thingsOf(model, path) {
  const def = model.context(path)?.def, out = [];
  if (!def) return out;
  for (const [iid, inst] of def.insts) {
    const d = model.def(inst.def);
    if (d && !inst.hidden) out.push({ iid, name: d.name || String(inst.def) });
  }
  return out;
}

/** Everything the window knows → {points, unplaced, mats(), picks} or throws a ScatterError. cfg is the window's numbers. */
export function planScatter(area, cfg) {
  let r;
  const tuft = Math.max(1, Math.floor(Number(cfg.tuft)) || 1), pat = Number(cfg.patStrength) > 0 ? { size: cfg.patSize, strength: cfg.patStrength } : null;
  // places × copies in a tuft is checked before any place is found
  if (tuft > 1 && cfg.layout !== 'spiral') {
    const n = cfg.layout === 'sunflower' ? Math.max(0, Math.floor(Number(cfg.count)) || 0) : S.countFor(area, cfg.by === 'area' ? { perArea: cfg.count } : { count: cfg.count });
    if (!(n * tuft <= S.MAX_POINTS)) throw new S.ScatterError('too-many', { count: n * tuft, max: S.MAX_POINTS });
  }
  if (cfg.layout === 'sunflower') r = S.scatterSunflower(area, { count: cfg.count, spacing: cfg.spacing });
  else if (cfg.layout === 'spiral') r = S.scatterSpiral(area, { turns: cfg.turns, r0: cfg.r0, r1: cfg.r1, step: cfg.step, rise: cfg.rise });
  else r = S.scatterRandom(area, cfg.by === 'area' ? { perArea: cfg.count, minDist: cfg.minDist, seed: cfg.seed, thick: cfg.thick && pat ? pat : null } : { count: cfg.count, minDist: cfg.minDist, seed: cfg.seed, thick: cfg.thick && pat ? pat : null });
  if (tuft > 1) r = { ...r, points: S.tufts(r.points, { tuft, radius: cfg.tuftRadius, seed: cfg.seed }) };
  const vo = { pattern: pat,  sizeMin: cfg.sizeMin, sizeMax: cfg.sizeMax, turnMax: cfg.turn, tiltMax: cfg.tilt, ramp: cfg.ramp, upright: cfg.upright, seed: cfg.seed };
  return { points: r.points, unplaced: r.unplaced, mats: () => S.vary(r.points, vo), picks: () => (cfg.weights.length > 1 ? S.pickWeighted(r.points.length, cfg.weights, cfg.seed) : r.points.map(() => 0)) };
}

/** Builds the group of instances in the open group (one undo step); `prev` is the group an earlier call made, which it replaces. → the new placement id. */
export function buildScatter(model, path, plan, things, name, label, prev = null) {
  const defId = model.context(path).def.id;
  const own = model.context(path).def;
  // a group that becomes a component changes in place, so its definition is named in the scope too (else undo would not bring its kind back)
  const scope = [defId, ...new Set(things.map((th) => own.insts.get(th.iid)?.def).filter(Boolean))];
  return model.change(label, (m) => {
    const def = m.context(path).def;
    const mats = plan.mats(), picks = plan.picks();
    const src = things.map((th) => {
      const inst = def.insts.get(th.iid), d = inst && m.def(inst.def), bb = d && m.bbox(d, inst.m);
      if (!bb) throw new Error('thing');   // i18n-ignore: the window checks first
      return { inst, base: [(bb.min[0] + bb.max[0]) / 2, (bb.min[1] + bb.max[1]) / 2, bb.min[2]], d };
    });
    if (prev !== null) def.insts.delete(prev);
    for (const s of src) if (s.d.kind === 'group') s.d.kind = 'component';   // copies are instances of one definition
    const g = m.newDef('group', m.uniqueName(name));
    mats.forEach((M, i) => {
      const s = src[picks[i]];
      m.place(g, s.inst.def, mmul(M, mmul(translation([-s.base[0], -s.base[1], -s.base[2]]), s.inst.m)));
    });
    const iid = m.place(def, g.id, ident());
    m.purge();
    return iid;
  }, scope);
}

export function openScatterCopiesDialog(ctx) {
  const { root, t, model, path, sel, units } = ctx;
  const things = thingsOf(model, path);
  if (!things.length) { ctx.say?.(t('scatter.copies.none')); return null; }
  let area = null;
  try { area = areaFromSel(model, path, sel); } catch { area = null; }
  const ticked = new Set(sel.filter((s) => s.t === 'i').map((s) => s.id));
  const fl = (v) => ctx.formatLength(v, units);
  const input = (data, value, extra = {}) => el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', spellcheck: false, dataset: { [data]: '', comma: '' }, ...extra });   // MW.1746: data-comma reads 2,5
  const select = (data, kinds, key, extra = {}) => el('select', { className: 'mc-select', dataset: { [data]: '' }, ...extra }, ...kinds.map((k) => el('option', { value: k }, t(key + k))));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const head = (text) => el('p', { className: 'mc-note', style: 'grid-column: 1 / -1; font-weight: 600; margin: 6px 0 0' }, text);
  const layout = select('sLayout', ['random', 'sunflower', 'spiral'], 'scatter.copies.layout.');
  const by = select('sBy', ['count', 'area'], 'scatter.copies.by.');
  const f = {
    count: input('sCount', '50', { inputMode: 'numeric', 'aria-label': t('scatter.copies.count') }),
    minDist: input('sMinDist', fl(0.1), { 'aria-label': t('scatter.copies.mindist') }),
    spacing: input('sSpacing', fl(0.06), { 'aria-label': t('scatter.copies.spacing') }),
    turns: input('sTurns', '5', { 'aria-label': t('scatter.copies.turns') }),
    r0: input('sR0', fl(0.1), { 'aria-label': t('scatter.copies.r0') }), r1: input('sR1', fl(0.8), { 'aria-label': t('scatter.copies.r1') }),
    step: input('sStep', fl(0.08), { 'aria-label': t('scatter.copies.step') }), rise: input('sRise', fl(0), { 'aria-label': t('scatter.copies.rise') }),
    sizeMin: input('sSizeMin', '1', { 'aria-label': t('scatter.copies.size.from') }), sizeMax: input('sSizeMax', '1', { 'aria-label': t('scatter.copies.size.to') }),
    turn: input('sTurn', '0', { 'aria-label': t('scatter.copies.turn') }), tilt: input('sTilt', '0', { 'aria-label': t('scatter.copies.tilt') }),
    tuft: input('sTuft', '1', { inputMode: 'numeric', 'aria-label': t('scatter.copies.tuft') }), tuftR: input('sTuftR', fl(0.3), { 'aria-label': t('scatter.copies.tuftr') }),
    patStrength: input('sPatStrength', '0', { 'aria-label': t('scatter.copies.pat.strength') }), patSize: input('sPatSize', fl(5), { 'aria-label': t('scatter.copies.pat.size') }),
    ramp: input('sRamp', '0', { 'aria-label': t('scatter.copies.ramp') }),
    seed: input('sSeed', String(newSeed()), { inputMode: 'numeric', 'aria-label': t('scatter.copies.seed') }),
    shape: select('sShape', ['circle', 'rect'], 'scatter.copies.shape.'),
    r: input('sRadius', fl(1), { 'aria-label': t('scatter.copies.radius') }), w: input('sWidth', fl(2), { 'aria-label': t('scatter.copies.width') }), h: input('sDepth', fl(2), { 'aria-label': t('scatter.copies.depth') }),
  };
  const thick = el('input', { type: 'checkbox', dataset: { sThick: '' }, 'aria-label': t('scatter.copies.pat.thick') });
  const upright = el('input', { type: 'checkbox', dataset: { sUpright: '' }, 'aria-label': t('scatter.copies.upright') });
  const reseed = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { sNewSeed: '' } }, t('scatter.copies.newseed'));
  const again = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { sAgain: '' } }, t('scatter.copies.again'));
  const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel'));
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { sLine: '' } });
  const warn = el('p', { className: 'mc-note', role: 'status', dataset: { sWarn: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { sErr: '' } });
  const rowsT = things.map((th) => {
    const cb = el('input', { type: 'checkbox', checked: ticked.has(th.iid), dataset: { sThing: String(th.iid) }, 'aria-label': th.name });
    const wt = input('sWeight', '1', { 'aria-label': t('scatter.copies.weight', { name: th.name }), size: 4 });
    return { th, cb, wt, row: el('div', { className: 'mc-row' }, el('label', { className: 'k' }, cb, ' ' + th.name), wt) };
  });
  const areaLine = el('p', { className: 'mc-note', dataset: { sArea: '' } }, area ? t('scatter.copies.area.faces', { n: sel.filter((s) => s.t === 'f').length, a: String(+(area.total).toFixed(3)) }) : t('scatter.copies.area.ground'));
  const rows = {
    shape: field(t('scatter.copies.shape'), f.shape), r: field(t('scatter.copies.radius'), f.r), w: field(t('scatter.copies.width'), f.w), h: field(t('scatter.copies.depth'), f.h),
    by: field(t('scatter.copies.by'), by), count: field(t('scatter.copies.count'), f.count), minDist: field(t('scatter.copies.mindist'), f.minDist),
    spacing: field(t('scatter.copies.spacing'), f.spacing), turns: field(t('scatter.copies.turns'), f.turns), r0: field(t('scatter.copies.r0'), f.r0), r1: field(t('scatter.copies.r1'), f.r1),
    step: field(t('scatter.copies.step'), f.step), rise: field(t('scatter.copies.rise'), f.rise),
    tuft: field(t('scatter.copies.tuft'), f.tuft), tuftR: field(t('scatter.copies.tuftr'), f.tuftR),
    patStrength: field(t('scatter.copies.pat.strength'), f.patStrength), patSize: field(t('scatter.copies.pat.size'), f.patSize), thick: field(t('scatter.copies.pat.thick'), thick),
  };
  const thickTip = el('p', { className: 'mc-note', dataset: { sThickTip: '' }, hidden: true }, t('scatter.copies.pat.thick.tip'));
  const num = (v) => { const x = numberTyped(v); return String(v).trim() !== '' && Number.isFinite(x) ? x : null; }, many = (v) => { const x = countTyped(v); return String(v).trim() !== '' && Number.isFinite(x) ? x : null; };
  const len = (v) => ctx.parseLength(v, units);
  let made = null, plan = null, cur = null;
  const read = () => {
    const weights = [], use = [];
    for (const r of rowsT) if (r.cb.checked) { const w = num(r.wt.value); if (w === null || w < 0) return { bad: 'scatter.copies.bad.weight' }; use.push(r.th); weights.push(w); }
    if (!use.length) return { bad: 'scatter.copies.bad.nothing' };
    if (!(weights.reduce((a, b) => a + b, 0) > 0)) return { bad: 'scatter.copies.bad.weight' };
    const c = { layout: layout.value, by: layout.value === 'random' ? by.value : 'count', count: many(f.count.value), minDist: f.minDist.value.trim() ? len(f.minDist.value) : 0, spacing: len(f.spacing.value), turns: num(f.turns.value),
      r0: len(f.r0.value), r1: len(f.r1.value), step: len(f.step.value), rise: len(f.rise.value), sizeMin: num(f.sizeMin.value), sizeMax: num(f.sizeMax.value), turn: num(f.turn.value), tilt: num(f.tilt.value),
      ramp: num(f.ramp.value), upright: upright.checked,
      tuft: num(f.tuft.value), tuftRadius: f.tuftR.value.trim() ? len(f.tuftR.value) : 0, patStrength: num(f.patStrength.value), patSize: f.patSize.value.trim() ? len(f.patSize.value) : 0, thick: thick.checked && layout.value === 'random', seed: Math.trunc(Number(f.seed.value)) || 0, weights };
    const need = { random: ['count'], sunflower: ['count', 'spacing'], spiral: ['turns', 'r0', 'r1', 'step', 'rise'] }[c.layout].concat(['sizeMin', 'sizeMax', 'turn', 'tilt', 'ramp']);
    for (const k of need) if (c[k] === null || !Number.isFinite(c[k])) return { bad: 'scatter.copies.bad.number' };
    if (c.layout === 'random' && (c.count < 0 || c.minDist === null || c.minDist < 0)) return { bad: 'scatter.copies.bad.number' };
    if (!(c.sizeMin > 0 && c.sizeMax > 0)) return { bad: 'scatter.copies.bad.size' };
    if (c.tuft === null || !Number.isInteger(c.tuft) || c.tuft < 1 || c.tuft > 50) return { bad: 'scatter.copies.bad.tuft' };
    if (c.tuft > 1 && !(c.tuftRadius > 0)) return { bad: 'scatter.copies.bad.tuftr' };
    if (c.patStrength === null || c.patStrength < 0 || c.patStrength > 100) return { bad: 'scatter.copies.bad.patstrength' };
    c.patStrength /= 100;
    if (c.patStrength > 0 && !(c.patSize > 0)) return { bad: 'scatter.copies.bad.patsize' };
    return { cfg: c, use };
  };
  const theArea = () => {
    if (area) return area;
    const o = [0, 0, 0];
    if (f.shape.value === 'circle') { const r = len(f.r.value); return r > 0 ? S.areaOfShape({ kind: 'circle', r, origin: o }) : null; }
    const w = len(f.w.value), h = len(f.h.value);
    return w > 0 && h > 0 ? S.areaOfShape({ kind: 'rect', w, h, origin: o }) : null;
  };
  const refresh = () => {
    const L = layout.value;
    for (const k of ['shape', 'r', 'w', 'h']) rows[k].hidden = !!area || (k === 'r' && f.shape.value !== 'circle') || ((k === 'w' || k === 'h') && f.shape.value !== 'rect');
    rows.by.hidden = L !== 'random'; rows.minDist.hidden = L !== 'random'; rows.count.hidden = L === 'spiral';
    rows.spacing.hidden = L !== 'sunflower';
    rows.patSize.hidden = !(num(f.patStrength.value) > 0);
    thick.disabled = L !== 'random'; if (L !== 'random') thick.checked = false;
    thickTip.hidden = L === 'random';
    for (const k of ['turns', 'r0', 'r1', 'step', 'rise']) rows[k].hidden = L !== 'spiral';
    line.textContent = ''; warn.textContent = ''; err.textContent = ''; plan = null; cur = null;
    again.disabled = true;
    const r = read();
    if (r.bad) { err.textContent = thousandsWords(...rowsT.filter((x) => x.cb.checked).map((x) => x.wt.value), ...[...(L === 'spiral' ? ['turns'] : []), 'sizeMin', 'sizeMax', 'turn', 'tilt', 'ramp', 'tuft', 'patStrength'].map((k) => f[k].value)) || t(r.bad); return; }
    let a;
    try { a = theArea(); } catch { a = null; }
    if (!a) { err.textContent = t('scatter.copies.bad.area'); return; }
    try {
      plan = planScatter(a, r.cfg); cur = r;
      line.textContent = t('scatter.copies.line', { n: plan.points.length }) + (plan.unplaced ? ' ' + t('scatter.copies.unplaced', { m: plan.unplaced }) : '');
      if (plan.points.length > WARN_AT) warn.textContent = t('scatter.copies.warn', { n: plan.points.length });
      if (!plan.points.length) { err.textContent = t('scatter.copies.bad.none'); plan = null; }
    } catch (e) {
      plan = null;
      if (e instanceof S.ScatterError) {
        const key = { 'too-many': 'scatter.copies.bad.toomany', 'bad-spacing': 'scatter.copies.bad.number', 'bad-spiral': 'scatter.copies.bad.spiral', 'bad-weights': 'scatter.copies.bad.weight', 'bad-size': 'scatter.copies.bad.size', 'bad-patch': 'scatter.copies.bad.patsize', 'bad-tuft-radius': 'scatter.copies.bad.tuftr' }[e.code] || 'scatter.copies.bad.number';
        err.textContent = t(key, { n: e.count ?? 0, max: S.MAX_POINTS });
      } else err.textContent = t('scatter.copies.bad.number');
    }
    again.disabled = !plan;
  };
  const inputs = [layout, by, upright, thick, f.shape, ...Object.values(f).filter((x) => x.tagName === 'INPUT'), ...rowsT.flatMap((r) => [r.cb, r.wt])];
  for (const i of inputs) i.addEventListener(i.tagName === 'SELECT' || i.type === 'checkbox' ? 'change' : 'input', refresh);
  const build = () => {
    if (!plan || !cur) return false;
    try {
      made = buildScatter(model, path, plan, cur.use, t('scatter.copies.group'), ctx.label, made);
    } catch (e) { err.textContent = t('scatter.copies.bad.number'); return false; }
    cancel.textContent = t('scatter.copies.close');
    ctx.changed?.();
    return true;
  };
  reseed.addEventListener('click', () => { f.seed.value = String(newSeed()); refresh(); });
  again.addEventListener('click', () => { f.seed.value = String(newSeed()); refresh(); if (build()) { ctx.say?.(t('scatter.copies.again.done', { n: plan.points.length })); } });
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-sc-h' }, t('scatter.copies.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      head(t('scatter.copies.things')), ...rowsT.map((r) => r.row),
      head(t('scatter.copies.areah')), areaLine, rows.shape, rows.r, rows.w, rows.h,
      head(t('scatter.copies.layout')), field(t('scatter.copies.layout'), layout), rows.by, rows.count, rows.minDist, rows.spacing, rows.turns, rows.r0, rows.r1, rows.step, rows.rise, rows.tuft, rows.tuftR,
      head(t('scatter.copies.vary')), field(t('scatter.copies.size.from'), f.sizeMin), field(t('scatter.copies.size.to'), f.sizeMax), field(t('scatter.copies.turn'), f.turn), field(t('scatter.copies.tilt'), f.tilt), field(t('scatter.copies.ramp'), f.ramp), field(t('scatter.copies.upright'), upright), rows.patStrength, rows.patSize, rows.thick, thickTip,
      field(t('scatter.copies.seed'), f.seed, reseed), line, warn, err),
    el('div', { className: 'mc-dialog-foot' }, cancel, again, el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { sApply: '' } }, t('scatter.copies.apply'))));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-sc-h', dataset: { dialog: 'scatter-copies' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => {
    if (made !== null && !plan) { go = true; return; }
    if (!plan || !build()) { e.preventDefault(); return; }
    go = true;
  });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    dlg.remove();
    ctx.changed?.();
    ctx.done(made !== null ? { n: plan?.points.length ?? 0, iid: made, ok: go } : null);
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  f.count.focus(); f.count.select();
  return dlg;
}
