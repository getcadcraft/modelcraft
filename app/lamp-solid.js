/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: Error.message text for developers and Node tests; the dialog shows the keyed sentence vase.err.<code> chosen by e.code */
/**
 * lamp-solid.js — Vase and pot, the two other things it makes (0.15 MW.806): a lamp shade with a fitter ring on spokes, and a
 * night light (a base with a pocket and a cable notch, and a shade closed at the top that sits on the base's lip). The body,
 * cross-section, twist, pattern and wall are the vase's own (vase-solid.js). DOM-free; millimetres, z up, on z = 0.
 *
 *   shadeSolid(o)      → {tris, stats, inner, spokes, ring, parts} one closed solid, open at both ends. o: the vase's body
 *                        settings, o.ring {at: 'top'|'bottom', hole, width, thick}, o.spokes {count, width}, o.union(list of
 *                        closed triangle lists) → triangles (print-solid.js booleanTris 'union').
 *   nightSolids(o)     → {shade, base, stats} o.base {height, lip, gap, pocket, depth, notchW, notchH}; o.cut(keep, cutter) → triangles.
 *   bulbShape(b)       → [[radius, distance from its base]…] of the plain bulb drawn for clearance (never made).
 *   bulbGap(tris, b)   → the smallest signed distance from the surfaces to that bulb (negative: they overlap). b {dia, length,
 *                        z0, dir}: z0 the height of the bulb's base, dir +1 pointing up, −1 pointing down.
 *   Refusals throw an Error with .code.
 */
import { MAX_TRIS, GROUP_MAX_TRIS, MIN_WALL, offsetRing, section, volume, profileFn, levelsOf, makeRing, builder, extent, segDist, checkCommon, withPieces } from './vase-solid.js';

const refuse = (code, msg, extra = {}) => Object.assign(new Error(msg), { code }, extra);
const TAU = Math.PI * 2;
const RING_N = 96;

export const lampRows = (height) => Math.max(20, Math.min(80, Math.round(height / 3 / 20) * 20));

/** The distance from the axis to a ring of plan points along the direction a (the nearest crossing). */
function radiusAt(ring, a) {
  const dx = Math.cos(a), dy = Math.sin(a);
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], s1 = dx * p[1] - dy * p[0], s2 = dx * q[1] - dy * q[0];
    if ((s1 <= 0 && s2 > 0) || (s1 > 0 && s2 <= 0)) {
      const t = s1 / (s1 - s2), d = (p[0] + t * (q[0] - p[0])) * dx + (p[1] + t * (q[1] - p[1])) * dy;
      if (d > 0 && d < best) best = d;
    }
  }
  return best;
}
const inRadius = (ring) => { let r = Infinity; for (let i = 0; i < ring.length; i++) r = Math.min(r, segDist([0, 0, 0], [...ring[i], 0], [...ring[(i + 1) % ring.length], 0])); return r; };
const circle = (r, n = RING_N) => [...Array(n)].map((_, j) => [r * Math.cos((TAU * j) / n), r * Math.sin((TAU * j) / n)]);

