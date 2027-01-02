/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/modifiers.js — the modifier stack of a mesh (0.7 MD.3), DOM-free. A mesh definition carries `mods`: an ordered list
 * of {type, on, view, render, params}; what shows (and exports, prints, renders) is the mesh with each modifier that is on
 * applied in turn — the mesh itself is never changed until a modifier is applied (Apply). This module evaluates one step at
 * a time on copies; mesh/mod-job.js runs it in compute's pool, the page keeps the results (mesh/mod-eval.js).
 *
 *   MOD_TYPES, MODS[type].defaults, cleanMods(list) (untrusted: types, numbers, references checked, at most 32)
 *   refsOf(mods) → the other objects a stack needs ({index, kind: 'object' | 'mask' | 'curve' | 'lattice' | 'picture', ref,
 *     paint: its paint is needed too})
 *   applyMod(mesh, mod, {render, ref, manifold}) → Mesh         (a new mesh; `ref` = the resolved data for the modifier)
 *   evaluate(mesh, mods, {render, refs, manifold, upTo, budget}) → {mesh, notes, info[i] ({level}: a lowered view level)}
 *
 * Modifiers (params): scale {factors [x, y, z], each 0.0001…10000, about the origin} · mirror {x, y, z, merge, dist} · array {count, mode linear|radial|curve, rel [x,y,z], abs [x,y,z],
 * axis, angle (degrees), merge, dist, curve (ref)} · subsurf {levels, renderLevels, adaptive (the view level comes down past `budget` faces),
 * limit (renders on the limit surface), flat (cut finer without rounding)} · bevel {width, segments, profile,
 * angle} · solidify {thickness, offset −1…1, rim} · boolean {op union|difference|intersect, target (ref)} · displace
 * {strength, scale, seed, dir normal|x|y|z} · weld {dist} · decimate {mode share|count, ratio, count} · smooth {factor, repeat} · lattice {cage
 * (ref)} · curve {curve (ref), axis x|y|z} · shrinkwrap {target (ref), offset} · deform {kind twist|bend|taper|stretch, axis x|y|z, angle (degrees,
 * twist and bend), factor (taper: end scale 0…100; stretch: −0.95…100, 0 = none), lo, hi (0…1 along the axis; the rest is carried rigidly), lockA, lockB
 * (leave the first / second other axis alone)} · relief {pattern grooves|knurl|honeycomb|bumps|cells|bricks|woodgrain|rooftiles|picture|material (MW.1787, `material`: the paint kept for placements that differ), size, depth
 * (signed), sharp 0…1, angle (degrees), lay box|uv|ball|slope (an older reader takes ball and slope as box, rooftiles as knurl), seed, image (a picture of the file, Model.images),
 * mask (ref: the pattern only inside that object; '' all of the surface), maskSide inside|outside, maskFade (length), part (the raised pattern as a second part
 * painted partColor; the body stays), partColor '#rrggbb'} (relief.js, mask.js); woodgrain is a pattern too (MW.1158).
 * pattern {kind wireframe|perforated|honeycomb|balls, thickness, section round|square, detail 6…12, join, outline, coplanar (degrees), wall, hole, dual, ball, struts, allow (run past the face limit)} (pattern-skin.js).
 * References are to other definitions in the model ('d12'; a curve: 'd12/curve:7'); the page resolves them into this
 * mesh's own space (resolveRef in mod-eval.js) and passes plain arrays in `refs`.
 */
import { Mesh, MeshError, FL_SHARP, LIMITS } from '../mesh.js';
import * as O from './ops.js';
import { wallGuard } from './decimate-guard.js';
import { subdivide, limitPositions } from './subdiv.js';
import { BoxTree } from '../bvh.js';
import { faceTable, joinSolids, facing, overlay, mend, planeKey, uvMap, uvAt, mapPaint, shownUV } from '../solid-union.js';
import { PATTERNS, relief, coarseLimit } from './relief.js';
import { maskSolid, maskWeights } from './mask.js';
import { PATTERN_KINDS, pattern as patternSkin } from './pattern-skin.js';
import { add3 as add, cross3 as cross, dot3 as dot, len3 as len, scale3 as mul, sub3 as sub } from '../geom-vec.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)

const num = (x, lo, hi, d) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d);
const int = (x, lo, hi, d) => Math.round(num(x, lo, hi, d));
const bool = (x, d) => (typeof x === 'boolean' ? x : d);
const one = (x, list, d) => (list.includes(x) ? x : d);
const vec3 = (x, d) => (Array.isArray(x) && x.length === 3 && x.every((y) => typeof y === 'number' && Number.isFinite(y) && Math.abs(y) < 1e6) ? x.slice() : d.slice());
const REF_RE = /^(d\d{1,16}|root)(\/(arc|circle|polygon|curve):\d{1,16})?$/;
const ref = (x) => (typeof x === 'string' && REF_RE.test(x) ? x : '');

const facs = (x, d) => (Array.isArray(x) && x.length === 3 && x.every((y) => typeof y === 'number' && Number.isFinite(y) && y >= 1e-4 && y <= 1e4) ? x.slice() : d.slice());

export const MODS = {
  // 0.8 GH.2: scale about the object's own origin, a factor for each of its red, green and blue axes. The same item sits on a
  // group or component stack (group-mods.js), where only scale and linear array are offered.
  scale: { defaults: { factors: [1, 1, 1] }, clean: (p) => ({ factors: facs(p.factors, [1, 1, 1]) }) },
  mirror: { defaults: { x: true, y: false, z: false, merge: true, dist: 0.001 }, clean: (p) => ({ x: bool(p.x, true), y: bool(p.y, false), z: bool(p.z, false), merge: bool(p.merge, true), dist: num(p.dist, 0, 10, 0.001) }) },
  array: { defaults: { count: 3, mode: 'linear', rel: [1, 0, 0], abs: [0, 0, 0], axis: 'z', angle: 360, merge: false, dist: 0.001, curve: '' },
    clean: (p) => ({ count: int(p.count, 1, 1000, 3), mode: one(p.mode, ['linear', 'radial', 'curve'], 'linear'), rel: vec3(p.rel, [1, 0, 0]), abs: vec3(p.abs, [0, 0, 0]), axis: one(p.axis, ['x', 'y', 'z'], 'z'), angle: num(p.angle, -3600, 3600, 360), merge: bool(p.merge, false), dist: num(p.dist, 0, 10, 0.001), curve: ref(p.curve) }) },
  subsurf: { defaults: { levels: 1, renderLevels: 2, adaptive: true, limit: true, flat: false }, clean: (p) => ({ levels: int(p.levels, 0, 6, 1), renderLevels: int(p.renderLevels, 0, 6, 2), adaptive: bool(p.adaptive, true), limit: bool(p.limit, true), flat: bool(p.flat, false) }) },
  bevel: { defaults: { width: 0.02, segments: 2, profile: 0.5, angle: 30 }, clean: (p) => ({ width: num(p.width, 0, 1e4, 0.02), segments: int(p.segments, 1, 32, 2), profile: num(p.profile, 0, 1, 0.5), angle: num(p.angle, 0, 180, 30) }) },
  solidify: { defaults: { thickness: 0.05, offset: -1, rim: true }, clean: (p) => ({ thickness: num(p.thickness, -1e4, 1e4, 0.05), offset: num(p.offset, -1, 1, -1), rim: bool(p.rim, true) }) },
  boolean: { defaults: { op: 'difference', target: '' }, clean: (p) => ({ op: one(p.op, ['union', 'difference', 'intersect'], 'difference'), target: ref(p.target) }) },
  displace: { defaults: { strength: 0.05, scale: 1, seed: 1, dir: 'normal' }, clean: (p) => ({ strength: num(p.strength, -1e4, 1e4, 0.05), scale: num(p.scale, 1e-6, 1e6, 1), seed: int(p.seed, 0, 1e6, 1), dir: one(p.dir, ['normal', 'x', 'y', 'z'], 'normal') }) },
  weld: { defaults: { dist: 0.001 }, clean: (p) => ({ dist: num(p.dist, 0, 10, 0.001) }) },
  // MW.812: a share of the triangles, or a triangle count (a file from before has no mode: share)
  decimate: { defaults: { mode: 'share', ratio: 0.5, count: 5000 }, clean: (p) => ({ mode: one(p.mode, ['share', 'count'], 'share'), ratio: num(p.ratio, 0.001, 1, 0.5), count: int(p.count, 4, 1e8, 5000) }) },
  smooth: { defaults: { factor: 0.5, repeat: 1 }, clean: (p) => ({ factor: num(p.factor, -2, 2, 0.5), repeat: int(p.repeat, 1, 200, 1) }) },
  lattice: { defaults: { cage: '' }, clean: (p) => ({ cage: ref(p.cage) }) },
  curve: { defaults: { curve: '', axis: 'x' }, clean: (p) => ({ curve: ref(p.curve), axis: one(p.axis, ['x', 'y', 'z'], 'x') }) },
  // MW.26: a global deformation by a typed angle or factor along one axis (twist, bend, taper, stretch)
  deform: { defaults: { kind: 'twist', axis: 'z', angle: 90, factor: 1, lo: 0, hi: 1, lockA: false, lockB: false },
    clean: (p) => {
      const kind = one(p.kind, ['twist', 'bend', 'taper', 'stretch'], 'twist');
      let lo = num(p.lo, 0, 1, 0), hi = num(p.hi, 0, 1, 1);
      if (hi < lo) [lo, hi] = [hi, lo];
      return { kind, axis: one(p.axis, ['x', 'y', 'z'], 'z'), angle: num(p.angle, -3600, 3600, 90), factor: kind === 'stretch' ? num(p.factor, -0.95, 100, 0) : num(p.factor, 0, 100, 1), lo, hi, lockA: bool(p.lockA, false), lockB: bool(p.lockB, false) };
    } },
  shrinkwrap: { defaults: { target: '', offset: 0 }, clean: (p) => ({ target: ref(p.target), offset: num(p.offset, -1e4, 1e4, 0) }) },
  // MW.130: a pattern or a picture raised from (or sunk into) the surface, as shape
  relief: { defaults: { pattern: 'knurl', size: 0.005, depth: 0.0005, sharp: 0, angle: 0, lay: 'box', seed: 1, image: '', material: '', mask: '', maskSide: 'inside', maskFade: 0, part: false, partColor: '#8a5a2b' },
    clean: (p) => ({ material: typeof p.material === 'string' && /^mat:[\w.-]{1,64}$/.test(p.material) ? p.material : '', part: p.part === true, partColor: typeof p.partColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.partColor) ? p.partColor.toLowerCase() : '#8a5a2b', pattern: one(p.pattern, PATTERNS, 'knurl'), size: num(p.size, 1e-6, 1e4, 0.005), depth: num(p.depth, -1e3, 1e3, 0.0005), sharp: num(p.sharp, 0, 1, 0), angle: num(p.angle, -3600, 3600, 0), lay: one(p.lay, ['box', 'uv', 'ball', 'slope'], 'box'), seed: int(p.seed, 0, 1e6, 1), image: typeof p.image === 'string' && /^[a-z0-9]{1,24}$/.test(p.image) ? p.image : '', mask: ref(p.mask), maskSide: one(p.maskSide, ['inside', 'outside'], 'inside'), maskFade: num(p.maskFade, 0, 1e4, 0) }) },
  // MW.300: the surface as struts, a perforated or honeycomb skin, or balls at its points (pattern-skin.js)
  pattern: { defaults: { kind: 'wireframe', thickness: 0.01, section: 'round', detail: 8, join: true, outline: false, coplanar: 10, wall: 0.01, hole: 0.02, dual: false, ball: 0.03, struts: false, allow: false },
    clean: (p) => ({ kind: one(p.kind, PATTERN_KINDS, 'wireframe'), thickness: num(p.thickness, 1e-9, 1e4, 0.01), section: one(p.section, ['round', 'square'], 'round'), detail: int(p.detail, 6, 12, 8), join: bool(p.join, true), outline: bool(p.outline, false), coplanar: num(p.coplanar, 0, 90, 10), wall: num(p.wall, 1e-9, 1e4, 0.01), hole: num(p.hole, 1e-9, 1e4, 0.02), dual: bool(p.dual, false), ball: num(p.ball, 1e-9, 1e4, 0.03), struts: bool(p.struts, false), allow: bool(p.allow, false) }) },
};
export const MOD_TYPES = Object.keys(MODS);

