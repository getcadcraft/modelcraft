/* SPDX-License-Identifier: Apache-2.0 */
/**
 * support-rib.js — Support rib (0.13 MW.111): a thin wall that stands on the bed under a tilted part, stops a gap below its
 * underside and touches it at a row of small teeth, so it snaps off after printing. No DOM, no manifold, no boolean: each rib
 * is one closed prism built from its own polygons. Millimetres, Z up; the triangles are [[p, p, p] …] with p = [x, y, z]
 * wound counter-clockwise seen from outside (the caller converts from the model's metres).
 *
 *   ribLine(tris, {direction: 'long' | 'x' | 'y', shift = 0})
 *       → {o: [x, y], u: [ux, uy], from, to}: the line of the rib in plan, o + s·u. 'long' = the principal direction of the
 *         plan shadow (2 × 2 covariance of the vertices' x, y; a tie → x). It goes through the middle of the plan box, moved
 *         sideways (along (−uy, ux)) by `shift` (origin rounded to 0.001 mm); from..to is the extent of the solid along it (s from o).
 *   ribProfile(T, line, {step = 0.5, bedZ, gap = 0.2, foot: {height}})
 *       → {line, bedZ, step, spans: [{s: Float64Array, z: Float64Array}]}: at every `step` a ray straight up from below the
 *         bed (print-geom.js) gives the underside z; samples that miss the solid, or where the underside is less than
 *         foot.height + 2·gap above the bed (the part stands on the bed there), split the line into spans.
 *   ribSolid(profile, {thickness = 0.8, gap = 0.2, tooth: {width = 0.6, every = 5}, foot: {width = 4, height = 0.4}})
 *       → {ok: true, tris, stats: {length, height, volume, teeth, spans}} | {ok: false, code: 'flat' | 'too-fine'}
 *         One closed solid for all spans (spans are separate shells). Built WITHOUT a boolean: the wall's side faces start at
 *         the foot's top; the foot is its bottom face, its two sides, two top strips on either side of the wall and the end
 *         caps (one inverted-T polygon each). Teeth: the wall's top line steps up to underside + 0.05 over `tooth.width`
 *         at every `every` mm from the span's start, and at its end when the last gap is at least one tooth wide, so
 *         teeth = floor(length / every) + 1, or + 2 with the end tooth.
 *   ribs(tris, opts) → {ok, ribs: [{tris, stats, line}], stats: {length, height, volume, teeth, spans, ribs}} | {ok: false, code}
 *         opts: direction, shift, count = 1, spacing, bedZ (default the lowest point), + ribProfile's and ribSolid's.
 *         code 'not-solid' (the triangles leave an open edge), 'flat', 'too-fine' (over 200000 triangles).
 */
import { triMesh, rayNearest } from './print-geom.js';

export const TOOTH_REACH = 0.05;   // mm a tooth reaches into the part, so the slicer joins it
export const MAX_TRIS = 200000;

export function ribLine(tris, { direction = 'long', shift = 0 } = {}) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, n = 0;
  for (const t of tris) for (const p of t) {
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let u = [1, 0];
  if (direction === 'y') u = [0, 1];
  else if (direction === 'long') {
    // covariance of the distinct vertices (a corner shared by six triangles counts once) about their mean
    const seen = new Map();
    for (const t of tris) for (const p of t) seen.set(Math.round(p[0] * 1e4) + ',' + Math.round(p[1] * 1e4), p);
    let mx = 0, my = 0;
    for (const p of seen.values()) { mx += p[0]; my += p[1]; n++; }
    mx /= n; my /= n;
    let a = 0, b = 0, c = 0;
    for (const p of seen.values()) { const dx = p[0] - mx, dy = p[1] - my; a += dx * dx; b += dy * dy; c += dx * dy; }
    const scale = Math.max(a, b, 1e-30);
    if (Math.abs(c) > 1e-9 * scale || Math.abs(a - b) > 1e-9 * scale) {
      const th = 0.5 * Math.atan2(2 * c, a - b);   // the major axis
      u = [Math.cos(th), Math.sin(th)];
      if (Math.abs(u[0]) < 1e-12) u[0] = 0;
      if (Math.abs(u[1]) < 1e-12) u[1] = 0;
    }
    if (u[0] < 0 || (u[0] === 0 && u[1] < 0)) u = [-u[0], -u[1]];
  }
  // the line's origin sits on the model's 1 µm grid, so a wall along X or Y has faces on the grid too (solids.js rounds to it)
  const g = (v) => Math.round(v * 1e3) / 1e3;
  const o = [g(cx - u[1] * shift), g(cy + u[0] * shift)];
  let lo = Infinity, hi = -Infinity;
  for (const t of tris) for (const p of t) { const s = (p[0] - o[0]) * u[0] + (p[1] - o[1]) * u[1]; if (s < lo) lo = s; if (s > hi) hi = s; }
  return { o, u, from: lo, to: hi };
}

