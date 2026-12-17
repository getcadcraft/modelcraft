/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/soft-mc.js — soft shapes on the page: make a soft object, its Entity info, the tool, Convert to mesh.
 * `softHost(env)` is set once by modelcraft.js; the context menu and the Mesh workspace call the returned functions.
 */
import { Mesh } from '../mesh.js';
import { softMesh } from './soft-mesh.js';
import { newShape } from './field.js';
import { softPanel } from './soft-panel.js';
import { pickedShape, pickShape } from './soft-tool.js';
import { t } from '../i18n.js';
import { formatLength, parseLength } from '../units.js';

let env = null;   // {model, host, cam, tools, view, el, print, modEval, placeMesh, selectPlacement, scheduleInfo, toModel()}
export function softHost(e) { env = e; }

const niceSize = (x) => { if (!(x > 0)) return 1; const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };

/** A new soft object (one ball) at the view's centre on the ground, picked, with the tool on. */
export function addSoftObject() {
  const { model, cam, view, placeMesh, selectPlacement } = env;
  env.toModel();
  const r = niceSize(cam.height ? cam.height / 8 : (cam.pixelSize() * view.h) / 8) / 2;
  const soft = { blend: r * 0.3, fineness: 64, shapes: [newShape('ball', [0, 0, r], r, 1)] };
  const path = placeMesh(new Mesh(), t('app.soft.name'), { soft, label: t('app.soft.undo.new') });
  if (!path) return;
  selectPlacement(path);
  pickShape(model.context(path).def.id, 1);
  startSoft(path);
  env.print(t('app.soft.added'));
}

export function startSoft(path) {
  const { tools, scheduleInfo, view } = env;
  tools.set('softedit', { path });
  scheduleInfo(); view.invalidate();
}

/** The object becomes a mesh made at its own fineness (modifiers stay on top), one undo step. */
export function softToMesh(defId) {
  const { model, print, tools, view, scheduleInfo } = env;
  const d = model.def(defId);
  if (!d?.soft) return false;
  const made = softMesh(d.soft);
  if (!made.faceCount) { print(t('app.soft.err.empty')); return false; }
  if (tools.name === 'softedit') tools.set('select');
  try {
    model.meshEdit(defId, t('app.soft.undo.to_mesh'), (me, dd) => {
      const all = [];
      for (let f = 0; f < me.nf; f++) if (!me.faceDead(f)) all.push(f);
      if (all.length) me.removeFaces(all);
      me.appendMesh(made);
      dd.soft = null;
    });
  } catch (e) { print(e.message); return false; }
  view.builtFor = null; scheduleInfo(); view.invalidate();
  print(t('app.soft.to_mesh.done', { faces: made.faceCount }));
  return true;
}

/** The Entity info section of a soft object placed at `path`. */
export function softSection(defId, path) {
  const { model, tools, view, modEval, scheduleInfo, el, print } = env;
  const def = model.def(defId);
  const editing = tools.name === 'softedit' && tools.tool.defId === defId;
  const redraw = () => { view.builtFor = null; if (tools.name === 'softedit') tools.tool.show(); scheduleInfo(); view.invalidate(); };
  const faces = def.shown.faceCount;
  if (editing) tools.tool.show();
  return softPanel({
    def, el, t, units: model.units, formatLength, parseLength, print, faces, ms: modEval.softMs.get(defId),
    picked: pickedShape(defId), editing,
    pick: (id) => { pickShape(defId, id); redraw(); },
    edit: () => { if (editing) tools.set('select'); else startSoft(path); redraw(); },
    change: (label, fn) => { model.change(label, (m) => { const d = m.def(defId), next = structuredClone(d.soft); fn(next); d.soft = next; }, [defId]); redraw(); },
  });
}
