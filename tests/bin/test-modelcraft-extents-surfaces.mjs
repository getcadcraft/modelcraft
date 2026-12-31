#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * Zoom extents and what is only in the Surfaces panel (seen in the 0.17 app: a box solid made there and not yet added to the model was
 * nothing to fit, so the button stayed grey and Shift+Z threw the view back out to the empty-model view). The panel's adapter, its
 * drawing, the camera, the toolbar, the Views menu and the opening of a file are the app's own; the page is a stand-in.
 *   node bin/test-modelcraft-extents-surfaces.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import nodeModule from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PUB = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html');
const APP = path.join(PUB, 'assets/apps/modelcraft/dev');
const app = (p) => import(pathToFileURL(path.join(APP, p)).href);
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail) => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === undefined ? '' : ' - ' + JSON.stringify(detail).slice(0, 300))); } };

// three by its name, as the page's import map gives it; the shared panel needs a page: a stand-in
const THREE_URL = pathToFileURL(path.join(PUB, 'assets/vendor/three/current/three.module.js')).href;
const PANEL_URL = 'data:text/javascript,' + encodeURIComponent('export function mountSurfacesPanel() { return { refresh() {}, poleMoved() {} }; }');
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (spec, ctx, next) => {
  const url = spec === 'three' ? THREE_URL : spec === './nurbs-ui/panel.js' && ctx.parentURL?.endsWith('/surfaces-mc.js') ? PANEL_URL : null;
  return url ? { url, shortCircuit: true } : next(spec, ctx);
} });
else nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(spec, ctx, next) {
  const url = spec === 'three' ? ${JSON.stringify(THREE_URL)} : spec === './nurbs-ui/panel.js' && ctx.parentURL?.endsWith('/surfaces-mc.js') ? ${JSON.stringify(PANEL_URL)} : null;
  return url ? { url, shortCircuit: true } : next(spec, ctx);
}`));

/** Any part of the page: every property is another one, every call gives one; `own` holds the parts that matter. */
const page = (own = {}) => new Proxy(function () {}, {
  get: (_, k) => { if (k in own) return own[k]; if (k === 'then') return undefined; if (k === Symbol.toPrimitive) return () => ''; if (k === Symbol.iterator) return [][Symbol.iterator].bind([]); return (own[k] = page()); },
  set: (_, k, v) => { own[k] = v; return true; },
  apply: () => page(),
});
globalThis.document = { getElementById: () => null, addEventListener() {}, createElement: () => page() };
globalThis.window = globalThis;
globalThis.addEventListener ??= () => {};
globalThis.modelcraft = { clip: () => null };
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {} }, configurable: true, writable: true });
const t = (k) => k;

const N = await app('nurbs/index.js');
const { Model } = await app('model.js');
const { Camera } = await app('camera.js');
const { DocData } = await app('doc-data.js');
const { createViewports } = await app('viewports-mc.js');
const { mountSurfacesMc } = await app('surfaces-mc.js');
const THREE = await import('three');
const S = await app('shown-box.js').catch((e) => { ok(false, 'shown-box.js: ' + e.message.split('\n')[0]); return null; });
const shownBox = S ? S.shownBox : (model) => model.bbox();   // as it was: the model alone

const near = (a, b, tol = 1e-6) => !!a && !!b && ['min', 'max'].every((k) => a[k].every((v, i) => Math.abs(v - b[k][i]) <= tol));
const mm = (min, max) => ({ min: min.map((v) => v / 1000), max: max.map((v) => v / 1000) });
const boxSolid = (corner, size) => N.solid.box(N.doc.newDoc(), { corner, size, name: 'Box' }).doc;

/** A new file with the Surfaces panel open, as modelcraft.js wires it. */
function open() {
  const model = new Model(), cam = new Camera(); cam.setSize(800, 600);
  const docData = new DocData(() => { model.dirty = true; });
  const at = { model, cam, docData, redrawn: 0, ST: {} };
  at.ST.surfaces = mountSurfacesMc({ box: { getClientRects: () => [] }, model, view: { scene: new THREE.Scene(), invalidate() {} }, cam, tools: { name: 'select', set() {} }, docData, t, print() {},
    save() {}, open: null, base: () => 'part', afterDraw: { add() {} }, over: { addEventListener() {}, getClientRects: () => [] }, redrawn: () => { at.redrawn++; } });
  at.session = at.ST.surfaces.session;
  at.shown = () => shownBox(model, at.ST.surfaces);
  return at;
}
/** How much of the view's height or width the box takes: 0 to 1 when all of it is in view, else Infinity. */
function fills(cam, b) {
  let most = 0;
  for (let i = 0; i < 8; i++) {
    const s = cam.project([0, 1, 2].map((k) => (i >> k & 1 ? b.max[k] : b.min[k])));
    if (!s) return Infinity;
    most = Math.max(most, Math.abs(s[0] - cam.w / 2) / (cam.w / 2), Math.abs(s[1] - cam.h / 2) / (cam.h / 2));
  }
  return most <= 1 ? most : Infinity;
}
const seen = (cam, b) => { const f = fills(cam, b); return f > 0.25 && f <= 1; };   // the empty-model view shows the same box at about 0.01

// ---- a new file, a box solid made in the panel ----
const a = open(), BOX = mm([0, 0, 0], [100, 60, 40]);
ok(a.shown() === null, 'a new file: nothing to fit');
const was = a.redrawn;
a.session.importDoc(boxSolid([0, 0, 0], [100, 60, 40]), 'box');
ok(!a.model.bbox(), 'the solid is only in the panel, not in the model');
ok(near(a.shown(), BOX), 'a box solid of 100 x 60 x 40 mm in the panel is what shows, in meters', a.shown());
ok(a.redrawn > was, 'the toolbar hears that something shows');
a.cam.fit(a.shown());
ok(seen(a.cam, BOX), 'Zoom extents fills the view with it', fills(a.cam, BOX));
a.cam.zoomAt(0.1); a.cam.fit(a.shown());
ok(seen(a.cam, BOX), 'and again after zooming in', fills(a.cam, BOX));

// ---- the toolbar button ----
{
  const { mountTree } = await app('tree-ui.js');
  const extents = { dataset: { act: 'extents' } }, all = { dataset: { act: 'select-all' } }, b = open();
  const { renderToolbar } = mountTree({ ST: b.ST, ui: page(), model: b.model, selListeners: [], host: { sel: [], path: [] }, view: page(), tools: page(), print() {}, setTool() {}, afterHistory() {}, ctxDef: () => b.model.root,
    renderScenes() {}, scheduleInfo() {}, root: { querySelectorAll: (q) => (q === '[data-act]' ? [extents, all] : []), querySelector: () => null }, t });
  const grey = () => { renderToolbar(); return [extents.disabled, all.disabled]; };
  ok(String(grey()) === 'true,true', 'an empty file: Extents and Select all are grey');
  b.session.importDoc(boxSolid([0, 0, 0], [100, 60, 40]), 'box');
  ok(String(grey()) === 'false,true', 'a solid in the panel: Extents can be clicked, Select all (which takes the model) stays grey', grey());
  for (const it of b.session.doc.items) b.session.setHidden(it.id, true);
  ok(String(grey()) === 'true,true', 'everything in the panel hidden: Extents is grey again', grey());
  b.ST.surfaces = null;
  b.model.root.verts.set(1, [0, 0, 0]); b.model.root.edges.set(1, { a: 1, b: 1 });
  ok(String(grey()) === 'false,false', 'the panel never opened: the model alone decides', grey());
}

// ---- with a model, hidden items, trims, curves, Undo ----
a.model.root.verts.set(1, [2, 0, 0]); a.model.root.verts.set(2, [3, 1, 0.5]);
ok(near(a.shown(), { min: [0, 0, 0], max: [3, 1, 0.5] }), 'a model beside it: both are fitted', a.shown());
const alone = JSON.stringify(a.model.bbox());
a.shown();
ok(JSON.stringify(a.model.bbox()) === alone, 'the model’s own box is not changed by asking');
a.model.root.verts.clear();
a.session.undo();
ok(a.shown() === null, 'the panel’s Undo takes the solid away: nothing to fit', a.shown());
a.session.redo();
ok(near(a.shown(), BOX), 'and Redo brings it back');

const flat = (x0, y0, x1, y1) => N.construct.planarPatch([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]);
{
  const b = open();
  b.session.importDoc(N.doc.add(N.doc.add(N.doc.newDoc(), 'surface', flat(0, 0, 50, 50), { name: 'Near' }).doc, 'surface', flat(900, 900, 1000, 1000), { name: 'Far' }).doc, 'two');
  ok(near(b.shown(), mm([0, 0, 0], [1000, 1000, 0])), 'two surfaces: the box is round both', b.shown());
  b.session.setHidden(b.session.doc.items[1].id, true);
  ok(near(b.shown(), mm([0, 0, 0], [50, 50, 0])), 'a hidden surface does not count', b.shown());
}
{
  const b = open(), x = N.doc.add(N.doc.newDoc(), 'surface', flat(0, 0, 100, 100), { name: 'Sheet' });
  b.session.importDoc(N.doc.setTrim(x.doc, x.id, { outer: [[0.1, 0.1], [0.3, 0.1], [0.3, 0.3], [0.1, 0.3]], holes: [] }), 'trimmed');
  ok(near(b.shown(), mm([10, 10, 0], [30, 30, 0]), 1e-4), 'a trimmed surface: the part that shows, not the whole surface under it', b.shown());
}
{
  const b = open();
  b.session.importDoc(N.doc.add(N.doc.newDoc(), 'curve', N.curve.circle([0, 0, 0], [0, 0, 1], 25), { name: 'Ring' }).doc, 'ring');
  ok(near(b.shown(), mm([-25, -25, 0], [25, 25, 0]), 1e-4), 'a curve alone counts too', b.shown());
  b.session.importDoc(boxSolid([0, 0, 0], [1e45, 1e45, 1e45]), 'huge');
  b.cam.fit(b.shown());
  ok(near(b.shown(), mm([-25, -25, 0], [25, 25, 0]), 1e-4) && b.cam.eye.every(Number.isFinite), 'a solid past any size that can be drawn is left out, and the camera keeps a place', b.cam.eye);
}

// ---- the standard views and the four views fit the same ----
{
  const { mountViewMenu } = await app('view-menu-ui.js');
  let click = null;
  const top = { dataset: { view: 'top' }, textContent: 'Top', addEventListener: (_, fn) => { click = fn; } }, st = { mode: 'shaded', edges: true, shadows: false, sun: { month: 6, day: 21, hour: 12, lat: 40, lon: 0, tz: 0 } };
  a.cam.set({ eye: [9, -12, 8], target: [0, 0, 1], persp: true });
  mountViewMenu({ ST: a.ST, $: () => page(), ui: page({ mode: page({ value: 'shaded' }) }), model: a.model, cam: a.cam, allShown: a.shown, MC_UNITS: ['mm'], host: { sel: [] }, view: page({ style: st, stereo: { on: false, strength: 1, depth: 1, tone: 'grey' }, real: null }), viewports: page(), print() {},
    afterHistory() {}, syncSectionMenu() {}, closeMenus() {}, renderScenes() {}, root: page({ querySelectorAll: (q) => (q === '[data-view]' ? [top] : []), querySelector: () => null }), tools: { name: 'select' }, settings: {}, t });
  click();
  ok(a.cam.eye[2] > a.cam.target[2] && seen(a.cam, BOX), 'Views > Top looks down on the solid and fits it', fills(a.cam, BOX));
}
{
  const node = () => ({ dataset: {}, style: { setProperty() {}, removeProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, append() {}, remove() {}, setAttribute() {}, addEventListener() {}, getContext: () => ({}), clientWidth: 800, clientHeight: 600 });
  const made = globalThis.document;
  globalThis.document = { ...made, createElement: node };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
  globalThis.ResizeObserver = globalThis.MutationObserver = class { observe() {} disconnect() {} };
  const vp = createViewports({ stage: node(), gl: node(), over: node(), view: { resize() {}, invalidate() {} }, cam: a.cam, bbox: a.shown });
  vp.set('four'); a.cam.fit(a.shown()); vp.fitOthers();
  ok(vp.camerasOf().every((j) => { const c = new Camera(); c.setSize(800, 600); c.set(j); return seen(c, BOX); }), 'four views: all four show the solid', vp.camerasOf().map((j) => j.eye));
  globalThis.document = made;
}

// ---- a file with no saved view is fitted to what it holds, not to the last file's surfaces ----
{
  const { mountFileOpen } = await app('file-open-ui.js');
  const b = open();
  b.session.importDoc(boxSolid([500000, 0, 0], [100, 60, 40]), 'box');
  const next = new Model();
  next.root.verts.set(1, [0, 0, 0]); next.root.verts.set(2, [1, 1, 1]); next.root.edges.set(1, { a: 1, b: 2 });
  const text = JSON.stringify({ ...next.toJSON(), view: undefined }), file = { name: 'next.modelcraft', size: text.length, text: async () => text, bytes: async () => new TextEncoder().encode(text), arrayBuffer: async () => new TextEncoder().encode(text).buffer };
  let fitted = 'never', said = [];
  const ST = Object.assign(b.ST, { timeline: page(), xrmc: page() });
  const F = mountFileOpen({ ST, ui: page(), model: b.model, cam: b.cam, docData: b.docData, applyFormat() {}, host: { path: [], sel: [] }, view: page(), tools: page(), print: (m) => said.push(m), setTool() {}, texMats: new Map(), hideHint() {}, afterHistory() {},
    zoomExtents: () => { fitted = b.shown(); }, perspBtn: page(), styleToUi() {}, renderScenes() {}, scheduleInfo() {}, showUnits() {}, fileHost: page(), offerAddons() {}, confirmDiscard: async () => true, adoc: page(), t });
  const done = await F.openFile(file);
  ok(done === true, 'the next file opens', said);
  ok(near(fitted, { min: [0, 0, 0], max: [1, 1, 1] }), 'its view is fitted once the last file’s surfaces are gone', fitted);
}

// ---- modelcraft.js itself needs a page: that Zoom extents and the views ask for the same box ----
{
  const src = fs.readFileSync(path.join(APP, 'modelcraft.js'), 'utf8');
  ok(/function allShown\(\) \{ return shownBox\(model, ST\.surfaces\); \}/.test(src) && /function zoomExtents\(\) \{\s*cam\.fit\(allShown\(\)\);/.test(src), 'Zoom extents fits shownBox()');
  ok(!/bbox: \(\) => model\.bbox\(\)/.test(src) && (src.match(/bbox: allShown,/g) || []).length === 3, 'the four views, the split views and the floating views too');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
