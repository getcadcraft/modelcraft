/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tree-sort.js: the Outliner's Sort choice, DOM-free (0.13 MW.74).
 *   treeRows(model, path, { sort: 'built' | 'name' | 'tag' | 'class' }) → the rows of the level open at `path`:
 *     { type: 'node', iid, inst, name }                                     one placement
 *     { type: 'head', tag, untagged, count, hidden, iids }                  a heading (sort 'tag'; sort 'class' too, with klass: true and the class in `tag`)
 * 'built' keeps the order the level has; 'name' is one list in natural order (Chair 2 before Chair 10); 'tag' is a heading per
 * tag in the Tags panel's order, its placements by name, and Untagged last. Headings with no objects at this level are left out.
 */
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
import { CLASSES } from './building-class.js';
export const SORTS = ['built', 'name', 'tag', 'class'];

export function treeRows(model, path, { sort = 'built', folder } = {}) {
  const ctxDef = model.context(path)?.def;
  if (!ctxDef) return [];
  const nodes = [];
  for (const [iid, inst] of ctxDef.insts) {
    const d = model.def(inst.def);
    if (!d) continue;
    if (folder !== undefined && (inst.folder || null) !== folder) continue;   // 0.14 MW.470: undefined = every placement; null = those in no folder; an id = those in that folder
    nodes.push({ type: 'node', iid, inst, name: d.name });
  }
  if (sort !== 'name' && sort !== 'tag' && sort !== 'class') return nodes;
  const byName = (a, b) => collator.compare(a.name, b.name) || a.iid - b.iid;
  if (sort === 'name') return nodes.sort(byName);
  if (sort === 'class') {
    // 0.14 MW.313: a heading per building class (the order of building-class.js CLASSES), plain objects last; its placements by name
    const by = new Map(CLASSES.map((c) => [c, []]));
    const plain = [];
    for (const n of nodes) (by.get(n.inst.ifcClass) || plain).push(n);
    const rows = [];
    for (const [cls, list] of [...by, ['', plain]]) {
      if (!list.length) continue;
      list.sort(byName);
      rows.push({ type: 'head', klass: true, tag: cls, untagged: cls === '', count: list.length, hidden: false, iids: list.map((n) => n.iid) }, ...list);
    }
    return rows;
  }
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

/**
 * 0.14 MW.470: the level open at `path` with Outliner folders (they only order the list). → rows:
 *   { type: 'folder', folder, rows: [...], count, hidden, iids }   a folder; rows = its folders first, then its placements (by name unless sort 'built')
 *   then the placements in no folder, grouped as treeRows does for `sort`
 * Folders come first at every level; `iids` are the placements at THIS level in it and in the folders inside it; `hidden` is 'all' | 'some' | 'none'.
 * A folder with nothing at this level shows only at the top level (an empty folder is a folder) and never at a level it has no placements in.
 * With no folders in the model this is exactly treeRows.
 */
export function treeLevel(model, path, { sort = 'built', folders = true } = {}) {
  if (!folders || !model.folders?.length) return treeRows(model, path, { sort });
  const ctxDef = model.context(path)?.def;
  if (!ctxDef) return [];
  const top = path.length === 0;
  const build = (parent, depth) => {
    const out = [];
    let list = model.folders.filter((f) => f.parent === parent);
    if (sort !== 'built') list = list.slice().sort((a, b) => collator.compare(a.name, b.name));
    for (const f of list) {
      const rows = depth < 24 ? build(f.id, depth + 1) : [];
      const own = treeRows(model, path, { sort: sort === 'built' ? 'built' : 'name', folder: f.id });
      const all = [...rows, ...own];
      const iids = [];
      for (const r of all) { if (r.type === 'node') iids.push(r.iid); else if (r.type === 'folder') iids.push(...r.iids); }
      if (!iids.length && !top) continue;
      const off = iids.filter((i) => ctxDef.insts.get(i)?.hidden).length;
      out.push({ type: 'folder', folder: f, rows: all, count: iids.length, hidden: off === 0 ? 'none' : off === iids.length ? 'all' : 'some', iids });
    }
    return out;
  };
  return [...build(null, 0), ...treeRows(model, path, { sort, folder: null })];
}
