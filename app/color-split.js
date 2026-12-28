/* SPDX-License-Identifier: Apache-2.0 */
/**
 * color-split.js — Split by color (0.16 MW.1426): a painted body cut into one closed solid per color. DOM-free; ModelCraft is
 * the canonical side, PartCraft carries a byte copy (tools/modelcraft-test/print-split-sync.mjs). Millimeters, any axes.
 *
 *   colorRegions(mesh, colors, {tolerance, minPatch, join, base})
 *       mesh   {positions, indices}, welded (print3d.js weld); colors[t] = the three corner colors of triangle t, each
 *              '#rrggbb' | [r, g, b] (linear light) | null (no color: white)
 *       → {positions, indices, label (palette index per triangle), palette: [{hex, area, patches}], base (palette index;
 *         the biggest area unless `base` names another)}
 *         A triangle whose corners differ is cut where the blend between the two colors crosses one half (the edge's
 *         midpoint when the corners hold the two colors themselves). Colors nearer than `tolerance` (distance in CIE Lab)
 *         count as one; `join` {hex: hex} counts one color as another; a patch under `minPatch` mm² joins the neighbor it
 *         shares the longest border with. More than 16 colors left: throws {code: 'many', count}.
 *   splitByColor(M, mesh, regions, {mode: 'typed'|'auto'|'through', depth, most, least, gap})   M = the manifold-3d module
 *       → {pieces: [{color, mesh, volume, area, depth}], base: {color, mesh, volume}, notes: [{code, color}], body (volume)}
 *         Errors carry `code`: 'open' (the body is not closed), 'one' (one color only), 'thin' (+ color, thickness),
 *         'wrap' (through: the region faces too many ways), 'piece' (+ color: a piece would not close).
 *   namedColor(hex) → a basic color word key; colorFiles(result, {format, names, stem}) → [{name, data}] for zipStored.
 */
import { weld, stlBinary, threeMF } from './print3d.js';
import { triMesh, rayNearest } from './print-geom.js';

