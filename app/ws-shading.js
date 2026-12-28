/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws-shading.js — the Shading workspace (0.7 MT.1, session `materials`): the file's own materials as node graphs. The 3D view
 * keeps the top of the stage and shows every edit at once (render/three-mats.js refreshes the material in place); the node
 * editor (shading/editor.js) takes the bottom. The panel lists the file's materials (new, duplicate, rename, delete, paint),
 * makes an editable copy of a library material, and says which inputs the path tracer can only average. Follows PartCraft's
 * workspace pattern through workspaces.js.
 *
 *   materials       the open file's MaterialTable (shading/doc.js): modelcraft.js saves it beside the model and loads it
 *   attachShading({model, onEdit})   the pictures a graph reads come from model.images; onEdit after every material change
 *   libraryGraph(id, t) → graph      a library material as an editable node graph (its texture through a Library node)
 *   useLibraryMaterial(host, entry) → id   (MT.3) a LibraryCraft material into the file: its pictures (checked against their sha256)
 *                                    join the model's pictures, its graph becomes a material of the file with its credit (source);
 *                                    the same item version used again is the same material
 *   importTextureSet(host, files, name) → id | null   (MT.3) pictures (and zips of pictures) → a material, maps found by name
 *   exportMaterialX(host, id, flavor) / importMaterialX(host, files)   (MT.4) the material as MaterialX (.mtlx, zipped with its PNGs
 *                                    when it has textures), and MaterialX files (with their pictures, a zip, or a folder) as materials
 *
 *   placeDecal(host, file) / decal tool 'shadingdecal'   (MT.6) a picture → a material of its own (Picture → base colour + cut-out)
 *                                    and a decal placed where the next click lands (decals: shading/decal.js, kept in the table)
 *   texture painting, tool 'shadingpaint'   (MT.6) a round brush on the faces wearing one of the file's materials: it paints the
 *                                    picture behind the material's base colour (a material with none gets a new 512 × 512 one), on
 *                                    the face's UVs (meshes) or its own metres (push/pull faces); one stroke = one "Undo stroke".
 *                                    0.14 MW.332: erase, fill, pick colour, Save PNG; a dab on the model is a ball in 3D, so it
 *                                    paints every face it touches (across seams); the same brush works on the flat picture in the
 *                                    UV workspace (uvPaint, mesh/uv-editor.js)
 *
 *   bakeSelection(host, opts) → {map: picture key}   (MT.5) bakes the selected mesh's AO, curvature, normals (from a second selected
 *                                    object, the high-detail one) and lighting into pictures along its UVs (shading/texbake.js through
 *                                    the compute pool); the open material's Dirt and edge wear node gets the AO and curvature
 *
 *   Edit outside (shading/outside.js)   a picture of the open material (or of the selected face's material) is saved as a PNG and taken
 *                                    back each time it is saved elsewhere (a watched file, or a file dropped on the bar); Finish =
 *                                    one model undo step (model.sideStep), Cancel = the first picture; leaving Shading finishes.
 *                                    Save a guide = the picture with the selected face's outline drawn over it
 *
 * The panel's Material library (MT.3) lists LibraryCraft's materials (rendered previews); click one to use it (and paint the
 * selection), or drag it onto a face or a group in the view. Import a texture set takes pictures, a zip, or a folder.
 *
 * Keys: those of the node editor while it has the focus (Delete, Mod+Z, Shift+A, F, arrows; see shading/editor.js).
 */
import { registerWorkspace } from './workspaces.js';
import { NodeEditor } from './shading/editor.js';
import { NODE_TYPES, CATEGORIES, defaultValues, defaultParams } from './shading/nodes.js';
import { MaterialTable } from './shading/doc.js';
import { newGraph, outputNode } from './shading/graph.js';
import { INSIDE_PRESETS, needsBody } from './shading/inside.js';
import { formatLength, parseLength } from './units.js';
import { READY, readyGraph } from './shading/ready.js';
import { decodeImage } from './shading/images.js';
import { has } from './i18n.js';
import { gpuBaker } from './shading/bake-gpu.js';
import { MATERIALS, CATEGORIES as MAT_CATS, material as libMat, planarUV, uvStretch } from './render/materials.js';
import { swatchPixels } from './render/three-mats.js';
import { isMaterialPaint, toBase64, faceTris } from './model.js';
import { startVisit, startFolderVisit, fileName, guideLines, bytesOf, sniff, WATCH_MS, LIMIT_ONE } from './shading/outside.js';   // pictures edited in another program
import { picturesOf } from './shading/pictures.js';   // MW.1416: every picture of the selected objects
import { getHost } from './host.js';
import { imageKeys } from './shading/images.js';
import { listMaterials, loadMaterial, graphFor, sourceOf } from './shading/library.js';
import { pickMaps, textureSetGraph } from './shading/texset.js';
import { fromPhoto, decodePhoto } from './photo-material.js';   // 0.8 EG.62
import { openZip } from './skp/zip.js';
import { readMaterialX, writeMaterialX, ident } from './shading/mtlx.js';
import { zipStored } from './render/webm.js';
import { Tool, registerTool } from './tools.js';
import { makeDecal, decalGraph } from './shading/decal.js';
import { blankPicture, stamp, strokeDabs, pictureRgb, snapshot, restore, pickColor, fillTriangles, occupancy, stampSurface, closestWeights } from './shading/paint.js';
import { uvIslands } from './mesh/uv.js';
import { uvPaint } from './mesh/uv-editor.js';
import { pngBytes } from './render/pt-output.js';
import { IMG_SIZE, resample } from './shading/images.js';
import { bakeTextures } from './shading/texbake.js';
import { defTriangles } from './decals-mc.js';
import { sunPosition } from './sun.js';
import { apply, applyDir, invert, sub, cross, norm } from './vec.js';

export const materials = new MaterialTable();
let model = null, onEdit = () => {};
export function attachShading(o) {
  model = o.model;
  onEdit = o.onEdit || onEdit;
  materials.resolveImage = async (key) => {
    if (!key.startsWith('img:') || !model) return null;
    const im = model.images.get(key.slice(4));
    return im ? decodeImage(im.mime, im.data) : null;
  };
}

const G = (cmd, icon) => ({ cmd: 'shading-' + cmd, icon, labelKey: 'shading.cmd.' + cmd, titleKey: 'shading.cmd.' + cmd + '.title' });
const st = { box: null, editor: null, id: null, host: null, gpu: null, gpuTimer: 0, empty: null, lib: { state: 'idle', items: [], open: false }, drop: null, folder: null };
const DRAG_TYPE = 'application/x-cadcraft-material';
const NEEDS_MAT = new Set(['duplicate', 'delete', 'paint', 'add', 'frame']);
st.brush = { radius: 12, color: '#3a6ea5', strength: 0.8, hardness: 0.5 };
st.mode = 'paint';   // MW.332: 'paint' | 'erase' | 'fill' | 'pick' (Alt held = pick)
st.fillAll = false; st.sessionSnap = new Map();   // fill: this face's island | the whole picture; erase goes back to the picture as it was when painting began
st.decal = { width: 0.5 };
st.picVer = 0; st.uv = { on: false, host: null, tool: null, redraw: null, press: null, decoding: '' };   // MW.332: painting in the UV view
st.strokes = [];
st.photo = { size: 1, rough: 0.65 };   // 0.8 EG.62: the tile size in metres and the base roughness the panel's "From a photo" uses
st.bake = { maps: { ao: true, curvature: true, normal: false, light: false }, size: 512, rays: 32, dist: 0, width: 1, cage: 2, busy: null };   // texture painting's undo: [{key, snap}], newest last

export const SHADING_WS = registerWorkspace({
  id: 'shading', labelKey: 'app.ws.shading', icon: 'palette2',
  groups: [
    { labelKey: 'shading.group.material', items: [G('new', 'plus-square'), G('duplicate', 'copy'), G('delete', 'trash'), G('paint', 'paint-bucket')] },
    { labelKey: 'shading.group.nodes', items: [G('add', 'node-plus'), G('frame', 'fullscreen')] },
    { labelKey: 'shading.group.surface', items: [G('decal', 'sticky'), G('texpaint', 'brush')] },
    { labelKey: 'shading.group.done', items: [G('done', 'box-arrow-left')] },
  ],
  enter(host) { return enter(host); },
  exit(host) { exit(host); },
  command(cmd, host) { return command(cmd.slice(8), host); },
  renderPanel(host, box) { return panel(host, box); },
  toolState(cmd, host) {
    const name = cmd.slice(8);
    if (NEEDS_MAT.has(name) && !materials.has(st.id)) return { ok: false, why: host.t('shading.why.no_material') };
    if (name === 'texpaint') return { ok: true, pressed: host.tools?.name === 'shadingpaint' };
    if (name === 'decal') return { ok: true, pressed: host.tools?.name === 'shadingdecal' };
    return { ok: true };
  },
  changed(host) { if (st.id && !materials.has(st.id)) open(host, materials.list()[0]?.id || null); },
  keydown(ev, host) {
    // MT.6: Mod+Z while painting takes back the last stroke (the model's own undo does not hold pictures)
    if (host.tools?.name === 'shadingpaint' && (ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z') return undoStroke(host);
    return false;
  },
});

// MW.1585: English until the language files carry these keys (a translation run writes them)
const EN = {
  'shading.param.stretch_x': 'Stretch X', 'shading.param.stretch_y': 'Stretch Y', 'shading.param.stretch_z': 'Stretch Z',
  'shading.param.stretch_link': 'Keep the three stretches equal', 'shading.param.stretch_z.off': 'UV placing has only two directions: Stretch X and Y work, Z does nothing.',
  'shading.panel.stretch': 'The picture is stretched X {x}, Y {y}, Z {z} along the object\u2019s own axes.',
  'shading.panel.stretch_uv': 'The picture is stretched X {x} (across) and Y {y} (up).',
  'shading.mx.stretch_note': 'Stretch X {x}, Y {y}, Z {z} is not written for box or triplanar placing.',
};
const en = (t, key, vars) => (has(key) ? t(key, vars) : EN[key].replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m)));
const stretched = (b) => !!b.stretch && b.stretch.some((v, i) => v !== 1 && (i < 2 || b.mapping !== 0));
/** The size one tile covers on a UV-placed face, stretch included (painting works in these units). */
const paintTile = (m) => { const s = uvStretch(m); return s ? [m.size[0] * s[0], m.size[1] * s[1]] : m.size; };

const words = (t) => ({
  node: (x) => t('shading.node.' + x), input: (x) => t('shading.in.' + x), output: (x) => t('shading.out.' + x),
  param: (x) => (x.startsWith('stretch_') ? en(t, 'shading.param.' + x) : t('shading.param.' + x)), off: (x) => en(t, 'shading.param.' + x + '.off'), option: (x) => t('shading.opt.' + x), cat: (x) => t('shading.cat.' + x),
});

function enter(host) {
  st.host = host;
  host.stage.classList.add('mc-stage-shading');
  st.box = host.el('div', { className: 'mc-shading', dataset: { shadingEditor: '' } });
  host.stage.append(st.box);
  st.editor = new NodeEditor(st.box, {
    el: host.el, t: host.t, types: NODE_TYPES, categories: CATEGORIES, words: words(host.t),
    onChange: (g) => edited(host, g),
    choices: {
      image: () => (model ? [...model.images].map(([id, im]) => ({ key: 'img:' + id, name: im.name || id })) : []),
      library: () => MATERIALS.filter((m) => m.tex).map((m) => ({ id: m.id, name: host.t('render.mat.' + m.id) })),
    },
  });
  st.empty = host.el('div', { className: 'mc-shading-empty', dataset: { shadingEmpty: '' } },
    host.el('p', {}, host.t('shading.empty')),
    host.el('button', { type: 'button', className: 'btn-plot btn-sm-cc btn-xs-cc', onclick: () => command('new', host) }, host.t('shading.cmd.new')));
  st.box.append(st.empty);
  // the material of the selection, when it wears one of the file's
  let pick = st.id && materials.has(st.id) ? st.id : null;
  const def = host.model.context(host.path)?.def;
  for (const s of host.sel) {
    const c = s.t === 'f' ? def?.faces.get(s.id)?.color : s.t === 'i' ? def?.insts.get(s.id)?.color : null;
    if (isMaterialPaint(c) && materials.has(c.slice(4))) { pick = c.slice(4); break; }
  }
  open(host, pick || materials.list()[0]?.id || null);
  // MT.3: a library material dragged from the panel onto the view paints what is under the pointer
  const over = host.viewEl;
  if (over) {
    const dragover = (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes(DRAG_TYPE)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } };
    const drop = async (e) => {
      const uuid = e.dataTransfer?.getData(DRAG_TYPE);
      const entry = uuid && st.lib.items.find((x) => x.uuid === uuid);
      if (!entry) return;
      e.preventDefault();
      const x = e.clientX, y = e.clientY;
      const id = await useLibraryMaterial(host, entry);
      if (id && !host.paintAt?.(x, y, 'mat:' + id, materials.get(id).graph.name)) host.print(host.t('shading.lib.drop_miss'));
    };
    over.addEventListener('dragover', dragover); over.addEventListener('drop', drop);
    st.drop = () => { over.removeEventListener('dragover', dragover); over.removeEventListener('drop', drop); };
  }
  if ('gpu' in navigator) navigator.gpu.requestAdapter().then((a) => a?.requestDevice()).then((d) => { if (d && st.box) { st.gpu = gpuBaker(d); st.gpuDevice = d; } }).catch(() => {});
  host.tip(host.t('shading.hint'));
  return true;
}
function exit(host) {
  finishOutside(host, true);
  finishOutsideAll(host, true);
  clearTimeout(st.gpuTimer);
  st.drop?.(); st.drop = null;
  st.editor?.destroy(); st.editor = null;
  st.box?.remove(); st.box = null;
  st.gpu?.destroy(); st.gpu = null; st.gpuDevice?.destroy?.(); st.gpuDevice = null;
  host.stage.classList.remove('mc-stage-shading');
  if (host.tools && (host.tools.name === 'shadingpaint' || host.tools.name === 'shadingdecal')) host.tools.set('select');
  host.view.invalidate();
}
/** Show material `id` in the editor (null: the empty state). */
function open(host, id) {
  st.id = id && materials.has(id) ? id : null;
  if (st.empty) st.empty.hidden = !!st.id;
  if (st.editor) { st.editor.root.hidden = !st.id; if (st.id) st.editor.setGraph(materials.get(st.id).graph); }
  if (st.id) materials.prepare(st.id).then((n) => { if (n) { host.view.invalidate(); host.renderPanel(); } }).catch(() => {});
  host.renderPanel();
}
function edited(host, g) {
  if (!st.id) return;
  materials.setGraph(st.id, g);
  onEdit();
  materials.prepare(st.id).catch(() => {});
  host.view.invalidate();
  host.renderPanel();
  // the renderer's full-size bake on the graphics card, when there is one (the view's comes from the JS bake at its own size)
  clearTimeout(st.gpuTimer);
  const id = st.id;
  st.gpuTimer = setTimeout(async () => {
    const m = materials.get(id);
    if (!st.gpu || !m) return;
    try { materials.adopt(id, 512, await st.gpu.bake(m.graph, { size: 512, images: materials.imageMap(m.graph) })); } catch (e) { host.print(host.t('shading.gpu_failed')); }
  }, 400);
}

