/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws-uv.js — the UV workspace (0.7 MD.5): the mesh open as in the Mesh workspace (the same tool, keys and selection) with
 * a UV editor beside the 3D view. Seams, unwrap (angle-based or conformal), projections (box, cylinder, sphere, as seen),
 * packing, a checker preview and a stretch display. Every change is one undo step on the mesh (mesh/uv.js inside
 * meshEdit). Follows PartCraft's workspace pattern through workspaces.js; the 3D view narrows to the left half while the
 * workspace is open (`.mc-stage-uv`).
 *
 * 0.14 MW.141: the panel's "Second UV set" part (for baked light): which set is shown and edited (1 | 2), Make, Copy from
 * first, Check and Remove, and a line saying how full the second set is and whether anything overlaps.
 *
 * Keys — both styles: U unwrap, Ctrl+E mark seams on the selected edges, Ctrl+Shift+E clear them; over the UV editor G /
 * R / S move, turn, scale the selected faces' UVs, L their island, F fit the square; the rest as in the Mesh workspace.
 */
import { registerWorkspace } from './workspaces.js';
import { enterMeshEdit, leaveMeshEdit, meshKeydown, meshEditing } from './ws-mesh.js';
import * as U from './mesh/uv.js';
import { UVEditor, uvPaint } from './mesh/uv-editor.js';
import { apply } from './vec.js';
import { openBakeDialog } from './bake-maps-dialog.js';

const G = (cmd, icon) => ({ cmd: 'uv-' + cmd, icon, labelKey: 'app.uv.cmd.' + cmd, titleKey: 'app.uv.cmd.' + cmd + '.title' });
const st = { editor: null, box: null, preview: null, stretchMode: 'angle', margin: 0.01, set: 1, size: 1024, marginPx: 4, checked: null };
const AUTO_CHECK = 100000;   // faces: above this the status waits for Check
/** The set shown and edited: the second only while the mesh has one. */
const layerOf = (m) => (st.set === 2 && m?.hasAttr(U.SECOND) ? U.SECOND : 'uv');
/** checkSet of the second set, kept until the mesh changes. */
function checkOf(m, now = false) {
  const c = st.checked;
  if (c && c.m === m && c.v === m.v) return c.r;
  if (!now && m.faceCount > AUTO_CHECK) return null;
  st.checked = { m, v: m.v, r: U.checkSet(m, U.SECOND) };
  return st.checked.r;
}
const statusText = (t, r) => [r.overlaps ? t('app.uv2.status.over', { used: Math.round(r.used * 100), n: r.overlaps }) : t('app.uv2.status.ok', { used: Math.round(r.used * 100) }),
  r.outside ? t('app.uv2.status.outside', { n: r.outside }) : '', r.empty ? t('app.uv2.status.empty', { n: r.empty }) : ''].filter(Boolean).join(' ');
const SELECT = ['mode-edge', 'mode-face', 'select-all', 'select-linked'];

