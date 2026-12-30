/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors and labels are codes and keys (the app words them). */
/**
 * tools.js — cc-nurbs (0.8 SU.747b, session `nurbs`): the commands a host's Surfaces tools and panel call, as pure functions on
 * a patch set (doc.js). DOM-free: ModelCraft and PartCraft draw the buttons, pick the curves and edges, keep undo (one command =
 * one snapshot of the doc) and show the words for the keys; the geometry and the numbers come from here, so both apps behave the
 * same. Mount lines and their tests go to each app's owner by inbox (docs/0.8-sessions/nurbs.md § Inbox requests).
 *
 *   COMMANDS: { [id]: { label: lang key, needs: [{ kind: 'curve' | 'surface' | 'edge' | 'end' | 'points', n }], options } }
 *   run(doc, id, args) → { doc, ids (new items), report, problems } — never changes `doc`; throws NurbsError on bad input
 *   panel(doc, { tol }) → rows for the Surfaces panel: one per item (kind, degree, control points, knots, rational) and one per
 *     measured edge ({ a, edgeA, b, edgeB, want, got, gap, angle, dk }) — the continuity table — plus the problems for the shell
 *   curve.edges (MW.259): plain curves from the borders of picked surfaces and from env.edges (a host's body edges and faces)
 *   curve.rebuild (MW.259): method 'count' (that many control points) or 'tolerance' (the fewest within tol); report.rebuild
 *   pick(doc, ref) → the geometry a reference names: 's3', 's3.u1' (an edge), 'c2.end'
 *   surface.fromNet (MW.1367): picked curves (their control points are the rows), args.table (a control-point table, text or read)
 *     or args.flat = { nu, nv, sizeU, sizeV }; degU, degV, through; report.fromNet
 *   solid.fillet_edges: several edges at once (pairs of faces picked in turn; blend.js filletEdges, spherical corners where three meet)
 *   solid.fillet / solid.thicken (0.9 SU.747c, blend.js): a rolling-ball fillet between two faces of one solid (radius2 > 0: the radius
 *     changes linearly along the edge; MW.413: points [{ t, radius }] + law 'smooth' | 'linear' = radii at places along the edge, width = a
 *     constant chord between the touch points; fillet_edges also takes perEdge [{ points, law, width }]), a surface thickened into a solid (flip: against the surface normal; second: mm on the other side too; symmetric: thickness shared by both sides)
 *   run(doc, id, args, env) — env.manifold = the mesh engine (manifold-3d) the solid Booleans need (0.9 DC.54, solid.js); a command
 *     that needs one says `engine: 'manifold'`; `more: kind` = it takes any number of extra picks of that kind (none = all of them)
 *
 * Arguments use item ids: { curves: ['c1', 'c2'] }, { surface: 's1', edge: 'u1', target: 's2', targetEdge: 'v0' }, …
 */
import * as C from './curve.js';
import * as V from './vec.js';
import * as F from './fit.js';
import { fitSurfaceScattered } from './scatter.js';   // MW.1390
import * as S from './surface.js';
import * as K from './construct.js';
import * as M from './match.js';
import * as G from './continuity.js';   // MW.348
import { fillHole } from './nfill.js';
import * as D from './doc.js';
import * as X from './ssi.js';   // ORS4.25
import * as TR from './trim.js';
import { trimBySurface, trimSheets } from './mutual.js';
import { trimBySolid } from './trimsolid.js';   // MW.1736
import { joinedTo, sheetOf, boundaryGap, markOpen, openStretches, edgeGroups } from './sheet.js';
import { filletBetween } from './filletsheet.js';
import * as B from './solid.js';
import * as RV from './reverse.js';
import * as BL from './blend.js';
import * as CG from './cage.js';
import * as TW from './tween.js';   // DC.131
import * as LE from './loftends.js';   // MW.408
import * as LC from './loftcenter.js';
import * as PJ from './project.js';   // MW.409
import * as UN from './unroll.js';   // MW.285
import * as AN from './analysis.js';   // MW.349
import * as FM from './formula.js';   // MW.424
import * as OS from './onsurface.js';   // MW.755
import * as XT from './extendto.js';   // MW.1624
import { greville } from './basis.js';   // MW.772
import * as MV from './moves.js';   // MW.1749

const { fail } = C;

export const COMMANDS = Object.freeze({
  'curve.points': { label: 'nurbs.cmd.curve_points', needs: [{ kind: 'points', n: 2 }], options: { degree: 3 } },
  'curve.path': { label: 'nurbs.cmd.curve_path', needs: [{ kind: 'points', n: 2 }], options: { radius: 5 } },   // 0.15 MW.739: straights and exact corner arcs
  'curve.arc3': { label: 'nurbs.cmd.curve_arc3', needs: [{ kind: 'points', n: 3 }], options: { whole: false } },   // 1.0 MW.1089: an arc through three points in space
  'curve.line': { label: 'nurbs.cmd.curve_line', needs: [{ kind: 'points', n: 2 }], options: {} },   // MW.1089: a straight curve between two points
  'curve.formula': { label: 'nurbs.cmd.curve_formula', needs: [], options: { x: '20*cos(t)', y: '20*sin(t)', z: '2*t + 0.05*t^2', t0: '0', t1: '6*pi', names: '', tol: 0.01 } },   // MW.424
  'curve.cvs': { label: 'nurbs.cmd.curve_cvs', needs: [{ kind: 'points', n: 2 }], options: { degree: 3 } },
  'curve.insertKnot': { label: 'nurbs.cmd.insert_knot', needs: [{ kind: 'curve', n: 1 }], options: { at: 0.5, times: 1 } },
  'curve.removeKnot': { label: 'nurbs.cmd.remove_knot', needs: [{ kind: 'curve', n: 1 }], options: { at: 0.5, tol: 0.01 } },
  'curve.elevate': { label: 'nurbs.cmd.elevate', needs: [{ kind: 'curve', n: 1 }], options: { by: 1 } },
  'curve.reduce': { label: 'nurbs.cmd.reduce', needs: [{ kind: 'curve', n: 1 }], options: { tol: 0.01 } },
  // MW.259: by a count of control points, or the fewest that stay within a tolerance
  'curve.rebuild': { label: 'nurbs.cmd.rebuild', needs: [{ kind: 'curve', n: 1 }], options: { method: 'count', count: 8, tol: 0.05, degree: 3 } },
  // MW.259: plain curves from the border of picked surfaces and (env.edges, a host with solid bodies) from edges and faces of a body
  'curve.edges': { label: 'nurbs.cmd.curve_edges', needs: [], more: 'surface', options: { holes: false, tol: 0.01 } },
  // 0.14 MW.409: a curve onto a surface, along a direction (along = x | y | z | -x | -y | -z | view | typed; dir is the typed one) or by the nearest point
  'curve.project': { label: 'nurbs.cmd.curve_project', needs: [{ kind: 'curve', n: 1 }, { kind: 'surface', n: 1 }], options: { along: '-z', dir: [0, 0, -1], both: false, extent: 'edge', reach: 10, tol: 0.01 } },   // MW.1731: extent, reach: project.js
  'curve.intersect': { label: 'nurbs.cmd.curve_intersect', needs: [{ kind: 'surface', n: 2 }], options: { tol: 0.001 } },   // ORS4.25: where two surfaces meet (ssi.js)
  'curve.pull': { label: 'nurbs.cmd.curve_pull', needs: [{ kind: 'curve', n: 1 }, { kind: 'surface', n: 1 }], options: { extent: 'edge', reach: 10, tol: 0.01 } },
  // 0.15 MW.755: a curve through places clicked on a surface (args.uv; args.surface, or args.face = a surface the host made of a part face), and its offset along the surface
  'curve.onSurface': { label: 'nurbs.cmd.curve_on_surface', needs: [{ kind: 'points', n: 2 }], options: { closed: false, startTo: '', startMatch: 'G1', endTo: '', endMatch: 'G1', tol: 0.01 } },
  'curve.offsetSurface': { label: 'nurbs.cmd.curve_offset_surface', needs: [{ kind: 'curve', n: 1 }, { kind: 'surface', n: 1 }], options: { distance: 5, tol: 0.01 } },
  'curve.match': { label: 'nurbs.cmd.match_curve', needs: [{ kind: 'end', n: 2 }], options: { continuity: 'G2' } },
  'curve.blend': { label: 'nurbs.cmd.blend_curve', needs: [{ kind: 'end', n: 2 }], options: { continuity: 'G2', continuityB: 'same', bulge: [1, 1] } },   // MW.421: G0–G4, per end ('same' = as the first end)
  'curve.tween': { label: 'nurbs.cmd.curve_tween', needs: [{ kind: 'curve', n: 2 }], options: { copies: 3, match: 'param', refit: false, tol: 0.01 } },   // DC.131
  // 0.15 MW.739: in any order; env.join = a host's body edges and sketch curves taken into the same join; smooth rounds the sharp corners
  'curve.join': { label: 'nurbs.cmd.join', needs: [{ kind: 'curve', n: 2 }], more: 'curve', options: { tol: 0.01, smooth: false, smoothTol: 0.5 } },
  'curve.split': { label: 'nurbs.cmd.split', needs: [{ kind: 'curve', n: 1 }], options: { at: 0.5 } },
  'surface.loft': { label: 'nurbs.cmd.loft', needs: [{ kind: 'curve', n: 2 }], options: { degree: 3, startKind: 'free', startDir: [0, 0, 1], startStrength: 1, endKind: 'free', endDir: [0, 0, 1], endStrength: 1, point: null, pointAt: 'end', tip: 'sharp', fullness: 1, centerline: null }, more: 'curve' },   // 0.14 MW.408: end conditions
  'surface.ruled': { label: 'nurbs.cmd.ruled', needs: [{ kind: 'curve', n: 2 }], options: {} },
  'surface.extrude': { label: 'nurbs.cmd.extrude', needs: [{ kind: 'curve', n: 1 }], options: { dir: [0, 0, 10] } },
  'surface.revolve': { label: 'nurbs.cmd.revolve', needs: [{ kind: 'curve', n: 1 }], options: { origin: [0, 0, 0], axis: [0, 0, 1], angle: 360 } },
  // MW.1379: continuity1 / continuity2 = how the surface meets the neighbour along rail 1 / rail 2, G0 | G1 | G2; `neighbours` = [{ surface, edge } | null] per rail
  'surface.sweep1': { label: 'nurbs.cmd.sweep1', needs: [{ kind: 'curve', n: 2 }], options: { tol: 0.01, frame: 'rmf', toPoint: false, continuity1: 'G0' } },
  'surface.sweep2': { label: 'nurbs.cmd.sweep2', needs: [{ kind: 'curve', n: 3 }], options: { tol: 0.01, keepHeight: false, toPoint: false, continuity1: 'G0', continuity2: 'G0' } },
  'surface.network': { label: 'nurbs.cmd.network', needs: [{ kind: 'curve', n: 4 }], options: { tol: 0.01 } },
  // MW.348: continuity1..4 = what each boundary curve (in picking order) should reach, G0 | G1 | G2; `continuity` may also be a list of four; `neighbours` = [{ surface, edge } | null] x4
  'surface.coons': { label: 'nurbs.cmd.coons', needs: [{ kind: 'curve', n: 4, min: 3 }], options: { continuity1: 'G0', continuity2: 'G0', continuity3: 'G0', continuity4: 'G0', crown: 0 } },   // MW.1258: three or four curves; crown = how far the middle is lifted
  // MW.1538: a hole of five to eight edges. args.edges = [{ surface, edge } | { curve }] in any order; continuity1..8 (or a list `continuity`)
  // per edge, in that order: G1 where there is a neighbour unless asked otherwise; height lifts the middle; join makes a solid where it closes
  'surface.fill_hole': { label: 'nurbs.cmd.fill_hole', needs: [{ kind: 'ring', n: 12, min: 5 }], options: { ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['continuity' + (i + 1), 'G1'])), height: 0 } },
  // MW.1390: a smooth surface fitted across loose points (args.points, 6 or more); report.scatter = the distances
  'surface.points': { label: 'nurbs.cmd.surface_points', needs: [{ kind: 'points', n: 6 }], options: { tol: 0.01, smoothness: 1 } },
  'surface.fromNet': { label: 'nurbs.cmd.from_net', needs: [{ kind: 'curve', n: 2 }], more: 'curve', options: { source: 'curves', degU: 3, degV: 3, pointsAre: 'control', nu: 4, nv: 4, sizeU: 90, sizeV: 90 } },   // MW.1367
  'surface.match': { label: 'nurbs.cmd.match_surface', needs: [{ kind: 'edge', n: 2 }], options: { continuity: 'G1' } },
  'surface.blend': { label: 'nurbs.cmd.blend_surface', needs: [{ kind: 'edge', n: 2 }], options: { continuity: 'G1', bulge: [1, 1] } },
  'surface.offset': { label: 'nurbs.cmd.offset', needs: [{ kind: 'surface', n: 1 }], options: { distance: 1, tol: 0.01 } },
  // MW.1368: kind 'natural' carries the surface on (as before); 'straight' adds a strip leaving the edge tangent or at an angle
  // MW.1624: a negative length sets a natural edge back; to 'target' takes the edge up to args.target, or to a typed plane (against x|y|z at planeAt)
  'surface.extend': { label: 'nurbs.cmd.extend', needs: [{ kind: 'edge', n: 1 }], options: { length: 5, kind: 'natural', angle: 0, lengthEnd: '', vary: 'linear', tol: 0.01, to: 'length', against: 'pick', planeAt: 0 } },
  'surface.rebuild': { label: 'nurbs.cmd.rebuild_surface', needs: [{ kind: 'surface', n: 1 }], options: { method: 'count', by: 'points', nu: 8, nv: 8, du: 3, dv: 3, tol: 0 } },   // MW.1035
  'surface.insertKnot': { label: 'nurbs.cmd.insert_knot', needs: [{ kind: 'surface', n: 1 }], options: { dir: 'u', at: 0.5, times: 1 } },
  'surface.elevate': { label: 'nurbs.cmd.elevate', needs: [{ kind: 'surface', n: 1 }], options: { dir: 'u', by: 1 } },
  // trimmed surfaces (0.8 DC.54 S2): the patch keeps its shape; the part shown is cut by loops in its (u, v) plane
  'surface.trimCurve': { label: 'nurbs.cmd.trim_curve', needs: [{ kind: 'surface', n: 1 }, { kind: 'curve', n: 1 }], options: { hole: false, tol: 0.1 } },
  'surface.trimRect': { label: 'nurbs.cmd.trim_rect', needs: [{ kind: 'surface', n: 1 }], options: { u0: 0.25, u1: 0.75, v0: 0.25, v1: 0.75, hole: false } },
  // 0.16: two surfaces trimmed against each other where they cross (mutual.js); args.a, args.b and where each was clicked, args.pickA / pickB ([u, v])
  'surface.trimSurface': { label: 'nurbs.cmd.trim_surface', needs: [{ kind: 'surface', n: 2 }], options: { both: true, keepCurve: false, tol: 0.01 } },
  'surface.trimSolid': { label: 'nurbs.cmd.trim_solid', needs: [{ kind: 'surface', n: 1 }, { kind: 'solid', n: 1 }], options: { keep: 'inside', tol: 0.01 } },   // MW.1736
  'surface.fillet_between': { label: 'nurbs.cmd.fillet_between', needs: [{ kind: 'surface', n: 2 }], options: { radius: 5, flipA: false, flipB: false, trim: 'both', carry: true, one: false, tol: 0.01 } },   // MW.1671
  'surface.trimCircle': { label: 'nurbs.cmd.trim_circle', needs: [{ kind: 'surface', n: 1 }], options: { u: 0.5, v: 0.5, r: 0.25, hole: true } },
  // 0.13 ORS4.37: turn the surface's normal round (the parametrisation runs the other way along u: the same shape, the other side is the front)
  'surface.reverseNormal': { label: 'nurbs.cmd.reverse_normal', needs: [{ kind: 'surface', n: 1 }], options: {} },
  // 0.15 ORS4.37: fair a surface within a tolerance (analysis.js fairSurface): the net is smoothed, the edges stay, report.fair = measured before / after
  'surface.fair': { label: 'nurbs.cmd.fair_surface', needs: [{ kind: 'surface', n: 1 }], options: { tol: 0.1, passes: 40 } },
  // 0.13 MW.41: a flat face from closed flat curves (outer curves start faces, curves inside are holes), trim.js planarFill
  'surface.planar': { label: 'nurbs.cmd.planar', needs: [{ kind: 'curve', n: 1 }], more: 'curve', options: { tol: 0.01 } },
  // 0.13 MW.118: keep the curve of a surface at a typed place as a curve of its own (dir 'u' = a curve that RUNS along u, i.e. v is fixed)
  'surface.isocurve': { label: 'nurbs.cmd.isocurve', needs: [{ kind: 'surface', n: 1 }], options: { dir: 'u', at: 0.5, count: 1, ends: false } },
  // 0.14 MW.285: a developable surface laid flat at true size beside the model (extra picks: curves on the surface, carried along); wrapBack is the way back
  'surface.unroll': { label: 'nurbs.cmd.unroll', needs: [{ kind: 'surface', n: 1 }], more: 'curve', options: { spacing: 10, approx: false, maxStretch: 0.01, tol: 0.01 } },
  'surface.wrapBack': { label: 'nurbs.cmd.wrap_back', needs: [{ kind: 'surface', n: 1 }], more: 'curve', options: { approx: false, maxStretch: 0.01, tol: 0.01 } },
  // 0.14 MW.349: the control net as a table, a check of it (doubled points, kinks, spare knots), and removing the spare knots (one step). The net is that of the whole untrimmed surface.
  'surface.net': { label: 'nurbs.cmd.net', needs: [{ kind: 'surface', n: 1 }], options: {} },
  'surface.net_check': { label: 'nurbs.cmd.net_check', needs: [{ kind: 'surface', n: 1 }], options: { tol: 0.001, factor: 5, minAngle: 2 } },
  'surface.remove_spare_knots': { label: 'nurbs.cmd.remove_spare_knots', needs: [{ kind: 'surface', n: 1 }], options: { tol: 0.001 } },
  'surface.untrim': { label: 'nurbs.cmd.untrim', needs: [{ kind: 'surface', n: 1 }], options: {} },
  // solids bounded by the surfaces, and Booleans on them (0.9 DC.54, solid.js): primitives, a solid from closing faces, union / subtract / intersect
  'solid.box': { label: 'nurbs.cmd.solid_box', needs: [], options: { corner: [0, 0, 0], size: [100, 60, 40] } },
  'solid.cylinder': { label: 'nurbs.cmd.solid_cylinder', needs: [], options: { base: [0, 0, 0], axis: [0, 0, 1], radius: 20, height: 50 } },
  'solid.sphere': { label: 'nurbs.cmd.solid_sphere', needs: [], options: { center: [0, 0, 0], radius: 25 } },
  // MW.1723: surfaces sewn into one sheet body (doc.shells) that may stay open; closed and not kept as a surface = a solid
  'sheet.stitch': { label: 'nurbs.cmd.stitch', needs: [], more: 'surface', options: { tol: B.TOL, keepSurface: false } },
  // MW.1724: edges of a sheet or solid opened; each edge is the pair of faces that share it, and the faces stay one body
  'sheet.unstitch': { label: 'nurbs.cmd.unstitch', needs: [{ kind: 'surface', n: 2 }], more: 'surface', options: {} },
  'solid.make': { label: 'nurbs.cmd.solid_make', needs: [], more: 'surface', options: { tol: B.TOL } },
  'solid.union': { label: 'nurbs.cmd.solid_union', needs: [{ kind: 'solid', n: 2 }], engine: 'manifold', options: { tol: B.TOL, keep: false } },
  'solid.subtract': { label: 'nurbs.cmd.solid_subtract', needs: [{ kind: 'solid', n: 2 }], engine: 'manifold', options: { tol: B.TOL, keep: false } },
  'solid.intersect': { label: 'nurbs.cmd.solid_intersect', needs: [{ kind: 'solid', n: 2 }], engine: 'manifold', options: { tol: B.TOL, keep: false } },
  // fillets and thickening (0.9 SU.747c, blend.js)
  'solid.fillet': { label: 'nurbs.cmd.solid_fillet', needs: [{ kind: 'surface', n: 2 }], engine: 'manifold', options: { radius: 5, radius2: 0, section: 'circular', rho: 0.5, weight: 1, distance2: 0, points: null, law: 'smooth', width: 0, tol: B.TOL } },
  'solid.fillet_edges': { label: 'nurbs.cmd.solid_fillet_edges', needs: [], more: 'surface', engine: 'manifold', options: { radius: 5, radius2: 0, section: 'circular', rho: 0.5, weight: 1, distance2: 0, points: null, law: 'smooth', width: 0, perEdge: null, corners: true, chain: false, joints: null, setbacks: null, tol: B.TOL } },
  'solid.chamfer_edges': { label: 'nurbs.cmd.solid_chamfer_edges', needs: [], more: 'surface', engine: 'manifold', options: { distance: 3, perEdge: null, setbacks: null, tol: B.TOL } },   // MW.1330: flat bevels of several edges, with set-back corners
  'solid.thicken': { label: 'nurbs.cmd.solid_thicken', needs: [{ kind: 'surface', n: 1 }], more: 'surface', options: { thickness: 2, second: 0, symmetric: false, flip: false, tol: B.TOL } },
  // reverse engineering (0.9 SU.1082, reverse.js): env.scan = the scan mesh { positions (mm), indices }; scan.solid sews every shown face not in a solid
  'scan.fit': { label: 'nurbs.cmd.scan_fit', needs: [], scan: true, options: { tol: 0.2, minShare: 0.01, maxPatches: 48 } },
  'scan.solid': { label: 'nurbs.cmd.scan_solid', needs: [], options: { gap: 0.5 } },
  // SubD cages that are exact NURBS (0.9 D9.8, cage.js): env.cage = { verts (mm), quads } of the selected mesh; one surface per regular quad
  'cage.surfaces': { label: 'nurbs.cmd.cage_surfaces', needs: [], cage: true, options: {} },
  'surface.movePoles': { label: 'nurbs.cmd.move_poles', needs: [{ kind: 'surface', n: 1 }], options: { poles: [], dir: 'n', distance: 0 } },   // MW.772: args.poles = [[i, j], …]
  'solid.ungroup': { label: 'nurbs.cmd.solid_ungroup', needs: [{ kind: 'solid', n: 1 }], options: {} },
});

