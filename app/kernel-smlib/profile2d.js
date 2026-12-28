// SPDX-License-Identifier: Apache-2.0
// profile2d.js — exact regions of the plane bounded by lines and circle arcs, taken from distance definitions: the boundary of
// { p : inside(p) } among candidate curves (the source's own, their offsets, circles about their ends). Every candidate is cut at
// every meeting with every other; a piece is on the boundary when the two sides of it differ. No approximation: every piece is a
// piece of a candidate line or circle. DOM-free.
//
//   line(a, b) = { t: 'L', a, b }        arc(c, r, a0, sw) = { t: 'A', c, r, a0, sw }   counter-clockwise from a0 by sw ∈ (0, 2π]

const TAU = 2 * Math.PI;
export const line = (a, b) => ({ t: 'L', a, b });
export const arc = (c, r, a0, sw) => ({ t: 'A', c, r, a0, sw });
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const crs = (a, b) => a[0] * b[1] - a[1] * b[0];
export const len = (a) => Math.hypot(a[0], a[1]);
export const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const wrap = (a) => { const x = a % TAU; return x < 0 ? x + TAU : x; };

export function pointAt(c, u) {
  if (c.t === 'L') return [c.a[0] + (c.b[0] - c.a[0]) * u, c.a[1] + (c.b[1] - c.a[1]) * u];
  const a = c.a0 + c.sw * u; return [c.c[0] + c.r * Math.cos(a), c.c[1] + c.r * Math.sin(a)];
}
export function tangentAt(c, u) {
  if (c.t === 'L') { const d = sub(c.b, c.a); return mul(d, 1 / len(d)); }
  const a = c.a0 + c.sw * u; return [-Math.sin(a), Math.cos(a)];
}
export const lengthOf = (c) => (c.t === 'L' ? dist2(c.a, c.b) : c.r * c.sw);
export const startOf = (c) => pointAt(c, 0);
export const endOf = (c) => pointAt(c, 1);

/** The nearest point of the curve to p: { d, q, u, end } (end: the nearest is one of the curve's ends). */
export function nearest(c, p) {
  if (c.t === 'L') {
    const d = sub(c.b, c.a), u0 = dot(sub(p, c.a), d) / dot(d, d), u = Math.max(0, Math.min(1, u0)), q = pointAt(c, u);
    return { d: dist2(p, q), q, u, end: u0 <= 0 || u0 >= 1 };
  }
  const v = sub(p, c.c), l = len(v);
  if (l > 0) {
    const w = wrap(Math.atan2(v[1], v[0]) - c.a0);
    if (c.sw >= TAU - 1e-12 || w <= c.sw) return { d: Math.abs(l - c.r), q: add(c.c, mul(v, c.r / l)), u: w / c.sw, end: false };
  } else return { d: c.r, q: startOf(c), u: 0.5, end: false };
  const a = startOf(c), b = endOf(c), da = dist2(p, a), db = dist2(p, b);
  return da <= db ? { d: da, q: a, u: 0, end: true } : { d: db, q: b, u: 1, end: true };
}

/** Is p inside the closed set of curves (even-odd, along a ray at an angle no drawing is likely to use)? */
export function inside(curves, p) {
  const dir = [Math.cos(0.7390851332), Math.sin(0.7390851332)], n = [-dir[1], dir[0]];
  let hits = 0;
  for (const c of curves) {
    if (c.t === 'L') {
      const s0 = dot(sub(c.a, p), n), s1 = dot(sub(c.b, p), n);
      if ((s0 > 0) === (s1 > 0)) continue;
      const q = pointAt(c, s0 / (s0 - s1));
      if (dot(sub(q, p), dir) > 0) hits++;
    } else {
      const h = dot(sub(p, c.c), n);
      if (Math.abs(h) >= c.r) continue;
      const m = dot(sub(c.c, p), dir), w = Math.sqrt(c.r * c.r - h * h);
      for (const s of [m - w, m + w]) {
        if (!(s > 0)) continue;
        const q = sub(add(p, mul(dir, s)), c.c);
        const at = wrap(Math.atan2(q[1], q[0]) - c.a0);
        if (c.sw >= TAU - 1e-12 || at < c.sw) hits++;
      }
    }
  }
  return hits % 2 === 1;
}