export const COLOR_SPLIT_DEFAULTS = Object.freeze({ tolerance: 20, minPatch: 2, mode: 'typed', depth: 1.5, most: 2, least: 0.4, gap: 0 });
export const MAX_COLORS = 16;
const EPS_SHARP = 0.002, LIFT = 0.05;   // mm: how far a piece's tool runs past a sharp rim and above the surface; the body trims it

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const unlin = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const hexOf = (c) => '#' + [0, 1, 2].map((k) => Math.round(unlin(Math.min(1, Math.max(0, c[k]))) * 255).toString(16).padStart(2, '0')).join('');
const rgbOf = (c) => (Array.isArray(c) ? [c[0], c[1], c[2]] : /^#[0-9a-f]{6}/i.test(c || '') ? [1, 3, 5].map((o) => lin(parseInt(c.slice(o, o + 2), 16) / 255)) : [1, 1, 1]);
function labOf(c) {
  const X = (0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.95047, Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], Z = (0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.08883;
  const f = (v) => (v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const err = (code, more = {}) => Object.assign(new Error(code), { code }, more);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };
const pt = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
/** {n: unit normal, a: area} of triangle t. */
function face(P, I, t) {
  const p = pt(P, I[t * 3]), c = cross(sub(pt(P, I[t * 3 + 1]), p), sub(pt(P, I[t * 3 + 2]), p)), l = Math.hypot(c[0], c[1], c[2]);
  return { n: l ? [c[0] / l, c[1] / l, c[2] / l] : [0, 0, 0], a: l / 2 };
}

// ---------------------------------------------------------------- the colors

/** The colors that are there: those filling a whole triangle, and any corner color that is no blend of two of those. */
function paletteOf(colors, areas, tolerance) {
  const tally = new Map();   // hex → {rgb, lab, area}
  const note = (rgb, a) => { const k = hexOf(rgb); let e = tally.get(k); if (!e) { e = { hex: k, rgb, lab: labOf(rgb), area: 0 }; tally.set(k, e); } e.area += a; return e; };
  const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-3;
  colors.forEach((c, t) => { if (same(c[0], c[1]) && same(c[0], c[2])) note(c[0], areas[t]); });
  const kept = [];
  const addKept = (list) => {
    for (const e of list.sort((a, b) => b.area - a.area || (a.hex < b.hex ? -1 : 1))) {
      const near = kept.find((k) => dE(k.lab, e.lab) <= tolerance);
      if (!near) kept.push({ hex: e.hex, rgb: e.rgb, lab: e.lab });
    }
  };
  addKept([...tally.values()]);
  // corners far from every kept color and from every blend of two of them are colors of their own (a single painted point)
  const loose = new Map();
  colors.forEach((c, t) => {
    for (const rgb of c) {
      if (kept.some((k) => dE(k.lab, labOf(rgb)) <= tolerance) || (kept.length > 1 && blendOf(kept, rgb).off < 0.08)) continue;
      const k = hexOf(rgb), e = loose.get(k);
      if (e) e.area += areas[t] / 3; else loose.set(k, { hex: k, rgb, lab: labOf(rgb), area: areas[t] / 3 });
    }
  });
  addKept([...loose.values()]);
  return kept;
}

/** The pair of colors whose straight blend comes nearest to `rgb` → {a, b, t, off}. */
function blendOf(list, rgb) {
  let best = { a: 0, b: 0, t: 0, off: Infinity };
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const d = sub(list[j].rgb, list[i].rgb), l2 = dot(d, d);
    const t = l2 ? Math.max(0, Math.min(1, dot(sub(rgb, list[i].rgb), d) / l2)) : 0;
    const off = Math.hypot(...sub(rgb, [0, 1, 2].map((k) => list[i].rgb[k] + d[k] * t)));
    if (off < best.off) best = { a: i, b: j, t, off };
  }
  return best;
}
function classOf(list, rgb, tolerance) {
  const lab = labOf(rgb);
  let near = 0, nd = Infinity;
  list.forEach((k, i) => { const d = dE(k.lab, lab); if (d < nd) { nd = d; near = i; } });
  if (nd <= tolerance || list.length < 2) return near;
  const m = blendOf(list, rgb);
  return m.off < 0.08 ? (m.t < 0.5 ? m.a : m.b) : near;
}

export function colorRegions(mesh, colors, { tolerance = COLOR_SPLIT_DEFAULTS.tolerance, minPatch = COLOR_SPLIT_DEFAULTS.minPatch, join = null, base = null } = {}) {
  const P = Array.from(mesh.positions), I = mesh.indices, nt = I.length / 3;
  const rgb = Array.from({ length: nt }, (_, t) => [0, 1, 2].map((k) => rgbOf(colors[t]?.[k])));
  const areas = new Float64Array(nt);
  for (let t = 0; t < nt; t++) areas[t] = face(P, I, t).a;
  let list = paletteOf(rgb, areas, tolerance);
  const corner = rgb.map((c) => c.map((x) => classOf(list, x, tolerance)));
  // one color counted as another, asked by the person
  if (join) {
    const to = list.map((e, i) => {
      let k = i;
      for (let hop = 0; hop < list.length; hop++) { const next = list.findIndex((o) => o.hex === join[list[k].hex]); if (next < 0 || next === k || next === i) break; k = next; }
      return k;
    });
    for (const c of corner) for (let k = 0; k < 3; k++) c[k] = to[c[k]];
  }

  // where each mixed edge is cut: both triangles of an edge use every point either of them asks for
  const nv = P.length / 3, key = (a, b) => (a < b ? a * nv + b : b * nv + a), cuts = new Map();
  const cutAt = (t, k) => {
    const j = (k + 1) % 3, a = I[t * 3 + k], b = I[t * 3 + j], la = corner[t][k], lb = corner[t][j];
    if (la === lb) return null;
    const d = sub(list[lb].rgb, list[la].rgb), l2 = dot(d, d);
    const sa = l2 ? dot(sub(rgb[t][k], list[la].rgb), d) / l2 : 0, sb = l2 ? dot(sub(rgb[t][j], list[la].rgb), d) / l2 : 1;
    let s = Math.abs(sb - sa) > 1e-6 ? (0.5 - sa) / (sb - sa) : 0.5;
    s = Math.max(0.02, Math.min(0.98, s));
    const from = a < b ? s : 1 - s;   // measured from the lower vertex
    const k2 = key(a, b);
    let at = cuts.get(k2);
    if (!at) cuts.set(k2, at = []);
    let hit = at.find((x) => Math.abs(x.s - from) < 1e-3);
    if (!hit) {
      const lo = Math.min(a, b), hi = Math.max(a, b), v = P.length / 3;
      for (let c = 0; c < 3; c++) P.push(P[lo * 3 + c] + (P[hi * 3 + c] - P[lo * 3 + c]) * from);
      at.push(hit = { s: from, v });
    }
    return hit.v;
  };
  const mine = [];
  for (let t = 0; t < nt; t++) mine.push([cutAt(t, 0), cutAt(t, 1), cutAt(t, 2)]);

  const out = [], label = [];
  const emit = (a, b, c, l) => { out.push(a, b, c); label.push(l); };
  /** A convex polygon (vertex numbers, in order) as triangles of color l. */
  const poly = (ring, l) => {
    if (ring.length === 3) return emit(ring[0], ring[1], ring[2], l);
    const v = P.length / 3, c = [0, 0, 0];
    for (const i of ring) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / ring.length;
    P.push(...c);
    for (let i = 0; i < ring.length; i++) emit(ring[i], ring[(i + 1) % ring.length], v, l);
  };
  /** The points on the edge from corner k to the next, in walking order. */
  const onEdge = (t, k) => {
    const a = I[t * 3 + k], b = I[t * 3 + (k + 1) % 3], at = cuts.get(key(a, b));
    return at ? at.slice().sort((x, y) => (a < b ? x.s - y.s : y.s - x.s)).map((x) => x.v) : [];
  };
  for (let t = 0; t < nt; t++) {
    const L = corner[t], v = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], e = [onEdge(t, 0), onEdge(t, 1), onEdge(t, 2)];
    if (L[0] === L[1] && L[1] === L[2]) { poly([v[0], ...e[0], v[1], ...e[1], v[2], ...e[2]], L[0]); continue; }
    // the whole rim, each point with whether it is one of this triangle's own color changes
    const ring = [];
    for (let k = 0; k < 3; k++) { ring.push({ v: v[k], corner: k }); for (const p of e[k]) ring.push({ v: p, own: mine[t][k] === p ? k : null }); }
    const at = (k) => ring.findIndex((r) => r.own === k);
    const arc = (i, j) => { const o = []; for (let k = i; ; k = (k + 1) % ring.length) { o.push(ring[k].v); if (k === j) return o; } };
    const mixed = [0, 1, 2].filter((k) => L[k] !== L[(k + 1) % 3]);
    if (mixed.length === 2) {   // two colors: one straight cut
      const i = at(mixed[0]), j = at(mixed[1]);
      for (const [p, q] of [[i, j], [j, i]]) {
        const side = arc(p, q), inside = ring.find((r) => r.corner !== undefined && side.includes(r.v));
        poly(side, L[inside.corner]);
      }
    } else {   // three colors: three parts meeting in the middle
      const m = P.length / 3;
      for (let k = 0; k < 3; k++) P.push((P[v[0] * 3 + k] + P[v[1] * 3 + k] + P[v[2] * 3 + k]) / 3);
      for (let k = 0; k < 3; k++) {
        const side = arc(at((k + 2) % 3), at(k));
        for (let i = 0; i + 1 < side.length; i++) emit(side[i], side[i + 1], m, L[k]);
      }
    }
  }

  const positions = Float64Array.from(P), indices = Uint32Array.from(out), lab = Int32Array.from(label);
  dropPatches(positions, indices, lab, minPatch);
  // only the colors still in use, biggest first
  const area = new Array(list.length).fill(0);
  for (let t = 0; t < lab.length; t++) area[lab[t]] += face(positions, indices, t).a;
  const order = list.map((_, i) => i).filter((i) => area[i] > 1e-9).sort((a, b) => area[b] - area[a] || (list[a].hex < list[b].hex ? -1 : 1));
  if (order.length > MAX_COLORS) throw err('many', { count: order.length });
  const to = new Map(order.map((i, n) => [i, n]));
  for (let t = 0; t < lab.length; t++) lab[t] = to.get(lab[t]) ?? 0;
  const palette = order.map((i, n) => ({ hex: list[i].hex, area: area[i], patches: 0 }));
  // how many separate patches each color makes
  const near = Array.from({ length: lab.length }, () => []);
  for (const ts of edgeUses(indices).values()) if (ts.length === 2 && lab[ts[0]] === lab[ts[1]]) { near[ts[0]].push(ts[1]); near[ts[1]].push(ts[0]); }
  const seen = new Uint8Array(lab.length);
  for (let s = 0; s < lab.length; s++) {
    if (seen[s]) continue;
    seen[s] = 1; palette[lab[s]].patches++;
    for (const stack = [s]; stack.length;) for (const o of near[stack.pop()]) if (!seen[o]) { seen[o] = 1; stack.push(o); }
  }
  const bi = base ? palette.findIndex((c) => c.hex === base) : -1;
  return { positions, indices, label: lab, palette, base: bi < 0 ? 0 : bi };
}

const edgeUses = (I) => {
  const m = new Map();
  for (let t = 0; t < I.length / 3; t++) for (let k = 0; k < 3; k++) {
    const a = I[t * 3 + k], b = I[t * 3 + (k + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a;
    const l = m.get(key);
    if (l) l.push(t); else m.set(key, [t]);
  }
  return m;
};

/** A patch of one color under `least` mm² takes the color of the neighbor it shares the longest border with. */
function dropPatches(P, I, label, least) {
  if (!(least > 0)) return;
  const uses = edgeUses(I), nt = label.length;
  for (let round = 0; round < 4; round++) {
    const next = Array.from({ length: nt }, () => []);
    for (const [key, ts] of uses) if (ts.length === 2) { const [a, b] = key.split(',').map(Number), len = Math.hypot(...sub(pt(P, a), pt(P, b))); next[ts[0]].push([ts[1], len]); next[ts[1]].push([ts[0], len]); }
    const seen = new Uint8Array(nt), patches = [];
    for (let s = 0; s < nt; s++) {
      if (seen[s]) continue;
      const tris = [s], border = new Map();
      seen[s] = 1;
      let area = 0;
      for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        area += face(P, I, t).a;
        for (const [o, len] of next[t]) {
          if (label[o] !== label[s]) border.set(label[o], (border.get(label[o]) || 0) + len);
          else if (!seen[o]) { seen[o] = 1; tris.push(o); }
        }
      }
      if (area < least && border.size) patches.push({ tris, area, to: [...border].sort((x, y) => y[1] - x[1])[0][0] });
    }
    if (!patches.length) return;
    patches.sort((a, b) => a.area - b.area);
    const moved = new Set();
    for (const p of patches) {
      if (moved.has(p.to)) continue;   // wait a round when the neighbor itself just changed
      moved.add(label[p.tris[0]]);
      for (const t of p.tris) label[t] = p.to;
    }
  }
}

// ---------------------------------------------------------------- the solids

/** The vector u with n·u = -1 for each of the faces' normals as nearly as can be: one step of u goes one unit under every face. */
function inward(normals) {
  let sum = [0, 0, 0];
  for (const { n, w } of normals) for (let k = 0; k < 3; k++) sum[k] -= n[k] * w;
  const u0 = unit(sum);
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0], seen = [];
  for (const { n } of normals) {
    if (seen.some((m) => dot(m, n) > 0.9999)) continue;   // one flat side counts once
    seen.push(n);
    for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) A[r][c] += n[r] * n[c]; b[r] -= n[r]; }
  }
  const lambda = 1e-4;
  for (let r = 0; r < 3; r++) { A[r][r] += lambda; b[r] += lambda * u0[r]; }
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A);
  if (Math.abs(D) < 1e-12) return u0;
  const u = [0, 1, 2].map((c) => det(A.map((row, r) => row.map((v, k) => (k === c ? b[r] : v)))) / D);
  const l = Math.hypot(...u);
  return l > 3 ? u.map((v) => v * 3 / l) : u;
}

