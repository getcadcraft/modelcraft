/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: SVG markup and layer ids are file structure; the layer names, the model's own object names and every word come from the caller. */
/**
 * view-svg.js: the view of the model as an SVG with layers (0.14 MW.443). DOM-free, no three.js: Node can test it.
 * Our own method (not taken from any drawing code): the faces of every shown object are merged where they lie in one plane with one colour
 * (a box side is one path, not two triangles); a depth image of the view (a z-buffer, 64-bit depths) tells which faces show at all (a face
 * that shows nowhere is not written) and which face must be drawn over which; faces are written back to front (painter's order,
 * hidden parts are covered, not cut away; faces that cut through each other are not split). Edges are tested along their length against
 * the same depth image, so only the visible stretches are stroked (hidden ones dashed when asked).
 *
 *   viewSvg(model, camJson, opts) → Promise<{ svg, info, drawing }>   drawing = the same picture as plain data in page mm, for
 *     view-pdf.js and view-dxf.js
 *     camJson   {eye, target, fov, persp, up?} (cam.toJSON())
 *     opts      scale: N for 1:N (parallel views, drawing in millimetres at that scale; default 10)
 *               page: 'auto' | 'a4' | 'a3' | 'letter' (auto = the drawing and a margin; a perspective view is fitted to the page)
 *               planes: [{n, d}] section planes (view-cut.js: what is kept has n·p <= d); cut solids are filled and their cut outlined,
 *               hatch(matId) → {kind, color, scale}|null (section-hatch.js), pens (view-pens.js),
 *               edgeWidth, outlineWidth (mm), hidden: 'none' | 'dashed', shadows (bool), sun: [x,y,z] unit vector toward the sun | null,
 *               shade (bool), hardAngle (degrees, default 30), shadowOpacity,
 *               labels {ground, faces, fill, edges, outline, cut, hidden}  (the layers' names, from the app), rootName, title,
 *               cancel() → bool, onProgress(0..1), yieldMs
 *     info      {faces (shown polygons), merged, visible, hiddenFaces, objects, width, height (mm), scale (parallel: N), method: 'painter',
 *               cycles, behind, warnings: codes ('too_big' | 'sun_down' | 'behind' | 'empty'), pageName}
 *   countFaces(model) → the number of polygons the view would hold (for the large-file warning)
 * Errors: Error('view-svg.cancel'). Units in the model are meters; internal depths and sums are 64-bit.
 */
import { Camera } from '../camera.js';
import { worldFaces } from './ply.js';
import { earcut } from '../earcut.js';
import { cutPolys } from './view-cut.js';
import { SIZES } from '../pagesize.js';
import { cleanPens, dashOf, DEFAULT_PENS } from './view-pens.js';
import { hatchSegments } from './view-hatch.js';
import { dominantMaterial, trianglesArea, planeAxes, HATCH_PAPER } from '../section-hatch.js';

const sheet = (name) => { const s = SIZES.find((x) => x.name === name); return [s.w, s.h]; };
export const PAGES = { a4: sheet('A4'), a3: sheet('A3'), a2: sheet('A2'), a1: sheet('A1'), letter: sheet('ANSI A') };
const DEFAULT = [200, 196, 188];
const RASTER = 1400;   // longest side of the depth image, in pixels
const q = (v) => Math.round(v * 1e6);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return l > 0 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 1]; };
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (v) => String(Math.round(v * 100) / 100 || 0);

function newell(pts) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return [x, y, z];
}

/** Every shown polygon of the model: [{obj, pts:[[x,y,z]…], col:[r,g,b]|null}] with the objects [{id, name, key}]. */
/** The material that covers most of a definition's face area ('mat:<id>' or null), for the hatch of its cut. */
function materialOf(d, inherited) {
  const groups = new Map();
  const add = (paint, pts) => {
    const flat = [];
    for (let i = 1; i + 1 < pts.length; i++) flat.push(...pts[0], ...pts[i], ...pts[i + 1]);
    const id = paint || inherited || null;
    groups.set(id, (groups.get(id) || 0) + trianglesArea(flat));
  };
  if (d.mesh) {
    const M = d.mesh, cs = [];
    for (let f = 0; f < M.nf; f++) {
      if (M.fFl[f] & 1) continue;
      cs.length = 0; M.faceCorners(f, cs);
      add(M.facePaint(f), cs.map((h) => { const v = M.hV[h]; return [M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]]; }));
    }
  } else for (const f of d.faces.values()) add(f.color, f.loops[0].map((v) => d.verts.get(v)));
  return dominantMaterial([...groups].map(([id, area]) => ({ id, area })));
}

