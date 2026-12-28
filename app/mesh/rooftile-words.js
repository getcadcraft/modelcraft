/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the English of MW.1699's new keys, used until lang/en.json holds them. */
/**
 * mesh/rooftile-words.js (MW.1699): the names of the Roof tiles pattern and of the lay Down the slope. The English stands here
 * because lang/*.json is written by the translation run only; a key the catalog holds wins.
 *
 * Translator notes: app.mod.o.rooftiles — Relief pattern: S-shaped roof tiles in rows (a shallow hollow and a raised round
 * strip), each row overlapping the one below. app.mod.o.slope — Relief lay: the pattern runs downhill on every sloped face.
 */
export const ROOF_EN = {
  'app.mod.o.rooftiles': 'Roof tiles',
  'app.mod.o.slope': 'Down the slope',
};
/** t(key, vars) of the catalog, with the English above while the catalog does not hold the key (t gives the key back then). */
export const roofWords = (t) => (key, vars) => { const s = t(key, vars); return s === key && ROOF_EN[key] ? ROOF_EN[key] : s; };
