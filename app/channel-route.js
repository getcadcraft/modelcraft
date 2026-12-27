/* SPDX-License-Identifier: Apache-2.0 */
/**
 * channel-route.js — Channel (0.14 MW.151): a round tunnel through a solid for a cable, between two points on its surface.
 * No DOM. All lengths in millimetres. A triangle is [[x,y,z],[x,y,z],[x,y,z]], outward faces turn left.
 *
 *   routeChannel(tris, entry, exit, {diameter, wall, bend, cells = 96})
 *       → {ok: true, path: [[x,y,z]…], stats: {length, thinnestWall, tightestBend, cell}}
 *       | {ok: false, code, detail}      the router needs no manifold
 *     Codes: bad · off-surface (detail.end 'first'|'last') · no-entry · no-exit · no-way (detail.wall = the largest wall for
 *     which there is a way, or null) · too-tight (detail.radius reached).
 *   cutChannel(M, tris, path, diameter) → {ok: true, tris, removed} | {ok: false, code: 'not-solid'|'split'|'nothing'}
 *
 * How the way is found: the solid is filled into a grid of cells (block-build.js), each inside cell gets its distance to the
 * nearest triangle, cells at least diameter/2 + wall deep are free, A* runs over the free cells with a price that is lower
 * deeper in (so the way keeps to the middle), and the way is smoothed without leaving the free cells. The two ends run
 * straight in along the surface normal until they are deep enough (the lead-ins). The figures given back are measured on the
 * finished line: the wall is the distance to the nearest triangle less half the diameter.
 */
import { fillGrid } from './block-build.js';

export const CHANNEL_MAX_CELLS = 3000000;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };

const volumeAbout = (tris, o) => {
  let v = 0;
  for (const [p, q, r] of tris) { const a = sub(p, o), b = sub(q, o), c = sub(r, o); v += dot(a, cross(b, c)) / 6; }
  return v;
};

/** The point of triangle abc nearest to p (by the region p falls in). */
function closestOnTri(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, mul(ab, d1 / (d1 - d3)));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, mul(ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, mul(sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))));
  const s = va + vb + vc;
  if (!(s > 0)) return a;
  return add(a, add(mul(ab, vb / s), mul(ac, vc / s)));
}

function nearestOnSurface(tris, p) {
  let best = Infinity, point = null, tri = null;
  for (const t of tris) {
    const n = cross(sub(t[1], t[0]), sub(t[2], t[0]));
    if (!(dot(n, n) > 0)) continue;
    const q = closestOnTri(p, t[0], t[1], t[2]);
    const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2;
    if (d < best) { best = d; point = q; tri = t; }
  }
  return point ? { d: Math.sqrt(best), point, normal: unit(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))) } : null;
}

/** The nearest surface point of each of `pts` (triangles skipped by their box when they cannot be nearer than `guess`). */
function surfaceNearest(tris, pts, guess) {
  const best = guess.slice(), at = pts.map(() => null);
  for (const t of tris) {
    const lo = [0, 1, 2].map((k) => Math.min(t[0][k], t[1][k], t[2][k])), hi = [0, 1, 2].map((k) => Math.max(t[0][k], t[1][k], t[2][k]));
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], r = best[i];
      if (p[0] < lo[0] - r || p[0] > hi[0] + r || p[1] < lo[1] - r || p[1] > hi[1] + r || p[2] < lo[2] - r || p[2] > hi[2] + r) continue;
      const q = closestOnTri(p, t[0], t[1], t[2]), d = dist(p, q);
      if (d <= best[i]) { best[i] = d; at[i] = q; }
    }
  }
  return { d: best, at };
}

