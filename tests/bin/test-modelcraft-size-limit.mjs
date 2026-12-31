#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-size-limit.mjs — a shape that reaches 10,000 km or more from the origin (a typing slip: 20000km) must not cost
 * Undo, Redo or the saved file (assets/apps/modelcraft/dev/model.js, tools.js). The released 0.17 app made it; Undo and Redo then
 * failed with "a vertex is wrong", used up their steps, and the saved file did not open. Such an edit is refused with words and
 * changes nothing, and a file that already holds such a shape opens whole and can be edited. No library needed.
 *
 *   node bin/test-modelcraft-size-limit.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)));

const I = await load('i18n.js');
I.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { t } = I;
const { Model, addPolygon, addSpline, rectPts, pushPull, transformSel } = await load('model.js');
const { translation, scaling } = await load('vec.js');
const { Camera } = await load('camera.js');
const { sceneOf } = await load('infer.js');
const { Tools } = await load('tools.js');
await load('mesh/edit-tool.js');   // registers the Mesh workspace's tool

let pass = 0, fail = 0;
const VERBOSE = process.argv.includes('--verbose');
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
/** What fn threw, as words ('' when it did not). */
const thrown = (fn) => { try { fn(); return ''; } catch (e) { return e.message || String(e); } };
const FAR = 'm3d.model.too_far', KM = 1000;

/** One part of the test: a throw is a failure of that part, and the others still run. */
const part = (name, fn) => { try { fn(); } catch (e) { ok(false, `${name}: stopped by "${e.message}"`); } };

/** The model as its file says it, without the counters for new ids: what Undo and Redo must give back. */
const content = (m) => { const j = JSON.parse(m.snapshot()); delete j.nextId; for (const d of j.defs) delete d.next; return JSON.stringify(j); };
const reopened = (m) => { const n = new Model(); n.load(JSON.parse(m.snapshot())); return n; };
/** Undo to the start and Redo to the end: every state comes back as it was (`states`: content() after each step). */
function undoRedo(m, states, what) {
  let bad = '';
  const step = (go, i) => { const e = thrown(() => m[go]()); if (!bad && (e || content(m) !== states[i])) bad = `${go} to state ${i}: ${e || 'not the same model'}`; };
  for (let i = states.length - 2; i >= 0; i--) step('undo', i);
  for (let i = 1; i < states.length; i++) step('redo', i);
  ok(!bad, `${what}: Undo to the start and Redo to the end give every state back${bad ? ` (${bad})` : ''}`);
}

const SQUARE = (s, at = [0, 0, 0]) => rectPts(at, [1, 0, 0], [0, 1, 0], s, s);
/** A cube of side s as a group in the model, placed at `at`; its placement id. */
const cube = (m, s = 1, at = [0, 0, 0], name = 'Cube') => {
  const d = m.newDef('group', name);
  addPolygon(d, SQUARE(s));
  pushPull(d, [...d.faces.keys()][0], s);
  return m.place(m.root, d.id, translation(at));
};

/** The page, as far as the tools see it. */
function page(before = null) {
  const model = new Model();
  model.units = 'm';
  if (before) model.change('before', before);
  const cam = new Camera();
  cam.setSize(1000, 800); cam.eye = [2, -8, 6]; cam.target = [2, 1, 0]; cam.clip(30);
  let cache = null, time = 0;
  const host = {
    model, cam, path: [], sel: [], units: 'm', msgs: [], over: null,
    scene() { if (!cache || cache.version !== model.version) cache = sceneOf(model); return cache; },
    setSel(s) { host.sel = s; }, overlay(o) { host.over = o; }, tip() {}, vcb() {}, meshEdit(o) { host.drawn = o; }, print(m) { if (m) host.msgs.push(m); }, changed() {}, openContext() {}, closeContext() {},
  };
  model.lockNotice = (msg) => host.print(msg);   // as the page has it: a refused edit says so on the status line
  const T = new Tools(host), px = (p) => { const s = cam.project(p); return { x: s[0], y: s[1] }; };
  const p = {
    model, host, T,
    move: (q) => T.move(px(q)),
    click: (q, mods = {}) => { const s = px(q); T.click(s.x, s.y, { ...mods, time: (time += 1000) }); },
    said: () => host.msgs.at(-1),
    /** Type `text`, which must be refused: words, no step, the model as before (`was`: before a drag began), no preview left open, nothing half drawn. */
    refuses(what, text, was = content(model)) {
      const steps = model.undoStack.length, undo = model.lastStep(), n = host.msgs.length;
      let kept = null;
      const e = thrown(() => { kept = T.value(text) === false; });   // false: the page leaves the text in the value box, and the words on the status line
      ok(!e && kept && host.msgs.length > n && t(FAR) !== FAR && p.said() === t(FAR), `${what}: ${text} is refused, and the app says why (${e || host.msgs.slice(n).join(' | ') || 'nothing said'})`);
      ok(content(model) === was && model.undoStack.length === steps && model.lastStep() === undo, `${what}: the model is as it was, with no undo step`);
      ok(!model.previewing && !T.tool.busy && !host.over, `${what}: the tool has stopped`);
    },
  };
  return p;
}
const root = (m) => [...m.root.insts.keys()].map((id) => ({ t: 'i', id }));

