/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * index.js — cc-kernel-smlib (0.12 KRN.1 phase 4, session `krn-phase4-smlib`): the `smlib` engine of the kernel contract
 * (docs/apps/kernel.md, CONTRACT 1). It wraps NVIDIA SMLib (Apache-2.0) built to WebAssembly by tools/kernel-smlib/build.sh
 * (public_html/assets/vendor/smlib/1.0.2/) for what our own JS engine does not do exactly: fillets with corner blends, chamfers,
 * shells, sweeps, lofts. DOM-free. It imports nothing by path from outside this folder and never loads the WebAssembly by itself:
 * the host hands it a loader, and nothing is fetched before `ready()` is called (an add-on brings this engine; no app imports it
 * by default).
 *
 *   createSmlibEngine({ load, nurbs?, id?, spare? }) → engine
 *     spare: true                    ready() loads a second instance and keeps it untouched: after a WebAssembly trap it takes over at
 *                                    the next call (see crashed()). Twice the module's memory; off by default.
 *     load:  () => Promise<module>   the set-up module, e.g. () => import(url).then((m) => m.default())
 *     nurbs: the host's cc-nurbs namespace (optional): with it a solid crosses to and from the `nurbs` engine as 'krn.nurbs'
 *
 * The engine (the contract's interface): id 'smlib', contract 1, loaded, ready(), caps, primitive, boolean, tessellate, measure,
 * faces, edges, toStep, fromStep (both refuse: krn.err.unsupported), exportSolid, importSolid, feature, dispose.
 *
 *   feature(name, solid, args, opts):
 *     'fillet'  { edges: [edge selector], radius, chain? }     round edges; edges that meet get a corner blend from the kernel
 *     'chamfer' { edges: [edge selector], distance, chain? }   the flat between the two contact lines of a ball of that radius
 *                                                              (on a 90° edge: `distance` back on each face)
 *               also { distance, distance2?, angle?, distanceEnd?, side? }: two distances, a distance and an angle (radians), or a
 *               distance running along the edge, on the face named `side` (blend.js: straight edges and circles only)
 *     'fillet'  also { edges, radii: [[fraction of the edge, radius]] }: a radius law with stops (blend.js)
 *     'fillet'  also { edges: [one], section: { rho } | { g2: true } | { controls: [[a, b]] }, distance, distance2?, side? }: a
 *               conic, curvature-continuous or given Bezier section instead of a circle (blend.js)
 *     'draft'   { faces: [face selector], pull, neutral, angle }  faces leaned about the neutral level (draft.js; bind_draft.cpp; wallDraft for whole
 *                wall loops, also with { parting: true })
 *     'extrude' also { taper }: the sides drafted (radians, > 0 inward), SMLib's own taper extrusion
 *     'shell'   { open: [face selector], thickness }           thickness > 0 inward, < 0 outward
 *     'offset'  { distance }  the whole solid grown (distance > 0) or shrunk (< 0) by distance, corners kept SHARP (the kernel's
 *                             shell with no opened face, then its offset faces alone built as a solid). Every face keeps its
 *                             name. Refused (causes offset_kernel, offset_faces, offset_cuts, offset_empty) when the kernel
 *                             cannot, a face would be lost or turned over, or the result comes nearer the source than distance.
 *     'offset'  { distance, sides: { axis: [x, y, z] } }  MW.1443: grown or shrunk sideways only, the height along axis kept:
 *                             every level section is the source's offset by distance (sides.js). Refused with causes
 *                             offset_sides_faces, _turned, _cuts, _fit, _whole, _empty (vars.face names the face)
 *     'extrude' { profile: [curve], direction, distance }      solid = null for the four that make a new solid
 *     'revolve' { profile: [curve], base, axis, angle }        angle in radians, 2π = a full turn
 *     'sweep'   { profile: [curve], path: [curve], frames?, tol? }  (frames, tol: a free-curve path, see sweepFree)
 *     'sweep'   { profile: [curve], path: [curve] }            path: lines and arcs head to tail in one plane (a corner is
 *                                                              mitred), starting at the centre of the profile's bounding box and
 *                                                              square to the profile there (the kernel carries the profile by
 *                                                              that centre; a result whose start is not the profile as given is
 *                                                              refused: cause sweep_anchor) — or ONE free curve (`nurbs`), of
 *                                                              which only the shape is used: the profile stays where it is
 *     'loft'    { sections: [[curve]], degree?, guides?: [curve] }  degree across the sections: 1 (default), 2 or 3. Two
 *                sections only: a segment may be a point { kind: 'point', p } (unequal corner counts), or guides run corner
 *                to corner and the walls are ruled between neighbouring guides (loftFaces)
 *     'sweepSolid' { motion }                                  everything `solid` passes through as it moves: motion =
 *                                                              { kind:'translate', vector } · { kind:'rotate', base, axis, angle }
 *                                                              · { kind:'screw', base, axis, pitch, turns, leftHanded? }
 *                                                              · { kind:'general', steps: [{ turn: { base, axis, angle: [a0, a1, a2] } }
 *                                                              | { slide: [v0, v1, v2] } | { path: { curve, up? } }] }, applied in
 *                                                              order over t in [0, 1] (motionSweep, polyMotion). The
 *                                                              result is verified against the swept set and refused if it fails
 *     'deleteFaces' { faces: [face selector] }                  the faces go and their neighbours run on to close the solid
 *     'moveFaces'   { faces, vector }                           faces (a hole, a step, an end) moved
 *     'offsetFaces' { faces, distance }                         distance > 0 = out of the solid
 *     'sew'         { faces: [{ surface: nurbs record } | { planar: [curve] } | { revolve: { curve, base, axis, angle } } |
 *                    { solid }] }                                solid = null; faces that close into one manifold solid
 *     'scale'       { factor | factors: [fx, fy, fz], center? }  a scaled copy
 *     (each is checked before it is handed out and refused otherwise; needs the module built with bind_edit/bind_geom)
 *     args.name names the feature: its faces are `<name>.…` (see "Face names").
 *   edge selector: an edge row's `index` · an edge row's `key` ('A|B' or 'A|B#1') · { faces: [nameA, nameB] } (every edge between
 *     them) · { at: [x, y, z] } (the nearest edge; refused when further than 1e-6 of the solid's size)
 *   face selector: a face row's `name` · its `index` · { at: [x, y, z] }
 *   curve: { kind: 'line', a, b } · { kind: 'arc', c, x, y, r, t0, t1 } (from angle t0 to t1 > t0, counter-clockwise about x × y)
 *     · { kind: 'circle', c, x, y, r } · { kind: 'ellipse', c, x, y, a, b, t0?, t1? } · { kind: 'nurbs', degree, knots, cps, w? }
 *     (see curves.js for helpers that write them)
 *
 * Face names (measured: docs/0.12-sessions/krn-phase4-smlib.md). A face keeps its name through every operation here; a face that
 * is split gives each piece the same name (rows then read `name`, `name#1`, …, ordered by position); merged faces keep one name.
 *   primitives: `<name>.xmin|xmax|ymin|ymax|zmin|zmax` (box), `.side`, `.start`, `.end` (cylinder, cone), `.surface` (sphere, torus)
 *   fillet / chamfer: `<name>.fillet:<A>|<B>` / `.chamfer:<A>|<B>` (A, B the two faces of the edge), `.corner:<A>|<B>|<C>`
 *   shell: the offset copy of face A is `<name>.inner:<A>` (`.outer:` when outward), the rim `<name>.rim:<A>` or `.rim#<k>`
 *   extrude / revolve: `.start`, `.end`, `.side:<i>` (curve i of the profile); sweep: `.start`, `.end`, `.side#<k>`;
 *   loft: `.start`, `.end`, `.side:<k>`
 *
 * `method` of a solid's Result says what the solid is MADE OF: 'exact' when every face is a plane, cylinder, cone, sphere or torus
 * and every edge between two faces a line, circle or ellipse; otherwise 'approximate' with `why: 'spline_geometry'`, `tol` = the
 * kernel's own tolerance and the counts `splineFaces`, `splineEdges`: SMLib then holds some face or edge as a spline it fitted,
 * which this engine cannot certify to 1e-9 (opts.require: 'exact' refuses such a result). The `volume`, `area` and `centroid`
 * beside it say how they were measured in `measured: { by: 'nurbs' | 'kernel', method, accuracy? }` (see caps.measure).
 *
 * 0.12 KRN.1 phase 3 (the hand-over gaps; convert.js says how). `exportSolid` writes 'krn.nurbs' also for a solid with spline
 * edges or free-form faces: the edges as cc-nurbs's FITTED curves, and beside `doc` what was measured — `fitted: { edges, dev, gap }`,
 * `freeFaces`, `measured` (cc-nurbs's own measure of what it was handed: 'exact' | 'surface' | 'approximate'). What cannot be
 * written is left out with `notes['krn.nurbs']` = a code: `edge_other`, `surface_other`, `seam`, `face_shape`, `pole`, `arc`,
 * `display_open`, `measure`, `edge_off_vertex` … `importSolid` of 'krn.nurbs' takes formula (ssi) edges, B-spline edges and
 * free-form faces; its Result then also says `fittedOnImport` (formula edges fitted on the way, with `fitDev`, mm: the solid is
 * 'approximate' here), `splineEdgesIn`, `freeFacesIn`, `seamCuts` (spline edges cut where they cross a seam) and `reframed`
 * (sphere faces offered on another frame of the same sphere after the kernel's trimming refused the first).
 *
 * 0.12 KRN.1 phase 3c:
 *   transform(solid, matrix, { suffix })   a rigid motion (the kernel's own transform) or a reflection (the solid's exact topology
 *       mirrored record by record and built again: analytic solids only); matrix = 16 numbers row by row; suffix is added to every
 *       face name. caps.transform 'exact'.
 *   feature('fillet', …, { radius, radius2 })   radius2: a round whose radius runs linearly from radius to radius2 along each edge
 *       (the kernel's variable-radius fillet; which end is the start is the kernel's own edge direction). The result holds spline
 *       faces: 'approximate'.
 *   feature('shell'): when the kernel refuses, the solid is built again with clear seams and shelled (Result `reseamed`; see there).
 *   Names of merged faces: the kernel keeps ONE name for faces that merge in a Boolean. This engine keeps the others beside it:
 *       a face row's `aka` lists every name the face absorbed (worked out after each Boolean from the names that went missing: a
 *       missing face whose own point now lies on a face of the same surface and facing answers to that face). `aka` crosses to and
 *       from the `nurbs` engine in 'krn.nurbs' and comes in with 'krn.smlib' / 'krn.topo' (faces[i].aka).
 *   importSolid also takes 'krn.topo' (lib/kernel shapes.js: the same shape as 'krn.smlib'); opts.seams: 'clear' (see feature 'shell').
 */
import { toRows, uniqueFaceNames } from './rows.js';
import { fromCcNurbs, toCcNurbs, exactMeasure, sphereFrames, sameSurface, movedTopology, Refused } from './convert.js';
import { sidesSolid, SidesRefused, meshCrossing } from './sides.js';
import { nativeCurve, sweepProfiles, sweepMiss, reversed, asRevolution } from './curves.js';
import { surfaceFeature, surfaceMethods } from './surface.js';
import { blendFeature } from './blend-feature.js';
import { draftFeature } from './draft.js';
import { roundAll, convexPlanes, planesCut } from './round-all.js';
import { acrossBlend, coneBlend } from './blend.js';
import { createOffsetOps } from './offset.js';
import * as SC from './scale.js';
import { hullOfPoints, hullOfCircles, minkowskiPoints } from './hull.js';

export const CONTRACT = 1;
export const VERSION = '0.12.0';
/** Relative accuracy asked of the kernel's integrals (volume, area, centroid). SMLib advises against asking below 1e-8; the K.1
 *  parts measured 1e-9 … 1e-16 at this setting (the gate table). Where its integration does not converge at the setting asked (a
 *  whole sphere: measured), the module loosens it ten-fold at a time down to 1e-6 and every measure says the accuracy it was
 *  computed at (`accuracy`). */
export const MEASURE_ACCURACY = 1e-9;
/** Default angle a curve or surface may turn within one tessellation step (radians): 15°, the setting SMLib's own KNOWN_ISSUES
 *  gives as the workaround for triangles wound inside out beside fillets. */
export const TESS_ANGLE = Math.PI / 12;
/** How near two integrals of one solid must come before the number is called verified (relative). */
export const MEASURE_AGREE = 5e-7;
/** Measure consensus (measureTwice): how close orientations must be to count as the same number, and how many must be. */
const CONSENSUS_AGREE = 1e-8, CONSENSUS = 4;
/** tolerance × area over volume above which a measure is also held against one with closer-fitted trim curves. */
const THIN_FIT = 1e-4;

export class KernelError extends Error {
  constructor(code, vars = {}) { super(code); this.name = 'KernelError'; this.code = code; this.vars = vars; }
}
const bad = (arg) => new KernelError('krn.err.args', { arg });
const unsupported = (cap) => new KernelError('krn.err.unsupported', { cap });
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const isVec = (p) => Array.isArray(p) && p.length === 3 && p.every(isNum);
const OPS = { union: 0, subtract: 1, intersect: 2 };
const FEATURES = ['fillet', 'chamfer', 'shell', 'offset', 'thicken', 'extrude', 'revolve', 'sweep', 'loft', 'draft', 'surfaceSolid', 'screw', 'sweepSolid', 'deleteFaces', 'moveFaces', 'offsetFaces', 'sew', 'scale', 'hull', 'minkowski'];
const PRIMS = ['box', 'cylinder', 'cone', 'sphere', 'torus'];

function capsOf(loaded, hasNurbs, hasHeal = false) {
  const exact = Object.fromEntries(PRIMS.map((k) => [k, 'exact']));
  return {
    loaded, async: false,
    primitives: exact,
    // a Boolean of analytic faces whose intersection is a line, circle or ellipse stays analytic; SMLib fits a spline to any other
    // intersection curve (crossing cylinders), and each Result says which it was
    surfaces: { plane: 'exact', cylinder: 'exact', cone: 'exact', sphere: 'exact', torus: 'exact', nurbs: 'approximate' },
    // measure. SMLib's own integral runs over its trimmed parametrisation: where an edge is not an iso-line of its face (an
    // ellipse on a cylinder) the 2-D trim curve is a spline fitted within the body's tolerance (1e-5 mm by default). Measured
    // against closed forms: 1e-16 … 1e-12 on planes and square-cut cylinders, 3e-8 on crossing cylinders, 2e-8 on a whole sphere:
    // 'approximate'. With cc-nurbs handed in, a solid of planes, cylinders, cones and spheres (and tori, once cc-nurbs has them)
    // with line, circle and ellipse edges is measured by cc-nurbs's exact line integrals over this engine's topology instead
    // (1e-16 on the same parts): 'exact' is then the best a measure can be here, and each call says which it was (`by`).
    boolean: 'exact', measure: hasNurbs ? 'exact' : 'approximate', tessellate: 'approximate', faces: 'exact', edges: 'exact',
    stepWrite: 'none', stepRead: 'none', transform: 'exact',
    // MW.1192: the kernel's own repair call, when the loaded build carries it ('none' otherwise: heal() then says krn.err.no_heal)
    heal: hasHeal ? 'exact' : 'none',
    features: FEATURES.slice(),
    exports: hasNurbs ? ['krn.smlib', 'krn.nurbs', 'mesh'] : ['krn.smlib', 'mesh'],
    imports: hasNurbs ? ['krn.smlib', 'krn.nurbs', 'krn.topo'] : ['krn.smlib', 'krn.topo'],
  };
}

/** The time one arrangement of sheets (bind_arrange.cpp) may take before it is given up and the next way is tried, ms. */
const ARRANGE_BUDGET_MS = 20000;

export function createSmlibEngine({ load, nurbs = null, id = 'smlib', spare = false, arrangeBudget = ARRANGE_BUDGET_MS } = {}) {
  if (typeof load !== 'function') throw bad('load');
  let M = null, loading = null, nextN = 1;
  let standby = null;         // opts.spare: a second instance nothing has been asked of
  let depth = 0;              // calls from outside in progress (the engine's own functions call each other)
  const solids = new Map();   // n → { h (the module's handle), name, topo, rows }

  const engine = {
    id, kernel: 'exact', contract: CONTRACT, loaded: false, caps: capsOf(false, !!nurbs),
    ready, primitive, sheet, boolean, tessellate, measure, faces, edges, toStep, fromStep, exportSolid, importSolid, feature, transform, heal, dispose,
    /** Not in the contract: how many solids the module holds (the leak check of the gate). */
    live: () => ({ handles: solids.size, native: M ? M.liveCount() : 0 }),
    /** Not in the contract: the exact topology of a solid as plain data (bind_topo.cpp's shape; what exportSolid writes). */
    topology: (solid) => topoOf(entry(solid)),
  };

  const shaped = (mod) => !!mod && typeof mod.box === 'function' && typeof mod.liveCount === 'function';
  function ready() {
    revive();
    if (M && (!spare || standby)) return Promise.resolve(engine);
    if (!loading) {
      const main = M ? Promise.resolve(M) : Promise.resolve().then(load);
      // the spare is loaded after the instance that works, and the engine is ready without it when it does not load
      const second = spare && !standby ? main.then(() => load()).then((mod) => (shaped(mod) ? mod : null), () => null) : Promise.resolve(standby);
      loading = Promise.all([main, second]).then(([mod, other]) => {
        if (!shaped(mod)) throw new KernelError('krn.err.failed', { cause: 'module_shape', vars: {} });
        for (const m of [mod, other]) if (m && typeof m.arrangeBudget === 'function') m.arrangeBudget(arrangeBudget > 0 ? arrangeBudget : 0);
        M = mod; standby = other && other !== mod ? other : null;
        engine.loaded = true; engine.caps = capsOf(true, !!nurbs, typeof mod.heal === 'function'); loading = null;
        return engine;
      }, (e) => { loading = null; throw e instanceof KernelError ? e : new KernelError('krn.err.failed', { cause: 'load', vars: { message: String((e && e.message) || e) } }); });
    }
    return loading;
  }
  /** After a trap, at the next call from outside: the spare instance (opts.spare) is the engine's instance, with nothing in it.
   *  Not while a call is still unwinding: what that call held are handles of the instance that is gone. */
  function revive() {
    if (M || !standby || depth) return;
    let alive = false;
    try { alive = standby.liveCount() === 0; } catch (_) { /* a spare that does not answer is no spare */ }
    const mod = standby; standby = null;
    if (!alive) return;
    M = mod; engine.loaded = true; engine.caps = capsOf(true, !!nurbs, typeof mod.heal === 'function');
  }

  // ---------------------------------------------------------------------------------------------- the module boundary

  /** A WebAssembly trap leaves the instance in an unknown state: everything it held is gone and the engine is not loaded any more
   *  (ready() loads a fresh one). With a spare instance standing by (opts.spare) the error says `recovered: true`: the operation
   *  is refused, every solid's handle is dead (krn.err.handle), and the engine works again at the very next call, on the spare. */
  function crashed(e) {
    M = null; solids.clear(); engine.loaded = false; engine.caps = capsOf(false, !!nurbs);
    return new KernelError('krn.err.failed', { cause: 'engine_crash', vars: { message: String((e && e.message) || e), recovered: !!standby } });
  }
  function refusal(r) {
    const cause = String(r.code || 'krn.err.kernel').replace(/^krn\.err\./, '');
    if (cause === 'handle') return new KernelError('krn.err.handle', {});
    if (/^(bad_|zero_vector|frame|no_curves|no_edges|loft_sections|bool_same|bool_op)/.test(cause)) return new KernelError('krn.err.args', { arg: r.where || cause, cause });
    return new KernelError('krn.err.failed', { cause, vars: { status: r.status || 0, where: r.where || '', trace: r.trace || [] } });
  }
  function call(fn, ...args) {
    if (!M) throw new KernelError('krn.err.not_ready', {});
    let text;
    try { text = M[fn](...args); } catch (e) { throw crashed(e); }
    const r = JSON.parse(text);
    if (!r.ok) throw refusal(r);
    return r;
  }
  function entry(solid) {
    if (!M) throw new KernelError('krn.err.not_ready', {});
    const s = solid && solid.engine === id && Number.isInteger(solid.n) ? solids.get(solid.n) : null;
    if (!s || s.handle !== solid) throw new KernelError('krn.err.handle', {});
    return s;
  }
  function adopt(h, name, aka = null) {
    const n = nextN++, handle = Object.freeze({ engine: id, n });
    // aka: Map(a face's kernel name → [the other names it answers to]); only names the solid still has are kept (rowsOf)
    const s = { h, n, handle, name: name || '', topo: null, lite: null, rows: null, aka: aka && aka.size ? aka : null };
    solids.set(n, s);
    return s;
  }
  function drop(s) { solids.delete(s.n); if (M) call('dispose', s.h); }

  /** Volume, area and centroid of a solid, the best way there is: cc-nurbs's exact measure over the topology when the host handed
   *  cc-nurbs in and the solid can be written as its topology (by: 'nurbs', method 'exact'); else SMLib's own integral
   *  (by: 'kernel', method 'approximate', `accuracy` = the integration setting that converged). by = 'kernel' asks for the latter. */
  /** Volume over area^1.5 under this: a sliver (a ball's is 0.094, a plate a hundred times wider than thick about 0.0035). */
  const SLIVER = 1e-3;
  function measureBest(s, acc, by, slow = 0) {
    // a handle's solid never changes, so each way of measuring it is done once (SMLib's own integral of a free-form solid takes
    // seconds: an export after the solid was made must not pay for it again)
    const memo = s.measures || (s.measures = new Map());
    if (by !== 'kernel' && nurbs) {
      if (!memo.has('nurbs')) memo.set('nurbs', exactMeasure(nurbs, topoLite(s)));
      const m = memo.get('nurbs');
      if (m) return { ...m, centroid: m.centroid.slice(), by: 'nurbs', method: 'exact' };
    }
    // slow (for tests; the module's measureSlow): 1 the kernel's Runge-Kutta passes alone, without the quadrature tried first;
    // 2 the quadrature with its intervals held a hundred times closer
    const other = slow && typeof M.measureSlow === 'function';
    const kernel = (h, a) => (other ? call('measureSlow', h, a, slow - 1) : call('measure', h, a));
    const key = 'kernel:' + acc + (other ? ':' + slow : '');
    if (!memo.has(key)) {
      // integrals taken far from a small body cancel: the kernel measures a copy moved to the origin, and a model far from the
      // sizes the integration settings mean something at is measured as a scaled copy of that
      const cen = typeof M.centred === 'function' ? call('centred', s.h) : null;
      let k;
      try {
        const h0 = cen ? cen.solid : s.h, f = rescale(h0);
        if (f) {
          const c = call('modelExtent', h0).center, n = call('scaleSolid', h0, c, [f, f, f]).solid;
          try { k = kernel(n, acc); } finally { if (M) M.dispose(n); }
          if (k.solid) k = { ...k, volume: k.volume / f ** 3, area: k.area / f ** 2, centroid: k.centroid.map((x, i) => c[i] + (x - c[i]) / f) };
        } else {
          k = kernel(h0, acc);
          // a sliver (very little inside for its surface): the integral's setting is relative to the surface's share, and the volume
          // left over is then off by far more (measured: a cap 1e-4 high, 1.5e-4 off at 1e-9 and 1e-7 at 1e-12). Asked tighter.
          if (k.solid && Math.abs(k.volume) < SLIVER * k.area ** 1.5 && acc > 1e-12) k = kernel(h0, Math.max(1e-12, acc * 1e-3));
        }
      } finally { if (cen && M) call('dispose', cen.solid); }
      if (cen && k.centroid) k.centroid = k.centroid.map((x, i) => x + cen.shift[i]);
      if (!k.solid) throw new KernelError('krn.err.failed', { cause: 'not_solid', vars: {} });
      memo.set(key, { volume: k.volume, area: k.area, centroid: k.centroid, accuracy: k.accuracy });
    }
    const k = memo.get(key);
    return { volume: k.volume, area: k.area, centroid: k.centroid.slice(), by: 'kernel', method: 'approximate', accuracy: k.accuracy };
  }

  /** The Result of an operation that made the module's solid `h`: counts, method and (unless opts.measure === false) measures. */
  function finish(t0, h, name, opts = {}, extra = {}, aka = null) {
    let st;
    try { st = call('stats', h); } catch (e) { if (M) { try { M.dispose(h); } catch (_) { /* gone with the instance */ } } throw e; }
    const method = st.analytic ? 'exact' : 'approximate';
    if (method !== 'exact' && opts.require === 'exact') { call('dispose', h); throw new KernelError('krn.err.not_exact', { why: 'spline_geometry' }); }
    if (!st.solid) { call('dispose', h); throw new KernelError('krn.err.failed', { cause: 'not_solid', vars: {} }); }
    const out = { ok: true, engine: id, method, ms: 0, ...extra };
    if (method !== 'exact') { out.why = 'spline_geometry'; out.tol = st.tol; out.splineFaces = st.splineFaces; out.splineEdges = st.splineEdges; }
    const s = adopt(h, name, aka);
    if (opts.measure !== false) {
      let m; try { m = measureBest(s, MEASURE_ACCURACY, opts.measureBy); } catch (e) { if (M) drop(s); throw e; }
      out.volume = m.volume; out.area = m.area; out.centroid = m.centroid; out.measured = { by: m.by, method: m.method }; if (m.accuracy) out.measured.accuracy = m.accuracy;
    }
    out.faces = st.faces; out.edges = st.edges; out.vertices = st.vertices; out.shells = st.shells; out.genus = st.shells - st.euler / 2;
    out.solid = s.handle;
    out.ms = now() - t0;
    return out;
  }

  // ---------------------------------------------------------------------------------------------- the contract

  function primitive(kind, args = {}, opts = {}) {
    if (!M) throw new KernelError('krn.err.not_ready', {});
    if (!PRIMS.includes(kind)) throw unsupported('primitives.' + kind);
    const t0 = now(), name = typeof args.name === 'string' && args.name ? args.name : kind;
    const need = (k, ok) => { if (!ok(args[k])) throw bad(k); return args[k]; };
    const pos = (x) => isNum(x) && x > 0;
    // the kernel flattens a body with a length at its tolerance (a 1e-6 slot tool came out with four vertices): built scaled
    const lengths = { box: Array.isArray(args.size) ? args.size : [], cylinder: [args.radius, args.height], cone: [args.radius, args.radius2, args.height], sphere: [args.radius], torus: [args.minor] }[kind];
    const k = typeof M.scaled === 'function' && lengths.every((x) => x === undefined || isNum(x)) && lengths.some((x) => x > 0) ? SC.primitiveScale(lengths) : 1;
    if (k !== 1) {
      const up = { ...args };
      for (const key of ['corner', 'base', 'center', 'size']) if (isVec(up[key])) up[key] = up[key].map((x) => x * k);
      for (const key of ['radius', 'radius2', 'height', 'major', 'minor']) if (isNum(up[key])) up[key] *= k;
      const big = primitive(kind, up, { measure: false });
      const s = entry(big.solid);
      let h;
      try { h = call('scaled', s.h, 1 / k).solid; } finally { if (M) drop(s); }
      return finish(t0, h, name, opts);
    }
    let r;
    if (kind === 'box') { const size = need('size', (s) => isVec(s) && s.every(pos)); r = call('box', need('corner', isVec), size[0], size[1], size[2], name); }
    else if (kind === 'cylinder') r = call('cylinder', need('base', isVec), need('axis', isVec), need('radius', pos), need('height', pos), name);
    else if (kind === 'cone') {
      const r2 = args.radius2 === undefined ? 0 : args.radius2;
      if (!(isNum(r2) && r2 >= 0)) throw bad('radius2');
      r = call('cone', need('base', isVec), need('axis', isVec), need('radius', (x) => isNum(x) && x >= 0 && x + r2 > 0), r2, need('height', pos), name);
    } else if (kind === 'sphere') r = call('sphere', need('center', isVec), need('radius', pos), name);
    else { const minor = need('minor', pos); r = call('torus', need('center', isVec), need('axis', isVec), need('major', (x) => pos(x) && x > minor), minor, name); }
    return finish(t0, r.solid, name, opts);
  }

  /** a and b stay valid. Not in the contract: opts.consume = true disposes both as part of the call; opts.measure = false leaves
   *  volume, area and centroid out of the Result.
   *
   *  WORKING SCALE (scale.js): the kernel's tolerance is absolute. A small model, or one with features a hair apart, is run on the
   *  kernel's own scaled copies first; a run that fails, gives a thin result or is checked and found wrong is tried at the other
   *  scales. A result must be a closed manifold solid, inside the box a result can have, within the volume bounds. A Result that
   *  came from a scaled run says `workScale`. */
  function boolean(a, b, op, opts = {}) {
    const t0 = now(), sa = entry(a), sb = entry(b);
    if (!(op in OPS)) throw bad('op');
    if (sa === sb) throw bad('b');
    // what the operands' faces are called, before the kernel merges any (see absorbed). With opts.consume names that merge away
    // are not kept unless opts.aka === true; opts.aka === false skips it everywhere. Neither option is in the contract.
    const track = opts.aka === true || (opts.aka !== false && !opts.consume);
    const before = !track ? null : opts.consume ? [facesBefore(sa), facesBefore(sb)] : [{ s: sa, names: namesOf(sa.h) }, { s: sb, names: namesOf(sb.h) }];
    const gone = () => { if (opts.consume && M) for (const s of [sa, sb]) if (solids.has(s.n)) drop(s); };
    const canScale = typeof M.scaled === 'function';
    let order = [1], boxes = null, E = 0;
    if (canScale) {
      try {
        boxes = true;
        E = SC.span(SC.hull(sizeBox(sa), sizeBox(sb)));
        order = E < SC.SMALL ? [...SC.factors(E), 1] : [1, ...SC.factors(E)];
        // a model far larger than the kernel's tolerances are made for is worked on smaller first
        const f = rescale(sa.h, sb.h);
        if (f && f < 1) order = [f, ...order];
      } catch (e) { if (!M) throw e; boxes = null; }
    }
    let halvedTried = false;
    let failure = null;
    for (let i = 0; i < order.length; i++) {
      let res;
      try {
        res = attempt(order[i], sa, sb, op, opts, before, boxes, E, order[i] !== 1);
        // a result found only after a run failed has to agree with a second Boolean of the same operands
        if (failure && !(confirmed(res, order[i], sa, sb, op, opts, boxes, E) && repeats(res, order[i], sa, sb, op, opts, boxes, E))) { drop(entry(res.solid)); throw new KernelError('krn.err.failed', { cause: 'bool_unconfirmed', vars: {} }); }
      }
      catch (e) {
        if (!M || !(e instanceof KernelError) || e.code !== 'krn.err.failed') { gone(); throw e; }
        failure = failure || e;
        // a model far larger than the kernel's sizes: the halves are asked at the working size, before a run at its own size
        // (which there ran the module out of memory)
        if (order[i] < 1 && !halvedTried && e.vars.cause !== 'exception') {
          halvedTried = true;   // once: each try is several Booleans
          const half = halvedOrNull(sa, sb, op, opts, boxes, E, order[i]);
          if (half) { gone(); half.ms = now() - t0; return half; }
        }
        // a C++ exception that unwound through the kernel may have left it half way: nothing more is asked of this instance
        if (e.vars.cause === 'exception') break;
        continue;
      }
      // a thin result, or features a hair apart, is where the tolerance counts: it is asked again at a finer scale, and the finer answer kept when the two differ
      if (order[i] === 1 && boxes) res = refine(res, sa, sb, op, opts, before, boxes, E);
      gone();
      res.ms = now() - t0;
      return res;
    }
    if (failure && boxes && M && failure.vars.cause !== 'exception' && order[0] >= 1) {
      let res = null;
      try { res = halvedOrNull(sa, sb, op, opts, boxes, E, 1); } catch (e) { gone(); throw e; }
      if (res) { gone(); res.ms = now() - t0; return res; }
    }
    // A difference that leaves nothing: SMLib answers with a body of no faces, which the binding cannot read (cause `kernel`,
    // where `get_faces`) before it gets to say `bool_empty`. Said as what it is once the common part is all of A, so a host can
    // tell the person that nothing is left instead of calling it a kernel fault.
    if (op === 'subtract' && !opts.consume && M && failure.vars.cause === 'kernel' && failure.vars.vars && failure.vars.vars.where === 'get_faces' && nothingLeft(sa, sb, boxes, E)) {
      failure = new KernelError('krn.err.failed', { cause: 'bool_empty', vars: {} });
    }
    gone();
    if (opts.consume) failure = new KernelError(failure.code, { ...failure.vars, consumed: true });
    throw failure;
  }
  /** Is all of A inside B (A − B is nothing)? Their common part is asked for and measured against A; false when it cannot be asked. */
  function nothingLeft(sa, sb, boxes, E) {
    let common = null;
    try {
      common = attempt(1, sa, sb, 'intersect', { aka: false, measure: false }, null, boxes, E, false);
      const va = measureBest(sa, MEASURE_ACCURACY).volume, vi = measureBest(entry(common.solid), MEASURE_ACCURACY).volume;
      return va > 0 && Math.abs(va - vi) <= 1e-6 * va;
    } catch (e) {
      if (!M || !(e instanceof KernelError)) throw e;
      return false;
    } finally { if (common && M && solids.has(entry(common.solid).n)) drop(entry(common.solid)); }
  }

  function halvedOrNull(sa, sb, op, opts, boxes, E, k) {
    // operands of many faces are not cut up: every try is several Booleans of them
    if (call('stats', sa.h).faces + call('stats', sb.h).faces > HALVED_FACES) return null;
    try { return halved(sa, sb, op, opts, boxes, E, k); }
    catch (e) { if (!M || !(e instanceof KernelError) || e.code !== 'krn.err.failed') throw e; return null; }
  }
  const HALVED_FACES = 24;

  /**
   * The last resort for a Boolean the kernel cannot do at any scale (two surfaces touching at a point, where their curve of
   * meeting crosses itself): both operands cut in two by a plane through the middle of what they share, the Boolean of each
   * half, the two halves united. Handed out only when two different planes give the same volume and area, the mesh closes, and
   * vol(A − B) + vol(A ∩ B) = vol(A), worked the same way, holds. null when no such pair is found.
   */
  function halved(sa, sb, op, opts, boxes, E, k) {
    const A = sizeBox(sa), B = sizeBox(sb), H = SC.hull(A, B);
    const lo = H.lo.map((x) => (x - E) * k), size = H.hi.map((x, i) => (x - H.lo[i] + 2 * E) * k);
    const mid = [0, 1, 2].map((i) => (Math.max(A.lo[i], B.lo[i]) + Math.min(A.hi[i], B.hi[i])) / 2 * k);
    const work = [];
    const at = (s) => { if (k === 1) return s.h; const h = call('scaled', s.h, k).solid; work.push(h); return h; };
    try {
    const ha0 = at(sa), hb0 = at(sb);
    const run = (axis, kind) => {
      const made = [], keep = (h) => { made.push(h); return h; };
      try {
        const sides = [0, 1].map((side) => {
          const corner = lo.slice(), sz = size.slice();
          if (side) { sz[axis] = lo[axis] + size[axis] - mid[axis]; corner[axis] = mid[axis]; } else sz[axis] = mid[axis] - lo[axis];
          const box = keep(call('box', corner, sz[0], sz[1], sz[2], 'halved').solid);
          const ha = keep(call('boolean', ha0, box, OPS.intersect, false).solid), hb = keep(call('boolean', hb0, box, OPS.intersect, false).solid);
          return keep(call('boolean', ha, hb, OPS[kind], false).solid);
        });
        const h = call('boolean', sides[0], sides[1], OPS.union, false).solid;
        return h;
      } finally { for (const h of made) if (M) call('dispose', h); }
    };
    const found = [];
    for (const axis of [2, 1, 0]) {
      let h, m;
      try { h = run(axis, op); m = call('measure', h, MEASURE_ACCURACY); }
      catch (e) { if (!M || !(e instanceof KernelError) || e.code !== 'krn.err.failed' || e.vars.cause === 'exception') throw e; if (h && M) call('dispose', h); continue; }
      const twin = found.find((f) => Math.abs(f.m.volume - m.volume) <= 1e-6 * Math.abs(m.volume) && Math.abs(f.m.area - m.area) <= 1e-6 * m.area);
      if (!twin) { found.push({ h, m, axis }); continue; }
      let good = false;
      try {
        const other = run(twin.axis, op === 'intersect' ? 'subtract' : 'intersect');
        try {
          const y = call('measure', other, MEASURE_ACCURACY).volume, va = call('measure', ha0, MEASURE_ACCURACY).volume, vb = call('measure', hb0, MEASURE_ACCURACY).volume;
          const off = op === 'union' ? twin.m.volume + y - va - vb : twin.m.volume + y - va;
          good = Math.abs(off) <= 1e-6 * (va + vb);
        } finally { if (M) call('dispose', other); }
      } catch (e) { if (!M || !(e instanceof KernelError) || e.code !== 'krn.err.failed' || e.vars.cause === 'exception') throw e; }
      for (const f of found) if (f !== twin && M) call('dispose', f.h);
      if (M) call('dispose', h);
      if (!good) { if (M) call('dispose', twin.h); return null; }
      let out = twin.h;
      if (k !== 1) { out = call('scaled', twin.h, 1 / k).solid; call('dispose', twin.h); }
      const res = finish(now(), out, sa.name, opts, {}, null);
      const s = entry(res.solid);
      if (booleanFault(res, sa, sb, op, opts) || !closedAt(res.solid) || SC.boxFault(boxOf(s), boxOf(sa), boxOf(sb), op, 1e-3 * E)) { drop(s); return null; }
      res.halved = true;
      return res;
    }
    for (const f of found) if (M) call('dispose', f.h);
    return null;
    } finally { for (const h of work) if (M) call('dispose', h); }
  }

  /** The tight box (the box rules), and the loose one (cheap: the model's size). */
  const boxOf = (s) => s.box || (s.box = call('extent', s.h, true));
  const sizeBox = (s) => s.box || s.loose || (s.loose = call('extent', s.h, false));

  /** One Boolean at the scale k; the operands are untouched. Throws krn.err.failed when there is no sound result. */
  function attempt(k, sa, sb, op, opts, before, boxes, E, checkMesh, tight = 0) {
    let h, ha = 0, hb = 0;
    if (k === 1) h = call('boolean', sa.h, sb.h, OPS[op], false).solid;
    else {
      try {
        ha = call('scaled', sa.h, k).solid; hb = call('scaled', sb.h, k).solid;
        if (tight) { call('tighten', ha, tight); call('tighten', hb, tight); }
        const big = call('boolean', ha, hb, OPS[op], false).solid;
        try { h = call('scaled', big, 1 / k).solid; } finally { if (M) call('dispose', big); }
      } finally { if (M) { if (ha) call('dispose', ha); if (hb) call('dispose', hb); } }
    }
    const aka = new Map();
    for (const m of [sa.aka, sb.aka]) if (m) for (const [key, v] of m) aka.set(key, [...(aka.get(key) || []), ...v.filter((x) => !(aka.get(key) || []).includes(x))]);
    if (before) { try { absorbed(h, before, op, aka); } catch (e) { if (M) { try { M.dispose(h); } catch (_) { /* gone with the instance */ } } throw e; } }
    const res = finish(now(), h, sa.name, opts, {}, aka);
    let wrong = booleanFault(res, sa, sb, op, opts);
    const s = entry(res.solid);
    // the box is asked of results that could be wrong in kind (spline geometry, a run at another scale) and of small ones
    if (!wrong && boxes && (checkMesh || res.faces <= SC.BOX_FACES)) wrong = SC.boxFault(boxOf(s), boxOf(sa), boxOf(sb), op, 1e-3 * E);
    if (!wrong && checkMesh && !closedAt(res.solid)) wrong = 'bool_open';
    if (wrong) { drop(s); throw new KernelError('krn.err.failed', { cause: wrong, vars: {} }); }
    if (k > 1) res.workScale = k;
    return res;
  }

  /** vol(A − B) + vol(A ∩ B) = vol(A), and vol(A ∪ B) + vol(A ∩ B) = vol(A) + vol(B). The second Boolean is run at the same
   *  scale; a result it cannot be asked of, or that does not add up, is not confirmed. */
  function confirmed(res, k, sa, sb, op, opts, boxes, E) {
    let other = null;
    try {
      other = attempt(k, sa, sb, op === 'intersect' ? 'subtract' : 'intersect', { ...opts, aka: false, measure: false, require: undefined }, null, boxes, E, true);
      // measured at the working scale: the kernel cannot integrate a body thinner than its tolerance
      const v = (s) => {
        if (k === 1) return measureBest(s, MEASURE_ACCURACY, opts.measureBy).volume;
        const h = call('scaled', s.h, k).solid;
        try { return call('measure', h, MEASURE_ACCURACY).volume / k ** 3; } finally { if (M) call('dispose', h); }
      };
      const va = v(sa), vb = v(sb), x = v(entry(res.solid)), y = v(entry(other.solid));
      const off = op === 'union' ? x + y - va - vb : x + y - va;
      return Math.abs(off) <= 1e-6 * (va + vb);
    } catch (e) {
      if (!M || !(e instanceof KernelError) || e.code !== 'krn.err.failed') throw e;
      // an empty partner (nothing in common) is an answer too: the difference is then all of A, the union both
      return false;
    } finally { if (other && M) drop(entry(other.solid)); }
  }

  /** A rescued result is asked for once more, 32 times finer (else 8 times coarser): where that runs too, the two agree. */
  function repeats(res, k, sa, sb, op, opts, boxes, E) {
    for (const k2 of [k * 32, k / 8]) {
      if (!(k2 > 1)) continue;
      let again;
      try { again = attempt(k2, sa, sb, op, { ...opts, aka: false, measure: false }, null, boxes, E, true); }
      catch (e) { if (!M || !(e instanceof KernelError) || e.code !== 'krn.err.failed') throw e; continue; }
      try {
        const x = measureBest(entry(res.solid), MEASURE_ACCURACY, opts.measureBy), y = measureBest(entry(again.solid), MEASURE_ACCURACY, opts.measureBy);
        return Math.abs(x.volume - y.volume) <= 1e-6 * Math.abs(x.volume) && Math.abs(x.area - y.area) <= 1e-6 * x.area;
      } catch (e) { if (!M || !(e instanceof KernelError)) throw e; return false; }
      finally { if (M) drop(entry(again.solid)); }
    }
    return true;
  }

  /** Does the solid's mesh close? A model far larger than the sizes the default chord is made for is asked at a chord in its own measure. */
  const closedAt = (solid) => { try { const f = rescale(entry(solid).h); return tessellateRaw(solid, f && f < 1 ? { tol: 0.05 / f } : {}).closed; } catch (e) { if (e instanceof KernelError && e.code === 'krn.err.failed') return false; throw e; } };

  function refine(res, sa, sb, op, opts, before, boxes, E) {
    let thin, tight = 0;
    try {
      const least = res.faces <= SC.BOX_FACES ? SC.thinnest(boxOf(entry(res.solid))) : Infinity;
      thin = least < SC.THIN * E;
      if (thin && least > 0 && typeof M.tighten === 'function') tight = SC.tight(least, E);
    } catch (e) { if (!M) throw e; return res; }
    // a sphere or cone among the operands: its pole or apex is where a cut a hair away goes wrong without any other sign
    if (!thin && !call('hairline', sa.h, sb.h, SC.HAIR_LO, SC.HAIR_HI).hair && !nearFace(sa, sb, E)) return res;
    for (const k of SC.factors(E)) {
      let fine = null;
      // a thin result: first with the tolerance tied to its thickness (scale.js, tight), then without
      for (const t of tight && tight < 1 ? [tight, 0] : [0]) {
        try { fine = attempt(k, sa, sb, op, opts, before, boxes, E, true, t); break; }
        catch (e) { if (!M || !(e instanceof KernelError) || e.code !== 'krn.err.failed') throw e; }
      }
      if (!fine) continue;
      let same;
      try {
        const x = measureBest(entry(res.solid), MEASURE_ACCURACY, opts.measureBy), y = measureBest(entry(fine.solid), MEASURE_ACCURACY, opts.measureBy);
        same = Math.abs(y.volume - x.volume) <= 1e-8 * Math.abs(x.volume) && Math.abs(y.area - x.area) <= 1e-8 * x.area;
      } catch (e) { if (!M) throw e; drop(entry(fine.solid)); continue; }
      drop(entry((same ? fine : res).solid));
      return same ? res : fine;
    }
    return res;
  }
  /** A vertex of one body a hair off a face of the other (a pole beside a surface): small bodies of few faces only. */
  function nearFace(sa, sb, E) {
    for (const [s, t] of [[sa, sb], [sb, sa]]) {
      const a = topoLite(s), b = topoLite(t);
      if (a.faces.length > SC.NEAR_FACES || b.faces.length > SC.NEAR_FACES) return false;
      for (const p of a.vertices) { const d = call('faceAt', t.h, p).distance; if (d > SC.HAIR_LO && d < SC.NEAR * E) return true; }
    }
    return false;
  }

  /**
   * SMLib can answer a Boolean it could not do with a body that is not the result (two dies crossing at equal curvature: its
   * union was one of the two, open where the other should have joined), and say it succeeded. Two things are checked:
   * `bool_open`, the mesh of a spline result is not closed, at the display tolerance and at a finer one (the topology cannot be
   * asked: it says every edge of that union is used twice); `bool_volume`, a union smaller than its larger operand or larger than
   * both, a difference outside A - B … A, an intersection larger than the smaller one. The volumes are held against each
   * other only when all three are measured already (opts.measure, the default): measuring a free-form solid takes seconds.
   * A wrong result that is closed and within these bounds is not caught.
   * opts.bounds === 'exact' (not in the contract; a host that passes measure: false to keep its Booleans fast): the three
   * volumes are taken here where cc-nurbs can take them exactly (analytic solids: line integrals over the topology, no kernel
   * integral), and the bounds are held on those. A solid it cannot measure that way leaves the bounds out, as before.
   */
  function booleanFault(res, sa, sb, op, opts = null) {
    const open = (opts) => { try { return !tessellateRaw(res.solid, opts).closed; } catch (e) { if (e instanceof KernelError && e.code === 'krn.err.failed') return false; throw e; } };
    // the mesh is looked at only where the fault has been seen, a result holding spline geometry (or an impossible genus):
    // meshing every step of a chain of analytic Booleans made a plate with 100 holes take 38 s for 1 s
    const suspect = res.method !== 'exact' || !Number.isInteger(res.genus);
    // a model far larger than the sizes these chords are made for is asked at chords in its own measure (as closedAt): the
    // display chord on a body tens of metres across ran the module out of memory, twice per check
    if (suspect && open({}) && open({ tol: 0.002 * bigOf(entry(res.solid).h), angle: TESS_ANGLE / 2 })) return 'bool_open';
    const known = (s) => s.measures && (s.measures.get('nurbs') || s.measures.get('kernel:' + MEASURE_ACCURACY));
    let a = known(sa), b = known(sb), v = res.volume, own = null;
    if (opts && opts.bounds === 'exact' && nurbs && res.method === 'exact') {
      const exactOf = (s) => { const memo = s.measures || (s.measures = new Map()); if (!memo.has('nurbs')) memo.set('nurbs', exactMeasure(nurbs, topoLite(s))); return memo.get('nurbs'); };
      a = a || exactOf(sa); b = b || exactOf(sb);
      if (a && b && !isNum(v)) { own = exactOf(entry(res.solid)); if (own) v = own.volume; }
    }
    if (!a || !b || !isNum(v)) return null;
    const exact = (own ? true : res.measured.method === 'exact') && !!sa.measures.get('nurbs') && !!sb.measures.get('nurbs');
    const slack = (exact ? 1e-6 : 1e-3) * (Math.abs(a.volume) + Math.abs(b.volume));
    const lo = op === 'union' ? Math.max(a.volume, b.volume) : op === 'subtract' ? a.volume - b.volume : 0;
    const hi = op === 'union' ? a.volume + b.volume : op === 'subtract' ? a.volume : Math.min(a.volume, b.volume);
    return v >= lo - slack && v <= hi + slack ? null : 'bool_volume';
  }

  /** A solid's faces as a Boolean meets them: [{ name, s, out, at }] (the kernel's names; `at` a point inside the face). */
  function facesBefore(s) { return topoLite(s).faces.map((f) => ({ name: f.name, s: f.s, out: f.out, at: f.at, aka: (s.aka && s.aka.get(f.name)) || null })); }
  /** The names of a solid's faces (the module's own short call; an older module: from the topology). */
  const namesOf = (h) => (typeof M.faceNames === 'function' ? call('faceNames', h).names : call('topology', h, false).faces.map((f) => f.name));
  /**
   * Names that merged away in a Boolean (0.12 phase 3c). The kernel gives faces that become one face ONE name. For every name of
   * an operand that the result no longer has: when that face's own inside point now lies ON a result face of the same surface
   * that faces the same way (a subtracted solid's faces face the other way in the result), that result face has absorbed it and
   * answers to its name too (`aka`, with whatever the absorbed face itself answered to). A face that is simply gone (inside the
   * other solid, cut away) lies on no such face and is forgotten.
   */
  function absorbed(h, before, op, aka) {
    const have = new Set(namesOf(h));
    // nothing went missing (the usual case): nothing to work out, and no topology is read
    before = before.map((b) => (Array.isArray(b) ? b : b.names.every((n) => have.has(n)) ? [] : facesBefore(b.s)));
    if (!before.some((list) => list.some((f) => f.name && !have.has(f.name)))) { for (const k of [...aka.keys()]) if (!have.has(k)) aka.delete(k); return; }
    let topo = null;
    const lite = () => topo || (topo = call('topology', h, false));
    const size = Math.hypot(...[0, 1, 2].map((k) => { let lo = Infinity, hi = -Infinity; for (const p of lite().vertices) { if (p[k] < lo) lo = p[k]; if (p[k] > hi) hi = p[k]; } return hi > lo ? hi - lo : 0; })) || 1;
    before.forEach((list, k) => {
      const flip = k === 1 && op === 'subtract' ? -1 : 1, lost = new Map();
      for (const f of list) if (!have.has(f.name) && f.name && Array.isArray(f.at)) { if (!lost.has(f.name)) lost.set(f.name, f); }
      for (const [name, f] of lost) {
        const r = call('faceAt', h, f.at);
        if (!(r.distance <= 1e-9 * size)) continue;
        const g = lite().faces[r.face];
        if (!g || !g.name || g.name === name || !sameSurface(g.s, f.s) || !sameFacing(g, f, flip)) continue;
        const list2 = aka.get(g.name) || [];
        for (const n of [name, ...(f.aka || [])]) if (n !== g.name && !list2.includes(n)) list2.push(n);
        aka.set(g.name, list2);
      }
    });
    // names the result does not have cannot be answered to by a face of theirs
    for (const k of [...aka.keys()]) if (!have.has(k)) aka.delete(k);
  }
  /** Do two faces of one surface face the same way? (`out` is against each record's own natural normal: a plane's two records may
   *  be written with opposite normals; the other classes' natural normals are their own geometry.) */
  function sameFacing(g, f, flip) {
    if (g.s.kind === 'plane') { const d = g.s.n[0] * f.s.n[0] + g.s.n[1] * f.s.n[1] + g.s.n[2] * f.s.n[2]; return (d > 0 ? 1 : -1) * g.out * f.out * flip > 0; }
    return g.out * f.out * flip > 0;
  }

  // ---------------------------------------------------------------------------------------------- the mesh that is handed out

  /** How far a mesh's volume may lie from its solid's measured volume: a chord's sag is far inside it, so a mesh farther off is
   *  of some other shape (a face left out, a shell turned over, a sliver meshed by its rim alone). */
  const MESH_OFF = 0.02;
  /**
   * The mesh of a solid, held against the solid. Coincident corners at a pinch are joined and each closed shell is turned by how
   * deep it is nested; a mesh still open or off the measured volume is made again finer, then on a copy with clear seams.
   * opts.faithful: a mesh that is still open or off is refused (krn.err.failed, cause 'mesh_open' | 'mesh_volume').
   */
  function tessellate(solid, opts = {}) {
    const s = entry(solid);
    const known = s.measures && (s.measures.get('nurbs') || s.measures.get('kernel:' + MEASURE_ACCURACY));
    const want = known ? known.volume : opts.faithful ? measureBest(s, MEASURE_ACCURACY).volume : null;
    const off = (r) => (want === null ? 0 : Math.abs(r.volume - want) / Math.abs(want));
    const good = (r) => r.closed && off(r) <= MESH_OFF;
    const better = (a, b) => (a.closed !== b.closed ? a.closed : off(a) < off(b));
    let r = repaired(tessellateRaw(solid, opts));
    if (s.sheet || good(r)) return r;   // an open sheet is meant to be open
    const again = (make) => {
      try { const t = make(); if (t && better(t, r)) r = t; } catch (e) { if (!M || !(e instanceof KernelError) || (e.vars && e.vars.cause === 'engine_crash')) throw e; }
    };
    again(() => reseamedMesh(s, opts));
    const P = r.mesh.positions, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
    const diag = Math.hypot(...hi.map((h, k) => h - lo[k]));
    for (const part of [32, 128]) if (!good(r)) again(() => repaired(tessellateRaw(solid, { ...opts, maxEdge: isNum(opts.maxEdge) && opts.maxEdge > 0 ? Math.min(opts.maxEdge, diag / part) : diag / part })));
    if (opts.faithful && !good(r)) throw new KernelError('krn.err.failed', { cause: r.closed ? 'mesh_volume' : 'mesh_open', vars: {} });
    return r;
  }

  /** The mesh of a copy built again from the topology with clear seams, its triangles named for the faces of the solid itself. */
  function reseamedMesh(s, opts) {
    const topo = topoLite(s);
    const h = call('importSolid', { vertices: topo.vertices, edges: topo.edges.map(({ c, t, v }) => ({ c, t, v })), faces: topo.faces.map(({ name, s: rec, out, loops }) => ({ name, s: rec, out, loops })), seams: 'clear' }).solid;
    const copy = adopt(h, s.name);
    try {
      const faceOf = call('topology', h, false).faces.map((f) => call('faceAt', s.h, f.at).face);
      const r = repaired(tessellateRaw(copy.handle, opts));
      r.mesh.triFace = r.mesh.triFace.map((i) => faceOf[i]);
      return r;
    } finally { if (M) drop(copy); }
  }

  /** Corners at one place made one (only when that closes an open mesh), and the shells of a closed mesh turned as they nest. */
  function repaired(r) {
    let { positions: P, indices: I, triFace: F } = r.mesh;
    if (!r.closed) {
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
      const q = 1e-9 * Math.hypot(...hi.map((h, k) => h - lo[k])) || 1e-12, at = new Map(), one = [];
      for (let i = 0; i < P.length / 3; i++) { const key = Math.round(P[3 * i] / q) + ',' + Math.round(P[3 * i + 1] / q) + ',' + Math.round(P[3 * i + 2] / q); if (!at.has(key)) at.set(key, i); one.push(at.get(key)); }
      const idx = [], tf = [];
      for (let t = 0; t < I.length; t += 3) { const a = one[I[t]], b = one[I[t + 1]], c = one[I[t + 2]]; if (a !== b && b !== c && c !== a) { idx.push(a, b, c); tf.push(F[t / 3]); } }
      const joined = { positions: P, indices: I.constructor.from(idx), triFace: F.constructor.from(tf) };
      if (!meshCheck(joined).closed) return r;
      ({ indices: I, triFace: F } = joined);
    }
    I = turnShells(P, I);
    if (I === r.mesh.indices) return r;
    const mesh = { positions: P, indices: I, triFace: F }, c = meshCheck(mesh);
    return { ...r, mesh, closed: c.closed, triangles: I.length / 3, volume: c.volume, openEdges: c.openEdges, flippedEdges: c.flippedEdges };
  }

  /** Each closed shell faces out of the solid: outwards when it lies in an even number of the others, inwards in an odd number.
   *  → the indices given when every shell already does. */
  function turnShells(P, I) {
    const root = new Int32Array(P.length / 3).map((_, i) => i), find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    for (let t = 0; t < I.length; t += 3) { root[find(I[t + 1])] = find(I[t]); root[find(I[t + 2])] = find(I[t]); }
    const shells = new Map();
    for (let t = 0; t < I.length; t += 3) { const k = find(I[t]); if (!shells.has(k)) shells.set(k, []); shells.get(k).push(t); }
    if (shells.size < 2) return I;
    const pt = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]], dir = [0.5362, 0.5911, 0.6024];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const holds = (tris, o) => {
      let n = 0;
      for (const t of tris) {
        const a = pt(I[t]), u = sub(pt(I[t + 1]), a), v = sub(pt(I[t + 2]), a), p = cross(dir, v), det = dot(u, p);
        if (det === 0) continue;
        const w = sub(o, a), x = dot(w, p) / det, q = cross(w, u), y = dot(dir, q) / det;
        if (x >= 0 && y >= 0 && x + y <= 1 && dot(v, q) / det > 0) n++;
      }
      return n % 2 === 1;
    };
    let out = I;
    for (const [k, tris] of shells) {
      const o = pt(I[tris[0]]);
      let depth = 0;
      for (const [j, other] of shells) if (j !== k && holds(other, o)) depth++;
      let v = 0;
      for (const t of tris) v += dot(sub(pt(I[t]), o), cross(sub(pt(I[t + 1]), o), sub(pt(I[t + 2]), o)));
      if (v !== 0 && (v > 0) !== (depth % 2 === 0)) { if (out === I) out = I.slice(); for (const t of tris) { out[t + 1] = I[t + 2]; out[t + 2] = I[t + 1]; } }
    }
    return out;
  }

  function tessellateRaw(solid, opts = {}) {
    const t0 = now(), s = entry(solid);
    // the default chord is a display chord for models of ordinary size: on one far larger it is taken in the model's own measure
    // (0.05 on a body tens of metres across ran the module out of memory)
    const tol = opts.tol === undefined ? 0.05 * bigOf(s.h) : opts.tol, angle = opts.angle === undefined ? TESS_ANGLE : opts.angle;
    if (s.twisted && !isNum(opts.maxEdge)) return twistedMesh(solid, s, { ...opts, tol, angle });
    if (!(isNum(tol) && tol >= 0)) throw bad('tol');
    if (!(isNum(angle) && angle >= 0)) throw bad('angle');
    const run = (k) => {
      const h = k === 1 ? s.h : call('scaled', s.h, k).solid;
      try {
        let o;
        try { o = M.tessellate(h, tol * k, angle * 180 / Math.PI, isNum(opts.maxEdge) ? opts.maxEdge * k : 0); } catch (e) { throw crashed(e); }
        const r = JSON.parse(o.result);
        if (!r.ok) throw refusal(r);
        if (k !== 1) for (let i = 0; i < o.positions.length; i++) o.positions[i] /= k;
        return { o, r };
      } finally { if (k !== 1 && M) call('dispose', h); }
    };
    // a chord under the kernel's zone tolerance, or a mesh that fails or does not close, is meshed again on a scaled copy
    let got = null, first = null;
    const E = typeof M.scaled === 'function' ? SC.span(sizeBox(s)) : 0;
    let scales = E ? (tol > 0 && tol < 1e-4 ? [...SC.factors(E), 1] : [1, ...SC.factors(E)]) : [1];
    // a model far from the sizes the kernel's tolerances are made for is meshed as a scaled copy first
    const f = E ? rescale(s.h) : 0;
    if (f) scales = [f, ...scales];
    for (const k of scales) {
      let t;
      try { t = run(k); } catch (e) { if (!M || e.code !== 'krn.err.failed') throw e; first = first || e; continue; }
      const closed = meshCheck(t.o).closed;
      // a body whose own mesh failed is only answered with a closed one
      if (!got && (closed || !first)) got = t;
      if (closed) { got = t; break; }
    }
    if (!got) throw first;
    const { o, r } = got;
    const mesh = { positions: o.positions, indices: o.indices, triFace: o.triFace };
    const c = meshCheck(mesh);
    return { ok: true, engine: id, method: 'approximate', ms: now() - t0, mesh, closed: c.closed, triangles: mesh.indices.length / 3, volume: c.volume,
      tol, angle, openEdges: c.openEdges, flippedEdges: c.flippedEdges, kernelWatertight: !!r.watertight };
  }

  /** SMLib's chord height does not bound how far a triangle cuts across a long twisted face (a screwed blade: 20 % too much
   *  volume at 0.001 mm). For a screw sweep the longest edge is halved until the mesh holds the solid's volume to 0.5 %, or to
   *  what the chord itself takes off a curved face (its area times the chord: a thin coil at a coarse chord loses more than
   *  0.5 % with every triangle as close as asked, and shorter edges give nothing back). */
  function twistedMesh(solid, s, opts) {
    const m = measureBest(s, MEASURE_ACCURACY), want = m.volume, allowed = Math.max(5e-3 * Math.abs(want), m.area * opts.tol);
    let r = tessellate(solid, { ...opts, maxEdge: 0 });
    if (!(Math.abs(r.volume - want) > allowed)) return r;
    const P = r.mesh.positions, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
    for (let maxEdge = Math.hypot(...hi.map((h, k) => h - lo[k])) / 32, n = 0; n < 3 && Math.abs(r.volume - want) > allowed; n++, maxEdge /= 2) r = tessellate(solid, { ...opts, maxEdge });
    return r;
  }

  /** opts.verify: see measureTwice; opts.verifyBudget (ms, not in the contract): see verifiedMeasure. The Result says `verified`.
   *  opts.by = 'kernel': SMLib's own integral even when the exact measure is to be had (to compare the two).
   *  opts.integral (with by 'kernel'; not in the contract; for tests): 'runge-kutta' = the kernel's slow passes alone, 'tight' = the
   *  quadrature with its intervals held a hundred times closer; both to hold the quadrature against. */
  function measure(solid, opts = {}) {
    const t0 = now(), s = entry(solid), acc = isNum(opts.accuracy) && opts.accuracy > 0 ? opts.accuracy : MEASURE_ACCURACY;
    let m = measureBest(s, acc, opts.by, opts.by !== 'kernel' ? 0 : opts.integral === 'runge-kutta' ? 1 : opts.integral === 'tight' ? 2 : 0);
    let checked = m.by !== 'kernel';   // cc-nurbs's exact measure over the topology needs no second opinion
    if (opts.verify && m.by === 'kernel') { m = verifiedMeasure(s, opts.verifyBudget); checked = true; }
    // verified: the number is cc-nurbs's exact one, or SMLib's integral confirmed by measureTwice (false: SMLib's integral as it came)
    const out = { ok: true, engine: id, method: m.method, ms: 0, volume: m.volume, area: m.area, centroid: m.centroid, by: m.by, verified: checked };
    // 'approximate' (SMLib's integral): accuracy = the integration setting that converged; tol = the body's tolerance (mm), within
    // which SMLib fits the trim curves it integrates over
    if (m.by === 'kernel') { out.accuracy = m.accuracy; out.asked = acc; out.tol = call('stats', s.h).tol; }
    out.ms = now() - t0;
    return out;
  }

  /** measureTwice, once per solid (a handle's solid never changes: the verified number, or that there is none, is kept), and
   *  with a time budget when the caller gives one (opts.verifyBudget, ms; not in the contract; an interactive host): the budget
   *  is looked at between the kernel's calls, and a verification that ran out of it is refused with cause 'measure_unverified',
   *  vars.why 'time'. That refusal is not kept: the integrals already taken are (measureBest), so asking again goes on. */
  let verifyDue = 0;
  const verifyInTime = () => { if (verifyDue && now() > verifyDue) throw new KernelError('krn.err.failed', { cause: 'measure_unverified', vars: { why: 'time' } }); };
  function verifiedMeasure(s, budget) {
    if (s.verifiedMeasure) { const v = s.verifiedMeasure; if (v.error) throw new KernelError(v.error.code, v.error.vars); return { ...v.m, centroid: v.m.centroid.slice() }; }
    const was = verifyDue;
    verifyDue = isNum(budget) && budget > 0 ? now() + budget : 0;
    try {
      const m = measureTwice(s);
      s.verifiedMeasure = { m: { ...m, centroid: m.centroid.slice() } };
      return m;
    } catch (e) {
      if (M && e instanceof KernelError && e.vars && e.vars.cause === 'measure_unverified' && !(e.vars.vars && e.vars.vars.why === 'time')) s.verifiedMeasure = { error: { code: e.code, vars: e.vars } };
      throw e;
    } finally { verifyDue = was; }
  }
  /** opts.verify: SMLib's own integral runs over fitted trim curves and does not say how far off it came out. It is taken of the
   *  solid and of a turned copy (another parametrisation of the same shape), at the usual setting and then at the finest; a number
   *  is handed out only where the two agree. Else krn.err.failed, cause 'measure_unverified'. */
  function measureTwice(s) {
    // a copy turned about another axis is another parametrisation of the same shape
    const turnedBy = (angle, k) => {
      const c = Math.cos(angle), q = Math.sin(angle), x = [c, q * c, q * q], y = [-q, c * c, q * c];
      const roll = (v) => [v[(3 - k) % 3], v[(4 - k) % 3], v[(5 - k) % 3]];
      return call('move', s.h, [0, 0, 0], roll(k % 3 === 1 ? y : x), roll(k % 3 === 1 ? [-x[0], -x[1], -x[2]] : y)).solid;
    };
    const near = (a, x, eps) => Math.abs(a.volume - x.volume) <= eps * Math.abs(a.volume) && Math.abs(a.area - x.area) <= eps * a.area;
    const sample = (angle, k, acc) => {
      verifyInTime();
      const turned = adopt(turnedBy(angle, k), s.name);
      try { return measureBest(turned, acc, 'kernel'); }
      catch (e) { if (!M || !(e instanceof KernelError) || (e.vars && e.vars.cause === 'engine_crash')) throw e; return null; }
      finally { if (M) drop(turned); }
    };
    // The kernel fits its 2-D trim curves within the body's tolerance, and its integral runs over them: the error that leaves is
    // the same in every orientation. `refit` measures a large turned copy with the curves fitted a thousand times closer.
    // (not for a sliver: its integral does not settle that way, and the refit runs for minutes)
    const sliver = (a) => Math.abs(a.volume) < SLIVER * a.area ** 1.5;
    const refit = (a, x, y) => {
      if (typeof M.measureRefit !== 'function' || sliver(a)) return null;
      verifyInTime();
      const k = 1024;
      let big = 0, turned = 0;
      try {
        big = call('scaled', s.h, k).solid; turned = call('move', big, [0, 0, 0], x, y).solid;
        const m = call('measureRefit', turned, MEASURE_ACCURACY);
        return m.solid ? { ...a, volume: m.volume / k ** 3, area: m.area / k ** 2 } : null;
      } catch (e) { if (!M || !(e instanceof KernelError) || (e.vars && e.vars.cause === 'engine_crash')) throw e; return null; }
      finally { if (M) { if (big) call('dispose', big); if (turned) call('dispose', turned); } }
    };
    const unverified = () => new KernelError('krn.err.failed', { cause: 'measure_unverified', vars: {} });
    for (const acc of [MEASURE_ACCURACY, 1e-12]) {
      verifyInTime();
      const a = measureBest(s, acc, 'kernel');
      const b = sample(0.7, 0, acc);
      // a sliver's integral was asked tighter than `acc` (measureBest), so the two passes no longer differ in setting: it is
      // also held against the integral taken at the finest setting straight away (seen: two copies agreeing on a number 4e-6 off)
      if (!(b && near(a, b, MEASURE_AGREE) && (!sliver(a) || near(a, measureBest(s, 1e-12, 'kernel'), MEASURE_AGREE)))) continue;
      // a body so thin beside its tolerance that the fit alone can move its volume: the copies agreeing says nothing about
      // that (seen: a lens of two balls 2e-5 off in every orientation), so the refitted measure has to say the same
      if (call('stats', s.h).tol * a.area <= THIN_FIT * Math.abs(a.volume)) return a;
      const c = refit(a, [0, 1, 0], [0, 0, 1]);
      if (!c || near(a, c, MEASURE_AGREE)) return a;
      const d = refit(a, [0, 0, 1], [1, 0, 0]);
      if (d && near(c, d, MEASURE_AGREE)) return c;
      throw unverified();
    }
    // A turned copy's trim curves are fitted again at the body's tolerance, which alone can put it off: asked once more with
    // the curves fitted closer.
    {
      const a = measureBest(s, MEASURE_ACCURACY, 'kernel'), c = refit(a, [0, 1, 0], [0, 0, 1]);
      if (c && near(a, c, MEASURE_AGREE)) return a;
    }
    // The two disagree. The solid's own integral can be the wrong one while it repeats itself at every setting (a rounded tray:
    // 4e-6 off, its closed form matched by the copies). So more orientations are asked, and a number is handed out only when
    // several of them give it far closer than MEASURE_AGREE asks, and clearly more of them than give any other number.
    const all = [measureBest(s, MEASURE_ACCURACY, 'kernel')];
    for (const [angle, k] of [[0.7, 0], [1.9, 1], [2.6, 2], [Math.PI / 2, 0], [Math.PI, 1], [3.7, 2], [5.1, 0], [4.4, 1]]) { const x = sample(angle, k, MEASURE_ACCURACY); if (x) all.push(x); }
        const groups = all.map((a) => all.filter((x) => near(a, x, CONSENSUS_AGREE))).sort((x, y) => y.length - x.length);
    const best = groups[0], rival = groups.find((g) => !g.some((x) => best.includes(x)));
    if (best.length >= CONSENSUS && best.length >= 2 * (rival ? rival.length : 0)) return best[0];
    throw unverified();
  }

  function topoOf(s) { if (!s.topo) s.topo = call('topology', s.h, true); return s.topo; }
  /** The topology without the per-face areas and per-edge lengths (integrals the kernel takes time over). */
  function topoLite(s) { return s.topo || s.lite || (s.lite = call('topology', s.h, false)); }
  function rowsOf(s) {
    if (!s.rows) {
      s.rows = toRows(topoOf(s));
      // a face that absorbed others answers to their names too (every piece of a split face carries its kernel name's list)
      if (s.aka) for (const r of s.rows.faces) { const a = s.aka.get(r.base); if (a && a.length) r.aka = a.slice(); }
    }
    return s.rows;
  }
  const akaFaces = (s, faces) => (s.aka ? faces.map((f) => { const a = s.aka.get(f.name); return a && a.length ? { ...f, aka: a.slice() } : f; }) : faces);
  function faces(solid) { const t0 = now(), r = rowsOf(entry(solid)); return { ok: true, engine: id, method: 'exact', ms: now() - t0, faces: r.faces }; }
  /** opts.seams = true also lists the kernel's seam edges (one face on both sides) and poles; they are not edges between faces. */
  function edges(solid, opts = {}) {
    const t0 = now(), r = rowsOf(entry(solid));
    return { ok: true, engine: id, method: 'exact', ms: now() - t0, edges: opts.seams ? r.edges.concat(r.seams) : r.edges };
  }

  function toStep() { if (!M) throw new KernelError('krn.err.not_ready', {}); throw unsupported('stepWrite'); }
  function fromStep() { if (!M) throw new KernelError('krn.err.not_ready', {}); throw unsupported('stepRead'); }

  function exportSolid(solid, opts = {}) {
    const s = entry(solid), as = Array.isArray(opts.as) ? opts.as : engine.caps.exports;
    const m = measureBest(s, MEASURE_ACCURACY), topo = topoLite(s);
    const out = { format: 'krn-solid', v: 1, engine: id, name: s.name, measured: { volume: m.volume, area: m.area, method: m.method, by: m.by } };
    if (as.includes('krn.smlib')) out['krn.smlib'] = { v: 1, vertices: topo.vertices, edges: topo.edges.map(({ c, t, v }) => ({ c, t, v })), faces: akaFaces(s, topo.faces.map(({ name, s: rec, out: o, loops }) => ({ name, s: rec, out: o, loops }))) };
    if (as.includes('krn.nurbs') && nurbs) {
      // refused in words inside the data when this solid cannot be written as cc-nurbs topology (a torus, a spline face …)
      // (phase 3: a solid with spline edges or free-form faces is written too — its edges as FITTED curves with their measured
      // distance from their faces in 'krn.nurbs'.fitted — and cc-nurbs says what it then is: 'surface' or 'approximate')
      try { out['krn.nurbs'] = toCcNurbs(nurbs, s.aka ? { ...topo, faces: akaFaces(s, topo.faces) } : topo, { name: s.name, tol: opts.tol }); } catch (e) { if (!(e instanceof Refused)) throw e; out.notes = { ...(out.notes || {}), 'krn.nurbs': e.why }; }
    }
    if (as.includes('mesh')) { const t = tessellate(solid, { tol: opts.tol }); if (t.closed) out.mesh = { positions: t.mesh.positions, indices: t.mesh.indices, tol: t.tol }; }
    return out;
  }

  function importSolid(data, opts = {}) {
    if (!M) throw new KernelError('krn.err.not_ready', {});
    const t0 = now();
    if (!data || data.format !== 'krn-solid') throw bad('data');
    const order = (Array.isArray(opts.prefer) ? opts.prefer : []).concat(engine.caps.imports).filter((f, i, a) => a.indexOf(f) === i && engine.caps.imports.includes(f));
    const via = order.find((f) => data[f]);
    if (!via) throw new KernelError('krn.err.no_format', {});
    const convert = (frames) => {
      try { return via === 'krn.smlib' || via === 'krn.topo' ? data[via] : fromCcNurbs(nurbs, data['krn.nurbs'], { frames }); }
      catch (e) { if (e instanceof Refused) throw new KernelError('krn.err.failed', { cause: e.why, vars: { via, ...e.vars } }); throw e; }
    };
    let plain = convert(null), r = null;
    // what the conversion had to do on the way in (phase 3) is said in the Result: formula edges fitted (the solid is then
    // 'approximate' here: spline geometry), spline edges cut at a seam, free-form faces
    const extra = { via, stitched: 0, trimTol: 0 };
    const said = () => { const h = plain.handover || null; if (h && (h.fitted || h.splineEdges || h.freeFaces || h.cuts)) { extra.fittedOnImport = h.fitted; if (h.fitted) extra.fitDev = h.fitDev; extra.splineEdgesIn = h.splineEdges + h.fitted; extra.freeFacesIn = h.freeFaces; if (h.cuts) extra.seamCuts = h.cuts; } };
    // A sphere face the kernel's trimming refuses on the frame it came on is offered again on other frames of the same sphere
    // (convert.sphereFrames says why and which); the first refusal is the one thrown when none is taken.
    const frames = new Map(), left = new Map();
    let first = null;
    // cc-nurbs's solids have no seams, so the module chooses them. Its default puts a cylinder's or cone's seam through the start
    // of the face's first curve, which is the end of a ruling on a face that does not go all round: an edge lying ON the seam is
    // then taken to cross it at every one of the module's 96 samples and arrives in 96 pieces (fillets on it fail). So such a
    // solid is asked for with the seams in the widest angle each face leaves free; the default stays the fallback.
    let clear = via === 'krn.nurbs' || opts.seams === 'clear';
    for (let tries = 0; !r; tries++) {
      try { r = call('importSolid', { vertices: plain.vertices, edges: plain.edges, faces: plain.faces, ...(clear ? { seams: 'clear' } : {}) }); }
      catch (e) {
        if (!first) first = e;
        const m = via === 'krn.nurbs' && e instanceof KernelError && e.vars && e.vars.cause === 'import_trim' && tries < 48 ? /^face (\d+)$/.exec((e.vars.vars || {}).where || '') : null;
        const k = m ? Number(m[1]) : -1;
        if (m && !left.has(k)) left.set(k, sphereFrames(convert(null), k));
        const next = m ? left.get(k).shift() : null;
        if (next && M) { frames.set(k, next); plain = convert(frames); continue; }
        if (!clear || opts.seams === 'clear' || !M) throw first;
        clear = false; frames.clear(); left.clear(); plain = convert(null); tries = -1;
      }
    }
    extra.stitched = r.stitched; extra.trimTol = r.tol;
    if (frames.size) extra.reframed = frames.size;
    if (r.reseamed) extra.reseamed = r.reseamed;
    said();
    const aka = new Map();
    for (const f of plain.faces) if (f && typeof f.name === 'string' && Array.isArray(f.aka) && f.aka.length) aka.set(f.name, f.aka.filter((x) => typeof x === 'string' && x && x !== f.name).slice(0, 64));
    const res = finish(t0, r.solid, data.name || '', opts, extra, aka);
    if (data.measured && isNum(data.measured.volume) && isNum(res.volume)) res.relDiff = Math.abs(res.volume - data.measured.volume) / Math.max(Math.abs(data.measured.volume), 1e-300);
    return res;
  }

  // ---------------------------------------------------------------------------------------------- features

  function edgeIndices(s, list, chain) {
    if (!Array.isArray(list) || !list.length) throw bad('edges');
    const rows = rowsOf(s), topo = topoOf(s), out = new Set();
    const size = Math.hypot(...[0, 1, 2].map((k) => Math.max(...topo.vertices.map((p) => p[k])) - Math.min(...topo.vertices.map((p) => p[k])))) || 1;
    for (const sel of list) {
      if (Number.isInteger(sel)) { if (!rows.edges.some((e) => e.index === sel)) throw bad('edges'); out.add(sel); continue; }
      if (typeof sel === 'string') { const e = rows.edges.find((x) => x.key === sel); if (!e) throw bad('edges'); out.add(e.index); continue; }
      if (sel && Array.isArray(sel.faces) && sel.faces.length === 2) {
        const want = sel.faces.slice().sort().join('|'), hit = rows.edges.filter((e) => e.faces.join('|') === want);
        if (!hit.length) throw bad('edges');
        for (const e of hit) out.add(e.index);
        continue;
      }
      if (sel && isVec(sel.at)) { const r = call('edgeAt', s.h, sel.at); if (!(r.distance <= 1e-6 * size) || !rows.edges.some((e) => e.index === r.edge)) throw bad('edges'); out.add(r.edge); continue; }
      throw bad('edges');
    }
    if (chain) for (const i of tangentChain(topo, rows, out)) out.add(i);
    return [...out];
  }
  function faceIndex(s, sel) {
    const rows = rowsOf(s);
    if (Number.isInteger(sel) && rows.faces[sel]) return sel;
    if (typeof sel === 'string') { const f = rows.faces.find((x) => x.name === sel); if (f) return f.index; }
    if (sel && isVec(sel.at)) return call('faceAt', s.h, sel.at).face;
    throw bad('open');
  }
  const curveList = (list, arg) => { if (!Array.isArray(list) || !list.length) throw bad(arg); return list.map((c) => { const n = nativeCurve(c); if (!n) throw bad(arg); return n; }); };

  /** How often the binding has taken its own point of a face because SMLib found none (bind_core.cpp insidePoint; a module
   *  built before the count was added: always 0). */
  function insideFallbacks() {
    if (!M || typeof M.insideFallbacks !== 'function') return 0;
    try { return M.insideFallbacks(); } catch (e) { throw crashed(e); }
  }
  /** A solid the kernel made from curves (extrude, tapered extrude, revolve, sweep, loft). The binding names its faces by a point
   *  inside each; where SMLib found no such point the binding took one of its own (insidePoint's fallback). A result that came
   *  about that way is handed out only verified, like a direct edit or a draft (cause 'build_unverified'). */
  function made(build) {
    const before = insideFallbacks(), done = build();
    if (insideFallbacks() === before) return done;
    const out = verified(done);
    out.insideFallback = true;
    return out;
  }
  function feature(name, solid, args = {}, opts = {}) {
    if (!M) throw new KernelError('krn.err.not_ready', {});
    if (!FEATURES.includes(name)) throw unsupported('features.' + name);
    const t0 = now(), tag = typeof args.name === 'string' && args.name ? args.name : name;
    // a round whose radius follows stops along one edge at a time (blend.js): { radii: [[fraction, radius], …] }, on the edge in the direction of its curve
    if (name === 'fillet' && (args.radii !== undefined || args.section !== undefined)) return blendFeature(blendApi(), name, solid, args, opts);
    // two chamfer distances, a distance and an angle, or a distance that runs along the edge: SMLib's chamfer says none of these
    if (name === 'chamfer' && (args.distance2 !== undefined || args.angle !== undefined || args.distanceEnd !== undefined)) return blendFeature(blendApi(), name, solid, args, opts);
    if (name === 'fillet' || name === 'chamfer') {
      // EVERY edge of a convex flat-faced solid where some corner joins more than three edges: SMLib's corner patch there is not
      // the rolling ball's, so the solid is made as the ball makes it (round-all.js). The same is tried when the filleter fails.
      const whole = name === 'fillet' && args.radius2 === undefined ? everyEdge(solid, args) : null;
      if (whole && whole.many) { try { return { ...blendApi().finish(roundAll(blendApi(), solid, args.radius), opts), roundedAll: true }; } catch (_) { /* the filleter's turn */ } }
      try { return filleter(); } catch (e) {
        if (whole && M) { try { return { ...blendApi().finish(roundAll(blendApi(), solid, args.radius), opts), roundedAll: true }; } catch (_) { /* below */ } }
        // the kernel's own filleter failed (or left no solid): the same blend made as a tool solid and a Boolean, for the edges
        // that allow it (blend.js). When that cannot be done either, the filleter's refusal is the one thrown.
        if (!(e instanceof KernelError) || !e.vars || !['fillet_failed', 'chamfer_failed', 'not_solid', 'fillet_unverified'].includes(e.vars.cause) || !M) throw e;
        if (args.radius2 !== undefined) { try { return rollingCone(); } catch (_) { throw e; } }
        try { return { ...blendFeature(blendApi(), name, solid, args, opts), blendedByTool: true }; } catch (_) { /* the next way */ }
        if (name !== 'fillet' || !M) throw e;
        try { return swallowing(); } catch (_) { throw e; }
      }
    }
    /**
     * A radius that runs linearly along one straight edge between flat faces, where the kernel's own variable round is not the
     * rolling ball's: the ball's envelope there is a cone, cut as a tool (blend.js, coneBlend), and held to the same check.
     */
    function rollingCone() {
      const s = entry(solid), idx = edgeIndices(s, args.edges, !!args.chain);
      if (idx.length !== 1 || !(isNum(args.radius) && args.radius > 0 && isNum(args.radius2) && args.radius2 > 0)) throw new KernelError('krn.err.failed', { cause: 'fillet_failed', vars: {} });
      const row = rowsOf(s).edges.find((x) => x.index === idx[0]), t = topoLite(s), v = t.edges[idx[0]].v;
      const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      const first = far(t.vertices[v[0]], row.a) <= far(t.vertices[v[0]], row.b) ? 0 : 1;
      const res = coneBlend(blendApi(), solid, idx[0], { [v[first]]: args.radius, [v[1 - first]]: args.radius2 }, tag + '.fillet');
      let why;
      try { why = ballFault(s, entry(res.solid), tag, idx, args.radius, args.radius2); } catch (x) { if (M) drop(entry(res.solid)); throw x; }
      if (why) { drop(entry(res.solid)); throw new KernelError('krn.err.failed', { cause: 'fillet_unverified', vars: { why } }); }
      return { ...blendApi().finish({ ...res, picked: 1 }, opts), variable: true, rolledCone: true };
    }
    /**
     * A round over two parallel straight edges of one face that is too narrow for the ball: the ball cannot touch that face, it
     * rolls on the faces beyond the two edges and the face is gone. The round is cut as a tool between those two faces
     * (blend.js, acrossBlend). Handed out only when nothing of the face is left and every new face is a cylinder of the radius:
     * were the face wide enough to keep a strip, the cut would leave it.
     */
    function swallowing() {
      const s = entry(solid), size = args.radius, idx = edgeIndices(s, args.edges, !!args.chain), rows = rowsOf(s);
      const refuse = (why) => new KernelError('krn.err.failed', { cause: 'fillet_unverified', vars: { why } });
      const picked = idx.map((i) => rows.edges.find((x) => x.index === i)), on = new Map();
      for (const x of picked) for (const f of x.faces) { if (!on.has(f)) on.set(f, []); on.get(f).push(x); }
      const gone = [...on].filter(([, list]) => list.length === 2);
      if (!gone.length || picked.length !== 2 * gone.length || [...on.values()].some((list) => list.length > 2)) throw refuse('no_swallowed_face');
      const api = blendApi(), had = new Set(rows.faces.map((f) => f.name));
      let cur = solid, res = null;
      try {
        for (const [name, pair] of gone) {
          const beyond = pair.map((x) => x.faces.find((f) => f !== name));
          const now_ = api.edges(cur).edges, face = api.topology(cur).faces.findIndex((f) => f.name === name);
          const two = beyond.map((b) => now_.filter((x) => x.faces.includes(name) && x.faces.includes(b)));
          if (face < 0 || two.some((list) => list.length !== 1)) throw refuse('no_swallowed_face');
          const next = acrossBlend(api, cur, face, two.map((list) => list[0].index), { kind: 'fillet', radius: size });
          if (cur !== solid) api.dispose(cur);
          cur = next.solid; res = next;
        }
        const t = api.topology(cur);
        if (t.faces.some((f) => gone.some(([name]) => f.name === name))) throw refuse('face_left');
        for (const f of t.faces) if (!had.has(f.name) && !(f.s.kind === 'cylinder' && Math.abs(f.s.r - size) <= 1e-9 * (1 + size))) throw refuse('not_the_ball');
        cur = solid;
        return { ...api.finish({ ...res, picked: idx.length }, opts), swallowed: gone.length };
      } finally { if (cur !== solid && M) try { api.dispose(cur); } catch (_) { /* gone */ } }
    }
    function filleter() {
      const s = entry(solid), size = name === 'fillet' ? args.radius : args.distance;
      if (!(isNum(size) && size > 0)) throw bad(name === 'fillet' ? 'radius' : 'distance');
      const idx = edgeIndices(s, args.edges, !!args.chain);
      // a round is handed out only when its new faces are where the rolling ball puts them (see ballFault)
      const rounded = (res, radius2) => {
        if (name !== 'fillet') return res;
        let why;
        try { why = ballFault(s, entry(res.solid), tag, idx, size, radius2); } catch (e) { if (M) drop(entry(res.solid)); throw e; }
        if (why) { drop(entry(res.solid)); throw new KernelError('krn.err.failed', { cause: 'fillet_unverified', vars: { why } }); }
        return res;
      };
      if (args.radius2 !== undefined && args.radius2 !== null) {
        if (name !== 'fillet') throw bad('radius2');
        if (!(isNum(args.radius2) && args.radius2 > 0)) throw bad('radius2');
        if (typeof M.filletVar !== 'function') throw unsupported('features.fillet.radius2');
        return rounded(finish(t0, call('filletVar', s.h, idx, size, args.radius2, tag).solid, s.name, opts, { picked: idx.length, variable: true }, s.aka), args.radius2);
      }
      return rounded(finish(t0, call('fillet', s.h, idx, size, name === 'fillet' ? 1 : 0, tag).solid, s.name, opts, { picked: idx.length }, s.aka));
    }
    if (name === 'draft') {
      const s = entry(solid), faces_ = (Array.isArray(args.faces) ? args.faces : []).map((f) => faceIndex(s, f));
      let first = null;
      if (args.parting !== true) {
        // the Boolean way serves faces that bound a convex body; else the kernel's own local operation (bind_draft.cpp)
        try { return blendApi().finish(draftFeature(blendApi(), solid, { ...args, faces: faces_ }), opts); } catch (e) {
          if (!(e instanceof KernelError) || !e.vars || !/^draft_(face_not_flat|not_convex|unbounded)$/.test(e.vars.cause)) throw e;
          first = e;
        }
        if (M && typeof M.draftFaces === 'function') try { return localDraft(t0, s, faces_, args, opts); } catch (x) {
          if (!M || !(x instanceof KernelError) || (x.vars && x.vars.cause === 'engine_crash')) throw x;
        }
      }
      // a whole wall loop (tangent walls, a pocket, a boss, walls that run out): its prism is taken out and the drafted one put in
      try { return wallDraft(t0, s, faces_, args, opts); } catch (x) {
        if (!first || !M || !(x instanceof KernelError) || (x.vars && x.vars.cause === 'engine_crash')) throw x;
        throw first;
      }
    }
    if (name === 'shell') {
      const s = entry(solid);
      if (!(isNum(args.thickness) && args.thickness !== 0)) throw bad('thickness');
      const open = (Array.isArray(args.open) ? args.open : []).map((f) => faceIndex(s, f));
      const own = new Map((Array.isArray(args.faces) ? args.faces : []).map((f) => { if (!(isNum(f.thickness) && f.thickness > 0)) throw bad('faces'); return [faceIndex(s, f), f.thickness]; }));
      const checkable = !!M && typeof M.offsetWall === 'function';
      if (own.size && !checkable) throw unsupported('features.shell.faces');
      let first = null;
      // through a curved opening the walls run on to the opening's surface (the kernel's shell ends them at its edge when they are
      // tangent to it): the cut is tried first there
      let cutFirst = false;
      if (open.length && checkable && !own.size) {
        const fs = call('topology', s.h, false).faces;
        cutFirst = open.some((i) => fs[i] && fs[i].s.kind !== 'plane');
      }
      if (cutFirst) { try { return offsetOps().wall(t0, s, open, args.thickness, own, tag, opts); } catch (e) { if (!(e instanceof KernelError) || !M || (e.vars && e.vars.cause === 'engine_crash')) throw e; } }
      if (!own.size) {
        try {
          const res = shellKernel(t0, s, open, args.thickness, tag, opts);
          if (!checkable) return res;
          const kept = [...Array(call('stats', s.h).faces).keys()].filter((i) => !open.includes(i));
          // checked on a copy: meshing a solid at the check's fine angle changes how the kernel meshes it afterwards, and the Front-plane
          // shell then showed one edge apart in the display mesh
          let copy = null;
          try {
            // no shell takes away a face it was not asked to open: a result without one is not a wall (seen: a cap whose outer
            // sphere went, leaving the cavity alone, 37 mm³ for 958)
            const left = call('topology', entry(res.solid).h, false).faces, src = topoOf(s).faces;
            if (kept.some((i) => ['plane', 'cylinder', 'cone', 'sphere', 'torus'].includes(src[i].s.kind) && !left.some((f) => sameSurface(src[i].s, f.s, 1e-6)))) {
              throw new KernelError('krn.err.failed', { cause: 'shell_unverified', vars: { why: 'face_lost' } });
            }
            copy = transform(res.solid, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], { measure: false }).solid; offsetOps().checkWall(s, entry(copy), kept, () => Math.abs(args.thickness), args.thickness > 0, 1);
            // fitted faces where the section of a turned or extruded body gives the true ones
            const better = res.method === 'exact' ? null : offsetOps().exactWall(t0, s, open, args.thickness, tag, opts);
            if (!better) return res;
            drop(entry(res.solid));
            return better;
          }
          catch (e) { drop(entry(res.solid)); throw e; }
          finally { if (copy && M) drop(entry(copy)); }
        } catch (e) { if (!(e instanceof KernelError) || !checkable || !M || (e.vars && e.vars.cause === 'engine_crash')) throw e; first = e; }
      }
      try { return offsetOps().wall(t0, s, open, args.thickness, own, tag, opts); } catch (e) { throw first || e; }
    }
    if (name === 'offset') {
      const s = entry(solid);
      if (args.sides) return offsetSides(t0, s, args.distance, args.sides, opts);
      if (args.ellipsoid !== undefined) return offsetEllipsoid(t0, s, args, tag, opts);
      if (args.corners === 'round') return offsetOps().offset(t0, s, args.distance, 'round', tag, opts);
      // sharp: the faces rebuilt one for one (names kept), else the kernel's own extended offset, checked
      try { return offsetWhole(t0, s, args.distance, opts); } catch (e) {
        if (!(e instanceof KernelError) || !e.vars || !/^offset_(faces|kernel|cuts|empty)$/.test(e.vars.cause) || !M || typeof M.offsetBrep !== 'function') throw e;
        try { return offsetOps().offset(t0, s, args.distance, 'sharp', tag, opts); } catch (_) { throw e; }
      }
    }
    if (name === 'thicken') { const s = entry(solid); return offsetOps().thicken(t0, s, args.thickness, args.both === true, args.corners, tag, opts); }
    if (['deleteFaces', 'moveFaces', 'offsetFaces', 'sew', 'scale'].includes(name) && typeof M[name === 'scale' ? 'scaleSolid' : name === 'sew' ? 'sewFaces' : name] !== 'function') throw unsupported(name);
    if (name === 'sew') {
      if (!Array.isArray(args.faces) || !args.faces.length) throw bad('faces');
      const list = args.faces.map((f) => (f.solid ? { solid: entry(f.solid).h } : f.planar ? { planar: curveList(f.planar, 'faces') }
        : f.revolve ? { revolve: { ...f.revolve, curve: curveList([f.revolve.curve], 'faces')[0] } } : f));
      const done = finish(t0, call('sewFaces', list).solid, opts.name, opts, {});
      return verified(done);
    }
    if (name === 'scale') {
      const s = entry(solid), k = isNum(args.factor) ? [args.factor, args.factor, args.factor] : args.factors;
      if (!isVec(k) || !k.every((x) => x > 0)) throw bad('factors');
      if (args.center !== undefined && !isVec(args.center)) throw bad('center');
      return verified(finish(t0, call('scaleSolid', s.h, args.center || [0, 0, 0], k).solid, s.name, opts, {}, s.aka));
    }
    if (name === 'deleteFaces') {
      const s = entry(solid);
      if (!Array.isArray(args.faces) || !args.faces.length) throw bad('faces');
      const picked = args.faces.map((f) => faceIndex(s, f));
      return firstVerified([1, 4, 5, 6, 7].map((way) => () => directEdit(t0, s, picked, call('deleteFaces', s.h, picked, way), opts)));
    }
    if (name === 'moveFaces' || name === 'offsetFaces') {
      const s = entry(solid), offset = name === 'offsetFaces';
      if (!Array.isArray(args.faces) || !args.faces.length) throw bad('faces');
      if (offset ? !(isNum(args.distance) && args.distance !== 0) : !(isVec(args.vector) && Math.hypot(...args.vector) > 0)) throw bad(offset ? 'distance' : 'vector');
      const picked = args.faces.map((f) => faceIndex(s, f));
      return firstVerified((offset ? [1, 2] : [1, 3, 2, 4]).map((way) => () => movedEdit(t0, s, picked, offset, offset ? args.distance : args.vector, way, opts)));
    }
    if (name === 'extrude') {
      if (!isVec(args.direction)) throw bad('direction');
      if (!(isNum(args.distance) && args.distance > 0)) throw bad('distance');
      if (args.taper) {
        // draft on the sides: SMLib's own taper extrusion (radians, > 0 inward)
        if (!(isNum(args.taper) && Math.abs(args.taper) < Math.PI * 89 / 180)) throw bad('taper');
        if (typeof M.extrudeTaper !== 'function') throw unsupported('features.extrude.taper');
        return made(() => finish(t0, call('extrudeTaper', curveList(args.profile, 'profile'), args.direction, args.distance, args.taper * 180 / Math.PI, tag).solid, tag, opts));
      }
      return made(() => finish(t0, call('extrude', curveList(args.profile, 'profile'), args.direction, args.distance, tag).solid, tag, opts));
    }
    if (name === 'revolve') {
      if (!isVec(args.base)) throw bad('base');
      if (!isVec(args.axis)) throw bad('axis');
      const angle = args.angle === undefined ? 2 * Math.PI : args.angle;
      if (!(isNum(angle) && angle > 0)) throw bad('angle');
      return made(() => finish(t0, call('revolve', curveList(args.profile, 'profile'), args.base, args.axis, angle, tag).solid, tag, opts));
    }
    if (name === 'hull' || name === 'minkowski') return hullFeature(t0, name, solid, args, tag, opts);
    if (name === 'sweepSolid') return sweepSolid(t0, entry(solid), args, tag, opts);
    if (name === 'sweep' && args.scale !== undefined) return sweepScaled(t0, args, tag, opts);
    if (name === 'sweep') return made(() => finish(t0, sweep(curveList(args.profile, 'profile'), curveList(args.path, 'path'), tag, args.frames === true, args.tol).solid, tag, opts));
    if (name === 'surfaceSolid' || name === 'screw') {
      const r = finish(t0, surfaceFeature(call, bad, name, args, tag), tag, opts);
      if (name === 'screw') entry(r.solid).twisted = true;
      return r;
    }
    // loft
    if (!Array.isArray(args.sections) || args.sections.length < 2) throw bad('sections');
    const degree = args.degree === undefined ? 1 : args.degree;
    if (![1, 2, 3].includes(degree)) throw bad('degree');
    if (args.guides || args.sections.some((sec) => Array.isArray(sec) && sec.some((c) => c && c.kind === 'point'))) {
      if (degree !== 1 || args.sections.length !== 2) throw bad('sections');
      const r = finish(t0, surfaceFeature(call, bad, 'surfaceSolid', { faces: loftFaces(args.sections, args.guides) }, tag), tag, opts);
      if (args.guides) entry(r.solid).twisted = true;     // walls between curved guides are meshed as a screw's are
      return r;
    }
    return made(() => finish(t0, call('loft', args.sections.map((sec) => curveList(sec, 'sections')), degree, tag).solid, tag, opts));
  }

  /**
   * A round's new faces against what a round is: at every point, the ball of the radius that sits on the face's normal there
   * touches two faces of the source at that radius. SMLib can answer with other surfaces (a corner patch where four rounds
   * meet; a variable radius that is not the one asked for) and say it succeeded. Cylinders, spheres and tori say their radius
   * themselves; a free-form face is sampled, its points and normals taken from its own record. radius2: the radius runs
   * linearly along each picked edge, which this can say only of straight edges. → null, or what is wrong.
   */
  function ballFault(src, res, tag, picked, radius, radius2) {
    const st = call('stats', res.h), topo = call('topology', res.h, false), before = topoLite(src);
    const had = new Set(before.faces.map((f) => f.name));
    const made = topo.faces.map((f, i) => [f, i]).filter(([f]) => !had.has(f.name) && (f.name.startsWith(tag + '.fillet') || f.name.startsWith(tag + '.corner')));
    if (!made.length) return null;
    const variable = radius2 !== undefined && radius2 !== null;
    // the radius at a place along a picked edge: for a straight edge or a circular arc, how far along the point is and the
    // edge's direction there; a variable round on any other curve cannot be checked and is not handed out
    let along = null;
    if (variable) {
      const rows = rowsOf(src).edges;
      along = picked.map((i) => {
        const e = before.edges[rows.find((x) => x.index === i).index];
        if (e && e.c.kind === 'line') {
          const u = before.vertices[e.v[0]], d = before.vertices[e.v[1]].map((x, k) => x - u[k]), L = Math.hypot(...d), h = d.map((x) => x / L);
          return (p) => ({ t: p.reduce((q, x, k) => q + (x - u[k]) * h[k], 0) / L, h });
        }
        if (e && e.c.kind === 'circle') {
          const { c, x, y } = e.c, [t0, t1] = e.t;
          return (p) => {
            const q = p.map((v, k) => v - c[k]), th = Math.atan2(q.reduce((a, v, k) => a + v * y[k], 0), q.reduce((a, v, k) => a + v * x[k], 0));
            const turn = 2 * Math.PI, from = ((th - t0) % turn + turn) % turn;
            return { t: (from > (t1 - t0) + (turn - (t1 - t0)) / 2 ? from - turn : from) / (t1 - t0), h: x.map((v, k) => -Math.sin(th) * v + Math.cos(th) * y[k]) };
          };
        }
        return null;
      });
      if (along.some((e) => !e)) return 'variable_on_curve';
    }
    const all = before.faces.map((_, i) => i);
    // a variable round is a fitted surface: it is held to a thousandth of its mean radius, a constant one to the body tolerance
    const tol = variable ? Math.max(10 * (st.tol || 1e-5), 5e-4 * (radius + radius2)) : Math.max(10 * (st.tol || 1e-5), 1e-6 * radius);
    for (const [f, i] of made) {
      const rec = f.s;
      if (!variable && (rec.kind === 'cylinder' || rec.kind === 'sphere' || rec.kind === 'torus')) { if (Math.abs(rec.r - radius) <= tol) continue; return 'radius'; }
      // a cone is what a ball of linearly running radius rolls between flat faces: sampled like a free-form face, from its record
      if (rec.kind !== 'nurbs' && !(variable && rec.kind === 'cone')) return 'surface_' + rec.kind;
      const samples = rec.kind === 'cone' ? coneSamples(rec, topo.vertices, 24) : surfaceSamples(rec, 24);
      const d = call('facesDistance', res.h, [i], samples.flatMap((x) => x.p)).d;
      const on = thinned(samples.filter((_, k) => d[k][0] <= tol), 80);
      if (!on.length) return 'no_sample';
      let bad = 0;
      const off = [];   // constant radius: points whose own normal does not lead to the ball's center
      for (const { p, n } of on) {
        let ok = false;
        for (const side of [1, -1]) {
          const touches = (c, r) => call('facesDistance', src.h, all, c).d[0].filter((x) => Math.abs(x - r) <= tol).length >= 2;
          if (!variable) { ok = touches([0, 1, 2].map((k) => p[k] - side * radius * n[k]), radius); if (ok) break; continue; }
          // the radius runs from one end of the edge to the other (either way round); the section there is a circle square to
          // the edge (SMLib's), or the ball's own (the center then lies along the normal itself)
          ok = along.some((place) => [[radius, radius2], [radius2, radius]].some(([r0, r1]) => {
            const { h } = place(p), d0 = n.reduce((q, x, k) => q + x * h[k], 0), m = n.map((x, k) => x - d0 * h[k]), l = Math.hypot(...m);
            const fits = (dir) => {
              let t = place(p).t, c, r;
              for (let it = 0; it < 20; it++) { r = r0 + (r1 - r0) * t; c = p.map((x, k) => x - side * r * dir[k]); const next = place(c).t; if (Math.abs(next - t) < 1e-12) break; t = next; }
              return t > -0.05 && t < 1.05 && r > 0 && touches(c, r);
            };
            return (l > 1e-6 && fits(m.map((x) => x / l))) || fits(n);
          }));
          if (ok) break;
        }
        if (!ok && !variable) off.push({ p, n });
        else if (!ok && ++bad > 0) return 'not_the_ball';
      }
      if (off.length && !centersFound(src, all, off, radius, tol)) return 'not_the_ball';
    }
    return null;
  }
  /**
   * A fitted blend surface is right in its points to far better than in its normals, so p - r·n misses the ball's center by the
   * normal's error. The center itself is solved for: the point nearest that first guess which is at the radius from two source
   * faces (their distances' gradients taken by differences, Newton's least step). It must stay by the guess, and the surface
   * point must then be at the radius from it, to the thousandth of the radius a fitted surface is held to.
   */
  function centersFound(src, all, points, radius, tol) {
    const h = 1e-4 * radius, near = 0.05 * radius, fit = 1e-3 * radius;
    const dist = (cs) => call('facesDistance', src.h, all, cs.flatMap((c) => [c, [c[0] + h, c[1], c[2]], [c[0], c[1] + h, c[2]], [c[0], c[1], c[2] + h]]).flat()).d;
    let open = points.flatMap(({ p, n }, k) => [1, -1].map((side) => ({ k, p, start: p.map((x, j) => x - side * radius * n[j]) })));
    const first = call('facesDistance', src.h, all, open.flatMap((o) => o.start)).d;
    open = open.flatMap((o, i) => {
      const f = first[i].map((d, j) => [Math.abs(d - radius), j]).filter((x) => x[0] <= near).sort((a, b) => a[0] - b[0]).slice(0, 4).map((x) => x[1]);
      return f.flatMap((a, x) => f.slice(x + 1).map((b) => ({ k: o.k, p: o.p, start: o.start, c: o.start.slice(), pair: [a, b] })));
    });
    const found = new Set();
    for (let it = 0; it < 6 && open.length; it++) {
      const d = dist(open.map((o) => o.c));
      open = open.filter((o, i) => {
        const at = d[4 * i], [a, b] = o.pair, r = [at[a] - radius, at[b] - radius];
        if (Math.abs(r[0]) <= tol && Math.abs(r[1]) <= tol) {
          if (Math.abs(Math.hypot(...o.c.map((x, j) => x - o.p[j])) - radius) <= Math.max(tol, fit)) found.add(o.k);
          return false;
        }
        const g = o.pair.map((f) => [1, 2, 3].map((j) => (d[4 * i + j][f] - at[f]) / h));
        const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
        const A = dot(g[0], g[0]), B = dot(g[0], g[1]), C = dot(g[1], g[1]), det = A * C - B * B;
        if (!(det > 1e-4 * A * C)) return false;   // the two faces face one way here: no crossing to solve for
        const l0 = (C * r[0] - B * r[1]) / det, l1 = (A * r[1] - B * r[0]) / det;
        o.c = o.c.map((x, j) => x - l0 * g[0][j] - l1 * g[1][j]);
        return Math.hypot(...o.c.map((x, j) => x - o.start[j])) <= near;
      });
      open = open.filter((o) => !found.has(o.k));
    }
    return points.every((_, k) => found.has(k));
  }
  const thinned = (list, n) => { if (list.length <= n) return list; const step = list.length / n; return Array.from({ length: n }, (_, i) => list[Math.floor(i * step)]); };

  /** Points and unit normals of a free-form surface record on an n by n grid inside its domain. */
  /** Points of a cone record with their unit normals, over the heights the body's vertices span: [{ p, n }]. */
  function coneSamples(rec, vertices, n) {
    const z = rec.z, l = Math.hypot(...z), k = z.map((x) => x / l), h = vertices.map((p) => (p[0] - rec.o[0]) * k[0] + (p[1] - rec.o[1]) * k[1] + (p[2] - rec.o[2]) * k[2]).filter((x) => x > 0);
    if (!h.length) return [];
    const h0 = Math.min(...h), h1 = Math.max(...h), ref = Math.abs(k[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0];
    let x = [k[1] * ref[2] - k[2] * ref[1], k[2] * ref[0] - k[0] * ref[2], k[0] * ref[1] - k[1] * ref[0]]; const lx = Math.hypot(...x); x = x.map((q) => q / lx);
    const y = [k[1] * x[2] - k[2] * x[1], k[2] * x[0] - k[0] * x[2], k[0] * x[1] - k[1] * x[0]], out = [], ta = Math.tan(rec.a), ca = Math.cos(rec.a), sa = Math.sin(rec.a);
    for (let i = 0; i < n; i++) for (let j = 0; j < 2 * n; j++) {
      const hh = h0 + (h1 - h0) * (i + 0.5) / n, f = Math.PI * (j + 0.5) / n, r = [0, 1, 2].map((q) => Math.cos(f) * x[q] + Math.sin(f) * y[q]);
      out.push({ p: [0, 1, 2].map((q) => rec.o[q] + hh * k[q] + hh * ta * r[q]), n: [0, 1, 2].map((q) => ca * r[q] - sa * k[q]) });
    }
    return out;
  }
  function surfaceSamples(rec, n) {
    const basis = (knots, deg, count, u) => {
      let k = deg;
      while (k < count - 1 && u >= knots[k + 1]) k++;
      const N = [[1]];
      const left = [], right = [];
      for (let j = 1; j <= deg; j++) {
        left[j] = u - knots[k + 1 - j]; right[j] = knots[k + j] - u;
        const row = new Array(j + 1).fill(0);
        for (let r = 0; r < j; r++) { const t = N[j - 1][r] / (right[r + 1] + left[j - r]); row[r] += right[r + 1] * t; row[r + 1] += left[j - r] * t; }
        N.push(row);
      }
      const D = N[deg].map((_, r) => {
        const lo = r > 0 ? N[deg - 1][r - 1] / (knots[k + r] - knots[k - deg + r]) : 0;
        const hi = r < deg ? N[deg - 1][r] / (knots[k + r + 1] - knots[k - deg + r + 1]) : 0;
        return deg * (lo - hi);
      });
      return { first: k - deg, N: N[deg], D };
    };
    const { du, dv, ku, kv, cps, w } = rec, nu = ku.length - du - 1, nv = kv.length - dv - 1, out = [];
    for (let i = 0; i < n; i++) {
      const bu = basis(ku, du, nu, ku[du] + (ku[nu] - ku[du]) * (i + 0.5) / n);
      for (let j = 0; j < n; j++) {
        const bv = basis(kv, dv, nv, kv[dv] + (kv[nv] - kv[dv]) * (j + 0.5) / n);
        const S = [0, 0, 0, 0], Su = [0, 0, 0, 0], Sv = [0, 0, 0, 0];
        for (let a = 0; a <= du; a++) for (let b = 0; b <= dv; b++) {
          const k = (bu.first + a) * nv + bv.first + b, wk = w ? w[k] : 1;
          const h = [cps[3 * k] * wk, cps[3 * k + 1] * wk, cps[3 * k + 2] * wk, wk];
          for (let c = 0; c < 4; c++) { S[c] += bu.N[a] * bv.N[b] * h[c]; Su[c] += bu.D[a] * bv.N[b] * h[c]; Sv[c] += bu.N[a] * bv.D[b] * h[c]; }
        }
        const p = [0, 1, 2].map((c) => S[c] / S[3]), a = [0, 1, 2].map((c) => (Su[c] - Su[3] * p[c]) / S[3]), b = [0, 1, 2].map((c) => (Sv[c] - Sv[3] * p[c]) / S[3]);
        const m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...m);
        if (l > 1e-12 * Math.hypot(...a) * Math.hypot(...b) && l > 0) out.push({ p, n: m.map((x) => x / l) });
      }
    }
    return out;
  }


  /**
   * Everything a solid passes through as it moves (bind_sweep.cpp: the faces are split where the solid touches its own envelope,
   * the swept solid is built from SMLib's surfaces and HELD against its definition before it is handed out). Ways are tried in
   * turn: one sewn shell over the whole motion, the same in half-turns united, then the swept fronts united with the solid. When
   * none passes the verification the sweep is refused (krn.err.failed, the last cause).
   */
  function sweepSolid(t0, s, args, tag, opts) {
    const m = args && args.motion, T = 2 * Math.PI;
    if (!m || typeof m !== 'object') throw bad('motion');
    if (m.kind === 'general') return motionSweep(t0, s, m, tag, opts);
    let base = [0, 0, 0], axis = [0, 0, 1], angle = 0, advance = [0, 0, 0];
    if (m.kind === 'translate') {
      if (!isVec(m.vector) || !(Math.hypot(...m.vector) > 0)) throw bad('vector');
      advance = m.vector;
    } else if (m.kind === 'rotate' || m.kind === 'screw') {
      if (!isVec(m.base)) throw bad('base');
      if (!isVec(m.axis) || !(Math.hypot(...m.axis) > 0)) throw bad('axis');
      const l = Math.hypot(...m.axis);
      let z = m.axis.map((x) => x / l);
      base = m.base;
      if (m.kind === 'rotate') { if (!(isNum(m.angle) && m.angle !== 0)) throw bad('angle'); angle = m.angle; }
      else {
        if (!(isNum(m.pitch) && m.pitch >= 0)) throw bad('pitch');
        if (!(isNum(m.turns) && m.turns !== 0)) throw bad('turns');
        angle = m.turns * T * (m.leftHanded ? -1 : 1);
        // the advance runs along the axis as turns > 0 whichever the hand
        advance = z.map((x) => x * m.pitch * m.turns);
      }
      if (angle < 0) { angle = -angle; z = z.map((x) => -x); }
      axis = z;
    } else throw bad('motion');
    // [how, step] (bind_sweep.cpp): the plain tracing of the grazing curves first, then the careful one (how + 10)
    // a screw of several turns that is not one plain shell is next asked for as its first turns with the rest as copies (how +
    // 100, repeatedScrew: the kernel refuses at once, "not_periodic", when the solid is too tall for its lead to leave whole
    // leads over)
    const many = angle > 2.5 * T && Math.hypot(...advance) > 0;
    // how + 20: the faces split along the grazing curves by our own cut (bind_sweep.cpp splitOwn: the curves parted at their
    // pinch and fold points, where SMLib's imprint fails), then one shell stitched (23), one shell sewn (21), our own
    // arrangement (26). After every other way, so that nothing another way already builds changes.
    const OWN = [23, 21, 26];
    const ways = args.way ? [args.way] : angle > 0
      ? [[1, T], ...(many ? [[105, 1e9], [106, 1e9]] : []), [5, 1e9], [1, Math.PI], [2, Math.PI], [2, Math.PI / 2], [11, T], [11, 1e9], [15, 1e9], [13, T], [12, Math.PI], [6, 1e9], [16, 1e9], ...OWN.map((h) => [h, 1e9])]
      : [[1, T], [15, T], [5, T], [2, T], [11, T], [13, T], [12, T], [6, T], [16, T], ...OWN.map((h) => [h, T])];
    // (6, 16: the shell cut where it passes through itself by our own arrangement, bind_arrange.cpp; tried last, so that nothing
    // that another way already builds changes. 8, the same with no face split along the grazing curves first, is not among
    // them yet: it runs only when asked for by args.way)
    let last = null;
    for (const [how, step] of ways) {
      let r;
      try { r = call('solidSweep', s.h, base, axis, angle, advance, step, how, tag); } catch (e) {
        if (!(e instanceof KernelError) || e.code === 'krn.err.args' || (e.vars && e.vars.cause === 'engine_crash')) throw e;
        last = e; continue;
      }
      const out = finish(t0, r.solid, s.name, opts);
      if (angle > 0) entry(out.solid).twisted = true;
      return out;
    }
    throw last;
  }

  /**
   * A one-faced smooth solid (ball, torus, ellipsoid) through a motion that is no slide, turn or screw: m.steps, applied in order,
   * each { turn: { base, axis, angle: [a0, a1, a2] } } or { slide: [v0, v1, v2] } over t in [0, 1] (bind_sweep.cpp GMotion).
   * A flat-faced solid (a polyhedron, convex or not) goes to polyMotion below instead.
   */
  function motionSweep(t0, s, m, tag, opts) {
    if (!Array.isArray(m.steps) || !m.steps.length) throw bad('motion');
    // a flat-faced solid (planar faces, straight edges) has a builder of its own
    if (M && typeof M.motionPoly === 'function') {
      let parts = 0;
      try { parts = call('motionPolyParts', s.h).parts; } catch (e) {
        if (!(e instanceof KernelError) || e.code !== 'krn.err.failed' || !e.vars || !e.vars.vars || e.vars.vars.where !== 'poly_tool') throw e;
      }
      if (parts) return polyMotion(t0, s, m, parts, tag, opts);
    }
    const flat = [];
    for (const st of m.steps) {
      if (st.turn) {
        const { base, axis, angle } = st.turn;
        if (!isVec(base) || !isVec(axis) || !Array.isArray(angle) || !angle.every(isNum)) throw bad('motion');
        flat.push(1, ...base, ...axis, angle[0], angle[1] || 0, angle[2] || 0);
      } else if (st.slide) {
        const [v0, v1 = [0, 0, 0], v2 = [0, 0, 0]] = st.slide;
        if (![v0, v1, v2].every(isVec)) throw bad('motion');
        flat.push(0, ...v0, ...v1, ...v2);
      } else throw bad('motion');
    }
    // [spans of time the envelope is cut into, straight to the outer faces]
    let last = null;
    for (const [pieces, outer] of (Array.isArray(m.way) ? [m.way] : [[2, 0], [4, 1], [8, 1], [4, 2]])) {
      let r;
      try { r = call('motionSweep', s.h, flat, pieces, outer, tag); } catch (e) {
        if (!(e instanceof KernelError) || e.code === 'krn.err.args' || (e.vars && e.vars.cause === 'engine_crash')) throw e;
        last = e; if (['one_smooth_face', 'contact_none', 'contact_open', 'contact_changes', 'contact_jumps'].includes(e.vars?.vars?.status)) break;
        continue;
      }
      const out = finish(t0, r.solid, s.name, opts);
      entry(out.solid).twisted = true;
      return out;
    }
    throw last;
  }

  /**
   * A flat-faced solid through a motion of m.steps (bind_motion.cpp): besides turns and slides a step may be
   * { path: { curve, up? } }, a frame riding one Bezier curve (a `nurbs` record of one span, no weights) from its start to its end,
   * x along the tangent, y = up × x (up defaults to +z), the solid carried rigidly from where the frame starts.
   * The solid's convex parts are each swept over spans of the motion's time; a span whose shell fails its verification (it passes
   * through itself) is halved; the spans are united and the whole is verified once more against the swept set, or refused.
   */
  function polyMotion(t0, s, m, parts, tag, opts) {
    const flat = [];
    let turned = 0;
    for (const st of m.steps) {
      if (st.turn) {
        const { base, axis, angle } = st.turn;
        if (!isVec(base) || !isVec(axis) || !Array.isArray(angle) || !angle.every(isNum)) throw bad('motion');
        flat.push(1, ...base, ...axis, angle[0], angle[1] || 0, angle[2] || 0);
        turned += Math.abs(angle[1] || 0) + Math.abs(angle[2] || 0);
      } else if (st.slide) {
        const [v0, v1 = [0, 0, 0], v2 = [0, 0, 0]] = st.slide;
        if (![v0, v1, v2].every(isVec)) throw bad('motion');
        flat.push(0, ...v0, ...v1, ...v2);
      } else if (st.path) {
        const c = st.path.curve, up = st.path.up || [0, 0, 1];
        if (!c || c.kind !== 'nurbs' || !Array.isArray(c.cps) || c.cps.length !== c.degree + 1 || c.cps.length > 12 || !c.cps.every(isVec) || !isVec(up)) throw bad('path');
        if (Array.isArray(c.w) && c.w.some((x) => x !== c.w[0])) throw bad('path');
        flat.push(2, ...up, c.cps.length, ...c.cps.flat());
        turned += Math.PI;
      } else throw bad('motion');
    }
    const free = (h) => { if (M) { try { call('dispose', h); } catch (_) { /* gone */ } } };
    const fatal = (e) => !(e instanceof KernelError) || e.code === 'krn.err.args' || (e.vars && e.vars.cause === 'engine_crash');
    // verified solids that together are what part `p` passes through over [a, b]
    const span = (p, a, b, depth) => {
      let h = null;
      try {
        h = call('motionPoly', s.h, flat, p, a, b, tag).solid;
        call('motionPolyVerify', h, s.h, flat, p, a, b);
        return [h];
      } catch (e) {
        if (h !== null) free(h);
        if (fatal(e) || depth >= 6) throw e;
        const mid = 0.5 * (a + b), left = span(p, a, mid, depth + 1);
        try { return left.concat(span(p, mid, b, depth + 1)); } catch (e2) { left.forEach(free); throw e2; }
      }
    };
    const n0 = Number.isInteger(m.spans) && m.spans > 0 && m.spans <= 64 ? m.spans : Math.max(1, Math.ceil(turned / Math.PI));
    const all = [];
    let acc = null;
    // the whole of it at once by our own arrangement (bind_arrange.cpp), verified
    const arranged = (fine, near) => {
      const h = call('motionPolyArranged', s.h, flat, -1, 0, 1, fine, near, tag).solid;
      try { call('motionPolyVerify', h, s.h, flat, -1, 0, 1); } catch (e) { free(h); throw e; }
      return h;
    };
    // (coarse first: the finer cut costs four times the crossing search, and is only needed where swept faces run close)
    const arrangedAny = (first) => {
      let last = first;
      for (const fine of isNum(m.fine) && m.fine > 0 ? [m.fine] : [48, 96]) { try { return arranged(fine, isNum(m.near) && m.near > 0 ? m.near : 5e-4); } catch (e2) { if (fatal(e2)) throw e2; last = last || e2; } }
      throw last;
    };
    if (m.way === 'arranged') { const out = finish(t0, arrangedAny(null), s.name, opts); entry(out.solid).twisted = true; return out; }
    try {
      for (let p = 0; p < parts; p++) for (let k = 0; k < n0; k++) all.push(...span(p, k / n0, (k + 1) / n0, 0));
      acc = all.shift();
      // a failed union has taken both solids with it
      while (all.length) { const h = all.shift(); try { acc = call('boolean', acc, h, OPS.union, true).solid; } catch (e) { acc = null; throw e; } }
      call('motionPolyVerify', acc, s.h, flat, -1, 0, 1);
    } catch (e) {
      all.forEach(free); if (acc !== null) free(acc);
      acc = null;
      // spans that SMLib's union will not join (they meet face on face and edge on edge): every swept face at once, cut along
      // where they cross by our own arrangement, the outside kept and verified like the other
      if (fatal(e) || typeof M.motionPolyArranged !== 'function') throw e;
      acc = arrangedAny(e);
    }
    const out = finish(t0, acc, s.name, opts);
    entry(out.solid).twisted = true;
    return out;
  }

  /**
   * The faces of a ruled loft between two sections, for the two shapes the kernel's skin does not take.
   * Without guides: the sections have the same number of segments, and a segment may be a point ({ kind: 'point', p }) so that
   * sections with different numbers of corners pair up (a square to a circle, a square to an octagon): a wall per pair.
   * With guides: both sections are straight-sided (or the second a point), guide k runs from corner k of the first to corner k
   * of the second, and the walls are ruled between neighbouring guides, joined at equal parameters.
   */
  function loftFaces(sections, guides) {
    const isPoint = (c) => c && c.kind === 'point', same = (a, b) => a.every((v, k) => Math.abs(v - b[k]) <= 1e-9 * (1 + Math.abs(v)));
    const degenerate = (p) => ({ kind: 'nurbs', degree: 1, knots: [0, 0, 1, 1], cps: [p, p], w: [] });
    const cap = (sec) => { const rim = sec.filter((c) => !isPoint(c)); return rim.length ? [{ kind: 'planar', loops: [rim] }] : []; };
    for (const sec of sections) {
      if (!Array.isArray(sec) || !sec.length) throw bad('sections');
      for (const c of sec) if (isPoint(c) && !isVec(c.p)) throw bad('sections');
    }
    const [a, b] = sections;
    if (guides) {
      if (!Array.isArray(guides) || guides.length < 3 || !guides.every((g) => g && g.kind)) throw bad('guides');
      const corners = (sec) => {
        if (sec.length === 1 && isPoint(sec[0])) return guides.map(() => sec[0].p);
        if (sec.length !== guides.length || !sec.every((c, k) => c.kind === 'line' && same(c.b, sec[(k + 1) % sec.length].a))) throw bad('sections');
        return sec.map((c) => c.a);
      };
      // a guide the engine can read the ends of must run through its two corners (a kernel curve by handle is checked by the sewing)
      const ends = (g) => (g.kind === 'nurbs' ? [g.cps[0], g.cps[g.cps.length - 1]] : g.kind === 'line' ? [g.a, g.b] : null);
      const p0 = corners(a), p1 = corners(b);
      guides.forEach((g, k) => { const e = ends(g); if (e && !(same(p0[k], e[0]) && same(p1[k], e[1]))) throw new KernelError('krn.err.failed', { cause: 'loft_guide_off_section', vars: { guide: k } }); });
      return [...guides.map((g, k) => ({ kind: 'ruled', a: g, b: guides[(k + 1) % guides.length] })), ...cap(a), ...cap(b)];
    }
    if (a.length !== b.length) throw bad('sections');
    const walls = a.map((u, k) => {
      const v = b[k];
      if (isPoint(u) && isPoint(v)) throw bad('sections');
      const [pt, ln] = isPoint(u) ? [u, v] : isPoint(v) ? [v, u] : [null, null];
      if (pt && ln.kind === 'line') return { kind: 'planar', loops: [[{ kind: 'line', a: ln.a, b: ln.b }, { kind: 'line', a: ln.b, b: pt.p }, { kind: 'line', a: pt.p, b: ln.a }]] };
      if (u.kind === 'line' && v.kind === 'line') {
        const e1 = u.b.map((x, i) => x - u.a[i]), e2 = v.a.map((x, i) => x - u.a[i]), e3 = v.b.map((x, i) => x - u.a[i]);
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        if (Math.abs(n[0] * e3[0] + n[1] * e3[1] + n[2] * e3[2]) <= 1e-9 * Math.hypot(...n) * Math.hypot(...e3)) {
          return { kind: 'planar', loops: [[{ kind: 'line', a: u.a, b: u.b }, { kind: 'line', a: u.b, b: v.b }, { kind: 'line', a: v.b, b: v.a }, { kind: 'line', a: v.a, b: u.a }]] };
        }
      }
      return { kind: 'ruled', a: isPoint(u) ? degenerate(u.p) : u, b: isPoint(v) ? degenerate(v.p) : v };
    });
    return [...walls, ...cap(a), ...cap(b)];
  }

  /** Are all the solid's edges asked for? { many } : null. many = some vertex joins more than three of them. */
  function everyEdge(solid, args) {
    if (!(isNum(args.radius) && args.radius > 0) || !Array.isArray(args.edges)) return null;
    const s = entry(solid), n = rowsOf(s).edges.length;
    if (args.edges.length < n || edgeIndices(s, args.edges, !!args.chain).length !== n) return null;
    const topo = topoLite(s), at = new Map();
    for (const r of rowsOf(s).edges) for (const v of topo.edges[r.index].v) at.set(v, (at.get(v) || 0) + 1);
    return { many: [...at.values()].some((k) => k > 3) };
  }

  /** What blend-feature.js calls: this engine's own operations and nothing below them. */
  function blendApi() {
    return {
      KernelError,
      topology: (x) => topoLite(entry(x)),
      feature: (n, x, a) => feature(n, x, a, { measure: false }),
      boolean: (a, b, op) => boolean(a, b, op, { measure: false }),
      measure: (x) => measure(x, { by: 'kernel' }),
      dispose: (x) => drop(entry(x)),
      shells: (x) => call('stats', entry(x).h).shells,
      faces, edges,
      offsetRound: (x, d) => {
        if (typeof M.offsetFull !== 'function') throw unsupported('features.fillet');
        try { return finish(now(), call('offsetFull', entry(x).h, d, false, 'fillet').solid, entry(x).name, { measure: false }); } catch (e) {
          // SMLib's own round offset refused the body: every other way a body is grown round (offset.js), each checked against it
          if (!(e instanceof KernelError) || !M || (e.vars && e.vars.cause === 'engine_crash') || typeof M.offsetBrep !== 'function') throw e;
          return offsetOps().offset(now(), entry(x), d, 'round', 'fillet', { measure: false });
        }
      },
      primitive: (k, a) => primitive(k, a, { measure: false }).solid,
      transform: (x, m) => transform(x, m, { measure: false }).solid,
      points: (x) => { const t = tessellate(x, {}), P = t.mesh.positions, out = []; for (let i = 0; i < P.length; i += 3) out.push([P[i], P[i + 1], P[i + 2]]); return out; },
      select: (x, list, chain) => edgeIndices(entry(x), list, chain),
      finish: (res, opts) => { if (opts.measure !== false) { const m = measure(res.solid); res.volume = m.volume; res.area = m.area; res.centroid = m.centroid; res.measured = { by: m.by, method: m.method }; } return res; },
    };
  }

  /** SMLib's shell; reseamed and tried again when it refuses. */
  function shellKernel(t0, s, open, thickness, tag, opts) {
    let r;
    try { r = call('shell', s.h, open, thickness, tag); } catch (e) {
      // (0.12 phase 3c, measured) SMLib's shell fails or passes on last-digit rounding when an edge of a cylinder or cone face
      // lies ON that face's seam — and its own fillet puts every round's seam on the round's edge. The same solid is then
      // built again from its exact topology with each such face's seam in the middle of the angle the face leaves free
      // (importSolid, seams: 'clear'; same surfaces, same edge curves, same names; nothing is moved or re-fitted) and shelled.
      // The Result says so (`reseamed`: the faces given another seam). When that fails too, the first refusal is the one thrown.
      if (!(e instanceof KernelError) || !e.vars || e.vars.cause !== 'shell_failed' || !M) throw e;
      const again = reseamedShell(s, open, thickness, tag);
      if (!again) throw e;
      return finish(t0, again.solid, s.name, opts, { extendedOffset: again.extendedOffset, reseamed: again.reseamed }, s.aka);
    }
    return finish(t0, r.solid, s.name, opts, { extendedOffset: r.extendedOffset }, s.aka);
  }

  function sheet(kind, args = {}) {
    if (!M) throw new KernelError('krn.err.not_ready', {});
    return offsetOps().sheet(kind, args, (p) => curveList(p, 'profile'), typeof args.name === 'string' && args.name ? args.name : 'sheet');
  }
  /**
   * Grown (or, grow: false, shrunk) by an ellipsoid of semiaxes [a, b, c] along x, y, z: the Minkowski sum with it. A linear map
   * carries a Minkowski sum to the sum of the images, and the ellipsoid is the unit ball stretched by (a, b, c): so the solid is
   * squeezed by (1/a, 1/b, 1/c), offset by 1 with round corners (checked there against the squeezed solid like every offset), and
   * stretched back, all three by the kernel.
   */
  function offsetEllipsoid(t0, s, args, tag, opts) {
    const k = args.ellipsoid;
    if (!isVec(k) || !k.every((x) => x > 0)) throw bad('ellipsoid');
    if (typeof M.scaleSolid !== 'function') throw unsupported('features.offset.ellipsoid');
    const d = args.grow === false ? -1 : 1, held = [];
    try {
      const small = adopt(call('scaleSolid', s.h, [0, 0, 0], k.map((x) => 1 / x)).solid, s.name); held.push(small);
      const grown = entry(offsetOps().offset(0, small, d, 'round', tag, { measure: false }).solid); held.push(grown);
      return verified(finish(t0, call('scaleSolid', grown.h, [0, 0, 0], k).solid, s.name, opts, { offset: d, ellipsoid: k.slice(), corners: 'round' }, null));
    } finally { for (const x of held) if (M && solids.has(x.n)) drop(x); }
  }
  /**
   * feature('sweep', null, { profile, path: [arc] or [line], scale }): the profile carried along the path while it shrinks or grows
   * about the path's own point, its size running linearly along the path (with the angle turned, round an arc) from 1 to `scale`. The profile: closed loops of straight
   * lines in the plane through the arc's axis and its start (the first the outside, the others holes). Each corner then runs
   * along a conical helix about the arc's axis (the kernel's own helix curve, fitted within `tol`, 1e-6 by default), each side
   * sweeps the ruled face between its two corners' helices, and the two ends are the flat profiles: faces the kernel makes and
   * sews. Refused (krn.err.args) for another path or profile, or a corner level with the path (its helix has no rise).
   */
  function sweepScaled(t0, args, tag, opts) {
    const k = args.scale, path = args.path, prof = args.profile;
    if (!(isNum(k) && k > 0 && k !== 1)) throw bad('scale');
    if (!Array.isArray(path) || path.length !== 1 || (path[0].kind !== 'arc' && path[0].kind !== 'line')) throw bad('path');
    if (!Array.isArray(prof) || prof.length < 3 || !prof.every((c) => c && c.kind === 'line' && isVec(c.a) && isVec(c.b))) throw bad('profile');
    if (path[0].kind === 'line') {
      // along a straight path (from its start, where the profile is): every corner runs in a straight line, every side sweeps
      // the flat or ruled face between two of them
      const { a: P0, b: P1 } = path[0];
      if (!isVec(P0) || !isVec(P1) || !(Math.hypot(P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]) > 0)) throw bad('path');
      const far = (p) => [P1[0] + k * (p[0] - P0[0]), P1[1] + k * (p[1] - P0[1]), P1[2] + k * (p[2] - P0[2])];
      const span = Math.max(...prof.map((q) => Math.hypot(q.a[0] - P0[0], q.a[1] - P0[1], q.a[2] - P0[2]))) + Math.hypot(P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]);
      const ln = (a, b) => ({ kind: 'line', a, b }), end = prof.map((q) => ln(far(q.a), far(q.b)));
      const loopsOf = (list) => { const out = []; let cur = []; for (const q of list) { cur.push(q); if (Math.hypot(q.b[0] - cur[0].a[0], q.b[1] - cur[0].a[1], q.b[2] - cur[0].a[2]) <= 1e-9 * span) { out.push(cur); cur = []; } } if (cur.length) throw bad('profile'); return out; };
      const faces = prof.map((q, i) => ({ kind: 'ruled', a: ln(q.a, far(q.a)), b: ln(q.b, far(q.b)) }));
      faces.push({ kind: 'planar', loops: loopsOf(prof) }, { kind: 'planar', loops: loopsOf(end) });
      return verified(finish(t0, surfaceFeature(call, bad, 'surfaceSolid', { faces }, tag), tag, opts));
    }
    const { c, x, y, r, t0: a0, t1: a1 } = path[0], turn = a1 - a0;
    if (!(turn > 0 && turn < 2 * Math.PI)) throw bad('path');
    const V = (p, q, f = 1) => [p[0] + f * q[0], p[1] + f * q[1], p[2] + f * q[2]], dot3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const e = V([0, 0, 0], V([0, 0, 0], x, Math.cos(a0)), 1), e0 = V(e, y, Math.sin(a0));           // the radius at the path's start
    const t = [z[1] * e0[2] - z[2] * e0[1], z[2] * e0[0] - z[0] * e0[2], z[0] * e0[1] - z[1] * e0[0]];
    const S = V(c, e0, r), size = r + Math.max(...prof.map((q) => Math.hypot(...V(q.a, S, -1))));
    const eEnd = V(V([0, 0, 0], x, Math.cos(a1)), y, Math.sin(a1));
    const tolH = isNum(args.tol) && args.tol > 0 ? args.tol : 1e-6;
    const helices = new Map();
    /** A corner as (a, b): out along the radius and up along the axis from the path's start; its helix; where it ends. */
    const corner = (p) => {
      const d = V(p, S, -1), a = dot3(d, e0), b = dot3(d, z);
      if (Math.abs(dot3(d, t)) > 1e-9 * size) throw bad('profile');
      const key = a.toFixed(9) + ':' + b.toFixed(9);
      if (!helices.has(key)) {
        const rise = (k - 1) * b;
        if (!(Math.abs(rise) > 1e-9 * size) || !(r + a > 0 && r + k * a > 0)) throw bad('profile');
        const up = rise > 0;
        helices.set(key, { curve: engine.helix({ base: V(c, z, b), axis: up ? z : z.map((q) => -q), x: e0, height: Math.abs(rise), radius: r + a, radius2: r + k * a, turns: turn / (2 * Math.PI), leftHanded: !up, tol: tolH }),
          end: V(V(c, eEnd, r + k * a), z, k * b) });
      }
      return helices.get(key);
    };
    const faces = [], end = [];
    for (const q of prof) {
      const A = corner(q.a), B = corner(q.b);
      faces.push({ kind: 'ruled', a: A.curve, b: B.curve });
      end.push({ kind: 'line', a: A.end, b: B.end });
    }
    // the loops of the profile, as they close
    const loops = (list) => { const out = []; let cur = []; for (const q of list) { cur.push(q); if (Math.hypot(...V(q.b, cur[0].a, -1)) <= 1e-9 * size) { out.push(cur); cur = []; } } if (cur.length) throw bad('profile'); return out; };
    faces.push({ kind: 'planar', loops: loops(prof) }, { kind: 'planar', loops: loops(end) });
    return verified(finish(t0, surfaceFeature(call, bad, 'surfaceSolid', { faces }, tag), tag, opts));
  }
  /**
   * feature('hull', null, { points: [[x, y, z], …] })              the convex hull of the points (flat faces)
   * feature('hull', null, { curves: [circle, circle] })            the convex hull of two circles ({ kind: 'circle', c, x, y, r }):
   *                                                                developable ruled patches, and a circle's disk where it is a face
   * feature('minkowski', solid, { other: solid })                  the Minkowski sum of two convex flat-faced solids
   * hull.js says which faces bound the solid; the kernel makes and sews them. Checked before it is handed out (hullFault): the
   * result is convex, holds every given point, and each of its flat pieces lies in a plane that touches what was given.
   */
  function hullFeature(t0, name, solid, args, tag, opts) {
    const no = (why) => new KernelError('krn.err.failed', { cause: name + '_' + why, vars: {} });
    let faces, pts, support, size;
    if (name === 'hull' && args.curves !== undefined) {
      const cs = args.curves;
      if (!Array.isArray(cs) || cs.length !== 2 || !cs.every((c) => c && c.kind === 'circle' && isVec(c.c) && isVec(c.x) && isVec(c.y) && isNum(c.r) && c.r > 0)) throw bad('curves');
      const h = hullOfCircles(cs[0], cs[1]);
      if (!h) throw no('degenerate');
      ({ faces, size, support } = h); pts = h.samples;
    } else {
      if (name === 'minkowski') {
        const ta = topoOf(entry(solid)), tb = topoOf(entry(args.other));
        if (!convexPlanes(ta) || !convexPlanes(tb)) throw no('not_convex');
        pts = minkowskiPoints(ta.vertices, tb.vertices);
      } else { if (!Array.isArray(args.points) || !args.points.every(isVec)) throw bad('points'); pts = args.points; }
      const h = hullOfPoints(pts);
      if (!h) throw no('degenerate');
      size = h.size;
      support = (n) => Math.max(...pts.map((p) => n[0] * p[0] + n[1] * p[1] + n[2] * p[2]));
      // flat faces and straight edges: handed to the kernel as exact topology (planes, lines), not as sheets to sew
      const V = [], E = [], at = new Map(), eps = 1e-9 * size;
      const vi = (p) => { let i = V.findIndex((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= eps); if (i < 0) i = V.push(p) - 1; return i; };
      const F = h.faces.map((f0, k) => {
        // a corner in line with its two neighbours (a given point on an edge of the hull) is no corner of the face
        const f = f0.filter((p, i) => { const a = f0[(i + f0.length - 1) % f0.length], b = f0[(i + 1) % f0.length], u = [0, 1, 2].map((q) => p[q] - a[q]), w = [0, 1, 2].map((q) => b[q] - p[q]);
          return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-9 * Math.hypot(...u) * Math.hypot(...w); });
        if (f.length < 3) throw no('degenerate');
        const ids = f.map(vi), loop = ids.map((a, i) => {
          const b = ids[(i + 1) % ids.length], key = Math.min(a, b) + ':' + Math.max(a, b);
          if (!at.has(key)) { const d = [0, 1, 2].map((q) => V[b][q] - V[a][q]), l = Math.hypot(...d); E.push({ c: { kind: 'line', p: V[a], d: d.map((x) => x / l) }, t: [0, l], v: [a, b] }); at.set(key, E.length); }
          const e = at.get(key);
          return E[e - 1].v[0] === a ? e : -e;
        });
        const x = E[Math.abs(loop[0]) - 1].c.d, u = [0, 1, 2].map((q) => f[2][q] - f[1][q]);
        let n = [x[1] * u[2] - x[2] * u[1], x[2] * u[0] - x[0] * u[2], x[0] * u[1] - x[1] * u[0]];
        if (loop[0] < 0) n = n.map((q) => -q);
        const l = Math.hypot(...n); n = n.map((q) => q / l);
        const y = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]];
        return { name: tag + '.face#' + k, s: { kind: 'plane', o: f[0], x, y, z: n, n }, out: 1, loops: [loop] };
      });
      const done = verified(finish(t0, call('importSolid', { vertices: V, edges: E, faces: F }).solid, tag, opts));
      const why = hullFault(entry(done.solid), pts, support, size);
      if (why) { drop(entry(done.solid)); throw no(why); }
      return done;
    }
    const done = verified(finish(t0, surfaceFeature(call, bad, 'surfaceSolid', { faces }, tag), tag, opts));
    const why = hullFault(entry(done.solid), pts, support, size);
    if (why) { drop(entry(done.solid)); throw no(why); }
    return done;
  }
  /**
   * Is the solid the convex hull of what was given? null, or what is wrong. Nothing of it reaches beyond what was given (each
   * corner of its mesh is within the givens' support along 600 directions), and it holds every given point (on its boundary
   * by the kernel's own distance, or inside its closed mesh).
   */
  function hullFault(s, pts, support, size) {
    const m = tessellate(s.handle, { tol: 5e-5 * size }).mesh, P = m.positions, I = m.indices;
    if (!meshCheck(m).closed) return 'open';
    const tol = 2e-4 * size, V = [];
    for (let i = 0; i < P.length; i += 3) V.push([P[i], P[i + 1], P[i + 2]]);
    const step = Math.max(1, Math.floor(V.length / 800)), some = V.filter((_, i) => i % step === 0);
    const D = 600, golden = Math.PI * (3 - Math.sqrt(5));
    for (let k = 0; k < D; k++) {
      const z = 1 - 2 * (k + 0.5) / D, r = Math.sqrt(1 - z * z), n = [r * Math.cos(k * golden), r * Math.sin(k * golden), z], h = support(n) + tol;
      for (const p of some) if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] > h) return 'too_large';
    }
    const inside = (o) => {
      const d = [0.5266403, 0.6691134, 0.5243371];
      let hits = 0;
      for (let t = 0; t < I.length; t += 3) {
        const a = V[I[t]], b = V[I[t + 1]], c = V[I[t + 2]];
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
        if (Math.abs(det) < 1e-14) continue;
        const v = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = (v[0] * h[0] + v[1] * h[1] + v[2] * h[2]) / det;
        if (u < 0 || u > 1) continue;
        const q = [v[1] * e1[2] - v[2] * e1[1], v[2] * e1[0] - v[0] * e1[2], v[0] * e1[1] - v[1] * e1[0]], w = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
        if (w < 0 || u + w > 1) continue;
        if ((e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 0) hits++;
      }
      return hits % 2 === 1;
    };
    const stepP = Math.max(1, Math.floor(pts.length / 400));
    for (let i = 0; i < pts.length; i += stepP) if (!(call('faceAt', s.h, pts[i]).distance <= tol) && !inside(pts[i])) return 'leaves_out';
    return null;
  }
  let ops = null;
  function offsetOps() {
    return ops || (ops = createOffsetOps({
      id, KernelError, call, entry, adopt, finish, drop, tessellate: (h, o) => repaired(tessellateRaw(h, o)), topoOf, edges, meshCheck, curveList, fail: bad, module: () => M,
      planes: planesOffset,
      has: (fn) => !!M && typeof M[fn] === 'function',
    }));
  }
  /**
   * A convex solid with flat faces only, offset by d with sharp corners: what lies behind every one of its planes moved by d
   * (round-all.js, planesCut; a face the others close off is gone, as it should be). Each face left takes the name of the
   * source's face on its plane. → the kernel's handle, or null when the solid is not such a one.
   */
  function planesOffset(s, d) {
    const topo = topoLite(s), c = convexPlanes(topo);
    if (!c) return null;
    const V = topo.vertices, centre = V.reduce((a, p) => [a[0] + p[0] / V.length, a[1] + p[1] / V.length, a[2] + p[2] / V.length], [0, 0, 0]);
    const made = [], api = blendApi();
    try {
      const cur = planesCut(api, c, centre, 4 * (c.size + Math.abs(d)), () => -d, (h) => { made.push(h); return h; });
      const e = entry(cur), tol = 1e-9 * (c.size + Math.abs(d));
      call('topology', e.h, false).faces.forEach((f, i) => {
        const n = f.s.n || f.s.z, l = Math.hypot(...n), out = n.map((x) => (x / l) * f.out);
        const k = c.planes.findIndex((pl) => pl.n[0] * out[0] + pl.n[1] * out[1] + pl.n[2] * out[2] > 1 - 1e-12 && Math.abs((f.s.o[0] - pl.o[0]) * pl.n[0] + (f.s.o[1] - pl.o[1]) * pl.n[1] + (f.s.o[2] - pl.o[2]) * pl.n[2] - d) <= tol);
        if (k < 0) throw new KernelError('krn.err.failed', { cause: 'offset_faces', vars: {} });
        call('setFaceName', e.h, i, topo.faces[k].name);
      });
      made.splice(made.indexOf(cur), 1);
      solids.delete(e.n);
      return e.h;
    } finally { for (const h of made) if (M) try { drop(entry(h)); } catch (_) { /* gone */ } }
  }

  /**
   * A direct edit's result, built again and checked. The kernel's edit leaves 2-D trim curves it fitted while editing (measured: a
   * closed-over flat integrates 10 % short while its faces and edges are right), so the solid is built again from its exact
   * topology (importSolid: the same surfaces, the same edge curves, the same names). It is handed out only when EVERY check holds,
   * else refused (cause `edit_unverified`, vars.why): each face lies on the surface a face of the source (not a deleted one) had;
   * the mesh closes; and the volume the kernel integrates agrees with the volume of that mesh within what the mesh's chord allows.
   */
  function directEdit(t0, s, deleted, r, opts) {
    const refuse = (why) => new KernelError('krn.err.failed', { cause: 'edit_unverified', vars: { why } });
    let raw = r.solid, built = null;
    try {
      const gone = new Set(deleted), kept = topoOf(s).faces.filter((_, i) => !gone.has(i));
      const t = call('topology', raw, false);
      for (const f of t.faces) if (!kept.some((k) => k.name === f.name && sameSurface(k.s, f.s, 1e-7))) throw refuse('new_surface');
      // built again from its topology; where the engine cannot take that (import_open: a face round a whole sphere), the
      // kernel's own result is held to the same checks instead
      try { built = importSolid({ format: 'krn-solid', v: 1, name: s.name, 'krn.smlib': { v: 1, vertices: t.vertices, edges: t.edges.map(({ c, t: tt, v }) => ({ c, t: tt, v })), faces: t.faces.map(({ name, s: rec, out, loops }) => ({ name, s: rec, out, loops })) } }, { measure: false }); }
      catch (e) { if (!M || !(e instanceof KernelError)) throw e; }
      let b = null;
      for (const cand of [built && entry(built.solid), { h: raw, own: true }].filter(Boolean)) {
        const own = cand.own ? adopt(call('copy', raw).solid, s.name) : cand;
        try { verify(own, refuse); grown(own, kept, refuse); b = own; break; } catch (e) { if (own !== built) { if (cand.own) drop(own); } if (!M || !(e instanceof KernelError) || (cand.own || !built)) throw e; }
      }
      const done = finish(t0, b.h, s.name, opts, { way: r.way }, s.aka);
      solids.delete(b.n);
      if (built && built.solid.n !== b.n) drop(entry(built.solid));
      return done;
    } catch (e) {
      if (built && M) { try { drop(entry(built.solid)); } catch (_) { /* gone */ } }
      throw e;
    } finally {
      if (M) call('dispose', raw);
    }
  }
  /** A newly built solid is handed out only when it encloses a positive volume, its mesh closes and agrees with that volume. */
  function verified(done) {
    const b = entry(done.solid), refuse = (why) => new KernelError('krn.err.failed', { cause: 'build_unverified', vars: { why } });
    try { verify(b, refuse); } catch (e) { if (M) drop(b); throw e; }
    return done;
  }

  // ------------------------------------------------------------------------------------------------ models far from 1 mm in size
  // SMLib works to an absolute tolerance: a model far larger or smaller than about 10 … 100 units is worked on as a scaled copy.
  const SIZE_LO = 1, SIZE_HI = 20000, SIZE_AIM = 100;
  /** The factor that brings these handles to a workable size, or 0 when they are there already. */
  function rescale(...hs) {
    if (typeof M.modelExtent !== 'function') return 0;   // an older module: nothing is scaled
    const size = Math.max(...hs.map((h) => call('modelExtent', h).size));
    return size > 0 && (size < SIZE_LO || size > SIZE_HI) ? SIZE_AIM / size : 0;
  }
  /** How many times larger than the working size a model far above the kernel's sizes is (1 for any other): chords meant for
   *  ordinary models are multiplied by it. */
  function bigOf(h) { const f = rescale(h); return f && f < 1 ? 1 / f : 1; }
  /**
   * Faces moved (by a vector) or offset (by a distance, > 0 = out of the solid), checked before it is handed out: each face of the
   * result lies on a surface the source had or on one of the picked faces' surfaces carried to where it was asked to go; at least
   * one face is on each carried surface unless that face was swallowed; the mesh closes, does not cross itself and agrees with the
   * kernel's volume.
   */
  function movedEdit(t0, s, picked, offset, by, way, opts) {
    const refuse = (why) => new KernelError('krn.err.failed', { cause: 'edit_unverified', vars: { why } });
    const src = topoOf(s).faces, carried = picked.map((i) => carry(src[i], offset, by));
    if (carried.some((c) => !c)) throw refuse('surface_kind');
    const r = offset ? call('offsetFaces', s.h, picked, by, way) : call('moveFaces', s.h, picked, by, way);
    const b = adopt(r.solid, s.name);
    try {
      const t = call('topology', b.h, false);
      for (const f of t.faces) if (!src.some((k) => sameSurface(k.s, f.s, 1e-7)) && !carried.some((k) => sameSurface(k, f.s, 1e-7))) throw refuse('new_surface');
      if (!t.faces.some((f) => carried.some((k) => sameSurface(k, f.s, 1e-7)))) throw refuse('nothing_moved');
      const mesh = verify(b, refuse);
      const corners = t.faces.map((f) => new Set(f.loops.flatMap((l) => l.flatMap((ce) => t.edges[Math.abs(ce) - 1].v))));
      const near = new Set();
      corners.forEach((a, i) => corners.forEach((c, j) => { if (i !== j && [...a].some((v) => c.has(v))) near.add(i + '|' + j); }));
      if (meshCrossing(mesh, near)) throw refuse('self_crossing');
      const done = finish(t0, b.h, s.name, opts, { way: r.way }, s.aka);
      solids.delete(b.n);
      return done;
    } catch (e) { if (M) drop(b); throw e; }
  }
  /** A face draft by SmLocalOperation (bind_draft.cpp), checked before it is handed out: every face that was not drafted is still
   *  on the surface it had, the mesh closes, does not cross itself and agrees with the kernel's volume. */
  function localDraft(t0, s, picked, args, opts) {
    const refuse = (why) => new KernelError('krn.err.failed', { cause: 'draft_unverified', vars: { why } });
    const p = Math.hypot(...args.pull), pull = args.pull.map((x) => x / p);
    const kept = topoOf(s).faces.filter((_, i) => !picked.includes(i));
    const b = adopt(call('draftFaces', s.h, picked, picked.map((i) => topoOf(s).faces[i].s), pull, args.neutral, args.angle).solid, s.name);
    try {
      const t = call('topology', b.h, false);
      for (const k of kept) if (!t.faces.some((f) => f.name === k.name && sameSurface(k.s, f.s, 1e-7))) throw refuse('face_moved');
      const mesh = verify(b, refuse);
      const corners = t.faces.map((f) => new Set(f.loops.flatMap((l) => l.flatMap((ce) => t.edges[Math.abs(ce) - 1].v))));
      const near = new Set();
      corners.forEach((a, i) => corners.forEach((c, j) => { if (i !== j && [...a].some((v) => c.has(v))) near.add(i + '|' + j); }));
      if (meshCrossing(mesh, near)) throw refuse('self_crossing');
      const done = finish(t0, b.h, s.name, opts, { way: 'local' }, s.aka);
      solids.delete(b.n);
      return done;
    } catch (e) { if (M) drop(b); throw e; }
  }
  /**
   * Draft of a whole wall loop: faces that stand along the pull, between the same two levels, their edges at one level one closed
   * chain of lines and arcs (an arc joins its neighbours tangentially). The kernel says whether the loop's prism is material (a
   * boss, a body's sides) or empty (a pocket, a hole); the drafted walls are the kernel's own taper extrusion of that chain from
   * the neutral level, and the body is rebuilt with it by the kernel's Booleans. args.parting: drafted away from the neutral
   * level on both sides of it.
   */
  function wallDraft(t0, s, picked, args, opts) {
    const refuse = (why) => new KernelError('krn.err.failed', { cause: 'draft_walls', vars: { why } });
    if (!isVec(args.pull)) throw bad('pull');
    if (!isNum(args.neutral)) throw bad('neutral');
    if (!(isNum(args.angle) && Math.abs(args.angle) > 0 && Math.abs(args.angle) < Math.PI * 89 / 180)) throw bad('angle');
    if (typeof M.extrudeTaper !== 'function') throw unsupported('features.extrude.taper');
    const p = Math.hypot(...args.pull), pull = args.pull.map((x) => x / p), t = topoOf(s);
    const dotv = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], level = (v) => dotv(v, pull);
    const ids = [...new Set(picked.flatMap((i) => t.faces[i].loops.flatMap((l) => l.map((ce) => Math.abs(ce) - 1))))];
    const heights = ids.flatMap((i) => t.edges[i].v.map((v) => level(t.vertices[v])));
    const z0 = Math.min(...heights), z1 = Math.max(...heights), tol = 1e-7 * (1 + z1 - z0);
    if (!(z1 - z0 > tol) || heights.some((h) => h - z0 > tol && z1 - h > tol)) throw refuse('levels');
    if (args.neutral < z0 - tol || args.neutral > z1 + tol) throw refuse('neutral_off_the_walls');
    const ring = ids.map((i) => t.edges[i]).filter((e) => e.v.every((v) => level(t.vertices[v]) - z0 <= tol));
    if (!ring.length) throw refuse('no_outline');
    // head to tail: each vertex of the chain joins two edges (a full circle joins itself)
    const rest = ring.slice(1), chain = [ring[0]];
    let end = ring[0].v[1];
    while (rest.length) {
      const k = rest.findIndex((e) => e.v.includes(end));
      if (k < 0) throw refuse('outline_not_one_loop');
      const [e] = rest.splice(k, 1); chain.push(e); end = e.v[0] === end ? e.v[1] : e.v[0];
    }
    if (end !== ring[0].v[0]) throw refuse('outline_open');
    const lift = args.neutral - z0, up = (q) => q.map((x, k) => x + lift * pull[k]);
    const along = (e, v) => {                                     // the unit tangent of an outline edge at its vertex v
      if (e.c.kind === 'line') { const n = Math.hypot(...e.c.d); return e.c.d.map((x) => x / n); }
      const q = t.vertices[v].map((x, k) => x - e.c.c[k]), u = dotv(q, e.c.x), w = dotv(q, e.c.y), n = Math.hypot(u, w);
      return [0, 1, 2].map((k) => (-w * e.c.x[k] + u * e.c.y[k]) / n);
    };
    for (const e of chain) {
      if (e.c.kind !== 'line' && !(e.c.kind === 'circle' && Math.abs(e.c.a - e.c.b) <= tol)) throw refuse('outline_curve');
      if (e.c.kind === 'circle' && e.v[0] !== e.v[1]) for (const v of e.v) {
        const other = chain.find((x) => x !== e && x.v.includes(v));
        if (!other || Math.abs(Math.abs(dotv(along(e, v), along(other, v))) - 1) > 1e-6) throw refuse('arc_not_tangent');
      }
    }
    const profile = chain.map((e) => (e.c.kind === 'line'
      ? { kind: 'line', a: up(t.vertices[e.v[0]]), b: up(t.vertices[e.v[1]]) }
      : { kind: 'arc', c: up(e.c.c), x: e.c.x, y: e.c.y, r: e.c.a, t0: e.t[0], t1: e.t[1] }));
    const made = [], quiet = { measure: false };
    const keep = (r) => { made.push(r.solid); return r.solid; };
    const volume = (h) => call('measure', entry(h).h, 1e-9).volume;
    try {
      const down = profile.map((c) => (c.kind === 'line' ? { ...c, a: c.a.map((x, k) => x - lift * pull[k]), b: c.b.map((x, k) => x - lift * pull[k]) } : { ...c, c: c.c.map((x, k) => x - lift * pull[k]) }));
      const prism = keep(feature('extrude', null, { profile: down, direction: pull, distance: z1 - z0 }, quiet));
      const vp = volume(prism), vb = volume(s.handle);
      let shared = 0;
      try { shared = volume(keep(boolean(s.handle, prism, 'intersect', quiet))); } catch (e) { if (!M) throw e; shared = 0; }
      const side = Math.abs(shared - vp) <= 1e-6 * vp ? 1 : (shared <= 1e-6 * vp ? -1 : 0);
      if (!side) throw refuse('loop_neither_solid_nor_empty');
      const parts = [];
      if (z1 - args.neutral > tol) parts.push(keep(feature('extrude', null, { profile, direction: pull, distance: z1 - args.neutral, taper: side * args.angle }, quiet)));
      if (lift > tol) parts.push(keep(feature('extrude', null, { profile, direction: pull.map((x) => -x), distance: lift, taper: (args.parting === true ? 1 : -1) * side * args.angle }, quiet)));
      const walls = parts.length > 1 ? keep(boolean(parts[0], parts[1], 'union', quiet)) : parts[0];
      let done;
      if (side < 0) done = keep(boolean(keep(boolean(s.handle, prism, 'union', quiet)), walls, 'subtract', quiet));
      else if (Math.abs(vb - vp) <= 1e-9 * vp) done = walls;                       // the loop is the whole body
      else done = keep(boolean(keep(boolean(s.handle, prism, 'subtract', quiet)), walls, 'union', quiet));
      const b = entry(done);
      const mesh = verify(b, refuse);
      const tt = call('topology', b.h, false);
      const corners = tt.faces.map((f) => new Set(f.loops.flatMap((l) => l.flatMap((ce) => tt.edges[Math.abs(ce) - 1].v))));
      const near = new Set();
      corners.forEach((a, i) => corners.forEach((c, j) => { if (i !== j && [...a].some((v) => c.has(v))) near.add(i + '|' + j); }));
      if (meshCrossing(mesh, near)) throw refuse('self_crossing');
      const out = finish(t0, b.h, s.name, opts, { way: 'walls' }, s.aka);
      solids.delete(b.n); made.splice(made.indexOf(done), 1);
      return out;
    } finally { for (const h of made) if (M) drop(entry(h)); }
  }
  /** A face's surface record moved by the vector, or offset by the distance along the face's outward normal; null when this cannot
   *  say what that surface is. */
  function carry(f, offset, by) {
    const rec = f.s;
    if (!['plane', 'cylinder', 'cone', 'sphere', 'torus'].includes(rec.kind)) return null;
    if (!offset) return { ...rec, o: rec.o.map((x, i) => x + by[i]) };
    const d = f.out * by;
    if (rec.kind === 'plane') return { ...rec, o: rec.o.map((x, i) => x + d * rec.n[i]) };
    if (rec.kind === 'cylinder' || rec.kind === 'sphere' || rec.kind === 'torus') return rec.r + d > 0 ? { ...rec, r: rec.r + d } : null;
    return null;
  }

  /** The first of several ways of one edit whose result passes; else the last refusal. */
  function firstVerified(ways) {
    let last = null;
    for (const way of ways) {
      try { return way(); } catch (e) { if (!M || !(e instanceof KernelError) || e.code !== 'krn.err.failed') throw e; last = e; }
    }
    throw last;
  }
  /** A face that stays only grows when its neighbours are taken away: each one's own inside point is still on the solid. (A
   *  face closed over the wrong way round — a dimple where a dome was — passes every other check.) */
  function grown(b, kept, refuse) {
    const size = Math.max(...topoOf(b).vertices.map((p) => Math.hypot(...p)), 1);
    for (const f of kept) if (!(call('faceAt', b.h, f.at).distance <= 1e-6 * size)) throw refuse('face_lost');
  }
  /** The mesh of an entry closes and encloses what the kernel integrates, within what its chord allows. */
  function verify(b, refuse) {
    const m = measureBest(b, MEASURE_ACCURACY, 'kernel');
    const tol = Math.min((Math.cbrt(Math.abs(m.volume)) || 1) * 1e-3, 2e-3 * m.volume / m.area);
    const mesh = tessellate(b.handle, { tol });
    if (!mesh.closed) throw refuse('mesh_open');
    if (!(Math.abs(meshVolume(mesh.mesh) - m.volume) <= 1.5 * m.area * tol)) throw refuse('volume_disagrees');
    return mesh.mesh;
  }
  function meshVolume({ positions: P, indices: I }) {
    let v = 0;
    const o = [P[0], P[1], P[2]];
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((q) => P[I[i + k] * 3 + q] - o[q]));
      v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    return v;
  }

  /** The module's sweep, the profile ordered so that SMLib turns it about the path (curves.sweepProfiles says why and how). */
  function sweep(profile, path, tag, frames = false, tol = 0) {
    const turn = asRevolution(profile, path);
    if (turn) return call('revolve', profile, turn.base, turn.axis, turn.angle, tag);
    const free = path.length === 1 && path[0].k === 'nurbs';
    if (tol !== undefined && !(isNum(tol) && tol >= 0)) throw bad('tol');
    if (free && frames) { const r = sweepFramed(profile, path, tag, tol); if (r) return r; throw unsupported('sweepFramed'); }
    let first = null;
    const tries = sweepProfiles(profile, path), other = tries.length === 1 && path[0].k !== 'nurbs' ? reversed(profile) : null;
    for (const p of other ? [...tries, other] : tries) {
      try {
        const r = call('sweep', p, path, tag);
        if (free) { try { sweptAsAsked(r.solid, profile, path, tag); } catch (e) { if (M) call('dispose', r.solid); throw e; } }
        return r;
      } catch (e) {
        if (!M || !(e instanceof KernelError)) throw e;
        if (!e.vars || e.vars.cause !== 'sweep_anchor') { if (!free || (e.vars && e.vars.cause === 'engine_crash')) throw e; first = first || e; break; }
        first = first || e;
      }
    }
    // SMLib's sweep along a free curve is no sweep, or failed: the own one; what the caller hears when that is none either is
    // SMLib's refusal, as before
    if (free) {
      let r = null;
      try { r = sweepFramed(profile, path, tag, tol); } catch (e) { if (!M || !(e instanceof KernelError) || (e.vars && e.vars.cause === 'engine_crash')) throw e; }
      if (r) return r;
    }
    throw first;
  }

  /**
   * Along a free curve, when SMLib's sweep is not one (sweptAsAsked) or fails: the binding's own (bind_surface.cpp,
   * opSweepFramed: sections carried by a rotation-minimizing frame, to a tolerance it measures), held to the same check.
   * args.frames: the own sweep and nothing else (what the tests ask for); args.tol: how near its surface is to the sections
   * (0 or absent: a ten-millionth of the profile's reach from the path). Null when there is none to give.
   */
  function sweepFramed(profile, path, tag, tol) {
    if (typeof M.sweepFramed !== 'function') return null;
    const r = call('sweepFramed', profile, path, tol || 0, tag);
    try { sweptAsAsked(r.solid, profile, path, tag); } catch (e) { if (M) call('dispose', r.solid); throw e; }
    return r;
  }

  /**
   * SMLib builds a sweep along a free curve by approximation and says it succeeded however far the surface went (a trefoil: 0.3 mm
   * on a tube of radius 1). The result's side faces are held against what a sweep is (curves.sweepMiss, at up to 2000 of the
   * mesh's points): off by more than the body's own tolerance, or with no mesh to look at, it is refused (cause `sweep_inexact`).
   */
  function sweptAsAsked(h, profile, path, tag) {
    const tol = call('stats', h).tol;
    let o;
    try { o = M.tessellate(h, 0.05, TESS_ANGLE * 180 / Math.PI, 0); } catch (e) { throw crashed(e); }
    let off = null;
    if (JSON.parse(o.result).ok) {
      const names = namesOf(h), caps = [tag + '.start', tag + '.end'], side = new Set();
      for (let t = 0; t < o.triFace.length; t++) if (!caps.includes(names[o.triFace[t]])) for (let k = 0; k < 3; k++) side.add(o.indices[3 * t + k]);
      const all = [...side], step = Math.max(1, Math.ceil(all.length / 2000)), P = o.positions;
      const points = all.filter((_, i) => i % step === 0).map((v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]);
      if (points.length) off = sweepMiss(points, profile, path);
    }
    if (off === null || !(off <= tol)) throw new KernelError('krn.err.failed', { cause: 'sweep_inexact', vars: { off, tol } });
  }

  /**
   * 0.12 phase 3c. The solid moved by a rigid motion, or mirrored. matrix: 16 numbers row by row, its 3 × 3 part orthonormal.
   * A rigid motion is the kernel's own transform of a copy (names stay). A reflection has no kernel call that keeps a solid a
   * solid: the solid's exact topology is mirrored record by record (convert.movedTopology) and built again by importSolid; a
   * solid with spline edges or free-form faces is refused (krn.err.unsupported, cap 'transform.mirror'). opts.suffix: added to
   * every face name.
   */
  function transform(solid, matrix, opts = {}) {
    const t0 = now(), s = entry(solid), suffix = typeof opts.suffix === 'string' ? opts.suffix : '';
    try { movedTopology({ vertices: [], edges: [], faces: [] }, matrix); } catch (e) { if (e instanceof Refused) throw bad('matrix'); throw e; }
    const Mx = matrix, R = [[Mx[0], Mx[1], Mx[2]], [Mx[4], Mx[5], Mx[6]], [Mx[8], Mx[9], Mx[10]]];
    const det = R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1]) - R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0]) + R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);
    const aka = new Map();
    if (s.aka) for (const [k, v] of s.aka) aka.set(k + suffix, v.map((x) => x + suffix));
    if (det > 0) {
      // the world's x and y axes go to the matrix's first two columns, the origin to its last
      const r = call('move', s.h, [Mx[3], Mx[7], Mx[11]], [Mx[0], Mx[4], Mx[8]], [Mx[1], Mx[5], Mx[9]]);
      if (suffix) { try { call('topology', r.solid, false).faces.forEach((f, i) => call('setFaceName', r.solid, i, (f.name || '') + suffix)); } catch (e) { if (M) { try { M.dispose(r.solid); } catch (_) { /* gone */ } } throw e; } }
      return finish(t0, r.solid, s.name, opts, {}, aka);
    }
    const topo = topoLite(s);
    let plain;
    try { plain = movedTopology({ vertices: topo.vertices, edges: topo.edges, faces: akaFaces(s, topo.faces) }, matrix, suffix); } catch (e) { if (e instanceof Refused) throw unsupported('transform.mirror'); throw e; }
    const r = call('importSolid', { vertices: plain.vertices, edges: plain.edges.map(({ c, t, v }) => ({ c, t, v })), faces: plain.faces });
    return finish(t0, r.solid, s.name, opts, { via: 'krn.smlib', trimTol: r.tol }, aka);
  }

  /**
   * The whole solid offset by d (mm, + out / − in), sharp corners. The kernel's shell with NO opened face gives the solid and its
   * offset copy (faces tagged `~off.outer:` / `~off.inner:`); the offset faces alone are built again (turned over when d < 0).
   * Checked before it is handed out: one offset face for every face, none turned over (a shrink past the middle does that), and no
   * sampled point of the result nearer the source's faces than |d| (a result that cuts through itself does that). The volume
   * must grow (d > 0) or shrink and stay above zero.
   */
  function offsetWhole(t0, s, d, opts) {
    if (!(isNum(d) && d !== 0)) throw bad('distance');
    const no = (why) => new KernelError('krn.err.failed', { cause: 'offset_' + why, vars: {} });
    const TAG = '~off', src = topoLite(s);
    let raw;
    try { raw = call('shell', s.h, [], -d, TAG); } catch (e) {
      if (!(e instanceof KernelError) || !e.vars || e.vars.cause !== 'shell_failed' || !M) throw e;
      raw = reseamedShell(s, [], -d, TAG);
      if (!raw) throw no('kernel');
    }
    let tp;
    try { tp = call('topology', raw.solid, false); } finally { if (M) call('dispose', raw.solid); }
    const prefix = `${TAG}.${d > 0 ? 'outer' : 'inner'}:`, turn = d > 0 ? 1 : -1;
    const off = tp.faces.filter((f) => f.name.startsWith(prefix)).map((f) => ({ name: f.name.slice(prefix.length), s: f.s, out: f.out * turn, loops: turn > 0 ? f.loops : f.loops.map((l) => l.map((c) => -c).reverse()) }));   // turned over: its loops run the other way
    // nothing but the source's faces and their offset copies: a new rim or blend face means the kernel could not keep the shape
    if (off.length !== src.faces.length || tp.faces.length !== 2 * src.faces.length) throw no('faces');
    const left = new Map();
    for (const f of src.faces) { if (!left.has(f.name)) left.set(f.name, []); left.get(f.name).push(f); }
    for (const f of off) {
      const list = left.get(f.name), k = list ? list.findIndex((g) => g.s.kind === f.s.kind && sameFacing(g, f, 1)) : -1;
      if (k < 0) throw no('faces');
      list.splice(k, 1);
    }
    // only the offset faces' own edges and corners go back in: the source's are still in the topology, and its seam can be a
    // curve on a surface, which the import does not read
    const usedE = [...new Set(off.flatMap((f) => f.loops.flat().map((c) => Math.abs(c) - 1)))].sort((x, y) => x - y);
    const usedV = [...new Set(usedE.flatMap((i) => tp.edges[i].v))].sort((x, y) => x - y);
    const eAt = new Map(usedE.map((i, k) => [i, k + 1])), vAt = new Map(usedV.map((i, k) => [i, k]));
    const edges = usedE.map((i) => ({ ...tp.edges[i], v: tp.edges[i].v.map((v) => vAt.get(v)) }));
    const vertices = usedV.map((i) => tp.vertices[i]);
    for (const f of off) f.loops = f.loops.map((l) => l.map((c) => Math.sign(c) * eAt.get(Math.abs(c) - 1)));
    // The kernel writes round edges as fitted splines and carries rounding noise (1e-15 where a value is 0), and its own import is
    // particular about both: a seam line a hair off its seam is cut there, a noise-free frame can fail to stitch. So the data is
    // offered as true circles with the noise taken off first, then with less changed. Whatever builds is checked below.
    let h = null;
    const circled = edges.map((e) => (e.c.kind === 'nurbs' ? exactCircle(e, tp.faces) || e : e));
    const clean = (c) => (c.kind === 'nurbs' ? c : tidy(c));
    for (const [round, quiet, seat, clear] of [[true, true, true], [true, false, true], [true, true, false], [true, false, false], [false, false, false], [true, true, true, true], [true, false, true, true]]) {
      const base = { vertices, edges: round ? circled : edges };
      const put = seat ? seated(base.vertices, base.edges, off) : base;
      const data = {
        vertices: quiet ? put.vertices.map(tidy) : put.vertices,
        edges: put.edges.map(({ c, t, v }) => ({ c: quiet ? clean(c) : c, t, v })),
        faces: quiet ? off.map((f) => (f.s.kind === 'nurbs' ? f : { ...f, s: tidy(f.s) })) : off,
        ...(clear ? { seams: 'clear' } : {}),
      };
      try { h = call('importSolid', data).solid; break; }
      catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; }
    }
    if (h === null) throw no('faces');
    let res;
    try { res = finish(t0, h, s.name, opts, { offset: d }, s.aka); } catch (e) { if (e instanceof KernelError && e.vars && e.vars.cause === 'not_solid') throw no('empty'); throw e; }
    try {
      const v0 = measureBest(s, MEASURE_ACCURACY).volume, v = measureBest(entry(res.solid), MEASURE_ACCURACY).volume;
      if (!(v > 0 && (d > 0 ? v > v0 : v < v0))) throw no('empty');
      const got = call('topology', entry(res.solid).h, false), mesh = tessellate(res.solid, {}).mesh, P = mesh.positions;
      const pts = got.vertices.concat(got.faces.map((f) => f.at));
      const step = Math.max(1, Math.floor(P.length / 3 / 1500));
      for (let i = 0; i < P.length / 3; i += step) pts.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
      const slack = Math.max(1e-3, Math.abs(d) * 1e-6);
      for (const p of pts) if (call('faceAt', s.h, p).distance < Math.abs(d) - slack) throw no('cuts');
    } catch (e) { if (M) { try { drop(entry(res.solid)); } catch (_) { /* gone */ } } throw e; }
    return res;
  }

  /**
   * MW.1443. The solid grown or shrunk SIDEWAYS by d (mm), its height along sides.axis kept (sides.js has the rule and what it
   * does to each kind of face). The new faces go into the import as the all-faces offset's do. Refused (krn.err.failed, cause
   * 'offset_sides_faces' | '_turned' | '_cuts' | '_fit' | '_whole' | '_empty', vars.face the face) rather than handing out
   * another body: the face count must stay, the volume must grow (d > 0) or shrink, and no two faces that did not touch may cross.
   */
  function offsetSides(t0, s, d, sides, opts) {
    if (!(isNum(d) && d !== 0)) throw bad('distance');
    if (!sides || !isVec(sides.axis) || !(Math.hypot(...sides.axis) > 0)) throw bad('sides');
    const no = (why, face = '') => new KernelError('krn.err.failed', { cause: 'offset_sides_' + why, vars: { face } });
    const src = topoLite(s);
    const h0 = s.handle;
    const meshOf = (solid) => tessellate(solid, {}).mesh;
    const m0 = meshOf(h0);
    const facePoints = src.faces.map(() => []);
    for (let t = 0; t < m0.indices.length / 3; t++) for (let k = 0; k < 3; k++) { const i = m0.indices[3 * t + k] * 3; facePoints[m0.triFace[t]].push([m0.positions[i], m0.positions[i + 1], m0.positions[i + 2]]); }
    for (const list of facePoints) if (list.length > 600) { const step = Math.ceil(list.length / 600); list.splice(0, list.length, ...list.filter((_, i) => i % step === 0)); }
    let built;
    try { built = sidesSolid(src, { axis: sides.axis, d, facePoints }); }
    catch (e) { if (e instanceof SidesRefused) throw no(e.why, e.face); throw e; }
    let h = null;
    for (const quiet of [true, false]) {
      const data = quiet ? { vertices: built.vertices.map(tidy), edges: built.edges.map(({ c, t, v }) => ({ c: c.kind === 'nurbs' ? c : tidy(c), t, v })), faces: built.faces.map((f) => (f.s.kind === 'nurbs' ? f : { ...f, s: tidy(f.s) })) } : { vertices: built.vertices, edges: built.edges.map(({ c, t, v }) => ({ c, t, v })), faces: built.faces };
      try { h = call('importSolid', data).solid; break; }
      catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; }
    }
    if (h === null) throw no('faces');
    let res;
    try { res = finish(t0, h, s.name, opts, { offset: d, sides: { fitDev: built.fit.dev, fitted: built.fit.faces, paths: built.paths } }, s.aka); } catch (e) { if (e instanceof KernelError && e.vars && e.vars.cause === 'not_solid') throw no('empty'); throw e; }
    try {
      const v0 = measureBest(s, MEASURE_ACCURACY).volume, v = measureBest(entry(res.solid), MEASURE_ACCURACY).volume;
      if (!(v > 0 && (d > 0 ? v > v0 : v < v0))) throw no('empty');
      const got = topoLite(entry(res.solid));
      if (got.faces.length !== src.faces.length) throw no('faces');
      // faces that touched before may meet again; any other two that cross mean a wall went through another
      const touch = src.faces.map(() => new Set());
      src.faces.forEach((f, i) => { for (const l of f.loops) for (const ce of l) for (const v of src.edges[Math.abs(ce) - 1].v) touch[i].add(v); });
      const by = got.faces.map((f) => src.faces.findIndex((g) => g.name === f.name));
      const near = new Set();
      got.faces.forEach((f, i) => got.faces.forEach((g, j) => { const A = touch[by[i]], B = touch[by[j]]; if (A && B && [...A].some((v) => B.has(v))) near.add(i + '|' + j); }));
      const cross = meshCrossing(meshOf(res.solid), near);
      if (cross) throw no('cuts', got.faces[cross[0]].name);
    } catch (e) { if (M) { try { drop(entry(res.solid)); } catch (_) { /* gone */ } } throw e; }
    return res;
  }

  /** The shell of a copy of `s` built again with clear seams (see feature 'shell'); null when the copy cannot be made or shelled. */
  function reseamedShell(s, open, thickness, tag) {
    const topo = topoLite(s), rows = rowsOf(s);
    let h2 = null;
    try {
      const im = call('importSolid', { vertices: topo.vertices, edges: topo.edges.map(({ c, t, v }) => ({ c, t, v })), faces: topo.faces.map(({ name, s: rec, out: o, loops }) => ({ name, s: rec, out: o, loops })), seams: 'clear' });
      h2 = im.solid;
      if (!im.reseamed) return null;                      // nothing was on a seam that could be moved: the same solid again
      // the opened faces in the copy: the face under each one's own point, which must carry the same name
      const names = call('topology', h2, false).faces.map((f) => f.name), open2 = [];
      for (const i of open) {
        const row = rows.faces.find((f) => f.index === i), k = row ? call('faceAt', h2, row.at).face : -1;
        if (!(k >= 0) || names[k] !== topo.faces[i].name) return null;
        open2.push(k);
      }
      const r = call('shell', h2, open2, thickness, tag);
      return { solid: r.solid, extendedOffset: r.extendedOffset, reseamed: im.reseamed };
    } catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready') throw e; return null; }
    finally { if (h2 !== null && M) { try { M.dispose(h2); } catch (_) { /* gone with the instance */ } } }
  }

  /**
   * MW.1192. The solid repaired by the kernel's own healer (SmApiHealBrep), run on a copy: the body keeps its exact surfaces and
   * edges (rounds and shells stay as built). Result { solid, report }; the kernel's healer takes no distance, so none is read
   * (`joinDist` is absent from the report; opts.join is refused, krn.err.args). Counts come from reading the body before and after
   * (free edges, faces, edges, vertices, validity, volume). A repair the kernel refuses is krn.err.failed with its status, the
   * solid untouched; one that ends invalid or with less than half the volume is krn.err.failed (cause 'invalid' | 'half') and the
   * copy is freed. A body the repair left as it was is handed back as the same solid. A build without the call: krn.err.no_heal.
   */
  function heal(solid, opts = {}) {
    if (!M) throw new KernelError('krn.err.not_ready', {});
    if (typeof M.heal !== 'function') throw new KernelError('krn.err.no_heal', {});
    if (opts && opts.join !== undefined && opts.join !== null) throw bad('join');
    const t0 = now(), s = entry(solid);
    const b = measureBest(s, MEASURE_ACCURACY, opts.measureBy);
    const r = call('heal', s.h);
    const nh = r.solid, fail = (cause) => { try { M.dispose(nh); } catch (_) { /* gone */ } return new KernelError('krn.err.failed', { cause, vars: { status: r.status || 0, report: null } }); };
    const B = r.before, A = r.after;
    if (!A.valid) throw fail('invalid');
    const same = A.stats.faces === B.stats.faces && A.stats.edges === B.stats.edges && A.stats.vertices === B.stats.vertices && A.freeEdges === B.freeEdges && B.valid;
    const report = { freeBefore: B.freeEdges, freeAfter: A.freeEdges, validBefore: !!B.valid, validAfter: !!A.valid, facesBefore: B.stats.faces, facesAfter: A.stats.faces,
      edgesBefore: B.stats.edges, edgesAfter: A.stats.edges, verticesBefore: B.stats.vertices, verticesAfter: A.stats.vertices,
      sewn: Math.max(0, B.freeEdges - A.freeEdges), facesDropped: Math.max(0, B.stats.faces - A.stats.faces), verticesMerged: Math.max(0, B.stats.vertices - A.stats.vertices),
      volumeBefore: b.volume, status: r.status, method: 'exact' };
    if (same) {
      // nothing to repair: the body is handed back as it came, the copy freed
      call('dispose', nh);
      report.volumeAfter = b.volume;
      return { ok: true, engine: id, method: s.topo || A.stats.analytic ? 'exact' : 'approximate', solid, volume: b.volume, area: b.area, centroid: b.centroid, measured: { by: b.by, method: b.method }, faces: A.stats.faces, edges: A.stats.edges, vertices: A.stats.vertices, shells: A.stats.shells, genus: A.stats.shells - A.stats.euler / 2, changed: false, report, ms: now() - t0 };
    }
    let out;
    try { out = finish(t0, nh, s.name, opts, { changed: true }, s.aka); } catch (e) { throw e; }
    report.volumeAfter = out.volume;
    if (isNum(out.volume) && isNum(b.volume) && b.volume > 0 && out.volume < b.volume / 2) { call('dispose', out.solid.n !== undefined ? entry(out.solid).h : nh); solids.delete(out.solid.n); throw new KernelError('krn.err.failed', { cause: 'half', vars: { status: r.status || 0, report } }); }
    if (out.method !== 'exact') report.method = 'surface';
    out.report = report;
    return out;
  }

  function dispose(solid) {
    if (solid === undefined) { if (M) for (const s of [...solids.values()]) drop(s); solids.clear(); return; }
    drop(entry(solid));
  }

  Object.assign(engine, surfaceMethods(call, bad));
  // a call from outside first lets a spare instance take over from one that trapped (revive)
  for (const k of Object.keys(engine)) {
    const f = engine[k];
    if (typeof f !== 'function' || k === 'ready') continue;
    engine[k] = (...a) => { revive(); depth++; try { return f(...a); } finally { depth--; } };
  }
  return engine;
}

