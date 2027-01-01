/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the strings here are names written into the file ("Default", "Colour 8a1c1c"), never shown. */
/**
 * fbx-export.js — ModelCraft → FBX binary 7.4 (0.13 ORS5.2, lane mw-fbx). DOM-free; the file itself is written by cc-fbx
 * (./fbx-write.js, canonical copy lib/fbx/fbx-write.js, `node tools/fbx/sync.mjs`).
 *
 *   exportFbx(model, { name, gameSet, up }) → { bytes: Uint8Array, report, pictures: [{name, bytes}] }
 *   up (0.16 MW.1104): 'Z' writes the file Z up (UpAxis 2, nothing turned: the model is Z up); anything else writes it Y up, as before. report.up says which.
 *   pictures (MW.633): the normal, occlusion and colour pictures of meshes with baked maps, also inside the .fbx (NormalMap,
 *   AmbientColor = occlusion, DiffuseColor), for the caller to save beside it.
 *   gameSet (0.14 MW.149): true writes levels of detail and collision shapes also on hidden tags, false leaves them out.
 *
 * - Hierarchy: one group node for the model (its name), then a node per placement of a group or component, as nested as the model
 *   (an instance's own matrix is its node's matrix, so components stay shared: one Geometry used by every placement of it). A
 *   definition that holds faces of its own is a mesh node. Hidden placements (Hide, tags switched off) and hidden faces are left out.
 * - Meshes: push/pull faces triangulated with their soft-edge normals; mesh definitions (MD.1) by Mesh.triangulate with their corner
 *   normals and `uv` layer. Vertices are split where a normal or a uv differs. A mesh's `color` layer goes out as vertex colors. Image paints get UVs from the face's placement.
 * - Materials: one per paint; the base colour is the paint's colour as shown (library material → its colour; imported picture → its
 *   average colour; the picture itself is written only on a mesh with baked maps). Unpainted faces take "Default".
 * - Units: the model's own display unit (UnitScaleFactor says how long it is); axes: the model is Z up, the file is Y up.
 */
import { faceTris, faceNormal, smoothNormals, paintHex, paintMaterial, isImagePaint, isMaterialPaint, imageId, imageUV } from '../model.js';
import { norm, len } from '../vec.js';
import { writeFbx, unitOf } from './fbx-write.js';
import { setMembers, leaveOutMember } from '../game-set-names.js';   // 0.14 MW.149
import { cornerColor } from '../mesh/paint.js';   // 0.14 MW.140: painted corner colors

const hex3 = (h) => { const n = parseInt(String(h).slice(1, 7), 16); return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) : [0.8, 0.8, 0.8]; };
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const unb64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

