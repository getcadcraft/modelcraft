/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scale-each-dialog.js — Scale each… (0.13 MW.66; maths in scale-each.js). One <dialog>: mode (same · random · gradient), the
 * factor or the two factors, a seed with New seed, a gradient direction, axes (all · height only), the point that stays put, and a
 * line "n objects, factors a to b". The sizes show live; Cancel puts everything back, OK keeps it as one undo step.
 * ctx = {root, t, model, path, sel, label, say, done}.
 */
import { el } from './ui-util.js';
import { parseFactor } from './scale-nu.js';
import { eachObjects, scaleEachPreview, scaleEachCommit, gradientChoice } from './scale-each.js';

const newSeed = () => (globalThis.crypto?.getRandomValues ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 100000 : Date.now() % 100000);

export function openScaleEachDialog(ctx) {
  const { root, t, model, path, sel } = ctx;
  const { objects, loose } = eachObjects(model, path, sel);
  if (!objects.length) { ctx.say?.(loose ? t('sx.each.loose.none', { n: loose }) : t('sx.each.none')); return null; }
  const input = (data, value, extra = {}) => el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', dataset: { [data]: '', comma: '' }, ...extra });   // MW.1746: data-comma reads 2,5
  const sel1 = (data, kinds, key) => el('select', { className: 'mc-select', dataset: { [data]: '' } }, ...kinds.map((k) => el('option', { value: k }, t(key + k))));
  const mode = sel1('eMode', ['same', 'random', 'gradient'], 'sx.each.mode.');
  const from = input('eFrom', '0.5', { 'aria-label': t('sx.each.from') }), to = input('eTo', '1.5', { 'aria-label': t('sx.each.to') });
  const seed = input('eSeed', String(newSeed()), { inputMode: 'numeric', 'aria-label': t('sx.each.seed') });
  const reseed = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { eNewSeed: '' } }, t('sx.each.newseed'));
  const dir = sel1('eDir', ['row', 'x', 'y', 'z', 'radial'], 'sx.each.dir.');
  const axes = sel1('eAxes', ['all', 'height'], 'sx.each.axes.');
  const anchor = sel1('eAnchor', ['center', 'base', 'origin'], 'sx.each.anchor.');
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { eLine: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { eErr: '' } });
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const rows = { to: field(t('sx.each.to'), to), seed: field(t('sx.each.seed'), seed, reseed), dir: field(t('sx.each.dir'), dir) };
  const read = () => {
    const f = parseFactor(from.value), g = mode.value === 'same' ? f : parseFactor(to.value);
    if (f === null || g === null) return null;
    const o = { mode: mode.value, from: f, to: g, seed: Math.trunc(Number(seed.value)) || 0, axes: axes.value, anchor: anchor.value };
    if (o.mode === 'gradient') Object.assign(o, gradientChoice(objects, dir.value));
    return o;
  };
  const refresh = () => {
    rows.to.hidden = mode.value === 'same'; rows.seed.hidden = mode.value !== 'random'; rows.dir.hidden = mode.value !== 'gradient';
    const o = read();
    if (!o) { err.textContent = t('sx.each.bad'); line.textContent = ''; model.abort?.(); return; }
    err.textContent = '';
    try { scaleEachPreview(model, path, objects, o); } catch (e) { err.textContent = e.zone ? e.message : t('sx.each.bad'); return; }
    const sh = (v) => String(+v.toFixed(3));
    line.textContent = t('sx.each.line', { n: objects.length, from: sh(o.from), to: sh(o.mode === 'same' ? o.from : o.to) }) + (loose ? ' ' + t('sx.each.loose', { n: loose }) : '');
    ctx.changed?.();
  };
  for (const i of [mode, from, to, seed, dir, axes, anchor]) i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', refresh);
  reseed.addEventListener('click', () => { seed.value = String(newSeed()); refresh(); });
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-se-h' }, t('sx.each.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      field(t('sx.each.mode'), mode), field(t('sx.each.from'), from), rows.to, rows.seed, rows.dir,
      field(t('sx.each.axes'), axes), field(t('sx.each.anchor'), anchor), line, err),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')),
      el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { eApply: '' } }, t('sx.each.apply'))));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-se-h', dataset: { dialog: 'scale-each' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => {
    if (!read() || err.textContent) { e.preventDefault(); err.textContent ||= t('sx.each.bad'); from.focus(); return; }
    go = true;
  });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (go && model._pv) { try { scaleEachCommit(model, ctx.label); } catch (e) { if (!e?.locked) throw e; go = false; } } else model.abort?.();   // refused: put back and said already
    ctx.changed?.();
    ctx.done(go ? { n: objects.length, loose } : null);
  });
  model.begin();
  refresh();
  root.append(dlg);
  dlg.showModal();
  from.focus(); from.select();
  return dlg;
}
