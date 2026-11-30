/* SPDX-License-Identifier: Apache-2.0 */
/**
 * loopcut.js — Loop cut for the push/pull modeler (0.12 DC.118). DOM-free; the tool is loopcut-tool.js.
 *
 * A loop cut adds a real band of edges across a RING of four-sided faces: pick an edge, and the cut runs through the
 * faces on either side of it, then on through each next face by the edge opposite (the way a quad strip runs), until
 * it meets a face with more or fewer than four sides (a cap), an edge with other than two faces, or comes round to
 * where it began. Every ring edge gets a corner at the same ratio along it, and every ring face is split into
 * strips between the matching corners. The new edges are hard edges, so the bands they bound can be picked, pushed
 * and pulled. A pulled cylinder's sides are such a ring: its upright edges are the ring edges.
 *
 *   ringOf(def, eid) → {edges: [{p, q}], faces: [fid], closed}   p→q the same way on every ring edge (p on one rail,
 *                      q on the other); `edges[0]` is no particular one: use `start` for the picked edge's index
 *   fractionsFor(cuts, t) → [t…]   one cut at t (0.5 default), or `cuts` equal parts of the edge
 *   loopPlan(def, eid, {cuts, t}) → {lines: [{a, b}] (local coordinates, one per face per cut), ring, ts}
 *   loopCut(def, eid, {cuts, t}) → {verts, edges (the new cross edges, in order), faces (every face of the ring, new ones too)}
 *
 * t runs from the first end (e.a) of the picked edge to its second. A mesh object is edited in the Mesh workspace
 * (its own loop cut); here it is refused. Faces with holes, or four-sided faces that are not convex, end the ring.
 */
import { EPS, add, sub, mul, dot, cross, dist } from './vec.js';
import { faceNormal, vAdd, eAdd, fAdd, edgeBetween, splitEdge } from './model.js';
import { t } from './i18n.js';

export const LOOP_MAX = 50;
/** Nothing is cut closer than this (m) to a corner. */
const TOO_CLOSE = 1e-6;

const ekey = (a, b) => (a < b ? a + ',' + b : b + ',' + a);

/** Edge → the faces that use it (key of the two ends). */
function facesByEdge(def) {
  const m = new Map();
  for (const [fid, f] of def.faces) for (const l of f.loops) for (let i = 0; i < l.length; i++) {
    const k = ekey(l[i], l[(i + 1) % l.length]);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(fid);
  }
  return m;
}

/** A face the ring can run through: one loop of four corners, convex (so a straight cut stays inside it). */
function isQuad(def, fid) {
  const f = def.faces.get(fid);
  if (!f || f.loops.length !== 1 || f.loops[0].length !== 4) return false;
  const P = f.loops[0].map((v) => def.verts.get(v));
  const n = faceNormal(def, f);
  for (let i = 0; i < 4; i++) {
    if (dot(cross(sub(P[(i + 1) % 4], P[i]), sub(P[(i + 2) % 4], P[(i + 1) % 4])), n) <= 0) return false;
  }
  return true;
}

/**
 * Through the quad `fid`, entering by the edge p–q: the opposite edge s–r (s next to p, r next to q), and which way
 * round the face runs (`fwd` = p, q, r, s in loop order).
 */
function across(def, fid, p, q) {
  const L = def.faces.get(fid).loops[0];
  const ip = L.indexOf(p), iq = L.indexOf(q);
  if (ip < 0 || iq < 0) return null;
  if ((ip + 1) % 4 === iq) return { s: L[(ip + 3) % 4], r: L[(iq + 1) % 4], fwd: true };
  if ((iq + 1) % 4 === ip) return { s: L[(ip + 1) % 4], r: L[(iq + 3) % 4], fwd: false };
  return null;
}

/** The ring through edge `eid`. Empty (`faces` = []) when no four-sided face lies beside it. */
export function ringOf(def, eid) {
  const e = def.edges.get(eid);
  if (!e || def.mesh) return { edges: [], faces: [], steps: [], closed: false, start: 0 };
  const byEdge = facesByEdge(def);
  const here = (byEdge.get(ekey(e.a, e.b)) || []).filter((f, i, a) => a.indexOf(f) === i && isQuad(def, f)).slice(0, 2);
  const out = { edges: [{ p: e.a, q: e.b }], faces: [], steps: [], closed: false, start: 0 };
  if (!here.length) return out;
  const seen = new Set();
  const walk = (face0, p0, q0) => {
    const edges = [], steps = [];
    let face = face0, p = p0, q = q0;
    for (let guard = 0; guard < 1e6; guard++) {
      if (seen.has(face)) return { edges, steps, closed: false };
      const x = across(def, face, p, q);
      if (!x) break;
      seen.add(face);
      steps.push({ face, p, q, s: x.s, r: x.r, fwd: x.fwd });
      const k = ekey(x.s, x.r);
      if (k === ekey(e.a, e.b)) return { edges, steps, closed: true };
      edges.push({ p: x.s, q: x.r });
      const next = (byEdge.get(k) || []).filter((f, i, a) => a.indexOf(f) === i && f !== face);
      if (next.length !== 1 || !isQuad(def, next[0])) break;
      face = next[0]; p = x.s; q = x.r;
    }
    return { edges, steps, closed: false };
  };
  const fwd = walk(here[0], e.a, e.b);
  const back = here[1] ? walk(here[1], e.a, e.b) : { edges: [], steps: [], closed: false };
  if (fwd.closed || back.closed) {
    // round the whole way: one walk covered it (the other found its first face already used)
    const w = fwd.closed ? fwd : back;
    out.edges = [{ p: e.a, q: e.b }, ...w.edges];
    out.steps = w.steps; out.closed = true;
  } else {
    out.edges = [...back.edges.slice().reverse(), { p: e.a, q: e.b }, ...fwd.edges];
    out.start = back.edges.length;
    out.steps = [...back.steps.slice().reverse(), ...fwd.steps];
  }
  out.faces = out.steps.map((s) => s.face);
  return out;
}