/** A stack from anything (a file, a clipboard, the panel): bad entries left out. */
export function cleanMods(list) {
  const out = [];
  for (const m of Array.isArray(list) ? list.slice(0, 32) : []) {
    if (!m || typeof m !== 'object' || !MODS[m.type]) continue;
    out.push({ type: m.type, on: m.on !== false, view: m.view !== false, render: m.render !== false, name: typeof m.name === 'string' ? m.name.replace(/[\u0000-\u001f]/g, ' ').slice(0, 60) : '', params: MODS[m.type].clean(m.params || {}) });
  }
  return out;
}
export const newMod = (type) => ({ type, on: true, view: true, render: true, name: '', params: structuredClone(MODS[type].defaults) });

/** The references a stack needs resolved: [{index, kind, ref}]. */
export function refsOf(mods) {
  const out = [];
  mods.forEach((m, i) => {
    if (!m.on) return;
    const p = m.params;
    if (m.type === 'boolean' && p.target) out.push({ index: i, kind: 'object', ref: p.target, paint: true });   // MW.1741
    if (m.type === 'shrinkwrap' && p.target) out.push({ index: i, kind: 'object', ref: p.target });
    if (m.type === 'relief' && p.mask) out.push({ index: i, kind: 'mask', ref: p.mask });
    if (m.type === 'lattice' && p.cage) out.push({ index: i, kind: 'lattice', ref: p.cage });
    if (m.type === 'relief' && p.pattern === 'picture' && p.image) out.push({ index: i, kind: 'picture', ref: p.image });
    if (m.type === 'relief' && p.pattern === 'material') out.push({ index: i, kind: 'material', ref: p.material || '' });   // MW.1787
    if ((m.type === 'curve' || (m.type === 'array' && p.mode === 'curve')) && p.curve) out.push({ index: i, kind: 'curve', ref: p.curve });
  });
  return out;
}

// ---- helpers ----
const P3 = (m, v) => [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]];
const norm = (a) => { const l = len(a); return l > 0 ? mul(a, 1 / l) : [0, 0, 0]; };
/** What tells whether joining went well: open sides, sides that two faces run along the same way, volume and area. `c`: the point the volume is taken from. */
function measure(m, c = null) {
  const b = m.bounds(), sides = new Set(), N = [0, 0, 0], r = { open: 0, twice: 0, volume: 0, area: 0, c: c || (b ? mul(add(b.min, b.max), 0.5) : [0, 0, 0]), size: b ? len(sub(b.max, b.min)) : 0 };
  for (let h = 0; h < m.nh; h++) {
    if (m.heDead(h)) continue;
    const k = m.hV[h] * 4294967296 + m.head(h);
    if (sides.has(k)) r.twice++; else sides.add(k);
    if (m.hTw[h] < 0) r.open++;
  }
  for (let f = 0; f < m.nf; f++) {
    if (m.faceDead(f)) continue;
    const vs = m.faceVerts(f, []), mid = mul(vs.reduce((t, v) => add(t, sub(P3(m, v), r.c)), [0, 0, 0]), 1 / vs.length);
    m.faceNormalRaw(f, N);
    r.volume += dot(N, mid) / 6; r.area += len(N) / 2;
  }
  return r;
}
/**
 * The mesh `make` gives, its points joined by `join(mesh, walls)` (walls: also take out the sides that then lie back to back; → how
 * far a point went at most). A result is only taken when it is sound: nothing opened, no edge with faces on top of each other, and
 * no more volume won or lost than the points' way explains. Else the sides stay, else the pieces stay apart, and a note says so.
 * `loose`: a mesh that is open already may open further, as Weld does on one.
 */
function joined(make, join, notes, loose = false) {
  let m = make();
  const was = measure(m);
  for (const walls of [true, false]) {
    try {
      const far = join(m, walls), now = measure(m, was.c);
      if (now.twice <= was.twice && (now.open <= was.open || (loose && was.open)) && Math.abs(now.volume - was.volume) <= was.area * (far + 1e-9 * was.size)) {
        if (!walls && !notes.includes('join')) notes.push('join');
        return m;
      }
    } catch (e) { if (!(e instanceof MeshError)) throw e; }
    m = make();
  }
  if (!notes.includes('join')) notes.push('join');
  return m;
}
/**
 * The vertices of different copies in one mesh that meet: Map vertex → the one it becomes. `copyOf`: a vertex → the number of its
 * copy. Two are a pair when they are within `dist`, neither has a nearer one in the other's copy, and no other copy has one that
 * is nearer to both. So a part thinner than `dist` keeps its thickness, also in a stack, and a mesh finer than `dist` its rows:
 * what lies behind the side that meets has its partner there.
 */
