/* SPDX-License-Identifier: Apache-2.0 */
/**
 * face-angle.js — Set face angle for the push/pull modeler (0.14 MW.505). DOM-free; the tool is face-angle-tool.js.
 *
 * A flat face turns about one of its own edges (the hinge). Every face next to it keeps its own plane: each corner
 * of the turned face moves to where the turned plane meets the planes of the faces at that corner, so those faces
 * grow or shrink to stay joined, nothing folds and a closed solid stays closed. (Move and Rotate of a face stretch
 * and fold its neighbors; this is the other way.)
 *
 * The turn: with the face seen from outside (counter-clockwise), the hinge runs along the loop, the face lies to
 * its left, and u = n × h points from the hinge into the face. Turning by +φ about h (right-hand) takes u toward n:
 * a positive turn leans the face toward the side it faces.
 *
 *   parseAngle(text) → {mode:'abs', deg} | {mode:'rel', deg} | null
 *       "45" "45°" "30 deg" · "6 in 12" "6:12" (rise : run) · "25%" (rise per 100 run) — all measured from level;
 *       "+5" "-5" (a sign in front) — the change from now, + = toward the side the face faces.
 *   angleFromLevel(def, fid) → degrees 0…90, the angle between the face's plane and level
 *   hingeOffer(def, fid) → edge id: the lowest edge of the face (the first one offered as the hinge)
 *   faceAnglePlan(def, fid, hinge, spec) → {moves: Map<vid,[x,y,z]>, turn, angle, from} — nothing is changed; throws
 *       an Error saying why when the turn is refused
 *   setFaceAngle(def, fid, hinge, spec) → the same, after moving the corners
 *
 * Numbers: 64-bit; a point is "on a plane" within 10 µm (10 × EPS, the kernel's own flatness test); two planes count
 * as one when their normals differ by less than 1e-9 and they lie within EPS; planes meet in a point only when their
 * normals differ by more than 1e-4 (0.006°); a hinge counts as level when it is within 0.006° of level (an angle
 * "from level" across a sloping hinge has no single meaning: there, type a change with a sign).
 * Refused, with the reason: a neighbor that is not flat or has a soft (curved) edge, planes with no meeting point,
 * a face that would vanish, lose an edge, turn inside out or cross itself, the solid crossing itself, an angle
 * outside 0…90 from level.
 */
import { EPS, add, sub, mul, dot, cross, len, norm, dist, newell, polyArea3, rotation, apply } from './vec.js';
import { faceNormal, faceTris, edgeBetween } from './model.js';
import { t } from './i18n.js';

const TOL = EPS * 10;          // on a plane (m)
const INDEP = 1e-4;            // planes are independent when the sine of the angle between them is above this
const Z = [0, 0, 1];
const DEG = Math.PI / 180;
const refuse = (key, vars) => new Error(t(key, vars));

/** Read a typed angle or pitch. */
export function parseAngle(text) {
  const s = String(text ?? '').trim().replace(/,/g, '.').toLowerCase();
  if (!s) return null;
  let m;
  const num = '(\\d+(?:\\.\\d+)?|\\.\\d+)';
  if ((m = s.match(new RegExp('^' + num + '\\s*(?:in|:)\\s*' + num + '$')))) {
    const rise = +m[1], run = +m[2];
    return run > 0 ? { mode: 'abs', deg: Math.atan2(rise, run) / DEG, ratio: true } : null;
  }
  if ((m = s.match(new RegExp('^' + num + '\\s*%$')))) return { mode: 'abs', deg: Math.atan(+m[1] / 100) / DEG, percent: true };
  if ((m = s.match(new RegExp('^([+-])\\s*' + num + '\\s*(?:°|deg|degrees?)?$')))) return { mode: 'rel', deg: (m[1] === '-' ? -1 : 1) * +m[2] };
  if ((m = s.match(new RegExp('^' + num + '\\s*(?:°|deg|degrees?)?$')))) return { mode: 'abs', deg: +m[1] };
  return null;
}

