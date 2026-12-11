/* SPDX-License-Identifier: Apache-2.0 */
/**
 * face-angle-tool.js — the Set face angle tool of the push/pull modeler (0.14 MW.505; the geometry is face-angle.js).
 *
 * Click a flat face: its lowest edge is offered as the hinge (drawn bold). Point at another edge of the face to change
 * the hinge, click to begin turning, move the pointer to turn the face about the hinge (whole degrees; the faces next to
 * it grow or shrink and stay joined), click to set it. Or type in the value box at any point after the face is picked:
 *   45  45°  a angle from level      6 in 12  6:12  25%  a pitch (rise : run, rise per 100)
 *   +10  -10  a change from now (+ turns toward the side the face faces)
 * One undo step. A turn that cannot keep the solid whole is refused and says why; nothing changes.
 */
import { Tool, registerTool } from './tools.js';
import { pick } from './infer.js';
import { apply, sub, dot, cross, norm, mul, add } from './vec.js';
import { faceNormal, edgeBetween } from './model.js';
import { faceAnglePlan, setFaceAngle, hingeOffer, parseAngle, angleFromLevel } from './face-angle.js';
import { t } from './i18n.js';

const DEG = Math.PI / 180;
const Z = [0, 0, 1];
const show = (a) => String(Math.round(a * 100) / 100) + '°';

