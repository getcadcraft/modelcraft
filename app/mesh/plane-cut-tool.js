/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/plane-cut-tool.js — Plane cut (MW.1703): setting the plane, the see-through sheet with its arrow, the pale part to be
 * removed, and OK. `PlaneCut` is what both the Mesh workspace's edit tool (as its running operation) and the `planecut` tool
 * (several objects selected, nothing being edited) run. The page draws it through host.overlay; DOM-free.
 *
 * The plane is kept in world space: {p, n}, side A (the arrow) where n points.
 * Ways to set it: 'screen' (two clicks, the plane along the view), 'face' (a click on a flat face of any object),
 * 'points' (three clicks), and typed (setAxis, setMiddle). Then it can be dragged along its normal, moved by a typed
 * distance and turned by typed angles; a click on the mesh picks the side to keep.
 */
import { Tool, registerTool } from '../tools.js';
import { apply, add, sub, mul, dot, cross, norm, len, rayPlane, ident } from '../vec.js';
import { formatLength } from '../units.js';
import { t } from '../i18n.js';
import './plane-cut-words.js';
import { planeSection } from './plane-cut.js';
import { cutObjects, localPlane, planeTargets } from '../mesh-plane-cut-mc.js';

export const WAYS = ['screen', 'face', 'points'];
const PREVIEW_LIMIT = 60000;   // faces: a bigger mesh shows its removed part when the plane is let go, not while it moves

/** The nearest thing shown under the ray: {p, face: [world points], t, path} | null. */
export function rayShown(model, o, d) {
  let best = null;
  const hitTri = (a, b, c) => {
    const e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
    if (Math.abs(det) < 1e-18) return null;
    const s = sub(o, a), u = dot(s, h) / det;
    if (u < -1e-9 || u > 1 + 1e-9) return null;
    const q = cross(s, e1), v = dot(d, q) / det;
    if (v < -1e-9 || u + v > 1 + 1e-9) return null;
    const x = dot(e2, q) / det;
    return x > 0 ? x : null;
  };
  model.walkShown((def, m, path) => {
    if (def.mesh) {
      const me = def.shown, P = me.P, T = me.triangulate(), W = new Array(me.nv);
      const at = (c) => { const v = me.hV[c]; return W[v] || (W[v] = apply(m, [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]])); };
      for (let i = 0; i < T.n; i++) {
        const x = hitTri(at(T.tri[i * 3]), at(T.tri[i * 3 + 1]), at(T.tri[i * 3 + 2]));
        if (x !== null && (!best || x < best.t)) { const f = T.face[i]; best = { t: x, path, mesh: me, f, face: me.faceCorners(f, []).map(at) }; }
      }
      return;
    }
    for (const f of def.faces?.values() || []) {
      if (f.hidden) continue;
      const loops = f.loops.map((l) => l.map((v) => apply(m, def.verts.get(v))));
      const n = norm(newell(loops[0])), den = dot(n, d);
      if (Math.abs(den) < 1e-12) continue;
      const x = dot(n, sub(loops[0][0], o)) / den;
      if (!(x > 0) || (best && x >= best.t)) continue;
      const p = add(o, mul(d, x));
      // inside the outline and not in a hole: an odd number of edges to one side
      const e1 = norm(sub(loops[0][1], loops[0][0])), e2 = cross(n, e1), u = dot(p, e1), w = dot(p, e2);
      let inside = false;
      for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
        const au = dot(l[i], e1), aw = dot(l[i], e2), bu = dot(l[j], e1), bw = dot(l[j], e2);
        if ((aw > w) !== (bw > w) && u < ((bu - au) * (w - aw)) / (bw - aw) + au) inside = !inside;
      }
      if (inside) best = { t: x, path, face: loops[0] };
    }
  });
  if (best) best.p = add(o, mul(d, best.t));
  return best;
}
function newell(pts) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return [x, y, z];
}

