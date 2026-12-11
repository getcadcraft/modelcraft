#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-report.mjs — ModelCraft's Model report figures (0.14 MW.283, modelcraft/dev/model-report.js, DOM-free):
 * area, volume and counts by tag, material and component; hidden things; the selection; scale (uniform and not); open shapes; the CSV.
 *   node bin/test-modelcraft-report.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

const M = await import(path.join(APP, 'model.js'));
const R = await import(path.join(APP, 'model-report.js'));
const V = await import(path.join(APP, 'vec.js'));

/** A box lo..hi as a group at the root (2 x 3 x 4 = area 52, volume 24). */
const box = (m, lo, hi, kind = 'group', paint = null) => {
  M.addPolygon(m.root, [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], lo[2]]], [0, 0, 1]);
  M.pushPull(m.root, [...m.root.faces.keys()].at(-1), hi[2] - lo[2]);
  if (paint) for (const f of m.root.faces.values()) f.color = paint;
  return m.makeGroup(m.root, [...m.root.faces.keys()].map((f) => ({ t: 'f', id: f })), kind);
};
const label = (c) => (c ? String(c) : 'Default');

const m = new M.Model();
m.tags.push({ name: 'Walls' }, { name: 'Floors' }, { name: 'Empty' });
const a = m.change('a', (mm) => box(mm, [0, 0, 0], [2, 3, 4], 'component', 'mat:brick'));
const defA = m.root.insts.get(a).def;
const b = m.change('b', (mm) => box(mm, [10, 0, 0], [11, 1, 1], 'group', '#ff0000'));
m.change('tag', (mm) => { mm.root.insts.get(a).tag = 'Walls'; mm.root.insts.get(b).tag = 'Floors'; });
// a second copy of the component, scaled by 2 about the origin of its placement, and a copy with a tag of its own
const c = m.change('copy', (mm) => mm.place(mm.root, defA, V.mmul(V.translation([20, 0, 0]), V.scaling(2))));
const cs = [...m.root.insts.keys()];
ok(cs.length === 3, 'three placements');

let r = R.buildReport(m, { by: 'tag', label });
const row = (k) => r.rows.find((x) => x.key === k);
ok(near(row('Walls').area, 52) && near(row('Walls').volume, 24) && row('Walls').components === 1 && row('Walls').groups === 0, 'tag Walls: area 52, volume 24, one component', JSON.stringify(row('Walls')));
ok(near(row('Floors').area, 6) && near(row('Floors').volume, 1) && row('Floors').groups === 1, 'tag Floors: a 1 m cube', JSON.stringify(row('Floors')));
ok(near(row('').area, 52 * 4) && near(row('').volume, 24 * 8) && row('').components === 1, 'untagged: the copy at scale 2 has 4x the area and 8x the volume', JSON.stringify(row('')));
ok(row('Empty') && row('Empty').area === 0 && row('Empty').groups === 0, 'a tag with nothing on it still has its line');
ok(r.rows.at(-1).key === '' && r.rows[0].key === 'Walls', 'tags in the tag list order, untagged last');
ok(near(r.totals.area, 52 + 6 + 208) && near(r.totals.volume, 24 + 1 + 192) && r.totals.solids === 3 && r.totals.open === 0, 'totals add up', JSON.stringify(r.totals));

r = R.buildReport(m, { by: 'material', label });
const mat = (k) => r.rows.find((x) => x.key === k);
ok(near(mat('mat:brick').area, 52 + 208) && near(mat('mat:brick').volume, 24 + 192) && mat('mat:brick').solids === 2, 'material: the brick on both copies', JSON.stringify(mat('mat:brick')));
ok(near(mat('#ff0000').area, 6) && near(mat('#ff0000').volume, 1), 'material: a color is a line too');
ok(near(r.rows.reduce((s, x) => s + x.area, 0), r.totals.area) && near(r.rows.reduce((s, x) => s + x.volume, 0), r.totals.volume), 'material lines add up to the totals');
ok(r.rows[0].key === 'mat:brick', 'biggest area first');

r = R.buildReport(m, { by: 'component', label });
ok(r.rows.length === 1 && r.rows[0].copies === 2, 'component: one line, two copies', JSON.stringify(r.rows));
ok(near(r.rows[0].areaOne, 52) && near(r.rows[0].volumeOne, 24) && near(r.rows[0].area, 260) && near(r.rows[0].volume, 216), 'component: one copy and all copies', JSON.stringify(r.rows[0]));

