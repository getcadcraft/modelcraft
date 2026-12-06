/* SPDX-License-Identifier: Apache-2.0 */
/**
 * my-objects-mc.js: ModelCraft's side of "My objects" (0.13 PO.3; the shared panel is myobjects/my-objects.js, synced from lib/myobjects).
 * Two things a person can do with one of their own Library objects here:
 *   "Put it in the model"  the object's 3D body (a box, or a triangle mesh; millimetres in the object file) becomes one group in the open context,
 *                          standing where the object file puts it (its own x, y, z), in the model's units, one undo step, selected. An object with no 3D body
 *                          (a flat symbol) says so and puts nothing.
 *   "Save the file"        the object back out as <name>.item.json (an app's Library takes it under Files).
 * bodyPolys(body) is DOM-free (tools/modelcraft-test/test-myobjects-mc.mjs): [{loops:[[ [x,y,z]… ]]}] in metres, or null.
 */
import { meshDef, paintFaces } from './model.js';
import { mountMyObjects } from './myobjects/my-objects.js';

const MM = 0.001;   // an object file is in millimetres; a ModelCraft model is in metres
const MAX_TRIS = 200000;
const num = (v) => (Number.isFinite(v) ? v : 0);

/** The body of an object file as polygons in metres (outward, counter-clockwise), or null when it has none. */
export function bodyPolys(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.type === 'box') {
    const w = Number(body.w), d = Number(body.d), h = Number(body.h);
    if (!(w > 0 && d > 0 && h > 0)) return null;
    const x0 = num(body.x) * MM, y0 = num(body.y) * MM, z0 = num(body.z) * MM, x1 = x0 + w * MM, y1 = y0 + d * MM, z1 = z0 + h * MM;
    const P = (x, y, z) => [x, y, z];
    const q = (a, b, c, e) => ({ loops: [[a, b, c, e]] });
    return [
      q(P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0)),   // bottom, seen from below
      q(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)),   // top
      q(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)),   // front (low y)
      q(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)),   // right
      q(P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1)),   // back
      q(P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1)),   // left
    ];
  }
  if (body.type === 'mesh' && Array.isArray(body.positions) && Array.isArray(body.indices)) {
    const pos = body.positions, idx = body.indices, n = Math.floor(pos.length / 3);
    if (!n || idx.length < 3 || idx.length / 3 > MAX_TRIS) return null;
    const polys = [];
    for (let i = 0; i + 2 < idx.length; i += 3) {
      const tri = [idx[i], idx[i + 1], idx[i + 2]];
      if (tri.some((k) => !Number.isInteger(k) || k < 0 || k >= n)) continue;
      polys.push({ loops: [tri.map((k) => [pos[3 * k] * MM, pos[3 * k + 1] * MM, pos[3 * k + 2] * MM])] });
    }
    return polys.length ? polys : null;
  }
  return null;
}

/** ctx: { model, host, t, print, afterHistory, download }. Returns the panel, mounted when first opened. */
export function mountMyObjectsMc(ctx) {
  const { model, host, t, print, afterHistory, download } = ctx;
  let panel = null;
  const fileName = (card) => (card.name || 'object').replace(/[^\w .-]+/g, '').trim().slice(0, 60);
  const put = { id: 'model', label: t('myobj.use.model'), title: t('myobj.use.model.title'), run: async (card, io) => {
    const item = await io.item();
    const polys = bodyPolys(item.body);
    if (!polys) return t('myobj.use.model.none', { name: card.name });
    let iid = null;
    model.change(t('myobj.use.model.undo', { name: card.name }), (m) => {
      const d = meshDef(m, polys, m.uniqueName((item.name || card.name || 'Object').slice(0, 60)), 'group');
      d.starter = 'my-object';
      paintFaces(d, [...d.faces.keys()], '#b8c0c8');
      iid = m.place(m.context([]).def, d.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    }, ['root']);
    afterHistory();
    host.path = [];
    if (iid != null) host.setSel([{ t: 'i', id: iid }]);
    io.close();
    return t('myobj.use.model.done', { name: card.name });
  } };
  const file = { id: 'file', label: t('myobj.use.file'), title: t('myobj.use.file.title'), run: async (card, io) => {
    const item = await io.item();
    download(new Blob([JSON.stringify(item, null, 1)], { type: 'application/json' }), fileName(card) + '.item.json');
    return t('myobj.use.file.done', { name: card.name });
  } };
  return () => panel || (panel = mountMyObjects({ app: 'modelcraft', t, status: print, uses: [put, file] }));
}
