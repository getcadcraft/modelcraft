/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scale-each.js — Scale each: resize every selected object about its own middle (0.13 MW.66). The maths is DOM-free; the dialog
 * is scale-each-dialog.js. One factor for all ("same"), a random factor between two ("random", from a seed, so the same seed gives
 * the same sizes), or a factor that grows from the first to the last object along a direction or away from a point ("gradient").
 *
 *   mulberry(seed)                       our own small seeded generator → () => a number in [0, 1)
 *   scaleEachPlan(objects, opts)         objects = [{id, box: {min, max}, origin}] → [{id, factors: [fx, fy, fz], anchor}]
 *   eachObjects(model, path, sel)        {objects, loose}: groups and component placements, and connected closed loose solids
 *                                        (faces that are not a closed solid are counted in `loose` and left out)
 *   scaleEach(model, path, sel, opts, label) → {n, loose, plan}; one undo step
 *   scaleEachPreview / scaleEachCommit   the same for the dialog: preview shows it, the model's own preview undoes it on Cancel
 *
 * opts: mode 'same' | 'random' | 'gradient'; from, to (numbers or text: 1.2, 120 %, +20 %); seed; direction [[p],[q]] or
 * radial [p] (gradient); axes 'all' | 'height'; anchor 'center' | 'base' | 'origin'.
 * A placement is resized by its placement transform; its definition is not touched, so the other placements stay as they are.
 */
import { mmul, translation } from './vec.js';
import { scaleSel, zoneScope } from './scale-zones.js';
import { parseFactor, anchorPoint, selectionBox } from './scale-nu.js';

/** A seeded generator (mulberry32): the same seed always gives the same row of numbers. */
export function mulberry(seed) {
  let a = (Number(seed) | 0) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const factorOf = (v) => (typeof v === 'number' ? (Number.isFinite(v) && v > 0 ? v : null) : parseFactor(v));
export const ANCHORS = ['center', 'base', 'origin'];
const pointOf = (o, kind) => (kind === 'origin' ? (o.origin || [0, 0, 0]).slice() : anchorPoint(o.box, kind));

/** One factor triple and anchor per object. Throws a plain Error for a factor that is not above 0 or not a number. */
export function scaleEachPlan(objects, opts = {}) {
  const mode = opts.mode || 'same';
  if (!['same', 'random', 'gradient'].includes(mode)) throw new Error('mode');   // i18n-ignore: callers check first
  const kind = ANCHORS.includes(opts.anchor) ? opts.anchor : 'center';
  const from = factorOf(opts.from ?? 1), to = factorOf(opts.to ?? opts.from ?? 1);
  if (from === null || to === null) throw new Error('scale factors must be above 0');   // i18n-ignore: callers check first
  const axes = (f) => (opts.axes === 'height' ? [1, 1, f] : [f, f, f]);
  const anchors = objects.map((o) => pointOf(o, kind));
  let f;
  if (mode === 'same') f = objects.map(() => from);
  else if (mode === 'random') { const r = mulberry(opts.seed ?? 1); f = objects.map(() => from + r() * (to - from)); }
  else {
    let d = null;
    const dir = opts.direction;
    if (dir && dir[0] && dir[1]) {
      const v = [0, 1, 2].map((i) => dir[1][i] - dir[0][i]), vv = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
      if (vv > 0) d = anchors.map((a) => ((a[0] - dir[0][0]) * v[0] + (a[1] - dir[0][1]) * v[1] + (a[2] - dir[0][2]) * v[2]) / Math.sqrt(vv));
    } else if (opts.radial) {
      const p = opts.radial;
      d = anchors.map((a) => Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]));
    }
    if (!d) throw new Error('a gradient needs a direction or a point');   // i18n-ignore: callers check first
    const lo = Math.min(...d), hi = Math.max(...d);
    f = d.map((x) => (hi - lo > 1e-12 ? from + ((x - lo) / (hi - lo)) * (to - from) : from));
  }
  return objects.map((o, i) => ({ id: o.id, factors: axes(f[i]), anchor: anchors[i] }));
}

const segKey = (a, b) => (a < b ? a + ':' + b : b + ':' + a);

