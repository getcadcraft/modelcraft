#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-number-boxes.mjs: a price, a percentage or a count typed with a comma in ModelCraft's panels and dialogs (typed-number.js).
 * 1,000 can mean a thousand or one, so a box refuses it in words, and one that counts things takes the thousand; 2,5 stays two and a half;
 * in a language that writes decimals with a comma 1,000 is one. The real panels on a stand-in page. No library needed.
 *
 *   node bin/test-modelcraft-number-boxes.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' — ' + detail)); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

// ── a stand-in page: elements with a value, a dataset, listeners and querySelector for [data-x] and [data-x="y"] ──
const kebab = (k) => 'data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.kids = []; this.attrs = {}; this.dataset = {}; this.style = {}; this.on = {}; this.parent = null; this.own = '';
    Object.assign(this, { type: '', className: '', hidden: false, disabled: false, checked: false });
  }
  get value() { return this.tagName === 'SELECT' && !this.own ? (this.kids.find((k) => 'selected' in k.attrs) || this.kids[0])?.own ?? '' : this.own; }
  set value(v) { this.own = String(v); }
  get textContent() { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); }
  set textContent(s) { this.kids = s === '' ? [] : [String(s)]; }
  setAttribute(name, v) { const k = name.toLowerCase(); this.attrs[k] = String(v); if (k === 'value') this.own = String(v); if (k === 'type') this.type = String(v); }
  getAttribute(k) { if (k.startsWith('data-')) for (const [d, v] of Object.entries(this.dataset)) if (kebab(d) === k) return v; return this.attrs[k] ?? null; }
  hasAttribute(k) { return this.getAttribute(k) !== null; }
  append(...list) { for (const k of list) { if (k instanceof El) k.parent = this; this.kids.push(k instanceof El ? k : String(k)); } }
  prepend(...list) { const was = this.kids; this.kids = []; this.append(...list); this.kids.push(...was); }
  after(...list) { const at = this.parent.kids; at.splice(at.indexOf(this) + 1, 0, ...list); }
  replaceChildren(...list) { this.kids = []; this.append(...list); }
  remove() { if (this.parent) this.parent.kids = this.parent.kids.filter((k) => k !== this); }
  addEventListener(type, fn) { (this.on[type] ||= []).push(fn); }
  removeEventListener() {}
  fire(type) { for (const fn of this.on[type] || []) fn({ type, target: this, key: '', preventDefault() {}, stopPropagation() {} }); }
  all() { return this.kids.flatMap((k) => (k instanceof El ? [k, ...k.all()] : [])); }
  fits(s) { const m = /^(\w*)((?:\[[^\]]+\])*)$/.exec(s.trim()); return !!m && (!m[1] || this.tagName === m[1].toUpperCase()) && [...m[2].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, k, v]) => (v === undefined ? this.hasAttribute(k) : this.getAttribute(k) === v)); }
  querySelectorAll(s) { const list = s.split(','); return this.all().filter((e) => list.some((one) => e.fits(one))); }
  querySelector(s) { return s === '.k' ? this.all().find((e) => e.className === 'k') ?? null : this.querySelectorAll(s)[0] ?? null; }
  closest(s) { for (let e = this; e; e = e.parent) if (e.fits(s)) return e; return null; }
  contains() { return false; }
  getContext() { return new Proxy({}, { get: () => () => ({}), set: () => true }); }
  focus() {} select() {} blur() {} show() {} showModal() {} close() { this.fire('close'); }
  get classList() { return { add() {}, remove() {}, toggle() {}, contains: () => false }; }
}
const body = new El('body');
globalThis.document = { createElement: (t) => new El(t), createElementNS: (_, t) => new El(t), createTextNode: (s) => String(s), addEventListener() {}, removeEventListener() {}, body, documentElement: new El('html'), getElementById: () => null, querySelector: () => null };
const heard = {};
globalThis.window = Object.assign(globalThis, { addEventListener: (type, fn) => { (heard[type] ||= []).push(fn); }, removeEventListener() {} });
/** Type into a box: the reading of a comma is the app's own (decimal-comma.js puts it on every box that takes a number). */
const type = (box, text, event = 'input') => { box.value = DC.takesNumber(box) ? DC.typed(text) : text; box.fire(event); };

const EN = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const I = await load('i18n.js');
const DC = await load('decimal-comma.js');
const T = await load('typed-number.js');
const { Model, addPolygon } = await load('model.js');
const { formatLength, parseLength, unitScale } = await load('units.js');
const lang = (locale) => I.init({ locale, strings: EN });
lang('en');
const t = I.t;
const two = (typed, whole, point) => `“${typed}” could mean ${whole} or ${point}. Type it without the comma, or with a point.`;
const TWO = two('1,000', '1000', '1.000');

