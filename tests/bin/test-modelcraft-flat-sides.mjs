#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-flat-sides.mjs: the triangles of one flat side become one face after a solid tool, also where the cut left
 * two parts of that side a hair apart; and where two faces cannot be merged, they keep the edge between them. Without a browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.MC_APP || path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const M = await load('model.js'), V = await load('vec.js'), S = await load('solids.js');

let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (got === '' ? '' : ' - ' + got)); } };
const pair = (a, b) => Math.min(a, b) + '|' + Math.max(a, b);
/** The sides of a definition's faces that have no edge. */
const bare = (d) => {
  const has = new Set([...d.edges.values()].map((e) => pair(e.a, e.b)));
  return [...d.faces.values()].flatMap((f) => f.loops.flatMap((l) => l.filter((v, i) => !has.has(pair(v, l[(i + 1) % l.length])))));
};
/** The edges that run between two faces of one flat side. */
const inside = (d) => {
  const on = new Map();
  for (const f of d.faces.values()) for (const l of f.loops) l.forEach((v, i) => { const k = pair(v, l[(i + 1) % l.length]); on.set(k, [...(on.get(k) || []), M.faceNormal(d, f)]); });
  return [...on.values()].filter((n) => n.length === 2 && V.dot(...n) > 1 - 1e-6).length;
};
const area = (d) => [...d.faces.values()].reduce((a, f) => a + M.faceArea(d, f), 0);
const reopened = (model) => { const m = new M.Model(); m.load(JSON.parse(JSON.stringify(model.toJSON()))); return m; };
const same = (a, b) => JSON.stringify(a.toJSON()) === JSON.stringify(b.toJSON());

// ── two triangles, flat to each other, by a hair, and by a hair too little to be one face ──
const two = (x, off) => {
  const m = new M.Model(), d = m.root;
  m.change('draw', () => {
    M.addPolygon(d, [[x, 0, 0], [x + 1, 0, 0], [x + 1, 1, 0]], [0, 0, 1]);
    M.addPolygon(d, [[x, 0, 0], [x + 1, 1, 0], [x, 1, 0]], [0, 0, 1]);
    [...d.verts.values()].find((p) => p[0] === x && p[1])[2] = off;
  });
  const at = (p) => [...d.verts].find(([, q]) => q.every((v, k) => Math.abs(v - p[k]) < 1e-4))[0];
  return { m, d, e: M.edgeBetween(d, at([x, 0, 0]), at([x + 1, 1, 0])) };
};
const ways = [['Erase', (d, e) => M.eraseEdges(d, [e])], ['merging', (d, e) => M.mergeCoplanar(d, [e], new Set([e]))]];
for (const [way, run] of ways) for (const x of [0, 0.5, 5]) for (const off of [0, 3e-6, 1.2e-5]) {
  const { m, d, e } = two(x, off), what = `${way}, ${x} m out, ${off * 1e6} µm off`;
  ok(d.faces.size === 2 && d.edges.size === 5, what + ': two triangles to start with', d.faces.size + ' ' + d.edges.size);
  m.change(way, () => run(d, e));
  if (off < 1e-5) ok(d.faces.size === 1 && d.edges.size === 4, what + ': the triangles become one face', d.faces.size + ' ' + d.edges.size);
  else ok(d.faces.size === 2 && !bare(d).length && d.edges.get(e)?.soft === true, what + ': triangles that cannot be one face keep the edge between them, as a soft one', JSON.stringify([...d.edges.values()]));
  const back = reopened(m).root;
  ok([...back.edges.values()].filter((x) => !x.soft).length === 4, what + ': no line comes back when the file is opened again', back.edges.size);
}

{ // an eraser drawn over the line between two such triangles and then over their outline leaves nothing behind
  const { m, d, e } = two(0, 1.2e-5), rest = [...d.edges.keys()].filter((x) => x !== e);
  m.change('erase', () => M.eraseEdges(d, [e, ...rest]));
  ok(!d.faces.size && !d.edges.size && !d.verts.size, 'Erase, all sides: nothing is left', d.faces.size + ' ' + d.edges.size + ' ' + d.verts.size);
  const n = two(0, 1.2e-5), side = [...n.d.edges.keys()].find((x) => x !== n.e);
  n.m.change('erase', () => M.eraseEdges(n.d, [n.e, side]));
  ok(n.d.faces.size === 1 && !bare(n.d).length && [...n.d.edges.values()].every((x) => !x.soft), 'Erase, the line and a side: the triangle that is left has all its sides drawn', JSON.stringify([...n.d.edges.values()]));
}

