/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs-ui speaks keys (nurbs.ui.*, nurbs.cmd.*, nurbs.err.*); the host's t() words them. */
/**
 * session.js — cc-nurbs-ui (0.8 round 3, session model_PART_3; SU.747b mount): what a host's Surfaces panel does between a click and
 * cc-nurbs' tools.run, with no DOM, so every host (ModelCraft, PartCraft, SuperCad Studio) behaves the same and Node tests it. The geometry
 * and the numbers stay in lib/nurbs; this file only turns picks + typed options into a command's arguments and keeps the patch set's history.
 *
 *   new Session(N, { doc, onChange }) — N = the host's copy of cc-nurbs (`import * as N from './nurbs/index.js'`)
 *     .doc                          the patch set now (cc-nurbs doc.js shape)
 *     .start(cmdId) / .cancel()     a command collects picks; .cmd, .picks, .need() → { kind, n, have } of what is still missing (null = ready)
 *     .pick(ref)                    ref = { id, sub? } (sub: an edge u0|u1|v0|v1 of a surface, start|end of a curve); false when it does not fit;
 *                                   a solid is picked by its own id or by any of its faces (0.9 DC.54)
 *     .env                          what the commands run with: env.manifold = the mesh engine for solid Booleans (the host loads it)
 *     .extra()                      the kind a command takes any number of (solid.make: surfaces; none picked = all of them) or null
 *     .setPoints(pts)               the points a curve.points / curve.cvs command is made from ([[x, y, z] mm, …])
 *     .fields() → [{ name, kind: number|int|continuity|vec3|bool|frame|dir, value }]   the command's options as form fields
 *     .setOption(name, text)        → null | { key, vars } (a key for the host's t(): the field's error)
 *     .run(label) → { ok, ids, report, error? { key, vars } }   one history step per run (the doc is replaced, never changed)
 *     .remove(id) · .rename(id, name) · .setHidden(id, on) · .setSolidHidden(id, on) (all its faces) · .setLayerHidden(index, on) ·
 *     .importDoc(doc) (merge another patch set's items, new ids, with their trims, solids, layers, colours and hidden states) ·
 *     .removeSolid(id, { faces }) (the group, or the group and its faces)
 *     .select(shellId) (MW.1723: a stitched sheet highlighted in the view; again = off) · .renameSheet / .hideSheet / .moveSheet /
 *     .removeSheet(id, { faces }) / .makeSolid(id): a sheet acted on as one, one history step each
 *     .undo() / .redo() → label | null · .canUndo / .canRedo · .load(doc) (a file opened: history cleared) · .clear()
 *   argsFor(cmdId, picks, opts) → the tools.run arguments (exported for tests)
 *   needsOf(N, cmdId, picks) → the first unmet need, or null
 */

const MAX_HISTORY = 100;
const EDGE = /^[uv][01]$/;
const END = /^(start|end)$/;
const FORMULA_TEXT = ['x', 'y', 'z', 't0', 't1', 'names'];   // MW.424: Curve from formulas: boxes that keep text
const LOFT_EDGE = ['tangent', 'curvature', 'G3'];   // MW.408: the loft end conditions that meet a surface edge
export const ALONG = ['x', 'y', 'z', '-x', '-y', '-z', 'view', 'typed'];   // MW.409
const SEVERAL = ['solid.fillet_edges', 'solid.chamfer_edges'];   // MW.1330: the commands that pick pairs of faces
const pairKey = (a, b) => [a, b].sort().join('|');
export const EXTENTS = ['edge', 'whole', 'beyond'];   // MW.1731: nurbs/project.js
export const LOFT_KINDS = ['free', 'normal', 'direction', 'tangent', 'curvature', 'G3'];   // MW.1713: G3 = curvature change

// commas with three digits after each, as they mark thousands
const GROUPED = /^[-+]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?(?:e[-+]?\d+)?$/i;
/**
 * What was typed in a box that takes one number: { v } or { error: { key, vars } } (`bad`: the key when it is no number). A comma is a
 * decimal mark (2,5), except where it can mark thousands: 1,000 is a thousand to one person and one to another, so it is refused, not
 * guessed. A host whose language writes decimals with a comma hands over the point (ModelCraft: decimal-comma.js). An empty box is 0, as before.
 */
export function readNumber(text, bad = 'nurbs.ui.err.number') {
  const s = String(text ?? '').trim();
  if (GROUPED.test(s)) {
    const whole = s.replace(/,/g, ''), sure = /[,.].*[,.]/.test(s);   // 1,000,000 and 1,000.5 can only be thousands
    return { error: sure ? { key: 'nurbs.ui.err.thousands', vars: { whole } } : { key: 'nurbs.ui.err.thousands_or_decimal', vars: { typed: s, whole, point: s.replace(',', '.') } } };
  }
  const v = Number(s.replace(',', '.'));
  return Number.isFinite(v) ? { v } : { error: { key: bad } };
}

/** What each pick slot of a command is: the kind of thing and, for edges and ends, that a sub-part is needed. */
function slots(N, cmdId, opts = null) {
  const cmd = N.tools.COMMANDS[cmdId];
  if (!cmd) return [];
  const out = [];
  if (cmdId === 'surface.fromNet' && opts && opts.source !== 'curves') return out;   // MW.1367: a table or a flat grid needs no picks
  for (const need of cmd.needs) {
    if (need.kind === 'points') continue;
    const kind = need.kind === 'edge' ? 'surface' : need.kind === 'end' ? 'curve' : need.kind;   // curve | surface | solid
    const n = cmdId === 'surface.loft' && opts && opts.point ? 1 : need.n;   // MW.1633: with a point, one curve section is enough
    for (let i = 0; i < n; i++) out.push({ kind, sub: need.kind === 'edge' ? 'edge' : need.kind === 'end' ? 'end' : null });   // 'ring' (MW.1538): surface edges and loose curves
  }
  // MW.408: a loft end that meets a surface asks for that surface's edge, first the start's, then the end's
  if (cmdId === 'surface.loft' && opts) for (const side of ['start', 'end']) if (!(opts.point && opts.pointAt === side) && LOFT_EDGE.includes(opts[side + 'Kind']) && Number(opts[side + 'Strength']) !== 0) out.push({ kind: 'surface', sub: 'edge', side });
  // MW.1624: Extend surface, Up to a picked thing: one more slot, the target
  if (cmdId === 'surface.extend' && opts && opts.to === 'target' && opts.against === 'pick') out.push({ kind: 'target', sub: null });
  return out;
}

export function needsOf(N, cmdId, picks, points = null, opts = null) {
  const cmd = N.tools.COMMANDS[cmdId];
  if (!cmd) return null;
  const pn = cmd.needs.find((n) => n.kind === 'points');
  if (pn && !(points && points.length >= pn.n)) return { kind: 'points', n: pn.n, have: points ? points.length : 0 };
  const sl = slots(N, cmdId, opts);
  if (cmdId === 'surface.loft') {   // MW.1633: the sections are the curve picks (two or more; one with a point), the edges the picks with a sub
    const min = sl.filter((s) => !s.sub).length, curves = picks.filter((p) => !p.sub).length;
    if (curves < min) return { kind: 'curve', n: min, have: curves };
    return picks.length - curves < sl.length - min ? { kind: 'edge', n: sl.length, have: picks.length } : null;
  }
  const some = cmd.needs.length === 1 && cmd.needs[0].min;   // MW.1258: Patch takes three curves, or four
  if (picks.length < (some || sl.length)) { const s = sl[picks.length]; return { kind: s.sub || s.kind, n: some || sl.length, have: picks.length }; }
  return null;
}