/** The vase's wall on its own: open at the foot, and open or closed (with the wall's thickness) at the top. */
function skin(o, closedTop) {
  const wall = o.wall ?? 2, H = o.height, n = Math.max(24, Math.round((o.n ?? 96) / 4) * 4);
  checkCommon({ ...o, hollow: true, wall });
  if (!(H > 0) || !(o.width > 0)) throw refuse('profile', 'the height and width must be above zero');
  const rows = o.rows ?? lampRows(H);
  const pf = profileFn(o, wall), lv = levelsOf(o, rows, pf.c, pf.part);
  const secA = section(o.section || 'round', n, o.sectionOpt || o), secB = o.top && o.top !== 'same' ? section(o.top, n, o.topOpt || {}) : secA;
  const mk = makeRing(o, n, pf, secA, secB);
  const slope = (f) => { if (pf.part.flat(f)) return 1; const e = 1e-3, hi = Math.min(1, f + e), lo = Math.max(0, f - e), d = (pf.r(hi) - pf.r(lo)) / (hi - lo) / H; return 1 / Math.sqrt(1 + d * d); };
  const insetRing = (f, k = 1) => offsetRing(mk.ring(f), (-wall * k) / Math.max(0.5, slope(f)));
  const fTop = closedTop ? (H - wall) / H : 1;
  if (!(fTop > 0.1)) throw refuse('wall', 'the wall is too thick for this height', { min: MIN_WALL });
  const inRows = closedTop ? Math.max(2, Math.round(rows * fTop)) : lv.length - 1;
  let fIn = [...lv];
  if (closedTop) {
    fIn = [...Array(inRows + 1)].map((_, m) => (fTop * m) / inRows);
    fIn = withPieces(fIn, pf.part, rows);   // the inside turns upright where the outside does
  }
  const B = builder();
  const outer = lv.map((f) => B.add(mk.ring(f), f * H));
  const innerPts = fIn.map((f) => insetRing(f)), inner = fIn.map((f, m) => B.add(innerPts[m], f * H));
  for (let k = 0; k < outer.length - 1; k++) B.strip(outer[k], outer[k + 1]);
  for (let m = 0; m < inner.length - 1; m++) B.strip(inner[m + 1], inner[m]);
  B.strip(inner[0], outer[0]);   // the lower rim, facing down
  const oT = outer[outer.length - 1], iT = inner[inner.length - 1];
  if (closedTop) { B.fan(B.centre(oT, H), oT, true); B.fan(B.centre(iT, fTop * H), iT, false); }
  else B.strip(oT, iT);   // the upper rim, facing up
  const tris = B.out(), V = B.V;
  // the inside surface by itself, for the bulb
  const inside = [];
  const P = (i) => V[i];
  for (let m = 0; m < inner.length - 1; m++) for (let j = 0; j < n; j++) { const j1 = (j + 1) % n; inside.push([P(inner[m][j]), P(inner[m][j1]), P(inner[m + 1][j1])], [P(inner[m][j]), P(inner[m + 1][j1]), P(inner[m + 1][j])]); }
  // the thinnest wall, measured: inner points against the outer rings and their vertical edges near the same height
  let thinnest = Infinity;
  const step = Math.max(1, Math.floor((inner.length - 1) / 30));
  for (let m = 0; m < inner.length; m += step) {
    const z = fIn[m] * H;
    let k0 = 0; while (k0 < lv.length - 1 && lv[k0 + 1] * H < z) k0++;
    for (const id of inner[m]) {
      const p = V[id];
      for (let k = Math.max(0, k0 - 2); k <= Math.min(lv.length - 1, k0 + 3); k++) for (let j = 0; j < n; j++) {
        const d = segDist(p, V[outer[k][j]], V[outer[k][(j + 1) % n]]);
        if (d < thinnest) thinnest = d;
        if (k < lv.length - 1) { const d2 = segDist(p, V[outer[k][j]], V[outer[k + 1][j]]); if (d2 < thinnest) thinnest = d2; }
      }
    }
  }
  let over = 0;
  for (let k = 0; k < outer.length - 1; k++) for (let j = 0; j < n; j++) {
    const p = V[outer[k][j]], q = V[outer[k + 1][j]], dz = q[2] - p[2];
    if (dz <= 1e-9) continue;
    const d = ((q[0] - p[0]) * p[0] + (q[1] - p[1]) * p[1]) / (Math.hypot(p[0], p[1]) || 1);
    if (d > 0) over = Math.max(over, (Math.atan2(d, dz) * 180) / Math.PI);
  }
  return { tris, inside, thinnest, overhang: over, held: pf.held || mk.held, rows, n, H, wall, ring: (f) => mk.ring(f), insetRing };
}

function statsOf(tris, s, extra = {}) {
  if (tris.length > MAX_TRIS) throw refuse('size', 'this makes ' + tris.length + ' triangles, more than ' + MAX_TRIS + ' allowed', { triangles: tris.length, max: s.rows });
  const ex = extent(tris);
  return { width: ex.width, depth: ex.depth, height: ex.height, triangles: tris.length, volume: volume(tris) / 1000, thinnest: s.thinnest, overhang: s.overhang, held: s.held, rows: s.rows, n: s.n, mesh: tris.length > GROUP_MAX_TRIS, ...extra };
}

