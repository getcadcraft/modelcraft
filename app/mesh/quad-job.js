/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/quad-job.js — Quad remesh in compute's pool (MW.1199; pool API: docs/apps/compute.md § pool), the file beside mod-job.js. The page
 * sends the mesh as typed arrays (Mesh.toArrays) and plain options; the result comes back the same way.
 *
 *   quadRemesh({ mesh (arrays), opts: { faces, sharp, edges, guides, seed } }, ctx) → { mesh (arrays), faces, quads, tris, edge, runs, notes, ms } | { error }
 */
import { Mesh } from '../mesh.js';
import { quadRemesh as run } from './quad-remesh.js';

export function quadRemesh(args, ctx) {
  const m = Mesh.fromArrays(args.mesh);
  if (ctx?.cancelled?.()) return { cancelled: true };
  const r = run(m, args.opts || {});
  if (r.error) return { error: r.error };
  return { mesh: r.mesh.toArrays(), faces: r.faces, quads: r.quads, tris: r.tris, edge: r.edge, runs: r.runs, notes: r.notes, ms: r.ms };
}
