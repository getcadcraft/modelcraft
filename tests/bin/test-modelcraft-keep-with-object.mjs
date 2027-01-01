#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-keep-with-object.mjs: what an object carries stays with it (model.js): its class, data, pins and turning point when a row is
 * dragged into another group in the Outliner; its pictures and its tag's color when it is pasted into another model, where it does not land in
 * a folder that only has the same number. And Paste takes the newest copy, also when that one is too large for the browser's store
 * (clip-store.js). Without a browser.
 *
 *   node bin/test-modelcraft-keep-with-object.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' - ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400))); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { Model, addPolygon, imagePaint, imageId, isImagePaint } = await load('model.js');
const { storeClip, clipToPaste } = await load('clip-store.js');
const { keepMine, loadMine } = await load('shapes-shelf-extra.js');

const at = (x = 0, y = 0, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
/** A cube of 1 m. */
function cube(def) {
  const q = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  for (const f of [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) addPolygon(def, f.map((i) => q[i]));
}
const RED = '#cc3311', GREEN = '#22aa44', BLUE = '#2255aa';

// ── a row dragged into another group ──
{
  const m = new Model(), wall = m.newDef('group', 'Wall'), house = m.newDef('group', 'House');
  cube(wall); cube(house);
  const i = m.place(m.root, wall.id, at(1, 2, 3)), h = m.place(m.root, house.id, at(10));
  const carries = { name: 'North', color: RED, tag: 'Walls', ifcClass: 'wall', ifcStatus: 'new', ifc: { cls: 'IfcWall', mark: 'W1' }, userText: [{ key: 'Cost', value: '12' }], pins: ['x'], pivot: [0.5, 0.5, 0], link: 'a:b' };
  Object.assign(m.root.insts.get(i), structuredClone(carries));
  m.root.insts.get(i).colorSplit = 99;   // the numbers of parts made from it, in the group it leaves
  m.ensureTags();
  m.setFolder(m.root, [i], m.addFolder('Outside'));
  const box = JSON.stringify(m.bbox());
  const id = m.change('Move', (n) => n.moveTo([], i, [h])), now = m.def(house.id).insts.get(id), lost = Object.keys(carries).filter((k) => JSON.stringify(now[k]) !== JSON.stringify(carries[k]));
  ok(!lost.length, 'a row dragged into another group keeps its class, data, pins and turning point', lost.join(', '));
  ok(!('colorSplit' in now), 'but not the link to parts that stay behind', now.colorSplit);
  ok(!now.folder && JSON.stringify(m.bbox()) === box && now.def === wall.id, 'it stays where it was in the model, and out of the folder of the group it left', now);
  const again = new Model();
  again.load(JSON.parse(JSON.stringify(m.toJSON())));
  const kept = [...again.def(house.id).insts.values()][0];
  ok(kept.ifcClass === 'wall' && kept.userText?.[0].value === '12' && kept.pivot?.[0] === 0.5, 'also after saving and opening', kept);
}

// ── paste into another model ──
{
  const m = new Model(), g = m.newDef('group', 'Part');
  cube(g);
  const i = m.place(m.root, g.id, at());
  m.addTag('Steel'); m.setTagColor('Steel', BLUE); m.addTag('Unused'); m.setTagColor('Unused', GREEN);
  m.setTag(m.root, [i], 'Steel');
  const own = m.addFolder('Mine');
  m.setFolder(m.root, [i], own);
  const clip = JSON.parse(JSON.stringify(m.copyClip([], [{ t: 'i', id: i }])));
  const other = new Model(), theirs = other.addFolder('Theirs');
  other.change('Paste', (n) => n.pasteClip([], clip, clip.m));
  const got = [...other.root.insts.values()][0];
  ok(own === theirs && !got.folder, 'pasted into another model it is in no folder there', [own, theirs, got.folder]);
  ok(got.tag === 'Steel' && other.tag('Steel')?.color === BLUE && !other.tag('Unused'), 'and its tag comes with its color', other.tags);
  const had = new Model();
  had.addTag('steel'); had.setTagColor('steel', GREEN);
  had.change('Paste', (n) => n.pasteClip([], clip, clip.m));
  ok(had.tags.length === 1 && had.tag('Steel').color === GREEN, 'a tag that is there already keeps its own color', had.tags);
  m.change('Paste', (n) => n.pasteClip([], clip, at(4)));
  ok([...m.root.insts.values()].every((x) => x.folder === own) && m.tags.length === 2, 'pasted into its own model it stays in its folder', [...m.root.insts.values()].map((x) => x.folder));
  for (const tags of ['x', [null, 5, { name: 3 }, { name: 'Steel', color: 'url(x)' }, { name: 'Ghost', color: RED }]]) {
    const n = new Model();
    n.change('Paste', (x) => x.pasteClip([], { ...clip, tags }, clip.m));
    ok(n.tags.length === 1 && !n.tag('Steel').color, 'a clipboard with wrong tags does no harm', n.tags);
  }
}

// ── pictures ──
const WOOD = Buffer.from('a picture of wood, 1').toString('base64'), TILE = Buffer.from('a picture of tiles, 2').toString('base64');
const paintsOf = (m) => { const out = []; m.walk((d) => { if (d.mesh) { for (const c of d.mesh.paints) out.push(c); } else for (const f of d.faces.values()) out.push(f.color); for (const i of d.insts.values()) out.push(i.color); }); for (const i of m.root.insts.values()) out.push(i.color); return [...new Set(out.filter(isImagePaint))]; };
const picturesOf = (m) => paintsOf(m).map((c) => m.images.get(imageId(c))?.data || 'none').sort();
{
  const m = new Model(), wood = m.addImage({ name: 'wood', mime: 'image/png', data: WOOD }), tile = m.addImage({ name: 'tile', mime: 'image/png', data: TILE }), paint = (id) => imagePaint(id, [1, 0, 0, 0], [0, 1, 0, 0], RED);
  m.addImage({ name: 'unused', mime: 'image/png', data: 'AAAA' });
  const g = m.newDef('group', 'Table'), top = m.newDef('group', 'Top');
  cube(g); cube(top);
  [...g.faces.values()][0].color = paint(wood);
  const inner = m.place(g, top.id, at(2)), i = m.place(m.root, g.id, at());
  g.insts.get(inner).color = paint(tile);
  m.toMesh(g, inner);
  const clip = JSON.parse(JSON.stringify(m.copyClip([], [{ t: 'i', id: i }])));
  const other = new Model();
  other.change('Paste', (n) => n.pasteClip([], clip, clip.m));
  ok(clip.images.length === 2 && picturesOf(other).join() === [WOOD, TILE].sort().join(), 'pasted into another model it brings its pictures', { clip: clip.images?.map((x) => x.name), there: picturesOf(other) });
  ok(other.imagesJSON().length === 2, 'and they are saved with that model', other.imagesJSON().map((x) => x.name));
  // the other model already has another picture under that id, and the tiles under an id of its own
  const busy = new Model();
  busy.images.set(wood, { name: 'sky', mime: 'image/png', data: 'BBBB', avg: null });
  busy.images.set('mine', { name: 'tiles', mime: 'image/png', data: TILE, avg: null });
  busy.change('Paste', (n) => n.pasteClip([], clip, clip.m));
  ok(picturesOf(busy).join() === [WOOD, TILE].sort().join() && busy.images.get(wood).data === 'BBBB' && busy.images.size === 3, 'also where its ids are taken: the pictures there stay', { got: picturesOf(busy), ids: [...busy.images.keys()] });
  const count = m.images.size;
  m.change('Paste', (n) => n.pasteClip([], clip, at(0, 9)));
  ok(m.images.size === count, 'pasted into its own model it adds none', m.images.size);
  m.images.get(wood).data = 'CCCC';   // edited after the copy (MW.1416)
  m.change('Paste', (n) => n.pasteClip([], clip, at(0, 9)));
  ok(m.images.size === count && m.images.get(wood).data === 'CCCC', 'and an edited picture stays as edited', [...m.images.values()].map((x) => x.name));
  for (const images of ['x', [null, 7, { id: 'a' }, { id: wood, mime: 'text/html', data: WOOD }, { id: tile, mime: 'image/png', data: '<svg>' }]]) {
    const n = new Model();
    n.change('Paste', (x) => x.pasteClip([], { ...clip, images }, clip.m));
    ok(n.images.size === 0 && n.root.insts.size === 1, 'a clipboard with wrong pictures does no harm', [...n.images]);
  }
}

// ── the clipboard ──
/** A browser store that holds at most `max` characters. */
const shelf = (max) => { const at = new Map(); return { getItem: (k) => at.get(k) ?? null, setItem(k, v) { if (v.length > max) throw new Error('QuotaExceededError'); at.set(k, v); }, removeItem: (k) => at.delete(k) }; };
{
  const clip = (name, more = {}) => ({ format: 'modelcraft-clip', version: 1, source: 'tab1', top: { name }, defs: [], ...more }), named = (c) => c?.top.name;
  const s = shelf(400);
  let own = clip('small'), kept = storeClip(s, own);
  ok(named(clipToPaste(s, own, kept.text)) === 'small' && named(clipToPaste(s, null, '')) === 'small' && !kept.left, 'a copy is pasted here and in another tab', kept);
  own = clip('large', { defs: ['x'.repeat(500)] }); kept = storeClip(s, own);
  ok(named(clipToPaste(s, own, kept.text)) === 'large' && kept.left === 'all', 'a copy too large for the store is pasted, and not the one copied before it', named(clipToPaste(s, own, kept.text)));
  ok(clipToPaste(s, null, '') === null, 'another tab is not given the older copy either', named(clipToPaste(s, null, '')));
  storeClip(s, clip('theirs', { source: 'tab2' }));
  ok(named(clipToPaste(s, own, kept.text)) === 'theirs', 'a later copy in another tab is the newest', named(clipToPaste(s, own, kept.text)));
  own = clip('pictures', { images: [{ id: 'a', data: 'A'.repeat(500) }] }); kept = storeClip(s, own);
  ok(clipToPaste(s, own, kept.text) === own && named(clipToPaste(s, null, '')) === 'pictures' && !clipToPaste(s, null, '').images && kept.left === 'pictures', 'pictures too large for the store: this tab pastes them, another tab gets the object without', kept);
  for (const none of [null, { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } }]) {
    kept = storeClip(none, own);
    ok(clipToPaste(none, own, kept.text) === own && clipToPaste(none, null, '') === null, 'without a store this tab still pastes', kept);
  }
  s.setItem('modelcraft.clipboard', '{"format":"other"}');
  ok(clipToPaste(s, null, '') === null && clipToPaste(s, own, 'x') === own, 'what is not a copy is passed over', clipToPaste(s, null, ''));
  const room = shelf(1e7), pictures = (n) => clip('pictures', { images: [{ id: 'a', data: 'A'.repeat(n) }] });
  ok(storeClip(room, pictures(1e6)).left === '' && storeClip(room, pictures(3e6)).left === 'pictures' && !clipToPaste(room, null, '').images, 'pictures never take more than part of the store, where every app keeps its settings');
  const kept1 = (n) => { const k = shelf(1e7), r = keepMine(k, 'A', pictures(n)); return [r.ok, !!r.plain, !!loadMine(k)[0]?.clip.images].join(); };
  ok(kept1(1000) === 'true,false,true' && kept1(1600000) === 'true,true,false', 'a shape is kept with its pictures, or without them when they are too large, and says so', [kept1(1000), kept1(1600000)]);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
