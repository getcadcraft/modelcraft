/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: Error.message text for developers and Node tests; the dialog shows the keyed sentence frame.err.<code> chosen by e.code */
/**
 * picture-frame-two.js — Picture frame for two pictures of one size (picture-frame-solid.js builds the single frame; this file
 * adds the two layouts). DOM-free, millimetres, z up, the back on z = 0.
 *
 *   layoutSolid(o)   o.layout 'one' (or none) → frameSolid(o), unchanged
 *                    'side'  one frame with two openings and a middle bar `middleW` wide (window edge to window edge, 0 = twice
 *                            the lip plus 6) that has the moulding's height and a rabbet on each side
 *                    'hinge' two frames joined along their inner sides by a hinge printed in place, its pin along y
 *   Both need o.join and o.cut (the solid library).
 *
 *   The hinge: each knuckle stands on a column that rises from the back (the plate) and ends half round about the pin, which
 *   lies level with the top of the moulding. So the pair prints flat with nothing hanging over, and folds until the fronts
 *   meet. The columns of the two frames alternate along the pin with `hingePlay` between them; the pin is part of the left
 *   frame and runs in bores in the right frame's knuckles.
 *
 *   openedRight(res, opening)  the right frame's triangles with the pair opened `opening` degrees (180 = flat, 0 = closed)
 *   standRange(a, b, axisZ)    the openings at which the standing pair keeps its center of mass over its footprint
 */
import { frameSolid, sectionOf, geom, prism, cylinder, volume, tabSpots, buttonSpots, buttonSolids, buttonsFit, BUTTON, MAX_TRIS, GROUP_MAX_TRIS } from './picture-frame-solid.js';

export const LAYOUTS = ['one', 'side', 'hinge'];
/** Hinge sizes in mm: knuckle radius, pin radius; knuckles are odd, the least knuckle width. */
export const HINGE = { R: 3.5, pinR: 1.5, minN: 3, maxN: 15, n: 5, play: 0.3, playMin: 0.15, playMax: 0.8, minW: 2, share: 0.6 };
/** The pair stands when tipping it over would take at least this angle. */
export const STAND_TIP = 5;

const refuse = (why, msg, extra = {}) => Object.assign(new Error(msg), { code: 'layout', why }, extra);
export const middleWidth = (o) => (o.middleW > 0 ? o.middleW : 2 * o.lip + 6);
const move = (tris, dx) => tris.map((t) => t.map(([x, y, z]) => [x + dx, y, z]));
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const box = (x0, y0, z0, x1, y1, z1) => prism(rect(x0, y0, x1, y1), z0, z1);

function extent(tris) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  return { lo, hi };
}
const defaults = (o) => ({ glassT: 2, matT: 0, backT: 3, lip: 5, clear: 0.5, maxOverhang: 45, mouldW: 20, mouldH: 12, profile: 'ogee', edge: 'round', outline: 'rect', tabs: 0, hangers: 'none', ...o });
function checkPicture(o) {
  if (!(o.picW >= 10 && o.picW <= 1000 && o.picH >= 10 && o.picH <= 1000)) throw Object.assign(new Error('size'), { code: 'size', min: 10, max: 1000 });
  if (o.outline !== 'rect' && o.outline !== 'rounded') throw refuse('two_outline', 'two pictures take a rectangle or a rounded rectangle');
  if (o.split) throw refuse('two_split', 'splitting is for one picture');
  if (typeof o.cut !== 'function' || typeof o.join !== 'function') throw Object.assign(new Error('two pictures need the solid library'), { code: 'cut' });
}

export function layoutSolid(o = {}) {
  if (!o.layout || o.layout === 'one') return frameSolid(o);
  if (o.layout === 'side') return sideSolid(defaults(o));
  if (o.layout === 'hinge') return hingeSolid(defaults(o));
  throw refuse('x', 'unknown layout');
}

