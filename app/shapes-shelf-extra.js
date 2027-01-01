/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-extra.js: the rest of the Shapes shelf (0.14 MW.445, lane 3). DOM-free, so bin/test-modelcraft.mjs runs it.
 *
 *   LETTERS, LETTER_SIZES            the letters A to Z and digits 0 to 9, and their two sizes (height, depth); the solids are made
 *                                    by text3d.js (the app loads the solid library), not here
 *   TAG_SIZES, TAG_SIDES, NAME_MAX   what can be typed for the name and logo on the Name tag starter model
 *   STARTERS                         five small starter models, each a list of parts [{shape, sizes, at:[x,y,z], rz}] built from the
 *                                    shelf's own recipes; metres, standing on z = 0, centred on x = 0, y = 0
 *   startParts(id)                   [{shape, solid, m}] the parts of a starter model with their placing matrices (column-major 4x4)
 *   startSolid(id)                   the parts of a starter model as one solid {pts, faces} (its picture)
 *   hull2(points)                    the convex outline of 2D points, counter-clockwise (the picture of a kept shape)
 *   MINE_KEY, MINE_MAX               the browser store of My shapes, and how many it keeps
 *   loadMine(storage)                the kept shapes [{id, name, clip, pic}] (damaged or foreign entries dropped, never thrown)
 *   keepMine(storage, name, clip, pic) -> {ok, list, id} | {ok:false, error:code}   codes: emptyName, noClip, tooBig, full, store
 *   renameMine(storage, id, name)    -> {ok, list} | {ok:false, error}
 *   deleteMine(storage, id)          -> {ok, list}   (also takes the shape off the Recently used list)
 *   RECENT_KEY, RECENT_MAX           the browser store of Recently used, and how many it keeps (0.15 MW.837)
 *   loadRecent(storage)              the things placed last, newest first: [{kind: shape|letter|starter|mine, id, sizes?}] (sizes for
 *                                    shapes and letters; unknown or damaged entries, sizes and keys are dropped, never thrown)
 *   noteRecent(storage, kind, id, sizes) -> {ok, list} | {ok:false, error:unknown|store, list}   puts a placing at the front
 *   clearRecent(storage)             -> {ok, list} | {ok:false, error:store, list}
 *                                    When the store cannot be written the list is kept in memory for this visit.
 *   HIDDEN_KEY                       the browser store of the tabs a person does not want to see (ids of the shelf's tabs)
 *   loadHiddenTabs(storage, all)     -> the hidden tab ids, in the order of `all` (anything else in the store is dropped; a list that
 *                                    would hide every tab, a damaged value or a blocked store reads as nothing hidden)
 *   saveHiddenTabs(storage, list, all) -> true, or false when the store cannot be written or the list would hide every tab
 *
 * Errors are codes; the panel words them through the lang files.
 */
import { STUD_IDS } from './shapes-shelf-stud.js';
import { SHAPES, makeShape, defaultSizes, clampSizes, shapeSizes } from './shapes-shelf.js';

export const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
export const LETTER_SIZES = [
  { k: 'height', def: 0.3, min: 0.001, max: 1000 },
  { k: 'depth', def: 0.05, min: 0.001, max: 1000 },
];

/* ---------- the name tag's own sizes (0.15 MW.751; the logo and the layout are in shapes-shelf-nametag.js) ---------- */

export const TAG_SIZES = [
  { k: 'letter', def: 0.01, min: 0.002, max: 0.1 },
  { k: 'raise', def: 0.001, min: 0.0002, max: 0.02 },
  { k: 'logoHeight', def: 0.012, min: 0.002, max: 0.2 },
];
export const TAG_SIDES = ['left', 'right', 'above'];
export const NAME_MAX = 40;

/* ---------- starter models ---------- */

const part = (shape, sizes, at = [0, 0, 0], rz = 0) => ({ shape, sizes, at, rz });
export const STARTERS = [
  // a name plate with a hole to hang it by
  { id: 'nameTag', parts: [
    part('roundedRect', { width: 0.09, height: 0.05, corner: 0.2, thickness: 0.003 }, [0, -0.025, 0]),
    part('ring', { size: 0.016, wall: 0.4, thickness: 0.003 }, [-0.054, 0, 0]),
  ] },
  // a ring, a chain loop and a small tag
  { id: 'keyRing', parts: [
    part('ring', { size: 0.03, wall: 0.12, thickness: 0.003 }, [0, 0, 0]),
    part('ring', { size: 0.014, wall: 0.3, thickness: 0.003 }, [0.0225, 0, 0]),
    part('roundedRect', { width: 0.035, height: 0.02, corner: 0.3, thickness: 0.003 }, [0.047, -0.01, 0]),
  ] },
  // a base, a lip at the front and a leaning back
  { id: 'phoneStand', parts: [
    part('box', { width: 0.09, depth: 0.08, height: 0.008 }, [0, 0, 0]),
    part('box', { width: 0.09, depth: 0.008, height: 0.022 }, [0, -0.036, 0.008]),
    part('wedge', { width: 0.05, depth: 0.09, height: 0.075 }, [0.0, 0.03, 0.008], 90),
  ] },
  // four walls as one block, a gable roof, a door and two windows
  { id: 'smallHouse', parts: [
    part('box', { width: 4, depth: 3, height: 2.6 }, [0, 0, 0]),
    part('roof', { width: 4.4, length: 3.4, height: 1.4 }, [0, 0, 2.6], 90),
    part('box', { width: 0.9, depth: 0.1, height: 2 }, [-0.8, -1.5, 0]),
    part('box', { width: 0.8, depth: 0.1, height: 0.8 }, [1.0, -1.5, 1.0]),
    part('box', { width: 0.8, depth: 0.1, height: 0.8 }, [0, 1.5, 1.0]),
  ] },
  // a flower pot: a tapered body is a tube here, with a saucer and a rim
  { id: 'pot', parts: [
    part('cylinder', { radius: 0.11, height: 0.012 }, [0, 0, 0]),
    part('tube', { radius: 0.09, wall: 0.1, height: 0.14 }, [0, 0, 0.012]),
    part('ring', { size: 0.21, wall: 0.1, thickness: 0.02 }, [0, 0, 0.132]),
    part('cylinder', { radius: 0.08, height: 0.1 }, [0, 0, 0.012]),
  ] },
];

const rotZ = (deg, at) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, at[0], at[1], at[2], 1]; };
export function startParts(id) {
  const s = STARTERS.find((q) => q.id === id);
  if (!s) return null;
  return s.parts.map((p) => ({ shape: p.shape, solid: makeShape(p.shape, { ...defaultSizes(p.shape), ...clampSizes(p.shape, { ...defaultSizes(p.shape), ...p.sizes }) }), m: rotZ(p.rz, p.at) }));
}

