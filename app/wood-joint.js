/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wood-joint.js — Wood joint (0.13 MW.106): a tenon and its mortise, a housing or a rebate between two boards that meet. No DOM;
 * the work is done by manifold-3d (the module `M` is handed in, as print-split.js does; solids.js loads it). Lengths in the
 * model's own unit (metres in ModelCraft); the 1 µm grid is solids.js's.
 *
 *   findSeat(trisA, trisB, {eps, swap, M}) → {ok, tongue: 'a'|'b', plane: {o, n, u, v}, outline, hostOutline, area, rect, ambiguous,
 *                                           size, eps} | {ok: false, code}
 *     Each board is given as triangles where it stands (print-solid.js placementTris). A SEAT is a flat end of one board (all the
 *     coplanar, connected triangles of one side) that lies on a flat side of the other within eps (1e-4 × the size of the pair,
 *     at least 1 µm), the normals opposed, the end's outline inside or on the outline of that side. `n` points from the tongue
 *     board into the other; (u, v) lie in the plane with u × v = n, v being the way up when the board stands (rectangular ends
 *     turned in their plane take their longest edge as u); `outline` and `hostOutline` are [[u, v] …] counter-clockwise from
 *     plane.o. When both boards could be the tongue, the one whose touching side is smaller; swap: true takes the other.
 *     Codes: apart · not-flat · overlap (needs opts.M) · open (a board is not a closed solid) · no-swap.
 *   jointSolids(M, trisA, trisB, seat, o) → {ok, a, b, stats} | {ok: false, code}   (a, b: triangles on the 1 µm grid)
 *     o.kind 'tenon' | 'housing' | 'rebate'; o.shoulders (a number or [top, right, bottom, left] in the seat's frame; tenon only);
 *     o.length, or o.through: true (the thickness of the other board along n); o.gap (all round), o.bottomGap (blind pockets).
 *     Codes: too-big · too-long · splits · empty · not-edge (a rebate must reach an edge of the other board: it is a housing) · bad.
 *     stats: kind, tongueWidth, tongueHeight, length, pocketDepth, through (the thickness), added, removed (volumes), inset
 *            ('largest' when the end is not a rectangle and the shoulders were applied as the largest).
 */

const WELD = 1e-7;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };

function bounds(...lists) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const ts of lists) for (const tri of ts) for (const p of tri) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  return { lo, hi, mid: lo.map((v, k) => (v + hi[k]) / 2), size: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) };
}

// ---- flat sides: connected, coplanar triangles ----
function flatSides(tris, eps) {
  const infos = [];
  tris.forEach((tri, i) => {
    const c = cross(sub(tri[1], tri[0]), sub(tri[2], tri[0])), a2 = Math.hypot(c[0], c[1], c[2]);
    if (a2 < 1e-18) return;
    const n = [c[0] / a2, c[1] / a2, c[2] / a2];
    infos.push({ i, tri, n, d: dot(n, tri[0]), area: a2 / 2 });
  });
  const groups = [];
  for (const t of infos) {
    let g = groups.find((q) => dot(q.n, t.n) > 1 - 1e-9 && t.tri.every((p) => Math.abs(dot(q.n, p) - q.d) <= eps));
    if (!g) { g = { n: t.n, d: t.d, tris: [] }; groups.push(g); }
    g.tris.push(t);
  }
  const vkey = (p) => Math.round(p[0] / WELD) + ',' + Math.round(p[1] / WELD) + ',' + Math.round(p[2] / WELD);
  const sides = [];
  for (const g of groups) {
    // connect through shared edges
    const parent = g.tris.map((_, k) => k), find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const owner = new Map();
    g.tris.forEach((t, k) => { for (let e = 0; e < 3; e++) { const a = vkey(t.tri[e]), b = vkey(t.tri[(e + 1) % 3]); const key = a < b ? a + '|' + b : b + '|' + a; if (owner.has(key)) parent[find(k)] = find(owner.get(key)); else owner.set(key, k); } });
    const comps = new Map();
    g.tris.forEach((t, k) => { const r = find(k); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(t); });
    for (const ts of comps.values()) {
      const area = ts.reduce((s, t) => s + t.area, 0);
      // boundary: directed edges whose reverse is not in the side
      const dir = new Map(), pt = new Map();
      for (const t of ts) for (let e = 0; e < 3; e++) { const p = t.tri[e], q = t.tri[(e + 1) % 3], a = vkey(p), b = vkey(q); pt.set(a, p); pt.set(b, q); dir.set(a + '>' + b, [a, b]); }
      const next = new Map();
      for (const [a, b] of dir.values()) if (!dir.has(b + '>' + a)) { if (!next.has(a)) next.set(a, []); next.get(a).push(b); }
      const loops = [], used = new Set();
      for (const [a0] of next) {
        for (const b0 of next.get(a0)) {
          if (used.has(a0 + '>' + b0)) continue;
          const loop = [a0]; let a = a0, b = b0, guard = 0;
          while (guard++ < 100000) {
            used.add(a + '>' + b);
            if (b === a0) break;
            loop.push(b);
            const cand = (next.get(b) || []).filter((c) => !used.has(b + '>' + c));
            if (!cand.length) break;
            a = b; b = cand[0];
          }
          if (b === a0 && loop.length >= 3) loops.push(loop.map((k) => pt.get(k)));
        }
      }
      sides.push({ n: g.n, d: g.d, area, loops, tris: ts });
    }
  }
  return sides;
}

