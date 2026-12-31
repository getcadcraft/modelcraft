/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws-curve.js — the Curve workspace (0.7 MD.6): edit a curve object's points (mesh/curve-tool.js) and its shape
 * (mesh/curve-panel.js); add Bézier, NURBS and poly curves and text as a curve. Follows PartCraft's workspace pattern
 * through workspaces.js. A curve object is opened by a double-click, or by selecting it and choosing Curve.
 *
 * Keys — both styles: A all (push-pull: Ctrl+A), Esc none (twice: back to Model), Delete / X delete, E extrude (a point
 * at the pointer; Ctrl+click too), W subdivide, C cyclic, Shift+R reverse, V / Shift+V / Alt+V auto / vector / free
 * handles (a switch gives points made by Ctrl+drag free handles); modeler G / R / S, push-pull M / Q / S move, turn, scale. Tab (modeler) back to Model.
 */
import { registerWorkspace } from './workspaces.js';
import { CURVE_COMMANDS } from './mesh/curve-tool.js';
import { newCurve, curveMesh } from './mesh/curve.js';
import { curvePanel } from './mesh/curve-panel.js';
import { Mesh } from './mesh.js';
import { curveOutlines, effectiveCurve, INFLATE_DEFAULTS } from './mesh/inflate.js';
import { inflatePanel } from './mesh/inflate-panel.js';

const G = (cmd, icon) => ({ cmd: 'curve-' + cmd, icon, labelKey: 'app.curve.cmd.' + cmd, titleKey: 'app.curve.cmd.' + cmd + '.title' });
const KINDS = ['bezier', 'bezier-circle', 'nurbs', 'nurbs-circle', 'path', 'text'];

export const CURVE_WS = registerWorkspace({
  id: 'curve', labelKey: 'app.ws.curve', icon: 'bezier2',
  groups: [
    { labelKey: 'app.curve.group.points', items: [G('select-all', 'check2-all'), G('extrude', 'plus-circle'), G('subdivide', 'three-dots'), G('delete', 'trash'), G('grab', 'arrows-move'), G('rotate', 'arrow-clockwise'), G('scale', 'arrows-angle-expand')] },
    { labelKey: 'app.curve.group.spline', items: [G('cyclic', 'arrow-repeat'), G('reverse', 'arrow-left-right'), G('handles-auto', 'bezier'), G('handles-vector', 'slash-lg'), G('handles-free', 'vector-pen'), G('free-new', 'pencil-square')] },
    { labelKey: 'app.curve.group.type', items: [G('type-bezier', 'bezier2'), G('type-nurbs', 'activity'), G('type-poly', 'graph-up')] },
    { labelKey: 'app.curve.group.curve', items: [G('add', 'plus-square'), G('inflate', 'balloon'), G('to-mesh', 'box'), G('done', 'box-arrow-left')] },
  ],
  enter(host) { return enter(host); },
  exit(host) { leave(host); },
  command(cmd, host) { return command(cmd.slice(6), host); },
  keydown(ev, host) { return keydown(ev, host); },
  renderPanel(host, box) { return panel(host, box); },
  toolState(cmd, host) {
    const name = cmd.slice(6);
    if (name === 'add' || name === 'done') return { ok: true };
    if (name === 'free-new') return { ok: true, pressed: !!host.settings.curveFreeNew };
    if (host.inflate && name !== 'inflate') return { ok: false, why: host.t('app.inflate.why.open') };
    return editing(host) ? { ok: true } : { ok: false, why: host.t('app.curve.why.no_curve') };
  },
  changed(host) {
    const tool = editing(host);
    if (host.tools.name === 'curveedit' && (!tool || !tool.curve)) { host.setWorkspace('model'); return; }
    tool?.show();
  },
});

const editing = (host) => (host.tools.name === 'curveedit' ? host.tools.tool : null);

