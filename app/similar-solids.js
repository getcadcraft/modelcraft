/* SPDX-License-Identifier: Apache-2.0 */
/**
 * similar-solids.js — Select similar solids (0.13 MW.110). Pure measuring and comparing; no DOM, no kernel, nothing changes in the model.
 *   measureTris(tris)               → {volume, area, sizes: [a, b, c], box: [dx, dy, dz], longest} | null (no triangles, or no volume)
 *       volume: signed tetrahedra, absolute value. area: sum of triangle areas. sizes: the square roots of the three principal second
 *       moments of the SURFACE (area-weighted, about the area centroid), largest first: they do not change when the solid is turned.
 *       box / longest: the box round the solid as it stands (they do change when it is turned; only Size by longest side uses them).
 *   alike(a, b, tolPct)             → volume (by cube root), area (by square root) and the three sizes each agree within tolPct percent of
 *                                     the larger of the two, so one figure is one length tolerance. A mirror image is alike: the
 *                                     measures cannot tell it apart.
 *   findAlike(seeds, all, tolPct)   → ids in `all` ({id, m}) that are alike any seed ({id, m}); the seeds themselves are included
 *   findBySize(all, {by: 'volume' | 'longest', min, max}) → ids whose figure is within min..max (a missing limit is open)
 *   makeMeasurer(count?)            → {measure(item), longest(item)} caching by item.key so a definition placed 5000 times is measured once
 *   scaleKey(defId, m)              → the cache key: definition id and the three scale factors of the placement matrix
 */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Eigenvalues of a symmetric 3 x 3 matrix (own Jacobi sweeps), largest first. */
export function eigenSym3(S) {
  const a = [S[0].slice(), S[1].slice(), S[2].slice()];
  for (let sweep = 0; sweep < 50; sweep++) {
    const off = Math.abs(a[0][1]) + Math.abs(a[0][2]) + Math.abs(a[1][2]);
    const dg = Math.abs(a[0][0]) + Math.abs(a[1][1]) + Math.abs(a[2][2]);
    if (off <= 1e-300 || off < dg * 1e-17) break;
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (a[p][q] === 0) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 3; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
    }
  }
  return [a[0][0], a[1][1], a[2][2]].sort((x, y) => y - x);
}

export function measureTris(tris) {
  if (!tris || !tris.length) return null;
  const o = tris[0][0];   // work near the first corner: keeps the sums small far from the origin
  let vol = 0, area = 0;
  const cen = [0, 0, 0];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  const parts = [];
  for (const t of tris) {
    const a = sub(t[0], o), b = sub(t[1], o), c = sub(t[2], o);
    for (const p of [t[0], t[1], t[2]]) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    const u = sub(b, a), v = sub(c, a);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const A = 0.5 * Math.hypot(n[0], n[1], n[2]);
    if (!(A > 0)) continue;
    area += A;
    for (let k = 0; k < 3; k++) cen[k] += A * (a[k] + b[k] + c[k]) / 3;
    parts.push([A, a, b, c]);
  }
  vol = Math.abs(vol);
  if (!(area > 0) || !(vol > 1e-18 * area * Math.sqrt(area))) return null;
  for (let k = 0; k < 3; k++) cen[k] /= area;
  // second moments of each triangle about the centroid: A/12 (sum v v' + s s'), v taken from the centroid
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const [A, a0, b0, c0] of parts) {
    const a = sub(a0, cen), b = sub(b0, cen), c = sub(c0, cen);
    const s = [a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += A / 12 * (a[i] * a[j] + b[i] * b[j] + c[i] * c[j] + s[i] * s[j]);
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] /= area;
  const sizes = eigenSym3(C).map((x) => Math.sqrt(Math.max(0, x)));
  const box = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
  return { volume: vol, area, sizes, box, longest: Math.max(...box) };
}

export function alike(a, b, tolPct) {
  if (!a || !b) return false;
  const tol = Math.max(0, Number(tolPct) || 0) / 100;
  const near = (x, y) => { const m = Math.max(Math.abs(x), Math.abs(y)); return m === 0 || Math.abs(x - y) <= tol * m + m * 1e-12; };
  if (!near(Math.cbrt(a.volume), Math.cbrt(b.volume)) || !near(Math.sqrt(a.area), Math.sqrt(b.area))) return false;
  for (let k = 0; k < 3; k++) if (!near(a.sizes[k], b.sizes[k])) return false;
  return true;
}

export function findAlike(seeds, all, tolPct) {
  const S = seeds.filter((s) => s.m);
  const out = [];
  for (const x of all) if (x.m && (S.some((s) => s.id === x.id) || S.some((s) => alike(s.m, x.m, tolPct)))) out.push(x.id);
  return out;
}

export function findBySize(all, { by = 'volume', min = null, max = null } = {}) {
  const out = [];
  for (const x of all) {
    if (!x.m) continue;
    const v = by === 'longest' ? x.m.longest : x.m.volume;
    if ((min === null || min === undefined || v >= min) && (max === null || max === undefined || v <= max)) out.push(x.id);
  }
  return out;
}

export function scaleKey(defId, m) {
  const r = (x) => Math.round(x * 1e9) / 1e9;
  return defId + '|' + [r(Math.hypot(m[0], m[1], m[2])), r(Math.hypot(m[4], m[5], m[6])), r(Math.hypot(m[8], m[9], m[10]))].join(',');
}

/** item: {id, key, tris: () => triangles where the solid stands}. The shape figures are cached by key; the box is per placement. */
export function makeMeasurer() {
  const cache = new Map();
  const r = { calls: 0 };
  r.measure = (item) => {
    if (!cache.has(item.key)) { r.calls++; cache.set(item.key, measureTris(item.tris())); }
    return cache.get(item.key);
  };
  r.withBox = (item) => {   // the figures with this placement's own box
    const m = r.measure(item);
    if (!m) return null;
    if (item.box === undefined) { const x = measureTris(item.tris()); item.box = x ? { box: x.box, longest: x.longest } : null; }
    return item.box ? { ...m, box: item.box.box, longest: item.box.longest } : null;
  };
  return r;
}
