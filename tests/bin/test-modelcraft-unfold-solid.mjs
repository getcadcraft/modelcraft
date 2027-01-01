#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-unfold-solid.mjs — Unfold body in the Surfaces panel (modelcraft/dev/nurbs-ui/) with a solid that is only in the panel's
 * list: it is unfolded, with the same pieces as after "Add to the model", and nothing is changed. What the model shows still goes first.
 * Several solids, hidden ones, none and one that does not close are answered in words that say what to do. The real model, session,
 * panel and dialog on a stand-in page. No library needed.
 *
 *   node bin/test-modelcraft-unfold-solid.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' — ' + detail)); } };
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const N = await load('nurbs/index.js');
const { Model, meshDef } = await load('model.js');
const { ident } = await load('vec.js');
const { printTriangles } = await load('print-mc.js');
const { Session } = await load('nurbs-ui/session.js');
const { mountSurfacesPanel } = await load('nurbs-ui/panel.js');
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const t = (k, v = {}) => (typeof words[k] === 'string' ? words[k].replace(/\{(\w+)\}/g, (m, n) => (n in v ? String(v[n]) : m)) : '«' + k + '»');

// ── a stand-in page ──
class El {
  constructor(tag) { this.nodeType = 1; this.tagName = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.on = {}; }
  set textContent(x) { this.text = String(x); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join(' ') : this.text || ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(k, f) { this.on[k] = f; }
  append(...c) { for (const x of c) x.parent = this; this.children.push(...c); }
  replaceChildren(...c) { this.children = []; this.append(...c); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); }
  showModal() { this.open = true; }
  close() { this.open = false; }
  querySelector() { return null; }
  all() { return [this, ...this.children.flatMap((c) => (c.all ? c.all() : []))]; }
  get(key, value) { return this.all().find((e) => key in e.dataset && (value === undefined || e.dataset[key] === value)) || null; }
}
globalThis.document = { body: new El('body'), createElement: (x) => new El(x), createElementNS: (ns, x) => new El(x), createTextNode: (x) => ({ nodeType: 3, textContent: String(x) }) };

/** The Surfaces panel of a new file: the scan is what modelcraft.js hands over (the selection, or everything shown, in mm), Add to the model its mesh group. */
function file() {
  const model = new Model(), host = { path: [], sel: [] }, box = new El('div'), saved = [], lines = [];
  let panel = null;
  const session = new Session(N, { onChange: (why) => { if (why !== 'focus') panel?.refresh(); } });
  const scan = () => { const tr = printTriangles(model, { path: host.path, sel: host.sel }).tris; return tr.length ? { positions: Float64Array.from(tr.flatMap((q) => q.p.flat())), indices: Uint32Array.from({ length: tr.length * 3 }, (_, i) => i) } : null; };
  const add = (id) => {
    const m = N.solid.mesh(session.doc, id, { tol: 0.05 }), at = (v) => [0, 1, 2].map((k) => m.positions[v * 3 + k] / 1000);
    let iid = null;
    model.change('Add', () => { iid = model.place(model.context([]).def, meshDef(model, Array.from({ length: m.indices.length / 3 }, (_, i) => [0, 1, 2].map((k) => at(m.indices[i * 3 + k]))), id).id, ident()); });
    return iid;
  };
  panel = mountSurfacesPanel(box, { t, session, view: { mode: 'shaded', cvs: false }, setView() {}, collecting() {}, base: () => 'm', print: (x) => lines.push(x), save: (name, text) => saved.push({ name, text }), scan: { get: scan }, bake: { label: t('nurbs.ui.solid.bake_mc'), run: add } });
  const press = (key, value) => box.get(key, value).on.click({});
  const make = async (cmd, options = {}) => { session.start(cmd); Object.assign(session.opts, options); await press('nurbsRun'); return N.solid.solids(session.doc).at(-1)?.id; };
  /** Press Unfold body → the dialog's drawing and summary, or the panel's words. */
  const unfold = async () => {
    document.body.replaceChildren();
    await press('nurbsUnfold');
    const dialog = document.body.get('unfold'), error = box.get('nurbsError');
    return { dialog, report: dialog?.get('unfoldReport').textContent || '', problem: dialog?.get('unfoldError').textContent || '', error: error?.dataset.nurbsError || '', text: error?.textContent || '' };
  };
  return { model, host, box, session, saved, lines, add, press, make, unfold };
}
const said = (r) => r.error ? r.error + ': ' + r.text : r.report || r.problem;
const numbers = (x) => (x.match(/\d+(\.\d+)?/g) || []).map(Number);

