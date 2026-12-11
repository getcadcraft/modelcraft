/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/paint-tool.js — Paint colors (0.14 MW.140): the 'meshcolors' tool the Mesh workspace opens, and its panel and
 * keys. A round brush on the mesh under the pointer writes the mesh's `color` layer (mesh/paint.js). A stroke is one
 * undo step (model.meshStroke); dabs are spaced a quarter of the brush apart. The brush's size is in screen pixels.
 * Pick color (or Alt-click) takes the color under the pointer. Settings live on the tools (T.meshColors); what is shown
 * (over the material, colors alone, off) is the view's (view.colorShow) and changes nothing on the mesh.
 * Not the Paint tool ({B}): that paints a face with a material.
 */
import { Tool, registerTool } from '../tools.js';
import { setMeshHooks } from '../model.js';
import { Painter, MODES, EDGES, hexToColor, colorToHex, colorView } from './paint.js';
import { apply, applyDir, invert, norm } from '../vec.js';
import { t } from '../i18n.js';

setMeshHooks({ colors: colorView });

export const SHOWS = ['over', 'alone', 'off'];
export const PAINT_DEFAULTS = { mode: 'paint', radius: 40, strength: 1, edge: 'soft', hex: '#c0392b', rgb: null, sym: '', picking: false };

export class PaintColorsTool extends Tool {
  constructor(T, name, arg = {}) {
    super(T, name);
    this.path = (arg.path || []).slice();
    const ctx = this.h.model.context(this.path);
    if (!ctx?.def.mesh || ctx.def.curve) throw new Error(t('m3d.mesh.not_a_mesh'));
    this.defId = ctx.def.id;
    this.set = paintSettings(T);
    this.set.picking = false;
    this.P = null; this.stroke = null; this.panelChanged = null;
    // Fill colors the faces that were picked when the brush was opened; with none (or all) picked, the whole mesh
    const picked = arg.faces || [];
    this.faces = picked.length && picked.length < this.mesh.faceCount ? picked : null;
  }
  get mesh() { return this.h.model.def(this.defId)?.mesh || null; }
  get world() { return this.h.model.context(this.path)?.m || null; }
  get busy() { return !!this.stroke; }
  set busy(x) { /* a stroke says */ }
  get hint() { return this.set.picking ? t('app.colors.hint.pick') : t('app.colors.hint', { mode: t('app.colors.mode.' + this.set.mode) }); }
  get color() { return this.set.rgb || hexToColor(this.set.hex); }
  painter() {
    const m = this.mesh;
    if (!this.P || this.P.m !== m || (!this.stroke && (this.P.topo !== m.topo || this.P.v !== m.v))) { this.P = new Painter(m); this.P.topo = m.topo; this.P.v = m.v; }
    return this.P;
  }
  hitAt(ev) {
    const W = this.world, inv = invert(W), r = this.h.cam.ray(ev.x, ev.y);
    const h = this.painter().hit(apply(inv, r.o), norm(applyDir(inv, r.d)));
    return h ? { ...h, w: apply(W, h.p) } : null;
  }
  radius(w, ev) {
    const W = this.world, scale = Math.hypot(W[0], W[1], W[2]) || 1;
    return (this.px(ev) * this.h.cam.pixelSize(w)) / scale;
  }
  px(ev) { return this.set.radius * (ev?.pen ? Math.max(0.1, ev.pressure ?? 1) : 1); }
  overlay(ev, hit) { this.h.overlay({ brush: { x: ev.x, y: ev.y, r: this.set.picking || ev.alt ? 4 : this.px(ev), off: !hit, inner: this.set.edge === 'soft' ? 0.5 : 1 } }); }

