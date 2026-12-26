#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * MW.1742: a .3dm opened with exact surfaces keeps its layers, its colors and its hidden objects; they stay through the Surfaces
 * list's import, eyes and file, go with a solid into the model, and are written again into a .3dm. Without a browser.
 * The reading checks use fixtures/showcase/3dm-sampler.3dm, a file another library wrote (layers "Red", "Hidden" (switched off)
 * and "Red::Child"; a box on the hidden layer; blocks with parts on it). The writing checks build their file here with write3dm.
 *   node bin/test-modelcraft-3dm-layers.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const app = (p) => import(pathToFileURL(path.join(APP, p)).href);
let pass = 0, fail = 0;
const ok = (c, what, d) => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (d !== undefined ? ' - ' + JSON.stringify(d)?.slice(0, 300) : '')); } };
/** A part of the test that cannot even run (the code is not there) is one failure; the rest still run. */
const part = async (name, f) => { try { await f(); } catch (e) { ok(false, name + ': ' + (e && e.message)); } };

const N = await app('nurbs/index.js');
const G = await app('io/3dm/geom.js');
const { read3dm } = await app('io/3dm/index.js');
const { write3dm } = await app('io/3dm/write.js');
const { Session } = await app('nurbs-ui/session.js');
const { report3dm } = await app('nurbs-ui/panel.js');
const M = await app('model.js');

const sampler = new Uint8Array(fs.readFileSync(path.join(ROOT, 'fixtures/showcase/3dm-sampler.3dm')));
const D = N.doc;
const named = (doc, name) => doc.items.filter((i) => i.name === name);
const convert = (change) => { const m = read3dm(sampler); if (change) change(m); return N.from3dm.from3dm(m, G); };

await part('reading', () => {
  const { doc, report } = convert();
  const L = doc.layers || [];
  ok(L.map((l) => l.name).join() === 'Red,Hidden,Child', 'the layers come along', L);
  ok(L[0].color === '#c81e1e' && L[1].color === '#1e1ec8', 'with their colors', L);
  ok(L[1].hidden === true && !L[0].hidden && L[2].parent === 0 && D.layerPath(doc, 2) === 'Red::Child', 'the switched-off layer stays off and the child sits under its parent', L);
  const box = named(doc, 'Box');
  ok(box.length === 6 && box.every((i) => i.layer === 1 && D.itemHidden(doc, i) && !i.hidden), 'the box on the switched-off layer is there, hidden by its layer', box.length);
  ok(report.hidden === 5 && report.failed === 0, 'the report counts what came in hidden', report);
  ok(named(doc, 'Sphere').every((i) => D.itemColor(doc, i) === '#c81e1e' && !i.color && !D.itemHidden(doc, i)), 'by layer: the layer\'s color shows');
  ok(named(doc, 'Meshed box').every((i) => i.color === '#c87814') && named(doc, 'By material').every((i) => i.color === '#b48c3c'), 'by object and by material: its own color');
  const words = report3dm((k, v) => k + (v && v.n !== undefined ? ' ' + v.n : ''), report, 'a.3dm');
  ok(words.includes('nurbs.ui.3dm.kept_hidden 5') && !words.includes('nurbs.ui.3dm.hidden'), 'the status line says they came in hidden, not that they were left out', words);
});

await part('hidden objects and blocks', () => {
  const only = (m, name) => m.objects.filter((o) => o.attrs.name === name);
  const a = convert((m) => { only(m, 'Sphere')[0].attrs.visible = false; only(m, 'Circle')[0].attrs.mode = 1; });
  ok(named(a.doc, 'Sphere').length === 1 && named(a.doc, 'Sphere')[0].hidden === true, 'a hidden surface comes in hidden', named(a.doc, 'Sphere'));
  ok(named(a.doc, 'Circle').length === 1 && named(a.doc, 'Circle')[0].hidden === true && a.report.curves === 11, 'a hidden curve comes in hidden', a.report);
  ok(a.report.hidden === 7, 'both are counted', a.report);
  // a hidden block placement hides what it places; by parent takes the placement's color
  const b = convert((m) => {
    const inBlock = new Set([...m.blocks.values()].flatMap((x) => x.objects));
    for (const o of m.objects) {
      if (o.geom.cls === 'instanceRef' && !inBlock.has(o.attrs.id)) Object.assign(o.attrs, { visible: false, colorSource: 1, color: [1, 2, 3, 0] });
      if (inBlock.has(o.attrs.id)) Object.assign(o.attrs, { colorSource: 3, layer: 0 });
    }
  });
  const placed = b.doc.items.filter((i) => i.color === '#010203');
  ok(placed.length > 0 && placed.every((i) => i.hidden === true), 'what a hidden block places is hidden, and "by parent" takes the block\'s color', placed.length);
  const plain = convert();
  ok(b.doc.items.length === plain.doc.items.length, 'nothing is left out either way', [b.doc.items.length, plain.doc.items.length]);
});

