/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-far-exports.mjs: a model far from the origin (a site drawing at survey coordinates) keeps its sizes in glTF and PLY files, whose
 * usual numbers have only about seven digits; an STL file can't hold them, and ModelCraft says how coarse its steps are.
 *
 *   node bin/test-modelcraft-far-exports.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const app = (p) => import(pathToFileURL(path.join(APP, p)).href);
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail) => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === undefined ? '' : ' - ' + JSON.stringify(detail))); } };
(await app('i18n.js')).init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await app('model.js'), { Model, addPolygon, pushPull, rectPts, meshFromGeometry } = M;
const { worldFaces, exportPly, readPly, importPly } = await app('io/ply.js');
const { exportGltf } = await app('io/gltf-write.js'), { readGltfFile } = await app('io/gltf.js'), { importGltfScene } = await app('io/gltf-import.js');
const { projectBox } = await app('mesh/uv.js');
const { exportStl, stlReach } = await app('io/stl.js'), { farShift, stepAt, FAR } = await app('io/far.js');

const at = (x, y = 0, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
function box(d, p, s, color = null) {
  const had = new Set(d.faces.keys());
  addPolygon(d, rectPts(p, [1, 0, 0], [0, 1, 0], s[0], s[1])); pushPull(d, [...d.faces.keys()].find((k) => !had.has(k)), s[2]);
  if (color) for (const [k, f] of d.faces) if (!had.has(k)) f.color = color;
}
/** The box of all faces, their area and their corners. */
function facts(model) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], pts = []; let area = 0;
  worldFaces(model, (c) => {
    const [a, b, d] = c.map((q) => q.pos), u = b.map((v, k) => v - a[k]), w = d.map((v, k) => v - a[k]);
    area += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    for (const p of [a, b, d]) { pts.push(p); p.forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); }
  }, { triangles: true });
  return { lo, hi, area, pts };
}
/** The largest distance of a corner of one from the nearest corner of the other, both ways round, so that nothing may be missing. */
const far1 = (a, b) => Math.max(...b.pts.map((p) => Math.min(...a.pts.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))));
const stray = (a, b) => (a.pts.length && b.pts.length ? Math.max(far1(a, b), far1(b, a)) : Infinity);
const into = (put) => { const m = new Model(), r = put(m); m.place(m.root, r.def.id, at(0)); return m; };
const json = (bytes) => { const dv = new DataView(bytes.buffer, bytes.byteOffset); return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + dv.getUint32(12, true)))); };
const viaGltf = async (m, o) => { const bytes = exportGltf(m, o).bytes, s = await readGltfFile(bytes); return { bytes, j: json(bytes), m: into((x) => importGltfScene(x, s.scene || s, 'x')) }; };
const head = (b) => new TextDecoder().decode(b.subarray(0, 600)).split('end_header')[0];

const SITES = {
  'a small part 7 km out': [[7000.123, 5000.321, 0.007], [0.2, 0.1, 0.05]],
  'a house at survey coordinates': [[500123.456, 4200456.789, 121.35], [12.345, 8.765, 3.21]],
  'south and west of the origin': [[-500123.456, -4200456.789, -12.35], [12.345, 8.765, 3.21]],
};

