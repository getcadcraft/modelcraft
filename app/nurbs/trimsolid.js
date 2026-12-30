/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * trimsolid.js — cc-nurbs (MW.1736): TRIM a surface, or a sheet of several joined surfaces, by a SOLID: each surface is cut along
 * every line where it passes through the faces of the solid, and the part inside the solid or the part outside it is kept. The
 * solid is only read. DOM-free, written from the plain definitions.
 *
 *   trimBySolid(faces [{ surface, trim, name, id }], solidFaces [{ surface, trim }], mesh { positions, indices }, { keep, tol, join,
 *     meshTol }) → { faces: [{ face, trims: [trim | null], same }], report: { length, area, lines } }
 *   (a face with no trims lies wholly on the dropped side; same = untouched; lines = crossing stretches over all faces)
 *
 * Each surface is worked on by itself, in its own (u, v): the crossing lines with the solid's faces (ssi.js) are cut to what both
 * show, chained end to end, and split at the seams of a closed surface; they and the outline and holes then part the surface into
 * regions. A region is inside or outside by where its own points lie against the solid's closed mesh (winding number); points of
 * one region that disagree mean a crossing was missed, and nothing is changed. A region that nowhere stands clear of the mesh is
 * asked again against the exact faces.
 *
 * tol only sets how closely the crossing lines and the outlines made from them are followed. What is too short, too near a border
 * or too near a face to tell apart is fixed (JOIN), widened for a looser solid by no more than twice that.
 *
 * Errors (NurbsError nurbs.err.*): trim_solid_touch {name} (only touches, or meets too flat), trim_solid_close {name} (a line that
 * cannot be followed, or does not part the surface), trim_solid_on {name} (lies on a face of the solid).
 */
import * as S from './surface.js';
import * as V from './vec.js';
import * as C from './curve.js';
import * as X from './ssi.js';
import * as TR from './trim.js';
import { Refuse } from './analytic.js';
import { patch, clip, thin, shown, onBorder, trimOf, inPoly, loopDist } from './mutual.js';

const { fail } = C;
const JOIN = 0.05;   // mm
const ON = 1e-3;     // mm: nearer than this to an exact face, a point is on it

const nameOf = (items, i) => items[i].name || items[i].id || String(i + 1);
const boxOf = (s) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const row of s.cvs) for (const c of row) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c[k]); hi[k] = Math.max(hi[k], c[k]); }
  return { lo, hi };
};
const long3 = (pts) => pts.reduce((n, q, i) => (i ? n + V.dist(q.p, pts[i - 1].p) : 0), 0);

/** Distance from p to segment ab (3D). */
function segDist(p, a, b) {
  const d = V.sub(b, a), l = V.dot(d, d), t = l > 0 ? Math.min(1, Math.max(0, V.dot(V.sub(p, a), d) / l)) : 0;
  return V.dist(p, V.add(a, V.mul(d, t)));
}

// ------------------------------------------------------------------------------------------------ the crossing lines

const between = (A, B, t) => ({
  a: [A.a[0] + (B.a[0] - A.a[0]) * t, A.a[1] + (B.a[1] - A.a[1]) * t],
  b: [A.b[0] + (B.b[0] - A.b[0]) * t, A.b[1] + (B.b[1] - A.b[1]) * t],
  p: V.lerp(A.p, B.p, t), T: V.norm(V.lerp(A.T, B.T, t)),
});

/**
 * A marched line split where it runs over a seam of either surface, each stretch moved by whole turns into the parameter range.
 * → [{ pts, closed }]
 */
