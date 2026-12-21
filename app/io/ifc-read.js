/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only; the words a person reads come from ifc-import.js on the page */
/**
 * ifc-read.js — an IFC file (cc-ifc, ../ifc/) read into one plain package for ModelCraft: the levels, the shapes (each
 * repeated shape once) and the elements that place them, with class, type, layer, materials and properties. DOM-free: the
 * worker (ifc-worker.js) and the Node test run it. Lengths are meters, Z up, as ModelCraft holds them.
 *
 *   readIfc(bytes, { onProgress(done, total) }) → { schema, levels [{name, elevation}], shapes [{pos, idx}], elements
 *     [{ name, cls, type, tag, guid, level (index | -1), materials [..], props [[key, value]], pieces [{ s, m, color }] }],
 *     origin [x, y, z] | null, notes [..], noShape }      api.Init (manifold) is the caller's job: openings need it
 */
import { IfcAPI } from '../ifc/api.js';
import { makeSharer } from '../ifc/mesh-share.js';

export const MAX_PROPS = 200;
export const MAX_LAYERS = 500;   // different layer names kept; the rest read as no layer
export const cleanLayer = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').trim().slice(0, 80).trim();
const FAR = 10000;   // meters: a model placed farther out is moved to the origin, and the report says by how much
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const val = (v) => {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(val).filter((x) => x !== '').join(', ');
  if (typeof v === 'object') {
    if ('typed' in v) return val(v.value);
    if ('enum' in v) return v.enum === 'T' ? 'true' : v.enum === 'F' ? 'false' : v.enum === 'U' ? 'unknown' : String(v.enum);
    return '';
  }
  if (typeof v === 'number') return String(+v.toPrecision(15));
  return String(v);
};
const ref = (v) => (v && typeof v === 'object' && typeof v.ref === 'number' ? v.ref : null);
const refs = (v) => (Array.isArray(v) ? v.map(ref).filter((x) => x !== null) : []);

/** The lookups an element needs, each made once over the whole file. */
function indexes(f) {
  const rel = (type, one, many) => {
    const map = new Map();
    for (const id of f.ofType(type, true)) {
      const p = f.params(id);
      const target = ref(p[one]);
      if (target === null) continue;
      for (const r of refs(p[many])) { let a = map.get(r); if (!a) map.set(r, (a = [])); a.push(target); }
    }
    return map;
  };
  return {
    contained: rel('IFCRELCONTAINEDINSPATIALSTRUCTURE', 5, 4),
    parent: rel('IFCRELAGGREGATES', 4, 5),
    psets: rel('IFCRELDEFINESBYPROPERTIES', 5, 4),
    typed: rel('IFCRELDEFINESBYTYPE', 5, 4),
    material: rel('IFCRELASSOCIATESMATERIAL', 5, 4),
  };
}

/** The storey an element sits on: its container, else its container's or its assembly's, climbing up. */
function storeyOf(f, ix, id) {
  const seen = new Set();
  let cur = id;
  while (cur !== null && cur !== undefined && !seen.has(cur)) {
    seen.add(cur);
    if (f.type(cur) === 'IFCBUILDINGSTOREY') return cur;
    cur = ix.contained.get(cur)?.[0] ?? ix.parent.get(cur)?.[0] ?? null;
  }
  return null;
}

function materialNames(f, id, out = [], depth = 0) {
  const t = f.type(id);
  if (!t || depth > 4) return out;
  const p = f.params(id);
  const go = (x) => { const r = ref(x); if (r !== null) materialNames(f, r, out, depth + 1); };
  if (t === 'IFCMATERIAL') { const n = val(p[0]); if (n && !out.includes(n)) out.push(n); }
  else if (t === 'IFCMATERIALLAYERSETUSAGE' || t === 'IFCMATERIALPROFILESETUSAGE' || t === 'IFCMATERIALLAYER') go(p[0]);
  else if (t === 'IFCMATERIALLAYERSET' || t === 'IFCMATERIALLIST') for (const r of refs(p[0])) materialNames(f, r, out, depth + 1);
  else if (t === 'IFCMATERIALPROFILESET' || t === 'IFCMATERIALCONSTITUENTSET') for (const r of refs(p[2])) materialNames(f, r, out, depth + 1);
  else if (t === 'IFCMATERIALPROFILE' || t === 'IFCMATERIALCONSTITUENT') go(p[2]);
  return out;
}

