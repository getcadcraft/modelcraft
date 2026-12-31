#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * What the solid tools say when the result is not one solid. In the released 0.17 app a Union of two boxes well apart said
 * "Union: one solid of 70.63 cu ft", the sum of the two, and a bar cut right through was "a solid" too. The status line now
 * follows the result: separate bodies in the one object are counted, and a result that did not close is not called a solid
 * (actions-ui.js runSolid, solids.js bodyCount). The Solids menu's own code runs here; the page is a stand-in. The parts that need
 * manifold-3d are skipped with a note when it has not been fetched.
 *   node bin/test-modelcraft-union-apart.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import nodeModule from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' - ' + detail)); } };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
/** One part of the suite: a crash in it (a function that is not there) is one failure, not the end of the run. */
async function part(name, fn) {
  if (VERBOSE) console.log('\n== ' + name);
  try { await fn(); } catch (e) { fail++; console.log('  FAIL  ' + name + ' stopped: ' + (e.message || e).split('\n')[0]); }
}

// the menu's module also loads the drawing code, which names three; nothing is drawn here
const NONE = 'data:text/javascript,export{}';
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (spec, ctx, next) => (spec === 'three' ? { url: NONE, shortCircuit: true } : next(spec, ctx)) });
else nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(spec, ctx, next) { return spec === 'three' ? { url: '${NONE}', shortCircuit: true } : next(spec, ctx); }`));

/** Any part of the page: every property is another one, every call gives one; `own` holds the parts that matter. */
const page = (own = {}) => new Proxy(function () {}, {
  get: (_, k) => { if (k in own) return own[k]; if (k === 'then') return undefined; if (k === Symbol.toPrimitive) return () => ''; if (k === Symbol.iterator) return [][Symbol.iterator].bind([]); return (own[k] = page()); },
  set: (_, k, v) => { own[k] = v; return true; },
  apply: () => page(),
});
globalThis.document ??= page({ getElementById: () => null, querySelector: () => null });
globalThis.window ??= globalThis;
globalThis.addEventListener ??= () => {};
globalThis.modelcraft ??= {};   // where the page keeps what other scripts may call

const I18N = await load('i18n.js');
I18N.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { t } = I18N;
const M = await load('model.js');
const V = await load('vec.js');
const S = await load('solids.js');
const { formatVolume } = await load('units.js');
const { mountActions } = await load('actions-ui.js');

/** The app with an empty model and its Solids menu; `lib` stands in for solids.js. */
function open(lib = null) {
  const model = new M.Model(), said = [];
  let done = null;
  const ST = {};
  const host = { path: [], sel: [], setSel(s) { host.sel = s; }, units: model.units };
  const { act } = mountActions(page({ ST, model, host, t, print: (s) => said.push(s), closeMenus() {}, afterHistory: () => done?.() }));
  ST.solidsMod = Promise.resolve(lib || S);   // as if a solid tool had run before
  /** Choose a tool of the Solids menu with these selected → the status line it ends with. */
  const run = async (op, ids) => {
    host.sel = ids.map((id) => ({ t: 'i', id }));
    said.length = 0;
    const end = new Promise((r) => { done = r; });
    act('solid-' + op);
    await end;
    return said.at(-1);
  };
  return { model, host, run, said, volume: (v) => formatVolume(v, model.units) };
}
/** Boxes [lo, hi] as faces of the open model, grouped into one object → its placement. */
const box = (model, list, kind = 'group') => model.change('box', (m) => {
  const d = m.root, faces = new Set(d.faces.keys()), edges = new Set(d.edges.keys());
  for (const [lo, hi] of list) {
    const had = new Set(d.faces.keys());
    M.addPolygon(d, [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], lo[2]]], [0, 0, 1]);
    M.pushPull(d, [...d.faces.keys()].find((k) => !had.has(k)), hi[2] - lo[2]);
  }
  return m.makeGroup(d, [...[...d.faces.keys()].filter((k) => !faces.has(k)).map((id) => ({ t: 'f', id })), ...[...d.edges.keys()].filter((k) => !edges.has(k)).map((id) => ({ t: 'e', id }))], kind);
});
const cube = (x, y, z, s = 1) => [[x, y, z], [x + s, y + s, z + s]];
const defOf = (model, iid) => model.def(model.root.insts.get(iid).def);
const says = (line, key, vars) => t(key) !== key && line === t(key, vars);

await part('how many bodies a shape has', async () => {
  const count = (...list) => { const model = new M.Model(); return S.bodyCount(defOf(model, box(model, list))); };
  ok(count(cube(0, 0, 0)) === 1, 'one box: one');
  ok(count(cube(0, 0, 0), cube(5, 0, 0)) === 2, 'two boxes apart: two');
  ok(count(cube(0, 0, 0), cube(1, 1, 1)) === 2, 'two boxes that meet at a corner: two');
  ok(count(cube(0, 0, 0), cube(5, 0, 0), cube(0, 5, 0)) === 3, 'three apart: three');
  // a hollow has its skin turned round
  const model = new M.Model(), skin = ([lo, hi], out) => {
    const p = (i) => [0, 1, 2].map((k) => (i >> k & 1 ? hi : lo)[k]);
    return [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].map((f) => (out ? f : f.slice().reverse()).map(p));
  };
  const def = (...skins) => model.change('d', (m) => M.meshDef(m, skins.flatMap(([b, out]) => skin(b, out)), 'D', 'group'));
  const hollow = def([cube(0, 0, 0, 3), true], [cube(1, 1, 1), false]);
  ok(M.solidInfo(hollow).closed && near(M.solidInfo(hollow).volume, 26) && S.bodyCount(hollow) === 1, 'a box with a closed hollow: one', S.bodyCount(hollow));
  ok(S.bodyCount(def([cube(0, 0, 0, 5), true], [cube(1, 1, 1, 3), false], [cube(2, 2, 2), true])) === 2, 'and a box loose inside the hollow: two');
  ok(S.bodyCount(def([cube(4000, 4000, 0, 0.01), true], [cube(4000.05, 4000, 0, 0.01), true])) === 2, 'two small ones far from the origin: two');
  ok(S.bodyCount(hollow, [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) === 1, 'the hollow one mirrored: one');
});

await part('the words follow the result', async () => {
  let result = null;
  const app = open({ manifold: async () => ({}), solidOp: () => ({ iid: 1, iids: [1], missed: 0, pieces: 1, faces: 6, volume: 2, closed: true, ...result }) });
  const line = (op, r) => { result = r; return app.run(op, [1, 2]); };
  const volume = app.volume(2);
  for (const op of ['union', 'intersect', 'trim', 'shell']) ok(says(await line(op, {}), 'app.solid.done.' + op, { volume }), `${op}, one body: the line as before`);
  for (const op of ['union', 'intersect', 'trim', 'shell']) {
    const got = await line(op, { pieces: 3 });
    ok(says(got, `app.solid.done.${op}.apart`, { volume, n: 3, bodies: 3 }) && / 3 separate bodies/.test(got) && !/one solid|a solid/.test(got), `${op}, three bodies: they are counted, and are not called one solid`, got);
  }
  const both = await line('split', { iids: [1, 2, 3], pieces: 4 });
  ok(says(both, 'app.solid.done.split.apart', { volume, n: 3, bodies: 4 }), 'Split, one of three groups in two bodies: groups and bodies', both);
  ok(says(await line('split', { iids: [1, 2, 3], pieces: 3 }), 'app.solid.done.split', { volume, n: 3 }), 'Split, three groups of one body: the line as before');
  for (const op of ['union', 'intersect', 'trim', 'split', 'shell']) {
    const got = await line(op, { closed: false, volume: 0 });
    ok(says(got, 'app.solid.done.open', { op: t('ui.solids.' + op) }) && got.startsWith(t('ui.solids.' + op)) && !/one solid|a solid of/.test(got), `${op}, a result that did not close: not called a solid`, got);
  }
});

const WASM = path.join(ROOT, 'public_html/assets/vendor/manifold-3d/current/manifold.js');
if (!fs.existsSync(WASM)) console.log('note  manifold-3d has not been fetched: the solid tools themselves are not run');
else {
  await S.manifold(() => import(pathToFileURL(WASM).href));

  await part('Union', async () => {
    const app = open(), { model } = app;
    const a = box(model, [cube(0, 0, 0)]), b = box(model, [cube(4, 0, 0)]), steps = model.undoStack.length;
    let line = await app.run('union', [a, b]);
    ok(says(line, 'app.solid.done.union.apart', { volume: app.volume(2), bodies: 2 }), 'two 1 m boxes well apart: one object of 2 separate bodies', line);
    ok(model.root.insts.size === 1 && model.root.insts.has(a) && near(M.solidInfo(defOf(model, a)).volume, 2) && defOf(model, a).faces.size === 12 && model.undoStack.length === steps + 1, 'the first one holds both, as before, in one undo step');
    model.undo();
    ok(model.root.insts.size === 2 && model.root.insts.has(b), 'Undo gives both back');
    const c = box(model, [cube(0.5, 0, 0)]);
    line = await app.run('union', [a, b, c]);
    ok(says(line, 'app.solid.done.union.apart', { volume: app.volume(2.5), bodies: 2 }), 'two that overlap and one apart: 2 bodies', line);
    model.undo();
    line = await app.run('union', [a, c]);
    ok(says(line, 'app.solid.done.union', { volume: app.volume(1.5) }), 'two that overlap: one solid', line);
    for (const [what, at, n] of [['against each other, a whole face', [1, 0, 0], 1], ['against each other, part of a face', [1, 0.3, 0.2], 1], ['meeting along an edge', [1, 1, 0], 2], ['meeting along part of an edge', [1, 1, 0.4], 2], ['meeting at a corner', [1, 1, 1], 2]]) {
      for (const turn of [0, 0.4]) for (const tool of ['union', 'shell']) {
        const at2 = open(), ids = [box(at2.model, [cube(0, 0, 0)]), box(at2.model, [cube(...at)])];
        at2.model.change('turn', (m) => { for (const id of ids) { const i = m.root.insts.get(id); i.m = V.mmul(V.rotation(V.norm([0.3, 0.5, 1]), turn), i.m); } });
        const got = await at2.run(tool, ids);
        ok(says(got, `app.solid.done.${tool}${n > 1 ? '.apart' : ''}`, { volume: at2.volume(2), n, bodies: n }), `${tool}, two boxes ${what}${turn ? ', turned' : ''}: ${n}`, got);
      }
    }
    const kinds = open(), k = box(kinds.model, [cube(0, 0, 0)], 'component'), l = box(kinds.model, [cube(4, 0, 0)]);
    kinds.model.change('copy', (m) => m.place(m.root, m.root.insts.get(k).def, V.translation([0, 9, 0])));
    line = await kinds.run('union', [k, l]);
    ok(says(line, 'app.solid.done.union.apart', { volume: kinds.volume(2), bodies: 2 }), 'a component placed twice and a box apart: 2 bodies', line);
    const dense = open(), { mesh } = M.meshFromGeometry(defOf(dense.model, box(dense.model, [cube(0, 0, 0), cube(0, 3, 0)])));
    const far = dense.model.change('mesh', (m) => [0, 20].map((y) => m.place(m.root, m.newMeshDef(mesh, 'Mesh').id, V.translation([30, y, 0]))));
    line = await dense.run('union', far);
    ok(!!defOf(dense.model, far[0]).mesh && says(line, 'app.solid.done.union.apart', { volume: dense.volume(4), bodies: 4 }), 'two mesh objects apart, each of two boxes: 4 bodies in the one mesh', line);
  });

  await part('Subtract, Intersect, Trim, Split, Outer shell', async () => {
    const bar = [[[0, 0, 0], [3, 1, 1]]], saw = [[[1, -1, -1], [2, 2, 2]]], away = [cube(9, 0, 0)];
    /** Subtract with these cutters selected, then a click on the target; the pick tool is the app's, so the click is its `pick`. */
    const subtract = async (...cutters) => {
      const model = new M.Model(), target = box(model, bar), cut = cutters.map((c) => box(model, c)), said = [], ST = {};
      let tool = null, done = null;
      const host = { path: [], sel: cut.map((id) => ({ t: 'i', id })), setSel(s) { host.sel = s; } };
      const { act } = mountActions(page({ ST, model, host, t, print: (s) => said.push(s), closeMenus() {}, setTool: (_, o) => { tool = o; }, afterHistory: () => done() }));
      ST.solidsMod = Promise.resolve(S);
      const end = new Promise((r) => { done = r; }), before = JSON.stringify(model.toJSON());
      act('solid-subtract');
      if (cut.length === 1) tool.pick({ t: 'i', id: cut[0] });
      tool.pick({ t: 'i', id: target });
      await end;
      return { line: said.at(-1), same: JSON.stringify(model.toJSON()) === before, volume: (v) => formatVolume(v, model.units) };
    };
    let r = await subtract(saw);
    ok(says(r.line, 'app.solid.done.subtract.apart', { volume: r.volume(2), bodies: 2 }), 'Subtract, a bar cut right through: 2 separate bodies', r.line);
    r = await subtract(saw, away);
    ok(says(r.line, 'app.solid.done.subtract.apart.missed', { volume: r.volume(2), bodies: 2, n: 1 }), 'and one cutter that touches nothing: both are said', r.line);
    r = await subtract([[[1, 0.2, -1], [2, 0.8, 2]]]);
    ok(says(r.line, 'app.solid.done.subtract', { volume: r.volume(2.4) }), 'a hole through it: one solid is left', r.line);
    r = await subtract([[[1, 0.2, 0.2], [2, 0.8, 0.8]]]);
    ok(says(r.line, 'app.solid.done.subtract', { volume: r.volume(3 - 0.36) }), 'a closed hollow inside it: one solid is left', r.line);
    r = await subtract(away);
    ok(says(r.line, 'app.solid.subtract.apart') && r.same, 'Subtract where nothing touches says so and changes nothing', r.line);

    const pick = async (op, lists) => { const app = open(), ids = lists.map((l) => box(app.model, l)), before = JSON.stringify(app.model.toJSON()), line = await app.run(op, ids); return { line, volume: app.volume, same: JSON.stringify(app.model.toJSON()) === before }; };
    r = await pick('intersect', [bar, away]);
    ok(says(r.line, 'app.solid.empty.intersect') && r.same, 'Intersect where nothing touches says so and changes nothing', r.line);
    const comb = [[[0, 0, 0], [0.5, 1, 3]], [[2.5, 0, 0], [3, 1, 3]]];   // two posts in one group
    r = await pick('intersect', [bar, comb]);
    ok(says(r.line, 'app.solid.done.intersect.apart', { volume: r.volume(1), bodies: 2 }), 'Intersect of a bar and two posts: 2 separate bodies', r.line);
    r = await pick('trim', [saw, bar]);
    ok(says(r.line, 'app.solid.done.trim.apart', { volume: r.volume(2), bodies: 2 }), 'Trim, a bar cut right through: 2 separate bodies', r.line);
    r = await pick('split', [bar, saw]);
    ok(says(r.line, 'app.solid.done.split.apart', { volume: r.volume(2 + 8 + 1), n: 3, bodies: 4 }), 'Split, a bar cut right through: 3 groups, 4 bodies', r.line);
    r = await pick('shell', [bar, away]);
    ok(says(r.line, 'app.solid.done.shell.apart', { volume: r.volume(4), n: 2 }), 'Outer shell of two apart: the line as before', r.line);
  });
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