// ── the reported steps: a rectangle with a slip in its size, between two others ──
part('a rectangle', () => {
  const p = page(), m = p.model, states = [content(m)];
  p.T.set('rect'); p.click([0, 0, 0]); p.T.value('1m,1m'); states.push(content(m));
  p.T.set('rect'); p.click([3, 0, 0]);
  p.refuses('Rectangle', '20000km,20000km');
  p.T.set('rect'); p.click([3, 0, 0]); p.T.value('2m,2m'); states.push(content(m));
  ok(m.root.faces.size === 2 && m.undoStack.length === 2, `the next rectangle works (${m.root.faces.size} faces, ${m.undoStack.length} steps)`);
  const e = thrown(() => reopened(m));
  ok(!e && content(reopened(m)) === content(m), `the saved file opens again${e ? ` (${e})` : ''}`);
  undoRedo(m, states, 'after the refused rectangle');
});

// ── the other tools: each edit that would reach too far is refused ──
part('push/pull', () => {
  const p = page((m) => addPolygon(m.root, SQUARE(2))), m = p.model;
  const flat = content(m);
  p.T.set('push'); p.click([1, 1, 0]); p.move([1, 1, 1]);
  p.refuses('Push/pull', '20000km', flat);
  p.click([1, 1, 0]); p.move([1, 1, 1]); p.T.value('1m');
  const step = m.lastStep(), was = content(m), n = p.host.msgs.length;
  ok(step.label === t('m3d.undo.push_pull') && m.root.faces.size === 6, 'Push/pull by 1 m works after it');
  const e = thrown(() => p.T.value('20000km'));   // typed after the push: it amends the push
  ok(!e && p.host.msgs.slice(n).includes(t(FAR)) && content(m) === was && m.lastStep() === step, `a distance typed after the push is refused too, and the push stays (${e || p.host.msgs.slice(n).join(' | ') || 'nothing said'})`);
  p.T.value('3m');
  ok(m.lastStep() === step && [...m.root.verts.values()].some((q) => Math.abs(q[2] - 3) < 1e-6), 'and a shorter one still changes the push');
  m.undo();
  ok(m.root.faces.size === 1 && !thrown(() => m.redo()) && m.root.faces.size === 6, 'which Undo and Redo take back and give again');
});
part('move and scale', () => {
  const p = page((m) => cube(m)), m = p.model;
  const one = content(m);
  p.host.sel = root(m);
  p.T.set('move'); p.click([0, 0, 0]); p.move([2, 0, 0]);
  p.refuses('Move', '20000km', one);
  p.click([0, 0, 0], { ctrl: true }); p.move([2, 0, 0]);
  p.refuses('Move, a copy', '20000km', one);
  ok(p.host.sel.length === 1 && m.root.insts.has(p.host.sel[0].id), 'Move, a copy: the original stays selected');
  p.T.grab({ x: 500, y: 400 }); p.T.move({ x: 700, y: 400 });
  p.refuses('Move from the key G', '20000km', one);
  ok(p.T.name === 'select', `Move from the key G: back to Select (${p.T.name})`);
  p.T.resize({ x: 700, y: 400 });
  p.refuses('Scale', '1000000000', one);
});

// ── the Mesh workspace: the operation ends, the mesh stays open and drawn ──
part('mesh editing', () => {
  const p = page((m) => m.toMesh(m.root, cube(m))), m = p.model, was = content(m), iid = [...m.root.insts.keys()][0];
  p.T.set('meshedit', { path: [iid] });
  const tool = p.T.tool;
  for (const [cmd, text] of [['grab', '20000km'], ['scale', '1000000000'], ['extrude', '20000km']]) {
    if (cmd === 'extrude') { tool.command('mode-face'); tool.command('select-none'); tool.sel.linkedFrom(0, 'face', 'add'); } else tool.command('select-all');
    tool.command(cmd, { x: 500, y: 400 }); p.T.move({ x: 560, y: 400 });
    ok(!!tool.op && m.previewing, `Mesh, ${cmd}: it has begun`);
    p.refuses(`Mesh, ${cmd}`, text, was);
    ok(p.T.name === 'meshedit' && !!p.host.drawn, `Mesh, ${cmd}: the mesh is still open and drawn`);
  }
  // another command, or Enter, puts the operation down without a typed value
  tool.command('select-all'); tool.command('grab', { x: 500, y: 400 }); tool.op.typed = 2e4 * KM; p.T.move({ x: 560, y: 400 });
  const n = p.host.msgs.length, e = thrown(() => tool.command('select-none'));
  ok(!e && p.host.msgs.length > n && p.said() === t(FAR) && !tool.op && !m.previewing && content(m) === was, `Mesh, another command in the middle of a move too far: refused, and the move is over (${e || p.said()})`);
});

