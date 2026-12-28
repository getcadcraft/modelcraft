/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: the English of MW.1695's new keys, used until lang/en.json holds them. */
/**
 * usd-up-mc.js (MW.1695): the up axis of the USD files ModelCraft saves. ModelCraft is Z up inside.
 * The choice (kept in this browser): 'auto' writes .usdz Y up (viewers on phones) and .usda / .usdc Z up; 'y' or 'z' forces all three.
 * The English stands here because lang/*.json is written by the translation run only; a key the catalogue holds wins.
 */
import { t, has } from './i18n.js';

export const USD_UP_EN = {
  'mw1695.up.field': 'Up axis of the USD file',
  'mw1695.up.opt.auto': 'As each format expects (.usdz Y up, .usda and .usdc Z up)',
  'mw1695.up.opt.y': 'Y up',
  'mw1695.up.opt.z': 'Z up',
  'mw1695.up.note': 'Viewers on phones expect Y up. It turns the file, not the model, and the choice is remembered in this browser.',
  'mw1695.up.said': '{axis} up.',
};
export const upWord = (key, vars) => (has(key) ? t(key, vars) : USD_UP_EN[key].replace('{axis}', vars?.axis ?? ''));

export const UP_SETTINGS = ['auto', 'y', 'z'];
const KEY = 'modelcraft.usdUp';
export const cleanUp = (v) => (UP_SETTINGS.includes(v) ? v : 'auto');
export const usdUpGet = () => { try { return cleanUp(localStorage.getItem(KEY)); } catch { return 'auto'; } };
export const usdUpSet = (v) => { try { localStorage.setItem(KEY, cleanUp(v)); } catch { /* private window */ } };
/** The axis a USD file of this format gets. */
export const usdUpFor = (format, setting = usdUpGet()) => { const s = cleanUp(setting); return s === 'auto' ? (format === 'usdz' ? 'y' : 'z') : s; };
