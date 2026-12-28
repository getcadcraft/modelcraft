/* SPDX-License-Identifier: Apache-2.0 */
/**
 * addon-hatches-mc.js (0.16 MW.1103): two add-on interfaces of ModelCraft, each only with its manifest permission.
 *
 *   permission "hatches":   api.hatches.add({ id, name, lines: [{ angle, spacing, offset?, dash? }…] }) → a function that takes the pattern away
 *                           api.hatches.list() → [{ id, name, lines }] of this add-on
 *   permission "location":  api.model.location() → { lat, lon, tz }   (the place kept with Model info; no north angle is kept)
 *                           api.model.onLocation(fn) → a function that stops it; api.model.toLonLat([x, y]) → [lon, lat]; api.model.fromLonLat([lon, lat]) → [x, y]
 *                           (x, y in millimeters, east and north from the model's origin, add-ons' length unit) · api.model.setLocation({ lat, lon, tz }) → one undo step
 *                           0.16 MW.1382 (add-on API 1.8), all promises, the catalog of systems (crs.js, a copy of CivilCraft's) loaded on the first:
 *                           api.model.crs.find(textOrCode, { limit = 20 }) and api.model.crs.near({ limit = 12 }) → [{ code, name, unit, area, shiftAccuracy }]
 *                           api.model.toCrs(code, [x, y]) → [easting, northing] in the system's unit · api.model.fromCrs(code, [easting, northing]) → [x, y]
 * The math is map-under.js's (the same radii as the map under the model). Patterns the model uses are kept in the file (section-hatch.js).
 */
import { registerPattern, listPatterns, dropAddonPatterns } from './section-hatch-custom.js';
import { MAX_LAT, localToLonLat, lonLatToLocal } from './map-under-math.js';

export const HATCHES_PERMISSION = 'hatches', LOCATION_PERMISSION = 'location';
// i18n-ignore: developer errors for add-on authors
const bad = (why) => { throw new Error('model.' + why); };
let env = null;   // { scheduleInfo }, from the page
let catalog = null;   // the promise of crs.js with its catalog: not imported, fetched or parsed until an add-on asks
const systems = () => catalog || (catalog = import('./crs.js').then(async (C) => { await C.loadCatalog(); return C; }).catch((e) => { catalog = null; throw e; }));
const told = (e) => ({ code: e.code, name: e.name, unit: e.unit, area: e.area ? [...e.area] : null, shiftAccuracy: e.shiftAccuracy });
export function mountHatches(e) { env = e; }

/** What api.hatches is for one add-on. */
export function makeHatchesApi(base, addon) {
  const mine = new Set();
  base.onDeactivate(() => { dropAddonPatterns(addon.id); mine.clear(); env?.scheduleInfo?.(); });
  return {
    add(def) {
      const drop = registerPattern(addon.id, addon.manifest.name, def);
      mine.add(def.id);
      env?.scheduleInfo?.();
      return () => { drop(); mine.delete(def.id); env?.scheduleInfo?.(); };
    },
    list: () => listPatterns(addon.id).map((p) => ({ id: p.id, name: p.name, lines: p.lines })),
  };
}

const num = (v, lo, hi, name) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) bad('setLocation: ' + name + ' (' + lo + ' to ' + hi + ')'); return v; };

/**
 * Lay the location calls over `model` (the add-on's api.model). `place` = { get() → {lat, lon, tz}, set({lat, lon, tz}) → one undo step,
 * on(fn) → off }; the page gives it (modelcraft.js).
 */
