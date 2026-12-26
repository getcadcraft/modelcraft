/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/inflate-panel.js — the Inflate settings (0.13 MW.84): Height (a length, or a share of the widest part), Profile,
 * Sides, Detail and Follow the curve. Used live in the Curve workspace while Inflate is open, and in Entity info for an
 * inflated object. `ctx.put(key, value)` takes each change (the caller makes it one undo step or a preview).
 *
 *   inflatePanel(ctx) → element    ctx = {settings, el, t, formatLength, parseLength, units, print, put(key, value), bounds?}
 */
import { PROFILES } from './inflate.js';

export function inflatePanel(ctx) {
  const { settings: s, el, t } = ctx;
  const box = el('section', { className: 'mc-mods mc-inflate', dataset: { inflate: '' } }, el('h3', { className: 'mc-h' }, t('app.inflate.h')));
  const props = el('div', { className: 'mc-props mc-mod-props' });
  const field = (id, label, input) => props.append(el('label', { for: id, className: 'k' }, label), el('span', { className: 'v' }, input));
  const share = s.heightMode === 'share';
  const hin = el('input', { type: 'text', id: 'mc-inflate-height', className: 'mc-input', spellcheck: false, value: share ? String(Math.round(s.height * 1000) / 1000) : ctx.formatLength(s.height, ctx.units), dataset: { comma: '' } });   // MW.1746
  hin.addEventListener('change', () => {
    const v = share ? Number(hin.value) : ctx.parseLength(hin.value, ctx.units);
    if (v === null || !Number.isFinite(v) || v <= 0 || v > (share ? 10 : 1e6)) { ctx.print(t('app.mod.bad.range', { min: '>0', max: share ? 10 : 1e6 })); return; }
    ctx.put('height', v);
  });
  field('mc-inflate-height', t('app.inflate.height'), hin);
  const mode = el('select', { id: 'mc-inflate-mode', className: 'mc-select', onchange: (e) => ctx.put('heightMode', e.target.value) },
    el('option', { value: 'length' }, t('app.inflate.mode.length')), el('option', { value: 'share' }, t('app.inflate.mode.share')));
  mode.value = s.heightMode;
  field('mc-inflate-mode', t('app.inflate.mode'), mode);
  const pr = el('select', { id: 'mc-inflate-profile', className: 'mc-select', onchange: (e) => ctx.put('profile', e.target.value) }, ...PROFILES.map((p) => el('option', { value: p }, t('app.inflate.profile.' + p))));
  pr.value = s.profile;
  field('mc-inflate-profile', t('app.inflate.profile'), pr);
  const sd = el('select', { id: 'mc-inflate-sides', className: 'mc-select', onchange: (e) => ctx.put('sides', e.target.value) },
    el('option', { value: 'both' }, t('app.inflate.sides.both')), el('option', { value: 'one' }, t('app.inflate.sides.one')));
  sd.value = s.sides;
  field('mc-inflate-sides', t('app.inflate.sides'), sd);
  const din = el('input', { type: 'text', id: 'mc-inflate-detail', className: 'mc-input', spellcheck: false, value: ctx.formatLength(s.detail, ctx.units), dataset: { comma: '' } });
  din.addEventListener('change', () => {
    const v = ctx.parseLength(din.value, ctx.units);
    if (v === null || !Number.isFinite(v) || v <= 0 || v > 1e6) { ctx.print(t('app.mod.bad.range', { min: '>0', max: 1e6 })); return; }
    ctx.put('detail', v);
  });
  field('mc-inflate-detail', t('app.inflate.detail'), din);
  field('mc-inflate-follow', t('app.inflate.follow'), el('input', { type: 'checkbox', id: 'mc-inflate-follow', checked: !!s.follow, onchange: (e) => ctx.put('follow', e.target.checked) }));
  box.append(props);
  if (ctx.buttons) box.append(ctx.buttons);
  return box;
}
