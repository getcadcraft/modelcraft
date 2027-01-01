#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-surfaces-numbers.mjs — the number boxes of the Surfaces panel (modelcraft/dev/nurbs-ui/): 1,000 can mean a thousand or
 * one, so it is refused in words and nothing changes, in every box that takes one number; 2,5 stays two and a half, and in a language
 * that writes decimals with a comma 1,000 is one. Also the result line after a kept move is changed, and Tab out of its box. The real
 * session and panel on a stand-in page. No library needed.
 *
 *   node bin/test-modelcraft-surfaces-numbers.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' — ' + detail)); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const EN = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const I = await load('i18n.js');
const DC = await load('decimal-comma.js');
const N = await load('nurbs/index.js');
const { Session } = await load('nurbs-ui/session.js');
const { mountSurfacesPanel } = await load('nurbs-ui/panel.js');
const { curve: C, construct: K, doc: D, solid: B } = N;
const lang = (locale) => I.init({ locale, strings: EN });
lang('en');
const words = (e) => (e ? I.t(e.key, e.vars || {}) : '');
const TWO = '“1,000” could mean 1000 or 1.000. Type it without the comma, or with a point. Nothing was changed.';

// ── the boxes of every command, through the session: the text typed, the value kept ──
{
  let commands = 0, boxes = 0;
  const wrong = [], lost = [], kinds = new Set(['number', 'int', 'optnum']);
  for (const cmd of Object.keys(N.tools.COMMANDS)) {
    const s = new Session(N);
    s.start(cmd);
    if (s.cmd !== cmd) continue;
    let any = false;
    for (const f of s.fields().filter((x) => kinds.has(x.kind))) {
      const was = s.opts[f.name], e = s.setOption(f.name, '1,000');
      any = true; boxes++;
      if (words(e) !== TWO || s.opts[f.name] !== was) wrong.push(`${cmd} ${f.name} = ${s.opts[f.name]}`);
      if (f.kind !== 'int' && !s.setOption(f.name, '0.5') && (s.setOption(f.name, '0,5') || s.opts[f.name] !== 0.5)) lost.push(`${cmd} ${f.name}`);
    }
    if (any) commands++;
  }
  ok(commands > 20 && boxes > 40 && !wrong.length, `1,000 is refused in the number boxes of every command (${boxes} boxes of ${commands} commands), and the value stays`, wrong.slice(0, 6).join('; '));
  ok(!lost.length, 'a box that takes 0.5 takes 0,5 for it', lost.join('; '));
}
{
  const s = new Session(N);
  s.start('solid.sphere');
  const read = (text) => { s.opts.radius = 7; const e = s.setOption('radius', text); return e ? words(e) : s.opts.radius; };
  for (const [text, v] of [['1000', 1000], ['1000.5', 1000.5], ['1.000', 1], ['2,5', 2.5], [' 2,5 ', 2.5], ['12,75', 12.75], ['0,125', 0.125], ['1,0000', 1], ['1234,500', 1234.5], ['1,5e3', 1500], ['250000', 250000]]) ok(read(text) === v, `${JSON.stringify(text)} is ${v}`, read(text));
  ok(read('12,500') === TWO.replace('1,000', '12,500').replace('1000', '12500').replace('1.000', '12.500'), '12,500 is refused, both readings named', read('12,500'));
  for (const [text, whole] of [['1,000,000', '1000000'], ['1,000.5', '1000.5'], ['10,000,000.25', '10000000.25']]) ok(read(text) === `Type the number without thousands marks: ${whole}. Nothing was changed.`, `${text}: the refusal says to type ${whole}`, read(text));
  ok(['1,00,000', '1.000,5', '1 000', '1,2,3', 'x', '1,'].map(read).join() === [...Array(5).fill(EN['nurbs.ui.err.number']), 1].join(), 'other text that is no number is refused as before', ['1,00,000', '1.000,5', '1 000', '1,2,3', 'x', '1,'].map(read).join(' | '));
  ok(s.opts.radius === 1, 'and an unfinished "1," is 1, as before');
}