const geo = (doc, id, kind) => {
  const it = D.item(doc, id);
  if (!it || (kind && it.kind !== kind)) fail('nurbs.err.no_item', { id });
  return it[it.kind];
};

export function pick(doc, ref) {
  const [id, sub] = String(ref).split('.');
  const it = D.item(doc, id);
  if (!it) fail('nurbs.err.no_item', { id });
  if (!sub) return it[it.kind];
  if (it.kind === 'surface') return S.edgeCurve(it.surface, sub);
  const e = C.endsOf(it.curve);
  if (sub === 'start' || sub === 'end') return e[sub];
  fail('nurbs.err.edge');
}

const addNew = (doc, kind, g, name) => { const r = D.add(doc, kind, g, { name }); return [r.doc, r.id]; };
const replaced = (doc, id, g) => D.replace(doc, id, g);

// MW.413: the Size choice (radius | points | width); without it, whatever was given is used
const usePts = (o) => Array.isArray(o.points) && o.points.length > 0 && (o.size == null || o.size === 'points');
const useWidth = (o) => o.width > 0 && (o.size == null || o.size === 'width');

// MW.348: Patch with a continuity for each of its four boundary curves (picking order = v0, v1, u0, u1 of the Coons surface).
// Each edge above G0 is matched to the neighbour found on it (given, or the document surface edge lying on the boundary), the
// opposite pair first; every match is the one matchSurface does and is kept as a link. The measured table is the result.
const COONS_EDGES = ['v0', 'v1', 'u0', 'u1'];
const rankOf = (w) => +String(w).slice(1);
/** Each row's edge of `surf` matched to its neighbour's edge (the one matchSurface does) and kept as a link. */
function matchRows(out, id, surf, rows, corners) {
  const done = new Set();
  for (const r of rows) {
    const across = corners && [...done].some((e) => e[0] !== r.edge[0]);
    surf = M.matchSurface(surf, r.edge, D.item(out, r.neighbour.surface).surface, r.neighbour.edge, { continuity: r.want, keepEnds: across }).surface;
    done.add(r.edge);
  }
  if (rows.length) out = D.replace(out, id, surf);
  for (const r of rows) out = D.link(out, id, r.edge, r.neighbour.surface, r.neighbour.edge, r.want);
  return { doc: out, surface: surf };
}
/** What each row's edge measures against its neighbour now: reached, gap, angle, curvature difference, and why it is less than asked. */
function measureRows(out, surf, rows) {
  for (const r of rows) {
    if (!r.neighbour) { r.got = 'G0'; r.note = r.want === 'G0' ? null : r.note || 'no_neighbour'; continue; }
    const m = G.surfaceEdge(surf, r.edge, D.item(out, r.neighbour.surface).surface, r.neighbour.edge);
    Object.assign(r, { got: m.cls, gap: m.gap, angle: m.angle, dk: m.dk.max, rel: m.rel });
    if (rankOf(m.cls === 'none' ? 'G0' : m.cls) < rankOf(r.want)) r.note = 'short';
  }
}
/** How far curve c stays from curve d, sampled. */
function farthest(c, d) { let m = 0; const [a, b] = C.domain(c); for (let k = 0; k <= 16; k++) m = Math.max(m, C.closestParam(d, C.point(c, a + (b - a) * k / 16)).d); return m; }
/**
 * MW.1624: what Extend surface is to go up to. A typed plane (against = x | y | z: the plane across that axis at planeAt), or
 * args.target: an item or solid of the set by id (one face of a solid means the whole solid), a face or body the host hands over
 * ({ surfaces: [{ surface, trim }] }), or a plane ({ plane: { o, n } }).
 */
function extendTarget(doc, o) {
  if (o.against !== 'pick') {
    const i = ['x', 'y', 'z'].indexOf(o.against), at = Number(o.planeAt);
    if (i < 0 || !Number.isFinite(at) || Math.abs(at) > 1e6) fail('nurbs.err.extend_opt');
    const axis = [0, 0, 0], point = [0, 0, 0];
    axis[i] = 1; point[i] = at;
    return { plane: { o: point, n: axis } };
  }
  const t = o.target;
  if (typeof t === 'string') {
    if (t === o.surface) fail('nurbs.err.extend_self');
    const face = (i) => ({ surface: i.surface, trim: i.trim || null });
    const it = D.item(doc, t), body = B.solid(doc, t) || (it && B.solidOf(doc, t));
    if (body) {
      if (body.faces.includes(o.surface)) fail('nurbs.err.extend_self');
      return { surfaces: B.facesOf(doc, body.id).map(face) };
    }
    if (it && it.kind === 'curve') return { curve: it.curve };
    if (it && it.kind === 'surface') return { surfaces: [face(it)] };
    fail('nurbs.err.extend_target');
  }
  if (t && Array.isArray(t.surfaces) && t.surfaces.length && t.surfaces.length <= 2000) {
    return { surfaces: t.surfaces.map((f) => { const surface = S.cleanSurface(f.surface); return { surface, trim: f.trim ? TR.cleanTrim(f.trim, surface) : null }; }) };
  }
  const p = t && t.plane, vec = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
  if (p && vec(p.o) && vec(p.n) && Math.hypot(...p.n) > 1e-9) return { plane: { o: p.o.slice(), n: p.n.slice() } };
  if (t && t.mesh) fail('nurbs.err.extend_mesh');
  fail('nurbs.err.extend_target');
}
/** Is any of this edge cut off by the surface's trim? (looked at just inside the edge) */
function edgeTrimmed(it, edge) {
  if (!it.trim) return false;
  const s = it.surface, e = S.edgeParams(s, edge), [ua, ub] = e.dir === 'u' ? S.domainU(s) : S.domainV(s);
  const inside = e.fixed + e.inward * (ub - ua) * 1e-4;
  for (let k = 1; k < 16; k++) {
    const t = e.a + (e.b - e.a) * k / 16;
    if (!TR.contains(s, it.trim, ...(e.dir === 'u' ? [inside, t] : [t, inside]))) return true;
  }
  return false;
}
/** MW.1379: the neighbour of a rail: the given one, or the first surface of the document with an edge lying on the rail (both ways round). */
function railNeighbour(doc, id, rail, given, tol) {
  if (given) {
    const it = D.item(doc, given.surface);
    if (!it || it.kind !== 'surface' || given.surface === id) fail('nurbs.err.no_item', { id: String(given.surface) });
    if (!S.EDGES.includes(given.edge)) fail('nurbs.err.edge');
    return { surface: given.surface, edge: given.edge };
  }
  for (const it of D.surfaces(doc)) {
    if (it.id === id) continue;
    for (const e of S.EDGES) { const c = S.edgeCurve(it.surface, e); if (farthest(rail, c) <= tol && farthest(c, rail) <= tol) return { surface: it.id, edge: e }; }
  }
  return null;
}
/** The surface made ready to be bent at its rail edges: a profile direction of degree 1 or with few control points has nothing
 *  that can move, so it is raised to a smooth degree and given knots (both exact: the shape is not changed). */
