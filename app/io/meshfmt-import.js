/* SPDX-License-Identifier: Apache-2.0 */
/**
 * meshfmt-import.js — puts a scene from the shared mesh / scene readers (./meshfmt/, master lib/meshfmt, CVT.3 lane B) into the
 * model: one group, one mesh definition per object, each face painted its nearest colour (as the PLY import does). A scene that
 * holds points (Gaussian splats, point sets) shows them as small tetrahedra, at most `maxPoints`, coloured, in one mesh.
 *   readScene(name, bytes) → scene            (loads the readers on first use)
 *   importScene(model, scene, name) → { def, report }       inside model.change(); `def` is a group, not placed
 */
import { importPly, srgbToLin } from './ply.js';
import { Mesh } from '../mesh.js';
import { paintFromLinear } from './ply.js';

export async function readScene(name, bytes, opts) {
  const M = await import('./meshfmt/index.js');
  const o = { limit: 15000, ...(opts || {}) };   // a cloud is shown as at most 15,000 small marks (each is 4 faces)
  if (M.extOf(name) === 'scad') o.manifold = await (await import('../solids.js')).manifold();   // OpenSCAD runs on the app's manifold-3d
  return M.readMeshFormat(name, bytes, o);
}
export const sceneExts = async () => (await import('./meshfmt/index.js')).MESH_EXTS;

const toPly = (m, S, scale) => {
  const nv = m.P.length / 3, P = new Float64Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    const x = m.P[i * 3] * scale, y = m.P[i * 3 + 1] * scale, z = m.P[i * 3 + 2] * scale;
    if (S.up === 'y') { P[i * 3] = x; P[i * 3 + 1] = -z; P[i * 3 + 2] = y; } else if (S.up === 'ydown') { P[i * 3] = x; P[i * 3 + 1] = z; P[i * 3 + 2] = -y; } else { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
  }
  const nf = m.counts.length, start = new Int32Array(nf + 1);
  for (let f = 0; f < nf; f++) start[f + 1] = start[f] + m.counts[f];
  const lin = (src, n) => { const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = srgbToLin(src[i * 4]); o[i * 4 + 1] = srgbToLin(src[i * 4 + 1]); o[i * 4 + 2] = srgbToLin(src[i * 4 + 2]); o[i * 4 + 3] = src[i * 4 + 3]; } return o; };
  return { vertices: nv, faces: nf, positions: P, normals: null, uvs: null, colors: m.colors ? lin(m.colors, nv) : null,
    faceIndex: m.idx, faceStart: start, faceColors: m.faceColors ? lin(m.faceColors, nf) : null, comments: [], notes: {} };
};

export function importScene(model, S, name) {
  const scale = S.unit && S.unit > 0 ? S.unit : 1;
  const top = model.newDef('group', String(name || 'Import').slice(0, 120));
  const report = { faces: 0, vertices: 0, meshes: 0, colours: 0, points: 0, shownPoints: 0, skipped: { ...S.notes } };
  const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const m of S.meshes) {
    const r = importPly(model, toPly(m, S, scale), String(m.name || 'Object').slice(0, 120));
    model.place(top, r.def.id, ident);
    report.faces += r.report.faces; report.vertices += r.report.vertices; report.colours = Math.max(report.colours, r.report.colours); report.meshes++;
    for (const [k, v] of Object.entries(r.report.skipped || {})) report.skipped[k] = (report.skipped[k] || 0) + v;
  }
  if (S.points && S.points.count) {
    const pts = S.points, n = pts.P.length / 3; report.points = pts.of || n; report.shownPoints = n;
    // a tetrahedron per point, sized from the cloud's own spacing
    let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = pts.P[i * 3 + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    const ext = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1;
    const r = ext * 0.35 / Math.cbrt(n);
    const P = new Float64Array(n * 12), fc = new Int32Array(n * 4).fill(3), fi = new Int32Array(n * 12);
    const O = [[0, 0, r * 1.2], [r, 0, -r * 0.6], [-r * 0.5, r * 0.87, -r * 0.6], [-r * 0.5, -r * 0.87, -r * 0.6]];
    for (let i = 0; i < n; i++) {
      let x = pts.P[i * 3] * scale, y = pts.P[i * 3 + 1] * scale, z = pts.P[i * 3 + 2] * scale;
      if (S.up === 'y') { const t = y; y = -z; z = t; } else if (S.up === 'ydown') { const t = y; y = z; z = -t; }
      for (let k = 0; k < 4; k++) { P[i * 12 + k * 3] = x + O[k][0] * scale; P[i * 12 + k * 3 + 1] = y + O[k][1] * scale; P[i * 12 + k * 3 + 2] = z + O[k][2] * scale; }
      const b = i * 4; const F = [[0, 2, 1], [0, 3, 2], [0, 1, 3], [1, 2, 3]];
      for (let f = 0; f < 4; f++) { fi[i * 12 + f * 3] = b + F[f][0]; fi[i * 12 + f * 3 + 1] = b + F[f][1]; fi[i * 12 + f * 3 + 2] = b + F[f][2]; }
    }
    const mesh = new Mesh(); const { faceOf } = mesh._bulk(P, n * 4, fc, fi);
    if (pts.C) {
      const seen = new Set();
      for (let i = 0; i < n; i++) {
        const p = paintFromLinear(srgbToLin(pts.C[i * 3] / 255), srgbToLin(pts.C[i * 3 + 1] / 255), srgbToLin(pts.C[i * 3 + 2] / 255)); seen.add(p);
        const pi = mesh.paintIndex(p); for (let f = 0; f < 4; f++) { const mf = faceOf[i * 4 + f]; if (mf >= 0) mesh.fMat[mf] = pi; }
      }
      report.colours = Math.max(report.colours, seen.size);
    }
    const d = model.newMeshDef(mesh, String(S.format || 'points').slice(0, 40) + ' points');
    model.place(top, d.id, ident);
    report.faces += mesh.faceCount;
  }
  return { def: top, report };
}
