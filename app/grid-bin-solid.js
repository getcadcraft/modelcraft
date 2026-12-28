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
 *   binSolid(o)                          → {tris, stats}   kind 'bin' | 'open'; o.label 'none' | 'shelf' | 'slot-front' | 'slot-back'
 *                                           (a slot adds stats.slot: the size a label plate must have and where it sits)
 *                                           o.label also 'pocket-front' | 'pocket-back': a recess in the outside of that wall with a
 *                                           pad behind it, for one label plate (stats.pocket), read while bins stand stacked
 *                                           o.label also 'wedge-front' | '-back' | '-left' | '-right' with o.wedgeAngle (30 to 60 from
 *                                           upright): a sloped holder outside that wall, its slot open at the top (stats.wedge)
 *   binSolid o.scoops = {front, back, left, right} and o.scoopR (mm, 0 = automatic): finger scoops on those sides of every
 *                                           compartment (o.scoop = true alone is the front one); stats.scoop = {r, asked} when cut
 *   evenLayout / joinCells / splitCell / resizeLayout / layoutRects   compartments drawn from above (MW.679): a grid of small
 *                                           cells, {cols, rows, cells: rows × cols of compartment ids, the first row at the back}
 *   dividers where you want them (MW.1705): a layout may carry xs (cols − 1) and ys (rows − 1), each a rising list of shares of
 *                                           the inner width / depth where a divider's middle stands, xs from the left, ys from the
 *                                           BACK (in row order); absent = even. dividerCentres / moveDivider / lineHidden / equalDividers
 *   binSolid o.ridge = {front, back, left, right}: a pull ridge's height in mm on the outside of a wall (0 or absent = none),
 *                                           stats.ridges [{side, h, out, len, z0}]; front is −y, left is −x
 *   labelWords(text)                     the names typed for the labels, one label each, '|' starting a second line
 *   labelSolid(o)                        → {tris, stats}   a label plate for stats.slot with raised or cut letters
 *   baseplateSolids(o)                   → [{tris, stats, at, index}]
 *   Refusals throw an Error with .code: wall, compartment, height, floor, holes, size, cut, bed, tabs, units, margin, slot, labels, shape,
 *   pocket, ridge, scoop, wedge
 */
export const MAX_TRIS = 100000;   // = SOLID_MAX_TRIS in print-solid.js
export const GROUP_MAX_TRIS = 8000;   // as picture-solid.js: above it the result goes straight to a mesh
export const MAX_BIN_UNITS = 8;       // a bin up to 8 × 8 units is about 70 000 triangles with all the holes
export const MAX_PLATE_UNITS = 12;    // the triangle limit is checked on each piece
export const MAX_LAYOUT_CELLS = 12;   // a drawn layout has 1 to 12 small cells each way, as the even compartments do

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
  // label slot and label plate (ours): plate thickness, its play in the slot, the slot's side walls and the lips over the plate
  labelT: 1.2, labelGap: 0.2, slotDepth: 12, slotRail: 1.6, slotOver: 1.0, slotLip: 0.8, slotBase: 0.6,
  slotMinD: 6, slotMinW: 10,
  // label pocket in the outside of the front or back wall (ours): its floor above the top of the foot, its widest, the least
  // plate height, the room left to each end of the inside of the wall, the least material behind it
  pocketBase: 1.0, pocketMaxW: 80, pocketMinH: 6, pocketSide: 4, pocketBack: 0.8,
  // pull ridge on the outside of a wall (ours): where it starts above the top of the foot, how far it stands out, its heights,
  // how far it stops short of the corner rounding, its least upright face, the least straight wall it goes on, the room to the rim
  ridgeBase: 1.0, ridgeOut: 3.0, ridgeMin: 2, ridgeMax: 15, ridgeEnd: 1.0, ridgeFace: 1.0, ridgeWall: 10, ridgeRim: 1.0,
  // sloped label holder outside a wall (ours): how thick at its top, the floor wall under the plate, its angle from upright,
  // how far past the top end the slot's cutter runs; the slot itself has the sizes of the label slot above
  wedgeTop: 2.2, wedgeFoot: 1.2, wedgeMin: 30, wedgeMax: 60, wedgeAngle: 45, wedgeOver: 6,
  // the same holder with the slot open at one end (ours): how far down the face the plate starts (the upper rail), the most
  // the retaining bump stands up (never more than the plate's play), its width along the slot and its distance from the open end
  sideTop: 1.0, sideBump: 0.3, sideBumpW: 1.6, sideBumpIn: 3.0,
  letterH: 6, letterRise: 0.6, letterMin: 2.5, maxLabels: 24,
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
    labelGap: clamp(num(x.labelGap, G.labelGap), 0.05, 0.6),
    ridgeOut: clamp(num(x.ridgeOut, G.ridgeOut), 1, 6),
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

/** A polygon in the (x, z) plane (counter-clockwise, a fan from its first point must stay inside), run along y from y0 to y1. */
function prismXZ(poly, y0, y1) {
  const tris = [], n = poly.length, A = (y, p) => [p[0], y, p[1]];
  for (let i = 1; i < n - 1; i++) {
    tris.push([A(y0, poly[0]), A(y0, poly[i]), A(y0, poly[i + 1])]);
    tris.push([A(y1, poly[0]), A(y1, poly[i + 1]), A(y1, poly[i])]);
  }
  for (let i = 0; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n];
    tris.push([A(y0, p), A(y1, p), A(y1, q)], [A(y0, p), A(y1, q), A(y0, q)]);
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

/* ---------- compartments drawn from above (MW.679) ----------
 * A layout is {cols, rows, cells}: cells[r][c] is the id of the compartment that owns that small cell; row 0 is the BACK of the
 * bin (the top of the drawing), column 0 the left. Every id has to fill a rectangle. The ids are renumbered 0, 1, 2 … in
 * reading order after every change, so compartment 1 is the back left one. */
const count = (v, what) => ints(v, 1, MAX_LAYOUT_CELLS, what);
const renumber = (cells) => { const map = new Map(); return cells.map((row) => row.map((id) => { if (!map.has(id)) map.set(id, map.size); return map.get(id); })); };

/** Every cell its own compartment: the same as even compartments cols across and rows along. */
export function evenLayout(cols, rows) {
  const C = count(cols, 'cols'), R = count(rows, 'rows');
  return { cols: C, rows: R, cells: Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => r * C + c)) };
}

