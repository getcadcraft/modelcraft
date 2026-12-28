/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nastran-io.js — NASTRAN bulk data meshes (.nas, .bdf) in ModelCraft, over ../nastran (lib/nastran). DOM-free.
 *
 *   importBdf(model, bytes, name) → { def, report: { faces, nodes, elements, counts, skipped, coordSystems } }
 *       millimeters, Z up (the format states neither). Up to 50 solid elements: one closed object each; more: the outer
 *       faces per property id. Shell elements: their own faces per property id.
 *   exportBdf(model) → { text, report: { nodes, elements } }   every face as shell elements (triangles and quads), millimeters
 */
import { Mesh } from '../mesh.js';
import { markSharp } from './obj.js';
import { worldFaces } from './ply.js';
import { earcut } from '../earcut.js';
import { readBdf, writeBdf, surfaceGroups } from '../nastran/index.js';
import { t } from '../i18n.js';

const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

export function importBdf(model, bytes, name) {
  const m = bytes?.nodes ? bytes : readBdf(bytes);   // 0.16: or what readBdf has already made (the reading worker)
  const top = model.newDef('group', String(name || 'NASTRAN').slice(0, 120));   // i18n-ignore: a fallback for a file with no name
  let faces = 0;
  for (const g of surfaceGroups(m)) {
    const local = new Map(), pts = [], fc = [], fi = [];
    for (const face of g.faces) {
      fc.push(face.length);
      for (const n of face) {
        let v = local.get(n);
        if (v === undefined) { v = local.size; local.set(n, v); pts.push(m.nodes.xyz[3 * n] * 0.001, m.nodes.xyz[3 * n + 1] * 0.001, m.nodes.xyz[3 * n + 2] * 0.001); }
        fi.push(v);
      }
    }
    if (!fc.length) continue;
    const mesh = new Mesh();
    mesh._bulk(Float64Array.from(pts), local.size, Int32Array.from(fc), Int32Array.from(fi));
    markSharp(mesh, null, null);
    // the element's own card and number (data names, as the file writes them)
    const label = g.eid !== null ? g.type + ' ' + g.eid : (g.solid ? 'PSOLID ' : 'PSHELL ') + g.pid;
    model.place(top, model.newMeshDef(mesh, label).id, IDENT.slice());
    faces += mesh.faceCount;
  }
  const skipped = { ...m.skipped };
  if (m.bad) skipped[t('nas.skip.bad')] = m.bad;
  return { def: top, report: { faces, nodes: m.counts.nodes, elements: m.elements.length, counts: m.counts, skipped, coordSystems: m.coordSystems } };
}

/** The corners of a face with more than four as triangles (ear clipping on the face's flattest side). */
function triangles(cs) {
  const n = [0, 0, 0];
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i].pos, b = cs[(i + 1) % cs.length].pos;
    for (let k = 0; k < 3; k++) n[k] += (a[(k + 1) % 3] - b[(k + 1) % 3]) * (a[(k + 2) % 3] + b[(k + 2) % 3]);
  }
  const drop = Math.abs(n[0]) > Math.abs(n[1]) && Math.abs(n[0]) > Math.abs(n[2]) ? 0 : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2;
  const u = (drop + 1) % 3, v = (drop + 2) % 3;
  const tri = earcut(cs.flatMap((c) => [c.pos[u], c.pos[v]]));
  const out = [];
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]].map((k) => cs[k]);
    const area = (b.pos[u] - a.pos[u]) * (c.pos[v] - a.pos[v]) - (b.pos[v] - a.pos[v]) * (c.pos[u] - a.pos[u]);
    out.push(area * n[drop] >= 0 ? [a, b, c] : [a, c, b]);   // keep the face's own side
  }
  return out;
}

export function exportBdf(model) {
  const at = new Map(), xyz = [], elements = [];
  const node = (p) => {
    const mm = p.map((x) => x * 1000);
    const key = mm.map((x) => Math.round(x * 1e6)).join(',');   // points within a nanometer are one grid
    let i = at.get(key);
    if (i === undefined) { i = at.size; at.set(key, i); xyz.push(...mm); }
    return i;
  };
  worldFaces(model, (cs) => {
    for (const f of cs.length > 4 ? triangles(cs) : [cs]) {
      const g = f.map((c) => node(c.pos)).filter((v, i, a) => v !== a[(i + a.length - 1) % a.length]);
      if (g.length >= 3 && new Set(g).size === g.length) elements.push({ type: g.length === 4 ? 'CQUAD4' : 'CTRIA3', pid: 1, g });
    }
  });
  if (!elements.length) return null;
  const text = writeBdf({ xyz, elements, props: [{ card: 'PSHELL', pid: 1, mid: 1, t: 1 }],
    comments: ['ModelCraft mesh export, millimeters, Z up', 'Add MAT1 1 and the shell thickness before solving'] });   // i18n-ignore: written into the file
  return { text, report: { nodes: at.size, elements: elements.length } };
}
