#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-step-units.mjs — MW.1740: a STEP file is written in the unit the model is set to (step-unit.js).
 *   - the model's unit picks the file's: millimeters, centimeters, meters, inches or feet; feet-and-inches is inches; the other
 *     units, and every unit while the setting keeps millimeters, are millimeters;
 *   - the files of both STEP writers (File > Export: flat faces, convert/faceted.js; the Surfaces panel: exact, nurbs/step.js) in
 *     every unit: the file states its unit and holds its numbers, and the app's STEP readers read the same sizes and names back;
 *   - File > Export and the panel's download run as the app runs them, with a stand-in for the conversion engine (it reads what it
 *     is given with the app's own reader) and for the panel's page: a saved STEP file is in the model's unit; the STEP another format
 *     is made from, and IGES, stay in millimeters.
 *   node bin/test-modelcraft-step-units.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import * as nodeModule from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public_html');
const APP = path.join(PUB, 'assets/apps/modelcraft/dev');
const app = (p) => pathToFileURL(path.join(APP, p)).href;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m} (${a} vs ${b})`);

// The Surfaces adapter imports three by its name (the page's import map) and mounts the shared panel, which needs a page: here
// three is the vendored file and the panel is a stand-in that keeps the host it is given.
const THREE_URL = pathToFileURL(path.join(PUB, 'assets/vendor/three/current/three.module.js')).href;
const PANEL_URL = 'data:text/javascript,' + encodeURIComponent('export function mountSurfacesPanel(box, host) { globalThis.ccPanelHost = host; return { refresh() {}, poleMoved() {} }; }');
const instead = (spec, parent) => (spec === 'three' ? THREE_URL : spec === './nurbs-ui/panel.js' && parent?.endsWith('/surfaces-mc.js') ? PANEL_URL : null);
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (spec, ctx, next) => { const url = instead(spec, ctx.parentURL); return url ? { url, shortCircuit: true } : next(spec, ctx); } });
else {
  nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(spec, ctx, next) {
    const url = spec === 'three' ? ${JSON.stringify(THREE_URL)} : spec === './nurbs-ui/panel.js' && ctx.parentURL?.endsWith('/surfaces-mc.js') ? ${JSON.stringify(PANEL_URL)} : null;
    return url ? { url, shortCircuit: true } : next(spec, ctx);
  }`));
}

const M = await import(app('model.js'));
const E = await import(app('engine-export.js'));
const F = await import(app('convert/faceted.js'));
const H = await import(app('convert/host.js'));
const R = await import(app('io/step/read.js'));
const I = await import(app('io/step-import.js'));
const N = await import(app('nurbs/index.js'));
const { apply } = await import(app('vec.js'));
const U = await import(app('step-unit.js')).catch((e) => { ok(false, 'step-unit.js: ' + e.message.split('\n')[0]); return null; });
const keepMm = (on) => { if (U) U.stepUnitPref.keepMm = () => on; };

