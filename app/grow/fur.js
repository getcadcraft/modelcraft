/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grow/fur.js — fur and hair on a mesh, DOM-free. Our own design. A mesh wears a small recipe (`def.fur`); the strands are
 * grown from it every time and never stored.
 *
 * Roots are picked on the triangles of the mesh AT REST (so their number and place never change with a pose), then put on the
 * same triangle of the mesh AS SHOWN (posed, shaped): the fur follows the surface. Two painted maps are vertex layers of the
 * mesh, 'fur.length' and 'fur.density' (0…1, absent = 1). Combing adds guides {p, d, r}: a point at rest, the way the hair is
 * laid there, and how far it reaches. A root mixes the guides near it (smooth falloff) into one direction and lies down along
 * it; the lay is stored against the triangle's own frame, so a turned limb turns its comb with it.
 *
 *   newFur(area, seed) · cleanFur(x) · growFur(recipe, rest, shown) → {n, segs, pts, radius, wanted, bases}
 *   strandSegments(grown) → Float32Array (x0 y0 z0 r0 x1 y1 z1 r1 per segment): what the path tracer traces
 *   strandLines(grown, colour) → {position, color}: pairs of points with a strand highlight, for the view
 *   strandRibbons(grown) → {position, normal}: flat strips of triangles (engines that only know triangles)
 *   furCards(grown, recipe) → arrays for Mesh.fromArrays (one strip per clump)
 *   addGuide(guides, p, d, r) → new list · hitMesh(mesh, T, o, d) · toRest(rest, shown, T, tri, way)
 */
import { rng, Faces } from './rand.js';

export const LIMITS = { seed: 2147483647, density: [1, 4000000], length: [0.001, 3], radius: [0.00002, 0.02], segments: [2, 12], curl: [0, 1], turns: [0, 12], clump: [0, 1], frizz: [0, 1], strands: 100000, guides: 600 };
export const LAYER_LENGTH = 'fur.length';
export const LAYER_DENSITY = 'fur.density';
export const DEFAULT_STRANDS = 6000;

const num = (v, [lo, hi], d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const vec = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 1e7);

/** A new coat for a surface of `area` square metres: about DEFAULT_STRANDS strands, sized to the surface. */
export function newFur(area, seed = 1) {
  const a = area > 0 ? area : 1, size = Math.sqrt(a);
  return {
    kind: 'fur', seed, density: Math.min(LIMITS.density[1], Math.max(LIMITS.density[0], Math.round(DEFAULT_STRANDS / a))),
    length: num(+(size * 0.09).toFixed(4), LIMITS.length, 0.05), radius: num(+(size * 0.0012).toFixed(5), LIMITS.radius, 0.001),
    segments: 6, curl: 0, turns: 3, clump: 0, frizz: 0.1, colour: '#8a5a34', tip: '#c9955f', guides: [],
  };
}
export function cleanFur(x) {
  if (!x || typeof x !== 'object' || x.kind !== 'fur') return null;
  const L = LIMITS;
  const guides = (Array.isArray(x.guides) ? x.guides : []).slice(0, L.guides)
    .filter((g) => g && vec(g.p) && vec(g.d) && typeof g.r === 'number' && g.r > 0 && g.r <= 1e6).map((g) => ({ p: g.p.slice(), d: g.d.slice(), r: g.r }));
  const hexOf = (c, d) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : d), colour = hexOf(x.colour, '#8a5a34');
  return {
    kind: 'fur', seed: Math.round(num(x.seed, [0, L.seed], 1)), density: num(x.density, L.density, 2000), length: num(x.length, L.length, 0.05),
    radius: num(x.radius, L.radius, 0.001), segments: Math.round(num(x.segments, L.segments, 6)), curl: num(x.curl, L.curl, 0), turns: num(x.turns, L.turns, 3),
    clump: num(x.clump, L.clump, 0), frizz: num(x.frizz, L.frizz, 0.1), colour, tip: hexOf(x.tip, colour), guides,
  };
}