// ── the boxes with a reader of their own ──
{
  const at = (cmd) => { const s = new Session(N); s.start(cmd); return s; };
  let s = at('surface.loft');
  s.setLoftPoint('point', '0, 0, 50'); s.setLoftPoint('tip', 'rounded');
  ok(words(s.setLoftPoint('fullness', '1,000')) === TWO && s.opts.fullness === 1 && !s.setLoftPoint('fullness', '1,5') && s.opts.fullness === 1.5, 'Loft to a point: Fullness');

  s = at('surface.fill_hole');
  ok(words(s.setOption('height', '-1,250')) === TWO.replace('1,000', '-1,250').replace('1000', '-1250').replace('1.000', '-1.250') && s.opts.height === 0 && !s.setOption('height', '-2,5') && s.opts.height === -2.5, 'Fill hole: Height, also below zero');

  s = at('solid.fillet_edges');
  s.setOption('size', 'points');
  const rows = JSON.stringify(s.opts.points);
  ok(words(s.setPoint(0, 'radius', '1,000')) === TWO && JSON.stringify(s.opts.points) === rows && !s.setPoint(0, 'radius', '3,5') && s.opts.points[0].radius === 3.5 && !s.setPoint(0, 'percent', '12,5') && s.opts.points[0].t === 0.125, 'Fillet, Radius at points: a row');

  const refused = ['radius', 'distance', 'each'].map((f) => words(s.setCorner('c', f, '1,000', 'a|b')));
  ok(refused.every((x) => x === TWO) && s.cornerSet.c.distance === '' && !Object.keys(s.cornerSet.c.each).length && !s.edgeRadius['a|b'], 'Fillet several edges: the boxes of a corner and of one edge', refused.join(' | '));
  ok(!s.setCorner('c', 'distance', '4,5') && s.cornerSet.c.distance === 4.5 && !s.setCorner('c', 'distance', '') && s.cornerSet.c.distance === '', 'they take 4,5, and blank for the default');

  let doc = D.newDoc();
  const ids = [[[0, 0, 0], [100, 0, 0]], [[100, 0, 0], [50, 80, 0]], [[50, 80, 0], [0, 0, 0]]].map(([a, b]) => { const x = D.add(doc, 'curve', C.line(a, b)); doc = x.doc; return x.id; });
  s = new Session(N, { doc });
  s.start('surface.coons');
  for (const id of ids) s.pick({ id });
  const patch = s.run('Patch').ids[0], before = JSON.stringify(s.doc), r = s.setCrown(patch, '1,000');
  ok(!r.ok && words(r.error) === TWO && JSON.stringify(s.doc) === before && s.setCrown(patch, '2,5').ok && D.item(s.doc, patch).patch.crown === 2.5, 'the crown of a patch in the list');
}