function roomToMatch(s, level) {
  const deg = level >= 2 ? 5 : 3;
  if (s.degU < deg) s = S.elevate(s, 'u', deg - s.degU);
  while (s.cvs.length < 2 * level + 3) {
    const ks = [...new Set(s.knotsU)];
    let at = 0, w = 0;
    for (let i = 0; i + 1 < ks.length; i++) if (ks[i + 1] - ks[i] > w) { w = ks[i + 1] - ks[i]; at = (ks[i] + ks[i + 1]) / 2; }
    s = S.insertKnot(s, 'u', at);
  }
  return s;
}
/** MW.1379: after a sweep, the edges that run along the rails (u0 = where the profile starts, u1 = where it ends) are matched to
 *  the surfaces those rails lie on. Position asked with a neighbour found pulls the fitted edge onto the neighbour's edge. */
function sweepMatch(doc, out, id, rails, want, given, tol) {
  for (const w of want) if (!['G0', 'G1', 'G2'].includes(w)) fail('nurbs.err.continuity');
  const before = D.item(out, id).surface;
  const reach = Math.max(tol, G.TOL.g0);
  const rows = rails.map((rail, i) => {
    let edge = i ? 'u1' : 'u0', off = false;
    if (rails.length === 1) {   // one rail: whichever end of the profile runs along it, the start first
      const d0 = farthest(rail, S.edgeCurve(before, 'u0')), d1 = farthest(rail, S.edgeCurve(before, 'u1'));
      if (d0 > 10 * reach && d1 < d0) edge = 'u1';
      off = Math.min(d0, d1) > 10 * reach;
    }
    const r = { index: i + 1, edge, want: want[i], neighbour: null, got: null };
    const n = railNeighbour(out, id, rail, given && given[i], reach);
    if (!n) return r;
    if (off) { if (r.want !== 'G0') r.note = 'off_rail'; return r; }
    if (edgeTrimmed(D.item(out, n.surface), n.edge)) {
      if (r.want !== 'G0') fail('nurbs.err.sweep_edge_trimmed', { n: r.index });
      return r;
    }
    r.neighbour = n;
    r.gapBefore = G.surfaceEdge(before, edge, D.item(out, n.surface).surface, n.edge).gap;
    return r;
  });
  if (!rows.some((r) => r.neighbour || r.want !== 'G0')) return null;   // nothing asked, nothing found: the sweep as it was
  // an edge asked for Position that already lies on its neighbour is left exactly as it is
  const asked = rows.filter((r) => r.neighbour && (r.want !== 'G0' || r.gapBefore > 1e-9));
  const level = Math.max(0, ...asked.map((r) => rankOf(r.want)));
  let surf = level ? roomToMatch(before, level) : before;
  const m = matchRows(out, id, surf, asked, false);
  surf = m.surface; out = m.doc;
  for (const r of rows) if (r.neighbour && !asked.includes(r)) out = D.link(out, id, r.edge, r.neighbour.surface, r.neighbour.edge, r.want);
  measureRows(out, surf, rows);
  let moved = 0;
  if (asked.length) {
    const [a0, a1] = S.domainU(before), [b0, b1] = S.domainV(before), [c0, c1] = S.domainU(surf), [d0, d1] = S.domainV(surf);
    for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) {
      const x = i / 16, y = j / 16;
      moved = Math.max(moved, V.dist(S.point(before, a0 + (a1 - a0) * x, b0 + (b1 - b0) * y), S.point(surf, c0 + (c1 - c0) * x, d0 + (d1 - d0) * y)));
    }
  }
  return { doc: out, rails: rows, moved };
}
function patchMatch(doc, out, id, want, given, edges = COONS_EDGES) {
  let surf = D.item(out, id).surface;
  const rank = (w) => +String(w).slice(1);
  const rows = edges.map((edge, i) => ({ index: i + 1, edge, want: want[i], neighbour: null, got: null }));
  const near = (c, d) => { let m = 0; const [a, b] = C.domain(c); for (let k = 0; k <= 8; k++) m = Math.max(m, C.closestParam(d, C.point(c, a + (b - a) * k / 8)).d); return m; };
  const tol = G.TOL.g0;
  rows.forEach((r, i) => {
    if (r.want === 'G0') return;
    const g = given && given[i];
    if (g && g.surface && g.edge) { r.neighbour = { surface: g.surface, edge: g.edge }; return; }
    const mine = S.edgeCurve(surf, r.edge);
    for (const it of D.surfaces(out)) {
      if (it.id === id) continue;
      for (const e of S.EDGES) { const c = S.edgeCurve(it.surface, e); if (near(mine, c) <= tol && near(c, mine) <= tol) { r.neighbour = { surface: it.id, edge: e }; break; } }
      if (r.neighbour) break;
    }
  });
  // Matching one edge moves the control points next to the corners, which the perpendicular pair shares: the second pair
  // keeps the corner control points the first pair left (matchSurface keepEnds), so the first pair stays on its neighbours.
  const m = matchRows(out, id, surf, rows.filter((r) => r.neighbour && D.item(out, r.neighbour.surface)), true);
  surf = m.surface; out = m.doc;
  measureRows(out, surf, rows);
  return { doc: out, edges: rows };
}

// MW.1538: the faces that fill a hole (nfill.js), kept as one set, linked to each other and to the neighbours, then measured
const MATCH_OF = { G0: 'position', G1: 'tangent', G2: 'curvature' };
function fillBuild(doc, o, names) {
  const list = Array.isArray(o.edges) ? o.edges : [];
  const edges = list.map((e, i) => {
    const want = (Array.isArray(o.continuity) ? o.continuity[i] : o['continuity' + (i + 1)]) || 'G1';
    if (!MATCH_OF[want]) fail('nurbs.err.continuity');
    if (e && e.curve) return { curve: geo(doc, e.curve, 'curve'), neighbor: null, match: 'position', from: null, want: 'G0' };
    const it = e && D.item(doc, e.surface);
    if (!it || it.kind !== 'surface') fail('nurbs.err.no_item', { id: String(e && e.surface) });
    if (!S.EDGES.includes(e.edge)) fail('nurbs.err.edge');
    if (edgeTrimmed(it, e.edge)) fail('nurbs.err.fill_trimmed', { name: it.name || it.id });
    return { curve: S.edgeCurve(it.surface, e.edge), neighbor: it.surface, match: MATCH_OF[want], from: { surface: it.id, edge: e.edge }, want };
  });
  const r = fillHole({ edges, height: o.height });
  let out = doc;
  const ids = [];
  const name = o.name || names.fill || 'Fill';
  r.surfaces.forEach((s, i) => { const x = D.add(out, 'surface', s, { name: name + ' ' + (i + 1) }); out = x.doc; ids.push(x.id); });
  out = D.setFill(out, ids);
  // the seams, then each outer edge: its first half is face i's v0, its second the next face's u0
  const N = ids.length;
  ids.forEach((id, i) => { out = D.link(out, id, 'u1', ids[(i + 1) % N], 'v1', 'G1'); });
  r.order.forEach((k, i) => {
    const e = edges[k];
    if (!e.from) return;
    out = D.link(out, ids[i], 'v0', e.from.surface, e.from.edge, e.want);
    out = D.link(out, ids[(i + 1) % N], 'u0', e.from.surface, e.from.edge, e.want);
  });
  const rows = r.edges.map((m) => ({ index: m.index + 1, match: m.match, gap: m.gap, angle: m.angle, dk: m.dk, rel: m.rel, met: m.met, surface: edges[m.index].from?.surface || null }));
  const report = { n: N, edges: rows, seam: r.seams, folded: r.folded, met: r.met && !r.folded, height: r.height, join: closingSet(out) };
  if (o.join) {
    if (!report.join) fail('nurbs.err.fill_no_solid');
    out = joinSet(out, report.join);
    report.joined = true;
  }
  return { doc: out, ids, report };
}
/** The shown surfaces when together they close into one solid, else null. */
function closingSet(doc) {
  const list = D.surfaces(doc).filter((i) => !i.hidden);
  if (list.length < 2 || list.length > 120) return null;
  try { return B.sew(list.map((i) => ({ id: i.id, surface: i.surface, trim: i.trim || null }))).closed ? list.map((i) => i.id) : null; } catch { return null; }
}
/** The surfaces made one solid; the groups some of them were in are given up first. */
export function joinSet(doc, ids) {
  let out = doc;
  for (const b of B.solids(out)) if (b.faces.some((f) => ids.includes(f))) out = B.removeSolid(out, b.id);
  return B.addSolid(out, ids, {}).doc;
}

// MW.1258: the patch from its curves (three or four), then the edges matched to their neighbours, then the crown, which keeps each
// matched edge's tangent or curvature. The item keeps what it was made from, so the crown can be changed later.
function patchBuild(doc, o, curveList) {
  const again = o.surface ? D.item(doc, o.surface) : null;
  let spec;
  if (o.surface) {
    if (!again || !again.patch) fail('nurbs.err.patch_gone');
    spec = { ...again.patch, crown: o.crown };
    if (spec.curves.some((c) => !D.item(doc, c) || D.item(doc, c).kind !== 'curve')) fail('nurbs.err.patch_gone');
  } else {
    const n = (o.curves || []).length >= 4 ? 4 : 3;
    spec = { curves: (o.curves || []).slice(0, n), continuity: Array.from({ length: n }, (_, i) => (Array.isArray(o.continuity) ? o.continuity[i] : o['continuity' + (i + 1)]) || 'G0'), neighbours: o.neighbours, crown: o.crown };
  }
  const crown = Number(spec.crown) || 0;
  if (!(Math.abs(crown) <= 1e6)) fail('nurbs.err.crown');
  const cs = curveList(spec.curves);
  const r = cs.length === 3 ? K.coons3(cs[0], cs[1], cs[2]) : K.coons(cs[0], cs[1], cs[2], cs[3]);
  const edges = cs.length === 3 ? r.report.sides : COONS_EDGES;
  let out, id, report = r.report, table = null;
  if (again) { id = again.id; out = replaced(doc, id, r.surface); } else [out, id] = addNew(doc, 'surface', r.surface, o.name);
  const want = spec.continuity;
  if (want.some((w) => w !== 'G0')) {
    const m = patchMatch(doc, out, id, want, spec.neighbours, edges);
    out = m.doc; table = m.edges; report = { ...report, patch: table };
  }
  if (crown) {
    const order = COONS_EDGES.map((edge) => { const row = table && table.find((x) => x.edge === edge); return row && row.neighbour ? +row.want.slice(1) : 0; });
    const k = K.crown(D.item(out, id).surface, crown, { order });
    out = replaced(out, id, k.surface);
    report = { ...report, crown: k.report.crown, height: k.report.height };
    for (const row of table || []) {   // what each matched edge measures with the crown on
      if (!row.neighbour) continue;
      const m = G.surfaceEdge(k.surface, row.edge, D.item(out, row.neighbour.surface).surface, row.neighbour.edge);
      Object.assign(row, { got: m.cls, gap: m.gap, angle: m.angle, dk: m.dk.max, rel: m.rel });
      row.note = +String(m.cls === 'none' ? 'G0' : m.cls).slice(1) < +row.want.slice(1) ? 'short' : null;
    }
  }
  const neighbours = spec.curves.map((_, i) => { const row = table && table[i]; return row ? row.neighbour : (spec.neighbours && spec.neighbours[i]) || null; });
  out = D.setPatch(out, id, { curves: spec.curves, continuity: want, neighbours, crown });
  return { doc: out, id, report };
}

// MW.1367: the grid Surface from a net is built from: a table, a flat grid on the XY plane at the origin, or the picked curves
function netInput(doc, o) {
  if (o.table != null) {
    const t = typeof o.table === 'string' ? AN.readNetTable(o.table) : o.table;
    return { source: 'table', grid: t.grid, weights: t.weights, turned: 0 };
  }
  if (o.flat) {
    const { nu, nv, sizeU, sizeV } = o.flat;
    if (!Number.isInteger(nu) || !Number.isInteger(nv) || nu < 2 || nv < 2 || !(sizeU > 0) || !(sizeV > 0) || !Number.isFinite(sizeU) || !Number.isFinite(sizeV)) fail('nurbs.err.net_flat');
    if (nu * nv > C.MAX_CVS) fail('nurbs.err.too_many', { max: C.MAX_CVS });
    const grid = Array.from({ length: nu }, (_, i) => Array.from({ length: nv }, (_, j) => [sizeU * i / (nu - 1), sizeV * j / (nv - 1), 0]));
    return { source: 'flat', grid, weights: null, turned: 0 };
  }
  const list = (o.curves || []).map((c) => geo(doc, c, 'curve'));
  if (list.length < 2) fail('nurbs.err.need', { kind: 'curve', n: 2 });
  const want = list[0].cvs.length;
  list.forEach((c, i) => { if (c.cvs.length !== want) fail('nurbs.err.net_curves', { n: i + 1, have: c.cvs.length, want }); });
  const grid = [], weights = [];
  let turned = 0;
  for (const c of list) {
    let row = c.cvs.map((p) => p.slice()), w = c.w ? c.w.slice() : c.cvs.map(() => 1);
    const last = grid.at(-1);
    // a curve drawn the other way round would twist the net: turn its row when that brings its ends nearer the row before
    if (last && V.dist(row.at(-1), last[0]) + V.dist(row[0], last.at(-1)) < V.dist(row[0], last[0]) + V.dist(row.at(-1), last.at(-1)) - 1e-9) { row.reverse(); w.reverse(); turned++; }
    grid.push(row); weights.push(w);
  }
  return { source: 'curves', grid, weights: list.some((c) => c.w) ? weights : null, turned };
}

