/* SPDX-License-Identifier: Apache-2.0 */
/**
 * finishes-mc.js: LAB PROOF (docs/LIBRARY-FINISHES-SPEC.md). Put a Library object's finishes on its faces. DOM-free.
 *
 *   sidecar  { format: 'cadcraft-finishes', format_version: 1, item_sha256, parts: [{ name, finish, tri0, tri1 }] }
 *            (triangle ranges of the item's mesh body; finish = a material id of render/materials.js)
 *   cleanFinishes(sidecar, ntri, sha?) → parts | null          a sidecar from anywhere, checked against the body it is for
 *   finishPolys(polys, parts)                                  colors bodyPolys() output (each poly carries `tri`) before meshDef
 *   applyFinishes(def, item, parts) → number of faces painted  an object ALREADY placed: its faces are matched to the body's
 *            triangles by their corners (the placed definition stands with the footprint's middle at (0, 0) or where the file
 *            put it, so both are tried), so edits to other faces do not disturb it
 */
import { paintFaces } from './model.js';

const MM = 0.001, ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

export function cleanFinishes(sidecar, ntri, sha = null) {
  if (!sidecar || sidecar.format !== 'cadcraft-finishes' || sidecar.format_version !== 1 || !Array.isArray(sidecar.parts) || sidecar.parts.length > 2000) return null;
  if (sha && sidecar.item_sha256 !== sha) return null;   // the sidecar was made for another body
  const out = [];
  for (const p of sidecar.parts) {
    if (!p || !ID.test(String(p.finish)) || !Number.isInteger(p.tri0) || !Number.isInteger(p.tri1) || p.tri0 < 0 || p.tri1 <= p.tri0 || p.tri1 > ntri) return null;
    out.push({ name: String(p.name || '').slice(0, 80), finish: p.finish, tri0: p.tri0, tri1: p.tri1 });
  }
  return out;
}

/** One finish id (or null) for every triangle of the body. */
export function perTriangle(parts, ntri) {
  const out = new Array(ntri).fill(null);
  for (const p of parts) for (let i = p.tri0; i < p.tri1; i++) out[i] = p.finish;
  return out;
}

export function finishPolys(polys, parts) {
  let n = 0; for (const p of parts) n = Math.max(n, p.tri1);
  const of = perTriangle(parts, n);
  for (const poly of polys) if (of[poly.tri]) poly.color = 'mat:' + of[poly.tri];
  return polys;
}

const key = (pts) => pts.map((v) => v.map((x) => Math.round(x * 1e4)).join(',')).sort().join(' ');

/** → Map face id → triangle number of the item's body, for the faces of an object placed from it. */
export function matchFaces(def, item) {
  const b = item.body, out = new Map();
  if (!b || b.type !== 'mesh') return out;
  const ntri = b.indices.length / 3, pos = b.positions;
  const tri = (i) => [0, 1, 2].map((k) => { const v = b.indices[3 * i + k]; return [pos[3 * v] * MM, pos[3 * v + 1] * MM, pos[3 * v + 2] * MM]; });
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < ntri; i++) for (const v of tri(i)) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); z0 = Math.min(z0, v[2]); }
  for (const [ox, oy, oz] of [[0, 0, 0], [(x0 + x1) / 2, (y0 + y1) / 2, z0]]) {
    const want = new Map();
    for (let i = 0; i < ntri; i++) want.set(key(tri(i).map((v) => [v[0] - ox, v[1] - oy, v[2] - oz])), i);
    const hits = new Map();
    for (const [fid, f] of def.faces) { const t = want.get(key(f.loops[0].map((v) => def.verts.get(v)))); if (t !== undefined) hits.set(fid, t); }
    if (hits.size > out.size) { out.clear(); for (const [k, v] of hits) out.set(k, v); }
  }
  return out;
}

export function applyFinishes(def, item, parts) {
  const b = item.body;
  if (!b || b.type !== 'mesh') return 0;
  const of = perTriangle(parts, b.indices.length / 3);
  let n = 0;
  for (const [fid, t] of matchFaces(def, item)) if (of[t]) { paintFaces(def, [fid], 'mat:' + of[t]); n++; }
  return n;
}

/* ---- customization (LAB PROOF): a block says what may be changed; the placed copy keeps the record ---- */

