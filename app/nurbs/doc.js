/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-nurbs is a standalone library; its errors are codes (the app words them). */
/**
 * doc.js — cc-nurbs (0.8 SU.747b, session `nurbs`): a patch set — the curves and untrimmed surfaces S1 makes, and the edges
 * whose continuity the person asked for — as plain JSON. DOM-free. A host keeps it in its own file (ModelCraft's .modelcraft,
 * PartCraft's part file) under one key, or saves it alone as `.ccnurbs` (the same JSON).
 *
 *   { format: 'cadcraft-nurbs', version: 1, unit: 'mm',
 *     items: [{ id, name, kind: 'curve' | 'surface', curve | surface, trim? (surface only: { outer, holes }, trim.js), moves? (surface
 *              only: control point moves kept on it, moves.js), hidden?,
 *              layer? (index into layers), color? ('#rrggbb', its own; without one the layer's) }],   (MW.1742)
 *             (patch? on a surface made by Patch: { curves: 3 or 4 ids, continuity, neighbours, crown? })
 *     layers?: [{ name, color? ('#rrggbb'), parent? (index into layers), hidden? (switched off) }],   (MW.1742: left out when there are none)
 *     links: [{ a, edgeA, b, edgeB, want: 'G0' | 'G1' | 'G2' }],      (a, b = item ids; edge names as in surface.js)
 *     solids?: [{ id, name, faces: [surface ids], brep? }] }             (0.9 DC.54: solids bounded by the faces, solid.js; the key is
 *                                                                         left out when there are none, so older readers open it.
 *                                                                         0.12 KRN.1: brep = the solid's exact topology, brep.js —
 *                                                                         optional, untrusted: cleanDoc keeps it only when it is the
 *                                                                         topology of exactly these faces, brep.cleanBrep)
 *     shells?: [{ id, name, faces: [surface ids], closed }] }           (MW.1723: stitched sheets, two or more faces each; MW.1724: open = edges held apart, see sheet.js; a face in at
 *                                                                         most one sheet or solid; left out when there are none)
 *
 *   newDoc() · cleanDoc(x, caps) → doc (untrusted input: every field checked; NurbsError nurbs.err.* when it cannot be read) ·
 *   toJSON(doc) → text · fromJSON(text, caps) → doc · add(doc, kind, geom, { name, id }) → { doc, id } · replace(doc, id, geom) ·
 *   remove(doc, id) (also drops its links) · link(doc, a, edgeA, b, edgeB, want) · item(doc, id) · surfaces(doc) · curves(doc) ·
 *   layerHidden(doc, i) (it or a layer above it is off) · itemHidden(doc, item) · itemColor(doc, item) → '#rrggbb' | null ·
 *   layerPath(doc, i) 'Parent::Child' · lookOf(item) → { layer?, color?, hidden? } ·
 *   continuity(doc, { tol, samples }) → { report, problems } — every link measured (want as set) plus every other shared edge
 *     found (want G0), as Problems (continuity.js) keyed by item id
 *   CAPS = { items: 5000, cvs: 2 000 000 (all items together), layers: 5000, name: 200, bytes: 64 MB }
 */
import * as C from './curve.js';
import * as S from './surface.js';
import * as G from './continuity.js';
import * as T from './trim.js';
import * as B from './solid.js';
import * as FM from './formula.js';   // MW.424
import * as OS from './onsurface.js';   // MW.755
import * as MV from './moves.js';   // MW.1749

const { fail } = C;
export const FORMAT = 'cadcraft-nurbs';
export const VERSION = 1;
export const CAPS = Object.freeze({ items: 5000, cvs: 2000000, layers: 5000, name: 200, bytes: 64 * 1024 * 1024 });
const WANTS = ['G0', 'G1', 'G2', 'G3'];   // MW.1713: G3 from a loft end

export const newDoc = () => ({ format: FORMAT, version: VERSION, unit: 'mm', items: [], links: [] });

const cleanId = (x) => (typeof x === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(x) ? x : null);
// control characters and bidirectional overrides out (names are shown in panels and written into STEP/IGES)
const cleanName = (x, max) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g, '').slice(0, max) : '');

/** 0.16 MW.1340: the user text a .3dm's objects and document carry ([{ key, value, on? }]), kept with the patches and written back. */
function cleanUserText(list) {
  if (!Array.isArray(list)) return null;
  const out = list.filter((t) => t && typeof t.key === 'string' && typeof t.value === 'string' && t.key).slice(0, 500)
    .map((t) => ({ key: t.key.slice(0, 200), value: t.value.slice(0, 4000), ...(t.on === 'geometry' ? { on: 'geometry' } : {}) }));
  return out.length ? out : null;
}

