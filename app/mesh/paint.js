/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/paint.js — painting colors onto a mesh with a round brush (0.14 MW.140), DOM-free. The colors are the mesh's
 * `color` layer (one per face corner, linear RGBA), the same layer imports fill and glTF / FBX write. Every write goes
 * through the mesh, so a stroke is one undo step when the caller runs it inside model.meshStroke.
 *
 *   const P = new Painter(mesh)         the brush's ray and neighbour search are the sculpt brush's (mesh/sculpt.js)
 *   P.hit(o, d) → {p, n, f} | null      the nearest surface point on a ray (mesh space)
 *   P.strokeStart()                     a new stroke: Paint lays one even coat per stroke, however long it dwells
 *   P.dab(at) → corners changed         at = {p, r, strength 0…1, mode: 'paint' | 'blend' | 'smooth' | 'erase',
 *                                       color [r, g, b, a] linear, edge: 'soft' | 'linear' | 'even' | 'hard', sym: 'x' | '',
 *                                       face? (the face under the pointer), n? (its normal)}
 *   P.fill(faces | null, color) → corners changed
 *   P.pick(hit) → [r, g, b, a]          the color at a hit
 * Edge: soft and even work vertex by vertex (every corner meeting there), soft fading towards the rim; hard colors whole
 * faces whose middle is inside the brush, so two colors meet on an edge. A corner that was never written (all four
 * numbers zero: made by an edit after the layer was added) counts as white.
 */
import { Sculptor } from './sculpt.js';
import { apply } from '../vec.js';

export const MODES = ['paint', 'blend', 'smooth', 'erase'];
export const EDGES = ['soft', 'linear', 'even', 'hard'];
/** MW.1145: the weight one brush edge gives a vertex `n` ({w: soft falloff, x: distance over radius}); Linear is the plain 1 - x. */
export const edgeWeight = (edge, n) => (edge === 'even' ? 1 : edge === 'linear' ? Math.max(0, 1 - n.x) : n.w);
export const WHITE = Object.freeze([1, 1, 1, 1]);
/** 0.15 MW.746: what the drag paints: the round brush, every face inside a lasso loop, or every face in a height band. */
export const SHAPES = ['brush', 'lasso', 'band'];

/** 0.15 MW.746: the faces whose middle is between two heights (world Z, model meters; either order). `world` places the mesh. */
export function facesInBand(mesh, world, z0, z1) {
  const lo = Math.min(z0, z1), hi = Math.max(z0, z1), eps = 1e-9 * Math.max(1, Math.abs(lo), Math.abs(hi)), out = [];
  for (let f = 0; f < mesh.nf; f++) {
    if (mesh.faceDead(f)) continue;
    const z = apply(world, mesh.faceCenter(f))[2];
    if (z >= lo - eps && z <= hi + eps) out.push(f);
  }
  return out;
}

export const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const linearToSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
/** '#rrggbb' (as a color field gives it) → linear [r, g, b, 1]. */
export function hexToColor(hex) {
  const n = parseInt(String(hex).slice(1), 16) || 0;
  return [srgbToLinear(((n >> 16) & 255) / 255), srgbToLinear(((n >> 8) & 255) / 255), srgbToLinear((n & 255) / 255), 1];
}
export const colorToHex = (c) => '#' + [0, 1, 2].map((k) => Math.round(linearToSrgb(Math.min(1, Math.max(0, c[k]))) * 255).toString(16).padStart(2, '0')).join('');

/** The nearest of 4,096 colours (4 bits a channel) as '#rrggbb', from linear RGB. */
export function paintFromLinear(r, g, b) {
  const q = (c) => { const v = Math.round(linearToSrgb(Math.min(1, Math.max(0, c))) * 15) * 17; return v.toString(16).padStart(2, '0'); };
  return '#' + q(r) + q(g) + q(b);
}

/** Corner h of a color layer's array into out (4 numbers); a corner never written is white. */
export function cornerColor(a, h, out = [0, 0, 0, 0]) {
  const o = h * 4;
  out[0] = a[o]; out[1] = a[o + 1]; out[2] = a[o + 2]; out[3] = a[o + 3];
  if (out[0] === 0 && out[1] === 0 && out[2] === 0 && out[3] === 0) { out[0] = out[1] = out[2] = out[3] = 1; }
  return out;
}

/**
 * Is face f's paint only a stand-in for its own corner colors? A PLY import paints each face the nearest of 4,096 colors
 * to its corners' mean, so the colors show without this layer. Drawing the layer over such a paint would apply the color
 * twice; painting such a face takes the stand-in away.
 */
export function standIn(mesh, f) {
  const p = mesh.facePaint(f), a = mesh.attrArray('color');
  if (!p || !a || p[0] !== '#') return false;
  const c = [0, 0, 0, 0];
  let r = 0, g = 0, b = 0, n = 0, h = mesh.fHe[f];
  const h0 = h;
  do { cornerColor(a, h, c); r += c[0]; g += c[1]; b += c[2]; n++; h = mesh.hNx[h]; } while (h !== h0 && n < 100000);
  return paintFromLinear(r / n, g / n, b / n) === p.toLowerCase();
}

