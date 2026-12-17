/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grow/grow-mc.js — Grow on the page: plants, a vine along a drawn curve, blades on picked faces, the Entity info section.
 * `growHost(env)` is set once by modelcraft.js; the menu actions and Entity info call the rest.
 */
import { Mesh } from '../mesh.js';
import { faceTris, faceNormal } from '../model.js';
import { handles, sample } from '../mesh/curve.js';
import { newPlant, cleanPlant } from './branching.js';
import { newBlades, cleanBlades } from './blades.js';
import { growPanel } from './grow-panel.js';
import { growMesh } from './grow-mesh.js';
import { apply } from '../vec.js';
import { t } from '../i18n.js';
import { formatLength, parseLength } from '../units.js';

let env = null;   // {model, host, cam, view, el, print, modEval, selectPlacement, scheduleInfo, parentPath(), toModel()}
export function growHost(e) { env = e; }

const seed = () => 1 + Math.floor(Math.random() * 9999);   // only the first pick; the recipe keeps it
const base = () => { const p = env.parentPath(); return p && env.model.context(p) ? p : []; };

/** Put a grown object in the open group with its origin at world point `at`, one undo step; picked. */
function place(recipeAt, at, name, label) {
  const { model, selectPlacement, print, view } = env;
  const path = base(), ctx = model.context(path);
  const o = apply(ctx.inv, at);
  // the recipe's points are in the object's own space: world → the group's space → from the object's origin
  const local = (p) => { const q = apply(ctx.inv, p); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; };
  const grow = recipeAt(local);
  if (!grow) return null;
  const iid = model.change(label, (m) => {
    const d = m.newMeshDef(new Mesh(), name);
    d.grow = grow;
    return m.place(m.context(path).def, d.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, o[0], o[1], o[2], 1]);
  });
  const made = [...path, iid];
  selectPlacement(made);
  env.scheduleInfo(); view.invalidate();
  print(t('app.grow.added', { name: t('app.grow.preset.' + grow.preset) }));
  return made;
}

export function addPlant(preset) {
  env.toModel();
  const { cam } = env;
  const at = cam.target ? [cam.target[0], cam.target[1], 0] : [0, 0, 0];
  const name = env.model.uniqueName(t('app.grow.preset.' + preset));
  return place(() => newPlant(preset, seed()), at, name, t('app.grow.undo.new'));
}

/** World points of the curve picked: drawn lines (an arc, a freehand line) or a curve object. */
function pickedCurve() {
  const { model, host } = env;
  const ctx = model.context(host.path) || model.context([]), def = ctx.def;
  for (const s of host.sel) {
    if (s.t !== 'i') continue;
    const inst = def.insts.get(s.id), d = inst && model.def(inst.def);
    if (!d?.curve?.splines?.length) continue;
    const c = model.context([...host.path, s.id]);
    const sp = d.curve.splines[0], r = sample(handles(sp));
    const pts = r.pts.map((q) => apply(c.m, q.p));
    if (r.closed && pts.length) pts.push(pts[0].slice());
    return pts;
  }
  // drawn edges: joined into one run from an end
  const ids = new Set(host.sel.filter((s) => s.t === 'e').map((s) => s.id));
  for (const id of [...ids]) { const c = def.edges.get(id)?.curve; if (c) for (const [k, e] of def.edges) if (e.curve === c) ids.add(k); }
  const adj = new Map();
  for (const id of ids) {
    const e = def.edges.get(id);
    if (!e) continue;
    for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); }
  }
  if (!adj.size) return null;
  // start at the lower end: a vine climbs
  const ends = [...adj].filter(([, l]) => l.length === 1).map(([v]) => v).sort((a, b) => def.verts.get(a)[2] - def.verts.get(b)[2]);
  let cur = ends[0] ?? adj.keys().next().value, prev = null;
  const seen = new Set(), pts = [];
  while (cur !== undefined && !seen.has(cur)) {
    seen.add(cur);
    pts.push(apply(ctx.m, def.verts.get(cur)));
    const nx = adj.get(cur).find((x) => x !== prev);
    prev = cur; cur = nx;
  }
  return pts;
}

export function addVine() {
  const pts = pickedCurve();
  if (!pts || pts.length < 2) { env.print(t('app.grow.err.no_curve')); return null; }
  env.toModel();
  const thin = pts.length > 400 ? pts.filter((_, i) => i % Math.ceil(pts.length / 399) === 0 || i === pts.length - 1) : pts;
  return place((local) => cleanPlant({ ...newPlant('vine', seed()), path: thin.map(local) }), pts[0], env.model.uniqueName(t('app.grow.preset.vine')), t('app.grow.undo.new'));
}