const loopsOf = (f) => f.loops;
function vertFaceMap(def) {
  const m = new Map();
  for (const [fid, f] of def.faces) for (const l of f.loops) for (const v of l) { if (!m.has(v)) m.set(v, new Set()); m.get(v).add(fid); }
  return m;
}
const ptsOf = (def, loop, over) => loop.map((v) => (over && over.has(v) ? over.get(v) : def.verts.get(v)));

/** The angle between the face's plane and level, in degrees (0 = level, 90 = upright). */
export function angleFromLevel(def, fid) {
  const f = def.faces.get(fid);
  if (!f) return 0;
  const n = faceNormal(def, f);
  return Math.acos(Math.min(1, Math.abs(n[2]))) / DEG;
}

/** The hinge offered first: the lowest edge of the face (lowest middle; the longest of equals). */
export function hingeOffer(def, fid) {
  const f = def.faces.get(fid);
  if (!f) return null;
  const L = f.loops[0];
  let best = null, bz = Infinity, bl = -1;
  for (let i = 0; i < L.length; i++) {
    const a = def.verts.get(L[i]), b = def.verts.get(L[(i + 1) % L.length]);
    const eid = edgeBetween(def, L[i], L[(i + 1) % L.length]);
    if (eid === null) continue;
    const z = (a[2] + b[2]) / 2, l = dist(a, b);
    if (z < bz - TOL || (Math.abs(z - bz) <= TOL && l > bl)) { best = eid; bz = z; bl = l; }
  }
  return best;
}

/** The hinge in the face's own loop: {a, b} in loop order (face to the left), or null. */
function hingeIn(def, f, hinge) {
  const e = def.edges.get(hinge);
  if (!e) return null;
  const L = f.loops[0];
  for (let i = 0; i < L.length; i++) {
    const p = L[i], q = L[(i + 1) % L.length];
    if ((p === e.a && q === e.b) || (p === e.b && q === e.a)) return { a: p, b: q };
  }
  return null;
}

/** Small linear solve (Gaussian elimination with pivoting) of k × k; null when singular. */
function solve(A, b) {
  const k = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-14) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < k; r++) {
      if (r === c) continue;
      const q = M[r][c] / M[c][c];
      for (let j = c; j <= k; j++) M[r][j] -= q * M[c][j];
    }
  }
  return M.map((r, i) => r[k] / r[i]);
}

/** The turn (radians, right-hand about the hinge a→b) a spec asks for. */
function turnFor(spec, u, h, n) {
  if (typeof spec.turn === 'number') return spec.turn;
  if (spec.mode === 'rel') return spec.deg * DEG;
  const a = spec.deg;
  if (!(a >= 0 && a <= 90) || !Number.isFinite(a)) throw refuse('m3d.model.fa_range');
  const hz = Math.abs(dot(h, Z));
  if (hz > Math.sin(INDEP * 1)) throw refuse('m3d.model.fa_hinge_slope');
  const Zp = norm(sub(Z, mul(h, dot(Z, h))));
  const H = norm(cross(h, Zp));
  const uz = dot(u, Zp), uh = dot(u, H);
  const s = Math.abs(uh) > 1e-9 ? Math.sign(uh) : -Math.sign(dot(n, H)) || 1;   // upright face: lean toward the inside
  const sg = Math.abs(uz) > 1e-9 ? Math.sign(uz) : 1;
  const tg = add(mul(H, s * Math.cos(a * DEG)), mul(Zp, sg * Math.sin(a * DEG)));
  return Math.atan2(dot(cross(u, tg), h), dot(u, tg));
}

/** Where a corner goes: closest to `x0` among the points on the turned plane and every independent neighbor plane. */
function corner(x0, planes, name) {
  const rows = [];
  const extra = [];
  for (const pl of planes) {
    // independence from the rows so far: the part of its normal not along any earlier row
    let r = pl.n.slice();
    for (const q of rows) r = sub(r, mul(q.u, dot(r, q.u)));
    if (len(r) > INDEP) rows.push({ pl, u: norm(r) }); else extra.push(pl);
  }
  const P = rows.map((q) => q.pl);
  const A = P.map((a) => P.map((b) => dot(a.n, b.n)));
  const rhs = P.map((a) => dot(a.n, x0) - a.d);
  const lam = solve(A, rhs);
  if (!lam) throw refuse('m3d.model.fa_no_meet', { face: name });
  let x = x0;
  P.forEach((a, i) => { x = sub(x, mul(a.n, lam[i])); });
  for (const pl of extra) {
    if (Math.abs(dot(pl.n, x) - pl.d) > TOL) {
      const par = P.some((q) => len(cross(q.n, pl.n)) <= INDEP);
      throw refuse(par ? 'm3d.model.fa_parallel' : 'm3d.model.fa_no_meet', { face: name });
    }
  }
  return x;
}