const MM = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 };
const STATES = {
  mm: /SI_UNIT\(\.MILLI\.,\.METRE\.\)/,
  cm: /SI_UNIT\(\.CENTI\.,\.METRE\.\)/,
  m: /SI_UNIT\(\$,\.METRE\.\)/,
  in: /CONVERSION_BASED_UNIT\('INCH',#\d+\)/,
  ft: /CONVERSION_BASED_UNIT\('FOOT',#\d+\)/,
};
/** The unit a file's geometry is in, as its unit context names it. */
function stated(text) {
  const list = /GLOBAL_UNIT_ASSIGNED_CONTEXT\(\((#\d+(?:,#\d+)*)\)\)/.exec(text)?.[1].split(',') || [];
  const rec = list.map((id) => new RegExp('^' + id + '\\s*=([^\\n]*);$', 'm').exec(text)?.[1] || '').find((b) => /LENGTH_UNIT/.test(b)) || '';
  return Object.keys(STATES).find((u) => STATES[u].test(rec)) || null;
}
const bytes = (text) => new TextEncoder().encode(text);
const read = (text) => R.readStep(bytes(text));
const emptyBox = () => [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
const grow = (box, p) => { for (let k = 0; k < 3; k++) { box[0][k] = Math.min(box[0][k], p[k]); box[1][k] = Math.max(box[1][k], p[k]); } };
const boxOfSolids = (solids) => { const b = emptyBox(); for (const s of solids) for (let i = 0; i < s.positions.length; i += 3) grow(b, [s.positions[i], s.positions[i + 1], s.positions[i + 2]]); return b; };
function boxOfModel(model, top = model.root) {
  const b = emptyBox();
  model.walk((d, wm) => { for (const p of d.verts.values()) grow(b, apply(wm, p)); }, top);
  return b;
}
const sameBox = (a, b, tol, m) => ok([0, 1].every((e) => [0, 1, 2].every((k) => Math.abs(a[e][k] - b[e][k]) <= tol)), `${m}: the same size (${a} vs ${b})`);
/** Volume of the closed solids a file holds, in mm³, as the app's mesh reader reads it. */
const volumeOf = (res) => res.solids.filter((s) => s.kind !== 'surface').reduce((v, s) => v + H.meshVolume(s.positions, s.indices), 0);
/** Where two patch sets differ (null = nowhere): every number to 1 part in 10 million; `sig` is a checksum of the floats and is skipped. */
function differs(a, b, at = '') {
  if (typeof a === 'number') return typeof b === 'number' && Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a)) ? null : `${at}: ${a} vs ${b}`;
  if (a && typeof a === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b || {})])) { if (k === 'sig') continue; const d = differs(a[k], b?.[k], at + '/' + k); if (d) return d; }
    return null;
  }
  return a === b ? null : `${at}: ${a} vs ${b}`;
}
const patches = (text) => JSON.parse(N.doc.toJSON(N.step.readStep(text)));

{ // the words, and the setting's wiring (the settings page itself needs a browser and PHP)
  const en = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
  const inc = fs.readFileSync(path.join(APP, 'settings.inc'), 'utf8'), main = fs.readFileSync(path.join(APP, 'modelcraft.js'), 'utf8');
  for (const key of ['set.stepmm', 'set.stepmm.on', 'set.stepmm.hint', 'app.settings.stepmm_on', 'app.settings.stepmm_off', 'app.export.step_mm_kept']) ok(typeof en[key] === 'string' && typeof en['@context'][key] === 'string', 'en.json has ' + key + ' and its note');
  ok(en['app.export.step_mm_kept']?.includes('{why}'), 'the line that says why takes {why}');
  ok(!/\{why\} record/.test(en['app.export.step_mm_kept']), '{why} can be the word "text", so the line does not call it a record');
  ok(/name="mcStepMm"/.test(inc) && ['set.stepmm', 'set.stepmm.on', 'set.stepmm.hint'].every((k) => inc.includes(`Lang::e('${k}')`)), 'settings.inc has the checkbox');
  ok(/stepUnitPref\.keepMm = \(\) => !!settings\.stepMm/.test(main) && /t\.name === 'mcStepMm'/.test(main) && /v\.stepMm === 'boolean'/.test(main), 'modelcraft.js keeps the setting and hands it to the writer');
}

if (U) { // the model's unit picks the file's
  const want = { 'ft-in': 'in', in: 'in', ft: 'ft', m: 'm', cm: 'cm', mm: 'mm', yd: 'mm', mi: 'mm', mil: 'mm', um: 'mm', km: 'mm' };
  ok(M.UNIT_KEYS.every((u) => u in want), 'every unit of the model has its file unit: ' + M.UNIT_KEYS.join(' '));
  for (const u of M.UNIT_KEYS) ok(U.stepUnitOf({ units: u }) === want[u], `a model in ${u}: STEP in ${want[u]}`);
  ok(U.stepUnitOf(null) === 'mm' && U.stepUnitOf({}) === 'mm' && U.stepUnitOf({ units: 'toString' }) === 'mm', 'no unit, or a word that is none: millimeters');
  keepMm(true);
  ok(M.UNIT_KEYS.every((u) => U.stepUnitOf({ units: u }) === 'mm'), 'the setting keeps millimeters');
  keepMm(false);
  ok(Object.entries(MM).every(([u, mm]) => U.STEP_UNIT_MM[u] === mm), 'the unit sizes');
}

