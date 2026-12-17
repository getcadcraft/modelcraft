/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws-sculpt.js — the Sculpt workspace (0.7 MD.7): brushes on a mesh (mesh/sculpt-tool.js, mesh/sculpt.js). Follows
 * PartCraft's workspace pattern through workspaces.js. The mask shows darker while it is open.
 *
 * Keys — both styles: D draw, C clay, S smooth, G grab, I inflate, Shift+C crease, P pinch, T flatten, M mask; [ and ]
 * the brush's size, Shift+[ and Shift+] its strength; Ctrl while stroking takes away, Shift smooths; X symmetry; Alt+M
 * clears the mask, Ctrl+I turns it over; Esc (Tab with the modeler keys) back to Model.
 */
import { registerWorkspace } from './workspaces.js';
import { BRUSHES, SCULPT_DEFAULTS, symAxes } from './mesh/sculpt-tool.js';
import { Sculptor } from './mesh/sculpt.js';

const ICON = { draw: 'brush', clay: 'layers', smooth: 'droplet', grab: 'hand-index', inflate: 'circle', crease: 'slash-lg', pinch: 'arrows-angle-contract', flatten: 'dash-lg', mask: 'mask', drag: 'arrows-move', spike: 'caret-up-fill', attract: 'magnet', shrink: 'dash-circle-dotted', bubble: 'droplet-half', color: 'palette' };
const G = (cmd, icon) => ({ cmd: 'sculpt-' + cmd, icon, labelKey: 'app.sculpt.cmd.' + cmd, titleKey: 'app.sculpt.cmd.' + cmd + '.title' });

export const SCULPT_WS = registerWorkspace({
  id: 'sculpt', labelKey: 'app.ws.sculpt', icon: 'brush',
  groups: [
    { labelKey: 'app.sculpt.group.brush', items: BRUSHES.map((b) => G(b, ICON[b])) },
    { labelKey: 'app.sculpt.group.options', items: [G('invert', 'dash-circle'), G('symmetry', 'symmetry-vertical'), G('detail', 'triangle'), G('reduce', 'funnel'), G('mask-clear', 'eraser'), G('mask-invert', 'circle-half'), G('done', 'box-arrow-left')] },
  ],
  enter(host) { return enter(host); },
  exit(host) { leave(host); },
  command(cmd, host) { return command(cmd.slice(7), host); },
  keydown(ev, host) { return keydown(ev, host); },
  renderPanel(host, box) { return panel(host, box); },
  toolState(cmd, host) {
    const name = cmd.slice(7), set = settings(host);
    if (name === 'done') return { ok: true };
    if (!sculpting(host)) return { ok: false, why: host.t('app.mesh.why.no_mesh') };
    if (BRUSHES.includes(name)) return { ok: true, pressed: set.brush === name };
    if (name === 'invert') return { ok: true, pressed: !!set.invert };
    if (name === 'symmetry') return { ok: true, pressed: symAxes(set.sym).includes('x') };
    if (name === 'reduce') return { ok: true, pressed: set.reduce > 0 };
    if (name === 'detail') return { ok: true, pressed: set.detail > 0 };
    return { ok: true };
  },
  changed(host) {
    const tool = sculpting(host);
    if (host.tools.name === 'meshsculpt' && (!tool || !tool.mesh)) host.setWorkspace('model');
  },
});

const sculpting = (host) => (host.tools.name === 'meshsculpt' ? host.tools.tool : null);
const settings = (host) => host.tools.meshSculpt || (host.tools.meshSculpt = { ...SCULPT_DEFAULTS });

/** 0.13 MW.84: editing an inflated shape as a mesh ends its link to the curve: asked once; yes turns it into a mesh and opens it. */
async function askEndLink(host, path, ws) {
  const { t } = host;
  const k = await host.ask({ title: t('app.inflate.unlink.h'), text: t('app.inflate.unlink.text'), buttons: [['yes', t('app.inflate.unlink.yes'), 'btn-line btn-sm-cc btn-xs-cc'], ['no', t('app.btn.cancel'), 'btn-line btn-sm-cc btn-xs-cc']] });
  if (k !== 'yes') return;
  const { toMesh } = await import('./ws-curve.js');
  const id = host.model.context(path)?.def.id;
  if (!id || !toMesh(host, id)) return;
  host.meshPath = path;
  host.setWorkspace('model'); host.setWorkspace(ws);
}