await part('the doc, untrusted', () => {
  const curve = { deg: 1, knots: [0, 0, 1, 1], cvs: [[0, 0, 0], [1, 0, 0]] };
  const d = D.cleanDoc({ format: D.FORMAT, version: 1, unit: 'mm', links: [],
    layers: [{ name: 'A\u0007', color: 'red', parent: 1 }, { name: 'B', color: '#ABCDEF', parent: 0, hidden: 'yes' }, null],
    items: [{ id: 'c1', kind: 'curve', curve, layer: 9, color: 'url(x)' }, { id: 'c2', kind: 'curve', curve, layer: 1, color: '#00FF00' }] });
  ok(d.layers.length === 3 && d.layers[0].name === 'A' && !('color' in d.layers[0]) && d.layers[1].color === '#abcdef' && !d.layers[1].hidden, 'bad layer fields are cleaned', d.layers);
  ok(d.items[0].layer === undefined && d.items[0].color === undefined && d.items[1].layer === 1 && d.items[1].color === '#00ff00', 'a layer that is not there and a bad color are dropped', d.items);
  ok(D.layerHidden(d, 0) === false && D.layerPath(d, 0) === 'B::A', 'layers that name each other as parents do not loop', D.layerPath(d, 0));
  ok(!('layers' in D.cleanDoc(D.newDoc())), 'a set with no layers is written as before');
});

await part('the list: import, eyes, the file', () => {
  const S = new Session(N);
  const { doc } = convert();
  S.importDoc(doc);
  const count = (f) => S.doc.items.filter(f).length;
  ok(S.doc.layers?.length === 3 && named(S.doc, 'Box').every((i) => i.layer === 1) && named(S.doc, 'Meshed box')[0].color === '#c87814', 'import keeps layers and colors', S.doc.layers);
  S.importDoc(doc);
  ok(S.doc.layers.length === 3, 'the same file again joins the same layers', S.doc.layers);
  const other = D.cleanDoc({ ...doc, layers: doc.layers.map((l) => (l.name === 'Red' ? { ...l, color: '#000001' } : l)) });
  S.importDoc(other);
  ok(S.doc.layers.map((l) => l.name).join() === 'Red,Hidden,Child,Red (2),Child' && S.doc.layers[0].color === '#c81e1e', 'a layer that differs comes in beside the one there', S.doc.layers);
  S.undo(); S.undo();
  const shown = () => count((i) => !D.itemHidden(S.doc, i)), was = shown();
  ok(S.setLayerHidden(1, false) && shown() > was && named(S.doc, 'Box').every((i) => !D.itemHidden(S.doc, i)), 'the layer\'s eye shows what is on it', [was, shown()]);
  ok(S.setLayerHidden(0, true) && D.layerHidden(S.doc, 2), 'a layer off takes the layers under it');
  S.undo();
  const solid = S.doc.solids.find((b) => b.name === 'Box');
  ok(S.setSolidHidden(solid.id, true) && named(S.doc, 'Box').every((i) => i.hidden === true), 'the solid\'s eye hides all its faces');
  S.setSolidHidden(solid.id, false);
  ok(named(S.doc, 'Box').every((i) => !('hidden' in i)), 'and shows them again');
  const back = D.fromJSON(D.toJSON(S.doc));
  ok(JSON.stringify(back.layers) === JSON.stringify(S.doc.layers) && back.items.every((it, k) => it.layer === S.doc.items[k].layer && it.color === S.doc.items[k].color && it.hidden === S.doc.items[k].hidden), 'saved and opened again, nothing is lost');
});