function makeGrid(tris, diameter, cells) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let a = 0; a < 3; a++) { if (p[a] < lo[a]) lo[a] = p[a]; if (p[a] > hi[a]) hi[a] = p[a]; }
  const ext = [0, 1, 2].map((a) => hi[a] - lo[a]);
  const across = Math.max(8, Math.min(198, Math.floor(cells)));
  let cell = Math.max(Math.max(...ext) / across, diameter / 4);
  const count = () => ext.reduce((n, e) => n * Math.max(1, Math.ceil(e / cell - 1e-9)), 1);
  while (count() > CHANNEL_MAX_CELLS) cell *= 1.05;
  const origin = [0, 1, 2].map((a) => lo[a] - (Math.max(1, Math.ceil(ext[a] / cell - 1e-9)) * cell - ext[a]) / 2);
  const g = fillGrid(tris, { cell: [cell, cell, cell], origin });
  if (!g.ok) return null;
  return { nx: g.nx, ny: g.ny, nz: g.nz, origin, cell, inside: g.bits };
}

/**
 * Depth of every cell middle below the surface, in mm (negative outside, near the surface). The cells a triangle passes
 * by are measured to it; then two passes hand each inside cell its neighbours' triangles and keep the nearest, so the
 * depth is the true distance to a triangle and not a count of grid steps.
 */
function depths(g, tris) {
  const { nx, ny, nz, inside, cell, origin } = g, n = nx * ny * nz, dim = [nx, ny, nz];
  const far = new Float64Array(n).fill(Infinity), by = new Int32Array(n).fill(-1);
  const p = [0, 0, 0];
  const offer = (c, x, y, z, t) => {
    p[0] = origin[0] + (x + 0.5) * cell; p[1] = origin[1] + (y + 0.5) * cell; p[2] = origin[2] + (z + 0.5) * cell;
    const d = dist(p, closestOnTri(p, tris[t][0], tris[t][1], tris[t][2]));
    if (d < far[c]) { far[c] = d; by[c] = t; }
  };
  for (let t = 0; t < tris.length; t++) {
    const [A, B, C] = tris[t];
    const nr = cross(sub(B, A), sub(C, A)), l = Math.hypot(nr[0], nr[1], nr[2]);
    if (!(l > 0)) continue;
    const w = Math.abs(nr[0]) > Math.abs(nr[1]) ? (Math.abs(nr[0]) > Math.abs(nr[2]) ? 0 : 2) : (Math.abs(nr[1]) > Math.abs(nr[2]) ? 1 : 2);
    const u = (w + 1) % 3, v = (w + 2) % 3;
    const at = (k, val) => Math.floor((val - origin[k]) / cell - 0.5);
    const range = (k) => [Math.max(0, at(k, Math.min(A[k], B[k], C[k])) - 1), Math.min(dim[k] - 1, at(k, Math.max(A[k], B[k], C[k])) + 2)];
    const [u0, u1] = range(u), [v0, v1] = range(v), [w0, w1] = range(w);
    const reach = 1.5 * cell * l / Math.abs(nr[w]);   // along w, how far from the plane is still within 1.5 cells
    const i = [0, 0, 0];
    for (let a = u0; a <= u1; a++) for (let b = v0; b <= v1; b++) {
      const on = A[w] - (nr[u] * (origin[u] + (a + 0.5) * cell - A[u]) + nr[v] * (origin[v] + (b + 0.5) * cell - A[v])) / nr[w];
      const lo = Math.max(w0, at(w, on - reach)), hi = Math.min(w1, at(w, on + reach) + 1);
      for (let e = lo; e <= hi; e++) {
        i[u] = a; i[v] = b; i[w] = e;
        offer(i[0] + nx * (i[1] + ny * i[2]), i[0], i[1], i[2], t);
      }
    }
  }
  const back = [];   // the 13 neighbours already seen when walking forward
  for (let k = -1; k <= 0; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    if (k === 0 && (j > 0 || (j === 0 && i >= 0))) continue;
    back.push([i, j, k]);
  }
  for (const dir of [1, -1, 1, -1]) {
    for (let s = 0; s < n; s++) {
      const c = dir > 0 ? s : n - 1 - s;
      if (!inside[c]) continue;
      const x = c % nx, y = Math.floor(c / nx) % ny, z = Math.floor(c / (nx * ny));
      for (const [i, j, k] of back) {
        const a = x + dir * i, b = y + dir * j, e = z + dir * k;
        if (a < 0 || b < 0 || e < 0 || a >= nx || b >= ny || e >= nz) continue;
        const t = by[a + nx * (b + ny * e)];
        if (t >= 0 && t !== by[c]) offer(c, x, y, z, t);
      }
    }
  }
  for (let c = 0; c < n; c++) {
    if (far[c] === Infinity) far[c] = inside[c] ? 0 : cell / 2;
    if (!inside[c]) far[c] = -far[c];
  }
  return far;
}

