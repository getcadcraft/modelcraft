#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-loopcut.mjs — DC.118, ModelCraft's Loop cut for the push/pull modeler (dev/loopcut.js + loopcut-tool.js).
 *   node bin/test-modelcraft-loopcut.mjs [--verbose]
 * A cylinder made the app's way (a circle, pulled), a box, a rim edge, several cuts, a typed share and distance, the tool with a
 * camera, one undo step, a file round trip, bands scaled (the plug rings), the refusals.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const close = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const section = (s) => console.log('\n== ' + s);

const I18N = await import(path.join(APP, 'i18n.js'));
I18N.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await import(path.join(APP, 'model.js'));
const V = await import(path.join(APP, 'vec.js'));
const L = await import(path.join(APP, 'loopcut.js'));
const { Model, addPolygon, rectPts, ngonPts, pushPull, solidInfo, tagCurve, faceNormal, transformSel } = M;
const { Camera } = await import(path.join(APP, 'camera.js'));
const { sceneOf } = await import(path.join(APP, 'infer.js'));
const { Tools } = await import(path.join(APP, 'tools.js'));
await import(path.join(APP, 'loopcut-tool.js'));

const euler = (d) => d.verts.size - d.edges.size + d.faces.size;
const sizes = (d) => [...d.faces.values()].map((f) => f.loops[0].length);
const planarOK = (d) => [...d.faces.values()].every((f) => {
  const n = faceNormal(d, f), p0 = d.verts.get(f.loops[0][0]);
  return f.loops[0].every((v) => Math.abs(V.dot(V.sub(d.verts.get(v), p0), n)) < 1e-9);
});
/** A cylinder the way the Circle tool and Push/pull make it: radius r, height h, `sides` facets, standing on z = 0. */
function cylinder(sides = 24, r = 0.5, h = 3) {
  const m = new Model(); m.units = 'm';
  m.change('cyl', (mm) => {
    const pts = ngonPts([0, 0, 0], [0, 0, 1], [1, 0, 0], r, sides);
    addPolygon(mm.root, pts, [0, 0, 1]);
    tagCurve(mm.root, pts, 'circle', true);
    const f = [...mm.root.faces].find(([, ff]) => V.dot(faceNormal(mm.root, ff), [0, 0, 1]) > 0.99);
    pushPull(mm.root, f[0], h);
  });
  return m;
}
const upright = (d) => [...d.edges].filter(([, e]) => { const a = d.verts.get(e.a), b = d.verts.get(e.b); return Math.abs(a[2] - b[2]) > 1e-6 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9; }).map(([id]) => id);
const rim = (d, z) => [...d.edges].filter(([, e]) => { const a = d.verts.get(e.a), b = d.verts.get(e.b); return Math.abs(a[2] - z) < 1e-9 && Math.abs(b[2] - z) < 1e-9; }).map(([id]) => id);

// ---------------------------------------------------------------------------
section('how the app stores a cylinder');
{
  const m = cylinder(), d = m.root;
  const sz = sizes(d).sort((a, b) => a - b);
  ok(d.faces.size === 26 && sz.filter((x) => x === 4).length === 24 && sz.filter((x) => x === 24).length === 2, `a pulled 24-sided circle is 24 four-sided side faces and two 24-sided caps (${d.faces.size} faces)`);
  ok(upright(d).length === 24 && upright(d).every((id) => d.edges.get(id).soft), 'its upright edges are soft (smooth), one per side seam');
  ok(solidInfo(d).closed, 'and it is a closed solid');
}

section('a ring around a cylinder');
{
  const m = cylinder(), d = m.root, up = upright(d)[3];
  const ring = L.ringOf(d, up);
  ok(ring.closed && ring.faces.length === 24 && ring.edges.length === 24 && new Set(ring.faces).size === 24, `the ring of an upright edge is all 24 sides, closed (${ring.faces.length} faces, ${ring.edges.length} edges)`);
  const rimRing = L.ringOf(d, rim(d, 0)[2]);
  ok(!rimRing.closed && rimRing.faces.length === 1, 'a rim edge: the ring is the one side face (the cap has 24 corners, not four)');
}

