/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/mod-eval.js — what a mesh with modifiers shows (0.7 MD.3): the page's side of model.js's MESH_HOOKS. Keeps each
 * mesh definition's evaluated mesh, keyed by the mesh's state, its stack and (when the stack refers to other objects) the
 * model's version, so nothing is worked out twice. Small stacks run at once on the page; a big mesh's stack runs in
 * compute's pool (mod-job.js) and the view shows the last result (or the mesh itself) until it is ready, then redraws.
 * Booleans run on the page with manifold-3d, once it is loaded (until then the stack shows without them, said once).
 *
 *   const ev = new ModEval(model, { onReady(), pool?: () => Promise<pool>, manifold?: () => Promise<module>, jobUrl })
 *   setMeshHooks({ clean: cleanMods, cleanLattice, shown: (d) => ev.shown(d) })
 *   ev.now(def, {render, upTo}) → Mesh       evaluate right now, on the page (Apply, exports that must not wait)
 *   ev.rendered(def) → Mesh                 with each modifier's render settings, cached (MESH_HOOKS.rendered)
 *   ev.setBudget(faces), ev.infoOf(def)      the view's face budget (VIEW_FACES by tier); a lowered level per modifier
 *   resolveRef(model, def, ref) → data      a reference in the modified mesh's own space (see modifiers.js)
 *   ev.picture(id) → {w, h, data} | null     a picture of the file as grey bytes for Relief (decoded once, then onReady);
 *   ev.picturesReady(def, upTo)              false while one is still being decoded (Apply waits)
 *   decodeGrey(mime, base64)                 (page only) at most 1024 pixels on the longer side, its shape kept
 *   makeLattice(mesh, res, {pad}) → {mesh, lattice}   a cage round a mesh: a box of res[0] × res[1] × res[2] points
 *   cleanLattice(x, mesh)                    a cage's description from a file (untrusted)
 */
import { Mesh } from '../mesh.js';
import { evaluate, cleanMods, refsOf } from './modifiers.js';
import { materialData, signature as materialSignature } from './relief-material.js';   // MW.1787
import { JOIN_LIMIT, estimate as patternEstimate } from './pattern-skin.js';
/** MW.300: a Pattern of struts or balls that is to be joined into one shape (the page's mesh boolean does it, not the pool). */
const joinsPieces = (m) => m.type === 'pattern' && m.params.join && (m.params.kind === 'wireframe' || m.params.kind === 'balls');
import { curveMesh, curveLines, cleanCurve } from './curve.js';
import { softMesh, meshOfSkin } from '../soft/soft-mesh.js';
import { cleanSoft, FINENESS } from '../soft/field.js';
import { growMesh, cleanGrow } from '../grow/grow-mesh.js';
import { effectiveCurve } from './inflate.js';
import { apply, invert, mmul, ident, det3 } from '../vec.js';
import { faceTris, curveInfo, MESH_HOOKS } from '../model.js';
import { movePaint } from '../solid-paint.js';
import { uvMap } from '../solid-union.js';

export { cleanMods, cleanCurve, cleanSoft, cleanGrow };
// a recipe is replaced, never written into, so its number stands for its contents (a recipe may hold many surface triangles)
const growNumbers = new WeakMap();
let growCount = 0;
const growKey = (g) => { let n = growNumbers.get(g); if (!n) { n = ++growCount; growNumbers.set(g, n); } return 'g' + n; };
// cells along the longest side up to which a soft object's skin is made at once on the page; finer ones go to the pool
const SOFT_INLINE = 96;
const INLINE_FACES = 40000;   // up to this many faces (in times out) a stack runs at once on the page
/** Faces per mesh the view takes before Subdivision's adaptive level comes down, by compute's real-time level (probe.js TIER_DEFAULTS). */
export const VIEW_FACES = { high: 4000000, medium: 1000000, low: 300000 };

