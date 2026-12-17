/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grow/branching.js — plants from branching rules, DOM-free. Our own design: a plant is a few numbers (the recipe) and a
 * seed; the same recipe always gives the same mesh.
 *
 * The wood is closed: a branch is a tube of 8-sided rings; where a side branch starts, two rings by two sides are left out
 * of the parent's wall and the child's tube grows from the eight points round that opening, so parent and child share
 * them (a joined fork, every edge on exactly two faces). Leaves are flat diamond cards of their own.
 *
 *   PRESETS · LIMITS · newPlant(preset, seed) · cleanPlant(x) (untrusted; null when unusable)
 *   growPlant(plant) → Mesh.fromArrays' shape + {triangles, woodFaces, branches, leaves}
 */
import { rng, Faces } from './rand.js';

export const PRESETS = ['broadleaf', 'conifer', 'shrub', 'palm', 'vine'];
export const LIMITS = { seed: 2147483647, height: [0.05, 100], radius: [0.001, 5], levels: [1, 4], branches: [0, 8], angle: [10, 110], droop: [0, 1], upward: [0, 1], leaves: [0, 60], leafSize: [0.005, 3], branchesMade: 1500, path: 400 };
const DEF = {
  broadleaf: { height: 6, radius: 0.18, levels: 3, branches: 5, angle: 50, droop: 0.15, upward: 0.35, leaves: 22, leafSize: 0.24, leaf: '#4f8f3a', bark: '#6b4f36' },
  conifer: { height: 7, radius: 0.16, levels: 2, branches: 8, angle: 85, droop: 0.3, upward: 0.1, leaves: 56, leafSize: 0.32, leaf: '#2f5d3a', bark: '#5a4030' },
  shrub: { height: 1.2, radius: 0.035, levels: 3, branches: 3, angle: 45, droop: 0.1, upward: 0.4, leaves: 14, leafSize: 0.07, leaf: '#5c9a45', bark: '#6b5238' },
  palm: { height: 5, radius: 0.17, levels: 1, branches: 8, angle: 55, droop: 0.6, upward: 0.2, leaves: 24, leafSize: 0.6, leaf: '#4c8c3c', bark: '#7a654a' },
  vine: { height: 3, radius: 0.02, levels: 2, branches: 6, angle: 60, droop: 0.35, upward: 0.1, leaves: 7, leafSize: 0.09, leaf: '#3f7f3f', bark: '#5d5a32' },
};
const SIDES = 8;

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 1]; };
/** A unit vector square to d, near `like` when given. */
const square = (d, like = null) => {
  if (like) { const v = sub(like, mul(d, dot(like, d))); if (Math.hypot(...v) > 1e-9) return norm(v); }
  return norm(Math.abs(d[2]) < 0.9 ? cross(d, [0, 0, 1]) : cross(d, [1, 0, 0]));
};

export function newPlant(preset = 'broadleaf', seed = 1) {
  const p = PRESETS.includes(preset) ? preset : 'broadleaf';
  return { kind: 'plant', preset: p, seed, ...DEF[p] };
}
const num = (v, [lo, hi], d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const hex = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
export function cleanPlant(x) {
  if (!x || typeof x !== 'object' || x.kind !== 'plant' || !PRESETS.includes(x.preset)) return null;
  const D = DEF[x.preset], L = LIMITS;
  const out = {
    kind: 'plant', preset: x.preset, seed: Math.round(num(x.seed, [0, L.seed], 1)), height: num(x.height, L.height, D.height), radius: num(x.radius, L.radius, D.radius),
    levels: Math.round(num(x.levels, L.levels, D.levels)), branches: Math.round(num(x.branches, L.branches, D.branches)), angle: num(x.angle, L.angle, D.angle),
    droop: num(x.droop, L.droop, D.droop), upward: num(x.upward, L.upward, D.upward), leaves: Math.round(num(x.leaves, L.leaves, D.leaves)),
    leafSize: num(x.leafSize, L.leafSize, D.leafSize), leaf: hex(x.leaf, D.leaf), bark: hex(x.bark, D.bark),
  };
  if (x.preset === 'vine' && Array.isArray(x.path)) {
    const path = x.path.slice(0, L.path).filter((q) => Array.isArray(q) && q.length === 3 && q.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e6)).map((q) => q.slice());
    if (path.length > 1) out.path = path;
  }
  return out;
}

