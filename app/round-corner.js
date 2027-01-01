/* SPDX-License-Identifier: Apache-2.0 */
/**
 * round-corner.js — Round corner (MW.1533): round or chamfer picked edges of one closed solid, inside and outside. Our own
 * construction on the solid's own faces (holes kept), no DOM. Lengths in metres.
 *
 *   roundCorner(def, edgeIds, {size, chamfer = false, segments = 8, m = null})
 *     → {ok: true, verts: Map<key, [x,y,z]>, faces: [{loops, color, hidden, id?, kind}], soft: Set<'a|b'>, volume}
 *     | {ok: false, code: 'no-edges' | 'not-solid' | 'flat' | 'size' | 'failed', max?}
 *     `m` = the matrix that places `def` in the world: the size is measured there (a scaled copy gets the typed size), and the
 *     points come back in def's own coordinates. `max` (code 'size') = the largest size that fits, in metres.
 *   applyRound(def, result)        puts the result into the definition (inside the caller's model.change)
 *   edgeRun(def, eid, deg = 20)    the run of edges round a faceted rim that goes with one picked edge
 *
 * What is built. A round of radius r on an edge is the arc tangent to both faces: it leaves each face r / tan(φ/2) from
 * the edge (φ = the angle between the faces), the same on an outside and an inside edge. At a corner:
 *   one picked edge               the end face takes the arc; where a face beside the edge turns back there (an inside corner) the
 *                                 corner stays and the cut ends on a flat face through it, square to the edge where the walls are upright
 *   two picked, one sharp         the two rounds meet on the plane through the sharp edge
 *   three picked, all one kind    a ball patch: part of the sphere of radius r at the meeting point of the three round axes
 *   three picked, mixed           a torus patch (ring radius 2r, tube r) when the odd edge stands square to the face the
 *                                 other two share; it touches all three rounds along their ends
 *   anything else                 the hole left is closed with a fan of triangles
 * A chamfer takes `size` from the edge on each face; three of them close with one flat triangle.
 * A round or chamfer may use at most half of the face beside it (the other half stays for the edge opposite), so a size
 * that does not fit is refused with the largest that does; it is never cut down silently.
 */
import { add, sub, mul, dot, cross, len, norm, newell, apply, invert, det3 } from './vec.js';
import { fAdd, eAdd, vAdd, solidInfo } from './model.js';

const TOL = 1e-9;
const KEY = (a, b) => (String(a) < String(b) ? a + '|' + b : b + '|' + a);

/** The faces of a definition as directed edges: 'a>b' → face id. */
function directed(faces) {
  const out = new Map();
  for (const [fid, f] of faces) for (const l of f.loops) for (let i = 0; i < l.length; i++) out.set(l[i] + '>' + l[(i + 1) % l.length], fid);
  return out;
}

function slerp(u, v, t) {
  const c = Math.max(-1, Math.min(1, dot(u, v))), w = Math.acos(c);
  if (w < 1e-7) return norm(add(mul(u, 1 - t), mul(v, t)));
  return add(mul(u, Math.sin((1 - t) * w) / Math.sin(w)), mul(v, Math.sin(t * w) / Math.sin(w)));
}

/** The solid read into world coordinates with the tables the construction needs; null when it is not a clean solid. */
function read(def, m) {
  const P = new Map(), mirror = m && det3(m) < 0;
  for (const [id, p] of def.verts) P.set(id, m ? apply(m, p) : p.slice());
  const faces = new Map();
  for (const [fid, f] of def.faces) {
    const loops = mirror ? f.loops.map((l) => l.slice().reverse()) : f.loops;
    const n = norm(newell(loops[0].map((v) => P.get(v))));
    faces.set(fid, { loops, n, color: f.color, hidden: f.hidden });
  }
  const dir = new Map(), uses = new Map();
  for (const [fid, f] of faces) for (const l of f.loops) for (let i = 0; i < l.length; i++) {
    const a = l[i], b = l[(i + 1) % l.length];
    if (dir.has(a + '>' + b)) return null;
    dir.set(a + '>' + b, fid);
    uses.set(KEY(a, b), (uses.get(KEY(a, b)) || 0) + 1);
  }
  if (!faces.size) return null;
  for (const [k, n] of uses) { const [a, b] = k.split('|'); if (n !== 2 || !dir.has(a + '>' + b) || !dir.has(b + '>' + a)) return null; }
  // every corner of every face at each vertex: {fid, prev, next}
  const corners = new Map();
  for (const [fid, f] of faces) for (const l of f.loops) for (let i = 0; i < l.length; i++) {
    const v = l[i];
    if (!corners.has(v)) corners.set(v, []);
    corners.get(v).push({ fid, prev: l[(i + l.length - 1) % l.length], next: l[(i + 1) % l.length] });
  }
  return { P, faces, dir, corners, mirror };
}

