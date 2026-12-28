/* SPDX-License-Identifier: Apache-2.0 */
/**
 * moves.js — cc-nurbs: control point moves kept on their surface (MW.1749). DOM-free.
 *
 *   item.moves = { base: { cvs, w }, list: [{ id, poles: [[i, j], …], dir: 'u'|'v'|'n'|'x'|'y'|'z', distance (mm) }] }
 *
 * `base` is the control net and the weights before the first kept move (a move changes no degree and no knot). The surface is always
 * the base with the moves made again in order, so a distance can be changed, or one move taken out, and the surface shaped again.
 * Any other change to the shape makes the list untrue: replace() (doc.js) drops it and tidy() drops one that no longer gives the
 * surface (the moves are then baked in). The move itself is tools.js movedNet, handed in as `movedNet` (tools.js imports this file).
 *
 * The id of a move is a mark that is never used twice: a host may keep an equation for its distance under it (PartCraft).
 */
import * as S from './surface.js';

export const MAX_MOVES = 200;
const DIRS = ['u', 'v', 'n', 'x', 'y', 'z'];
const ID_RE = /^[A-Za-z0-9]{1,40}$/;

let drawn = 0;
const newId = () => 'm' + Date.now().toString(36) + (drawn++ % 1296).toString(36).padStart(2, '0') + Math.floor(Math.random() * 1679616).toString(36).padStart(4, '0');

const isPoint = (p) => Array.isArray(p) && p.length === 3 && p.every((v) => typeof v === 'number' && Number.isFinite(v));
const isWeight = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const grid = (g, nu, nv, ok) => (Array.isArray(g) && g.length === nu && g.every((row) => Array.isArray(row) && row.length === nv && row.every(ok)) ? g : null);
const isPole = (p, nu, nv) => Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1]) && p[0] >= 0 && p[1] >= 0 && p[0] < nu && p[1] < nv;
const copyNet = (s) => ({ cvs: s.cvs.map((r) => r.map((p) => p.slice())), w: s.w ? s.w.map((r) => r.slice()) : null });

/** An untrusted record for surface `s` → a clean copy, or null when any part of it is not right (the surface stays as it is). */
export function clean(x, s) {
  if (!x || typeof x !== 'object' || !x.base || !Array.isArray(x.list) || !x.list.length || x.list.length > MAX_MOVES) return null;
  const nu = s.cvs.length, nv = s.cvs[0].length;
  const cvs = grid(x.base.cvs, nu, nv, isPoint);
  const w = x.base.w == null ? null : grid(x.base.w, nu, nv, isWeight);
  if (!cvs || (x.base.w != null && !w)) return null;
  const seen = new Set(), list = [];
  for (const m of x.list) {
    if (!m || typeof m.id !== 'string' || !ID_RE.test(m.id) || seen.has(m.id) || !DIRS.includes(m.dir)) return null;
    if (typeof m.distance !== 'number' || !Number.isFinite(m.distance) || Math.abs(m.distance) > 1e6) return null;
    if (!Array.isArray(m.poles) || !m.poles.length || m.poles.length > nu * nv || !m.poles.every((p) => isPole(p, nu, nv))) return null;
    seen.add(m.id);
    list.push({ id: m.id, poles: m.poles.map((p) => [p[0], p[1]]), dir: m.dir, distance: m.distance });
  }
  return { base: copyNet({ cvs, w }), list };
}

/** The base net of `item` with the moves of `list` made in order → { surface, failed: [ids of moves that have no direction now] }. */
export function replay(item, movedNet, list = item.moves.list) {
  let s = { ...item.surface, ...copyNet(item.moves.base) };
  const failed = [];
  for (const m of list) {
    try { s = movedNet(s, m.poles, m.dir, m.distance).surface; } catch (e) { if (!e || typeof e.code !== 'string') throw e; failed.push(m.id); }
  }
  return { surface: s, failed };
}

const weight = (w, i, j) => (w ? w[i][j] : 1);   // cleanSurface leaves out weights that are all 1

/** Does the list still give the surface it is kept on? */
export function holds(item, movedNet) {
  const a = item.surface, b = item.moves.base;
  if (b.cvs.length !== a.cvs.length || b.cvs[0].length !== a.cvs[0].length) return false;
  if (a.cvs.some((r, i) => r.some((_, j) => weight(b.w, i, j) !== weight(a.w, i, j)))) return false;
  const r = replay(item, movedNet);
  if (r.failed.length) return false;
  const tol = 1e-9 * Math.max(1, S.size(a));
  return r.surface.cvs.every((row, i) => row.every((p, j) => Math.hypot(p[0] - a.cvs[i][j][0], p[1] - a.cvs[i][j][1], p[2] - a.cvs[i][j][2]) <= tol));
}

