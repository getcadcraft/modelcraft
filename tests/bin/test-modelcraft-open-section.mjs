#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * What leads to a section of the right-hand panel opens it (seen in the 0.17 app: Views > Reference pictures... folded every section
 * and opened none; a .3dm read with exact surfaces, and a click on a lamp's mark, left Surfaces and Lights folded). The panel's markup
 * (ui.inc), the shell's folding (app-settings.js) and the app's code for the three ways are the real ones; the page is a stand-in.
 *   node bin/test-modelcraft-open-section.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import nodeModule from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SITE = path.join(ROOT, 'public_html/assets'), APP = path.join(SITE, 'apps/modelcraft/dev');
const app = (p) => import(pathToFileURL(path.join(APP, p)).href);
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail) => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === undefined ? '' : ' - ' + JSON.stringify(detail).slice(0, 300))); } };

// three draws, and nothing is drawn here: a stand-in by its name
const NONE = 'data:text/javascript,export class Group {}';
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (spec, ctx, next) => (spec === 'three' ? { url: NONE, shortCircuit: true } : next(spec, ctx)) });
else nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(spec, ctx, next) { return spec === 'three' ? { url: ${JSON.stringify(NONE)}, shortCircuit: true } : next(spec, ctx); }`));

// ---- a page small enough to read: elements with attributes, and the selectors the folding asks for ----
const compound = /(?::scope|\*|^[\w-]+)|\.([\w-]+)|\[([\w-]+)(?:([*]?)=["']?([^"'\]]*)["']?)?\]/g;
class El {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.nodeType = 1; this.attrs = new Map(); this.children = []; this.parentNode = null; this.heard = {}; this.scrolled = 0; this.style = {}; }
  get attributes() { return [...this.attrs].map(([name, value]) => ({ name, value })); }
  get className() { return this.getAttribute('class') || ''; } set className(v) { this.setAttribute('class', v); }
  get parentElement() { return this.parentNode; }
  get open() { return this.hasAttribute('open'); } set open(on) { if (on) this.setAttribute('open', ''); else this.removeAttribute('open'); }
  get classList() {
    const has = () => new Set(this.className.split(/\s+/).filter(Boolean)), put = (s) => { this.className = [...s].join(' '); };
    return { contains: (c) => has().has(c), add: (c) => put(has().add(c)), remove: (c) => { const s = has(); s.delete(c); put(s); }, toggle: (c, on = !has().has(c)) => { const s = has(); if (on) s.add(c); else s.delete(c); put(s); } };
  }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  hasAttribute(k) { return this.attrs.has(k); }
  removeAttribute(k) { this.attrs.delete(k); }
  appendChild(n) { n.remove(); n.parentNode = this; this.children.push(n); return n; }
  remove() { const p = this.parentNode; if (p) p.children.splice(p.children.indexOf(this), 1); this.parentNode = null; }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  is(one) {
    let from = 0;
    for (const m of one.matchAll(compound)) {
      if (m.index !== from) throw new Error('the stand-in page cannot read ' + one);
      from += m[0].length;
      if (m[1] ? !this.classList.contains(m[1]) : m[2] ? !(this.attrs.has(m[2]) && (m[4] === undefined || (m[3] ? this.attrs.get(m[2]).includes(m[4]) : this.attrs.get(m[2]) === m[4]))) : m[0] !== '*' && this.tagName !== m[0].toUpperCase()) return false;
    }
    if (from !== one.length) throw new Error('the stand-in page cannot read ' + one);
    return true;
  }
  matches(sel) { return sel.split(',').some((s) => { const steps = s.trim().split(/\s*>\s*|\s+/); return this.is(steps.at(-1)) && (steps.length < 2 || !!this.parentNode?.closest(steps.at(-2))); }); }
  closest(sel) { for (let n = this; n; n = n.parentNode) if (n.matches(sel)) return n; return null; }
  * all() { for (const c of this.children) { yield c; yield * c.all(); } }
  querySelectorAll(sel) { const own = sel.split(',').map((s) => s.trim()); return [...this.all()].filter((n) => own.some((s) => (s.startsWith(':scope > ') ? n.parentNode === this && n.matches(s.slice(9)) : n.matches(s)))); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  addEventListener(type, fn) { (this.heard[type] ??= []).push(fn); }
  click() { for (let n = this; n; n = n.parentNode) for (const fn of n.heard.click || []) fn({ target: this, preventDefault() {}, stopPropagation() {} }); }
  scrollIntoView() { this.scrolled++; }
}
const VOID = new Set(['input', 'br', 'img', 'hr']);
/** The right-hand panel as ui.inc writes it: its elements and their attributes, without the words. */
function panelOf(src) {
  const from = src.indexOf('<aside class="mc-panel mc-right"'), html = src.slice(from, src.indexOf('</aside>', from)).replace(/<\?[\s\S]*?\?>/g, '');
  let top = null, at = null;
  for (const [, end, tag, rest] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|[^">])*)>/g)) {
    if (end) { at = at.parentNode; continue; }
    const n = new El(tag);
    for (const [, k, v] of rest.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) n.setAttribute(k, v ?? '');
    if (at) at.appendChild(n); else top = n;
    if (!VOID.has(tag)) at = n;
  }
  return top;
}
const UI = read(path.join(APP, 'ui.inc')), SHELL = read(['js', 'scripts'].map((d) => path.join(SITE, d, 'app-settings.js')).find((p) => fs.existsSync(p)));
const engine = SHELL.slice(SHELL.indexOf('  var AF = (function () {'), SHELL.indexOf('  window.ccAutoFocus = AF;'));
ok(engine.length > 5000, 'the shell’s folding is where this test reads it (app-settings.js)');

const kept = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) }, configurable: true, writable: true });
globalThis.window = globalThis;
globalThis.location ??= { search: '', href: 'http://127.0.0.1/' };
globalThis.addEventListener ??= () => {};
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
globalThis.requestIdleCallback = () => 0;   // the textures' swatches are not drawn
globalThis.MutationObserver = class { observe() {} disconnect() {} };

/** The page as it starts: every section folded but the first. lab: as in the lab build, where a heading folds its own section only. */
function start({ lab = false, off = false } = {}) {
  kept.clear();
  if (off) kept.set('cc-autofocus', 'off');
  const body = new El('body'), panel = panelOf(UI);
  body.setAttribute('data-app', 'modelcraft'); if (lab) body.className = 'shell-lab';
  body.appendChild(panel);
  globalThis.document = { body, readyState: 'complete', addEventListener() {}, createElement: (t) => new El(t), querySelector: (q) => body.querySelector(q), querySelectorAll: (q) => body.querySelectorAll(q), getElementById: () => null };
  const AF = new Function('window', 'document', 'localStorage', 'T', 'setTimeout', engine + '\nreturn AF;')(globalThis, document, localStorage, (k) => k, () => 0);
  AF.auto();
  globalThis.ccAutoFocus = AF;
  const secs = () => panel.children.filter((s) => s.tagName === 'SECTION'), headOf = (s) => s.querySelector(':scope > [data-af-id]');
  const at = { panel, sec: (q) => body.querySelector(q), head: (q) => headOf(at.sec(q)),
    ids: () => secs().map((s) => headOf(s)?.getAttribute('data-af-id')),
    scrolled: (q) => [at.sec(q), ...at.sec(q).all()].some((n) => n.scrolled > 0),
    shows: (q) => at.sec(q).children.every((n) => !n.classList.contains('af-collapsed')),
    open: () => secs().filter((s) => s.children.every((n) => !n.classList.contains('af-collapsed'))).map((s) => headOf(s)?.getAttribute('data-af-id') ?? '?') };
  return at;
}

const SAID = [], t = (k) => k;
/** Any part of the page: every property is another one, every call gives one; `own` holds the parts that matter. */
const any = (own = {}) => new Proxy(function () {}, {
  get: (_, k) => { if (k in own) return own[k]; if (k === 'then') return undefined; if (k === Symbol.toPrimitive) return () => ''; if (k === Symbol.iterator) return [][Symbol.iterator].bind([]); return (own[k] = any()); },
  set: (_, k, v) => { own[k] = v; return true; }, apply: () => any(),
});
const { openSection } = await app('open-section.js').catch(() => ({}));

// ---- the three ways, each as the app has it ----
/** Views > Reference pictures...: the listener modelcraft.js gives the menu entry (the file itself needs a page). */
const MENU = /querySelector\('\[data-refpic-menu\]'\)\?\.addEventListener\('click', (.+)\);\n/.exec(read(path.join(APP, 'modelcraft.js')))?.[1];
ok(!!MENU, 'the menu entry’s listener is where this test reads it (modelcraft.js)');
async function pictures(at) {
  let loaded = 0;
  new Function('root', 'closeMenus', 'openRefPics', 'openSection', 'window', 'return ' + MENU)(document, () => {}, async () => { loaded++; }, openSection, globalThis)();
  await new Promise((r) => setTimeout(r, 5));
  return loaded === 1;
}
/** Import a .3dm, With exact surfaces. */
const { mountImport } = await app('import-ui.js');
const sampler = fs.readFileSync(path.join(ROOT, 'fixtures/showcase/3dm-sampler.3dm'));
async function exact3dm() {
  let items = 0;
  globalThis.modelcraft = { openSurfaces: async () => ({ session: { importDoc: (doc) => { items = doc.items.length; return { ok: true }; } } }) };
  const file = new File([sampler], 'sampler.3dm');
  const page = document; globalThis.document = any({ querySelector: page.querySelector, createElement: () => any() });   // the card "Opening ..." is no part of this
  await mountImport({ model: any(), host: { path: [], sel: [] }, tools: any(), print: (m) => SAID.push(m), fileHost: any(), bytesOf: async (f) => new Uint8Array(await f.arrayBuffer()), ask: async () => 'exact', afterHistory() {}, cam: any(), view: any(), t }).importFile(file);
  globalThis.document = page;
  return items > 0;
}
/** A click on a lamp's mark in the view, with Select. */
const { mountPaintLights } = await app('paint-lights-ui.js'), { Model } = await app('model.js');
async function lamp(at) {
  const heard = [], ST = {}, page = document, model = new Model(), id = model.addLight({ kind: 'point', p: [0, 0, 1] });
  globalThis.document = any({ createElement: () => any(), readyState: 'complete' });
  const own = { '[data-lights-sec]': at.sec('[data-lights-sec]') };
  mountPaintLights({ ST, ui: any({ over: { addEventListener: (type, fn) => { if (type === 'pointerdown') heard.push(fn); }, getBoundingClientRect: () => ({ left: 100, top: 50 }) } }), model, cam: any({ viewProj: () => null, project: () => [40, 30] }), host: any({ path: [], sel: [] }),
    view: any(), tools: { name: 'select', paintColor: null }, print: (m) => SAID.push(m), setTool() {}, scheduleInfo() {}, root: any({ querySelector: (q) => own[q] || any(), querySelectorAll: () => [] }), t });
  let taken = 0;
  for (const fn of heard) fn({ button: 0, clientX: 141, clientY: 79, stopImmediatePropagation() { taken++; }, preventDefault() {} });
  globalThis.document = page;
  return ST.selLight === id && taken === 1;
}
const WAYS = [['Views > Reference pictures...', pictures, '[data-refpic-sec]', 'refpic-sec'], ['a .3dm With exact surfaces', exact3dm, '[data-nurbs-sec]', 'nurbs-sec'], ['a click on a lamp’s mark', lamp, '[data-lights-sec]', 'lights-sec']];

for (const [name, go, q, id] of WAYS) for (const lab of [false, true]) {
  const where = name + (lab ? ' (lab)' : '');
  const a = start({ lab });
  ok(a.open().length === 1 && !a.shows(q), where + ': one section is open at the start, not this one', a.open());
  ok(await go(a), where + ': it does its work', SAID.at(-1));
  ok(a.shows(q) && a.head(q).getAttribute('aria-expanded') === 'true', where + ': its section is open', a.open());
  ok(a.scrolled(q), where + ': and scrolled to');
  ok(String(a.open()) === id, where + ': the others fold, as with every section the app opens', a.open());

  const b = start({ lab });
  b.head('[data-af-id="scenes"]').querySelector('button[data-af-lock]').click();   // the lock on Scenes, then its heading
  b.head('[data-af-id="scenes"]').click();
  await go(b);
  ok(b.shows(q) && b.shows('[data-af-id="scenes"]'), where + ': a locked section stays open beside it', b.open());

  const c = start({ off: true, lab });
  await go(c);
  ok(c.open().length === c.ids().length && c.scrolled(q), where + ': with Auto-focus panels off nothing folds, and it is scrolled to', c.open());
}
for (const [name, go, q, id] of WAYS) {   // the lab build lets a person keep several open
  const a = start({ lab: true });
  a.head(q).click(); a.head('[data-af-id="scenes"]').click();
  const was = String(a.open());
  await go(a);
  ok(was.includes(id) && was.includes('scenes') && String(a.open()) === was, name + ': a section that is open already leaves the others as they are', [was, a.open()]);
}

// ---- every section the app opens by its name has that name ----
{
  const ids = new Set(start().ids()), named = [];
  for (const f of fs.readdirSync(APP).filter((x) => x.endsWith('.js'))) for (const [, id] of fs.readFileSync(path.join(APP, f), 'utf8').matchAll(/\.reveal\('([\w.-]+)'/g)) named.push([f, id]);
  ok(named.length > 0 && named.every(([, id]) => ids.has(id)), 'reveal() names a section the panel has', named.filter(([, id]) => !ids.has(id)));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
