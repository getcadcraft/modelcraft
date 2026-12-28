/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — errors carry a code ("logo.<code>"); the words come through t() in shapes-shelf-tool.js. */
/**
 * shapes-shelf-nametag.js: a name and a logo on the Name tag starter model (0.15 MW.751). DOM-free.
 *
 * A logo file is untrusted: its size, its picture size, its reference expansion and its point count are all limited.
 *   SVG          the filled, closed paths (svgread.js); a white fill cuts out of what lies under it
 *   PNG / JPG    the dark pixels (raster/image.js), as runs joined by the solid library and simplified to about a pixel
 *
 *   sniffLogo(bytes)                        'png' | 'jpeg' | 'svg' | null
 *   readLogo(bytes, {decodeJpeg})           → {kind, layers:[{loops, rule, cut}], tol, left} in the file's own units, y up;
 *                                             tol = the simplify distance as a share of the drawing's height; left = parts left out
 *   logoCross(M, logo, height)              → CrossSection, lower-left at 0,0, `height` tall (the caller deletes it)
 *   tagLayout(nameBox, logoBox, side)       → {w, h, name:[x,y], logo:[x,y]}: the plate and where the lower-left corners go
 *   tagPieces(M, {name, letter, logo, logoHeight, side, cable, ring}) → {w, h, lift, top, plate, ring, body, name, logo, missing}:
 *                                             plate and ring are shelf recipes {shape, sizes, at}; name and logo are placed
 *                                             CrossSections or null. cable = {diameter (m), grip (%)} makes a cable label
 *                                             (0.16 MW.1570): plate is null and body is one solid {pts, faces, sharp} of the plate
 *                                             (square corners) with a clip under it; the tag is lifted so the clip stands on z = 0.
 *                                             ring: false leaves the cord ring out.
 *   cableProblem(diameter, grip, plateWidth) → '' | 'small' | 'big' | 'mouth' | 'grip' | 'narrow'
 *   cableSection(diameter, grip, across)     → {loop, lift, bore, mouth, center}: the end view, [across, up] in metres
 *
 * Errors: Error('logo.type' | 'big' | 'pixels' | 'bad' | 'detail' | 'empty' | 'wide'), Error('cable.<cableProblem code>').
 */
import { readSvg, xmlTree, boundsOf, bezAt, ellAt } from './svgread.js';
import { readScan, pngSize, jpegSize, isPng, isJpeg, toGrey, otsu } from './raster/index.js';
import { textStrokes } from './strokefont.js';
import { textOutlines } from './text3d.js';
import { TAG_SIZES, NAME_MAX } from './shapes-shelf-extra.js';

export const MAX_SVG = 1024 * 1024, MAX_IMAGE = 8 * 1024 * 1024, MAX_IMAGE_PIXELS = 25e6, MAX_POINTS = 20000;
const TRACE_SIDE = 400, MAX_RUNS = 30000, MAX_NODES = 20000, MAX_WIDTH = 0.5;
const PLATE = { w: 0.09, h: 0.05, t: 0.003 }, MARGIN = 0.006, GAP = 0.004;
const err = (k) => new Error('logo.' + k);

export function sniffLogo(bytes) {
  if (isPng(bytes)) return 'png';
  if (isJpeg(bytes)) return 'jpeg';
  const head = new TextDecoder().decode(bytes.subarray(0, 4096));
  return /^﻿?\s*</.test(head) && /<(?:[\w.-]+:)?svg[\s>]|<!DOCTYPE\s+svg|<\?xml/i.test(head) ? 'svg' : null;
}

/* ---------- SVG ---------- */

