/* SPDX-License-Identifier: Apache-2.0 */
/**
 * anim/retarget.js — move an animation from one rig to another (MW.596, session `anim`): the sums, DOM-free, so Node tests
 * and the page use the same ones. Our own method: the rest-pose-difference retarget done in world (mesh) space.
 *
 *   boneKey(name) → {key, side}       a bone's name made plain: case, `_ . - :` and spaces, camel case, a rig prefix, the side
 *                                     (L / R / left / right, front or back, `.L` `_l`), and common synonyms (hips = pelvis,
 *                                     spine1 = chest, upperarm = arm, …); side is 'l' | 'r' | ''
 *   matchBones(srcRig, dstRig) → {pairs: [{src, dst}], unmatchedSrc: [id], unmatchedDst: [id]}   (bone ids)
 *   retargetProps(srcRig, dstRig, srcProps, pairs, {fps, times?, ratio?}) → {props, ratio, times}   property tracks on the target
 *   retargetAction(anim, actionId, srcRigId, dstRigId, pairs, {name}) → {anim, action, error?}   a new action (and a clip of it
 *     at its first key) on the target rig; `anim` comes back unchanged with `error` ('full' | 'none' | 'rig') when it can't be made
 *   rigsInAction(anim, actionId) → [rig ids with tracks in the action]
 *
 * The sums. For a source bone, D = (its posed world rotation) × (its rest world rotation)⁻¹, the turn it has made in the mesh's
 * axes with its parents' turns in it. The target bone gets the same D, so the two skeletons move the same way in the world
 * whatever their rest poses: its own pose rotation is L = Rr⁻¹ · Dp⁻¹ · D · Rr (Rr = its rest rotation, Dp = the turn its parent
 * already has; a bone with no pair has L = 0 and turns with its parent). A bone the source moves by location (the hips) gets the
 * source's own offset in world axes — what the bone moved from where its parents put it — scaled by the ratio of the two rigs' hip
 * heights (the rest height of the first paired bone with no paired parent), then taken into the target bone's own frame.
 */
import { valueAt, decompose, compose, eulerToQuat, quatToEuler, emptyAnim, putKeys, addClip, LIMITS } from '../render/anim.js';
import { restMatrices, poseMatrices, order, mul, inv } from './rig.js';