/** tools.run arguments from the picks, in the order the person picked them (tools.js § run reads these names). */
export function argsFor(cmdId, picks, opts = {}) {
  const a = { ...opts };
  const id = (i) => picks[i] && picks[i].id;
  const sub = (i) => picks[i] && picks[i].sub;
  switch (cmdId) {
    case 'surface.fromNet':   // MW.1367: the source choice becomes args.flat, args.table (the session holds the text) or the picked curves
      if (a.source === 'flat') a.flat = { nu: a.nu, nv: a.nv, sizeU: a.sizeU, sizeV: a.sizeV };
      else if (a.source !== 'table') a.curves = picks.map((p) => p.id);
      delete a.source; delete a.nu; delete a.nv; delete a.sizeU; delete a.sizeV;
      break;
    case 'curve.points': case 'curve.cvs': case 'curve.path': case 'curve.arc3': case 'curve.line': case 'curve.onSurface': case 'surface.points': break;
    case 'curve.offsetSurface': Object.assign(a, { curves: [id(0)], surfaces: [id(1)] }); break;   // MW.755
    case 'curve.match': Object.assign(a, { curve: id(0), end: sub(0), target: id(1), targetEnd: sub(1) }); break;
    case 'curve.blend': Object.assign(a, { a: id(0), endA: sub(0), b: id(1), endB: sub(1) }); break;
    case 'surface.network': {
      const k = Math.max(2, Math.min(picks.length - 2, Number.isInteger(a.profiles) ? a.profiles : Math.floor(picks.length / 2)));
      Object.assign(a, { profiles: picks.slice(0, k).map((p) => p.id), guides: picks.slice(k).map((p) => p.id) });
      delete a.curves; break;
    }
    case 'surface.match': Object.assign(a, { surface: id(0), edge: sub(0), target: id(1), targetEdge: sub(1) }); break;
    case 'surface.fill_hole': a.edges = picks.map((p) => (p.sub ? { surface: p.id, edge: p.sub } : { curve: p.id })); break;   // MW.1538
    case 'surface.blend': Object.assign(a, { a: id(0), edgeA: sub(0), b: id(1), edgeB: sub(1) }); break;
    case 'surface.loft': {   // MW.408: Start / End choices become { kind, dir, strength, surface, edge }; the edges are the picks after the two curves
      const edges = picks.filter((p) => p.sub);   // MW.1633: any number of sections: curve picks have no sub, edge picks do
      delete a.armCenter; if (!a.centerline) delete a.centerline;
      if (!a.point) { delete a.point; delete a.pointAt; delete a.tip; delete a.fullness; }
      else for (const k of ['Kind', 'Strength']) a[a.pointAt + k] = k === 'Kind' ? 'free' : 1;   // the end that is a point takes no condition
      let at = 0;
      for (const side of ['start', 'end']) {
        const kind = a[side + 'Kind'] || 'free', e = LOFT_EDGE.includes(kind) && Number(a[side + 'Strength']) !== 0 ? edges[at++] : null;
        a[side] = { kind, dir: a[side + 'Dir'], strength: a[side + 'Strength'], ...(e ? { surface: e.id, edge: e.sub } : {}) };
        delete a[side + 'Kind']; delete a[side + 'Dir']; delete a[side + 'Strength'];
      }
      a.curves = picks.filter((p) => !p.sub).map((p) => p.id); break;
    }
    case 'surface.trimCurve': Object.assign(a, { surface: id(0), curve: id(1) }); break;
    case 'surface.trimSurface': Object.assign(a, { a: id(0), b: id(1), pickA: picks[0]?.uv, pickB: picks[1]?.uv }); break;
    case 'surface.trimSolid': Object.assign(a, { surface: id(0), solid: id(1) }); break;   // MW.1736
    case 'surface.fillet_between': Object.assign(a, { a: id(0), b: id(1), pickA: picks[0]?.uv, pickB: picks[1]?.uv }); break;   // MW.1671
    case 'curve.project': case 'curve.pull': Object.assign(a, { curves: picks.filter((p) => p.kind === 'curve').map((p) => p.id), surfaces: picks.filter((p) => p.kind === 'surface').map((p) => p.id) }); break;   // MW.409: the first curve and surface, then any number more of either
    case 'surface.unroll': case 'surface.wrapBack': Object.assign(a, { surface: id(0), curves: picks.slice(1).map((p) => p.id) }); break;   // MW.285
    case 'surface.trimRect': case 'surface.trimCircle': case 'surface.untrim': case 'surface.reverseNormal': case 'surface.isocurve': case 'surface.fair': a.surface = id(0); break;
    case 'surface.extend': Object.assign(a, { surface: id(0), edge: sub(0) });
      if (a.kind !== 'straight') { delete a.angle; delete a.lengthEnd; delete a.vary; }   // MW.1368: hidden boxes say nothing
      if (a.to === 'target') { delete a.lengthEnd; delete a.vary; if (a.against === 'pick') a.target = picks[1]?.target || id(1); }   // MW.1624
      break;
    case 'surface.offset': case 'surface.rebuild': case 'surface.insertKnot': case 'surface.elevate': case 'surface.net': case 'surface.net_check': case 'surface.remove_spare_knots': a.surface = id(0); break;
    case 'solid.box': case 'solid.cylinder': case 'solid.sphere': break;
    case 'solid.make': case 'sheet.stitch': case 'curve.edges': case 'curve.intersect': a.surfaces = picks.map((p) => p.id); break;
    case 'solid.union': case 'solid.subtract': case 'solid.intersect': Object.assign(a, { a: id(0), b: id(1) }); break;
    case 'solid.fillet': Object.assign(a, { a: id(0), b: id(1) }); fillSize(a); break;
    case 'solid.fillet_edges': a.faces = picks.map((p) => p.id); fillSize(a); break;
    case 'solid.chamfer_edges': a.faces = picks.map((p) => p.id); break;   // MW.1330
    case 'sheet.unstitch':   // MW.1724: two faces per edge; `at` = where the edge was clicked (the mean of the two clicks)
      a.faces = picks.map((p) => p.id);
      a.at = picks.filter((_, i) => i % 2 === 0).map((p, i) => {
        const l = [p, picks[2 * i + 1]].map((q) => q?.at).filter(Boolean);
        return l.length ? [0, 1, 2].map((k) => l.reduce((sum, q) => sum + q[k], 0) / l.length) : null;
      });
      break;
    case 'solid.thicken': a.surface = id(0);
      if (picks.length > 1) a.surfaces = picks.map((p) => p.id);   // MW.1643
      break;
    case 'solid.ungroup': a.solid = id(0); break;
    case 'scan.fit': case 'scan.solid': break;
    default: a.curves = picks.map((p) => p.id);
  }
  return a;
}

/** MW.413: the Size choice (radius | points | width) decides which of the radius options the command gets. */
function fillSize(a) {
  if (a.size === undefined) return;   // a call that never heard of Size is left as it was
  const size = a.size || 'radius';
  delete a.size;
  if (size !== 'points') delete a.points; else if (Array.isArray(a.points)) a.points = a.points.map((q) => ({ t: q.t, radius: q.radius, ...(Number.isInteger(q.joint) ? { joint: q.joint } : {}) }));
  if (size !== 'width') a.width = 0;
  if (size === 'width') a.radius2 = 0;
  if (size !== 'points') delete a.law;
}

/** MW.421: Blend curve offers G0 to G4 (the second end may be 'same'); every other command stays at G0 to G2. */
export function continuityChoices(cmd, name) {
  if (cmd !== 'curve.blend') return ['G0', 'G1', 'G2'];
  return name === 'continuityB' ? ['same', 'G0', 'G1', 'G2', 'G3', 'G4'] : ['G0', 'G1', 'G2', 'G3', 'G4'];
}

/** The kind of form field an option is, from its default value and its name. */
function fieldKind(name, v) {
  if (name === 'trim' && typeof v === 'string') return 'fbtrim';   // MW.1671: Trim: both | first | second | none
  if (name === 'keep' && typeof v === 'string') return 'trimkeep';   // MW.1736: keep the part inside | outside the solid
  if (name === 'size' && typeof v === 'string') return 'size';   // (Box solid's size is three numbers)   // MW.413: Fillet: Radius | Radius at points | Constant width
  if (name === 'law') return 'law';   // MW.413: Smooth | Straight between the radius points
  if (name === 'continuity' || name === 'continuityB' || /^continuity[1-8]$/.test(name)) return 'continuity';   // MW.348: Patch: one for each of its four edges
  if (name === 'frame') return 'frame';
  if (name === 'source') return 'netsrc';   // MW.1367: Surface from a net: picked curves | table file | flat grid
  if (name === 'pointsAre') return 'netpts';   // MW.1367: control points | on the surface
  if (name === 'along') return 'along';   // MW.409: Project curve: X, Y, Z, the view or typed
  if (name === 'extent') return 'extent';   // MW.1731: Project and Pull: edge of the face | whole surface | carried on past the border
  if (name === 'startKind' || name === 'endKind') return 'endkind';   // MW.408: Loft: how the surface leaves the first / last section
  if (name === 'section') return 'section';   // MW.410: Fillet: circular | conic | curvature
  if (name === 'by' && typeof v === 'string') return 'sizeby';   // MW.1035: Rebuild surface: size as control points | spans
  if (name === 'method') return 'method';   // MW.259: Rebuild curve: by count | to a tolerance
  if (name === 'match') return 'match';   // DC.131: Tween: by parameter | by length
  if (name === 'kind' && v === 'natural') return 'extkind';   // MW.1368: Extend surface: carry on | straight on
  if (name === 'to' && v === 'length') return 'extto';   // MW.1624: Length | Up to
  if (name === 'against' && v === 'pick') return 'extagainst';   // MW.1624: a picked thing, or a typed plane across X, Y or Z
  if (name === 'vary') return 'extvary';   // MW.1368: the length changes evenly | eased
  if (name === 'lengthEnd') return 'optnum';   // MW.1368: a number, or blank for the same
  if (name === 'startTo' || name === 'endTo') return 'endpick';   // MW.755: the other curve's end to begin / finish at
  if (name === 'startMatch' || name === 'endMatch') return 'endmatch';   // MW.755: G0 position | G1 position and direction | G2 and curvature (MW.810)
  if (name === 'dir' && typeof v === 'string') return 'dir';
  if (typeof v === 'boolean') return 'bool';
  if (Array.isArray(v) && v.length === 3) return 'vec3';
  if (Array.isArray(v) && v.length === 2) return 'pair';
  if (['degU', 'degV', 'degree', 'times', 'by', 'count', 'copies', 'nu', 'nv', 'du', 'dv', 'maxPatches', 'passes'].includes(name)) return 'int';
  return 'number';
}
const LIMITS = { reach: [0.001, 1e6], smoothness: [0, 1e6], smoothTol: [1e-4, 1000], startStrength: [0, 100], endStrength: [0, 100], radius: [0.001, 1e6], radius2: [0, 1e6], distance2: [0, 1e6], width: [0.001, 1e6], rho: [0.05, 0.95], weight: [0.2, 3], thickness: [0.001, 1e6], second: [0, 1e6], height: [0.001, 1e6], u0: [0, 1], u1: [0, 1], v0: [0, 1], v1: [0, 1], u: [0, 1], v: [0, 1], r: [0.001, 0.5], degree: [1, 15], times: [1, 15], by: [1, 10], count: [2, 1000], nu: [2, 1000], nv: [2, 1000], du: [1, 15], dv: [1, 15], at: [0, 1], tol: [1e-6, 1000], minShare: [0.0005, 0.5], maxPatches: [1, 200], passes: [1, 500], gap: [1e-4, 1000], angle: [-360, 360] };

