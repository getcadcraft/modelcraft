/* SPDX-License-Identifier: Apache-2.0 */
/**
 * beginner-mc.js — the Beginner menu style's commands on the page (0.7 LC.21 item 2, session print-07). ui.inc has one
 * hidden button per command ([data-beginner], data-input-only); the style (input-modelcraft.js) clicks them, and
 * modelcraft.js hands each click to run(). The work is beginner.js (shapes, holes, align) and print-solid.js (Group with
 * holes → one closed part, one undo step: a solid group of faces, or a mesh when the kernel can't hold it as one).
 *
 * Line up (cmd 'alignto'): a card over the view with "Align to" (the whole selection, or one shape that stays), Stack and
 * Beside. The one shape is the one selected last, or the selected shape clicked while the card is open; it is outlined
 * (host.anchorId, drawn by view3d.js; host.anchorPick, asked by the Select tool). The choice lasts until the selection
 * changes. Ctrl (or Cmd) held on an align button puts each moving shape's middle on that side instead of its own side.
 *
 * Mirror across one shape (cmd 'mirrorto'): a card with the axis and Flip / Flipped copy. A selected shape clicked while it is
 * open is outlined; it stays and the others are mirrored across the plane through its middle (beginner.js mirrorAcross, which
 * is Flip's own code). One undo step.
 *
 *   mountBeginner(ctx) → {run(cmd)}
 *   ctx: {model, host ({path, sel, setSel}), t, el, print(msg), setTool(name, arg), afterHistory(), clickAct(name),
 *         card ({after: element, before()}), view ({invalidate()}), onSelection(fn)}
 */
import { buildShape, setHole, solidsAndHoles, align, mirrorAcross, distribute, stack, beside, dropToGround, SHAPES, HOLE_COLOR } from './beginner.js';
import { parseLength } from './units.js';
import { placementTris, booleanTris, replaceWithPart } from './print-solid.js';
import { manifold } from './solids.js';

const ALIGN = {
  'align-left': [0, 'min'], 'align-centerx': [0, 'mid'], 'align-right': [0, 'max'],
  'align-front': [1, 'min'], 'align-centery': [1, 'mid'], 'align-back': [1, 'max'],
  'align-bottom': [2, 'min'], 'align-centerz': [2, 'mid'], 'align-top': [2, 'max'],
};

const DISTRIBUTE = { 'distribute-x': 0, 'distribute-y': 1, 'distribute-z': 2 };   // owner 2026-12-13: equal gaps along one axis
const STACK = { 'stack-center': 'center', 'stack-keep': 'keep' };
const BESIDE = { 'beside-left': [0, -1], 'beside-right': [0, 1], 'beside-front': [1, -1], 'beside-back': [1, 1] };

