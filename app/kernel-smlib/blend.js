/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * blend.js — cc-kernel-smlib: a blend of ONE edge made as a tool solid that the kernel then adds or takes away, for what SMLib's own
 * filleter does not say (two chamfer distances, a distance and an angle) or fails on (a round wider than the strip before a hole, a
 * round much larger than the part, a chamfer that reaches the axis).
 *
 * It applies to an edge whose two faces are swept the same way as the edge itself, so that one section holds for all of it:
 *   a straight edge between planes and cylinders that run along it (the tool is extruded), or
 *   a circle between planes, cylinders, cones, spheres and tori about its own axis (the tool is revolved).
 * The section of each face is then a line or a circle, taken from the kernel's own exact surface record. The tool's profile is
 * lines and arcs; the kernel extrudes, revolves or lofts it and does the Boolean. Anything else is refused.
 *
 *   sectionBlend(api, solid, edgeIndex, spec) → { solid }
 *     api:  { topology(solid), feature, boolean, measure, dispose }   (the engine's own calls; `solid` stays valid)
 *     spec: { kind: 'chamfer', d1, d2? | angle?, d1End? }   d1 on face A, d2 on face B (chords from the edge, in the section
 *                                                            plane); angle (radians) instead of d2; d1End: d1 at the edge's end
 *           { kind: 'fillet', radius }
 *           side: a face name, the face d1 is measured on (A)
 */

const TAU = 2 * Math.PI;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => mul(a, 1 / len(a));
// 2-D
const a2 = (a, b) => [a[0] + b[0], a[1] + b[1]];
const s2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const m2 = (a, s) => [a[0] * s, a[1] * s];
const d2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const l2 = (a) => Math.hypot(a[0], a[1]);
const u2 = (a) => m2(a, 1 / l2(a));
const perp2 = (a) => [-a[1], a[0]];

let KernelError;
const no = (why, vars = {}) => new KernelError('krn.err.failed', { cause: 'blend_' + why, vars });
const PAR = 1e-9;

/** The point, unit tangent and length scale of an edge record at the middle of its range. */
function edgeMid(e) {
  const c = e.c, t = (e.t[0] + e.t[1]) / 2;
  if (c.kind === 'line') return { p: add(c.p, mul(c.d, t)), t: c.d.slice(), at: (u) => add(c.p, mul(c.d, u)) };
  if (c.kind === 'circle') {
    return { p: add(c.c, add(mul(c.x, c.a * Math.cos(t)), mul(c.y, c.a * Math.sin(t)))), t: add(mul(c.x, -Math.sin(t)), mul(c.y, Math.cos(t))) };
  }
  throw no('edge_shape', { kind: c.kind });
}

/** A face's outward unit normal at a point on it (null where the record has none). */
function outwardAt(face, p) {
  const s = face.s;
  if (!face.out) throw no('face');
  let n;
  if (s.kind === 'plane') n = s.n || s.z;
  else {
    const q = sub(p, s.o), radial = sub(q, mul(s.z, dot(q, s.z)));
    if (s.kind === 'cylinder') n = unit(radial);
    else if (s.kind === 'cone') n = sub(mul(unit(radial), Math.cos(s.a)), mul(s.z, Math.sin(s.a)));
    else if (s.kind === 'sphere') n = unit(q);
    else if (s.kind === 'torus') n = unit(sub(p, add(s.o, mul(unit(radial), s.R))));
    else throw no('surface', { kind: s.kind });
  }
  return mul(n, face.out);
}

/** The section of the two faces in the edge's section plane: { to3(2d), to2(3d), P, curves: [line | circle] }, and how to sweep. */
function section(edge, faces, size) {
  const m = edgeMid(edge), c = edge.c, tol = 1e-7 * size;
  const sweep = {};
  let U, V, origin, W;
  if (c.kind === 'line') {
    const d = unit(c.d);
    U = unit(cross(Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], d)); V = cross(d, U); origin = m.p; W = d;
    sweep.type = 'extrude'; sweep.dir = d;
  } else {
    const axis = unit(cross(c.x, c.y)), radial = unit(sub(m.p, c.c));
    U = radial; V = axis; origin = c.c; W = cross(U, V);
    sweep.type = 'revolve'; sweep.axis = axis; sweep.base = c.c;
  }
  const to2 = (p) => { const q = sub(p, origin); return [dot(q, U), dot(q, V)]; };
  const to3 = (a) => add(origin, add(mul(U, a[0]), mul(V, a[1])));
  const curves = faces.map((f) => {
    const s = f.s, para = (a, b) => len(cross(a, b)) < PAR;
    if (sweep.type === 'extrude') {
      if (s.kind === 'plane') {
        const n = s.n || s.z;
        if (Math.abs(dot(n, W)) > PAR) throw no('face_across');
        return { line: true, p: to2(m.p), d: u2([dot(cross(W, n), U), dot(cross(W, n), V)]) };
      }
      if (s.kind === 'cylinder') {
        if (!para(s.z, W)) throw no('face_across');
        return { line: false, c: to2(s.o), r: s.r };
      }
      throw no('face_across', { kind: s.kind });
    }
    const axis = sweep.axis;
    const onAxis = (p) => len(cross(sub(p, c.c), axis)) <= tol;
    const z = (p) => dot(sub(p, c.c), axis);
    if (s.kind === 'plane') {
      if (!para(s.n || s.z, axis)) throw no('face_across');
      return { line: true, p: [to2(m.p)[0], z(s.o)], d: [1, 0] };
    }
    if (!onAxis(s.o) || (s.kind !== 'sphere' && !para(s.z, axis))) throw no('face_across', { kind: s.kind });
    if (s.kind === 'cylinder') return { line: true, p: [s.r, 0], d: [0, 1] };
    if (s.kind === 'cone') { const sg = Math.sign(dot(s.z, axis)); return { line: true, p: [0, z(s.o)], d: [Math.sin(s.a), sg * Math.cos(s.a)] }; }
    if (s.kind === 'sphere') return { line: false, c: [0, z(s.o)], r: s.r };
    if (s.kind === 'torus') return { line: false, c: [s.R, z(s.o)], r: s.r };
    throw no('face_across', { kind: s.kind });
  });
  return { m, to2, to3, U, V, W, P: to2(m.p), curves, sweep };
}

