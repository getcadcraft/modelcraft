/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes and data only; the window words them. */
/**
 * tool-tray-outlines.js — where the Tool tray's outlines come from (0.16 MW.1532). DOM-free. Lengths in millimetres, y up.
 *
 *   PAPER {a4, letter}                       the paper sizes offered; any other size is typed
 *   paperCorners(img)                        → {corners [TL, TR, BR, BL] in photo pixels, found} (not found: corners null)
 *   orderCorners(pts)                        four clicked points → TL, TR, BR, BL
 *   snapCorners(img, corners, reach)         clicked corners moved onto the paper's edges where those show
 *   straighten(img, corners, paper, opts)    → {grey: {w, h, data}, pxPerMm, paper: {w, h}}: the sheet straight on
 *   sheetOutlines(sheet, {shift, tolMm, minAreaMm2}) → [{pts, x, y, cut}]: each dark piece; x, y from the sheet's middle,
 *                                               pts about the piece's own middle; `cut` = it touches the paper's edge
 *   svgOutlines(text, {unitMm})              → {loops: [{pts, x, y}], open: [{n, length, x, y}], unit: 'file' | 'px'}
 */
import { toGrey, otsu, despeckle, outlines } from './raster/index.js';
import { findSheet, solveHomography, applyH } from './photosketch/photosketch.js';
import { readSvg, bezAt, ellAt } from './svgread.js';

export const PAPER = { a4: { w: 210, h: 297 }, letter: { w: 215.9, h: 279.4 } };
export const MAX_TOOLS = 40;
const LONG_PX = 2000;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Move each corner to where the lines through the paper's four edges cross, looked for at the photo's full resolution. */
function refine(g, corners, reach = 0) {
  const { w, h, data } = g, R = reach || 2 * Math.ceil(Math.max(w, h) / 400) + 4;
  const at = (x, y) => {
    const fx = Math.min(Math.max(x - 0.5, 0), w - 1.001), fy = Math.min(Math.max(y - 0.5, 0), h - 1.001), x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, i = y0 * w + x0;
    return (data[i] * (1 - ax) + data[i + 1] * ax) * (1 - ay) + (data[i + w] * (1 - ax) + data[i + w + 1] * ax) * ay;
  };
  const cx = corners.reduce((s, p) => s + p.x, 0) / 4, cy = corners.reduce((s, p) => s + p.y, 0) / 4;
  const lines = corners.map((a, i) => {
    const b = corners[(i + 1) % 4], len = dist(a, b) || 1;
    let nx = (b.y - a.y) / len, ny = -(b.x - a.x) / len;
    if (nx * ((a.x + b.x) / 2 - cx) + ny * ((a.y + b.y) / 2 - cy) < 0) { nx = -nx; ny = -ny; }   // outward
    let pts = [];
    for (let k = 0; k <= 60; k++) {
      const t = 0.06 + 0.88 * k / 60, px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t;
      let best = 25, bs = null;
      for (let s = -R; s <= R; s += 0.5) {
        const d = at(px + nx * (s - 1.5), py + ny * (s - 1.5)) - at(px + nx * (s + 1.5), py + ny * (s + 1.5));
        if (d > best + 1e-9) { best = d; bs = [s, s]; } else if (bs && Math.abs(d - best) <= 1e-9) bs[1] = s;
      }
      if (bs) { const s = (bs[0] + bs[1]) / 2; pts.push([px + nx * s, py + ny * s]); }
    }
    const fit = (P) => {
      const mx = P.reduce((s, p) => s + p[0], 0) / P.length, my = P.reduce((s, p) => s + p[1], 0) / P.length;
      let xx = 0, xy = 0, yy = 0;
      for (const p of P) { xx += (p[0] - mx) ** 2; xy += (p[0] - mx) * (p[1] - my); yy += (p[1] - my) ** 2; }
      const th = 0.5 * Math.atan2(2 * xy, xx - yy);
      return { x: mx, y: my, dx: Math.cos(th), dy: Math.sin(th) };
    };
    let L = null;
    for (const limit of [6, 2, 1]) {
      if (pts.length < 10) break;
      const f = fit(pts);
      L = f;
      pts = pts.filter((p) => Math.abs((p[0] - f.x) * f.dy - (p[1] - f.y) * f.dx) <= limit);
    }
    return L || { x: a.x, y: a.y, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len };
  });
  return corners.map((c, i) => {
    const a = lines[(i + 3) % 4], b = lines[i], den = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(den) < 1e-6) return c;
    const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / den, p = { x: a.x + a.dx * t, y: a.y + a.dy * t };
    return dist(p, c) <= 2 * R ? p : c;
  });
}

