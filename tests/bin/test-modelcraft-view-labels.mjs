#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * What is drawn over ModelCraft's view keeps off the buttons there, without a browser. In 0.17 the name "Top" of the four views lay over the
 * "Select: All" button, and in a narrow window the view cube lay over "Pick the tool" on the first-model guide. The boxes are the ones
 * measured in the 0.17 app at 1400 x 900 and 667 x 900 (px from the view's top left corner); the DOM is a small stand-in.
 *   node bin/test-modelcraft-view-labels.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const at = (f) => pathToFileURL(path.join(APP, f)).href;
let pass = 0, fail = 0;
const ok = (c, what, d) => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (d !== undefined ? ' - ' + JSON.stringify(d).slice(0, 300) : '')); } };
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const box = (x, y, w, h) => ({ x, y, w, h });

// ---- the stand-in DOM: a node has a class and a box; style.translate moves the box, as in a browser ----
const watchers = new Set();
globalThis.ResizeObserver = globalThis.MutationObserver = class { constructor(fn) { this.fn = fn; this.on = false; watchers.add(this); } observe() { this.on = true; } disconnect() { this.on = false; } };
/** Something over the view changed: the observers run. */
const changed = () => { for (const w of [...watchers]) if (w.on) w.fn([]); };
const node = (cls = '', b = box(0, 0, 0, 0)) => ({
  cls, b, hidden: false, dataset: {}, style: { setProperty() {}, removeProperty() {} },
  classList: { list: new Set(), add(c) { this.list.add(c); }, remove(c) { this.list.delete(c); }, contains(c) { return this.list.has(c); }, toggle() {} },
  set textContent(s) { this.words = s; }, get offsetWidth() { return 13 + 6 * (this.words || '').length; }, get offsetHeight() { return 19; },
  append() {}, remove() {}, setAttribute() {}, addEventListener() {}, getContext: () => ({}),
  getBoundingClientRect() {
    const [dx = 0, dy = 0] = String(this.style.translate || '').split(' ').map((s) => parseFloat(s) || 0), c = this.hidden ? box(0, 0, 0, 0) : this.b;
    return { left: 232 + c.x + dx, top: 138 + c.y + dy, width: c.w, height: c.h };
  },
});
const view = (w, h, ...over) => {
  const s = node('mc-stage'); s.clientWidth = w; s.clientHeight = h; s.made = [];
  s.append = (n) => s.made.push(n);
  s.getBoundingClientRect = () => ({ left: 232, top: 138, width: w, height: h });
  s.querySelectorAll = (sel) => over.filter((n) => new RegExp('\\.' + n.cls + '(?![\\w-])').test(sel));
  return s;
};
globalThis.document = { createElement: () => node(), querySelector: () => null, documentElement: { hasAttribute: () => true } };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });

const { createViewports } = await import(at('viewports-mc.js'));
const { Camera } = await import(at('camera.js'));
const words = { 'ui.vp.top': 'Top', 'ui.vp.persp': 'Perspective', 'ui.vp.front': 'Front', 'ui.vp.right': 'Right' };
const four = (stage) => {
  const cam = new Camera(); cam.setSize(400, 300);
  const vp = createViewports({ stage, gl: node(), over: node(), view: { resize() {}, invalidate() {}, panes: null }, cam, bbox: () => ({ min: [0, 0, 0], max: [4, 3, 2] }), t: (k) => words[k] || k });
  vp.set('four');
  const names = () => Object.fromEntries(stage.made.filter((n) => n.className === 'mc-pane-label').map((n) => [n.dataset.pane, n.style.visibility === 'hidden' ? null : box(parseFloat(n.style.left), parseFloat(n.style.top), n.offsetWidth, n.offsetHeight)]));
  return { vp, names };
};