console.log('glTF');
for (const [what, [p, s]] of Object.entries(SITES)) {
  const m = new Model(); box(m.root, p, s, '#cc3311');
  const a = facts(m), r = await viaGltf(m), b = facts(r.m);
  ok(stray(a, b) < 2e-6 && Math.abs(b.area / a.area - 1) < 1e-5, what + ': the same size in the same place', { stray: stray(a, b), area: [a.area, b.area] });
  const big = r.j.accessors.filter((x) => x.type === 'VEC3' && x.min).flatMap((x) => [...x.min, ...x.max]).map(Math.abs);
  ok(Math.max(...big) < 20, what + ': the numbers in the mesh are small', Math.max(...big));
}
{
  const m = new Model(), d = m.newDef('component', 'Post'); box(d, [5000.123, 0, 0], [0.1, 0.1, 2.5]); box(d, [5003.123, 0, 0], [0.1, 0.1, 2.5], '#3366cc');
  const inner = m.newDef('group', 'Cap'); box(inner, [0, 0, 0], [0.2, 0.2, 0.05]); m.place(d, inner.id, at(5000.123, 0, 2.5));
  m.place(m.root, d.id, at(0)); m.place(m.root, d.id, [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 10, 20, 0, 1]);
  const a = facts(m), r = await viaGltf(m), b = facts(r.m), mm = await viaGltf(m, { unit: 'mm' });
  ok(stray(a, b) < 2e-6, 'a component with two paints and a group in it, placed twice, one turned', stray(a, b));
  ok(r.j.meshes.length === 2, 'and its mesh is still written once', r.j.meshes.length);
  ok(Math.abs(facts(mm.m).area / 1e6 / a.area - 1) < 1e-5, 'nothing missing in millimeters', facts(mm.m).area);
  const w = facts(mm.m);
  ok(Math.abs(w.hi[0] / 1000 - a.hi[0]) < 1e-5 && Math.abs(w.lo[1] / 1000 - a.lo[1]) < 1e-5, 'the same in millimeters', { lo: w.lo, hi: w.hi });
}
{
  const g = new Model(), d = g.newDef('group', 'g'); box(d, [7000.123, 5000.321, 1], [1.1, 2.2, 3.3]);
  const m = new Model(), k = m.newMeshDef(meshFromGeometry(d).mesh, 'Mesh'); m.place(m.root, k.id, at(1, 2, 3));
  const a = facts(m), r = await viaGltf(m);
  ok(stray(a, facts(r.m)) < 2e-6, 'a mesh', stray(a, facts(r.m)));
}
{
  const m = new Model(), d = m.newDef('group', 'House'); box(d, [0, 0, 0], [10, 8, 3]); m.place(m.root, d.id, at(500000.5, 4200000.25)); box(m.root, [900, 0, 0], [1, 1, 1]); box(m.root, [-5000, -5000, 0], [10000, 10000, 1]);
  const r = await viaGltf(m);
  ok(!r.j.nodes.some((n) => n.translation) && r.j.nodes.length === 3, 'a far group of a near shape, and a site 10 km wide around the origin: written as before', r.j.nodes);
}
{
  const m = new Model(), d = m.newDef('component', 'Post'); box(d, [5000.123, 0, 0], [0.1, 0.1, 2.5]);
  for (const t of [at(0), at(3, 4, 0), [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 10, 20, 0, 1], [-2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1.5, 0, 0, 0, 0, 1]]) m.place(m.root, d.id, t);
  const r = await viaGltf(m), posts = r.j.nodes.filter((n) => n.name === 'Post');
  ok(stray(facts(m), facts(r.m)) < 2e-6, 'a far component placed four times, one turned, one mirrored and scaled', stray(facts(m), facts(r.m)));
  ok(r.j.meshes.length === 1 && posts.length === 4 && posts.every((n) => n.mesh === 0 && !n.children) && r.j.nodes.length === 6, 'one node for each, no level more', r.j.nodes);
}
for (const [x, y] of [[3000, 0], [20000, 0], [500000, 4200000]]) for (const color of [null, '#3366cc']) {   // the near house may not get coarser because something lies far away
  const house = [[0.123, 0.456, 0], [12.345, 8.765, 3.21]], m = new Model(), alone = new Model(); box(m.root, ...house); box(m.root, [x, y, 0], [1, 1, 1], color); box(alone.root, ...house);
  const near = facts(alone), b = facts((await viaGltf(m)).m), got = { pts: b.pts.filter((p) => Math.hypot(...p) < 100) };
  ok(stray(near, got) < 1e-6, `a house at the origin and ${color ? 'a painted box' : 'a box'} at ${x}, ${y}: the house keeps its sizes`, stray(near, got));
}
{
  const m = new Model(); box(m.root, [-5000, 4200000, 0], [10000, 12.5, 0.25]);
  const y = facts((await viaGltf(m)).m);
  ok(Math.abs(y.hi[1] - 4200012.5) < 1e-5 && Math.abs(y.lo[0] + 5000) < 1e-3, 'a road 10 km long at 4,200 km: shifted across, not along', { lo: y.lo, hi: y.hi });
}

