/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grow/fur-mc.js — fur and hair on the page: add it to a mesh, its Entity info section, the comb and paint brush, the lines
 * the view draws, and turning it into cards. `furHost(env)` is set once by modelcraft.js.
 */
import * as THREE from 'three';
import { Mesh } from '../mesh.js';
import { Tool, registerTool } from '../tools.js';
import { apply, applyDir, invert, norm } from '../vec.js';
import { t } from '../i18n.js';
import { formatLength, parseLength } from '../units.js';
import { newFur, addGuide, hitMesh, toRest, strandLines, furCards, LIMITS, LAYER_LENGTH, LAYER_DENSITY } from './fur.js';
import { furOf } from './fur-grown.js';

let env = null;   // {model, host, cam, view, tools, el, print, scheduleInfo, selectPlacement, parentPath(), toModel()}
/** The brush: its radius on screen and the value the paint modes lay down (0 = bald). */
export const BRUSH = { radius: 50, value: 0 };

const redraw = () => { env.view.builtFor = null; env.view.invalidate(); };

export function furHost(e) {
  env = e;
  const drawn = new Map();   // def id → {grown, colour, lines}
  let material = null;
  e.view.fur = (def) => {
    const grown = furOf(def);
    if (!grown?.n) return [];
    let c = drawn.get(def.id);
    const colour = def.fur.colour + def.fur.tip;
    if (!c || c.grown !== grown || c.colour !== colour) {
      c?.lines.dispose();
      const l = strandLines(grown, def.fur.colour, def.fur.tip), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(l.position, 3));
      g.setAttribute('color', new THREE.BufferAttribute(l.color, 3));
      drawn.set(def.id, (c = { grown, colour, lines: g }));
    }
    material ||= new THREE.LineBasicMaterial({ vertexColors: true, clippingPlanes: e.view.clip });
    return [new THREE.LineSegments(c.lines, material)];
  };
}

/** The picked object as a mesh without fur yet: its placement path, or null with a line saying why. */
function target() {
  const { model, host, print } = env;
  if (host.sel.length !== 1 || host.sel[0].t !== 'i') { print(t('app.fur.err.pick')); return null; }
  const path = [...host.path, host.sel[0].id], def = model.context(path)?.def;
  if (!def) return null;
  if (def.grow || def.curve || def.soft) { print(t('app.fur.err.made')); return null; }
  if (def.fur) { print(t('app.fur.err.has')); return null; }
  if (!def.mesh) {
    // a group or component becomes a mesh first (one undo step), as Convert to mesh does
    try { model.change(t('app.undo.to_mesh'), (m) => m.toMesh(m.context(host.path).def, host.sel[0].id)); } catch (e) { print(e.message); return null; }
  }
  return path;
}