/** The unit normal of a section curve at a point of it (either sense). */
const curveNormal = (k, p) => (k.line ? perp2(k.d) : u2(s2(p, k.c)));
/** Is the point on the curve? */
const offCurve = (k, p) => (k.line ? Math.abs(d2(s2(p, k.p), perp2(k.d))) : Math.abs(l2(s2(p, k.c)) - k.r));
/** The point of curve k at straight distance d from P (on k), setting out in the direction `into`. */
function chordPoint(k, P, into, d) {
  if (k.line) { const t = d2(into, k.d) >= 0 ? 1 : -1; return a2(P, m2(k.d, t * d)); }
  if (!(d <= 2 * k.r * (1 + 1e-12))) throw no('too_far');
  const r = s2(P, k.c), turn = d2(perp2(r), into) >= 0 ? 1 : -1, a = turn * 2 * Math.asin(Math.min(1, d / (2 * k.r)));
  return a2(k.c, [r[0] * Math.cos(a) - r[1] * Math.sin(a), r[0] * Math.sin(a) + r[1] * Math.cos(a)]);
}
/** The curve's unit tangent at q, turned so that it agrees with `along` carried from P. */
function tangentAt(k, q, P, into) {
  if (k.line) return m2(k.d, d2(into, k.d) >= 0 ? 1 : -1);
  const turn = d2(perp2(s2(P, k.c)), into) >= 0 ? 1 : -1;
  return u2(m2(perp2(s2(q, k.c)), turn));
}
/** Intersections of two section curves. */
function meet(a, b) {
  if (a.line && b.line) {
    const den = d2(a.d, perp2(b.d)); if (Math.abs(den) < 1e-12) return [];
    return [a2(a.p, m2(a.d, d2(s2(b.p, a.p), perp2(b.d)) / den))];
  }
  if (a.line !== b.line) {
    const L = a.line ? a : b, C = a.line ? b : a, f = a2(L.p, m2(L.d, d2(s2(C.c, L.p), L.d))), h = l2(s2(C.c, f));
    let w = C.r * C.r - h * h; if (w < -1e-9 * C.r * C.r) return [];
    w = Math.sqrt(Math.max(0, w));
    return w <= 1e-9 * C.r ? [f] : [a2(f, m2(L.d, w)), a2(f, m2(L.d, -w))];
  }
  const v = s2(b.c, a.c), D = l2(v); if (!(D > 0)) return [];
  const x = (D * D + a.r * a.r - b.r * b.r) / (2 * D);
  let y = a.r * a.r - x * x; if (y < -1e-9 * a.r * a.r) return [];
  y = Math.sqrt(Math.max(0, y));
  const e = m2(v, 1 / D), f = a2(a.c, m2(e, x));
  return y <= 1e-9 * a.r ? [f] : [a2(f, m2(perp2(e), y)), a2(f, m2(perp2(e), -y))];
}
const nearest = (list, p) => list.slice().sort((a, b) => l2(s2(a, p)) - l2(s2(b, p)))[0];
/** curve k moved by r towards the side `n` (unit normal at the point P of k) */
function offsetCurve(k, P, n, r) {
  if (k.line) return { line: true, p: a2(k.p, m2(n, r)), d: k.d };
  const out = d2(n, u2(s2(P, k.c))) > 0 ? 1 : -1, R = k.r + out * r;
  if (!(Math.abs(R) > 1e-9 * k.r) && R >= -1e-9 * k.r) return { line: false, c: k.c, r: 0 };
  if (R < 0) throw no('radius_over_face');
  return { line: false, c: k.c, r: R };
}
const footOn = (k, p) => (k.line ? a2(k.p, m2(k.d, d2(s2(p, k.p), k.d))) : a2(k.c, m2(u2(s2(p, k.c)), k.r)));

/** Everything about the edge's section: the two sides (curve, outward normal at P, direction into the face), convex or not. */
/** An edge carried by a spline between two surfaces about one axis IS a circle about that axis (their meeting can be nothing else). */
function circleBetween(topo, e, faces) {
  const axes = faces.map((f) => f.s).filter((s) => s.kind === 'cylinder' || s.kind === 'cone' || s.kind === 'torus');
  const balls = faces.map((f) => f.s).filter((s) => s.kind === 'sphere');
  const planes = faces.map((f) => f.s).filter((s) => s.kind === 'plane');
  let o, z;
  if (axes.length) ({ o, z } = axes[0]);
  else if (balls.length === 2 && len(sub(balls[1].o, balls[0].o)) > 1e-9) { o = balls[0].o; z = unit(sub(balls[1].o, o)); }
  else if (balls.length === 1 && planes.length === 1) { o = balls[0].o; z = unit(planes[0].n || planes[0].z); }
  else return null;
  const off = (p) => len(cross(sub(p, o), z)), eps = 1e-8 * (1 + len(sub(e.mid, o)));
  for (const s of [...axes.slice(1)]) if (len(cross(s.z, z)) > 1e-9 || off(s.o) > eps) return null;
  for (const s of balls) if (off(s.o) > eps) return null;
  for (const s of planes) if (len(cross(s.n || s.z, z)) > 1e-9) return null;
  const h = dot(sub(e.mid, o), z), c = add(o, mul(z, h)), r = off(e.mid);
  const A = topo.vertices[e.v[0]], B = topo.vertices[e.v[1]];
  if (!(r > eps) || [A, B].some((p) => Math.abs(dot(sub(p, o), z) - h) > eps || Math.abs(off(p) - r) > eps)) return null;
  const x = unit(sub(A, c));
  const ang = (p, y) => { const q = sub(p, c), t = Math.atan2(dot(q, y), dot(q, x)); return t < 0 ? t + TAU : t; };
  let y = cross(z, x), end = TAU;
  if (len(sub(A, B)) > eps) {
    end = ang(B, y);
    if (ang(e.mid, y) > end) { y = mul(y, -1); end = ang(B, y); }
  }
  return { c: { kind: 'circle', c, x, y, a: r, b: r }, t: [0, end], v: e.v };
}

