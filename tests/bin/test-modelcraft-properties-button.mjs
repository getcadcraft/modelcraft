/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-properties-button.mjs: the Properties button of a layout (info box, and the edit palette by the pointer) brings Entity
 * info into view in every layout that has one, and puts the cursor in a field, never on a button, a tick box or a list.
 *
 * Real: the layout files, the engine's own palette switching (showLower and showRail, read from app-workspace.js) and the button's own code
 * (showProperties, read from workspace-modelcraft.js). Stand-ins: the few page elements these touch, and the two ways from the button to the
 * engine (the engine's own listener for a click on an icon, and the palette() it gives the app).
 *
 *   node bin/test-modelcraft-properties-button.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets');
const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail) => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === undefined ? '' : ' - ' + JSON.stringify(detail))); } };

const ENGINE = read(['js', 'scripts'].map((d) => path.join(SITE, d, 'app-workspace.js')).find((p) => fs.existsSync(p)));
const ADAPTER = read(path.join(SITE, 'apps/modelcraft/dev/workspace-modelcraft.js'));
/** A function of the source, from its first line to the line that closes it at the same indent. */
function cut(src, head) {
  const at = src.indexOf(head); if (at < 0) throw new Error('not in the source: ' + head);
  const pad = /^ */.exec(src.slice(src.lastIndexOf('\n', at) + 1))[0], first = src.slice(at, src.indexOf('\n', at));
  return /\},?$/.test(first) ? first.replace(/,$/, '') : src.slice(at, src.indexOf('\n' + pad + '}', at) + pad.length + 2);
}

/** A page element, as far as the palettes need one. */
function node(data = {}, tag = 'button') {
  return { dataset: data, tag, hidden: false, disabled: false, tabIndex: 0, attrs: {}, scrolled: 0, shown: true,
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; }, getClientRects() { return this.shown ? [1] : []; },
    scrollIntoView() { this.scrolled++; }, focus() { PAGE.active = this; }, click() { PAGE.clicked(this); } };
}
const PAGE = { active: null, clicked: null };
const key = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** A layout's palettes as the engine keeps them, with the panel's own content in front; fields = what Entity info holds. */
function open(block, fields, { ownWindow = false } = {}) {
  const lower = block.lower || [], upper = block.upper || null, dom = (n) => (n === 'panel' ? 'model' : n);
  const tabs = lower.map((n) => node({ wsLower: dom(n) })), rails = block.rail ? [upper, ...lower].filter(Boolean).map((n) => node({ wsRail: n })) : [];
  const list = (all) => ({ querySelectorAll: () => all });
  const slots = Object.fromEntries(lower.map((n) => [n, { hidden: false }]));
  const Q = { lower, slots, hints: {}, upperName: upper, dom, tabs: list(tabs), rail: block.rail ? list(rails) : null, el: { dataset: {} } };
  const { showLower, showRail } = new Function('P', cut(ENGINE, 'function showLower(which) {') + '\n' + cut(ENGINE, 'function showRail(name) {') + '\nreturn { showLower, showRail };')({ palettes: Q });
  const panel = { querySelector(sel) {
    const m = /^\[data-(ws-lower|ws-rail)="([\w-]+)"\]$/.exec(sel); if (!m) throw new Error('a selector this test does not know: ' + sel);
    return [...tabs, ...rails].find((n) => n.dataset[key(m[1])] === m[2]) || null;
  } };
  const has = (n, sel) => sel.split(/,(?![^(]*\))/).some((one) => { const [, tag, not] = /^\s*([a-z]+)(?::not\((.+)\))?\s*$/.exec(one); return n.tag === tag && !(not && [...not.matchAll(/type="(\w+)"/g)].some((t) => t[1] === n.type)); });
  const infoBody = { scrolled: 0, scrollIntoView() { this.scrolled++; }, closest: (sel) => (sel === '.ws-palettes' && !ownWindow ? panel : null), querySelectorAll: (sel) => fields.filter((n) => has(n, sel)) };
  const heading = { scrollIntoView() {}, closest: () => ({ querySelector: () => null }) };   // the layout empties and hides the heading's own section
  if (ownWindow) Q.out = new Set(['properties']);   // as the engine keeps it: the tab is hidden, its content is in the window
  const ctx = { has: (b) => b === 'palettes', palette: showLower };
  PAGE.active = null;
  PAGE.clicked = (n) => { if (n.dataset.wsRail) showRail(n.dataset.wsRail); else showLower(n.dataset.wsLower); };
  const button = new Function('ctx', 'infoBody', '$', 'return { ' + cut(ADAPTER, 'showProperties() {') + ' }.showProperties;')(ctx, infoBody, () => heading);
  /** Is Entity info in view? */
  const inView = () => {
    if (!block.rail) return upper === 'properties' || !slots.properties.hidden;
    return Q.el.dataset.wsRailShows === 'upper' ? upper === 'properties' : !slots.properties?.hidden;
  };
  const front = (n) => { if (block.rail) showRail(n); else if (lower.includes(n)) showLower(n); };
  return { button, inView, front, infoBody, slots, shown: () => Q.shown };
}

