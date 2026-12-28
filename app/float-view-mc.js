/* SPDX-License-Identifier: Apache-2.0 */
/**
 * float-view-mc.js: a view of the model in a window of its own (0.14 MW.156), to put on another screen.
 *
 * A floating view has a camera, a name and a display style of its own. It is a view only: orbit, pan and zoom, the standard views and
 * Zoom to fit; no picking and no tools. It is drawn by the one renderer (View3D.renderFloatTo) into a 2-D canvas in the other window,
 * from View3D.draw, and only when something it shows has changed (the scene's stamp, its camera, its style or its size), so nothing
 * is drawn while nothing moves.
 *
 *   createFloatViews({ view, cam, bbox, t, popout, onChange, say, holder, … })
 *     .open(kind?, saved?)   a new floating view: a copy of the main camera, or a fitted 'top' | 'front' | 'right' | 'persp' → its slot, or -1
 *     .close(i)              put view i (slot 0..2) back          .closeAll()
 *     .list()                [{ i, name, mode }] of the open ones
 *     .draw()                View3D calls it: redraws the stale ones
 *     .toJSON() / .fromJSON(list)   what the file keeps; fromJSON closes what is open and leaves the file's views pending
 *     .pending / .openPending()     the views of the opened file that wait for a click (a browser opens windows only inside one)
 *
 * The window is the shared one (assets/js/app-workspace-popout.js, passed in as `popout`). `makeWindow(slot, api)` replaces the DOM side
 * for tests without a page.
 */
import { Camera } from './camera.js';

export const MAX_FLOATS = 3;
export const FLOAT_MODES = ['', 'shaded', 'hidden', 'wire', 'xray'];   // '' = as the main view
export const FLOAT_KINDS = ['top', 'front', 'right', 'persp'];
const NAME_MAX = 60;
const EMPTY_BOX = { min: [-5, -5, 0], max: [5, 5, 3] };

const finite3 = (p) => Array.isArray(p) && p.length === 3 && p.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e9);
const cleanName = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, NAME_MAX) : '');

/** One entry of the file's list, checked (the file is untrusted) → { name, mode, cam } or null. */
export function cleanFloat(j) {
  const c = j && typeof j === 'object' ? j.cam : null;
  if (!c || !finite3(c.eye) || !finite3(c.target) || Math.hypot(c.eye[0] - c.target[0], c.eye[1] - c.target[1], c.eye[2] - c.target[2]) < 1e-6) return null;
  const cam = { eye: c.eye.slice(), target: c.target.slice(), fov: Number.isFinite(c.fov) && c.fov > 1 && c.fov < 160 ? c.fov : 35, persp: c.persp !== false };
  if (finite3(c.up) && Math.hypot(...c.up) > 1e-6) cam.up = c.up.slice();
  return { name: cleanName(j.name), mode: FLOAT_MODES.includes(j.mode) ? j.mode : '', cam };
}
export const cleanFloats = (list) => (Array.isArray(list) ? list.slice(0, 32).map(cleanFloat).filter(Boolean).slice(0, MAX_FLOATS) : []);

/** The stored form of a camera (without the derived `height`). */
const camData = (c) => { const j = c.toJSON(); delete j.height; return j; };

