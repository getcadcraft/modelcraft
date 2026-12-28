#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-decimal-comma.mjs — MW.1746: a decimal comma typed in a size box is read as a decimal when the app's
 * language writes one (assets/apps/modelcraft/dev/decimal-comma.js), ";" between the values of a list, the point kept for
 * scripts and files. No library needed.
 *
 *   node bin/test-modelcraft-decimal-comma.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(REPO, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)));

const I = await load('i18n.js');
const DC = await load('decimal-comma.js');
const U = await load('units.js');
const EN = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));

let pass = 0, fail = 0;
const VERBOSE = process.argv.includes('--verbose');
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 1e-12;
const lang = (locale) => I.init({ locale, strings: EN });
const reads = (text, unit = 'mm') => U.parseLength(DC.typed(text), unit);
// what the value box hands the tool (context-menu-ui.js): valueText(), then parseValue()
const box = (text, unit = 'm') => U.parseValue(DC.valueText(text), unit);

// ── which languages ──
ok(['de', 'fr', 'es-ES', 'pt-BR', 'nl', 'pl', 'ru'].every((l) => DC.writesComma(l)), 'German, French, Spanish (Spain), Portuguese, Dutch, Polish and Russian write 2,5');
ok(['en', 'es-MX', 'ja', 'zh-Hans', 'en-XA'].every((l) => !DC.writesComma(l)), 'English, Mexican Spanish, Japanese and Chinese write 2.5');

// ── one number with one comma ──
lang('de');
for (const [text, meters] of [['2,5', 0.0025], [' 2,5 ', 0.0025], [',5', 0.0005], ['-2,5', -0.0025], ['12,5 mm', 0.0125], ['2,5in', 0.0635], ['2,5 cm', 0.025], ['2,5m', 2.5], ["2,5'", 0.762], ['1,000', 0.001]]) ok(near(reads(text), meters), `${JSON.stringify(text)} is read as ${meters} m`);
ok(DC.typed('⌀12,5') === '⌀12.5' && DC.typed('R2,5') === 'R2.5' && DC.typed('1,5e2') === '1.5e2' && DC.typed('= 2,5') === '= 2.5' && DC.typed('width = 2,5') === 'width = 2.5', 'with a ⌀ or R, an exponent, "=" or "name ="');
for (const text of ['10, 20', '1,2,3', '1.000,5', '2,', '2, 5', 'max(2,5)', '=min(width,5)', '2,5+1', '4m,3m', "5' 2,5\"", 'a,1', '10;20', '']) ok(DC.typed(text) === text, `${JSON.stringify(text)} is left as typed`);
ok(U.parseLength('2,5', 'mm') === null && eq(U.parseValue('2,5', 'mm'), { kind: 'list', vs: [0.002, 0.005] }), 'units.js itself is unchanged: scripts, files and the assistant tools keep the point');
for (const text of ['2,5m-1m', '2,5m/2', '2,5m-1', '2,5m+1m', '2,5m*2', '4,3m-2m', '2,5m-width', '2,5ft-6in', "2,5'/2"]) ok(DC.typed(text) === text, `the sum ${JSON.stringify(text)} is left as typed`);
ok(box('2,5m-1m', 'mm').kind === 'list' && box('2,5m/2', 'mm').kind === 'list', 'so a sum is not read as one number: decimals in a sum take the point');
for (const text of ["2,5'-6\"", "2,5'6\"", '2,5ft6in', '2,5 cm^3', '2,5 m²', '2,5m2', '2,5 µm']) ok(DC.typed(text) === text.replace(',', '.'), `${JSON.stringify(text)} is one number with its unit`);

lang('en');
ok(DC.typed('2,5') === '2,5' && reads('2,5') === null && eq(box('2,5'), { kind: 'list', vs: [2, 5] }) && eq(box('4,3'), { kind: 'list', vs: [4, 3] }), 'in English nothing changes: "2,5" is two values');
lang('de');
DC.useSetting(() => false);
ok(!DC.active() && DC.typed('2,5') === '2,5' && eq(box('2,5'), { kind: 'list', vs: [2, 5] }), 'the setting switches the rule off');
DC.useSetting(() => undefined);
ok(DC.active(), 'the rule is on unless it was switched off');