const cellOf = (g, p) => {
  const i = [0, 1, 2].map((a) => Math.floor((p[a] - g.origin[a]) / g.cell));
  if (i[0] < 0 || i[1] < 0 || i[2] < 0 || i[0] >= g.nx || i[1] >= g.ny || i[2] >= g.nz) return -1;
  return i[0] + g.nx * (i[1] + g.ny * i[2]);
};
const middle = (g, c) => [g.origin[0] + (c % g.nx + 0.5) * g.cell, g.origin[1] + (Math.floor(c / g.nx) % g.ny + 0.5) * g.cell, g.origin[2] + (Math.floor(c / (g.nx * g.ny)) + 0.5) * g.cell];

/** Depth anywhere, between the eight cell middles round the point. */
function depthAt(g, depth, p) {
  const f = [0, 1, 2].map((a) => (p[a] - g.origin[a]) / g.cell - 0.5);
  const i = f.map(Math.floor), t = f.map((v, a) => v - i[a]);
  let sum = 0;
  for (let q = 0; q < 8; q++) {
    const x = i[0] + (q & 1), y = i[1] + ((q >> 1) & 1), z = i[2] + ((q >> 2) & 1);
    const v = x < 0 || y < 0 || z < 0 || x >= g.nx || y >= g.ny || z >= g.nz ? -g.cell / 2 : depth[x + g.nx * (y + g.ny * z)];
    sum += v * ((q & 1) ? t[0] : 1 - t[0]) * ((q & 2) ? t[1] : 1 - t[1]) * ((q & 4) ? t[2] : 1 - t[2]);
  }
  return sum;
}

/** Walk in from a surface point against the normal until a free cell. → {cell} or null. */
function leadIn(g, depth, point, inward, need) {
  const far = Math.max(3 * need, 4 * g.cell);
  for (let s = g.cell / 2; s <= far + 1e-9; s += g.cell / 4) {
    const c = cellOf(g, add(point, mul(inward, s)));
    if (c >= 0 && g.inside[c]) { if (depth[c] >= need - 1e-9) return { cell: c }; } else if (s > 2 * g.cell) return null;
  }
  return null;
}