function enter(host) {
  const { model, t } = host;
  let target = host.meshPath || null;
  host.meshPath = null;
  if (!target && host.sel.length === 1 && host.sel[0].t === 'i') {
    const p = [...host.path, host.sel[0].id], d = model.context(p)?.def;
    if (d?.curve) target = p;
    else if (d) { host.print(t('app.curve.not_a_curve')); }
  }
  if (!target) { host.tools.set('select'); host.print(t('app.curve.pick_or_add')); host.renderPanel(); return true; }
  target = sourceOf(host, target) || target;   // 0.13 MW.84: an inflated object that follows its curve opens the curve
  start(host, target);
  return true;
}
function start(host, path) {
  host.parentPath = path.slice(0, -1);
  host.setPath(path);
  host.tools.set('curveedit', { path });
  host.tools.tool.show();
  host.renderPanel();
  host.print(host.t('app.curve.editing', { name: host.model.context(path)?.def.name || '' }));
}
function leave(host) {
  endInflate(host, false);
  const tool = editing(host), path = tool?.path;
  host.tools.set('select');
  host.view.setCurveEdit(null);
  if (path) { host.setPath(path.slice(0, -1)); host.selectPlacement(path); }
}

function command(name, host) {
  const { t } = host;
  if (name === 'inflate') return startInflate(host);
  if (host.inflate) { host.print(t('app.inflate.why.open')); return false; }
  if (name === 'done') { host.setWorkspace('model'); return true; }
  if (name === 'add') { addDialog(host); return true; }
  if (name === 'free-new') {   // 0.14 MW.469: new points made by a drag get free handles; kept in the app's settings
    host.settings.curveFreeNew = !host.settings.curveFreeNew;
    try { const o = JSON.parse(localStorage.getItem('modelcraft.settings') || '{}'); o.curveFreeNew = host.settings.curveFreeNew; localStorage.setItem('modelcraft.settings', JSON.stringify(o)); } catch { /* private window */ }
    host.print(t(host.settings.curveFreeNew ? 'app.curve.free_new.on' : 'app.curve.free_new.off'));
    host.renderPanel();
    return true;
  }
  const tool = editing(host);
  if (!tool) { host.print(t('app.curve.why.no_curve')); return false; }
  if (name === 'to-mesh') { const ok = toMesh(host, tool.defId); if (ok) host.setWorkspace('model'); return ok; }
  if (!CURVE_COMMANDS.includes(name)) return false;
  const ok = tool.command(name, host.cursor());
  host.renderPanel();
  return ok;
}
/** The curve object becomes a mesh (what it shows now, modifiers still on top), one undo step. */
export function toMesh(host, defId) {
  const d = host.model.def(defId);
  if (!d?.curve) return false;
  const made = curveMesh(effectiveCurve(host.model.defs, d.curve));
  if (!made.faceCount) { host.print(host.t('app.curve.nothing_to_mesh')); return false; }
  try {
    host.model.meshEdit(defId, host.t('app.curve.undo.to_mesh'), (me, dd) => {
      const all = [];
      for (let f = 0; f < me.nf; f++) if (!me.faceDead(f)) all.push(f);
      if (all.length) me.removeFaces(all);
      me.appendMesh(made);
      dd.curve = null;   // the link to the curve (inflate) ends with it
    });
  } catch (e) { host.print(e.message); return false; }
  host.print(host.t('app.curve.to_mesh.done', { faces: made.faceCount }));
  return true;
}

function keydown(e, host) {
  const tool = editing(host);
  const k = e.key, l = k.length === 1 ? k.toLowerCase() : k, ctrl = e.ctrlKey || e.metaKey, alt = e.altKey, shift = e.shiftKey;
  const B = host.settings.keys === 'blender';
  const run = (c) => { command(c, host); return true; };
  if (!tool) {
    if ((B && k === 'Tab') || (!B && k === 'Escape')) { host.setWorkspace('model'); return true; }
    return false;
  }
  if (tool.op) {
    if (k === 'Escape') { tool.op.cancel(); return true; }
    if (k === 'Enter' || (!B && k === ' ')) { tool.T.safe(() => tool.op.confirm?.()); return true; }
    return tool.op.key?.(k, e) || false;
  }
  if (k === 'Delete' || (B && l === 'x' && !ctrl)) return run('delete');
  if (B && k === 'Tab') { host.setWorkspace('model'); return true; }
  if (k === 'Escape') { if (tool.sel.size) return run('select-none'); host.setWorkspace('model'); return true; }
  if (ctrl) { if (l === 'a') return run('select-all'); return false; }
  if (l === 'v') return run(alt ? 'handles-free' : shift ? 'handles-vector' : 'handles-auto');
  if (alt) { if (B && l === 'a') return run('select-none'); return false; }
  if (shift) { if (l === 'r') return run('reverse'); return false; }
  const map = B ? { a: 'select-all', e: 'extrude', w: 'subdivide', c: 'cyclic', g: 'grab', r: 'rotate', s: 'scale' } : { e: 'extrude', w: 'subdivide', c: 'cyclic', m: 'grab', q: 'rotate', s: 'scale' };
  if (map[l]) return run(map[l]);
  return false;
}

