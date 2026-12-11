#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-fourviews.mjs — the figures behind Four views in one picture (0.14 MW.282, modelcraft/dev/four-views.js, DOM-free):
 * the 2 x 2 plan, one common scale for the flat views, parallel and perspective corner views, round scale-bar lengths, and the
 * soft-shading and outline pass on a made-up depth image (a box in front of a wall). The drawing itself: browser-mw-282-1209.mjs.
 *   node bin/test-modelcraft-fourviews.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

const F = await import(path.join(APP, 'four-views.js'));
const { Camera } = await import(path.join(APP, 'camera.js'));

// round lengths
ok(near(F.niceLength(0.37), 0.2) && near(F.niceLength(1), 1) && near(F.niceLength(7.9), 5) && near(F.niceLength(23), 20) && near(F.niceLength(0.0042), 0.002), 'niceLength: 1, 2 or 5 times a power of ten, never more');
ok(near(F.niceLength(1.6, true), 0.3048 * 5) && near(F.niceLength(4, true), 0.3048 * 10) && F.niceLength(0) === 0 && F.niceLength(NaN) === 0, 'niceLength in feet, and nothing for nothing');

// the plan for a 6 x 4 x 3 m model
const bb = { min: [-3, -2, 0], max: [3, 2, 3] };
const p = F.planViews(bb, { width: 2400, height: 1800 });
ok(p.cells.map((c) => c.id).join() === 'front,right,top,corner', 'four cells in the order front, right, top, corner');
const [front, right, top, corner] = p.cells;
ok(front.x < right.x && front.y === right.y && top.y > front.y && corner.x === right.x && corner.y === top.y, 'Front and Right above, Top and the corner below');
ok(p.cells.every((c) => c.x >= p.margin && c.y >= p.margin && c.x + c.w <= p.width - p.margin && c.y + c.h <= p.height - p.margin), 'every cell lies inside the picture');
ok(p.cells.every((c) => c.box.x >= c.x && c.box.y >= c.y && c.box.x + c.box.w <= c.x + c.w && c.box.y + c.box.h <= c.y + c.h), 'the model is drawn inside its cell');
ok(front.cam.persp === false && right.cam.persp === false && top.cam.persp === false, 'the three flat views are parallel');
// one scale: a meter takes the same number of pixels in all three
const px = (c) => { const k = new Camera(); k.set(c.cam); k.setSize(c.box.w, c.box.h); return c.box.h / k.height; };
ok(near(px(front), p.scale, 1e-9) && near(px(right), p.scale, 1e-9) && near(px(top), p.scale, 1e-9), 'one common scale for Front, Right and Top', [px(front), px(right), px(top), p.scale].join(' '));
// the largest extent just fits: 6 m wide (front, top), 4 m (right), 3 m high; the limit is the tightest box
const fits = (c, w, h) => w * p.scale <= c.box.w + 1e-6 && h * p.scale <= c.box.h + 1e-6;
ok(fits(front, 6, 3) && fits(right, 4, 3) && fits(top, 6, 4), 'every flat view fits its box at that scale');
ok(Math.max(6 * p.scale / front.box.w, 4 * p.scale / right.box.w, 6 * p.scale / top.box.w, 3 * p.scale / front.box.h, 4 * p.scale / top.box.h) > 0.9, 'and the tightest one is filled (more than 90 %)');
// the cameras look the right way (Z up): front from -y, right from +x, top from above
const dirOf = (c) => { const k = new Camera(); k.set(c.cam); return [k.eye[0] - k.target[0], k.eye[1] - k.target[1], k.eye[2] - k.target[2]]; };
ok(dirOf(front)[1] < 0 && Math.abs(dirOf(front)[0]) < 1e-9 && Math.abs(dirOf(front)[2]) < 1e-9, 'Front looks from the -y side');
ok(dirOf(right)[0] > 0 && Math.abs(dirOf(right)[1]) < 1e-9, 'Right looks from the +x side');
ok(dirOf(top)[2] > 0 && Math.abs(dirOf(top)[0]) < 1e-9, 'Top looks down');
const centre = [0, 0, 1.5];
ok([front, right, top].every((c) => c.cam.target.every((v, i) => near(v, centre[i], 1e-12))), 'every flat view looks at the middle of the model');
// the corner view
ok(corner.cam.persp === true && dirOf(corner)[0] > 0 && dirOf(corner)[1] < 0 && dirOf(corner)[2] > 0, 'the corner view is perspective, from the front, right and above');
const c2 = F.planViews(bb, { width: 2400, height: 1800, corner: 'back-left', persp: false }).cells[3];
const d2 = dirOf(c2);
ok(c2.cam.persp === false && d2[0] < 0 && d2[1] > 0 && d2[2] > 0, 'the corner view takes the direction and the perspective asked for');
// the corner view holds the whole model: its 8 corners project inside the box
const inside = (c) => {
  const k = new Camera(); k.set(c.cam); k.setSize(c.box.w, c.box.h); k.near = c.near; k.far = c.far;
  let all = true;
  for (const x of [bb.min[0], bb.max[0]]) for (const y of [bb.min[1], bb.max[1]]) for (const z of [bb.min[2], bb.max[2]]) { const s = k.project([x, y, z]); if (!s || s[0] < 0 || s[1] < 0 || s[0] > c.box.w || s[1] > c.box.h) all = false; }
  return all;
};
const fill = (c) => {
  const k = new Camera(); k.set(c.cam); k.setSize(c.box.w, c.box.h); k.near = c.near; k.far = c.far;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const x of [bb.min[0], bb.max[0]]) for (const y of [bb.min[1], bb.max[1]]) for (const z of [bb.min[2], bb.max[2]]) { const s = k.project([x, y, z]); x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); }
  return { r: Math.max((x1 - x0) / c.box.w, (y1 - y0) / c.box.h), cx: (x0 + x1) / 2 / c.box.w, cy: (y0 + y1) / 2 / c.box.h };
};
ok(fill(corner).r > 0.9 && fill(c2).r > 0.9 && Math.abs(fill(corner).cx - 0.5) < 0.02 && Math.abs(fill(corner).cy - 0.5) < 0.02, 'the corner view fills its box (more than 90 %) and is centered', JSON.stringify([fill(corner), fill(c2)]));
ok(inside(corner) && inside(c2) && inside(front) && inside(right) && inside(top), 'all eight corners of the model fall inside every view');
// names and scale bars are optional and give the model more room
const bare = F.planViews(bb, { width: 2400, height: 1800, names: false, scaleBar: false });
ok(bare.cells.every((c) => c.label === null && c.bar === null) && bare.scale > p.scale, 'without names and scale bars the model is drawn larger');
ok(front.bar && front.bar.want > 0 && top.bar && corner.bar === null, 'scale bars under the flat views only');
// a flat model (no height) and a single point
const flat = F.planViews({ min: [0, 0, 0], max: [4, 2, 0] }, { width: 1600, height: 1200 });
ok(Number.isFinite(flat.scale) && flat.scale > 0, 'a flat model still has a scale');
const dot = F.planViews({ min: [1, 1, 1], max: [1, 1, 1] }, { width: 1600, height: 1200 });
ok(Number.isFinite(dot.scale) && dot.cells.every((c) => Number.isFinite(c.cam.eye[0])), 'one point does not break the plan');
ok(F.usable(bb) && !F.usable(null) && !F.usable({ min: [NaN, 0, 0], max: [1, 1, 1] }), 'usable: only a real box');

