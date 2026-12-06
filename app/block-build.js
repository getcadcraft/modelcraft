/* SPDX-License-Identifier: Apache-2.0 */
/**
 * block-build.js — Build from blocks (0.13 MW.112). No DOM, no manifold: model units in, the same out.
 *   fillGrid(tris, {cell:[cx,cy,cz], origin?})  → {ok, nx, ny, nz, origin, cell, bits, filled} | {ok:false, code:'too-many', cell, factor}
 *   blocksTris(grid, {bits?})                   → {tris, pieces:[tris], touching, rects}   outer faces only, flat sides merged
 *   layBricks(grid, {widths, lengths})          → {bricks:[{i,j,k,w,l,dir}], counts:[{w,l,n}], stats:{stackedJoints, courses}}
 *   brickTris(brick, {pitch, course, stud, studSides, openTop, origin}) → closed triangles (box + studs as one mesh)
 *   studPrisms / courseTris                     → the merged-course form (studs stand 0.01 into the slab, separate closed prisms)
 *   countsText(counts), countsCsv(counts)
 * A triangle is [[x,y,z],[x,y,z],[x,y,z]].
 *
 * Inside test: one ray along Z through each column of cell middles. The ray is nudged by 1e-7 of a cell in X and Y (always, by a
 * fixed odd amount), and a hit on a triangle's edge or corner is settled by one fixed rule on the edge's own two end points, so two
 * triangles that share an edge never both count or both miss it. Crossings are summed with their direction (winding), so several
 * overlapping solids fill as their union. A cell is filled when its middle is between a crossing going in and the next going out.
 */
export const MAX_CELLS = 200;
export const BRICK_DEFAULTS = { pitch: 8, course: 9.6, stud: { d: 4.8, h: 1.7 } };

export function fillGrid(tris, opts = {}) {
  const cell = opts.cell || [1, 1, 1];
  if (!tris.length || !cell.every((c) => c > 0)) return { ok: false, code: 'empty' };
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let a = 0; a < 3; a++) { if (p[a] < lo[a]) lo[a] = p[a]; if (p[a] > hi[a]) hi[a] = p[a]; }
  const origin = opts.origin ? opts.origin.slice() : lo.slice();
  const n = [0, 1, 2].map((a) => Math.max(1, Math.ceil((hi[a] - origin[a]) / cell[a] - 1e-9)));
  const worst = Math.max(...n);
  if (worst > MAX_CELLS) {
    const f = Math.max(...[0, 1, 2].map((a) => (hi[a] - origin[a]) / cell[a] / MAX_CELLS)) * (1 + 1e-9);
    return { ok: false, code: 'too-many', factor: f, cell: cell.map((c) => c * f), cells: n };
  }
  const [nx, ny, nz] = n, [cx, cy, cz] = cell;
  const bits = new Uint8Array(nx * ny * nz);
  const cols = new Array(nx * ny);   // per column: flat [z, dir, z, dir, …]
  const ex = cx * 1e-7 * 0.7071067811865476, ey = cy * 1e-7 * 0.5773502691896258;
  const edgeSide = (a, b, px, py) => {   // sign of (b-a)x(p-a), evaluated from the end point that sorts first; flip when reversed
    let flip = 1;
    if (b[0] < a[0] || (b[0] === a[0] && b[1] < a[1])) { const t = a; a = b; b = t; flip = -1; }
    const v = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
    return { v: v * flip, flip };
  };
  for (const t of tris) {
    const [A, B, C] = t;
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    if (area === 0) continue;
    const up = area > 0 ? 1 : -1;
    const minx = Math.min(A[0], B[0], C[0]), maxx = Math.max(A[0], B[0], C[0]);
    const miny = Math.min(A[1], B[1], C[1]), maxy = Math.max(A[1], B[1], C[1]);
    const i0 = Math.max(0, Math.floor((minx - origin[0]) / cx - 0.5) - 1), i1 = Math.min(nx - 1, Math.ceil((maxx - origin[0]) / cx - 0.5) + 1);
    const j0 = Math.max(0, Math.floor((miny - origin[1]) / cy - 0.5) - 1), j1 = Math.min(ny - 1, Math.ceil((maxy - origin[1]) / cy - 0.5) + 1);
    // plane z = A.z + gx*(x-Ax) + gy*(y-Ay)
    const gx = ((B[2] - A[2]) * (C[1] - A[1]) - (C[2] - A[2]) * (B[1] - A[1])) / area;
    const gy = ((C[2] - A[2]) * (B[0] - A[0]) - (B[2] - A[2]) * (C[0] - A[0])) / area;
    for (let j = j0; j <= j1; j++) {
      const py = origin[1] + (j + 0.5) * cy + ey;
      for (let i = i0; i <= i1; i++) {
        const px = origin[0] + (i + 0.5) * cx + ex;
        let inside = true;
        for (const [P, Q] of [[A, B], [B, C], [C, A]]) {
          const e = edgeSide(P, Q, px, py);
          const s = e.v * up;
          if (!(s > 0 || (s === 0 && e.flip * up > 0))) { inside = false; break; }
        }
        if (!inside) continue;
        const z = A[2] + gx * (px - A[0]) + gy * (py - A[1]);
        const c = cols[i + nx * j] || (cols[i + nx * j] = []);
        c.push(z, up);
      }
    }
  }
  let filled = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = cols[i + nx * j];
    if (!c) continue;
    const m = c.length / 2, order = Array.from({ length: m }, (_, q) => q).sort((p, q) => c[2 * p] - c[2 * q]);
    let w = 0, kk = 0;
    for (let q = 0; q < m; q++) {
      const z = c[2 * order[q]];
      w += c[2 * order[q] + 1];
      // the cells whose middle lies from this crossing up to the next one are inside while the winding is not zero
      const zNext = q + 1 < m ? c[2 * order[q + 1]] : Infinity;
      if (w === 0) continue;
      let k = Math.max(0, Math.ceil((z - origin[2]) / cz - 0.5));
      for (; k < nz; k++) {
        const zm = origin[2] + (k + 0.5) * cz;
        if (zm < z) continue;
        if (zm >= zNext) break;
        if (!bits[i + nx * (j + ny * k)]) { bits[i + nx * (j + ny * k)] = 1; filled++; }
      }
    }
    void kk;
  }
  return { ok: true, nx, ny, nz, origin, cell: cell.slice(), bits, filled };
}