/** One solid {pts, faces} from all the parts of a starter model (for its picture), or null. */
export function startSolid(id) {
  const parts = startParts(id);
  if (!parts) return null;
  const pts = [], faces = [];
  for (const { solid, m } of parts) {
    const base = pts.length;
    for (const [x, y, z] of solid.pts) pts.push([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]);
    for (const f of solid.faces) faces.push(f.map((i) => i + base));
  }
  return { pts, faces };
}

/* ---------- a picture of a kept shape ---------- */

/** The convex outline of 2D points [[x, y]] (Andrew's monotone chain), counter-clockwise; fewer than 3 distinct points are returned as they are. */
export function hull2(points) {
  const P = [...new Map(points.filter((q) => Number.isFinite(q[0]) && Number.isFinite(q[1])).map((q) => [q[0] + ',' + q[1], q])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (P.length < 3) return P;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of [...P].reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}

/* ---------- My shapes: the browser store ---------- */

export const MINE_KEY = 'cc-mc-my-shapes';
export const MINE_MAX = 60;
const MAX_BYTES = 1500000;   // one kept shape (its clip) may not be bigger than this
const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
const goodClip = (c) => !!c && typeof c === 'object' && c.format === 'modelcraft-clip' && c.version === 1 && !!c.top && Array.isArray(c.defs);
const goodPic = (p) => Array.isArray(p) && p.length <= 400 && p.every((q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite));

export function loadMine(storage) {
  let raw;
  try { raw = JSON.parse(storage?.getItem(MINE_KEY) || '[]'); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.filter((e) => e && typeof e.id === 'string' && /^s\d{1,12}$/.test(e.id) && !seen.has(e.id) && seen.add(e.id) && cleanName(e.name) && goodClip(e.clip))
    .slice(0, MINE_MAX).map((e) => ({ id: e.id, name: cleanName(e.name), clip: e.clip, pic: goodPic(e.pic) ? e.pic : [] }));
}
function save(storage, list) {
  try { storage.setItem(MINE_KEY, JSON.stringify(list)); return true; } catch { return false; }
}
const PICTURES_MAX = 500000;   // of which its pictures
/** Keep a shape. Pictures that are too much for the store are left out: their faces show a flat color, and the result says plain. */
export function keepMine(storage, name, clip, pic = []) {
  if (!clip?.images) return keepOne(storage, name, clip, pic);
  const { images, ...plain } = clip, r = JSON.stringify(images).length <= PICTURES_MAX ? keepOne(storage, name, clip, pic) : null;
  return r?.ok ? r : { ...keepOne(storage, name, plain, pic), plain: true };
}
function keepOne(storage, name, clip, pic) {
  const nm = cleanName(name);
  if (!nm) return { ok: false, error: 'emptyName' };
  if (!goodClip(clip)) return { ok: false, error: 'noClip' };
  if (JSON.stringify(clip).length > MAX_BYTES) return { ok: false, error: 'tooBig' };
  const list = loadMine(storage);
  if (list.length >= MINE_MAX) return { ok: false, error: 'full' };
  let n = 1;
  for (const e of list) n = Math.max(n, Number(e.id.slice(1)) + 1);
  const next = [...list, { id: 's' + n, name: nm, clip, pic: goodPic(pic) ? pic : [] }];
  if (!save(storage, next)) return { ok: false, error: 'store' };
  return { ok: true, list: next, id: 's' + n };
}
export function renameMine(storage, id, name) {
  const nm = cleanName(name);
  if (!nm) return { ok: false, error: 'emptyName' };
  const list = loadMine(storage);
  if (!list.some((e) => e.id === id)) return { ok: false, error: 'gone' };
  const next = list.map((e) => (e.id === id ? { ...e, name: nm } : e));
  return save(storage, next) ? { ok: true, list: next } : { ok: false, error: 'store' };
}
export function deleteMine(storage, id) {
  const next = loadMine(storage).filter((e) => e.id !== id);
  if (!save(storage, next)) return { ok: false, error: 'store' };
  forgetGone(storage);   // ids are used again, so a deleted shape must not stay on the Recently used list
  return { ok: true, list: next };
}

/* ---------- Recently used (0.15 MW.837): what was placed last ---------- */

export const RECENT_KEY = 'cc-mc-recent-shapes';
export const RECENT_MAX = 12;
const RECENT_CHARS = 20000;       // a longer value is not ours
const unsaved = new Map();        // storage -> the list, while the store could not be written

/** The sizes of `params` that are numbers inside their limits; nothing else is carried over. */
function goodSizes(params, sizes) {
  const out = {};
  if (!sizes || typeof sizes !== 'object') return out;
  for (const p of params) {
    const v = Object.hasOwn(sizes, p.k) ? sizes[p.k] : undefined;
    if (Number.isFinite(v) && v >= p.min && v <= p.max && (!(p.int || p.choices) || Number.isInteger(v))) out[p.k] = v;
  }
  return out;
}
/** One entry made clean, or null. `mine` = the ids of the kept shapes. */
function cleanRecent(e, mine) {
  if (!e || typeof e !== 'object' || typeof e.id !== 'string') return null;
  const { kind, id } = e;
  if (kind === 'shape') return SHAPES.some((s) => s.id === id) ? { kind, id, sizes: goodSizes(shapeSizes(id), e.sizes) } : null;
  if (kind === 'letter') return LETTERS.includes(id) ? { kind, id, sizes: goodSizes(LETTER_SIZES, e.sizes) } : null;
  if (kind === 'starter') return STARTERS.some((s) => s.id === id) ? { kind, id } : null;
  if (kind === 'mine') return mine.has(id) ? { kind, id } : null;
  return null;
}
export function loadRecent(storage) {
  let raw = unsaved.get(storage);
  if (!raw) {
    try {
      const text = storage?.getItem(RECENT_KEY);
      raw = text && text.length <= RECENT_CHARS ? JSON.parse(text) : [];
    } catch { return []; }
  }
  if (!Array.isArray(raw)) return [];
  const mine = new Set(loadMine(storage).map((e) => e.id)), seen = new Set(), out = [];
  for (const e of raw) {
    const c = cleanRecent(e, mine), key = c && c.kind + ':' + c.id;
    if (!c || seen.has(key)) continue;
    seen.add(key);
    out.push(c);
    if (out.length === RECENT_MAX) break;
  }
  return out;
}
function saveRecent(storage, list) {
  try {
    if (list.length) storage.setItem(RECENT_KEY, JSON.stringify(list)); else storage.removeItem(RECENT_KEY);
    unsaved.delete(storage);
    return { ok: true, list };
  } catch {
    unsaved.set(storage, list);
    return { ok: false, error: 'store', list };
  }
}
export function noteRecent(storage, kind, id, sizes) {
  const entry = cleanRecent({ kind, id, sizes }, new Set(loadMine(storage).map((e) => e.id)));
  const old = loadRecent(storage);
  if (!entry) return { ok: false, error: 'unknown', list: old };
  return saveRecent(storage, [entry, ...old.filter((e) => e.kind !== kind || e.id !== id)].slice(0, RECENT_MAX));
}
export const clearRecent = (storage) => saveRecent(storage, []);
/** Writes the list back without what is no longer there; nothing is written when nothing was remembered. */
function forgetGone(storage) {
  let any = unsaved.has(storage);
  try { any = any || !!storage.getItem(RECENT_KEY); } catch { /* cannot be read: nothing to take off */ }
  if (any) saveRecent(storage, loadRecent(storage));
}

/* ---------- Which tabs the shelf shows ---------- */

export const HIDDEN_KEY = 'cc-mc-hidden-tabs';
const hiddenAmong = (list, all) => all.filter((id) => list.includes(id));
export function loadHiddenTabs(storage, all) {
  let raw;
  try {
    const text = storage?.getItem(HIDDEN_KEY);
    raw = text && text.length <= 2000 ? JSON.parse(text) : [];
  } catch { return []; }
  if (!Array.isArray(raw)) return [];
  const list = hiddenAmong(raw, all);
  return list.length < all.length ? list : [];
}
export function saveHiddenTabs(storage, list, all) {
  const clean = hiddenAmong(list, all);
  if (clean.length >= all.length) return false;
  try {
    if (clean.length) storage.setItem(HIDDEN_KEY, JSON.stringify(clean)); else storage.removeItem(HIDDEN_KEY);
    return true;
  } catch { return false; }
}

/* ---------- 0.16 MW.1691: the fit new studded bricks start with, kept in this browser ---------- */

export const STUD_FIT_KEY = 'cc-mc-stud-fit';
/** The sizes a new shape starts with: the usual ones, a studded brick with the kept fit. */
export function startSizes(id, storage) {
  const sizes = defaultSizes(id);
  if (!STUD_IDS.includes(id)) return sizes;
  let v = NaN;
  try { v = parseFloat(storage?.getItem(STUD_FIT_KEY)); } catch { /* the store cannot be read: the usual fit */ }
  return Number.isFinite(v) ? clampSizes(id, { ...sizes, fit: v }) : sizes;
}
export function keepStudFit(storage, fit) { try { storage.setItem(STUD_FIT_KEY, String(fit)); return true; } catch { return false; } }
export function forgetStudFit(storage) { try { storage.removeItem(STUD_FIT_KEY); } catch { /* nothing was kept */ } }