/** One property set or quantity set as [key, value] rows. */
function setRows(f, id) {
  const t = f.type(id), p = t && f.params(id);
  if (!p) return [];
  const set = val(p[2]), rows = [];
  if (t === 'IFCPROPERTYSET') {
    for (const r of refs(p[4])) {
      const tp = f.type(r), q = tp && f.params(r);
      if (tp === 'IFCPROPERTYSINGLEVALUE' || tp === 'IFCPROPERTYENUMERATEDVALUE' || tp === 'IFCPROPERTYLISTVALUE') rows.push([set + '.' + val(q[0]), val(q[2])]);
    }
  } else if (t === 'IFCELEMENTQUANTITY') {
    for (const r of refs(p[5])) { const q = f.params(r); if (q) rows.push([set + '.' + val(q[0]), val(q[3])]); }
  }
  return rows;
}

/** Layers (IfcPresentationLayerAssignment, also the with-style form): one map from a representation or item id to its layer name, made once. */
function layerIndex(f) {
  const of = new Map(), names = new Set();
  let extra = 0;
  for (const id of f.ofType('IFCPRESENTATIONLAYERASSIGNMENT', true)) {
    const p = f.params(id), nm = cleanLayer(val(p[0]));
    if (!nm) continue;
    if (!names.has(nm)) { if (names.size >= MAX_LAYERS) { extra++; continue; } names.add(nm); }
    for (const r of refs(p[2])) if (!of.has(r)) of.set(r, nm);
  }
  /** The layer of a product: the one most of its representation items sit on (ties: the lower name); a mapped item counts through its source. */
  const layerOf = (id) => {
    if (!of.size) return '';
    const votes = new Map();
    const vote = (n) => votes.set(n, (votes.get(n) || 0) + 1);
    const rep = (r, inherited, depth) => {
      if (f.type(r)) {
        const own = of.get(r) ?? inherited, p = f.params(r);
        if (!p) return;
        for (const it of refs(p[3])) item(it, own, depth);
      }
    };
    const item = (it, inherited, depth) => {
      const l = of.get(it) ?? inherited;
      if (f.type(it) === 'IFCMAPPEDITEM' && depth < 4 && !of.has(it)) {
        const src = ref(f.params(it)[0]), mp = src !== null ? f.params(src) : null, mr = mp ? ref(mp[1]) : null;
        if (mr !== null) { rep(mr, inherited, depth + 1); return; }
      }
      if (l) vote(l);
    };
    const p = f.params(id), pds = ref(p[6]), sp = pds !== null && f.type(pds) === 'IFCPRODUCTDEFINITIONSHAPE' ? f.params(pds) : null;
    if (sp) for (const r of refs(sp[2])) rep(r, undefined, 0);
    let best = '', n = 0;
    for (const [k, v] of votes) if (v > n || (v === n && k < best)) { best = k; n = v; }
    return best;
  };
  return { layerOf, count: names.size + extra, kept: names.size };
}

const hex = (c) => '#' + [c.x, c.y, c.z].map((x) => Math.max(0, Math.min(255, Math.round(x * 255))).toString(16).padStart(2, '0')).join('');

/** An .ifczip is a ZIP holding one .ifc file: that file's bytes; any other bytes come back as they are. */
export async function unzipIfc(bytes) {
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4)) return bytes;
  const { openZip } = await import('../skp/zip.js');
  try {
    const zip = openZip(bytes, 0), name = zip.names.find((n) => /\.ifc$/i.test(n));
    if (name) return await zip.read(name);
  } catch { /* damaged, too big or encrypted: refused below as not an IFC file */ }
  throw Object.assign(new Error('not an IFC file'), { code: 'ifc.bad' });
}

