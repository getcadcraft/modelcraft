#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-boolean.mjs — Union, Subtract and Intersect keep the first object and every solid tool keeps paint (MW.1741,
 * modelcraft/dev/solids.js, solid-paint.js, group-bool.js). The first part needs no library; the rest runs the solid tools and the
 * Boolean modifier through manifold-3d and is skipped with a note when it has not been fetched.
 *   node bin/test-modelcraft-boolean.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
/** One part of the suite: a crash in it (a module or a function that is not there) is one failure, not the end of the run. */
async function part(name, fn) {
  if (VERBOSE) console.log('\n== ' + name);
  try { await fn(); } catch (e) { fail++; console.log('  FAIL  ' + name + ' stopped: ' + (e.message || e).split('\n')[0]); }
}

const I18N = await load('i18n.js');
const LANG = path.join(APP, 'lang/en.json');
if (fs.existsSync(LANG)) I18N.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(LANG, 'utf8')) });
const M = await load('model.js');
const V = await load('vec.js');
const S = await load('solids.js');

const RED = '#c0392b', GREEN = '#2e9d57', BLUE = '#2b5fbd';
/** A box lo..hi as a group (or component) in the open context `at`; → its placement id. */
function box(model, lo, hi, kind = 'group', at = []) {
  return model.change('box', (m) => {
    const d = m.context(at).def, faces = new Set(d.faces.keys()), edges = new Set(d.edges.keys());
    M.addPolygon(d, [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], lo[2]]], [0, 0, 1]);
    M.pushPull(d, [...d.faces.keys()].find((k) => !faces.has(k)), hi[2] - lo[2]);
    return m.makeGroup(d, [...[...d.faces.keys()].filter((k) => !faces.has(k)).map((id) => ({ t: 'f', id })), ...[...d.edges.keys()].filter((k) => !edges.has(k)).map((id) => ({ t: 'e', id }))], kind);
  });
}
/** The faces of definition d looking along n, at dot(point, n) = at. */
const facing = (d, n, at = null) => [...d.faces.values()].filter((f) => {
  const fn = M.faceNormal(d, f);
  return V.dot(fn, n) > 1 - 1e-6 && (at === null || near(V.dot(d.verts.get(f.loops[0][0]), n), at, 1e-5));
});
const colors = (faces) => [...new Set(faces.map((f) => f.color || ''))].sort().join();
const defOf = (model, iid, d = model.root) => model.def(d.insts.get(iid).def);
const paintTop = (model, iid, color) => model.change('paint', (m) => { for (const f of facing(defOf(m, iid), [0, 0, 1])) f.color = color; });
const paintAll = (model, iid, color) => model.change('paint', (m) => { m.root.insts.get(iid).color = color; });
const volumeOf = (model, d) => M.solidInfo(d).volume;

await part('paint carried with its points', async () => {
  const P = await load('solid-paint.js');
  const c = M.imagePaint('a1', [2, 0, 0, 0.25], [0, 3, 0, 0.5], '#808080');
  const T = V.mmul(V.translation([5, -2, 1]), V.rotation([0, 0, 1], 0.7));
  const moved = P.movePaint(c, T), p = [0.3, 0.4, 0];
  const a = M.imageUV(c, p), b = M.imageUV(moved, V.apply(T, p));
  ok(near(a[0], b[0], 1e-5) && near(a[1], b[1], 1e-5), 'a picture stays where it was on the face after the points move', a + ' / ' + b);
  ok(P.movePaint(c, V.ident()) === c && P.movePaint(RED, T) === RED, 'an unmoved picture and a plain colour are left as they are');
  const model = new M.Model();
  const inner = box(model, [0, 0, 0], [1, 1, 1]);
  const outer = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: inner }], 'group'));
  paintAll(model, outer, RED);
  model.change('paint', (m) => { const d = defOf(m, outer); facing(defOf(m, [...d.insts.keys()][0], d), [0, 0, 1])[0].color = BLUE; });
  const inst = model.root.insts.get(outer), solids = P.solidBodies(model, model.def(inst.def), inst.m, inst.color);
  ok(solids.length === 1 && solids[0].tris.length === 12, 'the solid inside a group is listed on its own');
  ok(solids[0].paint.filter((x) => x === BLUE).length === 2 && solids[0].paint.filter((x) => x === RED).length === 10, "a face's own paint wins, else the placement's shows");
});

await part('one face for each paint on a flat side', async () => {
  const model = new M.Model();
  const tri = [[[0, 0, 0], [1, 0, 0], [1, 1, 0]], [[0, 0, 0], [1, 1, 0], [0, 1, 0]]];
  const two = tri.slice(); two.paint = [RED, BLUE];
  const same = tri.slice(); same.paint = [RED, RED];
  const a = model.change('a', (m) => S.painted(m, two, 'a')), b = model.change('b', (m) => S.painted(m, same, 'b'));
  ok(a.faces.size === 2 && colors([...a.faces.values()]) === [BLUE, RED].sort().join(), 'two paints on one plane stay two faces');
  ok([...a.edges.values()].every((e) => !e.soft), 'with a hard edge between them');
  ok(b.faces.size === 1 && colors([...b.faces.values()]) === RED, 'one paint: one face');
  const c = model.change('c', (m) => S.painted(m, same, 'c', RED));
  ok(c.faces.size === 1 && colors([...c.faces.values()]) === '', "a face with the placement's own paint is left to the placement");
});

await part('a shape rewritten keeps the numbers of the corners that stay', async () => {
  const model = new M.Model();
  const iid = box(model, [0, 0, 0], [1, 1, 1]);
  const def = defOf(model, iid), before = new Map([...def.verts].map(([id, p]) => [p.join(), id])), next = def.next;
  const shapeModel = new M.Model(), longer = defOf(shapeModel, box(shapeModel, [0, 0, 0], [2, 1, 1]));
  S.rewrite(def, longer, V.ident(), V.ident());
  const after = new Map([...def.verts].map(([id, p]) => [p.join(), id]));
  ok([...after].filter(([k]) => before.has(k)).length === 4 && [...after].every(([k, id]) => (before.has(k) ? before.get(k) === id : id >= next)), 'four corners stay with their numbers, the four new ones get numbers never used');
  ok(def.faces.size === 6 && near(volumeOf(model, def), 2), 'the shape is the new one');
});

await part('a solid made into a mesh keeps unpainted faces unpainted', async () => {
  const model = new M.Model();
  const iid = box(model, [0, 0, 0], [1, 1, 1]);
  paintTop(model, iid, RED);
  const { mesh } = M.meshFromGeometry(defOf(model, iid));
  const shown = Array.from({ length: mesh.nf }, (_, f) => mesh.facePaint(f));
  ok(shown.filter((c) => c === RED).length === 1 && shown.filter((c) => !c).length === 5, 'one painted face of six', shown.join());
});