await part('a .3dm saved again', () => {
  const S = new Session(N);
  S.importDoc(convert().doc);
  const sphere = named(S.doc, 'Sphere')[0];
  S.setHidden(sphere.id, true);
  const box = S.doc.solids.find((b) => b.name === 'Box');
  const own = named(S.doc, 'Meshed box')[0];
  const lone = D.add(S.doc, 'curve', named(S.doc, 'Circle')[0].curve, { name: 'No layer' });
  const out = N.to3dm.to3dm(lone.doc);
  const bytes = write3dm({ application: 'test', objects: out.objects, layers: out.layers });
  const m = read3dm(bytes);
  ok(m.layers.map((l) => l.name).join() === 'Red,Hidden,Child,Default' && m.unreadable === 0, 'the layers are written, and one for what had none', m.layers.map((l) => l.name));
  ok(m.layers[1].visible === false && m.layers[0].visible === true && m.layers[2].path === 'Red::Child' && m.layers[0].color.slice(0, 3).join() === '200,30,30', 'off, parent and color', m.layers);
  const obj = (name) => m.objects.filter((o) => o.attrs.name === name);
  ok(obj('Sphere').length === 1 && obj('Sphere')[0].attrs.visible === false && obj('Sphere')[0].attrs.mode === 1, 'a hidden object is written hidden', obj('Sphere')[0]?.attrs);
  ok(obj('Box').length === 1 && obj('Box')[0].attrs.layer === 1 && obj('Box')[0].attrs.visible === true && box.faces.length === 6, 'what only its layer hides stays visible on that layer', obj('Box')[0]?.attrs);
  ok(own.color === '#c87814' && obj('Meshed box')[0].attrs.colorSource === 1 && obj('Meshed box')[0].attrs.color.slice(0, 3).join() === '200,120,20', 'an own color is written by object');
  const again = N.from3dm.from3dm(m, G).doc;
  const hiddenNames = (d) => [...new Set(d.items.filter((i) => D.itemHidden(d, i)).map((i) => i.name))].sort().join();
  ok(hiddenNames(again) === hiddenNames(lone.doc), 'read again, the same things are hidden', [hiddenNames(again), hiddenNames(lone.doc)]);
  ok(D.itemColor(again, named(again, 'Cylinder')[0]) === '#c81e1e' && named(again, 'Meshed box')[0].color === '#c87814', 'and show in the same colors');
});

await part('black, and no color at all', () => {
  const black = convert((m) => { for (const o of m.objects) if (o.attrs.name === 'Sphere') Object.assign(o.attrs, { colorSource: 1, color: null }); });
  ok(named(black.doc, 'Sphere').every((i) => i.color === '#000000'), 'black by object (not written in the record) is black, not the layer\'s color', named(black.doc, 'Sphere')[0]?.color);
  // a set with no layers and no colors, saved and opened again, is still without them
  let doc = D.add(D.newDoc(), 'curve', { deg: 1, knots: [0, 0, 1, 1], cvs: [[0, 0, 0], [10, 0, 0]] }, { name: 'L' }).doc;
  const again = (d) => { const out = N.to3dm.to3dm(d); return N.from3dm.from3dm(read3dm(write3dm({ objects: out.objects, layers: out.layers })), G).doc; };
  const one = again(doc);
  ok(!one.layers && one.items.length === 1 && D.itemColor(one, one.items[0]) === null, 'no layers, no color: nothing turns black', [one.layers, one.items[0]?.color]);
  // beside real layers the stand-in layer comes back, still without a color
  const S = new Session(N);
  S.importDoc(convert().doc);
  const two = again(D.add(S.doc, 'curve', doc.items[0].curve, { name: 'Loose' }).doc), loose = named(two, 'Loose')[0];
  ok(two.layers[loose.layer].name === 'Default' && !two.layers[loose.layer].color && D.itemColor(two, loose) === null, 'the added "Default" layer has no color of its own', two.layers[loose.layer]);
});