export const UV_WS = registerWorkspace({
  id: 'uv', labelKey: 'app.ws.uv', icon: 'grid-3x3-gap',
  groups: [
    { labelKey: 'app.uv.group.select', items: [G('mode-edge', 'slash-lg'), G('mode-face', 'square-fill'), G('select-all', 'check2-all'), G('select-linked', 'diagram-2')] },
    { labelKey: 'app.uv.group.seams', items: [G('seam-mark', 'scissors'), G('seam-clear', 'eraser'), G('seam-sharp', 'bezier2'), G('seam-islands', 'bounding-box')] },
    { labelKey: 'app.uv.group.unwrap', items: [G('unwrap', 'map'), G('unwrap-conformal', 'map-fill'), G('project-box', 'box'), G('project-cylinder', 'cup'), G('project-sphere', 'globe'), G('project-view', 'camera')] },
    { labelKey: 'app.uv.group.arrange', items: [G('pack', 'grid-1x2'), G('rotate90', 'arrow-clockwise'), G('flip-u', 'symmetry-vertical')] },
    { labelKey: 'app.uv.group.bake', items: [G('bake', 'image')] },
    { labelKey: 'app.uv.group.show', items: [G('checker', 'grid-3x3'), G('stretch', 'thermometer-half'), G('done', 'box-arrow-left')] },
  ],
  enter(host) { return enter(host); },
  exit(host) { exit(host); },
  command(cmd, host) { return command(cmd.slice(3), host); },
  keydown(ev, host) { return keydown(ev, host); },
  renderPanel(host, box) { return panel(host, box); },
  toolState(cmd, host) {
    const name = cmd.slice(3);
    if (name === 'done') return { ok: true };
    if (!meshEditing(host)) return { ok: false, why: host.t('app.mesh.why.no_mesh') };
    if (name === 'checker' || name === 'stretch') return { ok: true, pressed: st.preview === name };
    return { ok: true };
  },
  changed(host) {
    const tool = meshEditing(host);
    if (host.tools.name === 'meshedit' && (!tool || !tool.mesh)) { host.setWorkspace('model'); return; }
    tool?.show();
    refresh(host);
  },
});

function enter(host) {
  if (enterMeshEdit(host) === false) return false;
  // the UV editor: the right half of the stage
  const stage = host.stage;
  stage.classList.add('mc-stage-uv');
  st.box = host.el('div', { className: 'mc-uv', dataset: { uvEditor: '' } });
  stage.append(st.box);
  st.editor = new UVEditor(host, st.box);
  const tool = meshEditing(host);
  if (tool) { st.editor.attach(tool); host.tip(host.t('app.uv.hint.editor')); }
  setPreview(host, st.preview);
  return true;
}
function exit(host) {
  uvPaint.provider?.reset();
  host.view.uvPreview = null; host.view.builtFor = null;
  st.editor?.destroy(); st.editor = null;
  st.box?.remove(); st.box = null;
  host.stage.classList.remove('mc-stage-uv');
  leaveMeshEdit(host);
  host.view.invalidate();
}
/** The editor and the preview follow the mesh (after an edit, an undo, a new selection). */
function refresh(host) {
  const tool = meshEditing(host);
  if (!st.editor) return;
  if (tool && st.editor.tool !== tool) st.editor.attach(tool);
  const layer = layerOf(tool?.mesh);
  st.editor.setLayer(layer);
  if (st.set === 2 && layer === 'uv' && tool) { st.set = 1; setPreview(host, st.preview); return; }   // the second set went (undo, remove)
  if (host.view.uvPreview && host.view.uvPreview.layer !== layer) { setPreview(host, st.preview); return; }
  st.editor.stretch = st.preview === 'stretch' && tool ? U.stretch(tool.mesh, st.stretchMode, { layer }) : null;
  st.editor.draw();
}
function setPreview(host, mode) {
  st.preview = mode;
  const tool = meshEditing(host);
  const layer = layerOf(tool?.mesh);
  host.view.uvPreview = mode && tool ? { defId: tool.defId, mode, layer, stretch: (m) => U.stretch(m, st.stretchMode, { layer }) } : null;
  host.view.builtFor = null; host.view.invalidate();
  refresh(host); host.renderPanel();
}