function pairCopies(m, dist, copyOf) {
  // the vertices at one place: within 1 µm, as 32-bit corners turned round an axis come back up to some tenths of one off it
  // (never nothing, and far away never less than what a number can tell apart there: the cells are counted through)
  let far = 0;
  for (const x of m.P.subarray(0, m.nv * 3)) far = Math.max(far, Math.abs(x));
  const TOL = Math.max(Math.min(dist, 1e-6), 1e-9, far * 1e-12), places = [], cells = new Map(), placeOf = new Int32Array(m.nv).fill(-1), cell = (...n) => n.join();
  const near = (p, r) => {
    const lo = p.map((x) => Math.floor((x - r) / (4 * TOL))), hi = p.map((x) => Math.floor((x + r) / (4 * TOL))), out = [];
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (const i of cells.get(cell(x, y, z)) || []) if (len(sub(places[i].p, p)) <= r) out.push(i);
    return out;
  };
  for (let v = 0; v < m.nv; v++) {
    if (m.vertDead(v) || m.vHe[v] < 0) continue;
    const p = P3(m, v);
    let i = near(p, TOL)[0];
    if (i === undefined) {
      const k = cell(...p.map((x) => Math.floor(x / (4 * TOL))));
      i = places.length; places.push({ p, vs: [], copies: new Set(), up: null });
      if (cells.has(k)) cells.get(k).push(i); else cells.set(k, [i]);
    }
    places[i].vs.push(v); places[i].copies.add(copyOf(v)); placeOf[v] = i;
  }
  // a place that only one copy has goes to the nearest of another; one that several have takes in what is right beside it
  const one = (q) => (q.copies.size === 1 ? [...q.copies][0] : -2);
  const box = (list) => new BoxTree(Float64Array.from(list.flatMap((q) => [...q.p, ...q.p]))), tree = box(places).group(Int32Array.from(places, one));
  const own = new Map(), pairs = [];
  for (const q of places) if (q.copies.size === 1 && !own.has(one(q))) own.set(one(q), { list: [], tree: null });
  for (const q of places) for (const c of q.copies) own.get(c)?.list.push(q);
  places.forEach((q, i) => {
    if (q.copies.size > 1) { for (const o of near(q.p, Math.min(3 * TOL, Math.max(dist, TOL)))) if (o !== i) pairs.push([len(sub(places[o].p, q.p)), Math.min(i, o), Math.max(i, o)]); return; }
    const { d, at } = tree.nearest(q.p, dist, one(q)), mine = own.get(one(q));
    for (const o of at) {
      const x = (mine.tree ||= box(mine.list)).nearest(places[o].p, d);
      if (!x.at.length || x.d >= d - 1e-9) pairs.push([d, Math.min(i, o), Math.max(i, o)]);   // else that one has a nearer one here
    }
  });
  pairs.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const find = (q) => { while (q.up) q = q.up; return q; };
  for (const [, a, b] of pairs) {
    const x = find(places[a]), y = find(places[b]), into = x.vs[0] < y.vs[0] ? x : y, from = into === x ? y : x;
    if (into === from || [...from.copies].some((c) => into.copies.has(c))) continue;   // one place of each copy
    from.up = into;
    for (const c of from.copies) into.copies.add(c);
  }
  // the vertices that meet, in clusters with one of each copy: two of one copy, as where two of its parts touch, each go with
  // those that run on to the same places
  const at = places.map(find), meet = new Map(), map = new Map(), next = new Map(), spot = (v) => at[placeOf[v]];
  for (let v = 0; v < m.nv; v++) if (placeOf[v] >= 0) { const q = spot(v); if (meet.has(q)) meet.get(q).push(v); else meet.set(q, [v]); }
  const many = new Set([...meet].filter(([q, vs]) => q.copies.size > 1 && vs.length > q.copies.size).map(([q]) => q));
  for (let h = 0; h < m.nh; h++) if (!m.heDead(h)) for (const [v, w] of [[m.hV[h], m.head(h)], [m.head(h), m.hV[h]]]) if (many.has(spot(v))) { if (!next.has(v)) next.set(v, new Set()); next.get(v).add(spot(w)); }
  for (const [q, vs] of meet) {
    if (q.copies.size < 2) continue;
    const sets = [], fit = (v, w) => [...next.get(v)].filter((x) => next.get(w).has(x)).length;
    for (const v of vs) {
      const c = copyOf(v);
      let free = null, best = -1;
      for (const x of sets) if (!x.copies.has(c)) { const n = many.has(q) ? fit(v, x.v) : 0; if (n > best) { best = n; free = x; } if (!many.has(q)) break; }
      if (free) { free.copies.add(c); map.set(v, free.v); } else sets.push({ v, copies: new Set([c]) });
    }
  }
  return map;
}
/** How far the farthest point of a Map vertex → vertex goes. */
const farthest = (m, map) => { let d = 0; for (const [v, w] of map) d = Math.max(d, len(sub(P3(m, v), P3(m, w)))); return d; };
/** How far from the plane across axis `k` the connected piece with vertex v reaches: → (v) => distance. */
function reachFrom(m, k) {
  const up = Int32Array.from({ length: m.nv }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let h = 0; h < m.nh; h++) if (!m.heDead(h)) up[find(m.hV[h])] = find(m.head(h));
  const far = new Float64Array(m.nv);
  for (let v = 0; v < m.nv; v++) if (!m.vertDead(v)) { const r = find(v); far[r] = Math.max(far[r], Math.abs(m.P[v * 3 + k])); }
  return (v) => far[find(v)];
}
/**
 * The points of a mesh that Mirror across axis `k` joins with their own image: those within `dist` of the plane, but not one that
 * has a neighbor nearer to the plane, straight on the way there: so a thin piece keeps its thickness and a fine mesh its rows.
 * A border that runs along the plane may go up and down: there only one that the border passes on its way to the plane is left out.
 */
function onMirror(m, k, dist) {
  const reach = reachFrom(m, k), out = [], off = (v) => Math.abs(m.P[v * 3 + k]), behind = new Uint8Array(m.nv);
  const back = new Map(), on = new Map();
  for (let h = 0; h < m.nh; h++) if (!m.heDead(h) && m.hTw[h] < 0) { back.set(m.head(h), m.hV[h]); on.set(m.hV[h], m.head(h)); }
  // does the border come down to v from a and on to b, each time more down than along, and from farther than one point up?
  const falls = (a, b, part) => off(a) - off(b) > part * len(sub(P3(m, a), P3(m, b)));
  const down = (a, v, b, way) => a !== undefined && b !== undefined && falls(a, v, 0.5) && falls(v, b, 0.5) && falls(a, b, 0.6) && (off(a) > dist || off(way.get(a) ?? v) > off(a));
  for (let h = 0; h < m.nh; h++) {
    if (m.heDead(h)) continue;
    if (m.hTw[h] < 0) {
      const v = m.hV[h], a = back.get(v), b = m.head(h);
      if (down(a, v, b, back) || down(b, v, a, on)) behind[v] = 1;
      continue;
    }
    const v = m.hV[h], w = m.head(h), d = off(v) - off(w), l = len(sub(P3(m, v), P3(m, w)));
    if (d > l / 2) behind[v] = 1; else if (-d > l / 2) behind[w] = 1;
  }
  for (let v = 0; v < m.nv; v++) if (!m.vertDead(v) && m.vHe[v] >= 0 && !behind[v] && off(v) <= Math.min(dist, reach(v) / 4)) out.push(v);
  return out;
}
const AX = { x: 0, y: 1, z: 2 };

/**
 * One mesh from copies of meshes: parts = [{mesh, map(p) → p, flip}] (flip = the copy is mirrored: its faces run the other
 * way). Paint, flags and the layers every part has go along.
 */
