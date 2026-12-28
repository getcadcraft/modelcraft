/* SPDX-License-Identifier: Apache-2.0 */
/**
 * round-corner-tool.js — the Round corner tool (MW.1533; the geometry is round-corner.js).
 *
 * Click the edges of one solid (a closed group or component, open or not): each click adds an edge, a second click takes it
 * off; a faceted rim is taken whole unless "Whole run" is off or Alt is held. The row by the status line has Round or
 * Chamfer, Size, Segments and Apply. The size is also typed in the value box, or set by dragging from a picked edge. The
 * result shows while you choose; Enter applies it as one undo step, Esc leaves the solid as it was.
 */
import { Tool, registerTool } from './tools.js';
import { apply, sub, mul, add, len, rayToSegment } from './vec.js';
import { solidInfo } from './model.js';
import { roundCorner, applyRound, edgeRun } from './round-corner.js';
import { parseValue, formatLength } from './units.js';
import { t } from './i18n.js';

// kept from one use of the tool to the next
const opts = { chamfer: false, size: 0, segments: 8, run: true };
const DEFAULT = { m: 0.1, cm: 0.01, mm: 0.01, km: 0.1, um: 0.00001, mil: 0.000254, in: 0.00635, ft: 0.0762, 'ft-in': 0.0254, yd: 0.0914, mi: 0.3048 };
let row = null, owner = null;

class RoundCornerTool extends Tool {
  constructor(T, name) {
    super(T, name);
    owner = this;
    if (!(opts.size > 0)) opts.size = DEFAULT[this.h.units] || 0.01;
    this.reset();
    this.showRow();
    this.takeSelection();
  }
  reset() { this.target = null; this.busy = false; this.msg = null; this.press = null; this.h.overlay?.(null); this.syncRow(); }
  get hint() { return this.target ? t('m3d.tool.rc_more') : t('m3d.tool.rc_pick'); }
  get vcbLabel() { return t('m3d.vcb.size'); }
  canType() { return true; }

  // ---- what is picked ----
  /** The solid at `path` as a thing to work on, or the words for why not. */
  solidAt(path) {
    const m = this.h.model, c = path.length ? m.context(path) : null;
    if (!c) return { why: t('m3d.tool.rc_not_solid') };
    let d = m.root;
    for (const iid of path) { const f = m.lockOf?.(d, iid); if (f) return { why: t('m3d.folder.locked', { folder: f.name }) }; d = m.def(d.insts.get(iid).def); }
    if (c.def.mesh || c.def.mods?.length || c.def.soft) return { why: t('m3d.tool.rc_mesh') };
    if (!solidInfo(c.def).closed) return { why: t('m3d.tool.rc_not_solid') };
    return { c };
  }
  newTarget(path) {
    const s = this.solidAt(path);
    if (s.why) return s;
    const def = s.c.def, lines = new Map();
    // the edges as they stand before any preview: picking a further one works on these
    for (const [id, e] of def.edges) if (!e.soft && !e.hidden) lines.set(id, { a: apply(s.c.m, def.verts.get(e.a)), b: apply(s.c.m, def.verts.get(e.b)) });
    return { target: { path: path.slice(), defId: def.id, eids: new Set(), lines } };
  }
  takeSelection() {
    const sel = (this.h.sel || []).filter((s) => s.t === 'e');
    if (!sel.length) return;
    const n = this.newTarget(this.h.path);
    if (n.why) { this.say(n.why); return; }
    for (const s of sel) if (n.target.lines.has(s.id)) n.target.eids.add(s.id);
    if (!n.target.eids.size) return;
    this.target = n.target;
    this.h.setSel([]);
    this.update();
  }
  /** The edge under the pointer: one of the picked solid's (as they were), else any drawn edge of the open context. */
  edgeAt(ev) {
    const cam = this.h.cam, sc = this.h.scene(), ray = cam.ray(ev.x, ev.y), vp = cam.viewProj(), R = this.T.touch ? 18 : 9;
    const inCtx = (o) => this.h.path.every((v, i) => o.path[i] === v);
    const occ = sc.hit ? sc.hit(ray, inCtx) : null;
    let best = null;
    const see = (a, b, hit, slack) => {
      const r = rayToSegment(ray.o, ray.d, a, b);
      if (r.t < 0 || (sc.keep && !sc.keep(r.onSeg))) return;
      const s = cam.project(r.onSeg, vp);
      if (!s) return;
      const d = Math.hypot(s[0] - ev.x, s[1] - ev.y);
      if (d > R || (best && d >= best.d)) return;
      if (occ && r.t > occ.t + Math.max(1e-4, occ.t * 1e-3) + slack / (len(ray.d) || 1)) return;
      best = { d, ...hit };
    };
    const G = this.target;
    if (G) for (const [id, l] of G.lines) see(l.a, l.b, { path: G.path, id }, 2 * opts.size);
    const same = (p) => G && p.length === G.path.length && p.every((v, i) => v === G.path[i]);
    for (const e of sc.near ? sc.near(cam, ray, R + 1) : sc.edges) if (!e.soft && inCtx(e) && !same(e.path)) see(e.a, e.b, { path: e.path, id: e.id }, 0);
    return best;
  }
  pickEdge(hit, alt) {
    let G = this.target;
    const same = G && hit.path.length === G.path.length && hit.path.every((v, i) => v === G.path[i]);
    let fresh = false;
    if (!same) {
      if (G?.eids.size) { this.say(t('m3d.tool.rc_one_solid')); return; }
      const n = this.newTarget(hit.path);
      if (n.why) { this.say(n.why); return; }
      this.abortPreview();
      G = n.target; fresh = true;
    }
    this.abortPreview();
    const def = this.h.model.context(G.path).def;
    const whole = opts.run !== !!alt;
    const ids = whole ? edgeRun(def, hit.id) : [hit.id];
    const off = !fresh && G.eids.has(hit.id);
    for (const id of ids) { if (off) G.eids.delete(id); else G.eids.add(id); }
    this.target = G.eids.size ? G : null;
    this.update();
  }