/** A* over the free cells, 26 neighbours; a step costs its length × (1 + need / depth). → [cell…] or null. */
function findWay(g, depth, from, to, need) {
  const { nx, ny, nz, cell } = g, n = nx * ny * nz;
  const cost = new Float64Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const keys = [], vals = [];
  const push = (key, val) => {
    let i = keys.length;
    keys.push(key); vals.push(val);
    while (i > 0) { const u = (i - 1) >> 1; if (keys[u] <= key) break; keys[i] = keys[u]; vals[i] = vals[u]; i = u; }
    keys[i] = key; vals[i] = val;
  };
  const pop = () => {
    const top = vals[0], key = keys.pop(), val = vals.pop(), len = keys.length;
    if (len) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= len) break;
        if (c + 1 < len && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        keys[i] = keys[c]; vals[i] = vals[c]; i = c;
      }
      keys[i] = key; vals[i] = val;
    }
    return top;
  };
  const end = middle(g, to);
  cost[from] = 0; push(dist(middle(g, from), end), from);
  while (keys.length) {
    const c = pop();
    if (done[c]) continue;
    done[c] = 1;
    if (c === to) { const way = []; for (let q = to; q >= 0; q = came[q]) way.push(q); return way.reverse(); }
    const x = c % nx, y = Math.floor(c / nx) % ny, z = Math.floor(c / (nx * ny));
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = x + i, b = y + j, e = z + k;
      if ((!i && !j && !k) || a < 0 || b < 0 || e < 0 || a >= nx || b >= ny || e >= nz) continue;
      const q = a + nx * (b + ny * e);
      if (done[q] || depth[q] < need - 1e-9) continue;
      const v = cost[c] + Math.hypot(i, j, k) * cell * (1 + need / depth[q]);
      if (v < cost[q]) { cost[q] = v; came[q] = c; push(v + Math.hypot(a * cell + g.origin[0] + cell / 2 - end[0], b * cell + g.origin[1] + cell / 2 - end[1], e * cell + g.origin[2] + cell / 2 - end[2]), q); }
    }
  }
  return null;
}

const arcOf = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + dist(pts[i - 1], pts[i])); return s; };
const pointAt = (pts, s, at) => {
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= at) lo = m; else hi = m; }
  const len = s[hi] - s[lo], t = len > 0 ? Math.max(0, Math.min(1, (at - s[lo]) / len)) : 0;
  return add(pts[lo], mul(sub(pts[hi], pts[lo]), t));
};
function resample(pts, step) {
  const s = arcOf(pts), total = s[s.length - 1], n = Math.max(2, Math.ceil(total / step));
  const out = [pts[0]];
  for (let i = 1; i < n; i++) out.push(pointAt(pts, s, (total * i) / n));
  out.push(pts[pts.length - 1]);
  return out;
}

/** The radius of the circle through three points (Infinity when they are in line). */
function radius3(a, b, c) {
  const ab = dist(a, b), bc = dist(b, c), ca = dist(c, a), n = cross(sub(b, a), sub(c, a)), area2 = Math.hypot(n[0], n[1], n[2]);
  if (!(area2 > 1e-12 * Math.max(ab, bc) ** 2)) return dot(sub(b, a), sub(c, b)) >= 0 ? Infinity : 0;   // folded back on itself
  return (ab * bc * ca) / (2 * area2);
}

/** Radius at every sample, by three points `bend/2` of line apart (less near the ends, never under three cells' worth). */
function radii(pts, bend, cell) {
  const s = arcOf(pts), total = s[s.length - 1];
  const half = Math.max(bend, 6 * cell) / 2, least = Math.min(half, 3 * cell);
  return pts.map((p, i) => {
    const h = Math.max(least, Math.min(half, s[i], total - s[i]));
    if (s[i] < h - 1e-9 || total - s[i] < h - 1e-9) return Infinity;
    return radius3(pointAt(pts, s, s[i] - h), p, pointAt(pts, s, s[i] + h));
  });
}

/**
 * The depth a sample must keep: the free depth in the middle, less in the lead-ins (rising from the surface), and never
 * more than it already has.
 */
const floorAt = (need, endArc, have) => Math.min(need, 0.6 * endArc, have);

/** Take the staircase out: each sample moves toward the middle of its two neighbours without leaving its depth. */
function relax(g, depth, pts, need, rounds) {
  const s = arcOf(pts), total = s[s.length - 1];
  const at = pts.map((p) => depthAt(g, depth, p));
  for (let r = 0; r < rounds; r++) {
    for (let q = 1; q < pts.length - 1; q++) {
      const i = r % 2 ? pts.length - 1 - q : q;   // there and back, so neither end leads
      const p = pts[i], a = pts[i - 1], b = pts[i + 1];
      const c = [p[0] + 0.8 * ((a[0] + b[0]) / 2 - p[0]), p[1] + 0.8 * ((a[1] + b[1]) / 2 - p[1]), p[2] + 0.8 * ((a[2] + b[2]) / 2 - p[2])];
      const d = depthAt(g, depth, c);
      if (d >= floorAt(need, Math.min(s[i], total - s[i]), at[i]) - 1e-9) { pts[i] = c; at[i] = d; }
    }
  }
}