// ---- 2D helpers ----
const polyArea = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function cleanPoly(p, eps) {
  let q = p.slice(), changed = true;
  while (changed && q.length > 3) {
    changed = false;
    for (let i = 0; i < q.length; i++) {
      const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < eps || Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / len <= eps) { q.splice(i, 1); changed = true; break; }
    }
  }
  return q;
}
function distSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const distBoundary = (p, poly) => { let m = Infinity; for (let i = 0; i < poly.length; i++) m = Math.min(m, distSeg(p, poly[i], poly[(i + 1) % poly.length])); return m; };
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const insideOrOn = (p, poly, eps) => distBoundary(p, poly) <= eps || inPoly(p, poly);
function outlineInside(small, big, eps) {
  for (let i = 0; i < small.length; i++) {
    const a = small[i], b = small[(i + 1) % small.length];
    if (!insideOrOn(a, big, eps) || !insideOrOn([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], big, eps)) return false;
  }
  return true;
}
function rectOf(poly, eps) {   // axis-aligned rectangle in the frame: {u0, u1, v0, v1} or null
  if (poly.length !== 4) return null;
  const us = poly.map((p) => p[0]), vs = poly.map((p) => p[1]);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  return poly.every((p) => (Math.abs(p[0] - u0) <= eps || Math.abs(p[0] - u1) <= eps) && (Math.abs(p[1] - v0) <= eps || Math.abs(p[1] - v1) <= eps)) ? { u0, u1, v0, v1 } : null;
}

function frameFor(n) {
  const ref = Math.abs(n[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1];
  const v = unit(sub(ref, n.map((x) => x * dot(n, ref))));
  const u = cross(v, n);
  return { u, v };
}

// ---- manifold helpers ----
function toManifold(M, tris, o) {
  const key = new Map(), verts = [], idx = [];
  const vid = (p) => {
    const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const k = q.map((x) => Math.round(x * 1e7)).join(',');
    let i = key.get(k);
    if (i === undefined) { i = verts.length / 3; key.set(k, i); verts.push(q[0], q[1], q[2]); }
    return i;
  };
  const fid = [];   // MW.1741: tris.ids keep two paints on one flat side apart
  tris.forEach((tri, k) => {
    const a = vid(tri[0]), b = vid(tri[1]), c = vid(tri[2]);
    if (a !== b && b !== c && a !== c) { idx.push(a, b, c); if (tris.ids) fid.push(tris.ids[k]); }
  });
  const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(idx), ...(tris.ids ? { faceID: new Uint32Array(fid) } : {}) });
  mesh.merge();
  let man;
  try { man = new M.Manifold(mesh); } catch { const e = new Error('open'); e.code = 'open'; throw e; }
  if (man.status() !== 'NoError' || man.isEmpty()) { man.delete?.(); const e = new Error('open'); e.code = 'open'; throw e; }
  return man;
}