/**
 * What the tool of one color needs: its triangles with a vertex per fan (two patches meeting in a point stay apart), the rim
 * edges, each vertex's way in, and how far a rim vertex moves outward per millimeter of gap.
 */
function regionShape(R, color, normals) {
  const { indices: I, label } = R;
  const tris = [];
  for (let t = 0; t < label.length; t++) if (label[t] === color) tris.push(t);
  // join corners across edges the region has on both sides
  const parent = new Int32Array(tris.length * 3).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const half = new Map();
  tris.forEach((t, r) => { for (let k = 0; k < 3; k++) half.set(I[t * 3 + k] + '>' + I[t * 3 + (k + 1) % 3], [r * 3 + k, r * 3 + (k + 1) % 3]); });
  const rimKeys = [];
  for (const [key, [i, j]] of half) {
    const [a, b] = key.split('>'), other = half.get(b + '>' + a);
    if (other) { parent[find(i)] = find(other[1]); parent[find(j)] = find(other[0]); }
    else rimKeys.push({ key, i, j });
  }
  const id = new Map(), verts = [], vt = [];
  const tv = tris.map((t, r) => [0, 1, 2].map((k) => {
    const root = find(r * 3 + k);
    let v = id.get(root);
    if (v === undefined) { id.set(root, v = verts.length); verts.push(I[t * 3 + k]); vt.push([]); }
    vt[v].push(t);
    return v;
  }));
  const rim = rimKeys.map(({ i, j }) => ({ a: tv[Math.floor(i / 3)][i % 3], b: tv[Math.floor(j / 3)][j % 3], t: tris[Math.floor(i / 3)] }));
  return { tris, tv, verts, vt, rim, down: vt.map((ts) => inward(ts.map((t) => ({ n: normals[t].n, w: normals[t].a })))) };
}

