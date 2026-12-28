/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * surface.js — cc-kernel-smlib: SMLib's free-form surface calls (bind/bind_surface.cpp).
 *
 *   feature('surfaceSolid', null, { faces: [face] })   a solid bounded by the faces (sewn by SMLib; open = refused)
 *   feature('screw', null, { profile, base, axis, pitch, turns, leftHanded?, endScale?, tol? })
 *                                                     a planar profile screwed about an axis (endScale: its distance from the
 *                                                     axis grows linearly to that factor)
 *   faceCurves(face) → [curve]         the boundary curves of one face (to build the faces next to it on)
 *   helix({ base, axis, x, height, radius, radius2?, turns, leftHanded?, tol? }) → curve
 *   interpolate(points) → curve        SMLib's cubic through the points (the caller knows how near that is to what was meant)
 *
 *   face: { kind: 'bspline', degU, degV, knotsU, knotsV, cps: [[[x,y,z]]], w?, domain?: [u0,u1,v0,v1] } · { kind: 'ruled', a, b }
 *         · { kind: 'coons', curves: [c0, c1, d0, d1] } · { kind: 'planar', loops: [[curve]] } · { kind: 'extrude', curve, vector }
 *         · { kind: 'revolve', curve, base, axis, angle }
 *   curve: as curves.js writes them.
 */
import { nativeCurve, frame } from './curves.js';

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const isVec = (p) => Array.isArray(p) && p.length === 3 && p.every(isNum);

export function nativeFace(f, bad) {
  const curve = (c) => nativeCurve(c) || (() => { throw bad('curve'); })();
  if (!f || typeof f !== 'object') throw bad('faces');
  const k = f.kind;
  if (k === 'bspline') return { ...f, k };
  if (k === 'ruled') return { k, a: curve(f.a), b: curve(f.b) };
  if (k === 'coons') { if (!Array.isArray(f.curves) || f.curves.length !== 4) throw bad('curves'); return { k, curves: f.curves.map(curve) }; }
  if (k === 'planar') { if (!Array.isArray(f.loops) || !f.loops.every(Array.isArray)) throw bad('loops'); return { k, loops: f.loops.map((l) => l.map(curve)) }; }
  if (k === 'extrude') { if (!isVec(f.vector)) throw bad('vector'); return { k, curve: curve(f.curve), vector: f.vector }; }
  if (k === 'revolve') { if (!isVec(f.base) || !isVec(f.axis) || !isNum(f.angle)) throw bad('revolve'); return { k, curve: curve(f.curve), base: f.base, axis: f.axis, angle: f.angle }; }
  throw bad('faces');
}

/** → the module's handle of the solid. */
export function surfaceFeature(call, bad, name, args, tag) {
  if (name === 'surfaceSolid') {
    if (!Array.isArray(args.faces) || !args.faces.length) throw bad('faces');
    return call('sew', args.faces.map((f) => nativeFace(f, bad)), tag).solid;
  }
  const { profile, base, axis, pitch, turns, leftHanded = false, endScale = 1, tol = 0 } = args;
  if (!(isNum(endScale) && endScale > 0)) throw bad('endScale');
  if (!Array.isArray(profile) || !profile.length) throw bad('profile');
  if (!isVec(base) || !isVec(axis)) throw bad('axis');
  if (!(isNum(pitch) && pitch > 0)) throw bad('pitch');
  if (!(isNum(turns) && turns > 0)) throw bad('turns');
  return call('screw', profile.map((c) => nativeCurve(c) || (() => { throw bad('profile'); })()), base, axis, pitch, turns, !leftHanded, endScale, tol, tag).solid;
}

export function surfaceMethods(call, bad) {
  return {
    faceCurves: (face) => call('faceCurves', nativeFace(face, bad)).curves,
    helix({ base = [0, 0, 0], axis = [0, 0, 1], x, height, radius, radius2 = radius, turns, leftHanded = false, tol = 1e-6 } = {}) {
      if (!isVec(base) || !isVec(axis)) throw bad('axis');
      if (![height, radius, radius2, turns].every(isNum)) throw bad('helix');
      const f = frame(axis); if (!f) throw bad('axis');
      return call('helix', base, x || f.x, axis, height, radius, radius2, turns, !leftHanded, tol).curve;
    },
    interpolate(points) { if (!Array.isArray(points) || !points.every(isVec)) throw bad('points'); return call('interpolate', points).curve; },
  };
}
