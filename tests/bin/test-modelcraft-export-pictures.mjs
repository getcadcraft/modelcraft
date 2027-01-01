#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-export-pictures.mjs: faces painted with pictures in glTF, OBJ and FBX files. One picture is one material,
 * however it lies on the faces; two pictures of one name are two files; and every face has its picture, lying as it did, when the
 * file is opened again. Without a browser.
 */
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.MC_APP || path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const M = await load('model.js'), V = await load('vec.js'), { Mesh } = await load('mesh.js');
const GW = await load('io/gltf-write.js'), GR = await load('io/gltf-read.js'), GI = await load('io/gltf-import.js'), OB = await load('io/obj.js'), FX = await load('io/fbx-export.js'), FP = await load('io/fbx-parse.js'), FI = await load('io/fbx-import.js');

let pass = 0, fail = 0;
const ok = (c, what, got = '') => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (got === '' ? '' : ' - ' + got)); } };

/** A small PNG of its own for every `seed`. */
function png(seed) {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const chunk = (type, data) => {
    const o = Buffer.alloc(12 + data.length);
    o.writeUInt32BE(data.length, 0); o.write(type, 4, 'latin1'); data.copy(o, 8);
    let c = 0xffffffff;
    for (const x of o.subarray(4, 8 + data.length)) c = table[(c ^ x) & 255] ^ (c >>> 8);
    o.writeUInt32BE(~c >>> 0, 8 + data.length);
    return o;
  };
  const head = Buffer.alloc(13), rows = Buffer.alloc(8 * 25);
  head.writeUInt32BE(8, 0); head.writeUInt32BE(8, 4); head[8] = 8; head[9] = 2;
  for (let i = 0; i < rows.length; i++) rows[i] = i % 25 ? (i * seed * 37) & 255 : 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}

/**
 * Boxes side by side, 3 m apart. `looks`: for each box the number of its picture, or a color. The picture lies differently on four
 * faces of six, as it does on faces that came with a model from another program.
 */
function boxes(names, looks) {
  const m = new M.Model();
  m.change('boxes', () => {
    const ids = names.map((name, i) => m.addImage({ name, mime: 'image/png', data: png(i + 1), avg: '#aa5544' }));
    looks.forEach((look, i) => {
      const d = m.newDef('group', 'Box ' + i);
      M.addPolygon(d, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 0, 1]);
      M.pushPull(d, [...d.faces.keys()][0], 1);
      let k = 0;
      for (const f of d.faces.values()) f.color = typeof look === 'string' ? look : M.imagePaint(ids[look], [1, 0.5, 0.25, 0.0625 * (k % 4)], [0.25, -0.5, 1, 0.125 * i + 0.03125 * (k++ % 4)], '#aa5544');
      m.place(m.root, d.id, V.translation([3 * i, 0, 0]));
    });
  });
  return m;
}
/**
 * The picture (its bytes; `plain`: its average color, which is what FBX files carry) and the place in it, at every corner of every triangle:
 * {point and the face's direction → 'picture u v'}, u and v without whole copies.
 */
function looks(m, plain = false) {
  const at = new Map(), frac = (x) => { const r = Math.round((x - Math.floor(x)) * 1000); return r === 1000 ? 0 : r; };
  const put = (p, n, paint, uv) => {
    const im = paint && M.isImagePaint(paint) && !plain ? m.images.get(M.imageId(paint)) : null, place = plain && uv && M.paintHex(paint) === '#aa5544' ? ' ' + uv.map(frac) : '';
    at.set([...p, ...n].map((x) => Math.round(x * 100) + 0).join(), im ? im.data.slice(-60, -20) + ' ' + uv.map(frac) : paint ? M.paintHex(paint) + place : '-');
  };
  m.walk((d, wm, _path, pc) => {
    if (d.mesh) {
      const T = d.mesh.triangulate(), UV = d.mesh.attrArray('uv'), P = d.mesh.P;
      for (let t = 0; t < T.n; t++) {
        const hs = [0, 1, 2].map((k) => T.tri[t * 3 + k]), ps = hs.map((h) => Array.from(P.slice(d.mesh.hV[h] * 3, d.mesh.hV[h] * 3 + 3)));
        const world = ps.map((p) => V.apply(wm, p)), n = V.norm(V.cross(V.sub(world[1], world[0]), V.sub(world[2], world[0]))), paint = d.mesh.facePaint(T.face[t]) || pc;
        world.forEach((p, k) => put(p, n, paint, UV ? [UV[hs[k] * 2], UV[hs[k] * 2 + 1]] : paint && M.isImagePaint(paint) ? M.imageUV(paint, ps[k]) : null));
      }
    } else for (const f of d.faces.values()) {
      const paint = f.color || pc;
      for (const tr of M.faceTris(d, f)) {
        const ps = tr.map((v) => d.verts.get(v)), world = ps.map((p) => V.apply(wm, p)), n = V.norm(V.cross(V.sub(world[1], world[0]), V.sub(world[2], world[0])));
        world.forEach((p, k) => put(p, n, paint, paint && M.isImagePaint(paint) ? M.imageUV(paint, ps[k]) : null));
      }
    }
  });
  return at;
}
const different = (a, b) => [...a].filter(([k, x]) => b.get(k) !== x).length + Math.max(0, b.size - a.size);
const into = (read) => { const m = new M.Model(); m.change('open', (x) => { const r = read(x); x.place(x.root, r.def.id, V.ident()); }); return m; };