console.log('PLY');
for (const [what, [p, s]] of Object.entries(SITES)) for (const up of ['auto', 'y']) {
  const m = new Model(); box(m.root, p, s, '#cc3311');
  const f = exportPly(m, { up }).bytes, r = readPly(f), a = facts(m);
  ok(/property double x\nproperty double y\nproperty double z\nproperty float nx/.test(head(f)), `${what} (${up}): double positions`, head(f));
  const q = Array.from({ length: r.positions.length / 3 }, (_, i) => r.positions.subarray(i * 3, i * 3 + 3)).map(([x, y, z]) => (up === 'y' ? [x, -z, y] : [x, y, z]));
  ok(q.length > 0 && stray(a, { pts: q }) === 0, `${what} (${up}): every point exact`, stray(a, { pts: q }));
  ok(r.faceIndex.length > 0 && Math.max(...r.faceIndex) === q.length - 1 && (!r.colors || Math.abs(r.colors[0] - 0.6038) < 0.01), `${what} (${up}): faces and colors read back`, { faces: r.faceIndex.length, color: r.colors?.slice(0, 3) });
}
{
  const m = new Model(); box(m.root, [990, 0, 0], [5, 5, 5]);
  ok(/property float x\n/.test(head(exportPly(m).bytes)), 'nearer than 1 km: float positions, as before');
  const km = new Model(); box(km.root, [0, -1000.5, 0], [5, 0.5, 5]);
  ok(/property double x\n/.test(head(exportPly(km).bytes)), 'from 1 km on, on the negative side too: double');
  const g = new Model(), d = g.newDef('group', 'g'); box(d, [7000.123, 5000.321, 1], [1.1, 2.2, 3.3]);
  const tex = new Model(), k = tex.newMeshDef(meshFromGeometry(d).mesh, 'Mesh'); projectBox(k.mesh); tex.place(tex.root, k.id, at(0));
  const r = readPly(exportPly(tex).bytes), q = Array.from({ length: r.positions.length / 3 }, (_, n) => [...r.positions.subarray(n * 3, n * 3 + 3)]), want = [], U = k.mesh.attrArray('uv');
  for (const h of k.mesh.triangulate().tri) want.push([...k.mesh.P.subarray(k.mesh.hV[h] * 3, k.mesh.hV[h] * 3 + 3), U[h * 2], U[h * 2 + 1]]);
  const got = new Set(q.map((p, n) => [...p, ...r.uvs.subarray(n * 2, n * 2 + 2)].map((x, c) => (c < 3 ? x : x.toFixed(3))).join()));
  ok(r.uvs && want.length === 36 && want.every((w) => got.has(w.map((x, c) => (c < 3 ? x : Math.fround(x).toFixed(3))).join())), 'with texture coordinates: every point with its own', { got: [...got].slice(0, 3), want: want[0] });
  const far = new Model(); box(far.root, [7000.123, 5000.321, 0], [1, 2, 3]);
  ok(stray(facts(far), facts(into((x) => importPly(x, readPly(exportPly(far).bytes), 'x')))) === 0, 'PLY out and in');
}

console.log('STL');
{
  const near = new Model(); box(near.root, [0, 0, 0], [10, 10, 10]);
  const far = new Model(); box(far.root, [500000, 4200000, 0], [10, 10, 10]);
  ok(stlReach(near).reach === 10 && stlReach(near).step < 1e-5, 'near the origin: fine steps', stlReach(near));
  const west = new Model(); box(west.root, [-4200010, 0, 0], [10, 10, 10]);
  ok(stlReach(west).reach === 4200010 && stlReach(new Model()).reach === 0, 'on the negative side too, and an empty model reaches nowhere', stlReach(west));
  const r = stlReach(far);
  ok(r.reach === 4200010 && r.step === 0.256, 'at survey coordinates: how far, and steps of 256 mm', r);
  ok(stlReach(far, { unit: 'm' }).step === 0.5, 'in meters: steps of half a meter', stlReach(far, { unit: 'm' }));
  const b = exportStl(far).bytes, dv = new DataView(b.buffer), ys = new Set(); for (let o = 84; o + 50 <= b.length; o += 50) for (let k = 0; k < 3; k++) ys.add(dv.getFloat32(o + 12 + k * 12 + 4, true) / 1000);
  ok([...ys].every((y) => Math.min(Math.abs(y - 4200000), Math.abs(y - 4200010)) <= r.step / 2 + 1e-9), 'the file is off by half a step at most', [...ys]);
}

console.log('the numbers');
{
  for (const x of [0.1, 1, 1023.9, 1024, 5e6, 4.2e9]) { const f = Math.fround(x), u = new Float32Array([f]), i = new Uint32Array(u.buffer); i[0]++; ok(stepAt(x) === u[0] - f, 'the step at ' + x, [stepAt(x), u[0] - f]); }
  ok(stepAt(0) === 0 && stepAt(NaN) === 0 && stepAt(Infinity) === 0, 'no step at 0 or at no number');
  ok(farShift([[FAR - 1, 0, 0]]) === null && farShift([]) === null, 'near, or nothing: no shift');
  ok(JSON.stringify(farShift([[2000.25, 0, -3], [2001.25, 1, -3]])) === '[2001,1,-3]', 'whole meters', farShift([[2000.25, 0, -3], [2001.25, 1, -3]]));
  ok(farShift([[0, 0, 0, 5000, 0, 0]]) === null && JSON.stringify(farShift([[2000, 0, 0, 5000, 9, 0]])) === '[3500,0,0]', 'a shape wider than it is far stays; each axis by itself', farShift([[2000, 0, 0, 5000, 9, 0]]));
}

console.log(`test-modelcraft-far-exports: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