section('one cut, in the middle');
{
  const m = cylinder(), d = m.root, V0 = solidInfo(d).volume, up = upright(d)[7];
  const before = { v: d.verts.size, e: d.edges.size, f: d.faces.size }, steps0 = m.undoCount ?? null;
  const r = m.change('Loop cut', (mm) => L.loopCut(mm.root, up, { cuts: 1, t: 0.5 }));
  ok(r.verts.length === 24 && r.edges.length === 24, `24 corners and 24 new edges (${r.verts.length}, ${r.edges.length})`);
  ok(d.faces.size === before.f + 24 && sizes(d).filter((x) => x === 4).length === 48, `every side face became two (${d.faces.size} faces)`);
  const zs = r.verts.map((v) => d.verts.get(v)[2]);
  ok(zs.every((z) => close(z, 1.5)), 'every new corner is at half the height');
  ok(r.edges.every((id) => { const e = d.edges.get(id); return close(d.verts.get(e.a)[2], 1.5) && close(d.verts.get(e.b)[2], 1.5) && !e.soft; }), 'the new edges are level and hard (they show as edges)');
  const si = solidInfo(d);
  ok(si.closed && close(si.volume, V0, 1e-9) && euler(d) === 2, `still a closed solid of the same volume, Euler characteristic 2 (${si.volume.toFixed(9)} m³)`);
  ok(planarOK(d), 'every face is still flat');
  ok(upright(d).length === 48 && upright(d).every((id) => d.edges.get(id).soft), 'the upright edges stay soft in both halves');
  // undo = one step
  m.undo();
  ok(d.verts.size === before.v && d.edges.size === before.e && d.faces.size === before.f || (m.root.verts.size === before.v && m.root.faces.size === before.f), 'one undo puts the cylinder back');
}

section('where along the edge, how many');
{
  const m = cylinder(), up = upright(m.root)[0];
  const e = m.root.edges.get(up), A = m.root.verts.get(e.a), B = m.root.verts.get(e.b);
  const r = m.change('lc', (mm) => L.loopCut(mm.root, up, { cuts: 1, t: 0.25 }));
  const want = A[2] + (B[2] - A[2]) * 0.25;
  ok(r.verts.every((v) => close(m.root.verts.get(v)[2], want)), `a share of 0.25 from the edge's first end lands at z = ${want}`);
  const m3 = cylinder(), r3 = m3.change('lc', (mm) => L.loopCut(mm.root, upright(mm.root)[0], { cuts: 3 }));
  const levels = [...new Set(r3.verts.map((v) => m3.root.verts.get(v)[2].toFixed(9)))].sort();
  ok(r3.verts.length === 72 && levels.length === 3 && levels.join() === ['0.750000000', '1.500000000', '2.250000000'].join(), `3 cuts are equal parts: z = ${levels.join(', ')}`);
  ok(m3.root.faces.size === 26 + 72 && solidInfo(m3.root).closed && euler(m3.root) === 2, `and the solid stays closed (${m3.root.faces.size} faces)`);
  ok(L.fractionsFor(1).join() === '0.5' && L.fractionsFor(2).length === 2 && L.fractionsFor(500).length === L.LOOP_MAX, 'fractionsFor: the middle by default, equal parts for more, capped');
}

section('a rim edge, a box');
{
  const m = cylinder(), d = m.root, r = rim(d, 0)[5];
  const before = d.faces.size;
  m.change('lc', (mm) => L.loopCut(mm.root, r, { cuts: 1 }));
  ok(d.faces.size === before + 1 && solidInfo(d).closed && euler(d) === 2 && planarOK(d), 'cutting at a rim edge splits that one side face (the caps get a corner each) and the solid stays closed');
  const b = new Model(); b.units = 'm';
  b.change('box', (mm) => { addPolygon(mm.root, rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 4, 3), [0, 0, 1]); pushPull(mm.root, [...mm.root.faces.keys()][0], 2); });
  const e = upright(b.root)[0];
  const ring = L.ringOf(b.root, e);
  ok(ring.closed && ring.faces.length === 4, 'a box: an upright edge runs round the four walls');
  const res = b.change('lc', (mm) => L.loopCut(mm.root, e, { cuts: 2 }));
  ok(b.root.faces.size === 6 + 8 && solidInfo(b.root).closed && close(solidInfo(b.root).volume, 24) && res.edges.length === 8, `two cuts: ${b.root.faces.size} faces, volume 24 m³, 8 new edges`);
  ok(res.edges.every((id) => { const x = b.root.edges.get(id); return close(b.root.verts.get(x.a)[2], b.root.verts.get(x.b)[2]); }), 'the new edges run level round the box');
}

