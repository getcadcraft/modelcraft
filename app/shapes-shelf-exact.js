/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-exact.js (0.16 MW.1739): the arrows of the Shapes shelf as exact bodies for Surfaces. DOM-free; the exact geometry
 * library (nurbs/index.js) is passed in, so that nothing is loaded before it is asked for.
 *
 *   EXACT_SHAPES                    the recipes this can make: straight, double and curved arrow
 *   exactArrowOf(model, path, iid)  {id, sizes, W, name} when placement iid of the open context is one of them and still as its
 *                                   recipe made it, else null; W takes its own coordinates to the model's (metres)
 *   exactOutline(id, sizes, tol)    the outline as lines and arcs, counter-clockwise: [{a, b, c?, r?, turn?}]; a and b are the ends
 *                                   (each b is the next a), c, r and turn (1 | -1) an arc's center, radius and direction
 *   exactBody(N, {id, sizes, W, name}) -> {doc, id, flat, round} | {problem: 'uneven' | 'far' | 'failed'}   a patch set in millimeters that
 *                                   holds one closed solid: a flat face for every line, a cylinder for every arc, two flat ends
 *
 * The shaft of the curved arrow is bounded by true arcs. The sides of its head close in evenly along the curve (a spiral), which no
 * arc does: they become a chain of arcs, each running into the next without a corner, never more than ARC_TOL from the side.
 * A short, shallow arc far from the model's origin has too few digits left to be told from other curves: Surfaces and the STEP writer
 * would keep the solid but no longer its true arcs, so such a body is refused ('far').
 */
import { clampSizes, makeShape, curvedArrowMiddle } from './shapes-shelf.js';
import { meshSig } from './shapes-shelf-place.js';
import { isStacked } from './model.js';
import { mmul } from './vec.js';

export const EXACT_SHAPES = ['arrow', 'doubleArrow', 'curvedArrow'];
export const ARC_TOL = 0.00001;    // 0.01 mm
const FLAT_TOL = 0.000001;         // a piece of a side this close to its chord is a flat face
const MM = 1000;
const TAU = 2 * Math.PI;

