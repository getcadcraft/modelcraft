/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * round-all.js — cc-kernel-smlib: EVERY edge of a convex solid with flat faces rounded to one radius r. That solid is the union of
 * every ball of radius r inside it: the solid shrunk by r and grown again by r, round. Both are the kernel's work: the shrunk solid
 * is the intersection of blocks, one behind each face moved in by r (a face that the others close off simply does not appear), and
 * the growing is SMLib's own offset with round edges and corners. Refused when the solid is not convex and flat-faced, or when
 * nothing is left of it after shrinking (krn.err.failed, cause round_all_*). Shrunk to a flat polygon (the radius is half the
 * distance between two opposite faces) it is grown as that polygon is: see grownFlat. Shrunk to a line or a point (two or three such pairs) it is
 * a bar with ball ends or a ball: see grownThin.
 */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / Math.hypot(...a));

/** The planes (outward normal n, point o) of a convex flat-faced solid's topology, or null. */
export function convexPlanes(topo) {
  const planes = topo.faces.map((f) => (f.s.kind === 'plane' && f.out ? { n: unit(mul(f.s.n || f.s.z, f.out)), o: f.s.o } : null));
  if (planes.some((p) => !p)) return null;
  const V = topo.vertices;
  const size = Math.max(...V.map((p) => Math.hypot(...sub(p, V[0]))));
  return planes.every((pl) => V.every((p) => dot(sub(p, pl.o), pl.n) <= 1e-7 * size)) ? { planes, size } : null;
}

/**
 * What lies behind every plane of the list, each moved IN by move(i) (out when negative): the kernel's intersection of one block
 * per plane, begun from a cube about `centre`. A plane the others close off leaves no face. Every solid made goes to keep().
 */
export function planesCut(api, c, centre, reach, move, keep) {
  let cur = keep(api.primitive('box', { corner: sub(centre, [reach / 2, reach / 2, reach / 2]), size: [reach, reach, reach] }));
  c.planes.forEach((pl, i) => {
    const n = pl.n, o = sub(pl.o, mul(n, move(i)));
    const x = unit(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n)), y = cross(n, x);
    const q = sub(centre, mul(n, dot(sub(centre, o), n)));
    const b = keep(api.primitive('box', { corner: [-reach, -reach, -reach], size: [2 * reach, 2 * reach, reach] }));
    const block = keep(api.transform(b, [x[0], y[0], n[0], q[0], x[1], y[1], n[1], q[1], x[2], y[2], n[2], q[2], 0, 0, 0, 1]));
    cur = keep(api.boolean(cur, block, 'intersect').solid);
  });
  return cur;
}

/** The pairs of opposite faces exactly 2r apart: between them the shrunk solid is flat. → the set of their plane indices. */
function collapsed(c, radius) {
  const out = new Set(), P = c.planes, tol = 1e-9 * c.size;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    if (dot(P[i].n, P[j].n) > -1 + 1e-12) continue;
    if (Math.abs(dot(sub(P[i].o, P[j].o), P[i].n) - 2 * radius) <= tol) { out.add(i); out.add(j); }
  }
  return out;
}

/**
 * The solid shrunk by r is a flat polygon (one pair of opposite faces is exactly 2r apart): grown by r it is the prism on that
 * polygon between the two faces, half a cylinder of radius r along each side of the polygon and a wedge of a ball at each corner.
 * `prism` is the kernel's own (the other faces moved in by r, the pair left where it is); the half cylinders are extruded and the
 * wedges revolved from the same half disc, so the pieces meet face to face, and the kernel unites them.
 */