// ── "3x" after a copy takes that copy back before it makes the array: refused, the copy is still there ──
part('an array', () => {
  const p = page((m) => cube(m)), m = p.model;
  p.host.sel = root(m);
  p.T.set('move'); p.click([0, 0, 0], { ctrl: true }); p.move([2, 0, 0]); p.T.value('4000km');
  ok(m.root.insts.size === 2, `a copy 4,000 km away is made (${m.root.insts.size} cubes)`);
  p.refuses('Array 3x', '3x');
  ok(m.root.insts.size === 2 && m.redoStack.length === 0 && root(m).some((s) => s.id === p.host.sel[0]?.id), `Array 3x: the copy is still there (${m.root.insts.size} cubes)`);
  p.T.value('2x');
  ok(m.root.insts.size === 3, `and 2x, which fits, makes its two copies (${m.root.insts.size} cubes)`);
});

// ── any command: a mesh, a placement, a number that is no number; a size that fits ──
part('commands and meshes', () => {
  const m = new Model(), said = [];
  m.lockNotice = (msg) => said.push(msg);
  const iid = m.change('Cube', (x) => cube(x));
  m.change('To mesh', (x) => x.toMesh(x.root, iid));
  const id = m.root.insts.get(iid).def, was = content(m), step = m.lastStep();
  const refused = (what, fn) => { const n = said.length, e = thrown(fn); ok(e === t(FAR) && said.length === n + 1 && content(m) === was && m.lastStep() === step, `${what} is refused once and changes nothing (${e || 'accepted'})`); };
  const pull = (z) => (mesh) => mesh.setPos(0, 0, 0, z);
  refused('a mesh corner pulled 20,000 km', () => m.meshEdit(id, 'Edit', pull(2e4 * KM)));
  refused('a cube of 20,000 km', () => m.change('Cube', (x) => cube(x, 2e4 * KM)));
  refused('a cube 20,000 km away', () => m.change('Cube', (x) => cube(x, 1, [2e4 * KM, 0, 0])));
  refused('a cube at no place', () => m.change('Cube', (x) => cube(x, 1, [NaN, 0, 0])));
  m.begin(); m.meshPreview(id, pull(2e4 * KM));
  refused('a mesh corner dragged 20,000 km', () => m.commit('Move'));
  ok(!m.previewing, 'and the drag is over');

  m.meshEdit(id, 'Edit', pull(2));
  const edit = m.lastStep(), pulled = content(m);
  ok(m.amendLast(edit, (x) => { const me = x.def(id).mesh; me.begin(); pull(2e4 * KM)(me); me.end(); }) === false && content(m) === pulled, 'a mesh edit done again with a size too large stays as it was');
  m.undo();
  ok(content(m) === was && !thrown(() => m.redo()) && content(m) === pulled, 'and Undo and Redo still work on it');

  const big = new Model(), states = [content(big)];
  for (const s of [9999 * KM, 1]) { big.change('Cube', (x) => cube(x, s)); states.push(content(big)); }
  ok(big.root.insts.size === 2, 'a cube of 9,999 km is made, and a small one beside it');
  undoRedo(big, states, 'a cube of 9,999 km');
  ok(!thrown(() => reopened(big)), 'and the file opens again');
});

