/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh-unit-words.js — 0.16 MW.1714: the words of the unit of mesh files. The English stands here until the keys are in lang/en.json
 * (a translator note stands above each); `uw` takes the language file's string as soon as it has one.
 */
import { t, has, fill } from './i18n.js';

export const MESH_UNIT_WORDS = {
  // translator: status line after the Unit choice of the Export menu changed; {what} = the chosen option
  'mw1714.unit.set': 'Unit of mesh files: {what}.',
  // translator: status line after the glTF unit choice changed; {what} = the chosen option
  'mw1714.gltf.set': 'glTF unit: {what}.',
  // translator: added to the status line of a mesh export that was not written in its usual unit; {unit} = millimeters, meters or inches
  'mw1714.said': 'Numbers in {unit}.',
  // translator: status line after a VRML or AMF export in another unit than usual; {axis} = Y or Z
  'mw1714.done.unit': 'Saved {file}: {objects} objects, {triangles} triangles (numbers in {unit}, {axis} up).',
  // translator: added to the status line of a GLB or glTF export written in millimeters
  'mw1714.said.gltfmm': 'Numbers in millimeters: other programs will read them as meters.',
  // translator: status line after a glTF text export; {file} = the file's name
  'mw1714.done.gltf': 'Exported {file} (one self-contained file).',
  // translator: unit names used in the lines above
  'mw1714.name.mm': 'millimeters',
  'mw1714.name.m': 'meters',
  'mw1714.name.in': 'inches',
};

/** The string for key: the language file's own when it has one, else the English above. */
export const uw = (key, vars = {}) => (has(key) || MESH_UNIT_WORDS[key] === undefined ? t(key, vars) : fill(MESH_UNIT_WORDS[key], vars));