function sides(topo, edgeIndex, sideName) {
  let e = topo.edges[edgeIndex];
  if (!e || !e.c) throw no('edge');
  const use = [];
  topo.faces.forEach((f, i) => f.loops.forEach((l) => l.forEach((q) => { if (Math.abs(q) - 1 === edgeIndex) use.push({ i, f, sense: q > 0 ? 1 : -1 }); })));
  if (use.length !== 2 || use[0].i === use[1].i) throw no('edge_faces');
  if (sideName !== undefined) {
    const is = (u) => (typeof sideName === 'number' ? u.i === sideName : u.f.name === sideName);
    if (is(use[1]) && !is(use[0])) use.reverse(); else if (!is(use[0])) throw no('side');
  }
  const size = Math.hypot(...[0, 1, 2].map((k) => { const v = topo.vertices.map((p) => p[k]); return Math.max(...v) - Math.min(...v); }))
    || 2 * (e.c.a || 1);
  if (e.c.kind !== 'line' && e.c.kind !== 'circle' && e.mid) e = circleBetween(topo, e, use.map((u) => u.f)) || e;
  const reach = Math.max(size, e.c.a ? 2 * e.c.a : 0);
  const sec = section(e, use.map((u) => u.f), reach);
  const m = sec.m;
  const S = use.map((u, k) => {
    const n3 = outwardAt(u.f, m.p), into3 = cross(n3, mul(m.t, u.sense));
    const n = u2([dot(n3, sec.U), dot(n3, sec.V)]), into = u2([dot(into3, sec.U), dot(into3, sec.V)]);
    const curve = sec.curves[k];
    if (offCurve(curve, sec.P) > 1e-6 * reach) throw no('section_off');
    return { curve, n, into, name: u.f.name };
  });
  const h = 1e-2 * Math.min(reach, ...S.map((s) => (s.curve.line ? reach : s.curve.r)));
  const q = chordPoint(S[1].curve, sec.P, S[1].into, h), qa = chordPoint(S[0].curve, sec.P, S[0].into, h);
  const below = d2(s2(q, qa), S[0].n);
  if (Math.abs(below) <= 1e-9 * h) throw no('smooth_edge');
  return { e, sec, S, convex: below < 0, size: reach };
}

/**
 * The same for the edge that is NOT there: the faces beyond two parallel straight edges of one face (which the blend swallows)
 * run on to where their own sections meet, and that line stands for the edge between them. The section curves are the faces'
 * own (section()); the line's ends are the two edges' ends, which must agree.
 */
function sidesAcross(topo, faceIndex, pair) {
  const F = topo.faces[faceIndex], es = pair.map((i) => topo.edges[i]);
  if (!F || es.some((e) => !e || !e.c || e.c.kind !== 'line')) throw no('across_edge');
  // a plain strip: the two edges and its two ends, nothing else on it (what stood on it would go with it unseen)
  if (F.loops.length !== 1 || F.loops[0].length !== 4) throw no('across_face');
  const d = unit(es[0].c.d);
  if (len(cross(d, unit(es[1].c.d))) > PAR) throw no('across_edge');
  const beyond = (ei) => {
    const use = [];
    topo.faces.forEach((f, i) => f.loops.forEach((l) => l.forEach((q) => { if (Math.abs(q) - 1 === ei) use.push(i); })));
    if (use.length !== 2 || use[0] === use[1] || !use.includes(faceIndex)) throw no('edge_faces');
    return topo.faces[use[0] === faceIndex ? use[1] : use[0]];
  };
  const fs = pair.map(beyond);
  if (fs[0] === fs[1]) throw no('across_edge');
  const size = Math.hypot(...[0, 1, 2].map((k) => { const v = topo.vertices.map((p) => p[k]); return Math.max(...v) - Math.min(...v); }));
  const mids = es.map((e) => mul(add(topo.vertices[e.v[0]], topo.vertices[e.v[1]]), 0.5));
  // each face's section about its own edge, carried to one frame (the frames differ only in their origins: one direction)
  const own = fs.map((f, k) => section({ c: { kind: 'line', p: mids[k], d }, t: [0, 0] }, [f], size));
  const to2 = own[0].to2, to3 = own[0].to3;
  const curves = own.map((o) => { const c = o.curves[0]; return c.line ? { line: true, p: to2(o.to3(c.p)), d: c.d } : { line: false, c: to2(o.to3(c.c)), r: c.r }; });
  const hits = meet(curves[0], curves[1]);
  if (!hits.length) throw no('across_apart');
  const X = to3(nearest(hits, m2(to2(mids[1]), 0.5)));
  const along = (p) => dot(sub(p, X), d), tol = 1e-7 * size;
  const r = es.map((e) => e.v.map((v) => along(topo.vertices[v])));
  const lo = Math.min(...r[0]), hi = Math.max(...r[0]);
  if (Math.abs(Math.min(...r[1]) - lo) > tol || Math.abs(Math.max(...r[1]) - hi) > tol || !(hi - lo > tol)) throw no('across_edge');
  const e = { c: { kind: 'line', p: X, d }, t: [lo, hi], v: r[0][0] <= r[0][1] ? es[0].v : [es[0].v[1], es[0].v[0]] };
  const sec = section(e, fs, size);
  const S = fs.map((f, k) => {
    const n3 = outwardAt(f, sec.m.p), n = u2([dot(n3, sec.U), dot(n3, sec.V)]), curve = sec.curves[k];
    if (offCurve(curve, sec.P) > 1e-6 * size) throw no('section_off');
    // into the face: along its section, towards its own edge
    const to = s2(sec.to2(mids[k]), sec.P), t = curve.line ? curve.d : u2(perp2(s2(sec.P, curve.c)));
    if (!(Math.abs(d2(to, t)) > 1e-12 * size)) throw no('across_edge');
    return { curve, n, into: m2(t, d2(to, t) > 0 ? 1 : -1), name: f.name };
  });
  const h = 1e-2 * Math.min(size, ...S.map((q) => (q.curve.line ? size : q.curve.r)));
  const q = chordPoint(S[1].curve, sec.P, S[1].into, h), qa = chordPoint(S[0].curve, sec.P, S[0].into, h);
  const below = d2(s2(q, qa), S[0].n);
  if (Math.abs(below) <= 1e-9 * h) throw no('smooth_edge');
  return { e, sec, S, convex: below < 0, size, skip: [F.name] };
}