/** A picture's bytes into the model's pictures (kept with the file) and the bake's: → its key 'img:<id>'. */
async function addPictureBytes(name, mime, bytes) {
  const data = toBase64(bytes);
  const im = await decodeImage(mime, data);
  let r = 0, g = 0, b = 0;
  const n = im.w * im.h;
  for (let i = 0; i < n; i++) { r += im.data[i * 4]; g += im.data[i * 4 + 1]; b += im.data[i * 4 + 2]; }
  const hx = (x) => Math.round(x / n).toString(16).padStart(2, '0');
  const id = model.addImage({ name, mime, data, avg: '#' + hx(r) + hx(g) + hx(b) });
  materials.images.set('img:' + id, im);
  return 'img:' + id;
}

/** MT.3: a LibraryCraft material into the file (once per item version) → its id | null (the reason printed). */
export async function useLibraryMaterial(host, entry) {
  const { t } = host;
  try {
    const known = materials.findSource(entry.uuid, entry.version);
    if (known) { open(host, known); return known; }
    host.print(t('shading.lib.loading', { name: entry.name }));
    const { item, pictures } = await loadMaterial(entry);
    const keys = {};
    for (const [role, p] of Object.entries(pictures)) keys[role] = await addPictureBytes(p.file, p.media, p.bytes);
    const id = materials.create(item.name, graphFor(item, (role) => keys[role] || ''), sourceOf(item, entry));
    onEdit(); open(host, id);
    host.print(t('shading.lib.used', { name: item.name, credit: materials.get(id).source?.attribution || '' }));
    return id;
  } catch (e) {
    host.print(t('shading.lib.failed', { name: entry.name, why: t('shading.lib.why.' + (['sha256', 'too_big', 'not_material', 'bad_graph'].includes(e.code) ? e.code : 'fetch')) }));
    return null;
  }
}

/** A made picture (a map from photo-material.js) into the model's pictures and the bake's → its key 'img:<id>'. */
function addMadePicture(name, im, avg) {
  const data = toBase64(pngBytes(im.w, im.h, pictureRgb(im)));
  const id = model.addImage({ name, mime: 'image/png', data, avg });
  materials.images.set('img:' + id, im);
  return 'img:' + id;
}
/**
 * 0.8 EG.62: one photo (raw pixels from photo-material.js decodePhoto) → a tiling material: colour, roughness and a normal map worked
 * out from it, as a node material of the file (the Shading panel's button and the assistant's material_make both end here).
 * opts: name, size (metres the photo shows across = the tile), crop, flatten, seamless, roughness, bump (photo-material.js).
 * preview: true makes the maps and reports, adding nothing. → {id, name, paint ('mat:<id>'), size, maps, ...stats, notes}
 */
export function makeMaterialFromPhoto(photo, { name = '', size = 1, preview = false, ...opts } = {}) {
  // i18n-ignore: developer assertion: callers (the Shading panel, the photo tool) check that a model is open first
  if (!model) throw new Error('No model is open.');
  const tile = Math.min(100, Math.max(0.01, Number.isFinite(size) ? size : 1));
  const r = fromPhoto(photo, opts);
  // i18n-ignore: stored default name when the tool gives none; the panel path names it from shading.photo.default_name
  const title = String(name || 'Photo material').slice(0, 80);
  if (preview) return { id: null, name: title, paint: null, size: tile, maps: ['color', 'roughness', 'normal'], ...r.stats, notes: r.notes };
  const keys = {
    color: addMadePicture(title + ' (color)', r.color, r.stats.meanColor),
    roughness: addMadePicture(title + ' (roughness)', r.roughness, '#808080'),
    normal: addMadePicture(title + ' (normal)', r.normal, '#8080ff'),
  };
  const graph = textureSetGraph({ color: 1, roughness: 1, normal: 1 }, { name: title, size: [tile, tile], convention: 'opengl', key: (role) => keys[role] });
  const id = materials.create(title, graph);
  onEdit();
  return { id, name: title, paint: 'mat:' + id, size: tile, maps: ['color', 'roughness', 'normal'], ...r.stats, notes: r.notes };
}
/** The Shading panel's "From a photo": a picture file → the material, opened. */
async function materialFromPhotoFile(host, file) {
  const { t } = host;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 32 * 1048576) { host.print(t('shading.photo.bad')); return null; }
  try {
    const photo = await decodePhoto(file.type, new Uint8Array(await file.arrayBuffer()));
    const name = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_\-.]+/g, ' ').trim() || t('shading.photo.default_name');
    const r = makeMaterialFromPhoto(photo, { name, size: st.photo.size, roughness: st.photo.rough });
    open(host, r.id);
    host.print(t('shading.photo.done', { name: r.name, size: r.size, before: r.seam.before, after: r.seam.after }));
    return r.id;
  } catch (e) { host.print(t('shading.photo.bad')); return null; }
}

const PIC_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
/** MT.3: pictures (and zips of pictures) → a material, the maps found by their names → its id | null. */
export async function importTextureSet(host, files, setName = '', { size = 1, open: openIt = true } = {}) {
  const { t } = host;
  const all = [];   // {name, bytes}
  for (const f of files) {
    const nm = String(f.webkitRelativePath || f.name || '');
    if (/\.zip$/i.test(nm)) {
      if (f.size > 256 * 1048576) { host.print(t('shading.import.too_big', { name: f.name })); continue; }
      try {
        const zip = openZip(new Uint8Array(await f.arrayBuffer()), 0), budget = { used: 0 };
        for (const e of zip.names) if (/\.(png|jpe?g|webp)$/i.test(e) && !/(^|\/)__MACOSX\//.test(e)) all.push({ name: e, bytes: await zip.read(e, budget) });
        setName = setName || nm.replace(/^.*\//, '').replace(/\.zip$/i, '');
      } catch (e) { host.print(t('shading.import.bad_zip', { name: f.name })); }
    } else if (/\.(png|jpe?g|webp)$/i.test(nm)) {
      if (f.size > 32 * 1048576) { host.print(t('shading.import.too_big', { name: f.name })); continue; }
      all.push({ name: nm, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
  }
  const { maps, skipped, convention } = pickMaps(all.map((x) => x.name));
  if (!maps.color && !maps.roughness && !maps.normal && !maps.metalness && !maps.height) { host.print(t('shading.import.none')); return null; }
  if (!setName) {
    // the set's name: the words its files share before the map word (Brick_Wall_Color.png, Brick_Wall_Rough.png → Brick Wall)
    const bases = Object.values(maps).map((n) => n.split('/').pop().replace(/\.[a-z0-9]+$/i, ''));
    let pre = bases[0] || '';
    for (const b of bases) while (pre && !b.startsWith(pre)) pre = pre.slice(0, -1);
    setName = pre.replace(/[_\-. ]+$/, '').replace(/[_\-.]+/g, ' ').trim() || t('shading.import.default_name');
  }
  try {
    const keys = {};
    for (const [role, n] of Object.entries(maps)) {
      const x = all.find((y) => y.name === n), ext = n.split('.').pop().toLowerCase();
      keys[role] = await addPictureBytes(n.split('/').pop(), PIC_MIME[ext], x.bytes);
    }
    const graph = textureSetGraph(maps, { name: setName, size: [size, size], convention, key: (role) => keys[role] });
    const id = materials.create(setName, graph);
    onEdit(); if (openIt) open(host, id);
    host.print(t('shading.import.done', { name: setName, maps: Object.keys(maps).map((r) => t('shading.map.' + r)).join(', '), n: skipped.length }));
    return id;
  } catch (e) { host.print(t('shading.picture.bad')); return null; }
}

/**
 * The Materials panel's [+] dialog (owner 2026-12-12): picture files (or a zip) → a new material of the file, without opening the node editor.
 * Pictures named like a texture set (color / roughness / normal ...) become that set; one ordinary picture is made seamless and gets a roughness
 * and a normal map from it (the "From a photo" way). `size`: metres one tile covers. host: {t, print, view}. → the material's id | null.
 */
export async function addMaterial(host, files, { name = '', size = 1 } = {}) {
  const { t } = host, tile = Math.min(100, Math.max(0.01, Number.isFinite(size) ? size : 1));
  const all = await expandFiles(host, files, /\.(png|jpe?g|webp)$/i);
  if (!all.length) { host.print(t('shading.import.none')); return null; }
  const { maps } = pickMaps(all.map((x) => x.name));
  let id = null;
  if (Object.keys(maps).length) id = await importTextureSet(host, files, name, { size: tile, open: false });
  else if (all.length === 1) {
    const f = all[0], ext = f.name.split('.').pop().toLowerCase();
    try {
      const photo = await decodePhoto(PIC_MIME[ext], f.bytes);
      const title = name || f.name.replace(/^.*\//, '').replace(/\.[a-z0-9]+$/i, '').replace(/[_\-.]+/g, ' ').trim() || t('shading.photo.default_name');
      id = makeMaterialFromPhoto(photo, { name: title, size: tile, roughness: st.photo.rough }).id;
    } catch (e) { host.print(t('shading.photo.bad')); return null; }
  } else { host.print(t('shading.import.none')); return null; }
  if (id) materials.prepare(id).then(() => host.view?.invalidate()).catch(() => {});
  return id;
}

/**
 * Material sets (owner 2026-12-12): the file's own materials, with the pictures they read, as one plain JSON value ({materials: [{name, graph,
 * pictures: {'img:<id>': {name, mime, data (base64)}}}]}); kept in the person's account (account-sets-mc.js) or in a file, and added to any model later.
 * exportMaterialSet(ids?) → the value (all of the file's materials when ids is absent); importMaterialSet(value) → [new ids].
 */
export function exportMaterialSet(ids = null) {
  const out = [];
  for (const m of materials.list()) {
    if (ids && !ids.includes(m.id)) continue;
    const pictures = {};
    for (const k of imageKeys(m.graph)) {
      if (!k.startsWith('img:')) continue;
      const im = model.images.get(k.slice(4));
      if (im && im.data) pictures[k] = { name: String(im.name || 'picture').slice(0, 120), mime: im.mime, data: im.data };
    }
    out.push({ name: String(m.graph.name || 'Material').slice(0, 80), graph: JSON.parse(JSON.stringify(m.graph)), pictures });
  }
  return { materials: out };
}
export async function importMaterialSet(value) {
  const list = value && Array.isArray(value.materials) ? value.materials.slice(0, 50) : [];
  const made = [];
  for (const m of list) {
    if (!m || typeof m !== 'object' || !m.graph || !Array.isArray(m.graph.nodes)) continue;
    let text = JSON.stringify(m.graph);
    for (const [old, p] of Object.entries(m.pictures && typeof m.pictures === 'object' ? m.pictures : {})) {
      if (!/^img:[A-Za-z0-9_-]{1,40}$/.test(old) || !p || !/^image\/(png|jpeg|webp)$/.test(p.mime) || typeof p.data !== 'string' || p.data.length > 4 * 1048576) continue;
      let bytes;
      try { const bin = atob(p.data); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); } catch { continue; }
      const key = await addPictureBytes(String(p.name || 'picture').slice(0, 120), p.mime, bytes);
      text = text.split('"' + old + '"').join('"' + key + '"');
    }
    try {
      const id = materials.create(String(m.name || m.graph.name || 'Material').slice(0, 80), JSON.parse(text));
      made.push(id);
    } catch { /* a graph this build cannot read: left out */ }
  }
  if (made.length) { onEdit(); for (const id of made) materials.prepare(id).then(() => {}).catch(() => {}); }
  return made;
}

/** Files → [{name (path), bytes}] with zips opened (their pictures and .mtlx files). */
async function expandFiles(host, files, keep) {
  const all = [];
  for (const f of files) {
    const nm = String(f.webkitRelativePath || f.name || '');
    if (/\.zip$/i.test(nm)) {
      if (f.size > 256 * 1048576) { host.print(host.t('shading.import.too_big', { name: f.name })); continue; }
      try {
        const zip = openZip(new Uint8Array(await f.arrayBuffer()), 0), budget = { used: 0 };
        for (const e of zip.names) if (keep.test(e) && !/(^|\/)__MACOSX\//.test(e)) all.push({ name: e, bytes: await zip.read(e, budget) });
      } catch (e) { host.print(host.t('shading.import.bad_zip', { name: f.name })); }
    } else if (keep.test(nm)) {
      if (f.size > 32 * 1048576) { host.print(host.t('shading.import.too_big', { name: f.name })); continue; }
      all.push({ name: nm, bytes: new Uint8Array(await f.arrayBuffer()) });
    }
  }
  return all;
}

/** MT.4: the material `id` as MaterialX: a .mtlx, or a zip of it and its PNG textures. */
export function exportMaterialX(host, id, flavor = 'open_pbr') {
  const m = materials.get(id);
  if (!m) return false;
  // a material that follows geometry has no tile to write as a texture: its plain values go out, and the status line says so
  const full = materials.bake(id, 512), bake = full.geo ? { ...full, layers: { base: null, data: null, emit: null }, height: null, linked: [], flags: {} } : full;
  if (full.geo) host.print(host.t('shading.mx.geo_note'));
  const { xml, files, notes } = writeMaterialX([{ name: m.graph.name || id, bake }], { flavor });
  const base = ident(m.graph.name || id), te = new TextEncoder();
  if (!files.length) host.download(te.encode(xml), base + '.mtlx', 'application/xml');
  else host.download(zipStored([{ name: base + '.mtlx', data: te.encode(xml) }, ...files]), base + '.zip', 'application/zip');
  host.print(host.t('shading.mx.exported', { file: base + (files.length ? '.zip' : '.mtlx'), n: files.length }) + (notes.some((x) => x.startsWith('mapping:')) ? ' ' + host.t('shading.mx.mapping_note') : '') + (notes.some((x) => x.startsWith('mapping:') && x.includes(':stretch ')) ? ' ' + en(host.t, 'shading.mx.stretch_note', { x: String(full.stretch[0]), y: String(full.stretch[1]), z: String(full.stretch[2]) }) : ''));
  return true;
}

/** MT.4: MaterialX files (with their pictures, a zip, or a folder) → materials of the file; pictures found by path, name or stem. */
export async function importMaterialX(host, files) {
  const { t } = host;
  const all = await expandFiles(host, files, /\.(mtlx|png|jpe?g|webp)$/i);
  const docs = all.filter((x) => /\.mtlx$/i.test(x.name));
  if (!docs.length) { host.print(t('shading.mx.no_file')); return []; }
  const pics = all.filter((x) => /\.(png|jpe?g|webp)$/i.test(x.name));
  const norm = (p) => String(p).replace(/\\/g, '/').replace(/^(\.\/)+/, '').toLowerCase();
  const stem = (p) => norm(p).split('/').pop().replace(/\.[a-z0-9]+$/i, '');
  const rank = (n) => (/\.png$/i.test(n) ? 0 : /\.jpe?g$/i.test(n) ? 1 : 2);
  const made = [];
  for (const doc of docs) {
    const dir = norm(doc.name).replace(/[^/]*$/, '');
    const want = [];
    let r;
    try {
      r = readMaterialX(new TextDecoder().decode(doc.bytes), {
        resolve: (file) => {
          const p = norm(file), full = norm(dir + p);
          const hit = pics.find((x) => norm(x.name) === full) || pics.find((x) => norm(x.name) === p) || pics.find((x) => norm(x.name).split('/').pop() === p.split('/').pop())
            || pics.filter((x) => stem(x.name) === stem(p)).sort((a, b) => rank(a.name) - rank(b.name))[0];
          if (!hit) return null;
          let k = want.indexOf(hit);
          if (k < 0) { want.push(hit); k = want.length - 1; }
          return 'mx:' + k;
        },
      });
    } catch (e) { host.print(t('shading.mx.bad', { file: doc.name.split('/').pop() })); continue; }
    if (!r.materials.length) { host.print(t('shading.mx.none', { file: doc.name.split('/').pop() })); continue; }
    try {
      const keys = [];
      for (const w of want) { const ext = w.name.split('.').pop().toLowerCase(); keys.push(await addPictureBytes(w.name.split('/').pop(), PIC_MIME[ext], w.bytes)); }
      for (const m of r.materials) {
        for (const n of m.graph.nodes) for (const k of ['image', 'curvature', 'occlusion']) if (typeof n.params[k] === 'string' && n.params[k].startsWith('mx:')) n.params[k] = keys[Number(n.params[k].slice(3))] || '';
        made.push(materials.create(m.name, m.graph));
        const left = m.notes.map((x) => { const [k, v] = [x.slice(0, x.indexOf(':')), x.slice(x.indexOf(':') + 1)]; return t('shading.mx.note.' + (['file', 'node', 'approx'].includes(k) ? k : 'other'), { what: v }); });
        if (left.length) host.print(t('shading.mx.left_out', { name: m.name, what: left.join(', ') }));
      }
    } catch (e) { host.print(t('shading.picture.bad')); }
    host.print(t('shading.mx.imported', { n: r.materials.length, file: doc.name.split('/').pop() }));
  }
  if (made.length) { onEdit(); open(host, made[0]); }
  return made;
}

/** The library section of the panel: LibraryCraft's materials, loaded the first time it is opened. */
function libraryPanel(host, box) {
  const { t, el } = host;
  const grid = el('div', { className: 'mc-libmats', dataset: { shadingLibGrid: '' } });
  const det = el('details', { className: 'mc-shading-lib', dataset: { shadingLibrary: '' } }, el('summary', {}, t('shading.lib.h')), grid);
  det.open = st.lib.open;
  const fill = () => {
    grid.replaceChildren();
    if (st.lib.state === 'loading') grid.append(el('p', { className: 'mc-note' }, t('shading.lib.loading_list')));
    else if (st.lib.state === 'error') grid.append(el('p', { className: 'mc-note' }, t('shading.lib.unreachable')));
    else if (!st.lib.items.length) grid.append(el('p', { className: 'mc-note' }, t('shading.lib.empty')));
    for (const it of st.lib.items) {
      const b = el('button', { type: 'button', className: 'mc-libmat', draggable: 'true', title: t('shading.lib.card', { name: it.name }), dataset: { shadingLibItem: it.uuid } },
        it.preview_url ? el('img', { src: it.preview_url, alt: '', width: '64', height: '64', loading: 'lazy' }) : el('span', { className: 'mc-libmat-none', 'aria-hidden': 'true' }),
        el('span', {}, it.name));
      b.addEventListener('click', async () => { const id = await useLibraryMaterial(host, it); if (id && host.sel.some((x) => x.t === 'f' || x.t === 'i')) host.choosePaint?.('mat:' + id, materials.get(id).graph.name); });
      b.addEventListener('dragstart', (e) => { e.dataTransfer.setData(DRAG_TYPE, it.uuid); e.dataTransfer.setData('text/plain', it.name); e.dataTransfer.effectAllowed = 'copy'; });
      grid.append(b);
    }
  };
  det.addEventListener('toggle', () => {
    st.lib.open = det.open;
    if (det.open && st.lib.state === 'idle') {
      st.lib.state = 'loading'; fill();
      listMaterials().then((items) => { st.lib.items = items; st.lib.state = 'ready'; fill(); }).catch(() => { st.lib.state = 'error'; fill(); });
    }
  });
  fill();
  box.append(det);
  // import a texture set: pictures or a zip, or a folder
  const files = el('input', { type: 'file', multiple: true, accept: 'image/png,image/jpeg,image/webp,.zip,application/zip', hidden: true, dataset: { shadingImportFiles: '' } });
  const folder = el('input', { type: 'file', multiple: true, webkitdirectory: '', hidden: true, dataset: { shadingImportFolder: '' } });
  files.addEventListener('change', () => { const fs = [...(files.files || [])]; files.value = ''; if (fs.length) importTextureSet(host, fs); });
  folder.addEventListener('change', () => { const fs = [...(folder.files || [])]; folder.value = ''; if (fs.length) importTextureSet(host, fs, (fs[0].webkitRelativePath || '').split('/')[0] || ''); });
  box.append(el('h3', { className: 'mc-h' }, t('shading.import.h')),
    el('div', { className: 'mc-shading-acts' }, files, folder,
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingImport: '' }, onclick: () => files.click() }, t('shading.import.files')),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingImportDir: '' }, onclick: () => folder.click() }, t('shading.import.folder'))),
    el('p', { className: 'mc-note' }, t('shading.import.how')));
  // 0.8 EG.62: a material from one photo
  const photoFile = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, dataset: { shadingPhotoFile: '' } });
  photoFile.addEventListener('change', () => { const f = photoFile.files && photoFile.files[0]; photoFile.value = ''; if (f) materialFromPhotoFile(host, f); });
  const photoSize = el('input', { type: 'number', className: 'mc-input', id: 'mc-shading-photo-size', min: '0.01', max: '100', step: 'any', value: String(st.photo.size), dataset: { shadingPhotoSize: '' } });
  photoSize.addEventListener('change', () => { const v = parseFloat(photoSize.value); st.photo.size = Number.isFinite(v) && v > 0 ? Math.min(100, v) : 1; photoSize.value = String(st.photo.size); });
  const photoRough = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(st.photo.rough), id: 'mc-shading-photo-rough', dataset: { shadingPhotoRough: '' } });
  photoRough.addEventListener('input', () => { st.photo.rough = parseFloat(photoRough.value); });
  box.append(el('h3', { className: 'mc-h' }, t('shading.photo.h')),
    el('label', { for: 'mc-shading-photo-size' }, t('shading.photo.size')), photoSize,
    el('label', { for: 'mc-shading-photo-rough' }, t('shading.photo.rough')), photoRough,
    el('div', { className: 'mc-shading-acts' }, photoFile,
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingPhoto: '' }, onclick: () => photoFile.click() }, t('shading.photo.pick'))),
    el('p', { className: 'mc-note' }, t('shading.photo.how')));
  // MT.4: MaterialX
  const mxFiles = el('input', { type: 'file', multiple: true, accept: '.mtlx,.zip,image/png,image/jpeg,image/webp,application/zip', hidden: true, dataset: { shadingMxFiles: '' } });
  const mxFolder = el('input', { type: 'file', multiple: true, webkitdirectory: '', hidden: true, dataset: { shadingMxFolder: '' } });
  mxFiles.addEventListener('change', () => { const fs = [...(mxFiles.files || [])]; mxFiles.value = ''; if (fs.length) importMaterialX(host, fs); });
  mxFolder.addEventListener('change', () => { const fs = [...(mxFolder.files || [])]; mxFolder.value = ''; if (fs.length) importMaterialX(host, fs); });
  const flavor = el('select', { className: 'mc-select', id: 'mc-shading-mx-flavor', dataset: { shadingMxFlavor: '' } },
    el('option', { value: 'open_pbr' }, t('shading.mx.open_pbr')), el('option', { value: 'standard_surface' }, t('shading.mx.standard_surface')));
  flavor.value = st.mxFlavor || 'open_pbr';
  flavor.addEventListener('change', () => { st.mxFlavor = flavor.value; });
  box.append(el('h3', { className: 'mc-h' }, t('shading.mx.h')),
    el('label', { for: 'mc-shading-mx-flavor' }, t('shading.mx.flavor')), flavor,
    el('div', { className: 'mc-shading-acts' }, mxFiles, mxFolder,
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', disabled: !st.id, dataset: { shadingMxExport: '' }, onclick: () => exportMaterialX(host, st.id, flavor.value) }, t('shading.mx.export')),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingMxImport: '' }, onclick: () => mxFiles.click() }, t('shading.mx.import')),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingMxImportDir: '' }, onclick: () => mxFolder.click() }, t('shading.mx.import_folder'))),
    el('p', { className: 'mc-note' }, t('shading.mx.how')));
}