export class Painter {
  constructor(mesh) { this.m = mesh; this.S = new Sculptor(mesh); this.cover = new Map(); }
  hit(o, d) { return this.S.hit(o, d); }
  refresh() { this.S.refresh(); }
  strokeStart() { this.cover.clear(); }

  /** The color layer, added white on first use. */
  layer() {
    const m = this.m;
    if (!m.hasAttr('color')) m.addAttr('color', 'corner', 4, 'f32', 1);
    return m.attrArray('color');
  }
  read(h, out) { const a = this.m.attrArray('color'); if (!a) { out[0] = out[1] = out[2] = out[3] = 1; return out; } return cornerColor(a, h, out); }
  write(h, c) {
    const a = this.layer(), o = h * 4;
    if (a[o] === Math.fround(c[0]) && a[o + 1] === Math.fround(c[1]) && a[o + 2] === Math.fround(c[2]) && a[o + 3] === Math.fround(c[3])) return 0;
    this.m.setAttr('color', h, c);
    return 1;
  }
  /** Before faces are written: a face whose paint only stood in for its colors loses it (the colors now say it). */
  claim(faces) {
    const m = this.m;
    if (!m.hasAttr('color')) return;
    for (const f of faces) if (standIn(m, f)) m.setFaceMat(f, -1);
  }

  /** The brush's centres: the point, and its mirror across X when asked (on the middle line one does both sides). */
  centres(at) {
    const out = [{ p: at.p, face: at.face }];
    if (at.sym === 'x' && Math.abs(at.p[0]) > at.r * 0.05) {
      const p = [-at.p[0], at.p[1], at.p[2]];
      let face;
      if (at.edge === 'hard' && at.n) {   // the face under the mirrored point, found by a short ray back onto it
        const n = [-at.n[0], at.n[1], at.n[2]], k = at.r * 0.5;
        face = this.S.hit([p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k], [-n[0], -n[1], -n[2]])?.f;
      }
      out.push({ p, face });
    }
    return out;
  }
  /** Faces whose middle is within r of p, and `under` (the face the pointer is on, however big it is). */
  facesIn(p, r, under) {
    const m = this.m, T = this.S.tri, seen = new Set(), out = [];
    if (under !== undefined && under >= 0 && !m.faceDead(under)) { seen.add(under); out.push(under); }
    const s = this.S.slack;
    this.S.tree.box([p[0] - r - s, p[1] - r - s, p[2] - r - s], [p[0] + r + s, p[1] + r + s, p[2] + r + s], (i) => {
      const f = T.face[i];
      if (seen.has(f)) return;
      seen.add(f);
      const vs = m.faceVerts(f);
      let x = 0, y = 0, z = 0;
      for (const v of vs) { x += m.P[v * 3]; y += m.P[v * 3 + 1]; z += m.P[v * 3 + 2]; }
      if (Math.hypot(x / vs.length - p[0], y / vs.length - p[1], z / vs.length - p[2]) <= r) out.push(f);
    });
    return out;
  }
  /** The corners the brush reaches → Map corner → weight (1 even and hard; the falloff for soft). */
  corners(at) {
    const m = this.m, out = new Map();
    const take = (h, w) => { if (w > (out.get(h) || 0)) out.set(h, w); };
    for (const c of this.centres(at)) {
      if (at.edge === 'hard') {
        for (const f of this.facesIn(c.p, at.r, c.face)) for (const h of m.faceCorners(f)) take(h, 1);
      } else {
        for (const n of this.S.near(c.p, at.r)) {
          const v = n.v;
          if (m.vHe[v] < 0) continue;
          const k = edgeWeight(at.edge, n);
          if (k > 0) for (const h of m.outgoing(v)) take(h, k);
        }
      }
    }
    return out;
  }

  dab(at) {
    const mode = at.mode || 'paint';
    if (mode === 'smooth') return this.smooth(at);
    const list = this.corners(at);
    if (!list.size) return 0;
    const s = Math.max(0, Math.min(1, at.strength ?? 1));
    const target = mode === 'erase' ? WHITE : at.color || WHITE;
    this.claim(new Set([...list.keys()].map((h) => this.m.hF[h])));
    this.layer();
    const c = [0, 0, 0, 0];
    let n = 0;
    for (const [h, w] of list) {
      let from, k = s * w;
      if (mode === 'blend') from = this.read(h, c);
      else {
        // Paint and Erase: the corner goes from where the stroke found it towards the color, as far as the strongest dab
        let e = this.cover.get(h);
        if (!e) this.cover.set(h, (e = { base: this.read(h, [0, 0, 0, 0]), k: 0 }));
        if (k <= e.k) continue;
        e.k = k; from = e.base;
      }
      n += this.write(h, k >= 1 ? target : [0, 1, 2, 3].map((q) => from[q] + (target[q] - from[q]) * k));
    }
    return n;
  }