function collect(model, rootName, wantMaterial = false) {
  const objs = [], byKey = new Map(), polys = [];
  let cur = null;
  const proxy = { walk: (cb) => model.walkShown((d, wm, path, pc) => {
    const key = d.id + '|' + path.join('.');
    if (!byKey.has(key)) { const o = { index: objs.length, name: String(d.name || rootName || 'Model'), key, mat: wantMaterial ? materialOf(d, pc) : null }; objs.push(o); byKey.set(key, o); }
    cur = byKey.get(key);
    return cb(d, wm, path, pc);
  }) };
  worldFaces(proxy, (corners) => { if (corners.length >= 3) polys.push({ obj: cur.index, pts: corners.map((c) => c.pos), col: corners[0].col || null }); });
  return { objs, polys };
}

export function countFaces(model) {
  let n = 0;
  worldFaces({ walk: (cb) => model.walkShown(cb) }, () => { n++; });
  return n;
}

/** Group polygons in one plane, of one colour, that share an edge; each group's boundary loops. */
function mergeFaces(polys) {
  const P = polys.length, parent = Int32Array.from({ length: P }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const info = polys.map((p) => { const n = unit(newell(p.pts)); return { n, d: dot(n, p.pts[0]), ok: Math.hypot(...newell(p.pts)) > 1e-18, col: p.cap !== undefined ? 'cap' + p.cap : p.col ? p.col.join(',') : '' }; });
  const vk = (p) => q(p[0]) + ',' + q(p[1]) + ',' + q(p[2]);
  const ek = new Map();
  polys.forEach((p, i) => {
    if (!info[i].ok) return;
    const n = p.pts.length;
    for (let k = 0; k < n; k++) {
      const a = vk(p.pts[k]), b = vk(p.pts[(k + 1) % n]);
      if (a === b) continue;
      const key = p.obj + '#' + (a < b ? a + '>' + b : b + '>' + a);
      const l = ek.get(key);
      if (l) l.push(i); else ek.set(key, [i]);
    }
  });
  for (const l of ek.values()) {
    for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
      const i = l[a], j = l[b], A = info[i], B = info[j];
      if (A.col !== B.col || dot(A.n, B.n) < 1 - 1e-9 || Math.abs(A.d - B.d) > 1e-7) continue;
      parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  polys.forEach((p, i) => { if (!info[i].ok) return; const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); });
  const faces = [];
  for (const members of groups.values()) {
    const dir = new Map(), at = new Map();
    for (const i of members) {
      const pts = polys[i].pts, n = pts.length;
      for (let k = 0; k < n; k++) {
        const a = vk(pts[k]), b = vk(pts[(k + 1) % n]);
        if (a === b) continue;
        at.set(a, pts[k]); at.set(b, pts[(k + 1) % n]);
        dir.set(a + '>' + b, (dir.get(a + '>' + b) || 0) + 1);
      }
    }
    const out = new Map();
    for (const [k, c] of dir) {
      const [a, b] = k.split('>');
      const back = dir.get(b + '>' + a) || 0;
      if (c - back <= 0) continue;
      if (!out.has(a)) out.set(a, []);
      for (let r = 0; r < c - back; r++) out.get(a).push(b);
    }
    const loops = [];
    for (const [start, list] of out) {
      while (list.length) {
        const loop = [at.get(start)];
        let cur = list.pop(), guard = 0;
        while (cur !== start && guard++ < 100000) {
          loop.push(at.get(cur));
          const nxt = out.get(cur);
          if (!nxt || !nxt.length) break;
          cur = nxt.pop();
        }
        if (loop.length >= 3) loops.push(loop);
      }
    }
    if (!loops.length) continue;
    const f = polys[members[0]], inf = info[members[0]];
    faces.push({ obj: f.obj, loops, n: inf.n, col: f.col, cap: f.cap, members });
  }
  return { faces, info };
}

/** Triangles (3D corners) of a polygon. */
function triangles(pts, n) {
  const ax = Math.abs(n[0]) >= Math.abs(n[1]) && Math.abs(n[0]) >= Math.abs(n[2]) ? 0 : Math.abs(n[1]) >= Math.abs(n[2]) ? 1 : 2;
  const [u, v] = ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1];
  const flat = []; for (const p of pts) flat.push(p[u], p[v]);
  let idx = pts.length === 3 ? [0, 1, 2] : earcut(flat, []);
  if (!idx.length) { idx = []; for (let i = 1; i + 1 < pts.length; i++) idx.push(0, i, i + 1); }
  const out = [];
  for (let k = 0; k + 2 < idx.length; k += 3) out.push([pts[idx[k]], pts[idx[k + 1]], pts[idx[k + 2]]]);
  return out;
}