const idx = (g, i, j, k) => i + g.nx * (j + g.ny * k);
const isF = (g, bits, i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < g.nx && j < g.ny && k < g.nz && bits[idx(g, i, j, k)] === 1;

/** Split the filled cells into 6-connected pieces → [Uint8Array bits…]; and count the places where cells touch only along an edge or at a corner. */
export function pieceBits(g, bits = g.bits) {
  const id = new Int32Array(bits.length), out = [];
  const stack = [];
  for (let s = 0; s < bits.length; s++) {
    if (!bits[s] || id[s]) continue;
    const b = new Uint8Array(bits.length); out.push(b);
    const lab = out.length; id[s] = lab; stack.push(s);
    while (stack.length) {
      const c = stack.pop(); b[c] = 1;
      const i = c % g.nx, j = Math.floor(c / g.nx) % g.ny, k = Math.floor(c / (g.nx * g.ny));
      for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const a = i + di, bb = j + dj, cc = k + dk;
        if (!isF(g, bits, a, bb, cc)) continue;
        const q = idx(g, a, bb, cc);
        if (!id[q]) { id[q] = lab; stack.push(q); }
      }
    }
  }
  return out;
}

export function countTouching(g, bits = g.bits) {
  let n = 0;
  const f = (i, j, k) => isF(g, bits, i, j, k);
  // an edge with the two cells across from each other filled and the other two empty (all three axes), and a corner where the
  // filled cells of its eight (or the empty ones) do not hang together face to face
  for (let k = -1; k < g.nz; k++) for (let j = -1; j < g.ny; j++) for (let i = -1; i < g.nx; i++) {
    const c = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]].map(([a, b, d]) => f(i + a, j + b, k + d));
    const cnt = c.filter(Boolean).length;
    if (cnt === 0 || cnt === 8) continue;
    let bad = false;
    // edge rings: cell pairs (a,b,c,d) around a lattice edge are the four cells of the 2×2 in a plane; here the cube holds two rings per axis
    for (const ring of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) {
      const r = ring.map((q) => c[q]);
      if (r[0] === r[2] && r[1] === r[3] && r[0] !== r[1]) bad = true;
    }
    if (!bad) {
      const comps = (want) => {
        const left = []; for (let q = 0; q < 8; q++) if (c[q] === want) left.push(q);
        if (!left.length) return 0;
        let n = 0; const seen = new Set();
        for (const s of left) {
          if (seen.has(s)) continue; n++;
          const st = [s]; seen.add(s);
          while (st.length) { const q = st.pop(); for (const bit of [1, 2, 4]) { const o = q ^ bit; if (c[o] === want && !seen.has(o)) { seen.add(o); st.push(o); } } }
        }
        return n;
      };
      if (comps(true) > 1 || comps(false) > 1) bad = true;
    }
    if (bad) n++;
  }
  return n;
}

