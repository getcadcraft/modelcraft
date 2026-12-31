#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-flat-shape.mjs — a shape of the Make tab (Box, Cylinder, …) sized with two clicks: when the second point is
 * in line with the first along a side of the shape, there is no width or no depth, so nothing is placed and the app says why
 * (assets/apps/modelcraft/dev/tools.js, PlaceTool). The first point stays, so the next click can still size the shape. In the
 * released 0.17 app that click made an object with no thickness that called itself a solid of volume 0. No library needed.
 *
 *   node bin/test-modelcraft-flat-shape.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)));

const I = await load('i18n.js');
I.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { t } = I;
const { Model, addPolygon, rectPts, pushPull } = await load('model.js');
const { Camera } = await load('camera.js');
const { sceneOf } = await load('infer.js');
const { Tools } = await load('tools.js');
const { buildShape } = await load('beginner.js');
const { guideFacts } = await load('firstmodel.js');

let pass = 0, fail = 0;
const VERBOSE = process.argv.includes('--verbose');
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

/** The page, as far as the Place tool sees it, with a shape in hand as the Make tab gives it (beginner-mc.js dropShape). */
function page(shape = 'cylinder', before = null) {
  const model = new Model();
  model.units = 'm';
  if (before) model.change('before', before);
  const cam = new Camera();
  cam.setSize(1000, 800); cam.eye = [2, -8, 6]; cam.target = [2, 1, 0]; cam.clip(30);
  let cache = null, time = 0;
  const host = {
    model, cam, path: [], sel: [], units: 'm', msgs: [], over: null,
    scene() { if (!cache || cache.version !== model.version) cache = sceneOf(model); return cache; },
    setSel(s) { host.sel = s; }, overlay(o) { host.over = o; }, tip() {}, vcb() {}, print(m) { host.msgs.push(m); }, changed() {}, openContext() {}, closeContext() {},
  };
  const T = new Tools(host), before0 = model.root.insts.size, was = model.dirty;
  const def = model.change('New shape', (m) => buildShape(m, shape, 'Shape'), []), step = model.lastStep();
  T.set('place', { defId: def.id, align: true, size: true, hint: () => '', discard: () => model.discardStep(step, was) });
  const px = (p) => { const s = cam.project(p); return { x: s[0], y: s[1] }; };
  return {
    model, host, T, def,
    move: (p, mods) => T.move({ ...px(p), ...mods }),
    /** off: pixels below the point on the screen, as a hand that is not quite on the line. */
    click: (p, mods = {}, off = 0) => { const s = px(p); T.click(s.x, s.y + off, { ...mods, time: (time += 1000) }); },
    press: (p) => T.down({ ...px(p), time: (time += 1000) }),
    release: (p, mods) => T.up({ ...px(p), ...mods }),
    placed: () => model.root.insts.size - before0,
    size: () => { const i = [...model.root.insts.values()].at(-1), b = model.bbox(model.def(i.def), i.m); return [0, 1, 2].map((k) => b.max[k] - b.min[k]); },
    said: () => host.msgs.at(-1),
  };
}
const FLAT = 'm3d.tool.place_flat', A = [1, 0.5, 0];

// ── in line with the first click, on the ground ──
for (const shape of ['cylinder', 'box']) for (const [axis, q] of [['red', [3, 0.5, 0]], ['green', [1, 2.5, 0]]]) {
  const p = page(shape), undo = p.model.lastStep();
  p.click(A);
  p.click(q);
  ok(p.placed() === 0 && p.model.lastStep() === undo, `${shape}, second click along the ${axis} axis: no flat object and no undo step (${p.placed()} placed)`);
  ok(t(FLAT) !== FLAT && p.said() === t(FLAT), `${shape}, ${axis}: the app says why (${p.said()})`);
  ok(!guideFacts(p.model).solid, `${shape}, ${axis}: the first-model guide does not count it as a solid`);
  p.click([3, 2.5, 0]);
  const s = p.placed() === 1 ? p.size() : [0, 0, 0];
  ok(p.T.name === 'select' && near(s[0], 2, 0.05) && near(s[1], 2, 0.05) && near(s[2], Math.min(s[0], s[1])), `${shape}, ${axis}: the first point stayed, and the next click to the side of the line sizes the shape (${s.map((v) => v.toFixed(3))})`);
  ok(guideFacts(p.model).solid, `${shape}, ${axis}: and now the guide has its solid`);
}

// ── a hand a few pixels off the line: the pointer catches on the axis, so the point is in line all the same ──
{
  const p = page();
  p.click(A); p.click([3, 0.5, 0], {}, 5);
  ok(p.placed() === 0 && p.said() === t(FLAT), `5 pixels off the line, caught on the red axis: nothing is placed (${p.placed()} placed)`);
  p.click([3, 0.5, 0], {}, 40);
  ok(p.placed() === 1 && p.size().every((v) => v > 0.1), `40 pixels off it is let go, and the shape has a real size (${p.placed() ? p.size().map((v) => v.toFixed(3)) : 'none'})`);
}

