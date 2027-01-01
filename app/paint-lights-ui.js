/* SPDX-License-Identifier: Apache-2.0 */
/**
 * paint-lights-ui.js: modelcraft.js's 27 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountPaintLights(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { thousandsWords } from './typed-number.js';
import * as THREE from 'three';
import { mountPaintPreview } from './paint-preview.js';
import { paintPreviewPlan } from './paint-preview-plan.js';   // 0.16: a color seen on the selection before the click
import { wholeScope, clearOwnColors, flipSel, isColor, PALETTE, paintFaces, paintInstance, isMaterialPaint, isImagePaint, setMaterialColors, setImageColors } from './model.js';
import { el } from './ui-util.js';
import { typed } from './decimal-comma.js';   // MW.1746
import { material as libMat, planarUV, boxStretch, uvTile, onMaterialsChanged, CATEGORIES, MATERIALS } from './render/materials.js';
import { imageMaterial as imgMaterial, imageTexture, libMaterial, swatchPixels } from './render/three-mats.js';
import { decalMeshes } from './decals-mc.js';
import { materials as fileMaterials, addMaterial, exportMaterialSet, importMaterialSet } from './ws-shading.js';
import { formatLength, parseLength } from './units.js';
import { norm, cross, add, mul } from './vec.js';
import { cleanBeams } from './beams-mc.js';   // 0.14 MW.597
import { lampLux, lampLumens, sunLevelLux } from './render/lamp-photometry.js';   // 0.14 MW.394
import { sunPosition } from './sun.js';
import { openSection } from './open-section.js';
import { isSolo, soloPlan, duplicateLight } from './lights-solo-mc.js';   // 0.13 ORS4.44: solo a lamp, duplicate a lamp

export function mountPaintLights(mnt) {
  const { ST, ui, model, cam, host, view, tools, print, setTool, scheduleInfo, root } = mnt;

  // ---- Flip (0.4 M15): mirror the selection through the middle of its box, square to red, green or blue ----
  function flip(axis, copy) {
    const sel = host.sel.filter((x) => x.t === 'e' || x.t === 'f' || x.t === 'i');
    if (!sel.length) { print(mnt.t('app.flip.none')); return; }
    tools.escape();
    const ctx = model.context(host.path), c = tools.selCenter();
    const local = (p) => { const q = ctx.inv; return [q[0] * p[0] + q[4] * p[1] + q[8] * p[2] + q[12], q[1] * p[0] + q[5] * p[1] + q[9] * p[2] + q[13], q[2] * p[0] + q[6] * p[1] + q[10] * p[2] + q[14]]; };
    const n = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[axis];   // the open group's own red, green, blue
    let at = c;
    if (copy) {
      // a flipped copy lands beside the original: mirrored across the far side of the selection's box
      const bb = tools.selBox(), a = tools.axes()[axis];
      let far = 0;
      for (const x of [bb.min[0], bb.max[0]]) for (const y of [bb.min[1], bb.max[1]]) for (const z of [bb.min[2], bb.max[2]]) far = Math.max(far, (x - c[0]) * a[0] + (y - c[1]) * a[1] + (z - c[2]) * a[2]);
      at = [c[0] + a[0] * far, c[1] + a[1] * far, c[2] + a[2] * far];
    }
    const out = model.change(copy ? mnt.t('app.undo.flipcopy') : mnt.t('app.undo.flip'), (m) => flipSel(m.context(host.path).def, sel, local(at), n, copy), [model.context(host.path).def.id]);
    host.setSel(out);
    print(mnt.t(copy ? 'app.flip.copy.' + axis : 'app.flip.done.' + axis));
  }

  // ---- Colors (0.4 M8): the Paint tool's colour; with a selection, a click on a swatch paints it ----
  const palette = root.querySelector('[data-palette]');
  const swatches = [];
  const markPaint = (c) => { for (const sw of swatches) sw.el.setAttribute('aria-checked', String((sw.c || null) === (c || null) || (sw.custom && isColor(c) && !PALETTE.some(([, h]) => h === c)))); };
  host.paintChanged = (c) => { markPaint(c); if (isColor(c) && typeof customIn !== 'undefined') customIn.value = c; };
  // ---- resting on a swatch shows its color on the selection (0.16): drawn over the view only; the click paints ----
  const preview = mountPaintPreview({ view, model });
  function showPreview(c, name) {
    const plan = paintPreviewPlan(model, host.path, host.sel, c);
    const sig = () => [model.version, model.undoStack.length, model.redoStack.length, host.path.join('/'), host.sel.map((s) => s.t + s.id).join(','), tools.name, view._matKey].join('|');
    const was = sig();
    if (preview.start(plan, () => sig() === was)) print(mnt.t('app.paint.preview', { color: name }));
  }
  window.addEventListener('keydown', (e) => {   // Esc takes the preview off and keeps the selection
    if (e.key !== 'Escape' || !preview.on) return;
    preview.drop(); e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  function choosePaint(c, name) {
    preview.drop();
    tools.paintColor = c;
    markPaint(c);
    const sel = host.sel.filter((x) => x.t === 'f' || x.t === 'i');
    if (sel.length) {   // owner 2026-12-12: a selection takes the colour at once, whichever tool is on (the Paint tool stays on for the next clicks)
      const def = model.context(host.path).def;
      const own = wholeScope(model, def, sel.filter((x) => x.t === 'i').map((x) => x.id));   // shapes that carry their own face colours take the material too
      model.change(mnt.t('app.undo.paint'), (m) => { paintFaces(def, sel.filter((x) => x.t === 'f').map((x) => x.id), c); clearOwnColors(m, own); for (const x of sel) if (x.t === 'i') paintInstance(def, x.id, c); }, [def.id, ...own]);
      // a group or component whose faces all carry their own color keeps looking as it did: the color given to the group shows only on faces that have none. Say so, with what to do.
      const ownOnly = c && sel.some((x) => { if (x.t !== 'i') return false; const inst = def.insts.get(x.id), d = inst && model.defs.get(inst.def); return !!d && d.faces.size > 0 && [...d.faces.values()].every((f) => !!f.color); });
      print(mnt.t(ownOnly ? 'app.paint.sel.own' : 'app.paint.sel', { color: name }));
      scheduleInfo(); view.invalidate();
      if (tools.name !== 'paint') { /* stays in the tool the person was using */ }
    } else { setTool('paint'); print(mnt.t('app.paint.start', { color: name })); }
  }
  const swatch = (c, name, cls = '') => {
    const b = el('button', { type: 'button', role: 'radio', className: 'mc-swatch ' + cls, title: name, 'aria-label': name, 'aria-checked': 'false', dataset: { paint: c || 'default' } });
    if (c) b.style.background = c;
    b.addEventListener('click', () => choosePaint(c, name));
    b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') showPreview(c, name); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) showPreview(c, name); });   // focus that came by key
    b.addEventListener('pointerleave', () => preview.drop());
    b.addEventListener('blur', () => preview.drop());
    swatches.push({ el: b, c });
    return b;
  };
  const colorName = (name) => mnt.t('app.color.' + name.toLowerCase().replace(/\s+/g, '_'));
  mnt.colorLabel = (c) => { if (isMaterialPaint(c)) { const m = libMat(c.slice(4)); return m ? (m.node ? m.name || c.slice(4) : mnt.t('render.mat.' + c.slice(4))) : c.slice(4); } if (isImagePaint(c)) { const im = model.images.get(c.slice(4, c.indexOf('|'))); return mnt.t('app.color.image', { name: im?.name || '?' }); } const p = c && PALETTE.find(([, h]) => h === c); return !c ? mnt.t('app.color.default') : p ? colorName(p[0]) : c; };
  // owner 2026-12-12: a palette to choose from (Basic, Pastels, Rainbow, Neons, Earth, Grays) and "My colors": every color added with [+] stays, kept in this
  // browser's ModelCraft settings (not in the drawing: the colors you paint with are in the drawing, on the faces). Right-click a color of your own to remove it.
  const PALS = {
    pastels: ['#fadadd', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff', '#f5e1da', '#d4e6dc', '#cfe8ef', '#e6d9f2', '#f6ddcc', '#e8eddf'],
    rainbow: ['#e6194b', '#f58231', '#ffe119', '#bfef45', '#3cb44b', '#42d4f4', '#4363d8', '#911eb4', '#f032e6', '#fabed4'],
    neons: ['#ff073a', '#ff5f1f', '#fff700', '#ccff00', '#39ff14', '#00ffc8', '#04d9ff', '#1f51ff', '#bc13fe', '#ff10f0'],
    earth: ['#8b5a2b', '#a0522d', '#cd853f', '#deb887', '#d2b48c', '#bc8f8f', '#6b4423', '#556b2f', '#8f9779', '#7b6d5d', '#c2b280', '#e1c699'],
    grays: ['#ffffff', '#e6e6e6', '#cccccc', '#b3b3b3', '#999999', '#808080', '#666666', '#4d4d4d', '#333333', '#1a1a1a', '#000000'],
  };
  const S = mnt.settings || {}, keep = () => mnt.persist?.();
  // the account's settings, swatches and sets: the shell's module (assets/scripts/app-account-sync.js) owns the store and the sync; the rules are the server's.
  // It loads after this file, so the app plugs in when it is ready.
  const withSync = (fn) => { if (window.ccAccountSync) fn(window.ccAccountSync); else window.addEventListener('cc-account-sync-ready', () => fn(window.ccAccountSync), { once: true }); };
  const cleanColors = (a) => [...new Set((Array.isArray(a) ? a : []).filter((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toLowerCase()))].slice(0, 64);
  const palSel = el('select', { className: 'mc-select', 'aria-label': mnt.t('app.pal.h'), dataset: { paletteSelect: '' }, style: 'flex:1;min-width:0' });
  const palSpec = {   // a named palette (a collection on the account)
    title: mnt.t('app.sets.pal.h'), intro: mnt.t('app.sets.pal.intro'), kind: 'palette', nameOf: () => mnt.t('app.pal.mine'), useLabel: mnt.t('app.sets.use'),
    current: async () => ((S.myColors || []).length ? { colors: [...S.myColors] } : null),
    fromFile: (v) => { const c = cleanColors(v && v.colors); return c.length ? { colors: c } : null; },
    use: async (v, name) => { S.userPalette = { name: String(name || mnt.t('app.sets.pal.default')).slice(0, 80), colors: v.colors }; S.palette = 'user'; keep(); drawPalette(); },
  };
  const palMore = el('button', { type: 'button', className: 'mc-icon btn-icon-cc', title: mnt.t('app.sets.pal.open'), 'aria-label': mnt.t('app.sets.pal.open'), onclick: () => withSync((sync) => sync.openSets(palSpec)) }, el('i', { className: 'bi bi-cloud', 'aria-hidden': 'true' }));
  const palRow = el('div', { style: 'display:flex;gap:.375rem;align-items:center;margin-bottom:.375rem' }, palSel, palMore);
  const mineLabel = el('p', { className: 'mc-matcat' }, mnt.t('app.pal.mine')), mineColors = el('div', { className: 'mc-palette', role: 'radiogroup', 'aria-label': mnt.t('app.pal.mine'), dataset: { paletteMine: '' } });
  const customIn = el('input', { type: 'color', value: '#5a8f6a', 'aria-label': mnt.t('app.color.other'), dataset: { paintCustom: '' } });
  const customSw = el('span', { className: 'mc-swatch is-custom', title: mnt.t('app.pal.add') }, el('i', { className: 'bi bi-plus-lg', 'aria-hidden': 'true' }), customIn);
  const colorSw = new Set();
  const mk = (c, name, cls) => { const b = swatch(c, name, cls); colorSw.add(swatches[swatches.length - 1]); return b; };
  function drawPalette() {
    preview.drop();   // a swatch that is taken away never says the pointer left it
    for (const x of colorSw) { x.el.remove(); const k = swatches.indexOf(x); if (k >= 0) swatches.splice(k, 1); }
    colorSw.clear();
    const up = S.userPalette && Array.isArray(S.userPalette.colors) && S.userPalette.colors.length ? S.userPalette : null;
    const pid = S.palette === 'user' && up ? 'user' : PALS[S.palette] ? S.palette : 'basic';
    const list = pid === 'basic' ? PALETTE.map(([n, c]) => [c, colorName(n)]) : pid === 'user' ? up.colors.map((c) => [c, c]) : PALS[pid].map((c) => [c, c]);
    palSel.replaceChildren(...['basic', ...Object.keys(PALS)].map((k) => el('option', { value: k }, mnt.t('app.pal.' + k))), ...(up ? [el('option', { value: 'user' }, up.name || mnt.t('app.sets.pal.default'))] : []));
    palSel.value = pid;
    palette.replaceChildren(mk(null, mnt.t('app.color.default'), 'is-default'), ...list.map(([c, n]) => mk(c, n)), customSw);
    const mine = S.myColors || [];
    mineColors.replaceChildren(...mine.map((c) => { const b = mk(c, c + ' · ' + mnt.t('app.pal.remove.tip'), 'is-mine'); b.addEventListener('contextmenu', (e) => { e.preventDefault(); S.myColors = (S.myColors || []).filter((x) => x !== c); keep(); window.ccAccountSync?.touch('colors', 'my-colors'); print(mnt.t('app.pal.removed', { color: c })); drawPalette(); }); return b; }));
    mineLabel.hidden = mineColors.hidden = !mine.length;
    markPaint(tools.paintColor);
  }
  palSel.addEventListener('change', () => { S.palette = palSel.value; keep(); drawPalette(); });
  customIn.addEventListener('change', () => {
    const c = customIn.value.toLowerCase();
    if (!isColor(c)) return;
    S.myColors = [c, ...(S.myColors || []).filter((x) => x !== c)].slice(0, 36); keep(); window.ccAccountSync?.touch('colors', 'my-colors');   // newest first; synced when signed in
    drawPalette(); choosePaint(c, c);
  });
  palette.before(palRow);
  palette.after(mineLabel, mineColors);
  drawPalette();
  // My colors (the swatches added with +) is its own object on the account; ModelCraft's own settings are another, without the colors and palette choice
  withSync((sync) => {
    sync.register({ kind: 'colors', key: 'my-colors', name: mnt.t('app.pal.mine'), get: () => ({ colors: [...(S.myColors || [])] }), set: (v) => { S.myColors = cleanColors(v && v.colors).slice(0, 36); keep(); drawPalette(); } });
    sync.registerSettings('modelcraft', { omit: { 'modelcraft.settings': ['myColors', 'userPalette', 'palette'] }, applied: () => { try { window.modelcraft.reloadSettings(); } catch { /* none */ } } });
  });
  // ---- Materials (0.5 RC.7, session render): library materials paint like colours ('mat:<id>' in the same field). The
  // views draw their textures (view.textures); exports, CadCraft's 3D tab and 3D printing get the material's colour. ----
  setMaterialColors((id) => libMat(id)?.color || null);
  host.paintName = (c) => mnt.colorLabel(c);   // the Paint tool's messages name a material, not its 'mat:' id
  const texMats = new Map();
  // imported images (0.5 RC.11 (b)): one texture per image, drawn once the browser has decoded it
  const imageMaterial = (id) => imgMaterial(imageTexture(model.images.get(id), () => view.invalidate()), { lambert: true, front: true, clipping: view.clip });
  setImageColors((id) => model.images.get(id)?.avg || null);
  const pbrMats = new Map();
  const pbrMaterial = (key) => {
    if (pbrMats.has(key)) return pbrMats.get(key);
    let m = null;
    if (key.startsWith('mat:') && libMat(key.slice(4))) m = libMaterial(key.slice(4), { front: true, clipping: view.clip });
    else if (key.startsWith('img:') && model.images.has(key.slice(4))) m = imgMaterial(imageTexture(model.images.get(key.slice(4)), () => view.invalidate()), { front: true, clipping: view.clip });
    if (m) { m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1; }
    if (m || !key.startsWith('img:')) pbrMats.set(key, m);   // (a picture that is not here yet may still come, with a paste)
    return m;
  };
  view.textures = {
    material: (key, pbr = false) => {   // pbr: the Realistic face style wants the physically based material
      if (pbr) return pbrMaterial(key);
      if (texMats.has(key)) return texMats.get(key);
      let m = null;
      if (key.startsWith('mat:') && libMat(key.slice(4))) m = libMaterial(key.slice(4), { lambert: true, front: true, clipping: view.clip });
      else if (key.startsWith('img:') && model.images.has(key.slice(4))) m = imageMaterial(key.slice(4));
      if (m || !key.startsWith('img:')) texMats.set(key, m);
      return m;
    },
    uv: (p, n, key) => planarUV(p, n, undefined, key && boxStretch(key)),   // MW.1585
    stretch: (key) => (key.startsWith('mat:') ? boxStretch(key) : null),
    tile: (key) => { const m = key.startsWith('mat:') && libMat(key.slice(4)), s = m ? (m.node ? m.size : m.tex?.size) || null : null; return s && uvTile(key, s); },   // 0.7 MT.1: mesh UVs × the tile
    /** MW.1416: picture `id` changed: the materials drawn from it are made again. */
    forgetImage: (id) => {
      for (const map of [texMats, pbrMats]) { const m = map.get('img:' + id); if (m !== undefined) { m?.map?.dispose(); m?.dispose(); map.delete('img:' + id); } }
      mapMats.clear();   // the baked-map copies hold the old texture
    },
  };
  // 0.14 MW.596: a mesh's baked maps (def.maps → pictures in model.images): the textured material copied with a normal and an occlusion map
  const mapMats = new Map();
  view.mapMaterial = (base, maps) => {
    const key = (base ? base.uuid : 'plain') + '|' + (maps.normal || '') + '|' + (maps.occlusion || '');
    if (mapMats.has(key)) return mapMats.get(key);
    // MW.633: no base = faces with no picture or material: a white Lambert that takes the corners' colours, like the plain faces
    const m = base ? base.clone() : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: view.clip });
    for (const [k, slot] of [['normal', 'normalMap'], ['occlusion', 'aoMap']]) {
      const im = maps[k] && model.images.get(maps[k]);
      if (!im) continue;
      const tex = imageTexture(im, () => { m.needsUpdate = true; view.invalidate(); });
      tex.colorSpace = '';   // data, not color
      tex.channel = 1;       // MW.633: the geometry's 'uv1' is the set the bake used (no material tiling on it)
      m[slot] = tex;
      if (slot === 'normalMap') m.normalScale.set(1, 1);   // the baked slopes as they are, not a material's strength
    }
    mapMats.set(key, m);
    return m;
  };
  view.decals = (def, path) => decalMeshes(model, def, path, view.textures.material);   // 0.7 MT.6: decals (session `materials`)
  const matlib = root.querySelector('[data-matlib]');
  // 0.7 MT.1: the file's own node materials (Shading workspace) first, then the library; they repaint as their graphs change
  const mineRow = el('div', { className: 'mc-palette mc-matrow', dataset: { matlibMine: '' } }), mineHead = el('p', { className: 'mc-matcat' }, mnt.t('shading.palette.mine'));
  matlib.prepend(mineHead, mineRow);
  // owner 2026-12-12: Material scale, beside the materials: how large their pattern is drawn on the selected object(s), or on the group being edited
  const scaleIn = el('input', { type: 'text', id: 'mc-matscale', className: 'mc-input', spellcheck: false, autocomplete: 'off', title: mnt.t('app.info.matscale.title'), dataset: { comma: '' } });   // MW.1746: data-comma reads 2,5
  const scaleRow = el('div', { className: 'mc-inline', style: 'display:flex;gap:.5rem;align-items:center;margin:.25rem 0 .5rem' }, el('label', { for: 'mc-matscale' }, mnt.t('app.info.matscale')), scaleIn);
  const scaleTargets = () => {
    const def = model.context(host.path)?.def;
    if (!def) return [];
    const iids = host.sel.filter((x) => x.t === 'i').map((x) => x.id);
    const ds = iids.length ? iids.map((id) => model.defs.get(def.insts.get(id)?.def)) : host.path.length ? [def] : [];
    return [...new Set(ds.filter(Boolean))];   // MW.1787: meshes too
  };
  const scaleSync = () => {
    if (document.activeElement === scaleIn) return;
    const ds = scaleTargets(), v = ds.length && ds.every((d) => (d.texScale || 1) === (ds[0].texScale || 1)) ? Math.round((ds[0].texScale || 1) * 10000) / 100 + '%' : '';
    scaleIn.disabled = !ds.length;
    scaleIn.value = ds.length ? v : '';
    scaleIn.placeholder = ds.length ? '' : mnt.t('app.info.matscale.none');
  };
  scaleIn.addEventListener('focus', () => { if (host.selectSizeOnEntry?.() !== false) setTimeout(() => { if (document.activeElement === scaleIn) scaleIn.select(); }, 0); });
  scaleIn.addEventListener('change', () => {
    const ds = scaleTargets(), v = thousandsWords(scaleIn.value) ? NaN : parseFloat(scaleIn.value.replace(',', '.').replace('%', ''));
    if (!ds.length) return;
    if (!(v >= 1 && v <= 100000)) { print(thousandsWords(scaleIn.value) || mnt.t('app.info.matscale.bad')); scaleSync(); return; }
    model.change(mnt.t('app.undo.matscale'), (m) => { for (const d of ds) { const dd = m.def(d.id); if (v === 100) delete dd.texScale; else dd.texScale = v / 100; } }, ds.map((d) => d.id));
    mnt.afterHistory?.(); scheduleInfo(); view.invalidate();
    scaleIn.blur(); scaleSync();
  });
  scaleIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') scaleIn.blur(); });
  matlib.prepend(scaleRow);
  // owner 2026-12-12: the [+] opens a small dialog: a picture (or a set of maps, or a zip), a name and how big one tile is. No node editor here: that stays in the Shading workspace.
  async function addMaterialDialog() {
    const state = { files: [], name: '', size: formatLength(1, model.units), paint: true };
    for (;;) {
      const hasSel = host.sel.some((x) => x.t === 'f' || x.t === 'i');
      const pick = el('input', { type: 'file', multiple: true, accept: '.png,.jpg,.jpeg,.webp,.zip,image/png,image/jpeg,image/webp,application/zip', style: 'display:none' });
      const list = el('p', { className: 'mc-note' }, state.files.length ? state.files.map((f) => f.name).join(', ') : mnt.t('app.mats.add.nofile'));
      const nameIn = el('input', { type: 'text', className: 'mc-input', value: state.name, maxLength: 80, spellcheck: false, autocomplete: 'off' });
      const sizeIn = el('input', { type: 'text', className: 'mc-input', value: state.size, spellcheck: false, autocomplete: 'off', dataset: { comma: '' } });
      const paintIn = el('input', { type: 'checkbox' }); paintIn.checked = state.paint;
      pick.addEventListener('change', () => {
        state.files = [...pick.files];
        list.textContent = state.files.map((f) => f.name).join(', ') || mnt.t('app.mats.add.nofile');
        if (!nameIn.value.trim() && state.files.length === 1) nameIn.value = state.files[0].name.replace(/\.[a-z0-9]+$/i, '').replace(/[_\-.]+/g, ' ').trim();
      });
      const body = el('div', { style: 'display:flex;flex-direction:column;gap:.375rem;min-width:min(26rem,80vw)' },
        el('p', { className: 'mc-note' }, mnt.t('app.mats.add.note')),
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', onclick: () => pick.click() }, mnt.t('app.mats.add.pick')), pick, list,
        el('label', {}, mnt.t('app.mats.add.name')), nameIn,
        el('label', {}, mnt.t('app.mats.add.tile')), sizeIn,
        el('p', { className: 'mc-note' }, mnt.t('app.mats.add.tilehint')),
        ...(hasSel ? [el('label', { className: 'mc-check' }, paintIn, ' ', mnt.t('app.mats.add.paint'))] : []));
      const r = await mnt.ask({ title: mnt.t('app.mats.add.h'), body, buttons: [['cancel', mnt.t('app.btn.cancel'), 'btn-line'], ['add', mnt.t('app.mats.add.go'), 'btn-plot']] });
      state.name = nameIn.value.trim(); state.size = sizeIn.value; state.paint = paintIn.checked;
      if (r !== 'add') return;
      const size = parseLength(state.size, model.units);
      if (!state.files.length) { print(mnt.t('app.mats.add.nofile')); continue; }
      if (!(size > 0)) { print(mnt.t('app.mats.add.badsize')); continue; }
      print(mnt.t('app.mats.add.busy'));
      const id = await addMaterial({ t: mnt.t, print, view }, state.files, { name: state.name, size });
      if (!id) return;
      const nm = fileMaterials.get(id)?.graph?.name || state.name;
      print(mnt.t('app.mats.add.done', { name: nm }));
      if (!hasSel || state.paint) choosePaint('mat:' + id, nm);   // paints the selection, or picks it for the Paint tool
      else { tools.paintColor = 'mat:' + id; markPaint(tools.paintColor); }
      return;
    }
  }
  const matSpec = {
    title: mnt.t('app.sets.mat.h'), intro: mnt.t('app.sets.mat.intro'), kind: 'materials', nameOf: () => mnt.t('app.sets.mat.default'), useLabel: mnt.t('app.sets.mat.use'),
    current: async () => { const v = exportMaterialSet(); return v.materials.length ? v : null; },
    fromFile: (v) => (v && Array.isArray(v.materials) && v.materials.length ? v : null),
    use: async (v) => { const ids = await importMaterialSet(v); if (!ids.length) throw Object.assign(new Error('bad'), { code: 'bad' }); print(mnt.t('app.sets.mat.added', { n: ids.length })); view.invalidate(); },
  };
  // owner 2026-12-12: a [+] beside the Materials heading goes to the Shading workspace, where a material is made, copied from the library or imported
  const matsHead = root.querySelector('#mc-mats-h');
  if (matsHead && !matsHead.querySelector('[data-mats-add]')) {
    const q = el('button', { type: 'button', className: 'mc-icon btn-icon-cc', dataset: { matsAdd: '' }, title: mnt.t('app.mats.add'), 'aria-label': mnt.t('app.mats.add'), style: 'margin-left:.375rem;vertical-align:middle' }, el('i', { className: 'bi bi-plus-square', 'aria-hidden': 'true' }));
    q.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); addMaterialDialog(); });
    matsHead.append(q);
    const sb = el('button', { type: 'button', className: 'mc-icon btn-icon-cc', dataset: { matsSets: '' }, title: mnt.t('app.sets.mat.open'), 'aria-label': mnt.t('app.sets.mat.open'), style: 'margin-left:.25rem;vertical-align:middle' }, el('i', { className: 'bi bi-cloud', 'aria-hidden': 'true' }));
    sb.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); withSync((sync) => sync.openSets(matSpec)); });
    matsHead.append(sb);
  }
  mnt.selListeners?.add(scaleSync);
  scaleRow.addEventListener('pointerenter', scaleSync);   // opening or closing a group changes what it shows without changing the selection
  queueMicrotask(scaleSync);
  const fillMine = () => {
    swatches.splice(0, swatches.length, ...swatches.filter((sw) => !sw.mine));
    preview.drop();
    mineRow.replaceChildren(...fileMaterials.list().map((m) => {
      const b = swatch('mat:' + m.id, m.graph.name || m.id, 'is-mat'), e = libMat(m.id);
      swatches[swatches.length - 1].mine = true;
      if (e) {
        b.style.background = e.color;
        const px = swatchPixels(m.id, 40);
        if (px) { const c = document.createElement('canvas'); c.width = px.w; c.height = px.h; c.getContext('2d').putImageData(new ImageData(px.data, px.w, px.h), 0, 0); b.style.backgroundImage = 'url(' + c.toDataURL() + ')'; }
      }
      return b;
    }));
    mineHead.hidden = mineRow.hidden = !fileMaterials.size;
    markPaint(tools.paintColor);
  };
  onMaterialsChanged(() => {
    for (const map of [texMats, pbrMats]) for (const [k, v] of [...map]) if (!v && k.startsWith('mat:')) map.delete(k);   // a material that did not exist yet when asked
    view.builtFor = null; view.invalidate();
    clearTimeout(fillMine.t); fillMine.t = setTimeout(fillMine, 150);
  });
  fillMine();
  const pending = [];
  for (const cat of CATEGORIES) {
    const list = MATERIALS.filter((m) => m.cat === cat);
    if (!list.length) continue;
    matlib.append(el('p', { className: 'mc-matcat' }, mnt.t('render.matcat.' + cat)),
      el('div', { className: 'mc-palette mc-matrow' }, list.map((m) => { const b = swatch('mat:' + m.id, mnt.t('render.mat.' + m.id), 'is-mat'); b.style.background = m.color; pending.push([b, m.id]); return b; })));
  }
  // the textures' swatches are drawn when the page is idle, a few at a time (each is a small texture drawn by code), and only
  // while the material list shows (0.10 PERF.57: 0.26 s of start-up for a list most people never open). The list is laid out
  // open until the shell folds the panel's sections (app-settings.js ccAutoFocus auto(): at window load + a task), so the watch
  // starts after that, and each slice looks again: with the list hidden, drawing waits for it to show.
  const listShown = () => matlib.getClientRects().length > 0;
  const whenIdle = (f) => (window.requestIdleCallback || ((g) => setTimeout(g, 200)))(f);
  const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { if (es[es.length - 1].isIntersecting && listShown()) { seen.disconnect(); whenIdle(drawSwatches); } }) : null;
  const drawSwatches = (deadline) => {
    if (seen && !listShown()) { seen.observe(matlib); return; }   // folded away (or never shown yet): go on when it shows
    let n = 0;   // at most three per slice (~9 ms each): 50 ms slices were long tasks that held up the first clicks
    while (pending.length && n++ < 3 && (!deadline || deadline.timeRemaining() > 4)) {
      const [b, id] = pending.shift(), px = swatchPixels(id, 40);
      if (!px || !libMat(id).tex) continue;
      const c = document.createElement('canvas'); c.width = px.w; c.height = px.h;
      c.getContext('2d').putImageData(new ImageData(px.data, px.w, px.h), 0, 0);
      b.style.backgroundImage = 'url(' + c.toDataURL() + ')';
    }
    if (pending.length) setTimeout(() => whenIdle(drawSwatches), 30);
  };
  const watchSwatches = () => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => (seen ? seen.observe(matlib) : whenIdle(drawSwatches)))), 0);
  if (document.readyState === 'complete') watchSwatches(); else window.addEventListener('load', watchSwatches, { once: true });
  markPaint(tools.paintColor);

  // ---- Lights (0.5 RC.11 (d), session render): lamps for rendered pictures. The Light tool (tools.js) places one; the list
  // and the editor change it (one undo step each); a click on a lamp's mark in the view selects it. World coordinates. ----
  const lightsUl = root.querySelector('[data-lights]'), lightEdit = root.querySelector('[data-light-edit]'), lightsSec = root.querySelector('[data-lights-sec]');
  ST.selLight = null; ST.lightsSeen = '';
  const lightName = (id, L) => L.name || mnt.t('app.light.name.' + L.kind, { n: [...model.lights].filter(([, x]) => x.kind === L.kind).findIndex(([k]) => k === id) + 1 });
  root.querySelectorAll('[data-light-add]').forEach((b) => b.addEventListener('click', () => { setTool('light', { kind: b.dataset.lightAdd }); }));
  host.lightPlaced = (id) => { ST.selLight = id; renderLights(true); print(mnt.t('app.light.added', { name: lightName(id, model.lights.get(id)) })); };
  const changeLight = (patch) => {
    if (ST.selLight === null || !model.lights.has(ST.selLight)) return;
    try { model.change(mnt.t('app.undo.light'), (m) => m.setLight(ST.selLight, patch), []); host.changed(); renderLights(true); } catch (e) { print(e.message); }
  };
  /** Solo (0.13 ORS4.44): only this lamp lights the picture; again brings the others back as they were. One undo step. */
  function soloLight(id) {
    const plan = soloPlan(model.lights, id, ST.lightWas);
    if (!plan.patches.length) { print(mnt.t('app.light.solo.nothing')); return; }
    model.change(mnt.t(plan.was ? 'app.undo.light.solo' : 'app.undo.light.unsolo'), (m) => { for (const [k, patch] of plan.patches) m.setLight(k, patch); }, []);
    ST.lightWas = plan.was; ST.selLight = id; host.changed(); renderLights(true);
    print(mnt.t(plan.was ? 'app.light.solo.on' : 'app.light.solo.off', { name: lightName(id, model.lights.get(id)) }));
  }
  function duplicateSel() {
    const id = ST.selLight; if (id === null || !model.lights.has(id)) return;
    let nid = null;
    model.change(mnt.t('app.undo.light.duplicate'), (m) => { nid = m.addLight(duplicateLight(m.lights.get(id), 0.5)); }, []);
    ST.selLight = nid; host.changed(); renderLights(true); view.invalidate();
    print(mnt.t('app.light.duplicated', { name: lightName(nid, model.lights.get(nid)) }));
  }
  // 0.14 MW.597: Show beams and Haze (beams-mc.js): the file's setting; each change is one undo step; scenes keep their own
  const beamsOn = root.querySelector('[data-beams-on]'), beamsHaze = root.querySelector('[data-beams-haze]'), beamsOut = root.querySelector('[data-beams-haze-out]');
  function syncBeamsUi() {
    if (!beamsOn) return;
    const b = model.beams || { on: false, haze: 40 };
    beamsOn.checked = !!b.on; beamsHaze.value = String(b.haze); beamsOut.textContent = String(b.haze); beamsHaze.disabled = !b.on;
  }
  const setBeams = (patch, label) => {
    const b = { on: false, haze: 40, cap: undefined, ...(model.beams || {}), ...patch };
    model.change(mnt.t(label), (m) => { m.beams = cleanBeams(b); }, []);
    host.changed(); syncBeamsUi(); view.invalidate();
  };
  beamsOn?.addEventListener('change', () => { setBeams({ on: beamsOn.checked }, 'app.undo.beams'); print(mnt.t(beamsOn.checked ? 'app.beams.on' : 'app.beams.off')); });
  beamsHaze?.addEventListener('input', () => { beamsOut.textContent = beamsHaze.value; });
  beamsHaze?.addEventListener('change', () => setBeams({ haze: Number(beamsHaze.value) }, 'app.undo.beams.haze'));
  // 0.14 MW.394: lux at a distance on the lamp's axis (default 1 m) beside lumens: typing one works out the other (render/lamp-photometry.js)
  const luxD = () => (ST.luxDist > 0 ? ST.luxDist : 1);
  const setLux = (L, v) => {
    const lm = lampLumens(L, Number(v), luxD());
    if (!(lm > 0)) { print(mnt.t('app.light.lux.bad')); renderLights(true); return; }
    changeLight({ lumens: lm });
    const now = model.lights.get(ST.selLight);
    if (now && now.lumens !== lm) print(mnt.t('app.light.lux.clamped', { lumens: now.lumens }));
  };
  // the sun's line: lux on level ground for the style's sun (a clear-sky estimate); refreshed whenever the view draws
  const sunLine = root.querySelector('[data-sun-lux]');
  function syncSunLine() {
    if (!sunLine) return;
    const sp = sunPosition(view.style.sun || { month: 6, day: 21, hour: 15, lat: 40, lon: -105, tz: -7 });
    const lx = sunLevelLux(sp.altitude);
    const txt = lx > 0 ? mnt.t('app.sun.lux', { lux: String(lx).replace(/\B(?=(\d{3})+$)/g, '\u202f'), alt: Math.round(sp.altitude) }) : mnt.t('app.sun.lux.down');
    if (sunLine.textContent !== txt) { sunLine.textContent = txt; sunLine.dataset.sunLux = String(lx); }
  }
  function renderLights(force = false) {
    syncSunLine();
    const key = model.version + '|' + ST.selLight + '|' + model.units;
    if (!force && key === ST.lightsSeen) return;
    ST.lightsSeen = key;
    syncBeamsUi();
    if (ST.selLight !== null && !model.lights.has(ST.selLight)) ST.selLight = null;
    lightsUl.replaceChildren(...[...model.lights].map(([id, L]) => {
      const on = el('input', { type: 'checkbox', checked: L.on, 'aria-label': mnt.t('app.light.on'), dataset: { lightOn: String(id) } });
      on.addEventListener('change', () => { ST.selLight = id; changeLight({ on: on.checked }); });
      const name = el('button', { type: 'button', className: 'mc-linkbtn', 'aria-pressed': String(id === ST.selLight), dataset: { lightPick: String(id) } }, lightName(id, L));
      name.addEventListener('click', () => { ST.selLight = id === ST.selLight ? null : id; renderLights(true); view.invalidate(); });
      const solo = el('button', { type: 'button', className: 'mc-linkbtn', 'aria-pressed': String(isSolo(model.lights, id)), title: mnt.t('app.light.solo.tip'), dataset: { lightSolo: String(id) } }, mnt.t('app.light.solo'));
      solo.addEventListener('click', () => soloLight(id));
      return el('li', { className: id === ST.selLight ? 'is-sel' : '' }, on, ' ', name, ' ', solo);
    }));
    lightEdit.hidden = ST.selLight === null;
    if (ST.selLight === null) { lightEdit.replaceChildren(); return; }
    const L = model.lights.get(ST.selLight), u = model.units;
    const row = (label, input) => [el('label', { for: input.id }, label), input];
    const len = (id, meters, apply) => {
      const inp = el('input', { type: 'text', id, className: 'mc-input', value: formatLength(meters, u), spellcheck: false, autocomplete: 'off', dataset: { comma: '' } });
      inp.addEventListener('change', () => { const v = parseLength(inp.value, u); if (v === null || !Number.isFinite(v)) { print(mnt.t('app.len.bad')); inp.value = formatLength(meters, u); return; } apply(v); });
      return inp;
    };
    if (window.ccPropGrid) {   // 0.8 PANEL-COMPACT: the lamp's fields in the shared property grid (the form below stays where the shell has no grid)
      const L1 = mnt.t('app.light.cat.light'), P1 = mnt.t('app.light.cat.position');
      const lenRow = (id, cat, label, meters) => ({ id, category: cat, label, type: 'text', value: formatLength(meters, u), maxLength: 40 });
      const rows2 = [{ id: 'lumens', category: L1, label: mnt.t('app.light.lumens'), type: 'number', value: L.lumens, min: 1, max: 200000, step: 50 },
        { id: 'lux', category: L1, label: mnt.t('app.light.lux'), type: 'number', value: Math.round(lampLux(L, luxD()) * 10) / 10, min: 0.01, step: 1 },   // 0.14 MW.394
        lenRow('luxd', L1, mnt.t('app.light.luxd'), luxD()),
        { id: 'color', category: L1, label: mnt.t('app.light.color'), type: 'color', value: L.color }];
      if (L.kind === 'spot') rows2.push({ id: 'angle', category: L1, label: mnt.t('app.light.angle'), type: 'number', value: L.angle, min: 5, max: 170, step: 5 });
      if (L.kind === 'area') rows2.push(lenRow('w', L1, mnt.t('app.light.width'), L.size[0]), lenRow('d', L1, mnt.t('app.light.depth'), L.size[1]));
      else rows2.push(lenRow('b', L1, mnt.t('app.light.bulb'), L.size[0]));
      rows2.push(lenRow('x', P1, mnt.t('app.light.x'), L.p[0]), lenRow('y', P1, mnt.t('app.light.y'), L.p[1]), lenRow('z', P1, mnt.t('app.light.height'), L.p[2]));
      const host2 = el('div', { className: 'mc-grid' });
      ccPropGrid.create(host2, { label: lightName(ST.selLight, L), key: 'light', rows: rows2, onChange: (id, v) => {
        if (id === 'lumens') return changeLight({ lumens: Number(v) });
        if (id === 'lux') return setLux(L, v);
        if (id === 'luxd') { const m0 = parseLength(typed(String(v)), u); if (m0 === null || !(m0 > 0)) { print(mnt.t('app.len.bad')); renderLights(true); return; } ST.luxDist = m0; renderLights(true); return; }
        if (id === 'color') return changeLight({ color: v });
        if (id === 'angle') return changeLight({ angle: Number(v) });
        const m = parseLength(typed(String(v)), u);
        if (m === null || !Number.isFinite(m)) { print(mnt.t('app.len.bad')); renderLights(true); return; }
        if (id === 'w') changeLight({ size: [m, L.size[1]] });
        else if (id === 'd') changeLight({ size: [L.size[0], m] });
        else if (id === 'b') changeLight({ size: [m, m] });
        else if (id === 'x') changeLight({ p: [m, L.p[1], L.p[2]] });
        else if (id === 'y') changeLight({ p: [L.p[0], m, L.p[2]] });
        else if (id === 'z') changeLight({ p: [L.p[0], L.p[1], m] });
      } });
      const presets2 = el('span', { className: 'mc-light-presets' }, [['warm', '#ffd2a1'], ['neutral', '#fff1dc'], ['cool', '#eef3ff']].map(([k, c]) => {
        const b = el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', title: mnt.t('app.light.' + k) }, mnt.t('app.light.' + k));
        b.addEventListener('click', () => changeLight({ color: c }));
        return b;
      }));
      const del2 = el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { lightDelete: '' } }, mnt.t('app.light.delete'));
      del2.addEventListener('click', () => {
        const id = ST.selLight, nm = lightName(id, model.lights.get(id));
        model.change(mnt.t('app.undo.light.delete'), (m) => m.deleteLight(id), []);
        ST.selLight = null; host.changed(); renderLights(true); print(mnt.t('app.light.deleted', { name: nm }));
      });
      const dup2 = el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { lightDuplicate: '' } }, mnt.t('app.light.duplicate')); dup2.addEventListener('click', duplicateSel);
      lightEdit.replaceChildren(host2, el('p', { className: 'mc-note', dataset: { lightLuxHow: '' } }, mnt.t('app.light.lux.how.' + L.kind)), el('div', { className: 'mc-row mc-grid-actions' }, presets2, dup2, del2));
      return;
    }
    const lum = el('input', { type: 'number', id: 'mc-light-lm', className: 'mc-input', min: '1', max: '200000', step: '50', value: String(L.lumens), dataset: { lightLumens: '' } });
    lum.addEventListener('change', () => changeLight({ lumens: Number(lum.value) }));
    const lux = el('input', { type: 'number', id: 'mc-light-lx', className: 'mc-input', min: '0.01', step: '1', value: String(Math.round(lampLux(L, luxD()) * 10) / 10), dataset: { lightLux: '' } });   // 0.14 MW.394
    lux.addEventListener('change', () => setLux(L, lux.value));
    const col = el('input', { type: 'color', id: 'mc-light-col', value: L.color, dataset: { lightColor: '' } });
    col.addEventListener('change', () => changeLight({ color: col.value }));
    const presets = el('span', { className: 'mc-light-presets' }, [['warm', '#ffd2a1'], ['neutral', '#fff1dc'], ['cool', '#eef3ff']].map(([k, c]) => {
      const b = el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', title: mnt.t('app.light.' + k) }, mnt.t('app.light.' + k));
      b.addEventListener('click', () => changeLight({ color: c }));
      return b;
    }));
    const luxd = len('mc-light-lxd', luxD(), (v) => { if (!(v > 0)) { print(mnt.t('app.len.bad')); renderLights(true); return; } ST.luxDist = v; renderLights(true); });
    const rows = [...row(mnt.t('app.light.lumens'), lum), ...row(mnt.t('app.light.lux'), lux), ...row(mnt.t('app.light.luxd'), luxd), ...row(mnt.t('app.light.color'), col), el('span'), presets];
    if (L.kind === 'spot') {
      const ang = el('input', { type: 'number', id: 'mc-light-ang', className: 'mc-input', min: '5', max: '170', step: '5', value: String(L.angle), dataset: { lightAngle: '' } });
      ang.addEventListener('change', () => changeLight({ angle: Number(ang.value) }));
      rows.push(...row(mnt.t('app.light.angle'), ang));
    }
    if (L.kind === 'area') rows.push(...row(mnt.t('app.light.width'), len('mc-light-w', L.size[0], (v) => changeLight({ size: [v, L.size[1]] }))), ...row(mnt.t('app.light.depth'), len('mc-light-d', L.size[1], (v) => changeLight({ size: [L.size[0], v] }))));
    else rows.push(...row(mnt.t('app.light.bulb'), len('mc-light-b', L.size[0], (v) => changeLight({ size: [v, v] }))));
    rows.push(...row(mnt.t('app.light.x'), len('mc-light-x', L.p[0], (v) => changeLight({ p: [v, L.p[1], L.p[2]] }))),
      ...row(mnt.t('app.light.y'), len('mc-light-y', L.p[1], (v) => changeLight({ p: [L.p[0], v, L.p[2]] }))),
      ...row(mnt.t('app.light.height'), len('mc-light-z', L.p[2], (v) => changeLight({ p: [L.p[0], L.p[1], v] }))));
    const del = el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { lightDelete: '' } }, mnt.t('app.light.delete'));
    del.addEventListener('click', () => {
      const id = ST.selLight, nm = lightName(id, model.lights.get(id));
      model.change(mnt.t('app.undo.light.delete'), (m) => m.deleteLight(id), []);
      ST.selLight = null; host.changed(); renderLights(true); print(mnt.t('app.light.deleted', { name: nm }));
    });
    const dup = el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { lightDuplicate: '' } }, mnt.t('app.light.duplicate')); dup.addEventListener('click', duplicateSel);
    lightEdit.replaceChildren(...rows, el('p', { className: 'mc-note', dataset: { lightLuxHow: '' } }, mnt.t('app.light.lux.how.' + L.kind)), el('span'), dup, del);
  }
  // the lamps' marks: a disc in the lamp's colour (a spot with its aim, a panel as its outline); dashed when off
  view.drawExtra = (g, project, c) => {
    syncSunLine();
    for (const [id, L] of model.lights) {
      const s = project(L.p);
      if (!s) continue;
      const sel = id === ST.selLight;
      g.setLineDash(L.on ? [] : [3, 3]); g.lineWidth = sel ? 2.5 : 1.5; g.strokeStyle = sel ? c.sel : c.ink; g.fillStyle = L.color;
      if (L.kind === 'area') {
        const ax = Math.abs(L.dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], e1 = norm(cross(L.dir, ax)), e2 = cross(L.dir, e1), w = L.size[0] / 2, h = L.size[1] / 2;
        const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => project(add(L.p, add(mul(e1, a * w), mul(e2, b * h)))));
        if (q.every(Boolean)) { g.beginPath(); q.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.closePath(); g.globalAlpha = 0.45; g.fill(); g.globalAlpha = 1; g.stroke(); }
      }
      if (L.kind === 'spot') { const a = project(add(L.p, mul(L.dir, 0.6))); if (a) { g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(a[0], a[1]); g.stroke(); } }
      g.beginPath(); g.arc(s[0], s[1], 6, 0, Math.PI * 2); g.fill(); g.stroke();
      for (let k = 0; k < 8; k++) { const an = (k * Math.PI) / 4; g.beginPath(); g.moveTo(s[0] + Math.cos(an) * 8, s[1] + Math.sin(an) * 8); g.lineTo(s[0] + Math.cos(an) * 11, s[1] + Math.sin(an) * 11); g.stroke(); }
    }
    g.setLineDash([]);
  };
  // 0.8 D8.5 rest (round 3, model_PART_3): while a drag orbits, a small marker shows the point it turns about (the model point picked at
  // the start, or the view's centre over empty space)
  { const extra0 = view.drawExtra;
    view.drawExtra = (g, project, c) => {
      extra0(g, project, c);
      if (!ST.camDrag || !ST.camDrag.orbiting || ST.presentation) return;
      const s = project(host.selTurn?.() || ST.camDrag.pivot || cam.target);
      if (!s) return;
      g.save(); g.setLineDash([]); g.lineWidth = 1.5; g.strokeStyle = c.sel || c.ink;
      g.beginPath(); g.arc(s[0], s[1], 6, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(s[0] - 10, s[1]); g.lineTo(s[0] - 3, s[1]); g.moveTo(s[0] + 3, s[1]); g.lineTo(s[0] + 10, s[1]);
      g.moveTo(s[0], s[1] - 10); g.lineTo(s[0], s[1] - 3); g.moveTo(s[0], s[1] + 3); g.lineTo(s[0], s[1] + 10); g.stroke();
      g.restore();
      view.pivotShown = [s[0], s[1]];   // tests read where it was drawn
    };
  }
  // a click on a lamp's mark (Select) picks the lamp before the tools see it
  ui.over.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || tools.name !== 'select' || !model.lights.size) return;
    const r = ui.over.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, vp = cam.viewProj();
    let best = null, bd = 11;
    for (const [id, L] of model.lights) { const s2 = cam.project(L.p, vp); if (s2) { const d = Math.hypot(s2[0] - x, s2[1] - y); if (d < bd) { bd = d; best = id; } } }
    if (best === null) return;
    e.stopImmediatePropagation(); e.preventDefault();
    ST.selLight = best; renderLights(true); view.invalidate();
    openSection(lightsSec);   // where its settings are
    print(mnt.t('app.light.picked', { name: lightName(best, model.lights.get(best)) }));
  }, true);

  return { flip, choosePaint, texMats, renderLights };
}