/* ---------- side by side ---------- */
function sideSolid(o) {
  checkPicture(o);
  const { lip, clear } = o, M = middleWidth(o), least = Math.max(2 * lip + 2, 2 * (lip + clear) + 0.2);
  if (!(M >= least - 1e-9)) throw refuse('middle', 'the middle bar is too narrow for the lips', { min: least });
  if (!(M <= 200)) throw refuse('middle_wide', 'the middle bar is too wide', { max: 200 });
  const withButtons = !!(o.buttons && o.tabs > 0 && buttonsFit(o));
  const play = o.play ?? 0.3;
  if (withButtons && !(play >= BUTTON.playMin - 1e-9 && play <= BUTTON.playMax + 1e-9)) throw Object.assign(new Error('play'), { code: 'play', min: BUTTON.playMin, max: BUTTON.playMax });
  const big = frameSolid({ ...o, layout: 'one', picW: 2 * o.picW + M - 2 * lip, twin: true, deep: withButtons, tabs: 0, buttons: false, split: false });
  const sec = big.rings.sec, G = big.rings.geom, H = o.mouldH;
  const top = extent(big.tris).hi[2], bw = M / 2 - lip - clear, by = o.picH / 2 - lip, cx = M / 2 + o.picW / 2 - lip, ov = 0.5;
  const parts = [big.tris, box(-bw, -(o.picH / 2 + clear + ov), 0, bw, o.picH / 2 + clear + ov, sec.depth + 0.2), box(-M / 2, -(by + ov), sec.depth, M / 2, by + ov, Math.min(H, top))];
  if (G.kind === 'rounded') {
    // the corners beside the middle bar are rounded like the outer ones: a square less a quarter round, at the window and at the step
    const R = G.R, rw = R - lip, rr = R + clear, zw = Math.max(...sec.pts.filter(([s]) => Math.abs(s) < 1e-9).map((p) => p[1]));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const c = [sx * (M / 2 + rw), sy * (o.picH / 2 - R)];
      const corner = (wallX, wallY, r, z0, z1) => o.cut(box(Math.min(c[0], wallX - sx * ov), Math.min(c[1], wallY + sy * ov), z0, Math.max(c[0], wallX - sx * ov), Math.max(c[1], wallY + sy * ov), z1), cylinder([c[0], c[1], z0 - 1], [c[0], c[1], z1 + 1], r, 64));
      parts.push(corner(sx * (M / 2), sy * by, rw, sec.depth, zw), corner(sx * bw, sy * (o.picH / 2 + clear), rr, 0, sec.depth + 0.2));
    }
  }
  let tris = o.join(parts);

  // tabs and turn buttons per opening: along the bottom and the top, and twice as many on the outer side (the middle bar is too narrow for them)
  const open = { ...o, layout: 'one', buttons: withButtons, split: false, deep: withButtons };
  const Go = geom(open), so = sectionOf(open), cnt = Math.max(1, Math.round(o.tabs)), backW = o.mouldW - so.sr;
  const openings = [{ dx: -cx, side: -1 }, { dx: cx, side: 1 }];
  const spots = { ...(big.spots || {}) };
  let buttons = 0, buttonsLeft = 0;
  if (o.tabs > 0 && !withButtons) {
    const L = Math.min(8, backW - 3), W = 14, D = Math.min(2, so.z0 - 1);
    if (!(L >= 3 && D >= 0.8)) throw Object.assign(new Error('tabs'), { code: 'tabs', max: backW });
    const t = so.sr + 1 + L / 2 - lip;
    spots.tabs = [];
    for (const op of openings) {
      const once = tabSpots(Go, open, t, cnt, W), twice = tabSpots(Go, open, t, 2 * cnt, W);
      const outer = twice.filter((sp) => sp.nx === op.side);
      const list = [...once.filter((sp) => sp.ny !== 0), ...outer];
      list.forEach((sp, i) => {
        const e = 0.12 * (i % (2 * cnt)), x = sp.x + sp.nx * e + op.dx, y = sp.y + sp.ny * e, ex = [-sp.ny, sp.nx];
        const poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + sp.nx * b * L / 2 + ex[0] * a * W / 2, y + sp.ny * b * L / 2 + ex[1] * a * W / 2]);
        tris = o.cut(tris, prism(poly, -1, D));
        spots.tabs.push({ x, y, nx: sp.nx, ny: sp.ny });
      });
    }
  }
  if (withButtons) {
    spots.buttons = [];
    const bars = [];
    for (const op of openings) {
      const hangs = (big.spots.hangs ?? []).map((h) => ({ ...h, x: h.x - op.dx }));
      const got = buttonSpots(Go, open, so, play, hangs, op.side > 0 ? [cnt, 2 * cnt, cnt, 0] : [cnt, 0, cnt, 2 * cnt]);
      buttons += got.spots.length; buttonsLeft += got.left;
      for (const b0 of got.spots) {
        const b = { ...b0, x: b0.x + op.dx }, m = buttonSolids(b, play, o.cut);
        tris = o.join([o.cut(tris, m.pocket), m.pin, m.head]);
        bars.push(m.bar);
        spots.buttons.push(b);
      }
    }
    tris = tris.concat(...bars);
  } else if (o.buttons && o.tabs > 0) buttonsLeft = 8 * cnt;
  return finish(o, tris, { ...big.stats, rabbetDepth: sec.depth, rabbetW: o.picW + 2 * clear, rabbetH: o.picH + 2 * clear, windowW: o.picW - 2 * lip, windowH: o.picH - 2 * lip, middleW: M, buttons, buttonsLeft, buttonsNarrow: !!(o.buttons && o.tabs > 0 && !withButtons), backW }, { spots, rings: big.rings });
}