const FILES = {
  glTF: {
    write: (m) => { const r = GW.exportGltf(m), b = Buffer.from(r.bytes || r.glb || r); return { b, materials: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).materials.length }; },
    read: async ({ b }) => { const scene = await GR.readGltf(new Uint8Array(b)); return into((m) => GI.importGltfScene(m, scene, 'back')); },
  },
  OBJ: {
    write: (m) => { const r = OB.exportObj(m, { base: 'boxes' }); return { r, materials: r.mtl.split('newmtl ').length - 1, files: r.images.map((i) => i.name.toLowerCase()) }; },
    read: async ({ r }) => {
      // a folder holds one file of a name, whatever its capitals
      const folder = new Map([[r.mtlName, new TextEncoder().encode(r.mtl)], ...r.images.map((i) => [i.name.toLowerCase(), i.bytes])]);
      const obj = await OB.readObj(new TextEncoder().encode(typeof r.obj === 'string' ? r.obj : await r.obj.text()), { resolve: (n) => folder.get(n) || folder.get(n.toLowerCase()) || null });
      return into((m) => OB.importObj(m, obj, 'back'));
    },
  },
  FBX: {
    plain: true,
    write: (m) => { const r = FX.exportFbx(m); return { b: r.bytes, materials: r.report.materials }; },
    read: async ({ b }) => { const scene = await FI.readFbxScene(FP.parseFbx(b)); return into((m) => FI.importFbx(m, scene, 'back')); },
  },
};
for (const [kind, F] of Object.entries(FILES)) {
  // one picture on eighteen faces, each time lying differently, beside a plain color
  const one = boxes(['brick.png'], [0, 0, 0, '#3c2810']), file = F.write(one);
  ok(file.materials === 2, kind + ': one picture and one color are two materials', file.materials);
  let n = different(looks(one, F.plain), looks(await F.read(file), F.plain));
  ok(!n, kind + ': every face has its ' + (F.plain ? 'color, and the place in its picture,' : 'picture') + ' as it lay, when the file is opened again', n + ' corners differ');
  // pictures often share a name: image.png, texture.jpg
  const names = boxes(['image.png', 'image.png', 'Image.PNG', 'im age.png'], [0, 1, 2, 3, 1]), many = F.write(names);
  ok(many.materials === 4, kind + ': four pictures are four materials', many.materials);
  if (many.files) ok(new Set(many.files).size === 4, kind + ': pictures of one name are files of their own', many.files.join());
  n = different(looks(names, F.plain), looks(await F.read(many), F.plain));
  ok(!n, kind + ': and each face has its own one when the file is opened again', n + ' corners differ');
}
{
  // a mesh painted with two pictures, and a component whose copies inherit one
  const m = boxes(['brick.png', 'wood.png'], [0]);
  m.change('mesh', () => {
    const [a, b] = [...m.images.keys()], mesh = Mesh.fromLists([[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0]], [[0, 1, 4, 3], [1, 2, 5, 4]]);
    [0, 1].forEach((f) => mesh.setFaceMat(f, mesh.paintIndex(M.imagePaint([a, b][f], [1, 0, 0, 0.25], [0, 1, 0, 0], '#aa5544'))));
    const d = m.newMeshDef(mesh, 'Sheet');
    m.place(m.root, d.id, V.translation([0, 5, 0]));
  });
  for (const [kind, F] of Object.entries(FILES)) ok(F.write(m).materials === 2, kind + ': a mesh and a group with the same picture share its material', F.write(m).materials);
}
{
  // faces of a picture that is not in the model any more have its average color: two of them, two materials
  const m = boxes(['brick.png'], [0]);
  m.change('lost', () => { let k = 0; for (const d of m.defs.values()) for (const f of d.faces.values()) f.color = M.imagePaint('gone', [1, 0, 0, 0], [0, 1, 0, 0], k++ % 2 ? '#aa5544' : '#3366cc'); });
  for (const [kind, F] of Object.entries(FILES)) {
    const file = F.write(m), n = different(looks(m), looks(await F.read(file)));
    ok(file.materials === 2, kind + ': two colors of a lost picture are two materials', file.materials);
    ok(!n, kind + ': and each face of the box has its own color when the file is opened again', n + ' corners differ');
  }
}
{
  // many pictures of one name, not in Latin letters
  const many = Array.from({ length: 130 }, (_, i) => i), m = boxes(many.map(() => 'кирпич.png'), many), n = different(looks(m), looks(await FILES.OBJ.read(FILES.OBJ.write(m))));
  ok(!n, 'OBJ: 130 pictures of one name, and each face has its own one', n + ' corners differ');
}
/** Sheets of one painted picture with baked maps. `sheets`: [which baked picture, the sets of coordinates it has]; the maps are read through the last set. */
function baked(sheets) {
  const m = new M.Model();
  m.change('sheets', () => {
    const pic = m.addImage({ name: 'wood.png', mime: 'image/png', data: png(1), avg: '#aa5544' }), light = [2, 3].map((n) => m.addImage({ name: 'light ' + n, mime: 'image/png', data: png(n) }));
    sheets.forEach(([which, sets], i) => {
      const mesh = Mesh.fromLists([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [[0, 1, 2, 3]]);
      mesh.setFaceMat(0, mesh.paintIndex(M.imagePaint(pic, [1, 0, 0, i / 8], [0, 1, 0, 0], '#aa5544')));
      for (const set of sets) { mesh.addAttr(set, 'corner', 2); mesh.attrArray(set).fill(set === 'uv' ? 0.25 : 0.75); }
      const d = m.newMeshDef(mesh, 'Sheet ' + i);
      d.maps = { occlusion: light[which], ...(sets.at(-1) === 'uv' ? {} : { set: sets.at(-1) }) };
      m.place(m.root, d.id, V.translation([3 * i, 0, 0]));
    });
  });
  return m;
}
/** Each sheet's baked picture and the place in it its maps are read at, in the order the sheets lie. */
const light = (m) => {
  const out = [];
  m.walk((d, wm) => { if (d.mesh && d.maps) out.push([wm[12] + d.mesh.P[0], m.images.get(d.maps.occlusion).data.slice(-60, -20) + ' ' + [...new Set(Array.from(d.mesh.attrArray(d.maps.set || 'uv').slice(0, d.mesh.nh * 2), (x) => Math.round(x * 100)))]]); });
  return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
};
for (const [what, sheets, count] of [
  ['one baked picture', [[0, ['uv']], [0, ['uv']]], 1], ['two baked pictures', [[0, ['uv']], [1, ['uv']]], 2], ['maps in the second set', [[0, ['uv', 'uv.1']], [1, ['uv', 'uv.1']]], 2],
  ['one sheet without a first set', [[0, ['uv.1']], [0, ['uv', 'uv.1']]], 1], ['the other sheet without a first set', [[0, ['uv', 'uv.1']], [0, ['uv.1']]], 1],
]) for (const kind of ['glTF', 'FBX']) {
  const m = baked(sheets), file = FILES[kind].write(m), was = light(m).join(' | '), now = light(await FILES[kind].read(file)).join(' | ');
  ok(file.materials === count, `${kind}, ${what}: materials for two sheets with one painted picture`, file.materials);
  ok(was === now, `${kind}, ${what}: each sheet's baked map is read where it was`, now + ' for ' + was);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
