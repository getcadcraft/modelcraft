/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: Error.message text for developers and Node tests; the dialog shows the keyed sentence vase.err.<code> chosen by e.code */
/**
 * vase-solid.js — Vase and pot (0.13 MW.101): a body shape, a cross-section that can blend into a second one, twist, a
 * pattern, a wall (or solid), drain holes, a foot, a saucer and a lid, each as a closed solid. DOM-free, no imports;
 * lengths in millimetres, z up, the foot on z = 0, the axis through the origin.
 *
 *   bodyProfile(o)  → {f: Float64Array levels 0…1, r: Float64Array radius in mm, held: bool} (rows + 1 levels, plus the level
 *                     of the widest point when it is not on the grid). o.body: straight cone barrel belly tulip bottle drawn;
 *                     o.foot width / widest / mouth are o.footW, o.width, o.mouthW (diameters); drawn: o.points
 *                     [[height fraction, radius]…] 3 to 12, the radius relative: the largest becomes the widest. A monotone
 *                     cubic curve (no overshoot); never under wall + 1 mm (`held` says it was held there).
 *                     o.footStraight, o.mouthStraight (mm, default 0): straight pieces at the ends, within the height. Over a
 *                     piece the skin is upright (radius, cross-section and twist of that end, no pattern); body, blend, twist
 *                     and pattern run over what is left. profileFn holds the one height remap; levelsOf, makeRing and the
 *                     inner offset read it.
 *   straightFacts(o) → {foot, mouth} each null or {length, outside, inside, fits} (mm) for the line under the two lengths
 *   section(kind, n, o) → Float64Array(n) radii at equal angles, the largest 1. round, polygon {sides, rounding},
 *                     star {points, depth}, wave {count, depth}, outline {points} (plan points, any units; throws
 *                     code 'outline' when a ray from the centroid crosses the outline twice).
 *   vaseSolid(o)    → {tris, stats, rings} the vase as one closed skin. Holes (hollow only) are cut with o.cut(keep, cutters)
 *                     (print-solid.js booleanTris, 'subtract'), passed in so this file stays free of imports.
 *   saucerSolid(vase, o) → {tris, stats} a dish whose floor is `gap` wider than the foot all round
 *   lidSolid(vase, o)    → {tris, stats} a cap with a lip going into the mouth `gap` smaller than the inner mouth
 *   maxRows(n, hollow)   → the most levels that stay within MAX_TRIS
 *   Refusals throw an Error with .code: wall, mouth, twist, holes, cut, lid, size, profile, outline, section, pattern, foot, straight.
 */
export const MAX_TRIS = 100000;   // = SOLID_MAX_TRIS in print-solid.js
export const GROUP_MAX_TRIS = 8000;   // as picture-solid.js: above it the result goes straight to a mesh
export const MIN_WALL = 0.4;
export const BODIES = ['straight', 'cone', 'barrel', 'belly', 'tulip', 'bottle', 'drawn'];
export const SECTIONS = ['round', 'polygon', 'star', 'wave', 'outline'];
export const PATTERNS = ['none', 'ribs', 'rings', 'diamond'];

const refuse = (code, msg, extra = {}) => Object.assign(new Error(msg), { code }, extra);
const TAU = Math.PI * 2;

export function maxRows(n, hollow = true) {
  // outer 2n per level, inner 2n per level, rim 2n, two fans n each, foot strips about 8n
  const fixed = hollow ? 12 * n : 3 * n;
  return Math.max(2, Math.floor((MAX_TRIS * 0.95 - fixed) / ((hollow ? 4 : 2) * n)));
}

/* ---------- the body ---------- */
/** Monotone cubic through (x, y) points (Fritsch–Carlson): never overshoots between the points. */
function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

