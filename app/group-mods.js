/* SPDX-License-Identifier: Apache-2.0 */
/**
 * group-mods.js — the modifier stack of a group or component (0.8 GH.2, session model-08; GitHub modelcraft#4, draft PR #5 by its
 * author, whose design — a recipe on a derived definition that holds placements of the source — this follows). DOM-free.
 *
 * ONE stack: the items are the mesh stack's (mesh/modifiers.js: {type, on, view, render, name, params}, the same MODS registry,
 * cleaner and panel). A mesh evaluates them into a new mesh; a group evaluates them into placements of its source:
 *   scale  {factors: [x, y, z]}                          about the source's origin, in its own red, green, blue axes
 *   array  {count, mode 'linear', rel, abs}              copy i at i × (rel × the result's size so far + abs)
 *   array  {count, mode 'radial', axis, angle, fill, center}   0.14 MW.212: copy i turned i × the step about the source's own
 *                                                        red, green or blue axis through `center` (source coordinates).
 *                                                        fill: the copies share `angle` (a whole turn does not repeat the
 *                                                        first); not fill: `angle` is the step from one copy to the next
 *   boolean {op: union|difference|intersect, target}   0.14 MW.514 (group-bool.js): cuts, joins or intersects with another group; the stack's definition then
 *                                                        holds the computed result as faces. Needs manifold-3d loaded (solids.js).
 *   mirror {x, y, z}                                    0.14 MW.514: each ticked axis adds the mirror image of everything so far across the plane
 *                                                        through the source's origin that is square to that red, green or blue axis
 *                                                        (a placement with a negative determinant: the kernel turns the faces out again)
 * Each item acts on the result of the ones above it, so Array then Scale spaces the copies by the scaled step, and Scale then
 * Array by the unscaled one. A group takes these two for now; the other types need real geometry (bend and taper in the
 * follow-ups) or mirrored placements. Copies along a curve are not built for groups.
 *
 * The data (kernel: model.js isStacked): `def.mods = {src: 'dNN', ops: [item…]}` on a derived component definition; its insts
 * are the source placed by the enabled items. Source edits therefore show with no re-evaluation. Only a change to the stack
 * (here) re-places, inside the caller's model.change, so it is one undo step. Save, undo, copy, paste and Make unique carry the
 * stack (the kernel); Purge keeps the source; stretching and the stack cannot share a definition yet.
 *
 *   GROUP_TYPES, MAX_COPIES, MAX_ITEMS
 *   cleanGroupOps(list) → items kept (untrusted; other types and curve arrays dropped)
 *   radialStep(params) → degrees from one copy to the next
 *   copyArray(instM, {turn | move, n, divide}) → the array item that repeats a Move or Rotate copy, or null (MW.212)
 *   cleanGroup({src, ops}) → {src, ops} | null        the model's hook (MESH_HOOKS.cleanGroup): null when the stack would make too many copies
 *   groupMatrices(ops, box) → [matrix …]               the placements (box = {min, max} of the source, any), throws a plain Error
 *   canModify(def) · stackBox(model, srcDef)
 *   modifierDef(model, src, ops) → the new derived definition       call inside model.change; then point the placement at it
 *   setModifiers(model, def, ops)                                    call inside model.change
 */
import { cleanMods, newMod } from './mesh/modifiers.js';
import { ident, mmul, translation, rotation, invert, det3, apply, applyDir, norm, mul, len } from './vec.js';
import { isStacked } from './model.js';
import { t } from './i18n.js';

export const GROUP_TYPES = ['scale', 'array', 'mirror', 'boolean'];   // 0.14 MW.514: boolean (computed geometry, group-bool.js)   // 0.14 MW.514: mirror (placements with a negative determinant)
export const MAX_COPIES = 1000;
export const MAX_ITEMS = 32;
const ok = (x) => Number.isFinite(x) && Math.abs(x) < 1e7;
const bad = (key = 'app.gmod.bad_stack') => { throw new Error(t(key)); };
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const wholeTurn = (deg) => Math.abs(deg) > 1 && Math.abs(deg / 360 - Math.round(deg / 360)) < 1e-9;
const point = (x) => (Array.isArray(x) && x.length === 3 && x.every((y) => typeof y === 'number' && Number.isFinite(y) && Math.abs(y) < 1e6) ? x.slice() : [0, 0, 0]);

