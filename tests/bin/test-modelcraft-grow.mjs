#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-grow.mjs — ModelCraft's Grow (dev/grow/): plants from a seed (same triangles again, closed forks), blades
 * on a surface, the grown object in the model (file round trip, undo, to a mesh).
 *   node bin/test-modelcraft-grow.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const section = (s) => console.log('\n== ' + s);

const I18N = await import(path.join(APP, 'i18n.js'));
I18N.init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await import(path.join(APP, 'model.js'));
const E = await import(path.join(APP, 'mesh/mod-eval.js'));
const B = await import(path.join(APP, 'grow/branching.js'));
const G = await import(path.join(APP, 'grow/blades.js'));
const { growMesh, cleanGrow } = await import(path.join(APP, 'grow/grow-mesh.js'));
const { Mesh } = await import(path.join(APP, 'mesh.js'));

/** Edges of the wood (paint 0) not shared by exactly two faces running opposite ways. */
function openEdges(r) {
  const E = new Map();
  let c = 0;
  for (let i = 0; i < r.nf; i++) {
    const n = r.fc[i];
    if (r.fm[i] === 0) for (let q = 0; q < n; q++) { const k = r.fi[c + q] + '>' + r.fi[c + ((q + 1) % n)]; E.set(k, (E.get(k) || 0) + 1); }
    c += n;
  }
  let bad = 0;
  for (const [k, v] of E) { const [a, b] = k.split('>'); if (v !== 1 || E.get(b + '>' + a) !== 1) bad++; }
  return bad;
}

section('plants');
for (const preset of B.PRESETS) {
  const a = B.growPlant(B.newPlant(preset, 7)), b = B.growPlant(B.newPlant(preset, 7)), c = B.growPlant(B.newPlant(preset, 8));
  ok(a.triangles === b.triangles && a.p.every((v, i) => v === b.p[i]), preset + ': seed 7 twice gives the same plant (' + a.triangles + ' triangles)');
  ok(c.triangles !== a.triangles || c.p.some((v, i) => v !== a.p[i]), preset + ': seed 8 is another one (' + c.triangles + ')');
  let open = 0;
  for (let s = 1; s <= 12; s++) open += openEdges(B.growPlant(B.newPlant(preset, s)));
  ok(open === 0, preset + ': the wood is closed, forks and all (12 seeds), bad edges ' + open);
  const m = Mesh.fromArrays(a);
  ok(m.faceCount === a.nf && m.nv === a.nv, preset + ': the mesh takes every face as made');
  ok(a.p.every(Number.isFinite), preset + ': finite');
}
{
  const at = (more) => B.growPlant({ ...B.newPlant('broadleaf', 7), ...more });
  const base = at({});
  ok(base.branches > 10 && base.leaves > 200, 'broadleaf has branches and leaves: ' + base.branches + ', ' + base.leaves);
  for (const k of ['angle', 'droop']) ok(at({ [k]: k === 'angle' ? 80 : 0.9 }).p.some((v, i) => v !== base.p[i]), 'the ' + k + ' setting changes the shape');
  ok(openEdges(at({ angle: 10, droop: 1, levels: 4, branches: 8, leaves: 0 })) === 0 && openEdges(at({ angle: 110, radius: 1, height: 0.5 })) === 0, 'closed at the limits');
  const pts = [[0, 0, 0], [0, 0, 1], [1, 0, 1.5], [2, 0, 1.5]];
  const v = B.growPlant({ ...B.newPlant('vine', 3), path: pts, leaves: 0, branches: 0 });
  let far = 0;
  for (let i = 0; i < v.nv; i += 1) far = Math.max(far, v.p[i * 3]);
  ok(far > 1.9, 'a vine follows its curve to the end: ' + far.toFixed(2));
  ok(B.cleanPlant({ kind: 'plant', preset: 'x' }) === null && B.cleanPlant({ kind: 'plant', preset: 'shrub', seed: NaN, levels: 99, path: 'no' }).levels === 4, 'a file is checked');
}

section('blades');
const square = [0, 0, 0, 10, 0, 0, 10, 10, 0, 0, 0, 0, 10, 10, 0, 0, 10, 0];
{
  const r = G.newBlades('lawn', 5, square), a = G.growBlades(r), b = G.growBlades(r);
  ok(a.blades === 15000 && a.triangles === 150000 && Math.abs(a.area - 100) < 1e-9, '10 x 10 m, medium: 15000 blades, 150000 triangles');
  ok(a.p.every((v, i) => v === b.p[i]), 'the same seed, the same grass');
  let zlo = Infinity, zhi = -Infinity;
  for (let i = 2; i < a.p.length; i += 3) { zlo = Math.min(zlo, a.p[i]); zhi = Math.max(zhi, a.p[i]); }
  ok(zlo > -1e-9 && zhi > 0.08 && zhi < 0.2, 'rooted on the face and standing up: ' + zlo.toFixed(3) + ' … ' + zhi.toFixed(3));
  const flipped = [0, 0, 0, 10, 10, 0, 10, 0, 0];
  ok(G.growBlades(G.newBlades('lawn', 5, flipped)).p.every((v, i) => i % 3 !== 2 || v > -1e-9), 'a face drawn facing down grows upward');
  ok(G.growBlades({ ...r, density: 5000 }).blades === G.LIMITS.blades, 'the limit holds');
  ok(G.cleanBlades({ kind: 'blades', tris: [1, 2, NaN, 0, 0, 0, 0, 0, 0] }) === null && G.cleanBlades({ kind: 'blades', tris: [] }) === null, 'a file is checked');
}

section('the model');
{
  const model = new M.Model();
  const ev = new E.ModEval(model, {});
  M.setMeshHooks({ clean: E.cleanMods, cleanLattice: E.cleanLattice, cleanCurve: E.cleanCurve, cleanSoft: E.cleanSoft, cleanGrow: E.cleanGrow, shown: (d) => ev.shown(d), rendered: (d) => ev.rendered(d) });
  const iid = model.change('grow', (m) => { const d = m.newMeshDef(new Mesh(), 'Tree'); d.grow = B.newPlant('broadleaf', 7); return m.place(m.root, d.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); });
  const def = model.def(model.root.insts.get(iid).def);
  const faces = def.shown.faceCount;
  ok(faces > 500 && def.mesh.faceCount === 0, 'the object shows what its recipe grows; the file holds the recipe: ' + faces);
  const text = model.snapshot(), again = new M.Model();
  again.load(JSON.parse(text));
  const d2 = [...again.defs.values()].find((d) => d.mesh);
  ok(d2.grow?.seed === 7 && d2.shown.faceCount === faces && text.length < 4000, 'saved and reopened, ' + text.length + ' bytes');
  model.change('seed', (m) => { m.def(def.id).grow = { ...def.grow, seed: 8 }; }, [def.id]);
  ok(model.def(def.id).shown.faceCount !== faces, 'another seed');
  model.undo();
  ok(model.def(def.id).grow.seed === 7 && model.def(def.id).shown.faceCount === faces, 'undo');
  ok(cleanGrow({ kind: 'x' }) === null && growMesh(G.newBlades('reeds', 1, square)).mesh.faceCount > 0, 'vetting');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