function controls(o) {
  const rW = o.width / 2, rF = (o.footW ?? o.width * 0.6) / 2, rM = (o.mouthW ?? o.width * 0.6) / 2;
  switch (o.body || 'belly') {
    case 'straight': return [[0, rW], [1, rW]];
    case 'cone': return [[0, rF], [1, rW]];
    case 'barrel': return [[0, rF], [0.5, rW], [1, rM]];
    case 'belly': return [[0, rF], [0.35, rW], [0.75, (rW + rM) / 2], [1, rM]];
    case 'tulip': return [[0, rF], [0.4, rW * 0.8], [0.7, rW], [1, rM]];
    case 'bottle': return [[0, rF], [0.2, rW], [0.55, rW * 0.9], [0.75, rM * 1.05], [1, rM]];
    case 'drawn': {
      const p = (o.points || []).map(([f, r]) => [Math.min(1, Math.max(0, +f)), +r]).sort((a, b) => a[0] - b[0]);
      if (p.length < 3 || p.length > 12) throw refuse('profile', 'the drawn profile needs 3 to 12 points', { count: p.length });
      for (let i = 1; i < p.length; i++) if (p[i][0] - p[i - 1][0] < 1e-6) p[i][0] = Math.min(1, p[i - 1][0] + 1e-4);
      p[0][0] = 0; p[p.length - 1][0] = 1;
      const big = Math.max(...p.map((q) => q[1]));
      if (!(big > 0)) throw refuse('profile', 'the drawn profile has no width');
      return p.map(([f, r]) => [f, Math.max(0, r) / big * rW]);
    }
    default: throw refuse('profile', 'unknown body ' + o.body);
  }
}

/** The shaped part keeps at least this much of the height: a fifth, and never under 5 mm. */
export const shapedMin = (height) => Math.max(height / 5, 5);

/** The height fraction of the body (0 foot, 1 mouth) remapped round the two straight pieces. u(f) is the fraction of the
 *  shaped part (0 over the foot piece, 1 over the mouth piece), at(u) the way back, flat(f) true on a piece (its end ring
 *  included), cuts the fractions where a ring must sit. With both lengths 0 every function hands f back unchanged. */
function straightParts(o) {
  const a = Math.max(0, Number(o.footStraight) || 0), b = Math.max(0, Number(o.mouthStraight) || 0);
  if (!(a > 0 || b > 0)) return { a: 0, b: 0, cuts: [], u: (f) => f, at: (u) => u, flat: () => false };
  const H = o.height, footH = o.foot ? Math.max(0, o.foot.height ?? 0) : 0, max = Math.max(0, H - footH - shapedMin(H));
  if (!(a + b <= max + 1e-9)) throw refuse('straight', 'the two straight pieces together can be at most ' + max + ' mm at this height', { max });
  const bodyH = H - footH, fa = a / bodyH, fb = b / bodyH, lo = fa, hi = 1 - fb, span = hi - lo, E = 1e-9;
  const low = (f) => a > 0 && f <= lo + E, high = (f) => b > 0 && f >= hi - E;
  return {
    a, b, cuts: [...(a > 0 ? [lo] : []), ...(b > 0 ? [hi] : [])],
    u: (f) => (low(f) ? 0 : high(f) ? 1 : (f - lo) / span),
    at: (u) => lo + u * span,
    flat: (f) => low(f) || high(f),
  };
}

export function profileFn(o, wall) {
  const c = controls(o), minR = wall + 1;
  const g = monotone(c.map((q) => q[0]), c.map((q) => q[1]));
  const part = straightParts(o);
  let held = c.some((q) => q[1] < minR);
  return { r: (f) => { const v = g(part.u(f)); if (v < minR) { held = true; return minR; } return v; }, c, part, get held() { return held; }, minR };
}

/** The levels a straight piece asks for, the same on the outer and the inner skin: its end, and one row into the shaped part,
 *  where a pattern has its full depth again (the depth runs to zero over that row). */
export function pieceLevels(part, rows) {
  return part.cuts.flatMap((x) => {
    const next = part.flat(x - 1e-6) ? x + 1 / rows : x - 1 / rows;
    return part.flat(next) ? [x] : [x, next];
  });
}

/** Put those levels in; grid levels within half a row of one make way for it. */
export function withPieces(fs, part, rows) {
  if (!part.cuts.length) return fs;
  const keys = pieceLevels(part, rows), lo = fs[0], hi = fs[fs.length - 1], near = 0.5 / rows - 1e-9;
  const out = fs.filter((f, k) => k === 0 || k === fs.length - 1 || !keys.some((x) => Math.abs(x - f) < near));
  for (const x of keys) if (x > lo + 1e-6 && x < hi - 1e-6) out.push(x);
  return out.sort((a, b) => a - b);
}

export function levelsOf(o, rows, c, part = straightParts(o)) {
  let fs = []; for (let k = 0; k <= rows; k++) fs.push(k / rows);
  fs = withPieces(fs, part, rows);
  let top = c[0]; for (const q of c) if (q[1] > top[1] + 1e-9) top = q;
  const wide = part.at(top[0]);
  if (!fs.some((f) => Math.abs(f - wide) < 1e-6)) { fs.push(wide); fs.sort((a, b) => a - b); }
  return fs;
}

