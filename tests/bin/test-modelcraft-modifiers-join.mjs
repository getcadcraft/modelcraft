#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-modifiers-join.mjs: Mirror, Array and Weld join solids that touch into one (mesh/modifiers.js, mesh/ops.js), what
 * cannot be joined stays apart with a note, parts thinner than the merge distance keep their thickness, Apply keeps the mesh of a
 * stack that changes nothing, and Solidify takes a thickness below zero. Without a browser.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { Mesh, MeshError, FL_SHARP } = await load('mesh.js'), { replaceMesh } = await load('mesh/pieces.js').catch(() => ({})), { MODS, newMod, cleanMods, evaluate } = await load('mesh/modifiers.js'), { mergeByDistance } = await load('mesh/ops.js');

let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (got === '' ? '' : ' - ' + JSON.stringify(got))); } };
const box = (x, y, z, w = 1, d = 1, h = 1) => Mesh.fromLists([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z], [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]],
  [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]);
const sheet = (n, z = 0, x0 = 0) => { const p = [], f = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push([x0 + i, j, z]); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; f.push([a, a + 1, a + n + 2, a + n + 1]); } return Mesh.fromLists(p, f); };
/** {faces, open edges, pieces, volume} of a mesh. */
const facts = (m) => {
  let open = 0, volume = 0;
  const of = new Map();
  const find = (x) => { while (of.get(x) !== x) { of.set(x, of.get(of.get(x))); x = of.get(x); } return x; };
  for (let f = 0; f < m.nf; f++) if (!m.faceDead(f)) of.set(f, f);
  for (let h = 0; h < m.nh; h++) if (!m.heDead(h)) { if (m.hTw[h] < 0) open++; else of.set(find(m.hF[h]), find(m.hF[m.hTw[h]])); }
  const T = m.triangulate(), P = (k) => { const v = m.hV[T.tri[k]] * 3; return [m.P[v], m.P[v + 1], m.P[v + 2]]; };
  for (let i = 0; i < T.n; i++) { const [a, b, c] = [P(i * 3), P(i * 3 + 1), P(i * 3 + 2)]; volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
  return { faces: m.faceCount, open, pieces: new Set([...of.keys()].map(find)).size, volume: Math.round(volume * 1e6) / 1e6 };
};
const run = (mesh, ...mods) => { const list = cleanMods(mods.map(([type, params]) => ({ ...newMod(type), params: { ...MODS[type].defaults, ...params } }))); try { const r = evaluate(mesh, list); return { ...facts(r.mesh), notes: r.notes.join() }; } catch (e) { return { thrown: e.code || e.message }; } };
const is = (got, want, what) => ok(Object.entries(want).every(([k, v]) => got[k] === v), what, got);

// ── solids that touch are one ──
is(run(box(0, 0, 0), ['mirror', {}]), { faces: 10, open: 0, pieces: 1, volume: 2, notes: '' }, 'Mirror as it starts, a box with a side on the plane: one solid, no wall inside');
is(run(box(0, 0, 0), ['mirror', { y: true }]), { faces: 16, open: 0, pieces: 1, volume: 4, notes: '' }, 'Mirror across two planes: one solid');
is(run(box(0, 0, 0), ['mirror', { y: true, z: true }]), { faces: 24, open: 0, pieces: 1, volume: 8, notes: '' }, 'Mirror across three planes: one solid');
is(run(box(0, 0, 0), ['array', { count: 4, merge: true }]), { faces: 18, open: 0, pieces: 1, volume: 4, notes: '' }, 'Array with Merge: one bar');
is(run(box(0, 0, 0), ['array', { count: 3 }], ['weld', {}]), { faces: 14, open: 0, pieces: 1, volume: 3, notes: '' }, 'Array, then Weld: one bar too');
is(run(box(0, 0, 0), ['mirror', {}], ['subsurf', { levels: 1, flat: true }]), { faces: 40, pieces: 1, volume: 2 }, 'a modifier after it works on the one solid');

// ── what was right stays ──
is(run(box(0, 0, 0), ['mirror', { merge: false }]), { faces: 12, pieces: 2, volume: 2 }, 'without Merge the halves stay two');
is(run(box(0.5, 0, 0), ['mirror', {}]), { faces: 12, pieces: 2, volume: 2 }, 'halves that do not touch stay two');
is(run(sheet(3), ['mirror', {}]), { faces: 18, pieces: 1, notes: '' }, 'two halves of a sheet join at their border');
is(run(sheet(3), ['mirror', { x: false, z: true }]), { faces: 9, pieces: 1, notes: '' }, 'a sheet that lies on the mirror plane is not doubled');
{
  const half = box(0, 0, 0);
  half.removeFaces([5]);   // open towards the plane, as a half is usually modeled
  is(run(half, ['mirror', {}]), { faces: 10, open: 0, pieces: 1, volume: 2, notes: '' }, 'a half that is open at the plane closes');
}
{
  const m = box(0, 0, 0), n = mergeByDistance(m, 1e-4);
  ok(n === 0 && facts(m).faces === 6, 'Merge in the mesh workspace leaves a box as it is');
}

// ── what cannot be joined ──
is(run(box(0, 0, 0), ['array', { count: 2, rel: [1, 1, 0], merge: true }]), { faces: 12, open: 0, pieces: 2, volume: 2 }, 'two boxes that touch along an edge only stay two');
is(run(box(0, 0, 0), ['array', { mode: 'radial', count: 4, merge: true }]), { faces: 16, open: 0, pieces: 1, volume: 4, notes: '' }, 'four boxes round an axis are one');
is(run(box(0, 0, 0), ['array', { mode: 'radial', count: 3, merge: true }]), { faces: 18, open: 0, pieces: 3, volume: 3, notes: 'join' }, 'three that only touch on the axis stay three, and a note says so');
is(run(box(0, 0, 0), ['array', { mode: 'radial', count: 3, merge: true }], ['scale', { factors: [2, 2, 2] }]), { faces: 18, volume: 24, notes: 'join' }, 'and the next modifier still works');

{
  const m = box(0, 0, 0);
  m.clone = () => { throw new MeshError('limit'); };   // stands in for a mesh that a modifier cannot take
  const r = run(m, ['weld', {}], ['scale', { factors: [2, 1, 1] }]);
  is(r, { faces: 6, volume: 2, notes: 'failed' }, 'a modifier that gives an error is left out, with a note, and the next one works');
}

// ── thinner than the merge distance (1 mm as it starts) ──
const plate = (t, z = 0) => box(0, 0, z, 0.1, 0.05, t), mm3 = (m) => { const f = facts(m), T = m.triangulate(), P = (k) => { const v = m.hV[T.tri[k]] * 3; return [m.P[v] * 1000, m.P[v + 1] * 1000, m.P[v + 2] * 1000]; }; let v = 0; for (let i = 0; i < T.n; i++) { const [a, b, c] = [P(i * 3), P(i * 3 + 1), P(i * 3 + 2)]; v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return { ...f, volume: Math.round(v) }; };
const thin = (mesh, ...mods) => { try { const r = evaluate(mesh, cleanMods(mods.map(([type, params]) => ({ ...newMod(type), params: { ...MODS[type].defaults, ...params } })))); return { ...mm3(r.mesh), notes: r.notes.join() }; } catch (e) { return { thrown: e.code || e.message }; } };
is(thin(plate(0.0008), ['array', { count: 3, rel: [1.2, 0, 0], merge: true }]), { faces: 18, open: 0, pieces: 3, volume: 12000, notes: '' }, 'Array with Merge, plates of 0.8 mm side by side: all there');
is(thin(plate(0.0008), ['array', { count: 3, merge: true }]), { faces: 14, open: 0, pieces: 1, volume: 12000, notes: '' }, 'plates of 0.8 mm that touch are one plate');
is(thin(plate(0.0008), ['array', { count: 3, rel: [0, 0, 1], merge: true }]), { faces: 14, open: 0, pieces: 1, volume: 12000, notes: '' }, 'and so they are in a stack');
for (const t of [0.0001, 0.00035, 0.0005, 0.001]) is(thin(plate(t), ['array', { count: 10, rel: [0, 0, 1], merge: true }]), { faces: 42, open: 0, pieces: 1, volume: Math.round(5e7 * t), notes: '' }, `ten plates of ${t * 1000} mm in a stack: one block, every plate in it`);
for (const t of [0.0005, 0.001]) is(thin(box(0, 0, 0, t, t, t), ['array', { count: 3, merge: true }]), { faces: 14, open: 0, pieces: 1, notes: '' }, `three cubes of ${t * 1000} mm: one bar`);
{
  const fine = (n, e) => { const id = new Map(), p = [], f = [], P = (q) => { const k = q.join(); if (!id.has(k)) { id.set(k, p.length); p.push(q.map((x) => x * e)); } return id.get(k); }; for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const w of [0, n]) { const at = (a, b) => { const q = [0, 0, 0]; q[k] = w; q[(k + 1) % 3] = a; q[(k + 2) % 3] = b; return P(q); }, l = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; f.push(w ? l : l.reverse()); } return [p, f]; };
  for (const e of [0.0005, 0.001]) {
    const [p, f] = fine(10, e);
    is(thin(Mesh.fromLists(p, f), ['array', { count: 2, merge: true }]), { faces: 1000, open: 0, pieces: 1, volume: Math.round(2e3 * (e * 1e3) ** 3), notes: '' }, `a mesh of ${e * 1000} mm squares, Array: joined, each square as it was`);
    const half = Mesh.fromLists(p, f.filter((l) => l.some((v) => p[v][0] > 1e-9)));
    is(thin(half, ['mirror', {}]), { faces: 1000, open: 0, pieces: 1, volume: Math.round(2e3 * (e * 1e3) ** 3), notes: '' }, `and its half that is open at the plane, Mirror`);
  }
}
for (const t of [0.0004, 0.0015, 0.003]) is(thin(plate(t), ['mirror', {}]), { faces: 10, open: 0, pieces: 1, volume: Math.round(1e7 * t), notes: '' }, `Mirror, a plate of ${t * 1000} mm with its edge on the plane: one plate`);
is(thin(plate(0.0008), ['mirror', { x: false, z: true }]), { faces: 10, open: 0, pieces: 1, volume: 8000, notes: '' }, 'Mirror, a plate that lies on the plane: one plate, twice as thick');
is(thin(plate(0.0008), ['weld', {}]), { faces: 2 }, 'Weld presses a plate of 0.8 mm flat, as before, and does not delete it');
for (const t of [0.0005, 0.00004]) is(thin(box(0, 0, 0, 0.02, 0.02, 0.02), ['solidify', { thickness: t }], ['weld', {}]), { faces: 12 }, `nor a box with a wall of ${t * 1000} mm`);
is(thin(plate(0.00004), ['weld', {}]), { faces: 2 }, 'nor a foil of 0.04 mm');
is(thin(box(0, 0, 0, 0.02, 0.02, 0.02), ['array', { count: 2, rel: [0, 0, 0], abs: [0.02 - 1e-6, 0, 0] }], ['weld', {}]), { faces: 10, open: 0, pieces: 1, notes: '' }, 'Weld joins two boxes that reach into each other by a hair');

// ── sides that touch, divided in other ways ──
{
  // a bar of three parts in triangles: on its right side the diagonals run as `way` says, on its left side always the same way
  const bar = (way) => {
    const p = [], f = [], at = (x, y, z) => x * 8 + y * 2 + z;
    for (let x = 0; x < 2; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 2; z++) p.push([x, y, z]);
    const quad = (a, b, c, d, o) => f.push(...(o ? [[b, c, d], [b, d, a]] : [[a, b, c], [a, c, d]]));
    for (let y = 0; y < 3; y++) { quad(at(0, y, 0), at(0, y, 1), at(0, y + 1, 1), at(0, y + 1, 0), 0); quad(at(1, y, 0), at(1, y + 1, 0), at(1, y + 1, 1), at(1, y, 1), way[y]); quad(at(0, y, 1), at(1, y, 1), at(1, y + 1, 1), at(0, y + 1, 1), 0); quad(at(0, y, 0), at(0, y + 1, 0), at(1, y + 1, 0), at(1, y, 0), 0); }
    quad(at(0, 0, 0), at(1, 0, 0), at(1, 0, 1), at(0, 0, 1), 0); quad(at(0, 3, 0), at(0, 3, 1), at(1, 3, 1), at(1, 3, 0), 0);
    return Mesh.fromLists(p, f);
  };
  for (const way of [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]]) is(run(bar(way), ['array', { count: 2, merge: true }]), { faces: 44, open: 0, pieces: 1, volume: 6, notes: '' }, `a side in triangles, diagonals ${way.join('')}: one solid`);
}
{
  const join = (...m) => { const t = Mesh.fromArrays(m[0].toArrays()); for (const x of m.slice(1)) t.appendMesh(x); return t; }, label = Mesh.fromLists([[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], [[3, 2, 1, 0]]);
  is(run(join(box(0, 0, 0), label, box(1, 0, 0)), ['weld', {}]), { faces: 13, pieces: 3, notes: 'join' }, 'a sheet between two boxes that touch: no face is lost, and a note says they stay apart');
  const low = Mesh.fromLists([[0, 3, 0], [1, 3, 0], [1, 4, 0], [0, 4, 0]], [[0, 1, 2, 3]]);
  is(run(join(box(0, 0, 0), low), ['mirror', { x: false, z: true }]), { faces: 11, pieces: 2, volume: 2, notes: '' }, 'a sheet on the mirror plane beside a box: the box is joined, the sheet not doubled');
}

// ── open shells, and parts of one object side by side ──
{
  const join = (...m) => { const t = Mesh.fromArrays(m[0].toArrays()); for (const x of m.slice(1)) t.appendMesh(x); return t; };
  const without = (m, side) => { const N = [0, 0, 0], p = [], f = []; for (let v = 0; v < m.nv; v++) p.push([m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]]); for (let k = 0; k < m.nf; k++) { m.faceNormal(k, N); if (!side.every((x, i) => Math.abs(x - N[i]) < 1e-9)) f.push(m.faceVerts(k, [])); } return Mesh.fromLists(p, f); };
  is(run(without(box(0, 0, 0), [0, 0, 1]), ['mirror', { x: false, z: true }]), { faces: 10 }, 'a cup with an open top, mirrored at its bottom: the bottom stays');
  is(run(without(box(0, 0, 0), [0, -1, 0]), ['array', { count: 3, merge: true }]), { faces: 15, pieces: 3, notes: 'join' }, 'three rooms with an open front: the walls between them stay, and a note says that they are not one');
  // two boxes on top of each other on either side, in two orders
  const [L1, L2, R1, R2] = [box(0, 0, 0), box(0, 0, 1), box(1, 0, 0), box(1, 0, 1)];
  const counts = [[L1, L2, R1, R2], [L1, L2, R2, R1], [R2, L1, L2, R1]].map((l) => run(join(...l), ['array', { count: 2, merge: true }]));
  ok(counts.every((r) => r.faces === 44 && !r.open && r.volume === 8), 'boxes side by side in one object: joined where the copies meet, in whatever order they come', counts.map((r) => r.faces));
  const apart = [[L1, L2, R2, R1], [R2, L1, L2, R1]].map((l) => run(join(...l), ['array', { count: 2, rel: [0, 0, 0], abs: [2.0005, 0, 0], merge: true }]));
  ok(apart.every((r) => r.faces === 44 && !r.open), 'and with half a millimeter between the copies', apart.map((r) => r.faces));
}
{
  // a dense half ball whose border goes up and down by up to 0.3 mm: closed, and no slower for it
  const r = 0.02, n = 320, rings = 80, p = [[0, 0, r]], f = [], at = (j, i) => 1 + (j - 1) * n + (i % n);
  for (let j = 1; j <= rings; j++) for (let i = 0; i < n; i++) { const a = j * Math.PI / 2 / rings, b = i * 2 * Math.PI / n; p.push([r * Math.sin(a) * Math.cos(b), r * Math.sin(a) * Math.sin(b), j < rings ? r * Math.cos(a) + 0.0004 : 0.0003 * Math.abs(Math.sin(i * 7.3))]); }
  for (let i = 0; i < n; i++) { f.push([0, at(1, i), at(1, i + 1)]); for (let j = 1; j < rings; j++) f.push([at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1)]); }
  is(run(Mesh.fromLists(p, f), ['mirror', { x: false, z: true }]), { faces: 2 * f.length, open: 0, pieces: 1, notes: '' }, 'a dense half with an uneven border: closed along the plane');
}
{
  // a slanted bar at building size, its corners 32-bit floats and its sides in other triangles at the two ends
  const turn = (q) => { const a = 0.7, [x, y, z] = q; return [(x * Math.cos(a) - y * Math.sin(a)) * 20, (x * Math.sin(a) + y * Math.cos(a)) * 20, z * 20].map(Math.fround); };
  const m = box(0, 0, 0), p = [], f = [];
  for (let v = 0; v < m.nv; v++) p.push(turn([m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]]));
  for (let k = 0; k < m.nf; k++) { const l = m.faceVerts(k, []); f.push([l[0], l[1], l[2]], [l[0], l[2], l[3]]); }
  const o = turn([0, 0, 0]), e = turn([1, 0, 0]);
  is(run(Mesh.fromLists(p, f), ['array', { count: 3, abs: e.map((x, k) => x - o[k]), rel: [0, 0, 0], merge: true }]), { faces: 28, open: 0, pieces: 1, notes: '' }, 'three slanted blocks of 20 m: one bar');
}

