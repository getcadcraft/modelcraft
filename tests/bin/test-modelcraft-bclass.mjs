#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-bclass.mjs — a building class and a status on groups and components, written to IFC (0.14 MW.313, modelcraft/dev/building-class.js,
 * model.js, io.js exportIFCReport). Every IFC file is read back with the suite's own IFC reader (ifc/model.js) and checked against the IFC4 schema
 * (ifc/conform.js): the element each class becomes, the status in its property set, the measured quantities (and the ones left out when the shape
 * does not make them plain), a folder of classed groups, an unclassed model as before, the file keys cleaned on load, undo, copies.
 *   node bin/test-modelcraft-bclass.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

const M = await import(path.join(APP, 'model.js'));
const V = await import(path.join(APP, 'vec.js'));
const IO = await import(path.join(APP, 'io.js'));
const B = await import(path.join(APP, 'building-class.js'));
const { IfcFile } = await import(path.join(APP, 'ifc/model.js'));
const { conform } = await import(path.join(APP, 'ifc/conform.js'));

/** A box lo..hi as a group (or component) at the root, optionally placed by matrix m afterwards; returns the placement id. */
function box(model, lo, hi, kind = 'group', m = null, name = '') {
  return model.change('box', (mm) => {
    const d = mm.root, f0 = new Set(d.faces.keys()), i0 = new Set(d.insts.keys());
    M.addPolygon(d, [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], lo[2]]], [0, 0, 1]);
    M.pushPull(d, [...d.faces.keys()].find((k) => !f0.has(k)), hi[2] - lo[2]);
    const fs = [...d.faces.keys()].filter((k) => !f0.has(k));
    mm.makeGroup(d, fs.map((id) => ({ t: 'f', id })), kind);
    const id = [...d.insts.keys()].find((k) => !i0.has(k));
    if (m) d.insts.get(id).m = V.mmul(m, d.insts.get(id).m);
    if (name) d.insts.get(id).name = name;
    return id;
  });
}
const text = (r) => new TextEncoder().encode(r.text);
const read = (r) => IfcFile.open(text(r));
/** The quantities of an element: {name: value} through its IfcRelDefinesByProperties. */
function quantities(f, el) {
  const out = {};
  for (const rel of f.ofType('IFCRELDEFINESBYPROPERTIES')) {
    const P = f.params(rel);
    if (!P[4] || !P[4].some?.((x) => x.ref === el)) continue;
    const set = P[5].ref;
    if (f.type(set) !== 'IFCELEMENTQUANTITY') continue;
    for (const q of f.params(set)[5]) out[f.params(q.ref)[0]] = f.params(q.ref)[3];
  }
  return out;
}
function statusOf(f, el) {
  for (const rel of f.ofType('IFCRELDEFINESBYPROPERTIES')) {
    const P = f.params(rel);
    if (!P[4] || !P[4].some?.((x) => x.ref === el)) continue;
    const set = P[5].ref;
    if (f.type(set) !== 'IFCPROPERTYSET') continue;
    const v = f.params(f.params(set)[4][0].ref)[2]; return { pset: f.params(set)[2], status: v && v.value !== undefined ? v.value : v };
  }
  return null;
}

// ---- the words, the cleaning ----
ok(B.CLASSES.length === 13 && B.STATUSES.join() === 'new,existing,demolish', 'thirteen classes and three statuses');
ok(B.cleanClass('wall') === 'wall' && B.cleanClass('banana') === null && B.cleanClass(5) === null && B.cleanStatus('existing') === 'existing' && B.cleanStatus('Existing') === null, 'cleanClass / cleanStatus: only the words there are');
ok(Object.keys(B.IFC).join() === B.CLASSES.join(), 'every class has its IFC element');