/** The picked edges with their two faces, in-face directions and angle. */
function pickedEdges(S, def, edgeIds) {
  const E = new Map();
  for (const id of edgeIds) {
    const e = def.edges.get(id);
    if (!e) continue;
    let { a, b } = e;
    const f1 = S.dir.get(a + '>' + b), f2 = S.dir.get(b + '>' + a);
    if (f1 === undefined || f2 === undefined) return { code: 'not-solid' };
    const d = norm(sub(S.P.get(b), S.P.get(a))), n1 = S.faces.get(f1).n, n2 = S.faces.get(f2).n;
    const t1 = norm(cross(n1, d)), t2 = norm(cross(n2, mul(d, -1)));
    const c = dot(t1, t2), phi = Math.acos(Math.max(-1, Math.min(1, c)));
    if (phi > Math.PI - 1e-3 || phi < 1e-3) return { code: 'flat' };
    E.set(KEY(a, b), { a, b, f1, f2, d, t1, t2, phi, convex: dot(t2, n1) < 0 });
  }
  return E.size ? { E } : { code: 'no-edges' };
}

/** Build for one size; → {ok: false} when it does not fit. */
function build(S, E, size, chamfer, segs) {
  const { P, faces, corners } = S;
  const pts = new Map(), weld = new Map();   // key → point; rounded place → key
  let nextKey = 1;
  const wk = (p) => Math.round(p[0] * 1e7) + ',' + Math.round(p[1] * 1e7) + ',' + Math.round(p[2] * 1e7);
  // one place reached two ways can round to two cells when it lies on the border between them
  const beside = (p) => {
    if (!p.some((x) => Math.abs(x * 1e7 - Math.floor(x * 1e7) - 0.5) < 0.02)) return undefined;
    for (let i = 0; i < 27; i++) { const id = weld.get(wk([p[0] + (i % 3 - 1) * 1e-9, p[1] + (Math.floor(i / 3) % 3 - 1) * 1e-9, p[2] + (Math.floor(i / 9) - 1) * 1e-9])); if (id !== undefined) return id; }
    return undefined;
  };
  const keyOf = (p) => {
    const k = wk(p);
    let id = weld.get(k) ?? beside(p);
    if (id === undefined) { id = 'n' + nextKey++; weld.set(k, id); pts.set(id, p); }
    return oldKey(id);
  };
  const oldKey = (v) => { if (!pts.has(v)) pts.set(v, P.get(v)); return v; };
  for (const [v, p] of P) if (!weld.has(wk(p))) weld.set(wk(p), v);   // a new point in the place of an old corner is that corner
  for (const e of E.values()) {
    e.s = chamfer ? size : size / Math.tan(e.phi / 2);
    e.ends = new Map();   // vertex → {p: points from f1's side to f2's}
  }
  const unit = (v, w) => norm(sub(P.get(w), P.get(v)));

  // a face beside a picked edge must be at least twice as deep as what is taken from it (just twice: it can be used up)
  let usedUp = false;
  for (const e of E.values()) {
    for (const [fid, a, b, tin] of [[e.f1, e.a, e.b, e.t1], [e.f2, e.b, e.a, e.t2]]) {
      const f = faces.get(fid), A = P.get(a), x = unit(a, b), L = len(sub(P.get(b), A));
      let deep = 0, near = Infinity;
      for (const l of f.loops) for (let i = 0; i < l.length; i++) {
        const u = l[i], w = l[(i + 1) % l.length], pu = sub(P.get(u), A), pw = sub(P.get(w), A);
        const xu = dot(pu, x), yu = dot(pu, tin), xw = dot(pw, x), yw = dot(pw, tin);
        deep = Math.max(deep, yu);
        if (u === a || u === b || w === a || w === b) continue;
        // the part of this side that lies in front of the edge
        let t0 = 0, t1 = 1;
        const dx = xw - xu, lo = L * 1e-6, hi = L * (1 - 1e-6);
        if (Math.abs(dx) < TOL) { if (xu < lo || xu > hi) continue; } else {
          const s0 = (lo - xu) / dx, s1 = (hi - xu) / dx;
          t0 = Math.max(t0, Math.min(s0, s1)); t1 = Math.min(t1, Math.max(s0, s1));
          if (t0 > t1) continue;
        }
        for (const t of [t0, t1]) { const y = yu + (yw - yu) * t; if (y > 1e-7 && y < near) near = y; }
      }
      const most = Math.min(deep, near) / 2;
      if (e.s > most + 1e-9) return { ok: false };
      if (e.s > most - 1e-7) usedUp = true;
    }
  }

  // the picked edges at each vertex
  const at = new Map();
  for (const [k, e] of E) for (const v of [e.a, e.b]) { if (!at.has(v)) at.set(v, []); at.get(v).push(k); }

  const rep = new Map();   // 'fid|v' → the keys that replace that corner
  const info = new Map();  // v → {kind, ...}
  for (const [v, keys] of at) {
    const cs = corners.get(v), V = P.get(v), deg = cs.length;
    const sel = (w) => E.get(KEY(v, w));
    const tin = (e, fid) => (fid === e.f1 ? e.t1 : e.t2);
    const nf = { kind: 'gen', deg, keys };
    info.set(v, nf);
    // points on the sharp edges, as each face next to them wants them
    const want = new Map();   // 'fid|w' → distance along edge v-w (negative: the face turns back there)
    for (const c of cs) for (const [w, other] of [[c.prev, c.next], [c.next, c.prev]]) {
      if (sel(w)) continue;
      const o = sel(other);
      if (!o) continue;
      const sn = dot(unit(v, w), tin(o, c.fid));
      // a side that runs straight on from the picked edge never comes to the line the face is cut back to: the face stays there
      want.set(c.fid + '|' + w, Math.abs(sn) > 1e-6 ? o.s / sn : 0);
    }
    const maxS = Math.max(...keys.map((k) => E.get(k).s));
    const along = new Map();   // w → the longest distance wanted on that sharp edge
    for (const c of cs) for (const w of [c.prev, c.next]) {
      if (sel(w)) continue;
      const d = want.get(c.fid + '|' + w);
      if (d > 0) along.set(w, Math.max(along.get(w) || 0, d));
      else if (!along.has(w)) along.set(w, 0);
    }
    for (const [w, d] of along) if (!d && !cs.some((c) => (c.prev === w || c.next === w) && want.has(c.fid + '|' + w))) along.set(w, maxS);
    const slide = (w, d) => keyOf(add(V, mul(unit(v, w), d)));
    for (const c of cs) {
      const ein = sel(c.prev), eout = sel(c.next), n = faces.get(c.fid).n;
      let list;
      if (ein && eout) {
        const to = tin(eout, c.fid), ti = tin(ein, c.fid), k = dot(to, ti);
        let x;
        if (k > 1 - 1e-9) x = mul(to, eout.s);
        else {
          const den = 1 - k * k;
          if (den < 1e-12) return { ok: false };
          x = add(mul(to, (eout.s - k * ein.s) / den), mul(ti, (ein.s - k * eout.s) / den));
        }
        list = [keyOf(add(V, x))];
      } else if (ein || eout) {
        const o = ein || eout, w = ein ? c.next : c.prev, d = want.get(c.fid + '|' + w);
        if (d > 0) {
          const own = slide(w, d), far = along.get(w) > d + 1e-9 ? slide(w, along.get(w)) : null;
          list = far ? (ein ? [own, far] : [far, own]) : [own];
        } else {   // the face turns back past the edge (a reflex corner): keep the corner, step square off the picked edge
          nf.stays = true;
          const q = keyOf(add(V, mul(tin(o, c.fid), o.s)));
          list = ein ? [q, oldKey(v)] : [oldKey(v), q];
          if (along.get(w) > 0) list = ein ? [q, oldKey(v), slide(w, along.get(w))] : [slide(w, along.get(w)), oldKey(v), q];
        }
      } else {
        const a = along.get(c.prev), b = along.get(c.next);
        list = [a ? slide(c.prev, a) : oldKey(v), b ? slide(c.next, b) : oldKey(v)];
      }
      void n;
      rep.set(c.fid + '|' + v, list.filter((x, i) => i === 0 || x !== list[i - 1]));
    }
    // what kind of corner it is
    const es = keys.map((k) => E.get(k));
    if (es.length === 1 && deg === 3 && !nf.stays) {
      const e = es[0], c = cs.find((q) => q.fid !== e.f1 && q.fid !== e.f2);
      if (c) { nf.kind = 'end'; nf.face = c.fid; }
    } else if (es.length === 2 && deg === 3) {
      const shared = cs.find((c) => sel(c.prev) && sel(c.next)), g = cs.flatMap((c) => [c.prev, c.next]).find((w) => !sel(w));
      if (shared && g !== undefined && es[0].convex === es[1].convex) {
        const M = pts.get(rep.get(shared.fid + '|' + v)[0]);
        const n = cross(unit(v, g), sub(M, V));
        if (len(n) > TOL) { nf.kind = 'miter'; nf.plane = norm(n); }
      }
    } else if (es.length === 3 && deg === 3 && !chamfer) {
      if (es.every((e) => e.convex === es[0].convex)) {
        const sigma = es[0].convex ? 1 : -1, ns = cs.map((c) => faces.get(c.fid).n);
        // the ball's centre: size away from each of the three faces, inside the material for outside edges
        const det = dot(ns[0], cross(ns[1], ns[2]));
        if (Math.abs(det) > 1e-6) {
          const h = -sigma * size;
          const o = mul(add(add(mul(cross(ns[1], ns[2]), h), mul(cross(ns[2], ns[0]), h)), mul(cross(ns[0], ns[1]), h)), 1 / det);
          nf.kind = 'ball'; nf.S = add(V, o);
          nf.corner = cs.map((c) => rep.get(c.fid + '|' + v)[0]);
        }
      } else {
        const odd = es.find((e) => es.filter((q) => q.convex === e.convex).length === 1);
        const base = es.filter((e) => e !== odd), bc = cs.find((c) => base.includes(sel(c.prev)) && base.includes(sel(c.next)));
        const dv = (e) => (e.a === v ? e.d : mul(e.d, -1));
        if (bc && Math.abs(dot(dv(odd), faces.get(bc.fid).n)) > 1 - 1e-6 && base.every((e) => Math.abs(e.phi - Math.PI / 2) < 1e-6)) {
          const sigma = base[0].convex ? 1 : -1, n0 = faces.get(bc.fid).n;
          const A = add(V, mul(norm(add(odd.t1, odd.t2)), size / Math.sin(odd.phi / 2)));
          const top = (e) => add(add(V, mul(tin(e, bc.fid), size)), mul(dv(e), dot(sub(A, V), dv(e))));
          const Ta = top(sel(bc.prev)), Tb = top(sel(bc.next));
          if (Math.abs(len(sub(Ta, A)) - 2 * size) < size * 1e-3 && Math.abs(len(sub(Tb, A)) - 2 * size) < size * 1e-3) {
            const ua = norm(sub(Ta, A)), ub = norm(sub(Tb, A)), ring = [];
            for (let i = 0; i <= segs; i++) ring.push(slerp(ua, ub, i / segs));
            nf.kind = 'torus'; nf.A = A; nf.n0 = n0; nf.sigma = sigma; nf.ring = ring;
            rep.set(bc.fid + '|' + v, ring.map((u) => keyOf(add(A, mul(u, 2 * size)))));
          }
        }
      }
    }
  }

  // the profile across each end of each picked edge
  for (const e of E.values()) {
    for (const v of [e.a, e.b]) {
      const nf = info.get(v), V = P.get(v), n = chamfer ? 1 : segs;
      // the point each face's corner gives this edge: the one next to the edge's other end
      const facePt = (fid) => {
        const c = corners.get(v).find((q) => q.fid === fid && (q.prev === (v === e.a ? e.b : e.a) || q.next === (v === e.a ? e.b : e.a)));
        const l = rep.get(fid + '|' + v), other = v === e.a ? e.b : e.a;
        return c.next === other ? l[l.length - 1] : l[0];
      };
      const k0 = facePt(e.f1), kn = facePt(e.f2);
      const base = [];
      if (chamfer) base.push(add(V, mul(e.t1, e.s)), add(V, mul(e.t2, e.s)));
      else {
        const C = add(V, mul(norm(add(e.t1, e.t2)), size / Math.sin(e.phi / 2)));
        const u1 = norm(sub(add(V, mul(e.t1, e.s)), C)), u2 = norm(sub(add(V, mul(e.t2, e.s)), C));
        for (let k = 0; k <= n; k++) base.push(add(C, mul(slerp(u1, u2, k / n), size)));
      }
      const l0 = dot(sub(pts.get(k0), base[0]), e.d), ln = dot(sub(pts.get(kn), base[n]), e.d);
      let plane = null;
      if (nf.kind === 'end') plane = faces.get(nf.face).n;
      else if (nf.kind === 'miter') plane = nf.plane;
      else if (nf.stays && nf.keys.length === 1) plane = norm(cross(sub(pts.get(k0), V), sub(pts.get(kn), V)));   // flat through the corner that stays and both ends of the arc
      if (plane && Math.abs(dot(plane, e.d)) < 1e-6) plane = null;
      const list = base.map((p, k) => {
        if (k === 0) return k0;
        if (k === n) return kn;
        const lam = plane ? dot(plane, sub(V, p)) / dot(plane, e.d) : l0 + (ln - l0) * (k / n);
        return keyOf(add(p, mul(e.d, lam)));
      });
      e.ends.set(v, list);
      if (nf.kind === 'end') {
        const c = corners.get(v).find((q) => q.fid === nf.face);
        const l = rep.get(nf.face + '|' + v);
        const forward = list[0] === l[0];
        if (!forward && list[n] !== l[0]) nf.kind = 'gen';
        else if (c) rep.set(nf.face + '|' + v, forward ? list.slice() : list.slice().reverse());
      }
    }
    // the two ends of a strip must not pass each other
    const A = e.ends.get(e.a), B = e.ends.get(e.b);
    for (let k = 0; k < A.length; k++) if (dot(sub(pts.get(B[k]), pts.get(A[k])), e.d) < -1e-9) return { ok: false };
  }

  // every original face rebuilt, with the order along each side kept
  const out = [];
  const clean = (l) => {
    let r = l.filter((x, i) => x !== l[(i + 1) % l.length]);
    for (let again = true; again;) {   // a side that goes out and straight back
      again = false;
      for (let i = 0; i < r.length && r.length > 2; i++) if (r[i] === r[(i + 2) % r.length]) { r = r.filter((_, j) => j !== (i + 1) % r.length && j !== (i + 2) % r.length); again = true; break; }
    }
    return r.length >= 3 ? r : null;
  };
  for (const [fid, f] of faces) {
    const loops = [];
    for (const [li, l] of f.loops.entries()) {
      const list = [];
      for (let i = 0; i < l.length; i++) {
        const v = l[i], w = l[(i + 1) % l.length], here = rep.get(fid + '|' + v), there = rep.get(fid + '|' + w);
        list.push(...(here || [oldKey(v)]));
        if (here || there) {
          const p = here ? pts.get(here[here.length - 1]) : P.get(v), q = there ? pts.get(there[0]) : P.get(w);
          if (dot(sub(q, p), sub(P.get(w), P.get(v))) < -1e-12) return { ok: false };
        }
      }
      const c = clean(list);
      if (c) loops.push(c); else if (li === 0) break;
    }
    if (loops.length) out.push({ loops, color: f.color, hidden: f.hidden, id: fid, kind: 'face' });
  }

  // strips
  const areaOf = (fid) => len(newell(faces.get(fid).loops[0].map((v) => P.get(v))));
  const paintOf = (a, b) => faces.get(areaOf(a) >= areaOf(b) ? a : b).color;
  for (const e of E.values()) {
    const A = e.ends.get(e.a), B = e.ends.get(e.b), color = paintOf(e.f1, e.f2);
    for (let k = 0; k + 1 < A.length; k++) {
      const q = clean([B[k], A[k], A[k + 1], B[k + 1]]);
      if (q) out.push({ loops: [q], color, kind: 'round' });
    }
  }

  // the ball and torus patches
  const known = new Set();
  let upTo = 0;   // until the spikes are dropped, faces only come in at the end of the list
  const have = () => { for (; upTo < out.length; upTo++) for (const l of out[upTo].loops) for (let i = 0; i < l.length; i++) known.add(l[i] + '>' + l[(i + 1) % l.length]); return known; };
  const patch = (v, polys) => {
    const s = have(), color = corners.get(v).map((c) => c.fid).reduce((a, b) => (areaOf(a) >= areaOf(b) ? a : b));
    const list = polys.map(clean).filter(Boolean);
    const flip = list.some((l) => l.some((x, i) => s.has(x + '>' + l[(i + 1) % l.length])));
    for (const l of list) out.push({ loops: [flip ? l.slice().reverse() : l], color: faces.get(color).color, kind: 'round' });
  };
  for (const [v, nf] of info) {
    if (nf.kind === 'ball') {
      const [a, b, c] = nf.corner.map((k) => norm(sub(pts.get(k), nf.S)));
      const rows = [[nf.corner[0]]];
      for (let i = 1; i <= segs; i++) {
        const l = slerp(a, b, i / segs), r = slerp(a, c, i / segs), row = [];
        for (let j = 0; j <= i; j++) row.push(keyOf(add(nf.S, mul(slerp(l, r, j / i), size))));
        rows.push(row);
      }
      const tris = [];
      for (let i = 0; i < segs; i++) for (let j = 0; j <= i; j++) {
        tris.push([rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]]);
        if (j < i) tris.push([rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]]);
      }
      patch(v, tris);
    } else if (nf.kind === 'torus') {
      const grid = nf.ring.map((u) => {
        const C = add(add(nf.A, mul(u, 2 * size)), mul(nf.n0, -nf.sigma * size));
        const row = [];
        for (let j = 0; j <= segs; j++) row.push(keyOf(add(C, mul(slerp(mul(nf.n0, nf.sigma), mul(u, -1), j / segs), size))));
        return row;
      });
      const quads = [];
      for (let i = 0; i < segs; i++) for (let j = 0; j < segs; j++) quads.push([grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]]);
      patch(v, quads);
    }
  }

  if (usedUp) {
    if (!dropSpikes(out, out.filter((f) => f.kind === 'face'), pts, clean)) return { ok: false };
    known.clear(); upTo = 0;
  }

  // whatever is still open is a corner's own hole: chain the border and close it
  const back = (s) => (s[0] === 'n' ? s : Number(s));
  const border = () => {
    const s = have(), open = new Map();
    for (const h of s) {
      const [a, b] = h.split('>').map(back);
      if (!s.has(b + '>' + a)) { if (!open.has(b)) open.set(b, []); open.get(b).push(a); }   // the closing face runs b → a
    }
    return open;
  };
  const open = border(), caps = out.length;
  for (const start of [...open.keys()]) {
    while (open.get(start)?.length) {
      const loop = [start];
      let cur = open.get(start).pop();
      for (let g = 0; g < 10000 && cur !== start; g++) {
        const i = loop.indexOf(cur);
        if (i >= 0) { close(loop.splice(i)); loop.push(cur); } else loop.push(cur);
        const nx = open.get(cur)?.pop();
        if (nx === undefined) return { ok: false };
        cur = nx;
      }
      close(loop);
    }
  }
  function close(loop) {
    if (loop.length < 3) return;
    const P3 = loop.map((k) => pts.get(k)), n = norm(newell(P3));
    let c = [0, 0, 0];
    for (const p of P3) c = add(c, p);
    c = mul(c, 1 / loop.length);
    // the paint of the biggest face at the nearest corner
    let best = null;
    for (const v of at.keys()) { const d = len(sub(P.get(v), c)); if (!best || d < best.d) best = { d, v }; }
    const color = faces.get(corners.get(best.v).map((q) => q.fid).reduce((a, b) => (areaOf(a) >= areaOf(b) ? a : b))).color;
    const flat = len(n) > 0.5 && P3.every((p) => Math.abs(dot(sub(p, c), n)) < 1e-8);
    if (flat || loop.length === 3) out.push({ loops: [loop.slice()], color, kind: chamfer ? 'cap' : 'round' });
    else {
      const mid = keyOf(c);
      for (let i = 0; i < loop.length; i++) out.push({ loops: [[loop[i], loop[(i + 1) % loop.length], mid]], color, kind: chamfer ? 'cap' : 'round' });
    }
  }
  if (out.length > caps && !dropSpikes(out, out.slice(caps), pts, clean)) return { ok: false };
  return { ok: true, pts, faces: out };
}

