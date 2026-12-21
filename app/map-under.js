/* SPDX-License-Identifier: Apache-2.0 */
/**
 * map-under.js — "Map under the model": the DOM-free half (roadmap MW.534). map-under-mc.js is the dialog, the fetching and the
 * picture in the view. Runs in Node (bin/test-maplayers.mjs). The tile address rules and the tile grid come from basemap.js
 * (a copy kept by tools/maplayers/sync.mjs).
 *
 * The map is a square of real ground, `side` metres on each edge, centred on the model's origin at `lat`/`lon`, east along +X and
 * north along +Y, at height `height` (model metres). In the model it is one component with one flat square face (so it is
 * measured, snapped to, hidden, locked and deleted like anything else), marked `starter: 'map-under-…'`; the picture is drawn
 * over that face by the view and is described by a RECORD kept beside the model:
 *   { key, lat, lon, side, height, url, credit, keep, picture }   picture = a data: URL, only when keep
 * In the file: `mapUnder: { v: 1, maps: [records of the squares still placed] }`.
 *
 * The tiles are in web Mercator. Its metres are not ground metres: one Mercator metre is N·cos φ / a ground metres east-west and
 * M·cos φ / a north-south (N, M: the WGS 84 radii of curvature at the square's middle). The picture is cut from Mercator with
 * those two factors, so the square is `side` metres in both directions at its middle. Towards the north and south edges the
 * scale drifts (about 1 m at the edge of a 5 km square at 50° latitude, about 3 m at 70°).
 */
import { lonLatToMerc, mercToLonLat, XYZ_GRID, gridTiles, checkTemplate, checkImageData, clean } from './basemap.js';
import { addPolygon } from './model.js';
import { ident } from './vec.js';

export const MIN_SIDE = 100, MAX_SIDE = 5000, DEFAULT_SIDE = 500;
export const MAX_PX = 4096;            // the joined picture's side
export const MAX_ZOOM = 19;            // the finest level asked for; a server with less is asked again one level down
export const MAX_LAT = 85;             // web Mercator ends at 85.05°
export const STARTER = 'map-under-';
const KEY = /^map-under-[a-z0-9]{1,16}$/;
const A = 6378137, E2 = 0.0066943799901413165;   // WGS 84

/** Ground metres in one web Mercator metre at latitude `lat`, east-west and north-south. */
export function groundPerMercator(lat) {
  const p = lat * Math.PI / 180, { N, M } = radiiAt(lat);
  return { x: N * Math.cos(p) / A, y: M * Math.cos(p) / A };
}

/** The WGS 84 radii of curvature at latitude `lat` (degrees): N across (east-west), M along (north-south), metres. */
export function radiiAt(lat) {
  const s = Math.sin(lat * Math.PI / 180), w = Math.sqrt(1 - E2 * s * s);
  return { N: A / w, M: A * (1 - E2) / (w * w * w) };
}

/**
 * 0.16 MW.1103: the model's place on the map, by the rule of the map under the model: origin at `at` = {lat, lon}, east along +X,
 * north along +Y, metres on the ground tangent to the origin (N cos φ east-west, M north-south, at the origin's latitude).
 * toLonLat and fromLonLat are exact inverses of each other. The origin must be within MAX_LAT; the longitude wraps over the date line.
 */
export function localToLonLat(at, [x, y]) {
  const { N, M } = radiiAt(at.lat), k = 180 / Math.PI;
  let lon = at.lon + k * x / (N * Math.cos(at.lat * Math.PI / 180));
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  const lat = at.lat + k * y / M;
  if (!(Math.abs(lat) <= 90)) throw new Error('past the pole');   // i18n-ignore: developer error for add-on authors
  return [lon, lat];
}
export function lonLatToLocal(at, [lon, lat]) {
  const { N, M } = radiiAt(at.lat), r = Math.PI / 180;
  let d = lon - at.lon;
  d = ((((d + 180) % 360) + 360) % 360) - 180;   // the short way round the date line
  return [d * r * N * Math.cos(at.lat * r), (lat - at.lat) * r * M];
}

/**
 * The plan of one square: the tile level (the finest whose joined picture is at most `maxPx` a side), the picture's size, the
 * square in Mercator metres [minX, minY, maxX, maxY] and every tile with where it lands in the picture (pixels, y down).
 */