// ── the reader ──
{
  const same = (list, fn) => list.filter(([text, v]) => !Object.is(fn(text), v)).map(([text]) => `${text} gives ${fn(text)}`);
  const plain = [['1000', 1000], ['1000.5', 1000.5], ['1.000', 1], ['2,5', 2.5], [' 2,5 ', 2.5], ['0,125', 0.125], ['1,0000', 1], ['1234,500', 1234.5], ['-3', -3], ['', 0], ['x', NaN], ['1,2,3', NaN], ['1 000', NaN]];
  ok(!same(plain, T.numberTyped).length, 'numbers, a decimal comma and text that is no number read as before', same(plain, T.numberTyped).join('; '));
  ok(!same(plain, T.countTyped).length, 'also in a box that counts', same(plain, T.countTyped).join('; '));
  const marked = [['1,000', 1000], ['12,500', 12500], ['1,000,000', 1000000], ['1,000.5', 1000.5], ['-1,250', -1250]];
  ok(marked.every(([s]) => Number.isNaN(T.numberTyped(s))), 'a number that may be marked in thousands is no plain number', marked.filter(([s]) => !Number.isNaN(T.numberTyped(s))).join('; '));
  ok(!same(marked, T.countTyped).length, 'and a count reads it as thousands', same(marked, T.countTyped).join('; '));
  ok(T.thousandsWords('5', '1,000') === TWO && T.thousandsWords('12,500 mm') === two('12,500', '12500', '12.500') && T.thousandsWords('1,000\'6"') === TWO && T.thousandsWords('1,000 1/2"') === TWO, 'the words name both readings', T.thousandsWords('5', '1,000'));
  ok(T.thousandsWords('1,000,000') === 'Type the number without thousands marks: 1000000.' && T.thousandsWords('1,000.5 %') === 'Type the number without thousands marks: 1000.5.', 'or the only one there is', T.thousandsWords('1,000,000'));
  ok(['', '1000', '2,5', '0,125', '1,2,3', '1,00', '1.000,5', '1,000,5', '1,000.5.2', "1,5'", null, undefined].every((s) => T.thousandsWords(s) === ''), 'nothing is said about any other text');
}

// ── a model with two boxes, 1 m and 2 m ──
const model = new Model();
model.units = 'mm';
for (const [x, a] of [[0, 1], [3, 2]]) {
  const d = model.newDef('group', 'Box ' + a);
  const q = [[0, 0, 0], [a, 0, 0], [a, a, 0], [0, a, 0], [0, 0, a], [a, 0, a], [a, a, a], [0, a, a]];
  for (const f of [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) addPolygon(d, f.map((i) => q[i]));
  model.place(model.root, d.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1]);
}
const iids = [...model.root.insts.keys()];

// ── the cut list: a waste share and two prices ──
{
  const { openCutList } = await load('cut-list-panel.js');
  const kept = {}, stage = new El('div');
  openCutList({ ui: { stage, root: stage }, root: stage, model, host: { sel: [], path: [] }, view: new El('div'), print() {}, t, docData: { forAddon: () => ({ data: (k) => kept[k] ?? null, setData: (k, v) => { kept[k] = v; }, onOpen() {} }) }, colorLabel: (c) => c, download() {}, base: () => 'm', focusView() {} });
  const all = () => [...stage.all(), ...body.all()], box = (k) => all().find((e) => e.dataset.cutl === k), alert = () => all().find((e) => e.attrs.role === 'alert')?.textContent ?? '';
  const total = () => all().find((e) => e.dataset.cutlTotal === 'all')?.textContent ?? '';
  type(box('price'), '1000', 'change');
  const at1000 = total();
  ok(at1000 !== '' && alert() === '', 'cut list: a price of 1000 is taken', alert());
  type(box('price'), '1,000', 'change');
  ok(alert().endsWith(TWO) && box('price').attrs['aria-invalid'] === 'true' && total() !== at1000, '1,000 is refused, the box is marked and both readings are named', alert());
  type(box('price'), '2,5', 'change');
  const comma = total();
  type(box('price'), '2.5', 'change');
  ok(alert() === '' && comma === total() && comma !== at1000, '2,5 is 2.5');
  lang('de');
  type(box('price'), '1,000', 'change');
  const de = total(), said = alert();
  lang('en');
  type(box('price'), '1', 'change');
  ok(said === '' && de === total(), 'where the language writes decimals with a comma 1,000 is one', said);
}

