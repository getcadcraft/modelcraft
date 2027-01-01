/* SPDX-License-Identifier: Apache-2.0 */
/**
 * io-parts.js: the readers and writers of other programs' files, loaded when a file first needs one and not at every start (PERF.51).
 *
 *   await part('stl') → the module            one load however many ask at once; while it takes longer than a moment, the shared card says so
 *   warmWriters()                             the parts Export writes with, one at a time in quiet moments. modelcraft.js calls it when the
 *                                             model holds something, and ten seconds after the start in any case: Export then goes on
 *                                             working if the connection is lost later
 *
 * A part that cannot be loaded throws words for the person ("Export failed: …"), nothing is written or changed, and the next try loads
 * again. Saving, opening and autosave never come through here. The import() paths are written out in full, so that the lists made from the
 * source (import map, offline copy, editions) see each file.
 */
import { t } from './i18n.js';
import { busy } from './app-busy.js';

const LOAD = {
  io: () => import('./io.js'),                     // DXF, DWG, Collada, IFC
  gltf: () => import('./io/gltf-write.js'),
  obj: () => import('./io/obj.js'),
  stl: () => import('./io/stl.js'),
  ply: () => import('./io/ply.js'),
  fbx: () => import('./io/fbx-export.js'),
  '3dm': () => import('./io/3dm-import.js'),
  link: () => import('./link-mc.js'),              // a push of the live .3dm link
};
const WRITERS = ['stl', 'obj', 'gltf', 'ply', 'fbx', 'io'];
const AGAIN = 30000;   // ms before a load that failed in the background is tried there again

/** `load`: name → () => import(…). `card(opts, work)`: the "working on it" card. `quiet()` → a promise for the next quiet moment. (Tests give their own.) */
export function makeParts(load, { card = busy, quiet = quietMoment, online = () => globalThis.navigator?.onLine !== false, now = () => Date.now() } = {}) {
  const here = new Map(), coming = new Map();   // name → the module; name → its promise while it loads
  function get(name) {
    if (here.has(name)) return Promise.resolve(here.get(name));
    let p = coming.get(name);
    if (!p) {
      p = load[name]().then(
        (m) => { here.set(name, m); coming.delete(name); return m; },
        (e) => { coming.delete(name); console.warn('file format part not loaded:', name, e); throw new Error(t('io.part.failed')); });   // i18n-ignore: a developer message
      coming.set(name, p);
    }
    return p;
  }
  const part = (name) => (here.has(name) ? get(name) : card({ title: t('io.part.loading'), stop: false, sound: false }, () => get(name)));

  let warming = false, notBefore = 0;
  async function warm(names) {
    if (warming || now() < notBefore || !online() || names.every((n) => here.has(n))) return;
    warming = true;
    try {
      for (const n of names) if (!here.has(n)) { await quiet(); if (!online()) break; await get(n); }
    } catch { notBefore = now() + AGAIN; } finally { warming = false; }
  }
  return { part, warm };
}

/** A moment when the page has nothing to do, a little after now: the drawing goes first. */
function quietMoment() {
  return new Promise((r) => setTimeout(() => (globalThis.requestIdleCallback ? globalThis.requestIdleCallback(() => r(), { timeout: 5000 }) : r()), 1000));
}

const parts = makeParts(LOAD);
export const part = parts.part;
export const warmWriters = () => parts.warm(WRITERS);