// ── a strip of three, each flat to the next by a hair: its parts are merged in whatever order they come ──
{
  const z = (x) => (x < 0.6 ? -0.9e-6 * (x - 0.6) : x > 1 ? 0.9e-6 * (x - 1) : 0), quad = (a, b) => [[a, 0, z(a)], [b, 0, z(b)], [b, 1, z(b)], [a, 1, z(a)]];
  const q = [quad(-0.4, 0.6), quad(0.6, 1), quad(1, 2)];
  for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    const m = new M.Model(), d = M.meshDef(m, order.map((i) => q[i]), 'strip');
    M.mergeCoplanar(d, [...d.edges.keys()], new Set(d.edges.keys()));
    ok(d.faces.size === 1 && !bare(d).length && d.edges.size === 4 && Math.abs(area(d) - 2.4) < 1e-6, `strip ${order.join()}: one face of the whole strip`, d.faces.size + ' ' + d.edges.size + ' ' + area(d));
  }
}

// ── a turned plate in small triangles, its corners on the 1 µm grid of a cut: one face; a dome stays whole ──
for (const [what, n, size, T, bend] of [['turned plate', 20, 0.1, V.rotation(V.norm([1, 0.4, 0.2]), 0.5), 0], ['small turned plate', 20, 0.005, V.rotation(V.norm([0.2, 1, 0.3]), 1.1), 0], ['far turned plate', 12, 0.1, V.mmul(V.translation([800, 300, 50]), V.rotation(V.norm([1, 0.4, 0.2]), 0.5)), 0], ['shallow dome', 20, 0.1, V.ident(), 1e-7]]) {
  const at = (i, j) => V.apply(T, [i * size, j * size, -bend * ((i - n / 2) ** 2 + (j - n / 2) ** 2)]).map((x) => (bend ? x : Math.round(x * 1e6) / 1e6)), tris = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), e = at(i, j + 1); tris.push([a, b, c], [a, c, e]); }
  const m = new M.Model(), d = M.meshDef(m, tris, what), was = area(d);
  M.mergeCoplanar(d, [...d.edges.keys()], new Set(d.edges.keys()));
  ok(!bare(d).length && Math.abs(area(d) - was) < 1e-5 * was, what + ': no face and no side is lost', bare(d).length + ' ' + area(d) / was);
  if (!bend) ok(d.faces.size === 1 && d.edges.size === 4, what + ': one face with four sides', d.faces.size + ' ' + d.edges.size);
}

// ── parts that lie on one side: what they share goes, in whatever order they come ──
for (const order of ['top post post', 'post top post', 'post post top']) {
  const quad = (x, y, w, up) => { const p = [[x, y, 0], [x + w, y, 0], [x + w, y + w, 0], [x, y + w, 0]], t = [[p[0], p[1], p[2]], [p[0], p[2], p[3]]]; return up ? t : t.map((q) => q.slice().reverse()); };
  let k = 0;
  const m = new M.Model(), d = M.meshDef(m, order.split(' ').flatMap((o) => (o === 'top' ? quad(0, 0, 1, true) : quad(0.1 + 0.5 * k++, 0.1, 0.2, false))), 'top and posts');
  M.mergeCoplanar(d, [...d.edges.keys()]);
  ok(d.faces.size === 1 && !bare(d).length && Math.abs(area(d) - 0.92) < 1e-9 && d.edges.size === 12, order + ': the ends of both posts are out of the top', d.faces.size + ' ' + area(d) + ' ' + d.edges.size);
}

