/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * step.js — cc-nurbs (0.8 SU.747b, session `nurbs`): STEP for exactly what S1 makes — B-spline curves and untrimmed B-spline
 * surfaces, rational or not — written and read back without loss. DOM-free. lib/step (cc-step, owner `engineer` in 0.8) owns
 * STEP in general and reads any file as triangles; this module is the B-spline entity writer it does not have (D7.45: no writer
 * in the kernel either) and a reader for our own files. Whether it moves into lib/step is asked in docs/0.8-sessions/engineer.md.
 *
 * Written from the published schemas only (ISO 10303-21 the file; -42 geometry and topology: b_spline_curve_with_knots,
 * b_spline_surface_with_knots, rational_b_spline_curve/surface as complex instances in alphabetical order, advanced_face,
 * open_shell, shell_based_surface_model; -43 manifold_surface_shape_representation, geometric_curve_set inside a
 * geometrically_bounded_wireframe_shape_representation; AP242's product structure). No STEP library's code read.
 *
 * Each surface is one advanced face bounded by its four edge curves (exact iso-curves; an edge that has collapsed to a point is
 * left out of the loop), in an open shell of its own — S1 has no sewing, so neighbours are separate shells. Curves go in a
 * geometric curve set.
 *
 *   writeStep(doc, { name, author, org, time, tol }) → text (AP242, millimetres). 0.9 SU.747c (nurbs-s3-09): each solid of the patch set
 *     as ONE MANIFOLD_SOLID_BREP of a CLOSED_SHELL (shellOf: edges and vertices shared between faces, POLYLINE edge curves) in an
 *     ADVANCED_BREP_SHAPE_REPRESENTATION; faces outside solids as before. writeStepReport(doc) → { text, solids: [{ closed, faces,
 *     edges, vertices, loops, euler, why }] }. readStep turns each MANIFOLD_SOLID_BREP back into a solid of the patch set
 *   readStep(text) → doc (cadcraft-nurbs) with every B-spline face surface and curve-set curve, in mm; NurbsError nurbs.err.step_*
 *   lostIn(doc, report) → what of the file's solids did not come back as solids (readStep's report), for the status line that says so
 *   parseP21(text) → Map(id → { type, params } | { type: '', parts }) (the small Part 21 reader readStep uses; capped)
 */
import * as B from './basis.js';
import * as C from './curve.js';
import * as S from './surface.js';
import * as D from './doc.js';
import * as TR from './trim.js';
import * as V from './vec.js';
import * as SO from './solid.js';
import * as CO from './construct.js';
import * as AN from './analytic.js';
import * as BR from './brep.js';

SO.useShellOf((its, opts) => shellOf(its, opts));   // 0.12 phase 3c: solid.js no longer imports this module (an import circle): it is handed shellOf here

const { fail } = C;
export const MAX_BYTES = 200 * 1024 * 1024;
export const MAX_ENTITIES = 4000000;
// MW.1521: faces one STEP file may hold, written or read (a weld with curved ends is about a thousand flat faces; a document's own
// cap of 5000 patches would refuse a part with a few of them). The control points stay capped as in every document.
const STEP_CAPS = { ...D.CAPS, items: 400000, cvs: 40000000 };

// ------------------------------------------------------------------------------------------------ writing

export function real(x) {
  if (!Number.isFinite(x)) fail('nurbs.err.step_number');
  if (Object.is(x, -0)) x = 0;
  let s = String(x).toUpperCase();
  if (!s.includes('.')) s = s.includes('E') ? s.replace('E', '.E') : s + '.';
  return s;
}
export function str(x) {
  let o = '';
  for (const ch of String(x)) {
    const c = ch.codePointAt(0);
    if (ch === "'") o += "''";
    else if (ch === '\\') o += '\\\\';
    else if (c >= 32 && c < 127) o += ch;
    else if (c < 0x10000) o += '\\X2\\' + c.toString(16).toUpperCase().padStart(4, '0') + '\\X0\\';
    else o += '\\X4\\' + c.toString(16).toUpperCase().padStart(8, '0') + '\\X0\\';
  }
  return "'" + o + "'";
}

function knotLists(U, p, n) {
  // STEP keeps distinct knots and their multiplicities (clamped: p + 1 at each end)
  const ks = B.distinctKnots(U);
  void p; void n;
  return { mults: ks.map((k) => k.m), knots: ks.map((k) => k.u) };
}

// ------------------------------------------------------------------------------------------------ one closed shell (0.9 SU.747c)

/**
 * The topology of a solid's faces for a closed shell (0.9 SU.747c, nurbs-s3-09): every face's bounds (its trim loops, or the patch's own
 * edges) followed on the surface, oriented counter-clockwise about the OUTWARD normal (solid.sew says which way out is), then cut into
 * edges where the face on the other side changes; each edge is found once on each of its two faces (running opposite ways) and becomes
 * ONE edge curve shared by both, between shared vertices. A seam (a closed surface meeting itself) is an edge used twice by one face.
 * → { faces: [{ item, sense, loops: [[{ e, fwd }]] }], edges: [{ pts, v0, v1 }], verts: [p], stats } or null with a reason when the
 * faces do not pair up edge for edge (the writer then keeps open shells: nothing is claimed that was not found).
 */
export function shellOf(items, { tol = SO.TOL } = {}) {
  const sw = SO.sew(items, { tol });
  if (!sw.closed) return { fail: 'open' };
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < sw.positions.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], sw.positions[i + k]); hi[k] = Math.max(hi[k], sw.positions[i + k]); }
  const size = Math.max(1e-9, V.dist(lo, hi)), gTol = Math.max(2 * tol, 1e-6 * size), cap = size / 64;
  // which way each face's Su × Sv points: out (sense true) or in
  const sense = items.map((it, f) => {
    let acc = 0;
    for (let t = 0; t < sw.triangles; t++) {
      if (sw.triFace[t] !== f) continue;
      const p = [0, 1, 2].map((j) => { const v = sw.tris[t * 3 + j]; return [sw.positions[v * 3], sw.positions[v * 3 + 1], sw.positions[v * 3 + 2]]; });
      const g = V.cross(V.sub(p[1], p[0]), V.sub(p[2], p[0]));
      const u = (sw.cornerUV[t * 6] + sw.cornerUV[t * 6 + 2] + sw.cornerUV[t * 6 + 4]) / 3, v = (sw.cornerUV[t * 6 + 1] + sw.cornerUV[t * 6 + 3] + sw.cornerUV[t * 6 + 5]) / 3;
      acc += V.dot(g, S.normal(it.surface, u, v));
    }
    return acc >= 0;
  });
  // the bounds as dense points on the surface, counter-clockwise about the outward normal, no step longer than `cap`
  const loops = [];   // { f, k (loop index in face), P: [p], UV: [uv] }
  // MW.1538: the corners of the untrimmed faces. Where one lies part way along another face's bound (two halves of an edge against one
  // whole edge) it is made a point of that bound too, so that both sides break at the same place.
  const corners = items.flatMap((it) => (it.trim && it.trim.outer ? [] : S.domainU(it.surface).flatMap((u) => S.domainV(it.surface).map((v) => S.point(it.surface, u, v)))));
  const onSeg = (s, a, b, pa, pb) => {
    const d = V.sub(pb, pa), l2 = V.dot(d, d), at = [];
    if (!(l2 > 0)) return at;
    for (const c of corners) {
      const t = V.dot(V.sub(c, pa), d) / l2;
      if (t > 1e-6 && t < 1 - 1e-6 && V.dist(c, S.point(s, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) <= Math.max(1e-6 * size, 1e-4)) at.push(t);
    }
    return at;
  };
  items.forEach((it, f) => {
    const s = it.surface, [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s);
    const L0 = [it.trim && it.trim.outer ? it.trim.outer : [[ua, va], [ub, va], [ub, vb], [ua, vb]], ...(it.trim ? it.trim.holes : [])];
    L0.forEach((L, k) => {
      const Lo = sense[f] ? L : L.slice().reverse();
      const dense = [];
      for (let i = 0; i < Lo.length; i++) {
        const a = Lo[i], b = Lo[(i + 1) % Lo.length], pa = S.point(s, a[0], a[1]), pb = S.point(s, b[0], b[1]);
        const n = Math.min(4096, Math.max(1, Math.ceil(V.dist(pa, pb) / cap)));
        const ts = Array.from({ length: n }, (_, j) => j / n);
        const extra = onSeg(s, a, b, pa, pb).filter((t) => !ts.some((x) => Math.abs(x - t) < 1e-6));
        if (extra.length) { ts.push(...extra); ts.sort((x, y) => x - y); }
        for (const t of ts) dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      const on = TR.onSurface(s, dense, { tol: Math.min(1e-3, tol / 20) });
      const P = [], UV = [];
      for (const q of on) if (!P.length || V.dist(P[P.length - 1], q.p) > 1e-9 * size) { P.push(q.p); UV.push(q.uv); }
      while (P.length > 1 && V.dist(P[0], P[P.length - 1]) <= 1e-9 * size) { P.pop(); UV.pop(); }
      if (P.length >= 2) loops.push({ f, k, P, UV });
    });
  });
  // every step's middle: the nearest step of another bound (another face, or the same face's bound far along it: a seam)
  const segDist = (p, a, b) => { const d = V.sub(b, a), l2 = V.dot(d, d); const t = l2 > 0 ? Math.min(1, Math.max(0, V.dot(V.sub(p, a), d) / l2)) : 0; return V.dist(p, V.add(a, V.mul(d, t))); };
  const h = Math.max(cap, gTol), grid = new Map(), ck = (x, y, z) => x + ',' + y + ',' + z;
  loops.forEach((lp, li) => lp.P.forEach((a, i) => {
    const b = lp.P[(i + 1) % lp.P.length], n = Math.ceil(V.dist(a, b) / h) + 1, seen = new Set();
    for (let j = 0; j <= n; j++) {
      const q = V.lerp(a, b, j / n), c = q.map((x) => Math.floor(x / h));
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const key = ck(c[0] + dx, c[1] + dy, c[2] + dz);
        if (seen.has(key)) continue; seen.add(key);
        let l = grid.get(key); if (!l) grid.set(key, l = []); l.push([li, i]);
      }
    }
  }));
  const partner = loops.map((lp, li) => lp.P.map((a, i) => {
    const b = lp.P[(i + 1) % lp.P.length], m = V.lerp(a, b, 0.5), c = m.map((x) => Math.floor(x / h)), n = lp.P.length;
    let best = null;
    const dir = V.sub(b, a);
    for (const [lj, j] of grid.get(ck(c[0], c[1], c[2])) || []) {
      if (lj === li && j === i) continue;
      const q = loops[lj].P, qa = q[j], qb = q[(j + 1) % q.length];
      // the other side of an edge runs the opposite way (the next step of the same bound goes on the same way: never a partner)
      if (V.dot(dir, V.sub(qb, qa)) >= 0) continue;
      const d = segDist(m, qa, qb);
      if (d <= gTol && (!best || d < best.d)) best = { lj, j, d };
    }
    void n;
    return best;
  }));
  if (partner.some((l) => l.some((x) => !x))) return { fail: 'unpaired' };
  // runs: consecutive steps whose partner is the same bound, going on step by step
  // two partner steps go on from one another: the same step, or steps no further apart than this bound's own steps (the two sides
  // of an edge are followed at different densities)
  const touch = (a, b, reach) => {
    if (a.lj !== b.lj) return false;
    if (a.j === b.j) return true;
    const q = loops[a.lj].P, n = q.length, a0 = q[a.j], a1 = q[(a.j + 1) % n], b0 = q[b.j], b1 = q[(b.j + 1) % n];
    return Math.min(segDist(a0, b0, b1), segDist(a1, b0, b1), segDist(b0, a0, a1), segDist(b1, a0, a1)) <= reach + gTol;
  };
  const runs = [], runOf = loops.map((lp) => new Array(lp.P.length).fill(-1));
  loops.forEach((lp, li) => {
    const n = lp.P.length, pr = partner[li];
    // a new edge starts where the face on the other side changes, where the partner steps stop following on, or where a seam turns
    // back on itself (a pole: the step before has this step as its partner)
    const step = (i) => V.dist(lp.P[i], lp.P[(i + 1) % n]);
    const brk = (i) => { const a = pr[(i + n - 1) % n], b = pr[i]; return !touch(a, b, step((i + n - 1) % n) + step(i)) || (a.lj === li && a.j === i); };
    let start = -1;
    for (let i = 0; i < n; i++) if (brk(i)) { start = i; break; }
    if (start < 0) { runs.push({ li, from: 0, count: n, closed: true }); runOf[li].fill(runs.length - 1); return; }
    let cur = null;
    for (let k = 0; k < n; k++) {
      const i = (start + k) % n;
      if (k === 0 || brk(i)) { cur = { li, from: i, count: 0, closed: false }; runs.push(cur); }
      cur.count++; runOf[li][i] = runs.length - 1;
    }
  });
  const runPts = (r) => { const lp = loops[r.li], n = lp.P.length, out = []; for (let k = 0; k <= r.count; k++) { if (r.closed && k === r.count) break; out.push(lp.P[(r.from + k) % n]); } return out; };
  // pairs: the partner run of a run's middle step must name this run back
  const mate = runs.map((r, ri) => {
    const mid = (r.from + Math.floor(r.count / 2)) % loops[r.li].P.length, p = partner[r.li][mid], rj = runOf[p.lj][p.j];
    const r2 = runs[rj], mid2 = (r2.from + Math.floor(r2.count / 2)) % loops[r2.li].P.length, p2 = partner[r2.li][mid2];
    return runOf[p2.lj][p2.j] === ri && rj !== ri ? rj : -1;
  });
  if (mate.some((m) => m < 0)) return { fail: 'unmatched' };
  // vertices: run ends, one per point (within the sewing gap)
  const verts = [], vOf = (p) => { let i = verts.findIndex((q) => V.dist(q, p) <= gTol); if (i < 0) { verts.push(p); i = verts.length - 1; } return i; };
  const ends = runs.map((r) => { const P = runPts(r); return r.closed ? { a: vOf(P[0]), b: vOf(P[0]) } : { a: vOf(P[0]), b: vOf(loops[r.li].P[(r.from + r.count) % loops[r.li].P.length]) }; });
  const edges = [], use = runs.map(() => null);
  for (let ri = 0; ri < runs.length; ri++) {
    if (use[ri]) continue;
    const rj = mate[ri], A = runs[ri], Bq = runs[rj];
    // a whole closed bound on one side (a cap's circle) and an edge between two vertices on the other (a seam's corner on it): the
    // edge is the open side's, the closed side uses it whole
    let pick = -1;
    if (A.closed !== Bq.closed) {
      const [op, cl] = A.closed ? [rj, ri] : [ri, rj];
      if (ends[op].a !== ends[op].b) return { fail: 'closed_mismatch' };
      ends[cl] = { a: ends[op].a, b: ends[op].a }; runs[cl] = { ...runs[cl], closed: false, whole: true };
      pick = op;
    } else if (!A.closed && !(ends[ri].a === ends[rj].b && ends[ri].b === ends[rj].a)) return { fail: 'orientation' };
    // the edge's points: the run whose points lie closer to the other face's surface
    const off = (r, other) => { const s = items[loops[other.li].f].surface; let m = 0, uv0 = null; for (const p of runPts(r)) { const q = S.closestPoint(s, p, uv0 ? { uv0 } : {}); uv0 = [q.u, q.v]; m = Math.max(m, q.d); } return m; };
    if (pick < 0) pick = off(A, Bq) <= off(Bq, A) ? ri : rj;
    const other = pick === ri ? rj : ri, R = runs[pick];
    const pts = runPts(R);
    if (!R.closed) pts.push(loops[R.li].P[(R.from + R.count) % loops[R.li].P.length]); else pts.push(pts[0]);
    edges.push({ pts, v0: ends[pick].a, v1: R.closed ? ends[pick].a : ends[pick].b });
    use[pick] = { e: edges.length - 1, fwd: true }; use[other] = { e: edges.length - 1, fwd: false };
  }
  // a closed edge (one vertex, a whole circle) is cut in two at its middle point: every reader then has two distinct ends to work from
  const split = new Map();
  edges.slice().forEach((e, ei) => {
    if (e.v0 !== e.v1 || e.pts.length < 3) return;
    const mid = Math.floor((e.pts.length - 1) / 2);
    verts.push(e.pts[mid]);
    const vm = verts.length - 1, second = { pts: e.pts.slice(mid), v0: vm, v1: e.v1 };
    edges[ei] = { pts: e.pts.slice(0, mid + 1), v0: e.v0, v1: vm };
    edges.push(second);
    split.set(ei, edges.length - 1);
  });
  for (let ri = 0; ri < use.length; ri++) {
    const u = use[ri];
    if (!u || !split.has(u.e)) continue;
    const e2 = split.get(u.e);
    use[ri] = u.fwd ? [{ e: u.e, fwd: true }, { e: e2, fwd: true }] : [{ e: e2, fwd: false }, { e: u.e, fwd: false }];
  }
  // only the vertices an edge uses (a closed bound's first point was a vertex until it took its partner's)
  const keep = [...new Set(edges.flatMap((e) => [e.v0, e.v1]))].sort((a, b) => a - b), remap = new Map(keep.map((v, i) => [v, i]));
  for (const e of edges) { e.v0 = remap.get(e.v0); e.v1 = remap.get(e.v1); }
  const vertsUsed = keep.map((v) => verts[v]);
  const faces = items.map((it, f) => ({ item: it, sense: sense[f], loops: [] }));
  loops.forEach((lp, li) => {
    const list = runs.map((r, ri) => ({ r, ri })).filter((x) => x.r.li === li);
    // in loop order from the loop's first break
    faces[lp.f].loops[lp.k] = list.flatMap((x) => (Array.isArray(use[x.ri]) ? use[x.ri] : [use[x.ri]]));
  });
  for (const f of faces) f.loops = f.loops.filter(Boolean);
  // check: every edge used exactly twice, once each way
  const cnt = edges.map(() => [0, 0]);
  for (const f of faces) for (const L of f.loops) for (const oe of L) cnt[oe.e][oe.fwd ? 0 : 1]++;
  if (cnt.some(([a, b]) => a !== 1 || b !== 1)) return { fail: 'uses' };
  const nLoops = faces.reduce((x, f) => x + f.loops.length, 0);
  return { faces, edges, verts: vertsUsed, stats: { faces: faces.length, edges: edges.length, vertices: vertsUsed.length, loops: nLoops, euler: vertsUsed.length - edges.length + faces.length - (nLoops - faces.length) } };
}

/** How a void's shell is used in a BREP_WITH_VOIDS: its faces are written with their normals pointing out of the material (into the void). */
export const VOID_SENSE = '.T.';
/**
 * What writing a solid from its topology needs, worked out before a line is written: the shells (faces joined through edges), which
 * are voids (their exact volume is negative: their faces look into them) and which outer shell holds each, and the B-spline fitted
 * to every ssi edge with the largest measured distance from its formula. Throws analytic.Refuse when it cannot be told (shells of a
 * solid with a free-form face: no exact volume to tell a void by).
 */
export function brepPlan(brep) {
  const par = brep.faces.map((_, i) => i), find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }, first = new Map();
  brep.faces.forEach((f, k) => f.loops.forEach((L) => L.forEach((ce) => { const e = BR.ceEdge(ce); if (first.has(e)) par[find(k)] = find(first.get(e)); else first.set(e, k); })));
  const by = new Map();
  brep.faces.forEach((_, k) => { const r = find(k); if (!by.has(r)) by.set(r, []); by.get(r).push(k); });
  const shells = [...by.values()].map((faces) => ({ faces, void: false, host: -1 }));
  if (shells.length > 1) {
    for (const sh of shells) { const part = { ...brep, faces: sh.faces.map((k) => brep.faces[k]) }; sh.volume = BR.measure(part).volume; sh.void = sh.volume < 0; sh.box = BR.bboxOf({ ...part, vertices: [], edges: sh.faces.flatMap((k) => brep.faces[k].loops.flat().map((ce) => brep.edges[BR.ceEdge(ce)])) }); }
    const outer = shells.map((s, i) => (s.void ? -1 : i)).filter((i) => i >= 0);
    if (!outer.length) AN.refuse('topology', { at: 'shells' });
    const inside = (a, b) => [0, 1, 2].every((k) => a.lo[k] >= b.lo[k] - 1e-9 * b.size && a.hi[k] <= b.hi[k] + 1e-9 * b.size);
    for (const sh of shells) if (sh.void) { const hosts = outer.filter((i) => inside(sh.box, shells[i].box)).sort((x, y) => shells[x].volume - shells[y].volume); if (!hosts.length) AN.refuse('topology', { at: 'void' }); sh.host = hosts[0]; }
  }
  const fits = [];
  let fitted = 0, fitDev = 0;
  brep.edges.forEach((e, i) => { if (e.c.kind !== 'ssi') return; const f = AN.fitSsi(e.c, e.t[0], e.t[1]); fits[i] = f.curve; fitted++; fitDev = Math.max(fitDev, f.dev); });
  return { shells, fits, fitted, fitDev };
}

