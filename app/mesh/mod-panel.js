/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/mod-panel.js — the Modifiers section of a mesh's panel (0.7 MD.3): the stack in order, each with on / show in view /
 * show in renders, up, down, Apply and Remove, and its settings; a list to add one. Markup through `el` (ui-util.js), words
 * through `t`; every change is one undo step through `ctx.change(label, fn(def))` (the definition's `mods`), Apply through
 * `ctx.apply(index)`. Shown in the Mesh workspace's panel and in Model's Entity info for a mesh.
 *
 *   modPanel(ctx) → element      ctx = {def, model, el, t, units, formatLength, parseLength, change(label, fn), apply(i), addLattice(i), print,
 *                                picture(id) → grey pixels | null (Relief's preview)}
 *
 * The same panel serves a group's or component's stack (0.8 GH.2, group-mods.js): ctx.group = {types (what can be added), list(def)
 * (the items), write(def, next) (put them back), apply() (Bake), actions [elements] (Edit source, Bake)}. There the per-item
 * view / render / Apply buttons are left out (the stack is one thing, not a mesh with passes), and the add list is `types`.
 */
import { MOD_TYPES, newMod } from './modifiers.js';
import { PATTERNS, PERIOD, height, levelsFor, edgeLengths } from './relief.js';
import { heightField, sampleField, materialData, materialHeights, placementPaints, isMat } from './relief-material.js';   // MW.1787
import { material } from '../render/materials.js';
import { roofWords } from './rooftile-words.js';
import { PATTERN_KINDS, FACE_LIMIT } from './pattern-skin.js';
import { toBase64 } from '../model.js';
import { savedDefaults, saveDefaults, clearDefaults, startMod } from './mod-defaults.js';
import { pointed, says } from '../decimal-comma.js';   // MW.1746

// 0.8 GH.2 scale: a factor for each axis, written like the other vectors
const SCALE = [['factors', 'vec']];

/**
 * Renders read a mesh's `rendered` (render levels, the limit surface, modifiers shown only in renders) once `render`'s
 * adapter (render-mc.js) takes it instead of the view's faces — asked 2026-10-22. Until then the render-only controls are
 * left out, so the panel promises nothing renders do not do. Turn on with that change.
 */
export const RENDER_READS_MODS = true;   // render-mc.js reads def.rendered since 2026-10-23 (`materials`, owner's grant)

// each type's settings: [param, kind, extra]; kinds: bool, int [min, max], num [min, max], len, select [options], vec, lenvec, object, curve, lattice
const FIELDS = {
  scale: SCALE,
  mirror: [['x', 'bool'], ['y', 'bool'], ['z', 'bool'], ['merge', 'bool'], ['dist', 'len']],
  array: [['mode', 'select', ['linear', 'radial', 'curve']], ['count', 'int', [1, 1000]], ['rel', 'vec'], ['abs', 'lenvec'], ['axis', 'select', ['x', 'y', 'z']], ['angle', 'num', [-3600, 3600]], ['curve', 'curve'], ['merge', 'bool'], ['dist', 'len']],
  subsurf: [['levels', 'int', [0, 6]], ['renderLevels', 'int', [0, 6]], ['flat', 'bool'], ['adaptive', 'bool'], ['limit', 'bool']],
  bevel: [['width', 'len'], ['segments', 'int', [1, 32]], ['profile', 'num', [0, 1]], ['angle', 'num', [0, 180]]],
  solidify: [['thickness', 'len'], ['offset', 'num', [-1, 1]], ['rim', 'bool'], ['even', 'bool']],
  boolean: [['op', 'select', ['difference', 'union', 'intersect']], ['target', 'object']],
  displace: [['strength', 'len'], ['scale', 'len'], ['seed', 'int', [0, 1e6]], ['dir', 'select', ['normal', 'x', 'y', 'z']]],
  weld: [['dist', 'len']],
  decimate: [['mode', 'select', ['share', 'count']], ['ratio', 'num', [0.001, 1]], ['count', 'int', [4, 1e8]]],
  smooth: [['factor', 'num', [-2, 2]], ['repeat', 'int', [1, 200]]],
  lattice: [['cage', 'lattice']],
  curve: [['curve', 'curve'], ['axis', 'select', ['x', 'y', 'z']]],
  deform: [['kind', 'select', ['twist', 'bend', 'taper', 'stretch']], ['axis', 'select', ['x', 'y', 'z']], ['angle', 'num', [-3600, 3600]], ['factor', 'num', [-0.95, 100]], ['lo', 'num', [0, 1]], ['hi', 'num', [0, 1]], ['lockA', 'bool'], ['lockB', 'bool']],
  shrinkwrap: [['target', 'object'], ['offset', 'len']],
  pattern: [['kind', 'select', PATTERN_KINDS], ['thickness', 'len'], ['section', 'select', ['round', 'square']], ['detail', 'int', [6, 12]], ['join', 'bool'], ['outline', 'bool'], ['coplanar', 'num', [0, 90]], ['wall', 'len'], ['hole', 'len'], ['dual', 'bool'], ['ball', 'len'], ['struts', 'bool']],
  relief: [['pattern', 'select', PATTERNS], ['size', 'len'], ['depth', 'len'], ['sharp', 'num', [0, 1]], ['angle', 'num', [-3600, 3600]], ['lay', 'select', ['box', 'uv', 'ball', 'slope']], ['seed', 'int', [0, 1e6]], ['mask', 'object'], ['maskSide', 'select', ['inside', 'outside']], ['maskFade', 'len', [0, 1e4]], ['part', 'bool'], ['partColor', 'color']],
};
// 0.14 MW.212: a group's or component's array has two modes of its own (group-mods.js): a row, or around an axis
const GROUP_MODE = ['mode', 'select', ['linear', 'radial']], COUNT = ['count', 'int', [1, 1000]];
const GROUP_ARRAY = {
  linear: [GROUP_MODE, COUNT, ['rel', 'vec'], ['abs', 'lenvec']],
  radial: [GROUP_MODE, COUNT, ['angle', 'num', [-3600, 3600]], ['fill', 'bool'], ['axis', 'select', ['x', 'y', 'z']], ['center', 'lenvec']],
};
// 0.14 MW.514: a group's mirror has the three axes only (no merging: the copies are placements)
const GROUP_MIRROR = [['x', 'bool'], ['y', 'bool'], ['z', 'bool']];
/** Which settings matter for an array in its mode. */
const SHOWS = { decimate: (p, k) => k === 'mode' || k === (p.mode === 'count' ? 'count' : 'ratio'), pattern: (p, k) => ({ wireframe: ['kind', 'thickness', 'section', 'detail', 'join', 'outline', 'coplanar'], perforated: ['kind', 'thickness', 'detail', 'coplanar', 'wall', 'hole'], honeycomb: ['kind', 'thickness', 'coplanar', 'wall', 'dual'],
    balls: ['kind', 'ball', 'struts', 'detail', ...(p.struts ? ['thickness', 'section', 'join', 'outline', 'coplanar'] : [])] }[p.kind] || []).includes(k),
  relief: (p, k) => (k === 'seed' ? p.pattern === 'cells' || p.pattern === 'woodgrain' : k === 'maskSide' || k === 'maskFade' ? !!p.mask : k === 'partColor' ? !!p.part : k === 'sharp' ? p.pattern !== 'rooftiles' : p.pattern === 'material' && (k === 'size' || k === 'angle' || k === 'lay') ? false : true), deform: (p, k) => (k === 'angle' ? p.kind === 'twist' || p.kind === 'bend' : k === 'factor' ? p.kind === 'taper' || p.kind === 'stretch' : true),
  array: (p, k) => (p.mode === 'radial' ? ['mode', 'count', 'axis', 'angle', 'merge', 'dist'] : p.mode === 'curve' ? ['mode', 'count', 'rel', 'abs', 'curve', 'merge', 'dist'] : ['mode', 'count', 'rel', 'abs', 'merge', 'dist']).includes(k) };

/** Things a modifier can refer to: placed definitions other than def (objects), curves in them, lattice cages. */
function candidates(model, def, t) {
  const placed = new Set();
  model.walk((d) => { placed.add(d.id); });
  const objects = [], curves = [], lattices = [];
  for (const d of model.defs.values()) {
    if (d.id === 'root' || d === def || !placed.has(d.id)) continue;
    if (d.lattice) { lattices.push([d.id, d.name]); continue; }
    objects.push([d.id, d.name]);
    if (!d.mesh) {
      const seen = new Set();
      for (const e of d.edges.values()) if (e.curve && !seen.has(e.curve)) { seen.add(e.curve); curves.push([d.id + '/' + e.curve, d.name + ' › ' + t('app.mod.curve.' + e.curve.split(':')[0]) + ' ' + e.curve.split(':')[1]]); }
    }
  }
  // curves drawn loose in the model itself
  const seen = new Set();
  for (const e of model.root.edges.values()) if (e.curve && !seen.has(e.curve)) { seen.add(e.curve); curves.push(['root/' + e.curve, t('app.mod.curve.model') + ' › ' + t('app.mod.curve.' + e.curve.split(':')[0]) + ' ' + e.curve.split(':')[1]]); }
  return { objects, curves, lattices };
}

/** A length that the model's own unit would round away (0.5 mm in a meter model) is written in millimeters. */
function reliefLength(ctx, v) {
  const s = ctx.formatLength(v, ctx.units), back = ctx.parseLength(s, ctx.units);
  return back !== null && Math.abs(back - v) <= Math.abs(v) * 1e-6 ? s : Number((v * 1000).toPrecision(7)) + ' mm';
}
function trianglesOf(m) {
  let n = 0;
  for (let f = 0; f < m.nf; f++) if (!m.faceDead(f)) n += m.faceSize(f) - 2;
  return n;
}
/** A small square of the pattern: light is out, dark is in (a few copies; a picture once). */
function reliefPreview(ctx, p) {
  const S = 96, cv = ctx.el('canvas', { width: S, height: S, className: 'mc-relief-preview', role: 'img', 'aria-label': ctx.t('app.mod.relief.preview'), dataset: { reliefPreview: p.pattern } });
  cv.style.cssText = 'border:1px solid var(--line, #999);border-radius:4px;display:block;margin:.25rem 0';
  const g = cv.getContext?.('2d');
  if (!g) return cv;
  const image = p.pattern === 'picture' ? ctx.picture?.(p.image) || null : null;
  const field = p.pattern === 'material' ? heightField(materialData(ctx.model, ctx.def, p.material).paint) : null;   // MW.1787
  const span = p.pattern === 'picture' ? (image ? Math.max(1, image.h / image.w) : 1) : p.pattern === 'cells' ? 5 : PERIOD[p.pattern][0] * 3;
  const rad = (p.angle * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad), px = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = ((x + 0.5) / S) * span, b = ((S - y - 0.5) / S) * span;
    const shaped = field ? sampleField(field, (x + 0.5) / S, (S - y - 0.5) / S) : 0.5;
    const h = p.pattern === 'material' ? (p.sharp > 0 && field ? Math.min(1, Math.max(0, (shaped - 0.5) / (1 - 0.95 * p.sharp) + 0.5)) : shaped) : p.pattern === 'picture' && !image ? 0.5 : height(p.pattern, a * c + b * s, b * c - a * s, { sharp: p.sharp, seed: p.seed, image });
    const k = (y * S + x) * 4, grey = Math.round(40 + 200 * (p.depth < 0 ? 1 - h : h));
    px.data[k] = grey; px.data[k + 1] = grey; px.data[k + 2] = grey; px.data[k + 3] = 255;
  }
  g.putImageData(px, 0, 0);
  return cv;
}
// MW.1381: the line under Save as default stays while the panel is drawn again for the same settings
let defaultSaid = null;
/** Save as default / Reset defaults: what new Reliefs start from in this browser. Neither touches the model. */
function reliefDefaults(ctx, m, i) {
  const { el, t, def } = ctx;
  const here = (params) => def.id + '/' + i + '/' + JSON.stringify(params);
  const note = el('p', { className: 'mc-note', role: 'status', dataset: { reliefDefaultNote: '' } });
  const show = (line, key) => { line.textContent = key ? t(key) : ''; line.hidden = !key; };
  // A value still being typed is taken first. The button keeps the focus where it was, so that taking it (which draws the
  // panel again) cannot swallow the press; what is shown is then written to whichever panel is on screen.
  const press = (run) => () => {
    const typed = document.activeElement;
    if (typed?.matches?.('.mc-mod-props input[type=text]')) typed.blur();
    const params = def.mods[i]?.params || m.params, key = run(params) ? null : 'app.mod.relief.default_failed';
    return { params, key };
  };
  const tell = (params, key) => {
    defaultSaid = { here: here(params), key };
    const live = [...document.querySelectorAll('[data-mods="' + def.id + '"]')];
    for (const panel of live.length ? live : [box]) {
      for (const b of panel.querySelectorAll('[data-relief-reset]')) b.disabled = !savedDefaults('relief');
      const line = panel.querySelector('[data-relief-save="' + i + '"]')?.parentElement.querySelector('[data-relief-default-note]');
      if (line) show(line, key);
    }
  };
  const button = (name, data, run, saidKey, more) => el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.mod.relief.' + name + '.title'), dataset: data, onmousedown: (e) => e.preventDefault(), onclick: () => {
    const { params, key } = press(run)();
    tell(params, key || saidKey);
  }, ...more }, t('app.mod.relief.' + name));
  const box = el('div', { className: 'mc-relief-default' },
    button('save_default', { reliefSave: String(i) }, (params) => saveDefaults('relief', params), 'app.mod.relief.default_saved'),
    button('reset_default', { reliefReset: String(i) }, () => clearDefaults('relief'), 'app.mod.relief.default_reset', { disabled: !savedDefaults('relief') }),
    note);
  box.style.cssText = 'display:flex;flex-wrap:wrap;column-gap:1rem';
  note.style.flexBasis = '100%';
  show(note, defaultSaid?.here === here(m.params) ? defaultSaid.key : null);
  return box;
}
/** MW.1787: a paint's name, as the panel writes it. */
function paintName(t, paint) {
  if (!isMat(paint)) return t('app.mod.relief.material_none');
  const m = material(paint.slice(4));
  return m.node ? m.name || paint.slice(4) : t('render.mat.' + paint.slice(4));
}
/** MW.1787: the materials this mesh is shown with (the placement's and its faces') that have a height picture. */
function heightPaints(model, def) {
  if (!def.mesh) return [];
  return [...new Set([...placementPaints(model, def), ...def.mesh.paints])].filter((p) => heightField(p));
}
/** MW.1787: should Relief from the material be offered in one step for this mesh? → the paint it starts from, or ''. */
export function materialReliefPaint(model, def, paint = '') {
  if (!def?.mesh || def.mods.length >= 26 || def.mods.some((m) => m.type === 'relief' && m.params.pattern === 'material')) return '';
  const all = heightPaints(model, def);
  return all.includes(paint) ? paint : all[0] || '';
}
/**
 * MW.1787: Relief from the material in one step: into the stack `list` of `def`, the Subdivision (keeping the shape) the
 * material's detail asks for, then the Relief.
 */
