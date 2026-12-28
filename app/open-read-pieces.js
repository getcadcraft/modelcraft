/* SPDX-License-Identifier: Apache-2.0 */
/**
 * open-read-pieces.js: a big parsed file crosses from the worker to the page in pieces (0.16), so that no single message holds
 * the page and the window keeps drawing while the model arrives.
 *   split(value) → { head, pieces: [{ path, from, items }] }   long arrays are taken out of `head` and cut up
 *   put(head, piece)                                           one piece back where it belongs (in the order they were made)
 */
const LONG = 2000, PIECE = 5000;

export function split(value) {
  const pieces = [];
  const walk = (v, path, depth) => {
    if (!v || typeof v !== 'object' || ArrayBuffer.isView(v) || v instanceof Map || v instanceof Set) return v;
    if (Array.isArray(v)) {
      if (v.length > LONG) {
        // numbers and short rows go as they are; objects in a long list are cut up with it
        for (let from = 0; from < v.length; from += PIECE) pieces.push({ path, from, items: v.slice(from, from + PIECE) });
        return [];
      }
      if (depth > 12 || typeof v[0] !== 'object') return v;
      return v.map((x, i) => walk(x, [...path, i], depth + 1));
    }
    if (depth > 12) return v;
    const out = {};
    for (const [k, x] of Object.entries(v)) {
      if (k === '__proto__') Object.defineProperty(out, k, { value: x, enumerable: true, writable: true, configurable: true });
      else out[k] = walk(x, [...path, k], depth + 1);
    }
    return out;
  };
  return { head: walk(value, [], 0), pieces };
}

export function put(head, piece) {
  let at = head;
  for (const k of piece.path) at = at[k];
  for (let i = 0; i < piece.items.length; i++) at[piece.from + i] = piece.items[i];
  return head;
}
