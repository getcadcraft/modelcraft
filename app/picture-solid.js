/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: Error.message text for developers and Node tests; the dialog shows the keyed sentence pic.err.<code> chosen by e.code */
/**
 * picture-solid.js — Picture to print (0.13 MW.95): a grey picture becomes one closed solid whose thickness follows the
 * picture, a thin plate that shows the picture against light (a "lithophane") or a raised relief; flat or bent round a
 * vertical axis. DOM-free, no imports; lengths in millimetres, the dialog turns them into the model's metres.
 *
 *   pictureGrid(values, w, h, {cols, smooth, deep: 'dark'|'light', gamma}) → {cols, rows, t: Float32Array(cols*rows) 0…1}
 *       values: grey 0…1, rows top-down (0.299 R + 0.587 G + 0.114 B over white, as the carve add-on reads a picture). The
 *       picture is resampled by AREA AVERAGE (every source pixel under a grid point's cell counts, by the part of it covered),
 *       never by picking pixels; cols is cut to the picture's own width. smooth = a box blur of 0…3 cells.
 *   pictureSolid(grid, {width, tMin, tMax, shape: 'flat'|'curved', angle, frame: {width, thickness}|null, foot: {depth, length}|null}, M)
 *       → {tris: [[p,p,p]…] (outward normals), stats: {width, height, depth, triangles, tMin, tMax, cell}}
 *       Thickness at a grid point = tMin + t × (tMax − tMin). Flat: back at z = 0, picture side up. Curved: the plate bent round
 *       the z axis, arc length of the inside = width, picture on the outside; under 360° two end walls, at 360° the first and
 *       last column are the same vertices (a tube). The frame is set in the grid points (so one skin). The foot (flat, needs
 *       the manifold library M) is a strip along the bottom edge, `depth` mm thick and `length` mm deep into the plate, joined
 *       by union (booleanTris in print-solid.js is passed in as M.union: see `opts.union`).
 *   Refusals throw an Error with .code: tmin, trange, cell, angle, tight, frame, foot, size, grid.
 */
export const MAX_TRIS = 100000;   // = SOLID_MAX_TRIS in print-solid.js (kept here so this file needs no imports)
export const MIN_CELL = 0.1, MIN_THIN = 0.4;
/**
 * Up to this many triangles the result is offered to print-solid's solidFromTris as a group of faces; above it the result goes
 * straight to a mesh. Measured here (noisy picture, worst case): 15,700 flat triangles take 5 s to merge, 14,800 curved ones 22 s,
 * 21,800 curved ones 58 s, because solidFromTris merges before it counts faces. 8,000 keeps the wait short.
 */
export const GROUP_MAX_TRIS = 8000;

const refuse = (code, msg, extra = {}) => Object.assign(new Error(msg), { code }, extra);

/** The most columns a picture of aspect h/w may have so the solid stays within MAX_TRIS (the honest limit). */
export function maxCols(aspect, shape = 'flat', frame = false, foot = false) {
  let best = 2;
  for (let c = 2; c <= 400; c++) {
    const r = Math.max(2, Math.round((c - 1) * aspect) + 1);
    const top = 2 * (c - 1) * (r - 1), border = 2 * (c - 1 + r - 1);
    const total = shape === 'curved' ? 2 * top + 2 * border : top + border * 2 + (foot ? 40 : 0) + (frame ? 0 : 0);
    if (total <= MAX_TRIS * 0.97) best = c; else break;
  }
  return best;
}

function boxBlur(a, cols, rows, rad) {
  if (rad <= 0) return a;
  const tmp = new Float32Array(a.length), out = new Float32Array(a.length);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let s = 0, n = 0;
    for (let k = -rad; k <= rad; k++) { const x = i + k; if (x >= 0 && x < cols) { s += a[j * cols + x]; n++; } }
    tmp[j * cols + i] = s / n;
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let s = 0, n = 0;
    for (let k = -rad; k <= rad; k++) { const y = j + k; if (y >= 0 && y < rows) { s += tmp[y * cols + i]; n++; } }
    out[j * cols + i] = s / n;
  }
  return out;
}

/** For `n` output points over `src` source pixels: per point the [pixel, weight] list of the pixels under its cell. */
function spans(n, src) {
  const step = n > 1 ? (src - 1) / (n - 1) : src, out = [];
  for (let k = 0; k < n; k++) {
    const c = n > 1 ? 0.5 + k * step : src / 2;
    const lo = Math.max(0, c - step / 2), hi = Math.min(src, c + step / 2), list = [];
    let tot = 0;
    for (let p = Math.floor(lo); p < Math.ceil(hi) && p < src; p++) {
      const wgt = Math.min(hi, p + 1) - Math.max(lo, p);
      if (wgt > 1e-12) { list.push([p, wgt]); tot += wgt; }
    }
    if (!list.length) { const p = Math.min(src - 1, Math.max(0, Math.floor(c))); list.push([p, 1]); tot = 1; }
    out.push(list.map(([p, wgt]) => [p, wgt / tot]));
  }
  return out;
}

