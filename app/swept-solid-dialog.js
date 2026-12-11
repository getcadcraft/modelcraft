/* SPDX-License-Identifier: Apache-2.0 */
/**
 * swept-solid-dialog.js — Swept solid… (0.14 MW.122; maths in swept-solid.js). A <dialog> that stays beside the view (not
 * modal), so two points can be picked while it is open. Move: Slide (X, Y, Z, typed or from two points) or Turn (axis X, Y
 * or Z through a typed point, or two picked points; angle; largest gap). The volume (and for a turn the steps and how far
 * inside and outside the true space the facets may lie) is worked out on open and on each change; a dashed outline in the
 * view shows where the solid ends up. Make hands the triangles to ctx.make in one step; the original stays.
 *   partTris(model, def, iid)  → [[tri …] …] one list for each definition in that placement that has faces, right side out
 *   openSweptDialog({root, t, model, sel, units, formatLength, parseLength, formatVolume, say, M, W, PS, tools, focus,
 *                    context(), isSolid(iid), nameOf(iid), preview(lines | null), make({iid, tris}), done(r|null)})
 */
import { el } from './ui-util.js';
import { faceTris } from './model.js';
import { Tool, registerTool } from './tools.js';
import { apply, mmul } from './vec.js';

const RAD = Math.PI / 180;
const IMPERIAL = ['ft-in', 'ft', 'yd', 'mi', 'in', 'mil'];

/** Two points picked with ModelCraft's own snapping; done(points) after the second, done(null) when put down. */
class SweptPointsTool extends Tool {
  constructor(T, name, arg = {}) { super(T, name); this.arg = arg; this.pts = []; }
  get hint() { return this.arg.hint ? this.arg.hint(this.pts.length) : ''; }
  get lockable() { return true; }
  from() { return this.pts.length ? this.pts[this.pts.length - 1] : null; }
  move(ev) { const r = this.T.snap(ev, { from: this.from() }); this.h.overlay({ marker: this.marker(r), points: this.pts, lines: this.pts.length && r?.p ? [{ a: this.pts[0], b: r.p, kind: 'ink', dash: true }] : [] }); }
  down(ev) {
    const r = this.T.snap(ev, { from: this.from() });
    if (!r || !r.p) return;
    this.pts.push(r.p.slice());
    this.busy = true;
    this.h.tip(this.hint);
    if (this.pts.length === 2) { const done = this.arg.done, pts = this.pts; this.arg.done = null; this.busy = false; this.T.set('select'); done?.(pts); }
  }
  cancel() { const done = this.arg.done; this.arg.done = null; done?.(null); super.cancel(); }
}
registerTool('sweptpts', SweptPointsTool);

export function partTris(model, ctxDef, iid) {
  const parts = [];
  const flips = (m) => {   // a mirrored placement turns its faces inside out
    const o = apply(m, [0, 0, 0]), [a, b, c] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => apply(m, v).map((x, i) => x - o[i]));
    return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]) < 0;
  };
  const visit = (d, m, depth) => {
    if (!d || depth > 32) return;
    if (d.faces.size) {
      const flip = flips(m), tris = [];
      for (const f of d.faces.values()) for (const tri of faceTris(d, f)) { const t = tri.map((v) => apply(m, d.verts.get(v))); tris.push(flip ? [t[0], t[2], t[1]] : t); }
      parts.push(tris);
    }
    for (const sub of d.insts.values()) visit(model.def(sub.def), mmul(m, sub.m), depth + 1);
  };
  const inst = ctxDef.insts.get(iid);
  if (inst) visit(model.def(inst.def), inst.m, 0);
  return parts;
}