/** writeStep plus what was written for each solid: { text, solids: [{ id, name, closed (one closed shell), faces, edges, vertices, loops, euler, why }] } */
export function writeStepReport(doc, opts = {}) { const out = { solids: [] }; out.text = writeStep(doc, { ...opts, _report: out }); return out; }

export function writeStep(doc, { name = 'nurbs', author = '', org = '', time = null, tol = SO.TOL, _report = null } = {}) {
  const d = D.cleanDoc(doc, STEP_CAPS);
  const lines = [];
  let next = 1;
  const add = (body) => { const id = next++; lines.push('#' + id + '=' + body + ';'); return id; };
  const pt = (p) => add('CARTESIAN_POINT(\'\',(' + p.map(real).join(',') + '))');
  const list = (a) => '(' + a.join(',') + ')';
  const refs = (a) => list(a.map((i) => '#' + i));

  const ctxApp = add("APPLICATION_CONTEXT('managed model based 3d engineering')");
  add("APPLICATION_PROTOCOL_DEFINITION('international standard','ap242_managed_model_based_3d_engineering',2014,#" + ctxApp + ')');
  const pctx = add("PRODUCT_CONTEXT('',#" + ctxApp + ",'mechanical')");
  const prod = add('PRODUCT(' + str(name) + ',' + str(name) + ",'',(#" + pctx + '))');
  const pdf = add("PRODUCT_DEFINITION_FORMATION('','',#" + prod + ')');
  const pdc = add("PRODUCT_DEFINITION_CONTEXT('part definition',#" + ctxApp + ",'design')");
  const pd = add("PRODUCT_DEFINITION('design','',#" + pdf + ',#' + pdc + ')');
  const pds = add("PRODUCT_DEFINITION_SHAPE('','',#" + pd + ')');
  const uLen = add('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))');
  const uAng = add('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))');
  const uSol = add('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
  const unc = add('UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-06),#' + uLen + ",'distance_accuracy_value','')");
  const ctx = add('(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#' + unc + '))GLOBAL_UNIT_ASSIGNED_CONTEXT((#' + uLen + ',#' + uAng + ',#' + uSol + "))REPRESENTATION_CONTEXT('',''))");
  const o = pt([0, 0, 0]);
  const ax = add("AXIS2_PLACEMENT_3D('',#" + o + ',$,$)');

  const bsCurve = (c, nm = '') => {
    const ids = c.cvs.map(pt), { mults, knots } = knotLists(c.knots, c.deg, c.cvs.length - 1);
    if (!c.w) return add('B_SPLINE_CURVE_WITH_KNOTS(' + str(nm) + ',' + c.deg + ',' + refs(ids) + ',.UNSPECIFIED.,.F.,.F.,' + list(mults) + ',' + list(knots.map(real)) + ',.UNSPECIFIED.)');
    return add('(BOUNDED_CURVE()B_SPLINE_CURVE(' + c.deg + ',' + refs(ids) + ',.UNSPECIFIED.,.F.,.F.)B_SPLINE_CURVE_WITH_KNOTS(' + list(mults) + ',' + list(knots.map(real)) + ',.UNSPECIFIED.)CURVE()GEOMETRIC_REPRESENTATION_ITEM()RATIONAL_B_SPLINE_CURVE(' + list(c.w.map(real)) + ')REPRESENTATION_ITEM(' + str(nm) + '))');
  };
  const bsSurface = (s, nm = '') => {
    const ids = s.cvs.map((row) => row.map(pt));
    const ku = knotLists(s.knotsU, s.degU), kv = knotLists(s.knotsV, s.degV);
    const net = list(ids.map(refs));
    const kn = list(ku.mults) + ',' + list(kv.mults) + ',' + list(ku.knots.map(real)) + ',' + list(kv.knots.map(real)) + ',.UNSPECIFIED.';
    if (!s.w) return add('B_SPLINE_SURFACE_WITH_KNOTS(' + str(nm) + ',' + s.degU + ',' + s.degV + ',' + net + ',.UNSPECIFIED.,.F.,.F.,.F.,' + kn + ')');
    return add('(BOUNDED_SURFACE()B_SPLINE_SURFACE(' + s.degU + ',' + s.degV + ',' + net + ',.UNSPECIFIED.,.F.,.F.,.F.)B_SPLINE_SURFACE_WITH_KNOTS(' + kn + ')GEOMETRIC_REPRESENTATION_ITEM()RATIONAL_B_SPLINE_SURFACE(' + list(s.w.map((r) => list(r.map(real)))) + ')REPRESENTATION_ITEM(' + str(nm) + ')SURFACE())');
  };

  const shells = [], breps = [];
  // solids (0.9 SU.747c): one MANIFOLD_SOLID_BREP of one CLOSED_SHELL each, edges and vertices shared between faces; a solid whose faces
  // do not pair up edge for edge is written as before (each face its own open shell) and the report says why
  // the faces of a closed set with every edge and vertex shared between them (shellOf)
  const sharedFaces = (sh) => {
      const vids = sh.verts.map((p) => add("VERTEX_POINT('',#" + pt(p) + ')'));
      // an edge's curve is the polyline of its points followed on the surface (within 0.001 mm): POLYLINE, which every reader knows
      const eids = sh.edges.map((e) => add("EDGE_CURVE('',#" + vids[e.v0] + ',#' + vids[e.v1] + ",#" + add("POLYLINE('',(" + e.pts.map((p) => '#' + pt(p)).join(',') + '))') + ',.T.)'));
      return sh.faces.map((f) => {
        const bounds = f.loops.map((L, k) => {
          const loop = add("EDGE_LOOP('',(" + L.map((oe) => '#' + add("ORIENTED_EDGE('',*,*,#" + eids[oe.e] + ',' + (oe.fwd ? '.T.' : '.F.') + ')')).join(',') + '))');
          return add((k === 0 ? 'FACE_OUTER_BOUND' : 'FACE_BOUND') + "('',#" + loop + ',.T.)');
        });
        return add('ADVANCED_FACE(' + str(f.item.name || f.item.id) + ',(' + bounds.map((x) => '#' + x).join(',') + '),#' + bsSurface(f.item.surface, f.item.id) + ',' + (f.sense ? '.T.' : '.F.') + ')');
      });
  };
  const inSolid = new Set();
  for (const b of SO.solids(d)) {
    const its = b.faces.map((f) => d.items.find((i) => i.id === f)).filter(Boolean);
    // 0.12 KRN.1 phase 2: a solid that carries its topology (brep.js) is written FROM it — every edge its true curve (LINE, CIRCLE,
    // ELLIPSE; an ssi curve as a B_SPLINE_CURVE_WITH_KNOTS fitted to analytic.FIT_TOL and measured), every analytic face its
    // elementary surface (PLANE, CYLINDRICAL_ / CONICAL_ / SPHERICAL_ / TOROIDAL_SURFACE; ISO 10303-42 as in AP242's schema), a face
    // on a free-form surface its B-spline surface; one MANIFOLD_SOLID_BREP per outer shell, a BREP_WITH_VOIDS when shells of the
    // solid are voids inside it (each void an ORIENTED_CLOSED_SHELL). Anything it cannot write this way falls through to shellOf.
    const topo = b.brep && its.length === b.brep.faces.length && BR.check(b.brep).ok && its.every((it, k) => BR.sigOf(it) === b.brep.sig[k]) ? b.brep : null;
    if (topo) {
      let plan = null;
      try { plan = brepPlan(topo); } catch (e) { if (!(e instanceof AN.Refuse)) throw e; }
      if (plan) {
        const dir = (v) => add("DIRECTION('',(" + v.map(real).join(',') + '))');
        const ax2 = (o, z, x) => add("AXIS2_PLACEMENT_3D('',#" + pt(o) + ',#' + dir(z) + ',#' + dir(x) + ')');
        const vids = topo.vertices.map((p) => add("VERTEX_POINT('',#" + pt(p) + ')'));
        const eids = topo.edges.map((e, i) => {
          const c = e.c;
          let g;
          if (c.kind === 'line') g = add("LINE('',#" + pt(AN.cpoint(c, e.t[0])) + ',#' + add("VECTOR('',#" + dir(c.d) + ',1.)') + ')');
          else if (c.kind === 'circle') g = add("CIRCLE('',#" + ax2(c.c, V.cross(c.x, c.y), c.x) + ',' + real(c.a) + ')');
          // an ellipse's first semi-axis is its placement's x; written with the longer one first (the same curve: x' = y, y' = −x)
          else if (c.kind === 'ellipse') g = c.a >= c.b ? add("ELLIPSE('',#" + ax2(c.c, V.cross(c.x, c.y), c.x) + ',' + real(c.a) + ',' + real(c.b) + ')') : add("ELLIPSE('',#" + ax2(c.c, V.cross(c.x, c.y), c.y) + ',' + real(c.b) + ',' + real(c.a) + ')');
          else g = bsCurve(plan.fits[i] || AN.toNurbs(c, e.t[0], e.t[1]));
          return add("EDGE_CURVE('',#" + vids[e.v[0]] + ',#' + vids[e.v[1]] + ',#' + g + ',.T.)');
        });
        const oe = (e, fwd) => add("ORIENTED_EDGE('',*,*,#" + e + ',' + (fwd ? '.T.' : '.F.') + ')');
        const fids = topo.faces.map((f, k) => {
          const rec = topo.surfaces[f.s], it = its[k];
          let sid, bounds;
          if (rec.kind === 'plane') sid = add("PLANE('',#" + ax2(rec.o, rec.n, rec.x) + ')');
          else if (rec.kind === 'cylinder') sid = add("CYLINDRICAL_SURFACE('',#" + ax2(rec.o, rec.z, rec.x) + ',' + real(rec.r) + ')');
          else if (rec.kind === 'cone') {
            // the placement sits on the axis where the cone's radius is the given one: at the face's own farthest point from the apex
            let h = 0;
            for (const L of f.loops) for (const ce of L) { const e = topo.edges[BR.ceEdge(ce)]; for (const t of [e.t[0], (e.t[0] + e.t[1]) / 2]) h = Math.max(h, V.dot(V.sub(AN.cpoint(e.c, t), rec.o), rec.z)); }
            if (!(h > 0)) h = 1;
            sid = add("CONICAL_SURFACE('',#" + ax2(V.add(rec.o, V.mul(rec.z, h)), rec.z, rec.x) + ',' + real(h * Math.tan(rec.a)) + ',' + real(rec.a) + ')');
          } else if (rec.kind === 'sphere') sid = add("SPHERICAL_SURFACE('',#" + ax2(rec.o, rec.z, rec.x) + ',' + real(rec.r) + ')');
          else if (rec.kind === 'torus') sid = add("TOROIDAL_SURFACE('',#" + ax2(rec.o, rec.z, rec.x) + ',' + real(rec.R) + ',' + real(rec.r) + ')');
          else sid = bsSurface(it.surface, it.id);
          if (f.loops.length) {
            // the bound that reaches furthest is named the outer one (a plane's outline; on a closed surface the name carries no more)
            const ext = f.loops.map((L) => { const bx = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (const ce of L) { const e = topo.edges[BR.ceEdge(ce)], q = AN.cbox(e.c, e.t[0], e.t[1]); for (let j = 0; j < 3; j++) { bx[j] = Math.min(bx[j], q[j]); bx[j + 3] = Math.max(bx[j + 3], q[j + 3]); } } return V.dist(bx.slice(0, 3), bx.slice(3)); });
            const outer = ext.indexOf(Math.max(...ext));
            bounds = f.loops.map((L, li) => add((li === outer ? 'FACE_OUTER_BOUND' : 'FACE_BOUND') + "('',#" + add("EDGE_LOOP('',(" + L.map((ce) => '#' + oe(eids[BR.ceEdge(ce)], BR.ceFwd(ce))).join(',') + '))') + ',.T.)'));
          } else if (rec.kind === 'torus') {
            // a whole torus has no edge of its own: bounded, as a closed surface is in a file, by its two seam circles each used both ways
            const vx = add("VERTEX_POINT('',#" + pt(AN.at(rec, 0, 0)) + ')');
            const ea = add("EDGE_CURVE('',#" + vx + ',#' + vx + ',#' + add("CIRCLE('',#" + ax2(rec.o, rec.z, rec.x) + ',' + real(rec.R + rec.r) + ')') + ',.T.)');
            const eb = add("EDGE_CURVE('',#" + vx + ',#' + vx + ',#' + add("CIRCLE('',#" + ax2(V.add(rec.o, V.mul(rec.x, rec.R)), V.mul(rec.y, -1), rec.x) + ',' + real(rec.r) + ')') + ',.T.)');
            bounds = [add("FACE_OUTER_BOUND('',#" + add("EDGE_LOOP('',(#" + [oe(ea, true), oe(eb, true), oe(ea, false), oe(eb, false)].join(',#') + '))') + ',.T.)')];
          } else {
            // a whole sphere: a vertex loop at its pole
            bounds = [add("FACE_BOUND('',#" + add("VERTEX_LOOP('',#" + add("VERTEX_POINT('',#" + pt(AN.at(rec, 0, Math.PI / 2)) + ')') + ')') + ',.T.)')];
          }
          return add('ADVANCED_FACE(' + str(it.name || it.id) + ',(' + bounds.map((x) => '#' + x).join(',') + '),#' + sid + ',' + (f.out > 0 ? '.T.' : '.F.') + ')');
        });
        const shellIds = plan.shells.map((sh) => add("CLOSED_SHELL('',(" + sh.faces.map((k) => '#' + fids[k]).join(',') + '))'));
        plan.shells.forEach((sh, si) => {
          if (sh.void) return;
          const voids = plan.shells.map((x, j) => (x.void && x.host === si ? j : -1)).filter((j) => j >= 0);
          // a void's shell is written as it lies in the solid — its faces' normals point out of the material, into the void — and used
          // as it is (orientation .T.)
          breps.push(voids.length ? add('BREP_WITH_VOIDS(' + str(b.name || b.id) + ',#' + shellIds[si] + ',(' + voids.map((j) => '#' + add("ORIENTED_CLOSED_SHELL('',*,#" + shellIds[j] + ',' + VOID_SENSE + ')')).join(',') + '))')
            : add('MANIFOLD_SOLID_BREP(' + str(b.name || b.id) + ',#' + shellIds[si] + ')'));
        });
        for (const f of b.faces) inSolid.add(f);
        const chk = BR.check(topo);
        if (_report) _report.solids.push({ id: b.id, name: b.name, closed: true, curves: topo.edges.some((e) => e.c.kind === 'bspline') ? 'fitted' : 'exact', faces: chk.F, edges: chk.E, vertices: chk.V, loops: chk.L, euler: chk.euler, shells: chk.shells, voids: plan.shells.filter((x) => x.void).length, fitted: plan.fitted, fitDev: plan.fitDev, fittedEdges: topo.edges.filter((e) => e.c.kind === 'bspline').length });
        continue;
      }
    }
    let sh = null;
    try { sh = shellOf(its, { tol }); } catch (e) { sh = { fail: e && e.code ? e.code : 'error' }; }
    if (!sh || sh.fail) { if (_report) _report.solids.push({ id: b.id, name: b.name, closed: false, why: sh ? sh.fail : 'error' }); continue; }
    const fids = sharedFaces(sh);
    const shell = add("CLOSED_SHELL('',(" + fids.map((x) => '#' + x).join(',') + '))');
    breps.push(add('MANIFOLD_SOLID_BREP(' + str(b.name || b.id) + ',#' + shell + ')'));
    for (const f of b.faces) inSolid.add(f);
    if (_report) _report.solids.push({ id: b.id, name: b.name, closed: true, curves: 'polyline', ...sh.stats });
  }
  const ownFace = (it) => {
    const s = it.surface, size = S.size(s);
    const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s);
    const corner = { '00': S.point(s, ua, va), '10': S.point(s, ub, va), '11': S.point(s, ub, vb), '01': S.point(s, ua, vb) };
    const vtx = {};
    const vOf = (k) => (vtx[k] || (vtx[k] = add("VERTEX_POINT('',#" + pt(corner[k]) + ')')));
    // counter-clockwise in (u, v) — v0 forward, u1 forward, v1 backward, u0 backward — so the face normal is Su × Sv
    const loopDef = [['v0', '00', '10', true], ['u1', '10', '11', true], ['v1', '01', '11', false], ['u0', '00', '01', false]];
    const oes = [];
    for (const [edge, a, b, same] of loopDef) {
      const ec = S.edgeCurve(s, edge);
      if (C.arcLength(ec) <= 1e-9 * size) continue;         // collapsed to a point (a pole): no edge
      const e = add("EDGE_CURVE('',#" + vOf(a) + ',#' + vOf(b) + ',#' + bsCurve(ec) + ',.T.)');
      oes.push(add("ORIENTED_EDGE('',*,*,#" + e + ',' + (same ? '.T.' : '.F.') + ')'));
    }
    // a trim loop (0.8 DC.54 S2): one closed degree-1 B-spline through the loop's points on the surface, one edge, one vertex
    const trimBound = (L, outer) => {
      // two (u, v) points can be one point in space (the two sides of a seam, a pole): no zero-length step (0.9 DC.54, nurbs-09)
      const P3 = [];
      for (const { p } of TR.onSurface(s, L)) if (!P3.length || V.dist(P3[P3.length - 1], p) > 1e-9 * size) P3.push(p);   // each (u, v) step followed on the surface
      if (P3.length > 1 && V.dist(P3[0], P3[P3.length - 1]) <= 1e-9 * size) P3.pop();
      const line = C.polyline([...P3, P3[0]]);
      const v = add("VERTEX_POINT('',#" + pt(P3[0]) + ')');
      const e = add("EDGE_CURVE('',#" + v + ',#' + v + ',#' + bsCurve(line) + ',.T.)');
      const oe = add("ORIENTED_EDGE('',*,*,#" + e + ',.T.)');
      return add((outer ? 'FACE_OUTER_BOUND' : 'FACE_BOUND') + "('',#" + add("EDGE_LOOP('',(#" + oe + '))') + ',.T.)');
    };
    const bounds = [];
    if (it.trim && it.trim.outer) bounds.push(trimBound(it.trim.outer, true));
    else {
      const loop = add("EDGE_LOOP('',(" + oes.map((i) => '#' + i).join(',') + '))');
      bounds.push(add("FACE_OUTER_BOUND('',#" + loop + ',.T.)'));
    }
    if (it.trim) for (const h of it.trim.holes) bounds.push(trimBound(h, false));
    const face = add('ADVANCED_FACE(' + str(it.name || it.id) + ',(' + bounds.map((b) => '#' + b).join(',') + '),#' + bsSurface(s, it.id) + ',.T.)');
    return face;
  };
  // MW.1723: a stitched sheet is ONE shell of the shell-based surface model: OPEN_SHELL, or CLOSED_SHELL when it closes (its edges
  // shared then, where they pair up). It is not a solid. A loose surface stays a shell of its own.
  const inSheet = new Set();
  for (const h of SO.shells(d)) {
    const its = h.faces.map((f) => d.items.find((i) => i.id === f)).filter(Boolean);
    let sh = null;
    if (h.closed) { try { sh = shellOf(its, { tol: h.tol || tol }); } catch (e) { sh = null; } }
    const fids = sh && !sh.fail ? sharedFaces(sh) : its.map(ownFace);
    shells.push(add((h.closed ? 'CLOSED_SHELL(' : 'OPEN_SHELL(') + str(h.name || h.id) + ',(' + fids.map((x) => '#' + x).join(',') + '))'));
    for (const f of h.faces) inSheet.add(f);
    if (_report) (_report.sheets ||= []).push({ id: h.id, name: h.name, closed: h.closed, faces: fids.length });
  }
  for (const it of D.surfaces(d)) {
    if (inSolid.has(it.id) || inSheet.has(it.id)) continue;
    const face = ownFace(it);
    shells.push(add("OPEN_SHELL('',(#" + face + '))'));
  }
  const reps = [];
  if (breps.length) reps.push(add('ADVANCED_BREP_SHAPE_REPRESENTATION(' + str(name) + ',(#' + ax + ',' + breps.map((i) => '#' + i).join(',') + '),#' + ctx + ')'));
  if (shells.length) {
    const sbsm = add("SHELL_BASED_SURFACE_MODEL('',(" + shells.map((i) => '#' + i).join(',') + '))');
    reps.push(add('MANIFOLD_SURFACE_SHAPE_REPRESENTATION(' + str(name) + ',(#' + ax + ',#' + sbsm + '),#' + ctx + ')'));
  }
  const cs = D.curves(d);
  if (cs.length) {
    const set = add("GEOMETRIC_CURVE_SET('',(" + cs.map((it) => '#' + bsCurve(it.curve, it.id)).join(',') + '))');
    reps.push(add('GEOMETRICALLY_BOUNDED_WIREFRAME_SHAPE_REPRESENTATION(' + str(name) + ',(#' + ax + ',#' + set + '),#' + ctx + ')'));
  }
  if (!reps.length) reps.push(add('SHAPE_REPRESENTATION(' + str(name) + ',(#' + ax + '),#' + ctx + ')'));
  add('SHAPE_DEFINITION_REPRESENTATION(#' + pds + ',#' + reps[0] + ')');
  for (const r of reps.slice(1)) add("SHAPE_REPRESENTATION_RELATIONSHIP('','',#" + reps[0] + ',#' + r + ')');

  const stamp = (time || new Date().toISOString()).slice(0, 19);
  return [
    'ISO-10303-21;', 'HEADER;',
    "FILE_DESCRIPTION(('CadCraft NURBS patch set (cc-nurbs)'),'2;1');",
    'FILE_NAME(' + str(name) + ',' + str(stamp) + ',(' + str(author) + '),(' + str(org) + "),'CadCraft cc-nurbs','CadCraft','');",
    "FILE_SCHEMA(('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF { 1 0 10303 442 1 1 4 }'));",
    'ENDSEC;', 'DATA;', ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n');
}

// ------------------------------------------------------------------------------------------------ reading (Part 21)

function decodeStr(s) {
  return s.replace(/''/g, "'").replace(/\\X2\\((?:[0-9A-F]{4})+)\\X0\\/gi, (_, h) => String.fromCharCode(...h.match(/.{4}/g).map((x) => parseInt(x, 16))))
    .replace(/\\X4\\((?:[0-9A-F]{8})+)\\X0\\/gi, (_, h) => String.fromCodePoint(...h.match(/.{8}/g).map((x) => parseInt(x, 16))))
    .replace(/\\\\/g, '\\');
}

/** Parameters of one entity body `(...)`, from position i; returns [value, next index]. */
function parseList(t, i) {
  const out = [];
  if (t[i] !== '(') fail('nurbs.err.step_syntax');
  i++;
  for (;;) {
    while (t[i] === ' ' || t[i] === '\n' || t[i] === '\r' || t[i] === '\t') i++;
    const ch = t[i];
    if (ch === undefined) fail('nurbs.err.step_syntax');
    if (ch === ')') return [out, i + 1];
    if (ch === ',') { i++; continue; }
    if (ch === '(') { const [v, j] = parseList(t, i); out.push(v); i = j; continue; }
    if (ch === "'") {
      let j = i + 1, s = '';
      for (;;) { const k = t.indexOf("'", j); if (k < 0) fail('nurbs.err.step_syntax'); if (t[k + 1] === "'") { s += t.slice(j, k + 2); j = k + 2; continue; } s += t.slice(j, k); i = k + 1; break; }
      out.push({ str: decodeStr(s) }); continue;
    }
    if (ch === '#') { let j = i + 1; while (t[j] >= '0' && t[j] <= '9') j++; out.push({ ref: +t.slice(i + 1, j) }); i = j; continue; }
    if (ch === '.') { const k = t.indexOf('.', i + 1); if (k < 0) fail('nurbs.err.step_syntax'); out.push({ enum: t.slice(i + 1, k) }); i = k + 1; continue; }
    if (ch === '$' || ch === '*') { out.push(null); i++; continue; }
    if ((ch >= '0' && ch <= '9') || ch === '-' || ch === '+') {
      let j = i + 1; while (j < t.length && /[0-9.EeDd+-]/.test(t[j])) j++;
      out.push(+t.slice(i, j).replace(/[Dd]/, 'E')); i = j; continue;
    }
    if (/^[A-Za-z_]$/.test(ch)) {
      // a typed parameter: NAME(value)
      let j = i; while (j < t.length && /[A-Za-z0-9_]/.test(t[j])) j++;
      const [v, k] = parseList(t, j);
      out.push({ typed: t.slice(i, j).toUpperCase(), value: v[0] }); i = k; continue;
    }
    fail('nurbs.err.step_syntax');
  }
}

export function parseP21(text) {
  if (typeof text !== 'string') fail('nurbs.err.step_not');
  if (text.length > MAX_BYTES) fail('nurbs.err.too_big');
  if (!/^\s*ISO-10303-21;/.test(text)) fail('nurbs.err.step_not');
  const t = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const dataAt = t.search(/\bDATA\b[^;]*;/);
  if (dataAt < 0) fail('nurbs.err.step_not');
  const ents = new Map();
  const re = /#(\d+)\s*=\s*/g;
  re.lastIndex = dataAt;
  let m;
  while ((m = re.exec(t))) {
    if (ents.size >= MAX_ENTITIES) fail('nurbs.err.too_many', { max: MAX_ENTITIES });
    let i = re.lastIndex;
    try {
      if (t[i] === '(') {
        // complex instance: (A(...)B(...)...)
        i++;
        const parts = [];
        for (;;) {
          while (i < t.length && /\s/.test(t[i])) i++;
          if (i >= t.length) fail('nurbs.err.step_syntax');
          if (t[i] === ')') { i++; break; }
          let j = i; while (j < t.length && /[A-Za-z0-9_]/.test(t[j])) j++;
          const pname = t.slice(i, j).toUpperCase();
          while (j < t.length && /\s/.test(t[j])) j++;
          const [params, k] = parseList(t, j);
          parts.push({ type: pname, params }); i = k;
        }
        ents.set(+m[1], { type: '', parts });
      } else {
        let j = i; while (j < t.length && /[A-Za-z0-9_]/.test(t[j])) j++;
        const type = t.slice(i, j).toUpperCase();
        while (j < t.length && /\s/.test(t[j])) j++;   // Part 21 allows blanks between the name and its parameters (some writers put one)
        const [params, k] = parseList(t, j);
        ents.set(+m[1], { type, params }); i = k;
      }
    } catch { /* one bad entity: skip it, keep reading */ }
    const semi = t.indexOf(';', i);
    re.lastIndex = semi < 0 ? t.length : semi + 1;
  }
  return ents;
}

// ------------------------------------------------------------------------------------------------ reading: knots other writers use

/** Boehm's knot insertion on homogeneous control points with no assumption about the ends of the knot vector (curve.insertKnot
 *  takes clamped curves only): u is put in r more times in the span k (U[k] <= u < U[k + 1]) where it already stands s times. */
function insertRawH(p, U, Pw, u, k, s, r) {
  const n = Pw.length - 1, mp = n + p + 1, UQ = new Array(mp + r + 1), Qw = new Array(n + r + 1), Rw = [];
  for (let i = 0; i <= k; i++) UQ[i] = U[i];
  for (let i = 1; i <= r; i++) UQ[k + i] = u;
  for (let i = k + 1; i <= mp; i++) UQ[i + r] = U[i];
  for (let i = 0; i <= k - p; i++) Qw[i] = Pw[i];
  for (let i = k - s; i <= n; i++) Qw[i + r] = Pw[i];
  for (let i = 0; i <= p - s; i++) Rw[i] = Pw[k - p + i].slice();
  let L = 0;
  for (let j = 1; j <= r; j++) {
    L = k - p + j;
    for (let i = 0; i <= p - j - s; i++) { const al = (u - U[L + i]) / (U[i + k + 1] - U[L + i]), a = Rw[i + 1], b = Rw[i]; Rw[i] = a.map((x, q) => al * x + (1 - al) * b[q]); }
    Qw[L] = Rw[0]; Qw[k + r - j - s] = Rw[p - j - s];
  }
  for (let i = L + 1; i < k - s; i++) Qw[i] = Rw[i - L];
  return { U: UQ, Pw: Qw };
}
/** The start of a knot vector clamped (p + 1 equal knots at the start of the domain U[p]): the same curve on the same domain. */
function clampStartH(p, U, Pw) {
  const n = Pw.length - 1, a = U[p];
  if (U[0] === a) return { U, Pw };
  let k = p; while (k < n && U[k + 1] <= a) k++;
  if (!(U[k + 1] > a)) return null;   // no span of positive length after the start of the domain
  let s = 0; for (let i = 0; i <= k; i++) if (U[i] === a) s++;
  const r = Math.max(0, p - s), g = r ? insertRawH(p, U, Pw, a, k, s, r) : { U, Pw }, i0 = k - s + 1, m = s + r;
  if (m >= p + 1) { const from = i0 + m - p - 1; return { U: g.U.slice(from), Pw: g.Pw.slice(from) }; }
  return { U: [a, ...g.U.slice(i0)], Pw: g.Pw.slice(i0 - 1) };
}
/** A periodic or otherwise unclamped B-spline (a closed curve as most kernels write it: knots of multiplicity 1 at both ends) as
 *  the clamped curve cc-nurbs keeps, on the same domain U[p] … U[n + 1]: knot insertion only, so the same curve to rounding. */
export function clampH(p, U, Pw) {
  if (U.length !== Pw.length + p + 1 || Pw.length < p + 1) return null;
  for (let i = 1; i < U.length; i++) if (!(U[i] >= U[i - 1])) return null;
  let g = { U, Pw };
  if (U[0] !== U[p]) g = clampStartH(p, g.U, g.Pw);
  if (g && g.U[g.U.length - 1] !== g.U[g.U.length - 1 - p]) {
    const back = clampStartH(p, g.U.map((x) => -x).reverse(), g.Pw.slice().reverse());
    g = back ? { U: back.U.map((x) => -x).reverse(), Pw: back.Pw.slice().reverse() } : null;
  }
  return g;
}
const clampedAlready = (p, U) => U[0] === U[p] && U[U.length - 1] === U[U.length - 1 - p];
/** The knot vector of the B-spline subtypes that carry none (ISO 10303-42): UNIFORM_ (−p, −p + 1, …), QUASI_UNIFORM_ (clamped,
 *  inner knots 1, 2, …) and BEZIER_ (clamped, inner knots of multiplicity p: Bézier pieces). null: the counts do not fit. */
function impliedKnots(kind, p, count) {
  if (kind === 'UNIFORM') return Array.from({ length: count + p + 1 }, (_, i) => i - p);
  if (kind === 'QUASI_UNIFORM') { const U = []; for (let i = 0; i <= p; i++) U.push(0); for (let i = 1; i < count - p; i++) U.push(i); for (let i = 0; i <= p; i++) U.push(count - p); return U; }
  if (kind === 'BEZIER') { if (p < 1 || (count - 1) % p) return null; const pieces = (count - 1) / p, U = [0]; for (let i = 0; i < pieces; i++) for (let k = 0; k < p; k++) U.push(i); U.push(pieces); for (let k = 0; k < p; k++) U.push(pieces); return U; }
  return null;
}
/** A closed curve started somewhere else: the piece from u0 to the end, then the piece from the start to u0, as one curve on
 *  u0 … u0 + (b − a). Exact (two splits; the join is a knot of multiplicity p). null when the curve does not close on itself. */
export function reseam(c, u0) {
  const [a, b] = C.domain(c), p = c.deg;
  if (!(u0 > a + 1e-9 * (b - a) && u0 < b - 1e-9 * (b - a))) return null;
  const [B2, A2] = C.split(c, u0), wa = A2.w ? A2.w[A2.w.length - 1] : 1, wb = B2.w ? B2.w[0] : 1;
  if (V.dist(A2.cvs[A2.cvs.length - 1], B2.cvs[0]) > 1e-9 * (1 + V.len(B2.cvs[0])) || Math.abs(wa - wb) > 1e-12 * wa) return null;
  const knots = [...A2.knots.slice(0, -1), ...B2.knots.slice(p + 1).map((x) => x + (b - a))];
  const w = A2.w || B2.w ? [...(A2.w || A2.cvs.map(() => 1)), ...(B2.w || B2.cvs.map(() => 1)).slice(1)] : null;
  return C.cleanCurve({ deg: p, knots, cvs: [...A2.cvs, ...B2.cvs.slice(1)], w });
}

/** How many faces one STEP file may hold when it is read (MW.1521 had 60,000; Open's triangle reader takes 400,000). */
export const MAX_STEP_FACES = 400000;
const READ_CAPS = { ...D.CAPS, items: MAX_STEP_FACES, cvs: 40000000 };
/** How far a face's two measures may be apart beyond the triangle error that is worked out for it (a share of its area). */
export const CHECK_REL = 2e-5;

/**
 * A face's bounds as trim loops in (u, v) (shared with iges.js): `list` = [{ pts3 (the loop's points in space, in the way the bound goes), reverse, outer }].
 * Each point is projected on the surface; a boundary that is the patch's own edge, or not on the surface, is not a trim. → trim or null.
 * `uvOf` (optional): p → { u, v, d } where the patch's own (u, v) is known in closed form, in place of the search (`uvOf.flat`: a
 * plane's, which neither closes nor has a pinched side).
 * `side` (optional, 0.17): +1 when the face looks the way the patch's own normal Su × Sv does, −1 when the other way. With it a bound
 * on a patch that closes on itself is read by the way it runs (the face lies to its left, seen from where the face looks): a bound
 * that runs the other way round bounds the REST of the patch (a sphere with one corner cut off is the whole sphere less that corner).
 * Without it the loop that encloses the most is the outer one, as before.
 */
/** What trimFromLoops answers when every bound runs the other way round on a patch that does not close: the face is the rest of a larger surface. */
export const REST = Object.freeze({ rest: true });
export function trimFromLoops(surf, list, uvOf = null, side = 0) {
  const size = S.size(surf);
  const [ua, ub] = S.domainU(surf), [va, vb] = S.domainV(surf);
  // which directions close on themselves (the two ends are one curve): only there does u = 1 mean u = 0
  const meets = (f) => [0, 0.37, 0.71, 1].every((x) => f(x) < 1e-9 * size);
  const flat = !!(uvOf && uvOf.flat);
  const wrapU = !flat && meets((x) => V.dist(S.point(surf, ua, va + (vb - va) * x), S.point(surf, ub, va + (vb - va) * x)));
  const wrapV = !flat && meets((x) => V.dist(S.point(surf, ua + (ub - ua) * x, va), S.point(surf, ua + (ub - ua) * x, vb)));
  const loops = [], rims = [];
  // a bound's point is on the surface when it is as near as faces are sewn: an edge between two faces with no closed form between
  // them is fitted, and lies up to that far off both (on a small part more than a ten-thousandth of its size, all that was allowed
  // before: the bound was then no trim, and the face came back uncut)
  const off = Math.max(1e-4 * size, Math.min(1e-2 * size, SO.TOL));
  // the patch's pinched sides: { p (the point), free (the parameter that is free there: 0 = u, 1 = v), at (the other one's value) }
  const poles = [];
  if (!flat) {
    const pinched = (f) => { const a = f(0.11), b = f(0.5), c = f(0.93); return V.dist(a, b) <= 1e-9 * size && V.dist(b, c) <= 1e-9 * size ? b : null; };
    const pu = (u) => pinched((x) => S.point(surf, u, va + (vb - va) * x)), pv = (v) => pinched((x) => S.point(surf, ua + (ub - ua) * x, v));
    for (const [p, free, at] of [[pu(ua), 1, ua], [pu(ub), 1, ub], [pv(va), 0, va], [pv(vb), 0, vb]]) if (p) poles.push({ p, free, at });
  }
  for (const { pts3, reverse, outer: isOut } of list) {
    let L = [];
    let uv0 = null, offSurface = false, viaPole = false;
    // a closed direction wraps (u = 1 is u = 0): the loop is unwrapped point by point (each stays on the side of the one before),
    // then moved by whole turns into the patch, so a loop that runs along a seam keeps both sides of it (0.9 DC.54, nurbs-09)
    const unwrap = (x, prev, lo, hi, wraps) => (!wraps || prev == null ? x : x + Math.round((prev - x) / (hi - lo)) * (hi - lo));
    // 0.17: a bound through a POLE (a side of the patch pinched to a point: a sphere's pole, a cone's apex). The point has no
    // parameter along that side, and the search gave it any: the bound seemed to jump there, or to go round the patch. In (u, v)
    // the bound runs ALONG the pinched side from where it arrives to where it leaves, so the point becomes those two corners.
    // (Past a pole the unwrapping starts again inside the patch: along a pinched side every turn is the same point.)
    const raw = [], free = [];
    for (const q of pts3) {
      const pl = poles.find((o) => V.dist(q, o.p) <= 1e-7 * size);
      if (pl) { const uv = [0, 0]; uv[1 - pl.free] = pl.at; raw.push(uv); free.push(pl.free); continue; }
      let r = uvOf ? uvOf(q) : S.closestPoint(surf, q, uv0 ? { uv0 } : {});
      // a search started beside a pole may not leave it: looked for again from anywhere
      if (!uvOf && uv0 && r.d > 1e-4 * size) r = S.closestPoint(surf, q);
      if (r.d > off) { offSurface = true; break; }
      uv0 = [r.u, r.v];
      raw.push([r.u, r.v]); free.push(-1);
    }
    // MW.1740: a bound through a pole starts at the first point past it. Along a pinched side every turn is the same point, so only
    // there may the turn be picked anew. Started part way along, the end of the list and its start are one piece, and a point on the
    // seam reads as 0 or as 1 by its last digit: the two could lie a whole turn apart, the bound did not close, and it cut the whole
    // side of a tilted cone away. (A face that lies across the seam does not fit the patch in one piece: it is read as before.)
    const n0 = raw.length, first = free.findIndex((x) => x < 0), past = free.findIndex((x, i) => x < 0 && free[(i + n0 - 1) % n0] >= 0);
    const lay = (from) => {
      const marks = [];
      let lift = null;
      L = [];
      for (let i = 0; i < n0; i++) {
        const j = (from + i) % n0, p = raw[j], fr = free[j];
        const after = i > 0 && marks[i - 1] >= 0;
        const now = after ? p.slice() : [unwrap(p[0], lift && lift[0], ua, ub, wrapU), unwrap(p[1], lift && lift[1], va, vb, wrapV)];
        if (fr >= 0) now[fr] = lift[fr];
        lift = now; L.push(now); marks.push(fr);
      }
      if (marks.some((x) => x >= 0)) {
        viaPole = true;
        const out = [];
        for (let i = 0; i < L.length; i++) {
          out.push(L[i]);
          const fr = marks[i];
          if (fr < 0) continue;
          let k = (i + 1) % L.length; while (marks[k] >= 0 && k !== i) k = (k + 1) % L.length;
          const nx = L[k], b = L[i].slice();
          b[fr] = nx[fr];
          if (Math.abs(b[fr] - L[i][fr]) > 1e-12 * ((fr ? vb - va : ub - ua))) out.push(b);
        }
        L = out;
      }
    };
    const across = (k, lo, hi, wraps) => { if (!wraps) return false; let min = Infinity, max = -Infinity; for (const p of L) { if (p[k] < min) min = p[k]; if (p[k] > max) max = p[k]; } const P = hi - lo; return max + Math.ceil((lo - min) / P - 1e-9) * P > hi + 1e-6 * P; };
    if (!offSurface && first >= 0) {
      lay(past < 0 ? first : past);
      if (past >= 0 && past !== first && (across(0, ua, ub, wrapU) || across(1, va, vb, wrapV))) lay(first);
    } else if (!offSurface) offSurface = true;   // every point on a pole: no bound
    // a bound that goes once ROUND a closed direction (the rim of a band with no seam edge written) does not close in (u, v): it
    // is kept as it is, for the band below
    const round = (k, lo, hi, wraps) => { if (!wraps || L.length < 3 || viaPole) return 0; const w = unwrap(L[0][k], L[L.length - 1][k], lo, hi, true) - L[0][k]; return Math.abs(Math.abs(w) - (hi - lo)) < 1e-6 * (hi - lo) ? Math.sign(w) : 0; };
    const ru = offSurface ? 0 : round(0, ua, ub, wrapU), rv = offSurface ? 0 : round(1, va, vb, wrapV);
    if (ru || rv) { if (ru && rv) return null; rims.push({ L, k: ru ? 0 : 1, dir: ru || rv, reverse: !!reverse }); continue; }
    const into = (k, lo, hi, wraps) => {
      if (!wraps || !L.length) return;
      let min = Infinity, max = -Infinity;
      for (const p of L) { if (p[k] < min) min = p[k]; if (p[k] > max) max = p[k]; }
      const P = hi - lo;
      if (max - min > P * (1 + 1e-9)) return;   // round the whole patch: left to the clamp
      const shift = Math.ceil((lo - min) / P - 1e-9) * P;
      for (const p of L) p[k] = Math.min(hi, Math.max(lo, p[k] + shift));
    };
    into(0, ua, ub, wrapU); into(1, va, vb, wrapV);
    if (offSurface) continue;
    loops.push({ L: reverse ? L.reverse() : L, outer: !!isOut });
  }
  let band = null;
  if (rims.length) {
    // 0.17: two rims round the same direction bound a band: one outer loop, along the first rim, across, back along the second.
    // (A rim that is the patch's own edge is no trim, as before; any other count of rims cannot be laid out here: no trim, and the
    // solid's check then finds the face larger than its exact area.)
    const k = rims[0].k, lo = k ? va : ua, hi = k ? vb : ub, P = hi - lo, o = 1 - k, olo = o ? va : ua, ohi = o ? vb : ub;
    const onEdge = (r) => r.L.every((p) => Math.abs(p[o] - olo) < 1e-7 * (ohi - olo)) || r.L.every((p) => Math.abs(p[o] - ohi) < 1e-7 * (ohi - olo));
    const inner = rims.filter((r) => !onEdge(r));
    // one rim alone (a sphere's cap, a torus cut by one plane, a cone above a cut: our own writer names no seam and no pole): the
    // face lies to the rim's left, between it and that side of the patch, which stands in as the second rim
    if (inner.length === 1 && rims.length === 1 && side) {
      const r = rims[0], run = (r.reverse ? -r.dir : r.dir) * side, high = (k === 0) === (run > 0), at = high ? ohi : olo, E2 = [];
      for (let i = 0; i < 8; i++) { const q = [0, 0]; q[k] = lo + P * i / 8; q[o] = at; E2.push(q); }
      rims.push({ L: E2, k, dir: 1, reverse: false });
    }
    if (inner.length && (rims.length !== 2 || rims.some((r) => r.k !== k))) return null;
    if (inner.length) {
      const laid = rims.map((r) => {
        const Q = (r.dir < 0 ? r.L.slice().reverse() : r.L).map((p) => p.slice());   // rising along k
        const n = Q.length, base = Math.floor((Q[0][k] - lo) / P + 1e-12) * P;
        for (const p of Q) p[k] -= base;   // starts inside lo … lo + P, ends one turn on
        const out = [];
        let cut = -1;
        for (let i = 0; i < n; i++) if (Q[i][k] >= hi && cut < 0) cut = i;
        const at = (a, b) => { const t = (hi - a[k]) / (b[k] - a[k] || 1); const q = [0, 0]; q[k] = hi; q[o] = a[o] + (b[o] - a[o]) * Math.min(1, Math.max(0, t)); return q; };
        const first = Q[0].slice(); first[k] += P;   // the rim closes on its first point, a turn on
        const A = cut < 0 ? Q[n - 1] : Q[Math.max(0, cut - 1)], Bq = cut < 0 ? first : (cut === 0 ? Q[0] : Q[cut]);
        const x = cut === 0 ? Q[0].slice() : at(A, Bq), x0 = x.slice(); x0[k] = lo;
        out.push(x0);
        if (cut >= 0) for (let i = cut; i < n; i++) { const q = Q[i].slice(); q[k] -= P; if (q[k] > lo + 1e-12 * P) out.push(q); }
        for (let i = 0; i < (cut < 0 ? n : cut); i++) if (Q[i][k] > out[out.length - 1][k] - 1e-12 * P || true) out.push(Q[i]);
        out.push(x);
        return out.map((p) => { const q = p.slice(); q[k] = Math.min(hi, Math.max(lo, q[k])); q[o] = Math.min(ohi, Math.max(olo, q[o])); return q; });
      });
      band = laid[0].concat(laid[1].slice().reverse());
    }
  }
  if (!loops.length && !band) return null;
  let outer = null; const holes = [];
  const full = (ub - ua) * (va === vb ? 0 : (vb - va));
  // a bound that runs along the patch's own edges all the way round is no trim. (It was one that encloses 0.999 of the patch: a
  // notch of 3 × 3 mm in the corner of a 100 × 100 mm plate was dropped, and the plate refused for the wrong area.) Every piece of
  // it lies along one side: a small corner cut off has its ends on two. At a seam the file's edge may lie a little beside the
  // patch's own (a thousandth of the turn): kept, it would leave a slit there.
  const eu = (wrapU ? 1e-3 : 1e-5) * (ub - ua), ev = (wrapV ? 1e-3 : 1e-5) * (vb - va);
  const along = (p, q) => [[0, ua, eu], [0, ub, eu], [1, va, ev], [1, vb, ev]].some(([k, at, e]) => Math.abs(p[k] - at) <= e && Math.abs(q[k] - at) <= e);
  const allRound = (L) => areaOf(L) >= 0.999 * full && L.every((p, i) => along(p, L[(i + 1) % L.length]));
  // a face's bounds are FACE_OUTER_BOUND plus FACE_BOUNDs, but several writers say FACE_BOUND for all of them (and not first): with no outer bound named,
  // the loop that encloses the most is the outer one
  const areaOf = (L) => { let a2 = 0; for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length]; a2 += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a2 / 2); };
  if (!band && !(side && (wrapU || wrapV)) && !loops.some((l) => l.outer) && loops.length) { let big = loops[0], ba = areaOf(big.L); for (const l of loops) { const a = areaOf(l.L); if (a > ba) { big = l; ba = a; } } big.outer = true; }
  const signed = (L) => { let a2 = 0; for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length]; a2 += p[0] * q[1] - q[0] * p[1]; } return a2 / 2; };
  if (band) { outer = band; for (const { L } of loops) holes.push(L); }
  else if (side && !(wrapU || wrapV) && !flat && loops.length && loops.every((l) => signed(l.L) * side < -1e-12 * full)) return REST;
  else if (side && (wrapU || wrapV) && loops.every((l) => Math.abs(signed(l.L)) > 1e-12 * full)) {
    const outs = loops.filter((l) => signed(l.L) * side > 0).sort((a, b) => areaOf(b.L) - areaOf(a.L));
    for (const l of loops) { if (l === outs[0]) { if (!allRound(l.L)) outer = l.L; } else holes.push(l.L); }
  }
  else for (const { L, outer: isOuter } of loops) {
    if (isOuter) { if (!allRound(L)) outer = L; } else holes.push(L);
  }
  // more holes than a trim keeps would be cut off without a word (trim.cleanTrim): the face is refused instead
  if (holes.length > TR.MAX_LOOPS) fail('nurbs.err.too_many', { max: TR.MAX_LOOPS });
  try { return TR.cleanTrim({ outer, holes }, surf); } catch { return null; }
}

