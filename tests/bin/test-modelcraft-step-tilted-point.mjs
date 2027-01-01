#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-step-tilted-point.mjs — MW.1740: a cone or a nose (a side that goes all the way round and runs to a point), saved as
 * STEP by the Surfaces workspace and read back by its Import… (nurbs/step.js). Where the faces share their edges, the side's bound runs
 * down its seam, round the rim, up the seam again and through the point. A point on the seam reads as 0 or as 1, whichever its last
 * digit says. The reader started the bound part way along the seam, so its end and its start could land a whole turn apart: the bound
 * did not close and cut the whole side away. It took a tilted axis and unlucky digits, in any unit.
 *   - closed sheets as the workspace's own commands make them (Revolve curve, Flat surface, Stitch surfaces with Keep as surface),
 *     saved in mm, cm, m, in and ft as the panel saves them (step-unit.js, exact): each face keeps its area;
 *   - a solid that carries no exact edges: it comes back as a solid, also with every point of the file off in its last digits and
 *     with the side's bound listed from each of its edges;
 *   - a part of the side that lies across the seam, listed from its edge past the seam, is read as it was before;
 *   - what is really open stays open: the same solid without its flat face, or with that face 0.3 mm away.
 * The cones' areas and volume are worked out by hand from the radius and the height.
 *   node bin/test-modelcraft-step-tilted-point.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEV = pathToFileURL(path.join(REPO, 'public_html/assets/apps/modelcraft/dev/')).href;
const N = await import(DEV + 'nurbs/index.js');
const V = await import(DEV + 'nurbs/vec.js');
const U = await import(DEV + 'step-unit.js');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };

const run = (doc, id, args) => N.tools.run(doc, id, args, {});
/** A profile that ends on a tilted axis, turned once about it, and the flat face that closes it: loose faces. */
function shape({ base, axis, radius, height, nose = false }) {
  const z = V.norm(axis), x = V.norm(V.perp(z)), at = (r, h) => V.add(base, V.add(V.mul(x, r * radius), V.mul(z, h * height)));
  const profile = nose ? run(N.doc.newDoc(), 'curve.points', { points: [at(1, 0), at(0.9, 0.4), at(0.5, 0.8), at(0, 1)] }) : run(N.doc.newDoc(), 'curve.line', { points: [at(1, 0), at(0, 1)] });
  const side = run(profile.doc, 'surface.revolve', { curves: profile.ids, origin: base, axis, angle: 360 });
  const rim = N.doc.add(side.doc, 'curve', N.curve.circle(base, z, radius));
  const flat = run(rim.doc, 'surface.planar', { curves: [rim.id] });
  return { ...flat.doc, items: flat.doc.items.filter((i) => i.kind === 'surface') };
}
const facesOf = (doc) => N.doc.surfaces(doc);
function area(it) {
  const { positions: p, indices: t } = N.trim.tessellate(it.surface, it.trim || null, { tol: 0.05 }), at = (k) => [p[t[k] * 3], p[t[k] * 3 + 1], p[t[k] * 3 + 2]];
  let a = 0;
  for (let k = 0; k < t.length; k += 3) a += V.len(V.cross(V.sub(at(k + 1), at(k)), V.sub(at(k + 2), at(k)))) / 2;
  return a;
}
const near = (a, b) => Math.abs(a - b) <= 5e-3 * b;
const UNITS = ['mm', 'cm', 'm', 'in', 'ft'];
/** The STEP text as the Surfaces panel saves it for a model in `unit`. */
const saved = (doc, unit) => { const { text } = N.step.writeStepReport(doc, { name: 'part', time: '2026-01-01T00:00:00' }); return unit === 'mm' ? text : U.inUnit(text, unit, { exact: true }).text; };

// ---- closed sheets, from the workspace's own commands
for (const o of [
  { base: [-40.63, -31.78, -130.03], axis: [1, 1, 1], radius: 54.06, height: 87.66 },
  { base: [-124.46, 100.74, -11.88], axis: [-0.92, 0.64, 0.4], radius: 28.55, height: 84.03 },
  { base: [251.7, 20.86, -241.76], axis: [-0.77, 0.99, -0.95], radius: 23.38, height: 60 },
  { base: [-15.31, -225.37, -142.47], axis: [0, 3, 4], radius: 55.44, height: 78.17, nose: true },
  { base: [51.91, 10.79, 256.05], axis: [1, 0, 0], radius: 49.78, height: 51.55, nose: true },
]) {
  const loose = shape(o), sheet = run(loose, 'sheet.stitch', { surfaces: facesOf(loose).map((i) => i.id), keepSurface: true }).doc;
  const want = [o.nose ? area(facesOf(loose)[0]) : Math.PI * o.radius * Math.hypot(o.radius, o.height), Math.PI * o.radius ** 2];
  for (const unit of UNITS) {
    const got = facesOf(N.step.readStep(saved(sheet, unit))).map(area);
    ok(got.length === 2 && got.every((a, k) => near(a, want[k])),
      `a stitched ${o.nose ? 'nose' : 'cone'}, radius ${o.radius}, in ${unit}: side and flat face ${got.map((a) => a.toFixed(1)).join(' and ')} mm² (${want.map((a) => a.toFixed(1)).join(' and ')})`);
  }
}

