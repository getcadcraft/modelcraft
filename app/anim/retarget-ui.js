/* SPDX-License-Identifier: Apache-2.0 */
/**
 * anim/retarget-ui.js — the Retarget… dialog of the Clips view (MW.596): which action, from which rig to which rig, the list of
 * bone pairs (matched by name; a select per bone to fix one by hand), Make animation → a new action on the target rig and a clip of
 * it, one undo step of the timeline. The sums are anim/retarget.js.
 *   openRetarget({root, t, anim() → anim, commit(next, msg), say?, action?}) → dialog | null
 */
import { el } from '../ui-util.js';
import { matchBones, retargetAction, rigsInAction } from './retarget.js';

export function openRetarget(o) {
  const { t } = o, a0 = o.anim();
  const acts = (a0.actions || []).filter((x) => rigsInAction(a0, x.id).length);
  const rigs = a0.rigs || [];
  if (!acts.length || rigs.length < 2) { o.say?.(t(!acts.length ? 'app.an.rt.no_action' : 'app.an.rt.no_rigs')); return null; }
  const sel = (data, label, items) => el('select', { className: 'mc-select', dataset: data, 'aria-label': label }, items.map(([v, n]) => el('option', { value: v }, n)));
  const actSel = sel({ rtAction: '' }, t('app.an.rt.action'), acts.map((x) => [x.id, x.name || x.id]));
  if (o.action && acts.some((x) => x.id === o.action)) actSel.value = o.action;
  const fromSel = sel({ rtFrom: '' }, t('app.an.rt.from'), []), toSel = sel({ rtTo: '' }, t('app.an.rt.to'), rigs.map((r) => [r.id, r.name || r.id]));
  const list = el('div', { className: 'mc-an-rt-list', dataset: { rtPairs: '' } });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { rtLine: '' } });
  const make = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { rtMake: '' } }, t('app.an.rt.make'));
  const field = (label, ...k) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...k);
  let pairs = [];   // [{dst, src}] one per target bone, src '' = none
  const rigOf = (id) => rigs.find((r) => r.id === id);
  function fillFrom() {
    const ids = rigsInAction(a0, actSel.value);
    fromSel.replaceChildren(...ids.map((id) => el('option', { value: id }, rigOf(id).name || id)));
    const other = rigs.find((r) => r.id !== fromSel.value);
    if (toSel.value === fromSel.value && other) toSel.value = other.id;
  }
  function rematch() {
    const s = rigOf(fromSel.value), d = rigOf(toSel.value);
    if (!s || !d || s === d) { pairs = []; draw(); return; }
    const m = matchBones(s, d), by = new Map(m.pairs.map((p) => [p.dst, p.src]));
    pairs = d.bones.map((b) => ({ dst: b.id, src: by.get(b.id) || '' }));
    draw();
  }
  function draw() {
    const s = rigOf(fromSel.value), d = rigOf(toSel.value);
    list.replaceChildren(...(d && s && s !== d ? d.bones : []).map((b, i) => {
      const used = el('select', { className: 'mc-select', dataset: { rtBone: b.id }, 'aria-label': b.name || b.id },
        el('option', { value: '' }, t('app.an.rt.none')), ...s.bones.map((x) => el('option', { value: x.id }, x.name || x.id)));
      used.value = pairs[i].src;
      used.addEventListener('change', () => { pairs[i].src = used.value; count(); });
      return el('div', { className: 'mc-row' }, el('span', { className: 'k' }, b.name || b.id), used);
    }));
    count();
  }
  function count() {
    const n = pairs.filter((p) => p.src).length;
    line.textContent = t('app.an.rt.line', { n, of: pairs.length });
    make.disabled = !n;
  }
  actSel.addEventListener('change', () => { fillFrom(); rematch(); });
  fromSel.addEventListener('change', rematch); toSel.addEventListener('change', rematch);
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-rt-h' }, t('app.an.rt.h'))),
    el('div', { className: 'mc-dialog-text mc-props' }, field(t('app.an.rt.action'), actSel), field(t('app.an.rt.from'), fromSel), field(t('app.an.rt.to'), toSel),
      line, list, el('p', { className: 'mc-note' }, t('app.an.rt.note'))),
    el('div', { className: 'mc-dialog-foot' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), make));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-rt-h', dataset: { dialog: 'retarget' } }, form);
  let go = false;
  form.addEventListener('submit', () => { go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    const vals = { act: actSel.value, from: fromSel.value, to: toSel.value };
    dlg.remove();
    if (!go) return;
    const r = retargetAction(o.anim(), vals.act, vals.from, vals.to, pairs.filter((p) => p.src).map((p) => ({ src: p.src, dst: p.dst })));
    if (r.error) { o.say?.(t('app.an.rt.err.' + r.error)); return; }
    const name = r.anim.actions[r.anim.actions.length - 1].name;
    o.commit(r.anim, t('app.an.rt.done', { name }));
  });
  fillFrom(); rematch();
  o.root.append(dlg);
  dlg.showModal();
  return dlg;
}