// a table carries no knots: when a surface already there has this very net, say how far the new one is from it
function netMatch(doc, grid, weights, made) {
  for (const it of D.surfaces(doc)) {
    const s = it.surface;
    if (s.cvs.length !== grid.length || s.cvs[0].length !== grid[0].length) continue;
    const same = s.cvs.every((row, i) => row.every((p, j) => V.dist(p, grid[i][j]) <= 1e-9 && Math.abs((s.w ? s.w[i][j] : 1) - (weights ? weights[i][j] : 1)) <= 1e-9));
    if (!same) continue;
    const unit = (x) => S.reparam(x, [0, 1], [0, 1]);
    const a = unit(s), b = unit(made);
    const knots = (x, y) => x.length === y.length && x.every((v, k) => Math.abs(v - y[k]) <= 1e-9);
    return { id: it.id, name: it.name || it.id, distance: K.surfaceDistance(a, b).max, evened: a.degU !== b.degU || a.degV !== b.degV || !knots(a.knotsU, b.knotsU) || !knots(a.knotsV, b.knotsV) };
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ MW.1723: stitched sheets

export const STITCH_MAX_TOL = 100;
const up4 = (x) => Math.ceil(x * 1e4 - 1e-6) / 1e4;
/** The index lists of `items` that are faces of one stitched sheet (joinedTo counts them as joined, whatever the gap). */
const sheetGroups = (doc, items) => B.shells(doc).flatMap((h) => {
  const idx = items.map((it, i) => (h.faces.includes(it.id) ? i : -1)).filter((i) => i >= 0);
  // MW.1724: across an opened edge the faces of one sheet do not count as joined
  return h.open?.length ? edgeGroups(idx.map((i) => items[i]), { tol: h.tol || B.TOL }).map((g) => g.map((k) => idx[k])) : [idx];
}).filter((g) => g.length > 1);

/** MW.1724: Unstitch. o = { faces: [a, b, a, b, …] (two faces per edge), at: [[x, y, z] | null per edge: where it was clicked] }. */
function unstitch(doc, o) {
  const f = Array.isArray(o.faces) ? o.faces : [];
  if (!f.length || f.length % 2) fail('nurbs.err.unstitch_none');
  let out = doc, opened = 0;
  const touched = new Set();
  for (let i = 0; i < f.length; i += 2) {
    const pair = [f[i], f[i + 1]], its = pair.map((id) => { const it = D.item(out, id); if (!it || it.kind !== 'surface') fail('nurbs.err.no_item', { id }); return it; });
    const nm = its.map((it) => it.name || it.id);
    const bodies = pair.map((id) => B.solidOf(out, id) || B.shellWith(out, id));
    const loose = bodies.findIndex((b) => !b);
    if (loose >= 0) fail('nurbs.err.unstitch_loose', { name: nm[loose] });
    if (pair[0] === pair[1]) fail('nurbs.err.unstitch_one_face', { name: nm[0] });
    if (bodies[0].id !== bodies[1].id) fail('nurbs.err.unstitch_two', { a: nm[0], b: nm[1] });
    const body = bodies[0], isSolid = !!B.solidOf(out, pair[0]), [x, y] = [...pair].sort();
    let st = [];
    try { st = openStretches(D.item(out, x), D.item(out, y), { tol: (!isSolid && body.tol) || B.TOL }); } catch (e) { if (!e || !e.code) throw e; }
    if (!st.length) fail('nurbs.err.unstitch_no_edge', { a: nm[0], b: nm[1] });
    let k;
    if (st.length > 1) {   // two faces that meet along several edges: the place clicked says which
      const p = Array.isArray(o.at) && o.at[i / 2];
      if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite)) fail('nurbs.err.unstitch_which', { a: nm[0], b: nm[1], n: st.length });
      const d = st.map((s) => Math.min(...s.pts.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]))));
      k = d.indexOf(Math.min(...d));
    }
    const rec = k === undefined ? [x, y] : [x, y, k];
    const had = (!isSolid && body.open) || [];
    if (had.some((r) => r[0] === x && r[1] === y && (r[2] === undefined || k === undefined || r[2] === k))) fail('nurbs.err.unstitch_already', { a: nm[0], b: nm[1] });
    let sheet;
    if (isSolid) {   // the solid becomes a sheet with the same faces and name
      const base = B.removeSolid(out, body.id);
      sheet = { id: B.nextShellId(base), name: body.name || body.id, faces: body.faces.slice(), closed: false, open: [rec] };
      out = B.withShells(base, [...B.shells(base), sheet]);
    } else {
      sheet = { ...body, closed: false, open: [...had, rec] };
      out = B.withShells(out, B.shells(out).map((h) => (h.id === body.id ? sheet : h)));
    }
    touched.add(sheet.id);
    opened++;
  }
  const bodies = [...touched].map((id) => {
    const h = B.shell(out, id), j = joinsOf(markOpen(h.faces.map((x) => D.item(out, x)), [h]), h.tol || B.TOL);
    return { id, name: h.name, faces: h.faces.length, edges: h.open.length, runs: j.open, parts: j.groups };
  });
  return { doc: out, report: { opened, bodies, faceIds: bodies.flatMap((b) => B.shell(out, b.id).faces) } };
}

/** How the surfaces join within `tol`: the count of shared edges and of free stretches, and the separate groups of faces. */
function joinsOf(items, tol) {
  const an = sheetOf(items, { tol, orient: false });
  const pairs = new Map();
  for (const e of an.shared) {
    const key = Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b), n = pairs.get(key) || [0, 0];
    n[e.a < e.b ? 0 : 1]++; pairs.set(key, n);
  }
  const group = new Int32Array(items.length).fill(-1);
  let groups = 0;
  for (let s = 0; s < items.length; s++) {
    if (group[s] >= 0) continue;
    const q = [s]; group[s] = groups;
    while (q.length) for (const n of an.neighbours[q.pop()]) if (group[n.face] < 0) { group[n.face] = groups; q.push(n.face); }
    groups++;
  }
  return { joined: [...pairs.values()].reduce((a, [x, y]) => a + Math.max(x, y), 0), open: an.runs.length, group, groups, neighbours: an.neighbours };
}

/** Stitch: o = { surfaces (none: every shown surface that is not in a solid), tol, keepSurface, name, names }. */
function stitch(doc, o, names) {
  const tol = Number(o.tol);
  if (!(tol > 0 && tol <= STITCH_MAX_TOL)) fail('nurbs.err.stitch_tol', { max: STITCH_MAX_TOL });
  const picked = Array.isArray(o.surfaces) && o.surfaces.length ? o.surfaces : D.surfaces(doc).filter((i) => !i.hidden && !B.solidOf(doc, i.id)).map((i) => i.id);
  const ids = [];
  for (const id of picked) {
    const b = B.solidOf(doc, id);
    if (b) fail('nurbs.err.solid_taken', { id, solid: b.name || b.id });
    const h = B.shellWith(doc, id);   // a face of a sheet brings its whole sheet: the two are sewn again as one
    for (const f of h ? h.faces : [id]) if (!ids.includes(f)) ids.push(f);
  }
  if (ids.length < 2) fail('nurbs.err.stitch_one');
  const items = ids.map((id) => { const it = D.item(doc, id); if (!it || it.kind !== 'surface') fail('nurbs.err.no_item', { id }); return it; });
  const nm = (i) => items[i].name || items[i].id;
  const j = joinsOf(items, tol);
  const lone = j.neighbours.findIndex((l) => !l.length);
  if (lone >= 0) {
    const gap = boundaryGap(items, lone);
    if (!Number.isFinite(gap)) fail('nurbs.err.stitch_no_edge', { name: nm(lone) });
    fail(gap > tol ? 'nurbs.err.stitch_alone' : 'nurbs.err.stitch_touch', { name: nm(lone), gap: up4(gap), tol });
  }
  if (j.groups > 1) {
    const rest = items.map((_, i) => i).filter((i) => j.group[i] !== 0);
    let gap = Infinity, at = rest[0];
    for (const i of rest) { const g = boundaryGap(items, i, items.map((_, k) => k).filter((k) => j.group[k] === 0)); if (g < gap) { gap = g; at = i; } }
    fail('nurbs.err.stitch_groups', { name: nm(at), gap: up4(gap), tol });
  }
  const old = B.shells(doc).filter((h) => h.faces.some((f) => ids.includes(f)));
  const base = old.length ? B.withShells(doc, B.shells(doc).filter((h) => !old.includes(h))) : doc;
  const closed = j.open === 0;
  const report = { faces: ids.length, joined: j.joined, open: j.open, closed, tol, faceIds: ids };
  const reclosed = old.reduce((n, h) => n + (h.open?.length || 0), 0);   // MW.1724: Stitch closes the opened edges it sews
  if (reclosed) report.reclosed = reclosed;
  let gaps = false;
  if (closed && !o.keepSurface) {
    try {   // exactly the solid Solid from surfaces makes
      const r = B.addSolid(base, ids, { name: o.name, tol: B.TOL });
      return { doc: r.doc, report: { ...report, kind: 'solid', id: r.id, volume: r.report.volume, area: r.report.area } };
    } catch (e) {
      if (!e || e.code !== 'nurbs.err.solid_open' || tol <= B.TOL) throw e;
      gaps = true;   // closed within the asked tolerance only: a solid's faces must meet within its own, so it stays a surface
    }
  }
  const id = old.length ? old[0].id : B.nextShellId(base);
  const name = o.name || (old.length && old[0].name) || ((names && names.sheet) || 'Sheet') + ' ' + id.replace(/^h/, '');
  const rec = { id, name: String(name).slice(0, 200), faces: ids, closed, ...(tol > B.TOL ? { tol } : {}) };
  return { doc: B.withShells(base, [...B.shells(base), rec]), report: { ...report, kind: 'sheet', id, name: rec.name, gaps } };   // a new record: nothing is held open
}

/**
 * After any other command: a sheet keeps the faces that are still there (and the pieces a face was cut into, `grew`), leaves
 * out those that went into a solid, and says again whether it is closed when a face of it changed.
 */
function keepSheets(before, after, grew = {}) {
  if (!B.shells(before).length || before === after) return after;
  const now = new Map(after.items.map((i) => [i.id, i])), was = new Map(before.items.map((i) => [i.id, i]));
  const list = [];
  for (const h of B.shells(before)) {
    const faces = h.faces.flatMap((f) => [f, ...(grew[f] || [])]).filter((f) => now.has(f) && !B.solidOf(after, f));
    if (faces.length < 2) continue;
    let closed = h.closed;
    // MW.1724: opened edges go with their faces; the pieces a face was cut into keep them
    const open = (h.open || []).flatMap((r) => [r, ...[0, 1].flatMap((s) => (grew[r[s]] || []).map((p) => { const q = r.slice(0, 2); q[s] = p; return q.sort(); }))]).filter((r) => faces.includes(r[0]) && faces.includes(r[1]));
    if (open.length) closed = false;
    else if (faces.length !== h.faces.length || faces.some((f) => now.get(f) !== was.get(f))) {
      try { closed = joinsOf(faces.map((f) => now.get(f)), h.tol || B.TOL).open === 0; } catch { closed = false; }
    }
    const { open: _old, ...rest } = h;
    list.push({ ...rest, faces, closed, ...(open.length ? { open } : {}) });
  }
  return B.withShells(after, list);
}