/** What `node tools/kernel/test.mjs --engine <module>` asks a module for is `create()`; a host module wraps this with its loader. */
export const create = createSmlibEngine;

// ------------------------------------------------------------------------------------------------ helpers

const tidy = (v) => (typeof v === 'number' ? (Math.abs(v) < 1e-12 ? 0 : v) : Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x)])) : v);

/**
 * Each corner put exactly on the surfaces of its own offset faces (the kernel leaves it up to 2e-7 mm off where a round face runs
 * tangent into a flat one, more than its own import takes), and the lines and curve ends made to meet the corner. A corner that
 * would move more than 1e-4 mm is left alone.
 */
function seated(vertices, edges, faces) {
  const on = vertices.map(() => new Set());
  for (const f of faces) for (const loop of f.loops) for (const ce of loop) for (const v of edges[Math.abs(ce) - 1].v) on[v].add(f.s);
  const onto = (p, s) => {
    if (s.kind === 'plane') { const n = unit3(s.n); return along3(p, n, dot3(sub3(s.o, p), n)); }
    if (s.kind === 'sphere') return along3(s.o, unit3(sub3(p, s.o)), s.r);
    if (s.kind !== 'cylinder') return p;
    const z = unit3(s.z), a = along3(s.o, z, dot3(sub3(p, s.o), z));
    return along3(a, unit3(sub3(p, a)), s.r);
  };
  const moved = vertices.map((p, i) => {
    let q = p;
    const list = [...on[i]].sort((a, b) => (a.kind === 'plane') - (b.kind === 'plane'));   // planes last: they land exactly
    for (let k = 0; k < 8; k++) for (const s of list) q = onto(q, s);
    return len3(sub3(q, p)) <= 1e-4 ? q : p;
  });
  return {
    vertices: moved,
    edges: edges.map((e) => {
      if (!on[e.v[0]].size) return e;
      const a = moved[e.v[0]], b = moved[e.v[1]];
      if (e.c.kind === 'line') { const l = len3(sub3(b, a)); return l > 0 ? { ...e, c: { ...e.c, p: a, d: unit3(sub3(b, a)) }, t: [0, l] } : e; }
      if (e.c.kind !== 'nurbs' || e.c.w) return e;
      const cps = e.c.cps.slice(), n = cps.length;
      for (let k = 0; k < 3; k++) { cps[k] = a[k]; cps[n - 3 + k] = b[k]; }
      return { ...e, c: { ...e.c, cps } };
    }),
  };
}