function areaOf(mesh) {
  const T = mesh.triangulate(), P = mesh.P, hV = mesh.hV;
  let sum = 0;
  for (let i = 0; i < T.n; i++) {
    const [a, b, c] = [0, 1, 2].map((k) => hV[T.tri[i * 3 + k]] * 3);
    const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
    sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return sum;
}

export function addFur() {
  env.toModel();
  const path = target();
  if (!path) return false;
  const { model, print, scheduleInfo, selectPlacement } = env;
  const def = model.context(path).def;
  model.change(t('app.fur.undo.add'), () => { def.fur = newFur(areaOf(def.shown), 1 + Math.floor(Math.random() * 9999)); }, [def.id]);
  selectPlacement(path);
  redraw(); scheduleInfo();
  print(t('app.fur.added', { n: furOf(def)?.n || 0 }));
  return true;
}

function change(defId, label, fn) {
  env.model.change(label, (m) => { const d = m.def(defId), next = structuredClone(d.fur); fn(next); d.fur = next; }, [defId]);
  redraw(); env.scheduleInfo();
}

/** The fur's strips as an object of its own where the furred one is; the fur comes off the mesh (one undo step). */
export function furToCards(defId, path) {
  const { model, host, print, scheduleInfo } = env;
  const def = model.def(defId), grown = furOf(def);
  if (!grown?.n) { print(t('app.fur.err.none')); return false; }
  const made = furCards(grown, def.fur), inst = model.context(path.slice(0, -1)).def.insts.get(path.at(-1));
  if (!inst) return false;
  if (env.tools.name === 'furbrush') env.tools.set('select');
  model.change(t('app.fur.undo.cards'), (m) => {
    const d = m.newMeshDef(Mesh.fromArrays(made), m.uniqueName(t('app.fur.cards.name')));
    m.place(m.context(path.slice(0, -1)).def, d.id, inst.m.slice());
    m.def(defId).fur = null;
  });
  redraw(); scheduleInfo(); host.changed?.();
  print(t('app.fur.cards.done', { n: made.cards }));
  return true;
}

export function furSection(defId, path) {
  const { model, el, print, scheduleInfo, tools } = env;
  const def = model.def(defId), f = def.fur, units = model.units;
  const box = el('section', { className: 'mc-mods mc-grow mc-fur', dataset: { fur: defId } }, el('h3', { className: 'mc-h' }, t('app.fur.h')));
  const rows = [];
  const row = (id, label, control) => rows.push(el('label', { for: id, className: 'k' }, label), el('span', { className: 'v' }, control));
  const text = (id, key, value, read) => {
    const inp = el('input', { type: 'text', id, className: 'mc-input', value, spellcheck: false, dataset: { comma: '' } });   // MW.1746: data-comma reads 2,5
    inp.addEventListener('change', () => {
      const v = read(inp.value.trim()), [lo, hi] = LIMITS[key];
      if (v === null || !(v >= lo && v <= hi)) { print(t('app.grow.err.number')); inp.value = value; return; }
      change(defId, t('app.fur.undo.settings'), (x) => { x[key] = v; });
    });
    row(id, t('app.fur.' + key), inp);
  };
  const number = (s) => (s === '' || !Number.isFinite(Number(s)) ? null : Number(s));
  const length = (s) => parseLength(s, units);
  let dragging = false;
  const slider = (id, key, lo, hi, step, show) => {
    const out = el('output', { for: id }, show(f[key]));
    const inp = el('input', { type: 'range', id, min: String(lo), max: String(hi), step: String(step), value: String(f[key]) });
    inp.addEventListener('input', () => {
      const v = Number(inp.value);
      out.textContent = show(v);
      if (!dragging) { dragging = true; model.begin(); }
      model.preview((m) => { const d = m.def(defId); d.fur = { ...d.fur, [key]: v }; }, [defId]);
      redraw();
    });
    inp.addEventListener('change', () => { if (!dragging) return; dragging = false; model.commit(t('app.fur.undo.settings')); redraw(); scheduleInfo(); });
    row(id, t('app.fur.' + key), el('span', { className: 'mc-grow-slide' }, inp, out));
  };
  const percent = (v) => Math.round(v * 100) + '%';
  text('mc-fur-seed', 'seed', String(f.seed), (s) => { const v = number(s); return v === null ? null : Math.round(v); });
  text('mc-fur-density', 'density', String(f.density), number);
  text('mc-fur-length', 'length', formatLength(f.length, units), length);
  text('mc-fur-radius', 'radius', formatLength(f.radius, units), length);
  slider('mc-fur-curl', 'curl', 0, 1, 0.01, percent);
  slider('mc-fur-turns', 'turns', 0, 12, 0.5, String);
  slider('mc-fur-clump', 'clump', 0, 1, 0.01, percent);
  slider('mc-fur-frizz', 'frizz', 0, 1, 0.01, percent);
  for (const key of ['colour', 'tip']) {
    const inp = el('input', { type: 'color', id: 'mc-fur-' + key, value: f[key] });
    inp.addEventListener('change', () => change(defId, t('app.fur.undo.settings'), (x) => { x[key] = inp.value; }));
    row('mc-fur-' + key, t('app.fur.' + key), inp);
  }
  box.append(el('div', { className: 'mc-props mc-mod-props' }, ...rows));

  const btn = (label, data, onclick, extra = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: data, onclick, ...extra }, label);
  const tool = tools.name === 'furbrush' && tools.tool.defId === defId ? tools.tool.mode : '';
  const brush = (mode, label) => btn(t(label), { furTool: mode }, () => {
    if (tool === mode) tools.set('select'); else tools.set('furbrush', { path, mode });
    scheduleInfo();
  }, { 'aria-pressed': String(tool === mode) });
  box.append(el('div', { className: 'mc-fur-tools' }, brush('comb', 'app.fur.comb'), brush('length', 'app.fur.paint.length'), brush('density', 'app.fur.paint.density')));
  const size = el('input', { type: 'range', id: 'mc-fur-brush', min: '8', max: '200', step: '1', value: String(BRUSH.radius) });
  size.addEventListener('input', () => { BRUSH.radius = Number(size.value); });
  const value = el('input', { type: 'range', id: 'mc-fur-value', min: '0', max: '1', step: '0.05', value: String(BRUSH.value) });
  const shown = el('output', { for: 'mc-fur-value' }, percent(BRUSH.value));
  value.addEventListener('input', () => { BRUSH.value = Number(value.value); shown.textContent = percent(BRUSH.value); });
  box.append(el('div', { className: 'mc-props mc-mod-props' },
    el('label', { for: 'mc-fur-brush', className: 'k' }, t('app.fur.brush')), el('span', { className: 'v' }, size),
    el('label', { for: 'mc-fur-value', className: 'k' }, t('app.fur.paint.value')), el('span', { className: 'v' }, el('span', { className: 'mc-grow-slide' }, value, shown))));
  box.append(el('p', { className: 'mc-note', dataset: { furMade: '' } }, t('app.fur.made', { n: furOf(def)?.n || 0 })));
  const grown = furOf(def);
  if (grown && grown.wanted > LIMITS.strands) box.append(el('p', { className: 'mc-note' }, t('app.fur.capped', { max: LIMITS.strands, wanted: grown.wanted })));
  box.append(el('div', { className: 'mc-fur-tools' },
    btn(t('app.fur.comb.clear'), { furClear: 'comb' }, () => change(defId, t('app.fur.undo.comb_clear'), (x) => { x.guides = []; })),
    btn(t('app.fur.paint.clear'), { furClear: 'paint' }, () => clearPaint(defId)),
    btn(t('app.fur.cards'), { furCards: '' }, () => furToCards(defId, path)),
    btn(t('app.fur.remove'), { furRemove: '' }, () => {
      if (tools.name === 'furbrush') tools.set('select');
      model.change(t('app.fur.undo.remove'), (m) => { m.def(defId).fur = null; }, [defId]);
      redraw(); scheduleInfo();
    })));
  return box;
}

