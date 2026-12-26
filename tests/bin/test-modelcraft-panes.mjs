#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * ModelCraft four views (0.17 RH.1) without a browser: each pane's camera is kept with the model file and comes back (in the four
 * views, or when they are turned on later), an old file behaves as before, what a file holds is checked, and the marks of the other
 * views (guide points, selection) are drawn by each pane's own camera. The DOM is a small stand-in.
 *   node bin/test-modelcraft-panes.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
let pass = 0, fail = 0;
const ok = (c, what, d) => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (d !== undefined ? ' - ' + JSON.stringify(d).slice(0, 300) : '')); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- the stand-in DOM ----
const node = () => ({ dataset: {}, style: { setProperty() {}, removeProperty() {} }, classList: { add() {}, remove() {}, toggle() {} },
  append() {}, remove() {}, setAttribute() {}, addEventListener() {}, getContext: () => ({}), clientWidth: 800, clientHeight: 600 });
globalThis.document = { createElement: node };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
globalThis.ResizeObserver = globalThis.MutationObserver = class { observe() {} disconnect() {} };

const { createViewports, cleanPanes, PANES } = await import(path.join(APP, 'viewports-mc.js'));
const { Camera } = await import(path.join(APP, 'camera.js'));
const M = await import(path.join(APP, 'model.js'));
const { drawPaneMarks } = await import(path.join(APP, 'pane-marks-mc.js'));

const make = () => {
  const cam = new Camera(); cam.setSize(400, 300);
  const view = { resize() {}, invalidate() {}, panes: null };
  const vp = createViewports({ stage: node(), gl: node(), over: node(), view, cam, bbox: () => ({ min: [0, 0, 0], max: [4, 3, 2] }) });
  return { cam, view, vp };
};
const look = (j) => j && [j.eye, j.target, j.fov, j.persp];
const move = (cam, x) => { cam.set({ ...cam.toJSON(), eye: [x, x + 1, x + 2], target: [x, x, x] }); return look(cam.toJSON()); };
/** What Save writes under view.panes, through JSON like the file. */
const file = (vp) => JSON.parse(JSON.stringify(vp.toJSON()));

// ---- saving: nothing until the four views are used ----
const a = make();
ok(a.vp.toJSON() === null, 'four views never used: the file gets no pane cameras');
a.vp.set('four');
const want = {};
for (let i = 0; i < 4; i++) { a.vp.activate(i); want[PANES[i]] = move(a.cam, 10 * (i + 1)); }
a.vp.activate(0);
const saved = file(a.vp);
ok(saved.active === 'top' && PANES.every((k) => same(look(saved[k]), want[k])), 'four views: all four cameras are saved, and which one the view camera is', saved);

// ---- opening in the four views: each camera comes back in its own pane ----
const b = make();
b.vp.set('four');
b.cam.set(saved.top);   // file-open-ui puts view.cam (the saved active pane's) into the camera first
b.vp.load(saved);
ok(b.vp.active === 1 && same(look(b.cam.toJSON()), want.persp), 'opened in four views: the active pane keeps its place and gets its own saved camera', b.cam.toJSON());
ok(b.vp.camerasOf().every((j, i) => same(look(j), want[PANES[i]])), 'opened in four views: every pane has its saved camera', b.vp.camerasOf());

// ---- opening in a single view, then turning the four views on ----
const c = make();
c.cam.set(saved.top);
c.vp.load(saved);
ok(same(look(c.cam.toJSON()), want.top), 'opened in a single view: the view is the file’s view camera, as before');
ok(PANES.every((k) => same(look(file(c.vp)[k]), want[k])), 'saved again from the single view: the pane cameras are still there', file(c.vp));
const moved = move(c.cam, 77);
ok(same(look(file(c.vp).top), moved) && same(look(file(c.vp).persp), want.persp), 'moving the single view moves the pane it stands for, not the others');
c.vp.set('four');
ok(c.vp.camerasOf().every((j, i) => same(look(j), i === 0 ? moved : want[PANES[i]])), 'four views turned on later: the kept cameras come back', c.vp.camerasOf());

