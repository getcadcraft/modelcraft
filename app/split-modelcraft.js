/* SPDX-License-Identifier: Apache-2.0 */
/** split-modelcraft.js — 0.17 ORS4.33: ModelCraft's side of the views side by side (split-views.js). */
import { mountSplitViews } from './split-views.js';
import { VIEWS } from './camera.js';

const Z = [0, 0, 1];
// top and bottom look along the up axis, so their own up is the green axis
const DIRS = Object.fromEntries(Object.entries(VIEWS).map(([k, dir]) => [k, k === 'top' ? { dir: [0, 0, 1], up: [0, 1, 0] } : k === 'bottom' ? { dir: [0, 0, -1], up: [0, -1, 0] } : { dir, up: Z }]));
const FOV = 35;

export function createSplitViews({ stage, gl, over, view, cam, bbox, is3d, onBegin, t, say }) {
  // the up vector square to the direction of looking
  const square = (dir, up) => { const d = dir[0] * up[0] + dir[1] * up[1] + dir[2] * up[2], o = up.map((x, i) => x - dir[i] * d), l = Math.hypot(...o); return l > 1e-6 ? o.map((x) => x / l) : [0, 1, 0]; };
  return mountSplitViews({
    app: 'modelcraft', stage, t, say, is3d, onBegin, dirs: DIRS, upAxis: Z,
    canvases: () => [gl, over],
    resize: () => view.resize(),
    render: () => view.invalidate(),
    draw(s, ctx, w, h, pr) {
      const dist = s.half / Math.tan((FOV * Math.PI) / 360), l = Math.hypot(...s.dir) || 1, dir = s.dir.map((x) => x / l);
      const eye = s.target.map((x, i) => x + dir[i] * dist);
      view.renderFloatTo({ eye, target: [...s.target], fov: FOV, persp: false, up: square(dir, s.up) }, ctx, { w, h, pr });
    },
    hook(fn) {
      const had = Object.prototype.hasOwnProperty.call(view, 'draw'), prev = view.draw;
      view.draw = function (...a) { const r = prev.apply(this, a); fn(); return r; };
      return () => { if (had) view.draw = prev; else delete view.draw; };
    },
    stamp: () => view.sceneStamp() + '|' + JSON.stringify(cam.toJSON()) + '|' + view.c.bg,
    main() { const a = cam.axes(); return { target: [...cam.target], dir: a.z, up: a.y, half: cam.height / 2 }; },
    box: () => bbox(),
  });
}