export function combine(parts) {
  const arrs = parts.map((pt) => pt.mesh.toArrays());
  let nv = 0, nf = 0, nc = 0;
  for (const a of arrs) { nv += a.nv; nf += a.nf; nc += a.fi.length; }
  const p = new Float64Array(nv * 3), fc = new Int32Array(nf), fi = new Int32Array(nc), fm = new Int32Array(nf), ff = new Uint8Array(nf), vf = new Uint8Array(nv), hf = new Uint8Array(nc);
  const paints = [], pidx = new Map();
  const names = arrs[0].attrs.filter((L) => arrs.every((a) => a.attrs.some((M) => M.name === L.name && M.domain === L.domain && M.size === L.size && M.type === L.type)));
  const attrs = names.map((L) => ({ name: L.name, domain: L.domain, size: L.size, type: L.type, data: new (L.type === 'f32' ? Float32Array : Int32Array)((L.domain === 'vertex' ? nv : L.domain === 'face' ? nf : nc) * L.size) }));
  let vo = 0, fo = 0, co = 0;
  arrs.forEach((a, i) => {
    const pt = parts[i];
    for (let v = 0; v < a.nv; v++) { const q = pt.map ? pt.map([a.p[v * 3], a.p[v * 3 + 1], a.p[v * 3 + 2]]) : [a.p[v * 3], a.p[v * 3 + 1], a.p[v * 3 + 2]]; p.set(q, (vo + v) * 3); vf[vo + v] = a.vf[v]; }
    const pm = a.paints.map((x) => { if (!x) return -1; if (!pidx.has(x)) { pidx.set(x, paints.length); paints.push(x); } return pidx.get(x); });
    let c = 0;
    for (let f = 0; f < a.nf; f++) {
      const n = a.fc[f];
      fc[fo + f] = n; fm[fo + f] = a.fm[f] >= 0 ? pm[a.fm[f]] ?? -1 : -1; ff[fo + f] = a.ff[f];
      for (let q = 0; q < n; q++) {
        // a mirrored face: the corners in reverse, each keeping its own vertex's data; the edge flags shift by one
        const src = pt.flip ? c + ((n - q) % n) : c + q;
        fi[co + c + q] = vo + a.fi[src];
        const side = pt.flip ? c + ((n - q - 1 + n) % n) : src;
        hf[co + c + q] = a.hf[side];
        for (let L = 0; L < names.length; L++) if (names[L].domain === 'corner' || names[L].domain === 'edge') {
          const sl = a.attrs.find((M) => M.name === names[L].name), s = sl.size, from = names[L].domain === 'edge' ? side : src;
          for (let j = 0; j < s; j++) attrs[L].data[(co + c + q) * s + j] = sl.data[from * s + j];
        }
      }
      c += n;
    }
    for (let L = 0; L < names.length; L++) {
      const sl = a.attrs.find((M) => M.name === names[L].name), s = sl.size, d = attrs[L].data;
      if (sl.domain === 'vertex') d.set(sl.data, vo * s); else if (sl.domain === 'face') d.set(sl.data, fo * s);
    }
    vo += a.nv; fo += a.nf; co += c;
  });
  return Mesh.fromArrays({ nv, nf, p, fc, fi, fm, ff, vf, hf, paints, attrs });
}
const bounds = (m) => m.bounds() || { min: [0, 0, 0], max: [0, 0, 0] };
/** A copy with its normals per vertex (for moving along them). */
const vnormals = (m) => O.vertexNormals(m);
/** A mesh from triangles (positions, indices), sharp where faces bend more than `deg`; `paint`: each triangle's, when painted. */
function fromTris(pos, tri, deg = 30, paint = null, maps = null, weld = true, notes = null) {
  const pts = [], faces = [];
  for (let i = 0; i < pos.length / 3; i++) pts.push([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
  for (let i = 0; i < tri.length; i += 3) faces.push([tri[i], tri[i + 1], tri[i + 2]]);
  const paints = paint && [...new Set(paint.filter(Boolean))];
  // the corner UVs of a mesh that keeps them (MW.1741)
  const uv = maps?.some(Boolean) ? [{ name: 'uv', domain: 'corner', size: 2, data: Float32Array.from(faces.flatMap((f, i) => f.flatMap((v) => (maps[i] ? uvAt(maps[i], pts[v]) : [0, 0])))) }] : [];
  const make = () => (paint ? Mesh.fromArrays({ nv: pts.length, nf: faces.length, p: pos, fc: new Int32Array(faces.length).fill(3), fi: Int32Array.from(tri), fm: paint.map((c) => (c ? paints.indexOf(c) : -1)), paints, attrs: uv })
    : Mesh.fromLists(pts, faces));
  let m = make();
  // corners at one place become one; where a cut face would not allow that (parts touching along a line), they stay as they are. Without
  // `weld` the triangles are joined as they should be already, and corners that only meet in one place stay apart
  if (weld) try { O.mergeByDistance(m, 1e-9, null); } catch { m = make(); notes?.push('join'); }
  const lim = Math.cos((deg * Math.PI) / 180), A = [0, 0, 0], B = [0, 0, 0];
  for (let h = 0; h < m.nh; h++) { const t = m.hTw[h]; if (m.heDead(h) || t < h) continue; m.faceNormal(m.hF[h], A); m.faceNormal(m.hF[t], B); if (dot(A, B) < lim) { m.hFl[h] |= FL_SHARP; m.hFl[t] |= FL_SHARP; } }
  return m;
}
function trianglesOf(m, withUVs = false) {
  const T = m.triangulate({ hidden: true }), pos = new Float64Array(m.nv * 3), tri = new Uint32Array(T.n * 3);
  pos.set(m.P.subarray(0, m.nv * 3));
  for (let i = 0; i < T.n * 3; i++) tri[i] = m.hV[T.tri[i]];
  const paint = Array.from({ length: T.n }, (_, i) => m.facePaint(T.face[i]) ?? undefined), layer = !!m.attrArray('uv');
  // for a Boolean (MW.1741): how each triangle's own UVs lie on it, worked out when first asked for
  let made;
  const uv = () => (withUVs && layer ? paint.map((_, i) => {
    const corners = [0, 1, 2].map((k) => T.tri[3 * i + k]);
    return uvMap(corners.map((h) => m.pos(m.hV[h])), corners.map((h) => m.uv(h))) ?? undefined;
  }) : []);
  return { pos, tri, paint, layer, get uv() { return (made ||= uv()); } };
}

/**
 * MW.1741: union, difference or intersection of two triangle soups {pos, tri, paint, uv, parts} through manifold, each face
 * keeping its paint. `own`: the paint the modified object's placement shows.
 */
function boolMesh({ Manifold, Mesh: MMesh }, op, a, b, own = undefined) {
  const made = [], keep = (x) => { made.push(x); return x; };
  // a mesh with UVs keeps them, on every face, where something shows by them: a painted face, or a picture or material on the
  // whole object. On one without UVs, a picture the cutter's UVs placed takes them into its paint
  const anyPaint = a.paint.some(Boolean) || !!b.paint?.some(Boolean);
  const layer = !!a.layer && (anyPaint || /^(img|mat):/.test(own || ''));
  if (!layer && anyPaint && b.uv?.some(Boolean)) {
    const moved = b.paint.map((c, i) => (b.uv[i] ? mapPaint(c, b.uv[i]) : c));
    if (new Set([...a.paint, ...moved].filter(Boolean)).size <= LIMITS.paints) b = { ...b, paint: moved };
  }
  const table = faceTable(), maps = [], painted = layer || anyPaint;
  // manifold's corners are 32-bit floats: with paint, it sees the two round their common middle, as the solid tools do
  const o = [0, 0, 0];
  if (painted) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const t of [a, b]) for (let i = 0; i < t.pos.length; i++) { const k = i % 3; if (t.pos[i] < lo[k]) lo[k] = t.pos[i]; if (t.pos[i] > hi[k]) hi[k] = t.pos[i]; }
    for (let k = 0; k < 3; k++) o[k] = lo[k] <= hi[k] ? (lo[k] + hi[k]) / 2 : 0;
  }
  // how the UVs of a result lie on a triangle: by its mesh's own, else as the view shows its paint without any, faced as the
  // result has it (a cutter's faces are turned round where they become the faces of a cut)
  const mapOf = (t, side, i, tri) => {
    if (!layer) return undefined;
    if (t.uv?.[i]) return t.uv[i];
    const pts = side === 'b' && op === 'difference' ? [tri[0], tri[2], tri[1]] : tri;
    return uvMap(pts, shownUV(t.paint?.[i] || own, pts)) ?? undefined;
  };
  /** Triangles from..to of a soup, with corners of their own numbering. */
  const solid = (t, side, from = 0, to = t.tri.length / 3) => {
    if (!painted && !(t.parts?.length > 1)) return { pos: t.pos, tv: t.tri, tris: null, paint: null, faceID: null };   // as it came
    const at = new Map(), pos = [];
    const tv = Uint32Array.from(t.tri.subarray(3 * from, 3 * to), (v) => { let i = at.get(v); if (i === undefined) { i = at.size; at.set(v, i); pos.push(t.pos[3 * v], t.pos[3 * v + 1], t.pos[3 * v + 2]); } return i; });
    const tris = Array.from({ length: to - from }, (_, i) => [0, 1, 2].map((k) => pos.slice(3 * tv[3 * i + k], 3 * tv[3 * i + k] + 3)));
    if (!painted) return { pos, tv, tris, paint: null, faceID: null };
    const paint = tris.map((_, i) => t.paint?.[from + i]);
    // one number for each plane, paint and picture mapping: handed back on the result
    const faceID = Uint32Array.from(tris, (tri, i) => {
      const map = mapOf(t, side, from + i, tri), id = table.id(side + planeKey(tri) + (map ? ':' + map.map((x) => Math.round(x * 1e4)) : ''), paint[i]);
      maps[id] = map;
      return id;
    });
    return { pos, tv, tris, paint, faceID };
  };
  const make = (x, turned = false) => {
    const triVerts = turned ? Uint32Array.from(x.tv, (_, k) => x.tv[k - (k % 3) + [0, 2, 1][k % 3]]) : x.tv;
    const mesh = new MMesh({ numProp: 3, vertProperties: Float32Array.from(x.pos, (v, k) => v - o[k % 3]), triVerts, ...(x.faceID ? { faceID: x.faceID } : {}) });
    mesh.merge();   // the cutter's triangles come with corners of their own
    return keep(new Manifold(mesh));
  };
  /** A manifold as triangles, with the number each carries; V: its corners, one array each, that its triangles share. */
  const read = (man) => {
    const g = man.getMesh(), np = g.numProp;
    const V = Array.from({ length: g.vertProperties.length / np }, (_, v) => [0, 1, 2].map((k) => g.vertProperties[v * np + k] + o[k]));
    return { g, V, tris: Array.from({ length: g.triVerts.length / 3 }, (_, i) => [0, 1, 2].map((k) => V[g.triVerts[3 * i + k]])), ids: painted ? Array.from(g.faceID) : null };
  };
  // where a face of a result lies on one of `on`, facing the same way, it shows that one's paint and mapping, the first of
  // `on` first: manifold shares a patch where solids lie on each other between them as it likes
  const look = (i) => (maps[i] ? table.get(i).paint + ':' + maps[i].map((x) => Math.round(x * 1e4)) : table.get(i).paint ?? '');
  const paintedBy = (body, on) => {
    const ids = on.flatMap((x) => Array.from(x.ids));
    const r = overlay(body.tris, body.ids.map(look), { tris: on.flatMap((x) => x.tris), paint: ids.map(look) });
    return r ? { tris: r.tris, ids: r.from.map((f, i) => (r.by[i] < 0 ? body.ids[f] : ids[r.by[i]])) } : body;
  };
  // a group cutter is several solids: each is taken on its own and joined, as the solid tools do
  const whole = (t, side) => {
    const one = () => { const x = solid(t, side); return { man: make(x), face: { tris: x.tris, ids: x.faceID } }; };
    if (!(t.parts?.length > 1)) return one();
    try {
      const solids = t.parts.map((end, i) => solid(t, side, i ? t.parts[i - 1] : 0, end));
      const man = joinSolids({ Manifold }, solids, make, keep);
      const faces = painted ? facing(solids.map((x) => ({ tris: x.tris, paint: x.faceID }))).map((f) => ({ tris: f.tris, ids: f.paint })) : [];
      return { man, face: painted ? paintedBy(read(man), faces) : null };
    } catch { return one(); }   // the pieces close only together
  };
  try {
    const A = whole(a, 'a'), B = whole(b, 'b');
    const R = keep(op === 'union' ? Manifold.union(A.man, B.man) : op === 'intersect' ? Manifold.intersection(A.man, B.man) : Manifold.difference(A.man, B.man));
    if (!painted) {
      const { vertProperties: v, numProp: np, triVerts } = R.getMesh(), pos = new Float64Array((v.length / np) * 3);
      for (let i = 0; i < pos.length / 3; i++) pos.set([v[i * np], v[i * np + 1], v[i * np + 2]], 3 * i);
      return fromTris(pos, triVerts);
    }
    // the mesh's own faces first; then the cutter's, turned round where they are the faces of a cut
    const cutter = op === 'difference' ? { tris: B.face.tris.map(([p0, p1, p2]) => [p0, p2, p1]), ids: B.face.ids } : B.face;
    const raw = read(R);
    // manifold's corners keep their numbers, also where a face was cut up for its paint, so parts that only touch stay apart
    // as manifold made them; only the corners the cutting added are new
    const build = ({ tris, ids }) => {
      const index = new Map(raw.V.map((p, i) => [p, i])), pts = raw.V.slice(), added = new Map();
      const num = (p) => {
        let i = index.get(p);
        if (i === undefined) { const k = p.join(); i = added.get(k); if (i === undefined) { i = pts.length; pts.push(p); added.set(k, i); } }
        return i;
      };
      const triVerts = Uint32Array.from(tris.flatMap((tri) => tri.map(num)));
      const pos = new Float64Array(3 * pts.length);
      pts.forEach((p, i) => pos.set(p, 3 * i));
      let paint = ids && ids.map((i) => table.get(i).paint);
      // a mesh holds only so many paints: past that, pictures give way to their average colour
      if (paint && new Set(paint.filter(Boolean)).size > LIMITS.paints) paint = paint.map((c) => (c?.startsWith('img:') ? c.slice(c.lastIndexOf('|') + 1) || undefined : c));
      return fromTris(pos, triVerts, 30, paint, ids && layer ? ids.map((i) => maps[i]) : null);
    };
    // cut up where faces lie on each other. Manifold's own triangles of no area can then leave the shape open: those are
    // mended first, and where even that does not close it, the faces stay as manifold made them
    const cut = build(paintedBy(raw, [A.face, cutter]));
    if (cut.info().closed) return cut;
    const fixed = mend(raw.tris);
    if (fixed) {
      const again = build(paintedBy({ tris: fixed.tris, ids: fixed.from.map((i) => raw.ids[i]) }, [A.face, cutter]));
      if (again.info().closed) return again;
    }
    return build(raw);
  } finally { for (const x of new Set(made)) x.delete?.(); }
}