/* ---------- exact coordinates after a union or a cut ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The solid library answers in 32-bit coordinates, which leaves flat facets very slightly uneven (the print check can read
 *  that as a part passing through itself). Each corner of the answer goes back to the 64-bit corner it came from; a new
 *  corner (where two parts meet) goes onto the planes of the input triangles it lies on. */
function exact(parts, tris) {
  const corners = new Map(), planes = new Map(), memo = new Map();
  const put = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  const cell = (p, d) => [Math.floor(p[0] / d), Math.floor(p[1] / d), Math.floor(p[2] / d)];
  for (const part of parts) for (const t of part) {
    for (const p of t) put(corners, cell(p, 0.5).join(), p);
    const n = cross(sub(t[1], t[0]), sub(t[2], t[0])), l = Math.hypot(n[0], n[1], n[2]);
    if (!(l > 0)) continue;
    const face = { t, n: [n[0] / l, n[1] / l, n[2] / l] };
    const lo = cell([0, 1, 2].map((k) => Math.min(t[0][k], t[1][k], t[2][k]) - 1e-3), 4), hi = cell([0, 1, 2].map((k) => Math.max(t[0][k], t[1][k], t[2][k]) + 1e-3), 4);
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) put(planes, x + ',' + y + ',' + z, face);
  }
  const on = (face, p) => {
    if (Math.abs(dot(sub(p, face.t[0]), face.n)) > 1e-4) return false;
    for (let i = 0; i < 3; i++) { const u = face.t[i], e = sub(face.t[(i + 1) % 3], u); if (dot(cross(e, sub(p, u)), face.n) < -1e-4 * Math.hypot(e[0], e[1], e[2])) return false; }
    return true;
  };
  const fix = (p) => {
    const id = p.join();
    let r = memo.get(id);
    if (r) return r;
    const c = cell(p, 0.5);
    let near = 2e-4;
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const q of corners.get([c[0] + x, c[1] + y, c[2] + z].join()) || []) {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (d < near) { near = d; r = q; }
    }
    if (!r) {
      r = p.slice();
      const under = (planes.get(cell(p, 4).join()) || []).filter((face) => on(face, p));
      for (let it = 0; it < 20; it++) for (const face of under) { const d = dot(sub(r, face.t[0]), face.n); r = [r[0] - d * face.n[0], r[1] - d * face.n[1], r[2] - d * face.n[2]]; }
    }
    memo.set(id, r);
    return r;
  };
  return tris.map((t) => [fix(t[0]).slice(), fix(t[1]).slice(), fix(t[2]).slice()]);
}

/* ---------- the lamp shade ---------- */
/** An annular prism between the radii ri and ro from z0 to z1. */
function annulus(ri, ro, z0, z1) {
  const B = builder(), O = circle(ro), I = circle(ri);
  const o0 = B.add(O, z0), o1 = B.add(O, z1), i0 = B.add(I, z0), i1 = B.add(I, z1);
  B.strip(o0, o1); B.strip(i1, i0); B.strip(o1, i1); B.strip(i0, o0);
  return B.out();
}

