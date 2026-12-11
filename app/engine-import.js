/* SPDX-License-Identifier: Apache-2.0 */
/**
 * engine-import.js — 0.14 CVT.1: Import / Open through the conversion engine (lib/convert, synced to ./convert/) for the CAD formats
 * ModelCraft has no reader of its own for. The engine (in a Worker, one wasm per format from the CDN) hands the file over as STEP, and
 * ModelCraft's own STEP import (io/step-import.js) takes it from there. Afterwards the report says what was not carried.
 */
import { el } from './ui-util.js';
import { toStep, reportNotes, lossReport, modulesOfName, engineExtensions } from './convert/host.js';
import { openCue } from './convert/cue.js';
import { rememberSource, findSource, saveIfc } from './convert/ifc-out.js';

/** The formats Import hands to the engine (file box and OS dialog list the same ones). */
export const ENGINE_EXTS = engineExtensions(['step', 'stp', 'p21', '3dm', 'usd', 'usda', 'usdc', 'usdz', 'cadir']);

/**
 * → { got, read, cue } (read = cc-step's answer); throws an Error with words for the person (or `cancelled`). The cue stays up, saying
 * "building the shapes": the caller closes it once the model has them.
 */
export async function readViaEngine(file, { t }) {
  const cue = openCue({ t, module: modulesOfName(file.name)[0] });
  try {
    const r = await read1(file, t, cue);
    return { ...r, cue };
  } catch (e) { cue.close(); throw e; }
}

async function read1(file, t, cue) {
  let got;
  try { got = await toStep(file, { onProgress: cue.progress, signal: cue.signal }); } catch (e) {
    if (e.code === 'too_big') throw new Error(t('convert.err.too_big', e.vars));
    if (e.code === 'unknown_asm') throw new Error(t('convert.err.asm_unknown', e.vars));
    if (e.code === 'refused') throw new Error(t('convert.err.refused', e.vars));
    throw e;
  }
  await cue.paint();
  const { readStepFile } = await import('./io/step-import.js');
  const counts = got.summary.counts || {};
  const nothing = () => new Error(t('convert.err.none', { name: got.label, bodies: counts.bodies || 0, faces: counts.faces || 0 }));
  let read;
  try { read = readStepFile(got.stepBytes, { wires: true }); } catch { throw nothing(); }   // wires: a part that holds curves and no face (cvt-solidedge)
  if (!read.solids.length && !read.wires.length) throw nothing();
  return { got, read };
}

/** The report dialog; "Save report" downloads every engine note with its id. */
export async function showReport(file, { got, read }, { t, ask, download }) {
  const lines = reportNotes(got, read).map(([key, vars]) => t('convert.report.' + key, vars));
  const body = el('div', { dataset: { convertReport: got.module } }, el('ul', {}, ...lines.map((x) => el('li', {}, x))));
  const choice = await ask({ title: t('convert.report.title', { file: file.name }), body, buttons: [['save', t('convert.report.save'), 'btn-line'], ['close', t('app.btn.close'), 'btn-plot']] });
  if (choice === 'save') download(lossReport(file.name, got.module, got.summary, ['', ...lines]), file.name.replace(/\.[^.]+$/, '') + ' - conversion report.txt', 'text/plain');   // i18n-ignore: a file name
}

/** Export > IFC from the opened file: `def` is the component the import made; while the model holds it, the file can be written as IFC. */
export const keepSource = (file, got, def) => rememberSource(file, got.module, def.id + '\n' + def.name);

/** The engine's own model of the imported file as IFC 4. ModelCraft's own IFC exports (the model as it is now) are different commands. */
export async function exportEngineIfc({ model, t, print, ask, download }) {
  const source = findSource((s) => { const [id, name] = s.key.split('\n'); return [...model.defs.values()].some((d) => String(d.id) === id && d.name === name); });
  if (!source) { print(t('convert.ifc.none')); return; }
  let done;
  try { done = await saveIfc(source, { t, download }); } catch (e) { print(String((e && e.message) || e)); return; }
  if (!done) { print(t('convert.cue.stopped')); return; }
  print(t('convert.ifc.title', { file: done.file }));
  const body = el('div', { dataset: { engineIfcReport: source.module } }, el('ul', {}, ...done.lines.map((x) => el('li', {}, x))));
  await ask({ title: t('convert.ifc.title', { file: done.file }), body, buttons: [['close', t('app.btn.close'), 'btn-plot']] });
}
