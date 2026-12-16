/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stretch-dialog.js — Stretch… (0.15 MW.893; maths in stretch-solid.js). One <dialog> for one selected closed solid: the axis (red,
 * green, blue of the open context, or two clicked points), the two cut places along it (typed; they are drawn in the 3D view while
 * the dialog is open), the new distance between the cuts, and the fill (Repeat, Draw out, Plain). A line says what it will make
 * ("7 repeats and 3.2 mm plain") and the reason when it cannot. OK hands the new triangles to ctx.apply in one step.
 *   openStretchDialog({root, t, units, formatLength, parseLength, formatVolume, X, M, name, tris, pickPoint(prompt) → Promise<[x,y,z] metres | null>,
 *                      preview(lines | null) draws the cut planes and the new outline, apply({tris, stats, fill}), done(r | null), state})
 */
import { el } from './ui-util.js';

const AXES = { red: [1, 0, 0], green: [0, 1, 0], blue: [0, 0, 1] };

export function openStretchDialog(ctx) {
  const { root, t, units, X, M } = ctx;
  const fl = (v) => ctx.formatLength(v, units);
  const dot = (p, a) => p[0] * a[0] + p[1] * a[1] + p[2] * a[2];
  const tris = ctx.tris;
  const st = ctx.state || { axis: 'blue', pts: [], fill: 'repeat' };
  const axisVec = () => {
    if (st.axis !== 'points') return AXES[st.axis];
    if (st.pts.length < 2) return null;
    const d = [st.pts[1][0] - st.pts[0][0], st.pts[1][1] - st.pts[0][1], st.pts[1][2] - st.pts[0][2]], l = Math.hypot(...d);
    return l > 1e-9 ? d.map((x) => x / l) : null;
  };
  const extent = (a) => { let lo = Infinity, hi = -Infinity; for (const tr of tris) for (const p of tr) { const v = dot(p, a); lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; };
  const sel = (cls, aria, opts, value) => { const s = el('select', { className: 'mc-select', dataset: { sx: cls }, 'aria-label': aria }, ...opts.map(([v, label]) => el('option', { value: v }, label))); s.value = value; return s; };
  const text = (cls, aria, value) => el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', inputMode: 'decimal', dataset: { sx: cls }, 'aria-label': aria });
  const axis = sel('axis', t('sx3.axis'), [['red', t('sx3.axis.red')], ['green', t('sx3.axis.green')], ['blue', t('sx3.axis.blue')], ['points', t('sx3.axis.points')]], st.axis);
  const pickBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { sx: 'pick' } }, t('sx3.pick'));
  const fill = sel('fill', t('sx3.fill'), [['repeat', t('sx3.fill.repeat')], ['extend', t('sx3.fill.extend')], ['plain', t('sx3.fill.plain')]], st.fill);
  const a0 = text('at0', t('sx3.at0'), ''), a1 = text('at1', t('sx3.at1'), ''), len = text('length', t('sx3.length'), '');
  const info = el('p', { className: 'mc-note', dataset: { sx: 'info' } });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { sx: 'line' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { sx: 'err' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { sx: 'apply' } }, t('sx3.apply'));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  let cur = null, timer = 0, a = axisVec(), lo = 0, hi = 0;
  const setDefaults = () => {
    a = axisVec();
    pickBtn.hidden = axis.value !== 'points';
    if (!a) { info.textContent = t('sx3.points.need'); return; }
    [lo, hi] = extent(a);
    const r = (v) => Math.round(v * 1e3) / 1e3;   // to the millimetre
    const s0 = r(lo + (hi - lo) * 0.4), s1 = Math.max(r(lo + (hi - lo) * 0.6), s0 + 0.001);
    a0.value = fl(s0); a1.value = fl(s1); len.value = fl(s1 - s0);
    info.textContent = t('sx3.extent', { lo: fl(lo), hi: fl(hi), n: fl(hi - lo) });
  };
  // the two cut planes and the outline of the stretched solid, as dashed lines in the 3D view (the solid's own outline in the cut frame)
  const showPlanes = () => {
    if (!a || !ctx.preview) { ctx.preview?.(null); return; }
    const p0 = ctx.parseLength(a0.value, units), p1 = ctx.parseLength(a1.value, units), l = ctx.parseLength(len.value, units);
    if (p0 === null || p1 === null) { ctx.preview(null); return; }
    const { u, v } = X.axisFrame(a), [ulo, uhi] = extent(u), [vlo, vhi] = extent(v), m = 0.05 * Math.max(uhi - ulo, vhi - vlo, 1e-3);
    const P = (x, y, z) => [u[0] * x + v[0] * y + a[0] * z, u[1] * x + v[1] * y + a[1] * z, u[2] * x + v[2] * y + a[2] * z];
    const rect = (z, e = m) => { const c = [P(ulo - e, vlo - e, z), P(uhi + e, vlo - e, z), P(uhi + e, vhi + e, z), P(ulo - e, vhi + e, z)]; return c.map((q, i) => [q, c[(i + 1) % 4]]); };
    const lines = [...rect(Math.min(p0, p1)), ...rect(Math.max(p0, p1))];
    if (l !== null && l >= 0) {   // the outline of the result: a box from the old start to the new end
      const z0 = lo, z1 = hi + (l - Math.abs(p1 - p0)), c0 = rect(z0, 0), c1 = rect(z1, 0);
      lines.push(...c0, ...c1, ...c0.map(([q], i) => [q, c1[i][0]]));
    }
    ctx.preview(lines);
  };
  const compute = () => {
    cur = null; line.textContent = ''; err.textContent = ''; ok.disabled = true;
    showPlanes();
    if (!a) { err.textContent = t('sx3.points.need'); return; }
    const p0 = ctx.parseLength(a0.value, units), p1 = ctx.parseLength(a1.value, units), l = ctx.parseLength(len.value, units);
    if (p0 === null || p1 === null || l === null) { err.textContent = t('sx3.bad'); return; }
    const opts = { axis: a, at0: Math.min(p0, p1), at1: Math.max(p0, p1), length: l, fill: fill.value };
    const r = X.stretchTris(M, tris, opts);
    if (!r.ok) { err.textContent = t('sx3.err.' + r.code, { name: ctx.name }); return; }
    cur = { ...r, opts };
    const s = r.stats, total = hi - lo + s.move;
    line.textContent = (fill.value === 'repeat' ? t('sx3.line.repeat', { n: s.repeats, rest: fl(s.rest) }) : t('sx3.line.fill', { l: fl(s.length) }))
      + ' ' + t('sx3.line.total', { len: fl(total), v: ctx.formatVolume(s.volume, ['ft-in', 'ft', 'yd', 'mi', 'in', 'mil'].includes(units) ? 'in' : 'cm') });
    ok.disabled = false;
  };
  const later = () => { clearTimeout(timer); ok.disabled = true; timer = setTimeout(compute, 200); };
  axis.addEventListener('change', () => { st.axis = axis.value; setDefaults(); compute(); });
  fill.addEventListener('change', () => { st.fill = fill.value; if (fill.value === 'plain') { const p0 = ctx.parseLength(a0.value, units), p1 = ctx.parseLength(a1.value, units); if (p0 !== null && p1 !== null) len.value = fl(Math.abs(p1 - p0)); } compute(); });
  for (const i of [a0, a1, len]) i.addEventListener('input', later);
  // the new length follows the slice while it has not been touched
  for (const i of [a0, a1]) i.addEventListener('change', () => { const p0 = ctx.parseLength(a0.value, units), p1 = ctx.parseLength(a1.value, units); if (p0 !== null && p1 !== null && !len.dataset.typed) len.value = fl(Math.abs(p1 - p0)); compute(); });
  len.addEventListener('input', () => { len.dataset.typed = '1'; });
  let go = false, picking = false;
  pickBtn.addEventListener('click', async () => {
    picking = true; dlg.close();
    const p = [];
    for (const k of [1, 2]) { const q = await ctx.pickPoint(t('sx3.pick.' + k)); if (!q) break; p.push(q); }
    if (p.length === 2) st.pts = p;
    ctx.state = st; ctx.reopen(st);
  });
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-sx3-h' }, t('sx3.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      el('p', { className: 'mc-note' }, t('sx3.who', { name: ctx.name })), field(t('sx3.axis'), axis, pickBtn), info,
      field(t('sx3.at0'), a0), field(t('sx3.at1'), a1), field(t('sx3.length'), len), field(t('sx3.fill'), fill),
      line, err, el('p', { className: 'mc-note' }, t('sx3.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-sx3-h', dataset: { dialog: 'stretch' } }, form);
  form.addEventListener('submit', (e) => { clearTimeout(timer); if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    clearTimeout(timer); dlg.remove();
    if (picking) return;
    ctx.preview?.(null);
    if (!go || !cur) { ctx.done(null); return; }
    ctx.done(ctx.apply({ tris: cur.tris, stats: cur.stats, opts: cur.opts }));
  });
  setDefaults();
  if (a && st.last) { a0.value = st.last[0]; a1.value = st.last[1]; len.value = st.last[2]; }
  compute();
  root.append(dlg);
  dlg.showModal();
  a0.focus();
  return dlg;
}
