/* SPDX-License-Identifier: Apache-2.0 */
/**
 * size-map.js — what makes a file big (MW.80; DOM-free; the Size tab in model-info-ui.js draws it).
 *
 *   sizeTree(model, extra) → { name, kind, bytes, ref?, children[] }   what Save writes, part by part
 *   sizeTreeAsync(model, extra, { signal, slice, yieldFn }) → the same tree, in slices so the window stays live; abort → null
 *   layout(tree, w, h) → [{ node, x, y, w, h }]   our own squarified boxes of the tree's children (Other (n) for the tiny ones)
 *   largest(tree, n) → the n biggest "things" (a picture, a definition, a part of the file), biggest first
 *
 * `extra.head` = the file object Save builds with `defs: 0` (every part but the definitions; pictures under `images`);
 * `extra.placed` is not needed: each definition's placed count comes from the model. Nothing here saves or holds a second copy
 * of the file: every part is MEASURED by walking its data and counting the characters the writer (file-text.js prettyJson:
 * one property per line, indent 1, lists of plain numbers on one line; a mesh's arrays as base64) would write, in UTF-8 bytes.
 * The text is written uncompressed, so the boxes are the uncompressed sizes and the total is that file's size (to within a
 * few bytes of the frame).
 */
import { RAW_B64 } from './mesh.js';
import { defToJSON } from './model.js';

/** Bytes of a JSON string literal in UTF-8 (quotes included, escapes counted). */
export function strBytes(s) {
  let n = 2;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += c < 0x20 ? (c === 8 || c === 9 || c === 10 || c === 12 || c === 13 ? 2 : 6) : (c === 34 || c === 92 ? 2 : 1);
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { n += 4; i++; }
    else n += c >= 0xd800 && c < 0xe000 ? 6 : 3;   // a lone surrogate is written as \udXXX
  }
  return n;
}
const b64Bytes = (arr) => 4 * Math.ceil(arr.byteLength / 3) + 2;
const plainNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** The bytes prettyJson(v) writes for `v` starting on a line indented `depth` (the value only, not that indent). */
export function jsonBytes(v, depth = 0) {
  if (v === null || v === undefined || typeof v === 'function' || typeof v === 'symbol') return 4;
  if (typeof v === 'boolean') return v ? 4 : 5;
  if (typeof v === 'number') return Number.isFinite(v) ? String(v).length : 4;
  if (typeof v === 'string') return strBytes(v);
  if (typeof v === 'bigint') return String(v).length + 2;
  if (ArrayBuffer.isView(v)) return jsonBytes(Array.from(v), depth);
  if (typeof v.toJSON === 'function') return jsonBytes(v.toJSON(), depth);
  if (Array.isArray(v)) {
    if (!v.length) return 2;
    let all = true, n = 0;
    for (let i = 0; i < v.length; i++) { if (!plainNum(v[i])) { all = false; break; } n += String(v[i]).length; }
    if (all) return n + 2 * (v.length - 1) + 2;
    let t = 2 + 1 + depth;   // [\n … \n<indent>]
    for (let i = 0; i < v.length; i++) t += depth + 1 + jsonBytes(v[i], depth + 1) + (i ? 2 : 0);
    return t;
  }
  if (ArrayBuffer.isView(v[RAW_B64])) return b64Bytes(v[RAW_B64]);
  let t = 0, k = 0;
  for (const key of Object.keys(v)) {
    const x = v[key];
    if (x === undefined || typeof x === 'function' || typeof x === 'symbol') continue;
    t += depth + 1 + strBytes(key) + 2 + jsonBytes(x, depth + 1) + (k ? 2 : 0);
    k++;
  }
  return k ? t + 2 + 1 + depth : 2;
}
/** The bytes of one property line `"key": value,\n` at `depth`. */
const lineBytes = (key, v, depth) => depth + strBytes(key) + 2 + jsonBytes(v, depth) + 2;

const node = (name, kind, bytes, extra = {}) => ({ name, kind, bytes, ...extra, children: extra.children || [] });
const sum = (list) => list.reduce((a, c) => a + c.bytes, 0);
const folder = (name, kind, children, extra = {}) => node(name, kind, sum(children), { ...extra, children });

