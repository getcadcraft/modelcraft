#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-step-back.mjs — MW.1816: a solid of the Surfaces panel comes back from its own STEP file as the same closed solid
 * (nurbs/step.js, DOM-free), and Import says what did not (nurbs-ui/panel.js, convert/exact.js).
 *   - Booleans whose STEP file came back open: a hole in the side of a cylinder across the line its wall is started on; a notch in
 *     the edge of a large plate, a corner cut or rounded off it (less than a thousandth of the face). Against volumes worked out by hand.
 *   - which bounds are the patch's own edge (no trim) and which are not, and how far a bound may lie off its surface.
 *   - the status line after Import: solids, faces and curves that came in, faces not read, faces that do not close, solids to check.
 *   node bin/test-modelcraft-step-back.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail !== '' ? ' — ' + detail : '')); } };

const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const N = await load('nurbs/index.js');
const { Session } = await load('nurbs-ui/session.js');
const { inUnit } = await load('step-unit.js');
const { construct: K, curve: C, trim: T, solid: B, doc: D, step: ST } = N;

/** One solid less others (exact Booleans: no mesh engine). Each is [kind, options]. */
function less(first, ...others) {
  let r = B[first[0]](D.newDoc(), first[1]), id = r.id, doc = r.doc;
  for (const [kind, o] of others) { r = B[kind](doc, o); const q = B.boolean(null, r.doc, id, r.id, 'subtract', {}); doc = q.doc; id = q.id; }
  return { doc, id };
}
const plate = ['box', { corner: [0, 0, 0], size: [500, 300, 10] }], shaft = ['cylinder', { radius: 40, height: 100 }];
const drill = (base, axis, radius, height) => ['cylinder', { base, axis, radius, height }], block = (corner, size) => ['box', { corner, size }];
// a hole of radius r from the axis of a cylinder of radius R out through its side takes 4 ∫ √(r² − x²) √(R² − x²) dx, 0 … r (x = r sin a)
const sideHole = (R, r) => { const n = 200, f = (a) => (r * Math.cos(a)) ** 2 * Math.sqrt(R * R - (r * Math.sin(a)) ** 2), h = Math.PI / 2 / n; let s = f(0) + f(Math.PI / 2); for (let i = 1; i < n; i++) s += f(i * h) * (i % 2 ? 4 : 2); return 4 * s * h / 3; };
const round = Math.PI * 40 * 40 * 100;

const cases = [
  ...[0, 90, 180, 270].map((deg) => [`a hole in the side of a cylinder, at ${deg}°`, less(shaft, drill([0, 0, 50], [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]][deg / 90], 10, 60)), round - sideHole(40, 10)]),
  ['two holes in the side of a cylinder', less(shaft, drill([0, 0, 30], [0, 1, 0], 10, 60), drill([0, 0, 70], [-1, 0, 0], 10, 60)), round - 2 * sideHole(40, 10)],
  ['a plate with a notch in its edge', less(plate, block([200, -5, -5], [10, 15, 20])), 1500000 - 1000],
  ['a plate with a corner cut out', less(plate, block([-5, -5, -5], [15, 15, 20])), 1500000 - 1000],
  ['a plate with a half-round nick', less(plate, drill([100, 0, -5], [0, 0, 1], 6, 20)), 1500000 - Math.PI * 36 / 2 * 10],
  ['a plate with a quarter-round corner', less(plate, drill([500, 300, -5], [0, 0, 1], 6, 20)), 1500000 - Math.PI * 36 / 4 * 10],
  ['a plate with a hole', less(plate, drill([100, 100, -5], [0, 0, 1], 5, 20)), 1500000 - Math.PI * 25 * 10],
];
for (const [what, s, want] of cases) for (const unit of what.includes('notch') || what.includes('90°') ? ['mm', 'in'] : ['mm']) {
  const rep = {}, sent = inUnit(ST.writeStep(s.doc, { name: 'x' }), unit, { exact: true }).text, back = ST.readStep(sent, rep), b = B.solids(back)[0], m = b && B.measureAny(back, b.id);
  const name = what + (unit === 'mm' ? '' : ', a file in ' + unit);
  ok(B.solids(back).length === 1 && m && Math.abs(m.volume - want) < 1e-6 * want, `${name}: one solid of ${want.toFixed(2)} mm³ comes back`, m ? m.volume : JSON.stringify(rep.checks));
  let drawn = null;
  try { drawn = B.mesh(back, b.id, { tol: 0.05 }).report.volume; } catch (e) { drawn = e.code || e.message; }   // what Add to the model asks for
  ok(typeof drawn === 'number' && Math.abs(drawn - want) < 2e-3 * want, `${name}: it is closed`, drawn);
}

