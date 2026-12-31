/* SPDX-License-Identifier: Apache-2.0 */
/**
 * modelcraft.js — the ModelCraft page: wires ui.inc to the model (model.js), the tools (tools.js),
 * the camera (camera.js) and the three.js view (view3d.js). Files open and save on this computer
 * (io.js does the formats); nothing is uploaded.
 *
 * Mouse: the active tool gets the left button; middle-drag orbits, Shift + middle-drag or
 * right-drag pans (Shift pressed or let go during the drag switches), the wheel zooms at the cursor. Orbit turns about
 * the point under the cursor and pan keeps it under the cursor (0.7.1; settings orbitAt, orbitSpeed, panSpeed). Touch: one finger uses the tool, two fingers
 * pan and pinch-zoom, three orbit (settings.touch2 swaps them), hold still then drag = orbit. Keys: tool letters (L R C N P M Q S E T D O H Z, Space), numbers and units go
 * to the value box (Enter applies), arrows lock red/green/blue while drawing (orbit otherwise,
 * Shift pans), Esc, Delete, G make component / Shift+G make group, Ctrl+Z/Y/S/O/A, Page Up/Down for scenes, Shift+Z extents.
 * Edit group (Undo, Redo, Copy, Paste, More ▾ with cut, paste in place, duplicate, delete, select all/none, key style) and a
 * status-bar key-style select. Clipboard (both styles): Ctrl+C / Ctrl+X / Ctrl+V (the copy follows the cursor) / Ctrl+Shift+V (in place) / Ctrl+D
 * (duplicate and move). The clipboard is kept in memory and in localStorage "modelcraft.clipboard" (another tab can paste).
 *
 * Settings › ModelCraft (settings.inc; localStorage "modelcraft.settings"):
 *   keys     'sketchup' (above) | 'blender': W select, L line, B rectangle, C circle, N polygon, E push/pull, T tape, D dimension;
 *            G / R / S move / rotate / scale the selection at once from the cursor (X/Y/Z lock an axis, click or
 *            Enter puts it down, Esc or right-click cancels, typed values work), Shift+D duplicate, X/Delete
 *            delete, A select all, Alt+A none, Tab opens/closes the selected group, Ctrl+G group,
 *            Ctrl+Shift+G component, numpad 1/3/7 (Ctrl: opposite) views, 5 perspective, . frame the selection,
 *            Home extents; Ctrl + middle-drag zooms; Alt + drag orbits, Alt+Shift + drag pans (no middle button).
 *   scroll   'auto' | 'mouse' | 'trackpad': a trackpad's two-finger swipe orbits (Shift pans); a pinch (ctrlKey
 *            wheel) always zooms. 'auto' treats sideways or fractional scrolling as a trackpad.
 *   snap     tools.snapping (also the status bar's Snap button; Shift+Tab in Blender style)
 *   touch2   'pan' (default: two fingers pan + pinch, three orbit) | 'orbit' (two fingers orbit + pinch, three pan)
 *   collide  tools.collide (also the Collide button): Move and Push/pull stop where solids touch (collide.js)
 *   corner   'cube' (default; the view cube top right, viewcube.js + viewcube-camera.js) | 'axes' (X/Y/Z triad bottom left) | 'none'
 *   orbitSel false (default) | true: with a selection every orbit turns about the middle of its box (0.14 MW.467)
 *   orbitStyle 'upright' (default) | 'free' | 'vertical': how a drag turns the view (MW.1782)
 *   orbitAt  'cursor' (default: orbit turns about the model point under the cursor, the view centre when there is none) | 'centre'
 *   orbitSpeed, panSpeed  0.25–3 (default 1): cam.orbitSpeed / cam.panSpeed for every orbit and pan (mouse, trackpad, touch, keys)
 *   stepMm   false (default: a STEP file is in the model's unit, step-unit.js) | true: every STEP export is in millimeters (MW.1740)
 * `window.modelcraft` = {model, cam, tools, view, host, ui, settings, clip()} for tests and the console.
 */
import { safe3d } from './safe3d.js';   // MW.1278: safe graphics
import { showChip, offerButton, settingsSwitch, logOn, watchLoss, logLine, watchLightOffer, rendererName } from './safe-gfx.js';
import { LOW_RE } from './compute/probe.js';   // MW.1785: what counts as a modest graphics chip
import { ownedOf } from './openings.js';   // 0.16: openings cut by components
import { createViewports } from './viewports-mc.js';
import { cleanBelow } from './view-floor-mc.js';   // MW.1551
import { createSplitViews } from './split-modelcraft.js';   // 0.17 ORS4.33
import { mountFloatViews } from './float-view-mc.js';   // 0.14 MW.156
import { mountVariables } from './variables-ui.js';   // 0.14 MW.274
import { popout } from '/assets/js/app-workspace-popout.js';   // 0.14 MW.156: the shared pop-up window
import { Model, connected, eraseSel, unhideAll, hiddenCount, isStacked } from './model.js';
import { Camera, VIEWS } from './camera.js';
import { sceneOf, warmScene, setDimTextSize } from './infer.js';
import { Tools, TOOL_NAMES } from './tools.js';
import { wholeShape, wholeType, wholeLine } from './shapes-shelf-resize.js';   // 0.16 MW.1265: studded bricks
import { View3D } from './view3d.js';
import { cleanAllLights } from './view-lights.js';   // MW.1729: Settings › 3D look › Light sources
import { mountViewLights, LIGHT_WORDS } from './view-lights-ui.js';
import './viewimage.js';
import './section-box-tool.js';   // 0.14 MW.317: registers the Section box tool
import { formatLength, parseLength, formatVolume, localeUnits, UNIT_LABELS, setLengthPrecision } from './units.js';
import { defaultUnit } from './unit-prefs.js';   // 0.7 UNITS: Settings › General › Units
import { warmWriters } from './io-parts.js';   // PERF.51: the readers and writers of other programs' files (io.js, io/) load when first needed
import { installSceneHost } from './plc-scene-mc.js';   // 0.8 XE.13: the soft PLC's 3D scene binding (Engines panel)
import { mountUndoHook } from './undo-hook.js';   // 0.8 EG.77: tells Studio each finished step
import { dynamicSummary } from './dwg-dynamic.js';   // 0.5 DB.11 (a byte-identical copy of BimCraft's)
import './sun.js';
import { ident } from './vec.js';
import { shownBox } from './shown-box.js';
import { el } from './ui-util.js';
import { useSetting as useDecimalComma, mount as mountDecimalComma, active as decimalCommaActive, says as sayDecimalList, useSelectOnEntry as useDecimalSelect } from './decimal-comma.js';   // MW.1746
import { mountViewCube, mountAxisIcon } from './viewcube.js';
import * as i18n from "./i18n.js";
import { okStep } from './fine-turn.js';   // MW.1692
import { mountHostSettings } from './settings-file.js';   // MW.1685
import { heldClass } from './class-link.js';   // MW.1350: ?class=beginner; MW.1685: or the host file
import { startClassWindow } from './class-window.js';
import { cameraCubeOptions } from './viewcube-camera.js';
import { getHost } from "./host.js";
import { installAgents } from './agents.js';
import { mountKinds } from './component-kinds-mc.js';
import { mountHatches } from './addon-hatches-mc.js';   // 0.16 MW.1103
import { installAddonTools } from './addon-tools-mc.js';   // MW.599: assistant tools from add-ons (api.tools), behind the person's grant
import { cleanSay } from './scene-say.js';
import { Autosave } from "./app-autosave.js";
import { modelJournal, recoverModelText } from "./autosave-journal.js";   // 0.10 PERF.24: autosave that writes what changed
import './file-text.js';
import './ids-mc.js';   // 0.11 DC.27: each session's ids from its own block   // 0.10 PERF.38: the file text (and the exports) in the page's worker pool
import { handoffParam, takeHandoff } from './handoff.js';
import './render/materials.js';
import './decals-mc.js';   // 0.7 MT.6   // 0.5 RC.7: the material library
import './render/three-mats.js';
import './timeline.js';   // 0.6 LC.10: the animation timeline (render/anim.js)
import './xr-mc.js';   // 0.6 LC.19: review in a headset (xr/), the Issues list
import './input-mouse.js';
import { wheelFactor, action3d } from './input-mouse.js';   // 0.14 MW.156: the floating views turn and zoom as the main view does
import { mountMachineCard, benchParam, openBench } from './compute-mc.js';   // 0.7 CU.1: Settings › Rendering › Your machine; CU.8: ?bench=render
import { guideFacts } from './firstmodel.js';   // 0.6 LC.21: the guided first model   // 0.5 IP.3: the menu style's buttons and wheel (input-modelcraft.js)
import { getWorkspace, MODEL_GROUPS } from './workspaces.js';   // 0.7: Model · Mesh · …
import './mesh/edit-tool.js';   // 0.7 MD.2: the meshedit tool (registers itself into tools.js)
import './ws-mesh.js';   // 0.7 MD.2: the Mesh workspace (registers itself)
import './ws-uv.js';   // 0.7 MD.5: the UV workspace (registers itself)
import './mesh/curve-tool.js';   // 0.7 MD.6: the curve edit tool (registers itself)
import { softHost, startSoft, softSection, softToMesh } from './soft/soft-mc.js';   // soft shapes (registers the softedit tool)
import { cleanFur } from './grow/fur.js';
import { furHost, furSection } from './grow/fur-mc.js';   // fur and hair on a mesh
import { growHost, growSection } from './grow/grow-mc.js';   // Grow: plants and blades from a seed
import './mesh/sculpt-tool.js';   // 0.7 MD.7: the sculpt tool (registers itself)
import './ws-sculpt.js';   // 0.7 MD.7: the Sculpt workspace (registers itself)
import './loopcut-tool.js';   // DC.118: the Loop cut tool of the push/pull modeler (registers itself)
import './face-angle-tool.js';   // 0.14 MW.505: the Set face angle tool (registers itself)
import './round-corner-tool.js';   // MW.1533: Round corner (registers itself)
import './freehand-tool.js';   // 0.14 MW.347: the Freehand tool (registers itself)
import { exactArrowOf } from './shapes-shelf-exact.js';
import { makeExactBody } from './shapes-shelf-exact-ui.js';   // 0.16 MW.1739: an arrow of the shelf as an exact body in Surfaces
import { mountShapeHandles } from './shapes-shelf-handles.js';   // 0.15 MW.608: size handles on a placed shelf shape
import './shapes-shelf-tool.js';   // 0.14 MW.445: the Shapes shelf panel and tool (registers itself)
import { materials as fileMaterials, attachShading, makeMaterialFromPhoto } from './ws-shading.js';   // 0.7 MT.1: the Shading workspace (registers itself) and the file's node materials
import { toMesh as curveToMesh } from './ws-curve.js';   // 0.7 MD.6: the Curve workspace (registers itself)
import './ws-render.js';   // 0.7 RN.11: the Render workspace (registers itself)
import './ws-sheets-entry.js';   // 0.16: the Sheets workspace (registers itself; its code loads when it is first opened)
import { DocData } from './doc-data.js';
import { mountModelShell } from './shell-mount.js';   // 0.8 round 3: the shell's seven modules (calc, reasons, totals, lessons, Suggest, activity, Ask)
import './problems-modelcraft.js';   // 0.8 P.6: the print check as shared Problems
import { readTemplate, writeTemplate, templateOf } from './model-info.js';   // 0.7.1 71.13: Model info (file `info`) + Preferences › New models
import './site-context.js';   // 0.8 EG.63: the site kept in the file
import { curvePanel } from './mesh/curve-panel.js';
import { ModEval, cleanMods, cleanLattice, cleanCurve, cleanSoft, cleanGrow, VIEW_FACES } from './mesh/mod-eval.js';   // 0.7 MD.3: what a mesh with modifiers shows
import { modPanel } from './mesh/mod-panel.js';
import { cleanGroup, copyArray, canModify as canArray, modifierDef } from './group-mods.js';   // 0.8 GH.2: the stack on a group or component
import { exactDef } from './curves/round.js';
import { useExactSolids } from './model-report.js';
import { setMeshHooks, meshDef } from './model.js';
import { markBaked } from './surfaces-bake-mc.js';   // MW.1742
import './mesh.js';
import './textin.js';
import { mountInfo } from './info-ui.js';
import { mountImport } from './import-ui.js';
import { mountFileOpen } from './file-open-ui.js';
import { mountGuide } from './guide-ui.js';
import { mountPrintCheck } from './print-check-ui.js';
import { mountExport } from './export-ui.js';
import { mountFileSave } from './file-save-ui.js';
import { mountTree } from './tree-ui.js';
import { mountScenes } from './scenes-ui.js';
import { mountScenePictures, SCENE_VIEWS } from './scene-pictures-mc.js';
import { mountViewMenu } from './view-menu-ui.js';
import { mountSpeedMeter } from './speed-meter-ui.js';   // 0.13 MW.117
import { createViewLod } from './view-lod-mc.js';   // MW.716: levels of detail for heavy objects
import { mountActions } from './actions-ui.js';
import { mountContextMenu } from './context-menu-ui.js';
import { mountMeshParts } from './mesh-parts-mc.js';   // 0.15: Separate / Combine meshes
import { mountGroupBool } from './group-bool-ui.js';   // 0.14 MW.514: Boolean on a group (group-bool.js)
import { mountPointer } from './pointer-ui.js';
import { createSelFilter, mountSelFilter } from './selection-filter.js';   // 0.13 MW.10: the selection filter (shared with PartCraft)
import { mountObjectSets } from './object-sets-ui.js';   // 0.14 MW.379
import { mountAttachments } from './attachments-ui.js';   // 0.15 MW.691
import { mountCursor } from './cursor-mc.js';
import { qualityControls, cleanChoice } from './acis/ui.js';   // MW.88: how finely curved faces of other programs' solids are drawn
import { installTouchCrosshair } from './touch-crosshair-ui.js';
import { mountPaintLights } from './paint-lights-ui.js';
import { keeper as keepCopy } from './render/keep-copy.js';   // 0.14 MW.362: the kept copy for another rendering program
import { bootNumpad } from './numpad-boot.js';   // the number pad for touch and pen
import { mountRestore } from './restore-mc.js';   // 0.13 ORS4.35: restore points, revert to saved, repeat last command
import { stepUnitPref } from './step-unit.js';   // MW.1740: STEP files in the model's unit
/** 0.14 CVT.3: a picker's file types plus the kinds of file add-ons open (api.files.importer): resin slice files and the like. */
function withAddonTypes(base) {
  const ext = [...new Set((window.ccAddons?.importers?.() || []).flatMap((i) => i.extensions || []))];
  return ext.length ? [...base, { description: 'Add-on files', extensions: ext }] : base;   // i18n-ignore: a file type label the OS shows
}
const { t } = i18n;
/** The display unit in words, lower case ("feet and inches", "millimeters"). */
const unitWords = (u) => t('app.unit.' + String(u).replace('-', '_'));
let colorLabel = (c) => c || '';   // a colour's name in the Colors panel's words (set once the palette is built)
/** t() text with element fills (<kbd>…): lx('key', {k: node}) → [text, node, text…] for el() / append(). */
const lx = (key, nodes) => {
  const names = Object.keys(nodes), mark = {};
  names.forEach((k, i) => { mark[k] = '\uE000' + i + '\uE001'; });
  return t(key, mark).split(/\uE000(\d+)\uE001/).map((x, i) => (i % 2 ? nodes[names[+x]] : x)).filter((x) => x !== '');
};

bootNumpad();   // loads numpad.js on the first finger or pen; keeps its setting

useExactSolids(exactDef);   // reports and IFC quantities read round shapes from their true circles

const root = document.querySelector('[data-modelcraft]');
// root plus any toolbar torn off into its own window (app-toolbar-tear.js), so pressed states reach the bar there too (0.9 fix 2026-11-02)
const tearAll = (s) => (window.ccToolbarTear?.all ? window.ccToolbarTear.all(root, s) : [...root.querySelectorAll(s)]);
if (globalThis.ccHost && !globalThis.ccHost.done) await globalThis.ccHostReady;   // MW.1685: the host file is read before the settings
if (root) init(root);

