/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-exact-ui.js (0.16 MW.1739): "Make exact body" for the three arrows of the Shapes shelf, in the shelf's panel and in
 * Entity info. The body (shapes-shelf-exact.js) goes into Surfaces at the place of the shape, one Undo step there; the shape stays
 * as it is in the model.
 */
import { t } from './i18n.js';
import { exactArrowOf, exactBody } from './shapes-shelf-exact.js';

/** Make placement `iid` of the open context (path) an exact body in Surfaces, and say what came of it. -> true when it was made */
export async function makeExactBody({ model, path, iid, print }) {
  const a = iid === null || iid === undefined ? null : exactArrowOf(model, path, iid);
  if (!a) { print(t('sh.exact.none')); return false; }
  print(t('sh.exact.working'));
  try {
    const r = exactBody(await import('./nurbs/index.js'), a);
    if (r.problem) { print(t('sh.exact.bad.' + r.problem)); return false; }
    const panel = await window.modelcraft.openSurfaces(), got = panel.session.importDoc(r.doc, t('sh.exact.undo'));
    if (!got.ok) { print(t(got.error.key, got.error.vars)); return false; }
    // the Surfaces section opens to show the new solid in its list
    try { window.ccAutoFocus?.get('auto-modelcraft-right')?.reveal('nurbs-sec', true); } catch { /* folding is a convenience */ }
    document.querySelector('[data-nurbs-sec]')?.scrollIntoView({ block: 'nearest' });
    print(t(r.round ? 'sh.exact.done.round' : 'sh.exact.done', { name: a.name, flat: r.flat, round: r.round }) + ' ' + t('sh.exact.stays'));
    return true;
  } catch { print(t('sh.exact.bad.failed')); return false; }
}