// ---- a model: a wall (turned 37 degrees), a slab, an L slab, a door, a column, an open group, a plain group ----
const m = new M.Model();
const wall = box(m, [0, 0, 0], [4, 0.2, 3], 'group', V.rotation([0, 0, 1], 37 * Math.PI / 180, [0, 0, 0]), 'North wall');
const slab = box(m, [10, 0, 0], [14, 5, 0.25], 'component', null, 'Floor');
const door = box(m, [20, 0, 0], [20.9, 0.1, 2.1], 'group', null, 'Front door');
const col = box(m, [30, 0, 0], [30.3, 0.3, 3], 'group', null, 'Column');
const plain = box(m, [40, 0, 0], [41, 1, 1], 'group', null, 'Box');
const tilt = box(m, [50, 0, 0], [54, 0.2, 3], 'group', V.rotation([1, 0, 0], 10 * Math.PI / 180, [50, 0, 0]), 'Leaning wall');
// an L shaped slab: 4 x 4 minus 2 x 2
const L = m.change('L', (mm) => {
  const d = mm.root, f0 = new Set(d.faces.keys()), i0 = new Set(d.insts.keys());
  M.addPolygon(d, [[60, 0, 0], [64, 0, 0], [64, 2, 0], [62, 2, 0], [62, 4, 0], [60, 4, 0]], [0, 0, 1]);
  M.pushPull(d, [...d.faces.keys()].find((k) => !f0.has(k)), 0.2);
  const fs = [...d.faces.keys()].filter((k) => !f0.has(k));
  mm.makeGroup(d, fs.map((id) => ({ t: 'f', id })), 'group');
  const id = [...d.insts.keys()].find((k) => !i0.has(k));
  d.insts.get(id).name = 'L slab';
  return id;
});
// an open group: one loose face
const open = m.change('open', (mm) => {
  const d = mm.root, f0 = new Set(d.faces.keys()), i0 = new Set(d.insts.keys());
  M.addPolygon(d, [[70, 0, 0], [72, 0, 0], [72, 3, 0], [70, 3, 0]], [0, 0, 1]);
  const fs = [...d.faces.keys()].filter((k) => !f0.has(k));
  mm.makeGroup(d, fs.map((id) => ({ t: 'f', id })), 'group');
  const id = [...d.insts.keys()].find((k) => !i0.has(k));
  d.insts.get(id).name = 'Cladding';
  return id;
});

// before any class: every top-level group is the generic element it was, and nothing else is added
let r0 = IO.exportIFCReport(m, { name: 'test' });
ok(r0.report.elements === 0 && r0.report.plain === 8, 'no class: eight generic elements, none classed', JSON.stringify(r0.report));
ok(!/IFCPROPERTYSET|IFCELEMENTQUANTITY|IFCWALL|IFCSLAB/.test(r0.text), 'and no property sets, quantity sets or classed elements in the file');
ok(IO.exportIFC(m, { name: 'test' }) === r0.text, 'exportIFC still returns the same text');

// set classes and statuses, many at once, one undo step
const was = m.undoStack.length;
m.change('class', (mm) => B.setBuildingClass(mm.root, [wall], { cls: 'wall', status: 'existing' }));
m.change('class many', (mm) => { B.setBuildingClass(mm.root, [slab, L], { cls: 'slab' }); B.setBuildingClass(mm.root, [slab, L, wall], { status: 'new' }); B.setBuildingClass(mm.root, [wall], { status: 'existing' }); });
m.change('rest', (mm) => { B.setBuildingClass(mm.root, [door], { cls: 'door', status: 'demolish' }); B.setBuildingClass(mm.root, [col], { cls: 'column' }); B.setBuildingClass(mm.root, [tilt], { cls: 'wall' }); B.setBuildingClass(mm.root, [open], { cls: 'covering' }); });
ok(m.undoStack.length === was + 3, 'each change is one undo step');
ok(m.root.insts.get(wall).ifcClass === 'wall' && m.root.insts.get(wall).ifcStatus === 'existing' && m.root.insts.get(slab).ifcStatus === 'new' && m.root.insts.get(L).ifcClass === 'slab', 'class and status are on the placements');
ok(B.countsByClass(m).get('wall') === 2 && B.countsByClass(m).get('slab') === 2 && B.countsByClass(m).get('door') === 1 && !B.countsByClass(m).has('furniture'), 'countsByClass');