/** The guides with one more stroke: a guide already within a third of the reach is turned toward the new way instead. */
export function addGuide(guides, p, d, r) {
  const l = Math.hypot(d[0], d[1], d[2]);
  if (!(l > 0) || !(r > 0)) return guides;
  const u = [d[0] / l, d[1] / l, d[2] / l], out = guides.map((g) => ({ p: g.p, d: g.d, r: g.r }));
  let merged = false;
  for (const g of out) {
    if (Math.hypot(g.p[0] - p[0], g.p[1] - p[1], g.p[2] - p[2]) > r / 3) continue;
    const m = [g.d[0] * 0.35 + u[0] * 0.65, g.d[1] * 0.35 + u[1] * 0.65, g.d[2] * 0.35 + u[2] * 0.65], ml = Math.hypot(m[0], m[1], m[2]);
    g.d = ml > 1e-9 ? [m[0] / ml, m[1] / ml, m[2] / ml] : u;
    g.r = r; merged = true;
  }
  if (!merged) out.push({ p: p.slice(), d: u, r });
  return out.slice(-LIMITS.guides);
}

/** The ray's first triangle: {tri, w (the three weights), t, p} | null; `T` = mesh.triangulate(). */
export function hitMesh(mesh, T, o, d) {
  const P = mesh.P, hV = mesh.hV;
  let best = null;
  for (let i = 0; i < T.n; i++) {
    const a = hV[T.tri[i * 3]] * 3, b = hV[T.tri[i * 3 + 1]] * 3, c = hV[T.tri[i * 3 + 2]] * 3;
    const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[c] - P[a], by = P[c + 1] - P[a + 1], bz = P[c + 2] - P[a + 2];
    const px = d[1] * bz - d[2] * by, py = d[2] * bx - d[0] * bz, pz = d[0] * by - d[1] * bx, det = ax * px + ay * py + az * pz;
    if (det > -1e-14 && det < 1e-14) continue;
    const sx = o[0] - P[a], sy = o[1] - P[a + 1], sz = o[2] - P[a + 2], u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (bx * qx + by * qy + bz * qz) / det;
    if (t > 0 && (!best || t < best.t)) best = { tri: i, w: [1 - u - v, u, v], t, p: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t] };
  }
  return best;
}

/** A way on the mesh as shown (posed) → the same way at rest, through the frames of the same triangle in both. */
export function toRest(rest, shown, T, tri, d) {
  const ids = (m) => [0, 1, 2].map((k) => m.hV[T.tri[tri * 3 + k]] * 3);
  const a = frame(rest.P, ...ids(rest)), b = frame(shown.P, ...ids(shown));
  if (!a || !b) return d.slice();
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], x = dot(d, b.t), y = dot(d, b.b), z = dot(d, b.n);
  return [0, 1, 2].map((k) => a.t[k] * x + a.b[k] * y + a.n[k] * z);
}

/** A triangle's frame: t along its first side, n its normal, b = n × t. null when it has no area. */
function frame(P, a, b, c) {
  let tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2];
  const ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2];
  let nx = ty * uz - tz * uy, ny = tz * ux - tx * uz, nz = tx * uy - ty * ux;
  const nl = Math.hypot(nx, ny, nz), tl = Math.hypot(tx, ty, tz);
  if (!(nl > 0) || !(tl > 0)) return null;
  nx /= nl; ny /= nl; nz /= nl; tx /= tl; ty /= tl; tz /= tl;
  return { t: [tx, ty, tz], b: [ny * tz - nz * ty, nz * tx - nx * tz, nx * ty - ny * tx], n: [nx, ny, nz], area: nl / 2 };
}

/** Smooth vertex normals (area weighted) of a mesh over its triangles. */
function vertexNormals(mesh, T) {
  const N = new Float64Array(mesh.nv * 3), P = mesh.P, hV = mesh.hV;
  for (let i = 0; i < T.n; i++) {
    const a = hV[T.tri[i * 3]] * 3, b = hV[T.tri[i * 3 + 1]] * 3, c = hV[T.tri[i * 3 + 2]] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) N[v + k] += n[k];
  }
  return N;
}