/** Items from anything: only scale and the linear or radial array, each as the mesh stack cleans it (a radial one keeps `center` and `fill` besides). */
export function cleanGroupOps(list) {
  const items = (Array.isArray(list) ? list : []).filter((m) => m && GROUP_TYPES.includes(m.type) && !(m.type === 'array' && m.params && m.params.mode && m.params.mode !== 'linear' && m.params.mode !== 'radial')).slice(0, MAX_ITEMS);
  return cleanMods(items).map((m, i) => {
    if (m.type === 'mirror') return { ...m, params: { x: m.params.x, y: m.params.y, z: m.params.z, merge: false, dist: m.params.dist } };
    if (m.type !== 'array') return m;
    const params = { ...m.params, merge: false, curve: '' };
    if (params.mode === 'radial') Object.assign(params, { fill: items[i].params.fill !== false, center: point(items[i].params.center) });
    return { ...m, params };
  });
}

/** Degrees from one copy of a radial array to the next. */
export const radialStep = (p) => (p.fill === false ? p.angle : p.angle / (wholeTurn(p.angle) ? p.count : Math.max(1, p.count - 1)));

/** How many copies the enabled items make (1 = just the source). */
export const copyCount = (ops) => ops.reduce((n, m) => (m.on && m.type === 'array' ? n * m.params.count : m.on && m.type === 'mirror' ? n * 2 ** ['x', 'y', 'z'].filter((k) => m.params[k]).length : n), 1);

/** The model's hook for a file or clipboard stack: null (the stack is dropped, the placements stay) when it is not sound. */
export function cleanGroup(m) {
  if (!m || typeof m.src !== 'string' || !Array.isArray(m.ops)) return null;
  const ops = cleanGroupOps(m.ops);
  if (ops.length !== m.ops.length || copyCount(ops) > MAX_COPIES) return null;
  return { src: m.src, ops };
}

const cornersOf = (b) => [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => [i ? b.max[0] : b.min[0], j ? b.max[1] : b.min[1], k ? b.max[2] : b.min[2]])));

/** The placements of the source for these items: matrices (column-major 4×4), first = the original. */
export function groupMatrices(ops, box) {
  let ms = [ident()];
  for (const op of ops) {
    if (!op.on) continue;
    const p = op.params;
    if (op.type === 'boolean') continue;   // 0.14 MW.514: not a placement: group-bool.js cuts, and the definition then holds the result
    if (op.type === 'scale') {
      const S = ident(); [S[0], S[5], S[10]] = p.factors;
      ms = ms.map((m) => mmul(S, m));
    } else if (op.type === 'mirror') {
      for (const [k, axis] of [['x', 0], ['y', 5], ['z', 10]]) {
        if (!p[k]) continue;
        if (ms.length * 2 > MAX_COPIES) bad();
        const F = ident(); F[axis] = -1;   // exact: the reflection is a sign, so the mirrored copy is the original's coordinates negated, not a rounded rotation
        ms = ms.concat(ms.map((m) => mmul(F, m)));
      }
    } else if (op.type === 'array' && p.mode === 'radial') {
      if (ms.length * p.count > MAX_COPIES) bad();
      const step = (radialStep(p) * Math.PI) / 180, next = [];
      for (let i = 0; i < p.count; i++) { const R = rotation(AXES[p.axis], step * i, p.center); for (const m of ms) next.push(mmul(R, m)); }
      ms = next;
    } else if (op.type === 'array') {
      if (ms.length * p.count > MAX_COPIES) bad();
      // the step is a fraction of the size of everything so far (the mesh stack's rule), plus the extra step
      let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      if (box) for (const m of ms) for (const c of cornersOf(box)) { const q = apply(m, c); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i]); hi[i] = Math.max(hi[i], q[i]); } }
      else { lo = [0, 0, 0]; hi = [0, 0, 0]; }
      const step = [0, 1, 2].map((i) => (hi[i] - lo[i]) * p.rel[i] + p.abs[i]);
      const next = [];
      for (let i = 0; i < p.count; i++) for (const m of ms) next.push(mmul(translation(step.map((x) => x * i)), m));
      ms = next;
    } else bad();
    if (ms.some((m) => !m.every(ok) || Math.abs(det3(m)) < 0.999e-12)) bad();   // collapsed (a turned copy has zeros on the diagonal: the determinant says it); a mirror image has a negative one and is fine
  }
  return ms;
}

