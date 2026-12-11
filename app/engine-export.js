/* SPDX-License-Identifier: Apache-2.0 */
/**
 * engine-export.js — 0.14 CVT.1: Export > STEP, IGES, FreeCAD, SolidWorks, Fusion, Rhino, USD (conversion engine). The model as it is now goes out as
 * flat faces (convert/faceted.js: ModelCraft's model has no other kind; a curve is its facets), in millimeters; each group or component
 * placement is its own body. Loose edges, guides, colors and materials are not written. ModelCraft's own USD export is unchanged.
 */
import { shellsOf, facetedStep, facetedBreps } from './convert/faceted.js';
import { writeCad } from './convert/write-out.js';
import { fcstdArchive } from './convert/fcstd-out.js';
import { apply, det3 } from './vec.js';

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

export async function writeCadFile(cmd, { model, t, print, download, base }) {
  const bodies = bodiesOf(model, base);
  if (!bodies.length) { print(t('convert.write.no_faces')); return; }
  let shells;
  try { shells = shellsOf(bodies); } catch (e) { print(t('convert.write.failed', { name: cmd, error: String((e && e.message) || e) })); return; }
  if (!shells.length) { print(t('convert.write.no_faces')); return; }
  const kind = KIND[cmd];
  await writeCad(kind, { stepText: facetedStep(shells, { name: base }), base, app: 'ModelCraft', t, download, say: print,
    fcstd: kind === 'fcstd' ? () => fcstdArchive(facetedBreps(shells), { label: base }) : null });
}