/** A point of a `nurbs` curve record (flat cps, optional weights) at parameter u (de Boor). */
function nurbsAt(c, u) {
  const p = c.degree, K = c.knots, n = c.cps.length / 3;
  let k = p;
  while (k < n - 1 && u >= K[k + 1]) k++;
  const d = [];
  for (let j = 0; j <= p; j++) { const i = k - p + j, w = c.w ? c.w[i] : 1; d.push([c.cps[3 * i] * w, c.cps[3 * i + 1] * w, c.cps[3 * i + 2] * w, w]); }
  for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) {
    const i = k - p + j, den = K[i + p - r + 1] - K[i], a = den ? (u - K[i]) / den : 0;
    d[j] = d[j].map((v, q) => (1 - a) * d[j - 1][q] + a * v);
  }
  return [d[p][0] / d[p][3], d[p][1] / d[p][3], d[p][2] / d[p][3]];
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const unit3 = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const along3 = (a, d, t) => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];

/**
 * The kernel writes the round edges of an offset as fitted splines. Such an edge that is really a circle (or an arc) is given back
 * as one: found from the samples, then taken from the exact faces beside it (a plane's normal and height, a cylinder's axis and
 * radius), so it carries no fitting error. → the edge with a circle record, or null when it is not a circle.
 */