/**
 * Two rounds that use up a face meet on a line: where the face was there, a spike of no width is left, and where they meet at one
 * point only, the face is pinched there. So is the face that closes a corner where an edge runs straight on into a side. The
 * spikes go and a pinched face becomes two. `of` = the faces of `out` that can have them. → false where that cannot be done.
 */
function dropSpikes(out, of, pts, clean) {
  const cuts = new Map();   // 'a>b' → [[how far along, corner]]: the corners of a face that lie on a side of it
  for (const f of of) {
    for (const [li, l] of f.loops.entries()) for (let i = 0; i < l.length; i++) {
      const a = l[i], b = l[(i + 1) % l.length], A = pts.get(a), d = sub(pts.get(b), A), L = dot(d, d);
      for (const [lj, q] of f.loops.entries()) for (const u of q) {
        if (u === a || u === b) continue;
        const w = sub(pts.get(u), A), t = dot(w, d) / L;
        if (!(t > 0 && t < 1) || len(sub(w, mul(d, t))) > 1e-7) continue;
        if (li !== lj) return false;
        if (!cuts.has(a + '>' + b)) cuts.set(a + '>' + b, []);
        cuts.get(a + '>' + b).push([t, u]);
      }
    }
  }
  const between = (a, b) => [...(cuts.get(a + '>' + b) || []), ...(cuts.get(b + '>' + a) || []).map(([t, u]) => [1 - t, u])].sort((x, y) => x[0] - y[0]).map(([, u]) => u).filter((u, i, all) => all.indexOf(u) === i);
  if (cuts.size) for (const f of out) f.loops = f.loops.map((l) => l.flatMap((a, i) => [a, ...between(a, l[(i + 1) % l.length])]));
  for (const f of of) {
    if (f.loops.every((l) => new Set(l).size === l.length)) continue;
    const parts = [];
    for (const l of f.loops) {
      const way = [];
      for (const v of clean(l) || []) {   // back at a corner: what lies between is a part of its own
        const i = way.indexOf(v);
        if (i >= 0) { const part = clean(way.splice(i)); if (part) parts.push(part); }
        way.push(v);
      }
      const rest = clean(way);
      if (rest) parts.push(rest);
    }
    if (f.loops.length > 1 && parts.length !== f.loops.length) return false;
    const at = out.indexOf(f);
    if (f.loops.length > 1) f.loops = parts;
    else out.splice(at, 1, ...parts.map((l, i) => ({ ...f, loops: [l], id: i ? undefined : f.id })));
  }
  return true;
}

