// SPDX-License-Identifier: Apache-2.0
// profile-solid.js — offsets, walls and thickened sheets of the two shapes whose 3D distance is a 2D one: a solid (or sheet) of
// revolution and a right extrusion, of lines and circle arcs. Read off the body's exact faces, worked in the plane (profile2d.js:
// exact, the faces that cross or vanish trimmed away), revolved or extruded again by SMLib. Every result still goes through the
// caller's own checks against the source; a body that is not one of the two shapes is left alone (null). DOM-free.

import { line, arc, region, merged, meet, nearest, inside, pieceFrom, pieceTo, pieceHeading, pointAt, tangentAt, dist2 } from './profile2d.js';

const TAU = 2 * Math.PI;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => mul(a, 1 / len(a));
const wrap = (a) => { const x = a % TAU; return x < 0 ? x + TAU : x; };
const parallel = (a, b) => len(cross(a, b)) <= 1e-9;
const perpendicular = (a) => unit(cross(a, Math.abs(a[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0]));

const sizeOfTopo = (t) => {
  const lo = [1e300, 1e300, 1e300], hi = [-1e300, -1e300, -1e300];
  for (const p of [...t.vertices, ...t.faces.map((f) => f.at)]) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  for (const e of t.edges) if (e.c.kind === 'circle') for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], e.c.c[k] - e.c.a); hi[k] = Math.max(hi[k], e.c.c[k] + e.c.a); }
  for (const f of t.faces) if (f.s.r > 0) for (let k = 0; k < 3; k++) { const R = (f.s.R || 0) + f.s.r; lo[k] = Math.min(lo[k], f.s.o[k] - R); hi[k] = Math.max(hi[k], f.s.o[k] + R); }
  return Math.max(1e-9, len(sub(hi, lo)));
};
const edgesOfFace = (f) => [...new Set(f.loops.flat().map((c) => Math.abs(c) - 1))];

/** Add a meridian piece, faces on the same piece gathered (a surface split at its seams is one). */
function put(segs, c, face, tol) {
  const a = pointAt(c, 0), b = pointAt(c, 1), m = pointAt(c, 0.5);
  for (const s of segs) {
    const A = pointAt(s.c, 0), B = pointAt(s.c, 1);
    if (dist2(pointAt(s.c, 0.5), m) <= tol && ((dist2(A, a) <= tol && dist2(B, b) <= tol) || (dist2(A, b) <= tol && dist2(B, a) <= tol))) { s.faces.push(face); return; }
  }
  segs.push({ c, faces: [face] });
}

/** Every end off the axis must be shared by two pieces (a sheet: one or two). */
function chained(segs, tol, sheet, offAxis) {
  const ends = segs.flatMap((s) => (s.c.t === 'A' && s.c.sw >= TAU - 1e-9 ? [] : [pointAt(s.c, 0), pointAt(s.c, 1)]));
  return ends.every((p) => { if (!offAxis(p)) return true; const n = ends.filter((q) => dist2(p, q) <= tol).length; return n === 2 || (sheet && n === 1); });
}