const WASM = path.join(ROOT, 'public_html/assets/vendor/manifold-3d/current/manifold.js');
if (!fs.existsSync(WASM)) console.log('note  manifold-3d has not been fetched: the solid tools and the Boolean modifier are not run');
else {
  const MF = await S.manifold(() => import(pathToFileURL(WASM).href));
  const op = (model, name, keep, cut) => S.solidOp(MF, model, [], name, keep, cut);
  /** A = [0,2]³ (top red), B = [1,3]³ (all green by its placement). */
  const pair = (kind = 'group') => {
    const model = new M.Model();
    const a = box(model, [0, 0, 0], [2, 2, 2], kind), b = box(model, [1, 1, 1], [3, 3, 3], kind);
    paintTop(model, a, RED); paintAll(model, b, GREEN);
    return { model, a, b };
  };

  await part('Union keeps the first object', async () => {
    const { model, a, b } = pair();
    model.change('dress', (m) => {
      const i = m.root.insts.get(a);
      i.name = 'Base'; i.tag = 'Walls'; m.addTag('Walls'); i.userText = [{ key: 'mark', value: 'A1' }]; i.ifcClass = 'wall'; i.pins = ['x'];
      m.objectSets = [{ id: 'S1', name: 'mine', items: [[a]] }];
    });
    const id = model.root.insts.get(a).def, defName = model.def(id).name;
    const corner = [...model.def(id).verts].find(([, p]) => V.dist(V.apply(model.root.insts.get(a).m, p), [0, 0, 0]) < 1e-9)[0];
    model.change('dim', (m) => m.addDim([0, 0, 0], [2, 0, 0], [0, -1, 0]));
    const keepM = model.root.insts.get(a).m.join(), steps = model.undoStack.length;
    const r = op(model, 'union', [a, b], []);
    const i = model.root.insts.get(a), d = model.def(i.def);
    ok(r.iid === a && model.root.insts.size === 1 && i.def === id && d.name === defName && i.m.join() === keepM, 'the same placement, definition, name and place');
    ok(i.name === 'Base' && i.tag === 'Walls' && i.userText[0].value === 'A1' && i.ifcClass === 'wall' && i.pins.join() === 'x', 'its name, tag, user text, building class and pins stay');
    ok(model.objectSets[0].items[0].join() === String(a), 'its place in an object set stays');
    ok(d.verts.has(corner) && [...model.dims.values()][0].a.v === corner && V.dist(model.endAt([...model.dims.values()][0].a), [0, 0, 0]) < 1e-6, 'a dimension stays on its corner');
    ok(near(r.volume, 15) && r.closed, '15 m³, closed', String(r.volume));
    ok(colors(facing(d, [0, 0, 1], 2)) === RED && colors(facing(d, [0, 0, 1], 3)) === GREEN && colors(facing(d, [1, 0, 0], 3)) === GREEN && colors(facing(d, [-1, 0, 0], 0)) === '', 'faces keep the paint of the solid they came from');
    ok(model.undoStack.length === steps + 1, 'one undo step');
    model.undo();
    ok(model.root.insts.size === 2 && model.def(model.root.insts.get(a).def).faces.size === 6, 'undo brings both back');
    model.redo();
    ok(model.root.insts.size === 1 && near(volumeOf(model, defOf(model, a)), 15), 'redo');
    const file = JSON.parse(JSON.stringify(model.toJSON())), again = new M.Model(); again.load(file);
    ok(colors(facing(defOf(again, a), [0, 0, 1], 3)) === GREEN, 'the paint is saved with the file');
  });

  await part('Subtract: cut faces take the cutter\'s paint', async () => {
    const { model, a, b } = pair();
    const r = op(model, 'subtract', [a], [b]);
    const d = defOf(model, a);
    ok(r.iid === a && near(r.volume, 7) && r.missed === 0 && d.faces.size === 9, 'the notched block, 7 m³, nine faces', r.volume + ' ' + d.faces.size);
    ok(colors(facing(d, [1, 0, 0], 1)) === GREEN && colors(facing(d, [0, 1, 0], 1)) === GREEN && colors(facing(d, [0, 0, 1], 1)) === GREEN, 'the three faces of the notch are green');
    ok(colors(facing(d, [0, 0, 1], 2)) === RED && colors(facing(d, [1, 0, 0], 2)) === '', "the block's own faces keep its paint");
  });

  await part('several cutters at once, and one that touches nothing', async () => {
    const model = new M.Model();
    const slab = box(model, [0, 0, 0], [6, 2, 1]);
    const p = box(model, [1, 0.5, -1], [2, 1.5, 2]), q = box(model, [3, 0.25, -1], [4, 1.25, 2]), far = box(model, [20, 0, 0], [21, 1, 1]);
    paintAll(model, p, GREEN); paintAll(model, q, BLUE);
    const r = op(model, 'subtract', [slab], [p, q, far]);
    ok(r.iid === slab && near(r.volume, 10) && r.missed === 1, 'two holes cut, one cutter missed', r.volume + ' ' + r.missed);
    ok(model.root.insts.size === 2 && model.root.insts.has(far), 'the cutter that touched nothing is left where it is');
    const d = defOf(model, slab);
    ok(colors(facing(d, [1, 0, 0], 1)) === GREEN && colors(facing(d, [1, 0, 0], 3)) === BLUE, 'each hole has the paint of the solid that cut it');
    let msg = '';
    try { op(model, 'subtract', [slab], [far]); } catch (e) { msg = e.message; }
    ok(/do not overlap/.test(msg) && model.root.insts.size === 2, 'when nothing touches: refused, nothing changes', msg + ' ' + model.root.insts.size);
  });

  await part('a group of solids is one cutter', async () => {
    const model = new M.Model();
    const slab = box(model, [0, 0, 0], [6, 2, 1]);
    const p = box(model, [1, 0.5, -1], [2.5, 1.5, 2]), q = box(model, [2, 0.5, -1], [3, 1.5, 2]);   // they overlap each other
    paintAll(model, q, BLUE);
    const g = model.change('group', (m) => { const id = m.makeGroup(m.root, [{ t: 'i', id: p }, { t: 'i', id: q }], 'group'); m.root.insts.get(id).color = GREEN; return id; });
    const r = op(model, 'subtract', [slab], [g]);
    const d = defOf(model, slab);
    ok(near(r.volume, 10) && r.closed && model.root.insts.size === 1, 'the group cut its whole outline: 10 m³ left', String(r.volume));
    ok(colors(facing(d, [1, 0, 0], 1)) === GREEN && colors(facing(d, [-1, 0, 0], -3)) === BLUE, 'and each cut face has its own solid\'s paint, else the group\'s');
    const m2 = new M.Model(), s = box(m2, [0, 0, 0], [2, 2, 2]), t = box(m2, [1, 0, 0], [3, 2, 2]), u = box(m2, [1.5, 0, 0], [4, 2, 2]);
    const g2 = m2.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: t }, { t: 'i', id: u }], 'group'));
    const r2 = op(m2, 'intersect', [s, g2], []);
    ok(r2.iid === s && near(r2.volume, 4), 'Intersect with a group: the part shared with its union, on the first object', String(r2.volume));
  });

  await part('the same paint leaves no seam; on faces that lie on each other the first paint stays', async () => {
    const model = new M.Model();
    const a = box(model, [0, 0, 0], [1, 1, 1]), b = box(model, [1, 0, 0], [2, 1, 1]);
    paintAll(model, a, RED); paintAll(model, b, RED);
    op(model, 'union', [a, b], []);
    ok(defOf(model, a).faces.size === 6 && colors([...defOf(model, a).faces.values()]) === '', 'two red boxes side by side: one red block of six faces');
    const m2 = new M.Model(), c = box(m2, [0, 0, 0], [1, 1, 1]), e = box(m2, [1, 0, 0], [2, 1, 1]);
    paintAll(m2, e, BLUE);
    op(m2, 'union', [c, e], []);
    ok(defOf(m2, c).faces.size === 10, 'a blue box beside an unpainted one: the four long sides are two faces each', String(defOf(m2, c).faces.size));
    for (const [x, y] of [[RED, BLUE], [BLUE, RED]]) {
      const m3 = new M.Model(), p = box(m3, [0, 0, 0], [2, 2, 2]), q = box(m3, [1, 1, 0], [3, 3, 2]), w = box(m3, [0.5, 1.5, 0], [1.5, 2.5, 2]);
      paintAll(m3, p, x); paintAll(m3, q, y); paintAll(m3, w, GREEN);
      op(m3, 'union', [p, q, w], []);
      const d = defOf(m3, p), at = m3.root.insts.get(p).m, wrong = [];
      for (const f of facing(d, [0, 0, 1])) for (const tri of M.faceTris(d, f)) {
        const c = [0, 1].map((k) => tri.reduce((n, v) => n + V.apply(at, d.verts.get(v))[k], 0) / 3);
        const inside = (lo, hi) => c.every((x, k) => x > lo[k] && x < hi[k]);
        const want = inside([0, 0], [2, 2]) ? '' : inside([1, 1], [3, 3]) ? y : GREEN;
        if ((f.color || '') !== want) wrong.push(c.map((x) => x.toFixed(2)).join() + ' ' + f.color);
      }
      ok(!wrong.length, "where tops overlap, the first solid's paint shows, then the second's", wrong.join('; '));
    }
  });

  await part('a component placed twice: only the picked one changes', async () => {
    const { model, a, b } = pair('component');
    const id = model.root.insts.get(a).def, name = model.def(id).name;
    const other = model.change('copy', (m) => m.place(m.root, id, V.translation([10, 0, 0])));
    op(model, 'subtract', [a], [b]);
    const i = model.root.insts.get(a), o = model.root.insts.get(other);
    ok(o.def === id && near(volumeOf(model, model.def(id)), 8), 'the other copy is as it was');
    ok(i.def !== id && model.def(i.def).kind === 'component' && model.def(i.def).name !== name && near(volumeOf(model, model.def(i.def)), 7), 'the picked one is a component of its own now');
  });

  await part('a shared mesh cut apart keeps its fur', async () => {
    const { model, a, b } = pair();
    model.change('mesh', (m) => m.toMesh(m.root, a));
    const id = model.root.insts.get(a).def;
    model.change('dress', (m) => { m.def(id).fur = { length: 0.1 }; m.place(m.root, id, V.translation([10, 0, 0])); });
    op(model, 'subtract', [a], [b]);
    const made = model.def(model.root.insts.get(a).def);
    ok(made.id !== id && made.kind === 'mesh' && made.fur?.length === 0.1 && model.def(id).fur.length === 0.1, 'its own mesh now, with the fur, and the other copy keeps its own', JSON.stringify([made.id !== id, made.fur]));
  });

  await part('a scaled placement, a mirrored one and a locked folder', async () => {
    const model = new M.Model();
    const a = box(model, [0, 0, 0], [2, 2, 2]), b = box(model, [1, 1, 1], [3, 3, 3]);
    model.change('scale', (m) => { const i = m.root.insts.get(a); i.m = V.mmul(i.m, [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); });   // x now 0..4
    const r = op(model, 'subtract', [a], [b]);
    const grown = model.root.insts.get(a);
    ok(near(r.volume, 14) && r.iid === a && M.solidInfo(defOf(model, a)).closed && near(V.det3(grown.m), 2) && near(volumeOf(model, defOf(model, a)), 7), 'scaled: 16 − 2 = 14 m³ on the same object, which keeps its scale', String(r.volume));
    const m2 = new M.Model(), c = box(m2, [0, 0, 0], [2, 2, 2]), e = box(m2, [-1, 1, 1], [1, 3, 3]);
    m2.change('mirror', (m) => { const i = m.root.insts.get(c); i.m = V.mmul([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, 0, 0, 1], i.m); });
    const r2 = op(m2, 'subtract', [c], [e]), i2 = m2.root.insts.get(c);
    ok(near(r2.volume, 7) && V.det3(i2.m) < 0 && M.solidInfo(m2.def(i2.def)).volume > 0, 'mirrored: the placement stays mirrored and the faces point outwards', String(r2.volume));
    const m3 = new M.Model(), f = box(m3, [0, 0, 0], [2, 2, 2]), g = box(m3, [1, 1, 1], [3, 3, 3]);
    m3.change('lock', (m) => { const folder = m.addFolder('Fixed'); m.setFolder(m.root, [f], folder.id ?? folder); m.folder(folder.id ?? folder).locked = true; });
    let msg = '';
    try { op(m3, 'union', [f, g], []); } catch (err) { msg = err.message; }
    ok(/Fixed/.test(msg) && m3.root.insts.size === 2 && near(volumeOf(m3, defOf(m3, f)), 8), 'an object in a locked folder is not rewritten', msg);
  });

  await part('Trim, Split and Outer shell keep paint', async () => {
    const T = pair();
    op(T.model, 'trim', [T.a], [T.b]);
    const trimmed = [...T.model.root.insts.keys()].find((k) => k !== T.b);
    const d = defOf(T.model, trimmed);
    ok([...d.faces.values()].filter((f) => f.color === GREEN).length === 3 && [...d.faces.values()].filter((f) => f.color === RED).length === 1, 'Trim: three green cut faces, the red top stays');
    const P = pair();
    const r = op(P.model, 'split', [P.a, P.b], []);
    ok(r.iids.length === 3, 'Split: three pieces');
    const green = (iid) => [...defOf(P.model, iid).faces.values()].filter((f) => (f.color || P.model.root.insts.get(iid).color) === GREEN).length;
    const reds = [...defOf(P.model, r.iids[1]).faces.values()].filter((f) => f.color === RED).length;
    ok(green(r.iids[0]) === 3 && green(r.iids[1]) === 8 && reds === 1 && green(r.iids[2]) === 3, 'Split: each piece shows the paint of the solid each face came from', r.iids.map(green).join());
    const H = pair();
    const s = op(H.model, 'shell', [H.a, H.b], []);
    const sd = defOf(H.model, s.iid);
    ok(colors(facing(sd, [0, 0, 1], sd.verts.size ? Math.max(...[...sd.verts.values()].map((p) => p[2])) : 0)) === GREEN, 'Outer shell: the second solid\'s faces keep its paint');
  });

  await part('round sides stay smooth with two paints', async () => {
    const model = new M.Model();
    const block = box(model, [0, 0, 0], [4, 4, 1]);
    const drill = model.change('cyl', (m) => {
      M.addPolygon(m.root, M.ngonPts([2, 2, -0.5], [0, 0, 1], [1, 0, 0], 1, 24), [0, 0, 1]);
      M.pushPull(m.root, [...m.root.faces.keys()][0], 2);
      return m.makeGroup(m.root, [...[...m.root.faces.keys()].map((id) => ({ t: 'f', id })), ...[...m.root.edges.keys()].map((id) => ({ t: 'e', id }))], 'group');
    });
    model.change('paint', (m) => { for (const f of defOf(m, drill).faces.values()) { const n = M.faceNormal(defOf(m, drill), f); if (Math.abs(n[2]) < 0.5) f.color = n[0] > 0 ? GREEN : BLUE; } });
    op(model, 'subtract', [block], [drill]);
    const d = defOf(model, block), wall = [...d.faces].filter(([, f]) => Math.abs(M.faceNormal(d, f)[2]) < 0.5 && f.color);
    ok(wall.some(([, f]) => f.color === GREEN) && wall.some(([, f]) => f.color === BLUE), 'the hole has both paints of the drill');
    const inner = [...d.edges.values()].filter((e) => { const a = d.verts.get(e.a), b = d.verts.get(e.b); return Math.abs(a[2] - b[2]) > 0.5 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6 && near(Math.hypot(a[0] + model.root.insts.get(block).m[12] - 2, a[1] + model.root.insts.get(block).m[13] - 2), 1, 1e-3); });
    ok(inner.length === 24 && inner.every((e) => e.soft), 'all 24 edges up the hole stay soft', inner.length + ' ' + inner.filter((e) => e.soft).length);
  });

  await part('a mesh object stays a mesh', async () => {
    const { model, a, b } = pair();
    model.change('mesh', (m) => m.toMesh(m.root, a));
    const r = op(model, 'subtract', [a], [b]), d = defOf(model, a);
    ok(r.iid === a && d.kind === 'mesh' && near(r.volume, 7), 'the same object, still a mesh, 7 m³', d.kind + ' ' + r.volume);
    const areas = {};
    for (const f of d.faces.values()) for (const t of M.faceTris(d, f)) {
      const [p, q, s] = t.map((v) => d.verts.get(v)), k = f.color || '-';
      areas[k] = Math.round(((areas[k] || 0) + V.len(V.cross(V.sub(q, p), V.sub(s, p))) / 2) * 100) / 100;
    }
    ok(areas[GREEN] === 3 && areas[RED] === 3 && areas['-'] === 18, "with its paint and the cutter's", JSON.stringify(areas));
    model.undo();
    ok(model.root.insts.size === 2 && defOf(model, a).kind === 'mesh' && near(volumeOf(model, defOf(model, a)), 8), 'undo');
    // a dimension holds a mesh corner by its number, and the corners are numbered anew
    model.change('dim', (m) => m.addDim([0, 0, 0], [2, 0, 0], [0, -1, 0]));
    op(model, 'subtract', [a], [b]);
    const dim = [...model.dims.values()][0];
    ok(dim.a.path?.join() === String(a) && dim.b.path?.join() === String(a) && V.dist(model.endAt(dim.a), [0, 0, 0]) < 1e-6 && V.dist(model.endAt(dim.b), [2, 0, 0]) < 1e-6, 'a dimension on the mesh stays on its corners');
  });

  await part('a window opening in the object still follows its window', async () => {
    const model = new M.Model();
    const wall = box(model, [0, 0, 0], [6, 0.3, 3]), more = box(model, [6, 0, 0], [7, 0.3, 3]);
    paintAll(model, more, BLUE);
    const win = box(model, [0, 0, 0], [1, 0.1, 1], 'component');
    model.change('window', (m) => { const i = m.root.insts.get(win); m.def(i.def).stands = { on: 'upright', back: 'y', cut: 'back' }; i.m = V.mmul(V.translation([2, 0.3, 1]), i.m); });
    const holes = () => [...defOf(model, wall).faces.values()].filter((f) => f.loops.length > 1).map((f) => Math.min(...f.loops[1].map((v) => defOf(model, wall).verts.get(v)[0])));
    ok(holes().length === 2 && defOf(model, wall).cuts?.length === 1, 'the window cuts its opening', JSON.stringify(holes()));
    op(model, 'union', [wall, more], []);
    ok(holes().length === 2 && defOf(model, wall).cuts?.length === 1, 'after Union the opening is still the window\'s', JSON.stringify([holes(), defOf(model, wall).cuts?.length]));
    model.change('move', (m) => { const i = m.root.insts.get(win); i.m = V.mmul(V.translation([2, 0, 0]), i.m); });
    ok(holes().length === 2 && holes().every((x) => near(x, 4, 1e-5)) && near(volumeOf(model, defOf(model, wall)), 6.3 - 0.3), 'and it moves with the window', JSON.stringify([holes(), volumeOf(model, defOf(model, wall))]));
  });

  await part('the Boolean modifier keeps paint', async () => {
    const GB = await load('group-bool.js'), G = await load('group-mods.js'), MD = await load('mesh/modifiers.js');
    GB.useManifold(MF);
    M.setMeshHooks({ clean: MD.cleanMods, cleanGroup: G.cleanGroup, refreshGroups: GB.refresh, prepareGroups: GB.prepare, cutters: GB.cutterIds });
    const { model, a, b } = pair('component');
    const src = model.root.insts.get(a).def, cutter = model.root.insts.get(b).def;
    const id = model.change('stack', (m) => { const out = G.modifierDef(m, m.def(src), [{ type: 'boolean', on: true, params: { op: 'difference', target: cutter } }]); m.root.insts.get(a).def = out.id; return out.id; });
    const d = () => model.def(id);
    ok(near(volumeOf(model, d()), 7), '7 m³', String(volumeOf(model, d())));
    ok(colors(facing(d(), [1, 0, 0], 1)) === GREEN && colors(facing(d(), [0, 0, 1], 1)) === GREEN && colors(facing(d(), [0, 0, 1], 2)) === RED, 'cut faces take the cutter\'s paint, the source keeps its own');
    paintAll(model, b, BLUE);
    ok(colors(facing(d(), [1, 0, 0], 1)) === BLUE, 'painting the cutter works the cut out again');
    model.change('array', (m) => { const ops = structuredClone(d().mods.ops); ops.push({ type: 'array', on: true, params: { count: 2, offset: [5, 0, 0] } }); G.setModifiers(m, m.def(id), ops); });
    const notches = facing(d(), [1, 0, 0]).filter((f) => f.color === BLUE);
    ok(near(volumeOf(model, d()), 14) && notches.length === 2, 'copies below the Boolean are painted alike', volumeOf(model, d()) + ' ' + notches.length);
  });

  await part('the Boolean modifier on a mesh keeps paint', async () => {
    const MD = await load('mesh/modifiers.js'), E = await load('mesh/mod-eval.js');
    const run = (kind, op) => {
      const { model, a, b } = pair();
      let cutter = model.root.insts.get(b).def;
      if (kind === 'group') {
        const g = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: b }], 'group'));
        cutter = model.root.insts.get(g).def;
      }
      model.change('mesh', (m) => m.toMesh(m.root, a));
      const def = defOf(model, a), mods = MD.cleanMods([{ type: 'boolean', on: true, view: true, params: { op, target: cutter } }]);
      const refs = new Map([[0, E.resolveRef(model, { id: def.id }, MD.refsOf(mods)[0])]]);
      return MD.evaluate(def.mesh, mods, { refs, manifold: MF });
    };
    const shows = (mesh) => {
      const T = mesh.triangulate(), area = {}, P = (v) => [mesh.P[3 * v], mesh.P[3 * v + 1], mesh.P[3 * v + 2]];
      for (let i = 0; i < T.n; i++) {
        const [p, q, r] = [0, 1, 2].map((k) => P(mesh.hV[T.tri[3 * i + k]])), c = mesh.facePaint(T.face[i]) || '-';
        area[c] = (area[c] || 0) + V.len(V.cross(V.sub(q, p), V.sub(r, p))) / 2;
      }
      return Object.fromEntries(Object.entries(area).map(([k, v]) => [k, Math.round(v * 100) / 100]));
    };
    const d = run('solid', 'difference'), a1 = shows(d.mesh);
    ok(!d.notes.length && a1[GREEN] === 3 && a1[RED] === 3 && a1['-'] === 18, 'difference: 3 m² of green cut faces, the 3 m² left of the red top stay red', JSON.stringify([a1, d.notes]));
    const g = run('group', 'difference'), a2 = shows(g.mesh);
    ok(!g.notes.length && a2[GREEN] === 3, 'a group as the cutter', JSON.stringify([a2, g.notes]));
    const u = shows(run('solid', 'union').mesh);
    ok(u[GREEN] === 21 && u[RED] === 3 && u['-'] === 18, 'union: each side keeps its own', JSON.stringify(u));
  });

  // the other tools of the Solids menu work out their triangles themselves (info-ui.js puts them in): the paint goes along
  const P = await load('solid-paint.js').catch(() => ({})), PS = await load('print-solid.js');
  const areas = (d) => {
    const out = {};
    for (const f of d.faces.values()) for (const [a, b, c] of M.faceTris(d, f).map((t) => t.map((v) => d.verts.get(v)))) out[f.color || '-'] = (out[f.color || '-'] || 0) + V.len(V.cross(V.sub(b, a), V.sub(c, a))) / 2;
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v * 1e4) / 1e4]));
  };
  const bodiesOf = (model, iid) => P.solidBodies(model, defOf(model, iid), model.root.insts.get(iid).m);
  const trisOfPick = (model, iid) => PS.placementTris(model, model.root, iid);
  const made = (model, tris, paint) => model.change('tool', (m) => PS.solidFromTris(m, tris, 'made', { paint }).def);
  /** A bar [0,4]×[0,2]×[0,1] whose top is red up to x = 2 and blue from there. */
  const bar = () => {
    const model = new M.Model();
    const a = box(model, [0, 0, 0], [2, 2, 1]), b = box(model, [2, 0, 0], [4, 2, 1]);
    paintTop(model, a, RED); paintTop(model, b, BLUE);
    op(model, 'union', [a, b], []);
    return { model, a };
  };

  await part('Punch', async () => {
    const PU = await load('punch-solid.js');
    const { model, a } = bar();
    const p = box(model, [1, 0.5, 2], [3, 1.5, 3]);
    paintAll(model, p, GREEN);
    const r = PU.punchThrough(MF, trisOfPick(model, p), trisOfPick(model, a));
    const walls = P.onePaint(P.solidBodies(model, defOf(model, p), model.root.insts.get(p).m, GREEN));
    const d = made(model, r.tris, P.carryPaint(r.tris, bodiesOf(model, a), { other: walls })), got = areas(d);
    ok(walls === GREEN && got[GREEN] === 6 && got[RED] === 3 && got[BLUE] === 3, 'a hole across two paints: each keeps its own side, the wall takes the punch\'s', JSON.stringify(got));
    const plain = areas(made(model, r.tris, P.carryPaint(r.tris, bodiesOf(model, a), { other: null })));
    ok(plain[RED] === 3 && !plain[GREEN] && plain['-'] === 24, 'an unpainted punch leaves an unpainted wall', JSON.stringify(plain));
    // a top tiled in several paints: manifold keeps the edges between them, and one flat side then cannot be merged in one go
    const tiles = [BLUE, RED, null, null, BLUE, null, GREEN, GREEN, GREEN, GREEN, GREEN, BLUE], x = (i) => i / 3, tiled = new M.Model(), faces = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) faces.push({ loops: [[[x(i), j, 0.3], [x(i + 1), j, 0.3], [x(i + 1), j + 1, 0.3], [x(i), j + 1, 0.3]]], color: tiles[2 * i + j] || undefined });
    const across = Array.from({ length: 7 }, (_, i) => x(i));
    faces.push([...across.map((a) => [a, 0, 0]), [2, 1, 0], ...across.slice().reverse().map((a) => [a, 2, 0]), [0, 1, 0]].reverse());
    for (let i = 0; i < 6; i++) faces.push([[x(i), 0, 0], [x(i + 1), 0, 0], [x(i + 1), 0, 0.3], [x(i), 0, 0.3]], [[x(i + 1), 2, 0], [x(i), 2, 0], [x(i), 2, 0.3], [x(i + 1), 2, 0.3]]);
    for (let j = 0; j < 2; j++) faces.push([[2, j, 0], [2, j + 1, 0], [2, j + 1, 0.3], [2, j, 0.3]], [[0, j + 1, 0], [0, j, 0], [0, j, 0.3], [0, j + 1, 0.3]]);
    const slab = tiled.change('slab', (m) => m.place(m.root, M.meshDef(m, faces, 'Slab', 'group').id, V.ident()));
    const hex = tiled.change('hex', (m) => {
      const d = m.root, had = new Set(d.faces.keys()), edges = new Set(d.edges.keys());
      M.addPolygon(d, Array.from({ length: 6 }, (_, i) => [0.65 + 0.6 * Math.cos(i * Math.PI / 3), 0.2 + 0.6 * Math.sin(i * Math.PI / 3), -0.5]), [0, 0, 1]);
      M.pushPull(d, [...d.faces.keys()].find((k) => !had.has(k)), 2);
      return m.makeGroup(d, [...[...d.faces.keys()].filter((k) => !had.has(k)).map((id) => ({ t: 'f', id })), ...[...d.edges.keys()].filter((k) => !edges.has(k)).map((id) => ({ t: 'e', id }))], 'group');
    });
    const cut = PU.punchThrough(MF, trisOfPick(tiled, hex), trisOfPick(tiled, slab)), holed = made(tiled, cut.tris, P.carryPaint(cut.tris, bodiesOf(tiled, slab), { other: null }));
    ok(holed && M.solidInfo(holed).closed && near(M.solidInfo(holed).volume, cut.stats.volume, 1e-4) && colors([...holed.faces.values()]) === ['', RED, GREEN, BLUE].sort().join(), 'a hole through a slab tiled in several paints is made, and painted', holed ? colors([...holed.faces.values()]) : 'refused');
  });

  await part('Punch keeps the paint of a side tiled thousands of times', async () => {
    const PU = await load('punch-solid.js'), k = 66;   // over 8,000 edges between two paints, after the hole
    const model = new M.Model(), x = (i) => i / k, faces = [], corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) faces.push({ loops: [[[x(i), x(j), 0.05], [x(i + 1), x(j), 0.05], [x(i + 1), x(j + 1), 0.05], [x(i), x(j + 1), 0.05]]], color: (i + j) % 2 ? RED : BLUE });
    faces.push([[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]);
    corners.forEach(([x0, y0], s) => {
      const [x1, y1] = corners[(s + 1) % 4], top = Array.from({ length: k + 1 }, (_, i) => [x0 + (x1 - x0) * x(i), y0 + (y1 - y0) * x(i), 0.05]);
      faces.push([[x0, y0, 0], [x1, y1, 0], ...top.reverse()]);
    });
    const slab = model.change('slab', (m) => m.place(m.root, M.meshDef(m, faces, 'Slab', 'group').id, V.ident()));
    const punch = box(model, [0.45, 0.45, -0.1], [0.55, 0.55, 0.2]);
    const r = PU.punchThrough(MF, trisOfPick(model, punch), trisOfPick(model, slab));
    const d = made(model, r.tris, P.carryPaint(r.tris, bodiesOf(model, slab), { other: null })), got = d ? areas(d) : {};
    ok(d && near(got[RED], 0.495, 1e-3) && near(got[BLUE], 0.495, 1e-3), 'both paints stay', JSON.stringify(got));
  });

  await part('Stretch', async () => {
    const X = await load('stretch-solid.js');
    const run = (fill, length) => {
      const { model, a } = bar();
      const r = X.stretchOp(MF, model, [], a, { axis: [1, 0, 0], at0: 1, at1: 3, length, fill });
      return areas(defOf(model, r.iid));
    };
    const longer = run('extend', 4), shorter = run('extend', 1), twice = run('repeat', 4);
    ok(longer[RED] === 10 && longer[BLUE] === 2, 'extend: the section drawn out has the paint of the first cut, the end keeps its own', JSON.stringify(longer));
    ok(shorter[RED] === 4 && shorter[BLUE] === 2, 'shorter', JSON.stringify(shorter));
    ok(twice[RED] === 6 && twice[BLUE] === 6, 'repeat: each slice carries its paint', JSON.stringify(twice));
    // walls that slant to the axis, red below a tilted line and blue above: the drawn-out sides are split at its height at the cut
    const slant = new M.Model(), side = (y) => {
      const low = [[-1, y, 0], [1, y, 0], [1, y, 0.8], [-1, y, 0.2]], high = [[-1, y, 0.2], [1, y, 0.8], [1, y, 1], [-1, y, 1]];
      return [{ loops: [y < 0 ? low : low.reverse()], color: RED }, { loops: [y < 0 ? high : high.reverse()], color: BLUE }];
    };
    const solid = [...side(-0.5), ...side(0.5), [[-1, -0.5, 1], [1, -0.5, 1], [1, 0.5, 1], [-1, 0.5, 1]], [[-1, -0.5, 0], [-1, 0.5, 0], [1, 0.5, 0], [1, -0.5, 0]],
      [[-1, 0.5, 0], [-1, -0.5, 0], [-1, -0.5, 0.2], [-1, -0.5, 1], [-1, 0.5, 1], [-1, 0.5, 0.2]], [[1, -0.5, 0], [1, 0.5, 0], [1, 0.5, 0.8], [1, 0.5, 1], [1, -0.5, 1], [1, -0.5, 0.8]]];
    const wedge = slant.change('solid', (m) => m.place(m.root, M.meshDef(m, solid, 'Wedge', 'group').id, V.rotation([0, 0, 1], Math.PI / 4)));
    const d = defOf(slant, X.stretchOp(MF, slant, [], wedge, { axis: [1, 0, 0], at0: -0.1, at1: 0.1, length: 1.2 }).iid), sides = {};
    for (const f of d.faces.values()) if (Math.abs(M.faceNormal(d, f)[1]) > 0.99) for (const t of M.faceTris(d, f)) {
      const [a, b, c] = t.map((v) => d.verts.get(v));
      sides[f.color || '-'] = (sides[f.color || '-'] || 0) + V.len(V.cross(V.sub(b, a), V.sub(c, a))) / 2;
    }
    // the line is 0.6076 up one drawn side and 0.3076 up the other
    ok(Object.keys(sides).sort().join() === [RED, BLUE].sort().join() && near(sides[RED], 1.098, 1e-3) && near(sides[BLUE], 1.302, 1e-3), 'slanted walls take the paint at the cut, split at its line', JSON.stringify(sides));
  });

  await part('Channel, Flexi links and Wood joint', async () => {
    const C = await load('channel-route.js'), F = await load('flexi-links.js'), W = await load('wood-joint.js');
    const mm = (tris, k) => { const out = tris.map((t) => t.map((p) => [p[0] * k, p[1] * k, p[2] * k])); out.ids = tris.ids; return out; };
    const { model, a } = bar();
    const cut = C.cutChannel(MF, mm(trisOfPick(model, a), 1000), [[0, 1000, 500], [2000, 1000, 500], [4000, 1000, 500]], 400);
    const two = areas(made(model, mm(cut.tris, 0.001), P.carryPaint(mm(cut.tris, 0.001), bodiesOf(model, a))));
    ok(cut.ok && two[RED] === 4 && two[BLUE] === 4, 'a channel leaves the painted faces as they were', JSON.stringify(two));
    const one = new M.Model(), g = box(one, [0, 0, 0], [0.12, 0.014, 0.008]);
    paintAll(one, g, GREEN);
    one.change('paint', (m) => { for (const f of defOf(m, g).faces.values()) f.color = GREEN; });
    const links = F.flexiLinks(MF, mm(trisOfPick(one, g), 1000), { axis: 'x', cuts: [60] });
    const got = areas(made(one, mm(links.tris, 0.001), P.carryPaint(mm(links.tris, 0.001), bodiesOf(one, g))));
    ok(links.ok && Object.keys(got).join() === GREEN, 'flexi links of a green part are green all over, the joints too', JSON.stringify(got));
    const w = new M.Model(), host = box(w, [0, 0, 0], [1, 1, 0.1]), tongue = box(w, [0.4, 0.2, 0.1], [0.6, 0.8, 0.6]);
    w.change('paint', (m) => { for (const f of defOf(m, host).faces.values()) f.color = RED; for (const f of defOf(m, tongue).faces.values()) f.color = BLUE; });
    const ta = trisOfPick(w, tongue), tb = trisOfPick(w, host), seat = W.findSeat(ta, tb, { M: MF });
    const j = W.jointSolids(MF, ta, tb, seat, { kind: 'tenon', shoulders: 0.02, length: 0.05 });
    const t2 = areas(made(w, j.a, P.carryPaint(j.a, bodiesOf(w, tongue)))), h2 = areas(made(w, j.b, P.carryPaint(j.b, bodiesOf(w, host))));
    ok(j.ok && Object.keys(t2).join() === BLUE && Object.keys(h2).join() === RED, 'each board of a wood joint keeps its colour, tongue and pocket too', JSON.stringify([t2, h2, j.code]));
  });
  await part('a copy keeps its own attribute values', async () => {
    const C = await load('comp-attrs.js');
    const model = new M.Model();
    const a = box(model, [0, 0, 0], [1, 1, 1], 'component');
    const src = model.def(model.root.insts.get(a).def);
    model.change('attrs', () => { src.attrs = C.cleanAttrs({ list: [{ name: 'Width', kind: 'length', text: '1 m', axis: 'x' }], rules: [] }); });
    model.change('own', (m) => { m.root.insts.get(a).def = C.buildParam(m, m.def(src.id), { Width: '2 m' }, 'own').id; m.purge(); });
    const b = box(model, [1.5, 0, 0], [3, 1, 1]);
    op(model, 'union', [a, b], []);
    const d = defOf(model, a), width = C.evaluator(model, C.originOf(model, d), d.dyn?.values || null).value('Width').value;
    ok(near(width, 2), 'Width stays 2 m', String(width));
  });

  await part('a mesh object keeps its definition, and what holds its corners in every copy', async () => {
    const model = new M.Model();
    const a = box(model, [0, 0, 0], [1, 1, 1]);
    model.change('mesh', (m) => m.toMesh(m.root, a));
    const w = model.change('wrap', (m) => m.makeGroup(m.root, [{ t: 'i', id: a }], 'component'));
    const wdef = model.def(model.root.insts.get(w).def);
    model.change('copy', (m) => m.place(m.root, wdef.id, V.translation([10, 0, 0])));
    const inner = [...wdef.insts.keys()][0], meshId = wdef.insts.get(inner).def;
    const dim = model.change('dim', (m) => m.addDim([10, 0, 0], [11, 1, 1], [0, 0, 1]));
    const b = box(model, [0.5, 0, 0], [1.5, 0.5, 0.5], 'group', [w]);
    S.solidOp(MF, model, [w], 'union', [inner, b]);
    const ends = model.dimEnds(model.dims.get(dim));
    ok(wdef.insts.get(inner).def === meshId && model.def(meshId).kind === 'mesh', 'the same mesh definition');
    ok(V.dist(ends[0], [10, 0, 0]) < 1e-5 && V.dist(ends[1], [11, 1, 1]) < 1e-5, 'a dimension on the other copy stays on its corners', JSON.stringify(ends));
    model.undo();
    ok(volumeOf(model, model.def(meshId)) && near(volumeOf(model, model.def(meshId)), 1), 'undo');
  });

  /** A box as a mesh whose picture is mapped by its corner UVs, as an imported model's is: the paint only names the picture. */
  const NAMED = 'img:a1|1,0,0,0,0,1,0,0|#808080';
  const mapAt = (n, p) => { const k = [0, 1, 2].reduce((x, y) => (Math.abs(n[y]) > Math.abs(n[x]) ? y : x)); return [p[(k + 1) % 3] / 4 + 0.1, p[(k + 2) % 3] / 4 + 0.2]; };
  const uvBox = (model, lo, hi) => {
    const i = box(model, lo, hi);
    model.change('mesh', (m) => m.toMesh(m.root, i));
    const mesh = defOf(model, i).mesh, at = model.root.insts.get(i).m;
    if (!mesh.attrArray('uv')) mesh.addAttr('uv', 'corner', 2);
    const uv = mesh.attrArray('uv'), T = mesh.triangulate(), paint = mesh.paintIndex(NAMED);
    for (let t = 0; t < T.n; t++) {
      mesh.fMat[T.face[t]] = paint;
      const cs = [0, 1, 2].map((k) => T.tri[3 * t + k]), ps = cs.map((h) => V.apply(at, mesh.pos(mesh.hV[h])));
      const n = V.cross(V.sub(ps[1], ps[0]), V.sub(ps[2], ps[0]));
      cs.forEach((h, k) => { const [u, v] = mapAt(n, ps[k]); uv[2 * h] = u; uv[2 * h + 1] = v; });
    }
    return i;
  };
  /** Corners of the picture faces (or those `pick` takes) of a mesh placed at `at` that are not where the mapping puts them. */
  const astray = (mesh, at = V.IDENT, pick = (c) => c?.startsWith('img:')) => {
    const T = mesh.triangulate(), uv = mesh.attrArray('uv');
    let bad = 0, seen = 0;
    for (let t = 0; t < T.n; t++) {
      if (!pick(mesh.facePaint(T.face[t]))) continue;
      const cs = [0, 1, 2].map((k) => T.tri[3 * t + k]), ps = cs.map((h) => V.apply(at, mesh.pos(mesh.hV[h])));
      const n = V.cross(V.sub(ps[1], ps[0]), V.sub(ps[2], ps[0]));
      cs.forEach((h, k) => { const [u, v] = mapAt(n, ps[k]); seen++; if (!uv || Math.abs(uv[2 * h] - u) > 1e-3 || Math.abs(uv[2 * h + 1] - v) > 1e-3) bad++; });
    }
    return seen ? bad : -1;
  };

  await part('a picture mapped by a mesh\'s own corners', async () => {
    const model = new M.Model();
    const a = uvBox(model, [0, 0, 0], [2, 2, 2]), b = box(model, [1, 1, 1], [3, 3, 3]);
    op(model, 'subtract', [a], [b]);
    const d = defOf(model, a);
    ok(astray(d.mesh, model.root.insts.get(a).m) === 0, 'stays in place on a mesh that is cut', String(astray(d.mesh, model.root.insts.get(a).m)));
    ok(d.mesh.paints.join() === NAMED, 'and the mesh still has the one paint', d.mesh.paints.length + '');
    const m2 = new M.Model();
    const g = box(m2, [1, 1, 1], [3, 3, 3]), c = uvBox(m2, [0, 0, 0], [2, 2, 2]);
    op(m2, 'union', [g, c], []);
    const gd = defOf(m2, g), at = m2.root.insts.get(g).m, pictured = [...gd.faces.values()].filter((f) => f.color);
    const off = pictured.filter((f) => f.loops[0].some((v) => { const p = V.apply(at, gd.verts.get(v)), x = M.imageUV(f.color, gd.verts.get(v)), y = mapAt(M.faceNormal(gd, f), p); return Math.abs(x[0] - y[0]) > 1e-3 || Math.abs(x[1] - y[1]) > 1e-3; }));
    ok(pictured.length >= 6 && !off.length, 'joined into a group, each face says the same mapping', off.length + ' of ' + pictured.length);
  });

  await part('only a Boolean reads the paint of what a modifier points at', async () => {
    const MD = await load('mesh/modifiers.js'), E = await load('mesh/mod-eval.js');
    const model = new M.Model(), a = box(model, [0, 0, 0], [1, 1, 1]), b = box(model, [2, 0, 0], [3, 1, 1]);
    paintAll(model, b, GREEN);
    const got = ['shrinkwrap', 'boolean'].map((type) => {
      const mods = MD.cleanMods([{ type, on: true, view: true, params: { target: model.root.insts.get(b).def } }]);
      return E.resolveRef(model, defOf(model, a), MD.refsOf(mods)[0]).tris.paint.filter(Boolean).length;
    });
    ok(got.join() === '0,12', 'Shrinkwrap takes points only, so it costs what it did', got.join());
  });

  await part('the Boolean modifier on a mesh: pictures, a mirrored cutter, a group of overlapping solids', async () => {
    const MD = await load('mesh/modifiers.js'), E = await load('mesh/mod-eval.js');
    const run = (model, a, cutter, kind = 'difference') => {
      const def = defOf(model, a), mods = MD.cleanMods([{ type: 'boolean', on: true, view: true, params: { op: kind, target: cutter } }]);
      const refs = new Map([[0, E.resolveRef(model, { id: def.id }, MD.refsOf(mods)[0])]]);
      return MD.evaluate(def.mesh, mods, { refs, manifold: MF });
    };
    const volume = (mesh) => {
      const T = mesh.triangulate();
      let v = 0;
      for (let i = 0; i < T.n; i++) { const [p, q, r] = [0, 1, 2].map((k) => mesh.pos(mesh.hV[T.tri[3 * i + k]])); v += V.dot(p, V.cross(q, r)) / 6; }
      return v;
    };
    const group = (model, ids) => model.def(model.root.insts.get(model.change('group', (m) => m.makeGroup(m.root, ids.map((id) => ({ t: 'i', id })), 'group'))).def).id;
    const m1 = new M.Model(), a1 = uvBox(m1, [0, 0, 0], [2, 2, 2]), b1 = box(m1, [1, 1, 1], [3, 3, 3]);
    const r1 = run(m1, a1, m1.root.insts.get(b1).def);
    ok(!r1.notes.length && astray(r1.mesh, m1.root.insts.get(a1).m) === 0, 'the mesh\'s own picture stays in place', JSON.stringify([astray(r1.mesh, m1.root.insts.get(a1).m), r1.notes]));
    const m2 = new M.Model(), a2 = box(m2, [0, 0, 0], [2, 2, 2]), b2 = box(m2, [1, 1, 1], [3, 3, 3]);
    paintAll(m2, b2, GREEN);
    m2.change('mesh', (m) => m.toMesh(m.root, a2));
    const flipped = group(m2, [b2]);
    const MIRROR = [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    m2.change('mirror', (m) => { const inner = [...m.def(flipped).insts.values()][0]; inner.m = V.mmul(V.translation([2, 0, 0]), V.mmul(MIRROR, inner.m)); });
    const r2 = run(m2, a2, flipped);
    ok(!r2.notes.length && near(volume(r2.mesh), 7), 'a mirrored cutter cuts as the same solid', volume(r2.mesh) + ' ' + r2.notes);
    const m3 = new M.Model(), a3 = box(m3, [0, 0, 0], [2, 2, 2]);
    m3.change('mesh', (m) => m.toMesh(m.root, a3));
    const two = group(m3, [box(m3, [1, -1, 1], [3, 1.5, 3]), box(m3, [1.1, 0.5, 1.1], [3.1, 3, 3.1])]);
    const r3 = run(m3, a3, two);
    ok(!r3.notes.length && near(volume(r3.mesh), 6.095, 1e-4), 'overlapping solids in a group cut as one', volume(r3.mesh) + ' ' + r3.notes);
    // mesh objects, not drawn faces: two that overlap in a group, and one flipped against the other
    const meshBox = (model, lo, hi) => { const i = box(model, lo, hi); model.change('mesh', (m) => m.toMesh(m.root, i)); return i; };
    const m4 = new M.Model(), a4 = meshBox(m4, [0, 0, 0], [4, 2, 2]);
    const r4 = run(m4, a4, group(m4, [meshBox(m4, [1, 1, 1], [3, 3, 3]), meshBox(m4, [2, 1, 1], [5, 3, 3])]));
    ok(!r4.notes.length && near(volume(r4.mesh), 13), 'overlapping meshes in a group cut as one', volume(r4.mesh) + ' ' + r4.notes);
    // each is flipped about its own middle, so it stays where it was
    const flips = [['a', 1], ['b', 2]].map(([which, middle]) => {
      const m5 = new M.Model(), ids = { a: meshBox(m5, [0, 0, 0], [2, 2, 2]), b: meshBox(m5, [1, 1, 1], [3, 3, 3]) };
      m5.change('flip', (m) => M.flipSel(m.root, [{ t: 'i', id: ids[which] }], [middle, 0, 0], [1, 0, 0]));
      const r = run(m5, ids.a, m5.root.insts.get(ids.b).def);
      return r.notes.join() + Math.round(volume(r.mesh) * 1e6) / 1e6;
    });
    ok(flips.join() === '7,7', 'a flipped mesh, or a flipped mesh as cutter, cuts as the same solid', flips.join());
  });

  await part('Union, Intersect and Split: where faces lie on each other, the first solid\'s paint', async () => {
    const wrong = [], U = await load('solid-union.js');
    for (const [what, turn] of [['square', V.IDENT], ['turned', V.rotation([0, 0, 1], 0.4)], ['tilted', V.rotation([1, 1, 0], 0.3)]]) {
      for (const swap of [false, true]) {
        for (const kind of ['union', 'intersect', 'split']) {
          const model = new M.Model();
          const a = box(model, [0, 0, 0], [2, 2, 2]), b = box(model, [1, 1, 0], [3, 3, 2]);
          paintAll(model, a, RED); paintAll(model, b, BLUE);
          model.change('turn', (m) => { for (const id of [a, b]) { const i = m.root.insts.get(id); i.m = V.mmul(turn, i.m); } });
          const picks = swap ? [b, a] : [a, b], want = swap ? BLUE : RED;
          const r = op(model, kind, picks, []);
          // after a Union the patch is inside the one solid: look at the middle of what the two shared
          const shared = model.root.insts.get(kind === 'split' ? r.iids.at(-1) : r.iid), d = model.def(shared.def);
          for (const n of [[0, 0, 1], [0, 0, -1]]) {
            const up = V.applyDir(turn, n), local = V.norm(V.applyDir(V.invert(shared.m), up));
            const mid = V.apply(V.invert(shared.m), V.apply(turn, [1.5, 1.5, n[2] > 0 ? 2 : 0]));
            const on = facing(d, local).flatMap((f) => M.faceTris(d, f).map((t) => ({ f, t: t.map((v) => d.verts.get(v)) })));
            const here = kind === 'union' ? on.filter(({ t }) => U.holds(t, mid)) : on;
            const got = [...new Set(here.map(({ f }) => f.color || shared.color || ''))].join();
            if (got !== want) wrong.push([what, swap ? 'b first' : 'a first', kind, n[2], got].join(' '));
          }
        }
      }
    }
    ok(!wrong.length, 'top and bottom show the first pick', wrong.join('; '));
  });

  await part('turned, tilted and flush solids come out whole', async () => {
    // the hairline gaps turning leaves between two solids must not spoil the merging of flat sides
    const cases = [   // operation, first box's far corner, second box, axis, angle, the volume there should be
      ['union', [2, 1, 1.3], [2, 0.7, 0], [2.4, 1.3, 1.3], [0, 0, 1], 0.3, 2.912],
      ['union', [2, 2, 2], [1, 1, 0], [3, 3, 2], [1, 0, 0], 0.3, 14],
      ['shell', [2, 2, 2], [1, 1, 0], [3, 3, 2], [1, 1, 0], Math.PI / 6, 14],
      ['union', [1.2, 2.7, 0.9], [1.1, 0.4, 0], [2.4, 1.9, 0.9], [0, 0, 1], 0.3, 4.536],
      ['union', [0.5, 1.2, 2.1], [0.5, -0.5, 0], [0.9, 1.8, 2.6], [0, 0, 1], 0.3, 3.652],
      ['subtract', [0.9, 1.9, 1.2], [0.3, 0.4, 0], [0.7, 1.9, 0.6], [1, 0, 0], Math.PI / 15, 1.692],
    ];
    const wrong = [];
    for (const [kind, hi, lo2, hi2, axis, angle, volume] of cases) for (const two of [false, true]) {
      const model = new M.Model(), a = box(model, [0, 0, 0], hi), b = box(model, lo2, hi2);
      if (two) { paintAll(model, a, RED); paintAll(model, b, BLUE); }
      model.change('turn', (m) => { for (const id of [a, b]) { const i = m.root.insts.get(id); i.m = V.mmul(V.rotation(V.norm(axis), angle), i.m); } });
      const r = op(model, kind, kind === 'subtract' ? [a] : [a, b], kind === 'subtract' ? [b] : []);
      const blue = [...model.def(model.root.insts.get(r.iid).def).faces.values()].some((f) => f.color === BLUE);
      if (!r.closed || !near(r.volume, volume, 1e-4) || blue !== two) wrong.push([kind, hi.join('×'), angle.toFixed(2), two ? 'painted' : 'plain', r.closed, r.volume.toFixed(4), blue].join(' '));
    }
    ok(!wrong.length, 'closed, of the volume the boxes have, with the second one\'s paint', wrong.join('; '));
  });

  await part('a mesh keeps its UVs on every face, and one without gets none', async () => {
    const MD = await load('mesh/modifiers.js'), E = await load('mesh/mod-eval.js');
    const cutBy = (model, a, b, how) => {
      if (how === 'tool') { op(model, 'subtract', [a], [b]); return defOf(model, a).mesh; }
      const def = defOf(model, a), cutter = model.root.insts.get(b).def;
      const mods = MD.cleanMods([{ type: 'boolean', on: true, view: true, params: { op: 'difference', target: cutter } }]);
      return MD.evaluate(def.mesh, mods, { refs: new Map([[0, E.resolveRef(model, { id: def.id }, MD.refsOf(mods)[0])]]), manifold: MF }).mesh;
    };
    for (const how of ['tool', 'modifier']) {
      // the picture is on the placement, and half the faces have a material: both are drawn by the corners' UVs
      const m1 = new M.Model(), a = uvBox(m1, [0, 0, 0], [2, 2, 2]), b = box(m1, [1, 1, 1], [3, 3, 3]);
      m1.change('bare', (m) => { const mesh = defOf(m, a).mesh, brick = mesh.paintIndex('mat:brick'); for (let f = 0; f < mesh.nf; f++) mesh.fMat[f] = f % 2 ? brick : -1; m.root.insts.get(a).color = NAMED; });
      paintAll(m1, b, GREEN);
      const out = cutBy(m1, a, b, how), bad = astray(out, m1.root.insts.get(a).m, (c) => c !== GREEN);
      ok(bad === 0, how + ': the unwrap stays on faces a material or the placement paints', String(bad));
      // no UVs on the mesh: none appear, and the picture the cutter's UVs placed lies in its paint
      const m2 = new M.Model(), c = box(m2, [0, 0, 0], [2, 2, 2]), d = uvBox(m2, [1, 1, 1], [3, 3, 3]);
      m2.change('brick', (m) => { for (const f of defOf(m, c).faces.values()) f.color = 'mat:brick'; m.toMesh(m.root, c); });
      const made = cutBy(m2, c, d, how), at = m2.root.insts.get(c).m, T = made.triangulate(), wrong = [];
      let brick = 0, pictured = 0;
      for (let t = 0; t < T.n; t++) {
        const paint = made.facePaint(T.face[t]), ps = [0, 1, 2].map((k) => made.pos(made.hV[T.tri[3 * t + k]]));
        if (paint === 'mat:brick') { brick++; continue; }
        if (!paint?.startsWith('img:')) continue;
        pictured++;
        const n = V.cross(V.sub(ps[1], ps[0]), V.sub(ps[2], ps[0]));
        for (const p of ps) { const x = M.imageUV(paint, p), y = mapAt(n, V.apply(at, p)); if (Math.abs(x[0] - y[0]) > 1e-3 || Math.abs(x[1] - y[1]) > 1e-3) wrong.push(x.join() + ' ' + y.join()); }
      }
      ok(!made.attrArray('uv') && brick > 0 && pictured === 6 && !wrong.length, how + ': no UV layer, the brick stays, the cut faces take the cutter\'s mapping', JSON.stringify([!!made.attrArray('uv'), brick, pictured, wrong.length]));
    }
  });

  await part('far from its own origin a mesh\'s picture is still one paint', async () => {
    const { Mesh } = await load('mesh.js');
    const off = 1000, n = 10, pts = [], seen = new Map(), faces = [];
    const id = (p) => { const k = p.join(); if (!seen.has(k)) { seen.set(k, pts.length); pts.push(p); } return seen.get(k); };
    for (let axis = 0; axis < 3; axis++) for (const side of [0, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => { const p = [0, 0, 0]; p[axis] = off + 2 * side; p[(axis + 1) % 3] = off + (2 * u) / n; p[(axis + 2) % 3] = off + (2 * v) / n; return id(p); });
      faces.push(side ? c : c.slice().reverse());
    }
    const mesh = Mesh.fromLists(pts, faces);
    mesh.addAttr('uv', 'corner', 2);
    const uv = mesh.attrArray('uv');
    mesh.fMat.fill(mesh.paintIndex(NAMED), 0, mesh.nf);
    for (let h = 0; h < mesh.nh; h++) { const p = mesh.pos(mesh.hV[h]); uv[2 * h] = 4 * (p[0] + p[2]) + 0.137; uv[2 * h + 1] = 4 * (p[1] + p[2]) + 0.291; }
    const model = new M.Model(), a = box(model, [0, 0, 0], [2, 2, 2]), b = box(model, [1.5, 1.5, 1.5], [3, 3, 3]);
    model.change('swap', (m) => { m.toMesh(m.root, a); defOf(m, a).mesh = mesh; m.meshes.set(mesh.uid, mesh); m.root.insts.get(a).m = V.translation([-off, -off, -off]); });
    op(model, 'subtract', [a], [b]);
    const cut = defOf(model, a).mesh;
    ok(cut.paints.length === 1 && cut.nf === 9, 'one paint, and the flat sides are whole again', cut.paints.length + ' paints, ' + cut.nf + ' faces');
  });

  await part('a mirrored part of a group keeps its paint, and one drawn inside out stays', async () => {
    const PU = await load('punch-solid.js');
    const model = new M.Model(), a = box(model, [0, 0, 0], [2, 2, 1]), b = box(model, [3, 0, 0], [4, 2, 1]);
    paintAll(model, a, RED); paintAll(model, b, BLUE);
    const g = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: a }, { t: 'i', id: b }], 'group'));
    model.change('mirror', (m) => {
      const i = [...m.context([g]).def.insts.values()].find((v) => v.color === BLUE);
      const before = m.bbox(m.def(i.def), i.m);
      i.m = V.mmul([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], i.m);
      i.m = V.mmul(V.translation([before.min[0] - m.bbox(m.def(i.def), i.m).min[0], 0, 0]), i.m);   // back where it was
    });
    const p = box(model, [0.5, 0.5, 2], [3.5, 1.5, 3]);
    paintAll(model, p, GREEN);
    const r = PU.punchThrough(MF, trisOfPick(model, p), trisOfPick(model, g));
    const walls = P.onePaint(P.solidBodies(model, defOf(model, p), model.root.insts.get(p).m, GREEN));
    const got = areas(made(model, r.tris, P.carryPaint(r.tris, bodiesOf(model, g), { other: walls })));
    ok(got[RED] === 12 && got[BLUE] === 8 && got[GREEN] === 6, 'a hole through both: each part keeps its colour', JSON.stringify(got));
    const two = new M.Model(), c = box(two, [0, 0, 0], [2, 2, 2]), d = box(two, [5, 0, 0], [6, 1, 1]), e = box(two, [10, 0, 0], [11, 1, 1]);
    two.change('reverse', (m) => { for (const f of defOf(m, d).faces.values()) f.loops = f.loops.map((l) => l.slice().reverse()); });
    const both = two.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: c }, { t: 'i', id: d }], 'group'));
    const u = op(two, 'union', [both, e], []);
    ok(u.closed && near(u.volume, 10), 'a box drawn inside out beside another is still a box: 8 + 1 + 1 m³', String(u.volume));
  });

  await part('Channel on a scaled, turned solid, and a tool handed mirrored triangles', async () => {
    const C = await load('channel-route.js');
    const { model, a } = bar();
    model.change('scale', (m) => { const i = m.root.insts.get(a); i.m = V.mmul(V.rotation([0, 0, 1], 0.5), V.mmul(V.scaling(0.01), i.m)); });
    const inst = model.root.insts.get(a), tris = trisOfPick(model, a);
    const mm = tris.map((t) => t.map((p) => p.map((x) => x * 1000))); mm.ids = tris.ids;
    const at = (x) => V.apply(V.mmul(V.rotation([0, 0, 1], 0.5), V.scaling(10)), [x, 1, 0.5]);
    const cut = C.cutChannel(MF, mm, [at(0), at(2), at(4)], 4);
    const out = cut.tris.map((t) => t.map((p) => p.map((x) => x / 1000)));
    const bodies = () => P.solidBodies(model, model.def(inst.def), inst.m, null, V.invert(inst.m));
    const paint = P.carryPaint(out, bodies());
    const area = (color, list) => out.reduce((n, t, i) => (list[i] === color ? n + V.len(V.cross(V.sub(t[1], t[0]), V.sub(t[2], t[0]))) / 2 : n), 0);
    ok(cut.ok && near(area(RED, paint), 8e-4, 1e-3) && near(area(BLUE, paint), 8e-4, 1e-3), 'every painted face keeps its paint', area(RED, paint) + ' ' + area(BLUE, paint));
    const inside = out.map(([x, y, z]) => [x, z, y]);
    ok(P.carryPaint(inside, bodies()).join() === paint.join(), 'and inside-out triangles get the same paint');
  });

  /** The area of placement `iid` that shows another paint than `want(point, normal)` says, sampled over each triangle (null: any). */
  const wrongArea = (model, iid, want) => {
    const inst = model.root.insts.get(iid), d = model.def(inst.def);
    let bad = 0;
    for (const f of d.faces.values()) for (const t of M.faceTris(d, f)) {
      const [a, b, c] = t.map((v) => V.apply(inst.m, d.verts.get(v))), n = V.cross(V.sub(b, a), V.sub(c, a)), shows = f.color || inst.color || '';
      let seen = 0, off = 0;
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9 - i; j++) {
        const u = (i + 0.31) / 9, w = (j + 0.34) / 9, expect = want([0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * w), V.norm(n));
        if (expect !== null) { seen++; if (shows !== expect) off++; }
      }
      if (seen) bad += V.len(n) / 2 * off / seen;
    }
    return bad;
  };

  await part('two colours, two boxes turned together with two sides shared: still a solid', async () => {
    const got = ['union', 'shell'].map((kind) => {
      const lo = [0, 0, 0], hi = [1.3, 2.5, 1.4], turn = V.rotation([0, 0, 1], 0.3), back = V.invert(turn);
      const model = new M.Model(), a = box(model, lo, hi), b = box(model, [0.9, 0.1, 0], [3.5, 2.5, 2.6]);
      paintAll(model, a, RED); paintAll(model, b, BLUE);
      model.change('turn', (m) => { for (const id of [a, b]) { const i = m.root.insts.get(id); i.m = V.mmul(turn, i.m); } });
      const r = op(model, kind, [a, b], []);
      // red on the first box's own sides (its paint wins where the two share one), blue on the rest
      const bad = wrongArea(model, r.iid, (p, n) => {
        const q = V.apply(back, p), u = V.apply(back, n), axis = [0, 1, 2].find((k) => Math.abs(u[k]) > 0.99), rest = [0, 1, 2].filter((k) => k !== axis);
        if (rest.some((k) => Math.abs(q[k] - lo[k]) < 0.01 || Math.abs(q[k] - hi[k]) < 0.01)) return null;
        return Math.abs(q[axis] - (u[axis] > 0 ? hi : lo)[axis]) < 1e-4 && rest.every((k) => q[k] > lo[k] && q[k] < hi[k]) ? RED : BLUE;
      });
      return [r.closed, +r.volume.toFixed(3), bad < 1e-6];
    });
    ok(got.every(([closed, volume, painted]) => closed && near(volume, 19.43, 1e-3) && painted), 'Union and Outer shell are closed, of the right volume and painted', JSON.stringify(got));
  });

  await part('a round, a square and an L-shaped solid in three colours that partly only touch, turned', async () => {
    const prism = (model, pts) => model.change('prism', (m) => {
      const d = m.root, faces = new Set(d.faces.keys()), edges = new Set(d.edges.keys());
      M.addPolygon(d, pts.map(([x, y]) => [x, y, 0]), [0, 0, 1]);
      M.pushPull(d, [...d.faces.keys()].find((k) => !faces.has(k)), 1);
      return m.makeGroup(d, [...[...d.faces.keys()].filter((k) => !faces.has(k)).map((id) => ({ t: 'f', id })), ...[...d.edges.keys()].filter((k) => !edges.has(k)).map((id) => ({ t: 'e', id }))], 'group');
    });
    // a 24-sided round post, a box and an L that shares part of a side with the box
    const round = Array.from({ length: 24 }, (_, i) => [1.4 + 0.4 * Math.cos(0.1 + (Math.PI * i) / 12), 1.4 + 0.4 * Math.sin(0.1 + (Math.PI * i) / 12)]);
    const square = [[0, 1.6], [1.2, 1.6], [1.2, 2.4], [0, 2.4]], ell = [[0, 1], [1.2, 1], [1.2, 1.6], [0.6, 1.6], [0.6, 2.2], [0, 2.2]];
    const got = [0.2, 0.3, 0.7].map((angle) => {
      const model = new M.Model(), ids = [round, square, ell].map((pts) => prism(model, pts)), turn = V.rotation([0, 0, 1], angle), back = V.invert(turn);
      ids.forEach((id, i) => paintAll(model, id, [RED, GREEN, BLUE][i]));
      model.change('turn', (m) => { for (const id of ids) { const i = m.root.insts.get(id); i.m = V.mmul(turn, i.m); } });
      const r = op(model, 'union', ids, []);
      // the top: the round one's red first, then the box's green, then the L's blue
      const bad = wrongArea(model, r.iid, (p, n) => {
        if (n[2] < 0.99) return null;
        const [x, y] = V.apply(back, p), from = Math.hypot(x - 1.4, y - 1.4);
        if ((from > 0.39 && from < 0.41) || [0, 0.6, 1.2].some((e) => Math.abs(x - e) < 0.01) || [1, 1.6, 2.2, 2.4].some((e) => Math.abs(y - e) < 0.01)) return null;
        return from < 0.4 ? RED : x < 1.2 && y > 1.6 && y < 2.4 ? GREEN : BLUE;
      });
      return [r.closed, +r.volume.toFixed(3), bad < 1e-6];
    });
    ok(got.every(([closed, volume, painted]) => closed && near(volume, 2.081, 1e-3) && painted), 'the Union is closed, of the right volume and painted', JSON.stringify(got));
  });

  /** An upright prism on the outline pts, from z0 to z0 + h, as a group (or component). */
  const upright = (model, pts, z0, h, kind = 'group') => model.change('prism', (m) => {
    const d = m.root, faces = new Set(d.faces.keys()), edges = new Set(d.edges.keys());
    M.addPolygon(d, pts.map(([x, y]) => [x, y, z0]), [0, 0, 1]);
    M.pushPull(d, [...d.faces.keys()].find((k) => !faces.has(k)), h);
    return m.makeGroup(d, [...[...d.faces.keys()].filter((k) => !faces.has(k)).map((id) => ({ t: 'f', id })), ...[...d.edges.keys()].filter((k) => !edges.has(k)).map((id) => ({ t: 'e', id }))], kind);
  });
  const ngon = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)]);

  await part('painted round solids come out closed', async () => {
    // cut points a few micrometres from one another, all round the two rims
    const model = new M.Model(), a = upright(model, ngon(0, 0, 1, 96), 0, 1), b = upright(model, ngon(0.8, 0.3, 1, 96), 0, 1);
    paintTop(model, a, RED);
    const r = op(model, 'union', [a, b], []), after = op(model, 'subtract', [a], [box(model, [-0.2, -0.2, 0.5], [0.2, 0.2, 1.5])]);
    ok(r.closed && near(r.volume, 4.7940, 1e-3) && after.closed, 'the Union is closed and can be cut again', r.closed + ' ' + r.volume + ' ' + after.closed);
    const MD = await load('mesh/modifiers.js'), E = await load('mesh/mod-eval.js'), P = await load('mesh/primitives.js');
    for (const segs of [96, 180]) {
      const m = new M.Model();
      const [c, d] = [V.ident(), V.translation([0.8, 0.3, 0])].map((at) => m.change('mesh', (md) => md.place(md.root, md.newMeshDef(P.makePrimitive('cylinder', { r: 1, h: 1, segs }), md.uniqueName('Cylinder')).id, at)));
      paintAll(m, c, RED); paintAll(m, d, GREEN);
      const def = defOf(m, c), cutter = m.root.insts.get(d).def, mods = MD.cleanMods([{ type: 'boolean', on: true, view: true, params: { op: 'union', target: cutter } }]);
      const got = MD.evaluate(def.mesh, mods, { refs: new Map([[0, E.resolveRef(m, { id: def.id }, MD.refsOf(mods)[0])]]), manifold: MF });
      let open = 0;
      for (let h = 0; h < got.mesh.nh; h++) if (!got.mesh.heDead(h) && got.mesh.hTw[h] < 0) open++;
      // the cutter's wall outside the first cylinder, and its two caps beside the first one's (7.33 m² as true circles)
      let green = 0;
      for (let f = 0; f < got.mesh.nf; f++) if (!got.mesh.faceDead(f) && got.mesh.facePaint(f) === GREEN) green += got.mesh.faceArea(f);
      ok(!got.notes.length && !open && got.mesh.faceCount > 2 * segs && near(green, 7.33, 0.02), `the modifier joins two ${segs}-sided cylinders, each keeping its paint`, JSON.stringify(got.notes) + ' ' + open + ' open edges, ' + got.mesh.faceCount + ' faces, green ' + green.toFixed(3));
    }
  });

  await part('painted solids at building size come out whole and painted', async () => {
    // tens of metres across: the corners of a result are micrometres off, more than its 1 µm grid
    const model = new M.Model(), a = box(model, [0, 0, 0], [33.12, 10.79, 9.04]), b = upright(model, ngon(5.46, 10.79, 6.46, 24), 0, 9.04);
    paintTop(model, a, RED);
    const r = op(model, 'union', [a, b], []);
    const top = (d, c) => [...d.faces.values()].filter((f) => f.color === c && M.faceNormal(d, f)[2] > 0.99).reduce((s, f) => s + M.faceArea(d, f), 0);
    const red = top(defOf(model, a), RED);
    ok(r.closed && near(red, 33.12 * 10.79, 1e-4), 'closed, and the whole roof is still red', r.closed + ' ' + red.toFixed(3) + ' of ' + (33.12 * 10.79).toFixed(3));
    const far = op(model, 'union', [a, box(model, [-30, -30, 0], [-20, -20, 1])], []);
    ok(far.closed, 'and can be united again');
    // an unpainted round tower, and a group of a U-shaped wing and a hall with a blue roof flush with the tower's top
    const k = 13.7, m = new M.Model(), tower = upright(m, ngon(k, 4 * k, 1.5 * k, 16), k, 4 * k);
    const wing = upright(m, [[1, 1], [4, 1], [4, 3], [3, 3], [3, 2], [2, 2], [2, 3], [1, 3]].map(([x, y]) => [x * k, y * k]), k, k, 'component');
    const hall = box(m, [0, 3 * k, 3 * k], [4 * k, 7 * k, 5 * k], 'component');
    paintTop(m, hall, BLUE);
    const rest = m.change('group', (mm) => mm.makeGroup(mm.root, [{ t: 'i', id: wing }, { t: 'i', id: hall }], 'group'));
    const u = op(m, 'union', [tower, rest], []), d = defOf(m, tower), at = m.root.insts.get(tower).m;
    const unpainted = [...d.faces.values()].filter((f) => M.faceNormal(d, f)[2] > 0.99 && f.color !== BLUE && f.loops[0].every((v) => near(V.apply(at, d.verts.get(v))[2], 5 * k, 1e-5)))
      .reduce((s, f) => s + M.faceArea(d, f), 0);
    const octagon = 8 * Math.sin(Math.PI / 8) * (1.5 * k) ** 2;   // the tower's top: its plain paint wins there
    ok(u.closed && unpainted <= octagon * (1 + 1e-4), 'all the roof outside the tower is blue', u.closed + ' ' + unpainted.toFixed(2) + ' m2 unpainted, the tower top has ' + octagon.toFixed(2));
  });

  await part('the Boolean modifier leaves the paint of one solid off the other\'s faces', async () => {
    const GB = await load('group-bool.js'), G = await load('group-mods.js'), MD = await load('mesh/modifiers.js');
    GB.useManifold(MF);
    M.setMeshHooks({ clean: MD.cleanMods, cleanGroup: G.cleanGroup, refreshGroups: GB.refresh, prepareGroups: GB.prepare, cutters: GB.cutterIds });
    const model = new M.Model(), at = [13.7, 27.4, 41.1];
    const span = (lo, hi) => box(model, lo.map((v, i) => at[i] + v), hi.map((v, i) => at[i] + v), 'component');
    const a = span([0, 0, 0], [27.4, 41.1, 13.7]), b0 = span([13.7, -13.7, 0], [41.1, 27.4, 27.4]), b1 = span([27.4, 13.7, 13.7], [54.8, 54.8, 41.1]);
    model.change('paint', (m) => { for (const f of facing(defOf(m, a), [0, 0, -1])) f.color = RED; });
    const group = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: b0 }, { t: 'i', id: b1 }], 'component'));
    const src = model.root.insts.get(a).def, cutter = model.root.insts.get(group).def;
    const id = model.change('stack', (m) => { const out = G.modifierDef(m, m.def(src), [{ type: 'boolean', on: true, params: { op: 'union', target: cutter } }]); m.root.insts.get(a).def = out.id; return out.id; });
    const d = model.def(id), red = facing(d, [0, 0, -1]).filter((f) => f.color === RED).reduce((s, f) => s + M.faceArea(d, f), 0);
    ok(M.solidInfo(d).closed && near(red, 27.4 * 41.1, 1e-4), 'the underside is red where the first solid is, and nowhere else', red.toFixed(2) + ' of ' + (27.4 * 41.1).toFixed(2));
    M.setMeshHooks({ refreshGroups: null, prepareGroups: null, cutters: null });
  });

  await part('solids that touch along a line stay solid', async () => {
    const model = new M.Model(), a = box(model, [0, 0, 0], [1, 3, 3]), b0 = box(model, [0, 0, 2], [3, 2, 3]), b1 = box(model, [1, -1, 0], [3, 0, 4]);
    const group = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: b0 }, { t: 'i', id: b1 }], 'group'));
    const r = op(model, 'union', [a, group], []), again = op(model, 'union', [a, box(model, [0.5, -0.5, 1], [1.5, 0.5, 3.5])], []);
    ok(r.closed && near(r.volume, 21) && again.closed && near(again.volume, 22.125), 'the Union is solid, and can be united again', [r.closed, r.volume, again.closed, again.volume].join(' '));
  });

  await part('outlines that touch at a corner do not break a flat side up', async () => {
    const prism = (model, pts, z0, z1) => model.change('prism', (m) => {
      const d = m.root, faces = new Set(d.faces.keys()), edges = new Set(d.edges.keys());
      M.addPolygon(d, pts.map(([x, y]) => [x, y, z0]), [0, 0, 1]);
      M.pushPull(d, [...d.faces.keys()].find((k) => !faces.has(k)), z1 - z0);
      return m.makeGroup(d, [...[...d.faces.keys()].filter((k) => !faces.has(k)).map((id) => ({ t: 'f', id })), ...[...d.edges.keys()].filter((k) => !edges.has(k)).map((id) => ({ t: 'e', id }))], 'group');
    });
    const run = (cutters) => {
      const model = new M.Model(), a = box(model, [0, 0, 0], [10, 10, 1]), r = op(model, 'subtract', [a], cutters(model)), d = defOf(model, r.iid);
      const top = facing(d, [0, 0, 1], 1);
      return [r.closed, top.length, M.solidInfo(d).volume.toFixed(3)].join(' ');
    };
    const diamond = (x, y) => [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]];
    const got = [
      run((m) => [prism(m, diamond(5, 1), 0.5, 1.5)]),   // a pocket with a corner on the side of the top
      run((m) => [prism(m, diamond(5, 4), 0.5, 2), prism(m, diamond(5, 6), 0.25, 2)]),   // two pockets that meet at a point
    ];
    ok(got[0] === 'true 1 99.000' && got[1] === 'true 1 97.500', 'a pocket corner on an edge, and two that meet, leave the top one face', got.join(' | '));
    // two painted squares that meet at one corner, on a side of another paint
    const model = new M.Model(), polys = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      polys.push({ loops: [[[i, j, 1], [i + 1, j, 1], [i + 1, j + 1, 1], [i, j + 1, 1]]], color: i === j && i < 2 ? GREEN : RED });
      polys.push([[i, j, 0], [i, j + 1, 0], [i + 1, j + 1, 0], [i + 1, j, 0]]);
    }
    for (let k = 0; k < 4; k++) polys.push([[k, 0, 0], [k + 1, 0, 0], [k + 1, 0, 1], [k, 0, 1]], [[4, k, 0], [4, k + 1, 0], [4, k + 1, 1], [4, k, 1]],
      [[k + 1, 4, 0], [k, 4, 0], [k, 4, 1], [k + 1, 4, 1]], [[0, k + 1, 0], [0, k, 0], [0, k, 1], [0, k + 1, 1]]);
    const slab = model.change('slab', (m) => m.place(m.root, M.meshDef(m, polys, 'Slab', 'group').id, V.ident()));
    const r = op(model, 'subtract', [slab], [box(model, [3, 3, 0.5], [5, 5, 2])]), d = defOf(model, r.iid), top = facing(d, [0, 0, 1], 1);
    ok(r.closed && top.length === 3 && colors(top) === [RED, GREEN].sort().join(), 'two squares that meet at a corner stay two faces, the rest one', top.length + ' faces ' + colors(top));
  });

  await part('a Boolean shows its result and drops a live link', async () => {
    const { model, a, b } = pair();
    model.change('link', (m) => { const i = m.root.insts.get(a); i.link = '3dm:abc'; i.hidden = true; });
    op(model, 'union', [a, b], []);
    const i = model.root.insts.get(a);
    ok(!i.hidden && !i.link, 'the first pick is shown again, and no later update can replace the result', JSON.stringify([i.hidden, i.link]));
  });

  await part('a solid lying flush inside another shows its paint on the skin', async () => {
    const got = ['union', 'shell'].map((kind) => {
      const model = new M.Model(), a = box(model, [0, 0, 0], [2, 2, 2]), b = box(model, [0, 0.5, 0.5], [1, 1.5, 1.5]);
      paintAll(model, b, RED);
      const group = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: b }, { t: 'i', id: a }], 'group'));   // (the inner one first: its paint wins)
      const other = box(model, [5, 0, 0], [6, 1, 1]), r = op(model, kind, [group, other], []), d = defOf(model, r.iid);
      return +facing(d, [-1, 0, 0]).filter((f) => f.color === RED).reduce((s, f) => s + M.faceArea(d, f), 0).toFixed(6) + (r.closed ? '' : ' open');
    });
    ok(got.join() === '1,1', 'the square metre of the inner one is red after Union and after Outer shell', got.join(' | '));
  });

  await part('two colours side by side: a Union is closed and can be united again', async () => {
    for (const k of [1, 0.05]) {
      const model = new M.Model(), at = (p) => p.map((x) => x * k);
      const a = box(model, at([0, 0, 1]), at([1, 2, 3])), b = box(model, at([0, 1, 0]), at([1, 3, 2]));
      paintAll(model, a, RED); paintAll(model, b, GREEN);
      const r = op(model, 'union', [a, b], []);
      const c = box(model, at([5, 0, 0]), at([6, 1, 1]));
      let again = true;
      try { op(model, 'union', [a, c], []); } catch { again = false; }
      ok(r.closed && near(r.volume, 7 * k ** 3, 1e-4) && again, `boxes of one width, size ×${k}`, JSON.stringify([r.closed, r.volume, again]));
    }
  });

  await part('a pocket deepened by a second cutter keeps the walls it had', async () => {
    const model = new M.Model(), block = box(model, [0, 0, 0], [4, 4, 2]);
    const first = box(model, [1, 1, 1], [3, 3, 3]);
    paintAll(model, block, RED); paintAll(model, first, BLUE);
    op(model, 'subtract', [block], [first]);
    const second = box(model, [1, 1, 0.5], [3, 3, 2.5]);
    paintAll(model, second, GREEN);
    op(model, 'subtract', [block], [second]);
    const bad = wrongArea(model, block, (p, n) => {
      const inside = p[0] > 0.999 && p[0] < 3.001 && p[1] > 0.999 && p[1] < 3.001;
      return Math.abs(n[2]) < 0.5 && inside ? (p[2] < 1 ? GREEN : BLUE) : null;
    });
    ok(bad < 1e-6, 'the new strip of the wall is the second colour, the old wall stays the first', String(bad));
  });

  await part('turned boxes lying on each other: the first colour where both are', async () => {
    const wrong = [];
    for (const deg of [5, 17, 30]) {
      const model = new M.Model(), a = box(model, [0, 0, 0], [2, 1, 1]), b = box(model, [1, 0, 0], [3, 1, 1]);
      paintAll(model, a, RED); paintAll(model, b, BLUE);
      const turn = V.rotation([0, 0, 1], deg * Math.PI / 180), back = V.invert(turn);
      model.change('turn', (m) => { for (const id of [a, b]) { const i = m.root.insts.get(id); i.m = V.mmul(turn, i.m); } });
      const r = op(model, 'union', [a, b], []);
      const bad = wrongArea(model, a, (p) => { const q = V.apply(back, p); return Math.abs(q[0] - 2) < 0.05 ? null : q[0] < 2 ? RED : BLUE; });
      if (!r.closed || !near(r.volume, 3, 1e-4) || bad > 1e-6) wrong.push(`${deg}°: ${r.closed} ${r.volume} ${bad}`);
    }
    ok(!wrong.length, 'closed, 3 m³, red up to x = 2 and blue beyond', wrong.join('; '));
  });

  await part('solids that only touch share nothing: Intersect leaves them alone', async () => {
    const model = new M.Model(), a = box(model, [0, 0, 0], [1, 1, 1]), b = box(model, [1, 0, 0], [2, 1, 1]);
    paintAll(model, b, BLUE);
    let msg = '';
    try { op(model, 'intersect', [a, b], []); } catch (e) { msg = e.message; }
    ok(/nothing is shared/.test(msg) && model.root.insts.size === 2 && near(volumeOf(model, defOf(model, a)), 1), 'refused, and both boxes are as they were', msg + ' ' + model.root.insts.size);
    msg = '';
    try { op(model, 'split', [a, b], []); } catch (e) { msg = e.message; }
    ok(/nothing was split/.test(msg) && model.root.insts.size === 2, 'Split says so too', msg);
  });

  await part('Intersect of three: the earlier pick\'s paint where two of them lie on each other', async () => {
    for (const swap of [false, true]) {
      const model = new M.Model(), a = box(model, [0, 0, 0], [3, 3, 3]), b = box(model, [1, 1, 1], [4, 4, 2]), c = box(model, [0.5, 0.5, 0.5], [5, 5, 2]);
      paintAll(model, b, RED); paintAll(model, c, BLUE);
      const r = op(model, 'intersect', swap ? [a, c, b] : [a, b, c], []);
      const top = facing(defOf(model, a), [0, 0, 1], 2);
      ok(r.closed && top.length === 1 && colors(top) === (swap ? BLUE : RED), (swap ? 'blue' : 'red') + ' picked before the other shows', colors(top));
    }
  });

  await part('a wall inside a group, cut along, takes the cutter\'s paint', async () => {
    const model = new M.Model(), a = box(model, [0, 0, 0], [1, 1, 1]), b = box(model, [1, 0, 0], [2, 1, 1]);
    paintAll(model, a, RED); paintAll(model, b, RED);
    const g = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: a }, { t: 'i', id: b }], 'group'));
    const c = box(model, [1, -1, -1], [3, 2, 2]);
    paintAll(model, c, GREEN);
    op(model, 'subtract', [g], [c]);
    const bad = wrongArea(model, g, (p, n) => (n[0] > 0.99 && Math.abs(p[0] - 1) < 1e-6 ? GREEN : RED));
    ok(bad < 1e-6 && near(volumeOf(model, defOf(model, g)), 1), 'the face left at the joint is green, the rest red', String(bad));
  });

  await part('Stretch keeps a face drawn on a side', async () => {
    const X = await load('stretch-solid.js');
    const sticker = (rect, at0, at1, fill, k) => {
      const [x0, y0, x1, y1] = rect, model = new M.Model(), a = box(model, [0, 0, 0], [1, 1, 1]);
      model.change('draw', (m) => {
        const d = defOf(m, a), inst = m.root.insts.get(a), local = V.invert(inst.m);
        M.addPolygon(d, [[x0, y0, 1], [x1, y0, 1], [x1, y1, 1], [x0, y1, 1]].map((p) => V.apply(local, p)), [0, 0, 1]);
        for (const f of d.faces.values()) {
          const vs = f.loops[0].map((v) => V.apply(inst.m, d.verts.get(v)));
          if (vs.every((p) => Math.abs(p[2] - 1) < 1e-9 && p[0] > x0 - 1e-9 && p[0] < x1 + 1e-9 && p[1] > y0 - 1e-9 && p[1] < y1 + 1e-9)) f.color = BLUE;
        }
      });
      const length = (at1 - at0) * k, sl = at1 - at0;
      const r = X.stretchOp(MF, model, [], a, { axis: [1, 0, 0], at0, at1, length, fill });
      // where a point of the result came from: the drawn-out section shows the cut's first paint, the slices repeat
      const bad = wrongArea(model, r.iid, (p, n) => {
        if (n[2] < 0.99) return null;
        let x = p[0];
        if (x > at0 && x < at0 + length) x = fill === 'repeat' ? at0 + ((x - at0) % sl) : at0;
        else if (x >= at0 + length) x -= length - sl;
        return [x0, x1].some((e) => Math.abs(x - e) < 1e-4) || [y0, y1].some((e) => Math.abs(p[1] - e) < 1e-4) ? null : x > x0 && x < x1 && p[1] > y0 && p[1] < y1 ? BLUE : '';
      });
      return { bad, closed: r.closed };
    };
    const cases = [[[0.25, 0.25, 0.5, 0.75], 0.375, 0.625, 'extend', 2], [[0, 0, 0.5, 0.5], 0.25, 0.75, 'repeat', 3], [[0.25, 0, 0.75, 0.5], 0.5, 0.75, 'repeat', 2], [[0.5, 0, 0.75, 1], 0.625, 0.875, 'extend', 3]];
    const got = cases.map((c) => sticker(...c));
    ok(got.every((g) => g.closed && g.bad < 1e-6), 'the same area of it where the section does not cross it, drawn out or repeated where it does', JSON.stringify(got));
  });

  /** The tiled unit box of these cases: `grid` = a letter per tile, side by side in the order axis, side, i, j. */
  const tiled = (model, n, grid) => {
    const paints = { R: RED, G: GREEN, B: BLUE, Y: '#f1c40f' }, polys = [], tiles = {};
    let at = 0;
    for (let axis = 0; axis < 3; axis++) for (const side of [0, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => { const p = [0, 0, 0]; p[axis] = side; p[(axis + 1) % 3] = u / n; p[(axis + 2) % 3] = v / n; return p; });
      const color = paints[grid[at++]] || '';
      tiles[[axis, side, i, j]] = color;
      polys.push(color ? { loops: [side ? c : c.reverse()], color } : side ? c : c.reverse());
    }
    const iid = model.change('tiles', (m) => m.place(m.root, M.meshDef(m, polys, 'Tiles', 'group').id, V.ident()));
    return { iid, tile: (p, axis, side) => tiles[[axis, side, Math.min(n - 1, Math.floor(p[(axis + 1) % 3] * n)), Math.min(n - 1, Math.floor(p[(axis + 2) % 3] * n))]] };
  };

  await part('Stretch of a tiled box: the tiles stay, the ends of the section too', async () => {
    const X = await load('stretch-solid.js');
    const run = (n, fill, at0, at1, length, grid) => {
      const model = new M.Model(), t = tiled(model, n, grid);
      const r = X.stretchOp(MF, model, [], t.iid, { axis: [1, 0, 0], at0, at1, length, fill }), sl = at1 - at0;
      const bad = wrongArea(model, r.iid, (p, nn) => {
        const axis = [0, 1, 2].find((k) => Math.abs(nn[k]) > 0.99), side = nn[axis] > 0 ? 1 : 0, q = p.slice();
        if (p[0] >= at0 + length) q[0] = p[0] - (length - sl);
        else if (p[0] > at0) q[0] = fill === 'extend' ? at0 : p[0] < at0 + Math.floor(length / sl + 1e-9) * sl ? at0 + ((p[0] - at0) % sl) : at1;
        if (axis === 0) q[0] = side;
        const line = (x) => Math.abs(x * n - Math.round(x * n)) < 1e-3;
        return line(q[(axis + 1) % 3]) || line(q[(axis + 2) % 3]) ? null : t.tile(q, axis, side);
      });
      return { closed: r.closed, bad: +bad.toFixed(6) };
    };
    // from the solid's end; a cut 11 µm from a tile's corner; tiles whose corners differ by a micrometre; cuts a hair from
    // corners, which a model would weld into an open surface
    const got = [
      run(5, 'extend', 0, 0.2, 0.1784610486030579, 'BG.GYGRYGR.GGBG..B.B.BYBRRGG.B.GGBYBBR.BG.GGY.BB.R.GBBRBB.Y.Y..YRYBYYBG.GGGYGBR..Y.RY.BRRYG.YR.G.BYG.GGGG.YB...BG.Y.RR.BGRRR.BRBRRYBBRY.YR.BYB.GY.BRBR'),
      run(6, 'extend', 0.75, 0.999, 0.31487279130220414, '.Y.BYG..GB.G.RRRYRRYR.GBGY..B.G..GBGY..B.YGGGYYRRYYBBBGYYYRY.RGBRYRYGYRBYRBRYYG.GR.BR.RYBBRGRGRY.RRGGBYGR.GB.GG...RBBGBYGR.BY.YRRGRR.BRYY.GG.BRB.YGBBGGGB.YRGGRRYRR.RG..GB....GB.YBGBBYY.B..YYRBRYBRYYBRBRBBY..GY.BYBYYB'),
      run(7, 'repeat', 0, 0.2857142857142857, 0.5714285714285714, 'BYBYY..BGBBRG.YYBRBRYG..YYBYGG.GRGYRBRGB.RG..RGY.YRBYR.BBRY.GB.GGR...G.YGRY.BRBGYBGGGYYBBBY.BR.BRYGBYY..YYR.BG.YYRBRYRR.GGR.GRGRRBYGYBRBGB.RYGRY....GRG.BRBRYY.YR..B.YG.RRYBY.GRBRR.YYRYGRB.GR.RRGBYBBRYYRG..B.BB.YB..B.RBBYGGY.YBRGRBGR.BRYB.R...R.YYRBB.BBYY..B.RYGBG.GBYRG.YGB..RRGYBGG..GY.GBBBRGG'),
      run(7, 'repeat', 0.3571428571428571, 0.6428571428571428, 0.8571428571428571, 'B.GGYBBGR.RYY.GR.YGR..BRR.RB.YYB.GGRYRB.RY.B.GYB.GYGBYYBRR.RGYRBY.GR.RRBGR.BYGYBYYRGGRRRBGRYBGG..BYRYRR.RY.RBY.BYBGBBG.YYBRY.Y.YG.RYGB.YGG.GGYG.BBBGRBRYBGR....RRR.RBB..GYR.BYY.G.BYBRRYYGGYBGGRRBY.GGGRBGBGGBYR.RBBGGBY..G.B.YR.YYYGRYYRYG.GBG.RGGBGGGGY.R.G.BRBG.BB.Y..BGGBYYYB...GYYRYGRGYG.BYYRYRB'),
    ];
    ok(got.every((g) => g.closed && g.bad < 1e-6), 'closed, every tile where it was or drawn out from the cut', JSON.stringify(got));
  });

  await part('a picture on a whole solid stays where it was in the tools that make a new group', async () => {
    const X = await load('stretch-solid.js');
    const PIC = 'img:a1|1,0,0,0,0,1,0,0|#808080';
    // a moved and turned box with the picture on the whole of it, and a box that pokes into it from below
    const run = (go) => {
      const model = new M.Model(), a = box(model, [0, 0, 0], [2, 2, 1]);
      model.change('place', (m) => { const i = m.root.insts.get(a); i.m = V.mmul(V.mmul(V.translation([2, 0, 0]), V.rotation([0, 0, 1], 0.5)), i.m); i.color = PIC; });
      const b = box(model, [2.2, 1.2, -0.5], [2.6, 1.6, 0.5]), was = V.invert(model.root.insts.get(a).m);
      const inst = model.root.insts.get(go(model, a, b)), d = model.def(inst.def);
      let seen = 0, moved = 0;
      for (const f of facing(d, [0, 0, 1])) for (const v of f.loops.flat()) {
        const p = d.verts.get(v), w = V.apply(inst.m, p);
        if (!near(w[2], 1)) continue;
        seen++;
        const now = M.imageUV(f.color || inst.color, p), then = M.imageUV(PIC, V.apply(was, w));
        if (Math.abs(now[0] - then[0]) > 1e-4 || Math.abs(now[1] - then[1]) > 1e-4) moved++;
      }
      return { seen: seen > 3, moved, own: [...d.faces.values()].filter((f) => f.color).length };
    };
    const got = [
      (model, a, b) => op(model, 'trim', [a], [b]).iid,
      (model, a, b) => op(model, 'split', [a, b], []).iids[0],
      (model, a, b) => op(model, 'shell', [a, b], []).iid,
      (model, a) => X.stretchOp(MF, model, [], a, { axis: [1, 0, 0], at0: 2, at1: 2.5, length: 1, fill: 'extend' }).iid,
    ].map(run);
    ok(got.every((g) => g.seen && !g.moved && !g.own), "Trim, Split, Outer shell and Stretch leave it where it was, as the solid's paint", JSON.stringify(got));
    // a picture on a group whose part inside sits at a place of its own, and so shows the picture by its own points
    const up = 'img:a1|1,0,0,0,0,0,1,0|#808080', model = new M.Model(), part = box(model, [0, 0, 0], [2, 2, 1]);
    const group = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: part }], 'group'));
    model.change('paint', (m) => { m.root.insts.get(group).color = up; });
    model.change('lift', (m) => { const i = [...defOf(m, group).insts.values()][0]; i.m = V.mmul(V.translation([0, 0, 0.25]), i.m); });
    const inside = V.invert(V.mmul(model.root.insts.get(group).m, [...defOf(model, group).insts.values()][0].m));
    const iid = X.stretchOp(MF, model, [], group, { axis: [1, 0, 0], at0: 1, at1: 1.5, length: 1, fill: 'extend' }).iid;
    const inst = model.root.insts.get(iid), d = model.def(inst.def);
    const seen = facing(d, [0, -1, 0]).flatMap((f) => f.loops[0].map((v) => [f, d.verts.get(v)])).filter(([, p]) => V.apply(inst.m, p)[0] < 1.001);
    const off = seen.filter(([f, p]) => { const w = V.apply(inst.m, p), now = M.imageUV(f.color || inst.color, p), then = M.imageUV(up, V.apply(inside, w)); return Math.abs(now[0] - then[0]) > 1e-4 || Math.abs(now[1] - then[1]) > 1e-4; });
    ok(seen.length && !off.length, 'a part inside a group keeps the group\'s picture where it showed it', off.length + ' of ' + seen.length + ' corners moved');
  });

  await part('a cutter with more pictures than a mesh holds paints in their average colour', async () => {
    const MD = await load('mesh/modifiers.js'), E = await load('mesh/mod-eval.js'), n = 66;
    const model = new M.Model(), a = box(model, [0, 0, 0], [1, 1, 1]);
    model.change('mesh', (m) => m.toMesh(m.root, a));
    // a slab whose underside, inside the box, is 66 × 66 tiles, each with a picture mapping of its own
    const P = (i, j, z) => [-0.001 + 1.002 * i / n, -0.001 + 1.002 * j / n, z], polys = [], top = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) polys.push({ loops: [[P(i, j, 0.5), P(i, j + 1, 0.5), P(i + 1, j + 1, 0.5), P(i + 1, j, 0.5)]], color: `img:a1|1,0,0,${i * n + j},0,1,0,0|#888888` });
      polys.push([P(i, 0, 0.5), P(i + 1, 0, 0.5), P(i + 1, 0, 2), P(i, 0, 2)], [P(i + 1, n, 0.5), P(i, n, 0.5), P(i, n, 2), P(i + 1, n, 2)]);
      polys.push([P(0, i + 1, 0.5), P(0, i, 0.5), P(0, i, 2), P(0, i + 1, 2)], [P(n, i, 0.5), P(n, i + 1, 0.5), P(n, i + 1, 2), P(n, i, 2)]);
    }
    for (let i = 0; i < n; i++) top.push(P(i, 0, 2));
    for (let j = 0; j < n; j++) top.push(P(n, j, 2));
    for (let i = n; i > 0; i--) top.push(P(i, n, 2));
    for (let j = n; j > 0; j--) top.push(P(0, j, 2));
    const cutter = model.change('tiles', (m) => m.place(m.root, M.meshDef(m, [...polys, top], 'Tiles', 'group').id, V.ident()));
    const def = defOf(model, a), cdef = model.root.insts.get(cutter).def;
    const mods = MD.cleanMods([{ type: 'boolean', on: true, view: true, params: { op: 'difference', target: cdef } }]);
    const got = MD.evaluate(def.mesh, mods, { refs: new Map([[0, E.resolveRef(model, { id: def.id }, MD.refsOf(mods)[0])]]), manifold: MF });
    ok(!got.notes.length && got.mesh.paints.join() === '#888888', 'the cut is made, painted in the colour the pictures average', JSON.stringify([got.notes, got.mesh.paints.slice(0, 3)]));
  });

  await part('a textured mesh: a face painted on its own stays painted', async () => {
    const model = new M.Model(), a = uvBox(model, [0, 0, 0], [2, 2, 2]), b = box(model, [1, 1, 1], [3, 3, 3]);
    paintAll(model, a, RED);
    model.change('one', (m) => {
      const mesh = defOf(m, a).mesh, n = [0, 0, 0];
      let own = false;
      for (let f = 0; f < mesh.nf; f++) {
        mesh.faceNormal(f, n);
        mesh.fMat[f] = !own && n[2] > 0.9 ? mesh.paintIndex(RED) : -1;
        own ||= n[2] > 0.9;
      }
    });
    op(model, 'subtract', [a], [b]);
    paintAll(model, a, BLUE);
    const mesh = defOf(model, a).mesh, T = mesh.triangulate();
    let red = 0;
    for (let t = 0; t < T.n; t++) {
      if (mesh.facePaint(T.face[t]) !== RED) continue;
      const [p, q, r] = [0, 1, 2].map((k) => mesh.pos(mesh.hV[T.tri[3 * t + k]]));
      red += V.len(V.cross(V.sub(q, p), V.sub(r, p))) / 2;
    }
    ok(near(red, 3, 1e-4), 'the 3 m² left of the face painted red itself stay red when the object is painted blue', String(red));
  });

  await part('a textured mesh with a curved mapping has no lines across its flat sides', async () => {
    const { FL_SHARP } = await load('mesh.js');
    const model = new M.Model(), a = box(model, [0, 0, 0], [2, 2, 2]), b = box(model, [1, 1, 1], [3, 3, 3]);
    model.change('mesh', (m) => m.toMesh(m.root, a));
    const at = model.root.insts.get(a).m, mesh = defOf(model, a).mesh;
    if (!mesh.attrArray('uv')) mesh.addAttr('uv', 'corner', 2);
    const uv = mesh.attrArray('uv');
    mesh.fMat.fill(mesh.paintIndex(NAMED), 0, mesh.nf);
    for (let h = 0; h < mesh.nh; h++) { const p = V.apply(at, mesh.pos(mesh.hV[h])); uv[2 * h] = p[0] * p[0] / 8 + p[2] / 8 + p[1] * p[0] / 16; uv[2 * h + 1] = p[1] * p[1] / 8 + p[2] / 8; }
    op(model, 'subtract', [a], [b]);
    const cut = defOf(model, a).mesh, n = [0, 0, 0], m = [0, 0, 0];
    let lines = 0;
    for (let h = 0; h < cut.nh; h++) {
      const t = cut.hTw[h];
      if (cut.heDead(h) || t < h || !(cut.hFl[h] & FL_SHARP)) continue;
      cut.faceNormal(cut.hF[h], n); cut.faceNormal(cut.hF[t], m);
      if (V.dot(n, m) > 0.999) lines++;
    }
    ok(cut.nf > 9 && lines === 0, 'its faces stay as the picture needs them, with no edge drawn between two in one plane', cut.nf + ' faces, ' + lines + ' lines');
  });
  /** The area of definition d's faces (those `pick` takes), and the volume the triangles they are drawn with close. */
  const surface = (d, pick = () => true) => [...d.faces.values()].filter(pick).reduce((s, f) => s + f.loops.reduce((x, l, i) => x + (i ? -1 : 1) * V.polyArea3(l.map((v) => d.verts.get(v))), 0), 0);
  const drawn = (d) => [...d.faces.values()].reduce((s, f) => s + M.faceTris(d, f).reduce((x, t) => { const [p, q, r] = t.map((v) => d.verts.get(v)); return x + V.dot(p, V.cross(q, r)) / 6; }, 0), 0);
  /** Polygons of the box lo..hi cut into n × n tiles a side, facing out; paint(axis, side, i, j) → a tile's colour. */
  const tilesOf = (lo, hi, n = 1, paint = () => undefined) => [[0, 0, 2, 1], [0, 1, 1, 2], [1, 0, 0, 2], [1, 1, 2, 0], [2, 0, 1, 0], [2, 1, 0, 1]].flatMap(([axis, side, u, w]) => Array.from({ length: n * n }, (_, x) => {
    const i = Math.floor(x / n), j = x % n;
    const q = (a, b) => { const p = [0, 0, 0]; p[axis] = side ? hi[axis] : lo[axis]; p[u] = lo[u] + ((hi[u] - lo[u]) * a) / n; p[w] = lo[w] + ((hi[w] - lo[w]) * b) / n; return p; };
    return { loops: [[q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)]], color: paint(axis, side, i, j) };
  }));
  const placed = (model, polys, at = V.ident(), color = undefined) => model.change('make', (m) => {
    const iid = m.place(m.root, M.meshDef(m, polys, m.uniqueName('Part'), 'group').id, at);
    if (color) m.root.insts.get(iid).color = color;
    return iid;
  });

  await part('an Intersect across a slot leaves no skin of no thickness over it', async () => {
    const model = new M.Model(), a = box(model, [0, 0, 0], [0.4, 0.3, 0.3]);
    paintTop(model, a, RED);
    op(model, 'subtract', [a], [box(model, [0.1, 0.1, 0.1], [0.2, 0.4, 0.4])]);
    const r = op(model, 'intersect', [a, box(model, [0, 0.1, 0.1], [0.5, 0.5, 0.5])], []);
    const area = surface(defOf(model, a));
    ok(r.closed && near(r.volume, 0.012) && near(area, 0.4, 1e-4), 'two blocks and nothing between them', [r.closed, r.volume, area].join());
  });

  await part('cuts that leave parts of a solid touching along edges keep every face the right way out', async () => {
    const model = new M.Model(), a = box(model, [0, 0, 0], [0.4, 0.3, 0.4]);
    const got = [[[0.1, 0.2, 0.2], [0.2, 0.3, 0.4]], [[0.2, 0.1, 0], [0.4, 0.3, 0.2]], [[0.1, 0.1, 0], [0.3, 0.2, 0.2]]].map(([lo, hi]) => {
      const r = op(model, 'subtract', [a], [box(model, lo, hi)]);
      return [r.closed, +(drawn(defOf(model, a)) * 1000).toFixed(3)];
    });
    ok(got.every(([closed]) => closed) && got.map(([, v]) => v).join() === '46,38,36', 'closed, and drawn with the volume it has', JSON.stringify(got));
  });

  await part('after a Union and an Intersect the next solid tool still runs', async () => {
    const model = new M.Model(), mm = (p) => p.map((x) => x / 1000);
    const a = box(model, mm([0, 0, 0]), mm([52, 26, 39]));
    op(model, 'union', [a, box(model, mm([0, 13, 13]), mm([13, 26, 52]))], []);
    op(model, 'intersect', [a, box(model, mm([0, 13, 0]), mm([65, 78, 65]))], []);
    const r = op(model, 'union', [a, box(model, mm([26, 13, 39]), mm([52, 52, 65]))], []);
    ok(r.closed && near(r.volume * 1e6, 54.925, 1e-3), 'and gives a closed solid', String(r.volume * 1e6));
  });

  await part('a corner half way along a side leaves no triangle of no area across a face', () => {
    // two solids touching along a line give such a corner; the diagonal past it may be a side of the face beside this one
    const flat = [], shapes = [[[0, 0], [1, 0], [2, 0], [1, 2]], [[0, 0], [1, 0], [2, 0], [2, 1], [1, 2], [0, 1]], [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [0, 1]]];
    for (let i = 0; i < 40; i++) {
      const m = V.mmul(V.translation([i / 7, 2, 1]), V.rotation(V.norm([1, i % 5 - 2, 0.3]), i * 0.37));
      for (const shape of shapes) {
        const def = { verts: new Map(shape.map(([x, y], k) => [k + 1, V.apply(m, [x, y, 0])])) }, loops = [shape.map((_, k) => k + 1)];
        const areas = M.faceTris(def, { loops }).map((t) => V.polyArea3(t.map((v) => def.verts.get(v))));
        const sum = areas.reduce((a, b) => a + b, 0), want = V.polyArea3(loops[0].map((v) => def.verts.get(v)));
        if (areas.some((a) => a < 1e-9) || !near(sum, want, 1e-9)) flat.push(i);
      }
    }
    ok(!flat.length, 'every triangle has an area, and together that of the face', flat.join());
  });

  await part('corners a few micrometres off a line do not stall the flip step', () => {
    // where the triangle beyond could not be dealt with, it was taken up again and again
    const faces = [   // a strip of almost no width, and a square with a hole a hair inside it
      [[[0, 0], [100, 0], [90, 1e-5], [50, 1e-5], [10, 1e-5]]],
      [[[0, 0], [10, 0], [10, 10], [0, 10]], [[2e-6, 2e-6], [2e-6, 10 - 2e-6], [10 - 2e-6, 10 - 2e-6], [10 - 2e-6, 2e-6]]],
    ];
    const twice = (pts) => pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return s + x * v - u * y; }, 0);
    for (const rings of faces) {
      const verts = new Map(), loops = rings.map((ring) => ring.map(([x, y]) => { verts.set(verts.size + 1, [x, y, 0]); return verts.size; }));
      const areas = M.faceTris({ verts }, { loops }).map((t) => twice(t.map((v) => verts.get(v))) / 2);
      const want = rings.reduce((s, r, i) => s + (i ? -1 : 1) * Math.abs(twice(r)) / 2, 0), sum = areas.reduce((a, b) => a + b, 0);
      ok(areas.every((a) => a > -1e-12) && near(sum, want, 1e-9), 'all to the front, together the area of the face', sum + ' of ' + want);
    }
    const model = new M.Model(), wall = box(model, [0, 0, 0], [5, 0.2, 2.5]);
    const windows = [[0.3, 0.9, 2.1], [1.4, 0.900001, 2.10002], [2.9, 0.9, 2.099999]].map(([x, sill, head]) => box(model, [x, -0.1, sill], [x + 0.9, 0.3, head]));
    const r = op(model, 'subtract', [wall], windows);
    ok(r.closed && near(r.volume, 1.852, 1e-4), 'a wall with three windows a few micrometres out of line', r.closed + ' ' + r.volume);
  });

  await part('parts left touching along lines come out closed', async () => {
    /** An upright prism on a regular ring of n corners, turned about the y axis with the rest of its model. */
    const ring = (cx, cy, r, rot = 0, n = 24) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(rot + (2 * Math.PI * i) / n), cy + r * Math.sin(rot + (2 * Math.PI * i) / n)]);
    const turned = (angle, shapes) => {
      const model = new M.Model(), ids = shapes.map(([pts, z0, h]) => upright(model, pts, z0, h));
      model.change('turn', (m) => { for (const id of ids) { const inst = m.root.insts.get(id); inst.m = V.mmul(V.rotation([0, 1, 0], angle), inst.m); } });
      return { model, ids };
    };
    const cube = turned(1.3788101090755203, [[[[0.8, 1], [1.6, 1], [1.6, 1.8], [0.8, 1.8]], 0, 1.5], [ring(1.6, 1.2000000000000002, 0.8), 0, 1.5]]);
    const cut = op(cube.model, 'subtract', [cube.ids[0]], [cube.ids[1]]);
    ok(cut.closed && near(cut.volume, 0.08328, 1e-4), 'a box with a round cut taken out: one side gets a corner half way along', cut.closed + ' ' + cut.volume);
    const three = turned(0.7504915783575616, [[ring(2, 1.4, 0.8), 0.5, 1.5], [ring(2.4000000000000004, 1.6, 0.4, 0.1), 0.5, 0.5], [[[2, 1.2], [2.8, 1.2], [2.8, 2], [2, 2]], 0, 0.5]]);
    const all = op(three.model, 'union', three.ids, []);
    ok(all.closed && near(all.volume, 3.3103, 1e-4), 'two cylinders and a box: no wall of no width is left', all.closed + ' ' + all.volume);
  });

  await part('a slab with two holes in line takes the next tool', () => {
    // a flat side with holes in line: its triangles must not run past one hole's corner to the next
    const model = new M.Model(), a = box(model, [0, 0, 0], [6, 2, 1]);
    op(model, 'subtract', [a], [box(model, [1, 0.5, -0.5], [2, 1.5, 1.5]), box(model, [3, 0.5, -0.5], [4, 1.5, 1.5])]);
    const r = op(model, 'union', [a, box(model, [5.5, 0, 0], [7, 2, 1])], []);
    ok(r.closed && near(r.volume, 12), 'closed, of the volume of the two', r.closed + ' ' + r.volume);
  });

  await part('a round hole that just touches an edge, and two that touch each other, come out solid', () => {
    const volume = (holes, width) => {
      const model = new M.Model(), a = box(model, [0, 0, 0], [width, 1, 0.3]);
      const r = op(model, 'subtract', [a], holes.map(([x, y]) => upright(model, ngon(x, y, 0.3, 24), -0.5, 1.5)));
      return r.closed ? +r.volume.toFixed(4) : -1;
    };
    const hole = 12 * Math.sin(Math.PI / 12) * 0.09 * 0.3;   // the volume a 24-sided hole takes
    const got = [volume([[1, 0.3]], 2), volume([[1, 0.5], [1.6, 0.5]], 3)];
    ok(near(got[0], 0.6 - hole, 1e-4) && near(got[1], 0.9 - 2 * hole, 1e-4), 'closed, the holes taken out', got.join());
  });

  await part('a finely cut small round side comes out closed', async () => {
    const model = new M.Model(), a = upright(model, ngon(0, 0, 0.007, 360), 0, 0.01), b = upright(model, ngon(0.0063, 0.0021, 0.007, 24), -0.01, 0.03);
    const r = op(model, 'subtract', [a], [b]);
    ok(r.closed, '360 sides on a radius of 7 mm', String(r.closed));
  });

  await part('500 times its size and turned, a Union is closed and holds its volume', async () => {
    // out there the cuts between the paints leave corners micrometres apart, which the object's own size shrinks away again
    const turns = [[2.136274886131287, [23.03915023803711, 19.519904255867004, 2.729019522666931]], [3.0568107293844227, [17.67174005508423, 56.46316111087799, 6.674556732177734]]];
    const got = turns.map(([angle, [x, y, z]]) => {
      const model = new M.Model(), k = 500, c = Math.cos(angle), s = Math.sin(angle), at = [k * c, k * s, 0, 0, -k * s, k * c, 0, 0, 0, 0, k, 0, x, y, z, 1];
      const top = (color) => (axis, side) => (axis === 2 && side ? color : undefined);
      const a = placed(model, tilesOf([0, 0, 0], [0.75, 0.5, 0.25], 1, top(RED)), at), b = placed(model, tilesOf([0.5, 0, 0], [1.25, 0.5, 0.25], 1, top(BLUE)), at);
      const r = op(model, 'union', [a, b], []);
      return [r.closed, +drawn(defOf(model, a)).toFixed(5)];
    });
    ok(got.every(([closed, v]) => closed && near(v, 1.25 * 0.5 * 0.25, 1e-4)), 'the faces hold 0.15625 m³ of the object\'s own size', JSON.stringify(got));
  });

  await part('Outer shell of a group whose solids share edges', async () => {
    const model = new M.Model(), a = box(model, [0, 0, 0], [2, 2, 1]), b = box(model, [0, 0, 0], [1, 2, 2]);
    const g = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: a }, { t: 'i', id: b }], 'group'));
    const r = op(model, 'shell', [g, box(model, [5, 0, 0], [6, 1, 1])], []);
    ok(r.closed && near(r.volume, 7), 'what overlaps counts once', r.closed + ' ' + r.volume);
  });

  await part('Split makes no part of no thickness where two solids lie in one place', async () => {
    const model = new M.Model(), m = V.mmul(V.translation([3.3, -2.1, 0.7]), V.rotation([1, 0, 0], 0.8867701241422853)), paints = [RED, GREEN, BLUE, '#f1c40f'];
    const a = placed(model, tilesOf([0, 0, 0], [0.6, 0.6, 0.3], 3, (axis, side, i, j) => ((axis * 7 + side * 3 + i * 5 + j * 11 + 3) % 3 === 0 ? paints[(i + j + axis) % 4] : undefined)), m);
    const b = placed(model, tilesOf([0, 0, 0], [0.6, 0.6, 0.3]), m, GREEN);
    const r = op(model, 'split', [a, b], []);
    const thin = r.iids.filter((id) => Math.abs(volumeOf(model, defOf(model, id))) < 1e-5);
    ok(!thin.length, 'every part has a volume', r.iids.map((id) => volumeOf(model, defOf(model, id))).join());
  });

  await part('Punch takes a hole beside the place where two parts run into each other flush, painted or not', async () => {
    const PU = await load('punch-solid.js');
    const punched = (color, x) => {
      const model = new M.Model(), a = box(model, [0, 0, 0], [1, 0.4, 0.2]), b = box(model, [0.8, 0, 0], [2, 0.4, 0.2]);
      if (color) paintAll(model, a, color);
      const g = model.change('group', (m) => m.makeGroup(m.root, [{ t: 'i', id: a }, { t: 'i', id: b }], 'group'));
      const r = PU.punchThrough(MF, trisOfPick(model, upright(model, ngon(x, 0.2, 0.05, 12), -0.2, 1)), trisOfPick(model, g));
      return r.ok && made(model, r.tris, P.carryPaint(r.tris, bodiesOf(model, g), { other: null }));
    };
    const got = [null, RED].map((color) => {
      const d = punched(color, 0.3), info = d && M.solidInfo(d), cap = 6 * 0.05 * 0.05 * Math.sin(Math.PI / 6);
      const red = d && [...d.faces.values()].filter((f) => f.color === RED).reduce((s, f) => s + M.faceArea(d, f), 0);
      // (two parts that overlap without being flush were always taken; of flush ones a face went missing and they were refused)
      return !!d && info.closed && near(info.volume, 0.08 + 0.096 - 0.2 * cap, 1e-6) && near(red, color ? 2 * (0.4 + 0.2 + 0.08) - 2 * cap : 0, 1e-6);
    });
    ok(got.join() === 'true,true', 'both parts stay whole beside the hole, and the paint covers what it did', got.join());
    ok([null, RED].every((color) => !punched(color, 0.9)), 'a hole through the place they share is still refused');
  });

  await part('Punch and Wood joint flush with a side keep the paint', async () => {
    const PU = await load('punch-solid.js'), W = await load('wood-joint.js');
    // a hole as wide as the board: its two sides lie in the board's, which leaves walls of no width in the cut
    const model = new M.Model(), board = box(model, [0, 0, 0], [0.6, 0.05, 0.018]), punch = box(model, [0.3, 0, 0.018], [0.34, 0.05, 0.068]);
    const faces = (iid, color) => model.change('paint', (m) => { for (const f of defOf(m, iid).faces.values()) f.color = color; });
    faces(board, RED);
    const r = PU.punchThrough(MF, trisOfPick(model, punch), trisOfPick(model, board));
    const d = made(model, r.tris, P.carryPaint(r.tris, bodiesOf(model, board), { other: null })), got = areas(d);
    ok(d && M.solidInfo(d).closed && got[RED] === 0.078 && got['-'] === 0.0018, 'Punch: the board stays red, the walls of the hole unpainted', JSON.stringify(got));
    // a housing right across a panel
    const side = box(model, [0, 1, 0], [0.6, 1.15, 0.018]), shelf = box(model, [0.1, 1, 0.018], [0.118, 1.15, 0.318]);
    faces(side, RED);
    const ta = trisOfPick(model, shelf), tb = trisOfPick(model, side), seat = W.findSeat(ta, tb, { M: MF });
    const j = W.jointSolids(MF, ta, tb, seat, { kind: 'housing', length: 0.006, gap: 0, bottomGap: 0 });
    const cut = P.cutByPaint(j.b, bodiesOf(model, side)), e = made(model, cut, P.carryPaint(cut, bodiesOf(model, side))), had = e ? areas(e) : {};
    ok(j.ok && e && M.solidInfo(e).closed && had[RED] > 0.19, 'Wood joint: the panel stays red', JSON.stringify([seat.ok, had]));
  });

  /** A slab whose top is 8 × 4 tiles, each showing one spot of the picture sheet (a palette texture), as a mesh with UVs. */
  const palette = async (model) => {
    const { Mesh } = await load('mesh.js');
    const NX = 8, NY = 4, pts = [], faces = [], at = (i, j) => i * (NY + 1) + j;
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) pts.push([(2 * i) / NX, j / NY, 0.1]);
    const low = [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]].map((p) => pts.push(p) - 1);
    for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) faces.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
    const row = (n, of) => Array.from({ length: n + 1 }, (_, k) => of(k));
    faces.push([low[0], low[3], low[2], low[1]], [low[0], low[1], ...row(NX, (k) => at(NX - k, 0))], [low[1], low[2], ...row(NY, (k) => at(NX, NY - k))],
      [low[2], low[3], ...row(NX, (k) => at(k, NY))], [low[3], low[0], ...row(NY, (k) => at(0, k))]);
    const mesh = Mesh.fromLists(pts, faces);
    mesh.addAttr('uv', 'corner', 2);
    const uv = mesh.attrArray('uv'), spot = (p) => [((Math.floor(p[0] / 0.25) + 3 * Math.floor(p[1] / 0.25)) % 8) / 8 + 0.0625, 0.5];
    mesh.fMat.fill(mesh.paintIndex(NAMED), 0, mesh.nf);
    for (let f = 0; f < mesh.nf; f++) {
      const hs = mesh.faceCorners(f), ps = hs.map((h) => mesh.pos(mesh.hV[h])), top = ps.every((p) => p[2] > 0.05), mid = [0, 1, 2].map((k) => ps.reduce((a, p) => a + p[k], 0) / ps.length);
      for (const h of hs) [uv[2 * h], uv[2 * h + 1]] = top ? spot(mid) : [0.03, 0.9];
    }
    const iid = model.change('mesh', (m) => m.place(m.root, m.newMeshDef(mesh, m.uniqueName('Tiles')).id, V.ident()));
    return { iid, spot };
  };
  /** How many points of the top (z = 0.1) of def d, of those `pick` takes, show another spot than their tile's (-1: none seen). */
  const offPicture = (d, at, spot, pick) => {
    let bad = 0, seen = 0;
    for (const f of d.faces.values()) for (const t of M.faceTris(d, f)) {
      const local = t.map((v) => d.verts.get(v)), ps = local.map((p) => V.apply(at, p));
      if (!ps.every((p) => Math.abs(p[2] - 0.1) < 1e-6)) continue;
      for (let i = 0; i < 12; i++) for (let j = 0; j < 12 - i; j++) {
        const u = (i + 0.31) / 12, w = (j + 0.34) / 12, mix = (q) => [0, 1, 2].map((k) => q[0][k] + (q[1][k] - q[0][k]) * u + (q[2][k] - q[0][k]) * w), p = mix(ps);
        if (!pick(p) || [p[0], p[1]].some((x) => Math.abs(x * 4 - Math.round(x * 4)) < 4e-3)) continue;
        seen++;
        const got = f.color?.startsWith('img:') ? M.imageUV(f.color, mix(local)) : [9, 9], right = spot(p);
        if (Math.abs(got[0] - right[0]) > 1e-3 || Math.abs(got[1] - right[1]) > 1e-3) bad++;
      }
    }
    return seen ? bad : -1;
  };

  await part('Punch and Stretch keep each picture of a textured mesh in its place', async () => {
    const PU = await load('punch-solid.js'), X = await load('stretch-solid.js');
    const model = new M.Model(), t = await palette(model);
    const r = PU.punchThrough(MF, trisOfPick(model, upright(model, ngon(1, 0.5, 0.3, 12), -0.2, 1)), trisOfPick(model, t.iid));
    const d = made(model, r.tris, P.carryPaint(r.tris, bodiesOf(model, t.iid), { other: null }));
    const holed = d ? offPicture(d, V.ident(), t.spot, () => true) : -1;
    ok(holed === 0, 'a hole in the slab: every tile of the top still shows its spot', String(holed));
    const s = new M.Model(), u = await palette(s), st = X.stretchOp(MF, s, [], u.iid, { axis: [1, 0, 0], at0: 1.2, at1: 1.4, length: 0.4 });
    const inst = s.root.insts.get(st.iid), kept = offPicture(s.def(inst.def), inst.m, u.spot, (p) => p[0] < 1.2);
    ok(kept === 0, 'Stretch: the start part keeps them', String(kept));
  });

  await part('Stretch: a line of paint on the cut gives the same paint all round', async () => {
    const X = await load('stretch-solid.js');
    const model = new M.Model(), g = box(model, [0, 0, 0], [1, 1, 1]);
    model.change('lines', (m) => {
      const d = defOf(m, g), local = V.invert(m.root.insts.get(g).m);
      for (const [p, q] of [[[1, 0], [1, 1]], [[0, 0], [0, 1]], [[0, 1], [1, 1]], [[0, 0], [1, 0]]]) M.addEdge(d, V.apply(local, [...p, 0.5]), V.apply(local, [...q, 0.5]));
      for (const [id, f] of [...d.faces]) if (f.loops[0].every((v) => Math.abs(V.apply(m.root.insts.get(g).m, d.verts.get(v))[2] - 0.5) < 1e-9)) d.faces.delete(id);
      for (const f of d.faces.values()) if (Math.abs(M.faceNormal(d, f)[2]) < 0.5) f.color = f.loops[0].every((v) => V.apply(m.root.insts.get(g).m, d.verts.get(v))[2] <= 0.5) ? RED : BLUE;
    });
    const r = X.stretchOp(MF, model, [], g, { axis: [0, 0, 1], at0: 0.5, at1: 0.7, length: 1 });
    const bad = wrongArea(model, r.iid, (p, n) => (Math.abs(n[2]) > 0.5 || Math.abs(p[2] - 1.5) < 1e-4 ? null : p[2] < 1.5 ? RED : BLUE));
    ok(r.closed && bad < 1e-6, 'the drawn-out section shows the paint just before the cut, on every side', String(bad));
  });

  await part('Wood joint: paint runs up to the shoulder', async () => {
    const W = await load('wood-joint.js');
    const model = new M.Model(), rail = box(model, [0, 0, 0], [2, 0.1, 0.05]), post = box(model, [2, 0, 0], [2.1, 0.1, 0.8]);
    model.change('paint', (m) => { for (const f of facing(defOf(m, rail), [0, 0, -1])) f.color = RED; });
    const ta = trisOfPick(model, rail), tb = trisOfPick(model, post), seat = W.findSeat(ta, tb, { M: MF });
    const j = W.jointSolids(MF, ta, tb, seat, { kind: 'rebate', length: 0.02, gap: 0, bottomGap: 0 });
    const cut = P.cutByPaint(j.a, bodiesOf(model, rail)), d = made(model, cut, P.carryPaint(cut, bodiesOf(model, rail)));
    /** What the underside of d shows at x, y. */
    const under = (x, y) => [...d.faces.values()].filter((f) => M.faceNormal(d, f)[2] < -0.99).find((f) => M.faceTris(d, f).some((t) => {
      const [a, b, c] = t.map((v) => d.verts.get(v)), side = (p, q) => Math.sign((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]));
      return side(a, b) === side(b, c) && side(b, c) === side(c, a);
    }))?.color || 'bare';
    const got = [1.9, 1.999, 1.9995].flatMap((x) => [0.017, 0.053, 0.083].map((y) => under(x, y)));
    ok(j.ok && got.every((c) => c === RED), 'the underside is red right up to the shoulder', got.join());
  });

  /** A mesh Boolean modifier on object `a`, taking object `b`. */
  const modified = async (model, a, b, kind = 'difference') => {
    const MD = await load('mesh/modifiers.js'), E = await load('mesh/mod-eval.js');
    const def = defOf(model, a), mods = MD.cleanMods([{ type: 'boolean', on: true, view: true, params: { op: kind, target: model.root.insts.get(b).def } }]);
    return MD.evaluate(def.mesh, mods, { refs: new Map([[0, E.resolveRef(model, { id: def.id }, MD.refsOf(mods)[0])]]), manifold: MF });
  };
  const meshAt = (model, mesh, at = V.ident()) => model.change('mesh', (m) => m.place(m.root, m.newMeshDef(mesh, m.uniqueName('Mesh')).id, at));

  await part('the Boolean modifier: a material shows at its size on the cut faces of a mesh with UVs', async () => {
    const PR = await load('mesh/primitives.js'), { material } = await load('render/materials.js');
    const model = new M.Model(), a = meshAt(model, PR.makePrimitive('cube', { size: 2 })), b = meshAt(model, PR.makePrimitive('cube', { size: 2 }), V.translation([1, 1, 1]));
    paintAll(model, a, 'mat:brick-red');
    const { mesh, notes } = await modified(model, a, b), uv = mesh.attrArray('uv'), T = mesh.triangulate();
    const look = material('brick-red'), tile = (look.node ? look.size : look.tex?.size) || [1, 1], rates = [];
    for (let t = 0; t < T.n; t++) {
      const hs = [0, 1, 2].map((k) => T.tri[3 * t + k]), ps = hs.map((h) => mesh.pos(mesh.hV[h])), mid = [0, 1, 2].map((k) => (ps[0][k] + ps[1][k] + ps[2][k]) / 3);
      // the three faces of the notch the cutter left
      if (!(uv && [0, 1, 2].some((k) => Math.abs(mid[k] - (k === 2 ? 1 : 0)) < 1e-6 && mid.every((x, q) => q === k || x > (q === 2 ? 1 : 0))))) continue;
      for (const [i, j] of [[0, 1], [1, 2]]) rates.push(Math.hypot((uv[2 * hs[j]] - uv[2 * hs[i]]) * tile[0], (uv[2 * hs[j] + 1] - uv[2 * hs[i] + 1]) * tile[1]) / V.dist(ps[i], ps[j]));
    }
    ok(!notes.length && rates.length >= 12 && rates.every((r) => Math.abs(r - 1) < 1e-3), 'one texture metre to a metre', JSON.stringify([rates.length, Math.min(...rates), Math.max(...rates)]));
    const plain = new M.Model(), c = meshAt(plain, PR.makePrimitive('cube', { size: 2 })), d = meshAt(plain, PR.makePrimitive('cube', { size: 2 }), V.translation([1, 1, 1]));
    const bare = await modified(plain, c, d);
    ok(!bare.notes.length && !bare.mesh.attrArray('uv'), 'unpainted, the result has no UV layer, as before', JSON.stringify(bare.notes));
  });

  await part('the Boolean modifier: parts left touching along a line are not refused', async () => {
    const { Mesh } = await load('mesh.js'), PR = await load('mesh/primitives.js');
    const boxes = (list) => {
      const pts = [], faces = [];
      for (const [lo, hi] of list) {
        const at = pts.length;
        for (const [i, j, k] of [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]) pts.push([i ? hi[0] : lo[0], j ? hi[1] : lo[1], k ? hi[2] : lo[2]]);
        for (const f of [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) faces.push(f.map((k) => at + k));
      }
      return Mesh.fromLists(pts, faces);
    };
    const model = new M.Model(), a = meshAt(model, PR.makePrimitive('cube', { size: 2 })), b = meshAt(model, boxes([[[0, 0, -1], [2, 2, 3]], [[-2, -2, -1], [0, 0, 3]]]));
    paintAll(model, a, RED); paintAll(model, b, BLUE);
    const { mesh, notes } = await modified(model, a, b);
    const T = mesh.triangulate();
    let volume = 0, open = 0;
    for (let t = 0; t < T.n; t++) { const [p, q, r] = [0, 1, 2].map((k) => mesh.pos(mesh.hV[T.tri[3 * t + k]])); volume += V.dot(p, V.cross(q, r)) / 6; }
    for (let h = 0; h < mesh.nh; h++) if (!mesh.heDead(h) && mesh.hTw[h] < 0) open++;
    ok(!notes.length && !open && near(volume, 4) && mesh.paints.join() === BLUE, 'two blocks that meet in one line, the cut faces in the cutter\'s paint', JSON.stringify([notes, open, volume, mesh.paints]));
  });

  await part('the Boolean modifier: painted stays closed where manifold leaves a triangle of no area', async () => {
    // a cube with an edge on a cylinder's axis, their ends flush: cutting along the flush ends then ran over that sliver twice
    const PR = await load('mesh/primitives.js');
    const model = new M.Model(), a = meshAt(model, PR.makePrimitive('cylinder')), b = meshAt(model, PR.makePrimitive('cube'), V.translation([-1, -1, 0]));
    paintAll(model, b, GREEN);
    for (const [kind, want] of [['union', 12.68217], ['difference', null], ['intersect', null]]) {
      const { mesh, notes } = await modified(model, a, b, kind), info = mesh.info();
      ok(!notes.length && info.closed && (want === null || near(info.volume, want, 1e-4)), `${kind}: the painted result is closed`, JSON.stringify([notes, info.boundary, info.volume]));
    }
  });

  await part('the Boolean modifier far from the object\'s origin keeps the first paint where two lie on each other', async () => {
    const model = new M.Model(), turn = V.rotation([0, 0, 1], 0.45), GOLD = '#d4a017', front = V.applyDir(turn, [0, -1, 0]);
    const turned = (lo, hi, color) => {
      const iid = upright(model, [[lo[0], lo[1]], [hi[0], lo[1]], [hi[0], hi[1]], [lo[0], hi[1]]].map(([x, y]) => V.apply(turn, [x, y, 0])), lo[2], hi[2] - lo[2]);
      model.change('paint', (m) => { for (const f of facing(defOf(m, iid), V.norm(V.applyDir(V.invert(m.root.insts.get(iid).m), front)))) f.color = color; });
      return iid;
    };
    const a = turned([0, 0, 0], [600, 2, 3], GOLD), b = turned([596, 0, 1], [599, 1, 2], BLUE);
    const n = V.norm(V.applyDir(V.invert(model.root.insts.get(a).m), front));
    model.change('mesh', (m) => m.toMesh(m.root, a));
    const { mesh, notes } = await modified(model, a, b, 'intersect'), T = mesh.triangulate(), got = {};
    const tris = Array.from({ length: T.n }, (_, t) => ({ ps: [0, 1, 2].map((k) => mesh.pos(mesh.hV[T.tri[3 * t + k]])), paint: mesh.facePaint(T.face[t]) }));
    const out = (ps) => V.dot(V.norm(V.cross(V.sub(ps[1], ps[0]), V.sub(ps[2], ps[0]))), n) > 0.999, d0 = Math.max(...tris.filter((t) => out(t.ps)).map((t) => V.dot(t.ps[0], n)));
    for (const t of tris) if (out(t.ps) && V.dot(t.ps[0], n) > d0 - 0.01) got[t.paint] = (got[t.paint] || 0) + V.len(V.cross(V.sub(t.ps[1], t.ps[0]), V.sub(t.ps[2], t.ps[0]))) / 2;
    ok(!notes.length && Object.keys(got).join() === GOLD && near(got[GOLD], 3, 1e-2), 'the shared front shows the first solid\'s gold', JSON.stringify(got));
  });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