/** The compartments of a layout, back left first: [{id, c0, c1, r0, r1}] (cells, ends included). Refuses 'units' for a grid
 *  out of range and 'shape' for a table of the wrong size or a compartment that is not a rectangle. */
export function layoutRects(layout) {
  const C = count(layout?.cols, 'cols'), R = count(layout?.rows, 'rows'), cells = layout.cells;
  if (!Array.isArray(cells) || cells.length !== R || cells.some((row) => !Array.isArray(row) || row.length !== C || row.some((v) => !Number.isInteger(v)))) throw refuse('shape', 'the layout table does not match its grid');
  const by = new Map();
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const id = cells[r][c], q = by.get(id);
    if (!q) by.set(id, { id, c0: c, c1: c, r0: r, r1: r, n: 1 });
    else { q.c0 = Math.min(q.c0, c); q.c1 = Math.max(q.c1, c); q.r1 = r; q.n++; }
  }
  const out = [...by.values()];
  if (out.some((q) => q.n !== (q.c1 - q.c0 + 1) * (q.r1 - q.r0 + 1))) throw refuse('shape', 'a compartment that is not a rectangle');
  checkShares(layout.xs, C); checkShares(layout.ys, R);
  return out.map(({ n, ...q }) => q);
}

/* ---------- dividers where you want them (MW.1705) ---------- */
/** A list of divider shares for n cells: absent, or n − 1 numbers between 0 and 1, rising. */
function checkShares(list, n) {
  if (list === undefined || list === null) return;
  if (!Array.isArray(list) || list.length !== n - 1 || list.some((v, i) => !(Number.isFinite(v) && v > 0 && v < 1 && (i === 0 || v > list[i - 1])))) throw refuse('shape', 'divider places that do not match the grid');
}
/** The middle of each of the n − 1 dividers, measured from the low inside face (left, or back) of an inside `span` wide. */
export function dividerCentres(list, n, span, div) {
  if (list) return list.map((v) => v * span);
  const cell = (span - (n - 1) * div) / n;
  return Array.from({ length: n - 1 }, (_, i) => (i + 1) * (cell + div) - div / 2);
}
/** Each cell's two faces [from, to], measured from the low inside face. */
export function cellSpans(list, n, span, div) {
  const c = dividerCentres(list, n, span, div);
  return Array.from({ length: n }, (_, i) => [i ? c[i - 1] + div / 2 : 0, i < n - 1 ? c[i] - div / 2 : span]);
}
/**
 * Put divider i of axis 'x' (from the left) or 'y' (from the back) with its middle at `pos` mm on an inside `span` wide. The
 * other dividers stay; no cell gets narrower than `min`, so dividers never cross. → {layout, pos, limit: 'low' | 'high' | null}
 * (limit: the asked place was past it and pos is that limit). The layout given is not changed.
 */
export function moveDivider(layout, axis, i, pos, span, div, min) {
  const key = axis === 'y' ? 'ys' : 'xs', n = axis === 'y' ? layout.rows : layout.cols;
  if (!(i >= 0 && i < n - 1) || !Number.isFinite(pos)) return { layout, pos: null, limit: null };
  const c = dividerCentres(layout[key], n, span, div), room = min + 1e-7;   // a hair over, so the limit itself still builds
  const lo = (i ? c[i - 1] + div / 2 : 0) + room + div / 2, hi = (i < n - 2 ? c[i + 1] - div / 2 : span) - room - div / 2;
  if (lo > hi) return { layout, pos: c[i], limit: 'low' };   // no room on either side of this line: it stays
  const at = clamp(pos, lo, hi), limit = pos < lo - 1e-6 ? 'low' : pos > hi + 1e-6 ? 'high' : null;
  const list = layout[key] ? [...layout[key]] : c.map((v) => v / span);
  list[i] = at / span;
  return { layout: { ...layout, [key]: list }, pos: at, limit };
}
/** True when every pair of cells across divider i is joined: there is no wall on that line at all. */
export function lineHidden(layout, axis, i) {
  return axis === 'y' ? layout.cells[i].every((id, c) => id === layout.cells[i + 1][c]) : layout.cells.every((row) => row[i] === row[i + 1]);
}
/** The same compartments with every divider even again. */
export function equalDividers(layout) { const { xs, ys, ...rest } = layout; return rest; }
/** A list of shares carried to another number of cells: one more cell halves the widest one, one less drops the last divider. */
function resizeShares(list, from, to) {
  let out = [...list];
  for (let n = from; n < to; n++) {
    const edges = [0, ...out, 1];
    let at = 0;
    for (let i = 1; i < edges.length - 1; i++) if (edges[i + 1] - edges[i] > edges[at + 1] - edges[at] + 1e-12) at = i;
    out.splice(at, 0, (edges[at] + edges[at + 1]) / 2);
  }
  return out.slice(0, to - 1);
}
const shares = (layout) => ({ ...(layout.xs ? { xs: [...layout.xs] } : {}), ...(layout.ys ? { ys: [...layout.ys] } : {}) });

/** Join everything between two cells [c, r] into one compartment. The box grows until it holds every compartment it touches
 *  whole, so no compartment is ever left L-shaped. */
export function joinCells(layout, a, b) {
  const rects = layoutRects(layout);
  let c0 = Math.min(a[0], b[0]), c1 = Math.max(a[0], b[0]), r0 = Math.min(a[1], b[1]), r1 = Math.max(a[1], b[1]);
  for (let grown = true; grown;) {
    grown = false;
    for (const q of rects) {
      if (q.c1 < c0 || q.c0 > c1 || q.r1 < r0 || q.r0 > r1) continue;
      if (q.c0 < c0) { c0 = q.c0; grown = true; }
      if (q.c1 > c1) { c1 = q.c1; grown = true; }
      if (q.r0 < r0) { r0 = q.r0; grown = true; }
      if (q.r1 > r1) { r1 = q.r1; grown = true; }
    }
  }
  const fresh = -1;
  return { cols: layout.cols, rows: layout.rows, cells: renumber(layout.cells.map((row, r) => row.map((id, c) => (c >= c0 && c <= c1 && r >= r0 && r <= r1 ? fresh : id)))), ...shares(layout) };
}