class FaceAngleTool extends Tool {
  constructor(T, name) {
    super(T, name);
    this.reset();
    const sel = this.h.sel || [];
    if (sel.length === 1 && sel[0].t === 'f' && this.T.ctx().def.faces.has(sel[0].id)) this.begin(sel[0].id);
  }
  reset() { this.fid = null; this.hinge = null; this.cand = null; this.stage = 0; this.busy = false; this.refusal = null; this.spec = null; this.h.overlay?.(null); }
  get hint() { return this.stage === 0 ? t('m3d.tool.fa_pick') : this.stage === 1 ? t('m3d.tool.fa_hinge') : t('m3d.tool.fa_turn'); }
  get vcbLabel() { return t('m3d.vcb.angle'); }
  def() { return this.T.ctx().def; }
  begin(fid) {
    const d = this.def(), f = d.faces.get(fid);
    if (!f) return;
    this.fid = fid; this.hinge = hingeOffer(d, fid); this.stage = 1; this.busy = true;
    this.h.setSel?.([{ t: 'f', id: fid }]);
    this.h.vcb(t('m3d.vcb.angle'), show(angleFromLevel(d, fid)));
    this.draw(null); this.h.tip(this.hint);
  }
  /** Overlay: the face and the hinge (bold) or the candidate edge. */
  draw(tip) {
    const sc = this.h.scene(), fc = this.fid !== null ? sc.face(this.h.path, this.fid) : null;
    const c = this.T.ctx();
    const eid = this.cand !== null && this.stage === 1 ? this.cand : this.hinge;
    const lines = [];
    const e = eid !== null ? c.def.edges.get(eid) : null;
    if (e) lines.push({ a: apply(c.m, c.def.verts.get(e.a)), b: apply(c.m, c.def.verts.get(e.b)), kind: 'axis' });
    this.h.overlay({ ...(fc ? { faces: fc.tris } : {}), lines, tip: tip || undefined });
  }
  nearestEdge(ev) {
    const c = this.T.ctx(), f = c.def.faces.get(this.fid), cam = this.h.cam;
    if (!f) return null;
    const L = f.loops[0], P = { x: ev.x, y: ev.y };
    let best = null, bd = 12;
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
    if (this.stage === 0) {
      const s = pick(this.h.scene(), this.h.cam, ev.x, ev.y, { path: this.h.path });
      const f = s && s.t === 'f' ? this.h.scene().face(this.h.path, s.id) : null;
      this.h.overlay(f ? { faces: f.tris, tip: t('m3d.tool.fa_this_face') } : null);
      return;
    }
    if (this.stage === 1) { this.cand = this.nearestEdge(ev); this.draw(null); return; }
    this.drag(ev);
  }
  /**
   * The turn the pointer asks for: the far edge of the face follows the pointer. Of every whole degree of turn, the one that puts
   * the face's far end (its reach from the hinge, along u) nearest the pointer on screen. About a level hinge the result is nudged
   * to a whole degree from level; about any other, the turn is whole degrees.
   */
  drag(ev) {
    const c = this.T.ctx(), d = c.def, e = d.edges.get(this.hinge), F = d.faces.get(this.fid);
    if (!e || !F) return;
    const A = d.verts.get(e.a), B = d.verts.get(e.b), n = this.n0, u = this.u0, hh = this.h0;
    const M = mul(add(A, B), 0.5);
    let reach = 0;
    for (const v of F.loops[0]) reach = Math.max(reach, dot(sub(d.verts.get(v), A), u));
    reach = Math.max(reach, 1e-6);
    const cam = this.h.cam;
    let best = 0, bd = Infinity;
    for (let k = -180; k < 180; k++) {
      const f = k * DEG, tip = add(M, add(mul(u, reach * Math.cos(f)), mul(n, reach * Math.sin(f))));
      const q = cam.project(apply(c.m, tip));
      const dd = Math.hypot(q[0] - ev.x, q[1] - ev.y);
      if (dd < bd) { bd = dd; best = f; }
    }
    let turn = best;
    if (Math.abs(dot(hh, Z)) <= Math.sin(1e-4)) {
      const slope = (f) => Math.acos(Math.min(1, Math.abs((n[2] * Math.cos(f) - u[2] * Math.sin(f))))) / DEG;
      const s0 = slope(turn), dir = Math.sign(slope(turn + 0.1 * DEG) - s0) || 1;
      turn += ((Math.round(s0) - s0) / dir) * DEG;
    } else turn = Math.round(turn / DEG) * DEG;
    this.preview({ turn });
  }
  preview(spec) {
    this.spec = spec; this.refusal = null;
    let plan = null;
    const hinge = this.hinge, fid = this.fid, P = this.h.path;
    this.h.model.preview((m) => {
      try { plan = setFaceAngle(m.context(P).def, fid, hinge, spec); } catch (err) { this.refusal = err.message; throw err; }
    }, this.scope());
    this.h.changed();
    const d = this.def();
    const a = this.refusal ? angleFromLevel(d, fid) : plan ? plan.angle : angleFromLevel(d, fid);
    this.h.vcb(t('m3d.vcb.angle'), show(a));
    this.draw(this.refusal || t('m3d.tool.fa_at', { a: show(a) }));
    this.h.tip(this.refusal || this.hint);
  }
  up(ev) {
    if (this.stage === 0) {
      const s = pick(this.h.scene(), this.h.cam, ev.x, ev.y, { path: this.h.path });
      if (!s || s.t !== 'f') { this.h.print(t('m3d.tool.fa_need')); return; }
      this.begin(s.id);
      return;
    }
    if (this.stage === 1) {
      const e = this.nearestEdge(ev);
      if (e === null) {   // a click on another face picks that face instead
        const s = pick(this.h.scene(), this.h.cam, ev.x, ev.y, { path: this.h.path });
        if (s && s.t === 'f' && s.id !== this.fid) { this.begin(s.id); return; }
      }
      if (e !== null) this.hinge = e;
      this.startTurn();
      return;
    }
    this.finish();
  }
  down() {}
  startTurn() {
    const d = this.def(), F = d.faces.get(this.fid), e = d.edges.get(this.hinge);
    if (!F || !e) { this.reset(); return; }
    // the hinge in the face's loop order: the face lies to its left
    const L = F.loops[0];
    let a = e.a, b = e.b;
    for (let i = 0; i < L.length; i++) if (L[i] === e.b && L[(i + 1) % L.length] === e.a) { a = e.b; b = e.a; }
    this.n0 = faceNormal(d, F);
    this.h0 = norm(sub(d.verts.get(b), d.verts.get(a)));
    this.u0 = norm(cross(this.n0, this.h0));
    this.stage = 2; this.cand = null;
    this.h.model.begin();
    this.draw(null); this.h.tip(this.hint);
    if (this.lastEv) this.drag(this.lastEv);
  }
  finish() {
    if (this.refusal || !this.spec) { this.h.model.abort(); this.h.print(this.refusal || t('m3d.tool.fa_same')); this.h.changed(); this.back(); return; }
    this.h.model.commit(t('m3d.undo.faceangle'));
    const a = angleFromLevel(this.def(), this.fid);
    this.back();
    this.h.print(t('m3d.tool.fa_done', { a: show(a) }));
    this.h.tip(t('m3d.tool.fa_done', { a: show(a) }));
  }
  back() {
    const fid = this.fid;
    this.reset();
    if (fid !== null && this.def().faces.has(fid)) this.h.setSel?.([{ t: 'f', id: fid }]);
    this.h.overlay(null); this.h.changed(); this.h.tip(this.hint);
  }
  /** Text of an angle or pitch, typed after the face is picked: set at once, one undo step. */
  rawValue(text) {
    const spec = parseAngle(text);
    if (!spec) return false;
    if (this.fid === null) { this.h.print(t('m3d.tool.fa_need')); return true; }
    if (this.stage === 2) { this.h.model.abort(); this.stage = 1; }
    const fid = this.fid, hinge = this.hinge, P = this.h.path;
    let r;
    try { r = this.h.model.change(t('m3d.undo.faceangle'), (m) => setFaceAngle(m.context(P).def, fid, hinge, spec), this.scope()); } catch (err) { this.h.print(err.message); this.draw(err.message); this.h.changed(); this.h.tip(err.message); return true; }
    void r;
    this.back();
    // a typed value clears the message line when it is taken, so the result also goes to the tip, which stays
    this.h.tip(t('m3d.tool.fa_done', { a: show(angleFromLevel(this.def(), fid)) }));
    return true;
  }
  value() { this.h.print(t('m3d.tool.fa_value')); return true; }
  cancel() { if (this.stage === 2) { this.h.model.abort(); this.h.changed(); } this.reset(); }
}

registerTool('faceangle', FaceAngleTool);
export { FaceAngleTool };