/** A picture from the computer into the model's pictures (kept with the file) and a new Picture node that reads it. */
async function addPicture(host, file) {
  const { t } = host;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 16 * 1048576) { host.print(t('shading.picture.bad')); return; }
  try {
    const data = toBase64(new Uint8Array(await file.arrayBuffer()));
    const im = await decodeImage(file.type, data);
    let r = 0, g = 0, b = 0;
    const n = im.w * im.h;
    for (let i = 0; i < n; i++) { r += im.data[i * 4]; g += im.data[i * 4 + 1]; b += im.data[i * 4 + 2]; }
    const hx = (x) => Math.round(x / n).toString(16).padStart(2, '0');
    const id = model.addImage({ name: file.name, mime: file.type, data, avg: '#' + hx(r) + hx(g) + hx(b) });
    materials.images.set('img:' + id, im);
    st.editor?.addNode('image', null, { image: 'img:' + id });
    host.print(t('shading.picture.added', { name: file.name }));
  } catch (e) { host.print(t('shading.picture.bad')); }
}

/** A library material as a node graph: its texture through a Library node, its look's numbers on the output. */
export function libraryGraph(id, t) {
  const m = libMat(id), g = newGraph(t('render.mat.' + id));
  const out = outputNode(g);
  Object.assign(out.values, { base_color: m.color, specular_roughness: m.rough, base_metalness: m.metal, transmission_weight: m.glass || 0 });
  if (m.glass > 0) { out.values.transmission_color = m.color; out.params.thin_walled = true; }
  if (m.tex) {
    out.params.width = m.tex.size?.[0] || 1; out.params.height = m.tex.size?.[1] || 1;
    out.x = 560;
    g.nodes.push({ id: 2, type: 'library', x: 40, y: 40, values: defaultValues('library'), params: { ...defaultParams('library'), material: id } });
    g.nodes.push({ id: 3, type: 'bump', x: 300, y: 260, values: defaultValues('bump'), params: { ...defaultParams('bump'), distance: 0.004 * (m.bump || 0.6) } });
    g.links.push({ from: [2, 'color'], to: [1, 'base_color'] }, { from: [2, 'roughness'], to: [1, 'specular_roughness'] }, { from: [2, 'height'], to: [3, 'height'] }, { from: [3, 'normal'], to: [1, 'normal'] });
  }
  return g;
}

async function command(name, host) {
  const { t } = host;
  switch (name) {
    case 'done': host.setWorkspace('model'); return true;
    case 'new': {
      const id = materials.create(t('shading.new_name', { n: materials.size + 1 }));
      onEdit(); open(host, id); host.print(t('shading.made', { name: materials.get(id).graph.name }));
      return true;
    }
    case 'duplicate': {
      if (!st.id) return false;
      const id = materials.duplicate(st.id);
      materials.rename(id, t('shading.copy_name', { name: materials.get(st.id).graph.name }));
      onEdit(); open(host, id);
      return true;
    }
    case 'delete': {
      if (!st.id) return false;
      const name = materials.get(st.id).graph.name;
      const k = await host.ask({ title: t('shading.delete.h'), text: t('shading.delete.text', { name }), buttons: [['cancel', t('app.btn.cancel'), 'btn-line'], ['delete', t('shading.delete.ok'), 'btn-plot btn-danger']] });
      if (k !== 'delete') return false;
      materials.remove(st.id);
      onEdit(); open(host, materials.list()[0]?.id || null);
      host.print(t('shading.deleted', { name }));
      return true;
    }
    case 'paint': {
      if (!st.id) return false;
      host.choosePaint?.('mat:' + st.id, materials.get(st.id).graph.name);
      return true;
    }
    case 'add': st.editor?.add.focus(); st.editor?.add.showPicker?.(); return true;
    case 'decal': {
      if (host.tools.name === 'shadingdecal') { host.tools.set('select'); host.renderPanel(); return true; }
      st.decalInput?.click();
      return true;
    }
    case 'texpaint': {
      host.tools.set(host.tools.name === 'shadingpaint' ? 'select' : 'shadingpaint');
      host.renderPanel();
      return true;
    }
    case 'frame': st.editor?.frame(); return true;
    default: return false;
  }
}

/** What the open material is like inside its body: tint by distance, fog, and light from behind through thin parts. */
function insidePanel(host, box, m) {
  const { t, el } = host, I = m.inside || null, through = needsBody(I);
  const put = (fn) => {
    const next = { tint: null, tintDepth: 0.05, fog: 0, fogColor: '#d0d0d0', glow: 0, glowDepth: 0.01, ...(materials.get(m.id).inside || {}) };
    fn(next);
    materials.setInside(m.id, next); onEdit(); host.renderPanel();
  };
  const units = host.model.units;
  const len = (id, value, zero, apply) => {
    const i = el('input', { type: 'text', className: 'mc-input', id, spellcheck: false, value: zero && !(value > 0) ? '0' : formatLength(value, units) });
    i.addEventListener('change', () => {
      const v = zero && Number(i.value.trim()) === 0 ? 0 : parseLength(i.value, units);
      if (v === null || !Number.isFinite(v) || v < 0 || (!zero && !(v > 0))) { host.print(t('app.soft.err.number')); host.renderPanel(); return; }
      apply(v);
    });
    return i;
  };
  const color = (id, value, apply) => { const i = el('input', { type: 'color', id, value }); i.addEventListener('change', () => apply(i.value)); return i; };
  const row = (id, key, input) => [el('label', { for: id, className: 'k' }, t(key)), el('span', { className: 'v' }, input)];
  const see = el('input', { type: 'checkbox', checked: !!I && I.tint !== null, dataset: { insideThrough: '' }, onchange: (e) => put((n) => { n.tint = e.target.checked ? '#ffffff' : null; }) });
  const glow = el('input', { type: 'range', id: 'mc-inside-glow', min: '0', max: '1', step: '0.05', value: String(I ? I.glow : 0), disabled: through });
  glow.value = String(I ? I.glow : 0);
  glow.addEventListener('change', () => put((n) => { n.glow = Number(glow.value); }));
  const rows = [];
  if (I && I.tint !== null) rows.push(...row('mc-inside-tint', 'shading.inside.tint', color('mc-inside-tint', I.tint, (v) => put((n) => { n.tint = v; }))),
    ...row('mc-inside-depth', 'shading.inside.depth', len('mc-inside-depth', I.tintDepth, false, (v) => put((n) => { n.tintDepth = v; }))));
  rows.push(...row('mc-inside-fog', 'shading.inside.fog', len('mc-inside-fog', I ? I.fog : 0, true, (v) => put((n) => { n.fog = v; }))));
  if (I && I.fog > 0) rows.push(...row('mc-inside-fogcolor', 'shading.inside.fog_color', color('mc-inside-fogcolor', I.fogColor, (v) => put((n) => { n.fogColor = v; }))));
  rows.push(...row('mc-inside-glow', 'shading.inside.glow', glow));
  if (I && I.glow > 0 && !through) rows.push(...row('mc-inside-glowdepth', 'shading.inside.glow_depth', len('mc-inside-glowdepth', I.glowDepth, false, (v) => put((n) => { n.glowDepth = v; }))));
  box.append(el('section', { className: 'mc-inside', dataset: { shadingInside: m.id } },
    el('h3', { className: 'mc-h' }, t('shading.inside.h')),
    el('label', { className: 'mc-check' }, see, t('shading.inside.through')),
    el('div', { className: 'mc-props mc-mod-props' }, ...rows),
    el('p', { className: 'mc-note', dataset: { shadingInsideNote: '' } }, t(through ? 'shading.inside.note_through' : 'shading.inside.note'))));
}

