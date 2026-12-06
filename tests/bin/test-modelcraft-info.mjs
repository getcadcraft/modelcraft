#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-info.mjs — ModelCraft's Model info data (0.7.1 71.13, modelcraft/dev/model-info.js, DOM-free): the file's
 * `info` checked on open, the new-model start (Preferences › New models) checked on read, statistics, the component list and
 * the file version Save writes. The dialog and the round trip through a real file: tools/modelcraft-test/browser-071.mjs.
 *
 *   node bin/test-modelcraft-info.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };

const M = await import(path.join(APP, 'model.js'));
const I = await import(path.join(APP, 'model-info.js'));

// the file's info (untrusted)
ok(I.cleanInfo(null) === null && I.cleanInfo('x') === null && I.cleanInfo([]) === null && I.cleanInfo({}) === null, 'cleanInfo: nothing → null');
const ci = I.cleanInfo({ author: '  Ana  ', org: 7, description: 'a\r\nb\u0007', extra: 'x' });
ok(ci && ci.author === 'Ana' && !('org' in ci) && ci.description === 'a\nb' && !('extra' in ci), 'cleanInfo: strings only, trimmed, CRLF → LF, control characters out, unknown keys dropped', JSON.stringify(ci));
ok(I.cleanInfo({ author: 'x'.repeat(999), description: 'y'.repeat(9999) }).author.length === I.INFO_LIMITS.author && I.cleanInfo({ description: 'y'.repeat(9999) }).description.length === I.INFO_LIMITS.description, 'cleanInfo: cut to the limits');
ok(I.cleanInfo({ author: '   ' }) === null, 'cleanInfo: only blanks → null (the key is not written)');

// the new-model start
const units = ['ft-in', 'mm', 'm'];
ok(I.cleanTemplate({ v: 2, units: 'mm' }, units) === null && I.cleanTemplate(null, units) === null, 'cleanTemplate: wrong format → null');
const tp = I.cleanTemplate({ v: 1, units: 'parsec', style: { mode: 'xray', edges: 0, shadows: 'yes' }, sun: { lat: 95, lon: 0, tz: 0 } }, units);
ok(tp && !tp.units && tp.style.mode === 'xray' && tp.style.edges === true && tp.style.shadows === false && !tp.sun, 'cleanTemplate: unknown unit and an impossible place dropped; display kept', JSON.stringify(tp));
const to = I.templateOf('mm', { mode: 'hidden', edges: false, shadows: true, sun: { month: 6, day: 21, hour: 15, lat: 51.5, lon: -0.12, tz: 0 } });
ok(to && to.units === 'mm' && to.style.mode === 'hidden' && to.style.edges === false && to.style.shadows === true && to.sun.lat === 51.5 && !('month' in to.sun), 'templateOf: units, display and place (not the date)', JSON.stringify(to));
ok(JSON.stringify(I.cleanTemplate(JSON.parse(JSON.stringify(to)), units)) === JSON.stringify(to), 'templateOf → stored → read back: the same');
ok(I.readTemplate(units) === null && I.writeTemplate(to) === false, 'no localStorage (Node): nothing read, writing says so');

// statistics, components, file version
const m = new M.Model();
m.change('box', (mm) => {
  M.addPolygon(mm.root, M.rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 4, 3));
  const f = [...mm.root.faces.keys()].pop();
  M.pushPull(mm.root, f, 2.5);
  const id = mm.makeGroup(mm.root, M.connected(mm.root, [{ t: 'f', id: f }]), 'component', 'Box');
  const def = mm.root.insts.get(id).def;
  mm.place(mm.root, def, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 6, 0, 0, 1]);
});
const st = I.modelStats(m, { materials: 2 });
ok(st.faces === 6 && st.edges === 12 && st.components === 1 && st.groups === 0 && st.placements === 2 && st.unused === 0 && st.materials === 2 && st.meshes === 0,
  'modelStats: a component placed twice counts its 6 faces and 12 edges once; 2 placements', JSON.stringify(st));
