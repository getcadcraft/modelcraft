#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-trim-solid.mjs — MW.1736: Trim by a solid (modelcraft/dev/nurbs/trimsolid.js, DOM-free): a surface, or a sheet of
 * joined surfaces, cut along every line where it passes through a solid, the part inside or outside kept. Checked against areas
 * worked out by hand: a box, a cylinder, a ball and a drilled plate from a Boolean, holes, seams, surfaces wholly on one side,
 * what is refused (with nothing changed), the tool command, the picking, the panel's fields and result line, and the words.
 *   node bin/test-modelcraft-trim-solid.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };

const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const N = await load('nurbs/index.js');
const { Session } = await load('nurbs-ui/session.js');
const { curve: C, construct: K, trim: T, solid: B, tools: TL, doc: D } = N;

const plane = (a, b, c, d) => K.planarPatch([a, b, c, d]);
const flat = (x0, y0, x1, y1, z) => plane([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
const near = (a, b, t) => Math.abs(a - b) <= t;

/** A doc holding one solid and the given surfaces: { doc, solid, ids }. */
function setup(made, surfaces) {
  let doc = made.doc;
  const ids = surfaces.map((s, i) => {
    const x = D.add(doc, 'surface', s.surface || s, { name: 'S' + (i + 1) });
    doc = s.trim ? D.setTrim(x.doc, x.id, s.trim) : x.doc;
    return x.id;
  });
  return { doc, solid: made.id, ids };
}
const box = (corner = [0, 0, 0], size = [100, 100, 100]) => B.box(D.newDoc(), { corner, size });
const areaOf = (doc, id) => { const it = D.item(doc, id); return it ? T.area(it.surface, it.trim || null, { tol: 0.005 }) : 0; };
function trim(s, keep, surface = s.ids[0]) {
  const before = JSON.stringify(s.doc);
  let r = null, error = null;
  try { r = TL.run(s.doc, 'surface.trimSolid', { surface, solid: s.solid, keep }); } catch (e) { error = e.code || e.stack; }
  ok(JSON.stringify(s.doc) === before, 'the doc given is not changed');
  return r ? { ...r, q: r.report.trimSolid, area: r.ids.reduce((n, id) => n + areaOf(r.doc, id), 0), error } : { error, ids: [], q: {} };
}
/** Both sides of one trim, against the areas expected. */
function both(what, s, inside, outside, tol = 1, pieces = null) {
  for (const [keep, want] of [['inside', inside], ['outside', outside]]) {
    const r = trim(s, keep);
    ok(!r.error && near(r.area, want, tol), `${what}: ${keep} is ${want} mm²`, r.error || r.area);
    if (r.error) continue;
    if (pieces) ok(r.ids.length === pieces[keep === 'inside' ? 0 : 1], `${what}: ${keep} in ${pieces[keep === 'inside' ? 0 : 1]} surfaces`, r.ids.length);
    ok(JSON.stringify(r.doc.solids) === JSON.stringify(s.doc.solids) && r.doc.items.filter((i) => B.solidOf(r.doc, i.id)).every((i) => i === s.doc.items.find((j) => j.id === i.id)), `${what}: ${keep} leaves the solid as it was`);
  }
}

// a box of 100: flat surfaces at half its height
both('through the box', setup(box(), [flat(-50, -50, 150, 150, 50)]), 10000, 30000, 1, [1, 1]);
both('half in', setup(box(), [flat(50, 20, 150, 80, 50)]), 3000, 3000);
both('two crossings', setup(box(), [flat(-50, 20, 150, 80, 50)]), 6000, 6000, 1, [1, 2]);
both('through two opposite edges', setup(box(), [plane([-10, -10, -10], [110, 110, -10], [110, 110, 110], [-10, -10, 110])]), 14142.14, 6222.54, 2);
{
  const inside = setup(box(), [flat(20, 20, 80, 80, 50)]), away = setup(box(), [flat(200, 0, 300, 100, 50)]);
  let r = trim(inside, 'inside');
  ok(r.q.cut === 0 && r.q.removed === 0 && near(r.area, 3600, 1) && r.doc.items.find((i) => i.id === inside.ids[0]) === inside.doc.items.find((i) => i.id === inside.ids[0]), 'wholly inside, kept inside: untouched', JSON.stringify(r.q));
  r = trim(inside, 'outside');
  ok(r.q.removed === 1 && r.q.left === 0 && !D.item(r.doc, inside.ids[0]) && r.doc.solids.length === 1, 'wholly inside, kept outside: removed', JSON.stringify(r.q));
  r = trim(away, 'inside');
  ok(r.q.removed === 1 && !D.item(r.doc, away.ids[0]), 'wholly outside, kept inside: removed', JSON.stringify(r.q));
  r = trim(away, 'outside');
  ok(r.q.cut === 0 && r.q.left === 1 && near(r.area, 10000, 1), 'wholly outside, kept outside: untouched', JSON.stringify(r.q));
}

// curved solids, a closed surface over its own seam
const cyl = () => B.cylinder(D.newDoc(), { radius: 30, height: 100 });
both('a round hole in a big square', setup(cyl(), [flat(-100, -100, 100, 100, 50)]), 2827.4, 37172.6, 2);
both('along the cylinder, through its caps', setup(cyl(), [plane([0, -50, -20], [0, 50, -20], [0, 50, 120], [0, -50, 120])]), 6000, 8000, 2);
both('a ball', setup(B.sphere(D.newDoc(), { center: [0, 0, 0], radius: 40 }), [flat(-100, -100, 100, 100, 0)]), 5026.5, 34973.5, 3);
const tube = K.extrude(C.circle([0, 0, -20], [0, 0, 1], 20), [0, 0, 140]).surface;   // its seam is at +y
both('a tube through a box', setup(box([-50, -50, 0]), [tube]), 12566.4, 5026.5, 3, [1, 2]);
both('a box over the seam of a tube', setup(box([-8, 10, 30], [16, 30, 30]), [tube]), 493.8, 17098.5, 3, [2, 1]);
both('a box beside the seam of a tube', setup(box([10, -8, 30], [30, 16, 30]), [tube]), 493.8, 17098.5, 3, [1, 1]);

// a surface that already has a hole, and a solid from a Boolean
const square = flat(0, 0, 100, 100, 50);
const holed = { surface: square, trim: T.addLoop(square, null, T.circleLoop(square, 0.5, 0.5, 0.2, 128), { hole: true }) };
both('a bar across a hole', setup(box([40, -10, 0], [20, 120, 100]), [holed]), 1234.9, 7509, 3, [2, 2]);
{
  const r = trim(setup(box([45, 45, 0], [10, 10, 100]), [holed]), 'inside');
  ok(r.q.removed === 1, 'a solid wholly in the hole: nothing of the surface is inside it', JSON.stringify(r.q));
}
{
  const plate = box([0, 0, 0], [100, 100, 40]);
  const pin = B.cylinder(plate.doc, { base: [50, 50, -10], radius: 20, height: 60 });
  const drilled = B.boolean(null, pin.doc, plate.id, pin.id, 'subtract', {});
  both('a drilled plate, level', setup(drilled, [flat(-50, -50, 150, 150, 20)]), 8743.4, 31256.6, 3, [1, 2]);
  both('a drilled plate, across the hole', setup(drilled, [plane([50, -20, -20], [50, 120, -20], [50, 120, 60], [50, -20, 60])]), 2400, 8800, 2);
}

// a sheet of two surfaces: a click on either takes both
{
  const s = setup(box(), [flat(-50, 20, 50, 80, 50), flat(50, 20, 150, 80, 50)]);
  for (const id of s.ids) {
    const r = trim(s, 'inside', id);
    ok(!r.error && r.q.cut === 2 && near(r.area, 6000, 1), 'a sheet of two: both cut from a click on either', r.error || JSON.stringify(r.q) + r.area);
  }
  const t = setup(box(), [flat(20, 20, 50, 80, 50), flat(50, 20, 150, 80, 50)]);
  const r = trim(t, 'outside');
  ok(!r.error && r.q.removed === 1 && r.q.cut === 1 && near(r.area, 3000, 1) && !D.item(r.doc, t.ids[0]), 'a sheet of two: the face wholly inside goes, the other is cut', r.error || JSON.stringify(r.q) + r.area);
}

// the tolerance sets how closely a line is followed, never which parts count
{
  const s = setup(box(), [flat(-3, -3, 103, 103, 50)]);
  for (const tol of [0.01, 1, 5, Infinity]) {
    for (const [keep, want] of [['inside', 10000], ['outside', 1236]]) {
      const r = TL.run(s.doc, 'surface.trimSolid', { surface: s.ids[0], solid: s.solid, keep, tol }), got = r.ids.reduce((n, id) => n + areaOf(r.doc, id), 0);
      ok(near(got, want, 2), `3 mm sticking out all round, tolerance ${tol}: ${keep} is ${want} mm²`, got);
    }
  }
  const loose = { ...s, doc: { ...s.doc, solids: s.doc.solids.map((b) => ({ ...b, brep: { ...b.brep, tol: 3 } })) } };
  const r = trim(loose, 'outside');
  ok(!r.error && near(r.area, 1236, 2), 'a solid saved with a loose tolerance does not widen what is dropped', r.error || r.area);
}

// near the faces but not on them
both('a hair past a face', setup(box(), [flat(50, 0, 100.08, 100, 50)]), 5000, 8, 0.5);
both('just above the top', setup(box(), [flat(20, 20, 80, 80, 100.1)]), 0, 3600, 0.5);
both('just below the top', setup(box(), [flat(20, 20, 80, 80, 99.9)]), 3600, 0, 0.5);
both('a plate 0.3 thick', setup(box([0, 0, 0], [100, 100, 0.3]), [plane([50, -10, -10], [50, 110, -10], [50, 110, 10], [50, -10, 10])]), 30, 2370, 0.5);

// planes through, and just short of, the corners of a box
{
  const tilted = (k) => plane([k + 300, -150, -150], [-150, k + 300, -150], [-150, -150, k + 300], [-150, -150, k + 300]);
  for (const k of [100, 99.99, 200]) {
    const r = trim(setup(box(), [tilted(k)]), 'inside');
    const want = k === 200 ? 8660.3 : Math.sqrt(3) * k * k / 2;
    ok(!r.error && near(r.area, want, 3), 'a plane x + y + z = ' + k + ' through or by the corners of a box', r.error || r.area);
  }
}

// nothing cut: no history step, Redo stays; a face of a solid is not offered as the surface
{
  const s = setup(box(), [flat(20, 20, 80, 80, 50)]), ses = new Session(N, { doc: s.doc });
  ses.push({ ...ses.doc }, 'a step'); ses.undo();
  const past = ses.past.length, future = ses.future.length;
  ses.start('surface.trimSolid');
  ok(!ses.pick({ id: s.doc.solids[0].faces[0] }) && ses.picks.length === 0, 'a face of a solid is not taken as the surface');
  ses.pick({ id: s.ids[0] }); ses.pick({ id: s.solid });
  const r = ses.run('Trim by a solid');
  ok(r.ok && ses.past.length === past && ses.future.length === future && ses.cmd === null, 'nothing cut: no step, Redo kept', JSON.stringify([r.ok, ses.past.length, ses.future.length]));
}

// refused, in words, with nothing changed
const refused = (what, s, code, surface = s.ids[0], keep = 'inside') => { const r = trim(s, keep, surface); ok(r.error === code, what + ': ' + code, r.error || 'was not refused'); };
refused('a surface on a face of the solid', setup(box(), [flat(20, 20, 80, 80, 100)]), 'nurbs.err.trim_solid_on');
refused('a surface that runs past a face it lies on', setup(box(), [flat(-20, -20, 80, 80, 100)]), 'nurbs.err.trim_solid_on');
{
  const ball = B.sphere(D.newDoc(), { center: [0, 0, 0], radius: 40 }), cone = B.cone(D.newDoc(), { radius: 30, radius2: 0, height: 60 });
  refused('a line through the pole of a ball surface', setup(box([0, -50, -50], [60, 100, 100]), [B.facesOf(ball.doc, ball.id)[0].surface]), 'nurbs.err.trim_solid_touch');
  refused('a line through the tip of a cone surface', setup(box([0, -50, -10], [60, 100, 100]), [B.facesOf(cone.doc, cone.id)[0].surface]), 'nurbs.err.trim_solid_close');
  const r = trim(setup(ball, [flat(-100, -100, 100, 100, 39.99)]), 'inside');
  ok(!r.error && near(r.area, Math.PI * (1600 - 39.99 ** 2), 0.05), 'a ball that barely passes through: the disc is kept', r.error || String(r.area));
}
{
  const s = setup(box(), [flat(-50, -50, 150, 150, 50)]);
  refused('a face of a solid as the surface', s, 'nurbs.err.trim_solid_face', s.doc.solids[0].faces[0]);
  refused('a choice that is neither', s, 'nurbs.err.trim_solid_keep', s.ids[0], 'both');
  refused('no such solid', { ...s, solid: 'b99' }, 'nurbs.err.no_solid');
}

// the picking and the panel
const s = setup(box(), [flat(-50, -50, 150, 150, 50)]), face = s.doc.solids[0].faces[0];
const session = new Session(N, { doc: s.doc });
ok(session.start('surface.trimSolid') && session.opts.keep === 'inside', 'the command starts, keeping the inside');
ok(session.pickSkip.length === 6 && session.pickSkip.includes(face), 'the first click looks through the faces of solids', JSON.stringify(session.pickSkip));
ok(session.pick({ id: s.ids[0], uv: [0.5, 0.5] }) && session.pickSkip.join() === s.ids[0], 'the second click looks through the picked surface');
ok(session.pick({ id: face }) && session.picks[1].id === s.solid, 'a click on a face picks its solid', JSON.stringify(session.picks));
ok(session.fields().map((f) => f.name + ':' + f.kind).join() === 'keep:trimkeep,tol:number', 'the fields', JSON.stringify(session.fields()));
ok(session.setOption('keep', 'sideways') !== null && session.setOption('keep', 'outside') === null, 'the choice takes inside or outside only');
const ran = session.run('Trim by a solid');
ok(ran.ok && ran.report.trimSolid.keep === 'outside', 'it runs', JSON.stringify(ran.error));
ok(session.undo() === 'Trim by a solid' && JSON.stringify(session.doc) === JSON.stringify(session.N.doc.cleanDoc(s.doc)), 'one Undo takes it back');

class El {
  constructor(tag) { this.nodeType = 1; this.tagName = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {}; this.value = undefined; }
  set textContent(t) { this.text = String(t); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('') : this.text || ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); }
  addEventListener(k, f) { this.listeners[k] = f; }
  append(...c) { this.children.push(...c); }
  replaceChildren(...c) { this.children = c; }
  remove() {}
  querySelector() { return null; }
  find(pred) { if (pred(this)) return this; for (const c of this.children) { const hit = c.find?.(pred); if (hit) return hit; } return null; }
}
globalThis.document = { createElement: (t) => new El(t), createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }) };
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const t = (k, v = {}) => (typeof words[k] === 'string' ? words[k].replace(/\{(\w+)\}/g, (m, n) => (n in v ? String(v[n]) : m)) : '«' + k + '»');
const { mountSurfacesPanel } = await load('nurbs-ui/panel.js');
async function card(made, keep) {
  const lines = [], el = new El('div');
  let panel = null;
  const ss = new Session(N, { doc: made.doc, onChange: (why) => { if (why !== 'focus') panel?.refresh(); } });
  panel = mountSurfacesPanel(el, { t, session: ss, view: { mode: 'shaded', cvs: false }, setView() {}, collecting() {}, base: () => 'm', print: (x) => lines.push(x) });
  ss.start('surface.trimSolid');
  const first = el.textContent;
  ss.pick({ id: made.ids[0], uv: [0.5, 0.5] });
  const second = el.textContent;
  ss.pick({ id: made.solid });
  const choice = el.find((e) => e.dataset?.nurbsOpt === 'keep');
  const options = choice?.tagName === 'select' ? choice.children.map((o) => o.textContent) : [];
  choice?.listeners.change({ target: { value: keep } });
  await el.find((e) => e.dataset?.nurbsRun !== undefined)?.listeners.click({});
  return { first, second, options, line: lines.at(-1) || '', text: el.textContent };
}
let shown = await card(setup(box(), [flat(-50, -50, 150, 150, 50)]), 'inside');
ok(shown.first.includes(t('nurbs.ui.trim_solid.first')) && shown.second.includes(t('nurbs.ui.trim_solid.second')), 'the panel says what to pick');
ok(shown.options.join(' | ') === 'Inside the solid | Outside the solid', 'the panel: a drop-down with the two choices', shown.options.join(' | '));
ok(shown.line === t('nurbs.ui.trim_solid.done_inside', { a: '10000', len: '400' }) || /inside of the solid: 10,?000(\.0)? mm².*400(\.0+)? mm long/.test(shown.line), 'the panel: the result line', shown.line);
shown = await card(setup(box(), [flat(20, 20, 80, 80, 50)]), 'inside');
ok(shown.line === t('nurbs.ui.trim_solid.kept_inside'), 'the panel: nothing to cut', shown.line);
shown = await card(setup(box(), [flat(20, 20, 80, 80, 50)]), 'outside');
ok(shown.line === t('nurbs.ui.trim_solid.dropped_outside'), 'the panel: the whole surface removed', shown.line);

const used = ['nurbs.cmd.trim_solid', ...['face', 'touch', 'close', 'on', 'keep'].map((k) => 'nurbs.err.trim_solid_' + k), 'nurbs.ui.opt.trimkeep.inside', 'nurbs.ui.opt.trimkeep.outside',
  'nurbs.ui.trim_solid.first', 'nurbs.ui.trim_solid.second', 'nurbs.ui.trim_solid.opt.keep', 'nurbs.ui.trim_solid.opt.tol', ...['done', 'kept', 'dropped'].flatMap((k) => ['inside', 'outside'].map((x) => `nurbs.ui.trim_solid.${k}_${x}`))];
ok(used.every((k) => typeof words[k] === 'string' && words['@context'][k]), 'en.json has every new word and its note', used.filter((k) => !words[k] || !words['@context'][k]).join(' '));

console.log('modelcraft trim by a solid: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
