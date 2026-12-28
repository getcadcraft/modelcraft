/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grid-bin-words.js — the Grid bin sentences for dividers where you want them and for editing a placed bin (MW.1705). English
 * here; a language file that has the key wins. Translator notes: a divider is the thin inner wall between two compartments;
 * {len} and {min} are lengths already written with their unit; "left wall" and "front wall" are walls of the storage bin.
 */
import { t, has } from './i18n.js';

export const EN = {
  // note above the picture when the compartments are equal sizes: only the dividers can be worked there
  'gridbin.divider.how.even': 'Seen from above, the back at the top. Click a divider line to type its place, or drag it. Moving one turns the compartments into a drawing from above.',
  // labels of the two number boxes under the picture
  'gridbin.divider.pos.x': 'Distance from the left wall',
  'gridbin.divider.pos.y': 'Distance from the front wall',
  'gridbin.divider.pos.none': 'Divider distance',
  'gridbin.divider.width': 'Compartment before it',
  // tip under the two boxes: which faces the lengths run between
  'gridbin.divider.tip': 'The distance runs from the inner face of the wall to the middle of the divider. The compartment before it is the clear width between the divider before (or the wall) and this one. Drag a divider to move it; hold Alt to move it freely.',
  // message when a typed or dragged place is past the limit
  'gridbin.divider.limit': 'Smallest compartment here is {min}',
  'gridbin.divider.bad': 'Type a length, such as 30mm or 1.5in',
  // message after a divider was moved while the compartments were equal sizes
  'gridbin.divider.converted': 'Compartments are now "Drawn from above", with the dividers where you put them.',
  // button: all dividers evenly spaced again
  'gridbin.divider.equal': 'Equal',
  // the window when it changes a bin already placed
  'gridbin.edit.h': 'Edit bin',
  'gridbin.edit.apply': 'Change bin',
  'gridbin.edit.plates': 'This changes the bin only. Label plates already placed stay as they are.',
  'gridbin.edit.undo': 'Edit grid bin',
  'gridbin.edit.done': 'The bin was changed.',
  // row and button in Entity info for a placed bin
  'gridbin.edit.row': 'Grid bin',
  'gridbin.edit.btn': 'Edit bin…',
};

export const binWord = (key, vars = {}) => (has(key) ? t(key, vars) : EN[key].replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)));
