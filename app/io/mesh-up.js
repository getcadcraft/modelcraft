/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: names and comments written into the files, never shown. */
/**
 * io/mesh-up.js — the Up axis of the mesh files ModelCraft saves (0.16 MW.1142). DOM-free.
 *
 * The model is Z up. The Up axis choice ('auto', 'y', 'z') says which way the files stand:
 *   auto  each format as it always was (UP_TABLE.usual)
 *   y / z OBJ, STL, PLY, VRML, AMF and Collada follow it; the FBX entries and glTF keep what they are (Y up / the entry's own axis)
 *
 *   upFor(kind, choice) → 'y' | 'z'            the axis a file of that kind stands on
 *   turned(kind, choice) → bool                the numbers must be turned from the model's Z up (the format's usual axis differs from the file's)
 *   zy(p) → [x, z, −y]                          the turn from Z up to Y up (a rotation, never a mirror), for points and normals
 *   turnCorners(each) → each'                   wraps a worldFaces callback so corners arrive turned to Y up
 */
export const UP_CHOICES = ['auto', 'y', 'z'];
/** usual: the axis the format's file stands on today (VRML is written Z up with one Transform that stands it on Y). */
export const UP_TABLE = { obj: 'y', stl: 'z', ply: 'z', wrl: 'y', amf: 'z', dae: 'z' };
export const cleanUp = (v) => (UP_CHOICES.includes(v) ? v : 'auto');
export const upFor = (kind, choice = 'auto') => { const c = cleanUp(choice); return c === 'auto' ? (UP_TABLE[kind] || 'z') : c; };
/** The kinds whose files change with the choice. */
export const follows = (kind) => Object.prototype.hasOwnProperty.call(UP_TABLE, kind);
/** The model's Z up numbers must be turned to Y up for this file (STL, PLY, AMF, Collada with Y up). */
export const toY = (kind, choice) => follows(kind) && UP_TABLE[kind] === 'z' && upFor(kind, choice) === 'y';
export const zy = (p) => [p[0], p[2], -p[1]];
export const turnCorners = (each) => (corners, path) => each(corners.map((c) => ({ ...c, pos: zy(c.pos), nor: zy(c.nor) })), path);
