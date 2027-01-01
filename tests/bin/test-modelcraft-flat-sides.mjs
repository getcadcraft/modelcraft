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
const ways = [['Erase', (d, e) => M.eraseEdges(d, [e])], ['merging', (d, e) => M.mergeCoplanar(d, [e])]];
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
    M.mergeCoplanar(d, [...d.edges.keys()]);
    ok(d.faces.size === 1 && !bare(d).length && d.edges.size === 4 && Math.abs(area(d) - 2.4) < 1e-6, `strip ${order.join()}: one face of the whole strip`, d.faces.size + ' ' + d.edges.size + ' ' + area(d));
  }
}

// ── a turned plate in small triangles, its corners on the 1 µm grid of a cut: one face; a dome stays whole ──
for (const [what, n, size, T, bend] of [['turned plate', 20, 0.1, V.rotation(V.norm([1, 0.4, 0.2]), 0.5), 0], ['small turned plate', 20, 0.005, V.rotation(V.norm([0.2, 1, 0.3]), 1.1), 0], ['far turned plate', 12, 0.1, V.mmul(V.translation([800, 300, 50]), V.rotation(V.norm([1, 0.4, 0.2]), 0.5)), 0], ['shallow dome', 20, 0.1, V.ident(), 1e-7]]) {
  const at = (i, j) => V.apply(T, [i * size, j * size, -bend * ((i - n / 2) ** 2 + (j - n / 2) ** 2)]).map((x) => (bend ? x : Math.round(x * 1e6) / 1e6)), tris = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), e = at(i, j + 1); tris.push([a, b, c], [a, c, e]); }
  const m = new M.Model(), d = M.meshDef(m, tris, what), was = area(d);
  M.mergeCoplanar(d, [...d.edges.keys()]);
  ok(!bare(d).length && Math.abs(area(d) - was) < 1e-5 * was, what + ': no face and no side is lost', bare(d).length + ' ' + area(d) / was);
  if (!bend) ok(d.faces.size === 1 && d.edges.size === 4, what + ': one face with four sides', d.faces.size + ' ' + d.edges.size);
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
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
