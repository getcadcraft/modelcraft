/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * sheet.js — cc-nurbs (MW.1643): an open SHEET of several surfaces that meet edge to edge, found from the surfaces alone (no sheet
 * object in the document). DOM-free; written from the plain definitions (closest points and surface normals).
 *
 *   sheetOf(items [{ surface, trim?, name?, id? }], { tol }) → {
 *     flip [±1 per face: the normal times this agrees with the first face's], neighbours [per face: [{ face, angle }]],
 *     shared [{ a, b, piece (a's), whole (all of that edge of a lies on b), angle (deg, the largest found) }],
 *     runs [{ face, piece, t0, t1, whole }]   the FREE boundary of the sheet (outer edge and holes), each a stretch of one boundary piece
 *     angle (deg, the largest over all shared edges), connected }
 *   A boundary `piece` is { edge: 'u0'|'u1'|'v0'|'v1' } with t the edge's own parameter, or { loop: k (0 = outer), pts [[u, v]] }
 *   with t = segment index + fraction. Seams (a face closed on itself) and poles are no boundary. An edge may meet only part of a
 *   neighbour's edge; a point where faces merely touch is no join.
 *   NurbsError nurbs.err.sheet_apart { name, other } · sheet_branch { name } · sheet_flip { name }
 *   pieceUV(item, piece, t) → [u, v]
 */
import * as C from './curve.js';
import * as S from './surface.js';
import * as V from './vec.js';

const { fail } = C;
const DEG = 180 / Math.PI;
const SAMPLES = 96;

export function pieceUV(it, piece, t) {
  if (piece.edge) return S.edgeUV(it.surface, piece.edge, t);
  const L = piece.pts, n = L.length, i = Math.min(n - 1, Math.max(0, Math.floor(t))), f = t - i, a = L[i], b = L[(i + 1) % n];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** The boundary pieces of one face: its patch edges (untrimmed outer) or loops, without seams and poles. */
function piecesOf(it) {
  const s = it.surface, trim = it.trim || null, size = S.size(s), out = [];
  if (!trim || !trim.outer) {
    const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s);
    const closed = (dir) => [0, 0.37, 0.71, 1].every((x) => (dir === 'u'
      ? V.dist(S.point(s, ua, va + (vb - va) * x), S.point(s, ub, va + (vb - va) * x))
      : V.dist(S.point(s, ua + (ub - ua) * x, va), S.point(s, ua + (ub - ua) * x, vb))) < 1e-9 * size);
    const cu = closed('u'), cv = closed('v');
    for (const e of S.EDGES) {
      if ((e[0] === 'u' && cu) || (e[0] === 'v' && cv)) continue;
      if (C.arcLength(S.edgeCurve(s, e)) <= 1e-9 * size) continue;
      const p = S.edgeParams(s, e);
      out.push({ piece: { edge: e }, a: p.a, b: p.b });
    }
  } else out.push({ piece: { loop: 0, pts: trim.outer }, a: 0, b: trim.outer.length });
  if (trim) trim.holes.forEach((pts, k) => out.push({ piece: { loop: k + 1, pts }, a: 0, b: pts.length }));
  return out;
}

/** Distance from p to segment ab. */
function segDist(p, a, b) {
  const d = V.sub(b, a), L2 = V.dot(d, d), t = L2 > 0 ? Math.min(1, Math.max(0, V.dot(V.sub(p, a), d) / L2)) : 0;
  return V.dist(p, V.add(a, V.mul(d, t)));
}

// MW.1723: orient = false gives the joins and free stretches of any set (creased, several pieces): no one side, no connectedness asked
export function sheetOf(items, { tol = 0.05, orient = true } = {}) {
  const nameOf = (i) => items[i].name || items[i].id || String(i + 1);
  // each face's boundary: exact curves for patch edges, a fine polyline for loops
  const faces = items.map((it) => {
    const pieces = piecesOf(it);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const pc of pieces) {
      const poly = [];
      const n = pc.piece.edge ? 64 : Math.max(64, Math.min(4096, pc.b * 4));
      for (let i = 0; i <= n; i++) {
        const p = S.point(it.surface, ...pieceUV(it, pc.piece, pc.a + (pc.b - pc.a) * i / n));
        poly.push(p);
        for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
      }
      pc.poly = poly;
      if (pc.piece.edge) pc.curve = S.edgeCurve(it.surface, pc.piece.edge);
    }
    return { pieces, lo, hi };
  });
  /** Does p lie on face j's boundary? */
  const onBoundary = (j, p) => {
    const f = faces[j];
    if (p.some((x, k) => x < f.lo[k] - tol * 4 || x > f.hi[k] + tol * 4)) return false;
    for (const pc of f.pieces) {
      let near = Infinity;
      for (let i = 0; i + 1 < pc.poly.length; i++) near = Math.min(near, segDist(p, pc.poly[i], pc.poly[i + 1]));
      if (!pc.curve) { if (near <= tol) return true; continue; }
      const step = V.dist(pc.poly[0], pc.poly[1]) + V.dist(pc.poly[pc.poly.length - 2], pc.poly[pc.poly.length - 1]);
      if (near > tol + step) continue;   // the polyline is never farther than a step from its curve here
      if (C.closestParam(pc.curve, p).d <= tol) return true;
    }
    return false;
  };
  const shared = [], runs = [];
  faces.forEach((f, i) => f.pieces.forEach((pc) => {
    const it = items[i];
    const at = (t) => S.point(it.surface, ...pieceUV(it, pc.piece, t));
    const partner = (t) => {
      const p = at(t), found = [];
      for (let j = 0; j < items.length; j++) if (j !== i && onBoundary(j, p)) found.push(j);
      return found;
    };
    const loop = !pc.piece.edge;
    const n = loop ? Math.max(SAMPLES, Math.min(2048, pc.b * 2)) : SAMPLES;
    const ts = Array.from({ length: n + 1 }, (_, k) => pc.a + (pc.b - pc.a) * k / n);
    const got = ts.map(partner);
    // a face's own corner may lie on two neighbours at once (three or four faces meet there): the inside of a stretch decides
    const key = got.map((l, k) => (l.length === 1 ? l[0] : l.length ? -2 : -1));
    for (let k = 0; k <= n; k++) if (key[k] === -2) {
      const near = [key[k - 1], key[k + 1]].filter((x) => x !== undefined && x >= 0 && got[k].includes(x));
      if (near.length) key[k] = near[0];
      else if ((key[k - 1] === -2) || (key[k + 1] === -2)) fail('nurbs.err.sheet_branch', { name: nameOf(i) });
      else key[k] = -1;
    }
    // stretches of one partner; a stretch of one sample is only a touch
    const spans = [];
    for (let k = 0; k <= n; k++) { const last = spans[spans.length - 1]; if (last && last.j === key[k]) last.k1 = k; else spans.push({ j: key[k], k0: k, k1: k }); }
    const kept = spans.filter((s) => s.j < 0 || s.k1 > s.k0);
    if (!kept.length) kept.push({ j: -1, k0: 0, k1: n });
    // where one stretch ends and the next starts, found by halving
    const cuts = [pc.a];
    for (let m = 0; m + 1 < kept.length; m++) {
      const A = kept[m], B = kept[m + 1], known = A.j >= 0 ? A.j : B.j;
      let lo = ts[A.k1], hi = ts[B.k0];
      for (let r = 0; r < 40 && known >= 0; r++) { const mid = (lo + hi) / 2; if (partner(mid).includes(known) === (A.j >= 0)) lo = mid; else hi = mid; }
      let cut = A.j >= 0 ? lo : hi;
      // halving finds where the gap passes `tol`, that far past the true end: the neighbour's own corner there is the exact place
      if (known >= 0 && pc.curve) {
        const here = at(cut);
        let best = tol * 4, corner = null;
        for (const q of faces[known].pieces) for (const c of [q.poly[0], q.poly[q.poly.length - 1]]) { const d = V.dist(c, here); if (d < best) { best = d; corner = c; } }
        if (corner) { const r = C.closestParam(pc.curve, corner); if (r.d <= tol) cut = r.u; }
      }
      cuts.push(cut);
    }
    cuts.push(pc.b);
    const len = (t0, t1) => { let l = 0, q = at(t0); for (let k = 1; k <= 8; k++) { const r = at(t0 + (t1 - t0) * k / 8); l += V.dist(q, r); q = r; } return l; };
    const whole = kept.length === 1;
    const free = [];
    kept.forEach((s, m) => {
      const t0 = cuts[m], t1 = cuts[m + 1];
      if (s.j < 0) { if (len(t0, t1) > tol * 4) free.push({ t0, t1 }); return; }
      let angle = 0;
      const j = s.j, sj = items[j].surface;
      // MW.1724: an edge held open is a border of both its faces, not a join
      if (items[i].openAt && len(t0, t1) > tol * 4 && isOpenAt(items[i], items[j].id, at((t0 + t1) / 2), tol)) { free.push({ t0, t1 }); return; }
      let along = 0, sum = 0;
      for (let k = 0; k <= 16; k++) {
        const t = t0 + (t1 - t0) * (k + 0.5) / 17, uv = pieceUV(it, pc.piece, t), p = S.point(it.surface, ...uv);
        const r = S.closestPoint(sj, p), a = S.normal(it.surface, ...uv), b = S.normal(sj, r.u, r.v);
        if (!(V.len(a) > 0.5 && V.len(b) > 0.5)) continue;
        const d = V.dot(a, b);
        angle = Math.max(angle, Math.acos(Math.min(1, Math.abs(d))) * DEG);
        sum += d < 0 ? -1 : 1; along++;
      }
      if (len(t0, t1) <= tol * 4) return;
      shared.push({ a: i, b: j, piece: pc.piece, t0, t1, whole, angle, sense: along && sum < 0 ? -1 : 1 });
    });
    // a closed loop whose first and last stretches are free is one run over the start point; kept as two runs, which wall the same
    for (const r of free) runs.push({ face: i, piece: pc.piece, t0: r.t0, t1: r.t1, whole: whole && kept[0].j < 0 });
  }));
  const neighbours = items.map(() => []);
  for (const e of shared) for (const [x, y] of [[e.a, e.b], [e.b, e.a]]) {
    const have = neighbours[x].find((q) => q.face === y);
    if (have) have.angle = Math.max(have.angle, e.angle); else neighbours[x].push({ face: y, angle: e.angle, sense: e.sense });
  }
  if (!orient) return { flip: null, neighbours, shared, runs, angle: shared.reduce((m, e) => Math.max(m, e.angle), 0) };
  const flip = items.map(() => 0);
  flip[0] = 1;
  const queue = [0];
  while (queue.length) {
    const x = queue.shift();
    for (const q of neighbours[x]) {
      const want = flip[x] * q.sense;
      if (!flip[q.face]) { flip[q.face] = want; queue.push(q.face); }
      else if (flip[q.face] !== want) fail('nurbs.err.sheet_flip', { name: nameOf(q.face) });
    }
  }
  const lone = flip.indexOf(0);
  if (lone >= 0) fail('nurbs.err.sheet_apart', { name: nameOf(lone), other: nameOf(0) });
  return { flip, neighbours, shared, runs, angle: shared.reduce((m, e) => Math.max(m, e.angle), 0), connected: true };
}

/**
 * MW.1646: the items joined to items[start] through shared edges (start included), in the order reached. `skip` = indices never entered.
 * A surface that only touches at a point, or crosses, is not joined.
 */
export function joinedTo(items, start, { tol = 0.05, skip = new Set(), groups = [] } = {}) {
  // MW.1723: groups = lists of indices that count as joined whatever their gap (the faces of a stitched sheet)
  const box = items.map((it) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const row of it.surface.cvs) for (const c of (Array.isArray(row[0]) ? row : [row])) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], c[k]); hi[k] = Math.max(hi[k], c[k]); }
    return { lo, hi };
  });
  const touch = (a, b) => [0, 1, 2].every((k) => box[a].lo[k] <= box[b].hi[k] + tol && box[b].lo[k] <= box[a].hi[k] + tol);
  const joined = (a, b) => {
    try { sheetOf([items[a], items[b]], { tol }); return true; } catch (e) { return e.code !== 'nurbs.err.sheet_apart'; }
  };
  const got = [start], seen = new Set([start, ...skip]);
  for (let q = 0; q < got.length; q++) for (let i = 0; i < items.length; i++) {
    for (const g of groups) if (g.includes(got[q])) for (const j of g) if (!seen.has(j)) { seen.add(j); got.push(j); }
    if (seen.has(i) || !touch(got[q], i) || !joined(got[q], i)) continue;
    seen.add(i); got.push(i);
  }
  return got;
}