/** The meridian of a body of revolution, or null. */
function revolved(t, sheet) {
  const candidates = [], tried = [];
  for (const f of t.faces) if (f.s.kind === 'cylinder' || f.s.kind === 'cone' || f.s.kind === 'torus') candidates.push([f.s.o, f.s.z]);
  if (!candidates.length) {
    for (const e of t.edges) if (e.c.kind === 'circle') candidates.push([e.c.c, unit(cross(e.c.x, e.c.y))]);
    for (const f of t.faces) if (f.s.kind === 'sphere') candidates.push([f.s.o, f.s.z]);
  }
  // a sphere's or a seam's circle names no axis of its own: each direction is tried until the whole body is one about it
  for (const [o, z] of candidates) {
    if (!(len(z) > 0)) continue;
    const u = unit(z);
    if (tried.some(([p, d]) => parallel(d, u) && len(cross(sub(o, p), u)) <= 1e-9 * (1 + len(p)))) continue;
    tried.push([o, u]);
    const r = meridianAbout(t, sheet, o, u);
    if (r) return r;
  }
  return null;
}
function meridianAbout(t, sheet, o, z1) {
  const size = sizeOfTopo(t), tol = 1e-7 * size;
  const height = (p) => dot(sub(p, o), z1), radius = (p) => len(sub(sub(p, o), mul(z1, height(p))));
  const onAxis = (p) => radius(p) <= tol, md = (p) => [radius(p), height(p)];
  const rings = new Map();
  t.edges.forEach((e, i) => { if (e.c.kind === 'circle' && parallel(unit(cross(e.c.x, e.c.y)), z1) && onAxis(e.c.c)) rings.set(i, [e.c.a, height(e.c.c)]); });
  // every edge of a turned body is a circle about the axis or lies in one plane through it (a seam): else this is not the axis
  const away = (p) => { const q = sub(p, o), v = sub(q, mul(z1, dot(q, z1))); return len(v) > tol ? unit(v) : null; };
  for (let k = 0; k < t.edges.length; k++) {
    const e = t.edges[k];
    if (rings.has(k)) continue;
    const mids = e.mid ? [e.mid] : [];
    if (!mids.length && e.c.kind !== 'line') return null;
    const dirs = [...e.v.map((v) => t.vertices[v]), ...mids].map(away).filter(Boolean);
    if (dirs.some((d) => len(sub(d, dirs[0])) > 1e-6)) return null;
  }
  const segs = [];
  for (let i = 0; i < t.faces.length; i++) {
    const f = t.faces[i], s = f.s;
    const at = md(f.at), pts = [];
    for (const k of edgesOfFace(f)) { const p = rings.get(k); if (p && !pts.some((q) => dist2(p, q) <= tol)) pts.push(p); }
    if (s.kind === 'plane') {
      if (!parallel(s.n, z1) || !pts.length || pts.length > 2) return null;
      const h = height(s.o), radii = pts.map((p) => p[0]).sort((a, b) => a - b);
      if (radii.length === 1) radii.unshift(0);
      put(segs, line([radii[0], h], [radii[1], h]), i, tol);
    } else if (s.kind === 'cylinder') {
      if (!parallel(s.z, z1) || !onAxis(s.o) || pts.length !== 2) return null;
      put(segs, line([s.r, pts[0][1]], [s.r, pts[1][1]]), i, tol);
    } else if (s.kind === 'cone') {
      if (!parallel(s.z, z1) || !onAxis(s.o) || !pts.length || pts.length > 2) return null;
      const ends = pts.length === 2 ? pts : [pts[0], [0, height(s.o)]];
      put(segs, line(ends[0], ends[1]), i, tol);
    } else if (s.kind === 'sphere') {
      if (!onAxis(s.o)) return null;
      const h0 = height(s.o), ang = (p) => Math.atan2(p[1] - h0, p[0]);
      const cuts = [-Math.PI / 2, ...pts.map(ang), Math.PI / 2].sort((a, b) => a - b), a = ang(at);
      let lo = -Math.PI / 2, hi = Math.PI / 2;
      for (const c of cuts) { if (c <= a && c > lo) lo = c; if (c >= a && c < hi) hi = c; }
      put(segs, arc([0, h0], s.r, wrap(lo), hi - lo), i, tol);
    } else if (s.kind === 'torus') {
      if (!parallel(s.z, z1) || !onAxis(s.o) || !(s.R > s.r)) return null;
      const h0 = height(s.o), ang = (p) => wrap(Math.atan2(p[1] - h0, p[0] - s.R));
      const cuts = pts.map(ang);
      if (cuts.length < 2) put(segs, arc([s.R, h0], s.r, 0, TAU), i, tol);
      else {
        const a = ang(at);
        let lo = cuts[0], back = Infinity, fwd = Infinity;
        for (const c of cuts) { const b = wrap(a - c); if (b < back) { back = b; lo = c; } fwd = Math.min(fwd, wrap(c - a)); }
        put(segs, arc([s.R, h0], s.r, lo, back + fwd), i, tol);
      }
    } else return null;
  }
  if (!segs.length || !chained(segs, tol * 4, sheet, (p) => Math.abs(p[0]) > tol * 4)) return null;
  const e1 = perpendicular(z1);
  return {
    kind: 'revolve', segs, size, o, e1, z: z1,
    point: (p) => add(add(o, mul(e1, p[0])), mul(z1, p[1])),
    flat: (v) => [dot(v, e1), dot(v, z1)], md,
  };
}

