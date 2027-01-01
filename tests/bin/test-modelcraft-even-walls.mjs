#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-even-walls.mjs: Solidify gives walls as thick as asked, also where faces meet at an angle, and a solid that is not
 * inside out with a negative thickness; a file from before the setting keeps its look. The perforated and honeycomb skins of Pattern
 * do not cross themselves at the edges of a shape, and have their holes as before. Without a browser.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.MC_APP || path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const MD = await load('mesh/modifiers.js'), PR = await load('mesh/primitives.js'), O = await load('mesh/ops.js'), { Mesh } = await load('mesh.js');

let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (got === '' ? '' : ' - ' + got)); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const run = (mesh, type, params, info = {}) => MD.applyMod(mesh, MD.cleanMods([{ ...MD.newMod(type), params: { ...MD.newMod(type).params, ...params } }])[0], { notes: [], info });
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const triangles = (m) => { const T = m.triangulate({ hidden: true }); return Array.from({ length: T.n }, (_, i) => [0, 1, 2].map((k) => Array.from(m.P.slice(m.hV[T.tri[i * 3 + k]] * 3, m.hV[T.tri[i * 3 + k]] * 3 + 3)))); };
/** Of `n` points close to the surface: how many it goes round neither never nor once, as it does where it crosses itself or is inside out. */
function crossed(m, n = 150) {
  const tris = triangles(m);
  let seed = 7, bad = 0;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const [A, B, C] = tris[Math.floor(R() * tris.length)], a = R(), b = R() * (1 - a), p = [0, 1, 2].map((k) => A[k] * a + B[k] * b + C[k] * (1 - a - b) + (R() - 0.5) * 0.004);
    let turns = 0;
    for (const t of tris) {
      const [x, y, z] = t.map((q) => sub(q, p)), lx = Math.hypot(...x), ly = Math.hypot(...y), lz = Math.hypot(...z);
      turns += Math.atan2(dot(x, cross(y, z)), lx * ly * lz + dot(x, y) * lz + dot(y, z) * lx + dot(z, x) * ly) / (2 * Math.PI);
    }
    if (![0, 1].includes(Math.round(turns))) bad++;
  }
  return bad;
}
/** The planes of a shape's faces: [unit normal, a point]; not of those without an area. */
const planes = (m) => Array.from({ length: m.nf }, (_, f) => f).filter((f) => !m.faceDead(f)).map((f) => { const n = [0, 0, 0]; m.faceNormalRaw(f, n); const l = Math.hypot(...n); return l > 1e-9 && [n.map((x) => x / l), m.pos(m.faceVerts(f)[0])]; }).filter(Boolean);
/** The least distance from an inner corner of the walls `m` to a side of the convex `shape` they were made of. */
const thinnest = (shape, m) => {
  const P = planes(shape), inner = Array.from({ length: m.nv - shape.vertexCount }, (_, i) => Array.from(m.P.slice((shape.vertexCount + i) * 3, (shape.vertexCount + i) * 3 + 3)));
  return Math.min(...inner.map((p) => Math.min(...P.map(([n, o]) => -dot(n, sub(p, o))))));
};