/** The blend's own curve in the section, from a point T1 on face A to T2 on face B. */
function blendCurve(G, spec) {
  const { S, convex } = G, P = G.sec.P, [A, B] = S;
  if (spec.kind === 'fillet' && spec.section) {
    // a section given by its Bezier control points between the two faces (straight in the section plane: flat faces, or a
    // cylinder or a flat face about the edge's own axis)
    if (!A.curve.line || !B.curve.line) throw no('section_curved_face');
    const s = spec.section, at = (a, b) => a2(P, a2(m2(A.into, a), m2(B.into, b)));
    const d1 = spec.d1, d2 = spec.d2 === undefined ? spec.d1 : spec.d2;
    let cps, w = [];
    if (s.controls) cps = s.controls.map(([a, b]) => at(a, b));
    else if (s.rho !== undefined) { cps = [at(d1, 0), P, at(0, d2)]; w = [1, s.rho / (1 - s.rho), 1]; }
    else cps = [at(d1, 0), at(d1 / 2, 0), P, at(0, d2 / 2), at(0, d2)];
    return { T1: cps[0], T2: cps[cps.length - 1], cps, w };
  }
  if (spec.kind === 'fillet') {
    const r = spec.radius, side = convex ? -1 : 1;
    const oa = offsetCurve(A.curve, P, m2(A.n, side), r), ob = offsetCurve(B.curve, P, m2(B.n, side), r);
    const guess = a2(P, m2(a2(a2(A.into, B.into), m2(a2(A.n, B.n), side)), r / 2));
    let O;
    if (!oa.line && oa.r === 0) O = oa.c; else if (!ob.line && ob.r === 0) O = ob.c; else O = nearest(meet(oa, ob), guess);
    if (!O) throw no('radius_too_large');
    const T1 = footOn(A.curve, O), T2 = footOn(B.curve, O);
    if (Math.abs(l2(s2(T1, O)) - r) > 1e-7 * r || Math.abs(l2(s2(T2, O)) - r) > 1e-7 * r) throw no('radius_no_center');
    if (d2(s2(T1, P), A.into) <= 0 || d2(s2(T2, P), B.into) <= 0) throw no('radius_wrong_side');
    return { T1, T2, O, r };
  }
  const T1 = chordPoint(A.curve, P, A.into, spec.d1);
  let T2;
  if (spec.angle !== undefined) {
    const back = m2(tangentAt(A.curve, T1, P, A.into), -1);                     // along face A, towards the edge
    let n1 = curveNormal(A.curve, T1); if (d2(n1, A.n) < 0 && d2(s2(T1, P), A.n) === 0) n1 = m2(n1, -1);
    // the outward normal carried from P to T1 along the curve
    if (!A.curve.line) { const s = d2(A.n, u2(s2(P, A.curve.c))) > 0 ? 1 : -1; n1 = m2(u2(s2(T1, A.curve.c)), s); } else n1 = A.n;
    const to = m2(n1, convex ? -1 : 1), c = Math.cos(spec.angle), s = Math.sin(spec.angle);
    const ray = { line: true, p: T1, d: a2(m2(back, c), m2(to, s)) };
    const hits = meet(ray, B.curve).filter((q) => d2(s2(q, T1), ray.d) > 1e-9 * spec.d1).sort((a, b) => l2(s2(a, T1)) - l2(s2(b, T1)));
    T2 = hits[0];
    if (!T2) throw no('angle_misses');
  } else T2 = chordPoint(B.curve, P, B.into, spec.d2 === undefined ? spec.d1 : spec.d2);
  return { T1, T2 };
}

/**
 * The tool's profile as 2-D pieces: the blend curve and then a way round the corner kept `h` clear of both faces (outside the
 * solid for a convex edge, inside it for a concave one).
 */