/** The triangles of a manifold, back from near `o`, each corner on the 1 µm grid of solids.js. */
function trisOf(man, o) {
  const g = man.getMesh();
  const P = (i) => [0, 1, 2].map((k) => Math.round((o[k] + g.vertProperties[i * g.numProp + k]) * 1e6) / 1e6);
  const out = [];
  for (let i = 0; i < g.triVerts.length; i += 3) {
    const a = P(g.triVerts[i]), b = P(g.triVerts[i + 1]), c = P(g.triVerts[i + 2]);
    if (a.join() !== b.join() && b.join() !== c.join() && a.join() !== c.join()) out.push([a, b, c]);
  }
  return out;
}

export function findSeat(trisA, trisB, opts = {}) {
  const bb = bounds(trisA, trisB);
  const eps = opts.eps ?? Math.max(1e-6, 1e-4 * bb.size);
  const M = opts.M;
  if (!trisA.length || !trisB.length) return { ok: false, code: 'not-flat' };
  const sidesA = flatSides(trisA, eps).filter((s) => s.loops.length), sidesB = flatSides(trisB, eps).filter((s) => s.loops.length);
  if (M) {
    const made = [];
    try {
      const a = toManifold(M, trisA, bb.mid), b = toManifold(M, trisB, bb.mid); made.push(a, b);
      const x = M.Manifold.intersection([a, b]); made.push(x);
      const vol = x.isEmpty() ? 0 : x.volume();
      if (vol > eps * bb.size * bb.size * 0.02) return { ok: false, code: 'overlap' };
    } catch (e) { if (e.code === 'open') return { ok: false, code: 'open' }; throw e; } finally { for (const m of made) m.delete?.(); }
  }
  if (!sidesA.length || !sidesB.length) return { ok: false, code: 'not-flat' };
  // candidates: a side of one board lying on a side of the other
  const cands = [];
  let touching = false;
  const frameOf = (s) => {
    const n = s.n, f = frameFor(n);
    const o = s.loops[0][0];
    return { n, u: f.u, v: f.v, o };
  };
  const to2 = (fr, p) => { const d = sub(p, fr.o); return [dot(d, fr.u), dot(d, fr.v)]; };
  const pairs = [['a', sidesA, sidesB], ['b', sidesB, sidesA]];
  for (const [who, mine, other] of pairs) {
    for (const s of mine) {
      for (const h of other) {
        if (dot(s.n, h.n) > -(1 - 1e-9)) continue;
        if (Math.abs(dot(s.n, h.loops[0][0]) - s.d) > eps) continue;
        const fr = frameOf(s);
        const big = (loops) => loops.map((l) => cleanPoly(l.map((p) => to2(fr, p)), eps)).filter((l) => l.length >= 3).sort((p, q) => Math.abs(polyArea(q)) - Math.abs(polyArea(p)))[0];
        let mine2 = big(s.loops), host2 = big(h.loops);
        if (!mine2 || !host2) continue;
        if (polyArea(mine2) < 0) mine2 = mine2.slice().reverse();   // counter-clockwise about n (the winding of a board's own end is clockwise seen from outside... see below)
        if (polyArea(host2) < 0) host2 = host2.slice().reverse();
        // does the host's outline reach over the seat at all?
        const near = mine2.some((p) => insideOrOn(p, host2, eps)) || host2.some((p) => insideOrOn(p, mine2, eps));
        if (near) touching = true;
        if (!outlineInside(mine2, host2, eps)) continue;
        cands.push({ who, s, h, fr, mine2, host2, area: s.area });
      }
    }
  }
  if (!cands.length) return { ok: false, code: touching ? 'not-flat' : 'apart' };
  let order = cands.map((c, i) => ({ c, i })).sort((p, q) => p.c.area - q.c.area || p.i - q.i);
  let ambiguous = order.length > 1 && Math.abs(order[1].c.area - order[0].c.area) <= 1e-9 * order[0].c.area && order[1].c.who === order[0].c.who;
  let pick = order[0].c;
  if (order.length > 1 && Math.abs(order[1].c.area - order[0].c.area) <= 1e-9 * order[0].c.area) ambiguous = true;
  if (opts.swap) {
    const other = order.find((q) => q.c.who !== pick.who);
    if (!other) return { ok: false, code: 'no-swap' };
    pick = other.c;
    ambiguous = false;
  }
  // the frame: the way up for v; a rectangle turned in its plane takes its longest edge as u
  let { fr, mine2, host2 } = pick;
  let frame = { n: fr.n, u: fr.u, v: fr.v, o: fr.o };
  let rect = rectOf(mine2, eps);
  if (!rect && mine2.length === 4) {
    const e = mine2.map((p, i) => { const q = mine2[(i + 1) % 4]; return [q[0] - p[0], q[1] - p[1]]; });
    const sq = e.every((x, i) => Math.abs(x[0] * e[(i + 1) % 4][0] + x[1] * e[(i + 1) % 4][1]) <= eps * Math.hypot(...x) * 4);
    if (sq) {
      let k = 0; for (let i = 1; i < 4; i++) if (Math.hypot(...e[i]) > Math.hypot(...e[k]) + eps) k = i;
      const ux = unit([e[k][0], e[k][1], 0]);
      const nu = [fr.u[0] * ux[0] + fr.v[0] * ux[1], fr.u[1] * ux[0] + fr.v[1] * ux[1], fr.u[2] * ux[0] + fr.v[2] * ux[1]];
      frame = { n: fr.n, u: nu, v: cross(fr.n, nu), o: fr.o };
      const re = (poly) => poly.map((p) => to2(frame, [fr.o[0] + fr.u[0] * p[0] + fr.v[0] * p[1], fr.o[1] + fr.u[1] * p[0] + fr.v[1] * p[1], fr.o[2] + fr.u[2] * p[0] + fr.v[2] * p[1]]));
      mine2 = re(mine2); host2 = re(host2); rect = rectOf(mine2, eps);
    }
  }
  return { ok: true, tongue: pick.who, plane: frame, outline: mine2, hostOutline: host2, area: pick.area, rect, ambiguous, eps,
    size: bb.size, tonguesAvailable: new Set(cands.map((c) => c.who)).size };
}

