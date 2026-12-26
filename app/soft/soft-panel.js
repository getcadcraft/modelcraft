/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/soft-panel.js — a soft object's settings in Entity info: its blend and fineness, the list of its shapes, and the
 * picked shape's sizes. Every change is one undo step through `ctx.change(label, fn(soft))`.
 *
 *   softPanel(ctx) → element   ctx = {def, el, t, units, formatLength, parseLength, print, change, picked, pick(id), ms, editing, edit()}
 */
import { SOFT_TYPES, SOFT_OPS, FINENESS, MAX_SHAPES, nextId, newShape } from './field.js';

/** A shape of `type` added to soft, one and a half sizes beside the picked (else the last) one. → its id. */
export function addShape(soft, type, after = 0) {
  if (soft.shapes.length >= MAX_SHAPES) return 0;
  const near = soft.shapes.find((s) => s.id === after) || soft.shapes[soft.shapes.length - 1];
  // newShape's `size`: a ball's radius, a box's half side, half a capsule's length (twice its radius)
  const size = !near ? 0.5 : near.type === 'box' ? Math.max(...near.half) : near.type === 'capsule' ? near.r * 2 : near.r;
  const c = !near ? null : near.q ? near.p.map((v, k) => (v + near.q[k]) / 2) : near.p;
  const at = c ? [c[0] + size * 1.5, c[1], c[2]] : [0, 0, size];
  const s = newShape(type, at, size, nextId(soft));
  soft.shapes.push(s);
  return s.id;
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
  if (cur.type === 'box') {
    rows.push(['mc-soft-half-x', t('app.soft.size'), vec('mc-soft-half', cur.half.map((h) => h * 2), 1e-4, (v) => put((x) => { x.half = v.map((h) => h / 2); }))],
      ['mc-soft-round', t('app.soft.round'), len('mc-soft-round', cur.round, 0, (v) => put((x) => { x.round = v; }))],
      ['mc-soft-rot-x', t('app.soft.turn'), vec('mc-soft-rot', cur.rot, -3600, (v) => put((x) => { x.rot = v; }), true)]);
  } else rows.push(['mc-soft-r', t('app.soft.radius'), len('mc-soft-r', cur.r, 1e-4, (v) => put((x) => { x.r = v; }))]);
  rows.push(['mc-soft-own', t('app.soft.own_blend'), text('mc-soft-own', cur.blend === null ? '' : ctx.formatLength(cur.blend, ctx.units), (str) => {
    if (str === '') { put((x) => { x.blend = null; }); return; }
    const v = length(str, 0);
    if (v !== null) put((x) => { x.blend = v; });
  })]);
  box.append(fields(rows), el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { softDelete: '' }, onclick: () => {
    if (soft.shapes.length < 2) { ctx.print(t('app.soft.err.last')); return; }
    set(t('app.soft.undo.delete'), (s) => { s.shapes = s.shapes.filter((x) => x.id !== cur.id); });
  } }, t('app.soft.delete')));
  return box;
}