function toolProfile(G, K) {
  const { S, convex, sec } = G, P = sec.P, [A, B] = S;
  const sgn = convex ? 1 : -1;
  const chord = l2(s2(K.T1, K.T2));
  const h = 0.05 * Math.max(chord, l2(s2(K.T1, P)) * 0.5);
  // the outward normal of a side at a point q of its curve
  const normalAt = (s, q) => { if (s.curve.line) return s.n; const g = d2(s.n, u2(s2(P, s.curve.c))) > 0 ? 1 : -1; return m2(u2(s2(q, s.curve.c)), g); };
  // points beside face s from the blend's end T back to the edge, h clear of it
  const beside = (s, T) => {
    const out = [];
    let steps = 1;
    if (!s.curve.line) {
      const a = Math.abs(angleBetween(s2(T, s.curve.c), s2(P, s.curve.c)));
      const ok = Math.acos(Math.max(-1, 1 - (0.4 * h) / (s.curve.r + h)));
      steps = Math.max(1, Math.ceil(a / (2 * ok)));
    }
    for (let i = 0; i <= steps; i++) {
      let q;
      if (s.curve.line) q = a2(T, m2(s2(P, T), i / steps));
      else { const r0 = s2(T, s.curve.c), a = angleBetween(r0, s2(P, s.curve.c)) * (i / steps); q = a2(s.curve.c, [r0[0] * Math.cos(a) - r0[1] * Math.sin(a), r0[0] * Math.sin(a) + r0[1] * Math.cos(a)]); }
      out.push(a2(q, m2(normalAt(s, q), sgn * h)));
    }
    return out;
  };
  let start = K.T1, end = K.T2;
  if (!K.O && !K.cps) {                         // a straight blend is run on past both faces
    const u = u2(s2(K.T1, K.T2)), ext = h;
    start = a2(K.T1, m2(u, ext)); end = a2(K.T2, m2(u, -ext));
  }
  const a = K.O || K.cps ? beside(A, K.T1) : [a2(start, m2(normalAt(A, K.T1), sgn * h)), ...beside(A, K.T1).slice(1)];
  const b = K.O || K.cps ? beside(B, K.T2) : [a2(end, m2(normalAt(B, K.T2), sgn * h)), ...beside(B, K.T2).slice(1)];
  // round the corner: where the two clearances meet; on a knife edge (the normals opposed) they never do, and two points past the edge are used
  const together = 1 + d2(A.n, B.n);
  const corner = (s) => a2(P, m2(s2(m2(s.n, sgn), s.into), h));
  const round = together > 0.3 ? [a2(P, m2(a2(A.n, B.n), (sgn * h) / together))] : [corner(B), corner(A)];
  const path = [end, ...b.slice(0, -1), ...round, ...a.slice(0, -1).reverse(), start];
  return { blend: { start, end, O: K.O, r: K.r, cps: K.cps, w: K.w }, path };
}
function angleBetween(a, b) { return Math.atan2(a[0] * b[1] - a[1] * b[0], d2(a, b)); }

/** Cut a closed polygon (2-D) to the half plane u ≥ 0 (a revolved tool may not cross its axis). */
function clipLoop(V, eps) {
  const out = [];
  for (let i = 0; i < V.length; i++) {
    const p = V[i], q = V[(i + 1) % V.length], pin = p[0] >= -eps, qin = q[0] >= -eps;
    if (pin) out.push([p[0] > eps ? p[0] : 0, p[1]]);
    if (pin !== qin && Math.abs(p[0] - q[0]) > eps) out.push([0, p[1] + (q[1] - p[1]) * (p[0] / (p[0] - q[0]))]);
  }
  return out;
}
/** No point twice, and no point between two others on the same straight run. */
function tidy(V, tol, closed) {
  let out = V.filter((p, i) => i === 0 || l2(s2(p, V[i - 1])) > tol);
  if (closed && out.length > 1 && l2(s2(out[0], out[out.length - 1])) <= tol) out.pop();
  for (let again = true; again && out.length > 3;) {
    again = false;
    for (let i = closed ? 0 : 1; i < (closed ? out.length : out.length - 1); i++) {
      const p = out[(i + out.length - 1) % out.length], q = out[i], r = out[(i + 1) % out.length];
      const ax = q[0] === 0 && p[0] === 0 && r[0] === 0;
      if (ax) { out.splice(i, 1); again = true; break; }
    }
  }
  return out;
}

/** The profile as curves in space, the blend's own curve first; `flip` runs the loop the other way round. */
function curves3(G, prof, move = [0, 0, 0], flip = false) {
  const to3 = (p) => add(G.sec.to3(p), move), { start, end, O, r, cps, w } = prof.blend;
  const rev = G.sec.sweep.type === 'revolve', tol = 1e-9 * G.size;
  const list = [], seg = (a, b) => ({ kind: 'line', a: to3(a), b: to3(b) });
  if (cps) {
    const n = cps.length - 1;
    list.push({ kind: 'nurbs', degree: n, knots: [...Array(n + 1).fill(0), ...Array(n + 1).fill(1)], cps: cps.map(to3), w });
    const pts = tidy(prof.path, tol, false);
    for (let i = 0; i + 1 < pts.length; i++) list.push(seg(pts[i], pts[i + 1]));
  } else if (O) {
    const x = unit(sub(to3(start), to3(O)));
    const a = angleBetween(s2(start, O), s2(end, O));
    const z = mul(cross(G.sec.U, G.sec.V), Math.sign(a));
    list.push({ kind: 'arc', c: to3(O), x, y: cross(z, x), r, t0: 0, t1: Math.abs(a) });
    const pts = tidy(prof.path, tol, false);
    for (let i = 0; i + 1 < pts.length; i++) list.push(seg(pts[i], pts[i + 1]));
  } else {
    let V = [start, end, ...prof.path.slice(1, -1)];
    if (rev) {
      V = clipLoop(V, tol);
      // begin with the blend's own segment: the one that runs along the line start → end
      const u = u2(s2(end, start)), on = (p) => Math.abs(d2(s2(p, start), perp2(u))) <= 10 * tol;
      const k = V.findIndex((p, i) => on(p) && on(V[(i + 1) % V.length]) && l2(s2(p, V[(i + 1) % V.length])) > tol && d2(s2(V[(i + 1) % V.length], p), u) > 0);
      if (k < 0) throw no('profile');
      V = [...V.slice(k), ...V.slice(0, k)];
    }
    V = tidy(V, tol, true);
    for (let i = 0; i < V.length; i++) list.push(seg(V[i], V[(i + 1) % V.length]));
  }
  if (!flip) return list;
  return list.reverse().map((c) => (c.kind === 'line' ? { kind: 'line', a: c.b, b: c.a }
    : c.kind === 'nurbs' ? { ...c, cps: c.cps.slice().reverse(), w: c.w.slice().reverse() }
    : { kind: 'arc', c: c.c, x: add(mul(c.x, Math.cos(c.t1)), mul(c.y, Math.sin(c.t1))), y: add(mul(c.x, Math.sin(c.t1)), mul(c.y, -Math.cos(c.t1))), r: c.r, t0: 0, t1: c.t1 }));
}