// ── the value box ──
ok(box('2,5').kind === 'len' && box('2,5').v === 2.5 && box('2,5').num === 2.5 && box('=2,5').v === 2.5 && near(box('2,5', 'mm').v, 0.0025), '"2,5" is one number, 2.5');
ok(eq(box('4;3'), { kind: 'list', vs: [4, 3] }) && eq(box('4, 3'), { kind: 'list', vs: [4, 3] }) && eq(box('2,5m;1,2m'), { kind: 'list', vs: [2.5, 1.2] }) && eq(box('2,5; -1,5', 'm'), { kind: 'list', vs: [2.5, -1.5] }), 'two values: ";" or ", " between them, each may have a decimal comma');
ok(eq(box('[1,5;0;3]'), { kind: 'abs', p: [1.5, 0, 3] }) && eq(box('<1,5; 0; -2,5>'), { kind: 'rel', p: [1.5, 0, -2.5] }) && eq(box('[1, 2, 3]'), { kind: 'abs', p: [1, 2, 3] }), 'typed points and offsets with decimal commas');
ok(eq(box('4m,3m'), { kind: 'list', vs: [4, 3] }) && eq(box('2,5+1'), { kind: 'list', vs: [2, 6] }), '"4m,3m" and "2,5+1" stay two values');
ok(box('3x').n === 3 && box('24s').n === 24 && box('/4').n === 4, '3x, 24s and /4 as before');
ok(eq(box('10; ,5'), { kind: 'list', vs: [10, 0.5] }) && eq(box(',5; 3'), { kind: 'list', vs: [0.5, 3] }) && eq(box('10; -,5'), { kind: 'list', vs: [10, -0.5] }) && eq(box('[,5; 3; 0]'), { kind: 'abs', p: [0.5, 3, 0] }), 'a value that starts with its comma is read');

// ── several values in one box ──
const SPACES = /(\s*;\s*|,\s+|\s+)/;
ok(DC.pointed('2,5; 3') === '2.5; 3' && DC.pointed('1,5, 2') === '1.5, 2' && DC.pointed('1,5; 2; 3', SPACES) === '1.5; 2; 3' && DC.pointed('1, 2, 3', SPACES) === '1, 2, 3' && DC.pointed('0,4, 0,6,', SPACES) === '0.4, 0.6,', 'lists: ";", ", " or a space between values, and a comma left at the end stays');
const SHEET = /(\s*[x×]\s*|\s*;\s*|,\s+)/i;
ok(DC.pointed('2440,5 x 1220', SHEET) === '2440.5 x 1220' && DC.pointed('2440x1220', SHEET) === '2440x1220', 'a sheet size "width x height"');
ok(eq(DC.pointed('100,5; 200', SPACES).split(/[,;\s]+/), ['100.5', '200']), 'the places of a split');
ok(DC.commaRows('0 0 0\n1,5 2 0\n10, 20, 0') === '0 0 0\n1.5 2 0\n10, 20, 0' && DC.commaRows('2,5; 3') === '2.5; 3', 'a typed table: each value on its own, the lines kept');
ok(DC.commaRows('0,5, 360, 72') === '0.5, 360, 72' && DC.commaRows('max( 2,5 )') === 'max( 2,5 )' && DC.commaRows('atan2(1, 2) 1,5') === 'atan2(1, 2) 1.5', 'the commas of a function inside brackets are left');
ok(DC.says('Stock') === 'Stock ' + EN['app.input.semicolon'] && /;/.test(EN['app.input.semicolon'] || ''), 'a list box says ";" goes between the values');
lang('en');
ok(DC.commaRows('1,5 2') === '1,5 2' && DC.pointed('2,5; 3') === '2,5; 3' && DC.says('Stock') === 'Stock', 'in English tables, lists and labels are as before');
const hinted = () => ['nurbs.ui.points.label', 'nurbs.ui.err.points', 'nurbs.ui.run'].map((k) => DC.pointWords(k, 'words'));
ok(eq(hinted(), ['words', 'words', 'words']), 'in English the points box keeps its words');
lang('de');
const hint = `words ${EN['app.input.point_spaces']}`;
ok(/space/.test(EN['app.input.point_spaces'] || '') && eq(hinted(), [hint, hint, 'words']), 'with a decimal comma its label and error also say to put spaces between the numbers');
ok(fs.readFileSync(path.join(APP, 'surfaces-mc.js'), 'utf8').includes('pointWords(k, t(k, v))'), 'the Surfaces panel gets its words through pointWords()');