/** Per rim vertex, the move outward along the surface: {v: per 1 mm of gap, sharp: per 1 mm at a sharp edge of the body}. */
function rimMoves(R, shape, normals, uses) {
  const P = R.positions, out = shape.verts.map(() => ({ v: [], sharp: false }));
  for (const e of shape.rim) {
    const a = shape.verts[e.a], b = shape.verts[e.b], n = normals[e.t].n;
    const o = unit(cross(sub(pt(P, b), pt(P, a)), n));
    const other = (uses.get(a < b ? a + ',' + b : b + ',' + a) || []).find((t) => t !== e.t);
    const sharp = other !== undefined && dot(normals[other].n, n) < 0.85;
    for (const i of [e.a, e.b]) { out[i].v.push(o); out[i].sharp ||= sharp; }
  }
  return out.map((m) => {
    if (!m.v.length) return null;
    const [o1, o2 = o1] = m.v, k = 1 + dot(o1, o2);
    let v = k > 0.2 ? [0, 1, 2].map((c) => (o1[c] + o2[c]) / k) : unit([0, 1, 2].map((c) => o1[c] + o2[c]));
    const l = Math.hypot(...v);
    if (l > 3) v = v.map((x) => x * 3 / l);
    return { v, sharp: m.sharp };
  });
}

