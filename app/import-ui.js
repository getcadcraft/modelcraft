/* SPDX-License-Identifier: Apache-2.0 */
/**
 * import-ui.js: modelcraft.js's 4 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountImport(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { uw } from './mesh-unit-words.js';   // 0.16 MW.1714
import { keepOriginal } from './convert/original.js';
import { el } from './ui-util.js';
import { part } from './io-parts.js';   // PERF.51: the readers load when a file first needs one
import { Model } from './model.js';
import { ident } from './vec.js';
import * as i18n from './i18n.js';
import { busy } from './app-busy.js';
import { sizeText } from './restore-mc.js';
import { painted, orStopped, throwIfStopped, stoppedError } from './open-stop.js';
import { carded } from './open-read.js';   // 0.16: the other formats read off the page, with Stop
import { engineExtensions, extensionOf } from './convert/host.js';

// 0.14 CVT.1: CAD formats read by the conversion engine (engine-import.js, loaded on the first such file)
// 0.14 CVT.3 (lane B): mesh / scene formats read by the shared readers (./io/meshfmt/, master lib/meshfmt)
const SCENE_EXTS = new Set(['3ds', 'wrl', 'x3d', 'off', 'amf', 'vtk', 'vtu', 'vtp', 'splat', 'spz', 'wrz', 'blend', 'scad', 'csg', 'u3d', 'pdf', 'unitypackage', 'ksplat', 'b3d', 'rlf', 'prisma']);
const ENGINE_EXTS = new Set(engineExtensions(['step', 'stp', 'p21', '3dm', 'usd', 'usda', 'usdc', 'usdz', 'cadir']));

export function mountImport(ctx) {
  const { model, host, tools, print, dynamicNote, hideHint, afterHistory, ctxDef, zoomExtents, fileHost, bytesOf, ask, download } = ctx;

  /**
   * 0.11 PERF.7: a glTF, OBJ, STL or PLY is read, welded and built into meshes in the page's worker pool (import-job.js), and only
   * grafted into the model here: the page thread no longer holds for seconds on a big file. null = do it on the page as before (no
   * workers, a Draco file, a job that failed for another reason than the file, or ?import=page, which tests use for "before").
   * The read runs under the shared card: Stop ends the worker (pool.js) and throws `openStopped`, which must never reach the page
   * import below (it could not be stopped). The last step, placing, holds the page, so Stop goes first.
   */
  async function importInWorker(kind, file, companions, name, label) {
    if (/[?&]import=page(&|$)/.test(location.search) || typeof Worker !== 'function') return null;
    // a small file waits longer for its card: a worker that has just been replaced takes a moment to load, and the card must not flash
    const small = companions.reduce((n, f) => n + (f.size || 0), file.size || 0) < 1048576;
    return busy({ title: ctx.t('mc.open.h', { file: file.name }), detail: file.size ? sizeText(file.size) : '', delayMs: small ? 1500 : 300 }, async (job) => {
      job.stage(ctx.t('mc.open.reading'));
      let pool;
      try { pool = await (await import('./compute/runtime.js')).pagePool({ sceneBytes: file.size || 0 }); } catch { return null; }
      let meshoptUrl = null;
      try { meshoptUrl = import.meta.resolve('meshopt-decoder'); } catch { /* no import map entry: meshopt files are refused, as on the page without one */ }
      const whole = async (f) => { const u = await orStopped(job, bytesOf(f)); return u.byteOffset === 0 && u.byteLength === u.buffer.byteLength ? u.buffer : u.slice().buffer; };
      const bytes = await whole(file);
      const comp = [];
      for (const f of companions) comp.push({ name: f.name, bytes: await whole(f) });
      let pkg;
      try {
        pkg = await pool.run(new URL('./import-job.js', import.meta.url).href, 'importJob', { kind, bytes, companions: comp, name, lang: i18n.catalog(), meshoptUrl },
          { priority: 5, transfer: [bytes, ...comp.map((c) => c.bytes)], signal: job.signal });
      } catch (e) {
        if (job.signal.aborted || (e && e.code === 'cancelled')) throw stoppedError();   // before the page fallback: a stopped read never starts a second one
        console.warn('import in the worker failed, importing on the page', e); return null;
      }
      throwIfStopped(job);
      if (!pkg || pkg.pageOnly) return null;
      if (pkg.fail) throw new Error(pkg.fail);
      const { graftImport } = await import('./import-job.js');
      await painted();   // a Stop pressed in this last moment still counts
      throwIfStopped(job);
      job.canStop(false);
      job.stage(ctx.t('mc.open.placing'));
      await painted();
      return model.change(label, (m) => { const x = graftImport(m, pkg); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
    });
  }

  /** 0.8 EG.60 (round 3): Organize › Furnish a room… — the selected floor face furnished by the shared planner (furnish-mc.js over lib/furnish)
   *  with the starter library's furniture, one group on the Furniture tag, one undo step; what did not fit goes to Problems as notes. */
  let furnishSrc = null;
  async function furnishSelected() {
    const s = host.sel.length === 1 && host.sel[0].t === 'f' ? host.sel[0] : null;
    const F = await import('./furnish-mc.js');
    const room = s && F.roomOfFace(model, host.path, s.id);
    if (!room) { print(ctx.t('eg60.mc.pick')); return; }
    const open = F.openingsNear(model, room);
    const kind = el('select', { className: 'select-cc', dataset: { furnishKind: '' } }, el('option', { value: '' }, ctx.t('eg60.kind.guess')), ...F.KINDS.map((k) => el('option', { value: k }, ctx.t('eg60.kind.' + k))));
    const body = el('div', { className: 'mc-props' },
      el('p', { className: 'mc-note span' }, ctx.t('eg60.intro')),
      el('p', { className: 'mc-note span', dataset: { furnishRoom: '' } }, ctx.t('eg60.mc.room', { area: (Math.round(room.area * 10) / 10).toLocaleString(), doors: open.doors.length, windows: open.windows.length })),
      el('label', {}, ctx.t('eg60.kind')), kind);
    if (await ask({ title: ctx.t('eg60.title'), body, buttons: [['cancel', ctx.t('app.btn.cancel'), 'btn-line'], ['go', ctx.t('eg60.go'), 'btn-plot']] }) !== 'go') return;
    const planned = F.planRoom(model, { path: host.path, fid: s.id, kind: kind.value || null });
    const kindWord = ctx.t('eg60.kind.' + planned.kind);
    if (!planned.plan.placements.length) { print(ctx.t('eg60.mc.none', { kind: kindWord })); return; }
    const [{ buildStarter }, { footprint }] = await Promise.all([import('./starter.js'), import('./furnish.js')]);
    tools.escape();
    const group = ctx.t('eg60.mc.group', { kind: kindWord });
    const out = model.change(ctx.t('eg60.mc.undo'), (m) => F.furnishRoom(m, planned, { path: host.path, names: { group, tag: ctx.t('eg60.mc.tag') }, buildStarter, starterName: (id) => ctx.t('app.starter.' + id), footprint }));
    host.setSel([{ t: 'i', id: out.instance }]);
    ctx.tagsDrawn = ''; afterHistory();
    const skipped = planned.plan.skipped.map((x) => ctx.t('app.starter.' + (F.STARTER_OF[x.family] || 'table')));
    print(ctx.t('eg60.mc.done', { kind: kindWord, n: out.placed.length, group }) + (planned.guessed ? ' ' + ctx.t('eg60.guessed') : '') + (skipped.length ? ' ' + ctx.t('eg60.skipped', { list: skipped.join(', ') }) : ''));
    // what did not fit: shared Problems notes (rule 29), about this room's group
    const P = window.ccProblems;
    if (P && document.getElementById('cc-problems')) {
      furnishSrc ??= P.source({ id: 'modelcraft.furnish', kind: 'check', label: ctx.t('problems.src.furnish') });
      const { furnishProblems } = await import('./furnish.js');
      furnishSrc.set(furnishProblems({}, planned.plan, { id: 'i:' + out.instance, label: group, t: ctx.t }).map((p) => ({ ...p, source: { name: 'modelcraft.furnish' }, text: ctx.t(p.msg.key, { ...p.msg.vars, piece: ctx.t('app.starter.' + (F.STARTER_OF[p.msg.vars.piece] || 'table')) }) })));
    }
  }

  /** 0.8 EG.36 (round 3): File › Import a sketch photo… — a photo of a hand sketch becomes edges on the ground (sketch-photo-mc.js over the
   *  shared cc-photosketch): the paper is found and straightened, each pen colour is a group with its own tag, one undo step. */
  async function importSketchPhoto() {
    const [f] = await fileHost.openFile({ types: [{ description: ctx.t('mc.sketch.file'), extensions: ['.jpg', '.jpeg', '.png', '.tif', '.tiff'] }] }).catch((err) => { print(ctx.t('app.open.failed', { error: err.message })); return []; });
    if (!f) return;
    const SK = await import('./sketch-photo-mc.js');
    const paper = el('select', { className: 'select-cc', dataset: { sketchPaper: '' } }, el('option', { value: 'auto' }, ctx.t('mc.sketch.paper.auto')), ...SK.PAPERS.map((p) => el('option', { value: p.key }, ctx.t('mc.sketch.paper.' + p.key))));
    const scale = el('input', { className: 'mc-input mc-num', type: 'number', min: '1', max: '100000', step: '1', value: String(model.units === 'ft-in' || model.units === 'in' ? 48 : 100), dataset: { sketchScale: '' } });
    const colours = el('input', { type: 'checkbox', checked: true, dataset: { sketchColours: '' } });
    const body = el('div', { className: 'mc-props' },
      el('label', {}, ctx.t('mc.sketch.paper')), paper,
      el('label', {}, ctx.t('mc.sketch.scale')), el('span', { className: 'mc-inline' }, '1 : ', scale),
      el('label', {}, ctx.t('mc.sketch.colours')), colours,
      el('p', { className: 'mc-note span' }, ctx.t('mc.sketch.note')));
    if (await ask({ title: ctx.t('mc.sketch.h', { file: f.name }), body, buttons: [['cancel', ctx.t('app.btn.cancel'), 'btn-line'], ['go', ctx.t('mc.sketch.go'), 'btn-plot']] }) !== 'go') return;
    const n = Math.round(Number(scale.value));
    if (!(n >= 1 && n <= 100000)) { print(ctx.t('mc.sketch.bad_scale')); return; }
    print(ctx.t('mc.sketch.reading', { file: f.name }));
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    let res;
    try {
      res = await SK.sketchPhoto(await bytesOf(f), { paper: paper.value, scale: n, colours: colours.checked, decodeJpeg: async (b) => {
        const bmp = await createImageBitmap(new Blob([b])), c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d');
        g.drawImage(bmp, 0, 0); const rgba = g.getImageData(0, 0, bmp.width, bmp.height).data, data = new Uint8Array(bmp.width * bmp.height * 3);
        for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { data[j] = rgba[i]; data[j + 1] = rgba[i + 1]; data[j + 2] = rgba[i + 2]; }
        return { w: bmp.width, h: bmp.height, channels: 3, data };
      } });
    } catch (err) { print(ctx.t('mc.sketch.failed', { error: String(err?.message || err) })); return; }
    if (!res.entities.length) { print(ctx.t('mc.sketch.empty', { file: f.name })); return; }
    tools.escape();
    const names = Object.fromEntries(['black', 'red', 'blue', 'green'].map((k) => [k, ctx.t('mc.sketch.tag.' + k)]));
    const out = model.change(ctx.t('mc.sketch.undo'), (m) => SK.addSketch(m, res, { name: ctx.t('mc.sketch.group', { file: f.name.replace(/\.[^.]+$/, '').slice(0, 60) }), into: m.context(host.path).def, names }));
    ctx.tagsDrawn = ''; afterHistory();   // the Tags panel lists the new colour tags
    print(ctx.t('mc.sketch.done', { edges: out.edges, n: out.groups.length, scale: n }) + ' ' + ctx.t(res.found ? 'mc.sketch.found' : 'mc.sketch.whole'));
  }
  /** MW.947: a .3dm's curves and surfaces as they are, into the Surfaces panel (one Undo step there). */
  async function openExact3dm(file, bytes) {
    try {
      const panel = await window.modelcraft.openSurfaces();
      const N = await import('./nurbs/index.js');
      const r = await (await import('./exact-3dm.js')).exactFrom3dm(N, bytes);
      if (r.doc.items.length) {
        const got = panel.session.importDoc(r.doc, ctx.t('ccdm.app.undo'));
        if (!got.ok) { print(ctx.t(got.error.key, got.error.vars)); return; }
        const box = document.querySelector('[data-nurbs]');   // the Surfaces section unfolds to show what came in
        for (let n = box; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true;
        box?.scrollIntoView({ block: 'nearest' });
        if (!ctx.model.bbox()) {   // nothing else in the model: look at the surfaces (their control points, mm to meters)
          const seen = r.doc.items.filter((i) => !N.doc.itemHidden(r.doc, i));   // MW.1742: by what shows (all of them when nothing does)
          const P = (seen.length ? seen : r.doc.items).flatMap((i) => (i.kind === 'curve' ? i.curve.cvs : i.surface.cvs.flat()));
          const at = (f, k) => P.reduce((a, p) => f(a, p[k]), f === Math.min ? Infinity : -Infinity) / 1000;
          ctx.cam.fit({ min: [0, 1, 2].map((k) => at(Math.min, k)), max: [0, 1, 2].map((k) => at(Math.max, k)) });
          ctx.view.invalidate();
        }
      }
      print((await import('./nurbs-ui/panel.js')).report3dm(ctx.t, r.report, file.name));
    } catch (e) { print(e && e.code ? ctx.t(e.code, e.vars) : ctx.t('nurbs.ui.err.failed', { error: String(e?.message || e) })); }
  }
  async function importFile(file, companions = []) {
    if (/\.ccbundle$|ccbundle\.zip$/i.test(file.name)) {   // 0.8 BIM-BUNDLE-OPEN: a project bundle imports its first drawing (no IFC reader here; shared reader and plan, ./bundle/plan.js)
      const r = await (await import('./bundle/plan.js')).expandBundles([file], 'modelcraft', { prefer: ['dwg'], limit: 1 });
      const n = r.notes[0];
      if (!n || n.code === 'failed') { print(ctx.t('bundle.failed', { file: file.name, why: n ? n.why : '' })); return; }
      if (n.code === 'empty' || !r.files.length) { print(ctx.t('bundle.nodrawing', { file: file.name })); return; }
      print(ctx.t('bundle.drawing', { file: file.name }));
      return importFile(r.files[0], companions);
    }
    if (/\.zip$/i.test(file.name)) {   // MW.1101: a .zip that holds .scad scripts: the one the others include is the main file, the rest go with it
      const S = await import('./component-scad-mc.js'), z = await S.scadFilesOfZip(await bytesOf(file)).catch(() => []);
      if (z.length) { const main = z.find((x) => x.name === S.pickMain(z, z[0].name)) || z[0], mk = (x) => new File([x.text], x.name, { type: 'text/plain' }); return importFile(mk(main), z.filter((x) => x !== main).map(mk)); }
    }
    // MW.974: a point cloud scan opens in the Point clouds add-on (offered when it is off or not added)
    { const S = await import('./scan-route.js'); if (await S.isScan(file)) { await S.openScanFile(file, { t: ctx.t, ask, print }); return; } }
    // MW.1213: a Gaussian splat capture is drawn as true splats by the same add-on; with it off or not added the import below goes its old way (colored marks)
    { const S = await import('./scan-route.js'); if (await S.isSplat(file) && await S.openSplatFile(file, { t: ctx.t, ask, print })) return; }
    keepOriginal(file);   // 0.14 CVT.1: Export > Original file, unchanged
    const ext = extensionOf(file.name);   // "part.prt.5" is a .prt
    const name = file.name.replace(/\.[^.]+$/, '').slice(0, 80) || ctx.t('app.import.default');
    const ownExt = ['skp', 'dae', 'obj', 'glb', 'gltf', 'dwg', 'dxf', 'ccbundle', 'ply', 'stl', 'abc', 'fbx', 'usd', 'usda', 'usdc', 'usdz', 'step', 'stp', '3dm', 'sc', 'solidcraft', 'nas', 'bdf', 'dat', 'ifc', 'ifczip'].includes(ext) || ENGINE_EXTS.has(ext) || SCENE_EXTS.has(ext);
    // 0.14 CVT.3: a kind of file this app does not read itself but an add-on does (api.files.importer; the resin slice files .goo .ctb .pwmx .sl1 open in the add-on's own layer viewer)
    if (!ownExt) {
      const imp = window.ccAddons?.importerFor?.(file.name);
      if (imp) {
        try { const r = await imp.read(file, { t: ctx.t, print }); if (r && r.message) print(r.message); } catch (err) { await fileHost.recent.refused(file); print(String(err?.message || err)); }
        return;
      }
    }
    if (!ownExt) { await fileHost.recent.refused(file); print(ctx.t('app.import.kind', { file: file.name })); return; }
    try {
      if ((file.size || 0) > 300 * 1048576) throw new Error(ctx.t('app.import.toobig'));
      tools.escape();
      let r, engine = null;
      const readOff = (kind) => carded(ctx.t, file, kind, { companions, bytesOf });   // 0.16: the card "Opening <file>" with Stop
      if (ENGINE_EXTS.has(ext)) {
        // 0.14 CVT.1: the conversion engine reads it and hands over STEP; the same STEP import as below
        const E = await import('./engine-import.js');
        print('');
        engine = { E, ...(await E.readViaEngine(file, { t: ctx.t })) };
        try {
          const { importStep } = await import('./io/step-import.js');
          r = model.change(ctx.t('convert.undo', { name: engine.got.label }), (m) => { const x = importStep(m, engine.read, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        } finally { engine.cue.close(); }
        E.keepSource(file, engine.got, r.def);   // Export > IFC from the opened file
        print(ctx.t(r.report.curves ? 'convert.done_curves' : 'convert.done', { file: file.name, name: engine.got.label, n: r.report.solids, faces: r.report.faces, curves: r.report.curves }) + (r.report.notes.length ? ' ' + ctx.t('io.import.step_notes', { notes: r.report.notes.slice(0, 3).join(' ') }) : '') + ctx.skipped(r.report));
      } else if (ext === 'ifc' || ext === 'ifczip') {
        // 0.16: an IFC building model, read in a worker: levels, elements as named groups, a tag per class (io/ifc-import.js)
        const { importIfc } = await import('./io/ifc-import.js');
        r = await importIfc(file, { model, path: host.path, name, bytes: await bytesOf(file), t: ctx.t, print, ask, refresh: () => { ctx.tagsDrawn = ''; afterHistory(); } });
        if (!r) { print(ctx.t('ifc.in.stopped')); return; }
        ctx.tagsDrawn = ''; afterHistory();   // the Tags panel lists the class tags
      } else if (ext === 'dxf' || ext === 'dwg') {
        // site plans: lines, polylines with bulges, circles, arcs and blocks → edges on the ground
        const { importDXF, importDWG, addDrawingExtras } = await part('io');
        let read, dwgModel = null;   // dwgModel: 0.5 DB.11 (its dynamic blocks are listed after the import)
        if (ext === 'dxf') {
          const { plan } = await readOff('dxf');
          read = (m, opts) => importDXF(m, plan, name, opts);
        } else {
          print(ctx.t('app.import.reading', { file: file.name }));
          const dwg = (await readOff('dwg')).dwg;
          dwgModel = dwg;
          read = (m, opts) => importDWG(m, dwg, name, opts);
        }
        let unit = null;
        if (!read(new Model(), {}).units) {
          unit = await ask({ title: ctx.t('app.import.units.h'), text: ctx.t('app.import.units.text', { kind: ext.toUpperCase() }), buttons: [['cancel', ctx.t('app.btn.cancel'), 'btn-line'], ['in', ctx.t('app.import.units.in'), 'btn-line'], ['ft', ctx.t('app.import.units.ft'), 'btn-line'], ['mm', ctx.t('app.import.units.mm'), 'btn-line'], ['m', ctx.t('app.import.units.m'), 'btn-plot']] });
          if (unit === 'cancel') return;
        }
        // 0.14 MW.389: how text, dimensions and hatches come in, and whether blocks keep their data; the choice is remembered
        const DD = await import('./drawing-data.js');
        let drawing = DD.cleanImportChoice((() => { try { return JSON.parse(localStorage.getItem('modelcraft.drawingChoice') || 'null'); } catch { return null; } })());
        {
          const pick = (id, key, list) => { const sel = el('select', { id, className: 'mc-select', dataset: { drawingChoice: key } }, ...list.map((k) => el('option', { value: k }, ctx.t('app.import.draw.' + key + '.' + k)))); sel.value = drawing[key]; return [el('label', { for: id }, ctx.t('app.import.draw.' + key + '.h')), sel]; };
          const data = el('input', { type: 'checkbox', id: 'mcDrawData', checked: drawing.data, dataset: { drawingChoice: 'data' } });
          const body = el('div', { dataset: { drawingImport: '' } }, el('p', {}, ctx.t('app.import.draw.text')),
            ...pick('mcDrawText', 'text', DD.TEXT_AS), ...pick('mcDrawDims', 'dims', DD.DIMS_AS), ...pick('mcDrawHatch', 'hatch', DD.HATCH_AS),
            el('label', { for: 'mcDrawData' }, data, ' ' + ctx.t('app.import.draw.data')));
          const go = await ask({ title: ctx.t('app.import.draw.h'), body, buttons: [['cancel', ctx.t('app.btn.cancel'), 'btn-line'], ['go', ctx.t('app.import.draw.go'), 'btn-plot']] });
          if (go !== 'go') return;
          drawing = DD.cleanImportChoice({ text: body.querySelector('#mcDrawText').value, dims: body.querySelector('#mcDrawDims').value, hatch: body.querySelector('#mcDrawHatch').value, data: data.checked });
          try { localStorage.setItem('modelcraft.drawingChoice', JSON.stringify(drawing)); } catch { /* private window: asked again next time */ }
        }
        // other programs' 3D solids (ACIS, 0.7 D7.25): cc-acis loads with the drawing, the first read only asks for units
        const acis = await import('./acis/index.js');
        // MW.88: a file with solids asks how finely their curved faces are drawn (with the triangles that comes to); the choice is kept in Settings
        const uiq = await import('./acis/ui.js');
        const solidData = [];
        read(new Model(), { unit: unit || undefined, acis, acisCollect: solidData });
        let choice = uiq.cleanChoice(ctx.acisQuality);
        if (solidData.length) {
          const estimateAll = async (c) => { await new Promise((r) => setTimeout(r, 0)); const q = uiq.qualityOf(c); let n = 0; for (const d of solidData) n += acis.estimateAcis(d, q); return n; };
          const ctl = uiq.qualityControls({ value: choice, idPrefix: 'mcImportQ', estimate: estimateAll });
          const body = el('div', { dataset: { acisImportQuality: '' } }, el('p', {}, ctx.t('ccacis.q.import.text', { n: solidData.length })), ctl.el);
          const go = await ask({ title: ctx.t('ccacis.q.import.h'), body, buttons: [['cancel', ctx.t('app.btn.cancel'), 'btn-line'], ['go', ctx.t('ccacis.q.import.go'), 'btn-plot']] });
          if (go !== 'go') return;
          choice = ctl.get();
          ctx.setAcisQuality(choice);
        }
        let made = { labels: 0, dims: 0 };
        r = model.change(ctx.t('app.undo.import_site'), (m) => { const x = read(m, { unit: unit || undefined, acis, acisQuality: uiq.qualityOf(choice), drawing }); const cx = m.context(host.path); m.place(cx.def, x.def.id, ident()); made = addDrawingExtras(m, x.extras, cx.m); return x; }, [model.context(host.path).def.id]);
        const R = r.report;
        const drawNote = (made.labels || made.dims ? ' ' + ctx.t('app.import.draw.made', { labels: made.labels, dims: made.dims }) : '')
          + (R.textPlates ? ' ' + ctx.t('app.import.draw.plates', { n: R.textPlates }) : '')
          + (R.dimsAsLines ? ' ' + ctx.t('app.import.draw.asdims', { n: R.dimsAsLines }) : '')
          + (R.groups ? ' ' + ctx.t('app.import.draw.groups', { n: R.groups }) : '')
          + (R.textsLeft || R.dimsLeft || R.hatchesLeft ? ' ' + ctx.t('app.import.draw.left', { list: [R.textsLeft && ctx.t('app.import.draw.left.texts', { n: R.textsLeft }), R.dimsLeft && ctx.t('app.import.draw.left.dims', { n: R.dimsLeft }), R.hatchesLeft && ctx.t('app.import.draw.left.hatches', { n: R.hatchesLeft })].filter(Boolean).join(', ') }) : '');
        const solidsNote = (R.solids ? ' ' + ctx.t('ccacis.app.import', { n: R.solids, closed: R.solidsClosed }) : '') + (R.solids ? ' ' + ctx.t('ccacis.q.used', { used: uiq.qualityName(R.acisLimited ? R.acisLimited.used : { name: choice.preset === 'custom' ? '' : choice.preset, angle: choice.angle, sag: choice.sag, maxEdge: choice.maxEdge }), n: (R.acisTriangles || 0).toLocaleString('en-US') }) : '') + (R.acisLimited ? ' ' + uiq.limitNote(R.acisLimited) : '') + (R.acisNotDrawn?.length ? ' ' + ctx.t('ccacis.not_drawn', { list: acis.notDrawnText(acis.addNotDrawn(new Map(), R.acisNotDrawn)) }) : '');
        if (!R.edges && !R.faces && R.solids) print(solidsNote.trim() + drawNote + ctx.skipped(R));
        else if (!R.edges && !R.faces && !made.labels && !made.dims) print(ctx.t('app.import.site.empty', { file: file.name }) + ctx.skipped(R) + solidsNote + drawNote);
        else print(ctx.t('app.import.site', { file: file.name, edges: R.edges }) + (R.faces ? ' ' + ctx.t('app.import.site.faces', { n: R.faces }) : '') + (R.texts && !R.labels ? ' ' + ctx.t('app.import.site.texts', { n: R.texts }) : '') + drawNote + ' ' + ctx.t('app.import.site.group') + ctx.skipped(R) + solidsNote + dynamicNote(dwgModel));
      } else if (ext === 'skp') {
        // SketchUp: our own reader (cc-skp, ./skp/), loaded on the first .skp
        print(ctx.t('app.import.skp.reading', { file: file.name }));
        const { skp } = await readOff('skp');
        const { importSKP } = await import('./skp-import.js');
        r = model.change(ctx.t('app.undo.import_skp'), (m) => { const x = importSKP(m, skp, name); const iid = m.place(m.context(host.path).def, x.def.id, ident()); x.annotate([...host.path, iid]); return x; }, [model.context(host.path).def.id]);
        const rep = r.report;
        const un = rep.unread;
        print(ctx.t('app.import.skp.done', { file: file.name, version: rep.version, faces: rep.faces, n: rep.components })
          + (rep.tags ? ' ' + ctx.t('app.import.skp.tags', { n: rep.tags }) : '')
          + (rep.hidden ? ' ' + ctx.t('app.import.skp.hidden', { n: rep.hidden }) : '')
          + (rep.untagged ? ' ' + ctx.t('app.import.skp.untagged', { n: rep.untagged }) : '')
          + (rep.texturedKept ? ' ' + ctx.t('app.import.skp.textures_kept', { n: rep.texturedKept }) : '')
          + (rep.textured > (rep.texturedKept || 0) ? ' ' + ctx.t('app.import.skp.textures', { n: rep.textured - (rep.texturedKept || 0) }) : '')
          + (rep.dims ? ' ' + ctx.t('app.import.skp.dims_in', { n: rep.dims }) + ' ' + ctx.t('app.import.skp.confirm') : '')
          + (rep.texts ? ' ' + ctx.t('app.import.skp.texts_in', { n: rep.texts }) : '')
          + (rep.typed ? ' ' + ctx.t('app.import.skp.dims_typed', { n: rep.typed }) : '')
          + (rep.oneWay ? ' ' + ctx.t('app.import.skp.dims_one_way', { n: rep.oneWay }) : '')
          + (rep.onFace ? ' ' + ctx.t('app.import.skp.texts_face', { n: rep.onFace }) : '')
          + (rep.annoHidden ? ' ' + ctx.t('app.import.skp.anno_hidden', { n: rep.annoHidden }) : '')
          + (rep.annoLeft ? ' ' + ctx.t('app.import.skp.anno_left', { n: rep.annoLeft }) : '')
          + (un.dims ? ' ' + ctx.t('app.import.skp.dims_not', { n: un.dims }) : '')
          + (un.texts ? ' ' + ctx.t('app.import.skp.texts_not', { n: un.texts }) : '')
          + (un.annotations ? ' ' + ctx.t('app.import.skp.annos_not', { n: un.annotations }) : '')
          + ctx.skipped(rep));
      } else if (ext === 'dae') {
        const { importDAE } = await part('io');
        const { doc } = await readOff('dae');
        r = model.change(ctx.t('app.undo.import_dae'), (m) => { const x = importDAE(m, doc, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        const rep = r.report;
        const conv = [rep.up !== 'Z_UP' && ctx.t('app.import.dae.up', { axis: rep.up === 'Y_UP' ? 'Y' : 'X' }), rep.meter !== 1 && ctx.t('app.import.dae.unit', { m: rep.meter })].filter(Boolean);
        print((rep.components ? ctx.t('app.import.dae.comps', { file: file.name, faces: rep.faces, n: rep.components }) : ctx.t('app.import.dae', { file: file.name, n: rep.faces }))
          + (conv.length ? ' ' + ctx.t('app.import.dae.converted', { how: conv.join(', ') }) : '') + ctx.skipped(rep));
      } else if (ext === 'usd' || ext === 'usda' || ext === 'usdc' || ext === 'usdz') {
        // 0.7 XF.2 (usd-modelcraft.js on cc-usd): any USD scene in as groups, meshes, components, lamps and cameras;
        // layers it refers to come from the files dropped with it
        const { scene } = await readOff('usd');
        const { importUsd } = await import('./usd-modelcraft.js');
        r = model.change(ctx.t('usd.undo.import'), (m) => { const x = importUsd(m, scene, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        print(ctx.t('usd.imported', { name: file.name, meshes: r.report.meshes, materials: r.report.materials }) + (r.report.notes.length ? ' ' + ctx.t('usd.note.notes', { notes: r.report.notes.slice(0, 3).join(' ') }) : ''));
      } else if (ext === 'sc' || ext === 'solidcraft') {
        // 0.12 (owner 2026-11-28): a SolidCraft design as shapes, one group per body; cc-sc (io/sc/) is PartCraft's reader, loaded on the first .sc
        print(ctx.t('io.import.sc.reading', { file: file.name }));
        const SC = await import('./io/sc-import.js');
        let design;
        try { design = (await readOff('sc')).design; } catch (err) { if (err?.openStopped) throw err; await fileHost.recent.refused(file); throw err && err.code ? new Error(i18n.has(err.code) ? ctx.t(err.code, err.vars) : err.code) : err; }
        if (!design.bodies.length) {
          const why = design.cache.why && i18n.has(design.cache.why.key) ? ' (' + ctx.t(design.cache.why.key, design.cache.why.vars || {}).replace(/\.$/, '') + ').' : '.';
          print(ctx.t('io.import.sc.nosolids', { file: file.name, why }));
          return;
        }
        const pool = SC.scWorkerRun();
        let results;
        try {
          // 0.16: building the bodies is part of the open: the same card, with Stop (the pool is closed, nothing arrives later)
          results = await busy({ title: ctx.t('mc.open.h', { file: file.name }), delayMs: (file.size || 0) < 1048576 ? 1500 : 300 }, async (job) => {
            job.stage(ctx.t('io.import.sc.working', { done: 0, n: design.bodies.length }));
            return orStopped(job, SC.buildBodies(design, { run: pool ? pool.run : undefined, lanes: pool ? pool.lanes : 1,
              onBody: async (i, res, done) => { if (job.signal.aborted) return; job.stage(ctx.t('io.import.sc.working', { done, n: design.bodies.length })); if (!pool) await new Promise((r) => setTimeout(r, 0)); } }));
          });
        } finally { if (pool) pool.close(); }
        r = model.change(ctx.t('app.undo.import_sc'), (m) => { const x = SC.importSc(m, design, results, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        const R = r.report;
        print(ctx.t('io.import.sc', { file: file.name, n: R.bodies, closed: R.closed, faces: R.faces })
          + (R.open ? ' ' + ctx.t('io.import.sc.open', { n: R.open }) : '') + (R.colours ? ' ' + ctx.t('io.import.sc.coloured', { n: R.colours }) : '')
          + (R.notes.length ? ' ' + ctx.t('io.import.sc.notes', { notes: R.notes.slice(0, 3).join(' ') }) : '') + ctx.skipped(R) + ' ' + ctx.t('io.import.sc.stays'));
      } else if (ext === 'step' || ext === 'stp') {
        // 0.7 D7.26 (session part-08): STEP through cc-step (io/step/), every solid as triangles where the file places it
        print(ctx.t('app.import.reading', { file: file.name }));
        const { importStep } = await import('./io/step-import.js');
        let read;
        try { read = (await readOff('step')).read; } catch (err) { throw err && err.code ? new Error(ctx.t(err.code, err.vars)) : err; }
        r = model.change(ctx.t('app.undo.import_step'), (m) => { const x = importStep(m, read, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        const R = r.report;
        print(ctx.t('io.import.step', { file: file.name, schema: R.schema, n: R.solids, faces: R.faces }) + (R.notes.length ? ' ' + ctx.t('io.import.step_notes', { notes: R.notes.slice(0, 3).join(' ') }) : '') + ctx.skipped(R));
      } else if (ext === 'unitypackage') {
        // 0.14 CVT.3 (lane B): a Unity asset package: its FBX models, laid out in a grid (4 m apart), one group
        print(ctx.t('app.import.reading', { file: file.name }));
        const pkg = await readOff('unity');
        const got = pkg.got;
        if (!got.length) throw new Error(ctx.t('io.import.unity_none', { file: file.name }));
        const { importFbx } = await import('./io/fbx-import.js');
        const cols = Math.ceil(Math.sqrt(got.length));
        r = model.change(ctx.t('app.undo.import_scene', { format: 'Unity' }), (m) => {
          const top = m.newDef('group', name); let faces = 0;
          got.forEach(([a, sc], i) => { const x = importFbx(m, sc, a.path.split('/').pop().replace(/\.[^.]+$/, '')); const mm = ident(); mm[12] = (i % cols) * 4; mm[13] = Math.floor(i / cols) * 4; m.place(top, x.def.id, mm); faces += x.report.faces; });
          m.place(m.context(host.path).def, top.id, ident()); return { def: top, report: { faces, meshes: got.length, skipped: {} } };
        }, [model.context(host.path).def.id]);
        print(ctx.t('io.import.unity', { file: file.name, n: got.length, faces: r.report.faces, of: pkg.models, other: pkg.assets - pkg.models }));
      } else if ((ext === 'scad' || ext === 'csg') && (r = await (await import('./component-scad-mc.js')).importScad({ model, host, file, companions, name, bytesOf, print, ctx }))) {
        // MW.1101: a .scad script becomes ONE component whose values are fields (component-scad-mc.js); a script too big for that is read below as before
      } else if (SCENE_EXTS.has(ext)) {
        // 0.14 CVT.3 (lane B): the shared mesh / scene readers (io/meshfmt/), one group, an object each
        print(ctx.t('app.import.reading', { file: file.name }));
        const { scene } = await readOff('scene');
        const { importScene } = await import('./io/meshfmt-import.js');
        r = model.change(ctx.t('app.undo.import_scene', { format: ext.toUpperCase() }), (m) => { const x = importScene(m, scene, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        const R = r.report;
        print(ctx.t(R.points ? 'io.import.scene_points' : 'io.import.scene', { file: file.name, faces: R.faces, n: R.meshes, points: R.points, shown: R.shownPoints }) + (R.colours ? ' ' + ctx.t('io.import.colours', { n: R.colours }) : '') + ctx.skipped(R));
      } else if (ext === '3dm') {
        // 0.7 SU.810 (session 3dm): cc-3dm (io/3dm/) — meshes, polysurfaces (saved render meshes, else tessellated), curves, blocks, layers
        print(ctx.t('ccdm.app.reading', { file: file.name }));
        const { scene } = await readOff('3dm');
        const { import3dm, importMessage } = await part('3dm');
        const s3 = scene.report;
        // MW.947: a file with curves or surfaces can come in as they are (the Surfaces panel) instead of as meshes
        if (s3.curves || s3.surfaces.cached || Object.keys(s3.surfaces.ours).length || Object.keys(s3.surfaces.notRead).length) {
          const how = await ask({ title: ctx.t('ccdm.app.exact.h', { file: file.name }), text: ctx.t('ccdm.app.exact.text'), focus: 'mesh', buttons: [['cancel', ctx.t('app.btn.cancel'), 'btn-line'], ['exact', ctx.t('ccdm.app.exact.go'), 'btn-line'], ['mesh', ctx.t('ccdm.app.exact.mesh'), 'btn-plot']] });
          if (how === 'exact') { await openExact3dm(file, await bytesOf(file)); return; }
          if (how !== 'mesh') return;
        }
        r = model.change(ctx.t('ccdm.app.undo'), (m) => { const x = import3dm(m, scene, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        print(importMessage(file.name, r.report) + ctx.skipped(r.report));
      } else if (ext === 'nas' || ext === 'bdf' || ext === 'dat') {
        // NASTRAN bulk data meshes (io/nastran-io.js): millimeters, Z up
        const { importBdf } = await import('./io/nastran-io.js');
        try {
          const { mesh } = await readOff('nas');
          r = model.change(ctx.t('nas.undo.import'), (m) => { const x = importBdf(m, mesh, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        } catch (err) { if (err?.code) throw new Error(ctx.t(err.code, err.vars)); throw err; }
        print(ctx.t('nas.opened', { file: file.name, nodes: r.report.nodes, elements: r.report.elements, faces: r.report.faces })
          + (r.report.coordSystems ? ' ' + ctx.t('nas.note.cp', { n: r.report.coordSystems }) : '') + ctx.skipped(r.report));
      } else if (ext === 'obj' || ext === 'ply' || ext === 'stl' || ext === 'abc' || ext === 'fbx') {
        // 0.7 XF.3 (io/): OBJ + MTL with textures (found among the files dropped with it), PLY and STL with colour, Alembic caches
        // OBJ, PLY and STL are read by the worker (PERF.7), or below when it cannot
        const ctxId = model.context(host.path).def.id;
        const into = (label, build) => model.change(label, (m) => { const x = build(m); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [ctxId]);
        if (ext === 'obj') {
          r = await importInWorker('obj', file, companions, name, ctx.t('app.undo.import_obj'));
          if (!r) {
            const { readObj, importObj } = await part('obj');
            const byName = new Map(companions.map((f) => [f.name.toLowerCase(), f]));
            const resolve = async (u) => { const f = byName.get(String(u).split(/[\\/]/).pop().toLowerCase()); return f ? bytesOf(f) : null; };
            const obj = await readObj(await bytesOf(file), { resolve });
            r = into(ctx.t('app.undo.import_obj'), (m) => importObj(m, obj, name));
          }
          print(ctx.t('io.import.obj', { file: file.name, faces: r.report.faces, n: r.report.objects }) + (r.report.textures ? ' ' + ctx.t('io.import.textures', { n: r.report.textures }) : '') + ctx.skipped(r.report));
        } else if (ext === 'ply') {
          r = await importInWorker('ply', file, companions, name, ctx.t('app.undo.import_ply'));
          if (!r) {
            const { readPly, importPly } = await part('ply');
            const ply = readPly(await bytesOf(file));
            r = into(ctx.t('app.undo.import_ply'), (m) => importPly(m, ply, name));
          }
          print((r.report.faces ? ctx.t('io.import.ply', { file: file.name, faces: r.report.faces }) : ctx.t('io.import.none', { file: file.name })) + (r.report.colours ? ' ' + ctx.t('io.import.colours', { n: r.report.colours }) : '') + ctx.skipped(r.report));
        } else if (ext === 'stl') {
          r = await importInWorker('stl', file, companions, name, ctx.t('app.undo.import_stl'));
          if (!r) {
            const { readStl, importStl } = await part('stl');
            const stl = readStl(await bytesOf(file));
            r = into(ctx.t('app.undo.import_stl'), (m) => importStl(m, stl, name, { unit: stl.unit || 'mm' }));
          }
          print(ctx.t('io.import.stl', { file: file.name, faces: r.report.faces, unit: r.report.unit === 'm' || r.report.unit === 'in' ? uw('mw1714.name.' + r.report.unit) : ctx.t('app.import.units.mm') }) + (r.report.colours ? ' ' + ctx.t('io.import.colours', { n: r.report.colours }) : '') + ctx.skipped(r.report));
        } else if (ext === 'fbx') {
          // 0.7 XF.6: our own clean-room FBX reader (docs/spikes/fbx-reader.md); textures it names come from the files dropped with it
          const { scene } = await readOff('fbx');
          const { importFbx } = await import('./io/fbx-import.js');
          r = into(ctx.t('app.undo.import_fbx'), (m) => importFbx(m, scene, name));
          const R = r.report;
          print(ctx.t('io.import.fbx', { file: file.name, faces: R.faces, n: R.meshes }) + (R.textures ? ' ' + ctx.t('io.import.textures', { n: R.textures }) : '')
            + (R.lights ? ' ' + ctx.t('io.import.lights', { n: R.lights }) : '') + (R.cameras ? ' ' + ctx.t('io.import.cameras', { n: R.cameras }) : '')
            + (R.bones || R.animations ? ' ' + ctx.t('io.import.fbx.animation', { bones: R.bones, animations: R.animations }) : '') + ctx.skipped(R));
        } else {
          const { abc } = await readOff('abc');
          const { importAbc } = await import('./io/abc.js');
          r = into(ctx.t('app.undo.import_abc'), (m) => importAbc(m, abc, name));
          print(ctx.t('io.import.abc', { file: file.name, faces: r.report.faces, n: r.report.meshes }) + (abc.samples > 1 ? ' ' + ctx.t('io.import.abc.frames', { n: abc.samples }) : '') + ctx.skipped(r.report));
        }
      } else {
        // glTF 2.0 (0.7 XF.1, io/gltf.js): read with its decoders (Draco, meshopt) loaded only when the file uses them,
        // a .gltf's own .bin and textures taken from the files dropped or picked with it
        const { readGltfFile, importGltfScene, importMessage } = await import('./io/gltf.js');
        r = await importInWorker('gltf', file, companions, name, ctx.t('app.undo.import_gltf'));
        if (!r) {
          const bytes = await bytesOf(file);
          const scene = await readGltfFile(bytes, { companions });
          r = model.change(ctx.t('app.undo.import_gltf'), (m) => { const x = importGltfScene(m, scene, name); m.place(m.context(host.path).def, x.def.id, ident()); return x; }, [model.context(host.path).def.id]);
        }
        print(importMessage(file.name, r.report) + ctx.skipped(r.report));
      }
      if (ext !== 'ifc' && ext !== 'ifczip' && r && r.def && r.def.mesh === undefined && r.def.insts) {   // 0.14 MW.512: a heavy file asks whether to reduce it (own undo step; a failure leaves the import as it is)
        try { await (await import('./import-reduce-ui.js')).offerReduce({ model, top: r.def, file, settings: ctx.reduceSettings, setSettings: ctx.setReduceSettings, ask, print, t: ctx.t }); } catch (e) { print(ctx.t('import.reduce.failed', { file: file.name, error: String((e && e.message) || e) })); }
      }
      const iid = [...ctxDef().insts.keys()].pop();
      host.setSel([{ t: 'i', id: iid }]);
      hideHint();
      zoomExtents();
      if (engine) await engine.E.showReport(file, engine, { t: ctx.t, ask, download });
    } catch (err) { print(err && err.openStopped ? ctx.t('mc.open.stopped', { file: file.name }) : err && err.cancelled ? ctx.t('convert.cue.stopped') : ctx.t('app.import.failed', { file: file.name, error: err.message })); }
  }

  return { furnishSelected, importSketchPhoto, importFile };
}
