/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * sides.js — cc-kernel-smlib (MW.1443): a solid grown (d > 0) or shrunk (d < 0) SIDEWAYS only, its height along `axis` kept.
 * DOM-free, plain data in and out (the topology shape of bind_topo.cpp; what `importSolid` reads). Ours (Apache-2.0).
 *
 * The rule: every level section of the result (square to the axis) is the section of the source offset by d in its plane. Each
 * face is rebuilt:
 *   plane            moved along its normal by d · sqrt(1 − (n·a)²): a cap square to the axis stays, a wall moves d, a drafted
 *                    wall less                                                                             (exact plane)
 *   cylinder ∥ axis  radius + d (a hole: − d)                                                              (exact cylinder)
 *   cone ∥ axis      apex moved along the axis so the radius changes by d at every height; the angle stays  (exact cone)
 *   cylinder ⊥ axis  one side of it only (a fillet between a wall and a floor): moved sideways by d         (exact cylinder)
 *   torus ∥ axis     one side of its tube only (a ring round): major radius ± d                             (exact torus)
 *   sphere           not covering its own top or bottom point: every point moved d sideways                 (exact, written as
 *                    a rational B-spline surface of revolution). A round corner whose tip is at the sphere's top gets the
 *                    quarter circle of radius d there.
 *   anything else    (a cylinder square to the axis seen on both sides, a dome, a tilted cylinder, cone or torus, a spline
 *                    face) every point moved along its normal by d · sqrt(1 − (n·a)²), and a cubic B-spline surface fitted to
 *                    that (the largest distance is measured; refused above max(|d| / 100, 0.001 mm))
 * Neighbor faces are met by lengthening: each corner is solved on all its new faces, each edge point on both.
 *
 *   sidesSolid(topology, { axis, d, facePoints }) → { vertices, edges, faces, fit: { dev, faces }, paths: [per face] }
 *     facePoints[i]: points on face i of the source (its mesh), used to see which side of a face exists.
 *   throws SidesRefused(why, face?) — why: 'faces' (a face would be lost or added) · 'turned' (a face turns over) ·
 *     'cuts' (a wall would cross another) · 'fit' (no surface within the tolerance) · 'whole' (a whole sphere or torus)
 */

export class SidesRefused extends Error {
  constructor(why, face = '') { super('sides_' + why); this.why = why; this.face = face; }
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a); return l > 0 ? mul(a, 1 / l) : [0, 0, 0]; };
const dist = (a, b) => len(sub(a, b));
const TAU = 2 * Math.PI;
const perpTo = (z) => unit(cross(z, Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
/** p − o split along the axis z: { h, rho, e } (e the unit radial direction; null on the axis). */
function polar(p, o, z) {
  const d = sub(p, o), h = dot(d, z), r = sub(d, mul(z, h)), rho = len(r);
  return { h, rho, e: rho > 1e-12 ? mul(r, 1 / rho) : null };
}

// ------------------------------------------------------------------------------------------------ B-spline evaluation

/** The span of knot vector K (degree p, n control points) for u; outside the range the end span (which then extrapolates). */
function spanOf(K, p, n, u) { let k = p; while (k < n - 1 && u >= K[k + 1]) k++; return k; }
/** The non-zero basis functions of degree p at u on span k. */
function basis(K, p, k, u) {
  const N = [1], left = [], right = [];
  for (let j = 1; j <= p; j++) {
    left[j] = u - K[k + 1 - j]; right[j] = K[k + j] - u;
    let saved = 0;
    for (let r = 0; r < j; r++) { const den = right[r + 1] + left[j - r], t = den ? N[r] / den : 0; N[r] = saved + right[r + 1] * t; saved = left[j - r] * t; }
    N[j] = saved;
  }
  return N;
}
export function surfacePoint(s, u, v) {
  const { du, dv, nu, nv, ku, kv, cps, w } = s;
  const a = spanOf(ku, du, nu, u), b = spanOf(kv, dv, nv, v), Nu = basis(ku, du, a, u), Nv = basis(kv, dv, b, v);
  let x = 0, y = 0, z = 0, ww = 0;
  for (let i = 0; i <= du; i++) for (let j = 0; j <= dv; j++) {
    const k = (a - du + i) * nv + (b - dv + j), wt = w && w.length ? w[k] : 1, f = Nu[i] * Nv[j] * wt;
    x += f * cps[3 * k]; y += f * cps[3 * k + 1]; z += f * cps[3 * k + 2]; ww += f;
  }
  return [x / ww, y / ww, z / ww];
}

// ------------------------------------------------------------------------------------------------ source surfaces

/** A surface record → { uv(p) → [u, v], at(u, v) → point, normal(u, v) → natural unit normal, periodic: [bool, bool] }. */
function param(s) {
  if (s.kind === 'nurbs') {
    const u0 = s.ku[s.du], u1 = s.ku[s.nu], v0 = s.kv[s.dv], v1 = s.kv[s.nv];
    const at = (u, v) => surfacePoint(s, u, v);
    const hu = (u1 - u0) * 1e-6, hv = (v1 - v0) * 1e-6;
    const normal = (u, v) => unit(cross(sub(at(u + hu, v), at(u - hu, v)), sub(at(u, v + hv), at(u, v - hv))));
    let grid = null;
    const uv = (p) => {
      if (!grid) { grid = []; for (let i = 0; i <= 32; i++) for (let j = 0; j <= 32; j++) { const u = u0 + ((u1 - u0) * i) / 32, v = v0 + ((v1 - v0) * j) / 32; grid.push([u, v, at(u, v)]); } }
      let best = grid[0], bd = Infinity;
      for (const g of grid) { const d = dist(g[2], p); if (d < bd) { bd = d; best = g; } }
      let u = best[0], v = best[1];
      for (let k = 0; k < 30; k++) {
        const q = at(u, v), su = mul(sub(at(u + hu, v), at(u - hu, v)), 0.5 / hu), sv = mul(sub(at(u, v + hv), at(u, v - hv)), 0.5 / hv), r = sub(p, q);
        const A = dot(su, su), B = dot(su, sv), C = dot(sv, sv), det = A * C - B * B;
        if (!(det > 1e-20 * (A * C + 1e-20))) break;
        const du = (C * dot(su, r) - B * dot(sv, r)) / det, dv = (A * dot(sv, r) - B * dot(su, r)) / det;
        u += du; v += dv;
        if (Math.abs(du) < 1e-12 * (u1 - u0) && Math.abs(dv) < 1e-12 * (v1 - v0)) break;
      }
      return [u, v];
    };
    return { uv, at, normal, periodic: [false, false] };
  }
  const o = s.o, x = unit(s.x), y = unit(s.y), z = unit(cross(x, y));
  const radial = (u) => add(mul(x, Math.cos(u)), mul(y, Math.sin(u)));
  const ang = (e) => Math.atan2(dot(e, y), dot(e, x));
  if (s.kind === 'plane') { const n = unit(cross(x, y)); return { periodic: [false, false], uv: (p) => [dot(sub(p, o), x), dot(sub(p, o), y)], at: (u, v) => add(o, add(mul(x, u), mul(y, v))), normal: () => n }; }
  if (s.kind === 'cylinder') return { periodic: [true, false], uv: (p) => { const q = polar(p, o, z); return [q.e ? ang(q.e) : 0, q.h]; }, at: (u, v) => add(o, add(mul(z, v), mul(radial(u), s.r))), normal: (u) => radial(u) };
  if (s.kind === 'cone') { const t = Math.tan(s.a); return { periodic: [true, false], uv: (p) => { const q = polar(p, o, z); return [q.e ? ang(q.e) : 0, q.h]; }, at: (u, v) => add(o, add(mul(z, v), mul(radial(u), v * t))), normal: (u) => sub(mul(radial(u), Math.cos(s.a)), mul(z, Math.sin(s.a))) }; }
  if (s.kind === 'sphere') {
    const nat = (u, v) => add(mul(radial(u), Math.cos(v)), mul(z, Math.sin(v)));
    return { periodic: [true, false], uv: (p) => { const q = polar(p, o, z); return [q.e ? ang(q.e) : 0, Math.atan2(q.h, q.rho)]; }, at: (u, v) => add(o, mul(nat(u, v), s.r)), normal: nat };
  }
  if (s.kind === 'torus') {
    const nat = (u, v) => add(mul(radial(u), Math.cos(v)), mul(z, Math.sin(v)));
    return { periodic: [true, true], uv: (p) => { const q = polar(p, o, z); return [q.e ? ang(q.e) : 0, Math.atan2(q.h, q.rho - s.R)]; }, at: (u, v) => add(add(o, mul(radial(u), s.R)), mul(nat(u, v), s.r)), normal: nat };
  }
  throw new SidesRefused('faces');
}

// ------------------------------------------------------------------------------------------------ fitting

/** The narrowest range of angles holding every angle of the list (a list of radians): [lo, hi], or [0, TAU] when they go round. */
function arcRange(list) {
  const a = list.map((x) => ((x % TAU) + TAU) % TAU).sort((p, q) => p - q);
  let gap = a[0] + TAU - a[a.length - 1], at = 0;
  for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] > gap) { gap = a[i] - a[i - 1]; at = i; }
  if (gap < 0.3) return [0, TAU];
  const lo = a[at], hi = at ? a[at - 1] + TAU : a[a.length - 1];
  return [lo, hi];
}