const cleanColor = (x) => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : null);
const DEPTH = 64;   // layers inside layers: no further up than this (a loop of parents ends here too)

/** MW.1742: the layer table (untrusted). A bad entry keeps its place, so the items' indices stay true. */
function cleanLayers(x, caps) {
  if (!Array.isArray(x)) return [];
  const n = Math.min(x.length, caps.layers ?? CAPS.layers);
  const out = [];
  for (let i = 0; i < n; i++) {
    const l = x[i] && typeof x[i] === 'object' ? x[i] : {};
    const parent = Number.isInteger(l.parent) && l.parent >= 0 && l.parent < n && l.parent !== i ? l.parent : null;
    const color = cleanColor(l.color);
    out.push({ name: cleanName(l.name, caps.name), ...(color ? { color } : {}), ...(parent === null ? {} : { parent }), ...(l.hidden === true ? { hidden: true } : {}) });
  }
  return out;
}

/** A layer and the layers above it, nearest first. */
function layerChain(doc, i) {
  const out = [], all = doc.layers || [];
  while (Number.isInteger(i) && all[i] && out.length < DEPTH && !out.includes(all[i])) { out.push(all[i]); i = all[i].parent; }
  return out;
}
export const layerHidden = (doc, i) => layerChain(doc, i).some((l) => l.hidden === true);
export const itemHidden = (doc, it) => it.hidden === true || layerHidden(doc, it.layer);
export const itemColor = (doc, it) => it.color || doc.layers?.[it.layer]?.color || null;
export const layerPath = (doc, i) => layerChain(doc, i).reverse().map((l) => l.name).join('::');
export const lookOf = (it) => ({ ...(it.layer === undefined ? {} : { layer: it.layer }), ...(it.color ? { color: it.color } : {}), ...(it.hidden ? { hidden: true } : {}) });

export function cleanDoc(x, caps = CAPS) {
  if (!x || typeof x !== 'object' || x.format !== FORMAT) fail('nurbs.err.not_doc');
  if (!Number.isInteger(x.version) || x.version < 1) fail('nurbs.err.doc_version');
  if (x.version > VERSION) fail('nurbs.err.doc_newer', { version: x.version });
  if (!Array.isArray(x.items) || x.items.length > caps.items) fail('nurbs.err.too_many', { max: caps.items });
  const out = newDoc();
  if (typeof x.unit === 'string' && x.unit === 'mm') out.unit = 'mm';
  const layers = cleanLayers(x.layers, caps);
  if (layers.length) out.layers = layers;
  const seen = new Set();
  let total = 0;
  x.items.forEach((it, k) => {
    if (!it || typeof it !== 'object') fail('nurbs.err.item', { index: k });
    let id = cleanId(it.id);
    if (!id || seen.has(id)) id = 'n' + (k + 1);
    while (seen.has(id)) id += '_';
    seen.add(id);
    const name = cleanName(it.name, caps.name);
    const said = cleanUserText(it.userText), text = said ? { userText: said } : {};
    const left = caps.cvs - total;
    const color = cleanColor(it.color);
    const look = { ...(Number.isInteger(it.layer) && layers[it.layer] ? { layer: it.layer } : {}), ...(color ? { color } : {}) };
    if (it.kind === 'curve') {
      const c = C.cleanCurve(it.curve, { maxCvs: Math.max(0, left) });
      total += c.cvs.length;
      const fm = FM.cleanFormula(it.formula);   // MW.424
      const on = OS.cleanOn(it.on);   // MW.755: a curve drawn on a surface keeps where its points are
      const key = typeof it.key === 'string' && /^[A-Za-z0-9]{1,40}$/.test(it.key) ? it.key : null;   // 0.15: the mark a host keeps on a curve it refers to (PartCraft's Path pattern)
      out.items.push({ id, name, kind: 'curve', curve: c, ...(key ? { key } : {}), ...(fm ? { formula: fm } : {}), ...(on ? { on } : {}), ...look, ...text, ...(it.hidden === true ? { hidden: true } : {}) });
    } else if (it.kind === 'surface') {
      const s = S.cleanSurface(it.surface, { maxCvs: Math.max(0, left) });
      total += s.cvs.length * s.cvs[0].length;
      const trim = it.trim == null ? null : T.cleanTrim(it.trim, s);   // 0.8 DC.54 S2: the part of the patch that is shown
      const key = typeof it.key === 'string' && /^[A-Za-z0-9]{1,40}$/.test(it.key) ? it.key : null;   // 0.15: the mark a host keeps on a surface it refers to (PartCraft's Boundary fill)
      // aka (0.12 KRN.1 phase 3c): the other names a face of a solid answers to (faces that merged into it in a Boolean)
      const aka = Array.isArray(it.aka) ? [...new Set(it.aka.slice(0, 64).map((n) => cleanName(n, caps.name)).filter((n) => n && n !== name))] : [];
      const patch = cleanPatch(it.patch);   // MW.1258: what a patch was made from
      const fill = cleanId(it.fill);   // MW.1538: the faces of one Fill hole are one set
      const moves = it.moves == null ? null : MV.clean(it.moves, s);   // MW.1749
      out.items.push({ id, name, kind: 'surface', surface: s, ...(key ? { key } : {}), ...(patch ? { patch } : {}), ...(fill ? { fill } : {}), ...(trim ? { trim } : {}), ...(aka.length ? { aka } : {}), ...(moves ? { moves } : {}), ...look, ...text, ...(it.hidden === true ? { hidden: true } : {}) });
    } else fail('nurbs.err.item', { index: k });
    if (total > caps.cvs) fail('nurbs.err.too_many', { max: caps.cvs });
  });
  const ids = new Map(out.items.map((i) => [i.id, i]));
  for (const l of Array.isArray(x.links) ? x.links.slice(0, caps.items * 4) : []) {
    if (!l || typeof l !== 'object') continue;
    const a = ids.get(l.a), b = ids.get(l.b);
    if (!a || !b || a.kind !== 'surface' || b.kind !== 'surface' || l.a === l.b) continue;
    if (!S.EDGES.includes(l.edgeA) || !S.EDGES.includes(l.edgeB)) continue;
    out.links.push({ a: l.a, edgeA: l.edgeA, b: l.b, edgeB: l.edgeB, want: WANTS.includes(l.want) ? l.want : 'G0' });
  }
  const sol = B.cleanSolids(x.solids, out.items);
  if (sol.length) out.solids = sol;
  const sheets = B.cleanShells(x.shells, out.items, sol);
  if (sheets.length) out.shells = sheets;
  const docText = cleanUserText(x.userText);
  if (docText) out.userText = docText;
  return out;
}

