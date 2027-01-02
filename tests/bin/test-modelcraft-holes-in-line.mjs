#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-holes-in-line.mjs: faces whose corners lie in one line, such as a wall with windows side by side. Their triangles
 * meet every piece of the outline, so the wall is a solid for the Solid tools, its STL has no cracks, and a drawing of it, plain or
 * cut, has no lines but its own. Without a browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.MC_APP || path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const M = await load('model.js'), V = await load('vec.js'), S = await load('solids.js');
const { earcut } = await load('earcut.js'), { worldFaces } = await load('io/ply.js'), { viewSvg } = await load('io/view-svg.js'), { drawingDxf } = await load('io/view-dxf.js');

let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (got === '' ? '' : ' - ' + got)); } };
/** The sides of triangles (lists of three names) that no other triangle, and no side of `outline`, runs the other way. */
const leftOver = (tris, outline = []) => {
  const open = new Map();
  const run = (a, b) => { const back = b + '>' + a, n = open.get(back); if (!n) open.set(a + '>' + b, (open.get(a + '>' + b) || 0) + 1); else if (n === 1) open.delete(back); else open.set(back, n - 1); };
  for (const t of tris) t.forEach((a, i) => run(a, t[(i + 1) % 3]));
  for (const [a, b] of outline) run(b, a);
  return open.size;
};
const threes = (list) => Array.from({ length: list.length / 3 }, (_, i) => list.slice(i * 3, i * 3 + 3));
const area = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

// ── the triangles of an outline with holes ──
/** Corners in place, outer outline first and counterclockwise, holes clockwise → checks. */
function outlined(loops, what) {
  const pts = loops.flat(), starts = [], sides = [];
  let n = 0;
  for (const l of loops) { if (n) starts.push(n); l.forEach((_, i) => sides.push([n + i, n + (i + 1) % l.length])); n += l.length; }
  const tris = threes(earcut(pts.flat(), starts)), turn = tris.reduce((s, t) => s + area(t.map((i) => pts[i])), 0) < 0 ? -1 : 1;
  const each = tris.map((t) => turn * area(t.map((i) => pts[i]))), want = loops.reduce((s, l) => s + area(l), 0);
  ok(!leftOver(tris, turn > 0 ? sides : sides.map(([a, b]) => [b, a])), what + ': the triangles meet every piece of the outline');
  ok(tris.length === n + 2 * (loops.length - 1) - 2 && each.every((a) => a > 0), what + ': as many triangles as it takes, each with an area', tris.length + ', smallest ' + Math.min(...each));
  ok(Math.abs(each.reduce((s, a) => s + a, 0) - want) < 1e-9 * want, what + ': they cover it');
}
const hole = (...r) => rect(...r).reverse();
outlined([rect(0, 0, 7, 5), hole(1, 1, 1.5, 1), hole(4, 1, 1.5, 1)], 'two windows side by side');
outlined([rect(0, 0, 7, 5), hole(1, 1, 1.5, 1), hole(4, 1, 1.5, 1), hole(1, 3, 1.5, 1), hole(4, 3, 1.5, 1)], 'four windows in two rows');
outlined([rect(0, 0, 201, 3), ...Array.from({ length: 100 }, (_, i) => hole(1 + 2 * i, 1, 1, 1))], 'a hundred windows in a row');
outlined([[[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [2, 2], [1, 2], [0, 2], [0, 1]]], 'a rectangle with corners along its sides');
outlined([[[0, 0], [4, 0], [4, 1], [3, 1], [3, 2], [2, 2], [2, 1], [1, 1], [1, 2], [0, 2]], hole(1.5, 0.25, 1, 0.5)], 'battlements with a hole');

// one turn, whichever way the outline runs: the callers rely on it
for (const l of [rect(0, 0, 3, 2), rect(0, 0, 3, 2).reverse(), [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]], [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]].reverse()]) ok(threes(earcut(l.flat())).every((t) => area(t.map((i) => l[i])) > 0), 'every triangle turns counterclockwise');