/** MW.1723: the smallest distance found from the free boundary of items[i] to the boundary of any other item (mm; Infinity: none). */
export function boundaryGap(items, i, among = null) {
  const polys = items.map((it) => piecesOf(it).map((pc) => {
    const n = pc.piece.edge ? 96 : Math.max(96, Math.min(4096, pc.b * 4));
    return Array.from({ length: n + 1 }, (_, k) => S.point(it.surface, ...pieceUV(it, pc.piece, pc.a + (pc.b - pc.a) * k / n)));
  }));
  let best = Infinity;
  const toward = (from, to) => {
    for (const a of from) for (const p of a) for (const b of to) for (let k = 0; k + 1 < b.length; k++) { const d = segDist(p, b[k], b[k + 1]); if (d < best) best = d; }
  };
  polys.forEach((other, j) => { if (j !== i && (!among || among.includes(j))) { toward(polys[i], other); toward(other, polys[i]); } });
  return best;
}

// ---- MW.1724: edges of a sheet held OPEN. A sheet's record keeps `open: [[faceIdA, faceIdB] or [faceIdA, faceIdB, k]]` (ids in
// sorted order; k = which of the edges the two faces share, when they share more than one). markOpen() hands each face the places of
// its opened edges (`openAt`), and sheetOf (so joinedTo, Thicken, Trim and Fillet between) then takes those places as border.