export function addLocationApi(model, place, track = () => {}) {
  const origin = () => { const p = place.get(); if (Math.abs(p.lat) > MAX_LAT) bad('location: the origin is past ' + MAX_LAT + ' degrees of latitude, where the map rule ends'); return p; };   // i18n-ignore: developer error for add-on authors
  const pt = (a, name) => { if (!Array.isArray(a) || a.length < 2 || !a.slice(0, 2).every((v) => typeof v === 'number' && Number.isFinite(v))) bad(name + ': [a, b] of numbers'); return a; };   // i18n-ignore: developer error for add-on authors
  model.location = () => { const p = place.get(); return { lat: p.lat, lon: p.lon, tz: p.tz }; };
  model.onLocation = (fn) => { if (typeof fn !== 'function') bad('onLocation: a function'); const off = place.on(() => fn(model.location())); track(off); return off; };   // i18n-ignore: developer error for add-on authors
  model.toLonLat = (xy) => { pt(xy, 'toLonLat'); const [x, y] = xy; return localToLonLat(origin(), [x / 1000, y / 1000]); };
  model.fromLonLat = (ll) => { pt(ll, 'fromLonLat'); const [x, y] = lonLatToLocal(origin(), ll); return [x * 1000, y * 1000]; };
  model.setLocation = (loc) => {
    if (!loc || typeof loc !== 'object') bad('setLocation: { lat, lon, tz }');
    const now = place.get();
    const next = { lat: num(loc.lat === undefined ? now.lat : loc.lat, -90, 90, 'lat'), lon: num(loc.lon === undefined ? now.lon : loc.lon, -180, 180, 'lon'), tz: num(loc.tz === undefined ? now.tz : loc.tz, -14, 14, 'tz') };
    place.set(next);
    return model.location();
  };
  addCrsCalls(model, place, pt);
}

// 0.16 MW.1382: named map coordinate systems. Model millimeters ↔ longitude and latitude is model.toLonLat / fromLonLat above (the one place
// the unit is converted); longitude and latitude ↔ the system is the catalog's own definition, which carries the system's unit.
function addCrsCalls(model, place, pt) {
  const count = (v, dflt, name) => { if (v === undefined) return dflt; if (!Number.isInteger(v) || v < 1) bad(name + ': limit is a whole number, 1 or more'); return Math.min(v, 200); };   // i18n-ignore: developer error for add-on authors
  const system = async (code, name) => {
    const s = typeof code === 'string' ? code.trim().replace(/^epsg:\s*/i, '') : code;
    if (!/^\d+$/.test(String(s))) bad(name + ': a system code such as 32633');   // i18n-ignore: developer error for add-on authors
    const C = await systems(), e = C.byCode(s);
    if (!e) bad(name + ': no system with the code ' + code);   // i18n-ignore: developer error for add-on authors
    return { C, e };
  };
  const done = (p, name) => { if (!p.every(Number.isFinite)) bad(name + ': this system cannot convert that point'); return [p[0], p[1]]; };   // i18n-ignore: developer error for add-on authors
  model.crs = {
    async find(textOrCode, opts = {}) {
      if (!['string', 'number'].includes(typeof textOrCode) || !String(textOrCode).trim()) bad('crs.find: a code or words of a name');   // i18n-ignore: developer error for add-on authors
      const limit = count(opts.limit, 20, 'crs.find'), C = await systems(), p = place.get();
      return C.search(String(textOrCode), { near: [p.lon, p.lat], limit }).map(told);
    },
    async near(opts = {}) {
      const limit = count(opts.limit, 12, 'crs.near'), C = await systems(), p = place.get();
      return C.suggest([p.lon, p.lat], { limit }).map(told);
    },
  };
  model.toCrs = async (code, xy) => {
    const at = [...pt(xy, 'toCrs')];   // copied: the caller may reuse its array while the catalog loads
    const { C, e } = await system(code, 'toCrs');
    return done(C.transformer(null, e)(...model.toLonLat(at)), 'toCrs');
  };
  model.fromCrs = async (code, en) => {
    const at = [...pt(en, 'fromCrs')];
    const { C, e } = await system(code, 'fromCrs');
    return done(model.fromLonLat(done(C.transformer(e, null)(at[0], at[1]), 'fromCrs')), 'fromCrs');
  };
}
