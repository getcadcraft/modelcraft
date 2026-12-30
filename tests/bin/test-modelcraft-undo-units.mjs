#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-undo-units.mjs — the length unit picked in the status bar is not an undo step, so nothing that goes back to
 * an undo copy takes it back (assets/apps/modelcraft/dev/model.js): Undo, Redo, a distance typed after the click, a preview
 * that is left. A step that brought its own unit (a restore point, Revert) is still undone with its unit. No library needed.
 *
 *   node bin/test-modelcraft-undo-units.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)));

const I = await load('i18n.js');
I.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, addPolygon, rectPts, pushPull } = await load('model.js');

let pass = 0, fail = 0;
const VERBOSE = process.argv.includes('--verbose');
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };

const rect = (m) => addPolygon(m.root, rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 4, 3));
const pull = (h) => (m) => pushPull(m.root, [...m.root.faces.keys()][0], h);
/** A box in feet and inches, made in two steps. The unit picker sets model.units and makes no step. */
const box = () => {
  const m = new Model();
  m.change('Rectangle', rect);
  m.change('Push/pull', pull(2));
  return m;
};

// ── Undo and Redo ──
{
  const m = box();
  m.units = 'mm';
  ok(m.undo() === 'Push/pull' && m.root.faces.size === 1 && m.units === 'mm', `Undo takes the step back and keeps the unit picked after it (${m.units})`);
  ok(m.undo() === 'Rectangle' && m.units === 'mm', `and the next Undo too (${m.units})`);
  m.units = 'cm';
  ok(m.redo() === 'Rectangle' && m.units === 'cm', `Redo keeps the unit picked after the Undo (${m.units})`);
  ok(m.redo() === 'Push/pull' && m.root.faces.size === 6 && m.units === 'cm', `and the next Redo too (${m.units})`);
  ok(JSON.parse(m.snapshot()).units === 'cm', 'the file is written in the unit picked');
}

// ── a distance typed after the click, a placement put away ──
{
  const m = box(), step = m.lastStep();
  m.units = 'mm';
  ok(m.amendLast(step, pull(3)) && m.units === 'mm', `a distance typed after the click keeps the unit (${m.units})`);
  m.undo();
  ok(m.root.faces.size === 1 && m.units === 'mm', `and so does Undo of the amended step (${m.units})`);
  m.redo();
  const last = m.lastStep();
  ok(!m.amendLast(last, () => { throw new Error('no'); }) && m.units === 'mm' && m.root.faces.size === 6, `a refused distance keeps the unit (${m.units})`);
  m.units = 'in';
  ok(m.discardStep(last, false) && m.units === 'in', `a step put away keeps the unit (${m.units})`);
}

// ── a preview (a move or a drag in progress) while the unit is picked ──
{
  const m = box();
  const top = () => (x) => pushPull(x.root, [...x.root.faces.keys()][0], 0.5);
  m.begin();
  m.preview(top());
  m.units = 'mm';
  m.preview(top());
  ok(m.units === 'mm', `the next preview frame keeps the unit (${m.units})`);
  m.abort();
  ok(m.units === 'mm', `leaving the preview keeps the unit (${m.units})`);
  m.units = 'ft-in';
  m.begin();
  m.preview(top());
  m.units = 'cm';
  m.commit('Push/pull');
  m.undo();
  ok(m.units === 'cm', `Undo of a step picked through keeps the unit (${m.units})`);
}

// ── a step that brought its own unit: a restore point or Revert (restore-mc.js) ──
{
  const m = box();
  m.units = 'mm';
  const kept = m.snapshot();   // a point saved while the model was in millimeters
  m.units = 'ft-in';
  m.change('Bring back', (x) => { x.restore(kept); });
  ok(m.units === 'mm', `bringing back a point brings its unit (${m.units})`);
  m.undo();
  ok(m.units === 'ft-in', `and Undo takes that unit back with it (${m.units})`);
  m.units = 'm';
  m.redo();
  ok(m.units === 'mm', `and Redo brings it again (${m.units})`);
  m.units = 'ft-in';
  let threw = false;
  try { m.change('Bring back', (x) => { x.restore(kept); throw new Error('no'); }); } catch { threw = true; }
  ok(threw && m.units === 'ft-in', `a step that fails leaves the unit as it was (${m.units})`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
