/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scene-pictures-mc.js (0.14 MW.267): scene pictures in the app.
 *   - takes the picture with the view's own off-screen draw (view3d.js renderFloatTo): your camera does not move and nothing flashes;
 *   - the card under a scene tab (pointer resting 400 ms, keyboard focus, or a long press);
 *   - the Scenes list as names, small pictures or large pictures (remembered on this computer);
 *   - View > Scene tabs / the list's box (remembered in the model);
 *   - scenes with no picture yet get one at a time in idle moments; a visited scene whose model changed gets a new one.
 */
import { PIC_MAX_CHARS, PIC_WIDTH, adopt, forFile, modelMark, newPid } from './scene-pictures.js';

export const SCENE_VIEWS = ['names', 'small', 'large'];
const HOVER_MS = 400, PRESS_MS = 500;

export function mountScenePictures({ ST, root, model, view, ui, tools, t, print, settings, persist, renderScenes, scheduleInfo, closeMenus }) {
  const store = new Map();   // pid → {u, m}
  const failed = new Set();
  let mark = '', markFor = '', timer = 0, down = false;
  ST.sceneTabs = true;
  addEventListener('pointerdown', () => { down = true; }, true);
  for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => { down = false; }, true);

  // ---- taking a picture ----
  /** Show what the scene saved, on the records only (no version bump, so no geometry is rebuilt); returns the undo. */
  function holdVis(vis) {
    if (!vis) return () => {};
    const were = [];
    for (const d of model.defs.values()) for (const i of d.insts.values()) { were.push([i, i.hidden]); delete i.hidden; }
    for (const p of vis.insts) {
      let def = model.root, inst = null;
      for (const iid of p) { inst = def?.insts.get(iid); if (!inst) break; def = model.defs.get(inst.def); }
      if (inst) inst.hidden = true;
    }
    const off = new Set(vis.tags.map((x) => x.toLowerCase()));
    const tags = model.tags.map((g) => [g, g.hidden]);
    for (const g of model.tags) { if (off.has(g.name.toLowerCase())) g.hidden = true; else delete g.hidden; }
    const section = model.activeSection, cuts = model.sectionView.cuts;
    model.activeSection = vis.section !== null && model.sections.has(vis.section) ? vis.section : null;
    model.sectionView.cuts = vis.cuts !== false;
    return () => {
      for (const [o, h] of [...were, ...tags]) { if (h === undefined) delete o.hidden; else o.hidden = h; }
      model.activeSection = section; model.sectionView.cuts = cuts;
    };
  }
  function encode(src, w, h) {
    const c = document.createElement('canvas');
    for (const [k, q] of [[1, 0.75], [1, 0.55], [1, 0.4], [0.75, 0.5], [0.5, 0.5]]) {
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(src, 0, 0, c.width, c.height);
      let u = c.toDataURL('image/webp', q);   // i18n-ignore: a media type
      if (!u.startsWith('data:image/webp')) u = c.toDataURL('image/jpeg', q);   // i18n-ignore: a media type
      if (u.length <= PIC_MAX_CHARS) return u;
    }
    return null;
  }
  /** A picture of scene record `s` (its camera, style and what it hides) → {u, m} or null. The view is as before on return. */
  function shoot(s) {
    if (!(view.w > 1 && view.h > 1) || model.previewing) return null;
    const w = PIC_WIDTH, h = Math.min(PIC_WIDTH, Math.max(PIC_WIDTH / 2, Math.round(PIC_WIDTH * view.h / view.w)));
    const style = view.style, ui0 = view.ui, big = document.createElement('canvas');
    let back = () => {};
    view.paintPv?.drop();   // 0.16: no color preview in a scene's picture
    try {
      back = holdVis(s.vis);
      view.style = JSON.parse(JSON.stringify(s.style));
      // as the presentation view shows it: no axes, guides, selection or faded surroundings
      view.ui = () => ({ ...ui0(), present: true, sel: [], hideRest: false, showHidden: false });
      view.build();
      view.renderFloatTo(s.cam, big.getContext('2d'), { w, h, pr: 2 });
      const u = encode(big, w, h);
      return u ? { u, m: currentMark() } : null;
    } catch (e) {
      console.warn('scene picture:', e);
      return null;
    } finally {
      back();
      view.style = style; view.ui = ui0;
      view.builtFor = null;
      view.draw();   // in the same task, so the picture's frame is never seen
    }
  }
  /** For Add and Update: give the new record a pid of its own and take its picture. */
  function take(s) {
    s.pid = newPid();
    const p = shoot(s);
    if (p) store.set(s.pid, p);
    return s;
  }
  function currentMark() {
    const k = String(model.version) + ':' + String(model._v);
    if (k !== markFor) { mark = modelMark(model); markFor = k; }
    return mark;
  }
  const picOf = (s) => (s && s.pid ? store.get(s.pid) : undefined);
  const isOld = (p) => !!p && !!mark && p.m !== mark;

  // ---- idle work: the fingerprint after a change, then scenes with no picture, one at a time ----
  const busy = () => down || model.previewing || ST.anim || ST.recording || document.hidden || !!tools.tool?.busy;
  const wanted = new Set();   // pids of visited scenes whose picture is old
  const next = () => model.scenes.find((s) => s.pid && !failed.has(s.pid) && (!store.has(s.pid) || wanted.has(s.pid)));
  function later(ms = 250) {
    if (timer) return;
    timer = setTimeout(() => {
      const run = () => { timer = 0; work(); };
      if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 2000 }); else run();
    }, ms);
  }
  function work() {
    if (!model.scenes.length) return;
    if (busy()) { later(800); return; }
    currentMark();
    const s = next();
    if (s) {
      const p = shoot(s);
      if (p) store.set(s.pid, p); else failed.add(s.pid);
      wanted.delete(s.pid);
      if (next()) later();
    }
    paint();
  }
  /** Called when the panels refresh after a change. */
  function tick() { if (model.scenes.length && (String(model.version) + ':' + String(model._v) !== markFor || next())) later(); }
  /** The camera arrived at scene record `s`. */
  function visited(s) {
    if (!s?.pid) return;
    const p = picOf(s);
    failed.delete(s.pid);
    if (p && p.m !== currentMark()) wanted.add(s.pid);
    if (!p || wanted.has(s.pid)) later(100);
  }

  // ---- the card under a tab ----
  const card = document.createElement('div');
  card.className = 'mc-scenecard'; card.id = 'mc-scenecard'; card.setAttribute('role', 'tooltip'); card.hidden = true;
  ui.scenebar.parentElement.append(card);
  let cardFor = -1, waiting = 0, held = false;
  const line = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; return p; };
  function fill() {
    const s = model.scenes[cardFor];
    if (!s) { hide(); return; }
    const p = picOf(s), kids = [];
    if (p) { const img = document.createElement('img'); img.src = p.u; img.alt = t('app.scene.pic.alt', { name: s.name }); img.addEventListener('load', place); kids.push(img); }
    else kids.push(line('mc-scenecard-none', t('app.scene.pic.none')));
    kids.push(line('mc-scenecard-name', s.name));
    if (isOld(p)) kids.push(line('mc-scenecard-note', t('app.scene.pic.old')));
    if (s.lock) kids.push(line('mc-scenecard-note', t('app.scene.locked.tab')));
    card.replaceChildren(...kids);
    place();
  }
  function place() {
    const tab = ui.scenebar.children[cardFor];
    if (!tab || card.hidden) return;
    const host = card.parentElement.getBoundingClientRect(), r = tab.getBoundingClientRect(), bar = ui.scenebar.getBoundingClientRect();
    card.style.left = Math.max(4, Math.min(r.left - host.left, host.width - card.offsetWidth - 4)) + 'px';
    card.style.top = (bar.bottom - host.top + 4) + 'px';
  }
  function show(i) {
    clearTimeout(waiting);
    cardFor = i; card.hidden = false;
    ui.scenebar.children[i]?.setAttribute('aria-describedby', card.id);
    fill();
    if (!picOf(model.scenes[i])) later(50);
  }
  function hide() {
    clearTimeout(waiting);
    ui.scenebar.children[cardFor]?.removeAttribute('aria-describedby');
    cardFor = -1; card.hidden = true;
  }
  const soon = (i, ms) => { hide(); waiting = setTimeout(() => show(i), ms); };
  function wire(tab, i) {
    if (tab.dataset.scenePic) return;
    tab.dataset.scenePic = '1';
    tab.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') soon(i, HOVER_MS); });
    tab.addEventListener('pointerleave', hide);
    tab.addEventListener('focus', () => { if (tab.matches(':focus-visible')) show(i); });
    tab.addEventListener('blur', hide);
    tab.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !card.hidden) { e.stopPropagation(); hide(); } });
    tab.addEventListener('pointerdown', (e) => {
      held = false;
      if (e.pointerType !== 'touch') { hide(); return; }
      hide(); waiting = setTimeout(() => { held = true; show(i); }, PRESS_MS);
    });
    for (const ev of ['pointerup', 'pointercancel']) tab.addEventListener(ev, (e) => { if (e.pointerType === 'touch') hide(); });
    tab.addEventListener('contextmenu', (e) => { if (held || e.pointerType === 'touch') { e.preventDefault(); e.stopPropagation(); } });
    tab.addEventListener('click', (e) => { if (held) { held = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);   // a long press looks, it does not go
  }

  // ---- the list, the tabs' marks ----
  const viewSel = root.querySelector('[data-scene-view]'), listRow = root.querySelector('[data-scene-viewrow]');
  const boxes = [root.querySelector('[data-scene-tabs-check]')], menu = root.querySelector('[data-scene-tabs]');
  const mode = () => (SCENE_VIEWS.includes(settings.sceneView) ? settings.sceneView : 'names');
  function paint() {
    const how = mode();
    ui.scenes.dataset.view = how;
    model.scenes.forEach((s, i) => {
      const p = picOf(s), old = isOld(p);
      const tab = ui.scenebar.children[i];
      if (tab) {
        wire(tab, i);
        let m = tab.querySelector('[data-scene-old]');
        if (old && !m) { m = document.createElement('i'); m.className = 'bi bi-clock-history mc-scene-oldmark'; m.dataset.sceneOld = ''; m.setAttribute('role', 'img'); m.setAttribute('aria-label', t('app.scene.pic.old')); tab.append(m); }
        else if (!old && m) m.remove();
      }
      const li = ui.scenes.children[i];
      if (!li) return;
      let b = li.querySelector('.mc-scene-pic');
      if (how === 'names') { b?.remove(); return; }
      if (!b) {
        b = document.createElement('button');
        b.type = 'button'; b.className = 'mc-scene-pic'; b.tabIndex = -1;   // the name button beside it is the keyboard's way
        b.setAttribute('aria-hidden', 'true');
        b.addEventListener('click', () => li.querySelector('.mc-scene-go').click());
        li.append(b);
      }
      const key = (p ? p.u : '') + '|' + old;
      if (b._key === key) return;
      b._key = key;
      b.classList.toggle('is-old', old);
      if (p) { const img = document.createElement('img'); img.src = p.u; img.alt = ''; b.replaceChildren(img); }
      else b.replaceChildren(line('mc-scenecard-none', t('app.scene.pic.none')));
      if (old) { const m = document.createElement('span'); m.className = 'mc-scene-oldtag'; m.textContent = t('app.scene.pic.oldtag'); b.append(m); }
    });
    if (cardFor >= 0) fill();
  }
  /** After renderScenes() rebuilt the list and the tabs. */
  function drawn() {
    hide();
    adopt(model.scenes, store);
    if (listRow) listRow.hidden = !model.scenes.length;
    if (viewSel) viewSel.value = mode();
    for (const b of boxes) if (b) b.checked = ST.sceneTabs !== false;
    menu?.setAttribute('aria-checked', String(ST.sceneTabs !== false));
    paint();
    tick();
  }
  function setTabs(on) {
    ST.sceneTabs = !!on;
    model.dirty = true; model.bumpSafe();   // saved with the model; the autosave copy follows
    renderScenes(); scheduleInfo();
    print(t(on ? 'app.scene.tabs.on' : 'app.scene.tabs.off'));
  }
  menu?.addEventListener('click', () => { closeMenus(); setTabs(ST.sceneTabs === false); });
  for (const b of boxes) b?.addEventListener('change', () => setTabs(b.checked));
  viewSel?.addEventListener('change', () => { settings.sceneView = viewSel.value; persist(); paint(); });

  return {
    take, tick, visited, drawn, setTabs, shoot,
    forFile: (scenes) => forFile(scenes, store),
    picOf: (i) => picOf(model.scenes[i]) || null,
    isOld: (i) => { currentMark(); return isOld(picOf(model.scenes[i])); },
  };
}
