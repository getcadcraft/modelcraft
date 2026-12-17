#!/usr/bin/env node
// Components with attributes and formulas (ModelCraft, dev/comp-attrs.js): node bin/test-modelcraft-attrs.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const I18N = await import(path.join(APP, 'i18n.js'));
I18N.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await import(path.join(APP, 'model.js'));
const A = await import(path.join(APP, 'comp-attrs.js'));
const D = await import(path.join(APP, 'dynamic.js'));
const { translation, mmul } = await import(path.join(APP, 'vec.js'));

let n = 0, bad = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('FAIL', msg); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) < tol;
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const throws = (fn, re, msg) => { try { fn(); ok(false, msg + ' (no error)'); } catch (e) { ok(re.test(e.message), msg + ': ' + e.message); } };

/** A cabinet in millimeters, parts as groups: two sides 18 thick, a shelf and a door. 600 wide, 300 deep, 800 high. */
function cabinet(model) {
  model.units = 'mm';
  const box = (w, d, h, name) => {
    const g = model.newDef('group', name);
    const P = (x, y, z) => [x / 1000, y / 1000, z / 1000];
    const q = (...pts) => M.addPolygon(g, pts);
    q(P(0, 0, 0), P(0, d, 0), P(w, d, 0), P(w, 0, 0)); q(P(0, 0, h), P(w, 0, h), P(w, d, h), P(0, d, h));
    q(P(0, 0, 0), P(w, 0, 0), P(w, 0, h), P(0, 0, h)); q(P(w, 0, 0), P(w, d, 0), P(w, d, h), P(w, 0, h));
    q(P(w, d, 0), P(0, d, 0), P(0, d, h), P(w, d, h)); q(P(0, d, 0), P(0, 0, 0), P(0, 0, h), P(0, d, h));
    return g;
  };
  const c = model.newDef('component', 'Cabinet');
  const at = (def, x, y, z, name) => { const iid = model.place(c, def.id, translation([x / 1000, y / 1000, z / 1000])); c.insts.get(iid).name = name; return iid; };
  const side = box(18, 300, 800, 'Side');
  const ids = { left: at(side, 0, 0, 0, 'Left'), right: at(side, 582, 0, 0, 'Right'), shelf: at(box(564, 300, 18, 'Shelf'), 18, 0, 200, 'Shelf'), door: at(box(600, 18, 800, 'Door'), 0, -18, 0, 'Door') };
  return { c, ids };
}
const table = (ids) => ({
  list: [
    { name: 'width', kind: 'length', text: '600', axis: 'x' },
    { name: 'height', kind: 'length', text: '800', axis: 'z' },
    { name: 'shelves', kind: 'number', text: 'floor(height / 400mm)' },
    { name: 'doors', kind: 'choice', text: 'one', choices: ['one', 'none'] },
    { name: 'finish', kind: 'choice', text: 'white', choices: ['white', 'oak'] },
  ],
  rules: [
    { part: ids.right, prop: 'pos', axis: 'x', text: 'width - 18' },
    { part: ids.shelf, prop: 'size', axis: 'x', text: 'width - 2 * 18mm' },
    { part: ids.shelf, prop: 'copies', axis: 'z', text: 'shelves' },
    { part: ids.shelf, prop: 'spacing', axis: 'z', text: '(height - 18) / (shelves + 1)' },
    { part: ids.door, prop: 'hidden', text: 'doors = none' },
    { part: ids.door, prop: 'size', axis: 'x', text: 'width' },
    { part: ids.door, prop: 'material', text: 'finish = oak ? #b08050 : #ffffff' },
  ],
});
const partsNamed = (model, def, name) => D.partsOf(model, def).filter((p) => p.inst.name === name);
const size = (p, k) => (p.box.max[k] - p.box.min[k]) * 1000;

const model = new M.Model();
let c, ids, place;
model.change('make', (m) => { ({ c, ids } = cabinet(m)); c.attrs = A.cleanAttrs(table(ids)); place = m.place(m.root, c.id, I); });
ok(c.attrs.rules.length === 7 && c.attrs.list.length === 5, 'the table is kept');

