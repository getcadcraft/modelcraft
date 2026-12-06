/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: Error.message text for developers and Node tests; the dialog shows the keyed sentence gridbin.err.<code> chosen by e.code */
/**
 * grid-bin-solid.js — Grid bin and baseplate (0.13 MW.102): storage bins and baseplates on a 42 mm grid, each as a closed
 * solid. DOM-free, no imports; lengths in millimetres, z up, a bin's bottom on z = 0, centred on the origin; a baseplate piece
 * sits in plate coordinates (the plate's front-left corner at 0, 0).
 *
 * The sizes are written out once in GRID (they were put down from the published description of the grid; untested on a
 * print). Every shape is a ring skin (the same number of points at every level) and the pieces are joined or cut with the
 * app's own boolean, passed in: o.join(listOfTriLists) → union, o.cut(keepTris, cutterTris) → keepTris minus the cutters
 * (print-solid.js booleanTris), so this file stays free of imports.
 *
 *   GRID, cleanFit(untrusted)           the table, and clamped copies of the fit values
 *   footRing(level, fit) / socketRing(level, fit)   the outline of a foot / a baseplate socket at each level
 *   footHalf(h, fit) / socketHalf(g, fit) / lipHalf(q, fit)   half widths of a cell at a height (for the fit check)
 *   binSolid(o)                          → {tris, stats}   kind 'bin' | 'open'
 *   baseplateSolids(o)                   → [{tris, stats, at, index}]
 *   Refusals throw an Error with .code: wall, compartment, height, floor, holes, size, cut, bed, tabs, units, margin
 */
export const MAX_TRIS = 100000;   // = SOLID_MAX_TRIS in print-solid.js
export const GROUP_MAX_TRIS = 8000;   // as picture-solid.js: above it the result goes straight to a mesh
export const MAX_BIN_UNITS = 8;       // a bin up to 8 × 8 units is about 70 000 triangles with all the holes
export const MAX_PLATE_UNITS = 12;    // the triangle limit is checked on each piece

/** The grid, in millimetres. All named; nothing else in this file or the window holds a size of the grid. */
export const GRID = {
  pitch: 42, unit: 7, clearance: 0.25,
  binR: 3.75, plateR: 4.0,
  // foot of a bin from the bottom up: chamfer, straight, chamfer (45° chamfers: each steps in by its height)
  foot: { c1: 0.8, s: 1.8, c2: 2.15 },
  // socket of a baseplate cell, same order; 42 across at the top
  socket: { c1: 0.7, s: 1.8, c2: 2.15 },
  // stacking lip on a bin's rim: the same shape as the socket, the top chamfer 1.9
  lip: { c1: 0.7, s: 1.8, c2: 1.9 },
  holeSpacing: 13, magnetD: 6.5, magnetH: 2.4, screwD: 3.0, screwH: 6.0,
  // starting values of ours
  wall: 1.2, divider: 1.2, floor: 7.0, scoopMax: 12, shelfDepth: 12, margin: 0, plateFloor: 3.4, tabGap: 0.15,
  // limits of ours
  seat: 0.1, stackSeat: 0.1,
  minWall: 0.4, minHoleMaterial: 0.6, lipEdge: 0.4, rib: 0.4, tabDepth: 1.6, tabHeight: 2.0, tabNeck: 3.0, tabEnd: 5.0,
};
const G = GRID;
const FOOT_H = G.foot.c1 + G.foot.s + G.foot.c2;       // 4.75
const SOCKET_H = G.socket.c1 + G.socket.s + G.socket.c2;   // 4.65
const LIP_H = G.lip.c1 + G.lip.s + G.lip.c2;           // 4.4
export const FOOT_HEIGHT = FOOT_H, SOCKET_HEIGHT = SOCKET_H, LIP_HEIGHT = LIP_H;
const QN = 5, HOLE_SIDES = 24;