const now = () => globalThis.performance?.now() ?? Date.now();
/** The first placement of definition id: {m: its world matrix, color: the paint it shows} (null when it is placed nowhere). */
function placeOf(model, id) {
  let found = null;
  model.walk((d, m, path, color) => { if (!found && d.id === id) { found = { m, color }; return false; } return undefined; });
  return found;
}
/** The first placement of definition id: its world matrix (null when it is placed nowhere). */
export const worldOf = (model, id) => placeOf(model, id)?.m ?? null;
/**
 * Triangles of a definition (what shows: a mesh with its modifiers, a group's faces and what is placed in it), in `into`'s space.
 * `parts`: the triangle count at the end of each mesh, for who must tell them apart (a mask); `skip` leaves one definition out.
 * With `painted`, which a Boolean asks for (MW.1741), mirrored ones are wound outwards and there is more for each triangle:
 * `paint`, what it shows (its face's paint, else the nearest placement's, from `color`), and `uv`, the picture mapping of
 * a mesh's own corner UVs.
 */
function trisOf(model, def, toLocal, skip = null, painted = false, color = null) {
  const pos = [], tri = [], parts = [], paint = [], uv = [];
  const end = () => { if (tri.length / 3 > (parts.at(-1) || 0)) parts.push(tri.length / 3); };
  const corner = (at) => at.map((v) => [pos[3 * v], pos[3 * v + 1], pos[3 * v + 2]]);
  const add = (at, c, own) => { tri.push(...at); paint.push(c); uv.push(own); };
  model.walk((d, m, path, col) => {
    if (skip && d === skip) return false;
    const M = mmul(toLocal, m), flip = painted && det3(M) < 0;
    const shows = (c) => { const x = c || col; return x ? movePaint(x, M) : undefined; };
    if (d.mesh) {
      const s = d.shown, T = s.triangulate(), base = pos.length / 3, map = new Int32Array(s.nv).fill(-1);
      let k = 0;
      for (let v = 0; v < s.nv; v++) if (!s.vertDead(v)) { map[v] = base + k++; const q = apply(M, [s.P[v * 3], s.P[v * 3 + 1], s.P[v * 3 + 2]]); pos.push(q[0], q[1], q[2]); }
      if (!painted) {
        for (let i = 0; i < T.n * 3; i++) tri.push(map[s.hV[T.tri[i]]]);
        end();
        return;
      }
      const mapped = s.attrArray('uv');
      for (let i = 0; i < T.n; i++) {
        const corners = [0, 1, 2].map((k) => T.tri[3 * i + k]), c = shows(s.facePaint(T.face[i]));
        if (flip) corners.reverse();
        const at = corners.map((h) => map[s.hV[h]]);
        add(at, c, mapped && c?.startsWith('img:') ? uvMap(corner(at), corners.map((h) => s.uv(h))) ?? undefined : undefined);
      }
      end();
      return;
    }
    // push/pull faces through the kernel's own triangles (holes handled there)
    for (const f of d.faces.values()) {
      if (f.hidden) continue;
      const c = painted ? shows(f.color) : undefined;
      for (const t of faceTris(d, f)) {
        const b = pos.length / 3;
        for (const v of t) { const q = apply(M, d.verts.get(v)); pos.push(q[0], q[1], q[2]); }
        if (painted) add([b, flip ? b + 2 : b + 1, flip ? b + 1 : b + 2], c);
        else tri.push(b, b + 1, b + 2);
      }
    }
    end();
  }, def, ident(), [], 0, color);   // the placement's own paint shows where nothing inside has one
  return { pos: Float64Array.from(pos), tri: Uint32Array.from(tri), parts, paint, uv };
}

