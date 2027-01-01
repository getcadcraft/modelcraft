/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sc-import.js — a SolidCraft design (.sc / .solidcraft) into ModelCraft as shapes (0.12, owner 2026-11-28). The file is read by
 * cc-sc (./sc/, a copy of lib/sc/ written only by tools/sc/sync.mjs; the same reader PartCraft uses), each stored body
 * tessellated from its exact faces (millimetres, Z up, placed as the design places it) and turned into one welded mesh
 * definition, named and coloured as in the design, inside a group named after the design. Closed bodies stay closed.
 * The design's feature list does not come in: its dimensions and history stay in the file (PartCraft changes them).
 * DOM-free (workers are started by scWorkerRun, which only runs where `Worker` exists).
 *
 *   readScFile(bytes) → Promise<design>                                  (errors: ScError with `code`)
 *   buildBodies(design, { run, lanes, onBody }) → Promise<[result]>      run(bytes, matrix) → result (default: this thread)
 *   importSc(model, design, results, name) → { def, report { bodies, closed, open, faces, vertices, colours, notes[], skipped } }
 *   scWorkerRun() → { run, lanes, close }                                a pool of module workers (./sc-worker.js)
 */
import { openDesign } from './sc/read.js';
import { buildBody } from './sc/build.js';
import { ZipIndex } from '../bundle/read.js';
import { Mesh } from '../mesh.js';
import { markSharp } from './obj.js';
import { t, has } from '../i18n.js';

const MM = 0.001;   // the model is in metres
const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const cleanName = (s, d) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 120) || d;
const hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((x) => x.toString(16).padStart(2, '0')).join('');
export const MAX_BODIES = 2000;

export async function readScFile(bytes) {
  bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let idx = null;
  if (bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try { idx = await ZipIndex.open(bytes); } catch { const e = new Error('ccsc.err.bad_zip'); e.code = 'ccsc.err.bad_zip'; throw e; }
  }
  const unzip = () => new Map(idx.names().map((n) => [n, () => idx.read(n)]));
  return openDesign(bytes, { unzip, sha256: globalThis.crypto?.subtle ? hex : null });
}

/** Every body, the largest first (so workers stay busy); onBody(index, result, done). */
export async function buildBodies(design, { run = async (b, m) => buildBody(b, { matrix: m }), lanes = 1, onBody = null } = {}) {
  const order = design.bodies.map((_, i) => i).sort((a, b) => design.bodies[b].bytes.length - design.bodies[a].bytes.length);
  const results = new Array(design.bodies.length);
  let next = 0, done = 0;
  const lane = async () => {
    while (next < order.length) {
      const i = order[next++], b = design.bodies[i];
      results[i] = await run(b.bytes, b.matrix);
      done++;
      if (onBody) await onBody(i, results[i], done);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, lanes) }, lane));
  return results;
}

const rgb = (c) => (Array.isArray(c) && c.length >= 3 ? '#' + c.slice(0, 3).map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('') : null);

