/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clip-store.js: where Copy leaves what it copied for the other tabs of this browser, and what Paste takes. DOM-free.
 *
 *   storeClip(storage, clip)           → { text, left }   text = what was stored ('' for nothing), left = what did not fit: '' | 'pictures' | 'all'
 *   clipToPaste(storage, own, ownText) → the newest copy there is: another tab's, or `own` while what is stored is still ownText (own as this tab stored it)
 */
const KEY = 'modelcraft.clipboard';
const PICTURES_MAX = 2e6;   // characters: the settings of every app share this store (about 5 million)

export function storeClip(storage, clip) {
  const { images, ...plain } = clip;
  const large = images && images.reduce((n, im) => n + im.data.length, 0) > PICTURES_MAX;
  for (const [c, left] of !images ? [[clip, '']] : large ? [[plain, 'pictures']] : [[clip, ''], [plain, 'pictures']]) {
    try { const text = JSON.stringify(c); storage.setItem(KEY, text); return { text, left }; } catch { /* does not fit, or no store */ }
  }
  try { storage.removeItem(KEY); } catch { /* no store */ }   // an older copy left there would be pasted instead of this one
  return { text: '', left: 'all' };
}

export function clipToPaste(storage, own, ownText) {
  let text = '', clip = null;
  try { text = storage.getItem(KEY) || ''; } catch { /* no store */ }
  if (own && text === ownText) return own;
  try { clip = JSON.parse(text || 'null'); } catch { /* not ours */ }
  return clip && clip.format === 'modelcraft-clip' ? clip : own;
}