/** The closed tool of a region: its surface lifted by LIFT, the same moved in by `depth` (or far along `along`), walls on the rim. */
function toolTris(R, shape, moves, { depth, grow, along = null }) {
  const P = R.positions, n = shape.verts.length, pos = new Float64Array(n * 6);
  for (let i = 0; i < n; i++) {
    const p = pt(P, shape.verts[i]), m = moves[i];
    const g = m ? (m.sharp ? grow + EPS_SHARP : grow) : 0;
    const dn = along || shape.down[i];
    for (let k = 0; k < 3; k++) {
      const q = p[k] + (m ? m.v[k] * g : 0);
      pos[i * 3 + k] = q - dn[k] * (LIFT + (grow > 0 ? grow : 0));
      pos[(i + n) * 3 + k] = q + dn[k] * depth;
    }
  }
  const idx = [];
  for (const [a, b, c] of shape.tv) idx.push(a, b, c, c + n, b + n, a + n);
  for (const { a, b } of shape.rim) idx.push(b, a, a + n, b, a + n, b + n);
  return { positions: pos, indices: Uint32Array.from(idx) };
}

function solid(M, mesh, o) {
  const v = new Float32Array(mesh.positions.length);
  for (let i = 0; i < v.length; i++) v[i] = mesh.positions[i] - o[i % 3];
  const man = new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: v, triVerts: new Uint32Array(mesh.indices) }));
  if (man.status() !== 'NoError' || man.isEmpty()) { man.delete(); return null; }
  return man;
}
function meshOf(man, o) {
  const g = man.getMesh(), np = g.numProp, nv = g.vertProperties.length / np;
  const positions = new Float64Array(nv * 3);
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) positions[i * 3 + k] = g.vertProperties[i * np + k] + o[k];
  // corners manifold keeps apart are welded again through its merge list
  const to = Uint32Array.from({ length: nv }, (_, i) => i);
  for (let i = 0; i < (g.mergeFromVert?.length || 0); i++) to[g.mergeFromVert[i]] = g.mergeToVert[i];
  return { positions, indices: Uint32Array.from(g.triVerts, (i) => to[i]) };
}
/** Closed: every edge has as many triangles going one way as the other, and something is there. */
export function isClosed(mesh) {
  const m = new Map(), I = mesh.indices;
  for (let t = 0; t < I.length / 3; t++) for (let k = 0; k < 3; k++) {
    const a = I[t * 3 + k], b = I[t * 3 + (k + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a;
    m.set(key, (m.get(key) || 0) + (a < b ? 1 : -1));
  }
  return I.length > 0 && [...m.values()].every((v) => v === 0);
}

/** How thick the body is under a region: the nearest wall on a ray inward from its triangles (at most 4000 of them). */
function thickness(T, R, shape, normals) {
  let thin = Infinity;
  const step = Math.max(1, Math.floor(shape.tris.length / 4000));
  for (let i = 0; i < shape.tris.length; i += step) {
    const t = shape.tris[i], n = normals[t].n, P = R.positions, I = R.indices;
    if (normals[t].a < 1e-6) continue;
    const c = [0, 1, 2].map((k) => (P[I[t * 3] * 3 + k] + P[I[t * 3 + 1] * 3 + k] + P[I[t * 3 + 2] * 3 + k]) / 3);
    const d = rayNearest(T, c[0], c[1], c[2], -n[0], -n[1], -n[2], 1e-4, 1e9, t);
    if (d > 0 && d < thin) thin = d;
  }
  return thin;
}

export async function splitByColor(M, mesh, regions, opts = {}) {
  const o = { ...COLOR_SPLIT_DEFAULTS, ...opts };
  const R = regions, P = R.positions, I = R.indices, nt = I.length / 3;
  const colorsIn = R.palette.map((_, i) => i).filter((i) => i !== R.base);
  if (!colorsIn.length) throw err('one');
  const gap = Math.max(0, Math.min(1, Number(o.gap) || 0));
  const normals = Array.from({ length: nt }, (_, t) => face(P, I, t));
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
  const mid = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2), diag = Math.hypot(...sub(hi, lo));
  const kept = [], keep = (m) => { kept.push(m); return m; };
  try {
    const body = keep(solid(M, R, mid) || (() => { throw err('open'); })());
    const uses = edgeUses(I);
    const T = o.mode === 'auto' ? triMesh(R) : null;
    const items = [], notes = [];
    for (const ci of colorsIn) {
      const color = R.palette[ci].hex, shape = regionShape(R, ci, normals), moves = rimMoves(R, shape, normals, uses);
      let depth, along = null;
      if (o.mode === 'through') {
        const sum = [0, 0, 0];
        for (const t of shape.tris) for (let k = 0; k < 3; k++) sum[k] += normals[t].n[k] * normals[t].a;
        const n = unit(sum);
        if (!(Math.hypot(...sum) > 0) || shape.tris.some((t) => normals[t].a > 1e-6 && dot(normals[t].n, n) < 0.17)) throw err('wrap', { color });
        along = [-n[0], -n[1], -n[2]];
        depth = diag + 1;
      } else if (o.mode === 'auto') {
        const thin = thickness(T, R, shape, normals);
        if (thin < 2 * o.least - 1e-6) throw err('thin', { color, thickness: thin });
        depth = Math.max(o.least, Math.min(o.most, 0.4 * thin));
      } else depth = Math.max(0.01, Number(o.depth) || 0);
      const tool = (grow, d) => {
        const man = solid(M, toolTris(R, shape, moves, { depth: d, grow, along }), mid);
        if (!man) throw err('piece', { color });
        return keep(man);
      };
      let piece = keep(tool(0, depth).intersect(body));
      if (o.mode === 'through') piece = keep(firstWall(M, piece, R, shape, mid, keep));
      const pocket = gap > 0 ? tool(gap, o.mode === 'through' ? depth : depth + gap) : null;
      items.push({ color, piece, pocket, shape, depth, area: R.palette[ci].area });
    }
    // two colors wanting the same place: cut apart along the middle
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const A = items[i], B = items[j], both = keep(A.piece.intersect(B.piece));
      if (both.isEmpty() || both.volume() < 1e-6) continue;
      for (const part of both.decompose()) {
        keep(part);
        const box = part.boundingBox(), c = [0, 1, 2].map((k) => (box.min[k] + box.max[k]) / 2);
        const reach = Math.hypot(...[0, 1, 2].map((k) => box.max[k] - box.min[k])) / 2 + Math.max(A.depth, B.depth);
        const toward = (it) => {
          const s = [0, 0, 0];
          for (const w of [reach, Infinity]) {
            for (const t of it.shape.tris) {
              const near = w === Infinity || Math.hypot(...[0, 1, 2].map((k) => (P[I[t * 3] * 3 + k] + P[I[t * 3 + 1] * 3 + k] + P[I[t * 3 + 2] * 3 + k]) / 3 - mid[k] - c[k])) <= w;
              if (near) for (let k = 0; k < 3; k++) s[k] += normals[t].n[k] * normals[t].a;
            }
            if (Math.hypot(...s) > 0) break;
          }
          return unit(s);
        };
        let m = sub(toward(A), toward(B));
        if (Math.hypot(...m) < 1e-3) m = toward(A);
        m = unit(m);
        const [front, back] = part.splitByPlane(m, dot(m, c));
        keep(front); keep(back);
        A.piece = keep(A.piece.subtract(back));
        B.piece = keep(B.piece.subtract(front));
      }
      if (!notes.some((n) => n.code === 'met')) notes.push({ code: 'met', color: A.color });
    }
    let base = body;
    for (const it of items) {
      if (it.pocket) base = keep(base.subtract(it.pocket));
      base = keep(base.subtract(it.piece));
    }
    const out = (man, color) => {
      const m = meshOf(man, mid);
      if (!isClosed(m)) throw err('piece', { color });
      return m;
    };
    const pieces = items.filter((it) => !it.piece.isEmpty() && it.piece.volume() > 1e-6)
      .map((it) => ({ color: it.color, mesh: out(it.piece, it.color), volume: it.piece.volume(), area: it.area, depth: o.mode === 'through' ? null : it.depth }));
    if (base.isEmpty()) throw err('piece', { color: R.palette[R.base].hex });
    return { pieces, base: { color: R.palette[R.base].hex, mesh: out(base, R.palette[R.base].hex), volume: base.volume() }, notes, body: body.volume() };
  } finally {
    for (const m of kept) { try { m.delete(); } catch { /* handed back twice by manifold */ } }
  }
}