export function importSc(model, design, results, name) {
  const report = { bodies: 0, closed: 0, open: 0, faces: 0, vertices: 0, colours: 0, notes: [], skipped: {} };
  const skip = (k, n = 1) => { report.skipped[k] = (report.skipped[k] || 0) + n; };
  for (const n of design.notes || []) if (/^ccsc\.note\.(newer|placements_cut|bad_placement|unplaced|blob_bad|materials)$/.test(n.key)) report.notes.push(t(n.key, n.vars));
  const faceColoured = design.bodies.reduce((a, b) => a + (b.faceColors?.length || 0), 0);
  if (faceColoured) skip(t('io.import.sc.facecolours'), faceColoured);
  const top = model.newDef('group', cleanName(name || design.name, 'SolidCraft design'));   // i18n-ignore: a fallback for a file with no name
  const q = 1e-6;   // mm: corners closer than this are one
  const colours = new Set();
  design.bodies.forEach((body, bi) => {
    const r = results[bi];
    if (body.hidden) { skip(t('io.import.sc.hidden')); return; }
    if (!r || r.error) { skip(t(r?.error?.code && has(r.error.code) ? r.error.code : 'io.import.sc.unread', r?.error?.vars)); return; }
    if (report.bodies >= MAX_BODIES) { skip(t('io.import.sc.toomany', { n: MAX_BODIES })); return; }
    const keyOf = new Map(), pts = [], P = r.positions, nV = P.length / 3, map = new Int32Array(nV);
    for (let v = 0; v < nV; v++) {
      const k = Math.round(P[v * 3] / q) + ',' + Math.round(P[v * 3 + 1] / q) + ',' + Math.round(P[v * 3 + 2] / q);
      let w = keyOf.get(k);
      if (w === undefined) { w = pts.length / 3; keyOf.set(k, w); pts.push(P[v * 3] * MM, P[v * 3 + 1] * MM, P[v * 3 + 2] * MM); }
      map[v] = w;
    }
    const keep = [], keepFace = [];
    for (let i = 0; i < r.indices.length; i += 3) {
      const a = map[r.indices[i]], b = map[r.indices[i + 1]], c = map[r.indices[i + 2]];
      if (a !== b && b !== c && a !== c) { keep.push(a, b, c); keepFace.push(r.triFace ? r.triFace[i / 3] + 1 : 1); }
    }
    if (!keep.length) { skip(t('io.import.sc.empty')); return; }
    const mesh = new Mesh();
    const { faceOf, dropped } = mesh._bulk(Float64Array.from(pts), pts.length / 3, new Int32Array(keep.length / 3).fill(3), Int32Array.from(keep));
    if (dropped) skip(t('stl.note.degenerate'), dropped);
    const smooth = new Int32Array(mesh.nf + 1);
    keepFace.forEach((f, k) => { if (faceOf[k] >= 0) smooth[faceOf[k]] = f; });
    markSharp(mesh, null, smooth);
    const colour = rgb(body.color) || rgb(r.color ? r.color.map((x) => x * 255) : null);
    if (colour) { const mi = mesh.paintIndex(colour); for (let k = 0; k < faceOf.length; k++) if (faceOf[k] >= 0) mesh.fMat[faceOf[k]] = mi; colours.add(colour); }
    const def = model.newMeshDef(mesh, cleanName(body.name, cleanName(name, 'Body') + ' ' + (bi + 1)));
    model.place(top, def.id, I);
    report.bodies++;
    if (r.closed && mesh.info().closed) report.closed++; else report.open++;
    report.faces += mesh.faceCount;
    report.vertices += mesh.vertexCount;
  });
  report.colours = colours.size;
  return { def: top, report };
}

/** A pool of module workers (a blob that imports the module, so the worker takes the page's own policy). null when none start. */
export function scWorkerRun() {
  if (typeof Worker !== 'function') return null;
  const n = Math.max(1, Math.min(6, (globalThis.navigator?.hardwareConcurrency || 4) - 1));
  const workers = [], idle = [], waiting = [];
  let seq = 0;
  const start = () => {
    const url = URL.createObjectURL(new Blob(['import ' + JSON.stringify(new URL('./sc-worker.js', import.meta.url).href) + ';'], { type: 'text/javascript' }));
    const w = new Worker(url, { type: 'module', name: 'ModelCraft design reader' });   // i18n-ignore: worker name (developer tools)
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return w;
  };
  const give = (w) => { const next = waiting.shift(); if (next) next(w); else idle.push(w); };
  let starts;
  try {
    for (let i = 0; i < n; i++) workers.push(start());
    starts = workers.map((w) => new Promise((res, rej) => { w.onmessage = (e) => { if (e.data.ready) { idle.push(w); res(); } }; w.onerror = () => rej(new Error('worker')); }));
  } catch { workers.forEach((w) => w.terminate()); return null; }
  const ready = Promise.all(starts).then(() => true, () => false);
  return {
    lanes: n, ready,
    async run(bytes, matrix) {
      if (!(await ready)) return buildBody(bytes, { matrix });   // no workers after all: on this thread
      const w = idle.pop() || await new Promise((res) => waiting.push(res));
      const copy = bytes.slice().buffer, id = ++seq;   // a copy: the view's whole buffer would otherwise travel
      const out = await new Promise((res) => {
        const timer = setTimeout(() => { w.terminate(); res({ dead: true, result: { error: { code: 'ccsc.err.timeout' } } }); }, 180000);
        w.onmessage = (e) => { if (e.data.id === id) { clearTimeout(timer); res(e.data); } };
        w.onerror = () => { clearTimeout(timer); res({ dead: true, result: { error: { code: 'ccsc.err.worker' } } }); };
        w.postMessage({ id, bytes: copy, matrix, quality: 1 }, [copy]);
      });
      if (out.dead) { const fresh = start(); workers.push(fresh); fresh.onmessage = (e) => { if (e.data.ready) give(fresh); }; } else give(w);
      return out.result;
    },
    close() { for (const w of workers) w.terminate(); },
  };
}
