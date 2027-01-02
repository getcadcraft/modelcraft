/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stretch-solid.js — Stretch (0.15 MW.893): a closed solid made longer or shorter between two cut planes square to an axis.
 * DOM-free: the maths (stretchTris) works on triangles in metres and runs in Node; stretchOp puts the result in the model in
 * one undo step. The cutting is done by manifold-3d (vendored, Apache-2.0), loaded the first time a solid tool runs.
 *
 *   stretchTris(M, tris, {axis, at0, at1, length, fill}) → {ok: true, tris, stats} | {ok: false, code}
 *     axis    unit vector (any direction); at0 < at1 are places along it, measured from the model's zero (dot(point, axis))
 *     length  the new distance between the two cuts (0 or more; 0 joins the two ends)
 *     fill    'extend'  the section at the first cut is drawn out over the new length (the slice is dropped);
 *             'plain'   the same shape, for taking a texture or pattern out of the slice: the length is left as it is unless set;
 *             'repeat'  the slice is copied end to end n = floor(length ÷ slice length) times and the rest (less than one slice)
 *                       is drawn out from the section at the far end of the copies, so the plain part sits next to the end that moves.
 *                       Refused ('sections') when the two cut sections are not the same outline within 2 µm.
 *     stats   {repeats, rest, slice, move, volume, faces}. Codes: 'planes', 'length', 'fill', 'section', 'sections', 'pieces', 'open', 'empty'.
 *   sectionMatch(M, man, z0, z1) → {same, area0, area1, diff}   the two sections of a manifold at heights z0 and z1
 *   stretchOp(M, model, path, iid, opts) → {iid, volume, faces, closed, stats}   the solid takes the place, name, colour and tag of iid
 *   axisFrame(axis) → {u, v, a}    a right-handed frame whose third vector is the axis (exact for the red, green and blue axes)
 *
 * Pieces: the solid is cut at both planes into start, slice and end. The end is moved by length − (at1 − at0). Everything is
 * joined again by manifold's union, which handles faces that only touch; the result must be one closed piece or it is refused.
 */
import { t } from './i18n.js';
import { defTris, toManifold, trisOf, smoothIds, painted, isSolid } from './solids.js';
import { solidBodies, carryPaint, movePaint } from './solid-paint.js';
import { overlay } from './solid-union.js';
import { solidInfo } from './model.js';
import { translation, mmul } from './vec.js';

const DELTAS = [1e-7, 3e-8, 3e-7, 1e-8, 2e-7];   // how far a piece reaches into its neighbour (0.1 µm, under the 1 µm grid); the next one is tried when the grid rounding leaves an open edge
const EPS = 2e-6;   // two cut sections count as the same outline when they differ by less than this (twice the 1 µm grid)

export function axisFrame(axis) {
  const l = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const a = axis.map((x) => x / l);
  for (let k = 0; k < 3; k++) {
    if (Math.abs(Math.abs(a[k]) - 1) < 1e-12) {   // red, green or blue: exact numbers, a turn of the letters
      const s = a[k] > 0 ? 1 : -1, i = (k + 1) % 3, j = (k + 2) % 3, u = [0, 0, 0], v = [0, 0, 0], z = [0, 0, 0];
      z[k] = s;
      if (s > 0) { u[i] = 1; v[j] = 1; } else { u[j] = 1; v[i] = 1; }   // u × v = z either way
      return { u, v, a: z };
    }
  }
  const h = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  let u = cr(h, a); const ul = Math.hypot(...u); u = u.map((x) => x / ul);
  return { u, v: cr(a, u), a };
}

const perimeter = (cs) => { let p = 0; for (const poly of cs.toPolygons()) for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; p += Math.hypot(a[0] - b[0], a[1] - b[1]); } return p; };