  /**
   * Smooth: color flows along the mesh's edges between vertices under the brush, from the stronger to the weaker. What one
   * vertex gains the other loses, so the average color over the vertices stays what it was.
   */
  smooth(at) {
    const m = this.m, nb = this.S.nb;
    if (!m.hasAttr('color')) return 0;
    const weight = new Map();
    for (const c of this.centres(at)) for (const n of this.S.near(c.p, at.r)) {
      const v = n.v, k = at.edge === 'soft' || at.edge === 'linear' || !at.edge ? edgeWeight(at.edge, n) : 1;
      if (m.vHe[v] >= 0 && k > (weight.get(v) || 0)) weight.set(v, k);
    }
    if (!weight.size) return 0;
    const val = new Map(), c = [0, 0, 0, 0], corners = new Map();
    for (const v of weight.keys()) {
      const hs = m.outgoing(v), sum = [0, 0, 0, 0];
      for (const h of hs) { this.read(h, c); for (let q = 0; q < 4; q++) sum[q] += c[q]; }
      corners.set(v, hs);
      val.set(v, sum.map((x) => x / hs.length));
    }
    const s = Math.max(0, Math.min(1, at.strength ?? 1)), changed = new Set();
    for (let pass = 0; pass < 2; pass++) {
      const delta = new Map();
      for (const [v, wv] of weight) for (const u of nb[v]) {
        if (u <= v || !weight.has(u)) continue;
        const g = (0.9 * s * Math.min(wv, weight.get(u))) / Math.max(nb[v].length, nb[u].length);
        if (!(g > 0)) continue;
        const a = val.get(v), b = val.get(u);
        for (let q = 0; q < 4; q++) {
          const d = g * (b[q] - a[q]);
          if (!d) continue;
          let dv = delta.get(v), du = delta.get(u);
          if (!dv) delta.set(v, (dv = [0, 0, 0, 0]));
          if (!du) delta.set(u, (du = [0, 0, 0, 0]));
          dv[q] += d; du[q] -= d;
        }
      }
      for (const [v, d] of delta) { const a = val.get(v); for (let q = 0; q < 4; q++) a[q] += d[q]; changed.add(v); }
    }
    const faces = new Set();
    for (const v of changed) for (const h of corners.get(v)) faces.add(m.hF[h]);
    this.claim(faces);
    let n = 0;
    for (const v of changed) for (const h of corners.get(v)) n += this.write(h, val.get(v));
    return n;
  }

  /** Color every corner of `faces` (all faces when null). */
  fill(faces, color) {
    const m = this.m;
    let list = faces;
    if (!list) { list = []; for (let f = 0; f < m.nf; f++) if (!m.faceDead(f)) list.push(f); }
    this.claim(list);
    this.layer();
    let n = 0;
    for (const f of list) if (!m.faceDead(f)) for (const h of m.faceCorners(f)) n += this.write(h, color);
    return n;
  }

  /** The color at a hit: blended across the triangle of face hit.f that holds hit.p, as it is drawn. */
  pick(hit) {
    const m = this.m, T = this.S.tri, P = m.P;
    if (!m.hasAttr('color')) return [1, 1, 1, 1];
    let best = null;
    for (let i = 0; i < T.n; i++) {
      if (T.face[i] !== hit.f) continue;
      const hs = [T.tri[i * 3], T.tri[i * 3 + 1], T.tri[i * 3 + 2]];
      const [a, b, c] = hs.map((h) => { const v = m.hV[h] * 3; return [P[v], P[v + 1], P[v + 2]]; });
      const w = barycentric(hit.p, a, b, c), out = Math.min(w[0], w[1], w[2]);
      if (!best || out > best.out) best = { out, hs, w };
    }
    if (!best) return [1, 1, 1, 1];
    const w = best.w.map((x) => Math.max(0, x)), sum = w[0] + w[1] + w[2] || 1, res = [0, 0, 0, 0], c = [0, 0, 0, 0];
    best.hs.forEach((h, i) => { this.read(h, c); for (let q = 0; q < 4; q++) res[q] += (c[q] * w[i]) / sum; });
    return res;
  }
}

function barycentric(p, a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const d = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  const uu = d(u, u), uv = d(u, v), vv = d(v, v), wu = d(w, u), wv = d(w, v), den = uu * vv - uv * uv;
  if (!den) return [1, 0, 0];
  const s = (vv * wu - uv * wv) / den, t = (uu * wv - uv * wu) / den;
  return [1 - s - t, s, t];
}

/**
 * What the view needs to draw a mesh's colors (MESH_HOOKS.colors). show: 'over' (times the material), 'alone' (on plain
 * white), 'off'. → null when there is nothing to draw, else {alone, white(f), at(h) → [r, g, b, a]}.
 */
export function colorView(mesh, show = 'over') {
  if (show === 'off' || !mesh.hasAttr('color')) return null;
  const a = mesh.attrArray('color'), c = [0, 0, 0, 0], alone = show === 'alone';
  return { alone, white: (f) => alone || standIn(mesh, f), at: (h) => cornerColor(a, h, c) };
}