function enter(host) {
  const { model, t } = host;
  let target = host.meshPath || null;
  host.meshPath = null;
  if (!target && host.sel.length === 1 && host.sel[0].t === 'i') {
    const p = [...host.path, host.sel[0].id], d = model.context(p)?.def;
    if (d?.curve?.inflate) { askEndLink(host, p, 'sculpt'); host.tools.set('select'); host.renderPanel(); return true; }
    if (d?.soft) host.print(t('app.soft.is_soft'));
    if (d?.grow) host.print(t('app.grow.is_grown'));
    else if (d?.curve) host.print(t('app.mesh.is_curve'));
    else if (d?.mesh) target = p;
    else if (d) {
      // a group or component becomes a mesh first (one undo step), as in the Mesh workspace
      try { model.change(t('app.undo.to_mesh'), (m) => m.toMesh(m.context(host.path).def, host.sel[0].id)); } catch (e) { host.print(e.message); return false; }
      target = p;
      host.print(t('app.mesh.converted'));
    }
  }
  if (!target) { host.tools.set('select'); host.print(t('app.sculpt.pick')); host.renderPanel(); return true; }
  host.parentPath = target.slice(0, -1);
  host.setPath(target);
  host.tools.set('meshsculpt', { path: target });
  host.view.showMask = true; host.view.dropCache(); host.view.builtFor = null;
  host.tip(host.tools.tool.hint);
  host.renderPanel();
  host.print(t('app.sculpt.editing', { name: model.context(target)?.def.name || '' }));
  return true;
}
function leave(host) {
  const tool = sculpting(host), path = tool?.path;
  host.tools.set('select');
  host.view.showMask = false; host.view.dropCache(); host.view.builtFor = null;
  host.tools.host.overlay?.(null);
  if (path) { host.setPath(path.slice(0, -1)); host.selectPlacement(path); }
  host.view.invalidate();
}

function command(name, host) {
  const { t } = host, set = settings(host), tool = sculpting(host);
  if (name === 'done') { host.setWorkspace('model'); return true; }
  if (!tool) { host.print(t('app.mesh.why.no_mesh')); return false; }
  const after = () => { host.tip(tool.hint); host.renderPanel(); };
  if (BRUSHES.includes(name)) { set.brush = name; after(); return true; }
  switch (name) {
    case 'invert': set.invert = !set.invert; after(); return true;
    case 'symmetry': { const a = symAxes(set.sym); set.sym = a.includes('x') ? a.replace('x', '') : 'x' + a; set.sym = symAxes(set.sym); host.print(t(set.sym ? 'app.sculpt.sym.axes' : 'app.sculpt.sym.none', { axes: set.sym.toUpperCase().split('').join(', ') })); after(); return true; }
    case 'reduce': set.reduce = set.reduce > 0 ? 0 : set.detail > 0 ? Math.max(1, Math.round(set.detail * 0.75)) : 6; host.print(t(set.reduce > 0 ? 'app.sculpt.reduce.on' : 'app.sculpt.reduce.off', { px: set.reduce })); after(); return true;
    case 'detail': return toggleDetail(host, tool, set);
    case 'mask-clear':
    case 'mask-invert':
      try { host.model.meshEdit(tool.defId, t('app.sculpt.undo.' + name.replace('-', '_')), (m) => { const S = new Sculptor(m); return name === 'mask-clear' ? S.maskAll(0) : S.maskInvert(); }); } catch (e) { host.print(e.message); return false; }
      tool.S = null; host.view.dropCache(); host.changed(); after();
      return true;
    default: return false;
  }
}
/** Dynamic detail needs triangles: a mesh with bigger faces is made of triangles first (asked, one undo step). */
async function toggleDetail(host, tool, set) {
  const { t } = host;
  if (set.detail > 0) { set.detail = 0; host.print(t('app.sculpt.detail.off')); host.renderPanel(); return true; }
  const m = tool.mesh;
  let big = 0;
  for (let f = 0; f < m.nf; f++) if (!m.faceDead(f) && m.faceSize(f) !== 3) big++;
  if (big) {
    const ok = await host.ask({ title: t('app.sculpt.detail.h'), text: t('app.sculpt.detail.triangulate', { n: big }), buttons: [['yes', t('app.sculpt.detail.yes'), 'btn-plot btn-sm-cc btn-xs-cc'], ['no', t('app.btn.cancel'), 'btn-line btn-sm-cc btn-xs-cc']] });
    if (ok !== 'yes') return false;
    try { host.model.meshEdit(tool.defId, t('app.sculpt.undo.triangulate'), (me) => triangulateAll(me)); } catch (e) { host.print(e.message); return false; }
    tool.S = null; host.changed();
  }
  set.detail = 8;
  host.print(t('app.sculpt.detail.on', { px: set.detail }));
  host.renderPanel();
  return true;
}
/** Every face bigger than a triangle made of triangles (its corners' layers kept). */
export function triangulateAll(m) {
  const T = m.triangulate({ hidden: true }), byFace = new Map();
  for (let i = 0; i < T.n; i++) { const f = T.face[i]; if (m.faceSize(f) === 3) continue; let l = byFace.get(f); if (!l) byFace.set(f, (l = [])); l.push([T.tri[i * 3], T.tri[i * 3 + 1], T.tri[i * 3 + 2]]); }
  if (!byFace.size) return 0;
  const remove = [...byFace.keys()], add = [];
  for (const [f, tris] of byFace) for (const tr of tris) add.push({ verts: tr.map((h) => m.hV[h]), mat: m.fMat[f], from: f, corners: tr });
  m.replaceFaces(remove, add);
  return remove.length;
}