/** A polyline with lengths: at(s) → {p, d}. */
function line(pts) {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1])));
  const length = s[s.length - 1];
  return {
    length, marks: s,
    at(x) {
      let i = 1;
      while (i < pts.length - 1 && s[i] < x) i++;
      const seg = s[i] - s[i - 1], f = seg > 0 ? Math.min(1, Math.max(0, (x - s[i - 1]) / seg)) : 0;
      return { p: add(pts[i - 1], mul(sub(pts[i], pts[i - 1]), f)), d: norm(sub(pts[i], pts[i - 1])) };
    },
  };
}
/** The way a branch goes: it leaves along dir, bends up (toward light) and droops more the further out it is. */
function course(from, dir, length, S, R, { bend = 1, wander = 0.09 } = {}) {
  const n = 14, pts = [from];
  let d = dir, p = from;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    d = norm(add(d, [(R() - 0.5) * wander, (R() - 0.5) * wander, bend * (S.upward * 0.16 - S.droop * 0.34 * t) + (R() - 0.5) * wander * 0.5]));
    p = add(p, mul(d, length / n));
    pts.push(p);
  }
  return line(pts);
}

export function growPlant(plant) {
  const S = cleanPlant(plant) || newPlant();
  const R = rng(S.seed);
  const out = new Faces([S.bark, S.leaf]);
  const stats = { branches: 0, leaves: 0 };
  let woodFaces = 0;

  const leaf = (at, dir, size) => {
    const d = norm(dir), side = square(d, cross(d, [0, 0, 1])), up = cross(side, d);
    const tilt = (R() - 0.5) * 1.6, s = add(mul(side, Math.cos(tilt)), mul(up, Math.sin(tilt)));
    const w = size * (S.preset === 'conifer' ? 0.14 : 0.3), mid = add(at, mul(d, size * 0.45));
    const card = [out.point(...at), out.point(...add(mid, mul(s, w))), out.point(...add(at, mul(d, size))), out.point(...add(mid, mul(s, -w)))];
    out.sheet([card], 1, norm(cross(s, d)), Math.max(0.0015, size * 0.012));
    stats.leaves++;
  };
  const leavesAlong = (L, from, count, size) => {
    for (let i = 0; i < count; i++) {
      const last = i === count - 1, { p, d } = L.at(L.length * (last ? 1 : from + (1 - from) * R()));
      const az = R() * Math.PI * 2, u = square(d), v = cross(d, u), r = add(mul(u, Math.cos(az)), mul(v, Math.sin(az)));
      leaf(p, last ? d : add(add(mul(d, 0.5), r), [0, 0, -S.droop * 0.5]), size * (0.7 + R() * 0.6));
    }
  };

  /**
   * One branch. base: {ring: [8 point numbers], at, u} for a fork (its opening), or {at} for a stem off the ground.
   * L: the way it goes; r0 → r1 the radius; kids: [{t, turn, len, r}] side branches wanted; each may be a pair.
   */
  const tube = (L, r0, r1, base, kids) => {
    stats.branches++;
    // where the rings are: regular ones, and three round every fork (clear of each other)
    const len = L.length, holes = [];
    kids.sort((a, b) => a.t - b.t);
    let edge = len * 0.04;
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i], s = k.t * len, next = i + 1 < kids.length ? kids[i + 1].t * len : len;
      const h = Math.min(k.r * 0.8, (s - edge) * 0.9, (next - s) * 0.45, (len - s) * 0.9);
      if (h <= len * 1e-4) continue;
      holes.push({ ...k, s, h });
      edge = s + h;
    }
    const marks = [], n = L.rings || 7;
    for (let i = 0; i <= n; i++) { const s = (len * i) / n; if (!holes.some((o) => s > o.s - o.h - len * 0.02 && s < o.s + o.h + len * 0.02)) marks.push({ s }); }
    for (const o of holes) marks.push({ s: o.s - o.h }, { s: o.s, hole: o }, { s: o.s + o.h });
    marks.sort((a, b) => a.s - b.s);
    const rings = [];
    let u = base.u || square(L.at(0).d);
    for (const m of marks) {
      if (base.ring && m.s <= 0) continue;   // a fork's opening is its first ring
      const { p, d } = L.at(m.s), r = r0 + (r1 - r0) * (m.s / len);
      u = square(d, u);
      const v = cross(d, u), a0 = base.ring ? base.turn : 0;
      const ring = [];
      for (let k = 0; k < SIDES; k++) { const a = a0 + (k * 2 * Math.PI) / SIDES; ring.push(out.point(...add(p, mul(add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), r)))); }
      rings.push({ ring, p, d, u, r, hole: m.hole });
    }
    if (base.ring) rings.unshift({ ring: base.ring });
    else out.face(rings[0].ring.slice().reverse(), 0), woodFaces++;

    const open = new Set();
    const forks = [];
    rings.forEach((g, i) => {
      if (!g.hole || i < 1 || i > rings.length - 2) return;
      // which way this fork points, round the branch
      const az = g.hole.turn, v = cross(g.d, g.u);
      const j = ((Math.round((az / (2 * Math.PI)) * SIDES) - 1) % SIDES + SIDES) % SIDES;
      for (let q = 0; q < 2; q++) for (const row of [i - 1, i]) open.add(row * SIDES + ((j + q) % SIDES));
      const at = (row, q) => rings[row].ring[(j + q) % SIDES];
      const loop = [at(i - 1, 0), at(i - 1, 1), at(i - 1, 2), at(i, 2), at(i + 1, 2), at(i + 1, 1), at(i + 1, 0), at(i, 0)];
      const mid = ((j + 1) * 2 * Math.PI) / SIDES;
      const radial = add(mul(g.u, Math.cos(mid)), mul(v, Math.sin(mid)));
      forks.push({ kid: g.hole, loop, at: add(g.p, mul(radial, g.r)), radial, along: g.d, rp: g.r });
    });
    for (let i = 0; i + 1 < rings.length; i++) {
      const a = rings[i].ring, b = rings[i + 1].ring;
      for (let k = 0; k < SIDES; k++) {
        if (open.has(i * SIDES + k)) continue;
        out.face([a[k], a[(k + 1) % SIDES], b[(k + 1) % SIDES], b[k]], 0); woodFaces++;
      }
    }
    out.face(rings[rings.length - 1].ring.slice(), 0); woodFaces++;
    return forks;
  };

  /** The base of a child tube at fork f: its opening, and the frame that keeps its rings from twisting. */
  const childBase = (f) => {
    const a = (Math.min(110, Math.max(10, S.angle + (R() - 0.5) * 14)) * Math.PI) / 180;
    const d = norm(add(mul(f.along, Math.cos(a)), mul(f.radial, Math.sin(a))));
    const start = add(f.at, mul(d, f.kid.r * 0.9 + f.rp * 0.15));
    const u = square(d);
    const v = cross(d, u), q = sub([out.p[f.loop[0] * 3], out.p[f.loop[0] * 3 + 1], out.p[f.loop[0] * 3 + 2]], f.at);
    return { base: { ring: f.loop, u, turn: Math.atan2(dot(q, v), dot(q, u)) }, start, d };
  };
  const golden = 2.399963229728653;
  const wantKids = (len, r, count, level, from = 0.3, pair = false) => {
    const kids = [];
    let turn = R() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const t = from + (0.93 - from) * ((i + 0.3 + R() * 0.4) / count);
      const taper = 1 - (pair ? 0.82 : 0.45) * ((t - from) / (1 - from));
      const kid = { t, turn, len: len * taper * (0.8 + R() * 0.4), r: r * (1 - 0.7 * t) * 0.75, level };
      kids.push(kid);
      if (pair) kids.push({ ...kid, t: t + 1e-9, turn: turn + Math.PI, len: len * taper * (0.8 + R() * 0.4), second: true });
      turn += pair ? Math.PI / 2 : golden;
    }
    return kids;
  };

  /** Grow from a branch: its course, its tube, then each fork's child. */
  const branch = (L, r0, level, base, kids) => {
    const forks = tube(L, r0, Math.max(r0 * 0.18, 1e-4), base, kids);
    for (const f of forks) {
      if (stats.branches >= LIMITS.branchesMade) { capOpening(f); continue; }
      const c = childBase(f), last = f.kid.level + 1 >= S.levels;
      const CL = course(c.start, c.d, f.kid.len, S, R);
      const more = last ? [] : wantKids(f.kid.len * 0.55, f.kid.r, Math.max(1, S.branches - 1 + Math.round(R() * 1.4 - 0.7)), f.kid.level + 1, 0.25);
      branch(CL, f.kid.r, f.kid.level, c.base, more);
      if (S.leaves && f.kid.level >= S.levels - 2) leavesAlong(CL, 0.3, Math.max(1, Math.round(S.leaves * (0.7 + R() * 0.6))), S.leafSize);
    }
  };
  const capOpening = (f) => { out.face(f.loop.slice(), 0); woodFaces++; };
  // forks in a pair share one ring height: the tube takes them one after the other, so they are split apart here
  const spread = (kids) => kids.map((k) => (k.second ? { ...k, t: Math.min(0.96, k.t + 0.035) } : k));

  const H = S.height, r = S.radius;
  if (S.preset === 'shrub') {
    const stems = 4 + Math.floor(R() * 3);
    for (let i = 0; i < stems; i++) {
      const a = (i * 2 * Math.PI) / stems + R() * 0.6, lean = 0.25 + R() * 0.45;
      const from = [Math.cos(a) * r * 2.2, Math.sin(a) * r * 2.2, 0];
      const L = course(from, norm([Math.cos(a) * lean, Math.sin(a) * lean, 1]), H * (0.65 + R() * 0.35), S, R, { bend: 0.7 });
      branch(L, r * 0.8, 0, { at: from }, S.levels > 1 ? wantKids(L.length * 0.55, r * 0.8, S.branches, 1) : []);
      if (S.leaves) leavesAlong(L, 0.45, S.leaves, S.leafSize);
    }
  } else if (S.preset === 'palm') {
    const lean = [(R() - 0.5) * 0.25, (R() - 0.5) * 0.25];
    const pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([lean[0] * H * t * t, lean[1] * H * t * t, H * t]); }
    const L = line(pts);
    branch(L, r, 0, { at: [0, 0, 0] }, []);
    const top = pts[pts.length - 1], fronds = Math.max(3, S.branches + Math.round(R() * 3 - 1));
    for (let i = 0; i < fronds; i++) {
      const a = i * golden + R() * 0.3, lift = Math.PI / 2 - (S.angle * Math.PI) / 180 + (R() - 0.3) * 0.7;
      let d = [Math.cos(a) * Math.cos(lift), Math.sin(a) * Math.cos(lift), Math.sin(lift)], p = top;
      const rib = [p], reach = H * 0.45 * (0.8 + R() * 0.3);
      for (let k = 0; k < 10; k++) { d = norm(add(d, [0, 0, -(0.08 + S.droop * 0.3)])); p = add(p, mul(d, reach / 10)); rib.push(p); }
      const F = line(rib), pairs = S.leaves;
      for (let k = 0; k < pairs; k++) {
        const t = (k + 0.5) / pairs, q = F.at(F.length * t), side = square(q.d, cross(q.d, [0, 0, 1])), size = S.leafSize * (1 - 0.55 * t);
        for (const s of [1, -1]) leaf(q.p, add(add(mul(side, s), mul(q.d, 0.7)), [0, 0, -S.droop * 0.4]), size);
      }
    }
  } else if (S.preset === 'vine') {
    const L = line(S.path || Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [Math.sin(t * 7) * H * 0.08, t * H * 0.15, t * H]; }));
    const count = Math.max(2, Math.round(Math.min(120, (L.length / Math.max(0.05, S.leafSize * 3.5)) * (S.branches / 6))));
    const kids = [];
    let turn = R() * Math.PI * 2;
    for (let i = 0; i < count; i++) { kids.push({ t: (i + 0.3 + R() * 0.4) / count, turn, len: S.leafSize * (2 + R() * 2.5), r: r * 0.7, level: 1 }); turn += golden; }
    // the stem follows the curve exactly: a ring at least at every bend
    const forks = tube(finer(L), r, r * 0.45, { at: L.at(0).p }, kids);
    for (const f of forks) {
      const c = childBase(f), CL = course(c.start, c.d, f.kid.len, S, R, { wander: 0.25 });
      tube(CL, f.kid.r * 0.7, f.kid.r * 0.2, c.base, []);
      if (S.leaves) leavesAlong(CL, 0.15, Math.max(1, Math.round(S.leaves * (0.7 + R() * 0.6))), S.leafSize);
    }
    if (S.leaves) leavesAlong(L, 0, Math.round(count * 1.5), S.leafSize);
  } else {
    const conifer = S.preset === 'conifer';
    const trunk = course([0, 0, 0], [0, 0, 1], H * (conifer ? 1 : 0.72), conifer ? { upward: 0.2, droop: 0 } : S, R, { bend: conifer ? 0.2 : 0.25, wander: conifer ? 0.03 : 0.1 });
    const kids = conifer
      ? spread(wantKids(H * 0.34, r, S.branches + Math.round(R() * 2 - 1), 1, 0.14, true))
      : wantKids(H * 0.5, r, S.branches + 1 + Math.round(R() * 1.4 - 0.7), 1, 0.32);
    branch(trunk, r, 0, { at: [0, 0, 0] }, S.levels > 1 || conifer ? kids : []);
    if (S.leaves) leavesAlong(trunk, conifer ? 0.85 : 0.75, S.leaves, S.leafSize);
  }
  return { ...out.arrays(), woodFaces, branches: stats.branches, leaves: stats.leaves };
}

/** The same polyline with enough marks that a tube along it keeps to its bends. */
function finer(L) {
  const n = Math.min(160, Math.max(12, L.marks.length * 4));
  return { ...L, rings: n };
}