/** One spoke along the angle a: from x0 out to where `end(z)` (plan ring) is met, `width` wide, from z0 to z1. */
function spoke(a, x0, width, z0, z1, end) {
  const K = 8, Z = 4, ca = Math.cos(a), sa = Math.sin(a), B = builder(), levels = [];
  for (let k = 0; k <= Z; k++) {
    const z = z0 + ((z1 - z0) * k) / Z;
    // the wall ring turned so that the spoke points along +x
    const ring = end(z).map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]);
    const E = [], S = [];
    for (let i = 0; i <= K; i++) {
      const v = -width / 2 + (width * i) / K;
      let X = Infinity;
      for (let j = 0; j < ring.length; j++) {
        const p = ring[j], q = ring[(j + 1) % ring.length];
        if ((p[1] <= v && q[1] > v) || (p[1] > v && q[1] <= v)) { const x = p[0] + ((v - p[1]) / (q[1] - p[1])) * (q[0] - p[0]); if (x > 0 && x < X) X = x; }
      }
      if (!(X > x0 + 0.05) || X === Infinity) throw refuse('spokereach', 'a spoke does not reach the wall: use narrower spokes or a narrower ring');
      E.push([X * ca - v * sa, X * sa + v * ca]); S.push([x0 * ca - v * sa, x0 * sa + v * ca]);
    }
    levels.push(B.add([...E, ...S.slice().reverse()], z));
  }
  for (let k = 0; k < Z; k++) B.strip(levels[k], levels[k + 1]);
  const last = 2 * K + 1;   // loop index of the start point beside end point i is last − i
  for (const [ids, up] of [[levels[0], false], [levels[Z], true]]) for (let i = 0; i < K; i++) {
    const s0 = ids[last - i], e0 = ids[i], e1 = ids[i + 1], s1 = ids[last - i - 1];
    if (up) { B.T(s0, e0, e1); B.T(s0, e1, s1); } else { B.T(s0, e1, e0); B.T(s0, s1, e1); }
  }
  return B.out();
}

export function shadeSolid(o = {}) {
  const r = o.ring || {}, sp = o.spokes || {};
  const hole = r.hole, rw = r.width ?? 6, th = r.thick ?? 3, count = sp.count ?? 4, sw = sp.width ?? 4;
  const at = r.at === 'bottom' ? 'bottom' : 'top';
  const H = o.height;
  if (!(hole >= 2)) throw refuse('hole', 'the hole must be at least 2 mm');
  if (!(rw >= MIN_WALL && th >= MIN_WALL && th <= H / 4)) throw refuse('ringsize', 'the ring width and thickness must be at least ' + MIN_WALL + ' mm, and the ring no thicker than a quarter of the height', { min: MIN_WALL, max: H / 4 });
  if (!(Number.isInteger(count) && count >= 3 && count <= 8)) throw refuse('spokecount', 'there are 3 to 8 spokes');
  if (!(sw >= MIN_WALL)) throw refuse('spokethin', 'the spokes must be at least ' + MIN_WALL + ' mm wide', { min: MIN_WALL });
  const s = skin(o, false);
  const z0 = at === 'top' ? H - th : 0, z1 = at === 'top' ? H : th;
  // the narrowest inside of the shade over the thickness of the ring
  let inner = Infinity;
  for (let k = 0; k <= 4; k++) inner = Math.min(inner, inRadius(s.insetRing((z0 + (th * k) / 4) / H)));
  const rh = hole / 2, ro = rh + rw;
  if (rh >= inner) throw refuse('bighole', 'the hole is wider than the shade at the ring', { max: 2 * inner });
  if (ro > inner - 0.5) throw refuse('bigring', 'the ring does not fit inside the shade at the ring', { max: 2 * inner });
  const fit = 2 * ro * Math.sin(Math.PI / count);
  if (!(sw < fit)) throw refuse('spokes', 'the spokes are wider than fit round the ring', { max: fit });
  if (typeof o.union !== 'function') throw refuse('cut', 'the shade needs the solid library');
  const mid = (z) => s.insetRing(Math.min(1, Math.max(0, z / H)), 0.5);
  const spokes = [], outerSpokes = [];
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count;
    spokes.push(spoke(a, rh + rw / 2, sw, z0, z1, mid));
    outerSpokes.push(spoke(a, ro, sw, z0, z1, mid));   // the part past the ring, measured against the bulb
  }
  const ringTris = annulus(rh, ro, z0, z1);
  const solids = [s.tris, ringTris, ...spokes];
  const tris = exact(solids, o.union(solids));
  const stats = statsOf(tris, s, { inner: 2 * inner, ringAt: at, ringZ: [z0, z1], spokes: count });
  return { tris, stats, inside: [...s.inside, ...outerSpokes.flat()], parts: { wall: s.tris, ring: ringTris, spokes } };
}