/** The parameters (on a) where a meets b, touches it, or starts to run along it. */
function cuts(a, b, eps) {
  const out = [];
  const onA = (p) => { const n = nearest(a, p); if (n.d <= eps) out.push(n.u); };
  onA(startOf(b)); onA(endOf(b));
  const hit = (p) => { if (nearest(b, p).d <= eps) onA(p); };
  if (a.t === 'L' && b.t === 'L') {
    const d = sub(a.b, a.a), e = sub(b.b, b.a), den = crs(d, e);
    if (Math.abs(den) > 1e-12 * len(d) * len(e)) hit(pointAt(a, crs(sub(b.a, a.a), e) / den));
  } else if (a.t === 'L' || b.t === 'L') {
    const l = a.t === 'L' ? a : b, o = a.t === 'L' ? b : a;
    const d = sub(l.b, l.a), L = len(d), e = mul(d, 1 / L), m = dot(sub(o.c, l.a), e), foot = add(l.a, mul(e, m)), h = dist2(foot, o.c);
    if (h <= o.r + eps) {
      const w = h >= o.r - eps ? 0 : Math.sqrt(o.r * o.r - h * h);
      for (const s of w ? [-w, w] : [0]) hit(add(foot, mul(e, s)));
    }
  } else {
    const D = sub(b.c, a.c), d = len(D);
    if (d > eps && d <= a.r + b.r + eps && d >= Math.abs(a.r - b.r) - eps) {
      const x = (d * d + a.r * a.r - b.r * b.r) / (2 * d), h2 = a.r * a.r - x * x, h = h2 > 0 ? Math.sqrt(h2) : 0;
      const e = mul(D, 1 / d), m = add(a.c, mul(e, x)), n = [-e[1], e[0]];
      const tang = Math.abs(d - (a.r + b.r)) <= eps || Math.abs(d - Math.abs(a.r - b.r)) <= eps;
      for (const s of tang || !h ? [0] : [-h, h]) hit(add(m, mul(n, s)));
    }
  }
  return out;
}

const part = (c, u0, u1) => (c.t === 'L' ? line(pointAt(c, u0), pointAt(c, u1)) : arc(c.c, c.r, wrap(c.a0 + c.sw * u0), c.sw * (u1 - u0)));
export const reversed = (p) => ({ c: p.c, back: !p.back });
const from = (p) => (p.back ? endOf(p.c) : startOf(p.c));
const to = (p) => (p.back ? startOf(p.c) : endOf(p.c));
const heading = (p, u) => { const t = tangentAt(p.c, p.back ? 1 - u : u); return p.back ? mul(t, -1) : t; };

/**
 * The boundary of the region `pred` as closed loops of directed pieces { c, back }, the region on the left of each. `pred` must
 * change only across the candidate curves. eps: what counts as the same point. null when the pieces do not close up.
 */
export function region(cands, pred, eps) {
  const pieces = [];
  for (const a of cands) {
    if (!(lengthOf(a) > eps)) continue;
    const us = [0, 1];
    for (const b of cands) if (b !== a && lengthOf(b) > eps) us.push(...cuts(a, b, eps));
    us.sort((x, y) => x - y);
    const du = eps / lengthOf(a), keep = [us[0]];
    for (const u of us) if (u - keep[keep.length - 1] > du * 4) keep.push(u);
    keep[keep.length - 1] = 1;
    for (let i = 0; i + 1 < keep.length; i++) {
      const c = part(a, keep[i], keep[i + 1]);
      if (lengthOf(c) > eps * 4) pieces.push(c);
    }
  }
  const out = [], seen = [];
  for (const c of pieces) {
    const m = pointAt(c, 0.5), t = tangentAt(c, 0.5), n = [-t[1], t[0]], h = eps * 20;
    const L = pred(add(m, mul(n, h))), R = pred(sub(m, mul(n, h)));
    if (L === R) continue;
    if (seen.some((s) => dist2(s.m, m) <= eps * 8 && dist2(s.a, startOf(c)) + dist2(s.b, endOf(c)) <= eps * 16 || dist2(s.m, m) <= eps * 8 && dist2(s.a, endOf(c)) + dist2(s.b, startOf(c)) <= eps * 16)) continue;
    seen.push({ m, a: startOf(c), b: endOf(c) });
    out.push({ c, back: !L });
  }
  const used = new Set(), loops = [];
  const same = (p, q) => dist2(p, q) <= eps * 16;
  for (const first of out) {
    if (used.has(first)) continue;
    const loop = [first]; used.add(first);
    let cur = first;
    for (let guard = 0; !same(to(cur), from(first)) || loop.length === 0; guard++) {
      if (guard > out.length) return null;
      const next = out.filter((p) => !used.has(p) && same(from(p), to(cur)));
      if (!next.length) return null;
      // the region is on the left: of the ways on, the one turning most to the left (seen a little way along each)
      const h = heading(cur, 1), turn = (p) => {
        const s = Math.min(0.5, (eps * 1000) / lengthOf(p.c)), q = pointAt(p.c, p.back ? 1 - s : s), v = sub(q, from(p));
        return Math.atan2(crs(h, v), dot(h, v));
      };
      next.sort((a, b) => turn(b) - turn(a));
      cur = next[0]; used.add(cur); loop.push(cur);
    }
    loops.push(loop);
  }
  return loops;
}