function grownFlat(api, prism, n, radius, keep, no) {
  const t = api.topology(prism), V = t.vertices;
  const top = t.faces.find((f) => f.s.kind === 'plane' && f.out && dot(unit(mul(f.s.n || f.s.z, f.out)), n) > 1 - 1e-9);
  if (!top || top.loops.length !== 1) throw no('flat');
  const ring = top.loops[0].map((c) => { const e = t.edges[Math.abs(c) - 1]; if (e.c.kind !== 'line') throw no('flat'); return sub(V[c > 0 ? e.v[0] : e.v[1]], mul(n, radius)); });
  const g = mul(ring.reduce(add, [0, 0, 0]), 1 / ring.length), N = ring.length;
  const side = ring.map((a, k) => { const b = ring[(k + 1) % N], e = unit(sub(b, a)); let m = unit(cross(e, n)); if (dot(m, sub(mul(add(a, b), 0.5), g)) < 0) m = mul(m, -1); return { a, b, e, m, L: Math.hypot(...sub(b, a)) }; });
  const disc = (at, m) => [{ kind: 'arc', c: at, x: n, y: m, r: radius, t0: 0, t1: Math.PI }, { kind: 'line', a: sub(at, mul(n, radius)), b: add(at, mul(n, radius)) }];
  let cur = prism;
  const join = (piece) => { cur = keep(api.boolean(cur, keep(piece), 'union').solid); };
  for (const s of side) join(api.feature('extrude', null, { profile: disc(s.a, s.m), direction: s.e, distance: s.L, name: 'fillet' }).solid);
  side.forEach((s, k) => {
    const q = side[(k + 1) % N], axis = cross(s.m, q.m), sin = Math.hypot(...axis);
    if (!(sin > 1e-12)) throw no('flat');
    join(api.feature('revolve', null, { profile: disc(s.b, s.m), base: s.b, axis: unit(axis), angle: Math.atan2(sin, dot(s.m, q.m)), name: 'fillet' }).solid);
  });
  // what it must be: one shell, the two flat faces and nothing but cylinders and balls of the radius between them
  const made = api.topology(cur);
  if (api.shells(cur) !== 1) throw no('flat');
  for (const f of made.faces) {
    if (f.s.kind === 'plane') { if (Math.abs(Math.abs(dot(unit(f.s.n || f.s.z), n)) - 1) > 1e-9) throw no('flat'); continue; }
    if (!(f.s.kind === 'cylinder' || f.s.kind === 'sphere') || Math.abs(f.s.r - radius) > 1e-9 * (1 + radius)) throw no('flat');
  }
  return cur;
}

/**
 * The solid shrunk by r is a LINE or a POINT (two or three pairs of opposite faces are exactly 2r apart): it lies on the line where
 * the middle planes of two of the pairs meet, between the other faces moved in by r. Grown by r that is a bar with round ends,
 * turned about that line from one flat outline (so there is no join to make), or a ball where the line shrinks to a point.
 */