/** Runs a reader written as steps (a generator that yields between faces and solids) to its end in one go. */
function drain(g) { for (;;) { const r = g.next(); if (r.done) return r.value; } }

/** Reads STEP text back into a patch set. */
// `report` (s-3233), when given, gets report.solids = { solid id of the doc: the file's solid entity id } and, since 0.17:
//   report.checks = { solid id: { ok, why?, faces, shells, exact: { volume, area } | null, mesh: { volume, area }, tol: { volume, area }, face? } }
//     (what each solid's check found: see `verifySolid`), report.dropped = [{ entity, name, why, faces, read }] (solids of the file
//     that are no solids here: a face would not read, or the faces do not close), report.placed / report.unplaced (copies an assembly
//     places, made / not made), report.faces = { file, read }, report.lostCurves (curves of a curve set that would not read).
// opts: { place = true (each solid where the file's assembly puts it, once for each place), verify = true, onProgress(done, total, phase) }
export function readStep(text, report = null, opts = {}) { return drain(readStepRun(text, report, opts)); }
/** readStep in slices: the page can draw (and a signal can stop it) between faces. opts as readStep, and { slice = 40 (ms), signal }. */
export async function readStepAsync(text, report = null, opts = {}) {
  const g = readStepRun(text, report, opts), slice = opts.slice > 0 ? opts.slice : 40;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  for (;;) {
    const until = now() + slice;
    for (;;) { const r = g.next(); if (r.done) return r.value; if (now() >= until) break; }
    if (opts.signal && opts.signal.aborted) fail('nurbs.err.stopped');
    await new Promise((done) => setTimeout(done, 0));
  }
}