function exactCircle(edge, faces) {
  const [t0, t1] = edge.t, N = 48;
  const pts = Array.from({ length: N + 1 }, (_, i) => nurbsAt(edge.c, t0 + ((t1 - t0) * i) / N));
  const A = pts[0], B = pts[N / 3 | 0], C = pts[(2 * N) / 3 | 0];
  const ab = sub3(B, A), ac = sub3(C, A), n0 = cross3(ab, ac), nn = dot3(n0, n0);
  if (!(nn > 1e-18 * dot3(ab, ab) * dot3(ac, ac))) return null;
  const u = cross3(n0, ab), v = cross3(ac, n0);
  let c = along3(along3(A, u, dot3(ac, ac) / (2 * nn)), v, dot3(ab, ab) / (2 * nn)), n = unit3(n0), r = len3(sub3(A, c));
  const beside = (edge.faces || []).map((i) => faces[i] && faces[i].s).filter(Boolean);
  const parallel = (a, b) => len3(cross3(unit3(a), unit3(b))) < 1e-5;
  for (const s of beside) if (s.kind === 'plane' && parallel(s.n, n)) {
    const m = unit3(s.n), k = dot3(m, n) < 0 ? -1 : 1;
    n = [m[0] * k, m[1] * k, m[2] * k];
    c = along3(c, m, dot3(sub3(s.o, c), m));
  }
  for (const s of beside) if (s.kind === 'cylinder' && parallel(s.z, n)) {
    const z = unit3(s.z), on = along3(s.o, z, dot3(sub3(c, s.o), z));
    if (len3(sub3(on, c)) < 1e-4 && Math.abs(s.r - r) < 1e-4) { c = on; r = s.r; }
  }
  for (const p of pts) { const d = sub3(p, c); if (Math.abs(dot3(d, n)) > 1e-4 || Math.abs(len3(d) - r) > 1e-4) return null; }
  const x = unit3(sub3(sub3(A, c), [n[0] * dot3(sub3(A, c), n), n[1] * dot3(sub3(A, c), n), n[2] * dot3(sub3(A, c), n)])), y = cross3(n, x);
  let turn = 0, prev = 0;
  for (let i = 1; i <= N; i++) { const d = sub3(pts[i], c); let a = Math.atan2(dot3(d, y), dot3(d, x)); let step = a - prev; while (step <= -Math.PI) step += 2 * Math.PI; while (step > Math.PI) step -= 2 * Math.PI; turn += step; prev = a; }
  if (!(turn > 0)) return null;
  const full = edge.v[0] === edge.v[1];
  return { ...edge, c: { kind: 'circle', c, x, y, a: r, b: r }, t: [0, full ? 2 * Math.PI : turn] };
}