/** Through, "until it leaves": of the parts the prism cut out, only those that reach the painted surface. */
function firstWall(M, piece, R, shape, mid, keep) {
  const parts = piece.decompose().map(keep);
  if (parts.length < 2) return piece;
  const P = R.positions;
  const at = shape.verts.map((v) => [0, 1, 2].map((k) => P[v * 3 + k] - mid[k]));
  const touches = parts.filter((p) => {
    const b = p.boundingBox(), g = p.getMesh(), np = g.numProp, have = new Set();
    for (let i = 0; i < g.vertProperties.length; i += np) have.add([0, 1, 2].map((k) => Math.round(g.vertProperties[i + k] * 100)).join());
    return at.some((q) => q.every((x, k) => x >= b.min[k] - 0.01 && x <= b.max[k] + 0.01) && have.has(q.map((x) => Math.round(x * 100)).join()));
  });
  return touches.length ? M.Manifold.union(touches) : piece;
}

// ---------------------------------------------------------------- names and files

const NAMED = { black: '#000000', gray: '#808080', white: '#ffffff', red: '#d02020', orange: '#f08020', yellow: '#f0d020', green: '#20a040', cyan: '#20c0c0', blue: '#2050d0', purple: '#8030b0', pink: '#f080b0', brown: '#805030' };
export function namedColor(hex) {
  const lab = labOf(rgbOf(hex));
  return Object.keys(NAMED).reduce((best, k) => (dE(labOf(rgbOf(NAMED[k])), lab) < dE(labOf(rgbOf(NAMED[best])), lab) ? k : best), 'black');
}