export function addMaterialRelief(list, model, def, paint) {
  const relief = startMod('relief');
  Object.assign(relief.params, { pattern: 'material', material: isMat(paint) ? paint : '', sharp: 0, part: false, depth: Math.abs(relief.params.depth) || 0.0005 });
  const s = def.shown, data = materialData(model, def, relief.params.material);
  const { detail } = materialHeights(s, data, new Float64Array(s.nv));
  let corners = 0;
  for (let f = 0; f < s.nf; f++) if (!s.faceDead(f)) corners += s.faceSize(f);
  const longest = edgeLengths(s).longest;
  let left = detail > 0 && longest > detail / 32 ? levelsFor(longest, 'material', detail, corners) : 0;
  while (left > 0 && list.length < 31) {
    const sub = newMod('subsurf'), n = Math.min(left, 6);
    Object.assign(sub.params, { flat: true, limit: false, levels: n, renderLevels: n });
    list.push(sub); left -= n;
  }
  list.push(relief);
}
/** MW.1787: under a Relief From the material: which material, Refresh, and what there is nothing to raise from. */
function reliefMaterial(ctx, m, i, set) {
  const { el, t, def, model } = ctx, p = m.params, data = materialData(model, def, p.material);
  const names = [...new Set([data.paint, ...def.mesh.paints.filter(isMat)].filter((x, k) => k === 0 || isMat(x)))].map((x) => paintName(t, x));
  const out = [el('p', { className: 'mc-note', dataset: { reliefMaterial: data.paint } }, t('app.mod.relief.material', { name: names.join(', ') })),
    el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.mod.relief.material_refresh.title'), dataset: { reliefRefresh: String(i) }, onclick: () => {
      const now = ctx.paint?.() || '';
      set(t('app.mod.undo.change'), (L) => { L[i].params.material = isMat(now) ? now : ''; });
    } }, t('app.mod.relief.material_refresh'))];
  if (m.on && ctx.info?.[i]?.material && !ctx.info[i].material.found) out.push(el('p', { className: 'mc-note', dataset: { reliefNoHeight: '' } }, t('app.mod.relief.no_height')));
  return out;
}
/** What a Relief shows under its settings: the preview, its picture, "too coarse" with the way out, the triangles. */
function reliefExtra(ctx, m, i, set) {
  const { el, t, def } = ctx, p = m.params, box = el('div', { className: 'mc-relief' }, reliefPreview(ctx, p));
  if (p.pattern === 'picture') {
    const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, id: 'mc-mod-' + i + '-picture', dataset: { reliefFile: String(i) } });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      let id;
      try { id = ctx.model.addImage({ name: f.name, mime: f.type, data: toBase64(new Uint8Array(await f.arrayBuffer())) }); } catch (e) { ctx.print(e.message); return; }
      set(t('app.mod.undo.change'), (L) => { L[i].params.image = id; });
    });
    const name = p.image ? ctx.model.images.get(p.image)?.name || p.image : t('app.mod.relief.no_picture');
    box.append(el('p', { className: 'mc-note' }, name), el('button', { type: 'button', className: 'mc-linkbtn', onclick: () => file.click() }, t('app.mod.relief.choose')), file);
  }
  if (p.pattern === 'material') box.append(...reliefMaterial(ctx, m, i, set));
  const info = ctx.info?.[i];
  if (m.on && p.mask && info?.mask) box.append(el('p', { className: 'mc-note', dataset: { reliefMask: info.mask } }, t('app.mod.relief.mask_' + info.mask)));
  if (m.on && info?.coarse) {
    box.append(el('p', { className: 'mc-note', dataset: { reliefCoarse: '' } }, t('app.mod.relief.coarse')),
      el('button', { type: 'button', className: 'mc-linkbtn', dataset: { reliefSubdivide: String(i) }, disabled: (def.mods.length >= 32), onclick: () => {
        let corners = 0;
        const s = def.shown;
        for (let f = 0; f < s.nf; f++) if (!s.faceDead(f)) corners += s.faceSize(f);
        const levels = levelsFor(info.longest, p.pattern, p.pattern === 'material' ? info.material.detail : p.size, corners);
        set(t('app.mod.undo.add'), (L) => {
          // a Subdivision holds 6 levels: the flat one right above takes what it can, new ones the rest
          let left = levels, at = i;
          const above = L[i - 1], put = (mod, n) => { mod.params.levels = n; mod.params.renderLevels = n; };
          if (above?.type === 'subsurf' && above.on && above.params.flat && above.params.levels < 6) {
            const n = Math.min(left, 6 - above.params.levels);
            put(above, above.params.levels + n); left -= n;
          }
          while (left > 0 && L.length < 32) {
            const sub = newMod('subsurf'), n = Math.min(left, 6);
            Object.assign(sub.params, { flat: true, limit: false });
            put(sub, n); left -= n;
            L.splice(at++, 0, sub);
          }
        });
      } }, t('app.mod.relief.subdivide')));
  }
  if (m.on && p.lay === 'ball' && info?.ball) {
    if (info.ball.far) box.append(el('p', { className: 'mc-note', dataset: { reliefBallFar: '' } }, t('app.mod.relief.ball_far')));
    if (info.ball.adjust > 0.05) box.append(el('p', { className: 'mc-note', dataset: { reliefBallSize: '' } }, t('app.mod.relief.ball_size', { pct: Math.round(info.ball.adjust * 100) })));
  }
  box.append(el('p', { className: 'mc-note', dataset: { reliefTris: String(trianglesOf(def.shown)) } }, t('app.mod.relief.tris', { n: trianglesOf(def.shown).toLocaleString() })));
  box.append(reliefDefaults(ctx, m, i));
  return box;
}