/** Break points of one direction: the range cut at the given inner breaks, each piece in n equal cells. */
function cells(lo, hi, breaks, n) {
  const marks = [lo, ...breaks.filter((b) => b > lo + 1e-9 && b < hi - 1e-9).sort((a, b) => a - b), hi], out = [lo];
  for (let i = 0; i + 1 < marks.length; i++) {
    const m = Math.max(1, Math.ceil((n * (marks[i + 1] - marks[i])) / (hi - lo)));
    for (let k = 1; k <= m; k++) out.push(marks[i] + ((marks[i + 1] - marks[i]) * k) / m);
  }
  return out;
}
const hermiteKnots = (b) => [b[0], b[0], b[0], b[0], ...b.slice(1, -1).flatMap((x) => [x, x, x]), b[b.length - 1], b[b.length - 1], b[b.length - 1], b[b.length - 1]];

/** A piecewise cubic surface through f at the break points, with f's derivatives taken inside each cell (so a crease on a break
 *  stays a crease). */
function hermiteSurface(f, U, V) {
  const nu = 3 * (U.length - 1) + 1, nv = 3 * (V.length - 1) + 1, cps = new Array(nu * nv * 3);
  const put = (i, j, p) => { const k = (i * nv + j) * 3; cps[k] = p[0]; cps[k + 1] = p[1]; cps[k + 2] = p[2]; };
  for (let a = 0; a + 1 < U.length; a++) for (let b = 0; b + 1 < V.length; b++) {
    const hu = U[a + 1] - U[a], hv = V[b + 1] - V[b], eu = hu * 1e-4, ev = hv * 1e-4;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const u = U[a + i], v = V[b + j], su = i ? -1 : 1, sv = j ? -1 : 1;
      // one-sided second-order differences, into the cell
      const P = f(u, v), u1 = f(u + su * eu, v), u2 = f(u + 2 * su * eu, v), v1 = f(u, v + sv * ev), v2 = f(u, v + 2 * sv * ev);
      const Du = mul(add(add(mul(P, -3), mul(u1, 4)), mul(u2, -1)), su / (2 * eu)), Dv = mul(add(add(mul(P, -3), mul(v1, 4)), mul(v2, -1)), sv / (2 * ev));
      const cu = eu * 10, cv = ev * 10;
      const Duv = mul(add(sub(f(u + su * cu, v + sv * cv), f(u + su * cu, v)), sub(P, f(u, v + sv * cv))), (su * sv) / (cu * cv));
      const bu = mul(Du, (su * hu) / 3), bv = mul(Dv, (sv * hv) / 3), buv = mul(Duv, (su * sv * hu * hv) / 9);
      const I = 3 * a + 3 * i, J = 3 * b + 3 * j;
      put(I, J, P); put(I + su, J, add(P, bu)); put(I, J + sv, add(P, bv)); put(I + su, J + sv, add(add(P, bu), add(bv, buv)));
    }
  }
  return { kind: 'nurbs', du: 3, dv: 3, nu, nv, ku: hermiteKnots(U), kv: hermiteKnots(V), cps };
}