export const toJSON = (doc) => JSON.stringify(doc);
export function fromJSON(text, caps = CAPS) {
  if (typeof text !== 'string' || text.length > caps.bytes) fail('nurbs.err.too_big');
  let x;
  try { x = JSON.parse(text); } catch { fail('nurbs.err.not_doc'); }
  return cleanDoc(x, caps);
}

export const item = (doc, id) => doc.items.find((i) => i.id === id) || null;
export const surfaces = (doc) => doc.items.filter((i) => i.kind === 'surface');
export const curves = (doc) => doc.items.filter((i) => i.kind === 'curve');

function nextId(doc, kind) {
  const pre = kind === 'curve' ? 'c' : 's';
  let n = doc.items.length + 1;
  while (doc.items.some((i) => i.id === pre + n)) n++;
  return pre + n;
}

export function add(doc, kind, geom, { name = '', id = null } = {}) {
  const nid = cleanId(id) && !item(doc, id) ? id : nextId(doc, kind);
  const g = kind === 'curve' ? C.cleanCurve(geom) : S.cleanSurface(geom);
  const it = { id: nid, name: cleanName(name, CAPS.name), kind, [kind]: g };
  return { doc: { ...doc, items: [...doc.items, it] }, id: nid };
}

export function replace(doc, id, geom) {
  const it = item(doc, id);
  if (!it) fail('nurbs.err.no_item');
  const g = it.kind === 'curve' ? C.cleanCurve(geom) : S.cleanSurface(geom);
  // MW.424: a curve edited by hand no longer is the formula it was made from; MW.1749: nor is a surface its kept moves
  return { ...doc, items: doc.items.map((i) => { if (i.id !== id) return i; const c = { ...i, [i.kind]: g }; delete c.formula; delete c.on; delete c.patch; delete c.moves; return c; }) };
}

/** MW.1258: what a patch was made from (untrusted input: every field checked), or null. */
export function cleanPatch(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.curves) || (x.curves.length !== 3 && x.curves.length !== 4)) return null;
  const curves = x.curves.map(cleanId);
  if (curves.some((c) => !c)) return null;
  const continuity = curves.map((_, i) => (Array.isArray(x.continuity) && WANTS.includes(x.continuity[i]) ? x.continuity[i] : 'G0'));
  const neighbours = curves.map((_, i) => { const n = Array.isArray(x.neighbours) ? x.neighbours[i] : null; return n && cleanId(n.surface) && S.EDGES.includes(n.edge) ? { surface: n.surface, edge: n.edge } : null; });
  const crown = typeof x.crown === 'number' && Number.isFinite(x.crown) && Math.abs(x.crown) <= 1e6 ? x.crown : 0;
  return { curves, continuity, neighbours, ...(crown ? { crown } : {}) };
}

