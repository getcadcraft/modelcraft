/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: Error.message text for developers and Node tests; the window shows the keyed sentence tooltray.err.<code> chosen by e.code */
/**
 * tool-tray-solid.js — Tool tray (0.16 MW.1532): a tray, or a solid block on the 42 mm grid, with a pocket cut to each tool's
 * outline and round grip recesses. DOM-free; millimetres, z up, the body's bottom on z = 0, centred on the origin. `M` is
 * manifold-3d (outline maths and the cutters); o.join / o.cut are the app's boolean, as in grid-bin-solid.js.
 *
 *   TRAY, cleanSettings(untrusted), cleanItem(untrusted)
 *   transform(item)(p)                 a point of the tool's own outline → where it lies on the tray top
 *   autoRecess(pts, n)                 where one or two grip recesses go by themselves (shares of the way round the outline)
 *   pointAt(pts, t) / nearestShare(pts, p)
 *   bodyOf(S) → {w, d, h, r, floorZ, maxDepth}
 *   pocketShape(M, S, item) → CrossSection (the caller deletes it)
 *   holesOf(S)                         the holes under a grid block's feet: null, or {kind, deep, magnets, screws, fit}
 *   checkTray(M, S, items) → [{code: 'depth' | 'floor' | 'outside' | 'overlap' | 'holes' | 'holefit', i?, j?, max?}]
 *                                      'holes' = a hole would leave under GRID.minHoleMaterial below the lowest pocket floor
 *   traySolid({M, join, cut, settings, items}) → {tris, stats}      refuses with .code, .i, .j, .max
 *   arrange(M, S, items) → {items, unfit: [index]}
 *   fitToTools(M, S, items) → {settings, items}
 */
import { TRAY, cleanSettings, cleanItem } from './tool-tray-record.js';
import { loft, ringPts, footLevels, footHoles, cleanFit, volume, extent, GRID, FOOT_HEIGHT, MAX_BIN_UNITS } from './grid-bin-solid.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const refuse = (code, extra = {}) => Object.assign(new Error('tool tray: ' + code), { code }, extra);

export { TRAY, cleanSettings, cleanItem };

/* ---------- places ---------- */
export function transform(item) {
  const a = (item.angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), m = item.mirror ? -1 : 1;
  return ([x, y]) => [item.x + m * x * c - y * s, item.y + m * x * s + y * c];
}

const perimeter = (pts) => pts.reduce((s, p, i) => s + Math.hypot(pts[(i + 1) % pts.length][0] - p[0], pts[(i + 1) % pts.length][1] - p[1]), 0);
/** The point `t` (0 to 1) of the way round a closed outline. */
export function pointAt(pts, t) {
  let left = (((t % 1) + 1) % 1) * perimeter(pts);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (left <= d && d > 0) return [p[0] + ((q[0] - p[0]) * left) / d, p[1] + ((q[1] - p[1]) * left) / d];
    left -= d;
  }
  return pts[0].slice();
}
/** The share of the way round at the outline's point nearest to `at`. */
export function nearestShare(pts, at) {
  let run = 0, best = Infinity, share = 0;
  const all = perimeter(pts) || 1;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy);
    const k = d > 0 ? clamp(((at[0] - p[0]) * dx + (at[1] - p[1]) * dy) / (d * d), 0, 1) : 0, off = Math.hypot(at[0] - p[0] - dx * k, at[1] - p[1] - dy * k);
    if (off < best) { best = off; share = (run + d * k) / all; }
    run += d;
  }
  return share;
}

function hull(pts) {
  const P = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(P), ...half([...P].reverse())];
}
/** The smallest box round the outline, at whatever turn: {u: long direction, c: middle, long, short}. */
export function smallestBox(pts) {
  const H = hull(pts);
  let best = null;
  for (let i = 0; i < H.length; i++) {
    const p = H[i], q = H[(i + 1) % H.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (!d) continue;
    const ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of H) { const a = x * ux + y * uy, b = y * ux - x * uy; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area - 1e-6) {
      const am = (a0 + a1) / 2, bm = (b0 + b1) / 2, c = [am * ux - bm * uy, am * uy + bm * ux];
      const along = a1 - a0 >= b1 - b0;
      best = { area, c, u: along ? [ux, uy] : [-uy, ux], long: Math.max(a1 - a0, b1 - b0), short: Math.min(a1 - a0, b1 - b0) };
    }
  }
  return best || { c: [0, 0], u: [1, 0], long: 0, short: 0, area: 0 };
}

