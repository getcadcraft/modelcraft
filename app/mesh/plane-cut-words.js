/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/plane-cut-words.js — the English words of Plane cut (MW.1703), used until lang/en.json carries the keys (a
 * translation run writes the language files). A key the language files have is never touched. The note above a group is
 * for the translator.
 */
import { has, lazyStrings } from '../i18n.js';

export const PLANE_CUT_EN = {
  // the Mesh workspace's button (beside Bisect): cuts a mesh right through with a flat plane
  'app.mesh.cmd.plane-cut': 'Plane cut',
  'app.mesh.cmd.plane-cut.title': 'Cut a mesh through with a flat plane and keep one side, the other, or both as two objects',
  'input.cmd.mesh.plane-cut': 'Plane cut',
  // the undo list
  'app.mesh.planecut.undo': 'Plane cut',
  // the value box label: how far the plane lies along its arrow
  'app.mesh.planecut.distance': 'Distance',
  // the status hints while the plane is being set
  'app.mesh.planecut.hint.screen1': 'Plane cut: click where the cut starts on screen (or set the plane in the panel).',
  'app.mesh.planecut.hint.screen2': 'Click where the cut ends: the plane runs along this line, as seen.',
  'app.mesh.planecut.hint.face': 'Click a flat face of any object: the plane takes its place.',
  'app.mesh.planecut.hint.points1': 'Click the first of three points on the plane.',
  'app.mesh.planecut.hint.points2': 'Click the second point.',
  'app.mesh.planecut.hint.points3': 'Click the third point.',
  'app.mesh.planecut.hint.set': 'Drag the sheet or type a distance to move it; click the mesh on the side to keep. Enter cuts, Esc leaves the mesh as it was.',
  // the panel: "arrow side" is the side of the plane its arrow points to
  'app.mesh.planecut.way': 'Set the plane by',
  'app.mesh.planecut.way.screen': 'Two clicks',
  'app.mesh.planecut.way.face': 'A flat face',
  'app.mesh.planecut.way.points': 'Three points',
  'app.mesh.planecut.axis': 'Across the axis',
  'app.mesh.planecut.set': 'Set plane',
  'app.mesh.planecut.middle': 'Through the middle',
  'app.mesh.planecut.turn': 'Turn the plane (degrees)',
  'app.mesh.planecut.turn.axis': 'About {axis}',
  'app.mesh.planecut.turn.do': 'Turn',
  'app.mesh.planecut.flip': 'Flip the arrow',
  'app.mesh.planecut.keep': 'Keep',
  'app.mesh.planecut.keep.a': 'This side (arrow)',
  'app.mesh.planecut.keep.b': 'Other side',
  'app.mesh.planecut.keep.both': 'Both (two objects)',
  'app.mesh.planecut.cap': 'Close the cut',
  'app.mesh.planecut.ok': 'Cut',
  'app.mesh.planecut.mods_note': 'The cut is made on the mesh before its modifiers; each half keeps them.',
  // the status line
  'app.mesh.planecut.done': { one: 'Cut {n} object.', other: 'Cut {n} objects.' },
  'app.mesh.planecut.done_both': { one: 'Cut {n} object in two.', other: 'Cut {n} objects in two.' },
  'app.mesh.planecut.open': { one: '{n} opening could not be closed because the mesh is open there.', other: '{n} openings could not be closed because the mesh is open there.' },
  'app.mesh.planecut.missed': { one: '{n} object the plane does not cross was left as it was.', other: '{n} objects the plane does not cross were left as they were.' },
  'app.mesh.planecut.mods_kept': 'The cut was made on the mesh before its modifiers; each half keeps them.',
  'app.mesh.planecut.applied': 'The modifiers were applied first.',
  'app.mesh.planecut.touch': 'The plane only touches the mesh.',
  'app.mesh.planecut.miss': 'The plane does not cross the mesh.',
  'app.mesh.planecut.no_plane': 'Those points do not give a plane: pick points that are not in one line.',
  'app.mesh.planecut.not_flat': 'That face is not flat: pick a flat one, or three points.',
  'app.mesh.planecut.bad_length': 'Type a length, for example 5 mm.',
  'app.mesh.planecut.pick': 'Select a mesh object to cut.',
  // Mirror is the modifier that copies a mesh across a plane; the dialog offers to apply it first
  'app.mesh.planecut.mirror': 'This cut would come back mirrored by the Mirror modifier. Apply the Mirror first, then cut.',
  'app.mesh.planecut.apply.h': 'Apply the modifiers first?',
  'app.mesh.planecut.apply.yes': 'Apply and cut',
  // an error: a face of the mesh crosses itself
  'app.mesh.err.cut_face': 'A face of the mesh folds over itself where the plane crosses it; nothing was changed.',
};

const strings = lazyStrings();
for (const [key, text] of Object.entries(PLANE_CUT_EN)) if (!has(key)) strings[key] = text;
