/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-drawing-blocks.mjs: a block placed in a DXF or DWG drawing comes in where the drawing has it. 3D faces and solids take the
 * whole placement (height, scale in Z, tilt, mirror), and lines, text, hatches and fills lie flat as they are seen from above. So do things
 * drawn outside a block on a tilted plane or from below (an extrusion direction other than straight up).
 *
 * Also ModelCraft's own DXF and DWG: every group in them is a block, so a raised, tilted, stretched or mirrored group must come back the same.
 * All drawings are made here. Sizes are checked against numbers worked out by hand from the DXF reference.
 *
 *   node bin/test-modelcraft-drawing-blocks.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const app = (p) => import(pathToFileURL(path.join(APP, p)).href);
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail) => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === undefined ? '' : ' - ' + JSON.stringify(detail))); } };
(await app('i18n.js')).init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { importDXF, importDWG, exportDXF, toDwgModel } = await app('io.js');
const { Model, addPolygon, pushPull, rectPts } = await app('model.js');
const { worldFaces } = await app('io/ply.js');
const V = await app('vec.js');

/** Volume (negative = inside out), and the box of the faces and of the edges, in meters. */
function facts(model) {
  const box = () => ({ lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] });
  const put = (b, p) => p.forEach((x, k) => { b.lo[k] = Math.min(b.lo[k], x); b.hi[k] = Math.max(b.hi[k], x); });
  const f = box(), e = box(); let vol = 0, o = null, faces = 0;
  worldFaces(model, (c) => {
    const [a, b, d] = c.map((q) => q.pos); o ??= a; faces++;
    const s = (p) => p.map((x, k) => x - o[k]);
    vol += V.dot(s(a), V.cross(s(b), s(d))) / 6;
    for (const p of [a, b, d]) put(f, p);
  }, { triangles: true });
  model.walk((d, wm) => { for (const x of d.edges?.values() || []) for (const v of [x.a, x.b]) put(e, V.apply(wm, d.verts.get(v))); });
  return { vol, faces, f, e };
}
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const isBox = (b, lo, hi, tol) => lo.every((x, k) => near(b.lo[k], x, tol)) && hi.every((x, k) => near(b.hi[k], x, tol));
const shown = (r) => ({ vol: r.vol, faces: r.f, edges: r.e });

