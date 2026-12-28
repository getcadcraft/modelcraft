/* SPDX-License-Identifier: Apache-2.0 */
/**
 * print-check-ui.js: modelcraft.js's 3 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountPrintCheck(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { printProblems } from './problems-modelcraft.js';
import { el } from './ui-util.js';
import * as i18n from "./i18n.js";
import { solidProblems } from './model.js';

export function mountPrintCheck(ctx) {
  const { ST, ui, model, cam, host, view, afterDraw, settings, print, setTool, problemList, act, afterHistory, download, base, focusView, ask, root } = ctx;

  /**
   * Check for 3D printing (0.5 SG.4, #531): the selection, or everything shown, as a printer mesh (mm, Z up) through
   * print3d.js — closed, faces the right way, not passing through itself; size, volume, base, overhangs — then STL or
   * 3MF of exactly that mesh. 0.6 LC.21 (printprep.js): each problem in plain words (what is wrong · why it matters · what
   * to do), the parts it is in with Show, one Fix what can be fixed (one undo step, then the check runs again), and the
   * printer bed from Settings. The modules load on first use.
   */
  ST.printReady = -1;   // model.version of the last check that said ready (the guided first model's last step)
  // 0.8 P.6 (round 3, model_PART_3): the print check as a source of the shell's Problems (problems-modelcraft.js; docs/0.8-PROBLEMS-SPEC.md).
  // The check is the person's own action (it can be heavy), so print3d() pushes each result; a model change clears it; markers sit at the
  // first place the check found each problem (mm → the model's meters, drawn over the view).
  {
    const go = () => {
      const P = window.ccProblems;
      if (!P) return;
      ST.printSrc = P.source({ id: 'modelcraft.print', kind: 'check', label: ctx.t('problems.src.print'),
        fix: async (p, f) => {
          if (f.action !== 'repair' || !ST.printRep || ST.printAt !== model.version) return false;
          const PP = await import('./printprep.js');
          const r = PP.fixParts(model, PP.partsToFix(model, ST.printChoice, ST.printRep).filter((x) => x.fixable), ctx.t('app.undo.prep_fix'));
          afterHistory();
          await checkForPrint();   // check again, so the panel shows what is left
          return !!(r.stray || r.inner || r.flipped || r.holes);
        } });
      P.adapter({ t: ctx.t, file: base, select: () => {}, focus: () => {} });
      P.markers({
        stage: ui.gl.parentElement,
        anchor: (p) => {   // mm (the print check's first place, a surface edge's worst point) → the model's metres
          const a = ST.printAnchors.get(p.id);
          if (a) return ST.printAt === model.version ? a.map((v) => v / 1000) : null;
          return p.where?.space === '3d' && Array.isArray(p.where.at) ? p.where.at.map((v) => v / 1000) : null;
        },
        toScreen: (pt) => {
          const q = cam.project(pt);
          if (!q || q[2] > 1) return { x: 0, y: 0, behind: true };
          const r = ui.gl.getBoundingClientRect(), s = ui.gl.parentElement.getBoundingClientRect();
          return { x: q[0] * (r.width / cam.w) + (r.left - s.left), y: q[1] * (r.height / cam.h) + (r.top - s.top) };
        },
        onView: (fn) => { afterDraw.add(fn); return () => afterDraw.delete(fn); },
      });
    };
    if (document.getElementById('cc-problems')) { if (window.ccProblems) go(); else document.addEventListener('cc-problems-ready', go, { once: true }); }
  }
  /** The print check on what print3d() would check, pushed to Problems; returns what the dialog needs. */
  // FX.641: the check itself runs in the page's worker pool (print-job.js), so a very large model doesn't hold the page: the
  // progress card keeps moving and Stop works. No pool (or the job fails) = the same check here, as before.
  const PRINT_JOB = new URL('./print-job.js', import.meta.url).href;
  const jobPool = async () => (ST.jobPool || (ST.jobPool = import('./compute/runtime.js').then((r) => r.pagePool()).catch(() => null)));
  async function checkForPrint({ onStage = null, signal = null } = {}) {
    const [P, { printTriangles }, PP] = await Promise.all([import('./print3d.js'), import('./print-mc.js'), import('./printprep.js')]);
    const choice = { path: host.path, sel: host.sel };
    onStage?.('gather', 0, null);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));   // paint the card before the gathering holds the page
    const { tris, what, groupNames, brushed } = printTriangles(model, choice);
    const bed = PP.bedSize(settings.bed, settings.bedOwn);
    const mesh = P.meshFromTriangles(tris);
    const n = mesh.indices.length / 3;
    let rep = null;
    const pool = n ? await jobPool() : null;
    if (pool) {
      onStage?.('weld', 0, n, true);
      try {
        rep = await pool.run(PRINT_JOB, 'printCheckJob', { positions: mesh.positions, indices: mesh.indices, colors: mesh.colors, groups: mesh.groups, bed },
          { priority: 5, signal, onProgress: (f, stage) => onStage?.(stage || 'cross', f, n, true) });
      } catch (e) {
        if (e?.code === 'cancelled' || signal?.aborted) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
        console.warn('print check in a worker failed, checking here', e);
      }
    }
    if (!rep) {
      onStage?.('cross', 0, n, false);   // here, the page is held until it ends: the card stays, Stop can't work
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      rep = P.printCheck(mesh, { bed });
    }
    if (ST.printSrc) { const r = printProblems(rep, { t: ctx.t, bed }); ST.printAnchors = r.anchors; ST.printRep = rep; ST.printChoice = choice; ST.printAt = model.version; ST.printSrc.set(r.problems); }
    return { P, PP, choice, what, bed, rep, groupNames, brushed };
  }
  // 0.7 LC.21 (session print-07): Supports preview, Wall thickness, Hollow, Repair — a card over the view (print-ui.js, loaded on first use)
  ST.printTools = null;
  async function openPrintTool(name) {
    ST.printTools ??= (await import('./print-ui.js')).mountPrintTools({ root, anchor: ctx.guideBox, model, view, cam, host, t: ctx.t, el, print, settings, ask, afterHistory, focusView, over: ui.over, closeGuide: () => { if (ST.guideOn) ctx.closeGuide(); } });
    ST.printTools.open(name);
  }
  // 0.7 LC.21 (session print-07): the Beginner menu style's commands ([data-beginner] in ui.inc; beginner-mc.js, loaded on first use)
  ST.beginner = null;
  root.querySelectorAll('[data-beginner]').forEach((b) => b.addEventListener('click', async () => {
    // the Line up card shares the print tools' corner: one at a time
    const before = () => { root.querySelector('[data-ptool]:not([hidden]) [data-ptool-close]')?.click(); if (ST.guideOn) ctx.closeGuide(); };
    ST.beginner ??= (await import('./beginner-mc.js')).mountBeginner({ model, host, t: ctx.t, el, print, setTool, afterHistory, clickAct: act,
      view, card: { after: ctx.guideBox, before }, onSelection: (fn) => ctx.selListeners.add(fn) });
    await ST.beginner.run(b.dataset.beginner);
  }));
  // FX.641 (owner 2026-11-28): while the check runs, every button that starts it (File menu item, ribbon button) says
  // "Checking…" and is off, so a second press can't start a second check
  let checking = false;
  function setChecking(on) {
    for (const b of document.querySelectorAll('[data-export="print3d"], [data-cmd="export.print3d"]')) {
      const lab = b.matches('[data-cmd]') ? b.querySelector('span') : b;
      if (!lab) continue;
      if (on) {
        if (b.dataset.idleLabel != null) continue;
        b.dataset.idleLabel = lab.textContent; b.dataset.idleOff = b.disabled ? '1' : '';
        lab.textContent = ctx.t('app.print3d.busy'); b.disabled = true; b.setAttribute('aria-busy', 'true');
      } else if (b.dataset.idleLabel != null) {
        lab.textContent = b.dataset.idleLabel; b.disabled = b.dataset.idleOff === '1'; b.removeAttribute('aria-busy');
        delete b.dataset.idleLabel; delete b.dataset.idleOff;
      }
    }
  }
  /**
   * FX.641 (owner 2026-11-28: "we should have a visual indicator that it is processing"), on the shell's busy card since FX.647
   * (app-busy.js, the same card add-ons get as api.ui.busy): the ring, what it is doing, the triangle count, a bar from the
   * worker's progress, the time so far, and Stop. It opens at once (delayMs 0): the check is the person's own long action.
   */
  async function print3d() {
    if (checking) return;
    checking = true; setChecking(true);
    const fmt = (v) => v.toLocaleString(i18n.locale() === 'en-XA' ? 'en' : i18n.locale());
    let res;
    try {
      print(ctx.t('app.print3d.checking'));
      const { busy } = await import('./app-busy.js');
      res = await busy({ title: ctx.t('app.print3d.busy.h'), delayMs: 0 }, (job) => checkForPrint({ signal: job.signal, onStage: (stage, f, n, canStop) => {
        job.stage(ctx.t('app.print3d.stage.' + stage));
        if (n != null) job.count(ctx.t('app.print3d.busy.tris', { n, count: fmt(n) }));
        if (canStop !== undefined) job.canStop(canStop);
        job.progress(stage === 'gather' ? null : f);
      } }));
    } catch (e) {
      if (e?.code !== 'cancelled') throw e;
      print(ctx.t('app.print3d.stopped'));
      return;
    } finally { checking = false; setChecking(false); }
    const { P, PP, choice, what, bed, rep, groupNames, brushed } = res;
    const plain = PP.plainReport(rep);
    const parts = plain.fix ? PP.partsToFix(model, choice, rep) : [];
    if (rep.ok) ST.printReady = model.version;
    ctx.syncGuide(true);   // a check changes no geometry, so the guide's version watch alone would not see it
    const mm = (v) => (Math.round(v * 10) / 10).toLocaleString(i18n.locale() === 'en-XA' ? 'en' : i18n.locale());
    const facts = el('ul', { className: 'mc-print-facts' },
      el('li', {}, ctx.t(what === 'selection' ? 'app.print3d.what.sel' : 'app.print3d.what.all')),
      rep.size ? el('li', {}, ctx.t('app.print3d.size', { w: mm(rep.size[0]), d: mm(rep.size[1]), h: mm(rep.size[2]) })) : null,
      rep.volume != null ? el('li', {}, ctx.t('app.print3d.volume', { v: mm(rep.volume / 1000) })) : null,
      el('li', {}, ctx.t('app.print3d.tris', { n: rep.triangles })),
      el('li', {}, bed ? ctx.t('app.prep.bed', { x: bed[0], y: bed[1], z: bed[2] }) : ctx.t('app.prep.bed.none')));
    const row = (r) => el('li', { className: 'mc-prep-row', dataset: { prepKind: r.kind } },
      el('span', { className: 'mc-prep-what' }, ctx.t((r.level === 'fix' ? 'app.print3d.p.' : 'app.print3d.w.') + r.kind, { n: r.n, share: Math.max(1, Math.round((r.share || 0) * 100)), angle: r.angle || 45 })),
      el('span', { className: 'mc-prep-why' }, ctx.t('app.prep.why.' + r.kind)),
      el('span', { className: 'mc-prep-todo' }, ctx.t('app.prep.todo.' + r.kind)));
    const fixRows = plain.rows.filter((r) => r.level === 'fix'), lookRows = plain.rows.filter((r) => r.level === 'look');
    const partName = (p) => (p.name ? p.name : ctx.t(p.defId === 'root' ? 'app.prep.part.loose' : 'app.prep.part.unnamed'));
    const partList = (p) => problemList({ holes: { length: p.holes }, extra: { length: p.extra }, inner: { length: p.inner }, stray: { length: p.stray }, flipped: { length: p.flipped } });
    const fixable = parts.some((p) => p.fixable);
    const body = el('div', { className: 'mc-print' },
      el('p', { className: 'mc-print-verdict', dataset: { printOk: rep.ok ? '1' : '0', prepVerdict: plain.verdict } },
        plain.verdict === 'empty' ? ctx.t('app.print3d.p.empty') : plain.verdict === 'fix' ? ctx.t('app.prep.verdict.fix', { n: plain.fix })
          : plain.verdict === 'look' ? ctx.t('app.prep.verdict.look', { n: plain.look }) : ctx.t('app.prep.verdict.ready')),
      plain.verdict === 'empty' ? el('p', { className: 'mc-note' }, ctx.t('app.prep.todo.empty')) : null,
      fixRows.length && plain.verdict !== 'empty' ? el('h3', { className: 'mc-prep-h' }, ctx.t('app.prep.h.fix')) : null,
      fixRows.length && plain.verdict !== 'empty' ? el('ul', { className: 'mc-print-problems', dataset: { printProblems: '' } }, ...fixRows.map(row)) : null,
      parts.length ? el('h3', { className: 'mc-prep-h' }, ctx.t('app.prep.parts.h')) : null,
      parts.length ? el('ul', { className: 'mc-prep-parts', dataset: { prepParts: '' } }, ...parts.map((p, k) => el('li', {},
        el('span', {}, ctx.t('app.prep.part', { name: partName(p), list: partList(p) })), ' ',
        el('button', { type: 'button', className: 'mc-linkbtn', dataset: { key: 'show:' + k } }, ctx.t('app.prep.show'))))) : null,
      lookRows.length ? el('h3', { className: 'mc-prep-h' }, ctx.t('app.prep.h.look')) : null,
      lookRows.length ? el('ul', { className: 'mc-print-warnings', dataset: { printWarnings: '' } }, ...lookRows.map(row)) : null,
      facts,
      plain.fix && !parts.length && plain.verdict !== 'empty' ? el('p', { className: 'mc-note' }, ctx.t('app.print3d.fixhint')) : null,
      rep.triangles ? el('p', { className: 'mc-prep-tools', dataset: { prepTools: '' } }, el('span', {}, ctx.t('app.ptool.lead')), ...['supports', 'walls', 'hollow', 'repair', 'split', 'colorsplit'].map((k) => el('button', { type: 'button', className: 'mc-linkbtn', dataset: { key: 'tool:' + k } }, ctx.t(k === 'split' ? 'sx.split.open' : 'app.ptool.' + k + '.open')))) : null);   // 0.7 LC.21 print-07; 'split' 0.8 SU.929 sx-split
    // FX.641: save the report: a text file, or the browser's print window (Save as PDF there). Neither button closes the dialog.
    if (plain.verdict !== 'empty') {
      const when = new Date().toLocaleString(i18n.locale() === 'en-XA' ? 'en' : i18n.locale(), { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });   // dateStyle can't take a time zone name
      const head = [ctx.t('app.print3d.title'), ctx.t('app.print3d.report.file', { name: base() }), ctx.t('app.print3d.report.when', { when })];
      body.append(el('p', { className: 'mc-print-save', dataset: { printSave: '' } }, el('span', {}, ctx.t('app.print3d.save.lead')),
        el('button', { type: 'button', className: 'mc-linkbtn', dataset: { printSaveAs: 'txt' }, onclick: () => saveReportText(body, head) }, ctx.t('app.print3d.save.txt')),
        el('button', { type: 'button', className: 'mc-linkbtn', dataset: { printSaveAs: 'pdf' }, onclick: () => printReport(body, head) }, ctx.t('app.print3d.save.pdf'))));
    }
    print(plain.verdict === 'fix' ? ctx.t('app.prep.verdict.fix', { n: plain.fix }) : ctx.t(rep.ok ? 'app.print3d.ready' : 'app.print3d.notready'));
    const colorSec = rep.triangles ? (await import('./print-colors-ui.js')).colorsSection({ el, t: ctx.t, mesh: rep.mesh, design: { get: () => model.filaments, set: (m) => { model.filaments = m; model.dirty = true; } } }) : null;   // 0.14 MW.319; 0.15 MW.796: numbers kept in the file, outside undo like Model info
    if (colorSec) body.append(colorSec.node);
    const buttons = !rep.triangles ? [['cancel', ctx.t('app.btn.close'), 'btn-plot']]
      : [['cancel', ctx.t('app.btn.cancel'), 'btn-line'], ...(fixable ? [['fix', ctx.t('app.prep.fixall'), 'btn-line']] : []), ['stl', ctx.t('app.print3d.stl'), 'btn-line'], ['3mf', ctx.t('app.print3d.3mf'), rep.ok ? 'btn-plot' : 'btn-line']];
    window.ccLessons?.emit('print.check');   // MW.223: the "Get ready to print" lesson
    const key = await ask({ title: ctx.t('app.print3d.title'), body, buttons, cls: 'mc-dialog-print' });
    window.ccLessons?.emit('print.read');
    colorSec?.keep(key === '3mf');   // 0.15 MW.796
    if (key.startsWith('tool:')) { await openPrintTool(key.slice(5)); return; }   // 0.7 LC.21 print-07
    if (key.startsWith('show:')) {
      // open the part and select what is wrong in it, as Entity info's Show problems does
      const p = parts[Number(key.slice(5))];
      if (!p || !model.def(p.defId)) return;
      const sp = solidProblems(model.def(p.defId));
      host.openContext(p.path);
      host.setSel([...[...sp.holes, ...sp.extra, ...sp.stray].map((id) => ({ t: 'e', id })), ...[...sp.inner, ...(p.flipped ? sp.flipped : [])].map((id) => ({ t: 'f', id }))]);
      print(ctx.t('app.check.showing', { list: partList(p) }));
      return;
    }
    if (key === 'fix') {
      const r = PP.fixParts(model, parts.filter((p) => p.fixable), ctx.t('app.undo.prep_fix'));
      afterHistory();
      const done = [r.stray && ctx.t('app.check.fixed.stray', { n: r.stray }), r.inner && ctx.t('app.check.fixed.inner', { n: r.inner }), r.flipped && ctx.t('app.check.fixed.flipped', { n: r.flipped }), r.holes && ctx.t('app.check.fixed.holes', { n: r.holes })].filter(Boolean).join(' · ');
      print(done ? ctx.t('app.check.fixed', { done }) : ctx.t('app.prep.nothing'));
      await print3d();   // check again, so the dialog shows what is left
      return;
    }
    if (key !== 'stl' && key !== '3mf') return;
    const file = base() + '.' + key;
    if (key === 'stl') download(P.stlBinary(rep.mesh, 'ModelCraft ' + base()), file, 'model/stl');   // i18n-ignore: the STL header
    else {   // 0.14 MW.319: one named object per top-level group or component (loose geometry is one), every color in one basematerials group
      const pieces = P.splitGroups(rep.mesh, groupNames), opt = colorSec ? colorSec.read() : {};
      download(P.threeMF(rep.mesh, { name: base(), app: 'ModelCraft', ...opt, objects: pieces && pieces.length > 1 ? pieces.map((q, i) => ({ name: q.name || ctx.t('app.print3d.loose'), mesh: q.mesh })) : null }), file, 'model/3mf');   // i18n-ignore: an app name in the file
    }
    print(ctx.t('app.print3d.done', { file, n: rep.mesh.indices.length / 3 })
      + (key === '3mf' && brushed && !(colorSec && colorSec.read().oneColor) ? ' ' + ctx.t('app.print3d.colors.brushed', { n: brushed }) : ''));   // 0.15 MW.746
    window.ccLessons?.emit('print.export');
  }

  /** The report as it reads in the dialog, without its buttons (Show, the print tools, the save line). */
  function reportCopy(body) {
    const c = body.cloneNode(true);
    c.querySelectorAll('[data-prep-tools], [data-print-save], button').forEach((n) => n.remove());
    return c;
  }
  /** FX.641: the report as plain text, the same words and order as the dialog. */
  function reportText(body, head) {
    const out = [...head, ''];
    for (const n of reportCopy(body).children) {
      if (n.tagName === 'UL') {
        for (const li of n.children) {
          const parts = li.matches('.mc-prep-row') ? [...li.children].map((s) => (s.matches('.mc-prep-todo') ? '✓ ' : '') + s.textContent.trim()) : [li.textContent.replace(/\s+/g, ' ').trim()];
          out.push('- ' + parts[0], ...parts.slice(1).map((s) => '  ' + s));
        }
        out.push('');
      } else if (n.textContent.trim()) out.push(n.textContent.trim(), ...(n.tagName === 'H3' ? [] : ['']));
    }
    return out.join('\r\n').replace(/(\r\n){3,}/g, '\r\n\r\n').trim() + '\r\n';
  }
  function saveReportText(body, head) {
    const file = base() + '-print-check.txt';
    download(new Blob(['﻿' + reportText(body, head)], { type: 'text/plain;charset=utf-8' }), file, 'text/plain');
    print(ctx.t('app.print3d.save.done', { file }));
  }
  /** FX.641: the report in the browser's print window, where "Save as PDF" makes the PDF (any language the browser can show). */
  function printReport(body, head) {
    const f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.append(f);
    const d = f.contentDocument;
    d.open();
    d.write('<!doctype html><html><head><meta charset="utf-8"><title></title><style>'
      + 'body{font:10.5pt/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;margin:18mm}'
      + 'h1{font-size:15pt;margin:0 0 4pt}.meta{color:#555;margin:0 0 12pt}h3{font-size:11pt;margin:12pt 0 4pt}'
      + 'ul{padding-left:14pt;margin:0 0 8pt}li{margin-bottom:5pt}p{margin:0 0 8pt}'
      + '.mc-prep-row>span{display:block}.mc-prep-what{font-weight:600}.mc-prep-why,.mc-prep-todo,.mc-print-facts{color:#444}'
      + '.mc-prep-todo::before{content:"\\2713\\00a0";color:#1a7f37}.mc-print-verdict{font-weight:700;font-size:12pt}'
      + '.mc-print-verdict[data-print-ok="1"]{color:#1a7f37}.mc-print-verdict[data-print-ok="0"],.mc-print-problems .mc-prep-what{color:#b42318}'
      + '</style></head><body></body></html>');
    d.close();
    d.documentElement.lang = document.documentElement.lang || 'en';
    d.title = head[0] + ' — ' + base();
    const h1 = d.createElement('h1'); h1.textContent = head[0];
    const meta = d.createElement('p'); meta.className = 'meta'; meta.append(head[1], d.createElement('br'), head[2]);
    d.body.append(h1, meta, d.importNode(reportCopy(body), true));
    const done = () => setTimeout(() => f.remove(), 500);
    f.contentWindow.addEventListener('afterprint', done, { once: true });
    setTimeout(() => f.isConnected && f.remove(), 10 * 60 * 1000);   // a browser that never says afterprint
    f.contentWindow.focus();
    f.contentWindow.print();
  }

  return { openPrintTool, print3d };
}