/** How far a straight tool may run on past an end of its edge: only where every other face there closes the edge off. */
function overrun(topo, G, edgeIndex, end, want) {
  const e = G.e, v = e.v[end], out = mul(G.sec.sweep.dir, end ? 1 : -1);
  const named = new Set([...G.S.map((s) => s.name), ...(G.skip || [])]);
  let any = false;
  for (const f of topo.faces) {
    const touches = f.loops.some((l) => l.some((q) => { const k = topo.edges[Math.abs(q) - 1]; return k.v.includes(v) && Math.abs(q) - 1 !== edgeIndex; }));
    if (!touches || named.has(f.name)) continue;
    if (dot(outwardAt(f, topo.vertices[v]), out) <= 0.2) return 0;
    any = true;
  }
  return any ? want : 0;
}

/** The tool solid and what to do with it. */
function makeTool(api, topo, edgeIndex, spec, flip, across) {
  const G = across ? sidesAcross(topo, across.face, across.pair) : sides(topo, edgeIndex, spec.side);
  const K = blendCurve(G, spec);
  // about an axis, a contact point across the axis is no point of its face
  if (G.sec.sweep.type === 'revolve' && [K.T1, K.T2].some((q) => q[0] < -1e-9 * G.size)) throw no('too_far');
  const prof = toolProfile(G, K);
  const name = spec.kind === 'fillet' ? 'fillet' : 'chamfer';
  const e = G.e;
  let tool;
  if (G.sec.sweep.type === 'extrude') {
    const dir = unit(e.c.d);
    const length = e.t[1] - e.t[0];
    const want = 2 * Math.max(l2(s2(K.T1, G.sec.P)), l2(s2(K.T2, G.sec.P)));
    const ext = [0, 1].map((end) => (G.convex ? overrun(topo, G, edgeIndex, end, want) : 0));
    const mid = G.sec.m.p, from = sub(topo.vertices[e.v[0]], mul(dir, ext[0]));
    const move = mul(dir, dot(sub(from, mid), dir));
    if (spec.kind === 'fillet' && spec.radii) {
      // a radius law along the edge, [[fraction of the edge from its start, radius]], linear between the stops: between two flat
      // faces each piece is the ruled surface of the two end arcs (exact)
      if (!G.S.every((q) => q.curve.line)) throw no('variable_curved_face');
      const none = spec.radii.findIndex(([, r]) => r === 0);
      if (none >= 0) {
        // the radius runs out to nothing at one end of the edge: between two flat faces every section is the far end's section
        // shrunk toward that end's corner, so the tool is the cone over the far end's profile with its apex at the corner: a flat
        // triangle over each straight side of the profile and a piece of an oblique circular cone over its arc (exact, rational)
        if (spec.radii.length !== 2) throw no('variable_round_edge');
        const open = 1 - none, over = ext[open], rOpen = spec.radii[open][1] * (length + over) / length;
        const along = (f) => mul(dir, dot(sub(add(topo.vertices[e.v[0]], mul(dir, f * length)), mid), dir));
        const k = blendCurve(G, { ...spec, radius: rOpen });
        const curves = curves3(G, toolProfile(G, k), along(open ? 1 + over / length : -over / length), flip);
        const apex = add(G.sec.to3(G.sec.P), along(none));
        const line = (a, b) => ({ kind: 'line', a, b });
        const faces = [{ kind: 'planar', loops: [curves] }];
        for (const c of curves) {
          if (c.kind === 'line') { faces.push({ kind: 'planar', loops: [[c, line(c.b, apex), line(apex, c.a)]] }); continue; }
          if (c.kind !== 'arc' || !(c.t1 - c.t0 < Math.PI * 0.99)) throw no('variable_round_edge');
          const h = (c.t1 - c.t0) / 2, w = Math.cos(h), at = (t, r) => add(c.c, add(mul(c.x, r * Math.cos(t)), mul(c.y, r * Math.sin(t))));
          faces.push({ kind: 'bspline', degU: 2, degV: 1, knotsU: [0, 0, 0, 1, 1, 1], knotsV: [0, 0, 1, 1], cps: [[at(c.t0, c.r), apex], [at(c.t0 + h, c.r / w), apex], [at(c.t1, c.r), apex]], w: [[1, 1], [w, w], [1, 1]] });
        }
        return { tool: api.feature('surfaceSolid', null, { faces, name }).solid, convex: G.convex };
      }
      const sections = spec.radii.map(([f, r]) => { const k = blendCurve(G, { ...spec, radius: r }); return curves3(G, toolProfile(G, k), mul(dir, dot(sub(add(topo.vertices[e.v[0]], mul(dir, f * length)), mid), dir)), flip); });
      tool = api.feature('loft', null, { sections, degree: 1, name });
    } else if (spec.kind === 'chamfer' && spec.d1End !== undefined) {
      // the distance on face A runs linearly along the edge: a ruled loft between the two end profiles
      const slope = (spec.d1End - spec.d1) / length;
      const secAt = (s) => { const k = blendCurve(G, { ...spec, d1: spec.d1 + slope * s }); return curves3(G, toolProfile(G, k), mul(dir, dot(sub(add(topo.vertices[e.v[0]], mul(dir, s)), mid), dir)), flip); };
      tool = api.feature('loft', null, { sections: [secAt(-ext[0]), secAt(length + ext[1])], degree: 1, name });
    } else tool = api.feature('extrude', null, { profile: curves3(G, prof, move, flip), direction: dir, distance: length + ext[0] + ext[1], name });
  } else {
    if (spec.d1End !== undefined || spec.radii) return { tool: variableRevolved(api, topo, G, edgeIndex, spec, flip, name), convex: G.convex, fitted: true };
    const sweep = e.t[1] - e.t[0];
    let profile = curves3(G, prof, [0, 0, 0], flip);
    // the profile stands at the edge's middle: turned back to its start
    const back = -sweep / 2, k = G.sec.sweep.axis, o = G.sec.sweep.base;
    const sense = Math.sign(dot(cross(e.c.x, e.c.y), k)) || 1;
    if (sweep < TAU * (1 - 1e-9)) profile = profile.map((c) => turnCurve(c, o, k, back * sense));
    tool = api.feature('revolve', null, { profile, base: o, axis: k, angle: Math.min(TAU, sweep), name });
  }
  return { tool: tool.solid, convex: G.convex };
}