/* ---------- the night light ---------- */
export function nightSolids(o = {}) {
  const b = o.base || {};
  const hb = b.height ?? 12, lip = b.lip ?? 4, gap = b.gap ?? 0.3, pocket = b.pocket ?? 30, depth = b.depth ?? 8, nw = b.notchW ?? 5, nh = b.notchH ?? 6;
  if (!(gap >= 0.1)) throw refuse('gap', 'the gap at the lip must be at least 0.1 mm');
  if (!(lip >= 1 && hb >= 2)) throw refuse('lip', 'the base must be at least 2 mm high and the lip at least 1 mm');
  const s = skin(o, true);
  const H = s.H, n = s.n;
  if (!(lip < H / 2)) throw refuse('lip', 'the lip is too high for the shade');
  const foot = s.ring(0);
  // the lip fits inside the shade over its whole height: the narrowest inside in each direction, then set in by the gap
  const levels = [...Array(9)].map((_, k) => s.insetRing((lip * k) / 8 / H));
  const env = foot.map((p, j) => { const a = Math.atan2(p[1], p[0]); let r = Infinity; for (const q of levels) r = Math.min(r, radiusAt(q, a)); return [r * Math.cos(a), r * Math.sin(a)]; });
  const lipRing = offsetRing(env, -gap);
  const lipIn = inRadius(lipRing), wallMin = Math.max(s.wall, MIN_WALL), top = hb + lip;
  if (!(pocket >= 2)) throw refuse('pocketsmall', 'the pocket must be at least 2 mm across');
  if (!(pocket / 2 <= lipIn - wallMin)) throw refuse('pocket', 'the pocket is wider than the base less the walls', { max: Math.max(0, 2 * (lipIn - wallMin)) });
  if (!(depth >= 1 && depth <= top - MIN_WALL)) throw refuse('depth', 'the pocket is deeper than the base', { max: top - MIN_WALL });
  if (!(nw >= 1 && nw <= pocket)) throw refuse('notchwide', 'the notch must be 1 mm or more and no wider than the pocket', { max: pocket });
  if (!(nh <= top - MIN_WALL)) throw refuse('notch', 'the notch is taller than the base', { max: top - MIN_WALL });
  if (!(nh >= lip + 1)) throw refuse('notchlip', 'the notch is not taller than the lip, so the shade closes it', { min: lip + 1 });
  if (typeof o.cut !== 'function') throw refuse('cut', 'the base needs the solid library');
  const B = builder();
  const o0 = B.add(foot, 0), o1 = B.add(foot, hb), l0 = B.add(lipRing, hb), l1 = B.add(lipRing, top);
  B.fan(B.centre(o0, 0), o0, false); B.strip(o0, o1); B.strip(o1, l0); B.strip(l0, l1); B.fan(B.centre(l1, top), l1, true);
  const puck = B.out();
  const prism = (ring, za, zb) => { const c = builder(), lo = c.add(ring, za), hi = c.add(ring, zb); c.strip(lo, hi); c.fan(c.centre(lo, za), lo, false); c.fan(c.centre(hi, zb), hi, true); return c.out(); };
  let far = 0; for (const [x, y] of foot) far = Math.max(far, Math.hypot(x, y));
  const notch = [[-nw / 2, -(far + 2)], [nw / 2, -(far + 2)], [nw / 2, 0], [-nw / 2, 0]];   // towards the front (−y)
  const hole = prism(circle(pocket / 2), top - depth, top + 1), slot = prism(notch, top - nh, top + 1);
  const base = exact([puck, hole, slot], o.cut(o.cut(puck, hole), slot));
  // the gap as made: the lip's outline against the inside of the shade over the lip's height
  let got = Infinity;
  for (let j = 0; j < n; j++) {
    const a = lipRing[j], c = lipRing[(j + 1) % n];
    for (const p of [a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]]) for (const q of levels) for (let k = 0; k < q.length; k++) got = Math.min(got, segDist([p[0], p[1], 0], [...q[k], 0], [...q[(k + 1) % q.length], 0]));
  }
  const ex = extent(base);
  if (base.length > MAX_TRIS) throw refuse('size', 'too many triangles', { triangles: base.length });
  return {
    shade: { tris: s.tris, stats: statsOf(s.tris, s) },
    base: { tris: base, stats: { width: ex.width, depth: ex.depth, height: ex.height, triangles: base.length, volume: volume(base) / 1000, mesh: base.length > GROUP_MAX_TRIS, seat: hb, pocket, pocketDepth: depth, wall: lipIn - pocket / 2, gap: got, notchW: nw, notchH: nh } },
  };
}