  /** Take the color under the pointer as the brush's color (kept exactly, shown in the color field as sRGB). */
  pickAt(hit) {
    const c = this.painter().pick(hit);
    this.set.rgb = [c[0], c[1], c[2], c[3]];
    this.set.hex = colorToHex(c);
    this.set.picking = false;
    this.h.print(t('app.colors.picked', { color: this.set.hex }));
    this.panelChanged?.();
  }
  down(ev) {
    const hit = this.hitAt(ev);
    if (ev.alt || this.set.picking) { if (hit) this.pickAt(hit); return; }
    this.pressed = true;
    if (hit) this.begin(ev, hit);
  }
  begin(ev, hit) {
    const P = this.painter();
    try { this.stroke = this.h.model.meshStroke(this.defId); } catch (e) { this.h.print(e.message); return; }
    P.strokeStart();
    this.mode = this.set.mode; this.last = hit.p; this.n = 0;
    this.dabAt(hit.p, this.radius(hit.w, ev), hit);
    this.overlay(ev, hit);
  }
  dabAt(p, r, hit) {
    const set = this.set;
    this.stroke.dab(() => { this.n += this.P.dab({ p, r, strength: set.strength, mode: this.mode, color: this.color, edge: set.edge, sym: set.sym, face: hit?.f, n: hit?.n }); });
    this.h.changed?.();
  }
  move(ev) {
    if (!this.stroke) { const hit = this.hitAt(ev); this.overlay(ev, hit); if (hit && this.pressed && ev.dragging !== false) this.begin(ev, hit); return; }
    const hit = this.hitAt(ev);
    this.overlay(ev, hit);
    if (!hit) return;
    const r = this.radius(hit.w, ev), step = r * 0.25;
    const d = Math.hypot(hit.p[0] - this.last[0], hit.p[1] - this.last[1], hit.p[2] - this.last[2]);
    if (d < step) return;
    const k = Math.min(32, Math.floor(d / step));
    for (let i = 1; i <= k; i++) {
      const f = i / k, p = [this.last[0] + (hit.p[0] - this.last[0]) * f, this.last[1] + (hit.p[1] - this.last[1]) * f, this.last[2] + (hit.p[2] - this.last[2]) * f];
      this.dabAt(p, r, i === k ? hit : null);
    }
    this.last = hit.p;
  }
  up() {
    this.pressed = false;
    if (!this.stroke) return;
    const s = this.stroke;
    this.stroke = null;
    if (!this.n) s.cancel(); else s.end(t('app.colors.undo.' + this.mode));   // nothing changed: no undo step
    if (this.P) this.P.v = this.mesh.v;
    this.h.changed?.();
  }
  /** Color the picked faces, else the whole mesh, with the brush's color, one undo step. */
  fill() {
    if (this.stroke) return false;
    const color = this.color;
    try { this.h.model.meshEdit(this.defId, t('app.colors.undo.fill'), (m) => new Painter(m).fill(this.faces?.filter((f) => f < m.nf) || null, color)); } catch (e) { this.h.print(e.message); return false; }
    this.P = null;
    this.h.changed?.();
    this.h.print(t(this.faces ? 'app.colors.filled_faces' : 'app.colors.filled', { color: this.set.hex, n: this.faces?.length }));
    return true;
  }
  key() { return false; }
  value() { return false; }
  drop() { if (this.stroke) { this.stroke.cancel(); this.stroke = null; this.P = null; this.h.changed?.(); return true; } return false; }
  escapeStep() { return this.drop(); }
  cancel() { this.drop(); this.pressed = false; this.h.overlay(null); }
  finish() { if (this.stroke) { this.up(); return true; } return false; }
}

export const paintSettings = (T) => T.meshColors || (T.meshColors = { ...PAINT_DEFAULTS });

/** What the view draws of painted colors; the geometry is made again. */
export function setShow(view, show) {
  if (!SHOWS.includes(show)) return;
  view.colorShow = show;
  view.dropCache(); view.builtFor = null; view.invalidate();
}

