/* SPDX-License-Identifier: Apache-2.0 */
/**
 * export-ui.js: modelcraft.js's 0 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountExport(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import * as i18n from "./i18n.js";
import { pngName } from './viewimage.js';
import { part } from './io-parts.js';   // PERF.51: the writers load when an export first needs one
import { cleanUnit, unitFor, gltfUnit, UNIT_TABLE } from './io/mesh-unit.js';   // 0.16 MW.1714
import { glbToGltf } from './io/meshfmt/gltf-text.js';
import { uw } from './mesh-unit-words.js';
import { cleanScene } from './model.js';   // 0.14 MW.390: the ready cameras save scenes
import { el } from './ui-util.js';   // 0.14 MW.389
import { cleanExportChoice, FACES_AS, SUBDIV_AS } from './drawing-data.js';
import { cleanUp, upFor, follows } from './io/mesh-up.js';   // 0.16 MW.1142
import { hasGameSet } from './game-set-names.js';   // 0.14 MW.149
import { formatLength } from './units.js';   // 0.14 MW.282: the scale bars

export function mountExport(ctx) {
  const { ST, ui, model, cam, host, view, tools, print, printView, closeMenus, openVideo, download, base, modelText, exportInWorker, saveAs, root } = ctx;

  const lightsTick = () => { const c = root.querySelector('[data-export-lights]'); return !c || c.checked; };   // 0.14 MW.394: the export menu's Lights tick, on by default
  // 0.16 MW.1142: the Up axis choice of the mesh files (kept in this browser); the select sits in the Export menu beside the Lights tick
  const upSel = root.querySelector('[data-export-up]');
  if (upSel) {
    try { upSel.value = cleanUp(localStorage.getItem('modelcraft.meshUp')); } catch { /* private window */ }
    upSel.addEventListener('change', () => { try { localStorage.setItem('modelcraft.meshUp', cleanUp(upSel.value)); } catch { /* private window */ } print(ctx.t('io.export.up.set', { what: upSel.selectedOptions[0]?.textContent || '' })); });
  }
  const upNow = () => cleanUp(upSel ? upSel.value : 'auto');
  // 0.16 MW.1714: the Unit choice of the mesh files and the glTF unit choice, kept in this browser beside Up axis
  const kept = (sel, key, clean, said) => {
    const el2 = root.querySelector(sel);
    if (el2) {
      try { el2.value = clean(localStorage.getItem(key)); } catch { /* private window */ }
      el2.addEventListener('change', () => { try { localStorage.setItem(key, clean(el2.value)); } catch { /* private window */ } print(uw(said, { what: el2.selectedOptions[0]?.textContent || '' })); });
    }
    return () => clean(el2 ? el2.value : null);
  };
  const unitNow = kept('[data-export-unit]', 'modelcraft.meshUnit', cleanUnit, 'mw1714.unit.set');
  const gltfNow = kept('[data-export-gltf-unit]', 'modelcraft.gltfUnit', gltfUnit, 'mw1714.gltf.set');
  const unitSaid = (k) => { const u = unitFor(k, unitNow()); return u === UNIT_TABLE[k] ? '' : ' ' + uw('mw1714.said', { unit: uw('mw1714.name.' + u) }); };
  /** A model so far from the origin that an STL file's numbers are coarse there: said, with the size of their steps. */
  const stlFarNote = async () => {
    const { FAR } = await import('./io/far.js'), bb = model.bbox();
    if (!bb || ![...bb.min, ...bb.max].some((v) => Math.abs(v) >= FAR)) return '';   // nothing out there: no second walk over the faces
    const { stlReach } = await import('./io/stl.js'), { reach, step } = stlReach(model, { unit: unitNow() });
    if (reach < FAR) return '';
    const inch = ['in', 'ft-in', 'ft', 'yd', 'mi', 'mil'].includes(model.units);
    return ' ' + ctx.t('app.export.stl.far', { far: formatLength(reach, model.units), step: +(step * (inch ? 1 / 0.0254 : 1000)).toPrecision(2), unit: ctx.unitWords(inch ? 'in' : 'mm') });
  };
  const upSaid = (k) => (follows(k) ? ' ' + ctx.t('io.export.up.said', { axis: upFor(k, upNow()).toUpperCase() }) : '');
  ST.liveView = null;   // 0.7 RT.3 (session realtime): the live view, one at a time
  root.querySelectorAll('[data-export]').forEach((b) => b.addEventListener('click', async () => {
    closeMenus();
    tools.escape();
    const kind = b.dataset.export;
    try {
      if (kind === 'live' || kind === 'live-window') {
        // the model in the real-time look beside the view, following edits (rt/rt-view.js; ModelCraft's adapter rt/rt-mc.js)
        const [{ openLiveView }, { mcLive }, { pagePool }] = await Promise.all([import('./rt/rt-view.js'), import('./rt/rt-mc.js'), import('./compute/runtime.js')]);
        ST.liveView?.close();
        const scatter = { get: () => ST.scatterSets, set: (list) => { ST.scatterSets = list; model.dirty = true; } };   // RT.5: saved with the file
        // RT.4: Share needs saving, the file's name and the animation path (the timeline, else the scenes made into one)
        const animation = () => { if (!ST.timeline.has() && model.scenes.length >= 2) ST.timeline.fromScenes(); return ST.timeline.has() ? ST.timeline.anim : null; };
        ST.liveView = await openLiveView(mcLive({ model, cam, view, host, settings: () => ST.renderSettings || {}, scatter, download: (blob, name) => download(blob, name, blob.type || 'application/octet-stream'), fileBase: base, animation }), { t: ctx.t, parent: root, pool: await pagePool({}), window: kind === 'live-window' });
        return;
      }
      if (kind === 'usd') { await saveAs(true); return; }   // 0.7 XF.9
      if (kind === 'print3d') { await ctx.print3d(); return; }
      if (kind === 'video') { await openVideo(); return; }   // 0.6 LC.10
      if (kind === 'render') {
        // a rendered picture of the view (0.5 RC.11): the shared renderer in render/, ModelCraft's adapter render-mc.js
        if (!model.root.faces.size && !model.root.insts.size && !host.renderExtra?.info?.()) { print(ctx.t('app.export.empty')); return; }
        const [{ openRenderDialog }, { mcScene, mcColors }] = await Promise.all([import('./render/render-ui.js'), import('./render-mc.js')]);
        const species = await (await import('./detail-swap.js')).speciesFor(model);
        openRenderDialog({
          scene: (s) => mcScene(model, cam, view.style, s, { extra: host.renderExtra, colorShow: view.colorShow, detail: true, species }),
          prepare: async () => { try { await host.renderExtra?.prepare?.(); } catch { /* the scan stays out of the picture */ } },   // MW.1190: the Point clouds add-on's points, read once
          scans: () => host.renderExtra?.info?.() || null,
          viewSize: () => ({ w: ui.gl.clientWidth, h: ui.gl.clientHeight }),
          colors: () => mcColors(model),
          modelSun: () => { const s = view.style.sun || {}; return { month: s.month || 6, day: s.day || 21, hour: s.hour ?? 15, ...(Number.isFinite(s.lat) ? { lat: s.lat } : {}), ...(Number.isFinite(s.lon) ? { lon: s.lon } : {}), ...(Number.isFinite(s.tz) ? { tz: s.tz } : {}) }; },
          // 0.14 MW.390: the view camera as the Render dialog's field of view box and ready cameras read and set it; a ready camera is a saved scene
          camera: () => ({ eye: cam.eye.slice(), target: cam.target.slice(), fov: cam.fov, persp: cam.persp, aspect: cam.aspect, minDist: Math.max(cam.near, 1e-3), maxDist: 1e6 }),
          setCamera: (c) => {
            const prev = cam.toJSON(), up = c.keepUp ? cam.up : null;
            cam.set({ eye: c.eye || cam.eye, target: c.target || cam.target, fov: c.fov || cam.fov, persp: c.persp !== undefined ? c.persp : cam.persp }); cam.up = up; cam.clip(cam.sceneRadius); view.invalidate();
            if (c.step) {   // Keep the size moved the eye with the angle: one Undo returns both
              const next = cam.toJSON(), put = (j) => () => { cam.set(j); cam.clip(cam.sceneRadius); view.invalidate(); };
              model.sideStep(c.step, put(prev), put(next)); host.changed?.();
            }
          },
          addScene: (name) => {
            let n = name, k = 1;
            while (model.scenes.some((s) => s.name === n)) n = name + ' ' + (++k);
            const s = cleanScene({ name: n, cam: cam.toJSON(), style: view.style, vis: model.captureVis() });
            model.change(ctx.t('ui.scenes.add'), (m) => { m.scenes = [...m.scenes, s]; }, []);
            ctx.scenesChanged?.();
            return n;
          },
          nightLamps: () => { const L = [...model.lights].filter(([, l]) => !l.on); if (L.length) model.change(ctx.t('render.light.night'), (m) => { for (const [id] of L) m.setLight(id, { on: true }); }, []); return { total: model.lights.size, switched: L.length }; },
          settings: ST.renderSettings,
          save: (s) => { ST.renderSettings = s; },
          download: (blob, name) => download(blob, name, blob.type || 'application/octet-stream'),   // 0.7 RN.9: PNG, 16-bit PNG, JPEG, WebP, EXR, .ccrender
          appName: 'ModelCraft',
          say: print,   // 0.14 MW.362: the kept copy's status line
          fileBase: base,
          // 0.8 RE.2/RE.6 (engines' hand-over, mounted by model_PART_3): the package another engine renders (USD, + glTF for "Open in …")
          handoff: async (s, z) => { const { mcHandoff } = await import('./handoff-mc.js'); return mcHandoff({ model, cam, style: view.style, file: JSON.parse(modelText()), name: base() })(s, z); },
          onClose: () => { view.invalidate(); ui.over.focus({ preventScroll: true }); },
          parent: root,
        });
        return;
      }
      if (kind === 'pdf' || kind === 'print') {
        // the view on a page (0.4 M13): twice its screen size, with what it shows (dimensions too), and a caption
        const blob = await view.png(2, kind === 'pdf' ? 'image/jpeg' : 'image/png', 0.92);   // i18n-ignore: media types
        const bmp = await createImageBitmap(blob), w = bmp.width, h = bmp.height;
        bmp.close?.();
        const caption = ctx.t('app.print.caption', { file: base(), date: new Date().toLocaleDateString(i18n.locale() === 'en-XA' ? 'en' : i18n.locale(), { dateStyle: 'medium' }), unit: ctx.unitWords(model.units) });
        const paper = model.units === 'ft-in' || model.units === 'in' ? 'letter' : 'a4';   // i18n-ignore: paper keys
        if (kind === 'pdf') {
          const { viewPdf } = await import('./viewpdf.js');
          const pdf = viewPdf({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: w, height: h, caption, paper });
          download(pdf, base() + '.pdf', 'application/pdf');
          print(ctx.t('app.export.pdf', { file: base() + '.pdf', paper: ctx.t(paper === 'a4' ? 'app.print.a4' : 'app.print.letter') }));
        } else printView(blob, caption, paper);
        return;
      }
      if (kind === 'four-views') {
        // 0.14 MW.282: the front, right, top and a corner view of the model on one picture (four-views-dialog.js, loaded when first asked for)
        if (!model.bbox()) { print(ctx.t('app.export.empty')); return; }
        const { openFourViews } = await import('./four-views-dialog.js');
        await openFourViews({ root, t: ctx.t, view, model, formatLength, base, download, say: print, isOpenGroup: () => host.path.length > 0, focusView: () => ui.over.focus({ preventScroll: true }) });
        return;
      }
      if (kind === 'view-svg') {
        // 0.14 MW.443: the view as an SVG with layers (view-svg-dialog.js, loaded when first asked for)
        if (!model.bbox()) { print(ctx.t('app.export.empty')); return; }
        const { openViewSvg } = await import('./view-svg-dialog.js');
        await openViewSvg({ root, t: ctx.t, view, cam, model, changed: () => ctx.afterHistory?.(), base, download, say: print, isOpenGroup: () => host.path.length > 0, focusView: () => ui.over.focus({ preventScroll: true }) });
        return;
      }
      if (kind === 'png' || kind === 'png2') {
        // the view as an image (0.4 1.7): what is on screen; presentation view (Shift+P) for a clean one
        const scale = kind === 'png2' ? 2 : 1, blob = await view.png(scale), name = pngName(base(), scale);
        download(blob, name, 'image/png');
        print(ctx.t(ST.presentation ? 'app.export.png' : 'app.export.png.tip', { file: name, w: Math.round(ui.gl.clientWidth * view.renderer.getPixelRatio() * scale), h: Math.round(ui.gl.clientHeight * view.renderer.getPixelRatio() * scale) }));
        return;
      }
      if (kind === 'original') { await (await import('./convert/original.js')).saveOriginal({ t: ctx.t, app: 'ModelCraft', download, say: print }); return; }   // 0.14 CVT.1: the opened file, byte for byte
      if (kind === 'ifc-engine') { await (await import('./engine-import.js')).exportEngineIfc({ model, t: ctx.t, print, ask: ctx.ask, download }); return; }   // 0.14 CVT.1
      if (!model.root.faces.size && !model.root.insts.size && !model.root.edges.size) { print(ctx.t('app.export.empty')); return; }
      // 0.14 CVT.1: FreeCAD, SolidWorks, Fusion, Rhino, USD from the model's faces (engine-export.js)
      if (['step', 'iges', 'fcstd', 'sldprt', 'f3d', '3dm', 'usd-exact'].includes(kind)) { await (await import('./engine-export.js')).writeCadFile(kind, { model, t: ctx.t, print, download, base: base() }); return; }
      // 0.14 MW.149: a model with a game engine set asks whether FBX and glTF write it (game-set-dialog.js)
      let gameSet;
      if ((kind === 'glb' || kind === 'gltf' || kind === 'fbx' || kind === 'fbx-z') && hasGameSet(model)) {
        const { askWriteSet } = await import('./game-set-dialog.js');
        gameSet = await askWriteSet({ root, t: ctx.t });
        if (gameSet === null) return;
      }
      // 0.10 PERF.38: glTF, DAE and OBJ are written in the worker pool (file-text.js exportFile); without one, here
      const w = kind === 'glb' || kind === 'gltf' || kind === 'dae' || kind === 'obj' ? await exportInWorker(kind === 'gltf' ? 'glb' : kind, { gameSet, up: upNow(), unit: unitNow(), gltfUnit: gltfNow() }) : null;
      if (kind === 'glb' || kind === 'gltf') {
        const bytes = w ? w.bytes : (await part('gltf')).exportGltf(model, { gameSet, unit: gltfNow() }).bytes, mm = gltfNow() === 'mm' ? ' ' + uw('mw1714.said.gltfmm') : '';
        if (kind === 'glb') download(bytes, base() + '.glb', 'model/gltf-binary'); else download(glbToGltf(bytes), base() + '.gltf', 'model/gltf+json');
        if (kind === 'gltf') { print(uw('mw1714.done.gltf', { file: base() + '.gltf' }) + mm); return; }
      }
      else if (kind === 'dae') download(w ? w.text : (await part('io')).exportDAE(model, { name: base(), up: upNow() }), base() + '.dae', 'model/vnd.collada+xml');
      else if (kind === 'obj') {
        // 0.7 XF.3 (io/obj.js): meshes with their UVs and normals; colours as a .mtl beside it (M8); with imported textures,
        // the .obj, the .mtl and the pictures go out together as one .zip
        const r = w ? { obj: w.text, ...w.extra } : (await part('obj')).exportObj(model, { base: base(), up: upNow(), unit: unitNow() });
        if (!r.mtl) download(r.obj, base() + '.obj', 'text/plain');
        else if (!r.images.length) { download(r.obj, base() + '.obj', 'text/plain'); setTimeout(() => download(r.mtl, r.mtlName, 'text/plain'), 400); }
        else {
          const { zip } = await import('./bcf.js');
          const te = new TextEncoder();
          const objBytes = typeof r.obj === 'string' ? te.encode(r.obj) : new Uint8Array(await r.obj.arrayBuffer());   // 0.11 PERF.26: a Blob past 300 M characters
          download(zip([{ name: r.mtlName.replace(/\.mtl$/, '.obj'), data: objBytes }, { name: r.mtlName, data: te.encode(r.mtl) }, ...r.images.map((i) => ({ name: i.name, data: i.bytes }))]), base() + '.zip', 'application/zip');
          print(ctx.t('io.export.obj.zip', { file: base() + '.zip', n: r.images.length }));
        }
        const brushed = w ? r.brushed : r.report.brushed;   // 0.15 MW.746: say how many colors the brushed paint became
        if (brushed) print(ctx.t('io.export.obj.brushed', { n: brushed }));
      }
      else if (kind === 'stl') download((await part('stl')).exportStl(model, { up: upNow(), unit: unitNow() }).bytes, base() + '.stl', 'model/stl');   // 0.7 XF.3: with VisCAM colours when painted
      else if (kind === 'ply') { const r = (await part('ply')).exportPly(model, { up: upNow() }); download(r.bytes, base() + '.ply', 'application/octet-stream'); print(ctx.t('io.export.ply', { file: base() + '.ply', faces: r.report.faces })); }
      else if (kind === 'scad') {   // 0.16 MW.1195: a script of polyhedrons, millimeters, Z up (io/mesh-writers.js)
        const W = await import('./io/mesh-writers.js');
        let r; try { r = W.exportScad(model, { name: base() }); } catch (e) { print(ctx.t('io.export.mesh.failed', { error: e && e.message ? e.message : String(e) })); return; }
        if (r.text === null) { print(ctx.t('io.export.mesh.nothing')); return; }
        download(new TextEncoder().encode(r.text), base() + '.scad', 'text/plain');
        print(ctx.t(r.report.open ? 'io.export.scad.open' : 'io.export.scad', { file: base() + '.scad', objects: r.report.objects, triangles: r.report.triangles.toLocaleString(), open: r.report.open }));
        return;
      }
      else if (kind === 'wrl' || kind === 'amf') {   // 0.16 MW.1087: one object per top-level group or component (io/mesh-writers.js)
        const W = await import('./io/mesh-writers.js');
        let r; try { r = kind === 'wrl' ? W.exportVrml(model, { name: base(), up: upNow(), unit: unitNow() }) : W.exportAmf(model, { name: base(), up: upNow(), unit: unitNow() }); } catch (e) { print(ctx.t('io.export.mesh.failed', { error: e && e.message ? e.message : String(e) })); return; }
        if (r.text === null) { print(ctx.t('io.export.mesh.nothing')); return; }
        download(new TextEncoder().encode(r.text), base() + '.' + kind, kind === 'wrl' ? 'model/vrml' : 'application/x-amf');
        if (unitFor(kind, unitNow()) !== UNIT_TABLE[kind]) { print(uw('mw1714.done.unit', { file: base() + '.' + kind, objects: r.report.objects, triangles: r.report.triangles.toLocaleString(), unit: uw('mw1714.name.' + unitFor(kind, unitNow())), axis: upFor(kind, upNow()).toUpperCase() })); return; }   // 0.16 MW.1714: the usual line names the usual unit
        print(ctx.t(kind === 'wrl' ? (upNow() === 'z' ? 'io.export.wrl.zup' : 'io.export.wrl') : 'io.export.amf', { file: base() + '.' + kind, objects: r.report.objects, triangles: r.report.triangles.toLocaleString() }) + (kind === 'amf' ? upSaid('amf') : ''));
        return;
      }
      else if (kind === 'bdf') {   // NASTRAN bulk data: the faces as shell elements (io/nastran-io.js)
        const r = (await import('./io/nastran-io.js')).exportBdf(model);
        if (!r) { print(ctx.t('nas.nothing')); return; }
        download(r.text, base() + '.bdf', 'text/plain');
        print(ctx.t('nas.saved', { file: base() + '.bdf', nodes: r.report.nodes, elements: r.report.elements }));
        return;
      }
      else if (kind === 'fbx' || kind === 'fbx-z') {
        // 0.13 ORS5.2 (io/fbx-export.js over lib/fbx): meshes, normals, UVs, base colours, names and hierarchy, in the model's own unit, Y up; 0.16 MW.1104: 'fbx-z' writes it Z up
        const zUp = kind === 'fbx-z';
        const r = (await part('fbx')).exportFbx(model, { name: base(), gameSet, up: zUp ? 'Z' : 'Y' });
        // MW.633: with baked maps, a .zip: the .fbx (pictures inside it too) and the pictures beside it
        const zipped = r.pictures.length > 0, file = base() + (zipped ? '.zip' : '.fbx');
        const zip = zipped ? (await import('./bcf.js')).zip : null;
        if (zipped) download(zip([{ name: base() + '.fbx', data: r.bytes }, ...r.pictures.map((p) => ({ name: p.name, data: p.bytes }))]), file, 'application/zip');
        else download(r.bytes, file, 'application/octet-stream');
        print(ctx.t(zUp ? 'io.export.fbx.zup' : 'io.export.fbx', { file, meshes: r.report.objects, triangles: r.report.triangles.toLocaleString(), nodes: r.report.nodes, materials: r.report.materials, unit: ctx.unitWords(r.report.units === 'in' ? 'in' : r.report.units) })
          + (zipped ? ' ' + ctx.t('io.export.fbx.maps', { n: r.pictures.length }) : r.report.textures ? ' ' + ctx.t('io.export.fbx.tex', { n: r.report.textures }) : ''));
        return;
      }
      else if (kind === 'ifc') {
        const r = (await part('io')).exportIFCReport(model, { name: base(), lights: lightsTick() });
        download(r.text, base() + '.ifc', 'application/x-step');
        ST.ifcLights = r.report.lights;   // 0.14 MW.394
        if (r.report.elements) {   // 0.14 MW.313: with building classes, say what was written
          const parts = Object.entries(r.report.byClass).map(([c, n]) => ctx.t('bc.count.' + c, { n }));
          if (r.report.plain) parts.push(ctx.t('bc.count.plain', { n: r.report.plain }));
          print(ctx.t('bc.export', { file: base() + '.ifc', list: parts.join(', ') }) + (r.report.lights ? ' ' + ctx.t('ifc.lights.written', { n: r.report.lights }) : ''));
          return;
        }
      }
      else if (kind === 'ifc43') {
        // 0.11 IFC43.2: the same IFC4 file, moved to IFC 4.3 (ifc/export-schema.js → convert.js, loaded now); never saved as 4.3 unless it is
        const { exportIFC } = await part('io');
        const { exportInSchema, noteLines } = await import('./ifc/export-schema.js');
        const r = await exportInSchema(exportIFC(model, { name: base(), lights: lightsTick() }), 'IFC4X3_ADD2');
        if (r.refused) { print(ctx.t('ifc.schema.refused', { why: r.problems[0] ? r.problems[0].text : '' })); return; }
        download(r.text, base() + '.ifc', 'application/x-step');
        print(ctx.t('ifc.schema.exported', { version: ctx.t('ifc.schema.43'), file: base() + '.ifc' }) + (r.n ? ' ' + ctx.t('ifc.schema.problems', { n: r.n }) + ' ' + noteLines(r, 3).join(' ') : ''));
        return;
      }
      else if (kind === 'dxf' || kind === 'dwg') {
        // CAD programs: 3D faces, lines, groups and components as blocks, in the model's unit (0.4 M2)
        // 0.14 MW.389: how faces are written (3D faces, one mesh per group, edges only) and, for subdivided objects, smooth result or control cage; remembered
        const { exportDXF, toDwgModel, cadExportInfo } = await part('io');   // before the question: a part that does not load is said at once
        let fc = cleanExportChoice((() => { try { return JSON.parse(localStorage.getItem('modelcraft.cadFaces') || 'null'); } catch { return null; } })());
        {
          const sub = cadExportInfo(model).subdivided;
          const mk = (id, key, list) => { const sel = el('select', { id, className: 'mc-select', dataset: { cadChoice: key } }, ...list.map((k) => el('option', { value: k }, ctx.t('app.export.cadf.' + (key === 'faces' ? 'faces.' : 'sub.') + k)))); sel.value = fc[key]; return sel; };
          const faces = mk('mcCadFaces', 'faces', FACES_AS), subd = mk('mcCadSub', 'subdiv', SUBDIV_AS);
          const note = el('p', { className: 'mc-note', dataset: { cadNote: '' } });
          const say = () => { note.textContent = ctx.t('app.export.cadf.note.' + faces.value); };
          faces.addEventListener('change', say); say();
          const body = el('div', { dataset: { cadFaces: '' } }, el('p', {}, ctx.t('app.export.cadf.text', { kind: kind.toUpperCase() })),
            el('label', { for: 'mcCadFaces' }, ctx.t('app.export.cadf.faces.h')), faces, note,
            ...(sub ? [el('p', {}, ctx.t('app.export.cadf.sub.note', { n: sub })), el('label', { for: 'mcCadSub' }, ctx.t('app.export.cadf.sub.h')), subd] : []));
          const go = await ctx.ask({ title: ctx.t('app.export.cadf.h'), body, buttons: [['cancel', ctx.t('app.btn.cancel'), 'btn-line'], ['go', ctx.t('app.export.cadf.go'), 'btn-plot']] });
          if (go !== 'go') return;
          fc = cleanExportChoice({ faces: faces.value, subdiv: sub ? subd.value : fc.subdiv });
          try { localStorage.setItem('modelcraft.cadFaces', JSON.stringify(fc)); } catch { /* private window */ }
        }
        let r, data;
        if (kind === 'dxf') { r = exportDXF(model, fc); data = r.text; } else {
          let W = null;
          // the page's import map lists every file of this build: no DWG writer there = not in this build (no 404 fetch)
          const map = (() => { try { return JSON.parse(document.querySelector('script[type="importmap"]')?.textContent || 'null')?.imports || null; } catch { return null; } })();
          const wurl = new URL('./dwg/write.js', import.meta.url);
          const listed = !map || Object.keys(map).some((k) => { try { return new URL(k, location.href).pathname === wurl.pathname; } catch { return false; } });
          if (listed) W = await import('./dwg/write.js').catch(() => null);
          if (!W) { print(ctx.t('app.export.dwg.none')); return; }
          r = toDwgModel(model, { created: new Date(), faces: fc.faces, subdiv: fc.subdiv });
          data = W.writeDwg(r.dwg, { version: 'AC1018' }).bytes;
        }
        download(data, base() + '.' + kind, kind === 'dxf' ? 'image/vnd.dxf' : 'image/vnd.dwg');
        const R = r.report;
        print(ctx.t('app.export.cad', { file: base() + '.' + kind, unit: ctx.unitWords(model.units === 'ft-in' ? 'in' : model.units), faces: R.triangles, lines: R.lines, blocks: R.blocks, inserts: R.inserts }) + (R.flattened ? ' ' + ctx.t('app.export.cad.flat', { n: R.flattened }) : '') + (R.meshes ? ' ' + ctx.t('app.export.cad.mesh', { n: R.meshes }) : '') + (R.cages ? ' ' + ctx.t('app.export.cad.cage', { n: R.cages }) : ''));
        return;
      }
      if (kind === 'stl') window.ccLessons?.emit('print.export');   // MW.223
      const far = kind === 'stl' ? await stlFarNote() : '';
      print(ctx.t(kind === 'ifc' && model.storeys.length ? 'app.export.done.ifc_storeys' : ['stl', 'ifc', 'dae'].includes(kind) ? 'app.export.done.' + kind : 'app.export.done', { file: base() + '.' + kind, n: model.storeys.length }) + (kind === 'stl' || kind === 'ply' || kind === 'obj' || kind === 'dae' ? upSaid(kind) : '') + (kind === 'stl' || kind === 'obj' ? unitSaid(kind) : '') + (kind === 'glb' && gltfNow() === 'mm' ? ' ' + uw('mw1714.said.gltfmm') : '') + (kind === 'ifc' && ST.ifcLights ? ' ' + ctx.t('ifc.lights.written', { n: ST.ifcLights }) : '') + far);
    } catch (err) { print(ctx.t('app.export.failed', { error: err.message })); }
  }));
}
