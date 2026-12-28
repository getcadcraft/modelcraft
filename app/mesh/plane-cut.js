/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/plane-cut.js — cut a mesh through by a plane (MW.1703), DOM-free. The plane is {p, n} in the mesh's own space;
 * side A is where n points, side B the other.
 *
 *   planeStatus(mesh, plane, faces?) → 'ok' | 'touch' (nothing on one side, something on the plane) | 'miss'
 *   planeCut(mesh, plane, opts)      → cuts in place (inside an edit): {status, keep, capFaces, kept (faces), rim (edges), capped, open, removed}
 *   planeCutBoth(mesh, plane, opts)  → {a, b (as planeCut), other: a new Mesh holding side B}; `mesh` keeps side A
 *   planeSection(mesh, plane, faces?) → {status, removed: Mesh} the part a cut keeping `keep` would take away (for a preview)
 * opts: {keep: 'a' | 'b', cap: true | false, faces: [face] | null (all)}
 *
 * A face the plane crosses is split along it, into as many pieces as the crossing needs, so no face of the cut ones
 * straddles the plane afterwards. A point within the tolerance of the plane counts as on it. A face lying in the plane
 * belongs to the side its normal faces away from. The cut is closed with flat faces: one n-gon for a plain outline,
 * triangles where the outline has holes in it (mesh faces have none).
 */
import { Mesh, MeshError, FL_SHARP, FL_SEAM } from '../mesh.js';
import { earcut } from '../earcut.js';
import { newVert } from './ops.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };
const P3 = (m, v) => [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]];

const liveFaces = (m, faces) => {
  const out = [];
  if (faces) { for (const f of faces) if (!m.faceDead(f)) out.push(f); return [...new Set(out)]; }
  for (let f = 0; f < m.nf; f++) if (!m.faceDead(f)) out.push(f);
  return out;
};

/** The tolerance for "on the plane": a ten-millionth of the mesh's size. */
export function tolerance(m) {
  const bb = m.bounds();
  const size = bb ? Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]) : 0;
  return Math.max(1e-10, size * 1e-7);
}

/** Signed distance per vertex slot, exactly 0 within the tolerance. */
function distances(m, plane) {
  const n = unit(plane.n), d0 = dot(n, plane.p), tol = tolerance(m), P = m.P, d = new Float64Array(m.nv);
  for (let v = 0; v < m.nv; v++) {
    const x = P[v * 3] * n[0] + P[v * 3 + 1] * n[1] + P[v * 3 + 2] * n[2] - d0;
    d[v] = Math.abs(x) <= tol ? 0 : x;
  }
  return { n, d0, tol, d };
}

export function planeStatus(m, plane, faces = null) {
  const { d } = distances(m, plane), cs = [];
  let plus = false, minus = false, on = false;
  for (const f of liveFaces(m, faces)) for (const h of m.faceCorners(f, cs)) {
    const x = d[m.hV[h]];
    if (x > 0) plus = true; else if (x < 0) minus = true; else on = true;
  }
  return plus && minus ? 'ok' : on ? 'touch' : 'miss';
}

/**
 * The pieces of one polygon cut by the plane. `pts`: [{v, c (corner source), p, s: -1 | 0 | 1}] with a point on every
 * crossed edge already in. N the face normal, n the plane's. → [[point…], …], or null when the outline cannot be paired
 * (a face folded over itself): the caller then takes its triangles one by one.
 */