// a model of 2 × 1 × 0.5 in, a named hexagonal pin and a flat flap (an open face). The pin's name has what a record must not be read from.
const PIN = "Hex; 'pin' #2=(2.5)";
function buildModel(units) {
  const model = new M.Model();
  model.units = units;
  const prism = (def, pts, height) => { M.addPolygon(def, pts); M.pushPull(def, [...def.faces.keys()][0], height); };
  prism(model.root, M.rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 0.0508, 0.0254), 0.0127);
  const group = (name, make) => { const d = model.newDef('group', name); make(d); model.place(model.root, d.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  group(PIN, (d) => prism(d, M.ngonPts([0.1, 0, 0], [0, 0, 1], [1, 0, 0], 0.0254, 6), 0.0508));
  group('Flap', (d) => M.addPolygon(d, M.rectPts([0, 0.1, 0], [1, 0, 0], [0, 1, 0], 0.0762, 0.0254)));
  return model;
}
const SIZE = boxOfModel(buildModel('in')).map((c) => c.map((v) => v * 1000));   // mm
const VOLUME = 50.8 * 25.4 * 12.7 + (3 * Math.sqrt(3) / 2) * 25.4 * 25.4 * 50.8;   // mm³: the box and the pin

if (U) { // the file of File > Export (flat faces) in every unit
  const model = buildModel('in');
  const mmText = F.facetedStep(F.shellsOf(E.bodiesOf(model, 'part')), { name: 'part' });
  const points = (text) => [...text.matchAll(/^#\d+=CARTESIAN_POINT\('',\(([^)]*)\)\);$/gm)].map((m) => m[1].split(',').map(Number));
  const a = read(mmText);
  sameBox(boxOfSolids(a.solids), SIZE, 1e-9, 'millimeters');
  near(volumeOf(a), VOLUME, VOLUME * 1e-9, 'millimeters: the volume');
  for (const unit of ['cm', 'm', 'in', 'ft']) {
    const out = U.inUnit(mmText, unit);
    ok(out.unit === unit && !out.why && stated(out.text) === unit, `flat faces, ${unit}: written and stated (${out.unit} ${out.why || ''} ${stated(out.text)})`);
    const p = points(mmText), q = points(out.text);
    ok(p.length > 20 && p.length === q.length && p.every((pt, i) => pt.every((v, k) => Math.abs(q[i][k] * MM[unit] - v) <= 1e-9 * Math.max(1, Math.abs(v)))), `flat faces, ${unit}: every point is a number of that unit`);
    near(Number(/LENGTH_MEASURE\(([^)]*)\),#\d+,'distance_accuracy_value'/.exec(out.text)?.[1]) * MM[unit], 1e-5, 1e-15, `flat faces, ${unit}: the accuracy`);
    const b = read(out.text);
    near(b.unitMm, MM[unit], 1e-12, `flat faces, ${unit}: the reader takes the unit`);
    sameBox(boxOfSolids(b.solids), SIZE, 1e-9, `flat faces, ${unit}`);
    near(volumeOf(b), VOLUME, VOLUME * 1e-9, `flat faces, ${unit}: the volume`);
    ok(JSON.stringify(b.solids.map((s) => s.name)) === JSON.stringify(a.solids.map((s) => s.name)) && b.solids.some((s) => s.name === PIN), `flat faces, ${unit}: the same bodies and names`);
    ok(!differs(patches(mmText), patches(out.text)), `flat faces, ${unit}: the panel's reader reads the same ${differs(patches(mmText), patches(out.text))}`);
    // File > Import of our own file
    const again = new M.Model(), got = I.importStep(again, I.readStepFile(bytes(out.text)), 'part');
    sameBox(boxOfModel(again, got.def), SIZE.map((c) => c.map((v) => v / 1000)), 1e-9, `flat faces, ${unit}: imported again`);
    ok([...got.def.insts.values()].some((i) => again.defs.get(i.def).name === PIN), `flat faces, ${unit}: imported again with its name`);
    ok(U.inUnit(out.text, 'cm').text === out.text && U.inUnit(out.text, 'in').text === out.text, `flat faces, ${unit}: only a file in millimeters is rewritten`);
  }
}

// a patch set made with the panel's own shapes: exact solids of every analytic kind, a free-form sheet with a hole, a rational one, a curve
function patchSet() {
  let doc = N.doc.newDoc();
  for (const [kind, args] of [['box', { size: [50.8, 25.4, 12.7], name: 'Block; 2x1' }], ['cylinder', { base: [100, 0, 0], radius: 12.7, height: 50.8, name: 'Pin' }],
    ['cone', { base: [150, 0, 0], radius: 25.4, radius2: 12.7, height: 25.4, name: 'Funnel' }], ['sphere', { center: [200, 0, 0], radius: 25.4, name: 'Ball' }],
    ['torus', { center: [300, 0, 0], major: 50.8, minor: 6.35, name: 'Ring' }]]) doc = N.solid[kind](doc, args).doc;
  const sheet = N.doc.add(doc, 'surface', { degU: 2, degV: 2, knotsU: [0, 0, 0, 1, 1, 1], knotsV: [0, 0, 0, 1, 1, 1], w: null,
    cvs: [[[0, 200, 0], [0, 225.4, 10], [0, 250.8, 0]], [[25.4, 200, 12.7], [25.4, 225.4, 25.4], [25.4, 250.8, 12.7]], [[50.8, 200, 0], [50.8, 225.4, 10], [50.8, 250.8, 0]]] }, { name: 'Sheet' });
  doc = N.doc.setTrim(sheet.doc, sheet.id, { holes: [N.trim.circleLoop(sheet.doc.items.find((i) => i.id === sheet.id).surface, 0.5, 0.5, 0.2)] });
  doc = N.doc.add(doc, 'surface', { degU: 2, degV: 1, knotsU: [0, 0, 0, 1, 1, 1], knotsV: [0, 0, 1, 1], w: [[1, 1], [0.7, 0.7], [1, 1]],
    cvs: [[[100, 200, 0], [100, 200, 25.4]], [[125.4, 200, 0], [125.4, 200, 25.4]], [[125.4, 225.4, 0], [125.4, 225.4, 25.4]]] }, { name: 'Bend' }).doc;
  return N.tools.run(doc, 'curve.points', { points: [[0, 300, 0], [10, 320, 30], [30, 320, 10], [50.8, 300, 0]], degree: 3 }).doc;
}
const PATCHES = patchSet();
const exactMm = N.step.writeStepReport(PATCHES, { name: 'part' }).text;   // what the panel's STEP button hands to the adapter

if (U) { // the exact file of the Surfaces panel in every unit
  const want = patches(exactMm), a = read(exactMm);
  ok(['CYLINDRICAL_SURFACE', 'CONICAL_SURFACE', 'SPHERICAL_SURFACE', 'TOROIDAL_SURFACE', 'B_SPLINE_SURFACE', 'CIRCLE'].every((k) => exactMm.includes(k)) && want.solids.length === 5 && want.solids.every((s) => s.brep), 'the patch set is written with every kind of surface and reads back as five exact solids');
  const nums = (text, name) => [...text.matchAll(new RegExp(`=${name}\\('',#\\d+,([^)]*)\\);`, 'g'))].map((m) => m[1].split(',').map(Number));
  for (const unit of ['cm', 'm', 'in', 'ft']) {
    const out = U.inUnit(exactMm, unit);
    ok(out.unit === unit && !out.why && stated(out.text) === unit, `exact, ${unit}: written and stated (${out.unit} ${out.why || ''} ${stated(out.text)})`);
    // the radii are numbers of that unit; a cone's semi-angle stays in radians
    for (const [name, lengths] of [['CIRCLE', 1], ['CYLINDRICAL_SURFACE', 1], ['CONICAL_SURFACE', 1], ['SPHERICAL_SURFACE', 1], ['TOROIDAL_SURFACE', 2]]) {
      const p = nums(exactMm, name), q = nums(out.text, name);
      ok(p.length > 0 && p.length === q.length && p.every((row, i) => row.every((v, k) => Math.abs(q[i][k] * (k < lengths ? MM[unit] : 1) - v) <= 1e-9 * Math.max(1, Math.abs(v)))), `exact, ${unit}: ${name} in that unit (${JSON.stringify(q)})`);
    }
    const d = differs(want, patches(out.text));
    ok(!d, `exact, ${unit}: the panel's reader reads the same geometry, names and solids ${d || ''}`);
    const b = read(out.text);
    near(b.unitMm, MM[unit], 1e-12, `exact, ${unit}: the reader takes the unit`);
    sameBox(boxOfSolids(b.solids), boxOfSolids(a.solids), 1e-6, `exact, ${unit}, imported as meshes`);
    ok(JSON.stringify(b.solids.map((s) => s.name)) === JSON.stringify(a.solids.map((s) => s.name)), `exact, ${unit}: the same names`);
  }
}

// File > Export and the Surfaces panel, run as the app runs them ------------------------------------------------------------------
const element = (tag) => {
  const el = { tagName: tag, parent: null, kids: [], dataset: {}, setAttribute() {}, addEventListener() {}, querySelector: () => null,
    append(...n) { for (const c of n) { c.parent = el; el.kids.push(c); } }, remove() { const k = el.parent?.kids; if (k) k.splice(k.indexOf(el), 1); },
    get childElementCount() { return el.kids.length; } };
  return el;
};
globalThis.document = { adoptedStyleSheets: [], body: element('body'), createElement: element, querySelector: () => null, getElementById: () => null };
globalThis.CSSStyleSheet = class { replaceSync() {} };
// the conversion engine (not part of the repository): a worker that reads what it is given with the app's own reader
const given = [];   // every file the engine was handed
const measureText = (text) => (text.startsWith('ISO-10303-21') ? { faces: (text.match(/=ADVANCED_FACE\(/g) || []).length, volume: volumeOf(read(text)) }
  : { faces: Number(/faces=(\d+)/.exec(text)?.[1]), volume: Number(/volume=([\d.e+-]+)/.exec(text)?.[1]) });
globalThis.Worker = class {
  docs = [];
  postMessage(m) {
    let r = {};
    if (m.op === 'open') { const text = new TextDecoder().decode(m.bytes); given.push({ name: m.name, text }); const f = measureText(text); r = { doc: this.docs.push(f) - 1, module: 'step', summary: { counts: { faces: f.faces } } }; }
    else if (m.op === 'measure') r = { measure: { volume: this.docs[m.doc].volume } };
    else if (m.op === 'save') r = { bytes: bytes(`made by the engine as ${m.format}: faces=${this.docs[m.doc].faces} volume=${this.docs[m.doc].volume}`) };
    setTimeout(() => this.onmessage({ data: { id: m.id, ok: true, ...r } }), 0);
  }
  terminate() {}
};
const t = (k, v) => k + (v ? ' ' + JSON.stringify(v) : '');
async function exportAs(kind, model) {
  const saved = [], said = [];
  given.length = 0;
  await E.writeCadFile(kind, { model, t, print: (s) => said.push(s), download: (data, name) => saved.push({ name, text: new TextDecoder().decode(data) }), base: 'part' });
  return { saved, said, given: given.map((g) => g.text) };
}

{ // File > Export > STEP
  for (const [units, unit] of [['ft-in', 'in'], ['in', 'in'], ['ft', 'ft'], ['m', 'm'], ['cm', 'cm'], ['mm', 'mm'], ['yd', 'mm']]) {
    const x = await exportAs('step', buildModel(units));
    ok(x.saved.length === 1 && x.saved[0].name === 'part.step' && x.said.some((s) => s.startsWith('convert.write.done')), `${units}: a STEP file is saved ${x.said.join(' | ')}`);
    const text = x.saved[0]?.text || '';
    ok(stated(text) === unit, `${units}: the saved file is in ${unit} (${stated(text)})`);
    ok(x.given.length === 2 && x.given.every((g) => g === text), `${units}: the engine checked the very file that is saved`);
    if (text) sameBox(boxOfSolids(read(text).solids), SIZE, 1e-9, `${units}: the saved file`);
  }
  // a typed size stays as typed: 7.62 mm / 25.4 is 0.30000000000000004 in every digit, and the file says 0.3
  const cube = new M.Model();
  cube.units = 'in';
  M.addPolygon(cube.root, M.rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 0.00762, 0.00762));
  M.pushPull(cube.root, [...cube.root.faces.keys()][0], 0.00762);
  const coords = [...((await exportAs('step', cube)).saved[0]?.text || '').matchAll(/CARTESIAN_POINT\('',\(([^)]*)\)\)/g)].flatMap((m) => m[1].split(','));
  ok(coords.includes('0.3') && coords.every((v) => ['0.', '0.3', '-0.3'].includes(v)), 'a side typed as 0.3 in is written 0.3 ' + [...new Set(coords)]);
  keepMm(true);
  const kept = await exportAs('step', buildModel('in'));
  ok(stated(kept.saved[0]?.text || '') === 'mm', 'the setting: the saved file is in millimeters');
  keepMm(false);
  const iges = await exportAs('iges', buildModel('in'));
  ok(iges.saved.length === 1 && iges.saved[0].name === 'part.igs' && stated(iges.given[0] || '') === 'mm', 'IGES from a model in inches: the engine is given millimeters ' + iges.said.join(' | '));
}

{ // the Surfaces panel: the adapter's download
  const THREE = await import('three');
  const { mountSurfacesMc } = await import(app('surfaces-mc.js'));
  const model = buildModel('in'), saved = [], said = [];
  const cam = { eye: [0, 0, 1], target: [0, 0, 0], height: 1, w: 800, h: 600, project: () => [0, 0, 0], pixelSize: () => 1 };
  mountSurfacesMc({ box: { getClientRects: () => [] }, model, view: { scene: new THREE.Scene(), invalidate() {} }, cam, tools: { name: 'select', set() {} },
    docData: { forAddon: () => ({ data: () => null, setData() {}, onOpen() {} }) }, t, print: (s) => said.push(s), save: (name, text, type) => saved.push({ name, text, type }),
    open: null, base: () => 'part', afterDraw: { add() {} }, over: { addEventListener() {}, getClientRects: () => [] } });
  const host = globalThis.ccPanelHost;
  const panel = fs.readFileSync(path.join(APP, 'nurbs-ui/panel.js'), 'utf8');
  ok(/name \+ '\.step'/.test(panel) && /host\.save\(/.test(panel), 'the shared panel hands its STEP file to host.save');
  for (const [units, unit] of [['ft-in', 'in'], ['in', 'in'], ['ft', 'ft'], ['m', 'm'], ['cm', 'cm'], ['mm', 'mm'], ['km', 'mm']]) {
    model.units = units;   // read at every save, not once when the panel is made
    host.save('part.step', exactMm, 'model/step');
    const s = saved.at(-1);
    ok(s.name === 'part.step' && s.type === 'model/step' && stated(s.text) === unit, `panel, ${units}: saved in ${unit} (${stated(s.text)})`);
    const d = differs(patches(exactMm), patches(s.text));
    ok(!d, `panel, ${units}: the same geometry ${d || ''}`);
  }
  // The panel reads its own file back as exact surfaces. It puts the points of a rim back on their surface, and their rounding once
  // passed for a trim, so that the side face was lost: the first two came back open from a file of 15 digits, the discs and the
  // frustum from the panel's own file too, the tilted disc even in millimeters
  const solidOf = (text) => { const d = N.step.readStep(text); try { return N.solid.mesh(d, d.solids[0].id, { tol: 0.05 }).report.volume; } catch (e) { return e.code || e.message; } };
  const disc = (args) => N.solid.cylinder(N.doc.newDoc(), { ...args, name: 'Disc' });
  for (const [what, made] of [
    ['a tilted cylinder', N.solid.cylinder(N.doc.newDoc(), { base: [100, 0, 50], axis: [1, 1, 0], radius: 10, height: 10, name: 'Pin' })],
    ['a pointed cone', N.solid.cone(N.doc.newDoc(), { base: [-415.305, -34.958, 460.126], radius: 83.431, radius2: 0, height: 15.263, name: 'Point' })],
    ['a thin upright disc', disc({ base: [101.271, 55.961, -464.583], axis: [0, 0, 1], radius: 62.403, height: 0.669 })],
    ['a thin tilted disc', disc({ base: [1000, 0, 0], axis: [1, 1, 0], radius: 80, height: 1 })],
    ['a disc of sizes in inches', disc({ base: [24 * 25.4, 18 * 25.4, 1.125 * 25.4], axis: [1, 1, 0], radius: 3 * 25.4, height: 25.4 / 8 })],
    ['a thin frustum', N.solid.cone(N.doc.newDoc(), { base: [-494.949, 384.402, -358.226], axis: [0.577, 0.879, -0.428], radius: 58.4, radius2: 60.655, height: 0.937, name: 'Ring' })],
  ]) {
    const mm = N.step.writeStepReport(made.doc, { name: 'part' }).text, want = solidOf(mm), before = N.solid.mesh(made.doc, made.id, { tol: 0.05 }).report.volume;
    ok(Math.abs(want - before) <= 1e-3 * before, `the panel's reader: ${what} comes back closed from millimeters (volume ${want} vs ${before})`);
    for (const units of ['cm', 'm', 'in', 'ft']) {
      model.units = units;
      host.save('part.step', mm, 'model/step');
      const got = solidOf(saved.at(-1).text), in_ = stated(saved.at(-1).text);
      ok(in_ === units && Math.abs(got - want) <= 1e-6 * want, `panel, ${units}: ${what} comes back as the same closed solid (in ${in_}, volume ${got} vs ${want})`);
      if (!U) continue;
      const short = solidOf(U.inUnit(mm, units).text);   // 15 digits, as File > Export and another copy of the writer write
      ok(Math.abs(short - want) <= 1e-6 * want, `the panel's reader, ${units}: ${what}, also from 15 digits (volume ${short} vs ${want})`);
    }
  }
  model.units = 'in';
  const iges = N.iges.writeIgesReport(PATCHES, { name: 'part' }).text;
  host.save('part.igs', iges, 'model/iges');
  ok(saved.at(-1).text === iges, 'panel: IGES is saved as written, in millimeters');
  keepMm(true);
  host.save('part.step', exactMm, 'model/step');
  ok(saved.at(-1).text === exactMm, 'panel, the setting: the file as written, in millimeters');
  keepMm(false);
  ok(said.every((s) => !s.startsWith('app.export.step_mm_kept')), 'panel: nothing to say when every number was written in the unit ' + said.join(' | '));
  // a record the writer does not know: the file stays in millimeters, and the panel says why
  const odd = exactMm.replace('ENDSEC;\nEND-ISO', "#999999=SOME_OTHER_ENTITY('',12.5);\nENDSEC;\nEND-ISO");
  host.save('part.step', odd, 'model/step');
  await new Promise((done) => setTimeout(done, 5));
  ok(odd !== exactMm && saved.at(-1).text === odd && said.at(-1) === 'app.export.step_mm_kept {"why":"SOME_OTHER_ENTITY"}', 'panel: an unknown record is said ' + said.at(-1));
}

if (U) { // what the writer does not touch
  const t0 = Date.now();
  ok(U.inUnit('x'.repeat(200000), 'in').why === 'text' && U.inUnit('not a STEP file', 'in').text === 'not a STEP file', 'other text is left as it was');
  ok(Date.now() - t0 < 2000, 'a long text without ";" does not stall the writer');
  const t1 = Date.now();
  ok(U.inUnit('x' + '/**/'.repeat(30), 'in').why === 'text', 'comments and no ";" are other text too');
  ok(Date.now() - t1 < 2000, 'comments without ";" do not stall the writer');
  const noted = exactMm.replace('=CARTESIAN_POINT(', "=/* it's ** a comment; with a quote **/CARTESIAN_POINT(");
  ok(noted !== exactMm && U.inUnit(noted, 'in').unit === 'in', 'a comment inside a record, holding ";", a quote and stars, is passed over');
}

console.log(`\ntest-modelcraft-step-units: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