/** A cubic B-spline curve through f(t) at the break points. → { c, t } as the topology writes an edge's curve. */
function hermiteCurve(f, T) {
  const cps = [];
  for (let a = 0; a + 1 < T.length; a++) {
    const t0 = T[a], t1 = T[a + 1], h = t1 - t0, e = h * 1e-4, P0 = f(t0), P1 = f(t1);
    const D0 = mul(add(add(mul(P0, -3), mul(f(t0 + e), 4)), mul(f(t0 + 2 * e), -1)), 1 / (2 * e));
    const D1 = mul(add(add(mul(P1, 3), mul(f(t1 - e), -4)), f(t1 - 2 * e)), 1 / (2 * e));
    if (!a) cps.push(P0);
    cps.push(add(P0, mul(D0, h / 3)), sub(P1, mul(D1, h / 3)), P1);
  }
  return { c: { kind: 'nurbs', degree: 3, knots: hermiteKnots(T), cps: cps.flat() }, t: [T[0], T[T.length - 1]] };
}

/** A sphere moved sideways: the meridian arc (radius r about (R, 0), R = ± d off the axis) turned about the axis, written exactly. */
function revolvedArc(o, z, x, R, r, u0, u1, v0, v1) {
  const y = cross(z, x);
  const arcCps = (a, b) => {
    const n = Math.max(1, Math.ceil((b - a) / (Math.PI / 2) - 1e-9)), step = (b - a) / n, wm = Math.cos(step / 2), out = [], knots = [a, a, a];
    for (let i = 0; i <= n; i++) {
      const t = a + step * i;
      out.push({ t, k: 1, w: 1 });
      if (i < n) { out.push({ t: t + step / 2, k: 1 / wm, w: wm }); knots.push(a + step * (i + 1), a + step * (i + 1)); }
    }
    knots.push(b);
    return { pts: out, knots };
  };
  const U = arcCps(u0, u1), V = arcCps(v0, v1), cps = [], w = [];
  for (const u of U.pts) for (const v of V.pts) {
    const rho = R + r * v.k * Math.cos(v.t), h = r * v.k * Math.sin(v.t);
    const e = add(mul(x, Math.cos(u.t)), mul(y, Math.sin(u.t)));
    cps.push(...add(o, add(mul(z, h), mul(e, rho * u.k)))); w.push(u.w * v.w);
  }
  return { kind: 'nurbs', du: 2, dv: 2, nu: U.pts.length, nv: V.pts.length, ku: U.knots, kv: V.knots, cps, w };
}

// ------------------------------------------------------------------------------------------------ one face

/**
 * A face's new surface: { rec, out, path, map(p) → the point p of the source face goes to, foot(q) → { f, n } (the point of the new
 * surface under q and its normal) }.
 */