for (const radius of [150, 300]) {   // the reader checks a solid against a mesh of it, and refused a large ball for the mesh's own error
  const rep = {}, back = ST.readStep(ST.writeStep(B.sphere(D.newDoc(), { center: [0, 0, 0], radius }).doc, { name: 'x' }), rep), b = B.solids(back)[0];
  ok(!!(b && b.brep) && rep.checks[b.id].ok, `a ball ${2 * radius} mm across keeps its exact faces`, JSON.stringify(rep.checks));
}

// ---- which bound is the patch's own edge, and which lies on the surface
const patch = (x, y) => K.planarPatch([[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0]]);
const bound = (s, pts, z = 0) => ST.trimFromLoops(s, [{ pts3: pts.map(([x, y]) => [x, y, z]), reverse: false, outer: true }]);
const area = (t, whole) => (t ? T.uvArea(t) * whole : whole);   // a flat patch: its parameters run evenly over it
{
  const s = patch(100, 100), rim = [[0, 0], [50, 0], [100, 0], [100, 100], [30, 100], [0, 100]], off = (d) => rim.map(([x, y]) => [Math.min(100 - d, Math.max(d, x)), Math.min(100 - d, Math.max(d, y))]);
  ok(bound(s, rim) === null, 'the edge of the patch is no trim');
  ok(bound(s, off(1e-5)) === null, 'nor is a bound a hair beside it');
  ok(Math.abs(area(bound(s, off(5e-3)), 10000) - 10000) < 3, 'one 0.005 mm inside it leaves the face its size');
  const cut = (d) => { const t = bound(s, [[d, 0], [100, 0], [100, 100], [0, 100], [0, d]]); return area(t, 10000); };
  ok(Math.abs(cut(1) - (10000 - 0.5)) < 1e-6, 'a corner of 1 mm cut off a face of 100 mm is a trim', cut(1));
  ok(Math.abs(cut(0.1) - (10000 - 0.005)) < 1e-6, 'and one of 0.1 mm', cut(0.1));
  const dent = bound(s, [[0, 0], [50, 0], [50, 0.5], [51, 0.5], [51, 0], [100, 0], [100, 100], [0, 100]]);
  ok(Math.abs(area(dent, 10000) - (10000 - 0.5)) < 1e-6, 'a notch of 1 by 0.5 mm in its edge is a trim', area(dent, 10000));
}
{
  const s = patch(20, 20), square = [[5, 5], [15, 5], [15, 15], [5, 15]], near = area(bound(s, square, 0.02), 400);
  ok(Math.abs(near - 100) < 1e-3, 'a bound 0.02 mm off a small face still cuts it (fitted edges lie that far off)', near);
  ok(bound(s, square, 0.5) === null, 'one 0.5 mm off does not lie on it');
}