/**
 * Round the bends: control points `h` apart, each moved to where the line bends least there (from two neighbours on each
 * side), kept at its depth. The first two and last two stay, so the line leaves each face straight. `near(arc)` limits
 * which move. → the new line through the control points, sampled every `step`.
 */
function unbend(g, depth, pts, ends, need, h, step, rounds, near) {
  const c = resample(pts, h), n = c.length - 1;
  const seg = arcOf(c)[n] / n;
  if (n < 4) return pts;
  c[1] = add(ends[0].point, mul(ends[0].inward, seg));
  c[n - 1] = add(ends[1].point, mul(ends[1].inward, seg));
  const s = arcOf(c), total = s[n], at = c.map((p) => depthAt(g, depth, p));
  const moves = c.map((p, i) => i > 1 && i < n - 1 && near(s[i]));
  for (let r = 0; r < rounds; r++) {
    let most = 0;
    for (let q = 2; q < n - 1; q++) {
      const i = r % 2 ? n - q : q;
      if (!moves[i]) continue;
      const p = c[i], t = [0, 0, 0];
      for (let k = 0; k < 3; k++) t[k] = (4 * (c[i - 1][k] + c[i + 1][k]) - (c[i - 2][k] + c[i + 2][k])) / 6;
      const low = floorAt(need, Math.min(s[i], total - s[i]), at[i]) - 1e-9;
      for (const f of [1.4, 0.6, 0.15]) {   // over-relaxed first: this settles slowly
        const m = [p[0] + f * (t[0] - p[0]), p[1] + f * (t[1] - p[1]), p[2] + f * (t[2] - p[2])];
        const d = depthAt(g, depth, m);
        if (d >= low) { most = Math.max(most, dist(p, m)); c[i] = m; at[i] = d; break; }
      }
    }
    if (most < 1e-4 * seg) break;
  }
  // a curve through the control points (Catmull-Rom; the points are evenly spaced), then even samples along it
  const fine = [c[0]], parts = Math.max(2, Math.ceil(seg / step) * 2);
  for (let i = 0; i < n; i++) {
    const p0 = c[Math.max(0, i - 1)], p1 = c[i], p2 = c[i + 1], p3 = c[Math.min(n, i + 2)];
    for (let j = 1; j <= parts; j++) {
      const u = j / parts, u2 = u * u, u3 = u2 * u;
      fine.push([0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * u3)));
    }
  }
  return resample(fine, step);
}

/** The ends and the free way for one wall; used for the answer and for finding which wall would do. */
function attempt(g, depth, ends, need) {
  const a = leadIn(g, depth, ends[0].point, ends[0].inward, need);
  if (!a) return { code: 'no-entry' };
  const b = leadIn(g, depth, ends[1].point, ends[1].inward, need);
  if (!b) return { code: 'no-exit' };
  const way = findWay(g, depth, a.cell, b.cell, need);
  return way ? { way } : { code: 'no-way' };
}