export { from as pieceFrom, to as pieceTo, heading as pieceHeading };

/** Neighbouring pieces of one line or one circle made one. */
export function merged(loop, eps) {
  const list = loop.slice();
  const join = (p, q) => {
    if (p.c.t === 'L' && q.c.t === 'L') {
      const a = from(p), b = to(p), c = to(q), d = sub(c, a), l = len(d);
      if (l > eps && Math.abs(crs(d, sub(b, a))) / l <= eps && dot(sub(b, a), sub(c, b)) > 0) return { c: line(a, c), back: false };
    } else if (p.c.t === 'A' && q.c.t === 'A' && p.back === q.back && dist2(p.c.c, q.c.c) <= eps && Math.abs(p.c.r - q.c.r) <= eps && p.c.sw + q.c.sw <= TAU + 1e-9) {
      const first = p.back ? q.c : p.c;
      return { c: arc(p.c.c, p.c.r, first.a0, Math.min(TAU, p.c.sw + q.c.sw)), back: p.back };
    }
    return null;
  };
  for (let i = 0; i < list.length && list.length > 1;) {
    const j = (i + 1) % list.length, m = join(list[i], list[j]);
    if (m) { list[i] = m; list.splice(j, 1); if (j < i) i--; } else i++;
  }
  return list;
}

/** Where two lines or circles, run on, meet: the meeting nearest `near` (or null). */
export function meet(a, b, near) {
  const lineOf = (c) => ({ p: c.a, d: mul(sub(c.b, c.a), 1 / dist2(c.a, c.b)) });
  let pts = [];
  if (a.t === 'L' && b.t === 'L') {
    const x = lineOf(a), y = lineOf(b), den = crs(x.d, y.d);
    if (Math.abs(den) > 1e-9) pts = [add(x.p, mul(x.d, crs(sub(y.p, x.p), y.d) / den))];
  } else if (a.t === 'L' || b.t === 'L') {
    const x = lineOf(a.t === 'L' ? a : b), o = a.t === 'L' ? b : a, m = dot(sub(o.c, x.p), x.d), foot = add(x.p, mul(x.d, m)), h = dist2(foot, o.c);
    if (h <= o.r * (1 + 1e-12)) { const w = Math.sqrt(Math.max(0, o.r * o.r - h * h)); pts = [add(foot, mul(x.d, w)), add(foot, mul(x.d, -w))]; }
  } else {
    const D = sub(b.c, a.c), d = len(D);
    if (d > 0 && d <= (a.r + b.r) * (1 + 1e-12) && d >= Math.abs(a.r - b.r) * (1 - 1e-12)) {
      const x = (d * d + a.r * a.r - b.r * b.r) / (2 * d), h = Math.sqrt(Math.max(0, a.r * a.r - x * x)), e = mul(D, 1 / d), m = add(a.c, mul(e, x)), n = [-e[1], e[0]];
      pts = [add(m, mul(n, h)), add(m, mul(n, -h))];
    }
  }
  pts.sort((p, q) => dist2(p, near) - dist2(q, near));
  return pts[0] || null;
}
