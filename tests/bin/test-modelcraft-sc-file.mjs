#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-sc-file.mjs — a .sc design saved by the program the format comes from (fixtures/sc, version 0.68, our own design)
 * comes into ModelCraft with every body (assets/apps/modelcraft/dev/io/sc-import.js over io/sc/). Its bodies are stored as geometry 5,
 * which was refused, so such a file came in as an empty group. The design: a drilled plate, a coil (its side is the surface kind
 * geometry 5 adds, 'sweep'), an arm placed twice, the second raised by 30 mm and turned 90 degrees, and a hidden ball. Volumes and
 * places are hand arithmetic, in the model's metres. What cannot be read is still left out and named. No library needed.
 *
 *   node bin/test-modelcraft-sc-file.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(f).href);
let passed = 0, failed = 0;
const ok = (c, what) => { if (c) { passed++; console.log('  ok   ' + what); } else { failed++; console.log('  FAIL ' + what); } };

const I18N = await load(path.join(APP, 'i18n.js'));
I18N.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model } = await load(path.join(APP, 'model.js'));
const SC = await load(path.join(APP, 'io/sc-import.js'));
const { readValue } = await load(path.join(APP, 'io/sc/binary.js'));
const FX = await load(path.join(ROOT, 'tools/partcraft-test/sc-fixtures.mjs'));

/** The file as File > Import brings it in: read, every body built, one undo step. */
async function bring(design) {
  const model = new Model(), results = await SC.buildBodies(design), steps = model.undoStack.length;
  const { def, report } = model.change('Import SolidCraft design', (m) => {
    const x = SC.importSc(m, design, results, 'bench-0.68');
    m.place(m.context([]).def, x.def.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return x;
  });
  return { model, results, def, report, steps: model.undoStack.length - steps, meshes: [...model.defs.values()].filter((d) => d.mesh) };
}

const design = await SC.readScFile(new Uint8Array(fs.readFileSync(path.join(ROOT, 'fixtures/sc/bench-0.68.sc'))));
const got = await bring(design), R = got.report;

console.log('\n== every body of the file, against hand arithmetic');
const WANT = {   // volume in mm3, and the box each body fills in mm
  Plate: [60 * 40 * 8 - Math.PI * 9 * 8, [0, 0, 0], [60, 40, 8]],
  Spring: [Math.PI * 1.5 ** 2 * 2 * Math.PI * 8 * 1.5, [20.5, 50.5, -1.5], [39.5, 69.5, 10.5]],   // a round section, 1.5 turns at radius 8 (Pappus)
  Arm: [20 * 6 * 4, [0, 80, 0], [20, 86, 4]],
  'Arm (Arm:2)': [20 * 6 * 4, [-86, 0, 30], [-80, 20, 34]],
};
ok(design.cache.used && design.bodies.length === 5, `the saved model is used and holds five bodies (${design.bodies.length})`);
ok(R.bodies === 4 && got.meshes.length === 4 && R.closed === 4 && R.open === 0, `four come in, all closed (${R.bodies} in, ${R.closed} closed, ${R.open} open)`);
ok(got.steps === 1, `one undo step (${got.steps})`);
for (const [name, [volume, min, max]] of Object.entries(WANT)) {
  const mesh = got.meshes.find((d) => d.name === name)?.mesh;
  if (!mesh) { ok(false, `${name}: not in the model`); continue; }
  const info = mesh.info(), b = mesh.bounds();
  const off = 1000 * Math.max(...min.map((x, k) => Math.abs(b.min[k] - x / 1000)), ...max.map((x, k) => Math.abs(b.max[k] - x / 1000)));
  ok(info.closed && Math.abs(info.volume * 1e9 - volume) < 3e-3 * volume, `${name}: closed, ${(info.volume * 1e9).toFixed(2)} mm3; expected ${volume.toFixed(2)}`);
  ok(off < 0.03, `${name}: in its place (box within ${off.toFixed(4)} mm)`);
}
ok(got.results[design.bodies.findIndex((b) => b.name === 'Spring')]?.surfaces?.sweep === 1, "the coil's side is stored as a 'sweep'");
const paint = (name) => { const m = got.meshes.find((d) => d.name === name)?.mesh, s = new Set(); for (let f = 0; m && f < m.nf; f++) s.add(m.facePaint(f)); return [...s].join(','); };
ok(paint('Plate') === '#2f6fb4' && paint('Spring') === '#d04020', `the plate and the coil keep their colors (${paint('Plate')}, ${paint('Spring')})`);
ok(R.skipped['hidden bodies not brought in'] === 1 && !got.meshes.some((d) => d.name === 'Spare'), `the hidden ball stays out and is counted (${JSON.stringify(R.skipped)})`);

console.log('\n== what cannot be read is named, never shown wrong');
{
  const spring = design.bodies.find((b) => b.name === 'Spring'), solid = () => readValue(spring.bytes, 8).value.solid;
  const only = (s) => bring({ ...design, bodies: [{ ...spring, bytes: new Uint8Array(FX.encodeBody(s)) }] });
  const bare = solid(); delete bare.faces.find((f) => f.surface.kind === 'sweep').nurbs;
  const open = await only(bare);
  ok(open.report.bodies === 1 && open.report.closed === 0 && open.report.open === 1, `a 'sweep' face without its spline form: the body is reported as not closed (${open.report.closed} closed, ${open.report.open} open)`);
  const later = solid(); later.version = 6;
  const no = await only(later), said = Object.keys(no.report.skipped).join(' | ');
  ok(no.report.bodies === 0 && said.includes('(geometry 6)'), `the next geometry number is still refused, by its number: ${said}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