/** Distance from p to a polyline. */
const polyDist = (p, pts) => { let d = Infinity; for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist(p, pts[i], pts[i + 1])); return d; };
const polyLen = (pts) => { let l = 0; for (let i = 0; i + 1 < pts.length; i++) l += V.dist(pts[i], pts[i + 1]); return l; };
export function isOpenAt(item, otherId, p, tol = 0.05) {
  return (item.openAt || []).some((o) => o.id === otherId && polyDist(p, o.pts) <= Math.max(tol * 4, polyLen(o.pts) / 200));
}

/**
 * The edges two faces share, each as { pts } (a polyline along it), in an order that depends only on the two faces' own shapes (so it
 * survives a move of the body). A closed edge that a loop's start point cuts in two is one edge.
 */
export function openStretches(a, b, { tol = 0.05 } = {}) {
  const bare = (it) => ({ surface: it.surface, trim: it.trim || null, name: it.name, id: it.id });
  const list = sheetOf([bare(a), bare(b)], { tol, orient: false }).shared.filter((e) => e.a === 0);
  const sample = (e) => Array.from({ length: 129 }, (_, k) => S.point(a.surface, ...pieceUV(a, e.piece, e.t0 + (e.t1 - e.t0) * k / 128)));
  const out = list.map((e) => ({ e, pts: sample(e) }));
  for (let i = 0; i < out.length; i++) for (let j = 0; j < out.length; j++) {
    const x = out[i], y = out[j];
    if (i === j || x.e.piece.edge || y.e.piece.loop !== x.e.piece.loop) continue;
    const n = (a.trim && (x.e.piece.loop ? a.trim.holes[x.e.piece.loop - 1] : a.trim.outer) || []).length;
    if (n && x.e.t1 >= n - 1e-6 && y.e.t0 <= 1e-6) { x.pts = [...x.pts, ...y.pts]; out.splice(j, 1); if (j < i) i--; j--; }
  }
  return out.map((x) => ({ pts: x.pts }));
}

