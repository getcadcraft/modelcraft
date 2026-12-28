/* SPDX-License-Identifier: Apache-2.0 */
/**
 * trace-frames.js — Trace a moving picture (MW.1363), the model part. No DOM.
 *
 * Each frame of an animation is one group holding a nested group with the picture (a rectangle painted with that frame's
 * PNG, Model.addImage) and, beside it, whatever the person draws while the frame is current. All frames sit at the same
 * place. Each frame's group has its own tag, so hiding the others is a tag away. The list of tracings (names, tags,
 * delays, the board's place) is kept in the file's add-on data (doc-data.js, id 'trace'), outside undo: an entry whose
 * groups are gone (Undo of the import) is simply not a tracing any more, and Redo brings it back.
 */
import { add, sub, mul, cross, norm, apply, mmul, translation } from './vec.js';
import { vAdd, eAdd, fAdd, findVert, curveRemapper, imagePaintFit } from './model.js';

export const TRACE_ID = 'trace';
export const BUDGET_CHARS = 96e6;   // what Model.setImages keeps of a file's pictures
export const BUDGET_COUNT = 256;
export const ONE_PICTURE = 24e6;    // Model.addImage

/** The default board width in model units (meters): one pixel of the picture is 10 mm. */
export const defaultWidth = (px) => px * 0.01;

/** Base64 characters and pictures the model already keeps plus `added` new ones → null, or why not: 'count' | 'size' | 'one'. */
export function overBudget(model, added) {
  const have = model.imagesJSON();
  const fresh = [...new Set(added)].filter((d) => !have.some((x) => x.data === d));
  if (fresh.some((d) => d.length > ONE_PICTURE)) return 'one';
  if (have.length + fresh.length > BUDGET_COUNT) return 'count';
  if (have.reduce((a, x) => a + x.data.length, 0) + fresh.reduce((a, d) => a + d.length, 0) > BUDGET_CHARS) return 'size';
  return null;
}

/**
 * The board's axes: 'ground' = level, facing up; 'camera' = upright, facing the viewer (eye − target, leveled);
 * {n} = a drawing plane's normal. → { u (right), v (up in the picture), n (toward the viewer) }
 */
export function boardAxes(kind, { eye = [0, -1, 0], target = [0, 0, 0], normal = null } = {}) {
  let n;
  if (kind === 'camera') { const d = sub(eye, target); n = Math.hypot(d[0], d[1]) < 1e-9 ? [0, -1, 0] : norm([d[0], d[1], 0]); }
  else if (kind === 'plane' && normal) {
    n = norm(normal);
    const d = sub(eye, target);
    if (d[0] * n[0] + d[1] * n[1] + d[2] * n[2] < 0) n = mul(n, -1);   // face the viewer
  } else n = [0, 0, 1];
  if (Math.abs(n[2]) > 0.999) return n[2] > 0 ? { u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] } : { u: [1, 0, 0], v: [0, -1, 0], n: [0, 0, -1] };
  const u = norm(cross([0, 0, 1], n));
  return { u, v: norm(cross(n, u)), n };
}

/** A tracing name no existing tracing or tag set starts with. */
export function freeName(model, list, name) {
  const base = String(name || 'GIF').replace(/\s+/g, ' ').trim().slice(0, 40) || 'GIF';
  const used = (nm) => list.some((x) => x.name.toLowerCase() === nm.toLowerCase()) || model.tags.some((g) => g.name.toLowerCase().startsWith(nm.toLowerCase() + ':'));
  let nm = base, k = 2;
  while (used(nm)) nm = base + ' ' + k++;
  return nm;
}

/**
 * Make the boards (call inside model.change: one undo step). frames: [{ image (id), avg, delayMs }], w × h the pictures'
 * pixels, width the board's width in model units, axes from boardAxes. Frames after the first start hidden, so the model
 * outside tracing shows one clean picture. → the record for the list.
 */