/** Closed, every side used once each way. */
function closedSoup(faces) {
  const s = new Set();
  for (const f of faces) for (const l of f.loops) for (let i = 0; i < l.length; i++) {
    const h = l[i] + '>' + l[(i + 1) % l.length];
    if (s.has(h)) return false;
    s.add(h);
  }
  for (const h of s) { const [a, b] = h.split('>'); if (!s.has(b + '>' + a)) return false; }
  return s.size > 0;
}

export function roundCorner(def, edgeIds, { size, chamfer = false, segments = 8, m = null } = {}) {
  if (!(size > 0) || !Number.isFinite(size)) return { ok: false, code: 'size', max: 0 };
  const S = read(def, m);
  if (!S) return { ok: false, code: 'not-solid' };
  const picked = pickedEdges(S, def, edgeIds);
  if (picked.code) return { ok: false, code: picked.code };
  const segs = chamfer ? 1 : Math.max(2, Math.min(24, Math.round(segments) || 8));
  const tryAt = (s) => { const r = build(S, picked.E, s, chamfer, segs); return r.ok && closedSoup(r.faces) ? r : null; };
  const r = tryAt(size);
  if (!r) {
    let lo = 0, hi = size;
    for (let i = 0; i < 34; i++) { const mid = (lo + hi) / 2; if (tryAt(mid)) lo = mid; else hi = mid; }
    return lo > 1e-6 ? { ok: false, code: 'size', max: lo } : { ok: false, code: 'failed' };
  }
  const inv = m ? invert(m) : null;
  const verts = new Map();
  for (const f of r.faces) for (const l of f.loops) for (const k of l) if (!verts.has(k)) { const p = r.pts.get(k); verts.set(k, inv ? apply(inv, p) : p); }
  // soft sides: between pieces of a curved surface, and where it runs into a flat face without a crease
  const nrm = r.faces.map((f) => norm(newell(f.loops[0].map((k) => r.pts.get(k))))), sides = new Map();
  r.faces.forEach((f, i) => { for (const l of f.loops) for (let j = 0; j < l.length; j++) { const k = KEY(l[j], l[(j + 1) % l.length]); if (!sides.has(k)) sides.set(k, []); sides.get(k).push(i); } });
  const soft = new Set();
  if (!chamfer) {
    const widest = Math.max(...[...picked.E.values()].map((e) => Math.PI - e.phi));
    const limit = Math.cos(Math.min((60 * Math.PI) / 180, Math.max((35 * Math.PI) / 180, widest / segs + (5 * Math.PI) / 180)));
    for (const [k, [i, j]] of sides) if ((r.faces[i].kind === 'round' || r.faces[j].kind === 'round') && dot(nrm[i], nrm[j]) > limit) soft.add(k);
  }
  const faces = S.mirror ? r.faces.map((f) => ({ ...f, loops: f.loops.map((l) => l.slice().reverse()) })) : r.faces;
  return { ok: true, verts, faces, soft, chamfer };
}

