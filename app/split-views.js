/* SPDX-License-Identifier: Apache-2.0 */
/**
 * split-views.js — 0.17 ORS4.33: views side by side, saved by name (ModelCraft, PartCraft). Canonical file: lib/viewports/split-views.js;
 * the copies in each app's dev/ are written by `node tools/copies/sync.mjs split-views` and are never edited.
 *
 * The app's own view stays the first pane (picking and every tool work there). Up to three more panes show the model from their own
 * direction. A linked pane keeps the main view's centre and zoom (and, set to "Same as main view", its direction too); a separate pane
 * is turned (drag), slid (right or middle drag, or Shift + drag) and zoomed (wheel) on its own. A pane can also be shown in a window of its own.
 * Named sets (arrangement + panes) are kept in this browser.
 *
 *   mountSplitViews(A) -> { open(), apply(spec), close(), get layout, get spec, redraw(force) }
 *     A = { app, stage, canvases: () => [canvas…] (the main view's), resize(), render(), hook(fn) -> unhook, stamp() -> string,
 *           main() -> { target, dir, up, half }, dirs: { iso: {dir, up}, top, front, right, left, back, bottom }, upAxis: [x, y, z],
 *           box() -> { min, max } | null, draw(state, ctx2d, w, h, pr), is3d() -> bool, onBegin(), t, say(text) }
 */
export const LAYOUTS = { cols: [[0, 0, 1, 2], [1, 0, 1, 2]], rows: [[0, 0, 2, 1], [0, 1, 2, 1]], three: [[0, 0, 1, 2], [1, 0, 1, 1], [1, 1, 1, 1]], four: [[0, 0, 1, 1], [1, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1]] };   // cells of a 2 x 2 grid: x, y, wide, high
export const VIEW_KINDS = ['main', 'iso', 'top', 'front', 'right', 'back', 'left', 'bottom'];
const GAP = 4, EVERY = 150, NAME_MAX = 60, MAX_SAVED = 30;
const DEFAULT_PANES = [{ view: 'top', linked: true }, { view: 'front', linked: true }, { view: 'right', linked: true }];

const add = (a, b) => a.map((x, i) => x + b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), mul = (a, k) => a.map((x) => x * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
const turn = (v, u, a) => { const c = Math.cos(a), s = Math.sin(a); return add(add(mul(v, c), mul(cross(u, v), s)), mul(u, dot(u, v) * (1 - c))); };

/** A stored set of panes, checked (localStorage is not trusted) → { layout, panes } or null. */
export function cleanSpec(j) {
  if (!j || !LAYOUTS[j.layout] || !Array.isArray(j.panes)) return null;
  const n = LAYOUTS[j.layout].length - 1;
  const panes = Array.from({ length: n }, (_, i) => {
    const p = j.panes[i] || DEFAULT_PANES[i], view = VIEW_KINDS.includes(p.view) ? p.view : DEFAULT_PANES[i].view;
    const s = p.state, ok = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(x) && Math.abs(x) < 1e9);
    const state = s && ok(s.target) && ok(s.dir) && ok(s.up) && s.half > 0 && s.half < 1e9 ? { target: [...s.target], dir: [...s.dir], up: [...s.up], half: s.half } : undefined;
    return { view, linked: p.linked !== false, ...(state ? { state } : {}) };
  });
  return { layout: j.layout, panes };
}