const random = (seed) => { let n = seed * 7919 + 11; return () => (n = (n * 16807) % 2147483647) / 2147483647; };
{
  // also where the outline crosses itself, which is no proper face but can be drawn or imported
  let back = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const R = random(seed), pts = Array.from({ length: 5 + Math.floor(R() * 8) }, () => [Math.floor(R() * 6), Math.floor(R() * 6)]);
    if (threes(earcut(pts.flat())).some((t) => area(t.map((i) => pts[i])) < 0)) back++;
  }
  ok(!back, 'outlines that cross themselves: every triangle turns counterclockwise too', back + ' of 3000 with one that does not');
}
{
  // walls with up to twelve windows, turned by any angle: windows lie in line but for the last digits, and some bridges run past a corner by a hair
  let open = 0, wrong = 0;
  for (let seed = 1; seed <= 12000; seed++) {
    const R = random(seed), windows = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (R() < 0.7) windows.push(hole(1 + 2 * i, 1 + 2 * j, 1, 0.5 + 0.5 * Math.floor(R() * 2)));
    const a = R() * 6, loops = [rect(0, 0, 9, 7), ...windows], pts = loops.flat().map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
    const tris = threes(earcut(pts.flat(), windows.map((_, i) => 4 + 4 * i))), want = loops.reduce((n, l) => n + area(l), 0);
    if (leftOver(tris, loops.flatMap((_, k) => [0, 1, 2, 3].map((i) => [4 * k + i, 4 * k + (i + 1) % 4])))) open++;
    if (Math.abs(tris.reduce((n, t) => n + area(t.map((i) => pts[i])), 0) - want) > 1e-9) wrong++;
  }
  ok(!open && !wrong, 'walls with windows at any angle: their triangles cover them and meet every piece of the outline', open + ' with cracks, ' + wrong + ' covered wrong, of 12,000');
}
{
  // a face that runs out to a corner and back along the same line
  const m = new M.Model(), d = m.root, ring = [[1.64, 1.52], [3.5599999999999996, 2.08], [-0.28, 0.96], [0.96, 0.28], [0, 0], [-0.28, 0.96], [3.5599999999999996, 2.08], [0.6799999999999999, 1.24], [2.88, 0.8400000000000001]];
  let got;
  try { m.change('face', () => M.fAdd(d, [ring.map(([x, y]) => M.vAdd(d, [x, y, 0]))])); got = M.faceTris(d, [...d.faces.values()][0]).length; } catch (e) { got = e.message; }
  ok(got > 0, 'a face that runs out along a line and back has triangles', got);
}

// ── faces of a mesh ──
{
  // steps of full and half height, with a corner at every unit, turned: many corners in line but for the last digits
  const { Mesh } = await load('mesh.js');
  let cracks = 0, flipped = 0;
  for (let k = 0; k < 200; k++) {
    const tops = [1, 2, 1, 3, 2].map((h, i) => 1 + (h + k * (i + 1)) % 3), a = k * 0.137, ring = tops.map((_, i) => [i, 0]).concat([[tops.length, 0]]);
    for (let i = tops.length - 1; i >= 0; i--) for (const p of [[i + 1, tops[i]], [i, tops[i]]]) if (ring.at(-1).join() !== p.join()) ring.push(p);
    const at = ring.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0]), m = Mesh.fromLists(at, [at.map((_, i) => i)]), T = m.triangulate();
    const tris = threes(Array.from(T.tri.subarray(0, T.n * 3), (h) => m.hV[h]));
    if (leftOver(tris, at.map((_, i) => [i, (i + 1) % at.length]))) cracks++;
    if (tris.some((t) => area(t.map((i) => at[i])) < -1e-12)) flipped++;
  }
  ok(!cracks && !flipped, 'turned mesh faces with corners in line: their triangles meet every piece of the outline', cracks + ' with cracks of 200');
}