/** A definition's own parts as the writer writes them (a mesh's arrays as base64). */
function defNode(d, placedCount, name) {
  const o = defToJSON(d, true);
  const kind = d.mesh ? 'mesh' : d.kind === 'component' ? 'component' : d.kind === 'group' ? 'group' : 'geometry';
  const BIG = ['verts', 'edges', 'faces', 'insts', 'splines', 'mesh'];
  const kids = [];
  let rest = 2 + 2 + 3 + 2, total = rest;   // indent, `{\n`, `\n<indent>}`, `,\n`
  for (const key of Object.keys(o)) {
    if (o[key] === undefined) continue;
    const b = lineBytes(key, o[key], 3);
    total += b;
    if (BIG.includes(key) && b > 40) kids.push(node(key, kind, b, { part: key, key }));
    else rest += b;
  }
  if (rest) kids.push(node('details', 'other', rest, { part: 'details', key: 'details' }));
  kids.sort((a, b) => b.bytes - a.bytes);
  return node(name, kind, total, { ref: { t: 'def', id: d.id }, thing: true, placed: placedCount, children: kids });
}

const OTHER_KEYS = { materials: ['Materials', 'material'], scenes: ['Scenes', 'scene'], anim: ['Animation', 'anim'], issues: ['Issues', 'anim'] };

/** The job as a generator so a driver can slice it: yields after each `slice` definitions. */
function* build(model, extra, slice) {
  const head = extra.head || model.toJSON(true);
  const used = model.instanceCounts();
  const kids = { picture: [], component: [], group: [], mesh: [], top: [], parts: [], other: [] };
  let frame = 6;   // the file's own braces, newlines and the last comma
  for (const key of Object.keys(head)) {
    const v = head[key];
    if (v === undefined || key === 'defs') continue;
    if (key === 'images') {
      const list = Array.isArray(v) ? v : [];
      for (const im of list) kids.picture.push(node(im.name || im.id || 'picture', 'image', 2 + 2 + 3 + 2 + Object.keys(im).reduce((a, k) => a + lineBytes(k, im[k], 3), 0), { ref: { t: 'image', id: im.id }, thing: true, mime: im.mime }));
      frame += 1 + strBytes('images') + 2 + (list.length ? 3 : 2) + 2;   // the list's own brackets; each picture counted with its comma
      continue;
    }
    const b = lineBytes(key, v, 1) + 0;
    const known = OTHER_KEYS[key];
    if (known) kids.parts.push(node(known[0], known[1], b, { key: key, thing: true, ref: { t: 'part', id: key } }));
    else kids.other.push(node(key, 'other', b, { thing: true, ref: { t: 'part', id: key } }));
  }
  frame += 1 + strBytes('defs') + 2 + 3;   // `"defs": [` … `]`
  let n = 0;
  for (const d of model.defs.values()) {
    const placed = used.get(d.id) || 0;
    if (d.id === 'root') {
      // i18n-ignore: display name comes from t(mi.size.n.<key>) in size-map-ui.js; this is the stored fallback
      const dn = defNode(d, 0, 'Top level');
      dn.key = 'top';
      dn.children = dn.children.filter((c) => c.part !== 'details').map((c) => ({ ...c, name: c.part, key: c.part, kind: 'geometry', thing: true, ref: { t: 'def', id: d.id } }));
      // i18n-ignore: display name comes from t(mi.size.n.<key>) in size-map-ui.js; this is the stored fallback
      const det = defNode(d, 0, 'Top level').children.find((c) => c.part === 'details');
      if (det) frame += det.bytes;
      dn.bytes = sum(dn.children);
      dn.kind = 'geometry'; dn.thing = false; dn.ref = { t: 'def', id: 'root' };
      kids.top.push(dn);
    } else {
      const dn = defNode(d, placed, d.name || d.id);
      (dn.kind === 'component' ? kids.component : dn.kind === 'group' ? kids.group : dn.kind === 'mesh' ? kids.mesh : kids.group).push(dn);
    }
    if (++n % slice === 0) yield n;
  }
  const byBytes = (a, b) => b.bytes - a.bytes;
  for (const k of Object.keys(kids)) kids[k].sort(byBytes);
  const top = [];
  if (kids.picture.length) top.push(folder('Pictures', 'image', kids.picture, { key: 'pictures' }));
  if (kids.component.length) top.push(folder('Components', 'component', kids.component, { key: 'components' }));
  if (kids.group.length) top.push(folder('Groups', 'group', kids.group, { key: 'groups' }));
  if (kids.mesh.length) top.push(folder('Meshes', 'mesh', kids.mesh, { key: 'meshes' }));
  for (const t of kids.top) if (t.bytes > 0) top.push(t);
  for (const p of kids.parts) top.push(p);
  // i18n-ignore: display name comes from t(mi.size.n.<key>) in size-map-ui.js; this is the stored fallback
  if (kids.other.length || frame) top.push(folder('Other', 'other', [...kids.other, node('file frame', 'other', frame, { key: 'frame' })].sort(byBytes), { key: 'other' }));
  top.sort(byBytes);
  // i18n-ignore: display name comes from t(mi.size.n.<key>) in size-map-ui.js; this is the stored fallback
  const root = folder('This file', 'root', top, { ref: { t: 'root' }, key: 'root' });
  root.empty = !kids.picture.length && !kids.component.length && !kids.group.length && !kids.mesh.length && !(kids.top[0] && kids.top[0].bytes > 0);
  return root;
}
const run = (g) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