const refuse = (code, msg, extra = {}) => Object.assign(new Error(msg), { code }, extra);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null && v !== undefined ? Number(v) : d);

/** Clamped copies of the values a person may type over on the Fit page. */
export function cleanFit(u = {}) {
  const x = u && typeof u === 'object' ? u : {};
  return {
    clearance: clamp(num(x.clearance, G.clearance), 0, 1),
    magnetD: clamp(num(x.magnetD, G.magnetD), 2, 12),
    magnetH: clamp(num(x.magnetH, G.magnetH), 0.5, 6),
    screwD: clamp(num(x.screwD, G.screwD), 1.5, 6),
    screwH: clamp(num(x.screwH, G.screwH), 1, 12),
  };
}

/* ---------- rings and skins ---------- */
/** A rounded rectangle outline, counter-clockwise from above: QN + 1 points on every corner that has a radius (4 × 6 = 24). */
export function ringPts(cx, cy, hw, hd, rad) {
  const rs = Array.isArray(rad) ? rad : [rad, rad, rad, rad];
  const out = [], corners = [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]];
  corners.forEach(([sx, sy, a0], k) => {
    const r = Math.min(rs[k], hw, hd);
    if (r < 1e-9) { out.push([cx + sx * hw, cy + sy * hd]); return; }
    const ox = cx + sx * (hw - r), oy = cy + sy * (hd - r);
    for (let j = 0; j <= QN; j++) { const a = (a0 + (90 * j) / QN) * Math.PI / 180; out.push([ox + r * Math.cos(a), oy + r * Math.sin(a)]); }
  });
  return out;
}
const circlePts = (cx, cy, r) => Array.from({ length: HOLE_SIDES }, (_, j) => { const a = (j / HOLE_SIDES) * Math.PI * 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });

/** Closed skin through rings [[z, pts]…] (bottom first, the same number of points, counter-clockwise, convex enough for a fan cap). */
export function loft(rings) {
  const tris = [], n = rings[0][1].length;
  const P = (r, j) => [r[1][j % n][0], r[1][j % n][1], r[0]];
  const cen = (r) => { let x = 0, y = 0; for (const p of r[1]) { x += p[0]; y += p[1]; } return [x / n, y / n, r[0]]; };
  const same = (a, b) => a[0] === b[0] && a[1].every((p, j) => p[0] === b[1][j][0] && p[1] === b[1][j][1]);
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    if (same(a, b)) continue;
    for (let j = 0; j < n; j++) {
      const p = P(a, j), q = P(a, j + 1), r = P(b, j + 1), s = P(b, j);
      if (a[0] === b[0] && a[1][j][0] === b[1][j][0] && a[1][j][1] === b[1][j][1]) { tris.push([p, q, r]); continue; }
      tris.push([p, q, r], [p, r, s]);
    }
  }
  const c0 = cen(rings[0]), c1 = cen(rings[rings.length - 1]);
  for (let j = 0; j < n; j++) { tris.push([c0, P(rings[0], j + 1), P(rings[0], j)]); tris.push([c1, P(rings[rings.length - 1], j), P(rings[rings.length - 1], j + 1)]); }
  return tris;
}

/** A polygon in the (y, z) plane (counter-clockwise, a fan from its first point must stay inside), run along x from x0 to x1. */
function prismYZ(poly, x0, x1) {
  const tris = [], n = poly.length, A = (x, p) => [x, p[0], p[1]];
  for (let i = 1; i < n - 1; i++) {
    tris.push([A(x1, poly[0]), A(x1, poly[i]), A(x1, poly[i + 1])]);
    tris.push([A(x0, poly[0]), A(x0, poly[i + 1]), A(x0, poly[i])]);
  }
  for (let i = 0; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n];
    tris.push([A(x0, p), A(x0, q), A(x1, q)], [A(x0, p), A(x1, q), A(x1, p)]);
  }
  return tris;
}