/** Do the sections of `man` at heights z0 and z1 have the same outline (to EPS)? */
export function sectionMatch(M, man, z0, z1) {
  const a = man.slice(z0), b = man.slice(z1);
  try {
    const area0 = a.area(), area1 = b.area();
    if (!(area0 > 0) || !(area1 > 0)) return { same: false, area0, area1, diff: Infinity };
    const both = M.CrossSection.intersection([a, b]);
    const diff = area0 + area1 - 2 * both.area();
    both.delete?.();
    return { same: diff <= EPS * Math.max(perimeter(a), perimeter(b)) + 1e-12, area0, area1, diff };
  } finally { a.delete?.(); b.delete?.(); }
}

/** One closed piece? Manifold's own count of loose bodies. */
const pieces = (man) => { const parts = man.decompose(); const n = parts.length; for (const p of parts) p.delete?.(); return n; };

/** Every edge of the triangles used once each way (a closed, consistently turned surface)? */
export function isClosed(tris) {
  const key = (p) => Math.round(p[0] * 1e6) + ',' + Math.round(p[1] * 1e6) + ',' + Math.round(p[2] * 1e6), e = new Map();
  for (const [a, b, c] of tris) for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = key(p) + '>' + key(q); e.set(k, (e.get(k) || 0) + 1); }
  for (const [k, n] of e) { const [p, q] = k.split('>'); if (n !== 1 || e.get(q + '>' + p) !== 1) return false; }
  return true;
}

export function stretchTris(M, tris, opts = {}) {
  let r = null;
  for (const delta of DELTAS) {
    r = build(M, tris, opts, delta);
    if (!r.ok && r.code !== 'open-edge') return r;
    if (r.ok) return r;
  }
  return { ok: false, code: 'pieces' };
}