// ---- value noise (seeded, smooth): for Displace ----
function hash3(x, y, z, seed) { let h = (x * 374761393 + y * 668265263 + z * 1274126177 + seed * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
export function noise3(x, y, z, seed = 1) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t), u = s(xf), v = s(yf), w = s(zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz, seed);
  return 2 * L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w) - 1;
}

// ---- decimate: quadric edge collapse (Garland and Heckbert, "Surface Simplification Using Quadric Error Metrics", 1997) ----
/**
 * opts (MW.512, the import's Reduce; the Decimate modifier passes no `lock`): `lock` (Uint8Array per vertex: a locked vertex never moves and is
 * never merged into an unlocked one, two locked ones are never joined: borders, material edges, creases and UV seams stay where they are),
 * `manifold` (a collapse that would pinch a closed surface, the link condition, is skipped; corners in one place that share an edge are
 * joined first), `guard` (MW.812, Decimate by triangle count:
 * a collapse that would let the surface pass through or touch itself is skipped, an end of the edge is tried when its middle will not do, and
 * the edges are gone over again while any collapse still succeeds; the result can then hold more than `target`). Returns {pos, tri, keep (the input triangle
 * each output triangle came from), vsrc (the input vertex each output vertex stands for)}.
 */
export function decimateTris(pos, tri, target, opts = {}) {
  const lock = opts.lock || null;
  const nv = pos.length / 3, nt = tri.length / 3;
  const Q = new Float64Array(nv * 10);
  const alive = new Uint8Array(nt).fill(1), parent = new Int32Array(nv);
  for (let i = 0; i < nv; i++) parent[i] = i;
  const find = (v) => { while (parent[v] !== v) { parent[v] = parent[parent[v]]; v = parent[v]; } return v; };
  const P = pos.slice();
  const addQ = (v, a, b, c, d) => { const o = v * 10; Q[o] += a * a; Q[o + 1] += a * b; Q[o + 2] += a * c; Q[o + 3] += a * d; Q[o + 4] += b * b; Q[o + 5] += b * c; Q[o + 6] += b * d; Q[o + 7] += c * c; Q[o + 8] += c * d; Q[o + 9] += d * d; };
  const vt = Array.from({ length: nv }, () => []);
  for (let t = 0; t < nt; t++) {
    const [a, b, c] = [tri[t * 3], tri[t * 3 + 1], tri[t * 3 + 2]];
    const A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], n = norm(cross(sub([P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], A), sub([P[c * 3], P[c * 3 + 1], P[c * 3 + 2]], A)));
    const d = -dot(n, A);
    for (const v of [a, b, c]) { addQ(v, n[0], n[1], n[2], d); vt[v].push(t); }
  }
  // open borders: a plane square to the face through the edge keeps them in place
  const ek = new Map();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const a = tri[t * 3 + k], b = tri[t * 3 + (k + 1) % 3]; const key = a < b ? a + ',' + b : b + ',' + a; ek.set(key, (ek.get(key) || 0) + 1); }
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const a = tri[t * 3 + k], b = tri[t * 3 + (k + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a;
    if (ek.get(key) !== 1) continue;
    const A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], B = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], c = tri[t * 3 + (k + 2) % 3];
    const fn = norm(cross(sub(B, A), sub([P[c * 3], P[c * 3 + 1], P[c * 3 + 2]], A))), n = norm(cross(sub(B, A), fn)), d = -dot(n, A);
    for (const v of [a, b]) for (let r = 0; r < 4; r++) addQ(v, n[0] * 10, n[1] * 10, n[2] * 10, d * 10);
  }
  // joining two corners in one place moves nothing; done first, the faces of no area between them are no hindrance to the other edges
  const samePlace = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) < 1e-9;
  const cost = (a, b) => {
    const o = new Float64Array(10);
    for (let i = 0; i < 10; i++) o[i] = Q[a * 10 + i] + Q[b * 10 + i];
    const s = lock && lock[a] ? a : lock && lock[b] ? b : -1;   // a locked end keeps its place
    const x = s >= 0 ? P[s * 3] : (P[a * 3] + P[b * 3]) / 2, y = s >= 0 ? P[s * 3 + 1] : (P[a * 3 + 1] + P[b * 3 + 1]) / 2, z = s >= 0 ? P[s * 3 + 2] : (P[a * 3 + 2] + P[b * 3 + 2]) / 2;
    const e = o[0] * x * x + 2 * o[1] * x * y + 2 * o[2] * x * z + 2 * o[3] * x + o[4] * y * y + 2 * o[5] * y * z + 2 * o[6] * y + o[7] * z * z + 2 * o[8] * z + o[9];
    // guarded: among edges that cost nothing (flat faces) the short ones go first, so no corner gathers hundreds of slivers
    const tie = opts.guard ? 1e-9 * ((P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2) : 0;
    return { e: opts.manifold && samePlace(a, b) ? -1 : Math.max(0, e) + tie, p: [x, y, z] };
  };
  // a heap of candidate edges (lazy: stale entries are skipped)
  const heap = [];
  const push = (e, a, b) => { heap.push([e, a, b]); let i = heap.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  for (const key of ek.keys()) { const [a, b] = key.split(',').map(Number); if (lock && lock[a] && lock[b]) continue; push(cost(a, b).e, a, b); }
  let live = nt;
  const adjacent = (a, b) => vt[a].some((t) => { if (!alive[t]) return false; let ha = false, hb = false; for (let k = 0; k < 3; k++) { const x = find(tri[t * 3 + k]); if (x === a) ha = true; if (x === b) hb = true; } return ha && hb; });
  // the link condition: the ends' shared neighbours are exactly the third corners of the triangles on the edge
  const linkOk = (a, b) => {
    const around = (v) => { const ts = new Set(), ns = new Set(); for (const t of vt[v]) if (alive[t] && !ts.has(t)) { ts.add(t); for (let k = 0; k < 3; k++) { const x = find(tri[t * 3 + k]); if (x !== v) ns.add(x); } } return { ts, ns }; };
    const A = around(a), B = around(b);
    let shared = 0, common = 0;
    for (const t of A.ts) if (B.ts.has(t)) shared++;
    for (const x of A.ns) if (x !== b && B.ns.has(x)) common++;
    return common <= shared && live > 4;
  };
  const at = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], corners = (t) => [find(tri[t * 3]), find(tri[t * 3 + 1]), find(tri[t * 3 + 2])];
  const guard = opts.guard ? wallGuard(P, nt, corners, alive) : null;
  let done = 0;
  // the guard turns collapses down that a later one makes possible: go over the live edges again while that still helps
  const again = () => {
    if (!guard || !done) return false;
    done = 0;
    const seen = new Set();
    for (let t = 0; t < nt; t++) if (alive[t]) { const v = corners(t); for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a; if (!seen.has(key)) { seen.add(key); push(cost(a, b).e, a, b); } } }
    return heap.length > 0;
  };
  // the triangles that would flip are a reason to skip a collapse
  const flips = (a, b, p) => {
    for (const v of [a, b]) for (const t of vt[v]) {
      if (!alive[t]) continue;
      const vs = corners(t);
      if (vs.includes(a) && vs.includes(b)) continue;
      const q = vs.map((x) => (x === a || x === b ? p : at(x))), before = vs.map(at);
      if (dot(cross(sub(q[1], q[0]), sub(q[2], q[0])), cross(sub(before[1], before[0]), sub(before[2], before[0]))) <= 0) return true;
    }
    return false;
  };
  const meetsWall = (a, b, p) => {
    const ring = new Set(), after = [];
    for (const v of [a, b]) for (const t of vt[v]) {
      if (!alive[t] || ring.has(t)) continue;
      ring.add(t);
      const vs = corners(t).map((x) => (x === b ? a : x));
      if (vs[0] !== vs[1] && vs[1] !== vs[2] && vs[0] !== vs[2]) after.push(vs);
    }
    return guard.blocks(ring, after, a, b, p);
  };
  while (live > target && (heap.length || again())) {
    const [e0, a0, b0] = pop();
    let a = find(a0), b = find(b0);
    if (a === b || !adjacent(a, b)) continue;
    if (lock) { if (lock[a] && lock[b]) continue; if (lock[b]) [a, b] = [b, a]; }   // the locked one stays
    // an entry made before its ends' quadrics grew is put back at today's cost
    const { e, p } = cost(a, b);
    if (e > e0 + Math.abs(e0) * 1e-9 + 1e-18) { push(e, a, b); continue; }
    if (opts.manifold && !linkOk(a, b)) continue;
    let q = e < 0 || !flips(a, b, p) ? p : null;
    if (guard && e >= 0) {
      // a curved wall shrinks under the middle of an edge; an end of it lies on the surface as it came
      const spots = lock && (lock[a] || lock[b]) ? [p] : [p, at(a), at(b)];
      q = spots.find((x) => !flips(a, b, x) && !meetsWall(a, b, x)) || null;
    }
    if (!q) continue;
    parent[b] = a;
    P[a * 3] = q[0]; P[a * 3 + 1] = q[1]; P[a * 3 + 2] = q[2];
    done++;
    for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i];
    for (const t of vt[b]) vt[a].push(t);
    for (const t of vt[a]) {
      if (!alive[t]) continue;
      const vs = [0, 1, 2].map((k) => find(tri[t * 3 + k]));
      if (vs[0] === vs[1] || vs[1] === vs[2] || vs[0] === vs[2]) { alive[t] = 0; live--; }
    }
    if (guard) { vt[a] = vt[a].filter((t) => alive[t]); guard.moved(vt[a], a, live); }
    const nb = new Set();
    for (const t of vt[a]) if (alive[t]) for (let k = 0; k < 3; k++) { const x = find(tri[t * 3 + k]); if (x !== a) nb.add(x); }
    for (const x of nb) push(cost(a, x).e, a, x);
  }
  const map = new Int32Array(nv).fill(-1), outP = [], outT = [], keep = [], vsrc = [];
  for (let t = 0; t < nt; t++) {
    if (!alive[t]) continue;
    keep.push(t);
    for (let k = 0; k < 3; k++) {
      const v = find(tri[t * 3 + k]);
      if (map[v] < 0) { map[v] = outP.length / 3; outP.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); vsrc.push(v); }
      outT.push(map[v]);
    }
  }
  return { pos: Float64Array.from(outP), tri: Uint32Array.from(outT), keep: Int32Array.from(keep), vsrc: Int32Array.from(vsrc) };
}

