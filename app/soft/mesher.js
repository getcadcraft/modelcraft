/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/mesher.js — the skin of a soft object: marching cubes over its distance field, sampled only near the surface
 * (blocks the field says are empty are skipped, so cost follows the skin's area, not the box's volume). No DOM.
 *
 *   meshSoft(soft, {fineness}) → {positions (Float64Array, 3 per point), triangles (Uint32Array, 3 per face, outward),
 *                                  normals (Float32Array, 3 per point, from the field), cell, samples}
 * The result is closed and two-manifold: every cube face is split by one rule that looks only at that face's four
 * corners, so neighbours always agree, and the grid's outer samples are held outside.
 *
 * The case table is worked out here, not typed in: on each face of the cube the crossed edges are joined in pairs (on a
 * face with two opposite corners inside, each inside corner is cut off on its own), the pairs chain into loops, and each
 * loop is fanned from a corner whose diagonals do not run along a cube face (else from a middle point).
 */
import { fieldOf, boundsOf, FINENESS } from './field.js';

// corners: bit 0 = x, bit 1 = y, bit 2 = z. Edges: [corner a, corner b, axis], a has the axis bit clear.
const EDGES = [];
for (let axis = 0; axis < 3; axis++) for (let c = 0; c < 8; c++) if (!(c & (1 << axis))) EDGES.push([c, c | (1 << axis), axis]);
const edgeAt = (a, b) => EDGES.findIndex((e) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a));
// the six faces, corners in order counter-clockwise seen from outside
const FACES = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]];
const FACE_EDGES = FACES.map((f) => f.map((c, i) => edgeAt(c, f[(i + 1) % 4])));
const sameFace = (a, b) => FACE_EDGES.some((f) => f.includes(a) && f.includes(b));

/** For each of the 256 corner sets (bit = inside): [loops], a loop = {edges, apex (index to fan from, or -1 = middle)}. */
export const CASES = Array.from({ length: 256 }, (_, set) => {
  const inside = (c) => (set >> c) & 1;
  const next = new Map();   // crossed edge → the next one along the loop
  for (let f = 0; f < 6; f++) {
    const c = FACES[f], e = FACE_EDGES[f];
    // walking round the face: where it leaves the inside (in → out) a segment starts, running back to where it entered
    for (let i = 0; i < 4; i++) {
      if (!(inside(c[i]) && !inside(c[(i + 1) % 4]))) continue;
      let j = i;   // walk back over inside corners to the edge that entered
      while (inside(c[(j + 3) % 4])) j = (j + 3) % 4;
      next.set(e[i], e[(j + 3) % 4]);
    }
  }
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value, edges = [];
    for (let at = start; next.has(at);) { edges.push(at); const n = next.get(at); next.delete(at); at = n; }
    let apex = -1;
    for (let a = 0; a < edges.length && apex < 0; a++) {
      let ok = true;
      for (let k = 2; k < edges.length - 1; k++) if (sameFace(edges[a], edges[(a + k) % edges.length])) { ok = false; break; }
      if (ok) apex = a;
    }
    loops.push({ edges, apex });
  }
  return loops;
});

export const FORMULA_FINENESS = 160;

