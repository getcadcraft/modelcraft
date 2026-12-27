/* SPDX-License-Identifier: Apache-2.0 */
/**
 * flexi-links-dialog.js — Flexi links… (0.14 MW.150; maths in flexi-links.js). One <dialog> for ONE selected solid: it is cut
 * across into links with a joint printed in place at every cut. Direction (longest side, X, Y), Links (a count) or Link
 * length, Gap, Head, Neck, Clearance, Cover, Swing; a line "6 links, 5 joints, thinnest wall 1.2 mm" worked out on open and
 * on each change (after a short pause; with a Work out button above 50,000 triangles) and a list of the cuts not made.
 * The engine works in millimetres; the model is in metres: every length typed or shown is in the model's units.
 *   setFrom(ctx) → {ok, iid} | {ok: false, message}
 *   openFlexiLinksDialog({root, t, sel, units, parseLength, say, M, F (flexi-links.js), isSolid(iid),
 *                         tris(iid) (metres), nameOf(iid), apply({iid, tris (metres), links, joints}), done(r|null)})
 */
import { el } from './ui-util.js';

const MANY = 50000;

// A joint's figures are tenths and hundredths of a millimeter: the app's length format (one decimal in mm, fractions in
// inches) would round 0.35 to 0.3 and the field would then be read back as that. Four significant digits, in the model's unit.
const SHOW = { mm: [1, ' mm'], cm: [10, ' cm'], m: [1000, ' m'], km: [1000, ' m'], um: [0.001, ' µm'], mil: [0.0254, ' mil'], in: [25.4, '"'], 'ft-in': [25.4, '"'], ft: [304.8, ' ft'], yd: [914.4, ' yd'], mi: [304.8, ' ft'] };
export function show(mm, units) {
  const [per, suffix] = SHOW[units] || SHOW.mm;
  return String(Number((mm / per).toPrecision(4))) + suffix;
}

export function setFrom(ctx) {
  const { t, sel } = ctx;
  const ids = [...new Set(sel.filter((s) => s.t === 'i').map((s) => s.id))];
  if (sel.length !== 1 || ids.length !== 1) return { ok: false, message: t('flx.err.count') };
  if (!ctx.isSolid(ids[0])) return { ok: false, message: t('flx.err.solid', { name: ctx.nameOf(ids[0]) }) };
  return { ok: true, iid: ids[0] };
}