await part('files saved before, deep and crowded layers', () => {
  const line = { deg: 1, knots: [0, 0, 1, 1], cvs: [[0, 0, 0], [10, 0, 0]] };
  const doc = D.add(D.newDoc(), 'curve', line, { name: 'L' }).doc;
  const m = read3dm(write3dm({ objects: N.to3dm.to3dm(doc).objects, layers: [{ name: 'Default', color: [0, 0, 0] }] }));
  // as the writer marked it before this change
  m.layers[0].id = '4D573934-0001-4CC0-9D00-000000000001';
  const old = N.from3dm.from3dm(m, G).doc;
  ok(!old.layers && D.itemColor(old, old.items[0]) === null, 'a file saved before does not open black', [old.layers, old.items[0]?.color]);
  const real = N.from3dm.from3dm(read3dm(write3dm({ objects: N.to3dm.to3dm(doc).objects, layers: [{ name: 'Default', color: [0, 0, 0] }] })), G).doc;
  ok(real.layers?.[0].color === '#000000', 'a black "Default" layer written now stays black', real.layers);
  const walls = N.from3dm.from3dm(read3dm(write3dm({ objects: N.to3dm.to3dm(doc).objects, layers: [{ name: 'Walls' }] })), G).doc;
  ok(walls.layers?.[0].name === 'Walls', 'a lone layer with a name of its own is kept', walls.layers);
  const deep = Array.from({ length: 70 }, (_, i) => ({ name: 'n' + i, ...(i ? { parent: i - 1 } : { hidden: true }) }));
  const far = N.from3dm.from3dm(read3dm(write3dm({ objects: N.to3dm.to3dm(doc).objects.map((o) => ({ ...o, layer: 69 })), layers: deep })), G).doc;
  ok(D.itemHidden(far, far.items[0]), 'seventy layers under one that is off: still hidden');
  const S = new Session(N);
  const many = { ...doc, layers: Array.from({ length: 5000 }, (_, i) => ({ name: 'A', color: '#' + (i + 1).toString(16).padStart(6, '0') })) };
  const t0 = performance.now();
  S.importDoc(many);
  ok(S.doc.layers.length === 5000 && new Set(S.doc.layers.map((l) => l.name)).size === 5000 && performance.now() - t0 < 20000, '5,000 layers of one name merge in good time', Math.round(performance.now() - t0));
  S.importDoc(many);
  ok(S.doc.layers.length === 5000, 'and the same again adds none', S.doc.layers.length);
  const loop = new Session(N);
  loop.importDoc({ ...doc, items: doc.items.map((i) => ({ ...i, layer: 1 })), layers: [{ name: 'A', parent: 1, hidden: true }, { name: 'B', parent: 0 }] });
  ok(D.itemHidden(loop.doc, loop.doc.items[0]), 'layers that name each other as parents do not switch on what was off', loop.doc.layers);
});

await part('commands keep the look', () => {
  const S = new Session(N);
  S.importDoc(convert().doc);
  const look = { layer: 0, color: '#123456' };
  let d = D.add(D.newDoc(), 'curve', { deg: 1, knots: [0, 0, 1, 1], cvs: [[0, 0, 0], [10, 0, 0]] }).doc;
  d = { ...d, layers: S.doc.layers, items: d.items.map((i) => ({ ...i, ...look, hidden: true })) };
  const cut = N.tools.run(d, 'curve.split', { curves: [d.items[0].id], at: 0.5 }, {}).doc;
  ok(cut.items.length === 2 && cut.items.every((i) => i.layer === 0 && i.color === '#123456' && i.hidden === true), 'both halves of a split curve', cut.items.map((i) => [i.layer, i.color, i.hidden]));
  const a = N.solid.box(D.newDoc(), { size: [10, 10, 10] });
  const b = N.solid.box(a.doc, { size: [10, 10, 10], corner: [5, 5, 5] });
  const painted = { ...b.doc, layers: S.doc.layers, items: b.doc.items.map((i) => ({ ...i, ...(N.solid.solid(b.doc, a.id).faces.includes(i.id) ? look : { layer: 1 }) })) };
  const u = N.solid.boolean(null, painted, a.id, b.id, 'union');
  const faces = N.solid.facesOf(u.doc, u.id);
  ok(faces.some((i) => i.layer === 0 && i.color === '#123456') && faces.every((i) => !D.itemHidden(u.doc, i)), 'a Boolean keeps each face\'s color, and its result shows', faces.map((i) => [i.layer, i.color]));
  ok(faces.filter((i) => i.layer === undefined).every((i) => i.color === '#1e1ec8'), 'a face from a layer that is off keeps the color, not the layer', faces.map((i) => [i.layer, i.color]));
});