function atSeams(line, A, B) {
  const sides = [[A, 'a'], [B, 'b']];
  const pts = line.pts.map((q) => ({ p: q.p, a: q.a.slice(), b: q.b.slice(), T: q.T }));
  if (line.closed) pts.push({ p: pts[0].p, a: pts[0].a.slice(), b: pts[0].b.slice(), T: pts[0].T });
  const turns = [];   // [key, direction, period, low]
  for (const [P, key] of sides) for (const d of [0, 1]) if (d ? P.W.cv : P.W.cu) turns.push([key, d, d ? P.dv : P.du, d ? P.va : P.ua]);
  for (const [key, d, span] of turns) for (let i = 1; i < pts.length; i++) pts[i][key][d] += span * Math.round((pts[i - 1][key][d] - pts[i][key][d]) / span);
  const out = [];
  let run = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const P = pts[i - 1], Q = pts[i], cuts = [];
    for (const [key, d, span, lo] of turns) {
      const x = (P[key][d] - lo) / span, y = (Q[key][d] - lo) / span;
      for (let k = Math.ceil(Math.min(x, y) - 1e-9); k <= Math.floor(Math.max(x, y) + 1e-9); k++) {
        // a seam is crossed only when the line comes from one side of it and goes to the other
        let j = i - 1;
        while (j > 0 && Math.abs((pts[j][key][d] - lo) / span - k) <= 1e-9) j--;
        const from = (pts[j][key][d] - lo) / span - k;
        if ((from > 1e-9 && y - k < -1e-9) || (from < -1e-9 && y - k > 1e-9)) cuts.push(Math.min(1, Math.max(0, (k - x) / (y - x))));
      }
    }
    cuts.sort((s, t) => s - t);
    let last = 0;
    for (const t of cuts) {
      if (t - last < 1e-9 && run.length === 1) continue;
      const M = between(P, Q, t);
      run.push(M);
      out.push(run);
      run = [{ p: M.p, a: M.a.slice(), b: M.b.slice(), T: M.T }];
      last = t;
    }
    run.push(Q);
  }
  out.push(run);
  for (const r of out) for (const [key, d, span, lo] of turns) {
    const mean = r.reduce((n, q) => n + q[key][d], 0) / r.length, by = -span * Math.floor((mean - lo) / span);
    for (const q of r) q[key][d] = Math.min(lo + span, Math.max(lo, q[key][d] + by));
  }
  if (line.closed && out.length === 1) return [{ pts: out[0].slice(0, -1), closed: true }];
  return out.filter((r) => r.length > 1).map((r) => ({ pts: r, closed: false }));
}

/** Does the whole of piece c run within tol of piece d? Asked at its points and halfway between them. */
function within(c, d, tol) {
  const to = d.closed ? [...d.pts, d.pts[0]] : d.pts;
  const on = (p) => to.some((r, i) => i && segDist(p, to[i - 1].p, r.p) <= tol);
  return c.pts.every((q, i) => on(q.p) && (!i || on(V.lerp(c.pts[i - 1].p, q.p, 0.5))));
}

/** The corners of a flat surface's control net as a plane { o, n }, or null. */
function flatOf(s) {
  const q = s.cvs.flat(), o = q[0];
  let n = null, size = 0;
  for (const a of q) for (const b of q) {
    const c = V.cross(V.sub(a, o), V.sub(b, o)), l = V.len(c);
    if (l > size) { size = l; n = V.mul(c, 1 / l); }
  }
  return n && q.every((p) => Math.abs(V.dot(V.sub(p, o), n)) <= 1e-7) ? { o, n } : null;
}
/** One surface flat and the other's control points all to one side of it: they cannot cross (a surface lies within its points). */
const cannotCross = (a, b) => [[a, b], [b, a]].some(([f, g]) => {
  const P = flatOf(f);
  if (!P) return false;
  const d = g.cvs.flat().map((p) => V.dot(V.sub(p, P.o), P.n));
  return d.every((x) => x >= -1e-7) || d.every((x) => x <= 1e-7);
});

/** Does face A run along a face of the solid? Points of A that sit on F, facing the same or the opposite way, say so. */
function liesOn(P, F, join) {
  let on = 0;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const uv = [P.ua + (P.du * (i + 0.5)) / 9, P.va + (P.dv * (j + 0.5)) / 9];
    if (!shown(P, uv)) continue;
    const r = S.closestPoint(F.surface, S.point(P.s, uv[0], uv[1]));
    if (r.d <= join && shown(F.patch, [r.u, r.v]) && Math.abs(V.dot(S.normal(P.s, uv[0], uv[1]), S.normal(F.surface, r.u, r.v))) > 0.9999) on++;
  }
  return on > 1;
}