/** Is the mesh a closed, consistently wound surface, and what volume does it hold? Every edge must be used by exactly two
 *  triangles, once each way. openEdges: edges not used twice; flippedEdges: edges used twice the same way (a triangle wound
 *  against its neighbour). volume: the signed volume (positive when the triangles face outward). */
export function meshCheck({ positions: P, indices: I }) {
  const use = new Map(), n = P.length / 3;
  let volume = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    volume += (P[a * 3] * (P[b * 3 + 1] * P[c * 3 + 2] - P[b * 3 + 2] * P[c * 3 + 1])
      - P[a * 3 + 1] * (P[b * 3] * P[c * 3 + 2] - P[b * 3 + 2] * P[c * 3])
      + P[a * 3 + 2] * (P[b * 3] * P[c * 3 + 1] - P[b * 3 + 1] * P[c * 3])) / 6;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u * n + v; use.set(k, (use.get(k) || 0) + 1); }
  }
  let open = 0, flipped = 0;
  for (const [k, cnt] of use) {
    const u = Math.floor(k / n), v = k - u * n, back = use.get(v * n + u) || 0;
    if (back && u > v) continue;                       // an edge used both ways is counted once, from its lower corner
    if (cnt + back !== 2) open++; else if (cnt !== 1) flipped++;
  }
  return { closed: open === 0 && flipped === 0 && I.length > 0, volume, openEdges: open, flippedEdges: flipped };
}