/** The plan: where every corner of the turned face goes. Nothing in `def` changes. */
export function faceAnglePlan(def, fid, hinge, spec) {
  if (def.mesh) throw refuse('m3d.model.fa_mesh');
  const F = def.faces.get(fid);
  if (!F) throw refuse('m3d.model.fa_gone');
  const hg = hingeIn(def, F, hinge);
  if (!hg) throw refuse('m3d.model.fa_hinge');
  const n0 = faceNormal(def, F);
  if (!len(n0)) throw refuse('m3d.model.fa_flat');
  for (const l of F.loops) for (const v of l) if (Math.abs(dot(n0, sub(def.verts.get(v), def.verts.get(F.loops[0][0])))) > TOL) throw refuse('m3d.model.fa_flat');
  const A = def.verts.get(hg.a), B = def.verts.get(hg.b);
  const h = norm(sub(B, A));
  if (!len(h)) throw refuse('m3d.model.fa_hinge');
  const u = norm(cross(n0, h));
  const phi = turnFor(spec, u, h, n0);
  const from = angleFromLevel(def, fid);
  if (!Number.isFinite(phi)) throw refuse('m3d.model.fa_range');
  const R = rotation(h, phi, A);
  const n1 = norm(apply(R, add(A, n0)).map((x, i) => x - A[i]));
  const turned = { n: n1, d: dot(n1, A) };
  const vf = vertFaceMap(def);

  // the corners that move: every vertex of the face's loops but the two on the hinge
  const mover = new Set();
  for (const l of F.loops) for (const v of l) if (v !== hg.a && v !== hg.b) mover.add(v);
  // a soft (curved) edge on the face, or at a corner that moves, is refused
  for (const l of F.loops) for (let i = 0; i < l.length; i++) {
    const e = def.edges.get(edgeBetween(def, l[i], l[(i + 1) % l.length]));
    if (e && e.soft) throw refuse('m3d.model.fa_curved');
  }
  const planeOf = new Map();
  const nameOf = (id) => {
    const g = def.faces.get(id), z = g ? faceNormal(def, g)[2] : 0;
    return t(z > 0.99 ? 'm3d.model.fa_face_top' : z < -0.99 ? 'm3d.model.fa_face_bottom' : Math.abs(z) < 0.01 ? 'm3d.model.fa_face_side' : 'm3d.model.fa_face_slope', { n: id });
  };
  for (const v of mover) for (const gid of vf.get(v) || []) {
    if (gid === fid || planeOf.has(gid)) continue;
    const G = def.faces.get(gid);
    const ng = faceNormal(def, G);
    if (!len(ng)) throw refuse('m3d.model.fa_neighbor_flat', { face: nameOf(gid) });
    const p0 = def.verts.get(G.loops[0][0]);
    for (const l of G.loops) for (const w of l) if (Math.abs(dot(ng, sub(def.verts.get(w), p0))) > TOL) throw refuse('m3d.model.fa_neighbor_flat', { face: nameOf(gid) });
    for (const l of G.loops) for (let i = 0; i < l.length; i++) {
      const e = def.edges.get(edgeBetween(def, l[i], l[(i + 1) % l.length]));
      if (e && e.soft && (mover.has(l[i]) || mover.has(l[(i + 1) % l.length]))) throw refuse('m3d.model.fa_curved');
    }
    planeOf.set(gid, { n: ng, d: dot(ng, p0) });
  }
  // a neighbor lying in the face's own plane would have to turn with it: not handled, say so
  for (const [gid, pl] of planeOf) {
    if (Math.abs(dot(pl.n, n0)) > 1 - 1e-9 && Math.abs(pl.d * Math.sign(dot(pl.n, n0)) - dot(n0, A)) <= TOL) throw refuse('m3d.model.fa_coplanar', { face: nameOf(gid) });
  }

  const moves = new Map();
  if (Math.abs(phi) > 1e-12) {
    for (const v of mover) {
      const x0 = apply(R, def.verts.get(v));
      const planes = [turned];
      const seen = [];
      for (const gid of vf.get(v) || []) {
        if (gid === fid) continue;
        const pl = planeOf.get(gid);
        const dup = seen.find((q) => Math.abs(dot(q.n, pl.n)) > 1 - 1e-9 && Math.abs(q.d * Math.sign(dot(q.n, pl.n)) - pl.d) <= EPS);
        if (!dup) { seen.push(pl); planes.push(pl); }
      }
      const x = corner(x0, planes, '');
      if (!x.every(Number.isFinite)) throw refuse('m3d.model.fa_no_meet', { face: '' });
      moves.set(v, x);
    }
    check(def, fid, moves, planeOf, n1, vf, nameOf);
  }
  return { moves, turn: phi, angle: angleAfter(n1), from, hingeLevel: Math.abs(dot(h, Z)) <= Math.sin(INDEP) };
}
const angleAfter = (n) => Math.acos(Math.min(1, Math.abs(n[2]))) / DEG;

