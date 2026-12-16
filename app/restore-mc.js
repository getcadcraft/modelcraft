/* SPDX-License-Identifier: Apache-2.0 */
/**
 * restore-mc.js: restore points, Revert to the saved file and Repeat the last command (0.13 ORS4.35, session model-13).
 * Host-free apart from the dialog (mountRestore) and the compression streams the browser and Node both have.
 *
 *   A restore point is a named copy of the whole model (model.snapshot()), packed with gzip and kept in the .modelcraft file under
 *   addons.restorepoints = { list: [{ id, name, at, bytes, z }] } (z = base64 of the gzip). It is outside undo, like the other add-on
 *   data. Bringing one back is ONE undo step ("Restore: <name>"), so Undo returns to where you were. At most MAX_POINTS points and
 *   MAX_TOTAL bytes of packed text: a new point that does not fit is refused with a plain message (nothing is dropped silently).
 *
 *   packSnapshot(str) -> Promise<string>      unpackSnapshot(z) -> Promise<string>
 *   addPoint(list, point) -> { ok, list, code? }   ('restore.err.count' | 'restore.err.size')
 *   removePoint(list, id) -> list              renamePoint(list, id, name) -> list
 *   pointsBytes(list) -> number                stampText(at, locale) -> '2026-12-04 14:03 MST' (a time zone always shown)
 *   createRepeat({ skip }) -> { note(el), last(), run() -> bool }   the last toolbar or menu command, clicked again
 */
import { MAX_POINTS, MAX_TOTAL, packSnapshot, unpackSnapshot, pointsBytes, addPoint, removePoint, renamePoint, stampText, cleanList } from './restore-core.js';   // 0.14 MW.357: the host-free half is shared with PartCraft (cadcraft/dev/restore-core.js)
export { MAX_POINTS, MAX_TOTAL, packSnapshot, unpackSnapshot, pointsBytes, addPoint, removePoint, renamePoint, stampText, cleanList };

/** 0.15 MW.731: take the restore points out of a model file's data before the model is built (nothing is unpacked).
 *  Changes j.addons only. → { n, size } (n points, size = the characters their list took). */