/** The paper in the photo, or {found: false}: then the person clicks its four corners. */
export function paperCorners(img) {
  const s = findSheet(img);
  // a sheet whose corners sit on the photo's own corners is the photo itself (no table round it)
  if (!s) return { found: false, corners: null };
  return { found: true, corners: refine(toGrey(img), s.corners) };
}

/** Corners clicked by hand, moved onto the paper's edges where those show within `reach` photo pixels. */
export const snapCorners = (img, corners, reach) => refine(toGrey(img), corners, Math.max(4, Math.min(60, Math.round(reach))));

export function orderCorners(pts) {
  const cx = pts.reduce((s, p) => s + p.x, 0) / 4, cy = pts.reduce((s, p) => s + p.y, 0) / 4;
  const ring = [...pts].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));   // clockwise on screen
  let k = 0;
  for (let i = 1; i < 4; i++) if (ring[i].x + ring[i].y < ring[k].x + ring[k].y) k = i;
  return [...ring.slice(k), ...ring.slice(0, k)];
}

export function straighten(img, corners, paper, { longPx = LONG_PX } = {}) {
  const [tl, tr, br, bl] = corners, long = Math.max(paper.w, paper.h), short = Math.min(paper.w, paper.h);
  const across = (dist(tl, tr) + dist(bl, br)) / 2, down = (dist(tl, bl) + dist(tr, br)) / 2;
  const mm = across > down ? { w: long, h: short } : { w: short, h: long };
  const pxPerMm = longPx / long, W = Math.round(mm.w * pxPerMm), H = Math.round(mm.h * pxPerMm);
  const M = solveHomography([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], corners);   // sheet → photo
  if (!M) return null;
  const g = toGrey(img), out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = applyH(M, x + 0.5, y + 0.5);
    const fx = Math.min(Math.max(p.x - 0.5, 0), g.w - 1.001), fy = Math.min(Math.max(p.y - 0.5, 0), g.h - 1.001), x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, i = y0 * g.w + x0;
    out[y * W + x] = Math.round((g.data[i] * (1 - ax) + g.data[i + 1] * ax) * (1 - ay) + (g.data[i + g.w] * (1 - ax) + g.data[i + g.w + 1] * ax) * ay);
  }
  return { grey: { w: W, h: H, data: out }, pxPerMm, paper: mm };
}

/** A loop's points about the middle of its own box, and that middle. */
function centred(pts) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2, r = (v) => Math.round(v * 1000) / 1000;
  return { pts: pts.map((p) => [r(p[0] - x), r(p[1] - y)]), x: r(x), y: r(y), w: x1 - x0, h: y1 - y0 };
}

/** Half way between the average dark and the average light pixel (Otsu parts them), then shifted by the slider. */
export function darkLevel(grey, shift = 0) {
  const t = otsu(grey);
  let dark = 0, nd = 0, light = 0, nl = 0;
  for (const v of grey.data) if (v <= t) { dark += v; nd++; } else { light += v; nl++; }
  const mid = nd && nl ? Math.round((dark / nd + light / nl) / 2) : t;
  return Math.max(0, Math.min(254, mid + shift));
}