function newFace(face, pts, a, d, size) {
  const s = face.s, out = face.out, name = face.name;
  const tol = Math.max(Math.abs(d) / 100, 1e-3);   // the brief's line for a fitted face
  const par = param(s);
  const outward = (p) => mul(par.normal(...par.uv(p)), out);
  const horiz = (n) => sub(n, mul(a, dot(n, a)));
  const shifted = (rec, shift) => ({ ...rec, o: add(rec.o, shift) });

  const exact = (rec, map, foot, path) => ({ rec, out, map, foot, path });
  const planeFoot = (o, n) => (q) => ({ f: sub(q, mul(n, dot(sub(q, o), n))), n });
  const cylFoot = (o, z, r) => (q) => { const c = polar(q, o, z), e = c.e || perpTo(z); return { f: add(o, add(mul(z, c.h), mul(e, r))), n: e }; };
  const ringFoot = (o, z, R, r) => (q) => {
    const c = polar(q, o, z), e = c.e || perpTo(z), m = add(o, mul(e, R)), n = unit(sub(q, m));
    return { f: add(m, mul(n, r)), n };
  };

  if (s.kind === 'plane') {
    const n = unit(s.n);
    const nat = mul(unit(cross(s.x, s.y)), out), k = len(horiz(nat));
    const shift = k > 1e-9 ? mul(nat, d * k) : [0, 0, 0];
    return exact(shifted(s, shift), (p) => add(p, shift), planeFoot(add(s.o, shift), n), k > 1e-9 ? 'plane moved' : 'plane kept');
  }
  if (s.kind === 'cylinder' || s.kind === 'cone' || s.kind === 'torus' || s.kind === 'sphere') {
    const z = unit(cross(s.x, s.y)), along = Math.abs(dot(z, a)) > 1 - 1e-9, square = Math.abs(dot(z, a)) < 1e-9;
    const radialMap = (o, ax, k) => (p) => { const c = polar(p, o, ax); return c.e ? add(p, mul(c.e, k)) : p.slice(); };
    if (s.kind === 'cylinder' && along) {
      const r = s.r + out * d;
      if (!(r > 1e-6)) throw new SidesRefused('turned', name);
      return exact({ ...s, r }, radialMap(s.o, z, out * d), cylFoot(s.o, z, r), 'cylinder radius');
    }
    if (s.kind === 'cone' && along) {
      const o = sub(s.o, mul(z, (out * d) / Math.tan(s.a)));
      const foot = (q) => { const c = polar(q, o, z), e = c.e || perpTo(z), n = sub(mul(e, Math.cos(s.a)), mul(z, Math.sin(s.a))); return { f: sub(q, mul(n, c.rho * Math.cos(s.a) - c.h * Math.sin(s.a))), n }; };
      return exact({ ...s, o }, radialMap(s.o, z, out * d), foot, 'cone, apex moved');
    }
    if (s.kind === 'cylinder' && square) {
      const u = unit(cross(a, z));
      let lo = Infinity, hi = -Infinity;
      for (const p of pts) { const k = dot(outward(p), u); lo = Math.min(lo, k); hi = Math.max(hi, k); }
      if (lo > -1e-6 || hi < 1e-6) {
        const shift = mul(u, d * (lo > -1e-6 ? 1 : -1));
        return exact(shifted(s, shift), (p) => add(p, shift), cylFoot(add(s.o, shift), z, s.r), 'cylinder moved sideways');
      }
    }
    if (s.kind === 'torus' && along) {
      let lo = Infinity, hi = -Infinity;
      for (const p of pts) { const c = polar(p, s.o, z); if (!c.e) continue; const k = dot(outward(p), c.e); lo = Math.min(lo, k); hi = Math.max(hi, k); }
      if (lo > -1e-6 || hi < 1e-6) {
        const k = lo > -1e-6 ? d : -d, R = s.R + k;
        if (!(R > s.r * (1 + 1e-9))) throw new SidesRefused('cuts', name);
        return exact({ ...s, R }, radialMap(s.o, z, k), ringFoot(s.o, z, R, s.r), 'torus major radius');
      }
    }
    if (s.kind === 'sphere') {
      // the sphere's own top or bottom point strictly inside the face (poleInside): the sideways rule would tear it there
      if (!face.poleInside) {
        const R = out * d;
        let lo = Infinity, hi = -Infinity;
        const x = (() => { for (const p of pts) { const c = polar(p, s.o, a); if (c.e && c.rho > s.r * 0.3) return c.e; } return perpTo(a); })();
        const y = cross(a, x), angs = [];
        for (const p of pts) { const c = polar(p, s.o, a); lo = Math.min(lo, Math.atan2(c.h, c.rho)); hi = Math.max(hi, Math.atan2(c.h, c.rho)); if (c.e && c.rho > 1e-6 * s.r) angs.push(Math.atan2(dot(c.e, y), dot(c.e, x))); }
        const [u0, u1] = arcRange(angs);
        const Q = Math.PI / 2;
        if (hi > Q - 0.02) hi = Q; else hi = Math.min(Q, hi + 0.1);
        if (lo < -Q + 0.02) lo = -Q; else lo = Math.max(-Q, lo - 0.1);
        if (R < 0 && (R + s.r * Math.cos(hi) < -1e-9 || R + s.r * Math.cos(lo) < -1e-9)) throw new SidesRefused('cuts', name);
        const rec = revolvedArc(s.o, a, x, R, s.r, u0, u1, lo, hi);
        return { rec, out, path: 'sphere moved sideways (exact rational surface)', map: radialMap(s.o, a, R), foot: ringFoot(s.o, a, R, s.r) };
      }
    }
  }

  // ---- everything else: each point moved along its normal, and a surface fitted to that
  const uv = pts.map((p) => par.uv(p));
  // the amount |n across the axis| has a corner where the normal passes the axis direction, which the kernel's trimming does not
  // take: it is rounded off over that spot, moving nothing there (0), nothing where the normal is level (1) and by less than the
  // tolerance in between
  const eps = Math.min(0.05, tol / (2 * Math.abs(d))), amount = (k) => (Math.sqrt(k * k + eps * eps) - eps) / (Math.sqrt(1 + eps * eps) - eps);
  const move = (p, n) => add(p, mul(n, d * amount(len(horiz(n)))));
  const f = (u, v) => move(par.at(u, v), mul(par.normal(u, v), out));
  const range = [0, 1].map((k) => {
    if (par.periodic[k]) return arcRange(uv.map((q) => q[k]));
    let lo = Infinity, hi = -Infinity;
    for (const q of uv) { lo = Math.min(lo, q[k]); hi = Math.max(hi, q[k]); }
    if (s.kind === 'nurbs') { const K = k ? s.kv : s.ku, p = k ? s.dv : s.du, n = k ? s.nv : s.nu, e = (K[n] - K[p]) * 0.02; return [K[p] - e, K[n] + e]; }
    const pad = s.kind === 'sphere' ? 0.02 : 2 * Math.abs(d) + 0.02 * size;
    return s.kind === 'sphere' ? [Math.max(-Math.PI / 2, lo - pad), Math.min(Math.PI / 2, hi + pad)] : [lo - pad, hi + pad];
  });
  // creases: where the normal goes through the axis direction, the amount |n across the axis| has its corner (or its pole)
  const breaks = [[], []];
  if (s.kind === 'cylinder' || s.kind === 'cone') {
    const x = unit(s.x), y = unit(s.y), z = unit(cross(x, y)), across = unit(cross(a, z));
    if (len(cross(a, z)) > 1e-9 && s.kind === 'cylinder' && Math.abs(dot(a, z)) < 1e-9) {
      const t = Math.atan2(dot(across, y), dot(across, x)) + Math.PI / 2;
      for (let k = -4; k <= 4; k++) for (const w of [0, 0.5, 1, 2, 4, 8, 16]) for (const side of w ? [-1, 1] : [1]) breaks[0].push(t + k * Math.PI + side * w * eps);
    }
  }
  // a face that goes all the way round starts at its own seam
  if (par.periodic[0] && range[0][1] - range[0][0] >= TAU - 1e-9 && face.seamAt) { const u = par.uv(face.seamAt)[0]; range[0] = [u, u + TAU]; }
  for (const k of [0, 1]) if (s.kind === 'nurbs') { const K = k ? s.kv : s.ku; breaks[k] = [...new Set(K)]; }
  let rec = null, dev = Infinity;
  for (const n of [12, 24, 48, 96]) {
    const U = cells(range[0][0], range[0][1], breaks[0], s.kind === 'cylinder' || s.kind === 'cone' ? 4 * n : n);
    const V = cells(range[1][0], range[1][1], breaks[1], s.kind === 'cylinder' || s.kind === 'cone' ? 2 : n);
    if (U.length * V.length > 6000) break;
    rec = hermiteSurface(f, U, V); dev = 0;
    for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < V.length; j++) for (const [p, q] of [[0.5, 0.5], [0.25, 0.75], [0.75, 0.25]]) {
      const u = U[i] + (U[i + 1] - U[i]) * p, v = V[j] + (V[j + 1] - V[j]) * q;
      dev = Math.max(dev, dist(surfacePoint(rec, u, v), f(u, v)));
    }
    if (dev <= 1e-6) break;
  }
  if (!rec) throw new SidesRefused('fit', name);
  // how far the fit is from the rule as written (the rounded-off spot included): the number that is held to the tolerance
  let worst = dev;
  for (let i = 0; i <= 96; i++) for (let j = 0; j <= 24; j++) {
    const u = range[0][0] + ((range[0][1] - range[0][0]) * i) / 96, v = range[1][0] + ((range[1][1] - range[1][0]) * j) / 24;
    const n = mul(par.normal(u, v), out);
    worst = Math.max(worst, dist(f(u, v), add(par.at(u, v), mul(n, d * len(horiz(n))))) + dev);
  }
  if (!(worst <= tol)) throw new SidesRefused('fit', name);
  dev = worst;
  const fitted = param(rec);
  const mapped = (p) => move(p, outward(p));
  const mid = uv[Math.floor(uv.length / 2)], m = mapped(par.at(...mid));
  const nat = fitted.normal(...fitted.uv(m));
  return {
    rec, out: dot(nat, mul(par.normal(...mid), out)) >= 0 ? 1 : -1, dev, path: 'fitted', map: mapped,
    foot: (q) => { const w = fitted.uv(q); return { f: fitted.at(...w), n: fitted.normal(...w) }; },
  };
}

