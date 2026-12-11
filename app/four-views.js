/* SPDX-License-Identifier: Apache-2.0 */
/**
 * four-views.js: Four views in one picture (0.14 MW.282): the figures behind it, no DOM, no three.js, so Node can test them.
 * The drawing is four-views-gl.js, the window four-views-dialog.js.
 *
 *   planViews(bbox, {width, height, corner, persp, names, scaleBar}) → {width, height, cells, scale, gap, margin}
 *       The picture is a 2 x 2 grid: Front and Right over Top and the corner view. Front, Right and Top are parallel views
 *       (no perspective) at ONE common scale (pixels per meter) so their sizes can be compared; the corner view keeps the
 *       direction and perspective asked for and fills its own cell. cell = {id, x, y, w, h (the cell), box: {x, y, w, h}
 *       (where the model is drawn), cam (a camera JSON), flat, label: {x, y}, bar: {x, y, w} | null}
 *   niceLength(meters, imperial) → a round length at most `meters` (1, 2, 5 x 10^k, in meters or in feet)
 *   shadeView({color, packed, w, h, zmin, range, pxPerM, radius, line}) → RGBA bytes: soft shading in corners and creases
 *       (an ambient-occlusion pass over the depth) and a dark outline round the shape and along its sharp edges
 *
 * Numbers are 64-bit until the pixels are written. The depth/normal image (`packed`, RGBA bytes, from four-views-gl.js):
 * R,G = depth as 16 bits in [zmin, zmin + range] (65535 = nothing there), B,A = the surface normal's x and y (0.5 + n / 2).
 */
import { Camera, VIEWS } from './camera.js';
import { add, sub, mul, norm } from './vec.js';

export const SIZES = [[1600, 1200], [2400, 1800], [3200, 2400]];
export const BACKGROUNDS = ['white', 'view', 'clear'];
export const CORNERS = { 'front-right': [1, -1.15, 0.85], 'front-left': [-1, -1.15, 0.85], 'back-right': [1, 1.15, 0.85], 'back-left': [-1, 1.15, 0.85] };
export const CELLS = ['front', 'right', 'top', 'corner'];
const FOV = 35;
const SLACK = 0.94;   // the model fills at most this much of its box

/** A round length: the largest 1, 2 or 5 x 10^k that is not more than `m` meters (feet when imperial). → meters. */
export function niceLength(m, imperial = false) {
  const unit = imperial ? 0.3048 : 1;
  const v = m / unit;
  if (!(v > 0) || !Number.isFinite(v)) return 0;
  const k = Math.floor(Math.log10(v)), base = 10 ** k, f = v / base;
  const step = f >= 5 ? 5 : f >= 2 ? 2 : 1;
  return step * base * unit;
}

export function planViews(bb, { width = 1600, height = 1200, corner = 'front-right', persp = true, names = true, scaleBar = true } = {}) {
  const W = Math.round(width), H = Math.round(height);
  const margin = Math.round(W * 0.025), gap = Math.round(W * 0.015);
  const cw = Math.floor((W - 2 * margin - gap) / 2), ch = Math.floor((H - 2 * margin - gap) / 2);
  const pad = Math.round(cw * 0.03);
  const labelH = names ? Math.round(ch * 0.075) : 0, barH = scaleBar ? Math.round(ch * 0.085) : 0;
  const size = [bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]];
  const centre = mul(add(bb.min, bb.max), 0.5);
  const radius = Math.max(Math.hypot(size[0], size[1], size[2]) / 2, 1e-6);
  const spec = { front: { at: [0, 0], axes: [0, 2] }, right: { at: [1, 0], axes: [1, 2] }, top: { at: [0, 1], axes: [0, 1] }, corner: { at: [1, 1] } };
  const cells = CELLS.map((id) => {
    const [cx, cy] = spec[id].at, flat = id !== 'corner';
    const x = margin + cx * (cw + gap), y = margin + cy * (ch + gap);
    const box = { x: x + pad, y: y + pad + labelH, w: cw - 2 * pad, h: ch - 2 * pad - labelH - (flat ? barH : 0) };
    return { id, x, y, w: cw, h: ch, box, flat, ext: flat ? spec[id].axes.map((a) => size[a]) : null, label: names ? { x: x + pad, y: y + pad } : null, bar: null };
  });
  // one scale for the three flat views: pixels per meter, so the largest the smallest box allows
  let scale = Infinity;
  for (const c of cells) if (c.flat) for (const [k, e] of c.ext.entries()) if (e > 1e-12) scale = Math.min(scale, (k === 0 ? c.box.w : c.box.h) * SLACK / e);
  if (!Number.isFinite(scale)) scale = 100;
  for (const c of cells) {
    const cam = new Camera();
    cam.fov = FOV;
    cam.setSize(c.box.w, c.box.h);
    if (c.flat) {
      cam.persp = false;
      const d = norm(VIEWS[c.id]);
      const dist = (c.box.h / scale) / (2 * Math.tan((FOV * Math.PI) / 360));
      cam.target = centre.slice();
      cam.eye = add(centre, mul(d, dist));
      cam.clip(radius);
    } else {
      cam.persp = !!persp;
      cam.up = null;
      cam.fit({ min: bb.min, max: bb.max }, norm(CORNERS[corner] || CORNERS['front-right']));
      fitCorner(cam, bb, c.box);   // then closer, and centered, until the model fills its box
      cam.clip(radius);
    }
    c.cam = cam.toJSON();
    c.near = cam.near; c.far = cam.far;
    c.pxPerM = c.flat ? scale : c.box.h / Math.max(cam.height, 1e-9);
    if (c.flat && scaleBar) {
      const want = niceLength(c.box.w * 0.3 / scale, false);
      c.bar = { x: c.box.x, y: c.box.y + c.box.h + Math.round(barH * 0.35), want, scale };
    }
  }
  return { width: W, height: H, cells, scale, gap, margin, radius, centre, labelH, barH };
}