// ── corners a hair off ──
{
  // an open panel of 4 x 6 squares, its border at the plane a little off it, more so at the corner
  const panel = (off) => { const p = [], f = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 6; i++) p.push([i / 100, j ? j / 100 : off(i), 0]); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const a = j * 7 + i; f.push([a, a + 1, a + 8, a + 7]); } return Mesh.fromLists(p, f); };
  for (const e of [1e-9, 1e-7, 1e-5, 9e-4]) is(run(panel((i) => (i ? 0 : e)), ['mirror', { x: false, y: true }]), { faces: 48, open: 28, pieces: 1, notes: '' }, `an open half whose corner is ${e} m off the plane: joined up to the corner`);
  is(run(panel((i) => 1e-4 * Math.abs(Math.sin(i * 7.3))), ['mirror', { x: false, y: true }]), { faces: 48, open: 28, pieces: 1, notes: '' }, 'and one with every border point a little off');
}
for (const n of [6, 12, 36]) for (const e of [1e-8, 1e-7, 1e-6, 1e-5]) {
  // pie slices round an axis that their tips miss by a hair, as 32-bit corners do
  const a = Math.PI / n, ring = [[0, e], [Math.cos(a) / 20, -Math.sin(a) / 20], [Math.cos(a) / 20, Math.sin(a) / 20]], p = [0, 0.01].flatMap((z) => ring.map(([x, y]) => [x, y, z]));
  is(run(Mesh.fromLists(p, [[2, 1, 0], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]]), ['array', { mode: 'radial', count: n, merge: true }]), { faces: 3 * n, open: 0, pieces: 1, notes: '' }, `${n} pie slices, their tips ${e} m off the axis: one disk`);
}