export function run(doc, id, args = {}, env = {}) {
  const cmd = COMMANDS[id];
  if (!cmd) fail('nurbs.err.no_command', { id });
  const o = { ...cmd.options, ...args };
  let out = doc, ids = [], report = null;
  const grew = {};   // MW.1723: faces a command added to a face of a sheet
  const curves = (n) => { const list = (o.curves || []).map((c) => geo(doc, c, 'curve')); if (list.length < n) fail('nurbs.err.need', { kind: 'curve', n }); return list; };
  switch (id) {
    case 'curve.points': { const c = F.interpolate(o.points, o.degree); [out, ids[0]] = addNew(doc, 'curve', c, o.name); break; }
    case 'curve.formula': {   // MW.424: o.curve = an item made this way: it is rebuilt in place (its formulas are kept on the item)
      const f = { x: o.x, y: o.y, z: o.z, t0: o.t0, t1: o.t1, names: o.names, tol: o.tol };
      const r = FM.curveFromFormulas(f);
      const keep = FM.cleanFormula({ ...f, names: typeof o.names === 'string' ? o.names : Object.entries(o.names || {}).map(([k, v]) => k + ' = ' + v).join('; '), tol: Number(o.tol) });
      let id;
      if (o.curve && D.item(doc, o.curve) && D.item(doc, o.curve).kind === 'curve') { out = replaced(doc, o.curve, r.curve); id = o.curve; }
      else [out, id] = addNew(doc, 'curve', r.curve, o.name);
      out = { ...out, items: out.items.map((i) => (i.id === id ? { ...i, formula: keep } : i)) };
      ids[0] = id; report = r.report; break;
    }
    case 'curve.cvs': {
      const deg = Math.min(o.degree, o.points.length - 1);
      const c = { deg, knots: (o.knots || null) ?? clamped(o.points.length, deg), cvs: o.points, w: o.weights || null };
      [out, ids[0]] = addNew(doc, 'curve', c, o.name); break;
    }
    case 'curve.insertKnot': { const [c] = curves(1); out = replaced(doc, o.curves[0], C.insertKnot(c, at(c, o.at), o.times)); break; }
    case 'curve.removeKnot': { const [c] = curves(1); const r = C.removeKnot(c, at(c, o.at), 1, o.tol); out = replaced(doc, o.curves[0], r.curve); report = { removed: r.removed }; break; }
    case 'curve.elevate': { const [c] = curves(1); out = replaced(doc, o.curves[0], C.elevate(c, o.by)); break; }
    case 'curve.reduce': { const [c] = curves(1); const r = C.reduce(c, o.tol); if (!r) fail('nurbs.err.reduce', { tol: o.tol }); out = replaced(doc, o.curves[0], r.curve); report = { error: r.error }; break; }
    case 'curve.rebuild': {
      const [c] = curves(1), was = c.cvs.length;
      let curve, dev;
      if (o.method === 'tolerance') {
        const r = F.rebuildToTolerance(c, o.tol, { degree: o.degree });
        if (!r) fail('nurbs.err.rebuild_tol', { tol: o.tol, was });
        curve = r.curve; dev = r.maxDeviation;
      } else { const r = F.rebuild(c, o.count, o.degree); curve = r.curve; dev = r.deviation.max; }
      out = replaced(doc, o.curves[0], curve); report = { rebuild: { points: curve.cvs.length, was, deviation: dev, tol: o.method === 'tolerance' ? o.tol : null } }; break;
    }
    case 'curve.edges': {
      const r = edgeCurves(doc, o, env.edges || null);
      out = r.doc; ids = r.ids; report = { edges: r.report }; break;
    }
    case 'curve.intersect': {   // ORS4.25: the curves where two surfaces meet, from the shared intersection (ssi.js); a surface's trim is not followed
      const ss = (o.surfaces || []).slice(0, 2);
      if (ss.length !== 2 || ss[0] === ss[1]) fail('nurbs.err.need', { kind: 'surface', n: 2 });
      const a = geo(doc, ss[0], 'surface'), b = geo(doc, ss[1], 'surface');
      const tol = o.tol > 0 ? o.tol : 0.001;
      const r = X.intersect(a, b);
      if (!r.curves.length) fail('nurbs.err.no_intersection');
      const Wa = X.wrap(a), Wb = X.wrap(b), name = o.name || (env.names && env.names.intersect) || 'Intersection';
      out = doc; ids = [];
      let worst = 0;
      r.curves.forEach((c, i) => {
        const f = X.fit(Wa, Wb, c.pts, { closed: c.closed, tol });
        worst = Math.max(worst, f.dev);
        const x = D.add(out, 'curve', f.curve, { name: name + (r.curves.length > 1 ? ' ' + (i + 1) : '') }); out = x.doc; ids.push(x.id);
      });
      report = { intersect: { n: ids.length, deviation: worst, trimmed: !!(D.item(doc, ss[0]).trim || D.item(doc, ss[1]).trim) } }; break;
    }
    case 'curve.project': case 'curve.pull': {
      const pull = id === 'curve.pull', names = { on: '{curve} on {surface}', ...(env.names || {}) };
      const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], '-x': [-1, 0, 0], '-y': [0, -1, 0], '-z': [0, 0, -1] };
      let dir = null;
      if (!pull) {
        dir = o.along === 'typed' ? o.dir : o.along === 'view' ? env.view : AX[o.along];
        if (!Array.isArray(dir) || dir.length !== 3 || !dir.every(Number.isFinite) || !(V.len(dir) > 0)) fail(o.along === 'view' ? 'nurbs.err.project_view' : 'nurbs.err.project_dir');
      }
      const cs = (o.curves || []).slice(), ss = (o.surfaces || []).slice();
      if (!cs.length) fail('nurbs.err.need', { kind: 'curve', n: 1 });
      if (!ss.length) fail('nurbs.err.need', { kind: 'surface', n: 1 });
      out = doc; ids = [];
      let worst = 0, silhouette = false, missed = 0, off = 0, borders = 0;
      for (const cid of cs) for (const sid of ss) {
        const c = geo(doc, cid, 'curve'), surf = geo(doc, sid, 'surface'), si = D.item(doc, sid), ci = D.item(doc, cid);
        const past = { extent: o.extent, reach: o.reach };   // MW.1731
        const r = pull ? PJ.pullCurve(c, surf, si.trim || null, { tol: o.tol, ...past }) : PJ.projectCurve(c, surf, si.trim || null, { dir, tol: o.tol, both: !!o.both, ...past });
        silhouette = silhouette || r.silhouette;
        if (!r.pieces.length) { missed++; continue; }
        off += r.off || 0; borders += r.borders || 0;
        r.pieces.forEach((pc, i) => {
          const base = names.on.replace('{curve}', ci.name || ci.id).replace('{surface}', si.name || si.id);
          const x = D.add(out, 'curve', pc.curve, { name: base + (r.pieces.length > 1 ? ' ' + (i + 1) : '') }); out = x.doc; ids.push(x.id);
          worst = Math.max(worst, pc.deviation);
        });
      }
      if (!ids.length) fail(silhouette ? 'nurbs.err.project_silhouette' : 'nurbs.err.project_miss');
      report = { project: { pull, pieces: ids.length, deviation: worst, tol: o.tol, silhouette, missed, ...(o.extent === 'edge' ? {} : { extent: o.extent, reach: o.reach, off, noBorder: o.extent === 'beyond' && !borders }) } }; break;
    }
    case 'curve.onSurface': { const r = onSurfaceCurve(doc, o, env.names || {}); out = r.doc; ids = [r.id]; report = { onSurface: r.report }; break; }   // MW.755
    case 'curve.offsetSurface': {
      const cid = (o.curves || [])[0], it = cid ? D.item(doc, cid) : null;
      if (!it || it.kind !== 'curve') fail('nurbs.err.need', { kind: 'curve', n: 1 });
      const sid = (o.surfaces || [])[0] || (it.on && it.on.surface);
      if (!sid) fail('nurbs.err.need', { kind: 'surface', n: 1 });
      const r = OS.offsetOnSurface(geo(doc, sid, 'surface'), it.curve, o.distance, { tol: o.tol });
      const names = { offset: '{curve} offset {mm}', ...(env.names || {}) };
      const x = D.add(doc, 'curve', r.curve, { name: o.name || names.offset.replace('{curve}', it.name || it.id).replace('{mm}', String(round(o.distance))) });
      out = D.setOn(x.doc, x.id, { surface: sid }); ids = [x.id];
      report = { surfaceOffset: { mm: o.distance, deviation: r.deviation, tol: o.tol, closed: r.closed, length: r.length } }; break;
    }
    case 'curve.match': { const r = M.matchCurve(geo(doc, o.curve, 'curve'), o.end, geo(doc, o.target, 'curve'), o.targetEnd, { continuity: o.continuity }); out = replaced(doc, o.curve, r.curve); report = r.report; break; }
    case 'curve.blend': { const r = M.blendCurve(geo(doc, o.a, 'curve'), o.endA, geo(doc, o.b, 'curve'), o.endB, { continuity: o.continuityB && o.continuityB !== 'same' ? [o.continuity, o.continuityB] : o.continuity, bulge: o.bulge }); [out, ids[0]] = addNew(doc, 'curve', r.curve, o.name); report = r.report; break; }
    case 'curve.tween': {   // DC.131: count new curves between the two picked ones (both stay)
      const [a, b] = curves(2); const r = TW.tween(a, b, o.copies, { match: o.match, refit: !!o.refit, tol: o.tol });
      out = doc; ids = [];
      r.curves.forEach((c, i) => { const x = D.add(out, 'curve', c, { name: (o.name || 'Tween') + ' ' + (i + 1) }); out = x.doc; ids.push(x.id); });
      report = { tween: { count: r.curves.length, match: r.match, reversed: r.reversed, deviation: r.deviation } }; break;
    }
    case 'curve.path': { const r = C.path(o.points, o.radius); [out, ids[0]] = addNew(doc, 'curve', r.curve, o.name); report = { path: { lines: r.lines, arcs: r.arcs.length, radius: r.arcs.length ? r.arcs[0] : 0, length: r.length, closed: r.closed } }; break; }
    case 'curve.arc3': {   // MW.1089
      if ((o.points || []).length > 3) fail('nurbs.err.arc3_many', { n: o.points.length });
      const P = o.points || []; if (P.length < 3) fail('nurbs.err.cv_count', { min: 3 });
      const r = C.arc3(P[0], P[1], P[2], !!o.whole); [out, ids[0]] = addNew(doc, 'curve', r.curve, o.name);
      report = { arc3: { radius: r.radius, center: r.center, angle: r.angle, length: r.length, whole: r.whole } }; break;
    }
    case 'curve.line': {   // MW.1089
      const P = o.points || [];
      if (P.length > 2) fail('nurbs.err.line_many', { n: P.length });
      if (P.length < 2 || V.dist(P[0], P[1]) <= 1e-12) fail('nurbs.err.cv_count', { min: 2 });
      const c = C.line(P[0], P[1]); [out, ids[0]] = addNew(doc, 'curve', c, o.name);
      report = { line: { length: C.arcLength(c) } }; break;
    }
    case 'curve.join': {
      const j = joinCurves(doc, o, env.join || null); [out, ids[0]] = addNew(doc, 'curve', j.curve, o.name); report = { join: j.report }; break;
    }
    case 'curve.split': {
      const [c] = curves(1); const [a, b] = C.split(c, at(c, o.at)); out = replaced(doc, o.curves[0], a); [out, ids[0]] = addNew(out, 'curve', b, o.name);
      const look = D.lookOf(D.item(doc, o.curves[0]));   // MW.1742: both halves keep the curve's layer, colour and hidden state
      out = { ...out, items: out.items.map((i) => (i.id === ids[0] ? { ...i, ...look } : i)) };
      break;
    }
    case 'surface.loft': {
      // MW.408: start / end = { kind, dir, surface (item id), edge, strength }; the panel's flat options (startKind …) mean the same
      const cond = (side) => {
        const x = o[side] || (o[side + 'Kind'] ? { kind: o[side + 'Kind'], dir: o[side + 'Dir'], strength: o[side + 'Strength'] } : null);
        if (!x || !x.kind || x.kind === 'free') return null;
        return { ...x, surface: x.surface ? geo(doc, x.surface, 'surface') : null };
      };
      const sa = cond('start'), sb = cond('end');
      // MW.1633: any number of curve sections, and a point before the first or after the last
      const ids2 = (o.curves || []).slice(), secs = ids2.map((c) => geo(doc, c, 'curve'));
      if (Array.isArray(o.point)) {
        if (!secs.length) fail('nurbs.err.loft_point_alone');
        const tip = { point: o.point, tip: o.tip, fullness: o.fullness };
        if (o.pointAt === 'start') secs.unshift(tip); else secs.push(tip);
      } else if (secs.length < 2) fail('nurbs.err.need', { kind: 'curve', n: 2 });
      if (o.centerline && ids2.includes(o.centerline)) fail('nurbs.err.center_is_section');
      const r = o.centerline ? LC.loftCenter(secs, geo(doc, o.centerline, 'curve'), { degree: o.degree, start: sa, end: sb }) : LE.loftEnds(secs, { degree: o.degree, start: sa, end: sb });
      [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name); report = r.report;
      for (const [side, name] of [['start', 'v0'], ['end', 'v1']]) {
        const x = cond(side), id = (o[side] || {}).surface;
        if (x && (x.kind === 'tangent' || x.kind === 'curvature' || x.kind === 'G3') && id && r.report[side].kind !== 'free') out = D.link(out, ids[0], name, id, x.edge, x.kind === 'G3' ? 'G3' : x.kind === 'curvature' ? 'G2' : 'G1');
      }
      break;
    }
    case 'surface.ruled': { const [a, b] = curves(2); const r = K.ruled(a, b); [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name); report = r.report; break; }
    case 'surface.extrude': { const [c] = curves(1); const r = K.extrude(c, o.dir); [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name); report = r.report; break; }
    case 'surface.revolve': { const [c] = curves(1); const r = K.revolve(c, o.origin, o.axis, o.angle * Math.PI / 180); [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name); report = r.report; break; }
    case 'surface.sweep1': case 'surface.sweep2': {
      const two = id === 'surface.sweep2', list = curves(two ? 3 : 2), [p, r1, r2] = list;
      const r = two ? K.sweep2(p, r1, r2, { tol: o.tol, keepHeight: o.keepHeight, toPoint: !!o.toPoint }) : K.sweep1(p, r1, { tol: o.tol, frame: o.frame, toPoint: !!o.toPoint });
      [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name); report = r.report;
      const m = sweepMatch(doc, out, ids[0], two ? [r1, r2] : [r1], two ? [o.continuity1, o.continuity2] : [o.continuity1], o.neighbours, o.tol);   // MW.1379
      if (m) { out = m.doc; report = { ...report, rails: m.rails, moved: m.moved }; }
      break;
    }
    case 'surface.network': {
      const P = (o.profiles || []).map((c) => geo(doc, c, 'curve')), G = (o.guides || []).map((c) => geo(doc, c, 'curve'));
      const r = K.network(P, G, { tol: o.tol }); [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name); report = r.report; break;
    }
    case 'surface.coons': {
      const r = patchBuild(doc, o, (ids2) => { const list = ids2.map((c) => geo(doc, c, 'curve')); if (list.length < 3) fail('nurbs.err.need', { kind: 'curve', n: 3 }); return list; });
      out = r.doc; ids[0] = r.id; report = r.report; break;
    }
    case 'surface.fill_hole': {   // MW.1538
      const r = fillBuild(doc, o, env.names || {});
      out = r.doc; ids = r.ids; report = { fill: r.report }; break;
    }
    case 'surface.points': {   // MW.1390
      const r = fitSurfaceScattered(o.points, { tol: o.tol, smooth: o.smoothness });
      [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name);
      const d = r.deviation;
      report = { scatter: { points: o.points.length, max: d.max, mean: d.mean, at: d.at, furthest: o.points[d.at].slice(), tol: o.tol, nu: r.surface.cvs.length, nv: r.surface.cvs[0].length } };
      break;
    }
    case 'surface.fromNet': {   // MW.1367
      const n = netInput(doc, o), through = o.through === true || o.pointsAre === 'surface';
      const r = K.fromNet(n.grid, { degU: o.degU, degV: o.degV, weights: n.weights, through });
      const match = n.source === 'table' && !through ? netMatch(doc, n.grid, n.weights, r.surface) : null;
      [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name);
      report = { fromNet: { source: n.source, nu: r.surface.cvs.length, nv: r.surface.cvs[0].length, du: r.surface.degU, dv: r.surface.degV, through, deviation: r.report.deviation ?? null,
        area: S.area(r.surface), turned: n.turned, weightsUnused: through && !!n.weights, match } };
      break;
    }
    case 'surface.match': {
      const r = M.matchSurface(geo(doc, o.surface, 'surface'), o.edge, geo(doc, o.target, 'surface'), o.targetEdge, { continuity: o.continuity });
      out = D.link(replaced(doc, o.surface, r.surface), o.surface, o.edge, o.target, o.targetEdge, o.continuity); report = r.report; break;
    }
    case 'surface.blend': {
      const r = M.blendSurface(geo(doc, o.a, 'surface'), o.edgeA, geo(doc, o.b, 'surface'), o.edgeB, { continuity: o.continuity, bulge: o.bulge });
      [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name);
      out = D.link(D.link(out, ids[0], 'u0', o.a, o.edgeA, o.continuity), ids[0], 'u1', o.b, o.edgeB, o.continuity); report = r.report; break;
    }
    case 'surface.offset': { const r = K.offset(geo(doc, o.surface, 'surface'), o.distance, { tol: o.tol }); [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name); report = r.report; break; }
    case 'surface.extend': {
      const g = geo(doc, o.surface, 'surface');
      if (!['length', 'target'].includes(o.to)) fail('nurbs.err.extend_opt');
      const target = o.to === 'target' ? extendTarget(doc, o) : null;
      const back = !target && Number(o.length) < 0;
      if (o.kind === 'straight') {   // MW.1368: the new strip is added beside the first surface, which stays as it was
        const it = D.item(doc, o.surface);
        if (it.trim) {
          const e = S.edgeParams(g, o.edge), du = S.domainU(g), dv = S.domainV(g), d = e.dir === 'u' ? du : dv;
          const fixed = e.fixed + e.inward * (d[1] - d[0]) * 1e-7;   // just inside: a point on the loop itself is neither in nor out
          for (let i = 0; i <= 64; i++) {
            const t = e.a + (e.b - e.a) * Math.min(1 - 1e-7, Math.max(1e-7, i / 64));
            if (!TR.contains(g, it.trim, ...(e.dir === 'u' ? [fixed, t] : [t, fixed]))) fail('nurbs.err.extend_trim');
          }
        }
        if (back) fail('nurbs.err.extend_strip_back');
        const r = target ? XT.stripUpTo(g, o.edge, target, { angle: Number(o.angle), tol: o.tol }) : K.extendStraight(g, o.edge, o);
        const names = { extend: '{surface} extension', ...(env.names || {}) };
        [out, ids[0]] = addNew(doc, 'surface', r.surface, o.name || names.extend.replace('{surface}', it.name || it.id));
        if (r.trim) out = D.setTrim(out, ids[0], r.trim);
        report = r.report; break;
      }
      if (o.kind !== 'natural') fail('nurbs.err.extend_opt');
      if ((o.lengthEnd !== '' && o.lengthEnd != null) || Number(o.angle) !== 0) fail('nurbs.err.extend_natural');
      const trim = D.item(doc, o.surface).trim || null;
      const r = target ? XT.upTo(g, trim, o.edge, target, { tol: o.tol }) : back ? XT.shorten(g, trim, o.edge, -Number(o.length)) : XT.lengthen(g, trim, o.edge, Number(o.length));
      out = D.setTrim(replaced(doc, o.surface, r.surface), o.surface, r.trim); report = r.report; break;
    }
    case 'surface.rebuild': {   // MW.1035: only the four old options given → today's fit; otherwise by points or spans, a tolerance, the fewest within it
      const g = geo(doc, o.surface, 'surface'), it0 = D.item(doc, o.surface);
      const legacy = args.method === undefined && args.by === undefined && !(Number(args.tol) > 0);
      // the trim loops live in the surface's own parameters: a rebuilt surface is 0..1, so a trim is only kept when the surface already was
      if (it0 && it0.trim && !(g.knotsU[0] === 0 && g.knotsU[g.knotsU.length - 1] === 1 && g.knotsV[0] === 0 && g.knotsV[g.knotsV.length - 1] === 1)) fail('nurbs.err.rebuild_surface_trim');
      const r = legacy ? K.rebuild(g, o.nu, o.nv, o.du, o.dv) : K.rebuildSurface(g, o);
      out = replaced(doc, o.surface, r.surface); report = r.report; break;
    }
    case 'surface.insertKnot': { const s = geo(doc, o.surface, 'surface'); const [a, b] = o.dir === 'u' ? S.domainU(s) : S.domainV(s); out = replaced(doc, o.surface, S.insertKnot(s, o.dir, a + (b - a) * o.at, o.times)); break; }
    case 'surface.elevate': { out = replaced(doc, o.surface, S.elevate(geo(doc, o.surface, 'surface'), o.dir, o.by)); break; }
    case 'surface.trimCurve': case 'surface.trimRect': case 'surface.trimCircle': {
      const s = geo(doc, o.surface, 'surface'), it = D.item(doc, o.surface);
      const loop = id === 'surface.trimCurve' ? TR.curveLoop(s, geo(doc, o.curve, 'curve'), { tol: o.tol })
        : id === 'surface.trimRect' ? TR.rectLoop(s, o.u0, o.u1, o.v0, o.v1)
          : TR.circleLoop(s, o.u, o.v, o.r, 96);
      out = D.setTrim(doc, o.surface, TR.addLoop(s, it.trim || null, loop, { hole: !!o.hole }));
      report = { area: TR.area(s, D.item(out, o.surface).trim, { tol: 0.05 }) }; break;
    }
    case 'surface.trimSurface': {
      if (!o.a || !o.b || o.a === o.b) fail('nurbs.err.need', { kind: 'surface', n: 2 });
      const sa = geo(doc, o.a, 'surface'), sb = geo(doc, o.b, 'surface');
      // MW.1646: a click takes the whole sheet, the shown loose surfaces joined to the clicked one along edges
      const loose = markOpen(D.surfaces(doc).filter((i) => i.id === o.a || i.id === o.b || (!i.hidden && !B.solidOf(doc, i.id))), B.shells(doc), { all: doc.items });
      const at = (id) => loose.findIndex((i) => i.id === id);
      const groups = sheetGroups(doc, loose);
      const sheetA = joinedTo(loose, at(o.a), { groups });
      if (sheetA.includes(at(o.b))) fail('nurbs.err.trim_same_sheet');
      const sheetB = joinedTo(loose, at(o.b), { skip: new Set(sheetA), groups });
      if (o.both && !o.pickB) fail('nurbs.err.trim_pick_off', { n: 2 });
      let r;
      if (sheetA.length === 1 && sheetB.length === 1) {
        r = trimBySurface(sa, D.item(doc, o.a).trim || null, sb, D.item(doc, o.b).trim || null, { keepA: o.pickA, keepB: o.both ? o.pickB : null, tol: o.tol });
        out = D.setTrim(doc, o.a, r.trimA); ids = [o.a];
        if (o.both) { out = D.setTrim(out, o.b, r.trimB); ids.push(o.b); }
      } else {
        const fa = sheetA.map((k) => loose[k]), fb = sheetB.map((k) => loose[k]);
        const loosest = (faces) => Math.max(0, ...B.shells(doc).filter((h) => h.tol && faces.some((f) => h.faces.includes(f.id))).map((h) => h.tol));   // MW.1723
        r = trimSheets(fa, fb, { pickA: { face: 0, uv: o.pickA }, pickB: o.both ? { face: 0, uv: o.pickB } : null, tol: o.tol, joinA: loosest(fa), joinB: loosest(fb) });
        out = doc; ids = [];
        const gone = [], sizes = { a: fa.length, b: fb.length, cut: 0, removed: 0 };
        for (const [items, faces] of [[fa, r.a], [fb, r.b]]) if (faces) for (const f of faces) {
          const it = items[f.face];
          if (f.same) { ids.push(it.id); continue; }
          if (!f.trims.length) { gone.push(it.id); continue; }
          sizes.cut++;
          out = D.setTrim(out, it.id, f.trims[0]); ids.push(it.id);
          f.trims.slice(1).forEach((tr, k) => {   // the kept part of one face is in two places: a surface for each
            const x = D.add(out, 'surface', it.surface, { name: it.name + ' ' + (k + 2) });
            out = D.setTrim(x.doc, x.id, tr); ids.push(x.id); (grew[it.id] ||= []).push(x.id);
          });
        }
        for (const id of gone) out = D.remove(out, id);
        sizes.removed = gone.length;
        r.report.sheets = sizes;
      }
      if (o.keepCurve) { const x = D.add(out, 'curve', r.curve, { name: o.name || (env.names && env.names.crossing) || 'Crossing line' }); out = x.doc; ids.push(x.id); }
      report = { trimSurface: { ...r.report, both: !!o.both, kept: !!o.keepCurve } }; break;
    }
    case 'surface.trimSolid': {   // MW.1736: a surface or joined sheet cut along every line where it passes through a solid, which is only read
      if (!o.surface || !o.solid) fail('nurbs.err.need', { kind: !o.surface ? 'surface' : 'solid', n: 1 });
      if (o.keep !== 'inside' && o.keep !== 'outside') fail('nurbs.err.trim_solid_keep');
      geo(doc, o.surface, 'surface');
      if (B.solidOf(doc, o.surface)) fail('nurbs.err.trim_solid_face', { name: D.item(doc, o.surface).name || o.surface });
      const cutter = B.facesOf(doc, o.solid);
      // as Trim by a surface does: a pick takes the whole sheet, the shown loose surfaces joined to the picked one along edges
      const loose = markOpen(D.surfaces(doc).filter((i) => i.id === o.surface || (!i.hidden && !B.solidOf(doc, i.id))), B.shells(doc), { all: doc.items });
      const sheet = joinedTo(loose, loose.findIndex((i) => i.id === o.surface), { groups: sheetGroups(doc, loose) }).map((k) => loose[k]);
      const r = trimBySolid(sheet, cutter, B.mesh(doc, o.solid, { tol: B.TOL }), { keep: o.keep, tol: o.tol, join: B.topologyOf(doc, o.solid)?.tol || 0, meshTol: B.TOL });
      out = doc; ids = [];
      const done = { keep: o.keep, length: r.report.length, area: r.report.area, cut: 0, removed: 0, left: 0 };
      for (const f of r.faces) {
        const it = sheet[f.face];
        if (f.same) { ids.push(it.id); continue; }
        if (!f.trims.length) { out = D.remove(out, it.id); done.removed++; continue; }
        done.cut++;
        out = D.setTrim(out, it.id, f.trims[0]); ids.push(it.id);
        f.trims.slice(1).forEach((tr, k) => {   // the kept part of one face is in several places: a surface for each, looking as it did
          const x = D.add(out, 'surface', it.surface, { name: it.name + ' ' + (k + 2) }), look = B.lookFrom(doc, it);
          out = D.setTrim({ ...x.doc, items: x.doc.items.map((i) => (i.id === x.id ? { ...i, ...look } : i)) }, x.id, tr);
          ids.push(x.id); (grew[it.id] ||= []).push(x.id);
        });
      }
      done.left = ids.length;
      report = { trimSolid: done }; break;
    }
    case 'surface.fillet_between': {   // MW.1671: a ball fillet between two loose surfaces, no Boolean
      if (!o.a || !o.b || o.a === o.b) fail('nurbs.err.need', { kind: 'surface', n: 2 });
      geo(doc, o.a, 'surface'); geo(doc, o.b, 'surface');
      for (const x of [o.a, o.b]) if (B.solidOf(doc, x)) fail('nurbs.err.fb_solid', { name: D.item(doc, x).name || x });
      const loose = markOpen(D.surfaces(doc).filter((i) => i.id === o.a || i.id === o.b || (!i.hidden && !B.solidOf(doc, i.id))), B.shells(doc), { all: doc.items });   // MW.1724
      const at = (x) => loose.findIndex((i) => i.id === x);
      if (!['both', 'a', 'b', 'none'].includes(o.trim)) fail('nurbs.err.fb_radius');
      const joinTol = (i, k) => B.shells(doc).find((h) => h.faces.includes(loose[i].id) && h.faces.includes(loose[k].id))?.tol;
      const r = filletBetween(loose, at(o.a), at(o.b), { joinTol, radius: o.radius, pickA: o.pickA, pickB: o.pickB, flipA: !!o.flipA, flipB: !!o.flipB, carry: o.carry !== false, trim: o.trim, one: !!o.one, tol: o.tol });
      out = doc; ids = [];
      for (const c of r.cuts) if (!r.drop.includes(c.index)) out = D.setTrim(out, loose[c.index].id, c.trim);
      for (const k of r.drop) out = D.remove(out, loose[k].id);
      r.strips.forEach((sf, i) => { const x = D.add(out, 'surface', sf, { name: (o.name || (env.names && env.names.fillet) || 'Fillet') + (r.strips.length > 1 ? ' ' + (i + 1) : '') }); out = x.doc; ids.push(x.id); });
      report = { filletBetween: { ...r.report, trim: o.trim, strips: ids.slice(), dropped: r.drop.length, cut: r.cuts.length } };
      for (const c of r.cuts) if (!r.drop.includes(c.index)) ids.push(loose[c.index].id);
      break;
    }
    case 'surface.planar': {
      const names = (o.curves || []).map((c) => c);
      const r = TR.planarFill(curves(1), { tol: o.tol, names });
      out = doc; ids = [];
      r.surfaces.forEach((f, i) => { const x = D.add(out, 'surface', f.surface, { name: (o.name || 'Flat surface') + (r.surfaces.length > 1 ? ' ' + (i + 1) : '') }); out = D.setTrim(x.doc, x.id, f.trim); ids.push(x.id); });
      report = { planar: { faces: r.surfaces.length, flatness: r.report.flatness, normal: r.report.plane.normal, areas: ids.map((id) => TR.area(D.item(out, id).surface, D.item(out, id).trim, { tol: 0.05 })) } }; break;
    }
    case 'surface.reverseNormal': {
      const s = geo(doc, o.surface, 'surface'), it = D.item(doc, o.surface), hit = B.solidOf(doc, o.surface);
      if (hit) fail('nurbs.err.reverse_solid', { id: o.surface, solid: hit.id });   // a face of a solid keeps pointing out of it
      const [ua, ub] = S.domainU(s), flip = ([u, v]) => [ua + ub - u, v];
      out = replaced(doc, o.surface, S.reverse(s, 'u'));
      if (it.trim) out = D.setTrim(out, o.surface, { outer: it.trim.outer ? it.trim.outer.map(flip) : null, holes: (it.trim.holes || []).map((h) => h.map(flip)) });
      report = { flipped: true };
      break;
    }
    case 'surface.fair': {
      const hit = B.solidOf(doc, o.surface);
      if (hit) fail('nurbs.err.fair_solid', { id: o.surface, solid: hit.id });   // the faces of a solid must keep meeting
      const r = AN.fairSurface(geo(doc, o.surface, 'surface'), { tol: o.tol, passes: o.passes });
      out = replaced(doc, o.surface, r.surface); report = { fair: r.report }; break;
    }
    case 'surface.isocurve': {
      const s = geo(doc, o.surface, 'surface'), it = D.item(doc, o.surface);
      if (!['u', 'v', 'both'].includes(o.dir)) fail('nurbs.err.iso_dir');
      if (!Number.isInteger(o.count) || o.count < 1 || o.count > 64) fail('nurbs.err.iso_count');
      if (o.count === 1 && !(typeof o.at === 'number' && o.at >= 0 && o.at <= 1)) fail('nurbs.err.iso_at');
      const shares = o.count === 1 ? [o.at]
        : Array.from({ length: o.count }, (_, i) => (o.ends ? i / (o.count - 1) : (i + 1) / (o.count + 1)));
      const along = o.dir === 'both' ? ['u', 'v'] : [o.dir];
      out = doc; ids = [];
      for (const d of along) {
        // a curve that runs along u has v fixed: isoCurve(s, 'v', t) (surface.js: isoCurve(s, 'u', t) is the curve at u = t, running in v)
        const [a, b] = d === 'u' ? S.domainV(s) : S.domainU(s);
        shares.forEach((sh, i) => {
          const t = sh >= 1 ? b : a + (b - a) * sh;
          const nm = (o.name || 'Isocurve ' + d) + (shares.length > 1 ? ' ' + (i + 1) : '');
          const x = D.add(out, 'curve', S.isoCurve(s, d === 'u' ? 'v' : 'u', t), { name: nm }); out = x.doc; ids.push(x.id);
        });
      }
      report = { isocurve: { count: ids.length, trimmed: !!it.trim } }; break;
    }
    case 'surface.unroll': case 'surface.wrapBack': {
      const s = geo(doc, o.surface, 'surface'), it = D.item(doc, o.surface);
      for (const k of ['spacing', 'maxStretch', 'tol']) if (k in o && !(typeof o[k] === 'number' && o[k] >= 0 && o[k] < 1e6)) fail('nurbs.err.unroll_option', { name: k });
      const bb = S.bbox(s), off = [bb.max[0] + 20 - 0, bb.min[1]];   // the flat piece lies beside the surface, on the z = 0 plane
      const opts = { tol: o.tol || 0.01, maxStretch: o.maxStretch, approx: !!o.approx };
      if (id === 'surface.wrapBack') {
        const flat = (o.curves || []).map((c) => C.transform(geo(doc, c, 'curve'), [1, 0, 0, -off[0], 0, 1, 0, -off[1], 0, 0, 1, 0, 0, 0, 0, 1]));
        if (!flat.length) fail('nurbs.err.need', { kind: 'curve', n: 1 });
        const r = UN.wrapBack(s, flat, opts);
        out = doc; ids = [];
        r.curves.forEach((w, i) => { const x = D.add(out, 'curve', w.curve, { name: (o.name || 'Wrapped curve') + (r.curves.length > 1 ? ' ' + (i + 1) : '') }); out = x.doc; ids.push(x.id); });
        report = { wrapBack: { count: ids.length, deviation: r.deviation, arcs: r.curves.map((w) => w.arc) } }; break;
      }
      const carried = (o.curves || []).map((c) => geo(doc, c, 'curve'));
      const r = UN.unroll(s, { ...opts, spacing: o.spacing, trim: it.trim || null, curves: carried });
      const at = (p) => [p[0] + off[0], p[1] + off[1], 0];
      out = doc; ids = [];
      const add = (curve, name) => { const x = D.add(out, 'curve', curve, { name }); out = x.doc; ids.push(x.id); };
      add(r.fit(r.edge.map(at), true), 'Unrolled outline');
      if (r.outline !== r.edge) add(r.fit(r.outline.map(at), true), 'Unrolled trimmed outline');
      r.holes.forEach((h, i) => add(r.fit(h.map(at), true), 'Unrolled hole ' + (i + 1)));
      r.rulings.forEach((l, i) => add(C.line(at(l[0]), at(l[1])), 'Fold line ' + (i + 1)));
      r.curves.forEach((c, i) => add(r.fit(c.points.map(at), false), 'Carried curve ' + (i + 1)));
      const geom = { outline: r.outline, edge: r.edge, holes: r.holes, rulings: r.rulings, curves: r.curves.map((c) => c.points) };
      report = { unroll: { areaSurface: r.areaSurface, areaFlat: r.areaFlat, stretch: r.stretch, width: r.width, height: r.height, seam: r.seam, approx: r.approx, dir: r.dir,
        folds: r.rulings.length, carried: r.curves.length, offSurface: Math.max(0, ...r.curves.map((c) => c.offSurface)), holes: r.holes.length, trimmed: !!it.trim, origin: off, unit: doc.unit || 'mm', geometry: geom } };
      break;
    }
    case 'surface.net': { const it = D.item(doc, o.surface); report = { net: { ...AN.controlNet(geo(doc, o.surface, 'surface')), trimmed: !!(it && it.trim) } }; break; }
    case 'surface.net_check': {
      if (!(o.tol > 0 && o.factor > 1 && o.minAngle >= 0)) fail('nurbs.err.net_option');
      report = { netCheck: AN.checkNet(geo(doc, o.surface, 'surface'), { tol: o.tol, factor: o.factor, minAngle: o.minAngle }) }; break;
    }
    case 'surface.remove_spare_knots': {
      if (!(o.tol > 0)) fail('nurbs.err.net_option');
      const r = AN.removeSpareKnots(geo(doc, o.surface, 'surface'), { tol: o.tol });
      if (r.removed.length) out = replaced(doc, o.surface, r.surface);
      report = { spareKnots: { removed: r.removed.length, list: r.removed, maxMovement: r.maxMovement, tol: o.tol } }; break;
    }
    case 'surface.untrim': { geo(doc, o.surface, 'surface'); out = D.setTrim(doc, o.surface, null); break; }
    case 'solid.box': { const r = B.box(doc, { corner: o.corner, size: o.size, name: o.name }); out = r.doc; report = r.report; ids = B.solid(out, r.id).faces; break; }
    case 'solid.cylinder': { const r = B.cylinder(doc, { base: o.base, axis: o.axis, radius: o.radius, height: o.height, name: o.name }); out = r.doc; report = r.report; ids = B.solid(out, r.id).faces; break; }
    case 'solid.sphere': { const r = B.sphere(doc, { center: o.center, radius: o.radius, name: o.name }); out = r.doc; report = r.report; ids = B.solid(out, r.id).faces; break; }
    case 'solid.make': {
      // none picked: every shown surface that is not in a solid yet
      const list = Array.isArray(o.surfaces) && o.surfaces.length ? o.surfaces : D.surfaces(doc).filter((i) => !D.itemHidden(doc, i) && !B.solidOf(doc, i.id) && !B.shellWith(doc, i.id)).map((i) => i.id);   // MW.1723: a sheet's face is not loose
      const r = B.addSolid(doc, list, { name: o.name, tol: o.tol }); out = r.doc; report = r.report; break;
    }
    case 'solid.union': case 'solid.subtract': case 'solid.intersect': {
      const r = B.boolean(env.manifold, doc, o.a, o.b, id.slice(6), { tol: o.tol, keep: !!o.keep, name: o.name });
      out = r.doc; report = r.report; ids = B.solid(out, r.id).faces; break;
    }
    case 'solid.fillet': {
      const sa = B.solidOf(doc, o.a), sb = B.solidOf(doc, o.b);
      if (!sa) fail('nurbs.err.fillet_face', { id: o.a, solid: '' });
      if (!sb || sb.id !== sa.id) fail('nurbs.err.fillet_face', { id: o.b, solid: sa.name || sa.id });
      const r = BL.fillet(env.manifold, doc, sa.id, o.a, o.b, { radius: o.radius, radius2: o.radius2 > 0 ? o.radius2 : null, section: o.section, rho: o.rho, weight: o.weight, distance2: o.distance2 > 0 ? o.distance2 : null, points: usePts(o) ? o.points : null, law: o.law, width: useWidth(o) ? o.width : null, tol: o.tol, name: o.name });
      out = r.doc; report = r.report; ids = B.solid(out, r.id).faces; break;
    }
    case 'solid.chamfer_edges':
    case 'solid.fillet_edges': {
      const chamfer = id === 'solid.chamfer_edges';
      const f = Array.isArray(o.faces) ? o.faces : [];
      if (!f.length || f.length % 2) fail('nurbs.err.fillet_none');
      const sa = B.solidOf(doc, f[0]);
      if (!sa) fail('nurbs.err.fillet_face', { id: f[0], solid: '' });
      const edges = [];
      for (let i = 0; i < f.length; i += 2) {
        for (const x of [f[i], f[i + 1]]) { const sx = B.solidOf(doc, x); if (!sx || sx.id !== sa.id) fail('nurbs.err.fillet_face', { id: x, solid: sa.name || sa.id }); }
        const pe = Array.isArray(o.perEdge) && o.perEdge[i / 2] ? o.perEdge[i / 2] : null;   // MW.413: radius points / width for this edge only
        const own = pe && pe.radius > 0 ? { radius: pe.radius } : {};   // MW.1330: a radius of its own for this edge
        edges.push(pe ? { a: f[i], b: f[i + 1], ...own, points: pe.points || null, law: pe.law, width: pe.width > 0 ? pe.width : null } : { a: f[i], b: f[i + 1] });
      }
      const r = chamfer ? BL.filletEdges(env.manifold, doc, sa.id, edges, { radius: o.distance, chamfer: true, tol: o.tol, name: o.name, setbacks: o.setbacks })
        : BL.filletEdges(env.manifold, doc, sa.id, edges, { setbacks: o.setbacks, radius: o.radius, radius2: o.radius2 > 0 ? o.radius2 : null, section: o.section, rho: o.rho, weight: o.weight, distance2: o.distance2 > 0 ? o.distance2 : null, points: usePts(o) ? o.points : null, law: o.law, width: useWidth(o) ? o.width : null, tol: o.tol, name: o.name, corners: o.corners !== false, chain: o.chain === true, joints: Array.isArray(o.joints) ? o.joints : null });
      out = r.doc; report = r.report; ids = B.solid(out, r.id).faces; break;
    }
    case 'solid.thicken': {
      const many = Array.isArray(o.surfaces) && new Set(o.surfaces).size > 1;   // MW.1643: a sheet of several joined surfaces
      const th = { thickness: o.thickness, side: o.flip ? -1 : 1, second: o.second, symmetric: !!o.symmetric, tol: o.tol, name: o.name };
      const r = many ? BL.thickenSheet(doc, o.surfaces, th) : BL.thicken(doc, o.surface ?? o.surfaces?.[0], th);
      out = r.doc; report = r.report; ids = B.solid(out, r.id).faces; break;
    }
    case 'scan.fit': {
      if (!env.scan) fail('nurbs.err.scan_none');
      const res = RV.fit(env.scan, { tol: o.tol, minShare: o.minShare, maxPatches: o.maxPatches });
      const r = RV.intoDoc(D, doc, res); out = r.doc; ids = r.ids;
      report = { scan: { ...res.report, list: res.patches.map((p, i) => ({ id: r.ids[i], name: p.name, kind: p.kind, tris: p.tris, trimmed: !!p.trim, note: p.note || null, radius: p.model && p.model.r !== undefined ? p.model.r : null, ring: p.kind === 'torus' ? p.model.R : null, halfAngle: p.model && p.model.halfAngle !== undefined ? p.model.halfAngle : null, blend: p.blend || null, ...p.stats })), pieces: res.unfitted } };
      break;
    }
    case 'sheet.unstitch': {
      const r = unstitch(doc, o); out = r.doc; ids = r.report.faceIds;
      report = { unstitch: r.report }; break;
    }
    case 'sheet.stitch': {
      const r = stitch(doc, o, env.names); out = r.doc; ids = r.report.faceIds;
      report = { stitch: r.report }; break;
    }
    case 'scan.solid': {
      const list = D.surfaces(doc).filter((i) => !D.itemHidden(doc, i) && !B.solidOf(doc, i.id) && !B.shellWith(doc, i.id)).map((i) => i.id);
      // scan faces meet only to within the scan's own error: try the smallest weld distance that closes (a larger one can fold a small
      // part flat), never more than the stitch distance asked for; the one used is in the report
      let r = null, err = null;
      for (const weld of [null, ...Array.from({ length: 20 }, (_, i) => Math.round((i + 1) * 2) / 100)])  {   // 0.02 mm steps up to 0.4: whether a join closes is not monotone in the distance
        if (weld !== null && weld > o.gap) break;
        try { const x = B.addSolid(doc, list, { name: o.name || 'Scan solid', tol: B.TOL, weld, gap: o.gap }); if (x.report.volume > 0) { r = x; r.report = { ...x.report, weld: weld ?? B.TOL * 0.25 }; break; } } catch (e) { err = e; if (!e || e.code !== 'nurbs.err.solid_open') throw e; }
      }
      if (!r) throw err || C.fail('nurbs.err.solid_open', { name: '', edges: 0, gap: o.gap, tol: B.TOL });
      out = r.doc; report = r.report; break;
    }
    case 'cage.surfaces': {
      if (!env.cage) fail('nurbs.err.cage_none');
      const res = CG.quadMeshToSurfaces(env.cage);
      if (!res.patches.length) fail('nurbs.err.cage_nopatch', { n: res.pending.length });
      out = doc; ids = [];
      for (const p of res.patches) { const r = D.add(out, 'surface', p.surface, { name: 'SubD ' + (p.quad + 1) }); out = r.doc; ids.push(r.id); }
      const why = (k) => res.pending.filter((x) => x.why === k).length;
      report = { cage: { patches: res.patches.length, quads: env.cage.quads.length, boundary: why('boundary'), valence: why('valence'), open: why('open') } };
      break;
    }
    case 'solid.ungroup': { out = B.removeSolid(doc, o.solid); break; }
    case 'surface.movePoles': {   // MW.772: weights unchanged; a trim lives in (u, v), so it follows
      const s = geo(doc, o.surface, 'surface'), it = D.item(doc, o.surface), hit = B.solidOf(doc, o.surface);
      if (hit) fail('nurbs.err.pole_solid', { id: it.name || it.id, solid: hit.name || hit.id });
      const r = movePoles(s, o.poles, o.dir, o.distance);
      out = replaced(doc, o.surface, r.surface); report = { poles: r.report };
      if (r.report.distance) out = MV.record(out, o.surface, it, { poles: o.poles, dir: o.dir, distance: r.report.distance }, movedNet);   // MW.1749: kept
      break;
    }
    default: fail('nurbs.err.no_command', { id });
  }
  if (id !== 'sheet.stitch' && id !== 'sheet.unstitch') out = keepSheets(doc, out, grew);   // MW.1723, MW.1724
  out = MV.tidy(out, movedNet).doc;   // MW.1749: a kept list that is no longer true of its surface is baked in
  const cont = D.continuity(out);
  return { doc: out, ids, report, problems: cont.problems };
}

