/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh-writers.js — the model as VRML (.wrl) or AMF (.amf) (0.16 MW.1087). One object per top-level group or component (the faces
 * loose in the model make one more object), each in its main paint color: the color that covers most of its surface. A face painted
 * another color keeps its own place in the mesh but not its color in these files (the formats here carry one color per object).
 * The writers are lib/meshfmt/write-vrml.js and write-amf.js (copied to ./meshfmt/ by tools/meshfmt/sync.mjs).
 *
 *   meshObjects(model) → [{ name, color '#rrggbb' | null, positions Float64Array (meters, Z up), indices Uint32Array }]
 *   exportVrml(model, { name }) → { text, report: { objects, triangles } }       meters (the VRML unit), Y up
 *   exportAmf(model, { name }) → { text, report: { objects, triangles } }        millimeters
 * An object or a model without a surface gives { text: null, report } (the caller says so); a model past the readers' limits throws a worded error.
 */
import { unitFor, UNIT_AMF } from './mesh-unit.js';   // 0.16 MW.1714
import { worldFaces } from './ply.js';
import { toY, zy } from './mesh-up.js';   // 0.16 MW.1142
import { vrmlText } from './meshfmt/write-vrml.js';
import { amfText } from './meshfmt/write-amf.js';
import { scadText } from './meshfmt/write-scad.js';   // 0.16 MW.1195
import { invert, det3 } from '../vec.js';

const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

export function meshObjects(model, { yUp = false } = {}) {   // yUp: the points turned from the model's Z up to Y up
  const groups = new Map();   // top-level instance id ('' = loose in the model) → { verts: Map(key → index), pos: [], idx: [], area: Map(color → area) }
  worldFaces(model, (c0, path) => {
    const c = yUp ? c0.map((q) => ({ ...q, pos: zy(q.pos) })) : c0;
    const key = path.length ? path[0] : '';
    let g = groups.get(key);
    if (!g) { g = { verts: new Map(), pos: [], idx: [], area: new Map() }; groups.set(key, g); }
    const at = c.map((q) => {
      const k = q.pos[0] + ',' + q.pos[1] + ',' + q.pos[2];
      let i = g.verts.get(k);
      if (i === undefined) { i = g.pos.length / 3; g.verts.set(k, i); g.pos.push(q.pos[0], q.pos[1], q.pos[2]); }
      return i;
    });
    const a = c[0].pos, b = c[1].pos, d = c[2].pos;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    const col = c[0].col ? hex(c[0].col) : '';
    g.area.set(col, (g.area.get(col) || 0) + area);
    g.idx.push(at[0], at[1], at[2]);
  }, { triangles: true });
  const out = [];
  for (const [key, g] of groups) {
    if (!g.idx.length) continue;
    const inst = key ? model.root.insts.get(key) : null, def = inst ? model.defs.get(inst.def) : null;
    const name = key ? (inst?.name || def?.name || 'Object') : 'Model';
    const top = [...g.area].sort((x, y) => y[1] - x[1]).find(([c]) => c) || null;
    out.push({ key, name, color: top ? top[0] : null, positions: Float64Array.from(g.pos), indices: Uint32Array.from(g.idx) });
  }
  return out;
}

const facts = (objs) => ({ objects: objs.length, triangles: objs.reduce((s, o) => s + o.indices.length / 3, 0) });

export function exportVrml(model, { name = 'Model', up = 'auto', unit = 'auto' } = {}) {   // unit (0.16 MW.1714): auto = meters
  const u = unitFor('wrl', unit);   // up (0.16 MW.1142): 'z' leaves the numbers Z up with no Transform; auto and 'y' stand it on Y
  const objs = meshObjects(model);
  if (!objs.length) return { text: null, report: facts(objs) };
  return { text: up === 'z' ? vrmlText(objs, { from: 'm', unit: u, up: 'y', name: name + ' (Z up)' }) : vrmlText(objs, { from: 'm', unit: u, up: 'z', name }), report: facts(objs) };
}
export function exportAmf(model, { name = 'Model', up = 'auto', unit = 'auto' } = {}) {   // unit (0.16 MW.1714): auto = millimeters
  const u = unitFor('amf', unit);   // up (0.16 MW.1142): 'y' turns the numbers to Y up
  const yUp = toY('amf', up), objs = meshObjects(model, { yUp });
  if (!objs.length) return { text: null, report: facts(objs) };
  return { text: amfText(objs, { from: 'm', unit: UNIT_AMF[u], name: yUp ? name + ' (Y up)' : name }), report: facts(objs) };
}

/**
 * exportScad (0.16 MW.1195): the model as a script, millimeters, Z up always (the up setting changes the view, not this file). One module per
 * top-level group, and per component that is placed once; a component placed more than once is ONE module (its points in its own frame) called
 * once per placement inside multmatrix. Every object is written as its shape: the kept script of a component made from a .scad file is not
 * written back. Objects that close no volume are written and counted in report.open.
 */
export function exportScad(model, { name = 'Model' } = {}) {
  const objs = meshObjects(model);
  if (!objs.length) return { text: null, report: { ...facts(objs), open: 0, calls: 0 } };
  const byDef = new Map();   // component definition → [index of object, …] when several top-level placements use it
  objs.forEach((o, i) => { const inst = o.key ? model.root.insts.get(o.key) : null; const d = inst ? model.defs.get(inst.def) : null; if (d && d.kind === 'component') { if (!byDef.has(inst.def)) byDef.set(inst.def, []); byDef.get(inst.def).push(i); } });
  const out = [], instances = [], defAt = new Map();
  objs.forEach((o, i) => {
    const inst = o.key ? model.root.insts.get(o.key) : null, list = inst ? byDef.get(inst.def) : null;
    if (!list || list.length < 2) { out.push(o); return; }
    if (!defAt.has(inst.def)) {   // the first placement gives the shape, taken back into the component's own frame
      const inv = invert(inst.m), flip = det3(inst.m) < 0, P = o.positions, L = new Float64Array(P.length);
      for (let k = 0; k < P.length; k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; L[k] = inv[0] * x + inv[4] * y + inv[8] * z + inv[12]; L[k + 1] = inv[1] * x + inv[5] * y + inv[9] * z + inv[13]; L[k + 2] = inv[2] * x + inv[6] * y + inv[10] * z + inv[14]; }
      const I = Uint32Array.from(o.indices); if (flip) for (let k = 0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
      defAt.set(inst.def, out.length); out.push({ name: model.defs.get(inst.def)?.name || o.name, color: o.color, positions: L, indices: I });
    }
    instances.push({ object: defAt.get(inst.def), matrix: inst.m, color: o.color || undefined });
  });
  const r = scadText(out, { from: 'm', unit: 'mm', name, instances });
  return { text: r.text, report: r.report };
}
