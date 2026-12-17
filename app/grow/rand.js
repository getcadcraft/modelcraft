/* SPDX-License-Identifier: Apache-2.0 */
/** grow/rand.js — the seeded numbers both growers use (sfc32), so the same seed always gives the same plant. */
export function rng(seed) {
  let a = 0x9e3779b9 ^ (seed >>> 0), b = 0x243f6a88, c = 0xb7e15162, d = seed >>> 0;
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  return next;
}

/** Faces gathered into the arrays Mesh.fromArrays takes; points no face uses are left out. */
export class Faces {
  constructor(paints) { this.paints = paints; this.p = []; this.f = []; this.m = []; }
  point(x, y, z) { this.p.push(x, y, z); return this.p.length / 3 - 1; }
  face(vs, paint) { this.f.push(vs); this.m.push(paint); }
  /**
   * A leaf or blade seen from both sides (the view paints only a face's front): its faces, and the same faces turned over on
   * points of their own `t` metres behind them (normal: the unit way the fronts look), so neither side hides the other's colour.
   */
  sheet(faces, paint, normal, t) {
    const back = new Map();
    const behind = (v) => { if (!back.has(v)) back.set(v, this.point(this.p[v * 3] - normal[0] * t, this.p[v * 3 + 1] - normal[1] * t, this.p[v * 3 + 2] - normal[2] * t)); return back.get(v); };
    for (const f of faces) { this.face(f, paint); this.face(f.map(behind).reverse(), paint); }
  }
  arrays() {
    const map = new Int32Array(this.p.length / 3).fill(-1);
    let nv = 0, nc = 0;
    for (const f of this.f) { nc += f.length; for (const v of f) if (map[v] < 0) map[v] = nv++; }
    const p = new Float64Array(nv * 3), fc = new Int32Array(this.f.length), fi = new Int32Array(nc);
    for (let v = 0; v < map.length; v++) if (map[v] >= 0) for (let k = 0; k < 3; k++) p[map[v] * 3 + k] = this.p[v * 3 + k];
    let c = 0, triangles = 0;
    this.f.forEach((f, i) => { fc[i] = f.length; triangles += f.length - 2; for (const v of f) fi[c++] = map[v]; });
    return { nv, nf: this.f.length, p, fc, fi, fm: Int32Array.from(this.m), paints: this.paints, triangles };
  }
}