export function routeChannel(tris, entry, exit, opts = {}) {
  const { diameter, wall = 0, bend = 0, cells = 96 } = opts;
  const finite = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  if (!tris.length || !(diameter > 0) || !(wall >= 0) || !(bend >= 0) || !Number.isFinite(diameter + wall + bend) || !finite(entry) || !finite(exit)) return { ok: false, code: 'bad', detail: {} };
  const g = makeGrid(tris, diameter, cells);
  if (!g) return { ok: false, code: 'bad', detail: {} };
  const outward = volumeAbout(tris, tris[0][0]) >= 0 ? 1 : -1;
  const ends = [];
  for (const [i, p] of [entry, exit].entries()) {
    const near = nearestOnSurface(tris, p);
    const end = i ? 'last' : 'first';
    if (!near || near.d > 2 * g.cell) return { ok: false, code: 'off-surface', detail: { end, off: near ? near.d : null, cell: g.cell } };
    ends.push({ point: near.point, inward: mul(near.normal, -outward) });
  }
  const depth = depths(g, tris);
  const need = diameter / 2 + wall;
  const first = attempt(g, depth, ends, need);
  if (!first.way) {
    // which wall would do: between none and the one asked for, six halvings
    const none = attempt(g, depth, ends, diameter / 2);
    if (!none.way) return { ok: false, code: none.code, detail: { wall: null, cell: g.cell } };
    let lo = 0, hi = wall;
    for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (attempt(g, depth, ends, diameter / 2 + m).way) lo = m; else hi = m; }
    return { ok: false, code: 'no-way', detail: { wall: lo, cell: g.cell } };
  }

  // the line: in at the first end, through the cells, out at the last; then smoothed
  const step = g.cell / 2, stub = Math.min(diameter / 2, need);
  const rough = [ends[0].point, add(ends[0].point, mul(ends[0].inward, stub))];
  for (const c of first.way) rough.push(middle(g, c));
  rough.push(add(ends[1].point, mul(ends[1].inward, stub)), ends[1].point);
  // cells that lie between an end and its stub would send the line out and back: drop them
  const behind = (p, e) => { const v = sub(p, e.point); return dot(v, e.inward) <= stub && dist(p, e.point) < 2 * stub + g.cell; };
  let pts = resample(rough.filter((p, i) => i < 2 || i >= rough.length - 2 || (!behind(p, ends[0]) && !behind(p, ends[1]))), step);
  for (let r = 0; r < 3; r++) { relax(g, depth, pts, need, 15); pts = resample(pts, step); }

  // round it: aim a little over the bend asked for (and over two diameters, so it is never needlessly sharp)
  const aim = Math.max(1.05 * bend, 2 * diameter);
  let rad = radii(pts, bend, g.cell), best = { pts, rad, worst: Math.min(...rad) };
  for (let pass = 0; pass < 6 && Math.min(...radii(best.pts, aim, g.cell)) < aim; pass++) {
    const s = arcOf(pts), want = radii(pts, aim, g.cell), tight = s.filter((v, i) => want[i] < aim);
    if (!tight.length) break;
    const reach = aim * (1 + pass / 2);   // near the tight places first, so the rest stays in the middle; wider each time
    const h = Math.max(step, Math.min(aim / (pass < 3 ? 4 : 6), need));
    pts = unbend(g, depth, pts, ends, need, h, step, 3000, (v) => pass > 3 || tight.some((t) => Math.abs(t - v) <= reach));
    rad = radii(pts, bend, g.cell);
    const worst = Math.min(...rad);
    if (worst >= Math.min(bend, best.worst)) best = { pts, rad, worst };
  }
  pts = best.pts;
  const worst = best.worst;
  if (worst < bend - 1e-9) return { ok: false, code: 'too-tight', detail: { radius: worst, cell: g.cell } };

  // the figures, from the finished line; the wall leaves out the lead-ins (a wall's depth of line in from each end)
  const s = arcOf(pts), length = s[s.length - 1];
  let from = 0, to = pts.length - 1;
  while (from < to && (s[from] < need || depthAt(g, depth, pts[from]) < need - 1e-9)) from++;
  while (to > from && (length - s[to] < need || depthAt(g, depth, pts[to]) < need - 1e-9)) to--;
  const mid = pts.slice(from, to + 1);
  const clear = surfaceNearest(tris, mid, mid.map((p) => Math.max(depthAt(g, depth, p), 0) + 2 * g.cell)).d;
  return { ok: true, path: pts, stats: { length, thinnestWall: Math.min(...clear) - diameter / 2, tightestBend: worst, cell: g.cell } };
}

