/* SPDX-License-Identifier: Apache-2.0 */
/**
 * contours.js — outlines of a solid at levels (0.13 MW.57), DOM-free. Our own: every triangle is cut by each level plane, the
 * cuts are chained into loops by the mesh edge each one crosses (never by nearest points), and the loops can be laid flat.
 * No earlier plane-triangle routine returned chains (print-hollow.js, the section cap and print tools were looked at: they
 * fill or count, none chains), so this is new.
 *
 *   sliceLevels(tris, { axis: 'z' | 'x' | 'y', spacing, first | 'lowest', levels?: [numbers], max: 2000 })
 *       → [{ level, n, loops: [{ pts: [[x, y, z]…], closed }] }]      tris: [[a, b, c]…], each a point [x, y, z] in world units
 *   trisOfMesh(mesh, m?) → tris        a Mesh (mesh.js) with an optional 4×4 column-major matrix applied (world coordinates)
 *   joinOpen(loops, tol) → { loops, open }                 close open chains whose ends are within tol; open = those left
 *   layFlat(levels, gap, { axis, textHeight }) → [{ level, n, loops, label: { at, text, height }, box }]
 *
 * Levels. 'lowest' starts one spacing above the lowest point (a cut at the lowest point is only the floor); `first` starts
 * there. Level k is start + k × spacing (a product, not a running sum, so no drift). Generated levels stop below the highest
 * point (the top is not an outline). An explicit `levels` list is cut as given, in order, and may touch the top.
 * More than `max` levels (2000) are refused before any work: the error carries the count (code 'too_many', count).
 *
 * A vertex exactly on the plane counts as above it (the plane is moved up by an infinitely small amount), so no triangle is
 * cut twice and a level on a flat face gives the outline of the solid below it. The limit of "a fixed tiny amount" without the
 * rounding it would bring: a level at a box's top face gives the box's rectangle, a level at its floor gives nothing.
 *
 * Points are welded to 1e-7 of the largest size to find shared edges. 64-bit numbers throughout.
 */
const AX = { x: 0, y: 1, z: 2 };

/** The triangles of a Mesh (or the Mesh-like with triangulate() and P) in world coordinates. */
export function trisOfMesh(mesh, m = null) {
  const T = mesh.triangulate(), P = mesh.P, hV = mesh.hV, out = [];
  const at = (h) => { const v = hV[h] * 3, x = P[v], y = P[v + 1], z = P[v + 2]; return m ? [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]] : [x, y, z]; };
  for (let k = 0; k < T.n; k++) out.push([at(T.tri[k * 3]), at(T.tri[k * 3 + 1]), at(T.tri[k * 3 + 2])]);
  return out;
}

function err(code, message, extra = {}) { return Object.assign(new Error(message), { code }, extra); }

/** How many levels a spacing and start make between the lowest and highest point (no cutting). Throws 'spacing' / 'first'. */
export function countLevels(lo, hi, o = {}) {
  const sp = o.spacing;
  // i18n-ignore: Error.message for developers and Node tests; the dialog checks the same limits first and says app.contours.bad_* / too_many
  if (!(sp > 0) || !Number.isFinite(sp)) throw err('spacing', 'spacing must be above zero');
  const start = o.first === undefined || o.first === 'lowest' ? lo + sp : o.first;
  // i18n-ignore: Error.message for developers and Node tests; the dialog checks the same limits first and says app.contours.bad_* / too_many
  if (!Number.isFinite(start)) throw err('first', 'first level must be a number');
  const eps = 1e-9 * Math.max(1, Math.abs(hi - lo));
  return hi - eps > start ? Math.floor((hi - eps - start) / sp) + 1 : 0;
}

/** The levels a request makes, without cutting: { levels: [numbers], lo, hi }. Throws 'too_many' (with count) above max. */
export function planLevels(tris, o = {}) {
  const a = AX[o.axis || 'z'];
  // i18n-ignore: Error.message for developers and Node tests; the dialog checks the same limits first and says app.contours.bad_* / too_many
  if (a === undefined) throw err('axis', 'axis must be x, y or z');
  let lo = Infinity, hi = -Infinity;
  for (const t of tris) for (let i = 0; i < 3; i++) { const v = t[i][a]; if (v < lo) lo = v; if (v > hi) hi = v; }
  if (!(lo <= hi)) return { levels: [], lo: 0, hi: 0 };
  const max = o.max ?? 2000;
  if (Array.isArray(o.levels)) {
    // i18n-ignore: Error.message for developers and Node tests; the dialog checks the same limits first and says app.contours.bad_* / too_many
    if (o.levels.length > max) throw err('too_many', 'too many levels', { count: o.levels.length, max });
    return { levels: o.levels.filter(Number.isFinite), lo, hi };
  }
  const count = countLevels(lo, hi, o);
  // i18n-ignore: Error.message for developers and Node tests; the dialog checks the same limits first and says app.contours.bad_* / too_many
  if (count > max) throw err('too_many', 'too many levels', { count, max });
  const start = o.first === undefined || o.first === 'lowest' ? lo + o.spacing : o.first;
  const levels = [];
  for (let k = 0; k < count; k++) levels.push(start + k * o.spacing);
  return { levels, lo, hi };
}