/** The section of a right extrusion along D, or null. A solid has two caps; a sheet none. */
function extrudedAlong(t, D, sheet) {
  const size = sizeOfTopo(t), tol = 1e-7 * size;
  const heights = t.vertices.map((p) => dot(p, D)), z0 = Math.min(...heights), z1 = Math.max(...heights);
  if (!(z1 - z0 > tol) || heights.some((h) => h - z0 > tol && z1 - h > tol)) return null;
  const caps = [], sides = [];
  for (let i = 0; i < t.faces.length; i++) {
    const s = t.faces[i].s;
    if (s.kind === 'plane' && parallel(s.n, D)) caps.push(i);
    else if (s.kind === 'plane' && Math.abs(dot(unit(s.n), D)) <= 1e-9) sides.push(i);
    else if (s.kind === 'cylinder' && parallel(s.z, D)) sides.push(i);
    else return null;
  }
  if (!sides.length || caps.length !== (sheet ? 0 : 2)) return null;
  if (!sheet) { const h = caps.map((i) => dot(t.faces[i].s.o, D)); if (Math.abs(h[0] - h[1]) <= tol) return null; if (h[0] > h[1]) caps.reverse(); }
  const e1 = perpendicular(D), e2 = cross(D, e1);
  const flat = (v) => [dot(v, e1), dot(v, e2)];
  const low = new Set(t.edges.map((e, i) => (e.v.every((v) => dot(t.vertices[v], D) - z0 <= tol) && e.c.kind !== 'other' ? i : -1)).filter((i) => i >= 0));
  const segs = [];
  const bottom = sheet ? null : new Set(edgesOfFace(t.faces[caps[0]]));
  for (const i of sides) {
    let found = 0;
    for (const k of edgesOfFace(t.faces[i])) {
      if (!low.has(k) || (bottom && !bottom.has(k))) continue;
      const e = t.edges[k], c = e.c;
      found++;
      if (c.kind === 'line') put(segs, line(flat(t.vertices[e.v[0]]), flat(t.vertices[e.v[1]])), i, tol);
      else if (c.kind === 'circle' && parallel(cross(c.x, c.y), D)) {
        const at = (u) => add(c.c, add(mul(c.x, c.a * Math.cos(u)), mul(c.y, c.a * Math.sin(u))));
        const centre = flat(c.c), [t0, t1] = e.t, sweep = Math.min(TAU, t1 - t0);
        // counter-clockwise in (e1, e2): the circle's own turn, or against it
        const ccw = dot(cross(c.x, c.y), D) > 0, start = flat(at(ccw ? t0 : t1));
        put(segs, arc(centre, c.a, wrap(Math.atan2(start[1] - centre[1], start[0] - centre[0])), sweep >= TAU - 1e-9 ? TAU : sweep), i, tol);
      } else return null;
    }
    if (!found) return null;
  }
  if (!chained(segs, tol * 4, sheet, () => true)) return null;
  return {
    kind: 'prism', segs, size, caps, e1, e2, D, z0, z1,
    point: (p, h = z0) => add(add(mul(e1, p[0]), mul(e2, p[1])), mul(D, h)),
    flat,
  };
}

function extruded(t, sheet) {
  const tried = [];
  const candidates = [];
  for (const f of t.faces) if (f.s.kind === 'cylinder') candidates.push(f.s.z);
  const planes = t.faces.filter((f) => f.s.kind === 'plane').map((f) => unit(f.s.n));
  if (sheet) { for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) if (!parallel(planes[i], planes[j])) candidates.push(cross(planes[i], planes[j])); }
  else candidates.push(...planes);
  for (const c of candidates) {
    const D = unit(c);
    if (tried.some((x) => parallel(x, D))) continue;
    tried.push(D);
    const r = extrudedAlong(t, D, sheet);
    if (r) return r;
  }
  return null;
}