// ── while the pointer is on the line, before the click ──
{
  const p = page();
  p.click(A);
  p.move([3, 0.5, 0]);
  ok(p.host.over?.tip === t('m3d.tip.flat') && !p.host.over.ghost, `on the line the pointer already says so (${p.host.over?.tip})`);
  p.move([3, 2.5, 0]);
  ok(p.host.over?.tip !== t('m3d.tip.flat') && !!p.host.over.ghost, `off the line the shape is shown again (${p.host.over?.tip || 'no words'})`);
}

// ── press, drag, release ──
{
  const p = page('box');
  p.move(A); p.press(A);
  p.move([3, 0.5, 0]); p.release([3, 0.5, 0]);
  ok(p.placed() === 0 && p.said() === t(FLAT), `a drag let go in line places nothing and says why (${p.placed()} placed)`);
  p.click([3, 2, 0]);
  ok(p.placed() === 1 && near(p.size()[1], 1.5, 0.05), 'and a click to the side then sizes it');
}

// ── what still works as the app's words say ──
{
  const p = page();
  p.click(A); p.click(A);
  const s = p.placed() === 1 ? p.size() : [];
  ok(s.length === 3 && s.every((v) => near(v, 0.02)), `a second click in the same spot gives the small default (${s})`);
}
{
  const p = page('box');
  p.click(A); p.click([3, 0.5, 0], { shift: true });
  const s = p.placed() === 1 ? p.size() : [0, 0, 0];
  ok(near(s[0], 2, 0.05) && near(s[1], s[0]) && near(s[2], s[0]), `Shift keeps the sides equal, so a point in line gives a cube (${s.map((v) => v.toFixed(3))})`);
}
{
  const p = page('box');
  p.click(A); p.click([3, 0.5, 0], { ctrl: true });
  ok(p.placed() === 0 && p.said() === t(FLAT), 'Ctrl (from the center) in line: nothing is placed either');
  p.click([2, 1, 0], { ctrl: true });
  const s = p.placed() === 1 ? p.size() : [0, 0, 0];
  ok(near(s[0], 2, 0.05) && near(s[1], 1, 0.05), `and to the side it is sized from the center (${s.map((v) => v.toFixed(3))})`);
}
{
  const p = page('box');
  p.click(A); p.click([3, 0.5, 0]);
  p.T.escape();
  ok(p.placed() === 0 && !p.model.def(p.def.id) && !p.model.canUndo?.(), 'Esc after the refusal puts the shape away with its undo step');
}

// ── stopped or undone part-way: the shape is gone, so later clicks must not place it (a file with such a placement does not open) ──
const opens = (model) => { try { new Model().load(JSON.parse(JSON.stringify(model.toJSON()))); return true; } catch { return false; } };
for (const [how, clicks] of [['one click, then Esc', [A]], ['a click in line, then Esc', [A, [3, 0.5, 0]]]]) {
  const p = page('box');
  for (const q of clicks) p.click(q);
  p.T.escape();
  ok(p.T.name === 'select', `${how}: the tool stops (${p.T.name})`);
  p.click(A); p.click([3, 2.5, 0]);
  ok(p.placed() === 0 && !p.model.dirty && opens(p.model), `${how}, two more clicks: nothing is added and the saved model opens (${p.placed()} placed)`);
}
{
  const p = page('box');
  p.model.undo();   // Undo with the shape in hand and not placed yet
  p.click(A); p.click([3, 2.5, 0]);
  ok(p.placed() === 0 && p.T.name === 'select' && opens(p.model), `Undo with the shape in hand, then two clicks: nothing is added and the saved model opens (${p.placed()} placed)`);
}

// ── on a face: the sides follow the face, not the ground ──
{
  const wall = (m) => { addPolygon(m.root, rectPts([0, 3, 0], [1, 0, 0], [0, 1, 0], 4, 1)); pushPull(m.root, [...m.root.faces.keys()][0], 3); };
  const p = page('box', wall);
  p.click([1, 3, 1]); p.click([1, 3, 2]);
  ok(p.placed() === 0 && p.said() === t(FLAT), `on a wall, straight up from the first click: nothing is placed (${p.placed()} placed)`);
  p.click([2.5, 3, 2]);
  const s = p.placed() === 1 ? p.size() : [0, 0, 0];
  ok(near(s[0], 1.5, 0.05) && near(s[2], 1, 0.05) && near(s[1], Math.min(s[0], s[2])), `and to the side it stands on the wall (${s.map((v) => v.toFixed(3))})`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