function finish(o, tris, stats, more) {
  if (tris.length > MAX_TRIS) throw Object.assign(new Error('triangles'), { code: 'size', triangles: tris.length });
  const e = extent(tris);
  return { ...more, tris, stats: { ...stats, width: e.hi[0] - e.lo[0], depth: e.hi[1] - e.lo[1], height: e.hi[2] - e.lo[2], triangles: tris.length, volume: volume(tris) / 1000, mesh: tris.length > GROUP_MAX_TRIS } };
}

/* ---------- hinged ---------- */
/** A convex outline in (x, z) drawn out along y from y0 to y1. */
function alongY(poly, y0, y1) {
  return prism(poly, y0, y1).map((t) => [t[0], t[2], t[1]].map(([x, z, y]) => [x, y, z]));
}
/** A knuckle's column: from the plate up to the pin, half round over it, joined to the frame side at x = `wall` (dir −1 left, +1 right). */
function column(wall, dir, axisZ, y0, y1) {
  const R = HINGE.R, seg = 12, P = [[wall, 0], [-dir * R, 0]];
  for (let i = 0; i <= seg; i++) { const a = (Math.PI * i) / seg; P.push([-dir * R * Math.cos(a), axisZ + R * Math.sin(a)]); }
  P.push([wall, axisZ]);
  return alongY(P, y0, y1);
}

function hingeSolid(o) {
  checkPicture(o);
  if (o.hangers !== 'none' || o.hang) throw refuse('hinge_hang', 'a hinged pair stands; it takes no hangers');
  const play = o.hingePlay ?? HINGE.play, n = o.knuckles ?? HINGE.n;
  if (!(play >= HINGE.playMin - 1e-9 && play <= HINGE.playMax + 1e-9)) throw refuse('hinge_play', 'the hinge play is out of range', { min: HINGE.playMin, max: HINGE.playMax });
  if (!(Number.isInteger(n) && n >= HINGE.minN && n <= HINGE.maxN && n % 2 === 1)) throw refuse('knuckles', 'an odd number of knuckles from 3 to 15', { min: HINGE.minN, max: HINGE.maxN });
  const one = frameSolid({ ...o, layout: 'one', hangers: 'none', hang: false, split: false });
  const G = one.rings.geom, Wo = o.picW / 2 - o.lip + o.mouldW, outerH = o.picH + 2 * (o.mouldW - o.lip);
  const straight = G.kind === 'rounded' ? 2 * (G.b - G.R) : outerH - 2;
  const L = o.hingeL > 0 ? o.hingeL : Math.min(HINGE.share * outerH, straight);
  if (!(L <= straight + 1e-9)) throw refuse('hinge_long', 'the hinge is longer than the straight side', { max: straight });
  const w = (L - (n - 1) * play) / n;
  if (!(w >= HINGE.minW - 1e-9)) throw refuse('hinge_short', 'the hinge is too short for its knuckles', { min: n * HINGE.minW + (n - 1) * play });
  const axisZ = extent(one.tris).hi[2], half = HINGE.R + play, off = half + Wo, ov = 0.5;
  const at = (i) => { const y0 = -L / 2 + i * (w + play); return [y0, y0 + w]; };
  const left = [move(one.tris, -off)], right = [move(one.tris, off)];
  for (let i = 0; i < n; i++) {
    const [y0, y1] = at(i);
    if (i % 2 === 0) left.push(column(-half - ov, -1, axisZ, y0, y1)); else right.push(column(half + ov, 1, axisZ, y0, y1));
  }
  left.push(cylinder([0, -L / 2 + 0.2, axisZ], [0, L / 2 - 0.2, axisZ], HINGE.pinR, 24));
  const a = o.join(left);
  // the bore is drawn round the outside of its circle, so the gap to the pin is never under the play
  const b = o.cut(o.join(right), cylinder([0, -L / 2 - 1, axisZ], [0, L / 2 + 1, axisZ], (HINGE.pinR + play) / Math.cos(Math.PI / 24), 24));
  const stand = standRange(a, b, axisZ);
  const s = one.stats;
  return finish(o, a.concat(b), { ...s, buttons: 2 * s.buttons, buttonsLeft: 2 * s.buttonsLeft }, {
    rings: one.rings, spots: one.spots, shells: { a, b }, stand, hinge: { axisZ, half, R: HINGE.R, pinR: HINGE.pinR, play, n, L, w },
  });
}

