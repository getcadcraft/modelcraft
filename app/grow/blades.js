/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grow/blades.js — blades of grass or reeds rooted on a surface, DOM-free. Our own design. The recipe keeps the surface
 * it was grown on (its triangles, in the object's own space), so it grows the same again from the file.
 *
 * A blade is a narrowing strip of three parts (two quads and a point, a face for each side: 10 triangles) that leans over as it rises. Blades
 * gather into clumps: each is drawn toward the nearest clump centre by the clump setting, along the surface.
 *
 *   BLADE_PRESETS · LIMITS · newBlades(preset, seed, tris) · cleanBlades(x) · growBlades(recipe)
 *     → Mesh.fromArrays' shape + {triangles, blades, wanted, area}
 */
import { rng, Faces } from './rand.js';

export const BLADE_PRESETS = {
  lawn: { density: 150, height: 0.12, width: 0.012, bend: 0.45, clump: 0.25, colour: '#4f8f3a' },
  meadow: { density: 90, height: 0.45, width: 0.014, bend: 0.65, clump: 0.55, colour: '#6f9a3c' },
  reeds: { density: 40, height: 1.4, width: 0.03, bend: 0.2, clump: 0.7, colour: '#8a9a4a' },
};
export const DENSITIES = { low: 0.4, medium: 1, high: 2.5 };
export const LIMITS = { seed: 2147483647, density: [0.1, 5000], height: [0.005, 6], width: [0.0005, 0.3], bend: [0, 1], clump: [0, 1], blades: 200000, tris: 60000 };

export function newBlades(preset = 'lawn', seed = 1, tris = []) {
  const p = Object.hasOwn(BLADE_PRESETS, preset) ? preset : 'lawn';
  return { kind: 'blades', preset: p, seed, ...BLADE_PRESETS[p], tris };
}
const num = (v, [lo, hi], d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
export function cleanBlades(x) {
  if (!x || typeof x !== 'object' || x.kind !== 'blades' || !Array.isArray(x.tris)) return null;
  const preset = Object.hasOwn(BLADE_PRESETS, x.preset) ? x.preset : 'lawn', D = BLADE_PRESETS[preset], L = LIMITS;
  const n = Math.min(L.tris, Math.floor(x.tris.length / 9)) * 9;
  const tris = x.tris.slice(0, n);
  if (!n || !tris.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e7)) return null;
  return {
    kind: 'blades', preset, seed: Math.round(num(x.seed, [0, L.seed], 1)), density: num(x.density, L.density, D.density), height: num(x.height, L.height, D.height),
    width: num(x.width, L.width, D.width), bend: num(x.bend, L.bend, D.bend), clump: num(x.clump, L.clump, D.clump),
    colour: typeof x.colour === 'string' && /^#[0-9a-f]{6}$/i.test(x.colour) ? x.colour.toLowerCase() : D.colour, tris,
  };
}

const shade = (c, k) => '#' + [1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');

export function growBlades(recipe) {
  const S = cleanBlades(recipe);
  if (!S) return { nv: 0, nf: 0, p: new Float64Array(0), fc: new Int32Array(0), fi: new Int32Array(0), fm: new Int32Array(0), paints: [], triangles: 0, blades: 0, wanted: 0, area: 0 };
  const T = S.tris, nT = T.length / 9, R = rng(S.seed);
  const cdf = new Float64Array(nT), nrm = new Float64Array(nT * 3);
  let area = 0;
  for (let i = 0; i < nT; i++) {
    const o = i * 9, ax = T[o + 3] - T[o], ay = T[o + 4] - T[o + 1], az = T[o + 5] - T[o + 2], bx = T[o + 6] - T[o], by = T[o + 7] - T[o + 1], bz = T[o + 8] - T[o + 2];
    let cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    const l = Math.hypot(cx, cy, cz);
    area += l / 2;
    cdf[i] = area;
    if (l > 0) {
      const up = cz < -0.5 * l ? -1 / l : 1 / l;   // a face drawn facing down still grows upward
      nrm[i * 3] = cx * up; nrm[i * 3 + 1] = cy * up; nrm[i * 3 + 2] = cz * up;
    }
  }
  const wanted = Math.round(area * S.density), count = Math.min(wanted, LIMITS.blades);
  const onSurface = () => {
    const u = R() * area;
    let lo = 0, hi = nT - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < u) lo = m + 1; else hi = m; }
    const o = lo * 9, r = Math.sqrt(R()), s = R(), a = 1 - r, b = r * (1 - s), c = r * s;
    return { p: [0, 1, 2].map((k) => a * T[o + k] + b * T[o + 3 + k] + c * T[o + 6 + k]), t: lo };
  };
  // clump centres, found again through a grid of cells one clump wide
  const perClump = 24, spacing = Math.sqrt(perClump / S.density), cells = new Map();
  const key = (x, y, z) => x + ',' + y + ',' + z, cell = (v) => Math.floor(v / spacing);
  if (S.clump > 0) for (let i = 0, n = Math.ceil(count / perClump); i < n; i++) {
    const { p } = onSurface(), k = key(cell(p[0]), cell(p[1]), cell(p[2]));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(p);
  }
  const nearest = (p) => {
    let best = null, bd = Infinity;
    const x = cell(p[0]), y = cell(p[1]), z = cell(p[2]);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const c of cells.get(key(x + i, y + j, z + k)) || []) {
      const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  };
  const out = new Faces([S.colour, shade(S.colour, 0.78), shade(S.colour, 1.22)]);
  for (let b = 0; b < count; b++) {
    const { p, t } = onSurface(), n = [nrm[t * 3], nrm[t * 3 + 1], nrm[t * 3 + 2]];
    if (S.clump > 0) {
      const c = nearest(p);
      if (c) {
        // drawn along the surface only: the part square to the face is taken out
        const d = [c[0] - p[0], c[1] - p[1], c[2] - p[2]], out0 = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
        for (let k = 0; k < 3; k++) p[k] += (d[k] - n[k] * out0) * S.clump * 0.75;
      }
    }
    const e = Math.abs(n[2]) < 0.9 ? [-n[1], n[0], 0] : [0, -n[2], n[1]], el = Math.hypot(e[0], e[1], e[2]) || 1;
    const e1 = [e[0] / el, e[1] / el, e[2] / el], e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
    const a = R() * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
    const side = [0, 1, 2].map((k) => e1[k] * cs + e2[k] * sn), fwd = [0, 1, 2].map((k) => e2[k] * cs - e1[k] * sn);
    const h = S.height * (0.65 + R() * 0.7), lean = S.bend * (0.4 + R() * 1.2), w = (S.width / 2) * (0.7 + R() * 0.6), paint = Math.floor(R() * 3);
    const at = (f, s) => out.point(...[0, 1, 2].map((k) => p[k] + n[k] * h * f * (1 - 0.3 * Math.min(1, lean) * f) + fwd[k] * h * lean * f * f * 0.6 + side[k] * s));
    const r0 = [at(0, -w), at(0, w)], r1 = [at(1 / 3, -w * 0.85), at(1 / 3, w * 0.85)], r2 = [at(2 / 3, -w * 0.55), at(2 / 3, w * 0.55)], tip = at(1, 0);
    // the way the front looks: across the blade × up (side and n are square to each other, so this is a unit vector)
    const front = [side[1] * n[2] - side[2] * n[1], side[2] * n[0] - side[0] * n[2], side[0] * n[1] - side[1] * n[0]];
    out.sheet([[r0[0], r0[1], r1[1], r1[0]], [r1[0], r1[1], r2[1], r2[0]], [r2[0], r2[1], tip]], paint, front, Math.min(0.003, Math.max(0.0008, S.width * 0.08)));
  }
  return { ...out.arrays(), blades: count, wanted, area };
}
