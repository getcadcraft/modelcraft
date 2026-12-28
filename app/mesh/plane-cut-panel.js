/* SPDX-License-Identifier: Apache-2.0 */
/** mesh/plane-cut-panel.js — the options of a running Plane cut (MW.1703), shown in the Mesh workspace's panel. */
import { formatLength, parseLength } from '../units.js';
import './plane-cut-words.js';

export function planeCutSection(host, op) {
  const { t, el } = host;
  op.refresh = () => host.renderPanel();   // the plane, the side kept and OK follow what is done in the view
  op.ask = (o) => host.ask(o);
  const sec = el('section', { className: 'mc-mods', dataset: { planeCut: '' } });
  const btn = (act, label, fn, pressed) => el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { cutAct: act }, ...(pressed === undefined ? {} : { 'aria-pressed': String(pressed) }), onclick: fn }, label);
  const seg = (label, list) => el('div', { className: 'mc-seg', role: 'group', 'aria-label': label }, ...list);
  const length = (text) => { const s = String(text).trim(), v = parseLength(s.replace(/^-/, ''), host.units); return v === null || !Number.isFinite(v) ? null : s.startsWith('-') ? -v : v; };

  sec.append(el('h3', { className: 'mc-h' }, t('app.mesh.planecut.way')),
    seg(t('app.mesh.planecut.way'), ['screen', 'face', 'points'].map((w) => btn('way-' + w, t('app.mesh.planecut.way.' + w), () => op.setWay(w), op.way === w))));
  const axis = el('select', { id: 'mc-cut-axis', className: 'mc-select' }, ...['x', 'y', 'z'].map((a) => el('option', { value: a }, a.toUpperCase())));
  axis.value = op.axis || 'x';
  const at = el('input', { type: 'text', id: 'mc-cut-at', className: 'mc-input', value: formatLength(op.at || 0, host.units), spellcheck: false });
  const set = () => {
    const v = length(at.value);
    if (v === null) { host.print(t('app.mesh.planecut.bad_length')); return; }
    op.axis = axis.value; op.at = v; op.setAxis(axis.value, v);
  };
  at.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); set(); } });
  sec.append(el('label', { for: 'mc-cut-axis' }, t('app.mesh.planecut.axis')), axis,
    el('label', { for: 'mc-cut-at' }, t('app.mesh.planecut.distance')), at,
    el('div', { className: 'd-flex flex-wrap gap-1 my-1' }, btn('axis', t('app.mesh.planecut.set'), set),
      btn('middle', t('app.mesh.planecut.middle'), () => { op.axis = axis.value; op.setAxis(axis.value, 'middle'); })));
  if (op.plane) {
    const turns = ['x', 'y', 'z'].map((a) => el('input', { type: 'number', id: 'mc-cut-turn-' + a, className: 'mc-input', step: '5', value: '0' }));
    sec.append(el('h3', { className: 'mc-h' }, t('app.mesh.planecut.turn')),
      ...turns.flatMap((inp, i) => [el('label', { for: inp.id }, t('app.mesh.planecut.turn.axis', { axis: 'XYZ'[i] })), inp]),
      el('div', { className: 'd-flex flex-wrap gap-1 my-1' }, btn('turn', t('app.mesh.planecut.turn.do'), () => op.turn(turns.map((x) => Number(x.value) || 0))), btn('flip', t('app.mesh.planecut.flip'), () => op.flip())),
      el('h3', { className: 'mc-h' }, t('app.mesh.planecut.keep')),
      seg(t('app.mesh.planecut.keep'), ['a', 'b', 'both'].map((k) => btn('keep-' + k, t('app.mesh.planecut.keep.' + k), () => op.setKeep(k), op.keep === k))));
  }
  const cap = el('input', { type: 'checkbox', id: 'mc-cut-cap', checked: op.capOn(), onchange: () => op.setCap(cap.checked) });
  sec.append(el('div', { className: 'mc-check' }, cap, el('label', { for: 'mc-cut-cap' }, t('app.mesh.planecut.cap'))));
  if (op.modsNote()) sec.append(el('p', { className: 'mc-note', dataset: { cutMods: '' } }, t('app.mesh.planecut.mods_note')));
  sec.append(el('p', { className: 'mc-note', dataset: { cutHint: '' } }, op.hint()),
    el('div', { className: 'd-flex flex-wrap gap-1 my-1' },
      el('button', { type: 'button', className: 'btn-plot btn-sm-cc btn-xs-cc', dataset: { cutAct: 'ok' }, disabled: !op.plane, onclick: () => op.confirm() }, t('app.mesh.planecut.ok')),
      btn('cancel', t('app.btn.cancel'), () => op.cancel())));
  return sec;
}