export class PlaneCut {
  /** spec: {parentPath, iids, faces() → selected faces or null, done()} */
  constructor(owner, spec) {
    this.owner = owner; this.h = owner.h; this.T = owner.T; this.spec = spec;
    this.kind = 'planecut'; this.label = t('app.mesh.planecut.distance');
    this.way = 'screen'; this.pts = []; this.plane = null; this.keep = 'a'; this.cap = null; this.drag = null;
    this._section = null;
  }
  hint() {
    if (this.plane) return t('app.mesh.planecut.hint.set');
    return t('app.mesh.planecut.hint.' + (this.way === 'screen' ? 'screen' + (this.pts.length + 1) : this.way === 'points' ? 'points' + (this.pts.length + 1) : 'face'));
  }
  targets() {
    const f = planeTargets(this.h.model, this.spec.parentPath, this.spec.iids);
    return f.list || [];
  }
  /** World bounds of the objects being cut: {mid, size}. */
  bounds() {
    let lo = null, hi = null;
    for (const x of this.targets()) {
      const me = x.def.shown, P = me.P;
      for (let v = 0; v < me.nv; v++) {
        if (me.vertDead(v)) continue;
        const w = apply(x.world, [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]);
        if (!lo) { lo = w.slice(); hi = w.slice(); }
        for (let k = 0; k < 3; k++) { if (w[k] < lo[k]) lo[k] = w[k]; if (w[k] > hi[k]) hi[k] = w[k]; }
      }
    }
    return lo ? { mid: mul(add(lo, hi), 0.5), size: len(sub(hi, lo)) || 1 } : { mid: [0, 0, 0], size: 1 };
  }
  /** Is every object's mesh closed (so the cut is closed unless said otherwise)? */
  closed() {
    return this.targets().every((x) => { const me = x.def.mesh; for (let h = 0; h < me.nh; h++) if (!me.heDead(h) && me.hTw[h] < 0) return false; return true; });
  }
  capOn() { return this.cap === null ? this.closed() : this.cap; }
  /** Said in the panel when a modifier stays on the pieces. */
  modsNote() { return this.targets().some((x) => x.def.mods?.some((m) => m.on)); }

  // ---- setting the plane ----
  setWay(way) { if (!WAYS.includes(way)) return; this.way = way; this.pts = []; this.plane = null; this.changed(); }
  setPlane(p, n) {
    const u = norm(n);
    if (!(len(u) > 0)) { this.h.print(t('app.mesh.planecut.no_plane')); this.pts = []; this.changed(); return false; }
    this.plane = { p: p.slice(), n: u }; this.pts = []; this.changed();
    return true;
  }
  /** Plane across the X, Y or Z axis at `at` (metres); 'middle' for through the middle of the objects. */
  setAxis(axis, at) {
    const i = 'xyz'.indexOf(axis);
    if (i < 0) return false;
    const mid = this.bounds().mid, p = mid.slice(), n = [0, 0, 0];
    n[i] = 1;
    if (at !== 'middle') p[i] = at;
    return this.setPlane(p, n);
  }
  shift(d) { if (this.plane) { this.plane.p = add(this.plane.p, mul(this.plane.n, d)); this.changed(); } }
  /** Turn the plane about the world's X, then Y, then Z axis (degrees), round the middle of the sheet. */
  turn(deg) {
    if (!this.plane) return;
    const c = this.sheet().c;
    let n = this.plane.n;
    for (let i = 0; i < 3; i++) {
      const a = (deg[i] || 0) * Math.PI / 180;
      if (!a) continue;
      const k = [0, 0, 0]; k[i] = 1;
      n = add(add(mul(n, Math.cos(a)), mul(cross(k, n), Math.sin(a))), mul(k, dot(k, n) * (1 - Math.cos(a))));
    }
    this.plane = { p: c, n: norm(n) };
    this.changed();
  }
  flip() { if (this.plane) { this.plane.n = mul(this.plane.n, -1); this.changed(); } }
  setKeep(k) { this.keep = k; this.changed(); }
  setCap(on) { this.cap = !!on; this.changed(); }

  // ---- drawing ----
  sheet() {
    const b = this.bounds(), { p, n } = this.plane;
    const c = sub(b.mid, mul(n, dot(sub(b.mid, p), n))), half = b.size * 0.6;
    const e1 = norm(cross(n, Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), e2 = cross(n, e1);
    const q = (u, v) => add(add(c, mul(e1, u * half)), mul(e2, v * half));
    return { c, half, e1, e2, corners: [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)] };
  }
  /** Triangles (world) of what the cut would take away. */
  removed(moving) {
    if (this.keep === 'both') return [];
    const faces = this.spec.faces?.() || null;
    const key = JSON.stringify([this.plane, this.keep, faces && faces.length]);
    if (this._section?.key === key) return this._section.tris;
    const targets = this.targets();
    if (moving && targets.reduce((s, x) => s + x.def.mesh.faceCount, 0) > PREVIEW_LIMIT) return [];
    const tris = [];
    for (const x of targets) {
      let r;
      try { r = planeSection(x.def.mesh, localPlane(x.world, this.plane), { keep: this.keep, faces }); } catch (e) { continue; }
      if (!r.removed) continue;
      const me = r.removed, T = me.triangulate(), P = me.P;
      for (let i = 0; i < T.n * 3; i++) {
        const v = me.hV[T.tri[i]];
        tris.push(...apply(x.world, [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]));
      }
    }
    this._section = { key, tris };
    return tris;
  }
  draw(ev = this.lastEv) {
    if (!this.plane) {
      const lines = [], points = this.pts.map((q) => q.w);
      if (this.way === 'screen' && this.pts.length && ev) lines.push({ a: this.pts[0].w, b: this.onView(ev), kind: 'axis', dash: true });
      if (this.way === 'points') for (let i = 0; i + 1 < this.pts.length; i++) lines.push({ a: this.pts[i].w, b: this.pts[i + 1].w, kind: 'axis' });
      this.h.overlay(lines.length || points.length ? { lines, points } : null);
      return;
    }
    const s = this.sheet(), n = this.plane.n, [a, b, c, d] = s.corners;
    const tris = [...a, ...b, ...c, ...a, ...c, ...d], segs = [];
    const seg = (x, y) => segs.push(...x, ...y);
    seg(a, b); seg(b, c); seg(c, d); seg(d, a);
    const tip = add(s.c, mul(n, s.half * 0.7)), back = add(s.c, mul(n, s.half * 0.52)), w = s.half * 0.07;
    seg(s.c, tip);
    for (const e of [s.e1, s.e2]) { seg(tip, add(back, mul(e, w))); seg(tip, add(back, mul(e, -w))); }
    for (const v of this.removed(!!this.drag?.moved)) tris.push(v);
    this.h.overlay({ ghost: { pv: { tris: new Float32Array(tris), segs: new Float32Array(segs) }, m: ident() }, points: [s.c] });
  }
  changed() { this.draw(); this.h.tip(this.hint()); this.refresh?.(); }

