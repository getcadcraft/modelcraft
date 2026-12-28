/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/soft-tool.js — the soft shapes tool ('softedit'): move and size the shapes of one soft object on screen. A shape is
 * picked by its handles or by the skin it made; dragging moves it, a small handle sizes it. Each drag is previewed
 * (coarser while it moves: mesh/mod-eval.js) and is one undo step.
 */
import { Tool, registerTool } from '../tools.js';
import { fieldOf, shapeField, boundsOf } from './field.js';
import { apply, invert, sub, add, mul, dot, norm, len, rayPlane } from '../vec.js';
import { t } from '../i18n.js';

const picked = new Map();   // definition id → the picked shape's id (kept while the page lives)
export const pickedShape = (defId) => picked.get(defId) || 0;
export const pickShape = (defId, id) => picked.set(defId, id);

/** The box axes of a shape (columns of its rotation, the same order as field.js). */
function axes(rot) {
  const [a, b, c] = rot.map((d) => (d * Math.PI) / 180);
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [[cc * cb, sc * cb, -sb], [cc * sb * sa - sc * ca, sc * sb * sa + cc * ca, cb * sa], [cc * sb * ca + sc * sa, sc * sb * ca - cc * sa, cb * ca]];
}

/** Line segments that draw a shape as a wire (rings round a ball or capsule end, the edges of a box). */
export function shapeWire(s, out = []) {
  const ring = (c, r, u, v) => {
    const at = (i) => add(c, add(mul(u, r * Math.cos((i * Math.PI) / 16)), mul(v, r * Math.sin((i * Math.PI) / 16))));
    for (let i = 0; i < 32; i++) out.push(...at(i), ...at(i + 1));
  };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  if (s.type === 'ball') { ring(s.p, s.r, X, Y); ring(s.p, s.r, Y, Z); ring(s.p, s.r, X, Z); return out; }
  if (s.type === 'capsule') {
    const d = sub(s.q, s.p), w = len(d) > 1e-12 ? norm(d) : Z;
    const u = norm(Math.abs(w[2]) < 0.9 ? [w[1], -w[0], 0] : [0, w[2], -w[1]]), v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    ring(s.p, s.r, u, v); ring(s.q, s.r, u, v);
    for (const n of [u, v, mul(u, -1), mul(v, -1)]) out.push(...add(s.p, mul(n, s.r)), ...add(s.q, mul(n, s.r)));
    return out;
  }
  const A = axes(s.rot), corner = (i) => [0, 1, 2].reduce((p, k) => add(p, mul(A[k], (i & (1 << k) ? 1 : -1) * s.half[k])), s.p);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) if (!(i & (1 << k))) out.push(...corner(i), ...corner(i | (1 << k)));
  return out;
}

/** A shape's handles: {id, which: 'p' | 'q' | 'size', p}. */
export function handlesOf(s) {
  const out = [{ id: s.id, which: 'p', p: s.p }];
  if (s.type === 'ball') out.push({ id: s.id, which: 'size', p: add(s.p, [s.r, 0, 0]) });
  else if (s.type === 'capsule') {
    out.push({ id: s.id, which: 'q', p: s.q });
    const d = sub(s.q, s.p), w = len(d) > 1e-12 ? norm(d) : [0, 0, 1];
    const u = norm(Math.abs(w[2]) < 0.9 ? [w[1], -w[0], 0] : [0, w[2], -w[1]]);
    out.push({ id: s.id, which: 'size', p: add(mul(add(s.p, s.q), 0.5), mul(u, s.r)) });
  } else out.push({ id: s.id, which: 'size', p: axes(s.rot).reduce((p, a, k) => add(p, mul(a, s.half[k])), s.p) });
  return out;
}

/** The shape after its `which` handle (or its body) moved from `from` to `to` (object space). */
export function dragShape(s, which, from, to) {
  const d = sub(to, from), o = structuredClone(s);
  if (which === 'body') { o.p = add(s.p, d); if (s.q) o.q = add(s.q, d); } else if (which === 'p') o.p = add(s.p, d); else if (which === 'q') o.q = add(s.q, d);
  else {
    const centre = s.type === 'capsule' ? mul(add(s.p, s.q), 0.5) : s.p;
    const k = len(sub(to, centre)) / Math.max(1e-9, len(sub(from, centre)));
    if (s.type === 'box' || s.type === 'formula') { o.half = s.half.map((h) => Math.max(1e-4, h * k)); if (s.type === 'box') o.round = s.round * k; } else o.r = Math.max(1e-4, s.r * k);
  }
  return o;
}

export class SoftEditTool extends Tool {
  constructor(T, name, arg = {}) {
    super(T, name);
    this.path = (arg.path || []).slice();
    const ctx = this.h.model.context(this.path);
    if (!ctx?.def.soft) throw new Error(t('app.soft.err.not_soft'));
    this.defId = ctx.def.id;
    this.ver = 1; this.drag = null; this.press = null; this.hover = -1;
    this.show();
  }
  get def() { return this.h.model.def(this.defId); }
  get soft() { return this.def?.soft || null; }
  get world() { return this.h.model.context(this.path)?.m || null; }
  get busy() { return !!this.drag; }
  set busy(x) { /* the drag says */ }
  get hint() { return t('app.soft.hint'); }

