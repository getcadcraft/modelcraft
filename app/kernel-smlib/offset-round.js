// SPDX-License-Identifier: Apache-2.0
// offset-round.js — a body grown by d with round corners, written straight from its topology: each face moved out by d, a tube of
// radius d over each sharp edge (a cylinder over a line, a torus over a circle) and a ball patch over each corner. Only for a
// body every one of whose sharp edges is convex, with flat, spherical and cylindrical faces and straight and circle edges;
// anything else is left alone (null). The result goes through the caller's own checks against the source. DOM-free.

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => mul(a, 1 / len(a));
const across = (a) => unit(cross(a, Math.abs(a[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0]));

/** The point of a line or circle record at t, and its tangent there. */
function at(c, t) {
  if (c.kind === 'line') return { p: add(c.p, mul(c.d, t)), t: unit(c.d) };
  const co = Math.cos(t), si = Math.sin(t);
  return { p: add(c.c, add(mul(c.x, c.a * co), mul(c.y, c.a * si))), t: unit(add(mul(c.x, -c.a * si), mul(c.y, c.a * co))) };
}
/** The outward normal of a face at a point of it. */
function normal(f, p) {
  const s = f.s;
  let n;
  if (s.kind === 'plane') n = unit(s.n);
  else if (s.kind === 'sphere') n = unit(sub(p, s.o));
  else { const z = unit(s.z), q = sub(p, s.o); n = unit(sub(q, mul(z, dot(q, z)))); }
  return mul(n, f.out);
}

/** A rational arc from angle a to b as quadratic pieces: [{ cos, sin, weight }] control points (radius 1), and its knots. */
function arcPieces(a, b) {
  const n = Math.max(1, Math.ceil((b - a) / (Math.PI / 2) - 1e-9)), h = (b - a) / n, w = Math.cos(h / 2);
  const cp = [[Math.cos(a), Math.sin(a), 1]], knots = [a, a, a];
  for (let i = 0; i < n; i++) {
    const m = a + (i + 0.5) * h, e = a + (i + 1) * h;
    cp.push([Math.cos(m) / w, Math.sin(m) / w, w], [Math.cos(e), Math.sin(e), 1]);
    knots.push(e, e); if (i === n - 1) knots.push(e);
  }
  return { cp, knots };
}
/** The piece of a torus between major angles a0..a1 and tube angles b0..b1, as the exact rational surface record. */
function torusPatch(o, x, y, z, R, r, a0, a1, b0, b1) {
  const U = arcPieces(a0, a1), V = arcPieces(b0, b1), cps = [], w = [];
  for (const [cu, su, wu] of U.cp) for (const [cv, sv, wv] of V.cp) {
    const radius = R + r * cv;
    cps.push(...add(o, add(add(mul(x, radius * cu), mul(y, radius * su)), mul(z, r * sv))));
    w.push(wu * wv);
  }
  return { kind: 'nurbs', du: 2, dv: 2, ku: U.knots, kv: V.knots, cps, w };
}

export function roundGrown(t, d) {
  if (!(d > 0)) return null;
  if (t.faces.some((f) => !['plane', 'sphere', 'cylinder'].includes(f.s.kind))) return null;
  if (t.edges.some((e) => !(e.c.kind === 'line' || (e.c.kind === 'circle' && Math.abs(e.c.a - e.c.b) <= 1e-12 * e.c.a)))) return null;
  const size = Math.max(...t.vertices.map((p) => len(sub(p, t.vertices[0]))), d);
  const same = (a, b) => len(sub(a, b)) <= 1e-7 * size;
  const uses = t.edges.map(() => []);
  t.faces.forEach((f, fi) => f.loops.forEach((l) => l.forEach((ce) => uses[Math.abs(ce) - 1].push({ fi, sign: Math.sign(ce) }))));
  if (uses.some((u) => u.length !== 2)) return null;

  // a hole the growth just closes (radius d): its wall is gone, the rounds over its rims meet on its axis
  const gone = t.faces.map((f) => f.s.kind === 'cylinder' && Math.abs(f.s.r + d * f.out) <= 1e-9 * size);
  const vertices = [], edges = [], faces = [];
  const vertexOf = (p) => { let i = vertices.findIndex((q) => same(p, q)); if (i < 0) i = vertices.push(p) - 1; return i; };
  // the edge of face fi beside source edge ei: the source's curve carried d along that face's normal
  const beside = (ei, fi) => {
    const e = t.edges[ei], f = t.faces[fi], mid = at(e.c, (e.t[0] + e.t[1]) / 2).p, n = normal(f, mid);
    let c;
    if (e.c.kind === 'line') c = { ...e.c, p: add(e.c.p, mul(n, d)) };
    else if (f.s.kind === 'plane') c = { ...e.c, c: add(e.c.c, mul(n, d)) };
    else if (f.s.kind === 'sphere') { const k = (f.s.r + d * f.out) / f.s.r; if (!(k > 0)) return null; c = { ...e.c, c: add(f.s.o, mul(sub(e.c.c, f.s.o), k)), a: e.c.a * k, b: e.c.b * k }; }
    else {
      // a circle round a cylinder's axis, or a straight line along it
      const z = unit(f.s.z), axis = unit(cross(e.c.x, e.c.y));
      if (len(cross(z, axis)) > 1e-9) return null;
      const k = (f.s.r + d * f.out) / f.s.r; if (!(k > 0)) return null;
      c = { ...e.c, a: e.c.a * k, b: e.c.b * k };
    }
    // the ends must lie d out along the face's normal there
    const ends = e.t.map((u, j) => { const p = at(e.c, u).p; return add(p, mul(normal(f, p), d)); });
    if (!e.t.every((u, j) => same(at(c, u).p, ends[j]))) return null;
    return { c, t: e.t.slice(), v: [vertexOf(ends[0]), vertexOf(ends[1])] };
  };
  // the little arc of radius d about a corner from one face's normal to another's
  const arcs = [];
  const arc = (p, n1, n2) => {
    const got = arcs.find((a) => same(a.p, p) && len(sub(a.n1, n1)) < 1e-7 && len(sub(a.n2, n2)) < 1e-7);
    if (got) return got.i + 1;
    const back = arcs.find((a) => same(a.p, p) && len(sub(a.n1, n2)) < 1e-7 && len(sub(a.n2, n1)) < 1e-7);
    if (back) return -(back.i + 1);
    const c = Math.max(-1, Math.min(1, dot(n1, n2))), y = unit(sub(n2, mul(n1, c)));
    const i = edges.push({ c: { kind: 'circle', c: p, x: n1, y, a: d, b: d }, t: [0, Math.acos(c)], v: [vertexOf(add(p, mul(n1, d))), vertexOf(add(p, mul(n2, d)))] }) - 1;
    arcs.push({ p, n1, n2, i });
    return i + 1;
  };

  const newEdge = t.edges.map(() => ({}));   // face index -> signed-free new edge number (1-based)
  const corners = t.vertices.map(() => []);  // the arcs at each source vertex, as the ball patch runs them
  for (let ei = 0; ei < t.edges.length; ei++) {
    const e = t.edges[ei], [u1, u2] = uses[ei], f1 = t.faces[u1.fi], f2 = t.faces[u2.fi];
    const m = at(e.c, (e.t[0] + e.t[1]) / 2), n1 = normal(f1, m.p), n2 = normal(f2, m.p);
    if (gone[u1.fi] && gone[u2.fi]) continue;
    const a = gone[u1.fi] ? null : beside(ei, u1.fi);
    if (!a && !gone[u1.fi]) return null;
    if (len(sub(n1, n2)) < 1e-6) {
      newEdge[ei][u1.fi] = newEdge[ei][u2.fi] = edges.push(a);
      continue;
    }
    // convex: the other face's normal leans away from this face's own side of the edge
    const into = cross(n1, mul(m.t, u1.sign));
    if (!(dot(n2, into) < -1e-9) || u1.sign === u2.sign) return null;
    const b = gone[u2.fi] ? null : beside(ei, u2.fi);
    if (!b && !gone[u2.fi]) return null;
    // (a side whose wall is gone is one point on the axis: no edge there)
    const i1 = a ? edges.push(a) : 0, i2 = b ? edges.push(b) : 0;
    newEdge[ei][u1.fi] = i1; newEdge[ei][u2.fi] = i2;
    // the faces' normals at the two ends, P where the first face starts along this edge and Q where it ends
    const [vp, vq] = u1.sign > 0 ? [e.v[0], e.v[1]] : [e.v[1], e.v[0]];
    const [tp, tq] = u1.sign > 0 ? [e.t[0], e.t[1]] : [e.t[1], e.t[0]];
    const P = at(e.c, tp).p, Q = at(e.c, tq).p;
    const ap = arc(P, normal(f1, P), normal(f2, P)), aq = arc(Q, normal(f1, Q), normal(f2, Q));
    let s;
    // (its seam on the far side from the strip between the two faces' normals: a seam along the strip's own edge leaves a piece of no length)
    if (e.c.kind === 'line') s = { kind: 'cylinder', o: e.c.p, z: unit(e.c.d), x: mul(unit(add(n1, n2)), -1), r: d };
    else {
      if (!(e.c.a >= d * (1 - 1e-9))) return null;
      const z = unit(cross(e.c.x, e.c.y));
      // written as the exact rational patch over just the angles used (a closed torus would put its seams across it)
      const span = (e.t[1] - e.t[0]), turn = (p) => {
        const radial = unit(sub(p, e.c.c)), n = normal(f1, p), m2 = normal(f2, p);
        const a1 = Math.atan2(dot(n, z), dot(n, radial)); let a2 = Math.atan2(dot(m2, z), dot(m2, radial));
        while (a2 - a1 > Math.PI) a2 -= 2 * Math.PI; while (a1 - a2 > Math.PI) a2 += 2 * Math.PI;
        return [Math.min(a1, a2), Math.max(a1, a2)];
      };
      const [lo, hi] = turn(m.p), pad = 0.08;
      const axisX = unit(e.c.x), axisY = unit(cross(z, axisX));
      // (an end on the axis stops there: past it the patch would pass through itself)
      const pole = (v) => e.c.a + d * Math.cos(v) <= 1e-9 * size;
      s = torusPatch(e.c.c, axisX, axisY, z, e.c.a, d, e.t[0] - Math.min(pad, (2 * Math.PI - span) / 3), e.t[1] + Math.min(pad, (2 * Math.PI - span) / 3), pole(lo) ? lo : lo - pad, pole(hi) ? hi : hi + pad);
      // the circle may run the other way about z than its own parameter does
      if (dot(cross(e.c.x, e.c.y), z) < 0) return null;
    }
    if (s.kind === 'cylinder') s.y = cross(s.z, s.x);
    faces.push({ name: 'round.edge#' + ei, s, out: 1,
      loops: [[-i1 * u1.sign, ap, i2 * -u2.sign, -aq].filter((x) => x !== 0)] });
    corners[vp].push(-ap); corners[vq].push(aq);
  }
  t.faces.forEach((f, fi) => {
    if (gone[fi]) return;
    let s = f.s;
    if (s.kind === 'plane') s = { ...s, o: add(s.o, mul(unit(s.n), d * f.out)) };
    else s = { ...s, r: s.r + d * f.out };
    faces.push({ name: f.name, s, out: f.out, loops: f.loops.map((l) => l.map((ce) => Math.sign(ce) * newEdge[Math.abs(ce) - 1][fi])) });
  });
  for (let vi = 0; vi < t.vertices.length; vi++) {
    // two tubes meeting head on share one arc, run once each way
    let list = corners[vi].filter((x) => !corners[vi].includes(-x));
    if (!list.length) continue;
    if (list.length < 3) return null;
    const ends = (x) => { const v = edges[Math.abs(x) - 1].v; return x > 0 ? v : [v[1], v[0]]; };
    const loop = [list.shift()];
    while (list.length) {
      const last = ends(loop[loop.length - 1])[1], k = list.findIndex((x) => ends(x)[0] === last);
      if (k < 0) return null;
      loop.push(list.splice(k, 1)[0]);
    }
    const o = t.vertices[vi];
    const z = unit(loop.reduce((sum, x) => add(sum, sub(vertices[ends(x)[0]], o)), [0, 0, 0])), x = across(z);
    faces.push({ name: 'round.corner#' + vi, s: { kind: 'sphere', o, x, y: cross(z, x), z, r: d }, out: 1, loops: [loop] });
  }
  return { vertices, edges, faces };
}