/** World triangles of the picked faces; of a picked group or mesh, the faces that look up. */
function pickedSurface() {
  const { model, host } = env;
  const ctx = model.context(host.path) || model.context([]), def = ctx.def, tris = [];
  const put = (m, a, b, c) => tris.push(...apply(m, a), ...apply(m, b), ...apply(m, c));
  /** How a face's normal looks in the world: 1 up, -1 down, 0 too steep. */
  const level = (n, m) => { const o = apply(m, [0, 0, 0]), q = apply(m, n); const v = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], z = v[2] / (Math.hypot(...v) || 1); return z > 0.5 ? 1 : z < -0.5 ? -1 : 0; };
  for (const s of host.sel) {
    if (s.t === 'f') {
      const f = def.faces.get(s.id);
      if (f) for (const tr of faceTris(def, f)) put(ctx.m, ...tr.map((v) => def.verts.get(v)));
    } else if (s.t === 'i') {
      const inst = def.insts.get(s.id);
      if (!inst) continue;
      // of a whole object: the faces that look up; a flat sheet drawn facing down has none, so then those
      const up = [], down = [];
      model.walk((d, wm) => {
        if (d.grow) return;
        for (const f of d.faces.values()) {
          const way = level(faceNormal(d, f), wm);
          if (way) for (const tr of faceTris(d, f)) for (const v of tr) (way > 0 ? up : down).push(...apply(wm, d.verts.get(v)));
        }
      }, model.def(inst.def), mmul(ctx.m, inst.m));
      for (const v of up.length ? up : down) tris.push(v);
    }
  }
  return tris;
}
// the product of two column-major 4×4 matrices
const mmul = (a, b) => Array.from({ length: 16 }, (_, i) => { const c = i >> 2, r = i % 4; return a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; });

export function addBlades(preset = 'lawn') {
  const tris = pickedSurface();
  if (!tris.length) { env.print(t('app.grow.err.no_face')); return null; }
  env.toModel();
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tris.length; i++) { lo[i % 3] = Math.min(lo[i % 3], tris[i]); hi[i % 3] = Math.max(hi[i % 3], tris[i]); }
  const at = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]];
  return place((local) => {
    const own = [];
    for (let i = 0; i < tris.length; i += 3) own.push(...local([tris[i], tris[i + 1], tris[i + 2]]));
    return cleanBlades(newBlades(preset, seed(), own));
  }, at, env.model.uniqueName(t('app.grow.preset.' + preset)), t('app.grow.undo.new'));
}

/** The Entity info section of a grown object. */
export function growSection(defId) {
  const { model, view, modEval, scheduleInfo, el, print } = env;
  const def = model.def(defId);
  const redraw = () => { view.builtFor = null; view.invalidate(); };
  void def.shown;   // grown now, so the counts below are this recipe's
  const facts = modEval.growFacts(def);
  const set = (m, fn) => { const d = m.def(defId), next = structuredClone(d.grow); fn(next); d.grow = next; };
  let dragging = false;
  return growPanel({
    def, el, t, units: model.units, formatLength, parseLength, print, facts,
    change: (fn) => { model.change(t('app.grow.undo.settings'), (m) => set(m, fn), [defId]); redraw(); scheduleInfo(); },
    live: (fn) => { if (!dragging) { dragging = true; model.begin(); } model.preview((m) => set(m, fn), [defId]); redraw(); },
    toMesh: () => growToMesh(defId),
    done: () => { if (!dragging) return; dragging = false; model.commit(t('app.grow.undo.settings')); redraw(); scheduleInfo(); },
  });
}

/** The object becomes an ordinary mesh (the recipe is dropped; modifiers stay on top), one undo step. */
export function growToMesh(defId) {
  const { model, print, view, scheduleInfo } = env;
  const d = model.def(defId);
  if (!d?.grow) return false;
  const made = growMesh(d.grow).mesh;
  try {
    model.meshEdit(defId, t('app.grow.undo.to_mesh'), (me, dd) => {
      const all = [];
      for (let f = 0; f < me.nf; f++) if (!me.faceDead(f)) all.push(f);
      if (all.length) me.removeFaces(all);
      me.appendMesh(made);
      dd.grow = null;
    });
  } catch (e) { print(e.message); return false; }
  view.builtFor = null; scheduleInfo(); view.invalidate();
  print(t('app.grow.to_mesh.done', { faces: made.faceCount }));
  return true;
}