section('bands can be pushed, pulled and scaled (the rings of a plug)');
{
  const m = cylinder(24, 0.5, 3), d = m.root, V0 = solidInfo(d).volume;
  const r = m.change('lc', (mm) => L.loopCut(mm.root, upright(mm.root)[0], { cuts: 3 }));
  // the middle loop = the edges at z 1.5; scale about the axis by 1.2: a ring that stands out
  const mid = r.edges.filter((id) => { const e = d.edges.get(id); return close(d.verts.get(e.a)[2], 1.5); });
  ok(mid.length === 24, `the middle loop is 24 edges (${mid.length})`);
  m.change('scale', (mm) => transformSel(mm.root, mid.map((id) => ({ t: 'e', id })), V.scaling(1.2, [0, 0, 1.5])));
  const si = solidInfo(d);
  ok(si.closed && si.volume > V0 && planarOK(d) && d.faces.size === 26 + 72, `scaled out 1.2: a closed solid, bigger (${V0.toFixed(4)} to ${si.volume.toFixed(4)} m³), every face still flat, nothing folded into triangles`);
  // pushing one band face
  const m2 = cylinder(), r2 = m2.change('lc', (mm) => L.loopCut(mm.root, upright(mm.root)[0], { cuts: 1 }));
  const face = [...m2.root.faces].find(([, f]) => f.loops[0].length === 4 && f.loops[0].every((v) => { const z = m2.root.verts.get(v)[2]; return z >= 1.5 - 1e-9; }))[0];
  const pp = m2.change('pp', (mm) => pushPull(mm.root, face, 0.1));
  ok(pp.ok && solidInfo(m2.root).closed, 'a band face pushed out: a closed solid (a separate band can now be pushed or pulled)');
}

section('the refusals');
{
  const m = new Model(); m.units = 'm';
  m.change('tri', (mm) => { addPolygon(mm.root, [[0, 0, 0], [1, 0, 0], [0, 1, 0]], [0, 0, 1]); });
  const e = [...m.root.edges.keys()][0];
  let msg = '';
  try { m.change('lc', (mm) => L.loopCut(mm.root, e, {})); } catch (err) { msg = err.message; }
  ok(/four-sided/.test(msg), `an edge of a triangle: "${msg.slice(0, 60)}…"`);
  const c = cylinder(), up = upright(c.root)[0];
  for (const bad of [0, 1, -0.2, NaN, 1e-12]) {
    let m2 = '';
    try { L.loopPlan(c.root, up, { cuts: 1, t: bad }); } catch (err) { m2 = err.message; }
    ok(/corner|outside/.test(m2), `a share of ${bad} is refused`);
  }
  const before = c.root.faces.size;
  try { c.change('lc', (mm) => L.loopCut(mm.root, up, { cuts: 1, t: 2 })); } catch { /* refused */ }
  ok(c.root.faces.size === before, 'a refused cut leaves the model as it was');
  const mesh = Object.assign(Object.create(Object.getPrototypeOf(c.root)), c.root, { mesh: {} });
  let m3 = '';
  try { L.loopPlan(mesh, up, {}); } catch (err) { m3 = err.message; }
  ok(/Mesh workspace/.test(m3), 'a mesh object is sent to the Mesh workspace');
}

section('the file keeps it');
{
  const m = cylinder(); m.change('lc', (mm) => L.loopCut(mm.root, upright(mm.root)[2], { cuts: 2 }));
  const j = JSON.parse(JSON.stringify(m.toJSON()));
  const n = new Model(); n.load(j);
  ok(n.root.faces.size === m.root.faces.size && n.root.edges.size === m.root.edges.size && n.root.verts.size === m.root.verts.size && solidInfo(n.root).closed, `save and open: ${n.root.faces.size} faces, ${n.root.edges.size} edges, closed`);
}