// ── scattered copies: a count, a weight ──
{
  const { openScatterCopiesDialog } = await load('scatter-copies-dialog.js');
  const root = new El('div');
  openScatterCopiesDialog({ root, t, model, path: [], sel: [{ t: 'i', id: iids[0] }], units: 'mm', formatLength, parseLength, label: '', say() {}, changed() {}, done() {} });
  const at = (k) => root.querySelector(`[${kebab(k)}]`), said = () => at('sErr').textContent;
  type(at('sMinDist'), '0'); type(at('sRadius'), '50m');
  type(at('sCount'), '1,000');
  ok(said() === '' && at('sLine').textContent.includes('1000'), 'scatter copies: 1,000 copies are a thousand', at('sLine').textContent + said());
  type(at('sCount'), '20');
  type(at('sWeight'), '1,000');
  ok(said() === TWO && at('sLine').textContent === '', 'a weight of 1,000 is refused', said());
  type(at('sWeight'), '2,5');
  ok(said() === '' && at('sLine').textContent !== '', 'and 2,5 is taken', said());
  lang('de');
  type(at('sWeight'), '1,000');
  const de = said();
  lang('en');
  type(at('sWeight'), '1');
  ok(de === '', 'a weight of 1,000 is one where the language writes decimals with a comma', de);
  const layout = (v) => { at('sLayout').value = v; at('sLayout').fire('change'); };
  layout('spiral');
  type(at('sTurns'), '1,000');
  ok(said() === TWO, 'a spiral of 1,000 turns is refused', said());
  layout('random');
  type(at('sCount'), '');
  ok(said() === EN['scatter.copies.bad.number'], 'an empty count is still no number, and nothing is said of the turns, which are hidden now', said());
}

// ── similar solids: a volume ──
{
  const { openSimilarDialog } = await load('similar-solids-dialog.js');
  const figure = { volume: 8e-3, longest: 0.2 }, root = new El('div'), asked = [];
  const S = { makeMeasurer: () => ({ measure: () => figure, withBox: () => figure }), findAlike: () => [], findBySize: (_, o) => { asked.push(o); return [1]; } };
  openSimilarDialog({ root, t, sel: [{ t: 'i', id: 1 }], units: 'cm', formatLength, parseLength, unitScale, S, isSolid: () => true, candidates: () => [{ id: 1, key: 'a', tris: () => [] }], seedTris: () => [], apply() {}, done() {} });
  const at = (k) => root.querySelector(`[data-sim="${k}"]`), pick = (k, v) => { at(k).value = v; at(k).fire('change'); };
  pick('by', 'size'); pick('what', 'volume'); pick('cmp', 'gt');
  type(at('v1'), '1000');
  ok(Math.abs(asked.at(-1)?.min - 1e-3) < 1e-12, 'similar solids: a volume of 1000 cm³', JSON.stringify(asked.at(-1)));
  const n = asked.length;
  type(at('v1'), '1,000');
  ok(asked.length === n && at('err').textContent === TWO, '1,000 is refused, both readings named', at('err').textContent);
  type(at('v1'), '2,5');
  ok(Math.abs(asked.at(-1)?.min - 2.5e-6) < 1e-15 && at('err').textContent === '', '2,5 is 2.5');
  type(at('v1'), '');
  ok(at('err').textContent === EN['sim.err.value'], 'an empty box is still no value', at('err').textContent);
  pick('cmp', 'between');
  type(at('v1'), '5'); type(at('v2'), '1,000');
  const both = at('err').textContent;
  pick('cmp', 'gt');
  type(at('v1'), '');
  ok(both === TWO && at('err').textContent === EN['sim.err.value'], 'the second box counts only while it shows', both + ' / ' + at('err').textContent);
}

// ── a component made by an add-on: a number, a count ──
{
  const K = await load('component-kinds-mc.js');
  let said = '';
  K.mountKinds({ print: (s) => { if (s) said = s; }, scheduleInfo() {}, afterHistory() {} });
  const api = K.makeComponentsApi({ url: (p) => 'file:///' + p, onDeactivate() {} }, { id: 'trial', manifest: { name: 'Trial' } }, null, { makeWorker: () => { throw new Error('no worker here'); } });
  api.addKind({ id: 'rack', name: 'Rack', module: './b.js', inputs: [{ key: 'load', label: 'Load', type: 'number', default: 5 }, { key: 'holes', label: 'Holes', type: 'number', integer: true, default: 4, max: 500 }] });
  const d = model.newDef('component', 'Rack');
  d.made = { addon: 'trial', kind: 'rack', label: 'Rack', specs: [], inputs: { load: 5, holes: 4 } };
  const [box] = K.inputsBox(model, null, d, null), at = (k) => box.all().find((e) => e.attrs.id === 'mc-kind-' + k);
  const change = (k, text) => { said = ''; type(at(k), text, 'change'); return said; };
  ok(change('load', '1,000') === TWO && at('load').value === '5', 'an add-on\'s component: a number of 1,000 is refused and the box goes back', said);
  ok(change('load', 'x') === t('app.kind.bad', { name: 'Load' }), 'text that is no number is refused as before', said);
  ok(change('holes', '1,000') === t('app.kind.max', { name: 'Holes', v: '500' }), 'a count of 1,000 is a thousand, here over its limit', said);
  ok(change('load', '2,5') === t('app.kind.building', { name: 'Rack' }), '2,5 is taken', said);
}