const none = () => ({ n: 0, segs: 0, pts: new Float32Array(0), radius: new Float32Array(0), wanted: 0, bases: new Float32Array(0) });

/** Grow the coat. `rest` and `shown` are meshes; shown defaults to rest and is used alone when its faces differ (modifiers). */
export function growFur(recipe, rest, shown = rest) {
  const S = cleanFur(recipe);
  if (!S || !shown || !shown.nf) return none();
  const R = rest && rest.nv === shown.nv && rest.nf === shown.nf ? rest : shown;
  const T = R.triangulate(), TS = shown === R ? T : shown.triangulate();
  const same = TS.n === T.n, Tr = same ? T : TS, base = same ? R : shown;
  const P = base.P, Q = shown.P, hV = base.hV, hS = shown.hV, TQ = same ? TS : Tr;
  const lenMap = R.attrArray(LAYER_LENGTH), denMap = R.attrArray(LAYER_DENSITY);
  const NQ = vertexNormals(shown, TQ);
  // how many roots: each triangle its share; a fraction is one more by chance, from the triangle's own seed
  let area = 0;
  const areas = new Float64Array(Tr.n);
  for (let i = 0; i < Tr.n; i++) {
    const f = frame(P, hV[Tr.tri[i * 3]] * 3, hV[Tr.tri[i * 3 + 1]] * 3, hV[Tr.tri[i * 3 + 2]] * 3);
    areas[i] = f ? f.area : 0; area += areas[i];
  }
  const wanted = Math.round(area * S.density), density = wanted > LIMITS.strands ? LIMITS.strands / area : S.density;
  const roots = [];
  for (let i = 0; i < Tr.n && roots.length < LIMITS.strands; i++) {
    if (!areas[i]) continue;
    const rnd = rng((S.seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0);
    const e = areas[i] * density, count = Math.floor(e) + (rnd() < e - Math.floor(e) ? 1 : 0);
    const v = [hV[Tr.tri[i * 3]], hV[Tr.tri[i * 3 + 1]], hV[Tr.tri[i * 3 + 2]]];
    const q = [hS[TQ.tri[i * 3]], hS[TQ.tri[i * 3 + 1]], hS[TQ.tri[i * 3 + 2]]];
    for (let k = 0; k < count && roots.length < LIMITS.strands; k++) {
      const s = Math.sqrt(rnd()), u = rnd(), w = [1 - s, s * (1 - u), s * u];
      const keep = rnd(), vary = 0.85 + rnd() * 0.3, phase = rnd() * Math.PI * 2, j1 = rnd() - 0.5, j2 = rnd() - 0.5;
      const at = (A) => (A ? w[0] * A[v[0]] + w[1] * A[v[1]] + w[2] * A[v[2]] : 1);
      if (keep >= at(denMap)) continue;
      const len = S.length * at(lenMap) * vary;
      if (!(len > S.length * 0.02)) continue;   // painted to nothing: bald
      const mix = (A, ids) => [0, 1, 2].map((c) => w[0] * A[ids[0] * 3 + c] + w[1] * A[ids[1] * 3 + c] + w[2] * A[ids[2] * 3 + c]);
      roots.push({ rest: mix(P, v), at: mix(Q, q), n: mix(NQ, q), tri: i, v, q, len, phase, j1, j2 });
    }
  }
  const n = roots.length, segs = S.segments, K = segs + 1;
  const pts = new Float32Array(n * K * 3), bases = new Float32Array(n * 3);
  const radius = new Float32Array(K);
  for (let k = 0; k < K; k++) radius[k] = S.radius * (1 - 0.8 * (k / segs));
  let fr = null, frTri = -1, fs = null;
  for (let i = 0; i < n; i++) {
    const r = roots[i];
    if (r.tri !== frTri) {
      frTri = r.tri;
      fr = frame(P, r.v[0] * 3, r.v[1] * 3, r.v[2] * 3);
      fs = frame(Q, r.q[0] * 3, r.q[1] * 3, r.q[2] * 3) || fr;
    }
    let l = Math.hypot(r.n[0], r.n[1], r.n[2]);
    const N = l > 0 ? [r.n[0] / l, r.n[1] / l, r.n[2] / l] : fs.n;
    // the comb: the guides near the root at rest, mixed
    let W = 0, dx = 0, dy = 0, dz = 0;
    for (const g of S.guides) {
      const x = g.p[0] - r.rest[0], y = g.p[1] - r.rest[1], z = g.p[2] - r.rest[2], d2 = x * x + y * y + z * z, r2 = g.r * g.r;
      if (d2 >= r2) continue;
      const f = (1 - d2 / r2) ** 2;
      W += f; dx += g.d[0] * f; dy += g.d[1] * f; dz += g.d[2] * f;
    }
    let lay = null, much = 0;
    if (W > 0) {
      const d = [dx / W, dy / W, dz / W];
      // against the rest triangle's frame, then out of the posed one, then flat along the surface
      const a = d[0] * fr.t[0] + d[1] * fr.t[1] + d[2] * fr.t[2], b = d[0] * fr.b[0] + d[1] * fr.b[1] + d[2] * fr.b[2], c = d[0] * fr.n[0] + d[1] * fr.n[1] + d[2] * fr.n[2];
      const w = [0, 1, 2].map((k) => fs.t[k] * a + fs.b[k] * b + fs.n[k] * c);
      const o = w[0] * N[0] + w[1] * N[1] + w[2] * N[2], f = [w[0] - N[0] * o, w[1] - N[1] * o, w[2] - N[2] * o], fl = Math.hypot(f[0], f[1], f[2]);
      if (fl > 1e-6) { lay = [f[0] / fl, f[1] / fl, f[2] / fl]; much = Math.min(1, W * 2); }
    }
    // a little frizz: each hair leans its own way
    const side = [0, 1, 2].map((k) => fs.t[k] * r.j1 + fs.b[k] * r.j2);
    const e = [0, 1, 2].map((k) => N[(k + 1) % 3] * fs.t[(k + 2) % 3] - N[(k + 2) % 3] * fs.t[(k + 1) % 3]);
    l = Math.hypot(e[0], e[1], e[2]) || 1;
    const e1 = [e[0] / l, e[1] / l, e[2] / l], e2 = [0, 1, 2].map((k) => N[(k + 1) % 3] * e1[(k + 2) % 3] - N[(k + 2) % 3] * e1[(k + 1) % 3]);
    const step = r.len / segs;
    let x = r.at[0], y = r.at[1], z = r.at[2];
    bases.set(r.at, i * 3);
    for (let k = 0; k < K; k++) {
      const s = k / segs;
      // curl: a helix about the hair's own line, wider toward the tip
      const rad = S.curl * r.len * 0.12 * Math.min(1, s * 3), an = r.phase + s * S.turns * Math.PI * 2;
      const cx = (Math.cos(an) - Math.cos(r.phase)) * rad, cy = (Math.sin(an) - Math.sin(r.phase)) * rad;
      const o = (i * K + k) * 3;
      pts[o] = x + e1[0] * cx + e2[0] * cy; pts[o + 1] = y + e1[1] * cx + e2[1] * cy; pts[o + 2] = z + e1[2] * cx + e2[2] * cy;
      const th = lay ? much * (Math.PI / 2) * 0.94 * (0.65 + 0.35 * s) : 0, co = Math.cos(th), si = Math.sin(th);
      let ux = N[0] * co + (lay ? lay[0] * si : 0) + side[0] * S.frizz * 2 * (0.3 + s);
      let uy = N[1] * co + (lay ? lay[1] * si : 0) + side[1] * S.frizz * 2 * (0.3 + s);
      let uz = N[2] * co + (lay ? lay[2] * si : 0) + side[2] * S.frizz * 2 * (0.3 + s);
      const ul = Math.hypot(ux, uy, uz) || 1;
      x += (ux / ul) * step; y += (uy / ul) * step; z += (uz / ul) * step;
    }
  }
  const grown = { n, segs, pts, radius, wanted, bases };
  if (S.clump > 0 && n > 1) clumpStrands(grown, roots, S, area);
  return grown;
}

/** Each strand is drawn toward the strand in the middle of its clump, most at the tip. */
function clumpStrands(G, roots, S, area) {
  const K = G.segs + 1, every = 14, size = Math.sqrt((area / G.n) * every) || 1, cells = new Map();
  const cell = (v) => Math.floor(v / size), key = (x, y, z) => x + ',' + y + ',' + z;
  const centres = [];
  const pick = rng(S.seed ^ 0x5bd1e995);
  for (let i = 0; i < G.n; i++) if (pick() < 1 / every) {
    const p = roots[i].rest, k = key(cell(p[0]), cell(p[1]), cell(p[2]));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i); centres.push(i);
  }
  G.clumps = new Int32Array(G.n).fill(-1);
  const from = Float32Array.from(G.pts);
  for (let i = 0; i < G.n; i++) {
    const p = roots[i].rest, x = cell(p[0]), y = cell(p[1]), z = cell(p[2]);
    let best = -1, bd = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const j of cells.get(key(x + a, y + b, z + c)) || []) {
      const q = roots[j].rest, d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2;
      if (d < bd) { bd = d; best = j; }
    }
    G.clumps[i] = best;
    if (best < 0 || best === i) continue;
    for (let k = 1; k < K; k++) {
      const t = S.clump * (k / G.segs) ** 1.3 * 0.95, o = (i * K + k) * 3, c = (best * K + k) * 3;
      for (let q = 0; q < 3; q++) G.pts[o + q] = from[o + q] + (from[c + q] - from[o + q]) * t;
    }
  }
}

