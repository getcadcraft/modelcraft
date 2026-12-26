/* SPDX-License-Identifier: Apache-2.0 */
/**
 * photo-match-mc.js: Match photo, ModelCraft's side (0.13 MW.23). The maths is photo-match.js (DOM-free). What is here:
 *   - the photo becomes the backdrop of the one 3D view (scene.background), and the view's drawing box takes the photo's shape
 *     (letterboxed in the stage), so the picture and the view share one frame and the view's vertical lens angle is the solved one;
 *   - a panel and an SVG layer over the view (coordinates = photo pixels): two red and two green guide lines with draggable ends, an optional
 *     blue pair, the origin handle, an optional scale segment; the model's axes and a ground grid are drawn live through the solved camera;
 *   - Done saves a scene "Photo match: <name>" (camera with its up, the photo, opacity and the marks) in ONE undo step; any change of the camera
 *     (orbit, pan, zoom, a view button) hides the backdrop; choosing the scene brings it back; Edit match reopens the marks.
 *
 *   mountPhotoMatch({ root, ST, model, cam, view, ui, viewports, t, print, closeMenus, renderScenes }) -> { start(), edit(i), show(scene), hide(), state() }
 */
import * as THREE from 'three';
import { solvePhotoMatch, projectSolved, focal35FromFov } from './photo-match.js';
import { loadPictureFile } from './refpic-mc.js';
import { cleanScene } from './model.js';
import { parseLength, formatLength } from './units.js';

const NS = 'http://www.w3.org/2000/svg';
const PANEL_W = 288;
const COL = { x: '#d0243c', y: '#1f9a4a', z: '#2257e0' };
const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 1e-9 * (1 + Math.abs(v)));
const camKey = (j) => [...j.eye, ...j.target, j.fov, ...(j.up || [0, 0, 0]), j.persp ? 1 : 0];