/** Both painted maps back to full. */
export function clearPaint(defId) {
  const { model } = env, def = model.def(defId), m = def?.mesh;
  if (!m) return;
  const names = [LAYER_LENGTH, LAYER_DENSITY].filter((n) => m.hasAttr(n));
  if (!names.length) return;
  model.meshEdit(defId, t('app.fur.undo.paint_clear'), (me) => { for (const n of names) for (let v = 0; v < me.nv; v++) if (!me.vertDead(v)) me.setAttr(n, v, [1]); });
  redraw(); env.scheduleInfo();
}

/** The comb ('comb') and the two paint brushes ('length', 'density'); Shift paints back to full. A drag is one undo step. */
class FurBrush extends Tool {
  constructor(T, name, arg = {}) {
    super(T, name);
    this.path = (arg.path || []).slice(); this.mode = arg.mode || 'comb';
    const def = this.h.model.context(this.path)?.def;
    if (!def?.mesh || !def.fur) throw new Error(t('app.fur.err.none'));
    this.defId = def.id; this.stroke = null;
  }
  get hint() { return t(this.mode === 'comb' ? 'app.fur.hint.comb' : 'app.fur.hint.paint'); }
  get busy() { return !!this.stroke; }
  set busy(x) { /* a stroke says */ }
  get def() { return this.h.model.def(this.defId); }
  hitAt(ev) {
    const def = this.def, W = this.h.model.context(this.path)?.m;
    if (!def?.mesh || !W) return null;
    const shown = def.shown, rest = def.mesh, iv = invert(W), r = this.h.cam.ray(ev.x, ev.y);
    const T = shown.triangulate(), hit = hitMesh(shown, T, apply(iv, r.o), norm(applyDir(iv, r.d)));
    if (!hit) return null;
    const same = shown.nv === rest.nv && shown.nf === rest.nf;
    const ids = [0, 1, 2].map((k) => (same ? rest : shown).hV[T.tri[hit.tri * 3 + k]]);
    const P = (same ? rest : shown).P, at = [0, 1, 2].map((c) => hit.w[0] * P[ids[0] * 3 + c] + hit.w[1] * P[ids[1] * 3 + c] + hit.w[2] * P[ids[2] * 3 + c]);
    const scale = Math.hypot(W[0], W[1], W[2]) || 1, radius = (BRUSH.radius * this.h.cam.pixelSize(apply(W, hit.p))) / scale;
    return { ...hit, T, shown, rest: same ? rest : shown, at, ids, radius };
  }
  overlay(ev, hit) { this.h.overlay({ brush: { x: ev.x, y: ev.y, r: BRUSH.radius, off: !hit, invert: !!ev.shift } }); }
  down(ev) {
    const hit = this.hitAt(ev);
    this.pressed = true;
    this.overlay(ev, hit);
    if (!hit) return;
    const model = this.h.model;
    if (this.mode === 'comb') {
      model.begin();
      this.stroke = { guides: this.def.fur.guides, comb: true };
    } else {
      try { this.stroke = model.meshStroke(this.defId); } catch (e) { this.h.print(e.message); return; }
      this.dab(ev, hit);
    }
    this.last = hit;
  }
  move(ev) {
    const hit = this.hitAt(ev);
    this.overlay(ev, hit);
    if (!hit) return;
    if (!this.stroke) { if (this.pressed && ev.dragging !== false) this.down(ev); return; }
    const step = Math.hypot(hit.p[0] - this.last.p[0], hit.p[1] - this.last.p[1], hit.p[2] - this.last.p[2]);
    if (step < hit.radius * (this.stroke.comb ? 0.12 : 0.25)) return;
    if (this.stroke.comb) this.combDab(hit); else this.dab(ev, hit);
    this.last = hit;
  }
  combDab(hit) {
    const way = [0, 1, 2].map((k) => hit.p[k] - this.last.p[k]);
    const d = hit.rest === hit.shown ? way : toRest(hit.rest, hit.shown, hit.T, hit.tri, way);
    this.stroke.guides = addGuide(this.stroke.guides, hit.at, d, hit.radius);
    const guides = this.stroke.guides;
    this.h.model.preview((m) => { const def = m.def(this.defId); def.fur = { ...def.fur, guides }; }, [this.defId]);
    this.stroke.moved = true;
    redraw();
  }
  dab(ev, hit) {
    const name = this.mode === 'length' ? LAYER_LENGTH : LAYER_DENSITY, value = ev.shift ? 1 : BRUSH.value, r = hit.radius;
    this.stroke.dab((m) => {
      if (!m.hasAttr(name)) m.addAttr(name, 'vertex', 1, 'f32', 1);
      let near = -1, nd = Infinity;
      const put = (v, f) => { const w = m.attrArray(name)[v]; m.setAttr(name, v, [Math.min(1, Math.max(0, w + (value - w) * f))]); };
      for (let v = 0; v < m.nv; v++) {
        if (m.vertDead(v)) continue;
        const d = Math.hypot(m.P[v * 3] - hit.at[0], m.P[v * 3 + 1] - hit.at[1], m.P[v * 3 + 2] - hit.at[2]);
        if (d < nd) { nd = d; near = v; }
        if (d < r) put(v, Math.min(1, (1 - d / r) * 2.5));   // full over the middle 60 %, then a soft edge
      }
      if (nd >= r && near >= 0) put(near, 1);   // a brush smaller than the mesh's faces still paints
    });
    const def = this.def;
    def.rev++; this.h.model.bumpSafe();
    redraw();
  }
  up() {
    this.pressed = false;
    const s = this.stroke;
    if (!s) return;
    this.stroke = null;
    if (s.comb) this.h.model.commit(t('app.fur.undo.comb')); else s.end(t('app.fur.undo.paint'));
    redraw(); env.scheduleInfo(); this.h.changed?.();
  }
  key() { return false; }
  value() { return false; }
  drop() {
    const s = this.stroke;
    if (!s) return false;
    this.stroke = null;
    if (s.comb) this.h.model.abort(); else s.cancel();
    redraw(); this.h.changed?.();
    return true;
  }
  escapeStep() { return this.drop(); }
  cancel() { this.drop(); this.h.overlay(null); }
  finish() { if (this.stroke) { this.up(); return true; } return false; }
}
registerTool('furbrush', FurBrush);