// hidden things
m.change('hide', (mm) => { mm.root.insts.get(b).hidden = true; });
r = R.buildReport(m, { by: 'tag', label });
ok(row('Floors').groups === 0 && near(r.totals.area, 260), 'a hidden placement is left out', JSON.stringify(r.totals));
r = R.buildReport(m, { by: 'tag', hidden: 'count', label });
ok(row('Floors').groups === 1 && near(r.totals.area, 266), 'hidden counted when asked');
m.change('hide tag', (mm) => { mm.root.insts.get(b).hidden = false; mm.setTagHidden('Walls', true); });
r = R.buildReport(m, { by: 'tag', label });
ok(row('Walls').components === 0 && near(r.totals.area, 214), 'a hidden tag hides what carries it');
m.change('show tag', (mm) => mm.setTagHidden('Walls', false));

// the selection
r = R.buildReport(m, { by: 'tag', sel: [{ t: 'i', id: b }], path: [], label });
ok(near(r.totals.area, 6) && r.rows.length === 1 && r.rows[0].key === 'Floors', 'limited to the selection: only what is selected', JSON.stringify(r.totals));

// tag inherited by what is inside a tagged group; refs
const inner = m.change('inner', (mm) => { const g = box(mm, [30, 0, 0], [31, 1, 1]); const gi = mm.root.insts.get(g); delete mm.root.insts.get(g).tag; return g; });
const outerG = m.change('outer', (mm) => mm.makeGroup(mm.root, [{ t: 'i', id: inner }], 'group'));
m.change('tag outer', (mm) => { mm.root.insts.get(outerG).tag = 'Floors'; });
r = R.buildReport(m, { by: 'tag', label });
ok(row('Floors').groups === 3 && near(row('Floors').volume, 2), 'what is inside a tagged group counts under its tag', JSON.stringify(row('Floors')));
ok(row('Floors').refs.length === 2 && row('Floors').refs.every((x) => x.t === 'i'), 'a click on the line selects the tagged placements, not the ones inside', JSON.stringify(row('Floors').refs));

// not closed, a loose face, a skew
const m2 = new M.Model();
M.addPolygon(m2.root, [[0, 0, 0], [2, 0, 0], [2, 3, 0], [0, 3, 0]], [0, 0, 1]);
let r2 = R.buildReport(m2, { by: 'tag', label });
ok(near(r2.totals.area, 6) && r2.totals.loose === 1 && r2.totals.open === 0 && r2.totals.solids === 0, 'a loose face has area, no volume, and is not a shape', JSON.stringify(r2.totals));
const g = m2.change('g', (mm) => mm.makeGroup(mm.root, [...mm.root.faces.keys()].map((f) => ({ t: 'f', id: f })), 'group'));
r2 = R.buildReport(m2, { by: 'tag', label });
ok(r2.totals.open === 1 && r2.totals.solids === 0 && r2.rows[0].open === 1 && near(r2.rows[0].area, 6), 'a group that is not closed is counted as open, with no volume', JSON.stringify(r2.totals));
m2.change('skew', (mm) => { mm.root.insts.get(g).m = [1, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; });
r2 = R.buildReport(m2, { by: 'tag', label });
ok(near(r2.totals.area, 18), 'a non-uniform scale: 2 x 3 face stretched 3x in y has area 18', JSON.stringify(r2.totals));
const m3 = new M.Model();
const k = m3.change('k', (mm) => box(mm, [0, 0, 0], [2, 3, 4]));
m3.change('stretch', (mm) => { mm.root.insts.get(k).m = [1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1]; });
const r3 = R.buildReport(m3, { by: 'material', label });
ok(near(r3.totals.area, 2 * (2 * 6 + 2 * 12 + 6 * 12)) && near(r3.totals.volume, 24 * 6), 'a box stretched 1 x 2 x 3: area and volume are right', JSON.stringify(r3.totals));
ok(r3.rows.length === 1 && r3.rows[0].key === '' && r3.rows[0].name === 'Default', 'unpainted faces are one line, Default');

// the CSV
const tr = (k) => k;
const csv = R.reportCsv(R.buildReport(m, { by: 'tag', label }), { tr, area: (v) => v.toFixed(2), volume: (v) => v.toFixed(2) });
const lines = csv.trim().split('\r\n');
ok(lines[0].split(',').length === 6 && lines[0].startsWith('mrep.col.tag,'), 'CSV: a head row');
ok(lines.at(-1).startsWith('mrep.total,'), 'CSV: totals at the foot');
ok(R.reportCsv({ by: 'tag', rows: [{ key: '=1', name: '=cmd', area: 1, volume: 0, solids: 0, groups: 0, components: 0, open: 0 }], totals: { area: 1, volume: 0, solids: 0, groups: 0, components: 0, open: 0 } }, { tr, area: String, volume: String }).includes("'=cmd"), 'CSV: a name that looks like a formula is quoted');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