  // ---- pointer ----
  onView(ev) {
    const w = this.bounds().mid, r = this.h.cam.ray(ev.x, ev.y), n = norm(sub(this.h.cam.eye, this.h.cam.target));
    const hit = rayPlane(r.o, r.d, { n, d: dot(n, w) });
    return hit ? hit.p : w;
  }
  /** The point of the line (w, dir) nearest the pointer's ray. */
  onLine(ev, w, dir) {
    const r = this.h.cam.ray(ev.x, ev.y), d2 = r.d, w0 = sub(w, r.o);
    const b = dot(dir, d2), c = dot(d2, d2), d = dot(dir, w0), e = dot(d2, w0), den = c - b * b;
    return add(w, mul(dir, Math.abs(den) < 1e-9 ? 0 : (b * e - c * d) / den));
  }
  onSheet(ev) {
    const s = this.sheet(), r = this.h.cam.ray(ev.x, ev.y), n = this.plane.n;
    const hit = rayPlane(r.o, r.d, { n, d: dot(n, s.c) });
    return !!hit && Math.abs(dot(sub(hit.p, s.c), s.e1)) <= s.half && Math.abs(dot(sub(hit.p, s.c), s.e2)) <= s.half;
  }
  down(ev) {
    if (this.plane && this.onSheet(ev)) this.drag = { x: ev.x, y: ev.y, p: this.plane.p, c: this.sheet().c, moved: false };
    if (this.drag) this.drag.q = this.onLine(ev, this.drag.c, this.plane.n);
  }
  move(ev) {
    this.lastEv = ev;
    const g = this.drag;
    if (g && ev.dragging) {
      g.moved = true;
      this.plane = { p: add(g.p, mul(this.plane.n, dot(sub(this.onLine(ev, g.c, this.plane.n), g.q), this.plane.n))), n: this.plane.n };
      this.h.vcb(this.label, formatLength(dot(this.plane.p, this.plane.n), this.h.units));
      this.draw(ev);
      return;
    }
    if (!this.plane && this.pts.length) this.draw(ev);
  }
  up(ev) {
    const g = this.drag;
    this.drag = null;
    if (g?.moved) { this.changed(); return; }
    if (ev.dragged) return;
    const cam = this.h.cam, r = cam.ray(ev.x, ev.y);
    if (this.plane) {
      // a click on the mesh, on either side, picks the side to keep
      const hit = rayShown(this.h.model, r.o, r.d);
      if (hit) this.setKeep(dot(sub(hit.p, this.plane.p), this.plane.n) >= 0 ? 'a' : 'b');
      return;
    }
    if (this.way === 'face') {
      const hit = rayShown(this.h.model, r.o, r.d);
      if (!hit) { this.h.print(t('app.mesh.planecut.hint.face')); return; }
      const n = norm(newell(hit.face)), size = Math.max(...hit.face.map((q) => len(sub(q, hit.face[0])))) || 1;
      if (hit.face.some((q) => Math.abs(dot(sub(q, hit.face[0]), n)) > size * 1e-5)) { this.h.print(t('app.mesh.planecut.not_flat')); return; }
      this.setPlane(hit.p, n);
      return;
    }
    if (this.way === 'points') {
      const s = this.T.snap(ev);
      if (!s?.p) return;
      this.pts.push({ w: s.p.slice() });
      if (this.pts.length === 3) { const [a, b, c] = this.pts.map((q) => q.w); this.setPlane(a, cross(sub(b, a), sub(c, a))); return; }
      this.changed();
      return;
    }
    this.pts.push({ w: this.onView(ev), x: ev.x, y: ev.y });
    if (this.pts.length === 2) {
      const [a, b] = this.pts, ray = cam.ray(a.x, a.y);
      this.setPlane(a.w, cross(sub(b.w, a.w), ray.d));
      return;
    }
    this.changed();
  }
  key(k) {
    if (k === 'Enter' || k === ' ') { this.confirm(); return true; }
    if (k === 'Backspace') { if (this.pts.length) this.pts.pop(); else this.plane = null; this.changed(); return true; }
    return false;
  }
  /** A typed length moves the plane along its arrow. */
  value(v) {
    if (v.kind !== 'len' || !this.plane) return false;
    this.shift(v.v);
    return true;
  }