const DIR = path.join(SITE, 'workspaces');
const layouts = fs.readdirSync(DIR).filter((f) => f.endsWith('.ccworkspace.json')).map((f) => JSON.parse(read(path.join(DIR, f))))
  .map((l) => ({ id: l.id, block: l.blocks?.find((b) => b.block === 'palettes' && b.place !== 'none'), by: l.blocks?.some((b) => b.place !== 'none' && (b.block === 'petpalette' || (b.block === 'infobox' && b.slots?.includes('tool')))) }))
  .filter((l) => l.by && l.block && [l.block.upper, ...(l.block.lower || [])].includes('properties'));
ok(layouts.length >= 4, 'the layouts with a Properties button and palettes are found', layouts.map((l) => l.id));
ok(layouts.some((l) => l.block.rail) && layouts.some((l) => l.block.upper === 'properties') && layouts.some((l) => !l.block.rail && l.block.lower.includes('properties')), 'an icon rail, an upper palette and a tab are among them');

const reverse = () => Object.assign(node({}, 'button'), { type: 'button' });
const list = () => Object.assign(node({}, 'select'), { type: 'select-one' });
const input = (type, more = {}) => Object.assign(node({}, 'input'), { type }, more);
for (const { id, block } of layouts) for (const first of [block.upper, ...block.lower].filter((n) => n && n !== 'properties')) {
  const name = input('text'), w = open(block, [reverse(), list(), input('checkbox'), name]);
  w.front(first); const was = w.shown();
  w.button();
  ok(w.inView(), `${id}, with "${first}" in front: Entity info is in view`);
  ok(name.scrolled === 1, `${id}, with "${first}" in front: scrolled to that field`);
  ok(PAGE.active === name, `${id}, with "${first}" in front: the cursor is in the first field, not on Reverse face, Tag or a tick box`, PAGE.active?.type);
  if (block.upper === 'properties' && !block.rail) ok(w.shown() === was, `${id}: the tab below stays as it was`, w.shown());
}
{
  const { block } = layouts[0], off = input('text', { disabled: true }), away = input('number', { shown: false }), fixed = input('number', { readOnly: true }), note = Object.assign(node({}, 'textarea'), { type: 'textarea' });
  open(block, [off, away, fixed, note]).button();
  ok(PAGE.active === note, 'a field that is off, not drawn or read-only is passed over');
  const face = open(block, [reverse()]); face.button();
  ok(PAGE.active === null && face.infoBody.scrolled === 1, 'with buttons only (a face: Reverse face) the cursor stays where it was, and Entity info is scrolled to');
  open(block, []).button();
  ok(PAGE.active === null, 'nothing selected: no error');
}
{
  const w = open({ upper: 'browser', lower: ['panel', 'properties'] }, [input('text')]);   // a person's own layout: Properties is the second tab
  w.front('panel'); w.button();
  ok(w.inView() && w.shown() === 'properties', 'Properties as the second tab: that tab comes to the front', w.shown());
  const own = open({ upper: 'browser', lower: ['properties', 'panel'] }, [input('text')], { ownWindow: true });
  own.front('panel'); own.button();
  ok(own.shown() === 'panel' && !own.slots.panel.hidden, 'Properties in a window of its own: the panel it left keeps what it shows', own.shown());
  ok(PAGE.active !== null, 'Properties in a window of its own: the cursor goes to its field');
  const none = open({ upper: 'browser', lower: ['panel'] }, [input('text')]);
  none.front('panel'); none.button();
  ok(none.shown() === 'panel', 'a layout without a Properties palette: nothing is switched');
}

console.log(`test-modelcraft-properties-button: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