// ---- a solid with no exact edges of its own: its faces share polyline edges
const [r, h] = [33.856, 92.582], VOLUME = Math.PI * r * r * h / 3;
const cone = N.solid.cone(N.doc.newDoc(), { base: [-55.596, -12.077, 54.387], axis: [0, 1, 1], radius: r, radius2: 0, height: h }).doc;
const plain = { ...cone, solids: cone.solids.map(({ brep: _exact, ...b }) => b) };
/** The volume the reader's own check finds, or why there is no solid. */
const volumeOf = (text) => { const report = {}, b = N.solid.solids(N.step.readStep(text, report))[0]; return b ? report.checks[b.id].mesh.volume : 'no solid: ' + report.dropped.map((x) => x.why).join(); };
const comesBack = (text, what) => { const v = volumeOf(text); ok(near(v, VOLUME), `a cone as a solid with no exact edges, ${what}: ${v} mm³ (${VOLUME.toFixed(1)})`); };
for (const unit of UNITS) comesBack(saved(plain, unit), 'in ' + unit);
const text = saved(plain, 'mm');
{ // every coordinate off by up to two of the last digit a number has, as another program or another unit may write it
  let seed = 1740;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const off = (x) => (x === 0 ? 0 : x + Math.round(rnd() * 4 - 2) * 2 ** (Math.floor(Math.log2(Math.abs(x))) - 52));
  for (let k = 1; k <= 6; k++) comesBack(text.replace(/CARTESIAN_POINT\('',\(([^)]*)\)\)/g, (_, l) => `CARTESIAN_POINT('',(${l.split(',').map((x) => N.step.real(off(+x))).join(',')}))`), 'last digits off, try ' + k);
}
const [whole, uses] = [...text.matchAll(/EDGE_LOOP\('',\((#\d+(?:,#\d+)+)\)\)/g)].map((m) => [m[0], m[1].split(',')]).find(([, e]) => e.length === 4) || ['', []];
ok(uses.length === 4, 'the side has one bound of four edges: the seam both ways and the rim in two halves');
uses.forEach((_, k) => comesBack(text.replace(whole, `EDGE_LOOP('',(${[...uses.slice(k), ...uses.slice(0, k)].join(',')}))`), `the side's bound listed from its edge ${k + 1}`));

// ---- a part of a cone's side across the seam, with no seam edge in the file: listed from the edge that runs up to the point past the
// seam it was read right, and it must stay so
{
  const R = 30, H = 50, side = facesOf(shape({ base: [0, 0, 0], axis: [0, 0, 1], radius: R, height: H }))[0].surface, x = V.norm(V.perp([0, 0, 1])), y = V.cross([0, 0, 1], x);
  const at = (turn, up) => V.add([0, 0, up * H], V.add(V.mul(x, (1 - up) * R * Math.cos(turn)), V.mul(y, (1 - up) * R * Math.sin(turn))));
  const p = N.surface.point(side, 0.5, 0.5), out = V.dot(N.surface.normal(side, 0.5, 0.5), [p[0], p[1], 0]) > 0 ? 1 : -1;   // the face looks outward
  for (const [a, b] of [[5, 7.5], [4, 7], [6, 6.5]]) {
    const rim = Array.from({ length: 64 }, (_, k) => at(a + (b - a) * k / 64, 0)), pts3 = [at(b, 0), at(b, 0.5), at(b, 1), at(a, 0.5), ...rim];
    const got = area({ surface: side, trim: N.step.trimFromLoops(side, [{ pts3, reverse: false, outer: true }], null, out) }), want = (b - a) / 2 * R * Math.hypot(R, H);
    ok(near(got, want), `a part of a cone's side from ${a} to ${b} rad, across the seam: ${got.toFixed(1)} mm² (${want.toFixed(1)})`);
  }
}

// ---- what is open stays open
{
  const shell = /CLOSED_SHELL\('',\((#\d+),(#\d+)\)\)/.exec(text);
  ok(volumeOf(text.replace(shell[0], `CLOSED_SHELL('',(${shell[1]}))`)) === 'no solid: open', 'the side without its flat face is no solid');
  // the flat face moved 0.3 mm off the rim, past the 0.1 mm faces may be apart: its own points, edges and all, written a second time
  const down = V.mul(V.norm([0, 1, 1]), -0.3), far = { ...plain, items: plain.items.map((i) => ({ ...i, surface: { ...i.surface, cvs: i.surface.cvs.map((row) => row.map((p) => V.add(p, down))) } })) };
  const other = saved(far, 'mm').replace(/#(\d+)/g, (_, n) => '#' + (+n + 100000)), its = other.slice(other.indexOf('DATA;') + 5, other.indexOf('ENDSEC;', other.indexOf('DATA;'))).split('\n').filter((l) => !/=(MANIFOLD_SOLID_BREP|CLOSED_SHELL|ADVANCED_BREP_SHAPE_REPRESENTATION|SHAPE_DEFINITION_REPRESENTATION)\(/.test(l)).join('\n');
  const apart = text.replace(shell[0], `CLOSED_SHELL('',(${shell[1]},#${+shell[2].slice(1) + 100000}))`).replace(/ENDSEC;\nEND-ISO/, its + '\nENDSEC;\nEND-ISO');
  ok(volumeOf(apart) === 'no solid: open', 'the flat face 0.3 mm away from the rim: no solid');
}

console.log(`\ntest-modelcraft-step-tilted-point: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