export function exportFbx(model, { name = 'Model', date = new Date(), gameSet, up } = {}) {
  const report = { objects: 0, placements: 0, triangles: 0, materials: 0, textures: 0, hidden: 0 };
  const materials = [];            // fbx-write materials
  const matOf = new Map();         // paint ('' = none) → material id
  // colored: a mesh with painted corner colors; its unpainted faces get a white material, so the colors read true
  // MW.633: pictures written for meshes with baked maps: image id → {id, name, bytes}
  const pictures = new Map(), taken = new Set();
  const picture = (imId) => {
    let p = pictures.get(imId);
    if (p) return p;
    const im = model.images?.get(imId);
    if (!im?.data) return null;
    const ext = im.mime === 'image/jpeg' ? '.jpg' : im.mime === 'image/webp' ? '.webp' : '.png';
    const stem = String(im.name || imId).replace(/\.(png|jpe?g|webp)$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim() || imId;
    let file = stem + ext;
    for (let n = 2; taken.has(file.toLowerCase()); n++) file = stem + ' ' + n + ext;
    taken.add(file.toLowerCase());
    p = { id: imId, name: file, bytes: unb64(im.data) };
    pictures.set(imId, p);
    return p;
  };
  const texturesOf = (paint, maps) => {
    if (!maps) return [];
    const out = [], add = (slot, imId, uvSet) => { if (picture(imId)) out.push({ slot, image: imId, uvSet }); };
    if (paint && isImagePaint(paint)) add('DiffuseColor', imageId(paint), 'UVMap');
    if (maps.normal) add('NormalMap', maps.normal, maps.uvSet);
    if (maps.occlusion) add('AmbientColor', maps.occlusion, maps.uvSet);
    return out;
  };
  const material = (paint, colored = false, maps = null) => {
    const k = (paintMaterial(paint) || (colored ? '*' : '')) + (maps ? '|bk:' + (maps.normal || '') + '|' + (maps.occlusion || '') + '|' + maps.uvSet : '');
    if (matOf.has(k)) return matOf.get(k);
    const hex = paint ? paintHex(paint) : null;
    const nm = !paint ? 'Default' : isImagePaint(paint) ? 'Texture ' + (model.images?.get(imageId(paint))?.name || imageId(paint)).replace(/\.[a-z]+$/i, '') : isMaterialPaint(paint) ? 'Material ' + paint.slice(4) : 'Colour ' + paint.slice(1).toLowerCase();
    if (paint && isImagePaint(paint)) report.textures++;
    const id = 'm' + materials.length;
    const textures = texturesOf(paint, maps);
    materials.push({ id, name: nm, color: hex ? hex3(hex) : colored ? [1, 1, 1] : [0.8, 0.8, 0.8], ...(textures.length ? { textures } : {}) });
    matOf.set(k, id);
    report.materials++;
    return id;
  };

  const meshes = [];
  const meshOf = new Map();        // def id | inherited colour → { id, materials: [ids] } | null (nothing to draw)

  /** One definition's triangles, vertices split by (point, normal, uv). */
  function build(d, pc) {
    const positions = [], normals = [], uvs = [], uvs2 = [], colors = [], indices = [], triPaint = [];
    const UV1 = d.mesh ? d.mesh.attrArray('uv.1') : null;   // 0.14 MW.141: the second set (baked light)
    const COL = d.mesh ? d.mesh.attrArray('color') : null;
    const keys = new Map();
    let anyUv = false;
    const vert = (p, n, uv, col, uv2) => {
      const k = p.map(r6).join(',') + '|' + n.map(r6).join(',') + '|' + (uv ? uv.map(r6).join(',') : '') + (col ? '|' + col.join(',') : '') + (uv2 ? '|2:' + uv2.map(r6).join(',') : '');
      let i = keys.get(k);
      if (i === undefined) { i = positions.length / 3; keys.set(k, i); positions.push(p[0], p[1], p[2]); normals.push(n[0], n[1], n[2]); uvs.push(uv ? uv[0] : 0, uv ? uv[1] : 0); if (uv) anyUv = true; if (col) colors.push(...col); if (uv2) uvs2.push(uv2[0], uv2[1]); }
      return i;
    };
    if (d.mesh) {
      const M = d.mesh;
      const NC = M.cornerNormals();
      const UV = M.attrArray('uv');
      const T = M.triangulate();
      for (let t = 0; t < T.n; t++) {
        const paint = M.facePaint(T.face[t]) || pc || null;
        const img = paint && isImagePaint(paint);
        const tri = [];
        for (let c = 0; c < 3; c++) {
          const h = T.tri[t * 3 + c], v = M.hV[h];
          const p = [M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]];
          const uv2 = UV1 ? [UV1[h * 2], UV1[h * 2 + 1]] : null;
          // the format numbers sets from the first: a mesh with only a second set writes it as the first too
          const uv = UV ? [UV[h * 2], UV[h * 2 + 1]] : img ? imageUV(paint, p) : uv2;
          tri.push(vert(p, norm([NC[h * 3], NC[h * 3 + 1], NC[h * 3 + 2]]), uv, COL ? cornerColor(COL, h) : null, uv2));
        }
        if (tri[0] === tri[1] || tri[1] === tri[2] || tri[0] === tri[2]) continue;
        indices.push(...tri); triPaint.push(paint || '');
      }
    } else {
      const smooth = smoothNormals(d);
      for (const [fid, f] of d.faces) {
        if (f.hidden) continue;
        const n0 = faceNormal(d, f);
        if (!len(n0)) continue;
        const paint = f.color || pc || null;
        const img = paint && isImagePaint(paint);
        const pieces = f.loops.length === 1 && f.loops[0].length === 3 ? [f.loops[0]] : faceTris(d, f);
        for (const loop of pieces) {
          const tri = loop.map((v) => {
            const p = d.verts.get(v);
            return vert(p, norm(smooth.get(fid + '|' + v) || n0), img ? imageUV(paint, p) : null);
          });
          indices.push(...tri); triPaint.push(paint || '');
        }
      }
    }
    if (!indices.length) return null;
    const order = [];
    const slot = new Map();
    // MW.633: baked maps go on every material of the mesh, naming the UV set they were baked into
    // (a mesh without a first set has the picture's coordinates there)
    const second = d.mesh && d.maps?.set === 'uv.1' && !!UV1, first = !!(second && d.mesh.attrArray('uv'));
    const mapsOf = (p) => (d.mesh && d.maps ? { ...d.maps, uvSet: first || (second && p && isImagePaint(p)) ? 'LightMapUV' : 'UVMap' } : null);
    for (const p of triPaint) if (!slot.has(p)) {
      const id = material(p, !!COL, mapsOf(p)), at = order.indexOf(id);   // paints with one image share a material
      slot.set(p, at < 0 ? order.push(id) - 1 : at);
    }
    const id = 'g' + meshes.length;
    meshes.push({ id, name: d.name || name, positions, normals, uvs: anyUv ? uvs : undefined, uvs2: UV1 ? uvs2 : undefined, colors: COL ? colors : undefined, indices, triMaterial: order.length > 1 ? triPaint.map((p) => slot.get(p)) : undefined });
    report.triangles += indices.length / 3;
    return { id, materials: order };
  }

  const nodes = [];
  const off = model.hiddenTags();
  const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const visit = (d, parent, matrix, label, pc, depth) => {
    let m = null;
    const key = d.id + '|' + (pc || '');
    if (!meshOf.has(key)) meshOf.set(key, build(d, pc));
    m = meshOf.get(key);
    const node = { name: label, parent, matrix };
    if (m) { node.mesh = m.id; node.materials = m.materials; report.objects++; }
    nodes.push(node);
    const me = nodes.length - 1;
    if (depth > 32) return;
    const members = setMembers(model, d);
    for (const [iid, inst] of d.insts) {
      if (inst.hidden || (members.has(iid) ? leaveOutMember(inst, gameSet, off) : inst.tag && off.has(inst.tag))) { report.hidden++; continue; }
      const child = model.defs.get(inst.def);
      if (!child) continue;
      report.placements++;
      visit(child, me, inst.m || ident, inst.name || child.name || 'Group', inst.color || pc, depth + 1);
    }
  };
  visit(model.root, -1, ident, name, null, 0);

  const out = writeFbx({
    name, up: 'Z', unit: unitOf(model.units), materials, meshes, nodes, images: [...pictures.values()],
  }, { date, creator: 'ModelCraft', outUp: up === 'Z' ? 'Z' : 'Y' });
  return { bytes: out.bytes, pictures: [...pictures.values()].map(({ name: file, bytes }) => ({ name: file, bytes })), report: { ...report, up: up === 'Z' ? 'Z' : 'Y', nodes: out.report.nodes, units: out.report.units, unitScaleFactor: out.report.unitScaleFactor, sheared: out.report.sheared, baked: out.report.baked, mirrored: out.report.mirrored } };
}