// ---- leaving the layout and Maximize keep them ----
const d = make();
const before = move(d.cam, 3);
d.vp.set('four');
d.vp.activate(2); const front = move(d.cam, 31);
d.vp.set('single');
ok(same(look(d.cam.toJSON()), before), 'leaving the layout gives back the perspective camera that was there before');
ok(file(d.vp).active === 'persp' && same(look(file(d.vp).front), front) && same(look(file(d.vp).persp), before), 'after leaving the layout the pane cameras are still saved', file(d.vp));
d.vp.set('four');
ok(same(look(d.vp.camerasOf()[2]), front) && same(look(d.cam.toJSON()), before), 'and come back with the layout');
d.vp.activate(3); const right = move(d.cam, 41);
d.vp.toggle();
const zoomed = move(d.cam, 42);
ok(file(d.vp).active === 'right' && same(look(file(d.vp).right), zoomed) && !same(zoomed, right), 'maximized: the view is saved as the pane it came from', file(d.vp));
d.vp.toggle();
ok(d.vp.active === 1 && same(look(d.cam.toJSON()), before) && same(look(d.vp.camerasOf()[3]), zoomed), 'restored: Perspective has its own camera again, the maximized pane keeps what was seen', d.vp.camerasOf());

// ---- old files, new models ----
const e = make();
e.vp.set('four');
const was = e.vp.camerasOf().map(look);
e.vp.load(undefined);
ok(same(e.vp.camerasOf().map(look), was), 'a file without pane cameras, opened in four views: the panes stay as they are, as before');
const f = make();
f.vp.load(saved);
f.vp.load(undefined);   // then an old file, or New
ok(f.vp.toJSON() === null, 'the last model’s cameras do not follow into an old file or a new model');
const own = move(f.cam, 5);
f.vp.set('four');
ok(same(look(f.cam.toJSON()), own) && f.vp.camerasOf()[0].persp === false, 'a file without pane cameras: the four views start as before');

// ---- a file is not trusted ----
ok(cleanPanes(null) === null && cleanPanes('x') === null && cleanPanes([]) === null && cleanPanes({ top: { eye: [1, 1, 1], target: [1, 1, 1] } }) === null, 'junk gives no cameras');
const part = cleanPanes({ active: 'nope', top: saved.top, front: { eye: [1, 'a', 2], target: [0, 0, 0] }, right: { ...saved.right, fov: 1e9 } });
ok(part.active === 1 && part.cams[0] && !part.cams[1] && !part.cams[2] && part.cams[3].fov === 120, 'bad cameras are left out, numbers are held in range', part);
const g = make();
g.vp.load({ top: saved.top, front: 7 });
g.vp.set('four');
ok(same(look(g.vp.camerasOf()[0]), want.top) && g.vp.camerasOf()[2].persp === false, 'a partly bad file: the good cameras come back, the others start fitted');

// ---- the file: an optional key that a build without it ignores ----
const j = JSON.parse(JSON.stringify(new M.Model().toJSON()));
j.view = { cam: saved.top, style: {}, panes: saved };
const m = new M.Model(); m.load(j);
const scene = M.cleanScene({ name: 'v', cam: j.view.cam, style: j.view.style });
ok(!!scene && same(look(scene.cam), want.top), 'the model loads and the view camera reads as before, with the extra key there', scene);

