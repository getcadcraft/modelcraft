/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/lasso-select.js — Lasso select in a mesh being edited (0.14), DOM-free: which points, edges or faces lie inside a
 * loop drawn on screen. The same test points as the box and the brush (a point, an edge's middle, a face's centre,
 * projected); the loop is closed on release and tested by the even-odd rule.
 *
 *   thin(pts, step = 2)                    → the loop with points closer than `step` px to the last kept one dropped
 *   makeLoop(pts) → {xs, ys, x0, y0, x1, y1} | null   (fewer than 3 points: null)
 *   inLoop(loop, x, y)                     → true when (x, y) is inside (bounding box first, then the scanline count)
 *   lassoPick(pk, cam, pts, mode, {facing}) → element ids ('vert': vertex, 'edge': the edge's first half-edge, 'face': face)
 */
import { apply, applyDir, sub, add, mul, dot } from '../vec.js';

export function thin(pts, step = 2) {
  const out = [], s2 = step * step;
  for (const p of pts) {
    const q = out.at(-1);
    if (!q || (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 >= s2) out.push([p[0], p[1]]);
  }
  return out;
}

export function makeLoop(pts) {
  if (!pts || pts.length < 3) return null;
  const n = pts.length, xs = new Float64Array(n), ys = new Float64Array(n);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = pts[i][0], y = pts[i][1];
    xs[i] = x; ys[i] = y;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { xs, ys, n, x0, y0, x1, y1 };
}

export function inLoop(L, x, y) {
  if (!L || x < L.x0 || x > L.x1 || y < L.y0 || y > L.y1) return false;
  let inside = false;
  for (let i = 0, j = L.n - 1; i < L.n; j = i++) {
    const yi = L.ys[i], yj = L.ys[j];
    if ((yi > y) !== (yj > y) && x < ((L.xs[j] - L.xs[i]) * (y - yi)) / (yj - yi) + L.xs[i]) inside = !inside;
  }
  return inside;
}

export function lassoPick(pk, cam, pts, mode = 'face', { facing = true } = {}) {
  const L = makeLoop(thin(pts, 2));
  if (!L) return [];
  const me = pk.mesh, vp = cam.viewProj();
  const inside = (w) => { const s = cam.project(w, vp); return s && inLoop(L, s[0], s[1]) ? s : null; };
  const lift = (p) => { const n = sub(cam.eye, p), l = Math.hypot(...n) || 1; return add(p, mul(n, Math.max(1e-6, cam.pixelSize(p) * 1.5) / l)); };
  const shown = (w) => !facing || pk.seen(cam, lift(w));
  const out = [];
  if (mode === 'vert') {
    for (let v = 0; v < me.nv; v++) {
      if (me.vertDead(v)) continue;
      const w = pk.world(v);
      if (inside(w) && shown(w)) out.push(v);
    }
  } else if (mode === 'edge') {
    for (let h = 0; h < me.nh; h++) {
      if (me.heDead(h) || me.edgeOf(h) !== h) continue;
      const a = pk.world(me.hV[h]), b = pk.world(me.head(h)), w = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      if (inside(w) && shown(w)) out.push(h);
    }
  } else {
    for (let f = 0; f < me.nf; f++) {
      if (me.faceDead(f)) continue;
      const w = apply(pk.m, me.faceCenter(f)), s = inside(w);
      if (!s) continue;
      if (facing) {
        const n = applyDir(pk.m, me.faceNormal(f)), d = cam.ray(s[0], s[1]).d;
        if (dot(n, d) > 0) continue;
        if (!shown(w)) continue;
      }
      out.push(f);
    }
  }
  return out;
}