/** The result of roundCorner put in place of the definition's faces. Faces and points that did not move keep their ids. */
export function applyRound(def, res) {
  const flags = new Map();
  for (const e of def.edges.values()) flags.set(KEY(e.a, e.b), e);
  const ids = new Map();
  const old = new Map(def.verts);
  def.faces.clear(); def.edges.clear(); def._ek = null;
  for (const [k, p] of res.verts) if (typeof k === 'number') ids.set(k, k);
  for (const id of old.keys()) if (!ids.has(id)) def.verts.delete(id);
  for (const [k, p] of res.verts) if (typeof k !== 'number') ids.set(k, vAdd(def, p));
  // a moved point carries the soft or hidden flag of the sharp side it slid along
  const on = (p, a, b) => { const d = sub(b, a), L = dot(d, d); if (!L) return false; const t = dot(sub(p, a), d) / L; return t > -1e-6 && t < 1 + 1e-6 && len(sub(p, add(a, mul(d, t)))) < 1e-6; };
  const kept = [...flags.values()].filter((e) => e.soft || e.hidden);
  const sides = new Set();
  for (const f of res.faces) for (const l of f.loops) for (let i = 0; i < l.length; i++) sides.add(KEY(l[i], l[(i + 1) % l.length]));
  for (const k of sides) {
    const [x, y] = k.split('|').map((s) => (s[0] === 'n' ? s : Number(s)));
    const a = ids.get(x), b = ids.get(y);
    let src = flags.get(KEY(a, b));
    if (!src) { const pa = def.verts.get(a), pb = def.verts.get(b); src = kept.find((e) => on(pa, old.get(e.a), old.get(e.b)) && on(pb, old.get(e.a), old.get(e.b))); }
    eAdd(def, a, b, res.soft.has(k) || !!src?.soft, src && flags.get(KEY(a, b)) ? src.curve : undefined, !!src?.hidden);
  }
  for (const f of res.faces) fAdd(def, f.loops.map((l) => l.map((k) => ids.get(k))), f.color, f.id, !!f.hidden);
}

