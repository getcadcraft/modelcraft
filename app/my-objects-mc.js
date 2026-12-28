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
import { mountMyObjects, VIEW_MIME } from './myobjects/my-objects.js';
import { cleanFinishes, finishPolys } from './finishes-mc.js';
import { placeMatrix } from './shapes-shelf-place.js';
import { mmul } from './vec.js';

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
      polys.push({ tri: i / 3, loops: [tri.map((k) => [pos[3 * k] * MM, pos[3 * k + 1] * MM, pos[3 * k + 2] * MM])] });
    }
    return polys.length ? polys : null;
  }
  return null;
}

/**
 * A dropped object stands on its base: the polygons moved so the middle of the body's footprint is (0, 0) and its lowest point is z = 0 (metres), then
 * placeMatrix(point, normal) stands that on the landing. → { polys, size:[w, d, h] } or null.
 */
export function groundPolys(polys) {
  if (!polys || !polys.length) return null;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (const p of polys) for (const l of p.loops) for (const v of l) { x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); z0 = Math.min(z0, v[2]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]); z1 = Math.max(z1, v[2]); }
  if (![x0, y0, z0, x1, y1, z1].every(Number.isFinite)) return null;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { polys: polys.map((p) => ({ ...p, loops: p.loops.map((l) => l.map((v) => [v[0] - cx, v[1] - cy, v[2] - z0])) })), size: [x1 - x0, y1 - y0, z1 - z0] };
}

/** The object's finishes, when its host has them (no Library route serves a sidecar yet: LAB proof). */
async function finishesOf(io, item) {
  const side = io && io.finishes ? await io.finishes() : null;
  return side && item.body?.type === 'mesh' ? cleanFinishes(side, item.body.indices.length / 3) : null;
}

/** ctx: { model, host, t, print, afterHistory, download }. Returns the panel, mounted when first opened. */
export function mountMyObjectsMc(ctx) {
  const { model, host, t, print, afterHistory, download, viewEl = null, dropLanding = null } = ctx;
  let panel = null, wired = false;
  const fileName = (card) => (card.name || 'object').replace(/[^\w .-]+/g, '').trim().slice(0, 60);
  const put = { id: 'model', label: t('myobj.use.model'), title: t('myobj.use.model.title'), run: async (card, io) => {
    const item = await io.item();
    const polys = bodyPolys(item.body);
    if (!polys) return t('myobj.use.model.none', { name: card.name });
    let iid = null;
    const fin = await finishesOf(io, item);
    if (fin) finishPolys(polys, fin);
    model.change(t('myobj.use.model.undo', { name: card.name }), (m) => {
      const d = meshDef(m, polys, m.uniqueName((item.name || card.name || 'Object').slice(0, 60)), 'group');
      d.starter = 'my-object';
      paintFaces(d, [...d.faces].filter(([, f]) => !f.color).map(([id]) => id), '#b8c0c8');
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
  // 0.14 MW.503: a row dragged out of the panel onto the view: the object lands on the face under the pointer, or the ground, base down; one group, one undo step
  async function dropped(e) {
    let d = null; try { d = JSON.parse(e.dataTransfer.getData(VIEW_MIME) || 'null'); } catch { d = null; }
    if (!d || !panel) return;
    e.preventDefault(); e.stopPropagation();
    const land = dropLanding ? dropLanding(e.clientX, e.clientY) : null;
    if (!land) { print(t('myobj.drop.miss')); return; }
    try {
      const item = await panel.item(d), g = groundPolys(bodyPolys(item.body));
      if (!g) { print(t('myobj.use.model.none', { name: d.name })); return; }
      const path = land.path, ctxn = model.context(path) || model.context([]);
      const local = mmul(land.inv || ctxn.inv, placeMatrix(land.p, land.n, land.hintX || [1, 0, 0]));
      let iid = null;
      model.change(t('myobj.use.model.undo', { name: d.name }), (m) => {
        const c = m.context(path) || m.context([]);
        const def = meshDef(m, g.polys, m.uniqueName((item.name || d.name || 'Object').slice(0, 60)), 'group');
        def.starter = 'my-object';
        paintFaces(def, [...def.faces].filter(([, f]) => !f.color).map(([id]) => id), '#b8c0c8');
        iid = m.place(c.def, def.id, local);
      }, ['root']);
      afterHistory();
      if (iid != null) host.setSel([{ t: 'i', id: iid }]);
      print(t('myobj.use.model.done', { name: d.name }));
    } catch (err) { print(err && err.message ? err.message : String(err)); }
  }
  const wire = () => {
    if (wired || !viewEl) return; wired = true;
    viewEl.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes(VIEW_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
    viewEl.addEventListener('drop', dropped);
  };
  return () => { if (!panel) { panel = mountMyObjects({ app: 'modelcraft', t, status: print, uses: [put, file], viewDrag: true }); wire(); } return panel; };
}