// ------------------------------------------------------------------------------------------------ MW.772: moving control points

export const POLE_DIRS = Object.freeze(['u', 'v', 'n', 'x', 'y', 'z']);
const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** The picked poles, and with each the poles that lie on it (a cone's tip): they move together. → [{ picked: [[i, j]], members: [[i, j]] }] */
function poleGroups(s, poles) {
  const nu = s.cvs.length, nv = s.cvs[0].length;
  if (!Array.isArray(poles) || !poles.length) fail('nurbs.err.pole_none');
  const tol = 1e-9 * S.size(s), taken = new Map(), groups = [];
  for (const p of poles) {
    const i = p && p[0], j = p && p[1];
    if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= nu || j >= nv) fail('nurbs.err.pole_bad');
    const had = taken.get(i + ',' + j);
    if (had) { if (!had.picked.some((q) => q[0] === i && q[1] === j)) had.picked.push([i, j]); continue; }
    const g = { picked: [[i, j]], members: [] };
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) if (V.dist(s.cvs[a][b], s.cvs[i][j]) <= tol && !taken.has(a + ',' + b)) { g.members.push([a, b]); taken.set(a + ',' + b, g); }
    groups.push(g);
  }
  return groups;
}

/** The unit direction of one pole, read off the surface as it is; null when the net has none there. u, v = along the net to the neighbours; n = the normal at the pole's Greville parameter. */
function poleDir(s, i, j, dir) {
  if (AXIS[dir]) return AXIS[dir].slice();
  if (dir === 'n') return S.normal(s, greville(s.knotsU, s.degU, s.cvs.length)[i], greville(s.knotsV, s.degV, s.cvs[0].length)[j]);
  const a = dir === 'u' ? s.cvs[Math.min(i + 1, s.cvs.length - 1)][j] : s.cvs[i][Math.min(j + 1, s.cvs[0].length - 1)];
  const b = dir === 'u' ? s.cvs[Math.max(i - 1, 0)][j] : s.cvs[i][Math.max(j - 1, 0)];
  const d = V.sub(a, b);
  return V.len(d) > 1e-9 * S.size(s) ? V.norm(d) : null;
}