// ── the panel on a stand-in page ──
class El {
  #value = ''; nodeType = 1; attrs = {}; on = {}; kids = []; dataset = {}; parent = null; disabled = false; checked = false; textContent = ''; title = ''; style = {};
  constructor(tag) { this.tagName = tag.toUpperCase(); }
  get type() { return this.attrs.type || ''; }
  get id() { return this.attrs.id || ''; }
  get value() { return this.#value; }
  set value(v) { this.#value = String(v); }
  get ownerDocument() { return document; }
  get isConnected() { return this === document.body || !!this.parent?.isConnected; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.#value = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  hasAttribute(k) { return k in this.attrs; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  append(...c) { for (const k of c) k.parent = this; this.kids.push(...c); }
  replaceChildren(...c) { for (const k of this.kids) k.parent = null; this.kids = []; this.append(...c); if (!document.activeElement.isConnected) document.activeElement = document.body; }
  remove() { this.parent.kids = this.parent.kids.filter((k) => k !== this); this.parent = null; }
  all() { return [this, ...this.kids.flatMap((k) => (k.all ? k.all() : []))]; }
  querySelectorAll(q) { const tags = q.toUpperCase().split(', '); return this.all().filter((e) => e !== this && tags.includes(e.tagName)); }
  querySelector(q) { const k = q.slice(6, -1).replace(/-(\w)/g, (m, c) => c.toUpperCase()); return this.all().find((e) => k in e.dataset) || null; }   // [data-…]
  getClientRects() { return [{}]; }
  select() { this.selected = true; }
  focus() { document.activeElement = this; }
}
const page = { body: null, activeElement: null, createElement: (t) => new El(t), createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }) };
globalThis.document = page;
page.body = page.activeElement = new El('body');
const handlers = {};
DC.mount({ addEventListener: (type, f) => { handlers[type] = f; } }, { browserComma: false });   // as the app does for the whole page

function open(start) {
  const s = new Session(N, { onChange: (why) => { if (why !== 'focus') panel?.refresh(); } });
  const box = new El('div'), printed = [];
  let panel = null;
  page.body.replaceChildren(box);
  start(s);
  panel = mountSurfacesPanel(box, { t: I.t, poles: true, session: s, view: { mode: 'shaded', cvs: true }, setView() {}, print: (x) => printed.push(x), base: () => 'm' });
  const all = (k) => box.all().filter((e) => k in e.dataset), at = (k) => all(k)[0];
  const send = (el, type, more = {}) => {   // the page's listeners on the way down, the box's own, the panel's on the way up
    const e = { target: el, isTrusted: true, preventDefault() { this.defaultPrevented = true; }, ...more };
    handlers[type]?.(e);
    for (let x = el; x; x = x.parent) for (const f of x.on[type] || []) f(e);
  };
  return {
    s, all, at, send, printed,
    error: () => box.all().find((e) => 'nurbsError' in e.dataset)?.textContent || '',
    line: () => box.all().find((e) => e.attrs['aria-live'])?.textContent || '',
    type(el, text) { el.focus(); send(el, 'focusin'); for (let n = Math.min(1, text.length); n <= text.length; n++) { el.value = text.slice(0, n); send(el, 'input'); } return el; },
    /** Tab as a browser does it: the key, the box's change when it was typed in, then the next control if it is still there. */
    async tab(el, { typed = true, back = false } = {}) {
      const list = page.body.querySelectorAll('button, input, select, textarea, summary').filter((x) => !x.disabled), next = list[list.indexOf(el) + (back ? -1 : 1)];
      send(el, 'keydown', { key: 'Tab', shiftKey: back });
      page.activeElement = page.body;
      if (typed) send(el, 'change');
      if (next.isConnected) next.focus();
      await new Promise((r) => setTimeout(r, 5));
      return page.activeElement;
    },
  };
}
const net = () => open((s) => { s.start('surface.fromNet'); s.setOption('source', 'flat'); s.run('Net'); s.pickPoleList(s.doc.items[0].id, [[1, 1]]); });
const kept = (p) => (p.s.doc.items[0].moves?.list || []).map((m) => m.distance).join();
const move = (p, text) => { p.type(p.at('nurbsMoveDist'), text); p.send(p.at('nurbsMove'), 'click'); };
const change = (p, i, text) => { const el = p.type(p.all('nurbsKeptDistance')[i], text); p.send(el, 'change'); };

{
  const p = net(), flat = JSON.stringify(p.s.doc);
  move(p, '1,000');
  ok(p.error() === TWO && JSON.stringify(p.s.doc) === flat && p.at('nurbsMoveDist').value === '1,000', 'Move points: 1,000 is refused in words, no point moves, and the text stays in the box', p.error() || kept(p));
  p.type(p.at('nurbsMoveDist'), '1,000'); p.send(p.at('nurbsMoveDist'), 'keydown', { key: 'Enter' });
  ok(p.error() === TWO && JSON.stringify(p.s.doc) === flat, 'the same with Enter', kept(p));
  move(p, '1,000,000');
  ok(p.error().includes('1000000') && JSON.stringify(p.s.doc) === flat, '1,000,000 is refused with the number to type', p.error());
  move(p, '');
  ok(p.error() === EN['nurbs.err.pole_value'] && JSON.stringify(p.s.doc) === flat, 'an empty box is refused as before', p.error());
  move(p, '1000'); move(p, '2,5');
  ok(!p.error() && kept(p) === '1000,2.5', '1000 moves the point 1,000 mm and 2,5 moves it 2.5 mm', kept(p));

  const two = JSON.stringify(p.s.doc);
  change(p, 0, '1,000');
  ok(p.error() === TWO && JSON.stringify(p.s.doc) === two && p.all('nurbsKeptDistance')[0].value === '1000', 'Kept moves: 1,000 is refused in words and the move keeps its distance', p.error() || kept(p));
  change(p, 0, '7,5');
  ok(!p.error() && kept(p) === '7.5,2.5', 'Kept moves: 7,5 is 7.5', kept(p));
  ok(p.line() === 'The distance of move 1 is now 7.5 mm.' && p.printed.at(-1) === p.line(), 'the result line tells of the move that was changed, not of the last Move', p.line());
  p.send(p.all('nurbsKeptDelete')[1], 'click');
  ok(kept(p) === '7.5' && p.line() === '', 'after a kept move is deleted the line of an earlier one is gone', p.line());
}
{
  const p = net(), tol = () => p.at('nurbsNetTol'), enter = (text) => p.send(p.type(tol(), text), 'change');
  enter('1,000');
  ok(p.error() === TWO && tol().value === '0.001', 'Control net: the tolerance box refuses 1,000 in the same words', p.error());
  enter('0,01');
  ok(!p.error() && tol().value === '0.01', 'and takes 0,01', p.error());
  enter('0');
  ok(p.error() === EN['nurbs.err.net_option'] && tol().value === '0.01', '0 is refused as before', p.error());
}
{
  const p = net();
  move(p, '10'); move(p, '20');
  const [first, second] = p.all('nurbsKeptDistance');
  let to = await p.tab(p.type(first, '12'));
  ok(kept(p) === '12,20' && to.dataset.nurbsKeptDelete === first.dataset.nurbsKeptDistance && to.isConnected, 'Tab after a new distance goes on to the Delete button beside it, as Tab does when nothing was typed', to.tagName);
  to = await p.tab(p.all('nurbsKeptDelete')[0], { typed: false });
  ok(to.dataset.nurbsKeptDistance === second.dataset.nurbsKeptDistance, 'and from there to the next distance');
  to = await p.tab(p.type(p.all('nurbsKeptDistance')[1], '21'), { back: true });
  ok(kept(p) === '12,21' && to.dataset.nurbsKeptDelete === first.dataset.nurbsKeptDistance && to.isConnected, 'Shift+Tab goes back the same way', to.tagName);
}
{
  const p = open((s) => s.start('curve.formula')), tol = () => p.s.opts.tol, was = tol(), box = () => p.all('nurbsOpt').find((e) => e.dataset.nurbsOpt === 'tol');
  p.type(box(), '1,000');
  ok(tol() === was, 'Curve from formulas: the preview does not take 1,000 for a tolerance', tol());
  p.send(box(), 'change');
  ok(p.error() === TWO && tol() === was && box().value === String(was), 'and when it is entered it is refused, with the tolerance as it was', `${p.error()} ${tol()}`);
  p.type(box(), '0,25'); p.send(box(), 'change');
  ok(!p.error() && tol() === 0.25, '0,25 is 0.25, and the refusal before it is gone', `${p.error()} ${tol()}`);
  p.type(box(), '2000'); p.send(box(), 'change');
  ok(p.error() === I.t('nurbs.ui.err.range', { min: 1e-6, max: 1000 }) && tol() === 0.25, 'a tolerance out of range is refused and the one before stays', `${p.error()} ${tol()}`);
  p.type(box(), '0,5'); p.s.onChange('pick');   // the panel is drawn again while the box is typed in
  const t1 = p.all('nurbsOpt').find((e) => e.dataset.nurbsOpt === 't1'); p.type(t1, '3'); p.send(t1, 'change');
  ok(!p.error() && tol() === 0.5 && box().value === '0.5', 'drawn again while a tolerance is typed, the box and the option still agree', `${box().value} ${tol()}`);
}
lang('de');
{
  const p = net();
  move(p, '1,5');
  ok(!p.error() && kept(p) === '1.5', 'in German 1,5 is 1.5', p.error() || kept(p));
  move(p, '1,000');
  ok(!p.error() && kept(p) === '1.5,1', 'and 1,000 is 1, as everywhere in the app: the comma is the decimal mark', p.error() || kept(p));
  change(p, 1, '2,250');
  ok(!p.error() && kept(p) === '1.5,2.25', 'also in the list of kept moves', p.error() || kept(p));
  move(p, '1.000,5');
  ok(p.error() !== '' && kept(p) === '1.5,2.25', '1.000,5 is refused', kept(p));
  DC.useSetting(() => false);
  move(p, '1,000');
  ok(p.error() === TWO && kept(p) === '1.5,2.25', 'with the setting for a decimal comma off, 1,000 is refused as in English', p.error() || kept(p));
  DC.useSetting(() => true);
}
lang('en');

console.log(`\ntest-modelcraft-surfaces-numbers: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
