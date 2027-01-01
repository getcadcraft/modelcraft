/* SPDX-License-Identifier: Apache-2.0 */
/**
 * engine-export.js — 0.14 CVT.1: Export > STEP, IGES, FreeCAD, SolidWorks, Fusion, Rhino, USD (conversion engine). The model as it is now goes out as
 * flat faces (convert/faceted.js: ModelCraft's model has no other kind; a curve is its facets), in millimeters; each group or component
 * placement is its own body. Loose edges, guides, colors and materials are not written
 * (.3dm, MW.948: paint colors and tags are, see meshesOf). ModelCraft's own USD export is unchanged.
 * MW.1740: the STEP file itself is in the model's unit (step-unit.js); what the engine turns into another format stays in millimeters.
 */
import { inUnit, stepUnitOf } from './step-unit.js';
import { shellsOf, facetedStep, facetedBreps } from './convert/faceted.js';
import { writeCad } from './convert/write-out.js';
import { fcstdArchive } from './convert/fcstd-out.js';
import { apply, det3 } from './vec.js';
import { faceTris, paintHex } from './model.js';
import { write3dm, nestedLayers } from './io/3dm/write.js';

const KIND = { step: 'step', iges: 'iges', fcstd: 'fcstd', sldprt: 'sldprt', f3d: 'f3d', '3dm': 'rhino', 'usd-exact': 'usd' };

/** The model's faces in millimeters, a body per placed definition (meters in the model). */
export function bodiesOf(model, name) {
  const bodies = [];
  model.walk((d, wm, path) => {
    if (!d.faces.size) return;
    const mirror = det3(wm) < 0;
    const at = (p) => apply(wm, p).map((v) => v * 1000);
    const faces = [...d.faces.values()].map((face) => ({ loops: face.loops.map((l) => { const ps = l.map((v) => at(d.verts.get(v))); return mirror ? ps.reverse() : ps; }) }));
    bodies.push({ name: (path.length ? d.name : '') || name, faces });
  });
  return bodies;
}

/** MW.948: the model as .3dm meshes in millimeters: per placed definition, one mesh for each paint color on it (its own, else the
 *  placement's), named for it, on a layer named for the nearest tag (layer 0 without one). → { objects, layers, triangles } */
export function meshesOf(model, name) {
  const objects = [], layers = [{ name: 'Default' }];
  let triangles = 0;
  const layerOf = (path) => {
    let def = model.root, tag = null;
    for (const iid of path) { const inst = def?.insts.get(iid); tag = inst?.tag || tag; def = inst && model.defs.get(inst.def); }
    if (!tag) return 0;
    let i = layers.findIndex((l, n) => n && l.name === tag);
    if (i < 0) { const color = rgb(model.tag(tag)?.color); i = layers.push({ name: tag, ...(color ? { color } : {}) }) - 1; }
    return i;
  };
  // 0.16 MW.1340: the placement's own name, and its user text with that of the groups around it (the inner key wins)
  const said = (path) => {
    let def = model.root, inst = null;
    const text = new Map();
    for (const iid of path) { inst = def?.insts.get(iid); for (const x of inst?.userText || []) text.set(x.key, x); def = inst && model.defs.get(inst.def); }
    return { name: inst?.name || '', userText: [...text.values()].map((x) => ({ ...x })) };
  };
  model.walk((d, wm, path, inherited) => {
    if (!d.faces.size) return;
    const mirror = det3(wm) < 0, byPaint = new Map(), layer = layerOf(path), own = said(path);
    for (const face of d.faces.values()) {
      const paint = face.color || inherited, hex = paint ? paintHex(paint) : '';
      let g = byPaint.get(hex);
      if (!g) byPaint.set(hex, g = { at: new Map(), positions: [], indices: [] });
      const vertex = (v) => {
        let i = g.at.get(v);
        if (i === undefined) { i = g.positions.length / 3; g.at.set(v, i); for (const x of apply(wm, d.verts.get(v))) g.positions.push(x * 1000); }
        return i;
      };
      for (const [a, b, c] of faceTris(d, face)) g.indices.push(vertex(a), vertex(mirror ? c : b), vertex(mirror ? b : c));
    }
    for (const [hex, g] of byPaint) {
      if (!g.indices.length) continue;
      triangles += g.indices.length / 3;
      const color = rgb(hex);
      objects.push({ type: 'mesh', name: own.name || (path.length ? d.name : '') || name, layer, ...(color ? { color } : {}), ...(own.userText.length ? { userText: own.userText } : {}), positions: g.positions, indices: g.indices });
    }
  });
  // 0.16 MW.1340: a tag that came from a nested layer ("A::B") goes back as that tree
  const tree = nestedLayers(layers);
  for (const o of objects) o.layer = tree.map[o.layer];
  return { objects, layers: tree.layers, triangles };
}
const rgb = (hex) => (/^#[0-9a-f]{6}$/i.test(hex || '') ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : null);

export async function writeCadFile(cmd, { model, t, print, download, base }) {
  if (cmd === '3dm') {   // MW.948: our own writer (ModelCraft's faces are flat: they go as meshes; its exact surfaces are saved from the Surfaces workspace)
    try {
      const { objects, layers, triangles } = meshesOf(model, base);
      if (!objects.length) { print(t('convert.write.no_faces')); return; }
      download(write3dm({ application: 'ModelCraft', layers, objects, userText: model.docUserText }), base + '.3dm', 'application/octet-stream');
      print(t('app.export.3dm_done', { file: base + '.3dm', meshes: objects.length, triangles }));
    } catch (e) { print(t('app.export.3dm_failed', { error: String((e && e.message) || e) })); }
    return;
  }
  const bodies = bodiesOf(model, base);
  if (!bodies.length) { print(t('convert.write.no_faces')); return; }
  let shells;
  try { shells = shellsOf(bodies); } catch (e) { print(t('convert.write.failed', { name: cmd, error: String((e && e.message) || e) })); return; }
  if (!shells.length) { print(t('convert.write.no_faces')); return; }
  const kind = KIND[cmd];
  let stepText = facetedStep(shells, { name: base }), say = print;
  if (kind === 'step') {   // MW.1740: the unit is the last thing done to the text, so the engine reads back the very file that is saved
    const r = inUnit(stepText, stepUnitOf(model));
    stepText = r.text;
    if (r.why) say = (m) => print(m + ' ' + t('app.export.step_mm_kept', { why: r.why }));
  }
  await writeCad(kind, { stepText, base, app: 'ModelCraft', t, download, say,
    fcstd: kind === 'fcstd' ? () => fcstdArchive(facetedBreps(shells), { label: base }) : null });
}