/** New materials with an inside, ready to paint on. */
function insidePresets(host, box) {
  const { t, el } = host;
  const sel = el('select', { className: 'mc-select', id: 'mc-shading-inside', dataset: { shadingInsidePreset: '' } },
    el('option', { value: '' }, t('shading.panel.copy_choose')), ...INSIDE_PRESETS.map((p) => el('option', { value: p.id }, t('shading.inside.preset.' + p.id))));
  sel.addEventListener('change', () => {
    const p = INSIDE_PRESETS.find((x) => x.id === sel.value);
    if (!p) return;
    const name = t('shading.inside.preset.' + p.id), g = newGraph(name);
    Object.assign(outputNode(g).values, p.values);
    const id = materials.create(name, g);
    materials.setInside(id, p.inside);
    onEdit(); open(host, id); host.print(t('shading.made', { name }));
  });
  box.append(el('label', { for: 'mc-shading-inside' }, t('shading.inside.new')), sel);
}

/** The panel: the file's materials, the one being edited, a copy of a library material, what the path tracer averages. */
function panel(host, box) {
  const { t, el } = host;
  if (st.visit) box.append(outsideBar(host));
  if (st.folder) box.append(folderBar(host));
  const list = el('div', { className: 'mc-shading-list', role: 'radiogroup', 'aria-label': t('shading.panel.mine'), dataset: { shadingList: '' } });
  for (const m of materials.list()) {
    const sw = el('span', { className: 'mc-swatch is-mat', 'aria-hidden': 'true' });
    const e = libMat(m.id);
    if (e) {
      sw.style.background = e.color;
      const px = swatchPixels(m.id, 24);
      if (px) { const c = document.createElement('canvas'); c.width = px.w; c.height = px.h; c.getContext('2d').putImageData(new ImageData(px.data, px.w, px.h), 0, 0); sw.style.backgroundImage = 'url(' + c.toDataURL() + ')'; }
    }
    list.append(el('button', { type: 'button', role: 'radio', 'aria-checked': String(m.id === st.id), className: 'mc-shading-item' + (m.id === st.id ? ' is-on' : ''), dataset: { shadingMat: m.id }, onclick: () => open(host, m.id) }, sw, el('span', {}, m.graph.name || m.id)));
  }
  box.append(el('h3', { className: 'mc-h' }, t('shading.panel.mine')), materials.size ? list : el('p', { className: 'mc-note' }, t('shading.panel.none')));
  if (st.id) {
    const m = materials.get(st.id);
    const nm = el('input', { type: 'text', className: 'mc-input', id: 'mc-shading-name', value: m.graph.name, maxlength: '80', spellcheck: false, dataset: { shadingName: '' } });
    nm.addEventListener('change', () => { const v = nm.value.trim(); if (!v) { nm.value = m.graph.name; return; } materials.rename(st.id, v); onEdit(); host.renderPanel(); });
    box.append(el('label', { for: 'mc-shading-name' }, t('shading.panel.name')), nm);
    const pic = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, dataset: { shadingPictureFile: '' } });
    pic.addEventListener('change', () => { const f = pic.files && pic.files[0]; pic.value = ''; if (f) addPicture(host, f); });
    box.append(el('div', { className: 'mc-shading-acts' }, pic, el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingPicture: '' }, onclick: () => pic.click() }, t('shading.panel.picture'))));
    picturesPanel(host, box, m);
    const b = materials.bake(st.id, 64);
    if (b.notes.length) box.append(el('p', { className: 'mc-note', dataset: { shadingAveraged: '' } }, t('shading.panel.averaged', { inputs: b.notes.map((x) => t('shading.in.' + x)).join(', ') })));
    if (b.height) box.append(el('p', { className: 'mc-note' }, t('shading.panel.displacement')));
    if (m.source) box.append(el('p', { className: 'mc-note', dataset: { shadingCredit: '' } }, t('shading.panel.credit', { credit: m.source.attribution || m.source.license })));
    if (b.geo) {
      const value = (a) => t('shading.geo.' + (a.q === 'slope' ? 'slope' : a.q + a.i)) + ' (' + t('shading.opt.' + a.space) + ')';
      box.append(el('p', { className: 'mc-note', dataset: { shadingGeo: '' } }, t('shading.panel.geo', { values: b.geo.axes.map(value).join(', ') })));
      if (b.geo.dropped) box.append(el('p', { className: 'mc-note', dataset: { shadingGeoMany: '' } }, t('shading.panel.geo_many', { n: String(b.geo.dropped) })));
    } else box.append(el('p', { className: 'mc-note' }, t('shading.panel.tile', { w: String(b.size[0]), h: String(b.size[1]), mapping: t('shading.opt.' + ['uv', 'box', 'triplanar'][b.mapping]) })));
    if (stretched(b)) box.append(el('p', { className: 'mc-note', dataset: { shadingStretch: '' } }, en(t, b.mapping === 0 ? 'shading.panel.stretch_uv' : 'shading.panel.stretch', { x: String(b.stretch[0]), y: String(b.stretch[1]), z: String(b.stretch[2]) })));
    insidePanel(host, box, m);
  }
  facePanel(host, box);
  selectionPanel(host, box);
  insidePresets(host, box);
  // an editable copy of a library material
  const sel = el('select', { className: 'mc-select', id: 'mc-shading-lib', dataset: { shadingLib: '' } }, el('option', { value: '' }, t('shading.panel.copy_choose')));
  sel.append(el('optgroup', { label: t('shading.panel.ready') }, READY.map((k) => el('option', { value: 'ready:' + k }, t('shading.ready.' + k)))));
  for (const c of MAT_CATS) {
    const ms = MATERIALS.filter((m) => m.cat === c);
    if (ms.length) sel.append(el('optgroup', { label: t('render.matcat.' + c) }, ms.map((m) => el('option', { value: m.id }, t('render.mat.' + m.id)))));
  }
  sel.addEventListener('change', () => {
    if (!sel.value) return;
    const ready = sel.value.startsWith('ready:') ? sel.value.slice(6) : null, name = t(ready ? 'shading.ready.' + ready : 'render.mat.' + sel.value);
    const id = materials.create(name, ready ? readyGraph(ready, name) : libraryGraph(sel.value, t));
    onEdit(); open(host, id); host.print(t(ready ? 'shading.made' : 'shading.copied', { name }));
  });
  box.append(el('label', { for: 'mc-shading-lib' }, t('shading.panel.copy')), sel);
  libraryPanel(host, box);
  decalPanel(host, box);
  paintPanel(host, box);
  bakePanel(host, box);
  box.append(el('p', { className: 'mc-note' }, t('shading.panel.how')));
  return t('app.ws.shading');
}

// ---------------------------------------------------------------------------------------------------------------------------
// MT.6: decals and texture painting

/** What lies under screen point ev: the face, its placement path, the point and normal in its definition's coordinates, its paint,
 *  and where on its material's tile it is (tile units: a mesh's UVs, else metres along the face ÷ the tile) | null. */
export function surfaceAt(h, ev) {
  const hit = h.scene().hit(h.cam.ray(ev.x, ev.y));
  if (!hit) return null;
  const path = hit.f.path, ctx = h.model.context(path);
  if (!ctx) return null;
  const def = ctx.def, inv = invert(ctx.m), pL = apply(inv, hit.p);
  const [a, b, c] = hit.f.tris[0].map((q) => apply(inv, q)), nL = norm(cross(sub(b, a), sub(c, a)));
  // the placement's paint: the innermost placement that has one (as the renderers walk them)
  let paint = null, d = h.model.root;
  for (const iid of path) { const inst = d.insts.get(iid); if (!inst) break; if (inst.color) paint = inst.color; d = h.model.def(inst.def); }
  let face = null, uv = null, tface = -1, tmesh = null;
  if (def.mesh) {
    // the shown mesh's triangle holding the point: its corners' UVs, weighted
    const M = def.shown || def.mesh, T = M.triangulate(), P = M.P, hV = M.hV, uvA = M.attrArray('uv');
    let best = null;
    for (let i = 0; i < T.n; i++) {
      const q = [0, 1, 2].map((k) => { const v = hV[T.tri[i * 3 + k]] * 3; return [P[v], P[v + 1], P[v + 2]]; });
      const w = bary(pL, q[0], q[1], q[2]);
      if (!w || w.dist > (best ? best.dist : 1e-3) || Math.min(w.a, w.b, w.c) < -1e-4) continue;
      best = { i, ...w };
    }
    if (best) {
      face = M.facePaint(T.face[best.i]); tface = T.face[best.i]; tmesh = M;
      if (uvA) { const hs = [0, 1, 2].map((k) => T.tri[best.i * 3 + k]); uv = [0, 1].map((j) => best.a * uvA[hs[0] * 2 + j] + best.b * uvA[hs[1] * 2 + j] + best.c * uvA[hs[2] * 2 + j]); }
    }
  } else {
    face = def.faces.get(hit.f.id)?.color || null;
  }
  const p = face || paint, mid = isMaterialPaint(p) ? p.slice(4) : null;
  const m = mid && materials.has(mid) ? libMat(mid) : null;
  let tuv = null;
  if (m) {
    const ts = paintTile(m), sk = uvStretch(m) || [1, 1];   // MW.1585
    if (def.mesh) tuv = uv && [uv[0] / sk[0], uv[1] / sk[1]];
    else { const w = planarUV(pL, nL); tuv = [w[0] / ts[0], w[1] / ts[1]]; }
  }
  return { hit, path, def, pL, nL, paint: p, material: m ? mid : null, tuv, mesh: tmesh, face: tface };
}
function bary(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), n = cross(ab, ac), nn = n[0] * n[0] + n[1] * n[1] + n[2] * n[2];
  if (!(nn > 1e-20)) return null;
  const ap = sub(p, a), dist = Math.abs(ap[0] * n[0] + ap[1] * n[1] + ap[2] * n[2]) / Math.sqrt(nn);
  const cb = cross(ap, ac), cc = cross(ab, ap);
  const bw = (cb[0] * n[0] + cb[1] * n[1] + cb[2] * n[2]) / nn, cw = (cc[0] * n[0] + cc[1] * n[1] + cc[2] * n[2]) / nn;
  return { a: 1 - bw - cw, b: bw, c: cw, dist };
}

/** A blank picture's bytes into the model's pictures: a new picture each time (the kernel keeps one copy of equal pictures). */
async function addBlankPicture(name, hex) {
  const im = blankPicture(hex);
  for (let k = 0; k < 64; k++) {
    const data = toBase64(pngBytes(IMG_SIZE, IMG_SIZE, pictureRgb(im)));
    if (![...model.images.values()].some((x) => x.data === data)) {
      const id = model.addImage({ name, mime: 'image/png', data, avg: hex });
      materials.images.set('img:' + id, im);
      return 'img:' + id;
    }
    im.data[0] = (im.data[0] + 1) % 256;   // an identical blank picture is already in the file: one corner texel differs
  }
  return null;
}

/** MW.332 fill: the UV island of the face under the pointer (or the whole picture) goes to the brush colour. → texels filled */
function fillPicture(im, s) {
  if (st.fillAll || !s.mesh) {
    const all = [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]];
    return fillTriangles(im, all, { color: st.brush.color, strength: st.brush.strength, margin: 0 });
  }
  const M = s.mesh, U = M.attrArray('uv'), isl = uvIslands(M).find((f) => f.includes(s.face)) || [s.face], tris = [];
  for (const f of isl) {
    const hs = M.faceCorners(f, []), c = hs.map((h) => [U[h * 2], U[h * 2 + 1]]);
    for (let i = 1; i + 1 < c.length; i++) tris.push([c[0], c[i], c[i + 1]]);
  }
  const inIsland = new Set(isl), others = [];
  for (let f = 0; f < M.nf; f++) if (!M.faceDead(f) && !inIsland.has(f)) {
    const c = M.faceCorners(f, []).map((h) => [U[h * 2], U[h * 2 + 1]]);
    for (let i = 1; i + 1 < c.length; i++) others.push({ t: [c[0], c[i], c[i + 1]] });
  }
  return fillTriangles(im, tris, { color: st.brush.color, strength: st.brush.strength, margin: 3, occupied: occupancy(im, others) });
}