const ODD = new Set(['inside_out', 'shells', 'face_area', 'area', 'volume']);
/**
 * What readStep's report says of the file's solids, counted for a status line: { loose: [ids of the doc's solids whose faces do not
 * close: no solid to work on], open: groups of the file's faces that do not close or did not all read (those included; not one with
 * no face read at all: nothing of it is here), apart: solids that share a face with another or are over the limit, unread: faces not
 * read and copies not placed, curves: curves not read, odd: solids that close, but whose faces and edges in the file do not agree
 * (verifySolid) }.
 */
export function lostIn(doc, report) {
  const closes = (b) => { try { return !!SO.sew(SO.facesOf(doc, b.id).map((i) => ({ surface: i.surface, trim: i.trim || null }))).closed; } catch { return false; } };
  const bare = SO.solids(doc).filter((b) => !b.brep), loose = bare.filter((b) => !closes(b)).map((b) => b.id), f = report.faces, why = (b) => ((report.checks || {})[b.id] || {}).why;
  const drops = (report.dropped || []).filter((d) => d.read), apart = drops.filter((d) => d.why === 'shared' || d.why === 'limit').length;
  return { loose, open: loose.length + drops.length - apart, apart, unread: (f ? Math.max(0, f.file - f.read) : 0) + (report.unplaced || 0), curves: report.lostCurves || 0, odd: bare.filter((b) => !loose.includes(b.id) && ODD.has(why(b))).length };
}