/** A reference of the stack of `def` resolved into def's own space. */
export function resolveRef(model, def, r) {
  const me = placeOf(model, def.id);
  if (!me) return null;
  const toLocal = invert(me.m);
  const [id, curve] = r.ref.split('/');
  const target = model.def(id);
  if (!target || target === def) return null;
  const at = placeOf(model, id);
  if (!at) return null;
  const M = mmul(toLocal, at.m);
  // with its paint, a Boolean also asks what the object's own placement shows: the cut faces left unpainted take that
  if (r.kind === 'object') return { tris: trisOf(model, target, M, null, r.paint, at.color), own: r.paint ? me.color : undefined };
  if (r.kind === 'mask') return { mask: trisOf(model, target, M, def) };   // MW.843: never the object itself
  if (r.kind === 'curve') {
    const ci = curve ? curveInfo(target, curve) : null;
    if (!ci) return null;
    const pts = ci.verts.map((v) => apply(M, target.verts.get(v)));
    if (ci.closed && pts.length) pts.push(pts[0]);
    return { pts };
  }
  if (r.kind === 'lattice') {
    const L = target.lattice, me = target.mesh;
    if (!L || !me) return null;
    // each cage point's move from where the grid put it, in def's space
    const disp = new Map();
    const [nx, ny, nz] = L.res;
    for (const [key, v] of Object.entries(L.ids)) {
      if (me.vertDead(v)) continue;
      const [i, j, k] = key.split(',').map(Number);
      const rest = [L.min[0] + ((L.max[0] - L.min[0]) * i) / (nx - 1), L.min[1] + ((L.max[1] - L.min[1]) * j) / (ny - 1), L.min[2] + ((L.max[2] - L.min[2]) * k) / (nz - 1)];
      const now = apply(M, [me.P[v * 3], me.P[v * 3 + 1], me.P[v * 3 + 2]]), restL = apply(M, rest);
      disp.set(key, [now[0] - restL[0], now[1] - restL[1], now[2] - restL[2]]);
    }
    // the rest box in def's space (the cage's own space carried over)
    const a = apply(M, L.min), b = apply(M, L.max);
    return { cage: { res: L.res.slice(), min: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])], max: [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])], disp } };
  }
  return null;
}

/** Page only (MW.130): a picture as grey bytes, top row first; what is see-through counts as black. */
export async function decodeGrey(mime, base64) {
  const bin = atob(base64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const bmp = await createImageBitmap(new Blob([u8], { type: mime }));
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const d = g.getImageData(0, 0, w, h).data, data = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = Math.round((0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) * (d[i * 4 + 3] / 255));
  return { w, h, data };
}

/** A lattice cage round a mesh's bounds: the surface of a res grid (a box of quads), and its description. */
export function makeLattice(mesh, res = [3, 3, 3], { pad = 0.05 } = {}) {
  const b = mesh.bounds() || { min: [0, 0, 0], max: [1, 1, 1] };
  const size = [0, 1, 2].map((k) => Math.max(1e-6, b.max[k] - b.min[k])), d = Math.max(...size) * pad;
  const min = b.min.map((x) => x - d), max = b.max.map((x) => x + d);
  const [nx, ny, nz] = res.map((x) => Math.max(2, Math.min(8, Math.round(x))));
  const pts = [], ids = {}, at = new Map();
  const P = (i, j, k) => {
    const key = i + ',' + j + ',' + k;
    if (!at.has(key)) { at.set(key, pts.length); ids[key] = pts.length; pts.push([min[0] + ((max[0] - min[0]) * i) / (nx - 1), min[1] + ((max[1] - min[1]) * j) / (ny - 1), min[2] + ((max[2] - min[2]) * k) / (nz - 1)]); }
    return at.get(key);
  };
  const faces = [];
  // the six sides, each a grid of quads facing out
  for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) { faces.push([P(0, j, k), P(0, j, k + 1), P(0, j + 1, k + 1), P(0, j + 1, k)]); faces.push([P(nx - 1, j, k), P(nx - 1, j + 1, k), P(nx - 1, j + 1, k + 1), P(nx - 1, j, k + 1)]); }
  for (let i = 0; i < nx - 1; i++) for (let k = 0; k < nz - 1; k++) { faces.push([P(i, 0, k), P(i + 1, 0, k), P(i + 1, 0, k + 1), P(i, 0, k + 1)]); faces.push([P(i, ny - 1, k), P(i, ny - 1, k + 1), P(i + 1, ny - 1, k + 1), P(i + 1, ny - 1, k)]); }
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) { faces.push([P(i, j, 0), P(i, j + 1, 0), P(i + 1, j + 1, 0), P(i + 1, j, 0)]); faces.push([P(i, j, nz - 1), P(i + 1, j, nz - 1), P(i + 1, j + 1, nz - 1), P(i, j + 1, nz - 1)]); }
  const cage = Mesh.fromLists(pts, faces);
  for (let h = 0; h < cage.nh; h++) cage.hFl[h] |= 8;   // FL_SHARP: a cage shows as its wires
  return { mesh: cage, lattice: { res: [nx, ny, nz], min, max, ids } };
}
/** A cage's description from a file (untrusted): res 2…8, finite boxes, ids naming vertices of `mesh` on the grid's surface. */
export function cleanLattice(x, mesh) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.res) || x.res.length !== 3) return null;
  const res = x.res.map((r) => Math.round(r));
  if (res.some((r) => !(r >= 2 && r <= 8))) return null;
  const v3 = (a) => Array.isArray(a) && a.length === 3 && a.every((y) => Number.isFinite(y) && Math.abs(y) < 1e7);
  if (!v3(x.min) || !v3(x.max) || !x.ids || typeof x.ids !== 'object') return null;
  const ids = {};
  for (const [key, v] of Object.entries(x.ids).slice(0, 600)) {
    const m = /^(\d),(\d),(\d)$/.exec(key);
    if (!m || +m[1] >= res[0] || +m[2] >= res[1] || +m[3] >= res[2] || !Number.isInteger(v) || v < 0 || v >= (mesh?.nv ?? 0)) continue;
    ids[key] = v;
  }
  return { res, min: x.min.slice(), max: x.max.slice(), ids };
}