export function bodyProfile(o) {
  const wall = o.wall ?? 2, rows = o.rows ?? 40, pf = profileFn(o, wall);
  const f = Float64Array.from(levelsOf(o, rows, pf.c, pf.part)), r = f.map((x) => pf.r(x));
  return { f, r, held: pf.held };
}

/* ---------- the cross-section ---------- */
export function section(kind, n, o = {}) {
  const out = new Float64Array(n);
  if (kind === 'round') return out.fill(1);
  if (kind === 'polygon') {
    const m = Math.round(o.sides ?? 6), c = Math.min(1, Math.max(0, o.rounding ?? 0));
    if (!(m >= 3 && m <= 12)) throw refuse('section', 'a polygon has 3 to 12 sides');
    const a = TAU / m;
    for (let j = 0; j < n; j++) {
      const th = (TAU * j) / n, u = th - Math.floor(th / a + 1e-9) * a;
      const rp = Math.cos(Math.PI / m) / Math.cos(u - Math.PI / m);
      out[j] = (1 - c) * rp + c;
    }
  } else if (kind === 'star') {
    const p = Math.round(o.points ?? 5), d = Math.min(0.9, Math.max(0, o.depth ?? 0.3));
    if (!(p >= 2 && p <= 24)) throw refuse('section', 'a star has 2 to 24 points');
    for (let j = 0; j < n; j++) { const u = (p * j) / n, fr = u - Math.floor(u); out[j] = 1 - d * (fr < 0.5 ? 2 * fr : 2 - 2 * fr); }
  } else if (kind === 'wave') {
    const p = Math.round(o.count ?? 6), d = Math.min(0.9, Math.max(0, o.depth ?? 0.15));
    for (let j = 0; j < n; j++) out[j] = 1 - d * (1 - Math.cos((TAU * p * j) / n)) / 2;
  } else if (kind === 'outline') {
    return outlineSection(o.points, n);
  } else throw refuse('section', 'unknown cross-section ' + kind);
  let mx = 0; for (const v of out) if (v > mx) mx = v;
  for (let j = 0; j < n; j++) out[j] /= mx;
  return out;
}

function outlineSection(pts, n) {
  if (!pts || pts.length < 3) throw refuse('outline', 'the outline needs at least 3 points');
  let A = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length], w = x0 * y1 - x1 * y0;
    A += w; cx += (x0 + x1) * w; cy += (y0 + y1) * w;
  }
  if (Math.abs(A) < 1e-12) throw refuse('outline', 'the outline has no area');
  cx /= 3 * A; cy /= 3 * A;
  const P = pts.map(([x, y]) => [x - cx, y - cy]), out = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const dx = Math.cos((TAU * j) / n), dy = Math.sin((TAU * j) / n);
    let hits = 0, rr = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const s1 = dx * a[1] - dy * a[0], s2 = dx * b[1] - dy * b[0];
      if ((s1 <= 0 && s2 > 0) || (s1 > 0 && s2 <= 0)) {
        const t = s1 / (s1 - s2), px = a[0] + t * (b[0] - a[0]), py = a[1] + t * (b[1] - a[1]), d = px * dx + py * dy;
        if (d > 1e-12) { hits++; rr = d; }
      }
    }
    if (hits !== 1) throw refuse('outline', 'the outline is crossed more than once by a line from its middle: it cannot be turned into a vase section', { angle: (360 * j) / n });
    out[j] = rr;
  }
  let mx = 0; for (const v of out) if (v > mx) mx = v;
  for (let j = 0; j < n; j++) out[j] /= mx;
  return out;
}

/* ---------- rings in plan ---------- */
/** Offset a ring of points (counter-clockwise) outwards by d (inwards when negative): mitre joints, the mitre capped. */
export function offsetRing(P, d) {
  const n = P.length, out = [];
  for (let j = 0; j < n; j++) {
    const a = P[(j + n - 1) % n], b = P[j], c = P[(j + 1) % n];
    let e1x = b[0] - a[0], e1y = b[1] - a[1], e2x = c[0] - b[0], e2y = c[1] - b[1];
    const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1;
    e1x /= l1; e1y /= l1; e2x /= l2; e2y /= l2;
    const n1x = e1y, n1y = -e1x, n2x = e2y, n2y = -e2x;   // outward normals of a counter-clockwise ring
    let bx = n1x + n2x, by = n1y + n2y;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-9) { bx = n1x; by = n1y; } else { bx /= bl; by /= bl; }
    const k = Math.min(3, 1 / Math.max(0.05, bx * n1x + by * n1y));
    out.push([b[0] + bx * d * k, b[1] + by * d * k]);
  }
  return out;
}