is(run(box(0, 0, 0), ['array', { count: 2, dist: 0, merge: true }]), { faces: 10, open: 0, pieces: 1, notes: '' }, 'with a merge distance of 0, boxes that touch exactly are one');
is(run(box(1e5, 0, 0), ['array', { count: 2, dist: 1e-12, merge: true }]), { faces: 10, open: 0, pieces: 1, notes: '' }, 'and with next to none, 100 km out');

// ── what Apply puts in place ──
for (const [what, mesh, type, params] of [['Mirror of a sheet on its plane', sheet(3), 'mirror', { x: false, z: true }], ['Mirror with no axis', box(0, 0, 0), 'mirror', { x: false }]]) {
  const had = mesh.faceCount, made = evaluate(mesh, cleanMods([{ ...newMod(type), params: { ...MODS[type].defaults, ...params } }])).mesh;
  replaceMesh?.(mesh, made);
  ok(!!replaceMesh && mesh.faceCount === had, `Apply, ${what}: the mesh stays`, mesh.faceCount);
}
{
  const mesh = box(0, 0, 0), made = evaluate(mesh, cleanMods([{ ...newMod('array'), params: { ...MODS.array.defaults, count: 2, merge: true } }])).mesh;
  replaceMesh?.(mesh, made);
  is(facts(mesh), { faces: 10, open: 0, volume: 2 }, 'Apply, an Array: the mesh is what it made');
}

