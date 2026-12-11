/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-place.js: what puts a Shapes shelf recipe into the model (0.14 MW.445, lane 2). DOM-free.
 *
 *   shapeMesh(solid)                    a Mesh from a recipe's {pts, faces} (outward polygon faces, closed)
 *   placeMatrix(p, n, hintX)            column-major 4x4 that stands a shape on point p with its up (z) along n: the shape's
 *                                       x follows hintX as far as n allows
 *   iconFaces(solid)                    the faces to draw as a small picture, far to near, each {loop:[[x,y]], shade}: looked
 *                                       at from the front right and above, back faces left out, the box fitted to 0..1
 *   typedSizes(id, fields, parse)       {sizes, errors}: each typed text read by parse(text, param) (null = not a number),
 *                                       the result forced into its limits by clampSizes
 */
import { Mesh } from './mesh.js';
import { clampSizes, shapeSizes } from './shapes-shelf.js';

export function shapeMesh(solid) {
  const m = new Mesh();
  const p = new Float64Array(solid.pts.length * 3);
  solid.pts.forEach((q, i) => { p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; });
  m._bulk(p, solid.pts.length, new Int32Array(solid.faces.map((f) => f.length)), new Int32Array(solid.faces.flat()));
  return m;
}

const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function placeMatrix(p, n, hintX = [1, 0, 0]) {
  const N = unit(n), d = hintX[0] * N[0] + hintX[1] * N[1] + hintX[2] * N[2];
  let U = [hintX[0] - d * N[0], hintX[1] - d * N[1], hintX[2] - d * N[2]];
  if (Math.hypot(U[0], U[1], U[2]) < 1e-9) { const alt = Math.abs(N[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], da = alt[0] * N[0] + alt[1] * N[1] + alt[2] * N[2]; U = [alt[0] - da * N[0], alt[1] - da * N[1], alt[2] - da * N[2]]; }
  U = unit(U);
  const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
  return [U[0], U[1], U[2], 0, V[0], V[1], V[2], 0, N[0], N[1], N[2], 0, p[0], p[1], p[2], 1];
}

const VIEW = unit([1, -1.2, 0.9]), LIGHT = unit([0.4, -0.6, 1]);
export function iconFaces(solid) {
  // screen axes: right = along the ground at right angles to the view, up = the model's z leaning with the view
  const R = unit([VIEW[1], -VIEW[0], 0]), Up = [VIEW[1] * R[2] - VIEW[2] * R[1], VIEW[2] * R[0] - VIEW[0] * R[2], VIEW[0] * R[1] - VIEW[1] * R[0]];
  const sc = (q) => [q[0] * R[0] + q[1] * R[1] + q[2] * R[2], q[0] * Up[0] + q[1] * Up[1] + q[2] * Up[2]];
  const out = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const q of solid.pts) { const s = sc(q); x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); }
  const k = 1 / (Math.max(x1 - x0, y1 - y0) || 1), ox = (1 - (x1 - x0) * k) / 2, oy = (1 - (y1 - y0) * k) / 2;
  for (const f of solid.faces) {
    // Newell normal, so a concave face still has one
    let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < f.length; i++) {
      const a = solid.pts[f[i]], b = solid.pts[f[(i + 1) % f.length]];
      nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
      cx += a[0]; cy += a[1]; cz += a[2];
    }
    const N = unit([nx, ny, nz]);
    if (N[0] * VIEW[0] + N[1] * VIEW[1] + N[2] * VIEW[2] <= 0) continue;
    const depth = (cx * VIEW[0] + cy * VIEW[1] + cz * VIEW[2]) / f.length;
    const shade = 0.4 + 0.6 * Math.max(0, N[0] * LIGHT[0] + N[1] * LIGHT[1] + N[2] * LIGHT[2]);
    out.push({ depth, shade, loop: f.map((i) => { const s = sc(solid.pts[i]); return [ox + (s[0] - x0) * k, oy + (y1 - s[1]) * k]; }) });
  }
  return out.sort((a, b) => a.depth - b.depth).map(({ loop, shade }) => ({ loop, shade }));
}

export function typedSizes(id, fields, parse) {
  const list = shapeSizes(id) || [], raw = {}, errors = [];
  for (const p of list) {
    if (!(p.k in fields)) continue;
    const v = parse(String(fields[p.k]), p);
    if (v === null || !Number.isFinite(v)) errors.push(p.k); else raw[p.k] = v;
  }
  return { sizes: clampSizes(id, raw), errors };
}
