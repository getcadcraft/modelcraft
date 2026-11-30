/* SPDX-License-Identifier: Apache-2.0 */
/**
 * loopcut-tool.js — the Loop cut tool of the push/pull modeler (0.12 DC.118; the engine is loopcut.js).
 *
 * Point at an edge: a line shows where the cut would run through the ring of four-sided faces around it. The
 * pointer slides the cut along the edge (it snaps to the middle); the mouse wheel changes how many cuts (equal parts);
 * a click makes the cut, as one undo step, and leaves the new edges selected so Push/pull can take the bands next. The
 * value box places it exactly, at once, on the edge under the pointer (or the one selected):
 *   40%  a cut at that share of the edge        12mm  a cut that far from the nearer end of the edge
 *   3s   3 cuts, equal parts (stays for the next cuts)      /4  4 equal parts (3 cuts)
 * Ratios and distances are measured from the end of the edge nearer the pointer, and every edge of the ring gets the same ratio.
 */
import { Tool, registerTool } from './tools.js';
import { apply, dist } from './vec.js';
import { edgeBetween } from './model.js';
import { loopPlan, loopCut, ratioAtRay, LOOP_MAX } from './loopcut.js';
import { t } from './i18n.js';

class LoopCutTool extends Tool {
  constructor(T, name) {
    super(T, name);
    this.target = null; this.t = 0.5; this.fromSel = false; this.plan = null;
    T.loopCuts = T.loopCuts || 1;
    const sel = this.h.sel || [];
    if (sel.length === 1 && sel[0].t === 'e' && this.T.ctx().def.edges.has(sel[0].id)) { this.target = sel[0].id; this.fromSel = true; this.show(); }
  }
  get cuts() { return this.T.loopCuts; }
  get hint() { return this.target ? t('m3d.tool.loop_move', { n: this.cuts }) : t('m3d.tool.loop_pick'); }
  get vcbLabel() { return t('m3d.vcb.cuts'); }
  /** The mouse wheel while an edge is under the pointer: more or fewer cuts (pointer-ui's operation hook). */
  get op() {
    return this.target ? { wheel: (d) => { this.T.loopCuts = Math.max(1, Math.min(LOOP_MAX, this.cuts + d)); this.show(); return true; } } : null;
  }
  /** The picked edge's two ends in world coordinates, and its length. */
  ends() {
    const c = this.T.ctx(), e = c.def.edges.get(this.target);
    if (!e) return null;
    const A = apply(c.m, c.def.verts.get(e.a)), B = apply(c.m, c.def.verts.get(e.b));
    return { A, B, L: dist(A, B) };
  }
  /**
   * The edge of face `fid` nearest the pointer on screen. A pulled cylinder's side seams are soft (smooth): they cannot be
   * pointed at, so pointing at the face stands for them: near a side seam, the ring runs round the cylinder.
   */
  nearestEdge(fid, ev) {
    const c = this.T.ctx(), f = c.def.faces.get(fid), cam = this.h.cam;
    if (!f) return null;
    const L = f.loops[0], P = { x: ev.x, y: ev.y };
    let best = null, bd = Infinity;
    for (let i = 0; i < L.length; i++) {
      const eid = edgeBetween(c.def, L[i], L[(i + 1) % L.length]);
      if (eid === null) continue;
      const A = cam.project(apply(c.m, c.def.verts.get(L[i]))), B = cam.project(apply(c.m, c.def.verts.get(L[(i + 1) % L.length])));
      const ux = B[0] - A[0], uy = B[1] - A[1], l2 = ux * ux + uy * uy;
      const k = l2 ? Math.max(0, Math.min(1, ((P.x - A[0]) * ux + (P.y - A[1]) * uy) / l2)) : 0;
      const d = Math.hypot(P.x - (A[0] + ux * k), P.y - (A[1] + uy * k));
      if (d < bd) { bd = d; best = eid; }
    }
    return best;
  }
  move(ev) {
    this.lastEv = ev;
    const s = this.T.pickAt(ev), id = s && s.t === 'e' ? s.id : s && s.t === 'f' ? this.nearestEdge(s.id, ev) : null;
    if (id !== null) { this.target = id; this.fromSel = false; } else if (!this.fromSel) this.target = null;
    if (this.target !== null) {
      const E = this.ends();
      if (E) {
        const x = ratioAtRay(E.A, E.B, this.h.cam.ray(ev.x, ev.y));
        this.t = Math.abs(x - 0.5) < 0.04 ? 0.5 : Math.max(0.02, Math.min(0.98, x));
      }
    }
    this.show();
  }
  show() {
    this.plan = null;
    if (this.target === null) { this.h.overlay(null); this.h.tip(this.hint); return; }
    const c = this.T.ctx();
    let tip;
    try {
      this.plan = loopPlan(c.def, this.target, { cuts: this.cuts, t: this.t });
    } catch (err) { tip = err.message; }
    const hover = { t: 'e', id: this.target };
    if (!this.plan) { this.h.overlay({ hover, tip }); this.h.tip(tip); return; }
    const lines = this.plan.lines.map((l) => ({ a: apply(c.m, l.a), b: apply(c.m, l.b), kind: 'axis' }));
    const E = this.ends(), near = this.t <= 0.5 ? this.t : 1 - this.t;
    const info = this.cuts === 1 ? t('m3d.tool.loop_at', { n: this.plan.ring.faces.length, len: this.fmt(near * (E ? E.L : 0)), pct: Math.round(near * 1000) / 10 })
      : t('m3d.tool.loop_parts', { c: this.cuts, n: this.plan.ring.faces.length });
    this.h.overlay({ hover, lines, tip: info });
    this.h.vcb(t('m3d.vcb.cuts'), String(this.cuts));
    this.h.tip(this.hint);
  }
  down(ev) { this.busy = true; if (this.target === null || ev.touch) this.move(ev); }
  up(ev) {
    if (!this.busy) return;
    this.busy = false;
    if (this.target === null) return;
    this.apply({ cuts: this.cuts, t: this.t });
  }
  /** A cut, as one undo step; then the new edges are the selection and the tool is ready for the next. */
  apply({ cuts, t: tt }) {
    const target = this.target;
    let r;
    try { r = this.h.model.change(t('m3d.undo.loopcut'), (m) => loopCut(m.context(this.h.path).def, target, { cuts, t: tt }), this.scope()); } catch (err) { this.h.print(err.message); return false; }
    this.h.print(t('m3d.tool.loop_done', { c: cuts, n: r.faces.length }));
    this.target = null; this.fromSel = false; this.plan = null;
    this.h.setSel(r.edges.map((id) => ({ t: 'e', id })));
    this.h.overlay(null);
    this.h.changed();
    this.h.tip(this.hint);
    return true;
  }
  /** Where along the picked edge a typed distance or share lands (0…1 from its first end), measured from the nearer end. */
  place(fromNear) {
    return this.t <= 0.5 ? fromNear : 1 - fromNear;
  }
  /** Text the value box cannot read as a length: a share, 40%. */
  rawValue(text) {
    const m = String(text).match(/^\s*(\d+(?:[.,]\d+)?)\s*%\s*$/);
    if (!m) return false;
    if (this.target === null) { this.h.print(t('m3d.tool.loop_need')); return true; }
    const r = parseFloat(m[1].replace(',', '.')) / 100;
    if (!(r > 0 && r < 1)) { this.h.print(t('m3d.model.loop_place')); return true; }
    this.apply({ cuts: 1, t: this.place(r) });
    return true;
  }
  value(v) {
    if (v.kind === 'sides' || v.kind === 'divide') {
      const n = v.kind === 'sides' ? v.n : v.n - 1;
      if (!Number.isInteger(n) || n < 1 || n > LOOP_MAX) { this.h.print(t('m3d.model.loop_count', { max: LOOP_MAX })); return true; }
      this.T.loopCuts = n;
      if (this.target === null) { this.h.print(t('m3d.tool.loop_count_set', { n })); return true; }
      this.apply({ cuts: n, t: 0.5 });
      return true;
    }
    if (v.kind === 'len') {
      if (this.target === null) { this.h.print(t('m3d.tool.loop_need')); return true; }
      const E = this.ends();
      if (!E || !(v.v > 0 && v.v < E.L)) { this.h.print(t('m3d.model.loop_place')); return true; }
      this.apply({ cuts: 1, t: this.place(v.v / E.L) });
      return true;
    }
    this.h.print(t('m3d.tool.loop_value'));
    return true;
  }
  cancel() { this.busy = false; this.h.overlay?.(null); }
}

registerTool('loopcut', LoopCutTool);
export { LoopCutTool };