const smooth = (s) => s * s * (3 - 2 * s);

export function checkCommon(o) {
  const wall = o.wall;
  if (o.hollow !== false && !(wall >= MIN_WALL)) throw refuse('wall', 'the wall must be at least ' + MIN_WALL + ' mm', { min: MIN_WALL });
  if (!(Math.abs(o.twist || 0) <= 720)) throw refuse('twist', 'the twist must be 720 degrees or less', { max: 720 });
}

/** The plan ring (x, y points) of the outer skin at height fraction f (twist applied), with the radius held at minR. */
export function makeRing(o, n, pf, secA, secB) {
  const twist = ((o.twist || 0) * Math.PI) / 180, depth = Math.max(0, o.patDepth ?? 0), cnt = Math.max(1, Math.round(o.patCount ?? 12));
  const pat = o.pattern || 'none';
  let held = false;
  const ring = (f, shrink = 0) => {
    const u = pf.part.u(f), bare = pf.part.flat(f);   // a straight piece carries no pattern
    const R = pf.r(f), s = smooth(Math.min(1, Math.max(0, u))), ta = twist * u, ca = Math.cos(ta), sa = Math.sin(ta), pts = [];
    for (let j = 0; j < n; j++) {
      const th = (TAU * j) / n;
      let p = 0;
      if (bare) p = 0;
      else if (pat === 'ribs') p = (1 + Math.cos(cnt * th)) / 2;
      else if (pat === 'rings') p = (1 + Math.cos(TAU * cnt * u)) / 2;
      else if (pat === 'diamond') { const ph = Math.PI * cnt * u * 0.5; p = ((1 + Math.cos(cnt * th + ph)) / 2) * ((1 + Math.cos(cnt * th - ph)) / 2); }
      let rho = R * (secA[j] * (1 - s) + secB[j] * s) - depth * p - shrink;
      if (rho < pf.minR) { rho = pf.minR; held = true; }
      pts.push([rho * Math.cos(th) * ca - rho * Math.sin(th) * sa, rho * Math.cos(th) * sa + rho * Math.sin(th) * ca]);
    }
    return pts;
  };
  return { ring, get held() { return held; } };
}

/** What the straight pieces are, for the words under the two lengths: outside width at that end, inside width (outside less
 *  two walls; null for a solid) and the widest round part that goes in (under `inside` when the cross-section is not round). */
export function straightFacts(o) {
  const hollow = o.hollow !== false, wall = o.wall ?? 2, n = Math.max(24, Math.round((o.n ?? 96) / 4) * 4);
  const pf = profileFn(o, wall), { a, b } = pf.part;
  if (!(a > 0 || b > 0)) return { foot: null, mouth: null };
  const secA = section(o.section || 'round', n, o.sectionOpt || o), secB = o.top && o.top !== 'same' ? section(o.top, n, o.topOpt || {}) : secA;
  const mk = makeRing(o, n, pf, secA, secB);
  const end = (f, length) => {
    if (!(length > 0)) return null;
    const outside = 2 * pf.r(f), facts = { length, outside, inside: null, fits: null };
    if (!hollow) return facts;
    facts.inside = outside - 2 * wall;
    const ring = offsetRing(mk.ring(f), -wall);
    let r = Infinity;
    for (let i = 0; i < ring.length; i++) r = Math.min(r, segDist([0, 0, 0], [...ring[i], 0], [...ring[(i + 1) % ring.length], 0]));
    const sec = f < 0.5 ? secA : secB, round = sec.every((v) => v > 1 - 1e-9);
    facts.fits = round ? facts.inside : Math.min(facts.inside, 2 * r);
    return facts;
  };
  return { foot: end(0, a), mouth: end(1, b) };
}

/* ---------- mesh helper ---------- */
export function builder() {
  const V = [], tris = [];
  const add = (pts, z) => pts.map(([x, y], j) => { V.push([x, y, Array.isArray(z) ? z[j] : z]); return V.length - 1; });
  const T = (a, b, c) => { if (a !== b && b !== c && a !== c) tris.push([a, b, c]); };
  const strip = (a, b) => { const n = a.length; for (let j = 0; j < n; j++) { const j1 = (j + 1) % n; T(a[j], a[j1], b[j1]); T(a[j], b[j1], b[j]); } };
  const fan = (c, ring, up) => { const n = ring.length; for (let j = 0; j < n; j++) { const j1 = (j + 1) % n; if (up) T(c, ring[j], ring[j1]); else T(c, ring[j1], ring[j]); } };
  const centre = (ring, z) => { let x = 0, y = 0; for (const i of ring) { x += V[i][0]; y += V[i][1]; } V.push([x / ring.length, y / ring.length, z]); return V.length - 1; };
  const out = () => {
    let out = tris.map(([a, b, c]) => [V[a].slice(), V[b].slice(), V[c].slice()]);
    if (volume(out) < 0) out = out.map(([a, b, c]) => [a, c, b]);
    return out;
  };
  return { V, add, T, strip, fan, centre, out };
}