function splitPolygon(pts, N, n) {
  const k = pts.length;
  if (!pts.some((q) => q.s > 0) || !pts.some((q) => q.s < 0)) return [pts];
  let along = unit(cross(n, N));
  // a face with no area has no normal: any line in the plane will do
  if (!(Math.hypot(along[0], along[1], along[2]) > 0)) along = unit(cross(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const u = pts.map((q) => dot(q.p, along));
  // the side of each edge i → i+1; an edge lying in the plane goes with the side it bounds
  const side = pts.map((q, i) => { const j = (i + 1) % k, s = q.s || pts[j].s; return s || (u[j] > u[i] ? 1 : -1); });
  const out = [];
  for (const sd of [1, -1]) {
    const U = (i) => sd * u[i];
    // does a chain end at vertex i? where the side changes, and where the outline only touches the plane from this side
    // with the face on the far side of it (a notch reaching down to the line)
    const breaks = (i) => {
      const a = (i + k - 1) % k;
      if (side[a] !== side[i]) return true;
      if (pts[i].s) return false;
      const b = (i + 1) % k;
      if (pts[a].s !== sd || pts[b].s !== sd) return false;
      return dot(cross(sub(pts[i].p, pts[a].p), sub(pts[b].p, pts[i].p)), N) < 0;
    };
    const chains = [];
    for (let i = 0; i < k; i++) {
      if (side[i] !== sd || !breaks(i)) continue;
      const list = [i];
      let j = (i + 1) % k;
      for (let g = 0; g < k; g++) { list.push(j); if (side[j] !== sd || breaks(j)) break; j = (j + 1) % k; }
      chains.push(list);
    }
    if (!chains.length) continue;
    // points on the plane along the line, for the closing runs between two chains
    const onLine = [];
    for (let i = 0; i < k; i++) if (!pts[i].s) onLine.push(i);
    onLine.sort((a, b) => U(a) - U(b));
    const starts = chains.map((c, i) => [U(c[0]), i]).sort((a, b) => a[0] - b[0]);
    const used = new Uint8Array(chains.length);
    for (let c0 = 0; c0 < chains.length; c0++) {
      if (used[c0]) continue;
      const poly = [];
      let c = c0;
      for (let g = 0; g <= chains.length; g++) {
        used[c] = 1;
        const list = chains[c], end = list[list.length - 1];
        for (const i of list) poly.push(i);
        const next = starts.find(([x]) => x > U(end));
        if (!next) return null;
        const to = chains[next[1]][0];
        for (const i of onLine) if (i !== end && i !== to && U(i) > U(end) && U(i) < U(to)) poly.push(i);
        if (next[1] === c0) break;
        if (used[next[1]]) return null;
        c = next[1];
      }
      if (poly.length >= 3 && new Set(poly).size === poly.length) out.push(poly.map((i) => pts[i]));
      else if (poly.length >= 3) return null;
    }
  }
  return out.length ? out : null;
}

/** Split every face of `faces` the plane crosses (their neighbours only gain the new points). → {made: Map new face → source set, faces}. */
function splitFaces(m, faces, plane) {
  const { n, d } = distances(m, plane), cs = [];
  const sideOf = (v) => (v < d.length ? Math.sign(d[v]) : 0);   // new points are on the plane
  const cut = new Map();   // canonical edge → {v, t along it from hV, flags, layers}
  const edgeLayers = [...m.attrs.values()].filter((L) => L.domain === 'edge');
  const vertLayers = [...m.attrs.values()].filter((L) => L.domain === 'vertex');
  for (const f of faces) for (const h of m.faceCorners(f, cs)) {
    const k = m.edgeOf(h);
    if (cut.has(k)) continue;
    const a = m.hV[k], b = m.head(k), da = d[a], db = d[b];
    if (!((da > 0 && db < 0) || (da < 0 && db > 0))) continue;
    const t = da / (da - db), A = P3(m, a), B = P3(m, b);
    const v = newVert(m, [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t], a);
    for (const L of vertLayers) {
      if (L.type !== 'f32' || /^(joints|weights)$/.test(L.name)) continue;
      m.setAttr(L.name, v, Array.from({ length: L.size }, (_, q) => L.col.a[a * L.size + q] * (1 - t) + L.col.a[b * L.size + q] * t));
    }
    cut.set(k, { v, a, b, t, flags: m.hFl[k] & (FL_SHARP | FL_SEAM), layers: edgeLayers.map((L) => Array.from({ length: L.size }, (_, q) => L.col.a[k * L.size + q])) });
  }
  const chosen = new Set(faces), touched = new Set();
  for (const f of faces) if (m.faceCorners(f, cs).some((h) => sideOf(m.hV[h]) > 0) && cs.some((h) => sideOf(m.hV[h]) < 0)) touched.add(f);
  for (const k of cut.keys()) { touched.add(m.hF[k]); const t = m.hTw[k]; if (t >= 0) touched.add(m.hF[t]); }
  const adds = [], from = [];
  const corner = (q) => q.c;
  for (const f of touched) {
    const pts = [];
    for (const h of m.faceCorners(f, [])) {
      const v = m.hV[h];
      pts.push({ v, c: h, p: P3(m, v), s: sideOf(v) });
      const e = cut.get(m.edgeOf(h));
      if (e) {
        const t = e.a === v ? e.t : 1 - e.t;
        pts.push({ v: e.v, c: [[h, 1 - t], [m.hNx[h], t]], p: P3(m, e.v), s: 0 });
      }
    }
    let polys = [pts];
    if (chosen.has(f)) {
      polys = splitPolygon(pts, unit(m.faceNormalRaw(f)), n);
      if (!polys) throw new MeshError('cut_face');
    }
    for (const poly of polys) { adds.push({ verts: poly.map((q) => q.v), mat: m.fMat[f], from: f, corners: poly.map(corner) }); from.push(f); }
  }
  const r = touched.size ? m.replaceFaces([...touched], adds) : { faces: [] };
  // the two halves of a cut edge keep its sharp and seam marks and its edge values
  for (const e of cut.values()) for (const [a, b] of [[e.a, e.v], [e.v, e.b]]) {
    let h = m.findHe(a, b);
    if (h < 0) h = m.findHe(b, a);
    if (h < 0) continue;
    if (e.flags) m.setEdgeFlag(h, e.flags, true);
    edgeLayers.forEach((L, i) => { if (e.layers[i].some((x) => x)) m.setAttr(L.name, h, e.layers[i]); });
  }
  const out = new Set(faces);
  for (const f of touched) out.delete(f);
  r.faces.forEach((g, i) => { if (chosen.has(from[i])) out.add(g); });
  return [...out];
}
/** The side a face is on: 1 (A), -1 (B). A face in the plane goes with the side its normal faces away from. */
function faceSide(m, f, D, cs) {
  let far = 0;
  for (const h of m.faceCorners(f, cs)) { const x = D.d[m.hV[h]]; if (Math.abs(x) > Math.abs(far)) far = x; }
  if (far) return Math.sign(far);
  return dot(m.faceNormalRaw(f), D.n) > 0 ? -1 : 1;
}

export function planeCut(m, plane, { keep = 'a', cap = true, faces = null } = {}) {
  const status = planeStatus(m, plane, faces);
  const none = { status, keep, capFaces: [], kept: [], rim: [], capped: 0, open: 0, removed: 0 };
  if (status !== 'ok') return none;
  const chosen = splitFaces(m, liveFaces(m, faces), plane);
  const D = distances(m, plane), cs = [], sd = keep === 'b' ? -1 : 1;
  const gone = new Set(chosen.filter((f) => faceSide(m, f, D, cs) !== sd));
  // the outline: edges in the plane of the faces that stay, whose neighbour goes
  const rim = new Set();
  for (const f of gone) for (const h of m.faceCorners(f, cs)) {
    const t = m.hTw[h];
    if (t >= 0 && !gone.has(m.hF[t]) && !D.d[m.hV[h]] && !D.d[m.head(h)]) rim.add(t);
  }
  // loose points on the side that goes
  const loose = [];
  if (!faces) for (let v = 0; v < m.nv; v++) if (!m.vertDead(v) && m.vHe[v] < 0 && D.d[v] * sd < 0) loose.push(v);
  m.removeFaces([...gone]);
  for (const v of loose) m.setVertFlag(v, 1, true);
  if (cap) for (const h of rim) m.setEdgeFlag(h, FL_SHARP, true);   // the rim of a closed cut is a hard edge
  const res = { ...none, removed: gone.size, kept: chosen.filter((f) => !gone.has(f)) };
  // chain the outline: round each end point's fan to the next open edge
  const next = new Map(), hasPrev = new Set();
  for (const h of rim) {
    let g = m.hNx[h];
    for (let i = 0; i < 1e6 && m.hTw[g] >= 0; i++) g = m.hNx[m.hTw[g]];
    if (rim.has(g)) { next.set(h, g); hasPrev.add(g); }
  }
  const seen = new Set(), loops = [];
  for (const h0 of rim) {
    if (hasPrev.has(h0)) continue;
    for (let h = h0; h !== undefined && !seen.has(h); h = next.get(h)) seen.add(h);
    res.open++;
  }
  for (const h0 of rim) {
    if (seen.has(h0)) continue;
    const loop = [];
    for (let h = h0; h !== undefined && !seen.has(h); h = next.get(h)) { seen.add(h); loop.push(h); }
    loops.push(loop);
  }
  res.rim = [...rim].map((h) => m.edgeOf(h));
  if (cap && loops.length) capLoops(m, loops, D.n.map((x) => -x * sd), res);
  return res;
}

/** Close the outline's loops with flat faces whose normal is N (away from the part kept). */
function capLoops(m, loops, N, res) {
  const ax = Math.abs(N[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], x = unit(cross(ax, N)), y = cross(N, x);
  const info = [];
  for (const loop of loops) {
    if (loop.length < 3) { res.open++; continue; }
    // the cap runs the outline the other way: its corner at head(h) copies the corner of the face there
    const rev = loop.slice().reverse();
    const pts = rev.map((h) => { const v = m.head(h), p = P3(m, v); return { v, c: m.hNx[h], h, u: dot(p, x), w: dot(p, y) }; });
    let area = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a.u * b.w - b.u * a.w; }
    info.push({ pts, area: area / 2, face: m.hF[loop[0]], holes: [] });
  }
  const outers = info.filter((l) => l.area > 0).sort((a, b) => a.area - b.area);
  const inside = (q, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.w > q.w) !== (b.w > q.w) && q.u < ((b.u - a.u) * (q.w - a.w)) / (b.w - a.w) + a.u) c = !c;
    }
    return c;
  };
  const tops = [...outers];
  for (const l of info) {
    if (l.area > 0) continue;
    const o = outers.find((o) => o.area > -l.area && inside(l.pts[0], o.pts));
    if (o) o.holes.push(l); else tops.push(l);
  }
  const custom = m.attrs.get('normal');
  const adds = [];
  for (const o of tops) {
    const mat = m.fMat[o.face], from = o.face;
    res.capped += 1 + o.holes.length;
    if (!o.holes.length) { adds.push({ verts: o.pts.map((q) => q.v), mat, from, corners: o.pts.map((q) => q.c) }); continue; }
    for (const t of holed(o)) adds.push({ verts: t.map((q) => q.v), mat, from, corners: t.map((q) => q.c) });
  }
  if (!adds.length) return;
  res.capFaces = m.replaceFaces([], adds).faces;
  // the rim stays a hard edge; custom normals on the cap look along N
  const cs = [];
  if (custom && custom.domain === 'corner') for (const f of res.capFaces) for (const h of m.faceCorners(f, cs)) m.setAttr('normal', h, N);
}
/** Triangles of an outline with holes, every outline point used. */
function holed(o) {
  const all = [...o.pts], at = [], flat = [];
  for (const h of o.holes) { at.push(all.length); all.push(...h.pts); }
  for (const q of all) flat.push(q.u, q.w);
  const ids = earcut(flat, at), tris = [];
  for (let i = 0; i + 2 < ids.length; i += 3) {
    const t = [all[ids[i]], all[ids[i + 1]], all[ids[i + 2]]];
    const s = (t[1].u - t[0].u) * (t[2].w - t[0].w) - (t[2].u - t[0].u) * (t[1].w - t[0].w);
    if (s < 0) t.reverse();
    tris.push(t);
  }
  // ear clipping leaves out a point that lies on a straight side: put it back, or the cap would not close
  const used = new Set();
  for (const t of tris) for (const q of t) used.add(q);
  for (const q of all) {
    if (used.has(q)) continue;
    let best = null;
    for (const t of tris) for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], ex = b.u - a.u, ey = b.w - a.w, l2 = ex * ex + ey * ey;
      if (!(l2 > 0)) continue;
      const s = ((q.u - a.u) * ex + (q.w - a.w) * ey) / l2;
      if (s <= 0 || s >= 1) continue;
      const d = Math.abs((q.u - a.u) * ey - (q.w - a.w) * ex) / Math.sqrt(l2);
      if (!best || d < best.d) best = { d, a, b };
    }
    if (!best) continue;
    const n = tris.length;
    for (let i = 0; i < n; i++) {
      const t = tris[i];
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3];
        if ((a === best.a && b === best.b) || (a === best.b && b === best.a)) { tris[i] = [a, q, c]; tris.push([q, b, c]); break; }
      }
    }
    used.add(q);
  }
  return tris;
}