function init(root) {
  // PERF.71 round two (perf-finish-11 code): the closure's mutable state in one object (tools/perf/main-state.mjs); was one `let` each
  const ST = { fileName: undefined, shell: undefined, selKey: undefined, printSrc: undefined, printAnchors: undefined, printRep: undefined, printChoice: undefined, printAt: undefined, sayState: undefined, renderSettings: undefined, modelFormat: undefined, modelSite: undefined, bimLink: undefined, bimLinksRaw: undefined, modelInfo: undefined, scatterSets: undefined, presentation: undefined, floorGrid: undefined, hideAxes: undefined, sharpAngle: undefined, refpics: undefined, photoMatch: undefined, photoMatchLoading: undefined, refpicsLoading: undefined, spin: undefined, hideRest: undefined, showHidden: undefined, sceneIndex: undefined, timeline: undefined, videoSettings: undefined, xrmc: undefined, playing: undefined, wsId: undefined, wsHost: undefined, sc: undefined, warmJob: undefined, layouts: undefined, selLight: undefined, lightsSeen: undefined, camDrag: undefined, ctxPress: undefined, pinch: undefined, tap: undefined, penBack: undefined, padUntil: undefined, padPivot: undefined, devPivot: undefined, ctxMenu: undefined, solidsMod: undefined, clip: undefined, faceModeBefore: undefined, modeByPointer: undefined, anim: undefined, recording: undefined, infoTimer: undefined, scenesSeen: undefined, treeFilter: undefined, treeDrag: undefined, treeClickEat: undefined, tagsDrawn: undefined, saveTarget: undefined, usedRecord: undefined, jobPool: undefined, usdOpenNote: undefined, surfaces: undefined, surfacesLoading: undefined, nodesEd: undefined, nodesLoading: undefined, liveView: undefined, printReady: undefined, printTools: undefined, beginner: undefined, guideOn: undefined, guideAt: undefined, guideVer: undefined, siteCtx: undefined, dragDepth: undefined, leaving: undefined, seenVersion: undefined, copyPending: undefined };
  const $ = (s) => root.querySelector(s);
  const ui = {
    gl: $('[data-gl]'), over: $('[data-over]'), stage: $('[data-stage]'), hint: $('[data-hint]'), drop: $('[data-drop]'),
    tip: $('[data-tip]'), msg: $('[data-msg]'), vcb: $('[data-vcb]'), vcbLabel: $('[data-vcb-label]'), vcbForm: $('[data-vcb-form]'),
    units: $('[data-units]'), info: $('[data-info]'), infoH: $('[data-info-h]'), tree: $('[data-tree]'), treeEmpty: $('[data-tree-empty]'), treeSearch: $('[data-tree-search]'), treeTop: $('[data-tree-top]'),
    crumbs: $('[data-crumbs]'), closeCtx: $('[data-close-ctx]'), comps: $('[data-comps]'), compsEmpty: $('[data-comps-empty]'), tags: $('[data-tags]'), tagAdd: $('[data-tag-add]'),
    scenes: $('[data-scenes]'), scenesEmpty: $('[data-scenes-empty]'), sceneNav: $('[data-scene-nav]'), scenebar: $('[data-scenebar]'),
    fileOpen: $('[data-file-open]'), fileImport: $('[data-file-import]'),
    mode: $('[data-style-mode]'), quality: $('[data-style-quality]'), qualityOut: $('[data-style-quality-out]'), edges: $('[data-style-edges]'), shadows: $('[data-style-shadows]'), sun: $('[data-sun]'),
    sunMonth: $('[data-sun-month]'), sunDay: $('[data-sun-day]'), sunHour: $('[data-sun-hour]'), sunHourOut: $('[data-sun-hour-out]'),
    sunLat: $('[data-sun-lat]'), sunLon: $('[data-sun-lon]'), sunTz: $('[data-sun-tz]'), sunInfo: $('[data-sun-info]'),
  };

  const model = new Model();
  mountUndoHook({ model });   // 0.8 EG.77
  installSceneHost({ model });
  const cam = new Camera();
  // 0.7 MT.1: the file's node materials (ws-shading.js): pictures from model.images; an edit is an unsaved change (outside undo, like images)
  attachShading({ model, onEdit: () => { model.dirty = true; model.bumpSafe(); } });
  // 0.7 MD.3: modifier stacks are evaluated here (small ones at once, big ones in compute's pool, booleans with manifold-3d)
  const modEval = new ModEval(model, {
    onReady: () => { view.builtFor = null; view.invalidate(); scheduleInfo(); },
    pool: () => import('./compute/runtime.js').then((r) => r.pagePool()),
    manifold: () => import('./solids.js').then((L) => L.manifold()),
    jobUrl: new URL('./mesh/mod-job.js', import.meta.url).href,
  });
  modEval.onNote = (n) => print(t('app.mod.note.' + n));
  // MD.4: the view's subdivision budget follows the machine's tier (Settings › Rendering › Your machine).
  // Measuring the machine takes a few hundred milliseconds of the main thread, so it waits for the first picture and a quiet moment.
  const budgetFromMachine = () => import('./compute-mc.js').then((c) => c.machine()).then(({ info }) => import('./compute/probe.js').then((P) => modEval.setBudget(VIEW_FACES[P.TIER_DEFAULTS[info.tier]?.realtime] || 0))).catch(() => {});
  const whenQuiet = () => setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(budgetFromMachine, { timeout: 4000 }) : budgetFromMachine()), 1500);
  if (document.readyState === 'complete') whenQuiet(); else window.addEventListener('load', whenQuiet, { once: true });
  setMeshHooks({ clean: cleanMods, cleanGroup, cleanLattice, cleanCurve, cleanSoft, cleanGrow, cleanFur, shown: (d) => modEval.shown(d), rendered: (d) => modEval.rendered(d), lines: (d) => modEval.lines(d) });
  ST.fileName = t('app.file.untitled');
  ST.shell = null;   // 0.8 round 3: shell-mount.js (mounted at the end of init)
  const selListeners = new Set();   // the shell's design reasons listen for the selection
  ST.selKey = '';
  ST.printSrc = null; ST.printAnchors = new Map(); ST.printRep = null; ST.printChoice = null; ST.printAt = -1;   // 0.8 P.6: the print check in Problems (below print3d)
  ST.sayState = null;   // 0.8 EG.61: the words of the scene (scene-say.js cleanSay): time, weather, season, wet colours
  ST.renderSettings = null;   // 0.5 RC.11: the Render dialog's settings (render/looks.js cleanSettings shape), kept in the file's view
  // 0.8 model-08: add-on data in the file (`addons.<id>`, passed through untouched); the door for an add-on is window.ccDocData(id) = {data, setData, keys, onOpen}
  const docData = new DocData(() => { model.dirty = true; scheduleInfo(); });   // outside undo, like images (the toolbar's New/Save follow)
  window.ccDocData = (id) => docData.forAddon(id);
  ST.modelFormat = null;      // 0.8 D8.6: Model info › Precision and text ({precision, dimSize, textHeight}, model-info.js cleanFormat), the file's `format`
  /** Hand the file's format to the kernel (length precision, dimension text size) and redraw. */
  function applyFormat() { setLengthPrecision(ST.modelFormat?.precision ?? null); setDimTextSize(ST.modelFormat?.dimSize ?? 12); view.dimHide = ST.modelFormat?.dimBehind === 'hide'; view.coverKey = null; showUnits(); view.invalidate(); }
  ST.modelSite = null;        // 0.8 EG.63: the site this model sits in (address, sources + day + licence, outlines), kept from an accepted .ccsite.json; the file's `site` (optional key, site-context.js cleanSite)
  ST.bimLink = null; ST.bimLinksRaw = null;   // 0.11 SU.1814 (su-finish-11): part-link-mc.js, mounted at the end; the file's `bimLinks` until it is
  ST.modelInfo = null;        // 0.7.1 71.13: Model info › About ({author, org, description}, model-info.js cleanInfo), the file's `info`
  ST.scatterSets = [];        // 0.7 RT.5 (session realtime): the live view's scatter sets (rt/rt-scatter.js), kept in the file's view
  ST.presentation = false;   // 0.4 M28: only the model on screen (no axes, guides, marks or selection)
  ST.hideRest = false; ST.showHidden = false;   // 0.7.1 MC-KEYS-COMMANDS: Views › Hide rest of model, Hidden objects (not in the file)
  ST.sceneIndex = -1;
  ST.timeline = null; ST.videoSettings = null; ST.xrmc = null;   // 0.6 LC.10: the animation timeline (mounted below) and the Render video dialog's choices
  ST.playing = null;
  ST.wsId = 'model'; ST.wsHost = null;   // 0.7: the open workspace (workspaces.js) and what it is given
  // a new model's unit comes from the browser's locale (feet and inches in the US, Liberia and
  // Myanmar, millimeters elsewhere); the picker changes it for this model and the file keeps it
  // (0.7 UNITS: or the length unit starred in Settings › General › Units, when ModelCraft has it)
  const MC_UNITS = Object.keys(UNIT_LABELS);   // the model units ModelCraft has (ids as in the shared table)
  // (0.7.1 71.13: Preferences › New models first, when it keeps a start)
  const newUnits = () => readTemplate(MC_UNITS)?.units || defaultUnit('length', { offer: MC_UNITS, fallback: localeUnits((navigator.languages && navigator.languages[0]) || navigator.language || '') });
  model.units = newUnits();

  // ---- host for the tools ----
  ST.sc = null;
  // snapping's trees for what is on screen and the model's undo copy, made in idle time after a change (a big model's first
  // hover and first undo step then have them)
  ST.warmJob = 0;
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 2000 }) : (f) => setTimeout(() => f({ timeRemaining: () => 8 }), 50);
  function warmPicking() {
    if (ST.warmJob) return;
    ST.warmJob = idle(function step(dl) {
      ST.warmJob = 0;
      const more = () => dl.timeRemaining() > 2;
      if (!warmScene(model, more) || !model.warmSnap(more)) ST.warmJob = idle(step);
    });
  }
  // 0.8 SC.5 (part-model_PART_4): a pick is announced to the page (SuperCad Studio hears `cc-pick` and keeps one selection across its panels);
  // a pick from another panel comes back through window.ccPickApply(refs). Both are inert outside Super.
  function announcePick() {
    try { window.dispatchEvent(new CustomEvent('cc-pick', { detail: { app: 'modelcraft', ids: host.sel.filter((x) => x.t === 'i').map((x) => String(x.id)) } })); } catch { /* no window */ }
  }
  const pickApply = (refs) => {
    const def = model.context(host.path)?.def; if (!def) return false;
    const sel = (refs || []).map((r) => Number(r.id)).filter((id) => def.insts.has(id)).map((id) => ({ t: 'i', id }));
    if (!sel.length) return false;
    host.setSel(sel); return true;
  };
  window.ccPickApply = pickApply;
  // SC.5 (sc-r5-select): the same adapter by app name, with a clear (the pick another panel showed here is taken away when that panel lets go)
  (window.ccPickers = window.ccPickers || {}).modelcraft = { apply: pickApply, get: () => ({ ids: host.sel.filter((x) => x.t === 'i').map((x) => String(x.id)) }), clear: () => { if (host.sel.length) host.setSel([]); return true; } };
  const host = {
    model, cam, path: [], sel: [], overlayState: null, mouse: null,
    get units() { return model.units; },
    catchOnSides: () => settings.catchSides !== false,   // Settings: Catch on sides and centers
    selectSizeOnEntry: () => settings.selectSizeOnEntry !== false,   // Settings › ModelCraft: a size box selects its whole content when you enter it
    scene() { if (!ST.sc || ST.sc.version !== model.version) { const L = globalThis.ccAboutLog, s = L?.step?.(L.word('shell.actlog.step.rebuild')); ST.sc = sceneOf(model); s?.end(); } return ST.sc; },
    // 0.14 MW.470: an object in a locked Outliner folder is not picked in the view (click, window, Select all); only the list passes { list: true }
    setSel(s, o) {
      s = s.filter(Boolean);
      if (!o?.list && model.folders.length && model.folders.some((f) => f.locked)) {
        const def = model.context(host.path)?.def, names = new Set();
        s = s.filter((x) => { const f = x.t === 'i' ? model.lockOf(def, x.id) : null; if (f) names.add(f.name); return !f; });
        if (names.size) print(t('app.tree.folder.skipped', { folder: [...names].join(', ') }));
      }
      // 0.16: the edges and side faces of a component's opening belong to the component (openings.js)
      const own = s.length ? ownedOf(model.context(host.path)?.def) : null;
      if (own) s = s.filter((x) => !(x.t === 'f' && own.faces.has(x.id)) && !(x.t === 'e' && own.edges.has(x.id)));
      host.sel = s; scheduleInfo(); view.invalidate(); announcePick();
    },
    toolSet(name) {
      window.dispatchEvent(new CustomEvent('cc-mc-tool', { detail: name }));   // 0.14 MW.347: a tool's own panel closes when another tool takes over
      for (const b of tearAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === name));
      ui.over.classList.toggle('is-select', name === 'select' || name === 'erase');
      ui.over.classList.toggle('is-orbit', name === 'orbit' || name === 'pan');
      ST.xhair?.refresh();
    },
    overlay(o) { host.overlayState = o; view.invalidate(); },
    tip(t) { ui.tip.textContent = t || ''; },
    vcb(label, text) { ui.vcbLabel.textContent = label || t('ui.vcb'); if (document.activeElement !== ui.vcb) ui.vcb.value = text || ''; },
    listLabel: (label) => sayDecimalList(label),   // MW.1746: a box that takes several values says ";" goes between them
    print,
    changed() { scheduleInfo(); view.invalidate(); warmPicking(); stalePrint(); ST.shell?.changed(); },
    openContext(path) {
      if (!model.context(path)) return;
      { let d = model.root; for (const iid of path) { const f = model.lockOf(d, iid); if (f) { print(t('m3d.folder.locked', { folder: f.name })); return; } d = model.def(d.insts.get(iid)?.def); if (!d) break; } }   // 0.14 MW.470: a group in a locked folder does not open for editing
      if (isStacked(model.context(path).def)) { print(t('m3d.model.mods_bake_first')); return; }   // 0.8 GH.2: Edit source or Bake first
      if (model.context(path).def.soft) { host.sel = []; host.setSel([{ t: 'i', id: path.at(-1) }]); startSoft(path); return; }   // soft shapes: a double-click moves and sizes them
      if (model.context(path).def.curve) { ST.wsHost.meshPath = path; setWorkspace('curve'); return; }   // 0.7 MD.6: a curve object opens in the Curve workspace
      if (model.context(path).def.mesh) { ST.wsHost.meshPath = path; setWorkspace('mesh'); return; }   // 0.7 MD.2: a mesh opens in the Mesh workspace
      host.path = path; host.sel = []; tools.set(tools.name === 'place' ? 'select' : tools.name);
      print(t('app.ctx.editing', { name: model.context(path).def.name }));
      scheduleInfo(); view.invalidate();
    },
    // 0.14 MW.212: Settings › ModelCraft "Arrays made with Move and Rotate stay live"; false = the tool makes the plain copies
    liveArrays: () => !!settings.liveArrays,
    liveArray({ iid, n, divide, turn, move }) {
      if (!settings.liveArrays) return false;
      const inst = model.context(host.path)?.def.insts.get(iid), def = inst && model.def(inst.def);
      if (!canArray(def)) { print(t('app.gmod.live.plain_def')); return false; }
      const op = copyArray(inst.m, { turn, move, n, divide });
      if (!op) { print(t('app.gmod.live.askew')); return false; }
      try {
        model.change(t('app.gmod.live.undo'), (m) => { m.context(host.path).def.insts.get(iid).def = modifierDef(m, m.def(def.id), [op]).id; });
      } catch (e) { print(e.message); return false; }
      view.builtFor = null;
      print(t('app.gmod.live.made', { n: n + 1 }));
      return true;
    },
    meshEdit(state) { view.setMeshEdit(state); },   // 0.7 MD.2: what the mesh edit tool draws
    get settings() { return settings; },   // 0.14 MW.469: the curve tool reads curveFreeNew
    curveEdit(state) { view.setCurveEdit(state); },   // 0.7 MD.6: what the curve edit tool draws
    softDrag(id) { modEval.softDrag = id; if (!id) view.builtFor = null; },   // soft shapes: coarser while dragged
    settle() { view.settle(); },
    closeContext() {
      if (!host.path.length) return;
      const leaving = host.path[host.path.length - 1];
      host.path = host.path.slice(0, -1);
      host.sel = [{ t: 'i', id: leaving }];
      // 0.8 GH.2: Edit source goes in through the generated definition; closing steps over that read-only level
      if (isStacked(model.context(host.path)?.def)) { const result = host.path.pop(); host.sel = [{ t: 'i', id: result }]; }
      scheduleInfo(); view.invalidate();
    },
  };
  let view;
  try { view = new View3D(ui.gl, ui.over, {
    model, cam, gfx: safe3d,
    ui: () => ({ path: host.path, sel: host.sel, anchor: host.anchorId?.() ?? null, overlay: host.overlayState, mouse: host.mouse, present: ST.presentation, hideRest: ST.hideRest, showHidden: ST.showHidden, floorGrid: ST.floorGrid, gridBelow: ST.gridBelow, hideAxes: ST.hideAxes, softDashed: ST.softDashed, pinsOn: ST.pinsOn !== false }),
  }); view.lightTune = () => ST.renderSettings; } catch (e) {
    // 2026-11-29 (DOME.36, FX.536 for BimCraft): a browser with WebGL turned off or blocked made three.js throw its own raw line and left a dead page. Say what it means,
    // in the stage and on the status line, with the link to the help topic that explains it; any other error is thrown as before.
    if (!/WebGL/i.test(String((e && e.message) || e))) throw e;
    const note = document.createElement('div');
    note.setAttribute('role', 'alert'); note.setAttribute('data-nowebgl', '');
    note.style.cssText = 'position:absolute;left:50%;top:18%;transform:translateX(-50%);z-index:5;max-width:min(32rem,calc(100% - 2rem));padding:1rem 1.25rem;background:var(--paper,#fff);color:var(--ink,#1b1b1b);border:2px solid var(--layer-red,#b3261e);border-radius:6px;font-size:1rem;line-height:1.45';
    const a = document.createElement('a');
    a.href = '/tutorials/modelcraft/3d-view-will-not-start'; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('data-status-help', '3d-view-will-not-start');
    a.textContent = t('view3d.nowebgl.help');
    a.addEventListener('click', (ev) => { const h = window.cadcraftHelp; if (h && typeof h.open === 'function') { ev.preventDefault(); h.open('3d-view-will-not-start'); } });
    note.append(t('view3d.nowebgl'), ' ', a);
    safe3d.drawn();   // MW.1278: the start did end, with a message
    logLine(t('view3d.nowebgl'), 'error');
    const again = offerButton(document, safe3d, (why) => { ui.msg.textContent = why; });
    if (again) note.append(' ', again);
    ui.stage.append(note);
    ui.msg.textContent = t('view3d.nowebgl');
    return;
  }
  if (/[?&]import=page(&|$)/.test(location.search)) view.slices = false;   // 0.11 PERF.7: ?import=page = the import as before it (tests' "before")
  const tools = new Tools(host);
  model.lockNotice = (msg) => print(msg);   // 0.14 MW.470: a refused edit on an object in a locked folder says so on the status line
  // 0.8 round 3: things drawn over the view that follow the camera (Problems markers, the Surfaces panel's zebra) run after each draw
  const afterDraw = new Set();
  { const draw0 = view.draw.bind(view); view.draw = (...a) => { const r = draw0(...a); for (const fn of afterDraw) fn(); return r; }; }
  // ---- corner indicator (Settings › ModelCraft › Corner indicator): view cube | axis icon | none ----
  const cubeOpts = cameraCubeOptions(cam, { invalidate: () => view.invalidate(), home: () => stdView('iso'), pivot: () => host.selTurn?.() || null });
  const viewCube = mountViewCube(ui.stage, { ...cubeOpts, i18n: { t: i18n.t, has: i18n.has } });
  const axisIcon = mountAxisIcon(ui.stage, { getView: cubeOpts.getView, i18n: { t: i18n.t, has: i18n.has } });
  { const draw0 = view.draw.bind(view); view.draw = () => { draw0(); viewCube.update(); axisIcon.update(); }; }
  // 0.13 MW.10: the selection filter: faces, edges, vertices, objects. The Select tool picks (hover, click, box) only what it allows;
  // host.selAllow() is the set of pick kinds ('f' 'e' 'v' 'i') or null while the filter is off.
  const selFilter = createSelFilter(['faces', 'edges', 'vertices', 'objects']);
  const SF_LETTER = { faces: 'f', edges: 'e', vertices: 'v', objects: 'i' };
  host.selAllow = () => (selFilter.isOn() ? new Set(selFilter.active.map((k) => SF_LETTER[k])) : null);
  mountSelFilter({
    f: selFilter, root: ui.stage, t,
    defs: [['faces', 'square'], ['edges', 'slash-lg'], ['vertices', 'record-circle'], ['objects', 'box']].map(([id, icon]) => ({ id, icon, label: () => t('selfilter.kind.' + id) })),
    canUseKey: () => !ST.presentation,
    onChange: (f) => {
      host.overlay(null);
      // a selection of a kind the filter now leaves out stays (it was picked before); new picks follow the filter
      print(f.isOn() ? t('selfilter.status_on', { kinds: f.active.map((k) => t('selfilter.kind.' + k)).join(', ') }) + (tools.name === 'select' ? '' : ' ' + t('selfilter.status_tool')) : t('selfilter.status_off'));
    },
  });
  // 0.9 RH.1: four views at once (Top, Perspective, Front, Right); the Rhino layout turns it on, Camera › Four views does too
  const viewports = createViewports({ stage: ui.stage, gl: ui.gl, over: ui.over, view, cam, bbox: allShown, t: i18n.t,
    onCamera: () => { root.querySelector('[data-persp]')?.setAttribute('aria-checked', String(cam.persp)); view.invalidate(); } });
  // 0.17 ORS4.33: views side by side, saved by name (split-views.js); the four-view window and it never run together
  let split = null;
  root.querySelector('[data-split-views]')?.addEventListener('click', () => {
    split ||= createSplitViews({ stage: ui.stage, gl: ui.gl, over: ui.over, view, cam, bbox: allShown, t: i18n.t, say: (m) => print(m),
      is3d: () => !ui.gl.hidden && !ST.presentation && viewports.layout !== 'four', onBegin: () => viewports.set('single') });
    window.modelcraft.split = split;
    closeMenus();
    split.open();
  });
  // LAB PROOF (docs/LIBRARY-FINISHES-SPEC.md): put a Library item's finishes on an object already placed (the group of instance iid at the root)
  const libraryFinishes = async (iid, item, sidecar) => {
    const F = await import('./finishes-mc.js');
    const parts = item?.body?.type === 'mesh' ? F.cleanFinishes(sidecar, item.body.indices.length / 3) : null;
    const inst = model.context([]).def.insts.get(iid), def = inst && model.defs.get(inst.def);
    if (!parts || !def) return 0;
    let n = 0;
    model.change('finishes', () => { n = F.applyFinishes(def, item, parts); }, [def.id]);
    afterHistory();
    return n;
  };
  window.modelcraft = { ...(new URL(import.meta.url).pathname.includes('/dev/') ? { libraryFinishes } : {}), selFilter, viewports, docData: () => docData, file: () => JSON.parse(modelText()), model, cam, tools, view, host, ui, viewCube, axisIcon, cubeView: cubeOpts.getView, presenting: () => ST.presentation,
    afterHistory, print, get timeline() { return ST.timeline; }, get xrmc() { return ST.xrmc; },
    setWorkspace, get workspace() { return ST.wsId; },   // 0.7: workspaces (tests, the console)
    get fileName() { return ST.fileName; }, get sceneIndex() { return ST.sceneIndex; }, goScene: (i) => goScene(i),
    // 0.8 EG.41 (round 3): what the person is looking at, in plan (live.js here(): "Give it what I'm looking at" in Studio Live)
    here: () => {
      const pts = [], z0 = cam.target[2], far = 1e5;
      for (const [x, y] of [[0, 0], [cam.w, 0], [0, cam.h], [cam.w, cam.h]]) {
        const r = cam.ray(x, y);
        if (Math.abs(r.d[2]) < 1e-6) continue;
        const k = (z0 - r.o[2]) / r.d[2];
        if (k > 0 && k < far) pts.push([r.o[0] + r.d[0] * k, r.o[1] + r.d[1] * k]);
      }
      if (pts.length < 4) { const h = cam.pixelSize(cam.target) * Math.max(cam.w, cam.h) / 2; pts.push([cam.target[0] - h, cam.target[1] - h], [cam.target[0] + h, cam.target[1] + h]); }
      return { sheet: '', area: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))] };
    } };   // 0.7 WS.9: the layouts' adapter (workspace-modelcraft.js)
  ST.layouts = null;   // 0.7 WS.9: the shell's workspace layouts, once mounted (bottom of init)   // Studio Live (0.5 LV.22, live.js): redraw after others' edits, its messages
  // ---- AI assistants and scripts (0.4 part 2 X.7, session agents; agents.js on host.js's control channel): off until Settings › Assistants ----
  // 0.16 MW.1103: the place of the model (Model info, Location: kept with the sun settings) for add-ons with the "location" permission; a change by an add-on is one undo step
  const placeNow = () => { const s = view.style.sun || {}; return { lat: Number.isFinite(s.lat) ? s.lat : 40, lon: Number.isFinite(s.lon) ? s.lon : -105, tz: Number.isFinite(s.tz) ? s.tz : -7 }; };
  const placeListeners = new Set(), placeTell = () => { for (const f of [...placeListeners]) { try { f(); } catch (e) { console.warn('onLocation:', e); } } };
  window.addEventListener('mc-location', placeTell);
  const place = { get: placeNow, on: (fn) => { placeListeners.add(fn); return () => placeListeners.delete(fn); },
    set: (next) => {
      const prev = placeNow(), put = (p) => () => { view.style = { ...view.style, sun: { ...view.style.sun, ...p } }; styleToUi(); view.invalidate(); host.changed(); placeTell(); };
      put(next)();
      model.sideStep(t('app.undo.location'), put(prev), put(next));
    } };
  installAddonTools({ getModel: () => model, place });   // MW.599: before the shell starts the add-on loader
  installAgents({ model, changed: () => host.changed(),
    // 0.14 MW.282: the four-views picture, for the assistant's view_four_views (the Export dialog uses the same drawing)
    fourViews: async (opts) => { const { makeFourViews } = await import('./four-views-gl.js'); const r = await makeFourViews({ view, model, t, formatLength, opts }); return { blob: await r.blob(), width: r.width, height: r.height, software: r.software, seconds: r.seconds }; },
    // 0.8 EG.61 (session model_PART_2): say the scene — the model's sun, the Render dialog's settings and the scene's words
    look: { sun: () => ({ ...view.style.sun }), setSun: (sun) => { view.style = { ...view.style, shadows: true, sun: { ...view.style.sun, ...sun } }; styleToUi(); view.invalidate(); host.changed(); },
      settings: () => ST.renderSettings, saveSettings: (s) => { ST.renderSettings = s; host.changed(); }, state: () => ST.sayState, saveState: (s) => { ST.sayState = cleanSay(s); },
      flatColors: async () => { const { mcFlatColors } = await import('./render-mc.js'); return mcFlatColors(model); } },
    // 0.8 EG.62: a material from a photo — the Shading panel's button and the assistant's material_make end in the same function
    photo: { pictures: () => [...model.images].map(([id, im]) => ({ id, name: im.name || '', mime: im.mime, kb: Math.round((im.data.length * 3) / 4 / 1024) })),
      picture: (id) => { const im = model.images.get(String(id).replace(/^img:/, '')); if (!im) return null; const bin = atob(im.data), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return { mime: im.mime, bytes }; },
      make: makeMaterialFromPhoto, has: (id) => fileMaterials.has(id), remove: (id) => { fileMaterials.remove(id); model.dirty = true; model.bumpSafe(); host.changed(); } }, canvas: () => view.renderer?.domElement || null, draw: () => view.draw(),
    // 0.7 AS.5 (session assistants): scenes as the Scenes panel saves and shows them
    scene: () => ({ cam: cam.toJSON(), style: view.style, vis: model.captureVis() }), goScene: (i) => goScene(i, false, { quiet: true }), scenesChanged: renderScenes,
    file: () => JSON.parse(modelText()), base,   // 0.7 AS.6: usd_export
    say: print, frame: zoomExtents,   // 0.9 SU.810b: a live link's update in the status bar; the first one comes into view
    // 0.7 AS.6 (assistants-gaps): render_still / render_queue get the Render dialog's own hooks (as kind === 'render' opens it)
    render: async () => { const { mcScene } = await import('./render-mc.js'); const { speciesFor, stageYears } = await import('./detail-swap.js'); const species = await speciesFor(model); const years = await stageYears(model, species); const rx = host.renderExtra; try { await rx?.prepare?.(); } catch { /* the scan stays out of the picture */ } return { scene: (s) => mcScene(model, cam, view.style, s, { extra: host.renderExtra, colorShow: view.colorShow, detail: true, species }), prepare: () => host.renderExtra?.prepare?.(), scans: () => host.renderExtra?.info?.() || null, viewSize: () => ({ w: ui.gl.clientWidth, h: ui.gl.clientHeight }), settings: () => ST.renderSettings, planting: years && { years }, fileBase: base, download: (blob, name) => download(blob, name, blob.type || 'application/octet-stream'), appName: 'ModelCraft',
      // 0.14 MW.390: view_render moves the view camera for one picture and puts it back; the sun is the model's own place and date
      camera: () => ({ eye: cam.eye.slice(), target: cam.target.slice(), fov: cam.fov, persp: cam.persp, aspect: cam.aspect, ...(cam.up ? { up: cam.up.slice() } : {}) }),
      setCamera: (c) => { cam.set({ eye: c.eye || cam.eye, target: c.target || cam.target, fov: c.fov || cam.fov, persp: c.persp !== undefined ? c.persp : cam.persp, ...(c.up ? { up: c.up } : {}) }); cam.clip(cam.sceneRadius); view.invalidate(); },
      modelSun: () => { const s = view.style.sun || {}; return { month: s.month || 6, day: s.day || 21, hour: s.hour ?? 15, ...(Number.isFinite(s.lat) ? { lat: s.lat } : {}), ...(Number.isFinite(s.lon) ? { lon: s.lon } : {}), ...(Number.isFinite(s.tz) ? { tz: s.tz } : {}) }; } }; } });

  // ---- settings (Settings › ModelCraft; per viewer conveniences only) ----
  const SET_DEFAULTS = { keys: 'sketchup', scroll: 'auto', touch2: 'pan', snap: true, catchSides: true, collide: true, corner: 'cube', cursor: 'medium', bed: '', bedOwn: null, orbitAt: 'cursor', orbitSel: false, orbitStyle: 'upright', orbitSpeed: 1, panSpeed: 1, fineStep: 1, acisQuality: cleanChoice(null), speedMeter: false, liveArrays: false, selectSizeOnEntry: true, decimalComma: true, newGrid: true, gridBelow: 100, palette: 'basic', myColors: [], userPalette: null, viewsOnRow: false, sceneView: 'names', curveFreeNew: false, reduceLimit: 2000000, reduceMode: 'ask', reduceBy: 'share', reduceShare: 50, reduceCount: 500000, viewLod: 'balanced', lights3d: {} };   // viewLod: MW.716; 0.14 MW.512: Heavy files on import (import-reduce-ui.js)
  const okBedOwn = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(n) && n >= 10 && n <= 5000);   // as printprep.js okBed (loaded on first use)
  const SPEED = (x) => Number.isFinite(x) && x >= 0.25 && x <= 3;   // 0.7.1 MC-ORBIT-CURSOR: the speed sliders' range
  SET_DEFAULTS.stepMm = false;   // MW.1740: true = every STEP export stays in millimeters, whatever the model's unit
  const loadSettings = () => {
    const out = { ...SET_DEFAULTS };
    try {
      const v = JSON.parse(localStorage.getItem('modelcraft.settings') || '{}');
      if (v.keys === 'blender' || v.keys === 'sketchup') out.keys = v.keys;
      if (['auto', 'mouse', 'trackpad'].includes(v.scroll)) out.scroll = v.scroll;
      if (['pan', 'orbit'].includes(v.touch2)) out.touch2 = v.touch2;
      if (typeof v.snap === 'boolean') out.snap = v.snap;
      if (typeof v.collide === 'boolean') out.collide = v.collide;
      if (typeof v.catchSides === 'boolean') out.catchSides = v.catchSides;
      if (['cube', 'axes', 'none'].includes(v.corner)) out.corner = v.corner;
      if (['small', 'medium', 'large', 'full'].includes(v.cursor)) out.cursor = v.cursor;
      if (['', '180', '220', '256', '300', 'custom'].includes(v.bed)) out.bed = v.bed;   // 0.6 LC.21: printprep.js BEDS; custom = bedOwn
      if (okBedOwn(v.bedOwn)) out.bedOwn = v.bedOwn;
      if (v.orbitAt === 'cursor' || v.orbitAt === 'centre') out.orbitAt = v.orbitAt;
      if (typeof v.orbitSel === 'boolean') out.orbitSel = v.orbitSel;   // 0.14 MW.467
      if (['upright', 'free', 'vertical'].includes(v.orbitStyle)) out.orbitStyle = v.orbitStyle;   // MW.1782
      if (SPEED(v.orbitSpeed)) out.orbitSpeed = v.orbitSpeed;
      if (SPEED(v.panSpeed)) out.panSpeed = v.panSpeed;
      if (okStep(v.fineStep)) out.fineStep = v.fineStep;   // MW.1692
      if (typeof v.curveFreeNew === 'boolean') out.curveFreeNew = v.curveFreeNew;   // 0.14 MW.469
      if (typeof v.liveArrays === 'boolean') out.liveArrays = v.liveArrays;   // 0.14 MW.212
      if (typeof v.selectSizeOnEntry === 'boolean') out.selectSizeOnEntry = v.selectSizeOnEntry;   // owner 2026-12-12
      if (Number.isFinite(v.gridBelow)) out.gridBelow = cleanBelow(v.gridBelow);   // MW.1551
      if (typeof v.newGrid === 'boolean') out.newGrid = v.newGrid;   // FX.1194: the ground grid in new models (on unless turned off)
      if (typeof v.decimalComma === 'boolean') out.decimalComma = v.decimalComma;   // MW.1746
      if (['basic', 'pastels', 'rainbow', 'neons', 'earth', 'grays', 'user'].includes(v.palette)) out.palette = v.palette;   // owner 2026-12-12: the Colors panel's palette and the colors added with [+], kept in this browser
      if (v.userPalette && typeof v.userPalette === 'object' && Array.isArray(v.userPalette.colors)) { const cs = [...new Set(v.userPalette.colors.filter((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toLowerCase()))].slice(0, 64); if (cs.length) out.userPalette = { name: String(v.userPalette.name || '').slice(0, 80), colors: cs }; }   // a palette from the account or a file, in use here
      if (Array.isArray(v.myColors)) out.myColors = [...new Set(v.myColors.filter((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toLowerCase()))].slice(0, 36);
      if (typeof v.viewsOnRow === 'boolean') out.viewsOnRow = v.viewsOnRow;   // 0.14 MW.480: the Modeler's view keys on the digit row
      if (typeof v.speedMeter === 'boolean') out.speedMeter = v.speedMeter;   // 0.13 MW.117: View › Speed meter, kept on this computer
      if (SCENE_VIEWS.includes(v.sceneView)) out.sceneView = v.sceneView;   // 0.14 MW.267: the Scenes list as names or pictures
      if (Number.isFinite(v.reduceLimit) && v.reduceLimit >= 0 && v.reduceLimit <= 1e9) out.reduceLimit = Math.floor(v.reduceLimit);   // 0.14 MW.512: Heavy files on import
      if (['off', 'fine', 'balanced', 'fast'].includes(v.viewLod)) out.viewLod = v.viewLod;   // MW.716
      if (typeof v.stepMm === 'boolean') out.stepMm = v.stepMm;   // MW.1740
      if (['ask', 'keep', 'reduce'].includes(v.reduceMode)) out.reduceMode = v.reduceMode;
      if (v.reduceBy === 'share' || v.reduceBy === 'count') out.reduceBy = v.reduceBy;
      if (Number.isFinite(v.reduceShare) && v.reduceShare >= 1 && v.reduceShare <= 99) out.reduceShare = Math.round(v.reduceShare);
      if (Number.isFinite(v.reduceCount) && v.reduceCount >= 8 && v.reduceCount <= 1e9) out.reduceCount = Math.floor(v.reduceCount);
      if (v.lights3d !== undefined) out.lights3d = cleanAllLights(v.lights3d);   // MW.1729
      if (v.acisQuality) out.acisQuality = cleanChoice(v.acisQuality);   // MW.88: Coarse / Normal / Fine / Custom, kept here, never in the DWG
    } catch { /* private window: defaults */ }
    return out;
  };
  const settings = loadSettings();
  // MW.1350: a class window reads keys the push-pull way (the Beginner style's) and keeps the person's own choice stored as it was
  const classId = heldClass(location.search);
  let ownKeys = settings.keys;
  if (classId) settings.keys = 'sketchup';
  // MW.1685: the host file's fixed options cannot be written by anything (Settings, a key, a command, an import)
  window.ccHost?.checkNames([...Object.keys(SET_DEFAULTS)]);
  window.ccHost?.lock(settings);
  // MW.1746: typed boxes read a decimal comma; side panels and Entity info can move to their own windows, so they are mounted too
  useDecimalComma(() => settings.decimalComma); useDecimalSelect(() => settings.selectSizeOnEntry !== false);
  mountDecimalComma(document);
  document.querySelectorAll('aside.mc-panel, [data-info]').forEach((a) => mountDecimalComma(a));
  const persist = () => { try { localStorage.setItem('modelcraft.settings', JSON.stringify(classId ? { ...settings, keys: ownKeys } : settings)); } catch { /* fine */ } };
  if (classId) {
    startClassWindow({ id: classId, t, status: ui.msg });
    root.removeAttribute('data-bim-url');   // no new browser tab: Massing to BimCraft saves its file instead
  }
  window.modelcraft.settings = settings;
  stepUnitPref.keepMm = () => !!settings.stepMm;   // MW.1740
  // settings that came from the account were written to the browser's storage: take them in (else the next change here would write the old ones back)
  window.modelcraft.reloadSettings = () => { Object.assign(settings, loadSettings()); if (classId) { ownKeys = settings.keys; settings.keys = 'sketchup'; } applySettings(); };
  const settingsDlg = document.querySelector('[data-app-settings]');
  settingsSwitch(settingsDlg, safe3d, '[data-mc-settings]');   // MW.1278
  showChip(ui.stage, safe3d);
  watchLoss(ui.stage, ui.gl, safe3d);
  logOn(safe3d, 'antialias off, default power, pixel ratio 1, no shadows');
  // MW.1785: Light graphics: said in the log when on; else offered once, for a modest graphics chip or slow frames
  safe3d.holds = () => model.root.faces.size > 0 || model.root.insts.size > 0;   // MW.1785: a reload would close what is drawn
  if (safe3d.light()) logLine('Light graphics is on: antialias off, pixel ratio 1, no shadows', 'info');
  view.lightWatch = watchLightOffer({ sg: safe3d, host: ui.stage, canvas: ui.over, chip: () => rendererName(view.renderer), modest: LOW_RE });
  mountMachineCard(settingsDlg);
  if (benchParam()) openBench();   // 0.7 CU.8: the render bench (/lab/modelcraft?bench=render)
  const blender = () => settings.keys === 'blender';
  // MW.1729: the Light sources block; the main light's direction is held while the sun study or the Realistic style sets it
  const lw = (k) => (i18n.has(k) ? t(k) : LIGHT_WORDS[k]);
  const viewLights = mountViewLights({ box: settingsDlg?.querySelector('[data-view-lights]'), key: () => 'model', get: () => settings.lights3d, status: (m) => print(m),
    set: (v, save) => { settings.lights3d = v; view.setLights(v); if (save) persist(); },
    tr: (k) => (i18n.has(k) ? t(k) : null),
    note: () => (view.renderer?.isCpuView ? lw('mw1729.safe') : view.lightsHeld() === 'realistic' ? lw('mw1729.realistic') : ''),
    locked: () => (view.lightsHeld() === 'sun' ? lw('mw1729.sun') : view.lightsHeld() === 'realistic' ? lw('mw1729.realistic') : '') });
  if (settingsDlg) new MutationObserver(() => { if (settingsDlg.open) viewLights.sync(); }).observe(settingsDlg, { attributes: true, attributeFilter: ['open'] });
  function applySettings() {
    tools.snapping = settings.snap;
    tools.collide = settings.collide;
    view.setLights(settings.lights3d);   // MW.1729
    viewLights?.sync();
    cam.orbitSpeed = settings.orbitSpeed;
    const wasFree = cam.orbitStyle === 'free';
    cam.orbitStyle = settings.orbitStyle;
    if (wasFree && settings.orbitStyle !== 'free') levelView(true);   // MW.1782: the other styles stand upright
    cam.panSpeed = settings.panSpeed;
    ui.vcb.title = decimalCommaActive() ? t('app.input.semicolon') : '';   // MW.1746
    viewCube.setVisible(settings.corner === 'cube');
    axisIcon.setVisible(settings.corner === 'axes');
    for (const b of root.querySelectorAll('[data-mc-toggle]')) b.setAttribute('aria-pressed', String(!!settings[b.dataset.mcToggle]));
    const ks = root.querySelector('[data-mc-keys]');
    if (ks) ks.value = settings.keys;
    for (const b of root.querySelectorAll('[data-act^="keys-"]')) b.setAttribute('aria-checked', String(b.dataset.act === 'keys-' + settings.keys));
    if (classId) {   // MW.1350: the key choice is held with the style
      for (const n of [ks, ...root.querySelectorAll('[data-act^="keys-"]'), ...(settingsDlg?.querySelectorAll('input[name="mcKeys"]') || [])]) if (n) n.disabled = true;
    }
    if (settingsDlg) {
      settingsDlg.querySelectorAll('input[name="mcKeys"]').forEach((r) => { r.checked = r.value === settings.keys; });
      settingsDlg.querySelectorAll('input[name="mcScroll"]').forEach((r) => { r.checked = r.value === settings.scroll; });
      settingsDlg.querySelectorAll('input[name="mcTouch2"]').forEach((r) => { r.checked = r.value === settings.touch2; });
      const sn = settingsDlg.querySelector('input[name="mcSnap"]'), co = settingsDlg.querySelector('input[name="mcCollide"]');
      if (sn) sn.checked = settings.snap;
      if (co) co.checked = settings.collide;
      const cs = settingsDlg.querySelector('input[name="mcCatchSides"]');
      if (cs) cs.checked = settings.catchSides !== false;
      const la = settingsDlg.querySelector('input[name="mcLiveArrays"]');
      if (la) la.checked = settings.liveArrays;
      const ss = settingsDlg.querySelector('input[name="mcSelectSize"]');
      if (ss) ss.checked = settings.selectSizeOnEntry !== false;
      const ng = settingsDlg.querySelector('input[name="mcNewGrid"]');
      if (ng) ng.checked = settings.newGrid !== false;
      const gbl = settingsDlg.querySelector('input[name="mcGridBelow"]');   // MW.1551
      if (gbl) { gbl.value = String(settings.gridBelow); settingsDlg.querySelector('[data-mc-gridbelow-out]').textContent = t('mw1551.percent', { n: settings.gridBelow }); }
      const dc = settingsDlg.querySelector('input[name="mcDecimalComma"]');   // MW.1746
      if (dc) dc.checked = settings.decimalComma;
      const vr = settingsDlg.querySelector('input[name="mcViewsRow"]');   // 0.14 MW.480: shown with the Modeler keys only
      if (vr) { vr.checked = settings.viewsOnRow; const g = vr.closest('fieldset'); if (g) g.hidden = !blender(); }
      settingsDlg.querySelectorAll('input[name="mcCorner"]').forEach((r) => { r.checked = r.value === settings.corner; });
      settingsDlg.querySelectorAll('input[name="mcCursor"]').forEach((r) => { r.checked = r.value === settings.cursor; });
      settingsDlg.querySelectorAll('input[name="mcBed"]').forEach((r) => { r.checked = r.value === settings.bed; });
      const own = settingsDlg.querySelector('[data-mc-bed-own]');
      if (own) {
        own.hidden = settings.bed !== 'custom';
        own.querySelectorAll('input').forEach((f, i) => { f.value = settings.bedOwn ? String(settings.bedOwn[i]) : ''; f.removeAttribute('aria-invalid'); });
        settingsDlg.querySelector('[data-mc-bed-bad]').hidden = true;
      }
      const oa = settingsDlg.querySelector('input[name="mcOrbitAt"]');
      if (oa) oa.checked = settings.orbitAt === 'cursor';
      const os = settingsDlg.querySelector('input[name="mcOrbitSel"]');
      if (os) os.checked = !!settings.orbitSel;
      const ost = settingsDlg.querySelector('select[name="mcOrbitStyle"]');   // MW.1782
      if (ost) ost.value = settings.orbitStyle;
      const fs = settingsDlg.querySelector('input[name="mcFineStep"]');   // MW.1692
      if (fs) fs.value = String(settings.fineStep);
      for (const [n, k] of [['mcOrbitSpeed', 'orbitSpeed'], ['mcPanSpeed', 'panSpeed']]) {
        const r = settingsDlg.querySelector(`input[name="${n}"]`), o = settingsDlg.querySelector(`[data-mc-out="${k}"]`);
        if (r) r.value = String(settings[k]);
        if (o) o.textContent = t('set.nav.speed.value', { n: settings[k].toFixed(2) });
      }
      const kh = settingsDlg.querySelector('[data-mc-keys-hint]');
      if (kh) kh.textContent = blender()
        ? t('app.keys.hint.blender')
        : t('app.keys.hint.sketchup');
    }
    for (const [n, k] of [['mcReduceLimit', 'reduceLimit'], ['mcReduceShare', 'reduceShare']]) { const i = settingsDlg.querySelector(`input[name="${n}"]`); if (i && document.activeElement !== i) i.value = String(settings[k]); }
    const rm = settingsDlg.querySelector('select[name="mcReduceMode"]'); if (rm) rm.value = settings.reduceMode;
    const vl = settingsDlg?.querySelector('select[name="mcViewLod"]'); if (vl) vl.value = settings.viewLod;   // MW.716
    const smm = settingsDlg?.querySelector('input[name="mcStepMm"]'); if (smm) smm.checked = !!settings.stepMm;   // MW.1740
    view.lod?.set(settings.viewLod);
    ST.gridBelow = settings.gridBelow; view.invalidate();   // MW.1551
    acisCtl?.set(settings.acisQuality);
    speedMeterCtl?.set(settings.speedMeter);
    keyTexts();
  }
  let acisCtl = null, speedMeterCtl = null;
  const tr = (k, v) => t(k, v);   // the settings handler below names its event target t
  function setSetting(k, v, say) {
    settings[k] = v;
    persist();
    applySettings();
    if (say) print(say);
  }
  if (window.ccHost && settingsDlg) mountHostSettings(settingsDlg);   // MW.1685: fixed options are shown held
  if (settingsDlg) {
    // MW.88: the curved-faces choice sits under the controls fieldset (an own control, built by lib/acis/ui.js)
    acisCtl = qualityControls({ value: settings.acisQuality, idPrefix: 'mcAcisQ', onChange: (c) => setSetting('acisQuality', c) });
    const fs = document.createElement('fieldset');
    fs.className = 'shell-set'; fs.dataset.secGroup = 'keys'; fs.dataset.mcAcisQuality = '';
    fs.append(acisCtl.el);
    (settingsDlg.querySelector('fieldset[data-mc-settings]') || settingsDlg.lastElementChild)?.after(fs);
    settingsDlg.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'mcKeys') setKeys(t.value);
      else if (t.name === 'mcScroll') setSetting('scroll', t.value);
      else if (t.name === 'mcTouch2') setSetting('touch2', t.value);
      else if (t.name === 'mcSnap') setSetting('snap', t.checked);
      else if (t.name === 'mcCatchSides') setSetting('catchSides', t.checked);
      else if (t.name === 'mcCollide') setSetting('collide', t.checked);
      else if (t.name === 'mcLiveArrays') setSetting('liveArrays', t.checked);
      else if (t.name === 'mcSelectSize') setSetting('selectSizeOnEntry', t.checked);
      else if (t.name === 'mcNewGrid') setSetting('newGrid', t.checked);   // FX.1194: new models only; the open one keeps its grid
      else if (t.name === 'mcDecimalComma') setSetting('decimalComma', t.checked, t.checked ? tr('app.settings.decimal_comma_on') : tr('app.settings.decimal_comma_off'));   // MW.1746
      else if (t.name === 'mcReduceMode') setSetting('reduceMode', t.value);   // 0.14 MW.512
      else if (t.name === 'mcViewLod') setSetting('viewLod', t.value);   // MW.716
      else if (t.name === 'mcReduceLimit') { const n = Math.floor(Number(t.value)); if (n >= 0 && n <= 1e9) setSetting('reduceLimit', n); else t.value = String(settings.reduceLimit); }
      else if (t.name === 'mcReduceShare') { const n = Math.round(Number(t.value)); if (n >= 1 && n <= 99) setSetting('reduceShare', n); else t.value = String(settings.reduceShare); setSetting('reduceBy', 'share'); }
      else if (t.name === 'mcViewsRow') setSetting('viewsOnRow', t.checked, t.checked ? tr('app.keys.row.on') : tr('app.keys.row.off'));
      else if (t.name === 'mcCorner') setSetting('corner', t.value);
      else if (t.name === 'mcCursor') { setSetting('cursor', t.value); ST.xhair?.refresh(); }
      else if (t.name === 'mcBed') {
        // Enter your own starts from the size that was chosen, so the check never runs on empty fields
        if (t.value === 'custom' && !settings.bedOwn) settings.bedOwn = { 180: [180, 180, 180], 256: [256, 256, 256], 300: [300, 300, 400] }[settings.bed] || [220, 220, 250];
        setSetting('bed', t.value);
      }
      else if (t.name === 'mcBedOwn') {
        const fields = [...settingsDlg.querySelectorAll('input[name="mcBedOwn"]')], size = fields.map((f) => Number(f.value));
        if (okBedOwn(size)) setSetting('bedOwn', size);
        else {   // keep the last good size and what was typed, and say what is wrong
          fields.forEach((f, i) => f.setAttribute('aria-invalid', String(!okBedOwn([size[i], 10, 10]))));
          settingsDlg.querySelector('[data-mc-bed-bad]').hidden = false;
        }
      }
      else if (t.name === 'mcOrbitAt') setSetting('orbitAt', t.checked ? 'cursor' : 'centre');
      else if (t.name === 'mcOrbitSel') setSetting('orbitSel', t.checked);
      else if (t.name === 'mcOrbitStyle') setSetting('orbitStyle', t.value);   // MW.1782
      else if (t.name === 'mcFineStep') { if (okStep(Number(t.value))) setSetting('fineStep', Number(t.value)); else t.value = String(settings.fineStep); }   // MW.1692
      else if (t.name === 'mcStepMm') setSetting('stepMm', t.checked, t.checked ? tr('app.settings.stepmm_on') : tr('app.settings.stepmm_off'));   // MW.1740
    });
    // 0.7.1: the orbit and pan speed sliders act while they move
    settingsDlg.addEventListener('input', (e) => {
      const k = { mcOrbitSpeed: 'orbitSpeed', mcPanSpeed: 'panSpeed' }[e.target.name];
      const v = k && Number(e.target.value);
      if (SPEED(v)) setSetting(k, v);
      if (e.target.name === 'mcGridBelow') setSetting('gridBelow', cleanBelow(Number(e.target.value)));   // MW.1551
    });
    settingsDlg.addEventListener('cc-settings-reset', () => { Object.assign(settings, SET_DEFAULTS); persist(); applySettings();
      // the push-pull keys again: a Modeler style goes back to ModelCraft's own (IP.3: the style and the keys stay one)
      const p = window.ccInput?.current();
      if (p && (p.builtin ? p.id : p.base) === 'modeler') window.ccInput.setStyle('modelcraft');
    });
  }
  root.querySelectorAll('[data-mc-toggle]').forEach((b) => b.addEventListener('click', () => toggle(b.dataset.mcToggle)));
  function setKeys(v) {
    if (classId) { applySettings(); return; }   // MW.1350: held
    setSetting('keys', v, v === 'blender' ? t('app.keys.set.blender') : t('app.keys.set.sketchup'));
    // 0.5 IP.3: the menu style is the one source of truth — picking a key set here picks the matching style
    const ci = window.ccInput, p = ci?.current();
    if (!p) return;
    const base = p.builtin ? p.id : p.base;
    if (v === 'blender' && base !== 'modeler') ci.setStyle('modeler');
    else if (v === 'sketchup' && base === 'modeler') ci.setStyle('modelcraft');
  }
  /**
   * 0.5 IP.3 (input-modelcraft.js): the style in use decides how ModelCraft reads keys — Modeler (and styles built on it)
   * the modeler way ('blender'), every other style the push-pull way. The first time menu styles run, someone who had chosen
   * the modeler keys gets the Modeler style (once; localStorage modelcraft.keys.carried).
   */
  window.modelcraft.syncKeyStyle = () => {
    const ci = window.ccInput, p = ci?.current();
    if (!p || classId) return;   // MW.1350: a class window writes nothing about styles or keys
    let carried = true;
    try { carried = !!localStorage.getItem('modelcraft.keys.carried'); if (!carried) localStorage.setItem('modelcraft.keys.carried', '1'); } catch { /* private window */ }
    if (!carried && settings.keys === 'blender' && p.id === 'modelcraft') { ci.setStyle('modeler'); return; }
    const base = p.builtin ? p.id : p.base;
    const want = base === 'modeler' ? 'blender' : 'sketchup';
    if (settings.keys !== want) setSetting('keys', want);
  };
  window.addEventListener('cc-input-ready', () => window.modelcraft.syncKeyStyle());
  queueMicrotask(() => window.modelcraft.syncKeyStyle());
  // the menu styles' messages go to the status line; while a tool is busy its letters stay its own (X/Y/Z lock an axis …)
  window.ccInputHooks = { status: (text) => print(text || ''), busy: () => !!tools.tool.busy,
    // MW.1692: a fine turn given another key turns, and holds, the same way (the shell hands over the keydown)
    keyRun: (id, e) => { const d = /^camera\.turn-(left|right|up|down)$/.exec(id); if (d) fineTurn(d[1], e); return !!d; } };
  import('./solid-engine-mc.js').then((m) => m.mountEnginePick(root.querySelector('[data-mc-engine]'), t)).catch((e) => console.warn('engine selector:', e));   // i18n-ignore
  root.querySelector('[data-mc-keys]')?.addEventListener('change', (e) => { setKeys(e.target.value); ui.over.focus({ preventScroll: true }); });
  function toggle(k) {
    setSetting(k, !settings[k], k === 'snap'
      ? (settings.snap ? t('app.snap.off') : t('app.snap.on'))
      : (settings.collide ? t('app.collide.off') : t('app.collide.on')));
    if (tools.tool.lastEv) tools.tool.hover?.(tools.tool.lastEv);
    ui.over.focus({ preventScroll: true });
  }

  // tooltips and hints follow the key style
  // tool titles in Blender style (app.btitle.<tool>); the SketchUp ones are ui.inc's
  const BLENDER_TITLES = Object.fromEntries(['select', 'line', 'rect', 'circle', 'polygon', 'push', 'move', 'rotate', 'scale', 'erase', 'tape', 'dim', 'leader', 'orbit', 'pan', 'zoom', 'extents', 'component', 'group', 'divide'].map((k) => [k, t('app.btitle.' + k)]));

  const kb = (t) => el('kbd', {}, t);
  const HINTS = {
    sketchup: () => [
      el('li', {}, ...lx('app.hint.su.rect', { key: kb('R'), eg: kb('4m,3m'), enter: kb('Enter') })),
      el('li', {}, ...lx('app.hint.su.push', { key: kb('P') })),
      el('li', {}, ...lx('app.hint.su.tools', { l: kb('L'), c: kb('C'), m: kb('M'), ctrl: kb('Ctrl'), t: kb('T') })),
      el('li', {}, ...lx('app.hint.su.group', { comp: kb('G'), shift: kb('Shift'), g: kb('G'), ctrl: kb('Ctrl'), c: kb('C'), v: kb('V') })),
      el('li', {}, ...lx('app.hint.su.camera', { shift: kb('Shift'), ctrl: kb('Ctrl'), comma: kb(',') })),
      el('li', {}, t('ui.hint.local')),
    ],
    blender: () => [
      el('li', {}, ...lx('app.hint.su.rect', { key: kb('B'), eg: kb('4m,3m'), enter: kb('Enter') })),
      el('li', {}, ...lx('app.hint.bl.push', { key: kb('E') })),
      el('li', {}, ...lx('app.hint.bl.grab', { g: kb('G'), r: kb('R'), s: kb('S'), x: kb('X'), y: kb('Y'), z: kb('Z'), enter: kb('Enter'), esc: kb('Esc') })),
      el('li', {}, ...lx('app.hint.bl.keys', { shift: kb('Shift'), d: kb('D'), x: kb('X'), a: kb('A'), tab: kb('Tab'), ctrl: kb('Ctrl'), g: kb('G') })),
      el('li', {}, ...lx('app.hint.bl.camera', { shift: kb('Shift'), ctrl: kb('Ctrl'), alt: kb('Alt'), n1: kb('1'), n3: kb('3'), n7: kb('7') })),
      el('li', {}, t('ui.hint.local')),
    ],
  };
  const NOTES = {
    sketchup: { tree: () => lx('ui.outliner.empty', { comp: kb('G'), group: el('span', {}, kb('Shift'), '+', kb('G')) }), comps: () => lx('ui.comps.empty', { key: kb('G') }) },
    blender: { tree: () => lx('app.outliner.empty.bl', { group: el('span', {}, kb('Ctrl'), '+', kb('G')), comp: el('span', {}, kb('Ctrl'), '+', kb('Shift'), '+', kb('G')) }), comps: () => lx('ui.comps.empty', { key: el('span', {}, kb('Ctrl'), '+', kb('Shift'), '+', kb('G')) }) },
  };
  function keyTexts() {
    const style = blender() ? 'blender' : 'sketchup';
    // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
    for (const b of tearAll('[data-tool], [data-act]')) {
      const k = b.dataset.tool || b.dataset.act;
      if (b.dataset.titleSketchup === undefined) b.dataset.titleSketchup = b.title;
      b.title = style === 'blender' && BLENDER_TITLES[k] ? BLENDER_TITLES[k] : b.dataset.titleSketchup;
    }
    const KBD = { sketchup: { duplicate: 'Ctrl+D', delete: 'Delete', all: 'Ctrl+A', none: 'Esc', hide: '', isolate: '', unhide: '' }, blender: { duplicate: 'Shift+D', delete: 'X', all: 'A', none: 'Alt+A', hide: 'H', isolate: 'Shift+H', unhide: 'Alt+H' } };
    for (const k of root.querySelectorAll('[data-keys-kbd]')) { k.textContent = KBD[style][k.dataset.keysKbd] || ''; k.hidden = !k.textContent; }
    const hl = root.querySelector('[data-keys-hint]');
    if (hl) hl.replaceChildren(...HINTS[style]());
    keyTexts.notes ||= [...root.querySelectorAll('[data-keys-note]')];   // kept: the outliner may move to the panels window
    for (const n of keyTexts.notes) n.replaceChildren(...NOTES[style][n.dataset.keysNote]());
  }

  // ---- messages ----
  function print(m) { ui.msg.textContent = m || ''; }
  /**
   * 0.5 DB.11 (dwg-dynamic.js, BimCraft's, copied): a DWG's dynamic blocks come in as their file shows them (the other
   * visibility states' objects are invisible there and left out); the import status names each, the states shown and the
   * others it has.
   */
  function dynamicNote(dwg) {
    if (!dwg) return '';
    const list = dynamicSummary(dwg).filter((d) => d.states.length);
    if (!list.length) return '';
    const one = (d) => t('app.import.dyn.one', { name: d.name, shown: d.shown.filter(([k]) => k).map(([k, n]) => k + ' ×' + n).join(', ') || '—', states: d.states.join(', ') });
    return ' ' + t('app.import.dyn', { list: list.slice(0, 6).map(one).join('; ') + (list.length > 6 ? '; …' : '') });
  }

  // ---- tools: buttons and pressed state ----
  const setTool = (name, arg) => {
    // 0.7: Model's tools work in the Model workspace (the others bring their own)
    if (ST.wsId !== 'model' && name !== 'select') { print(t('app.ws.model_tool', { ws: t(getWorkspace(ST.wsId).labelKey) })); return; }
    if (name !== 'select' && window.ccHost?.refusedAction('.mc-tools [data-tool="' + name + '"]')) return;   // MW.1813: a tool the host refuses, whatever asks
    tools.set(name, arg);
    ST.shell?.tool(name);   // 0.8 EG.23: lessons hear which tool ran
    for (const b of tearAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === name));
    ui.over.classList.toggle('is-select', name === 'select' || name === 'erase');
    ui.over.classList.toggle('is-orbit', name === 'orbit' || name === 'pan');
    if (name !== 'select') hideHint();
    rotAxisUi(name === 'rotate');
    ST.layouts?.refresh();
  };
  // 0.14 MW.328: Rotate's Axis choice (Auto / Edge / Two points) in the status bar, shown only while Rotate is the tool
  const rotAxisUi = (show) => {
    let w = root.querySelector('[data-rot-axis-wrap]');
    if (!w) {
      const tip = root.querySelector('[data-tip]'); if (!tip) return;
      w = document.createElement('label'); w.className = 'mc-rot-axis'; w.dataset.rotAxisWrap = ''; w.title = t('m3d.axis.title');
      const sel = document.createElement('select'); sel.className = 'mc-select'; sel.dataset.rotAxis = '';
      for (const k of ['auto', 'edge', 'two']) { const o = document.createElement('option'); o.value = k; o.textContent = t('m3d.axis.' + k); sel.append(o); }
      sel.addEventListener('change', () => { tools.rotAxis = sel.value; tools.tool?.cancel?.(); tools.tool?.reset?.(); host.overlay?.(null); host.tip?.(tools.tool?.hint || ''); ui.over.focus({ preventScroll: true }); });
      w.append(t('m3d.axis.label') + ' ', sel); tip.after(w);
    }
    w.hidden = !show;
  };
  // 0.14 MW.317: the Section box tool beside Section plane (a copy of its button, so it looks and acts the same)
  { const sp = root.querySelector('[data-tool="section"]'); if (sp && !root.querySelector('[data-tool="sectionbox"]')) {
    const nb = sp.cloneNode(true); nb.dataset.tool = 'sectionbox'; nb.removeAttribute('id'); nb.title = t('ui.tool.sectionbox.title'); nb.setAttribute('aria-label', t('ui.tool.sectionbox')); delete nb.dataset.titleSketchup;
    for (const n of nb.querySelectorAll('[data-i18n], span')) if (n.children.length === 0 && n.textContent.trim()) n.textContent = t('ui.tool.sectionbox');
    sp.after(nb); } }
  root.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => { setTool(b.dataset.tool); ui.over.focus({ preventScroll: true }); }));
  setTool('select');

  const { flip, choosePaint, texMats, renderLights } = mountPaintLights({
    ST, ui, model, cam, host, view, tools, print, setTool, scheduleInfo, root, selListeners, afterHistory, setWorkspace, ask, settings, persist,
    get t() { return t; },
    get colorLabel() { return colorLabel; }, set colorLabel(v) { colorLabel = v; },
  });



  mountShapeHandles({ ui, host, view, model, tools, t });
  const { hideHint, cursorEv, cancelStep, arrowStep, fineTurn, markTouch } = mountPointer({
    ST, ui, cam, host, view, tools, settings, blender, toggle, print, setTool, unhideEverything, eraseSelection, closeMenus, scheduleInfo, focusView, root,
    get openCtxMenu() { return openCtxMenu; },
    get act() { return act; },
    get selectAll() { return selectAll; },
    get stdView() { return stdView; },
    get setPresentation() { return setPresentation; },
    get setPreview() { return setPreview; },
    get sayLock() { return sayLock; },
    get finishTransform() { return finishTransform; },
    get frameSelection() { return frameSelection; },
    get perspBtn() { return perspBtn; },
    get stepScene() { return stepScene; },
    get isolateSelection() { return isolateSelection; },
    get hideSelection() { return hideSelection; },
    get syncTool() { return syncTool; },
    get stopPlay() { return stopPlay; },
    get t() { return t; },
  });

  // ---- the crosshair and pick box (cursor-mc.js), and the offset crosshair for fingers (touch-crosshair-ui.js) ----
  ST.xhair = mountCursor({ over: ui.over, tools, settings, cameraDragging: () => !!ST.camDrag });
  host.softDashed = () => !!ST.softDashed && !ST.presentation;   // 0.14 MW.237
  host.pivotMarks = () => ST.pivotMarks !== false;   // the faint crosses at turning points that were set
  host.heightPane = () => !!ST.heightPane;   // the see-through pane at a caught height
  host.pickRadius = () => ST.xhair.spec().pick;
  host.dimCover = () => { if (!view?.dimHide) return null; view.ensureCover(); return (id) => view.coverFor(id); };   // MW.1168
  installTouchCrosshair({
    root, over: ui.over, el, t, status: print, settingsDlg, onTouch: markTouch,
    view: { panBy: (dx, dy) => { cam.pan(dx, dy); view.invalidate(); }, zoomAt: (x, y, f) => { cam.zoomAt(1 / f, x, y); view.invalidate(); } },
    toggles: { prepend: (b) => root.querySelector('[data-mc-toggle="snap"]')?.before(b) },
    onEnter: () => { if (!tools.tool.finish?.()) tools.escape(); view.invalidate(); },
  });


  const { openCtxMenu, sayLock, finishTransform, syncTool, toolbarEl, wsSelect, placeMesh, curveObjectFrom, curveCtx, groupModCtx, modCtx } = mountContextMenu({
    ST, ui, model, cam, modEval, host, view, tools, print, hideHint, afterHistory, ctxDef, scheduleInfo, focusView, root,
    get act() { return act; },
    get frameSelection() { return frameSelection; },
    get t() { return t; },
    get tearAll() { return tearAll; },
  });
  softHost({ model, cam, tools, view, el, print, modEval, host, placeMesh, scheduleInfo, selectPlacement: (p) => ST.wsHost.selectPlacement(p), toModel: () => { if (ST.wsId !== 'model') setWorkspace('model'); } });
  furHost({ model, cam, view, tools, el, print, host, scheduleInfo, selectPlacement: (p) => ST.wsHost.selectPlacement(p), toModel: () => { if (ST.wsId !== 'model') setWorkspace('model'); } });
  growHost({ model, cam, view, el, print, modEval, host, scheduleInfo, selectPlacement: (p) => ST.wsHost.selectPlacement(p), parentPath: () => ST.wsHost.parentPath || host.path, toModel: () => { if (ST.wsId !== 'model') setWorkspace('model'); } });



  const { problemList, renderInfo, askText, printView, placeStarter, terrainFromSelection, terrainGridDialog, storeysDialog, scaleByDialog, scaleEachDialog, scatterCopiesDialog, gameSetDialog, wrapDialog, woodJointDialog, moldDialog, punchDialog, sweptSolidDialog, channelDialog, supportRibDialog, flexiLinksDialog, blockBuildDialog, pictureSolidDialog, vaseDialog, pictureFrameDialog, gridBinDialog, toolTrayDialog, text3dDialog } = mountInfo({
    ui, model, cam, host, view, tools, print, setTool, syncTool, curveObjectFrom, groupModCtx, afterHistory, ctxDef, unhideEverything, eraseSelection, makeGroup, meshInfo, convertToMesh, divideAsk, explodeSel, syncSectionMenu, closeMenus, scheduleInfo, tagSelection, focusView, root, setInfoTitle, download,
    get wsId() { return ST.wsId; },
    get wsHost() { return ST.wsHost; },
    get modelFormat() { return ST.modelFormat; },
    get solidsLib() { return solidsLib; },
    get t() { return t; },
    get unitWords() { return unitWords; },
    get colorLabel() { return colorLabel; },
  });
  host.askText = askText;   // 0.14 MW.416: Leader text asks for its words
  // 0.15 MW.691: files attached to the model, kept beside it (the file's `attachments`); each change is one undo step (sideStep)
  ST.attachments = [];
  ST.attach = mountAttachments({ t, say: (m) => print(m), owner: () => model.uid, list: () => ST.attachments, redraw: () => ST.renderAttach(),
    change: (label, next) => {
      const prev = ST.attachments;
      const set = (l) => () => { ST.attachments = l; model.version++; ST.renderAttach(); };   // the version: the autosave copy follows
      set(next)();
      model.sideStep(label, set(prev), set(next));   // no step while a preview or a live session is open: the change itself stays
      model.dirty = true; scheduleInfo();
    },
    download: (bytes, name, type) => getHost({ app: 'modelcraft' }).download(bytes, name, type), get desktop() { return !!getHost({ app: 'modelcraft' }).desktop; },
    classes: { note: 'mc-note', input: 'mc-input', button: 'btn-line btn-xs-cc', remove: 'btn-line btn-danger btn-xs-cc' } });
  ST.renderAttach = () => root.querySelector('[data-attach]')?.replaceChildren(ST.attach.block());
  ST.renderAttach();
  ST.objSets = mountObjectSets({ ST, model, host, view, print, askText, scheduleInfo, root });   // 0.14 MW.379: objects kept by name
  // 0.14 MW.274: the model's variables (value box and size fields, Model › Variables…)
  const variables = mountVariables({ ui, model, host, tools, view, print, t, focusView, changed: () => host.changed() });
  const { act, stalePrint, solidsLib, selectAll, hideSelection, isolateSelection, stdView, frameSelection, levelView } = mountActions({
    docData, get colorLabel() { return colorLabel; },   // 0.14 MW.247: Cut list
    openVariables: () => variables.open(),
    ST, ui, model, cam, host, view, tools, settings, setKeys, print, setTool, flip, choosePaint, hideHint, cursorEv, cancelStep, arrowStep, fineTurn, syncTool, wsSelect, placeMesh, curveCtx, modCtx, askText, text3dDialog, scaleByDialog, scaleEachDialog, scatterCopiesDialog, gameSetDialog, wrapDialog, woodJointDialog, moldDialog, punchDialog, sweptSolidDialog, channelDialog, supportRibDialog, flexiLinksDialog, blockBuildDialog, pictureSolidDialog, vaseDialog, pictureFrameDialog, gridBinDialog, toolTrayDialog, storeysDialog, terrainFromSelection, terrainGridDialog, setWorkspace, afterHistory, ctxDef, unhideEverything, eraseSelection, makeGroup, explodeSel, allShown, zoomExtents, closeMenus, scheduleInfo, download, base, focusView, ask, openModelInfoDialog, openPreferences, confirmDiscard, root,
    get newModel() { return newModel; },
    get fileHost() { return fileHost; },
    get OPEN_TYPES() { return withAddonTypes(OPEN_TYPES); },   // 0.14 CVT.3: plus the kinds of file add-ons open (api.files.importer)
    get openFromHost() { return openFromHost; },
    get openWithoutPoints() { return openWithoutPoints; },   // MW.731
    get saveModel() { return saveModel; },
    get saveAs() { return saveAs; },
    get importSketchPhoto() { return importSketchPhoto; },
    get furnishSelected() { return furnishSelected; },
    get IMPORT_TYPES() { return withAddonTypes(IMPORT_TYPES); },
    get importFile() { return importFile; },
    get t() { return t; },
  });
  ST.groupBool = mountGroupBool({ model, host, solidsLib, print, t, afterHistory });   // 0.14 MW.514
  setMeshHooks(ST.groupBool.hooks);
  host.meshParts = mountMeshParts({ model, host, print, ask, settle: () => view.settle(), refresh: () => { scheduleInfo(); view.invalidate(); } });   // 0.15: Separate / Combine meshes
  /** Open workspace `id` (Model's own groups hide in the others; the workspace's show). → false when it refused. */
  function setWorkspace(id) {
    const to = getWorkspace(id);
    if (!to || id === ST.wsId) { wsSelect.value = ST.wsId; return !!to && id === ST.wsId; }
    if (tools.tool.busy) tools.escape();
    getWorkspace(ST.wsId)?.exit?.(ST.wsHost);
    ST.wsId = id;
    root.dataset.activeWorkspace = id;
    for (const g of toolbarEl.querySelectorAll(':scope > .mc-tool-group')) {
      if (g.dataset.workspaceGroup) g.hidden = g.dataset.workspaceGroup !== id;
      else if (MODEL_GROUPS.includes(g.getAttribute('aria-label'))) g.hidden = id !== 'model';
    }
    wsSelect.value = id;
    if (to.enter && to.enter(ST.wsHost) === false) { ST.wsId = 'model'; return setWorkspace('model') && false; }
    if (id === 'model') { tools.set('select'); for (const b of tearAll('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === 'select')); }
    scheduleInfo(); view.invalidate(); ST.layouts?.refresh();
    return true;
  }
  function afterHistory() {
    stalePrint();
    ST.bimLink?.sync();   // 0.11 SU.1814: the surroundings follow the linked groups (an undo takes one away)
    if (!model.context(host.path)) host.path = [];
    while (isStacked(model.context(host.path)?.def)) host.path.pop();   // 0.8 GH.2: undo or a Bake can leave you inside a level that is read-only
    const def = model.context(host.path).def;
    host.sel = host.sel.filter((s) => (s.t === 'e' ? def.edges.has(s.id) : s.t === 'f' ? def.faces.has(s.id) : s.t === 'i' ? def.insts.has(s.id) : s.t === 'd' ? model.dims.has(s.id) : s.t === 's' ? model.sections.has(s.id) : model.guides.has(s.id)));
    ST.sceneIndex = Math.min(ST.sceneIndex, model.scenes.length - 1);
    if (typeof syncSectionMenu === 'function') syncSectionMenu();
    showUnits();   // a restore point, Revert, or Undo of one can bring another length unit: the status bar's box follows
    scheduleInfo(); view.invalidate();
  }
  function ctxDef() { return model.context(host.path).def; }
  function unhideEverything() {
    if (!hiddenCount(model)) { print(t('app.unhide.none')); return; }
    const n = model.change(t('ui.editmenu.unhide_all'), (m) => unhideAll(m), model.holding(null));
    print(t('app.unhide.done', { n }));
    scheduleInfo(); view.invalidate();
  }
  function eraseSelection() {
    if (!host.sel.length) return;
    const sel = host.sel;
    try {
      model.change(t('app.undo.erase'), (m) => {
        const def = m.context(host.path).def;
        eraseSel(def, sel.filter((s) => s.t !== 'g' && s.t !== 'd' && s.t !== 's'));
        for (const s of sel) if (s.t === 'g') m.guides.delete(s.id);
        for (const s of sel) if (s.t === 'd') m.dims.delete(s.id);
        for (const s of sel) if (s.t === 's') m.deleteSection(s.id);
        m.purge();
      }, [model.context(host.path).def.id]);
    } catch (e) { if (e?.locked) return; throw e; }   // 0.14 MW.470: an object in a locked folder: refused, said on the status line
    host.setSel([]);
    view.invalidate();
  }
  /** Is placement iid of the open context a shelf cutter still marked as a hole? */
  const holeAt = (iid) => String(model.def(ctxDef().insts.get(iid)?.def)?.starter || '').startsWith('beginner-hole');
  const cutterAt = (iid) => holeAt(iid) && !!model.def(ctxDef().insts.get(iid).def).shape;
  async function groupCut(iids) {
    const path = host.path.slice();
    try {
      print(t('app.solid.loading'));
      const [C, L, { shWord }] = await Promise.all([import('./shapes-shelf-cut.js'), import('./solids.js'), import('./shapes-shelf-words.js')]);
      const M = await L.manifold(), split = C.cutSplit(model, model.context(path).def, iids);
      const r = L.solidOp(M, model, path, 'subtract', split.solids, split.holes);
      host.setSel(r.iids.map((id) => ({ t: 'i', id })));
      print(shWord('sh.cut.done'));
    } catch (err) { print(err.message); }
    afterHistory();
    host.changed();
  }
  function makeGroup(kind) {
    const sel = host.sel.filter((s) => s.t !== 'g' && s.t !== 'd' && s.t !== 's');
    if (!sel.length) { print(t('app.group.none')); return; }
    // 0.16 MW.1718: a cutter from the Shapes shelf grouped with a solid cuts it (shapes-shelf-cut.js)
    if (kind === 'group' && sel.length > 1 && sel.every((s) => s.t === 'i') && sel.some((s) => cutterAt(s.id)) && sel.some((s) => !holeAt(s.id))) { groupCut(sel.map((s) => s.id)); return; }
    // a selected face brings its edges; a lone edge selection brings everything connected to it? No: exactly what is selected.
    const iid = model.change(kind === 'group' ? t('app.undo.make_group') : t('app.undo.make_component'), (m) => m.makeGroup(m.context(host.path).def, sel, kind), [model.context(host.path).def.id]);
    if (iid) {
      host.setSel([{ t: 'i', id: iid }]);
      const d = model.def(ctxDef().insts.get(iid).def);
      print(t(kind === 'group' ? 'app.group.done' : 'app.component.done', { name: d.name }));
      host.changed();   // MW.780: a running lesson ticks its group step at once
    }
  }
  // ---- meshes (0.7 MD.1) ----
  /** Entity info for a mesh placement: its counts and size, Convert to geometry, Explode, Make unique. */
  function meshInfo(d, inst, iid, counts, { row, btn, notes, u, lenBox }) {
    const src = d.curve || d.soft || d.grow ? d.shown : d.mesh, I = src.info();   // a curve object (MD.6): what it makes
    row(t('app.info.mesh.faces'), String(I.faces));
    row(t('app.info.mesh.verts'), String(I.verts));
    row(t('app.info.mesh.edges'), String(I.edges));
    row(t('app.info.solid'), I.closed ? t('app.yes') : t('app.no'));
    const m = inst.m, k = Math.cbrt(Math.abs(m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2])));
    const exact = I.closed ? exactDef(d) : null;   // a cylinder or a tube: from its true circles, not its flat sides
    if (I.closed) row(t(exact ? 'app.info.volume.curve' : 'app.info.volume'), formatVolume((exact ? exact.volume : I.volume) * k * k * k, u));
    const bb = src.bounds();
    const sc = [0, 1, 2].map((q) => Math.hypot(m[q * 4], m[q * 4 + 1], m[q * 4 + 2]));
    // 0.16 MW.1265: a studded brick takes a typed size: it is made again in the nearest whole studs or plates
    const brick = lenBox && wholeShape(model, ctxDef(), iid);
    if (bb) [t('app.info.width'), t('app.info.depth'), t('app.info.height')].forEach((lb, q) => {
      const size = (bb.max[q] - bb.min[q]) * sc[q];
      if (!brick) { row(lb, formatLength(size, u)); return; }
      lenBox(lb, 'mc-size' + q, size, (L) => {
        const out = model.change(t('m3d.undo.scale'), (mm) => wholeType(mm, mm.context(host.path).def, iid, q, L));
        scheduleInfo(); view.invalidate();
        return out && { line: wholeLine(out.made, t) };
      });
    });
    if (!I.closed && I.boundary) notes.push(el('p', { className: 'mc-note' }, t('app.info.mesh.open', { n: I.boundary })));
    if (d.curve) {
      btn(t('app.info.curve.edit'), () => { ST.wsHost.meshPath = [...host.path, iid]; setWorkspace('curve'); });
      btn(t('app.info.curve.to_mesh'), () => { curveToMesh(ST.wsHost, d.id); scheduleInfo(); view.invalidate(); });
    }
    btn(t('app.info.mesh.to_geometry'), () => {
      const id = model.change(t('app.undo.mesh_to_geometry'), (mm) => mm.fromMesh(d.id));
      print(t('app.mesh.to_geometry.done', { name: model.def(id)?.name || '' }));
      scheduleInfo(); view.invalidate();
    });
    if (exactArrowOf(model, host.path, iid)) btn(t('sh.exact.make'), () => makeExactBody({ model, path: host.path.slice(), iid, print }));
    btn(t('app.info.explode'), explodeSel);
    if (d.soft) btn(t('app.soft.to_mesh'), () => softToMesh(d.id));
    if (!d.curve && !d.soft && !d.grow && !d.lattice) btn(t('app.mesh.parts.separate'), () => host.meshParts.separate());
    if ((counts.get(d.id) || 0) > 1) btn(t('app.info.make_unique'), () => { model.change(t('app.info.make_unique'), (mm) => mm.makeUnique(mm.context(host.path).def, iid), [model.context(host.path).def.id]); scheduleInfo(); });
    if (d.curve) notes.push(curvePanel(curveCtx(d.id)));   // 0.7 MD.6
    if (d.soft) notes.push(softSection(d.id, [...host.path, iid]));
    if (d.grow) notes.push(growSection(d.id));
    if (d.fur) notes.push(furSection(d.id, [...host.path, iid]));
    if (!d.lattice) notes.push(modPanel(modCtx(d.id)));   // 0.7 MD.3
  }
  /** Turn the selected group or component into a mesh (every placement of it), one undo step. */
  function convertToMesh(iid) {
    let r;
    try { r = model.change(t('app.undo.to_mesh'), (mm) => mm.toMesh(mm.context(host.path).def, iid)); } catch (e) { print(e.message); return; }
    const I = model.def(r.def).mesh.info();
    print(t('app.mesh.convert.done', { faces: I.faces, verts: I.verts }) + (r.loose ? ' ' + t('app.mesh.convert.loose', { n: r.loose }) : ''));
    scheduleInfo(); view.invalidate();
  }

  /** Entity info › Divide… (0.7 MC-DIVIDE): ask how many parts (works with no keyboard shortcut, on a tablet too). */
  async function divideAsk() {
    const txt = await askText(t('app.divide.h'), t('app.divide.label'), '2');
    if (txt === null || txt === undefined) return;
    const n = Number(String(txt).trim().replace(/^\//, '').replace(/s$/i, ''));
    if (!Number.isInteger(n) || n < 2 || n > 1000) { print(t('m3d.model.divide_count', { max: 1000 })); return; }
    tools.divideSel(n);
    scheduleInfo(); view.invalidate();
  }

  function explodeSel() {
    const insts = host.sel.filter((s) => s.t === 'i');
    if (!insts.length) { print(t('app.explode.none')); return; }
    if (insts.some((s) => isStacked(model.def(ctxDef().insts.get(s.id)?.def)))) { print(t('m3d.model.mods_bake_first')); return; }   // 0.8 GH.2
    const out = model.change(t('app.undo.explode'), (m) => {
      const def = m.context(host.path).def;
      const all = [];
      for (const s of insts) all.push(...m.explode(def, s.id));
      return all;
    }, [model.context(host.path).def.id]);
    host.setSel(out || []);
  }
  /** What there is to look at: the model, and what so far is only in the Surfaces panel. */
  function allShown() { return shownBox(model, ST.surfaces); }
  function zoomExtents() {
    cam.fit(allShown());
    viewports.fitOthers();   // 0.9 RH.1: every view of a four-view window
    view.invalidate();
  }

  // 0.14 MW.267: scene pictures (hover card, list views, View > Scene tabs)
  ST.scenePics = mountScenePictures({ ST, root, model, view, ui, tools, t: (k, v) => t(k, v), print, settings, persist, renderScenes, scheduleInfo: () => scheduleInfo(), closeMenus: () => closeMenus() });
  window.modelcraft.scenePics = ST.scenePics;
  const { perspBtn, setPresentation, setPreview, secPlanesBtn, secCutsBtn, startStyle, styleToUi } = mountViewMenu({
    ST, $, ui, model, cam, allShown, MC_UNITS, host, view, tools, viewports, print, afterHistory, syncSectionMenu, closeMenus, renderScenes, root, settings,
    get stepScene() { return stepScene; },
    get t() { return t; },
  });
  // 0.13 MW.117: Speed meter (speed-meter-ui.js): off to start, the choice kept in the settings store on this computer
  view.lod = createViewLod({ view, t: (k, v) => t(k, v), print });   // MW.716
  view.lod.set(settings.viewLod);
  speedMeterCtl = mountSpeedMeter({ view, stage: ui.stage, t: (k, v) => t(k, v), print, button: $('[data-speed-meter]'), on: settings.speedMeter, onChange: (on) => { settings.speedMeter = on; persist(); } });
  // 0.14 MW.156: View > Float a view (float-view-mc.js). The views' cameras, names and styles are kept in the file's `view.floats`.
  ST.floats = mountFloatViews({ view, cam, bbox: allShown, t: (k, v) => t(k, v), popout, say: print, button: $('[data-float-view]'), list: $('[data-float-list]'), stage: ui.stage, closeMenus: () => closeMenus(),
    hit: (r) => { if (settings.orbitAt !== 'cursor') return null; const d = host.scene().hit(r)?.t; return Number.isFinite(d) ? [r.o[0] + r.d[0] * d, r.o[1] + r.d[1] * d, r.o[2] + r.d[2] * d] : null; },
    wheel: wheelFactor, action: action3d, scroll: () => settings.scroll });
  window.modelcraft.floats = ST.floats;
  function syncSectionMenu() { secPlanesBtn.setAttribute('aria-checked', String(model.sectionView.planes)); secCutsBtn.setAttribute('aria-checked', String(model.sectionView.cuts)); }
  function closeMenus() { for (const d of root.querySelectorAll('details.mc-menu[open]')) d.open = false; }


  const { stopPlay, stepScene, goScene, openVideo, updateScene, lockScene, renameScene, deleteScene, duplicateScene } = mountScenes({
    ST, $, ui, model, cam, host, view, tools, print, askText, perspBtn, setPresentation, syncSectionMenu, closeMenus, styleToUi, renderScenes, scheduleInfo, download, base, root,
    loadPhotoMatch,
    get t() { return t; },
  });
  // 0.13 MW.23: Match photo (photo-match-mc.js), loaded on first use or when a photo scene is chosen
  ST.photoMatch = null; ST.photoMatchLoading = null;
  function loadPhotoMatch() {
    ST.photoMatchLoading ??= import('./photo-match-mc.js').then(({ mountPhotoMatch }) => {
      ST.photoMatch = mountPhotoMatch({ root, ST, model, cam, view, ui, viewports, t, print, closeMenus, renderScenes });
      window.modelcraft.photoMatch = ST.photoMatch;
      return ST.photoMatch;
    });
    return ST.photoMatchLoading;
  }
  root.querySelector('[data-match-photo]')?.addEventListener('click', () => { closeMenus(); loadPhotoMatch().then((pm) => pm.start()); });
  function renderScenes() {
    ui.scenes.replaceChildren();
    model.scenes.forEach((s, i) => {
      const li = el('li', { className: i === ST.sceneIndex ? 'is-cur' : '' },
        el('button', { type: 'button', className: 'mc-scene-go', title: t('app.scene.go.title'), onclick: () => goScene(i) }, s.name),
        el('span', { className: 'mc-scene-acts' },
          s.photo ? el('button', { type: 'button', className: 'mc-icon btn-icon-cc', 'data-scene-editmatch': '', title: t('app.pm.edit.title'), 'aria-label': t('app.pm.edit.aria', { name: s.name }), onclick: () => loadPhotoMatch().then((pm) => pm.edit(i)) }, el('i', { className: 'bi bi-crosshair', 'aria-hidden': 'true' })) : null,
          el('button', { type: 'button', className: 'mc-icon btn-icon-cc', title: t('app.scene.update.title', { name: s.name }), 'aria-label': t('app.scene.update.aria', { name: s.name }), onclick: () => updateScene(i) }, el('i', { className: 'bi bi-arrow-repeat', 'aria-hidden': 'true' })),
          el('button', { type: 'button', className: 'mc-icon btn-icon-cc', 'data-scene-lock': '', 'aria-pressed': String(!!s.lock), title: t(s.lock ? 'app.scene.unlock.title' : 'app.scene.lock.title'), 'aria-label': t('app.scene.lock.aria', { name: s.name }), onclick: () => lockScene(i, !s.lock) }, el('i', { className: s.lock ? 'bi bi-lock-fill' : 'bi bi-unlock', 'aria-hidden': 'true' })),
          el('button', { type: 'button', className: 'mc-icon btn-icon-cc', title: t('app.scene.rename'), 'aria-label': t('app.scene.rename.aria', { name: s.name }), onclick: () => renameScene(i) }, el('i', { className: 'bi bi-pencil', 'aria-hidden': 'true' })),
          el('button', { type: 'button', className: 'mc-icon btn-icon-cc', 'data-scene-duplicate': '', title: t('app.scene.duplicate'), 'aria-label': t('app.scene.duplicate.aria', { name: s.name }), onclick: () => duplicateScene(i) }, el('i', { className: 'bi bi-copy', 'aria-hidden': 'true' })),
          el('button', { type: 'button', className: 'mc-icon btn-icon-cc', title: t('app.scene.delete'), 'aria-label': t('app.scene.delete.aria', { name: s.name }), onclick: () => deleteScene(i) }, el('i', { className: 'bi bi-trash', 'aria-hidden': 'true' }))));
      ui.scenes.append(li);
    });
    ui.scenesEmpty.hidden = model.scenes.length > 0;
    ui.sceneNav.hidden = model.scenes.length === 0;
    ui.scenebar.hidden = model.scenes.length === 0 || ST.sceneTabs === false;
    ui.scenebar.replaceChildren(...model.scenes.map((s, i) => el('button', { type: 'button', 'aria-current': String(i === ST.sceneIndex), onclick: () => goScene(i) }, s.name, s.lock ? el('i', { className: 'bi bi-lock-fill mc-scene-lockmark', role: 'img', 'aria-label': t('app.scene.locked.tab') }) : null)));
    ST.scenePics.drawn();   // 0.14 MW.267: pictures, marks and the hover card
  }

  const { renderToolbar, fireSel, renderScenesIfChanged, renderTree, renderComps, renderTags, showUnits } = mountTree({
    ST, ui, model, selListeners, host, view, tools, print, setTool, afterHistory, ctxDef, renderScenes, scheduleInfo, root,
    get t() { return t; },
    get unitWords() { return unitWords; },
  });
  // the panels wait while a tool previews (a drag): they show the model once it is put down, not on every frame
  function scheduleInfo() { if (!ST.infoTimer) ST.infoTimer = requestAnimationFrame(() => { ST.infoTimer = 0; ST.groupBool?.sync(); if (model.previewing && !ST.wsHost?.inflate) return;   // 0.13 MW.84: Inflate is open: its panel draws while its preview runs
     renderToolbar(); renderInfo(); renderTree(); renderComps(); renderTags(); ST.objSets?.sync(); renderScenesIfChanged(); renderLights(); ST.layouts?.refresh(); fireSel(); }); }



  /** Give the selected groups and components tag `name` ('' = untagged). */
  function tagSelection(name) {
    const iids = host.sel.filter((s) => s.t === 'i').map((s) => s.id);
    if (!iids.length) return;
    model.change(t('app.undo.tag_set'), (m) => m.setTag(m.context(host.path).def, iids, name || null), [model.context(host.path).def.id]);
    if (name && model.tag(name)?.hidden) { host.setSel(host.sel.filter((s) => s.t !== 'i')); print(t('app.tag.set_hidden', { name })); }
    else print(name ? t('app.tag.set', { name, n: iids.length }) : t('app.tag.unset', { n: iids.length }));
    ST.tagsDrawn = ''; afterHistory();
  }



  const { newModel, fileHost, OPEN_TYPES, IMPORT_TYPES, offerAddons, modelData, modelText, modelTextAsync, baseTextChecked, exportInWorker, saveAs, saveModel } = mountFileSave({
    ST, ui, model, cam, docData, applyFormat, newUnits, host, view, viewports, tools, print, setTool, startStyle, styleToUi, renderScenes, scheduleInfo, showUnits, base, ask,
    get adoc() { return adoc; },
    get t() { return t; },
  });
  function download(bytes, name, type) { return fileHost.download(bytes instanceof Blob || typeof bytes === 'string' ? bytes : new Blob([bytes], { type }), name, type); }
  function base() { return ST.fileName.replace(/\.(modelcraft|json|usd|usda|usdc|usdz)$/i, '') || t('app.file.untitled'); }
  // ---- 0.8 SU.747b (round 3, model_PART_3): NURBS curves and surfaces — the shared Surfaces panel (nurbs-ui/) over cc-nurbs (nurbs/),
  // ModelCraft's adapter surfaces-mc.js. Loaded on first use, or at once when an opened file carries a patch set (addons.nurbs). ----
  ST.surfaces = null; ST.surfacesLoading = null;
  const surfBox = root.querySelector('[data-nurbs]');
  function openSurfaces() {
    ST.surfacesLoading ??= Promise.all([import('./surfaces-mc.js'), import('./print-mc.js')]).then(([{ mountSurfacesMc }, PM]) => {
      ST.surfaces = mountSurfacesMc({ box: surfBox, model, view, cam, tools, docData, t, print, base, afterDraw, over: ui.over, redrawn: scheduleInfo, bake: bakeNodeMeshes,   // 0.9 DC.54: solids → model groups
        scan: () => { const tr = PM.printTriangles(model, { path: host.path, sel: host.sel }).tris; return tr.length ? { positions: Float64Array.from(tr.flatMap((q) => q.p.flat())), indices: Uint32Array.from({ length: tr.length * 3 }, (_, i) => i) } : null; },   // 0.9 SU.1082: the selection (or everything shown) is the scan, in mm
        cage: () => PM.cageQuads(model, { path: host.path, sel: host.sel }),   // 0.9 D9.8: the selected mesh's quads, for SubD cage to exact surfaces
        save: (name, text, type) => download(new Blob([text], { type }), name, type),
        open: async (exts) => { const [f] = await fileHost.openFile({ types: [{ description: t('nurbs.ui.title'), extensions: exts }] }).catch(() => []); return f ? { name: f.name, text: /\.3dm$/i.test(f.name) ? '' : await f.text(), file: f } : null; } });
      window.modelcraft.surfaces = ST.surfaces;
      return ST.surfaces;
    });
    return ST.surfacesLoading;
  }
  root.querySelector('[data-nurbs-open]')?.addEventListener('click', () => openSurfaces());
  window.modelcraft.openSurfaces = openSurfaces;   // 0.9 DC.54: SuperCad Studio's Surfaces panel sends its patch set into this session (surfaces.session.importDoc: one undo step there)
  { const nd = docData.forAddon('nurbs'); nd.onOpen(() => { if (!ST.surfaces && nd.data('doc')) openSurfaces(); }); }
  // ---- 0.13 ORS4.40: reference pictures on a plane (refpic-mc.js over lib/refpic). Loaded on first use, or at once when an opened file carries pictures (addons.refpics). ----
  ST.refpics = null; ST.refpicsLoading = null;
  function openRefPics() {
    ST.refpicsLoading ??= import('./refpic-mc.js').then(({ mountRefPics }) => {
      ST.refpics = mountRefPics({ box: root.querySelector('[data-refpic]'), model, host, view, cam, tools, docData, t, print, askText });
      window.modelcraft.refpics = ST.refpics;
      return ST.refpics;
    });
    return ST.refpicsLoading;
  }
  root.querySelector('[data-refpic-open]')?.addEventListener('click', () => openRefPics());
  root.querySelector('[data-refpic-menu]')?.addEventListener('click', () => { closeMenus(); openRefPics().then(() => { const s = root.querySelector('[data-refpic-sec]'); try { window.ccAutoFocus?.get('auto-modelcraft-right')?.reveal('refpic', true); } catch { /* folding is a convenience */ } s?.scrollIntoView({ block: 'nearest' }); }); });
  { const rd = docData.forAddon('refpics'); rd.onOpen(() => { if (!ST.refpics && rd.data('list')) openRefPics(); }); }
  // ---- MW.1363: trace over a moving picture (trace-frames-ui.js). Loaded on first use, or at once when an opened file carries a tracing (addons.trace). ----
  ST.trace = null; ST.traceLoading = null;
  function loadTrace() {
    ST.traceLoading ??= import('./trace-frames-ui.js').then(({ mountTrace }) => {
      ST.trace = mountTrace({ root, stage: ui.stage, model, host, view, cam, tools, docData, t, print, download, base, parseLength, formatLength, zoomExtents });
      window.modelcraft.trace = ST.trace;
      return ST.trace;
    });
    return ST.traceLoading;
  }
  ST.openTrace = () => loadTrace().then((x) => x.open());
  { const tr = docData.forAddon('trace'); tr.onOpen(() => { if (!ST.trace && tr.data('list')) loadTrace().then(() => view.invalidate()); }); }
  // ---- MW.534: Map under the model (map-under-mc.js). Loaded on first use, or at once when an opened file carries a map (`mapUnder`). ----
  ST.mapUnder = null; ST.mapUnderRaw = null; ST.mapUnderLoading = null;
  ST.loadMapUnder = () => {
    ST.mapUnderLoading ??= import('./map-under-mc.js').then(({ mountMapUnder }) => {
      const mu = mountMapUnder({ root, stage: ui.stage, model, view, t, print, origin: () => ST.modelSite?.origin || null, afterHistory, focusView, afterPlace: ({ empty }) => { if (empty) zoomExtents(); view.invalidate(); } });
      mu.load(ST.mapUnderRaw);
      ST.mapUnder = mu; view.underlay = mu.sync; window.modelcraft.mapUnder = mu; view.invalidate();
      return mu;
    });
    return ST.mapUnderLoading;
  };
  // ---- 0.8 DC.54 (round 3, nodes_PART_3): the node editor — wire numbers into points, curves and surfaces; every node is also a line of script.
  // The shared window (assets/js/app-nodes.js) over cc-nodes (nodes/), ModelCraft's adapter nodes-mc.js. Loaded on first use, or at once when an
  // opened file carries a graph (addons.nodes). ----
  ST.nodesEd = null; ST.nodesLoading = null;
  /** Bake to model (the node window's button): each mesh (mm, Z up) becomes a mesh group in the open context, all in ONE undo step.
   *  MW.1742: a mesh may bring a colour per triangle (paint), a tag and a hidden state (surfaces-bake-mc.js); me.unseen says why it does not show. */
  function bakeNodeMeshes(meshes) {
    const ctxId = model.context(host.path).def.id;
    let tagged = false;
    const out = model.change(t('nodes.bake.undo'), (m) => {
      const made = [];
      for (const me of meshes) {
        const P = me.positions, polys = [];
        for (let i = 0; i + 2 < me.indices.length; i += 3) {
          const pts = [0, 1, 2].map((k) => { const v = me.indices[i + k] * 3; return [P[v] / 1000, P[v + 1] / 1000, P[v + 2] / 1000]; });
          const color = me.paint?.[i / 3];
          polys.push(color ? { loops: [pts], color } : pts);
        }
        const def = meshDef(m, polys, me.name);
        const into = m.context(host.path).def, iid = m.place(into, def.id, ident());
        if (me.tag || me.hidden) { me.unseen = markBaked(m, into, iid, me); tagged = tagged || !!me.tag; }
        made.push(def);
      }
      return made;
    }, [ctxId]);
    if (tagged) { ST.tagsDrawn = ''; afterHistory(); }   // the Tags panel lists the new tag
    return out;
  }
  function openNodes() {
    ST.nodesLoading ??= import('./nodes-mc.js').then(({ mountNodesMc }) => mountNodesMc({ parent: root, view, docData, t, bake: bakeNodeMeshes, status: print })).then((n) => { ST.nodesEd = n; window.modelcraft.nodes = n; return n; });
    return ST.nodesLoading.then((n) => { n.show(); return n; });
  }
  root.querySelector('[data-nodes-open]')?.addEventListener('click', () => openNodes());
  { const nd = docData.forAddon('nodes'); nd.onOpen(() => { if (!ST.nodesEd && nd.data('graph')) openNodes().then((n) => n.hide()); }); }
  // spikes (0.5): menu items that show only with ?spike=<name> in the address (lab experiments, never on by default)
  { const sp = new URLSearchParams(location.search).get('spike'); root.querySelectorAll('[data-spike]').forEach((b) => { b.hidden = b.dataset.spike !== sp; }); }
  mountExport({
    ST, ui, model, cam, host, view, tools, print, printView, closeMenus, openVideo, download, base, modelText, exportInWorker, saveAs, root, ask,
    get print3d() { return print3d; },
    scenesChanged: () => renderScenes(),   // 0.14 MW.390: the Render dialog's ready cameras add scenes
    afterHistory: () => afterHistory(),   // 0.16: the line drawing dialog keeps its pens with the model
    get t() { return t; },
    get unitWords() { return unitWords; },
  });

  const { openPrintTool, print3d } = mountPrintCheck({
    ST, ui, model, cam, host, view, afterDraw, settings, print, setTool, problemList, act, afterHistory, download, base, focusView, ask, root, selListeners,
    get guideBox() { return guideBox; },
    get closeGuide() { return closeGuide; },
    get syncGuide() { return syncGuide; },
    get t() { return t; },
  });

  const { guideBox, syncGuide, closeGuide } = mountGuide({
    ST, ui, model, host, blender, kb, print, setTool, hideHint, closeMenus, openPrintTool, print3d, focusView, confirmDiscard, root,
    get openFile() { return openFile; },
    get t() { return t; },
    get lx() { return lx; },
  });

  const { bytesOf, openFromHost, firstOf, openFile, openWithoutPoints } = mountFileOpen({
    ST, ui, model, cam, docData, applyFormat, host, view, viewports, tools, print, setTool, texMats, hideHint, afterHistory, zoomExtents, perspBtn, styleToUi, renderScenes, scheduleInfo, showUnits, fileHost, offerAddons, confirmDiscard,
    get importFile() { return importFile; },
    get adoc() { return adoc; },
    get t() { return t; },
  });

  const { furnishSelected, importSketchPhoto, importFile } = mountImport({
    model, host, tools, print, dynamicNote, hideHint, afterHistory, ctxDef, zoomExtents, fileHost, bytesOf, ask, download, cam, view,
    get tagsDrawn() { return ST.tagsDrawn; }, set tagsDrawn(v) { ST.tagsDrawn = v; },
    get skipped() { return skipped; },
    get t() { return t; },
    get reduceSettings() { return settings; }, setReduceSettings: (o) => { for (const [k, v] of Object.entries(o)) settings[k] = v; persist(); applySettings(); },   // 0.14 MW.512
    get acisQuality() { return settings.acisQuality; }, setAcisQuality: (c) => setSetting('acisQuality', cleanChoice(c)),   // MW.88
  });
  // ---- 0.8 DC.117 (session `cabinetcraft_hosts`): the model host add-ons reach through api.model (assets/js/addons.js, API 1.4): read the model, put display bodies in it (one undo
  // step, a tagged group of real faces: addon-bodies-mc.js), and the room the selected floor face makes (furnish-mc.js roomOfFace / openingsNear, as Furnish a room uses them).
  {
    window.ccAddonModel = {
      current: () => ({ name: ST.fileName }),
      read: (fn) => fn(model),
      // add-on API 1.7 (0.14 MW.507): one click on the model (addon-pick-mc.js), back to the Select tool afterwards
      async pickPoint(opts) { const P = await import('./addon-pick-mc.js'); return P.pickOnModel(tools, opts); },
      async addBodies(owner, group, bodies, opts = {}) {
        const AB = await import('./addon-bodies-mc.js');
        const r = AB.placeBodies(model, { owner, ownerName: opts.ownerName, group, bodies, name: opts.name, label: opts.label || (opts.ownerName || owner), at: opts.at || [0, 0, 0] });
        ST.tagsDrawn = ''; afterHistory();
        return r.count;
      },
      async removeBodies(owner, group, opts = {}) {
        const AB = await import('./addon-bodies-mc.js');
        const was = AB.removeBodies(model, { ownerName: opts.ownerName, group, label: opts.label || (opts.ownerName || owner) });
        if (was) { ST.tagsDrawn = ''; afterHistory(); }
        return was;
      },
      // 0.12 DOME.13: hide / show an add-on's own groups (or the sub-group of one `in` name) through ModelCraft's own hide: the Outliner's eye icons stay true
      setVisible(owner, ids, visible, opts = {}) {
        const AB = addonBodiesLoaded; if (!AB) return 0;
        const n = AB.setVisible(model, { ownerName: opts.ownerName, ids, visible: !!visible, label: opts.label || ctxLabel(visible) });
        ST.tagsDrawn = ''; afterHistory();
        return n;
      },
      bodies: (owner) => { const AB = addonBodiesLoaded; return AB ? AB.listBodies(model, owner, window.ccAddons?.list?.().find((a) => (a.manifest && a.manifest.id) === owner)?.manifest?.name) : []; },
      async rooms() {
        const s = host.sel.length === 1 && host.sel[0].t === 'f' ? host.sel[0] : null;
        const F = await import('./furnish-mc.js');
        const room = s && F.roomOfFace(model, host.path, s.id);
        if (!room) return [];
        const open = F.openingsNear(model, room);
        return [{ name: ST.fileName, poly: room.poly, holes: room.holes, z: Math.round(room.z * 1000), area: room.area * 1e6, doors: open.doors, windows: open.windows }];
      },
    };
    let addonBodiesLoaded = null;
    const ctxLabel = (visible) => t(visible ? 'app.undo.unhide' : 'app.undo.hide');
    import('./addon-bodies-mc.js').then((m) => { addonBodiesLoaded = m; }).catch(() => {});
  }
  // MW.593: component kinds from add-ons place and rebuild through this page (component-kinds-mc.js)
  mountKinds({ model, host, tools, setTool, print, scheduleInfo, afterHistory });
  mountHatches({ scheduleInfo });   // 0.16 MW.1103
  const skipped = (rep) => {
    const s = rep && rep.skipped ? Object.entries(rep.skipped).filter(([, n]) => n) : [];
    return s.length ? ' ' + t('app.import.skipped', { list: s.map(([k, n]) => n + ' ' + k).join(', ') }) : '';
  };

  // drop
  ST.dragDepth = 0;
  ui.stage.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types?.includes('Files')) { ST.dragDepth++; ui.drop.hidden = false; e.preventDefault(); } });
  ui.stage.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
  ui.stage.addEventListener('dragleave', () => { if (--ST.dragDepth <= 0) { ST.dragDepth = 0; ui.drop.hidden = true; } });
  ui.stage.addEventListener('drop', async (e) => {
    e.preventDefault();
    ST.dragDepth = 0; ui.drop.hidden = true;
    const files = await fileHost.fromDrop(e.dataTransfer);
    await openFromHost(firstOf(files), { others: files });
  });

  // ---- dialogs ----
  function focusView() { if (document.activeElement === ui.over) ui.over.blur(); ui.over.focus({ preventScroll: true }); }
  function ask({ title, text, body, buttons, cls, focus = 'cancel' }) {   // cls: an extra class for the dialog (FX.641: the print check's wide, scrolling one); focus: the button that has it at first
    return new Promise((done) => {
      const dlg = el('dialog', { className: 'mc-dialog' + (cls ? ' ' + cls : ''), 'aria-labelledby': 'mc-ask-h' },
        el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-ask-h' }, title)),
        body ? el('div', { className: 'mc-dialog-text' }, body) : el('p', { className: 'mc-dialog-text' }, text),
        el('div', { className: 'mc-dialog-foot' }, ...buttons.map(([key, label, cls]) => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { key } }, label))));
      let result = 'cancel';
      dlg.addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (b) { result = b.dataset.key; dlg.close(); } });
      dlg.addEventListener('close', () => { dlg.remove(); focusView(); done(result); });
      root.append(dlg);
      dlg.showModal();
      dlg.querySelector(`button[data-key="${focus}"]`)?.focus();
    });
  }
  // ---- Starter library (0.4 M25): about thirty everyday things, built when picked, then placed on the face you click ----
  $('[data-starter]').addEventListener('click', async () => {
    const { STARTER } = await import('./starter.js');
    const cats = [...new Set(STARTER.map((s) => s.cat))];
    const form = el('form', { method: 'dialog' },
      el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-sl-h' }, t('app.starter.h'))),
      el('p', { className: 'mc-note' }, t('app.starter.note')),
      ...cats.map((c) => el('section', { className: 'mc-starter' }, el('h3', { className: 'mc-h' }, t('app.starter.cat.' + c)),
        el('div', { className: 'mc-starter-grid' }, ...STARTER.filter((s) => s.cat === c).map((s) => el('button', { type: 'submit', className: 'btn-line btn-sm-cc', value: s.id, dataset: { starter: s.id } }, t('app.starter.' + s.id)))))),
      el('div', { className: 'mc-dialog-foot' }, el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel'))));
    // 0.8 LD.1: the shared plant list (about 420 species) — search by any name; the first 48 matches are buttons
    const plantGrid = el('div', { className: 'mc-starter-grid', dataset: { plants: '' } }), plantQ = el('input', { type: 'search', className: 'mc-input', dataset: { plantSearch: '' }, 'aria-label': t('app.starter.plants.search'), placeholder: t('app.starter.plants.search') });
    form.insertBefore(el('section', { className: 'mc-starter' }, el('h3', { className: 'mc-h' }, t('app.starter.cat.plants')), el('p', { className: 'mc-note' }, t('app.starter.plants.note')), plantQ, plantGrid), form.lastElementChild);
    import('./starter.js').then(async ({ plantList }) => {
      const [{ search, displayName }, all] = [await import('./plants/plants.js'), await plantList()];
      const draw = () => plantGrid.replaceChildren(...search(all, plantQ.value).slice(0, 48).map((sp) => el('button', { type: 'submit', className: 'btn-line btn-sm-cc', value: 'plant:' + sp.key, dataset: { starter: 'plant:' + sp.key }, title: sp.botanical }, displayName(sp, i18n.locale()))));
      plantQ.addEventListener('input', draw); draw();
    }).catch(() => plantGrid.append(el('p', { className: 'mc-note' }, t('app.starter.plants.err'))));
    const dlg = el('dialog', { className: 'mc-dialog mc-dialog-wide', 'aria-labelledby': 'mc-sl-h' }, form);
    dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
    dlg.addEventListener('close', () => { const id = dlg.returnValue; dlg.remove(); focusView(); if (id && id !== 'cancel') placeStarter(id); });
    root.append(dlg);
    dlg.showModal();
  });
  // ---- 0.7.1 71.13: Model info… (per model, in the file) and Preferences… (this browser: Settings › ModelCraft) ----
  async function openModelInfoDialog() {
    closeMenus(); tools.escape();
    const { openModelInfo } = await import('./model-info-ui.js');
    openModelInfo({ root, t, model, ui, view, getInfo: () => ST.modelInfo,
      getFormat: () => ST.modelFormat,
      setFormat: (v) => { if (JSON.stringify(v) === JSON.stringify(ST.modelFormat)) return; ST.modelFormat = v; applyFormat(); model.dirty = true; },   // outside undo, like info
      setInfo: (v) => { if (JSON.stringify(v) === JSON.stringify(ST.modelInfo)) return; ST.modelInfo = v; model.dirty = true; },   // outside undo, like images
      fileName: () => ST.fileName, fileText: modelText, renderSettings: () => ST.renderSettings, materials: () => fileMaterials.mats.size,
      openRender: () => root.querySelector('[data-export="render"]')?.click(), focusView,
      // MW.80 Size tab: the file's parts but the definitions (measured one by one), Where used, Purge unused
      fileHead: () => modelData({ noDefs: true }),
      selectDef: (defId) => {
        let total = 0; const here = [];
        const cur = model.context(host.path)?.def;
        for (const d of model.defs.values()) for (const [iid, i] of d.insts) if (i.def === defId) { total++; if (d === cur) here.push({ t: 'i', id: iid }); }
        if (!here.length && total) {   // all placed elsewhere: look at the top level
          host.path = [];
          for (const [iid, i] of model.root.insts) if (i.def === defId) here.push({ t: 'i', id: iid });
        }
        host.setSel(here);
        return { total, selected: here.length };
      },
      purgeUnused: () => {
        const before = model.defs.size;
        model.change(t('mi.size.undo.purge'), (m) => { m.purge(); });
        const n = before - model.defs.size;
        if (n) { host.setSel([]); view.invalidate(); afterHistory?.(); }
        return n;
      } });
  }
  /** Preferences = the Settings dialog on ModelCraft's tab (app-wide settings live there; nothing kept twice). */
  function openPreferences() {
    closeMenus();
    document.querySelector('[data-settings-open]')?.click();
    settingsDlg?.querySelector('[data-settings-tab="app"]')?.click();
    templateState();
  }
  /** Settings › ModelCraft › New models: what the stored start holds, in words. */
  function templateState() {
    const out = settingsDlg?.querySelector('[data-mc-template-state]');
    if (!out) return;
    const tpl = readTemplate(MC_UNITS);
    out.textContent = tpl ? t('mi.tpl.state', { unit: unitWords(tpl.units || model.units), mode: t('ui.style.mode.' + (tpl.style?.mode || 'shaded')), lat: tpl.sun?.lat ?? '—', lon: tpl.sun?.lon ?? '—' }) : t('mi.tpl.none');
    const clr = settingsDlg.querySelector('[data-mc-template-clear]');
    if (clr) clr.disabled = !tpl;
  }
  if (settingsDlg) {
    settingsDlg.addEventListener('click', (e) => {
      if (e.target.closest('[data-mc-template-save]')) { writeTemplate(templateOf(model.units, view.style)); templateState(); print(t('mi.tpl.saved')); }
      else if (e.target.closest('[data-mc-template-clear]')) { writeTemplate(null); templateState(); print(t('mi.tpl.cleared')); }
      else if (e.target.closest('[data-settings-tab="app"]')) templateState();
    });
    settingsDlg.addEventListener('cc-settings-reset', () => { writeTemplate(null); templateState(); });
    document.querySelector('[data-settings-open]')?.addEventListener('click', () => templateState());
  }
  window.modelcraft.fileText = () => modelText();   // tests: what Save writes
  window.modelcraft.fileTextAsync = () => modelTextAsync();   // 0.10 PERF.38: the same text from the worker pool (Save in place, autosave)
  window.modelcraft.exportAsync = async (kind) => { const w = await exportInWorker(kind); return w && (w.bytes || w.text); };   // tests and perf-010.mjs: an export from the pool (null: none)

  async function confirmDiscard() {
    if (!model.dirty) return true;
    const c = await ask({ title: t('app.unsaved.h'), text: t('app.unsaved.text'), buttons: [['cancel', t('app.btn.cancel'), 'btn-line'], ['discard', t('app.unsaved.discard'), 'btn-line btn-danger'], ['save', t('app.unsaved.save'), 'btn-plot']] });
    if (c === 'save') return saveModel();
    return c === 'discard';
  }
  // Leaving by a link on the page asks in the page; the browser's own "Leave site?" is left for what no page can
  // catch (closing the tab, reloading, typing an address). After "save first", wait for the download to start.
  ST.leaving = false;
  window.addEventListener('beforeunload', (e) => { if (model.dirty && !ST.leaving) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('click', async (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || !model.dirty || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
    const url = new URL(a.href, location.href);
    if (!/^https?:$/.test(url.protocol) || (url.hash && url.href.split('#')[0] === location.href.split('#')[0])) return;
    e.preventDefault();
    if (!(await confirmDiscard())) return;
    ST.leaving = true;
    setTimeout(() => location.assign(url.href), model.dirty ? 0 : 800);
  });

  // ---- autosave and crash recovery (0.4 item 1.2; the shell's app-autosave.js) ----
  // The open model is one document. Every edit goes through model.change / commit / undo / redo, which set model.dirty and
  // move model.version; a watcher marks the copy changed and drops it once the model is saved, opened or new again.
  const autosave = new Autosave({ app: 'modelcraft' });
  // 0.10 PERF.24: the first copy is the whole text (written in the worker pool, PERF.38), then only what each edit changed (autosave-journal.js)
  const journal = modelJournal({ model, baseText: baseTextChecked, head: () => modelData({ raw: true, noDefs: true }), meta: () => ({ name: base() + '.modelcraft' }) });
  const adoc = autosave.doc({ id: 'open', name: base(), journal });
  // 0.13 ORS4.35: restore points, Revert to saved, Repeat the last command; the file is "as saved" whenever the document is made clean (save, open, new)
  ST.restore = mountRestore({ root, model, docData, t, print, ask, askText, ST, afterHistory });
  window.modelcraft.restore = ST.restore; window.modelcraft.renderFrameShown = () => ST.renderFrameShown;   // tests read these
  { const clean0 = adoc.clean.bind(adoc); adoc.clean = (...a) => { const r = clean0(...a); ST.restore.noteSaved(); if (keepCopy.forBase === base()) keepCopy.noteSaved(); return r; }; }   // 0.14 MW.362: a save writes the kept copy again
  ST.seenVersion = model.version; ST.copyPending = false;
  setInterval(() => {
    if (model.version === ST.seenVersion) return;
    ST.seenVersion = model.version;
    if (model.root.faces.size || model.root.insts.size || model.root.edges.size) warmWriters();   // PERF.51: there is something to export now: the writers come in quiet moments, so Export does not need the connection later
    if (model.dirty && keepCopy.forBase === base()) keepCopy.noteChanged();   // 0.14 MW.362: 'after a pause' restarts its pause
    if (model.dirty) { adoc.rename(base()); adoc.changed(); ST.copyPending = true; } else if (ST.copyPending) { adoc.clean(); ST.copyPending = false; }
  }, 500);
  setTimeout(warmWriters, 10000);   // PERF.51: and with nothing drawn yet too, once the start is over: exporting goes on working when the connection is lost before the first line
  // automated browsers (tests that leave pages with edits open) see the dialog only when they ask: ?autosave=offer
  if (!navigator.webdriver || new URLSearchParams(location.search).get('autosave') === 'offer') autosave.offer({
    onRecover: async (rec) => {
      const copy = typeof rec.data === 'string' ? rec.data : (rec.data && rec.data.kind === 'm3d' ? recoverModelText(rec) : null);   // 0.10: the old whole text, or a base and its changes
      if (typeof copy !== 'string') throw new Error('This copy is empty.');   // i18n-ignore: shown by the shell's dialog for a damaged copy
      const name = String(rec.meta?.name || rec.name || 'Recovered.modelcraft');
      const ok = await openFile({ name: /\.modelcraft$/i.test(name) ? name : name + '.modelcraft', size: copy.length, text: async () => copy }, { recovered: true });
      if (!ok) throw new Error('This copy could not be read.');   // i18n-ignore: shown by the shell's dialog
      ST.seenVersion = -1;
    },
  });

  // ---- start ----
  applySettings();
  cam.setSize(view.w, view.h);
  renderScenes();
  scheduleInfo();
  view.invalidate();
  print(t('app.units.start', { unit: unitWords(model.units) }));
  // 0.7 WS.9: the shell's workspace layouts (Settings › Global › Layout) for builds whose manifest lists them (app-shell.inc writes
  // #cc-workspace and maps cc-workspace then); workspace-modelcraft.js fills the engine's blocks. A failed start shows the page.
  if (document.getElementById('cc-workspace')) {
    const show = () => document.documentElement.removeAttribute('data-cc-ws-boot');
    import('./workspace-modelcraft.js').then((m) => m.mountModelcraftLayouts({ root, t, mc: window.modelcraft, frame: frameSelection }))
      .then((api) => { ST.layouts = api; if (!api) show(); }, (err) => { show(); console.warn(err); });
  }
  // desktop: the file the app was started with (double-click, "Open with")
  fileHost.launchFiles().then((files) => openFromHost(files[0], { asked: true })).catch(() => {});
  // Studio Live from a link (#live=<code> on a host's LAN page, ?live=<ROOM>#<secret> from an invite): join; the model comes from the host
  if (/[#&]live=|[?&]live=/.test(location.hash + location.search)) import('./live.js').then((m) => m.joinFromPage(window.modelcraft, fileHost), (err) => print(err.message));
  // ?handoff=<id>: another app ("Open in ModelCraft" in CadCraft) left a file for this tab (handoff.js); it comes in
  // as if dropped here — a DWG or DXF lands as a site plan in a group.
  const handoff = handoffParam(location.search);
  if (handoff) {
    const u = new URL(location.href);
    u.searchParams.delete('handoff');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    takeHandoff(handoff).then(
      (got) => { if (got?.file) { print(t('app.handoff.opening', { file: got.file.name })); return openFromHost(got.file, { asked: true }); } print(t('app.handoff.gone')); },
      () => print(t('app.handoff.failed')),
    );
  }
  // 0.11 SU.1814 (su-finish-11): ?partlink=<id>: BimCraft's Part links › Send to ModelCraft left an element for this tab (part-link-mc.js)
  Promise.all([import('./part-link-mc.js'), import('three')]).then(([PLM, THREE]) => {
    ST.bimLink = PLM.mountBimLink({ t, print, model, view, THREE, afterHistory, frame: zoomExtents, selection: () => host.sel });
    ST.bimLink.load(ST.bimLinksRaw);
    window.modelcraftBimLink = ST.bimLink;
    return ST.bimLink.receive();
  }).catch((err) => console.warn('part link:', err));   // i18n-ignore: a developer message
  // FX.1296: a whole building handed over by the host window (SuperCad Studio) is shown beside the model as a read-only reference (building-ref-mc.js)
  Promise.all([import('./building-ref-mc.js'), import('three')]).then(([BR, THREE]) => { window.modelcraft.buildingRef = BR.mountBuildingRef({ view, THREE }); }).catch((err) => console.warn('building reference:', err));   // i18n-ignore: a developer message
  // 0.8 EG.78 (studio_PART_2): a mesh dragged here from another app (PartCraft's part as an OBJ, in metres) through Studio's drag
  // module (window.cadcraftStudio.drag, hub/drag.js): it comes in as a group at the model's origin, one undo step, like a dropped file
  window.cadcraftStudio?.drag?.accept({ mesh: async ({ file, name }) => { await importFile(file); return t('app.drop.mesh', { name }); } });
  // 0.8 round 3 (model_PART_3): the shell's calc sheets, design reasons, running totals, lessons, Suggest, activity log and Ask box
  // (docs/apps/shell-modules.md § Mounting; shell-mount.js). They ride on host.control (agents.js) and keep nothing of their own in the model.
  function describeSel(s) {
    if (s.t === 'i') { const inst = model.context(host.path)?.def.insts.get(s.id), d = inst && model.defs.get(inst.def); return inst?.name || d?.name || t('mc.shell.sel.group'); }
    return t('mc.shell.sel.' + ({ f: 'face', e: 'edge', d: 'dimension', s: 'section', g: 'guide' }[s.t] || 'item'), { id: s.id });
  }
  ST.shell = mountModelShell({
    model, control: getHost({ app: 'modelcraft' }).control,
    selection: () => host.sel, setSel: (s) => host.setSel(s), name: () => ST.fileName, untitled: () => ST.fileName === t('app.file.untitled'), path: () => ST.saveTarget?.path || '',
    changed: () => { afterHistory(); },
    onSelection: (fn) => { selListeners.add(fn); return () => selListeners.delete(fn); },
    describe: describeSel,
    guideFacts: () => guideFacts(model, { ready: ST.printReady === model.version }),
  });
  // ---- drafting without sight (0.8 round 3, EG.52; assets/js/app-access.js): the groups and components of the open context in order, each said with its name and size; D counts what is there ----
  {
    const ctxDef2 = () => model.context(host.path)?.def;
    const label = (iid, inst) => { const d = model.defs.get(inst.def); return t('mc.access.inst', { name: inst.name || d?.name || t('mc.shell.sel.group'), faces: d ? d.faces.size : 0 }); };
    const goAccess = () => window.ccAccess.mount({
      stage: ui.over, label: () => t('mc.access.stage'),
      walk: () => { const d = ctxDef2(); return d ? [...d.insts].filter(([, i]) => !i.hidden).map(([id, i]) => ({ id, label: label(id, i) })) : []; },
      describe: () => { const d = ctxDef2(); if (!d) return t('mc.access.empty'); const n = [...d.insts].filter(([, i]) => !i.hidden).length; return d.faces.size + n + d.edges.size === 0 ? t('mc.access.empty') : t('mc.access.context', { name: d.name || ST.fileName || '', faces: d.faces.size, edges: d.edges.size, n, sel: host.sel.length }); },
      selection: () => host.sel.length ? t('mc.access.selected', { n: host.sel.length, what: host.sel.slice(0, 5).map((s) => describeSel(s)).join('; ') }) : t('mc.access.nosel'),
      pick: (p, item) => { if (item) { host.setSel([{ t: 'i', id: item.id }]); window.ccAccess.say(t('mc.access.selected', { n: 1, what: item.label })); } else window.ccAccess.say(t('mc.access.nosel')); },
    });
    const goStatus = () => { window.ccAccess.follow(ui.msg, { max: 240 }); window.ccAccess.follow(ui.tip, { max: 160 }); };
    for (const f of [goAccess, goStatus]) { if (window.ccAccess) f(); else document.addEventListener('cc-access-ready', f, { once: true }); }
  }
  window.modelcraft.shell = ST.shell;
}

export { TOOL_NAMES, VIEWS, connected };

/** 2026-11-09: the Model panel's heading text, written to its text node only, so the Auto-focus lock button inside the heading stays. */
function setInfoTitle(txt) { const h = document.querySelector('[data-info-h]'); if (!h) return; const tn = [...h.childNodes].find((x) => x.nodeType === 3); if (tn) tn.textContent = txt; else h.prepend(txt); }
