/* SPDX-License-Identifier: Apache-2.0 */
/**
 * far.js: models far from the origin (a site drawing at survey coordinates) in files that hold 32-bit numbers. Such a number has about seven
 * digits: at 5 km it moves in steps of half a millimeter, at 4,200 km in steps of half a meter. DOM-free.
 *
 *   FAR                       meters from the origin from which a writer takes care (steps of about 0.1 mm)
 *   farShift(lists) → [x, y, z] | null   the whole meters to take off a shape's points so that they are small; null: near enough as they are,
 *                             or spread so wide that some of them would only get further from 0
 *   stepAt(x) → number        the distance between two 32-bit numbers at x
 */
export const FAR = 1000;

/** `lists`: flat lists x, y, z, x, y, z… in meters, all of one shape. Whole meters, so that taking them off and adding them again gives the same numbers. */
export function farShift(lists) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const points of lists) for (let i = 0; i < points.length; i++) { const k = i % 3, v = points[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  // along an axis only where the shape is no wider than it is far: then no point ends up further from 0 than it was
  const mid = lo.map((v, k) => { const c = Math.round((v + hi[k]) / 2); return Math.abs(c) >= hi[k] - v ? c || 0 : 0; });
  return mid.every(Number.isFinite) && mid.some((v) => Math.abs(v) >= FAR) ? mid : null;
}

export function stepAt(x) {
  const v = Math.abs(Math.fround(x));
  if (!(v > 0) || !Number.isFinite(v)) return 0;
  return 2 ** (Math.max(-126, Math.floor(Math.log2(v))) - 23);
}