// ---- the names of the four views and the selection filter's button ----
{
  const filter = node('sf-btn', box(8, 8, 118, 24)), cube = node('cc-vc', box(752, 8, 128, 128)), tabs = node('mc-scenebar', box(0, 0, 888, 30));
  tabs.hidden = true;
  const { vp, names } = four(view(888, 722, filter, cube, tabs));
  let n = names();
  ok(!hit(n.top, filter.b), 'four views, 1400 px window: the name "Top" is not over "Select: All"', n.top);
  ok(n.top.y < 30 && n.top.x + n.top.w < 442, 'it stands beside the button, in its own view', n.top);
  ok(n.persp.x === 454 && n.persp.y === 6 && n.front.x === 8 && n.front.y === 369 && n.right.x === 454, 'the other names stay at the top left of their views', n);
  filter.b = box(8, 8, 330, 24); changed(); n = names();
  ok(!hit(n.top, filter.b) && n.top.x > 330 && n.top.y < 30, 'a longer choice in the filter ("Select: Faces, Edges, Vertices only") pushes the name along', n.top);
  filter.b = box(8, 8, 420, 24); changed(); n = names();
  ok(!hit(n.top, filter.b) && n.top.x === 8 && n.top.y > 32, 'with no room beside it the name goes under the button', n.top);
  filter.b = box(8, 8, 560, 24); changed(); n = names();
  ok(!hit(n.top, filter.b) && !hit(n.persp, filter.b) && n.persp.x > 568 && n.persp.x + n.persp.w <= 752, 'a button that reaches into the next view keeps that name off it too, and off the view cube', n);
  tabs.hidden = false; filter.b = box(8, 38, 118, 24); cube.b = box(752, 38, 128, 128); changed(); n = names();
  ok([n.top, n.persp].every((b) => !hit(b, tabs.b) && !hit(b, filter.b) && !hit(b, cube.b)), 'with scene tabs along the top the two upper names are under the tabs', n);
  vp.set('single');
  ok(![...watchers].some((w) => w.on), 'one view again: nothing is watched any more');
}
{
  // two views of 163 px: the cube at the top right leaves the name no room beside it, and Top none beside the button
  const filter = node('sf-btn', box(8, 8, 118, 24)), cube = node('cc-vc', box(194, 8, 128, 128));
  const n = four(view(330, 500, filter, cube)).names();
  ok(n.top && n.persp && !hit(n.top, filter.b) && !hit(n.persp, cube.b) && !hit(n.persp, filter.b), 'very narrow views: both names are still clear of the button and the cube', n);
}