export function volume(tris) {
  let v = 0;
  for (const [a, b, c] of tris) v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  return v;
}
export function extent(tris) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  return { lo, hi, width: hi[0] - lo[0], depth: hi[1] - lo[1], height: hi[2] - lo[2] };
}
const statsOf = (tris, extra = {}) => { const e = extent(tris); return { width: e.width, depth: e.depth, height: e.height, size: [e.width, e.depth, e.height], lo: e.lo, hi: e.hi, triangles: tris.length, volume: volume(tris) / 1000, pieces: 1, ...extra }; };
const need = (o, name) => { if (typeof o[name] !== 'function') throw refuse('cut', 'the solid library is needed for this'); return o[name]; };

/* ---------- the cell profiles ---------- */
/** Half width and corner radius of a foot at height h (0 … 4.75), clearance c. */
export function footHalf(h, fit = cleanFit()) {
  const top = G.pitch / 2 - fit.clearance, f = G.foot;
  const drop = h <= f.c1 ? (f.c1 - h) + f.c2 : h <= f.c1 + f.s ? f.c2 : Math.max(0, FOOT_H - h);
  return top - drop;
}
/** The four levels of a foot, bottom first: [z, half width, radius]. */
export function footLevels(fit = cleanFit()) {
  const f = G.foot, zs = [0, f.c1, f.c1 + f.s, FOOT_H];
  return zs.map((z) => { const hw = footHalf(z, fit); return [z, hw, Math.max(0.3, hw - (G.pitch / 2 - fit.clearance - G.binR))]; });
}
/** A foot's outline at a level 0…3, centred on cx, cy. */
export function footRing(level, fit = cleanFit(), cx = 0, cy = 0) {
  const [z, hw, r] = footLevels(fit)[level];
  return [z, ringPts(cx, cy, hw, hw, r)];
}
/** Half width of a baseplate socket at height g above its bottom (0 … 4.65). */
export function socketHalf(g) {
  const s = G.socket, top = G.pitch / 2;
  const drop = g <= s.c1 ? (s.c1 - g) + s.c2 : g <= s.c1 + s.s ? s.c2 : Math.max(0, SOCKET_H - g);
  return top - drop;
}
/** The levels of a socket, bottom first: [g, half width, radius]. */
export function socketLevels() {
  const s = G.socket, gs = [0, s.c1, s.c1 + s.s, SOCKET_H];
  return gs.map((g) => { const hw = socketHalf(g); return [g, hw, hw - (G.pitch / 2 - G.plateR)]; });
}
export function socketRing(level, cx = 0, cy = 0) {
  const [g, hw, r] = socketLevels()[level];
  return [g, ringPts(cx, cy, hw, hw, r)];
}
/** Half width of the opening of a bin's stacking lip at height q above the rim's base (0 … 4.4): the socket's own profile, but
 *  never leaving the lip thinner than GRID.lipEdge at the rim. */
export function lipHalf(q, fit = cleanFit()) {
  return Math.min(socketHalf(clamp(q, 0, SOCKET_H)), G.pitch / 2 - fit.clearance - G.lipEdge);
}
/** The horizontal clearance between a foot and a socket (seated GRID.seat below the plate's bottom) or a lip (seated
 *  GRID.stackSeat above the rim's base) at every level of the foot; `q` is the level on the lip (only up to 4.4 counts). */
export function fitClearances(fit = cleanFit(), kind = 'socket') {
  const out = [];
  for (let k = 0; k <= 95; k++) {
    const h = (k / 95) * FOOT_H;
    if (kind === 'socket') out.push({ h, c: socketHalf(clamp(h - G.seat, 0, SOCKET_H)) - footHalf(h, fit) });
    else if (h + G.stackSeat <= LIP_H + 1e-9) out.push({ h, c: lipHalf(h + G.stackSeat, fit) - footHalf(h, fit), q: h + G.stackSeat });
  }
  return out;
}

