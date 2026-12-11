/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soften-panel.js: Edit › Soften edges… (a slider that shows the result while it moves), Weld edges and Explode curve
 * (0.14 MW.237; the geometry is in soften-weld.js).
 *   openSoftenPanel(ctx)  a panel over the view (not modal: orbit and zoom keep working). The preview is drawn from copies
 *                         (view.softShadow), so the model, undo, autosave and a live session see nothing until Apply.
 *   weld(ctx), explode(ctx)
 * ctx = {ui, model, host, view, print, t, afterHistory, focusView}
 */
import { el } from './ui-util.js';
import { softenTargets, softenPrep, softenPlan, shadowDefs, writeSoften, weldEdges, explodeCurves, LIVE_LIMIT } from './soften-weld.js';
import { apply } from './vec.js';

let open = null;                                                   // the panel on screen, if any
const keep = { deg: 0, smooth: true, coplanar: true };            // what was applied last (this session)

export function openSoftenPanel(ctx) {
  const { ui, model, host, view, print, t, afterHistory, focusView } = ctx;
  if (open) { open.focus(); return; }
  const path = host.path.slice(), sel = host.sel.slice();
  const find = () => (model.context(path) ? softenTargets(model, path, sel) : null);
  let set = find(), prep = set && softenPrep(model, set.targets);
  if (!prep?.edges) { print(t(set?.skipped ? 'app.softp.skipped_all' : 'app.softp.none')); return; }
  let seen = model.version, plan = null, frame = 0;
  host.setSel([]);   // a highlighted selection would hide what the preview shows

  const slider = el('input', { type: 'range', min: 0, max: 180, step: 1, value: keep.deg, id: 'mc-softp-range', 'aria-label': t('app.softp.angle') });
  const num = el('input', { type: 'number', min: 0, max: 180, step: 'any', value: keep.deg, className: 'mc-input', id: 'mc-softp-deg' });
  const smooth = el('input', { type: 'checkbox', checked: keep.smooth, id: 'mc-softp-smooth' });
  const coplanar = el('input', { type: 'checkbox', checked: keep.coplanar, id: 'mc-softp-plane' });
  const count = el('p', { className: 'mc-note', role: 'status', dataset: { softp: 'count' } });
  const flatNote = el('p', { className: 'mc-note', dataset: { softp: 'flat' } }, t('app.softp.flat_note'));
  const notes = el('div', { dataset: { softp: 'notes' } });
  const apply_ = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { softp: 'apply' } }, t('app.softp.apply'));
  const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { softp: 'cancel' } }, t('app.btn.cancel'));
  const form = el('form', {},
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-softp-h' }, t('app.softp.title'))),
    el('div', { className: 'mc-dialog-text' },
      el('label', { for: 'mc-softp-deg', className: 'mc-note' }, t('app.softp.angle')),
      el('div', { className: 'mc-softp-row' }, slider, num, el('span', {}, '°')),
      el('label', { className: 'mc-softp-check' }, smooth, ' ', t('app.softp.smooth')),
      el('label', { className: 'mc-softp-check' }, coplanar, ' ', t('app.softp.coplanar')),
      count, flatNote, notes),
    el('div', { className: 'mc-dialog-foot' }, cancel, apply_));
  const dlg = el('dialog', { className: 'mc-dialog mc-softp', 'aria-labelledby': 'mc-softp-h' }, form);

  const large = () => prep.edges > LIVE_LIMIT;
  const angle = () => { const v = Number(num.value); return num.value !== '' && v >= 0 && v <= 180 ? v : null; };
  const sayNotes = () => {
    const lines = [];
    if (set.components) lines.push(t('app.softp.components'));
    if (prep.meshes) lines.push(t('app.softp.meshes'));
    if (set.skipped) lines.push(t('app.softp.skipped', { n: set.skipped }));
    if (large()) lines.push(t('app.softp.large', { n: prep.edges }));
    notes.replaceChildren(...lines.map((x) => el('p', { className: 'mc-note' }, x)));
  };
  const show = () => {
    frame = 0;
    const deg = angle();
    flatNote.hidden = smooth.checked;
    if (deg === null) { count.textContent = t('app.soften.bad'); apply_.disabled = true; return; }
    apply_.disabled = false;
    plan = softenPlan(model, prep, deg, { smooth: smooth.checked, coplanar: coplanar.checked });
    view.softShadow = shadowDefs(model, plan);
    view.softRev = (view.softRev || 0) + 1;
    count.textContent = t('app.softp.count', { n: plan.soft, total: prep.edges });
    view.invalidate();
  };
  const soon = () => { if (!frame) frame = requestAnimationFrame(show); };
  // the model changed under the panel (undo, a live session): work the preview out again from what is there now
  view.softCheck = () => {
    if (model.version === seen) return;
    seen = model.version;
    set = find();
    prep = set && softenPrep(model, set.targets);
    if (!prep?.edges) { queueMicrotask(close); view.softShadow = null; return; }
    sayNotes();
    show();
  };

  function close() {
    if (!open) return;
    open = null;
    if (frame) cancelAnimationFrame(frame);
    view.softCheck = null;
    view.softShadow = null;
    view.softRev = (view.softRev || 0) + 1;
    document.removeEventListener('keydown', onKey, true);
    dlg.close();
    dlg.remove();
    if (model.context(path) && host.path.join() === path.join()) host.setSel(sel);
    view.invalidate();
    focusView();
  }
  function onKey(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  }

  slider.addEventListener('input', () => { num.value = slider.value; if (!large()) soon(); });
  slider.addEventListener('change', soon);
  num.addEventListener('input', () => { if (angle() !== null) slider.value = num.value; if (!large()) soon(); });
  num.addEventListener('change', soon);
  smooth.addEventListener('change', soon);
  coplanar.addEventListener('change', soon);
  cancel.addEventListener('click', close);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const deg = angle();
    if (deg === null) return;
    Object.assign(keep, { deg, smooth: smooth.checked, coplanar: coplanar.checked });
    const p = softenPlan(model, prep, deg, keep);
    close();
    if (p.changed) model.change(t('app.undo.soften'), (m) => writeSoften(m, p), [...p.byDef.keys()]);
    print(t('app.softp.done', { n: p.changed, deg }));
    afterHistory();
  });
  // what happens in the panel is not a click, a key or a wheel turn in the view
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'dblclick', 'contextmenu']) dlg.addEventListener(type, (e) => e.stopPropagation());

  ui.stage.append(dlg);
  dlg.show();
  document.addEventListener('keydown', onKey, true);
  open = { focus: () => slider.focus() };
  sayNotes();
  show();
  slider.focus();
}