export function meshSoft(soft, { fineness = soft.fineness } = {}) {
  const none = { positions: new Float64Array(0), triangles: new Uint32Array(0), normals: new Float32Array(0), cell: 0, samples: 0 };
  const box = boundsOf(soft);
  if (!box) return none;
  // a formula is not a distance: every cell of its box is looked at, so its fineness is held lower
  const formulas = soft.shapes.filter((s) => s.type === 'formula').map((s) => boundsOf({ blend: soft.blend, shapes: [{ ...s, op: 'add' }] }));
  const res = Math.max(4, Math.min(formulas.length ? FORMULA_FINENESS : FINENESS.max, Math.round(fineness) || FINENESS.standard));
  const size = [0, 1, 2].map((k) => box.max[k] - box.min[k]);
  const h = Math.max(...size) / res;
  if (!(h > 0)) return none;
  // two cells of margin; an odd shift keeps flat box sides off the sample planes
  const origin = [0, 1, 2].map((k) => box.min[k] - 2.013 * h);
  const n = [0, 1, 2].map((k) => Math.ceil(size[k] / h) + 5);   // cells
  const NX = n[0] + 1, NY = n[1] + 1;
  const f = fieldOf(soft);
  const values = new Map();
  let samples = 0;
  const value = (i, j, k) => {
    const key = i + NX * (j + NY * k);
    let v = values.get(key);
    if (v === undefined) {
      v = f(origin[0] + i * h, origin[1] + j * h, origin[2] + k * h);
      samples++;
      if (i === 0 || j === 0 || k === 0 || i === n[0] || j === n[1] || k === n[2]) v = Math.max(v, h * 1e-3);
      if (v === 0) v = h * 1e-9;
      values.set(key, v);
    }
    return v;
  };
  const pos = [], nor = [], tri = [];
  const onEdge = new Map();
  const eps = h * 0.01;
  const addPoint = (x, y, z) => {
    let gx = f(x + eps, y, z) - f(x - eps, y, z), gy = f(x, y + eps, z) - f(x, y - eps, z), gz = f(x, y, z + eps) - f(x, y, z - eps);
    const L = Math.hypot(gx, gy, gz) || 1;
    pos.push(x, y, z); nor.push(gx / L, gy / L, gz / L);
    return pos.length / 3 - 1;
  };
  const v8 = new Float64Array(8), ids = new Int32Array(12);
  const cube = (i, j, k) => {
    let set = 0;
    for (let c = 0; c < 8; c++) { v8[c] = value(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)); if (v8[c] < 0) set |= 1 << c; }
    if (set === 0 || set === 255) return;
    for (const loop of CASES[set]) {
      const m = loop.edges.length;
      for (const e of loop.edges) {
        const [a, b, axis] = EDGES[e];
        const x = i + (a & 1), y = j + ((a >> 1) & 1), z = k + ((a >> 2) & 1);
        const key = (x + NX * (y + NY * z)) * 3 + axis;
        let id = onEdge.get(key);
        if (id === undefined) {
          // kept a little off the corners so no two points meet (no slivers of zero length)
          const t = Math.max(0.001, Math.min(0.999, v8[a] / (v8[a] - v8[b])));
          const p = [origin[0] + x * h, origin[1] + y * h, origin[2] + z * h];
          p[axis] += t * h;
          id = addPoint(p[0], p[1], p[2]);
          onEdge.set(key, id);
        }
        ids[e] = id;
      }
      if (loop.apex >= 0) {
        for (let t = 1; t + 1 < m; t++) tri.push(ids[loop.edges[loop.apex]], ids[loop.edges[(loop.apex + t + 1) % m]], ids[loop.edges[(loop.apex + t) % m]]);
      } else {
        let x = 0, y = 0, z = 0;
        for (const e of loop.edges) { x += pos[ids[e] * 3]; y += pos[ids[e] * 3 + 1]; z += pos[ids[e] * 3 + 2]; }
        const mid = addPoint(x / m, y / m, z / m);
        for (let t = 0; t < m; t++) tri.push(mid, ids[loop.edges[(t + 1) % m]], ids[loop.edges[t]]);
      }
    }
  };
  // split the grid into halves until a block is small; skip a block the surface cannot reach
  const block = (i0, j0, k0, span) => {
    if (i0 >= n[0] || j0 >= n[1] || k0 >= n[2]) return;
    const c = span / 2;
    const lo = [origin[0] + i0 * h, origin[1] + j0 * h, origin[2] + k0 * h];
    if (!formulas.some((b) => [0, 1, 2].every((k) => lo[k] <= b.max[k] + h && lo[k] + span * h >= b.min[k] - h))) {
      const d = f(origin[0] + (i0 + c) * h, origin[1] + (j0 + c) * h, origin[2] + (k0 + c) * h);
      if (Math.abs(d) > c * h * Math.sqrt(3) * 1.001 + h * 0.01) return;
    }
    if (span <= 4) {
      for (let k = k0; k < Math.min(k0 + span, n[2]); k++) for (let j = j0; j < Math.min(j0 + span, n[1]); j++) for (let i = i0; i < Math.min(i0 + span, n[0]); i++) cube(i, j, k);
      return;
    }
    for (let o = 0; o < 8; o++) block(i0 + (o & 1) * c, j0 + ((o >> 1) & 1) * c, k0 + ((o >> 2) & 1) * c, c);
  };
  let span = 4;
  while (span < Math.max(...n)) span *= 2;
  block(0, 0, 0, span);
  return { positions: Float64Array.from(pos), triangles: Uint32Array.from(tri), normals: Float32Array.from(nor), cell: h, samples };
}