/** MW.332: the picture painting works on as a PNG file named after the material. */
function savePng(host, id = st.id) {
  const m = id && materials.get(id);
  const out = m && outputNode(m.graph), link = out && m.graph.links.find((l) => l.to[0] === out.id && l.to[1] === 'base_color');
  const n = link && m.graph.nodes.find((x) => x.id === link.from[0]), key = n && n.type === 'image' ? String(n.params.image) : '';
  const im = key.startsWith('img:') ? materials.images.get(key) : null;
  if (!im) { host.print(host.t('shading.tp.png_none')); return; }
  const name = String(m.graph.name || id).replace(/[\\/:*?"<>|]+/g, '_') || 'picture';
  host.download(pngBytes(im.w, im.h, pictureRgb(im)), name + '.png', 'image/png');
  host.print(host.t('shading.tp.png_saved', { file: name + '.png', w: im.w }));
}

/** The picture texture painting paints for material `id`: the Picture node feeding its base colour; one is made (blank, in the
 *  material's colour) when the base colour is a plain value. → {key} | {why} */
async function paintTarget(host, id) {
  const m = materials.get(id), g = m.graph, out = outputNode(g);
  if ((out.params.mapping || 'uv') !== 'uv') return { why: 'mapping' };
  const link = g.links.find((l) => l.to[0] === out.id && l.to[1] === 'base_color');
  if (link) {
    const n = g.nodes.find((x) => x.id === link.from[0]);
    if (n && n.type === 'image' && String(n.params.image).startsWith('img:')) return { key: n.params.image };
    return { why: 'nodes' };
  }
  const v = out.values.base_color, hex = typeof v === 'string' ? v : '#ffffff';
  const key = await addBlankPicture(host.t('shading.tp.picture_name', { name: g.name || id }), hex);
  if (!key) return { why: 'nodes' };
  const ng = JSON.parse(JSON.stringify(g)), nid = ng.nodes.reduce((a, x) => Math.max(a, x.id), 0) + 1, o = outputNode(ng);
  ng.nodes.push({ id: nid, type: 'image', x: o.x - 280, y: o.y, values: defaultValues('image'), params: { ...defaultParams('image'), image: key } });
  ng.links.push({ from: [nid, 'color'], to: [o.id, 'base_color'] });
  materials.setGraph(id, ng);
  if (st.id === id && st.editor) st.editor.setGraph(materials.get(id).graph);
  onEdit();
  host.print(host.t('shading.tp.made_picture', { name: g.name || id }));
  return { key };
}

/** A painted picture back into the model's pictures (PNG), so the file keeps it. */
function savePicture(key) {
  const im = materials.images.get(key), rec = model?.images.get(key.slice(4));
  if (!im || !rec) return;
  let r = 0, g = 0, b = 0;
  const n = im.w * im.h;
  for (let i = 0; i < n; i++) { r += im.data[i * 4]; g += im.data[i * 4 + 1]; b += im.data[i * 4 + 2]; }
  const hx = (x) => Math.round(x / n).toString(16).padStart(2, '0');
  rec.data = toBase64(pngBytes(im.w, im.h, pictureRgb(im)));
  rec.mime = 'image/png';
  rec.avg = '#' + hx(r) + hx(g) + hx(b);
  onEdit();
}

/** The picture key behind material `id`'s base colour (a Picture node linked straight to it) → 'img:…' | ''. */
function paintedKey(id) {
  const m = id && materials.get(id), out = m && outputNode(m.graph), link = out && m.graph.links.find((l) => l.to[0] === out.id && l.to[1] === 'base_color');
  const n = link && m.graph.nodes.find((x) => x.id === link.from[0]);
  return n && n.type === 'image' && String(n.params.image).startsWith('img:') ? String(n.params.image) : '';
}

function undoStroke(host) {
  const s = st.strokes.pop();
  if (!s) { host.print(host.t('shading.tp.nothing_to_undo')); return true; }
  const im = materials.images.get(s.key);
  if (im) { restore(im, s.snap); materials.touchImage(s.key); savePicture(s.key); }
  st.picVer++; uvRedraw();
  host.print(host.t('shading.tp.undone'));
  host.view.invalidate(); host.renderPanel();
  return true;
}

/** MW.332: the picture painting works on for material `id`, ready in memory (made if there is none) → {key, im} | null (says why). */
async function openPicture(host, id) {
  const t = host.t, r = await paintTarget(host, id);
  if (!r.key) { host.print(t('shading.tp.why.' + r.why)); return null; }
  if ((st.visit && r.key === st.visit.key) || st.folder?.keys.has(r.key)) { host.print(t('shading.outside.no_paint')); return null; }
  if (!materials.images.get(r.key)) await materials.prepare(id);
  const im = materials.images.get(r.key);
  if (!im) { host.print(t('shading.picture.bad')); return null; }
  if (!st.sessionSnap.has(r.key)) st.sessionSnap.set(r.key, snapshot(im));
  return { key: r.key, im };
}
/** One stroke = one "Undo stroke": the picture as it was. */
function keepStroke(key, im) {
  st.strokes.push({ key, snap: snapshot(im) });
  if (st.strokes.length > 20) st.strokes.shift();
}
const strokeBrush = (key, mode) => (mode === 'erase' ? { ...st.brush, erase: st.sessionSnap.get(key) } : st.brush);

/** MW.332: the triangles of the placement under the pointer that wear `material`, in world coordinates with their places on the
 *  picture: a dab is measured on these, so it crosses seams. → [{p, t}] */
function surfaceTriangles(h, path, material) {
  const ctx = h.model.context(path);
  if (!ctx) return [];
  const def = ctx.def, out = [], wears = (p) => isMaterialPaint(p) && p.slice(4) === material;
  let around = null, d = h.model.root;
  for (const iid of path) { const inst = d.insts.get(iid); if (!inst) break; if (inst.color) around = inst.color; d = h.model.def(inst.def); }
  if (def.mesh) {
    const M = def.shown || def.mesh, T = M.triangulate(), P = M.P, hV = M.hV, U = M.attrArray('uv');
    if (!U) return [];
    for (let i = 0; i < T.n; i++) {
      if (M.fFl[T.face[i]] & 4 || !wears(M.facePaint(T.face[i]) || around)) continue;
      const hs = [0, 1, 2].map((k) => T.tri[i * 3 + k]);
      out.push({ p: hs.map((c) => { const v = hV[c] * 3; return apply(ctx.m, [P[v], P[v + 1], P[v + 2]]); }), t: hs.map((c) => { const sk = uvStretch(material) || [1, 1]; return [U[c * 2] / sk[0], U[c * 2 + 1] / sk[1]]; }) });
    }
    return out;
  }
  const size = paintTile(libMat(material));
  for (const f of def.faces.values()) {
    if (!wears(f.color || around)) continue;
    for (const tri of faceTris(def, f)) {
      const q = tri.map((v) => def.verts.get(v)), n = norm(cross(sub(q[1], q[0]), sub(q[2], q[0])));
      out.push({ p: q.map((v) => apply(ctx.m, v)), t: q.map((v) => { const uv = planarUV(v, n); return [uv[0] / size[0], uv[1] / size[1]]; }) });
    }
  }
  return out;
}
const unit3 = (p) => norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
/** The triangle at world point p, and how many texels a metre of it takes. */
function densityAt(tris, p, im) {
  let best = null, dist = Infinity;
  for (const tr of tris) {
    const w = closestWeights(p, ...tr.p), q = [0, 1, 2].map((j) => w[0] * tr.p[0][j] + w[1] * tr.p[1][j] + w[2] * tr.p[2][j]);
    const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2;
    if (d >= dist) continue;
    const area = Math.hypot(...cross(sub(tr.p[1], tr.p[0]), sub(tr.p[2], tr.p[0])));
    const [a, b, c] = tr.t, uv = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) * im.w * im.h;
    if (area > 0 && uv > 0) { best = tr; dist = d; best.k = Math.sqrt(uv / area); }
  }
  return best;
}

class TexturePaintTool extends Tool {
  get hint() { return st.host ? st.host.t('shading.tp.hint') : ''; }
  down(ev) {
    this.pressed = true;
    const s = surfaceAt(this.h, ev);
    if (!s) return;
    this.lastEv = { x: ev.x, y: ev.y };
    this.begin(s, (ev.alt || ev.altKey) ? 'pick' : st.mode);
  }
  async begin(s, mode = 'paint') {
    const host = st.host, t = host.t;
    if (!s.material) { host.print(t(isMaterialPaint(s.paint) ? 'shading.tp.why.library' : 'shading.tp.why.no_material')); this.pressed = false; return; }
    if (!s.tuv) { host.print(t('shading.tp.why.no_uv')); this.pressed = false; return; }
    this.starting = true;
    const r = await openPicture(host, s.material);
    this.starting = false;
    if (!r) { this.pressed = false; return; }
    const { key, im } = r;
    if (mode === 'pick') {
      st.brush.color = pickColor(im, s.tuv[0], s.tuv[1]);
      host.print(t('shading.tp.picked', { color: st.brush.color }));
      this.pressed = false; host.renderPanel(); return;
    }
    keepStroke(key, im);
    if (mode === 'fill') {
      const n = fillPicture(im, s);
      host.print(t('shading.tp.filled', { n }));
      this.stroke = { key, im, material: s.material, fill: true };
      this.pressed = false; this.end(); return;
    }
    this.brush = strokeBrush(key, mode);
    this.stroke = { key, im, material: s.material, last: s, places: new Map(), R: 0 };
    this.dab(s);
    this.refresh(false);
    if (!this.pressed) this.end();
  }
  /** A ball of the brush's size at the hit, stamped on every face of that placement it touches. */
  dab(s) {
    const k = this.stroke, id = s.path.join('/');
    let at = k.places.get(id);
    if (!at) { const tris = surfaceTriangles(this.h, s.path, k.material); k.places.set(id, at = { tris, occupied: occupancy(k.im, tris) }); }
    const here = densityAt(at.tris, s.hit.p, k.im);
    if (!here) return;
    k.R = st.brush.radius / here.k;
    const nh = unit3(here.p);
    // faces looking the other way (the far side of a thin wall) are left alone
    const near = at.tris.filter((tr) => { const n = unit3(tr.p); return n[0] * nh[0] + n[1] * nh[1] + n[2] * nh[2] > -0.5; });
    stampSurface(k.im, near, s.hit.p, k.R, this.brush, { occupied: at.occupied });
  }
  move(ev) {
    this.h.overlay({ brush: { x: ev.x, y: ev.y, r: 10, off: false, invert: false } });
    if (!this.stroke || this.starting) return;
    const s = surfaceAt(this.h, ev), from = this.lastEv;
    this.lastEv = { x: ev.x, y: ev.y };
    if (!s || s.material !== this.stroke.material || !s.tuv) return;
    // dabs along the way, found through the screen so they stay on the surface
    const p0 = this.stroke.last.hit.p, p1 = s.hit.p, gap = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    const n = this.stroke.R > 0 ? Math.min(32, Math.max(1, Math.ceil(gap / (this.stroke.R * 0.35)))) : 1;
    for (let i = 1; i < n; i++) {
      const q = surfaceAt(this.h, { x: from.x + ((ev.x - from.x) * i) / n, y: from.y + ((ev.y - from.y) * i) / n });
      if (q && q.material === this.stroke.material && q.tuv) this.dab(q);
    }
    this.dab(s);
    this.stroke.last = s;
    this.refresh(false);
  }
  up() { this.pressed = false; if (this.stroke) this.end(); }
  end() { const k = this.stroke.key; this.stroke = null; this.refresh(true, k); savePicture(k); st.host?.renderPanel(); }
  /** What reads the picture bakes again — at most every 120 ms while the stroke goes on. */
  refresh(now, k = null) {
    const key = k || this.stroke?.key || this.lastKey;
    this.lastKey = key;
    clearTimeout(this.timer);
    const go = () => { this.timer = 0; this.lastRefresh = Date.now(); st.picVer++; if (materials.touchImage(key)) st.host?.view.invalidate(); };
    if (now || !this.lastRefresh || Date.now() - this.lastRefresh > 120) go(); else this.timer = setTimeout(go, 120);
  }
  cancel() { if (this.stroke) this.end(); this.h.overlay(null); }
}
registerTool('shadingpaint', TexturePaintTool);

class DecalTool extends Tool {
  constructor(T, name, arg = {}) { super(T, name); this.arg = arg; }
  get hint() { return st.host ? st.host.t('shading.decal.hint') : ''; }
  down(ev) {
    const host = st.host, t = host.t, s = surfaceAt(this.h, ev);
    if (!s) { host.print(t('shading.decal.miss')); return; }
    const a = this.arg, id = materials.addDecal(makeDecal({ p: s.pL, n: s.nL, size: a.size, path: s.path, material: a.material, name: a.name }));
    if (!id) { host.print(t('shading.decal.full')); return; }
    onEdit();
    host.print(t('shading.decal.placed', { name: a.name }));
    this.T.set('select');
    host.renderPanel();
  }
}
registerTool('shadingdecal', DecalTool);

/** MT.6: a picture → its own decal material, then the decal tool places it where the next click lands. */
export async function placeDecal(host, file) {
  const { t } = host;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 16 * 1048576) { host.print(t('shading.picture.bad')); return null; }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let aspect = 1;
    try { const bmp = await createImageBitmap(new Blob([bytes], { type: file.type })); aspect = bmp.height / bmp.width || 1; bmp.close?.(); } catch (e) { /* square */ }
    const key = await addPictureBytes(file.name, file.type, bytes);
    const name = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 60) || t('shading.decal.default_name');
    const size = [st.decal.width, Math.round(st.decal.width * aspect * 1000) / 1000];
    const id = materials.create(t('shading.decal.material_name', { name }), decalGraph(name, key, size));
    onEdit();
    host.tools.set('shadingdecal', { material: id, size, name });
    host.tip(t('shading.decal.hint'));
    host.print(t('shading.decal.click', { name }));
    host.renderPanel();
    return id;
  } catch (e) { host.print(t('shading.picture.bad')); return null; }
}

/** Turn a decal a quarter turn about its normal; resize it (its material's tile follows). */
function turnDecal(id) {
  const d = materials.decal(id);
  if (!d) return;
  materials.updateDecal(id, { u: cross(d.n, d.u), size: [d.size[1], d.size[0]] });
  syncDecalTile(id);
}
function resizeDecal(id, w) {
  const d = materials.decal(id);
  if (!d || !(w > 0)) return;
  const h = Math.round((w * d.size[1]) / d.size[0] * 1000) / 1000;
  materials.updateDecal(id, { size: [w, h], depth: Math.max(0.01, Math.min(w, h) / 2) });
  syncDecalTile(id);
}
function syncDecalTile(id) {
  const d = materials.decal(id), m = d && materials.get(d.material);
  if (!m) return;
  const g = JSON.parse(JSON.stringify(m.graph)), o = outputNode(g);
  o.params.width = d.size[0]; o.params.height = d.size[1];
  materials.setGraph(d.material, g);
  onEdit();
}

function decalPanel(host, box) {
  const { t, el } = host;
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, dataset: { shadingDecalFile: '' } });
  file.addEventListener('change', () => { const f = file.files && file.files[0]; file.value = ''; if (f) placeDecal(host, f); });
  st.decalInput = file;
  const w = el('input', { type: 'number', className: 'mc-input', id: 'mc-shading-decal-w', min: '0.01', max: '100', step: '0.05', value: String(st.decal.width), dataset: { shadingDecalWidth: '' } });
  w.addEventListener('change', () => { const v = Number(w.value); if (v > 0 && v <= 100) st.decal.width = v; else w.value = String(st.decal.width); });
  box.append(el('h3', { className: 'mc-h' }, t('shading.decal.h')),
    el('label', { for: 'mc-shading-decal-w' }, t('shading.decal.width')), w,
    el('div', { className: 'mc-shading-acts' }, file, el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingDecalPlace: '' }, onclick: () => file.click() }, t('shading.decal.place'))));
  const list = materials.decalList();
  if (!list.length) { box.append(el('p', { className: 'mc-note' }, t('shading.decal.none'))); return; }
  for (const d of list) {
    const sz = el('input', { type: 'number', className: 'mc-input mc-decal-w', min: '0.01', max: '100', step: '0.05', value: String(d.size[0]), 'aria-label': t('shading.decal.width_of', { name: d.name }), dataset: { shadingDecalSize: d.id } });
    sz.addEventListener('change', () => { const v = Number(sz.value); if (v > 0 && v <= 100) { resizeDecal(d.id, v); host.renderPanel(); } else sz.value = String(d.size[0]); });
    box.append(el('div', { className: 'mc-decal', dataset: { shadingDecal: d.id } },
      el('span', { className: 'mc-decal-name' }, d.name || d.id), sz,
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', title: t('shading.decal.turn'), dataset: { shadingDecalTurn: d.id }, onclick: () => { turnDecal(d.id); host.renderPanel(); } }, t('shading.decal.turn_short')),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingDecalEdit: d.id }, onclick: () => open(host, d.material) }, t('shading.decal.edit')),
      el('button', { type: 'button', className: 'btn-line btn-danger btn-sm-cc btn-xs-cc', dataset: { shadingDecalDelete: d.id }, onclick: () => { materials.removeDecal(d.id); onEdit(); host.print(t('shading.decal.deleted', { name: d.name })); host.renderPanel(); } }, t('shading.decal.delete'))));
  }
}

