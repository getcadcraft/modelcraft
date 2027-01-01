/* SPDX-License-Identifier: Apache-2.0 */
/**
 * actions-ui.js: modelcraft.js's 17 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountActions(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { addPlant, addVine, addBlades } from './grow/grow-mc.js';
import { addFur } from './grow/fur-mc.js';
import { el } from './ui-util.js';
import { modPanel } from './mesh/mod-panel.js';
import { curvePanel } from './mesh/curve-panel.js';
import { inflateSelected } from './ws-curve.js';
import { formatLength, parseLength, unitScale } from './units.js';
import { connected, paintFaces, paintInstance, faceNormal, intersectFaces, hideSel, isolateSel, invertHidden } from './model.js';
import { dist, sub, cross, dot, norm } from './vec.js';
import { alignFrameToFace, alignFrameToMeshFace, alignFrameToAxes, faceAxes, resetFrame } from './frame-face.js';   // 0.14 MW.473
import { formatVolume } from './units.js';
import { storeClip, clipToPaste } from './clip-store.js';
import { levelSteps } from './camera.js';   // MW.1782
import { mountMyObjectsMc } from './my-objects-mc.js';   // 0.13 PO.3: My objects

export function mountActions(ctx) {
  const { ST, ui, model, cam, host, view, tools, settings, setKeys, print, setTool, flip, choosePaint, hideHint, cursorEv, cancelStep, arrowStep, fineTurn, syncTool, wsSelect, placeMesh, curveCtx, modCtx, askText, text3dDialog, scaleByDialog, scaleEachDialog, scatterCopiesDialog, gameSetDialog, wrapDialog, woodJointDialog, moldDialog, punchDialog, sweptSolidDialog, channelDialog, supportRibDialog, flexiLinksDialog, blockBuildDialog, pictureSolidDialog, vaseDialog, pictureFrameDialog, gridBinDialog, toolTrayDialog, storeysDialog, terrainFromSelection, terrainGridDialog, setWorkspace, afterHistory, ctxDef, unhideEverything, eraseSelection, makeGroup, explodeSel, allShown, zoomExtents, closeMenus, scheduleInfo, download, base, focusView, ask, openModelInfoDialog, openPreferences, confirmDiscard, root } = ctx;

  // 0.14 MW.503: where a My objects row dropped on the view lands: the face under the pointer (standing on it, up along its outward normal) or the ground
  const dropLanding = (cx, cy) => {
    const r = ui.over.getBoundingClientRect(), z = tools.axes();
    const s = tools.snap({ x: cx - r.left, y: cy - r.top, shift: false, ctrl: false, alt: false });
    if (!s || !s.p || !s.p.every(Number.isFinite)) return null;
    let n = s.face ? norm(s.face.n) : z.z;
    if (s.face && dot(n, sub(cam.eye, s.p)) < 0) n = [-n[0], -n[1], -n[2]];
    return { p: s.p, n, hintX: z.x, inv: (model.context(host.path) || model.context([])).inv, path: host.path.slice() };
  };
  const myObjects = mountMyObjectsMc({ model, host, t: ctx.t, print, afterHistory, download, viewEl: ui.over, dropLanding });   // mounted when first opened
  ST.wsHost = {
    model, cam, view, el, t: ctx.t, print, settings, ask, askText, placeMesh, formatLength, parseLength, meshPath: null, parentPath: null, modPanel: (id) => modPanel(modCtx(id)),
    curvePanel: (id, selPoints) => curvePanel(curveCtx(id, selPoints)),
    get tools() { return tools; }, get path() { return host.path; }, get sel() { return host.sel; }, get units() { return model.units; },
    setPath(p) { host.path = p.slice(); host.sel = []; scheduleInfo(); view.invalidate(); },
    selectPlacement(p) { if (!p.length) return; host.path = p.slice(0, -1); host.setSel(model.context(p) ? [{ t: 'i', id: p[p.length - 1] }] : []); },
    setWorkspace,
    get renderSettings() { return ST.renderSettings; }, saveRenderSettings: (s) => { ST.renderSettings = s; },   // 0.7 RN.11: shared with the Render dialog
    renderPanel: scheduleInfo,
    cursor: cursorEv,
    tip: (s) => host.tip?.(s), changed: () => host.changed(), get stage() { return view.gl.parentElement; },   // 0.7 MD.5: the UV editor
    choosePaint,   // 0.7 MT.1: the Shading workspace's Paint with it
    // 0.7 MT.3: a library material dropped on the view paints the face or group under the pointer (as a Paint click), one undo step
    paintAt(cx, cy, c, name) {
      const r = ui.over.getBoundingClientRect(), s = tools.pickAt({ x: cx - r.left, y: cy - r.top, shift: false, ctrl: false, alt: false });
      if (!s || (s.t !== 'f' && s.t !== 'i')) return false;
      const def = model.context(host.path).def;
      model.change(ctx.t('app.undo.paint'), () => { if (s.t === 'f') paintFaces(def, [s.id], c); else paintInstance(def, s.id, c); }, [def.id]);
      host.changed(); print(ctx.t('shading.lib.dropped', { name })); view.invalidate();
      return true;
    },
    get viewEl() { return ui.over; },
    download,   // 0.7 MT.4: MaterialX export
    get fileBase() { return base(); }, get info() { return ST.modelInfo; },   // 0.16: the Sheets workspace's title block
  };

  wsSelect.addEventListener('change', () => { setWorkspace(wsSelect.value); focusView(); });
  /** The menus' and keys' commands (the [data-act] items, ctxItems, the command palette): command name -> what it does. Table-driven
   *  (PERF.78, perf-finish-11 r2): was one 60-case switch in act(); each entry is that case's body, unchanged. */
  const ACTIONS = {
    'new': async () => { if (await confirmDiscard()) ctx.newModel(); },
    'close': async () => { if (await confirmDiscard()) { ctx.newModel(); print(ctx.t('app.file.closed')); } },   // 0.12 FX.666 (m-1711): close = back to an empty model (asks about unsaved changes)
    'open': async () => { if (await confirmDiscard()) { const [f] = await ctx.fileHost.openFile({ types: ctx.OPEN_TYPES }).catch((err) => { print(ctx.t('app.open.failed', { error: err.message })); return []; }); await ctx.openFromHost(f, { asked: true }); } },
    'save': () => { ctx.saveModel(); },
    'saveas': () => { ctx.saveAs(); },   // 0.7 XF.9: .modelcraft or USD
    'import-sketch': async () => { await ctx.importSketchPhoto(); },   // 0.8 EG.36
    'furnish': async () => { await ctx.furnishSelected(); },   // 0.8 EG.60
    'import': async () => { const [f, ...more] = await ctx.fileHost.openFile({ types: ctx.IMPORT_TYPES, multiple: true }).catch((err) => { print(ctx.t('app.open.failed', { error: err.message })); return []; }); if (f) await ctx.importFile(f, more); },   // MW.1101: several files picked together (a script and what it includes)
    'undo': () => { if (tools.name === 'meshedit' && tools.tool.undoSelection?.()) { print(ctx.t('app.undid', { what: ctx.t('app.mesh.undo.paintselect') })); return; }   // 0.14: a paint-select stroke first
      tools.escape(); { const l = model.undo(); print(l ? ctx.t('app.undid', { what: l }) : ctx.t('app.undo.nothing')); } afterHistory(); },
    'redo': () => { tools.escape(); { const l = model.redo(); print(l ? ctx.t('app.redid', { what: l }) : ctx.t('app.redo.nothing')); } afterHistory(); },
    'group': () => { makeGroup('group'); },
    'recipe-mirror': () => ST.recipe('mirror'), 'recipe-array': () => ST.recipe('array'), 'recipe-radial': () => ST.recipe('radial'), 'recipe-cut': () => ST.recipe('cut'), 'recipe-back': () => ST.recipe('back'),   // 0.16 MW.1095 (recipe-ui.js)
    'text3d': () => { text3dDialog(); },
    'inflate': () => { closeMenus(); inflateSelected(ST.wsHost, setWorkspace); },   // 0.13 MW.84
    'scale-by': () => { scaleByDialog(); },   // 0.8 SU.934
    'picture-solid': () => { pictureSolidDialog(); },   // 0.13 MW.95
    'vase': () => { vaseDialog(); },   // 0.13 MW.101
    'picture-frame': () => { pictureFrameDialog(); },   // 0.14 MW.463
    'edit-frame': () => { pictureFrameDialog(true); },
    'grid-bin': () => { gridBinDialog(); },   // 0.13 MW.102
    'tool-tray': () => { toolTrayDialog(); },   // 0.16 MW.1532
    'scale-each': () => { scaleEachDialog(); },   // 0.13 MW.66
    'scatter-copies': () => { scatterCopiesDialog(); },   // 0.13 MW.116
    ...Object.fromEntries(['broadleaf', 'conifer', 'shrub', 'palm'].map((k) => ['grow-' + k, () => { closeMenus(); addPlant(k); }])),   // Grow (grow/)
    'grow-vine': () => { closeMenus(); addVine(); },
    'grow-fur': () => { closeMenus(); addFur(); },
    ...Object.fromEntries(['lawn', 'meadow', 'reeds'].map((k) => ['grow-' + k, () => { closeMenus(); addBlades(k); }])),
    'wrap': () => { wrapDialog(); },   // 0.13 MW.105
    'block-build': () => { blockBuildDialog(); },   // 0.13 MW.112
    'woodjoint': () => { woodJointDialog(); },   // 0.13 MW.106
    'mold': () => { moldDialog(); },   // 0.14 MW.457
    'punch': () => { punchDialog(); },   // 0.13 MW.107
    'round-corner': () => { closeMenus(); setTool('roundcorner'); },   // MW.1533
    'trace-frames': () => ST.openTrace(),   // 0.16 MW.1363: trace over a moving picture
    'channel': () => { channelDialog(); },   // 0.14 MW.151
    'game-set': () => { gameSetDialog(); },   // 0.14 MW.149
    'swept-solid': () => { sweptSolidDialog(); },   // 0.14 MW.122
    'support-rib': () => { supportRibDialog(); },   // 0.13 MW.111
    'flexi-links': () => { flexiLinksDialog(); },   // 0.14 MW.150
    'storeys': () => { closeMenus(); storeysDialog(); },
    'massing': () => { closeMenus(); tools.escape(); import('./massing-mc-ui.js').then((m) => m.openMassing({ root, t: ctx.t, model, sel: () => (host.path.length ? [] : host.sel.filter((s) => s.t === 'i').map((s) => s.id)), units: () => model.units, base, download, print, bimUrl: root.dataset.bimUrl || '', bimApp: root.dataset.bimApp || 'BimCraft', focusView })); },   // 0.10 BK.44
    'map-under': () => { closeMenus(); tools.escape(); ST.loadMapUnder().then((mu) => mu.open()); },   // MW.534
    'link-save-back': () => { ST.bimLink?.saveBack(); },   // 0.11 SU.1814: File › Export › Save back to BimCraft
    'model-info': () => { openModelInfoDialog(); },   // 0.7.1 71.13
    'preferences': () => { openPreferences(); },
    'component': () => { makeGroup('component'); },
    'explode': () => { explodeSel(); },
    'mesh-separate': () => { host.meshParts.separate(); },   // 0.15 (mesh-parts-mc.js)
    'mesh-combine': () => { host.meshParts.combine(); },
    'extents': () => { zoomExtents(); },
    'level-view': () => { closeMenus(); levelView(); },   // MW.1782
    'copy': () => { copySelection(); },
    'cut': () => { if (copySelection()) { eraseSelection(); print(ctx.t('app.cut')); } },
    'paste': () => { startPaste(false); },
    'paste-in-place': () => { startPaste(true); },
    'duplicate': () => { duplicate(); },
    'hide': () => { hideSelection(); },
    'isolate': () => { isolateSelection(); },
    'unhide-all': () => { unhideEverything(); },
    'invert-hidden': () => { invertHiddenThings(); },   // 0.15 MW.720
    'soften-edges': () => { softenWeld((m, c) => m.openSoftenPanel(c)); },   // 0.14 MW.237 (soften-panel.js)
    'weld-edges': () => { softenWeld((m, c) => m.weld(c)); },
    'explode-curve': () => { softenWeld((m, c) => m.explode(c)); },
    'cut-list': () => { cutList(); },   // 0.14 MW.247 (cut-list-panel.js)
    'model-report': () => { modelReport(); },   // 0.14 MW.283 (model-report-panel.js)
    variables: () => { closeMenus(); ctx.openVariables(); },   // 0.14 MW.274 (variables-ui.js)
    ...Object.fromEntries(['flip-x', 'flip-y', 'flip-z', 'flipcopy-x', 'flipcopy-y', 'flipcopy-z'].map((k) => [k, (name) => { flip(name.slice(-1), name.startsWith('flipcopy')); }])),
    'delete': () => { eraseSelection(); },
    'select-all': () => { selectAll(); },
    'open-no-points': async () => { closeMenus(); await ctx.openWithoutPoints(); },   // 0.15 MW.731
    'restore-point-save': () => { closeMenus(); ST.restore.create(); },   // 0.13 ORS4.35
    'restore-points': () => { closeMenus(); ST.restore.open(); },
    'revert-saved': () => { closeMenus(); ST.restore.revert(); },
    'repeat-last': () => { closeMenus(); ST.restore.repeat(); },
    'select-same-look': () => { selectSameLook(); },   // 0.13 ORS4.34
    'select-similar-solids': () => { selectSimilarSolids(); },   // 0.13 MW.110
    'select-sharp-edges': () => { selectSharpEdges(); },
    'select-near': () => { selectNear(); },   // 0.16 MW.1196 (near-ui.js, near-mc.js)
    'my-objects': () => { closeMenus(); myObjects().open(); },   // 0.13 PO.3
    'axes-place': () => { closeMenus(); setTool('axes'); },
    'contours': async () => {   // 0.13 MW.57: outlines of the selected objects at a typed spacing, as closed curves
      closeMenus(); tools.escape();
      const sel = host.sel.filter((s) => s.t === 'i');
      if (!sel.length) { print(ctx.t('app.contours.none')); return; }
      const { openContours } = await import('./contours-mc.js');
      openContours({ root, t: ctx.t, model, path: host.path, sel, formatLength, parseLength, say: print, host: ST.wsHost,
        done: (r) => { focusView(); if (r && r.groups?.length) { host.setSel(r.groups.map((id) => ({ t: 'i', id }))); } scheduleInfo(); view.invalidate(); } });
    },
    'terrain-contours': () => { closeMenus(); terrainFromSelection(); },
    'terrain-grid': () => { closeMenus(); terrainGridDialog(); },
    'sculpt': () => { closeMenus(); setTool('sculpt'); },
    'axes-face': () => { axesToFace(); },
    'frame-face': () => { frameToFace(false); },   // 0.14 MW.473
    'frame-reset': () => { frameToFace(true); },
    'axes-reset': () => { closeMenus(); if (!model.axesM) { print(ctx.t('app.axes.already')); return; } model.change(ctx.t('m3d.undo.axes'), (m) => m.resetAxes(), []); print(ctx.t('app.axes.reset')); afterHistory(); },
    'intersect-model': () => { intersectSel('model'); },
    'intersect-sel': () => { intersectSel('selection'); },
    'solid-union': () => { solidTool('union'); },
    'solid-subtract': () => { solidTool('subtract'); },
    'solid-intersect': () => { solidTool('intersect'); },
    'solid-trim': () => { solidTool('trim'); },   // 0.14 MW.229
    'solid-split': () => { solidTool('split'); },
    'solid-split-keep': () => { closeMenus(); splitKeep = splitKeep === null ? true : splitKeep ? false : null; print(ctx.t('app.solid.split.keep.' + (splitKeep === null ? 'auto' : splitKeep ? 'on' : 'off'))); },   // 0.15 MW.629
    'solid-shell': () => { solidTool('shell'); },
    'solid-stretch': () => { stretchDialog(); },   // 0.15 MW.893
    'select-none': () => { host.setSel([]); },
    // 0.7.1 MC-KEYS-META / MC-KEYS-COMMANDS: Esc and the arrow keys as commands, and Delete guides
    'cancel': () => { cancelStep(); },
    'lock-red': () => { arrowStep('ArrowRight', false); },
    'lock-green': () => { arrowStep('ArrowLeft', false); },
    'lock-blue': () => { arrowStep('ArrowUp', false); },
    'lock-edge': () => { arrowStep('ArrowDown', false); },
    // 0.8 D8.4: orbit that never locks
    'orbit-left': () => { arrowStep('ArrowLeft', false, {}, true); },
    'orbit-right': () => { arrowStep('ArrowRight', false, {}, true); },
    'orbit-up': () => { arrowStep('ArrowUp', false, {}, true); },
    'orbit-down': () => { arrowStep('ArrowDown', false, {}, true); },
    // MW.1692: one fine step (a menu or a click; the keys also hold)
    'turn-left': () => { fineTurn('left'); },
    'turn-right': () => { fineTurn('right'); },
    'turn-up': () => { fineTurn('up'); },
    'turn-down': () => { fineTurn('down'); },
    'nudge-left': () => { arrowStep('ArrowLeft', true); },
    'nudge-right': () => { arrowStep('ArrowRight', true); },
    'nudge-up': () => { arrowStep('ArrowUp', true); },
    'nudge-down': () => { arrowStep('ArrowDown', true); },
    'del-guides': () => { deleteGuides(); },
    'keys-sketchup': () => { setKeys('sketchup'); },
    'keys-blender': () => { setKeys('blender'); },
  };
  async function act(name) {
    if (window.ccHost?.refusedAction('.mc-tools [data-act="' + name + '"]')) return;   // MW.1813
    closeMenus();
    const fn = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null;
    if (fn) { try { const r = fn(name); if (r) await r; } catch (e) { if (!e?.locked) throw e; } }   // 0.14 MW.470: a refusal by a locked folder is already on the status line   // only the commands that awaited in the switch wait here, so the rest end in the same tick as before
    scheduleInfo();
  }
  /** 0.8 P.6: a print check of an older model is no longer true: take it out of Problems. */
  function stalePrint() { if (ST.printSrc && ST.printAt >= 0 && ST.printAt !== model.version) { ST.printSrc.clear(); ST.printAt = -1; } }

  // ---- Drawing axes (0.4 M20): align them to a selected face — blue out of it, red along its longest edge ----
  function axesToFace() {
    closeMenus();
    if (host.path.length) { print(ctx.t('app.axes.in_group')); return; }
    const s = host.sel.length === 1 && host.sel[0].t === 'f' ? host.sel[0] : null;
    const f = s && ctxDef().faces.get(s.id);
    if (!f) { print(ctx.t('app.axes.need_face')); return; }
    const def = ctxDef(), loop = f.loops[0].map((v) => def.verts.get(v));
    let best = 0;
    for (let i = 1; i < loop.length; i++) if (dist(loop[i], loop[(i + 1) % loop.length]) > dist(loop[best], loop[(best + 1) % loop.length])) best = i;
    const o = loop[best], x = sub(loop[(best + 1) % loop.length], o), n = faceNormal(def, f);
    model.change(ctx.t('m3d.undo.axes'), (m) => m.setAxes(o, x, cross(n, x)), []);
    print(ctx.t('app.axes.face'));
    afterHistory();
  }
  // ---- An object's own frame (0.14 MW.473): align it to a flat face, or level it with the model; nothing moves ----
  function frameToFace(reset) {
    closeMenus();
    const sel = host.sel, inCtx = host.path.length > 0;
    const ctxM = model.context(host.path);
    let defId = null, inst = null, fid = null, meshFace = null;
    const me = tools.name === 'meshedit' ? tools.tool : null;   // FX.1190: in the mesh edit tool the picked face lives in its own selection
    if (me && me.mesh && me.path?.length) {
      defId = model.context(me.path).def.id;
      inst = model.context(me.path.slice(0, -1)).def.insts.get(me.path[me.path.length - 1]);
      if (!reset) { const fs = me.sel.faces(); if (fs.length === 1) meshFace = fs[0]; }
    } else if (inCtx) {
      defId = ctxM.def.id;
      const up = model.context(host.path.slice(0, -1));
      inst = up.def.insts.get(host.path[host.path.length - 1]);
    } else if (sel.length === 1 && sel[0].t === 'i') {
      inst = model.root.insts.get(sel[0].id); defId = inst && inst.def;
    }
    if (reset) {
      if (!inst) { print(ctx.t('app.frame.need_object')); return; }
    } else {
      const s = meshFace !== null ? { id: meshFace } : sel.find((x) => x.t === 'f');
      if (!s || (meshFace === null && sel.length !== 1)) { print(ctx.t(inst ? 'app.frame.need_face_in' : 'app.frame.need_face')); return; }
      fid = s.id;
    }
    try {
      model.change(ctx.t('m3d.undo.frame'), (m) => {
        if (reset) { resetFrame(m, defId, inst); return; }
        if (meshFace !== null) { alignFrameToMeshFace(m, defId, meshFace); return; }
        if (inCtx || inst) { alignFrameToFace(m, defId, fid); return; }
        // a plain solid at the top level: wrap it the way Make group does, then give the group the frame
        const def = ctxDef(), ax = faceAxes(def, fid);
        const iid = m.makeGroup(def, connected(def, [{ t: 'f', id: fid }]), 'group');
        if (iid === null) throw Object.assign(new Error('frame.no_object'), { code: 'frame.no_object' });
        const gd = m.defs.get(def.insts.get(iid).def);
        alignFrameToAxes(m, gd.id, ax);
        host.sel = [{ t: 'i', id: iid }];
      });
    } catch (err) {
      if (err?.locked) throw err;
      print(ctx.t(err?.code ? 'app.' + err.code : 'app.frame.failed', { error: String(err && err.message) }));
      return;
    }
    print(ctx.t(reset ? 'app.frame.reset' : 'app.frame.done'));
    afterHistory();
  }
  // ---- Intersect faces (0.4 M19): the lines where the selection cuts through faces, drawn in the open context ----
  function intersectSel(others) {
    closeMenus();
    const sel = host.sel.filter((s) => s.t === 'f' || s.t === 'i');
    if (!sel.length || (others === 'selection' && sel.length < 2 && !sel.some((s) => s.t === 'i'))) { print(ctx.t(others === 'model' ? 'app.intersect.none' : 'app.intersect.none_sel')); return; }
    tools.escape();
    const n = model.change(ctx.t(others === 'model' ? 'ui.editmenu.intersect_model' : 'ui.editmenu.intersect_sel'), (m) => intersectFaces(m, host.path, sel, others), [model.context(host.path).def.id]);
    if (!n) { print(ctx.t('app.intersect.nothing')); return; }   // nothing changed, so no undo step was made
    print(ctx.t('app.intersect.done', { n }));
    afterHistory();
  }
  // ---- Solid tools (0.4 M9; Trim, Split, Outer shell 0.14 MW.229): on closed groups and components (manifold-3d, loaded on first use) ----
  let splitKeep = null;   // 0.15 MW.629: Split's "keep the cutter whole": null = by count (several cutters keep them), true / false = as set; not saved in the file
  function solidTool(op) {
    closeMenus();
    const picked = host.sel.filter((s) => s.t === 'i').map((s) => s.id);
    if (op === 'shell') {
      if (!picked.length) { print(ctx.t('app.solid.need.shell')); return; }
      runSolid(op, picked, []);
      return;
    }
    if (op === 'trim' || op === 'split') {
      // two selected: in the order they were clicked (Trim: the first one cuts); fewer: click them in turn
      if (picked.length > 2 && (op === 'trim' || splitKeep === false)) { print(ctx.t('app.solid.pick_two', { op: ctx.t('ui.solids.' + op) })); return; }
      if (picked.length >= 2) runSolid(op, op === 'trim' ? [picked[1]] : picked, op === 'trim' ? [picked[0]] : []);
      else pickTwo('app.solid.' + op + '.hint1', 'app.solid.' + op + '.hint2', (a, b) => runSolid(op, op === 'trim' ? [b] : [a, b], op === 'trim' ? [a] : []));
      return;
    }
    if (op !== 'subtract') {
      if (picked.length < 2) { print(ctx.t('app.solid.need.two.sel', { op: ctx.t('ui.solids.' + op) })); return; }
      runSolid(op, picked, []);
      return;
    }
    // Subtract: the piece to take away, then the piece to cut (SketchUp's order). Two or more selected first are all taken
    // away (MW.1741); a click on one of them takes the others from it
    if (picked.length < 2) { pickTwo('app.solid.sub.hint1', 'app.solid.sub.hint2', (cutter, target) => runSolid('subtract', [target], [cutter])); return; }
    host.setSel([]);
    setTool('pick', {
      hint: () => ctx.t('app.solid.sub.hint.many', { n: picked.length }),
      picked: () => picked.map((id) => ({ t: 'i', id })),
      pick: (s) => { runSolid('subtract', [s.id], picked); return true; },
    });
  }
  // ---- 0.15 MW.893: Stretch… (stretch-solid.js, stretch-dialog.js): a solid made longer or shorter between two cuts square to an axis ----
  let stretchLines = null, stretchDraws = false;
  const stretchPreview = (lines) => {
    if (!stretchDraws && lines) {   // dashed: the two cut planes and the outline of the result, over the view
      stretchDraws = true;
      const before = view.drawExtra;
      view.drawExtra = (g, project, c) => {
        before?.(g, project, c);
        if (!stretchLines) return;
        g.save(); g.setLineDash([6, 4]); g.lineWidth = 1.5; g.strokeStyle = c.sel; g.beginPath();
        for (const [p0, p1] of stretchLines) { const p = project(p0), q = project(p1); if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } }
        g.stroke(); g.restore();
      };
    }
    stretchLines = lines;
    view.invalidate();
  };
  async function stretchDialog(state = null) {
    closeMenus(); if (!state) tools.escape();
    if (root.querySelector('dialog[data-dialog="stretch"]')) return;
    const picked = state ? [{ t: 'i', id: state.iid }] : host.sel.filter((s) => s.t === 'i');
    if (picked.length !== 1) { print(ctx.t('sx3.need')); return; }
    const iid = picked[0].id;
    let L, M;
    try { print(ctx.t('app.solid.loading')); L = await solidsLib(); M = await L.manifold(); } catch { print(ctx.t('app.solid.noload')); focusView(); return; }
    const [{ openStretchDialog }, X] = await Promise.all([import('./stretch-dialog.js'), import('./stretch-solid.js')]);
    const def = () => model.context(host.path).def, inst = def().insts.get(iid);
    const name = model.def(inst?.def)?.name || ctx.t('app.solid.a_solid');
    if (!inst || !L.isSolid(model, def(), iid)) { print(ctx.t('app.solid.open', { name })); focusView(); return; }
    host.setSel([{ t: 'i', id: iid }]);
    const reopen = (st) => stretchDialog({ ...st, iid });
    openStretchDialog({ root, t: ctx.t, units: model.units, formatLength, parseLength, formatVolume, X, M, name, state: state ? { axis: state.axis, pts: state.pts, fill: state.fill } : null, reopen,
      tris: L.defTris(model, model.def(inst.def), inst.m), preview: stretchPreview,
      pickPoint: async (prompt) => { const P = await import('./addon-pick-mc.js'); const r = await P.pickOnModel(tools, { prompt }); return r ? r.point.map((v) => v / 1000) : null; },
      apply: (o) => {
        try {
          const r = X.stretchOp(M, model, host.path, iid, { ...o.opts, result: { ok: true, tris: o.tris, stats: o.stats } });
          host.setSel([{ t: 'i', id: r.iid }]);
          print(ctx.t('sx3.done', { volume: formatVolume(r.volume, model.units) }));
          return { ids: [r.iid] };
        } catch (err) { print(err.message); return null; } finally { afterHistory(); }
      },
      done: () => { stretchPreview(null); focusView(); } });
  }
  /** Click one group or component, then another; the status line says which is which. */
  function pickTwo(hint1, hint2, run) {
    let first = null;
    host.setSel([]);
    setTool('pick', {
      hint: () => ctx.t(first === null ? hint1 : hint2),
      picked: () => (first === null ? [] : [{ t: 'i', id: first }]),
      pick: (s) => {
        if (first === null) { first = s.id; return false; }
        if (s.id === first) return false;
        run(first, s.id);
        return true;
      },
    });
  }
  async function runSolid(op, keep, cut) {
    let M;
    try { print(ctx.t('app.solid.loading')); M = await solidsLib().then((L) => L.manifold().then((m) => ({ L, m }))); }
    catch { print(ctx.t('app.solid.noload')); return; }
    try {
      const r = M.L.solidOp(M.m, model, host.path, op, keep, cut, op === 'split' && splitKeep !== null ? { keepCutter: splitKeep } : {});
      host.setSel(r.iids.map((id) => ({ t: 'i', id })));
      // the words follow what came out: separate bodies in one object are counted, and a result that did not close is no solid
      const which = (r.pieces > r.iids.length ? '.apart' : '') + (r.missed ? '.missed' : '');
      print(r.closed ? ctx.t('app.solid.done.' + op + which, { volume: formatVolume(r.volume, model.units), n: op === 'split' ? r.iids.length : r.missed || r.pieces, bodies: r.pieces })
        : ctx.t('app.solid.done.open', { op: ctx.t('ui.solids.' + op) }));
    } catch (err) { print(err.message); }
    afterHistory();
  }
  /** 0.14 MW.247: the groups and components as boards (cut-list-panel.js, loaded when first asked for). */
  async function cutList() {
    closeMenus(); tools.escape();
    const { openCutList } = await import('./cut-list-panel.js');
    openCutList({ ui, model, host, view, print, t: ctx.t, docData: ctx.docData, colorLabel: ctx.colorLabel, download, base, focusView, setTool, solidsLib, afterHistory,
      selectParts: (path, ids) => { tools.escape(); if (path.join('/') !== host.path.join('/')) ST.wsHost.setPath(path); setTool('select'); host.setSel(ids.map((id) => ({ t: 'i', id }))); view.invalidate(); } });
  }
  /** 0.14 MW.283: area, volume and counts by tag, material and component (model-report-panel.js, loaded when first asked for). */
  async function modelReport() {
    closeMenus(); tools.escape();
    const { openModelReport } = await import('./model-report-panel.js');
    openModelReport({ ui, model, host, view, print, t: ctx.t, colorLabel: ctx.colorLabel, download, base, focusView,
      selectParts: (path, items) => { tools.escape(); if (path.join('/') !== host.path.join('/')) ST.wsHost.setPath(path); setTool('select'); host.setSel(items.map((s) => ({ t: s.t, id: s.id }))); view.invalidate(); } });
  }
  /** 0.14 MW.237: the Soften panel, Weld edges and Explode curve are loaded when first asked for. */
  function softenWeld(run) {
    closeMenus(); tools.escape();
    import('./soften-panel.js').then((m) => run(m, { ui, model, host, view, print, t: ctx.t, afterHistory, focusView }));
  }
  ST.solidsMod = null;
  const solidsLib = () => (ST.solidsMod ??= import('./solids.js'));
  function selectAll() {
    const def = ctxDef();
    host.setSel([...[...def.faces].filter(([, f]) => !f.hidden).map(([id]) => ({ t: 'f', id })), ...[...def.edges].filter(([, e]) => !e.soft && !e.hidden).map(([id]) => ({ t: 'e', id })), ...[...def.insts].filter(([, i]) => !i.hidden).map(([id]) => ({ t: 'i', id }))]);
  }
  // 0.13 ORS4.34: every face with the colour or material of the selected faces (nothing is painted), and every edge sharper than an angle
  function selectSameLook() {
    closeMenus();
    const def = ctxDef(), faces = host.sel.filter((s) => s.t === 'f').map((s) => s.id);
    if (!faces.length) { print(ctx.t('app.sel.look.none')); return; }
    import('./select-look-mc.js').then(({ sameLookFaces }) => {
      const ids = sameLookFaces(def, faces);
      host.setSel(ids.map((id) => ({ t: 'f', id })));
      print(ctx.t('app.sel.look.done', { n: ids.length }));
    });
  }
  // 0.13 MW.110: Select similar solids… (similar-solids.js, similar-solids-dialog.js): the solids of the open group that share the shape of the
  // selected ones, or fall in a size; the selection is set, nothing in the model changes (no undo step)
  async function selectSimilarSolids() {
    closeMenus(); tools.escape();
    const sel = host.sel.slice();
    const [{ openSimilarDialog }, S, PS, L] = await Promise.all([import('./similar-solids-dialog.js'), import('./similar-solids.js'), import('./print-solid.js'), solidsLib()]);
    const def = () => model.context(host.path).def;
    const item = (iid) => { const i = def().insts.get(iid); return { id: iid, key: S.scaleKey(i.def, i.m), tris: () => PS.placementTris(model, def(), iid) }; };
    const cands = [];
    for (const [iid, i] of def().insts) if (!i.hidden && L.isSolid(model, def(), iid)) cands.push(item(iid));
    openSimilarDialog({ root, t: ctx.t, sel, units: model.units, formatLength, parseLength, unitScale, say: print, S, isSolid: (iid) => !!def().insts.get(iid) && L.isSolid(model, def(), iid),
      candidates: () => cands, seedTris: (iid) => PS.placementTris(model, def(), iid),
      apply: (ids, o) => {
        host.setSel(ids.map((id) => ({ t: 'i', id })));
        print(ctx.t(ids.length === 1 ? 'sim.done.one' : 'sim.done.many', { n: ids.length }) + (o.skipped ? ' ' + ctx.t(o.skipped === 1 ? 'sim.skip.one' : 'sim.skip.many', { n: o.skipped }) : ''));
      },
      done: () => { focusView(); } });
  }
  // 0.16 MW.1196: Find nearby: the objects of this level within a typed distance of the selected one, nearest first (near-ui.js); a selection is not an edit
  async function selectNear() {
    closeMenus(); tools.escape();
    const sel = host.sel, items = sel.filter((s) => s.t === 'i');
    if (sel.length !== 1 || items.length !== 1) { print(ctx.t(!sel.length ? 'near.err.none' : items.length ? 'near.err.many' : 'near.err.faces')); return; }
    const { openNearPanel } = await import('./near-ui.js');
    openNearPanel({ root, t: ctx.t, model, level: host.path.slice(), id: items[0].id, formatLength, parseLength, say: print,
      select: (ids) => { host.setSel(ids.map((id) => ({ t: 'i', id }))); view.invalidate(); },
      show: (pa, pb, tip) => { host.overlay(pa ? { lines: [{ a: pa, b: pb, kind: 'axis', dash: true }], points: [pa, pb], tip } : null); },
      focus: (id) => { host.setSel([{ t: 'i', id }]); view.invalidate(); } });
  }
  async function selectSharpEdges() {
    closeMenus();
    const def = ctxDef();
    if (def.mesh) { print(ctx.t('app.sel.sharp.mesh')); return; }
    const txt = await askText(ctx.t('app.sel.sharp.h'), ctx.t('app.sel.sharp.label'), String(ST.sharpAngle ?? 30));
    if (txt === null || txt === undefined) return;
    const deg = Number(String(txt).trim().replace(/[°]|deg(rees)?$/i, '').replace(',', '.'));
    if (!Number.isFinite(deg) || deg < 0 || deg > 179) { print(ctx.t('app.sel.sharp.bad')); return; }
    ST.sharpAngle = deg;
    const { sharpEdges } = await import('./select-look-mc.js');
    const es = sharpEdges(def, deg);
    host.setSel(es.map((e) => ({ t: 'e', id: e.id })));
    print(ctx.t(es.length ? 'app.sel.sharp.done' : 'app.sel.sharp.none', { n: es.length, deg }));
  }
  // ---- Hide, isolate, unhide all (0.4 M17): kept in the file; hidden things are not drawn, snapped to or picked ----
  function hideSelection() {
    const sel = host.sel.filter((x) => x.t === 'e' || x.t === 'f' || x.t === 'i');
    if (!sel.length) { print(ctx.t('app.hide.none')); return; }
    tools.escape();
    model.change(ctx.t('app.undo.hide'), (m) => hideSel(m.context(host.path).def, sel, true), [model.context(host.path).def.id]);
    host.setSel([]);
    print(ctx.t('app.hide.done', { n: sel.length }));
  }
  function isolateSelection() {
    const sel = host.sel.filter((x) => x.t === 'e' || x.t === 'f' || x.t === 'i');
    if (!sel.length) { print(ctx.t('app.isolate.none')); return; }
    tools.escape();
    const n = model.change(ctx.t('app.undo.isolate'), (m) => isolateSel(m.context(host.path).def, sel), [model.context(host.path).def.id]);
    print(ctx.t(host.path.length ? 'app.isolate.done.group' : 'app.isolate.done', { n }));
    scheduleInfo(); view.invalidate();
  }
  /** 0.15 MW.720: what is hidden is shown and what is shown hidden: the whole model, or the group being edited, as Isolate. One undo step. */
  function invertHiddenThings() {
    const def = model.context(host.path).def;
    if (!def.edges.size && !def.faces.size && !def.insts.size) { print(ctx.t('app.invert.none')); return; }
    tools.escape();
    const n = model.change(ctx.t('app.undo.invert'), (m) => invertHidden(m.context(host.path).def), [def.id]);
    host.setSel([]);
    print(ctx.t(host.path.length ? 'app.invert.done.group' : 'app.invert.done', n));
    scheduleInfo(); view.invalidate();
  }
  /** 0.7.1 MC-KEYS-COMMANDS: every guide line and point goes, one undo step (Entity info's "Delete all guides" too). */
  function deleteGuides() {
    const n = model.guides.size;
    if (!n) { print(ctx.t('app.guides.none')); return; }
    model.change(ctx.t('app.undo.del_guides'), (m) => { m.guides = new Map(); }, []);
    host.setSel(host.sel.filter((s) => s.t !== 'g'));
    print(ctx.t('app.guides.deleted', { n }));
    scheduleInfo(); view.invalidate();
  }

  // ---- clipboard ----
  ST.clip = null;
  ST.clipText = '';   // ST.clip as other tabs see it
  const store = () => { try { return localStorage; } catch { return null; } };
  window.modelcraft.clip = () => ST.clip || clipToPaste(store(), null, '');
  function copySelection() {
    tools.escape();
    const sel = host.sel.filter((x) => x.t !== 'g' && x.t !== 'd' && x.t !== 's');
    if (!sel.length) { print(ctx.t('app.copy.none')); return false; }
    const c = model.copyClip(host.path, sel);
    if (!c) { print(ctx.t('app.copy.empty')); return false; }
    ST.clip = c;
    const kept = storeClip(store(), c);   // too big or a private window: this tab still has it
    ST.clipText = kept.text;
    print([ctx.t('app.copy.done', { n: sel.length }), kept.left === 'all' ? ctx.t('app.copy.this_tab') : kept.left ? ctx.t('app.copy.no_pictures') : ''].filter(Boolean).join(' '));
    return true;
  }
  function startPaste(inPlace) {
    tools.escape();
    // another tab may have copied since: the newest of this tab's and the shared one
    const c = clipToPaste(store(), ST.clip, ST.clipText);
    if (!c) { print(ctx.t('app.paste.none')); return; }
    hideHint();
    if (inPlace) {
      let made;
      try { made = model.change(ctx.t('ui.editmenu.paste_in_place'), (m) => m.pasteClip(host.path, c, c.m), [model.context(host.path).def.id]); } catch (err) { print(ctx.t('app.paste.failed', { error: err.message })); return; }
      setTool('select');
      host.setSel(made || []);
      print(ctx.t('app.paste.inplace'));
      return;
    }
    setTool('paste', c);
    print(ctx.t('app.paste.where'));
  }
  function duplicate() {
    tools.escape();
    if (!host.sel.some((x) => x.t !== 'g' && x.t !== 'd' && x.t !== 's')) { print(ctx.t('app.dup.none')); return; }
    hideHint();
    tools.grab(cursorEv(), { copy: true });
    syncTool();
    print(ctx.t('app.dup.done'));
  }
  function stdView(name) {
    cam.standard(name, allShown() || { min: [-5, -5, 0], max: [5, 5, 3] });
    view.invalidate();
    print(ctx.t('app.view.done', { view: ctx.t('ui.views.' + name) }));
  }
  /** MW.1782: a rolled view (free turning, a matched photo, a scene saved rolled) back to blue up; eye and target hold. */
  let levelling = 0;
  function levelView(quiet = false) {
    cancelAnimationFrame(levelling);
    const step = levelSteps(cam);
    if (!quiet) print(ctx.t(step ? 'mw1782.level.done' : 'mw1782.level.already'));
    if (!step) return;
    if (ST.anim) { cancelAnimationFrame(ST.anim); ST.anim = null; }
    const ms = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420, t0 = performance.now();   // i18n-ignore: a media query
    let last = null;
    const frame = (now) => {
      if (last && cam.up !== last) return;   // something else set the camera meanwhile
      const k = ms ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1;
      step(k * k * (3 - 2 * k));
      last = cam.up;
      view.invalidate();
      if (k < 1) levelling = requestAnimationFrame(frame);
    };
    if (ms) levelling = requestAnimationFrame(frame); else frame(t0);
  }
  function frameSelection() {
    const bb = tools.selBox();
    if (!bb) { zoomExtents(); return; }
    const pad = 0.05;
    cam.fit({ min: bb.min.map((v) => v - pad), max: bb.max.map((v) => v + pad) });
    view.invalidate();
  }

  return { act, stalePrint, solidsLib, selectAll, hideSelection, isolateSelection, stdView, frameSelection, levelView };
}
