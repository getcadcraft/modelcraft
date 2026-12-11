/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/paint-select.js — Paint select in a mesh being edited (0.14), DOM-free: which points, edges or faces lie under a
 * circle on screen. The same screen-space test the box and lasso use (a point, an edge's middle or a face's centre
 * projected, no ray per face); with `facing` on, what is turned away from the view or hidden behind a nearer face of the
 * mesh is skipped (one ray from each candidate that is inside the circle, not from every element).
 *
 *   brushPick(pk, cam, {x, y, r}, mode, {facing = true}) → element ids ('vert': vertex, 'edge': the edge's first
 *                                                           half-edge, 'face': face)
 *   strokePick(pk, cam, from, to, r, mode, opts)         → the same for a circle dragged from `from` to `to` ([x, y]),
 *                                                           the circle taken every half radius along the way
 *   applyPick(sel, ids, how)                             how: 'add' | 'remove' | 'set'; the other types follow (flush)
 */
import { apply, applyDir, sub, add, mul, dot } from '../vec.js';

export function brushPick(pk, cam, c, mode = 'face', { facing = true } = {}) {
  const me = pk.mesh, vp = cam.viewProj(), r2 = c.r * c.r;
  const inside = (w) => { const s = cam.project(w, vp); return s && (s[0] - c.x) ** 2 + (s[1] - c.y) ** 2 <= r2 ? s : null; };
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
        if (dot(n, d) > 0) continue;   // turned away
        if (!shown(w)) continue;
      }
      out.push(f);
    }
  }
  return out;
}

export function strokePick(pk, cam, from, to, r, mode, opts) {
  const L = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(1, Math.min(64, Math.ceil(L / Math.max(1, r / 2))));
  const seen = new Set();
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    for (const e of brushPick(pk, cam, { x: from[0] + (to[0] - from[0]) * k, y: from[1] + (to[1] - from[1]) * k, r }, mode, opts)) seen.add(e);
  }
  return [...seen];
}

/** Put `ids` into the selection of the current mode: 'add', 'remove' or 'set' (replace). */
export function applyPick(sel, ids, how = 'add') {
  const m = sel.mesh, arr = sel.mode === 'vert' ? sel.v : sel.mode === 'edge' ? sel.e : sel.f;
  if (how === 'set') sel.clear();
  for (const x of ids) {
    arr[x] = how === 'remove' ? 0 : 1;
    if (sel.mode === 'edge') { const t = m.hTw[x]; if (t >= 0) arr[t] = arr[x]; }
  }
  sel.flush();
  return sel;
}