function build(M, tris, opts, DELTA) {
  const { fill = 'extend' } = opts;
  const frame = axisFrame(opts.axis || [0, 0, 1]);
  const { u, v, a } = frame;
  const { at0, at1 } = opts;
  if (!(at0 < at1) || !Number.isFinite(at0) || !Number.isFinite(at1)) return { ok: false, code: 'planes' };
  const sl = at1 - at0;
  const length = opts.length === undefined || opts.length === null ? sl : opts.length;
  if (!Number.isFinite(length) || length < 0) return { ok: false, code: 'length' };
  if (!['extend', 'repeat', 'plain'].includes(fill)) return { ok: false, code: 'fill' };
  // the middle of the box in the new frame keeps the 32-bit vertices exact enough
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const tri of tris) for (const p of tri) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const o = lo.map((x, k) => (x + hi[k]) / 2);
  const dot = (p, w) => p[0] * w[0] + p[1] * w[1] + p[2] * w[2];
  const zo = dot(o, a);
  const local = tris.map((tri) => tri.map((p) => { const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; return [dot(q, u), dot(q, v), dot(q, a)]; }));
  local.ids = tris.ids;
  const z0 = at0 - zo, z1 = at1 - zo;
  const made = [];
  const track = (m) => { made.push(m); return m; };
  try {
    let whole;
    try { whole = track(toManifold(M, local, [0, 0, 0], t('app.solid.a_solid'))); } catch { return { ok: false, code: 'open' }; }
    // Pieces that only touch face to face do not join (the cut faces come back a hair off their planes), so every piece reaches DELTA
    // past its forward cut, into the next one; what lies in that overlap is the solid's own material, so nothing is added.
    const between = (lo, hi) => {
      let m = whole;
      if (lo !== null) m = track(m.trimByPlane([0, 0, 1], lo));
      if (hi !== null) m = track(m.trimByPlane([0, 0, -1], -hi));
      return m;
    };
    const start = between(null, z0 + DELTA), end = between(z1 - DELTA, null);
    const slice = fill === 'repeat' ? between(z0, z1 + DELTA) : null;
    if (start.isEmpty() || end.isEmpty() || between(null, z0).isEmpty() || between(z1, null).isEmpty()) return { ok: false, code: 'planes' };
    const move = length - sl;
    const shift = (m, dz) => track(m.translate([0, 0, dz]));
    // the section at a cut, drawn out from z0' to z1' (a plain bar of that section)
    const drawn = (zCut, from, to) => {
      const cs = track(whole.slice(zCut));
      if (!(cs.area() > 0) || !(to > from)) return null;
      return shift(track(cs.extrude(to - from)), from);
    };
    const parts = [start];
    let repeats = 0, rest = length;
    if (fill === 'repeat') {
      const m = sectionMatch(M, whole, z0, z1);
      if (!m.same) return { ok: false, code: 'sections', stats: { diff: m.diff } };
      repeats = Math.floor(length / sl + 1e-9);
      rest = Math.max(0, length - repeats * sl);
      if (rest < 1e-7) rest = 0;
      for (let k = 0; k < repeats; k++) parts.push(shift(slice, k * sl));
      if (rest > 0) { const plain = drawn(z1, z0 + repeats * sl, z0 + length + DELTA); if (!plain) return { ok: false, code: 'section' }; parts.push(plain); }
    } else if (length > 0) {
      const plain = drawn(z0, z0, z0 + length + DELTA);
      if (!plain) return { ok: false, code: 'section' };
      parts.push(plain);
    }
    parts.push(move === 0 ? end : shift(end, move));
    const r = track(parts.length > 1 ? M.Manifold.union(parts) : parts[0]);
if (r.status() !== 'NoError' || r.isEmpty()) return { ok: false, code: 'pieces' };
    if (pieces(r) !== 1) return { ok: false, code: 'pieces' };
    // back to the model's frame, on the 1 µm grid
    const polys = trisOf(r, [0, 0, 0]);
    const out = polys.map((tri) => tri.map((p) => [o[0] + u[0] * p[0] + v[0] * p[1] + a[0] * p[2], o[1] + u[1] * p[0] + v[1] * p[1] + a[1] * p[2], o[2] + u[2] * p[0] + v[2] * p[1] + a[2] * p[2]]
      .map((x) => Math.round(x * 1e6) / 1e6)));
    // the hair overlaps round to the same grid point: triangles that fall in on themselves are dropped
    const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
    const kept = out.filter(([p, q, w]) => !same(p, q) && !same(q, w) && !same(p, w));
    out.length = 0; out.push(...kept);
    if (!isClosed(out)) return { ok: false, code: 'open-edge' };
    return { ok: true, tris: out, stats: { repeats, rest, slice: sl, move, length, volume: r.volume(), faces: out.length } };
  } finally { for (const m of made) { try { m.delete?.(); } catch { /* already gone */ } } }
}

/**
 * MW.1741: where along the axis a drawn section takes its paint from the solid as it was: just before the cut (the second
 * one for the rest of repeated slices), or just after it where the solid starts there. 20 µm off it, so that a line of
 * paint on the cut itself gives the same side all round.
 */
function paintCut(bodies, opts) {
  const { a } = axisFrame(opts.axis || [0, 0, 1]), { at0, at1, fill = 'extend' } = opts;
  if (fill === 'repeat') return at1 - 2e-5;
  const before = (p) => p[0] * a[0] + p[1] * a[1] + p[2] * a[2] < at0 - 2e-5;
  return bodies.some((b) => b.tris.some((tri) => tri.some(before))) ? at0 - 2e-5 : at0 + 2e-5;
}

/**
 * MW.1741: the paint of the stretched solid's triangles, from the solid as it was (`bodies`). The start stays, the end has
 * moved along the axis, and between them a slice is repeated or a section drawn out; a picture moves with its part.
 */