const cube = PR.makePrimitive('cube'), can = PR.makePrimitive('cylinder'), cone = PR.makePrimitive('cone'), ball = PR.makePrimitive('icosphere');
ok(MD.newMod('solidify').params.even === true, 'a new Solidify has even thickness on');
for (const t of [0.05, 0.2]) {
  let m = run(cube, 'solidify', { thickness: t });
  ok(near(m.info().volume, 8 - (2 - 2 * t) ** 3), `a 2 m cube with walls of ${t} m`, m.info().volume);
  const a = Math.cos(Math.PI / 32), area = 32 * Math.sin(Math.PI / 32) * a;
  m = run(can, 'solidify', { thickness: t });
  ok(near(m.info().volume, area * 2 - area * ((a - t) / a) ** 2 * (2 - 2 * t)), `a can with walls of ${t} m`, m.info().volume);
  m = run(cube, 'solidify', { thickness: t, offset: 1 });
  ok(near(m.info().volume, (2 + 2 * t) ** 3 - 8), `walls of ${t} m outside the cube`, m.info().volume);
  m = run(cube, 'solidify', { thickness: t, offset: 0 });
  ok(near(m.info().volume, (2 + t) ** 3 - (2 - t) ** 3), `walls of ${t} m, half outside and half inside`, m.info().volume);
  for (const [what, shape] of Object.entries({ cube, can, cone, ball })) {
    m = run(shape, 'solidify', { thickness: t });
    ok(m.info().closed && !crossed(m), `a ${what} with walls of ${t} m does not cross itself`, crossed(m) + ' of 150 points');
    const least = thinnest(shape, m);
    ok(near(least, t, t * 0.01), `a ${what}: the wall is ${t} m at its thinnest`, least);
  }
}
for (const [what, shape, v] of [['a sheet', PR.makePrimitive('plane', { size: 2 }), 0.2], ['a cube', cube, null]]) for (const offset of [-1, 0, 1]) {
  const m = run(shape, 'solidify', { thickness: -0.05, offset }), other = run(shape, 'solidify', { thickness: 0.05, offset: -offset });
  ok(m.info().closed && m.info().volume > 0, `${what}, thickness -0.05 and offset ${offset}: not inside out`, m.info().volume);
  ok(near(m.info().volume, v ?? other.info().volume), `${what}, thickness -0.05 and offset ${offset}: the same as 0.05 on the other side`, m.info().volume);
}
{
  // a file from before the setting was there
  const old = MD.cleanMods([{ type: 'solidify', params: { thickness: 0.05, offset: -1, rim: true } }])[0], m = MD.applyMod(cube, old, { notes: [], info: {} });
  ok(old.params.even === false && near(m.info().volume, 8 - (2 - 0.1 / Math.sqrt(3)) ** 3), 'a Solidify from an older file keeps its look', m.info().volume);
}
{
  // a mesh with gaps in its numbering: after a Bevel, and after corners were deleted in the Mesh workspace
  const gaps = PR.makePrimitive('grid', { x: 4, y: 4 });
  gaps.begin(); O.deleteElems(gaps, { verts: [0, 7] }); gaps.end();
  for (const [what, shape] of [['a beveled cube', run(cube, 'bevel', { width: 0.1, segments: 1 })], ['a beveled can', run(can, 'bevel', { width: 0.05, segments: 2 })], ['a sheet with deleted corners', gaps]]) for (const even of [true, false]) {
    const m = run(shape, 'solidify', { thickness: 0.02, even }), want = shape.info().area * 0.02, v = m.info().volume;
    ok(shape.vertexCount < shape.nv, what + ' has gaps in its numbering');
    ok(m.info().closed && !(even && crossed(m)) && v < want * 1.001 && v > want * (even ? 0.97 : 0.4), `${what}, 0.02 thick${even ? '' : ', as in an older file'}: its area times the thickness`, v + ' of ' + want);
  }
}
/** A shape moved and turned. */
const placed = (mesh, [x, y, z], turn = 0) => {
  const m = mesh.clone(), [c, s, d, e] = [Math.cos(turn), Math.sin(turn), Math.cos(turn * 1.7), Math.sin(turn * 1.7)];
  for (let v = 0; v < m.nv; v++) { const p = m.pos(v), q = [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; m.setPos(v, x + q[0], y + q[1] * d - q[2] * e, z + q[1] * e + q[2] * d); }
  return m;
};
// a round rim in three steps or more, also far from the origin: faces hardly higher than a line between the steps have no say
for (const segments of [3, 4, 6]) for (const at of [[0, 0, 0], [5, -3, 2]]) for (const k of [1, 0.05]) {
  const shape = placed(run(PR.makePrimitive('cylinder', { r: k, h: 2 * k }), 'bevel', { width: 0.05 * k, segments }), at), m = run(shape, 'solidify', { thickness: 0.02 * k }), least = thinnest(shape, m), want = shape.info().area * 0.02 * k;
  ok(near(least, 0.02 * k, 0.0004 * k) && m.info().volume > want * 0.96 && m.info().volume < want, `a can ${2 * k} m wide at ${at}, rim round in ${segments}: the wall is ${0.02 * k} m at its thinnest`, `${least}, volume ${m.info().volume} of ${want}`);
}
{
  // a cube with a triangle on one edge that is no higher than a line, as cutting and importing can leave; freely turned, its normal is anything
  const p = [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [-1, -1, 2], [1, -1, 2], [1, 1, 2], [-1, 1, 2]], wrong = [];
  for (const high of [0, 1e-6, -1e-6]) for (let i = 0; i < 40; i++) {
    const shape = placed(Mesh.fromLists([...p, [0.3, -1 + high, 2]], [[3, 2, 1, 0], [4, 8, 5, 6, 7], [0, 1, 5, 4], [4, 5, 8], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]), [3, 1, 2], i * 0.37 + 0.1), m = run(shape, 'solidify', { thickness: 0.05 });
    if (!near(m.info().volume, 8 - 1.9 ** 3, 1e-4)) wrong.push(m.info().volume);
  }
  ok(!wrong.length, 'a cube with a triangle as high as a line: walls as thick as without it', `${wrong.length} of 120, such as ${wrong[0]}`);
}
{
  // a side scaled to nothing: several corners in one place
  const roof = PR.makePrimitive('cube');
  roof.begin();
  for (let v = 0; v < roof.nv; v++) { const [, y, z] = roof.pos(v); if (z > 1) roof.setPos(v, 0, y, z); }
  roof.end();
  const gable = Mesh.fromLists([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [0, -1, 2], [0, 1, 2]], [[3, 2, 1, 0], [0, 1, 4], [2, 3, 5], [1, 2, 5, 4], [3, 0, 4, 5]]);
  const five = Mesh.fromLists([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [-1, -1, 2], [1, -1, 2], [1, 1, 2], [-1, 1, 2], [1, 1, 2]], [[3, 2, 1, 0], [4, 5, 6, 8, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 8], [2, 8, 6], [3, 0, 4, 7]]);
  for (const [what, a, b] of [['a cube with its top scaled to a ridge', roof, gable], ['a cube with one corner twice', five, cube]]) { const x = run(a, 'solidify', { thickness: 0.05 }).info().volume, y = run(b, 'solidify', { thickness: 0.05 }).info().volume; ok(near(x, y, 1e-9), what + ': walls as of the plain shape', x + ' of ' + y); }
  const top = run(cube, 'deform', { kind: 'taper', axis: 'z', factor: 0 }), m = run(top, 'solidify', { thickness: 0.05 });
  ok(near(thinnest(top, m), 0.05, 1e-6) && !crossed(m), 'a cube tapered to a point: walls of 0.05 m', thinnest(top, m));
}
{
  const s = Math.SQRT1_2;
  ok(JSON.stringify(O.evenOffset([[1, 0, 0, 1], [0, 1, 0, 3], [0, 0, 1, 2]]).map((x) => Math.round(x * 1e9) / 1e9)) === '[1,1,1]', 'the corner of three faces goes one unit along each');
  ok(O.evenOffset([[0, 0, 1, 1], [0, 0, 1, 5]]).every((x, i) => near(x, [0, 0, 1][i])), 'a corner in a flat face goes straight');
  ok(O.evenOffset([[s, 0, s, 1], [-s, 0, s, 4]]).every((x, i) => near(x, [0, 0, Math.SQRT2][i], 1e-9)), 'a corner on an edge goes to the miter, whatever the faces weigh');
  ok(Math.hypot(...O.evenOffset([[Math.cos(0.05), 0, Math.sin(0.05), 1], [-Math.cos(0.05), 0, Math.sin(0.05), 1]])) <= 10 + 1e-9, 'a spike goes ten units at most');
  ok(O.evenOffset([[0, 0, 1, 1], [0, 0, -1, 1]]) === null, 'faces that look against each other have no such point');
}
for (const [what, shape] of Object.entries({ cube, can, cone })) for (const kind of ['honeycomb', 'perforated']) for (const [thickness, wall, hole] of [[0.01, 0.01, 0.02], [0.03, 0.02, 0.5], [0.05, 0.05, 0.1], [0.3, 0.05, 3]]) {
  const m = run(shape, 'pattern', { kind, thickness, wall, hole }), bad = crossed(m, 100);
  ok(m.info().closed && m.info().volume > 0 && !bad, `Pattern ${kind} on a ${what}, ${thickness} thick, wall ${wall}: a skin that does not cross itself`, `${bad} of 100 points, volume ${m.info().volume}`);
}
// the holes of Pattern as before on the outer side: how many faces have none, and how wide they are
for (const [what, shape, params, want] of [
  ['a ball of 80 mm, honeycomb on the dual', PR.makePrimitive('icosphere', { r: 0.04 }), { kind: 'honeycomb', dual: true }, 12],
  ['a ball of 120 mm, perforated', PR.makePrimitive('icosphere', { r: 0.06 }), { kind: 'perforated' }, 0],
  ['a can of 40 mm with 12 sides, honeycomb', PR.makePrimitive('cylinder', { r: 0.02, h: 0.06, segs: 12 }), { kind: 'honeycomb' }, 0],
  ['a cube of 30 mm, honeycomb', PR.makePrimitive('cube', { size: 0.03 }), { kind: 'honeycomb' }, 0],
]) { const info = {}, m = run(shape, 'pattern', params, info), bad = crossed(m, 100); ok(info.pattern.slivers === want && m.info().closed && !bad, `${what}: ${want} faces without a hole`, `${info.pattern.slivers}, ${bad} of 100 points`); }
{
  // where a hole fits straight through it has the same outline on both sides
  const v = run(PR.makePrimitive('icosphere', { r: 0.04 }), 'pattern', { kind: 'honeycomb', dual: true, thickness: 0.01 }).info().volume;
  ok(near(v, 1.4302e-4, 1e-7), 'a ball of 80 mm, honeycomb on the dual: straight holes', v);
}
for (const [kind, hole, want] of [['perforated', 0.08, 0.04], ['perforated', 0.03, 0.015], ['honeycomb', 0, 0.045 * Math.SQRT2]]) {
  const m = run(PR.makePrimitive('cube', { size: 0.1 }), 'pattern', { kind, hole }), top = Math.max(...Array.from({ length: m.nv }, (_, v) => m.pos(v)[2]));
  const r = Array.from({ length: m.nv }, (_, v) => m.pos(v)).filter((p) => p[2] > top - 1e-9 && Math.max(Math.abs(p[0]), Math.abs(p[1])) < 0.0499).map((p) => Math.hypot(p[0], p[1]));
  ok(r.length && r.every((x) => near(x, want, 1e-9)), `a box of 100 mm, ${kind}${hole ? ' ' + hole * 1000 + ' mm' : ''}: the holes outside are as wide as asked`, r.slice(0, 3).join());
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