  // ---- preview ----
  abortPreview() { if (this.h.model.previewing) { this.h.model.abort(); this.h.changed(); } }
  options() { return { size: opts.size, chamfer: opts.chamfer, segments: opts.segments }; }
  /** Show what the picked edges and the numbers give. */
  update() {
    this.abortPreview();
    this.msg = null;
    const G = this.target;
    if (!G) { this.busy = false; this.draw(); this.syncRow(); this.h.tip(this.hint); return; }
    this.busy = true;
    const c = this.h.model.context(G.path);
    if (!c) { this.reset(); return; }
    const res = roundCorner(c.def, G.eids, { ...this.options(), m: c.m });
    if (!res.ok) this.msg = res.code === 'size' ? t('m3d.tool.rc_size', { max: formatLength(res.max, this.h.units) })
      : t({ 'not-solid': 'm3d.tool.rc_not_solid', flat: 'm3d.tool.rc_flat', 'no-edges': 'm3d.tool.rc_pick' }[res.code] || 'm3d.tool.rc_failed');
    else {
      this.h.model.begin();
      this.h.model.preview((m) => { applyRound(m.context(G.path).def, res); }, [G.defId]);
      this.h.changed();
    }
    this.h.vcb(this.vcbLabel, formatLength(opts.size, this.h.units));
    this.draw();
    this.syncRow();
    this.say(this.msg);
  }
  say(msg) {
    if (msg) { this.h.print(msg); this.h.tip(msg); } else this.h.tip(this.hint);
  }
  /** The picked edges, bold, and the one under the pointer. */
  draw(hover) {
    const G = this.target, lines = [];
    if (G) for (const id of G.eids) { const l = G.lines.get(id); if (l) lines.push({ a: l.a, b: l.b, kind: 'axis' }); }
    if (hover) lines.push({ a: hover[0], b: hover[1], kind: 'endpoint' });
    this.h.overlay(lines.length ? { lines, tip: this.msg || undefined } : null);
  }

  // ---- pointer ----
  down(ev) {
    const hit = this.edgeAt(ev);
    this.press = hit ? { hit, x: ev.x, y: ev.y } : null;
  }
  move(ev) {
    const P = this.press;
    if (P && ev.dragging) {
      // dragging from a picked edge: the size is how far the pointer is from it
      const G = this.target;
      if (!G || !G.eids.has(P.hit.id)) return;
      const l = G.lines.get(P.hit.id), ray = this.h.cam.ray(ev.x, ev.y), r = rayToSegment(ray.o, ray.d, l.a, l.b);
      const d = len(sub(add(ray.o, mul(ray.d, r.t)), r.onSeg));
      const step = Math.pow(10, Math.floor(Math.log10(Math.max(d, 1e-6))) - 1);
      const size = Math.round(d / step) * step;
      if (size > 0 && size !== opts.size) { opts.size = size; this.update(); }
      return;
    }
    const hit = this.edgeAt(ev);
    if (!hit) { this.draw(); return; }
    const G = this.target;
    const l = G && G.lines.get(hit.id) && hit.path.join() === G.path.join() ? G.lines.get(hit.id) : (() => {
      const c = this.h.model.context(hit.path), e = c?.def.edges.get(hit.id);
      return e ? { a: apply(c.m, c.def.verts.get(e.a)), b: apply(c.m, c.def.verts.get(e.b)) } : null;
    })();
    this.draw(l ? [l.a, l.b] : null);
  }
  up(ev) {
    const P = this.press;
    this.press = null;
    if (ev.dragged) return;
    const hit = P?.hit || this.edgeAt(ev);
    if (!hit) { this.say(t('m3d.tool.rc_pick')); return; }
    this.pickEdge(hit, ev.alt);
  }