function stretchPaint(tris, bodies, opts, stats) {
  const { a } = axisFrame(opts.axis || [0, 0, 1]), { at0, at1, fill = 'extend' } = opts, { length, slice, move, repeats } = stats;
  const back = (c, d, more = {}) => ({ p: [c[0] - a[0] * d, c[1] - a[1] * d, c[2] - a[2] * d], ...more });
  const moved = (c, d) => back(c, d, { move: translation(a.map((x) => x * d)) });
  const cut = paintCut(bodies, opts);
  return carryPaint(tris, bodies, {
    where: (c) => {
      const s = c[0] * a[0] + c[1] * a[1] + c[2] * a[2];
      if (s <= at0 + 1e-6) return { p: c };
      if (s >= at0 + length - 1e-6) return moved(c, move);
      if (fill === 'repeat' && s < at0 + repeats * slice) return moved(c, Math.floor((s - at0) / slice) * slice);
      return back(c, s - cut, { axis: a });   // a drawn section: the paint round the cut
    },
  });
}

/**
 * MW.1741: a drawn section takes the paint round its cut, so its triangles are first cut along the lines where that paint
 * changes. → {tris, ids}: the triangles with their numbers, as they were or cut up.
 */
function stripes(tris, ids, bodies, opts, stats) {
  const { a } = axisFrame(opts.axis || [0, 0, 1]), { at0, at1, fill = 'extend' } = opts, { length, slice, repeats } = stats;
  const from = at0 + (fill === 'repeat' ? repeats * slice : 0), to = at0 + length;
  if (!(to - from > 1e-6)) return { tris, ids };
  const along = (p) => p[0] * a[0] + p[1] * a[1] + p[2] * a[2], at = (p, s) => p.map((x, k) => x + a[k] * (s - along(p)));
  const cut = paintCut(bodies, opts), section = fill === 'repeat' ? at1 : at0;
  // the lines the painted faces cross the cut on, those of one paint on one line joined
  const lines = new Map();
  for (const b of bodies) b.tris.forEach((tri, i) => {
    if (!b.paint[i]) return;
    const c = tri.map((p) => along(p) - cut);
    let ends = [0, 1, 2].flatMap((k) => { const j = (k + 1) % 3; return (c[k] < 0) !== (c[j] < 0) ? [tri[k].map((x, q) => x + (tri[j][q] - x) * (c[k] / (c[k] - c[j])))] : []; });
    if (ends.length !== 2) return;
    // on a face that slants to the axis, the line is carried up it to where the section itself is
    const [u, v] = [1, 2].map((k) => tri[k].map((x, q) => x - tri[0][q]));
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], lean = along(normal);
    const flat = normal.map((x, k) => x - a[k] * lean), size = flat.reduce((sum, x) => sum + x * x, 0);
    if (size > 0) ends = ends.map((p) => p.map((x, k) => x + (a[k] - (flat[k] * lean) / size) * (section - cut)));
    let d = ends[1].map((x, k) => x - ends[0][k]);
    const l = Math.hypot(...d);
    if (!(l > 1e-6)) return;
    d = d.map((x) => x / l);
    if (d.find((x) => Math.abs(x) > 1e-4) < 0) d = d.map((x) => -x);
    const s = ends.map((p) => p[0] * d[0] + p[1] * d[1] + p[2] * d[2]), foot = ends[0].map((x, k) => x - d[k] * s[0]);
    const key = b.paint[i] + ':' + d.map((x) => Math.round(x * 1e4)).join() + ':' + foot.map((x) => Math.round(x * 1e4)).join();
    if (!lines.has(key)) lines.set(key, { paint: b.paint[i], d, foot, spans: [] });
    lines.get(key).spans.push([Math.min(...s), Math.max(...s)]);
  });
  const strips = [], paint = [];
  for (const line of lines.values()) {
    const spans = line.spans.sort((x, y) => x[0] - y[0]).reduce((out, [u, v]) => {
      const last = out.at(-1);
      if (last && u <= last[1] + 1e-5) last[1] = Math.max(last[1], v); else out.push([u, v]);
      return out;
    }, []);
    for (const [u, v] of spans) {
      const [p, q] = [u, v].map((s) => line.foot.map((x, k) => x + line.d[k] * s));
      const [p0, q0, p1, q1] = [at(p, from), at(q, from), at(p, to), at(q, to)];
      // either way round, whichever way the section faces
      strips.push([p0, q0, q1, p1], [p0, p1, q1, q0]);
      paint.push(line.paint, line.paint);
    }
  }
  // the ends of the section: the faces across the axis where the slice starts and ends, the end's where it has moved to
  for (const b of bodies) b.tris.forEach((tri, i) => {
    if (!b.paint[i]) return;
    for (const [s, d] of [[at0, 0], [at1, stats.move]]) if (tri.every((p) => Math.abs(along(p) - s) < 1e-5)) {
      const moved = tri.map((p) => at(p, s + d));
      strips.push(moved, [moved[0], moved[2], moved[1]]);
      paint.push(b.paint[i], b.paint[i]);
    }
  });
  const r = overlay(tris, tris.map(() => undefined), { tris: strips, paint });
  return r ? { tris: r.tris, ids: r.from.map((i) => ids[i]) } : { tris, ids };
}