// ---- the status line after Import
class El {
  constructor(tag) { this.nodeType = 1; this.tagName = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {}; this.value = undefined; }
  set textContent(t) { this.text = String(t); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('') : this.text || ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); }
  addEventListener(k, f) { this.listeners[k] = f; }
  append(...c) { this.children.push(...c); }
  replaceChildren(...c) { this.children = c; }
  remove() {}
  querySelector() { return null; }
  find(pred) { if (pred(this)) return this; for (const c of this.children) { const hit = c.find?.(pred); if (hit) return hit; } return null; }
}
globalThis.document = { createElement: (t) => new El(t), createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }) };
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const t = (k, v = {}) => (typeof words[k] === 'string' ? words[k].replace(/\{(\w+)\}/g, (m, n) => (n in v ? String(v[n]) : m)) : '«' + k + '»');
const { mountSurfacesPanel, exactLine } = await load('nurbs-ui/panel.js');
const { exactFromEngine } = await load('convert/exact.js');
/** The panel's Import… with this file: { line (what the status line says), doc }. */
async function imported(text) {
  const lines = [], el = new El('div');
  let panel = null;
  const session = new Session(N, { doc: D.newDoc(), onChange: () => panel?.refresh() });
  panel = mountSurfacesPanel(el, { t, session, view: { mode: 'shaded', cvs: false }, setView() {}, collecting() {}, base: () => 'm', print: (x) => lines.push(x), open: async () => ({ name: 'p.step', text }) });
  await el.find((e) => e.listeners.click && e.textContent.includes(t('nurbs.ui.import')))?.listeners.click({});
  return { line: lines.at(-1) || el.textContent, doc: session.doc };
}
const report = (solids, faces, left, more = '') => t('nurbs.ui.exact.report', { file: 'p.step', solids: t('nurbs.ui.exact.solids_' + (solids === 1 ? 'one' : 'other'), { n: solids }), faces: t('nurbs.ui.exact.faces_other', { n: faces }), left }) + more;
const box = B.box(D.newDoc(), { size: [100, 60, 40] }).doc, whole = ST.writeStep(box, { name: 'p' });
const unread = whole.replace(/=PLANE\(/, '=OFFSET_SURFACE(');   // one face on a surface that is not read
/** The same file with the plane of its first face 1 mm out of place: every face reads, and they do not close. */
const apart = (() => { const ax = /=PLANE\('',#(\d+)\)/.exec(whole)[1], p = new RegExp('#' + ax + "=AXIS2_PLACEMENT_3D\\('',#(\\d+),#(\\d+),").exec(whole), pt = (id, kind) => new RegExp('#' + id + '=' + kind + "\\('',\\(([^)]*)\\)\\);").exec(whole), o = pt(p[1], 'CARTESIAN_POINT'), z = pt(p[2], 'DIRECTION')[1].split(',').map(Number); return whole.replace(o[0], o[0].replace(o[1], o[1].split(',').map((x, k) => (Number(x) + z[k]).toFixed(3)).join(','))); })();
const none = t('nurbs.ui.exact.left_none'), notClosed = t('nurbs.ui.exact.left_open', { n: 1 });
let r = await imported(whole);
ok(r.line === report(1, 6, none) && B.solids(r.doc).length === 1, 'Import: a solid and its faces, nothing left out', r.line);
r = await imported(unread);
ok(r.line === report(0, 5, t('nurbs.ui.exact.left_unread', { n: 1 }) + '; ' + notClosed) && B.solids(r.doc).length === 0, 'Import: a face that would not read is said, and that the rest is no solid', r.line);
r = await imported(apart);
ok(r.line === report(0, 6, notClosed) && D.surfaces(r.doc).length === 6 && B.solids(r.doc).length === 0, 'Import: faces that do not close are said, and kept as separate faces', r.line);
const twice = whole.replace(/#\d+=MANIFOLD_SOLID_BREP\('[^']*',(#\d+)\);/, (m, shell) => m + "\n#999999=MANIFOLD_SOLID_BREP('two'," + shell + ');');   // two solids that name the same faces
r = await imported(twice);
ok(r.line === report(1, 6, t('nurbs.ui.exact.left_limit_apart', { n: 1 })) && B.solids(r.doc).length === 1, 'Import: a second solid of the same faces is said, and not as faces that do not close', r.line);
const line = C.line([0, 0, 0], [10, 0, 0]);
r = await imported(ST.writeStep(D.add(box, 'curve', line).doc, { name: 'p' }));
ok(r.line === report(1, 6, none, ' ' + t('nurbs.ui.exact.curves', { n: 1 })) && D.curves(r.doc).length === 1, 'Import: curves are counted beside the faces', r.line);
r = await imported(ST.writeStep(D.add(D.newDoc(), 'curve', line).doc, { name: 'p' }));
ok(r.line === t('nurbs.ui.imported', { n: 1, file: 'p.step' }), 'Import: a file of curves only', r.line);
// a file of a solid none of whose faces reads, and a curve: the curve comes in, and the line says what did not
const mixed = ST.writeStep(D.add(box, 'curve', line).doc, { name: 'p' });
r = await imported(mixed.replace(/=PLANE\(/g, '=OFFSET_SURFACE('));
ok(r.line === report(0, 0, t('nurbs.ui.exact.left_unread', { n: 6 }), ' ' + t('nurbs.ui.exact.curves', { n: 1 })), 'Import: a curve beside a solid that did not read at all: its faces are said', r.line);
const odd = mixed.replace(/(GEOMETRIC_CURVE_SET\('[^']*',\()/, '$1#999998,').replace(/\n(#\d+=GEOMETRIC_CURVE_SET)/, "\n#999998=PARABOLA('',$,5.);\n$1");
r = await imported(odd);
ok(odd.includes('PARABOLA') && r.line === report(1, 6, t('nurbs.ui.exact.left_curves', { n: 1 }), ' ' + t('nurbs.ui.exact.curves', { n: 1 })), 'Import: a curve that would not read is said', r.line);
{
  const { solids, ...plain } = box, bare = { ...plain, solids: solids.map(({ brep, ...b }) => b) }, id = solids[0].id, at = (why) => ST.lostIn?.(bare, { faces: { file: 6, read: 6 }, dropped: [], checks: { [id]: { ok: false, why } } });
  ok(at('volume')?.odd === 1 && at('volume').open === 0 && at('topology').odd === 0, 'a solid that closes, but whose faces and edges do not agree, is one to check', JSON.stringify(at('volume')));
  ok(exactLine(t, { solids: 1, faces: 6, items: 6, left: [], open: 0, odd: 1 }, 'p.step') === report(1, 6, none, ' ' + t('nurbs.ui.exact.odd', { n: 1 })), 'and the line says so', exactLine(t, { solids: 1, faces: 6, items: 6, left: [], open: 0, odd: 1 }, 'p.step'));
}
for (const [what, text, open, solids] of [['whole', whole, 0, 1], ['with a face that does not read', unread, 1, 0], ['that does not close', apart, 1, 0], ['named by two solids', twice, 0, 1]]) {
  const q = await exactFromEngine({ name: 'p.step', text });
  ok(q.open === open && q.solids === solids, `opening a STEP file with exact surfaces, a box ${what}: ${solids} solid, ${open} left open`, JSON.stringify({ open: q.open, solids: q.solids }));
}
{   // `left` counts faces (PartCraft's open report adds it up as such): a solid that shares its faces and a curve have counts of their own
  const q = await exactFromEngine({ name: 'p.step', text: twice }), c = await exactFromEngine({ name: 'p.step', text: odd });
  ok(q.apart === 1 && !q.left.length && c.curves === 1 && !c.left.length, 'opening: neither is counted among the faces left out', JSON.stringify([q.apart, q.left, c.curves, c.left]));
  ok(exactLine(t, c, 'p.step') === report(1, 6, t('nurbs.ui.exact.left_curves', { n: 1 }), ' ' + t('nurbs.ui.exact.curves', { n: 1 })), 'and the line says the curve that would not read', exactLine(t, c, 'p.step'));
}
const used = ['nurbs.ui.exact.curves', 'nurbs.ui.exact.odd', 'nurbs.ui.exact.left_limit_apart', 'nurbs.ui.exact.left_curves'];
ok(used.every((k) => typeof words[k] === 'string' && words['@context'][k]), 'en.json has the new words and their notes');

console.log('modelcraft STEP and back: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