// ── the versions of the Digital twin (twin/ui.js): "name=value" settings ──
{
  const X = await load('twin/experiment.js');
  ok(eq(X.parsePatch(DC.settingValues('conv1.speed=0,8; station-1.servers=2')), { patch: [{ id: 'conv1', param: 'speed', value: 0.8 }, { id: 'station-1', param: 'servers', value: 2 }], bad: [] }), '"conv1.speed=0,8; station-1.servers=2" is a speed of 0.8, not of 0');
  ok(DC.settingValues('Fast: conv1.speed=0,8, station-1.servers=2') === 'Fast: conv1.speed=0.8, station-1.servers=2' && DC.settingValues('a.b=-,5') === 'a.b=-.5' && DC.settingValues('a.b=1,2,3') === 'a.b=1,2,3', 'the commas between settings stay');
  lang('en');
  ok(DC.settingValues('conv1.speed=0,8; a.b=1') === 'conv1.speed=0,8; a.b=1', 'in English the settings are as typed');
  lang('de');
  ok(fs.readFileSync(path.join(APP, 'twin/ui.js'), 'utf8').includes("'data-comma-settings': ''"), 'the versions box carries the mark mount() looks for');
}
ok(/inputMode: commaRule\(\) \? 'text' : 'decimal'/.test(fs.readFileSync(path.join(APP, 'print-split-ui.js'), 'utf8')) && fs.readFileSync(path.join(APP, 'wood-joint-dialog.js'), 'utf8').includes("if (commaRule()) shoulders.inputMode = 'text';"), 'the two boxes of several values that asked for a decimal keypad, which has no ";", take the whole keyboard');
lang('en');

// ── where a comma is a decimal, the words of these boxes do not ask for commas ──
ok(['sx.split.at.semi', 'app.curve.bad.taper.semi', 'app.scad.vector.semi'].every((k) => EN[k] && !EN[k].toLowerCase().includes('comma') && EN['@context'][k]), 'en.json has words without "commas" for them, and notes for translators');
ok([' ; ', '{name}', '{n}'].every((f) => String(EN['app.scad.vector.semi']).includes(f)) && String(EN['app.curve.bad.taper.semi']).includes(' ; '), 'the two messages say ";" goes between the values');
ok(fs.readFileSync(path.join(APP, 'print-split-ui.js'), 'utf8').includes("says(t(commaRule() ? 'sx.split.at.semi' : 'sx.split.at'))"), 'Print split: the label of the places box follows the rule');
{
  const made = [];
  const node = (tag, props = {}) => {
    const n = { tagName: tag.toUpperCase(), dataset: {}, style: {}, on: {}, ...props, setAttribute(k, v) { this[k] = v; }, append() {}, addEventListener(type, f) { this.on[type] = f; } };
    made.push(n);
    return n;
  };
  const said = [], print = (m) => said.push(m);
  const refused = (box) => { box.value = 'x'; box.on.change(); return said.at(-1); };
  const { curvePanel } = await load('mesh/curve-panel.js');
  const taper = () => {
    made.length = 0;
    curvePanel({ def: { id: 'c', curve: { splines: [{ points: [], resolution: 12 }], dim: '3d', fill: false, extrude: 0, bevel: { depth: 0, resolution: 0 }, caps: false, taper: [1] } }, el: node, t: I.t, units: 'mm', formatLength: String, parseLength: () => 0, print, change() {} });
    return refused(made.find((n) => n.id === 'mc-curve-taper'));
  };
  globalThis.document = { createElement: (tag) => node(tag) };
  const { scadBox } = await load('component-scad-mc.js');
  const vector = () => {
    made.length = 0;
    scadBox({ uid: 'u' }, { id: 'd', made: { kind: 'scad', addon: '', label: 'plate', scad: { src: 'size = [10, 20];', files: {}, values: {} } } }, { print, scheduleInfo() {}, afterHistory() {} });
    return refused(made.find((n) => n.dataset.scadKey === 'size'));
  };
  const filled = (k) => String(EN[k]).replace('{name}', 'Size').replace('{n}', '2');
  lang('de');
  ok(taper() === EN['app.curve.bad.taper.semi'], 'Curve taper: the refusal asks for ";"');
  ok(vector() === filled('app.scad.vector.semi'), 'a .scad vector field: the refusal asks for ";"');
  lang('en');
  ok(taper() === EN['app.curve.bad.taper'] && vector() === filled('app.scad.vector'), 'in English both messages are as before');
  delete globalThis.document;
}

