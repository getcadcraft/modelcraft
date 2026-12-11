/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-face.js (0.14 MW.473): an object's own frame. A group or component keeps its coordinates in its definition; a
 * placement carries the matrix from those coordinates to its parent. Giving the object a new frame F (a rigid matrix from
 * the new coordinates to the old) multiplies every coordinate of the definition by F inverse and every placement of it by F,
 * so each copy stays exactly where it was and only the box, the sizes and the grips (read from the definition) change.
 * Pure functions, no DOM; failures are Error objects whose `code` the app words (frame.*).
 */
import { norm, sub, mul, dot, cross, len, dist, mmul, invert, apply, applyDir, ident, EPS } from './vec.js';
import { faceNormal, isStacked } from './model.js';

const fail = (code) => { const e = new Error(code); e.code = code; return e; };

/** Rigid matrix with columns x, y, z (unit, square to each other) at origin o. */
export function frameMatrix(o, x, y, z) {
  return [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1];
}

/** The axes (x red, y green, z blue) of a flat face in def `def`: blue = its normal, red = its longest edge made square to it. */
export function faceAxes(def, fid) {
  const f = def.faces.get(fid);
  if (!f) throw fail('frame.no_face');
  const loop = f.loops[0].map((v) => def.verts.get(v));
  const n = norm(faceNormal(def, f));
  if (!len(n)) throw fail('frame.not_flat');
  for (const l of f.loops) for (const v of l) if (Math.abs(dot(sub(def.verts.get(v), loop[0]), n)) > 1e-6) throw fail('frame.not_flat');
  let best = 0, bl = -1;
  for (let i = 0; i < loop.length; i++) { const d = dist(loop[i], loop[(i + 1) % loop.length]); if (d > bl + 1e-12) { bl = d; best = i; } }
  const e0 = sub(loop[(best + 1) % loop.length], loop[best]);
  const e = sub(e0, mul(n, dot(e0, n)));
  if (len(e) < EPS) throw fail('frame.not_flat');
  const x = norm(e);
  return { x, y: cross(n, x), z: n };
}

/** The frame (origin at the lowest corner of the box in these axes) for axes {x, y, z} of def `def`; null when it holds nothing. */
export function frameFor(model, def, ax) {
  const bb = model.bbox(def);
  if (!bb) return null;
  let lo = [Infinity, Infinity, Infinity];
  model.walk((d, wm) => {
    let pts;
    if (d.mesh) { const S = d.shown, P = S.P; pts = []; for (let v = 0; v < S.nv; v++) if (!S.vertDead(v)) pts.push([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]); }
    else pts = [...d.verts.values()];
    for (const p of pts) { const q = apply(wm, p); lo = [Math.min(lo[0], dot(q, ax.x)), Math.min(lo[1], dot(q, ax.y)), Math.min(lo[2], dot(q, ax.z))]; }
  }, def);
  if (!Number.isFinite(lo[0])) return null;
  const o = [0, 1, 2].map((k) => ax.x[k] * lo[0] + ax.y[k] * lo[1] + ax.z[k] * lo[2]);
  return frameMatrix(o, ax.x, ax.y, ax.z);
}

/** The orthonormal turn of a placement matrix (its columns made square: Gram-Schmidt), for Reset frame. */
export function axesOfPlacement(m) {
  const x = norm(applyDir(m, [1, 0, 0]));
  let y = applyDir(m, [0, 1, 0]); y = norm(sub(y, mul(x, dot(y, x))));
  return { x, y, z: cross(x, y) };
}

/**
 * Re-base definition `defId` with frame F (new coordinates → old). Edits in place; call inside model.change. Every placement
 * of the definition anywhere in the model gets m·F, so nothing moves in the model.
 */
export function rebase(model, defId, F) {
  const def = model.defs.get(defId);
  if (!def || defId === 'root') throw fail('frame.no_object');
  if (def.mesh) throw fail('frame.mesh');
  if (isStacked(def) || def.dyn) throw fail('frame.stacked');
  const Fi = invert(F);
  if (!Fi) throw fail('frame.no_object');
  for (const [id, p] of def.verts) def.verts.set(id, apply(Fi, p));
  for (const sp of def.splines.values()) sp.pts = sp.pts.map((p) => apply(Fi, p));
  for (const inst of def.insts.values()) inst.m = mmul(Fi, inst.m);
  for (const d of model.defs.values()) for (const inst of d.insts.values()) if (inst.def === defId) inst.m = mmul(inst.m, F);
  def._ek = null;
  return true;
}

/** Align the frame of `defId` to axes {x, y, z} given in its own coordinates. */
export function alignFrameToAxes(model, defId, ax) {
  const def = model.defs.get(defId);
  if (!def) throw fail('frame.no_object');
  const F = frameFor(model, def, ax);
  if (!F) throw fail('frame.empty');
  return rebase(model, defId, F);
}

/** Align the frame of `defId` to face `fid` of that definition. */
export function alignFrameToFace(model, defId, fid) {
  const def = model.defs.get(defId);
  if (!def) throw fail('frame.no_object');
  const F = frameFor(model, def, faceAxes(def, fid));
  if (!F) throw fail('frame.empty');
  return rebase(model, defId, F);
}

/** Reset the frame of `defId` as seen from placement `inst`: level with the model (or its parent) axes, at the box's lowest corner. */
export function resetFrame(model, defId, inst) {
  const def = model.defs.get(defId);
  if (!def || !inst) throw fail('frame.no_object');
  const F = frameFor(model, def, axesOfPlacement(inst.m));
  if (!F) throw fail('frame.empty');
  return rebase(model, defId, F);
}