  // ---- apply ----
  finish() {
    const G = this.target;
    if (!G) return false;
    if (this.msg || !this.h.model.previewing) { this.say(this.msg || t('m3d.tool.rc_failed')); return true; }
    const n = G.eids.size, m = this.h.model;
    m.commit(t(opts.chamfer ? 'm3d.undo.chamfercorner' : 'm3d.undo.roundcorner'));
    const def = m.context(G.path)?.def;
    let uses = 0;
    for (const d of m.defs.values()) for (const i of d.insts.values()) if (i.def === def?.id) uses++;
    let msg = t(opts.chamfer ? 'm3d.tool.rc_done_chamfer' : 'm3d.tool.rc_done_round', { n, size: formatLength(opts.size, this.h.units) });
    if (uses > 1) msg += ' ' + t('m3d.tool.rc_copies', { n: uses });
    this.reset();
    this.h.changed();
    this.h.print(msg); this.h.tip(msg);
    return true;
  }
  value(v) {
    if (v.kind !== 'len' || !(v.v > 0)) { this.h.print(t('m3d.tool.type_a_length')); return false; }
    opts.size = v.v;
    this.update();
    return true;
  }
  cancel() { this.abortPreview(); this.target = null; this.busy = false; this.msg = null; this.press = null; this.syncRow(); }

  // ---- the tool row ----
  showRow() {
    const tip = document.querySelector('[data-tip]');
    if (!tip) return;
    if (!row || !row.isConnected) row = makeRow(tip);
    row.hidden = false;
    this.syncRow();
  }
  syncRow() {
    if (!row || owner !== this) return;
    const q = (s) => row.querySelector(s);
    q('[data-rc-kind]').value = opts.chamfer ? 'chamfer' : 'round';
    if (document.activeElement !== q('[data-rc-size]')) q('[data-rc-size]').value = formatLength(opts.size, this.h.units);
    if (document.activeElement !== q('[data-rc-segments]')) q('[data-rc-segments]').value = String(opts.segments);
    q('[data-rc-segments-wrap]').hidden = opts.chamfer;
    q('[data-rc-run]').checked = opts.run;
    q('[data-rc-apply]').disabled = !this.target || !!this.msg;
  }
}

function makeRow(tip) {
  const make = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const data = (n, k) => { n.setAttribute('data-' + k, ''); return n; };
  const kind = data(make('select', { className: 'mc-select', title: t('m3d.rc.kind') }, make('option', { value: 'round', textContent: t('m3d.rc.round') }), make('option', { value: 'chamfer', textContent: t('m3d.rc.chamfer') })), 'rc-kind');
  kind.setAttribute('aria-label', t('m3d.rc.kind'));
  const size = data(make('input', { type: 'text', size: 8, inputMode: 'decimal' }), 'rc-size');
  const segments = data(make('input', { type: 'number', min: '2', max: '24', step: '1' }), 'rc-segments');
  segments.style.width = '3.6em';
  const run = data(make('input', { type: 'checkbox' }), 'rc-run');
  const go = data(make('button', { type: 'button', className: 'mc-btn', textContent: t('m3d.rc.apply') }), 'rc-apply');
  const box = data(make('span', { className: 'mc-rot-axis mc-round-row' },
    kind,
    make('label', {}, t('m3d.rc.size') + ' ', size),
    data(make('label', {}, t('m3d.rc.segments') + ' ', segments), 'rc-segments-wrap'),
    make('label', { title: t('m3d.rc.run_title') }, run, ' ' + t('m3d.rc.run')),
    go), 'rc-row');
  box.style.cssText = 'display:inline-flex;gap:.6em;align-items:center;flex:0 0 auto;flex-wrap:wrap;white-space:nowrap';
  kind.style.width = 'auto';
  size.style.width = '6.5em';
  const setSize = () => {
    const tool = owner, v = parseValue(size.value, tool.h.units);
    if (!v || v.kind !== 'len' || !(v.v > 0)) { tool.h.print(t('m3d.tool.type_a_length')); return false; }
    opts.size = v.v; tool.update();
    return true;
  };
  kind.addEventListener('change', () => { opts.chamfer = kind.value === 'chamfer'; owner.update(); });
  size.addEventListener('change', setSize);
  segments.addEventListener('change', () => { opts.segments = Math.max(2, Math.min(24, Math.round(+segments.value) || 8)); segments.value = String(opts.segments); owner.update(); });
  run.addEventListener('change', () => { opts.run = run.checked; });
  go.addEventListener('click', () => { owner.finish(); document.querySelector('[data-over]')?.focus({ preventScroll: true }); });
  for (const n of [size, segments]) n.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); if (n === size && !setSize()) return; if (n === segments) n.dispatchEvent(new Event('change')); owner.finish(); }
    else if (e.key === 'Escape') { e.preventDefault(); owner.cancel(); owner.reset(); }
  });
  tip.after(box);
  window.addEventListener('cc-mc-tool', (e) => { if (e.detail !== 'roundcorner') box.hidden = true; });
  return box;
}

registerTool('roundcorner', RoundCornerTool);
export { RoundCornerTool };