/**
 * The edges that go with a picked one round a faceted rim: from each end, on to the one next edge that turns less than `deg`
 * degrees, keeps one face and passes to the other across a soft edge (or keeps both).
 */
export function edgeRun(def, eid, deg = 20) {
  const first = def.edges.get(eid);
  if (!first) return [];
  const dir = directed(def.faces), atV = new Map(), ids = new Map();
  for (const [id, e] of def.edges) { ids.set(KEY(e.a, e.b), id); for (const v of [e.a, e.b]) { if (!atV.has(v)) atV.set(v, []); atV.get(v).push(id); } }
  const facesOf = (e) => [dir.get(e.a + '>' + e.b), dir.get(e.b + '>' + e.a)].filter((f) => f !== undefined);
  // the faces joined to each other by soft edges are one smooth surface
  const joined = (f, g) => { for (const e of def.edges.values()) if (e.soft) { const fs = facesOf(e); if (fs.includes(f) && fs.includes(g)) return true; } return false; };
  const cos = Math.cos((deg * Math.PI) / 180), run = new Set([eid]);
  for (const end of ['a', 'b']) {
    let e = first, v = first[end];
    for (let g = 0; g < 10000; g++) {
      const from = e.a === v ? e.b : e.a, d = norm(sub(def.verts.get(v), def.verts.get(from))), mine = facesOf(e);
      const next = (atV.get(v) || []).filter((id) => {
        const q = def.edges.get(id);
        if (q === e) return false;
        const w = q.a === v ? q.b : q.a;
        if (dot(d, norm(sub(def.verts.get(w), def.verts.get(v)))) <= cos) return false;
        const theirs = facesOf(q), same = mine.filter((f) => theirs.includes(f));
        if (mine.length !== 2 || theirs.length !== 2 || !same.length) return false;
        if (same.length === 2) return true;
        return joined(mine.find((f) => f !== same[0]), theirs.find((f) => f !== same[0]));
      });
      if (next.length !== 1 || run.has(next[0])) break;
      run.add(next[0]);
      e = def.edges.get(next[0]);
      v = e.a === v ? e.b : e.a;
    }
  }
  return [...run];
}
