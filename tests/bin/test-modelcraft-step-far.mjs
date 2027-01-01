#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-step-far.mjs: a STEP file whose parts stand far from the origin, or far from each other, is read as well as one at the
 * origin (io/step/read.js, io/step/tess.js, io/step-import.js): the same triangles, none lost, every solid closed. The files come from the
 * app's own writers; the assembly is added by hand.
 *
 *   node bin/test-modelcraft-step-far.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' - ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300))); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const { Model, addPolygon } = await load('model.js');
const { bodiesOf } = await load('engine-export.js');
const { shellsOf, facetedStep } = await load('convert/faceted.js');
const { reportNotes, closes } = await load('convert/host.js');
const { readStep } = await load('io/step/read.js');
const { edgePoints } = await load('io/step/tess.js');
const { circle, frame } = await load('io/step/geom.js');
const { importStep } = await load('io/step-import.js');
const N = await load('nurbs/index.js'), S = N.solid;

const read = (text) => readStep(new TextEncoder().encode(text));
/** What the import makes of a file: each solid's faces, size and whether it is closed; and what it left out. */
function imported(text) {
  const r = read(text), m = new Model(), { report } = importStep(m, r, 'back');
  const parts = [...m.defs.values()].filter((d) => d.mesh).map((d) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];

    for (let v = 0; v < d.mesh.nv; v++) { const p = [0, 1, 2].map((k) => d.mesh.P[v * 3 + k]); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
    return { faces: d.mesh.faceCount, size: hi.map((h, k) => h - lo[k]) };
  });
  return { r, parts, skipped: Object.values(report.skipped).reduce((a, b) => a + b, 0), open: r.solids.filter((s) => !closes(s.positions, s.indices, s.weld)).length };
}
const same = (a, b, off = 1e-6) => a.length === b.length && a.every((v, k) => Math.abs(v - b[k]) <= off);
const exact = (...makers) => { let d = N.doc.newDoc(); for (const f of makers) d = f(d).doc; return N.step.writeStep(d, { name: 'part' }); };
const pin = (at) => (d) => S.cylinder(d, { base: at, radius: 1, height: 5 });