  show() {
    const s = this.soft, m = this.world;
    if (!s || !m) { this.h.curveEdit?.(null); return; }
    const sel = pickedShape(this.defId), its = s.shapes.flatMap(handlesOf), lines = [];
    for (const sh of s.shapes) if (sh.id === sel || sh.op !== 'add') shapeWire(sh, lines);
    const pts = new Float32Array(its.length * 3), kinds = new Uint8Array(its.length), on = new Uint8Array(its.length);
    its.forEach((x, k) => { pts.set(x.p, k * 3); kinds[k] = x.which === 'size' ? 1 : 0; on[k] = x.id === sel ? 1 : 0; });
    this._its = its;
    this.h.curveEdit?.({ m, ver: 's' + this.defId + ':' + (++this.ver), pts, kinds, sel: on, hover: this.hover, lines: Float32Array.from(lines) });
  }
  select(id) { pickShape(this.defId, id); this.show(); this.h.changed?.(); }
  handleAt(ev, r = this.T.touch ? 18 : 10) {
    const W = this.world;
    let best = -1, bd = r * r;
    (this._its || []).forEach((x, k) => {
      const s = this.h.cam.project(apply(W, x.p));
      if (!s) return;
      const d = (s[0] - ev.x) ** 2 + (s[1] - ev.y) ** 2 - (x.which === 'size' ? 1 : 0);
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  }
  /** Where the pointer's ray meets the skin (object space) and the shape nearest there, or null. */
  skinAt(ev) {
    const soft = this.soft, box = boundsOf(soft);
    if (!box) return null;
    const inv = invert(this.world), r = this.h.cam.ray(ev.x, ev.y);
    const o = apply(inv, r.o), d = norm(sub(apply(inv, add(r.o, r.d)), o)), f = fieldOf(soft);
    const size = len(sub(box.max, box.min)), mid = mul(add(box.min, box.max), 0.5);
    let u = Math.max(0, dot(sub(mid, o), d) - size);
    const end = u + size * 2;
    for (let i = 0; i < 400 && u <= end; i++) {
      const p = add(o, mul(d, u)), v = f(p[0], p[1], p[2]);
      if (v < size * 1e-4) {
        let best = null, bv = Infinity;
        for (const s of soft.shapes) { const x = Math.abs(shapeField(s)(p[0], p[1], p[2])); if (x < bv) { bv = x; best = s; } }
        return best ? { p, id: best.id } : null;
      }
      u += Math.max(v, size * 1e-4);
    }
    return null;
  }
  /** The pointer on the plane through w (world) that faces the camera. */
  planeAt(ev, w) {
    const r = this.h.cam.ray(ev.x, ev.y), n = norm(sub(this.h.cam.eye, this.h.cam.target));
    const hit = rayPlane(r.o, r.d, { n, d: dot(n, w) });
    return hit ? hit.p : w;
  }

  down(ev) {
    const k = this.handleAt(ev);
    let grab = null;
    if (k >= 0) grab = { id: this._its[k].id, which: this._its[k].which, at: this._its[k].p };
    else { const hit = this.skinAt(ev); if (hit) grab = { id: hit.id, which: 'body', at: hit.p }; }
    this.press = { ev, grab };
    if (grab) this.select(grab.id);
  }
  move(ev) {
    const pr = this.press;
    if (!this.drag && pr?.grab && ev.dragging) {
      const w = apply(this.world, pr.grab.at);
      this.drag = { ...pr.grab, w, w0: this.planeAt(pr.ev, w), base: structuredClone(this.soft) };
      this.h.softDrag?.(this.defId);
      this.h.model.begin();
    }
    if (this.drag) {
      const D = this.drag, inv = invert(this.world);
      const from = apply(inv, D.w0), to = apply(inv, this.planeAt(ev, D.w));
      // the size handle measures from the handle itself; a move takes the pointer's own travel
      const next = structuredClone(D.base);
      next.shapes = next.shapes.map((s) => (s.id === D.id ? dragShape(s, D.which, from, to) : s));
      this.h.model.preview((m) => { m.def(this.defId).soft = next; }, [this.defId]);
      this.show(); this.h.changed?.();
      return;
    }
    const k = this.handleAt(ev);
    if (k !== this.hover) { this.hover = k; this.show(); }
  }
  up(ev) {
    const pr = this.press;
    this.press = null;
    if (this.drag) { this.end(true); return; }
    if (pr && !pr.grab && !ev.dragged) this.T.set('select');   // a click on nothing leaves the shapes
  }
  end(keep) {
    if (!this.drag) return;
    this.drag = null;
    this.h.softDrag?.('');
    if (keep) this.h.model.commit(t('app.soft.undo.drag')); else this.h.model.abort();
    this.show(); this.h.changed?.(); this.h.settle?.();
  }
  escapeStep() { if (this.drag) { this.press = null; this.end(false); return true; } return false; }
  cancel() { this.press = null; this.end(false); this.h.curveEdit?.(null); }
}

registerTool('softedit', SoftEditTool);