/** After the turn: faces still flat, right way round, not vanished or crossing themselves; the solid not crossing itself. */
function check(def, fid, moves, planeOf, n1, vf, nameOf) {
  const over = moves;
  const changed = new Set([fid]);
  for (const v of moves.keys()) for (const g of vf.get(v) || []) changed.add(g);
  for (const gid of changed) {
    const G = def.faces.get(gid);
    const name = nameOf(gid);
    const outer = ptsOf(def, G.loops[0], over);
    const nn = newell(outer);
    const want = gid === fid ? n1 : faceNormal(def, G);
    if (!len(nn) || polyArea3(outer) < TOL * TOL) throw refuse('m3d.model.fa_vanish', { face: name });
    if (dot(nn, want) < 1 - 1e-9) throw refuse('m3d.model.fa_inside_out', { face: name });
    const base = outer[0];
    for (const l of G.loops) for (const p of ptsOf(def, l, over)) if (Math.abs(dot(want, sub(p, base))) > TOL) throw refuse('m3d.model.fa_neighbor_flat', { face: name });
    for (const l of G.loops) {
      const P = ptsOf(def, l, over);
      for (let i = 0; i < P.length; i++) if (dist(P[i], P[(i + 1) % P.length]) <= TOL) throw refuse('m3d.model.fa_edge_lost', { face: name });
      if (selfCrossing(P, want)) throw refuse('m3d.model.fa_crosses_self', { face: name });
    }
    // a hole must stay inside its face's outer loop
    if (G.loops.length > 1 && !holesInside(def, G, over, want)) throw refuse('m3d.model.fa_inside_out', { face: name });
  }
  // the solid must not pass through itself: an edge of a changed face through a face it does not touch, or the reverse
  const tris = (gid) => {
    const G = def.faces.get(gid);
    const saved = [];
    for (const [v, p] of over) { saved.push([v, def.verts.get(v)]); def.verts.set(v, p); }
    let T;
    try { T = faceTris(def, G).map((tr) => tr.map((v) => ({ v, p: def.verts.get(v) }))); } finally { for (const [v, p] of saved) def.verts.set(v, p); }
    return T;
  };
  const at = (v) => (over.has(v) ? over.get(v) : def.verts.get(v));
  const triCache = new Map();
  const trisOf = (gid) => { if (!triCache.has(gid)) triCache.set(gid, tris(gid)); return triCache.get(gid); };
  const segsOf = (gid) => {
    const G = def.faces.get(gid), out = [];
    for (const l of G.loops) for (let i = 0; i < l.length; i++) out.push([l[i], l[(i + 1) % l.length]]);
    return out;
  };
  const crossesFace = (a, b, gid) => {
    const G = def.faces.get(gid);
    if (G.loops.some((l) => l.includes(a) || l.includes(b))) return false;
    const p = at(a), q = at(b);
    for (const tr of trisOf(gid)) if (segTri(p, q, tr[0].p, tr[1].p, tr[2].p)) return true;
    return false;
  };
  for (const cid of changed) {
    for (const [a, b] of segsOf(cid)) {
      if (!over.has(a) && !over.has(b)) continue;
      for (const gid of def.faces.keys()) if (gid !== cid && crossesFace(a, b, gid)) throw refuse('m3d.model.fa_crosses_solid', { face: nameOf(gid) });
    }
    for (const gid of def.faces.keys()) {
      if (changed.has(gid)) continue;
      for (const [a, b] of segsOf(gid)) if (crossesFace(a, b, cid)) throw refuse('m3d.model.fa_crosses_solid', { face: nameOf(gid) });
    }
  }
}