// ── a file saved by 0.17 with shapes too large in it opens whole, and can be edited, undone, repaired and saved ──
part('a file saved by 0.17', () => {
  const old = new Model();
  old.units = 'mm';
  old.change('Shapes', (m) => { cube(m, 1, [0, 0, 0], 'Small'); cube(m, 1, [0, 0, 0], 'Large'); cube(m, 1, [5, 0, 0], 'Away'); m.toMesh(m.root, cube(m, 1, [9, 0, 0], 'Mesh')); });
  old.change('Lines', (m) => { addPolygon(m.root, SQUARE(3, [0, -5, 0])); addSpline(m.root, [[0, 5, 0], [1, 6, 0], [2, 5, 0]]); m.addGuidePoint([4, 4, 0]); m.addDim([0, -5, 0], [3, -5, 0], [0, -1, 0]); });
  const j = JSON.parse(old.snapshot()), def = (name) => j.defs.find((d) => d.name === name), K = 2e7;   // 1 m becomes 20,000 km
  for (const d of [def('Large'), j.defs.find((d) => d.id === 'root')]) { for (const v of d.verts) for (const i of [1, 2, 3]) v[i] *= K; for (const s of d.splines || []) s.pts = s.pts.map((p) => p.map((x) => x * K)); }
  j.defs.find((d) => d.id === 'root').insts.find((i) => i.def === def('Away').id).m[12] *= K;
  for (const g of j.guides) g.p = g.p.map((x) => x * K);
  for (const d of j.dims) { d.off = d.off.map((x) => x * K); for (const e of [d.a, d.b]) e.p = e.p.map((x) => x * K); }
  { const mesh = def('Mesh').mesh, a = new Float64Array(Uint8Array.from(atob(mesh.p), (c) => c.charCodeAt(0)).buffer).map((x) => x * K); mesh.p = btoa(String.fromCharCode(...new Uint8Array(a.buffer))); }

  const m = new Model(), e = thrown(() => m.load(structuredClone(j)));
  ok(!e, `the file opens${e ? ` (${e})` : ''}`);
  if (!e) {
    const whole = (k) => JSON.stringify(j[k]) === JSON.stringify(JSON.parse(m.snapshot())[k]);
    ok(['defs', 'guides', 'dims'].every(whole), `with everything in it (${['defs', 'guides', 'dims'].filter((k) => !whole(k)).join(', ') || 'shapes, curve, guide and dimension'})`);
    const named = (name) => [...m.root.insts].find(([, i]) => m.def(i.def).name === name), states = [content(m)];
    const did = (what, fn) => { const x = thrown(fn); states.push(content(m)); ok(!x, `${what}${x ? ` (${x})` : ''}`); };
    did('a small cube is added', () => m.change('Cube', (x) => cube(x)));
    did('the large one is moved', () => m.change('Move', (x) => transformSel(x.root, [{ t: 'i', id: named('Large')[0] }], translation([1, 0, 0]))));
    did('and dragged', () => { m.begin(); m.preview((x) => transformSel(x.root, [{ t: 'i', id: named('Large')[0] }], translation([0, 1, 0])), ['root']); m.commit('Move'); });
    did('and scaled down, with the small one', () => m.change('Scale', (x) => transformSel(x.root, [{ t: 'i', id: named('Large')[0] }], scaling(1e-6))));
    ok(thrown(() => m.change('Cube', (x) => cube(x, 2e4 * KM))) === t(FAR) && content(m) === states.at(-1), 'one more shape too large is still refused');
    did('the shapes that are too large are erased', () => m.change('Erase', (x) => { for (const n of ['Large', 'Away', 'Mesh']) x.root.insts.delete(named(n)[0]); for (const k of ['verts', 'edges', 'faces', 'splines']) x.root[k].clear(); x.root._ek.clear(); x.dims.clear(); x.guides.clear(); x.purge(); }));
    {
      const steps = m.undoStack.length;
      did('File, Revert puts the saved copy back, with the large shapes in it', () => m.change('Revert', (x) => x.restore(JSON.stringify(j))));
      ok(!!named('Large') && m.undoStack.length === steps + 1, 'which is one step');
      const shape = m.def(named('Large')[1].def);
      ok(thrown(() => m.change('Scale', () => { for (const v of shape.verts.values()) for (const i of [0, 1, 2]) v[i] *= 1e95; })) === t(FAR) && content(m) === states.at(-1), 'a large shape cannot grow past what a file can hold');
      m.undo(); states.pop();
    }
    ok(!/[\d.]e\+|\d{8}/.test(JSON.stringify(JSON.parse(m.snapshot()).defs.map((d) => [d.verts, d.insts.map((i) => i.m)]))), 'and no number that 0.17 could not read is left in the file');
    undoRedo(m, states, 'the opened file');
  }
});

// ── an Undo or Redo that cannot be carried out keeps its step ──
part('a failed Undo', () => {
  const m = new Model();
  m.change('Cube', (x) => cube(x));
  const full = content(m), restore = m.restore;
  for (const [go, back] of [['undo', 'undoStack'], ['redo', 'redoStack']]) {
    const was = content(m);
    m.restore = () => { throw new Error('cannot'); };
    ok(thrown(() => m[go]()) === 'cannot' && m[back].length === 1 && m.undoStack.length + m.redoStack.length === 1 && content(m) === was, `a failed ${go} uses up no step`);
    m.restore = restore;
    m[go]();
  }
  ok(content(m) === full, 'and works the next time');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