export function sizeTree(model, extra = {}) { return run(build(model, extra, Infinity)); }
/** In slices of `slice` definitions with `yieldFn` (default: a timer tick) between them; an aborted `signal` → null. */
export async function sizeTreeAsync(model, extra = {}, { signal = null, slice = 200, yieldFn = () => new Promise((r) => setTimeout(r, 0)) } = {}) {
  const g = build(model, extra, slice);
  for (;;) {
    if (signal?.aborted) return null;
    const r = g.next();
    if (r.done) return r.value;
    await yieldFn();
  }
}

/** The biggest things of the tree (pictures, definitions, parts of the file), biggest first. */
export function largest(tree, n = 20) {
  const out = [];
  const walk = (x, parent) => { if (x.thing) out.push({ node: x, parent }); else for (const c of x.children) walk(c, x); };
  walk(tree, null);
  // the top level's geometry parts are things too, but one row for the whole top level reads better
  return out.sort((a, b) => b.node.bytes - a.node.bytes).slice(0, n).map((o) => o.node);
}

/** Squarified layout (Bruls, Huizing, van Wijk): `values` sorted large → small, filling the w × h rectangle. → [{i, x, y, w, h}] */
export function squarify(values, x, y, w, h) {
  const total = values.reduce((a, b) => a + b, 0);
  const out = [];
  if (!(total > 0) || !(w > 0) || !(h > 0)) return values.map((_, i) => ({ i, x, y, w: 0, h: 0 }));
  const scale = (w * h) / total;
  let i = 0;
  while (i < values.length) {
    const short = Math.min(w, h), horiz = w >= h;   // lay the row along the shorter side
    let row = [], rowSum = 0, best = Infinity;
    // aspect ratio worst case of a row: max(short² · max / sum², sum² / (short² · min)) in value units
    const ratio = (r, s) => { let mx = 0, mn = Infinity; for (const v of r) { mx = Math.max(mx, v); mn = Math.min(mn, v); } const sd = short * short; const A = s * scale; return Math.max((sd * mx * scale) / (A * A), (A * A) / (sd * mn * scale)); };
    while (i < values.length) {
      const v = values[i];
      const r2 = ratio([...row, v], rowSum + v);
      if (row.length && r2 > best) break;
      row.push(v); rowSum += v; best = r2; i++;
    }
    const thick = (rowSum * scale) / short;
    let pos = 0;
    row.forEach((v, k) => {
      const len = (v * scale) / thick;
      const idx = i - row.length + k;
      out.push(horiz ? { i: idx, x, y: y + pos, w: thick, h: len } : { i: idx, x: x + pos, y, w: len, h: thick });
      pos += len;
    });
    if (horiz) { x += thick; w -= thick; } else { y += thick; h -= thick; }
  }
  return out;
}

/** The children of `tree` as boxes in w × h. Children under 0.2% of the parent join one "Other (n)" box (kind other, children kept). */
export function layout(tree, w, h) {
  const total = tree.bytes;
  let kids = [...tree.children].sort((a, b) => b.bytes - a.bytes);
  if (!kids.length || !(total > 0)) return [];
  const small = kids.filter((c) => c.bytes < total * 0.002);
  if (small.length > 1) {
    kids = kids.filter((c) => c.bytes >= total * 0.002);
    kids.push(node('Other (' + small.length + ')', 'other', sum(small), { children: small, group: true }));
    kids.sort((a, b) => b.bytes - a.bytes);
  }
  const live = kids.filter((c) => c.bytes > 0);
  return squarify(live.map((c) => c.bytes), 0, 0, w, h).map((b) => ({ node: live[b.i], x: b.x, y: b.y, w: b.w, h: b.h }));
}