// ------------------------------------------------------------------------------------------------ curves of the source edges

function curvePoint(c, t) {
  if (c.kind === 'line') return add(c.p, mul(c.d, t));
  if (c.kind === 'circle' || c.kind === 'ellipse') return add(c.c, add(mul(c.x, c.a * Math.cos(t)), mul(c.y, c.b * Math.sin(t))));
  const p = c.degree, n = c.cps.length / 3, k = spanOf(c.knots, p, n, t), N = basis(c.knots, p, k, t);
  let x = 0, y = 0, z = 0, w = 0;
  for (let i = 0; i <= p; i++) { const j = k - p + i, f = N[i] * (c.w && c.w.length ? c.w[j] : 1); x += f * c.cps[3 * j]; y += f * c.cps[3 * j + 1]; z += f * c.cps[3 * j + 2]; w += f; }
  return [x / w, y / w, z / w];
}

/** A curve the topology only gives as points along it (a seam the kernel holds as a curve on its surface): the line or circle they
 *  lie on, else the straight pieces between them taken as cubics through each point. → { c, t } */
function sampledCurve(flat) {
  const pts = [];
  for (let i = 0; i + 2 < flat.length; i += 3) pts.push([flat[i], flat[i + 1], flat[i + 2]]);
  const n = pts.length, A = pts[0], B = pts[n - 1];
  if (dist(A, B) > 1e-9) { const u = unit(sub(B, A)); if (pts.every((p) => len(cross(sub(p, A), u)) < 1e-7)) return { c: { kind: 'line', p: A, d: u }, t: [0, dist(A, B)] }; }
  const circle = n > 6 ? circleThrough(pts, dist(A, B) < 1e-9) : null;
  if (circle) return circle;
  const at = (s) => {
    const x = Math.max(0, Math.min(n - 1 - 1e-9, s)), i = Math.floor(x), u = x - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    return [0, 1, 2].map((k) => p1[k] + 0.5 * u * (p2[k] - p0[k] + u * (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k] + u * (3 * (p1[k] - p2[k]) + p3[k] - p0[k]))));
  };
  return hermiteCurve(at, Array.from({ length: n }, (_, i) => i));
}

/** Gauss–Newton with a little damping: every row { g: gradient, r: what g · step should be }. → the step. */
function step3(all) {
  // two surfaces that run tangent have the same gradient: the second says nothing more, and the small difference between a fitted
  // face and an exact one would otherwise slide the point along them
  const rows = [];
  for (const row of all) if (!rows.some((o) => len(cross(o.g, row.g)) < 1e-4)) rows.push(row);
  const A = [[1e-10, 0, 0], [0, 1e-10, 0], [0, 0, 1e-10]], b = [0, 0, 0];
  for (const { g, r } of rows) for (let i = 0; i < 3; i++) { b[i] += g[i] * r; for (let j = 0; j < 3; j++) A[i][j] += g[i] * g[j]; }
  for (let i = 0; i < 3; i++) for (let k = i + 1; k < 3; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j < 3; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; }
  const x = [0, 0, 0];
  for (let i = 2; i >= 0; i--) { let v = b[i]; for (let j = i + 1; j < 3; j++) v -= A[i][j] * x[j]; x[i] = v / A[i][i]; }
  return x;
}
const surfaceRow = (face, q) => { const { f, n } = face.foot(q); return { g: n, r: dot(n, sub(f, q)) }; };

// ------------------------------------------------------------------------------------------------ the solid