export function planSquare({ lat, lon, side }, { maxPx = MAX_PX, maxZoom = MAX_ZOOM } = {}) {
  const k = groundPerMercator(lat), [mx, my] = lonLatToMerc(lon, lat);
  const hx = side / 2 / k.x, hy = side / 2 / k.y;
  const box = [mx - hx, my - hy, mx + hx, my + hy];
  const span = 2 * Math.max(hx, hy);
  let z = Math.max(0, Math.min(maxZoom, XYZ_GRID.matrices.length - 1));
  while (z > 0 && span / XYZ_GRID.matrices[z].res > maxPx) z--;
  const m = XYZ_GRID.matrices[z];
  const px = Math.max(1, Math.min(maxPx, Math.round(span / m.res)));
  const { tiles } = gridTiles({ ...XYZ_GRID, matrices: [m] }, box, m.res, { cap: 1024 });
  const sx = px / (box[2] - box[0]), sy = px / (box[3] - box[1]);
  return {
    z, px, box,
    metresPerPixel: side / px,
    tiles: tiles.map((t) => ({ x: t.col, y: t.row, u: (t.bounds[0] - box[0]) * sx, v: (box[3] - t.bounds[3]) * sy, w: (t.bounds[2] - t.bounds[0]) * sx, h: (t.bounds[3] - t.bounds[1]) * sy })),
  };
}

/** The joined picture's corners as [lon, lat]: north-west, north-east, south-east, south-west. */
export function cornerLonLats(plan) {
  const [x0, y0, x1, y1] = plan.box;
  return [[x0, y1], [x1, y1], [x1, y0], [x0, y0]].map(([x, y]) => mercToLonLat(x, y));
}

/** About how large a kept picture of `px` a side is in the file, in bytes (a JPEG in text form; map pictures, not photographs). */
export const estimateKeptBytes = (px) => Math.round(px * px * 0.22);

export const newKey = () => STARTER + (Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)).slice(-16);

/** A record from a file or the dialog (untrusted) → a clean one, or null. */
export function cleanRecord(o) {
  if (!o || typeof o !== 'object' || typeof o.key !== 'string' || !KEY.test(o.key)) return null;
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const lat = n(o.lat), lon = n(o.lon), side = n(o.side), height = n(o.height);
  if (lat === null || Math.abs(lat) > MAX_LAT || lon === null || Math.abs(lon) > 180) return null;
  if (side === null || side < MIN_SIDE || side > MAX_SIDE || height === null || Math.abs(height) > 1e5) return null;
  let url;
  try { url = checkTemplate(o.url); } catch { return null; }
  const keep = o.keep === true && checkImageData(o.picture);
  return { key: o.key, lat, lon, side, height, url, credit: clean(typeof o.credit === 'string' ? o.credit : '', 300), keep, picture: keep ? o.picture : '' };
}

/** The file's `mapUnder` (untrusted) → its records. */
export function readRecords(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.maps)) return [];
  return raw.maps.slice(0, 16).map(cleanRecord).filter(Boolean);
}

export const isMapDef = (d) => typeof d?.starter === 'string' && d.starter.startsWith(STARTER);

/** Every placed map square that is in the model: the keys, hidden ones too. */
export function placedKeys(model) {
  const out = new Set();
  model.walk((def) => { if (isMapDef(def)) out.add(def.starter); });
  return out;
}

/** Where the shown map squares lie: [{ key, m }] with the world matrix of each placement. */
export function shownSquares(model) {
  const out = [];
  model.walkShown((def, m) => { if (isMapDef(def)) out.push({ key: def.starter, m }); });
  return out;
}

/**
 * Put the square of `rec` into the model, taking any map square that is already there out (one map at a time). Call inside
 * model.change: it is one undo step. → the placement's id (in the model's top level).
 */
export function placeSquare(model, rec, name) {
  const old = new Set([...model.defs.values()].filter(isMapDef).map((d) => d.id));
  for (const d of model.defs.values()) for (const [iid, inst] of d.insts) if (old.has(inst.def)) d.insts.delete(iid);
  for (const id of old) model.defs.delete(id);
  const c = model.newDef('component', model.uniqueName(name));
  const s = rec.side / 2, z = rec.height;
  addPolygon(c, [[-s, -s, z], [s, -s, z], [s, s, z], [-s, s, z]]);
  c.starter = rec.key;
  return model.place(model.context([]).def, c.id, ident());
}