/* ---------- the bulb, for clearance only ---------- */
export function bulbShape(b) {
  const R = b.dia / 2, L = b.length, pts = [];
  if (!(R > 0 && L > 0)) throw refuse('bulb', 'the bulb diameter and length must be above zero');
  const N = 40;
  if (L >= b.dia) {
    const rn = 0.45 * R, neck = L - R;
    for (let i = 0; i <= N; i++) { const u = i / N; pts.push([rn + (R - rn) * u * u * (3 - 2 * u), neck * u]); }
    for (let i = 1; i <= N; i++) { const a = (Math.PI / 2) * (i / N); pts.push([R * Math.cos(a), neck + R * Math.sin(a)]); }
    pts[pts.length - 1][0] = 0;
    pts.unshift([0, 0]);
  } else {
    for (let i = 0; i <= 2 * N; i++) { const a = -Math.PI / 2 + (Math.PI * i) / (2 * N); pts.push([i === 0 || i === 2 * N ? 0 : R * Math.cos(a), (L / 2) * (1 + Math.sin(a))]); }
  }
  return pts;
}

/** Signed distance from (radius, distance along the axis from the base) to the bulb: negative inside it. The round end of a
 *  bulb at least as long as it is wide is measured as the circle it is; the neck (and a squat bulb) as short straight pieces. */
function bulbDistance(b) {
  const shape = bulbShape(b), L = b.length, R = b.dia / 2, round = L >= b.dia, c = L - R;
  const line = round ? shape.filter((p) => p[1] <= c + 1e-12) : shape;
  return (rho, t) => {
    let best = Infinity, rAt = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const r0 = line[i][0], t0 = line[i][1], dr = line[i + 1][0] - r0, dt = line[i + 1][1] - t0, l2 = dr * dr + dt * dt;
      let u = l2 > 0 ? ((rho - r0) * dr + (t - t0) * dt) / l2 : 0;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      const x = rho - r0 - u * dr, y = t - t0 - u * dt, d = x * x + y * y;
      if (d < best) best = d;
      if (dt > 0 && t >= t0 && t <= t0 + dt) rAt = Math.max(rAt, r0 + (dr * (t - t0)) / dt);
    }
    best = Math.sqrt(best);
    if (round && t >= c) {
      best = Math.min(best, Math.abs(Math.hypot(rho, t - c) - R));
      if (t <= L) rAt = Math.sqrt(Math.max(0, R * R - (t - c) * (t - c)));
    }
    return t >= 0 && t <= L && rho < rAt ? -best : best;
  };
}

export function bulbGap(tris, b) {
  const dist = bulbDistance(b), dir = b.dir < 0 ? -1 : 1;
  const at = (p) => dist(Math.hypot(p[0], p[1]), dir * (p[2] - b.z0));
  let best = Infinity;
  for (const t of tris) for (const p of t) { const d = at(p); if (d < best) best = d; }
  // the distance changes no faster than the point moves, so a triangle whose centre is far enough cannot hold a smaller one
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  const stack = tris.slice();
  while (stack.length) {
    const [a, c, e] = stack.pop();
    const m = [(a[0] + c[0] + e[0]) / 3, (a[1] + c[1] + e[1]) / 3, (a[2] + c[2] + e[2]) / 3];
    const h = Math.sqrt(Math.max(...[a, c, e].map((p) => (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2)));
    const d = at(m);
    if (d < best) best = d;
    if (d - h >= best - 0.005 || h < 0.4) continue;
    const ac = mid(a, c), ce = mid(c, e), ea = mid(e, a);
    for (const p of [ac, ce, ea]) { const dp = at(p); if (dp < best) best = dp; }
    stack.push([a, ac, ea], [ac, c, ce], [ea, ce, e], [ac, ce, ea]);
  }
  return best;
}