/** The things Scale each resizes, in the open group: placements (groups, components) and connected closed loose solids. */
export function eachObjects(model, path, sel) {
  const ctx = model.context(path);
  const objects = [];
  let loose = 0;
  if (!ctx) return { objects, loose };
  const def = ctx.def;
  for (const s of sel) {
    if (s.t !== 'i') continue;
    const inst = def.insts.get(s.id), d = inst && model.def(inst.def), b = d && model.bbox(d, inst.m);
    if (b) objects.push({ id: 'i' + s.id, kind: 'i', sel: [{ t: 'i', id: s.id }], box: { min: b.min, max: b.max }, origin: [inst.m[12], inst.m[13], inst.m[14]] });
  }
  // protected zones are not objects to resize while there is anything else (scale-zones.js moves them with what they reach)
  const zoned = new Set(objects.filter((o) => def.insts.get(o.sel[0].id).zone).map((o) => o.id));
  if (zoned.size && (zoned.size < objects.length || sel.some((s) => s.t === 'f'))) objects.splice(0, objects.length, ...objects.filter((o) => !zoned.has(o.id)));
  const fids = sel.filter((s) => s.t === 'f' && def.faces.has(s.id)).map((s) => s.id);
  // faces that share an edge belong to one piece; a piece is a solid when every edge of it is used by exactly two of its faces
  const parent = new Map(fids.map((id) => [id, id]));
  const find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const byEdge = new Map();
  const segs = (f) => f.loops.flatMap((l) => l.map((v, i) => segKey(v, l[(i + 1) % l.length])));
  for (const id of fids) for (const k of segs(def.faces.get(id))) {
    if (byEdge.has(k)) parent.set(find(id), find(byEdge.get(k))); else byEdge.set(k, id);
  }
  const groups = new Map();
  for (const id of fids) { const r = find(id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(id); }
  for (const [r, ids] of groups) {
    const count = new Map();
    for (const id of ids) for (const k of segs(def.faces.get(id))) count.set(k, (count.get(k) || 0) + 1);
    const closed = ids.length >= 4 && [...count.values()].every((n) => n === 2);
    if (!closed) { loose += ids.length; continue; }
    const fs = ids.map((id) => ({ t: 'f', id }));
    objects.push({ id: 'f' + r, kind: 'f', sel: fs, box: selectionBox(model, path, fs), origin: [0, 0, 0] });
  }
  return { objects, loose };
}

function apply(model, path, objects, plan, label, how) {
  const ctx = model.context(path);
  const byId = new Map(objects.map((o) => [o.id, o]));
  const fn = (m) => {
    const def = m.context(path).def;
    for (const p of plan) {
      const a = p.anchor, fs = p.factors;
      const S = [fs[0], 0, 0, 0, 0, fs[1], 0, 0, 0, 0, fs[2], 0, 0, 0, 0, 1];
      scaleSel(m, def, byId.get(p.id).sel, mmul(translation(a), mmul(S, translation([-a[0], -a[1], -a[2]]))));
    }
  };
  const scope = zoneScope(model, ctx.def, objects.flatMap((o) => o.sel));
  if (how !== 'preview') { model.change(label, fn, scope); return; }
  let why = null;   // preview() keeps the model as it was on an error: pass the words on
  model.preview((m) => { try { fn(m); } catch (e) { why = e; throw e; } }, scope);
  if (why?.zone) throw why;
}

/** Resize each object once, inside one undo step. */
export function scaleEach(model, path, sel, opts, label) {
  const { objects, loose } = eachObjects(model, path, sel);
  if (!objects.length) return { n: 0, loose, plan: [] };
  const plan = scaleEachPlan(objects, opts);
  apply(model, path, objects, plan, label, 'change');
  return { n: objects.length, loose, plan };
}
/** Show it without keeping it: call scaleEachCommit(model, label) to keep, model.abort() to throw away. */
export function scaleEachPreview(model, path, objects, opts) {
  const plan = scaleEachPlan(objects, opts);
  if (!model._pv) model.begin();
  apply(model, path, objects, plan, '', 'preview');
  return plan;
}
export const scaleEachCommit = (model, label) => model.commit(label);

/**
 * Where a gradient runs, from a kind: 'row' (from one end of the selection to the other: the two objects farthest apart, the
 * one lower in red, then green, then blue first), 'x' | 'y' | 'z' (along that axis), 'radial' (away from the middle of the
 * selection). Returns {direction} or {radial} for scaleEachPlan.
 */
export function gradientChoice(objects, kind) {
  const mids = objects.map((o) => [0, 1, 2].map((i) => (o.box.min[i] + o.box.max[i]) / 2));
  if (kind === 'x') return { direction: [[0, 0, 0], [1, 0, 0]] };
  if (kind === 'y') return { direction: [[0, 0, 0], [0, 1, 0]] };
  if (kind === 'z') return { direction: [[0, 0, 0], [0, 0, 1]] };
  const c = [0, 1, 2].map((i) => (Math.min(...mids.map((p) => p[i])) + Math.max(...mids.map((p) => p[i]))) / 2);
  if (kind === 'radial') return { radial: c };
  const far = (from) => mids.reduce((b, p) => (Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) > b.d ? { d: Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]), p } : b), { d: -1, p: from }).p;
  const a = far(far(c)), b = far(a);
  const first = a[0] !== b[0] ? (a[0] < b[0] ? [a, b] : [b, a]) : a[1] !== b[1] ? (a[1] < b[1] ? [a, b] : [b, a]) : (a[2] <= b[2] ? [a, b] : [b, a]);
  return { direction: first };
}