const cl = I.componentList(m);
ok(cl.length === 1 && cl[0].name === 'Box' && cl[0].n === 2, 'componentList: the definition and how many times it is placed', JSON.stringify(cl));
ok(I.saveVersion(m) === 1 && I.saveVersion(m) === m.toJSON().version, 'saveVersion: what toJSON writes (1 without meshes)');
const j = m.toJSON();
j.info = { author: 'Ana' };
const m2 = new M.Model();
m2.load(j);
ok(m2.root.insts.size === 2, 'the kernel opens a file with an info key (it ignores what it does not know)');

// MW.80: the size map (size-map.js, DOM-free)
const SM = await import(path.join(APP, 'size-map.js'));
const FT = await import(path.join(APP, 'file-text.js'));
const sm = new M.Model();
let compId = null;
sm.change('box', (mm) => {
  M.addPolygon(mm.root, M.rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 4, 3));
  const f = [...mm.root.faces.keys()].pop();
  M.pushPull(mm.root, f, 2.5);
  const id = mm.makeGroup(mm.root, M.connected(mm.root, [{ t: 'f', id: f }]), 'component', 'Sofé "A"');
  compId = mm.root.insts.get(id).def;
  for (let i = 1; i < 50; i++) mm.place(mm.root, compId, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 6 + i, 0, 0, 1]);
  M.addPolygon(mm.root, M.rectPts([0, 20, 0], [1, 0, 0], [0, 1, 0], 2, 2));   // loose geometry
});
const pic = (n) => 'iVBORw0KGgo' + 'A'.repeat(n);
const head = { ...sm.toJSON(true), images: [{ id: 'tpic1', name: 'Big wall', mime: 'image/png', data: pic(300000), avg: '#aabbcc' }, { id: 'tpic2', name: 'Floor', mime: 'image/jpeg', data: pic(120000), avg: null }],
  materials: { v: 1, list: [{ id: 'm1', name: 'Oak' }] }, info: { author: 'Ana' }, view: { cam: { eye: [1, 2, 3] }, style: { mode: 'shaded' } } };