function paintPanel(host, box) {
  const { t, el } = host;
  const on = host.tools?.name === 'shadingpaint';
  box.append(el('h3', { className: 'mc-h' }, t('shading.tp.h')),
    el('div', { className: 'mc-shading-acts' },
      el('button', { type: 'button', className: on ? 'btn-plot btn-sm-cc btn-xs-cc' : 'btn-line btn-sm-cc btn-xs-cc', 'aria-pressed': String(on), dataset: { shadingTpToggle: '' }, onclick: () => command('texpaint', host) }, t(on ? 'shading.tp.stop' : 'shading.tp.start')),
      undoButton(host)),
    ...brushControls(host, st.id),
    el('p', { className: 'mc-note' }, t('shading.tp.how')));
}
const undoButton = (host) => host.el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', disabled: !st.strokes.length, dataset: { shadingTpUndo: '' }, onclick: () => undoStroke(host) }, host.t('shading.tp.undo'));
/** The tool, Save PNG and the brush: the same in the Shading panel and the UV panel. `id` = the material Save PNG writes. */
function brushControls(host, id) {
  const { t, el } = host;
  const field = (fid, key, input) => [el('label', { for: fid }, t(key)), input];
  const col = el('input', { type: 'color', id: 'mc-shading-tp-color', value: st.brush.color, dataset: { shadingTpColor: '' } });
  col.addEventListener('input', () => { st.brush.color = col.value.toLowerCase(); });
  const range = (rid, k, min, max, step) => {
    const r = el('input', { type: 'range', id: rid, min: String(min), max: String(max), step: String(step), value: String(st.brush[k]), dataset: { shadingTp: k } });
    r.addEventListener('input', () => { st.brush[k] = Number(r.value); });
    return r;
  };
  const sel = el('select', { id: 'mc-shading-tp-mode', className: 'mc-select', dataset: { shadingTpMode: '' } }, ...['paint', 'erase', 'fill', 'pick'].map((k) => el('option', { value: k, selected: st.mode === k }, t('shading.tp.mode.' + k))));
  sel.addEventListener('change', () => { st.mode = sel.value; });
  return [
    ...field('mc-shading-tp-mode', 'shading.tp.mode', sel),
    el('label', { className: 'mc-check' }, el('input', { type: 'checkbox', checked: st.fillAll, dataset: { shadingTpFillAll: '' }, onchange: (e) => { st.fillAll = e.target.checked; } }), t('shading.tp.fill_all')),
    el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingTpPng: '' }, onclick: () => savePng(host, id) }, t('shading.tp.png')),
    ...field('mc-shading-tp-color', 'shading.tp.color', col),
    ...field('mc-shading-tp-radius', 'shading.tp.radius', range('mc-shading-tp-radius', 'radius', 1, 64, 1)),
    ...field('mc-shading-tp-strength', 'shading.tp.strength', range('mc-shading-tp-strength', 'strength', 0.05, 1, 0.05)),
    ...field('mc-shading-tp-hardness', 'shading.tp.hardness', range('mc-shading-tp-hardness', 'hardness', 0, 1, 0.05))];
}

// ---------------------------------------------------------------------------------------------------------------------------
// MW.332: painting on the flat picture in the UV workspace (mesh/uv-editor.js calls this through uvPaint)

/** The file material a face of the edited mesh wears → id | null. */
function meshMaterials(host, tool) {
  const M = tool.mesh;
  let around = null, d = host.model.root;
  for (const iid of tool.path) { const inst = d.insts.get(iid); if (!inst) break; if (inst.color) around = inst.color; d = host.model.def(inst.def); }
  return (f) => { const p = M.facePaint(f) || around; return isMaterialPaint(p) && materials.has(p.slice(4)) ? p.slice(4) : null; };
}
/** The material whose picture the UV view shows: a selected face's, else the first face's that wears one. */
function uvMaterial(host, tool) {
  const M = tool.mesh, of = meshMaterials(host, tool);
  for (const f of tool.sel.faces()) { const id = of(f); if (id) return id; }
  for (let f = 0; f < M.nf; f++) if (!M.faceDead(f)) { const id = of(f); if (id) return id; }
  return null;
}
const uvRedraw = () => st.uv.redraw?.();
const uvProvider = {
  active: () => st.uv.on && !!st.uv.tool?.mesh,
  radius: () => st.brush.radius,
  picture() {
    const { host, tool } = st.uv;
    if (!host || !tool?.mesh) return null;
    const id = uvMaterial(host, tool), key = id && paintedKey(id);
    if (!key) return null;
    const im = materials.images.get(key);
    if (!im) {   // decode once (a file just opened), then draw again
      if (st.uv.decoding !== key) { st.uv.decoding = key; materials.prepare(id).then(() => { st.picVer++; uvRedraw(); }).catch(() => {}); }
      return null;
    }
    return { im, version: st.picVer };
  },
  async down(uv, face, alt) {
    const { host, tool } = st.uv, t = host.t, mode = alt ? 'pick' : st.mode;
    const id = uvMaterial(host, tool);
    if (!id) { host.print(t('app.uv.paint.none')); return; }
    if (mode === 'fill' && face < 0 && !st.fillAll) { host.print(t('app.uv.paint.no_island')); return; }
    const press = st.uv.press = { down: true, last: uv, stroke: null };
    const r = await openPicture(host, id);
    if (!r) return;
    const { key, im } = r;
    if (mode === 'pick') {
      st.brush.color = pickColor(im, uv[0], uv[1]);
      host.print(t('shading.tp.picked', { color: st.brush.color }));
      host.renderPanel(); return;
    }
    keepStroke(key, im);
    if (mode === 'fill') {
      host.print(t('shading.tp.filled', { n: fillPicture(im, { mesh: face < 0 ? null : tool.mesh, face }) }));
      uvDone(key); return;
    }
    press.stroke = { key, im, brush: strokeBrush(key, mode) };
    stamp(im, uv[0], uv[1], press.stroke.brush);
    const to = press.last;   // the pointer may have moved while the picture was being made
    press.last = uv;
    uvMove(to);
    if (!press.down) uvDone(key);
  },
  move(uv) {
    const press = st.uv.press;
    if (!press?.down) return;
    if (press.stroke) uvMove(uv); else press.last = uv;
  },
  up() {
    const press = st.uv.press;
    if (!press) return;
    press.down = false;
    if (press.stroke) { uvDone(press.stroke.key); press.stroke = null; }
  },
  undo: () => undoStroke(st.uv.host),
  reset() { this.up(); st.uv.on = false; st.uv.press = null; },
  panel(host, box, tool, redraw) {
    const { t, el } = host;
    st.host = st.host || host;
    st.uv.host = host; st.uv.tool = tool; st.uv.redraw = redraw;
    const id = uvMaterial(host, tool), on = st.uv.on && !!id;
    if (!id) st.uv.on = false;
    box.append(el('h3', { className: 'mc-h' }, t('app.uv.paint.h')));
    if (!id) { box.append(el('p', { className: 'mc-note', dataset: { uvPaintNone: '' } }, t('app.uv.paint.none'))); redraw(); return; }
    const name = materials.get(id).graph.name || id;
    box.append(el('p', { className: 'mc-note', dataset: { uvPaintInfo: '' } }, t(paintedKey(id) ? 'app.uv.paint.showing' : 'app.uv.paint.no_picture', { name })),
      el('div', { className: 'mc-shading-acts' },
        el('button', { type: 'button', className: on ? 'btn-plot btn-sm-cc btn-xs-cc' : 'btn-line btn-sm-cc btn-xs-cc', 'aria-pressed': String(on), dataset: { uvPaintToggle: '' }, onclick: () => { st.uv.on = !st.uv.on; host.renderPanel(); } }, t(on ? 'shading.tp.stop' : 'app.uv.paint.start')),
        undoButton(host)));
    if (on) box.append(el('div', { className: 'mc-uv-paint' }, ...brushControls(host, id)), el('p', { className: 'mc-note' }, t('app.uv.paint.how')));
    redraw();
  },
};
function uvMove(uv) {
  const press = st.uv.press, k = press.stroke, im = k.im;
  for (const q of strokeDabs(press.last, uv, (st.brush.radius / im.w) * 0.35)) if (q[0] !== press.last[0] || q[1] !== press.last[1]) stamp(im, q[0], q[1], k.brush);
  press.last = uv;
  st.picVer++; uvRedraw();
}
/** A stroke on the flat picture ends: the model shows it, the file keeps it. */
function uvDone(key) {
  st.picVer++;
  if (materials.touchImage(key)) st.uv.host.view.invalidate();
  savePicture(key);
  st.uv.host.renderPanel(); uvRedraw();
}
uvPaint.provider = uvProvider;

// ---------------------------------------------------------------------------------------------------------------------------
// MT.5: texture baking

/** A placement's surface in world coordinates: {pos, nrm, uv (null without UVs), tris} — a mesh renders `def.rendered`. */
export function surfaceOf(mdl, path) {
  const ctx = mdl.context(path);
  if (!ctx) return null;
  const def = ctx.def, m = ctx.m, pos = [], nrm = [], uv = [];
  if (def.mesh) {
    const R = def.rendered, T = R.triangulate(), P = R.P, hV = R.hV, CN = R.cornerNormals(), U = R.attrArray('uv');
    for (let i = 0; i < T.n; i++) for (let q = 0; q < 3; q++) {
      const h = T.tri[i * 3 + q], v = hV[h] * 3, w = apply(m, [P[v], P[v + 1], P[v + 2]]), n = norm(applyDir(m, [CN[h * 3], CN[h * 3 + 1], CN[h * 3 + 2]]));
      pos.push(...w); nrm.push(...n);
      if (U) uv.push(U[h * 2], U[h * 2 + 1]);
    }
    return { pos: new Float64Array(pos), nrm: new Float64Array(nrm), uv: U ? new Float64Array(uv) : null, mesh: true };
  }
  const t = defTriangles(def);
  for (let i = 0; i < t.length; i += 9) {
    const a = apply(m, [t[i], t[i + 1], t[i + 2]]), b = apply(m, [t[i + 3], t[i + 4], t[i + 5]]), c = apply(m, [t[i + 6], t[i + 7], t[i + 8]]), n = norm(cross(sub(b, a), sub(c, a)));
    pos.push(...a, ...b, ...c); nrm.push(...n, ...n, ...n);
  }
  return { pos: new Float64Array(pos), nrm: new Float64Array(nrm), uv: null, mesh: false };
}
/** Everything shown, in world coordinates (what darkens AO and casts shadows). */
function sceneTriangles(mdl) {
  const parts = [];
  let n = 0;
  mdl.walkShown((def, m) => { const t = defTriangles(def), w = new Float64Array(t.length); for (let i = 0; i < t.length; i += 3) { const p = apply(m, [t[i], t[i + 1], t[i + 2]]); w[i] = p[0]; w[i + 1] = p[1]; w[i + 2] = p[2]; } parts.push(w); n += w.length; });
  const out = new Float64Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
/** The selection for a bake: the low object (a mesh with UVs) and, when two are selected, the high one (more triangles). */
function bakeTargets(host) {
  const paths = host.sel.filter((x) => x.t === 'i').map((x) => [...host.path, x.id]);
  if (!paths.length || paths.length > 2) return { why: 'select' };
  const S = paths.map((p) => ({ path: p, s: surfaceOf(host.model, p), name: host.model.context(p)?.def.name || '' }));
  if (S.some((x) => !x.s)) return { why: 'select' };
  S.sort((a, b) => a.s.pos.length - b.s.pos.length);
  const low = S[0];
  if (!low.s.mesh) return { why: 'not_mesh' };
  if (!low.s.uv) return { why: 'no_uv' };
  return { low, high: S[1] || null };
}

/** The sun of the model's place and date (Style › sun), when it is up (as render-mc.js mcSun). */
function bakeSun(style) { const p = sunPosition((style && style.sun) || { month: 6, day: 21, hour: 15, lat: 40, lon: -105, tz: -7 }); return p.up ? p.dir : null; }

export async function bakeSelection(host, o = st.bake) {
  const { t } = host;
  const tg = bakeTargets(host);
  if (tg.why) { host.print(t('shading.bake.why.' + tg.why)); return null; }
  const maps = Object.keys(o.maps).filter((k) => o.maps[k] && (k !== 'normal' || tg.high));
  if (o.maps.normal && !tg.high) host.print(t('shading.bake.why.no_high'));
  if (!maps.length) return null;
  const bb = host.model.bbox(), diag = bb ? Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]) : 1;
  const ctrl = new AbortController();
  st.bake.busy = { ctrl, done: 0 };
  host.renderPanel();
  let pool = null;
  try { pool = await (await import('./compute/runtime.js')).pagePool(); } catch (e) { pool = null; }   // no workers: in the page
  const t0 = performance.now();
  try {
    const r = await bakeTextures({
      low: tg.low.s, maps, size: o.size, occluders: maps.some((k) => k === 'ao' || k === 'light') ? sceneTriangles(host.model) : null,
      high: tg.high ? tg.high.s : null,
      opts: { rays: o.rays, dist: o.dist > 0 ? o.dist : diag * 0.25, width: o.width / 100, cage: o.cage / 100, sun: bakeSun(host.view.style), sunPower: 1, seed: 1 },
    }, { pool, signal: ctrl.signal, onProgress: (f) => { st.bake.busy.done = f; const p = document.querySelector('[data-shading-bake-progress]'); if (p) p.value = f; } });
    const keys = {}, base = tg.low.name || t('shading.bake.object');
    for (const k of maps) {
      const im = r[k], data = toBase64(pngBytes(im.w, im.h, pictureRgb(im)));
      const id = model.addImage({ name: t('shading.bake.picture_name', { name: base, map: t('shading.bake.map.' + k) }), mime: 'image/png', data });
      materials.images.set('img:' + id, resample(im));
      keys[k] = 'img:' + id;
    }
    // the open material's Dirt and edge wear nodes read the new AO and curvature
    let wear = 0;
    const m = st.id && materials.get(st.id);
    if (m && (keys.ao || keys.curvature) && m.graph.nodes.some((n) => n.type === 'wear')) {
      const g = JSON.parse(JSON.stringify(m.graph));
      for (const n of g.nodes) if (n.type === 'wear') { if (keys.curvature) n.params.curvature = keys.curvature; if (keys.ao) n.params.occlusion = keys.ao; wear++; }
      materials.setGraph(st.id, g);
      st.editor?.setGraph(materials.get(st.id).graph);
    }
    onEdit();
    host.print(t('shading.bake.done', { maps: maps.map((k) => t('shading.bake.map.' + k)).join(', '), size: String(o.size), s: ((performance.now() - t0) / 1000).toFixed(1) }) + (wear ? ' ' + t('shading.bake.wear') : ''));
    return keys;
  } catch (e) {
    host.print(t(e.code === 'cancelled' ? 'shading.bake.cancelled' : 'shading.bake.failed'));
    return null;
  } finally { st.bake.busy = null; host.renderPanel(); host.view.invalidate(); }
}

