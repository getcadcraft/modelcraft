#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-sketchpro.mjs — the Sketch Pro mode: its menu style (input-modelcraft.js: one ribbon of the drawing tools, the
 * single-letter keys) and the size typed just after an operation (tools.js, tools.sketchPro), with the mode off as before.
 *   node bin/test-modelcraft-sketchpro.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

const { STYLES, STYLE_ORDER, COMMANDS, keySetOf } = await import(path.join(APP, 'input-modelcraft.js'));
const { TOOL_KEYS, Tools } = await import(path.join(APP, 'tools.js'));
const { Model } = await import(path.join(APP, 'model.js'));
const { Camera } = await import(path.join(APP, 'camera.js'));
const { sceneOf } = await import(path.join(APP, 'infer.js'));

// ---- the style ----
const st = STYLES.sketchpro;
ok(STYLE_ORDER.includes('sketchpro') && st.layout === 'ribbon' && STYLE_ORDER[0] === 'modelcraft', 'a ribbon style; ModelCraft stays the start');
ok(keySetOf(st) === 'sketchup', 'it reads keys the push-pull way');
const main = st.tabs[0].panels.flatMap((p) => p.items.map((i) => i.id));
const want = ['modify.select', 'modify.erase', 'draw.line', 'draw.arc', 'draw.rect', 'draw.circle', 'draw.polygon', 'modify.push', 'modify.move', 'modify.rotate', 'modify.scale', 'modify.offset', 'modify.follow', 'modify.tape', 'modify.dim', 'modify.leader', 'modify.paint', 'camera.orbit', 'camera.pan', 'camera.zoom', 'camera.extents'];
ok(want.every((id) => main.includes(id)) && main.every((id) => COMMANDS.some((c) => c.id === id)), 'the first tab has every workflow tool', want.filter((id) => !main.includes(id)).join());
const keys = { l: 'line', r: 'rect', c: 'circle', a: 'arc', p: 'push', m: 'move', q: 'rotate', s: 'scale', f: 'offset', t: 'tape', b: 'paint', e: 'erase', o: 'orbit', h: 'pan', z: 'zoom', ' ': 'select' };
ok(Object.entries(keys).every(([k, v]) => TOOL_KEYS[k] === v), 'the single-letter tool keys');
ok(st.keys['organize.component'].includes('G') && st.keys['camera.extents'].includes('Shift+Z'), 'G makes a component, Shift+Z zooms extents');