// ── a model with flat faces, by File > Export ──
const BOX = [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
const box = (m, [x, y, z], [w, d, h]) => { const q = [[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0], [0, 0, h], [w, 0, h], [w, d, h], [0, d, h]].map((p) => [p[0] + x, p[1] + y, p[2] + z]); for (const f of BOX) addPolygon(m.root, f.map((i) => q[i])); };
for (const [what, at] of [['5 km away', [5000, 5000, 0]], ['at a site\'s coordinates', [500000, 4200000, 120]]]) {
  const m = new Model();
  box(m, at, [0.2, 0.1, 0.05]);
  const g = imported(facetedStep(shellsOf(bodiesOf(m, 'Box')), { name: 'Box' }));
  ok(g.parts.length === 1 && g.parts[0].faces === 12 && g.skipped === 0 && same(g.parts[0].size, [0.2, 0.1, 0.05]), `a 20 cm box ${what} keeps its six sides and its size`, { parts: g.parts, skipped: g.skipped });
}

// ── exact parts ──
{
  const home = imported(exact(pin([0, 0, 0])));
  for (const [what, x] of [['10 m', 1e4], ['100 m', 1e5], ['5 km', 5e6]]) {
    const g = imported(exact(pin([x, 0, 0])));
    ok(g.parts[0]?.faces === home.parts[0].faces && g.skipped === 0 && g.open === 0 && same(g.parts[0].size, home.parts[0].size), `a 2 mm pin ${what} away comes in like one at the origin`, { home: home.parts, away: g.parts, skipped: g.skipped });
  }
  ok(Math.abs(home.r.size - Math.sqrt(30)) < 1e-9 && home.skipped === 0, 'the size of a part at the origin is what it was', home.r.size);
  const two = imported(exact(pin([0, 0, 0]), pin([5e6, 0, 0])));
  ok(two.parts.length === 2 && two.parts.every((p) => p.faces > 100 && same(p.size, [0.002, 0.002, 0.005], 2e-5)) && two.skipped === 0, 'two pins 5 km apart in one file are both whole', { parts: two.parts, skipped: two.skipped });
  ok(two.r.size > 4.9e6, 'while the file\'s size is still from the one to the other', two.r.size);
  ok(!reportNotes({ label: 'x' }, two.r).some(([k]) => k === 'open'), 'and neither is reported as not closed', reportNotes({ label: 'x' }, two.r));
}

// ── an assembly: the same part placed by a transformation ──
/** The one-part file with an assembly added: the part once at each of `places` (mm). */
function assembly(places) {
  const text = exact(pin([0, 0, 0])), rep = /#(\d+)=ADVANCED_BREP_SHAPE_REPRESENTATION\('[^']*',\(#(\d+),[^)]*\),#(\d+)\)/.exec(text), out = [];
  if (!rep) throw new Error('the part file has no shape representation');
  let n = 9000;
  const L = (s) => { out.push(`#${++n}=${s};`); return '#' + n; }, at = (p) => L(`AXIS2_PLACEMENT_3D('',${L(`CARTESIAN_POINT('',(${p.map((v) => v.toFixed(1)).join(',')}))`)},$,$)`);
  const own = at([0, 0, 0]), ends = places.map(at), top = L(`SHAPE_REPRESENTATION('top',(${[own, ...ends].join(',')}),#${rep[3]})`);
  for (const e of ends) L(`(REPRESENTATION_RELATIONSHIP('','',#${rep[1]},${top})REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(${L(`ITEM_DEFINED_TRANSFORMATION('','',#${rep[2]},${e})`)})SHAPE_REPRESENTATION_RELATIONSHIP())`);
  const end = text.lastIndexOf('ENDSEC;');
  return text.slice(0, end) + out.join('\n') + '\n' + text.slice(end);
}
{
  const home = imported(exact(pin([0, 0, 0]))), far = imported(assembly([[5e6, 0, 0]])), row = imported(assembly([[1000, 0, 0], [11000, 0, 0]]));
  ok(far.parts.length === 1 && far.r.solids[0].positions[0] > 4.9e6 && far.parts[0].faces === home.parts[0].faces && far.skipped === 0, 'a part that an assembly puts 5 km away is as fine as at home', { parts: far.parts, skipped: far.skipped });
  ok(row.parts.length === 2 && row.skipped === 0 && row.open === 0, 'a part placed twice 10 m apart is whole both times', { parts: row.parts, skipped: row.skipped });
  ok(row.r.size > 10000 && row.r.size < 10010, 'and how far apart the parts stand still counts for the size', row.r.size);
}

// ── one record for the origin and for a shape's own place ──
{
  const text = exact((d) => S.torus(d, { center: [0, 0, 0], major: 30, minor: 3 })), a = read(text);
  // the ring's circle and surface name the same point as the file's own origin, as some writers do
  const zero = new Set([...text.matchAll(/^(#\d+)=CARTESIAN_POINT\('',\(([^()]*)\)\);/gm)].filter((m) => m[2].split(',').every((v) => Math.abs(Number(v)) < 1e-9)).map((m) => m[1]));
  const origin = /=AXIS2_PLACEMENT_3D\('',(#\d+),\$,\$\)/.exec(text)[1], shared = text.replace(/(=AXIS2_PLACEMENT_3D\('',)(#\d+)(,#)/g, (all, x, p, y) => (zero.has(p) ? x + origin + y : all)).split('\n').filter((l) => !zero.has(l.split('=')[0]) || l.startsWith(origin + '=')).join('\n');
  const b = read(shared);
  ok(shared !== text && Math.abs(a.size - b.size) < 1e-9 && Math.abs(a.counts.triangles - b.counts.triangles) < 0.05 * a.counts.triangles, 'a ring that shares its center with the file\'s origin is meshed as before', { size: [a.size, b.size], triangles: [a.counts.triangles, b.counts.triangles], changed: shared !== text });
}

// ── faces that do not share their edges, as some writers leave them ──
/** The file with every face given vertices and edges of its own, each coordinate off by up to `off` mm. */
function loose(text, off) {
  const rec = new Map([...text.matchAll(/^(#\d+)=(.*);$/gm)].map((x) => [x[1], x[2]])), out = [], ids = (id) => rec.get(id).match(/#\d+/g);
  let n = 90000, seed = 7;
  const L = (x) => { out.push(`#${++n}=${x};`); return '#' + n; }, jitter = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1) * off, triple = (v) => v.map((x) => x.toFixed(9)).join();
  const all = text.replace(/=EDGE_LOOP\('',\(([^)]*)\)\)/g, (_, list) => {
    const P = list.split(',').map((oe) => { const [a, b] = ids(ids(oe)[0]); return rec.get(ids(rec.get(oe).endsWith('.T.)') ? a : b)[0]).match(/\(([^()]*)\)/)[1].split(',').map((v) => Number(v) + jitter()); });
    const at = P.map((p) => L(`CARTESIAN_POINT('',(${triple(p)}))`)), V = at.map((p) => L(`VERTEX_POINT('',${p})`));
    const edge = (_p, k) => { const e = (k + 1) % P.length, d = P[e].map((v, x) => v - P[k][x]); return L(`ORIENTED_EDGE('',*,*,${L(`EDGE_CURVE('',${V[k]},${V[e]},${L(`LINE('',${at[k]},${L(`VECTOR('',${L(`DIRECTION('',(${triple(d)}))`)},1.)`)})`)},.T.)`)},.T.)`); };
    return `=EDGE_LOOP('',(${P.map(edge).join()}))`;
  });
  const end = all.lastIndexOf('ENDSEC;');
  return all.slice(0, end) + out.join('\n') + '\n' + all.slice(end);
}
{
  const m = new Model();
  box(m, [0.1003, 0.0507, 0.0201], [0.01, 0.008, 0.006]); box(m, [0, 0, -1], [2, 2, 0.05]);
  const text = facetedStep(shellsOf(bodiesOf(m, 'Parts')), { name: 'Parts' }), g = imported(loose(text, 5e-5));
  ok(g.r.solids.length === 2 && g.open === 0 && g.skipped === 0, 'a 10 mm box whose faces do not share their edges closes, beside a 2 m plate', { solids: g.r.solids.length, open: g.open, weld: g.r.solids.map((x) => x.weld) });
  const said = imported(loose(text.replace('LENGTH_MEASURE(1.E-5)', 'LENGTH_MEASURE(0.01)'), 2e-4));
  ok(said.r.solids.length === 2 && said.open === 0, 'and with gaps four times as wide when the file says it is no more exact than that', { open: said.open, weld: said.r.solids.map((x) => x.weld) });
}

// ── edges in a very large file ──
{
  const c = circle(frame([0, 0, 0], [0, 0, 1], [1, 0, 0]), 1.5), P = (t) => [1.5 * Math.cos(t), 1.5 * Math.sin(t), 0];
  const turn = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  ok(Math.abs(turn(edgePoints(c, P(0), P(1), true, 2800)) - 1.5) < 0.01, 'a 1.5 mm arc stays an arc whatever the file\'s tolerance', turn(edgePoints(c, P(0), P(1), true, 2800)));
  ok(Math.abs(turn(edgePoints(c, P(0), P(0), true, 2800)) - 3 * Math.PI) < 0.05 && Math.abs(turn(edgePoints(c, P(0), P(1e-9), true, 0.01)) - 3 * Math.PI) < 0.05, 'and a closed circle a circle', turn(edgePoints(c, P(0), P(0), true, 2800)));
  const tank = circle(frame([0, 0, 0], [0, 0, 1], [1, 0, 0]), 500), T = (t) => [500 * Math.cos(t), 500 * Math.sin(t), 0];
  for (const [gap, tol, what] of [[0.03, 41, 'in a 100 m ship'], [0.3, 400, 'on a 1 km site'], [0.002, 0.8, 'alone in its file']]) ok(Math.abs(turn(edgePoints(tank, T(0), T(gap / 500), true, tol)) - 1000 * Math.PI) < 15, `a tank's rim whose two ends are ${gap} mm apart is a whole circle, ${what}`, turn(edgePoints(tank, T(0), T(gap / 500), true, tol)));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