const TURNS = /^veneer-/;   // furniture woods have an upright twin, so grain runs down a leg or a door
const paintOf = (finish, up) => (finish.startsWith('#') ? finish : 'mat:' + finish + (up && TURNS.test(finish) ? '-up' : ''));

function paintZone(def, z) {
  const up = new Set(z.up);
  for (const fid of z.faces) if (def.faces.has(fid)) paintFaces(def, [fid], paintOf(z.finish, up.has(fid)));
}

/**
 * custom = { level: 'locked'|'whole'|'zones', zones: [{ key, label, parts: [part names], upright?: [part names], finish, allow: [ids], color? }] }.
 * Paints the sidecar's finishes, then records the changeable zones on the definition. A part in no zone stays fixed.
 */
export function attachCustom(def, item, parts, custom, meta) {
  const at = matchFaces(def, item), name = new Array(item.body.indices.length / 3).fill('');
  for (const p of parts) for (let i = p.tri0; i < p.tri1; i++) name[i] = p.name;
  applyFinishes(def, item, parts);
  const whole = custom.level === 'whole';
  const zones = (custom.level === 'locked' ? [] : custom.zones).map((z) => {
    const faces = [], up = [];
    for (const [fid, t] of at) {
      if (!whole && !z.parts.includes(name[t])) continue;
      faces.push(fid);
      if (z.upright?.includes(name[t]) && Math.abs(faceNormalZ(def, def.faces.get(fid))) < 0.7) up.push(fid);
    }
    return { key: z.key, label: z.label, finish: z.finish, color: !!z.color, allow: z.allow, faces, up };
  });
  def.finishRec = { ...meta, level: custom.level, zones };
  for (const z of zones) paintZone(def, z);
  return def.finishRec;
}
function faceNormalZ(def, f) {
  const p = f.loops[0].map((v) => def.verts.get(v));
  const a = [0, 1, 2].map((k) => p[1][k] - p[0][k]), b = [0, 1, 2].map((k) => p[2][k] - p[0][k]);
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return n[2] / (Math.hypot(...n) || 1);
}

/** Was a face of this zone painted by hand since? Then the record no longer says what the object wears. */
export function zoneIsCustom(def, z) {
  const up = new Set(z.up);
  return z.faces.some((fid) => { const f = def.faces.get(fid); return f && f.color !== paintOf(z.finish, up.has(fid)).toLowerCase(); });
}
const signature = (def) => { const r = def.finishRec; return [r.item, r.version, ...r.zones.map((z) => z.key + '=' + (zoneIsCustom(def, z) ? 'custom' : z.finish))].join('|'); };

/** Change one zone on the selected copy (its twins stay), or on every block that looks the same. Call inside model.change. */
export function setFinish(model, parent, iid, zoneKey, finish, all) {
  let def = model.def(parent.insts.get(iid).def);
  const zone = def.finishRec.zones.find((z) => z.key === zoneKey);
  if (!zone || !(zone.allow.includes(finish) || (zone.color && /^#[0-9a-f]{6}$/.test(finish)))) return 0;   // the block does not allow it
  let targets;
  if (all) { const sig = signature(def); targets = [...model.defs.values()].filter((d) => d.finishRec && signature(d) === sig); }
  else {
    if ((model.instanceCounts().get(def.id) || 0) > 1) { const name = def.name; def = model.def(model.makeUnique(parent, iid)); def.name = name; }   // the copy keeps the block's name
    targets = [def];
  }
  for (const d of targets) { const z = d.finishRec.zones.find((x) => x.key === zoneKey); z.finish = finish; paintZone(d, z); }
  return targets.length;
}

/** The finish takeoff: every placed block with a record, grouped by item and finishes. → [{ qty, item, name, zones: {label: finish|null} }] */
export function finishTakeoff(model) {
  const rows = new Map();
  const walk = (def, depth) => {
    for (const inst of def.insts.values()) {
      const d = model.def(inst.def);
      if (!d || inst.hidden) continue;
      if (d.finishRec) {
        const sig = signature(d);
        const row = rows.get(sig) || { qty: 0, item: d.finishRec.item, name: d.finishRec.name, zones: Object.fromEntries(d.finishRec.zones.map((z) => [z.label, zoneIsCustom(d, z) ? null : z.finish])) };
        row.qty++; rows.set(sig, row);
      }
      if (depth < 32 && !d.mesh) walk(d, depth + 1);
    }
  };
  walk(model.context([]).def, 0);
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name) || b.qty - a.qty);
}
