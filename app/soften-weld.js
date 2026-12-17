/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soften-weld.js: the geometry behind the Soften edges panel (soften-panel.js) and Weld edges / Explode curve (0.14 MW.237).
 * No page code here, so Node tests run it as it is. All angles are worked in 64-bit numbers.
 *
 *   softenTargets(model, path, sel) → {targets: Map defId → null (every edge) | Set of edge ids, skipped, components}
 *   softenPrep(model, targets)      → what each edge between two faces turns by (worked once; a slider step only compares)
 *   softenPlan(model, prep, deg, {smooth, coplanar}) → {byDef: Map defId → Map(edge → flags), changed, soft, hidden}
 *   shadowDefs(model, plan)         → Map defId → a copy to draw (the model is not touched)
 *   writeSoften(model, plan)        → the plan written into the model (call inside model.change)
 *   weldEdges(def, eids)            → {curves, branches, already, single, edges}
 *   explodeCurves(def, eids)        → {curves, edges}
 *
 * An edge is a candidate when exactly two faces meet at it. In a group or component a softened edge is `soft` (not drawn,
 * shaded smooth) or, with smooth shading off, `hidden` (not drawn, shaded flat). In a mesh object it is an edge that is not
 * sharp; a mesh has no flat-shaded unmarked edge, so the smooth switch does not apply to it.
 */
import { edgeFaces, faceNormal, curveEdges, pruneSplines, isStacked, rollId } from './model.js';
import { Mesh, FL_SHARP, FL_HIDE } from './mesh.js';

/** Faces that turn by less than this are in one plane (degrees). Imported 32-bit corners are not exactly flat. */
export const FLAT_DEG = 0.01;
const FLAT_COS = Math.cos((FLAT_DEG * Math.PI) / 180);
/** Above this many candidate edges the panel redraws when the slider stops instead of while it moves. */
export const LIVE_LIMIT = 50000;

const vkey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

export function softenTargets(model, path, sel) {
  const ctx = model.context(path).def, targets = new Map(), seen = new Set();
  let skipped = 0, components = 0;
  const whole = (def, depth = 0) => {
    if (!def || depth > 32 || seen.has(def.id)) return;
    seen.add(def.id);
    // a stacked group, a curve object and a mesh with modifiers or a cage are made from something else: left alone
    if (isStacked(def) || def.curve || def.soft || def.grow || def.lattice || (def.mesh && def.mods?.length)) { skipped++; return; }
    if (def.kind === 'component') components++;
    targets.set(def.id, null);
    for (const i of def.insts.values()) whole(model.def(i.def), depth + 1);
  };
  const own = new Set(), want = new Set();
  for (const s of sel) {
    if (s.t === 'i') whole(model.def(ctx.insts.get(s.id)?.def));
    else if (s.t === 'e') { if (ctx.edges.has(s.id)) own.add(s.id); }
    else if (s.t === 'f') { const f = ctx.faces.get(s.id); if (f) for (const l of f.loops) for (let i = 0; i < l.length; i++) want.add(vkey(l[i], l[(i + 1) % l.length])); }
  }
  if (want.size) for (const [id, e] of ctx.edges) if (want.has(vkey(e.a, e.b))) own.add(id);
  if (own.size) targets.set(ctx.id, own);
  if (!sel.some((s) => s.t === 'i' || s.t === 'e' || s.t === 'f') && path.length) whole(ctx);
  return { targets, skipped, components };
}