function keydown(e, host) {
  const tool = sculpting(host), set = settings(host);
  const k = e.key, l = k.length === 1 ? k.toLowerCase() : k, ctrl = e.ctrlKey || e.metaKey, alt = e.altKey, shift = e.shiftKey;
  const B = host.settings.keys === 'blender';
  const run = (c) => { command(c, host); host.renderPanel(); return true; };
  if ((B && k === 'Tab') || k === 'Escape') { if (tool?.stroke) { tool.escapeStep(); return true; } host.setWorkspace('model'); return true; }
  if (!tool) return false;
  if (ctrl && l === 'i') return run('mask-invert');
  if (alt && l === 'm') return run('mask-clear');
  if (ctrl || alt) return false;
  if (k === '[' || k === ']' || k === '{' || k === '}') {
    const up = k === ']' || k === '}';
    if (shift || k === '{' || k === '}') set.strength = Math.round(Math.max(0.05, Math.min(1, set.strength + (up ? 0.05 : -0.05))) * 100) / 100;
    else set.radius = Math.round(Math.max(4, Math.min(400, set.radius * (up ? 1.15 : 1 / 1.15))));
    host.tip(host.t('app.sculpt.size', { px: set.radius, s: set.strength }));
    host.renderPanel();
    return true;
  }
  if (shift && l === 'c') return run('crease');
  if (shift) return false;
  const map = { d: 'draw', c: 'clay', s: 'smooth', g: 'grab', i: 'inflate', p: 'pinch', t: 'flatten', m: 'mask', x: 'symmetry' };
  if (map[l]) return run(map[l]);
  return false;
}