const ints = (v, lo, hi, what) => { const n = Math.round(num(v, NaN)); if (!Number.isFinite(n) || n < lo || n > hi) throw refuse('units', what + ' must be ' + lo + ' to ' + hi, { min: lo, max: hi, what }); return n; };

/* ---------- a bin ---------- */
export function binSolid(o = {}) {
  const fit = cleanFit(o.fit), join = need(o, 'join'), cut = need(o, 'cut');
  const kind = o.kind === 'open' ? 'open' : 'bin';
  const U = ints(o.u ?? 1, 1, MAX_BIN_UNITS, 'width'), V = ints(o.v ?? 1, 1, MAX_BIN_UNITS, 'depth');
  const wall = num(o.wall, G.wall), div = num(o.divider, G.divider), floor = num(o.floor, G.floor);
  const nx = ints(o.nx ?? 1, 1, 12, 'compartments'), ny = ints(o.ny ?? 1, 1, 12, 'compartments');
  const holes = ['none', 'magnet', 'screw', 'both'].includes(o.holes) ? o.holes : 'none';
  const lip = kind === 'bin' && o.lip !== false, scoop = kind === 'bin' && !!o.scoop, shelf = kind === 'bin' && !!o.shelf;
  const nUnits = kind === 'bin' ? ints(o.n ?? 3, 1, 20, 'height') : 0;
  const H = kind === 'bin' ? nUnits * G.unit : num(o.height, 30);
  if (!(wall >= G.minWall)) throw refuse('wall', 'wall under ' + G.minWall, { min: G.minWall });
  if (kind === 'bin' && (nx * ny > 1) && !(div >= G.minWall)) throw refuse('wall', 'divider under ' + G.minWall, { min: G.minWall });
  if (kind === 'open' && (nx > 1 || ny > 1)) throw refuse('compartment', 'an open box has no dividers');
  if (!(floor >= FOOT_H + 0.6) || floor > 40) throw refuse('floor', 'floor under ' + (FOOT_H + 0.6), { min: FOOT_H + 0.6 });
  if (kind === 'open' && !(H >= floor + 1)) throw refuse('height', 'height under floor + 1', { min: floor + 1 });
  if (kind === 'open' && H > 300) throw refuse('height', 'height over 300', { max: 300 });
  if (kind === 'bin' && nUnits < 2 && lip && scoop) throw refuse('height', 'a lip and a scoop need 2 units or more', { min: 2 });
  if (kind === 'bin' && nUnits < 2 && nx * ny > 1) throw refuse('height', 'compartments need 2 units or more', { min: 2 });
  const hasCavity = H - floor >= 0.5;
  if (!hasCavity && !lip) throw refuse('height', 'too low for a hollow', { min: floor + 0.5 });
  const W = G.pitch * U - 2 * fit.clearance, D = G.pitch * V - 2 * fit.clearance;
  const cw = (W - 2 * wall - (nx - 1) * div) / nx, cd = (D - 2 * wall - (ny - 1) * div) / ny;
  if (cw < 2 * wall || cd < 2 * wall) throw refuse('compartment', 'a compartment thinner than twice the wall', { min: 2 * wall });
  const deep = holes === 'none' ? 0 : holes === 'magnet' ? fit.magnetH : holes === 'screw' ? fit.screwH : Math.max(fit.magnetH, fit.screwH);
  if (holes !== 'none' && floor - deep < G.minHoleMaterial) throw refuse('holes', 'holes leave under ' + G.minHoleMaterial + ' of material', { min: G.minHoleMaterial, max: floor - G.minHoleMaterial });
  if (holes !== 'none' && (holes === 'magnet' || holes === 'both') && fit.magnetD > G.pitch / 2 - G.holeSpacing - 1) throw refuse('holes', 'the magnet hole does not fit in the foot');

  // one foot under each unit, then the body
  const feet = [];
  const topHalf = G.pitch / 2 - fit.clearance;
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const cx = (i - (U - 1) / 2) * G.pitch, cy = (j - (V - 1) / 2) * G.pitch;
    feet.push(loft(footLevels(fit).map(([z, hw, r]) => [z, ringPts(cx, cy, hw, hw, r)])));
  }
  const top = H + (lip ? LIP_H : 0), rO = G.binR;
  const body = loft([[FOOT_H, ringPts(0, 0, W / 2, D / 2, rO)], [top, ringPts(0, 0, W / 2, D / 2, rO)]]);
  let tris = join([...feet, body]);

  // the opening of the lip (cut first: nothing is under it yet), then the compartments
  if (lip) {
    const l = G.lip, outer = topHalf;
    const qStar = l.c1 + l.s + (outer - G.lipEdge - socketHalf(l.c1 + l.s));   // where the lip has thinned to its edge
    const qs = [0, l.c1, l.c1 + l.s, ...(qStar > l.c1 + l.s + 1e-6 && qStar < LIP_H - 1e-6 ? [qStar] : []), LIP_H];
    const rings = qs.map((q) => {
      const d = outer - lipHalf(q, fit);   // the lip is never thinner than GRID.lipEdge (lipHalf) and follows the socket's profile
      return [H + q, ringPts(0, 0, W / 2 - d, D / 2 - d, Math.max(0.5, rO - d))];
    });
    const last = rings[rings.length - 1];
    rings.push([last[0] + 1, last[1]]);
    tris = cut(tris, loft(rings));
  }
  const cutters = [];
  const xl0 = -W / 2 + wall, yl0 = -D / 2 + wall;
  const rc = Math.min(1.5, cw / 2 - 0.01, cd / 2 - 0.01);
  if (hasCavity) {
    for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
      const xl = xl0 + ix * (cw + div), yl = yl0 + iy * (cd + div);
      const zt = lip ? H : H + 1;
      cutters.push(loft([[floor, ringPts(xl + cw / 2, yl + cd / 2, cw / 2, cd / 2, rc)], [zt, ringPts(xl + cw / 2, yl + cd / 2, cw / 2, cd / 2, rc)]]));
    }
    tris = cut(tris, cutters.flat());
  }
  // scoop and label shelf: fill added after the cut, overlapping the walls so the union is clean
  const fills = [];
  if (hasCavity && (scoop || shelf)) {
    const inner = H - floor, R = clamp(Math.min(G.scoopMax, inner / 2), 1, cd / 2);
    const d = Math.min(G.shelfDepth, Math.max(2, inner - 1), cd * 0.6);
    for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
      const xl = xl0 + ix * (cw + div), yl = yl0 + iy * (cd + div), yr = yl + cd;
      if (scoop) {
        const poly = [[yl - 0.2, floor - 0.2], [yl + R, floor - 0.2], [yl + R, floor]];
        for (let k = 1; k < 10; k++) { const a = (-90 - 90 * k / 10) * Math.PI / 180; poly.push([yl + R + R * Math.cos(a), floor + R + R * Math.sin(a)]); }
        poly.push([yl, floor + R], [yl - 0.2, floor + R]);
        fills.push(prismYZ(poly, xl - 0.2, xl + cw + 0.2));
      }
      if (shelf && iy === ny - 1) fills.push(prismYZ([[yr - d, H], [yr + 0.2, H - d - 0.2], [yr + 0.2, H]], xl - 0.2, xl + cw + 0.2));
    }
    if (fills.length) tris = join([tris, ...fills]);
  }
  // holes from below, one stepped skin each (all apart from each other, so one cut)
  if (holes !== 'none') {
    const hs = [];
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
      const cx = (i - (U - 1) / 2) * G.pitch, cy = (j - (V - 1) / 2) * G.pitch;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) hs.push(holeSkin(cx + sx * G.holeSpacing, cy + sy * G.holeSpacing, -1, holes, fit, 0));
    }
    tris = cut(tris, hs.flat());
  }
  if (tris.length > MAX_TRIS) throw refuse('size', 'this makes ' + tris.length + ' triangles, more than ' + MAX_TRIS + ' allowed', { triangles: tris.length });
  return { tris, stats: statsOf(tris, { kind, units: [U, V], inside: [cw, cd], lipOn: lip, holes: holes === 'none' ? 0 : 4 * U * V }) };
}