/** Settings from a file or a kept record (untrusted), with the defaults where one is missing or out of range. */
export function cleanSettings(o) {
  const d = COLOR_SPLIT_DEFAULTS, n = (v, lo, hi, def) => (Number.isFinite(v) && v >= lo && v <= hi ? v : def);
  const join = {};
  for (const [a, b] of Object.entries(o?.join && typeof o.join === 'object' ? o.join : {}).slice(0, 64)) if (/^#[0-9a-f]{6}$/i.test(a) && /^#[0-9a-f]{6}$/i.test(b)) join[a] = b;
  return {
    tolerance: n(o?.tolerance, 0, 100, d.tolerance), minPatch: n(o?.minPatch, 0, 1e6, d.minPatch), join,
    base: /^#[0-9a-f]{6}$/i.test(o?.base || '') ? o.base : null, mode: ['typed', 'auto', 'through'].includes(o?.mode) ? o.mode : d.mode,
    depth: n(o?.depth, 0.01, 10000, d.depth), most: n(o?.most, 0.01, 10000, d.most), least: n(o?.least, 0.01, 10000, d.least), gap: n(o?.gap, 0, 1, d.gap),
  };
}

/** Every solid of a result with its name, base first: [{color, name, mesh, base}]. `names` = one per solid in that order. */
export function solidsOf(result, names = []) {
  return [{ ...result.base, base: true }, ...result.pieces].map((p, i) => ({ color: p.color, mesh: p.mesh, base: !!p.base, name: names[i] || p.color }));
}
const safe = (s) => String(s || 'model').replace(/[^\p{L}\p{N}._ #-]+/gu, '_').trim() || 'model';
/** One file per color (STL or 3MF), for zipStored. */
export function colorFiles(solids, { format = 'stl', stem = 'model' } = {}) {
  const used = new Set();
  return solids.map((s) => {
    let base = safe(stem) + '-' + safe(s.name), name = base;
    for (let n = 2; used.has(name); n++) name = base + '-' + n;
    used.add(name);
    return format === '3mf'
      ? { name: name + '.3mf', data: colorThreeMF([s], { name: s.name }) }
      : { name: name + '.stl', data: stlBinary(s.mesh, name) };
  });
}
/** One 3MF, every solid an object with its color and filament number, in place. `filaments` {hex: 1…32} as print3d.js takes them. */
export function colorThreeMF(solids, { name = 'model', filaments = null } = {}) {
  const want = (c) => { const n = Number(filaments?.[c]); return Number.isInteger(n) && n >= 1 && n <= 32 ? n : 0; };
  const colors = [...new Set(solids.map((s) => s.color))];
  const slots = [];
  for (const c of colors) if (want(c) && !slots[want(c) - 1]) slots[want(c) - 1] = c;
  let free = 0;
  for (const c of colors) if (!slots.includes(c)) { while (slots[free]) free++; slots[free] = c; }
  const list = Array.from(slots, (c) => ({ color: c || '#c8c8c8', name: c || 'unused' }));
  return threeMF(solids[0].mesh, { name, objects: solids.map((s) => ({ name: s.name, mesh: s.mesh })), slots: { list, objects: solids.map((s) => slots.indexOf(s.color)) } });
}
export { weld };