export function buildTracing(m, { name, frames, w, h, width, axes, loop = 0, words = (k, v) => `${k} ${v.n ?? ''}` }) {
  const W = width, H = (width * h) / w, { u, v, n } = axes;
  // a level board lies centered on the ground; an upright one stands on it
  const o = Math.abs(n[2]) > 0.999 ? add(mul(u, -W / 2), mul(v, -H / 2)) : add(mul(u, -W / 2), Math.abs(v[2]) > 1e-9 ? [0, 0, 0] : mul(v, -H / 2));
  const fid = m.addFolder(words('folder', { name }));
  const digits = Math.max(2, String(frames.length).length);
  const root = m.root;
  const out = [];
  frames.forEach((f, i) => {
    const no = String(i + 1).padStart(digits, '0');
    const tag = m.addTag(name + ': ' + words('frame', { n: no }));
    const fd = m.newDef('group', tag);
    const pd = m.newDef('group', words('picture', { name: tag }));
    const pts = [o, add(o, mul(u, W)), add(add(o, mul(u, W)), mul(v, H)), add(o, mul(v, H))];
    const ids = pts.map((p) => vAdd(pd, p));
    fAdd(pd, [ids], imagePaintFit(f.image, pts, [[0, 0], [1, 0], [1, 1], [0, 1]], n, f.avg));
    const pic = m.place(fd, pd.id, translation([0, 0, 0]));
    m.setFolder(fd, [pic], fid);
    const iid = m.place(root, fd.id, translation([0, 0, 0]));
    root.insts.get(iid).tag = tag;
    if (i) m.setTagHidden(tag, true);
    out.push({ tag, delayMs: f.delayMs, pic: pd.id, image: f.image });
  });
  return { name, w, h, loop, folder: fid, o, u, v, width: W, height: H, frames: out };
}

/** The frame group placed at the top level under `tag` that holds the picture `pic`: { iid, inst, def, picIid } | null. */
export function findFrame(model, frame) {
  for (const [iid, inst] of model.root.insts) {
    if (inst.tag !== frame.tag) continue;
    const def = model.def(inst.def);
    if (!def) continue;
    for (const [picIid, p] of def.insts) if (p.def === frame.pic) return { iid, inst, def, picIid };
  }
  return null;
}

const num = (x) => typeof x === 'number' && Number.isFinite(x);
const vec3 = (a) => Array.isArray(a) && a.length === 3 && a.every(num);

/** The list as kept in a file (untrusted) → the tracings whose shape is right and whose frames are all in the model. */
export function cleanTracings(raw, model) {
  const out = [];
  for (const x of Array.isArray(raw) ? raw.slice(0, 32) : []) {
    if (!x || typeof x.name !== 'string' || !Array.isArray(x.frames) || !x.frames.length || x.frames.length > 1000) continue;
    if (!vec3(x.o) || !vec3(x.u) || !vec3(x.v) || !(x.width > 0) || !(x.height > 0) || !(x.w >= 1) || !(x.h >= 1) || !num(x.w) || !num(x.h) || !num(x.width) || !num(x.height)) continue;
    const frames = [];
    for (const f of x.frames) {
      if (!f || typeof f.tag !== 'string' || typeof f.pic !== 'string' || typeof f.image !== 'string') break;
      const r = { tag: f.tag, pic: f.pic, image: f.image, delayMs: Math.min(65535e1, Math.max(10, Math.round(Number(f.delayMs) || 100))) };
      if (!model.tag(r.tag) || !findFrame(model, r)) break;
      frames.push(r);
    }
    if (frames.length !== x.frames.length) continue;
    out.push({ name: x.name.slice(0, 80), w: Math.round(x.w), h: Math.round(x.h), loop: x.loop === null ? null : Math.max(0, Math.round(Number(x.loop) || 0)), folder: typeof x.folder === 'string' ? x.folder : null,
      o: x.o.slice(), u: x.u.slice(), v: x.v.slice(), width: x.width, height: x.height, frames });
  }
  return out;
}

/** The person's drawing in a frame group (not the picture): { segs: [[p, q]], faces: [{ loops: [[p…]], color }] } in the group's coordinates. */
export function collectDrawing(model, def, pic) {
  const segs = [], faces = [];
  const walk = (d, m, depth) => {
    if (!d || depth > 16) return;
    const at = (id) => apply(m, d.verts.get(id));
    for (const e of d.edges.values()) if (!e.hidden && !e.soft) segs.push([at(e.a), at(e.b)]);
    for (const f of d.faces.values()) if (!f.hidden) faces.push({ loops: f.loops.map((l) => l.map(at)), color: f.color || null });
    for (const i of d.insts.values()) if (i.def !== pic && !i.hidden) walk(model.def(i.def), mmul(m, i.m), depth + 1);
  };
  walk(def, translation([0, 0, 0]), 0);
  return { segs, faces };
}

