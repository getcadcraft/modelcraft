#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-decimate-closed.mjs: Decimate, by share and by triangle count, leaves a closed mesh closed, with two faces at every
 * edge, also one that ends in a point where several corners lie in one place. Without a browser.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.MC_APP || path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const MD = await load('mesh/modifiers.js'), PR = await load('mesh/primitives.js'), { Mesh } = await load('mesh.js');

let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (got === '' ? '' : ' - ' + got)); } };
const run = (mesh, type, params, info = {}) => MD.applyMod(mesh, MD.cleanMods([{ ...MD.newMod(type), params: { ...MD.newMod(type).params, ...params } }])[0], { notes: [], info });
/** How many sides have no face across, and how many are used twice the same way. */
const state = (m) => {
  const seen = new Set();
  let open = 0, twice = 0;
  for (let h = 0; h < m.nh; h++) {
    if (m.heDead(h)) continue;
    if (m.hTw[h] < 0) open++;
    const k = m.hV[h] + '>' + m.head(h);
    if (seen.has(k)) twice++;
    seen.add(k);
  }
  return { open, twice, faces: m.faceCount, volume: m.info().volume };
};

const SHAPES = {
  'a ring': () => PR.makePrimitive('torus', { major: 16, minor: 8 }),
  'a fine ring': () => run(PR.makePrimitive('torus', { major: 16, minor: 8 }), 'subsurf', { levels: 1 }),
  'a ball': () => PR.makePrimitive('uvsphere', { segments: 20, rings: 10 }),
  'a can': () => PR.makePrimitive('cylinder', { verts: 24 }),
  'a thin plate': () => run(PR.makePrimitive('grid', { x: 4, y: 4 }), 'solidify', { thickness: 0.05, offset: 0, rim: true }),
  'a plate with a rim': () => run(PR.makePrimitive('plane'), 'solidify', { thickness: 0.2, offset: 0, rim: true }),
  'a ring with rounded edges, which has faces of no area': () => run(PR.makePrimitive('torus', { major: 16, minor: 8 }), 'bevel', { width: 0.1, segments: 3, angle: 10 }),
  'a cone that tapers to a point': () => run(run(PR.makePrimitive('cone', { verts: 12 }), 'deform', { kind: 'taper', axis: 'x', factor: 0 }), 'subsurf', { levels: 1 }),
  'a can that tapers to a point': () => run(run(PR.makePrimitive('cylinder', { verts: 12 }), 'deform', { kind: 'taper', axis: 'z', factor: 0 }), 'subsurf', { levels: 1 }),
};
for (const [what, make] of Object.entries(SHAPES)) {
  const mesh = make(), was = state(mesh);
  ok(!was.open && !was.twice, what + ' is closed to start with', JSON.stringify(was));
  for (const params of [...[0.5, 0.2, 0.1, 0.05, 0.02].map((ratio) => ({ mode: 'share', ratio })), ...[200, 100, 40, 12].map((count) => ({ mode: 'count', count }))]) {
    const info = {}, how = params.mode === 'share' ? params.ratio * 100 + ' %' : params.count + ' triangles';
    let now;
    try { now = state(run(mesh, 'decimate', params, info)); } catch (e) { ok(false, `${what}, Decimate to ${how}`, e.message); continue; }
    ok(!now.open && !now.twice, `${what}, Decimate to ${how}: closed, two faces at every edge`, JSON.stringify(now));
    if (now.faces > 400) ok(Math.abs(now.volume / was.volume - 1) < 0.1, `${what}, Decimate to ${how}: about the same volume`, now.volume + ' of ' + was.volume);
    if (params.mode === 'share') ok(now.faces <= Math.max(info.decimate.asked + 2, 16), `${what}, Decimate to ${how}: as few triangles as asked for`, now.faces + ' of ' + info.decimate.asked);
  }
}

// a drawn outline with extra corners in its straight sides, extruded and turned: triangles hardly wider than a line, which rounding turns over
{
  const bad = { open: 0, stopped: 0 }, L = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]];
  let runs = 0;
  for (const extra of [1, 2, 4]) for (let deg = 0; deg < 90; deg += 9) {
    const t = (deg * Math.PI) / 180, n = L.length * (extra + 1);
    const p = L.flatMap(([x, y], i) => Array.from({ length: extra + 1 }, (_, j) => { const [x2, y2] = L[(i + 1) % L.length], k = j / (extra + 1); return [x + (x2 - x) * k, y + (y2 - y) * k]; })).map(([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]);
    const mesh = Mesh.fromLists([...p.map((q) => [...q, 0]), ...p.map((q) => [...q, 2.5])], [p.map((_, i) => n - 1 - i), p.map((_, i) => n + i), ...p.map((_, i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i])]);
    for (const params of [{ mode: 'share', ratio: 0.9 }, { mode: 'share', ratio: 0.5 }, { mode: 'count', count: 20 }]) {
      runs++;
      try { const now = state(run(mesh, 'decimate', params)); if (now.open || now.twice) bad.open++; } catch { bad.stopped++; }
    }
  }
  ok(!bad.open && !bad.stopped, `${runs} turned prisms with corners in their straight sides: closed`, JSON.stringify(bad));
}
// two faces in one plane that share four sides in line: a line past the corners between them is for one of the two only
{
  const p = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1], [0.5, 1], [1.5, 1]], quad = (a, b) => [a, b, 11 + b, 11 + a];
  const top = [[3, 10, 8, 9, 7, 0, 1, 2], [7, 9, 8, 10, 3, 4, 5, 6]], mesh = Mesh.fromLists([...p.map((q) => [...q, 0]), ...p.map((q) => [...q, 1])], [...top.map((f) => f.slice().reverse()), ...top.map((f) => f.map((v) => v + 11)), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => quad(i, (i + 1) % 8))]);
  const turn = (22 * Math.PI) / 180;
  for (let v = 0; v < mesh.nv; v++) { const [x, y, z] = mesh.pos(v); mesh.setPos(v, x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn), z); }
  for (const ratio of [0.95, 0.5]) { let now; try { now = state(run(mesh, 'decimate', { mode: 'share', ratio })); } catch (e) { now = { open: e.message }; } ok(!now.open && !now.twice, `two faces that share four sides in line, Decimate to ${ratio * 100} %`, JSON.stringify(now)); }
}
// walls that cross themselves at the corners: a face may have no proper triangles at all
for (const [width, segments, thickness] of [[0.02, 2, 0.05], [0.02, 2, 0.01], [0.1, 3, 0.02]]) {
  const mesh = run(run(PR.makePrimitive('cube'), 'bevel', { width, segments }), 'solidify', { thickness });
  for (const params of [{ mode: 'share', ratio: 0.5 }, { mode: 'share', ratio: 0.2 }, { mode: 'count', count: 60 }]) { const now = state(run(mesh, 'decimate', params)); ok(!now.open && !now.twice, `a cube with Bevel ${width} and Solidify ${thickness}, Decimate to ${params.ratio ?? params.count}`, JSON.stringify(now)); }
}
// an open mesh of parts that lie side by side is joined, as before
{
  const quad = (x) => [[x, 0, 0], [x + 1, 0, 0], [x + 1, 1, 0], [x, 1, 0]], now = state(run(run(Mesh.fromLists([...quad(0), ...quad(1)], [[0, 1, 2, 3], [4, 5, 6, 7]]), 'subsurf', { levels: 3, flat: true }), 'decimate', { mode: 'share', ratio: 0.9 }));
  ok(!now.twice && now.open === 52, 'two sheets side by side become one: open only round the outside', JSON.stringify(now));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