/** MW.812: what a Decimate came to: working, the count, or where it had to stop and why. */
function decimateNotes(ctx, m, i) {
  const { el, t } = ctx, byCount = m.params.mode === 'count', d = ctx.info?.[i]?.decimate, out = [];
  const note = (key, vars, state) => out.push(el('p', { className: 'mc-note', dataset: { decimateNote: state } }, t(key, vars)));
  if (byCount) note('app.mod.decimate.walls', {}, 'walls');
  if (!m.on || !m.view) return out;
  if (ctx.busy) note('app.mod.decimate.working', {}, 'working');
  else if (d) {
    const n = d.got.toLocaleString(), all = d.before.toLocaleString();
    if (byCount && d.asked >= d.before) note('app.mod.decimate.already', { n: all }, 'already');
    else if (byCount && d.got > d.asked * 1.01) note('app.mod.decimate.stopped', { n, all }, 'stopped');
    else note('app.mod.decimate.result', { n, all }, 'result');
  }
  return out;
}

/** MW.300: what the Pattern modifier says about its result: the estimate, closed or not, skipped faces, and the big-run question. */
function patternExtra(ctx, m, i, set) {
  const { el, t } = ctx, p = m.params, inf = ctx.info?.[i]?.pattern, box = el('div', { className: 'mc-pattern' });
  if (!inf) return box;
  box.append(el('p', { className: 'mc-note', dataset: { patternEstimate: String(inf.estimate) } }, t('app.mod.pattern.estimate', { n: inf.estimate.toLocaleString() })));
  if (inf.big) {
    box.append(el('p', { className: 'mc-note', dataset: { patternBig: '' } }, t('app.mod.pattern.big', { n: inf.estimate.toLocaleString(), max: FACE_LIMIT.toLocaleString() })),
      el('button', { type: 'button', className: 'mc-linkbtn', dataset: { patternRun: String(i) }, onclick: () => set(t('app.mod.undo.change'), (L) => { L[i].params.allow = true; }) }, t('app.mod.pattern.run')),
      el('button', { type: 'button', className: 'mc-linkbtn', dataset: { patternCancel: String(i) }, onclick: () => set(t('app.mod.undo.toggle'), (L) => { L[i].on = false; }) }, t('app.btn.cancel')));
    return box;
  }
  if (ctx.busy) box.append(el('button', { type: 'button', className: 'mc-linkbtn', dataset: { patternCancel: String(i) }, onclick: () => set(t('app.mod.undo.toggle'), (L) => { L[i].on = false; }) }, t('app.mod.pattern.working')));
  else if (inf.tris) box.append(el('p', { className: 'mc-note', dataset: { patternState: inf.open ? 'open' : 'closed', patternTris: String(inf.tris) } },
    inf.open ? t('app.mod.pattern.open', { n: inf.open }) : t('app.mod.pattern.closed', { n: inf.tris.toLocaleString() })));
  if (inf.slivers) box.append(el('p', { className: 'mc-note', dataset: { patternSlivers: String(inf.slivers) } }, t('app.mod.pattern.slivers', { n: inf.slivers })));
  if (p.kind !== 'perforated' && p.kind !== 'honeycomb' && !inf.joined && p.join && inf.pieces > 1 && inf.tris) box.append(el('p', { className: 'mc-note', dataset: { patternPieces: '' } }, t('app.mod.pattern.pieces')));
  if (p.allow) box.append(el('button', { type: 'button', className: 'mc-linkbtn', onclick: () => set(t('app.mod.undo.change'), (L) => { L[i].params.allow = false; }) }, t('app.mod.pattern.ask_again')));
  return box;
}