/**
 * A distance that runs linearly with the angle along a circular edge: the chamfer is then ruled between two spirals, which no
 * sweep of the kernel makes. The kernel skins (degree 3) sections taken every few degrees: a FITTED surface, said so by the caller.
 */
function variableRevolved(api, topo, G, edgeIndex, spec, flip, name) {
  const e = G.e, sweep = e.t[1] - e.t[0], o = G.sec.sweep.base, k = G.sec.sweep.axis;
  if (!(sweep < TAU * (1 - 1e-9))) throw no('variable_closed_edge');
  const sense = Math.sign(dot(cross(e.c.x, e.c.y), k)) || 1;
  // the sizes at an angle a from the edge's start (beyond the ends the law runs on)
  let size;
  if (spec.radii) {
    if (spec.radii.length !== 2) throw no('variable_round_edge');
    const [[, r0], [, r1]] = spec.radii;
    size = (a) => ({ radius: r0 + ((r1 - r0) * a) / sweep });
  } else size = (a) => ({ d1: spec.d1 + ((spec.d1End - spec.d1) * a) / sweep });
  // run a little past an end where the faces there close the edge off
  const room = Math.min(0.15, Math.max(size(0).radius || size(0).d1, size(sweep).radius || size(sweep).d1) / e.c.a);
  const ext = [0, 1].map((end) => (G.convex && closedOff(topo, G, edgeIndex, end) ? room : 0));
  const total = sweep + ext[0] + ext[1], n = Math.max(8, Math.ceil(total / (Math.PI / 48)));
  const sections = [];
  for (let i = 0; i <= n; i++) {
    const a = -ext[0] + (total * i) / n;
    const c = blendCurve(G, { ...spec, ...size(a) });
    sections.push(curves3(G, toolProfile(G, c), [0, 0, 0], flip).map((q) => turnCurve(q, o, k, (a - sweep / 2) * sense)));
  }
  return api.feature('loft', null, { sections, degree: 3, name }).solid;
}
/** At this end of the edge every other face turns away from it, so a tool may run past. */
function closedOff(topo, G, edgeIndex, end) {
  const e = G.e, v = e.v[end], p = topo.vertices[v], axis = cross(e.c.x, e.c.y);
  const out = mul(unit(cross(axis, sub(p, e.c.c))), end ? 1 : -1);
  const named = new Set(G.S.map((s) => s.name));
  let any = false;
  for (const f of topo.faces) {
    const touches = f.loops.some((l) => l.some((q) => Math.abs(q) - 1 !== edgeIndex && topo.edges[Math.abs(q) - 1].v.includes(v)));
    if (!touches || named.has(f.name)) continue;
    if (dot(outwardAt(f, p), out) <= 0.2) return false;
    any = true;
  }
  return any;
}

function turnCurve(c, o, k, a) {
  const c_ = Math.cos(a), s = Math.sin(a);
  const rv = (v) => add(add(mul(v, c_), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c_)));
  const rp = (p) => add(o, rv(sub(p, o)));
  return c.kind === 'line' ? { kind: 'line', a: rp(c.a), b: rp(c.b) } : c.kind === 'nurbs' ? { ...c, cps: c.cps.map(rp) } : { ...c, c: rp(c.c), x: rv(c.x), y: rv(c.y) };
}

/** Blend one edge; the solid given stays as it is. */
export function sectionBlend(api, solid, edgeIndex, spec) {
  KernelError = api.KernelError;
  const topo = api.topology(solid);
  const before = api.measure(solid);
  // SMLib's sweeps come out inside out for a profile run one way round (its Boolean then keeps the wrong side): the other way
  // is tried, and whatever comes out is held to the checks below before it is handed on.
  let first = null;
  for (const flip of [false, true]) {
    try { return attempt(api, solid, topo, before, edgeIndex, spec, flip); } catch (e) {
      if (!(e instanceof KernelError)) throw e;
      first = first || e;
    }
  }
  throw first;
}
/**
 * Round the edge that two parallel straight edges of one face stand in for (see sidesAcross): the ball rolls on the faces beyond
 * them and the face between is swallowed. The solid given stays as it is. The caller checks that the face is gone.
 */
export function acrossBlend(api, solid, faceIndex, pair, spec) {
  KernelError = api.KernelError;
  const topo = api.topology(solid), before = api.measure(solid);
  let first = null;
  for (const flip of [false, true]) {
    try { return attempt(api, solid, topo, before, pair[0], spec, flip, { face: faceIndex, pair }); } catch (e) {
      if (!(e instanceof KernelError)) throw e;
      first = first || e;
    }
  }
  throw first;
}
function attempt(api, solid, topo, before, edgeIndex, spec, flip, across) {
  const { tool, convex, fitted } = makeTool(api, topo, edgeIndex, spec, flip, across);
  let res, toolVolume;
  try {
    toolVolume = api.measure(tool).volume;
    if (!(toolVolume > 0)) throw no('tool_inside_out');
    res = api.boolean(solid, tool, convex ? 'subtract' : 'union');
  } finally { api.dispose(tool); }
  const drop = (why) => { api.dispose(res.solid); return no(why); };
  let after;
  try { after = api.measure(res.solid); } catch (e) { api.dispose(res.solid); throw e; }
  const change = after.volume - before.volume;
  if (res.shells !== api.shells(solid)) throw drop('pieces');
  // taken away (added), and never more than the tool holds
  if (!(convex ? change < 0 : change > 0) || Math.abs(change) > toolVolume * (1 + 1e-7)) throw drop('volume');
  if (!api.faces(res.solid).faces.some((f) => /^(fillet|chamfer)\./.test(f.base || f.name))) throw drop('no_face');
  return fitted ? { ...res, fittedBlend: true } : res;
}