export function sidesSolid(topo, { axis, d, facePoints }) {
  const a = unit(axis);
  if (!(len(a) > 0.5) || !(Number.isFinite(d) && d !== 0)) throw new SidesRefused('args');
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of facePoints.flat()) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const size = dist(lo, hi) || 1;
  if (topo.faces.some((f) => !f.loops.length)) throw new SidesRefused('whole');
  if (topo.edges.some((e) => e.c.kind === 'other')) topo = { ...topo, edges: topo.edges.map((e) => (e.c.kind === 'other' ? { ...e, ...sampledCurve(e.c.pts) } : e)) };

  const edgeFaces = topo.edges.map(() => []);
  topo.faces.forEach((f, i) => { for (const loop of f.loops) for (const ce of loop) { const list = edgeFaces[Math.abs(ce) - 1]; if (!list.includes(i)) list.push(i); } });
  const srcT = topo.edges.map((e) => (s) => e.t[0] + (e.t[1] - e.t[0]) * s);
  const srcAt = (i, s) => curvePoint(topo.edges[i].c, srcT[i](s));

  // does a sphere face hold its own top or bottom point strictly inside (no corner of it there)?
  const faceIn = topo.faces.map((face, i) => {
    const out = { ...face };
    if (face.s.kind === 'sphere') {
      const corners = face.loops.flat().flatMap((ce) => topo.edges[Math.abs(ce) - 1].v.map((v) => topo.vertices[v]));
      for (const sign of [1, -1]) {
        const top = add(face.s.o, mul(a, sign * face.s.r));
        let near = Infinity;
        for (const p of facePoints[i]) near = Math.min(near, dist(p, top));
        // (a corner at that point is a round corner's tip only where a flat cap meets it there; a dome's seam ends there too)
        const tip = corners.some((c) => dist(c, top) < 1e-6 * size) && topo.faces.some((g) => g.s.kind === 'plane' && len(cross(unit(g.s.n), a)) < 1e-9 && g.loops.flat().some((ce) => topo.edges[Math.abs(ce) - 1].v.some((v) => dist(topo.vertices[v], top) < 1e-6 * size)));
        if (near < face.s.r * 0.2 && !tip) out.poleInside = true;
      }
    }
    const seam = face.loops.flat().map((ce) => Math.abs(ce) - 1).find((e, k, all) => all.indexOf(e) !== k);
    if (seam !== undefined) out.seamAt = srcAt(seam, 0.5);
    return out;
  });

  const faces = faceIn.map((f, i) => {
    const corners = f.loops.flat().flatMap((ce) => { const e = Math.abs(ce) - 1; return [0, 0.25, 0.5, 0.75, 1].map((s) => srcAt(e, s)); });
    return newFace(f, facePoints[i].concat(corners), a, d, size);
  });

  // ---- an edge whose two faces move its points alike (a tangent join, a seam): its new curve is known point by point
  const tangent = topo.edges.map((e, i) => {
    const [F, G = F] = edgeFaces[i].map((k) => faces[k]);
    if (!F) return null;
    for (const s of [0.137, 0.5, 0.861]) if (dist(F.map(srcAt(i, s)), G.map(srcAt(i, s))) > 1e-7 * Math.max(1, size / 100)) return null;
    return (s) => F.map(srcAt(i, s));
  });

  // ---- corners
  const at = topo.vertices.map(() => ({ faces: new Set(), edges: [] }));
  topo.edges.forEach((e, i) => { for (const k of [0, 1]) { at[e.v[k]].faces.add(edgeFaces[i][0]); if (edgeFaces[i][1] !== undefined) at[e.v[k]].faces.add(edgeFaces[i][1]); at[e.v[k]].edges.push({ i, end: k }); } });
  const vertices = [], split = new Map();   // old vertex → { byFace: Map(face → new vertex), sphere, flat, center }
  const newV = topo.vertices.map((p, v) => {
    const own = [...at[v].faces];
    if (!own.length) return -1;
    // a round corner's tip: a sphere face whose top (or bottom) point this corner is
    const sphere = own.find((k) => { const s = topo.faces[k].s; return s.kind === 'sphere' && !faceIn[k].poleInside && len(cross(unit(sub(p, s.o)), a)) < 1e-6; });
    if (sphere !== undefined) {
      const flat = own.find((k) => topo.faces[k].s.kind === 'plane' && len(cross(unit(topo.faces[k].s.n), a)) < 1e-9);
      const sides = own.filter((k) => k !== sphere && k !== flat);
      if (flat === undefined || sides.length !== 2) throw new SidesRefused('faces', topo.faces[sphere].name);
      const R = topo.faces[sphere].out * d;
      if (R < 0) throw new SidesRefused('cuts', topo.faces[sphere].name);
      const byFace = new Map(sides.map((k) => { vertices.push(faces[k].map(p)); return [k, vertices.length - 1]; }));
      split.set(v, { byFace, sphere, flat, center: p, R });
      return -2;
    }
    const moves = own.map((k) => faces[k].map(p));
    let q = mul(moves.reduce(add, [0, 0, 0]), 1 / moves.length);
    const lines = at[v].edges.filter(({ i }) => tangent[i] && edgeFaces[i].length === 2);
    // where each face alone takes the corner is not yet where they meet; start from the sum of the distinct moves (a square corner)
    const distinct = [];
    for (const m of moves) { const mv = sub(m, p); if (len(mv) > 1e-12 && !distinct.some((x) => dot(unit(x), unit(mv)) > 0.999999)) distinct.push(mv); }
    q = distinct.reduce(add, p);
    let worst = Infinity;
    for (let it = 0; it < 80; it++) {
      const rows = own.filter((k) => faces[k].path !== 'fitted').map((k) => surfaceRow(faces[k], q));
      for (const { i, end } of lines) {
        const C = tangent[i], h = 1e-6;
        let s = end;
        for (let j = 0; j < 8; j++) { const T = mul(sub(C(s + h), C(s - h)), 0.5 / h), tt = dot(T, T); if (!(tt > 0)) break; s += dot(sub(q, C(s)), T) / tt; }
        const T = unit(sub(C(s + h), C(s - h))), e1 = perpTo(T), e2 = cross(T, e1), back = sub(C(s), q);
        rows.push({ g: e1, r: dot(e1, back) }, { g: e2, r: dot(e2, back) });
      }
      for (const k of own) if (faces[k].path === 'fitted') rows.push(surfaceRow(faces[k], q));
      const step = step3(rows);
      q = add(q, step);
      worst = Math.max(...own.map((k) => dist(faces[k].foot(q).f, q)));
      if (len(step) < 1e-12 * size && worst < 1e-9 * size) break;
    }
    if (!(worst < 1e-6)) throw new SidesRefused('faces', topo.faces[own[0]].name);
    vertices.push(q.map((x) => (Math.abs(x) < 1e-11 ? 0 : x)));
    return vertices.length - 1;
  });

  // ---- edges
  const endVertex = (i, k) => {
    const v = topo.edges[i].v[k];
    if (newV[v] !== -2) return newV[v];
    const s = split.get(v), f = edgeFaces[i].find((x) => s.byFace.has(x));
    if (f === undefined) throw new SidesRefused('faces', topo.faces[s.sphere].name);
    return s.byFace.get(f);
  };
  const edges = topo.edges.map((e, i) => {
    const F = edgeFaces[i];
    if (!F.length) throw new SidesRefused('faces');
    const va = endVertex(i, 0), vb = endVertex(i, 1), A = vertices[va], B = vertices[vb], closed = e.v[0] === e.v[1];
    const name = topo.faces[F[0]].name;
    const line = e.c.kind === 'line';
    if (!closed && !(dist(A, B) > 1e-7)) throw new SidesRefused('faces', name);
    // the new curve as a function of s in [0, 1] (0 and 1 are the two corners)
    let at01;
    if (tangent[i]) {
      const C = tangent[i];
      const near = (q, s) => { for (let j = 0; j < 20; j++) { const h = 1e-6, T = mul(sub(C(s + h), C(s - h)), 0.5 / h), tt = dot(T, T); if (!(tt > 0)) break; const ds = dot(sub(q, C(s)), T) / tt; s += ds; if (Math.abs(ds) < 1e-12) break; } return s; };
      const s0 = near(A, 0), s1 = closed ? s0 + 1 : near(B, 1);
      if (!(s1 > s0)) throw new SidesRefused('turned', name);
      at01 = (s) => C(s0 + (s1 - s0) * s);
    } else {
      const G = faces[F[1] === undefined ? F[0] : F[1]], H = faces[F[0]];
      const p0 = srcAt(i, 0), p1 = srcAt(i, 1), d0 = sub(A, p0), d1 = sub(B, p1);
      at01 = (s) => {
        const p = srcAt(i, s), h = 1e-5, T = unit(sub(srcAt(i, s + h), srcAt(i, s - h)));
        let q = add(p, add(mul(d0, 1 - s), mul(d1, s)));
        const base = q;
        for (let it = 0; it < 40; it++) {
          const [first, second] = H.path === 'fitted' ? [G, H] : [H, G];
          const step = step3([surfaceRow(first, q), surfaceRow(second, q), { g: T, r: dot(T, sub(base, q)) }]);
          q = add(q, step);
          if (len(step) < 1e-12 * size) break;
        }
        if (!(Math.max(dist(H.foot(q).f, q), dist(G.foot(q).f, q)) < 1e-6)) throw new SidesRefused('faces', name);
        return q;
      };
    }
    if (!closed && line && dot(sub(B, A), sub(srcAt(i, 1), srcAt(i, 0))) <= 0) throw new SidesRefused('turned', name);
    const samples = Array.from({ length: 33 }, (_, k) => (k === 0 ? A : k === 32 && !closed ? B : at01(k / 32)));
    // a straight line?
    if (!closed) {
      const t = unit(sub(B, A));
      if (samples.every((q) => len(cross(sub(q, A), t)) < 1e-8)) return { c: { kind: 'line', p: A, d: t }, t: [0, dist(A, B)], v: [va, vb] };
    }
    // a circle or an arc of one?
    const circle = circleThrough(samples, closed);
    if (circle) return { ...circle, v: [va, vb] };
    const src = e.c.kind === 'circle' || e.c.kind === 'ellipse' ? Math.max(8, Math.ceil(((e.t[1] - e.t[0]) / (Math.PI / 2)) * 24)) : 48;
    const curve = hermiteCurve((s) => at01(s), cells(0, 1, [], src));
    const cps = curve.c.cps, n = cps.length;
    for (let k = 0; k < 3; k++) { cps[k] = A[k]; cps[n - 3 + k] = B[k]; }
    return { ...curve, v: [va, vb] };
  });

  const out = faces.map((f, i) => ({ name: topo.faces[i].name, s: f.rec, out: f.out, loops: topo.faces[i].loops.map((l) => l.slice()) }));
  // ---- the quarter circle at each round corner's tip, put into the sphere face's loop and the flat face's
  for (const [v, s] of split) {
    const ids = [...s.byFace.values()], p = vertices[ids[0]], q = vertices[ids[1]], c = s.center;
    const x = unit(sub(p, c)), n = unit(cross(x, sub(q, c))), y = cross(n, x), turn = Math.atan2(dot(sub(q, c), y), dot(sub(q, c), x));
    edges.push({ c: { kind: 'circle', c, x, y, a: s.R, b: s.R }, t: [0, turn], v: [ids[0], ids[1]] });
    const id = edges.length;
    for (const k of [s.sphere, s.flat]) {
      let done = false;
      for (const loop of out[k].loops) for (let j = 0; j < loop.length && !done; j++) {
        const ce = loop[j], next = loop[(j + 1) % loop.length];
        const endOld = topo.edges[Math.abs(ce) - 1].v[ce > 0 ? 1 : 0], startNext = topo.edges[Math.abs(next) - 1].v[next > 0 ? 0 : 1];
        if (endOld !== v || startNext !== v) continue;
        const from = edges[Math.abs(ce) - 1].v[ce > 0 ? 1 : 0];
        loop.splice(j + 1, 0, from === ids[0] ? id : -id); done = true;
      }
      if (!done) throw new SidesRefused('faces', topo.faces[s.sphere].name);
    }
  }
  // A fitted surface that closes on itself is taken by the kernel without the seam curve (with it the trimming refuses): a loop
  // holding one edge both ways is cut into the loops on either side of it, and an edge no loop uses any more is left out
  const dropped = new Set();
  out.forEach((f, i) => {
    if (faces[i].path !== 'fitted') return;
    for (let l = 0; l < f.loops.length; l++) {
      const loop = f.loops[l], a0 = loop.findIndex((ce) => loop.includes(-ce));
      if (a0 < 0) continue;
      const turned = loop.slice(a0).concat(loop.slice(0, a0)), b0 = turned.indexOf(-turned[0]);
      const parts = [turned.slice(1, b0), turned.slice(b0 + 1)].filter((x) => x.length);
      dropped.add(Math.abs(turned[0]) - 1);
      f.loops.splice(l, 1, ...parts); l--;
    }
  });
  if (dropped.size) {
    const id = new Map(); let n = 0;
    edges.forEach((e, i) => { if (!dropped.has(i)) id.set(i, ++n); });
    for (const f of out) f.loops = f.loops.map((l) => l.map((ce) => { const k = id.get(Math.abs(ce) - 1); if (!k) throw new SidesRefused('faces', f.name); return Math.sign(ce) * k; }));
    const kept = edges.filter((_, i) => !dropped.has(i)), used = [...new Set(kept.flatMap((e) => e.v))].sort((x, y) => x - y);
    edges.length = 0; edges.push(...kept.map((e) => ({ ...e, v: e.v.map((v) => used.indexOf(v)) })));
    const pts = used.map((v) => vertices[v]); vertices.length = 0; vertices.push(...pts);
  }
  const fitted = faces.map((f, i) => ({ f, i })).filter((x) => x.f.path === 'fitted');
  return { vertices, edges, faces: out, fit: { faces: fitted.length, dev: Math.max(0, ...fitted.map((x) => x.f.dev)) }, paths: faces.map((f, i) => ({ face: topo.faces[i].name, path: f.path, ...(f.dev !== undefined ? { dev: f.dev } : {}) })) };
}