export function modPanel(ctx) {
  const { def, el } = ctx, t = roofWords(ctx.t);
  const G = ctx.group || null;
  const mods = G ? G.list(def) : def.mods;
  const box = el('section', { className: 'mc-mods', dataset: { mods: def.id } }, el('h3', { className: 'mc-h' }, t('app.mod.h')));
  const set = (label, fn) => ctx.change(label, (d) => { const next = structuredClone(G ? G.list(d) : d.mods); fn(next); if (G) G.write(d, next); else d.mods = next; });
  const cand = candidates(ctx.model, def, t);
  const add = el('select', { className: 'mc-select', id: 'mc-mod-add', dataset: { modAdd: '' }, 'aria-label': t('app.mod.add') },
    el('option', { value: '' }, t('app.mod.add')), ...(G ? G.types : MOD_TYPES).map((k) => el('option', { value: k }, t('app.mod.type.' + k))));
  add.addEventListener('change', () => { const k = add.value; if (!k) return; set(t('app.mod.undo.add'), (L) => { L.push(startMod(k)); }); });
  if (mods.length >= 32) add.disabled = true;
  if (G) box.append(add);   // 0.15 FX.1104: a group's or component's stack: Add sits under the head, in view however long the stack is
  mods.forEach((m, i) => {
    const id = 'mc-mod-' + i;
    const head = el('div', { className: 'mc-mod-head' },
      el('input', { type: 'checkbox', id: id + '-on', checked: m.on, title: t('app.mod.on'), onchange: (e) => set(t('app.mod.undo.toggle'), (L) => { L[i].on = e.target.checked; }) }),
      el('label', { for: id + '-on', className: 'mc-mod-name' }, m.name || t('app.mod.type.' + m.type)),
      G ? null : el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.mod.view'), 'aria-pressed': String(m.view), onclick: () => set(t('app.mod.undo.toggle'), (L) => { L[i].view = !L[i].view; }) }, el('i', { className: 'bi bi-display', 'aria-hidden': 'true' }), el('span', { className: 'visually-hidden' }, t('app.mod.view'))),
      RENDER_READS_MODS && !G ? el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.mod.render'), 'aria-pressed': String(m.render), onclick: () => set(t('app.mod.undo.toggle'), (L) => { L[i].render = !L[i].render; }) }, el('i', { className: 'bi bi-camera', 'aria-hidden': 'true' }), el('span', { className: 'visually-hidden' }, t('app.mod.render'))) : null,
      el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.mod.up'), disabled: i === 0, onclick: () => set(t('app.mod.undo.move'), (L) => { [L[i - 1], L[i]] = [L[i], L[i - 1]]; }) }, el('i', { className: 'bi bi-arrow-up', 'aria-hidden': 'true' }), el('span', { className: 'visually-hidden' }, t('app.mod.up'))),
      el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.mod.down'), disabled: i === mods.length - 1, onclick: () => set(t('app.mod.undo.move'), (L) => { [L[i + 1], L[i]] = [L[i], L[i + 1]]; }) }, el('i', { className: 'bi bi-arrow-down', 'aria-hidden': 'true' }), el('span', { className: 'visually-hidden' }, t('app.mod.down'))),
      G ? null : el('button', { type: 'button', className: 'mc-linkbtn', dataset: { modApply: String(i) }, title: t('app.mod.apply.title'), onclick: () => ctx.apply(i) }, t('app.mod.apply')),
      el('button', { type: 'button', className: 'mc-linkbtn', dataset: { modRemove: String(i) }, title: t('app.mod.remove'), onclick: () => set(t('app.mod.undo.remove'), (L) => { L.splice(i, 1); }) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }), el('span', { className: 'visually-hidden' }, t('app.mod.remove'))));
    const props = el('div', { className: 'mc-props mc-mod-props' });
    const groupArray = G && m.type === 'array' ? GROUP_ARRAY[m.params.mode] || GROUP_ARRAY.linear : G && m.type === 'mirror' ? GROUP_MIRROR : null;
    for (const [k, kind, extra] of groupArray || FIELDS[m.type]) {
      if (!groupArray && SHOWS[m.type] && !SHOWS[m.type](m.params, k)) continue;
      if (!RENDER_READS_MODS && (k === 'renderLevels' || k === 'limit')) continue;
      const fid = id + '-' + k, label = el('label', { for: fid, className: 'k' }, m.type === 'deform' && (k === 'lockA' || k === 'lockB') ? t('app.mod.p.lock', { axis: t('app.mod.o.' + 'xyz'[(({ x: 0, y: 1, z: 2 })[m.params.axis] + (k === 'lockA' ? 1 : 2)) % 3]) }) : m.type === 'decimate' && k !== 'ratio' ? t('app.mod.decimate.' + k) : t('app.mod.p.' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())));
      if (kind === 'vec' || kind === 'lenvec') label.textContent = says(label.textContent);   // MW.1746
      const put = (v) => set(t('app.mod.undo.change'), (L) => {
        L[i].params[k] = v;
        // MW.1699: roof tiles have a downhill; from three sides they would climb one side of a roof. The person can set it back.
        if (m.type === 'relief' && k === 'pattern' && v === 'rooftiles' && L[i].params.lay === 'box') L[i].params.lay = 'slope';
        // MW.1787: the paint of this placement is kept, for a mesh whose placements differ
        if (m.type === 'relief' && k === 'pattern' && v === 'material') { const now = ctx.paint?.() || ''; L[i].params.material = isMat(now) ? now : ''; }
        if (m.type === 'deform' && k === 'kind') L[i].params.factor = v === 'stretch' ? 0 : 1;
        // MW.812: going over to a count starts from the triangles shown now, so nothing moves until a number is typed
        if (m.type === 'decimate' && k === 'mode' && v === 'count' && ctx.info?.[i]?.decimate) L[i].params.count = Math.max(4, ctx.info[i].decimate.got);
      });
      let input;
      const v = m.params[k];
      if (kind === 'bool') {
        input = el('input', { type: 'checkbox', id: fid, checked: !!v, onchange: (e) => put(e.target.checked) });
        // MW.1158: sunk into the body there is no raised pattern to make a part of
        if (m.type === 'relief' && k === 'part' && m.params.depth < 0) { input.disabled = true; input.title = t('app.mod.relief.part_in'); label.title = t('app.mod.relief.part_in'); }
      } else if (kind === 'color') input = el('input', { type: 'color', id: fid, className: 'mc-color', value: v, onchange: (e) => put(e.target.value) });
      else if (kind === 'select' || kind === 'object' || kind === 'curve' || kind === 'lattice') {
        const opts = kind === 'select' ? extra.map((o) => [o, t(G && o === 'radial' ? 'app.gmod.o.radial' : 'app.mod.o.' + o)]) : [['', t('app.mod.o.none')], ...(kind === 'object' ? cand.objects : kind === 'curve' ? cand.curves : cand.lattices)];
        input = el('select', { id: fid, className: 'mc-select', onchange: (e) => put(e.target.value) }, ...opts.map(([val, lab]) => el('option', { value: val }, lab)));
        input.value = v ?? '';
      } else if (kind === 'vec' || kind === 'lenvec') {
        input = el('input', { type: 'text', id: fid, className: 'mc-input', value: v.map((x) => (kind === 'lenvec' ? ctx.formatLength(x, ctx.units) : String(x))).join(', '), spellcheck: false });   // MW.1746: a list, read with pointed() below
        input.addEventListener('change', () => {
          const parts = pointed(input.value).split(/[,;]/).map((x) => (kind === 'lenvec' ? ctx.parseLength(x.trim(), ctx.units) : Number(x)));
          if (parts.length !== 3 || parts.some((x) => x === null || !Number.isFinite(x))) { ctx.print(t('app.mod.bad.vec')); return; }
          put(parts);
        });
      } else {
        input = el('input', { type: 'text', id: fid, className: 'mc-input', value: kind === 'len' ? (m.type === 'relief' ? reliefLength(ctx, v) : ctx.formatLength(v, ctx.units)) : String(v), spellcheck: false, dataset: m.type === 'decimate' && k === 'count' ? {} : { comma: '' } });   // MW.1746: not the triangle count, whose commas mark thousands
        input.addEventListener('change', () => {
          // a triangle count may be typed with its thousands marked (2,000)
          let x = kind === 'len' ? ctx.parseLength(input.value, ctx.units) : Number(m.type === 'decimate' && k === 'count' ? input.value.replace(/[\s,]/g, '') : input.value);
          if (kind === 'int') x = Math.round(x);
          if (x === null || !Number.isFinite(x) || (extra && (x < extra[0] || x > extra[1]))) { ctx.print(extra ? t('app.mod.bad.range', { min: extra[0], max: extra[1] }) : t('app.mod.bad.num')); input.value = kind === 'len' ? ctx.formatLength(v, ctx.units) : String(v); return; }
          put(x);
        });
      }
      const pick = k === 'center' && G?.pickCenter ? el('button', { type: 'button', className: 'mc-linkbtn', dataset: { modPick: String(i) }, onclick: () => G.pickCenter(i) }, el('i', { className: 'bi bi-crosshair', 'aria-hidden': 'true' }), ' ', t('app.gmod.pick')) : null;
      props.append(label, el('span', { className: 'v' }, input, pick));
    }
    if (groupArray === GROUP_MIRROR) props.append(el('p', { className: 'mc-note' }, t('app.gmod.mirror.note')));
    if (groupArray === GROUP_ARRAY.radial) props.append(el('p', { className: 'mc-note' }, t('app.gmod.radial.note')));
    if (G && m.type === 'boolean') {   // 0.14 MW.514: Boolean on a group (group-bool.js)
      props.append(el('p', { className: 'mc-note' }, t('app.gmod.bool.note')));
      if (def.open) props.append(el('p', { className: 'mc-note', dataset: { boolPaused: '' } }, t('app.gmod.bool.paused')));
      else if (def.boolNote) props.append(el('p', { className: 'mc-note', dataset: { boolNote: '' } }, t('app.gmod.bool.stale', { reason: def.boolNote })));
    }
    if (m.type === 'decimate' && !G) props.append(...decimateNotes(ctx, m, i));
    const lowered = ctx.info?.[i]?.level;
    if (lowered !== undefined) props.append(el('p', { className: 'mc-note', dataset: { modLevel: String(lowered) } }, t('app.mod.info.level', { n: lowered, of: m.params.levels })));
    const extraRow = m.type === 'lattice' ? el('button', { type: 'button', className: 'mc-linkbtn', dataset: { modLattice: String(i) }, onclick: () => ctx.addLattice(i) }, t('app.mod.lattice.add')) : null;
    box.append(el('div', { className: 'mc-mod', dataset: { modType: m.type } }, head, props, extraRow, m.type === 'relief' && !G ? reliefExtra(ctx, m, i, set) : null, m.type === 'pattern' && !G ? patternExtra(ctx, m, i, set) : null));
  });
  if (!G) box.append(add);   // a mesh's panel: the list is added to at the end
  const fromMaterial = G ? '' : materialReliefPaint(ctx.model, def, ctx.paint?.() || '');   // MW.1787
  if (fromMaterial) box.append(el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.mod.relief.from_material.title'), dataset: { reliefFromMaterial: '' }, onclick: () => set(t('app.mod.undo.add'), (L) => addMaterialRelief(L, ctx.model, def, fromMaterial)) }, t('app.mod.relief.from_material')));
  if (G?.actions?.length) box.append(el('div', { className: 'mc-actions' }, ...G.actions));
  if (!mods.length) box.append(el('p', { className: 'mc-note' }, t('app.mod.none')));
  else if (G) box.append(el('p', { className: 'mc-note' }, t('app.gmod.note')));
  return box;
}