export function mountPhotoMatch({ root, ST, model, cam, view, ui, viewports, t, print, closeMenus, renderScenes }) {
  const stage = ui.stage;
  let mode = 'off';            // 'off' | 'edit' (marks shown) | 'shown' (backdrop only)
  let pic = null;              // { data, iw, ih, name, img }
  let opacity = 1;
  let marks = null;            // { pairs:{x,y,z}, useZ, origin, scale, lens:{kind,v}, flip }
  let sol = null, matchCam = null, editing = -1, texture = null, bgBefore = null;
  let panel = null, svg = null, input = null;

  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  };
  const sv = (tag, props = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); return e; };

  // ---- the view's box: the photo's shape, centred in what the stage has (the panel takes its column while the marks are shown) ----
  function placeBox() {
    if (mode === 'off' || !pic) return;
    const sw = stage.clientWidth || 1, sh = stage.clientHeight || 1;
    const reserve = mode === 'edit' ? PANEL_W + 12 : 0, top = ui.scenebar && !ui.scenebar.hidden ? ui.scenebar.offsetHeight : 0;
    const aw = Math.max(40, sw - reserve - 16), ah = Math.max(40, sh - top - 16);
    const k = Math.min(aw / pic.iw, ah / pic.ih);
    const w = Math.max(1, Math.floor(pic.iw * k)), hh = Math.max(1, Math.floor(pic.ih * k));
    const x = Math.floor((aw - w) / 2) + 8, y = Math.floor((ah - hh) / 2) + 8 + top;
    for (const n of [ui.gl, ui.over, svg]) {
      if (!n) continue;
      n.style.setProperty('inset', 'auto', 'important');
      for (const [p, v] of [['left', x], ['top', y], ['width', w], ['height', hh]]) n.style.setProperty(p, v + 'px', 'important');
    }
    // i18n-ignore: CSS style text
    ui.gl.style.setProperty('outline', '1px solid var(--line)');
    boxPx = w;
    redraw();
  }
  let boxPx = 1;
  function unplaceBox() {
    for (const n of [ui.gl, ui.over]) for (const p of ['inset', 'left', 'top', 'width', 'height', 'outline']) n.style.removeProperty(p);
  }

  // ---- the backdrop ----
  function setBackdrop() {
    if (!pic) return;
    const cv = document.createElement('canvas'); cv.width = pic.iw; cv.height = pic.ih;
    const g = cv.getContext('2d');
    g.fillStyle = view.c?.bg || '#f3f6f8'; g.fillRect(0, 0, cv.width, cv.height);
    g.globalAlpha = opacity; g.drawImage(pic.img, 0, 0, pic.iw, pic.ih);
    texture?.dispose();
    texture = new THREE.CanvasTexture(cv);
    texture.colorSpace = THREE.SRGBColorSpace;
    if (bgBefore === null) bgBefore = view.scene.background;
    view.scene.background = texture;
    view.invalidate();
  }
  function clearBackdrop() {
    if (bgBefore !== null) { view.scene.background = bgBefore; bgBefore = null; }
    texture?.dispose(); texture = null;
    view.invalidate();
  }
  const loadImg = (data) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture')); i.src = data; });

  // ---- marks ----
  const defaults = () => {
    const { iw, ih } = pic;
    const L = (x0, y0, x1, y1) => [[x0 * iw, y0 * ih], [x1 * iw, y1 * ih]];
    return {
      pairs: {
        x: [L(0.12, 0.7, 0.42, 0.62), L(0.18, 0.92, 0.66, 0.78)],
        y: [L(0.58, 0.62, 0.88, 0.7), L(0.74, 0.8, 0.96, 0.92)],
        z: [L(0.25, 0.3, 0.25, 0.55), L(0.75, 0.3, 0.75, 0.55)],
      },
      use: { x: true, y: true, z: false }, origin: [0.5 * iw, 0.5 * ih], scale: null, lens: { kind: 'auto', v: 40 }, flip: false,
    };
  };

  /** Marks from a saved scene (or the defaults when there are none), with every field present. */
  function fixMarks(m) {
    const d = defaults();
    if (!m || typeof m !== 'object') return d;
    const c = JSON.parse(JSON.stringify(m));
    return { ...d, ...c, pairs: { ...d.pairs, ...(c.pairs || {}) }, use: { ...d.use, ...(c.use || {}) } };
  }
  function solve() {
    if (!pic || !marks) return null;
    const pairs = {};
    for (const a of ['x', 'y', 'z']) if (marks.use[a]) pairs[a] = marks.pairs[a];
    const inp = { width: pic.iw, height: pic.ih, pairs, origin: marks.origin, flip: marks.flip, distance: Math.max(cam.distance, 1) };
    if (marks.lens.kind === 'deg') inp.fov = marks.lens.v;
    if (marks.lens.kind === 'mm') inp.focalMm35 = marks.lens.v;
    if (marks.scale && marks.scale.length > 0) inp.scale = { a: marks.scale.a, b: marks.scale.b, axis: marks.scale.axis, length: marks.scale.length };
    return solvePhotoMatch(inp);
  }
  const errWords = (r) => t('app.pm.err.' + r.code, {}) || r.message;
  function update() {
    sol = solve();
    if (sol && sol.ok) {
      cam.set({ eye: sol.eye, target: sol.target, fov: sol.fov, persp: true, up: sol.up });
      matchCam = camKey(cam.toJSON());
      view.invalidate();
    }
    redraw(); report();
  }

  // ---- drawing the marks ----
  function redraw() {
    if (!svg || mode !== 'edit' || !marks) { if (svg) svg.replaceChildren(); return; }
    svg.setAttribute('viewBox', `0 0 ${pic.iw} ${pic.ih}`);
    svg.replaceChildren();
    const r = 7 * pic.iw / Math.max(1, boxPx), sw = 1.6 * pic.iw / Math.max(1, boxPx);
    const add = (e) => { svg.append(e); return e; };
    if (sol && sol.ok) {
      const D = sol.distance, A = D * 0.3, P = (p) => projectSolved(sol, pic.iw, pic.ih, p);
      // ground grid (blue = 0), 10 x 10 cells of D/12
      const cell = D / 12, g = [];
      for (let i = -5; i <= 5; i++) { g.push([[i * cell, -5 * cell, 0], [i * cell, 5 * cell, 0]], [[-5 * cell, i * cell, 0], [5 * cell, i * cell, 0]]); }
      for (const [a, b] of g) { const pa = P(a), pb = P(b); if (pa && pb) add(sv('line', { x1: pa[0], y1: pa[1], x2: pb[0], y2: pb[1], stroke: '#ffffff', 'stroke-opacity': '.55', 'stroke-width': sw * 0.7 })); }
      const o = P([0, 0, 0]);
      for (const [k, v] of [['x', [A, 0, 0]], ['y', [0, A, 0]], ['z', [0, 0, A]]]) {
        const e = P(v); if (o && e) add(sv('line', { x1: o[0], y1: o[1], x2: e[0], y2: e[1], stroke: COL[k], 'stroke-width': sw * 2.2, 'stroke-linecap': 'round' }));
      }
    }
    const line = (a, b, c) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, ext = Math.max(pic.iw, pic.ih) * 0.1;
      add(sv('line', { x1: a[0] - dx / n * ext, y1: a[1] - dy / n * ext, x2: b[0] + dx / n * ext, y2: b[1] + dy / n * ext, stroke: c, 'stroke-width': sw, 'stroke-opacity': '.8' }));
    };
    const handle = (pt, c, id, shape = 'circle') => {
      const e = add(sv('circle', { cx: pt[0], cy: pt[1], r: shape === 'origin' ? r * 1.3 : r, fill: shape === 'origin' ? 'none' : c, 'fill-opacity': '.35', stroke: c, 'stroke-width': sw * 1.4, 'data-pm': id, style: 'pointer-events:all;cursor:move;touch-action:none' }));
      e.addEventListener('pointerdown', (ev) => drag(ev, id));
      if (shape === 'origin') add(sv('circle', { cx: pt[0], cy: pt[1], r: sw * 1.2, fill: c, style: 'pointer-events:none' }));
    };
    handle(marks.origin, '#111111', 'o', 'origin');   // underneath: an end handle laid over it is still grabbed
    for (const a of ['x', 'y', 'z'].filter((k) => marks.use[k])) {
      marks.pairs[a].forEach((L, i) => { line(L[0], L[1], COL[a]); handle(L[0], COL[a], `${a}${i}0`); handle(L[1], COL[a], `${a}${i}1`); });
    }
    if (marks.scale) { const s = marks.scale; add(sv('line', { x1: s.a[0], y1: s.a[1], x2: s.b[0], y2: s.b[1], stroke: '#e0a800', 'stroke-width': sw * 1.4 })); handle(s.a, '#e0a800', 'sa'); handle(s.b, '#e0a800', 'sb'); }
  }

  function pointOf(id) {
    if (id === 'o') return marks.origin;
    if (id === 'sa') return marks.scale.a;
    if (id === 'sb') return marks.scale.b;
    return marks.pairs[id[0]][+id[1]][+id[2]];
  }
  function drag(ev, id) {
    ev.preventDefault(); ev.stopPropagation();
    const el = ev.target; el.setPointerCapture?.(ev.pointerId);
    const pt = pointOf(id);
    const move = (e) => {
      const m = svg.getScreenCTM().inverse(), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(m);
      pt[0] = Math.min(pic.iw, Math.max(0, q.x)); pt[1] = Math.min(pic.ih, Math.max(0, q.y));
      update();
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    move(ev);
  }

  // ---- panel ----
  const out = {};
  function buildPanel() {
    panel = h('div', { class: 'mc-pm', role: 'dialog', 'aria-label': t('app.pm.title'), 'data-pm-panel': '' });
    panel.style.cssText = `position:absolute;z-index:4;top:${(ui.scenebar && !ui.scenebar.hidden ? ui.scenebar.offsetHeight : 0) + 8}px;right:8px;width:${PANEL_W}px;max-height:calc(100% - 16px);overflow:auto;background:var(--sheet);border:var(--pen-1,1px) solid var(--line);border-radius:var(--radius,4px);padding:.6rem;display:grid;gap:.5rem;font-size:.9rem`;
    const row = (...k) => h('div', { style: 'display:flex;gap:.4rem;align-items:center;flex-wrap:wrap' }, ...k);
    out.msg = h('p', { 'data-pm-msg': '', 'aria-live': 'polite', style: 'margin:0;min-height:3.2em' });
    out.use = {};
    for (const a of ['x', 'y', 'z']) {
      out.use[a] = h('input', { type: 'checkbox', 'data-pm-use': a, ...(a === 'z' ? { 'data-pm-blue': '' } : {}) });
      out.use[a].addEventListener('change', () => { marks.use[a] = out.use[a].checked; update(); });
    }
    out.lens = h('select', { 'data-pm-lens': '' }, h('option', { value: 'auto', text: t('app.pm.lens.auto') }), h('option', { value: 'deg', text: t('app.pm.lens.deg') }), h('option', { value: 'mm', text: t('app.pm.lens.mm') }));
    out.lensV = h('input', { type: 'number', step: 'any', min: '1', value: '40', 'data-pm-lensv': '', style: 'width:5.5rem', 'aria-label': t('app.pm.lens.value') });
    const lensChange = () => { marks.lens = { kind: out.lens.value, v: Number(out.lensV.value) || 40 }; out.lensV.hidden = out.lens.value === 'auto'; update(); };
    out.lens.addEventListener('change', () => { if (out.lens.value === 'mm' && marks.lens.kind !== 'mm') out.lensV.value = '35'; if (out.lens.value === 'deg' && marks.lens.kind !== 'deg') out.lensV.value = '40'; lensChange(); });
    out.lensV.addEventListener('input', lensChange);
    out.sc = h('input', { type: 'checkbox', 'data-pm-scale': '' });
    out.scAxis = h('select', { 'data-pm-scale-axis': '', 'aria-label': t('app.pm.scale.axis') }, h('option', { value: 'x', text: t('app.pm.axis.x') }), h('option', { value: 'y', text: t('app.pm.axis.y') }), h('option', { value: 'z', text: t('app.pm.axis.z') }));
    out.scLen = h('input', { type: 'text', 'data-pm-scale-len': '', 'data-comma': '', style: 'width:6rem', 'aria-label': t('app.pm.scale.len'), placeholder: '4 m' });
    const scChange = () => {
      if (!out.sc.checked) marks.scale = null;
      else {
        const o = marks.origin, ax = out.scAxis.value, len = parseLength(out.scLen.value, model.units);
        const k = Math.min(pic.iw, pic.ih) * 0.2;
        marks.scale = { a: marks.scale?.a || [0.3 * pic.iw, 0.2 * pic.ih], b: marks.scale?.b || [0.3 * pic.iw + k, 0.2 * pic.ih], axis: ax, length: len > 0 ? len : 0 };
      }
      out.scBox.hidden = !out.sc.checked; update();
    };
    out.sc.addEventListener('change', scChange); out.scAxis.addEventListener('change', scChange); out.scLen.addEventListener('input', scChange);
    out.scBox = h('div', { hidden: true, style: 'display:flex;gap:.4rem;flex-wrap:wrap' }, out.scAxis, out.scLen);
    out.scBox.hidden = true;
    out.op = h('input', { type: 'range', min: '0', max: '100', value: '100', 'data-pm-opacity': '', 'aria-label': t('app.pm.opacity') });
    out.op.addEventListener('input', () => { opacity = Number(out.op.value) / 100; setBackdrop(); });
    out.flip = h('button', { type: 'button', 'data-pm-flip': '', text: t('app.pm.flip'), title: t('app.pm.flip.title') });
    out.flip.addEventListener('click', () => { marks.flip = !marks.flip; update(); });
    out.done = h('button', { type: 'button', 'data-pm-done': '', class: 'mc-primary', text: t('app.pm.done') });
    out.done.addEventListener('click', () => done());
    out.cancel = h('button', { type: 'button', 'data-pm-cancel': '', text: t('app.pm.cancel') });
    out.cancel.addEventListener('click', () => cancel());
    panel.append(
      h('strong', { text: t('app.pm.title') }),
      h('p', { style: 'margin:0', text: t('app.pm.how') }),
      // i18n-ignore: CSS style text
      row(...['x', 'y', 'z'].map((a) => h('label', { style: `color:${COL[a]}` }, out.use[a], ' ' + t('app.pm.use.' + a)))),
      row(h('label', {}, t('app.pm.lens') + ' '), out.lens, out.lensV),
      row(h('label', {}, out.sc, ' ' + t('app.pm.scale'))), out.scBox,
      row(h('label', {}, t('app.pm.opacity') + ' '), out.op),
      out.msg,
      row(out.flip, out.done, out.cancel),
      h('p', { style: 'margin:0;font-size:.8rem;opacity:.8', text: t('app.pm.untested') }),
    );
    out.lensV.hidden = true;
    stage.append(panel);
    svg = sv('svg', { 'data-pm-svg': '', preserveAspectRatio: 'none', style: 'position:absolute;z-index:3;pointer-events:none;overflow:visible' });
    stage.append(svg);
    input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, 'data-pm-file': '' });
    stage.append(input);
  }

  function report() {
    if (!out.msg) return;
    if (!sol) { out.msg.textContent = ''; return; }
    if (!sol.ok) { out.msg.textContent = errWords(sol); out.msg.dataset.state = 'refused'; return; }
    out.msg.dataset.state = sol.good ? 'ok' : 'poor';
    const q = sol.quality, f1 = (v) => (Math.round(v * 10) / 10).toString();
    const parts = [t('app.pm.solved', { fov: f1(sol.fov), mm: f1(sol.focalMm35), roll: f1(sol.roll), rms: f1(sol.error) })];
    if (marks.use.z && marks.use.x && marks.use.y) parts.push(t(sol.quality.principalOffset > 0.02 * Math.max(pic.iw, pic.ih) ? 'app.pm.cropped' : 'app.pm.centred', { px: f1(q.principalOffset) }));
    else if (Object.values(marks.use).filter(Boolean).length === 2) parts.push(t('app.pm.twopairs'));
    if (q.minAngle < 2 && !sol.good) parts.push(t('app.pm.weak'));
    out.msg.textContent = parts.join(' ');
  }

  // ---- lifecycle ----
  async function chooseFile() {
    return new Promise((ok) => {
      input.value = '';
      input.onchange = () => ok(input.files && input.files[0] || null);
      input.addEventListener('cancel', () => ok(null), { once: true });
      input.click();
    });
  }
  async function start(file = null) {
    closeMenus?.();
    if (viewports && viewports.layout !== 'single') { print(t('app.pm.one_view')); return false; }
    if (!panel) buildPanel();
    const f = file || await chooseFile();
    if (!f) return false;
    let loaded;
    try { loaded = await loadPictureFile(f); } catch (e) { print(t(e && e.code && String(e.code).startsWith('refpic.') ? e.code : 'refpic.err.failed', { error: String(e?.message || e) })); return false; }
    const img = await loadImg(loaded.data);
    pic = { ...loaded, img, name: (f.name || '').replace(/\.[^.]+$/, '') || t('app.pm.photo') };
    marks = defaults(); opacity = 1; editing = -1;
    open();
    return true;
  }
  function open() {
    mode = 'edit';
    panel.hidden = false; svg.hidden = false;
    for (const a of ['x', 'y', 'z']) out.use[a].checked = !!marks.use[a]; out.lens.value = marks.lens.kind; out.lensV.value = String(marks.lens.v); out.lensV.hidden = marks.lens.kind === 'auto';
    out.sc.checked = !!marks.scale; out.scBox.hidden = !marks.scale; if (marks.scale) { out.scAxis.value = marks.scale.axis; }
    out.op.value = String(Math.round(opacity * 100));
    setBackdrop(); placeBox(); update();
    print(t('app.pm.on'));
  }
  function close() {
    mode = 'off'; sol = null; matchCam = null;
    if (panel) panel.hidden = true;
    if (svg) { svg.replaceChildren(); svg.hidden = true; }
    clearBackdrop(); unplaceBox();
    view.invalidate();
  }
  function cancel() { if (mode === 'off') return; close(); print(t('app.pm.cancelled')); }
  function done() {
    if (!sol || !sol.ok) { print(t('app.pm.cannot') + ' ' + (sol ? errWords(sol) : '')); return; }
    const photo = { data: pic.data, iw: pic.iw, ih: pic.ih, opacity, match: JSON.parse(JSON.stringify(marks)) };
    const name = t('app.pm.scene', { name: pic.name });
    const s = cleanScene({ name, cam: cam.toJSON(), style: view.style, vis: model.captureVis(), photo });
    if (!s) { print(t('app.pm.cannot')); return; }
    if (editing >= 0 && model.scenes[editing]) {
      const i = editing, old = model.scenes[i];
      model.change(t('app.pm.undo'), (m) => { m.scenes = m.scenes.map((x, k) => (k === i ? { ...s, name: old.name } : x)); }, []);
      ST.sceneIndex = i;
    } else {
      model.change(t('app.pm.undo'), (m) => { m.scenes = [...m.scenes, s]; }, []);
      ST.sceneIndex = model.scenes.length - 1;
    }
    mode = 'shown'; matchCam = camKey(cam.toJSON());
    if (panel) panel.hidden = true;
    svg.replaceChildren();
    placeBox();
    renderScenes?.();
    print(t('app.pm.saved', { name: s.name }));
  }

  /** Bring a saved photo scene back: backdrop and the view's box (the camera is set by the scene). */
  function show(s) {
    if (!s || !s.photo) return hide();
    if (!panel) buildPanel();
    if (viewports && viewports.layout !== 'single') return;
    loadImg(s.photo.data).then((img) => {
      pic = { data: s.photo.data, iw: s.photo.iw, ih: s.photo.ih, img, name: s.name };
      opacity = s.photo.opacity ?? 1;
      marks = fixMarks(s.photo.match);
      mode = 'shown'; editing = -1; panel.hidden = true; svg.hidden = false;
      setBackdrop(); placeBox();
      matchCam = camKey(cam.toJSON());
    }).catch(() => { /* a broken picture: the scene shows its camera only */ });
  }
  function hide() { if (mode !== 'off') close(); }
  function edit(i) {
    const s = model.scenes[i];
    if (!s || !s.photo) return;
    if (viewports && viewports.layout !== 'single') { print(t('app.pm.one_view')); return; }
    if (!panel) buildPanel();
    return loadImg(s.photo.data).then((img) => {
      pic = { data: s.photo.data, iw: s.photo.iw, ih: s.photo.ih, img, name: s.name.replace(/^[^:]*:\s*/, '') };
      opacity = s.photo.opacity ?? 1;
      marks = fixMarks(s.photo.match);
      editing = i; open();
    });
  }

  // any change of the camera (orbit, pan, zoom, a view button, another file) leaves the match: the backdrop goes
  const draw0 = view.draw.bind(view);
  view.draw = function () {
    if (mode !== 'off' && matchCam && !same(camKey(cam.toJSON()), matchCam)) {
      const wasEdit = mode === 'edit';
      close();
      print(t(wasEdit ? 'app.pm.left_edit' : 'app.pm.left'));
    }
    return draw0();
  };
  new ResizeObserver(() => { if (mode !== 'off') placeBox(); }).observe(stage);
  // the photo never goes into another file
  const api = { start, edit, show, hide, done, cancel, state: () => ({ mode, sol, marks, pic: pic && { iw: pic.iw, ih: pic.ih }, opacity, editing }) };
  void formatLength; void focal35FromFov;
  return api;
}