function* readStepRun(text, report, { place = true, verify = true, onProgress = null } = {}) {
  const E = parseP21(text);
  const say = (done, total, phase) => { if (onProgress) { try { onProgress(done, total, phase); } catch { /* a listener's fault is not the file's */ } } };
  const get = (r) => (r && typeof r.ref === 'number' ? E.get(r.ref) || null : null);
  const part = (e, type) => (!e ? null : e.parts ? e.parts.find((p) => p.type === type) || null : e.type === type ? e : null);
  const num = (x) => (typeof x === 'number' ? x : x && typeof x.value === 'number' ? x.value : NaN);
  // length unit in mm: an SI length unit (MILLI METRE = 1, METRE = 1000, …) or a conversion-based one (inch = 25.4 × its base)
  const unitMm = (e, depth = 0) => {
    if (!e || depth > 4) return null;
    const si = part(e, 'SI_UNIT');
    if (si) { const pre = si.params[0] && si.params[0].enum; return (({ MILLI: 1e-3, CENTI: 1e-2, DECI: 0.1, KILO: 1e3, MICRO: 1e-6 })[pre] ?? 1) * 1000; }
    const cb = part(e, 'CONVERSION_BASED_UNIT');
    if (cb) { const mw = get(cb.params[1]), p = mw && (mw.params || (part(mw, 'MEASURE_WITH_UNIT') || {}).params); if (!p) return null; const v = num(p[0]), b = unitMm(get(p[1]), depth + 1); return Number.isFinite(v) && b ? v * b : null; }
    return null;
  };
  // the units of the geometric context (GLOBAL_UNIT_ASSIGNED_CONTEXT names them), not the first length unit in the file: an inch file also holds the
  // metre its inch is defined from (found with a real file, 0.9 DC.54)
  const ctxUnits = [];
  for (const e of E.values()) { const g = part(e, 'GLOBAL_UNIT_ASSIGNED_CONTEXT'); if (g && Array.isArray(g.params[0])) for (const r of g.params[0]) { const u = get(r); if (u) ctxUnits.push(u); } if (ctxUnits.length) break; }
  const firstOf = (kind) => { for (const u of E.values()) if (part(u, kind)) return u; return null; };
  const unitOf = (kind) => ctxUnits.find((u) => part(u, kind)) || firstOf(kind);
  let unit = 1;
  { const lu = unitOf('LENGTH_UNIT'), u = lu && unitMm(lu); if (u > 0) unit = u; }
  // plane angle unit in radians (a cone's semi-angle is in it: 45 with a degree unit, 0.785 with radians)
  let angleUnit = 1;
  { const au = unitOf('PLANE_ANGLE_UNIT'), cb = au && part(au, 'CONVERSION_BASED_UNIT');
    if (cb) { const mw = get(cb.params[1]), p = mw && (mw.params || (part(mw, 'MEASURE_WITH_UNIT') || {}).params), v = p && num(p[0]); if (v > 0) angleUnit = v; } }
  const pts = (list) => list.map((r) => { const p = get(r); const c = p && p.params && p.params[1]; if (!Array.isArray(c)) fail('nurbs.err.step_point'); return [num(c[0]) * unit, num(c[1]) * unit, num(c[2] ?? 0) * unit]; });
  const expand = (mults, knots) => { const U = []; mults.forEach((m, i) => { for (let k = 0; k < m; k++) U.push(num(knots[i])); }); return U; };
  const SUB = ['UNIFORM', 'QUASI_UNIFORM', 'BEZIER'];
  /** A B-spline curve of the file as cc-nurbs keeps one: clamped (a periodic one is clamped by knot insertion, the same curve). */
  const nurbsCurve = (deg, cvs, knots, w) => {
    if (!Number.isInteger(deg) || !Array.isArray(knots)) return null;
    if (knots.length === cvs.length + deg + 1 && !clampedAlready(deg, knots)) {
      const g = clampH(deg, knots, cvs.map((p, i) => { const x = w ? w[i] : 1; return [p[0] * x, p[1] * x, p[2] * x, x]; }));
      if (g) { const c = C.fromH(deg, g.U, g.Pw); return C.cleanCurve({ deg, cvs: c.cvs, knots: g.U, w: w ? c.w : null }); }
    }
    return C.cleanCurve({ deg, cvs, knots, w });
  };
  const curveOf = (e) => {
    if (e.type === 'POLYLINE') { const P = pts(e.params[1] || []); return P.length >= 2 ? C.polyline(P) : null; }
    const plain = part(e, 'B_SPLINE_CURVE_WITH_KNOTS');
    if (plain && plain.params.length >= 9) {
      const [, deg, cps, , , , mults, knots] = plain.params;
      return nurbsCurve(deg, pts(cps), expand(mults, knots), null);
    }
    // the subtypes with implied knots, as an instance of their own: BEZIER_CURVE('', degree, (points), form, closed, self-intersect)
    const own = !e.parts && /^(UNIFORM|QUASI_UNIFORM|BEZIER)_CURVE$/.exec(e.type || '');
    if (own) { const [, deg, cps] = e.params, P = pts(cps); return nurbsCurve(deg, P, impliedKnots(own[1], deg, P.length), null); }
    const bs = part(e, 'B_SPLINE_CURVE'), wk = part(e, 'B_SPLINE_CURVE_WITH_KNOTS'), rat = part(e, 'RATIONAL_B_SPLINE_CURVE');
    if (bs) {
      const [deg, cps] = bs.params, P = pts(cps), kind = SUB.find((k) => part(e, k + '_CURVE'));
      const knots = wk ? expand(wk.params[0], wk.params[1]) : kind ? impliedKnots(kind, deg, P.length) : null;
      if (!knots) return null;
      return nurbsCurve(deg, P, knots, rat ? rat.params[0].map(num) : null);
    }
    return null;
  };
  const nurbsSurface = (du, dv, net, ku, kv, w) => {
    if (!Array.isArray(ku) || !Array.isArray(kv) || !net.length) return null;
    const nu = net.length, nv = net[0].length;
    if ((ku.length === nu + du + 1 && !clampedAlready(du, ku)) || (kv.length === nv + dv + 1 && !clampedAlready(dv, kv))) {
      let H = net.map((row, i) => row.map((p, j) => { const x = w ? w[i][j] : 1; return [p[0] * x, p[1] * x, p[2] * x, x]; })), KU = ku, KV = kv, ok = true;
      if (!clampedAlready(du, ku)) {   // along u: each column of the net is one curve
        const cols = H[0].map((_, j) => clampH(du, ku, H.map((row) => row[j])));
        if (cols.some((g) => !g)) ok = false; else { KU = cols[0].U; H = cols[0].Pw.map((_, i) => cols.map((g) => g.Pw[i])); }
      }
      if (ok && !clampedAlready(dv, kv)) {
        const rows = H.map((row) => clampH(dv, kv, row));
        if (rows.some((g) => !g)) ok = false; else { KV = rows[0].U; H = rows.map((g) => g.Pw); }
      }
      if (ok) { const s = S.fromHGrid(du, dv, KU, KV, H); return S.cleanSurface({ degU: du, degV: dv, cvs: s.cvs, knotsU: KU, knotsV: KV, w: w ? s.w : null }); }
    }
    return S.cleanSurface({ degU: du, degV: dv, cvs: net, knotsU: ku, knotsV: kv, w });
  };
  const surfaceOf = (e) => {
    const plain = part(e, 'B_SPLINE_SURFACE_WITH_KNOTS');
    if (plain && plain.params.length >= 13 && !e.parts) {
      const [, du, dv, net, , , , , mu, mv, ku, kv] = plain.params;
      return nurbsSurface(du, dv, net.map(pts), expand(mu, ku), expand(mv, kv), null);
    }
    const own = !e.parts && /^(UNIFORM|QUASI_UNIFORM|BEZIER)_SURFACE$/.exec(e.type || '');
    if (own) { const [, du, dv, net] = e.params, P = net.map(pts); return nurbsSurface(du, dv, P, impliedKnots(own[1], du, P.length), impliedKnots(own[1], dv, P[0].length), null); }
    const bs = part(e, 'B_SPLINE_SURFACE'), wk = part(e, 'B_SPLINE_SURFACE_WITH_KNOTS'), rat = part(e, 'RATIONAL_B_SPLINE_SURFACE');
    if (bs) {
      const [du, dv, net] = bs.params, P = net.map(pts), kind = SUB.find((k) => part(e, k + '_SURFACE'));
      const ku = wk ? expand(wk.params[0], wk.params[2]) : kind ? impliedKnots(kind, du, P.length) : null, kv = wk ? expand(wk.params[1], wk.params[3]) : kind ? impliedKnots(kind, dv, P[0].length) : null;
      if (!ku || !kv) return null;
      return nurbsSurface(du, dv, P, ku, kv, rat ? rat.params[0].map((r) => r.map(num)) : null);
    }
    return null;
  };
  // ---- 0.9 DC.54 (real files): the edges and surfaces other programs write. A real STEP file's faces are mostly planes, cylinders, cones, spheres and
  // tori bounded by LINE and CIRCLE edges; the reader used to take only B-spline faces and B-spline edges, so a file of those came back empty and a
  // B-spline face with a LINE or CIRCLE edge came back with no trim (the whole patch). Analytic surfaces become exact rational patches of the face's
  // extent (a full turn where it turns), trimmed by the face's own loops through the same trim code as any face.
  const vec3 = (r) => { const d = get(r); const c = d && d.params && d.params[1]; return Array.isArray(c) && c.length >= 3 ? [num(c[0]), num(c[1]), num(c[2])] : null; };   // DIRECTION / VECTOR direction
  const pointAt = (r) => { const p = get(r), c = p && p.params && p.params[1]; return Array.isArray(c) ? [num(c[0]) * unit, num(c[1]) * unit, num(c[2] ?? 0) * unit] : null; };
  const vertexAt = (r) => { const v = get(r); return v ? pointAt(v.params && v.params[1]) : null; };
  /** AXIS2_PLACEMENT_3D → { o, x, y, z } (right-handed, unit axes; a missing axis is Z, a missing reference direction any perpendicular). */
  const frameOf = (ref) => {
    const a = get(ref); if (!a || a.type !== 'AXIS2_PLACEMENT_3D') return null;
    const o = pointAt(a.params[1]);
    if (!o) return null;
    let z = vec3(a.params[2]) || [0, 0, 1]; z = V.norm(z);
    let x = vec3(a.params[3]);
    if (!x || V.len(V.sub(x, V.mul(z, V.dot(x, z)))) < 1e-9) x = Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    x = V.norm(V.sub(x, V.mul(z, V.dot(x, z))));
    return { o, x, y: V.cross(z, x), z };
  };
  /** s-3233: the 3D curve an edge runs on: under a curve that also lies on surfaces, and under a TRIMMED_CURVE (the edge's own vertices say where
   *  it starts and stops; a trim written against its basis turns the sense round). → { ce, turned } */
  const basisOf = (ref) => {
    let ce = get(ref), turned = false;
    for (let k = 0; ce && k < 4; k++) {
      if (ce.type === 'SURFACE_CURVE' || ce.type === 'SEAM_CURVE' || ce.type === 'INTERSECTION_CURVE') ce = get(ce.params[1]);
      else if (ce.type === 'TRIMMED_CURVE') { if (ce.params[4] && ce.params[4].enum === 'F') turned = !turned; ce = get(ce.params[1]); }
      else break;
    }
    return { ce, turned };
  };
  /**
   * The stretch of a B-spline curve one edge uses, and which way: { cv, lo, hi, fwd } — the edge runs from its first vertex P1 to its
   * second P2 along rising parameter (fwd) or falling. On an open curve the two vertices say it. On a CLOSED curve they cannot (both
   * ways round join them, and a whole closed curve starts and ends at one point): there the file's own word decides (`same`: the
   * edge runs the way the curve does), and a stretch that passes the curve's own start is made one curve (reseam). Before 0.17 the
   * way round a closed curve was taken from which end lay nearer, a comparison of two equal numbers: such an edge came out either
   * way round, its faces' loops with it, and the solid measured wrong (a loft read 86 % small).
   */
  const bsRange = (cv, P1, P2, same) => {
    const [a, b] = C.domain(cv), A = C.point(cv, a), Bq = C.point(cv, b);
    const near = 1e-6 * Math.max(1, V.dist(P1, P2), V.dist(A, C.point(cv, (a + b) / 2))), eps = 1e-9 * (b - a);
    const whole = { cv, lo: a, hi: b, fwd: same };
    if (V.dist(A, Bq) > near) {
      if (V.dist(A, P1) <= near && V.dist(Bq, P2) <= near) return { ...whole, fwd: true };
      if (V.dist(A, P2) <= near && V.dist(Bq, P1) <= near) return { ...whole, fwd: false };
      const qa = C.closestParam(cv, P1), qb = C.closestParam(cv, P2);
      if (qa.d > near || qb.d > near || Math.abs(qa.u - qb.u) <= eps) { const d1 = V.dist(A, P1), d2 = V.dist(Bq, P1); return Math.abs(d1 - d2) > near ? { ...whole, fwd: d1 < d2 } : whole; }
      return { cv, lo: Math.min(qa.u, qb.u), hi: Math.max(qa.u, qb.u), fwd: qa.u < qb.u };
    }
    const seam = (u) => u <= a + eps || u >= b - eps;
    if (V.dist(P1, P2) <= near) {   // the whole closed curve, from the edge's one vertex
      const q = C.closestParam(cv, P1);
      if (q.d > near || seam(q.u)) return whole;
      const w = reseam(cv, q.u);
      return w ? { cv: w, lo: q.u, hi: q.u + (b - a), fwd: same } : whole;
    }
    const qa = C.closestParam(cv, P1), qb = C.closestParam(cv, P2);
    if (qa.d > near || qb.d > near) return whole;
    // a vertex on the curve's own start is its start or its end, whichever the way of the edge needs
    const ua = seam(qa.u) ? (same ? a : b) : qa.u, ub = seam(qb.u) ? (same ? b : a) : qb.u;
    const [from, to] = same ? [ua, ub] : [ub, ua];   // the stretch in rising parameter
    if (to > from + eps) return { cv, lo: from, hi: to, fwd: same };
    const w = reseam(cv, from);
    return w ? { cv: w, lo: from, hi: to + (b - a), fwd: same } : whole;
  };
  /**
   * One EDGE_CURVE, read once for both of its faces: { a, b (vertex refs), P1, P2, c (the curve's record), t: [lo, hi], fwd (the edge
   * runs lo → hi from its first vertex to its second), soft (a B-spline: may be given the exact curve of its two faces), pts (its
   * points from the first vertex to the second), sag (the area between those points' chords and the curve: what a face bounded by
   * the chords differs from the face by) }. null: a curve kind that is not read.
   */
  const edgeCache = new Map();
  const edgeData = (ref) => {
    const key = ref && ref.ref;
    if (edgeCache.has(key)) return edgeCache.get(key);
    let out = null;
    const ed = get(ref);
    if (ed && ed.type === 'EDGE_CURVE') {
      const { ce, turned } = basisOf(ed.params[3]);
      const P1 = vertexAt(ed.params[1]), P2 = vertexAt(ed.params[2]), same = !(ed.params[4] && ed.params[4].enum === 'F') !== turned;
      if (ce && P1 && P2) {
        const base = { a: ed.params[1].ref, b: ed.params[2].ref, P1, P2 };
        if (ce.type === 'LINE') {
          const p0 = pointAt(ce.params[1]), vv = get(ce.params[2]), d = vv && vec3(vv.params[1]);
          if (p0 && d && V.len(d) > 0) { const c = AN.line(p0, d), ta = AN.cparam(c, P1), tb = AN.cparam(c, P2); if (ta !== tb) out = { ...base, c, t: [Math.min(ta, tb), Math.max(ta, tb)], fwd: ta < tb, pts: [P1, P2], sag: 0 }; }
        } else if (ce.type === 'CIRCLE' || ce.type === 'ELLIPSE') {
          const f = frameOf(ce.params[1]), ra = num(ce.params[2]) * unit, rb = ce.type === 'ELLIPSE' ? num(ce.params[3]) * unit : ra;
          if (f && ra > 0 && rb > 0) {
            const c = ra === rb ? AN.circle(f.o, f.x, f.y, ra) : AN.ellipse(f.o, f.x, f.y, ra, rb), TWO = 2 * Math.PI;
            // the edge runs from its first vertex to its second: counter-clockwise about the placement's axis when same_sense
            const [pa, pb] = same ? [P1, P2] : [P2, P1], t0 = AN.cparam(c, pa);
            let t1 = AN.cparam(c, pb);
            while (t1 <= t0 + 1e-12) t1 += TWO;
            if (base.a === base.b || V.dist(P1, P2) < 1e-9 * Math.max(ra, rb, 1)) t1 = t0 + TWO;
            const n = Math.max(4, Math.ceil((t1 - t0) / TWO * 96)), run = [];
            let sag = 0;
            for (let i = 0; i <= n; i++) run.push(AN.cpoint(c, t0 + (t1 - t0) * i / n));
            for (let i = 0; i < n; i++) sag += 2 / 3 * V.dist(V.lerp(run[i], run[i + 1], 0.5), AN.cpoint(c, t0 + (t1 - t0) * (i + 0.5) / n)) * V.dist(run[i], run[i + 1]);
            run[0] = pa; run[n] = pb;
            out = { ...base, c, t: [t0, t1], fwd: same, pts: same ? run : run.reverse(), sag };
          }
        } else {
          const cv0 = curveOf(ce);
          if (cv0) {
            const g = bsRange(cv0, P1, P2, same), cv = g.cv, us = [g.lo];
            const ks = B.distinctKnots(cv.knots).map((k) => k.u).filter((u) => u > g.lo && u < g.hi), stops = [g.lo, ...ks, g.hi];
            // its points: the corners of a degree-1 curve (exact); else each stretch between knots is halved until its chords lie
            // within a 5,000th of the curve's size of it (a whole circle written as one B-spline span had 8 points: an octagon)
            if (cv.deg === 1) for (let i = 1; i < stops.length; i++) us.push(stops[i]);
            else {
              let lo3 = [Infinity, Infinity, Infinity], hi3 = [-Infinity, -Infinity, -Infinity];
              for (const q of cv.cvs) for (let k = 0; k < 3; k++) { if (q[k] < lo3[k]) lo3[k] = q[k]; if (q[k] > hi3[k]) hi3[k] = q[k]; }
              const fine = 2e-4 * Math.max(1e-9, V.dist(lo3, hi3)), most = Math.max(4, Math.min(256, Math.floor(2048 / (stops.length - 1))));
              for (let i = 0; i + 1 < stops.length; i++) {
                const a = stops[i], b = stops[i + 1];
                let n = Math.min(4, most);
                for (;;) {
                  let worst = 0, prev = C.point(cv, a);
                  for (let j = 1; j <= n; j++) { const q = C.point(cv, a + (b - a) * j / n), m = C.point(cv, a + (b - a) * (j - 0.5) / n); worst = Math.max(worst, V.dist(m, V.lerp(prev, q, 0.5))); prev = q; }
                  if (worst <= fine || n * 2 > most) break;
                  n *= 2;
                }
                for (let j = 1; j <= n; j++) us.push(a + (b - a) * j / n);
              }
            }
            const run = us.map((u) => C.point(cv, u));
            let sag = 0;
            if (cv.deg > 1) for (let i = 0; i + 1 < us.length; i++) sag += 2 / 3 * V.dist(V.lerp(run[i], run[i + 1], 0.5), C.point(cv, (us[i] + us[i + 1]) / 2)) * V.dist(run[i], run[i + 1]);
            out = { ...base, c: AN.bsplineCurve(cv, 0), t: [g.lo, g.hi], fwd: g.fwd, soft: true, pts: g.fwd ? run : run.reverse(), sag };
          }
        }
      }
    }
    edgeCache.set(key, out);
    return out;
  };
  /** The face's bounds as 3D point loops, in the way each is walked: [{ pts3, b, sag }]; `missing`: edges of them that would not read. */
  const loopsPts = (face) => {
    const out = [];
    out.missing = 0; out.sag = 0; out.seams = [];
    for (const br of face.params[1] || []) {
      const b = get(br), lp = b && get(b.params[1]);
      if (!lp || lp.type !== 'EDGE_LOOP') continue;
      const pts3 = [], ways = new Map(), used = new Map();
      let sag = 0, size = 0;
      for (const oer of lp.params[1] || []) {
        const oe = get(oer), ed = oe && oe.type === 'ORIENTED_EDGE' ? edgeData(oe.params[3]) : null;
        if (!ed) { out.missing++; continue; }
        const fwd = !(oe.params[4] && oe.params[4].enum === 'F'), n = ed.pts.length;
        // an edge the loop runs both ways is the surface's own seam, as the writer laid the surface out
        { const key = oe.params[3].ref, was = ways.get(key); if (was !== undefined && was !== fwd && n >= 3) out.seams.push([ed.pts[n >> 2], ed.pts[n >> 1], ed.pts[n - 1 - (n >> 2)]]); ways.set(key, fwd); }
        sag += ed.sag;
        used.set(oe.params[3].ref, (used.get(oe.params[3].ref) || 0) + (fwd ? 1 : -1));
        for (let i = 0; i < n; i++) { const q = ed.pts[fwd ? i : n - 1 - i]; if (!pts3.length || V.dist(pts3[pts3.length - 1], q) > 1e-9 * Math.max(1, size)) { pts3.push(q); size = Math.max(size, Math.abs(q[0]), Math.abs(q[1]), Math.abs(q[2])); } }
      }
      if (pts3.length > 1 && V.dist(pts3[0], pts3[pts3.length - 1]) < 1e-9 * Math.max(1, size)) pts3.pop();
      // a bound of seams only (every edge run once each way) cuts nothing from a closed surface
      if (pts3.length >= 3) { out.push({ pts3, b, sag, seamOnly: used.size > 0 && [...used.values()].every((n) => n === 0) }); out.sag += sag; }
    }
    return out;
  };
  const rotM = (o, z, th) => {   // the turn by th about the axis (o, z), as 16 numbers row by row
    const c = Math.cos(th), s = Math.sin(th), k = 1 - c, [x, y, w] = z;
    const R = [[c + x * x * k, x * y * k - w * s, x * w * k + y * s], [y * x * k + w * s, c + y * y * k, y * w * k - x * s], [w * x * k - y * s, w * y * k + x * s, c + w * w * k]];
    const t = V.sub(o, R.map((r) => V.dot(r, o)));
    return [...R[0], t[0], ...R[1], t[1], ...R[2], t[2], 0, 0, 0, 1];
  };
  /** Where a set of angles leaves its widest gap: { start (the angle after the gap), span (the rest of the turn) }, or null when they go all round. */
  const arcOf = (angles, least) => {
    const TWO = 2 * Math.PI, a = angles.map((x) => x - TWO * Math.floor(x / TWO)).sort((x, y) => x - y);
    let gap = -1, at = 0;
    for (let i = 0; i < a.length; i++) { const nx = i + 1 < a.length ? a[i + 1] : a[0] + TWO; if (nx - a[i] > gap) { gap = nx - a[i]; at = i; } }
    return gap > least ? { start: a[(at + 1) % a.length], span: TWO - gap } : null;
  };
  /**
   * Where a patch that goes all the way round may start: at `at` (an angle) when no bound of the face lies across it, else in the
   * middle of the widest gap the bounds leave. `runs`: the angles of each bound's points in turn (NaN: a point on the axis). A bound
   * that goes once round (a rim) is crossed by any seam and counts for nothing. Where the bounds leave no gap: `at`.
   */
  const clearOf = (runs, at) => {
    const TWO = 2 * Math.PI, spans = [];
    for (const run of runs) {
      let cur = null, whole = run.length > 0;
      const mine = [];
      for (const a of run) {
        if (Number.isNaN(a)) { cur = null; whole = false; continue; }
        if (!cur) mine.push(cur = { lo: a, hi: a, x: a });
        else { const d = a - cur.x; cur.x += d - TWO * Math.round(d / TWO); cur.lo = Math.min(cur.lo, cur.x); cur.hi = Math.max(cur.hi, cur.x); }
      }
      if (whole) { const c = mine[0], d = run[0] - c.x; if (Math.abs(c.x + d - TWO * Math.round(d / TWO) - run[0]) > Math.PI) continue; }
      spans.push(...mine);
    }
    const past = (a, lo) => { const d = (a - lo) / TWO; return (d - Math.floor(d)) * TWO; };
    if (!spans.some((s) => { const d = past(at, s.lo); return d > 1e-9 && d < s.hi - s.lo - 1e-9; })) return at;
    for (const s of spans) { const lo = past(s.lo, 0); s.hi += lo - s.lo; s.lo = lo; }
    spans.sort((a, b) => a.lo - b.lo);
    let end = Math.max(...spans.map((s) => s.hi)) - TWO, best = -1e-9, start = at;
    for (const s of spans) { if (s.lo - end > best) { best = s.lo - end; start = (s.lo + end) / 2; } end = Math.max(end, s.hi); }
    return start;
  };
  /** The curve a swept surface is made from, as a NURBS curve: a B-spline, a circle or an ellipse whole, a line between the two given reaches. */
  const sweptCurve = (ref, lineReach) => {
    const { ce } = basisOf(ref);
    if (!ce) return null;
    if (ce.type === 'LINE') {
      const p0 = pointAt(ce.params[1]), vv = get(ce.params[2]), d = vv && vec3(vv.params[1]);
      if (!p0 || !d || !(V.len(d) > 0)) return null;
      const dn = V.norm(d), r = lineReach(p0, dn);
      return r && r[1] - r[0] > 1e-12 ? C.line(V.add(p0, V.mul(dn, r[0])), V.add(p0, V.mul(dn, r[1]))) : null;
    }
    if (ce.type === 'CIRCLE' || ce.type === 'ELLIPSE') {
      const f = frameOf(ce.params[1]), ra = num(ce.params[2]) * unit, rb = ce.type === 'ELLIPSE' ? num(ce.params[3]) * unit : ra;
      if (!f || !(ra > 0) || !(rb > 0)) return null;
      const c = C.arc(f.o, f.x, f.y, ra, 0, 2 * Math.PI);
      // an ellipse is the circle of its first radius drawn out along its second axis (an affine map keeps a NURBS curve exact)
      return ra === rb ? c : { ...c, cvs: c.cvs.map((p) => { const q = V.sub(p, f.o), y = V.dot(q, f.y); return V.add(p, V.mul(f.y, y * (rb / ra - 1))); }) };
    }
    return curveOf(ce);
  };
  /**
   * 0.17: SURFACE_OF_LINEAR_EXTRUSION and SURFACE_OF_REVOLUTION (ISO 10303-42 swept_surface: the curve moved along a direction, or
   * turned about an axis) as the exact patch that covers the face: the extrusion of a curve is a NURBS patch of degree 1 across, its
   * revolution a rational patch of degree 2 round the axis (construct.extrude / construct.revolve; nothing is fitted). They used to
   * be left out: a revolved or extruded body of a spline outline lost its side faces (read 96 % small, or refused as empty).
   * The patch is cut to the face: along the sweep by the face's own bounds, round a closed outline or a full turn it starts where
   * the face's bounds leave their widest gap (else at the face's first boundary point, where a writer puts the seam).
   */
  const sweptPatch = (se, loops) => {
    if (!loops.length) return null;
    const all = loops.flatMap((l) => l.pts3);
    let far = 0; const mid = [0, 0, 0];
    for (const p of all) for (let k = 0; k < 3; k++) mid[k] += p[k] / all.length;
    for (const p of all) far = Math.max(far, V.dist(p, mid));
    if (!(far > 0)) return null;
    // a line's reach: every point of it nearer the face's points than they lie apart (the face is cut to its bounds afterwards)
    const reachBall = (p0, d) => { const t = V.dot(V.sub(mid, p0), d), h2 = Math.max(0, V.dot(V.sub(mid, p0), V.sub(mid, p0)) - t * t), R = 4 * far + Math.sqrt(h2); return [t - R, t + R]; };
    const closedCurve = (c) => { const [a, b] = C.domain(c); return V.dist(C.point(c, a), C.point(c, b)) <= 1e-9 * (1 + far); };
    /** The outline cut to the stretch u0 … u1 the face uses; a closed one is started where the face's bounds leave their widest gap. */
    const cutOutline = (c, us) => {
      const [a, b] = C.domain(c), P = b - a;
      if (closedCurve(c)) {
        const arc = arcOf(us.map((u) => (u - a) / P * 2 * Math.PI), Math.PI / 9);
        const at = arc ? a + arc.start / (2 * Math.PI) * P : us[0];
        let w = c, lo = a;
        if (at > a + 1e-9 * P && at < b - 1e-9 * P) { const r = reseam(c, at); if (r) { w = r; lo = at; } }
        if (arc && arc.span < 2 * Math.PI * (1 - 1e-9)) { const hi = lo + arc.span / (2 * Math.PI) * P; if (hi < lo + P - 1e-9 * P) w = C.segment(w, lo, hi); }
        return w;
      }
      let lo = Infinity, hi = -Infinity;
      for (const u of us) { if (u < lo) lo = u; if (u > hi) hi = u; }
      if (!(hi - lo > 1e-9 * P)) return null;
      return C.segment(c, Math.max(a, lo), Math.min(b, hi));
    };
    if (se.type === 'SURFACE_OF_LINEAR_EXTRUSION') {
      const vv = get(se.params[2]), d0 = vv && vec3(vv.params[1]);
      if (!d0 || !(V.len(d0) > 0)) return null;
      const d = V.norm(d0), flat = (p) => V.sub(p, V.mul(d, V.dot(p, d)));
      const c = sweptCurve(se.params[1], reachBall);
      if (!c) return null;
      // each boundary point: where on the outline (the nearest point of the outline seen along the direction), and how far along
      const shadow = { ...c, cvs: c.cvs.map(flat) }, us = [], hs = [];
      let u0 = null;
      for (const q of all) { const r = C.closestParam(shadow, flat(q), u0 == null ? {} : { u0 }); if (r.d > 1e-4 * (1 + far)) { const again = C.closestParam(shadow, flat(q)); if (again.d > 1e-4 * (1 + far)) return null; r.u = again.u; } u0 = r.u; us.push(r.u); hs.push(V.dot(V.sub(q, C.point(c, r.u)), d)); }
      let h0 = Infinity, h1 = -Infinity;
      for (const h of hs) { if (h < h0) h0 = h; if (h > h1) h1 = h; }
      const cut = cutOutline(c, us);
      if (!cut || !(h1 - h0 > 1e-9 * (1 + far))) return null;
      return CO.extrude({ ...cut, cvs: cut.cvs.map((p) => V.add(p, V.mul(d, h0))) }, V.mul(d, h1 - h0)).surface;
    }
    if (se.type === 'SURFACE_OF_REVOLUTION') {
      const ax = get(se.params[2]);
      if (!ax || ax.type !== 'AXIS1_PLACEMENT') return null;
      const o = pointAt(ax.params[1]), z0 = vec3(ax.params[2]) || [0, 0, 1];
      if (!o || !(V.len(z0) > 0)) return null;
      const z = V.norm(z0), X = V.perp(z), Y = V.cross(z, X);
      const cyl = (p) => { const q = V.sub(p, o), h = V.dot(q, z), x = V.dot(q, X), y = V.dot(q, Y); return { h, rho: Math.hypot(x, y), th: Math.atan2(y, x) }; };
      const c = sweptCurve(se.params[1], reachBall);
      if (!c) return null;
      // each boundary point: where on the outline (the outline's point at the same height and distance from the axis), and its angle from there
      const [a, b] = C.domain(c), ks = B.distinctKnots(c.knots).map((k) => k.u), tab = [];
      for (let i = 0; i + 1 < ks.length; i++) for (let j = 0; j < 16; j++) { const u = ks[i] + (ks[i + 1] - ks[i]) * j / 16; tab.push([u, cyl(C.point(c, u))]); }
      tab.push([b, cyl(C.point(c, b))]);
      const off = (u, g) => { const m = cyl(C.point(c, u)); return Math.hypot(m.h - g.h, m.rho - g.rho); };
      const us = [], ths = [];
      for (const q of all) {
        const g = cyl(q);
        let best = 0, bd = Infinity;
        for (let i = 0; i < tab.length; i++) { const dd = Math.hypot(tab[i][1].h - g.h, tab[i][1].rho - g.rho); if (dd < bd) { bd = dd; best = i; } }
        // golden section between the neighbours of the nearest table entry
        let lo = tab[Math.max(0, best - 1)][0], hi = tab[Math.min(tab.length - 1, best + 1)][0];
        const G = (Math.sqrt(5) - 1) / 2;
        let x1 = hi - G * (hi - lo), x2 = lo + G * (hi - lo), f1 = off(x1, g), f2 = off(x2, g);
        for (let it = 0; it < 60 && hi - lo > 1e-13 * (b - a); it++) { if (f1 < f2) { hi = x2; x2 = x1; f2 = f1; x1 = hi - G * (hi - lo); f1 = off(x1, g); } else { lo = x1; x1 = x2; f1 = f2; x2 = lo + G * (hi - lo); f2 = off(x2, g); } }
        const u = (lo + hi) / 2;
        if (off(u, g) > 1e-4 * (1 + far)) return null;
        us.push(u);
        if (g.rho > 1e-9 * (1 + far)) ths.push(g.th - cyl(C.point(c, u)).th);
      }
      const cut = cutOutline(c, us);
      if (!cut || !ths.length) return null;
      const arc = arcOf(ths, Math.PI / 9), start = arc ? arc.start : ths[0], span = arc ? Math.min(2 * Math.PI, arc.span) : 2 * Math.PI;
      if (!(span > 1e-9)) return null;
      return CO.revolve(C.transform(cut, rotM(o, z, start)), o, z, span).surface;
    }
    return null;
  };
  /** An analytic face surface as an exact patch covering the face (null when it is not one, or the face has no bound to size it by). */
  const analyticPatch = (se, loops, whole = false) => {
    if (!['PLANE', 'CYLINDRICAL_SURFACE', 'CONICAL_SURFACE', 'SPHERICAL_SURFACE', 'TOROIDAL_SURFACE'].includes(se.type)) return null;
    const f = frameOf(se.params[1]);
    if (!f) return null;
    const closedFace = se.type === 'SPHERICAL_SURFACE' || se.type === 'TOROIDAL_SURFACE';   // a whole sphere or torus has only seam and degenerate edges: no loop of points
    if (!loops.length && !closedFace) return null;
    const lo = (p) => V.dot(V.sub(p, f.o), f.z);
    const r = num(se.params[2]) * unit;
    if (se.type === 'PLANE') {
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const l of loops) for (const p of l.pts3) { const d = V.sub(p, f.o), u = V.dot(d, f.x), v = V.dot(d, f.y); if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
      if (!(u1 - u0 > 1e-9) || !(v1 - v0 > 1e-9)) return null;
      const at = (u, v) => V.add(f.o, V.add(V.mul(f.x, u), V.mul(f.y, v)));
      const surface = CO.planarPatch([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]);
      // the patch's own (u, v) of a point, in closed form: a plate's face with thousands of holes needs no search for each point
      surface.uvOf = (p) => { const d = V.sub(p, f.o); return { u: (V.dot(d, f.x) - u0) / (u1 - u0), v: (V.dot(d, f.y) - v0) / (v1 - v0), d: Math.abs(V.dot(d, f.z)) }; };
      surface.uvOf.flat = true;
      return surface;
    }
    const all = loops.flatMap((l) => l.pts3), TWO = 2 * Math.PI, far = Math.max(r, 1);
    // Round the axis the patch covers what the face covers: from where the face's bounds leave their widest gap, for the rest of the
    // turn (0.17: a full turn was always made, started at the first boundary point; a face that did not start there, the bend of a
    // swept pipe or a fillet, had its bounds cut by the patch's own seam). A face that goes all the way round starts at the seam
    // the file wrote (an edge its loop runs both ways), else at its first boundary point.
    const radial = (p) => { const d = V.sub(p, f.o); return V.sub(d, V.mul(f.z, V.dot(d, f.z))); };
    const theta = (p) => { const q = radial(p); return V.len(q) > 1e-6 * far ? Math.atan2(V.dot(q, f.y), V.dot(q, f.x)) : NaN; };
    const steady = (fn) => { for (const sp of loops.seams || []) { const a = sp.map(fn).filter((x) => !Number.isNaN(x)); if (a.length >= 2 && a.every((x) => Math.abs(Math.sin((x - a[0]) / 2)) < 1e-7)) return a[0]; } return null; };
    const turn = (fn) => {
      const as = all.map(fn).filter((x) => !Number.isNaN(x));
      if (!as.length) return { start: 0, span: TWO };
      const arc = arcOf(as, Math.PI / 9), seam = arc ? null : steady(fn);
      // `whole`: the face is what its bounds leave of the whole surface; the seam goes where the bounds are not
      if (arc && whole) return { start: arc.start + arc.span + (TWO - arc.span) / 2, span: TWO };
      // bounds at two angles only (a torus between two of its circles, with no seam written): either arc between them could be
      // the face. Which one is told by the side the face lies on of its bounds (a point just inside each, `loops.hints`); the
      // shorter one was taken, and a torus cut by a plane came back as the part that was cut away.
      if (arc && loops.hints) {
        const near = (x, a) => Math.abs(Math.sin((x - a) / 2)) < 1e-6, end = arc.start + arc.span;
        if (as.every((x) => near(x, arc.start) || near(x, end))) {
          let vote = 0;
          for (const h of loops.hints) {
            const a = fn(h.p), b = fn(h.q);
            if (Number.isNaN(a) || Number.isNaN(b)) continue;
            let d = b - a; d -= TWO * Math.round(d / TWO);
            if (Math.abs(d) < 1e-9) continue;
            // (the point is the middle of a chord, a little off its bound: the nearer end is its bound's)
            if (Math.abs(Math.sin((a - arc.start) / 2)) <= Math.abs(Math.sin((a - end) / 2))) vote += d > 0 ? 1 : -1; else vote += d < 0 ? 1 : -1;
          }
          if (vote < 0) return { start: end, span: TWO - arc.span };
        }
      }
      return arc ? { start: arc.start, span: Math.min(TWO, arc.span) } : { start: seam != null ? seam : clearOf(loops.map((l) => l.pts3.map(fn)), as[0]), span: TWO };
    };
    const th = turn(theta);
    { const x = V.add(V.mul(f.x, Math.cos(th.start)), V.mul(f.y, Math.sin(th.start))); f.x = V.norm(x); f.y = V.cross(f.z, f.x); }
    const zs = all.map(lo);
    let z0 = Infinity, z1 = -Infinity;
    for (const zz of zs) { if (zz < z0) z0 = zz; if (zz > z1) z1 = zz; }
    const at = (rad, zz) => V.add(f.o, V.add(V.mul(f.x, rad), V.mul(f.z, zz)));
    let profile;
    if (se.type === 'CYLINDRICAL_SURFACE') { if (!(r > 0) || !(z1 - z0 > 1e-9)) return null; profile = C.line(at(r, z0), at(r, z1)); }
    else if (se.type === 'CONICAL_SURFACE') {
      const k = Math.tan(num(se.params[3]) * angleUnit), rad = (zz) => r + zz * k;   // semi-angle in radians (the file's plane angle unit: radians for the SI case)
      // bounds at one height only (a cone that ends in its apex: the apex is no edge): the face runs from there to the apex
      if (!zs.length) { z0 = 0; z1 = 0; }
      if (!(z1 - z0 > 1e-9) && Math.abs(k) > 1e-12) { const zA = -r / k; z0 = Math.min(z0, zA); z1 = Math.max(z1, zA); }
      else if (Math.abs(k) > 1e-12 && loops.inward) {
        // 0.17: bounds that stop short of the apex while the face goes on past the one nearest to it (a cone with a hole through
        // its side, the apex no edge of the file): the face runs to the apex too. Told by the side the face lies on of that bound.
        const zA = -r / k, up = zA > z1 ? 1 : zA < z0 ? -1 : 0;
        if (up) {
          let bl = null, bi = -1, bz = -Infinity;
          for (const l of loops) l.pts3.forEach((p, i) => { const zz = lo(p) * up; if (zz > bz) { bz = zz; bl = l; bi = i; } });
          const v = bl ? loops.inward(bl, bi) : null;
          if (v && V.dot(v, f.z) * up > 0.5) { if (up > 0) z1 = zA; else z0 = zA; }
        }
      }
      if (!(z1 - z0 > 1e-9) || !(Math.max(rad(z0), rad(z1)) > 0)) return null;
      profile = C.line(at(Math.max(rad(z0), 0), z0), at(Math.max(rad(z1), 0), z1));
    } else if (se.type === 'SPHERICAL_SURFACE') { if (!(r > 0)) return null; profile = C.arc(f.o, f.x, f.z, r, -Math.PI / 2, Math.PI / 2); }
    else {
      const r2 = num(se.params[3]) * unit; if (!(r > 0) || !(r2 > 0)) return null;
      // round the tube the same: the angle of each boundary point about the tube's centre line
      const phi = (p) => { const q = radial(p), d = V.len(q) - r, h = lo(p); return Math.hypot(d, h) > 1e-6 * r2 ? Math.atan2(h, d) : NaN; };
      const ph = turn(phi);
      profile = C.arc(V.add(f.o, V.mul(f.x, r)), f.x, f.z, r2, ph.start, ph.start + ph.span);
    }
    return CO.revolve(profile, f.o, f.z, th.span).surface;
  };
  const SWEPT = ['SURFACE_OF_LINEAR_EXTRUSION', 'SURFACE_OF_REVOLUTION'], ELEM = ['CYLINDRICAL_SURFACE', 'CONICAL_SURFACE', 'SPHERICAL_SURFACE', 'TOROIDAL_SURFACE'];
  /** The normal the file gives an elementary surface at p: away from its axis (a sphere's: from its centre; a torus's: from its centre line). */
  const elemNormal = (se, p) => {
    const f = frameOf(se.params[1]);
    if (!f) return null;
    const d = V.sub(p, f.o), q = V.sub(d, V.mul(f.z, V.dot(d, f.z)));
    if (se.type === 'SPHERICAL_SURFACE') return V.norm(d);
    if (se.type === 'TOROIDAL_SURFACE') return V.norm(V.sub(d, V.mul(V.norm(q), num(se.params[2]) * unit)));
    if (se.type === 'CONICAL_SURFACE') { const a = num(se.params[3]) * angleUnit; return V.norm(V.sub(V.mul(V.norm(q), Math.cos(a)), V.mul(f.z, Math.sin(a)))); }
    return V.norm(q);
  };
  /**
   * The normal the FILE gives a swept surface at the patch's (u, v) (ISO 10303-42): a linear extrusion is σ(u, v) = λ(u) + v·V, its
   * normal λ′ × V; a revolution is λ(v) turned by the angle u about the axis, its normal (axis × radius) × λ′. The patch runs along
   * the outline λ in its own u, the way the file's curve runs (sweptCurve keeps it), so λ′ is the patch's Su.
   */
  const fileNormal = (se, s, u, v) => {
    const n = S.normal(s, u, v);
    try {
      const p = S.point(s, u, v), { turned } = basisOf(se.params[1]), D1 = S.derivs(s, u, v, 1);
      const along = turned ? V.mul(D1[1][0], -1) : D1[1][0];
      let fn;
      if (se.type === 'SURFACE_OF_LINEAR_EXTRUSION') fn = V.cross(along, V.norm(vec3(get(se.params[2]).params[1])));
      else { const ax = get(se.params[2]), o = pointAt(ax.params[1]), z = V.norm(vec3(ax.params[2]) || [0, 0, 1]); fn = V.cross(V.cross(z, V.sub(p, o)), along); }
      return V.len(fn) > 0 ? V.norm(fn) : n;
    } catch { return n; }
  };
  const nameOf = (e) => { const p = part(e, 'REPRESENTATION_ITEM') || e; const s = p && p.params && p.params[0]; return s && typeof s.str === 'string' ? s.str : ''; };
  const cleanId = (x) => (typeof x === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(x) ? x : null);
  const cleanName = (x) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, D.CAPS.name) : '');
  /**
   * One face of the file as a patch and its trim: { s, trim, loops } or null (a surface or bound that is not read: the face is left
   * out and the others stay). `turned`: its bounds run the other way round than the file says (see topologyFor).
   */
  const buildFace = (e, turned = false) => {
    const se = get(e.params[2]);
    let s = null, loops = null, trim = null, uvOf = null;
    try {
      if (se) {
        loops = loopsPts(e);
        if (ELEM.includes(se.type)) {
          // a point just inside the face beside each bound: the face lies to the left of its bound, seen from where it looks
          const sense = e.params[3] && e.params[3].enum === 'F' ? -1 : 1;
          loops.hints = [];
          // (into the face from the bound's point i, across the bound: null where it cannot be told)
          loops.inward = (l, i) => {
            const { pts3, b } = l, back = !!(b.params[2] && b.params[2].enum === 'F') !== turned, n = pts3.length;
            const a = pts3[(i + n - 1) % n], c = pts3[(i + 1) % n], nf = elemNormal(se, pts3[i]);
            if (!nf || !(V.dist(a, c) > 0)) return null;
            const v = V.cross(V.mul(nf, sense), V.mul(V.sub(c, a), back ? -1 : 1));
            return V.len(v) > 0 ? V.norm(v) : null;
          };
          for (const { pts3, b } of loops) {
            const back = !!(b.params[2] && b.params[2].enum === 'F') !== turned, n = pts3.length;
            for (const i of [0, Math.floor(n / 2)]) {
              const a = pts3[i], c = pts3[(i + 1) % n];
              if (!a || !c || !(V.dist(a, c) > 0)) continue;
              const m = V.lerp(a, c, 0.5), nf = elemNormal(se, m);
              if (!nf) continue;
              const t = V.mul(V.sub(c, a), back ? -1 : 1), inward = V.cross(V.mul(nf, sense), t);
              if (V.len(inward) > 0) loops.hints.push({ p: m, q: V.add(m, V.mul(V.norm(inward), 0.05 * V.dist(a, c))) });
            }
          }
        }
        s = surfaceOf(se) || (SWEPT.includes(se.type) ? sweptPatch(se, loops) : analyticPatch(se, loops));
        if (s) { uvOf = s.uvOf || null; delete s.uvOf; s = S.cleanSurface(s); }
        // a cylinder, cone, sphere or torus: each boundary point's (u, v) in closed form from the surface's own record (a plate
        // with thousands of holes spent its time searching each hole's points on its wall)
        if (s && !uvOf && ELEM.includes(se.type)) { const g = AN.recognise(s); if (g.rec && g.map && g.rec.kind !== 'plane') uvOf = (p) => { const ch = AN.chart(g.rec, p), uv = AN.chartToUV(g.map, g.rec, ch[0], ch[1]); return { u: uv[0], v: uv[1], d: Math.abs(AN.sdist(g.rec, p)) }; }; }
      }
    } catch (err) { if (err && err.code === 'nurbs.err.too_many') throw err; s = null; }
    if (!s) return null;
    // the face's bounds as trim loops in (u, v): each edge's points, turned the way the oriented edge goes, projected on the surface.
    // A boundary that is the patch's own edge, or not on the surface, is not a trim.
    // (a sphere or torus: a bound made of its seams alone is no trim. Read as one, a whole torus whose seam ran "backwards" in
    // (u, v) became a hole the size of the patch: a solid of no size, s-3333)
    const whole = se.type === 'SPHERICAL_SURFACE' || se.type === 'TOROIDAL_SURFACE';
    const bounds = loops.filter((l) => !(whole && l.seamOnly)).map(({ pts3, b }) => ({ pts3, reverse: !!(b.params[2] && b.params[2].enum === 'F') !== turned, outer: /OUTER/.test(b.type || '') }));
    const sideOf = (s) => { try { const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s), u = ua + (ub - ua) * 0.37, v = va + (vb - va) * 0.41, n = S.normal(s, u, v), fn = SWEPT.includes(se.type) ? fileNormal(se, s, u, v) : ELEM.includes(se.type) ? elemNormal(se, S.point(s, u, v)) : n; return fn ? (V.dot(fn, n) < 0 ? -1 : 1) * (e.params[3] && e.params[3].enum === 'F' ? -1 : 1) : 0; } catch { return 0; } };
    const flat = !!(uvOf && uvOf.flat);
    trim = trimFromLoops(s, bounds, uvOf, flat ? 0 : sideOf(s));
    if (trim === REST) {
      // a sphere or torus less what its bounds enclose (a ball with a corner cut off): the whole surface, the bounds as holes
      trim = null;
      let s2 = null;
      if (se.type === 'SPHERICAL_SURFACE' || se.type === 'TOROIDAL_SURFACE') { try { s2 = analyticPatch(se, loops, true); if (s2) s2 = S.cleanSurface(s2); } catch { s2 = null; } }
      if (s2) { s = s2; trim = trimFromLoops(s, bounds, null, sideOf(s)); if (trim === REST) trim = null; }   // (the search: the record's map is of the smaller patch)
      else trim = trimFromLoops(s, bounds, uvOf, 0);
    }
    return { s, trim, loops };
  };
  const items = [], taken = new Set();
  const faceItem = new Map();   // ADVANCED_FACE entity → item id (for the solids below)
  const faceSag = new Map();    // item id → the area between its bounds' chords and its bounds (verifySolid)
  const ids = [...E.keys()].sort((a, b) => a - b);
  const isFace = (e) => e.type === 'ADVANCED_FACE' || e.type === 'FACE_SURFACE';
  let fileFaces = 0, cvsTotal = 0, lostCurves = 0;
  for (const id of ids) if (isFace(E.get(id))) fileFaces++;
  if (fileFaces > MAX_STEP_FACES) fail('nurbs.err.too_many', { max: MAX_STEP_FACES });
  let seenFaces = 0;
  for (const id of ids) {
    const e = E.get(id);
    if (isFace(e)) {
      seenFaces++;
      if (seenFaces % 16 === 0) { say(seenFaces, fileFaces, 'faces'); yield; }
      const made = buildFace(e);
      if (!made) continue;
      const { s, trim, loops } = made, se = get(e.params[2]);
      cvsTotal += s.cvs.length * s.cvs[0].length;
      if (cvsTotal > READ_CAPS.cvs) fail('nurbs.err.too_many', { max: READ_CAPS.cvs });
      let iid = cleanId(nameOf(se));
      if (!iid || taken.has(iid)) { let n = items.length + 1; while (taken.has('s' + n)) n++; iid = 's' + n; }
      taken.add(iid);
      items.push({ id: iid, name: cleanName(e.params[0] && e.params[0].str || ''), kind: 'surface', surface: s, ...(trim ? { trim } : {}) });
      faceItem.set(id, iid);
      faceSag.set(iid, loops.sag + (loops.missing ? Infinity : 0));
    } else if (e.type === 'GEOMETRIC_CURVE_SET') {
      for (const r of e.params[1] || []) {
        const ce = get(r);
        let c = null;
        try { c = ce ? curveOf(ce) : null; } catch { c = null; }
        if (!c) { if (ce && ce.type !== 'CARTESIAN_POINT') lostCurves++; continue; }
        let iid = cleanId(nameOf(ce));
        if (!iid || taken.has(iid)) { let n = items.length + 1; while (taken.has('c' + n)) n++; iid = 'c' + n; }
        taken.add(iid);
        items.push({ id: iid, name: '', kind: 'curve', curve: c });
      }
    }
  }
  say(fileFaces, fileFaces, 'faces');
  if (!items.length) fail('nurbs.err.step_empty');
  let doc = { ...D.newDoc(), items };
  const byId = new Map(items.map((i) => [i.id, i]));
  if (report) { report.faces = { file: fileFaces, read: faceItem.size }; report.sag = faceSag; report.lostCurves = lostCurves; }
  // closed shells of manifold solid B-reps come back as solids (0.9 SU.747c)
  // 0.12 KRN.1 phase 2: the file's own topology comes back as the solid's topology (brep.js). Each EDGE_CURVE is one edge with its
  // true curve (LINE, CIRCLE, ELLIPSE as written; a B-spline or polyline edge between two analytic faces is given the exact curve of
  // their intersection when its points lie on one, else it stays a fitted edge); loops follow the ORIENTED_EDGEs; a surface's own seam
  // (an edge used both ways in one loop) and a VERTEX_LOOP are no edges; a void's ORIENTED_CLOSED_SHELL turns its faces as it says.
  // The result is checked as untrusted topology (brep.cleanBrep); a file whose topology does not hold is found again by sewing.
  const topologyFor = (entries, its) => {
    const vOf = new Map(), vertices = [], eOf = new Map(), edges = [], users = [];
    const vid = (k, p) => { if (!vOf.has(k)) { vOf.set(k, vertices.length); vertices.push(p); } return vOf.get(k); };
    const edgeOf = (ref) => {
      if (eOf.has(ref.ref)) return eOf.get(ref.ref);
      const d = edgeData(ref);
      let out = null;
      if (d) { const a = vid(d.a, d.P1), b = vid(d.b, d.P2); out = { c: d.c, t: d.t.slice(), v: d.fwd ? [a, b] : [b, a], rev: !d.fwd, ...(d.soft ? { soft: true } : {}), i: edges.length }; edges.push(out); users.push([]); }
      eOf.set(ref.ref, out);
      return out;
    };
    const faces = [], surfaces = [];
    for (let k = 0; k < entries.length; k++) {
      const e = E.get(entries[k].face), it = its[k], se = get(e.params[2]), sense = !(e.params[3] && e.params[3].enum === 'F');
      const g = AN.recognise(it.surface), rec = g.rec && g.map ? g.rec : { kind: 'nurbs' };
      let loops = [];
      for (const br of e.params[1] || []) {
        const bd = get(br), lp = bd && get(bd.params[1]);
        if (!lp || lp.type !== 'EDGE_LOOP') continue;
        let ces = [];
        for (const oer of lp.params[1] || []) {
          const oe = get(oer), ed = oe && edgeOf(oe.params[3]);
          if (!ed) return null;
          ces.push((ed.i + 1) * ((!(oe.params[4] && oe.params[4].enum === 'F')) !== ed.rev ? 1 : -1));
        }
        if (bd.params[2] && bd.params[2].enum === 'F') ces = ces.reverse().map((x) => -x);
        ces = ces.filter((x) => !ces.includes(-x));   // the surface's own seam
        // what is left is cut into the closed loops it forms. A hole that lies across the seam is written INSIDE the bound that
        // runs along the seam (circle, seam, half the hole, seam, …), so the loops are nested: each closes as soon as it is back at
        // a vertex the run has left (0.17; brep.splitLoops cuts end to end only, and such a face lost its topology)
        const run = [];
        for (const x of ces) {
          const ed = edges[Math.abs(x) - 1], a = x > 0 ? ed.v[0] : ed.v[1], b = x > 0 ? ed.v[1] : ed.v[0];
          run.push({ x, a });
          let i = run.length - 1; while (i >= 0 && run[i].a !== b) i--;
          if (i >= 0) { const part = run.splice(i).map((r) => r.x); loops.push(part); for (const y of part) users[Math.abs(y) - 1].push(k); }
        }
        if (run.length) { const part = run.map((r) => r.x); loops.push(part); for (const y of part) users[Math.abs(y) - 1].push(k); }
      }
      // which way is out: the face's normal is its surface's (an elementary surface's points away from its axis or centre, a plane's
      // along its placement's axis, a B-spline surface's is Su × Sv) or the opposite, as the face says; a void's shell turns it again
      // (`out` is kept against the record's own normal, or for a free-form face against its patch's Su × Sv: the file's normal is
      // compared with that one at a point of the patch)
      let out = sense ? 1 : -1;
      {
        const s = it.surface, [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s), u = ua + (ub - ua) * 0.37, v = va + (vb - va) * 0.41, p = S.point(s, u, v);
        const own = rec.kind === 'nurbs' ? S.normal(s, u, v) : rec.kind === 'plane' ? rec.n : AN.normalAt(rec, p);
        const KIND = { CYLINDRICAL_SURFACE: 'cylinder', CONICAL_SURFACE: 'cone', SPHERICAL_SURFACE: 'sphere', TOROIDAL_SURFACE: 'torus' };
        let fileN = own;
        if (se && se.type === 'PLANE') { const f = frameOf(se.params[1]); if (f) fileN = f.z; }
        else if (se && KIND[se.type]) { if (rec.kind !== KIND[se.type]) fileN = elemNormal(se, p) || own; }
        else if (se && SWEPT.includes(se.type)) fileN = fileNormal(se, s, u, v);
        else fileN = S.normal(s, u, v);   // a B-spline surface: the patch is the file's surface
        if (V.dot(fileN, own) < 0) out = -out;
      }
      // a shell used the other way round (ORIENTED_CLOSED_SHELL .F., as a void is written by most kernels): every face looks the other
      // way AND every bound runs the other way. 0.17: the bounds were left as written, so a void's faces measured as negative area and
      // its volume was ADDED (a hollow box read 67 % too large, labelled exact)
      if (entries[k].flip) { out = -out; loops = loops.map((L) => L.slice().reverse().map((x) => -x)); }
      surfaces.push(rec); faces.push({ s: k, out, loops });
    }
    // 0.17: a face whose bounds all run the wrong way round. A kernel that keeps a surface in a left-handed frame writes it into
    // the file right-handed and the face's bounds with the opposite flag (seen from OpenCascade: the fillet at the foot of a
    // cylinder; its own reader goes by the region and never notices). Two faces then run their common edge the same way and the
    // topology does not hold. Where turning whole faces makes every edge run once each way, the fewer faces are turned; what was
    // turned is then proved or refuted by the solid's check (a face turned wrongly measures a negative area).
    {
      const uses = edges.map(() => []);
      faces.forEach((f, k) => f.loops.forEach((L) => L.forEach((x) => uses[Math.abs(x) - 1].push([k, Math.sign(x)]))));
      if (uses.some((u) => u.length === 2 && u[0][0] !== u[1][0] && u[0][1] === u[1][1])) {
        const adj = faces.map(() => []);
        let sound = true;
        for (const u of uses) {
          if (u.length !== 2) { if (u.length) sound = false; continue; }
          if (u[0][0] === u[1][0]) { if (u[0][1] === u[1][1]) sound = false; continue; }
          const differ = u[0][1] === u[1][1];
          adj[u[0][0]].push([u[1][0], differ]); adj[u[1][0]].push([u[0][0], differ]);
        }
        const turn = new Array(faces.length).fill(null);
        for (let k0 = 0; k0 < faces.length && sound; k0++) {
          if (turn[k0] !== null) continue;
          const group = [k0]; turn[k0] = false;
          for (let i = 0; i < group.length && sound; i++) for (const [j, differ] of adj[group[i]]) {
            const want = turn[group[i]] !== differ;
            if (turn[j] === null) { turn[j] = want; group.push(j); } else if (turn[j] !== want) sound = false;
          }
          // of the two ways to make the group hold, the one that turns fewer faces
          if (sound && group.filter((k) => turn[k]).length * 2 > group.length) for (const k of group) turn[k] = !turn[k];
        }
        if (sound) faces.forEach((f, k) => { if (turn[k]) { f.loops = f.loops.map((L) => L.slice().reverse().map((x) => -x)); f.turned = true; } });
      }
    }
    // edges written as B-splines between two analytic faces: their exact curve, when their points lie on one
    let size = 0;
    for (const it of its) size = Math.max(size, S.size(it.surface));
    for (const ed of edges) {
      if (!ed.soft || users[ed.i].length !== 2) continue;
      const [fa, fb] = users[ed.i], ra = surfaces[fa], rb = surfaces[fb];
      if (ra.kind === 'nurbs' || rb.kind === 'nurbs' || fa === fb) continue;
      const cv = ed.c.curve, [da, db] = ed.t, pts = Array.from({ length: 25 }, (_, i) => C.point(cv, da + (db - da) * i / 24));
      const x = BR.exactEdge(ra, rb, pts, 1e-9 * size, Math.max(1e-5, 1e-7 * size));
      if (!x) continue;
      // the curve's own direction may be the other way: the co-edges follow
      if (x.rev) { ed.v = [ed.v[1], ed.v[0]]; for (const f of faces) f.loops = f.loops.map((L) => L.map((ce) => (Math.abs(ce) - 1 === ed.i ? -ce : ce))); }
      ed.c = x.c; ed.t = x.t;
    }
    // a face on a curved patch that looks the other way than its bounds were written for (turned above, or in a void's shell): its
    // trim was laid out from the bounds as written and is made again the way they really run
    faces.forEach((f, k) => {
      const turned = !!f.turned !== !!entries[k].flip;
      delete f.turned;
      if (!turned || surfaces[k].kind === 'plane') return;
      const made = buildFace(E.get(entries[k].face), true);
      if (!made) return;
      const { trim: _old, ...rest } = its[k];
      its[k] = { ...rest, surface: made.s, ...(made.trim ? { trim: made.trim } : {}) };
      const g = AN.recognise(made.s), rec = g.rec && g.map ? g.rec : { kind: 'nurbs' };
      if (rec.kind === surfaces[k].kind) surfaces[k] = rec;
    });
    const used = new Set(), emap = new Map(), vmap = new Map(), E2 = [], V2 = [];
    for (const f of faces) for (const L of f.loops) for (const ce of L) used.add(Math.abs(ce) - 1);
    const vnew = (v) => { if (!vmap.has(v)) { vmap.set(v, V2.length); V2.push(vertices[v]); } return vmap.get(v); };
    edges.forEach((ed) => { if (!used.has(ed.i)) return; emap.set(ed.i, E2.length); E2.push({ c: ed.c, t: ed.t, v: [vnew(ed.v[0]), vnew(ed.v[1])] }); });
    for (const f of faces) f.loops = f.loops.map((L) => L.map((ce) => (emap.get(Math.abs(ce) - 1) + 1) * Math.sign(ce)));
    return BR.cleanBrep(JSON.parse(JSON.stringify(BR.withSig({ v: 1, surfaces, vertices: V2, edges: E2, faces }, its))), its);
  };
  const sols = [], dropped = [];
  for (const id of ids) {
    const e = E.get(id);
    if (e.type !== 'MANIFOLD_SOLID_BREP' && e.type !== 'BREP_WITH_VOIDS') continue;
    const shells = [{ sh: get(e.params[1]), flip: false }];
    if (e.type === 'BREP_WITH_VOIDS') for (const r of e.params[2] || []) { const o = get(r); if (o && o.type === 'ORIENTED_CLOSED_SHELL') shells.push({ sh: get(o.params[2]), flip: !!(o.params[3] && o.params[3].enum === 'F') }); else if (o) shells.push({ sh: o, flip: false }); }
    const entries = [];
    let inFile = 0;
    for (const { sh, flip } of shells) if (sh && sh.type === 'CLOSED_SHELL') for (const r of sh.params[1] || []) { inFile++; if (faceItem.has(r && r.ref)) entries.push({ face: r.ref, flip }); }
    const whole = shells.every(({ sh }) => sh && sh.type === 'CLOSED_SHELL') && entries.length === inFile;
    const name = cleanName(e.params[0] && e.params[0].str || '');
    if (entries.length) sols.push({ id: '', name, faces: entries.map((x) => faceItem.get(x.face)), entries: whole ? entries : null, entity: id, inFile, shells: shells.length });
    else dropped.push({ entity: id, name, why: 'faces', faces: inFile, read: 0 });
  }
  const checks = {};
  if (sols.length) {
    // a face belongs to one solid: a shell two solids name is the first one's
    const owned = new Set(), kept = [];
    for (const b of sols) {
      if (kept.length >= SO.MAX_SOLIDS) { dropped.push({ entity: b.entity, name: b.name, why: 'limit', faces: b.inFile, read: b.faces.length }); continue; }
      if (b.faces.some((f) => owned.has(f)) || new Set(b.faces).size !== b.faces.length) { dropped.push({ entity: b.entity, name: b.name, why: 'shared', faces: b.inFile, read: b.faces.length }); continue; }
      b.faces.forEach((f) => owned.add(f));
      let n = kept.length + 1; while (taken.has('b' + n)) n++;
      b.id = 'b' + n; taken.add(b.id); kept.push(b);
    }
    const out = [];
    let done = 0;
    for (const b of kept) {
      say(done++, kept.length, 'solids'); yield;
      const was = b.faces.map((f) => byId.get(f)), its = was.slice();
      let brep = null;
      if (b.entries) { try { brep = topologyFor(b.entries, its); } catch (err) { if (!(err instanceof AN.Refuse) && !(err && err.code)) throw err; } }
      if (brep && its.some((it, k) => it !== was[k])) { its.forEach((it) => byId.set(it.id, it)); doc = { ...doc, items: doc.items.map((i) => byId.get(i.id) || i) }; }
      let one = { id: b.id, name: b.name, faces: b.faces, ...(brep ? { brep } : {}) };
      if (!brep && b.entries) { try { const d1 = SO.deriveTopology({ ...doc, solids: [one] }, b.id).doc; one = SO.solid(d1, b.id) || one; } catch (err) { if (!(err && err.code)) throw err; } }
      // 0.17: no solid is handed on unchecked. One whose faces did not all read, or do not close, is no solid (its faces stay, loose);
      // one whose exact measures disagree with its faces' own keeps its faces and loses the topology that would call it exact.
      if (!b.entries) { dropped.push({ entity: b.entity, name: b.name, why: 'faces', faces: b.inFile, read: b.faces.length }); continue; }
      if (verify) {
        const chk = verifySolid({ ...doc, solids: [one] }, b.id, { sag: faceSag, shells: b.shells });
        checks[b.id] = chk;
        if (chk.why === 'open') { dropped.push({ entity: b.entity, name: b.name, why: 'open', faces: b.inFile, read: b.faces.length }); delete checks[b.id]; continue; }
        if (!chk.ok && one.brep) { one = { id: one.id, name: one.name, faces: one.faces }; }
      }
      out.push({ ...one, entity: b.entity });
    }
    say(kept.length, kept.length, 'solids');
    if (out.length) doc = { ...doc, solids: out.map(({ entity: _e, ...x }) => x) };
    if (report) report.solids = Object.fromEntries(out.map((b) => [b.id, b.entity]));
    // ---- an assembly: each solid where the file places it, once for each place (2026-12-22 s-3233 did this in lib/convert/exact.js
    // through the triangle reader; 0.17: here, so that every caller gets it — the kernel's fromStep, Heal, Open)
    if (place && out.length) {
      const where = placementsOf(E, { get, part, frameOf, num, unit });
      let made = 0, missed = 0;
      const still = (M) => M.every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-12);
      const fresh = (p) => { let n = 1; while (taken.has(p + n)) n++; taken.add(p + n); return p + n; };
      for (const b of out) {
        const list = where.get(b.entity);
        if (!list || (list.length === 1 && still(list[0]))) continue;
        yield;
        const src = SO.solid(doc, b.id), srcFaces = SO.facesOf(doc, b.id), copies = [b.id];
        for (let k = 1; k < list.length; k++) {   // the copies are taken before the first one is moved
          if (doc.items.length + srcFaces.length > MAX_STEP_FACES || SO.solids(doc).length >= SO.MAX_SOLIDS) { missed += list.length - k; break; }
          const faces = srcFaces.map((f) => ({ ...f, id: fresh('pl') })), cid = fresh('b');
          doc = { ...doc, items: doc.items.concat(faces), solids: [...SO.solids(doc), { ...src, id: cid, faces: faces.map((f) => f.id) }] };
          if (checks[b.id]) checks[cid] = { ...checks[b.id], copyOf: b.id };
          if (report && report.solids) report.solids[cid] = b.entity;
          copies.push(cid);
        }
        copies.forEach((cid, k) => {
          if (still(list[k])) { if (k) made++; return; }
          try { doc = SO.transform(doc, cid, list[k]).doc; if (k) made++; } catch (err) {
            if (!(err && err.code)) throw err;
            missed++;
            const gone = new Set(SO.solid(doc, cid).faces);
            doc = { ...doc, items: doc.items.filter((i) => !gone.has(i.id)), solids: SO.solids(doc).filter((x) => x.id !== cid) };
            delete checks[cid]; if (report && report.solids) delete report.solids[cid];
          }
        });
      }
      if (report) { report.placed = made; report.unplaced = missed; }
    }
  }
  if (report) { report.checks = checks; report.dropped = dropped; }
  // MW.1723: a shell of several faces in a shell-based surface model comes back as one stitched sheet (a CLOSED_SHELL as a closed one)
  const sheets = [];
  const inSolids = new Set(SO.solids(doc).flatMap((b) => b.faces));
  for (const id of ids) {
    const e = E.get(id);
    if (e.type !== 'SHELL_BASED_SURFACE_MODEL') continue;
    for (const r of e.params[1] || []) {
      let o = get(r), sh = o;
      if (o && (o.type === 'ORIENTED_OPEN_SHELL' || o.type === 'ORIENTED_CLOSED_SHELL')) sh = get(o.params[2]);
      if (!sh || (sh.type !== 'OPEN_SHELL' && sh.type !== 'CLOSED_SHELL')) continue;
      const faces = (sh.params[1] || []).map((f) => faceItem.get(f && f.ref)).filter((f) => f && !inSolids.has(f));
      if (faces.length < 2) continue;
      sheets.push({ name: sh.params[0] && sh.params[0].str || '', faces, closed: sh.type === 'CLOSED_SHELL' });
    }
  }
  if (sheets.length) {
    let n = 0;
    const used = new Set([...doc.items.map((i) => i.id), ...SO.solids(doc).map((b) => b.id)]);
    const list = sheets.map((x) => { do n++; while (used.has('h' + n)); return { id: 'h' + n, ...x, name: x.name || 'Sheet ' + n }; });
    const clean = SO.cleanShells(list, doc.items, SO.solids(doc));
    if (clean.length) doc = { ...doc, shells: clean };
  }
  return doc;
}

