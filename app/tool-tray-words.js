/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tool-tray-words.js — the Tool tray sentences for the holes under the feet (MW.1589). English here; a language file that has
 * the key wins. Translator notes: {depth}, {floor}, {need}, {max} and the hole sizes are millimetres; {name} is a tool's name.
 */
import { t, has } from './i18n.js';

export const EN = {
  // error: a hole under the feet comes too close to the lowest pocket floor
  'tooltray.err.holes': 'The holes under the feet are {depth} mm deep and the floor of the {name} pocket is {floor} mm above the bottom: it must be {need} mm or more. Make that pocket shallower, the block taller or the holes shallower.',
  // error: the typed magnet diameter is too wide for a foot
  'tooltray.err.holefit': 'The magnet hole does not fit in the foot. The most here is {max} mm across.',
  // card label in Entity info
  'tooltray.card.holes': 'Holes under the feet',
  // card values in Entity info
  'tooltray.card.magnet': '{magnets} magnet holes, {md} × {mh} mm',
  'tooltray.card.screw': '{screws} screw holes, {sd} × {sh} mm',
  'tooltray.card.both': '{total} holes: {magnets} magnet, {md} × {mh} mm, and {screws} screw, {sd} × {sh} mm',
};

export const trayWord = (key, vars = {}) => (has(key) ? t(key, vars) : EN[key].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)));