/** A hole going up from z0: magnet (wide, magnetH deep), screw (narrow, screwH deep) or both stepped; `base` = the z the depth
 *  is counted from (0 on a bin's bottom, the floor of a plate's sockets).  Counted downward for plates (dir −1). */
function holeSkin(x, y, z0, kind, fit, base) {
  const rm = fit.magnetD / 2, rs = fit.screwD / 2;
  if (kind === 'magnet') return loft([[z0, circlePts(x, y, rm)], [base + fit.magnetH, circlePts(x, y, rm)]]);
  if (kind === 'screw') return loft([[z0, circlePts(x, y, rs)], [base + fit.screwH, circlePts(x, y, rs)]]);
  const zm = base + fit.magnetH, zs = base + fit.screwH;
  if (zs <= zm) return loft([[z0, circlePts(x, y, rm)], [zm, circlePts(x, y, rm)]]);
  // the magnet's wide hole at the bottom, the screw's narrow one carrying on above it
  return loft([[z0, circlePts(x, y, rm)], [zm, circlePts(x, y, rm)], [zm, circlePts(x, y, rs)], [zs, circlePts(x, y, rs)]]);
}

/* ---------- a baseplate ---------- */
/** The cells of one axis split to fit the bed: [[first cell, count]…] (the fewest pieces). */
export function splitCells(total, mLo, mHi, bed, tabs) {
  if (!bed) return [[0, total]];
  const P = G.pitch;
  for (let k = 1; k <= total; k++) {
    const caps = [];
    for (let i = 0; i < k; i++) {
      const m = (i === 0 ? mLo : 0) + (i === k - 1 ? mHi : 0), allow = tabs && i < k - 1 ? G.tabDepth : 0;
      caps.push(Math.floor((bed - m - allow) / P + 1e-9));
    }
    if (caps.some((c) => c < 1)) continue;
    let rest = total; const out = []; let at = 0;
    for (let i = 0; i < k; i++) { const c = Math.min(caps[i], Math.ceil(rest / (k - i))); out.push([at, c]); at += c; rest -= c; }
    if (rest === 0) return out;
  }
  throw refuse('bed', 'the bed is too small for a piece of one unit', { min: P + (tabs ? G.tabDepth : 0) });
}