// ── blocks that touch: nothing is lost where they do ──
const box = ([x, y, z], [a, b, c]) => {
  const p = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x + (i & 1 ? a : 0), y + (i & 2 ? b : 0), z + (i & 4 ? c : 0)]);
  return [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([i, j, k, l]) => [[p[i], p[j], p[k]], [p[i], p[k], p[l]]]);
};
/** Does every side of a face run against another's? */
const closed = (d) => {
  const count = new Map();
  for (const f of d.faces.values()) for (const l of f.loops) l.forEach((v, i) => { const k = v + '>' + l[(i + 1) % l.length]; count.set(k, (count.get(k) || 0) + 1); });
  return !bare(d).length && [...count].every(([k, n]) => count.get(k.split('>').reverse().join('>')) === n);
};
// (measured here: where two blocks share an edge, solidInfo gives no volume)
const volume = (d) => [...d.faces.values()].reduce((s, f) => s + M.faceTris(d, f).reduce((t, [a, b, c]) => t + V.dot(d.verts.get(a), V.cross(d.verts.get(b), d.verts.get(c))) / 6, 0), 0);
{
  // two that touch over a corner of each: their outlines cross, and neither lies in the other
  const m = new M.Model(), d = M.meshDef(m, [...box([0.1, 0.2, 0.2], [0.3, 0.1, 0.2]), ...box([0.4, 0.2, 0.1], [0.1, 0.3, 0.2])], 'two blocks');
  M.mergeCoplanar(d, [...d.edges.keys()]);
  ok(closed(d) && Math.abs(volume(d) - 0.012) < 1e-9, 'two blocks that touch over a corner of each: both are whole', volume(d));
}
{
  const bad = [];
  let s = 1;
  const pick = (n) => Math.floor((s = (s * 16807) % 2147483647) / 2147483647 * n);
  for (let n = 0; n < 250; n++) {
    const taken = new Set(), blocks = [], want = 2 + pick(4);
    while (blocks.length < want) {
      const at = [pick(6), pick(6), pick(6)], size = [1 + pick(3), 1 + pick(3), 1 + pick(3)], mine = [];
      for (let x = 0; x < size[0]; x++) for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) mine.push([at[0] + x, at[1] + y, at[2] + z].join());
      if (!mine.some((c) => taken.has(c))) { mine.forEach((c) => taken.add(c)); blocks.push([at, size]); }
    }
    const mm = (p) => p.map((x) => Math.round(x * 100) / 1000), m = new M.Model(), d = M.meshDef(m, blocks.flatMap(([at, size]) => box([0, 0, 0], [1, 1, 1]).map((t) => t.map((p) => mm(p.map((x, k) => at[k] + x * size[k]))))), 'blocks');
    M.mergeCoplanar(d, [...d.edges.keys()]);
    if (!closed(d) || Math.abs(volume(d) - taken.size / 1000) > 1e-9) bad.push(n);
  }
  ok(!bad.length, '250 heaps of blocks that touch: closed, with the volume of their blocks', bad.length + ': ' + bad.slice(0, 9));
}
{
  const open = [];
  for (const at of [-0.1, -0.05, 0, 0.05, 0.1]) for (const len of [0.05, 0.1, 0.2]) for (const turned of [false, true]) {
    const A = box([0, 0, 0], [0.1, 0.1, 0.1]), B = box([0.1, at, 0.1], [0.1, len, 0.1]), C = box([0.1, at, 0], [0.1, len, 0.1]);
    for (const other of [B, C]) {
      const m = new M.Model(), d = M.meshDef(m, turned ? [...other, ...A] : [...A, ...other], 'two blocks');
      M.mergeCoplanar(d, [...d.edges.keys()]);
      if (!closed(d)) open.push([at, len, turned, other === B]);
    }
  }
  ok(!open.length, 'two blocks along one edge: closed in every place', JSON.stringify(open));
}