export async function readIfc(bytes, { api = null, onProgress = () => {} } = {}) {
  bytes = await unzipIfc(bytes);
  if (!api) { api = new IfcAPI(); await api.Init({ manifold: false }); }
  const mid = api.OpenModel(bytes);
  if (mid < 0) throw Object.assign(new Error('not an IFC file'), { code: 'ifc.bad' });
  const f = api.file(mid);
  if (!f.ofType('IFCPROJECT').length) { api.CloseModel(mid); throw Object.assign(new Error('not an IFC file'), { code: 'ifc.bad' }); }
  const geo = api.geometry(mid);
  geo.tracking = true;
  const u = geo.g.lengthUnit;
  const ix = indexes(f);
  const lay = layerIndex(f);   // built once; an element looks its layer up through its own representations

  // levels: storeys of the same name and height are one level (a file of several buildings)
  const levels = [], levelKey = new Map(), levelOfStorey = new Map();
  for (const id of f.ofType('IFCBUILDINGSTOREY')) {
    const p = f.params(id), name = val(p[2]) || val(p[7]), elevation = (typeof p[9] === 'number' ? p[9] : 0) * u;
    const key = name + '|' + elevation.toFixed(4);
    if (!levelKey.has(key)) { levelKey.set(key, levels.length); levels.push({ name, elevation }); }
    levelOfStorey.set(id, levelKey.get(key));
  }

  const share = makeSharer(), shapes = [], elements = [];
  const setCache = new Map();
  const rowsOf = (id) => { let r = setCache.get(id); if (!r) setCache.set(id, (r = setRows(f, id))); return r; };
  const ids = geo.products();
  let origin = null, first = true, noShape = 0, t0 = now();
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    let pieces = [];
    try { pieces = geo.pieces(id); } catch (e) { geo.note('An element could not be drawn: ' + String(e?.message || e)); }
    const out = [];
    for (const pc of pieces) {
      const g = api.GetGeometry(mid, pc.geometryExpressID ?? pc.geomId);
      const verts = g.GetVertexData(), idx = g.GetIndexData();
      if (!idx.length) continue;
      const { shape, isNew } = share(pc.geomId, verts, idx);
      if (isNew) {
        const pos = new Float64Array(shape.pos.length);
        for (let k = 0; k < pos.length; k++) pos[k] = shape.pos[k] * u;
        shapes[shape.sid] = { pos, idx: shape.idx.slice() };
      }
      const m = Array.from(pc.matrix);
      m[12] *= u; m[13] *= u; m[14] *= u;
      if (first) { first = false; if (Math.max(Math.abs(m[12]), Math.abs(m[13]), Math.abs(m[14])) > FAR) origin = [Math.round(m[12]), Math.round(m[13]), Math.round(m[14])]; }
      if (origin) { m[12] -= origin[0]; m[13] -= origin[1]; m[14] -= origin[2]; }
      out.push({ s: shape.sid, m, color: hex(pc.color) });
    }
    geo.sweep();
    if (!out.length) noShape++;
    else {
      const p = f.params(id);
      const typeId = ix.typed.get(id)?.[0] ?? null, tp = typeId !== null ? f.params(typeId) : null;
      const props = [], seen = new Set();
      const add = (rows) => { for (const [k, v] of rows) if (v !== '' && !seen.has(k) && props.length < MAX_PROPS) { seen.add(k); props.push([k, v]); } };
      for (const s of ix.psets.get(id) || []) add(rowsOf(s));
      if (tp) for (const s of refs(tp[5])) add(rowsOf(s));
      const mats = [];
      for (const m of ix.material.get(id) || (typeId !== null ? ix.material.get(typeId) : null) || []) materialNames(f, m, mats);
      const up = f.type(id), st = storeyOf(f, ix, id);
      elements.push({
        ...(lay.kept ? (() => { const l = lay.layerOf(id); return l ? { layer: l } : {}; })() : {}),
        name: val(p[2]), cls: f.schema.entity(up)?.name || up, type: tp ? val(tp[2]) : val(p[4]), tag: val(p[7]), guid: val(p[0]),
        level: st === null ? -1 : levelOfStorey.get(st) ?? -1, materials: mats, props, pieces: out,
      });
    }
    if (now() - t0 > 100) { t0 = now(); onProgress(i + 1, ids.length); await new Promise((r) => setTimeout(r, 0)); }
  }
  onProgress(ids.length, ids.length);
  const notes = [...geo.notes].map(([text, n]) => (n > 1 ? text + ' (' + n + ')' : text)).slice(0, 20);
  const schema = f.schemaName;
  api.CloseModel(mid);
  return { schema, levels, shapes, elements, origin, notes, noShape, layers: lay.kept, layersOver: lay.count - lay.kept };
}
