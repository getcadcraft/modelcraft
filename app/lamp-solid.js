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
 *   baseSolids(o)      → {base, cover, bar?, stats, path} (MW.1371) a lamp base for a bought holder: see the block above it.
 *   SOCKETS            → the cap kinds the base offers, each with editable starting sizes (our own, not a standard).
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

/* ---------- the lamp base (MW.1371) ----------
 * A base that only carries bought parts (holder, cord, plug, switch). z = 0 is the underside; the top face is at z = height.
 *   o: shape 'round' | 'square' | 'vase' (the vase's own body settings are then read from o: body, width, footW, mouthW, …),
 *      height, footW, topW, corner (square), wall,
 *      mount 'cup' (seat, seatDepth, clamp) | 'tube' (tube, nutShape 'hex'|'round', nut, nutDepth),
 *      cord (channel width), exit 'side' | 'under', grip 'bar' | 'grommet' (grommet),
 *      weight 'round' | 'rect' | 'none' (weightD | weightW, weightL; weightH), clear (cover clearance),
 *      collar null | {hole, thick} (the shade ring of shadeSolid), union(list), cut(keep, cutter).
 * The top plate holds the seat (or the nut); the rest is hollow and closed by the cover, which carries the weight pocket and
 * the feet recesses. The cord way is the line `path`: down from the seat, turns of 3 × the channel width, out at the exit.
 */
export const SOCKETS = { e27: { seat: 40, seatDepth: 25 }, e14: { seat: 28, seatDepth: 20 }, b22: { seat: 40, seatDepth: 25 }, gu10: { seat: 36, seatDepth: 20 } };
export const BASE = { coverT: 3, rimH: 3, rimW: 1.6, post: 4, pilot: 2.5, screw: 3.4, head: 6.5, headT: 1.5, footD: 10, footT: 1, barT: 4, blockL: 10, fence: 1.6, pilotDepth: 10 };

const prismTris = (ring, za, zb) => { const c = builder(), lo = c.add(ring, za), hi = c.add(ring, zb); c.strip(lo, hi); c.fan(c.centre(lo, za), lo, false); c.fan(c.centre(hi, zb), hi, true); return c.out(); };
const disc = (x, y, r, za, zb, n = 40) => prismTris(circle(r, n).map(([a, b]) => [a + x, b + y]), za, zb);
const box = (x0, x1, y0, y1, za, zb) => prismTris([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], za, zb);
/** A wall between two plan outlines of the same point count. */
function band(outer, inner, za, zb) {
  const B = builder(), o0 = B.add(outer, za), o1 = B.add(outer, zb), i0 = B.add(inner, za), i1 = B.add(inner, zb);
  B.strip(o0, o1); B.strip(i1, i0); B.strip(o1, i1); B.strip(i0, o0);
  return B.out();
}
/** A round hole lying along −y: centred on (x = 0, z), from y0 out to y1 (y1 < y0). */
function boreY(r, z, y0, y1, n = 32) {
  const B = builder(), ring = circle(r, n);
  const at = (y) => ring.map(([a, b]) => B.add([[a, y]], z + b)[0]);
  const near = at(y0), far = at(y1);
  B.strip(near, far); B.fan(B.centre(near, z), near, false); B.fan(B.centre(far, z), far, true);
  let tris = B.out();
  // the two caps are fanned about a point at their own y
  tris = tris.map((t) => t.map((p) => p.slice()));
  if (volume(tris) < 0) tris = tris.map(([a, b, c]) => [a, c, b]);
  return tris;
}
/** A rounded square of side s, corner radius c, as 4 × 25 plan points. */
function squareRing(s, c) {
  const h = s / 2, r = Math.max(0.5, Math.min(c, h - 0.5)), out = [];
  for (let q = 0; q < 4; q++) {
    const sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1;
    for (let i = 0; i <= 24; i++) { const a = (Math.PI / 2) * (q + i / 24); out.push([sx * (h - r) + r * Math.cos(a), sy * (h - r) + r * Math.sin(a)]); }
  }
  return out;
}
const hexRing = (flats) => [...Array(6)].map((_, i) => { const a = (TAU * i) / 6, r = flats / Math.sqrt(3); return [r * Math.cos(a), r * Math.sin(a)]; });