export function createFloatViews({ view, cam, bbox, t = (k) => k, popout = null, onChange = () => {}, say = () => {}, holder = null, hit = null, wheel = () => 1, action = () => null, scroll = () => 'auto', makeWindow = null }) {
  const slots = new Array(MAX_FLOATS).fill(null);   // the open views
  const windows = new Array(MAX_FLOATS).fill(null);   // one window unit per slot, made on first use and reused
  let pending = [];

  const changed = () => onChange();
  const redraw = (f) => {
    view.invalidate();
    // a main window that is covered or minimised gets no animation frames: the floating window's own frame draws then
    const w = f?.win?.window?.();
    if (w && typeof document !== 'undefined' && document.hidden && !f.raf) f.raf = w.requestAnimationFrame(() => { f.raf = 0; view.draw(); });
  };

  function standard(f, kind) {
    const bb = bbox() || EMPTY_BOX;
    f.cam.persp = kind === 'persp';
    f.cam.standard(kind === 'persp' ? 'iso' : kind, bb);
    redraw(f);
  }
  function fit(f) { f.cam.fit(bbox() || EMPTY_BOX); redraw(f); }

  const api = {
    t, standard, fit, redraw,
    rename(f, name) { f.name = cleanName(name) || f.name; f.win?.retitle?.(); changed(); },
    setMode(f, mode) { f.mode = FLOAT_MODES.includes(mode) ? mode : ''; redraw(f); },
    close: (i) => close(i),
    hit, wheel, action, scroll, popout, holder,
  };

  function freeName() {
    const used = new Set([...slots.filter(Boolean), ...pending].map((f) => f.name));
    for (let n = 1; ; n++) { const name = t('ui.float.name', { n }); if (!used.has(name) || n > 20) return name; }
  }

  function open(kind = '', saved = null) {
    const i = slots.indexOf(null);
    if (i < 0) { say(t('ui.float.limit', { n: MAX_FLOATS })); return -1; }
    const c = new Camera();
    c.setSize(cam.w, cam.h);
    c.set(saved ? saved.cam : cam.toJSON());
    const f = { i, name: saved?.name || freeName(), mode: saved?.mode || '', cam: c, stamp: '', win: null, raf: 0 };
    if (!saved && FLOAT_KINDS.includes(kind)) { c.persp = kind === 'persp'; c.standard(kind === 'persp' ? 'iso' : kind, bbox() || EMPTY_BOX); }
    c.orbitSpeed = cam.orbitSpeed; c.panSpeed = cam.panSpeed;
    slots[i] = f;
    windows[i] ||= (makeWindow || domWindow)(i, { ...api, view: () => slots[i], gone: () => gone(i) });
    f.win = windows[i];
    if (!f.win.open(f)) { slots[i] = null; say(t('ui.float.blocked')); changed(); return -1; }
    view.floats = out;
    changed();
    view.invalidate();
    return i;
  }
  /** The window of slot i has gone (Put back, or the window's own close button). */
  function gone(i) {
    if (!slots[i]) return;
    slots[i] = null;
    if (!slots.some(Boolean)) view.floats = null;
    changed();
  }
  function close(i) {
    if (!slots[i]) return false;
    slots[i].win.close();
    gone(i);   // a unit without a callback of its own
    return true;
  }
  function closeAll() { for (let i = 0; i < MAX_FLOATS; i++) close(i); }

  /** Redraw the views whose picture is stale. */
  function draw() {
    let drawn = 0;
    for (const f of slots) {
      if (!f) continue;
      const s = f.win.surface();
      if (!s || !(s.w > 1) || !(s.h > 1)) continue;
      const j = camData(f.cam);
      const stamp = [view.sceneStamp(), f.mode, s.w, s.h, s.pr, JSON.stringify(j)].join('|');
      if (stamp === f.stamp) continue;
      f.cam.setSize(s.w, s.h);
      view.renderFloatTo(j, s.ctx, { w: s.w, h: s.h, pr: s.pr, mode: f.mode });
      f.stamp = stamp;
      drawn++;
    }
    return drawn;
  }

  const list = () => slots.filter(Boolean).map((f) => ({ i: f.i, name: f.name, mode: f.mode }));
  function toJSON() {
    const all = [...slots.filter(Boolean).map((f) => ({ name: f.name, mode: f.mode, cam: camData(f.cam) })), ...pending].slice(0, MAX_FLOATS);
    return all.length ? all : null;
  }
  function fromJSON(j) {
    closeAll();
    pending = cleanFloats(j);
    for (const p of pending) p.name ||= freeName();
    changed();
  }
  /** Open the file's views. Called inside a click; a browser may allow one window per click, so what is refused stays pending. */
  function openPending() {
    let opened = 0;
    while (pending.length && slots.includes(null)) {
      const p = pending.shift();
      if (open('', p) < 0) { pending.unshift(p); break; }
      opened++;
    }
    changed();
    return { opened, left: pending.length };
  }

  const out = { open, close, closeAll, list, draw, toJSON, fromJSON, openPending, get pending() { return pending.length; }, camera: (i) => slots[i]?.cam || null };
  return out;
}

/**
 * The page side: View › Float a view, the open ones listed under it with Put back, and the line that offers an opened file's views.
 * `button` is the menu entry, `list` the empty element under it, `stage` the view's element (the offer goes above it).
 */