/**
 * The triangles of the faces, joined as the faces are, in place in `tri` (from trianglesOf). Mesh.triangulate makes them to be drawn: it
 * leaves out a face of no area (two corners in one place, as Bevel can leave them) and a corner in a straight side, can turn a triangle
 * over that is hardly wider than a line, and a face that crosses itself may miss one. Here every corner gets its triangle, every side of a
 * face is used once and every line across it by two triangles of that face only.
 */
function joinTris(m, tri) {
  const T = m.triangulate({ hidden: true }), P = m.P, N = [0, 0, 0], taken = new Set(), key = (v, w) => v * m.nv + w;
  for (let h = 0; h < m.nh; h++) if (!m.heDead(h)) taken.add(key(m.hV[h], m.head(h)));
  for (let i = 0, e; i < T.n; i = e) {
    for (e = i + 1; e < T.n && T.face[e] === T.face[i];) e++;
    if (e - i < 2) continue;
    const ring = m.faceCorners(T.face[i], []), n = ring.length, V = ring.map((h) => m.hV[h]), place = new Map(ring.map((h, k) => [h, k]));
    const at = (k) => [P[V[k] * 3], P[V[k] * 3 + 1], P[V[k] * 3 + 2]];
    // cut corners off one by one, the thinnest triangle first: those without a triangle so far, or all of them
    const clip = (list, all) => {
      const prev = V.map((_, k) => (k + n - 1) % n), next = V.map((_, k) => (k + 1) % n), cost = Array(n).fill(Infinity), gone = new Set();
      const rate = (k) => {
        const [p, q] = [prev[k], next[k]], [A, B, C] = [p, k, q].map(at), c = cross(sub(B, A), sub(C, A)), a = len(c);
        // turned over, or with another corner inside: only when there is nothing better; a line that is there already: last
        const within = (X) => [[A, B], [B, C], [C, A]].every(([x, y]) => dot(cross(sub(y, x), sub(X, x)), c) > 0);
        let bad = a > 1e-12 && dot(c, N) < 0;
        for (let x = next[q]; !bad && a > 1e-12 && x !== p; x = next[x]) bad = within(at(x));
        cost[k] = a + (bad ? 1e30 : 0) + (V[p] === V[q] || (prev[p] !== q && (taken.has(key(V[p], V[q])) || taken.has(key(V[q], V[p])))) ? 1e60 : 0);
      };
      const used = new Set(all ? [] : list.flat());
      for (let k = 0; k < n; k++) if (used.has(k)) gone.add(k); else rate(k);
      while (list.length < n - 2) {
        let k = -1;
        for (let x = 0; x < n; x++) if (!gone.has(x) && (k < 0 || cost[x] < cost[k])) k = x;
        if (k < 0) return;
        const [p, q] = [prev[k], next[k]];
        list.push([p, k, q]);
        gone.add(k); next[p] = q; prev[q] = p;
        for (const x of [p, q]) if (!gone.has(x)) rate(x);
      }
    };
    const fits = (list) => {
      const seen = new Set();
      for (const t of list) for (let k = 0; k < 3; k++) { const s = t[k] * n + t[(k + 1) % 3]; if (seen.has(s)) return false; seen.add(s); }
      for (let k = 0; k < n; k++) if (!seen.has(k * n + ((k + 1) % n))) return false;
      for (const s of seen) { const x = Math.floor(s / n), y = s % n; if (y !== (x + 1) % n && (!seen.has(y * n + x) || V[x] === V[y] || taken.has(key(V[x], V[y])))) return false; }
      return true;
    };
    m.faceNormalRaw(T.face[i], N);
    let list = [];
    for (let j = i; j < e; j++) {
      const [a, b, c] = [0, 1, 2].map((k) => place.get(T.tri[j * 3 + k]));
      if (a !== b) list.push((a < b && b < c) || (b < c && c < a) || (c < a && a < b) ? [a, b, c] : [a, c, b]);
    }
    if (list.length < n - 2) clip(list, false);
    if (list.length < n - 2 || !fits(list)) clip(list = [], true);
    list.forEach((t, j) => t.forEach((x, k) => {
      tri[(i + j) * 3 + k] = V[x];
      if (t[(k + 1) % 3] !== (x + 1) % n) taken.add(key(V[x], V[t[(k + 1) % 3]]));
    }));
  }
}

// ---- lattice: transfinite (Coons) volume interpolation of the cage's displacements ----
/** cage = {res: [nx, ny, nz], min, max (the rest box), disp: Map 'i,j,k' → [dx, dy, dz] (the boundary points' moves)}. */
export function latticeDisplace(p, cage) {
  const [nx, ny, nz] = cage.res, { min, max } = cage;
  const u = (p[0] - min[0]) / ((max[0] - min[0]) || 1), v = (p[1] - min[1]) / ((max[1] - min[1]) || 1), w = (p[2] - min[2]) / ((max[2] - min[2]) || 1);
  const D = (i, j, k) => cage.disp.get(i + ',' + j + ',' + k) || [0, 0, 0];
  // a boundary face of the grid, bilinear: s, t in 0…1 across it
  const face = (fixed, val, s, t) => {
    const [na, nb] = fixed === 0 ? [ny, nz] : fixed === 1 ? [nx, nz] : [nx, ny];
    const a = Math.max(0, Math.min(na - 1, s * (na - 1))), b = Math.max(0, Math.min(nb - 1, t * (nb - 1)));
    const a0 = Math.min(na - 2, Math.floor(a)), b0 = Math.min(nb - 2, Math.floor(b)), fa = a - Math.max(0, a0), fb = b - Math.max(0, b0);
    const A0 = Math.max(0, a0), B0 = Math.max(0, b0);
    const at = (x, y) => (fixed === 0 ? D(val, x, y) : fixed === 1 ? D(x, val, y) : D(x, y, val));
    const r = [0, 0, 0];
    const cs = [[A0, B0, (1 - fa) * (1 - fb)], [A0 + 1, B0, fa * (1 - fb)], [A0, B0 + 1, (1 - fa) * fb], [A0 + 1, B0 + 1, fa * fb]];
    for (const [x, y, k] of cs) { const d = at(Math.min(x, na - 1), Math.min(y, nb - 1)); r[0] += d[0] * k; r[1] += d[1] * k; r[2] += d[2] * k; }
    return r;
  };
  const edge = (axis, a, b, t) => {
    // an edge of the box along `axis`, the other two indices fixed at a (0 | last) and b; linear along it
    const n = [nx, ny, nz][axis], x = Math.max(0, Math.min(n - 1, t * (n - 1))), x0 = Math.min(n - 2, Math.floor(x)), f = x - Math.max(0, x0), X0 = Math.max(0, x0);
    const at = (i) => (axis === 0 ? D(i, a, b) : axis === 1 ? D(a, i, b) : D(a, b, i));
    const d0 = at(X0), d1 = at(Math.min(X0 + 1, n - 1));
    return [d0[0] + (d1[0] - d0[0]) * f, d0[1] + (d1[1] - d0[1]) * f, d0[2] + (d1[2] - d0[2]) * f];
  };
  const L = [nx - 1, ny - 1, nz - 1];
  const r = [0, 0, 0], acc = (d, k) => { r[0] += d[0] * k; r[1] += d[1] * k; r[2] += d[2] * k; };
  acc(face(0, 0, v, w), 1 - u); acc(face(0, L[0], v, w), u);
  acc(face(1, 0, u, w), 1 - v); acc(face(1, L[1], u, w), v);
  acc(face(2, 0, u, v), 1 - w); acc(face(2, L[2], u, v), w);
  for (const [a, A] of [[0, 1 - v], [L[1], v]]) for (const [b, B] of [[0, 1 - w], [L[2], w]]) acc(edge(0, a, b, u), -A * B);
  for (const [a, A] of [[0, 1 - u], [L[0], u]]) for (const [b, B] of [[0, 1 - w], [L[2], w]]) acc(edge(1, a, b, v), -A * B);
  for (const [a, A] of [[0, 1 - u], [L[0], u]]) for (const [b, B] of [[0, 1 - v], [L[1], v]]) acc(edge(2, a, b, w), -A * B);
  for (const [i, I] of [[0, 1 - u], [L[0], u]]) for (const [j, J] of [[0, 1 - v], [L[1], v]]) for (const [k, K] of [[0, 1 - w], [L[2], w]]) acc(D(i, j, k), I * J * K);
  return r;
}

