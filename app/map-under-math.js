/* SPDX-License-Identifier: Apache-2.0 */
/**
 * map-under-math.js — the flat-earth sums of "Map under the model" that code needs before any map is asked for (the add-on location
 * calls, addon-hatches-mc.js), apart from map-under.js so that the tile and picture code loads only with a map. map-under.js
 * passes these names on.
 */
export const MAX_LAT = 85;             // web Mercator ends at 85.05°
export const A = 6378137;              // WGS 84
const E2 = 0.0066943799901413165;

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