export function mountFloatViews({ view, cam, bbox, t, popout, say, button, list, stage, hit, wheel, action, scroll, closeMenus = () => {} }) {
  let holder = null, offer = null, dismissed = false;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const park = () => { if (!holder) { holder = el('div'); holder.hidden = true; document.body.append(holder); } return holder; };
  const views = createFloatViews({ view, cam, bbox, t, popout, say, hit, wheel, action, scroll, holder: park, onChange: () => sync() });
  function sync() {
    list.textContent = '';
    for (const f of views.list()) {
      const b = el('button', 'mc-float-item', t('ui.float.back_named', { name: f.name }));
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.dataset.floatClose = String(f.i);
      b.addEventListener('click', () => { closeMenus(); views.close(f.i); });
      list.append(b);
    }
    list.hidden = !list.childNodes.length;
    const n = dismissed ? 0 : views.pending;
    if (!n) { offer?.remove(); offer = null; return; }
    if (!offer) { offer = el('div', 'mc-note mc-float-offer'); offer.dataset.floatOffer = ''; offer.setAttribute('role', 'status'); stage.parentElement.insertBefore(offer, stage); }
    offer.textContent = '';
    const go = el('button', 'mc-float-offer-open btn-plot btn-xs-cc', n === 1 ? t('ui.float.offer_one') : t('ui.float.offer', { n }));
    go.type = 'button'; go.dataset.floatOfferOpen = '';
    go.addEventListener('click', () => { const r = views.openPending(); if (r.left) say(t('ui.float.offer_rest')); });
    const no = el('button', 'mc-float-offer-no btn-line btn-xs-cc', t('ui.float.offer_no'));
    no.type = 'button'; no.dataset.floatOfferNo = '';
    no.addEventListener('click', () => { dismissed = true; sync(); });
    offer.append(el('span', '', t('ui.float.offer_text')), go, no);
  }
  button?.addEventListener('click', () => {
    closeMenus();
    if (views.open() >= 0) say(t('ui.float.opened'));
  });
  const load = views.fromJSON;
  views.fromJSON = (j) => { dismissed = false; load(j); };
  sync();
  return views;
}