const sub = (a, b) => a.map((v, k) => v - b[k]);
const add = (a, b, f = 1) => a.map((v, k) => v + f * b[k]);
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
const len = (a) => Math.hypot(...a);
const unit = (a) => { const l = len(a); return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* ---------- which placement ---------- */

/** Is every corner of the mesh where the recipe puts one? (The signature kept with a shape looks at its box and counts only.) */
function asMade(mesh, id, sizes) {
  const pts = makeShape(id, sizes).pts, near = (p, q) => len(sub(p, q)) < 2e-6;
  const at = (v) => [mesh.P[v * 3], mesh.P[v * 3 + 1], mesh.P[v * 3 + 2]];
  if (mesh.nv === pts.length && pts.every((p, v) => !mesh.vertDead(v) && near(p, at(v)))) return true;
  // the same corners in another order (a file numbers them afresh)
  const CELL = 1e-5, cells = new Map(), cell = (p) => p.map((v) => Math.round(v / CELL));
  for (const p of pts) { const k = cell(p).join(); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  const found = (p) => { const c = cell(p); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) if (cells.get([c[0] + i, c[1] + j, c[2] + k].join())?.some((q) => near(p, q))) return true; return false; };
  for (let v = 0; v < mesh.nv; v++) if (!mesh.vertDead(v) && !found(at(v))) return false;
  return true;
}
export function exactArrowOf(model, path, iid) {
  const ctx = model.context(path), inst = ctx?.def.insts.get(iid), d = inst && model.def(inst.def), sh = d?.shape;
  if (!sh || !EXACT_SHAPES.includes(sh.id) || !d.mesh || isStacked(d) || d.mods?.length || d.curve || d.lattice || meshSig(d.mesh) !== sh.sig) return null;
  const sizes = clampSizes(sh.id, sh.sizes);
  return asMade(d.mesh, sh.id, sizes) ? { id: sh.id, sizes, W: mmul(ctx.m, inst.m), name: d.name || '' } : null;
}

/* ---------- the outline ---------- */

/** Two arcs from p (direction t) to q (direction u) that meet without a corner: [{a, b, c, r, turn}] and the point they meet at. */
function twoArcs(p, t, q, u) {
  const v = sub(q, p), s = add(t, u), vv = dot(v, v), vs = dot(v, s);
  const d = vv / (vs + Math.sqrt(vs * vs + 2 * (1 - dot(t, u)) * vv));
  const m = add(p, add(sub(q, p), sub(t, u), d), 0.5);
  const arc = (a, dir, from, to) => {
    const n = [-dir[1], dir[0]], w = sub(m, a), h = dot(w, w) / (2 * dot(n, w));
    return { a: from, b: to, c: add(a, n, h), r: Math.abs(h), turn: Math.sign(h) };
  };
  return { m, along: unit(sub(add(q, u, -d), add(p, t, d))), arcs: [arc(p, t, p, m), arc(q, u, m, q)] };
}
/** The side of a head: from angle a0 to a1 round the origin, its distance going evenly from r0 to r1, as lines and arcs. */
function side(a0, a1, r0, r1, tol) {
  const k = (r1 - r0) / (a1 - a0), way = Math.sign(a1 - a0);
  const rAt = (a) => r0 + k * (a - a0);
  const at = (a) => [rAt(a) * Math.cos(a), rAt(a) * Math.sin(a)];
  const dirAt = (a) => unit([k * Math.cos(a) - rAt(a) * Math.sin(a), k * Math.sin(a) + rAt(a) * Math.cos(a)]).map((v) => v * way);
  const piece = (x, y, p, q, deep) => {
    const seen = Array.from({ length: 15 }, (_, i) => at(x + ((y - x) * (i + 1)) / 16)), e = unit(sub(q, p));
    if (seen.every((s) => Math.abs((s[0] - p[0]) * e[1] - (s[1] - p[1]) * e[0]) <= FLAT_TOL * (tol / ARC_TOL))) return [{ a: p, b: q }];
    const two = Math.abs(y - x) < 1 ? twoArcs(p, dirAt(x), q, dirAt(y)) : null;
    if (two && two.arcs.every((s) => Number.isFinite(s.r) && s.r > 0) && seen.every((s) => { const g = two.arcs[dot(sub(s, two.m), two.along) < 0 ? 0 : 1]; return Math.abs(len(sub(s, g.c)) - g.r) <= tol; })) return two.arcs;
    if (deep > 16) throw new Error('side');
    const z = (x + y) / 2, w = at(z);
    return [...piece(x, z, p, w, deep + 1), ...piece(z, y, w, q, deep + 1)];
  };
  return piece(a0, a1, at(a0), at(a1), 0);
}
const lines = (loop) => loop.map((a, i) => ({ a, b: loop[(i + 1) % loop.length] }));

export function exactOutline(id, sizes, tol = ARC_TOL) {
  const p = clampSizes(id, sizes);
  if (id !== 'curvedArrow') { const pts = makeShape(id, p).pts; return lines(pts.slice(0, pts.length / 2).map((q) => [q[0], q[1]])); }   // the lower ring, counter-clockwise
  const R0 = p.radius, s = p.shaft / 2, h = p.headw / 2, half = (p.sweep * Math.PI) / 360, head = p.headl / R0;
  const a0 = p.heads ? -half + head : -half, a1 = half - head;
  const at = (a, r) => [r * Math.cos(a), r * Math.sin(a)];
  const band = (x, y, r) => [{ a: at(x, r), b: at(y, r), c: [0, 0], r, turn: Math.sign(y - x) }];
  const runs = [band(a0, a1, R0 + s), side(a1, half, R0 + h, R0, tol), side(half, a1, R0, R0 - h, tol), band(a1, a0, R0 - s), ...(p.heads ? [side(a0, -half, R0 - h, R0, tol), side(-half, a0, R0, R0 + h, tol)] : [])];
  const out = [], [mx, my] = curvedArrowMiddle(p), move = (q) => [q[0] - mx, q[1] - my];
  const put = (g) => { const a = out.length ? out[out.length - 1].b : move(g.a); out.push({ ...g, a, b: move(g.b), ...(g.c ? { c: move(g.c) } : {}) }); };
  runs.forEach((run) => {
    const last = out.length ? out[out.length - 1].b : null, first = move(run[0].a);
    if (last && len(sub(first, last)) > 1e-9) out.push({ a: last, b: first });   // straight out to a head's corner, or back to the shaft
    run.forEach(put);
  });
  const end = out[out.length - 1], start = out[0].a;
  if (len(sub(end.b, start)) > 1e-9) out.push({ a: end.b, b: start }); else end.b = start;
  return out;
}

/* ---------- the body ---------- */

/**
 * Where the outline goes: at(point, height 0 | 1) in millimeters, the way up the walls (dir), the way out of the top (N), the way
 * across (x), whether a mirror makes the outline run backwards seen from the top (flip), and the scale of its circles (k).
 */
function placing(id, W, h) {
  const X = W.slice(0, 3), Y = W.slice(4, 7), Z = W.slice(8, 11), O = W.slice(12, 15), n0 = cross(X, Y), up = dot(n0, Z);
  if (![X, Y, Z, n0].every((v) => len(v) > 0) || !(Math.abs(up) > 1e-9 * len(n0) * len(Z))) return null;
  const flip = up < 0, N = unit(n0).map((v) => (flip ? -v : v)), x = unit(X);
  if (id !== 'curvedArrow') return { N, x, flip, dir: unit(Z), at: (p, z) => add(add(add(O, X, p[0]), Y, p[1]), Z, z * h).map((v) => v * MM), k: 1 };
  // parts of circles stay parts of circles only when both directions of the plane have one scale, and the walls stand square
  const lx = len(X), ly = len(Y), k = Math.sqrt(lx * ly);
  if (Math.abs(lx / ly - 1) > 1e-6 || Math.abs(dot(X, Y)) > 1e-6 * lx * ly || len(sub(unit(Z), N)) > 1e-6) return null;
  const y = cross(N, x).map((v) => (flip ? -v : v)), T = len(Z) * h;
  return { N, x, flip, dir: N, at: (p, z) => add(add(add(O, x, p[0] * k), y, p[1] * k), N, z * T).map((v) => v * MM), k };
}

/** The faces, edges and corners of an outline pushed up: every line a plane, every arc a cylinder. */
function prism(N, outline, P) {
  const { analytic: A } = N;
  const segs = P.flip ? outline.slice().reverse().map((g) => ({ ...g, a: g.b, b: g.a, ...(g.c ? { turn: -g.turn } : {}) })) : outline;
  const n = segs.length, next = (i) => (i + 1) % n, y = cross(P.N, P.x);
  const vertices = [0, 1].flatMap((z) => segs.map((g) => P.at(g.a, z)));
  const run = (from, to) => { const d = sub(vertices[to], vertices[from]); return { c: A.line(vertices[from], d), t: [0, len(d)], v: [from, to] }; };
  const way = segs.map((g) => (g.c && (P.flip ? -g.turn : g.turn) < 0 ? -1 : 1));   // an edge runs along the outline, an arc always counter-clockwise seen from the top
  const rim = (z) => segs.map((g, i) => {
    const a = z * n + i, b = z * n + next(i);
    if (!g.c) return run(a, b);
    const [from, to] = way[i] > 0 ? [a, b] : [b, a], c = A.circle(P.at(g.c, z), P.x, y, g.r * P.k * MM);
    const t0 = A.cparam(c, vertices[from]);
    let t1 = A.cparam(c, vertices[to]);
    while (t1 <= t0) t1 += TAU;
    return { c, t: [t0, t1], v: [from, to] };
  });
  const edges = [...rim(0), ...rim(1), ...segs.map((_, i) => run(i, n + i))];
  const ce = (e, s) => s * (e + 1);
  const flat = (o, x, nn) => ({ kind: 'plane', o, x, y: cross(nn, x), n: nn });
  const down = P.N.map((v) => -v);
  const surfaces = [flat(vertices[0], P.x, down), flat(vertices[n], P.x, P.N)];
  const faces = [
    { s: 0, out: 1, loops: [segs.map((_, i) => ce(i, -way[i])).reverse()] },
    { s: 1, out: 1, loops: [segs.map((_, i) => ce(n + i, way[i]))] },
  ];
  segs.forEach((g, i) => {
    if (g.c) surfaces.push({ kind: 'cylinder', o: P.at(g.c, 0), x: P.x, y, z: P.N, r: g.r * P.k * MM });
    else { const x = unit(sub(vertices[next(i)], vertices[i])); surfaces.push(flat(vertices[i], x, unit(cross(x, P.dir)))); }
    faces.push({ s: i + 2, out: g.c ? way[i] : 1, loops: [[ce(i, way[i]), ce(2 * n + next(i), 1), ce(n + i, -way[i]), ce(2 * n + i, -1)]] });
  });
  return { v: 1, surfaces, vertices, edges, faces };
}

export function exactBody(N, { id, sizes, W, name = '' }) {
  if (!EXACT_SHAPES.includes(id)) return { problem: 'failed' };
  const p = clampSizes(id, sizes), P = placing(id, W, p.thickness);
  if (!P) return { problem: id === 'curvedArrow' ? 'uneven' : 'failed' };
  try {
    const shape = prism(N, exactOutline(id, p, ARC_TOL / P.k), P);
    // the faces are drawn from points this close to the curves (the edges themselves stay exact); fewer where a face would have too many
    const size = N.brep.bboxOf(shape).size;
    let tol = Math.max(N.solid.TOL, size * 1e-5), laid = null;
    while (!laid) {
      try { laid = N.brep.toFaces(shape, { tol }); } catch (e) { if (e?.why !== 'detail' || tol > size / 100) throw e; tol *= 4; }
    }
    const made = N.solid.addFaces(N.doc.newDoc(), laid.items, name, tol, { brep: laid.brep });
    const brep = { ...N.brep.withSig(laid.brep, N.solid.facesOf(made.doc, made.id)), tol };
    const whole = { ...made.doc, solids: made.doc.solids.map((b) => ({ ...b, brep })) };
    if (!N.brep.check(brep).ok || N.solid.exactWhy(whole, made.id)) return { problem: 'failed' };
    const doc = N.doc.cleanDoc(whole);   // as Surfaces, the model file and the STEP writer take it
    if (N.solid.exactWhy(doc, made.id)) return { problem: 'far' };
    const m = N.solid.measure(doc, made.id);
    if (!(m?.volume > 0)) return { problem: 'failed' };
    const round = brep.surfaces.filter((s) => s.kind === 'cylinder').length;
    return { doc, id: made.id, flat: brep.faces.length - round, round, volume: m.volume };
  } catch { return { problem: 'failed' }; }
}