export class ModEval {
  constructor(model, { onReady = () => {}, pool = null, manifold = null, jobUrl = null, faceBudget = VIEW_FACES.medium, decode = decodeGrey } = {}) {
    this.decode = decode; this.pictures = new Map();   // MW.130: picture id → {w, h, data} | 'loading' | null (unreadable)
    this.model = model; this.onReady = onReady; this.poolFn = pool; this.manifoldFn = manifold; this.jobUrl = jobUrl;
    this.faceBudget = faceBudget;   // the view's faces per mesh before Subdivision's adaptive level comes down (setBudget)
    this.cache = new Map();   // def id → {key, mesh, notes, info}
    this.bases = new Map();   // def id → {key, mesh, lines}: curve objects' made meshes (MD.6)
    this.busy = new Map();    // def id → key being worked out
    this.softDrag = ''; this.softMs = new Map(); this.softBusy = new Map();   // soft objects: the one dragged, ms per skin, pool jobs
    this.softJobUrl = jobUrl ? new URL('../soft/soft-job.js', jobUrl).href : null;
    this.manifold = null; this.loadingManifold = false; this.said = new Set();
    this.resolving = new Set();   // def ids whose references are being read: two objects that refer to each other must not loop
  }
  /**
   * The mesh the modifiers start from: a curve object's made from its curve (cached), else the definition's own; deformed by
   * its shape keys or skin when MESH_HOOKS.deform says so (0.7 AN.4/AN.2, session `anim`).
   */
  base(def) {
    const b = this.curveBase(def);
    return (MESH_HOOKS.deform && MESH_HOOKS.deform(def, b)) || b;
  }
  /** The curve a curve object is made from: an inflated one that follows its source takes the source's splines (0.13 MW.84). */
  curveOf(def) { return effectiveCurve(this.model.defs, def.curve); }
  /**
   * A soft object's skin (soft/soft-mesh.js), cached. While its shapes are dragged (softDrag = its id) it is coarser; a fine
   * one is made in the pool and the last (or a coarse) skin shows meanwhile. `full`: at once, at its own fineness.
   */
  softBase(def, full = false) {
    const drag = !full && this.softDrag === def.id;
    const fineness = drag ? Math.min(def.soft.fineness, FINENESS.dragging) : def.soft.fineness;
    const normals = !def.mods.some((m) => m.on);
    const key = fineness + (normals ? 'n' : '') + JSON.stringify(def.soft), c = this.bases.get(def.id);
    if (c && c.key === key) return c.mesh;
    if (full || fineness <= SOFT_INLINE || !this.poolFn || !this.softJobUrl) {
      const t0 = now(), mesh = softMesh(def.soft, { fineness, normals });
      this.softMs.set(def.id, now() - t0);
      this.bases.set(def.id, { key, mesh, lines: null });
      return mesh;
    }
    if (this.softBusy.get(def.id) !== key) this.runSoft(def, key, fineness, normals);
    if (c) return c.mesh;
    const mesh = softMesh(def.soft, { fineness: FINENESS.dragging, normals });
    this.bases.set(def.id, { key: 'coarse:' + key, mesh, lines: null });
    return mesh;
  }
  async runSoft(def, key, fineness, normals) {
    this.softBusy.set(def.id, key);
    const soft = structuredClone(def.soft), t0 = now();
    let mesh = null;
    try {
      const pool = await this.poolFn();
      mesh = meshOfSkin(await pool.run(this.softJobUrl, 'skin', { soft, fineness }, { priority: 5 }), { normals });
    } catch { /* no workers here: below */ }
    if (this.softBusy.get(def.id) !== key) return;   // something newer was asked for
    this.softBusy.delete(def.id);
    if (!mesh) mesh = softMesh(soft, { fineness, normals });
    this.softMs.set(def.id, now() - t0);
    this.bases.set(def.id, { key, mesh, lines: null });
    this.onReady();
  }
  /** A grown object's mesh (grow/), cached with what was made: growFacts gives the counts. */
  growBase(def) {
    const key = growKey(def.grow), c = this.bases.get(def.id);
    if (c && c.key === key) return c.mesh;
    const t0 = now(), made = growMesh(def.grow), ms = Math.max(1, Math.round(now() - t0));
    const { mesh, ...facts } = made;
    this.bases.set(def.id, { key, mesh, lines: null, facts: { ...facts, ms } });
    return mesh;
  }
  growFacts(def) { this.growBase(def); return this.bases.get(def.id).facts; }
  curveBase(def) {
    if (def.soft) return this.softBase(def);
    if (def.grow) return this.growBase(def);
    if (!def.curve) return def.mesh;
    const cv = this.curveOf(def), key = JSON.stringify(cv), c = this.bases.get(def.id);
    if (c && c.key === key) return c.mesh;
    const mesh = curveMesh(cv);
    this.bases.set(def.id, { key, mesh, lines: null });
    return mesh;
  }
  /** A curve object's own lines (MESH_HOOKS.lines), cached with its base. */
  lines(def) {
    if (!def.curve) return null;
    this.curveBase(def);
    const c = this.bases.get(def.id);
    return c.lines || (c.lines = curveLines(this.curveOf(def)));
  }
  keyOf(def, render = false) {
    const refs = refsOf(def.mods);
    return def.mesh.uid + ':' + def.mesh.v + ':' + JSON.stringify(def.mods) + (def.curve ? ':' + JSON.stringify(this.curveOf(def)) : '') + (def.grow ? ':' + growKey(def.grow) : '') + (def.soft ? ':' + (this.softDrag === def.id ? 'd' : '') + JSON.stringify(def.soft) + (this.bases.get(def.id)?.mesh.uid || '') : '') + (render ? ':r' : ':' + this.faceBudget) + (refs.some((r) => r.kind !== 'picture' && r.kind !== 'material') ? ':' + this.model.version : '') + refs.map((r) => (r.kind === 'picture' ? ':' + (this.picture(r.ref) ? 'p' : '-') : r.kind === 'material' ? ':' + materialSignature(this.model, def, r.ref) : '')).join('') + (MESH_HOOKS.deformKey ? ':' + (MESH_HOOKS.deformKey(def) || '') : '');
  }
  /** A new view budget (the machine's tier is known): what shows is worked out again. */
  setBudget(faces) { if (faces > 0 && faces !== this.faceBudget) { this.faceBudget = faces; this.onReady(); } }
  /** What the view's evaluation said per modifier ([i] → {level}), or []. */
  infoOf(def) { return this.cache.get(def.id)?.info || []; }
  refsFor(def) {
    const out = new Map();
    const add = (i, d) => out.set(i, { ...out.get(i), ...d });   // a Relief can have a picture and a mask
    const first = !this.resolving.has(def.id);
    this.resolving.add(def.id);
    try {
      for (const r of refsOf(def.mods)) {
        if (r.kind === 'picture') { const image = this.picture(r.ref); add(r.index, image ? { image } : { loading: this.pictures.get(r.ref) === 'loading' }); continue; }
        if (r.kind === 'material') { add(r.index, { material: materialData(this.model, def, r.ref) }); continue; }   // MW.1787
        const d = resolveRef(this.model, def, r); if (d) add(r.index, d);
      }
    } finally { if (first) this.resolving.delete(def.id); }
    return out;
  }
  picture(id) {
    const have = this.pictures.get(id);
    if (have !== undefined) return have === 'loading' ? null : have;
    const im = this.model.images.get(id);
    if (!im) return null;
    this.pictures.set(id, 'loading');
    Promise.resolve().then(() => this.decode(im.mime, im.data)).then((p) => p, () => null).then((p) => { this.pictures.set(id, p); this.onReady(); });
    return null;
  }
  picturesReady(def, upTo = Infinity) {
    return refsOf(def.mods).every((r) => r.kind !== 'picture' || r.index > upTo || (this.picture(r.ref), this.pictures.get(r.ref) !== 'loading'));
  }
  wantsManifold(def) { return def.mods.some((m) => m.on && (m.type === 'boolean' || joinsPieces(m))); }
  loadManifold() {
    if (this.manifold || this.loadingManifold || !this.manifoldFn) return;
    this.loadingManifold = true;
    this.manifoldFn().then((m) => { this.manifold = m; this.cache.clear(); this.onReady(); }).catch(() => {}).finally(() => { this.loadingManifold = false; });
  }
  /** Evaluate now, on the page. */
  now(def, { render = false, upTo = Infinity, budget = 0, full = false } = {}) {
    if (this.wantsManifold(def)) this.loadManifold();
    return evaluate((render || full) && def.soft ? this.softBase(def, true) : this.base(def), def.mods, { render, refs: this.refsFor(def), manifold: this.manifold, upTo, budget });
  }
  /** What shows for def (MESH_HOOKS.shown): the evaluated mesh, the last one while a new one is worked out, or null. */
  shown(def) {
    if (def.soft) this.softBase(def);   // first, so the key below sees the skin it is made from
    if (!def.mods.some((m) => m.on && m.view)) { const b = this.base(def); return b !== def.mesh ? b : null; }
    if (this.resolving.has(def.id)) return this.cache.get(def.id)?.mesh || null;
    const key = this.keyOf(def), c = this.cache.get(def.id);
    if (c && c.key === key) return c.mesh;
    if (def.mesh.recording) return c?.mesh || null;   // mid-edit: the mesh is half done
    // (a Decimate to a count tests every collapse against its surroundings: ten times the work, so from 4,000 faces it runs in the pool)
    const work = this.base(def).faceCount * def.mods.reduce((k, m) => k * (m.on && m.type === 'subsurf' ? 4 ** m.params.levels : m.on && m.type === 'array' ? m.params.count : m.on && m.type === 'decimate' && m.params.mode === 'count' ? 10 : 1), 1);
    if (work <= INLINE_FACES || !this.poolFn || !this.jobUrl) {
      const r = this.now(def, { budget: this.faceBudget });
      this.note(r.notes, def);
      this.cache.set(def.id, { key, mesh: r.mesh, notes: r.notes, info: r.info });
      return r.mesh;
    }
    if (this.busy.get(def.id) !== key) this.runAsync(def, key);
    return c?.mesh || null;
  }
  /**
   * What shows already, when it is what applying the stack up to `upTo` would make (all of it, on, nothing lowered for the view)
   * and there was nothing to say about it, else null.
   */
  done(def, upTo) {
    const c = this.cache.get(def.id);
    return !def.soft && !def.grow && c && !c.notes?.length && upTo === def.mods.length - 1 && def.mods.every((m) => m.on && m.view && m.render && m.type !== 'subsurf') && c.key === this.keyOf(def) ? c.mesh : null;
  }
  /** What renders (MESH_HOOKS.rendered): worked out at once on the page, kept until the mesh or stack changes. */
  rendered(def) {
    if (!def.mods.some((m) => m.on && m.render)) return def.soft ? this.softBase(def, true) : this.base(def);
    const key = this.keyOf(def, true), c = this.cache.get(def.id + ':r');
    if (c && c.key === key) return c.mesh;
    const r = this.now(def, { render: true });
    this.note(r.notes, def);
    this.cache.set(def.id + ':r', { key, mesh: r.mesh, notes: r.notes });
    return r.mesh;
  }
  /** Say each note once for an object. */
  note(notes, def) { for (const n of notes) { const k = def.id + ' ' + n; if (!this.said.has(k)) { this.said.add(k); this.onNote?.(n); } } }
  /** The stack in the pool, split round booleans (those run here). */
  async runAsync(def, key) {
    this.busy.set(def.id, key);
    try {
      const pool = await this.poolFn();
      const refs = this.refsFor(def), mods = def.mods;
      let cur = this.base(def), notes = [];
      const info = [];
      let seg = [];
      const flush = async () => {
        if (!seg.length) return;
        const list = mods.map((m, i) => (seg.includes(i) ? m : { ...m, on: false }));
        const arr = cur.toArrays();
        const out = await pool.run(this.jobUrl, 'evaluate', { mesh: arr, mods: list, refs: [...refs].filter(([i]) => seg.includes(i)), render: false, budget: this.faceBudget }, { transfer: [arr.p.buffer, arr.fi.buffer, arr.fc.buffer], priority: 5 });
        cur = Mesh.fromArrays(out.mesh); notes = notes.concat(out.notes || []);
        (out.info || []).forEach((x, i) => { if (x) info[i] = x; });
        seg = [];
      };
      for (let i = 0; i < mods.length; i++) {
        const m = mods[i];
        if (!m.on || !m.view) continue;
        if (m.type === 'boolean' || (joinsPieces(m) && patternEstimate(cur, m.params).pieces <= JOIN_LIMIT)) {
          await flush();
          if (!this.manifold) this.loadManifold();
          const r = evaluate(cur, mods.map((x, k) => (k === i ? x : { ...x, on: false })), { refs, manifold: this.manifold });
          cur = r.mesh; notes = notes.concat(r.notes);
          (r.info || []).forEach((x, k) => { if (x && Object.keys(x).length) info[k] = x; });
        } else seg.push(i);
      }
      await flush();
      if (this.busy.get(def.id) !== key) return;   // something newer was asked for
      this.cache.set(def.id, { key, mesh: cur, notes, info });
      this.note(notes, def);
      this.onReady();
    } catch (e) {
      // the pool may be gone (no workers here): work it out on the page instead
      const r = this.now(def, { budget: this.faceBudget });
      this.cache.set(def.id, { key, mesh: r.mesh, notes: r.notes, info: r.info });
      this.onReady();
    } finally {
      if (this.busy.get(def.id) === key) this.busy.delete(def.id);
    }
  }
}