/** The colour of each segment of a strand, root to tip (hex), for engines that colour a segment as a whole. */
export function bandColours(root, tip, segs) {
  const a = hex(root), b = hex(tip);
  return Array.from({ length: segs }, (_, k) => '#' + a.map((v, q) => Math.round((v + (b[q] - v) * ((k + 0.5) / segs)) * 255).toString(16).padStart(2, '0')).join(''));
}

export function strandSegments(G) {
  const K = G.segs + 1, out = new Float32Array(G.n * G.segs * 8);
  let w = 0;
  for (let i = 0; i < G.n; i++) for (let k = 0; k < G.segs; k++) {
    const a = (i * K + k) * 3;
    out.set([G.pts[a], G.pts[a + 1], G.pts[a + 2], G.radius[k], G.pts[a + 3], G.pts[a + 4], G.pts[a + 5], G.radius[k + 1]], w);
    w += 8;
  }
  return out;
}

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/**
 * Line pairs with the colour worked out here: a hair lit along its length — darker at the root, with a bright band where the
 * strand lies across the half-way direction (a fixed light and eye from above and in front). Colours are linear.
 */
export function strandLines(G, colour = '#8a5a34', tip = colour) {
  const K = G.segs + 1, position = new Float32Array(G.n * G.segs * 6), color = new Float32Array(G.n * G.segs * 6);
  const from = hex(colour).map(linear), to = hex(tip).map(linear), L = [0.35, -0.55, 0.76], H = [0.19, -0.79, 0.58];
  let w = 0;
  const c = [0, 0, 0];
  const shade = (tx, ty, tz, s) => {
    const l = Math.hypot(tx, ty, tz) || 1;
    const tl = (tx * L[0] + ty * L[1] + tz * L[2]) / l, th = (tx * H[0] + ty * H[1] + tz * H[2]) / l;
    const diff = 0.35 + 0.75 * Math.sqrt(Math.max(0, 1 - tl * tl)), spec = 0.35 * Math.sqrt(Math.max(0, 1 - th * th)) ** 24 * s, root = 0.45 + 0.55 * s;
    for (let q = 0; q < 3; q++) c[q] = (from[q] + (to[q] - from[q]) * s) * diff * root + spec;
    return c;
  };
  for (let i = 0; i < G.n; i++) for (let k = 0; k < G.segs; k++) {
    const a = (i * K + k) * 3, p = G.pts;
    const tx = p[a + 3] - p[a], ty = p[a + 4] - p[a + 1], tz = p[a + 5] - p[a + 2];
    for (let e = 0; e < 2; e++) {
      position.set([p[a + e * 3], p[a + 1 + e * 3], p[a + 2 + e * 3]], w);
      color.set(shade(tx, ty, tz, (k + e) / G.segs), w);
      w += 3;
    }
  }
  return { position, color };
}