// ── what hangs on an edge goes to the same edge of the mirrored half ──
{
  const m = box(1, 0, 0), at = (v, x) => [x.P[v * 3], x.P[v * 3 + 1], x.P[v * 3 + 2]].join();
  m.addAttr('crease', 'edge', 1);
  for (let h = 0; h < m.nh; h++) if ([at(m.hV[h], m), at(m.head(h), m)].sort().join(' ') === '1,0,1 2,0,1') m.attrs.get('crease').col.a[h] = 1;
  const r = evaluate(m, cleanMods([newMod('mirror')])).mesh, c = r.attrs.get('crease').col.a, on = new Set();
  for (let h = 0; h < r.nh; h++) if (!r.heDead(h) && c[h]) on.add([at(r.hV[h], r), at(r.head(h), r)].sort().join(' '));
  ok([...on].sort().join(' | ') === '-1,0,1 -2,0,1 | 1,0,1 2,0,1', 'a crease on one edge is on that edge of both halves', [...on]);
}

{
  // also where the edge ends on the plane
  const m = box(0, 0, 0), at = (v, x) => [x.P[v * 3], x.P[v * 3 + 1], x.P[v * 3 + 2]].join(), key = (x, h) => [at(x.hV[h], x), at(x.head(h), x)].sort().join(' ');
  m.addAttr('crease', 'edge', 1);
  for (let h = 0; h < m.nh; h++) if (key(m, h) === '0,0,1 1,0,1') { m.attrs.get('crease').col.a[h] = 1; m.hFl[h] |= FL_SHARP; }
  const r = evaluate(m, cleanMods([newMod('mirror')])).mesh, c = r.attrs.get('crease').col.a, soft = new Set(), sharp = new Set();
  for (let h = 0; h < r.nh; h++) if (!r.heDead(h)) { if (c[h]) soft.add(key(r, h)); if (r.hFl[h] & FL_SHARP) sharp.add(key(r, h)); }
  ok([...soft].sort().join(' | ') === '-1,0,1 0,0,1 | 0,0,1 1,0,1', 'a crease that ends on the plane is on both halves', [...soft]);
  ok(['-1,0,1 0,0,1', '0,0,1 1,0,1'].every((k) => sharp.has(k)), 'and so is a sharp mark', [...sharp]);
}

// ── Solidify ──
for (const offset of [-1, 0, 1, 0.3]) for (const thickness of [0.2, -0.2]) {
  const s = run(sheet(2), ['solidify', { thickness, offset }]), b = run(box(0, 0, 0), ['solidify', { thickness, offset }]);
  is(s, { open: 0, pieces: 1, volume: 0.8 }, `Solidify a sheet, thickness ${thickness}, offset ${offset}: a solid that faces out`);
  ok(b.open === 0 && b.volume > 0, `Solidify a closed box, thickness ${thickness}, offset ${offset}: its wall has a volume`, b);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