// ── a fine round is no flat side, and a gentle curve keeps its points ──
for (const [r, n] of [[0.0004, 64], [0.007, 360], [0.05, 720]]) {
  const at = (i, z) => [r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n), z], m = new M.Model(), d = m.newDef('group', 'rod'), what = `a circle of ${r * 1000} mm with ${n} sides`;
  m.change('pull', () => { M.addPolygon(d, Array.from({ length: n }, (_, i) => at(i, 0)), [0, 0, 1]); M.pushPull(d, [...d.faces.keys()][0], 0.01); });
  ok(d.faces.size === n + 2 && M.solidInfo(d).closed, what + ', pulled up: every side is there', d.faces.size);
  const tris = Array.from({ length: n }, (_, i) => [[at(i, 0), at(i + 1, 0), at(i + 1, 0.01)], [at(i, 0), at(i + 1, 0.01), at(i, 0.01)]]).flat(), t = M.meshDef(m, tris, 'tube');
  M.mergeCoplanar(t, [...t.edges.keys()]);
  ok(t.faces.size === n && [...t.faces.values()].every((f) => f.loops[0].length === 4), what + ', given as triangles: every side is one face', t.faces.size);
}
{
  const R = 20, n = 500, m = new M.Model(), d = m.root;
  m.change('strips', () => {
    const top = [], low = [];
    for (let i = 0; i <= n; i++) { const x = 2 * (i / n - 0.5); top.push(M.vAdd(d, [x, 1 + Math.sqrt(R * R - x * x) - R, 0])); low.push(M.vAdd(d, [x, 0, 0])); }
    for (let i = 0; i < n; i++) M.fAdd(d, [[low[i], low[i + 1], top[i + 1], top[i]]]);
  });
  const ef = M.edgeFaces(d), lines = [...d.edges].filter(([, e]) => (ef.get(pair(e.a, e.b)) || []).length === 2).map(([id]) => id);
  m.change('erase', () => M.eraseEdges(d, lines));
  ok(d.faces.size === 1 && d.verts.size === n + 3, 'the lines across a sheet with one gently curved side erased: the curve keeps its points', d.faces.size + ' ' + d.verts.size);
}

// the wall of a whole cylinder is one smooth surface, but no flat side, though its directions add up to nothing
{
  const n = 72, at = (i, z) => [Math.cos(2 * Math.PI * i / n) / 20, Math.sin(2 * Math.PI * i / n) / 20, z], wall = [];
  for (let i = 0; i < n; i++) wall.push([at(i, 0), at(i + 1, 0), at(i + 1, 0.1)], [at(i, 0), at(i + 1, 0.1), at(i, 0.1)]);
  const r = S.smoothIds(wall);
  ok(new Set(r.ids).size === 1 && !r.flat.length, 'the wall of a cylinder is not taken as a flat side', r.flat.length);
}