function rectsOf(g, bits) {
  const dims = [g.nx, g.ny, g.nz], rects = [];
  for (let d = 0; d < 3; d++) {
    const u = (d + 1) % 3, v = (d + 2) % 3, nu = dims[u], nv = dims[v];
    for (const s of [1, -1]) {
      for (let p = 0; p <= dims[d]; p++) {
        const mask = new Uint8Array(nu * nv);
        const at = (a, b, q) => { const c = [0, 0, 0]; c[d] = q; c[u] = a; c[v] = b; return isF(g, bits, c[0], c[1], c[2]); };
        for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) {
          const lowF = at(a, b, p - 1), highF = at(a, b, p);
          if (s === 1 ? (lowF && !highF) : (!lowF && highF)) mask[a + nu * b] = 1;
        }
        for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) {
          if (!mask[a + nu * b]) continue;
          let a1 = a + 1; while (a1 < nu && mask[a1 + nu * b]) a1++;
          let b1 = b + 1;
          for (; b1 < nv; b1++) { let all = true; for (let q = a; q < a1; q++) if (!mask[q + nu * b1]) { all = false; break; } if (!all) break; }
          for (let bb = b; bb < b1; bb++) for (let q = a; q < a1; q++) mask[q + nu * bb] = 0;
          rects.push({ d, s, p, u0: a, u1: a1, v0: b, v1: b1 });
        }
      }
    }
  }
  return rects;
}

function trisFromRects(g, rects) {
  const dims = [g.nx, g.ny, g.nz];
  const pt = (r, a, b) => { const c = [0, 0, 0]; c[r.d] = r.p; c[(r.d + 1) % 3] = a; c[(r.d + 2) % 3] = b; return c; };
  const key = (c) => c[0] + (dims[0] + 1) * (c[1] + (dims[1] + 1) * c[2]);
  const corners = new Set();
  for (const r of rects) for (const [a, b] of [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]]) corners.add(key(pt(r, a, b)));
  const world = (c) => [g.origin[0] + c[0] * g.cell[0], g.origin[1] + c[1] * g.cell[1], g.origin[2] + c[2] * g.cell[2]];
  const tris = [];
  for (const r of rects) {
    // the border walked counter-clockwise (seen from +d), with every lattice point of the border that another rectangle has as a corner
    const ring = [];
    for (let a = r.u0; a < r.u1; a++) ring.push([a, r.v0]);
    for (let b = r.v0; b < r.v1; b++) ring.push([r.u1, b]);
    for (let a = r.u1; a > r.u0; a--) ring.push([a, r.v1]);
    for (let b = r.v1; b > r.v0; b--) ring.push([r.u0, b]);
    const isCorner = (a, b) => (a === r.u0 || a === r.u1) && (b === r.v0 || b === r.v1);
    const poly = ring.filter(([a, b]) => isCorner(a, b) || corners.has(key(pt(r, a, b))));
    let P = poly.map(([a, b]) => world(pt(r, a, b)));
    if (r.s < 0) P = P.reverse();
    if (P.length === 4) { tris.push([P[0], P[1], P[2]], [P[0], P[2], P[3]]); continue; }
    const mid = world(pt(r, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2));
    for (let q = 0; q < P.length; q++) tris.push([mid, P[q], P[(q + 1) % P.length]]);
  }
  return tris;
}

