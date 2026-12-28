/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/soft-panel.js — a soft object's settings in Entity info: its blend and fineness, the list of its shapes, and the
 * picked shape's sizes. Every change is one undo step through `ctx.change(label, fn(soft))`.
 *
 *   softPanel(ctx) → element   ctx = {def, el, t, units, formatLength, parseLength, print, change, picked, pick(id), ms, editing, edit()}
 */
import { SOFT_TYPES, SOFT_OPS, FINENESS, MAX_SHAPES, nextId, newShape, paramsFor, boundsOf } from './field.js';
import { readFormula, starter, STARTERS } from './formula.js';
import { FORMULA_FINENESS } from './mesher.js';

/** A shape of `type` added to soft, one and a half sizes beside the picked (else the last) one. → its id. */
export function addShape(soft, type, after = 0) {
  if (soft.shapes.length >= MAX_SHAPES) return 0;
  const near = soft.shapes.find((s) => s.id === after) || soft.shapes[soft.shapes.length - 1];
  // newShape's `size`: a ball's radius, a box's half side, half a capsule's length (twice its radius)
  const size = !near ? 0.5 : near.half ? Math.max(...near.half) : near.type === 'capsule' ? near.r * 2 : near.r;
  const c = !near ? null : near.q ? near.p.map((v, k) => (v + near.q[k]) / 2) : near.p;
  const at = c ? [c[0] + size * 1.5, c[1], c[2]] : [0, 0, size];
  const s = newShape(type, at, size, nextId(soft));
  soft.shapes.push(s);
  return s.id;
}

/** What a formula shape adds to the panel: the formula itself, its ready ones, and a slider for each name in it. */
function formulaPart(ctx, cur, put) {
  const { def, el, t } = ctx;
  const read = readFormula(cur.expr);
  const err = read.ok ? null : el('p', { className: 'mc-note mc-soft-error', role: 'alert', dataset: { softFormulaError: read.error.code } }, t('app.soft.formula.err.' + read.error.code, { pos: read.error.pos, name: read.error.name }));
  const inp = el('textarea', { id: 'mc-soft-expr', className: 'mc-input mc-soft-expr', rows: '3', maxlength: '1000', spellcheck: false, value: cur.expr, 'aria-label': t('app.soft.formula.expr'), dataset: { softExpr: '' } });
  inp.value = cur.expr;
  inp.addEventListener('change', () => {
    const expr = inp.value.trim(), r = readFormula(expr);
    put((x) => { x.expr = expr; if (r.ok) x.params = paramsFor(r.names, x.params); });
    if (!r.ok) ctx.print(t('app.soft.formula.err.' + r.error.code, { pos: r.error.pos, name: r.error.name }));
  });
  const ready = el('select', { id: 'mc-soft-ready', className: 'mc-select', 'aria-label': t('app.soft.formula.ready'), dataset: { softReady: '' } },
    el('option', { value: '' }, t('app.soft.formula.ready')), ...STARTERS.map((id) => el('option', { value: id }, t('app.soft.formula.starter.' + id))));
  ready.addEventListener('change', () => { if (ready.value) { const made = starter(ready.value, Math.max(...cur.half)); put((x) => Object.assign(x, made)); } });
  const out = el('div', { className: 'mc-soft-formula', dataset: { softFormula: '' } }, el('label', { for: 'mc-soft-expr', className: 'k' }, t('app.soft.formula.expr')), inp, ready);
  if (err) out.append(err);
  for (const p of read.ok ? paramsFor(read.names, cur.params) : []) {
    const set = (key, v) => put((x) => {
      const list = paramsFor(read.names, x.params), it = list.find((y) => y.name === p.name);
      it[key] = v;
      if (key === 'min') { it.max = Math.max(it.max, v); it.value = Math.max(it.value, v); }
      if (key === 'max') { it.min = Math.min(it.min, v); it.value = Math.min(it.value, v); }
      x.params = list;
    });
    const num = (key) => {
      const i = el('input', { type: 'number', step: 'any', className: 'mc-input mc-soft-num', value: String(p[key]), 'aria-label': t('app.soft.formula.' + key, { name: p.name }), dataset: { softParam: p.name, softKey: key } });
      i.value = String(p[key]);
      i.addEventListener('change', () => { const v = Number(i.value); if (i.value !== '' && Number.isFinite(v) && Math.abs(v) <= 1e9) set(key, v); else { i.value = String(p[key]); ctx.print(t('app.soft.err.number')); } });
      return i;
    };
    const range = el('input', { type: 'range', min: String(p.min), max: String(p.max), step: String((p.max - p.min) / 200 || 1), 'aria-label': p.name, dataset: { softSlider: p.name } });
    range.value = String(p.value);
    const value = num('value');
    range.addEventListener('input', () => { value.value = String(Number(Number(range.value).toPrecision(4))); });
    range.addEventListener('change', () => set('value', Number(Number(range.value).toPrecision(4))));
    out.append(el('div', { className: 'mc-soft-param' }, el('span', { className: 'mc-soft-pname' }, p.name), range, value, num('min'), num('max')));
  }
  const bb = boundsOf({ blend: 0, shapes: [{ ...cur, op: 'add' }] });
  const fineness = Math.min(def.soft.fineness, FORMULA_FINENESS);
  // the cell the skin is made of: detail smaller than it cannot show
  const all = boundsOf(def.soft) || bb;
  const cell = Math.max(...[0, 1, 2].map((k) => all.max[k] - all.min[k])) / fineness;
  out.append(el('p', { className: 'mc-note', dataset: { softCell: '' } }, t('app.soft.formula.cell', { cell: ctx.formatLength(cell, ctx.units), max: FORMULA_FINENESS })));
  return out;
}

