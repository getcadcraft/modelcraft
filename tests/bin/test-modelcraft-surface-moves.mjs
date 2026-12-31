#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * test-modelcraft-surface-moves.mjs — MW.1749 in ModelCraft: the control point moves kept on a surface, with plain numbers. Shown in
 * the Control net card, changed, deleted, baked in, taken back with the panel's Undo, saved in the model file and there again when it
 * is opened; and a set that fits the file only without its lists of moves keeps every shape. The panel, its adapter (surfaces-mc.js)
 * and the file's data are the app's own; the page is a stand-in.
 *   node bin/test-modelcraft-surface-moves.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import nodeModule from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PUB = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html');
const APP = path.join(PUB, 'assets/apps/modelcraft/dev');
const app = (p) => import(pathToFileURL(path.join(APP, p)).href);
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail) => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === undefined ? '' : ' - ' + JSON.stringify(detail).slice(0, 300))); } };

// three by its name, as the page's import map gives it
const THREE_URL = pathToFileURL(path.join(PUB, 'assets/vendor/three/current/three.module.js')).href;
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (spec, ctx, next) => (spec === 'three' ? { url: THREE_URL, shortCircuit: true } : next(spec, ctx)) });
else nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(spec, ctx, next) { return spec === 'three' ? { url: ${JSON.stringify(THREE_URL)}, shortCircuit: true } : next(spec, ctx); }`));

class El {
  constructor(tag) { this.nodeType = 1; this.tagName = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {}; this.value = undefined; }
  set textContent(s) { this.text = String(s); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('') : this.text || ''; }
  get id() { return this.attrs.id || ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); }
  addEventListener(k, f) { this.listeners[k] = f; }
  getClientRects() { return []; }
  append(...c) { this.children.push(...c); }
  replaceChildren(...c) { this.children = c; }
  remove() {}
  querySelector() { return null; }
  all(key, out = []) { if (this.dataset[key] !== undefined) out.push(this); for (const c of this.children) c.all?.(key, out); return out; }
}
globalThis.document = { getElementById: () => null, addEventListener() {}, createElement: (tag) => new El(tag), createTextNode: (s) => ({ nodeType: 3, textContent: String(s) }) };
globalThis.window = globalThis;
globalThis.addEventListener ??= () => {};
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {} }, configurable: true, writable: true });

const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const t = (k, v = {}) => (typeof words[k] === 'string' ? words[k].replace(/\{(\w+)\}/g, (m, n) => (n in v ? String(v[n]) : m)) : '«' + k + '»');
const N = await app('nurbs/index.js');
const { Model } = await app('model.js');
const { Camera } = await app('camera.js');
const { DocData, MAX_ADDON_BYTES } = await app('doc-data.js');
const { mountSurfacesMc } = await app('surfaces-mc.js');
const file = await app('surfaces-file-mc.js').catch(() => null);   // new with this test
const THREE = await import('three');

/** A new file with the Surfaces panel open, as modelcraft.js wires it. `saved` = the add-on data of a file to open in it. */
function open(saved = null) {
  const model = new Model(), cam = new Camera(), box = new El('div'), said = [];
  cam.setSize(800, 600);
  const docData = new DocData(() => { model.dirty = true; });
  const S = mountSurfacesMc({ box, model, view: { scene: new THREE.Scene(), invalidate() {} }, cam, tools: { name: 'select', set() {} }, docData, t, print: (m) => said.push(m),
    save() {}, open: null, base: () => 'part', afterDraw: { add() {} }, over: { addEventListener() {}, getClientRects: () => [] } });
  if (saved) docData.load(JSON.parse(saved));
  const one = (key, n = 0) => { const e = box.all(key)[n]; if (!e) throw new Error('not in the panel: ' + key); return e; };
  return { model, docData, said, session: S.session, box, one,
    file: () => JSON.stringify(docData.toJSON()),   // what the .modelcraft file keeps under `addons`
    inFile: (n = 0) => docData.forAddon('nurbs').data('doc')?.items[n],
    list: (n = 0) => S.session.doc.items[n].moves?.list.map((m) => m.distance) ?? null,
    z: (i, j, n = 0) => S.session.doc.items[n].surface.cvs[i][j][2],
    boxes: () => box.all('nurbsKeptDistance').map((e) => e.value),
    type: (n, text) => { const e = one('nurbsKeptDistance', n); e.value = text; e.listeners.change({ target: e }); },
    press: (key, n = 0) => one(key, n).listeners.click({}),
    error: () => box.all('nurbsError').map((e) => e.textContent).join(),
    move(poles, dir, distance, id = 's1') {   // as a person does it: the points picked, the direction, the distance, Move
      const tick = box.all('nurbsNetTick')[0];
      if (tick && !box.all('nurbsMove').length) tick.listeners.change({ target: { checked: true } });
      S.session.pickPoleList(id, poles);
      if (!box.all('nurbsMove').length) one('nurbsNetTick').listeners.change({ target: { checked: true } });   // the card went to that surface
      one('nurbsMoveDir').listeners.change({ target: { value: dir } });
      one('nurbsMoveDist').listeners.input({ target: { value: String(distance) } });
      one('nurbsMove').listeners.click({});
    } };
}
const later = () => new Promise((r) => { setTimeout(r, 5); });   // the adapter's own lines come after the panel's
// flat, its control points 10 mm apart: a move along Z puts a point at z = the distance, exactly
const patch = () => ({ degU: 3, degV: 3, knotsU: [0, 0, 0, 0, 1, 1, 1, 1], knotsV: [0, 0, 0, 0, 1, 1, 1, 1], cvs: [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => [i * 10, j * 10, 0])), w: null });
const surfaces = (...names) => names.reduce((d, name) => N.doc.add(d, 'surface', patch(), { name }).doc, N.doc.newDoc());
const inner = [[1, 1], [1, 2], [2, 1], [2, 2]];

// ---- the list in the Control net card ----
const a = open();
a.session.push(surfaces('Deck'), 'add');
ok(a.box.all('nurbsKept').length === 0, 'no moves yet: no list');
a.move(inner, 'z', 5);
ok(a.z(1, 1) === 5 && a.z(0, 0) === 0, 'Move moves the picked points', [a.z(1, 1), a.z(0, 0)]);
ok(String(a.boxes()) === '5', 'the move is in the list, its distance a plain number in a box', a.boxes());
ok(a.one('nurbsKept').textContent.includes(words['nurbs.ui.kept.title']) && a.one('nurbsKept').textContent.includes(t('nurbs.ui.kept.move', { n: 1, p: 4, dir: 'Z' })), 'under Kept moves, with the points picked and the direction', a.one('nurbsKept').textContent);
a.move([[1, 1]], 'z', 2);
ok(String(a.boxes()) === '5,2' && a.z(1, 1) === 7 && a.z(2, 2) === 5, 'a second move joins the list', a.boxes());

// ---- changed, refused, deleted, baked in, Undo ----
a.type(0, '8');
ok(a.z(1, 1) === 10 && a.z(2, 2) === 8 && String(a.boxes()) === '8,2', 'the first distance changed: the surface is shaped again, the second move on top', [a.z(1, 1), a.z(2, 2)]);
a.type(0, '-2.5');
ok(a.z(2, 2) === -2.5, 'a negative distance goes the other way', a.z(2, 2));
const before = JSON.stringify(a.session.doc), steps = a.session.past.length;
for (const bad of ['abc', '', '3 mm', '1e7']) {
  a.type(0, bad);
  ok(JSON.stringify(a.session.doc) === before && a.session.past.length === steps && a.error() === words['nurbs.err.pole_value'], `"${bad}" is refused in words, with nothing changed`, a.error());
}
a.press('nurbsUndo');
ok(a.z(2, 2) === 8 && String(a.list()) === '8,2', 'one Undo takes the change back', a.list());
a.press('nurbsKeptDelete', 0);
ok(a.z(1, 1) === 2 && a.z(2, 2) === 0 && String(a.list()) === '2', 'the first move deleted: only the second is left', [a.list(), a.z(1, 1)]);
a.press('nurbsUndo');
const shape = JSON.stringify(a.session.doc.items[0].surface);
a.press('nurbsKeptBake');
ok(a.list() === null && JSON.stringify(a.session.doc.items[0].surface) === shape && !a.box.all('nurbsKept').length && !a.inFile().moves, 'Bake in keeps the shape and forgets the moves, in the file too');
a.press('nurbsUndo');
ok(String(a.list()) === '8,2' && String(a.inFile().moves.list.map((m) => m.distance)) === '8,2', 'Undo brings the list back, in the file too', a.list());

// ---- saved with the model, and there again when it is opened ----
const b = open(a.file());
ok(String(b.boxes()) === '8,2' && JSON.stringify(b.session.doc.items[0]) === JSON.stringify(a.session.doc.items[0]), 'a saved file opened again shows the same surface and the same list', b.boxes());
b.type(1, '4');
ok(b.z(1, 1) === 12 && b.z(2, 2) === 8 && String(b.boxes()) === '8,4', 'and a distance can still be changed there', [b.z(1, 1), b.z(2, 2)]);
b.press('nurbsKeptDelete', 0); b.press('nurbsKeptDelete', 0);
ok(b.list() === null && [0, 1, 2, 3].every((i) => [0, 1, 2, 3].every((j) => b.z(i, j) === 0)), 'every move deleted: the surface from before the first move');
b.docData.clear();
ok(b.session.doc.items.length === 0 && !b.box.all('nurbsKept').length, 'a new file starts with no surfaces and no list');
{
  const hurt = JSON.parse(a.file());
  hurt.nurbs.doc.items[0].moves.list[0].poles = [[9, 9]];
  const c = open(JSON.stringify(hurt));
  ok(c.list() === null && c.z(1, 1) === 10, 'a file whose list names a point that is not there: the shape opens, the list is left out', c.list());
  const d = open();
  d.session.importDoc(JSON.parse(N.doc.toJSON(a.session.doc)), 'import');
  ok(d.list() === null && d.z(1, 1) === 10, 'an imported patch set carries the shape only', d.list());
}

// ---- a set that fits the model file only without some of its lists ----
const many = (doc, id, n) => { for (let k = 0; k < n; k++) doc = N.tools.run(doc, 'surface.movePoles', { surface: id, poles: inner, dir: 'z', distance: 1 }).doc; return doc; };
const size = (x) => JSON.stringify(x).length;
{
  const start = surfaces('Hull', 'Deck'), full = many(many(start, 's1', 12), 's2', 2);
  const long = size(full.items[0].moves);
  ok(size(full.items[1].moves) < long / 2, 'Hull holds the longer list');
  /** Something else in the file, so that `full` is `over` characters past the limit. */
  const fill = (f, over) => f.docData.forAddon('nurbs').setData('pad', 'x'.repeat(MAX_ADDON_BYTES + over - size({ doc: JSON.parse(N.doc.toJSON(full)), pad: '' })));
  const at = open();
  at.session.push(start, 'add');
  ok(fill(at, Math.round(long / 2)) === true, 'a file with room for the shapes and for the shorter list only');
  at.session.push(full, 'moves'); await later();
  ok(at.inFile(0)?.surface.cvs[1][1][2] === 12 && at.inFile(1)?.surface.cvs[1][1][2] === 2, 'the file keeps both shapes as they are now', [at.inFile(0)?.surface.cvs[1][1][2], at.inFile(1)?.surface.cvs[1][1][2]]);
  ok(!at.inFile(0)?.moves && at.inFile(1)?.moves?.list.length === 2, 'without the longer list, with the shorter one');
  const line = t('nurbs.ui.kept.not_in_file', { names: 'Hull' });
  ok(at.said.at(-1) === line, 'the status line says so and names the surface', at.said.at(-1));
  ok(at.list(0).length === 12 && at.list(1).length === 2, 'the open panel still holds both lists');
  const heard = at.said.length;
  at.type(0, '3'); await later();
  ok(at.inFile(0)?.surface.cvs[1][1][2] === 14 && !at.said.slice(heard).includes(line), 'a change after that reaches the file, and the same line is not said again', at.said.slice(heard));
  const c = open(at.file());
  ok(c.z(1, 1) === 14 && c.list(0) === null && c.z(1, 1, 1) === 2 && c.list(1).length === 2, 'the file opened again: both shapes, and the list that is in it', [c.z(1, 1), c.list(0), c.list(1)]);
  at.session.push(start, 'back'); await later();
  ok(!at.inFile(0).moves && at.inFile(0).surface.cvs[1][1][2] === 0, 'moves taken out: all of it is in the file again');
  at.session.push(full, 'again'); await later();
  ok(at.said.at(-1) === line, 'and past the limit once more it is said once more', at.said.at(-1));

  // too large even without the lists: as before, the file keeps what it held, and the panel says that
  const no = open();
  no.session.push(surfaces('Small'), 'add');
  ok(fill(no, long + size(full.items[1].moves) + 100) === true, 'a file with room for one surface, not for two');
  no.session.push(full, 'too large'); await later();
  ok(no.inFile(0)?.name === 'Small' && !no.inFile(1) && no.said.at(-1) === words['nurbs.ui.too_big'], 'the file keeps what it held before, and the line is the one for that', no.said.at(-1));
}

// at the limit itself: `spare` = the characters left in the file once every list is out
for (const [lists, spare, fits] of [[1, 0, true], [3, 0, true], [3, 5, true], [1, -1, false]]) {
  const set = (n, moves) => ({ items: Array.from({ length: lists }, (_, k) => ({ id: 's' + k, name: 'S' + k, surface: k ? '' : 'x'.repeat(n), ...(moves ? { moves: 'm'.repeat(900 - k) } : {}) })) });
  const store = new DocData().forAddon('nurbs'), n = MAX_ADDON_BYTES - spare - size({ doc: set(0, false) });
  store.setData('doc', { items: [] });
  const left = file?.keepInFile(N, store, set(n, true)), there = store.data('doc').items;
  ok(fits ? left?.length === lists && there[0]?.surface.length === n : left === null && !there.length, lists + ' list(s) out, ' + spare + ' characters to spare: ' + (fits ? 'the shapes are in the file' : 'too large, the file keeps what it held'), left);
}

// ---- words and Help ----
const help = fs.readFileSync(path.join(APP, 'help/nurbs-surfaces.md'), 'utf8').replace(/\r\n/g, '\n');
const part = help.split('\n### Kept moves\n')[1]?.split(/\n##+ /)[0] || '';
ok(['nurbs.ui.kept.title', 'nurbs.ui.kept.delete', 'nurbs.ui.kept.bake', 'nurbs.ui.net.title', 'nurbs.ui.poles.move', 'nurbs.ui.undo'].every((k) => part.includes('**' + words[k] + '**')), 'Help has a part on kept moves that names the list and its buttons as the panel does');
ok(part.includes('at most ' + N.moves.MAX_MOVES + ' moves') && part.includes(MAX_ADDON_BYTES / 1024 / 1024 + ' MB') && part.includes('`.modelcraft`'), 'with the limits the app has, and that the list is saved in the model file');
ok(['title', 'hint', 'move', 'delete', 'delete_n', 'bake', 'bake_hint', 'undo_change', 'undo_delete', 'undo_bake', 'stale', 'not_in_file'].every((k) => typeof words['nurbs.ui.kept.' + k] === 'string') && !!words['@context']['nurbs.ui.kept.not_in_file'], 'en.json has every word of the list');

console.log('modelcraft kept moves: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
