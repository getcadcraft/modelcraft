/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stands-on-ui.js — the "Stands on" box of Entity info for a component (0.14 MW.518; the rules are stands-on.js, Fit again is stands-fit.js).
 * standsPanel({model, host, mnt, scheduleInfo, print, afterHistory}, d, iid) → an element. The setting is kept on the component's
 * original (a stretched copy follows it), so every copy shares it; Make unique separates it.
 */
import { el } from './ui-util.js';
import { formatLength, parseLength } from './units.js';
import { isStacked } from './model.js';
import { STAND_ON, STAND_BACK, standsOf } from './stands-on.js';
import { refit } from './stands-fit.js';
import { sceneOf } from './infer.js';

export function standsPanel(ctx, d, iid) {
  const { model, host, mnt, scheduleInfo, print, afterHistory } = ctx;
  const src = (d.dyn && model.def(d.dyn.src)) || d;
  const st = standsOf(model, d);
  const box = el('div', { className: 'mc-props mc-stands', dataset: { mcStands: '' } }, el('span', { className: 'k' }, mnt.t('app.stands.h')));
  const save = (next) => { model.change(mnt.t('app.undo.stands'), (m) => { const s = m.def(src.id); if (next) s.stands = next; else delete s.stands; }, [src.id]); scheduleInfo(); };
  const on = el('select', { id: 'mc-stands-on', className: 'mc-select', 'aria-label': mnt.t('app.stands.h') },
    ...['none', ...STAND_ON].map((k) => el('option', { value: k }, mnt.t('app.stands.on.' + k))));
  on.value = st ? st.on : 'none';
  on.addEventListener('change', () => save(on.value === 'none' ? null : { on: on.value, back: st?.back || 'z', fit: st?.fit || false, margin: st?.margin || 0 }));
  box.append(on);
  if (!st) return box;
  const back = el('select', { id: 'mc-stands-back', className: 'mc-select' }, ...STAND_BACK.map((k) => el('option', { value: k }, mnt.t('app.stands.back.' + k))));
  back.value = st.back;
  back.addEventListener('change', () => save({ ...st, back: back.value }));
  box.append(el('label', { for: 'mc-stands-back' }, mnt.t('app.stands.back')), back);
  const canFit = src.insts.size > 0 && !isStacked(src);
  const fit = el('input', { type: 'checkbox', id: 'mc-stands-fit', checked: st.fit && canFit, disabled: !canFit });
  fit.addEventListener('change', () => save({ ...st, fit: fit.checked }));
  box.append(el('label', { for: 'mc-stands-fit' }, mnt.t('app.stands.fit')), fit);
  if (!canFit) box.append(el('p', { className: 'mc-note' }, mnt.t('app.stands.no_fit')));
  if (canFit && st.fit) {
    const mg = el('input', { type: 'text', id: 'mc-stands-margin', className: 'mc-input', value: formatLength(st.margin, model.units), autocomplete: 'off', dataset: { mcNames: '' } });
    mg.addEventListener('change', () => {
      const v = parseLength(mg.value, model.units);
      if (v === null || !(v >= 0)) { print(mnt.t('app.len.bad')); scheduleInfo(); return; }
      save({ ...st, margin: v });
    });
    box.append(el('label', { for: 'mc-stands-margin' }, mnt.t('app.stands.margin')), mg);
    if (d.dyn) {
      const go = el('button', { type: 'button', className: 'btn-line btn-sm-cc', id: 'mc-stands-refit' }, mnt.t('app.stands.fit_again'));
      go.addEventListener('click', () => {
        const r = refit(model, host.path, iid, sceneOf(model), mnt.t('app.undo.fit_again'));
        print(r.ok ? mnt.t('app.stands.fitted', { size: r.size.map((v) => formatLength(v, model.units)).join(' × ') }) : mnt.t(r.why === 'small' ? 'app.stands.small' : 'app.stands.no_face'));
        if (r.ok) afterHistory();
        scheduleInfo();
      });
      box.append(go);
    }
  }
  box.append(el('p', { className: 'mc-note' }, mnt.t('app.stands.note')));
  return box;
}