/** The edges worth drawing: those where the faces turn by more than 15 degrees. */
function outline(tris) {
  const edges = new Map(), out = [];
  const k = (p) => Math.round(p[0] * 1e6) + ',' + Math.round(p[1] * 1e6) + ',' + Math.round(p[2] * 1e6);
  for (const [a, b, c] of tris) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n) || 1;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const x = k(p), y = k(q), key = x < y ? x + '|' + y : y + '|' + x;
      const e = edges.get(key);
      if (!e) edges.set(key, { a: p, b: q, n: n.map((z) => z / len) });
      else if (e.n[0] * n[0] / len + e.n[1] * n[1] / len + e.n[2] * n[2] / len < Math.cos(15 * RAD)) out.push([e.a, e.b]);
    }
  }
  return out.length > 4000 ? out.slice(0, 4000) : out;
}

export function openSweptDialog(ctx) {
  const { root, t, units, W, M, PS } = ctx;
  const refuse = (msg) => { ctx.say?.(msg); ctx.done(null); return null; };
  const picked = ctx.sel.filter((s) => s.t === 'i');
  if (picked.length !== 1 || ctx.sel.length !== 1) return refuse(t('sw.err.one'));
  const iid = picked[0].id;
  if (!ctx.isSolid(iid)) return refuse(t('sw.err.solid', { name: ctx.nameOf(iid) }));

  const home = ctx.context();   // {def, m: group → world, inv: world → group, key}
  let source = null;
  const solidTris = () => {
    if (source) return source;
    const parts = partTris(ctx.model, home.def, iid);
    if (!parts.length) return (source = []);
    if (parts.reduce((n, p) => n + p.length, 0) > W.SWEEP_MAX_TRIS || parts.length === 1) return (source = parts.flat());
    try { return (source = PS.booleanTris(M, parts, [], 'union')); } catch { return (source = []); }   // a group of several solids is swept as their union
  };
  const lo = [Infinity, Infinity, Infinity];
  for (const tri of solidTris()) for (const p of tri) for (let k = 0; k < 3; k++) if (p[k] < lo[k]) lo[k] = p[k];

  const imperial = IMPERIAL.includes(units);
  const fl = (v) => ctx.formatLength(v, units);
  const small = (v) => (imperial ? t('sw.in', { v: Number((v / 0.0254).toPrecision(2)) }) : t('sw.mm', { v: Number((v * 1000).toPrecision(2)) }));
  const input = (name, value, label) => el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', inputMode: 'decimal', dataset: { sw: name }, 'aria-label': label });
  const select = (name, label, opts) => { const s = el('select', { className: 'mc-select', dataset: { sw: name }, 'aria-label': label }, ...opts.map(([v, text]) => el('option', { value: v }, text))); s.value = opts[0][0]; return s; };
  const move = select('move', t('sw.move'), [['slide', t('sw.move.slide')], ['turn', t('sw.move.turn')]]);
  // a field shows a length to the model's display digits; what it was filled from is kept whole until the text is changed
  const exact = new Map();
  const put = (inp, v) => { inp.value = fl(v); exact.set(inp, { text: inp.value, v }); };
  const slide = ['x', 'y', 'z'].map((a) => input('d' + a, fl(0), t('sw.along', { axis: a.toUpperCase() })));
  const axis = select('axis', t('sw.axis'), [['z', t('sw.axis.z')], ['x', t('sw.axis.x')], ['y', t('sw.axis.y')], ['pts', t('sw.axis.pts')]]);
  const through = ['x', 'y', 'z'].map((a, k) => { const inp = input('p' + a, '', t('sw.through.' + a)); put(inp, Number.isFinite(lo[k]) ? lo[k] : 0); return inp; });
  const angle = input('angle', '90', t('sw.angle'));
  const gap = input('gap', imperial ? t('sw.in', { v: 0.004 }) : t('sw.mm', { v: 0.1 }), t('sw.gap'));
  const button = (name, label) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { sw: name } }, label);
  const slidePick = button('pick-slide', t('sw.pick.slide'));
  const axisPick = button('pick-axis', t('sw.pick.axis'));
  const who = el('p', { className: 'mc-note', dataset: { sw: 'who' } }, t('sw.who', { name: ctx.nameOf(iid) }));
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { sw: 'line' } });
  const steps = el('p', { className: 'mc-note', dataset: { sw: 'steps' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { sw: 'err' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { sw: 'apply' } }, t('sw.apply'));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const ptsLine = el('p', { className: 'mc-note', dataset: { sw: 'pts' } });
  const slideBox = el('div', { dataset: { swBox: 'slide' } }, ...slide.map((inp, k) => field(t('sw.along', { axis: 'XYZ'[k] }), inp)), el('div', { className: 'mc-actions' }, slidePick));
  const throughBox = el('div', {}, ...through.map((inp, k) => field(t('sw.through.' + 'xyz'[k]), inp)));
  const pickBox = el('div', {}, ptsLine, el('div', { className: 'mc-actions' }, axisPick));
  const turnBox = el('div', { dataset: { swBox: 'turn' } }, field(t('sw.axis'), axis), throughBox, pickBox, field(t('sw.angle'), angle), field(t('sw.gap'), gap));

  let axisPts = null;   // two picked points, in the group's coordinates
  const length = (inp) => (exact.get(inp)?.text === inp.value ? exact.get(inp).v : ctx.parseLength(inp.value, units));
  /** What the fields say → {kind, …} or {bad: message} */
  const read = () => {
    if (move.value === 'slide') {
      const d = slide.map(length);
      return d.some((v) => v === null) ? { bad: t('sw.err.number') } : { kind: 'slide', d };
    }
    const a = Number(angle.value.replace('°', '').trim().replace(',', '.'));
    const g = ctx.parseLength(gap.value, imperial ? 'in' : 'mm');
    if (!angle.value.trim() || !Number.isFinite(a)) return { bad: t('sw.err.number') };
    if (g === null || !(g >= 1e-6)) return { bad: t('sw.err.gap') };
    if (axis.value === 'pts') {
      if (!axisPts) return { bad: t('sw.err.pick') };
      return { kind: 'turn', at: axisPts[0], dir: axisPts[1].map((v, k) => v - axisPts[0][k]), angle: a, gap: g };
    }
    const at = through.map(length);
    if (at.some((v) => v === null)) return { bad: t('sw.err.number') };
    return { kind: 'turn', at, dir: ['x', 'y', 'z'].map((q) => (q === axis.value ? 1 : 0)), angle: a, gap: g };
  };
  const run = (q) => (q.kind === 'slide' ? W.slideSolid(M, solidTris(), q.d) : W.turnSolid(M, solidTris(), q.at, q.dir, q.angle, { maxGap: q.gap }));

  /** The outline of the solid where it ends up (in world coordinates). */
  let edges = null;
  const showEnd = (q) => {
    edges ??= solidTris().length <= 20000 ? outline(solidTris()) : [];
    let end;
    if (q.kind === 'slide') end = (p) => [p[0] + q.d[0], p[1] + q.d[1], p[2] + q.d[2]];
    else {
      const n = Math.hypot(...q.dir), k = q.dir.map((v) => v / n), a = Math.max(-360, Math.min(360, q.angle)) * RAD, c = Math.cos(a), s = Math.sin(a);
      end = (p) => {
        const v = [p[0] - q.at[0], p[1] - q.at[1], p[2] - q.at[2]], kv = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
        const x = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
        return [0, 1, 2].map((i) => q.at[i] + v[i] * c + x[i] * s + k[i] * kv * (1 - c));
      };
    }
    const lines = edges.map(([a, b]) => [apply(home.m, end(a)), apply(home.m, end(b))]);
    if (q.kind === 'turn') {   // the axis itself, as long as the solid is far from it
      const n = Math.hypot(...q.dir), k = q.dir.map((v) => v / n);
      let lo2 = Infinity, hi2 = -Infinity;
      for (const tri of solidTris()) for (const p of tri) { const h = (p[0] - q.at[0]) * k[0] + (p[1] - q.at[1]) * k[1] + (p[2] - q.at[2]) * k[2]; if (h < lo2) lo2 = h; if (h > hi2) hi2 = h; }
      const pad = (hi2 - lo2) * 0.25;
      lines.push([lo2 - pad, hi2 + pad].map((h) => apply(home.m, q.at.map((v, i) => v + k[i] * h))));
    }
    ctx.preview(lines);
  };

  let timer = 0, closed = false;
  const calc = () => {
    if (closed) return;
    line.textContent = ''; steps.textContent = ''; err.textContent = '';
    ctx.preview(null);
    const q = read();
    if (q.bad) { err.textContent = q.bad; ok.disabled = true; return; }
    let r;
    try { r = run(q); } catch { r = { ok: false, code: 'failed' }; }
    if (!r.ok) { err.textContent = t('sw.err.' + r.code, { name: ctx.nameOf(iid), n: W.SWEEP_MAX_TRIS }); ok.disabled = true; return; }
    line.textContent = t('sw.line', { v: ctx.formatVolume(r.volume, units) });
    if (q.kind === 'turn') steps.textContent = t('sw.steps', { n: r.steps, g: small(r.gap), h: small(r.outside) });
    showEnd(q);
    ok.disabled = false;
  };
  const refresh = () => {
    slideBox.hidden = move.value !== 'slide';
    turnBox.hidden = move.value !== 'turn';
    throughBox.hidden = axis.value === 'pts';
    pickBox.hidden = axis.value !== 'pts';
    ptsLine.textContent = axisPts ? t('sw.pts', { a: axisPts[0].map(fl).join(', '), b: axisPts[1].map(fl).join(', ') }) : t('sw.pts.none');
    clearTimeout(timer);
    ok.disabled = true; line.textContent = t('sw.working'); steps.textContent = ''; err.textContent = '';
    timer = setTimeout(calc, 250);
  };

  let picking = false;
  const stopPick = () => { if (picking) ctx.tools.set('select'); };
  const pick = (done) => {
    stopPick();
    picking = true;
    ctx.say?.(t('sw.pick.first'));
    ctx.tools.set('sweptpts', { hint: (n) => t(n ? 'sw.pick.second' : 'sw.pick.first'), done: (pts) => {
      picking = false;
      if (!pts || closed) return;
      done(pts.map((p) => apply(home.inv, p)));
      refresh();
    } });
    ctx.focus();
  };
  slidePick.addEventListener('click', () => pick(([a, b]) => slide.forEach((inp, k) => put(inp, b[k] - a[k]))));
  axisPick.addEventListener('click', () => pick((pts) => { axisPts = pts; }));
  for (const s of [move, axis]) s.addEventListener('change', refresh);
  for (const i of [...slide, ...through, angle, gap]) i.addEventListener('input', refresh);

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-sw-h' }, t('sw.h'))),
    el('div', { className: 'mc-dialog-text mc-props' }, who, field(t('sw.move'), move), slideBox, turnBox, line, steps, err, el('p', { className: 'mc-note' }, t('sw.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog mc-sweep', 'aria-labelledby': 'mc-sw-h', dataset: { dialog: 'swept' } }, form);
  let made = null;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(timer);
    // the model may have changed beside the open window: read it again
    if (ctx.context().key !== home.key || !home.def.insts.has(iid) || !ctx.isSolid(iid)) { err.textContent = t('sw.err.gone'); ok.disabled = true; return; }
    source = null; edges = null;
    const q = read();
    let r = null;
    try { r = q.bad ? null : run(q); } catch { r = null; }
    if (!r?.ok) { calc(); return; }
    made = { iid, tris: r.tris };
    dlg.close();
  });
  const esc = (e) => { if (e.key !== 'Escape' || closed) return; e.preventDefault(); e.stopPropagation(); if (picking) stopPick(); else dlg.close(); };
  document.addEventListener('keydown', esc, true);
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    closed = true;
    clearTimeout(timer);
    stopPick();
    document.removeEventListener('keydown', esc, true);
    ctx.preview(null);
    dlg.remove();
    ctx.done(made ? ctx.make(made) : null);
  });
  root.append(dlg);
  dlg.show();
  move.focus();
  refresh();
  return dlg;
}