// ---- a DXF with one block BOX: 1 × 2 × 3 m of 3D faces, corner at its base point
const g = (...p) => p.join('\n') + '\n';
const box3 = (x0, y0, z0, x1, y1, z1) => {
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  return [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map((q) => g(0, '3DFACE', 8, '0', ...q.flatMap((i, k) => [10 + k, v[i][0], 20 + k, v[i][1], 30 + k, v[i][2]]))).join('');
};
const block = (name, ents, base = [0, 0, 0]) => g(0, 'BLOCK', 8, '0', 2, name, 70, 0, 10, base[0], 20, base[1], 30, base[2]) + ents + g(0, 'ENDBLK', 8, '0');
const insert = (name, at, { s = [1, 1, 1], rot = 0, n = [0, 0, 1], array = null } = {}) => g(0, 'INSERT', 8, '0', 2, name, 10, at[0], 20, at[1], 30, at[2], 41, s[0], 42, s[1], 43, s[2], 50, rot, 210, n[0], 220, n[1], 230, n[2], ...(array ? [70, array[0], 71, array[1], 44, array[2], 45, array[3]] : []));
const drawing = (blocks, ents) => g(0, 'SECTION', 2, 'HEADER', 9, '$INSUNITS', 70, 6, 0, 'ENDSEC') + g(0, 'SECTION', 2, 'BLOCKS') + blocks + g(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES') + ents + g(0, 'ENDSEC', 0, 'EOF');
const over = (kept) => ({ drawing: { text: 'outlines', dims: 'lines', hatch: 'face', data: false, ...kept } });
const into = (read) => { const m = new Model(), r = read(m); m.place(m.root, r.def.id, V.ident()); return { m, r, ...facts(m) }; };
const dxf = (blocks, ents, opts) => into((m) => importDXF(m, drawing(blocks, ents), 'x', opts));
const BOX = block('BOX', box3(0, 0, 0, 1, 2, 3));

console.log('3D faces in a DXF block');
for (const [what, at, o, lo, hi, vol] of [
  ['placed as drawn', [10, 20, 0], {}, [10, 20, 0], [11, 22, 3], 6],
  ['at a height', [10, 20, 5], {}, [10, 20, 5], [11, 22, 8], 6],
  ['twice the size', [0, 0, 1], { s: [2, 2, 2] }, [0, 0, 1], [2, 4, 7], 48],
  ['stretched in Z only', [0, 0, 0], { s: [1, 1, 0.5] }, [0, 0, 0], [1, 2, 1.5], 3],
  ['a Z scale of 0, which some programs write for flat symbols, counts as 1', [0, 0, 0], { s: [1, 1, 0] }, [0, 0, 0], [1, 2, 3], 6],
  ['mirrored in X: still a solid facing out', [0, 0, 0], { s: [-1, 1, 1] }, [-1, 0, 0], [0, 2, 3], 6],
  ['mirrored in Z', [0, 0, 0], { s: [1, 1, -1] }, [0, 0, -3], [1, 2, 0], 6],
  ['turned a quarter', [0, 0, 2], { rot: 90 }, [-2, 0, 2], [0, 1, 5], 6],
  ['laid on its side (extrusion along X)', [0, 0, 4], { n: [1, 0, 0] }, [4, 0, 0], [7, 1, 2], 6],   // its X runs along world Y and its Y along world Z
  ['extrusion straight down', [-10, 20, 5], { n: [0, 0, -1] }, [9, 20, -8], [10, 22, -5], 6],        // its X runs along world -X
  ['tilted a little less than 1/64: its X still runs along world X', [0, 0, 0], { n: [0.0155, 0, 1] }, [0, 0, -0.0154981], [1.0463738, 2, 2.9996397], 6],
  ['and a little more: along world Y', [0, 0, 0], { n: [0.0157, 0, 1] }, [-1.9997536, 0, 0], [0.0470942, 1, 3.0310269], 6],
  ['a height no drawing has counts as 0', [0, 0, 1e20], {}, [0, 0, 0], [1, 2, 3], 6],
  ['an extrusion of no length counts as up', [0, 0, 1], { n: [0, 0, 0] }, [0, 0, 1], [1, 2, 4], 6],
]) {
  const r = dxf(BOX, insert('BOX', at, o));
  ok(isBox(r.f, lo, hi) && near(r.vol, vol), what, shown(r));
}
{
  const base = dxf(block('BOX', box3(5, 6, 7, 6, 8, 10), [5, 6, 7]), insert('BOX', [1, 1, 1], { s: [2, 2, 2] }));
  ok(isBox(base.f, [1, 1, 1], [3, 5, 7]), 'the base point of a block counts in Z too', shown(base));
  const nest = dxf(BOX + block('OUT', insert('BOX', [1, 0, 2], { s: [1, 1, 2] })), insert('OUT', [0, 0, 10], { s: [3, 3, 3] }));
  ok(isBox(nest.f, [3, 0, 16], [6, 6, 34]) && near(nest.vol, 6 * 2 * 27), 'a block in a block: both heights and both scales', shown(nest));
  const many = dxf(BOX, insert('BOX', [0, 0, 1], { array: [3, 2, 10, 20] }));
  ok(isBox(many.f, [0, 0, 1], [21, 22, 4]) && near(many.vol, 36), 'an array of a block', shown(many));
  const down = dxf(BOX, insert('BOX', [0, 0, 0], { n: [0, 0, -1], array: [3, 2, 10, 20] }));
  ok(isBox(down.f, [-21, 0, -3], [0, 22, 0]) && near(down.vol, 36), 'an array with its extrusion straight down', shown(down));
  const kept = dxf(BOX, insert('BOX', [0, 0, 5], { s: [1, 1, 2] }), { drawing: { text: 'outlines', dims: 'lines', hatch: 'face', data: true } });
  ok(kept.r.report.groups === 1 && isBox(kept.f, [0, 0, 5], [1, 2, 11]), 'the same when each block is kept as its own group', shown(kept));
  // inside: turned a quarter, mirrored in X, 2 x 3 copies, its plane standing (x, y, z -> x, -z, y); outside: on its side (x, y, z -> z + 4, x, y)
  const deep = dxf(BOX + block('OUT', insert('BOX', [1, 2, 3], { s: [-1, 1, 1], rot: 90, n: [0, -1, 0], array: [2, 3, 10, 20] })), insert('OUT', [0, 0, 4], { n: [1, 0, 0] }));
  ok(isBox(deep.f, [5, -41, -6], [16, 1, -3]) && near(deep.vol, 36), 'a turned, mirrored array on a standing plane, in a block on its side', shown(deep));
  const q = (...v) => g(0, '3DFACE', 8, '0', ...v.flatMap((p, k) => [10 + k, p[0], 20 + k, p[1], 30 + k, p[2]]));
  const [A, B, C, D, E, F, G, H] = [[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0], [0, 0, 1], [2, 0, 1], [2, 2, 2], [0, 2, 1]];   // a box with one corner pulled up: three of its faces are not flat
  const bent = block('BENT', q(A, D, C, B) + q(E, F, G, H) + q(A, B, F, E) + q(B, C, G, F) + q(C, D, H, G) + q(D, A, E, H));
  const as = dxf(bent, insert('BENT', [0, 0, 0])), turned = dxf(bent, insert('BENT', [0, 0, 0], { s: [-1, 1, 1] }));
  ok(as.vol > 4 && near(as.vol, turned.vol), 'a face that is not flat keeps its shape in a mirrored block', { drawn: as.vol, mirrored: turned.vol });
  const own = dxf('', box3(0, 0, 4, 1, 2, 7));
  ok(isBox(own.f, [0, 0, 4], [1, 2, 7]) && near(own.vol, 6), '3D faces outside a block: as before', shown(own));
}

console.log('flat things in a DXF block');
{
  const LINE = g(0, 'LINE', 8, '0', 10, 1, 20, 0, 30, 0, 11, 1, 21, 2, 31, 9);
  const up = dxf(block('B', LINE), insert('B', [3, 4, 50], { s: [2, 2, 2] }));
  ok(isBox(up.e, [5, 4, 0], [5, 8, 0]), 'a line in a raised block is on the ground', shown(up));
  const down = dxf(block('B', LINE), insert('B', [-3, 4, 5], { n: [0, 0, -1] }));
  ok(isBox(down.e, [2, 4, 0], [2, 6, 0]), 'extrusion straight down: left and right change places, not turned half a turn', shown(down));
  const tilt = dxf(block('B', LINE), insert('B', [0, 0, 0], { n: [0, -1, 0] }));   // standing: its X along world X, its Y along world Z, its Z towards -Y
  ok(isBox(tilt.e, [1, -9, 0], [1, 0, 0]), 'a line in a standing block: as seen from above', shown(tilt));
  // everything at height 9 of a standing block is 9 m behind its foot: the kinds of thing that keep a height of their own
  const KINDS = {
    line: g(0, 'LINE', 10, 1, 20, 0, 30, 9, 11, 3, 21, 1, 31, 9),
    'light polyline': g(0, 'LWPOLYLINE', 90, 2, 70, 0, 38, 9, 10, 1, 20, 0, 42, 1, 10, 3, 20, 0),
    'old polyline': g(0, 'POLYLINE', 66, 1, 70, 0, 10, 0, 20, 0, 30, 9, 0, 'VERTEX', 10, 1, 20, 0, 30, 9, 42, 1, 0, 'VERTEX', 10, 3, 20, 0, 30, 9, 0, 'SEQEND'),
    '3D polyline': g(0, 'POLYLINE', 66, 1, 70, 8, 10, 0, 20, 0, 30, 0, 0, 'VERTEX', 70, 32, 10, 1, 20, 0, 30, 9, 0, 'VERTEX', 70, 32, 10, 3, 20, 1, 30, 9, 0, 'SEQEND'),
    circle: g(0, 'CIRCLE', 10, 2, 20, 0, 30, 9, 40, 1),
    arc: g(0, 'ARC', 10, 2, 20, 0, 30, 9, 40, 1, 50, 0, 51, 180),
    ellipse: g(0, 'ELLIPSE', 10, 2, 20, 0, 30, 9, 11, 1, 21, 0, 31, 0, 40, 0.5, 41, 0, 42, 2 * Math.PI),
    spline: g(0, 'SPLINE', 70, 8, 71, 1, 72, 4, 73, 2, 40, 0, 40, 0, 40, 1, 40, 1, 10, 1, 20, 0, 30, 9, 10, 3, 20, 1, 30, 9),
    'spline with fit points only': g(0, 'SPLINE', 70, 8, 71, 3, 74, 3, 11, 1, 21, 0, 31, 9, 11, 2, 21, 1, 31, 9, 11, 3, 21, 0, 31, 9),
    'hatch outline': g(0, 'HATCH', 10, 0, 20, 0, 30, 9, 2, 'SOLID', 70, 1, 71, 0, 91, 1, 92, 2, 72, 0, 73, 1, 93, 4, 10, 1, 20, 0, 10, 3, 20, 0, 10, 3, 20, 1, 10, 1, 20, 1, 97, 0, 75, 0, 76, 1, 98, 0),
  };
  for (const [what, ent] of Object.entries(KINDS)) {
    const r = dxf(block('B', ent), insert('B', [0, 0, 0], { n: [0, -1, 0] }), over({ hatch: 'lines' }));
    ok(isBox(r.e, [1, -9, 0], [3, -9, 0]), 'standing block, at its own height: ' + what, shown(r));
  }
  const steep = dxf(block('B', g(0, 'SPLINE', 70, 8, 71, 3, 74, 4, ...[[0, 0], [0, 2], [1, 4], [3, 5]].flatMap(([x, z]) => [11, x, 21, 0, 31, z]))), insert('B', [0, 0, 0], { n: [0, -1, 0] }));
  ok(isBox(steep.e, [0, -5, 0], [3, 0, 0], 0.1), 'a spline through points straight above each other, in a standing block', shown(steep));
  const ring = g(0, 'CIRCLE', 10, 0, 20, 0, 30, 2, 40, 1, 210, 0.6, 220, 0, 230, 0.8), r1 = dxf('', ring);   // its X along world Y, its Y along (-.8, 0, .6)
  ok(isBox(r1.e, [1.2 - 0.8, -1, 0], [1.2 + 0.8, 1, 0], 1e-2), 'a circle on a tilted plane, outside any block: an oval, moved by its height', shown(r1));
  const half = dxf('', g(0, 'ARC', 10, 5, 20, 0, 30, 0, 40, 1, 50, 0, 51, 90, 210, 0, 220, 0, 230, -1));
  ok(isBox(half.e, [-6, 0, 0], [-5, 1, 0]), 'an arc drawn from below: mirrored', shown(half));
  const FILL = g(0, 'SOLID', 8, '0', 10, 0, 20, 0, 30, 2, 11, 1, 21, 0, 31, 2, 12, 0, 22, 1, 32, 2, 13, 1, 23, 1, 33, 2);
  const HATCH = g(0, 'HATCH', 8, '0', 10, 0, 20, 0, 30, 0, 2, 'SOLID', 70, 1, 71, 0, 91, 1, 92, 2, 72, 0, 73, 1, 93, 4, 10, 0, 20, 0, 10, 1, 20, 0, 10, 1, 20, 1, 10, 0, 20, 1, 97, 0, 75, 0, 76, 1, 98, 0);
  const fill = dxf(block('B', FILL), insert('B', [0, 0, 50], { s: [3, 3, 3] })), hatch = dxf(block('B', HATCH), insert('B', [0, 0, 50], { s: [3, 3, 3] }));
  ok(isBox(fill.f, [0, 0, 2], [3, 3, 2]), 'a solid fill keeps its own elevation, not the height of its block', shown(fill));
  ok(isBox(hatch.f, [0, 0, 0], [3, 3, 0]), 'a hatch is on the ground', shown(hatch));
  const stand = dxf(block('B', FILL + HATCH + LINE), insert('B', [0, 0, 0], { n: [1, 0, 0] }));
  const SOLID5 = (n) => g(0, 'SOLID', ...[[0, 0], [1, 0], [0, 1], [1, 1]].flatMap(([x, y], k) => [10 + k, x, 20 + k, y, 30 + k, 5]), 210, 0, 220, n[1], 230, n[2]);
  const under = dxf('', SOLID5([0, 0, -1])), inUnder = dxf(block('B', SOLID5([0, 0, 1])), insert('B', [0, 0, 0], { n: [0, 0, -1] }));
  ok([under, inUnder].every((r) => isBox(r.f, [-1, 0, -5], [0, 1, -5])), 'a fill seen from below: its elevation counts downwards', [shown(under), shown(inUnder)]);
  const junk = dxf(block('B', box3(0, 0, 0, 1, 2, 3), [0, 0, 1e20]) + block('L', g(0, 'LINE', 10, 0, 20, 0, 30, 1e20, 11, 1, 21, 0, 31, 1e20)), insert('B', [0, 0, 0]) + insert('L', [0, 0, 0], { n: [0, -1, 0] }) + g(0, '3DFACE', 10, 5, 20, 0, 30, 1e20, 11, 6, 21, 0, 31, 1e20, 12, 6, 22, 1, 32, 1e20, 13, 5, 23, 1, 33, 1e20));
  ok(isBox(junk.f, [0, 0, 0], [6, 2, 3]), 'heights no drawing has, in a base point, a line and a face: they count as 0', shown(junk));
  const plate = dxf('', g(0, 'TEXT', 10, 0, 20, 0, 30, 0, 40, 1, 1, 'HI', 210, 0, 220, -1, 230, 0), over({ text: 'faces' })).r.report;
  ok(!plate.textPlates && Object.values(plate.skipped).join() === '1', 'standing text as plates: left out and counted', plate);
  ok(stand.faces === 0 && stand.r.def.edges.size > 0 && Object.values(stand.r.report.skipped).join() === '2', 'a fill and a hatch in a standing block have no area from above: left out and counted, the line stays', { faces: stand.faces, skipped: stand.r.report.skipped });
  const DIM = g(0, 'DIMENSION', 8, '0', 2, '*D1', 70, 0, 10, 0, 20, 2, 30, 0, 13, 0, 23, 0, 33, 0, 14, 4, 24, 0, 34, 0, 50, 0);
  const dims = dxf(block('*D1', LINE) + block('B', DIM), insert('B', [10, 0, 0], { rot: 90 }), over({ dims: 'dimensions' })).r.extras.dims[0];
  ok([[10, 0, 0], [10, 4, 0], [-2, 0, 0]].every((p, k) => p.every((x, i) => near(dims.a && [dims.a, dims.b, dims.off][k][i], x))), 'a dimension in a turned block', dims);
  const UPRIGHT = g(0, 'DIMENSION', 8, '0', 2, '*D1', 70, 0, 10, 2, 20, 0, 30, 0, 13, 0, 23, 0, 33, 0, 14, 1, 24, 4, 34, 0, 50, 90);
  const up90 = dxf(block('*D1', LINE) + block('B', UPRIGHT), insert('B', [10, 0, 0], { rot: 90 }), over({ dims: 'dimensions' })).r.extras.dims[0];
  ok([[10, 0, 0], [6, 0, 0], [0, 2, 0]].every((p, k) => p.every((x, i) => near([up90.a, up90.b, up90.off][k][i], x))), 'and one that measures along Y', up90);
}

console.log('text and attributes');
{
  // the same word as a text in the block, a text beside it and an attribute of the insert, all on the same spot: they must fall together
  const word = (type, o, more = []) => g(0, type, 8, '0', 10, o.at[0], 20, o.at[1], 30, o.at[2], 40, 1, 1, 'HIHI', 50, o.rot, ...more, 210, o.n[0], 220, o.n[1], 230, o.n[2]);
  for (const [what, o, lo, hi] of [
    ['as drawn', { at: [10, 50, 0], rot: 0, n: [0, 0, 1] }, [10, 50], null],
    ['seen from below', { at: [10, 50, 0], rot: 0, n: [0, 0, -1] }, null, [-10, 51]],
    ['seen from below, turned a quarter', { at: [10, 50, 0], rot: 90, n: [0, 0, -1] }, [-10, 50], null],       // runs along world Y, the tops of its letters towards +X
    ['on a plane tilted by 45 degrees', { at: [10, 50, 3], rot: 0, n: [0, -Math.SQRT1_2, Math.SQRT1_2] }, [10, (50 - 3) * Math.SQRT1_2], null],
  ]) {
    const inBlock = dxf(block('B', g(0, 'TEXT', 8, '0', 10, 0, 20, 0, 30, 0, 40, 1, 1, 'HIHI')), insert('B', o.at, o)), beside = dxf('', word('TEXT', o));
    const attr = dxf(block('B', g(0, 'POINT', 10, 0)), insert('B', o.at, o) + g(66, 1) + word('ATTRIB', o, [2, 'TAG', 70, 0]) + g(0, 'SEQEND'));
    ok(inBlock.e.hi[0] - inBlock.e.lo[0] > 0.1 && [beside, attr].every((x) => isBox(x.e, inBlock.e.lo, inBlock.e.hi)), what + ': text in the block, beside it and as an attribute fall together', { inBlock: inBlock.e, beside: beside.e, attr: attr.e });
    ok((!lo || lo.every((x, k) => near(inBlock.e.lo[k], x, 1e-2))) && (!hi || hi.every((x, k) => near(inBlock.e.hi[k], x, 1e-2))), what + ': where it should be', inBlock.e);
  }
  const plain = { at: [10, 50, 0], rot: 30, n: [0, 0, 1] }, mixed = dxf(block('B', g(0, 'POINT', 10, 0)), insert('B', [-10, 50, 0], { n: [0, 0, -1] }) + g(66, 1) + word('ATTRIB', plain, [2, 'TAG', 70, 0]) + g(0, 'SEQEND')), alone = dxf('', word('TEXT', plain));
  ok(isBox(mixed.e, alone.e.lo, alone.e.hi), 'an attribute in another plane than its insert keeps its own', { attr: mixed.e, text: alone.e });
  const m = (more) => dxf('', g(0, 'MTEXT', 8, '0', 10, 10, 20, 50, 30, 0, 40, 1, 71, 7, 1, 'HIHI', ...more)), up = m([11, 0, 21, 1, 31, 0]), down = m([11, 0, 21, 1, 31, 0, 210, 0, 220, 0, 230, -1]);
  ok(near(up.e.hi[0], 10, 1e-2) && near(down.e.lo[0], 10, 1e-2) && near(up.e.lo[1], down.e.lo[1]) && near(up.e.hi[1], down.e.hi[1]), 'an MTEXT from below: its point and direction are the drawing\'s, its letters stand the other way', { up: up.e, down: down.e });
}

console.log('solids (ACIS) in a DWG block');
{
  const acis = await app('acis/index.js'), F = await import(pathToFileURL(path.join(ROOT, 'tools/acis/fixtures.mjs')).href);
  const P = (x, y, z) => ({ x, y, z }), solid = { type: '3DSOLID', layer: '0', acis: { format: 'sat', data: F.box(0, 0, 0, 1, 2, 3, 400).sat() } };
  const dwg = ({ base = P(0, 0, 0), ents = [solid], ...more }, opts = {}) => into((m) => importDWG(m, { header: { INSUNITS: 6 }, blocks: [{ name: '*Model_Space', entities: [{ type: 'INSERT', layer: '0', block: 'S', insert: P(0, 0, 0), scale: P(1, 1, 1), rotation: 0, extrusion: P(0, 0, 1), ...more }] }, { name: 'S', base, entities: ents }] }, 'x', { acis, ...opts }));
  for (const [what, more, lo, hi, vol] of [
    ['placed as drawn', {}, [0, 0, 0], [1, 2, 3], 6],
    ['at a height, twice the size', { insert: P(1, 1, 5), scale: P(2, 2, 2) }, [1, 1, 5], [3, 5, 11], 48],
    ['mirrored: still facing out', { scale: P(-1, 1, 1) }, [-1, 0, 0], [0, 2, 3], 6],
    ['laid on its side', { extrusion: P(1, 0, 0) }, [0, 0, 0], [3, 1, 2], 6],
    ['extrusion straight down', { extrusion: P(0, 0, -1) }, [-1, 0, -3], [0, 2, 0], 6],
    ['a base point with a height, and a scale of 0 in Z counting as 1', { insert: P(0, 0, 5), scale: P(1, 1, 0), base: P(0, 0, 2) }, [0, 0, 3], [1, 2, 6], 6],
  ]) { const r = dwg(more); ok(isBox(r.f, lo, hi) && near(r.vol, vol) && r.r.report.solidsClosed === 1, what, { ...shown(r), closed: r.r.report.solidsClosed }); }
  for (const [what, body] of Object.entries({ 'a cone': F.frustum(2, 1, 0, 3, 400), 'a box with a round hole': F.boxWithHole(4, 1, 2, 400) })) {
    const ents = [{ type: '3DSOLID', layer: '0', acis: { format: 'sat', data: (body.b || body).sat() } }], a = dwg({ ents }), b = dwg({ ents, scale: P(-1, 1, 1), extrusion: P(0, 0.6, 0.8) });
    ok(a.vol > 1 && near(a.vol, b.vol) && b.r.report.solidsClosed === 1, what + ', mirrored on a tilted plane: closed and facing out', { drawn: a.vol, mirrored: b.vol });
  }
  const Q = { layer: '0', extrusion: P(0, 0, 1) };
  for (const [what, e] of Object.entries({
    line: { type: 'LINE', start: P(1, 0, 9), end: P(3, 1, 9) }, 'light polyline': { type: 'LWPOLYLINE', elevation: 9, vertices: [{ x: 1, y: 0, bulge: 1 }, { x: 3, y: 0 }] },
    'old polyline': { type: 'POLYLINE_2D', elevation: 9, vertices: [{ x: 1, y: 0, z: 9, bulge: 1 }, { x: 3, y: 0, z: 9 }] }, '3D polyline': { type: 'POLYLINE_3D', vertices: [P(1, 0, 9), P(3, 1, 9)] },
    circle: { type: 'CIRCLE', center: P(2, 0, 9), radius: 1 }, arc: { type: 'ARC', center: P(2, 0, 9), radius: 1, startAngle: 0, endAngle: Math.PI },
    ellipse: { type: 'ELLIPSE', center: P(2, 0, 9), majorAxis: P(1, 0, 0), ratio: 0.5, startParam: 0, endParam: 2 * Math.PI },
    spline: { type: 'SPLINE', degree: 1, knots: [0, 0, 1, 1], control: [P(1, 0, 9), P(3, 1, 9)] },
    'hatch outline': { type: 'HATCH', elevation: 9, loops: [{ polyline: { closed: true, vertices: [{ x: 1, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 1 }, { x: 1, y: 1 }] } }] },
  })) {
    const r = dwg({ ents: [{ ...Q, ...e }], extrusion: P(0, -1, 0) }, over({ hatch: 'lines' }));
    ok(isBox(r.e, [1, -9, 0], [3, -9, 0]), 'a standing DWG block, at its own height: ' + what, shown(r));
  }
  const T = (type, more) => ({ ...Q, type, insert: P(10, 50, 0), align: P(10, 50, 0), height: 1, value: 'HIHI', rotation: Math.PI / 2, elevation: 0, ...more });
  const down = { insert: P(10, 50, 0), rotation: Math.PI / 2, extrusion: P(0, 0, -1) }, inBlock = dwg({ ...down, ents: [T('TEXT', { insert: P(0, 0, 0), align: P(0, 0, 0), rotation: 0 })] });
  const attr = dwg({ ...down, ents: [], attribs: [T('ATTRIB', { extrusion: P(0, 0, -1), tag: 'TAG', flags: 0 })] });
  ok(near(inBlock.e.lo[0], -10, 1e-2) && near(inBlock.e.lo[1], 50, 1e-2) && isBox(attr.e, inBlock.e.lo, inBlock.e.hi), 'DWG: text in a block seen from below and turned a quarter, and its attribute, fall together', { inBlock: inBlock.e, attr: attr.e });
}

console.log('ModelCraft\'s own DXF and DWG, out and in');
{
  const S = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1], turn = (axis, a) => V.rotation(axis, a);
  const MODELS = {
    'a raised group': V.translation([0, 0, 12]),
    'a tilted group': V.mmul(V.translation([1, 2, 3]), turn(V.norm([1, 2, 0]), 0.7)),
    'a group scaled to a thousandth': S(0.001, 0.001, 0.001),
    'a mirrored and stretched group': V.mmul(V.translation([5, 0, 1]), S(-1, 2, 0.5)),
  };
  const { writeDwg } = await app('dwg/write.js'), { readDwg } = await app('dwg/read.js');
  for (const [what, at] of Object.entries(MODELS)) {
    const m = new Model(), d = m.newDef('group', 'Box');
    addPolygon(d, rectPts([0, 0, 0], [1, 0, 0], [0, 1, 0], 1, 2)); pushPull(d, [...d.faces.keys()][0], 3);
    m.place(m.root, d.id, at);
    const want = facts(m), same = (r) => Math.abs(r.vol / want.vol - 1) < 1e-5 && isBox(r.f, want.f.lo, want.f.hi, 1e-8);
    const a = into((x) => importDXF(x, exportDXF(m, { faces: 'faces' }).text, 'x')), b = into((x) => importDWG(x, readDwg(writeDwg(toDwgModel(m, { faces: 'faces' }).dwg, { version: 'AC1018' }).bytes), 'x'));
    ok(same(a), what + ', DXF', { want: shown(want), got: shown(a) });
    ok(same(b), what + ', DWG', { want: shown(want), got: shown(b) });
  }
}

console.log(`test-modelcraft-drawing-blocks: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
