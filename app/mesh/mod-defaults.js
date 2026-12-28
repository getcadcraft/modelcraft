/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/mod-defaults.js — a person's own starting settings for a modifier, kept in this browser (localStorage
 * "modelcraft.mod-defaults" = { relief: { … } }). No DOM. The panel saves and clears them (mod-panel.js) and only its add
 * list starts from them (startMod); newMod, the recipe commands and the assistant's tool keep the standard start, so a
 * script gives the same result on every computer.
 *
 * What is read is never trusted (an older or newer version may have written it): only the settings listed in KEPT, each of
 * the right type and in range; anything else is the standard value. Settings that point into one model (Relief's picture,
 * its Only inside object, side and fade) are not in the list, so they are neither written nor read.
 */
import { MODS, newMod } from './modifiers.js';
import { PATTERNS } from './relief.js';

export const DEFAULTS_KEY = 'modelcraft.mod-defaults';

const range = (lo, hi) => (v) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const oneOf = (list) => (v) => list.includes(v);
const flag = (v) => typeof v === 'boolean';
// for each modifier type that can have one: setting → is this value good? (lengths in meters; ranges as the panel's)
const KEPT = {
  relief: {
    pattern: oneOf(PATTERNS), size: range(1e-6, 1e4), depth: range(-1e3, 1e3), sharp: range(0, 1), angle: range(-3600, 3600),
    lay: oneOf(['box', 'uv', 'ball', 'slope']), seed: (v) => Number.isInteger(v) && range(0, 1e6)(v), part: flag,
    partColor: (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v),
  },
};

function readAll() {
  try {
    const v = JSON.parse(globalThis.localStorage.getItem(DEFAULTS_KEY) || 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }   // no store, a private window or a broken entry: none saved
}
function writeAll(all) {
  try {
    if (Object.keys(all).length) globalThis.localStorage.setItem(DEFAULTS_KEY, JSON.stringify(all));
    else globalThis.localStorage.removeItem(DEFAULTS_KEY);
    return true;
  } catch { return false; }
}

/** The saved start of a type as a whole, new set of params (the standard where a setting is not kept or not good), or null. */
export function savedDefaults(type) {
  if (!Object.hasOwn(KEPT, type)) return null;
  const all = readAll(), saved = Object.hasOwn(all, type) ? all[type] : null;
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
  const out = structuredClone(MODS[type].defaults);
  for (const [k, good] of Object.entries(KEPT[type])) if (Object.hasOwn(saved, k) && good(saved[k])) out[k] = saved[k];
  return out;
}

/** Keeps the settings of one modifier as the start for new ones. False when the store cannot be written. */
export function saveDefaults(type, params) {
  if (!Object.hasOwn(KEPT, type) || !params) return false;
  const keep = {};
  for (const [k, good] of Object.entries(KEPT[type])) if (good(params[k])) keep[k] = params[k];
  return writeAll({ ...readAll(), [type]: keep });
}

/** Back to the standard start. False when the store cannot be written. */
export function clearDefaults(type) {
  const all = readAll();
  delete all[type];
  return writeAll(all);
}

/** A new modifier as a person adds one by hand: newMod, with the saved settings when there are any. */
export function startMod(type) {
  const m = newMod(type), saved = savedDefaults(type);
  if (saved) m.params = saved;
  return m;
}