/** Keep the first and last point and, between, points at least `least` apart. */
export function thinPath(path, least) {
  const out = [path[0]];
  for (let i = 1; i < path.length - 1; i++) if (dist(out[out.length - 1], path[i]) >= least && dist(path[i], path[path.length - 1]) >= least) out.push(path[i]);
  out.push(path[path.length - 1]);
  return out;
}

function toManifold(M, tris, o) {
  const key = new Map(), verts = [], idx = [];
  const vid = (p) => {
    const q = sub(p, o);
    const k = q.map((x) => Math.round(x * 1e4)).join(',');   // weld to 0.1 µm
    let i = key.get(k);
    if (i === undefined) { i = verts.length / 3; key.set(k, i); verts.push(q[0], q[1], q[2]); }
    return i;
  };
  const fid = [];   // MW.1741: tris.ids keep two paints on one flat side apart
  tris.forEach((t, k) => {
    const a = vid(t[0]), b = vid(t[1]), c = vid(t[2]);
    if (a !== b && b !== c && a !== c) { idx.push(a, b, c); if (tris.ids) fid.push(tris.ids[k]); }
  });
  if (!idx.length) return null;
  const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(idx), ...(tris.ids ? { faceID: new Uint32Array(fid) } : {}) });
  mesh.merge();
  let man;
  try { man = new M.Manifold(mesh); } catch { return null; }
  if (man.status() !== 'NoError' || man.isEmpty()) { man.delete?.(); return null; }
  return man;
}

export function cutChannel(M, tris, path, diameter) {
  if (!path || path.length < 2 || !(diameter > 0)) return { ok: false, code: 'nothing' };
  const r = diameter / 2;
  const line = thinPath(path, diameter / 3);
  // each end 1 mm on past the surface, so the hole breaks cleanly through
  line.unshift(add(line[0], mul(unit(sub(path[0], path[1])), 1)));
  line.push(add(line[line.length - 1], mul(unit(sub(path[path.length - 1], path[path.length - 2])), 1)));
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  const o = lo.map((v, k) => (v + hi[k]) / 2);
  const made = [], keep = (m) => (made.push(m), m);
  try {
    const body = toManifold(M, tris, o);
    if (!body) return { ok: false, code: 'not-solid' };
    keep(body);
    const ball = keep(M.Manifold.sphere(r, 16));
    const balls = line.map((p) => keep(ball.translate(sub(p, o))));
    const parts = [];
    for (let i = 0; i + 1 < balls.length; i++) parts.push(keep(M.Manifold.hull([balls[i], balls[i + 1]])));
    const tube = keep(M.Manifold.union(parts));
    const left = keep(body.subtract(tube));
    if (left.isEmpty()) return { ok: false, code: 'nothing' };
    const pieces = left.decompose().map(keep);
    if (pieces.length !== 1) return { ok: false, code: 'split' };
    const mesh = left.getMesh();
    const grid = (v, k) => Math.round((o[k] + v) * 1e3) / 1e3;   // the 1 µm grid, here in mm
    const P = (i) => [grid(mesh.vertProperties[i * mesh.numProp], 0), grid(mesh.vertProperties[i * mesh.numProp + 1], 1), grid(mesh.vertProperties[i * mesh.numProp + 2], 2)];
    const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
    const out = [];
    for (let i = 0; i < mesh.triVerts.length; i += 3) {
      const a = P(mesh.triVerts[i]), b = P(mesh.triVerts[i + 1]), c = P(mesh.triVerts[i + 2]);
      if (!same(a, b) && !same(b, c) && !same(a, c)) out.push([a, b, c]);
    }
    const removed = Math.abs(volumeAbout(tris, o)) - Math.abs(volumeAbout(out, o));
    if (!(removed > 0)) return { ok: false, code: 'nothing' };
    return { ok: true, tris: out, removed };
  } finally {
    for (const m of made) m.delete?.();
  }
}