/** The stretches of the crossing lines on one face, each listed once: none along the face's own border, where nothing is to cut. */
function piecesOn(P, item, solid, name, join, t) {
  const box = boxOf(item.surface), all = [];
  for (const F of solid) {
    const b = F.box;
    if ([0, 1, 2].some((k) => box.lo[k] > b.hi[k] + join || b.lo[k] > box.hi[k] + join)) continue;
    // two faces that only meet in one plane of space, each reaching away from it, can touch there but not cross
    if ([0, 1, 2].some((k) => box.hi[k] - box.lo[k] > join && b.hi[k] - b.lo[k] > join && Math.min(box.hi[k], b.hi[k]) - Math.max(box.lo[k], b.lo[k]) <= join)) continue;
    let found;
    try { found = X.intersect(item.surface, F.surface, { chord: Math.min(X.CHORD_REL * Math.max(P.W.size, F.patch.W.size), t * 0.1) }); } catch (e) {
      if (!(e instanceof Refuse)) throw e;
      // a face that meets the surface at a corner or a point cannot be followed, and need not be: nothing passes through there
      if (!liesOn(P, F, join) && cannotCross(item.surface, F.surface)) continue;
      fail(liesOn(P, F, join) ? 'nurbs.err.trim_solid_on' : e.why === 'tangent' ? 'nurbs.err.trim_solid_touch' : 'nurbs.err.trim_solid_close', { name });
    }
    for (const line of found.curves) for (const part of atSeams(line, P, F.patch)) {
      for (const c of clip(part, [P, F.patch])) if (c.pts.length > 1 && long3(c.pts) > join) all.push(c);
    }
  }
  const kept = [];
  all.map((c) => ({ ...c, len: long3(c.pts) })).sort((x, y) => y.len - x.len).forEach((c) => {
    if (c.pts.every((q) => onBorder(P, q.a).d <= join)) return;
    if (!kept.some((d) => within(c, d, join / 2))) kept.push(c);
  });
  return kept;
}