export function sheetOutlines(sheet, { shift = 0, tolMm = 0.3, minAreaMm2 = 30 } = {}) {
  const { grey, pxPerMm } = sheet, level = darkLevel(grey, shift);
  const bm = { w: grey.w, h: grey.h, data: new Uint8Array(grey.data.length) };
  for (let i = 0; i < bm.data.length; i++) bm.data[i] = grey.data[i] <= level ? 1 : 0;
  // the outermost 1.5 mm of the sheet is left out: a shade of the table there would ring the whole sheet and swallow the tools
  const m = Math.round(1.5 * pxPerMm);
  for (let y = 0; y < grey.h; y++) for (let x = 0; x < grey.w; x++) if (x < m || y < m || x >= grey.w - m || y >= grey.h - m) bm.data[y * grey.w + x] = 0;
  despeckle(bm, { maxArea: Math.round(pxPerMm * pxPerMm) });
  const found = outlines(bm, { minArea: minAreaMm2 * pxPerMm * pxPerMm, tol: Math.max(0, tolMm) * pxPerMm, max: MAX_TOOLS });
  const out = [];
  for (const o of found) {
    const c = centred(o.points.map(([px, py]) => [(px - grey.w / 2) / pxPerMm, (grey.h / 2 - py) / pxPerMm]));
    const edge = o.box[0] <= m || o.box[1] <= m || o.box[2] >= grey.w - m || o.box[3] >= grey.h - m;
    if (edge && Math.min(c.w, c.h) < 4) continue;   // a sliver of the table along the paper's edge
    out.push({ pts: c.pts, x: c.x, y: c.y, cut: edge });
  }
  // reading order: top row first, left to right
  return out.sort((a, b) => (Math.abs(a.y - b.y) > 20 ? b.y - a.y : a.x - b.x));
}

/* ---------- drawings ---------- */
const curvePoints = (q) => {
  if (q.k === 'line') return [q.a, q.b];
  const n = 48, out = [];
  for (let i = 0; i <= n; i++) out.push(q.k === 'bez' ? bezAt(q.P, i / n) : ellAt(q, q.t0 + (q.t1 - q.t0) * i / n));
  return out;
};
const near = (a, b, eps) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= eps;
const inPoly = (p, P) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
};
const areaOf = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

/** The closed loops of an SVG file in millimetres. A file without its own units is read with `unitMm` millimetres to one unit. */
export function svgOutlines(text, { unitMm = 1 } = {}) {
  const svg = readSvg(text), k = svg.unit === 'px' ? unitMm / (25.4 / 96) : 1, eps = 0.05;
  const runs = [];
  for (const item of svg.items) {
    let run = null;
    for (const q of item.curves) {
      const P = curvePoints(q).map((p) => [p[0] * k, p[1] * k]);
      if (run && near(run[run.length - 1], P[0], eps)) run.push(...P.slice(1)); else runs.push(run = P);
    }
  }
  // separate lines and arcs that meet end to end make one outline
  const closed = [], open = [], todo = [];
  for (const r of runs) (r.length > 2 && near(r[0], r[r.length - 1], eps) ? closed : todo).push(r);
  while (todo.length) {
    let r = todo.shift();
    for (let grown = true; grown && !(r.length > 2 && near(r[0], r[r.length - 1], eps));) {
      grown = false;
      for (let i = 0; i < todo.length; i++) {
        const s = todo[i], end = r[r.length - 1];
        const add = near(end, s[0], eps) ? s.slice(1) : near(end, s[s.length - 1], eps) ? s.slice(0, -1).reverse() : null;
        const pre = add ? null : near(r[0], s[s.length - 1], eps) ? s.slice(0, -1) : near(r[0], s[0], eps) ? s.slice(1).reverse() : null;
        if (!add && !pre) continue;
        r = add ? [...r, ...add] : [...pre, ...r];
        todo.splice(i, 1); grown = true; break;
      }
    }
    (r.length > 2 && near(r[0], r[r.length - 1], eps) ? closed : open).push(r);
  }
  const rings = closed.map((r) => r.slice(0, -1).filter((p, i, a) => i === 0 || !near(p, a[i - 1], 1e-6))).filter((r) => r.length > 2 && Math.abs(areaOf(r)) > 1);
  rings.sort((a, b) => Math.abs(areaOf(b)) - Math.abs(areaOf(a)));
  const outer = [];
  for (const r of rings) if (!outer.some((o) => inPoly(r[0], o))) outer.push(r);
  const cx = svg.size.w * k / 2, cy = svg.size.h * k / 2;
  const loops = outer.slice(0, MAX_TOOLS).map((r) => { const c = centred(r); return { pts: c.pts, x: Math.round((c.x - cx) * 1000) / 1000, y: Math.round((c.y - cy) * 1000) / 1000 }; });
  return {
    unit: svg.unit, loops,
    open: open.map((r, i) => ({ n: i + 1, length: r.slice(1).reduce((s, p, j) => s + Math.hypot(p[0] - r[j][0], p[1] - r[j][1]), 0), x: r[0][0], y: r[0][1] })),
  };
}