function grownThin(api, c, flat, radius, keep, no) {
  const P = c.planes, idx = [...flat], tol = 1e-9 * c.size;
  // two pairs whose directions differ, and the middle plane of each
  const pairs = [];
  for (const i of idx) for (const j of idx) if (i < j && dot(P[i].n, P[j].n) < -1 + 1e-12 && Math.abs(dot(sub(P[i].o, P[j].o), P[i].n) - 2 * radius) <= tol) pairs.push({ n: P[i].n, o: sub(P[i].o, mul(P[i].n, radius)) });
  const a = pairs[0], b = pairs.find((q) => Math.hypot(...cross(a.n, q.n)) > 1e-9);
  if (!a || !b) throw no('nothing_left');
  const d = unit(cross(a.n, b.n));
  // a point of the line: on both middle planes (solved in the plane of the two normals)
  const g = dot(a.n, b.n), ka = dot(a.o, a.n), kb = dot(b.o, b.n), det = 1 - g * g;
  const p0 = add(mul(a.n, (ka - g * kb) / det), mul(b.n, (kb - g * ka) / det));
  // the piece of the line behind every face moved in by r
  let t0 = -Infinity, t1 = Infinity;
  for (const pl of P) {
    const s = dot(d, pl.n), h = dot(sub(p0, sub(pl.o, mul(pl.n, radius))), pl.n);
    if (Math.abs(s) < 1e-12) { if (h > tol) throw no('nothing_left'); continue; }
    if (s > 0) t1 = Math.min(t1, -h / s); else t0 = Math.max(t0, -h / s);
  }
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 < t0 - tol) throw no('nothing_left');
  const A = add(p0, mul(d, t0)), B = add(p0, mul(d, t1)), L = t1 - t0;
  if (L <= tol) return keep(api.primitive('sphere', { center: mul(add(A, B), 0.5), radius, name: 'fillet' }));
  const m = unit(cross(Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], d));   // square to the line: the outline lies in the half plane of d and m
  const outline = [
    { kind: 'line', a: sub(A, mul(d, radius)), b: add(B, mul(d, radius)) },
    { kind: 'arc', c: B, x: d, y: m, r: radius, t0: 0, t1: Math.PI / 2 },
    { kind: 'line', a: add(B, mul(m, radius)), b: add(A, mul(m, radius)) },
    { kind: 'arc', c: A, x: m, y: mul(d, -1), r: radius, t0: 0, t1: Math.PI / 2 },
  ];
  const cur = keep(api.feature('revolve', null, { profile: outline, base: A, axis: d, angle: 2 * Math.PI, name: 'fillet' }).solid);
  if (api.shells(cur) !== 1) throw no('flat');
  for (const f of api.topology(cur).faces) if (!(f.s.kind === 'cylinder' || f.s.kind === 'sphere') || Math.abs(f.s.r - radius) > 1e-9 * (1 + radius)) throw no('flat');
  return cur;
}

export function roundAll(api, solid, radius) {
  const no = (why) => new api.KernelError('krn.err.failed', { cause: 'round_all_' + why, vars: {} });
  const topo = api.topology(solid), c = convexPlanes(topo);
  if (!c) throw no('not_convex');
  const V = topo.vertices, centre = mul(V.reduce(add, [0, 0, 0]), 1 / V.length), reach = 4 * c.size;
  const made = [];
  const keep = (h) => { made.push(h); return h; };
  const flat = collapsed(c, radius);
  let res = null;
  try {
    if (flat.size > 2) {
      // shrunk to a line or a point (two or three pairs of opposite faces exactly 2r apart: a square bar at half its side, a cube
      // at half its edge): grown by r that is a round-ended bar, or a ball
      res = { solid: grownThin(api, c, flat, radius, keep, no) };
      made.splice(made.indexOf(res.solid), 1);
      const v = api.measure(res.solid).volume, v0 = api.measure(solid).volume;
      const both = keep(api.boolean(res.solid, solid, 'intersect').solid);
      if (!(v > 0 && v < v0) || Math.abs(api.measure(both).volume - v) > 1e-9 * v0) { api.dispose(res.solid); res = null; throw no('volume'); }
      return res;
    }
    const cur = planesCut(api, c, centre, reach, (i) => (flat.has(i) ? 0 : radius), keep);
    if (!(api.measure(cur).volume > 0)) throw no('nothing_left');
    if (flat.size) {
      const whole = grownFlat(api, cur, c.planes[[...flat][0]].n, radius, keep, no);
      made.splice(made.indexOf(whole), 1);
      res = { solid: whole };
    } else res = api.offsetRound(cur, radius);
    const v = api.measure(res.solid).volume, v0 = api.measure(solid).volume;
    if (!(v > 0 && v < v0)) { api.dispose(res.solid); res = null; throw no('volume'); }
    if (flat.size) {
      // and it lies inside the solid it rounds
      const both = keep(api.boolean(res.solid, solid, 'intersect').solid);
      if (Math.abs(api.measure(both).volume - v) > 1e-9 * v0) { api.dispose(res.solid); res = null; throw no('volume'); }
    }
    return res;
  } finally { for (const h of made) api.dispose(h); }
}
