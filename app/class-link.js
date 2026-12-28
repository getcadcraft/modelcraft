/* SPDX-License-Identifier: Apache-2.0 */
/**
 * class-link.js — the class link (MW.1350): an address that opens ModelCraft in the Beginner style and holds it there for
 * that window. DOM-free (tools/modelcraft-test/test-class-link.mjs). The page side is class-window.js; the style is held by
 * input-modelcraft.js's hooks() and assets/js/app-input-ui.js. Not a lock: the address without the switch is the usual app.
 */
export const CLASS_PARAM = 'class';
/** The menu styles a class link may name (ids of input-modelcraft.js STYLE_ORDER that are meant for classes). */
export const CLASS_STYLES = Object.freeze(['beginner']);

/** The style the address asks for, or null (no switch, or a value this app does not know). */
export function readClass(search) {
  let v = null;
  try { v = new URLSearchParams(String(search || '')).get(CLASS_PARAM); } catch (e) { v = null; }
  return CLASS_STYLES.includes(v) ? v : null;
}

/** The class this window is held in: the host file's (MW.1685, window.ccHost), else the address's. Everyone asks this one. */
export function heldClass(search) {
  return globalThis.ccHost?.app === 'modelcraft' ? globalThis.ccHost.heldClass(search) : readClass(search);
}

/** This page's address with the class switch and nothing else (no other switches, no fragment). */
export function classUrl(href, id = 'beginner') {
  const u = new URL(href);
  u.search = '';
  u.hash = '';
  u.username = '';
  u.password = '';
  if (CLASS_STYLES.includes(id)) u.searchParams.set(CLASS_PARAM, id);
  return u.href;
}

/** Pages of this site that are news or its front door (same tab, same site, but away from the work). */
const NEWS = /^\/(?:$|(?:whats-new|news|updates)(?:\/|\.php|$))/;

/** True when a link leaves the app: another site, a new browser tab, a mail program, or the site's news and home pages. */
export function isAwayLink(href, target, base) {
  if (typeof href !== 'string' || !href || href.startsWith('#')) return false;
  let u, b;
  try { b = new URL(base); u = new URL(href, b); } catch (e) { return false; }
  if (u.protocol === 'mailto:' || u.protocol === 'tel:') return true;
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;   // blob: and data: are downloads of the person's own work
  if (u.origin !== b.origin) return true;
  if (u.pathname === b.pathname && u.hash) return false;
  return target === '_blank' || NEWS.test(u.pathname);
}

/** True when window.open(url, target) would show another site or a new tab. The app's own pop-out windows ('' or about:blank) stay. */
export function blocksOpen(url, target, base) {
  const s = url === undefined || url === null ? '' : String(url);
  if (!s || s === 'about:blank') return false;
  let u, b;
  try { b = new URL(base); u = new URL(s, b); } catch (e) { return false; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return u.protocol === 'mailto:' || u.protocol === 'tel:';
  return u.origin !== b.origin || !target || target === '_blank';
}