export function blocksTris(grid, opts = {}) {
  const bits = opts.bits || grid.bits;
  const touching = countTouching(grid, bits);
  const sets = touching ? pieceBits(grid, bits) : [bits];
  const pieces = [], allRects = [];
  for (const b of sets) { const rects = rectsOf(grid, b); allRects.push(...rects); pieces.push(trisFromRects(grid, rects)); }
  return { tris: pieces.flat(), pieces, touching, rects: allRects.length };
}

export function layBricks(grid, opts = {}) {
  const widths = (opts.widths || [2, 1]).slice().sort((a, b) => b - a), lengths = (opts.lengths || [8, 6, 4, 3, 2, 1]).slice().sort((a, b) => b - a);
  const { nx, ny, nz, bits } = grid;
  const bricks = [];
  let below = null;   // id of the brick at each (i,j) of the course below, -1 empty
  const idsAll = [];
  for (let k = 0; k < nz; k++) {
    const ids = new Int32Array(nx * ny).fill(-1);
    const filled = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && bits[idx(grid, i, j, k)] === 1;
    // longest run along each axis decides a course that cannot run along its own axis (a wall one cell thick)
    const maxRun = (alongX) => {
      let best = 0;
      const A = alongX ? nx : ny, T = alongX ? ny : nx;
      for (let t = 0; t < T; t++) { let r = 0; for (let a = 0; a < A; a++) { if (alongX ? filled(a, t) : filled(t, a)) { r++; if (r > best) best = r; } else r = 0; } }
      return best;
    };
    let alongX = k % 2 === 0;
    if (maxRun(alongX) <= 1 && maxRun(!alongX) > 1) alongX = !alongX;
    const A = alongX ? nx : ny, T = alongX ? ny : nx;
    const fl = (a, t) => (alongX ? filled(a, t) : filled(t, a));
    const used = new Uint8Array(A * T);
    const free = (a, t) => t >= 0 && t < T && a >= 0 && a < A && fl(a, t) && !used[a + A * t];
    const stackedAt = (a, t) => {   // is the plane between cell a-1 and a, in row t, already a joint in the course below
      if (!below) return false;
      const i0 = alongX ? a - 1 : t, j0 = alongX ? t : a - 1, i1 = alongX ? a : t, j1 = alongX ? t : a;
      if (i0 < 0 || j0 < 0 || i1 >= nx || j1 >= ny) return false;
      const p = below[i0 + nx * j0], q = below[i1 + nx * j1];
      return p >= 0 && q >= 0 && p !== q;
    };
    const plan = (a0, len, t, w, shorter) => {
      const out = []; let pos = a0, first = true;
      while (pos < a0 + len) {
        const room = a0 + len - pos;
        let at = lengths.findIndex((x) => x <= room);
        if (first && shorter) { at += shorter; if (at >= lengths.length) return null; }
        const L = lengths[at];
        out.push([pos, L]); pos += L; first = false;
      }
      let stacked = 0;
      for (let q = 1; q < out.length; q++) for (let r = 0; r < w; r++) if (stackedAt(out[q][0], t + r)) stacked++;
      return { out, stacked };
    };
    for (let t = 0; t < T; t++) {
      for (const w of widths) {
        let a = 0;
        while (a < A) {
          const ok = (x) => { for (let r = 0; r < w; r++) if (!free(x, t + r)) return false; return true; };
          if (!ok(a)) { a++; continue; }
          let b = a; while (b < A && ok(b)) b++;
          let best = null;
          for (const s of [0, 1, 2]) {
            const p = plan(a, b - a, t, w, s);
            if (p && (!best || p.stacked < best.stacked)) best = p;
            if (best && best.stacked === 0) break;
          }
          for (const [pos, L] of best.out) {
            const id = bricks.length;
            for (let r = 0; r < w; r++) for (let q = 0; q < L; q++) { used[pos + q + A * (t + r)] = 1; const i = alongX ? pos + q : t + r, j = alongX ? t + r : pos + q; ids[i + nx * j] = id; }
            bricks.push(alongX ? { i: pos, j: t, k, w, l: L, dir: 'x' } : { i: t, j: pos, k, w, l: L, dir: 'y' });
          }
          a = b;
        }
      }
    }
    idsAll.push(ids); below = ids;
  }
  // joints of one course that sit right over joints of the course below, per cell edge
  let stackedJoints = 0;
  for (let k = 1; k < nz; k++) {
    const up = idsAll[k], dn = idsAll[k - 1];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      for (const [di, dj] of [[1, 0], [0, 1]]) {
        const i2 = i + di, j2 = j + dj;
        if (i2 >= nx || j2 >= ny) continue;
        const a = up[i + nx * j], b = up[i2 + nx * j2], c = dn[i + nx * j], d = dn[i2 + nx * j2];
        if (a >= 0 && b >= 0 && a !== b && c >= 0 && d >= 0 && c !== d) stackedJoints++;
      }
    }
  }
  const m = new Map();
  for (const b of bricks) { const w = Math.min(b.w, b.l), l = Math.max(b.w, b.l), key = w + 'x' + l; const e = m.get(key) || { w, l, n: 0 }; e.n++; m.set(key, e); }
  const counts = [...m.values()].sort((p, q) => q.w * q.l - p.w * p.l || q.l - p.l);
  return { bricks, counts, stats: { stackedJoints, bricks: bricks.length, courses: nz } };
}

