/* SPDX-License-Identifier: Apache-2.0 */
/**
 * punch-dialog.js — Punch… (0.13 MW.107; maths in punch-solid.js). One <dialog> for two or more selected solids: the FIRST in the
 * selection order is the punch (the selection keeps click order), the others are cut. Direction X / Y / Z, Gap, Keep the punch,
 * a line "cuts n solids, takes away V" worked out on open and on each change, and the names of solids the outline misses.
 * OK hands every cut solid's new triangles to ctx.apply in one step; the holes do not remember the punch.
 *   setFrom(ctx) → {ok, punch: iid, targets: [iid…]} | {ok: false, message}
 *   openPunchDialog({root, t, model, path, sel, units, formatLength, parseLength, formatVolume, say, M, P, isSolid(iid), tris(iid),
 *                    nameOf(iid), apply({punch, cuts: [{id, tris}], keep, stats}), done(r|null)})
 */
import { el } from './ui-util.js';

export function setFrom(ctx) {
  const { t, sel } = ctx;
  const items = [], seen = new Set();
  for (const s of sel) if (s.t === 'i' && !seen.has(s.id)) { seen.add(s.id); items.push(s.id); }
  if (items.length < 2 || sel.some((s) => s.t !== 'i')) {
    // something that is not a solid in the selection is refused in words; too few too
    const bad = sel.find((s) => s.t !== 'i');
    return { ok: false, message: items.length >= 2 && bad ? t('pu.err.solid', { name: t('app.solid.a_solid') }) : t('pu.err.count') };
  }
  for (const id of items) if (!ctx.isSolid(id)) return { ok: false, message: t('pu.err.solid', { name: ctx.nameOf(id) }) };
  return { ok: true, punch: items[0], targets: items.slice(1) };
}

export function openPunchDialog(ctx) {
  const { root, t, units, P, M } = ctx;
  const set = setFrom(ctx);
  if (!set.ok) { ctx.say?.(set.message); ctx.done(null); return null; }
  const fl = (v) => ctx.formatLength(v, units);
  const fv = (v) => ctx.formatVolume(v, ['ft-in', 'ft', 'yd', 'mi', 'in', 'mil'].includes(units) ? 'in' : 'cm');
  const punchTris = ctx.tris(set.punch);
  const targetTris = set.targets.map((id) => ctx.tris(id));
  const dir = el('select', { className: 'mc-select', dataset: { pu: 'dir' }, 'aria-label': t('pu.dir') },
    el('option', { value: 'x' }, t('pu.dir.x')), el('option', { value: 'y' }, t('pu.dir.y')), el('option', { value: 'z', selected: true }, t('pu.dir.z')));
  dir.value = 'z';
  const gap = el('input', { type: 'text', className: 'mc-input', value: fl(0), autocomplete: 'off', inputMode: 'decimal', dataset: { pu: 'gap' }, 'aria-label': t('pu.gap') });
  const keep = el('input', { type: 'checkbox', checked: true, dataset: { pu: 'keep' } });
  keep.checked = true;
  const who = el('p', { className: 'mc-note', dataset: { pu: 'who' } });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { pu: 'line' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { pu: 'err' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { pu: 'apply' } }, t('pu.apply'));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  let cur = null;
  const names = set.targets.map((id) => ctx.nameOf(id));
  who.textContent = t('pu.who', { name: ctx.nameOf(set.punch), others: names.join(', ') });
  const refresh = () => {
    cur = null; line.textContent = ''; err.textContent = ''; ok.disabled = true;
    const g = ctx.parseLength(gap.value, units);
    if (g === null || !(g >= 0)) { err.textContent = t('pu.bad'); return; }
    const cuts = [], missed = [];
    let removed = 0, pieces = 0;
    for (let k = 0; k < set.targets.length; k++) {
      const r = P.punchThrough(M, punchTris, targetTris[k], { axis: dir.value, gap: g });
      if (r.ok) { cuts.push({ id: set.targets[k], tris: r.tris }); removed += r.stats.removed; pieces += r.stats.pieces - 1; }
      else if (r.code === 'miss') missed.push(names[k]);
      else { err.textContent = t('pu.err.' + r.code, { name: names[k] }); return; }
    }
    if (!cuts.length) { err.textContent = t('pu.err.none', { name: ctx.nameOf(set.punch), names: missed.join(', ') }); return; }
    cur = { cuts, removed, pieces, missed, keep: keep.checked };
    line.textContent = (cuts.length === 1 ? t('pu.line.one', { v: fv(removed) }) : t('pu.line.many', { n: cuts.length, v: fv(removed) }))
      + (pieces > 0 ? ' ' + t('pu.pieces', { n: pieces }) : '') + (missed.length ? ' ' + t('pu.misses', { names: missed.join(', ') }) : '');
    ok.disabled = false;
  };
  dir.addEventListener('change', refresh);
  gap.addEventListener('input', refresh);
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-pu-h' }, t('pu.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      who, field(t('pu.dir'), dir), field(t('pu.gap'), gap), el('label', { className: 'mc-row' }, keep, ' ', t('pu.keep')),
      line, err, el('p', { className: 'mc-note' }, t('pu.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-pu-h', dataset: { dialog: 'punch' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (!go || !cur) { ctx.done(null); return; }
    ctx.done(ctx.apply({ punch: set.punch, cuts: cur.cuts, keep: keep.checked, missed: cur.missed, pieces: cur.pieces, stats: { removed: cur.removed } }));
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  dir.focus();
  return dlg;
}