/** Refuse a file whose <use> references multiply into more elements than a logo can have. */
function checkExpansion(text) {
  const tree = xmlTree(text), ids = new Map(), memo = new Map();
  let nodes = 0;
  (function index(n) { if (++nodes > MAX_NODES) throw err('detail'); if (n.attrs.id) ids.set(n.attrs.id, n); for (const c of n.children) index(c); })(tree);
  const size = (n, depth) => {
    if (depth > 8) return 1;
    const key = memo.get(n);
    if (key && key[depth] !== undefined) return key[depth];
    let s = 1;
    if (n.name === 'use') { const ref = ids.get(String(n.attrs.href || '').replace(/^#/, '')); if (ref) s += size(ref, depth + 1); }
    for (const c of n.children) { s += size(c, depth); if (s > MAX_NODES) break; }
    if (!memo.has(n)) memo.set(n, []);
    memo.get(n)[depth] = s;
    return s;
  };
  if (size(tree, 0) > MAX_NODES) throw err('detail');
}

/** One curve as points, within `tol` of it. */
function points(q, tol) {
  if (q.k === 'line') return [q.a, q.b];
  let n;
  if (q.k === 'bez') {
    let dev = 0;
    for (let i = 0; i + 2 < q.P.length; i++) dev = Math.max(dev, Math.hypot(q.P[i][0] - 2 * q.P[i + 1][0] + q.P[i + 2][0], q.P[i][1] - 2 * q.P[i + 1][1] + q.P[i + 2][1]));
    n = Math.ceil(Math.sqrt((3 * dev) / (4 * tol)));
  } else {
    const r = Math.max(Math.hypot(...q.u), Math.hypot(...q.v));
    n = r > tol ? Math.ceil((q.t1 - q.t0) / (2 * Math.acos(1 - tol / r))) : 4;
  }
  n = Math.max(2, Math.min(96, n || 2));
  return Array.from({ length: n + 1 }, (_, i) => (q.k === 'bez' ? bezAt(q.P, i / n) : ellAt(q, q.t0 + ((q.t1 - q.t0) * i) / n)));
}

/** The curves of one element as subpaths: {pts, closed}. A curve may run either way round (an arc can be stored backwards). */
function subpaths(curves, tol, eps) {
  const near = (a, b) => Math.abs(a[0] - b[0]) <= eps && Math.abs(a[1] - b[1]) <= eps;
  const out = [];
  let run = null, curveCount = 0, total = 0;
  const close = () => {
    if (run) out.push({ pts: run, closed: run.length > 3 && near(run[0], run[run.length - 1]) });
    run = null;
  };
  for (const q of curves) {
    let p = points(q, tol);
    if ((total += p.length - 1) > MAX_POINTS) throw err('detail');
    if (run && near(run[0], run[run.length - 1]) && run.length > 3) close();   // a closed one ends here
    if (run) {
      const end = () => run[run.length - 1];
      if (curveCount === 1 && !near(end(), p[0]) && !near(end(), p[p.length - 1]) && (near(run[0], p[0]) || near(run[0], p[p.length - 1]))) run.reverse();
      if (near(end(), p[0])) { run.push(...p.slice(1)); curveCount++; continue; }
      if (near(end(), p[p.length - 1])) { run.push(...p.reverse().slice(1)); curveCount++; continue; }
      close();
    }
    run = p.slice();
    curveCount = 1;
  }
  close();
  return out;
}

const isWhite = (c) => { const n = parseInt(c.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 240; };

function svgLogo(bytes) {
  if (bytes.length > MAX_SVG) throw err('big');
  const text = new TextDecoder().decode(bytes);
  checkExpansion(text);
  let doc;
  try { doc = readSvg(text); } catch (e) { throw err(e.message === 'svg.too_many' ? 'detail' : e.message === 'svg.empty' ? 'empty' : 'bad'); }
  const b = boundsOf(doc.items.flatMap((i) => i.curves));
  const h = b.y1 - b.y0, size = Math.max(h, b.x1 - b.x0);
  if (!(h > 0) || !Number.isFinite(size)) throw err('empty');
  let left = Object.values(doc.skipped).reduce((a, n) => a + n, 0), count = 0;
  const layers = [];
  for (const it of doc.items) {
    if (!it.fill) { left++; continue; }
    const loops = [];
    for (const s of subpaths(it.curves, h / 1500, size * 1e-6)) {
      if (!s.closed) { left++; continue; }
      const loop = s.pts.slice(0, -1);
      if ((count += loop.length) > MAX_POINTS) throw err('detail');
      loops.push(loop);
    }
    if (loops.length) layers.push({ loops, rule: 'EvenOdd', cut: isWhite(it.fill) });
  }
  if (!layers.length) throw err('empty');
  if (layers.every((l) => l.cut)) layers.forEach((l) => { l.cut = false; });   // an all-white logo is raised as it is
  return { kind: 'svg', layers, tol: 1 / 1000, left };
}

/* ---------- PNG / JPG ---------- */

/** The dark pixels of a picture as rectangles (y up): equal runs of rows that follow each other are one rectangle. */
export function darkRuns(img) {
  const f = Math.max(1, Math.ceil(Math.max(img.w, img.h) / TRACE_SIDE));
  const g = toGrey(img), w = Math.ceil(img.w / f), h = Math.ceil(img.h / f), data = new Uint8Array(w * h);
  let lo = 255, hi = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let j = y * f; j < Math.min(img.h, (y + 1) * f); j++) for (let i = x * f; i < Math.min(img.w, (x + 1) * f); i++) { s += g.data[j * img.w + i]; n++; }
    const v = Math.round(s / n);
    data[y * w + x] = v; if (v < lo) lo = v; if (v > hi) hi = v;
  }
  const level = hi - lo < 16 ? (hi < 128 ? 255 : -1) : otsu({ w, h, data });   // one flat tone: all ink when dark, else none
  const rects = [];
  let open = new Map();
  for (let y = 0; y <= h; y++) {
    const next = new Map();
    for (let x = 0; y < h && x < w;) {
      if (data[y * w + x] > level) { x++; continue; }
      let e = x + 1;
      while (e < w && data[y * w + e] <= level) e++;
      const k = x + ':' + e;
      next.set(k, open.get(k) || { x0: x, x1: e, y0: y });
      open.delete(k);
      x = e;
    }
    for (const r of open.values()) rects.push([[r.x0, h - y], [r.x1, h - y], [r.x1, h - r.y0], [r.x0, h - r.y0]]);
    if (rects.length + next.size > MAX_RUNS) throw err('detail');
    open = next;
  }
  return rects;
}

async function imageLogo(bytes, kind, decodeJpeg) {
  if (bytes.length > MAX_IMAGE) throw err('big');
  const s = kind === 'png' ? pngSize(bytes) : jpegSize(bytes);
  if (!s) throw err('bad');
  if (s.w * s.h > MAX_IMAGE_PIXELS) throw err('pixels');
  let img;
  try { img = await readScan(bytes, 0, { decodeJpeg }); } catch {
    // an interlaced PNG and the like: the page's own decoder reads what ours does not
    try { img = decodeJpeg && (await decodeJpeg(bytes)); } catch { img = null; }
    if (!img) throw err('bad');
  }
  const loops = darkRuns(img);
  if (!loops.length) throw err('empty');
  let y0 = Infinity, y1 = -Infinity;
  for (const l of loops) { y0 = Math.min(y0, l[0][1]); y1 = Math.max(y1, l[2][1]); }
  return { kind, layers: [{ loops, rule: 'Positive', cut: false }], tol: 0.8 / (y1 - y0), left: 0 };
}

export async function readLogo(bytes, { decodeJpeg = null } = {}) {
  const kind = sniffLogo(bytes);
  if (!kind) throw err('type');
  return kind === 'svg' ? svgLogo(bytes) : imageLogo(bytes, kind, decodeJpeg);
}

/* ---------- solids' outlines and the plate ---------- */

export function logoCross(M, logo, height) {
  const made = [];
  const keep = (c) => { made.push(c); return c; };
  try {
    let all = null;
    for (const l of logo.layers) {
      const c = keep(new M.CrossSection(l.loops, l.rule));
      if (!all) { if (!l.cut) all = c; } else all = keep(l.cut ? all.subtract(c) : all.add(c));
    }
    if (!all || all.isEmpty()) throw err('empty');
    let b = all.bounds();
    const h = b.max[1] - b.min[1];
    if (!(h > 0)) throw err('empty');
    const clean = keep(all.simplify(h * logo.tol));
    if (clean.isEmpty()) throw err('empty');
    b = clean.bounds();
    const k = height / (b.max[1] - b.min[1]);
    if ((b.max[0] - b.min[0]) * k > MAX_WIDTH) throw err('wide');
    const at0 = keep(clean.translate([-b.min[0], -b.min[1]]));
    const out = at0.scale([k, k]);
    if (out.numVert() > MAX_POINTS) { out.delete?.(); throw err('detail'); }
    return out;
  } finally {
    for (const c of made) c.delete?.();
  }
}

export function tagLayout(name, logo, side = 'left') {
  const n = name || { w: 0, h: 0 }, l = logo || { w: 0, h: 0 }, both = !!name && !!logo, above = both && side === 'above';
  const cw = above ? Math.max(n.w, l.w) : n.w + l.w + (both ? GAP : 0);
  const ch = above ? n.h + l.h + GAP : Math.max(n.h, l.h);
  const w = Math.max(PLATE.w, cw + 2 * MARGIN), h = Math.max(PLATE.h, ch + 2 * MARGIN);
  if (above) return { w, h, name: [-n.w / 2, -ch / 2], logo: [-l.w / 2, ch / 2 - l.h] };
  const logoLeft = both && side !== 'right', x = -cw / 2;
  return {
    w, h,
    name: [logoLeft ? x + l.w + GAP : x, -n.h / 2],
    logo: [both && !logoLeft ? x + n.w + GAP : x, -l.h / 2],
  };
}

/* ---------- the cable label (0.16 MW.1570): a C clip under the plate ---------- */

export const CABLE = { min: 0.002, max: 0.015, def: 0.005, play: 0.0002, wall: 0.0016, margin: 0.004, mouth: 0.001 };
export const GRIP = { min: 5, max: 40, def: 20 };
const SEG = 96, LIP_SEG = 12;

export function cableProblem(diameter, grip, plateWidth = Infinity) {
  const e = 1e-9;
  if (!(diameter >= CABLE.min - e)) return 'small';
  if (!(diameter <= CABLE.max + e)) return 'big';
  if (!(diameter * (1 - grip / 100) >= CABLE.mouth - e)) return 'mouth';
  if (!(grip >= GRIP.min && grip <= GRIP.max)) return 'grip';
  return plateWidth >= diameter + CABLE.play + 2 * CABLE.wall + CABLE.margin - e ? '' : 'narrow';
}

/**
 * The end view of plate and clip as one counter-clockwise loop of [across, up]. The clip is a C: bore = cable + 0.2 mm,
 * wall 1.6 mm, sunk half a wall into the underside of the plate so the two are one piece, its mouth facing down with two
 * round lips (radius half the wall) whose narrowest gap is the cable less the grip.
 */
export function cableSection(diameter, grip, across) {
  const t = CABLE.wall, bore = diameter + CABLE.play, mouth = diameter * (1 - grip / 100);
  const r = bore / 2, R = r + t, mid = r + t / 2, lip = t / 2;
  const th = Math.asin((mouth / 2 + lip) / mid);      // from straight down to the middle of a lip
  const zc = -(R - t / 2), top = 0.003;               // centre below the plate's underside (z = 0 here)
  const join = Math.acos(zc / R);                     // where the outside of the C meets the underside
  const on = (rad, phi, s) => [s * rad * Math.sin(phi), zc - rad * Math.cos(phi)];
  const arc = (rad, a, b, s) => {
    const n = Math.max(2, Math.ceil((Math.abs(b - a) / (2 * Math.PI)) * SEG));
    return Array.from({ length: n + 1 }, (_, i) => on(rad, a + ((b - a) * i) / n, s));
  };
  // one lip, from the outside (α = 0) round the end of the wall to the inside (α = π); α = th is its lowest point
  const lipArc = (s) => {
    const c = on(mid, th, s), out = [s * Math.sin(th), -Math.cos(th)], to = [-s * Math.cos(th), -Math.sin(th)];
    const at = [...new Set([...Array.from({ length: LIP_SEG + 1 }, (_, i) => (Math.PI * i) / LIP_SEG), th])].sort((a, b) => a - b);
    return at.map((a) => [c[0] + lip * (Math.cos(a) * out[0] + Math.sin(a) * to[0]), c[1] + lip * (Math.cos(a) * out[1] + Math.sin(a) * to[1])]);
  };
  const clip = [
    ...arc(R, join, th, -1),
    ...lipArc(-1).slice(1, -1),
    ...arc(r, th, Math.PI, -1),
    ...arc(r, Math.PI, th, 1).slice(1),
    ...lipArc(1).reverse().slice(1, -1),
    ...arc(R, th, join, 1),
  ];
  const lift = -Math.min(...clip.map((q) => q[1]));
  const loop = [[-across / 2, 0], ...clip, [across / 2, 0], [across / 2, top], [-across / 2, top]].map(([u, z]) => [u, z + lift]);
  return { loop, lift, bore, mouth, center: zc + lift };
}

/** The loop pushed along the tag: along x when the plate is wider than tall, else along y; the ends are flat. */
function cableBody(loop, w, h) {
  const along = w >= h ? w : h, n = loop.length, pts = [];
  for (const x of [-along / 2, along / 2]) for (const [u, z] of loop) pts.push(w >= h ? [x, u, z] : [0 - u, x, z]);
  const faces = [Array.from({ length: n }, (_, i) => n - 1 - i), Array.from({ length: n }, (_, i) => n + i)];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([i, j, n + j, n + i]); }
  return { pts, faces, sharp: true };
}

export function tagPieces(M, { name = '', letter = TAG_SIZES[0].def, logo = null, logoHeight = TAG_SIZES[2].def, side = 'left', cable = null, ring = true } = {}) {
  const text = String(name).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  const moved = (cs, at) => { const b = cs.bounds(); return cs.translate([at[0] - b.min[0], at[1] - b.min[1]]); };
  const box = (cs) => { const b = cs.bounds(); return { w: b.max[0] - b.min[0], h: b.max[1] - b.min[1] }; };
  let nameCs = null, logoCs = null;
  try {
    if (text) { nameCs = textOutlines(M, text, { height: letter }); if (nameCs.isEmpty()) { nameCs.delete?.(); nameCs = null; } }
    if (logo) logoCs = logoCross(M, logo, logoHeight);
    const lay = tagLayout(nameCs && box(nameCs), logoCs && box(logoCs), side);
    let section = null;
    if (cable) {
      const across = Math.min(lay.w, lay.h), bad = cableProblem(cable.diameter, cable.grip, across);
      if (bad) throw new Error('cable.' + bad);
      section = cableSection(cable.diameter, cable.grip, across);
    }
    const lift = section ? section.lift : 0;
    const out = {
      lift, section, body: section && cableBody(section.loop, lay.w, lay.h),
      w: lay.w, h: lay.h, missing: text ? textStrokes(text).missing : 0,
      // the corners stay at most 10 mm round, so a grown plate never cuts into what is on it
      plate: section ? null : { shape: 'roundedRect', sizes: { width: lay.w, height: lay.h, corner: Math.min(0.2, 0.01 / Math.min(lay.w, lay.h)), thickness: PLATE.t }, at: [0, -lay.h / 2, 0] },
      // the ring stays at the left end and overlaps the plate by 1 mm, so the printed tag is in one piece
      ring: ring ? { shape: 'ring', sizes: { size: 0.016, wall: 0.4, thickness: PLATE.t }, at: [-lay.w / 2 - 0.007, 0, lift] } : null,
      top: lift + PLATE.t,
      name: nameCs && moved(nameCs, lay.name),
      logo: logoCs && moved(logoCs, lay.logo),
    };
    return out;
  } finally {
    nameCs?.delete?.(); logoCs?.delete?.();
  }
}