/** The studs that stand on a brick: for each of its cells, is nothing filled above it. */
export function openTops(grid, brick) {
  const out = [];
  for (let r = 0; r < brick.w; r++) for (let q = 0; q < brick.l; q++) {
    const i = brick.dir === 'x' ? brick.i + q : brick.i + r, j = brick.dir === 'x' ? brick.j + r : brick.j + q;
    out.push(!isF(grid, grid.bits, i, j, brick.k + 1));
  }
  return out;
}

const ringPts = (cx, cy, rad, n, z) => Array.from({ length: n }, (_, m) => [cx + rad * Math.cos(2 * Math.PI * m / n), cy + rad * Math.sin(2 * Math.PI * m / n), z]);

/** A cell's top square with the stud's ring cut in: 16 triangles between the square and a 12-sided ring, no boolean. */
function annulus(x0, y0, x1, y1, ring, z) {
  const n = ring.length, cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2;
  const O = [[x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0, z]];   // angles -45, 45, 135, 225 (unwrapped; the fifth is the first)
  const oa = [-45, 45, 135, 225, 315];
  const out = [];
  // the ring is walked from its first vertex at or after -45° (a ring of n points at 360/n degrees, the first at 0°)
  const step = 360 / n, s0 = Math.ceil(-45 / step), ia = (m) => (s0 + m) * step, I = (m) => ring[((s0 + m) % n + n) % n];
  void cxm; void cym;
  let o = 0, m = 0;
  while (o < 4 || m < n) {
    const nextO = o < 4 ? oa[o + 1] : Infinity, nextI = m < n ? ia(m + 1) : Infinity;
    if (o < 4 && (m >= n || nextO <= nextI)) { out.push([O[o % 4], O[(o + 1) % 4], I(m)]); o++; }
    else { out.push([I(m), O[o % 4], I(m + 1)]); m++; }
  }
  return out;
}