const marginOf = (m) => {
  const v = typeof m === 'number' ? { l: m, r: m, f: m, b: m } : { l: num(m?.l, 0), r: num(m?.r, 0), f: num(m?.f, 0), b: num(m?.b, 0) };
  for (const k of Object.keys(v)) if (!(v[k] >= 0 && v[k] <= 30)) throw refuse('margin', 'a margin must be 0 to 30', { min: 0, max: 30 });
  return v;
};

export function baseplateSolids(o = {}) {
  const fit = cleanFit(o.fit), join = need(o, 'join'), cut = need(o, 'cut');
  const U = ints(o.u ?? 3, 1, MAX_PLATE_UNITS, 'width'), V = ints(o.v ?? 2, 1, MAX_PLATE_UNITS, 'depth');
  const M = marginOf(o.margin ?? G.margin);
  const F = num(o.floor, 0), holes = ['none', 'magnet', 'screw', 'both'].includes(o.holes) ? o.holes : 'none';
  const gap = clamp(num(o.tabGap, G.tabGap), 0.05, 0.6);
  if (F < 0 || F > 12) throw refuse('floor', 'floor must be 0 to 12', { min: 0, max: 12 });
  if (F === 0 && holes !== 'none') throw refuse('holes', 'holes need a floor under the sockets');
  if (F > 0 && F < 0.8) throw refuse('floor', 'floor under 0.8', { min: 0.8 });
  if (holes === 'magnet' || holes === 'both') if (F - fit.magnetH < G.minHoleMaterial) throw refuse('holes', 'holes leave under ' + G.minHoleMaterial + ' of material', { min: G.minHoleMaterial, max: F - G.minHoleMaterial });
  if (holes !== 'none' && fit.magnetD > G.pitch / 2 - G.holeSpacing - 1 && holes !== 'screw') throw refuse('holes', 'the magnet hole does not fit in the cell');
  const bed = o.bed && o.bed.w > 0 ? o.bed : null;
  const tabs = !!o.tabs;
  const xs = splitCells(U, M.l, M.r, bed ? bed.w : 0, tabs), ys = splitCells(V, M.f, M.b, bed ? bed.d : 0, tabs);
  const P = G.pitch, Z = F + SOCKET_H, out = [];
  // tab material check: the rib between two cells at the tab's end must leave an edge
  const ribAtTab = P / 2 - socketHalf(G.tabHeight) - (G.tabDepth + gap);
  if (tabs && (xs.length > 1 || ys.length > 1) && !(ribAtTab >= 0.3)) throw refuse('tabs', 'tabs need the floor or a wider rib', { min: 0.3 });
  const sockLv = socketLevels();
  const cellCut = (cx, cy) => {
    const rings = [];
    if (F === 0) rings.push([-1, ringPts(cx, cy, sockLv[0][1], sockLv[0][1], sockLv[0][2])]);
    const pick = (g, hw, r) => [F + g, ringPts(cx, cy, hw, hw, r)];
    const lim = P / 2 - G.rib / 2;   // the sockets stop short of the pitch so a rib is left between them
    for (const [g, hw, r] of sockLv.slice(0, 3)) rings.push(pick(g, hw, r));
    const gc = G.socket.c1 + G.socket.s + (lim - socketHalf(G.socket.c1 + G.socket.s));
    const rl = lim - (P / 2 - G.plateR);
    rings.push(pick(gc, lim, rl), pick(SOCKET_H, lim, rl), pick(SOCKET_H + 1, lim, rl));
    return loft(rings);
  };
  const dove = (cx, cy, dir, grow, z0, z1, along) => {
    // plan trapezoid from the cut line (at 0) out to depth, neck narrow at the line, wide at the end
    const dep = G.tabDepth + grow, nk = G.tabNeck / 2 + grow, en = G.tabEnd / 2 + grow, back = 0.3 + (grow ? 0.3 : 0);
    const pts = [[-back, -nk], [0, -nk], [dep, -en], [dep, en], [0, nk], [-back, nk]];
    // counter-clockwise needs (x increasing along the bottom edge): reorder to a convex hull walk
    const poly = [[-back, -nk], [0, -nk], [dep, -en], [dep, en], [0, nk], [-back, nk]];
    const map = (p) => (along === 'x' ? [cx + dir * p[0], cy + p[1]] : [cx + p[1], cy + dir * p[0]]);
    let ring = poly.map(map);
    // orientation: make it counter-clockwise
    let a = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; }
    if (a < 0) ring = ring.reverse();
    void pts;
    return loft([[z0, ring], [z1, ring]]);
  };
  for (let iy = 0; iy < ys.length; iy++) for (let ix = 0; ix < xs.length; ix++) {
    const [i0, ni] = xs[ix], [j0, nj] = ys[iy];
    const xlo = i0 === 0 ? 0 : M.l + P * i0, xhi = i0 + ni === U ? M.l + P * U + M.r : M.l + P * (i0 + ni);
    const ylo = j0 === 0 ? 0 : M.f + P * j0, yhi = j0 + nj === V ? M.f + P * V + M.b : M.f + P * (j0 + nj);
    const rad = [(i0 + ni === U && j0 + nj === V) ? G.plateR : 0, (i0 === 0 && j0 + nj === V) ? G.plateR : 0, (i0 === 0 && j0 === 0) ? G.plateR : 0, (i0 + ni === U && j0 === 0) ? G.plateR : 0];
    const ring = ringPts((xlo + xhi) / 2, (ylo + yhi) / 2, (xhi - xlo) / 2, (yhi - ylo) / 2, rad);
    let tris = loft([[0, ring], [Z, ring]]);
    const cuts = [];
    for (let i = i0; i < i0 + ni; i++) for (let j = j0; j < j0 + nj; j++) cuts.push(cellCut(M.l + P * (i + 0.5), M.f + P * (j + 0.5)));
    tris = cut(tris, cuts.flat());
    if (holes !== 'none') {
      const hs = [];
      for (let i = i0; i < i0 + ni; i++) for (let j = j0; j < j0 + nj; j++) {
        const cx = M.l + P * (i + 0.5), cy = M.f + P * (j + 0.5);
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) hs.push(plateHole(cx + sx * G.holeSpacing, cy + sy * G.holeSpacing, holes, fit, F));
      }
      tris = cut(tris, hs.flat());
    }
    // tabs: this piece carries tabs on its +x and +y cut, and sockets on its −x and −y cut
    const tabsOn = [], sockets = [];
    if (tabs) {
      const th = G.tabHeight;
      if (ix < xs.length - 1) for (let j = j0; j < j0 + nj; j++) tabsOn.push(dove(xhi, M.f + P * (j + 0.5), 1, 0, 0, th, 'x'));
      if (iy < ys.length - 1) for (let i = i0; i < i0 + ni; i++) tabsOn.push(dove(M.l + P * (i + 0.5), yhi, 1, 0, 0, th, 'y'));
      if (ix > 0) for (let j = j0; j < j0 + nj; j++) sockets.push(dove(xlo, M.f + P * (j + 0.5), 1, gap, -0.5, th + gap, 'x'));
      if (iy > 0) for (let i = i0; i < i0 + ni; i++) sockets.push(dove(M.l + P * (i + 0.5), ylo, 1, gap, -0.5, th + gap, 'y'));
    }
    if (sockets.length) tris = cut(tris, sockets.flat());
    if (tabsOn.length) tris = join([tris, ...tabsOn]);
    if (tris.length > MAX_TRIS) throw refuse('size', 'a piece makes ' + tris.length + ' triangles, more than ' + MAX_TRIS + ' allowed', { triangles: tris.length });
    out.push({ tris, at: [xlo, ylo], index: [ix, iy], cells: [ni, nj], stats: statsOf(tris, { cells: [ni, nj] }) });
  }
  for (const p of out) p.stats.pieces = out.length;
  return out;
}

/** A hole in a plate: magnet holes go down from the socket's floor, a screw hole goes through when it is as deep as the floor. */
function plateHole(x, y, kind, fit, F) {
  const rm = fit.magnetD / 2, rs = fit.screwD / 2, up = F + 0.3;
  const screwThrough = fit.screwH >= F;
  const sz = screwThrough ? -1 : F - fit.screwH;
  if (kind === 'magnet') return loft([[F - fit.magnetH, circlePts(x, y, rm)], [up, circlePts(x, y, rm)]]);
  if (kind === 'screw') return loft([[sz, circlePts(x, y, rs)], [up, circlePts(x, y, rs)]]);
  const zm = F - fit.magnetH;
  if (sz >= zm) return loft([[zm, circlePts(x, y, rm)], [up, circlePts(x, y, rm)]]);
  return loft([[sz, circlePts(x, y, rs)], [zm, circlePts(x, y, rs)], [zm, circlePts(x, y, rm)], [up, circlePts(x, y, rm)]]);
}
