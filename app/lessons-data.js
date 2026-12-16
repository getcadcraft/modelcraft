/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lessons-data.js — ModelCraft's guided lessons (EG.23; MW.223): the steps and the questions each step asks. DOM-free, so Node tests them
 * (tools/modelcraft-test/test-lessons-more.mjs). The engine and the panel are the shell's (assets/js/lessons.js, app-lessons.js).
 * The "Guided first model" card (firstmodel.js, guide-ui.js) is separate and not changed by this.
 *
 *   modelLessons(tr, mc) → { lessons, probes }     mc = { model, guideFacts() }; tr = the app's t()
 *   holeFacts(model) → { inner, through }          inner = a shown solid has a face with a hole in it (a shape drawn on a face);
 *                                                  through = a shown solid has a tunnel right through it
 *
 * "Through" is read from the surface itself (Euler–Poincaré): for a closed piece V − E + 2F − L = 2 − 2g, L counting every loop of every
 * face, so a piece with g ≥ 1 tunnels gives 0 or less. A pocket that stops inside the solid keeps 2.
 * The print steps are events the page sends: 'print.check', 'print.read', 'print.export'.
 */
import { shells } from './firstmodel.js';

const VOL_EPS = 1e-12;   // m³, as firstmodel.js: smaller is a flat leftover

function pieceFacts(def, piece) {
  const verts = new Set();
  if (def.mesh) {   // a mesh's faces have no inner loops: V − E + F, every edge of a closed piece shared by two corners
    const M = def.shown, cs = [];
    let corners = 0;
    for (const f of piece.faces) for (const h of M.faceCorners(f, cs)) { verts.add(M.hV[h]); corners++; }
    return { inner: false, chi: verts.size - corners / 2 + piece.faces.length };
  }
  const edges = new Set();
  let loops = 0, inner = false;
  for (const fid of piece.faces) {
    const f = def.faces.get(fid);
    if (f.loops.length > 1) inner = true;
    for (const loop of f.loops) {
      loops++;
      loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length]; verts.add(a); edges.add(a < b ? a + '|' + b : b + '|' + a); });
    }
  }
  return { inner, chi: verts.size - edges.size + 2 * piece.faces.length - loops };
}

export function holeFacts(model) {
  let inner = false, through = false;
  model.walkShown((def) => {
    if (inner && through) return;
    for (const p of shells(def)) {
      if (!p.closed || !(Math.abs(p.volume) > VOL_EPS)) continue;
      const f = pieceFacts(def, p);
      if (f.inner) inner = true;
      if (f.chi <= 0) through = true;
    }
  });
  return { inner: inner || through, through };
}

export function modelLessons(tr, mc) {
  const step = (lesson, id, done) => ({ id, text: tr(`mc.lesson.${lesson}.${id}`), hints: [tr(`mc.lesson.${lesson}.${id}.h1`)], done });
  const lesson = (id, key, steps) => ({ id: 'modelcraft.' + id, title: tr(`mc.lesson.${key}.title`), intro: tr(`mc.lesson.${key}.intro`), level: 'beginner', steps, badge: { title: tr(`mc.lesson.${key}.badge`) } });
  const probe = (name) => ({ probe: name }), event = (name) => ({ event: name });
  const f = () => mc.guideFacts();
  let memo = { v: -1, facts: null };
  const hole = () => { const v = mc.model.version; if (memo.v !== v) memo = { v, facts: holeFacts(mc.model) }; return memo.facts; };
  const probes = {
    'mc-face': () => f().face, 'mc-solid': () => f().solid, 'mc-group': () => f().group, 'mc-print': () => f().print,
    'mc-outline': () => hole().inner, 'mc-through': () => hole().through,
  };
  return {
    lessons: [
      lesson('first-model', 'first', [step('first', 'face', probe('mc-face')), step('first', 'solid', probe('mc-solid')), step('first', 'group', probe('mc-group')), step('first', 'print', probe('mc-print'))]),
      lesson('cut-a-hole', 'hole', [step('hole', 'solid', probe('mc-solid')), step('hole', 'circle', probe('mc-outline')), step('hole', 'through', probe('mc-through'))]),
      lesson('ready-to-print', 'print', [step('print', 'solid', probe('mc-solid')), step('print', 'check', event('print.check')), step('print', 'read', event('print.read')),
        step('print', 'export', event('print.export'))]),
    ],
    // the engine catches a throwing probe too; guarded here so each probe is safe to call by itself
    probes: Object.fromEntries(Object.entries(probes).map(([k, fn]) => [k, () => { try { return !!fn(); } catch { return false; } }])),
  };
}

/**
 * MW.223: where the hint points. A lesson step → the toolbar buttons that do it, first one found wins; a step done in the view or with a
 * key has none. Key: "<lesson id>/<step id>". DOM-free data; shell-mount.js finds the button and pulses it for three seconds.
 */
const EXPORT = ['[data-export-menu] > summary'];
export const LESSON_POINTS = Object.freeze({
  'modelcraft.first-model/face': ['.mc-tools [data-tool="rect"]'],
  'modelcraft.first-model/solid': ['.mc-tools [data-tool="push"]'],
  'modelcraft.first-model/print': EXPORT,
  'modelcraft.cut-a-hole/solid': ['.mc-tools [data-tool="rect"]', '.mc-tools [data-tool="push"]'],
  'modelcraft.cut-a-hole/circle': ['.mc-tools [data-tool="circle"]'],
  'modelcraft.cut-a-hole/through': ['.mc-tools [data-tool="push"]'],
  'modelcraft.ready-to-print/solid': ['.mc-tools [data-tool="rect"]', '.mc-tools [data-tool="push"]'],
  'modelcraft.ready-to-print/check': EXPORT,
  'modelcraft.ready-to-print/export': EXPORT,
});

/**
 * MW.780 "Show me": the rule for each step (lessons-show.js reads it, then LESSON_POINTS).
 *   { tool: name, view?: 'face' | 'inner' | 'ground' }   the tool's button; once that tool is on, the place in the view it works on
 *   { buttons: [selector] }                              point at the first that is there (closed menus are opened)
 *   { group: true }                                      the Group button once something is selected, else a face to select
 */
const PRINT = ['[data-export-menu] [data-export="print3d"]'];
export const LESSON_SHOW = Object.freeze({
  'modelcraft.first-model/face': { tool: 'rect', view: 'ground' },
  'modelcraft.first-model/solid': { tool: 'push', view: 'face' },
  'modelcraft.first-model/group': { group: true },
  'modelcraft.first-model/print': { buttons: PRINT },
  'modelcraft.cut-a-hole/solid': { tool: 'push', view: 'face', first: 'rect' },
  'modelcraft.cut-a-hole/circle': { tool: 'circle', view: 'face' },
  'modelcraft.cut-a-hole/through': { tool: 'push', view: 'inner' },
  'modelcraft.ready-to-print/solid': { tool: 'push', view: 'face', first: 'rect' },
  'modelcraft.ready-to-print/check': { buttons: PRINT },
  'modelcraft.ready-to-print/read': { buttons: PRINT },
  'modelcraft.ready-to-print/export': { buttons: ['[data-export-menu] [data-export="stl"]', ...PRINT] },
});