const checked = new WeakSet();   // items already known to hold (an item is never changed in place)
const without = (it) => { const c = { ...it }; delete c.moves; return c; };

/**
 * Drop every list that is no longer true of its surface: the shape was changed another way, the surface became a face of a solid
 * (a face moves only with its solid), or two surfaces carry the same list (a copy). → { doc, baked: [the surfaces' names] }.
 */
export function tidy(doc, movedNet) {
  if (!doc.items.some((i) => i.moves)) return { doc, baked: [] };
  const faces = new Set((doc.solids || []).flatMap((b) => b.faces || [])), ids = new Set(), baked = [];
  const items = doc.items.map((it) => {
    if (!it.moves) return it;
    const copy = it.moves.list.some((m) => ids.has(m.id));
    const good = !copy && !faces.has(it.id) && (checked.has(it) || holds(it, movedNet));
    if (!good) { baked.push(it.name || it.id); return without(it); }
    checked.add(it);
    for (const m of it.moves.list) ids.add(m.id);
    return it;
  });
  return { doc: baked.length ? { ...doc, items } : doc, baked };
}

const put = (doc, id, next) => ({ ...doc, items: doc.items.map((i) => (i.id === id ? next : i)) });
const shaped = (it, list, movedNet) => {
  const r = replay(it, movedNet, list);
  const next = { ...it, surface: r.surface, moves: { base: it.moves.base, list } };
  if (!r.failed.length) checked.add(next);
  return { next, failed: r.failed };
};

/**
 * After a move of surface `id` was made: `before` is its item from before the move, `doc` the set with the moved surface. The list
 * from before (when it was true) gets the move at its end; past MAX_MOVES the oldest is baked into the base.
 */
export function record(doc, id, before, { poles, dir, distance }, movedNet) {
  const it = doc.items.find((i) => i.id === id);
  const had = before.moves && (checked.has(before) || holds(before, movedNet));
  if (had) checked.add(before);   // a drag asks about the same item at every step
  let base = had ? before.moves.base : copyNet(before.surface);
  const picked = [...new Map(poles.map((p) => [p[0] + ',' + p[1], [p[0], p[1]]])).values()];
  let list = [...(had ? before.moves.list : []), { id: newId(), poles: picked, dir, distance }];
  if (list.length > MAX_MOVES) {
    const [first, ...rest] = list;
    base = copyNet(movedNet({ ...before.surface, ...base }, first.poles, first.dir, first.distance).surface);
    list = rest;
  }
  const next = { ...it, moves: { base, list } };
  checked.add(next);   // the moved surface is this list made again: the same steps gave it
  return put(doc, id, next);
}

/** The item of a kept move, when the list is still true of it. A list that is not is baked in instead (`stale`). */
function keptItem(doc, id, moveId, movedNet) {
  const it = doc.items.find((i) => i.id === id);
  if (!it?.moves || !it.moves.list.some((m) => m.id === moveId)) return { error: { key: 'nurbs.err.no_item', vars: { id } } };
  if (!checked.has(it) && !holds(it, movedNet)) return { doc: bake(doc, id), stale: true };
  return { it };
}

/** Set the distance of kept move `moveId` and shape the surface again → { doc, stale? } | { error: { key, vars } } (nothing changed). */
export function setDistance(doc, id, moveId, distance, movedNet) {
  if (!Number.isFinite(distance) || Math.abs(distance) > 1e6) return { error: { key: 'nurbs.err.pole_value', vars: {} } };
  const k = keptItem(doc, id, moveId, movedNet);
  if (!k.it) return k;
  const r = shaped(k.it, k.it.moves.list.map((m) => (m.id === moveId ? { ...m, distance } : m)), movedNet);
  if (r.failed.length) return { error: { key: 'nurbs.err.kept_direction', vars: {} } };
  return { doc: put(doc, id, r.next) };
}

/** Take one kept move out and shape the surface again → { doc, stale? } | { error }. The last one gone, the surface is the base. */
export function remove(doc, id, moveId, movedNet) {
  const k = keptItem(doc, id, moveId, movedNet);
  if (!k.it) return k;
  const list = k.it.moves.list.filter((m) => m.id !== moveId);
  const r = shaped(k.it, list, movedNet);
  if (r.failed.length) return { error: { key: 'nurbs.err.kept_direction', vars: {} } };
  return { doc: put(doc, id, list.length ? r.next : without(r.next)) };
}

/** Keep the shape and forget the moves. */
export function bake(doc, id) {
  const it = doc.items.find((i) => i.id === id);
  return it?.moves ? put(doc, id, without(it)) : doc;
}