// ── the setting ──
const inc = fs.readFileSync(path.join(APP, 'settings.inc'), 'utf8');
ok(inc.includes('name="mcDecimalComma"') && ['set.typing', 'set.typing.comma', 'set.typing.hint', 'app.settings.decimal_comma_on', 'app.settings.decimal_comma_off'].every((k) => EN[k]), 'settings.inc has the setting, and en.json its words');

// ── Rectangle takes the wording from its host (tools.js is also copied into other apps) ──
const { Tools } = await load('tools.js');
const { Model } = await load('model.js');
const rect = (extra) => {
  const seen = { labels: [], msgs: [] };
  const T = new Tools({ model: new Model(), path: [], sel: [], units: 'm', setSel() {}, overlay() {}, tip() {}, changed() {}, vcb(label) { seen.labels.push(label); }, print(m) { seen.msgs.push(m); }, ...extra });
  T.set('rect');
  return { T, seen };
};
lang('de');
{
  const { T, seen } = rect({ listLabel: (l) => DC.says(l) });
  const said = `${EN['m3d.vcb.dimensions']} ${EN['app.input.semicolon']}`;
  ok(seen.labels.at(-1) === said, 'Rectangle says ";" goes between its two sizes');
  T.tool.p0 = [0, 0, 0];
  ok(T.tool.value({ kind: 'len', v: 4.3, num: 4.3 }) === false && seen.msgs.at(-1) === said, 'one number after the first corner ("4,3") is not used, and the label says why');
}
{
  const { T, seen } = rect({});
  T.tool.p0 = [0, 0, 0];
  ok(seen.labels.at(-1) === EN['m3d.vcb.dimensions'] && T.tool.value({ kind: 'len', v: 4.3, num: 4.3 }) === false && !seen.msgs.length, 'a host without the wording is as before');
}