/** Every opened edge of the sheets `shells` over `items`: [{ sheet, a, b, k, pts }]. A record whose faces are gone is left out. */
export function openEdges(items, shells, { tol = 0.05 } = {}) {
  const out = [];
  for (const h of shells || []) for (const [a, b, k] of h.open || []) {
    const x = items.find((i) => i.id === a), y = items.find((i) => i.id === b);
    if (!x || !y) continue;
    let st = [];
    try { st = openStretches(x, y, { tol: h.tol || tol }); } catch { /* faces that no longer meet in one clear way */ }
    st.forEach((s, n) => { if (k === undefined || k === n) out.push({ sheet: h.id, a, b, k: n, pts: s.pts }); });
  }
  return out;
}

/** `items` with `openAt` on the faces of opened edges (copies; the same list when nothing is open). */
export function markOpen(items, shells, { tol = 0.05, all = items } = {}) {
  const open = openEdges(all, shells, { tol });
  if (!open.length) return items;
  return items.map((it) => {
    const mine = open.filter((o) => o.a === it.id || o.b === it.id).map((o) => ({ id: o.a === it.id ? o.b : o.a, pts: o.pts }));
    return mine.length ? { ...it, openAt: mine } : it;
  });
}

/** The index lists of `items` that hang together through edges which are not held open. */
export function edgeGroups(items, { tol = 0.05 } = {}) {
  const { neighbours } = sheetOf(items, { tol, orient: false }), seen = new Set(), out = [];
  for (let s = 0; s < items.length; s++) {
    if (seen.has(s)) continue;
    const g = [s]; seen.add(s);
    for (let q = 0; q < g.length; q++) for (const n of neighbours[g[q]]) if (!seen.has(n.face)) { seen.add(n.face); g.push(n.face); }
    out.push(g);
  }
  return out;
}