// ── one flat side in two parts ──
const WASM = path.join(ROOT, 'public_html/assets/vendor/manifold-3d/current/manifold.js');
if (!fs.existsSync(WASM)) console.log('note  manifold-3d has not been fetched: the solid tools are not run');
else {
  const MF = await S.manifold(() => import(pathToFileURL(WASM).href));
  const block = (m, name, w, l, h, T) => {
    const d = m.newDef('group', name);
    M.addPolygon(d, [[0, 0, 0], [w, 0, 0], [w, l, 0], [0, l, 0]], [0, 0, 1]);
    M.pushPull(d, [...d.faces.keys()][0], h);
    return m.place(m.root, d.id, T);
  };
  // turned boxes of every kind: each flat side of a result is one face
  for (const size of [0.1, 1]) for (const [axis, turn] of [[[1, 0, 0], 0.5], [[1, 0.1, 0], 0.3], [[1, -0.2, 0], 0.3], [[1, -1, 0], 0.2], [[1, 0.3, 0.2], 0.3]]) for (const op of ['trim', 'split', 'shell', 'union', 'subtract']) {
    const m = new M.Model(), ids = {}, one = op === 'trim' || op === 'subtract', R = V.rotation(V.norm(axis), turn);
    m.change('blocks', () => {
      ids.turned = block(m, 'Turned', 1.5 * size, 1.5 * size, 0.5 * size, V.mmul(V.translation([1.5 * size, 1.5 * size, 0.5 * size]), R));
      ids.block = block(m, 'Block', 1.5 * size, 2.5 * size, size, V.mmul(V.translation([0.5 * size, 1.5 * size, size]), V.rotation([0, 0, 1], -Math.PI / 2)));
    });
    S.solidOp(MF, m, [], op, one ? [ids.turned] : [ids.turned, ids.block], one ? [ids.block] : []);
    const made = [...new Set([...m.root.insts.values()].map((i) => m.def(i.def)))];
    ok(made.every((d) => !inside(d) && !bare(d).length && M.solidInfo(d).closed), `${op}, ${size === 1 ? 'big' : 'small'} board turned about ${axis.join()}: every flat side is one face`, made.map(inside).join());
  }
  for (const size of [1, 10]) for (const op of ['trim', 'split', 'shell']) {
    const m = new M.Model(), ids = {};
    m.change('blocks', () => {
      // a board turned by 0.3 rad, cut through by an upright block: two parts of its top are left on either side
      ids.turned = block(m, 'Turned', 1.5 * size, 1.5 * size, 0.5 * size, V.mmul(V.translation([1.5 * size, 1.5 * size, 0.5 * size]), V.rotation([1, 0, 0], 0.3)));
      ids.block = block(m, 'Block', 1.5 * size, 2.5 * size, size, V.mmul(V.translation([0.5 * size, 1.5 * size, size]), V.rotation([0, 0, 1], -Math.PI / 2)));
    });
    const before = JSON.stringify(m.toJSON());
    S.solidOp(MF, m, [], op, op === 'trim' ? [ids.turned] : [ids.turned, ids.block], op === 'trim' ? [ids.block] : []);
    const at = `${op}, ${size === 1 ? 'small' : 'ten times as big'}`;
    ok([...m.defs.values()].every((d) => !bare(d).length), at + ': every side of a face has its edge', [...m.defs.values()].map((d) => bare(d).length).join());
    const top = V.applyDir(V.rotation([1, 0, 0], 0.3), [0, 0, 1]);
    const tops = [...m.defs.values()].flatMap((d) => [...d.faces.values()].filter((f) => V.dot(M.faceNormal(d, f), top) > 1 - 1e-6)).length;
    ok(tops === (op === 'split' ? 3 : 2), at + ': each part of the board\'s top is one face', tops);
    ok([...m.root.insts.keys()].every((i) => S.isSolid(m, m.root, i)), at + ': the results are solids');
    ok(same(reopened(m), m), at + ': the saved file opens as it was');
    const after = JSON.stringify(m.toJSON());
    m.undo();
    ok(JSON.stringify(m.toJSON()) === before, at + ': Undo brings both back');
    m.redo();
    ok(JSON.stringify(m.toJSON()) === after, at + ': Redo gives the same');
  }
  // a turned mesh, cut again and again
  {
    const { Mesh } = await load('mesh.js'), corners = [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0], [0, 0, 0.1], [2, 0, 0.1], [2, 1, 0.1], [0, 1, 0.1]];
    for (let seed = 1; seed <= 6; seed++) {
      let s = seed * 7919 + 11, cur;
      const R = () => (s = (s * 16807) % 2147483647) / 2147483647, m = new M.Model();
      const T = V.mmul(V.translation([R(), R(), R()]), V.rotation(V.norm([R(), R(), R()]), R() * 2));
      m.change('mesh', () => { cur = m.place(m.root, m.newMeshDef(Mesh.fromLists(corners, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]), 'Board').id, T); });
      let volume = 0.2, right = true;
      for (let k = 0; k < 4 && right; k++) {
        const w = 0.1 + R() * 0.1;
        let b;
        m.change('block', () => { b = block(m, 'B', w, 0.15, 1, V.mmul(T, V.mmul(V.translation([0.2 + k * 0.45, 0.2 + R() * 0.3, -0.5]), V.rotation([0, 0, 1], R())))); });
        cur = S.solidOp(MF, m, [], 'subtract', [cur], [b]).iid;
        const i = M.solidInfo(m.def(m.root.insts.get(cur).def));
        volume -= w * 0.15 * 0.1;
        right = i.closed && Math.abs(Math.abs(i.volume) - volume) < 1e-5;
      }
      ok(right, `a turned mesh board, seed ${seed}: closed after each of four holes, with the right volume`);
    }
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