// ---- sizes typed just after ----
function rig(on) {
  const model = new Model();
  model.units = 'm';
  const cam = new Camera();
  cam.setSize(1000, 800);
  cam.eye = [6, -14, 12]; cam.target = [2, 2, 0]; cam.clip(20);
  let cache = null, version = -1;
  const host = {
    model, cam, path: [], sel: [], units: 'm',
    scene() { if (version !== model.version) { cache = sceneOf(model); version = model.version; } return cache; },
    setSel(s) { host.sel = s; }, overlay() {}, tip() {}, vcb() {}, print() {}, changed() {},
    openContext(p) { host.path = p; }, closeContext() { host.path = host.path.slice(0, -1); },
  };
  const T = new Tools(host);
  T.sketchPro = on;
  T.collide = false;
  let time = 0;
  const xy = (p) => { const s = cam.project(p); return [s[0], s[1]]; };
  const double = (p) => { time += 1000; T.click(...xy(p), { time }); T.click(...xy(p), { time: time + 100 }); };
  return { model, host, T, double, click: (p) => T.click(...xy(p), { time: (time += 1000) }), move: (p) => { const [x, y] = xy(p); T.move({ x, y }); } };
}
const verts = (m) => [...m.root.verts.values()];
const size = (m, i) => Math.max(...verts(m).map((v) => v[i])) - Math.min(...verts(m).map((v) => v[i]));
function rectangle(on) {
  const r = rig(on);
  r.T.set('rect'); r.click([0, 0, 0]); r.move([4, 3, 0]); r.T.value('4m,3m');
  return r;
}
{
  const r = rectangle(true);
  const steps = r.model.undoStack.length;
  r.T.value('2m,1m');
  ok(near(size(r.model, 0), 2) && near(size(r.model, 1), 1) && r.model.root.faces.size === 1, 'rectangle: typed again, it is 2 x 1', size(r.model, 0) + ' x ' + size(r.model, 1));
  ok(r.model.undoStack.length === steps, 'and still one undo step');
  r.model.undo();
  ok(r.model.root.faces.size === 0, 'which takes the whole rectangle back');
}
{
  const r = rectangle(false);
  r.T.value('2m,1m');
  ok(near(size(r.model, 0), 4) && near(size(r.model, 1), 3), 'mode off: a size typed afterwards changes nothing');
}
{
  const r = rig(true);
  r.T.set('circle'); r.click([0, 0, 0]); r.move([2, 0, 0]); r.click([2, 0, 0]);
  r.T.value('3m');
  ok(near(size(r.model, 0), 6), 'circle: radius typed afterwards', String(size(r.model, 0)));
  r.T.value('8s');
  ok(verts(r.model).length === 8 && r.model.root.faces.size === 1, 'and the number of sides', String(verts(r.model).length));
}
{
  const r = rectangle(true);
  r.T.set('offset'); r.click([2, 1.5, 0]); r.move([2, 0.5, 0]); r.T.value('0.5');
  const inner = () => Math.min(...verts(r.model).map((v) => v[1]).filter((y) => y > 1e-6));
  ok(near(inner(), 0.5), 'offset 0.5 inward', String(inner()));
  r.T.value('1');
  ok(near(inner(), 1) && r.model.root.faces.size === 2, 'offset: distance typed afterwards', String(inner()));
}
{
  const r = rectangle(true);
  r.host.setSel([...r.model.root.faces.keys()].map((id) => ({ t: 'f', id })).concat([...r.model.root.edges.keys()].map((id) => ({ t: 'e', id }))));
  r.T.set('move'); r.click([0, 0, 0]); r.move([1, 0, 0]); r.click([1, 0, 0]);
  r.T.value('5');
  const x = Math.min(...verts(r.model).map((v) => v[0]));
  ok(near(x, 5), 'move: distance typed afterwards, same direction', String(x));
  r.T.set('rotate'); r.click([5, 0, 0]); r.click([9, 0, 0]); r.move([5, 4, 0]); r.click([5, 4, 0]);
  r.T.value('180');
  const far = Math.min(...verts(r.model).map((v) => v[0]));
  ok(near(far, 1), 'rotate: angle typed afterwards, same center', String(far));
  r.model.undo();
  ok(near(Math.min(...verts(r.model).map((v) => v[0])), 5), 'one undo takes the whole turn back');
}

// ---- double-click repeats the last push, also after another tool ----
for (const on of [true, false]) {
  const r = rectangle(on);
  r.T.set('rect'); r.click([6, 0, 0]); r.move([8, 2, 0]); r.T.value('2m,2m');
  r.T.set('push'); r.click([2, 1.5, 0]); r.T.value('1');
  r.T.set('select'); r.T.set('push');
  r.double([7, 1, 0]);
  const raised = () => verts(r.model).filter((v) => v[0] > 5 && v[2] > 0.5);
  if (!on) { ok(raised().length === 0, 'mode off: another tool in between forgets the distance, as before'); r.T.tool.cancel(); continue; }
  ok(raised().length === 4 && raised().every((v) => near(v[2], 1)), 'double-click repeats 1 m after another tool', String(raised().length));
  r.T.value('2');
  ok(raised().length === 4 && raised().every((v) => near(v[2], 2)), 'and a distance typed next changes the repeated push', raised().map((v) => v[2]).join());
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