export function softPanel(ctx) {
  const { def, el, t } = ctx, soft = def.soft;
  const box = el('section', { className: 'mc-mods mc-soft', dataset: { soft: def.id } }, el('h3', { className: 'mc-h' }, t('app.soft.h')));
  const fields = (rows) => el('div', { className: 'mc-props mc-mod-props' }, ...rows.flatMap(([id, label, input]) => [el('label', { for: id, className: 'k' }, label), el('span', { className: 'v' }, input)]));
  const set = (label, fn) => ctx.change(label, fn);
  const text = (id, value, apply) => {
    const inp = el('input', { type: 'text', id, className: 'mc-input', value, spellcheck: false, dataset: { comma: '' } });   // MW.1746: data-comma reads 2,5
    inp.addEventListener('change', () => apply(inp.value.trim()));
    return inp;
  };
  const length = (str, min) => { const v = ctx.parseLength(str, ctx.units); if (v === null || !Number.isFinite(v) || v < min || Math.abs(v) > 1e5) { ctx.print(t('app.soft.err.number')); return null; } return v; };
  const len = (id, value, min, put) => text(id, ctx.formatLength(value, ctx.units), (str) => { const v = length(str, min); if (v !== null) put(v); });
  const vec = (id, value, min, put, plain = false) => el('span', { className: 'mc-soft-vec' }, ...[0, 1, 2].map((k) => text(id + '-' + 'xyz'[k], plain ? String(value[k]) : ctx.formatLength(value[k], ctx.units), (str) => {
    const v = plain ? (str !== '' && Number.isFinite(Number(str)) ? Number(str) : null) : length(str, min);
    if (v === null) { if (plain) ctx.print(t('app.soft.err.number')); return; }
    put(value.map((x, i) => (i === k ? v : x)));
  })));
  const select = (id, value, list, word, put) => {
    const s = el('select', { id, className: 'mc-select', onchange: (e) => put(e.target.value) }, ...list.map((o) => el('option', { value: o }, t(word + o))));
    s.value = value;
    return s;
  };

  const fine = text('mc-soft-fineness', String(soft.fineness), (str) => {
    const v = Math.round(Number(str));
    if (!(v >= FINENESS.min && v <= FINENESS.max)) { ctx.print(t('app.soft.err.fineness', { min: FINENESS.min, max: FINENESS.max })); return; }
    set(t('app.soft.undo.settings'), (s) => { s.fineness = v; });
  });
  box.append(fields([
    ['mc-soft-blend', t('app.soft.blend'), len('mc-soft-blend', soft.blend, 0, (v) => set(t('app.soft.undo.settings'), (s) => { s.blend = v; }))],
    ['mc-soft-fineness', t('app.soft.fineness'), fine],
  ]), el('p', { className: 'mc-note', dataset: { softMs: '' } }, t('app.soft.made', { faces: ctx.faces, ms: Math.max(1, Math.round(ctx.ms || 0)) })));

  const add = (type) => { let id = 0; set(t('app.soft.undo.add'), (s) => { id = addShape(s, type, ctx.picked); }); if (id) ctx.pick(id); };
  box.append(el('div', { className: 'mc-mesh-add' },
    ...SOFT_TYPES.map((type) => el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { softAdd: type }, onclick: () => add(type) }, t('app.soft.add.' + type)))));
  box.append(el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', 'aria-pressed': String(!!ctx.editing), dataset: { softEdit: '' }, onclick: () => ctx.edit() }, t('app.soft.edit')));

  const list = el('ul', { className: 'mc-soft-list', 'aria-label': t('app.soft.list') });
  soft.shapes.forEach((s, i) => list.append(el('li', {}, el('button', { type: 'button', className: 'mc-linkbtn', 'aria-pressed': String(s.id === ctx.picked), dataset: { softShape: String(s.id) }, onclick: () => ctx.pick(s.id) },
    t('app.soft.item', { n: i + 1, type: t('app.soft.type.' + s.type), op: t('app.soft.op.' + s.op) })))));
  box.append(list);

  const cur = soft.shapes.find((s) => s.id === ctx.picked);
  if (!cur) return box;
  const put = (fn) => set(t('app.soft.undo.shape'), (s) => { const x = s.shapes.find((y) => y.id === cur.id); if (x) fn(x); });
  const rows = [
    ['mc-soft-op', t('app.soft.op'), select('mc-soft-op', cur.op, SOFT_OPS, 'app.soft.op.', (v) => put((x) => { x.op = v; }))],
    ['mc-soft-p-x', t(cur.type === 'capsule' ? 'app.soft.end_a' : 'app.soft.centre'), vec('mc-soft-p', cur.p, -1e5, (v) => put((x) => { x.p = v; }))],
  ];
  if (cur.type === 'capsule') rows.push(['mc-soft-q-x', t('app.soft.end_b'), vec('mc-soft-q', cur.q, -1e5, (v) => put((x) => { x.q = v; }))]);
  if (cur.type === 'formula') {
    rows.push(['mc-soft-half-x', t('app.soft.formula.box'), vec('mc-soft-half', cur.half.map((h) => h * 2), 1e-4, (v) => put((x) => { x.half = v.map((h) => h / 2); }))],
      ['mc-soft-rot-x', t('app.soft.turn'), vec('mc-soft-rot', cur.rot, -3600, (v) => put((x) => { x.rot = v; }), true)],
      ['mc-soft-scale', t('app.soft.formula.scale'), text('mc-soft-scale', String(cur.scale), (str) => {
        const v = Number(str);
        if (!(v >= 1e-6 && v <= 1e6)) { ctx.print(t('app.soft.err.number')); return; }
        put((x) => { x.scale = v; });
      })]);
  } else if (cur.type === 'box') {
    rows.push(['mc-soft-half-x', t('app.soft.size'), vec('mc-soft-half', cur.half.map((h) => h * 2), 1e-4, (v) => put((x) => { x.half = v.map((h) => h / 2); }))],
      ['mc-soft-round', t('app.soft.round'), len('mc-soft-round', cur.round, 0, (v) => put((x) => { x.round = v; }))],
      ['mc-soft-rot-x', t('app.soft.turn'), vec('mc-soft-rot', cur.rot, -3600, (v) => put((x) => { x.rot = v; }), true)]);
  } else rows.push(['mc-soft-r', t('app.soft.radius'), len('mc-soft-r', cur.r, 1e-4, (v) => put((x) => { x.r = v; }))]);
  rows.push(['mc-soft-own', t('app.soft.own_blend'), text('mc-soft-own', cur.blend === null ? '' : ctx.formatLength(cur.blend, ctx.units), (str) => {
    if (str === '') { put((x) => { x.blend = null; }); return; }
    const v = length(str, 0);
    if (v !== null) put((x) => { x.blend = v; });
  })]);
  if (cur.type === 'formula') box.append(formulaPart(ctx, cur, put));
  box.append(fields(rows), el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { softDelete: '' }, onclick: () => {
    if (soft.shapes.length < 2) { ctx.print(t('app.soft.err.last')); return; }
    set(t('app.soft.undo.delete'), (s) => { s.shapes = s.shapes.filter((x) => x.id !== cur.id); });
  } }, t('app.soft.delete')));
  return box;
}