/** Break the compartment under cell [c, r] back into single cells. */
export function splitCell(layout, at) {
  const id = layout.cells[at[1]][at[0]];
  let next = layout.cols * layout.rows + 1000;
  return { cols: layout.cols, rows: layout.rows, cells: renumber(layout.cells.map((row) => row.map((v) => (v === id ? next++ : v)))), ...shares(layout) };
}

/** The same drawing on a grid of another size: compartments are kept where they still fit (cut off at the edge), new cells are
 *  single. The layout given is not changed. */
export function resizeLayout(layout, cols, rows) {
  const C = count(cols, 'cols'), R = count(rows, 'rows');
  let next = 1000000;
  return { cols: C, rows: R, cells: renumber(Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => (r < layout.rows && c < layout.cols ? layout.cells[r][c] : next++)))),
    ...(layout.xs ? { xs: resizeShares(layout.xs, layout.cols, C) } : {}), ...(layout.ys ? { ys: resizeShares(layout.ys, layout.rows, R) } : {}) };
}

/* ---------- a bin ---------- */
export function binSolid(o = {}) {
  const fit = cleanFit(o.fit), join = need(o, 'join'), cut = need(o, 'cut');
  const kind = o.kind === 'open' ? 'open' : 'bin';
  const U = ints(o.u ?? 1, 1, MAX_BIN_UNITS, 'width'), V = ints(o.v ?? 1, 1, MAX_BIN_UNITS, 'depth');
  const wall = num(o.wall, G.wall), div = num(o.divider, G.divider), floor = num(o.floor, G.floor);
  const nx = ints(o.nx ?? 1, 1, 12, 'compartments'), ny = ints(o.ny ?? 1, 1, 12, 'compartments');
  const holes = ['none', 'magnet', 'screw', 'both'].includes(o.holes) ? o.holes : 'none';
  // a layout drawn from above takes the place of nx and ny; with one, an open box (a tray) has dividers, scoops and labels too
  const rects = o.layout ? layoutRects(o.layout) : null;
  const parts = rects ? rects.length : nx * ny;
  const lip = kind === 'bin' && o.lip !== false;
  // the scoops asked for, one per side; the older single choice o.scoop is the front one
  const sides = ['front', 'back', 'left', 'right'], asks = o.scoops && typeof o.scoops === 'object' ? o.scoops : { front: !!o.scoop };
  const scoops = Object.fromEntries(sides.map((k) => [k, (kind === 'bin' || !!rects) && !!asks[k]]));
  const scoop = sides.some((k) => scoops[k]);
  const wedged = /^wedge-(front|back|left|right)$/.test(o.label);   // outside a wall: an open box takes one too
  const label = wedged ? o.label : kind !== 'bin' && !rects ? 'none' : ['none', 'shelf', 'slot-front', 'slot-back', 'pocket-front', 'pocket-back'].includes(o.label) ? o.label : o.shelf ? 'shelf' : 'none';
  const shelf = label === 'shelf', slotted = label.startsWith('slot'), pocketed = label.startsWith('pocket');
  if (shelf && scoops.back) throw refuse('scoop', 'a scoop at the back and the label shelf are in the same place', { why: 'shelf' });
  const nUnits = kind === 'bin' ? ints(o.n ?? 3, 1, 20, 'height') : 0;
  const H = kind === 'bin' ? nUnits * G.unit : num(o.height, 30);
  if (!(wall >= G.minWall)) throw refuse('wall', 'wall under ' + G.minWall, { min: G.minWall });
  if ((kind === 'bin' || rects) && parts > 1 && !(div >= G.minWall)) throw refuse('wall', 'divider under ' + G.minWall, { min: G.minWall });
  if (kind === 'open' && !rects && (nx > 1 || ny > 1)) throw refuse('compartment', 'an open box has no dividers unless a layout is drawn');
  if (!(floor >= FOOT_H + 0.6) || floor > 40) throw refuse('floor', 'floor under ' + (FOOT_H + 0.6), { min: FOOT_H + 0.6 });
  if (kind === 'open' && !(H >= floor + 1)) throw refuse('height', 'height under floor + 1', { min: floor + 1 });
  if (kind === 'open' && H > 300) throw refuse('height', 'height over 300', { max: 300 });
  if (kind === 'bin' && nUnits < 2 && lip && scoop) throw refuse('height', 'a lip and a scoop need 2 units or more', { min: 2 });
  if (kind === 'bin' && nUnits < 2 && parts > 1) throw refuse('height', 'compartments need 2 units or more', { min: 2 });
  const hasCavity = H - floor >= 0.5;
  if (!hasCavity && !lip) throw refuse('height', 'too low for a hollow', { min: floor + 0.5 });
  const W = G.pitch * U - 2 * fit.clearance, D = G.pitch * V - 2 * fit.clearance;
  // every compartment as a box inside the walls: x, y of its low corner, its size, its column (even) and whether it gets a shelf
  const gx = rects ? o.layout.cols : nx, gy = rects ? o.layout.rows : ny;
  const sw = (W - 2 * wall - (gx - 1) * div) / gx, sd = (D - 2 * wall - (gy - 1) * div) / gy;   // one small cell
  const xl0 = -W / 2 + wall, yl0 = -D / 2 + wall;
  const boxes = [];
  if (rects) {
    const xs = o.layout.xs, ys = o.layout.ys;
    if (!((sw > 0 || xs) && (sd > 0 || ys))) throw refuse('compartment', 'the grid cells have no room beside the dividers', { min: 2 * wall });
    // moved dividers (MW.1705) give each axis its own cell faces; an even axis keeps the sums it always had, to the last bit
    const across = xs && cellSpans(xs, gx, W - 2 * wall, div), along = ys && cellSpans(ys, gy, D - 2 * wall, div);
    for (const q of rects) {
      const n = q.c1 - q.c0 + 1, m = q.r1 - q.r0 + 1;   // row 0 is at the back (+y)
      boxes.push({ x: xs ? xl0 + across[q.c0][0] : xl0 + q.c0 * (sw + div), y: ys ? yl0 + (D - 2 * wall - along[q.r1][1]) : yl0 + (gy - 1 - q.r1) * (sd + div),
        w: xs ? across[q.c1][1] - across[q.c0][0] : n * sw + (n - 1) * div, d: ys ? along[q.r1][1] - along[q.r0][0] : m * sd + (m - 1) * div, shelf: true });
    }
  } else {
    for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) boxes.push({ x: xl0 + ix * (sw + div), y: yl0 + iy * (sd + div), w: sw, d: sd, shelf: iy === ny - 1 });
  }
  const cw = Math.min(...boxes.map((b) => b.w)), cd = Math.min(...boxes.map((b) => b.d));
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
  const rc = Math.min(1.5, cw / 2 - 0.01, cd / 2 - 0.01);
  if (hasCavity) {
    for (const b of boxes) {
      // with a lip and dividers the tops go 0.01 into the lip's opening: two cuts ending on the same plane left slivers that could open the placed group
      const zt = lip ? H + (boxes.length > 1 ? 0.01 : 0) : H + 1, cx = b.x + b.w / 2, cy = b.y + b.d / 2;
      cutters.push(loft([[floor, ringPts(cx, cy, b.w / 2, b.d / 2, rc)], [zt, ringPts(cx, cy, b.w / 2, b.d / 2, rc)]]));
    }
    tris = cut(tris, cutters.flat());
  }
  // the label slot: what a plate must measure, and the height of the floor it lies on (flush under the rim's base). Even
  // compartments share one slot per column; a drawn layout has one in every compartment, each as wide as its compartment allows
  let slot = null, slotAt = [];
  if (slotted) {
    const gap = fit.labelGap, zf = H - G.slotLip - G.labelT - gap;
    const inward = lip ? topHalf - lipHalf(0, fit) : 0;   // how far the stacking lip reaches in from the outside face
    const side = label === 'slot-front' ? 'front' : 'back';
    const cols = rects ? boxes : Array.from({ length: nx }, (_, ix) => ({ x: xl0 + ix * (cw + div), y: side === 'front' ? yl0 : yl0 + (ny - 1) * (cd + div), w: cw, d: cd }));
    slotAt = cols.map((b) => {
      // the plate has to drop through the lip's opening, so it is never wider than that
      const lw = Math.min(b.w - 2 * G.slotRail - 2 * gap, W - 2 * inward - 0.4);
      const ld = Math.min(G.slotDepth, b.d * 0.6);
      if (!(lw >= G.slotMinW) || !(ld >= G.slotMinD) || !(zf - G.slotBase >= floor + 0.4)) {
        throw refuse('slot', 'a label slot does not fit', { min: floor + G.slotLip + G.labelT + gap + G.slotBase + 0.4 });
      }
      // wx: the middle of the compartment, wy: the wall face the plate stops against
      return { xl: b.x, cw: b.w, w: lw, d: ld, wx: b.x + b.w / 2, wy: side === 'front' ? b.y : b.y + b.d };
    });
    slot = { side, w: slotAt[0].w, d: slotAt[0].d, t: G.labelT, gap, z: zf, over: G.slotOver, hidden: Math.max(0, inward - wall), at: slotAt.map((a) => [a.wx, a.wy]), ...(rects ? { sizes: slotAt.map((a) => [a.w, a.d]) } : {}) };
  }
  // pull ridges, one for each wall that has a height: along the straight part of the wall, centred
  const ridges = [];
  for (const side of ['front', 'back', 'left', 'right']) {
    const raw = o.ridge?.[side];
    if (raw === undefined || raw === null || raw === '' || Number(raw) === 0) continue;
    const h = Number(raw);
    if (!(h >= G.ridgeMin - 1e-9 && h <= G.ridgeMax + 1e-9)) throw refuse('ridge', 'a pull ridge is ' + G.ridgeMin + ' to ' + G.ridgeMax + ' high', { min: G.ridgeMin, max: G.ridgeMax });
    const straight = (side === 'front' || side === 'back' ? W : D) - 2 * G.binR, z0 = FOOT_H + G.ridgeBase;
    if (straight < G.ridgeWall) throw refuse('ridge', 'the wall is too short for a pull ridge', { why: 'wall', min: G.ridgeWall });
    const need = z0 + h + G.ridgeRim;   // the rim is at H, without the lip's own height
    if (need > H + 1e-9) {
      if (kind === 'bin') throw refuse('ridge', 'the bin is too low for this pull ridge', { why: 'low', min: Math.ceil(need / G.unit - 1e-9) });
      throw refuse('ridge', 'the box is too low for this pull ridge', { why: 'lowopen', min: need });
    }
    ridges.push({ side, h, out: Math.min(fit.ridgeOut, h - G.ridgeFace), len: straight - 2 * G.ridgeEnd, z0 });
  }
  // the sloped holder, in the plane square to its wall: s outward from the wall's outside face, z up. The top is ridgeRim
  // under the rim, the face runs down and out at the angle, the underside comes back to the wall at 45°
  let wedge = null;
  if (wedged) {
    const side = label.slice(6), gap = fit.labelGap;
    if (ridges.some((r) => r.side === side)) throw refuse('wedge', 'a pull ridge and a label holder cannot share a wall', { why: 'ridge' });
    const straight = (side === 'front' || side === 'back' ? W : D) - 2 * G.binR;
    const width = Math.min(straight - 2 * G.ridgeEnd, G.pocketMaxW), pw = width - 2 * G.slotRail - 2 * gap;
    if (!(pw >= G.slotMinW)) throw refuse('wedge', 'the wall is too short for a label holder', { why: 'wall', min: G.slotMinW + 2 * G.slotRail + 2 * gap });
    const angle = clamp(num(o.wedgeAngle, G.wedgeAngle), G.wedgeMin, G.wedgeMax), sin = Math.sin(angle * Math.PI / 180), cos = Math.cos(angle * Math.PI / 180);
    const d = G.slotDepth, face = d + gap + G.wedgeFoot, out = G.wedgeTop + face * sin;
    const zt = H - G.ridgeRim, z2 = zt - face * cos, z3 = z2 - out, low = FOOT_H + G.ridgeBase;
    if (z3 < low - 1e-9) {
      const need = low + (zt - z3) + G.ridgeRim;
      if (kind === 'bin') throw refuse('wedge', 'the bin is too low for this label holder', { why: 'low', min: Math.ceil(need / G.unit - 1e-9) });
      throw refuse('wedge', 'the box is too low for this label holder', { why: 'lowopen', min: need });
    }
    wedge = { side, w: width, h: zt - z3, out, angle, z0: z3, zt, face, slot: { side: 'wedge', w: pw, d, t: G.labelT, gap, over: G.slotOver, hidden: 0 } };
    // 'left' or 'right', as seen from outside that wall: the slot is open at that end and the plate slides in. The holder's
    // outline is the same; the plate is lower (it sits between an upper and a lower rail) and reaches the open end
    if (o.wedgeOpen === 'left' || o.wedgeOpen === 'right') {
      wedge.open = o.wedgeOpen;
      Object.assign(wedge.slot, { w: width - G.slotRail - gap, d: face - G.sideTop - gap - G.wedgeFoot, open: o.wedgeOpen });
    }
  }
  // the outside pocket: s runs from the wall's outside face inward. A lip slotLip thick over a channel labelT + gap deep, then
  // at least the wall's own thickness. Under a stacking lip the pocket is closed at the top (the lip is left as it is) and the
  // plate is bowed in past the side lips; with no lip it runs out through the rim and the plate slides down into it
  let pocket = null, pk = null;
  if (pocketed) {
    const gap = fit.labelGap, side = label === 'pocket-front' ? 'front' : 'back';
    const pw = Math.min(W - 2 * wall - 2 * G.pocketSide, G.pocketMaxW);
    if (!(pw >= G.slotMinW + 2 * G.slotRail)) throw refuse('pocket', 'the wall is too short for a label pocket', { why: 'wall', min: G.slotMinW + 2 * G.slotRail + 2 * G.pocketSide + 2 * wall });
    const lidded = lip, padTop = lidded ? H - G.slotBase : H - 0.01;
    // a pull ridge on the same wall takes the foot of it: the pocket starts above the ridge
    const under = ridges.find((r) => r.side === side), base = under ? under.z0 + under.h : FOOT_H;
    const z0 = base + G.pocketBase, z1 = lidded ? padTop - G.slotBase : H;
    const h = z1 - z0 - 2 * gap;
    const minH = base + G.pocketBase + 2 * gap + G.pocketMinH + (lidded ? 2 * G.slotBase : 0);
    if (!(h >= G.pocketMinH - 1e-9)) throw refuse('pocket', 'the bin is too low for a label pocket', { min: minH });
    const back = Math.max(wall, G.pocketBack), deep = G.slotLip + G.labelT + gap, sIn = deep + back;
    // the pad may not close a compartment at that wall to less than twice the wall
    if (hasCavity) {
      const touching = boxes.filter((b) => (side === 'front' ? b.y - yl0 < 1e-6 : D / 2 - wall - (b.y + b.d) < 1e-6));
      if (touching.some((b) => b.d - (sIn - wall) < 2 * wall - 1e-9)) throw refuse('pocket', 'the compartments at that wall are too shallow for the pocket', { why: 'deep', min: sIn - wall + 2 * wall });
    }
    const Y = (s) => (side === 'front' ? -D / 2 + s : D / 2 - s);
    pk = { side, pw, z0, z1, lidded, padTop, back, deep, sIn, Y };
    pocket = { side, w: pw - 2 * gap, h, t: G.labelT, gap, over: G.slotOver, closedTop: lidded, at: [0, Y(G.slotLip + gap / 2 + G.labelT / 2), z0 + gap + h / 2] };
  }
  // scoop, label shelf, label slot and pocket pad: fill added after the cut, overlapping the walls so the union is clean
  const fills = [];
  const Ht = lip && boxes.length > 1 ? H - 0.01 : H;   // off the lip's starting plane, for the same reason
  if (slot) {
    const front = slot.side === 'front', under = slot.z - G.slotBase, low = floor - 0.2, ceil = slot.z + slot.t + slot.gap;
    for (const { xl, cw: bw, w, d: ld, wy } of slotAt) {
      const d = ld + slot.gap, rail = (bw - w) / 2 - slot.gap, Y = (s) => (front ? wy + s : wy - s);
      // s runs from the wall into the compartment: a floor with a 45° underside (stopped at the bin's floor), two side walls, two lips
      const foot = under - d - 0.2 >= low ? [[-0.2, under - d - 0.2]] : [[d - (under - low), low], [-0.2, low]];
      const sect = [[-0.2, slot.z], ...foot.reverse(), [d, under], [d, slot.z]];
      let poly = sect.map(([s, z]) => [Y(s), z]);
      if (!front) poly = [poly[0], ...poly.slice(1).reverse()];
      fills.push(prismYZ(poly, xl - 0.2, xl + bw + 0.2));
      const [y0, y1] = [Y(-0.2), Y(d)].sort((a, b) => a - b), z0 = slot.z - 0.1;
      const L = [[-0.2, Ht], [-0.2, z0], [rail, z0], [rail, ceil], [rail + slot.over, ceil], [rail + slot.over, Ht]];
      fills.push(prismXZ(L.map(([x, z]) => [xl + x, z]), y0, y1));
      fills.push(prismXZ([L[0], ...L.slice(1).reverse()].map(([x, z]) => [xl + bw - x, z]), y0, y1));
    }
  }
  // a scoop on a side: a quarter-circle fill from wall to floor. Across a box the radius is at most half its size, a quarter
  // when the other side has one too, so a flat floor of 2 mm or more stays between them
  const asked = num(o.scoopR, 0) > 0 ? num(o.scoopR, 0) : 0;
  let cutTo = null;
  if (hasCavity && (scoop || shelf)) {
    const inner = H - floor;
    for (const { x: xl, y: yl, w: bw, d: bd, shelf: atBack } of boxes) {
      const yr = yl + bd;
      const d = Math.min(G.shelfDepth, Math.max(2, inner - 1), bd * 0.6);
      // each side has its own overlap into wall and floor, so no two fills end on the same plane (under 0.1 stays inside the
      // outer corner's rounding; the front one is kept as it always was)
      for (const [side, e] of [['front', 0.2], ['back', 0.09], ['left', 0.08], ['right', 0.07]]) {
        if (!scoops[side]) continue;
        const alongX = side === 'front' || side === 'back', far = side === 'back' || side === 'right';
        const ext = alongX ? bd : bw, both = alongX ? scoops.front && scoops.back : scoops.left && scoops.right;
        const R = clamp(asked || Math.min(G.scoopMax, inner / 2), 1, Math.max(1, Math.min(ext / (both ? 4 : 2), inner - 1)));
        if (ext - R * (both ? 2 : 1) < (both ? 2 : 0) - 1e-9) throw refuse('scoop', 'the compartments are too narrow for these scoops', { why: 'narrow' });
        if (asked && R < asked - 1e-9) cutTo = Math.min(cutTo ?? R, R);
        // s runs from the wall into the compartment
        const wallAt = alongX ? (far ? yr : yl) : (far ? xl + bw : xl), h = (s) => (far ? wallAt - s : wallAt + s);
        const sect = [[-e, floor - e], [R, floor - e], [R, floor]];
        for (let k = 1; k < 10; k++) { const a = (-90 - 90 * k / 10) * Math.PI / 180; sect.push([R + R * Math.cos(a), floor + R + R * Math.sin(a)]); }
        sect.push([0, floor + R], [-e, floor + R]);
        let poly = sect.map(([s, z]) => [h(s), z]);
        if (far) poly = [poly[0], ...poly.slice(1).reverse()];
        const from = alongX ? xl : yl, to = from + (alongX ? bw : bd);
        fills.push((alongX ? prismYZ : prismXZ)(poly, from - e, to + e));
      }
      if (shelf && atBack) fills.push(prismYZ([[yr - d, Ht], [yr + 0.2, H - d - 0.2], [yr + 0.2, Ht]], xl - 0.2, xl + bw + 0.2));
    }
  }
  if (pk && hasCavity) {
    // the pad: joined 0.2 into the wall, its lower inside edge at 45°; where that would reach under the floor it stands on the floor
    const { Y, sIn, padTop, z0, back, pw } = pk, s0 = wall - 0.2, low = floor - 0.3, zb = z0 - back;
    if (padTop > floor + 0.1) {
      let sect;
      if (zb - (sIn - s0) >= low) sect = [[s0, zb - (sIn - s0)], [sIn, zb], [sIn, padTop], [s0, padTop]];
      else if (zb > low) sect = [[s0, low], [sIn - (zb - low), low], [sIn, zb], [sIn, padTop], [s0, padTop]];
      else sect = [[s0, low], [sIn, low], [sIn, padTop], [s0, padTop]];
      let poly = sect.map(([s, z]) => [Y(s), z]);
      if (pk.side === 'back') poly = [poly[0], ...poly.slice(1).reverse()];
      fills.push(prismYZ(poly, -pw / 2 - G.slotRail, pw / 2 + G.slotRail));
    }
  }
  for (const { side, h, out, len, z0 } of ridges) {
    // s runs outward from the wall's outside face: 0.2 into the wall, a 45° underside, an upright face, a flat top
    const sect = [[-0.2, z0], [0, z0], [out, z0 + out], [out, z0 + h], [-0.2, z0 + h]];
    const alongX = side === 'front' || side === 'back', low = side === 'front' || side === 'left', face = (alongX ? D : W) / 2;
    let poly = sect.map(([s, z]) => [(low ? -1 : 1) * (face + s), z]);
    if (low) poly = [poly[0], ...poly.slice(1).reverse()];
    fills.push((alongX ? prismYZ : prismXZ)(poly, -len / 2, len / 2));
  }
  if (wedge) {
    // the holder is made by itself (the slot's cutters run past its top and must not reach the wall), then joined to the bin
    const { side, w: width, out, z0, zt, angle, slot: sl } = wedge, alongX = side === 'front' || side === 'back', low = side === 'front' || side === 'left';
    const face = (alongX ? D : W) / 2, sin = Math.sin(angle * Math.PI / 180), cos = Math.cos(angle * Math.PI / 180);
    const run = (sect, a0, a1) => {
      let poly = sect.map(([s, z]) => [(low ? -1 : 1) * (face + s), z]);
      if (low) poly = [poly[0], ...poly.slice(1).reverse()];
      return (alongX ? prismYZ : prismXZ)(poly, a0, a1);
    };
    // u runs down the sloped face from its top edge, n out of the face
    const at = (u, n) => [G.wedgeTop + u * sin + n * cos, zt - u * cos + n * sin];
    const bar = (n0, n1, half) => { const u0 = -G.wedgeOver, u1 = sl.d + sl.gap; return run([at(u0, n0), at(u1, n0), at(u1, n1), at(u0, n1)], -half, half); };
    const half = sl.w / 2 + sl.gap, deep = G.slotLip + sl.t + sl.gap;
    let body = run([[-0.2, z0], [0, z0], [out, z0 + out], [G.wedgeTop, zt], [-0.2, zt]], -width / 2, width / 2);
    if (!wedge.open) {
      body = cut(body, bar(-deep, -G.slotLip, half));
      body = cut(body, bar(-G.slotLip - 0.2, 1, half - sl.over));
    } else {
      // the open end is at +1 or -1 along the wall: right, seen from outside, is +x on the front, -x on the back, -y on the
      // left wall, +y on the right wall
      const end = (side === 'front' || side === 'right' ? 1 : -1) * (wedge.open === 'right' ? 1 : -1);
      const along = (from, to) => (end > 0 ? [from, to] : [-to, -from]);   // measured toward the open end
      const closed = -width / 2 + G.slotRail, past = width / 2 + 1;
      // below 45 degrees the upper edges are tilted so that no face under the upper rail hangs more than 45 degrees
      const lean = Math.tan(Math.max(0, 45 - angle) * Math.PI / 180);
      const top = G.sideTop, foot = top + sl.d, over = sl.over - sl.gap;
      // a cutter whose upper edge is at u = e(n)
      const tool = (e, u1, n0, n1, [a0, a1]) => run([at(e(n0), n0), at(u1, n0), at(u1, n1), at(e(n1), n1)], a0, a1);
      body = cut(body, tool((n) => top - sl.gap - (n + deep) * lean, foot + sl.gap, -deep, -G.slotLip, along(closed, past)));
      body = cut(body, tool((n) => top + over - (n + G.slotLip) * lean, foot - over, -G.slotLip - 0.2, 1, along(closed + over, past)));
      // a low bump with sloping sides across the slot floor near the open end: the plate rides over it and is held lightly to
      // the rails. Its sides cross the floor at a slant; a finer curve here left slivers that opened the placed solid
      const rise = Math.min(G.sideBump, sl.gap), c = end * (width / 2 - G.sideBumpIn), hw = G.sideBumpW / 2, under = -deep - 0.05;
      const prof = [[-hw, -deep - 0.2], [hw, -deep - 0.2], [0.75 * hw, under], [0.25 * hw, -deep + rise], [-0.25 * hw, -deep + rise], [-0.75 * hw, under]];
      const put = (a, u, n) => {
        const [s, z] = at(u, n), r = (low ? -1 : 1) * (face + s);
        return alongX ? [a, r, z] : [r, a, z];
      };
      const ring = (u) => prof.map(([a, n]) => put(c + a, u, n)), lo = ring(top + 2), hi = ring(foot + sl.gap + 0.1);
      const mid = (r) => [0, 1, 2].map((k) => r.reduce((t, p) => t + p[k], 0) / r.length), ml = mid(lo), mh = mid(hi);
      let bump = [];
      for (let i = 0; i < prof.length; i++) {
        const j = (i + 1) % prof.length;
        bump.push([lo[i], lo[j], hi[j]], [lo[i], hi[j], hi[i]], [ml, lo[j], lo[i]], [mh, hi[i], hi[j]]);
      }
      if (volume(bump) < 0) bump = bump.map(([p, q, r]) => [p, r, q]);
      body = join([body, bump]);
    }
    fills.push(body);
  }
  if (fills.length) tris = join([tris, ...fills]);
  if (pk) {
    // the opening between the two lips, from 0.5 outside the face, then the wider channel behind them
    const { Y, pw, z0, z1, lidded, deep } = pk, top = lidded ? z1 : H + 1;
    const box = (hw, sa, sb) => {
      const [y0, y1] = [Y(sa), Y(sb)].sort((a, b) => a - b), r = [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]];
      return loft([[z0, r], [top, r]]);
    };
    tris = cut(tris, box(pw / 2 - G.slotOver, -0.5, G.slotLip + 0.2));
    tris = cut(tris, box(pw / 2, G.slotLip, deep));
  }
  // holes from below, one stepped skin each (all apart from each other, so one cut)
  if (holes !== 'none') tris = cut(tris, footHoles(U, V, holes, fit).flat());
  if (tris.length > MAX_TRIS) throw refuse('size', 'this makes ' + tris.length + ' triangles, more than ' + MAX_TRIS + ' allowed', { triangles: tris.length });
  return { tris, stats: statsOf(tris, { kind, units: [U, V], inside: [cw, cd], compartments: boxes.length, lipOn: lip, holes: holes === 'none' ? 0 : 4 * U * V, label, ...(slot ? { slot } : {}), ...(pocket ? { pocket } : {}), ...(ridges.length ? { ridges } : {}), ...(wedge ? { wedge: { side: wedge.side, w: wedge.w, h: wedge.h, out: wedge.out, angle: wedge.angle, z0: wedge.z0, slot: wedge.slot, ...(wedge.open ? { open: wedge.open } : {}) } } : {}), ...(cutTo !== null ? { scoop: { r: cutTo, asked } } : {}) }) };
}