/** A copy of the mesh with the faces of `faces` found again by their place in the file order. */
function copyWith(m, faces) {
  const other = Mesh.fromArrays(m.toArrays());
  if (!faces) return { other, faces: null };
  const at = new Map(liveFaces(m, null).map((f, i) => [f, i])), live = liveFaces(other, null);
  return { other, faces: faces.filter((f) => at.has(f)).map((f) => live[at.get(f)]) };
}

export function planeCutBoth(m, plane, { cap = true, faces = null } = {}) {
  const status = planeStatus(m, plane, faces);
  if (status !== 'ok') return { status, a: null, b: null, other: null };
  const copy = copyWith(m, faces);
  const b = planeCut(copy.other, plane, { keep: 'b', cap, faces: copy.faces });
  // with selected faces, side B's object holds only what side B kept of them; the rest of the mesh stays with side A
  if (faces) {
    const stay = new Set([...b.kept, ...b.capFaces]);
    copy.other.removeFaces(liveFaces(copy.other, null).filter((f) => !stay.has(f)));
  }
  const a = planeCut(m, plane, { keep: 'a', cap, faces });
  return { status, a, b, other: copy.other };
}

export function planeSection(m, plane, { keep = 'a', faces = null } = {}) {
  const status = planeStatus(m, plane, faces);
  if (status !== 'ok') return { status, removed: null };
  const copy = copyWith(m, faces);
  planeCut(copy.other, plane, { keep: keep === 'b' ? 'a' : 'b', cap: false, faces: copy.faces });
  return { status, removed: copy.other };
}