const r = IO.exportIFCReport(m, { name: 'test' });
const c = conform(text(r));
ok(c.ok, 'the IFC4 schema check passes (' + c.lines + ' lines)', JSON.stringify(c.errors.slice(0, 3)));
const f = read(r);
ok(f.ofType('IFCWALL').length === 2 && f.ofType('IFCSLAB').length === 2 && f.ofType('IFCDOOR').length === 1 && f.ofType('IFCCOLUMN').length === 1 && f.ofType('IFCCOVERING').length === 1 && f.ofType('IFCBUILDINGELEMENTPROXY').length === 1, 'each object is written as its class: 2 walls, 2 slabs, a door, a column, a covering, one generic element', JSON.stringify(f.typesPresent ? Object.fromEntries([...f.typesPresent()].filter(([k]) => /^IFC(WALL|SLAB|DOOR|COLUMN|COVERING|BUILDINGELEMENTPROXY)$/.test(k))) : ''));
ok(r.report.elements === 7 && r.report.byClass.wall === 2 && r.report.byClass.slab === 2 && r.report.plain === 1, 'the report counts them per class', JSON.stringify(r.report));
const named = (up, nm) => f.ofType(up).find((id) => f.params(id)[2] === nm);
// status in the common property set
const w = named('IFCWALL', 'North wall'), d = named('IFCDOOR', 'Front door');
ok(JSON.stringify(statusOf(f, w)) === '{"pset":"Pset_WallCommon","status":"EXISTING"}', 'the wall carries Status EXISTING in Pset_WallCommon', JSON.stringify(statusOf(f, w)));
ok(statusOf(f, d)?.status === 'DEMOLISH' && statusOf(f, d)?.pset === 'Pset_DoorCommon', 'the door carries DEMOLISH');
ok(statusOf(f, named('IFCCOLUMN', 'Column')) === null, 'no status set, no property set');
// quantities
const qw = quantities(f, w);
ok(near(qw.Length, 4) && near(qw.Thickness, 0.2) && near(qw.Height, 3) && near(qw.NetVolume, 2.4) && near(qw.GrossSurfaceArea, 2 * (0.8 + 12 + 0.6)), 'a wall turned 37 degrees: length 4, thickness 0.2, height 3, volume 2.4, area 26.8', JSON.stringify(qw));
const qs = quantities(f, named('IFCSLAB', 'Floor'));
ok(near(qs.Length, 5) && near(qs.Thickness, 0.25) && qs.Height === undefined && near(qs.NetVolume, 5), 'a slab: length, thickness and volume; no height', JSON.stringify(qs));
const ql = quantities(f, named('IFCSLAB', 'L slab'));
ok(near(ql.NetVolume, 12 * 0.2) && ql.GrossSurfaceArea > 0 && ql.Length === undefined && ql.Thickness === undefined, 'an L shaped slab: volume and area, no length or thickness (the shape does not make them plain)', JSON.stringify(ql));
const qd = quantities(f, d);
ok(near(qd.Height, 2.1) && near(qd.Length, 0.9) && near(qd.Thickness, 0.1), 'a door: height, width (as Length) and thickness', JSON.stringify(qd));
const doorP = f.params(d);
ok(near(doorP[8], 2.1) && near(doorP[9], 0.9), 'and the door\'s overall height and width', JSON.stringify(doorP.slice(7, 10)));
const qc = quantities(f, named('IFCCOLUMN', 'Column'));
ok(near(qc.Height, 3) && qc.Length === undefined && near(qc.NetVolume, 0.27), 'a column: height and volume', JSON.stringify(qc));
const qt = quantities(f, named('IFCWALL', 'Leaning wall'));
ok(qt.Length === undefined && qt.Height === undefined && qt.Thickness === undefined && near(qt.NetVolume, 4 * 0.2 * 3) , 'a wall leaning 10 degrees: volume and area only, no length, height or thickness', JSON.stringify(qt));
const qo = quantities(f, named('IFCCOVERING', 'Cladding'));
ok(near(qo.GrossSurfaceArea, 6) && qo.NetVolume === undefined, 'a shape that is not closed: area, and no volume', JSON.stringify(qo));
// the generic element is untouched
ok(f.params(named('IFCBUILDINGELEMENTPROXY', 'Box')).length === 9, 'the unclassed group is still the generic element');
// on its storey
const storeyOf = (el) => { for (const rel of f.ofType('IFCRELCONTAINEDINSPATIALSTRUCTURE')) if (f.params(rel)[4].some((x) => x.ref === el)) return f.params(rel)[5].ref; return null; };
ok(storeyOf(w) && storeyOf(w) === storeyOf(d), 'every element sits in a storey');

// ---- storeys: an element goes to the storey its lowest point is in ----
m.change('storeys', (mm) => { mm.storeys = [{ name: 'Ground', elevation: 0 }, { name: 'First', elevation: 3 }]; });
const up = box(m, [80, 0, 3.2], [84, 0.2, 6], 'group', null, 'Upper wall');
m.change('class up', (mm) => B.setBuildingClass(mm.root, [up], { cls: 'wall', status: 'new' }));
const f2 = read(IO.exportIFCReport(m, { name: 'test' }));
const upEl = f2.ofType('IFCWALL').find((id) => f2.params(id)[2] === 'Upper wall');
let st = null; for (const rel of f2.ofType('IFCRELCONTAINEDINSPATIALSTRUCTURE')) if (f2.params(rel)[4].some((x) => x.ref === upEl)) st = f2.params(f2.params(rel)[5].ref)[2];
ok(st === 'First', 'a wall above 3 m is on the First storey', String(st));