/**
 * Bring the corner camera in (or out) and move its target so the eight corners of the model fill `box` (SLACK of it) and sit in
 * its middle. A few rounds: the perspective view is not exactly proportional to the distance, so each round measures again.
 */
function fitCorner(cam, bb, box) {
  const corners = [];
  for (const x of [bb.min[0], bb.max[0]]) for (const y of [bb.min[1], bb.max[1]]) for (const z of [bb.min[2], bb.max[2]]) corners.push([x, y, z]);
  for (let round = 0; round < 10; round++) {
    cam.setSize(box.w, box.h);
    cam.clip(Math.max(...[0, 1, 2].map((k) => bb.max[k] - bb.min[k])) * 2);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of corners) {
      const q = cam.project(p);
      if (!q) { cam.eye = add(cam.target, mul(norm(sub(cam.eye, cam.target)), cam.distance * 1.5)); x0 = null; break; }
      x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
    }
    if (x0 === null) continue;
    const w = x1 - x0, h = y1 - y0, f = Math.max(w / (box.w * SLACK), h / (box.h * SLACK), 1e-9);
    // slide the target so the middle of the shape is the middle of the box (the move is in the camera's own plane)
    const ax = cam.axes(), ppm = (cam.persp ? box.h / (2 * cam.distance * Math.tan((cam.fov * Math.PI) / 360)) : box.h / cam.height);
    const dx = ((x0 + x1) / 2 - box.w / 2) / ppm, dy = -((y0 + y1) / 2 - box.h / 2) / ppm;
    const shift = add(mul(ax.x, dx), mul(ax.y, dy));
    cam.target = add(cam.target, shift); cam.eye = add(cam.eye, shift);
    const dir = norm(sub(cam.eye, cam.target));
    cam.eye = add(cam.target, mul(dir, cam.distance * f));
    if (Math.abs(f - 1) < 1e-3 && Math.abs(dx) * ppm < 0.5 && Math.abs(dy) * ppm < 0.5) break;
  }
}

/** Is there a model to picture? (a box with some size, or at least one point) */
export const usable = (bb) => !!bb && bb.min.every(Number.isFinite) && bb.max.every(Number.isFinite);

// ---- the pixels ------------------------------------------------------------------------------------------------------

/** AO kernels: N points on a spiral in a disk of radius 1, in 16 turns (one per pixel of a 4 x 4 tile) so the noise is fine and blurs away. */
const KERNEL_N = 10;
const KERNELS = (() => {
  const out = [];
  for (let t = 0; t < 16; t++) {
    const a0 = (t / 16) * Math.PI * 2, pts = new Float64Array(KERNEL_N * 2);
    for (let i = 0; i < KERNEL_N; i++) { const r = Math.sqrt((i + 0.6) / KERNEL_N), a = a0 + i * 2.399963229728653; pts[2 * i] = Math.cos(a) * r; pts[2 * i + 1] = Math.sin(a) * r; }
    out.push(pts);
  }
  return out;
})();

/**
 * `color`: RGBA bytes of the shaded view (rows from the top), `packed`: RGBA bytes of the depth/normal image (rows from the top).
 * `radius` = the model's radius in meters, `pxPerM` = how many pixels a meter takes at the middle of the view, `line` = the outline's width in pixels.
 * → {rgba: Uint8ClampedArray with alpha 255 where the model is and 0 elsewhere, covered: number of pixels the model covers}
 */