export function openFlexiLinksDialog(ctx) {
  const { root, t, units, F, M } = ctx;
  const set = setFrom(ctx);
  if (!set.ok) { ctx.say?.(set.message); ctx.done(null); return null; }
  const fl = (v) => show(v, units);   // v in millimetres
  const name = ctx.nameOf(set.iid);
  const src = ctx.tris(set.iid);
  let trisMm = src.map((tr) => tr.map((p) => [p[0] * 1000, p[1] * 1000, p[2] * 1000]));
  const bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const tr of trisMm) for (const p of tr) for (let k = 0; k < 3; k++) { bbox.min[k] = Math.min(bbox.min[k], p[k]); bbox.max[k] = Math.max(bbox.max[k], p[k]); }
  // a mirrored placement turns its triangles inside out: wind them outward again
  let six = 0;
  for (const [a, b, c] of trisMm) {
    const [u, v, w] = [a, b, c].map((p) => [p[0] - bbox.min[0], p[1] - bbox.min[1], p[2] - bbox.min[2]]);
    six += u[0] * (v[1] * w[2] - v[2] * w[1]) + u[1] * (v[2] * w[0] - v[0] * w[2]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
  }
  if (six < 0) trisMm = trisMm.map(([a, b, c]) => [a, c, b]);
  trisMm.ids = src.ids;   // same triangles, same order
  const size = [0, 1, 2].map((k) => bbox.max[k] - bbox.min[k]);
  const longest = size[0] >= size[1] ? 'x' : 'y';
  const D = F.DEFAULTS;

  const txt = (key, v, label) => el('input', { type: 'text', className: 'mc-input', value: v, autocomplete: 'off', inputMode: 'decimal', dataset: { flx: key }, 'aria-label': label });
  const pick = (key, label, ...opts) => el('select', { className: 'mc-select', dataset: { flx: key }, 'aria-label': label }, ...opts.map(([v, s]) => el('option', { value: v }, s)));
  const dir = pick('dir', t('flx.dir'), ['long', t('flx.dir.long')], ['x', t('flx.dir.x')], ['y', t('flx.dir.y')]);
  const by = pick('by', t('flx.by'), ['count', t('flx.by.count')], ['length', t('flx.by.length')]);
  const start = Math.max(2, Math.min(20, Math.round(Math.max(size[0], size[1]) / 20)));
  const f = {
    links: el('input', { type: 'number', min: '2', max: '200', step: '1', value: String(start), className: 'mc-input', dataset: { flx: 'links' }, 'aria-label': t('flx.links') }),
    length: txt('length', fl(20), t('flx.length')), gap: txt('gap', fl(D.gap), t('flx.gap')), head: txt('head', fl(D.head), t('flx.head')),
    neck: txt('neck', fl(D.neck), t('flx.neck')), clear: txt('clear', fl(D.clear), t('flx.clear')), cover: txt('cover', fl(D.cover), t('flx.cover')),
    swing: el('input', { type: 'number', min: '0', max: '45', step: '1', value: String(D.swing), className: 'mc-input', dataset: { flx: 'swing' }, 'aria-label': t('flx.swing') }),
  };
  const line = el('p', { className: 'mc-note span', role: 'status', dataset: { flx: 'line' } });
  const err = el('p', { className: 'mc-note span', role: 'alert', dataset: { flx: 'err' } });
  const notMade = el('ul', { className: 'mc-note span', dataset: { flx: 'notmade' } });
  const work = el('button', { type: 'button', className: 'btn-line btn-sm-cc span', dataset: { flx: 'work' } }, t('flx.work'));
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { flx: 'apply' } }, t('flx.apply'));
  const field = (label, ...kids) => el('div', { className: 'mc-row span' }, el('span', { className: 'k' }, label), ...kids);
  const linksRow = field(t('flx.links'), f.links), lengthRow = field(t('flx.length'), f.length);
  const heavy = trisMm.length > MANY;
  work.hidden = !heavy;
  let cur = null, timer = null;

  const why = (joints, from) => {
    notMade.replaceChildren(...joints.map((j, i) => (j.made ? null : el('li', {}, t('flx.cut.' + j.why, { n: i + 1, at: fl(j.at - from) })))).filter(Boolean));
  };
  const compute = () => {
    clearTimeout(timer); timer = null;
    cur = null; ok.disabled = true; line.textContent = ''; err.textContent = ''; notMade.replaceChildren();
    const len = (inp) => { const v = ctx.parseLength(inp.value, units); return v === null ? null : v * 1000; };
    const gap = len(f.gap), head = len(f.head), neck = len(f.neck), clear = len(f.clear), cover = len(f.cover), swing = Number(f.swing.value);
    const links = Math.round(Number(f.links.value)), linkLength = len(f.length);
    if ([gap, head, neck, clear, cover].some((v) => v === null || !(v > 0)) || !(neck < head) || !(swing >= 0 && swing <= 45) || f.swing.value === ''
      || (by.value === 'count' ? !(links >= 2 && links <= 200) : !(linkLength > 0))) { err.textContent = t('flx.bad'); return; }
    const axis = dir.value === 'long' ? longest : dir.value, from = bbox.min[axis === 'x' ? 0 : 1];
    const plan = F.planCuts(bbox, { axis, gap, head, ...(by.value === 'count' ? { links } : { linkLength }) });
    if (!plan.ok) {
      err.textContent = t('flx.err.' + plan.code, plan.code === 'too-close' ? { at: fl(plan.at - from), min: fl(head + gap + 3) } : { name });
      return;
    }
    const r = F.flexiLinks(M, trisMm, { axis, cuts: plan.cuts, gap, head, neck, clear, cover, swing });
    if (r.joints) why(r.joints, from);
    if (!r.ok) { err.textContent = t('flx.err.' + r.code, { name }); return; }
    cur = r;
    line.textContent = t('flx.line', { n: r.links, joints: r.links - 1, wall: fl(r.stats.thinnestWall) });
    ok.disabled = false;
  };
  const changed = () => {
    linksRow.hidden = by.value !== 'count'; lengthRow.hidden = by.value !== 'length';
    cur = null; ok.disabled = true; clearTimeout(timer);
    line.textContent = ''; err.textContent = ''; notMade.replaceChildren();   // no stale figures while it waits
    if (heavy) { line.textContent = t('flx.press'); return; }
    timer = setTimeout(compute, 200);
  };
  for (const e of Object.values(f)) e.addEventListener('input', changed);
  dir.addEventListener('change', changed); by.addEventListener('change', changed);
  work.addEventListener('click', compute);

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-flx-h' }, t('flx.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      el('p', { className: 'mc-note span' }, t('flx.who', { name })),
      field(t('flx.dir'), dir), field(t('flx.by'), by), linksRow, lengthRow,
      field(t('flx.gap'), f.gap), field(t('flx.head'), f.head), field(t('flx.neck'), f.neck), field(t('flx.clear'), f.clear),
      field(t('flx.cover'), f.cover), field(t('flx.swing'), f.swing),
      work, line, err, notMade, el('p', { className: 'mc-note span' }, t('flx.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-flx-h', dataset: { dialog: 'flexi-links' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    clearTimeout(timer);
    dlg.remove();
    if (!go || !cur) { ctx.done(null); return; }
    const tris = cur.tris.map((tr) => tr.map((p) => [p[0] / 1000, p[1] / 1000, p[2] / 1000]));
    ctx.done(ctx.apply({ iid: set.iid, tris, links: cur.links, joints: cur.joints }));
  });
  linksRow.hidden = false; lengthRow.hidden = true; ok.disabled = true;
  root.append(dlg);
  dlg.showModal();
  if (heavy) line.textContent = t('flx.press'); else compute();
  dir.focus();
  return dlg;
}