/** Cut the triangles at the levels. opts.progress(done, total) is called now and then; opts.stop() returning true ends early (levels so far). */
export function sliceLevels(tris, o = {}) {
  const a = AX[o.axis || 'z'];
  const { levels } = planLevels(tris, o);
  if (!levels.length) return [];
  // weld to find shared mesh edges
  let size = 0;
  for (const t of tris) for (let i = 0; i < 3; i++) for (let c = 0; c < 3; c++) size = Math.max(size, Math.abs(t[i][c]));
  const q = 1e-7 * Math.max(size, 1e-12);
  const ids = new Map(), pos = [];
  const vid = (p) => {
    const k = Math.round(p[0] / q) + ',' + Math.round(p[1] / q) + ',' + Math.round(p[2] / q);
    let i = ids.get(k);
    if (i === undefined) { i = pos.length; ids.set(k, i); pos.push(p); }
    return i;
  };
  const segs = levels.map(() => []);
  const l0 = levels[0], dl = levels.length > 1 ? (levels[levels.length - 1] - l0) / (levels.length - 1) : 0;
  const total = tris.length;
  for (let ti = 0; ti < total; ti++) {
    if (o.progress && ti % 50000 === 0) { o.progress(ti, total); if (o.stop?.()) return []; }
    const t = tris[ti], v = [vid(t[0]), vid(t[1]), vid(t[2])];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    const h = [pos[v[0]][a], pos[v[1]][a], pos[v[2]][a]];
    const zmin = Math.min(h[0], h[1], h[2]), zmax = Math.max(h[0], h[1], h[2]);
    // levels in range (explicit lists may be unsorted: scan all of them then)
    let k0 = 0, k1 = levels.length - 1;
    if (!Array.isArray(o.levels) && dl > 0) { k0 = Math.max(0, Math.floor((zmin - l0) / dl) - 1); k1 = Math.min(levels.length - 1, Math.ceil((zmax - l0) / dl) + 1); }
    for (let k = k0; k <= k1; k++) {
      const L = levels[k];
      if (L < zmin || L > zmax) continue;
      const up = [h[0] >= L, h[1] >= L, h[2] >= L];
      const n = up[0] + up[1] + up[2];
      if (n === 0 || n === 3) continue;
      // the two edges whose ends are on different sides
      const hits = [];
      for (let e = 0; e < 3; e++) {
        const i = e, j = (e + 1) % 3;
        if (up[i] === up[j]) continue;
        const A = v[i], B = v[j], lo = Math.min(A, B), hiI = Math.max(A, B);
        const pa = pos[A], pb = pos[B], za = h[i], zb = h[j];
        const s = (L - za) / (zb - za);
        const p = zb === L ? pb.slice() : za === L ? pa.slice() : [pa[0] + (pb[0] - pa[0]) * s, pa[1] + (pb[1] - pa[1]) * s, pa[2] + (pb[2] - pa[2]) * s];
        p[a] = L;
        hits.push({ key: lo * 4294967296 + hiI, p });
      }
      if (hits.length === 2) segs[k].push(hits);
    }
  }
  o.progress?.(total, total);
  const out = [];
  for (let k = 0; k < levels.length; k++) {
    if (o.stop?.()) break;
    out.push({ level: levels[k], n: k + 1, loops: chain(segs[k]) });
  }
  return out;
}

/** Chain segments [{key, p}, {key, p}] into loops through the shared edge keys; open chains start from an edge used once. */
function chain(segs) {
  const adj = new Map();
  segs.forEach((s, i) => { for (const e of s) { let l = adj.get(e.key); if (!l) adj.set(e.key, l = []); l.push(i); } });
  const used = new Uint8Array(segs.length), loops = [];
  const walk = (i0, startKey) => {
    const pts = [], keys = [];
    let i = i0, key = startKey;
    // start at `key` end of segment i0, go to its other end
    for (;;) {
      used[i] = 1;
      const s = segs[i], from = s[0].key === key ? 0 : 1, to = 1 - from;
      if (!pts.length) pts.push(s[from].p);
      pts.push(s[to].p); keys.push(s[to].key);
      key = s[to].key;
      const next = (adj.get(key) || []).find((j) => !used[j]);
      if (next === undefined) break;
      i = next;
    }
    return { pts, closedBy: key === startKey };
  };
  // open chains first
  for (const [key, l] of adj) if (l.length === 1 && !used[l[0]]) { const w = walk(l[0], key); loops.push(finish(w.pts, false)); }
  for (let i = 0; i < segs.length; i++) if (!used[i]) { const w = walk(i, segs[i][0].key); loops.push(finish(w.pts, true)); }
  return loops.filter(Boolean);
}
function finish(pts, closed) {
  const out = [];
  for (const p of pts) { const l = out[out.length - 1]; if (!l || Math.abs(l[0] - p[0]) + Math.abs(l[1] - p[1]) + Math.abs(l[2] - p[2]) > 1e-12) out.push(p); }
  if (closed && out.length > 1) { const f = out[0], l = out[out.length - 1]; if (Math.abs(l[0] - f[0]) + Math.abs(l[1] - f[1]) + Math.abs(l[2] - f[2]) <= 1e-12) out.pop(); }
  if (out.length < (closed ? 3 : 2)) return null;
  return { pts: out, closed };
}