/** The DOM side of one slot: the box with the head and the canvas, in the shared pop-up window. */
function domWindow(slot, api) {
  const { t } = api;
  let unit = null, box = null, parts = null, ro = null, dprQuery = null, drag = null, padUntil = 0, size = { w: 0, h: 0, pr: 1 };
  const touches = new Map();
  let pinch = null;

  const win = () => (box && box.ownerDocument !== document ? box.ownerDocument.defaultView : null);
  const measure = () => {
    const w = win(), f = api.view();
    if (!w || !parts || !f) return;
    const r = parts.stage.getBoundingClientRect();
    const cw = Math.max(1, Math.floor(r.width)), ch = Math.max(1, Math.floor(r.height));
    const pr = Math.min(w.devicePixelRatio || 1, 2, 4096 / Math.max(cw, ch));
    if (cw === size.w && ch === size.h && pr === size.pr) return;
    size = { w: cw, h: ch, pr };
    api.redraw(f);
  };
  const watchDpr = () => {
    const w = win();
    if (!w) return;
    dprQuery = w.matchMedia(`(resolution: ${w.devicePixelRatio}dppx)`);   // i18n-ignore: a media query
    dprQuery.addEventListener('change', () => { measure(); watchDpr(); }, { once: true });
  };

  function build() {
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    box = el('div', 'mc-float'); box.dataset.floatBox = String(slot);
    const head = el('div', 'mc-float-head');
    const name = el('input', 'mc-float-name field-cc'); name.type = 'text'; name.maxLength = NAME_MAX; name.dataset.floatName = '';
    name.setAttribute('aria-label', t('ui.float.name_label'));
    name.addEventListener('input', () => { const f = api.view(); if (f) api.rename(f, name.value); });
    name.addEventListener('change', () => { const f = api.view(); if (f) name.value = f.name; });
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
    head.append(name);
    const button = (text, data, run, title) => { const b = el('button', 'mc-float-btn btn-line btn-xs-cc', text); b.type = 'button'; b.dataset[data[0]] = data[1]; if (title) b.title = title; b.addEventListener('click', () => { const f = api.view(); if (f) run(f); }); head.append(b); return b; };
    for (const k of FLOAT_KINDS) button(t('ui.vp.' + k), ['floatStd', k], (f) => api.standard(f, k));
    button(t('ui.float.fit'), ['floatFit', ''], (f) => api.fit(f));
    const mode = el('select', 'mc-float-mode field-cc'); mode.dataset.floatMode = ''; mode.setAttribute('aria-label', t('ui.float.style'));
    mode.title = t('ui.float.style');
    for (const m of FLOAT_MODES) { const o = el('option', '', m ? t('ui.style.mode.' + m) : t('ui.float.style_main')); o.value = m; mode.append(o); }
    mode.addEventListener('change', () => { const f = api.view(); if (f) api.setMode(f, mode.value); });
    head.append(mode);
    button(t('ui.float.back'), ['floatBack', ''], () => api.close(slot));
    const stage = el('div', 'mc-float-stage');
    const canvas = el('canvas'); canvas.dataset.floatCanvas = ''; canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', t('ui.float.canvas'));
    stage.append(canvas);
    box.append(head, stage);
    parts = { name, mode, stage, canvas, ctx: canvas.getContext('2d') };
    pointer(canvas);
  }

  /** The same camera moves as the main view (pointer-ui.js), without its tools: the left button turns the view here. */
  function pointer(c) {
    const at = (e) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const under = (f, p) => { f.cam.setSize(size.w || 1, size.h || 1); return api.hit ? api.hit(f.cam.ray(p.x, p.y)) : null; };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      const f = api.view();
      if (!f) return;
      e.preventDefault();
      const p = at(e);
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* a made-up pointer */ }
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, p);
        if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; return; }
      }
      const styled = e.button === 1 || e.button === 2 ? api.action(e.button) : null;
      if (styled === 'none') return;
      const base = styled === 'pan' || styled === 'zoom' || styled === 'orbit' ? styled : e.button === 2 ? 'pan' : 'orbit';
      drag = { x: p.x, y: p.y, x0: p.x, y0: p.y, base, pivot: under(f, p) };
    });
    c.addEventListener('pointermove', (e) => {
      const f = api.view();
      if (!f) return;
      const p = at(e);
      if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
        touches.set(e.pointerId, p);
        if (pinch && touches.size >= 2) {
          const [a, b] = [...touches.values()], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, d = Math.hypot(a.x - b.x, a.y - b.y);
          f.cam.pan(x - pinch.x, y - pinch.y);
          if (d > 10 && pinch.d > 10) f.cam.zoomAt(pinch.d / d, x, y);
          pinch = { x, y, d };
          api.redraw(f);
          return;
        }
      }
      if (!drag) return;
      const dx = p.x - drag.x, dy = p.y - drag.y;
      drag.x = p.x; drag.y = p.y;
      f.cam.setSize(size.w || 1, size.h || 1);
      if (drag.base === 'zoom') f.cam.zoomAt(Math.exp(dy * 0.01), drag.x0, drag.y0);
      else if ((drag.base === 'pan') !== e.shiftKey) f.cam.pan(dx, dy, drag.pivot);
      else f.cam.orbit(dx, dy, drag.pivot, cam.orbitStyle);
      api.redraw(f);
    });
    const end = (e) => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; drag = null; };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      const f = api.view();
      if (!f) return;
      e.preventDefault();
      const how = api.scroll();
      if (how !== 'mouse' && e.deltaMode === 0 && (e.deltaX !== 0 || (e.deltaY % 1 !== 0 && Math.abs(e.deltaY) < 50))) padUntil = e.timeStamp + 400;
      const p = at(e);
      f.cam.setSize(size.w || 1, size.h || 1);
      if (!e.ctrlKey && (how === 'trackpad' || e.timeStamp < padUntil)) {
        const k = e.deltaMode === 1 ? 16 : 1;
        if (e.shiftKey) f.cam.pan(-e.deltaX * k, -e.deltaY * k);
        else f.cam.orbit(-e.deltaX * k * 0.6, -e.deltaY * k * 0.6, null, cam.orbitStyle);
      } else {
        f.cam.zoomAt(Math.exp((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * (e.ctrlKey ? 0.01 : 0.0015 * api.wheel())), p.x, p.y, under(f, p));
      }
      api.redraw(f);
    }, { passive: false });
  }

  const title = () => t('ui.float.title', { name: api.view()?.name || '' });
  const stop = () => { ro?.disconnect(); ro = null; dprQuery = null; drag = null; pinch = null; touches.clear(); size = { w: 0, h: 0, pr: 1 }; };

  return {
    window: win,
    retitle() { const w = win(); if (w) w.document.title = title(); },
    surface() { return win() && size.w ? { ctx: parts.ctx, ...size } : null; },
    open(f) {
      if (!box) build();
      parts.name.value = f.name; parts.mode.value = f.mode;
      api.holder().append(box);   // the pop-up takes its nodes from the page and brings them back here
      unit ||= api.popout({
        name: 'mc-float-' + (slot + 1), title, nodes: [box], cls: 'mc-float-win', size: () => ({ w: 720, h: 520 }),
        onChange: (open) => { if (open) return; stop(); box.remove(); api.gone(); },
      });
      if (!unit.open()) { box.remove(); return false; }
      const w = win();
      ro = new w.ResizeObserver(measure); ro.observe(parts.stage);
      w.addEventListener('resize', measure);
      watchDpr();
      measure();
      return true;
    },
    close() { unit?.back(); },
  };
}
