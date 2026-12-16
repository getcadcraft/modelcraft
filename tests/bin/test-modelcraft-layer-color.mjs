#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * ModelCraft tag colors and the color of a selected placement's outline (0.15 VX.9) without a browser: a tag's color (own, else the
 * palette by order), saved additively in the file (a tag with no color writes none; an old file opens unchanged), and tagPaint
 * (tag color, 3:1 fallback, switch off = the normal color).
 *   node bin/test-modelcraft-layer-color.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
let pass = 0, fail = 0;
const ok = (c, what, d) => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (d !== undefined ? ' - ' + JSON.stringify(d).slice(0, 300) : '')); } };

const M = await import(path.join(APP, 'model.js'));
const H = await import(path.join(APP, 'handles-tag-mc.js'));

const m = new M.Model();
m.addTag('Walls'); m.addTag('Pipes'); m.addTag('Floors');
ok(H.tagColor(m.tags, 'Walls') === H.TAG_PALETTE[0] && H.tagColor(m.tags, 'Pipes') === H.TAG_PALETTE[1] && H.tagColor(m.tags, 'Floors') === H.TAG_PALETTE[2], 'a tag with no color takes the palette color of its place', m.tags);
ok(H.tagColor(m.tags, 'walls') === H.TAG_PALETTE[0], 'the tag name is matched without case');
ok(H.tagColor(m.tags, '') === '' && H.tagColor(m.tags, 'Nope') === '', 'no tag, or an unknown one: no color');
m.setTagColor('Pipes', '#AA00BB');
ok(H.tagColor(m.tags, 'Pipes') === '#aa00bb', 'an own color is kept, lower-cased');
m.setTagColor('Pipes', 'blue');
ok(H.tagColor(m.tags, 'Pipes') === H.TAG_PALETTE[1] && !('color' in m.tag('Pipes')), 'an unreadable color clears the own color (back to the palette)', m.tags);
m.setTagColor('Pipes', '#AA00BB');

// the file: additive
const j = JSON.parse(JSON.stringify(m.toJSON()));
const jp = j.tags.find((g) => g.name === 'Pipes'), jw = j.tags.find((g) => g.name === 'Walls');
ok(jp.color === '#aa00bb' && !('color' in jw), 'the file holds a color only for the tag that has one', j.tags);
const m2 = new M.Model(); m2.load(j);
ok(m2.tag('Pipes').color === '#aa00bb' && !('color' in m2.tag('Walls')) && H.tagColor(m2.tags, 'Walls') === H.TAG_PALETTE[0], 'it reads back; the other tags stay without one');
// an old file: no color anywhere, round-trips unchanged
const old = JSON.parse(JSON.stringify(new M.Model().toJSON()));
const mo = new M.Model(); mo.load({ ...old, tags: [{ name: 'A', hidden: true }, { name: 'B', color: 'javascript:1' }] });
const back = JSON.parse(JSON.stringify(mo.toJSON())).tags;
ok(JSON.stringify(back) === JSON.stringify([{ name: 'A', hidden: true }, { name: 'B' }]), 'an old file opens unchanged and saves unchanged; a bad color is dropped', back);

// the pick
const inst = { tag: 'Walls' };
ok(H.tagPaint(m.tags, inst, true, '#ffffff', '#1e48c8') === H.TAG_PALETTE[0], 'on: the placement takes its tag color');
ok(H.tagPaint(m.tags, { tag: 'Pipes' }, true, '#ffffff', '#000000') === '#aa00bb', 'on: an own color');
ok(H.tagPaint(m.tags, { tag: 'Pipes' }, false, '#ffffff', '#1e48c8') === '#1e48c8', 'off: the normal color');
ok(H.tagPaint(m.tags, {}, true, '#ffffff', '#1e48c8') === '#1e48c8', 'no tag: the normal color');
m.setTagColor('Floors', '#f2f2f2');
ok(H.tagPaint(m.tags, { tag: 'Floors' }, true, '#ffffff', '#1e48c8') === '#1e48c8', 'a color under 3:1 on the background: the normal color');
ok(H.tagPaint(m.tags, { tag: 'Floors' }, true, '#1d232b', '#1e48c8') === '#f2f2f2', 'the same color on a dark background shows, so it is used');
const mem = (v) => ({ getItem: () => v });
ok(H.readHandlesSetting(mem(null)) && !H.readHandlesSetting(mem('{"handlesLayer":false}')) && H.readHandlesSetting(mem('{bad')), 'the Global switch: on unless it is false');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