/** The faces an operation works on: the selected ones, else every face. */
const facesOf = (tool) => tool.sel.faces();
function command(name, host) {
  const { t } = host;
  if (name === 'done') { host.setWorkspace('model'); return true; }
  const tool = meshEditing(host);
  if (!tool) { host.print(t('app.mesh.why.no_mesh')); return false; }
  if (name === 'bake') return !!openBakeDialog({ host, root: host.stage, defId: tool.defId, tool });   // 0.14 MW.596
  const run = (labelKey, fn, msg) => {
    const r = tool.edit(t(labelKey), fn);
    if (r === null) return false;
    if (msg) host.print(msg(r));
    refresh(host); host.renderPanel();
    return true;
  };
  const layer = layerOf(tool.mesh);
  if (name.startsWith('second-')) {
    if (name === 'second-check') {
      if (!tool.mesh.hasAttr(U.SECOND)) return false;
      st.checked = null;
      host.print(t('app.uv2.checked', { status: statusText(t, checkOf(tool.mesh, true)) }));
      host.renderPanel();
      return true;
    }
    if (name === 'second-copy' && !tool.mesh.hasAttr('uv')) { host.print(t('app.uv2.no_first')); return false; }
    const show = (set) => (ok) => { if (ok) { st.set = set; setPreview(host, st.preview); } return ok; };
    if (name === 'second-make') return show(2)(run('app.uv2.undo.make', (m) => U.makeSecondSet(m, { size: st.size, marginPx: st.marginPx }),
      (r) => t(r.from === 'first' ? 'app.uv2.made_first' : 'app.uv2.made_unwrap', { n: r.islands, used: Math.round(r.used * 100) })));
    if (name === 'second-copy') return show(2)(run('app.uv2.undo.copy', (m) => U.copyFirstToSecond(m), () => t('app.uv2.copied')));
    if (name === 'second-remove') return show(1)(run('app.uv2.undo.remove', (m) => U.removeSecondSet(m), () => t('app.uv2.removed')));
    return false;
  }
  if (SELECT.includes(name)) { const ok = tool.command(name, host.cursor()); refresh(host); host.renderPanel(); return ok; }
  switch (name) {
    case 'seam-mark':
    case 'seam-clear': {
      const es = tool.sel.edges();
      if (!es.length) { host.print(t('app.uv.need_edges')); return false; }
      return run(name === 'seam-mark' ? 'app.uv.undo.seam_mark' : 'app.uv.undo.seam_clear', (m) => U.markSeams(m, es, name === 'seam-mark'), (n) => t(name === 'seam-mark' ? 'app.uv.seams.marked' : 'app.uv.seams.cleared', { n }));
    }
    case 'seam-sharp': return run('app.uv.undo.seam_mark', (m) => U.seamsFromSharp(m, 60), (n) => t('app.uv.seams.marked', { n }));
    case 'seam-islands': return run('app.uv.undo.seam_mark', (m) => U.seamsFromIslands(m, { layer }), (n) => t('app.uv.seams.marked', { n }));
    case 'unwrap':
    case 'unwrap-conformal': {
      const faces = facesOf(tool), method = name === 'unwrap' ? 'angle' : 'conformal';
      return run('app.uv.undo.unwrap', (m) => U.unwrap(m, faces, { method, margin: st.margin, layer }), (r) => [t('app.uv.unwrapped', { n: r.islands }), ...r.notes.map((n) => t('app.uv.note.' + n))].join(' '));
    }
    case 'project-box': return run('app.uv.undo.project', (m) => U.projectBox(m, facesOf(tool), { layer }), (n) => t('app.uv.projected', { n }));
    case 'project-cylinder': return run('app.uv.undo.project', (m) => U.projectCylinder(m, facesOf(tool), { layer }), (n) => t('app.uv.projected', { n }));
    case 'project-sphere': return run('app.uv.undo.project', (m) => U.projectSphere(m, facesOf(tool), { layer }), (n) => t('app.uv.projected', { n }));
    case 'project-view': {
      const W = tool.world;
      return run('app.uv.undo.project', (m) => U.projectView(m, facesOf(tool), (p) => host.cam.project(apply(W, p)), { layer }), (n) => t('app.uv.projected', { n }));
    }
    case 'pack': return run('app.uv.undo.pack', (m) => U.pack(m, facesOf(tool), { margin: st.margin, layer }), (r) => t('app.uv.packed', { n: r.islands }));
    case 'rotate90':
    case 'flip-u': {
      const faces = facesOf(tool);
      if (!faces.length) { host.print(t('app.uv.need_faces')); return false; }
      return run('app.uv.undo.' + (name === 'rotate90' ? 'rotate' : 'flip'), (m) => turn(m, faces, name === 'rotate90', layer));
    }
    case 'checker':
    case 'stretch': setPreview(host, st.preview === name ? null : name); return true;
    default: return false;
  }
}
/** The faces' UVs turned a quarter (or mirrored in u) about their centre. */
function turn(m, faces, rotate, layer) {
  const uv = m.attrArray(layer);
  if (!uv) return 0;
  const cs = [], all = [];
  for (const f of faces) { m.faceCorners(f, cs); all.push(...cs); }
  let cx = 0, cy = 0;
  for (const h of all) { cx += uv[h * 2]; cy += uv[h * 2 + 1]; }
  cx /= all.length; cy /= all.length;
  for (const h of all) {
    const u = uv[h * 2] - cx, v = uv[h * 2 + 1] - cy;
    m.setAttr(layer, h, rotate ? [cx - v, cy + u] : [cx - u, cy + v]);
  }
  return all.length;
}