export function shadeView({ color, packed, w, h, zmin, range, pxPerM, radius, line = 2, strength = 0.8, ink = [27, 36, 48], persp = false, midZ = 0 }) {
  const n = w * h;
  const Z = new Float32Array(n), NX = new Float32Array(n), NY = new Float32Array(n), fg = new Uint8Array(n);
  let covered = 0;
  for (let i = 0; i < n; i++) {
    const hi = packed[4 * i], lo = packed[4 * i + 1], v = hi * 256 + lo;
    if (v >= 65535) continue;
    fg[i] = 1; covered++;
    Z[i] = zmin + (v / 65535) * range;
    NX[i] = packed[4 * i + 2] / 127.5 - 1; NY[i] = packed[4 * i + 3] / 127.5 - 1;
  }
  /** Where the plane of pixel i (its own surface direction) would put the depth at pixel (sx, sy): a slanted face is not in its own shadow. */
  const cx = w / 2, cy = h / 2, fpx = pxPerM * Math.max(midZ, 1e-9);
  const planeZ = (i, x, y, sx, sy) => {
    const nx = NX[i], ny = NY[i], nz = Math.max(0.15, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)));
    if (!persp) return Z[i] + (nx * (sx - x) - ny * (sy - y)) / (pxPerM * nz);
    // a plane keeps 1/Z straight across the picture: Z(j) = Z(i) (n . ray(i)) / (n . ray(j)), the rays through the two pixels
    const di = nx * (x - cx) / fpx - ny * (y - cy) / fpx - nz, dj = nx * (sx - cx) / fpx - ny * (sy - cy) / fpx - nz;
    return Math.abs(dj) < 1e-6 ? Z[i] : Z[i] * di / dj;
  };
  // ambient occlusion: what is nearer to the eye than this pixel, close beside it, shades it
  // the reach of the shading: about an eighth of the model's size, at most a tenth of the picture
  const R = Math.max(3, Math.min(64, Math.round(Math.min(radius * 0.12 * pxPerM, Math.min(w, h) * 0.1))));
  const worldR = R / Math.max(pxPerM, 1e-9), lo = Math.max(worldR * 0.04, radius * 1e-4), hiRange = worldR * 1.6;
  let ao = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!fg[i]) continue;
      const K = KERNELS[(y & 3) * 4 + (x & 3)];
      let occ = 0;
      for (let s = 0; s < KERNEL_N; s++) {
        const sx = x + Math.round(K[2 * s] * R), sy = y + Math.round(K[2 * s + 1] * R);
        if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
        const j = sy * w + sx;
        if (!fg[j]) continue;
        const dz = planeZ(i, x, y, sx, sy) - Z[j];   // > 0: the other pixel is nearer the eye than this pixel's own plane
        if (dz > lo && dz < hiRange) occ += 1 - dz / hiRange;
      }
      ao[i] = occ / KERNEL_N;
    }
  }
  // a small blur over the model only
  const blur = (src) => {
    const out = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!fg[i]) continue;
      let sum = 0, cnt = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy < 0 || xx < 0 || yy >= h || xx >= w) continue;
        const j = yy * w + xx;
        if (fg[j]) { sum += src[j]; cnt++; }
      }
      out[i] = sum / cnt;
    }
    return out;
  };
  ao = blur(ao);
  // the outline: the edge of the shape, a step in depth, a turn of the surface
  const edge = new Float32Array(n);
  const stepZ = Math.max(radius * 0.012, 1.5 / Math.max(pxPerM, 1e-9)), cosCrease = Math.cos((30 * Math.PI) / 180);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!fg[i]) continue;
      let e = 0;
      const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      for (const [xx, yy] of nb) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) { e = 1; continue; }
        const j = yy * w + xx;
        if (!fg[j]) { e = 1; continue; }
        if (planeZ(i, x, y, xx, yy) - Z[j] > stepZ) { e = 1; continue; }   // the far side of a step carries the line (a slanted face is compared with its own plane)
        if (xx > x || yy > y) {
          const d = NX[i] * NX[j] + NY[i] * NY[j] + Math.sqrt(Math.max(0, 1 - NX[i] ** 2 - NY[i] ** 2)) * Math.sqrt(Math.max(0, 1 - NX[j] ** 2 - NY[j] ** 2));
          if (d < cosCrease) e = Math.max(e, 0.9);
        }
      }
      edge[i] = e;
    }
  }
  // thicker lines on big pictures: grow the marks by (line - 1) / 2 pixels, both ways
  const grow = Math.max(0, Math.floor((line - 1) / 2));
  let marks = edge;
  if (grow > 0) {
    const tmp = new Float32Array(n), out = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let d = -grow; d <= grow; d++) { const xx = x + d; if (xx >= 0 && xx < w) m = Math.max(m, edge[y * w + xx]); } tmp[y * w + x] = m; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let d = -grow; d <= grow; d++) { const yy = y + d; if (yy >= 0 && yy < h) m = Math.max(m, tmp[yy * w + x]); } out[y * w + x] = m; }
    marks = out;
  }
  const rgba = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const o = 4 * i;
    if (!fg[i] && marks[i] <= 0) continue;
    const dark = fg[i] ? 1 - strength * Math.min(1, ao[i] * 1.7) : 1;
    const e = Math.min(1, marks[i] * 0.95);
    for (let c = 0; c < 3; c++) rgba[o + c] = Math.round((color[o + c] * dark) * (1 - e) + ink[c] * e);
    rgba[o + 3] = 255;
  }
  return { rgba, covered };
}