/** The pieces on one face joined end to end into paths in its (u, v): [{ path, closed }]. */
function pathsOn(P, pieces, name, join) {
  const nodes = [], near = (x, y) => V.dist(x.p, y.p) <= join && !(P.W.cu && Math.abs(x.a[0] - y.a[0]) > P.du / 2) && !(P.W.cv && Math.abs(x.a[1] - y.a[1]) > P.dv / 2);
  const out = [], open = [];
  for (const c of pieces) {
    if (c.closed) { out.push({ path: c.pts.map((q) => q.a.slice()), closed: true }); continue; }
    const ends = [c.pts[0], c.pts[c.pts.length - 1]].map((q, e) => {
      let n = nodes.find((x) => near(x.q, q));
      if (!n) nodes.push(n = { q, ends: [] });
      n.ends.push({ c, e });
      return n;
    });
    c.node = ends; open.push(c);
  }
  if (nodes.some((n) => n.ends.length > 2)) fail('nurbs.err.trim_solid_close', { name });
  const used = new Set();
  const walk = (c, e) => {
    const start = c.node[e], path = [];
    for (;;) {
      used.add(c);
      const pts = e ? c.pts.slice().reverse() : c.pts;
      for (const q of pts.slice(path.length ? 1 : 0)) path.push(q.a.slice());
      const n = c.node[1 - e];
      if (n === start) return { path: path.slice(0, -1), closed: true };
      const next = n.ends.find((x) => !used.has(x.c));
      if (!next) return { path, closed: false };
      ({ c, e } = next);
    }
  };
  for (const n of nodes) if (n.ends.length === 1 && !used.has(n.ends[0].c)) out.push(walk(n.ends[0].c, n.ends[0].e));
  for (const c of open) if (!used.has(c)) out.push(walk(c, 0));
  // both ends of an open path must reach the face's border: a solid is closed, so a line that stops inside was not followed through
  for (const q of out) if (!q.closed) for (const end of [0, q.path.length - 1]) {
    const b = onBorder(P, q.path[end]);
    if (b.d > join) fail('nurbs.err.trim_solid_close', { name });
    q.path[end] = b.uv;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ the regions the lines part a face into

const signedArea = (L) => L.reduce((n, p, i) => { const q = L[(i + 1) % L.length]; return n + (p[0] * q[1] - q[0] * p[1]); }, 0) / 2;

/**
 * The regions of a face: its outline, its holes and the paths, taken as one drawing in (u, v) and walked face by face.
 * → [{ outer, holes, plain }] (plain: the outline alone bounds it on the outside, no line does)
 */
function regionsOf(P, paths, name) {
  const bad = () => fail('nurbs.err.trim_solid_close', { name });
  const rings = [P.outer, ...P.holes].map((L) => ({ pts: L, at: [] }));
  const open = paths.filter((q) => !q.closed);
  // where each path end sits on a ring, as segment + fraction
  const ends = open.map((q) => [q.path[0], q.path[q.path.length - 1]].map((p) => {
    let best = null;
    rings.forEach((r, k) => { const h = loopDist(P, r.pts, p); if (!best || h.d < best.d) best = { k, d: h.d, s: h.i + h.t }; });
    if (best.d > 1e-5) bad();
    const r = rings[best.k], n = r.pts.length;
    let s = Math.abs(best.s - Math.round(best.s)) < 1e-7 ? Math.round(best.s) % n : best.s;
    let node = r.at.find((x) => Math.abs(x.s - s) < 1e-7);
    if (!node) {
      const i = Math.floor(s), a = r.pts[i % n], b = r.pts[(i + 1) % n], f = s - i;
      r.at.push(node = { s, p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] });
    }
    return node;
  }));
  const edges = [];   // { from, to, pts, line }
  const loose = [];   // rings and closed paths nothing runs into
  for (const r of rings) {
    if (!r.at.length) { loose.push({ pts: r.pts, line: false }); continue; }
    r.at.sort((x, y) => x.s - y.s);
    const n = r.pts.length;
    r.at.forEach((x, i) => {
      const y = r.at[(i + 1) % r.at.length], upto = y.s > x.s ? y.s : y.s + n, pts = [x.p];
      for (let k = Math.floor(x.s) + 1; k < upto; k++) pts.push(r.pts[k % n]);
      pts.push(y.p);
      edges.push({ from: x, to: y, pts, line: false });
    });
  }
  open.forEach((q, i) => {
    const [x, y] = ends[i];
    edges.push({ from: x, to: y, pts: [x.p, ...q.path.slice(1, -1), y.p], line: true });
  });
  for (const q of paths) if (q.closed) loose.push({ pts: q.path, line: true });

  // half edges leaving each node, by the angle they leave it at (in the unit square, so both directions weigh alike)
  const out = new Map(), half = [];
  const leave = (from, pts) => {
    const q = pts.find((p, i) => i && Math.hypot((p[0] - pts[0][0]) / P.du, (p[1] - pts[0][1]) / P.dv) > 1e-9) || pts[pts.length - 1];
    return Math.atan2((q[1] - pts[0][1]) / P.dv, (q[0] - pts[0][0]) / P.du);
  };
  edges.forEach((e, k) => {
    for (const back of [false, true]) {
      const pts = back ? e.pts.slice().reverse() : e.pts, h = { k, back, from: back ? e.to : e.from, to: back ? e.from : e.to, pts, line: e.line };
      h.angle = leave(h.from, pts);
      half.push(h);
      if (!out.has(h.from)) out.set(h.from, []);
      out.get(h.from).push(h);
    }
  });
  for (const list of out.values()) list.sort((x, y) => x.angle - y.angle);
  half.forEach((h, i) => { h.twin = half[i ^ 1]; });
  // which nodes hang together
  const group = new Map(), find = (n) => { while (group.has(n) && group.get(n) !== n) n = group.get(n); return n; };
  for (const e of edges) { if (!group.has(e.from)) group.set(e.from, e.from); if (!group.has(e.to)) group.set(e.to, e.to); group.set(find(e.from), find(e.to)); }

  const faces = [], hulls = [], done = new Set();
  for (const start of half) {
    if (done.has(start)) continue;
    const pts = [], seen = new Set();
    let h = start, line = false;
    do {
      if (done.has(h) || seen.has(h.k)) bad();   // a line with the same region on both its sides parts nothing
      done.add(h); seen.add(h.k);
      pts.push(...h.pts.slice(0, -1));
      line ||= h.line;
      const list = out.get(h.to);
      h = list[(list.indexOf(h.twin) + list.length - 1) % list.length];
    } while (h !== start);
    const area = signedArea(pts), comp = find(start.from);
    if (area > 0) faces.push({ pts, area, comp, line }); else hulls.push({ pts: pts.slice().reverse(), area: -area, comp, line });
  }
  loose.forEach((r, i) => {
    const pts = signedArea(r.pts) < 0 ? r.pts.slice().reverse() : r.pts, area = signedArea(pts), comp = 'loose' + i;
    faces.push({ pts, area, comp, line: r.line });
    hulls.push({ pts, area, comp, line: r.line });
  });
  for (const f of faces) f.holes = [];
  // the outside of each separate part of the drawing is a hole in the smallest region of another part that holds it
  for (const h of hulls) {
    const p = h.pts[0];
    let best = null;
    for (const f of faces) if (f.comp !== h.comp && f.area > h.area && (!best || f.area < best.area) && inPoly(f.pts, p[0], p[1])) best = f;
    if (best) best.holes.push(h.pts);
  }
  return faces.map((f) => ({ outer: f.pts, holes: f.holes, plain: !f.line }));
}

// ------------------------------------------------------------------------------------------------ inside or outside

/** Up to `most` points of a region, spread over it: (u, v) pairs. */
function inRegion(P, R, grid, most) {
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const p of R.outer) for (const k of [0, 1]) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  const holds = (p) => inPoly(R.outer, p[0], p[1]) && !R.holes.some((h) => inPoly(h, p[0], p[1]));
  const all = [];
  for (let i = 0; i < grid; i++) for (let j = 0; j < grid; j++) {
    const p = [lo[0] + (hi[0] - lo[0]) * (i + 0.5) / grid, lo[1] + (hi[1] - lo[1]) * (j + 0.5) / grid];
    if (holds(p)) all.push(p);
  }
  // beside the border: what a thin region, or a ring, has no grid point in, and where a missed line would show
  const beside = [];
  for (const L of [R.outer, ...R.holes]) {
    const step = Math.max(1, Math.floor(L.length / 16));
    for (let i = 0; i < L.length; i += step) {
      const a = L[i], b = L[(i + 1) % L.length], dx = (b[0] - a[0]) / P.du, dy = (b[1] - a[1]) / P.dv, l = Math.hypot(dx, dy);
      if (!(l > 0)) continue;
      for (const off of [1e-2, 1e-3, 1e-5]) {
        const p = [1, -1].map((s) => [(a[0] + b[0]) / 2 - s * (dy / l) * off * P.du, (a[1] + b[1]) / 2 + s * (dx / l) * off * P.dv]).find(holds);
        if (p) { beside.push(p); break; }
      }
    }
  }
  const few = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]));
  return [...few(all, most), ...few(beside, 64)];
}