// ---- along a curve ----
/** A polyline's frames by arc length: {length, at(s) → {p, t, n, b}} (n: the up direction made square to the tangent). */
export function curveFrames(pts) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + len(sub(pts[i], pts[i - 1])));
  const total = L[L.length - 1];
  const at = (s) => {
    const x = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < L.length - 1 && L[i] < x) i++;
    const seg = L[i] - L[i - 1] || 1, f = (x - L[i - 1]) / seg, p = add(pts[i - 1], mul(sub(pts[i], pts[i - 1]), f));
    const t = norm(sub(pts[i], pts[i - 1]));
    let up = Math.abs(t[2]) < 0.99 ? [0, 0, 1] : [0, 1, 0];
    const b = norm(cross(t, up)), n = cross(b, t);
    return { p, t, n, b };
  };
  return { length: total, at };
}

// ---- nearest point on triangles (shrinkwrap) ----
function closestOnTri(p, a, b, c) {
  // Ericson, "Real-Time Collision Detection", 5.1.5
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, mul(ab, d1 / (d1 - d3)));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, mul(ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, mul(sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))));
  const den = 1 / (va + vb + vc);
  return add(a, add(mul(ab, vb * den), mul(ac, vc * den)));
}
export function nearestOnTris(target) {
  const { pos, tri } = target, n = tri.length / 3, boxes = new Float64Array(n * 6);
  const V = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const xs = [pos[tri[t * 3] * 3 + k], pos[tri[t * 3 + 1] * 3 + k], pos[tri[t * 3 + 2] * 3 + k]];
    boxes[t * 6 + k] = Math.min(...xs); boxes[t * 6 + 3 + k] = Math.max(...xs);
  }
  const tree = new BoxTree(boxes);
  const size = tree.min ? len(sub(tree.max, tree.min)) || 1 : 1;
  const near = (p) => {
    let r = size / 64, best = null;
    for (let tries = 0; tries < 30 && !best; tries++, r *= 2) {
      tree.box(sub(p, [r, r, r]), add(p, [r, r, r]), (t) => {
        const q = closestOnTri(p, V(tri[t * 3]), V(tri[t * 3 + 1]), V(tri[t * 3 + 2])), d = len(sub(q, p));
        if (!best || d < best.d) best = { q, d, t };
        return false;
      });
      if (best && best.d > r) best = null;   // something nearer may sit just outside the box: look wider
    }
    return best;
  };
  // only the distance, and no further than `limit` (MW.843, a mask's fade); the last hit bounds the next, neighbouring, point
  let last = -1;
  near.within = (p, limit) => {
    const far = (t) => len(sub(closestOnTri(p, V(tri[t * 3]), V(tri[t * 3 + 1]), V(tri[t * 3 + 2])), p));
    let best = last < 0 ? limit : Math.min(limit, far(last));
    tree.walk((lo, hi) => Math.hypot(Math.max(lo[0] - p[0], 0, p[0] - hi[0]), Math.max(lo[1] - p[1], 0, p[1] - hi[1]), Math.max(lo[2] - p[2], 0, p[2] - hi[2])) < best,
      (t) => { const d = far(t); if (d < best) { best = d; last = t; } return false; });
    return best;
  };
  return near;
}