// ── the boxes (a stand-in for the few things mount() uses) ──
class Input {
  #value = ''; #attrs = {}; #on = {};
  tagName = 'INPUT'; type = 'text'; style = { width: '' }; offsetWidth = 120; clientWidth = 117; readOnly = false; min = ''; max = ''; step = '';
  constructor(type, attrs = {}) { this.type = type; this.#attrs = { ...attrs }; }
  get value() { return this.#value; }
  set value(v) { this.#value = this.type === 'number' && !/^-?(\d+|\d*\.\d+)([eE][-+]?\d+)?$/.test(v) ? '' : String(v); }
  type_(text) { this.#value = text; }   // what a keyboard would put there
  getAttribute(n) { return this.#attrs[n] ?? null; }
  hasAttribute(n) { return n in this.#attrs; }
  setAttribute(n, v) { this.#attrs[n] = v; }
  removeAttribute(n) { delete this.#attrs[n]; }
  select() {}
  setSelectionRange() {}
  getBoundingClientRect() { return { left: 0, right: this.offsetWidth, width: this.offsetWidth }; }
  dispatchEvent(e) { this.fire(e.type); }
  listeners(t) { return this.#on[t]?.size || 0; }
  addEventListener(t, f) { (this.#on[t] ||= new Set()).add(f); }
  removeEventListener(t, f) { this.#on[t]?.delete(f); }
  fire(t, e = {}) { for (const f of [...(this.#on[t] || [])]) f({ target: this, ...e }); }
  ownerDocument = { activeElement: null, defaultView: { Event, getComputedStyle: () => ({ direction: 'ltr', paddingRight: '12px' }) } };
}
// an English browser, whatever this machine is set to
const attach = (opts = { browserComma: false }) => { const h = {}; DC.mount({ addEventListener: (t, f) => { h[t] = f; } }, opts); return h; };
const handlers = attach();
const marked = new Input('text', { 'data-comma': '' });
const focus = (el) => handlers.focusin({ target: el });
const press = (el, key) => { let stopped = false; el.fire(key.type, { ...key.event, preventDefault: () => { stopped = true; } }); return stopped; };

lang('de');
{
  const box = new Input('number'); box.value = '10'; box.min = '0';
  focus(box);
  ok(box.type === 'text' && box.value === '10' && box.getAttribute('inputmode') === 'decimal', 'a number box takes text while it has the focus');
  box.type_('2,5');
  ok(box.value === '2.5' && box.valueAsNumber === 2.5 && !box.validity.badInput, '"2,5" reads as 2.5, not as 25');
  box.valueAsNumber = 7.5;
  const set = [box.value, box.valueAsNumber];
  box.valueAsNumber = NaN;
  ok(eq(set, ['7.5', 7.5]) && box.value === '' && !box.validity.badInput, 'valueAsNumber can be set, as on a number box');
  box.type_('abc');
  ok(box.value === '' && Number.isNaN(box.valueAsNumber) && box.validity.badInput, 'text that is no number reads as "" with badInput, as in a number box');
  const refused = (data) => press(box, { type: 'beforeinput', event: { data } });
  ok(refused('a') && refused('°') && refused('10mm') && !refused('2') && !refused(',') && !refused(' 2,5 ') && !refused(null), 'and, as a number box, it takes no letters or unit signs');
  box.type_('12,5'); box.fire('focusout');
  ok(box.type === 'number' && box.value === '12.5' && box.getAttribute('inputmode') === null && box.style.width === '', 'a number box again when the focus leaves, holding 12.5');
  const keypad = (min) => { const b = new Input('number'); b.value = '1'; b.min = min; focus(b); return [b.type, b.getAttribute('inputmode')]; };
  ok(eq(keypad('-90'), ['text', null]) && eq(keypad(''), ['text', null]) && eq(keypad('0.1'), ['text', 'decimal']), 'a box that can take a negative number keeps the whole keyboard: the decimal keypad of some phones has no minus');
}
{
  // Settings › ModelCraft › "Select the whole value when I enter a size box"
  const box = new Input('number'); box.value = '25';
  let selected = 0, caret = null;
  box.select = () => { selected++; };
  box.setSelectionRange = (a, b) => { caret = [a, b]; };
  DC.useSelectOnEntry(() => false);
  handlers.pointerdown({ target: box, clientX: 10 }); focus(box); handlers.pointerup();
  ok(box.type === 'text' && selected === 0 && box.listeners('mouseup') === 0 && eq(caret, [2, 2]), 'with "select the whole value" off a press selects nothing: the caret is at the end and the click is the browser\'s');
  box.fire('focusout'); focus(box);
  ok(selected === 1, 'entering by the keyboard selects, as a browser does in a number box');
  DC.useSelectOnEntry(() => true);
  box.fire('focusout'); handlers.pointerdown({ target: box, clientX: 10 }); focus(box); handlers.pointerup();
  ok(selected === 2 && box.listeners('mouseup') === 1, 'with it on a press selects the whole value');
  ok(fs.readFileSync(path.join(APP, 'modelcraft.js'), 'utf8').includes('useDecimalSelect(() => settings.selectSizeOnEntry !== false)'), 'the app hands the module that setting');
}
{
  const box = new Input('number'); box.value = '1';
  handlers.pointerdown({ target: box, clientX: 100 });   // on its own arrows
  focus(box);
  ok(box.type === 'number', 'a click on the box\'s own arrows leaves it a number box');
  let stopped = false;
  handlers.keydown({ target: box, key: '7', preventDefault: () => { stopped = true; } });
  ok(!stopped && box.type === 'text', 'typing a number then makes it a text box, and the key types itself, so change follows');
  const tapped = new Input('number'); tapped.value = '1';
  handlers.pointerdown({ target: tapped, clientX: 100, pointerType: 'touch' }); focus(tapped);
  ok(tapped.type === 'text', 'a tap on the right of a box is not a press on arrows');
}
{
  const box = new Input('number'); box.value = '25';
  handlers.pointerdown({ target: box, clientX: 100 });   // 20 px from the edge, inside the padding, where the arrows are
  focus(box);
  ok(box.type === 'number', 'a press on the arrows, which sit inside the padding, leaves a number box');
  box.ownerDocument.activeElement = box;
  handlers.pointerdown({ target: box, clientX: 10 });
  ok(box.type === 'text' && box.value === '25', 'a press in its text then makes it a text box');
  handlers.pointerup();
  box.ownerDocument.activeElement = null; box.fire('focusout'); focus(box);
  ok(box.type === 'text' && box.listeners('mouseup') === 0, 'focus without a press leaves no click to be swallowed, and the arrows are forgotten');
  box.fire('focusout'); handlers.pointerdown({ target: box, clientX: 10 }); focus(box);
  ok(box.listeners('mouseup') === 1, 'focus by a press keeps the selection through its mouseup');
  box.fire('pointerdown');   // that press was released outside the box, and the next one begins
  ok(box.listeners('mouseup') === 0, 'the next release is not cancelled, so an arrow pressed then stops stepping');
}
{
  // 72 px wide with 1 px borders and 6.4 px padding, as the Soften box of Entity info: its arrows are 49.6 to 64.6 px from the left
  // and, one line of 20.8 px halfway up its 29.2, 4.2 to 25 px from the top
  const narrow = (x, { y = 15, zoom = 1, dir = 'ltr', tall = 29.2, css = {} } = {}) => {
    const box = new Input('number'); box.value = '20'; box.offsetWidth = 72; box.clientWidth = 57;
    box.getBoundingClientRect = () => ({ left: 100, right: 100 + 72 * zoom, width: 72 * zoom, y: 50, height: tall * zoom });
    box.ownerDocument.defaultView.getComputedStyle = () => ({ direction: dir, paddingLeft: '6.4px', paddingRight: '6.4px', paddingTop: '3.2px', paddingBottom: '3.2px',
      borderLeftWidth: '1px', borderRightWidth: '1px', borderTopWidth: '1px', borderBottomWidth: '1px', lineHeight: '20.8px', fontSize: '13px', ...css });
    handlers.pointerdown({ target: box, clientX: 100 + x * zoom, clientY: 50 + y * zoom, offsetX: (x - 1) * zoom }); focus(box); handlers.pointerup();
    return box.type;
  };
  ok([3, 20, 36, 48].every((x) => narrow(x) === 'text'), 'a press left of the arrows of a narrow box is a press in its text');
  ok([67, 71].every((x) => narrow(x) === 'text'), 'and so is one right of them, in the padding');
  ok([50, 57, 64].every((x) => narrow(x) === 'number'), 'on the arrows it stays a number box');
  ok([1, 3, 27, 28].every((y) => narrow(57, { y }) === 'text') && [4, 25].every((y) => narrow(57, { y }) === 'number'), 'a press above or below them is a press in the text too');
  // the Pro skin's boxes: 24 px tall with no padding, "normal" lines of 11 px text, arrows 6 to 18 px from the top
  const low = (y) => narrow(57, { y, tall: 24, css: { paddingTop: '0px', paddingBottom: '0px', lineHeight: 'normal', fontSize: '11px' } });
  ok([2, 22].every((y) => low(y) === 'text') && [7, 17].every((y) => low(y) === 'number') && narrow(57, { y: 7, css: { lineHeight: '10px' } }) === 'number',
    'the arrows are as tall as the line of text, never less than a "normal" one, however tall the box is');
  ok([0.8, 1.5].every((zoom) => narrow(57, { zoom }) === 'number' && narrow(36, { zoom }) === 'text' && narrow(57, { zoom, y: 2 }) === 'text'), 'also in a zoomed panel');
  ok(narrow(15, { dir: 'rtl' }) === 'number' && narrow(57, { dir: 'rtl' }) === 'text', 'and right to left, where the arrows are on the left');
}
{
  // where the press fell, in a box of 120 px whose arrows are 93 to 108 px from the left
  const make = (value, at) => {
    const box = new Input('number'); box.value = value;
    box.caret = null;
    box.setSelectionRange = (a, b) => { box.caret = [a, b]; };
    if (at !== undefined) box.ownerDocument.caretPositionFromPoint = () => ({ offsetNode: box, offset: at });
    return box;
  };
  const press = (box, clientX) => { handlers.pointerdown({ target: box, clientX }); focus(box); handlers.pointerup(); };
  DC.useSelectOnEntry(() => false);
  const first = make('-105', 2);
  press(first, 10);
  ok(first.type === 'text' && eq(first.caret, [2, 2]), 'with "select the whole value" off the first press puts the cursor where it fell');
  const elsewhere = make('-105', 2);
  elsewhere.ownerDocument.caretPositionFromPoint = () => ({ offsetNode: {}, offset: 2 });
  press(elsewhere, 10);
  ok(eq(elsewhere.caret, [4, 4]), 'a place that is not in the box is not taken: the cursor goes to the end');
  DC.useSelectOnEntry(() => true);
  for (const [at, caret, where] of [[undefined, 3, 'at the end'], [1, 1, 'where it fell']]) {
    const box = make('126', at);
    press(box, 100);   // the arrows
    box.ownerDocument.activeElement = box;
    press(box, 10);
    ok(box.type === 'text' && eq(box.caret, [caret, caret]), `pressed again after its arrows the cursor is ${where}, not at the start`);
  }
}
{
  const box = new Input('number'); box.value = '2.5';
  attach({ browserComma: true }).focusin({ target: box });
  ok(box.type === 'number', 'a browser that shows 2,5 in its number boxes keeps them');
  const panel = attach();   // the document and a panel both listen until the panel moves to its own window
  focus(box); panel.focusin({ target: box });
  box.type_('3,5'); box.fire('focusout');
  ok(box.type === 'number' && box.value === '3.5', 'two listeners on one box do no harm');
}
{
  const size = new Input('text', { inputmode: 'decimal' }), name = new Input('text');
  focus(size); size.type_('2,5'); focus(name); name.type_('2,5');
  ok(size.value === '2.5' && name.value === '2,5', 'a size box reads 2.5; a name box keeps what was typed');
}
{
  focus(marked); marked.type_('max(2,5)');
  const formula = marked.value;
  marked.type_('2,5');
  const number = marked.value;
  marked.removeAttribute('data-comma');
  ok(formula === 'max(2,5)' && number === '2.5' && marked.value === '2,5', 'a number-or-formula box: the formula keeps its comma; a box whose mark is taken off reads as typed');
  const area = new Input('textarea', { 'data-comma-rows': '' });
  area.tagName = 'TEXTAREA';
  focus(area); area.type_('1,5 2\n3 4,5'); handlers.change({ target: area });
  const line = new Input('text', { 'data-comma-rows': '' });
  focus(line);
  ok(area.value === '1.5 2\n3 4.5' && line.title === I.t('app.input.semicolon') && !area.title, 'a marked list box is rewritten with points when it changes; a one-line box says ";", a text area keeps its own words');
  const versions = new Input('textarea', { 'data-comma-settings': '' });
  versions.tagName = 'TEXTAREA';
  focus(versions); versions.type_('a: conv1.speed=0,8; station-1.servers=2'); handlers.change({ target: versions });
  ok(versions.value === 'a: conv1.speed=0.8, station-1.servers=2' && versions.title === I.t('app.input.semicolon'), 'a box of "name=value" settings is rewritten too, and says ";"');
}
{
  // an assistant's ui_type (host.js) focuses a box, sets its value and sends "input", "change" and Enter itself
  const box = new Input('text');
  box.ownerDocument.activeElement = box;
  box.type_('10,20');
  handlers.input({ target: box, isTrusted: false });
  ok(DC.valueText(box.value) === '10,20' && DC.pointed('2400,3000') === '2400,3000' && DC.commaRows('2,5') === '2,5', 'what a script types is read as written: assistants keep the point');
  await new Promise((done) => setTimeout(done, 0));
  handlers.keydown({ target: box, key: 'Enter', isTrusted: false });
  handlers.pointerdown({ target: box, isTrusted: false });
  ok(DC.valueText(box.value) === '10,20' && DC.typed('120,5') === '120,5', 'also by what reads it later (a preview on a timer, a dialog as it closes), whatever else the script sends');
  for (const [type, event] of [['keydown', { key: 'Tab' }], ['pointerdown', {}], ['input', {}]]) {
    handlers.input({ target: box, isTrusted: false });
    handlers[type]({ target: box, isTrusted: true, ...event });
    ok(DC.typed('2,5') === '2.5', `after a person's ${type} the rule holds again`);
  }
  // a layout's info box hands what was typed there to its box (app-workspace-extras.js), which has not had the focus
  const source = new Input('text', { 'data-comma': '' });
  source.type_('2,5');
  handlers.input({ target: source, isTrusted: false });
  ok(source.value === '2.5' && DC.typed('2,5') === '2.5', 'a box filled from a layout\'s info box is read by the rule');
}
{
  // the same in a browser that itself takes a comma, whose number boxes this file leaves alone
  const theirs = attach({ browserComma: true });
  const size = new Input('text', { inputmode: 'decimal' });
  size.ownerDocument.activeElement = size;
  theirs.focusin({ target: size });
  size.type_('1,000');
  theirs.input({ target: size, isTrusted: false });
  ok(size.value === '1,000' && DC.typed('10,20') === '10,20', 'there too what a script types in a size box is read as written');
  theirs.keydown({ target: size, key: 'Tab', isTrusted: true });
}
{
  // a number box that is a text box steps by the arrow keys and sends its events itself: the rule still holds for them
  const box = new Input('number'); box.value = '1';
  box.ownerDocument.createElement = () => { const p = { value: '', stepUp() { p.value = String(Number(p.value) + 1); } }; return p; };
  focus(box);
  box.ownerDocument.activeElement = box;
  let seen;
  box.dispatchEvent = (e) => { if (e.type === 'input') { handlers.input({ target: box, isTrusted: false }); seen = [box.value, DC.typed('2,5')]; } };
  box.fire('keydown', { key: 'ArrowUp', preventDefault() {} });
  ok(eq(seen, ['2', '2.5']), 'a step by the arrow keys is not taken for a script\'s typing');
}
lang('en');
{
  const box = new Input('number'); box.value = '10';
  focus(box);
  ok(box.type === 'number', 'in English a number box is left alone');
}

// ── the Surfaces panel (nurbs-ui/ does not import the reader): the real panel on a stand-in page ──
{
  class Elem {
    #value = ''; nodeType = 1; attrs = {}; on = {}; kids = []; dataset = {}; textContent = ''; title = '';
    constructor(tag) { this.tagName = tag.toUpperCase(); }
    get type() { return this.attrs.type || ''; }
    get value() { return this.#value; }
    set value(v) { this.#value = String(v); }
    setAttribute(n, v) { this.attrs[n] = String(v); if (n === 'value') this.#value = String(v); }
    getAttribute(n) { return this.attrs[n] ?? null; }
    hasAttribute(n) { return n in this.attrs; }
    addEventListener(t, f) { (this.on[t] ||= []).push(f); }
    append(...c) { this.kids.push(...c); }
    replaceChildren(...c) { this.kids = [...c]; }
    all() { return [this, ...this.kids.flatMap((k) => (k.all ? k.all() : [k]))]; }
    querySelector(q) { return this.all().find((e) => e !== this && e.tagName === q.toUpperCase()) || null; }
  }
  globalThis.document = { createElement: (tag) => new Elem(tag), createTextNode: (text) => ({ nodeType: 3, textContent: text }) };
  const N = await load('nurbs/index.js');
  const { Session } = await load('nurbs-ui/session.js');
  const { mountSurfacesPanel } = await load('nurbs-ui/panel.js');
  const open = (command) => {
    const session = new Session(N), page = new Elem('div');
    session.start(command);
    mountSurfacesPanel(page, { t: (k) => k, session, view: { mode: 'shaded', cvs: false, comb: false, iso: 0 }, setView() {}, print() {} });
    return { session, page, find: (pred) => page.all().find(pred) };
  };
  // as in the page: mount()'s listener on the way down, then the box's own
  const send = (el, type) => { const event = { target: el }; handlers[type]?.(event); for (const f of el.on[type] || []) f(event); };

  const points = (text) => {
    const { session, find } = open('curve.points');
    const area = find((e) => e.tagName === 'TEXTAREA');
    area.value = text;
    send(area, 'change');
    return { at: session.points, refused: !!find((e) => e.textContent === 'nurbs.ui.err.points') };
  };
  lang('de');
  const read = (text, at) => { const got = points(text); ok(!got.refused && eq(got.at, at), `points ${JSON.stringify(text)} are read as ${JSON.stringify(at)}`); };
  read('0, 0, 0\n50, 0, 10', [[0, 0, 0], [50, 0, 10]]);
  read('0,5 360\n1,5 2 0', [[0.5, 360, 0], [1.5, 2, 0]]);
  read('0,5, 1,5\n10, 20', [[0.5, 1.5, 0], [10, 20, 0]]);
  for (const text of ['0,0, 10\n5,0, 10', '0,0 , 10\n5 0 0', '0, 0,10\n5 0 0', '10, 2,5; 5 0 0']) {
    const got = points(text);
    ok(got.refused && !got.at?.length, `points ${JSON.stringify(text)} could be two things and are refused, not taken as points of two numbers`);
  }
  lang('en');
  read('0,0, 10\n5,0, 10', [[0, 0, 10], [5, 0, 10]]);

  lang('de');
  const { session, find } = open('curve.formula');
  const names = find((e) => e.dataset?.nurbsOpt === 'names');
  handlers.focusin({ target: names });
  names.value = 'r = 2,5; k = max(1,3)';
  send(names, 'input');
  const whileTyping = session.opts.names;
  send(names, 'change');
  const { parseNames } = await load('nurbs/formula.js');
  ok(whileTyping === 'r = 2.5; k = max(1,3)' && session.opts.names === whileTyping && names.value === whileTyping && eq(parseNames(session.opts.names), { r: 2.5, k: 3 }), 'the named numbers of a curve from formulas read 2,5 while typed and when entered; a function keeps its comma');
  delete globalThis.document;
}

console.log(`\ntest-modelcraft-decimal-comma: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