function keydown(e, host) {
  const tool = meshEditing(host);
  const paint = uvPaint.provider;
  if (paint?.active()) {   // MW.332: painting: Mod+Z takes back the last stroke, Esc stops painting
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') return paint.undo();
    if (e.key === 'Escape') { paint.reset(); host.renderPanel(); st.editor?.draw(); return true; }
  }
  if (tool && st.editor?.hover && !tool.op && st.editor.key(e)) return true;
  const k = e.key, l = k.length === 1 ? k.toLowerCase() : k, ctrl = e.ctrlKey || e.metaKey;
  if (tool && !tool.op) {
    if (!ctrl && !e.altKey && !e.shiftKey && l === 'u') return command('unwrap', host);
    if (ctrl && !e.altKey && l === 'e') return command(e.shiftKey ? 'seam-clear' : 'seam-mark', host);
  }
  const used = meshKeydown(e, host);
  if (used) refresh(host);
  return used;
}

/** The panel: the mesh's islands and seams, how unwrap packs, what the preview shows. */
function panel(host, box) {
  const { t, el } = host;
  const tool = meshEditing(host);
  if (!tool || !tool.mesh) { box.append(el('p', { className: 'mc-note' }, t('app.uv.panel.none'))); return t('app.ws.uv'); }
  const m = tool.mesh, c = tool.sel.counts();
  let seams = 0;
  for (let h = 0; h < m.nh; h++) if (!m.heDead(h) && m.hFl[h] & 16 && m.edgeOf(h) === h) seams++;
  const props = el('div', { className: 'mc-props' });
  const row = (label, value, key) => props.append(el('span', { className: 'k' }, label), el('span', { className: 'v', dataset: { uvInfo: key } }, value));
  row(t('app.mesh.panel.selected'), t('app.mesh.panel.counts', { v: c.verts, e: c.edges, f: c.faces }), 'selected');
  row(t('app.uv.panel.seams'), String(seams), 'seams');
  const layer = layerOf(m);
  row(t('app.uv.panel.islands'), m.hasAttr(layer) ? String(U.uvIslands(m, null, { layer }).length) : t('app.uv.panel.no_uvs'), 'islands');
  if (m.hasAttr(layer)) {
    const s = U.stretch(m, st.stretchMode, { layer });
    let sum = 0, n = 0; for (let f = 0; f < m.nf; f++) if (!m.faceDead(f)) { sum += s[f]; n++; }
    row(t('app.uv.panel.stretch'), n ? (sum / n).toFixed(3) : '—', 'stretch');
  }
  box.append(props);
  if (layer === 'uv' && m.hasAttr('uv')) uvPaint.provider?.panel(host, box, tool, () => st.editor?.draw());
  box.append(el('h3', { className: 'mc-h' }, t('app.bake.h')), el('div', { className: 'mc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { uvBake: '' }, onclick: () => command('bake', host) }, t('app.bake.open'))), el('p', { className: 'mc-note' }, t('app.bake.how')));
  secondPanel(host, box, m);
  // margin for packing
  const mg = el('input', { type: 'text', className: 'mc-input', id: 'mc-uv-margin', value: String(st.margin), spellcheck: false, dataset: { comma: '' } });   // MW.1746: data-comma reads 0,02
  mg.addEventListener('change', () => { const v = Number(mg.value); if (!(v >= 0 && v <= 0.2)) { host.print(t('app.mesh.adjust.range', { min: 0, max: 0.2 })); mg.value = String(st.margin); return; } st.margin = v; });
  box.append(el('label', { for: 'mc-uv-margin' }, t('app.uv.panel.margin')), mg);
  // stretch measure
  const sm = el('select', { className: 'mc-select', id: 'mc-uv-stretch' }, el('option', { value: 'angle' }, t('app.uv.stretch.angle')), el('option', { value: 'area' }, t('app.uv.stretch.area')));
  sm.value = st.stretchMode;
  sm.addEventListener('change', () => { st.stretchMode = sm.value; setPreview(host, st.preview); });
  box.append(el('label', { for: 'mc-uv-stretch' }, t('app.uv.panel.stretch_mode')), sm);
  box.append(el('p', { className: 'mc-note' }, t('app.uv.panel.how')));
  return t('app.ws.uv');
}

/** The "Second UV set" part of the panel (0.14 MW.141). */
function secondPanel(host, box, m) {
  const { t, el } = host;
  const has = m.hasAttr(U.SECOND), shown = layerOf(m) === U.SECOND ? 2 : 1;
  const button = (label, data, onclick, extra = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: data, onclick, ...extra }, label);
  const pick = (n) => button(String(n), { uvSet: String(n) }, () => { st.set = n; setPreview(host, st.preview); },
    { 'aria-pressed': String(shown === n), disabled: n === 2 && !has, 'aria-label': t('app.uv2.set_n', { n }) });
  box.append(el('h3', { className: 'mc-h' }, t('app.uv2.h')),
    el('div', { className: 'mc-seg', role: 'group', 'aria-label': t('app.uv2.set') }, el('span', {}, t('app.uv2.set')), pick(1), pick(2)));
  const size = el('select', { className: 'mc-select', id: 'mc-uv2-size' }, ...[256, 512, 1024, 2048, 4096].map((n) => el('option', { value: String(n) }, String(n))));
  size.value = String(st.size);
  size.addEventListener('change', () => { st.size = Number(size.value); });
  const px = el('input', { type: 'number', className: 'mc-input', id: 'mc-uv2-margin', value: String(st.marginPx), min: '0', max: '64', step: '1' });
  px.addEventListener('change', () => { const v = Number(px.value); if (!(v >= 0 && v <= 64 && v <= st.size / 10)) { host.print(t('app.mesh.adjust.range', { min: 0, max: Math.min(64, Math.floor(st.size / 10)) })); px.value = String(st.marginPx); return; } st.marginPx = v; });
  box.append(el('label', { for: 'mc-uv2-size' }, t('app.uv2.size')), size, el('label', { for: 'mc-uv2-margin' }, t('app.uv2.margin')), px);
  const act = (name, enabled) => button(t('app.uv2.' + name), { uv2: name }, () => command('second-' + name, host), { disabled: !enabled });
  box.append(el('div', { className: 'mc-actions' }, act('make', true), act('copy', m.hasAttr('uv')), act('check', has), act('remove', has)));
  const r = has ? checkOf(m) : null;
  box.append(el('p', { className: 'mc-note', dataset: { uv2Status: '' } }, !has ? t('app.uv2.status.none') : r ? statusText(t, r) : t('app.uv2.status.unchecked')));
  box.append(el('p', { className: 'mc-note' }, t('app.uv2.how')));
}