export function setPatch(doc, id, patch) {
  const x = cleanPatch(patch);
  return { ...doc, items: doc.items.map((i) => { if (i.id !== id) return i; const c = { ...i }; if (x) c.patch = x; else delete c.patch; return c; }) };
}

/** MW.755: keep on a curve which surface it was drawn on, and the places clicked (onsurface.cleanOn). */
export function setOn(doc, id, on) {
  const it = item(doc, id);
  if (!it || it.kind !== 'curve') fail('nurbs.err.no_item');
  const x = OS.cleanOn(on);
  return { ...doc, items: doc.items.map((i) => { if (i.id !== id) return i; const c = { ...i }; if (x) c.on = x; else delete c.on; return c; }) };
}

/** Set (or with null clear) a surface's trim: { outer, holes } of [u, v] loops (trim.js). */
export function setTrim(doc, id, trim) {
  const it = item(doc, id);
  if (!it || it.kind !== 'surface') fail('nurbs.err.no_item');
  const t = trim == null ? null : T.cleanTrim(trim, it.surface);
  return { ...doc, items: doc.items.map((i) => { if (i.id !== id) return i; const c = { ...i }; if (t) c.trim = t; else delete c.trim; return c; }) };
}

export function remove(doc, id) {
  const out = { ...doc, items: doc.items.filter((i) => i.id !== id), links: doc.links.filter((l) => l.a !== id && l.b !== id) };
  if (Array.isArray(doc.solids)) {   // a face taken out of a solid leaves it open: the solid group goes, its other faces stay
    const sol = doc.solids.filter((b) => !b.faces.includes(id));
    if (sol.length) out.solids = sol; else delete out.solids;
  }
  if (Array.isArray(doc.shells)) {   // MW.1723: a face taken out of a sheet leaves the others sewn (and the sheet open)
    let list = doc.shells.map((b) => (b.faces.includes(id) ? { ...b, faces: b.faces.filter((f) => f !== id), closed: false } : b)).filter((b) => b.faces.length >= 2);
    list = list.map((b) => { if (!b.open?.some((r) => r[0] === id || r[1] === id)) return b; const { open, ...rest } = b, left = open.filter((r) => r[0] !== id && r[1] !== id); return left.length ? { ...rest, open: left } : rest; });   // MW.1724
    if (list.length) out.shells = list; else delete out.shells;
  }
  return out;
}

/** MW.1538: mark surfaces as one linked set (the faces of one Fill hole), named by the first of them. */
export function setFill(doc, ids) {
  return { ...doc, items: doc.items.map((i) => (ids.includes(i.id) ? { ...i, fill: ids[0] } : i)) };
}

/** MW.1538: the ids of the set a surface belongs to (itself alone when it is in none). */
export function fillSet(doc, id) {
  const it = item(doc, id);
  return it && it.fill ? doc.items.filter((i) => i.fill === it.fill).map((i) => i.id) : it ? [id] : [];
}

export function link(doc, a, edgeA, b, edgeB, want = 'G1') {
  if (!WANTS.includes(want)) fail('nurbs.err.continuity');
  const ia = item(doc, a), ib = item(doc, b);
  if (!ia || !ib || ia.kind !== 'surface' || ib.kind !== 'surface' || a === b) fail('nurbs.err.no_item');
  if (!S.EDGES.includes(edgeA) || !S.EDGES.includes(edgeB)) fail('nurbs.err.edge');
  const same = (l) => (l.a === a && l.edgeA === edgeA && l.b === b && l.edgeB === edgeB) || (l.a === b && l.edgeA === edgeB && l.b === a && l.edgeB === edgeA);
  return { ...doc, links: [...doc.links.filter((l) => !same(l)), { a, edgeA, b, edgeB, want }] };
}

export function continuity(doc, { tol = G.TOL, samples = 33 } = {}) {
  const list = surfaces(doc), idx = new Map(list.map((it, i) => [it.id, i])), geo = list.map((it) => it.surface);
  const edges = doc.links.filter((l) => idx.has(l.a) && idx.has(l.b)).map((l) => ({ a: idx.get(l.a), edgeA: l.edgeA, b: idx.get(l.b), edgeB: l.edgeB, want: l.want }));
  const key = (e) => [e.a + e.edgeA, e.b + e.edgeB].sort().join('|');
  const have = new Set(edges.map(key));
  for (const e of G.sharedEdges(geo, { tol: Math.max(tol.g0 * 10, 1e-6) })) if (!have.has(key(e))) { edges.push({ ...e, want: 'G0' }); have.add(key(e)); }
  const report = G.patchReport(geo, { tol, samples, edges });
  return { report, problems: G.problems(report, { ids: list.map((it) => it.id) }) };
}