/** Points that lie on one circle, in turning order → { c: circle record, t }, else null. */
function circleThrough(pts, closed) {
  const n = pts.length, A = pts[0], B = pts[Math.floor(n / 3)], C = pts[Math.floor((2 * n) / 3)];
  const ab = sub(B, A), ac = sub(C, A), n0 = cross(ab, ac), nn = dot(n0, n0);
  if (!(nn > 1e-18 * dot(ab, ab) * dot(ac, ac))) return null;
  const c = add(A, add(mul(cross(n0, ab), dot(ac, ac) / (2 * nn)), mul(cross(ac, n0), dot(ab, ab) / (2 * nn))));
  const z = unit(n0), r = dist(A, c);
  for (const p of pts) { const q = sub(p, c); if (Math.abs(dot(q, z)) > 1e-8 || Math.abs(len(q) - r) > 1e-8) return null; }
  const x = unit(sub(A, c)), y = cross(z, x);
  let turn = 0, prev = 0;
  for (let i = 1; i < n; i++) {
    const q = sub(pts[i], c), ang = Math.atan2(dot(q, y), dot(q, x));
    let step = ang - prev;
    while (step <= -Math.PI) step += TAU;
    while (step > Math.PI) step -= TAU;
    turn += step; prev = ang;
  }
  if (!(turn > 0)) return null;
  return { c: { kind: 'circle', c, x, y, a: r, b: r }, t: [0, closed ? TAU : turn] };
}