const build = (values) => model.change('b', (m) => A.buildParam(m, c, values, m.uniqueName('Cabinet')));
const wide = build({ width: '900', height: '2000', doors: 'none', finish: 'oak' });
ok(partsNamed(model, wide, 'Left').every((p) => near(size(p, 0), 18)) && partsNamed(model, wide, 'Right').every((p) => near(size(p, 0), 18)), 'the sides stay 18 thick');
ok(near(partsNamed(model, wide, 'Right')[0].box.min[0] * 1000, 882), 'the right side ends at 900');
const shelves = partsNamed(model, wide, 'Shelf');
ok(shelves.length === 5 && shelves.every((p) => near(size(p, 0), 864) && near(size(p, 2), 18)), 'height 2000 gives five shelves 864 wide: ' + shelves.map((p) => size(p, 0)));
ok(shelves.every((p) => near(p.box.min[0] * 1000, 18)) && near(partsNamed(model, wide, 'Door')[0].box.min[0], 0), 'sized parts keep their start');
ok(near(shelves[1].box.min[2] - shelves[0].box.min[2], (2000 - 18) / 6 / 1000), 'the shelves are spaced evenly');
ok(partsNamed(model, wide, 'Door')[0].inst.hidden === true && partsNamed(model, wide, 'Door')[0].inst.color === '#b08050', 'doors: none hides the door; the finish colors it');
ok(near(size(partsNamed(model, wide, 'Left')[0], 2), 2000), 'an unruled part follows the stretch rules');
ok(near(wide.dyn.size[0], 0.9) && near(wide.dyn.size[2], 2) && wide.dyn.values.width === '900', 'the copy keeps its values');
const narrow = build({ width: '400' });
ok(near(size(partsNamed(model, narrow, 'Shelf')[0], 0), 364) && partsNamed(model, narrow, 'Shelf').length === 2 && near(size(partsNamed(model, wide, 'Shelf')[0], 0), 864), 'two copies of different widths live side by side');
ok(c.insts.size === 4, 'the original is not changed');

// formulas are data
throws(() => build({ width: 'alert(1)' }), /width/, 'a call that is not a length function is refused');
throws(() => build({ width: 'constructor' }), /width/, 'no name from the page');
throws(() => build({ width: 'height', height: 'width' }), /itself/, 'a loop is said');
throws(() => build({ doors: 'two' }), /choices/, 'a wrong choice is said');
throws(() => build({ width: '0' }), /zero/, 'a size of zero is refused');
throws(() => build({ height: '1000000' }), /copies|500/, 'too many copies are refused');
const E = A.evaluator(model, c, { width: '900' });
ok(E.truth('width > 800 ? yes : no', 't') && !E.truth('width < 800', 't') && E.truth('finish != oak', 't') && near(E.length('width > 800 ? 2 * 18mm : 5', 't'), 0.036), 'comparisons and ?:');

// the file
const clip = () => { const back = new M.Model(); back.load(JSON.parse(JSON.stringify(model.toJSON()))); return back; };
model.change('use', (m) => { m.root.insts.get(place).def = wide.id; m.purge(); });
const back = clip();
const bw = back.def(wide.id);
ok(back.def(c.id)?.attrs?.rules.length === 7 && bw.dyn.values.width === '900' && bw.dyn.src === c.id, 'attributes and values are kept in the file');
ok(A.cleanAttrs({ list: [{ name: '1x', text: 'a' }, { name: 'a', kind: 'evil', text: 'x', axis: 'q' }], rules: [{ part: 'x', prop: 'size', text: '1' }] }).rules.length === 0, 'a bad table is cleaned');

// copy to another model (clipboard, My shapes)
const k = model.copyClip([], [{ t: 'i', id: place }]);
const other = new M.Model(); other.units = 'mm';
let got;
other.change('p', (m) => { got = m.pasteClip([], JSON.parse(JSON.stringify(k)), k.m); });
const pdef = other.def(other.root.insts.get(got[0].id).def), psrc = other.def(pdef.dyn?.src);
ok(psrc?.attrs?.list.length === 5 && pdef.dyn.values.width === '900' && psrc.id !== 'root', 'pasted into another model the attributes come along');
const again = other.change('r', (m) => A.buildParam(m, psrc, { width: '700' }, 'x'));
ok(near(size(partsNamed(other, again, 'Shelf')[0], 0), 664), 'and still work there');

