/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * draft.js — cc-kernel-smlib: feature('draft', solid, { faces, pull, neutral, angle }): flat faces that stand along the pull
 * direction are turned about their line in the neutral plane until they lean `angle` (radians, > 0 inward going along the pull).
 * SMLib has no face draft, so the faces are turned by Booleans with blocks (the half space behind each new plane), in the two cases
 * where that gives exactly the drafted solid, and nowhere else (krn.err.failed, cause draft_*):
 *   the drafted faces bound the whole solid (nothing of it lies beyond their planes) and the draft only takes material away:
 *     the solid intersected with each half space (holes and curved faces elsewhere are kept);
 *   the solid is convex with flat faces only: the intersection of all its faces' half spaces, the drafted ones turned (faces may
 *     then grow, and a face may vanish).
 *
 *   draftFeature(api, solid, args)   api: { KernelError, topology, points(solid), primitive, transform, boolean, measure, dispose, shells }
 */
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / Math.hypot(...a));

export function draftFeature(api, solid, args) {
  const no = (why) => new api.KernelError('krn.err.failed', { cause: 'draft_' + why, vars: {} });
  const bad = (arg) => new api.KernelError('krn.err.args', { arg });
  const vec = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite) && Math.hypot(...v) > 0;
  if (!vec(args.pull)) throw bad('pull');
  if (!Number.isFinite(args.neutral)) throw bad('neutral');
  if (!(Number.isFinite(args.angle) && args.angle !== 0 && Math.abs(args.angle) < Math.PI * 89 / 180)) throw bad('angle');
  const pull = unit(args.pull), a = args.angle, z0 = args.neutral;
  const picked = [...new Set(args.faces)];
  const topo = api.topology(solid);
  if (!picked.length || picked.some((i) => !topo.faces[i])) throw bad('faces');
  const points = api.points(solid);
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const size = Math.hypot(...sub(hi, lo)), eps = 1e-7 * size;
  const planeOf = (f) => {
    if (f.s.kind !== 'plane' || !f.out) return null;
    const n = mul(f.s.n || f.s.z, f.out);
    return { n: unit(n), o: f.s.o };
  };
  const beyond = (pl) => points.some((p) => dot(sub(p, pl.o), pl.n) > eps);
  const turned = new Map();
  for (const i of picked) {
    const pl = planeOf(topo.faces[i]);
    if (!pl) throw no('face_not_flat');
    if (Math.abs(dot(pl.n, pull)) > 1e-9) throw no('face_across_pull');
    // the hinge: the face's line at the neutral level
    const o = add(pl.o, mul(pull, z0 - dot(pl.o, pull)));
    turned.set(i, { n: add(mul(pl.n, Math.cos(a)), mul(pull, Math.sin(a))), o });
  }
  const heights = points.map((p) => dot(p, pull) - z0);
  const removesOnly = a > 0 ? Math.min(...heights) >= -eps : Math.max(...heights) <= eps;
  const supporting = picked.every((i) => !beyond(planeOf(topo.faces[i])));
  let planes, start;
  if (removesOnly && supporting) {
    planes = picked.map((i) => turned.get(i));
  } else {
    const all = topo.faces.map(planeOf);
    if (all.some((pl) => !pl) || all.some(beyond)) throw no('not_convex');
    planes = all.map((pl, i) => turned.get(i) || pl);
    start = 'block';
  }
  // a block far larger than anything the turned planes can make of this solid
  const reach = 4 * size * (1 + Math.abs(Math.tan(a)) + 1 / Math.max(0.02, Math.cos(a)));
  const centre = mul(add(lo, hi), 0.5);
  const made = [];
  const keep = (h) => { made.push(h); return h; };
  const block = (o, n) => {
    // its top face in the plane (o, n), the rest behind it
    const x = unit(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n)), y = cross(n, x);
    const c = sub(centre, mul(n, dot(sub(centre, o), n)));
    const b = keep(api.primitive('box', { corner: [-reach, -reach, -reach], size: [2 * reach, 2 * reach, reach] }));
    return keep(api.transform(b, [x[0], y[0], n[0], c[0], x[1], y[1], n[1], c[1], x[2], y[2], n[2], c[2], 0, 0, 0, 1]));
  };
  let cur = null, res = null;
  try {
    if (start === 'block') cur = keep(api.primitive('box', { corner: sub(centre, [reach / 2, reach / 2, reach / 2]), size: [reach, reach, reach] }));
    else cur = solid;
    for (const pl of planes) { res = api.boolean(cur, block(pl.o, pl.n), 'intersect'); cur = keep(res.solid); }
    if (res.shells !== api.shells(solid)) throw no('pieces');
    // a face of the helper block left on the result means the drafted solid does not close up
    if (start === 'block' && api.topology(cur).vertices.some((p) => Math.hypot(...sub(p, centre)) > 0.45 * reach)) throw no('unbounded');
    if (!(api.measure(cur).volume > 0)) throw no('volume');
    return res;
  } catch (e) { res = null; throw e; } finally { for (const h of made) if (!res || h !== res.solid) api.dispose(h); }
}