/** Add a curve: a list; the one picked is placed at the view's centre on the ground, open for editing. */
async function addDialog(host) {
  const { t } = host;
  const key = await host.ask({ title: t('app.curve.add.h'), text: t('app.curve.add.text'), buttons: [...KINDS.map((k) => [k, t('app.curve.kind.' + k), 'btn-line btn-sm-cc btn-xs-cc']), ['cancel', t('app.btn.cancel'), 'btn-line btn-sm-cc btn-xs-cc']] });
  if (!key || !KINDS.includes(key)) return;
  const size = niceSize(host.cam.height ? host.cam.height / 5 : host.cam.pixelSize() * host.view.h / 5);
  let curve;
  if (key === 'text') {
    const str = await host.askText(t('app.curve.text.h'), t('app.curve.text'), t('app.curve.text.default'));
    if (!str) return;
    curve = await textCurve(host, str, size / 2);
    if (!curve) return;
  } else curve = newCurve(key, size);
  const path = host.placeMesh(new Mesh(), t('app.curve.kind.' + key), { curve, label: t('app.curve.undo.add') });
  if (path) { if (editing(host)) host.tools.set('select'); start(host, path); }
}
function niceSize(x) {
  if (!(x > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(x)), m = x / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
/** Text as a curve object: the letters' outlines (our single-stroke font given a pen width) as closed flat splines, filled. */
export async function textCurve(host, str, height, weight = 0.14) {
  let M, T;
  try { host.print(host.t('app.text3d.loading')); [T, M] = await Promise.all([import('./text3d.js'), import('./solids.js').then((L) => L.manifold())]); }
  catch (e) { host.print(host.t('app.curve.text.failed')); return null; }
  const cs = T.textOutlines(M, str, { height, weight }), loops = cs.toPolygons();
  cs.delete?.();
  if (!loops.length) { host.print(host.t('app.curve.text.empty')); return null; }
  const splines = loops.map((L) => ({ type: 'poly', cyclic: true, resolution: 1, order: 4, points: L.map(([x, y]) => ({ p: [x, y, 0], hl: [x, y, 0], hr: [x, y, 0], h: 'vector', w: 1, radius: 1, tilt: 0 })) }));
  return { dim: '2d', fill: true, extrude: height * 0.05, bevel: { depth: 0, resolution: 2 }, caps: true, taper: [1], splines, text: { string: str, height, weight } };
}

function panel(host, box) {
  const { t, el } = host;
  const tool = editing(host);
  if (!tool || !tool.curve) {
    box.append(el('p', { className: 'mc-note' }, t('app.curve.panel.none')),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { curveAdd: '' }, onclick: () => addDialog(host) }, t('app.curve.cmd.add')));
    return t('app.ws.curve');
  }
  if (host.inflate) { box.append(inflateSessionPanel(host)); return t('app.ws.curve'); }
  if (host.curvePanel) box.append(host.curvePanel(tool.defId, tool.selPoints()));
  if (host.modPanel) box.append(host.modPanel(tool.defId));
  return t('app.ws.curve');
}

