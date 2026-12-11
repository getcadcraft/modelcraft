/* SPDX-License-Identifier: Apache-2.0 */
/**
 * freehand-tool.js: the Freehand tool (0.14 MW.347; the fitting is freehand.js). Press and drag on the ground, on a work plane or on
 * a flat face: the stroke becomes a smooth curve with few points, drawn where it was drawn. A stroke that ends near its start closes
 * into a face; with "Pull up after drawing" on, the face then follows the pointer upwards (the Push/Pull tool takes it, so a click or a
 * typed height makes the solid). One undo step for the stroke, one more for the pull. Mouse, finger and pen all press and drag.
 * The options (Smoothing, Pull up after drawing, Snap) sit in a small panel over the view while the tool is on; they are kept in this
 * browser (localStorage `modelcraft.freehand`), never in the file.
 *
 * Plane: the first point decides it, as the Rectangle does: a face's own plane when the stroke starts on one, else the drawing plane
 * (level, or the model's moved axes). The stroke is the pointer's ray meeting that plane, so on a curved surface it is drawn on the
 * plane under the first point.
 */
import { Tool, registerTool } from './tools.js';
import { addEdge, addPolygon, addSpline, tagCurve, ngonPts, curveEdges, edgeBetween } from './model.js';
import { add, sub, mul, dot, rayPlane, norm } from './vec.js';
import { fitStroke, smoothingTol, planeBasis, interiorPoint, cleanSettings, SETTINGS_KEY, SMOOTH_MIN, SMOOTH_MAX } from './freehand.js';
import { el } from './ui-util.js';
import { t } from './i18n.js';

const CIRCLE_SIDES = 24;
let settings = null;
const read = () => { try { return cleanSettings(JSON.parse(globalThis.localStorage?.getItem(SETTINGS_KEY) || 'null')); } catch { return cleanSettings(null); } };
export const freehandSettings = () => (settings ||= read());
const write = () => { try { globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* a private window keeps nothing */ } };

let panel = null;
function closePanel() { if (panel) { panel.remove(); panel = null; } }
function openPanel() {
  closePanel();
  const stage = window.modelcraft?.ui?.stage;
  if (!stage) return;
  const s = freehandSettings();
  const range = el('input', { type: 'range', min: SMOOTH_MIN, max: SMOOTH_MAX, step: 1, id: 'mc-fh-smooth', dataset: { fh: 'smoothing' } });
  range.value = String(s.smoothing);
  const out = el('output', { for: 'mc-fh-smooth', className: 'tabular', dataset: { fh: 'smoothing-out' } }, String(s.smoothing));
  const pull = el('input', { type: 'checkbox', id: 'mc-fh-pull', dataset: { fh: 'pullUp' } }); pull.checked = s.pullUp;
  const snap = el('input', { type: 'checkbox', id: 'mc-fh-snap', dataset: { fh: 'snap' } }); snap.checked = s.snap;
  range.addEventListener('input', () => { s.smoothing = Number(range.value); out.textContent = range.value; write(); });
  pull.addEventListener('change', () => { s.pullUp = pull.checked; write(); });
  snap.addEventListener('change', () => { s.snap = snap.checked; write(); });
  panel = el('div', { className: 'mc-fh', role: 'group', 'aria-label': t('fh.title'), dataset: { fhPanel: '' } },
    el('strong', {}, t('fh.title')),
    el('label', { for: 'mc-fh-smooth', className: 'mc-fh-row' }, t('fh.smoothing'), range, out),
    el('label', { className: 'mc-fh-row' }, pull, ' ', t('fh.pullup')),
    el('label', { className: 'mc-fh-row' }, snap, ' ', t('fh.snap')),
    el('p', { className: 'mc-note' }, t('fh.note')));
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'dblclick', 'contextmenu']) panel.addEventListener(type, (e) => e.stopPropagation());
  stage.append(panel);
}
window.addEventListener('cc-mc-tool', (e) => { if (e.detail !== 'freehand') closePanel(); });