// ── a plate in a 3DM file with no triangles of its own ──
{
  const { read3dm } = await load('io/3dm/index.js'), { write3dm } = await load('io/3dm/write.js'), { tessellateBrep } = await load('io/3dm/tess.js');
  /** The plate under `loops` (outer outline first, holes the other way round), h thick, as the writer takes it. */
  const plate = (loops, h) => {
    const b = { vertices: [], edges: [], surfaces: [], faces: [] }, line = (p, q) => ({ kind: 'line', dim: 2, a: p, b: q, t: [0, 1] });
    const vert = (x, y, z) => b.vertices.push({ p: [x, y, z], tol: 0 }) - 1, edge = (i, j) => b.edges.push({ curve: { kind: 'line', a: b.vertices[i].p, b: b.vertices[j].p, t: [0, 1] }, vi: [i, j], tol: 0 }) - 1;
    const face = (o, x, y, u, v, rev, list) => b.faces.push({ surface: b.surfaces.push({ kind: 'plane', o, x, y, u, v }) - 1, rev, loops: list.map((trims, k) => ({ outer: !k, trims: trims.map(([p, q, e, vertices, back]) => ({ curve: line(p, q), edge: e, vertices, rev: !!back, iso: 0, tol: 0 })) })) });
    const at = [0, h].map((z) => loops.map((l) => l.map(([x, y]) => vert(x, y, z)))), rim = at.map((s) => s.map((ids) => ids.map((v, i) => edge(v, ids[(i + 1) % ids.length])))), up = loops.map((l, k) => l.map((_, i) => edge(at[0][k][i], at[1][k][i])));
    const size = [0, 1].map((c) => [Math.min(...loops[0].map((p) => p[c])), Math.max(...loops[0].map((p) => p[c]))]);
    for (const s of [0, 1]) face([0, 0, s * h], [1, 0, 0], [0, 1, 0], ...size, !s, loops.map((l, k) => l.map((p, i) => { const j = (i + 1) % l.length; return [p, l[j], rim[s][k][i], [at[s][k][i], at[s][k][j]]]; })));
    loops.forEach((l, k) => l.forEach((p, i) => {
      const j = (i + 1) % l.length, q = l[j], long = Math.hypot(q[0] - p[0], q[1] - p[1]), [a, c, d, e] = [at[0][k][i], at[0][k][j], at[1][k][j], at[1][k][i]];
      face([...p, 0], [(q[0] - p[0]) / long, (q[1] - p[1]) / long, 0], [0, 0, 1], [0, long], [0, h], false, [[[[0, 0], [long, 0], rim[0][k][i], [a, c]], [[long, 0], [long, h], up[k][j], [c, d]], [[long, h], [0, h], rim[1][k][i], [d, e], true], [[0, h], [0, 0], up[k][i], [e, a], true]]]);
    }));
    return b;
  };
  for (const [what, loops] of [['one hole', [rect(0, 0, 70, 50), hole(10, 10, 15, 10)]], ['two holes side by side', [rect(0, 0, 70, 50), hole(10, 10, 15, 10), hole(40, 10, 15, 10)]], ['four holes in two rows', [rect(0, 0, 70, 50), hole(10, 10, 15, 10), hole(40, 10, 15, 10), hole(10, 30, 15, 10), hole(40, 30, 15, 10)]]]) {
    const r = tessellateBrep(read3dm(write3dm({ objects: [{ type: 'brep', brep: plate(loops, 5) }] })).objects[0].geom, { tol: 0.01 });
    const open = leftOver(threes(Array.from(r.indices)));
    ok(r.indices.length && !open, 'a 3DM plate with ' + what + ' opens without cracks', open + ' open sides');
  }
  let cracked = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const R = random(seed), a = R() * 6, holes = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if (R() < 0.7) holes.push(hole(10 + 20 * i, 10 + 20 * j, 10, 10));
    const turned = [rect(0, 0, 90, 50), ...holes].map((l) => l.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]));
    if (leftOver(threes(Array.from(tessellateBrep(read3dm(write3dm({ objects: [{ type: 'brep', brep: plate(turned, 5) }] })).objects[0].geom, { tol: 0.01 }).indices)))) cracked++;
  }
  ok(!cracked, '3DM plates with holes in two rows, turned, open without cracks', cracked + ' of 40');
}

// ── walls ──
const wall = (windows, { wide = 7, size = 1, turn = null } = {}) => {
  const m = new M.Model(), at = turn ? V.rotation(V.norm(turn.axis), turn.angle) : V.ident();
  let id;
  m.change('wall', () => {
    const d = m.newDef('group', 'Wall'), draw = (l) => M.addPolygon(d, l.map(([x, y]) => [x * size, y * size, 0]), [0, 0, 1]);
    draw(rect(0, 0, wide, 5));
    for (const [x, y, w = 1.5, h = 1] of windows) draw(rect(x, y, w, h));
    for (const [k, f] of [...d.faces]) if (f.loops.length === 1 && M.faceArea(d, f) < 2 * size * size) d.faces.delete(k);
    M.pushPull(d, [...d.faces.keys()][0], 0.3 * size);
    id = m.place(m.root, d.id, at);
  });
  return { m, id, at };
};
const WALLS = [
  ['two windows side by side', [[1, 1], [4, 1]]],
  ['a door beside a window of the same height', [[1, 1], [4, 1, 1, 1]]],
  ['four windows in two rows', [[1, 1], [4, 1], [1, 3], [4, 3]]],
  ['five windows in a row', [[1, 1], [3, 1], [5, 1], [7, 1], [9, 1]], { wide: 12 }],
  ['four windows, 2 cm high', [[1, 1], [4, 1], [1, 3], [4, 3]], { size: 0.004 }],
  ['four windows, turned', [[1, 1], [4, 1], [1, 3], [4, 3]], { turn: { axis: [1, 2, 3], angle: 0.7 } }],
];
for (const [what, windows, o = {}] of WALLS) {
  const { m } = wall(windows, o), tris = [];
  worldFaces(m, (c) => tris.push(c.map((x) => x.pos.map((v) => Math.round(v * 1e6)).join())), { triangles: true });
  ok(!leftOver(tris), what + ': its triangles, as an STL file gets them, leave no crack', leftOver(tris));
}
const WASM = path.join(ROOT, 'public_html/assets/vendor/manifold-3d/current/manifold.js');
if (!fs.existsSync(WASM)) console.log('note  manifold-3d has not been fetched: the solid tools are not run');
else {
  const MF = await S.manifold(() => import(pathToFileURL(WASM).href));
  for (const [what, windows, o = {}] of WALLS) {
    const { m, id, at } = wall(windows, o), size = o.size || 1;
    let door;
    m.change('door', () => { const d = m.newDef('group', 'Door'); M.addPolygon(d, rect(0.2, -0.1, 0.5, 0.5).map(([x, y]) => [x * size, y * size, -size]), [0, 0, 1]); M.pushPull(d, [...d.faces.keys()][0], 3 * size); door = m.place(m.root, d.id, at); });
    let got;
    try { const r = S.solidOp(MF, m, [], 'subtract', [id], [door]), i = M.solidInfo(m.def(m.root.insts.get(r.iid).def)); got = i.closed ? Math.abs(i.volume) / size ** 3 : 'open'; } catch (e) { got = e.message; }
    const want = ((o.wide || 7) * 5 - windows.reduce((s, [, , w = 1.5, h = 1]) => s + w * h, 0) - 0.5 * 0.4) * 0.3;
    ok(Math.abs(got - want) < 1e-3 * want, what + ': Subtract cuts a door', got + ', wanted ' + want);
  }
}

