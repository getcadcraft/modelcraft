/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc-graft.js — the package ifc-read.js made, put into a ModelCraft model: one group for the file, a group per level,
 * and in it every element as a named placement with a tag for its class and its own read-only data (`inst.ifc`).
 * A shape used by many elements is one mesh definition placed many times; an element of several pieces is a group,
 * shared by the elements built the same way. No DOM: the page and the Node test run it.
 *
 *   await buildMeshes(shapes, { onProgress }) → [Mesh]                  the slow part, outside model.change (it yields)
 *   graftIfc(model, pkg, meshes, { name, t }) → { def, report }         inside model.change(); `def` is not placed
 */
import { Mesh, FL_SHARP } from '../mesh.js';
import { ident, mmul, invert } from '../vec.js';

const SHARP = Math.cos((30 * Math.PI) / 180);
const WELD = 1e5;   // points closer than 0.01 mm are one vertex

/** Class → [tag word, ModelCraft building class]; a class not listed is tagged with its own name. */
const CLASSES = {
  IfcWall: ['wall', 'wall'], IfcWallStandardCase: ['wall', 'wall'], IfcWallElementedCase: ['wall', 'wall'], IfcCurtainWall: ['curtain', null],
  IfcSlab: ['slab', 'slab'], IfcSlabStandardCase: ['slab', 'slab'], IfcRoof: ['roof', 'roof'], IfcDoor: ['door', 'door'], IfcDoorStandardCase: ['door', 'door'],
  IfcWindow: ['window', 'window'], IfcWindowStandardCase: ['window', 'window'], IfcColumn: ['column', 'column'], IfcBeam: ['beam', 'beam'],
  IfcStair: ['stair', 'stair'], IfcStairFlight: ['stair', 'stair'], IfcRamp: ['ramp', 'ramp'], IfcRampFlight: ['ramp', 'ramp'], IfcRailing: ['railing', 'railing'],
  IfcCovering: ['covering', 'covering'], IfcFurniture: ['furniture', 'furniture'], IfcFurnishingElement: ['furniture', 'furniture'],
  IfcFooting: ['footing', 'footing'], IfcPile: ['footing', 'footing'], IfcPlate: ['framing', null], IfcMember: ['framing', null],
  IfcGeographicElement: ['site', null], IfcSite: ['site', null], IfcBuildingElementProxy: ['other', null],
};
export const TAG_WORDS = [...new Set(Object.values(CLASSES).map((c) => c[0]))];
export const classInfo = (cls) => CLASSES[cls] || null;

function meshOf(shape) {
  const { pos, idx } = shape, map = new Map(), remap = new Int32Array(pos.length / 3), pts = [];
  for (let i = 0; i < remap.length; i++) {
    const k = Math.round(pos[i * 3] * WELD) + ',' + Math.round(pos[i * 3 + 1] * WELD) + ',' + Math.round(pos[i * 3 + 2] * WELD);
    let v = map.get(k);
    if (v === undefined) { v = pts.length / 3; map.set(k, v); pts.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); }
    remap[i] = v;
  }
  const fi = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = remap[idx[i]], b = remap[idx[i + 1]], c = remap[idx[i + 2]];
    if (a !== b && b !== c && a !== c) fi.push(a, b, c);
  }
  const mesh = new Mesh();
  if (!fi.length) return mesh;
  mesh._bulk(Float64Array.from(pts), pts.length / 3, new Int32Array(fi.length / 3).fill(3), Int32Array.from(fi));
  // the diagonals of a flat face stay soft (not drawn); a real corner is a sharp edge
  const a = [0, 0, 0], b = [0, 0, 0];
  for (let h = 0; h < mesh.nh; h++) {
    const tw = mesh.hTw[h];
    if (tw < h) continue;
    mesh.faceNormal(mesh.hF[h], a); mesh.faceNormal(mesh.hF[tw], b);
    if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < SHARP) mesh.setEdgeFlag(h, FL_SHARP);
  }
  return mesh;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export async function buildMeshes(shapes, { onProgress = () => {}, signal = null } = {}) {
  const out = new Array(shapes.length);
  let t0 = now();
  for (let i = 0; i < shapes.length; i++) {
    out[i] = meshOf(shapes[i]);
    if (now() - t0 > 40) {
      onProgress(i + 1, shapes.length);
      await new Promise((r) => setTimeout(r, 0));
      t0 = now();
      if (signal?.aborted) return null;
    }
  }
  return out;
}

/** The modes of the Tags choice; anything else is 'class'. */
export const TAG_MODES = ['class', 'layer', 'none'];
export const tagMode = (v) => (TAG_MODES.includes(v) ? v : 'class');

/**
 * A tag by name: the model's own when it has one, else a new one marked `ifcMade` (saved with the tag), which retag() may
 * remove again once nothing uses it. A tag the person made, or that was already there, is never marked and never removed.
 */
function tagNamed(model, word) {
  const had = model.tag(word);
  if (had) return had.name;
  if (model.tags.length >= 1000) return '';
  model.tags.push({ name: word, ifcMade: true });
  return word;
}
const classWord = (cls, t) => { const info = classInfo(cls); return info ? t('ifc.in.tag.' + info[0]) : cls.replace(/^Ifc/, ''); };

/** The tag a placement of this IFC data gets in a mode ('' = none). `ifc` is inst.ifc: cls and layer. */
function wantedTag(model, ifc, mode, t, memo) {
  if (mode === 'none') return '';
  const key = mode === 'layer' ? ifc.layer : ifc.cls;
  if (!key) return '';
  let nm = memo.get(key);
  if (nm === undefined) memo.set(key, (nm = tagNamed(model, mode === 'layer' ? key : classWord(key, t))));
  return nm;
}