// ---- the marks of the other views ----
const calls = [];
const g2 = { canvas: { width: 800, height: 600 }, save: () => calls.push(['save']), restore: () => calls.push(['restore']), setTransform: (...x) => calls.push(['scale', x]), setLineDash() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
const model = new M.Model();
model.guides.set(1, { kind: 'point', p: [1, 2, 3] });
model.guides.set(2, { kind: 'line', p: [0, 0, 0], d: [1, 0, 0] });
const main = new Camera(); main.setSize(400, 300);
const pane = new Camera(); pane.set(saved.right); pane.setSize(400, 300);
let ui = { path: [], sel: [{ t: 'e', id: 5 }], anchor: null };
const v3 = { cam: main, w: 400, h: 300, model, ui: () => ui, c: { ink2: '#222', sel: '#00f', magenta: '#f0f' },
  cross(_g, s) { calls.push(['cross', s]); }, seg: () => null,
  drawSel(_g, sel) { calls.push(['sel', sel, this.cam]); } };
drawPaneMarks(v3, pane, g2);
const got = (k) => calls.filter((x) => x[0] === k);
ok(got('cross').length === 1 && same(got('cross')[0][1], pane.project([1, 2, 3])), 'guide points are drawn where the pane’s camera sees them (guide lines are in the 3-D scene)', got('cross'));
ok(got('sel').length === 1 && got('sel')[0][1] === ui.sel && got('sel')[0][2] === pane, 'the selection is drawn by the pane’s camera', got('sel').length);
ok(v3.cam === main && got('save').length === 1 && got('restore').length === 1 && same(got('scale')[0][1], [2, 0, 0, 2, 0, 0]), 'device pixels are scaled for, and the live camera and canvas state are put back', calls.map((x) => x[0]));
calls.length = 0; ui = { path: [], sel: [{ t: 'i', id: 9 }], anchor: 9, guidesOn: false };
drawPaneMarks(v3, pane, g2);
ok(got('cross').length === 0 && got('sel').length === 2, 'guides off: no guide points; the kept shape is drawn as in the live view', calls.map((x) => x[0]));
calls.length = 0; ui = { path: [], sel: [{ t: 'i', id: 9 }], present: true };
drawPaneMarks(v3, pane, g2);
ok(calls.length === 0, 'presentation view: no marks');
// a large selection: the pane's picture of it is kept and copied until something it shows changes
let painted = 0, copied = 0;
document.createElement = () => { const c = { width: 0, height: 0, getContext: () => ({ ...g2, canvas: c }) }; return c; };
const g3 = { ...g2, canvas: { width: 800, height: 600 }, drawImage: () => copied++ };
const many = Array.from({ length: 201 }, (_, i) => ({ t: 'e', id: i }));
v3.drawSel = () => painted++;
v3.builtFor = 'v1';
let stamp = 's1';
v3.sceneStamp = () => stamp;
ui = { path: [], sel: many, guidesOn: false };
const show = (c = pane) => { drawPaneMarks(v3, c, g3); return [painted, copied]; };
ok(same(show(), [1, 1]) && same(show(), [1, 2]), 'nothing changed: drawn once, copied each time', [painted, copied]);
v3.builtFor = 'v2';   // what View3D.draw sets when the selection or the model changes
ok(same(show(), [2, 3]), 'another selection or model: drawn again, so the old one does not stay on screen', [painted, copied]);
stamp = 's2';   // a moved joint, or a mesh or curve being edited: the same selection, a changed View3D.sceneStamp
ok(same(show(), [3, 4]), 'the same selection with a changed scene stamp: drawn again', [painted, copied]);
const turned = new Camera(); turned.set(saved.front); turned.setSize(400, 300);
ok(same(show(turned), [4, 5]), 'the pane’s camera moved: drawn again', [painted, copied]);
model.addTag('Walls');
ok(same(show(turned), [5, 6]), 'a tag (its color outlines a selected component) changed: drawn again', [painted, copied]);
ui = { path: [], sel: many.slice(0, 200), guidesOn: false };
ok(same(show(turned), [6, 6]) && same(show(turned), [7, 6]), 'a small selection is drawn every time, straight onto the pane', [painted, copied]);
v3.drawSel = () => { throw new Error('boom'); };
ui = { path: [], sel: [] };
try { drawPaneMarks(v3, pane, g2); } catch { /* expected */ }
ok(v3.cam === main, 'the live camera comes back even if drawing fails');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