/** The solid's closed mesh ready to be asked: is a point inside, and how far is it from the faces? `solid` = its exact faces. */
function bodyOf(mesh, solid) {
  const { positions: q, indices: ix } = mesh, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], tris = [];
  for (let i = 0; i < q.length; i++) { lo[i % 3] = Math.min(lo[i % 3], q[i]); hi[i % 3] = Math.max(hi[i % 3], q[i]); }
  for (let i = 0; i < ix.length; i += 3) tris.push([0, 1, 2].map((k) => [q[ix[i + k] * 3], q[ix[i + k] * 3 + 1], q[ix[i + k] * 3 + 2]]));
  const boxes = tris.map(([a, b, c]) => [0, 1, 2].flatMap((k) => [Math.min(a[k], b[k], c[k]), Math.max(a[k], b[k], c[k])]));
  let last = 0;   // the triangle nearest the point asked before: the next point is usually near it too, so it is tried first
  const dist = (p) => {
    let best = Infinity, at = last;
    for (let j = -1; j < tris.length; j++) {
      // a triangle whose box, or whose plane, is no nearer than the best so far has nothing to add
      const i = j < 0 ? last : j, x = boxes[i];
      const dx = Math.max(x[0] - p[0], 0, p[0] - x[1]), dy = Math.max(x[2] - p[1], 0, p[1] - x[3]), dz = Math.max(x[4] - p[2], 0, p[2] - x[5]);
      if (dx * dx + dy * dy + dz * dz >= best * best) continue;
      const [a, b, c] = tris[i];
      const ab = V.sub(b, a), ac = V.sub(c, a), n = V.cross(ab, ac), nn = V.dot(n, n);
      // over the triangle: the distance to its plane. A sliver's normal is rounding noise, so it is measured by its edges alone
      if (nn > 1e-16 * V.dot(ab, ab) * V.dot(ac, ac)) {
        const ap = V.sub(p, a), off = Math.abs(V.dot(ap, n)) / Math.sqrt(nn);
        if (off >= best) continue;
        const v = V.dot(V.cross(ap, ac), n) / nn, w = V.dot(V.cross(ab, ap), n) / nn;
        if (v >= 0 && w >= 0 && v + w <= 1) { best = off; at = i; continue; }
      }
      const d = Math.min(segDist(p, a, b), segDist(p, b, c), segDist(p, c, a));
      if (d < best) { best = d; at = i; }
    }
    last = at;
    return best;
  };
  // the winding number: the solid angles of all the triangles as seen from p, a full turn inside, none outside
  const inside = (p) => {
    if ([0, 1, 2].some((k) => p[k] < lo[k] || p[k] > hi[k])) return false;
    let sum = 0;
    for (const t of tris) {
      const [a, b, c] = t.map((x) => V.sub(x, p)), la = V.len(a), lb = V.len(b), lc = V.len(c);
      sum += 2 * Math.atan2(V.dot(a, V.cross(b, c)), la * lb * lc + V.dot(a, b) * lc + V.dot(b, c) * la + V.dot(c, a) * lb);
    }
    return Math.abs(sum) > 2 * Math.PI;
  };
  // +1 when a face's own normal points out of the solid, told by the largest triangle the outward mesh has on it
  const signs = [];
  const sign = (i) => {
    if (signs[i]) return signs[i];
    let best = null, size = 0;
    for (let k = 0; k < tris.length; k++) {
      if (mesh.triFace[k] !== i) continue;
      const [a, b, c] = tris[k], n = V.cross(V.sub(b, a), V.sub(c, a)), l = V.len(n);
      if (l > size) { size = l; best = { n, p: V.mul(V.add(V.add(a, b), c), 1 / 3) }; }
    }
    if (!best) return (signs[i] = 1);
    const r = S.closestPoint(solid[i].surface, best.p);
    return (signs[i] = V.dot(best.n, S.normal(solid[i].surface, r.u, r.v)) < 0 ? -1 : 1);
  };
  // for a point within `reach` of the faces: true inside, false outside, null on a face
  const exact = (p, reach) => {
    const found = [];
    solid.forEach((F, i) => {
      if ([0, 1, 2].some((k) => p[k] < F.box.lo[k] - reach || p[k] > F.box.hi[k] + reach)) return;
      const r = S.closestPoint(F.surface, p);
      if (r.d <= reach && shown(F.patch, [r.u, r.v])) found.push({ i, r });
    });
    if (!found.length) return null;
    const d = Math.min(...found.map((f) => f.r.d));
    if (!(d > ON)) return null;
    let lean = 0;   // at an edge two faces are as near: the one the point is most squarely off says which side
    for (const { i, r } of found) {
      if (r.d > d + 1e-6) continue;
      const x = sign(i) * V.dot(V.sub(p, S.point(solid[i].surface, r.u, r.v)), S.normal(solid[i].surface, r.u, r.v)) / r.d;
      if (Math.abs(x) > Math.abs(lean)) lean = x;
    }
    return lean ? lean < 0 : null;
  };
  return { dist, inside, exact };
}

