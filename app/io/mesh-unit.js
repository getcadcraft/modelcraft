/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: unit names written into files, never shown. */
/**
 * io/mesh-unit.js — the unit of the mesh files ModelCraft saves (0.16 MW.1714). DOM-free. The model is in meters.
 *
 *   unitFor(kind, choice) → 'mm' | 'm' | 'in'     'auto' = the unit the format was always written in (UNIT_TABLE)
 *   perMeter(unit) → number                        how many of the unit make a meter
 *   gltfUnit(v) → 'm' | 'mm'                       glTF's unit is the meter; millimeters only when asked for
 */
export const UNIT_CHOICES = ['auto', 'mm', 'm', 'in'];
export const UNIT_TABLE = { stl: 'mm', obj: 'm', wrl: 'm', amf: 'mm', '3mf': 'mm' };
export const cleanUnit = (v) => (UNIT_CHOICES.includes(v) ? v : 'auto');
export const unitFor = (kind, choice = 'auto') => { const c = cleanUnit(choice); return c === 'auto' ? (UNIT_TABLE[kind] || 'mm') : c; };
export const perMeter = (u) => (u === 'm' ? 1 : u === 'in' ? 1 / 0.0254 : 1000);
export const gltfUnit = (v) => (v === 'mm' ? 'mm' : 'm');
export const UNIT_WORD = { mm: 'millimeters', m: 'meters', in: 'inches' };
export const UNIT_AMF = { mm: 'millimeter', m: 'meter', in: 'inch' };