const fileObj = { ...head, defs: sm.toJSON().defs };
const realBytes = Buffer.byteLength(FT.prettyJson(FT.encodeRaw(fileObj)), 'utf8');
const tree = SM.sizeTree(sm, { head });
const kidSum = (x) => x.children.length ? x.children.reduce((a, c) => a + c.bytes, 0) : x.bytes;
const allSum = (x) => !x.children.length || kidSum(x) === x.bytes;
ok(Math.abs(tree.bytes - realBytes) / realBytes < 0.02, 'sizeTree: total within 2% of the text Save writes', tree.bytes + ' vs ' + realBytes);
ok(Math.abs(tree.bytes - realBytes) / realBytes < 0.001, 'sizeTree: in fact within 0.1% (no mesh, plain text)', tree.bytes + ' vs ' + realBytes);
const walkAll = (x, f) => { f(x); x.children.forEach((c) => walkAll(c, f)); };
let sumsOk = true; walkAll(tree, (x) => { if (x.children.length && Math.abs(kidSum(x) - x.bytes) > 0.5) sumsOk = false; });
ok(sumsOk, 'sizeTree: every node is the sum of its parts');
const big = SM.largest(tree, 20);
ok(big[0].kind === 'image' && big[0].name === 'Big wall' && big[1].name === 'Floor', 'largest: the two pictures come first', big.map((b) => b.name).join(','));
const compNodes = []; walkAll(tree, (x) => { if (x.ref?.t === 'def' && x.ref.id === compId) compNodes.push(x); });
ok(compNodes.length === 1 && compNodes[0].placed === 50, 'a definition is ONE node, marked placed 50 times', JSON.stringify(compNodes.map((c) => c.placed)));
ok(tree.empty === false && SM.sizeTree(new M.Model(), {}).empty === true, 'empty: false for this model, true for a new one');
ok(SM.strBytes('é') === 4 && SM.strBytes('a"') === 5 && SM.strBytes('😀') === 6, 'strBytes: UTF-8 and escapes');
const aTree = await SM.sizeTreeAsync(sm, { head }, { slice: 1, yieldFn: async () => {} });
ok(aTree.bytes === tree.bytes, 'sizeTreeAsync gives the same tree');
const ac = new AbortController(); ac.abort();
ok(await SM.sizeTreeAsync(sm, { head }, { signal: ac.signal }) === null, 'sizeTreeAsync: Cancel gives null');
// a mesh definition: base64 arrays counted from the raw arrays (no second copy)
try {
  const mm = new M.Model();
  mm.change('b', (x) => { M.addPolygon(x.root, M.rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 4, 3)); const f = [...x.root.faces.keys()].pop(); M.pushPull(x.root, f, 2); const id = x.makeGroup(x.root, M.connected(x.root, [{ t: 'f', id: f }]), 'component', 'Mesh me'); x.place(x.root, x.root.insts.get(id).def, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 9, 0, 0, 1]); });
  const d0 = [...mm.defs.values()].find((d) => d.kind === 'component');
  const md = M.meshFromGeometry(d0);
  if (md && md.mesh) {
    const nd = mm.newMeshDef(md.mesh, 'Imported sofa'); mm.place(mm.root, nd.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 5, 0, 1]);
    ok(mm.toJSON().version === M.MESH_FILE_VERSION, 'the model holds a mesh definition (file version 2)');
    const jr = { ...mm.toJSON(false, { raw: true }) };
    const t2 = FT.prettyJson(FT.encodeRaw(JSON.parse(JSON.stringify({ ...jr })) && jr));
    const t3 = SM.sizeTree(mm, { head: { ...mm.toJSON(true) } });
    ok(t3.children.some((c) => c.name === 'Meshes' && c.bytes > 100), 'the mesh shows as a Meshes box');
    ok(Math.abs(t3.bytes - Buffer.byteLength(t2)) / Buffer.byteLength(t2) < 0.02, 'sizeTree with a mesh definition: within 2%', t3.bytes + ' vs ' + Buffer.byteLength(t2));
  } else ok(true, 'mesh definition: not made here (skipped)');
} catch (e) { ok(false, 'mesh definition check threw', String(e.stack || e).slice(0, 300)); }
// layout
const lay = SM.layout(tree, 600, 400);
const area = lay.reduce((a, b) => a + b.w * b.h, 0);
let overlap = false;
for (let i = 0; i < lay.length; i++) for (let k = i + 1; k < lay.length; k++) { const a = lay[i], b = lay[k]; if (a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6) overlap = true; }
ok(Math.abs(area - 600 * 400) < 1e-3 && !overlap && lay.every((b) => b.x >= -1e-9 && b.y >= -1e-9 && b.x + b.w <= 600 + 1e-6 && b.y + b.h <= 400 + 1e-6), 'layout: boxes fill the rectangle, no overlap', String(area));
ok(lay.every((b) => Math.abs(b.w * b.h / 240000 - b.node.bytes / tree.bytes) < 1e-6), 'layout: each box area is its share of the bytes');
const fake = { name: 't', kind: 'x', bytes: 100000, children: [{ name: 'a', kind: 'x', bytes: 99000, children: [] }, ...Array.from({ length: 5 }, (_, i) => ({ name: 's' + i, kind: 'x', bytes: 100, children: [] }))] };
fake.bytes = 99000 + 500;
const fl = SM.layout(fake, 100, 100);
ok(fl.length === 2 && fl.some((b) => b.node.name === 'Other (5)' && b.node.children.length === 5), 'layout: children under 0.2% join one Other (n) box', fl.map((b) => b.node.name).join(','));
ok(SM.layout({ name: 'e', kind: 'x', bytes: 0, children: [] }, 10, 10).length === 0, 'layout: nothing to show gives no boxes');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