// ---- names ----
const SIDE = { l: 'l', left: 'l', lft: 'l', r: 'r', right: 'r', rgt: 'r' };
const SYN = {
  pelvis: 'hips', hip: 'hips', hips: 'hips', root: 'root',
  spine: 'spine', spine1: 'spine1', spine01: 'spine1', chest: 'spine1', spine2: 'spine2', spine02: 'spine2', upperchest: 'spine2', upchest: 'spine2',
  arm: 'upperarm', uparm: 'upperarm', upperarm: 'upperarm', forearm: 'forearm', lowerarm: 'forearm', loarm: 'forearm', hand: 'hand', wrist: 'hand',
  clavicle: 'shoulder', collar: 'shoulder', shoulder: 'shoulder',
  thigh: 'thigh', upleg: 'thigh', upperleg: 'thigh', calf: 'calf', shin: 'calf', lowerleg: 'calf', loleg: 'calf', foot: 'foot', ankle: 'foot',
  toe: 'toe', toes: 'toe', toebase: 'toe', ball: 'toe', head: 'head', neck: 'neck',
};
const PREFIX = /^(?:mixamorig|bip\d*|bone|def|deform|org|j|jnt|joint)(?=[^a-z]|$)/;
/** Plain form of a bone name; see the header. */
export function boneKey(name) {
  let s = String(name || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  s = s.replace(/[^a-z0-9]+/g, ' ').trim();
  let toks = s ? s.split(' ') : [];
  while (toks.length > 1 && PREFIX.test(toks[0]) && toks[0].length <= 9) toks.shift();
  let side = '';
  const sideAt = (i) => { if (SIDE[toks[i]] && toks.length > 1) { side = SIDE[toks[i]]; toks.splice(i, 1); return true; } return false; };
  if (!sideAt(0)) sideAt(toks.length - 1) || (() => {   // `.L.001`: a side before a trailing number
    const i = toks.findIndex((x) => SIDE[x]);
    if (i > 0 && toks.slice(i + 1).every((x) => /^\d+$/.test(x))) sideAt(i);
  })();
  // a number glued to a word, or standing after it: spine 01 → spine1 (leading zeros dropped)
  const out = [];
  for (const x of toks) {
    if (/^\d+$/.test(x) && out.length) out[out.length - 1] += String(Number(x)); else out.push(x.replace(/^([a-z]+)0+(\d)/, '$1$2'));
  }
  let key = out.join('');
  key = SYN[key] || key;
  // 'upper' + 'arm' style words that were separate tokens joined above are covered by the table
  return { key, side };
}
/** Pair bones by plain name and side; each bone is used once. */
export function matchBones(srcRig, dstRig) {
  const src = (srcRig?.bones || []).map((b) => ({ id: b.id, ...boneKey(b.name || b.id) }));
  const dst = (dstRig?.bones || []).map((b) => ({ id: b.id, ...boneKey(b.name || b.id) }));
  const used = new Set(), pairs = [];
  const take = (s, f) => { const d = dst.find((x) => !used.has(x.id) && f(x)); if (d) { used.add(d.id); pairs.push({ src: s.id, dst: d.id }); return true; } return false; };
  const left = [];
  for (const s of src) if (!take(s, (d) => d.key === s.key && d.side === s.side)) left.push(s);
  const still = [];
  for (const s of left) if (!take(s, (d) => d.key === s.key && !d.side && !s.side)) still.push(s);
  return { pairs, unmatchedSrc: still.map((s) => s.id), unmatchedDst: dst.filter((d) => !used.has(d.id)).map((d) => d.id) };
}

// ---- quaternions [x, y, z, w] ----
const qm = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const qc = (a) => [-a[0], -a[1], -a[2], a[3]];
const QI = [0, 0, 0, 1];
const rotOf = (m) => decompose(m).q;
function rotate(q, v) {
  const [x, y, z, w] = q, ux = y * v[2] - z * v[1], uy = z * v[0] - x * v[2], uz = x * v[1] - y * v[0];
  return [v[0] + 2 * (w * ux + y * uz - z * uy), v[1] + 2 * (w * uy + z * ux - x * uz), v[2] + 2 * (w * uz + x * uy - y * ux)];
}

const trackMap = (props, rigId) => {
  const m = new Map(), pre = 'bone:' + rigId + '/';
  for (const p of props || []) if (p.target.startsWith(pre) && p.keys?.length) { const b = p.target.slice(pre.length); if (!m.has(b)) m.set(b, {}); m.get(b)[p.prop] = p; }
  return m;
};
export function rigsInAction(anim, actionId) {
  const act = (anim.actions || []).find((x) => x.id === actionId);
  const ids = new Set();
  for (const p of act?.props || []) { const m = /^bone:([A-Za-z0-9_-]+)\//.exec(p.target); if (m && (anim.rigs || []).some((r) => r.id === m[1])) ids.add(m[1]); }
  return [...ids];
}
const depthOf = (rig, id) => { const by = new Map(rig.bones.map((b) => [b.id, b])); let d = 0, b = by.get(id); while (b && b.parent && d < 300) { b = by.get(b.parent); d++; } return d; };

export function retargetProps(srcRig, dstRig, srcProps, pairs, { fps = 30, times, ratio } = {}) {
  const tracks = trackMap(srcProps, srcRig.id);
  const pairBy = new Map(pairs.map((p) => [p.dst, p.src]));
  const srcRest = restMatrices(srcRig), dstRest = restMatrices(dstRig);
  const srcBy = new Map(srcRig.bones.map((b) => [b.id, b])), dstBy = new Map(dstRig.bones.map((b) => [b.id, b]));
  const ts = times || [...new Set([...tracks.values()].flatMap((o) => Object.values(o).flatMap((p) => p.keys.map((k) => k.t))))].sort((a, b) => a - b);
  // hip heights → the root travel ratio
  if (!Number.isFinite(ratio)) {
    const ok = pairs.filter((p) => srcBy.has(p.src) && dstBy.has(p.dst));
    const isRoot = (p) => { let b = dstBy.get(p.dst), n = 0; while (b && b.parent && n++ < 300) { b = dstBy.get(b.parent); if (b && pairBy.has(b.id)) return false; } return true; };
    const roots = ok.filter(isRoot).sort((a, b) => depthOf(dstRig, a.dst) - depthOf(dstRig, b.dst));
    const r0 = roots[0], hs = r0 ? Math.abs(srcBy.get(r0.src).head[2]) : 0, hd = r0 ? Math.abs(dstBy.get(r0.dst).head[2]) : 0;
    ratio = hs > 1e-6 && hd > 1e-6 ? hd / hs : 1;
  }
  const srcOrder = order(srcRig), dstOrder = order(dstRig);
  const outRot = new Map(), outLoc = new Map(), lastRot = new Map();
  const moves = new Set([...pairBy].filter(([, s]) => tracks.get(s)?.location).map(([d]) => d));
  for (const t of ts) {
    // source pose at t
    const poseOf = (id) => {
      const o = tracks.get(id) || {}, base = srcRig.pose?.[id] || {};
      return { location: o.location ? valueAt(o.location, t) : base.location || [0, 0, 0], rotation: o.rotation ? valueAt(o.rotation, t) : base.rotation || [0, 0, 0], scale: o.scale ? valueAt(o.scale, t) : base.scale || [1, 1, 1] };
    };
    const sp = poseMatrices(srcRig, poseOf);
    const Ds = new Map(), sOwn = new Map();   // turn in world axes; a bone's own offset in world axes
    for (const b of srcOrder) {
      Ds.set(b.id, qm(rotOf(sp.world.get(b.id)), qc(rotOf(srcRest.get(b.id)))));
      const R = srcRest.get(b.id);
      const P = b.parent && sp.world.has(b.parent) ? mul(sp.world.get(b.parent), mul(inv(srcRest.get(b.parent)), R)) : R;
      const o = sp.world.get(b.id);
      sOwn.set(b.id, [o[12] - P[12], o[13] - P[13], o[14] - P[14]]);
    }
    // target, parents first
    const Dt = new Map(), world = new Map();
    for (const b of dstOrder) {
      const R = dstRest.get(b.id), par = b.parent && world.has(b.parent) ? b.parent : '';
      const Dp = par ? Dt.get(par) : QI, Rr = rotOf(R);
      const P = par ? mul(world.get(par), mul(inv(dstRest.get(par)), R)) : R;
      let loc = [0, 0, 0], rotE = [0, 0, 0];
      const s = pairBy.get(b.id);
      if (s && srcBy.has(s)) {
        const D = Ds.get(s);
        const L = qm(qc(Rr), qm(qc(Dp), qm(D, Rr)));
        const near = lastRot.get(b.id);
        rotE = quatToEuler(L, near);
        lastRot.set(b.id, rotE);
        Dt.set(b.id, D);
        if (moves.has(b.id)) { const o = sOwn.get(s); loc = rotate(qc(rotOf(P)), [o[0] * ratio, o[1] * ratio, o[2] * ratio]); }
      } else Dt.set(b.id, Dp);
      const local = compose({ t: loc, q: eulerToQuat(rotE), s: [1, 1, 1] });
      world.set(b.id, mul(P, local));
      if (s && srcBy.has(s)) {
        (outRot.get(b.id) || outRot.set(b.id, []).get(b.id)).push({ t, v: rotE, ease: 'smooth' });
        if (moves.has(b.id)) (outLoc.get(b.id) || outLoc.set(b.id, []).get(b.id)).push({ t, v: loc, ease: 'smooth' });
      }
    }
  }
  let a = emptyAnim(Math.max(0.5, ts[ts.length - 1] || 0.5), fps);
  for (const b of dstOrder) {
    if (outRot.has(b.id)) a = putKeys(a, 'bone:' + dstRig.id + '/' + b.id, 'rotation', outRot.get(b.id));
    if (outLoc.has(b.id)) a = putKeys(a, 'bone:' + dstRig.id + '/' + b.id, 'location', outLoc.get(b.id));
  }
  return { props: a.props || [], ratio, times: ts };
}

export function retargetAction(anim, actionId, srcRigId, dstRigId, pairs, { name } = {}) {
  const act = (anim.actions || []).find((x) => x.id === actionId);
  const sr = (anim.rigs || []).find((r) => r.id === srcRigId), dr = (anim.rigs || []).find((r) => r.id === dstRigId);
  if (!act || !sr || !dr) return { anim, error: 'rig' };
  if ((anim.actions || []).length >= LIMITS.actions || (anim.clips || []).length >= LIMITS.clips) return { anim, error: 'full' };
  const r = retargetProps(sr, dr, act.props, pairs, { fps: anim.fps });
  if (!r.props.length) return { anim, error: 'none' };
  const a = JSON.parse(JSON.stringify(anim));
  a.actions = a.actions || [];
  let n = 1; while (a.actions.some((x) => x.id === 'a' + n)) n++;
  const na = { id: 'a' + n, name: String(name || (act.name + ' → ' + dr.name)).slice(0, 80), objects: [], props: r.props };
  a.actions.push(na);
  const withClip = addClip(a, na.id, r.times[0] || 0);
  return { anim: withClip, action: na.id, ratio: r.ratio };
}