export function volume(tris) {
  let v = 0;
  for (const [a, b, c] of tris) v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  return v;
}

export function extent(tris) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  return { width: hi[0] - lo[0], depth: hi[1] - lo[1], height: hi[2] - lo[2], lo, hi };
}

export const segDist = (p, a, b) => {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2], L = abx * abx + aby * aby + abz * abz;
  let t = L > 0 ? ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby + (p[2] - a[2]) * abz) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * abx, p[1] - a[1] - t * aby, p[2] - a[2] - t * abz);
};

/* ---------- the vase ---------- */
export function vaseSolid(o = {}) {
  const hollow = o.hollow !== false, wall = o.wall ?? 2, floor = o.floor ?? 2;
  const n = Math.max(24, Math.round((o.n ?? 96) / 4) * 4), H = o.height;
  checkCommon({ ...o, wall });
  if (!(H > 0) || !(o.width > 0)) throw refuse('profile', 'the height and width must be above zero');
  const footH = o.foot ? Math.max(0, o.foot.height ?? 0) : 0, inset = o.foot ? Math.max(0, o.foot.inset ?? 0) : 0;
  if (footH >= H * 0.5) throw refuse('foot', 'the foot is too high for the vase');
  const bodyH = H - footH;
  const rows = Math.max(2, Math.min(Math.round((o.rows ?? 40) / 20) * 20 || 20, 400));
  const cap = maxRows(n, hollow);
  if (rows > cap) throw refuse('size', 'this makes more than ' + MAX_TRIS + ' triangles: use at most ' + cap + ' levels at ' + n + ' points', { maxRows: cap, rows });
  const pf = profileFn(o, wall);
  if (rows + 2 * pf.part.cuts.length > cap) throw refuse('size', 'this makes more than ' + MAX_TRIS + ' triangles: use at most ' + cap + ' levels at ' + n + ' points', { maxRows: cap, rows });
  const lv = levelsOf(o, rows, pf.c, pf.part);
  const mouthR = pf.r(1);
  if (hollow && pf.c[pf.c.length - 1][1] < wall) throw refuse('mouth', 'the mouth is narrower than twice the wall');
  const secA = section(o.section || 'round', n, o.sectionOpt || o), secB = o.top && o.top !== 'same' ? section(o.top, n, o.topOpt || {}) : secA;
  const mk = makeRing(o, n, pf, secA, secB);
  const ringAt = mk.ring;
  const B = builder();
  const zOf = (f) => footH + f * bodyH;
  // outer rings
  const outer = lv.map((f) => B.add(ringAt(f), zOf(f)));
  const plan = lv.map((f) => ringAt(f));
  const R0 = pf.r(0);
  let foot = null, bottomRing, bottomZ;
  if (o.foot && footH > 0) {
    const ringW = Math.max(wall, 2);
    if (R0 - inset - ringW < 1) throw refuse('foot', 'the foot ring does not fit under the vase: the inset is too big', { max: R0 - ringW - 1 });
    const sa = ringAt(0, inset), sb = ringAt(0, inset + ringW);
    const a = B.add(sa, 0), b = B.add(sb, 0), bTop = B.add(sb, footH);
    B.strip(outer[0].map((_, j) => a[j]), outer[0]);   // bevel up to the body's first ring
    B.strip(b, a);                                      // the ring's underside, facing down
    B.strip(bTop, b);                                   // the recess wall, facing the axis
    bottomRing = bTop; bottomZ = footH;
    foot = { bottom: sa, inner: sb };
  } else { bottomRing = outer[0]; bottomZ = 0; }
  for (let k = 0; k < outer.length - 1; k++) B.strip(outer[k], outer[k + 1]);
  B.fan(B.centre(bottomRing, bottomZ), bottomRing, false);
  const top = outer[outer.length - 1];
  const topPlan = plan[plan.length - 1];
  let inner = null, innerTopPlan = null, floorPlan = null;
  const ringsI = [];
  let thinnest = null;
  if (hollow) {
    const fFloor = (footH + floor - footH) / bodyH;
    if (floor < MIN_WALL) throw refuse('wall', 'the floor must be at least ' + MIN_WALL + ' mm', { min: MIN_WALL });
    if (fFloor >= 0.9) throw refuse('wall', 'the floor is too thick for the vase');
    const rowsI = Math.max(2, Math.round(rows * (1 - fFloor)));
    const slope = (f) => { if (pf.part.flat(f)) return 1; const e = 1e-3, d = (pf.r(Math.min(1, f + e)) - pf.r(Math.max(0, f - e))) / (Math.min(1, f + e) - Math.max(0, f - e)) / bodyH; return 1 / Math.sqrt(1 + d * d); };
    const fI = withPieces([...Array(rowsI + 1)].map((_, m) => fFloor + (1 - fFloor) * (m / rowsI)), pf.part, rows);
    for (const f of fI) {
      ringsI.push({ f, pts: offsetRing(ringAt(f), -wall / Math.max(0.5, slope(f))) });
    }
    inner = ringsI.map((q) => B.add(q.pts, zOf(q.f)));
    for (let m = 0; m < inner.length - 1; m++) B.strip(inner[m + 1], inner[m]);
    B.strip(top, inner[inner.length - 1]);   // the rim, facing up
    B.fan(B.centre(inner[0], zOf(fFloor)), inner[0], true);
    innerTopPlan = ringsI[ringsI.length - 1].pts; floorPlan = ringsI[0].pts;
    // the thinnest wall, measured: inner points against the outer rings and their vertical edges near the same height
    let best = Infinity;
    const O3 = outer.map((ids) => ids.map((i) => B.V[i]));
    for (const q of ringsI) {
      const z = zOf(q.f);
      let k0 = 0; while (k0 < lv.length - 1 && zOf(lv[k0 + 1]) < z) k0++;
      for (const p0 of q.pts) {
        const p = [p0[0], p0[1], z];
        for (let k = Math.max(0, k0 - 2); k <= Math.min(lv.length - 1, k0 + 3); k++) {
          const ring = O3[k];
          for (let j = 0; j < n; j++) {
            const d = segDist(p, ring[j], ring[(j + 1) % n]);
            if (d < best) best = d;
            if (k < lv.length - 1) { const d2 = segDist(p, ring[j], O3[k + 1][j]); if (d2 < best) best = d2; }
          }
        }
      }
    }
    thinnest = best;
  } else {
    B.fan(B.centre(top, zOf(1)), top, true);
  }
  let tris = B.out();
  const sk = B.V, skinTris = tris.length;
  // overhang from the vertical: the outward lean of the vertical edges of the outer skin (and the foot bevel)
  let over = 0;
  const lean = (p, q) => { const dz = q[2] - p[2]; if (dz <= 1e-9) return; const rad = Math.hypot(p[0], p[1]) || 1, d = ((q[0] - p[0]) * p[0] + (q[1] - p[1]) * p[1]) / rad; if (d > 0) over = Math.max(over, (Math.atan2(d, dz) * 180) / Math.PI); };
  for (let k = 0; k < outer.length - 1; k++) for (let j = 0; j < n; j++) lean(sk[outer[k][j]], sk[outer[k + 1][j]]);
  if (foot) for (let j = 0; j < n; j++) lean([foot.bottom[j][0], foot.bottom[j][1], 0], sk[outer[0][j]]);
  // drain holes: planned on the floor outline, then cut through the floor (preview: planned only, o.holesPlanOnly)
  const hp = hollow ? planHoles(o.holes, floorPlan) : null;
  let holeInfo = null;
  if (hp) {
    if (!hp.made.length) throw refuse('holes', 'the holes do not fit the floor: use fewer or smaller ones', { max: hp.minR });
    holeInfo = { asked: hp.asked, made: hp.made, left: hp.left, circle: hp.circle };
    if (!o.holesPlanOnly) {
      if (typeof o.cut !== 'function') throw refuse('cut', 'the holes need the solid library');
      const cut = [], seg = 24, z0 = -1, z1 = footH + floor + 0.5 * floor;
      for (const { x: cx, y: cy, dia } of hp.made) {
        const b = builder(), ring = [...Array(seg)].map((_, j) => [cx + (dia / 2) * Math.cos((TAU * j) / seg), cy + (dia / 2) * Math.sin((TAU * j) / seg)]);
        const lo = b.add(ring, z0), hi = b.add(ring, z1);
        b.strip(lo, hi); b.fan(b.centre(lo, z0), lo, false); b.fan(b.centre(hi, z1), hi, true);
        cut.push(...b.out());
      }
      tris = o.cut(tris, cut);
    }
  }
  if (tris.length > MAX_TRIS) throw refuse('size', 'this makes ' + tris.length + ' triangles, more than ' + MAX_TRIS + ' allowed', { triangles: tris.length });
  const ex = extent(tris);
  const stats = { width: ex.width, depth: ex.depth, height: ex.height, triangles: tris.length, thinnest, overhang: over, volume: volume(tris) / 1000, held: pf.held || mk.held, skin: skinTris, rows, n, mesh: tris.length > GROUP_MAX_TRIS };
  const rings = { holes: holeInfo, top: topPlan, innerTop: innerTopPlan, footWide: plan[0], foot, floor: floorPlan, topZ: H, hollow, footH, floorZ: footH + floor, maxR: pf.r(0), mouthInnerR: hollow ? Math.min(...innerTopPlan.map(([x, y]) => Math.hypot(x, y))) : 0 };
  return { tris, stats, rings };
}