// ── the steps of the fault: a new file, Box solid, Make, Unfold body ──
{
  const f = file(), id = await f.make('solid.box');
  ok(id === 'b1' && f.box.get('nurbsSolid', 'b1')?.textContent.includes(t('nurbs.ui.solid.faces', { n: 6 })), 'the panel lists the new solid with its 6 faces', f.box.get('nurbsSolids')?.textContent);
  const doc = JSON.stringify(f.session.doc), model = JSON.stringify(f.model.toJSON()), undo = f.session.canUndo;
  const r = await f.unfold();
  ok(r.dialog?.open && !r.error && !r.problem, 'Unfold body opens on it', said(r));
  ok(/^Pieces: 1\. Faces: 6\. Folds: 5\. /.test(r.report), 'a box is one piece of six faces with five folds', r.report);
  ok(JSON.stringify(f.session.doc) === doc && JSON.stringify(f.model.toJSON()) === model && f.session.canUndo === undo, 'the panel and the model stay as they were');
  await r.dialog?.get('unfoldSave', 'dxf').on.click({});
  ok(f.saved[0]?.name === 'unfolded-body.dxf' && f.saved[0].text.includes('CUT'), 'its DXF is saved', f.saved[0]?.name);

  const flat = N.net.unfoldNet(N.solid.mesh(f.session.doc, id));
  const paper = flat.edges.filter((e) => e.state === 'fold' && !e.smooth).map((e) => Math.hypot(e.a[0] - e.b[0], e.a[1] - e.b[1]));
  ok(paper.length === 5 && paper.every((l) => [100, 60, 40].some((w) => Math.abs(l - w) < 1e-6)), 'the folds are the box edges at true size', paper.join(' '));
}

// ── the same pieces as after Add to the model ──
for (const [cmd, what, options] of [['solid.box', 'box', { corner: [5, -3, 2], size: [80, 25, 10] }], ['solid.cylinder', 'cylinder', {}], ['solid.sphere', 'ball', {}]]) {
  const f = file(), id = await f.make(cmd, options);
  const before = await f.unfold();
  f.add(id);
  f.session.setSolidHidden(id, true, 'Hide');   // from here on only the model has it
  const after = await f.unfold();
  const a = numbers(before.report), b = numbers(after.report);
  ok(!before.error && !after.error && a.length === b.length && a.length > 5 && a.every((x, i) => Math.abs(x - b[i]) <= 0.2), `${what}: the summary is the one after Add to the model`, said(before) + ' | ' + said(after));
}

// ── what the model shows goes first, as Help says ──
{
  const f = file(), big = await f.make('solid.box', { size: [200, 200, 200] }), iid = f.add(big), ball = await f.make('solid.cylinder');
  f.session.removeSolid(big, { faces: true }, 'Delete');
  let r = await f.unfold();
  ok(ball && /Faces: 6\./.test(r.report), 'with a body in the model, that body is unfolded, not the one in the list', said(r));
  f.host.sel = [{ t: 'i', id: iid }];
  r = await f.unfold();
  ok(/Faces: 6\./.test(r.report), 'and when it is selected', said(r));
  f.host.sel = [];
  f.model.change('Hide', () => { f.model.context([]).def.insts.get(iid).hidden = true; });
  r = await f.unfold();
  ok(/Faces: 3\./.test(r.report), 'with everything in the model hidden, the solid in the list (a cylinder: 3 faces)', said(r));
}