/** The cut places along an edge, from its first end: one at `t` (0.5 when not given), or `cuts` equal parts. */
export function fractionsFor(cuts = 1, tt = null) {
  const n = Math.max(1, Math.min(LOOP_MAX, Math.round(cuts) || 1));
  if (n === 1) return [tt === null || tt === undefined ? 0.5 : tt];
  return Array.from({ length: n }, (_, i) => (i + 1) / (n + 1));
}

function check(def, ring, ts) {
  if (def.mesh) throw new Error(t('m3d.model.loop_mesh'));
  if (!ring.faces.length) throw new Error(t('m3d.model.loop_none'));
  if (!ts.length || ts.some((x) => !(x > 0 && x < 1) || !Number.isFinite(x))) throw new Error(t('m3d.model.loop_place'));
  for (const s of ring.edges) {
    const A = def.verts.get(s.p), B = def.verts.get(s.q), L = dist(A, B);
    if (!(ts[0] * L > TOO_CLOSE && (1 - ts[ts.length - 1]) * L > TOO_CLOSE)) throw new Error(t('m3d.model.loop_place'));
  }
}

/** Where the cut would go, without changing anything: {lines: [{a, b}], ring, ts}. */
export function loopPlan(def, eid, { cuts = 1, t: tt = null } = {}) {
  const ring = ringOf(def, eid), ts = fractionsFor(cuts, tt);
  check(def, ring, ts);
  const at = (A, B, x) => add(A, mul(sub(B, A), x));
  const lines = [];
  for (const st of ring.steps) {
    const P = def.verts.get(st.p), Q = def.verts.get(st.q), S = def.verts.get(st.s), R = def.verts.get(st.r);
    for (const x of ts) lines.push({ a: at(P, Q, x), b: at(S, R, x) });
  }
  return { lines, ring, ts };
}

/**
 * Cut. One definition change: the caller wraps it in model.change (one undo step). → {verts (the corners added), edges
 * (the cross edges added, in ring order), faces (every face of the ring)}.
 */
export function loopCut(def, eid, { cuts = 1, t: tt = null } = {}) {
  const ring = ringOf(def, eid), ts = fractionsFor(cuts, tt);
  check(def, ring, ts);
  // 1. a corner at each place on every ring edge; the edge is split, every face using it gets the corners in its loop
  const chain = new Map();            // edge key → [p, v1 … vn, q] (p→q as the ring runs)
  const made = [];
  for (const s of ring.edges) {
    const A = def.verts.get(s.p), B = def.verts.get(s.q), vs = [s.p];
    let cur = s.p;
    for (const x of ts) {
      const v = vAdd(def, add(A, mul(sub(B, A), x)));
      const id = edgeBetween(def, cur, s.q);
      if (id === null) throw new Error(t('m3d.model.loop_gone'));
      splitEdge(def, id, v);
      vs.push(v); made.push(v); cur = v;
    }
    vs.push(s.q);
    chain.set(ekey(s.p, s.q), vs);
  }
  // 2. each ring face becomes strips between the matching corners of its two ring edges, wound as the face was
  const faces = [], edges = [];
  for (const st of ring.steps) {
    const cin = chain.get(ekey(st.p, st.q)), cout = chain.get(ekey(st.s, st.r));
    const f = def.faces.get(st.face);
    const strips = [];
    for (let k = 0; k < cin.length - 1; k++) strips.push(st.fwd ? [cin[k], cin[k + 1], cout[k + 1], cout[k]] : [cin[k], cout[k], cout[k + 1], cin[k + 1]]);
    f.loops = [strips[0]];
    faces.push(st.face);
    for (let k = 1; k < strips.length; k++) {
      const nid = freshFace(def, f, strips[k]);
      faces.push(nid);
    }
    for (let k = 1; k < cin.length - 1; k++) { const id = eAdd(def, cin[k], cout[k]); if (id !== null && !edges.includes(id)) edges.push(id); }
  }
  return { verts: made, edges, faces };
}

/** A copy of face `f` (colour, hidden, whatever else it carries) with a new loop. */
function freshFace(def, f, loop) {
  const id = fAdd(def, [loop], f.color, undefined, f.hidden);   // gives it an id from the definition's counter and makes its edges
  def.faces.set(id, { ...f, loops: [loop] });
  return id;
}

/** The ratio along edge A→B nearest to a view ray (the pointer), 0…1 clamped. */
export function ratioAtRay(A, B, ray) {
  const u = sub(B, A), w = sub(A, ray.o), d = ray.d;
  const a = dot(u, u), b = dot(u, d), c = dot(d, d), dd = dot(u, w), e = dot(d, w);
  const den = a * c - b * b;
  if (Math.abs(den) < 1e-18) return 0.5;
  // minimise |A + s·u − (O + r·d)|: s = (b·e − c·dd)/(den) with w = A − O
  const s = (b * e - c * dd) / den;
  return Math.max(0, Math.min(1, s));
}

export { EPS };