/** Keys while painting. back() returns to editing the mesh. → true when used. */
export function paintKeydown(e, host, tool, back) {
  const set = tool.set, k = e.key, l = k.length === 1 ? k.toLowerCase() : k;
  if (k === 'Escape') {
    if (tool.drop()) return true;
    if (set.picking) { set.picking = false; host.tip(tool.hint); host.renderPanel(); return true; }
    back();
    return true;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (k === 'Tab' && host.settings.keys === 'blender') { host.setWorkspace('model'); return true; }
  if (k === '[' || k === ']' || k === '{' || k === '}') {
    const up = k === ']' || k === '}';
    if (e.shiftKey || k === '{' || k === '}') set.strength = Math.round(Math.max(0.05, Math.min(1, set.strength + (up ? 0.05 : -0.05))) * 100) / 100;
    else set.radius = Math.round(Math.max(4, Math.min(400, set.radius * (up ? 1.15 : 1 / 1.15))));
    host.tip(t('app.sculpt.size', { px: set.radius, s: set.strength }));
    host.renderPanel();
    return true;
  }
  if (l === 'x' && !e.shiftKey) { set.sym = set.sym ? '' : 'x'; host.print(t(set.sym ? 'app.colors.sym.on' : 'app.colors.sym.off')); host.renderPanel(); return true; }
  return false;
}

export function paintPanel(host, box, tool, back) {
  const { el } = host, set = tool.set;
  const redraw = () => { host.tip(tool.hint); host.renderPanel(); };
  tool.panelChanged = redraw;
  const props = el('div', { className: 'mc-props mc-mod-props' });
  const field = (id, label, input) => props.append(el('label', { for: id, className: 'k' }, label), el('span', { className: 'v' }, input));
  const pick = (id, list, words, value, put) => { const s = el('select', { id, className: 'mc-select ps-1 pe-0', onchange: (e) => { put(e.target.value); redraw(); } }, ...list.map((v) => el('option', { value: v }, t(words + v)))); s.value = value; return s; };
  field('mc-colors-mode', t('app.colors.panel.mode'), pick('mc-colors-mode', MODES, 'app.colors.mode.', set.mode, (v) => { set.mode = v; }));
  const color = el('input', { type: 'color', id: 'mc-colors-color', value: set.hex, onchange: (e) => { set.hex = e.target.value; set.rgb = null; } });
  field('mc-colors-color', t('app.colors.panel.color'), color);
  const num = (id, value, min, max, put, step) => { const i = el('input', { type: 'number', id, className: 'mc-input', value: String(value), min: String(min), max: String(max), step }); i.addEventListener('change', () => { const v = Number(i.value); if (!(v >= min && v <= max)) { host.print(t('app.mesh.adjust.range', { min, max })); i.value = String(value); return; } put(v); redraw(); }); return i; };
  field('mc-colors-radius', t('app.sculpt.panel.radius'), num('mc-colors-radius', set.radius, 4, 400, (v) => { set.radius = Math.round(v); }, '1'));
  field('mc-colors-strength', t('app.sculpt.panel.strength'), num('mc-colors-strength', set.strength, 0.01, 1, (v) => { set.strength = v; }, '0.05'));
  field('mc-colors-edge', t('app.colors.panel.edge'), pick('mc-colors-edge', EDGES, 'app.colors.edge.', set.edge, (v) => { set.edge = v; }));
  field('mc-colors-sym', t('app.sculpt.panel.sym'), el('input', { type: 'checkbox', id: 'mc-colors-sym', checked: set.sym === 'x', onchange: (e) => { set.sym = e.target.checked ? 'x' : ''; redraw(); } }));
  field('mc-colors-show', t('app.colors.panel.show'), pick('mc-colors-show', SHOWS, 'app.colors.show.', host.view.colorShow || 'over', (v) => setShow(host.view, v)));
  const btn = (act, label, fn, pressed) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { colors: act }, ...(pressed === undefined ? {} : { 'aria-pressed': String(pressed) }), onclick: fn }, label);
  box.append(props,
    el('div', { className: 'mc-colors-actions d-flex flex-wrap gap-1 my-2' },
      btn('fill', t(tool.faces ? 'app.colors.fill_faces' : 'app.colors.fill'), () => tool.fill()),
      btn('pick', t('app.colors.pick'), () => { set.picking = !set.picking; redraw(); }, set.picking),
      btn('back', t('app.colors.back'), back)),
    el('p', { className: 'mc-note' }, t('app.colors.panel.how')),
    el('p', { className: 'mc-note' }, t('app.colors.panel.show_note')));
}

registerTool('meshcolors', PaintColorsTool);