// ── the Shapes shelf: sizes, a count ──
{
  const X = await load('tools.js');
  await load('shapes-shelf-tool.js');
  const stage = new El('div'), said = [];
  globalThis.modelcraft = { ui: { stage } };
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const host = { units: 'mm', model, print: (s) => said.push(s), overlay() {}, path: [], sel: [], setTool() {}, vcb() {}, tip() {} };
  new X.Tools(host).set('shapes');
  const at = (k) => stage.querySelector(`[data-sh-size="${k}"]`);
  const boxes = stage.querySelectorAll('[data-sh-size]');
  ok(boxes.length >= 3, 'the Shapes panel opens with the sizes of a box', String(boxes.length));
  const k = boxes[0]?.dataset.shSize;
  if (k) {
    type(at(k), '1500', 'change');
    const was = at(k).value;
    type(at(k), '1,000', 'change');
    ok(said.at(-1) === TWO && at(k).value === was, 'a size of 1,000 mm is refused and the size stays', `${said.at(-1)} ${at(k).value}`);
    for (const more of ['1,000\'6"', '1,000 1/2"', '1,000*2', '1,000,000']) { said.length = 0; type(at(k), more, 'change'); ok(/1000|1000000/.test(said.at(-1)) && at(k).value === was, `${more} too`, `${said.at(-1)} ${at(k).value}`); }
    type(at(k), '2,5', 'change');
    ok(parseLength(at(k).value, 'mm') === 0.0025, '2,5 is 2.5 mm', at(k).value);
  }
  const { SHAPES, defaultSizes, shapeSizes } = await load('shapes-shelf.js');
  const whole = SHAPES.map((q) => [q.id, (shapeSizes(q.id) || []).find((p) => p.int && !p.choices && !p.show)]).find(([, p]) => p);
  ok(!!whole, 'a shape with a count');
  for (const fn of heard['cc-mc-shape-sizes']) fn({ detail: { id: whole[0], sizes: defaultSizes(whole[0]) } });
  const read = (text) => { said.length = 0; type(at(whole[1].k), text, 'change'); return at(whole[1].k).value + ' ' + said.filter((w) => w === TWO).length; };
  ok(read('1,000') === read('1000'), `${whole[0]}, ${whole[1].k}: a count of 1,000 is read as 1000`, read('1,000') + ', ' + read('1000'));
  read('7');
  ok(read('-1,000').startsWith('7 ') && read('-1000').startsWith('7 '), 'and a count below zero is refused, as before', read('-1,000'));
}

// ── the dialogs whose page cannot be drawn here read their plain numbers with the same reader ──
{
  const left = ['grid-bin-dialog.js', 'vase-dialog.js', 'picture-frame-dialog.js', 'block-build-dialog.js'].filter((f) => { const s = fs.readFileSync(path.join(APP, f), 'utf8'); return !/numberTyped\(f(\[key\]|\.scale)\.value\)/.test(s) || /Number\(String\([^)]*\)\.replace\(',', '\.'\)\)/.test(s); });
  ok(!left.length, 'the bin, vase, frame and block dialogs read a number with numberTyped', left.join(', '));
  const mute = ['grid-bin-dialog.js', 'vase-dialog.js', 'picture-frame-dialog.js', 'block-build-dialog.js'].filter((f) => !/thousandsWords\(f(\[e\.what\]\?|\.scale)\.value\)/.test(fs.readFileSync(path.join(APP, f), 'utf8')));
  ok(!mute.length, 'and say why they refuse 1,000', mute.join(', '));
}

ok(/thousandsWords\(scaleIn\.value\) \? NaN/.test(fs.readFileSync(path.join(APP, 'paint-lights-ui.js'), 'utf8')) && /thousandsWords\(ms\.value\) \? NaN/.test(fs.readFileSync(path.join(APP, 'info-sections-ui.js'), 'utf8')), 'and both boxes of the material scale refuse 1,000');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