export class Session {
  constructor(N, { doc = null, onChange = () => {} } = {}) {
    this.N = N; this.onChange = onChange;
    this.doc = doc ? N.doc.cleanDoc(doc) : N.doc.newDoc();
    this.past = []; this.future = [];
    this.cmd = null; this.picks = []; this.points = null; this.opts = {};
    this.env = {};
    this.external = () => 0;   // MW.739: how many curves the host has picked for Join beside the set's own (its edges, sketch curves)
  }
  /** MW.1538: the patch set to draw while Fill hole shows what it would make, else null. */
  get fillView() { return this.cmd === 'surface.fill_hole' && this.picks.length >= 5 ? this.previewDoc || null : null; }
  extra() { return this.cmd && !(this.cmd === 'surface.fromNet' && this.opts.source !== 'curves') ? this.N.tools.COMMANDS[this.cmd].more || null : null; }
  // ---- MW.772: picked control points of one surface; they are a view's state, not part of the patch set
  /** { id, list: [[i, j]] } while the picks still name points of the set, else null. */
  get poles() {
    const p = this._poles, it = p && this.doc.items.find((i) => i.id === p.id);
    if (!it || it.kind !== 'surface' || this.N.doc.itemHidden(this.doc, it)) return null;
    const list = p.list.filter(([i, j]) => i < it.surface.cvs.length && j < it.surface.cvs[0].length);
    return list.length ? { id: p.id, list } : null;
  }
  // MW.1694: rows, columns, boxes. The list never holds a pair twice and is kept in order (by i, then j); on a closed
  // surface the two copies of a seam point are picked (and dropped) together, so the table shows both and a move keeps the seam shut.
  _surfaceOf(id) { const it = this.doc.items.find((i) => i.id === id); return it && it.kind === 'surface' && !it.hidden ? it.surface : null; }
  /** For index k in one direction of a surface: the indexes holding the same seam point (k itself first). */
  _seamTwins(sf) {
    const nu = sf.cvs.length, nv = sf.cvs[0].length, tol = 1e-9 * this.N.surface.size(sf);
    const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= tol;
    const table = (n, deg, at, m) => {
      const t = Array.from({ length: n }, (_, k) => [k]);
      const equal = (a, b) => Array.from({ length: m }, (_, o) => o).every((o) => same(at(a, o), at(b, o)));
      // a clamped closed surface repeats its first line at the end; a periodic one repeats its first `deg` lines
      let lap = 0;
      if (deg > 1 && n > 2 * deg && Array.from({ length: deg }, (_, k) => k).every((k) => equal(k, n - deg + k))) lap = deg;
      else if (n > 2 && equal(0, n - 1)) lap = 1;
      for (let k = 0; k < lap; k++) { t[k].push(n - lap + k); t[n - lap + k].push(k); }
      return t;
    };
    return { u: table(nu, sf.degU, (i, j) => sf.cvs[i][j], nv), v: table(nv, sf.degV, (j, i) => sf.cvs[i][j], nu) };
  }
  _expand(sf, list) {
    const T = this._seamTwins(sf), nu = sf.cvs.length, nv = sf.cvs[0].length, seen = new Map();
    for (const q of list) {
      const i = q && q[0], j = q && q[1];
      if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= nu || j >= nv) continue;
      for (const a of T.u[i]) for (const b of T.v[j]) seen.set(a * nv + b, [a, b]);
    }
    return [...seen.keys()].sort((a, b) => a - b).map((k) => seen.get(k));
  }
  /** Pick `list` on one surface: mode 'replace' (default), 'add', 'remove' or 'toggle' (in already: out, else in). */
  pickPoleList(id, list, mode = 'replace') {
    const sf = this._surfaceOf(id);
    if (!sf) return;
    const now = this.poles, was = now && now.id === id ? now.list : [];
    if (mode === 'remove' && !was.length) return;
    const given = this._expand(sf, list), key = (q) => q[0] + ',' + q[1], had = new Set(was.map(key));
    if (mode === 'toggle') mode = given.length && given.every((q) => had.has(key(q))) ? 'remove' : 'add';
    let out;
    if (mode === 'remove') { const drop = new Set(given.map(key)); out = was.filter((q) => !drop.has(key(q))).map((q) => q.slice()); }
    else out = mode === 'add' ? this._expand(sf, [...was, ...given]) : given;
    this._poles = out.length ? { id, list: out } : null;
    this.onChange('poles');
  }
  /** A click on a control point: it becomes the pick; with `add` (Shift) it joins the pick, or leaves it when already in. `add` may also name a mode of pickPoleList. */
  pickPole(id, i, j, add = false) { this.pickPoleList(id, [[i, j]], typeof add === 'string' ? add : add ? 'toggle' : 'replace'); }
  /** The whole row i (every j). */
  pickPoleRow(id, i, mode = 'replace') { const sf = this._surfaceOf(id); if (sf) this.pickPoleList(id, sf.cvs[0].map((_, j) => [i, j]), mode); }
  /** The whole column j (every i). */
  pickPoleColumn(id, j, mode = 'replace') { const sf = this._surfaceOf(id); if (sf) this.pickPoleList(id, sf.cvs.map((_, i) => [i, j]), mode); }
  /** Every point with i0 <= i <= i1 and j0 <= j <= j1 (either order). */
  pickPoleRegion(id, i0, j0, i1, j1, mode = 'replace') {
    const sf = this._surfaceOf(id);
    if (!sf) return;
    const list = [];
    for (let i = Math.max(0, Math.min(i0, i1)); i <= Math.min(sf.cvs.length - 1, Math.max(i0, i1)); i++)
      for (let j = Math.max(0, Math.min(j0, j1)); j <= Math.min(sf.cvs[0].length - 1, Math.max(j0, j1)); j++) list.push([i, j]);
    this.pickPoleList(id, list, mode);
  }
  /** What the pick would be after 'row' (the whole rows of the picked points), 'col', 'grow' (one step in U and V) or 'all'; null with no pick. Nothing is changed. */
  poleWiden(kind) {
    const p = this.poles, sf = p && this._surfaceOf(p.id);
    if (!sf) return null;
    const nu = sf.cvs.length, nv = sf.cvs[0].length, list = p.list.slice();
    if (kind === 'row') for (const i of new Set(p.list.map((q) => q[0]))) for (let j = 0; j < nv; j++) list.push([i, j]);
    else if (kind === 'col') for (const j of new Set(p.list.map((q) => q[1]))) for (let i = 0; i < nu; i++) list.push([i, j]);
    else if (kind === 'grow') for (const [i, j] of p.list) list.push([i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]);   // _expand drops the ones off the net
    else if (kind === 'all') for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) list.push([i, j]);
    return this._expand(sf, list);
  }
  widenPoles(kind) { const list = this.poleWiden(kind); if (list) this.pickPoleList(this.poles.id, list); }
  growPoles() { this.widenPoles('grow'); }
  pickAllPoles(id) { const sf = this._surfaceOf(id); if (sf) this.pickPoleRegion(id, 0, 0, sf.cvs.length - 1, sf.cvs[0].length - 1); }
  clearPoles() { if (this._poles) { this._poles = null; this.onChange('poles'); } }
  /** The patch set as the move would leave it (nothing kept): { doc, report } | { error: { key, vars } }. */
  tryMovePoles(dir, distance) {
    const p = this.poles;
    try {
      const r = this.N.tools.run(this.doc, 'surface.movePoles', { surface: p && p.id, poles: p ? p.list : [], dir, distance });
      return { doc: r.doc, report: r.report.poles };
    } catch (e) { return { error: { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } } }; }
  }
  /** Move the picked points: one history step. → { ok, report } | { ok: false, error } */
  movePoles(dir, distance, label) {
    const r = this.tryMovePoles(dir, distance);
    if (r.error) return { ok: false, error: r.error };
    if (r.report.distance) this.push(r.doc, label);
    return { ok: true, report: r.report };
  }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  /** A file opened (or a new one): its patch set, history cleared. */
  load(doc) { this.doc = doc ? this.N.doc.cleanDoc(doc) : this.N.doc.newDoc(); this.past = []; this.future = []; this.cancel(); this.onChange('load'); }
  clear() { this.load(null); }
  start(cmdId) {
    if (!this.N.tools.COMMANDS[cmdId]) return false;
    this.cmd = cmdId; this.sel = null; this.lit = null; this.picks = []; this.points = null; this.onSurf = null; this.cornerSet = {}; this.edgeRadius = {}; this.hover = null; this.opts = { ...this.N.tools.COMMANDS[cmdId].options };
    if ('width' in this.opts && 'law' in this.opts) {   // MW.413: the Size choice sits right under the radius
      const { radius, ...rest } = this.opts;
      this.opts = { radius, size: 'radius', ...rest, points: [] };
    }
    if (cmdId === 'solid.fillet_edges') this.opts.chain = null;   // MW.1137: One setting along the chain: null = on when the picked edges form a tangent run
    if (cmdId === 'surface.network') this.opts.profiles = 2;
    if (cmdId === 'surface.fromNet') this.netText = '';
    this.onChange('cmd');
    return true;
  }
  /** MW.424: open a curve made from formulas again: the boxes hold its formulas and Run rebuilds that curve in place. */
  editFormula(id) {
    const it = this.doc.items.find((i) => i.id === id);
    if (!it || it.kind !== 'curve' || !it.formula || !this.start('curve.formula')) return false;
    Object.assign(this.opts, it.formula, { curve: id });
    this.onChange('pick'); return true;
  }
  cancel() { if (this.cmd) { this.cmd = null; this.picks = []; this.points = null; this.onSurf = null; this.opts = {}; this.onChange('cmd'); } }
  // ---- MW.755: Curve on surface. The host clicks places on a surface: target = { surface: id } or { face: { surface, trim?, name } } (a part face
  // taken as a surface), uv = the places, pts = the same in space.
  setOnSurface(target, uv, pts) {
    if (this.cmd !== 'curve.onSurface') return;
    this.onSurf = uv.length ? { ...target, uv: uv.map((q) => q.slice()) } : null;
    this.points = pts.map((p) => p.slice());
    this.onChange('pick');
  }
  /** A point of a finished curve dragged to a new place: rebuild that curve where it is, one history step. → { ok, report } | { ok: false, error } */
  moveOnPoint(id, index, uv, label = 'curve.onSurface') {
    const it = this.N.doc.item(this.doc, id), on = it && it.on;
    if (!on || !on.uv || !on.uv[index]) return { ok: false, error: { key: 'nurbs.ui.err.option' } };
    const next = on.uv.map((q, i) => (i === index ? uv.slice() : q.slice()));
    let r;
    try { r = this.N.tools.run(this.doc, 'curve.onSurface', { ...on, uv: next, curve: id }); } catch (e) {
      return { ok: false, error: { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } } };
    }
    this.push(r.doc, label);
    return { ok: true, report: r.report };
  }
  need() {
    if (!this.cmd) return null;
    const miss = needsOf(this.N, this.cmd, this.picks, this.points, this.opts);
    if (!miss && this.cmd === 'sheet.unstitch' && this.picks.length % 2) return { kind: 'surface', n: this.picks.length + 1, have: this.picks.length };   // MW.1724: faces in pairs
    if (miss && this.cmd === 'curve.join') {   // MW.739: the host's edges and sketch curves count too
      const have = this.picks.length + this.external();
      return have >= miss.n ? null : { ...miss, have };
    }
    return miss;
  }
  /** Surfaces a click should look through: the one already picked, for Trim by a surface or by a solid. */
  get pickSkip() {
    if (this.cmd === 'surface.trimSurface' && this.picks.length) return this.sheetOfPick(this.picks[0]);   // MW.1646: through the whole first sheet
    if (this.cmd === 'surface.trimSolid') return this.picks.length ? this.sheetOfPick(this.picks[0]) : this.N.solid.solids(this.doc).flatMap((b) => b.faces);   // MW.1736: the surface through a solid in front of it, then the solid behind the surface
    if (this.cmd === 'surface.fillet_between' && this.picks.length === 1) return [this.picks[0].id];   // MW.1671
    return this.cmd === 'surface.extend' && this.picks.length === 1 && this.opts.to === 'target' ? this.picks.map((p) => p.id) : null;
  }
  /** MW.1646: the ids of the shown loose surfaces joined edge to edge to a picked one (worked out once per pick). */
  sheetOfPick(pick) {
    if (!this.N.sheet) return [pick.id];
    if (pick.sheet?.doc !== this.doc) {
      const shells = this.N.solid.shells?.(this.doc) || [];
      let loose = this.N.doc.surfaces(this.doc).filter((i) => i.id === pick.id || (!i.hidden && !this.N.solid.solidOf(this.doc, i.id)));
      loose = this.N.sheet.markOpen(loose, shells, { all: this.doc.items });   // MW.1724: opened edges do not join
      const at = loose.findIndex((i) => i.id === pick.id);
      const groups = shells.filter((h) => !h.open?.length).map((h) => loose.map((i, k) => (h.faces.includes(i.id) ? k : -1)).filter((k) => k >= 0));   // MW.1723
      pick.sheet = { doc: this.doc, ids: at < 0 ? [pick.id] : this.N.sheet.joinedTo(loose, at, { groups }).map((k) => loose[k].id) };
    }
    return pick.sheet.ids;
  }
  /** MW.1624: is the command waiting for the thing an edge is to go up to? */
  get wantsTarget() { return this.need()?.kind === 'target'; }
  /** Add a pick; a surface command that wants an edge needs ref.sub = u0|u1|v0|v1, a curve end command start|end. */
  pick(ref) {
    if (!this.cmd || !ref || typeof ref.id !== 'string') return false;
    if (this.cmd === 'sheet.unstitch') {   // MW.1724: one face at a time (never the whole sheet), with the place clicked
      const item = this.N.doc.item(this.doc, ref.id);
      if (!item || item.kind !== 'surface') return false;
      const at = Array.isArray(ref.uv) && ref.uv.length === 2 && ref.uv.every(Number.isFinite) ? this.N.surface.point(item.surface, ...ref.uv) : null;
      this.picks.push(at ? { id: ref.id, at } : { id: ref.id });
      this.onChange('pick'); return true;
    }
    const sl = slots(this.N, this.cmd, this.opts);
    if (this.cmd === 'surface.loft') {   // MW.1633: any number of curve sections; then a surface edge for each end that meets a surface
      const item = this.N.doc.item(this.doc, ref.id);
      if (item && item.kind === 'curve' && this.opts.armCenter) { this.opts.armCenter = false; this.opts.centerline = ref.id; this.lit = null; }   // the centerline, not a section
      else if (item && item.kind === 'curve') {
        if (this.picks.some((p) => !p.sub && p.id === ref.id)) return false;
        this.picks.push({ id: ref.id });
      } else if (item && item.kind === 'surface' && EDGE.test(ref.sub || '') && this.picks.filter((p) => p.sub).length < sl.filter((x) => x.sub).length) this.picks.push({ id: ref.id, sub: ref.sub });
      else return false;
      this.onChange('pick'); return true;
    }
    const net = this.cmd === 'surface.network', more = this.extra();
    const proj = this.cmd === 'curve.project' || this.cmd === 'curve.pull';   // MW.409: after the first curve and surface, more of either kind
    const itx = proj ? this.N.doc.item(this.doc, ref.id) : null;
    const s = sl[this.picks.length] || (proj && itx && (itx.kind === 'curve' || itx.kind === 'surface') ? { kind: itx.kind, sub: null } : null) || (net ? { kind: 'curve', sub: null } : more ? { kind: more, sub: null } : null);   // a network takes more than four curves
    if (!s) return false;
    if (s.kind === 'target') {   // MW.1624: a surface, curve or solid of the set, or what the host hands over ({ target, name })
      if (ref.target) { this.picks.push({ id: ref.id, name: String(ref.name || ''), target: ref.target }); this.onChange('pick'); return true; }
      const SO = this.N.solid, thing = this.N.doc.item(this.doc, ref.id), body = SO.solid(this.doc, ref.id) || (thing && SO.solidOf(this.doc, ref.id));
      if (!thing && !body) return false;
      const first = this.picks[0].id;
      if (ref.id === first || (body && body.faces.includes(first))) return false;
      this.picks.push(body ? { id: body.id, name: body.name || body.id } : { id: thing.id });
      this.onChange('pick');
      return true;
    }
    if (s.kind === 'solid') {   // by the solid's own id, or by one of its faces (a click in the view)
      const SO = this.N.solid, b = SO.solid(this.doc, ref.id) || SO.solidOf(this.doc, ref.id);
      if (!b || this.picks.some((p) => p.id === b.id)) return false;
      this.picks.push({ id: b.id });
      this.onChange('pick');
      return true;
    }
    const it = this.N.doc.item(this.doc, ref.id);
    if (s.kind === 'ring') {   // MW.1538: a surface edge (with the surface) or a loose curve, each once
      if (!it || (it.kind === 'surface' && !EDGE.test(ref.sub || ''))) return false;
      const sub = it.kind === 'surface' ? ref.sub : undefined;
      if (this.picks.some((p) => p.id === ref.id && p.sub === sub)) return false;
      this.picks.push(sub ? { id: ref.id, sub } : { id: ref.id });
      this.onChange('pick');
      return true;
    }
    if (!it || it.kind !== s.kind) return false;
    if (this.cmd === 'surface.trimSolid' && this.N.solid.solidOf(this.doc, it.id)) return false;   // MW.1736: a face of a solid is not what gets cut
    if (s.sub === 'edge' && !EDGE.test(ref.sub || '')) return false;
    if (s.sub === 'end' && !END.test(ref.sub || '')) return false;
    if (SEVERAL.includes(this.cmd)) { if (this.picks.length % 2 === 1 && this.picks.at(-1).id === ref.id) return false; }   // pairs of faces, one pair per edge: a face may be in several pairs, never twice in one
    else if (!s.sub && this.picks.some((p) => p.id === ref.id)) return this.pickOneFace(ref.id);   // the same curve twice is never meant
    const sheet = it.kind === 'surface' && !s.sub && this.extra() === 'surface' ? this.N.solid?.shellWith(this.doc, it.id) : null;   // MW.1723
    if (sheet) {
      for (const id of sheet.faces) if (!this.picks.some((p) => p.id === id)) this.picks.push({ id, sheet_of: sheet.id });
      this.onChange('pick'); return true;
    }
    // Trim by a surface needs the side: where the surface was clicked. Only the second may come without (Trim both off).
    const at = (this.cmd === 'surface.trimSurface' || this.cmd === 'surface.fillet_between') && Array.isArray(ref.uv) && ref.uv.length === 2 && ref.uv.every(Number.isFinite) ? [ref.uv[0], ref.uv[1]] : null;
    if (this.cmd === 'surface.trimSurface' && !at && (this.picks.length === 0 || this.opts.both)) return false;
    this.picks.push(s.sub ? { id: ref.id, sub: ref.sub } : proj ? { id: ref.id, kind: it.kind } : at ? { id: ref.id, uv: at } : { id: ref.id });
    if (it.fill && !s.sub && s.kind === 'surface' && this.extra() === 'surface') {   // MW.1538: picking one face of a fill picks them all
      for (const id of this.N.doc.fillSet(this.doc, it.id)) if (!this.picks.some((p) => p.id === id)) this.picks.push({ id });
    }
    if (this.cmd === 'curve.offsetSurface' && this.picks.length === 1 && it.on && this.N.doc.item(this.doc, it.on.surface)) this.picks.push({ id: it.on.surface });   // MW.755: the curve knows its surface
    this.onChange('pick');
    return true;
  }
  /** MW.1723: a second pick of a face of a picked sheet: that face alone instead of the whole sheet. */
  pickOneFace(id) {
    const hit = this.picks.find((p) => p.id === id && p.sheet_of);
    if (!hit) return false;
    this.picks = this.picks.filter((p) => p.sheet_of !== hit.sheet_of);
    this.picks.push({ id }); this.onChange('pick'); return true;
  }
  unpick() {   // MW.1723: a sheet picked as one is put back as one
    const last = this.picks.at(-1);
    if (!last) return;
    this.picks = last.sheet_of ? this.picks.filter((p) => p.sheet_of !== last.sheet_of) : this.picks.slice(0, -1);
    this.onChange('pick');
  }
  /** Loft's centerline: 'pick' waits for the next curve click (again: stops waiting), '' or null clears it. */
  setLoftCenter(value) {
    if (this.cmd !== 'surface.loft') return { key: 'nurbs.ui.err.option' };
    if (value === 'pick') this.opts.armCenter = !this.opts.armCenter;
    else { this.opts.armCenter = false; this.opts.centerline = value && this.N.doc.item(this.doc, value)?.kind === 'curve' ? value : null; }
    this.lit = null;
    this.onChange('pick'); return null;
  }
  /** MW.1633: Loft's point section: key point ('x, y, z' or [x, y, z] mm, '' = none), pointAt start|end, tip sharp|rounded, fullness. */
  setLoftPoint(key, value) {
    if (this.cmd !== 'surface.loft') return { key: 'nurbs.ui.err.option' };
    let v = value;
    if (key === 'point') {
      if (Array.isArray(value)) v = value.slice();
      else {
        const s = String(value ?? '').trim();
        v = s ? s.split(/[\s,;]+/).map(Number) : null;
      }
      if (v && !(v.length === 3 && v.every(Number.isFinite))) return { key: 'nurbs.ui.err.points' };
    } else if (key === 'pointAt') { if (v !== 'start' && v !== 'end') return { key: 'nurbs.ui.err.option' }; }
    else if (key === 'tip') { if (v !== 'sharp' && v !== 'rounded') return { key: 'nurbs.ui.err.option' }; }
    else if (key === 'fullness') { const r = readNumber(value); if (r.error) return r.error; v = r.v; if (!(v > 0 && v <= 100)) return { key: 'nurbs.ui.err.number' }; }
    else return { key: 'nurbs.ui.err.option' };
    if ((key === 'point' && !v !== !this.opts.point) || key === 'pointAt') this.picks = this.picks.filter((p) => !p.sub);   // the edge slots change
    this.opts[key] = v;
    this.onChange('pick'); return null;
  }
  setPoints(pts) {
    this.points = Array.isArray(pts) ? pts.filter((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)).map((p) => p.slice()) : null;
    this.onChange('pick');
  }
  fields() {
    if (!this.cmd) return [];
    // MW.259: Rebuild curve shows the field its method uses
    const unused = this.cmd === 'curve.rebuild' ? (this.opts.method === 'tolerance' ? 'count' : 'tol') : null;
    const hideRs = (name) => this.cmd === 'surface.rebuild' && this.opts.method === 'tolerance' && (name === 'nu' || name === 'nv' || name === 'by');   // MW.1035: Fewest within tolerance has no size to give
    // MW.408: Loft shows a direction only for Along a direction, a strength only when the end is not Free
    // MW.1633: the point boxes are the panel's own block, and the end that is a point takes no end condition
    const hidePoint = (name) => this.cmd === 'surface.loft' && (['point', 'pointAt', 'tip', 'fullness', 'centerline', 'armCenter'].includes(name) || (!!this.opts.point && name.startsWith(this.opts.pointAt) && /^(start|end)(Kind|Dir|Strength)$/.test(name)));
    const hide = (name) => hidePoint(name) || this.cmd === 'surface.loft' && /^(start|end)(Dir|Strength)$/.test(name)
      && (name.endsWith('Dir') ? this.opts[name.slice(0, -3) + 'Kind'] !== 'direction' : (this.opts[name.slice(0, -8) + 'Kind'] || 'free') === 'free');
    const fil = 'size' in this.opts;   // MW.413: the Size choice decides which boxes show; the point list has its own rows
    const hideSize = (name) => (name === 'chain' || name === 'joints') || fil && (name === 'points' || (name === 'law' && this.opts.size !== 'points') || (name === 'width' && this.opts.size !== 'width') || ((name === 'radius2' || name === 'radius') && this.opts.size === 'width') || (name === 'perEdge'));
    const several = SEVERAL.includes(this.cmd);   // MW.1330: the corners and per-edge numbers have their own rows
    const hideRho = (name) => (name === 'rho' && 'section' in this.opts && this.opts.section !== 'conic') || (name === 'weight' && 'section' in this.opts && this.opts.section !== 'tangent');   // MW.410: the rho box belongs to Conic; MW.1525: the weight box to Tangent
    const hideDir = (name) => (this.cmd === 'curve.project' && name === 'dir' && this.opts.along !== 'typed') || (this.cmd === 'curve.join' && name === 'smoothTol' && !this.opts.smooth)   // MW.409, MW.739
      || (name === 'reach' && this.opts.extent !== 'beyond')   // MW.1731: the reach belongs to Carried on past the border
      || (this.cmd === 'curve.onSurface' && (name === 'curve' || (this.opts.closed && /^(start|end)(To|Match)$/.test(name)) || (/^(start|end)Match$/.test(name) && !this.opts[name.slice(0, -5) + 'To'])));   // MW.755
    if (this.cmd === 'curve.formula') return Object.entries(this.opts).filter(([name]) => name !== 'curve' && name !== 'name').map(([name, value]) => ({ name, kind: FORMULA_TEXT.includes(name) ? 'text' : 'number', value }));   // MW.424
    const hideEdge4 = (name) => this.cmd === 'surface.coons' && name === 'continuity4' && this.picks.length === 3;   // MW.1258: a triangle has three edges to set
    const hideSym = (name) => this.cmd === 'solid.thicken' && this.opts.symmetric && (name === 'second' || name === 'flip');   // MW.771: Symmetric uses neither
    const hideFlat = (name) => this.cmd === 'surface.fromNet' && this.opts.source !== 'flat' && ['nu', 'nv', 'sizeU', 'sizeV'].includes(name);   // MW.1367
    const upTo = this.opts.to === 'target';   // MW.1624
    const hideExt = (name) => this.cmd === 'surface.extend' && (name === 'tol' || (this.opts.kind !== 'straight' && ['angle', 'lengthEnd', 'vary'].includes(name))   // MW.1368
      || (upTo ? ['length', 'lengthEnd', 'vary'].includes(name) || (name === 'planeAt' && this.opts.against === 'pick') : ['against', 'planeAt'].includes(name)));
    if (this.cmd === 'surface.fill_hole') {   // MW.1538: one match per picked edge (Position only on a loose curve), then the height
      const edges = this.picks.slice(0, 8).map((p, i) => ({ name: 'continuity' + (i + 1), kind: 'continuity', value: p.sub ? this.opts['continuity' + (i + 1)] : 'G0', edge: i + 1 }));
      return [...edges, { name: 'height', kind: 'height', value: this.opts.height }];
    }
    return Object.entries(this.opts).filter(([name]) => !hideExt(name) && !hideFlat(name) && !(several && (name === 'setbacks' || name === 'perEdge')) && name !== unused && !hideEdge4(name) && !hideRs(name) && !hideSym(name) && !hide(name) && !hideDir(name) && !hideRho(name) && !hideSize(name)).map(([name, value]) => ({ name, kind: name === 'profiles' ? 'int' : fieldKind(name, this.N.tools.COMMANDS[this.cmd].options[name] ?? value), value }));
  }
  /** MW.413: the radius points of a fillet, as rows { t (0–1 along the edge), radius }; the list is kept in order. */
  addPoint() {
    if (!this.cmd || !('size' in this.opts)) return { key: 'nurbs.ui.err.option' };
    const ts = [0, ...this.opts.points.map((q) => q.t), 1].sort((a, b) => a - b);
    if (this.opts.points.length >= 30) return { key: 'nurbs.ui.err.point_many' };
    let best = 0, at = 0.5;
    for (let i = 0; i < ts.length - 1; i++) if (ts[i + 1] - ts[i] > best) { best = ts[i + 1] - ts[i]; at = (ts[i] + ts[i + 1]) / 2; }
    this.opts.points = [...this.opts.points, { t: Math.round(at * 1e6) / 1e6, radius: this.opts.radius }].sort((a, b) => a.t - b.t);
    this.onChange('pick'); return null;
  }
  removePoint(i) { if (this.cmd && this.opts.points && this.opts.points[i]) { this.opts.points = this.opts.points.filter((_, k) => k !== i); this.onChange('pick'); } }
  // ---- MW.1137: a run of edges that flow into each other: one setting along it, a radius at each joint
  /** The picked edges as { a, b } face pairs of one solid (null when there are fewer than two or the faces are not of one solid). */
  _edgePairs() {
    if (this.cmd !== 'solid.fillet_edges' || this.picks.length < 4 || this.picks.length % 2) return null;
    const sa = this.N.solid.solidOf(this.doc, this.picks[0].id);
    if (!sa) return null;
    const out = [];
    for (let i = 0; i < this.picks.length; i += 2) out.push({ a: this.picks[i].id, b: this.picks[i + 1].id });
    return { solid: sa.id, edges: out };
  }
  /** { run, closed, length, edges, tangent, joints: [{ at, t, angle }] } for the picked edges ({ run: false } when they are not one run). */
  runState() {
    const e = this._edgePairs();
    if (!e) return { run: false };
    const key = e.edges.map((x) => x.a + '/' + x.b).join('|');
    if (this._run && this._run.doc === this.doc && this._run.key === key) return this._run.state;
    const state = this.N.blend.chainCheck(this.doc, e.solid, e.edges);
    this._run = { doc: this.doc, key, state };
    return state;
  }
  /** The tick One setting along the chain as the person sees it: what they set, else on when the edges are a tangent run. */
  chainTick() {
    const st = this.runState();
    if (!st.run) return false;
    return this.opts.chain === true || this.opts.chain === false ? this.opts.chain : !!st.tangent;
  }
  setChain(on) { if (this.cmd === 'solid.fillet_edges') { this.opts.chain = !!on; this.opts.points = (this.opts.points || []).filter((q) => !Number.isInteger(q.joint)); this.onChange('pick'); } }
  /** A radius at each joint: one row for each joint of the run (a run that closes: from its start; an open run: its inner joints), at the radius above. */
  jointRows() {
    const st = this.runState();
    if (!this.chainTick() || !st.run) return { key: 'nurbs.ui.err.chain_none' };
    const rows = st.joints.filter((j) => st.closed || (j.at > 0 && j.at < st.edges)).map((j) => ({ t: Math.round(j.t * 1e6) / 1e6, radius: this.opts.radius, joint: j.at }));
    if (!rows.length) return { key: 'nurbs.ui.err.chain_none' };
    this.opts.size = 'points';
    this.opts.points = [...(this.opts.points || []).filter((q) => !Number.isInteger(q.joint) && !rows.some((r) => r.t === q.t)), ...rows].sort((a, b) => a.t - b.t);
    this.onChange('pick'); return null;
  }
  /** field 'percent' (0–100 along the edge) or 'radius' of row i, from the text typed. */
  setPoint(i, field, text) {
    const q = this.opts.points && this.opts.points[i];
    if (!q) return { key: 'nurbs.ui.err.option' };
    const { v, error } = readNumber(text);
    if (error) return error;
    const next = { ...q };
    if (field === 'percent') { if (v < 0 || v > 100) return { key: 'nurbs.ui.err.range', vars: { min: 0, max: 100 } }; next.t = v / 100; delete next.joint; }
    else { if (v < 0 || v > 1e6) return { key: 'nurbs.ui.err.range', vars: { min: 0, max: 1e6 } }; next.radius = v; }
    if (next.radius === 0 && next.t !== 0 && next.t !== 1) return { key: 'nurbs.ui.err.point_zero' };
    if (this.opts.points.some((o, k) => k !== i && o.t === next.t)) return { key: 'nurbs.ui.err.point_twice' };
    this.opts.points = this.opts.points.map((o, k) => (k === i ? next : o)).sort((a, b) => a.t - b.t);
    this.onChange('pick'); return null;
  }
  // ---- MW.1330: the corners where three of the picked edges meet: As it is, or set back by a distance for each edge
  cornerList() {
    if (!SEVERAL.includes(this.cmd) || this.picks.length < 6 || this.picks.length % 2) return [];
    const sa = this.N.solid.solidOf(this.doc, this.picks[0].id);
    if (!sa) return [];
    const chamfer = this.cmd === 'solid.chamfer_edges', radius = chamfer ? this.opts.distance : this.opts.radius;
    const edges = [];
    for (let i = 0; i + 1 < this.picks.length; i += 2) {
      const a = this.picks[i].id, b = this.picks[i + 1].id, own = this.edgeRadius[pairKey(a, b)];
      edges.push({ a, b, radius: own > 0 ? own : radius });
    }
    const key = JSON.stringify(edges) + chamfer;
    if (!(this._corners && this._corners.doc === this.doc && this._corners.key === key)) {
      let found = [];
      try { found = this.N.blend.setbackCorners(this.doc, sa.id, edges, { radius, chamfer }).corners; } catch { found = []; }
      // in a steady order: by place (z, y, x), so Corner 1 stays Corner 1
      found = found.filter((c) => c.why !== 'two').sort((p, q) => p.point[2] - q.point[2] || p.point[1] - q.point[1] || p.point[0] - q.point[0]);
      this._corners = { doc: this.doc, key, found };
    }
    const nameOf = (id) => this.N.doc.item(this.doc, id)?.name || id;
    return this._corners.found.map((c) => {
      const set = this.cornerSet[c.key] || { on: false, distance: '', each: {} };
      return { key: c.key, point: c.point, faces: c.faces, why: c.why, angle: c.angle, on: !!set.on, distance: set.distance, open: !!set.open,
        edges: c.edges.map((e) => ({ key: pairKey(e.a, e.b), name: nameOf(e.a) + ' / ' + nameOf(e.b), radius: e.r, own: this.edgeRadius[pairKey(e.a, e.b)] || '', each: set.each[pairKey(e.a, e.b)] ?? '', least: e.least, def: e.def })) };
    });
  }
  /** field: 'on' | 'open' | 'distance' | 'each' (pair) | 'radius' (pair). Text as typed; empty = the default. */
  setCorner(key, field, text, pair = null) {
    if (!SEVERAL.includes(this.cmd)) return { key: 'nurbs.ui.err.option' };
    const set = this.cornerSet[key] || (this.cornerSet[key] = { on: false, distance: '', each: {} });
    if (field === 'on') set.on = !!text;
    else if (field === 'open') { set.open = !!text; return null; }
    else {
      const { v, error } = String(text ?? '').trim() === '' ? { v: '' } : readNumber(text);
      if (error) return error;
      if (field === 'radius') {
        if (v !== '' && (v < 0.001 || v > 1e6)) return { key: 'nurbs.ui.err.range', vars: { min: 0.001, max: 1e6 } };
        if (v === '') delete this.edgeRadius[pair]; else this.edgeRadius[pair] = v;
      } else {
        if (v !== '' && (v < 0 || v > 1e6)) return { key: 'nurbs.ui.err.range', vars: { min: 0, max: 1e6 } };
        if (field === 'distance') set.distance = v; else if (v === '') delete set.each[pair]; else set.each[pair] = v;
      }
    }
    this.onChange('pick'); return null;
  }
  /** The corner the person points at is marked in the view (draw only). */
  hoverCorner(point) {
    if (String(point) === String(this.hover)) return;
    this.hover = point ? point.slice() : null; this.onChange('focus');
  }
  /** MW.413: where the radius points lie on the picked edge(s), for the view to draw ([[x, y, z] mm]; empty when there is nothing to show). */
  marks() {
    // MW.1671: the two arrows of Fillet between surfaces (the ball's side of each picked surface)
    if (this.cmd === 'surface.fillet_between') {
      const its = this.picks.map((p) => this.N.doc.item(this.doc, p.id));
      if (!this.N.filletsheet || its.length < 2 || !its[0] || !its[1]) return [];
      const list = [];
      try { list.arrows = this.N.filletsheet.ballSides(its[0], its[1], { pickA: this.picks[0].uv, pickB: this.picks[1].uv, flipA: this.opts.flipA, flipB: this.opts.flipB }).arrows; } catch { /* a surface that went away */ }
      return list;
    }
    // MW.1390: after Surface from points, the point furthest from the surface stays lit until the set changes or a command starts
    if ((!this.cmd || this.lit?.refusal) && this.lit && this.lit.doc === this.doc) { const list = [this.lit.point]; list.over = true; return list; }
    if (this.cmd && SEVERAL.includes(this.cmd) && this.hover) return [this.hover];
    if (!this.cmd || !('size' in this.opts) || this.opts.size !== 'points' || this.picks.length < 2) return [];
    const ts = this.opts.points.map((q) => q.t), out = [];
    const run = this.chainTick() ? this._edgePairs() : null;
    const key = this.picks.map((p) => p.id).join('|') + '#' + ts.join(',') + (run ? '#run' : '');
    if (this._marks && this._marks.doc === this.doc && this._marks.key === key) return this._marks.list;
    if (run) {   // MW.1137: the places are fractions of the whole run
      const m = this.N.blend.chainMarks(this.doc, run.solid, run.edges, ts) || [];
      this._marks = { doc: this.doc, key, list: m };
      return m;
    }
    for (let i = 0; i + 1 < this.picks.length; i += 2) {
      const sa = this.N.solid.solidOf(this.doc, this.picks[i].id);
      if (!sa) continue;
      const m = this.N.blend.edgeMarks(this.doc, sa.id, this.picks[i].id, this.picks[i + 1].id, ts);
      if (m) out.push(...m);
    }
    this._marks = { doc: this.doc, key, list: out };
    return out;
  }
  /** MW.545: exchange the reach on the first face (radius) and the second distance. The picked faces keep their order, so only the two numbers move. */
  swapSides() {
    if (!this.cmd || !('distance2' in this.opts) || !(this.opts.distance2 > 0)) return { key: 'nurbs.ui.err.swap_none' };
    const r = this.opts.radius;
    this.opts.radius = this.opts.distance2; this.opts.distance2 = r;
    this.onChange('pick'); return null;
  }
  /** MW.545: the box that has focus (null for none); the view then tints the face its number belongs to. Draw only: the panel keeps its field. */
  setFocus(name) {
    const f = name === 'radius' || name === 'distance2' || /^continuity[1-4]$/.test(name || '') ? name : null;
    if (f === this.focusField) return;
    this.focusField = f; this.onChange('focus');
  }
  /** MW.545: [{ id, text }]: the face each focused number belongs to (the first face of every picked pair has the radius, the second the second distance). */
  sides() {
    if (!this.cmd) {   // MW.1723: the faces of the sheet chosen in the list
      const h = this.sel ? this.N.solid?.shell(this.doc, this.sel) : null;
      return h ? h.faces.filter((id) => !this.doc.items.find((i) => i.id === id)?.hidden).map((id) => ({ id, text: '' })) : [];
    }
    const f = this.focusField;
    if (f && /^continuity[1-4]$/.test(f)) {   // MW.348: Patch: the picked curve whose edge the focused box sets is drawn bold
      const pk = this.picks[Number(f.slice(-1)) - 1];
      if (this.cmd === 'surface.sweep1' || this.cmd === 'surface.sweep2') {   // MW.1379: the rail the focused box is about (pick 0 is the profile)
        const rail = this.picks[Number(f.slice(-1))];
        return rail ? [{ id: rail.id, text: this.opts[f], curve: true }] : [];
      }
      return this.cmd === 'surface.coons' && pk ? [{ id: pk.id, text: this.opts[f], curve: true }] : [];
    }
    if (!f || !this.cmd || !('distance2' in this.opts) || this.picks.length < 2) return [];
    const out = [], v = f === 'radius' ? this.opts.radius : this.opts.distance2;
    for (let i = 0; i + 1 < this.picks.length; i += 2) out.push({ id: this.picks[f === 'radius' ? i : i + 1].id, text: String(Math.round(v * 1e6) / 1e6) });
    return out;
  }
  /** One option from the text in its field (numbers in mm, angles in degrees, a share 0–1 for `at`). */
  continuityChoices(name) {
    if (this.cmd === 'surface.fill_hole') { const p = this.picks[Number(name.slice(10)) - 1]; if (p && !p.sub) return ['G0']; }   // MW.1538
    return continuityChoices(this.cmd, name);
  }
  setOption(name, text) {
    if (!this.cmd || !(name in this.opts)) return { key: 'nurbs.ui.err.option' };
    const kind = name === 'profiles' ? 'int' : fieldKind(name, this.N.tools.COMMANDS[this.cmd].options[name] ?? this.opts[name]);
    const s = String(text ?? '').trim();
    if (this.cmd === 'surface.fill_hole' && name === 'height') {   // MW.1538: any finite height, up or down
      const { v, error } = readNumber(s);
      if (error) return error;
      if (!s || Math.abs(v) > 1e6) return { key: 'nurbs.ui.err.number' };
      this.opts.height = v; this.onChange('pick'); return null;
    }
    let v;
    if (this.cmd === 'curve.formula' && FORMULA_TEXT.includes(name)) { if (s.length > 2000) return { key: 'nurbs.ui.err.option' }; this.opts[name] = s; return null; }   // MW.424: the library reads and words the text
    if (kind === 'continuity') { if (!this.continuityChoices(name).includes(s)) return { key: 'nurbs.ui.err.continuity' }; v = s; if (this.cmd === 'surface.fill_hole') { this.opts[name] = v; this.onChange('pick'); return null; } }
    else if (kind === 'along') { if (!ALONG.includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; this.opts.along = s; this.onChange('pick'); return null; }   // MW.409: the typed vector shows only for Typed
    else if (kind === 'netsrc') {   // MW.1367
      if (!['curves', 'table', 'flat'].includes(s)) return { key: 'nurbs.ui.err.option' };
      this.opts.source = s; this.picks = []; this.onChange('pick'); return null;
    }
    else if (kind === 'netpts') { if (!['control', 'surface'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }
    else if (kind === 'extent') { if (!EXTENTS.includes(s)) return { key: 'nurbs.ui.err.option' }; this.opts.extent = s; this.onChange('pick'); return null; }   // MW.1731: the reach shows only for beyond
    else if (kind === 'frame') { if (!['rmf', 'fixed'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }
    else if (kind === 'dir') { if (!(this.cmd === 'surface.isocurve' ? ['u', 'v', 'both'] : ['u', 'v']).includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }
    else if (kind === 'endkind') {   // MW.408
      if (!LOFT_KINDS.includes(s)) return { key: 'nurbs.ui.err.option' };
      v = s;
      this.picks = this.picks.filter((p) => !p.sub);   // the edges asked for belong to the old choice; every section stays (MW.1713: it was the first two)
    }
    else if (kind === 'section') {   // MW.410
      if (!['circular', 'conic', 'curvature', 'tangent'].includes(s)) return { key: 'nurbs.ui.err.option' };
      if (s === 'circular' && this.opts.distance2 > 0) return { key: 'nurbs.ui.err.section_two' };
      v = s;
    }
    else if (kind === 'size') {   // MW.413
      if (!['radius', 'points', 'width'].includes(s)) return { key: 'nurbs.ui.err.option' };
      if (s === 'points' && !(this.opts.points || []).length) this.opts.points = [{ t: 0.5, radius: Math.round(this.opts.radius * 2 * 1e4) / 1e4 }];
      if (s === 'width' && !(this.opts.width > 0)) this.opts.width = Math.round(this.opts.radius * 1.5 * 1e4) / 1e4;
      this.opts.size = s; this.onChange('pick'); return null;
    }
    else if (kind === 'fbtrim') { if (!['both', 'a', 'b', 'none'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }   // MW.1671
    else if (kind === 'trimkeep') { if (!['inside', 'outside'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }   // MW.1736
    else if (kind === 'law') { if (!['smooth', 'linear'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }
    else if (kind === 'extkind') { if (!['natural', 'straight'].includes(s)) return { key: 'nurbs.ui.err.option' }; this.opts[name] = s; this.onChange('pick'); return null; }   // MW.1368: the other fields show only for Straight on
    else if (kind === 'extto' || kind === 'extagainst') {   // MW.1624: another choice, so another thing to pick
      if (!(kind === 'extto' ? ['length', 'target'] : ['pick', 'x', 'y', 'z']).includes(s)) return { key: 'nurbs.ui.err.option' };
      this.opts[name] = s; this.picks.length = Math.min(this.picks.length, 1); this.onChange('pick'); return null;
    }
    else if (kind === 'extvary') { if (!['linear', 'smooth'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }
    else if (kind === 'optnum') { const r = s === '' ? { v: '' } : readNumber(s); if (r.error) return r.error; v = r.v; }
    else if (kind === 'sizeby') { if (!['points', 'spans'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }   // MW.1035
    else if (kind === 'method') { if (!['count', 'tolerance'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }   // MW.259
    else if (kind === 'match') { if (!['param', 'length'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }   // DC.131
    else if (kind === 'endpick') { if (s && !/^[A-Za-z0-9_.-]{1,64}\.(start|end)$/.test(s)) return { key: 'nurbs.ui.err.option' }; v = s; }   // MW.755
    else if (kind === 'endmatch') { if (!['G0', 'G1', 'G2'].includes(s)) return { key: 'nurbs.ui.err.option' }; v = s; }
    else if (kind === 'bool') v = s === 'true' || s === '1' || s === 'on';
    else if (kind === 'vec3' || kind === 'pair') {
      const parts = s.split(/[\s,;]+/).filter(Boolean).map((x) => readNumber(x).v ?? NaN);   // "0, 0, 10" or "0 0 10" (a decimal point, never a comma, inside a vector)
      const n = kind === 'vec3' ? 3 : 2;
      if (parts.length !== n || parts.some(Number.isNaN)) return { key: kind === 'vec3' ? 'nurbs.ui.err.vec3' : 'nurbs.ui.err.pair' };
      v = parts;
    } else {
      const r = readNumber(s);
      if (r.error) return r.error;
      v = r.v;
      if (kind === 'int' && !Number.isInteger(v)) return { key: 'nurbs.ui.err.whole' };
      const lim = name === 'profiles' ? [2, 1000] : this.cmd === 'surface.rebuild' && name === 'tol' ? [0, 1000] : this.cmd === 'surface.rebuild' && (name === 'nu' || name === 'nv') ? [1, 1000] : this.cmd === 'surface.isocurve' && name === 'count' ? [1, 64] : this.cmd === 'curve.path' && name === 'radius' ? [0, 1e6] : this.cmd === 'surface.fromNet' && (name === 'sizeU' || name === 'sizeV') ? [0.001, 1e6] : this.cmd === 'surface.fromNet' && (name === 'degU' || name === 'degV') ? [1, 15] : LIMITS[name];
      if (lim && (v < lim[0] || v > lim[1])) return { key: 'nurbs.ui.err.range', vars: { min: lim[0], max: lim[1] } };
      if (name === 'distance' && v === 0) return { key: 'nurbs.ui.err.zero' };
    }
    this.opts[name] = v;
    if (name === 'distance2' && v > 0 && this.opts.section === 'circular') this.opts.section = 'conic';   // two distances have no circular round
    if (kind === 'section' || name === 'distance2' || kind === 'method' || kind === 'sizeby' || kind === 'endkind' || /^(start|end)Strength$/.test(name) || name === 'smooth' || name === 'symmetric' || (this.cmd === 'curve.onSurface' && name !== 'tol')) this.onChange('pick');   // other fields show
    if (this.cmd === 'surface.fillet_between' && (name === 'flipA' || name === 'flipB')) this.onChange('pick');   // MW.1671: the arrow turns
    if (this.cmd === 'surface.trimSurface' && name === 'both') { if (v && this.picks[1] && !this.picks[1].uv) this.picks.length = 1; this.onChange('pick'); }   // the second click's side matters only with Trim both
    return null;
  }
  push(doc, label) {
    this.past.push({ doc: this.doc, label });
    if (this.past.length > MAX_HISTORY) this.past.shift();
    this.future = [];
    this.doc = doc;
    this.onChange('doc', label);
  }
  /** Run the collected command: one history step. Errors from cc-nurbs come back as { key, vars }, nothing changes. */
  run(label = '') {
    if (!this.cmd) return { ok: false, error: { key: 'nurbs.ui.err.no_command' } };
    const miss = this.need();
    if (miss) return { ok: false, error: { key: 'nurbs.ui.need.' + miss.kind, vars: { n: miss.n, have: miss.have } } };
    const args = argsFor(this.cmd, this.picks, this.opts);
    if (this.cmd === 'surface.fromNet' && this.opts.source === 'table') args.table = this.netText || '';   // MW.1367
    if (this.points) args.points = this.points;
    if (this.cmd === 'solid.fillet_edges') {   // MW.1137: the run: its joints' rows become joints, the tick says whether the edges are one run
      const on = this.chainTick();
      args.chain = on;
      const pts = Array.isArray(args.points) ? args.points : [];
      if (on) {
        const js = pts.filter((q) => Number.isInteger(q.joint));
        if (js.length) args.joints = js.map((q) => ({ at: q.joint, radius: q.radius }));
        if (pts.length) args.points = pts.filter((q) => !Number.isInteger(q.joint)).map((q) => ({ t: q.t, radius: q.radius }));
        if (args.points && !args.points.length) delete args.points;
      } else if (pts.length) args.points = pts.map((q) => ({ t: q.t, radius: q.radius }));
    }
    if (SEVERAL.includes(this.cmd)) {   // MW.1330: the edges' own radii and the corners set back
      const own = Object.keys(this.edgeRadius).length;
      if (own) {
        args.perEdge = [];
        for (let i = 0; i + 1 < this.picks.length; i += 2) {
          const r = this.edgeRadius[pairKey(this.picks[i].id, this.picks[i + 1].id)], pe = Array.isArray(this.opts.perEdge) ? this.opts.perEdge[i / 2] : null;
          args.perEdge.push(r > 0 ? { ...(pe || {}), radius: r } : pe || null);
        }
      }
      const on = this.cornerList().filter((c) => c.on && !c.why);
      if (on.length) {
        args.setbacks = on.map((c) => ({ faces: c.faces, distance: c.distance === '' ? null : c.distance, each: Object.fromEntries(c.edges.filter((e) => e.each !== '').map((e) => [e.key, e.each])) }));
        if ('chain' in args) args.chain = false;
      }
    }
    if (this.cmd === 'curve.onSurface') { if (!this.onSurf) return { ok: false, error: { key: 'nurbs.ui.need.on_surface', vars: {} } }; Object.assign(args, this.onSurf); if (args.closed) { args.startTo = ''; args.endTo = ''; } }   // MW.755
    let r;
    try { r = this.N.tools.run(this.doc, this.cmd, args, this.env); } catch (e) {
      if (e && typeof e.code === 'string') {
        // a refusal that has a place (the corner or the tight bend of a loft's centerline) is marked there
        if (e.code.startsWith('nurbs.err.center_') && e.vars && Number.isFinite(e.vars.x)) { this.lit = { doc: this.doc, point: [e.vars.x, e.vars.y, e.vars.z], refusal: true }; this.onChange('focus'); }
        if (this.cmd === 'solid.make' && e.code === 'nurbs.err.solid_open') return { ok: false, error: { key: 'nurbs.err.make_open', vars: e.vars || {} } };   // MW.1723: Stitch can keep them as a sheet
        return { ok: false, error: { key: e.code, vars: e.vars || {} } };
      }
      return { ok: false, error: { key: 'nurbs.ui.err.failed', vars: { error: String(e && e.message || e) } } };
    }
    const cmd = this.cmd;
    this.sel = null;
    this.lit = r.report && r.report.scatter ? { doc: r.doc, point: r.report.scatter.furthest.slice() } : null;   // MW.1390
    if (!(cmd === 'surface.trimSolid' && r.doc === this.doc)) this.push(r.doc, label || cmd);   // MW.1736: nothing cut, so no step and Redo stays
    this.cmd = null; this.picks = []; this.points = null; this.onSurf = null; this.opts = {};
    this.onChange('cmd');
    return { ok: true, cmd, ids: r.ids, report: r.report, problems: r.problems };
  }
  /** MW.1538: Fill hole as it would come out, nothing kept: { doc, report } | { error: { key, vars } }. */
  previewFill() {
    try {
      const r = this.N.tools.run(this.doc, 'surface.fill_hole', argsFor('surface.fill_hole', this.picks, this.opts), this.env);
      return { doc: r.doc, report: r.report.fill };
    } catch (e) { return { error: { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } } }; }
  }
  /** MW.1538: the shown surfaces that close made one solid: one history step. */
  joinFill(ids, label = 'solid.make') {
    let doc;
    try { doc = this.N.tools.joinSet(this.doc, ids); } catch (e) { return { ok: false, error: { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } } }; }
    this.push(doc, label);
    return { ok: true };
  }
  /** A fix from Problems ("Match"): surface.match with the problem's own arguments. */
  match({ a, edgeA, b, edgeB, want }, label = 'surface.match') {
    let r;
    try { r = this.N.tools.run(this.doc, 'surface.match', { surface: a, edge: edgeA, target: b, targetEdge: edgeB, continuity: want }); } catch (e) {
      return { ok: false, error: { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || {} } };
    }
    this.push(r.doc, label);
    return { ok: true, report: r.report };
  }
  /** MW.1258: change the crown of a surface made by Patch: the patch is made again from its curves. → { ok, report } | { ok: false, error } */
  setCrown(id, text, label = 'surface.coons') {
    const { v, error } = readNumber(text);
    if (error || !String(text ?? '').trim()) return { ok: false, error: error || { key: 'nurbs.ui.err.number' } };
    let r;
    try { r = this.N.tools.run(this.doc, 'surface.coons', { surface: id, crown: v }); } catch (e) {
      return { ok: false, error: { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } } };
    }
    this.push(r.doc, label);
    return { ok: true, report: r.report };
  }
  remove(id, label = 'remove') {   // MW.1538: the faces of one fill go together, in one step
    if (!this.N.doc.item(this.doc, id)) return false;
    this.push(this.N.doc.fillSet(this.doc, id).reduce((d, x) => this.N.doc.remove(d, x), this.doc), label); return true;
  }
  rename(id, name, label = 'rename') {
    if (!this.N.doc.item(this.doc, id)) return false;
    const clean = this.N.doc.cleanDoc({ ...this.doc, items: this.doc.items.map((i) => (i.id === id ? { ...i, name: String(name ?? '') } : i)) });
    this.push(clean, label); return true;
  }
  setHidden(id, on, label = 'hide') {
    if (!this.N.doc.item(this.doc, id)) return false;
    this.push({ ...this.doc, items: this.doc.items.map((i) => { if (i.id !== id) return i; const c = { ...i }; if (on) c.hidden = true; else delete c.hidden; return c; }) }, label);
    return true;
  }
  // ---- MW.1723: a stitched sheet acted on as one
  select(id) { this.sel = this.sel === id ? null : id; this.onChange('focus'); }
  renameSheet(id, name, label = 'rename') {
    if (!this.N.solid.shell(this.doc, id)) return false;
    this.push(this.N.doc.cleanDoc({ ...this.doc, shells: this.doc.shells.map((h) => (h.id === id ? { ...h, name: String(name ?? '') } : h)) }), label); return true;
  }
  hideSheet(id, on, label = 'hide') {
    const h = this.N.solid.shell(this.doc, id);
    if (!h) return false;
    this.push({ ...this.doc, items: this.doc.items.map((i) => { if (!h.faces.includes(i.id)) return i; const c = { ...i }; if (on) c.hidden = true; else delete c.hidden; return c; }) }, label);
    return true;
  }
  /** Every face moved by [x, y, z] mm: trims lie on their surfaces and follow. */
  moveSheet(id, by, label = 'move') {
    const h = this.N.solid.shell(this.doc, id);
    if (!h || !Array.isArray(by) || by.length !== 3 || !by.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6) || !by.some((x) => x)) return false;
    let d = this.doc;
    for (const f of h.faces) {
      const s = this.N.doc.item(d, f).surface;
      d = this.N.doc.replace(d, f, { ...s, cvs: s.cvs.map((row) => row.map((p) => [p[0] + by[0], p[1] + by[1], p[2] + by[2]])) });
    }
    this.push(d, label); return true;
  }
  removeSheet(id, { faces = false } = {}, label = 'remove') {
    if (!this.N.solid.shell(this.doc, id)) return false;
    this.sel = null;
    this.push(this.N.solid.removeShell(this.doc, id, { faces }), label); return true;
  }
  /** A closed sheet made a solid, as Solid from surfaces would make it. → { ok, report } | { ok: false, error } */
  makeSolid(id, label = 'solid.make') {
    const h = this.N.solid.shell(this.doc, id);
    if (!h) return { ok: false, error: { key: 'nurbs.err.no_shell', vars: { id } } };
    let r;
    try { r = this.N.tools.run(this.doc, 'solid.make', { surfaces: h.faces, name: h.name }, this.env); } catch (e) { return { ok: false, error: { key: e?.code || 'nurbs.ui.err.failed', vars: e?.vars || { error: String(e?.message || e) } } }; }
    this.sel = null; this.push(r.doc, label);
    return { ok: true, report: r.report };
  }
  /** MW.1742: every face of a solid shown or hidden, one history step. */
  setSolidHidden(id, on, label = 'hide') {
    const b = this.N.solid.solid(this.doc, id);
    if (!b) return false;
    this.push({ ...this.doc, items: this.doc.items.map((i) => { if (!b.faces.includes(i.id)) return i; const c = { ...i }; if (on) c.hidden = true; else delete c.hidden; return c; }) }, label);
    return true;
  }
  /** MW.1742: a layer switched off or on; what is on it, and on the layers under it, hides or shows with it. */
  setLayerHidden(index, on, label = 'hide') {
    if (!this.doc.layers?.[index]) return false;
    this.push({ ...this.doc, layers: this.doc.layers.map((l, i) => { if (i !== index) return l; const c = { ...l }; if (on) c.hidden = true; else delete c.hidden; return c; }) }, label);
    return true;
  }
  /**
   * MW.1742: another set's layers added to `d`'s. A layer of the same name, under the same one, with the same colour and on / off
   * state is that layer; one that differs comes in beside it as "name (2)", so nothing changes colour or shows by joining it.
   * → { layers, at (the other set's index → the index here; none when the table is full) }
   */
  _mergeLayers(d, src) {
    const layers = (d.layers || []).slice(), at = new Map(), max = this.N.doc.CAPS.layers;
    // taken: every "parent/name" in use · same: the layer with this parent, name, colour and state · next: the suffix to try
    const taken = new Set(), same = new Map(), next = new Map();
    const key = (parent, name) => parent + '/' + name;
    const look = (parent, name, l) => key(parent, name) + '\n' + (l.color || '') + (l.hidden ? ' off' : '');
    const note = (l, i) => { taken.add(key(l.parent, l.name)); const k = look(l.parent, l.name, l); if (!same.has(k)) same.set(k, i); };
    layers.forEach(note);
    const place = (i, seen) => {
      if (at.has(i)) return at.get(i);
      let l = src.layers[i];
      seen.add(i);
      const cut = l.parent !== undefined && seen.has(l.parent);
      const parent = l.parent !== undefined && !cut ? place(l.parent, seen) : undefined;
      if (cut && this.N.doc.layerHidden(src, i)) l = { ...l, hidden: true };
      const base = key(parent, l.name);
      let found = same.get(look(parent, l.name, l));
      if (found === undefined && layers.length < max) {
        let name = l.name, n = next.get(base) || 2;
        while (taken.has(key(parent, name))) name = l.name + ' (' + n++ + ')';
        next.set(base, n);
        const layer = { name, ...(l.color ? { color: l.color } : {}), ...(parent === undefined ? {} : { parent }), ...(l.hidden ? { hidden: true } : {}) };
        found = layers.push(layer) - 1;
        note(layer, found);
        same.set(look(parent, l.name, l), found);   // the same layer of the same file again joins this one
      }
      at.set(i, found);
      return found;
    };
    (src.layers || []).forEach((_, i) => place(i, new Set()));
    return { layers, at };
  }
  /** Add another patch set's curves and surfaces (an imported STEP or IGES), each with a fresh id; its links come along. */
  importDoc(other, label = 'import') {
    const src = this.N.doc.cleanDoc(other);
    let d = this.doc;
    const ids = new Map(), looks = new Map();
    const { layers, at } = this._mergeLayers(d, src);   // MW.1742
    for (const it of src.items) {
      const r = this.N.doc.add(d, it.kind, it[it.kind], { name: it.name }); d = r.doc; ids.set(it.id, r.id);
      if (it.trim) d = this.N.doc.setTrim(d, r.id, it.trim);   // a trimmed face stays trimmed
      const layer = at.get(it.layer);
      // a layer that could not be added: what it hid stays hidden
      const hidden = it.hidden || (layer === undefined && this.N.doc.layerHidden(src, it.layer));
      if (layer !== undefined || it.color || hidden) looks.set(r.id, { ...(layer === undefined ? {} : { layer }), ...(it.color ? { color: it.color } : {}), ...(hidden ? { hidden: true } : {}) });
    }
    if (layers.length) d = { ...d, layers };
    if (looks.size) d = { ...d, items: d.items.map((i) => (looks.has(i.id) ? { ...i, ...looks.get(i.id) } : i)) };
    for (const l of src.links) if (ids.has(l.a) && ids.has(l.b)) d = this.N.doc.link(d, ids.get(l.a), l.edgeA, ids.get(l.b), l.edgeB, l.want);
    for (const tag of new Set(src.items.map((i) => i.fill).filter(Boolean))) d = this.N.doc.setFill(d, src.items.filter((i) => i.fill === tag).map((i) => ids.get(i.id)));   // MW.1538: each set keeps to itself
    const sols = this.N.solid.solids(src).map((b) => ({ name: b.name, faces: b.faces.map((f) => ids.get(f)).filter(Boolean), brep: b.brep || null })).filter((b) => b.faces.length);   // MW.1210: the exact topology rides along (checked again by cleanDoc), so an opened IGES or STEP solid still writes its true surfaces
    if (sols.length) {   // the solids come along as groups of the new faces (checked again by cleanDoc)
      let n = this.N.solid.solids(d).length;
      const used = new Set([...d.items.map((i) => i.id), ...this.N.solid.solids(d).map((b) => b.id)]);
      const add = sols.map((b) => { do n++; while (used.has('b' + n)); used.add('b' + n); return { id: 'b' + n, name: b.name, faces: b.faces, ...(b.brep ? { brep: b.brep } : {}) }; });
      d = this.N.doc.cleanDoc({ ...d, solids: [...this.N.solid.solids(d), ...add] });
    }
    const sheets = this.N.solid.shells(src).map((h) => ({ ...h, faces: h.faces.map((f) => ids.get(f)).filter(Boolean), ...(h.open ? { open: h.open.map(([a, b, ...k]) => [ids.get(a), ids.get(b), ...k]) } : {}) })).filter((h) => h.faces.length > 1);   // MW.1723, MW.1724
    for (const h of sheets) d = this.N.doc.cleanDoc({ ...d, shells: [...this.N.solid.shells(d), { ...h, id: this.N.solid.nextShellId(d) }] });
    if (!src.items.length) return { ok: false, error: { key: 'nurbs.ui.err.import_empty' } };
    this.push(d, label);
    return { ok: true, n: src.items.length, ids: [...ids.values()] };
  }
  removeSolid(id, { faces = false } = {}, label = 'remove') {
    if (!this.N.solid.solid(this.doc, id)) return false;
    this.push(this.N.solid.removeSolid(this.doc, id, { faces }), label); return true;
  }
  undo() { const s = this.past.pop(); if (!s) return null; this.future.push({ doc: this.doc, label: s.label }); this.doc = s.doc; this.cancel(); this.onChange('doc', s.label); return s.label; }
  redo() { const s = this.future.pop(); if (!s) return null; this.past.push({ doc: this.doc, label: s.label }); this.doc = s.doc; this.cancel(); this.onChange('doc', s.label); return s.label; }
}