// ---- Inflate (0.13 MW.84) ----
/** The curve object an inflated one follows: the placement of its source beside it, else null. */
export function sourceOf(host, path) {
  const ctx = host.model.context(path), i = ctx?.def.curve?.inflate;
  if (!i || !i.follow || !i.src) return null;
  const parent = host.model.context(path.slice(0, -1));
  if (!parent) return null;
  for (const [iid, inst] of parent.def.insts) if (inst.def === i.src && host.model.defs.get(i.src)?.curve) return [...path.slice(0, -1), iid];
  return null;
}
const nice = (x) => { if (!(x > 0)) return 0.05; const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
/** Open Inflate on the curve being edited: the object is made live (a preview), OK keeps it as one undo step. */
function startInflate(host, tool = editing(host)) {
  const { t, model } = host;
  if (!tool) { host.print(t('app.curve.why.no_curve')); return false; }
  if (host.inflate) return true;
  const d = tool.def;
  if (d.curve.inflate) { host.print(t('app.inflate.err.already')); return false; }
  let out;
  try { out = curveOutlines(d.curve); } catch (e) { host.print(t('app.inflate.err.' + (e.code || 'failed'))); return false; }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const L of out.loops) for (const [x, y] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const settings = { ...INFLATE_DEFAULTS, heightMode: 'share', height: 0.35, detail: nice(Math.max(x1 - x0, y1 - y0) / 40), src: d.id };
  const path = tool.path, inst = model.context(path.slice(0, -1)).def.insts.get(path[path.length - 1]);
  host.inflate = { settings, srcPath: path.slice(), srcId: d.id, m: inst.m.slice(), name: d.name, iid: null, id: null };
  model.begin();
  if (!applyInflate(host)) { model.abort(); host.inflate = null; return false; }
  host.renderPanel();
  host.print(t('app.inflate.open'));
  return true;
}
function applyInflate(host) {
  const S = host.inflate, { model, t } = host;
  const src = model.def(S.srcId);
  // check first, so a refusal leaves the preview as it was (the curve may have been edited since)
  try { curveOutlines(src.curve); } catch (e) { host.print(t('app.inflate.err.' + (e.code || 'failed'))); return false; }
  const curve = { ...structuredClone(src.curve), dim: '2d', fill: false, extrude: 0, inflate: { ...S.settings } };
  const parentPath = S.srcPath.slice(0, -1);
  model.preview((m) => {
    const d = m.newMeshDef(new Mesh(), t('app.inflate.name', { name: S.name }));
    d.curve = curve;
    S.id = d.id;
    S.iid = m.place(m.context(parentPath).def, d.id, S.m);
  });
  host.view.builtFor = null; host.view.invalidate();
  return true;
}
function endInflate(host, keep) {
  const S = host.inflate;
  if (!S) return;
  host.inflate = null;
  if (keep) { host.model.commit(host.t('app.inflate.undo')); host.print(host.t('app.inflate.done')); }
  else host.model.abort();
  host.view.builtFor = null; host.view.invalidate();
}
function inflateSessionPanel(host) {
  const { t, el } = host, S = host.inflate;
  const buttons = el('div', { className: 'mc-row' },
    el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { inflateOk: '' }, onclick: () => { endInflate(host, true); host.renderPanel(); } }, t('app.inflate.ok')),
    el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { inflateCancel: '' }, onclick: () => { endInflate(host, false); host.renderPanel(); } }, t('app.btn.cancel')));
  return inflatePanel({
    settings: S.settings, el, t, units: host.units, formatLength: host.formatLength, parseLength: host.parseLength, print: host.print, buttons,
    put: (k, v) => {
      const was = { ...S.settings };
      S.settings[k] = v;
      if (k === 'heightMode') {   // keep the same look: convert the number
        const D = widest(host, S);
        S.settings.height = v === 'share' ? Math.min(10, was.height / (2 * D)) : was.height * 2 * D;
      }
      if (!applyInflate(host)) S.settings = was;
      host.renderPanel();
    },
  });
}
function widest(host, S) {
  const { loops } = curveOutlines(host.model.def(S.srcId).curve);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const L of loops) for (const [x, y] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return Math.max(1e-9, Math.min(x1 - x0, y1 - y0) / 2);   // about D for a convex shape
}
/** Inflate from the Model workspace (the Draw menu): the selected curve object opens in the Curve workspace with Inflate. */
export function inflateSelected(host, setWs) {
  const { t, model } = host;
  if (host.sel.length === 1 && host.sel[0].t === 'i') {
    const p = [...host.path, host.sel[0].id], d = model.context(p)?.def;
    if (d?.curve) { host.meshPath = p; setWs('curve'); const tool = editing(host); return tool ? startInflate(host, tool) : false; }
  }
  host.print(t('app.inflate.pick'));
  return false;
}