function panel(host, box) {
  const { t, el } = host;
  const tool = sculpting(host), set = settings(host);
  if (!tool || !tool.mesh) { box.append(el('p', { className: 'mc-note' }, t('app.sculpt.panel.none'))); return t('app.ws.sculpt'); }
  const props = el('div', { className: 'mc-props mc-mod-props' });
  const field = (id, label, input) => props.append(el('label', { for: id, className: 'k' }, label), el('span', { className: 'v' }, input));
  const br = el('select', { id: 'mc-sculpt-brush', className: 'mc-select', onchange: (e) => { set.brush = e.target.value; host.tip(tool.hint); host.renderPanel(); } }, ...BRUSHES.map((b) => el('option', { value: b }, t('app.sculpt.brush.' + b))));
  br.value = set.brush;
  field('mc-sculpt-brush', t('app.sculpt.panel.brush'), br);
  const num = (id, value, min, max, put, step = 'any') => { const i = el('input', { type: 'number', id, className: 'mc-input', value: String(value), min: String(min), max: String(max), step }); i.addEventListener('change', () => { const v = Number(i.value); if (!(v >= min && v <= max)) { host.print(t('app.mesh.adjust.range', { min, max })); i.value = String(value); return; } put(v); host.renderPanel(); }); return i; };
  field('mc-sculpt-radius', t('app.sculpt.panel.radius'), num('mc-sculpt-radius', set.radius, 4, 400, (v) => { set.radius = Math.round(v); }, '1'));
  field('mc-sculpt-strength', t('app.sculpt.panel.strength'), num('mc-sculpt-strength', set.strength, 0.01, 1, (v) => { set.strength = v; }, '0.05'));
  const chk = (id, label, on, put) => field(id, label, el('input', { type: 'checkbox', id, checked: !!on, onchange: (e) => { put(e.target.checked); host.renderPanel(); } }));
  chk('mc-sculpt-invert', t('app.sculpt.panel.invert'), set.invert, (v) => { set.invert = v; });
  for (const a of ['x', 'y', 'z']) chk('mc-sculpt-sym-' + a, t('app.sculpt.panel.sym_' + a), symAxes(set.sym).includes(a), (v) => { const cur = symAxes(set.sym).replace(a, ''); set.sym = symAxes(v ? cur + a : cur); });
  chk('mc-sculpt-reduce', t('app.sculpt.panel.reduce'), set.reduce > 0, (v) => { set.reduce = v ? (set.detail > 0 ? Math.max(1, Math.round(set.detail * 0.75)) : 6) : 0; });
  if (set.reduce > 0) field('mc-sculpt-reduce-len', t('app.sculpt.panel.reduce_len'), num('mc-sculpt-reduce-len', set.reduce, 0.5, 100, (v) => { set.reduce = v; }, '0.5'));
  if (set.brush === 'color') field('mc-sculpt-color', t('app.sculpt.panel.color'), el('input', { type: 'color', id: 'mc-sculpt-color', value: set.color || '#e02020', onchange: (e) => { set.color = e.target.value; } }));
  if (set.brush === 'attract') {
    // the target: any other mesh next to this one in the model
    const parent = host.model.context(tool.path.slice(0, -1)), opts = [];
    for (const [id, inst] of parent?.def.insts || []) { const d = host.model.def(inst.def); if (d?.mesh && d.id !== tool.defId) opts.push([id, inst.name || d.name || id]); }
    const sel = el('select', { id: 'mc-sculpt-target', className: 'mc-select', onchange: (e) => { set.target = e.target.value; } }, el('option', { value: '' }, t('app.sculpt.panel.target_none')), ...opts.map(([id, nm]) => el('option', { value: String(id) }, nm)));
    sel.value = String(set.target || '');
    field('mc-sculpt-target', t('app.sculpt.panel.target'), sel);
  }
  chk('mc-sculpt-psize', t('app.sculpt.panel.psize'), set.pressureSize, (v) => { set.pressureSize = v; });
  chk('mc-sculpt-pstrength', t('app.sculpt.panel.pstrength'), set.pressureStrength, (v) => { set.pressureStrength = v; });
  if (set.detail > 0) field('mc-sculpt-detail', t('app.sculpt.panel.detail'), num('mc-sculpt-detail', set.detail, 2, 100, (v) => { set.detail = v; }, '1'));
  const me = tool.mesh;
  props.append(el('span', { className: 'k' }, t('app.sculpt.panel.tris')), el('span', { className: 'v', dataset: { sculptTris: '' } }, String(me.triangulate().n)));
  props.append(el('span', { className: 'k' }, t('app.mesh.panel.total')), el('span', { className: 'v', dataset: { sculptInfo: '' } }, t('app.mesh.panel.counts', { v: me.vertexCount, e: me.edgeCount, f: me.faceCount })));
  box.append(props, el('p', { className: 'mc-note' }, t('app.sculpt.panel.how')));
  return t('app.ws.sculpt');
}