// ---- the view cube and the cards ----
const C = await import(at('clear-spot.js')).catch(() => null);
ok(!!C, 'clear-spot.js is there');
const { mountGuide } = await import(at('guide-ui.js'));
const guided = (stage) => {   // as init() mounts the guide: the cube is looked after from then on
  const keep = [globalThis.setInterval, globalThis.setTimeout, globalThis.window];
  globalThis.setInterval = globalThis.setTimeout = () => 0;
  globalThis.window = { modelcraft: {}, addEventListener() {} };
  mountGuide({ ST: {}, ui: { stage }, model: { version: 1 }, root: { querySelector: () => null, querySelectorAll: () => [] } });
  [globalThis.setInterval, globalThis.setTimeout, globalThis.window] = keep;
};
const now = (n) => { const r = n.getBoundingClientRect(); return box(r.left - 232, r.top - 138, r.width, r.height); };
const inside = (b, w, h) => b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h;
{
  const cube = node('cc-vc', box(585, 664, 76, 76)), guide = node('mc-guide', box(155, 451, 500, 283)), start = node('mc-hint', box(8, 38, 287, 136)), filter = node('sf-btn', box(8, 8, 118, 24)), grid = node('mc-gridbtn', box(8, 706, 32, 32));
  const pick = box(518, 686, 125, 40);   // "Pick the tool", on the card
  guide.hidden = true;
  guided(view(667, 746, cube, guide, start, filter, grid));
  ok(!cube.style.translate && !cube.style.zIndex, 'nothing in the way: the cube stays in its corner', cube.style);
  guide.hidden = false; changed();
  ok(!hit(now(cube), pick) && !hit(now(cube), guide.b), 'narrow window: the cube is not over "Pick the tool", nor over the rest of the guide', now(cube));
  ok([start, filter, grid].every((n) => !hit(now(cube), n.b)) && inside(now(cube), 667, 746), 'and not over the start card or a button, and all of it is in the view', now(cube));
  const rest = JSON.stringify(now(cube)); changed(); changed();
  ok(JSON.stringify(now(cube)) === rest, 'it stays put while nothing changes', now(cube));
  guide.b = box(155, 480, 500, 254); changed();
  ok(!hit(now(cube), guide.b) && now(cube).y > JSON.parse(rest).y, 'a shorter step of the guide: the cube comes down with it', now(cube));
  cube.classList.add('is-moving'); changed();
  ok(!cube.style.translate, 'while its grip is dragged the cube is where it will land');
  cube.classList.remove('is-moving'); changed();
  ok(!hit(now(cube), guide.b), 'and clear of the card again after that');
  guide.hidden = true; changed();
  ok(!cube.style.translate && now(cube).x === 585 && now(cube).y === 664, 'the guide closed: the cube is back in its corner', now(cube));
}
{
  // a phone on its side: the card is as high as the view, so the cube goes beside it
  const cube = node('cc-vc', box(762, 148, 76, 76)), guide = node('mc-guide', box(199, 0, 633, 218));
  guided(view(844, 230, cube, guide));
  ok(!hit(now(cube), guide.b) && inside(now(cube), 844, 230) && now(cube).x < 199, 'no room above the card: the cube goes beside it', now(cube));
  // no free place at all
  const c2 = node('cc-vc', box(293, 160, 76, 76)), g2 = node('mc-guide', box(12, 0, 351, 230));
  guided(view(375, 240, c2, g2));
  const css = fs.readFileSync(path.join(APP, 'modelcraft.css'), 'utf8'), z = (sel) => Number(new RegExp('^\\' + sel + ' \\{[^}]*?z-index: (\\d+)', 'm').exec(css)?.[1]);
  ok(!c2.style.translate && Number(c2.style.zIndex) < z('.mc-guide'), 'no free place at all: the cube goes under the card, whose buttons can be used', c2.style);
  // the same order for the names: under every card and button, whatever the browser's font does to the sizes
  const filterZ = Number(/\.sf \{[^}]*?z-index: (\d+)/.exec(fs.readFileSync(path.join(APP, 'selection-filter.js'), 'utf8'))?.[1]);
  ok(z('.mc-pane-label') < Math.min(z('.mc-hint'), z('.mc-guide'), z('.mc-gridbtn'), filterZ) && z('.mc-pane-frame') < z('.mc-hint'), 'the names and the frame of the four views are drawn under the cards and buttons', [z('.mc-pane-label'), z('.mc-pane-frame'), z('.mc-hint'), filterZ]);
}
{
  // Settings › Corner indicator › Axis icon: the icon and the grid button share the bottom left corner
  const axes = node('cc-axes', box(8, 650, 64, 64)), grid = node('mc-gridbtn', box(8, 682, 32, 32));
  guided(view(888, 722, axes, grid));
  ok(!hit(now(axes), grid.b) && inside(now(axes), 888, 722) && now(axes).x < 80, 'the axis icon is beside or above the grid button, not on it', now(axes));
}
{
  // the UV panel beside the view: the cube makes way for the start card, not onto the panel
  const cube = node('cc-vc', box(249, 8, 76, 76)), start = node('mc-hint', box(8, 38, 287, 136)), uv = node('mc-uv', box(333, 0, 334, 746));
  guided(view(667, 746, cube, start, uv));
  ok(!hit(now(cube), start.b) && !hit(now(cube), uv.b) && inside(now(cube), 333, 746), 'with the UV panel open the cube stays in the view it belongs to', now(cube));
}

// ---- the rule itself ----
if (C) {
  const room = box(0, 0, 100, 100);
  ok(JSON.stringify(C.clearSpot(box(90, 90, 20, 20), room, [box(0, 0, 10, 10)])) === '{"x":90,"y":90}', 'nothing touched: a box stays, wherever it is');
  ok(JSON.stringify(C.clearSpot(box(0, 40, 10, 10), room, [box(5, 32, 20, 30)], { gap: 5 })) === '{"x":0,"y":17}', 'the nearest free place is taken, a gap away');
  ok(JSON.stringify(C.clearSpot(box(95, 40, 10, 10), room, [box(80, 35, 20, 20)], { gap: 5 })) === '{"x":90,"y":60}', 'a box partly outside the room comes in');
  ok(C.clearSpot(box(0, 0, 10, 10), room, [box(0, 0, 95, 95)], { gap: 0 }) === null, 'no free place: null');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