/** Is there anything of the person's in this frame group? */
export const hasDrawing = (def, pic) => def.edges.size > 0 || def.faces.size > 0 || [...def.insts.values()].some((i) => i.def !== pic);

/**
 * Copy everything in `from` except the picture into `to`, replacing nothing (inside model.change). Both groups have the
 * same coordinates. An edge or face already there is not made twice. Nested groups get copies of their own.
 */
export function copyDrawing(m, from, pic, to, depth = 0) {
  const vmap = new Map();
  const cv = (v) => {
    if (!vmap.has(v)) { const p = from.verts.get(v); vmap.set(v, findVert(to, p) ?? vAdd(to, p)); }
    return vmap.get(v);
  };
  const rc = curveRemapper(to);
  const spl = new Map();
  for (const e of from.edges.values()) {
    const before = to.edges.size;
    const nc = e.curve ? rc(e.curve) : e.curve;
    eAdd(to, cv(e.a), cv(e.b), e.soft, nc, e.hidden);
    if (to.edges.size > before && e.curve && from.splines.has(e.curve)) spl.set(nc, from.splines.get(e.curve));
  }
  for (const [nc, sp] of spl) to.splines.set(nc, { ...sp, pts: sp.pts.map((p) => p.slice()) });
  const key = (loops) => loops.map((l) => [...l].sort((a, b) => a - b).join(',')).join('|');
  const have = new Set([...to.faces.values()].map((f) => key(f.loops)));
  for (const f of from.faces.values()) {
    const loops = f.loops.map((l) => l.map(cv));
    if (!have.has(key(loops))) fAdd(to, loops, f.color, undefined, f.hidden);
  }
  if (depth > 16) return;
  const there = new Set([...to.insts.values()].map((i) => i.copyOf || ''));
  for (const inst of from.insts.values()) {
    if (inst.def === pic) continue;
    const src = m.def(inst.def);
    if (!src || src.mesh) { if (!there.has(inst.def)) { const id = m.place(to, inst.def, inst.m); Object.assign(to.insts.get(id), { ...inst, m: inst.m.slice() }); } continue; }
    if (src.kind === 'component') {   // a component stays the same component
      const same = [...to.insts.values()].some((i) => i.def === inst.def && i.m.join() === inst.m.join());
      if (!same) { const id = m.place(to, inst.def, inst.m); Object.assign(to.insts.get(id), { ...inst, m: inst.m.slice() }); }
      continue;
    }
    const nd = m.newDef('group', src.name);
    copyDrawing(m, src, pic, nd, depth + 1);
    const id = m.place(to, nd.id, inst.m);
    Object.assign(to.insts.get(id), { ...inst, def: nd.id, m: inst.m.slice() });
  }
}

/** Take the person's drawing out of a frame group; the picture stays (inside model.change). */
export function clearDrawing(m, def, pic) {
  def.faces.clear(); def.edges.clear(); def.verts.clear(); def.splines.clear();
  if (def._ek) def._ek.clear();
  for (const [iid, i] of def.insts) if (i.def !== pic) def.insts.delete(iid);
  m.purge();
}

/**
 * Constant frame rate for a video from delays that differ: the step is the largest that fits them all (not under 20 ms,
 * 50 a second), each frame repeated to its place in time. → { fps, counts, seconds }
 */
export function videoPlan(delays) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const step = Math.max(20, delays.reduce((a, d) => gcd(a, Math.round(d / 10) * 10), 0) || 100);
  let t = 0, done = 0;
  const counts = delays.map((d) => { t += d; const k = Math.max(1, Math.round(t / step) - done); done += k; return k; });
  return { fps: 1000 / step, counts, seconds: (done * step) / 1000 };
}

/** Onion opacity of a frame `dist` away (1 = next to the current one): the strength, falling with distance. */
export const onionOpacity = (strength, dist) => Math.max(0.04, strength / dist);