export function createProfileOps(K) {
  const { call, curveList } = K;

  /** A closed 2D loop as the 3D curves of SMLib's profile. */
  function curves(body, loop, h) {
    return loop.map(({ c, back }) => {
      const point = (p) => (body.kind === 'revolve' ? body.point(p) : body.point(p, h));
      if (c.t === 'L') return { kind: 'line', a: point(back ? c.b : c.a), b: point(back ? c.a : c.b) };
      const x = body.e1, y = body.kind === 'revolve' ? body.z : body.e2, centre = point(c.c);
      return back ? { kind: 'arc', c: centre, x, y: mul(y, -1), r: c.r, t0: -(c.a0 + c.sw), t1: -c.a0 } : { kind: 'arc', c: centre, x, y, r: c.r, t0: c.a0, t1: c.a0 + c.sw };
    });
  }
  const area = (loop) => {
    let a = 0;
    for (const p of loop) { let prev = pieceFrom(p); for (let i = 1; i <= 16; i++) { const q = pointAt(p.c, p.back ? 1 - i / 16 : i / 16); a += prev[0] * q[1] - q[0] * prev[1]; prev = q; } }
    return a / 2;
  };
  /** Outer loops each with the holes inside it. */
  function lumps(loops) {
    const outers = loops.filter((l) => area(l) > 0).map((l) => ({ outer: l, holes: [], a: area(l) }));
    for (const hole of loops.filter((l) => area(l) < 0)) {
      const p = pointAt(hole[0].c, 0.5);
      const home = outers.filter((o) => inside(o.outer.map((x) => x.c), p)).sort((a, b) => a.a - b.a)[0];
      if (!home) return null;
      home.holes.push(hole);
    }
    return outers.length ? outers : null;
  }
  const free = (h) => { try { call('dispose', h); } catch (_) { /* gone */ } };

  /** The solid of the loops: turned about the axis, or extruded from h0 to h1. Several lumps: one body of them all. */
  function solidOf(body, loops, tag, h0, h1) {
    const groups = lumps(loops);
    if (!groups) return null;
    const made = [];
    try {
      for (const g of groups) {
        const list = curveList([g.outer, ...g.holes].flatMap((l) => curves(body, l, h0)), 'profile');
        made.push(body.kind === 'revolve' ? call('revolve', list, body.o, body.z, TAU, tag).solid : call('extrude', list, body.D, h1 - h0, tag).solid);
      }
      let out = made[0];
      for (let i = 1, n = made.length; i < n; i++) { out = call('boolean', out, made[i], 0, false).solid; made.push(out); }
      made.splice(made.indexOf(out), 1);
      return out;
    } finally { made.forEach(free); }
  }

  const mirrored = (c) => (c.t === 'L' ? line([-c.a[0], c.a[1]], [-c.b[0], c.b[1]]) : arc([-c.c[0], c.c[1]], c.r, wrap(Math.PI - c.a0 - c.sw), c.sw));
  /** The source's curves in the whole plane (a meridian with its mirror image: distance to the body is distance to the two). */
  const whole = (body) => (body.kind === 'revolve' ? body.segs.flatMap((s) => [s, { ...s, c: mirrored(s.c), mirror: true }]) : body.segs);

  function offsets(c, d) {
    if (c.t === 'L') {
      const u = tangentAt(c, 0), n = [-u[1] * d, u[0] * d];
      return [1, -1].map((k) => line([c.a[0] + k * n[0], c.a[1] + k * n[1]], [c.b[0] + k * n[0], c.b[1] + k * n[1]]));
    }
    return [c.r + d, c.r - d].filter((r) => r > 1e-9 * d).map((r) => arc(c.c, r, c.a0, c.sw));
  }
  const rounds = (c, d) => (c.t === 'A' && c.sw >= TAU - 1e-9 ? [] : [arc(pointAt(c, 0), d, 0, TAU), arc(pointAt(c, 1), d, 0, TAU)]);

  function bounds(segs, pad) {
    const lo = [1e300, 1e300], hi = [-1e300, -1e300];
    for (const s of segs) {
      const pts = s.c.t === 'L' ? [s.c.a, s.c.b] : [[s.c.c[0] - s.c.r, s.c.c[1] - s.c.r], [s.c.c[0] + s.c.r, s.c.c[1] + s.c.r]];
      for (const p of pts) for (let k = 0; k < 2; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    }
    return { lo: [lo[0] - pad, lo[1] - pad], hi: [hi[0] + pad, hi[1] + pad] };
  }

  /** The region, with a meridian's cut at the axis. */
  function outline(body, cands, pred, reach) {
    const eps = 1e-9 * body.size;
    let p = pred;
    if (body.kind === 'revolve') {
      const b = bounds(whole(body), reach * 2 + body.size);
      cands = [...cands, line([0, b.lo[1]], [0, b.hi[1]])];
      p = (q) => q[0] > 0 && pred(q);
    }
    const loops = region(cands, p, eps);
    return loops && loops.length ? loops.map((l) => merged(l, eps * 16)) : null;
  }

  /** Sharp corners: an arc about a corner of the source, running tangent from one wall's offset into the next, is replaced by the
   *  two run on to where they meet, when that point still keeps its distance (`keeps`). */
  function sharpen(body, loops, corners, keeps) {
    const tol = 1e-7 * body.size;
    for (const loop of loops) {
      for (let i = 0; i < loop.length && loop.length > 2; i++) {
        const p = loop[i];
        if (p.c.t !== 'A' || !corners.some((v) => dist2(v, p.c.c) <= tol)) continue;
        const j = (i + loop.length - 1) % loop.length, k = (i + 1) % loop.length, a = loop[j], b = loop[k];
        const tangent = (x, y) => { const h = pieceHeading(x, 1), g = pieceHeading(y, 0); return h[0] * g[0] + h[1] * g[1] > 1 - 1e-7; };
        if (!tangent(a, p) || !tangent(p, b) || p.c.sw >= Math.PI * 0.999) continue;
        const X = meet(a.c, b.c, pointAt(p.c, 0.5));
        if (!X || !keeps(X)) continue;
        const run = (piece, end) => {
          const c = piece.c;
          if (c.t === 'L') return { c: end ? line(pieceFrom(piece), X) : line(X, pieceTo(piece)), back: false };
          const at = wrap(Math.atan2(X[1] - c.c[1], X[0] - c.c[0])), atStart = end === piece.back;   // which end of the arc moves
          const sw = atStart ? wrap(c.a0 + c.sw - at) : wrap(at - c.a0);
          return { c: arc(c.c, c.r, atStart ? at : c.a0, sw), back: piece.back };
        };
        loop[j] = run(a, true); loop[k] = run(b, false);
        loop.splice(i, 1); i--;
      }
    }
    return loops;
  }

  const cornersOf = (segs) => segs.filter((s) => !(s.c.t === 'A' && s.c.sw >= TAU - 1e-9)).flatMap((s) => [pointAt(s.c, 0), pointAt(s.c, 1)]);
  const read = (t, sheet, prism = true) => revolved(t, sheet) || (prism ? extruded(t, sheet) : null);

  /** The distance from p to the whole surface of a face record. */
  function toSurface(s, p) {
    if (s.kind === 'plane') return Math.abs(dot(sub(p, s.o), unit(s.n)));
    if (s.kind === 'sphere') return Math.abs(len(sub(p, s.o)) - s.r);
    if (s.kind !== 'cylinder' && s.kind !== 'cone' && s.kind !== 'torus') return Infinity;
    const z = unit(s.z), q = sub(p, s.o), h = dot(q, z), r = len(sub(q, mul(z, h)));
    if (s.kind === 'cylinder') return Math.abs(r - s.r);
    if (s.kind === 'torus') return Math.abs(Math.hypot(r - s.R, h) - s.r);
    return Math.abs(r * Math.cos(s.a) - h * Math.sin(s.a));
  }

  /** Names as the kernel's own operations give them: a face on a source face keeps its name (an opened one: rim), a face a
   *  wall's distance from one is its offset copy, any other is new. */
  function name(h, source, t, how) {
    const res = call('topology', h, false).faces;
    const all = t.faces.map((_, i) => i);
    const d = call('facesDistance', source, all, res.flatMap((f) => f.at)).d;
    const tol = 1e-6 * sizeOfTopo(t);
    let k = 0;
    res.forEach((_, i) => {
      const row = d[i], near = row.indexOf(Math.min(...row));
      let n = null;
      if (row[near] <= tol) n = how.open.includes(near) ? `${how.tag}.rim:${t.faces[near].name}` : t.faces[near].name;
      else {
        const p = res[i].at;
        // the face it was offset from: the face's own point lies the thickness off that surface (two faces being that far apart
        // is not enough: the cylinder about a corner is that far from both planes it joins, and is neither's offset)
        let from = all.find((j) => !how.open.includes(j) && Math.abs(row[j] - how.thick(j)) <= tol && !(Math.abs(toSurface(t.faces[j].s, p) - how.thick(j)) > tol && Number.isFinite(toSurface(t.faces[j].s, p))));
        if (from === undefined) from = all.find((j) => !how.open.includes(j) && Math.abs(toSurface(t.faces[j].s, p) - how.thick(j)) <= tol);
        const lies = how.open.find((j) => toSurface(t.faces[j].s, p) <= tol);
        if (from === undefined && lies !== undefined) n = `${how.tag}.rim:${t.faces[lies].name}`;
        else if (from !== undefined && how.copy) n = `${how.tag}.${how.copy}:${t.faces[from].name}`;
        else if (from !== undefined && how.keep) n = t.faces[from].name;
      }
      if (n === null) n = `${how.tag}.${how.fresh}#${k++}`;
      call('setFaceName', h, i, n);
    });
    return h;
  }

  /** The solid offset by d (> 0 out, < 0 in), corners round or sharp. An extrusion only inward (grown, its cap edges turn). */
  function offset(source, t, d, sharp, tag) {
    const body = read(t, false, true);
    if (!body) return null;
    const a = Math.abs(d), segs = whole(body), cs = segs.map((s) => s.c);
    const dist = (p) => Math.min(...cs.map((c) => nearest(c, p).d));
    const pred = d < 0 ? (p) => inside(cs, p) && dist(p) > a : (p) => inside(cs, p) || dist(p) < a;
    const cands = [...cs, ...cs.flatMap((c) => [...offsets(c, a), ...rounds(c, a)])];
    let loops = outline(body, cands, pred, a);
    if (!loops) return null;
    if (sharp) loops = sharpen(body, loops, cornersOf(segs), (X) => dist(X) >= a * (1 - 1e-9));
    let h;
    if (body.kind === 'revolve') h = solidOf(body, loops, tag);
    else if (d < 0) { if (!(body.z1 - body.z0 > 2 * a)) return null; h = solidOf(body, loops, tag, body.z0 + a, body.z1 - a); }
    else {
      // grown: the grown section extruded d past both ends, its two caps' edges then rounded by d. That is the grown body only
      // where shrinking the grown section by d gives the section back (no corner filled, no hole closed): else not this way
      if (!sharp) {
        const out = loops.flatMap((l) => l.map((x) => x.c));
        const back = outline(body, [...out, ...out.flatMap((c) => [...offsets(c, a), ...rounds(c, a)])], (p) => inside(out, p) && out.every((c) => nearest(c, p).d > a), a);
        const src = outline(body, cs, (p) => inside(cs, p), 0);
        const total = (ls) => ls.reduce((sum, l) => sum + area(l), 0);
        if (!back || !src || Math.abs(total(back) - total(src)) > 1e-9 * body.size * body.size) return null;
      }
      h = solidOf(body, loops, tag, body.z0 - a, body.z1 + a);
      if (h === null || sharp) return h === null ? null : name(h, source, t, { tag, open: [], thick: () => a, keep: true, fresh: 'blend' });
      const at = call('topology', h, false);
      const on = (p, z) => Math.abs(dot(p, body.D) - z) <= 1e-7 * body.size;
      const rims = at.edges.map((e, i) => ([body.z0 - a, body.z1 + a].some((z) => e.v.every((v) => on(at.vertices[v], z)) && (!e.mid || on(e.mid, z))) ? i : -1)).filter((i) => i >= 0);
      try { const out = call('fillet', h, rims, a, 1, tag).solid; return name(out, source, t, { tag, open: [], thick: () => a, keep: true, fresh: 'blend' }); }
      finally { free(h); }
    }
    return h === null ? null : name(h, source, t, { tag, open: [], thick: () => a, keep: true, fresh: 'blend' });
  }

  /**
   * A wall: every point of the source within a face's thickness of that face (inward), or every point outside within it
   * (outward), the faces in `open` no walls and their surfaces the end of the wall. Corners sharp.
   */
  function wall(source, t, open, thick, inward, tag) {
    const body = read(t, false, inward);
    if (!body) return null;
    const how = { tag, open, thick, copy: inward ? 'inner' : 'outer', fresh: 'rim' };
    const caps = body.kind === 'prism' ? body.caps : [];
    const segs = whole(body), cs = segs.map((s) => s.c);
    const kept = segs.filter((s) => !s.faces.every((f) => open.includes(f)));
    const closed = segs.filter((s) => s.faces.every((f) => open.includes(f)));
    if (segs.some((s) => s.faces.some((f) => open.includes(f)) && !closed.includes(s))) return null;   // a face half opened
    const of = (s) => thick(s.faces[0]);
    if (kept.some((s) => s.faces.some((f) => thick(f) !== of(s)))) return null;
    const deep = Math.max(...kept.map(of), 0);
    // at an opening a kept face's surface runs on until it meets the opening's: its curve is run on past that end
    const open2d = closed.flatMap((s) => [pointAt(s.c, 0), pointAt(s.c, 1)]);
    const atOpening = (p) => (body.kind !== 'revolve' || Math.abs(p[0]) > 1e-7 * body.size) && open2d.some((q) => dist2(p, q) <= 1e-7 * body.size);
    const far = 4 * body.size;
    // ... unless it is tangent to the opening there and its wall's own side, run on, never comes to the opening's surface (a
    // round that runs out into an opened flat face: the round's inner face curls away under it). The wall then ends at that
    // edge, square to the face, as the kernel's own shell ends it: the points past the end's normal are no part of that
    // face's wall.
    const outAt = (c, u) => { const d = tangentAt(c, u); return u ? d : [-d[0], -d[1]]; };
    const flushAt = (c, u, w) => {
      const p = pointAt(c, u), d = outAt(c, u);
      const touched = closed.filter((o) => [0, 1].some((k) => { const q = tangentAt(o.c, k); return dist2(pointAt(o.c, k), p) <= 1e-7 * body.size && Math.abs(d[0] * q[1] - d[1] * q[0]) <= 1e-9; }));
      if (!touched.length) return false;
      const side = offsets(c, w).filter((o) => inside(cs, pointAt(o, 0.5)) === inward);
      if (side.length !== 1) return false;
      const from = pointAt(side[0], u);
      return touched.every((o) => { const X = meet(side[0], o.c, from); return !X || (X[0] - from[0]) * d[0] + (X[1] - from[1]) * d[1] <= 1e-9 * body.size; });
    };
    const run = kept.map((s) => {
      const c = s.c, at = [atOpening(pointAt(c, 0)), atOpening(pointAt(c, 1))];
      const flush = [0, 1].filter((u) => at[u] && flushAt(c, u, of(s))), ends = at.map((x, u) => x && !flush.includes(u));
      if (!at[0] && !at[1]) return { s, c, caps: [0, 1], flush };
      const caps = [0, 1].filter((u) => !at[u]);
      if (!ends[0] && !ends[1]) return { s, c, caps, flush };
      if (c.t === 'L') {
        const u = tangentAt(c, 0);
        const reach = (p, d) => {   // a meridian's line stops at the axis: the mirror image carries the other side
          let k = far;
          if (body.kind === 'revolve' && d[0] * p[0] < 0) k = Math.min(k, -p[0] / d[0]);
          return [p[0] + d[0] * k, p[1] + d[1] * k];
        };
        return { s, c: line(ends[0] ? reach(c.a, [-u[0], -u[1]]) : c.a, ends[1] ? reach(c.b, u) : c.b), caps: caps.map((x) => x), flush };
      }
      const room = TAU - c.sw, each = Math.min(Math.PI / 2, room / (ends[0] && ends[1] ? 2 : 1));
      return { s, c: arc(c.c, c.r, wrap(c.a0 - (ends[0] ? each : 0)), c.sw + (ends[0] ? each : 0) + (ends[1] ? each : 0)), caps, flush };
    });
    // how far p is from a kept curve as its wall counts it: past an end the wall stops square at, it is not near at all
    const reachOf = (k, p) => {
      const n = nearest(k.c, p);
      if (n.end && k.flush.includes(n.u)) { const e = pointAt(k.s.c, n.u), d = outAt(k.s.c, n.u); if ((p[0] - e[0]) * d[0] + (p[1] - e[1]) * d[1] > 1e-9 * body.size) return Infinity; }
      return n.d;
    };
    const short = (p) => run.some((k) => reachOf(k, p) < of(k.s));
    const clipped = (p) => clips.some((c) => c.past(p) && run.some((k) => meets(k.s, c.seg) && reachOf(k, p) < of(k.s) * 1.5));
    const clear = (p) => run.every((k) => reachOf(k, p) >= of(k.s) * (1 - 1e-9));
    const walls = run.flatMap((k) => [...offsets(k.c, of(k.s)), ...k.caps.map((u) => arc(pointAt(k.s.c, u), of(k.s), 0, TAU)),
      // the square end of a wall: the end's normal, a thickness either way
      ...k.flush.map((u) => { const e = pointAt(k.s.c, u), d = outAt(k.s.c, u), w = of(k.s); return line([e[0] + d[1] * w, e[1] - d[0] * w], [e[0] - d[1] * w, e[1] + d[0] * w]); })]);
    // outward: the wall runs on to the opening's whole surface, and not past it, beside the walls that meet it there
    const clips = inward ? [] : closed.map((s) => {
      const b = bounds(segs, deep * 3), c = s.c;
      if (c.t === 'L') {
        const u = tangentAt(c, 0), R = dist2(b.lo, b.hi), m = pointAt(c, 0.5), n = [-u[1], u[0]];
        const h = 1e-6 * body.size, side = inside(cs, [m[0] + n[0] * h, m[1] + n[1] * h]) ? 1 : -1;
        return { curve: line([m[0] - u[0] * R, m[1] - u[1] * R], [m[0] + u[0] * R, m[1] + u[1] * R]), past: (p) => side * ((p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1]) < 0, seg: s };
      }
      const m = pointAt(c, 0.5), o = [(m[0] - c.c[0]) / c.r, (m[1] - c.c[1]) / c.r], h = 1e-6 * body.size;
      const within = inside(cs, [m[0] - o[0] * h, m[1] - o[1] * h]);
      return { curve: arc(c.c, c.r, 0, TAU), past: (p) => (within ? dist2(p, c.c) > c.r : dist2(p, c.c) < c.r), seg: s };
    });
    const ends = (s) => [pointAt(s.c, 0), pointAt(s.c, 1)];
    const meets = (a, b) => ends(a).some((p) => ends(b).some((q) => dist2(p, q) <= 1e-7 * body.size));
    const pred = inward ? (p) => inside(cs, p) && short(p) : (p) => !inside(cs, p) && short(p) && !clipped(p);
    const cands = [...cs, ...clips.map((k) => k.curve), ...walls];
    const sharpened = (loops) => sharpen(body, loops, cornersOf(segs), (X) => clear(X) && (inward ? inside(cs, X) : !inside(cs, X)));
    const revolve = body.kind === 'revolve';
    if (revolve) {
      let loops = outline(body, cands, pred, deep);
      if (!loops) return null;
      loops = sharpened(loops);
      // a loop that meets the axis in more than one run rounds a void: made as the source less its cavity instead
      const onAxis = (p) => p.c.t === 'L' && Math.abs(p.c.a[0]) <= 1e-8 * body.size && Math.abs(p.c.b[0]) <= 1e-8 * body.size;
      if (!inward || loops.every((l) => area(l) > 0 && l.filter(onAxis).length <= 1)) {
        const h = solidOf(body, loops, tag);
        return h === null ? null : name(h, source, t, how);
      }
    }
    if (!inward) return null;
    // the source less its cavity: the section's cavity, between the walls kept at an extrusion's ends
    const hollow = (p) => inside(cs, p) && !short(p);
    let loops = outline(body, cands, hollow, deep);
    let z0 = 0, z1 = 0;
    if (!revolve) { z0 = body.z0 + (open.includes(caps[0]) ? 0 : thick(caps[0])); z1 = body.z1 - (open.includes(caps[1]) ? 0 : thick(caps[1])); }
    let all = null, cavity = null;
    try {
      const outer = outline(body, cs, (p) => inside(cs, p), 0);
      if (!outer) return null;
      all = solidOf(body, outer, tag, body.z0, body.z1);
      if (all === null) return null;
      // nothing left to hollow: the walls meet, and the wall is the source itself
      if (!loops || (!revolve && !(z1 - z0 > 1e-9 * body.size))) { const h = all; all = null; return name(h, source, t, how); }
      loops = sharpened(loops);
      cavity = solidOf(body, loops, tag, z0, z1);
      if (cavity === null) return null;
      return name(call('boolean', all, cavity, 1, false).solid, source, t, how);
    } finally { if (all !== null) free(all); if (cavity !== null) free(cavity); }
  }

  /**
   * A sheet thickened: the points p + s n, p on the sheet, n its normal there, s from 0 to the thickness (both: half each way),
   * faces that cross or turn inside out trimmed away. Corners sharp unless `round`.
   */
  function thicken(sheet, t, thickness, both, round, tag, normalOf) {
    const body = read(t, true);
    if (!body) return null;
    const a = both ? Math.abs(thickness) / 2 : Math.abs(thickness), way = Math.sign(thickness);
    // which side of each piece is thickened: its face's normal at a point of the face, seen in the section
    for (const s of body.segs) {
      // a sheet's side is the one its mesh's triangles face (the kernel gives a sheet no outward side)
      const at = normalOf(s.faces[0]);
      if (!at) return null;
      const n3 = at.n;
      let n, m;
      if (body.kind === 'revolve') {
        const radial = sub(sub(at.p, body.o), mul(body.z, dot(sub(at.p, body.o), body.z)));
        n = [len(radial) > 1e-9 * body.size ? dot(n3, unit(radial)) : 0, dot(n3, body.z)];
        m = body.md(at.p);
      } else { n = body.flat(n3); m = body.flat(at.p); }
      const hit = nearest(s.c, m), u = tangentAt(s.c, hit.u), side = Math.sign(u[0] * n[1] - u[1] * n[0]);
      if (!side) return null;
      s.side = side;
    }
    const segs = body.kind === 'revolve' ? body.segs.flatMap((s) => [s, { ...s, c: mirrored(s.c), side: s.c.t === 'L' ? -s.side : s.side, mirror: true }]) : body.segs;
    const cs = segs.map((s) => s.c), tol = 1e-7 * body.size;
    const corners = cornersOf(segs);
    const openEnd = (p) => corners.filter((q) => dist2(p, q) <= tol).length === 1;
    const pred = (p) => {
      let best = Infinity;
      const hits = segs.map((s) => { const n = nearest(s.c, p); if (n.d < best) best = n.d; return n; });
      if (!(best < a)) return false;
      return segs.some((s, i) => {
        const n = hits[i];
        if (n.d > best + tol) return false;
        const u = tangentAt(s.c, n.u), v = [p[0] - n.q[0], p[1] - n.q[1]];
        if (n.end && openEnd(n.q) && Math.abs(u[0] * v[0] + u[1] * v[1]) > body.size * 1e-10) return false;   // beyond a free edge
        return both || s.side * (u[0] * v[1] - u[1] * v[0]) * (thickness > 0 ? 1 : -1) > 0;
      });
    };
    const caps = [];
    for (const s of segs) {
      if (s.c.t === 'A' && s.c.sw >= TAU - 1e-9) continue;
      for (const u of [0, 1]) {
        const q = pointAt(s.c, u);
        if (!openEnd(q)) continue;
        const g = tangentAt(s.c, u), n = [-g[1] * s.side * way * a, g[0] * s.side * way * a];
        caps.push(line([q[0] - (both ? n[0] : 0), q[1] - (both ? n[1] : 0)], [q[0] + n[0], q[1] + n[1]]));
      }
    }
    const cands = [...cs, ...caps, ...cs.flatMap((c) => [...offsets(c, a), ...rounds(c, a)])];
    let loops = outline(body, cands, pred, a);
    if (!loops) return null;
    if (!round) loops = sharpen(body, loops, corners, (X) => cs.every((c) => nearest(c, X).d >= a * (1 - 1e-9)));
    let h;
    if (body.kind === 'revolve') h = solidOf(body, loops, tag);
    else h = solidOf(body, loops, tag, body.z0, body.z1);
    if (h === null) return null;
    let k = 0;
    call('topology', h, false).faces.forEach((_, i) => call('setFaceName', h, i, `${tag}.side#${k++}`));
    return h;
  }

  return { offset, wall, thicken, read };
}