/** One recess at the middle of a long side, two at the middles of both: shares of the way round. */
export function autoRecess(pts, n) {
  const B = smallestBox(pts), nx = -B.u[1], ny = B.u[0];
  return [1, -1].slice(0, n).map((side) => {
    const dx = nx * side, dy = ny * side;
    let far = -Infinity, hit = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((p[0] - B.c[0]) * ey - (p[1] - B.c[1]) * ex) / den, k = ((p[0] - B.c[0]) * dy - (p[1] - B.c[1]) * dx) / den;
      if (k >= -1e-9 && k <= 1 + 1e-9 && t > far) { far = t; hit = [B.c[0] + dx * t, B.c[1] + dy * t]; }
    }
    return nearestShare(pts, hit || pts[0]);
  });
}

/** The recesses of one tool where they lie on the tray: [[x, y]…]. */
export function recessPoints(item) {
  if (!item.recess) return [];
  const auto = autoRecess(item.pts, item.recess), T = transform(item);
  return auto.map((t, k) => T(pointAt(item.pts, item.at?.[k] ?? t)));
}

/* ---------- the body and the pockets ---------- */
export function bodyOf(S) {
  const block = S.kind === 'block', fit = cleanFit();
  const w = block ? GRID.pitch * S.u - 2 * fit.clearance : S.l, d = block ? GRID.pitch * S.v - 2 * fit.clearance : S.w, h = block ? S.n * GRID.unit : S.h;
  const r = block ? GRID.binR : Math.min(S.radius, w / 2 - 0.01, d / 2 - 0.01);
  // under a block the feet stand apart up to FOOT_HEIGHT, so the floor is counted from there
  const floorZ = (block ? FOOT_HEIGHT : 0) + S.floor;
  return { w, d, h, r, floorZ, maxDepth: h - floorZ };
}
export const depthOf = (S, item) => item.depth ?? S.depth;

/** The holes under the feet (MW.1589): only a grid block has feet. The sizes go through the grid bin's own clamps. A screw
 *  hole no deeper than the magnet hole is inside it, so it is not counted. */
export function holesOf(S) {
  if (S.kind !== 'block' || !S.holes || S.holes === 'none') return null;
  const fit = cleanFit(S), feet = 4 * S.u * S.v, kind = S.holes;
  const magnets = kind === 'screw' ? 0 : feet;
  const screws = kind === 'magnet' || (kind === 'both' && fit.screwH <= fit.magnetH) ? 0 : feet;
  return { kind, fit, magnets, screws, deep: Math.max(magnets ? fit.magnetH : 0, screws ? fit.screwH : 0) };
}

const signedArea = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

/** The tool's outline where it lies, grown by the clearance, with its recesses joined to it. */
export function pocketShape(M, S, item) {
  let pts = item.pts.map(transform(item));
  if (signedArea(pts) < 0) pts = pts.reverse();
  const made = [], keep = (c) => { made.push(c); return c; };
  try {
    let cs = keep(new M.CrossSection([pts], 'NonZero'));
    if (S.clearance > 0) cs = keep(cs.offset(S.clearance, 'Round', 2, 48));
    for (const [x, y] of recessPoints(item)) cs = keep(cs.add(keep(keep(M.CrossSection.circle(S.recessD / 2, 48)).translate([x, y]))));
    return cs.simplify(0.004);
  } finally {
    for (const c of made) c.delete?.();
  }
}

const rectCross = (M, w, d, r) => new M.CrossSection([ringPts(0, 0, w / 2, d / 2, Math.max(0, r))], 'NonZero');

/** What stops the tray from being made. */
export function checkTray(M, S, items) {
  const B = bodyOf(S), out = [], shapes = [];
  const inner = rectCross(M, B.w - 2 * TRAY.edge, B.d - 2 * TRAY.edge, B.r - TRAY.edge);
  try {
    items.forEach((item, i) => {
      const depth = depthOf(S, item);
      if (!(depth > 0)) out.push({ code: 'depth', i });
      else if (depth > B.maxDepth + 1e-9) out.push({ code: 'floor', i, max: Math.max(0, +B.maxDepth.toFixed(2)) });
      const cs = pocketShape(M, S, item);
      shapes.push(cs);
      const past = cs.subtract(inner);
      if (past.area() > 0.01) out.push({ code: 'outside', i });
      past.delete?.();
    });
    const holes = holesOf(S);
    if (holes) {
      // the grid bin's own size check, then the material left between a hole and the lowest pocket floor
      const room = GRID.pitch / 2 - GRID.holeSpacing - 1;
      if (holes.magnets && holes.fit.magnetD > room) out.push({ code: 'holefit', max: room });
      let low = -1;
      items.forEach((item, i) => { if (depthOf(S, item) > 0 && (low < 0 || depthOf(S, item) > depthOf(S, items[low]))) low = i; });
      if (low >= 0) {
        const at = B.h - depthOf(S, items[low]), need = holes.deep + GRID.minHoleMaterial;
        // a pocket already refused as too deep for the body is not reported twice
        if (at < need - 1e-9 && depthOf(S, items[low]) <= B.maxDepth + 1e-9) out.push({ code: 'holes', i: low, depth: +holes.deep.toFixed(2), floor: +at.toFixed(2), need: +need.toFixed(2) });
      }
    }
    const boxes = shapes.map((c) => c.bounds());
    for (let i = 0; i < shapes.length; i++) for (let j = i + 1; j < shapes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.min[0] >= b.max[0] || b.min[0] >= a.max[0] || a.min[1] >= b.max[1] || b.min[1] >= a.max[1]) continue;
      const hit = shapes[i].intersect(shapes[j]);
      if (hit.area() > 0.01) out.push({ code: 'overlap', i, j });
      hit.delete?.();
    }
    return out;
  } finally {
    inner.delete?.();
    for (const c of shapes) c.delete?.();
  }
}

