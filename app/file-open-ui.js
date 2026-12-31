/* SPDX-License-Identifier: Apache-2.0 */
/**
 * file-open-ui.js: modelcraft.js's 6 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountFileOpen(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { readJsonFile } from './textin.js';
import { busy } from './app-busy.js';
import { painted, orStopped, throwIfStopped } from './open-stop.js';
import { readForJob } from './open-read.js';   // 0.16: the file parsed off the page
import { takeIdBlock } from './ids-mc.js';
import { clean as cleanAttachments } from './attachments.js';   // 0.15 MW.691
import { materials as fileMaterials } from './ws-shading.js';
import { cleanScene } from './model.js';
import { cleanSay } from './scene-say.js';
import { cleanInfo, cleanFormat } from './model-info.js';
import { cleanSite } from './site-context.js';
import { cleanFilaments } from './filament-keep.js';   // 0.15 MW.796
import { stripPoints, sizeText } from './restore-mc.js';   // 0.15 MW.731: Open without restore points
import { changedNotice } from './checksum/notice.js';

export function mountFileOpen(mnt) {
  const { ST, ui, model, cam, docData, applyFormat, host, view, tools, print, setTool, texMats, hideHint, afterHistory, zoomExtents, perspBtn, styleToUi, renderScenes, scheduleInfo, showUnits, fileHost, offerAddons, confirmDiscard } = mnt;

  // the hidden inputs stay for browsers without the host picker's handles (and for tests: setInputFiles)
  ui.fileOpen.addEventListener('change', () => { const f = ui.fileOpen.files[0]; ui.fileOpen.value = ''; if (f) openFile(f); });
  ui.fileImport.addEventListener('change', () => { const all = [...ui.fileImport.files]; ui.fileImport.value = ''; if (all[0]) mnt.importFile(all[0], all.slice(1)); });   // MW.1101: several files picked together (a script and the files it includes)
  const isModelFile = (f) => /\.(modelcraft|json|usd|usda|usdc|usdz)$/i.test(f.name);
  const isUsdFile = (f) => /\.(usd|usda|usdc|usdz)$/i.test(f.name);
  const bytesOf = async (f) => (typeof f.bytes === 'function' ? new Uint8Array(await f.bytes()) : new Uint8Array(await f.arrayBuffer()));
  /** A file from the host (picker, double-click, recent list, drop): a model opens, anything else is imported. */
  ST.siteCtx = null;
  async function openFromHost(hf, { asked = false, others = [] } = {}) {
    if (!hf) return;
    // 0.8 EG.63: CivilCraft's address-to-site file is taken as suggestions, never opened as a model
    if (/\.ccsite\.json$/i.test(hf.name || '')) {
      const { mountSiteContext } = await import('./site-ctx-mc.js');
      ST.siteCtx = ST.siteCtx || mountSiteContext({ model, t: mnt.t, print, afterHistory, keepSite: (site) => { ST.modelSite = site; model.dirty = true; } });
      if (await ST.siteCtx.receive({ name: hf.name, text: async () => new TextDecoder().decode(await bytesOf(hf)) })) return;
    }
    if (!isModelFile(hf)) { await mnt.importFile(hf, others); return; }
    if (!asked && !(await confirmDiscard())) return;
    if (await openFile(hf)) ST.saveTarget = hf.writable ? hf : null;
  }
  // a .gltf comes with its .bin and textures: given together, it opens first and finds them among the others
  const firstOf = (files) => files.find((f) => /\.(gltf|obj|fbx)$/i.test(f?.name || '')) || files[0];
  fileHost.onOpenFiles(async (files) => { const f = firstOf(files); if (f) await openFromHost(f, { others: files }); });

  /**
   * The file read under the shared card (0.16). Stop works until the file is read; loading it into the model then holds the page,
   * so Stop goes and the card says why. The card stays until done() is called. A recovered copy has no Stop.
   */
  function readCarded(file, read, { stop = true } = {}) {
    let done = () => {};
    const held = new Promise((r) => { done = r; });
    const large = (file.size || 0) > 8 * 1048576;   // a large file's parse holds the page: the card goes up first
    return new Promise((resolve, reject) => {
      busy({ title: mnt.t('mc.open.h', { file: file.name }), detail: file.size ? sizeText(file.size) : '', delayMs: large ? 0 : (file.size || 0) < 1048576 ? 1500 : 300, stop }, async (job) => {
        job.stage(mnt.t('mc.open.reading'));
        if (large) await painted();
        const j = await orStopped(job, read(job));
        await painted();   // Stop pressed while the file was parsed
        throwIfStopped(job);
        job.canStop(false);
        job.stage(mnt.t('mc.open.replacing'));
        if (large) await painted();
        resolve({ j, done });
        await held;
      }).catch(reject);
    });
  }

  /** MW.1481: the open or import is one line of Help > Activity log (name, kind, size, time). */
  async function openFile(file, opts) {
    const logged = globalThis.ccAboutLog?.openStep?.(file?.name, file?.size);
    try { return await openModelFile(file, opts); } finally { logged?.end(); }
  }
  async function openModelFile(file, { recovered = false, noPoints = false } = {}) {
    if (!isModelFile(file)) { mnt.importFile(file); return false; }
    let carded = null;
    try {
      if ((file.size || 0) > 200 * 1048576) throw new Error(mnt.t('app.open.toobig'));
      carded = await readCarded(file, async (job) => {
      if (isUsdFile(file)) {
        // 0.7 XF.9: our own USD opens exactly as it was saved; anyone else's as groups and meshes (usd-modelcraft.js)
        const r = await readForJob(mnt.t, job, file, 'usdOpen', { bytesOf });
        ST.usdOpenNote = r.report.foreign ? mnt.t('usd.note.foreign') : r.report.notes.join(' ');
        return r.file;
      }
      // 0.16: parsed by the reading worker and handed over in pieces (a crash-recovery copy is already text in hand)
      if (!recovered && typeof Worker === 'function') return (await readForJob(mnt.t, job, file, 'model', { bytesOf })).json;
      return readJsonFile(file);   // 0.10 PERF.20: a project over 32 MB is read in parts (textin.js), never one string
      }, { stop: !recovered });
      const j = carded.j;
      // MW.1726: was the file changed or cut since it was saved? (a recovery copy is not a saved file)
      const changed = !recovered && !isUsdFile(file) ? await changedNotice(new Uint8Array(await (file.arrayBuffer ? file.arrayBuffer() : file.bytes())), file.name) : '';
      const cut = noPoints && j && j.format === 'modelcraft' ? stripPoints(j) : null;   // 0.15 MW.731: before anything is built
      tools.escape();
      model.setImages(j.images);   // 0.5 RC.11 (b): the file's imported textures (untrusted: checked)
      for (const k of [...texMats.keys()]) if (k.startsWith('img:')) texMats.delete(k);
      model.load(j);
      takeIdBlock(model);   // 0.11 DC.27: this session's new ids come from blocks of its own
      fileMaterials.images.clear();
      fileMaterials.load(j.materials || null);   // 0.7 MT.1: the file's node materials (untrusted: every graph cleaned)
      fileMaterials.prepare().catch(() => {});
      host.path = []; host.sel = [];
      ST.saveTarget = null;
      ST.leftOut = null;
      ST.docFile = file.handle || file.path ? file : null;   // MW.670: whose start screen picture a save renews
      ST.fileName = file.name;
      ST.sceneIndex = -1;
      const v = j.view && cleanScene({ name: 'v', cam: j.view.cam, style: j.view.style });
      if (v) { cam.set(v.cam); view.style = v.style; perspBtn.setAttribute('aria-checked', String(cam.persp)); }
      mnt.viewports?.load(j.view && j.view.panes);   // RH.1: after the view's own camera (untrusted: checked there)
      ST.sayState = cleanSay(j.view && j.view.say);   // 0.8 EG.61 (untrusted: checked)
      ST.renderSettings = j.view && j.view.render && typeof j.view.render === 'object' ? j.view.render : null;   // cleaned when the dialog opens
      ST.modelInfo = cleanInfo(j.info);   // 0.7.1 71.13 (untrusted: checked)
      model.filaments = cleanFilaments(j.filaments);   // 0.15 MW.796: filament numbers per color (untrusted: checked)
      const attached = cleanAttachments(j.attachments); ST.attachments = attached.list; ST.renderAttach?.();   // 0.15 MW.691 (untrusted: checked)
      { const r = j.site === undefined ? null : cleanSite(j.site); ST.modelSite = r?.ok ? r.site : null; if (r && !r.ok) print(mnt.t(r.why === 'newer' ? 'model.sitectx.filenewer' : 'model.sitectx.filebad')); }   // 0.8 EG.63 (untrusted; a newer site block is left out, said so)
      ST.mapUnderRaw = j.mapUnder || null; ST.mapUnder?.load(ST.mapUnderRaw); if (ST.mapUnderRaw && !ST.mapUnder) ST.loadMapUnder?.();   // MW.534 (untrusted: checked there)
      ST.bimLinksRaw = Array.isArray(j.bimLinks) ? j.bimLinks : null; ST.bimLink?.load(ST.bimLinksRaw);   // 0.11 SU.1814 (untrusted: readRef'd there)
      ST.modelFormat = cleanFormat(j.numberFormat); applyFormat();   // 0.8 D8.6 (untrusted: checked)
      ST.scatterSets = j.view && Array.isArray(j.view.scatter) ? j.view.scatter.slice(0, 64) : [];   // 0.7 RT.5: cleaned on use
      ST.videoSettings = j.view && j.view.video && typeof j.view.video === 'object' ? j.view.video : null;   // 0.6 LC.10, cleaned when the dialog opens
      ST.floats?.fromJSON(j.view && j.view.floats);   // 0.14 MW.156 (untrusted: checked); windows open only from the offer's click
      ST.sceneTabs = !(j.view && j.view.sceneTabs === false);   // 0.14 MW.267
      ST.timeline.load(j.anim);   // 0.6 LC.10 (untrusted: checked)
      ST.xrmc.load(j.issues);   // 0.6 LC.19 (untrusted: checked)
      ST.xrmc.loadAr(j.arAlignment);   // 0.8 EG.21 (untrusted: checked)
      docData.load(j.addons);   // 0.8 (untrusted: checked; add-ons hear onOpen)
      if (!v) zoomExtents();   // only now: until here the Surfaces panel still draws the last file's items, and they would be fitted too
      offerAddons(j.usesAddons);   // 0.8 AL.6: offer the add-ons this file used that this computer lacks
      ST.shell?.load(j); ST.shell?.opened();   // 0.8 round 3: the file's calc sheets and reasons; Suggest drops what was pending
      showUnits();
      styleToUi(); renderScenes(); setTool('select'); hideHint();
      scheduleInfo(); view.invalidate();
      if (recovered) { model.dirty = true; print(mnt.t('app.open.recovered', { file: file.name })); }
      else { mnt.adoc.clean(); print(mnt.t('app.open.done', { file: file.name }) + (ST.usdOpenNote ? ' ' + ST.usdOpenNote : '')); }
      if (attached.dropped) print(mnt.t('attach.open.dropped', { n: attached.dropped }));
      if (model.sectionHatch?.fallbacks) print(mnt.t('app.sechatch.open_lost', { n: model.sectionHatch.fallbacks }));   // 0.16 MW.1103
      if (changed) print(changed);   // MW.1726
      ST.usdOpenNote = '';
      if (cut?.n) { ST.leftOut = { n: cut.n, file: ST.fileName }; print(mnt.t('restore.open.left', { name: file.name, n: cut.n, size: sizeText(cut.size) })); }
      else if (cut) print(mnt.t('restore.open.none', { name: file.name }));
      return true;
    } catch (err) {
      if (err && err.openStopped) { ST.usdOpenNote = ''; print(mnt.t('mc.open.stopped', { file: file.name })); return false; }
      if (!recovered) await fileHost.recent.refused(file);   // a file this app could not read leaves its Recent list
      const why = err instanceof SyntaxError ? mnt.t('app.open.notjson') : err.message;
      window.ccAboutLog?.note(file.name + ': ' + why, 'error');   // MW.1278: Help > Activity log
      print(why);
      return false;
    } finally { carded?.done(); }
  }

  /** 0.15 MW.731: File > Open without restore points (a ModelCraft model only). The file on disk is only read; the first Save asks. */
  async function openWithoutPoints() {
    if (!(await confirmDiscard())) return;
    const [f] = await fileHost.openFile({ types: [{ description: mnt.t('app.file.type.model'), extensions: ['.modelcraft'] }] }).catch((err) => { print(mnt.t('app.open.failed', { error: err.message })); return []; });
    if (!f) return;
    if (!/\.(modelcraft|json)$/i.test(f.name)) { print(mnt.t('restore.open.only', { name: f.name })); return; }
    if (await openFile(f, { noPoints: true })) ST.saveTarget = f.writable ? f : null;
  }

  return { bytesOf, openFromHost, firstOf, openFile, openWithoutPoints };
}