export function mountSplitViews(A) {
  const t = (k, p) => A.t(k, p);
  const storeKey = A.app + '.splitViews';
  let spec = null, panes = [], unhook = null, ro = null, mo = null, poll = 0, last = 0, trail = 0, dlg = null, stamp = '';

  const saved = () => { try { const j = JSON.parse(localStorage.getItem(storeKey) || '[]'); return Array.isArray(j) ? j.map((x) => ({ name: String(x?.name || '').slice(0, NAME_MAX), spec: cleanSpec(x?.spec) })).filter((x) => x.name && x.spec) : []; } catch { return []; } };
  const store = (list) => { try { localStorage.setItem(storeKey, JSON.stringify(list.slice(-MAX_SAVED))); return true; } catch { return false; } };

  // ---------------------------------------------------------------- cameras
  /** A standard view fitted to the model. */
  function fitted(kind, w, h) {
    const d = A.dirs[kind] || A.dirs.iso, b = A.box() || { min: [-50, -50, -50], max: [50, 50, 50] };
    const target = mul(add(b.min, b.max), 0.5), r = Math.max(Math.hypot(...sub(b.max, b.min)) / 2, 1);
    return { target, dir: norm(d.dir), up: [...d.up], half: r * 1.1 / Math.min(1, w / h) };
  }
  function stateOf(p) {
    const m = A.main();
    if (p.cfg.linked) {
      const d = p.cfg.view === 'main' ? m : A.dirs[p.cfg.view];
      return { target: m.target, dir: norm(d.dir), up: d.up, half: m.half };
    }
    if (!p.cfg.state) p.cfg.state = p.cfg.view === 'main' ? { target: [...m.target], dir: [...m.dir], up: [...m.up], half: m.half } : fitted(p.cfg.view, p.canvas.clientWidth || 1, p.canvas.clientHeight || 1);
    return p.cfg.state;
  }
  function drag(p, dx, dy, pan) {
    if (p.cfg.linked) return;
    const s = stateOf(p), x = norm(cross(s.up, s.dir)), y = cross(s.dir, x), h = Math.max(1, p.canvas.clientHeight);
    if (pan) {
      const k = 2 * s.half / h;
      s.target = add(s.target, add(mul(x, -dx * k), mul(y, dy * k)));
    } else {
      // about the model's up axis, then about the view's level side axis; never past straight down or up
      const a = -dx * Math.PI * 2 / h, U = A.upAxis;
      let dir = turn(s.dir, U, a), up = turn(s.up, U, a);
      const side = norm(cross(up, dir)), b = -dy * Math.PI / h, next = turn(dir, side, b);
      if (dot(turn(up, side, b), U) >= -0.001) { dir = next; up = turn(up, side, b); }
      s.dir = norm(dir); s.up = norm(up);
    }
    show(p);
  }

  // ---------------------------------------------------------------- drawing
  function paint(p) {
    const w = Math.round(p.canvas.clientWidth), h = Math.round(p.canvas.clientHeight);
    const s = stateOf(p);
    if (w > 1 && h > 1) {
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      try { A.draw(s, p.ctx, w, h, pr); p.canvas.dataset.drawn = String(Number(p.canvas.dataset.drawn || 0) + 1); } catch (e) { console.warn('split views:', e?.message || e); }
    }
    const pop = p.win;
    if (pop && !pop.closed) {
      const c = pop.document.querySelector('canvas');
      const pw = pop.innerWidth, ph = pop.innerHeight;
      if (c && pw > 1 && ph > 1) { try { A.draw(s, c.getContext('2d'), pw, ph, 1); } catch { /* the window is closing */ } }
    }
  }
  const show = (p) => { paint(p); A.render(); };   // an app may draw its panes on the main canvas: put the main view back
  function redraw(force = false) {
    if (!spec) return;
    const now = performance.now();
    if (!force && now - last < EVERY) { if (!trail) trail = setTimeout(() => { trail = 0; redraw(true); }, EVERY); return; }
    last = now; stamp = A.stamp();
    for (const p of panes) paint(p);
    A.render();
  }
  /** After the main view drew: only when something the panes show has changed. */
  function changed() { if (spec && A.stamp() !== stamp) redraw(); }

  // ---------------------------------------------------------------- arrangement
  function area() {
    const cs = getComputedStyle(A.stage), px = (n) => parseFloat(cs.getPropertyValue(n)) || 0;
    const l = px('--ws-sl'), r = px('--ws-sr'), tp = px('--ws-st') + px('--ws-vt'), b = px('--ws-sb') + px('--ws-vb');
    return { x: l, y: tp, w: Math.max(1, A.stage.clientWidth - l - r), h: Math.max(1, A.stage.clientHeight - tp - b) };
  }
  const place = (n, r) => { n.style.setProperty('inset', 'auto', 'important'); for (const [k, v] of [['left', r.x], ['top', r.y], ['width', r.w], ['height', r.h]]) n.style.setProperty(k, v + 'px', 'important'); };
  function layout() {
    if (!spec) return;
    const R = area(), w = (R.w - GAP) / 2, h = (R.h - GAP) / 2;
    const rects = LAYOUTS[spec.layout].map(([x, y, cw, ch]) => ({ x: R.x + x * (w + GAP), y: R.y + y * (h + GAP), w: cw === 2 ? R.w : w, h: ch === 2 ? R.h : h }));
    for (const c of A.canvases()) place(c, rects[0]);
    panes.forEach((p, i) => place(p.box, rects[i + 1]));
  }
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); Object.assign(n, props); n.append(...kids); return n; };
  function buildPane(cfg, i) {
    const canvas = el('canvas', { className: 'split-canvas' });
    const sel = el('select', { className: 'field-cc split-view', title: t('split.pane.view') });
    for (const k of VIEW_KINDS) sel.append(el('option', { value: k, textContent: t('split.view.' + k) }));
    sel.value = cfg.view; sel.setAttribute('aria-label', t('split.pane.view'));
    const link = el('button', { type: 'button', className: 'btn-line btn-xs-cc split-link', textContent: t('split.pane.linked'), title: t('split.pane.linked.title') });
    link.setAttribute('aria-pressed', String(cfg.linked));
    const out = el('button', { type: 'button', className: 'btn-line btn-xs-cc split-out', textContent: t('split.pane.window'), title: t('split.pane.window.title') });
    const box = el('div', { className: 'split-pane' }, canvas, el('div', { className: 'split-bar' }, sel, link, out));
    box.dataset.pane = String(i + 1);
    const p = { box, canvas, ctx: canvas.getContext('2d'), cfg, win: null };
    sel.addEventListener('change', () => { cfg.view = sel.value; delete cfg.state; show(p); });
    link.addEventListener('click', () => {
      if (cfg.linked) { const s = stateOf(p); cfg.state = { target: [...s.target], dir: [...s.dir], up: [...s.up], half: s.half }; } else delete cfg.state;
      cfg.linked = !cfg.linked; link.setAttribute('aria-pressed', String(cfg.linked)); show(p);
    });
    out.addEventListener('click', () => {
      if (p.win && !p.win.closed) { p.win.focus(); return; }
      const win = window.open('', A.app + '-split-' + i, 'popup,width=720,height=540');
      if (!win) { A.say(t('split.window.blocked')); return; }
      win.document.title = t('split.view.' + cfg.view);
      win.document.body.style.cssText = 'margin:0;overflow:hidden;background:#fff';
      const c = win.document.createElement('canvas'); c.style.cssText = 'display:block;width:100vw;height:100vh';
      win.document.body.replaceChildren(c);
      p.win = win;
      win.addEventListener('resize', () => show(p));
      show(p);
    });
    let from = null;
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.pointerType === 'pen' && e.button === 0 && !e.shiftKey && A.penStill?.()) return; from = { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!from) return; drag(p, e.clientX - from.x, e.clientY - from.y, from.pan); from.x = e.clientX; from.y = e.clientY; });
    canvas.addEventListener('pointerup', () => { from = null; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (p.cfg.linked) return;
      const s = stateOf(p); s.half = Math.min(1e8, Math.max(1e-4, s.half * Math.exp(Math.sign(e.deltaY) * 0.12))); show(p);
    }, { passive: false });
    return p;
  }

  function teardown() {
    for (const p of panes) { p.win?.close(); p.box.remove(); }
    panes = [];
  }
  function apply(next) {
    const c = cleanSpec(next);
    if (!c) return false;
    A.onBegin?.();
    teardown();
    spec = c;
    A.stage.classList.add('split-on');
    panes = c.panes.map((cfg, i) => buildPane(cfg, i));
    for (const p of panes) A.stage.append(p.box);
    if (!unhook) unhook = A.hook(changed);
    ro ||= new ResizeObserver(() => { layout(); A.resize(); redraw(true); });
    ro.observe(A.stage);
    mo ||= new MutationObserver(layout);
    mo.observe(A.stage, { attributes: true, attributeFilter: ['style', 'class'] });
    poll ||= setInterval(() => { if (!A.is3d()) close(); else changed(); }, 500);   // a sketch or a sheet takes the whole area
    layout(); A.resize(); A.render();
    setTimeout(() => redraw(true), 30);
    A.stage.dataset.split = c.layout;
    return true;
  }
  function close() {
    if (!spec) return;
    spec = null;
    clearTimeout(trail); trail = 0; clearInterval(poll); poll = 0;
    ro?.disconnect(); mo?.disconnect();
    unhook?.(); unhook = null;
    teardown();
    A.stage.classList.remove('split-on');
    delete A.stage.dataset.split;
    for (const c of A.canvases()) for (const k of ['left', 'top', 'width', 'height', 'inset']) c.style.removeProperty(k);
    A.resize(); A.render();
  }

  // ---------------------------------------------------------------- the dialog
  const current = () => spec && { layout: spec.layout, panes: spec.panes.map((p) => ({ ...p })) };
  function open() {
    dlg?.remove();
    const head = el('div', { className: 'dlg-head-cc' }, el('h2', { textContent: t('split.title') }));
    const x = el('button', { type: 'button', innerHTML: '<i class="bi bi-x-lg" aria-hidden="true"></i>' });
    x.setAttribute('aria-label', t('split.done'));
    head.append(x);
    const layouts = el('div', { className: 'split-layouts' });
    const mark = () => { for (const b of layouts.children) b.setAttribute('aria-pressed', String((spec?.layout || 'one') === b.dataset.layout)); };
    for (const k of ['one', ...Object.keys(LAYOUTS)]) {
      const b = el('button', { type: 'button', className: 'btn-line btn-xs-cc', textContent: t('split.layout.' + k) });
      b.dataset.layout = k;
      b.addEventListener('click', () => { if (k === 'one') close(); else apply({ layout: k, panes: spec?.panes || [] }); mark(); });
      layouts.append(b);
    }
    const name = el('input', { type: 'text', className: 'field-cc split-name', maxLength: NAME_MAX });
    name.setAttribute('aria-label', t('split.name'));
    name.placeholder = t('split.name');
    const save = el('button', { type: 'button', className: 'btn-plot btn-xs-cc split-save', textContent: t('split.save') });
    const list = el('ul', { className: 'split-saved' });
    const draw = () => {
      const all = saved();
      list.replaceChildren(...all.map((v) => {
        const go = el('button', { type: 'button', className: 'btn-line btn-xs-cc split-use', textContent: v.name });
        go.addEventListener('click', () => { apply(v.spec); mark(); });
        const del = el('button', { type: 'button', className: 'btn-line btn-xs-cc btn-danger split-del', textContent: t('split.delete') });
        del.addEventListener('click', () => { store(saved().filter((y) => y.name !== v.name)); draw(); });
        return el('li', {}, go, del);
      }));
      if (!all.length) list.replaceChildren(el('li', { textContent: t('split.none') }));
    };
    save.addEventListener('click', () => {
      const n = name.value.trim().slice(0, NAME_MAX), s = current();
      if (!s) { A.say(t('split.save.one')); return; }
      if (!n) { name.focus(); return; }
      if (store([...saved().filter((y) => y.name !== n), { name: n, spec: s }])) A.say(t('split.saved', { name: n })); else A.say(t('split.save.failed'));
      name.value = ''; draw();
    });
    const body = el('div', { className: 'dlg-body-cc' }, layouts, el('p', { textContent: t('split.note') }), el('div', { className: 'split-row' }, name, save), list);
    const done = el('button', { type: 'button', className: 'btn-line btn-sm-cc', textContent: t('split.done') });
    dlg = el('dialog', { className: 'split-dialog' }, head, body, el('div', { className: 'dlg-foot-cc' }, done));
    for (const b of [x, done]) b.addEventListener('click', () => dlg.close());
    dlg.addEventListener('keydown', (e) => e.stopPropagation());
    dlg.addEventListener('close', () => { dlg.remove(); dlg = null; A.render(); });
    mark(); draw();
    document.body.append(dlg);
    dlg.showModal();
  }
  window.addEventListener('beforeunload', () => { for (const p of panes) p.win?.close(); });

  return { open, apply, close, redraw, get layout() { return spec?.layout || 'one'; }, get spec() { return current(); }, saved };
}