/** Put the stretched solid in the place of placement iid of the open context: one undo step, same name, colour and tag. */
export function stretchOp(M, model, path, iid, opts = {}) {
  const ctx = model.context(path);
  if (!ctx) throw new Error(t('app.solid.gone'));
  const def = ctx.def, inst = def.insts.get(iid);
  const nameOf = model.def(inst?.def)?.name || t('app.solid.a_solid');
  if (!inst || !isSolid(model, def, iid)) throw new Error(t('app.solid.open', { name: nameOf }));
  const r = opts.result || stretchTris(M, defTris(model, model.def(inst.def), inst.m), opts);
  if (!r.ok) { const e = new Error(t('sx3.err.' + r.code, { name: nameOf })); e.code = r.code; throw e; }
  const whole = smoothIds(r.tris, 1);
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const tri of r.tris) for (const p of tri) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const o = lo.map((x, k) => Math.round((x + hi[k]) / 2 * 1e6) / 1e6);
  let newIid;
  model.change(t('sx3.undo'), (m) => {
    const d = m.context(path).def, old = d.insts.get(iid);
    const into = translation(o.map((v) => -v));   // the new group's origin is at o
    const bodies = solidBodies(m, m.def(old.def), old.m, null, into, null, false, old.color);   // pictures placed as the new faces are
    const color = inst.color && movePaint(inst.color, mmul(into, inst.m));   // a picture on the whole solid stays where it was
    const { tris: polys, ids } = stripes(r.tris, whole.ids, bodies, opts, r.stats);
    const sides = new Set(whole.flat);
    const placed = (tris, numbers) => {
      const out = tris.map((tri) => tri.map((p) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]]));
      return Object.assign(out, { ids: numbers, sides, paint: stretchPaint(tris, bodies, opts, r.stats) || undefined });
    };
    const rel = placed(polys, ids);
    if (polys !== r.tris) rel.uncut = placed(r.tris, whole.ids);   // for where the lines of paint open the solid
    const keepName = old && m.def(old.def)?.name;
    d.insts.delete(iid);
    m.purge?.();
    const taken = keepName && [...m.defs.values()].some((x) => x.name === keepName);
    const nd = painted(m, rel, keepName && !taken ? keepName : m.uniqueName((keepName || nameOf).replace(/\s*#\d+$/, '')), color);
    newIid = m.place(d, nd.id, translation(o));
    const ni = d.insts.get(newIid);
    if (color) ni.color = color;
    if (inst.tag) ni.tag = inst.tag;
    m.purge?.();
  });
  const info = solidInfo(model.def(model.context(path).def.insts.get(newIid).def));
  return { iid: newIid, faces: info.faces, volume: Math.abs(info.volume), closed: info.closed, stats: r.stats };
}