function bakePanel(host, box) {
  const { t, el } = host;
  const B = st.bake;
  box.append(el('h3', { className: 'mc-h' }, t('shading.bake.h')));
  const checks = el('div', { className: 'mc-bake-maps' }, MAPS_UI.map((k) => {
    const c = el('input', { type: 'checkbox', id: 'mc-bake-' + k, checked: !!B.maps[k], dataset: { shadingBakeMap: k } });
    c.addEventListener('change', () => { B.maps[k] = c.checked; });
    return el('label', { for: 'mc-bake-' + k, className: 'mc-check' }, c, ' ', t('shading.bake.map.' + k));
  }));
  const size = el('select', { className: 'mc-select', id: 'mc-bake-size', dataset: { shadingBakeSize: '' } }, [256, 512, 1024, 2048].map((n) => el('option', { value: String(n) }, n + ' × ' + n)));
  size.value = String(B.size);
  size.addEventListener('change', () => { B.size = Number(size.value); });
  const num = (id, k, min, max, step) => { const i = el('input', { type: 'number', className: 'mc-input', id, min: String(min), max: String(max), step: String(step), value: String(B[k]), dataset: { shadingBakeOpt: k } }); i.addEventListener('change', () => { const v = Number(i.value); if (v >= min && v <= max) B[k] = v; else i.value = String(B[k]); }); return i; };
  box.append(checks, el('label', { for: 'mc-bake-size' }, t('shading.bake.size')), size,
    el('label', { for: 'mc-bake-rays' }, t('shading.bake.rays')), num('mc-bake-rays', 'rays', 1, 1024, 1),
    el('label', { for: 'mc-bake-dist' }, t('shading.bake.dist')), num('mc-bake-dist', 'dist', 0, 1000, 0.1),
    el('label', { for: 'mc-bake-width' }, t('shading.bake.width')), num('mc-bake-width', 'width', 0.01, 100, 0.1),
    el('label', { for: 'mc-bake-cage' }, t('shading.bake.cage')), num('mc-bake-cage', 'cage', 0.01, 1000, 0.5));
  if (B.busy) box.append(el('progress', { max: '1', value: String(B.busy.done), dataset: { shadingBakeProgress: '' } }), el('div', { className: 'mc-shading-acts' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingBakeCancel: '' }, onclick: () => B.busy?.ctrl.abort() }, t('shading.bake.cancel'))));
  else box.append(el('div', { className: 'mc-shading-acts' }, el('button', { type: 'button', className: 'btn-plot btn-sm-cc btn-xs-cc', dataset: { shadingBake: '' }, onclick: () => bakeSelection(host) }, t('shading.bake.go'))));
  box.append(el('p', { className: 'mc-note' }, t('shading.bake.how')));
}
const MAPS_UI = ['ao', 'curvature', 'normal', 'light'];

// ---------------------------------------------------------------------------------------------------------------------------
// Edit outside: one picture out to another program and back (shading/outside.js)

/** A stored picture decoded for the bakes, with its own size and its average color. */
async function decodeFull(mime, bytes) {
  const bmp = await createImageBitmap(new Blob([bytes], { type: mime }));
  const w = bmp.width, h = bmp.height;
  bmp.close?.();
  const pixels = await decodeImage(mime, toBase64(bytes));
  let r = 0, g = 0, b = 0;
  const n = pixels.w * pixels.h;
  for (let i = 0; i < n; i++) { r += pixels.data[i * 4]; g += pixels.data[i * 4 + 1]; b += pixels.data[i * 4 + 2]; }
  const hx = (x) => Math.round(x / n).toString(16).padStart(2, '0');
  return { pixels, w, h, avg: '#' + hx(r) + hx(g) + hx(b) };
}
/** The stored picture's own bytes as a PNG Blob, at its own size; `lines`: outlines drawn over it (Save a guide). */
async function pngOf(mime, bytes, lines = null) {
  if (mime === 'image/png' && !lines) return new Blob([bytes], { type: mime });
  const bmp = await createImageBitmap(new Blob([bytes], { type: mime }));
  const cv = document.createElement('canvas');
  cv.width = bmp.width; cv.height = bmp.height;
  const g = cv.getContext('2d');
  g.drawImage(bmp, 0, 0);
  bmp.close?.();
  if (lines) {
    const { lines: ls } = guideLines(lines, cv.width, cv.height);
    const w = 2 * Math.max(1, Math.round(Math.max(cv.width, cv.height) / 800));   // even: crisp on whole pixels
    g.lineJoin = 'round';
    for (const [color, width] of [['#000000', w + 2], ['#ff00ff', w]]) {
      g.strokeStyle = color; g.lineWidth = width;
      for (const l of ls) {
        g.beginPath();
        // a point on the picture's very edge is moved in far enough to be seen; points outside stay where they are
        const at = (x, max) => (x > -0.5 && x < max + 0.5 ? Math.min(max - width / 2, Math.max(width / 2, x)) : x);
        l.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](at(p[0], cv.width), at(p[1], cv.height)));
        g.closePath(); g.stroke();
      }
    }
  }
  return new Promise((res, rej) => cv.toBlob((x) => (x ? res(x) : rej(new Error('png'))), 'image/png'));   // i18n-ignore: caught, never shown
}

/** What reads picture `key` shows it now; its older brush strokes no longer apply. */
function pictureChanged(host, key, pixels) {
  materials.images.set(key, pixels);
  st.strokes = st.strokes.filter((s) => s.key !== key);
  materials.touchImage(key);
  host.view.textures?.forgetImage?.(key.slice(4));   // MW.1416: faces painted with the picture itself are drawn anew
  host.view.builtFor = null;
  onEdit();
  host.view.invalidate();
}

export async function startOutside(host, id) {
  const { t } = host;
  if (st.visit || st.visitStarting || st.folder) { host.print(t(st.folder ? 'shading.outside.all.open' : 'shading.outside.one')); return false; }
  const record = model?.images.get(id), key = 'img:' + id;
  if (!record) return false;
  let file = fileName(record.name), handle = null;
  st.visitStarting = true;
  try {
    // the browser's own save window first (it needs the click); without it, or when it is refused, the picture is downloaded
    if (typeof window.showSaveFilePicker === 'function') {
      try { handle = await window.showSaveFilePicker({ suggestedName: file, types: [{ description: t('shading.outside.png'), accept: { 'image/png': ['.png'] } }] }); }
      catch (e) { if (e && e.name === 'AbortError') return false; handle = null; }
    }
    if (!materials.images.get(key)) materials.images.set(key, await decodeImage(record.mime, record.data));
    const png = await pngOf(record.mime, bytesOf(record.data));
    if (handle) {
      try {
        const w = await handle.createWritable();
        await w.write(png); await w.close();
        file = handle.name || file;
      } catch (e) { handle = null; host.print(t('shading.outside.no_write', { file })); }
    }
    const visit = await startVisit({
      record, pixels: materials.images.get(key), decode: decodeFull, encode64: toBase64,
      put: (pixels) => pictureChanged(host, key, pixels),
      others: () => { let n = 0; for (const [k, im] of model.images) if (k !== id) n += im.data.length; return n; },
    });
    if (handle) await visit.watch(handle);
    else host.download(png, file, 'image/png');
    st.visit = { visit, id, key, record, file, name: record.name || file, watching: !!handle, msg: null, timer: 0, wake: null };
    st.visit.wake = () => { if (document.visibilityState !== 'hidden') lookOutside(host); };   // timers slow down in a hidden window
    window.addEventListener('focus', st.visit.wake);
    document.addEventListener('visibilitychange', st.visit.wake);
    st.visit.timer = setTimeout(() => lookOutside(host), WATCH_MS);
    host.print(t(handle ? 'shading.outside.watching' : 'shading.outside.downloaded', { file }));
    host.renderPanel();
    document.querySelector('[data-shading-outside-bar]')?.scrollIntoView({ block: 'nearest' });
    return true;
  } catch (e) {
    host.print(t('shading.outside.failed', { file }));
    return false;
  } finally { st.visitStarting = false; }
}

/** The file was closed under the visit (New, Open): nothing to put back. */
function outsideGone(V) { return !model || model.images.get(V.id) !== V.record; }
function stopOutside() {
  const V = st.visit;
  if (!V) return null;
  clearTimeout(V.timer);
  window.removeEventListener('focus', V.wake);
  document.removeEventListener('visibilitychange', V.wake);
  st.visit = null;
  return V;
}
async function lookOutside(host) {
  const V = st.visit;
  if (!V || V.looking) return;
  clearTimeout(V.timer);
  if (outsideGone(V)) { stopOutside(); V.visit.ended = true; host.print(host.t('shading.outside.closed')); host.renderPanel(); return; }
  if (V.watching) {
    V.looking = true;
    try { told(host, V, await V.visit.poll()); } catch (e) { told(host, V, { state: 'not_picture' }); }
    V.looking = false;
  }
  if (st.visit === V) V.timer = setTimeout(() => lookOutside(host), WATCH_MS);
}
/** What came of a look or a handed-in file, said on the bar. */
function told(host, V, r) {
  if (st.visit !== V || r.state === 'same' || r.state === 'busy' || r.state === 'ended') return;
  let msg;
  if (r.state === 'taken') msg = { key: r.resized ? 'shading.outside.resized' : 'shading.outside.taken', vars: { w: String(r.w), h: String(r.h), w0: String(V.visit.size.w), h0: String(V.visit.size.h) } };
  else msg = { key: 'shading.outside.' + r.state, vars: { file: V.file, mb: String(Math.floor((LIMIT_ONE * 0.75) / 1e6)) }, bad: true };
  if (r.state !== 'taken' && V.msg && V.msg.key === msg.key) return;
  V.msg = msg;
  host.print(host.t(msg.key, msg.vars));
  host.renderPanel();
}
/** Reload now: the watched file is read again, whatever its time says. */
async function reloadOutside(host) {
  const V = st.visit;
  if (!V || !V.watching || V.looking || outsideGone(V)) return;
  V.looking = true;
  try { V.msg = null; told(host, V, await V.visit.reload()); } catch (e) { told(host, V, { state: 'not_picture' }); }
  V.looking = false;
}
export async function handOutside(host, file) {
  const V = st.visit;
  if (!V || !file) return;
  let bytes = null;
  if (file.size <= LIMIT_ONE) { try { bytes = new Uint8Array(await file.arrayBuffer()); } catch (e) { bytes = new Uint8Array(0); } }
  if (st.visit !== V || outsideGone(V)) return;
  told(host, V, bytes ? await V.visit.take(bytes) : { state: sniff(new Uint8Array(await file.slice(0, 16).arrayBuffer())) ? 'too_big' : 'not_picture' });
}
export function finishOutside(host, leaving = false) {
  const V = stopOutside();
  if (!V) return false;
  const { t } = host;
  if (outsideGone(V)) { V.visit.ended = true; return false; }
  const step = V.visit.finish();
  if (!step) host.print(t('shading.outside.unchanged', { name: V.name }));
  else {
    const swap = () => { step.swap(); host.renderPanel(); };
    const kept = host.model.sideStep(t('shading.outside.undo_label', { name: V.name }), swap, swap);
    host.print(t(!kept ? 'shading.outside.no_undo' : leaving ? 'shading.outside.left' : 'shading.outside.finished', { name: V.name }));
    host.changed?.();
  }
  if (!leaving) host.renderPanel();
  return !!step;
}
export function cancelOutside(host) {
  const V = stopOutside();
  if (!V) return;
  if (!outsideGone(V)) V.visit.cancel();
  host.print(host.t('shading.outside.cancelled', { name: V.name }));
  host.renderPanel();
}

/** The bar at the top of the panel while a picture is out. */
function outsideBar(host) {
  const { t, el } = host, V = st.visit;
  const pick = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, dataset: { shadingOutsideFile: '' } });
  pick.addEventListener('change', () => { const f = pick.files && pick.files[0]; pick.value = ''; if (f) handOutside(host, f); });
  const drop = el('div', { className: 'mc-outside-drop', dataset: { shadingOutsideDrop: '' } },
    el('span', {}, t(V.watching ? 'shading.outside.drop_too' : 'shading.outside.drop')),
    el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingOutsideChoose: '' }, onclick: () => pick.click() }, t('shading.outside.choose')), pick);
  const bar = el('div', { className: 'mc-outside', role: 'region', 'aria-label': t('shading.outside.bar', { name: V.name }), dataset: { shadingOutsideBar: V.watching ? 'watch' : 'download' } },
    el('h3', { className: 'mc-h' }, t('shading.outside.bar', { name: V.name })),
    el('p', { className: 'mc-note', dataset: { shadingOutsideWay: '' } }, t(V.watching ? 'shading.outside.watching' : 'shading.outside.downloaded', { file: V.file })),
    el('p', { className: 'mc-outside-msg' + (V.msg?.bad ? ' is-bad' : ''), role: 'status', dataset: { shadingOutsideMsg: V.msg ? V.msg.key.split('.').pop() : 'none' } }, V.msg ? t(V.msg.key, V.msg.vars) : t('shading.outside.waiting')),
    drop,
    el('div', { className: 'mc-shading-acts' },
      V.watching ? el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingOutsideReload: '' }, onclick: () => reloadOutside(host) }, t('shading.outside.reload')) : null,
      el('button', { type: 'button', className: 'btn-plot btn-sm-cc btn-xs-cc', dataset: { shadingOutsideFinish: '' }, onclick: () => finishOutside(host) }, t('shading.outside.finish')),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingOutsideCancel: '' }, onclick: () => cancelOutside(host) }, t('app.btn.cancel'))),
    el('p', { className: 'mc-note' }, t('shading.outside.how')));
  bar.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; } });
  bar.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (!f) return; e.preventDefault(); e.stopPropagation(); handOutside(host, f); });
  return bar;
}

// MW.1416: every picture of the selected objects, out through a folder and back in one visit (shading/outside.js FolderVisit)
const selectionPictures = (host) => picturesOf(model, host.sel, {
  path: host.path, graphOf: (id) => (materials.has(id) ? materials.get(id).graph : null),
  libraryTexture: (id) => !!(libMat(id)?.tex || libMat(id)?.node),
});

/** A file of a picked folder as the handle a visit watches. The desktop's folder has no handles: its time comes from stat, and
 *  where there is none the contents are compared. */
async function folderFile(files, dir, name) {
  if (dir.handle) return dir.handle.getFileHandle(name);
  const sep = dir.path.includes('\\') && !dir.path.includes('/') ? '\\' : '/';
  return { name, getFile: async () => {
    const u = new Uint8Array(await dir.read(name));
    const s = files.desktop?.stat ? await files.desktop.stat(dir.path.replace(/[\\/]$/, '') + sep + name).catch(() => null) : null;
    let mark = s?.mtime ?? null;
    if (mark === null) { mark = 0; for (let i = 0; i < u.length; i++) mark = (Math.imul(mark, 31) + u[i]) >>> 0; }
    return { lastModified: mark, size: u.length, arrayBuffer: async () => u.slice().buffer };
  } };
}