// ---- a folder of classed groups is exported as its groups ----
const m3 = new M.Model();
const a = box(m3, [0, 0, 0], [3, 0.2, 2.5], 'group', null, 'Wall A'), b = box(m3, [0, 3, 0], [3, 3.2, 2.5], 'group', null, 'Wall B');
const folder = m3.change('folder', (mm) => mm.makeGroup(mm.root, [{ t: 'i', id: a }, { t: 'i', id: b }], 'group', 'Building'));
const fin = m3.root.insts.get(folder), fd = m3.def(fin.def);
m3.change('class', (mm) => B.setBuildingClass(fd, [...fd.insts.keys()], { cls: 'wall', status: 'new' }));
const r3 = IO.exportIFCReport(m3, { name: 'folder' });
const f3 = read(r3);
ok(conform(text(r3)).ok && f3.ofType('IFCWALL').length === 2 && f3.ofType('IFCBUILDINGELEMENTPROXY').length === 0, 'a group that holds only classed groups is a folder: its two walls are the elements', JSON.stringify(r3.report));
const m3b = new M.Model();
const a2 = box(m3b, [0, 0, 0], [3, 0.2, 2.5], 'group', null, 'Wall A');
const folder2 = m3b.change('folder', (mm) => mm.makeGroup(mm.root, [{ t: 'i', id: a2 }], 'group', 'Building'));
ok(read(IO.exportIFCReport(m3b, { name: 'x' })).ofType('IFCBUILDINGELEMENTPROXY').length === 1, 'without any class below, the folder is one generic element as before');

// ---- the file: saved, cleaned on load, older files unchanged ----
const j = JSON.parse(JSON.stringify(m.toJSON()));
const m4 = new M.Model(); m4.load(j);
ok(m4.root.insts.get(wall).ifcClass === 'wall' && m4.root.insts.get(wall).ifcStatus === 'existing' && m4.root.insts.get(door).ifcStatus === 'demolish', 'saved and reopened: class and status are on the placements');
ok(!('ifcClass' in m4.root.insts.get(plain)) && !('ifcStatus' in m4.root.insts.get(plain)), 'and a placement with neither has neither');
const jj = JSON.parse(JSON.stringify(j));
const k = jj.defs ? jj : jj;
const rootInsts = (jj.root || jj).insts || (jj.defs && jj.defs.find((x) => x.kind === 'root')?.insts);
if (rootInsts) { rootInsts[0].ifcClass = 'banana'; rootInsts[0].ifcStatus = 'maybe'; rootInsts[1].ifcClass = { x: 1 }; rootInsts[2].ifcClass = 'beam'; rootInsts[2].ifcStatus = 'existing'; }
const m5 = new M.Model(); m5.load(jj);
const i0 = [...m5.root.insts.values()];
ok(rootInsts && !('ifcClass' in i0[0]) && !('ifcStatus' in i0[0]) && !('ifcClass' in i0[1]) && i0[2].ifcClass === 'beam' && i0[2].ifcStatus === 'existing', 'untrusted file data is cleaned: a wrong class or status is dropped, a right one kept', JSON.stringify(i0.slice(0, 3).map((x) => [x.ifcClass, x.ifcStatus])));
const old = JSON.parse(JSON.stringify(new M.Model().toJSON()));
ok(!JSON.stringify(old).includes('ifcClass'), 'a model with no class writes no new key (older builds open it as it is)');
const m6 = new M.Model(); m6.load(JSON.parse(JSON.stringify(m3b.toJSON())));
ok(!JSON.stringify(m3b.toJSON()).includes('ifcClass') && m6.root.insts.size === 1, 'an older file opens unchanged');

// ---- undo, copies ----
const m7 = new M.Model();
const g7 = box(m7, [0, 0, 0], [1, 1, 1], 'group', null, 'One');
m7.change('class', (mm) => B.setBuildingClass(mm.root, [g7], { cls: 'beam', status: 'existing' }));
m7.undo();
ok(!('ifcClass' in m7.root.insts.get([...m7.root.insts.keys()][0])), 'undo takes the class away');
m7.redo();
ok(m7.root.insts.get([...m7.root.insts.keys()][0]).ifcClass === 'beam', 'redo brings it back');
const cp = m7.change('copy', (mm) => M.copySel(mm.root, [{ t: 'i', id: [...mm.root.insts.keys()][0] }]));
const copied = [...m7.root.insts.values()];
ok(copied.length === 2 && copied.every((x) => x.ifcClass === 'beam' && x.ifcStatus === 'existing'), 'a copy of the placement keeps its class and status');
ok(B.setBuildingClass(m7.root, [999], { cls: 'wall' }) === 0, 'a placement that is not there is skipped');
m7.change('clear', (mm) => B.setBuildingClass(mm.root, [...mm.root.insts.keys()], { cls: null, status: null }));
ok([...m7.root.insts.values()].every((x) => !x.ifcClass && !x.ifcStatus), 'null clears both');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
