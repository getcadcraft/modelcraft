/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lumber-sizes.js: the common North American softwood sizes (0.14 MW.247, the cut list). Data only, no DOM, no imports.
 *
 * Source of the figures: the dry dressed sizes of the American Softwood Lumber Standard (US Voluntary Product Standard
 * PS 20), the trade sizes printed on any lumber yard's price list, typed in here by us. Nominal (the name) against
 * dressed (what the board measures), in inches:
 *   thickness 1 → 3/4, 2 → 1 1/2, 4 → 3 1/2, 6 → 5 1/2
 *   width     2 → 1 1/2, 3 → 2 1/2, 4 → 3 1/2, 6 → 5 1/2, 8 → 7 1/4, 10 → 9 1/4, 12 → 11 1/4
 * Only the sizes listed below are named; anything else is shown as measured.
 */
const THICK = { 1: 0.75, 2: 1.5, 4: 3.5, 6: 5.5 };
const WIDE = { 2: 1.5, 3: 2.5, 4: 3.5, 6: 5.5, 8: 7.25, 10: 9.25, 12: 11.25 };
const NAMES = [[1, 2], [1, 3], [1, 4], [1, 6], [1, 8], [1, 10], [1, 12], [2, 2], [2, 3], [2, 4], [2, 6], [2, 8], [2, 10], [2, 12], [4, 4], [4, 6], [6, 6]];

const INCH = 0.0254;
/** Every named size: name, nominal inches (nt, nw), dressed meters (t, w). */
export const LUMBER = NAMES.map(([nt, nw]) => ({ name: nt + 'x' + nw, nt, nw, t: THICK[nt] * INCH, w: WIDE[nw] * INCH }));
/** How far a measured side may be from the dressed one: 1/32 inch, in meters. */
export const LUMBER_TOL = INCH / 32;

/** The named size whose dressed thickness and width are those (meters), or null. */
export function lumberFor(t, w, tol = LUMBER_TOL) {
  return LUMBER.find((l) => Math.abs(l.t - t) <= tol + 1e-9 && Math.abs(l.w - w) <= tol + 1e-9) || null;
}
