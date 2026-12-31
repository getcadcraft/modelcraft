#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-small-volume.mjs — a part with a volume never reads "0" (modelcraft/dev/units.js formatVolume, DOM-free):
 * Entity info, the solid tools' messages and the Model report all write volumes through it.
 *   node bin/test-modelcraft-small-volume.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const is = (got, want, what) => { if (got === want) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + ' — ' + JSON.stringify(got) + ', not ' + JSON.stringify(want)); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const I18N = await load('i18n.js');
I18N.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await load('model.js');
const B = await load('beginner.js');
const { formatVolume, IN, FT, YD, MI } = await load('units.js');

// the toolbar's Cylinder at its small default (13/16" across and high), and a 50 x 50 x 30 mm block
const m = new M.Model();
const cylinder = M.solidInfo(B.buildShape(m, 'cylinder', 'Cylinder')).volume;
const block = m.newDef('group', 'Block');
M.addPolygon(block, M.rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 0.05, 0.05));
M.pushPull(block, [...block.faces.keys()][0], 0.03);
is(formatVolume(cylinder, 'ft-in'), '0.4 cu in', 'feet and inches: the 13/16" cylinder');
is(formatVolume(M.solidInfo(block).volume, 'ft-in'), '4.6 cu in', 'feet and inches: the 50 x 50 x 30 mm block');

// every unit: the smaller unit, and two figures where even that rounds to nothing
for (const [v, unit, want] of [
  [8 * IN ** 3, 'ft', '8 cu in'],
  [0.01 * IN ** 3, 'ft-in', '0.01 cu in'],
  [0.01 * IN ** 3, 'in', '0.01 cu in'],
  [1e-6 * IN ** 3, 'mil', '0.000001 cu in'],
  [0.1 * FT ** 3, 'yd', '0.1 cu ft'],
  [2 * IN ** 3, 'yd', '2 cu in'],
  [2 * IN ** 3, 'mi', '2 cu in'],
  [125e-6, 'm', '125 cm³'],
  [125e-6, 'km', '125 cm³'],
  [20e-9, 'm', '20 mm³'],
  [20e-9, 'cm', '20 mm³'],
  [0.123e-9, 'mm', '0.12 mm³'],
  [0.02e-18, 'um', '0.02 µm³'],
  [-8 * IN ** 3, 'ft-in', '-8 cu in'],
]) is(formatVolume(v, unit), want, `${unit}: ${want}`);

// what did not read "0" reads as before
for (const [v, unit, want] of [
  [FT ** 3, 'ft-in', '1 cu ft'],
  [0.006 * FT ** 3, 'ft-in', '0.01 cu ft'],
  [0.01 * YD ** 3, 'yd', '0.01 cu yd'],
  [MI ** 3, 'mi', '1 cu mi'],
  [FT ** 3, 'mi', '1 cu ft'],
  [4 * IN ** 3, 'in', '4 cu in'],
  [0.002, 'm', '0.002 m³'],
  [30, 'mm', '30 m³'],
  [64e-6, 'mm', '64000 mm³'],
  [1e-6, 'cm', '1 cm³'],
]) is(formatVolume(v, unit), want, `${unit}: ${want} (as before)`);

// no volume, or only what the sum leaves of a flat shape: "0" in the model's own unit
for (const v of [0, 1e-17]) for (const [unit, want] of [['ft-in', '0 cu ft'], ['yd', '0 cu yd'], ['in', '0 cu in'], ['m', '0 m³'], ['cm', '0 cm³'], ['mm', '0 mm³']]) is(formatVolume(v, unit), want, `${unit}: ${v} is ${want}`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