export function stripPoints(j) {
  const a = j && typeof j === 'object' ? j.addons : null;
  if (!a || typeof a !== 'object' || !Object.prototype.hasOwnProperty.call(a, 'restorepoints')) return { n: 0, size: 0 };
  const list = a.restorepoints?.list;
  const n = Array.isArray(list) ? list.length : 0;
  const size = n ? JSON.stringify(list).length : 0;
  delete a.restorepoints;
  if (!Object.keys(a).length) delete j.addons;
  return { n, size };
}
export const sizeText = (n) => (n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB');

/** Repeat the last command: the app's commands are buttons (data-act, data-tool), so the last one is the element clicked again. */
export function createRepeat({ skip = [] } = {}) {
  const no = new Set(skip);
  let last = null;
  const key = (el) => el?.dataset?.act || el?.dataset?.tool || null;
  return {
    note(el) { const b = el?.closest?.('[data-act],[data-tool]'); const k = key(b); if (b && k && !no.has(k) && !b.disabled) last = b; },
    last() { return last && last.isConnected ? last : null; },
    run() { const b = last && last.isConnected ? last : null; if (!b || b.disabled) return false; b.click(); return true; },
  };
}

/**
 * The page side. ctx: { root, model, docData, t, print, ask, askText, ST, afterHistory, adoc }
 * Returns { create, open, revert, repeat, noteSaved, list, bring, canRevert }.
 */
export function mountRestore(ctx) {
  const { model, docData, t, print, askText, ST } = ctx;
  const store = docData.forAddon('restorepoints');
  const load = () => cleanList(store.data('list'));
  let saved = null;   // the Snap of the model as it was saved or opened

  const id = () => 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const fmtSize = (n) => (n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB');

  async function create(name) {
    const nm = (name ?? await askText(t('restore.save.h'), t('restore.save.label'), t('restore.default_name', { n: load().length + 1 })));
    if (!nm) return null;
    const text = model.snapshot();
    const z = await packSnapshot(text);
    const r = addPoint(load(), { id: id(), name: String(nm).slice(0, 80), at: Date.now(), bytes: text.length, z });
    if (!r.ok) { print(t(r.code, { max: MAX_POINTS, size: fmtSize(MAX_TOTAL) })); return null; }
    store.setData('list', r.list);
    print(t('restore.saved', { name: nm }));
    return r.list[r.list.length - 1];
  }

  /** Put a point back as one undo step. */
  async function bring(pid) {
    const p = load().find((x) => x.id === pid);
    if (!p) return false;
    let text;
    try { text = await unpackSnapshot(p.z); JSON.parse(text); } catch { print(t('restore.err.read', { name: p.name })); return false; }
    try { model.change(t('restore.undo', { name: p.name }), (m) => { m.restore(text); }); } catch (e) { print(t('restore.err.failed', { error: String(e?.message || e) })); return false; }
    ctx.afterHistory?.();
    print(t('restore.done', { name: p.name }));
    return true;
  }

  /** The model as the file has it: noted when the file is saved, opened or new. A new, never-saved model has nothing to go back to. */
  function noteSaved() {
    try { saved = ST.fileName === t('app.file.untitled') ? null : model.snap(); } catch { saved = null; }
  }
  const canRevert = () => !!saved && model.dirty;
  function revert() {
    if (!saved) { print(t('restore.revert.none')); return false; }
    if (!model.dirty) { print(t('restore.revert.clean')); return false; }
    try { model.change(t('restore.revert.undo'), (m) => { m.restore(saved); }); } catch (e) { print(t('restore.err.failed', { error: String(e?.message || e) })); return false; }
    model.dirty = false;
    ctx.afterHistory?.();
    print(t('restore.revert.done'));
    return true;
  }

  const rep = createRepeat({ skip: ['undo', 'redo', 'repeat-last', 'restore-point-save', 'restore-points', 'open-no-points', 'revert-saved', 'keys-sketchup', 'keys-blender', 'preferences', 'model-info', 'my-objects', 'extents', 'select-all', 'select-none', 'cancel'] });
  ctx.root.querySelector('.mc-tools')?.addEventListener('click', (e) => { rep.note(e.target); }, true);
  function repeat() { if (!rep.run()) print(t('restore.repeat.none')); }

  // ---- the list ----
  function open() {
    const { root } = ctx;
    const dlg = document.createElement('dialog'); dlg.className = 'mc-dialog'; dlg.dataset.restoreDialog = '';
    const body = document.createElement('div'); body.className = 'mc-dialog-text';
    const head = document.createElement('div'); head.className = 'mc-dialog-head';
    const h = document.createElement('h2'); h.className = 'mc-h'; h.textContent = t('restore.title'); head.append(h);
    const foot = document.createElement('div'); foot.className = 'mc-dialog-foot';
    const add = document.createElement('button'); add.type = 'button'; add.className = 'btn-plot btn-sm-cc'; add.dataset.restoreAdd = ''; add.textContent = t('restore.add');
    const close = document.createElement('button'); close.type = 'button'; close.className = 'btn-line btn-sm-cc'; close.textContent = t('app.btn.close');
    const wipe = document.createElement('button'); wipe.type = 'button'; wipe.className = 'btn-line btn-danger btn-sm-cc'; wipe.dataset.restoreRemoveAll = ''; wipe.textContent = t('restore.remove_all');
    foot.append(wipe, add, close);
    dlg.append(head, body, foot);
    const draw = () => {
      const list = load();
      wipe.hidden = !list.length;
      body.replaceChildren();
      const note = document.createElement('p'); note.className = 'mc-note';
      note.textContent = list.length ? t('restore.note', { n: list.length, max: MAX_POINTS, size: fmtSize(pointsBytes(list)) }) : t('restore.empty');
      body.append(note);
      for (const p of [...list].reverse()) {
        const row = document.createElement('div'); row.className = 'mc-row'; row.dataset.restoreRow = p.id;
        const nm = document.createElement('span'); nm.className = 'k'; nm.textContent = p.name;
        const when = document.createElement('span'); when.className = 'mc-note'; when.textContent = stampText(p.at) + ' · ' + fmtSize(p.bytes);
        const back = document.createElement('button'); back.type = 'button'; back.className = 'btn-line btn-sm-cc'; back.dataset.restoreBring = p.id; back.textContent = t('restore.bring');
        const ren = document.createElement('button'); ren.type = 'button'; ren.className = 'btn-line btn-sm-cc'; ren.dataset.restoreRename = p.id; ren.textContent = t('restore.rename');
        const del = document.createElement('button'); del.type = 'button'; del.className = 'btn-line btn-danger btn-sm-cc'; del.dataset.restoreDelete = p.id; del.textContent = t('restore.delete');
        row.append(nm, when, back, ren, del); body.append(row);
      }
    };
    dlg.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b === close) { dlg.close(); return; }
      if (b === wipe) {   // 0.15 MW.731: all points away, after asking
        const n = load().length;
        const ch = await ctx.ask({ title: t('restore.remove_all.h'), text: t('restore.remove_all.ask', { n }), buttons: [['cancel', t('app.btn.cancel'), 'btn-line'], ['remove', t('restore.remove_all.go'), 'btn-line btn-danger']] });
        if (ch !== 'remove') return;
        store.setData('list', null);
        print(t('restore.removed_all', { n }));
        draw(); return;
      }
      if (b === add) { dlg.close(); await create(); open(); return; }
      if (b.dataset.restoreBring) { const ok = await bring(b.dataset.restoreBring); if (ok) dlg.close(); return; }
      if (b.dataset.restoreDelete) { store.setData('list', removePoint(load(), b.dataset.restoreDelete)); const l = load(); if (!l.length) store.setData('list', null); draw(); return; }
      if (b.dataset.restoreRename) { const p = load().find((x) => x.id === b.dataset.restoreRename); dlg.close(); const nm = await askText(t('restore.rename.h'), t('restore.save.label'), p?.name || ''); if (nm && p) store.setData('list', renamePoint(load(), p.id, nm.slice(0, 80))); open(); }
    });
    dlg.addEventListener('close', () => dlg.remove());
    draw();
    root.append(dlg); dlg.showModal();
    return dlg;
  }

  noteSaved();
  return { create, open, bring, revert, canRevert, repeat, noteSaved, list: load, repeater: rep };
}