const d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
/** Join open chains whose ends are within tol (greedy, nearest first, a chain's own ends too). → { loops, open }. */
export function joinOpen(loops, tol) {
  const closed = loops.filter((l) => l.closed), chains = loops.filter((l) => !l.closed).map((l) => l.pts.slice());
  const out = [];
  while (chains.length) {
    let c = chains.pop();
    for (;;) {
      if (c.length > 2 && d3(c[0], c[c.length - 1]) <= tol) { out.push({ pts: c, closed: true }); c = null; break; }
      let best = null, bd = tol;
      for (let i = 0; i < chains.length; i++) {
        const o = chains[i];
        for (const [x, y, how] of [[c[c.length - 1], o[0], 0], [c[c.length - 1], o[o.length - 1], 1], [c[0], o[o.length - 1], 2], [c[0], o[0], 3]]) {
          const d = d3(x, y); if (d <= bd) { bd = d; best = { i, how }; }
        }
      }
      if (!best) break;
      const o = chains.splice(best.i, 1)[0];
      c = best.how === 0 ? c.concat(o) : best.how === 1 ? c.concat(o.slice().reverse()) : best.how === 2 ? o.concat(c) : o.slice().reverse().concat(c);
    }
    if (c) out.push({ pts: c, closed: false });
  }
  const fixed = out.map((l) => (l.closed ? finish(l.pts.slice(0, d3(l.pts[0], l.pts[l.pts.length - 1]) <= 1e-12 ? -1 : undefined), true) : l)).filter(Boolean);
  return { loops: [...closed, ...fixed], open: fixed.filter((l) => !l.closed).length };
}

/**
 * Every level's loops moved to the ground (z = 0), side by side in rows, each level moved as one piece (a hole stays inside
 * its outline). Plane coordinates: axis z → (x, y); x → (y, z); y → (x, z). The label is a text position below the piece.
 */
export function layFlat(levels, gap, o = {}) {
  const a = AX[o.axis || 'z'], uv = a === 2 ? [0, 1] : a === 0 ? [1, 2] : [0, 2];
  const pieces = [];
  for (const L of levels) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const l of L.loops) for (const p of l.pts) { x0 = Math.min(x0, p[uv[0]]); x1 = Math.max(x1, p[uv[0]]); y0 = Math.min(y0, p[uv[1]]); y1 = Math.max(y1, p[uv[1]]); }
    if (x0 <= x1) pieces.push({ L, x0, y0, w: x1 - x0, h: y1 - y0 });
  }
  if (!pieces.length) return [];
  const big = Math.max(...pieces.map((p) => Math.max(p.w, p.h)));
  const th = o.textHeight || Math.max(gap * 0.6, big * 0.06);
  const band = th * 1.6;
  let area = 0; for (const p of pieces) area += (p.w + gap) * (p.h + gap + band);
  const rowW = Math.max(Math.max(...pieces.map((p) => p.w)), Math.sqrt(area) * 1.3);
  const out = [];
  let cx = 0, cy = 0, rowH = 0;
  for (const p of pieces) {
    if (cx > 0 && cx + p.w > rowW) { cx = 0; cy += rowH + gap; rowH = 0; }
    const dx = cx - p.x0, dy = cy + band - p.y0;
    const loops = p.L.loops.map((l) => ({ closed: l.closed, pts: l.pts.map((pt) => [pt[uv[0]] + dx, pt[uv[1]] + dy, 0]) }));
    out.push({ level: p.L.level, n: p.L.n, loops, label: { at: [cx + p.w / 2, cy + band * 0.15, 0], text: String(p.L.n), height: th }, box: { min: [cx, cy, 0], max: [cx + p.w, cy + band + p.h, 0] } });
    cx += p.w + gap; rowH = Math.max(rowH, p.h + band);
  }
  return out;
}