export function meshOf(tris) {
  const P = new Float64Array(tris.length * 9), I = new Uint32Array(tris.length * 3);
  tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { P.set(t[k], i * 9 + k * 3); I[i * 3 + k] = i * 3 + k; } });
  return { positions: P, indices: I };
}

export function ribProfile(T, line, { step = 0.5, bedZ = null, gap = 0.2, foot = {}, minLen = 2 } = {}) {
  const fh = foot.height ?? 0.4, bed = bedZ ?? T.lo[2];
  const z0 = Math.min(T.lo[2], bed) - 1, minH = fh + 2 * gap;
  const len = line.to - line.from, n = Math.max(1, Math.ceil(len / step - 1e-9));
  const spans = [];
  let cur = null;
  for (let i = 0; i <= n; i++) {
    const s = i === n ? line.to : line.from + (len * i) / n;
    const d = rayNearest(T, line.o[0] + line.u[0] * s, line.o[1] + line.u[1] * s, z0, 0, 0, 1, 0, Infinity, -1, null);
    const z = d < 0 ? NaN : z0 + d;
    if (d >= 0 && z - bed >= minH) { if (!cur) spans.push(cur = { s: [], z: [] }); cur.s.push(s); cur.z.push(z); } else cur = null;
  }
  return { line, bedZ: bed, step, spans: spans.filter((sp) => sp.s.length >= 2 && sp.s[sp.s.length - 1] - sp.s[0] >= minLen).map((sp) => ({ s: Float64Array.from(sp.s), z: Float64Array.from(sp.z) })) };
}

