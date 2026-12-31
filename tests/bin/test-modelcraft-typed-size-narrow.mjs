#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-typed-size-narrow.mjs — a size typed in a narrow window. The phone layout folds the status line, and the value
 * box in it, behind the bar's Status button; a box that is not drawn takes no focus, so of "50mm" the "5" got there and the "m"
 * started Move (pointer-ui.js, typing-line.js, modelcraft.css). The real key handler and the real tools run here on a small
 * stand-in page: an element takes the focus only if the app's and the shell's own style sheets draw it. No browser, no library.
 *
 *   node bin/test-modelcraft-typed-size-narrow.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets');
const APP = path.join(SITE, 'apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)));
const sheet = (f) => ['css', 'styles/css'].map((d) => path.join(SITE, d, f)).find((p) => fs.existsSync(p));
const SHEETS = [sheet('app-shell.css'), sheet('app-workspace.css'), path.join(APP, 'modelcraft.css')];

let pass = 0, fail = 0;
const VERBOSE = process.argv.includes('--verbose');
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };

// ── which rules draw an element: the "display" of a style sheet, by importance, specificity and order ──
const cut = (s, at) => {   // split at top-level characters, outside brackets
  const out = []; let depth = 0, from = 0;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--; else if (!depth && at.includes(c)) { out.push(s.slice(from, i)); from = i + 1; } }
  return [...out, s.slice(from)].map((x) => x.trim()).filter(Boolean);
};
function rulesOf(css, width) {
  const out = [];
  const media = (q) => cut(q, ',').some((one) => (one.match(/\([^)]*\)/g) || ['(none)']).every((f) => { const m = /\((min|max)-width:\s*([\d.]+)px\)/.exec(f); return !!m && (m[1] === 'min' ? width >= +m[2] : width <= +m[2]); }));   // a mouse, a screen, no reduced motion
  const read = (s) => {
    for (let i = 0; i < s.length;) {
      const open = s.indexOf('{', i); if (open < 0) return;
      const semi = s.indexOf(';', i); if (semi >= 0 && semi < open) { i = semi + 1; continue; }   // @import, @charset
      let depth = 1, k = open + 1; while (k < s.length && depth) { if (s[k] === '{') depth++; else if (s[k] === '}') depth--; k++; }
      const head = s.slice(i, open).trim(), body = s.slice(open + 1, k - 1); i = k;
      if (head.startsWith('@media')) { if (media(head.slice(6))) read(body); continue; }
      if (head.startsWith('@')) continue;
      for (const d of cut(body, ';')) { const m = /^display\s*:\s*([\w-]+)\s*(!important)?$/.exec(d); if (m) for (const sel of cut(head, ',')) out.push({ sel, value: m[1], strong: !!m[2] }); }
    }
  };
  read(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  return out;
}
const TOKEN = /^(?:\*|([a-zA-Z][\w-]*)|\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]|::?([\w-]+))/;
/** The specificity of a compound selector that fits the element, or null. What this page cannot answer (:has, :hover, ::before) does not fit. */
function fits(el, sel) {
  let spec = 0;
  const id = 1e4, cls = 100;
  for (let s = sel; s;) {
    const m = TOKEN.exec(s); if (!m) return null;
    s = s.slice(m[0].length);
    if (m[1]) { if (el.tag !== m[1].toLowerCase()) return null; spec++; }
    else if (m[2]) { if (!el.classList.contains(m[2])) return null; spec += cls; }
    else if (m[3]) { if (el.id !== m[3]) return null; spec += id; }
    else if (m[4]) { const v = el.getAttribute(m[4]); if (v === null || (m[5] !== undefined && v !== m[5])) return null; spec += cls; }
    else if (m[6]) {
      let args = null;
      if (s[0] === '(') { let d = 1, k = 1; while (k < s.length && d) { if (s[k] === '(') d++; else if (s[k] === ')') d--; k++; } args = cut(s.slice(1, k - 1), ','); s = s.slice(k); }
      if (m[6] === 'is' || m[6] === 'where') { const got = args.map((a) => matches(el, a)).filter((x) => x !== null); if (!got.length) return null; if (m[6] === 'is') spec += Math.max(...got); }
      else if (m[6] === 'not') { if (args.some((a) => matches(el, a) !== null)) return null; spec += cls; }
      else if (m[6] === 'focus-within') { if (!el.contains(document.activeElement)) return null; spec += cls; }
      else if (m[6] === 'root') { if (el.parentElement) return null; spec += cls; }
      else return null;
    }
  }
  return spec;
}
function matches(el, sel) {
  const parts = cut(sel.replace(/\s*>\s*/g, ' >'), ' ');
  if (/[+~]/.test(sel.replace(/\([^)]*\)|\[[^\]]*\]/g, ''))) return null;
  const up = (node, i) => {   // the compounds left of i, from node's parents
    if (i < 0) return 0;
    const direct = parts[i + 1].startsWith('>'), want = parts[i].replace(/^>/, '');
    for (let n = node.parentElement; n; n = n.parentElement) { const s = fits(n, want); if (s !== null) { const rest = up(n, i - 1); if (rest !== null) return s + rest; } if (direct) return null; }
    return null;
  };
  const own = fits(el, parts.at(-1).replace(/^>/, ''));
  if (own === null) return null;
  const rest = up(el, parts.length - 2);
  return rest === null ? null : own + rest;
}
let RULES = [];
const displayOf = (el) => {
  let best = { value: el.hidden ? 'none' : 'block', strong: false, spec: -1 };
  for (const r of RULES) { const spec = matches(el, r.sel); if (spec !== null && (r.strong > best.strong || (r.strong === best.strong && spec >= best.spec))) best = { value: r.value, strong: r.strong, spec }; }
  return best.value;
};
const drawn = (el) => { for (let n = el; n; n = n.parentElement) if (displayOf(n) === 'none') return false; return true; };