// limits, and a spacing with no count
const lim = new M.Model();
let lc, lids;
lim.change('make', (m) => { ({ c: lc, ids: lids } = cabinet(m)); const tb = table(lids); Object.assign(tb.list[0], { label: 'Cabinet width', min: '400', max: '1200' }); tb.rules = tb.rules.filter((r) => r.prop !== 'copies'); tb.rules.find((r) => r.prop === 'spacing').text = '250'; lc.attrs = A.cleanAttrs(tb); });
throws(() => lim.change('x', (m) => A.buildParam(m, lc, { width: '1500' }, 'a')), /Cabinet width: this must be at most 1200 mm/, 'a value over its limit is refused');
throws(() => lim.change('x', (m) => A.buildParam(m, lc, { width: '300' }, 'a')), /at least 400 mm/, 'a value under its limit is refused');
const sp = lim.change('s', (m) => A.buildParam(m, lc, { height: '1000' }, 'b'));
ok(partsNamed(lim, sp, 'Shelf').length === 4, 'a spacing alone: as many as fit (200, 450, 700, 950): ' + partsNamed(lim, sp, 'Shelf').length);

// a model of another unit: the table's bare numbers keep their meaning
other.change('u', (m) => { m.units = 'in'; psrc.attrs.units = 'mm'; });
const inch = other.change('r2', (m) => A.buildParam(m, m.def(psrc.id), { width: '700 mm' }, 'y'));
ok(near(size(partsNamed(other, inch, 'Shelf')[0], 0), 664), 'millimeters stay millimeters in an inch model: ' + size(partsNamed(other, inch, 'Shelf')[0], 0));
ok(A.ownText('length', '700', 'in') === '700"' && A.ownText('number', '700', 'in') === '700' && A.ownText('length', 'width / 2', 'in') === 'width / 2', 'a typed bare length gets its unit');

// the Scale tool: pulling the width handle
const before = model.bbox(model.def(model.root.insts.get(place).def), model.root.insts.get(place).m);
const f = 1.5, anchor = before.min;
const m4 = [f, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, anchor[0] * (1 - f), 0, 0, 1];
let done;
model.change('scale', (m) => { done = A.scaleByAttrs(m, m.root, [{ t: 'i', id: place }], m4); m.purge(); });
const sd = model.def(model.root.insts.get(place).def), after = model.bbox(sd, model.root.insts.get(place).m);
ok(done && near((after.max[0] - after.min[0]) * 1000, 1350, 1e-6) && near(after.min[0], before.min[0]), 'scale changes the width attribute and keeps the far side');
ok(partsNamed(model, sd, 'Left').every((p) => near(size(p, 0), 18, 1e-6)) && near(size(partsNamed(model, sd, 'Shelf')[0], 0), 1314, 1e-6), 'nothing is distorted');
ok(model.root.insts.get(place).m[0] === 1, 'the placement itself is not scaled');
// a turned placement: the parent's green is the component's red
model.change('turn', (m) => { m.root.insts.get(place).m = [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; });
model.change('scale2', (m) => A.scaleByAttrs(m, m.root, [{ t: 'i', id: place }], [1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
ok(near(model.def(model.root.insts.get(place).def).dyn.size[0], 2.7, 1e-6), 'a turned copy scales the attribute along its own axis');
ok(A.scaleByAttrs(model, model.root, [], m4) === false, 'no single placement: the usual scale');

// stretch (and fit to face) go through the attributes
const st = model.change('st', (m) => D.stretchDef(m, c, [0.75, 0.336, 1.2], 'S'));
ok(st.dyn.values.width && near(size(partsNamed(model, st, 'Shelf')[0], 0), 714, 1e-6) && partsNamed(model, st, 'Shelf').length === 3, 'Stretch this copy uses the attributes');

// editing the table makes the copies again
model.change('edit', (m) => { m.def(c.id).attrs.rules.find((r) => r.prop === 'size' && r.part === ids.shelf).text = 'width - 100'; A.rebuildCopies(m, m.def(c.id)); });
ok(near(size(partsNamed(model, model.def(wide.id) || model.def(st.id), 'Shelf')[0], 0), (model.def(wide.id) ? 900 : 750) - 100, 1e-6), 'copies follow an edited rule');

console.log(bad ? `${bad} of ${n} FAILED` : `all ${n} ok`);
process.exit(bad ? 1 : 0);