export async function startOutsideAll(host) {
  const { t } = host;
  if (st.visit || st.visitStarting || st.folder) { host.print(t(st.folder ? 'shading.outside.all.open' : 'shading.outside.one')); return false; }
  const found = selectionPictures(host);
  if (!found.pictures.length) return false;
  st.visitStarting = true;
  try {
    const files = getHost({ app: 'modelcraft' });
    let dir = null, taken = [];
    // the folder window needs the click, so it is asked first
    try { dir = await files.pickFolder({ write: true, id: 'modelcraft-pictures', title: t('shading.outside.all.folder_title') }); } catch (e) { dir = null; }
    if (dir) { try { taken = await dir.list({ depth: 0 }); } catch (e) { taken = []; } }
    const items = [];
    for (const { id } of found.pictures) {
      const record = model?.images.get(id), key = 'img:' + id;
      if (!record) continue;
      try { if (!materials.images.get(key)) materials.images.set(key, await decodeImage(record.mime, record.data)); } catch (e) { /* startFolderVisit names it */ }
      items.push({ id, record, pixels: materials.images.get(key) });
    }
    const visit = await startFolderVisit({
      items, taken, decode: decodeFull, encode64: toBase64,
      put: (id, pixels) => pictureChanged(host, 'img:' + id, pixels),
      others: (id) => { let n = 0; for (const [k, im] of model.images) if (k !== id) n += im.data.length; return n; },
    });
    for (const name of visit.failed) host.print(t('shading.outside.failed', { file: name }));
    if (!visit.items.length) return false;
    if (dir) {
      for (const item of visit.items) {
        try {
          await dir.write(item.file, await pngOf(item.record.mime, item.visit.bytes()));
          await visit.watch(item, await folderFile(files, dir, item.file));
        } catch (e) { item.handle = null; host.print(t('shading.outside.all.no_write', { file: item.file })); }
      }
    }
    st.folder = { visit, dir: dir ? dir.name : null, keys: new Set(visit.items.map((i) => 'img:' + i.id)), others: new Map(found.pictures.map((p) => [p.id, p.others])), library: found.library, timer: 0, wake: null };
    st.folder.wake = () => { if (document.visibilityState !== 'hidden') lookFolder(host); };
    window.addEventListener('focus', st.folder.wake);
    document.addEventListener('visibilitychange', st.folder.wake);
    st.folder.timer = setTimeout(() => lookFolder(host), WATCH_MS);
    host.print(t(dir ? 'shading.outside.all.written' : 'shading.outside.all.no_folder', { n: String(visit.items.length), folder: dir?.name || '' }));
    host.renderPanel();
    document.querySelector('[data-shading-folder-bar]')?.scrollIntoView({ block: 'nearest' });
    return true;
  } catch (e) {
    host.print(t('shading.outside.all.failed'));
    return false;
  } finally { st.visitStarting = false; }
}

/** The file was closed under the visit (New, Open). */
const folderGone = (F) => !model || F.visit.items.some((i) => model.images.get(i.id) !== i.record);
function stopFolder() {
  const F = st.folder;
  if (!F) return null;
  clearTimeout(F.timer);
  window.removeEventListener('focus', F.wake);
  document.removeEventListener('visibilitychange', F.wake);
  st.folder = null;
  return F;
}
const LIMIT_MB = () => String(Math.floor((LIMIT_ONE * 0.75) / 1e6));
function toldFolder(host, F, changes) {
  if (st.folder !== F || !changes.length) return;
  for (const { item, r } of changes) host.print(host.t(r.state === 'taken' ? 'shading.outside.all.back' : 'shading.outside.' + r.state, { file: item.file, mb: LIMIT_MB() }));
  host.renderPanel();
}
async function lookFolder(host, reload = false) {
  const F = st.folder;
  if (!F || F.looking) return;
  clearTimeout(F.timer);
  if (folderGone(F)) { stopFolder(); F.visit.ended = true; host.print(host.t('shading.outside.closed')); host.renderPanel(); return; }
  F.looking = true;
  try { toldFolder(host, F, await (reload ? F.visit.reload() : F.visit.poll())); } catch (e) { /* the next look */ }
  F.looking = false;
  if (st.folder === F) F.timer = setTimeout(() => lookFolder(host), WATCH_MS);
}
/** Edited files dropped on the list or chosen: each goes to the picture of its name. */
export async function handOutsideAll(host, list) {
  const F = st.folder;
  if (!F) return;
  for (const file of [...list]) {
    const item = F.visit.match(file.name);
    if (!item) { host.print(host.t('shading.outside.all.no_match', { file: file.name })); continue; }
    if (file.size > LIMIT_ONE) { item.state = 'too_big'; host.print(host.t('shading.outside.too_big', { mb: LIMIT_MB() })); host.renderPanel(); continue; }
    let bytes;
    try { bytes = new Uint8Array(await file.arrayBuffer()); } catch (e) { bytes = new Uint8Array(0); }
    if (st.folder !== F || folderGone(F)) return;
    const got = await F.visit.take(file.name, bytes);
    if (got) toldFolder(host, F, [got]);
  }
}
export function finishOutsideAll(host, leaving = false) {
  const F = stopFolder();
  if (!F) return false;
  const { t } = host;
  if (folderGone(F)) { F.visit.ended = true; return false; }
  const step = F.visit.finish();
  if (!step) host.print(t('shading.outside.all.unchanged'));
  else {
    const swap = () => { step.swap(); host.renderPanel(); }, n = String(step.count);
    const kept = host.model.sideStep(t('shading.outside.all.undo_label', { n }), swap, swap);
    host.print(t(!kept ? 'shading.outside.all.no_undo' : leaving ? 'shading.outside.all.left' : 'shading.outside.all.finished', { n }));
    host.changed?.();
  }
  if (!leaving) host.renderPanel();
  return !!step;
}
export function cancelOutsideAll(host) {
  const F = stopFolder();
  if (!F) return;
  if (!folderGone(F)) F.visit.cancel();
  host.print(host.t('shading.outside.all.cancelled'));
  host.renderPanel();
}
async function downloadPicture(host, item) {
  try { host.download(await pngOf(item.record.mime, bytesOf(item.record.data)), item.file, 'image/png'); }
  catch (e) { host.print(host.t('shading.outside.failed', { file: item.file })); }
}

/** The list at the top of the panel while the selection's pictures are out. */
function folderBar(host) {
  const { t, el } = host, F = st.folder;
  const btn = (key, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc btn-xs-cc', dataset: data, onclick }, t(key));
  const rows = F.visit.items.map((item) => {
    const size = item.now || item.size, n = F.others.get(item.id) || 0, changed = item.visit.changed;
    const bad = item.state === 'vanished' || item.state === 'not_picture' || item.state === 'too_big';
    return el('li', { className: 'mc-outside-pic' + (changed ? ' is-changed' : ''), dataset: { shadingFolderRow: item.id, changed: changed ? '1' : '0', state: item.state || 'none' } },
      el('div', { className: 'mc-outside-row' }, el('span', { dataset: { shadingFolderName: '' } }, item.file),
        item.handle ? null : btn('shading.outside.all.download', { shadingFolderDownload: item.id }, () => downloadPicture(host, item))),
      el('p', { className: 'mc-note' }, t('shading.outside.all.size', { w: String(size.w), h: String(size.h) }),
        changed ? el('strong', { dataset: { shadingFolderChanged: '' } }, ' • ' + t('shading.outside.all.changed')) : null,
        n ? el('span', { dataset: { shadingFolderOthers: String(n) } }, ' • ' + t('shading.outside.all.others', { n })) : null),
      bad ? el('p', { className: 'mc-outside-msg is-bad', role: 'status' }, t('shading.outside.' + item.state, { file: item.file, mb: LIMIT_MB() })) : null);
  });
  const watching = F.visit.items.some((i) => i.handle);
  const pick = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', multiple: true, hidden: true, dataset: { shadingFolderFiles: '' } });
  pick.addEventListener('change', () => { const f = [...(pick.files || [])]; pick.value = ''; handOutsideAll(host, f); });
  const bar = el('div', { className: 'mc-outside', role: 'region', 'aria-label': t('shading.outside.all.bar'), dataset: { shadingFolderBar: watching ? 'watch' : 'download' } },
    el('h3', { className: 'mc-h' }, t('shading.outside.all.bar')),
    el('p', { className: 'mc-note' }, watching ? t('shading.outside.all.watching', { folder: F.dir }) : t('shading.outside.all.downloads')),
    el('ul', { className: 'mc-outside-list' }, rows),
    F.library ? el('p', { className: 'mc-note', dataset: { shadingFolderLibrary: String(F.library) } }, t('shading.outside.all.library', { n: F.library })) : null,
    el('div', { className: 'mc-outside-drop', dataset: { shadingFolderDrop: '' } },
      el('span', {}, t(watching ? 'shading.outside.all.drop_too' : 'shading.outside.all.drop')),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', onclick: () => pick.click() }, t('shading.outside.all.choose')), pick),
    el('div', { className: 'mc-shading-acts' },
      watching ? btn('shading.outside.reload', { shadingFolderReload: '' }, () => lookFolder(host, true)) : null,
      btn('shading.outside.finish', { shadingFolderFinish: '' }, () => finishOutsideAll(host), 'btn-plot'),
      btn('app.btn.cancel', { shadingFolderCancel: '' }, () => cancelOutsideAll(host))),
    el('p', { className: 'mc-note' }, t('shading.outside.all.how')));
  bar.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; } });
  bar.addEventListener('drop', (e) => { const f = e.dataTransfer?.files; if (!f?.length) return; e.preventDefault(); e.stopPropagation(); handOutsideAll(host, [...f]); });
  return bar;
}

/** With objects (or faces) selected that show pictures of the file: edit all of them outside. */
function selectionPanel(host, box) {
  const { t, el } = host;
  if (st.folder || !model || !host.sel.some((s) => s.t === 'i' || s.t === 'f')) return;
  const found = selectionPictures(host);
  if (!found.pictures.length) return;
  box.append(el('h3', { className: 'mc-h' }, t('shading.outside.all.h', { n: found.pictures.length })),
    el('div', { className: 'mc-shading-acts' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', disabled: !!st.visit, title: st.visit ? t('shading.outside.one') : '', dataset: { shadingOutsideAll: '' }, onclick: () => startOutsideAll(host) }, t('shading.outside.all.edit'))));
}

/** The open material's pictures, each with Edit outside. */
function picturesPanel(host, box, m) {
  const { t, el } = host;
  const ids = imageKeys(m.graph).filter((k) => k.startsWith('img:')).map((k) => k.slice(4)).filter((id) => model?.images.has(id));
  if (!ids.length) return;
  box.append(el('h3', { className: 'mc-h' }, t('shading.outside.h')));
  for (const id of ids) {
    const name = model.images.get(id).name || id;
    box.append(el('div', { className: 'mc-outside-row', dataset: { shadingOutsideRow: id } }, el('span', {}, name),
      el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', disabled: !!(st.visit || st.folder), title: st.folder ? t('shading.outside.all.open') : '', 'aria-label': t('shading.outside.edit_of', { name }), dataset: { shadingOutside: id }, onclick: () => startOutside(host, id) }, t('shading.outside.edit'))));
  }
}

/** The Picture node behind a material's base color (through whatever nodes lie between) → picture id | null. */
function basePicture(graph) {
  const out = outputNode(graph), seen = new Set();
  const todo = graph.links.filter((l) => l.to[0] === out.id && l.to[1] === 'base_color').map((l) => l.from[0]);
  while (todo.length) {
    const nid = todo.shift();
    if (seen.has(nid)) continue;
    seen.add(nid);
    const n = graph.nodes.find((x) => x.id === nid);
    if (n && n.type === 'image' && String(n.params.image).startsWith('img:') && model?.images.has(n.params.image.slice(4))) return n.params.image.slice(4);
    for (const l of graph.links) if (l.to[0] === nid) todo.push(l.from[0]);
  }
  return null;
}
/** The selected faces (or a selected mesh) wearing one of the file's materials: {material, picture, loops (tile units)} | null. */
export function pickedFace(host) {
  const ctx = host.model.context(host.path);
  if (!ctx) return null;
  const def = ctx.def;
  let around = null, d = host.model.root;
  for (const iid of host.path) { const inst = d.insts.get(iid); if (!inst) break; if (inst.color) around = inst.color; d = host.model.def(inst.def); }
  let material = null;
  const loops = [];
  const wears = (paint) => {
    if (!isMaterialPaint(paint) || !materials.has(paint.slice(4))) return false;
    material = material || paint.slice(4);
    return paint.slice(4) === material;
  };
  for (const s of host.sel) {
    if (loops.length > 4000) break;
    if (s.t === 'f' && !def.mesh) {
      const f = def.faces.get(s.id);
      if (!f || !wears(f.color || around)) continue;
      const tri = faceTris(def, f)[0];
      if (!tri) continue;
      const [a, b, c] = tri.map((v) => def.verts.get(v)), n = norm(cross(sub(b, a), sub(c, a))), size = paintTile(libMat(material));
      for (const loop of f.loops) loops.push(loop.map((v) => { const uv = planarUV(def.verts.get(v), n); return [uv[0] / size[0], uv[1] / size[1]]; }));
    } else if (s.t === 'i') {
      const inst = def.insts.get(s.id), md = inst && host.model.def(inst.def);
      if (!md?.mesh) continue;
      const M = md.shown || md.mesh, U = M.attrArray('uv');
      if (!U) continue;
      for (let f = 0; f < M.nf && loops.length <= 4000; f++) if (!(M.fFl[f] & 1) && wears(M.facePaint(f) || inst.color || around)) { const sk = uvStretch(M.facePaint(f) || inst.color || around) || [1, 1]; loops.push(M.faceCorners(f).map((h) => [U[h * 2] / sk[0], U[h * 2 + 1] / sk[1]])); }
    }
  }
  if (!material || !loops.length) return null;
  return { material, picture: basePicture(materials.get(material).graph), loops };
}
export async function saveGuide(host) {
  const { t } = host, p = pickedFace(host);
  const rec = p?.picture && model.images.get(p.picture);
  if (!rec) return false;
  const file = fileName(rec.name, '-guide');   // i18n-ignore: a file name
  try {
    host.download(await pngOf(rec.mime, bytesOf(rec.data), p.loops), file, 'image/png');
    const g = guideLines(p.loops, 1, 1);
    host.print(t(g.copies > 1 ? 'shading.outside.guide_folded' : 'shading.outside.guide_saved', { file, n: String(g.copies) }));
    return true;
  } catch (e) { host.print(t('shading.outside.failed', { file })); return false; }
}
/** With a painted face selected: Edit outside on its material's base picture, and the guide. */
function facePanel(host, box) {
  const { t, el } = host, p = pickedFace(host);
  if (!p) return;
  const name = materials.get(p.material).graph.name || p.material;
  box.append(el('h3', { className: 'mc-h' }, t('shading.outside.face', { name })));
  if (!p.picture) { box.append(el('p', { className: 'mc-note', dataset: { shadingFaceNone: '' } }, t('shading.outside.face_none'))); return; }
  box.append(el('div', { className: 'mc-shading-acts', dataset: { shadingFace: p.picture } },
    el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', disabled: !!(st.visit || st.folder), title: st.folder ? t('shading.outside.all.open') : '', dataset: { shadingFaceEdit: '' }, onclick: () => startOutside(host, p.picture) }, t('shading.outside.edit')),
    el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { shadingFaceGuide: '' }, onclick: () => saveGuide(host) }, t('shading.outside.guide'))));
}