/** The cutters for the holes under the feet of U × V grid units, four per foot: one closed skin each, all apart from each
 *  other.  Shared by the bin and the Tool tray's grid block (MW.1589).  holes: 'magnet' | 'screw' | 'both'. */
export function footHoles(U, V, holes, fit) {
  const hs = [];
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const cx = (i - (U - 1) / 2) * G.pitch, cy = (j - (V - 1) / 2) * G.pitch;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) hs.push(holeSkin(cx + sx * G.holeSpacing, cy + sy * G.holeSpacing, -1, holes, fit, 0));
  }
  return hs;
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

/* ---------- label plates ---------- */
/** The names typed for the labels: ';' or ',' parts them (a comma between two digits is a decimal comma and stays), '|' starts
 *  a second line. Nothing typed gives one blank label. */
export function labelWords(text) {
  const words = String(text ?? '').split(/;|(?<!\d),|,(?!\d)/).map((w) => w.split('|').map((l) => l.trim()).filter(Boolean)).filter((l) => l.length);
  if (words.length > G.maxLabels) throw refuse('labels', 'more than ' + G.maxLabels + ' labels', { max: G.maxLabels });
  if (words.some((l) => l.length > 2)) throw refuse('labels', 'a label holds two lines', { max: G.maxLabels });
  return words.length ? words : [[]];
}