// ---- one modifier ----
/** Faces after `levels` of Catmull-Clark: every corner becomes a quad, then ×4 per level. */
export function subdividedFaces(mesh, levels) {
  if (!levels) return mesh.faceCount;
  let corners = 0;
  for (let f = 0; f < mesh.nf; f++) if (!mesh.faceDead(f)) corners += mesh.faceSize(f);
  return corners * 4 ** (levels - 1);
}
export function applyMod(mesh, mod, { render = false, ref = null, manifold = null, notes = [], budget = 0, info = {} } = {}) {
  const p = mod.params;
  switch (mod.type) {
    case 'scale': {
      const f = p.factors;
      return combine([{ mesh, map: (q) => [q[0] * f[0], q[1] * f[1], q[2] * f[2]] }]);
    }
    case 'mirror': {
      let cur = mesh;
      for (const ax of ['x', 'y', 'z']) {
        if (!p[ax]) continue;
        const k = AX[ax], half = cur;
        const both = () => combine([{ mesh: half }, { mesh: half, map: (q) => { const r = q.slice(); r[k] = -r[k]; return r; }, flip: true }]);
        if (!p.merge) { cur = both(); continue; }
        // a piece that lies flat on the plane is its own image
        const own = (m, from) => { const reach = reachFrom(m, k), fs = []; for (let f = from; f < m.nf; f++) if (!m.faceDead(f) && reach(m.hV[m.fHe[f]]) <= 1e-9) fs.push(f); return fs; };
        if (own(half, 0).length === half.faceCount) continue;
        cur = joined(() => { const m = both(), fs = own(m, m.nf / 2); if (fs.length) m.removeFaces(fs); return m; }, (m, walls) => {
          const nv = m.nv / 2, map = new Map();
          let far = 0;
          for (const v of onMirror(m, k, p.dist)) if (v < nv && !m.vertDead(v + nv)) { map.set(v + nv, v); far = Math.max(far, Math.abs(m.P[v * 3 + k])); m.P[v * 3 + k] = 0; }
          O.mergeInto(m, map, { walls: walls ? { copyOf: (v) => (v < nv ? 0 : 1) } : null });
          return far;
        }, notes);
      }
      return cur;
    }
    case 'array': {
      const n = p.count, b = bounds(mesh), size = sub(b.max, b.min);
      const parts = [];
      if (p.mode === 'radial') {
        const k = AX[p.axis], full = Math.abs(Math.abs(p.angle) - 360) < 1e-9, step = ((p.angle * Math.PI) / 180) / (full ? n : Math.max(1, n - 1));
        for (let i = 0; i < n; i++) {
          const a = step * i, c = Math.cos(a), s = Math.sin(a);
          parts.push({ mesh, map: (q) => { const r = q.slice(), i1 = (k + 1) % 3, i2 = (k + 2) % 3; r[i1] = q[i1] * c - q[i2] * s; r[i2] = q[i1] * s + q[i2] * c; return r; } });
        }
      } else if (p.mode === 'curve' && ref?.pts?.length > 1) {
        const F = curveFrames(ref.pts), len0 = Math.max(1e-9, size[0] * (p.rel[0] || 1) + p.abs[0]);
        for (let i = 0; i < n && i * len0 <= F.length + 1e-9; i++) {
          const fr = F.at(i * len0 + (size[0] / 2));
          parts.push({ mesh, map: (q) => { const x = q[0] - (b.min[0] + size[0] / 2); return add(fr.p, add(add(mul(fr.t, x), mul(fr.b, -q[1])), mul(fr.n, q[2]))); } });
        }
      } else {
        const d = add([size[0] * p.rel[0], size[1] * p.rel[1], size[2] * p.rel[2]], p.abs);
        for (let i = 0; i < n; i++) parts.push({ mesh, map: (q) => add(q, mul(d, i)) });
      }
      if (!parts.length) return mesh.clone();
      if (!p.merge) return combine(parts);
      return joined(() => combine(parts), (m, walls) => {
        const nv = m.nv / parts.length, copyOf = (v) => Math.floor(v / nv), map = pairCopies(m, p.dist, copyOf), far = farthest(m, map);
        O.mergeInto(m, map, { walls: walls ? { copyOf } : null });
        return far;
      }, notes);
    }
    case 'subsurf': {
      // the view's level comes down on a big mesh (adaptive: the computer's face budget); renders keep theirs, on the limit surface
      let L = render ? p.renderLevels : p.levels;
      if (!render && p.adaptive && budget > 0) { while (L > 0 && subdividedFaces(mesh, L) > budget) L--; if (L < p.levels) info.level = L; }
      const r = subdivide(mesh, L, { flat: p.flat });
      if (render && p.limit && !p.flat && L > 0) { const lp = limitPositions(r); for (let v = 0; v < r.nv; v++) if (!r.vertDead(v)) { r.P[v * 3] = lp[v * 3]; r.P[v * 3 + 1] = lp[v * 3 + 1]; r.P[v * 3 + 2] = lp[v * 3 + 2]; } }
      return r;
    }
    case 'bevel': {
      const m = mesh.clone(), lim = Math.cos((p.angle * Math.PI) / 180), A = [0, 0, 0], B = [0, 0, 0], es = [];
      for (let h = 0; h < m.nh; h++) { const t = m.hTw[h]; if (m.heDead(h) || t < h) continue; m.faceNormal(m.hF[h], A); m.faceNormal(m.hF[t], B); if (dot(A, B) < lim) es.push(h); }
      if (!es.length || !(p.width > 0)) return m;
      try { O.bevel(m, { edges: es, width: p.width, segments: p.segments, profile: p.profile }); } catch (e) { notes.push('bevel'); return mesh.clone(); }
      return m;
    }
    case 'solidify': {
      // a thickness below zero goes the other way: the copy further out along the normals is the outside all the same
      const N = vnormals(mesh), t = p.thickness, [o2, o1] = [(t * (p.offset + 1)) / 2, (t * (p.offset - 1)) / 2].sort((a, b) => a - b);
      const along = (d) => (q, v) => [q[0] + N[v * 3] * d, q[1] + N[v * 3 + 1] * d, q[2] + N[v * 3 + 2] * d];
      // the vertex index is needed: shift copies by hand
      const outer = mesh.clone(), inner = mesh.clone();
      for (const [m, d] of [[outer, o1], [inner, o2]]) { const f = along(d); for (let v = 0; v < m.nv; v++) if (!m.vertDead(v)) { const q = f(P3(m, v), v); m.P[v * 3] = q[0]; m.P[v * 3 + 1] = q[1]; m.P[v * 3 + 2] = q[2]; } }
      const nvOuter = outer.toArrays().nv;
      const two = () => combine([{ mesh: outer }, { mesh: inner, flip: true }]), out = two();
      if (p.rim) {
        // the open border of the outer copy, joined to the same border of the inner one
        const adds = [];
        for (let h = 0; h < out.nh; h++) {
          if (out.heDead(h) || out.hTw[h] >= 0) continue;
          const a = out.hV[h], b = out.head(h);
          if (a >= nvOuter || b >= nvOuter) continue;
          adds.push({ verts: [b, a, a + nvOuter, b + nvOuter], mat: out.fMat[out.hF[h]], from: out.hF[h], corners: [out.hNx[h], h, h, out.hNx[h]] });
        }
        try { out.replaceFaces([], adds); } catch (e) { notes.push('solidify'); return two(); }
      }
      return out;
    }
    case 'boolean': {
      if (!ref?.tris || !manifold) { notes.push(manifold ? 'boolean_target' : 'boolean_later'); return mesh.clone(); }
      try { return boolMesh(manifold, p.op, trianglesOf(mesh, true), ref.tris, ref.own); } catch (e) { notes.push('boolean_not_solid'); return mesh.clone(); }
    }
    case 'displace': {
      const m = mesh.clone(), N = vnormals(m), k = p.dir === 'normal' ? -1 : AX[p.dir];
      for (let v = 0; v < m.nv; v++) {
        if (m.vertDead(v)) continue;
        const q = P3(m, v), d = noise3(q[0] / p.scale, q[1] / p.scale, q[2] / p.scale, p.seed) * p.strength;
        if (k < 0) { m.P[v * 3] += N[v * 3] * d; m.P[v * 3 + 1] += N[v * 3 + 1] * d; m.P[v * 3 + 2] += N[v * 3 + 2] * d; } else m.P[v * 3 + k] += d;
      }
      return m;
    }
    case 'relief': {
      const pic = p.pattern === 'picture';
      if (pic && !ref?.image && !ref?.loading) notes.push('relief_picture');
      // MW.843: the mask; one that is gone or has no closed mesh is not used and the panel says so (info.mask)
      let weights = null;
      if (p.mask) {
        const solid = ref?.mask ? maskSolid(ref.mask) : null;
        if (!solid) info.mask = 'gone';
        else if (!solid.parts.length) info.mask = 'open';
        else {
          if (solid.open) info.mask = 'part';
          weights = (m) => maskWeights(solid, m, { side: p.maskSide, fade: p.maskFade, nearest: nearestOnTris });
        }
      }
      const mat = p.pattern === 'material';   // MW.1787
      const r = relief(mesh, p, pic ? ref?.image || null : mat ? ref?.material || null : null, weights);
      if (r.noUV) notes.push('relief_uv');
      info.ball = r.ball || null;
      info.edge = r.edge; info.longest = r.longest;
      if (mat) info.material = r.material || { found: false, detail: 0 };
      info.coarse = mat ? !!r.material?.found && r.edge > coarseLimit('material', r.material.detail) * (1 + 1e-9) : r.edge > coarseLimit(p.pattern, p.size) * (1 + 1e-9);
      // MW.1158: the pattern as a part of its own. A modifier gives back one mesh, so while it is live the part is in that mesh, painted its
      // own color; Apply (context-menu-ui.js) takes the faces with that paint out into a second object.
      if (r.part) {
        for (let f = 0; f < r.part.nf; f++) if (!r.part.faceDead(f)) r.part.setFaceMat(f, r.part.paintIndex(p.partColor));
        info.partFaces = r.part.faceCount;
        return combine([{ mesh: r.mesh }, { mesh: r.part }]);
      }
      return r.mesh;
    }
    case 'pattern': {
      const r = patternSkin(mesh, p, { manifold });
      for (const n of r.notes) notes.push(n);
      info.pattern = r.info;
      return r.mesh;
    }
    case 'weld': return joined(() => mesh.clone(), (m, walls) => {
      const map = O.closeVerts(m, p.dist), far = farthest(m, map);
      O.mergeInto(m, map, { walls: walls ? { reach: p.dist / 20 } : null });
      return far;
    }, notes, true);
    case 'decimate': {
      const byCount = p.mode === 'count';
      if (!byCount && p.ratio >= 1) return mesh.clone();
      const t = trianglesOf(mesh), before = t.tri.length / 3;
      let open = false;
      for (let h = 0; h < mesh.nh && !open; h++) open = !mesh.heDead(h) && mesh.hTw[h] < 0;
      joinTris(mesh, t.tri);
      const target = byCount ? p.count : Math.max(4, Math.round(before * p.ratio));
      info.decimate = { before, asked: target, got: before };
      if (byCount && target >= before) return mesh.clone();
      const r = decimateTris(t.pos, t.tri, target, { manifold: true, guard: byCount });
      info.decimate.got = r.tri.length / 3;
      return fromTris(r.pos, r.tri, 30, null, null, open, notes);
    }
    case 'smooth': { const m = mesh.clone(), vs = []; for (let v = 0; v < m.nv; v++) if (!m.vertDead(v)) vs.push(v); O.smoothVerts(m, vs, { factor: p.factor, repeat: p.repeat }); return m; }
    case 'lattice': {
      if (!ref?.cage) { notes.push('lattice_cage'); return mesh.clone(); }
      const m = mesh.clone();
      for (let v = 0; v < m.nv; v++) { if (m.vertDead(v)) continue; const d = latticeDisplace(P3(m, v), ref.cage); m.P[v * 3] += d[0]; m.P[v * 3 + 1] += d[1]; m.P[v * 3 + 2] += d[2]; }
      return m;
    }
    case 'curve': {
      if (!ref?.pts || ref.pts.length < 2) { notes.push('curve_ref'); return mesh.clone(); }
      const m = mesh.clone(), F = curveFrames(ref.pts), k = AX[p.axis], i1 = (k + 1) % 3, i2 = (k + 2) % 3;
      for (let v = 0; v < m.nv; v++) {
        if (m.vertDead(v)) continue;
        const q = P3(m, v), fr = F.at(q[k]), r = add(fr.p, add(mul(fr.b, -q[i1]), mul(fr.n, q[i2])));
        m.P[v * 3] = r[0]; m.P[v * 3 + 1] = r[1]; m.P[v * 3 + 2] = r[2];
      }
      return m;
    }
    case 'deform': {
      const k = AX[p.axis], i1 = (k + 1) % 3, i2 = (k + 2) % 3, m = mesh.clone();
      const ang = (p.kind === 'twist' || p.kind === 'bend') ? p.angle : 0;
      const none = p.kind === 'taper' ? p.factor === 1 : p.kind === 'stretch' ? p.factor === 0 : ang === 0;
      let t0 = Infinity, t1 = -Infinity;
      for (let v = 0; v < m.nv; v++) if (!m.vertDead(v)) { const t = m.P[v * 3 + k]; if (t < t0) t0 = t; if (t > t1) t1 = t; }
      if (!(t1 - t0 > 1e-12)) { notes.push('deform_flat'); return m; }
      if (none) return m;
      const L = t1 - t0, a0 = t0 + p.lo * L, a1 = t0 + p.hi * L, W = a1 - a0, th = (ang * Math.PI) / 180;
      const g = 1 / Math.sqrt(1 + p.factor);
      for (let v = 0; v < m.nv; v++) {
        if (m.vertDead(v)) continue;
        const o = P3(m, v), t = o[k], a = o[i1], b = o[i2], s = W > 1e-12 ? Math.max(0, Math.min(1, (t - a0) / W)) : (t >= a0 ? 1 : 0);
        let nt = t, na = a, nb = b;
        if (p.kind === 'twist') { const f = th * s, c = Math.cos(f), sn = Math.sin(f); na = a * c - b * sn; nb = a * sn + b * c; }
        else if (p.kind === 'taper') { const f = 1 + (p.factor - 1) * s; na = a * f; nb = b * f; }
        else if (p.kind === 'stretch') { const e = 1 + p.factor, c = t >= a0 - 1e-12 ? g : 1; nt = a0 + (Math.min(Math.max(t, a0), a1) - a0) * e + (t < a0 ? t - a0 : 0) + (t > a1 ? t - a1 : 0); na = a * c; nb = b * c; }
        else if (W > 1e-12) {
          // the axis onto a circular arc of angle th over a0…a1 (length kept), curling towards the first other axis; outside it carries on straight
          const R = W / th, u = Math.min(Math.max(t - a0, 0), W), ph = u / R, rr = R - a;
          nt = a0 + rr * Math.sin(ph); na = R - rr * Math.cos(ph);
          if (t < a0) nt += t - a0; else if (t > a1) { nt += (t - a1) * Math.cos(th); na += (t - a1) * Math.sin(th); }
        }
        if (p.lockA) na = a;
        if (p.lockB) nb = b;
        m.P[v * 3 + k] = nt; m.P[v * 3 + i1] = na; m.P[v * 3 + i2] = nb;
      }
      return m;
    }
    case 'shrinkwrap': {
      if (!ref?.tris) { notes.push('shrinkwrap_target'); return mesh.clone(); }
      const m = mesh.clone(), near = nearestOnTris(ref.tris), N = vnormals(m);
      for (let v = 0; v < m.nv; v++) {
        if (m.vertDead(v)) continue;
        const hit = near(P3(m, v));
        if (!hit) continue;
        const r = add(hit.q, mul([N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], p.offset));
        m.P[v * 3] = r[0]; m.P[v * 3 + 1] = r[1]; m.P[v * 3 + 2] = r[2];
      }
      return m;
    }
    default: return mesh.clone();
  }
}

/** The stack applied in turn (only modifiers on, and on for the view or the render as asked). → {mesh, notes}. */
export function evaluate(mesh, mods, { render = false, refs = new Map(), manifold = null, upTo = Infinity, budget = 0 } = {}) {
  let cur = mesh;
  const notes = [], info = [];
  mods.forEach((m, i) => {
    if (i > upTo || !m.on || !(render ? m.render : m.view)) return;
    try { cur = applyMod(cur, m, { render, ref: refs.get(i) || null, manifold, notes, budget, info: (info[i] = {}) }); } catch (e) {
      // the view asks for this while it draws: a mesh one modifier cannot take shows without that modifier
      if (!(e instanceof MeshError)) throw e;
      notes.push('failed');
    }
  });
  return { mesh: cur === mesh ? mesh : cur, notes, info };
}