class FreehandTool extends Tool {
  constructor(T, name) {
    super(T, name);
    this.reset();
    openPanel();
  }
  get lockable() { return false; }
  get hint() { return t('fh.hint'); }
  reset() { this.pts = null; this.busy = false; this.plane = null; this.last = null; }
  /** The pointer's place on the stroke's plane (null when the ray runs along it). */
  onPlane(ev) {
    const ray = this.h.cam.ray(ev.x, ev.y), g = rayPlane(ray.o, ray.d, this.plane);
    return g && g.t > 0 ? g.p : null;
  }
  move(ev) {
    this.lastEv = ev;
    if (!this.pts) { const r = this.T.snap(ev); this.cur = r; this.h.overlay({ marker: this.marker(r), tip: r.tip }); return; }
    const p = this.onPlane(ev);
    if (!p) return;
    // a point every 2 pixels or so: no more is needed, and a long stroke stays light
    if (this.last && Math.hypot(ev.x - this.last.x, ev.y - this.last.y) < 2) { this.show(p); return; }
    this.pts.push(p); this.last = { x: ev.x, y: ev.y };
    this.show(p);
  }
  show(p) {
    const P = this.pts, step = Math.max(1, Math.ceil(P.length / 1500)), lines = [];
    for (let i = step; i < P.length; i += step) lines.push({ a: P[i - step], b: P[i], kind: 'arc' });
    if (P.length > 1 && (P.length - 1) % step) lines.push({ a: P[P.length - 1 - ((P.length - 1) % step)], b: P[P.length - 1], kind: 'arc' });
    const near = this.closes(p);
    this.h.overlay({ lines, marker: near ? { p: this.pts[0], kind: 'end' } : null, tip: near ? t('fh.close') : '' });
  }
  closeDist() { return this.h.cam.pixelSize(this.pts[0]) * (this.T.touch ? 24 : 14); }
  closes(p) {
    return this.pts.length > 8 && dot(sub(p, this.pts[0]), sub(p, this.pts[0])) <= this.closeDist() ** 2 && this.pathLength() > this.closeDist() * 3;
  }
  pathLength() { let L = 0; for (let i = 1; i < this.pts.length; i++) { const d = sub(this.pts[i], this.pts[i - 1]); L += Math.hypot(d[0], d[1], d[2]); } return L; }
  down(ev) {
    const r = this.T.snap(ev), ax = this.T.axes();
    this.n = r.face ? norm(r.face.n) : ax.z;
    this.onFace = !!r.face;
    this.p0 = r.p;
    this.plane = { n: this.n, d: dot(this.n, r.p) };
    this.pts = [r.p]; this.last = { x: ev.x, y: ev.y }; this.busy = true;
  }
  up(ev) {
    if (!this.pts) return;
    const p = this.onPlane(ev);
    if (p && (this.pts.length < 2 || sub(p, this.pts[this.pts.length - 1]).some((v) => Math.abs(v) > 1e-12))) this.pts.push(p);
    const pts = this.pts;
    this.reset();
    this.h.overlay(null);
    if (pts.length < 3) { this.h.print(t('fh.too_short')); return; }
    this.make(pts);
  }
  make(pts) {
    const T = this.T, def = T.ctx().def, s = freehandSettings();
    const { u: U, v: V } = planeBasis(this.n, T.axes().x), o = this.p0;
    const to2 = (p) => { const d = sub(p, o); return [dot(d, U), dot(d, V)]; };
    const toW = (q) => add(o, add(mul(U, q[0]), mul(V, q[1])));
    const mpp = this.h.cam.pixelSize(o);
    const fit = fitStroke(pts.map(to2), { tol: smoothingTol(s.smoothing, mpp), closeDist: this.T.touch ? mpp * 24 : mpp * 14, snap: s.snap });
    if (!fit) { this.h.print(t('fh.too_short')); return; }
    const hint = T.localDir(this.onFace || Math.abs(dot(this.n, T.axes().z)) > 0.999 ? this.n : T.towardEye(o));
    let cid = null;
    const closed = fit.kind === 'circle' || (fit.kind === 'curve' && fit.closed);
    try {
      this.h.model.change(t('fh.undo'), () => {
        if (fit.kind === 'line') addEdge(def, T.local(toW(fit.pts[0])), T.local(toW(fit.pts[1])), { hint });
        else if (fit.kind === 'circle') {
          const ring = ngonPts(toW(fit.c), this.n, U, fit.r, CIRCLE_SIDES).map((p) => T.local(p));
          addPolygon(def, ring, hint);
          cid = tagCurve(def, ring, 'circle', true);
        } else cid = addSpline(def, fit.pts.map((q) => T.local(toW(q))), { closed: fit.closed, hint });
      }, this.scope());
    } catch (err) { this.h.print(t('fh.failed', { error: err.message })); return; }
    this.h.changed();
    const n = fit.kind === 'curve' ? fit.pts.length : fit.kind === 'line' ? 2 : CIRCLE_SIDES;
    this.h.print(t(fit.kind === 'line' ? 'fh.done.line' : fit.kind === 'circle' ? 'fh.done.circle' : closed ? 'fh.done.closed' : 'fh.done.curve', { n }));
    if (!closed) return;
    const fid = this.faceOf(def, cid);
    if (fid === null) { if (s.pullUp) this.h.print(t('fh.noface')); return; }
    this.h.setSel([{ t: 'f', id: fid }]);
    if (s.pullUp) this.pullUp(def, fid);
  }
  /** The face a closed curve bounds: the face whose whole outer loop lies on the curve's edges. */
  faceOf(def, cid) {
    if (!cid) return null;
    const on = new Set(curveEdges(def, cid));
    if (!on.size) return null;
    let best = null, most = 0;
    for (const [fid, f] of def.faces) {
      if (f.hidden) continue;
      const L = f.loops[0];
      let n = 0;
      for (let i = 0; i < L.length; i++) { const e = edgeBetween(def, L[i], L[(i + 1) % L.length]); if (e !== null && on.has(e)) n++; }
      if (n === L.length && n >= most) { best = fid; most = n; }
    }
    return best;
  }
  /** Hand the face to Push/Pull, as if the pointer pressed on it: it follows the pointer, a click or a typed height ends it. */
  pullUp(def, fid) {
    const T = this.T, f = def.faces.get(fid);
    // a point well inside the face, on the screen
    const { u: U, v: V } = planeBasis(this.n, T.axes().x), o = T.world(def.verts.get(f.loops[0][0]));
    const loops = f.loops.map((l) => l.map((v) => { const d = sub(T.world(def.verts.get(v)), o); return [dot(d, U), dot(d, V)]; }));
    const q = interiorPoint(loops), world = add(o, add(mul(U, q[0]), mul(V, q[1])));
    const s = this.h.cam.project(world);
    if (!s) { this.h.print(t('fh.pull.failed')); return; }
    const push = T.set('push');
    push.pickPoint({ x: s[0], y: s[1], count: 1 });
    if (push.fid !== fid) { T.escape(); this.h.print(t('fh.pull.failed')); return; }
    this.h.print(t('fh.pull'));
  }
  cancel() { this.reset(); }
}

registerTool('freehand', FreehandTool);