export function pictureGrid(values, w, h, { cols = 100, smooth = 0, deep = 'dark', gamma = 1 } = {}) {
  if (!(w >= 1 && h >= 1) || values.length < w * h) throw refuse('grid', 'the picture has no pixels');
  cols = Math.max(2, Math.min(Math.round(cols), w));
  const rows = Math.max(2, Math.min(Math.round((cols - 1) * h / w) + 1, h));
  const sx = spans(cols, w), sy = spans(rows, h);
  const mid = new Float32Array(cols * h);
  for (let y = 0; y < h; y++) for (let i = 0; i < cols; i++) {
    let s = 0;
    for (const [p, wgt] of sx[i]) s += values[y * w + p] * wgt;
    mid[y * cols + i] = s;
  }
  let t = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let s = 0;
    for (const [p, wgt] of sy[j]) s += mid[p * cols + i] * wgt;
    t[j * cols + i] = s;
  }
  t = boxBlur(t, cols, rows, Math.max(0, Math.min(3, Math.round(smooth))));
  const g = gamma > 0 ? gamma : 1;
  for (let k = 0; k < t.length; k++) {
    let v = Math.min(1, Math.max(0, t[k]));
    if (deep === 'dark') v = 1 - v;
    t[k] = g === 1 ? v : Math.pow(v, g);
  }
  return { cols, rows, t, srcW: w, srcH: h };
}

const volume = (tris) => {
  let v = 0;
  for (const [a, b, c] of tris) v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  return v;
};

export function boxTris(x0, y0, z0, x1, y1, z1) {
  const P = (x, y, z) => [x, y, z];
  const q = (a, b, c, d) => [[a, b, c], [a, c, d]];
  const v = [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0), P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)];
  return [...q(v[0], v[3], v[2], v[1]), ...q(v[4], v[5], v[6], v[7]), ...q(v[0], v[1], v[5], v[4]), ...q(v[1], v[2], v[6], v[5]), ...q(v[2], v[3], v[7], v[6]), ...q(v[3], v[0], v[4], v[7])];
}