// the pixels: a 60 x 40 view, a 20 x 20 box (depth 5.7 m) in front of a wall (depth 6 m) that fills the view; the box covers x 20..40
const w = 60, h = 40, zmin = 2, range = 6;
const color = new Uint8ClampedArray(w * h * 4), packed = new Uint8ClampedArray(w * h * 4);
const code = (z) => Math.round(((z - zmin) / range) * 65535);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const i = 4 * (y * w + x), inBox = x >= 20 && x < 40 && y >= 10 && y < 30, isWall = y < 36 && x >= 4 && x < 56;
  if (!inBox && !isWall) { packed[i] = packed[i + 1] = 255; continue; }   // nothing there
  const v = code(inBox ? 5.7 : 6);
  packed[i] = v >> 8; packed[i + 1] = v & 255; packed[i + 2] = 128; packed[i + 3] = 128;   // facing the eye
  color[i] = color[i + 1] = color[i + 2] = 200; color[i + 3] = 255;
}
const out = F.shadeView({ color, packed, w, h, zmin, range, pxPerM: 10, radius: 3, line: 1 });
const at = (x, y, c = 0) => out.rgba[4 * (y * w + x) + c];
ok(out.covered === 20 * 20 + (52 * 36 - 400), 'covered counts the pixels the model fills', String(out.covered));
ok(at(0, 0, 3) === 0 && at(59, 39, 3) === 0, 'nothing there is see-through');
ok(at(30, 20, 3) === 255, 'the model is opaque');
ok(at(30, 20) >= 170 && at(30, 20) <= 200, 'the middle of the box is not shaded (' + at(30, 20) + ')');
ok(at(4, 20) < 60 || at(5, 20) < 60, 'the outline is dark at the wall\'s edge', at(4, 20) + ' ' + at(5, 20));
ok(at(19, 20) < 60 || at(20, 20) < 60 || at(21, 20) < 60, 'and where the box stands in front of the wall', [19, 20, 21].map((x) => at(x, 20)).join(' '));
ok(at(18, 20) < at(8, 20) - 5, 'soft shading on the wall beside the box (' + at(18, 20) + ' against ' + at(8, 20) + ')');
// a crease: two faces turned 90 degrees
const packed2 = packed.slice();
for (let y = 10; y < 30; y++) for (let x = 20; x < 30; x++) { const i = 4 * (y * w + x); packed2[i + 2] = 255; packed2[i + 3] = 128; }   // the left half of the box faces right
const out2 = F.shadeView({ color, packed: packed2, w, h, zmin, range, pxPerM: 10, radius: 3, line: 1 });
const row2 = [28, 29, 30, 31].map((x) => out2.rgba[4 * (20 * w + x)]);
ok(Math.min(...row2) < 60, 'a turn of the surface draws an outline', row2.join(' '));
const row1 = [28, 29, 30, 31].map((x) => out.rgba[4 * (20 * w + x)]);
ok(Math.min(...row1) > 150, 'and a flat face does not', row1.join(' '));
// thicker lines
const thick = F.shadeView({ color, packed, w, h, zmin, range, pxPerM: 10, radius: 3, line: 3 });
const dark = (o, x0, x1) => { let n = 0; for (let x = x0; x < x1; x++) if (o.rgba[4 * (20 * w + x)] < 100) n++; return n; };
ok(dark(thick, 14, 26) > dark(out, 14, 26), 'a larger line width gives a wider outline');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