/** The outer and inner plan outlines of the base at the height fraction f. */
function baseShape(o) {
  const H = o.height, wall = o.wall;
  if (o.shape === 'vase') {
    const s = skin({ ...o, hollow: true, floor: wall }, false);
    return { ring: s.ring, inset: (f) => s.insetRing(f), levels: levelsOf(o, 40, profileFn(o, wall).c, profileFn(o, wall).part), overhang: s.overhang };
  }
  const w0 = o.footW, w1 = o.topW;
  if (!(w0 > 2 * wall + 4 && w1 > 2 * wall + 4)) throw refuse('basesize', 'the foot and top width must be more than two walls', { min: 2 * wall + 4 });
  // straight sides need no rings between the bottom and the top (they would leave points in a line)
  const width = (f) => w0 + (w1 - w0) * f, slant = Math.sqrt(1 + ((w1 - w0) / 2 / H) ** 2);
  const ring = (f) => (o.shape === 'square' ? squareRing(width(f), o.corner ?? 12) : circle(width(f) / 2));
  return { ring, inset: (f) => offsetRing(ring(f), -wall * slant), levels: [0, 1], overhang: (Math.atan(Math.abs(w0 - w1) / 2 / H) * 180) / Math.PI };
}

function loft(rings, zs) {
  const B = builder(), ids = rings.map((r, k) => B.add(r, zs[k])), last = ids.length - 1;
  for (let k = 0; k < last; k++) B.strip(ids[k], ids[k + 1]);
  B.fan(B.centre(ids[0], zs[0]), ids[0], false); B.fan(B.centre(ids[last], zs[last]), ids[last], true);
  return B.out();
}