await part('into the model', async () => {
  const B = await app('surfaces-bake-mc.js');
  const S = new Session(N);
  S.importDoc(convert().doc);
  const box = S.doc.solids.find((b) => b.name === 'Box'), meshed = S.doc.solids.find((b) => b.name === 'Meshed box');
  const model = new M.Model();
  const bake = (b) => {
    const mesh = N.solid.mesh(S.doc, b.id, { tol: 0.05 });
    const look = B.solidLook(N, S.doc, b.faces, mesh.triFace);
    let inst, said;
    model.change('bake', (m) => {
      const polys = [];
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const loops = [[0, 1, 2].map((k) => { const v = mesh.indices[i + k] * 3; return [0, 1, 2].map((d) => mesh.positions[v + d] / 1000); })];
        polys.push({ loops, color: look.paint[i / 3] || undefined });
      }
      const def = M.meshDef(m, polys, b.name), root = m.context([]).def, iid = m.place(root, def.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      said = B.markBaked(m, root, iid, look);
      inst = root.insts.get(iid);
    });
    return { look, inst, said, mesh };
  };
  const a = bake(box);
  ok(a.look.paint.length === a.mesh.indices.length / 3 && a.look.paint.every((c) => c === '#1e1ec8'), 'the faces take the layer\'s color', a.look.paint.slice(0, 3));
  ok(a.inst.tag === 'Hidden' && model.tag('Hidden')?.hidden === true && a.said === 'tag' && !a.inst.hidden, 'the layer becomes a tag, switched off as the layer was', [a.inst, model.tags]);
  const c = bake(meshed);
  ok(c.inst.tag === 'Red' && !model.tag('Red').hidden && c.said === null && c.look.paint.every((x) => x === '#c87814'), 'a shown solid with its own color', [c.inst, c.said]);
  S.setSolidHidden(meshed.id, true);
  const h = bake(meshed);
  ok(h.said === 'hidden' && h.inst.hidden === true && model.tags.length === 2, 'a hidden solid goes in hidden, not left out', [h.inst, model.tags]);
  model.tag('Hidden').hidden = false; delete model.tag('Hidden').hidden;
  const t = bake(box);
  ok(t.said === 'hidden' && t.inst.hidden === true, 'its layer off while the tag of that name shows: the group itself is hidden', t.inst);
  S.setSolidHidden(box.id, true);
  model.tag('Hidden').hidden = true;
  const both = bake(box);
  ok(both.said === 'both' && both.inst.hidden === true, 'hidden itself and under a tag that is off: both are said', [both.said, both.inst]);
  S.setSolidHidden(box.id, false);
  const mixed = { ...S.doc, items: S.doc.items.map((i) => (i.id === box.faces[0] ? i : box.faces.includes(i.id) ? { ...i, layer: 0 } : i)) };
  const lead = B.solidLook(N, mixed, box.faces, [0, 1]);
  ok(lead.tag === 'Red' && !lead.tagHidden && !lead.hidden, 'one face on a layer that is off does not take the whole solid with it', lead);
  const fresh = new M.Model();
  fresh.change('tag', (m) => { const root = m.context([]).def, def = M.meshDef(m, [[[0, 0, 0], [1, 0, 0], [0, 1, 0]]], 'x'), iid = m.place(root, def.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); B.markBaked(m, root, iid, a.look); });
  ok(fresh.tags.length === 1 && fresh.undo() && fresh.tags.length === 0, 'Undo takes the new tag away with the group', fresh.tags);
});

await part('drawn', async () => {
  const { NurbsDisplay } = await app('nurbs-ui/display.js');
  // just enough of three.js for a shaded draw
  class Color { constructor(c) { this.c = c; } setHex(c) { this.c = c; } }
  class Obj { constructor(g, m) { this.geometry = g; this.material = m; this.userData = {}; this.children = []; this.visible = true; } add(o) { this.children.push(o); } remove(o) { this.children = this.children.filter((x) => x !== o); } }
  class Mat { constructor(o) { this.color = new Color(o.color); } dispose() {} }
  class Geo { constructor() { this.userData = {}; this.a = {}; } setAttribute(k, v) { this.a[k] = v; return this; } setIndex() {} dispose() {} }
  const T = { Group: Obj, Line: class extends Obj { get isLine() { return true; } }, Mesh: class extends Obj { get isMesh() { return true; } }, Points: Obj, LineBasicMaterial: Mat, MeshStandardMaterial: Mat, PointsMaterial: Mat, BufferGeometry: Geo, BufferAttribute: class { constructor(a) { this.array = a; } }, DoubleSide: 2 };
  const S = new Session(N);
  S.importDoc(convert().doc);
  const show = new NurbsDisplay(T, N, new Obj());
  show.draw(S.doc);
  const of = (name) => show.cache.get(named(S.doc, name)[0].id).obj;
  ok(of('Sphere').visible && of('Sphere').material.color.c === 0xc81e1e, 'a surface shows in its layer\'s color', of('Sphere').material.color.c);
  ok(of('Meshed box').material.color.c === 0xc87814 && of('Circle').material.color.c === 0xc81e1e, 'its own color, and curves too');
  ok(of('Square').material.color.c === 0x6b7280, 'black is drawn dark grey, so it shows on a dark ground', of('Square').material.color.c);
  ok(!of('Box').visible, 'what is on a layer that is off does not show');
  const was = of('Box');
  S.setLayerHidden(1, false); show.draw(S.doc);
  ok(of('Box') === was && was.visible, 'the layer switched on shows it, without building it again');
});

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