/**
 * 0.17: where a STEP file's assembly structure puts each solid (ISO 10303-43/-44: representation relationships with a transformation,
 * mapped items), as lib/step/read.js follows it for the triangles: Map(solid entity id → [16 numbers row by row, mm]), each place
 * once. A solid no placed representation names is not in the map (it stays where it was drawn). Rigid motions and mirrors only: a
 * placement with a scale is left out.
 */
function placementsOf(E, { get, part, frameOf, num, unit }) {
  const SOLID = new Set(['MANIFOLD_SOLID_BREP', 'BREP_WITH_VOIDS']);
  const isRep = (t) => t === 'SHAPE_REPRESENTATION' || /_SHAPE_REPRESENTATION$/.test(t) || t === 'SHAPE_REPRESENTATION_WITH_PARAMETERS';
  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mm = (a, b) => { const r = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += a[i * 4 + k] * b[k * 4 + j]; return r; };
  const M4 = (F) => [F.x[0], F.y[0], F.z[0], F.o[0], F.x[1], F.y[1], F.z[1], F.o[1], F.x[2], F.y[2], F.z[2], F.o[2], 0, 0, 0, 1];
  const inv = (m) => { const R = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]], t = [m[3], m[7], m[11]]; return [...R[0], -V.dot(R[0], t), ...R[1], -V.dot(R[1], t), ...R[2], -V.dot(R[2], t), 0, 0, 0, 1]; };
  const reps = new Map(), plain = [], trans = [];
  for (const [id, e] of E) {
    if (e.parts) {
      const rr = part(e, 'REPRESENTATION_RELATIONSHIP'), rt = part(e, 'REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION');
      if (rr && rt) trans.push({ r1: rr.params[2] && rr.params[2].ref, r2: rr.params[3] && rr.params[3].ref, op: rt.params[0] });
      else if (rr) plain.push([rr.params[2] && rr.params[2].ref, rr.params[3] && rr.params[3].ref]);
      else if (e.parts.some((p) => isRep(p.type))) { const r = part(e, 'REPRESENTATION'); if (r && Array.isArray(r.params[1])) reps.set(id, r.params[1].map((x) => x && x.ref).filter((x) => typeof x === 'number')); }
    } else if (isRep(e.type)) { if (Array.isArray(e.params[1])) reps.set(id, e.params[1].map((x) => x && x.ref).filter((x) => typeof x === 'number')); }
    else if (e.type === 'SHAPE_REPRESENTATION_RELATIONSHIP' || e.type === 'REPRESENTATION_RELATIONSHIP') plain.push([e.params[2] && e.params[2].ref, e.params[3] && e.params[3].ref]);
  }
  const grp = new Map([...reps.keys()].map((k) => [k, k]));
  const find = (x) => { while (grp.get(x) !== x) { grp.set(x, grp.get(grp.get(x))); x = grp.get(x); } return x; };
  for (const [a, b] of plain) if (reps.has(a) && reps.has(b)) grp.set(find(a), find(b));
  const children = new Map(), isChild = new Set();
  /** A transformation operator with a scale of 1 (a rigid motion or a mirror), or null. */
  const operator = (e) => {
    const p = (part(e, 'CARTESIAN_TRANSFORMATION_OPERATOR_3D') || {}).params, q = (part(e, 'CARTESIAN_TRANSFORMATION_OPERATOR') || {}).params;
    const own = e.type === 'CARTESIAN_TRANSFORMATION_OPERATOR_3D' ? e.params : null;   // ('', '', $, axis1, axis2, origin, scale, axis3)
    const a1 = own ? own[3] : q && q[0], a2 = own ? own[4] : q && q[1], og = own ? own[5] : q && q[2], sc = own ? own[6] : q && q[3], a3 = own ? own[7] : p && p[0];
    const dir = (r) => { const d = get(r), c = d && d.params && d.params[1]; return Array.isArray(c) && c.length >= 3 ? V.norm([num(c[0]), num(c[1]), num(c[2])]) : null; };
    const o = get(og), oc = o && o.params && o.params[1];
    if (!Array.isArray(oc) || (sc != null && Math.abs(num(sc) - 1) > 1e-12)) return null;
    // ISO 10303-42 base_axis: the third axis as given, the first made square to it, the second square to both, each on the side given
    let z = dir(a3) || [0, 0, 1], x = dir(a1) || (Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
    x = V.norm(V.sub(x, V.mul(z, V.dot(x, z))));
    let y = V.cross(z, x); const y0 = dir(a2);
    if (y0 && V.dot(y0, y) < 0) y = V.mul(y, -1);
    return M4({ x, y, z, o: [num(oc[0]) * unit, num(oc[1]) * unit, num(oc[2] ?? 0) * unit] });
  };
  for (const { r1, r2, op } of trans) {
    if (!reps.has(r1) || !reps.has(r2)) continue;
    const idt = get(op);
    let T = null;
    if (idt && idt.type === 'ITEM_DEFINED_TRANSFORMATION') {
      const A1 = frameOf(idt.params[2]), A2 = frameOf(idt.params[3]);
      T = A1 && A2 ? mm(M4(A2), inv(M4(A1))) : I4;   // rep_1's contents (the component) into rep_2 (the assembly)
    } else if (idt) T = operator(idt);
    const p = find(r2), c = find(r1), l = children.get(p);
    if (l) l.push({ c, T }); else children.set(p, [{ c, T }]);
    isChild.add(c);
  }
  const out = new Map(), seen = new Set();
  let count = 0;
  const put = (solid, T) => { const k = solid + ':' + T.map((v) => v.toFixed(7)).join(','); if (seen.has(k)) return; seen.add(k); const l = out.get(solid); if (l) l.push(T); else out.set(solid, [T]); count++; };
  const visit = (g, T, depth) => {
    if (depth > 32 || count > 100000) return;
    for (const [rid, items] of reps) {
      if (find(rid) !== g) continue;
      for (const it of items) {
        const e = E.get(it);
        if (!e) continue;
        if (SOLID.has(e.type)) { if (T) put(it, T); else if (!out.has(it)) out.set(it, []); }
        else if (e.type === 'MAPPED_ITEM') {
          const map = get(e.params[1]);
          if (!map || map.type !== 'REPRESENTATION_MAP') continue;
          const org = frameOf(map.params[0]), tg = get(e.params[2]), sub2 = map.params[1] && map.params[1].ref;
          if (!reps.has(sub2)) continue;
          const tgt = frameOf(e.params[2]);
          const Tm = org && tgt ? mm(M4(tgt), inv(M4(org))) : tg && org && /CARTESIAN_TRANSFORMATION_OPERATOR/.test(tg.type || (tg.parts || []).map((x) => x.type).join(' ')) ? (() => { const o = operator(tg); return o ? mm(o, inv(M4(org))) : null; })() : I4;
          visit(find(sub2), T && Tm ? mm(T, Tm) : null, depth + 1);
        }
      }
    }
    for (const { c, T: Tc } of children.get(g) || []) visit(c, T && Tc ? mm(T, Tc) : null, depth + 1);
  };
  const groups = new Set([...reps.keys()].map(find));
  for (const g of groups) if (!isChild.has(g)) visit(g, I4, 0);
  return out;
}

