/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: SVG fragments and file keys; every word comes from the caller. */
/**
 * sheet-views.js: what a view on a sheet shows, without changing the model. DOM-free, no three.js.
 *   resolveSource(model, src)          → { cam, vis, style, name } | null   (a scene of the model, or a standard view)
 *   sceneModel(model, vis)             a read-only face of the model that walks what the scene shows
 *   scenePlanes(model, vis)            the section box or plane that cuts in the scene
 *   extent(model, src)                 the picture's size on the view plane, meters: { w, h, cx, cy } | null
 *   frameCamera(cam, ext, worldH)      a parallel camera whose view height is worldH meters, centered on the picture
 *   vectorView(model, src, opts)       → { body, viewBox, w, h, ratio } : the hidden-line drawing of the view
 */
import { Camera } from './camera.js';
import { worldFaces } from './io/ply.js';
import { cutPolys } from './io/view-cut.js';
import { viewSvg, writeSvg } from './io/view-svg.js';
import { boxFaces } from './section-box.js';

export const PAD = 10;   // the margin view-svg.js puts round a drawing, mm
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The scene a view names: by its lasting id, else by name. */
export function findScene(model, src) {
  return (src.pid && model.scenes.find((s) => s.pid === src.pid)) || model.scenes.find((s) => s.name === src.name) || null;
}
export function resolveSource(model, src) {
  if (src.std) {
    const c = new Camera();
    c.persp = false;
    c.standard(src.std, model.bbox() || { min: [-5, -5, 0], max: [5, 5, 3] });
    return { cam: { ...c.toJSON(), persp: false }, vis: null, style: null, name: '' };
  }
  const s = findScene(model, src);
  return s ? { cam: s.cam, vis: s.vis || null, style: s.style, name: s.name } : null;
}

/** walkShown() as the scene would have it: its hidden placements and tags, else what shows now. */
export function sceneModel(model, vis) {
  if (!vis) return { walkShown: (cb) => model.walkShown(cb) };
  const hidden = new Set(vis.insts.map((p) => p.join('.'))), off = new Set(vis.tags.map((t) => t.toLowerCase()));
  const walk = (cb, def, m, path, depth, color) => {
    if (depth > 32 || cb(def, m, path, color) === false) return;
    for (const [iid, inst] of def.insts) {
      const p = [...path, iid];
      if (hidden.has(p.join('.')) || (inst.tag && off.has(inst.tag.toLowerCase()))) continue;
      const d = model.def(inst.def);
      if (d) walk(cb, d, mul4(m, inst.m), p, depth + 1, inst.color || color);
    }
  };
  return { walkShown: (cb) => walk(cb, model.root, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], [], 0, null) };
}
function mul4(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}

/** The planes that cut in the scene (the box wins over the plane, as in the view); a view with no scene settings: as now. */
export function scenePlanes(model, vis) {
  const cuts = vis ? vis.cuts !== false : model.sectionView.cuts;
  if (!cuts) return [];
  const box = vis ? vis.box : model.sectionBox;
  if (box && box.on) return boxFaces(box).map((p) => ({ n: p.n, d: p.d }));
  const id = vis ? vis.section : model.activeSection;
  const s = id !== null && id !== undefined ? model.sections.get(id) : null;
  return s ? [{ n: s.n, d: dot(s.n, s.p) }] : [];
}

/** The parallel picture's bounds on the view plane, about the camera's target, in meters. */
export function extent(model, src) {
  const r = resolveSource(model, src);
  if (!r) return null;
  const c = new Camera();
  c.set(r.cam);
  const ax = c.axes(), view = sceneModel(model, r.vis), polys = [];
  worldFaces({ walk: (cb) => view.walkShown(cb) }, (corners) => { if (corners.length >= 3) polys.push({ obj: 0, pts: corners.map((k) => k.pos), col: null }); });
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of cutPolys(polys, scenePlanes(model, r.vis))) for (const v of p.pts) {
    const w = [v[0] - c.target[0], v[1] - c.target[1], v[2] - c.target[2]], x = dot(w, ax.x), y = dot(w, ax.y);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return Number.isFinite(x0) ? { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 } : null;
}

export function frameCamera(camJson, ext, worldH) {
  const c = new Camera();
  c.set(camJson);
  const ax = c.axes(), d = worldH / (2 * Math.tan((c.fov * Math.PI) / 360));
  const target = c.target.map((v, i) => v + ax.x[i] * ext.cx + ax.y[i] * ext.cy);
  return { eye: target.map((v, i) => v + ax.z[i] * d), target, fov: c.fov, persp: false, ...(c.up ? { up: c.up } : {}) };
}

/**
 * The hidden-line drawing. Parallel: at 1:scale, its own size. Perspective: fitted into box {w, h} mm (pen widths stay true).
 * → null when the scene is gone; { empty: true } when it shows nothing. ratio = 1:N, or null for a perspective.
 */
export async function vectorView(model, src, { style = 'hidden', scale = 100, box = null, labels = {}, hatch = null, materialName = null, cancel = null } = {}) {
  const r = resolveSource(model, src);
  if (!r) return null;
  const persp = r.cam.persp !== false, view = sceneModel(model, r.vis);
  const opts = { scale, page: 'auto', pens: model.drawingPens, planes: scenePlanes(model, r.vis), hidden: style === 'dashed' ? 'dashed' : 'none', shade: false, white: true, labels, hatch, cancel, layers: model, materialName };
  const out = await viewSvg(view, r.cam, opts);
  if (!out.svg) return { empty: true, ratio: persp ? null : scale };
  const dw = out.drawing;
  const inner = Math.max(dw.width - 2 * PAD, 0.1), tall = Math.max(dw.height - 2 * PAD, 0.1);
  let w = inner + 1, h = tall + 1, k = 1;
  if (persp) {
    w = box?.w || 160; h = box?.h || 100;
    k = Math.min(w / inner, h / tall);
    dw.pens = Object.fromEntries(Object.entries(dw.pens).map(([name, p]) => [name, p.w ? { ...p, w: p.w / k } : p]));
  }
  // half a millimeter round the parallel picture so outlines on its edge are not clipped (the box keeps the true scale)
  const viewBox = persp ? [PAD, PAD, inner, tall] : [PAD - 0.5, PAD - 0.5, w, h];
  // the line kind of each group stays on it (data-layer), for the layers of a sheet's drawing exchange file
  const body = writeSvg(dw).replace(/<g id="(shadows-ground|faces|fill|edges|outline|cut|hidden)" /g, '<g data-layer="$1" ').replace(/^[\s\S]*?<title>[\s\S]*?<\/title>/, '').replace(/<\/svg>\s*$/, '').replace(/ (id|inkscape:groupmode|inkscape:label)="[^"]*"/g, '');
  return { body, viewBox, w, h, ratio: persp ? null : scale };
}