export function softenPrep(model, targets) {
  const defs = [];
  let edges = 0, meshes = 0;
  for (const [defId, only] of targets) {
    const def = model.def(defId);
    if (!def) continue;
    if (def.mesh) {
      const m = def.mesh, ids = [], cos = [], n = new Array(m.nf);
      const normal = (f) => (n[f] ??= m.faceNormal(f));
      for (let h = 0; h < m.nh; h++) {
        const t = m.hTw[h];
        if (t < h || m.heDead(h) || m.heDead(t)) continue;   // once per edge; an open edge has no second face
        if ((m.fFl[m.hF[h]] | m.fFl[m.hF[t]]) & FL_HIDE) continue;
        const a = normal(m.hF[h]), b = normal(m.hF[t]);
        ids.push(h);
        cos.push(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
      }
      if (!ids.length) continue;
      meshes++;
      defs.push({ defId, mesh: true, ids, cos });
      edges += ids.length;
      continue;
    }
    const ef = edgeFaces(def), ids = [], cos = [], n = new Map();
    const normal = (fid) => { let x = n.get(fid); if (!x) n.set(fid, (x = faceNormal(def, def.faces.get(fid)))); return x; };
    for (const eid of only || def.edges.keys()) {
      const e = def.edges.get(eid), fs = e && ef.get(vkey(e.a, e.b));
      if (!fs || fs.length !== 2) continue;
      const a = normal(fs[0]), b = normal(fs[1]);
      ids.push(eid);
      cos.push(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
    }
    if (!ids.length) continue;
    defs.push({ defId, mesh: false, ids, cos });
    edges += ids.length;
  }
  return { defs, edges, meshes };
}

export function softenPlan(model, prep, deg, { smooth = true, coplanar = true } = {}) {
  const d = Math.max(0, Math.min(180, Number(deg) || 0)), limit = Math.cos((d * Math.PI) / 180) - 1e-12;
  const byDef = new Map();
  let changed = 0, soft = 0, flat = 0;
  for (const P of prep.defs) {
    const def = model.def(P.defId);
    if (!def) continue;
    const m = new Map();
    for (let i = 0; i < P.ids.length; i++) {
      const id = P.ids[i], c = P.cos[i];
      // edges in one plane follow their own box: softened at any angle, or left as they are
      const inPlane = c >= FLAT_COS;
      if (inPlane && !coplanar) continue;
      const want = inPlane || (d > 0 && c >= limit);
      if (want) soft++;
      if (P.mesh) {
        const sharp = (def.mesh.hFl[id] & FL_SHARP) !== 0;
        if (sharp !== !want) m.set(id, { sharp: !want });
        continue;
      }
      const e = def.edges.get(id);
      if (!e) continue;
      const to = want ? { soft: smooth, hidden: !smooth } : { soft: false, hidden: smooth ? !!e.hidden : false };
      if (!!e.soft !== to.soft || !!e.hidden !== to.hidden) { m.set(id, to); if (!!e.hidden !== to.hidden) flat++; }
    }
    if (m.size) { byDef.set(P.defId, m); changed += m.size; }
  }
  return { byDef, changed, soft, hidden: flat };
}

const flagged = (e, to) => {
  const n = { ...e };
  if (to.soft) n.soft = true; else delete n.soft;
  if (to.hidden) n.hidden = true; else delete n.hidden;
  return n;
};

/** Copies of the definitions the plan changes, for the view to draw. Verts and faces are shared; edges and mesh flags are not. */
export function shadowDefs(model, plan) {
  const out = new Map();
  for (const [defId, changes] of plan.byDef) {
    const def = model.def(defId);
    if (!def) continue;
    const copy = Object.assign(Object.create(Object.getPrototypeOf(def)), def);
    if (def.mesh) {
      const mesh = Mesh.fromState(def.mesh.slotCopy());   // the same slots, so the same half-edge numbers
      for (const [h, to] of changes) mesh.setEdgeFlag(h, FL_SHARP, to.sharp);
      copy.mesh = mesh;
    } else {
      const edges = new Map(def.edges);
      for (const [id, to] of changes) edges.set(id, flagged(edges.get(id), to));
      copy.edges = edges;
    }
    out.set(defId, copy);
  }
  return out;
}

export function writeSoften(model, plan) {
  for (const [defId, changes] of plan.byDef) {
    const def = model.def(defId);
    if (!def) continue;
    if (def.mesh) {
      const m = def.mesh;
      m.begin();
      try { for (const [h, to] of changes) m.setEdgeFlag(h, FL_SHARP, to.sharp); } catch (e) { m.cancel(); throw e; }
      m.end();
      continue;
    }
    for (const [id, to] of changes) {
      const e = def.edges.get(id);
      if (!e) continue;
      if (to.soft) e.soft = true; else delete e.soft;
      if (to.hidden) e.hidden = true; else delete e.hidden;
    }
  }
  return plan.changed;
}

/** The edges of `eids` and, for an edge of a curve, the whole curve. */
function withCurves(def, eids) {
  const out = new Set(), curves = new Set();
  for (const id of eids) {
    const e = def.edges.get(id);
    if (!e) continue;
    out.add(id);
    if (e.curve) curves.add(e.curve);
  }
  if (curves.size) for (const [id, e] of def.edges) if (curves.has(e.curve)) out.add(id);
  return out;
}

/**
 * Join edges that meet end to end into one curve per chain (a ring is one too). A connected set with a point where three or
 * more of its edges meet is left as it is, and those points are counted. Only the `curve` tag of an edge changes: faces,
 * points and edges stay where they are.
 */
export function weldEdges(def, eids) {
  const all = withCurves(def, eids), at = new Map();
  for (const id of all) for (const v of [def.edges.get(id).a, def.edges.get(id).b]) { let l = at.get(v); if (!l) at.set(v, (l = [])); l.push(id); }
  const seen = new Set(), made = [], branchPoints = [], counts = new Map();
  for (const e of def.edges.values()) if (e.curve) counts.set(e.curve, (counts.get(e.curve) || 0) + 1);
  let curves = 0, already = 0, single = 0;
  for (const start of all) {
    if (seen.has(start)) continue;
    seen.add(start);
    const group = [start], points = new Set();
    for (let i = 0; i < group.length; i++) {
      const e = def.edges.get(group[i]);
      for (const v of [e.a, e.b]) {
        if (points.has(v)) continue;
        points.add(v);
        for (const next of at.get(v)) if (!seen.has(next)) { seen.add(next); group.push(next); }
      }
    }
    const forks = [...points].filter((v) => at.get(v).length > 2);
    if (forks.length) { branchPoints.push(...forks.map((v) => def.verts.get(v).slice())); continue; }
    if (group.length < 2) { single++; continue; }
    const first = def.edges.get(group[0]).curve;
    if (first && counts.get(first) === group.length && group.every((id) => def.edges.get(id).curve === first)) { already++; made.push(...group); continue; }
    const cid = 'curve:' + rollId(def.next++);
    for (const id of group) def.edges.get(id).curve = cid;
    made.push(...group);
    curves++;
  }
  pruneSplines(def);
  return { curves, branches: branchPoints.length, branchPoints, already, single, edges: made };
}

/** Take the curve tag off every edge of each curve touched by `eids`: each segment picks on its own again. */
export function explodeCurves(def, eids) {
  const all = withCurves(def, eids), curves = new Set(), out = [];
  for (const id of all) {
    const e = def.edges.get(id);
    if (!e.curve) continue;
    curves.add(e.curve);
    delete e.curve;
    out.push(id);
  }
  pruneSplines(def);
  return { curves: curves.size, edges: out };
}