/* ---------- drain hole layout ---------- */
/** The hole settings in the current form { mid, midDia, count, dia, circle, start }; the old form { count, dia } is read as before:
 *  count 1 = the middle hole only, count n > 1 = n on the automatic circle and no middle hole. null when nothing is asked. */
export function normalizeHoles(h) {
  if (!h || typeof h !== 'object') return null;
  let r;
  if (h.mid !== undefined || h.circle !== undefined || h.start !== undefined || h.midDia !== undefined) {
    r = { mid: !!h.mid, midDia: Number(h.midDia ?? h.dia), count: Math.round(Number(h.count) || 0), dia: Number(h.dia), circle: Number(h.circle) || 0, start: Number(h.start) || 0 };
  } else {
    const n = Math.round(Number(h.count) || 0);
    r = n === 1 ? { mid: true, midDia: Number(h.dia), count: 0, dia: Number(h.dia), circle: 0, start: 0 } : { mid: false, midDia: Number(h.dia), count: n, dia: Number(h.dia), circle: 0, start: 0 };
  }
  if (r.count > 25) throw refuse('holes', 'at most 25 holes on the circle', { max: 25 });
  if (r.count < 0 || !(r.mid || r.count > 0)) return null;
  if (r.mid && !(r.midDia >= 1)) throw refuse('holes', 'the middle hole must be at least 1 mm', { max: 1 });
  if (r.count > 0 && !(r.dia >= 1)) throw refuse('holes', 'the holes must be at least 1 mm', { max: 1 });
  return r;
}
/** Fit the holes on a floor outline (plan points about the origin). Middle hole first, then the ring in order from the start angle.
 *  A ring hole is left out when under 1 mm would stay to the floor edge ('edge'), the middle hole ('middle') or a hole made before it
 *  ('neighbour'). Returns { made: [{x, y, dia}], left: [{ n, why }], asked, minR, circle }. */