/** The one name of an outside pocket's plate: labelWords, but more than one name is refused ('labels' with pocket: true). */
export function pocketWords(text) {
  const words = labelWords(text);
  if (words.length > 1) throw refuse('labels', 'an outside pocket holds one label', { pocket: true, max: 1 });
  return words;
}

/** The font's glyphs on a 9-high grid run from −3 (descenders) to 9; lines are 1.6 capital heights apart. */
const LINE = 1.6;

/**
 * A label plate for a slot, lying flat: x centred on 0, y from 0 to slot.d, z from 0. The wall end of the plate is y = 0 in a
 * front slot and y = slot.d in a back one, so the letters read from the front of the bin.
 * With o.pocket (stats.pocket) in place of o.slot the plate is pocket.w × pocket.h, y = 0 its bottom edge when stood up.
 * o = {slot | pocket, lines, style: 'raised'|'cut', height, weight, font: {strokes(text, h) → {lines, missing}, solid(text, h, weight) →
 * triangles of the letters from z = 0 to 1}, join, cut}. Letters too wide or too tall are made smaller (stats.shrunk).
 */
export function labelSolid(o = {}) {
  const join = need(o, 'join'), cut = need(o, 'cut'), k = o.pocket;
  const slot = k ? { side: 'pocket', w: k.w, d: k.h, t: k.t, gap: k.gap, over: k.over, hidden: 0 } : o.slot;
  if (!slot) throw refuse('slot', 'a label needs a slot');
  const lines = (o.lines || []).slice(0, 2), font = o.font, weight = clamp(num(o.weight, 0.14), 0.08, 0.24);
  const style = o.style === 'cut' ? 'cut' : 'raised';
  const asked = clamp(num(o.height, G.letterH), 1, 20);
  const x = slot.w / 2, box = (hw, y0, y1, z0, z1) => loft([[z0, [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]]], [z1, [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]]]]);
  let tris = box(x, 0, slot.d, 0, slot.t);
  // the room for letters: clear of the lips on both sides, of the stacking lip at the wall end, and of the plate's edges
  const hid = slot.hidden + slot.gap + 0.4, edge = 0.5;
  const rail = slot.open ? slot.over - slot.gap + 0.4 : 0;   // a side-open holder has its rails over the top and bottom edges
  const yLo = slot.side === 'front' ? hid : Math.max(edge, rail), yHi = slot.side === 'back' ? slot.d - hid : slot.d - Math.max(edge, rail);
  const room = [slot.w - 2 * (slot.over - slot.gap + 0.4), yHi - yLo];
  let height = 0, missing = 0, shrunk = false;
  if (lines.length) {
    // measured at capital height 1: the ink box of all lines, the pen included
    const ink = lines.map((s) => {
      const r = font.strokes(s, 1); missing += r.missing;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const pl of r.lines) for (const [px, py] of pl) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
      return Number.isFinite(x0) ? { s, x0, x1, y0, y1 } : null;
    }).map((k, i) => k && { ...k, dy: -i * LINE }).filter(Boolean);
    if (ink.length) {
      const wide = Math.max(...ink.map((k) => k.x1 - k.x0)) + weight;
      const top = Math.max(...ink.map((k) => k.y1 + k.dy)) + weight / 2, bot = Math.min(...ink.map((k) => k.y0 + k.dy)) - weight / 2;
      height = Math.min(asked, room[0] / wide, room[1] / (top - bot));
      shrunk = height < asked - 1e-9;
      const mid = (yLo + yHi) / 2 - ((top + bot) / 2) * height;
      const z0 = style === 'cut' ? slot.t - G.letterRise : slot.t - 0.05, z1 = style === 'cut' ? slot.t + 0.5 : slot.t + G.letterRise;
      const letters = ink.map((k) => {
        const dx = -((k.x0 + k.x1) / 2) * height, dy = mid + k.dy * height;
        return font.solid(k.s, height, weight).map((t) => t.map((p) => [p[0] + dx, p[1] + dy, z0 + p[2] * (z1 - z0)]));
      });
      const all = letters.length > 1 ? join(letters) : letters[0];
      tris = style === 'cut' ? cut(tris, all) : join([tris, all]);
    }
  }
  if (tris.length > MAX_TRIS) throw refuse('size', 'a label makes ' + tris.length + ' triangles, more than ' + MAX_TRIS + ' allowed', { triangles: tris.length });
  return { tris, stats: statsOf(tris, { style, letter: height, asked, shrunk, missing, room, weight }) };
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