// Douglas–Peucker on [s, z] points, ends kept
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    let worst = -1, wd = tol;
    const [ax, az] = pts[a], dx = pts[b][0] - ax, dz = pts[b][1] - az, l = Math.hypot(dx, dz) || 1e-30;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / l; if (d > wd) { wd = d; worst = i; } }
    if (worst >= 0) { keep[worst] = 1; st.push([a, worst], [worst, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const lerpAt = (sp, s) => {   // the underside at s along a span (linear between samples)
  const S = sp.s, Z = sp.z;
  let lo = 0, hi = S.length - 1;
  if (s <= S[0]) return Z[0];
  if (s >= S[hi]) return Z[hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
  const f = (s - S[lo]) / (S[hi] - S[lo]);
  return Z[lo] + (Z[hi] - Z[lo]) * f;
};

/** The wall's top line over a span: [[s, z] …] left to right, a jump = two points with the same s. Also the tooth count. */
export function wallTop(sp, { gap, tooth, simplifyTol = 0.01 }) {
  const s0 = sp.s[0], s1 = sp.s[sp.s.length - 1], L = s1 - s0;
  const w = Math.min(tooth.width, L), every = Math.max(tooth.every, 1e-6);
  const centres = [];
  const k = Math.floor(L / every + 1e-9);
  for (let i = 0; i <= k; i++) centres.push(s0 + i * every);
  if (L - k * every >= w - 1e-9 && L - k * every > 1e-9) centres.push(s1);
  // tooth intervals clamped to the span; overlapping ones merged
  const iv = [];
  for (const c of centres) {
    let A = c - w / 2, B = c + w / 2;
    if (A < s0) { A = s0; B = s0 + w; }
    if (B > s1) { B = s1; A = s1 - w; }
    if (iv.length && A <= iv[iv.length - 1][1] + 1e-9) iv[iv.length - 1][1] = Math.max(iv[iv.length - 1][1], B); else iv.push([A, B]);
  }
  const brk = new Set(Array.from(sp.s));
  for (const [a, b] of iv) { brk.add(a); brk.add(b); }
  const xs = [...brk].sort((p, q) => p - q);
  const inTooth = (s) => iv.some(([a, b]) => s > a + 1e-12 && s < b - 1e-12);
  const pts = [];   // [s, z, tooth?]
  for (let i = 0; i < xs.length; i++) {
    const s = xs[i], u = lerpAt(sp, s);
    const before = i > 0 ? inTooth((xs[i - 1] + s) / 2) : null, after = i < xs.length - 1 ? inTooth((s + xs[i + 1]) / 2) : null;
    const lvl = (t) => u + (t ? TOOTH_REACH : -gap);
    if (before === null) pts.push([s, lvl(after), after ? 1 : 0]);
    else if (after === null) pts.push([s, lvl(before), before ? 1 : 0]);
    else if (before === after) pts.push([s, lvl(before), before ? 1 : 0]);
    else { pts.push([s, lvl(before), before ? 1 : 0]); pts.push([s, lvl(after), after ? 1 : 0]); }
  }
  // simplify each run between jumps
  const out = [];
  let run = [];
  const flush = () => { for (const p of simplify(run, simplifyTol)) out.push(p); run = []; };
  for (let i = 0; i < pts.length; i++) {
    run.push(pts[i]);
    if (i + 1 < pts.length && pts[i + 1][0] === pts[i][0]) flush();
  }
  flush();
  return { top: out.map((p) => [p[0], p[1]]), teeth: iv.length, from: s0, to: s1 };
}

export function ribSolid(profile, { thickness = 0.8, gap = 0.2, tooth = {}, foot = {} } = {}) {
  const tw = tooth.width ?? 0.6, every = tooth.every ?? 5, fw = foot.width ?? 4, fh = foot.height ?? 0.4;
  const hasFoot = fw > thickness + 1e-9 && fh > 0;
  const { line, bedZ } = profile, [ox, oy] = line.o, [ux, uy] = line.u, nx = -uy, ny = ux;
  const W = (s, y, z) => [ox + ux * s + nx * y, oy + uy * s + ny * y, z];
  const tris = [];
  let teeth = 0, length = 0, height = 0, nspans = 0;
  const poly = (pts, want) => {   // a convex planar polygon with maybe collinear corners: a fan from a corner that gives only real triangles
    const q = pts.map((p) => W(p[0], p[1], p[2] + bedZ)), n = q.length;
    const cross = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    const wantW = [want[0] * ux + want[1] * nx, want[0] * uy + want[1] * ny, want[2]];
    for (let a = 0; a < n; a++) {
      const f = [];
      let good = true;
      for (let i = 1; i < n - 1 && good; i++) {
        const A = q[a], B = q[(a + i) % n], C = q[(a + i + 1) % n], c = cross(A, B, C);
        if (Math.hypot(c[0], c[1], c[2]) < 1e-12) good = false;
        else f.push(c[0] * wantW[0] + c[1] * wantW[1] + c[2] * wantW[2] >= 0 ? [A, B, C] : [A, C, B]);
      }
      if (good) { tris.push(...f); return; }
    }
  };
  for (const sp of profile.spans) {
    const wt = wallTop(sp, { gap, tooth: { width: tw, every }, simplifyTol: 0.01 });
    nspans++; teeth += wt.teeth; length += wt.to - wt.from;
    for (let i = 0; i < sp.s.length; i++) height = Math.max(height, sp.z[i] - gap - bedZ);
    const top = wt.top.map(([s, z]) => [s, z - bedZ]), t2 = thickness / 2, f2 = fw / 2;   // heights from the bed up, f2 = fw / 2;
    const zb = hasFoot ? fh : 0;   // the wall's bottom: the foot's top, or the bed
    const xs = [...new Set(top.map((p) => p[0]))];
    // sides of the wall (y = ±t/2): between consecutive x, the region from zb to the top line, with the jump's corner kept
    const first = (x) => top.find((p) => p[0] === x)[1], last = (x) => top.findLast((p) => p[0] === x)[1];
    for (const sgn of [-1, 1]) {
      const y = sgn * t2;
      for (let i = 0; i + 1 < xs.length; i++) {
        const xa = xs[i], xb = xs[i + 1];
        const za = last(xa), zr = first(xb);       // the line leaves xa at za and arrives at xb at zr
        const prev = first(xa), next = last(xb);   // the other end of a jump at xa / at xb
        // a jump's vertical face spans prev..za (at xa) or zr..next (at xb): the lower piece's edge gets a corner at the other height
        const right = [[xb, y, zr]].concat(next < zr ? [[xb, y, next]] : []).sort((p, q) => p[2] - q[2]);
        const left = [[xa, y, za]].concat(prev < za ? [[xa, y, prev]] : []).sort((p, q) => q[2] - p[2]);
        poly([[xa, y, zb], [xb, y, zb], ...right.filter((p) => p[2] > zb), ...left.filter((p) => p[2] > zb)], [0, sgn, 0]);
      }
    }
    // the top line's faces
    for (let i = 0; i + 1 < top.length; i++) {
      const [sa, za] = top[i], [sb, zb2] = top[i + 1];
      if (sa === sb) { if (zb2 !== za) poly([[sa, -t2, za], [sa, t2, za], [sa, t2, zb2], [sa, -t2, zb2]], [zb2 > za ? -1 : 1, 0, 0]); continue; }
      poly([[sa, -t2, za], [sa, t2, za], [sb, t2, zb2], [sb, -t2, zb2]], [-(zb2 - za), 0, sb - sa]);
    }
    if (hasFoot) {
      for (let i = 0; i + 1 < xs.length; i++) {
        const xa = xs[i], xb = xs[i + 1];
        poly([[xa, -f2, 0], [xb, -f2, 0], [xb, f2, 0], [xa, f2, 0]], [0, 0, -1]);                                  // bottom
        poly([[xa, -f2, 0], [xb, -f2, 0], [xb, -f2, fh], [xa, -f2, fh]], [0, -1, 0]);                              // sides
        poly([[xa, f2, 0], [xb, f2, 0], [xb, f2, fh], [xa, f2, fh]], [0, 1, 0]);
        poly([[xa, -f2, fh], [xb, -f2, fh], [xb, -t2, fh], [xa, -t2, fh]], [0, 0, 1]);                             // strips beside the wall
        poly([[xa, t2, fh], [xb, t2, fh], [xb, f2, fh], [xa, f2, fh]], [0, 0, 1]);
      }
    } else {
      for (let i = 0; i + 1 < xs.length; i++) poly([[xs[i], -t2, 0], [xs[i + 1], -t2, 0], [xs[i + 1], t2, 0], [xs[i], t2, 0]], [0, 0, -1]);
    }
    // end caps
    for (const [s, dir, zt] of [[xs[0], -1, top[0][1]], [xs[xs.length - 1], 1, top[top.length - 1][1]]]) {
      if (hasFoot) {
        const A = [s, -f2, 0], B = [s, f2, 0], C = [s, f2, fh], D = [s, t2, fh], E = [s, t2, zt], F = [s, -t2, zt], G = [s, -t2, fh], H = [s, -f2, fh];
        for (const tr of [[A, B, D], [A, D, G], [A, G, H], [B, C, D], [G, D, E], [G, E, F]]) poly(tr, [dir, 0, 0]);
      } else poly([[s, -t2, 0], [s, t2, 0], [s, t2, zt], [s, -t2, zt]], [dir, 0, 0]);
    }
    if (tris.length > MAX_TRIS) return { ok: false, code: 'too-fine' };
  }
  if (!nspans) return { ok: false, code: 'flat' };
  let volume = 0;
  for (const [a, b, c] of tris) volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  return { ok: true, tris, stats: { length, height, volume, teeth, spans: nspans } };
}

function closedTris(tris) {
  const key = (p) => p.map((x) => Math.round(x * 1e5)).join(',');
  const e = new Map();
  for (const [a, b, c] of tris) for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = key(p) + '>' + key(q); e.set(k, (e.get(k) || 0) + 1); }
  for (const [k, n] of e) { const [p, q] = k.split('>'); if (n !== 1 || e.get(q + '>' + p) !== 1) return false; }
  return true;
}

export function ribs(tris, opts = {}) {
  const { direction = 'long', shift = 0, count = 1, spacing = 10, bedZ = null, step = 0.5, thickness = 0.8, gap = 0.2, tooth = {}, foot = {} } = opts;
  if (!tris.length || !closedTris(tris)) return { ok: false, code: 'not-solid' };
  if (tris.length > MAX_TRIS) return { ok: false, code: 'too-fine' };
  const T = triMesh(meshOf(tris));
  const out = [], tot = { length: 0, height: 0, volume: 0, teeth: 0, spans: 0, ribs: 0 };
  let code = 'flat';
  for (let k = 0; k < count; k++) {
    const line = ribLine(tris, { direction, shift: shift + (k - (count - 1) / 2) * spacing });
    const prof = ribProfile(T, line, { step, bedZ, gap, foot });
    const r = ribSolid(prof, { thickness, gap, tooth, foot });
    if (!r.ok) { if (r.code !== 'flat') code = r.code; continue; }
    out.push({ tris: r.tris, stats: r.stats, line });
    tot.length += r.stats.length; tot.height = Math.max(tot.height, r.stats.height); tot.volume += r.stats.volume; tot.teeth += r.stats.teeth; tot.spans += r.stats.spans; tot.ribs++;
  }
  if (!out.length) return { ok: false, code };
  return { ok: true, ribs: out, stats: tot };
}