/** The edges that continue the picked ones tangentially (lines, circles and ellipses only; a spline edge ends a chain). */
function tangentChain(topo, rows, picked) {
  const tangentAt = (e, atStart) => {
    const c = e.c; if (!c) return null;
    if (c.kind === 'line') return c.d;
    if (c.kind === 'circle' || c.kind === 'ellipse') { const t = atStart ? e.t[0] : e.t[1], s = -c.a * Math.sin(t), q = c.b * Math.cos(t); const v = [0, 1, 2].map((k) => s * c.x[k] + q * c.y[k]), l = Math.hypot(...v); return l > 0 ? v.map((x) => x / l) : null; }
    return null;
  };
  const real = new Set(rows.edges.map((e) => e.index)), atVertex = new Map();
  topo.edges.forEach((e, i) => { if (!real.has(i)) return; for (const v of new Set(e.v)) { if (!atVertex.has(v)) atVertex.set(v, []); atVertex.get(v).push(i); } });
  const out = new Set(picked), todo = [...picked];
  while (todo.length) {
    const i = todo.pop(), e = topo.edges[i];
    if (e.v[0] === e.v[1]) continue;                       // a closed edge is its own chain
    for (const end of [0, 1]) {
      const d = tangentAt(e, end === 0); if (!d) continue;
      for (const j of atVertex.get(e.v[end]) || []) {
        if (out.has(j)) continue;
        const o = topo.edges[j]; if (o.v[0] === o.v[1]) continue;
        const od = tangentAt(o, o.v[0] === e.v[end]); if (!od) continue;
        if (Math.abs(Math.abs(d[0] * od[0] + d[1] * od[1] + d[2] * od[2]) - 1) < 1e-10) { out.add(j); todo.push(j); }
      }
    }
  }
  return out;
}

export { toRows, uniqueFaceNames };
export * as curves from './curves.js';
export { seamless, immaterialEdges, sameSurface, toCcNurbs, fromCcNurbs, Refused } from './convert.js';
