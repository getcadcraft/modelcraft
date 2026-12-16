/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lessons-show.js — ModelCraft's "Show me" targets (MW.780) for the running lesson step. The shell draws the pointer
 * (assets/js/lessons-pointer.js); this only says where. It may switch to the Model workspace; it never clicks a tool or changes the model.
 *
 *   modelShowMe(tr) → { has(current), find(current) → { el } | { point } | { say } }
 */
import { LESSON_POINTS, LESSON_SHOW } from './lessons-data.js';

const GRID = 22;

/** Faces with an outline drawn on them: the ids of the faces filling a hole of another face (the inside of a drawn circle). */
export function innerFaces(def) {
  const rings = new Set(), out = new Set();
  const key = (loop) => [...loop].sort().join(',');
  if (!def?.faces || def.mesh) return out;
  for (const f of def.faces.values()) for (const l of f.loops.slice(1)) rings.add(key(l));
  for (const [id, f] of def.faces) if (rings.has(key(f.loops[0]))) out.add(id);
  return out;
}

/**
 * A point in the view on a face of the model: the largest face on screen (or only the given ones), its sample nearest its middle.
 * `group` is set when there are no faces to work on, only a closed group or component (it has to be opened first).
 */
export function facePoint(mc, only = null) {
  const over = mc.ui.over, r = over.getBoundingClientRect(), faces = new Map();
  if (!r.width || !r.height) return null;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const x = (i + 0.5) * r.width / GRID, y = (j + 0.5) * r.height / GRID;
    if (document.elementFromPoint(r.left + x, r.top + y) !== over) continue;   // a panel or a button is over the view there
    const s = mc.tools.pickAt({ x, y });
    if (!s || (s.t !== 'f' && s.t !== 'i') || (only && !(s.t === 'f' && only.has(s.id)))) continue;
    const k = s.t + s.id;
    (faces.get(k) || faces.set(k, []).get(k)).push({ x, y });
  }
  const loose = [...faces].filter(([k]) => k[0] === 'f');
  const best = (loose.length ? loose.map(([, v]) => v) : [...faces.values()]).sort((a, b) => b.length - a.length)[0];
  if (!best) return null;
  const cx = best.reduce((t, s) => t + s.x, 0) / best.length, cy = best.reduce((t, s) => t + s.y, 0) / best.length;
  const s = best.reduce((a, b) => (Math.hypot(a.x - cx, a.y - cy) <= Math.hypot(b.x - cx, b.y - cy) ? a : b));
  return { x: r.left + s.x, y: r.top + s.y, ...(loose.length ? {} : { group: true }) };
}

const toolButton = (name) => document.querySelector(`.mc-tools [data-tool="${name}"]`);

export function modelShowMe(tr) {
  const keyOf = (cur) => cur.lesson + '/' + cur.step;

  async function find(cur) {
    const mc = window.modelcraft, key = keyOf(cur), rule = LESSON_SHOW[key], points = LESSON_POINTS[key];
    if (!mc || (!rule && !points)) return null;
    if (mc.workspace !== 'model') mc.setWorkspace('model');
    if (rule?.group) {
      const button = document.querySelector('.mc-tools [data-act="group"]');
      if (mc.host.sel.length) return button ? { el: button } : null;
      const point = facePoint(mc);
      return point ? { point: { x: point.x, y: point.y }, say: tr('mc.lesson.show.select') } : { say: tr('mc.lesson.show.select') };
    }
    if (rule?.tool) {
      let name = rule.tool;
      if (rule.first && !mc.model.bbox?.()) name = rule.first;   // nothing drawn yet: the rectangle comes first
      const button = toolButton(name);
      if (mc.tools.name !== name) return button ? { el: button } : null;
      if (name === rule.first || rule.view === 'ground') return { say: tr('mc.lesson.show.ground') };
      const inner = rule.view === 'inner' ? innerFaces(mc.model.context(mc.host.path)?.def) : null;
      const point = (inner?.size && facePoint(mc, inner)) || (rule.view === 'inner' ? null : facePoint(mc));
      if (point?.group) return { point, say: tr('mc.lesson.show.open') };
      return point ? { point } : { say: tr(rule.view === 'inner' ? 'mc.lesson.show.inner' : 'mc.lesson.show.face') };
    }
    const found = (rule?.buttons || points).map((s) => document.querySelector(s)).filter((el) => el && !el.disabled);
    return found.length ? { el: found } : null;
  }

  return { has: (cur) => !!(LESSON_SHOW[keyOf(cur)] || LESSON_POINTS[keyOf(cur)]), find };
}