/** A plain group or component that can start a stack: not the model, a mesh object, a stack or a stretched copy. */
export function canModify(def) {
  return !!def && def.kind !== 'root' && def.kind !== 'mesh' && !def.mesh && !isStacked(def) && !def.dyn && !(Array.isArray(def.mods) && def.mods.length);
}

/** The box of the source in its own axes, or null when it is empty. */
export function stackBox(model, srcDef) {
  const b = model.bbox(srcDef, ident());
  return b || null;
}

function checked(ops) {
  const clean = cleanGroupOps(ops);
  if (clean.length !== (ops || []).length) bad();
  if (copyCount(clean) > MAX_COPIES) bad();
  return clean;
}

export function setModifiers(model, def, ops) {
  if (!isStacked(def) || def.dyn) bad('m3d.model.mods_source_only');
  const src = model.def(def.mods.src);
  if (!src || src === def || isStacked(src) || src.dyn || src.mesh) bad('m3d.model.mods_source_only');
  const items = checked(ops);
  const matrices = groupMatrices(items, stackBox(model, src));   // throws before anything changes
  def.insts.clear();
  def.next = 1;
  for (const m of matrices) model.place(def, src.id, m);
  def.mods = { src: src.id, ops: items };
  def.boolFresh = true;   // 0.14 MW.514: a change the user just made: a Boolean that cannot be worked out refuses it (group-bool.js)
}

export function modifierDef(model, src, ops) {
  if (!canModify(src)) bad('m3d.model.mods_source_only');
  const out = model.newDef('component', model.uniqueName(src.name.replace(/#\d+$/, '')));
  out.mods = { src: src.id, ops: [] };
  setModifiers(model, out, ops);
  return out;
}

/**
 * 0.14 MW.212: the array item that makes what `n` typed after a Move or Rotate copy would make, for the placement `instM` (in
 * the open group): `move` = the first copy's offset, or `turn` = {axis, angle (radians), center}, both in the open group's
 * coordinates; `divide` = "/n" (the n copies share the first copy's distance or angle) rather than "nx". The original counts,
 * so count = n + 1. Null when the stack cannot say it: a turn about a line that is not one of the source's own axes, or a
 * placement scaled unevenly across the turn.
 */
export function copyArray(instM, { turn = null, move = null, n, divide = false }) {
  const inv = invert(instM);
  if (!inv || !(n >= 1)) return null;
  const tidy = (x) => (Math.abs(x) < 1e-12 ? 0 : Number(x.toPrecision(15)));
  const fits = (v) => v.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6);
  const params = { ...newMod('array').params, count: n + 1 };
  if (move) {
    const abs = applyDir(inv, divide ? mul(move, 1 / n) : move).map(tidy);
    if (!fits(abs)) return null;
    Object.assign(params, { mode: 'linear', rel: [0, 0, 0], abs });
  } else {
    const u = norm(applyDir(inv, turn.axis));
    const k = [0, 1, 2].find((i) => Math.abs(u[i]) > 1 - 1e-9);
    if (k === undefined) return null;
    const deg = Number(((turn.angle * 180 / Math.PI) * Math.sign(u[k]) * Math.sign(det3(instM))).toPrecision(14));
    const fill = divide && !wholeTurn(deg);
    const angle = divide && !fill ? deg / n : deg;
    const center = apply(inv, turn.center).map(tidy), axis = 'xyz'[k];
    if (!fits(center) || !(Math.abs(angle) <= 3600)) return null;
    const want = mmul(inv, mmul(rotation(turn.axis, turn.angle, turn.center), instM));
    const got = rotation(AXES[axis], (deg * Math.PI) / 180, center);
    if (want.some((v, i) => Math.abs(v - got[i]) > 1e-7 * (1 + len(center)))) return null;
    Object.assign(params, { mode: 'radial', axis, angle, fill, center });
  }
  return { ...newMod('array'), params };
}

export { newMod };
