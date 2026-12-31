/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-menu-ui.js: modelcraft.js's 16 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountViewMenu(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { readTemplate } from './model-info.js';
import * as i18n from "./i18n.js";
import { sunPosition } from './sun.js';
import { cleanScene } from './model.js';
import { createSpin } from './view-floor-mc.js';   // 0.13 ORS4.33
import { drawFrame, frameRect } from './render-frame-mc.js';   // 0.13 ORS4.44: the render frame guide
import { sizeFor, cleanSettings } from './render/looks.js';

export function mountViewMenu(ctx) {
  const { ST, $, ui, model, cam, allShown, MC_UNITS, host, view, viewports, print, afterHistory, syncSectionMenu, closeMenus, renderScenes, root, tools, settings } = ctx;

  // ---- views ----
  root.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    closeMenus();
    cam.standard(b.dataset.view, allShown() || { min: [-5, -5, 0], max: [5, 5, 3] });
    view.invalidate();
    print(ctx.t('app.view.done', { view: b.textContent }));
  }));
  const perspBtn = $('[data-persp]');
  perspBtn.addEventListener('click', () => {
    cam.persp = !cam.persp;
    perspBtn.setAttribute('aria-checked', String(cam.persp));
    print(cam.persp ? ctx.t('app.persp.on') : ctx.t('app.persp.off'));
    if (!cam.persp && view.stereo?.on) { view.stereo.on = false; syncStereo?.(); print(ctx.t('app.view.stereo.paused')); }   // 0.13 MW.44: no depth to show in a parallel view
    view.invalidate();
  });
  // 0.13 MW.44: Red and cyan 3D. How you look at the model (kept for this session, not in the file); it needs the perspective view.
  const stBtn = $('[data-stereo]'), stBox = $('[data-stereo-opts]'), stStr = $('[data-stereo-strength]'), stDep = $('[data-stereo-depth]'), stTone = $('[data-stereo-tone]');
  view.stereo ||= { on: false, strength: 1, depth: 1, tone: 'grey' };
  const syncStereo = () => {
    stBtn?.setAttribute('aria-checked', String(!!view.stereo.on));
    if (stBox) stBox.hidden = !view.stereo.on;
    $('[data-stereo-strength-out]').textContent = Math.round(view.stereo.strength * 100) + '%';
    $('[data-stereo-depth-out]').textContent = Math.round(view.stereo.depth * 100) + '%';
  };
  const setStereo = (on) => {
    if (on && !cam.persp) { print(ctx.t('app.view.stereo.needs_persp')); return; }
    view.stereo.on = !!on; syncStereo(); print(ctx.t(on ? 'app.view.stereo.on' : 'app.view.stereo.off')); view.invalidate();
  };
  stBtn?.addEventListener('click', () => setStereo(!view.stereo.on));
  stStr?.addEventListener('input', () => { view.stereo.strength = Number(stStr.value) / 100; syncStereo(); view.invalidate(); });
  stDep?.addEventListener('input', () => { view.stereo.depth = Number(stDep.value) / 100; syncStereo(); view.invalidate(); });
  stTone?.addEventListener('change', () => { view.stereo.tone = stTone.value === 'colour' ? 'colour' : 'grey'; view.invalidate(); });
  syncStereo();
  const views4Btn = $('[data-views4]');
  views4Btn?.addEventListener('click', () => { closeMenus(); const now = viewports.toggle(); views4Btn.setAttribute('aria-checked', String(now === 'four')); print(ctx.t(now === 'four' ? 'app.views4.on' : 'app.views4.off')); });
  const presentBtn = $('[data-present]');
  function setPresentation(on) {
    ST.presentation = !!on;
    presentBtn.setAttribute('aria-checked', String(ST.presentation));
    root.classList.toggle('is-presenting', ST.presentation);
    print(ST.presentation ? ctx.t('app.present.on') : ctx.t('app.present.off'));
    view.invalidate();
  }
  presentBtn.addEventListener('click', () => { closeMenus(); setPresentation(!ST.presentation); });
  // 0.16 MW.1285: Preview. Only the view, its grid and cube, and the running tool's options. How you look, kept for this page only.
  const previewBtn = $('[data-preview]');
  // the running tool's name on the root: modelcraft.css picks which options float over the view while Preview is on
  window.addEventListener('cc-mc-tool', (e) => { root.dataset.pvTool = e.detail; });
  function setPreview(on) {
    ST.preview = !!on;
    previewBtn?.setAttribute('aria-checked', String(ST.preview));
    root.dataset.pvTool = tools.name;
    root.classList.toggle('is-preview', ST.preview);
    print(ST.preview ? ctx.t('app.preview.on') : ctx.t('app.preview.off'));
    view.resize();
  }
  previewBtn?.addEventListener('click', () => { closeMenus(); setPreview(!ST.preview); ui.over.focus({ preventScroll: true }); });
  $('[data-preview-exit]')?.addEventListener('click', () => { setPreview(false); ui.over.focus({ preventScroll: true }); });
  // section planes and cuts on or off (0.4 M7): kept in the file, one undo step each
  const secPlanesBtn = $('[data-sec-planes]'), secCutsBtn = $('[data-sec-cuts]');

  function setSectionView(key, on) {
    model.change(ctx.t(on ? 'app.undo.sec_show' : 'app.undo.sec_hide'), (m) => { m.sectionView[key] = on; }, []);
    if (key === 'planes' && !on) host.setSel(host.sel.filter((s) => s.t !== 's'));
    print(ctx.t('app.sec.' + key + (on ? '.on' : '.off')));
    syncSectionMenu(); afterHistory();
  }
  secPlanesBtn.addEventListener('click', () => { closeMenus(); setSectionView('planes', !model.sectionView.planes); });
  secCutsBtn.addEventListener('click', () => { closeMenus(); setSectionView('cuts', !model.sectionView.cuts); });
  // 0.7.1 MC-KEYS-COMMANDS: X-ray (the Faces style, back to the one you had), Hide rest of model (while a group or component
  // is open, only it is drawn) and Hidden objects (hidden groups and components drawn faded; still not picked or exported).
  // The last two are how you look at the model now, not part of the file (like the presentation view).
  const xrayBtn = $('[data-xray]'), restBtn = $('[data-hide-rest]'), hiddenBtn = $('[data-show-hidden]');
  ST.faceModeBefore = 'shaded';
  function syncViewMenu() {   // looked up each time: styleToUi may run before this part of the setup
    root.querySelector('[data-xray]')?.setAttribute('aria-checked', String(view.style.mode === 'xray'));
    root.querySelector('[data-hide-rest]')?.setAttribute('aria-checked', String(ST.hideRest));
    root.querySelector('[data-show-hidden]')?.setAttribute('aria-checked', String(ST.showHidden));
    root.querySelector('[data-soft-dashed]')?.setAttribute('aria-checked', String(!!ST.softDashed));
    root.querySelector('[data-pinned-sizes]')?.setAttribute('aria-checked', String(ST.pinsOn !== false));
    root.querySelector('[data-pivot-marks]')?.setAttribute('aria-checked', String(ST.pivotMarks !== false));
    root.querySelector('[data-height-pane]')?.setAttribute('aria-checked', String(!!ST.heightPane));
  }
  function toggleXray() {
    const on = view.style.mode !== 'xray';
    if (on) ST.faceModeBefore = view.style.mode;
    ui.mode.value = on ? 'xray' : (ST.faceModeBefore === 'xray' ? 'shaded' : ST.faceModeBefore);
    ui.mode.dispatchEvent(new Event('change'));   // the Style panel's own path (and its X-ray message)
    if (!on) print(ctx.t('app.view.xray.off'));
  }
  xrayBtn?.addEventListener('click', () => { closeMenus(); toggleXray(); });
  restBtn?.addEventListener('click', () => { closeMenus(); ST.hideRest = !ST.hideRest; syncViewMenu(); print(ctx.t(ST.hideRest ? 'app.view.rest.on' : 'app.view.rest.off')); view.invalidate(); });
  hiddenBtn?.addEventListener('click', () => { closeMenus(); ST.showHidden = !ST.showHidden; syncViewMenu(); print(ctx.t(ST.showHidden ? 'app.view.hidden.on' : 'app.view.hidden.off')); view.invalidate(); });
  // 0.14 MW.237: soft and hidden edges drawn dashed and open to a click (kept for the session, not in the file)
  $('[data-soft-dashed]')?.addEventListener('click', () => { closeMenus(); ST.softDashed = !ST.softDashed; syncViewMenu(); print(ctx.t(ST.softDashed ? 'app.view.softdash.on' : 'app.view.softdash.off')); view.invalidate(); });
  // 0.14 MW.466: pinned sizes drawn in the view (on by default; how you look at the model, kept for this session; pictures and prints of the view follow it)
  $('[data-pinned-sizes]')?.addEventListener('click', () => { closeMenus(); ST.pinsOn = ST.pinsOn === false; syncViewMenu(); print(ctx.t(ST.pinsOn ? 'app.view.pins.on' : 'app.view.pins.off')); view.invalidate(); });
  // the faint crosses at turning points that were set (on by default; how you look at the model, kept for this session)
  $('[data-pivot-marks]')?.addEventListener('click', () => { closeMenus(); ST.pivotMarks = ST.pivotMarks === false; syncViewMenu(); print(ctx.t(ST.pivotMarks ? 'app.view.pivotmarks.on' : 'app.view.pivotmarks.off')); view.invalidate(); });
  // the see-through pane at the height a lifted object catches (off at first; kept on this computer: how you look, not the file)
  try { if (ST.heightPane === undefined && localStorage.getItem('modelcraft.heightPane') === '1') ST.heightPane = true; } catch { /* private window */ }
  syncViewMenu();
  $('[data-height-pane]')?.addEventListener('click', () => { closeMenus(); ST.heightPane = !ST.heightPane; try { localStorage.setItem('modelcraft.heightPane', ST.heightPane ? '1' : '0'); } catch { /* fine */ } syncViewMenu(); print(ctx.t(ST.heightPane ? 'app.view.heightpane.on' : 'app.view.heightpane.off')); view.invalidate(); });
  ui.mode.addEventListener('change', () => queueMicrotask(syncViewMenu));   // after the Style panel's own handler set view.style

  // 0.13 ORS4.33: the floor grid, the axes switch and the turntable. How you look at the model, not part of the file (like Hidden objects).
  const gridBtn = $('[data-floor-grid]'), axesBtn = $('[data-hide-axes]'), spinBtn = $('[data-spin]');
  const gridCorner = $('[data-grid-btn]');   // FX.1194: the same switch, always in view; it changes the open model's view (how you look, not the file)
  // A new model (New, and the page when it opens) starts as Settings › ModelCraft › New models says: on unless turned off.
  ST.floorGrid = settings.newGrid !== false;
  window.addEventListener('cc-doc-new', () => { ST.floorGrid = settings.newGrid !== false; syncFloor(); redraw(); });
  const syncFloor = () => {
    gridBtn?.setAttribute('aria-checked', String(!!ST.floorGrid));
    gridCorner?.setAttribute('aria-pressed', String(!!ST.floorGrid));
    axesBtn?.setAttribute('aria-checked', String(!ST.hideAxes));
    spinBtn?.setAttribute('aria-checked', String(!!ST.spin?.on));
  };
  const redraw = () => { view.builtFor = null; view.invalidate(); };
  const flipGrid = () => { ST.floorGrid = !ST.floorGrid; syncFloor(); redraw(); print(ST.floorGrid ? ctx.t('app.view.grid.on') : ctx.t('app.view.grid.off')); };
  gridCorner?.addEventListener('click', flipGrid);
  syncFloor();
  gridBtn?.addEventListener('click', () => { closeMenus(); flipGrid(); });
  axesBtn?.addEventListener('click', () => { closeMenus(); ST.hideAxes = !ST.hideAxes; syncFloor(); redraw(); print(ST.hideAxes ? ctx.t('app.view.axes.off') : ctx.t('app.view.axes.on')); });
  ST.spin = createSpin({ cam, onFrame: () => { view.invalidate(); try { viewports.fitOthers?.(); } catch { /* four views follow the active one only */ } syncFloor(); } });
  // the first touch of the view or key ends the turn (a person who grabs the model wants it where it is)
  const stopSpin = () => { if (ST.spin.stop()) { syncFloor(); print(ctx.t('app.view.spin.off')); } };
  window.addEventListener('pointerdown', (e) => { if (ST.spin.on && ui.stage.contains(e.target)) stopSpin(); }, true);   // on window: the view's own handlers may swallow the event first
  document.addEventListener('keydown', (e) => { if (ST.spin.on && !e.repeat && e.key !== 'Shift' && e.key !== 'Control' && e.key !== 'Alt') stopSpin(); }, true);
  spinBtn?.addEventListener('click', () => { closeMenus(); const on = ST.spin.toggle(); syncFloor(); print(on ? ctx.t('app.view.spin.on') : ctx.t('app.view.spin.off')); });
  // 0.13 ORS4.44: the render frame guide: a frame in the view with what the picture will contain (the Render dialog's size)
  const frameBtn = $('[data-render-frame]');
  const frameAspect = () => { const W = ui.gl.clientWidth || 1, H = ui.gl.clientHeight || 1, z = sizeFor(cleanSettings(ST.renderSettings || {}), W, H); return { W, H, aspect: z.w / z.h, z }; };
  const syncFrame = () => frameBtn?.setAttribute('aria-checked', String(!!ST.renderFrame));
  frameBtn?.addEventListener('click', () => {
    closeMenus(); ST.renderFrame = !ST.renderFrame;
    if (ST.renderFrame && !ST.renderFrameHooked) {
      ST.renderFrameHooked = true;
      const prev = view.drawExtra;
      view.drawExtra = (g, project, c) => {
        prev?.(g, project, c);
        if (!ST.renderFrame) return;
        const { W, H, aspect, z } = frameAspect();
        ST.renderFrameShown = drawFrame(g, W, H, aspect, c, ctx.t('app.view.frame.label', { w: z.w, h: z.h }));
      };
    }
    syncFrame(); view.invalidate();
    if (!ST.renderFrame) { print(ctx.t('app.view.frame.off')); return; }
    const { W, H, aspect } = frameAspect(), r = frameRect(W, H, aspect);
    print(ctx.t(r.wider ? 'app.view.frame.wider' : 'app.view.frame.on'));
  });
  syncFrame();
  syncFloor();

  document.addEventListener('click', (e) => { for (const d of root.querySelectorAll('details.mc-menu[open]')) if (!d.contains(e.target)) d.open = false; });

  // ---- style ----
  /** A new model's display and location: Preferences › New models (0.7.1 71.13), else the built-in start. */
  function startStyle() {
    const tpl = readTemplate(MC_UNITS);
    view.style = { ...view.style, mode: 'shaded', edges: true, shadows: false, ...(tpl?.style || {}), ...(tpl?.sun ? { sun: { ...view.style.sun, ...tpl.sun } } : {}) };
  }
  function styleToUi() {
    const st = view.style;
    ui.mode.value = st.mode; ui.edges.checked = st.edges; ui.shadows.checked = st.shadows;
    syncViewMenu();   // 0.7.1: Views › X-ray follows a scene's style
    ui.sun.disabled = !st.shadows;
    qualityToUi();
    ui.sunMonth.value = String(st.sun.month); ui.sunDay.value = String(st.sun.day); ui.sunHour.value = String(st.sun.hour);
    ui.sunLat.value = String(st.sun.lat); ui.sunLon.value = String(st.sun.lon); ui.sunTz.value = String(st.sun.tz);
    sunText();
  }
  // The Realistic style's quality: how long the resting view is refined. About this computer, so kept here and not in the file.
  const QUALITIES = ['low', 'medium', 'high', 'extreme'];
  let quality = 'low';
  try { const q = localStorage.getItem('modelcraft.renderQuality'); if (QUALITIES.includes(q)) quality = q; } catch { /* private window */ }
  view.real?.setQuality(quality);
  function qualityToUi() {
    ui.quality.value = String(QUALITIES.indexOf(quality));
    ui.quality.disabled = view.style.mode !== 'realistic' || !view.real;
    ui.qualityOut.textContent = ctx.t('ui.style.quality.' + quality);
    ui.quality.setAttribute('aria-valuetext', ui.qualityOut.textContent);
  }
  ui.quality.addEventListener('input', () => {
    quality = QUALITIES[+ui.quality.value] || 'low';
    try { localStorage.setItem('modelcraft.renderQuality', quality); } catch { /* private window */ }
    view.real?.setQuality(quality);
    qualityToUi();
    view.invalidate();
  });
  function sunText() {
    const st = view.style.sun, h = Math.floor(st.hour), mi = Math.round((st.hour - h) * 60);
    // the time in the page's language (12 or 24 hours as that language writes it)
    try { ui.sunHourOut.textContent = new Intl.DateTimeFormat(i18n.locale() === 'en-XA' ? 'en' : i18n.locale(), { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, h, mi)); }
    catch { ui.sunHourOut.textContent = `${h}:${String(mi).padStart(2, '0')}`; }
    const s = sunPosition(st);
    ui.sunInfo.textContent = s.up ? ctx.t('app.sun.info', { alt: s.altitude.toFixed(0), az: s.azimuth.toFixed(0) }) : ctx.t('app.sun.down');
  }
  function uiToStyle() {
    const n = (x, lo, hi, d) => { const v = parseFloat(x); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
    const st = view.style;
    view.style = {
      mode: ui.mode.value, edges: ui.edges.checked, shadows: ui.shadows.checked,
      sun: {
        month: n(ui.sunMonth.value, 1, 12, st.sun.month) | 0, day: n(ui.sunDay.value, 1, 31, st.sun.day) | 0, hour: n(ui.sunHour.value, 0, 23.99, st.sun.hour),
        lat: n(ui.sunLat.value, -90, 90, st.sun.lat), lon: n(ui.sunLon.value, -180, 180, st.sun.lon), tz: n(ui.sunTz.value, -14, 14, st.sun.tz),
      },
    };
    ui.sun.disabled = !view.style.shadows;
    qualityToUi();
    sunText();
    view.invalidate();
  }
  for (const c of [ui.mode, ui.edges, ui.shadows, ui.sunMonth, ui.sunDay, ui.sunHour, ui.sunLat, ui.sunLon, ui.sunTz]) {
    c.addEventListener('input', uiToStyle);
    c.addEventListener('change', uiToStyle);
  }
  // 0.7.1 FIX-071-XRAY: Faces picked with the mouse hands the keys back to the view. Left focused, the select took the
  // next arrow key or "x" (orbiting by keys stepped Wire → X-ray, "x" jumped to it) and the model went see-through.
  // A keyboard user arrowing through the list keeps the focus. Turning X-ray on says how to turn it off.
  ST.modeByPointer = false;
  ui.mode.addEventListener('pointerdown', () => { ST.modeByPointer = true; });
  ui.mode.addEventListener('keydown', () => { ST.modeByPointer = false; });
  ui.mode.addEventListener('change', () => {
    if (ui.mode.value === 'xray') print(ctx.t('app.style.xray_on'));
    if (ST.modeByPointer) { ST.modeByPointer = false; ui.over.focus({ preventScroll: true }); }
  });
  if (readTemplate(MC_UNITS)) startStyle();   // 0.7.1 71.13: Preferences › New models
  styleToUi();

  // ---- scenes ----
  $('[data-scene-add]').addEventListener('click', () => {
    const name = ctx.t('app.scene.default', { n: model.scenes.length + 1 });
    const s = cleanScene({ name, cam: cam.toJSON(), style: view.style, vis: model.captureVis() });
    ST.scenePics?.take(s);   // 0.14 MW.267
    model.change(ctx.t('ui.scenes.add'), (m) => { m.scenes = [...m.scenes, s]; }, []);
    ST.sceneIndex = model.scenes.length - 1;
    renderScenes();
    // 2026-11-09: with Auto-focus panel on, the Scenes section may be folded: adding a scene opens it so the new row (its Update / Lock / Rename buttons) is seen.
    try { const af = window.ccAutoFocus && window.ccAutoFocus.get('auto-modelcraft-right'); if (af) af.reveal('scenes', true); } catch { /* the fold is a convenience */ }
    print(ctx.t('app.scene.saved', { name }));
  });
  $('[data-scene-prev]').addEventListener('click', () => ctx.stepScene(-1));
  $('[data-scene-next]').addEventListener('click', () => ctx.stepScene(1));

  return { perspBtn, setPresentation, setPreview, secPlanesBtn, secCutsBtn, startStyle, styleToUi };
}