/** The strip's side: across the strand, chosen by the strand's own place so strips face every way. */
function sideOf(t, i) {
  const a = i * 2.399963;   // the golden angle: no two neighbours alike
  const ref = [Math.cos(a), Math.sin(a), 0.31];
  const s = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]], l = Math.hypot(s[0], s[1], s[2]);
  return l > 1e-12 ? [s[0] / l, s[1] / l, s[2] / l] : [1, 0, 0];
}

export function strandRibbons(G) {
  const K = G.segs + 1, position = new Float32Array(G.n * G.segs * 18), normal = new Float32Array(G.n * G.segs * 18);
  let w = 0;
  const p = G.pts;
  for (let i = 0; i < G.n; i++) {
    const tip = (i * K + G.segs) * 3, root = i * K * 3;
    const s = sideOf([p[tip] - p[root], p[tip + 1] - p[root + 1], p[tip + 2] - p[root + 2]], i);
    for (let k = 0; k < G.segs; k++) {
      const a = (i * K + k) * 3, r0 = G.radius[k], r1 = G.radius[k + 1];
      const q = (e, side) => [0, 1, 2].map((c) => p[a + e * 3 + c] + s[c] * side * (e ? r1 : r0));
      const t = [p[a + 3] - p[a], p[a + 4] - p[a + 1], p[a + 5] - p[a + 2]];
      const n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], nl = Math.hypot(n[0], n[1], n[2]) || 1;
      for (const v of [q(0, -1), q(0, 1), q(1, 1), q(0, -1), q(1, 1), q(1, -1)]) {
        position.set(v, w); normal.set([n[0] / nl, n[1] / nl, n[2] / nl], w); w += 3;
      }
    }
  }
  return { position, normal };
}

