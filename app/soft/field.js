/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/field.js — the distance field of a soft object (soft shapes): balls, capsules and boxes that melt into each other.
 * No DOM: Node tests and the worker run it as is.
 *
 * A soft object is plain data kept on a mesh definition (`def.soft`, model.js):
 *   {blend (length), fineness (cells along the longest side), shapes: [shape]}
 *   shape {id, type 'ball'|'capsule'|'box', op 'add'|'carve'|'keep', p [x, y, z], blend (length, or null = the object's),
 *          ball r · capsule q (the other end), r · box half [x, y, z], round, rot [degrees about x, y, z]}
 * Shapes combine in list order: add = union, carve = take away, keep = keep only what is inside; each with its blend
 * radius (0 = a crisp edge). Every value is a signed distance (negative inside) that never changes faster than the
 * distance moved, which the mesher relies on to skip empty space.
 *
 *   cleanSoft(x) → a fresh soft object, or null (untrusted data: every field checked)
 *   fieldOf(soft) → f(x, y, z)          shapeField(shape) → f(x, y, z)
 *   boundsOf(soft) → {min, max} or null (no shape that adds)
 *   newShape(type, p, size, id) · nextId(soft)
 */
export const SOFT_TYPES = ['ball', 'capsule', 'box'];
export const SOFT_OPS = ['add', 'carve', 'keep'];
export const MAX_SHAPES = 500;
export const FINENESS = { min: 16, max: 256, standard: 64, dragging: 48 };

const fin = (x, lo, hi, d) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d);
const pt = (p, d = [0, 0, 0]) => (Array.isArray(p) && p.length === 3 && p.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6) ? p.slice() : d.slice());

export function cleanSoft(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.shapes)) return null;
  const shapes = [], seen = new Set();
  for (const s of x.shapes.slice(0, MAX_SHAPES)) {
    if (!s || typeof s !== 'object' || !SOFT_TYPES.includes(s.type)) continue;
    let id = Number.isInteger(s.id) && s.id > 0 && s.id < 1e9 ? s.id : 1;
    while (seen.has(id)) id++;
    seen.add(id);
    const o = { id, type: s.type, op: SOFT_OPS.includes(s.op) ? s.op : 'add', p: pt(s.p), blend: typeof s.blend === 'number' && Number.isFinite(s.blend) ? fin(s.blend, 0, 1e5, 0) : null };
    if (s.type === 'box') {
      o.half = pt(s.half, [0.5, 0.5, 0.5]).map((v) => fin(v, 1e-6, 1e5, 0.5));
      o.round = fin(s.round, 0, Math.min(...o.half), 0);
      o.rot = pt(s.rot).map((v) => fin(v, -3600, 3600, 0));
    } else {
      o.r = fin(s.r, 1e-6, 1e5, 0.5);
      if (s.type === 'capsule') o.q = pt(s.q, [o.p[0] + 1, o.p[1], o.p[2]]);
    }
    shapes.push(o);
  }
  return { blend: fin(x.blend, 0, 1e5, 0), fineness: Math.round(fin(x.fineness, FINENESS.min, FINENESS.max, FINENESS.standard)), shapes };
}

/** Row-major rotation X then Y then Z, in degrees. */
function rotation(rot) {
  const [a, b, c] = rot.map((d) => (d * Math.PI) / 180);
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa, sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa, -sb, cb * sa, cb * ca];
}

export function shapeField(s) {
  const [px, py, pz] = s.p;
  if (s.type === 'ball') {
    const r = s.r;
    return (x, y, z) => Math.sqrt((x - px) * (x - px) + (y - py) * (y - py) + (z - pz) * (z - pz)) - r;
  }
  if (s.type === 'capsule') {
    const dx = s.q[0] - px, dy = s.q[1] - py, dz = s.q[2] - pz, L = dx * dx + dy * dy + dz * dz, r = s.r;
    return (x, y, z) => {
      const ax = x - px, ay = y - py, az = z - pz;
      const t = L > 0 ? Math.max(0, Math.min(1, (ax * dx + ay * dy + az * dz) / L)) : 0;
      const ex = ax - dx * t, ey = ay - dy * t, ez = az - dz * t;
      return Math.sqrt(ex * ex + ey * ey + ez * ez) - r;
    };
  }
  const M = rotation(s.rot), round = s.round, hx = s.half[0] - round, hy = s.half[1] - round, hz = s.half[2] - round;
  return (x, y, z) => {
    const ax = x - px, ay = y - py, az = z - pz;
    const qx = Math.abs(M[0] * ax + M[3] * ay + M[6] * az) - hx;
    const qy = Math.abs(M[1] * ax + M[4] * ay + M[7] * az) - hy;
    const qz = Math.abs(M[2] * ax + M[5] * ay + M[8] * az) - hz;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
}

export function smoothMin(a, b, k) {
  if (!(k > 0)) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export const smoothMax = (a, b, k) => -smoothMin(-a, -b, k);

export function fieldOf(soft) {
  const list = soft.shapes.map((s) => ({ f: shapeField(s), op: s.op, k: s.blend ?? soft.blend }));
  const n = list.length;
  return (x, y, z) => {
    let v = 1e30;
    for (let i = 0; i < n; i++) {
      const s = list[i], d = s.f(x, y, z);
      if (s.op === 'add') v = v === 1e30 ? d : smoothMin(v, d, s.k);
      else if (v === 1e30) continue;   // nothing yet to carve or keep from
      else v = smoothMax(v, s.op === 'carve' ? -d : d, s.k);
    }
    return v;
  };
}

/** The box every part of the skin lies in (the adding shapes; a blend bulges a little past them). */
export function boundsOf(soft) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const take = (p, r) => { for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k] - r[k]); max[k] = Math.max(max[k], p[k] + r[k]); } };
  let blend = 0;
  for (const s of soft.shapes) {
    if (s.op !== 'add') continue;
    blend = Math.max(blend, s.blend ?? soft.blend);
    if (s.type === 'box') {
      const M = rotation(s.rot);
      take(s.p, [0, 1, 2].map((i) => Math.abs(M[i * 3]) * s.half[0] + Math.abs(M[i * 3 + 1]) * s.half[1] + Math.abs(M[i * 3 + 2]) * s.half[2]));
    } else { take(s.p, [s.r, s.r, s.r]); if (s.type === 'capsule') take(s.q, [s.r, s.r, s.r]); }
  }
  if (min[0] === Infinity) return null;
  const pad = blend * 0.75;
  return { min: min.map((v) => v - pad), max: max.map((v) => v + pad) };
}

export const nextId = (soft) => soft.shapes.reduce((m, s) => Math.max(m, s.id), 0) + 1;
/** A shape of about `size` (its radius) at p. */
export function newShape(type, p, size, id) {
  const o = { id, type, op: 'add', p: p.slice(), blend: null };
  if (type === 'box') return { ...o, half: [size, size, size], round: size * 0.15, rot: [0, 0, 0] };
  if (type === 'capsule') return { ...o, p: [p[0] - size, p[1], p[2]], q: [p[0] + size, p[1], p[2]], r: size * 0.5 };
  return { ...o, r: size };
}
