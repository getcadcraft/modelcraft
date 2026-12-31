#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-formats-late.mjs — PERF.51: the readers and writers of other programs' files (io.js, io/) are not part of what
 * ModelCraft reads at start; they load when a file first needs them (io-parts.js, link-tools-mc.js). Checked here: what the start reads,
 * two uses at once, a load that fails and the next try, the quiet load once the model holds something, every export of the menu that
 * moved against its writer called directly, imports, the live .3dm link with its first pushes at once, and the words.
 *   node bin/test-modelcraft-formats-late.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import nodeModule from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail !== '' ? ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '')); } };
const group = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ' ran to its end', e.stack); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');

// ---- what the start reads: every static import from modelcraft.js on, and from the modules it imports as soon as it runs ----
/** The files a file imports statically (comments left out; bare names, the libraries, are not followed). */
function imports(f) {
  const src = read(f).replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  return [...src.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]*?\s*from\s*)?(['"])(\.[^'"\n]+)\1/g)].map((m) => path.posix.join(path.posix.dirname(f), m[2]));
}
function closure(entries) {
  const seen = new Set(), todo = [...entries];
  while (todo.length) { const f = todo.pop(); if (seen.has(f)) continue; seen.add(f); todo.push(...imports(f)); }
  return seen;
}
await group('the start', () => {
  const start = closure(['modelcraft.js', 'part-link-mc.js', 'building-ref-mc.js', 'workspace-modelcraft.js', 'input-modelcraft.js']);
  ok(start.size > 300 && start.has('model.js') && start.has('export-ui.js') && start.has('agents.js') && start.has('part-link-mc.js'), 'the start is followed through', start.size);
  const formats = [...start].filter((f) => /^(io\.js|collada-write\.js|io\/(obj|stl|ply|tga|gltf-read|gltf-write|fbx-[a-z]+|3dm-import)\.js|io\/3dm\/.*)$/.test(f));
  ok(!formats.length, 'no reader or writer of another program\'s format is read at start', formats.join(' '));
  ok(start.has('file-save-ui.js') && start.has('file-text.js') && start.has('autosave-journal.js'), 'Save and the autosave are still read at start');
  const bytes = [...start].reduce((n, f) => n + Buffer.byteLength(read(f).replace(/\r\n/g, '\n')), 0);
  if (VERBOSE) console.log(`  the start: ${start.size} modules, ${bytes} bytes`);
});

// the page is a stand-in: import-ui.js also loads code that names three, and nothing is drawn here
const NONE = 'data:text/javascript,export{}';
if (nodeModule.registerHooks) nodeModule.registerHooks({ resolve: (spec, ctx, next) => (spec === 'three' ? { url: NONE, shortCircuit: true } : next(spec, ctx)) });
else nodeModule.register('data:text/javascript,' + encodeURIComponent(`export async function resolve(spec, ctx, next) { return spec === 'three' ? { url: '${NONE}', shortCircuit: true } : next(spec, ctx); }`));
globalThis.window ??= globalThis;
globalThis.location ??= { search: '' };

const { init, t } = await load('i18n.js');
init({ locale: 'en', strings: JSON.parse(read('lang/en.json')) });
const { Model, addPolygon, pushPull } = await load('model.js');
/** Two boxes loose in the model, 2 × 1 × 0.5 m and 1 × 1 × 1 m, together 4 × 1 × 1 m. */
function boxes() {
  const m = new Model();
  m.change('two boxes', () => {
    for (const [x, w, h] of [[0, 2, 0.5], [3, 1, 1]]) {
      const had = new Set(m.root.faces.keys());
      addPolygon(m.root, [[x, 0, 0], [x + w, 0, 0], [x + w, 1, 0], [x, 1, 0]], [0, 0, 1]);
      pushPull(m.root, [...m.root.faces.keys()].find((k) => !had.has(k)), h);
    }
  });
  return m;
}

const parts = fs.existsSync(path.join(APP, 'io-parts.js')) ? await load('io-parts.js') : null;
ok(!!parts, 'io-parts.js is there');

if (parts) await group('loading a part', async () => {
  const src = read('io-parts.js'), paths = [...src.matchAll(/=> import\('(\.[^']+)'\)/g)].map((m) => m[1]);
  ok(paths.length === 8 && paths.every((p) => fs.existsSync(path.join(APP, p))), 'each part is a file of the app, its path written out for the offline list', paths.join(' '));
  const deferred = () => { let yes, no; const p = new Promise((a, b) => { yes = a; no = b; }); return { p, yes, no }; };
  const warn = console.warn; console.warn = () => {};   // the developer message of a failed load
  try {
    let n = 0, d = deferred(), cards = 0;
    const P = parts.makeParts({ stl: () => { n++; return d.p; } }, { card: (o, work) => { cards++; return work(); } });
    const a = P.part('stl'), b = P.part('stl');
    d.yes({ name: 'stl' });
    ok((await a) === (await b) && (await a).name === 'stl' && n === 1, 'two uses at once: one load, both get it', n);
    ok((await P.part('stl')).name === 'stl' && n === 1 && cards === 2, 'later uses take it as it is, with no card', [n, cards]);
    // a failed load
    n = 0; let bad = true;
    const Q = parts.makeParts({ obj: async () => { n++; if (bad) throw new TypeError('Failed to fetch dynamically imported module: x'); return { name: 'obj' }; } });
    const said = await Promise.all([1, 2].map(() => Q.part('obj').then(() => '', (e) => e.message)));
    ok(said[0] === said[1] && /could not be loaded/.test(said[0]) && /connection/.test(said[0]) && /Saving the model still works/.test(said[0]) && !/fetch/.test(said[0]), 'a failed load says so in words', said[0]);
    bad = false;
    ok((await Q.part('obj')).name === 'obj' && n === 2, 'and the next try loads again', n);
    // the quiet load
    let on = true, at = 0, waits = 0; const got = []; bad = false;
    const L = Object.fromEntries(['a', 'b', 'c'].map((k) => [k, async () => { if (bad) throw new Error('gone'); got.push(k); return { k }; }]));
    const mk = () => parts.makeParts(L, { card: () => { throw new Error('no card for a quiet load'); }, quiet: async () => { waits++; }, online: () => on, now: () => at });
    let W = mk();
    await Promise.all([W.warm(['a', 'b', 'c']), W.warm(['a', 'b', 'c'])]);
    ok(got.join('') === 'abc' && waits === 3, 'the quiet load: each part once, each in its own quiet moment', [got, waits]);
    await W.warm(['a', 'b', 'c']);
    ok(got.length === 3 && waits === 3, 'and nothing more when all are here');
    got.length = 0; on = false; W = mk();
    await W.warm(['a', 'b']);
    ok(!got.length, 'without a connection it does not try');
    on = true; bad = true;
    await W.warm(['a', 'b']);   // must not reject
    bad = false; at = 1000; await W.warm(['a', 'b']);
    ok(!got.length, 'after a failure it lets some time pass');
    at = 60000; await W.warm(['a', 'b']);
    ok(got.join('') === 'ab', 'then it loads', got);
  } finally { console.warn = warn; }
  const main = read('modelcraft.js');
  ok(/if \(model\.root\.faces\.size \|\| model\.root\.insts\.size \|\| model\.root\.edges\.size\) warmWriters\(\);/.test(main), 'the app starts the quiet load when the model holds something');
  ok(/^  setTimeout\(warmWriters, 10000\);/m.test(main), 'and shortly after the start with an empty model too');
});

// ---- the Export menu against the writers themselves ----
const DATE = Date, T0 = DATE.UTC(2026, 0, 2, 3, 4, 5);
class Still extends DATE { constructor(...a) { super(...(a.length ? a : [T0])); } static now() { return T0; } }
const plain = (d) => (typeof d === 'string' ? d : Buffer.from(d.buffer ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : d).toString('latin1'));
await group('Export', async () => {
  const { mountExport } = await load('export-ui.js');
  const model = boxes(), out = [], said = [], buttons = [];
  const button = (kind) => { const b = { dataset: { export: kind }, addEventListener: (n, f) => { b.click = f; } }; buttons.push(b); return b; };
  const kinds = ['stl', 'ply', 'fbx', 'ifc', 'glb', 'obj', 'dae'];
  const B = Object.fromEntries(kinds.map((k) => [k, button(k)]));
  mountExport({
    ST: {}, ui: {}, model, cam: {}, host: { path: [] }, view: {}, tools: { escape() {} }, print: (m) => said.push(m), closeMenus() {}, base: () => 'Two boxes',
    download: (data, name) => out.push({ data, name }), exportInWorker: async () => null, root: { querySelector: () => null, querySelectorAll: () => buttons },
    t, unitWords: (u) => u,
  });
  const [IO, G, O, S, P, F] = await Promise.all(['io.js', 'io/gltf-write.js', 'io/obj.js', 'io/stl.js', 'io/ply.js', 'io/fbx-export.js'].map(load));
  globalThis.Date = Still;
  try {
    const want = {
      stl: S.exportStl(model, { up: 'auto', unit: 'auto' }).bytes, ply: P.exportPly(model, { up: 'auto' }).bytes, fbx: F.exportFbx(model, { name: 'Two boxes', up: 'Y' }).bytes,
      ifc: IO.exportIFCReport(model, { name: 'Two boxes', lights: true }).text, glb: G.exportGltf(model, { unit: 'm' }).bytes, obj: O.exportObj(model, { base: 'Two boxes', up: 'auto', unit: 'auto' }).obj,
      dae: IO.exportDAE(model, { name: 'Two boxes', up: 'auto' }),
    };
    for (const k of kinds) {
      out.length = 0; said.length = 0;
      await B[k].click();
      ok(out[0]?.name === 'Two boxes.' + k && plain(out[0].data) === plain(want[k]), `Export ${k}: the file the writer makes`, [out.map((x) => x.name), said, out[0] ? plain(out[0].data).length : 0, plain(want[k]).length]);
      ok(said.length && said.every((x) => x.includes('Two boxes.' + k) && !/failed/i.test(x)), `Export ${k}: said`, said);
    }
    out.length = 0;
    await Promise.all([B.stl.click(), B.ply.click(), B.stl.click()]);
    ok(out.map((x) => x.name).sort().join() === 'Two boxes.ply,Two boxes.stl,Two boxes.stl', 'three exports at once: three files', out.map((x) => x.name));
  } finally { globalThis.Date = DATE; }
});

// ---- imports, on this thread (Node has no Worker of the browser's kind) ----
const file = (name, data) => new File([data], name);
await group('Import', async () => {
  const { mountImport } = await load('import-ui.js');
  const src = boxes(), said = [];
  const [IO, O, S, P] = await Promise.all(['io.js', 'io/obj.js', 'io/stl.js', 'io/ply.js'].map(load));
  const bring = async (f) => {
    const model = new Model(); let sel = null; said.length = 0;
    const I = mountImport({ model, host: { path: [], setSel: (s) => { sel = s; } }, tools: { escape() {} }, print: (m) => said.push(m), dynamicNote: () => '', hideHint() {}, afterHistory() {}, ctxDef: () => model.root, zoomExtents() {},
      fileHost: { recent: { refused() {} } }, bytesOf: async (x) => new Uint8Array(await x.arrayBuffer()), ask: async () => 'go', download() {}, cam: {}, view: {}, t, skipped: () => '', reduceSettings: { importReduce: 'never' }, setReduceSettings() {}, acisQuality: null, setAcisQuality() {} });
    await I.importFile(f);
    return { insts: model.root.insts.size, steps: model.undoStack.length, box: model.bbox(), sel };
  };
  const same = (b, want) => !!b && [0, 1, 2].every((k) => Math.abs((b.max[k] - b.min[k]) - want[k]) < 1e-6);
  const files = { dae: IO.exportDAE(src, { name: 'b' }), obj: O.exportObj(src, { base: 'b' }).obj, stl: S.exportStl(src).bytes, ply: P.exportPly(src).bytes };
  for (const [k, data] of Object.entries(files)) {
    const r = await bring(file('b.' + k, data));
    ok(r.insts === 1 && r.steps === 1 && r.sel?.length === 1 && same(r.box, [4, 1, 1]), `Import ${k}: one object of the right size, one undo step`, [r, said]);
  }
});

await group('worldFaces and paintFromLinear', async () => {
  const [P, W, C] = await Promise.all(['io/ply.js', 'io/world-faces.js', 'mesh/paint.js'].map(load));
  ok(P.worldFaces === W.worldFaces && P.paintFromLinear === C.paintFromLinear, 'io/ply.js still hands out both');
  ok(C.paintFromLinear(1, 0, 0) === '#ff0000' && C.paintFromLinear(0.18447, 0.2158605, 0) === '#778800', 'the nearest of 4,096 colors, worked out by hand', C.paintFromLinear(0.18447, 0.2158605, 0));
});

// ---- the live .3dm link: its tools are there at start, the reader comes with the first push ----
await group('the live link', async () => {
  const { modelLinkTools } = await load('link-tools-mc.js');
  const { write3dm } = await load('io/3dm/write.js');
  const bytes = write3dm({ layers: [{ name: 'Default' }], objects: [{ type: 'mesh', name: 'M', layer: 0, positions: [0, 0, 0, 1000, 0, 0, 0, 1000, 0, 0, 0, 1000], indices: [0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3] }] });
  const b64 = Buffer.from(bytes).toString('base64');
  const model = new Model(); let changed = 0;
  const tools = modelLinkTools({ model, changed: () => changed++ }), push = tools.find((d) => d.name === 'link_push'), status = tools.find((d) => d.name === 'link_status');
  ok(push.inputSchema.required.join() === 'link' && push.dryRun === true && !!status, 'both tools are described before anything is loaded');
  const dry = await push.run({ link: 'L1', data: b64 }, { preview: true });
  ok(dry.wouldReplace === 'all' && dry.exists === false && !model.undoStack.length, 'a preview changes nothing', dry);
  // the first pushes at once: a file in two parts and, right after it, the whole of the next one
  const cut = Math.floor(b64.length / 8) * 4;
  const r = await Promise.all([push.run({ link: 'L1', name: 'Part', data: b64.slice(0, cut), part: 1, of: 2, transfer: 'x' }), push.run({ link: 'L1', name: 'Part', data: b64.slice(cut), part: 2, of: 2, transfer: 'x' }), push.run({ link: 'L2', name: 'Other', data: b64 })]);
  ok(r[0].applied === false && r[0].received === 1 && r[1].applied === true && r[1].created === true && r[2].created === true, 'pushes sent at once keep their order', r);
  ok(model.root.insts.size === 2 && changed === 2, 'two linked objects', [model.root.insts.size, changed]);
  const again = await push.run({ link: 'L1', name: 'Part', data: b64 });
  ok(again.applied && again.created === false && model.root.insts.size === 2 && (await status.run({ link: 'L1' })).found.placements === 1, 'the next push replaces what the link brought', again);
  const old = await load('link-mc.js');
  ok(old.modelLinkTools === modelLinkTools && typeof old.applyLink === 'function' && typeof old.linkedPlacements === 'function', 'link-mc.js still exports what it did');
});

await group('words', async () => {
  const en = JSON.parse(read('lang/en.json'));
  ok(['io.part.loading', 'io.part.failed'].every((k) => typeof en[k] === 'string' && en['@context'][k]), 'the words are in en.json, with a note for translators');
  const title = en['io.part.failed'].split('. ')[0] + '.';
  const help = read('help/troubleshooting.md'), anchor = title.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().replace(/ /g, '-');
  ok(help.includes('## "' + title + '"') && read('help/files.md').includes('topic:troubleshooting#' + anchor), 'Help explains the message under its own words', title);
});

console.log(`test-modelcraft-formats-late: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