  // ---- OK / Cancel ----
  confirm(applyMods = false) {
    if (!this.plane) { this.cancel(); return false; }
    let r;
    try {
      r = cutObjects(this.h.model, { parentPath: this.spec.parentPath, iids: this.spec.iids, plane: this.plane, keep: this.keep, cap: this.cap, faces: this.spec.faces?.() || null, apply: applyMods, label: t('app.mesh.planecut.undo') });
    } catch (e) { this.h.print(e?.code ? t('app.mesh.err.' + e.code) : e.message); return false; }
    if (r.status === 'refused') {
      this.h.print(t(r.error));
      if (r.error === 'app.mesh.planecut.mirror') this.askApply();
      return false;
    }
    if (r.status !== 'ok') { this.h.print(t('app.mesh.planecut.' + r.status)); return false; }
    this.end();
    this.spec.done(r);
    this.refresh?.();
    this.h.print(sayCut(r, this.keep));
    return true;
  }
  async askApply() {
    const k = await this.ask?.({ title: t('app.mesh.planecut.apply.h'), text: t('app.mesh.planecut.mirror'),
      buttons: [['cancel', t('app.btn.cancel'), 'btn-line'], ['apply', t('app.mesh.planecut.apply.yes'), 'btn-plot']] });
    if (k === 'apply' && this.owner.op === this) this.confirm(true);
  }
  cancel() { this.end(); this.spec.cancelled?.(); this.refresh?.(); }
  end() { this.h.overlay(null); this.owner.op = null; this.h.vcb(this.owner.vcbLabel || '', ''); this.h.tip(this.owner.hint || ''); this.refresh?.(); }
}

/** What the status line says after a cut. */
export function sayCut(r, keep) {
  const n = r.results.length;
  const out = [t(keep === 'both' ? 'app.mesh.planecut.done_both' : 'app.mesh.planecut.done', { n })];
  const open = r.results.reduce((s, x) => s + x.open, 0);
  if (open) out.push(t('app.mesh.planecut.open', { n: open }));
  if (r.results.some((x) => x.applied)) out.push(t('app.mesh.planecut.applied'));
  else if (r.results.some((x) => x.mods)) out.push(t('app.mesh.planecut.mods_kept'));
  if (r.missed) out.push(t('app.mesh.planecut.missed', { n: r.missed }));
  return out.join(' ');
}

/** Several objects selected and none being edited: the same cut as a tool of its own. */
class PlaneCutTool extends Tool {
  constructor(T, name, arg = {}) {
    super(T, name);
    const found = planeTargets(this.h.model, arg.parentPath || [], arg.iids || []);
    if (!found.list) throw new Error(t(found.error));
    this.op = new PlaneCut(this, {
      parentPath: (arg.parentPath || []).slice(), iids: arg.iids.slice(),
      done: (r) => { this.h.setSel(r.ids.map((id) => ({ t: 'i', id }))); this.T.set('select'); this.h.settle?.(); },
      cancelled: () => { this.T.set('select'); },
    });
  }
  get hint() { return this.op?.hint() || ''; }
  get vcbLabel() { return this.op?.label || ''; }
  get busy() { return !!this.op; }
  set busy(x) { /* the cut says */ }
  get lockable() { return false; }
  down(ev) { this.op?.down(ev); }
  move(ev) { this.op?.move(ev); }
  up(ev) { this.op?.up(ev); }
  key(k) { return this.op?.key(k) || false; }
  value(v) { return this.op?.value(v) || false; }
  escapeStep() { if (!this.op) return false; this.op.cancel(); return true; }
  finish() { if (!this.op) return false; this.op.confirm(); return true; }
  cancel() { if (this.op) { this.op = null; this.h.overlay(null); } }
}
registerTool('planecut', PlaneCutTool);
