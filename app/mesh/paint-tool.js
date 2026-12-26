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
import { Painter, MODES, EDGES, SHAPES, WHITE, hexToColor, colorToHex, colorView, facesInBand } from './paint.js';
import { lassoPick, thin } from './lasso-select.js';
import { MeshPicker } from './pick.js';
import { formatLength, parseLength } from '../units.js';
import { apply, applyDir, invert, norm } from '../vec.js';
import { t } from '../i18n.js';

setMeshHooks({ colors: colorView });

export const SHOWS = ['over', 'alone', 'off'];
export const PAINT_DEFAULTS = { mode: 'paint', radius: 40, strength: 1, edge: 'soft', hex: '#c0392b', rgb: null, sym: '', picking: false, shape: 'brush', through: false, band: null };

export class PaintColorsTool extends Tool {
  constructor(T, name, arg = {}) {
    super(T, name);
    this.path = (arg.path || []).slice();
    const ctx = this.h.model.context(this.path);
    if (!ctx?.def.mesh || ctx.def.curve || ctx.def.soft || ctx.def.grow) throw new Error(t('m3d.mesh.not_a_mesh'));
    this.defId = ctx.def.id;
    this.set = paintSettings(T);
    this.set.picking = false;
    this.P = null; this.stroke = null; this.panelChanged = null;
    this.loop = null; this.from = null; this.to = null;   // 0.15 MW.746: a lasso loop or a height band being dragged
    // Fill colors the faces that were picked when the brush was opened; with none (or all) picked, the whole mesh
    const picked = arg.faces || [];
    this.faces = picked.length && picked.length < this.mesh.faceCount ? picked : null;
  }
  get mesh() { return this.h.model.def(this.defId)?.mesh || null; }
  get world() { return this.h.model.context(this.path)?.m || null; }
  get busy() { return !!this.stroke; }
  set busy(x) { /* a stroke says */ }
  get hint() {
    if (this.set.picking) return t('app.colors.hint.pick');
    if (this.set.shape === 'lasso') return t('app.colors.hint.lasso');
    if (this.set.shape === 'band') return t('app.colors.hint.band');
    return t('app.colors.hint', { mode: t('app.colors.mode.' + this.set.mode) });
  }
  /** The color a lasso or band lays: the brush's, or white with Erase. */
  get laid() { return this.set.mode === 'erase' ? WHITE : this.color; }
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
  overlay(ev, hit) { this.h.overlay({ brush: { x: ev.x, y: ev.y, r: this.set.picking || ev.alt ? 4 : this.px(ev), off: !hit, inner: this.set.edge === 'soft' || this.set.edge === 'linear' ? 0.5 : 1 } }); }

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
    if (this.set.shape === 'lasso') { if (ev.button !== 2) { this.loop = [[ev.x, ev.y]]; } return; }
    if (this.set.shape === 'band') { if (ev.button !== 2 && hit) { this.from = hit.w[2]; this.to = hit.w[2]; this.say(); } else if (!hit) this.h.print(t('app.colors.band.start')); return; }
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
    if (this.loop) {
      const q = this.loop.at(-1);
      if ((ev.x - q[0]) ** 2 + (ev.y - q[1]) ** 2 >= 4) this.loop.push([ev.x, ev.y]);
      this.h.overlay({ lasso: this.loop });
      return;
    }
    if (this.from !== null) { const h = this.hitAt(ev); if (h) { this.to = h.w[2]; this.say(); } return; }
    if (this.set.shape !== 'brush' && !this.set.picking) return;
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
  /** The band being dragged, in words. */
  say() { this.h.tip(t('app.colors.band.tip', { from: formatLength(Math.min(this.from, this.to), this.h.units), to: formatLength(Math.max(this.from, this.to), this.h.units) })); }
  /** 0.15 MW.746: color whole faces (a lasso's or a band's), one undo step. → true when something was colored. */
  paintFaces(faces, label, said) {
    if (!faces.length) { this.h.print(t('app.colors.none_inside')); return false; }
    const color = this.laid;
    let n = 0;
    // nothing changes (already that color): no undo step
    const probe = new Painter(this.mesh);
    const same = faces.every((f) => this.mesh.faceCorners(f).every((h) => probe.read(h, [0, 0, 0, 0]).every((x, k) => Math.abs(x - color[k]) < 1e-6)));
    if (!same) {
      try { this.h.model.meshEdit(this.defId, label, (m) => { n = new Painter(m).fill(faces, color); }); } catch (e) { this.h.print(e.message); return false; }
      this.P = null;
      this.h.changed?.();
    }
    this.h.print(said(faces.length));
    return n > 0 || same;
  }
  /** The faces inside a loop on screen (the ones turned to the view, unless `through`). */
  lasso(pts) {
    const loop = thin(pts, 2);
    if (loop.length < 3) return false;
    const ids = lassoPick(new MeshPicker(this.mesh, this.world), this.h.cam, loop, 'face', { facing: !this.set.through });
    return this.paintFaces(ids, t('app.colors.undo.lasso'), (n) => t('app.colors.lasso.done', { n }));
  }
  /** The faces whose middle is between the two heights (world Z, meters). */
  band(z0, z1) {
    this.set.band = [Math.min(z0, z1), Math.max(z0, z1)];
    this.set.bandOf = this.defId;
    const [lo, hi] = this.set.band.map((z) => formatLength(z, this.h.units));
    const ok = this.paintFaces(facesInBand(this.mesh, this.world, z0, z1), t('app.colors.undo.band'), (n) => t('app.colors.band.done', { n, from: lo, to: hi }));
    this.panelChanged?.();
    return ok;
  }
  up(ev) {
    this.pressed = false;
    if (this.loop) { const pts = this.loop; this.loop = null; this.h.overlay(null); this.lasso(pts); return; }
    if (this.from !== null) {
      const a = this.from, b = this.to;
      this.from = this.to = null;
      this.h.tip(this.hint);
      if (Math.abs(b - a) < 1e-6) this.h.print(t('app.colors.band.drag'));
      else this.band(a, b);
      return;
    }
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
  drop() { if (this.loop || this.from !== null) { this.loop = null; this.from = this.to = null; this.h.overlay(null); return true; } if (this.stroke) { this.stroke.cancel(); this.stroke = null; this.P = null; this.h.changed?.(); return true; } return false; }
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

/** The mesh's lowest and highest points (world Z, meters). */
function heights(tool) {
  const m = tool.mesh, W = tool.world;
  let lo = Infinity, hi = -Infinity;
  for (let v = 0; v < m.nv; v++) { if (m.vertDead(v)) continue; const z = apply(W, [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]])[2]; if (z < lo) lo = z; if (z > hi) hi = z; }
  return Number.isFinite(lo) ? [lo, hi] : [0, 0];
}

export function paintPanel(host, box, tool, back) {
  const { el } = host, set = tool.set;
  const redraw = () => { host.tip(tool.hint); host.renderPanel(); };
  tool.panelChanged = redraw;
  const props = el('div', { className: 'mc-props mc-mod-props' });
  const field = (id, label, input) => props.append(el('label', { for: id, className: 'k' }, label), el('span', { className: 'v' }, input));
  const pick = (id, list, words, value, put) => { const s = el('select', { id, className: 'mc-select ps-1 pe-0', onchange: (e) => { put(e.target.value); redraw(); } }, ...list.map((v) => el('option', { value: v }, t(words + v)))); s.value = value; return s; };
  field('mc-colors-shape', t('app.colors.panel.shape'), pick('mc-colors-shape', SHAPES, 'app.colors.shape.', set.shape, (v) => { tool.drop(); tool.h.overlay(null); set.shape = v; if (v !== 'brush' && set.mode !== 'erase') set.mode = 'paint'; }));
  const brush = set.shape === 'brush';
  field('mc-colors-mode', t('app.colors.panel.mode'), pick('mc-colors-mode', brush ? MODES : ['paint', 'erase'], 'app.colors.mode.', set.mode, (v) => { set.mode = v; }));
  const color = el('input', { type: 'color', id: 'mc-colors-color', value: set.hex, onchange: (e) => { set.hex = e.target.value; set.rgb = null; } });
  field('mc-colors-color', t('app.colors.panel.color'), color);
  const num = (id, value, min, max, put, step) => { const i = el('input', { type: 'number', id, className: 'mc-input', value: String(value), min: String(min), max: String(max), step }); i.addEventListener('change', () => { const v = Number(i.value); if (!(v >= min && v <= max)) { host.print(t('app.mesh.adjust.range', { min, max })); i.value = String(value); return; } put(v); redraw(); }); return i; };
  if (brush) {
    field('mc-colors-radius', t('app.sculpt.panel.radius'), num('mc-colors-radius', set.radius, 4, 400, (v) => { set.radius = Math.round(v); }, '1'));
    field('mc-colors-strength', t('app.sculpt.panel.strength'), num('mc-colors-strength', set.strength, 0.01, 1, (v) => { set.strength = v; }, '0.05'));
    field('mc-colors-edge', t('app.colors.panel.edge'), pick('mc-colors-edge', EDGES, 'app.colors.edge.', set.edge, (v) => { set.edge = v; }));
    field('mc-colors-sym', t('app.sculpt.panel.sym'), el('input', { type: 'checkbox', id: 'mc-colors-sym', checked: set.sym === 'x', onchange: (e) => { set.sym = e.target.checked ? 'x' : ''; redraw(); } }));
  }
  if (set.shape === 'lasso') field('mc-colors-through', t('app.colors.panel.through'), el('input', { type: 'checkbox', id: 'mc-colors-through', checked: set.through, onchange: (e) => { set.through = e.target.checked; redraw(); } }));
  let bandFields = null;
  if (set.shape === 'band') {
    // the heights start at the mesh's own lowest and highest points
    if (!set.band || set.bandOf !== tool.defId) { set.band = heights(tool); set.bandOf = tool.defId; }   // then the last band painted on it
    const len = (id, k) => {
      const i = el('input', { type: 'text', id, className: 'mc-input', value: formatLength(set.band[k], host.units), dataset: { comma: '' } });   // MW.1746
      i.addEventListener('change', () => { let v = null; try { v = parseLength(i.value, host.units); } catch { v = null; } if (!Number.isFinite(v)) { host.print(t('app.colors.band.bad')); i.value = formatLength(set.band[k], host.units); return; } set.band[k] = v; });
      return i;
    };
    bandFields = [len('mc-colors-from', 0), len('mc-colors-to', 1)];
    field('mc-colors-from', t('app.colors.panel.from'), bandFields[0]);
    field('mc-colors-to', t('app.colors.panel.to'), bandFields[1]);
  }
  field('mc-colors-show', t('app.colors.panel.show'), pick('mc-colors-show', SHOWS, 'app.colors.show.', host.view.colorShow || 'over', (v) => setShow(host.view, v)));
  const btn = (act, label, fn, pressed) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { colors: act }, ...(pressed === undefined ? {} : { 'aria-pressed': String(pressed) }), onclick: fn }, label);
  box.append(props,
    el('div', { className: 'mc-colors-actions d-flex flex-wrap gap-1 my-2' },
      set.shape === 'band' ? btn('band', t('app.colors.band.paint'), () => tool.band(set.band[0], set.band[1])) : null,
      btn('fill', t(tool.faces ? 'app.colors.fill_faces' : 'app.colors.fill'), () => tool.fill()),
      btn('pick', t('app.colors.pick'), () => { set.picking = !set.picking; redraw(); }, set.picking),
      btn('back', t('app.colors.back'), back)),
    el('p', { className: 'mc-note' }, t(brush ? 'app.colors.panel.how' : 'app.colors.panel.how_faces')),
    el('p', { className: 'mc-note' }, t('app.colors.panel.show_note_render')));
}

registerTool('meshcolors', PaintColorsTool);