/**
 * Do two triangles of faces that share no corner cross? mesh: { positions, indices, triFace }; near: Set of 'i|j' face pairs that
 * touch by their edges or corners and are not asked. → the first crossing pair of face indices, or null.
 */
export function meshCrossing(mesh, near) {
  const P = mesh.positions, I = mesh.indices, F = mesh.triFace;
  const tris = [];
  for (let t = 0; t < I.length / 3; t++) {
    const v = [0, 1, 2].map((k) => { const i = I[3 * t + k] * 3; return [P[i], P[i + 1], P[i + 2]]; });
    const lo = [0, 1, 2].map((k) => Math.min(v[0][k], v[1][k], v[2][k])), hi = [0, 1, 2].map((k) => Math.max(v[0][k], v[1][k], v[2][k]));
    tris.push({ v, lo, hi, f: F[t] });
  }
  tris.sort((p, q) => p.lo[0] - q.lo[0]);
  const eps = 1e-6;
  const pierces = (A, B) => {
    const e1 = sub(B.v[1], B.v[0]), e2 = sub(B.v[2], B.v[0]);
    for (let k = 0; k < 3; k++) {
      const p = A.v[k], dir = sub(A.v[(k + 1) % 3], p), h = cross(dir, e2), det = dot(e1, h);
      if (Math.abs(det) < 1e-12) continue;
      const s = sub(p, B.v[0]), u = dot(s, h) / det, q = cross(s, e1), v = dot(dir, q) / det, t = dot(e2, q) / det;
      if (u > eps && v > eps && u + v < 1 - eps && t > eps && t < 1 - eps) return true;
    }
    return false;
  };
  for (let i = 0; i < tris.length; i++) {
    const A = tris[i];
    for (let j = i + 1; j < tris.length && tris[j].lo[0] <= A.hi[0]; j++) {
      const B = tris[j];
      if (A.f === B.f || B.lo[1] > A.hi[1] || B.hi[1] < A.lo[1] || B.lo[2] > A.hi[2] || B.hi[2] < A.lo[2]) continue;
      if (near.has(A.f + '|' + B.f)) continue;
      if (pierces(A, B) || pierces(B, A)) return [A.f, B.f];
    }
  }
  return null;
}