/** true = the region is inside the solid. Every point of it that stands clear of the faces must say the same. */
function sideOf(P, R, body, clear, name) {
  let side = null, close = [];
  const vote = (here) => { if (here === null) return; if (side === null) side = here; else if (side !== here) fail('nurbs.err.trim_solid_close', { name }); };
  for (const [grid, most] of [[12, 24], [64, 400]]) {
    close = [];
    for (const uv of inRegion(P, R, grid, most)) {
      const p = S.point(P.s, uv[0], uv[1]), d = body.dist(p);
      if (d > clear) vote(body.inside(p)); else close.push({ p, d });
    }
    if (side !== null) return side;
  }
  // the region stays near the faces all over (a thin solid, a small gap): the exact faces decide, not the mesh
  let votes = 0;
  for (const { p } of close.sort((x, y) => y.d - x.d)) {   // until 32 of them have said: a point on a face says nothing
    const here = body.exact(p, 2 * clear);
    vote(here);
    if (here !== null && ++votes >= 32) break;
  }
  return side !== null ? side : fail('nurbs.err.trim_solid_on', { name });
}

// ------------------------------------------------------------------------------------------------ the trim

export function trimBySolid(faces, solidFaces, mesh, { keep = 'inside', tol = 0.01, join = 0, meshTol = 0.05 } = {}) {
  const t = tol > 0 && tol < Infinity ? Math.min(tol, 1) : 0.01, near = Math.max(JOIN, Math.min(join, 2 * JOIN) * 1.01), want = keep !== 'outside';
  const solid = solidFaces.map((f) => ({ surface: f.surface, box: boxOf(f.surface), patch: patch(f.surface, f.trim, 'b', 2) }));
  const body = bodyOf(mesh, solid);
  let length = 0, lines = 0, area = 0;
  // everything is worked out before anything is returned: a refusal leaves every surface as it was
  const out = faces.map((item, face) => {
    const P = patch(item.surface, item.trim, 'a', 1), name = nameOf(faces, face);
    const pieces = piecesOn(P, item, solid, name, near, t);
    length += pieces.reduce((n, c) => n + c.len, 0);
    const paths = pathsOn(P, pieces, name, near).map((q) => ({ ...q, path: thin(P, q.path, q.closed, t * 0.05, Math.max(16, TR.MAX_LOOP_POINTS - (q.closed ? 0 : P.outer.length + 2))) }));
    lines += paths.length;
    const regions = regionsOf(P, paths, name).filter((R) => {   // the holes of the face are walked round too: they are not regions of it
      const p = inRegion(P, R, 12, 8)[0];
      return p && shown(P, p);
    });
    if (!regions.length) fail('nurbs.err.trim_solid_close', { name });
    const stay = regions.filter((R) => sideOf(P, R, body, 3 * meshTol, name) === want);
    const whole = stay.length === regions.length;
    let trims;
    try {
      trims = whole ? [item.trim || null] : stay.map((R) => trimOf(P, R.plain && !P.trim?.outer ? { ...R, outer: P.rect } : R, 1));
    } catch (e) {   // a region that will not do as a trim: said in this command's own words
      if (String(e.code).startsWith('nurbs.err.trim_')) fail('nurbs.err.trim_solid_close', { name });
      throw e;
    }
    area += trims.reduce((n, tr) => n + TR.area(item.surface, tr, { tol: 0.005, hair: 1e-10 }), 0);
    return { face, trims, same: whole };
  });
  return { faces: out, report: { length, lines, area } };
}