function extrudeTris(M, cs, z0, height) {
  const man = M.Manifold.extrude(cs, height), g = man.getMesh(), out = [];
  const P = (i) => [g.vertProperties[i * g.numProp], g.vertProperties[i * g.numProp + 1], g.vertProperties[i * g.numProp + 2] + z0];
  for (let i = 0; i < g.triVerts.length; i += 3) out.push([P(g.triVerts[i]), P(g.triVerts[i + 1]), P(g.triVerts[i + 2])]);
  man.delete?.();
  return out;
}

export function traySolid(o = {}) {
  const { M, join, cut } = o, S = cleanSettings(o.settings), items = (o.items || []).map(cleanItem).filter(Boolean);
  if (!M || typeof join !== 'function' || typeof cut !== 'function') throw refuse('lib');
  if (!items.length) throw refuse('none');
  if (items.length > TRAY.maxTools) throw refuse('many', { max: TRAY.maxTools });
  const B = bodyOf(S);
  const problems = checkTray(M, S, items);
  if (problems.length) throw refuse(problems[0].code, problems[0]);
  const ring = ringPts(0, 0, B.w / 2, B.d / 2, B.r);
  let tris;
  if (S.kind === 'block') {
    const fit = cleanFit(), parts = [];
    for (let i = 0; i < S.u; i++) for (let j = 0; j < S.v; j++) {
      const cx = (i - (S.u - 1) / 2) * GRID.pitch, cy = (j - (S.v - 1) / 2) * GRID.pitch;
      parts.push(loft(footLevels(fit).map(([z, hw, r]) => [z, ringPts(cx, cy, hw, hw, r)])));
    }
    parts.push(loft([[FOOT_HEIGHT, ring], [B.h, ring]]));
    tris = join(parts);
  } else tris = loft([[0, ring], [B.h, ring]]);
  const before = volume(tris);
  const cutters = items.map((item) => {
    const cs = pocketShape(M, S, item), depth = depthOf(S, item);
    try { return extrudeTris(M, cs, B.h - depth, depth + 1); } finally { cs.delete?.(); }
  });
  const holes = holesOf(S);
  if (holes) cutters.push(...footHoles(S.u, S.v, holes.kind, holes.fit));
  tris = cut(tris, cutters);
  const e = extent(tris);
  return { tris, stats: { width: e.width, depth: e.depth, height: e.height, volume: volume(tris), removed: before - volume(tris), triangles: tris.length, tools: items.length, holes: holes ? holes.magnets + holes.screws : 0, kind: S.kind, units: S.kind === 'block' ? [S.u, S.v, S.n] : null } };
}

/* ---------- arranging ---------- */
const boundsOfShape = (M, S, item) => { const cs = pocketShape(M, S, item), b = cs.bounds(); cs.delete?.(); return b; };

/** Pack the pockets' boxes into the top with `gap` between them (and to the edge), largest first; a quarter turn where that fits
 *  better. What does not fit stays where it was and is listed. */