export function mountBeginner(ctx) {
  const { model, host, t, print, el } = ctx;
  const ctxDef = () => (model.context(host.path) || model.context([])).def;
  const picked = () => { const d = ctxDef(); return host.sel.filter((s) => s.t === 'i' && d.insts.has(s.id)).map((s) => s.id); };

  // ---- Line up: align to the whole selection or to one shape; Stack and Beside ----
  const A = { one: false, anchor: null, sig: '', plan: 'center', gap: '0' };
  let card = null;
  const sigOf = () => host.path.join('/') + '|' + picked().sort((a, b) => a - b).join(',');
  const open = () => !!card && !card.hidden;

  // ---- Mirror across one shape ----
  const R = { anchor: null, axis: 0, sig: '' };
  let mcard = null;
  const mirrorOpen = () => !!mcard && !mcard.hidden;
  function closeMirror() { if (!mirrorOpen()) return; mcard.hidden = true; R.anchor = null; ctx.view.invalidate(); }

  // Ctrl or Cmd held on the press that ran a command: the ribbon clicks a hidden button, which carries no modifiers, so the
  // person's own click is remembered here. A key press (a shortcut, the command line) forgets it.
  let held = false;
  window.addEventListener('click', (e) => { if (e.isTrusted) held = e.ctrlKey || e.metaKey; }, true);
  window.addEventListener('keydown', (e) => { if (e.isTrusted && e.key !== 'Control' && e.key !== 'Meta') held = false; }, true);
  const takeHeld = () => { const h = held; held = false; return h; };
  // the align buttons' tooltip says what Ctrl does (the buttons are drawn by the menu style, so the words are added on hover or focus)
  for (const type of ['pointerover', 'focusin']) document.addEventListener(type, (e) => {
    const b = e.target.closest?.('[data-cmd^="beginner.align-"]');
    if (!b) return;
    const tip = t('app.beginner.align.ctrl_tip');
    if (!b.title.includes(tip)) b.title = (b.title || b.textContent.trim()) + '. ' + tip;
  });
  /** The choice lasts until the selection changes: then it is the whole selection again. */
  function sync() {
    if (mirrorOpen() && sigOf() !== R.sig) closeMirror();
    const sig = sigOf(), same = sig === A.sig && (!A.one || ctxDef().insts.has(A.anchor));
    if (same) return;
    A.sig = sig; A.one = false; A.anchor = null;
    if (open()) { if (picked().length < 2) closeCard(); else render(); }
    ctx.view.invalidate();
  }
  function setOne(on) {
    const ids = picked();
    A.one = on && ids.length > 1;
    A.anchor = A.one ? ids[ids.length - 1] : null;   // the one selected last
    render();
    ctx.view.invalidate();
  }
  host.anchorId = () => (mirrorOpen() ? (sigOf() === R.sig ? R.anchor : null) : A.one && sigOf() === A.sig ? A.anchor : null);
  host.anchorPick = (s) => {
    if (mirrorOpen()) {
      if (s?.t !== 'i' || sigOf() !== R.sig || !picked().includes(s.id)) return false;
      R.anchor = s.id; renderMirror(); ctx.view.invalidate();
      return true;
    }
    if (!open() || !A.one || s?.t !== 'i' || sigOf() !== A.sig || !picked().includes(s.id)) return false;
    A.anchor = s.id; render(); ctx.view.invalidate();
    return true;
  };
  ctx.onSelection(sync);

  function closeCard() { if (card) card.hidden = true; }
  function openCard() {
    if (picked().length < 2) { print(t('app.beginner.align.pick')); return false; }
    ctx.card.before();
    closeMirror();
    ctx.setTool('select');   // a click on a selected shape picks the one that stays
    if (!card) {
      card = el('section', { className: 'mc-guide mc-ptool mc-lineup', hidden: true, 'aria-labelledby': 'mc-lineup-h', dataset: { lineup: '' },
        onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeCard(); } } });
      ctx.card.after.after(card);
    }
    card.hidden = false;
    render();
    return true;
  }
  function render() {
    if (!card) return;
    const had = card.contains(document.activeElement) ? document.activeElement.dataset.lineupKey : null;
    const radio = (name, value, label, on, fn) => el('label', { className: 'mc-ptool-opt' },
      el('input', { type: 'radio', name: 'mcLineup-' + name, value, checked: on, onchange: fn, dataset: { lineupKey: name + '-' + value } }), ' ', label);
    const button = (cmd, label) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: !A.one, onclick: () => run(cmd), dataset: { lineupAct: cmd, lineupKey: cmd } }, label);
    const inst = A.one && ctxDef().insts.get(A.anchor);
    const name = inst ? inst.name || model.def(inst.def)?.name || '' : '';
    card.replaceChildren(
      el('div', { className: 'mc-guide-top' },
        el('p', { className: 'mc-guide-step' }, t('input.m.b-arrange')),
        el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.beginner.lineup.close'), 'aria-label': t('app.beginner.lineup.close'), onclick: closeCard, dataset: { lineupClose: '' } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('h2', { className: 'mc-guide-h', id: 'mc-lineup-h' }, t('app.beginner.lineup.h')),
      el('fieldset', { className: 'mc-ptool-row' }, el('legend', {}, t('app.beginner.lineup.to')),
        radio('to', 'all', t('app.beginner.lineup.to.all'), !A.one, () => setOne(false)),
        radio('to', 'one', t('app.beginner.lineup.to.one'), A.one, () => setOne(true))),
      el('p', { dataset: { lineupNote: '' }, 'aria-live': 'polite' }, A.one ? t('app.beginner.lineup.stays', { name }) : t('app.beginner.lineup.need_one')),
      el('fieldset', { className: 'mc-ptool-row' }, el('legend', {}, t('app.beginner.lineup.stack')),
        radio('plan', 'center', t('app.beginner.lineup.stack.center'), A.plan === 'center', () => { A.plan = 'center'; }),
        radio('plan', 'keep', t('app.beginner.lineup.stack.keep'), A.plan === 'keep', () => { A.plan = 'keep'; }),
        button('stack', t('app.beginner.lineup.stack'))),
      el('fieldset', { className: 'mc-ptool-row' }, el('legend', {}, t('app.beginner.lineup.beside')),
        el('label', { className: 'mc-ptool-num' }, t('app.beginner.lineup.gap'), ' ',
          el('input', { type: 'text', className: 'mc-input', inputMode: 'decimal', value: A.gap, oninput: (e) => { A.gap = e.target.value; }, dataset: { lineupGap: '', lineupKey: 'gap' } })),
        ...Object.keys(BESIDE).map((cmd) => button(cmd, t('app.beginner.lineup.' + cmd)))),
    );
    if (had) card.querySelector(`[data-lineup-key="${had}"]`)?.focus();
  }

  function openMirror() {
    if (picked().length < 2) { print(t('app.beginner.mirror.pick')); return; }
    ctx.card.before();
    closeCard();
    A.one = false; A.anchor = null;
    ctx.setTool('select');
    if (!mcard) {
      mcard = el('section', { className: 'mc-guide mc-ptool mc-lineup', hidden: true, 'aria-labelledby': 'mc-mirror-h', dataset: { mirrorCard: '' },
        onkeydown: (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeMirror(); } } });
      ctx.card.after.after(mcard);
    }
    mcard.hidden = false;
    R.anchor = null; R.sig = sigOf();
    renderMirror();
    ctx.view.invalidate();
    print(t('app.beginner.mirror.click'));
  }
  function renderMirror() {
    const had = mcard.contains(document.activeElement) ? document.activeElement.dataset.mirrorKey : null;
    const inst = R.anchor != null && ctxDef().insts.get(R.anchor);
    const name = inst ? inst.name || model.def(inst.def)?.name || '' : '';
    const radio = (value, label) => el('label', { className: 'mc-ptool-opt' },
      el('input', { type: 'radio', name: 'mcMirror-axis', value: String(value), checked: R.axis === value, onchange: () => { R.axis = value; }, dataset: { mirrorKey: 'axis-' + value } }), ' ', label);
    const button = (key, label, copy) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', disabled: !inst, onclick: () => mirror(copy), dataset: { mirrorAct: key, mirrorKey: key } }, label);
    mcard.replaceChildren(
      el('div', { className: 'mc-guide-top' },
        el('p', { className: 'mc-guide-step' }, t('input.m.b-arrange')),
        el('button', { type: 'button', className: 'mc-linkbtn', title: t('app.beginner.lineup.close'), 'aria-label': t('app.beginner.lineup.close'), onclick: closeMirror, dataset: { mirrorClose: '' } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('h2', { className: 'mc-guide-h', id: 'mc-mirror-h' }, t('app.beginner.mirror.h')),
      el('p', { dataset: { mirrorNote: '' }, 'aria-live': 'polite' }, inst ? t('app.beginner.mirror.stays', { name }) : t('app.beginner.mirror.click')),
      el('fieldset', { className: 'mc-ptool-row' }, el('legend', {}, t('app.beginner.mirror.axis')),
        radio(0, t('app.beginner.mirror.red')), radio(1, t('app.beginner.mirror.green')), radio(2, t('app.beginner.mirror.blue'))),
      el('div', { className: 'mc-ptool-row' }, button('flip', t('app.beginner.mirror.flip'), false), button('copy', t('app.beginner.mirror.copy'), true)),
    );
    if (had) mcard.querySelector(`[data-mirror-key="${had}"]`)?.focus();
  }
  function mirror(copy) {
    const iids = picked(), anchor = R.anchor, axis = R.axis;
    if (anchor == null || !iids.includes(anchor) || iids.length < 2) return;
    const out = model.change(t(copy ? 'app.undo.flipcopy' : 'app.undo.flip'), (m) => mirrorAcross(m, m.context(host.path).def, iids, axis, { anchor, copy }), [ctxDef().id]);
    ctx.afterHistory();
    if (copy) { closeMirror(); host.setSel(out); }
    print(t(copy ? 'app.beginner.mirror.copied' : 'app.beginner.mirror.done', { n: out.length }));
  }

  /** Stack and Beside: they need the one shape, so the first press without it shows which shape that would be. */
  function place(cmd) {
    if (!A.one) {
      if (!openCard()) return;
      setOne(true);
      print(t('app.beginner.lineup.check'));
      return;
    }
    const iids = picked(), anchor = A.anchor;
    let label, done, work;
    if (BESIDE[cmd]) {
      const gap = parseLength(A.gap.trim() || '0', model.units);
      if (gap == null || !(gap >= 0)) { print(t('app.beginner.lineup.bad_gap')); return; }
      const [axis, side] = BESIDE[cmd];
      label = 'app.beginner.undo.beside'; done = 'app.beginner.besided';
      work = (def, m) => beside(m, def, iids, { anchor, axis, side, gap });
    } else {
      const plan = STACK[cmd] || A.plan;
      A.plan = plan;
      label = 'app.beginner.undo.stack'; done = 'app.beginner.stacked';
      work = (def, m) => stack(m, def, iids, { anchor, plan });
    }
    const n = model.change(t(label), (m) => work(m.context(host.path).def, m));
    ctx.afterHistory();
    if (open()) render();
    print(t(done, { n }));
  }

  let waiting = null;   // FX.1192: the shape picked last and not placed yet
  function dropShape(id) {
    if (waiting) { const w = waiting; waiting = null; w(); }   // picking another shape first takes the unplaced one back
    const name = t('app.beginner.shape.' + id);
    // one waiting definition per shape: a drop that was cancelled leaves its shape for the next
    const used = model.instanceCounts();
    const starter = (id.startsWith('hole-') ? 'beginner-hole-' + id.slice(5) : 'beginner-' + id);
    let def = [...model.defs.values()].find((d) => d.kind === 'group' && d.starter === starter && !used.get(d.id));
    // FX.1192: a shape made for this pick and never placed (Esc) takes its undo step and unsaved mark back
    let discard = null;
    if (!def) { const was = model.dirty; def = model.change(t('app.beginner.undo.shape', { name }), (m) => buildShape(m, id, m.uniqueName(name)), []); const step = model.lastStep(); discard = () => { if (waiting === discard) waiting = null; if (model.discardStep(step, was)) ctx.afterHistory(); }; waiting = discard; }
    ctx.afterHistory();
    const hint = () => t('app.beginner.where', { name });
    ctx.setTool('place', { defId: def.id, align: true, size: true, hint, discard });
    print(hint());
  }

  async function group() {
    const iids = picked();
    if (iids.length < 2) { print(t('app.beginner.group.pick')); return; }
    const d = ctxDef(), { solids, holes } = solidsAndHoles(model, d, iids);
    if (!holes.length) { ctx.clickAct('group'); return; }   // no holes: a plain group, as Organize › Group makes
    if (!solids.length) { print(t('app.beginner.group.only_holes')); return; }
    print(t('app.beginner.group.working'));
    let tris;
    try {
      const MF = await manifold();
      tris = booleanTris(MF, solids.map((i) => placementTris(model, d, i)), holes.map((i) => placementTris(model, d, i)), 'subtract');
    } catch (err) {
      print(t(err.code === 'empty' ? 'app.beginner.group.empty' : err.code === 'open' ? 'app.beginner.group.open' : 'app.beginner.group.failed', { error: err.message }));
      return;
    }
    const first = d.insts.get(solids[0]), fd = model.def(first.def);
    const paint = first.color || [...fd.faces.values()].find((f) => f.color && f.color !== HOLE_COLOR)?.color || null;
    const name = (fd.name || '').replace(/\s*#\d+$/, '') || t('app.beginner.shape.box');
    const r = replaceWithPart(model, host.path, [...solids, ...holes], tris, { label: t('app.beginner.undo.group'), name: model.uniqueName(name), color: paint, tag: first.tag });
    ctx.afterHistory();
    host.setSel([{ t: 'i', id: r.iid }]);
    print(t('app.beginner.group.done', { n: holes.length }) + (r.solid ? '' : ' ' + t(r.why === 'size' ? 'app.ptool.result.mesh_size' : 'app.ptool.result.mesh_open')));
  }

  async function run(cmd) {
    const centres = takeHeld();
    if (SHAPES.includes(cmd)) { dropShape(cmd); return; }
    if (cmd === 'group') { await group(); return; }
    sync();
    if (cmd === 'alignto') { openCard(); return; }
    if (cmd === 'mirrorto') { openMirror(); return; }
    if (cmd === 'stack' || STACK[cmd] || BESIDE[cmd]) {
      if (picked().length < 2) { print(t('app.beginner.align.pick')); return; }
      place(cmd);
      return;
    }
    const iids = picked();
    if (cmd === 'hole' || cmd === 'solid') {
      if (!iids.length) { print(t('app.beginner.pick')); return; }
      const n = model.change(t(cmd === 'hole' ? 'app.beginner.undo.hole' : 'app.beginner.undo.solid'), (m) => setHole(m, m.context(host.path).def, iids, cmd === 'hole'));
      ctx.afterHistory();
      print(t(cmd === 'hole' ? 'app.beginner.holed' : 'app.beginner.solided', { n }));
      return;
    }
    if (ALIGN[cmd]) {
      if (iids.length < 2) { print(t('app.beginner.align.pick')); return; }
      const [axis, where] = ALIGN[cmd];
      const anchor = A.one ? A.anchor : null;
      const n = model.change(t(anchor == null ? 'app.beginner.undo.align' : 'app.beginner.undo.align_to'), (m) => align(m, m.context(host.path).def, iids, axis, where, { anchor, centres }));
      ctx.afterHistory();
      print(t(centres ? 'app.beginner.aligned_centres' : 'app.beginner.aligned', { n }));
      return;
    }
    if (cmd in DISTRIBUTE) {
      if (iids.length < 3) { print(t('app.beginner.distribute.pick')); return; }
      const n = model.change(t('app.beginner.undo.distribute'), (m) => distribute(m, m.context(host.path).def, iids, DISTRIBUTE[cmd]));
      ctx.afterHistory();
      print(t('app.beginner.distributed', { n }));
      return;
    }
    if (cmd === 'drop') {
      if (!iids.length) { print(t('app.beginner.pick')); return; }
      const n = model.change(t('app.beginner.undo.drop'), (m) => dropToGround(m, m.context(host.path).def, iids));
      ctx.afterHistory();
      print(t('app.beginner.dropped', { n }));
    }
  }
  return { run };
}