// ── drawings ──
/** How much is drawn beside the edges of the wall, in millimeters of the page, and the filled area of a cut against the true one. */
async function drawn(windows, o, cut) {
  const { m, at } = wall(windows, o), wide = o.wide || 7, mid = V.apply(at, [wide / 2, 2.5, 0]);
  const r = await viewSvg(m, { eye: [mid[0], mid[1], 50], target: [mid[0], mid[1], 0], persp: false, fov: 40, up: [0, 1, 0] }, { scale: 10, page: 'auto', planes: cut ? [{ n: [0, 0, 1], d: 0.1 }] : [], labels: {}, hatch: () => null, hidden: 'none', shade: true });
  const edges = [rect(0, 0, wide, 5), ...windows.map(([x, y, w = 1.5, h = 1]) => rect(x, y, w, h))].flatMap((l) => l.map((p, i) => [p, l[(i + 1) % 4]].map(([x, y]) => V.apply(at, [x, y, 0]))));
  const box = [0, 1].map((k) => { const all = edges.flat().map((p) => p[k]); return (Math.min(...all) + Math.max(...all)) / 2; });
  const beside = (x, y) => Math.min(...edges.map(([p, q]) => { const d = [q[0] - p[0], q[1] - p[1]], t = Math.max(0, Math.min(1, ((x - p[0]) * d[0] + (y - p[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2))); return Math.hypot(x - p[0] - d[0] * t, y - p[1] - d[1] * t); }));
  let stray = 0;
  for (const list of Object.values(r.drawing.lines)) for (const g of list) for (const [x0, y0, x1, y1] of g.segs) if (beside(box[0] + ((x0 + x1) / 2 - r.drawing.width / 2) / 100, box[1] - ((y0 + y1) / 2 - r.drawing.height / 2) / 100) > 2e-3) stray += Math.hypot(x1 - x0, y1 - y0);
  const f = drawingDxf(r.drawing, { units: 'm' }).split('\r\n');
  let fill = 0;
  for (let i = 0; i + 1 < f.length; i += 2) if (f[i] === '0' && f[i + 1] === 'SOLID') { const g = {}; for (let j = i + 2; f[j] !== '0'; j += 2) g[f[j]] = +f[j + 1]; fill += Math.abs(area([[g[10], g[20]], [g[11], g[21]], [g[12], g[22]]])); }
  return { stray, fill, want: wide * 5 - windows.reduce((s, [, , w = 1.5, h = 1]) => s + w * h, 0) };
}
for (const [what, windows, o = {}] of WALLS) {
  if (o.size) continue;
  for (const angle of o.turn ? [0.3, 0.7, 1.1, 2, 2.6] : [0]) {
    const turned = angle ? { ...o, turn: { axis: [0, 0, 1], angle } } : o, name = what + (angle ? ' by ' + angle : '');
    const plain = await drawn(windows, turned, false), cut = await drawn(windows, turned, true);
    ok(!plain.stray, name + ': a drawing has the lines of the wall only', plain.stray.toFixed(1) + ' mm beside them');
    ok(!cut.stray, name + ': and so has a cut through it', cut.stray.toFixed(1) + ' mm beside them');
    ok(Math.abs(cut.fill - cut.want) < 1e-6 * cut.want, name + ': the DXF fill covers the whole cut', cut.fill + ' of ' + cut.want);
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