export function arrange(M, S, items) {
  const B = bodyOf(S), edge = Math.max(S.gap, TRAY.edge), gap = Math.max(S.gap, 0.05);
  const W = B.w - 2 * edge, D = B.d - 2 * edge;
  const out = items.map((it) => ({ ...it })), unfit = [];
  const prepared = out.map((item, i) => ({
    i, turns: [0, 90].map((add) => {
      const t = { ...item, x: 0, y: 0, angle: (item.angle + add) % 360 }, b = boundsOfShape(M, S, t);
      return { angle: t.angle, w: b.max[0] - b.min[0], d: b.max[1] - b.min[1], cx: (b.min[0] + b.max[0]) / 2, cy: (b.min[1] + b.max[1]) / 2 };
    }),
  }));
  prepared.sort((a, b) => b.turns[0].w * b.turns[0].d - a.turns[0].w * a.turns[0].d);
  // free rectangles (from the back left corner), each placed box padded by the gap
  let free = [{ x: 0, y: 0, w: W + gap, d: D + gap }];
  const placed = [];
  for (const p of prepared) {
    let best = null;
    for (const t of p.turns) for (const f of free) {
      const w = t.w + gap, d = t.d + gap;
      if (w > f.w + 1e-6 || d > f.d + 1e-6) continue;
      const score = [f.y + d, f.x];
      if (!best || score[0] < best.score[0] - 1e-6 || (Math.abs(score[0] - best.score[0]) <= 1e-6 && score[1] < best.score[1])) best = { t, x: f.x, y: f.y, w, d, score };
    }
    if (!best) { unfit.push(p.i); continue; }
    placed.push({ i: p.i, ...best });
    const next = [];
    for (const f of free) {
      if (best.x >= f.x + f.w || best.x + best.w <= f.x || best.y >= f.y + f.d || best.y + best.d <= f.y) { next.push(f); continue; }
      if (best.x > f.x) next.push({ x: f.x, y: f.y, w: best.x - f.x, d: f.d });
      if (best.x + best.w < f.x + f.w) next.push({ x: best.x + best.w, y: f.y, w: f.x + f.w - best.x - best.w, d: f.d });
      if (best.y > f.y) next.push({ x: f.x, y: f.y, w: f.w, d: best.y - f.y });
      if (best.y + best.d < f.y + f.d) next.push({ x: f.x, y: best.y + best.d, w: f.w, d: f.y + f.d - best.y - best.d });
    }
    free = next.filter((a, i) => !next.some((b, j) => i !== j && a.x >= b.x - 1e-9 && a.y >= b.y - 1e-9 && a.x + a.w <= b.x + b.w + 1e-9 && a.y + a.d <= b.y + b.d + 1e-9 && (j < i || a.w * a.d < b.w * b.d)));
  }
  // the whole arrangement is set in the middle of the top; "front" of the packing is the back of the tray
  const usedW = Math.max(0, ...placed.map((p) => p.x + p.w - gap)), usedD = Math.max(0, ...placed.map((p) => p.y + p.d - gap));
  for (const p of placed) {
    out[p.i].angle = p.t.angle;
    out[p.i].x = +(-usedW / 2 + p.x + p.t.w / 2 - p.t.cx).toFixed(3);
    out[p.i].y = +(usedD / 2 - p.y - p.t.d / 2 - p.t.cy).toFixed(3);
  }
  return { items: out, unfit: unfit.sort((a, b) => a - b) };
}

/** The tray (or the block's units) and its height set to hold the tools as they lie now, with the gap round them. */
export function fitToTools(M, S, items) {
  if (!items.length) return { settings: S, items };
  const boxes = items.map((it) => boundsOfShape(M, S, it));
  const x0 = Math.min(...boxes.map((b) => b.min[0])), x1 = Math.max(...boxes.map((b) => b.max[0])), y0 = Math.min(...boxes.map((b) => b.min[1])), y1 = Math.max(...boxes.map((b) => b.max[1]));
  const edge = Math.max(S.gap, TRAY.edge), w = x1 - x0 + 2 * edge, d = y1 - y0 + 2 * edge, deep = Math.max(...items.map((it) => depthOf(S, it)));
  const fit = cleanFit(), units = (mm) => clamp(Math.ceil((mm + 2 * fit.clearance) / GRID.pitch - 1e-6), 1, MAX_BIN_UNITS);
  // the least a pocket floor may sit above the bottom: the floor over the feet, or what the holes under them need
  const under = Math.max(FOOT_HEIGHT + S.floor, holesOf(S) ? holesOf(S).deep + GRID.minHoleMaterial : 0);
  const settings = cleanSettings(S.kind === 'block'
    ? { ...S, u: units(w), v: units(d), n: Math.max(S.n, Math.ceil((deep + under) / GRID.unit - 1e-6)) }
    : { ...S, l: Math.ceil(w - 1e-6), w: Math.ceil(d - 1e-6), h: Math.max(S.h, Math.ceil(deep + S.floor - 1e-6)) });
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return { settings, items: items.map((it) => ({ ...it, x: +(it.x - mx).toFixed(3), y: +(it.y - my).toFixed(3) })) };
}