export function pictureSolid(grid, o = {}) {
  const { width, tMin, tMax, shape = 'flat', frame = null, foot = null, union = null } = o;
  const angle = o.angle ?? 180;
  const { cols, rows, t } = grid;
  if (!(cols >= 2 && rows >= 2) || t.length !== cols * rows) throw refuse('grid', 'the grid is not a picture');
  if (!(tMin >= MIN_THIN)) throw refuse('tmin', 'the thinnest part must be at least ' + MIN_THIN + ' mm', { min: MIN_THIN });
  if (!(tMax > tMin)) throw refuse('trange', 'the thickest part must be more than the thinnest');
  const cell = width / (cols - 1);
  if (!(cell >= MIN_CELL)) throw refuse('cell', 'the cells would be ' + (+cell.toFixed(3)) + ' mm, under ' + MIN_CELL + ' mm', { cell, min: MIN_CELL, maxCols: Math.floor(width / MIN_CELL) + 1 });
  const curved = shape === 'curved';
  if (curved && !(angle >= 30 && angle <= 360)) throw refuse('angle', 'the angle must be from 30 to 360 degrees');
  const rIn = curved ? width / (angle * Math.PI / 180) : 0;
  if (curved && !(rIn > tMax)) throw refuse('tight', 'the curve is too tight: the inside radius ' + (+rIn.toFixed(2)) + ' mm is not above the thickest part', { radius: rIn });
  if (frame) {
    if (!(frame.width > 0) || !(frame.thickness >= tMin) || frame.width * 2 >= width) throw refuse('frame', 'the frame must be narrower than half the picture and at least as thick as the thinnest part');
    if (curved ? frame.thickness >= rIn : false) throw refuse('tight', 'the frame is thicker than the curve allows');
  }
  if (foot && !curved) {
    if (!(foot.depth > Math.max(tMax, frame ? frame.thickness : 0)) || !(foot.length > 0)) throw refuse('foot', 'the foot must be deeper than the plate');
  }
  const height = (rows - 1) * cell;
  const th = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let d = tMin + t[j * cols + i] * (tMax - tMin);
    if (frame) {
      const x = i * cell, y = j * cell, e = 1e-9;
      if (x < frame.width - e || x > width - frame.width + e || y < frame.width - e || y > height - frame.width + e) d = frame.thickness;
    }
    th[j * cols + i] = d;
  }
  const full = curved && angle >= 360 - 1e-9;
  const nc = full ? cols - 1 : cols;   // distinct columns
  const V = [], tris = [], at = (k) => V[k];
  const outer = new Int32Array(cols * rows);
  const inner = new Int32Array(cols * rows).fill(-1);
  const place = (i, j) => {
    const d = th[j * cols + i], x = i * cell, y = (rows - 1 - j) * cell;
    if (!curved) return [[x, y, d], [x, y, 0]];
    const a = ((i * angle / (cols - 1)) * Math.PI / 180);
    const c = Math.cos(a), s = Math.sin(a), ro = rIn + d;
    return [[ro * c, ro * s, y], [rIn * c, rIn * s, y]];
  };
  const innerPts = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = j * cols + i;
    if (full && i === cols - 1) { outer[k] = outer[j * cols]; continue; }
    const [po, pi] = place(i, j);
    outer[k] = V.length; V.push(po);
    innerPts[k] = pi;
  }
  const innerId = (k) => {
    if (inner[k] < 0) {
      const j = Math.floor(k / cols), i = k % cols, base = (full && i === cols - 1) ? j * cols : k;
      if (inner[base] < 0) { inner[base] = V.length; V.push(innerPts[base]); }
      inner[k] = inner[base];
    }
    return inner[k];
  };
  const T = (a, b, c) => { if (a !== b && b !== c && a !== c) tris.push([a, b, c]); };
  // the picture side
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = outer[j * cols + i], b = outer[j * cols + i + 1], c = outer[(j + 1) * cols + i], d = outer[(j + 1) * cols + i + 1];
    // a b / c d, rows going down: a, c, d and a, d, b are counter-clockwise seen from the picture side when flat
    T(a, c, d); T(a, d, b);
  }
  const skin = tris.length;
  // boundary of the picture side: directed edges used once
  const used = new Map();
  for (const [a, b, c] of tris) for (const [p, q] of [[a, b], [b, c], [c, a]]) used.set(p + ',' + q, [p, q]);
  const border = [];
  for (const [key, [p, q]] of used) if (!used.has(q + ',' + p)) border.push([p, q]);
  // map a picture-side vertex to its inner mate
  const mate = new Map();
  for (let k = 0; k < outer.length; k++) mate.set(outer[k], k);
  const mateOf = (v) => innerId(mate.get(v));
  if (curved) {
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = innerId(j * cols + i), b = innerId(j * cols + i + 1), c = innerId((j + 1) * cols + i), d = innerId((j + 1) * cols + i + 1);
      T(a, d, c); T(a, b, d);
    }
  } else {
    // the flat back: a fan from one middle point over the border points (no grid: the border has the same points as the top)
    const next = new Map(border.map(([p, q]) => [p, q]));
    const first = border[0][0];
    let cx = 0, cy = 0, n = 0;
    for (const [p] of border) { cx += V[p][0]; cy += V[p][1]; n++; }
    const mid = V.length; V.push([cx / n, cy / n, 0]);
    let p = first;
    do { const q = next.get(p); T(mid, mateOf(q), mateOf(p)); p = q; } while (p !== first && next.has(p));
  }
  for (const [p, q] of border) { const ip = mateOf(p), iq = mateOf(q); T(q, p, ip); T(q, ip, iq); }
  const P = (v) => V[v].slice();
  let out = tris.map(([a, b, c]) => [P(a), P(b), P(c)]);
  if (volume(out) < 0) out = out.map(([a, b, c]) => [a, c, b]);
  if (foot && !curved) {
    if (typeof union !== 'function') throw refuse('foot', 'the foot needs the solid library');
    out = union([out, boxTris(0, 0, 0, width, foot.length, foot.depth)]);
  }
  if (out.length > MAX_TRIS) throw refuse('size', 'this grid makes ' + out.length + ' triangles, more than ' + MAX_TRIS + ' allowed', { triangles: out.length });
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const tri of out) for (const p of tri) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  const ext = hi.map((v, k) => v - lo[k]);
  const stats = curved ? { width: ext[0], height: ext[2], depth: ext[1] } : { width: ext[0], height: ext[1], depth: ext[2] };
  return { tris: out, skin, stats: { ...stats, triangles: out.length, tMin, tMax, cell, cols, rows } };
}