/** Does a closed polygon (points in one plane, normal n) cross itself? Edges not touching each other, in 2D. */
function selfCrossing(P, n) {
  if (P.length < 4) return false;
  const a = Math.abs(n[0]) > 0.5 ? 1 : 0, b = Math.abs(n[2]) > 0.5 ? 1 : 2;   // drop the axis the normal leans on most
  const k = Math.abs(n[0]) >= Math.abs(n[1]) && Math.abs(n[0]) >= Math.abs(n[2]) ? 0 : Math.abs(n[1]) >= Math.abs(n[2]) ? 1 : 2;
  const ax = k === 0 ? 1 : 0, ay = k === 2 ? 1 : 2;
  void a; void b;
  const q = P.map((p) => [p[ax], p[ay]]);
  const o = (p, r, s) => (r[0] - p[0]) * (s[1] - p[1]) - (r[1] - p[1]) * (s[0] - p[0]);
  const N = q.length;
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      if (j === i + 1 || (i === 0 && j === N - 1)) continue;
      const p1 = q[i], p2 = q[(i + 1) % N], p3 = q[j], p4 = q[(j + 1) % N];
      const d1 = o(p3, p4, p1), d2 = o(p3, p4, p2), d3 = o(p1, p2, p3), d4 = o(p1, p2, p4);
      if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0)) && Math.abs(d1) > 1e-12 && Math.abs(d2) > 1e-12 && Math.abs(d3) > 1e-12 && Math.abs(d4) > 1e-12) return true;
    }
  }
  return false;
}

function holesInside(def, G, over, n) {
  const outer = ptsOf(def, G.loops[0], over);
  const k = Math.abs(n[0]) >= Math.abs(n[1]) && Math.abs(n[0]) >= Math.abs(n[2]) ? 0 : Math.abs(n[1]) >= Math.abs(n[2]) ? 1 : 2;
  const ax = k === 0 ? 1 : 0, ay = k === 2 ? 1 : 2;
  const poly = outer.map((p) => [p[ax], p[ay]]);
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  for (let i = 1; i < G.loops.length; i++) for (const p of ptsOf(def, G.loops[i], over)) if (!inside(p[ax], p[ay])) return false;
  return true;
}

/** Does segment p→q pass through triangle abc (both ends clear of its plane by more than TOL, on opposite sides)? */
function segTri(p, q, a, b, c) {
  const nn = cross(sub(b, a), sub(c, a));
  const l = len(nn);
  if (l < 1e-18) return false;
  const n = mul(nn, 1 / l);
  const sp = dot(n, sub(p, a)), sq = dot(n, sub(q, a));
  if (!((sp > TOL && sq < -TOL) || (sp < -TOL && sq > TOL))) return false;
  const x = add(p, mul(sub(q, p), sp / (sp - sq)));
  const s0 = dot(cross(sub(b, a), sub(x, a)), n), s1 = dot(cross(sub(c, b), sub(x, b)), n), s2 = dot(cross(sub(a, c), sub(x, c)), n);
  const e = -1e-9 * l;
  return s0 >= e && s1 >= e && s2 >= e;
}

/** Turn the face: move its corners as planned. Throws (changing nothing) when refused. */
export function setFaceAngle(def, fid, hinge, spec) {
  const plan = faceAnglePlan(def, fid, hinge, spec);
  for (const [v, p] of plan.moves) def.verts.set(v, p);
  return plan;
}