// ── several solids: one is asked for, by the eye ──
{
  const f = file(), one = await f.make('solid.box'), two = await f.make('solid.cylinder', { base: [300, 0, 0] });
  let r = await f.unfold();
  ok(!r.dialog && r.error === 'nurbs.err.net_several' && r.text.includes('2 are shown') && r.text.includes('eye'), 'two solids: the words say how many and what to do', said(r));
  f.press('nurbsSolidHide', one);
  r = await f.unfold();
  ok(/Faces: 3\./.test(r.report) && !r.error, 'the box hidden: the cylinder is unfolded and the words are gone', said(r));
  f.press('nurbsSolidHide', two);
  r = await f.unfold();
  ok(!r.dialog && r.error === 'nurbs.err.net_hidden' && r.text.includes('hidden') && r.text.includes('eye'), 'both hidden: the words say so', said(r));
  f.press('nurbsSolidHide', one);
  r = await f.unfold();
  ok(/Faces: 6\./.test(r.report) && !r.error, 'the box shown again: it is unfolded', said(r));
}
{
  const f = file(), id = await f.make('solid.box'), doc = f.session.doc;
  f.session.load({ ...JSON.parse(N.doc.toJSON({ ...doc, items: doc.items.map((i) => ({ ...i, layer: 0 })), layers: [{ name: 'Shell', hidden: true }] })) });
  let r = await f.unfold();
  ok(N.doc.layerHidden(f.session.doc, 0) && r.error === 'nurbs.err.net_hidden' && r.text.includes('layer'), 'a solid on a layer that is off counts as hidden, and the words name the layer', said(r));
  f.session.setLayerHidden(0, false, 'Show');
  r = await f.unfold();
  ok(id && /Faces: 6\./.test(r.report), 'its layer on: it is unfolded', said(r));
  f.session.setHidden(N.solid.solid(f.session.doc, id).faces[0], true, 'Hide');
  r = await f.unfold();
  ok(/Faces: 6\./.test(r.report), 'one face hidden: still the whole solid', said(r));
}

// ── nothing to unfold, and a solid that does not close ──
{
  const f = file();
  let r = await f.unfold();
  ok(!r.dialog && r.error === 'nurbs.err.net_empty' && r.text === t('nurbs.err.net_empty'), 'an empty file: there is no body to unfold', said(r));
  f.session.push(N.doc.add(f.session.doc, 'surface', N.construct.planarPatch([[0, 0, 0], [50, 0, 0], [50, 50, 0], [0, 50, 0]])).doc, 'Plane');
  r = await f.unfold();
  ok(r.error === 'nurbs.err.net_empty', 'a single surface is no body', said(r));
}
{
  const f = file(), id = await f.make('solid.box'), doc = f.session.doc, face = N.solid.solid(doc, id).faces[0];
  f.session.doc = { ...doc, items: doc.items.map((i) => (i.id === face ? { ...i, surface: { ...i.surface, cvs: i.surface.cvs.map((row) => row.map(([x, y, z]) => [x, y, z - 5])) } } : i)) };
  let code = '';
  try { N.solid.mesh(f.session.doc, id); } catch (e) { code = e.code; }
  const r = await f.unfold();
  ok(code === 'nurbs.err.solid_open' && !r.dialog && r.error === code && !/[«{]/.test(r.text), 'a solid with a gap: the reason, in words', code + ' | ' + said(r));
}

const used = ['empty', 'several', 'hidden'].map((k) => 'nurbs.err.net_' + k);
ok(used.every((k) => typeof words[k] === 'string' && words['@context'][k]), 'en.json has the words and their notes', used.filter((k) => !words[k] || !words['@context'][k]).join(' '));

console.log('modelcraft unfold a solid of the Surfaces panel: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
