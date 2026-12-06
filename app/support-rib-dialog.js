/* SPDX-License-Identifier: Apache-2.0 */
/**
 * support-rib-dialog.js — Support rib… (0.13 MW.111; maths in support-rib.js). One <dialog> for ONE selected solid: a thin
 * break-off wall (or a few) under it, standing on the bed, a gap below the part, touching it at small teeth. Direction (along
 * the longest side, X, Y), Shift, Ribs and Spacing, Thickness, Gap, Teeth (width, one every), Foot (width, height), Stand on
 * the ground plane, and a line "rib 96 long, up to 18 high, 1.4 cm³, 21 teeth" worked out on open and on every change.
 * The engine works in millimetres; the model is in metres: every length typed or shown is in the model's units.
 *   setFrom(ctx) → {ok, iid} | {ok: false, message}
 *   openSupportRibDialog({root, t, model, path, sel, units, formatLength, parseLength, formatVolume, say, R, isSolid(iid),
 *                         tris(iid) (metres), nameOf(iid), apply({iid, ribs: [{tris (metres)}], stats}), done(r|null)})
 */
import { el } from './ui-util.js';

export function setFrom(ctx) {
  const { t, sel } = ctx;
  const ids = [...new Set(sel.filter((s) => s.t === 'i').map((s) => s.id))];
  if (sel.length !== 1 || ids.length !== 1) return { ok: false, message: t('sr.err.count') };
  if (!ctx.isSolid(ids[0])) return { ok: false, message: t('sr.err.solid', { name: ctx.nameOf(ids[0]) }) };
  return { ok: true, iid: ids[0] };
}

export function openSupportRibDialog(ctx) {
  const { root, t, units, R } = ctx;
  const set = setFrom(ctx);
  if (!set.ok) { ctx.say?.(set.message); ctx.done(null); return null; }
  const fl = (v) => ctx.formatLength(v, units);
  const fv = (v) => ctx.formatVolume(v, ['ft-in', 'ft', 'yd', 'mi', 'in', 'mil'].includes(units) ? 'in' : 'cm');
  const mm = (v) => v / 1000;   // millimetre starting values in the model's metres
  const trisMm = ctx.tris(set.iid).map((tr) => tr.map((p) => [p[0] * 1000, p[1] * 1000, p[2] * 1000]));
  const name = ctx.nameOf(set.iid);
  const txt = (key, v, label) => el('input', { type: 'text', className: 'mc-input', value: v, autocomplete: 'off', inputMode: 'decimal', dataset: { sr: key }, 'aria-label': label });
  const dir = el('select', { className: 'mc-select', dataset: { sr: 'dir' }, 'aria-label': t('sr.dir') },
    el('option', { value: 'long' }, t('sr.dir.long')), el('option', { value: 'x' }, t('sr.dir.x')), el('option', { value: 'y' }, t('sr.dir.y')));
  dir.value = 'long';
  const f = {
    shift: txt('shift', fl(0), t('sr.shift')), count: el('input', { type: 'number', min: '1', max: '20', step: '1', value: '1', className: 'mc-input', dataset: { sr: 'count' }, 'aria-label': t('sr.count') }),
    spacing: txt('spacing', fl(mm(30)), t('sr.spacing')), thickness: txt('thickness', fl(mm(0.8)), t('sr.thickness')), gap: txt('gap', fl(mm(0.2)), t('sr.gap')),
    tw: txt('tooth-width', fl(mm(0.6)), t('sr.tooth.width')), te: txt('tooth-every', fl(mm(5)), t('sr.tooth.every')),
    fw: txt('foot-width', fl(mm(4)), t('sr.foot.width')), fh: txt('foot-height', fl(mm(0.4)), t('sr.foot.height')),
  };
  const ground = el('input', { type: 'checkbox', dataset: { sr: 'ground' } });
  ground.checked = false;
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { sr: 'line' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { sr: 'err' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { sr: 'apply' } }, t('sr.apply'));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  let cur = null;
  const refresh = () => {
    cur = null; line.textContent = ''; err.textContent = ''; ok.disabled = true;
    const len = (inp) => { const v = ctx.parseLength(inp.value, units); return v === null ? null : v * 1000; };
    const shift = len(f.shift), spacing = len(f.spacing), thickness = len(f.thickness), gap = len(f.gap), tw = len(f.tw), te = len(f.te), fw = len(f.fw), fh = len(f.fh);
    const count = Math.round(Number(f.count.value));
    if ([shift, spacing, thickness, gap, tw, te, fw, fh].some((v) => v === null) || !(count >= 1 && count <= 20)
      || !(thickness > 0) || !(gap >= 0) || !(tw > 0) || !(te > 0) || !(fw >= 0) || !(fh >= 0) || !(spacing > 0 || count === 1)) { err.textContent = t('sr.bad'); return; }
    const r = R.ribs(trisMm, { direction: dir.value, shift, count, spacing, thickness, gap, tooth: { width: tw, every: te }, foot: { width: fw, height: fh }, bedZ: ground.checked ? 0 : null });
    if (!r.ok) { err.textContent = t('sr.err.' + r.code, { name }); return; }
    cur = r;
    line.textContent = t('sr.line', { len: fl(r.stats.length / 1000), h: fl(r.stats.height / 1000), v: fv(r.stats.volume / 1e9), teeth: r.stats.teeth, n: r.stats.ribs });
    ok.disabled = false;
  };
  for (const e of [f.shift, f.count, f.spacing, f.thickness, f.gap, f.tw, f.te, f.fw, f.fh]) e.addEventListener('input', refresh);
  dir.addEventListener('change', refresh); ground.addEventListener('change', refresh);
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-sr-h' }, t('sr.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      el('p', { className: 'mc-note' }, t('sr.who', { name })),
      field(t('sr.dir'), dir), field(t('sr.shift'), f.shift), field(t('sr.count'), f.count), field(t('sr.spacing'), f.spacing),
      field(t('sr.thickness'), f.thickness), field(t('sr.gap'), f.gap), field(t('sr.tooth.width'), f.tw), field(t('sr.tooth.every'), f.te),
      field(t('sr.foot.width'), f.fw), field(t('sr.foot.height'), f.fh),
      el('label', { className: 'mc-row' }, ground, ' ', t('sr.ground')),
      line, err, el('p', { className: 'mc-note' }, t('sr.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-sr-h', dataset: { dialog: 'support-rib' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (!go || !cur) { ctx.done(null); return; }
    const ribs = cur.ribs.map((r) => ({ tris: r.tris.map((tr) => tr.map((p) => [p[0] / 1000, p[1] / 1000, p[2] / 1000])) }));
    ctx.done(ctx.apply({ iid: set.iid, ribs, stats: cur.stats }));
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  dir.focus();
  return dlg;
}