/** One narrowing strip per clump (or per dozen strands when the coat is not clumped): the fur as ordinary faces. */
export function furCards(G, recipe) {
  const S = cleanFur(recipe), out = new Faces([S.colour]), K = G.segs + 1, p = G.pts;
  const picked = [], pick = rng(S.seed ^ 0x2545f491);
  for (let i = 0; i < G.n; i++) if (pick() < 1 / 12) picked.push(i);
  if (!picked.length && G.n) picked.push(0);
  let spread = 0;
  for (let i = 1; i < picked.length; i++) spread += 1;
  // wide enough that the cards cover the skin about as the strands did
  let area = 0;
  for (let i = 0; i < Math.min(200, picked.length); i++) {
    const a = picked[i] * 3;
    let best = Infinity;
    for (const j of picked) { if (j === picked[i]) continue; const b = j * 3, d = Math.hypot(G.bases[a] - G.bases[b], G.bases[a + 1] - G.bases[b + 1], G.bases[a + 2] - G.bases[b + 2]); if (d < best) best = d; }
    if (best < Infinity) area += best;
  }
  const gap = spread ? area / Math.min(200, picked.length) : S.length * 0.3;
  for (const i of picked) {
    const tip = (i * K + G.segs) * 3, root = i * K * 3;
    const s = sideOf([p[tip] - p[root], p[tip + 1] - p[root + 1], p[tip + 2] - p[root + 2]], i);
    let prev = null;
    for (let k = 0; k < K; k++) {
      const a = (i * K + k) * 3, half = gap * 0.8 * (1 - 0.85 * (k / G.segs));
      const row = [out.point(p[a] - s[0] * half, p[a + 1] - s[1] * half, p[a + 2] - s[2] * half), out.point(p[a] + s[0] * half, p[a + 1] + s[1] * half, p[a + 2] + s[2] * half)];
      if (prev) out.face([prev[0], prev[1], row[1], row[0]], 0);
      prev = row;
    }
  }
  return { ...out.arrays(), cards: picked.length };
}