/**
 * 0.17, the safeguard: is this solid what its faces say it is? Nothing here trusts the topology it checks.
 *   1. It carries topology that holds (brep.check: every edge used once each way, every loop closed) with as many shells as the file
 *      gave it; a solid without topology must at least sew shut ('open' when it does not).
 *   2. Every shell is the right way round: the outer shell's exact volume is positive, each void's negative, the whole positive.
 *   3. Its exact volume and area (brep.measure / freeform.measure: integrals along the EDGES) agree with an independent measure of
 *      the same solid: each face's own patch cut by its own trim loops (a flat face from its loops' polygons, a curved one meshed at
 *      two finenesses), with no edge and no topology in it. They may differ by the triangle error and no more: per face, the area
 *      between its bounds and their chords (`sag`, measured when the bounds were read) plus what halving the mesh still changes;
 *      for the volume, those areas at the solid's reach plus the meshes' chord height over the curved faces.
 * → { ok, why?: 'open' | 'topology' | 'shells' | 'inside_out' | 'face_area' | 'area' | 'volume' | 'measure', face? (index), faces,
 *     shells, method ('exact' | 'surface' | 'approximate' | null), exact: { volume, area } | null, mesh: { volume, area },
 *     tol: { volume, area } }
 */
export function verifySolid(doc, id, { sag = null, shells = null, detail = null } = {}) {
  const its = SO.facesOf(doc, id), br = SO.topologyOf(doc, id), out = { ok: false, faces: its.length, shells: 0, method: null, exact: null, mesh: null, tol: null };
  if (!br) {
    let closed = false;
    try { closed = !!SO.sew(its.map((i) => ({ surface: i.surface, trim: i.trim || null }))).closed; } catch { closed = false; }
    return { ...out, why: closed ? 'topology' : 'open' };
  }
  const chk = BR.check(br);
  out.shells = chk.shells;
  if (!chk.ok) return { ...out, why: 'topology' };
  if (shells != null && chk.shells !== shells) return { ...out, why: 'shells' };
  let ex = null;
  try { ex = SO.measureAny(doc, id); } catch (e) { if (!(e instanceof AN.Refuse) && !(e && e.code)) throw e; }
  if (!ex || !(ex.volume > 0) || !(ex.area > 0)) return { ...out, why: ex ? 'inside_out' : 'measure' };
  out.method = ex.method; out.exact = { volume: ex.volume, area: ex.area };
  if (chk.shells > 1 && BR.measurable(br)) {
    try { const plan = brepPlan(br); if (plan.shells.filter((s) => !s.void && s.volume > 0).length !== 1 || plan.shells.some((s) => !s.void && !(s.volume > 0))) return { ...out, why: 'inside_out' }; /* one outer shell, every other one a void: a void written looking the wrong way would ADD its volume */ } catch (e) { if (!(e instanceof AN.Refuse)) throw e; return { ...out, why: 'inside_out' }; }
  }
  // the independent measure, face by face
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const it of its) { const b = S.bbox(it.surface); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b.min[k]); hi[k] = Math.max(hi[k], b.max[k]); } }
  const mid = lo.map((x, k) => (x + hi[k]) / 2), reach = V.dist(lo, hi) / 2, size = Math.max(1e-9, 2 * reach);
  let mv = 0, ma = 0, tv = 0, ta = 0, bad = -1, worst = 0;
  const shoe = (L) => { let a = 0; for (let i = 0; i < L.length; i++) { const p = L[i], q = L[(i + 1) % L.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  /** A curved face's mesh: its area, and its part of ⅓ ∮ (P − mid) · n dA taken with the patch's own normal Su × Sv. */
  const meshOf = (it, tol, most = 64) => {
    const t = TR.tessellate(it.surface, it.trim || null, { tol, maxPerSpan: most }), P = t.positions, I = t.indices, Nn = t.normals;
    let a = 0, v = 0;
    for (let i = 0; i < I.length; i += 3) {
      const i0 = I[i] * 3, i1 = I[i + 1] * 3, i2 = I[i + 2] * 3;
      const ax = P[i0] - mid[0], ay = P[i0 + 1] - mid[1], az = P[i0 + 2] - mid[2], bx = P[i1] - P[i0], by = P[i1 + 1] - P[i0 + 1], bz = P[i1 + 2] - P[i0 + 2], cx = P[i2] - P[i0], cy = P[i2 + 1] - P[i0 + 1], cz = P[i2 + 2] - P[i0 + 2];
      const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
      const way = nx * (Nn[i0] + Nn[i1] + Nn[i2]) + ny * (Nn[i0 + 1] + Nn[i1 + 1] + Nn[i2 + 1]) + nz * (Nn[i0 + 2] + Nn[i1 + 2] + Nn[i2 + 2]) < 0 ? -1 : 1;
      a += Math.hypot(nx, ny, nz) / 2; v += way * (ax * nx + ay * ny + az * nz) / 6;
    }
    return { a, v, steps: Math.max(t.uParams.length, t.vParams.length) - 1 };
  };
  /** +1 when the patch's own normal Su × Sv points out of the solid, as the topology says which side is out. */
  const natural = (s, f, rec) => {
    if (rec.kind === 'nurbs') return f.out;
    const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s);
    for (const [fu, fv] of [[0.37, 0.41], [0.61, 0.23], [0.19, 0.77]]) {
      const u = ua + (ub - ua) * fu, v = va + (vb - va) * fv, d = V.dot(S.normal(s, u, v), AN.normalAt(rec, S.point(s, u, v)));
      if (Math.abs(d) > 0.5) return d > 0 ? f.out : -f.out;
    }
    return f.out;
  };
  for (let k = 0; k < its.length; k++) {
    const it = its[k], s = it.surface, f = br.faces[k], rec = br.surfaces[f.s], sg = sag && Number.isFinite(sag.get(it.id)) ? sag.get(it.id) : sag ? Infinity : 0;
    const fa = ex.faceArea ? ex.faceArea[k] : null;
    let a, v, chord = 0, est = 0;
    const flat = s.degU === 1 && s.degV === 1 && s.cvs.length === 2 && s.cvs[0].length === 2 && !s.w && rec.kind === 'plane';
    const wall = !flat && !it.trim && rec.kind === 'cylinder' ? cylinderWall(s, rec, mid) : null;
    if (wall) {
      // an untrimmed patch of a cylinder (the wall of a hole): its area and its part of the volume in closed form from where the
      // patch itself lies on the cylinder (its corners and middles; no edge of the topology, no mesh)
      a = wall.area; v = wall.flux * f.out / 3;
    } else if (flat) {
      // a flat patch: the share of it inside its loops' polygons times its own area (it is a parallelogram), no mesh
      const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s), dom = (ub - ua) * (vb - va), whole = V.len(V.cross(V.sub(s.cvs[1][0], s.cvs[0][0]), V.sub(s.cvs[0][1], s.cvs[0][0])));
      let share = 1;
      if (it.trim) { share = it.trim.outer ? Math.abs(shoe(it.trim.outer)) / dom : 1; for (const h of it.trim.holes) share -= Math.abs(shoe(h)) / dom; }
      a = whole * share; v = V.dot(V.sub(s.cvs[0][0], mid), rec.n) * f.out * a / 3;
    } else {
      const t1 = Math.max(1e-7, Math.min(0.05, 2e-3 * S.size(s))), m1 = meshOf(it, t1), way = natural(s, f, rec);
      a = m1.a; v = way * m1.v; chord = t1;
      // (a knot span takes 64 steps at most. On a large face, a ball of 440 mm across, both meshes stopped there: one and the same
      // mesh, nothing left for the triangles' own error, and a correct face was refused. So a mesh of at most 32 steps is made too:
      // with twice the steps a third of the difference is left, and the whole difference is allowed for.)
      if (fa == null || Math.abs(fa - a) > 1.5 * sg + CHECK_REL * a) { const m2 = meshOf(it, t1 / 4), m0 = m1.steps > 32 ? meshOf(it, t1, 32) : m1; est = Math.max(2 * Math.abs(m2.a - m1.a), Math.abs(m2.a - m0.a)); a = m2.a; v = way * m2.v; chord = t1 / 4; }
      // a strongly curved free-form face (the wall a turning ball leaves): the mesh may still be a few parts in ten thousand short
      // of the face at that chord. It is meshed finer, twice at most, while it disagrees AND each finer mesh comes nearer: a face
      // that is truly another size stays as far off however fine the mesh, and fails as before.
      for (let more = 0; more < 2 && fa != null && Math.abs(fa - a) > 1.5 * sg + est + CHECK_REL * a && Math.abs(fa - a) <= 2e-3 * a; more++) {
        const m3 = meshOf(it, chord / 4);
        if (!(Math.abs(fa - m3.a) < Math.abs(fa - a))) break;
        est = 2 * Math.abs(m3.a - a); a = m3.a; v = way * m3.v; chord /= 4;
      }
    }
    const ftol = 1.5 * sg + est + CHECK_REL * Math.max(a, 1e-12 * size * size);
    if (fa != null && !(Math.abs(fa - a) <= ftol)) { const d = Math.abs(fa - a) / Math.max(a, 1e-300); if (d > worst) { worst = d; bad = k; } }
    ma += a; ta += ftol; mv += v;
    if (detail) detail.push({ face: k, id: it.id, kind: rec.kind, exact: fa, mesh: a, tol: ftol, volume: v });
    tv += reach / 3 * (1.5 * (Number.isFinite(sg) ? sg : a) + est) + (flat || wall ? 0 : 2 * chord * a);
  }
  out.mesh = { volume: mv, area: ma };
  out.tol = { volume: tv + CHECK_REL * Math.abs(ex.volume), area: ta };
  if (bad >= 0) return { ...out, why: 'face_area', face: bad };
  if (!(Math.abs(ex.area - ma) <= out.tol.area)) return { ...out, why: 'area' };
  if (!(Math.abs(ex.volume - mv) <= out.tol.volume)) return { ...out, why: 'volume' };
  return { ...out, ok: true };
}
/** An untrimmed patch on a cylinder: { area, flux = ∬ (P − mid) · ρ̂ dA with ρ̂ pointing away from the axis }, or null when the patch
 *  is not a plain θ × h rectangle of the record. */