section('the tool, with a camera');
{
  const model = new Model(); model.units = 'm';
  const cam = new Camera(); cam.setSize(1000, 800);
  let cache = null; const msgs = []; let ovl = null;
  const host = {
    model, cam, path: [], sel: [], units: 'm',
    scene() { if (!cache || cache.version !== host.model.version || cache.model !== host.model) { cache = sceneOf(host.model); cache.model = host.model; } return cache; },
    setSel(x) { host.sel = x; }, overlay(o) { ovl = o; }, tip() {}, vcb() {}, print(x) { msgs.push(x); }, changed() { cache = null; },
  };
  model.change('cyl', (mm) => {
    const pts = ngonPts([0, 0, 0], [0, 0, 1], [1, 0, 0], 0.5, 24);
    addPolygon(mm.root, pts, [0, 0, 1]); tagCurve(mm.root, pts, 'circle', true);
    pushPull(mm.root, [...mm.root.faces].find(([, f]) => V.dot(faceNormal(mm.root, f), [0, 0, 1]) > 0.99)[0], 3);
  });
  cam.eye = [0, -9, 2.5]; cam.target = [0, 0, 1.5]; cam.clip(30);
  const T = new Tools(host);
  const d = model.root;     // only for finding the edge: undo makes a new root
  // the upright edge nearest the eye (its seam faces the camera)
  const front = upright(d).sort((a, b) => d.verts.get(d.edges.get(a).a)[1] - d.verts.get(d.edges.get(b).a)[1])[0];
  const fe = d.edges.get(front), P0 = d.verts.get(fe.a), P1 = d.verts.get(fe.b);
  // soft seams are not pickable: aim at the face, a little inside the seam (towards the next facet's middle), at share x of the height
  const at = (x) => { const q = cam.project(V.add(P0, V.mul(V.sub(P1, P0), x))); return [q[0] + 2, q[1]]; };
  const lo = P0[2] < P1[2] ? fe.a : fe.b;       // where z is lowest
  const tz = (z) => (z - P0[2]) / (P1[2] - P0[2]);
  T.set('loopcut');
  ok(T.name === 'loopcut' && T.tool.constructor.name === 'LoopCutTool', 'Tools.set("loopcut") gives the Loop cut tool');
  let q = at(0.5);
  T.move({ x: q[0], y: q[1] });
  ok(ovl && ovl.lines && ovl.lines.length === 24 && ovl.hover, `hovering an upright edge previews the cut through the ring (${ovl?.lines?.length} dashed lines)`);
  ok(Math.abs(T.tool.t - 0.5) < 1e-9, 'near the middle it snaps to exactly 0.5');
  const v0 = model.version;
  q = at(0.8);
  T.move({ x: q[0], y: q[1] });
  ok(Math.abs(T.tool.t - 0.8) < 0.02, `the pointer slides the cut along the edge (share ${T.tool.t.toFixed(3)})`);
  ok(T.tool.op && T.tool.op.wheel(1) === true && T.loopCuts === 2 && ovl.lines.length === 48, 'the wheel makes it 2 cuts (48 dashed lines)');
  T.tool.op.wheel(-1);
  ok(model.version === v0, 'previewing changes nothing');
  T.down({ x: q[0], y: q[1], time: 1 }); T.up({ x: q[0], y: q[1] });
  const zWant = P0[2] + (P1[2] - P0[2]) * T.tool.t;
  ok(model.root.faces.size === 26 + 24 && solidInfo(model.root).closed, `a click cuts: ${model.root.faces.size} faces, closed`);
  ok(host.sel.length === 24 && host.sel.every((s) => s.t === 'e'), 'the 24 new edges are left selected');
  model.undo();
  ok(model.root.faces.size === 26, 'one undo step takes the whole cut back');
  // typed values
  T.set('loopcut'); q = at(0.3); T.move({ x: q[0], y: q[1] });
  ok(T.value('40%') && model.root.faces.size === 50, 'typing 40% cuts at once');
  const near = P0[2] < P1[2] ? 'lowfirst' : 'highfirst';
  void near; void lo; void tz; void zWant;
  const zs = [...new Set([...model.root.verts.values()].map((p) => +p[2].toFixed(6)))].sort((a, b) => a - b);
  ok(zs.length === 3 && close(zs[1], 1.2, 1e-6), `…at 40% from the nearer end (z = ${zs[1]}; the pointer was near the lower end, so 1.2)`);
  model.undo();
  T.set('loopcut'); q = at(0.3); T.move({ x: q[0], y: q[1] });
  ok(T.value('0.5m') && model.root.faces.size === 50, 'typing a distance cuts at once');
  const zs2 = [...new Set([...model.root.verts.values()].map((p) => +p[2].toFixed(6)))].sort((a, b) => a - b);
  ok(close(zs2[1], 0.5, 1e-6), `…that far from the nearer end (z = ${zs2[1]})`);
  model.undo();
  T.set('loopcut'); q = at(0.5); T.move({ x: q[0], y: q[1] });
  ok(T.value('3s') && model.root.faces.size === 26 + 72 && T.loopCuts === 3, 'typing 3s cuts three equal parts at once');
  model.undo();
  q = at(0.5); T.move({ x: q[0], y: q[1] });
  ok(T.value('/4') && model.root.faces.size === 26 + 72, 'typing /4 is four equal parts, three cuts');
  model.undo();
  msgs.length = 0;
  q = at(0.5); T.move({ x: q[0], y: q[1] });
  T.value('200%'); T.value('5m');
  ok(model.root.faces.size === 26 && msgs.length === 2, 'a share of 100% or more, or a distance past the edge, is refused with a message');
  T.tool.target = null; T.value('40%');
  ok(msgs.at(-1) === I18N.t('m3d.tool.loop_need'), 'a typed value with no edge under the pointer says to point at one');
  T.set('select');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
