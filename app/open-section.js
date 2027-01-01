/* SPDX-License-Identifier: Apache-2.0 */
/**
 * open-section.js: shows a section of the right-hand panel when a menu, an opened file or a click in the view leads to it.
 *
 *   openSection(section)   unfolds the section if it is folded, and scrolls to it. One that is open already changes nothing else.
 *
 * With Auto-focus panels on (Settings) the shell folds the sections and writes on each heading its name (data-af-id) and whether it is
 * open (data-af). The name is read there: a name the panel does not have opens nothing and folds every other section.
 */
export function openSection(section) {
  if (!section) return;
  const folded = section.querySelector(':scope > [data-af="closed"]');
  try { if (folded) window.ccAutoFocus?.get('auto-modelcraft-right')?.reveal(folded.getAttribute('data-af-id'), true); } catch { /* folding is a convenience */ }
  section.scrollIntoView({ block: 'nearest' });
}
