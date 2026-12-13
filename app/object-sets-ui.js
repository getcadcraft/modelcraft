/* SPDX-License-Identifier: Apache-2.0 */
/**
 * object-sets-ui.js — the Selections list of ModelCraft's left panel: objects kept under a name, picked again in a click,
 * shown, hidden and added to (0.14 MW.379). The store is object-sets.js; points, edges and faces of a mesh have their own
 * sets in mesh edit mode (mesh/sets.js).
 *
 *   const os = mountObjectSets(ctx);   os.save()   Save selection…      os.sync()   draw the list again when it has changed
 *
 * Choosing a row selects its objects (Shift adds them to the selection). Every change of a set is one undo step; choosing
 * and highlighting are none.
 */
import * as OS from './object-sets.js';
import { el } from './ui-util.js';
import { t } from './i18n.js';

export const FLASH_MS = 1200;

export function mountObjectSets(ctx) {
  const { ST, model, host, view, print, askText, scheduleInfo, root } = ctx;
  const sec = root.querySelector('[data-objsets-sec]');
  const list = sec?.querySelector('[data-objsets]');
  const saveBtn = sec?.querySelector('[data-objsets-save]');
  const empty = sec?.querySelector('[data-objsets-empty]');
  let openRow = null, drawn = '', timer = null;

  /** The objects selected now, as paths from the top of the model. */
  const current = () => host.sel.filter((s) => s.t === 'i').map((s) => [...host.path, s.id]);
  const parentDefs = (paths) => [...new Set(paths.map((p) => model.context(p.slice(0, -1))?.def.id).filter(Boolean))];
  const edit = (label, fn, scope = []) => { try { model.change(label, fn, scope); } catch (err) { print(err?.message || String(err)); return false; } scheduleInfo(); sync(); return true; };

  async function save() {
    const items = current();
    if (!items.length) { print(t('mc379.nothing')); return; }
    if (OS.listSets(model).length >= OS.MAX_SETS) { print(t('mc379.full', { max: OS.MAX_SETS })); return; }
    const offered = OS.defaultName(model, (n) => t('mc379.default', { n }));
    const typed = await askText(t('mc379.save.title'), t('mc379.save.label', { n: items.length }), offered);
    if (typed === null) return;
    let made = null;
    edit(t('mc379.undo.save'), (m) => { made = OS.addSet(m, { name: OS.cleanName(typed) || offered, items }); });
    if (made) print(t('mc379.saved', { name: made.name, n: made.items.length }));
  }
  async function rename(id) {
    const set = OS.findSet(model, id); if (!set) return;
    const typed = await askText(t('mc379.rename.title'), t('mc379.name'), set.name);
    const name = typed === null ? '' : OS.cleanName(typed);
    if (!name || name === set.name || !OS.findSet(model, id)) return;
    edit(t('mc379.undo.rename'), (m) => OS.renameSet(m, id, name));
    print(t('mc379.renamed', { name: OS.findSet(model, id).name }));
  }
  function remove(id) {
    const set = OS.findSet(model, id); if (!set) return;
    openRow = null;
    edit(t('mc379.undo.delete'), (m) => OS.removeSet(m, id));
    print(t('mc379.deleted', { name: set.name }));
  }
  function change(id, how) {
    const set = OS.findSet(model, id), items = current(); if (!set) return;
    if (!items.length) { print(t('mc379.nothing')); return; }
    let n = 0;
    edit(t(how === 'add' ? 'mc379.undo.add' : 'mc379.undo.remove'), (m) => { n = how === 'add' ? OS.addItems(m, id, items) : OS.removeItems(m, id, items); });
    print(n ? t(how === 'add' ? 'mc379.added' : 'mc379.removed', { name: set.name, n }) : t(how === 'add' ? 'mc379.nothing_new' : 'mc379.nothing_in', { name: set.name }));
  }
  function clearLost(id) {
    const set = OS.findSet(model, id); if (!set) return;
    let n = 0;
    edit(t('mc379.undo.lost'), (m) => { n = OS.removeLost(m, id); });
    print(t('mc379.lost_cleared', { name: set.name, n }));
  }

  /** Select the objects of a set: those inside the same object as the first one (the view works in one level at a time). */
  function select(id, add = false, quiet = false) {
    const set = OS.findSet(model, id); if (!set) return;
    const r = OS.resolve(model, set);
    if (!r.found.length) { print(t('mc379.none_found', { name: set.name })); return; }
    const first = r.found[0], parent = first.slice(0, -1), same = (p) => p.length === first.length && OS.pathKey(p.slice(0, -1)) === OS.pathKey(parent);
    const here = r.found.filter(same);
    if (!add || OS.pathKey(host.path) !== OS.pathKey(parent)) { host.path = parent; host.sel = []; }
    const have = new Set(host.sel.filter((s) => s.t === 'i').map((s) => String(s.id)));
    host.setSel([...host.sel, ...here.map((p) => ({ t: 'i', id: p[p.length - 1] })).filter((s) => !have.has(String(s.id)))], { list: true });
    scheduleInfo(); view.invalidate();
    if (!quiet) print(t(r.lost ? 'mc379.selected_lost' : 'mc379.selected', { name: set.name, n: here.length, lost: r.lost }) + (r.found.length > here.length ? ' ' + t('mc379.elsewhere', { n: r.found.length - here.length }) : ''));
  }
  /** Light the objects without keeping them selected. */
  function flash(id) {
    const set = OS.findSet(model, id); if (!set) return;
    clearTimeout(timer);
    const was = { path: host.path.slice(), sel: host.sel.slice() };
    select(id, false, true);
    timer = setTimeout(() => { if (model.context(was.path)) { host.path = was.path; host.setSel(was.sel.filter((s) => model.context(was.path).def.insts.has(s.id) || s.t !== 'i'), { list: true }); scheduleInfo(); view.invalidate(); } }, FLASH_MS);
    print(t('mc379.flash', { name: set.name, n: OS.resolve(model, set).found.length }));
  }
  function visible(id, show) {
    const set = OS.findSet(model, id); if (!set) return;
    const r = OS.resolve(model, set), todo = r.found.filter((p) => OS.isHidden(model, p) === show);
    if (!todo.length) { print(t('mc379.same')); return; }
    edit(t(show ? 'mc379.undo.show' : 'mc379.undo.hide'), (m) => OS.setHidden(m, todo, !show), parentDefs(todo));
    if (!show) host.setSel(host.sel.filter((s) => !(s.t === 'i' && todo.some((p) => OS.pathKey(p) === OS.pathKey([...host.path, s.id])))), { list: true });
    print(t(show ? 'mc379.shown' : 'mc379.hid', { name: set.name, n: todo.length }));
  }

  const item = (label, attrs, fn) => el('button', { type: 'button', role: 'menuitem', ...attrs, onclick: (e) => { e.stopPropagation(); fn(); } }, label);
  function sync() {
    if (!list) return;
    const sets = OS.listSets(model);
    const rows = sets.map((s) => { const r = OS.resolve(model, s); return [s.id, s.name, s.items.length, r.lost, r.found.filter((p) => OS.isHidden(model, p)).length]; });
    const key = JSON.stringify([openRow, rows]);
    if (key === drawn) return;
    drawn = key;
    if (empty) empty.hidden = rows.length > 0;
    list.replaceChildren(...sets.map((s, i) => {
      const [, , count, lost, hid] = rows[i];
      const toggle = () => { openRow = openRow === s.id ? null : s.id; sync(); list.querySelector(`[data-objset-more="${s.id}"]`)?.focus(); };
      const go = el('button', { type: 'button', className: 'mc-objset-go', dataset: { objset: s.id }, title: t('mc379.row.title', { name: s.name, n: count - lost }), onclick: (e) => select(s.id, e.shiftKey) },
        el('span', { className: 'mc-objset-name' }, s.name), el('span', { className: 'mc-objset-n', dataset: { objsetCount: s.id } }, String(count - lost)),
        hid ? el('span', { className: 'mc-objset-hid', dataset: { objsetHidden: s.id } }, t('mc379.hidden_n', { n: hid })) : null, lost ? el('span', { className: 'mc-objset-lost', dataset: { objsetLost: s.id } }, t('mc379.lost', { n: lost })) : null);
      const more = el('button', { type: 'button', className: 'mc-objset-more', 'aria-haspopup': 'true', 'aria-expanded': String(openRow === s.id), 'aria-label': t('mc379.more', { name: s.name }), dataset: { objsetMore: s.id }, onclick: (e) => { e.stopPropagation(); toggle(); } }, '⋯');
      const row = el('div', { className: 'mc-objset-row' }, go, more);
      row.addEventListener('contextmenu', (e) => { e.preventDefault(); toggle(); });
      if (openRow !== s.id) return row;
      const acts = el('div', { className: 'mc-objset-acts', role: 'group', 'aria-label': t('mc379.more', { name: s.name }) },
        item(t('mc379.act.highlight'), { dataset: { objsetAct: 'highlight' } }, () => { openRow = null; sync(); flash(s.id); }),
        item(t('mc379.act.show'), { dataset: { objsetAct: 'show' } }, () => { openRow = null; sync(); visible(s.id, true); }),
        item(t('mc379.act.hide'), { dataset: { objsetAct: 'hide' } }, () => { openRow = null; sync(); visible(s.id, false); }),
        item(t('mc379.act.add'), { dataset: { objsetAct: 'add' } }, () => { openRow = null; sync(); change(s.id, 'add'); }),
        item(t('mc379.act.remove'), { dataset: { objsetAct: 'remove' } }, () => { openRow = null; sync(); change(s.id, 'remove'); }),
        item(t('mc379.act.rename'), { dataset: { objsetAct: 'rename' } }, () => { openRow = null; sync(); rename(s.id); }),
        lost ? item(t('mc379.act.lost'), { dataset: { objsetAct: 'lost' } }, () => { openRow = null; sync(); clearLost(s.id); }) : null,
        item(t('mc379.act.delete'), { dataset: { objsetAct: 'delete' } }, () => remove(s.id)));
      return el('div', {}, row, acts);
    }));
  }
  saveBtn?.addEventListener('click', () => save());
  sync();
  return { save, select, flash, visible, sync };
}