export function baseSolids(o = {}) {
  const K = BASE, H = o.height, wall = o.wall ?? 2.4, cord = o.cord ?? 8, clear = o.clear ?? 0.3, R = 3 * cord;
  const mount = o.mount === 'tube' ? 'tube' : 'cup', exit = o.exit === 'under' ? 'under' : 'side', grip = o.grip === 'grommet' ? 'grommet' : 'bar';
  const gm = o.grommet ?? 12, way = grip === 'grommet' ? gm : cord;
  if (!(H >= 10)) throw refuse('baseheight', 'the base height must be at least 10 mm', { min: 10 });
  if (!(wall >= 1.2)) throw refuse('basewall', 'the wall of a lamp base must be at least 1.2 mm', { min: 1.2 });
  if (!(cord >= 3 && cord <= 15)) throw refuse('cord', 'the cable channel is 3 to 15 mm wide', { min: 3, max: 15 });
  if (grip === 'grommet' && !(gm >= cord && gm <= 30)) throw refuse('grommet', 'the grommet hole is at least as wide as the channel', { min: cord, max: 30 });
  if (!(clear >= 0.1 && clear <= 1)) throw refuse('clear', 'the cover clearance is 0.1 to 1 mm', { min: 0.1, max: 1 });
  const floorT = Math.max(wall, 3);
  let topT, seat = null, seatDepth = 0, tube = 0, nut = 0, nutDepth = 0;
  if (mount === 'cup') {
    seat = o.seat; seatDepth = o.seatDepth;
    if (!(seat >= cord + 4 && seatDepth >= 5)) throw refuse('seatsize', 'the seat must be wider than the cable channel and at least 5 mm deep', { min: cord + 4 });
    topT = seatDepth + floorT;
  } else {
    tube = o.tube ?? 10.5; nut = o.nut ?? 18; nutDepth = o.nutDepth ?? 6;
    if (!(tube >= cord && nut > tube + 2 && nutDepth >= 2)) throw refuse('tube', 'the tube hole takes the cord and the nut pocket is wider than the tube hole', { min: cord });
    topT = nutDepth + floorT;
  }
  const zc = H - topT;   // the ceiling of the hollow underside
  // the cord's line: height of its level run
  const zh = grip === 'bar' ? (exit === 'under' ? Math.max(R + K.coverT, K.coverT + cord / 2 + K.barT + 0.5) : K.coverT + cord / 2 + K.barT + 0.5) : K.coverT + K.rimH + 0.5 + gm / 2;
  const straightDown = exit === 'under' && grip === 'grommet';
  const need = Math.max(K.coverT + K.pilotDepth + 1, straightDown ? 0 : Math.max(zh + R, zh + way / 2 + 1));
  if (zc < need - 1e-9) throw refuse('basetall', 'the base is too low for the seat and the turns of the cord', { min: Math.ceil(need + topT) });
  const shape = baseShape({ ...o, wall, height: H });
  // the hollow: inner outlines from below the underside up to the ceiling
  const fc = zc / H, fs = [...new Set([0, ...shape.levels.filter((f) => f > 0 && f < fc - 1e-6), fc])];
  const inner = fs.map((f) => shape.inset(f));
  const rIn = Math.min(...inner.map(inRadius));
  const yg = R + 2 + K.blockL;   // the far end of the clamp saddle
  const endUnder = yg + R;
  const needR = straightDown ? Math.max(way / 2 + 8, 20) : grip === 'grommet' ? R + 4 : exit === 'under' ? endUnder + cord / 2 + clear + K.rimW + 1 : Math.max(yg + 3, Math.hypot(cord / 2 + 9, yg) + 1);
  const rp = rIn - clear - K.rimW - K.post - 0.5;   // screw posts, clear of the cover's rim
  const minR = Math.max(needR, K.post + clear + K.rimW + 0.5 + K.footD + 2);
  if (rIn < minR - 1e-9) throw refuse('basenarrow', 'the base is too narrow inside for the cord way and the screws', { min: Math.ceil(2 * (minR + wall) + 1) });
  const outerFs = shape.levels;
  const outer = loft(outerFs.map((f) => shape.ring(f)), outerFs.map((f) => f * H));
  const cavity = loft([inner[0], ...inner], [-1, ...fs.map((f) => f * H)]);
  // the room in the top plate for the holder
  const topOut = Math.min(inRadius(shape.ring(1)), inRadius(shape.ring((H - topT) / H)));
  const slot = mount === 'cup' && o.clamp;
  const reach = mount === 'cup' ? seat / 2 + (slot ? 8 : 0) : nut / (o.nutShape === 'round' ? 2 : Math.sqrt(3));
  if (reach > (mount === 'cup' ? topOut - Math.max(wall, 1.2) : rIn) + 1e-9) throw refuse('seatwide', 'the holder seat is wider than the top of the base takes', { max: Math.floor(2 * ((mount === 'cup' ? topOut - wall : rIn) - (slot ? 8 : 0))) });
  if (slot && seatDepth < 8) throw refuse('seatsize', 'the clamp screw needs a seat at least 8 mm deep', { min: 8 });
  const adds = [], cuts = [];
  const posts = [45, 135, 225, 315].map((d) => [rp * Math.cos((d * Math.PI) / 180), rp * Math.sin((d * Math.PI) / 180)]);
  for (const [x, y] of posts) { adds.push(disc(x, y, K.post, K.coverT, zc + 0.5)); cuts.push(disc(x, y, K.pilot / 2, K.coverT - 1, K.coverT + K.pilotDepth, 16)); }
  const barHalf = cord / 2 + 9, barX = cord / 2 + 4.5, barY = -(R + 2 + K.blockL / 2), zb = zh - cord / 2;
  if (grip === 'bar') {
    adds.push(box(-barHalf, barHalf, -yg, -(R + 2), zb, zc + 0.5));
    cuts.push(box(-cord / 2, cord / 2, -yg - 1, -(R + 2) + 1, zb - 1, zh + cord / 2 - 1));   // the notch: 1 mm of squeeze
    for (const x of [-barX, barX]) cuts.push(disc(x, barY, K.pilot / 2, zb - 1, Math.min(zb + K.pilotDepth, H - 2), 16));
  }
  // the seat, or the tube and its nut
  const collarH = o.collar ? Math.max(1.2, o.collar.thick ?? 3) : 0;
  let collar = null;
  if (o.collar) {
    const ro = o.collar.hole / 2 - clear, ri = (mount === 'cup' ? seat : tube) / 2;
    if (ro - ri >= 1.2 && ro <= inRadius(shape.ring(1))) { adds.push(annulus(ri - 0.8, ro, H - 0.5, H + collarH)); collar = { dia: 2 * ro, height: collarH }; }
  }
  const top = H + collarH + 1;
  if (mount === 'cup') {
    cuts.push(disc(0, 0, seat / 2, H - seatDepth, top, RING_N));
    cuts.push(disc(0, 0, cord / 2, zc - 1, H - seatDepth + 1));
    if (slot) { cuts.push(box(seat / 2 - 1, seat / 2 + 8, -3, 3, H - 3, top)); cuts.push(disc(seat / 2 + 4, 0, K.pilot / 2, H - 3 - 8, H - 2, 16)); }
  } else {
    cuts.push(disc(0, 0, tube / 2, zc - 1, top));
    cuts.push(o.nutShape === 'round' ? disc(0, 0, nut / 2, zc - 1, zc + nutDepth) : prismTris(hexRing(nut), zc - 1, zc + nutDepth));
  }
  // the way out
  let far = 0; for (const f of outerFs) for (const [x, y] of shape.ring(f)) far = Math.max(far, Math.hypot(x, y));
  if (exit === 'side') cuts.push(boreY(way / 2, zh, -(straightDown ? 0 : Math.min(rIn - 1, grip === 'bar' ? yg - 1 : R)), -(far + 2)));
  if (typeof o.union !== 'function' || typeof o.cut !== 'function') throw refuse('cut', 'the base needs the solid library');
  const shell = o.cut(outer, cavity);
  const base = exact([outer, cavity, ...adds, ...cuts], o.cut(o.union([shell, ...adds]), o.union(cuts)));
  // ---- the cover ----
  // The plate fills the mouth of the hollow with the typed gap at its underside and its top face; the rim above it keeps the
  // gap at the narrowest place it passes, so the cover goes in from below whichever way the wall leans.
  const zTop = Math.min(zc, K.coverT + K.rimH);
  const narrowest = (z) => { const levs = [0, 0.25, 0.5, 0.75, 1].map((t) => shape.inset((t * z) / H)); return offsetRing(inner[0].map((p) => { const a = Math.atan2(p[1], p[0]); let r = Infinity; for (const q of levs) r = Math.min(r, radiusAt(q, a)); return [r * Math.cos(a), r * Math.sin(a)]; }), -clear); };
  const plate = offsetRing(inner[0], -clear), plateTop = narrowest(K.coverT), rimOut = offsetRing(narrowest(zTop), -0.1), rimIn = offsetRing(rimOut, -K.rimW), rimR = inRadius(rimIn);
  const cAdds = [loft([plate, plateTop], [0, K.coverT]), band(rimOut, rimIn, K.coverT - 0.2, K.coverT + K.rimH)], cCuts = [];
  for (const [x, y] of posts) { cCuts.push(disc(x, y, K.screw / 2, -1, K.coverT + K.rimH + 1, 24)); cCuts.push(disc(x, y, K.head / 2, -1, K.headT, 24)); }
  // the weight pocket stands on the cover, behind the cord
  let pocket = null;
  if (o.weight === 'round' || o.weight === 'rect') {
    const w = o.weight === 'round' ? o.weightD : o.weightW, l = o.weight === 'round' ? o.weightD : o.weightL, hw = o.weightH ?? 12;
    if (!(w >= 5 && l >= 5 && hw >= 2)) throw refuse('weightsize', 'the weight pocket is at least 5 mm across and 2 mm high', { min: 5 });
    if (K.coverT + hw > zc - 1) throw refuse('weighttall', 'the weight pocket is higher than the hollow under the top', { max: Math.floor(zc - 1 - K.coverT) });
    const t = K.fence, cy = (exit === 'under' && grip === 'grommet' ? gm : cord) / 2 + 2 + t + l / 2;
    const grow = (g) => (o.weight === 'round' ? circle(w / 2 + g, 64).map(([x, y]) => [x, y + cy]) : [[-w / 2 - g, cy - l / 2 - g], [w / 2 + g, cy - l / 2 - g], [w / 2 + g, cy + l / 2 + g], [-w / 2 - g, cy + l / 2 + g]]);
    const edge = grow(t), inPlate = edge.every(([x, y]) => Math.hypot(x, y) <= rimR - 0.3);
    const hits = posts.some(([x, y]) => (o.weight === 'round' ? Math.hypot(x, y - cy) - (w / 2 + t) : Math.hypot(Math.max(0, Math.abs(x) - w / 2 - t), Math.max(0, Math.abs(y - cy) - l / 2 - t))) < K.post + 0.3);
    if (!inPlate || hits) throw refuse('weight', 'the weight pocket does not fit between the rim and the screw posts');
    cAdds.push(band(edge, grow(0), K.coverT - 0.2, K.coverT + hw));
    pocket = { shape: o.weight, width: w, length: l, height: hw, y: cy };
  }
  const holeY = exit === 'under' ? (straightDown ? 0 : -endUnder) : null;
  if (holeY !== null) cCuts.push(disc(0, holeY, way / 2, -1, K.coverT + K.rimH + 1));
  const feet = [[rp, 0], [0, rp], [-rp, 0], [0, -rp]].filter(([x, y]) => holeY === null || Math.hypot(x, y - holeY) > K.footD / 2 + way / 2 + 1);
  for (const [x, y] of feet) cCuts.push(disc(x, y, K.footD / 2, -1, K.footT, 32));
  const cover = exact([...cAdds, ...cCuts], o.cut(o.union(cAdds), o.union(cCuts)));
  // ---- the clamp bar ----
  let bar = null;
  if (grip === 'bar') {
    const flat = box(-barHalf, barHalf, -K.blockL / 2, K.blockL / 2, 0, K.barT);
    const holes = [-barX, barX].map((x) => disc(x, 0, K.screw / 2, -1, K.barT + 1, 24));
    bar = exact([flat, ...holes], o.cut(flat, o.union(holes)));
  }
  // ---- the cord's line, from the seat to outside ----
  const path = [[0, 0, mount === 'cup' ? H - seatDepth : zc + nutDepth]];
  if (straightDown) path.push([0, 0, -2]);
  else {
    path.push([0, 0, zh + R]);
    for (let i = 1; i <= 12; i++) { const a = (Math.PI / 2) * (i / 12); path.push([0, -R * (1 - Math.cos(a)), zh + R - R * Math.sin(a)]); }
    if (exit === 'side') path.push([0, -(far + 2), zh]);
    else {
      path.push([0, -yg, zh]);
      for (let i = 1; i <= 12; i++) { const a = (Math.PI / 2) * (i / 12); path.push([0, -yg - R * Math.sin(a), zh - R * (1 - Math.cos(a))]); }
      path.push([0, -endUnder, -2]);
    }
  }
  const part = (tris) => { const ex = extent(tris); if (tris.length > MAX_TRIS) throw refuse('size', 'too many triangles', { triangles: tris.length }); return { tris, stats: { width: ex.width, depth: ex.depth, height: ex.height, triangles: tris.length, volume: volume(tris) / 1000, mesh: tris.length > GROUP_MAX_TRIS } }; };
  return {
    base: part(base), cover: part(cover), ...(bar ? { bar: part(bar) } : {}), path,
    stats: { height: H, ceiling: zc, seat, seatDepth, tube: mount === 'tube' ? tube : null, mount, exit, grip, cord, turn: straightDown ? null : R, exitZ: straightDown ? 0 : zh, posts: rp, clear, collar, wantedCollar: !!o.collar, pocket, feet: feet.length, overhang: shape.overhang,
      supports: mount === 'cup' || !!collar },
  };
}
