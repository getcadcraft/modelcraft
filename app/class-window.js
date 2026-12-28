/* SPDX-License-Identifier: Apache-2.0 */
/**
 * class-window.js — what a class window shows and leaves out (MW.1350; class-link.js reads the address): the words on the
 * status row, no links that leave the app (a link inside a sentence stays as plain words, a link or button on its own goes),
 * and no new browser tab. Sets <html data-cc-class> for modelcraft.css and the shell's start offer. Stores nothing.
 */
import { isAwayLink, blocksOpen } from './class-link.js';

/** The name in the page's top bar stays as it is and only stops being a link: the brand is on every layout. */
const KEEP = '.app-bar-mark, .app-bar-home, .app-bar-area';

export function startClassWindow({ id, t, status }) {
  const doc = document, html = doc.documentElement;
  html.setAttribute('data-cc-class', id);

  const note = doc.createElement('span');
  note.className = 'mc-class-note';
  note.setAttribute('data-class-note', '');
  // MW.1685: a window held by the host file was not opened by a link, and says so
  const host = globalThis.ccHost?.fromHost?.() ? globalThis.ccHost.note() : null;
  note.textContent = host || t('mc.class.note');
  note.title = host || t('mc.class.note.title');
  if (status) status.after(note);

  const away = (a) => isAwayLink(a.getAttribute('href'), a.getAttribute('target'), location.href);
  const inSentence = (a) => [...(a.parentNode?.childNodes || [])].some((n) => n.nodeType === 3 && n.textContent.trim());
  function close(a) {
    if (!a.hasAttribute('href') || !away(a)) return;
    const stays = a.matches(KEEP) || inSentence(a);
    for (const n of ['href', 'target', 'title', 'aria-label']) if (n === 'href' || n === 'target' || !a.matches(KEEP)) a.removeAttribute(n);
    a.setAttribute(stays ? 'data-class-unlinked' : 'data-class-hidden', '');
  }
  const sweep = (n) => {
    if (n.nodeType !== 1) return;
    if (n.matches('a[href]')) close(n);
    for (const a of n.querySelectorAll('a[href]')) close(a);
  };
  sweep(doc.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') sweep(m.target);
      else for (const n of m.addedNodes) sweep(n);
    }
  }).observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['href', 'target'] });
  // a link drawn and clicked before the observer ran
  for (const ev of ['click', 'auxclick']) doc.addEventListener(ev, (e) => {
    const a = e.target?.closest?.('a[href]');
    if (!a) return;
    if (away(a)) { e.preventDefault(); e.stopPropagation(); return; }
    // Ctrl, Cmd, Shift or middle click would open a new tab or window: the link's own handler still runs
    if ((e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) && !a.getAttribute('href').startsWith('#')) e.preventDefault();
  }, true);
  const open = window.open.bind(window);
  window.open = (url, target, features) => (blocksOpen(url, target, location.href) ? null : open(url, target, features));
}