const turnXZ = (x, z, axisZ, th) => [x * Math.cos(th) - (z - axisZ) * Math.sin(th), axisZ + x * Math.sin(th) + (z - axisZ) * Math.cos(th)];
/** The right frame with the pair opened `opening` degrees (180 = flat as printed, 0 = the fronts together). */
export function openedRight(res, opening) {
  const th = ((180 - opening) * Math.PI) / 180, az = res.hinge.axisZ;
  return res.shells.b.map((t) => t.map(([x, y, z]) => { const [nx, nz] = turnXZ(x, z, az, th); return [nx, y, nz]; }));
}

/** Volume, and center of mass, of a closed skin. */
export function massOf(tris) {
  let v = 0; const c = [0, 0, 0];
  for (const [a, b, d] of tris) {
    const k = (a[0] * (b[1] * d[2] - b[2] * d[1]) + a[1] * (b[2] * d[0] - b[0] * d[2]) + a[2] * (b[0] * d[1] - b[1] * d[0])) / 6;
    v += k; for (let i = 0; i < 3; i++) c[i] += (k * (a[i] + b[i] + d[i])) / 4;
  }
  return { volume: v, at: c.map((x) => x / v) };
}

function hull(P) {
  const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(S), ...half(S.slice().reverse())];
}
/** How far p lies inside the counter-clockwise convex polygon (negative outside). */
function inside(p, H) {
  let d = Infinity;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > 1e-9) d = Math.min(d, ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L);
  }
  return d;
}
/** The footprint and center of mass, seen from above, of the pair standing on its bottom edges and opened `opening` degrees. */
export function standAt(a, b, axisZ, opening) {
  const th = ((180 - opening) / 2) * (Math.PI / 180), ymin = Math.min(extent(a).lo[1], extent(b).lo[1]);
  const A = massOf(a), B = massOf(b), pa = turnXZ(A.at[0], A.at[2], axisZ, -th), pb = turnXZ(B.at[0], B.at[2], axisZ, th);
  const V = A.volume + B.volume, com = [(pa[0] * A.volume + pb[0] * B.volume) / V, (pa[1] * A.volume + pb[1] * B.volume) / V];
  const height = (A.at[1] * A.volume + B.at[1] * B.volume) / V - ymin;
  const foot = [];
  for (const [tris, sign] of [[a, -1], [b, 1]]) for (const t of tris) for (const p of t) if (p[1] < ymin + 1e-3) foot.push(turnXZ(p[0], p[2], axisZ, sign * th));
  const H = hull(foot), margin = height * Math.tan((STAND_TIP * Math.PI) / 180), d = inside(com, H);
  return { com, footprint: H, height, margin, depth: d, stands: d >= margin };
}
/** {from, to}: the widest run of openings (whole degrees, 0 to 180) at which the pair stands; null when it never does. */
export function standRange(a, b, axisZ) {
  // the footprint and the masses are worked out once; only the turn changes
  let best = null, run = null;
  const A = a, B = b, ymin = Math.min(extent(A).lo[1], extent(B).lo[1]);
  const ma = massOf(A), mb = massOf(B), V = ma.volume + mb.volume, height = (ma.at[1] * ma.volume + mb.at[1] * mb.volume) / V - ymin;
  const low = (tris) => hull(tris.flat().filter((p) => p[1] < ymin + 1e-3).map((p) => [p[0], p[2]]));
  const fa = low(A), fb = low(B), margin = height * Math.tan((STAND_TIP * Math.PI) / 180);
  for (let w = 0; w <= 180; w++) {
    const th = ((180 - w) / 2) * (Math.PI / 180), pa = turnXZ(ma.at[0], ma.at[2], axisZ, -th), pb = turnXZ(mb.at[0], mb.at[2], axisZ, th);
    const com = [(pa[0] * ma.volume + pb[0] * mb.volume) / V, (pa[1] * ma.volume + pb[1] * mb.volume) / V];
    const H = hull([...fa.map(([x, z]) => turnXZ(x, z, axisZ, -th)), ...fb.map(([x, z]) => turnXZ(x, z, axisZ, th))]);
    if (inside(com, H) >= margin) {
      run = run && run.to === w - 1 ? { from: run.from, to: w } : { from: w, to: w };
      if (!best || run.to - run.from > best.to - best.from) best = run;
    } else run = null;
  }
  return best;
}