/**
 * Tags of an import changed afterwards, inside the caller's model.change(): every element under `def` (the import's group)
 * gets its tag from its class, its layer or none; then tags marked as made by an import that no placement uses any more are
 * removed. Elements are the placements that carry inst.ifc. Tags of the person's own are kept. Returns the removed names.
 */
export function retag(model, def, mode, t) {
  mode = tagMode(mode);
  const seen = new Set(), memo = new Map();
  const walk = (d) => {
    if (seen.has(d.id)) return;
    seen.add(d.id);
    for (const inst of d.insts.values()) {
      if (inst.ifc) {
        const nm = wantedTag(model, inst.ifc, mode, t, memo);
        if (nm) inst.tag = nm; else delete inst.tag;
      } else { const c = model.defs.get(inst.def); if (c && c.kind !== 'mesh') walk(c); }
    }
  };
  walk(def);
  const used = new Set();
  for (const d of model.defs.values()) for (const i of d.insts.values()) if (i.tag) used.add(i.tag);
  const gone = model.tags.filter((g) => g.ifcMade && !used.has(g.name)).map((g) => g.name);
  if (gone.length) model.tags = model.tags.filter((g) => !gone.includes(g.name));
  return gone;
}

export function graftIfc(model, pkg, meshes, { name, t, tags = 'class' }) {
  tags = tagMode(tags);
  const report = { elements: 0, levels: pkg.levels.length, shapes: 0, byClass: {}, materials: new Set(), schema: pkg.schema, layers: pkg.layers || 0, layersOver: pkg.layersOver || 0 };
  const tagNames = new Map();
  const tagFor = (cls) => {
    let nm = tagNames.get(cls);
    if (nm === undefined) tagNames.set(cls, (nm = tagNamed(model, classWord(cls, t))));
    return nm;
  };

  const top = model.newDef('group', String(name).slice(0, 120));
  // one group per level, lowest first; elements on no storey in their own group at the end
  const order = pkg.levels.map((_, i) => i).sort((a, b) => pkg.levels[a].elevation - pkg.levels[b].elevation);
  const levelName = (i) => pkg.levels[i].name || t('ifc.in.level', { n: order.indexOf(i) + 1 });
  const groups = new Map();
  const groupOf = (level) => {
    let g = groups.get(level);
    if (!g) groups.set(level, (g = model.newDef('group', level < 0 ? t('ifc.in.nolevel') : levelName(level))));
    return g;
  };
  for (const i of order) if (pkg.elements.some((e) => e.level === i)) groupOf(i);

  const shapeDefs = new Map();
  const shapeDef = (s, label) => {
    let d = shapeDefs.get(s);
    if (!d) { d = model.newMeshDef(meshes[s], label); shapeDefs.set(s, d); report.shapes++; }
    return d;
  };
  const built = new Map();   // the pieces of an element of several → its group
  for (const e of pkg.elements) {
    const pieces = e.pieces.filter((p) => meshes[p.s].faceCount > 0);
    if (!pieces.length) continue;
    const label = e.name || e.type || e.cls.replace(/^Ifc/, '');
    let defId, m, color = null;
    if (pieces.length === 1) {
      defId = shapeDef(pieces[0].s, label).id; m = pieces[0].m; color = pieces[0].color;
    } else {
      m = pieces[0].m;
      const back = invert(m) || ident();
      const rel = pieces.map((p) => (p.m === m || p.m.every((x, k) => x === m[k]) ? ident() : mmul(back, p.m)));
      const key = pieces.map((p, i) => p.s + ':' + p.color + ':' + rel[i].map((x) => Math.round(x * 1e6)).join(',')).join('|');
      let g = built.get(key);
      if (!g) {
        g = model.newDef('component', e.type || label);
        pieces.forEach((p, i) => { const iid = model.place(g, shapeDef(p.s, label).id, rel[i]); const q = g.insts.get(iid); q.color = p.color; q.name = t('ifc.in.part', { n: i + 1 }); });
        built.set(key, g);
      }
      defId = g.id;
    }
    const into = groupOf(e.level);
    const inst = into.insts.get(model.place(into, defId, m));
    inst.name = label.slice(0, 120);
    if (color) inst.color = color;
    const ctag = tagFor(e.cls);   // made for the report's class line whatever the mode; retag below drops what the mode does not use
    const bc = classInfo(e.cls)?.[1];
    if (bc) inst.ifcClass = bc;
    inst.ifc = { cls: e.cls, ...(e.type ? { type: e.type } : {}), ...(e.tag ? { mark: e.tag } : {}), ...(e.guid ? { guid: e.guid } : {}),
      ...(e.level >= 0 ? { level: levelName(e.level) } : {}), ...(e.layer ? { layer: e.layer } : {}), ...(e.materials.length ? { materials: e.materials } : {}), ...(e.props.length ? { props: e.props } : {}) };
    report.elements++;
    report.byClass[ctag] = (report.byClass[ctag] || 0) + 1;
    for (const mat of e.materials) report.materials.add(mat);
  }
  for (const i of [...order, -1]) { const g = groups.get(i); if (g && g.insts.size) model.place(top, g.id, ident()); else if (g) model.defs.delete(g.id); }
  if (!report.elements) throw Object.assign(new Error('nothing to draw'), { code: 'ifc.empty' });   // i18n-ignore: a code; the page says it in the person's language
  if (!model.storeys.length && pkg.levels.length) model.storeys = order.slice(0, 500).map((i) => ({ name: levelName(i), elevation: pkg.levels[i].elevation - (pkg.origin ? pkg.origin[2] : 0) }));
  report.materials = [...report.materials];
  retag(model, top, tags, t);   // the mode's tags (class: as built above), and no tag left over from the other modes
  return { def: top, report };
}