export function brickTris(brick, opts = {}) {
  const pitch = opts.pitch ?? BRICK_DEFAULTS.pitch, course = opts.course ?? BRICK_DEFAULTS.course;
  const stud = opts.stud || BRICK_DEFAULTS.stud, sides = opts.studSides || 12;
  const org = opts.origin || [0, 0, 0];
  const lx = (brick.dir === 'x' ? brick.l : brick.w), ly = (brick.dir === 'x' ? brick.w : brick.l);
  const X = (a) => org[0] + (brick.i + a) * pitch, Y = (a) => org[1] + (brick.j + a) * pitch;
  const z0 = org[2] + brick.k * course, z1 = z0 + course;
  const open = opts.openTop == null ? null : opts.openTop;
  const tris = [];
  const quad = (a, b, c, d) => tris.push([a, b, c], [a, c, d]);
  // bottom, normal down, and the top, one square per cell so every edge between cells is shared
  for (let b = 0; b < ly; b++) for (let a = 0; a < lx; a++) {
    const x0 = X(a), x1 = X(a + 1), y0 = Y(b), y1 = Y(b + 1);
    quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]);
    const local = brick.dir === 'x' ? b * brick.l + a : a * brick.l + b;   // cell order of openTops: across rows, along the length
    const has = open == null ? true : (typeof open === 'function' ? open(a, b) : open[local]);
    if (!has || !(stud.d > 0) || !(stud.h > 0)) { quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); continue; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rad = stud.d / 2;
    const ring = ringPts(cx, cy, rad, sides, z1);
    tris.push(...annulus(x0, y0, x1, y1, ring, z1));
    const top = ring.map((p) => [p[0], p[1], z1 + stud.h]);
    for (let m = 0; m < sides; m++) { const n = (m + 1) % sides; quad(ring[m], ring[n], top[n], top[m]); }
    for (let m = 1; m < sides - 1; m++) tris.push([top[0], top[m], top[m + 1]]);
  }
  // four walls, one quad per cell edge
  for (let a = 0; a < lx; a++) {
    quad([X(a), Y(0), z0], [X(a + 1), Y(0), z0], [X(a + 1), Y(0), z1], [X(a), Y(0), z1]);
    quad([X(a + 1), Y(ly), z0], [X(a), Y(ly), z0], [X(a), Y(ly), z1], [X(a + 1), Y(ly), z1]);
  }
  for (let b = 0; b < ly; b++) {
    quad([X(lx), Y(b), z0], [X(lx), Y(b + 1), z0], [X(lx), Y(b + 1), z1], [X(lx), Y(b), z1]);
    quad([X(0), Y(b + 1), z0], [X(0), Y(b), z0], [X(0), Y(b), z1], [X(0), Y(b + 1), z1]);
  }
  return tris;
}

/** Studs of a whole course as separate closed prisms standing a hundredth of a millimetre (0.6% of their height) into the slab (used by the merged-course form). */
export function studPrisms(grid, k, { pitch, course, stud, studSides = 12, origin = [0, 0, 0] }) {
  const tris = [], z1 = origin[2] + (k + 1) * course, sink = stud.h * 0.006;   // 0.01 for the starting stud, whatever the units
  for (let j = 0; j < grid.ny; j++) for (let i = 0; i < grid.nx; i++) {
    if (!isF(grid, grid.bits, i, j, k) || isF(grid, grid.bits, i, j, k + 1)) continue;
    const ring0 = ringPts(origin[0] + (i + 0.5) * pitch, origin[1] + (j + 0.5) * pitch, stud.d / 2, studSides, z1 - sink);
    const ring1 = ring0.map((p) => [p[0], p[1], z1 + stud.h]);
    for (let m = 0; m < studSides; m++) { const n = (m + 1) % studSides; tris.push([ring0[m], ring0[n], ring1[n]], [ring0[m], ring1[n], ring1[m]]); }
    for (let m = 1; m < studSides - 1; m++) { tris.push([ring1[0], ring1[m], ring1[m + 1]]); tris.push([ring0[0], ring0[m + 1], ring0[m]]); }
  }
  return tris;
}

/** One course as merged outer faces plus its studs. */
export function courseTris(grid, k, o) {
  const bits = new Uint8Array(grid.bits.length);
  for (let j = 0; j < grid.ny; j++) for (let i = 0; i < grid.nx; i++) if (grid.bits[idx(grid, i, j, k)]) bits[idx(grid, i, j, k)] = 1;
  const b = blocksTris(grid, { bits });
  return { tris: [...b.tris, ...studPrisms(grid, k, o)], pieces: b.pieces, touching: b.touching };
}

export function countsText(counts) { return counts.map((c) => c.w + ' × ' + c.l + ': ' + c.n).join('\n'); }
export function countsCsv(counts) { return ['width,length,count', ...counts.map((c) => c.w + ',' + c.l + ',' + c.n)].join('\n') + '\n'; }