function topoOrder(count, edges, far) {
  // back to front: an edge a → b means a is drawn before b; ties by the farthest depth first; a cycle is broken at the farthest node
  const indeg = new Int32Array(count), adj = Array.from({ length: count }, () => []);
  for (const [a, b] of edges) { adj[a].push(b); indeg[b]++; }
  const done = new Uint8Array(count), order = [];
  const heap = [];
  const less = (i, j) => far[heap[i]] > far[heap[j]];
  const push = (x) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (!less(i, p)) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; const l = 2 * i + 1, r = l + 1; if (l < heap.length && less(l, m)) m = l; if (r < heap.length && less(r, m)) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  for (let i = 0; i < count; i++) if (!indeg[i]) push(i);
  let cycles = 0, cursor = 0;
  const byFar = Array.from({ length: count }, (_, i) => i).sort((a, b) => far[b] - far[a]);
  while (order.length < count) {
    let x;
    if (heap.length) x = pop();
    else { cycles++; while (done[byFar[cursor]]) cursor++; x = byFar[cursor]; }
    if (done[x]) continue;
    done[x] = 1; order.push(x);
    for (const y of adj[x]) if (!done[y] && --indeg[y] === 0) push(y);
  }
  return { order, cycles };
}

export async function viewSvg(model, camJson, opts = {}) {
  const o = { scale: 10, page: 'auto', edgeWidth: 0.25, outlineWidth: 0.7, planes: [], hatch: null, pens: null, hidden: 'none', shadows: false, sun: null, shade: true, hardAngle: 30, shadowOpacity: 0.3, labels: {}, ...opts };
  const L = { ground: 'Shadows on the ground', faces: 'Faces', fill: 'Section fill', edges: 'Edges', outline: 'Outline', cut: 'Section cut', hidden: 'Hidden edges', ...o.labels };
  const pens = cleanPens(o.pens || { ...DEFAULT_PENS, crease: { ...DEFAULT_PENS.crease, w: o.edgeWidth }, outline: { ...DEFAULT_PENS.outline, w: o.outlineWidth } });
  const planes = o.planes || [];
  const warnings = [];
  let last = 0;
  const step = async (frac) => {
    if (o.cancel?.()) throw new Error('view-svg.cancel');
    const now = Date.now();
    if (now - last > (o.yieldMs ?? 40)) { last = now; o.onProgress?.(frac); await new Promise((r) => setTimeout(r, 0)); if (o.cancel?.()) throw new Error('view-svg.cancel'); }
  };
  const cam = new Camera();
  cam.set(camJson); cam.setSize(1000, 1000);
  const persp = cam.persp, ax = cam.axes(), eye = cam.eye, tg = cam.target, th = Math.tan((cam.fov * Math.PI) / 360);
  // ---- the polygons, merged ----
  const got = collect(model, o.rootName, planes.length > 0 && !!o.hatch);
  const objs = got.objs, polys = cutPolys(got.polys, planes);
  if (!polys.length) {
    return { svg: '', info: { faces: 0, merged: 0, visible: 0, hiddenFaces: 0, objects: 0, width: 0, height: 0, scale: o.scale, method: 'painter', cycles: 0, behind: 0, warnings: ['empty'] } };
  }
  await step(0.05);
  const { faces, info: pinfo } = mergeFaces(polys);
  // view units: parallel = meters on the page plane; perspective = half the view height is 1
  let behind = 0;
  const proj = (p) => {
    if (!persp) { const w = sub(p, tg); return [dot(w, ax.x), dot(w, ax.y), -dot(w, ax.z)]; }
    const w = sub(p, eye), cz = -dot(w, ax.z);
    if (cz < 1e-6) return null;
    return [dot(w, ax.x) / cz / th, dot(w, ax.y) / cz / th, cz];
  };
  const toEye = (p) => (persp ? unit(sub(eye, p)) : ax.z);
  // projected faces; those with a corner behind the eye are left out
  const F = [];
  for (const f of faces) {
    const loops = f.loops.map((lp) => lp.map(proj));
    if (loops.some((lp) => lp.some((v) => !v))) { behind++; continue; }
    let far = -Infinity;
    for (const lp of loops) for (const v of lp) far = Math.max(far, v[2]);
    F.push({ ...f, P: loops, far, id: F.length });
  }
  if (behind) warnings.push('behind');
  await step(0.1);
  // ---- the extent of the picture (faces and, later, shadows) ----
  const bb = [Infinity, Infinity, -Infinity, -Infinity];
  let zmin = Infinity, zmax = -Infinity;
  const grow = (v) => { bb[0] = Math.min(bb[0], v[0]); bb[1] = Math.min(bb[1], v[1]); bb[2] = Math.max(bb[2], v[0]); bb[3] = Math.max(bb[3], v[1]); };
  for (const f of F) for (const lp of f.P) for (const v of lp) { grow(v); zmin = Math.min(zmin, v[2]); zmax = Math.max(zmax, v[2]); }
  // ---- shadows on the ground (the plane z = 0) from the sun ----
  const sun = o.sun && o.sun.length === 3 ? unit(o.sun) : null;
  const shadowPaths = new Map();   // object index → [[ [X,Y]… ]…]
  if (o.shadows) {
    if (!sun || sun[2] < 0.02) warnings.push('sun_down');
    else {
      for (let i = 0; i < polys.length; i++) {
        const p = polys[i];
        if (!pinfo[i].ok || p.pts.every((v) => v[2] <= 1e-9)) continue;
        const loop = [];
        let bad = false;
        for (const v of p.pts) {
          const t = v[2] / sun[2];
          const pr = proj([v[0] - sun[0] * t, v[1] - sun[1] * t, 0]);
          if (!pr) { bad = true; break; }
          loop.push(pr);
        }
        if (bad) continue;
        let area = 0;
        for (let k = 0; k < loop.length; k++) { const a = loop[k], b = loop[(k + 1) % loop.length]; area += a[0] * b[1] - b[0] * a[1]; }
        if (Math.abs(area) < 1e-14) continue;
        if (area < 0) loop.reverse();
        loop.forEach(grow);
        if (!shadowPaths.has(p.obj)) shadowPaths.set(p.obj, []);
        shadowPaths.get(p.obj).push(loop);
      }
    }
  }
  if (!Number.isFinite(bb[0])) return { svg: '', info: { faces: 0, merged: 0, visible: 0, hiddenFaces: 0, objects: 0, width: 0, height: 0, scale: o.scale, method: 'painter', cycles: 0, behind, warnings: ['empty', ...warnings] } };
  await step(0.15);
  // ---- the depth image ----
  const spanX = Math.max(bb[2] - bb[0], 1e-9), spanY = Math.max(bb[3] - bb[1], 1e-9);
  const rs = (RASTER - 4) / Math.max(spanX, spanY);
  const W = Math.ceil(spanX * rs) + 4, H = Math.ceil(spanY * rs) + 4;
  const zbuf = new Float64Array(W * H).fill(Infinity), ids = new Int32Array(W * H).fill(-1);
  const pix = (v) => [(v[0] - bb[0]) * rs + 2, (bb[3] - v[1]) * rs + 2, v[2]];
  const range = Math.max(zmax - zmin, 1e-9);
  const rasterTri = (a, b, c, fn) => {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-12) return;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - 0.5)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]) + 0.5));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) - 0.5)), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1]) + 0.5));
    const qa = persp ? 1 / a[2] : a[2], qb = persp ? 1 / b[2] : b[2], qc = persp ? 1 / c[2] : c[2];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
      const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-7 || w1 < -1e-7 || w2 < -1e-7) continue;
      const iq = w0 * qa + w1 * qb + w2 * qc;
      fn(y * W + x, persp ? 1 / iq : iq);
    }
  };
  const tris = F.map((f) => {
    const out = [];
    for (const mi of f.members) out.push(...triangles(polys[mi].pts, pinfo[mi].n).map((t) => t.map((p) => pix(proj(p) || [0, 0, 1]))));
    return out;
  });
  let work = 0;
  for (const f of F) {
    for (const t of tris[f.id]) rasterTri(t[0], t[1], t[2], (i, d) => { if (d < zbuf[i]) { zbuf[i] = d; ids[i] = f.id; } });
    if (++work % 200 === 0) await step(0.15 + 0.25 * (work / F.length));
  }
  const seen = new Uint8Array(F.length);
  for (let i = 0; i < ids.length; i++) if (ids[i] >= 0) seen[ids[i]] = 1;
  // what lies behind what: where a face is covered by the face that shows, it is drawn first
  const rel = new Set();
  const eps = range * 1e-7;
  work = 0;
  for (const f of F) {
    if (seen[f.id]) {
      for (const t of tris[f.id]) rasterTri(t[0], t[1], t[2], (i, d) => { const w = ids[i]; if (w >= 0 && w !== f.id && d > zbuf[i] + eps) rel.add(f.id * F.length + w); });
    }
    if (++work % 200 === 0) await step(0.4 + 0.2 * (work / F.length));
  }
  const vis = F.filter((f) => seen[f.id]);
  // faces: objects back to front, inside each the faces back to front
  const faceEdges = [], objEdges = new Set();
  for (const k of rel) {
    const a = Math.floor(k / F.length), b = k % F.length;
    if (!seen[a]) { /* a face that shows nowhere is not written, whatever it lies behind */ }
    if (F[a].obj === F[b].obj) faceEdges.push([a, b]); else objEdges.add(F[a].obj * objs.length + F[b].obj);
  }
  const objFar = new Float64Array(objs.length).fill(-Infinity);
  for (const f of vis) objFar[f.obj] = Math.max(objFar[f.obj], f.far);
  const farF = F.map((f) => f.far);
  const ord = topoOrder(F.length, faceEdges, farF);
  const rank = new Int32Array(F.length); ord.order.forEach((id, i) => { rank[id] = i; });
  const objOrd = topoOrder(objs.length, [...objEdges].map((k) => [Math.floor(k / objs.length), k % objs.length]), objFar);
  let cycles = ord.cycles + objOrd.cycles;
  await step(0.62);
  // ---- edges: hard edges, silhouettes, free edges ----
  const cosHard = Math.cos((o.hardAngle * Math.PI) / 180);
  const faceOf = new Int32Array(polys.length).fill(-1);
  faces.forEach((f, fi) => { for (const mi of f.members) faceOf[mi] = fi; });
  const vk = (p) => q(p[0]) + ',' + q(p[1]) + ',' + q(p[2]);
  const emap = new Map();
  const onCut = (v) => planes.some((pl) => Math.abs(dot(pl.n, v) - pl.d) <= 1e-6);
  const onSameCut = (a, b) => planes.some((pl) => Math.abs(dot(pl.n, a) - pl.d) <= 1e-6 && Math.abs(dot(pl.n, b) - pl.d) <= 1e-6);
  for (let i = 0; i < polys.length; i++) {
    if (faceOf[i] < 0 || polys[i].cap !== undefined) continue;
    const p = polys[i], n = p.pts.length;
    for (let k = 0; k < n; k++) {
      const a = p.pts[k], b = p.pts[(k + 1) % n], ka = vk(a), kb = vk(b);
      if (ka === kb) continue;
      const key = p.obj + '#' + (ka < kb ? ka + '>' + kb : kb + '>' + ka);
      let e = emap.get(key);
      if (!e) { e = { obj: p.obj, a, b, adj: [], closed: !!p.closed }; emap.set(key, e); }
      e.adj.push(i);
    }
  }
  const edgeList = { hard: new Map(), outline: new Map(), cut: new Map() };
  const keep = (cls, obj, e) => { if (!edgeList[cls].has(obj)) edgeList[cls].set(obj, []); edgeList[cls].get(obj).push(e); };
  // the cut lines: the outline of every cap (each edge met once, or one way more than the other)
  if (planes.length) {
    const caps = new Map();
    for (const p of polys) {
      if (p.cap === undefined) continue;
      for (let k = 0; k < p.pts.length; k++) {
        const a = p.pts[k], b = p.pts[(k + 1) % p.pts.length], ka = vk(a), kb = vk(b);
        if (ka === kb) continue;
        const key = p.obj + '#' + p.cap + '#' + (ka < kb ? ka + '>' + kb : kb + '>' + ka);
        let e = caps.get(key);
        if (!e) caps.set(key, e = { obj: p.obj, a, b, net: 0 });
        e.net += ka < kb ? 1 : -1;
      }
    }
    for (const e of caps.values()) if (e.net !== 0) keep('cut', e.obj, e);
  }
  for (const e of emap.values()) {
    const fs = new Set(e.adj.map((i) => faceOf[i]));
    let cls;
    if (e.adj.length >= 2 && fs.size === 1) continue;   // inside a merged face
    if (e.adj.length === 1 && e.closed && planes.length && onSameCut(e.a, e.b)) continue;   // the cut itself: drawn by the cap's outline
    if (e.adj.length === 1) cls = 'outline';
    else {
      const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, (e.a[2] + e.b[2]) / 2], te = toEye(mid);
      const sg = e.adj.map((i) => Math.sign(dot(pinfo[i].n, te)));
      const front = sg.some((s) => s > 0), back = sg.some((s) => s < 0);
      let minDot = 1;
      for (let x = 0; x < e.adj.length; x++) for (let y = x + 1; y < e.adj.length; y++) minDot = Math.min(minDot, dot(pinfo[e.adj[x]].n, pinfo[e.adj[y]].n));
      if (front && back) cls = 'outline';
      else if (minDot < cosHard) cls = 'hard';
      else continue;
    }
    keep(cls, e.obj, e);
  }
  await step(0.7);
  // ---- the picture's page and mapping ----
  let k, pw, ph, pageName = 'auto';   // k = mm per view unit
  const MARGIN = 10;
  if (persp) {
    // perspective: fitted to the page, at most 250 mm on the long side when the page is automatic
    if (o.page === 'auto') { const m = 250 / Math.max(spanX, spanY); k = m; pw = spanX * k + 2 * MARGIN; ph = spanY * k + 2 * MARGIN; }
    else { const [a, b] = PAGES[o.page] || PAGES.a4; const land = spanX >= spanY; pw = land ? b : a; ph = land ? a : b; k = Math.min((pw - 2 * MARGIN) / spanX, (ph - 2 * MARGIN) / spanY); pageName = o.page; }
  } else {
    k = 1000 / o.scale;
    if (o.page === 'auto') { pw = spanX * k + 2 * MARGIN; ph = spanY * k + 2 * MARGIN; }
    else { const [a, b] = PAGES[o.page] || PAGES.a4; const land = spanX >= spanY; pw = land ? b : a; ph = land ? a : b; pageName = o.page; if (spanX * k > pw - 2 * MARGIN + 1e-6 || spanY * k > ph - 2 * MARGIN + 1e-6) warnings.push('too_big'); }
  }
  const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
  const MX = (X) => pw / 2 + (X - cx) * k, MY = (Y) => ph / 2 - (Y - cy) * k;
  const pt = (v) => num(MX(v[0])) + ' ' + num(MY(v[1]));
  // ---- visible stretches of the edges ----
  const tol = range * 1.5e-3 + 1e-9;
  const z3 = (ix, iy) => {
    let m = -Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = ix + dx, y = iy + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const z = zbuf[y * W + x];
      if (z > m) m = z;
    }
    return m;
  };
  const stretches = (e) => {
    const a = proj(e.a), b = proj(e.b);
    if (!a || !b) return { vis: [], hid: [] };
    const pa = pix(a), pb = pix(b);
    const n = Math.max(2, Math.min(4000, Math.ceil(Math.hypot(pb[0] - pa[0], pb[1] - pa[1])) + 1));
    const vis = [], hid = [];
    let runStart = 0, runVis = null;
    const flush = (i1) => {
      if (runVis === null) return;
      const t0 = runStart / (n - 1), t1 = i1 / (n - 1);
      if (i1 - runStart < 1 && n > 2) return;
      (runVis ? vis : hid).push([t0, t1]);
    };
    const at = (t) => { const p3 = [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t, e.a[2] + (e.b[2] - e.a[2]) * t]; return proj(p3); };
    for (let i = 0; i < n; i++) {
      const v = at(i / (n - 1));
      const px = pix(v);
      const ix = Math.floor(px[0]), iy = Math.floor(px[1]);
      const visible = v[2] <= z3(ix, iy) + tol;
      if (runVis === null) { runVis = visible; runStart = i; }
      else if (visible !== runVis) { flush(i - 1); runVis = visible; runStart = i - (0); }
    }
    flush(n - 1);
    const seg = (r) => { const p0 = at(r[0]), p1 = at(r[1]); return [MX(p0[0]), MY(p0[1]), MX(p1[0]), MY(p1[1])]; };
    return { vis: vis.map(seg), hid: hid.map(seg) };
  };
  const pathsFor = (map, withHidden) => {
    const out = new Map();
    for (const [oi, list] of map) {
      const v = [], h = [];
      for (const e of list) { const s = stretches(e); for (const x of s.vis) v.push(x); if (withHidden) for (const x of s.hid) h.push(x); }
      if (v.length || h.length) out.set(oi, { v, h });
    }
    return out;
  };
  const dashed = o.hidden === 'dashed';
  const hardP = pathsFor(edgeList.hard, dashed), outP = pathsFor(edgeList.outline, dashed), cutP = pathsFor(edgeList.cut, dashed);
  await step(0.9);
  // ---- the drawing as data (page millimetres, y down) ----
  const shadeColor = (f) => {
    if (o.white) return '#ffffff';   // a sheet's hidden-line view: paper where the faces are
    const c = f.col || DEFAULT;
    let s = 1;
    if (o.shade) {
      const te = toEye(f.loops[0][0]);
      const nn = dot(f.n, te) < 0 ? [-f.n[0], -f.n[1], -f.n[2]] : f.n;
      const Lv = sun || unit([0.45, -0.75, 1]);
      s = 0.55 + 0.45 * Math.max(0, dot(nn, Lv));
    }
    return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v * s))).toString(16).padStart(2, '0')).join('');
  };
  const mm = (lp) => lp.map((v) => [MX(v[0]), MY(v[1])]);
  const byName = (oi) => ({ obj: oi, name: objs[oi].name });
  const drawing = { width: pw, height: ph, scale: persp ? null : o.scale, pens, labels: L, shadowOpacity: o.shadowOpacity, objects: objs.map((ob) => ob.name), shadows: [], faces: [], fills: [], lines: {} };
  drawing.shadows = objs.filter((ob) => shadowPaths.has(ob.index)).map((ob) => ({ ...byName(ob.index), loops: shadowPaths.get(ob.index).map(mm) }));
  const byObj = new Map(), capObj = new Map();
  for (const f of vis.slice().sort((a, b) => rank[a.id] - rank[b.id])) {
    // a cap is in front of everything behind its plane, or facing away and covered; so the fills go over the faces
    if (f.cap !== undefined) { if (dot(f.n, toEye(f.loops[0][0])) <= 1e-9) continue; }
    const to = f.cap !== undefined ? capObj : byObj;
    if (!to.has(f.obj)) to.set(f.obj, []);
    to.get(f.obj).push(f);
  }
  drawing.faces = objOrd.order.filter((oi) => byObj.has(oi)).map((oi) => ({ ...byName(oi), paths: byObj.get(oi).map((f) => ({ loops: f.P.map(mm), color: shadeColor(f) })) }));
  for (const oi of objOrd.order) {
    if (!capObj.has(oi)) continue;
    const h = o.hatch ? o.hatch(objs[oi].mat) : null;
    const color = !h ? pens.fill.color : h.kind === 'solid' ? h.color : HATCH_PAPER;
    const hatch = [];
    if (h && h.kind !== 'solid') {
      for (const f of capObj.get(oi)) {
        const { ex, ey } = planeAxes(f.n), d = dot(f.n, f.loops[0][0]);
        const to3 = ([u, v]) => [0, 1, 2].map((i) => ex[i] * u + ey[i] * v + f.n[i] * d);
        for (const [a, b] of hatchSegments(h.kind, f.loops.map((lp) => lp.map((p) => [dot(p, ex), dot(p, ey)])), h.scale, h.lines)) {
          for (const x of stretches({ a: to3(a), b: to3(b) }).vis) hatch.push(x);
        }
      }
    }
    drawing.fills.push({ ...byName(oi), paths: capObj.get(oi).map((f) => ({ loops: f.P.map(mm), color })), kind: h ? h.kind : null, hatchColor: h ? h.color : null, hatch });
  }
  for (const [kind, map] of [['crease', hardP], ['outline', outP], ['cut', cutP]]) drawing.lines[kind] = objOrd.order.filter((oi) => map.has(oi)).map((oi) => ({ ...byName(oi), segs: map.get(oi).v }));
  drawing.lines.hidden = objOrd.order.map((oi) => ({ ...byName(oi), segs: [hardP, outP, cutP].flatMap((m) => m.get(oi)?.h || []) })).filter((g) => g.segs.length);
  // ---- the SVG ----
  const svg = writeSvg(drawing, o.title);
  o.onProgress?.(1);
  return { svg, drawing, info: { faces: polys.length, merged: faces.length, visible: vis.length, hiddenFaces: F.length - vis.length, objects: objs.length, width: pw, height: ph, scale: persp ? null : o.scale, method: 'painter', cycles, behind, warnings, pageName, cut: drawing.fills.length } };
}