function cylinderWall(s, rec, mid) {
  const TWO = 2 * Math.PI, [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s), um = (ua + ub) / 2, vm = (va + vb) / 2;
  const ch = (u, v) => AN.chart(rec, S.point(s, u, v));
  const c00 = ch(ua, va), c10 = ch(ub, va), c01 = ch(ua, vb), cm0 = ch(um, va), c0m = ch(ua, vm), c11 = ch(ub, vb);
  const turns = (a, b) => Math.abs(Math.sin((a[0] - b[0]) / 2)) > 1e-9, rises = (a, b) => Math.abs(a[1] - b[1]) > 1e-9 * (1 + Math.abs(a[1]) + Math.abs(b[1]));
  // which parameter turns round the axis: the other one must only rise
  const alongU = turns(c00, cm0) && !rises(c00, c10) && !turns(c00, c0m) && rises(c00, c01), alongV = turns(c00, c0m) && !rises(c00, c01) && !turns(c00, cm0) && rises(c00, c10);
  if (alongU === alongV) return null;
  const t0 = c00[0], tm = (alongU ? cm0 : c0m)[0], t1 = (alongU ? c10 : c01)[0], h0 = c00[1], h1 = (alongU ? c01 : c10)[1];
  if (Math.abs(c11[1] - h1) > 1e-9 * (1 + Math.abs(h1))) return null;
  const pos = (x) => x - TWO * Math.floor(x / TWO);
  let de = pos(t1 - t0); const dm = pos(tm - t0);
  if (de < 1e-9 || de > TWO - 1e-9) de = TWO;   // a whole turn
  let from = t0, span = de;
  if (de < TWO && !(dm > 0 && dm < de)) { from = t1; span = TWO - de; }   // the patch turns the other way round
  const q = V.sub(rec.o, mid), trig = (t) => V.sub(V.mul(rec.x, Math.sin(t)), V.mul(rec.y, Math.cos(t))), dh = Math.abs(h1 - h0);
  return { area: rec.r * span * dh, flux: rec.r * dh * (rec.r * span + V.dot(q, V.sub(trig(from + span), trig(from)))) };
}