/** One direction for a group: the mean of its poles' directions (they stay together). */
function groupDir(s, g, dir) {
  let sum = [0, 0, 0];
  for (const [i, j] of g.members) { const d = poleDir(s, i, j, dir); if (d) sum = V.add(sum, d); }
  return V.len(sum) > 1e-9 ? V.norm(sum) : null;
}

/** Where a handle for these poles sits and which way its arrows point: { origin, u, v, n } (a direction is null where there is none). */
export function poleFrame(s, poles) {
  const groups = poleGroups(s, poles);
  let origin = [0, 0, 0];
  for (const g of groups) origin = V.add(origin, s.cvs[g.picked[0][0]][g.picked[0][1]]);
  const out = { origin: V.mul(origin, 1 / groups.length) };
  for (const dir of ['u', 'v', 'n']) {
    let sum = [0, 0, 0];
    for (const g of groups) { const d = groupDir(s, g, dir); if (d) sum = V.add(sum, d); }
    out[dir] = V.len(sum) > 1e-9 ? V.norm(sum) : null;
  }
  return out;
}

/**
 * Move the picked control points by `distance` mm along dir = u | v | n | x | y | z; every direction is taken before anything moves.
 * → { surface, report: { picked, moved, dir, distance, max (mm, the furthest the surface itself moved, at the same u, v) } }
 */
export function movePoles(s, poles, dir, distance) {
  const { surface, groups, moved, distance: d } = movedNet(s, poles, dir, distance);
  return { surface, report: { picked: groups.reduce((n, g) => n + g.picked.length, 0), moved: moved.length, dir, distance: d, max: maxMove(s, surface, moved) } };
}

