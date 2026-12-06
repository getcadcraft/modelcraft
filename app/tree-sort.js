/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tree-sort.js: the Outliner's Sort choice, DOM-free (0.13 MW.74).
 *   treeRows(model, path, { sort: 'built' | 'name' | 'tag' }) → the rows of the level open at `path`:
 *     { type: 'node', iid, inst, name }                                     one placement
 *     { type: 'head', tag, untagged, count, hidden, iids }                  a heading (sort 'tag' only)
 * 'built' keeps the order the level has; 'name' is one list in natural order (Chair 2 before Chair 10); 'tag' is a heading per
 * tag in the Tags panel's order, its placements by name, and Untagged last. Headings with no objects at this level are left out.
 */
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export const SORTS = ['built', 'name', 'tag'];

export function treeRows(model, path, { sort = 'built' } = {}) {
  const ctxDef = model.context(path)?.def;
  if (!ctxDef) return [];
  const nodes = [];
  for (const [iid, inst] of ctxDef.insts) {
    const d = model.def(inst.def);
    if (d) nodes.push({ type: 'node', iid, inst, name: d.name });
  }
  if (sort !== 'name' && sort !== 'tag') return nodes;
  const byName = (a, b) => collator.compare(a.name, b.name) || a.iid - b.iid;
  if (sort === 'name') return nodes.sort(byName);
  const groups = new Map(model.tags.map((g) => [g.name, []]));
  const none = [];
  for (const n of nodes) {
    const g = n.inst.tag && groups.get(n.inst.tag);
    (g || none).push(n);
  }
  const rows = [];
  const add = (tag, list, hidden) => {
    if (!list.length) return;
    list.sort(byName);
    rows.push({ type: 'head', tag, untagged: tag === '', count: list.length, hidden, iids: list.map((n) => n.iid) }, ...list);
  };
  for (const g of model.tags) add(g.name, groups.get(g.name), !!g.hidden);
  add('', none, false);
  return rows;
}
