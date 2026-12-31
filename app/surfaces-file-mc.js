/* SPDX-License-Identifier: Apache-2.0 */
/**
 * surfaces-file-mc.js — MW.1749: the Surfaces panel's patch set as the model file holds it. DOM-free.
 *
 * A surface with kept moves holds its control net twice (as it is, and as it was before the first move), and one add-on's data in the
 * file has a limit (doc-data.js). When the set fits only without some of the lists of moves, the file keeps every shape and leaves
 * those lists out, the longest first. The panel's own set is not changed.
 *
 *   keepInFile(N, store, doc) → [] all of it is in the file | [names of the surfaces whose kept moves are not] |
 *     null: too large even so, and the file keeps what it held before
 *     N = cc-nurbs, store = docData.forAddon('nurbs')
 */
import { MAX_ADDON_BYTES } from './doc-data.js';

export function keepInFile(N, store, doc) {
  if (!doc.items.length) return store.setData('doc', null) === false ? null : [];
  let text = N.doc.toJSON(doc);
  if (store.setData('doc', JSON.parse(text)) !== false) return [];
  const lists = doc.items.filter((i) => i.moves).map((i) => ({ i, size: JSON.stringify(i.moves).length + ',"moves":'.length })).sort((a, b) => b.size - a.size);
  const left = [];
  let over = text.length - MAX_ADDON_BYTES;   // above 0 it cannot fit, whatever else the add-on keeps
  for (const { i, size } of lists) {
    doc = N.moves.bake(doc, i.id);
    left.push(i.name || i.id);
    over -= size;
    if (over > 0) continue;
    text = N.doc.toJSON(doc);
    if (store.setData('doc', JSON.parse(text)) !== false) return left;
  }
  return null;
}