/** The drawing as an SVG with one layer per kind of thing, each holding one group per object. */
export function writeSvg(dw, title = '') {
  const L = dw.labels, pens = dw.pens, pw = dw.width, ph = dw.height;
  const id = (s, i) => String(s).replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) + '-' + i;
  const pt = (v) => num(v[0]) + ' ' + num(v[1]);
  const lineD = (segs) => segs.map((s) => 'M' + num(s[0]) + ' ' + num(s[1]) + 'L' + num(s[2]) + ' ' + num(s[3])).join('');
  const loopD = (loops) => loops.map((lp) => 'M' + lp.map(pt).join('L') + 'Z').join('');
  const layer = (lid, name, inner, extra = '') => '<g id="' + lid + '" data-name="' + esc(name) + '" inkscape:groupmode="layer" inkscape:label="' + esc(name) + '"' + extra + '>' + inner + '</g>';
  const group = (lid, g, inner) => '<g id="' + id(lid, g.obj) + '" data-name="' + esc(g.name) + '">' + inner + '</g>';
  const facePath = (p) => '<path d="' + loopD(p.loops) + '" fill="' + p.color + '" stroke="' + p.color + '" stroke-width="0.05" fill-rule="evenodd"/>';
  const parts = [];
  if (dw.shadows.length) parts.push(layer('shadows-ground', L.ground, dw.shadows.map((g) => group('shadow', g, '<path d="' + loopD(g.loops) + '"/>')).join(''), ' fill="#000000" fill-opacity="' + num(dw.shadowOpacity * 100) / 100 + '" stroke="none"'));
  parts.push(layer('faces', L.faces, dw.faces.map((g) => group('faces', g, g.paths.map(facePath).join(''))).join('')));
  if (dw.fills.length) parts.push(layer('fill', L.fill, dw.fills.map((g) => group('fill', g, g.paths.map(facePath).join('')
    + (g.hatch.length ? '<path d="' + lineD(g.hatch) + '" fill="none" stroke="' + g.hatchColor + '" stroke-width="0.13" data-hatch="' + g.kind + '"/>' : ''))).join('')));
  const lineLayer = (lid, name, kind, hiddenAttr = '') => {
    const pen = pens[kind], dash = dashOf(pen);
    const inner = dw.lines[kind].filter((g) => g.segs.length).map((g) => group(lid, g, '<path d="' + lineD(g.segs) + '"' + hiddenAttr + '/>')).join('');
    if (inner) parts.push(layer(lid, name, inner, ' fill="none" stroke="' + pen.color + '" stroke-width="' + num(pen.w * 100) / 100 + '"' + (dash ? ' stroke-dasharray="' + dash.map(num).join(' ') + '"' : '') + ' stroke-linecap="' + (pen.style === 'dashed' ? 'butt' : 'round') + '" stroke-linejoin="round"'));
  };
  lineLayer('edges', L.edges, 'crease');
  lineLayer('outline', L.outline, 'outline');
  lineLayer('cut', L.cut, 'cut');
  lineLayer('hidden', L.hidden, 'hidden', ' data-hidden="1"');
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" version="1.1" width="' + num(pw) + 'mm" height="' + num(ph) + 'mm" viewBox="0 0 ' + num(pw) + ' ' + num(ph) + '">',
    '<title>' + esc(title || '') + '</title>', ...parts, '</svg>', ''].join('\n');
}