/**
 * How many whole units fit a drawer of width × depth (mm). {nx, ny: units on one plate (0 when not even one fits), wholeX, wholeY:
 * whole units in the drawer, leftX, leftY: what the whole units leave over, restX, restY: the part of the drawer past one plate of
 * `limit` units (0 when one plate is enough), plates: how many plates it takes}.
 */
export function drawerFit(width, depth, unit = G.pitch, limit = MAX_PLATE_UNITS) {
  const one = (mm) => {
    const size = Number.isFinite(mm) && mm > 0 ? mm : 0, whole = Math.floor(size / unit + 1e-9), n = Math.min(whole, limit);
    return { whole, n, left: Math.max(0, size - whole * unit), rest: whole > limit ? size - limit * unit : 0, plates: Math.max(1, Math.ceil(whole / limit)) };
  };
  const x = one(width), y = one(depth);
  return { nx: x.n, ny: y.n, wholeX: x.whole, wholeY: y.whole, leftX: x.left, leftY: y.left, restX: x.rest, restY: y.rest, plates: x.plates * y.plates };
}

/** The four margins that share a fit's left-over: on every side equally, or all on the right and the back. An axis past the plate limit gets none. */
export function drawerMargins(fit, side = 'share') {
  const axis = (left, rest) => { const m = rest > 0 ? 0 : Math.round(left * 1000) / 1000; return side === 'one' ? [0, m] : [m / 2, m / 2]; };
  const [l, r] = axis(fit.leftX, fit.restX), [f, b] = axis(fit.leftY, fit.restY);
  return { l, r, f, b };
}

const marginOf = (m) => {
  const v = typeof m === 'number' ? { l: m, r: m, f: m, b: m } : { l: num(m?.l, 0), r: num(m?.r, 0), f: num(m?.f, 0), b: num(m?.b, 0) };
  // up to one unit: what a drawer leaves over, put on one side
  for (const k of Object.keys(v)) if (!(v[k] >= 0 && v[k] <= G.pitch)) throw refuse('margin', 'a margin must be 0 to ' + G.pitch, { min: 0, max: G.pitch, why: 'wide' });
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