/**
 * The round a ball rolls along ONE straight edge between two flat faces while its radius runs linearly from one end to the
 * other: the balls' envelope is a right circular cone that touches both faces (its apex where the radius would reach nothing,
 * its axis the line of the balls' centers). The tool is what lies between the two faces and the plane through the two lines of
 * contact, less that cone: the kernel rules the wedge between two triangles, makes the cone, and does both Booleans. Where the
 * faces at an end close the edge off, the tool runs on past it (the round runs out to them). The solid given stays as it is.
 *   radii: the radius at each end vertex of the edge, { [vertexIndex]: radius }; coneName: the name the cone's face takes
 */
export function coneBlend(api, solid, edgeIndex, radii, coneName) {
  KernelError = api.KernelError;
  const topo = api.topology(solid), before = api.measure(solid);
  const G = sides(topo, edgeIndex);
  if (G.sec.sweep.type !== 'extrude' || !G.S.every((q) => q.curve.line)) throw no('variable_curved_face');
  const e = G.e, d = unit(e.c.d), E = (t) => add(e.c.p, mul(e.c.d, t));
  const ends = e.v.map((v) => ({ t: dot(sub(topo.vertices[v], e.c.p), d), r: radii[v] })).sort((a, b) => a.t - b.t);
  if (ends.length !== 2 || !ends.every((q) => q.r > 0) || !(ends[1].t - ends[0].t > 1e-9 * G.size)) throw no('edge');
  const k = (ends[1].r - ends[0].r) / (ends[1].t - ends[0].t);
  if (Math.abs(k) < 1e-12) throw no('variable_constant');
  const dir3 = (a) => add(mul(G.sec.U, a[0]), mul(G.sec.V, a[1]));
  const uA = dir3(G.S[0].into), uB = dir3(G.S[1].into), phi = Math.acos(Math.max(-1, Math.min(1, dot(uA, uB)))) / 2;
  if (!(Math.sin(phi) > 1e-6 && Math.cos(phi) > 1e-6)) throw no('smooth_edge');
  const w = unit(add(uA, uB)), cot = Math.cos(phi) / Math.sin(phi);
  const tS = ends[0].t - ends[0].r / k, O = E(tS), rAt = (t) => k * (t - tS);
  const run = add(d, mul(w, k / Math.sin(phi))), ax = mul(unit(run), Math.sign(k)), tanA = Math.abs(k) / Math.sqrt(dot(run, run) - k * k);
  // past an end the faces close off, but never near the apex
  const want = 2 * Math.max(ends[0].r, ends[1].r) * cot;
  const ext = [0, 1].map((end) => (G.convex ? overrun(topo, G, edgeIndex, e.c && dot(sub(topo.vertices[e.v[1]], topo.vertices[e.v[0]]), d) > 0 ? end : 1 - end, want) : 0));
  const span = [ends[0].t - ext[0], ends[1].t + ext[1]].map((t, i) => { const least = tS + (0.25 * ends[i].r) / k; return i === (k > 0 ? 0 : 1) ? (k > 0 ? Math.max(t, least) : Math.min(t, least)) : t; });
  const tri = (t) => { const a = E(t), l = rAt(t) * cot; return [a, add(a, mul(uA, l)), add(a, mul(uB, l))]; };
  const T = span.map(tri), heights = T.flat().map((p) => dot(sub(p, O), ax)), h1 = 0.5 * Math.min(...heights), h2 = 1.5 * Math.max(...heights);
  if (!(h1 > 0)) throw no('too_far');
  const loop = (q, flip) => { const l = [[q[0], q[1]], [q[1], q[2]], [q[2], q[0]]].map(([a, b]) => ({ kind: 'line', a, b })); return flip ? l.reverse().map((c) => ({ kind: 'line', a: c.b, b: c.a })) : l; };
  const made = [];
  const keep = (h) => { made.push(h); return h; };
  let res = null;
  try {
    let wedge = null;
    for (const flip of [false, true]) {
      const x = keep(api.feature('loft', null, { sections: T.map((q) => loop(q, flip)), degree: 1, name: 'blendtool' }).solid);
      if (api.measure(x).volume > 0) { wedge = x; break; }
    }
    if (wedge === null) throw no('tool_inside_out');
    const cone = keep(api.primitive('cone', { base: add(O, mul(ax, h1)), axis: ax, radius: h1 * tanA, radius2: h2 * tanA, height: h2 - h1, name: coneName }));
    const tool = keep(api.boolean(wedge, cone, 'subtract').solid);
    const toolVolume = api.measure(tool).volume;
    if (!(toolVolume > 0)) throw no('tool_inside_out');
    res = api.boolean(solid, tool, G.convex ? 'subtract' : 'union');
    const change = api.measure(res.solid).volume - before.volume;
    if (res.shells !== api.shells(solid)) throw no('pieces');
    if (!(G.convex ? change < 0 : change > 0) || Math.abs(change) > toolVolume * (1 + 1e-7)) throw no('volume');
    const out = res; res = null;
    return out;
  } finally {
    if (res) api.dispose(res.solid);
    for (const h of made) api.dispose(h);
  }
}

export { sides as edgeSection };