const needNum = (x) => typeof x === 'number' && Number.isFinite(x);

export function jointSolids(M, trisA, trisB, seat, o = {}) {
  if (!seat?.ok) return { ok: false, code: 'bad' };
  const kind = o.kind || 'tenon';
  const tonguesA = seat.tongue === 'a';
  const tb = tonguesA ? trisA : trisB, ob = tonguesA ? trisB : trisA;
  const eps = seat.eps, bb = bounds(trisA, trisB), org = bb.mid;
  const pl = seat.plane;
  const gap = o.gap ?? 0, bgap = o.bottomGap ?? 0;
  if (!(needNum(gap) && gap >= 0 && needNum(bgap) && bgap >= 0)) return { ok: false, code: 'bad' };
  let sh = kind === 'tenon' ? (o.shoulders ?? 0) : 0;
  const shoulders = Array.isArray(sh) ? sh.slice(0, 4) : [sh, sh, sh, sh];
  if (shoulders.length !== 4 || !shoulders.every((x) => needNum(x) && x >= 0)) return { ok: false, code: 'bad' };
  const through = !!o.through && kind === 'tenon';
  if (!through && !(needNum(o.length) && o.length > 0)) return { ok: false, code: 'bad' };
  if (kind === 'rebate') {
    const edge = seat.outline.some((p, i) => { const q = seat.outline[(i + 1) % seat.outline.length]; return distBoundary(p, seat.hostOutline) <= eps || distBoundary([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], seat.hostOutline) <= eps; });
    if (!edge) return { ok: false, code: 'not-edge' };
  }
  // the tongue outline: the seat inset by the shoulders
  const stats = { kind };
  let tongue2;
  if (seat.rect) {
    const r = seat.rect, [top, right, bottom, left] = shoulders;
    const u0 = r.u0 + left, u1 = r.u1 - right, v0 = r.v0 + bottom, v1 = r.v1 - top;
    if (u1 - u0 <= eps || v1 - v0 <= eps) return { ok: false, code: 'too-big' };
    tongue2 = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  } else {
    const big = Math.max(...shoulders);
    if (big > 0) {
      stats.inset = 'largest';
      const cs = new M.CrossSection([seat.outline], 'Positive'), r = cs.offset(-big, 'Miter', 2);
      const polys = r.isEmpty() ? [] : r.toPolygons();
      cs.delete?.(); r.delete?.();
      if (!polys.length || r.area?.() <= 0) return { ok: false, code: 'too-big' };
      tongue2 = polys.sort((p, q) => Math.abs(polyArea(q)) - Math.abs(polyArea(p)))[0];
    } else tongue2 = seat.outline;
  }
  const ub = tongue2.map((p) => p[0]), vb = tongue2.map((p) => p[1]);
  stats.tongueWidth = Math.max(...ub) - Math.min(...ub);
  stats.tongueHeight = Math.max(...vb) - Math.min(...vb);
  const dlt = 10 * eps;   // a sliver of overlap with each board, so unions and cuts do not meet on a shared plane
  const m4 = [pl.u[0], pl.u[1], pl.u[2], 0, pl.v[0], pl.v[1], pl.v[2], 0, pl.n[0], pl.n[1], pl.n[2], 0, pl.o[0] - org[0], pl.o[1] - org[1], pl.o[2] - org[2], 1];
  const made = [];
  const keep = (m) => { made.push(m); return m; };
  const prism = (poly, from, to, grow) => {
    let cs = keep(new M.CrossSection([poly], 'Positive'));
    if (grow > 0) cs = keep(cs.offset(grow, 'Miter', 2));
    const ex = keep(M.Manifold.extrude(cs, to - from));
    const moved = keep(keep(ex.translate([0, 0, from])).transform(m4));
    // through 32-bit floats once, as the boards were: a face that lies on a board's face then lies exactly on it, and the
    // union or the cut leaves no sliver for the 1 µm grid to collapse
    const mesh = moved.getMesh();
    return keep(new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertProperties), triVerts: new Uint32Array(mesh.triVerts) })));
  };
  const growRect = (poly, g) => {
    if (!(g > 0)) return poly;
    const r = rectOf(poly, eps);
    return r ? [[r.u0 - g, r.v0 - g], [r.u1 + g, r.v0 - g], [r.u1 + g, r.v1 + g], [r.u0 - g, r.v1 + g]] : null;
  };
  try {
    const T = keep(toManifold(M, tb, org)), O = keep(toManifold(M, ob, org));
    // the thickness of the other board along n under the tongue (a slice)
    const probe = keep(M.Manifold.intersection([prism(tongue2, -dlt, bb.size * 2, 0), O]));
    if (probe.isEmpty()) return { ok: false, code: 'empty' };
    let far = -Infinity;
    { const g = probe.getMesh(); for (let i = 0; i < g.vertProperties.length; i += g.numProp) far = Math.max(far, (g.vertProperties[i] + org[0] - pl.o[0]) * pl.n[0] + (g.vertProperties[i + 1] + org[1] - pl.o[1]) * pl.n[1] + (g.vertProperties[i + 2] + org[2] - pl.o[2]) * pl.n[2]); }
    stats.through = far;
    const length = through ? far : o.length;
    if (!through && length + bgap > far + eps) return { ok: false, code: 'too-long', through: far };
    const pocketTo = through ? far + dlt : length + bgap;
    stats.length = length;
    stats.pocketDepth = through ? far : length + bgap;
    const tongueSolid = prism(tongue2, -dlt, length, 0);
    const pocketPoly = growRect(tongue2, gap) ?? tongue2;
    const pocket = prism(pocketPoly, -dlt, pocketTo, growRect(tongue2, gap) ? 0 : gap);
    const newT = keep(M.Manifold.union([T, tongueSolid]));
    const newO = keep(O.subtract(pocket));
    if (newO.isEmpty() || newT.isEmpty()) return { ok: false, code: 'empty' };
    // does the pocket leave the other board in more than one piece? Judged with the pocket 3 eps wider all round, so that a slot
    // running exactly to the edges of the board is not held together by a sliver where the faces meet
    const wide = prism(growRect(tongue2, gap + 3 * eps) ?? tongue2, -dlt, pocketTo, growRect(tongue2, gap + 3 * eps) ? 0 : gap + 3 * eps);
    const test = keep(O.subtract(wide));
    const pieces = test.isEmpty() ? [] : test.decompose(); pieces.forEach(keep);
    if (pieces.filter((p) => p.volume() > eps * eps * eps).length > 1) return { ok: false, code: 'splits' };
    stats.added = newT.volume() - T.volume();
    stats.removed = O.volume() - newO.volume();
    const tt = trisOf(newT, org), oo = trisOf(newO, org);
    return { ok: true, a: tonguesA ? tt : oo, b: tonguesA ? oo : tt, stats };
  } finally {
    for (const m of made) m.delete?.();
  }
}