export function planHoles(holes, floorPlan) {
  const h = normalizeHoles(holes);
  if (!h) return null;
  let minR = Infinity; for (const [x, y] of floorPlan) minR = Math.min(minR, Math.hypot(x, y));
  const m = floorPlan.length;
  const inside = (x, y) => { let c = false; for (let i = 0, j = m - 1; i < m; j = i++) { const [xi, yi] = floorPlan[i], [xj, yj] = floorPlan[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const room = (x, y) => { if (!inside(x, y)) return -1; let d = Infinity; for (let i = 0; i < m; i++) d = Math.min(d, segDist([x, y, 0], [...floorPlan[i], 0], [...floorPlan[(i + 1) % m], 0])); return d; };
  const made = [], left = [], MIN = 1;
  let asked = 0;
  if (h.mid) { asked++; if (room(0, 0) >= h.midDia / 2 + MIN) made.push({ x: 0, y: 0, dia: h.midDia }); else left.push({ n: 0, why: 'edge' }); }
  const rc = h.circle > 0 ? h.circle / 2 : Math.max(0, (minR - h.dia / 2 - 1) * 0.55);
  const ring = [];
  for (let i = 0; i < h.count; i++) {
    asked++;
    const a = ((h.start + (360 * i) / h.count) * Math.PI) / 180, x = rc * Math.cos(a), y = rc * Math.sin(a), n = i + 1;
    let why = null;
    if (room(x, y) < h.dia / 2 + MIN) why = 'edge';
    else if (h.mid && made.length && made[0].x === 0 && Math.hypot(x, y) - h.dia / 2 - h.midDia / 2 < MIN) why = 'middle';
    else if (ring.some((q) => Math.hypot(x - q.x, y - q.y) - h.dia < MIN)) why = 'neighbour';
    if (why) left.push({ n, why }); else { const q = { x, y, dia: h.dia }; ring.push(q); made.push(q); }
  }
  return { made, left, asked, minR, circle: 2 * rc };
}

/* ---------- the saucer ---------- */
export function saucerSolid(vase, o = {}) {
  const gap = o.gap ?? 3, rim = o.rim ?? 12, wall = o.wall ?? 2, floor = o.floor ?? 2, flare = o.flare ?? rim * 0.3;
  if (!(gap >= 0.2)) throw refuse('wall', 'the gap must be at least 0.2 mm');
  if (!(wall >= MIN_WALL && floor >= MIN_WALL)) throw refuse('wall', 'the saucer wall and floor must be at least ' + MIN_WALL + ' mm', { min: MIN_WALL });
  if (!(rim > 0)) throw refuse('wall', 'the saucer rim must be above zero');
  const base = vase.rings.foot ? offsetRing(vase.rings.footWide, 0) : vase.rings.footWide;
  const i0 = offsetRing(base, gap), i1 = offsetRing(base, gap + flare), o0 = offsetRing(i0, wall), o1 = offsetRing(i1, wall);
  const B = builder(), z1 = floor + rim;
  const O0 = B.add(o0, 0), O1 = B.add(o1, z1), I1 = B.add(i1, z1), I0 = B.add(i0, floor);
  B.fan(B.centre(O0, 0), O0, false);
  B.strip(O0, O1); B.strip(O1, I1); B.strip(I1, I0);
  B.fan(B.centre(I0, floor), I0, true);
  const tris = B.out(), ex = extent(tris);
  return { tris, stats: { width: ex.width, depth: ex.depth, height: ex.height, triangles: tris.length, volume: volume(tris) / 1000, floor, gap }, rings: { inner: i0, innerTop: i1 } };
}

/* ---------- the lid ---------- */
export function lidSolid(vase, o = {}) {
  if (!vase.rings.hollow) throw refuse('lid', 'a solid vase has no mouth: a lid needs a hollow vase');
  const gap = o.gap ?? 0.4, lipDepth = o.lipDepth ?? 8, cap = o.cap ?? 2.4;
  if (!(gap >= 0.1)) throw refuse('lid', 'the gap must be at least 0.1 mm');
  if (!(lipDepth >= 1 && cap >= MIN_WALL)) throw refuse('lid', 'the lip must be at least 1 mm deep and the cap at least ' + MIN_WALL + ' mm');
  const lip = offsetRing(vase.rings.innerTop, -gap);
  let minLip = Infinity; for (const [x, y] of lip) minLip = Math.min(minLip, Math.hypot(x, y));
  if (!(minLip > 1)) throw refuse('lid', 'the mouth is too small for a lip');
  const plate = vase.rings.top;
  const B = builder(), n = lip.length;
  const L0 = B.add(lip, 0), L1 = B.add(lip, lipDepth), P1 = B.add(plate, lipDepth), P2 = B.add(plate, lipDepth + cap);
  B.fan(B.centre(L0, 0), L0, false);
  B.strip(L0, L1);
  B.strip(L1, P1);   // the underside step, facing down: lip → plate goes outward, normal = down
  B.strip(P1, P2);
  let topZ = lipDepth + cap;
  if (o.knob) {
    const kd = o.knobDia ?? 16, kh = o.knobHeight ?? 10;
    let minP = Infinity; for (const [x, y] of plate) minP = Math.min(minP, Math.hypot(x, y));
    if (!(kd / 2 < minP - 1)) throw refuse('lid', 'the knob is wider than the lid allows');
    const kr = [...Array(n)].map((_, j) => [(kd / 2) * Math.cos((TAU * j) / n), (kd / 2) * Math.sin((TAU * j) / n)]);
    const K1 = B.add(kr, topZ), K2 = B.add(kr, topZ + kh);
    B.strip(P2, K1);   // the cap's top, outside the knob, facing up
    B.strip(K1, K2);
    B.fan(B.centre(K2, topZ + kh), K2, true);
    topZ += kh;
  } else B.fan(B.centre(P2, topZ), P2, true);
  const tris = B.out(), ex = extent(tris);
  return { tris, stats: { width: ex.width, depth: ex.depth, height: ex.height, triangles: tris.length, volume: volume(tris) / 1000, gap, lipDepth } };
}