const edgeSel = (host) => host.sel.filter((s) => s.t === 'e').map((s) => s.id);

export function weld(ctx) {
  const { model, host, view, print, t, afterHistory } = ctx;
  const c = model.context(host.path), ids = edgeSel(host);
  if (!ids.length || c.def.mesh) { print(t('app.weld.none')); return; }
  const r = model.change(t('app.undo.weld'), (m) => weldEdges(m.context(host.path).def, ids), [c.def.id]);
  const parts = [];
  if (r.curves) parts.push(t('app.weld.made', { n: r.curves }));
  if (r.branches) parts.push(t('app.weld.branches', { n: r.branches }));
  if (!parts.length) parts.push(t(r.already ? 'app.weld.already' : 'app.weld.apart'));
  print(parts.join(' '));
  if (r.edges.length) host.setSel(r.edges.map((id) => ({ t: 'e', id })));
  afterHistory();
  // the branching points are marked until the pointer moves
  if (r.branches) host.overlay?.({ points: r.branchPoints.map((p) => apply(c.m, p)) });
  view.invalidate();
}

export function explode(ctx) {
  const { model, host, print, t, afterHistory } = ctx;
  const c = model.context(host.path), ids = edgeSel(host);
  if (!ids.some((id) => c.def.edges.get(id)?.curve)) { print(t('app.weld.explode.none')); return; }
  const r = model.change(t('app.undo.explode_curve'), (m) => explodeCurves(m.context(host.path).def, ids), [c.def.id]);
  print(t('app.weld.explode.done', { n: r.edges.length }));
  host.setSel(r.edges.map((id) => ({ t: 'e', id })));
  afterHistory();
}