/** The move itself, not measured (MW.1749: a kept move is made again with it, moves.js). → { surface, groups, moved, distance } */
export function movedNet(s, poles, dir, distance) {
  if (!POLE_DIRS.includes(dir)) fail('nurbs.err.pole_bad');
  const d = Number(distance);
  if (!Number.isFinite(d) || Math.abs(d) > 1e6) fail('nurbs.err.pole_value');
  const groups = poleGroups(s, poles), cvs = s.cvs.map((row) => row.map((p) => p.slice()));
  const moved = [];
  for (const g of groups) {
    const u = groupDir(s, g, dir);
    if (!u) fail('nurbs.err.pole_dir', { dir: dir.toUpperCase() });
    for (const [i, j] of g.members) { cvs[i][j] = V.add(s.cvs[i][j], V.mul(u, d)); moved.push([i, j]); }
  }
  return { surface: { ...s, cvs }, groups, moved, distance: d };
}

/** The furthest a point of the surface moved: sampled over the part the moved poles reach, then the best place searched again. */
function maxMove(a, b, moved) {
  const span = (U, p, idx) => [U[Math.min(...idx)], U[Math.max(...idx) + p + 1]];
  const [u0, u1] = span(a.knotsU, a.degU, moved.map((m) => m[0])), [v0, v1] = span(a.knotsV, a.degV, moved.map((m) => m[1]));
  const at = (u, v) => V.dist(S.point(a, u, v), S.point(b, u, v));
  const places = (U, lo, hi) => {   // 16 places in every knot span inside [lo, hi] (at most 96 in all)
    const k = [...new Set([lo, ...U.filter((x) => x > lo && x < hi), hi])], n = Math.max(2, Math.min(16, Math.ceil(96 / (k.length - 1)))), out = [];
    for (let i = 0; i + 1 < k.length; i++) for (let q = 0; q < n; q++) out.push(k[i] + (k[i + 1] - k[i]) * q / n);
    out.push(hi);
    return out;
  };
  const us = places(a.knotsU, u0, u1), vs = places(a.knotsV, v0, v1);
  let best = 0, bu = u0, bv = v0;
  for (const u of us) for (const v of vs) { const e = at(u, v); if (e > best) { best = e; bu = u; bv = v; } }
  let hu = (u1 - u0) / 32, hv = (v1 - v0) / 32;
  for (let it = 0; it < 80; it++) {
    let went = false;
    for (const [du, dv] of [[hu, 0], [-hu, 0], [0, hv], [0, -hv]]) {
      const u = Math.max(u0, Math.min(u1, bu + du)), v = Math.max(v0, Math.min(v1, bv + dv)), e = at(u, v);
      if (e > best) { best = e; bu = u; bv = v; went = true; }
    }
    if (!went) { hu /= 2; hv /= 2; }
  }
  return best;
}

// ------------------------------------------------------------------------------------------------ MW.259: curves from edges and borders

const round = (v) => Math.round(v * 1e4) / 1e4;

/** One edge a host handed over → { curve, kind, radius, deviation }. */
function edgeCurveOf(e, tol) {
  if (e.type === 'line') return { curve: C.line(e.a, e.b), kind: 'line' };
  if (e.type === 'circle' && e.circ) return { curve: C.arcOnCircle(e.circ, e.a, e.at, e.b, !!e.closed), kind: e.closed ? 'circle' : 'arc', radius: e.circ.r };
  const f = F.curveFromPolyline(e.points, tol);
  return { curve: f.curve, kind: 'fit', deviation: f.maxDeviation };
}

/** The area a closed run of points goes round (Newell: the size of its area vector). */
function loopArea(c) {
  const P = C.tessellate(c, { tol: 0.05 }).points;
  let n = [0, 0, 0];
  for (let i = 0; i < P.length; i++) n = V.add(n, V.cross(P[i], P[(i + 1) % P.length]));
  return V.len(n) / 2;
}

/** A surface's border: its trim loop fitted, else its four edges (a zero-length one and the two sides of a seam are no border). */
function surfaceBorder(s, trim, { tol, holes }) {
  const out = [];
  const loop = (L) => { const P = TR.onSurface(s, L, { tol: tol / 4 }).map((x) => x.p); const f = F.curveFromPolyline([...P, P[0]], tol); return { curve: f.curve, kind: 'fit', deviation: f.maxDeviation }; };
  if (trim && trim.outer && !TR.wholePatch(s, trim.outer)) out.push(loop(trim.outer));
  else {
    const E = S.EDGES.map((e) => S.edgeCurve(s, e));   // u0, u1, v0, v1
    const flat = E.map((c) => C.arcLength(c) <= tol);
    const seam = (i, j) => !flat[i] && !flat[j] && [0, 0.25, 0.5, 0.75, 1].every((t) => { const [a, b] = C.domain(E[i]); return C.closestParam(E[j], C.point(E[i], a + (b - a) * t)).d <= tol; });
    const drop = [seam(0, 1), seam(0, 1), seam(2, 3), seam(2, 3)];
    E.forEach((c, i) => { if (!flat[i] && !drop[i]) out.push({ curve: c, kind: 'side' }); });
  }
  if (holes && trim) for (const h of trim.holes || []) out.push(loop(h));
  return out;
}

/**
 * The curves of 'curve.edges'. Picked surfaces (o.surfaces) give their borders. env.edges, from a host with bodies:
 * { edges: [edge], faces: [{ flat, edges: [edge] }], names }, edge = { type: 'line', a, b } | { type: 'circle', circ: { c, n, r }, a, at, b,
 * closed } | { type: 'curve', points }. Edges picked one by one that meet end to end become one curve; a face gives each of its borders
 * as one curve (a flat face: only the outer one unless `holes`).
 */
function edgeCurves(doc, o, host) {
  const names = { line: 'Line', arc: 'Arc', circle: 'Circle', fit: 'Edge curve', side: 'Border', joined: 'Joined edges', border: 'Border', ...((host && host.names) || {}) };
  const tol = o.tol, joinTol = Math.max(tol, 1e-3);
  const made = [], radii = [], fitted = [];
  let edges = 0, left = 0;
  const note = (pieces) => { for (const p of pieces) { edges++; if (p.radius) radii.push(round(p.radius)); if (p.kind === 'fit') fitted.push(p.deviation); } };
  const named = (piece) => (piece.radius ? names[piece.kind] + ' R' + round(piece.radius) : names[piece.kind]);

  const loose = ((host && host.edges) || []).map((e) => edgeCurveOf(e, tol));
  note(loose);
  for (const run of C.chain(loose.map((p) => p.curve), joinTol)) made.push({ curve: run.curve, name: run.members.length > 1 ? names.joined : named(loose[run.members[0]]) });
  for (const face of (host && host.faces) || []) {
    const pieces = face.edges.map((e) => edgeCurveOf(e, tol));
    let runs = C.chain(pieces.map((p) => p.curve), joinTol);
    if (face.flat && !o.holes && runs.length > 1) {
      const area = runs.map((r) => loopArea(r.curve)), big = area.indexOf(Math.max(...area));
      left += runs.length - 1; runs = [runs[big]];
    }
    for (const run of runs) { note(run.members.map((i) => pieces[i])); made.push({ curve: run.curve, name: run.members.length > 1 ? names.border : named(pieces[run.members[0]]) }); }
  }
  for (const id of o.surfaces || []) {
    const it = D.item(doc, id);
    if (!it || it.kind !== 'surface') fail('nurbs.err.no_item', { id });
    const pieces = surfaceBorder(it.surface, it.trim || null, { tol, holes: !!o.holes });
    note(pieces);
    pieces.forEach((p, i) => made.push({ curve: p.curve, name: names.border + ' ' + (it.name || it.id) + (pieces.length > 1 ? ' ' + (i + 1) : '') }));
  }
  if (!made.length) fail('nurbs.err.edges_none');
  let out = doc;
  const ids = made.map((m) => { const x = D.add(out, 'curve', m.curve, { name: m.name }); out = x.doc; return x.id; });
  const closed = made.filter((m) => { const e = C.endsOf(m.curve); return V.dist(e.start, e.end) <= joinTol; }).length;
  return { doc: out, ids, report: { count: ids.length, closed, edges, radii: [...new Set(radii)], fitted: fitted.length, maxDeviation: fitted.length ? Math.max(...fitted) : 0, holesLeft: left } };
}

/**
 * MW.755: 'curve.onSurface'. The surface is o.surface, or a part face handed over as o.face = { surface, trim?, name } (added to the set
 * in the same step). o.curve = an item made this way: it is rebuilt in place (a point was moved).
 */
function onSurfaceCurve(doc, o, words) {
  const names = { curve: 'Curve on {surface}', ...words };
  let out = doc, sid = o.surface, face = false;
  if (!sid && o.face) {
    const x = D.add(out, 'surface', o.face.surface, { name: o.face.name || 'Face' });
    out = o.face.trim ? D.setTrim(x.doc, x.id, o.face.trim) : x.doc; sid = x.id; face = true;
  }
  if (!sid) fail('nurbs.err.need', { kind: 'surface', n: 1 });
  const surf = geo(out, sid, 'surface');
  const end = (to, cont) => {
    if (!to) return null;
    const [id, sub] = String(to).split('.');
    if (id === o.curve || (sub !== 'start' && sub !== 'end')) fail('nurbs.err.onsurf_match_self');
    return { curve: geo(out, id, 'curve'), end: sub, cont: cont === 'G0' || cont === 'G2' ? cont : 'G1' };
  };
  const r = OS.fitOnSurface(surf, o.uv, { tol: o.tol, closed: !!o.closed, start: end(o.startTo, o.startMatch), end: end(o.endTo, o.endMatch) });
  let id = o.curve && D.item(out, o.curve) && D.item(out, o.curve).kind === 'curve' ? o.curve : null;
  if (id) out = replaced(out, id, r.curve);
  else [out, id] = addNew(out, 'curve', r.curve, o.name || names.curve.replace('{surface}', D.item(out, sid).name || sid));
  out = D.setOn(out, id, { surface: sid, uv: r.uv, closed: r.closed, tol: o.tol, startTo: o.startTo, startMatch: o.startMatch, endTo: o.endTo, endMatch: o.endMatch });
  return { doc: out, id, report: { points: r.uv.length, closed: r.closed, deviation: r.deviation, tol: o.tol, length: r.length, face, joints: r.joints || [] } };
}

/**
 * MW.739: the picked curves of the set, then the host's: host = { edges: [edge as curve.edges takes it], curves: [{ curve, name }],
 * names }. Taken in the order given when each touches the next (as before), else put in order here.
 */
function joinCurves(doc, o, host) {
  const list = (o.curves || []).map((id) => ({ curve: geo(doc, id, 'curve'), name: D.item(doc, id).name || id }));
  const words = { line: 'Line', arc: 'Arc', circle: 'Circle', fit: 'Edge curve', ...((host && host.names) || {}) };
  let fitted = 0;
  for (const c of (host && host.curves) || []) list.push({ curve: c.curve, name: c.name });
  for (const e of (host && host.edges) || []) {
    const p = edgeCurveOf(e, o.tol);
    if (p.kind === 'fit') fitted = Math.max(fitted, p.deviation);
    list.push({ curve: p.curve, name: e.name || words[p.kind] });
  }
  if (list.length < 2) fail('nurbs.err.need', { kind: 'curve', n: 2 });
  const curves = list.map((x) => x.curve);
  let curve;
  try { curve = C.join(curves, o.tol); } catch (e) {
    if (!e || e.code !== 'nurbs.err.join_gap') throw e;
    const runs = C.chain(curves, o.tol);
    if (runs.length > 1) {
      const E = curves.flatMap((c, i) => { const x = C.endsOf(c); return [{ i, p: x.start }, { i, p: x.end }]; });
      for (const q of E) {
        const meet = E.filter((r) => V.dist(q.p, r.p) <= o.tol);
        if (meet.length > 2) fail('nurbs.err.join_branch', { a: list[meet[0].i].name, b: list[meet[2].i].name });
      }
      // the nearest two free ends between the first run and the rest: that is the gap to name
      const of = (run) => { const x = C.endsOf(run.curve); return [x.start, x.end].map((p) => ({ p, i: run.members.find((i) => { const y = C.endsOf(curves[i]); return V.dist(y.start, p) <= o.tol || V.dist(y.end, p) <= o.tol; }) })); };
      let best = null;
      for (let k = 1; k < runs.length; k++) for (const a of of(runs[0])) for (const b of of(runs[k])) {
        const gap = V.dist(a.p, b.p);
        if (!best || gap < best.gap) best = { gap, a: a.i, b: b.i };
      }
      fail('nurbs.err.join_apart', { a: list[best.a].name, b: list[best.b].name, gap: round(best.gap), tol: o.tol });
    }
    curve = runs[0].curve;
  }
  const ends = C.endsOf(curve);
  const report = { count: list.length, closed: V.dist(ends.start, ends.end) <= o.tol, fitted, smooth: false };
  if (o.smooth) {
    const r = F.roundCorners(curve, o.smoothTol);
    curve = r.curve;
    Object.assign(report, { smooth: true, rounded: r.rounded, kept: r.kept, moved: r.maxDeviation, tol: o.smoothTol });
  }
  return { curve, report };
}

function clamped(n, p) { const U = new Array(p + 1).fill(0); for (let i = 1; i < n - p; i++) U.push(i / (n - p)); for (let i = 0; i <= p; i++) U.push(1); return U; }
const at = (c, f) => { const [a, b] = C.domain(c); return a + (b - a) * f; };

export function panel(doc, { tol } = {}) {
  const items = doc.items.map((it) => (it.kind === 'curve'
    ? { id: it.id, name: it.name, kind: 'curve', degree: it.curve.deg, cvs: it.curve.cvs.length, knots: it.curve.knots.length, rational: !!it.curve.w }
    : { id: it.id, name: it.name, kind: 'surface', degree: [it.surface.degU, it.surface.degV], cvs: [it.surface.cvs.length, it.surface.cvs[0].length], rational: !!it.surface.w }));
  const ids = D.surfaces(doc).map((it) => it.id);
  const { report, problems } = D.continuity(doc, tol ? { tol } : {});
  const edges = report.edges.map((e) => ({ a: ids[e.a], edgeA: e.edgeA, b: ids[e.b], edgeB: e.edgeB, want: e.want, got: e.cls, gap: e.gap, angle: e.angle, dk: e.dk.max, flipped: e.flipped }));
  const sols = B.solids(doc).map((b) => ({ id: b.id, name: b.name, faces: b.faces.length }));
  const sheets = B.shells(doc).map((h) => ({ id: h.id, name: h.name, faces: h.faces.length, closed: h.closed }));
  return { items, edges, problems, tol: report.tol, solids: sols, ...(sheets.length ? { shells: sheets } : {}) };
}