// ── a small page ──
class Ev { constructor(type, more = {}) { Object.assign(this, { type, bubbles: true, defaultPrevented: false, stopped: false }, more); } preventDefault() { this.defaultPrevented = true; } stopPropagation() { this.stopped = true; } }
class El {
  constructor(tag, cls = '', attrs = {}) {
    Object.assign(this, { tag, tagName: tag.toUpperCase(), id: '', parentElement: null, children: [], attrs: { ...attrs }, dataset: {}, style: { setProperty() {} }, textContent: '', value: '', hidden: false, on: {} });
    const set = this.set = new Set(cls.split(' ').filter(Boolean));
    this.classList = { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c), toggle: (c, on = !set.has(c)) => { if (on) set.add(c); else set.delete(c); return on; } };
  }
  get ownerDocument() { return document; }
  append(...kids) { for (const k of kids) { k.parentElement = this; this.children.push(k); } return this; }
  getAttribute(n) { return n === 'class' ? [...this.set].join(' ') : n in this.attrs ? this.attrs[n] : null; }
  setAttribute(n, v) { this.attrs[n] = String(v); }
  contains(n) { for (let k = n; k; k = k.parentElement) if (k === this) return true; return false; }
  closest() { return null; }
  querySelector(sel) { for (const k of this.children) { if (matches(k, sel) !== null) return k; const d = k.querySelector(sel); if (d) return d; } return null; }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 667, height: 600, right: 667, bottom: 600 }; }
  addEventListener(type, fn, opt) { (this.on[type] ||= []).push({ fn, capture: opt === true || !!opt?.capture }); }
  removeEventListener(type, fn) { this.on[type] = (this.on[type] || []).filter((x) => x.fn !== fn); }
  setPointerCapture() {}
  focus() { if (document.activeElement === this || !drawn(this)) return; const from = document.activeElement; if (from !== document.body) from.leave(this); document.activeElement = this; fire(this, new Ev('focusin', { relatedTarget: from })); }
  blur() { if (document.activeElement === this) this.leave(null); }
  leave(to) { document.activeElement = document.body; fire(this, new Ev('focusout', { relatedTarget: to })); }
}
function fire(el, e) {
  e.target = el;
  const way = []; for (let n = el; n; n = n.parentElement) way.push(n); way.push(document);
  for (const n of [...way].reverse()) for (const h of [...(n.on[e.type] || [])]) if (h.capture && !e.stopped) h.fn(e);
  for (const n of way) for (const h of [...(n.on[e.type] || [])]) if (!h.capture && !e.stopped) h.fn(e);
  return !e.defaultPrevented;
}
const html = new El('html', 'cc-phone cc-st-closed'), body = new El('body', 'app-shell shell-lab shell-bar-next'), head = new El('head');
globalThis.document = Object.assign(new El('#document'), { activeElement: body, documentElement: html, body, head, createElement: (t) => new El(t), getElementById: () => null });
globalThis.window = globalThis;
document.defaultView = globalThis;
Object.assign(globalThis, { addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), getComputedStyle: () => ({ getPropertyValue: () => '' }), localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
const main = new El('main', 'mc'), stage = new El('div', 'mc-stage shell-phone-stage'), over = new El('canvas', 'mc-canvas', { tabindex: '0' }), hint = new El('div', 'mc-hint');
const line = new El('footer', 'mc-status shell-phone-status'), form = new El('form', 'mc-vcb'), box = new El('input', 'mc-vcb-input', { 'data-vcb': '' }), abc = new El('button', 'mc-vcb-kbd', { 'data-vcb-kbd': '' });
const tip = new El('span', 'mc-tip'), msg = new El('span', 'mc-msg'), units = new El('select', 'mc-select mc-units'), snap = new El('button', 'mc-toggle');
html.append(head, body.append(main.append(stage.append(over, hint), line.append(tip, msg, form.append(box, abc), units, snap))));

const css = (width) => { RULES = SHEETS.flatMap((f) => rulesOf(fs.readFileSync(f, 'utf8'), width)); };
css(667);
ok(!drawn(box) && drawn(over), 'the stand-in page: at 667 px the folded status line is not drawn, the view is');
html.classList.remove('cc-st-closed');
ok(drawn(box) && drawn(units), 'with the bar\'s Status button on, it is');
html.classList.add('cc-st-closed');

// ── the app's own key handler and tools ──
const I = await load('i18n.js');
I.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const V = await load('vec.js');
const { Model, faceArea } = await load('model.js');
const { Camera } = await load('camera.js');
const { sceneOf } = await load('infer.js');
const { Tools } = await load('tools.js');
const { mountPointer } = await load('pointer-ui.js');

const model = new Model(); model.units = 'mm';
const cam = new Camera(); cam.setSize(667, 600); cam.eye = [0.3, -0.5, 0.6]; cam.target = [0, 0, 0]; cam.clip(1);
let cache = null;
const host = {
  model, cam, path: [], sel: [], get units() { return model.units; },
  scene() { if (!cache || cache.version !== model.version) cache = sceneOf(model); return cache; },
  setSel(s) { host.sel = s; }, overlay() {}, tip(x) { tip.textContent = x; }, changed() {}, print(m) { msg.textContent = m || ''; },
  vcb(label, text) { if (document.activeElement !== box) box.value = text || ''; },   // as modelcraft.js
};
const tools = new Tools(host), nothing = () => {};
mountPointer({
  ST: { wsId: 'model' }, ui: { hint, over, stage, gl: new El('canvas'), vcb: box, vcbForm: form, msg }, cam, host, view: { w: 667, h: 600, invalidate: nothing }, tools, settings: {}, blender: () => false,
  toggle: nothing, print: host.print, setTool: (n) => tools.set(n), unhideEverything: nothing, eraseSelection: nothing, closeMenus: nothing, scheduleInfo: nothing, root: main, act: nothing, stopPlay: nothing, sayLock: nothing, t: I.t,
});
// what context-menu-ui.js does with Enter in the box
form.addEventListener('submit', (e) => { e.preventDefault(); const text = box.value.trim(), before = msg.textContent; if (text && tools.value(text)) { box.value = ''; if (msg.textContent === before) host.print(''); } box.blur(); over.focus(); });
/** One key, as a browser hands it on: to what has the focus, and into the box when the box has it. */
const key = (k) => {
  const at = document.activeElement;
  if (!fire(at, new Ev('keydown', { key: k, code: '', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }))) return;
  if (at === box && document.activeElement === box) { if (k === 'Enter') fire(form, new Ev('submit')); else if (k.length === 1) box.value += k; }
};
const type = (text) => [...text].forEach(key);
const at = (p) => { const s = cam.project(p); return { x: s[0], y: s[1] }; };
const start = (tool, from = [0, 0, 0], to = [0.1, 0.08, 0]) => { tools.escape(); box.blur(); over.focus(); key(tool); tools.click(...Object.values(at(from))); tools.move(at(to)); };
const said = () => `tool ${tools.name}, box "${box.value}"${document.activeElement === box ? '' : ' without the typing'}`;
const area = () => { const f = [...model.root.faces.values()].at(-1); return f === undefined ? 0 : faceArea(model.root, f) * 1e6; };

// ── Rectangle: 50mm,50mm ──
start('r');
ok(tools.name === 'rect' && tools.tool.busy && !drawn(line), 'R and a first corner: Rectangle runs, the line is folded');
type('50mm,50mm');
ok(tools.name === 'rect' && tools.tool.busy && box.value === '50mm,50mm' && document.activeElement === box, `"50mm,50mm" goes into the value box and Rectangle goes on (${said()})`);
ok(drawn(box) && drawn(tip) && !drawn(msg) && !drawn(units) && !drawn(snap), 'while it is typed the box shows, with the tool\'s line, not the rest of the status line');
key('Enter');
ok(tools.name === 'rect' && model.root.faces.size === 1 && Math.abs(area() - 2500) < 1e-6, `Enter makes a square of 50 mm (${model.root.faces.size} faces, ${area().toFixed(1)} mm²)`);
ok(!drawn(line) && document.activeElement === over, 'then the line folds away and the keys are the view\'s again');

// ── every tool that takes a length ──
for (const [k, tool] of [['l', 'line'], ['c', 'circle'], ['t', 'tape']]) {
  start(k, [0.2, 0, 0], [0.25, 0.06, 0]);
  type('2cm');
  ok(tools.name === tool && tools.tool.busy && box.value === '2cm' && document.activeElement === box, `${tool}: "2cm" goes into the value box (${said()})`);
  key('Escape');
  ok(tools.name === tool && box.value === '' && !drawn(line), `${tool}: Esc in the box clears it, and the line folds away`);
}

// ── a value the tool cannot read: the answer stays in sight until the next key or press ──
start('r', [0.3, 0, 0], [0.35, 0.05, 0]); type('5zz'); key('Enter');
ok(!!msg.textContent && drawn(msg) && !drawn(tip) && drawn(box) && document.activeElement === over && tools.tool.busy, `"5zz": what is wrong stays on screen, with the box (${msg.textContent})`);
fire(msg, new Ev('pointerdown'));
ok(drawn(msg), 'a press on the line itself leaves it there');
fire(over, new Ev('pointerdown', { pointerType: 'mouse', button: 1, clientX: 5, clientY: 5 }));
ok(!drawn(line), 'a press in the view folds it away');
type('5zz'); key('Enter'); key('Shift');
ok(!drawn(line), 'and so does the next key');
type('30mm,20mm'); key('Enter');
ok(Math.abs(area() - 600) < 1e-6 && !drawn(line), `a right value after a wrong one works (${area().toFixed(1)} mm²)`);

// ── another window comes to the front and goes: the box still has the typing ──
start('r', [0.4, 0, 0], [0.45, 0.05, 0]); type('5');
fire(box, new Ev('focusout', { relatedTarget: null }));
ok(drawn(box), 'the box stays while another window is in front');
type('0mm');
ok(tools.name === 'rect' && box.value === '50mm', `and the typing goes on after it (${said()})`);
key('Escape');

// ── the on-screen keyboard: the shell hides the open status line over it ──
html.classList.remove('cc-st-closed');
start('l', [0.5, 0, 0], [0.55, 0.05, 0]);
box.focus(); html.classList.add('cc-kbd');
ok(drawn(box), 'a box that was tapped is not hidden by the keyboard that comes up for it');
abc.focus();
ok(drawn(box), 'nor when the letters button beside it is used');
over.focus();
ok(!drawn(box), 'the keyboard hides the line when the box is not typed in, as before');
html.classList.remove('cc-kbd'); html.classList.add('cc-st-closed');

// ── a wide window: as before, and Preview with the Select tool ──
for (const c of ['cc-phone', 'cc-st-closed']) html.classList.remove(c);
for (const n of [stage, line]) for (const c of ['shell-phone-stage', 'shell-phone-status']) n.classList.remove(c);
css(1400);
start('r', [0.6, 0, 0], [0.65, 0.05, 0]); type('50mm');
ok(tools.name === 'rect' && box.value === '50mm' && drawn(units) && drawn(snap), 'a wide window: the same typing, the whole status line');
key('Escape'); tools.escape();
main.classList.add('is-preview'); main.attrs['data-pv-tool'] = 'select';
start(' '); tools.escape();
ok(tools.name === 'select' && !drawn(line), 'Preview with Select: no status line');
type('5m');
ok(tools.name === 'select' && box.value === '5m' && drawn(box) && !drawn(units), `a size typed there brings the box (${said()})`);
key('Escape');
ok(!drawn(line), 'and Esc takes it away');
main.classList.remove('is-preview');

// ── the Focus style: no bars at any width ──
body.classList.add('ws-b-toolwheel'); main.classList.add('ws-host');
start('r', [0.7, 0, 0], [0.75, 0.05, 0]);
ok(tools.tool.busy && !drawn(line), 'Focus: Rectangle runs, no status line');
type('50mm,50mm');
ok(tools.name === 'rect' && box.value === '50mm,50mm' && drawn(box) && drawn(tip) && !drawn(units), `a size typed there goes into the box (${said()})`);
key('Enter');
ok(Math.abs(area() - 2500) < 1e-6 && !drawn(line), `and makes the square (${area().toFixed(1)} mm²)`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
