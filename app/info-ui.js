/* SPDX-License-Identifier: Apache-2.0 */
/**
 * info-ui.js: modelcraft.js's 21 bindings for this topic, moved out of init() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountInfo(ctx) is called once by init(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables init() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { solidProblems, fixSolid, softenEdges, curveInfo, cleanStoreys, eraseSel } from './model.js';
import { el } from './ui-util.js';
import { mountPivotCross } from './pivot-ui.js';   // MW.1014
import { getWorkspace } from './workspaces.js';
import { formatLength, parseLength, formatVolume, calcLength } from './units.js';
import { sectionBoxPanel } from './section-box-ui.js';   // 0.14 MW.317
import { ident } from './vec.js';
import './group-mods.js';
import './mesh/mod-panel.js';
import './infer.js';
import * as i18n from "./i18n.js";
import { mountInfoSections } from './info-sections-ui.js';
import { finishesBox } from './finishes-ui.js';   // LAB PROOF: docs/LIBRARY-FINISHES-SPEC.md
import { classPicker } from './building-class-ui.js';   // 0.14 MW.313

export function mountInfo(mnt) {
  const { ui, model, cam, host, view, tools, print, setTool, syncTool, curveObjectFrom, groupModCtx, afterHistory, ctxDef, unhideEverything, eraseSelection, makeGroup, meshInfo, convertToMesh, divideAsk, explodeSel, syncSectionMenu, closeMenus, scheduleInfo, tagSelection, focusView, root, setInfoTitle, download } = mnt;

  // ---- Solid checker (0.4 M21): why a group or component is not a solid; Show problems; Fix the simple cases ----
  const problemList = (p) => [p.holes.length && mnt.t('app.check.holes', { n: p.holes.length }), p.extra.length && mnt.t('app.check.extra', { n: p.extra.length }),
    p.inner.length && mnt.t('app.check.inner', { n: p.inner.length }), p.stray.length && mnt.t('app.check.stray', { n: p.stray.length }),
    p.flipped.length && mnt.t('app.check.flipped', { n: p.flipped.length })].filter(Boolean).join(' · ');
  function solidCheck(d, iid, notes) {
    const p = solidProblems(d), list = problemList(p);
    const why = !d.faces.size ? mnt.t('app.check.empty') : list ? mnt.t('app.check.why', { list }) : d.insts.size ? mnt.t('app.check.nested') : '';
    if (!why) return;
    const box = el('div', { className: 'mc-check-box', dataset: { solidCheck: '' } }, el('p', { className: 'mc-note' }, why));
    if (list) box.append(el('div', { className: 'mc-actions' },
      el('button', { type: 'button', className: 'mc-linkbtn', onclick: () => {
        // open it and select what is wrong, so it shows highlighted
        host.openContext([...host.path, iid]);
        host.setSel([...[...p.holes, ...p.extra, ...p.stray].map((id) => ({ t: 'e', id })), ...[...p.inner, ...p.flipped].map((id) => ({ t: 'f', id }))]);
        print(mnt.t('app.check.showing', { list }));
      } }, mnt.t('app.check.show')),
      el('button', { type: 'button', className: 'mc-linkbtn', onclick: () => {
        const r = model.change(mnt.t('app.undo.fix_solid'), (m) => fixSolid(m.def(d.id)), [d.id]);
        const done = [r.stray && mnt.t('app.check.fixed.stray', { n: r.stray }), r.inner && mnt.t('app.check.fixed.inner', { n: r.inner }), r.flipped && mnt.t('app.check.fixed.flipped', { n: r.flipped }), r.holes && mnt.t('app.check.fixed.holes', { n: r.holes })].filter(Boolean).join(' · ');
        const left = problemList(solidProblems(model.def(d.id)));
        print(!done ? mnt.t('app.check.nothing', { left }) : left ? mnt.t('app.check.fixed_left', { done, left }) : mnt.t('app.check.fixed', { done }));
        afterHistory();
      } }, mnt.t('app.check.fix'))));
    notes.push(box);
  }
  // ---- Soften by angle (0.4 M18): an angle box with Soften and Harden; edges of the selection or of a whole definition ----
  let softenDeg = 20;
  function softenRow(props, target) {
    props.append(el('label', { for: 'mc-soften' }, mnt.t('app.info.soften')));
    const inp = el('input', { type: 'number', id: 'mc-soften', className: 'mc-input', min: 0, max: 180, step: 1, value: softenDeg });
    const go = (deg) => {
      const tg = target();
      const n = model.change(mnt.t(deg > 0 ? 'app.undo.soften' : 'app.undo.harden'), (m) => softenEdges(tg.defId ? m.def(tg.defId) : m.context(tg.path).def, tg.eids, deg), [tg.defId || model.context(tg.path).def.id]);
      print(deg > 0 ? mnt.t('app.soften.done', { deg, n }) : mnt.t('app.harden.done', { n }));
      afterHistory();
    };
    const apply = el('button', { type: 'button', className: 'mc-linkbtn', onclick: () => { const v = Number(inp.value); if (!(v >= 0 && v <= 180)) { print(mnt.t('app.soften.bad')); return; } softenDeg = v; go(v); } }, mnt.t('app.info.soften.go'));
    const hard = el('button', { type: 'button', className: 'mc-linkbtn', onclick: () => go(0) }, mnt.t('app.info.harden'));
    // 0.14 MW.237: the same with a slider that shows the result while it moves (Edit › Soften edges…)
    const panel = el('button', { type: 'button', className: 'mc-linkbtn', dataset: { softPanel: '' }, onclick: () => mnt.root.querySelector('[data-act="soften-edges"]')?.click() }, mnt.t('app.info.soften.panel'));
    props.append(el('span', { className: 'mc-inline' }, inp, ' ° ', apply, ' ', hard, ' ', panel));
  }
  /** The Tag picker in Entity info for the selected placements (several with different tags: a blank first choice). */
  function tagPicker(props, insts) {
    const tags = new Set(insts.map((i) => i.tag || ''));
    props.append(el('label', { for: 'mc-tag' }, mnt.t('app.info.tag')));
    const sel = el('select', { id: 'mc-tag', className: 'mc-select' },
      ...(tags.size > 1 ? [el('option', { value: '\u0000', disabled: true }, mnt.t('app.info.tag.mixed'))] : []),
      el('option', { value: '' }, mnt.t('app.tag.untagged')),
      ...model.tags.map((g) => el('option', { value: g.name }, g.hidden ? mnt.t('app.info.tag.hidden', { name: g.name }) : g.name)),
      el('option', { value: '\u0001' }, mnt.t('app.info.tag.new')));
    sel.value = tags.size > 1 ? '\u0000' : [...tags][0];
    sel.addEventListener('change', () => {
      if (sel.value === '\u0001') { const nm = model.change(mnt.t('app.undo.tag_add'), (m) => m.addTag(), []); tagSelection(nm); return; }
      tagSelection(sel.value);
    });
    props.append(sel);
    classPicker(props, mnt);   // 0.14 MW.313: the building class and status of the same placements
  }

  mountPivotCross({ view, model, host });   // MW.1014: the cross at the selected object's turning point
  const { infoModel, infoCurve, infoMany, INFO_ONE } = mountInfoSections({
    setInfoTitle, model, unhideEverything, host, tools, syncTool, ui, divideAsk, curveObjectFrom, scheduleInfo, meshInfo, explodeSel, groupModCtx, convertToMesh, cam, eraseSelection, syncSectionMenu, afterHistory, print, makeGroup, solidCheck, softenRow, tagPicker, partRules, stretchDialog, attrsBox, mnt, root, view, focusView,
  });

  function renderInfo() {
    // 0.7: another workspace draws its own panel here
    if (mnt.wsId !== 'model' && mnt.wsHost) {
      const w = getWorkspace(mnt.wsId);
      w.changed?.(mnt.wsHost);
      if (mnt.wsId !== 'model' && w.renderPanel) {
        const box = el('div', { className: 'mc-ws-panel', dataset: { wsPanel: w.id } });
        const h = w.renderPanel(mnt.wsHost, box);
        setInfoTitle(h || mnt.t(w.labelKey));
        ui.info.replaceChildren(box);
        return;
      }
    }
    const u = model.units;
    const ctx = model.context(host.path) || model.context([]);
    const def = ctx.def, sel = host.sel;
    const rows = [];
    const props = el('div', { className: 'mc-props' });
    const row = (k, v) => props.append(el('span', { className: 'k' }, k), el('span', { className: 'v' }, v));
    const actions = el('div', { className: 'mc-actions' }), notes = [];
    const btn = (label, fn) => actions.append(el('button', { type: 'button', className: 'mc-linkbtn', onclick: fn }, label));
    // a length you can retype: Enter (or leaving the box) resizes the model through fn(meters)
    const lenBox = (label, id, meters, fn) => {
      props.append(el('label', { for: id }, label));
      const inp = el('input', { type: 'text', id, className: 'mc-input', value: formatLength(meters, u), spellcheck: false, autocomplete: 'off', inputMode: 'text', dataset: { comma: '' } });   // MW.1746: data-comma reads 2,5
      inp.dataset.mcLen = id;
      inp.addEventListener('focus', () => { if (host.selectSizeOnEntry?.() !== false) setTimeout(() => { if (document.activeElement === inp) inp.select(); }, 0); });   // Settings › ModelCraft › Size boxes
      inp.addEventListener('change', () => {
        const L = parseLength(inp.value, u);
        if (L === null || !(L > 0)) { const c = calcLength(inp.value, u); print(c && !c.ok ? c.message : mnt.t('app.len.bad')); inp.value = formatLength(meters, u); return; }
        try { const said = fn(L); print(said?.line || mnt.t('app.len.set', { what: label, len: formatLength(L, u) })); if (!inp.dataset.mcTab) ui.over.focus({ preventScroll: true }); } catch (err) { print(mnt.t('app.failed', { error: err.message })); inp.value = formatLength(meters, u); }
        afterHistory();
      });
      // Tab / Shift+Tab: commit, then stay in the panel on the next (previous) size box; the panel is redrawn after a commit, so focus it again then
      inp.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        const all = [...props.querySelectorAll('input[data-mc-len]')], i = all.indexOf(inp), nx = all[i + (e.shiftKey ? -1 : 1)];
        if (!nx) return;
        inp.dataset.mcTab = '1';
        inp.addEventListener('focus', () => { delete inp.dataset.mcTab; }, { once: true });
        const want = nx.id;
        setTimeout(() => { const n = document.getElementById(want); if (n && document.activeElement !== n) { n.focus({ preventScroll: true }); n.select?.(); } }, 120);
      });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { inp.value = formatLength(meters, u); inp.blur(); ui.over.focus({ preventScroll: true }); } });
      props.append(inp);
    };
    const P = { u, def, sel, props, row, btn, lenBox, notes };
    const sbox = () => sectionBoxPanel({ model, host, mnt, afterHistory, scheduleInfo, print, tools, syncTool, units: u });   // 0.14 MW.317
    if (!sel.length) {
      infoModel(P);
      ui.info.replaceChildren(props, actions, sbox(), el('p', { className: 'mc-note' }, mnt.t('app.info.note', { unit: mnt.unitWords(u) })));
      return;
    }
    const nF = sel.filter((s) => s.t === 'f').length, nE = sel.filter((s) => s.t === 'e').length, nI = sel.filter((s) => s.t === 'i').length, nG = sel.filter((s) => s.t === 'g').length, nD = sel.filter((s) => s.t === 'd').length, nS = sel.filter((s) => s.t === 's').length;
    // one whole arc, circle or polygon (0.4 M3)
    const cid = nE === sel.length ? def.edges.get(sel[0].id)?.curve : null;
    const ci = cid && sel.every((s) => def.edges.get(s.id)?.curve === cid) ? curveInfo(def, cid) : null;
    if (ci && ci.edges.length === sel.length) {
      infoCurve(P, cid, ci);
      ui.info.replaceChildren(props, ...notes, actions);
      return;
    }
    const one = sel.length === 1 && Object.hasOwn(INFO_ONE, sel[0].t) ? INFO_ONE[sel[0].t] : null;
    if (one) one(P); else infoMany(P, { nF, nE, nI, nG, nD });
    void rows;
    if (sel.length === 1 && sel[0].t === 'i') { const fb = finishesBox({ model, host, parent: def, iid: sel[0].id, afterHistory, scheduleInfo, print }); if (fb) notes.unshift(fb); }
    if (nI > 1 && nI === sel.length && host.meshParts.takes(sel.map((s) => s.id), true)) btn(mnt.t('app.mesh.parts.combine'), () => host.meshParts.combine());   // 0.15
    // 0.15 FX.1104: a placement with a modifier stack shows the stack first (its head, Add and the first modifier are in view without scrolling, in the
    // classic layout and in PRO-cad1's short Entity info palette); the identity rows follow it
    const stack = sel.length === 1 && sel[0].t === 'i' ? notes.find((n) => n?.classList?.contains('mc-mods') && n.querySelector('.mc-mod')) : null;
    if (stack) notes.splice(notes.indexOf(stack), 1);
    ui.info.replaceChildren(...(stack ? [stack] : []), props, ...notes, actions, ...(sel.every((x) => x.t === 'i' || x.t === 's') ? [sbox()] : []));
  }

  function askText(title, label, value) {
    return new Promise((done) => {
      const inp = el('input', { type: 'text', className: 'mc-input', value, maxLength: 80, id: 'mc-ask-input' });
      const form = el('form', { method: 'dialog' },
        el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-ask-h' }, title)),
        el('div', { className: 'mc-dialog-text' }, el('label', { for: 'mc-ask-input', className: 'mc-note' }, label), inp),
        el('div', { className: 'mc-dialog-foot' },
          el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, mnt.t('app.btn.cancel')),
          el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok' }, mnt.t('app.btn.save'))));
      const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-ask-h' }, form);
      let result = null;
      form.addEventListener('submit', () => { result = inp.value.trim() || null; });
      dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
      dlg.addEventListener('close', () => { dlg.remove(); focusView(); done(result); });
      root.append(dlg);
      dlg.showModal();
      inp.focus(); inp.select();
    });
  }
  /** Print the view (0.4 M13): a page with the image and its caption in a hidden frame, then the browser's print dialog (where "Save as PDF" is a choice too). */
  function printView(blob, caption, paper) {
    const url = URL.createObjectURL(blob);
    const frame = el('iframe', { className: 'visually-hidden', title: mnt.t('app.print.frame'), 'aria-hidden': 'true' });
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:${paper === 'a4' ? 'A4' : 'letter'} landscape;margin:12mm}html,body{margin:0}img{display:block;max-width:100%;max-height:calc(100vh - 2.5em);margin:0 auto}p{font:9pt system-ui,sans-serif;margin:.5em 0 0}</style></head><body><img alt=""><p></p></body></html>`;   // i18n-ignore: the print page
    frame.addEventListener('load', () => {
      const d = frame.contentDocument, img = d.querySelector('img');
      d.querySelector('p').textContent = caption;
      const go = () => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 60000); };
      img.addEventListener('load', go, { once: true });
      img.src = url;
    }, { once: true });
    document.body.append(frame);
    print(mnt.t('app.print.opening'));
  }
  // ---- Components that stretch (0.4 M26) ----
  const dynLib = () => import('./dynamic.js');
  const RULES = ['auto', 'stretch', 'start', 'end', 'move', 'scale', 'repeat'];   // i18n-ignore: rule keys
  async function partRules(props, comp, iid) {
    const D = await dynLib(), inst = comp.insts.get(iid);
    if (!inst) return;
    const B = model.bbox(comp), part = D.partsOf(model, comp).find((p) => p.iid === iid);
    if (!B || !part) return;
    const box = el('div', { className: 'mc-props mc-rules' }, el('span', { className: 'k mc-rules-h' }, mnt.t('app.dyn.rules')));
    ['x', 'y', 'z'].forEach((ax, k) => {
      const id = 'mc-rule-' + ax;
      const sel = el('select', { id, className: 'mc-select' }, ...RULES.map((r) => el('option', { value: r }, r === 'auto' ? mnt.t('app.dyn.rule.auto', { rule: mnt.t('app.dyn.rule.' + D.ruleOf({ inst: { rule: {} }, box: part.box }, k, B)) }) : mnt.t('app.dyn.rule.' + r))));
      sel.value = inst.rule?.[ax] || 'auto';
      sel.addEventListener('change', () => { model.change(mnt.t('app.undo.rule'), (m) => { const i = m.def(comp.id).insts.get(iid); i.rule = { ...(i.rule || {}), [ax]: sel.value }; if (sel.value === 'auto') delete i.rule[ax]; if (!Object.keys(i.rule).length) delete i.rule; }, [comp.id]); scheduleInfo(); });
      box.append(el('label', { for: id }, mnt.t('app.dyn.axis.' + ax)), sel);
      if (inst.rule?.[ax] === 'repeat') {
        const sp = el('input', { type: 'text', className: 'mc-input', value: formatLength(inst.rule['s' + ax] || (part.box.max[k] - part.box.min[k]) * 2, model.units), 'aria-label': mnt.t('app.dyn.spacing'), dataset: { mcNames: '', comma: '' } });
        sp.addEventListener('change', () => { const v = parseLength(sp.value, model.units); if (!(v > 0)) { print(mnt.t('app.len.bad')); return; } model.change(mnt.t('app.undo.rule'), (m) => { m.def(comp.id).insts.get(iid).rule['s' + ax] = v; }, [comp.id]); });
        box.append(el('label', {}, mnt.t('app.dyn.spacing')), sp);
      }
    });
    props.after(box);
  }
  // ---- 0.16: components with attributes and formulas (comp-attrs-ui.js) ----
  async function attrsBox(which, iid) {
    const U = await import('./comp-attrs-ui.js');
    U[which]({ model, host, t: (k, v) => mnt.t(k, v), el, root, print, afterHistory, focusView, ctxDef }, iid);
  }
  async function stretchDialog(iid) {
    const D = await dynLib(), def0 = ctxDef(), inst = def0.insts.get(iid);
    if (!inst) return;
    const cur = model.def(inst.def), src = (cur.dyn && model.def(cur.dyn.src)) || cur, bb = model.bbox(cur), u = model.units;
    const f = (id, v) => el('input', { type: 'text', id, className: 'mc-input', value: formatLength(v, u), autocomplete: 'off', dataset: { mcNames: '', comma: '' } });
    const W = f('mc-dy-w', bb.max[0] - bb.min[0]), Dp = f('mc-dy-d', bb.max[1] - bb.min[1]), H = f('mc-dy-h', bb.max[2] - bb.min[2]);
    const err = el('p', { className: 'mc-note', role: 'alert' });
    const form = el('form', { method: 'dialog' },
      el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-dy-h2' }, mnt.t('app.dyn.h', { name: src.name }))),
      el('div', { className: 'mc-dialog-text mc-props' }, el('label', { for: 'mc-dy-w' }, mnt.t('app.info.width')), W, el('label', { for: 'mc-dy-d' }, mnt.t('app.info.depth')), Dp, el('label', { for: 'mc-dy-h' }, mnt.t('app.info.height')), H),
      el('p', { className: 'mc-note' }, mnt.t('app.dyn.note')), err,
      el('div', { className: 'mc-dialog-foot' },
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, mnt.t('app.btn.cancel')),
        el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok' }, mnt.t('app.dyn.go'))));
    const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-dy-h2' }, form);
    let size = null;
    form.addEventListener('submit', (e) => {
      const s = [W, Dp, H].map((x) => parseLength(x.value, u));
      if (s.some((v) => v === null || !(v >= 0))) { e.preventDefault(); const why = [W, Dp, H].map((x) => calcLength(x.value, u)).find((c) => c && !c.ok); err.textContent = why ? why.message : mnt.t('app.dyn.bad'); return; }
      size = s;
    });
    dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
    dlg.addEventListener('close', () => {
      dlg.remove(); focusView();
      if (!size) return;
      model.change(mnt.t('app.undo.stretch'), (m) => {
        const d = m.context(host.path).def, i = d.insts.get(iid);
        const nd = D.stretchDef(m, m.def(src.id), size, m.uniqueName(src.name.replace(/#\d+$/, '')));
        i.def = nd.id;
        m.purge();
      }, [model.context(host.path).def.id]);
      print(mnt.t('app.dyn.done', { name: src.name, size: size.map((v) => formatLength(v, u)).join(' × ') }));
      afterHistory();
    });
    root.append(dlg);
    dlg.showModal();
    W.focus(); W.select();
  }

  async function placeStarter(id) {
    const { STARTER, buildStarter, buildPlant, plantList } = await import('./starter.js');
    let plant = null;
    if (id.startsWith('plant:')) { plant = (await plantList()).find((s) => 'plant:' + s.key === id); if (!plant) return; }
    const it = plant ? { id } : STARTER.find((s) => s.id === id);
    if (!it) return;
    const name = plant ? (await import('./plants/plants.js')).displayName(plant, i18n.locale()) : mnt.t('app.starter.' + id);
    // one definition per starter thing: picking it again places another copy of the same component
    let def = [...model.defs.values()].find((d) => d.kind === 'component' && d.starter === id);
    if (!def) def = model.change(mnt.t('app.undo.starter'), (m) => { const d = plant ? buildPlant(m, plant, name) : buildStarter(m, id, name); d.starter = id; return d; }, []);
    afterHistory();
    const hint = () => mnt.t(it.wall ? 'app.starter.where_wall' : 'app.starter.where', { name });
    setTool('place', { defId: def.id, align: true, hint });
    print(hint());
  }
  // ---- Terrain (0.4 M24): from contour lines, or a grid to sculpt ----
  const terrainLib = () => import('./terrain.js');
  async function terrainFromSelection() {
    const def = ctxDef(), eids = host.sel.filter((s) => s.t === 'e').map((s) => s.id);
    const pts = new Set(); for (const id of eids) { const e = def.edges.get(id); if (e) { pts.add(e.a); pts.add(e.b); } }
    if (pts.size < 3) { print(mnt.t('app.terrain.need')); return; }
    const L = await terrainLib();
    let iid = null;
    model.change(mnt.t('app.undo.terrain'), (m) => {
      const d = L.terrainFromContours(m, m.context(host.path).def, eids, { name: mnt.t('app.terrain.name') });
      if (d) iid = m.place(m.context(host.path).def, d.id, ident());
    }, [model.context(host.path).def.id]);
    if (iid === null) { print(mnt.t('app.terrain.flat')); return; }
    host.setSel([{ t: 'i', id: iid }]);
    const d = model.def(ctxDef().insts.get(iid).def);
    print(mnt.t('app.terrain.made', { n: d.faces.size }));
    afterHistory();
  }
  function terrainGridDialog() {
    const u = model.units, metric = !(u === 'ft-in' || u === 'in');
    const fld = (id, v) => el('input', { type: 'text', id, className: 'mc-input', value: formatLength(v, u), autocomplete: 'off', dataset: { comma: '' } });
    const w = fld('mc-tg-w', metric ? 20 : 6.096 * 3), dp = fld('mc-tg-d', metric ? 20 : 6.096 * 3), sp = fld('mc-tg-s', metric ? 1 : 0.6096);
    const err = el('p', { className: 'mc-note', role: 'alert' });
    const form = el('form', { method: 'dialog' },
      el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-tg-h' }, mnt.t('app.terrain.grid.h'))),
      el('div', { className: 'mc-dialog-text mc-props' }, el('label', { for: 'mc-tg-w' }, mnt.t('app.terrain.grid.w')), w, el('label', { for: 'mc-tg-d' }, mnt.t('app.terrain.grid.d')), dp, el('label', { for: 'mc-tg-s' }, mnt.t('app.terrain.grid.s')), sp),
      el('p', { className: 'mc-note' }, mnt.t('app.terrain.grid.note')), err,
      el('div', { className: 'mc-dialog-foot' },
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, mnt.t('app.btn.cancel')),
        el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok' }, mnt.t('app.text3d.place'))));
    const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-tg-h' }, form);
    let go = null;
    form.addEventListener('submit', (e) => {
      const W = parseLength(w.value, u), D = parseLength(dp.value, u), S = parseLength(sp.value, u);
      if (!(W > 0 && D > 0 && S > 0)) { e.preventDefault(); err.textContent = mnt.t('app.terrain.grid.bad'); return; }
      go = { width: W, depth: D, spacing: S };
    });
    dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
    dlg.addEventListener('close', async () => {
      dlg.remove(); focusView();
      if (!go) return;
      const L = await terrainLib();
      const defId = model.change(mnt.t('app.undo.terrain'), (m) => L.terrainGrid(m, { ...go, name: mnt.t('app.terrain.name') }).id, []);
      afterHistory();
      setTool('place', { defId, hint: () => mnt.t('app.terrain.grid.where') });
      print(mnt.t('app.terrain.grid.where'));
    });
    root.append(dlg);
    dlg.showModal();
    w.focus(); w.select();
  }
  // ---- IFC storeys (0.4 M12): a name and an elevation each; IFC export puts every top-level group on the storey at or below it ----
  function storeysDialog() {
    const u = model.units;
    const list = el('div', { className: 'mc-storeys' });
    const row = (s) => {
      const nm = el('input', { type: 'text', className: 'mc-input', value: s.name, maxLength: 80, 'aria-label': mnt.t('app.storeys.name') });
      const ev = el('input', { type: 'text', className: 'mc-input', value: formatLength(s.elevation, u), autocomplete: 'off', 'aria-label': mnt.t('app.storeys.elevation'), dataset: { comma: '' } });
      const r = el('div', { className: 'mc-storey' }, nm, ev, el('button', { type: 'button', className: 'mc-icon btn-icon-cc', title: mnt.t('app.storeys.remove'), 'aria-label': mnt.t('app.storeys.remove'), onclick: () => r.remove() }, el('i', { className: 'bi bi-trash3', 'aria-hidden': 'true' })));
      list.append(r);
      return nm;
    };
    for (const s of model.storeys) row(s);
    const guess = () => {
      // the different heights the top-level groups and components stand on (to the centimeter)
      const zs = new Set();
      for (const inst of model.root.insts.values()) { const d = model.def(inst.def), bb = d && model.bbox(d, inst.m); if (bb) zs.add(Math.round(bb.min[2] * 100) / 100); }
      if (!zs.size) zs.add(0);
      list.replaceChildren();
      [...zs].sort((a, b) => a - b).forEach((z, k) => row({ name: mnt.t('app.storeys.level', { n: k + 1 }), elevation: z }));
    };
    const err = el('p', { className: 'mc-note', role: 'alert' });
    const form = el('form', { method: 'dialog' },
      el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-st-h' }, mnt.t('app.storeys.h'))),
      el('p', { className: 'mc-note' }, mnt.t('app.storeys.note')),
      el('div', { className: 'mc-storey mc-storey-head', 'aria-hidden': 'true' }, el('span', {}, mnt.t('app.storeys.name')), el('span', {}, mnt.t('app.storeys.elevation')), el('span', {})),
      list, err,
      el('div', { className: 'mc-actions' },
        el('button', { type: 'button', className: 'mc-linkbtn', onclick: () => { const last = [...list.children].pop(); const z = last ? parseLength(last.children[1].value, u) : null; row({ name: mnt.t('app.storeys.level', { n: list.children.length + 1 }), elevation: z === null ? 0 : z + 3 }).focus(); } }, mnt.t('app.storeys.add')),
        el('button', { type: 'button', className: 'mc-linkbtn', onclick: guess }, mnt.t('app.storeys.guess'))),
      el('div', { className: 'mc-dialog-foot' },
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, mnt.t('app.btn.cancel')),
        el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok' }, mnt.t('app.btn.save'))));
    const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-st-h' }, form);
    let next = null;
    form.addEventListener('submit', (e) => {
      const rows = [...list.children].map((r) => ({ name: r.children[0].value.trim(), elevation: parseLength(r.children[1].value, u) }));
      const bad = rows.find((r) => !r.name || r.elevation === null);
      if (bad) { e.preventDefault(); err.textContent = mnt.t('app.storeys.bad'); return; }
      const clean = cleanStoreys(rows);
      if (clean.length !== rows.length) { e.preventDefault(); err.textContent = mnt.t('app.storeys.same'); return; }
      next = clean;
    });
    dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
    dlg.addEventListener('close', () => {
      dlg.remove(); focusView();
      if (!next) return;
      model.change(mnt.t('app.undo.storeys'), (m) => { m.storeys = next; }, []);
      print(next.length ? mnt.t('app.storeys.saved', { n: next.length }) : mnt.t('app.storeys.none'));
    });
    root.append(dlg);
    dlg.showModal();
  }
  // ---- 0.8 SU.934: Scale by factors… (scale-nu.js, scale-dialog.js) ----
  async function scaleByDialog() {
    closeMenus(); tools.escape();
    const sel = host.sel.filter((s) => s.t === 'e' || s.t === 'f' || s.t === 'i');
    if (!sel.length) { print(mnt.t('sx.scale.none')); return; }
    const { openScaleDialog } = await import('./scale-dialog.js');
    openScaleDialog({ root, t: mnt.t, model, path: host.path, sel, formatLength, label: mnt.t('sx.scale.undo'), say: print,
      done: (r) => { focusView(); if (r) { host.setSel(sel); scheduleInfo(); view.invalidate(); print(mnt.t('sx.scale.done', { n: r.n })); } } });
  }
  // ---- 0.13 MW.66: Scale each… (scale-each.js, scale-each-dialog.js) ----
  async function scaleEachDialog() {
    closeMenus(); tools.escape();
    const sel = host.sel.filter((s) => s.t === 'f' || s.t === 'i');
    if (!sel.length) { print(mnt.t('sx.each.none')); return; }
    const { openScaleEachDialog } = await import('./scale-each-dialog.js');
    openScaleEachDialog({ root, t: mnt.t, model, path: host.path, sel, label: mnt.t('sx.each.undo'), say: print, changed: () => { scheduleInfo(); view.invalidate(); },
      done: (r) => { focusView(); if (r) { host.setSel(sel); scheduleInfo(); view.invalidate(); print(mnt.t('sx.each.done', { n: r.n })); } } });
  }
  // ---- 0.13 MW.116: Scatter copies… (scatter-copies.js, scatter-copies-dialog.js): copies of the listed things over the selected faces or a ground shape ----
  async function scatterCopiesDialog() {
    closeMenus(); tools.escape();
    const sel = host.sel.filter((s) => s.t === 'f' || s.t === 'i');
    const { openScatterCopiesDialog } = await import('./scatter-copies-dialog.js');
    openScatterCopiesDialog({ root, t: mnt.t, model, path: host.path, sel, units: model.units, formatLength, parseLength, label: mnt.t('scatter.copies.undo'), say: print, changed: () => { scheduleInfo(); view.invalidate(); },
      done: (r) => { focusView(); if (r) { host.setSel([{ t: 'i', id: r.iid }]); scheduleInfo(); view.invalidate(); print(mnt.t('scatter.copies.done', { n: r.n })); } } });
  }
  // ---- 0.14 MW.149: Game engine set… (game-set.js, game-set-dialog.js): levels of detail and collision shapes, named for a game engine ----
  async function gameSetDialog() {
    closeMenus(); tools.escape();
    if (root.querySelector('dialog[data-dialog="game-set"]')) return;
    const sel = host.sel.slice(), path = host.path.slice();
    const [{ openGameSetDialog }, G] = await Promise.all([import('./game-set-dialog.js'), import('./game-set.js')]);
    openGameSetDialog({ root, t: mnt.t, G, model, path, sel, units: model.units, formatLength, say: print,
      done: (r) => { focusView(); if (r) { host.setSel(r.ids.map((id) => ({ t: 'i', id }))); scheduleInfo(); view.invalidate(); print(mnt.t('gs.done', { names: r.names.join(', ') })); } } });
  }
  // ---- 0.13 MW.106: Wood joint… (wood-joint.js, wood-joint-dialog.js): a tenon and its mortise, a housing or a rebate between two boards ----
  async function woodJointDialog() {
    closeMenus(); tools.escape();
    const sel = host.sel.filter((s) => s.t === 'i' || s.t === 'f' || s.t === 'e');
    const [{ openWoodJointDialog }, W, PS, V3, SP] = await Promise.all([import('./wood-joint-dialog.js'), import('./wood-joint.js'), import('./print-solid.js'), import('./vec.js'), import('./solid-paint.js')]);
    const L = await mnt.solidsLib().catch(() => null);
    let M = null;
    if (L) { try { print(mnt.t('app.solid.loading')); M = await L.manifold(); } catch { M = null; } }
    if (!M) { print(mnt.t('app.solid.noload')); focusView(); return; }
    const def = () => model.context(host.path).def;
    const nameOf = (iid) => model.def(def().insts.get(iid)?.def)?.name || mnt.t('app.solid.a_solid');
    openWoodJointDialog({ root, t: mnt.t, model, path: host.path, sel: host.sel.slice(), units: model.units, formatLength, parseLength, formatVolume, say: print, M, W,
      isSolid: (iid) => L.isSolid(model, def(), iid), tris: (iid) => PS.placementTris(model, def(), iid), nameOf,
      apply: (o) => {
        let failed = false;
        try {
          model.change(mnt.t('wj.undo'), (m) => {
            const d = m.context(host.path).def;
            const was = new Map(o.ids.map((iid) => { const i = d.insts.get(iid); return [iid, SP.solidBodies(m, m.def(i.def), i.m, null, undefined, null, false, i.color)]; }));   // each board's paint
            [[o.ids[0], o.a], [o.ids[1], o.b]].forEach(([iid, found]) => {
              const inst = d.insts.get(iid);
              const base = (m.def(inst.def)?.name || mnt.t('app.solid.a_solid')).replace(/\s*#\d+$/, '');
              const build = (tris) => PS.solidFromTris(m, tris, m.uniqueName(base), { paint: SP.carryPaint(tris, was.get(iid)) });
              const cut = SP.cutByPaint(found, was.get(iid));   // MW.1741: the paint runs up to the shoulder
              let r = build(cut);
              if (!r.def && cut !== found) r = build(found);
              if (!r.def) throw new Error('wj-not-solid');
              inst.def = r.def.id;
              if (inst.color) inst.color = SP.movePaint(inst.color, inst.m);   // a picture on the whole board stays where it was
              inst.m = V3.translation([0, 0, 0]);   // the new triangles are where the board stands in this group
            });
            m.purge?.();
          });
        } catch (e) { if (e.message === 'wj-not-solid') failed = true; else throw e; }
        if (failed) { print(mnt.t('wj.err.keep')); return null; }
        host.setSel(o.ids.map((id) => ({ t: 'i', id })));
        scheduleInfo(); view.invalidate(); focusView();
        const s = o.stats;
        print(mnt.t('wj.done.' + o.kind, { tongue: o.tongueName, host: o.hostName, w: formatLength(s.tongueWidth, model.units), h: formatLength(s.tongueHeight, model.units), len: formatLength(s.length, model.units), depth: formatLength(s.pocketDepth, model.units) }));
        return { ids: o.ids };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.13 MW.107: Punch… (punch-solid.js, punch-dialog.js): the outline of the first solid cut straight through the others ----
  async function punchDialog() {
    closeMenus(); tools.escape();
    const sel = host.sel.slice();
    const [{ openPunchDialog }, P, PS, V3, SP] = await Promise.all([import('./punch-dialog.js'), import('./punch-solid.js'), import('./print-solid.js'), import('./vec.js'), import('./solid-paint.js')]);
    const L = await mnt.solidsLib().catch(() => null);
    let M = null;
    if (L) { try { print(mnt.t('app.solid.loading')); M = await L.manifold(); } catch { M = null; } }
    if (!M) { print(mnt.t('app.solid.noload')); focusView(); return; }
    const def = () => model.context(host.path).def;
    const nameOf = (iid) => model.def(def().insts.get(iid)?.def)?.name || mnt.t('app.solid.a_solid');
    openPunchDialog({ root, t: mnt.t, model, path: host.path, sel, units: model.units, formatLength, parseLength, formatVolume, say: print, M, P,
      isSolid: (iid) => L.isSolid(model, def(), iid), tris: (iid) => PS.placementTris(model, def(), iid), nameOf,
      apply: (o) => {
        let failed = false;
        try {
          model.change(mnt.t('pu.undo'), (m) => {
            const d = m.context(host.path).def, punch = d.insts.get(o.punch);
            const walls = SP.onePaint(SP.solidBodies(m, m.def(punch.def), punch.m, punch.color || null)) ?? null;   // MW.1741: the cutter's paint
            for (const c of o.cuts) {
              const inst = d.insts.get(c.id);
              const base = (m.def(inst.def)?.name || mnt.t('app.solid.a_solid')).replace(/\s*#\d+$/, '');
              const paint = SP.carryPaint(c.tris, SP.solidBodies(m, m.def(inst.def), inst.m, null, undefined, null, false, inst.color), { other: walls });
              const r = PS.solidFromTris(m, c.tris, m.uniqueName(base), { paint });
              if (!r.def) throw new Error('pu-not-solid');
              inst.def = r.def.id;
              if (inst.color) inst.color = SP.movePaint(inst.color, inst.m);   // a picture on the whole solid stays where it was
              inst.m = V3.translation([0, 0, 0]);   // the new triangles are where the solid stands in this group
            }
            if (!o.keep) d.insts.delete(o.punch);
            m.purge?.();
          });
        } catch (e) { if (e.message === 'pu-not-solid') failed = true; else throw e; }
        if (failed) { print(mnt.t('pu.err.keep')); return null; }
        host.setSel(o.cuts.map((c) => ({ t: 'i', id: c.id })));
        scheduleInfo(); view.invalidate(); focusView();
        print(mnt.t(o.cuts.length === 1 ? 'pu.done.one' : 'pu.done.many', { n: o.cuts.length, v: formatVolume(o.stats.removed, ['ft-in', 'ft', 'yd', 'mi', 'in', 'mil'].includes(model.units) ? 'in' : 'cm') })
          + (o.pieces > 0 ? ' ' + mnt.t('pu.pieces', { n: o.pieces }) : '') + (o.missed.length ? ' ' + mnt.t('pu.misses', { names: o.missed.join(', ') }) : ''));
        return { ids: o.cuts.map((c) => c.id) };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.14 MW.151: Channel… (channel-route.js, channel-dialog.js): a routed round tunnel through a solid between a line's two ends ----
  async function channelDialog() {
    closeMenus(); tools.escape();
    if (root.querySelector('dialog[data-dialog="channel"]')) return;
    const sel = host.sel.slice();
    const [{ openChannelDialog }, C, PS, V3, MD, SP] = await Promise.all([import('./channel-dialog.js'), import('./channel-route.js'), import('./print-solid.js'), import('./vec.js'), import('./model.js'), import('./solid-paint.js')]);
    const L = await mnt.solidsLib().catch(() => null);
    let M = null;
    if (L) { try { print(mnt.t('app.solid.loading')); M = await L.manifold(); } catch { M = null; } }
    if (!M) { print(mnt.t('app.solid.noload')); focusView(); return; }
    const def = () => model.context(host.path).def;
    const nameOf = (iid) => model.def(def().insts.get(iid)?.def)?.name || mnt.t('app.solid.a_solid');
    openChannelDialog({ root, t: mnt.t, units: model.units, formatLength, parseLength, say: print, M, C, sel, def: def(), nameOf,
      isSolid: (iid) => L.isSolid(model, def(), iid), tris: (iid) => PS.placementTris(model, def(), iid),
      apply: (o) => {
        let failed = false;
        try {
          model.change(mnt.t('chn.undo'), (m) => {
            const d = m.context(host.path).def;
            const inst = d.insts.get(o.solid), was = m.def(inst.def);
            // the result stands where the solid stands: back into the solid's own frame, so its place and axes are kept
            const back = V3.invert(inst.m), flip = V3.det3(inst.m) < 0;
            const local = o.tris.map((t) => { const q = t.map((p) => V3.apply(back, p)); return flip ? [q[0], q[2], q[1]] : q; });
            // each face keeps its paint; the wall of the channel takes it when the whole solid shows one (MW.1741)
            const paint = SP.carryPaint(o.tris, SP.solidBodies(m, was, inst.m, null, back, null, false, inst.color));   // as `local`, triangle for triangle
            const r = PS.solidFromTris(m, local, m.uniqueName(was.name || mnt.t('app.solid.a_solid')), { paint });
            if (!r.def) throw new Error('chn-not-solid');
            r.def.kind = was.kind;
            inst.def = r.def.id;
            if (o.remove) MD.eraseEdges(d, o.eids);
            if (o.keep) {
              const ids = o.path.map((p) => MD.vAdd(d, p));
              for (let i = 0; i + 1 < ids.length; i++) MD.eAdd(d, ids[i], ids[i + 1]);
            }
            m.purge?.();
            if (was.name && ![...m.defs.values()].some((x) => x !== r.def && x.name === was.name)) r.def.name = was.name;
          });
        } catch (e) { if (e.message === 'chn-not-solid') failed = true; else throw e; }
        if (failed) { print(mnt.t('chn.err.keepsolid')); return null; }
        host.setSel([{ t: 'i', id: o.solid }]);
        scheduleInfo(); view.invalidate(); focusView();
        print(mnt.t('chn.done', { d: formatLength(o.diameter, model.units), length: formatLength(o.stats.length / 1000, model.units) }));
        return { id: o.solid };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.14 MW.122: Swept solid… (swept-solid.js, swept-solid-dialog.js): the space the selected solid passes through ----
  let sweepLines = null, sweepDraws = false;
  const sweepPreview = (lines) => {
    if (!sweepDraws && lines) {   // the dashed outline of where the solid ends up, over the view
      sweepDraws = true;
      const before = view.drawExtra;
      view.drawExtra = (g, project, c) => {
        before?.(g, project, c);
        if (!sweepLines) return;
        g.save(); g.setLineDash([6, 4]); g.lineWidth = 1.5; g.strokeStyle = c.sel; g.beginPath();
        for (const [a, b] of sweepLines) { const p = project(a), q = project(b); if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } }
        g.stroke(); g.restore();
      };
    }
    sweepLines = lines;
    view.invalidate();
  };
  async function sweptSolidDialog() {
    closeMenus(); tools.escape();
    if (root.querySelector('dialog[data-dialog="swept"]')) return;
    const sel = host.sel.slice();
    const [{ openSweptDialog }, W, PS, V3] = await Promise.all([import('./swept-solid-dialog.js'), import('./swept-solid.js'), import('./print-solid.js'), import('./vec.js')]);
    const L = await mnt.solidsLib().catch(() => null);
    let M = null;
    if (L) { try { print(mnt.t('app.solid.loading')); M = await L.manifold(); } catch { M = null; } }
    if (!M) { print(mnt.t('app.solid.noload')); focusView(); return; }
    const context = () => ({ ...model.context(host.path), key: host.path.join('/') });
    const def = () => model.context(host.path).def;
    const nameOf = (iid) => model.def(def().insts.get(iid)?.def)?.name || mnt.t('app.solid.a_solid');
    openSweptDialog({ root, t: mnt.t, model, sel, units: model.units, formatLength, parseLength, formatVolume, say: print, M, W, PS, tools, focus: focusView, context,
      isSolid: (iid) => L.isSolid(model, def(), iid), nameOf, preview: sweepPreview,
      make: (o) => {
        let gid = null, solid = true;
        const base = nameOf(o.iid).replace(/\s*#\d+$/, '');
        model.change(mnt.t('sw.undo'), (m) => {
          const d = m.context(host.path).def;
          const name = m.uniqueName(mnt.t('sw.name', { name: base }));
          let nd = W.keepSolid(m, o.tris, name);
          if (!nd) { solid = false; nd = m.newMeshDef(PS.meshFromTris(o.tris, { sharpDeg: 30 }), name); }
          gid = m.place(d, nd.id, V3.translation([0, 0, 0]));
          m.purge?.();
        });
        host.setSel([{ t: 'i', id: gid }]);
        scheduleInfo(); view.invalidate(); focusView();
        print(mnt.t(solid ? 'sw.done' : 'sw.done.mesh', { name: nameOf(gid) }));
        return { id: gid };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.14 MW.457: Mold from a solid… (mold-solid.js, mold-dialog.js): two mold halves with keys, a pour hole and vents, or a pouring frame ----
  async function moldDialog() {
    closeMenus(); tools.escape();
    if (root.querySelector('dialog[data-dialog="mold"]')) return;
    const sel = host.sel.slice();
    const [{ openMoldDialog }, ML, PS, V3, L] = await Promise.all([import('./mold-dialog.js'), import('./mold-solid.js'), import('./print-solid.js'), import('./vec.js'), mnt.solidsLib().catch(() => null)]);
    let M = null;
    if (L) { try { print(mnt.t('app.solid.loading')); M = await L.manifold(); } catch { M = null; } }
    if (!M) { print(mnt.t('app.solid.noload')); focusView(); return; }
    const def = () => model.context(host.path).def;
    const nameOf = (iid) => model.def(def().insts.get(iid)?.def)?.name || mnt.t('app.solid.a_solid');
    openMoldDialog({ root, t: mnt.t, model, path: host.path, sel, units: model.units, formatLength, parseLength, formatVolume, say: print, M, L: ML,
      isSolid: (iid) => L.isSolid(model, def(), iid), tris: (iid) => PS.placementTris(model, def(), iid), nameOf,
      apply: (o) => {
        const base = o.name.replace(/\s*#\d+$/, '');
        if (o.stamp) {   // 0.16 MW.1172: a stamp and its die, kept as meshes (dense surfaces); both closed by construction
          const ids = [];
          model.change(mnt.t('mold.stamp.undo'), (m) => {
            const d = m.context(host.path).def;
            for (const [part, tris] of [['mold.stamp.name.die', o.r.die], ['mold.stamp.name.stamp', o.r.stamp]]) {
              const nd = m.newMeshDef(PS.meshFromTris(tris, { sharpDeg: 30 }), m.uniqueName(mnt.t(part, { name: base })));
              ids.push(m.place(d, nd.id, V3.translation([0, 0, 0])));
            }
            m.purge?.();
          });
          host.setSel(ids.map((id) => ({ t: 'i', id })));
          scheduleInfo(); view.invalidate(); focusView();
          print(mnt.t('mold.stamp.done', { percent: (o.r.stats.undercutShare * 100).toFixed(1) }) + (o.r.notes.includes('keys-fewer') ? ' ' + mnt.t('mold.stamp.fewer', { keys: o.r.stats.keys }) : ''));
          return { ids };
        }
        const parts = o.frame ? [[mnt.t('mold.name.frame', { name: base }), o.r.tris]] : [[mnt.t('mold.name.lower', { name: base }), o.r.lower], [mnt.t('mold.name.upper', { name: base }), o.r.upper]];
        const ids = [];
        let failed = false;
        // all halves are made before any is placed: a half that cannot be kept leaves the model as it was (no undo step)
        model.change(mnt.t('mold.undo'), (m) => {
          const d = m.context(host.path).def, defs = [];
          for (const [name, tris] of parts) {
            const nd = ML.keepSolid(m, tris, m.uniqueName(name));
            if (!nd) { failed = true; break; }
            defs.push(nd);
          }
          if (failed) { for (const nd of defs) m.defs.delete(nd.id); return; }
          for (const nd of defs) ids.push(m.place(d, nd.id, V3.translation([0, 0, 0])));
          m.purge?.();
        });
        if (failed) { print(mnt.t('mold.err.keep')); return null; }
        host.setSel(ids.map((id) => ({ t: 'i', id })));
        scheduleInfo(); view.invalidate(); focusView();
        const notes = (o.r.notes || []).map((n) => ' ' + mnt.t('mold.note.' + n)).join('');
        if (o.frame) print(mnt.t('mold.done.frame', { name: nameOf(ids[0]), ml: (o.r.stats.volume * 1e6).toFixed(1), in3: (o.r.stats.volume / 1.6387064e-5).toFixed(2) }));
        else print(mnt.t('mold.done', { keys: o.r.stats.keys, wanted: o.r.stats.keysWanted }) + notes);
        return { ids };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.13 MW.111: Support rib… (support-rib.js, support-rib-dialog.js): a thin break-off wall under the selected solid ----
  async function supportRibDialog() {
    closeMenus(); tools.escape();
    const sel = host.sel.slice();
    const [{ openSupportRibDialog }, R, PS, V3, L] = await Promise.all([import('./support-rib-dialog.js'), import('./support-rib.js'), import('./print-solid.js'), import('./vec.js'), mnt.solidsLib().catch(() => null)]);
    if (!L) { print(mnt.t('app.solid.noload')); focusView(); return; }
    const def = () => model.context(host.path).def;
    const nameOf = (iid) => model.def(def().insts.get(iid)?.def)?.name || mnt.t('app.solid.a_solid');
    openSupportRibDialog({ root, t: mnt.t, model, path: host.path, sel, units: model.units, formatLength, parseLength, formatVolume, say: print, R,
      isSolid: (iid) => L.isSolid(model, def(), iid), tris: (iid) => PS.placementTris(model, def(), iid), nameOf,
      apply: (o) => {
        let failed = false, gid = null;
        try {
          model.change(mnt.t('sr.undo'), (m) => {
            const d = m.context(host.path).def;
            const base = (m.def(d.insts.get(o.iid)?.def)?.name || mnt.t('app.solid.a_solid')).replace(/\s*#\d+$/, '');
            const grp = m.newDef('group', m.uniqueName(mnt.t('sr.group', { name: base })));
            o.ribs.forEach((r, i) => {
              const res = PS.solidFromTris(m, r.tris, m.uniqueName(mnt.t('sr.rib', { n: i + 1 })));
              if (!res.def) throw new Error('sr-not-solid');
              m.place(grp, res.def.id, V3.translation([0, 0, 0]));
            });
            gid = m.place(d, grp.id, V3.translation([0, 0, 0]));
            m.purge?.();
          });
        } catch (e) { if (e.message === 'sr-not-solid') failed = true; else throw e; }
        if (failed) { print(mnt.t('sr.err.keep')); return null; }
        host.setSel([{ t: 'i', id: gid }]);
        scheduleInfo(); view.invalidate(); focusView();
        print(mnt.t('sr.done', { n: o.ribs.length, len: formatLength(o.stats.length / 1000, model.units), h: formatLength(o.stats.height / 1000, model.units), teeth: o.stats.teeth }));
        return { id: gid };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.14 MW.150: Flexi links… (flexi-links.js, flexi-links-dialog.js): the selected solid cut into links with print-in-place joints ----
  async function flexiLinksDialog() {
    closeMenus(); tools.escape();
    if (root.querySelector('dialog[data-dialog="flexi-links"]')) return;
    const sel = host.sel.slice();
    const [{ openFlexiLinksDialog }, F, PS, V3, SP] = await Promise.all([import('./flexi-links-dialog.js'), import('./flexi-links.js'), import('./print-solid.js'), import('./vec.js'), import('./solid-paint.js')]);
    const L = await mnt.solidsLib().catch(() => null);
    let M = null;
    if (L) { try { print(mnt.t('app.solid.loading')); M = await L.manifold(); } catch { M = null; } }
    if (!M) { print(mnt.t('app.solid.noload')); focusView(); return; }
    const def = () => model.context(host.path).def;
    const nameOf = (iid) => model.def(def().insts.get(iid)?.def)?.name || mnt.t('app.solid.a_solid');
    openFlexiLinksDialog({ root, t: mnt.t, sel, units: model.units, parseLength, say: print, M, F,
      isSolid: (iid) => L.isSolid(model, def(), iid), tris: (iid) => PS.placementTris(model, def(), iid), nameOf,
      apply: (o) => {
        let failed = false;
        const name = nameOf(o.iid);
        try {
          model.change(mnt.t('flx.undo'), (m) => {
            const inst = m.context(host.path).def.insts.get(o.iid);
            const paint = SP.carryPaint(o.tris, SP.solidBodies(m, m.def(inst.def), inst.m, null, undefined, null, false, inst.color));
            const r = PS.solidFromTris(m, o.tris, m.uniqueName(name.replace(/\s*#\d+$/, '')), { paint });
            if (!r.def) throw new Error('flx-not-solid');
            inst.def = r.def.id;
            if (inst.color) inst.color = SP.movePaint(inst.color, inst.m);   // a picture on the whole solid stays where it was
            inst.m = V3.translation([0, 0, 0]);   // the new triangles are where the solid stands in this group
            m.purge?.();
            if (![...m.defs.values()].some((d) => d !== r.def && d.name === name)) r.def.name = name;   // the old one is gone: its name stays
          });
        } catch (e) { if (e.message === 'flx-not-solid') failed = true; else throw e; }
        if (failed) { print(mnt.t('flx.err.keep')); return null; }
        host.setSel([{ t: 'i', id: o.iid }]);
        scheduleInfo(); view.invalidate(); focusView();
        const left = o.joints.filter((j) => !j.made).length;
        print(mnt.t('flx.done', { n: o.links, joints: o.links - 1 }) + (left ? ' ' + mnt.t('flx.done.left', { n: left }) : ''));
        return { id: o.iid };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.13 MW.105: Wrap… (convex-hull.js, wrap-dialog.js): the hull or the box round the selection, one new solid ----
  async function wrapDialog() {
    closeMenus(); tools.escape();
    const [{ openWrapDialog }, PS, V3] = await Promise.all([import('./wrap-dialog.js'), import('./print-solid.js'), import('./vec.js')]);
    const sel = host.sel.filter((s) => s.t === 'f' || s.t === 'i' || s.t === 'e');
    openWrapDialog({ root, t: mnt.t, model, path: host.path, sel, units: model.units, formatLength, parseLength, formatVolume, say: print,
      place: (tris, o) => {
        let solid = false, iid = null;
        const name = mnt.t('wrap.name');
        model.change(mnt.t('wrap.undo'), (m) => {
          const d = m.context(host.path).def;
          const r = PS.solidFromTris(m, tris, name);
          let nd = r.def; solid = !!nd;
          if (!nd) nd = m.newMeshDef(PS.meshFromTris(tris, { sharpDeg: 30 }), name);
          if (!o.keep) {
            // the originals go: groups, loose faces, and the edges that only those faces had
            const pairs = [];
            for (const id of o.fids) { const f = d.faces.get(id); if (f) for (const l of f.loops) l.forEach((v, i) => pairs.push([v, l[(i + 1) % l.length]])); }
            eraseSel(d, [...o.iids.map((id) => ({ t: 'i', id })), ...o.fids.map((id) => ({ t: 'f', id })), ...o.eids.map((id) => ({ t: 'e', id }))]);
            const used = new Set();
            for (const f of d.faces.values()) for (const l of f.loops) l.forEach((v, i) => { const w = l[(i + 1) % l.length]; used.add(v + ',' + w); used.add(w + ',' + v); });
            const dead = [];
            for (const [id, e] of d.edges) if (!used.has(e.a + ',' + e.b) && pairs.some(([a, b]) => (a === e.a && b === e.b) || (a === e.b && b === e.a))) dead.push(id);
            if (dead.length) eraseSel(d, dead.map((id) => ({ t: 'e', id })));
          }
          iid = m.place(d, nd.id, V3.translation([0, 0, 0]));
          m.purge?.();
        });
        host.setSel([{ t: 'i', id: iid }]);
        scheduleInfo(); view.invalidate(); focusView();
        const s = o.stats;
        print(mnt.t(solid ? 'wrap.done' : 'wrap.done.mesh', { tris: s.triangles, w: formatLength(s.size[0], model.units), d: formatLength(s.size[1], model.units), h: formatLength(s.size[2], model.units) }));
        return { iid, solid };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.13 MW.112: Build from blocks… (block-build.js, block-build-dialog.js): a copy of the solids as cubes or studded bricks ----
  async function blockBuildDialog() {
    closeMenus(); tools.escape();
    const [{ openBlockBuildDialog }, B, PS, V3, L] = await Promise.all([import('./block-build-dialog.js'), import('./block-build.js'), import('./print-solid.js'), import('./vec.js'), mnt.solidsLib().catch(() => null)]);
    if (!L) { print(mnt.t('app.solid.noload')); focusView(); return; }
    const sel = host.sel.slice();
    const def = () => model.context(host.path).def;
    const nameOf = (iid) => model.def(def().insts.get(iid)?.def)?.name || mnt.t('app.solid.a_solid');
    openBlockBuildDialog({ root, t: mnt.t, model, path: host.path, sel, units: model.units, formatLength, parseLength, formatVolume, say: print, B,
      limits: { tris: PS.SOLID_MAX_TRIS, faces: PS.SOLID_MAX_FACES },
      isSolid: (iid) => L.isSolid(model, def(), iid), tris: (iid) => PS.placementTris(model, def(), iid), nameOf,
      copy: (text) => navigator.clipboard.writeText(text),
      save: (text, file, type) => download(text, file, type),
      place: (res, o) => {
        let failed = false, gid = null;
        const kind = res.kind;
        try {
          model.change(mnt.t('bb.undo'), (m) => {
            const d = m.context(host.path).def;
            const base = (o.iids.length === 1 ? (m.def(d.insts.get(o.iids[0])?.def)?.name || mnt.t('app.solid.a_solid')) : mnt.t('bb.name.many')).replace(/\s*#\d+$/, '');
            const grp = m.newDef('group', m.uniqueName(mnt.t(kind === 'blocks' ? 'bb.group.blocks' : 'bb.group.bricks', { name: base })));
            const solid = (tris, name) => { const r = PS.solidFromTris(m, tris, name); if (!r.def) throw new Error('bb-not-solid'); return r.def; };
            const at = (v) => V3.translation(v);
            if (kind === 'blocks') {
              res.pieces.forEach((tr, i) => m.place(grp, solid(tr, m.uniqueName(mnt.t('bb.blocks.name', { n: i + 1 }))).id, at([0, 0, 0])));
            } else if (res.eachOn) {
              const g = res.g, defs = new Map();
              for (const b of res.lay.bricks) {
                const open = B.openTops(g, b), key = b.dir + b.w + 'x' + b.l + ':' + open.map((x) => (x ? 1 : 0)).join('');
                if (!defs.has(key)) defs.set(key, solid(B.brickTris({ i: 0, j: 0, k: 0, w: b.w, l: b.l, dir: b.dir }, { pitch: res.P, course: res.C, stud: res.stud, openTop: open }), m.uniqueName(mnt.t('bb.brick.name', { w: Math.min(b.w, b.l), l: Math.max(b.w, b.l) }))));
                m.place(grp, defs.get(key).id, at([g.origin[0] + b.i * res.P, g.origin[1] + b.j * res.P, g.origin[2] + b.k * res.C]));
              }
            } else {
              res.courses.forEach((c, i) => { if (c.tris.length) m.place(grp, solid(c.tris, m.uniqueName(mnt.t('bb.course.name', { n: i + 1 }))).id, at([0, 0, 0])); });
            }
            gid = m.place(d, grp.id, at([0, 0, 0]));
            if (o.hide) for (const id of o.iids) { const inst = d.insts.get(id); if (inst) inst.hidden = true; }
            m.purge?.();
          });
        } catch (e) { if (e.message === 'bb-not-solid') failed = true; else throw e; }
        if (failed) { print(mnt.t('bb.err.keep')); return null; }
        host.setSel([{ t: 'i', id: gid }]);
        scheduleInfo(); view.invalidate(); focusView();
        print(mnt.t(kind === 'blocks' ? 'bb.done.blocks' : 'bb.done.bricks', { n: res.count, tris: res.tris }));
        return { id: gid };
      },
      done: () => { focusView(); } });
  }
  // ---- 0.13 MW.95: Picture to print… (picture-solid.js, picture-solid-dialog.js) ----
  async function pictureSolidDialog() {
    closeMenus(); tools.escape();
    const { openPictureSolidDialog } = await import('./picture-solid-dialog.js');
    openPictureSolidDialog({ root, t: mnt.t, units: model.units, formatLength, parseLength, say: print, solidsLib: mnt.solidsLib,
      placeSolid: async (trisMm, name) => {
        const PS = await import('./print-solid.js');
        const tris = trisMm.map((tr) => tr.map((p) => [p[0] / 1000, p[1] / 1000, p[2] / 1000]));
        const { GROUP_MAX_TRIS } = await import('./picture-solid.js');
        return PS.replaceWithPart(model, host.path, [], tris, { label: mnt.t('pic.undo'), name, max: GROUP_MAX_TRIS });
      },
      done: (r) => { focusView(); if (r) { scheduleInfo(); view.invalidate(); print(mnt.t(r.solid ? 'pic.done.solid' : 'pic.done.mesh', { name: r.name || '' })); } } });
  }
  // ---- 0.13 MW.101: Vase and pot… (vase-solid.js, vase-dialog.js) ----
  async function vaseDialog() {
    closeMenus(); tools.escape();
    const [{ openVaseDialog }, PS, VS, V3] = await Promise.all([import('./vase-dialog.js'), import('./print-solid.js'), import('./vase-solid.js'), import('./vec.js')]);
    // the closed outline in the selection: a face's outer loop, or selected edges that make one closed chain; plan points in mm
    const pickOutline = () => {
      const def = ctxDef(), P = (v) => def.verts.get(v);
      const fs = host.sel.filter((s) => s.t === 'f');
      let loop = null;
      if (fs.length === 1) { const fc = def.faces.get(fs[0].id); if (fc) loop = fc.loops[0].map(P); }
      else {
        const es = host.sel.filter((s) => s.t === 'e').map((s) => def.edges.get(s.id)).filter(Boolean);
        if (es.length >= 3) {
          const nb = new Map(); for (const e of es) { for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) { if (!nb.has(a)) nb.set(a, []); nb.get(a).push(b); } }
          if ([...nb.values()].every((l) => l.length === 2)) {
            const start = es[0].a, ids = [start]; let prev = null, cur = start;
            for (;;) { const [x, y] = nb.get(cur); const nx = x !== prev ? x : y; if (nx === start) break; if (ids.length > es.length) { ids.length = 0; break; } ids.push(nx); prev = cur; cur = nx; }
            if (ids.length === es.length) loop = ids.map(P);
          }
        }
      }
      if (!loop || loop.length < 3) return null;
      return { points: loop.map((p) => [p[0] * 1000, p[1] * 1000]) };
    };
    openVaseDialog({ root, t: mnt.t, units: model.units, formatLength, parseLength, say: print, solidsLib: mnt.solidsLib, pickOutline,
      cutTris: (M, keep, cutters) => PS.booleanTris(M, [keep], [cutters], 'subtract'),
      unionTris: (M, list) => PS.booleanTris(M, list, [], 'union'),
      placeParts: async (parts) => {
        let solids = 0;
        model.change(mnt.t('vase.undo'), (m) => {
          const d = m.context(host.path).def;
          for (const pt of parts) {
            const tris = pt.tris.map((tr) => tr.map((p) => [(p[0] + (pt.dx || 0)) / 1000, p[1] / 1000, (p[2] + (pt.dz || 0)) / 1000]));
            const r = PS.solidFromTris(m, tris, pt.name, { max: VS.GROUP_MAX_TRIS });
            let nd = r.def; if (nd) solids++;
            if (!nd) nd = m.newMeshDef(PS.meshFromTris(tris, { sharpDeg: 30 }), pt.name);
            m.place(d, nd.id, V3.translation([0, 0, 0]));
          }
          m.purge?.();
        });
        return { solid: solids === parts.length, n: parts.length };
      },
      done: (r) => { focusView(); if (r) { scheduleInfo(); view.invalidate(); print(mnt.t('vase.done', { n: r.n })); } } });
  }
  // ---- 0.14 MW.463: Picture frame… (picture-frame-solid.js, picture-frame-dialog.js) ----
  async function pictureFrameDialog(edit = false) {
    closeMenus(); tools.escape();
    const MC = await import('./picture-frame-mc.js');
    const env = { mnt, model, host, print, afterHistory, scheduleInfo, view, focusView, root };
    if (!edit) { MC.openPictureFrame(env); return; }
    const sel = host.sel;
    if (sel.length === 1 && sel[0].t === 'i') MC.editFrame(env, sel[0].id);
  }
  // ---- 0.13 MW.102: Grid bin and baseplate… (grid-bin-solid.js, grid-bin-dialog.js) ----
  mnt.editGridBin = (iid) => gridBinDialog(iid);   // MW.1705: the Edit bin… button of Entity info
  async function gridBinDialog(editId = null) {
    closeMenus(); tools.escape();
    const [{ openGridBinDialog }, PS, GS, V3, PP, T3] = await Promise.all([import('./grid-bin-dialog.js'), import('./print-solid.js'), import('./grid-bin-solid.js'), import('./vec.js'), import('./plate-pieces-mc.js'), import('./text3d.js')]);
    let M = null;
    try { print(mnt.t('gridbin.loading')); const L = await mnt.solidsLib(); M = await L.manifold(); } catch (e) { print(mnt.t('gridbin.err.lib', { error: e.message })); focusView(); return; }
    const was = () => { const i = editId && model.context(host.path).def.insts.get(editId); return i ? { inst: i, def: model.def(i.def) } : null; };
    if (editId && !was()?.def?.gridBin) { focusView(); return; }
    openGridBinDialog({ root, t: mnt.t, units: model.units, formatLength, parseLength, say: print, edit: editId ? structuredClone(was().def.gridBin) : null,
      cutTris: (keep, cutters) => PS.booleanTris(M, [keep], [cutters], 'subtract'),
      joinTris: (list) => PS.booleanTris(M, list, [], 'union'),
      letterTris: (text, height, weight) => {   // one line of the app's own letters, z 0 to 1, for a bin's label plate
        const cs = T3.textOutlines(M, text, { height, weight }), man = M.Manifold.extrude(cs, 1), g = man.getMesh(), out = [];
        const P = (i) => [0, 1, 2].map((k) => Math.round(g.vertProperties[i * g.numProp + k] * 1e5) / 1e5);
        for (let i = 0; i < g.triVerts.length; i += 3) out.push([P(g.triVerts[i]), P(g.triVerts[i + 1]), P(g.triVerts[i + 2])]);
        cs.delete?.(); man.delete?.();
        return out;
      },
      placeParts: async (parts, { perPlate = false, bed = null } = {}) => {
        let solids = 0, lay = null;
        if (perPlate) {   // 0.14 MW.474: One piece per plate: each piece square in the middle of a plate of its own (the stage's bed decides)
          const docData = window.ccDocData?.('print3d') || null;
          lay = PP.layout(model, parts.map((pt) => ({ tris: pt.tris })), { docData, fallback: [bed[0], bed[1], 250] });
          parts = parts.map((pt, i) => (lay.shift[i] ? { ...pt, dx: lay.shift[i][0], dy: lay.shift[i][1], dz: lay.shift[i][2] } : { ...pt, dx: (pt.dx || 0) + (lay.bed[0] + 60) * (lay.count + 1), dy: pt.dy || 0, dz: 0 }));
          PP.keep(docData, lay);
        }
        if (editId) {   // MW.1705: the same placement gets the new bin, one undo step
          const W = await import('./grid-bin-words.js');
          model.change(W.binWord('gridbin.edit.undo'), (m) => {
            const inst = m.context(host.path).def.insts.get(editId), pt = parts[0];
            if (!inst) return;
            const old = m.def(inst.def), tris = pt.tris.map((tr) => tr.map((p) => p.map((v) => v / 1000)));
            const r = PS.solidFromTris(m, tris, old.name, { max: GS.GROUP_MAX_TRIS });
            let nd = r.def; if (nd) solids++;
            if (!nd) nd = m.newMeshDef(PS.meshFromTris(tris, { sharpDeg: 30 }), old.name);
            nd.gridBin = structuredClone(pt.keepBin);
            inst.def = nd.id;
            m.purge?.();
          });
          return { solid: solids === 1, n: 1, lay: null, edited: true };
        }
        model.change(mnt.t('gridbin.undo'), (m) => {
          const d = m.context(host.path).def;
          for (const pt of parts) {
            const tris = pt.tris.map((tr) => tr.map((p) => [(p[0] + (pt.dx || 0)) / 1000, (p[1] + (pt.dy || 0)) / 1000, (p[2] + (pt.dz || 0)) / 1000]));
            const r = PS.solidFromTris(m, tris, pt.name, { max: GS.GROUP_MAX_TRIS });
            let nd = r.def; if (nd) solids++;
            if (!nd) nd = m.newMeshDef(PS.meshFromTris(tris, { sharpDeg: 30 }), pt.name);
            if (pt.label) nd.gridLabel = structuredClone(pt.label);   // a label plate keeps its text, to be changed later (grid-label-ui.js)
            if (pt.keepBin) nd.gridBin = structuredClone(pt.keepBin);   // MW.1705: a bin keeps its settings, to be changed later
            m.place(d, nd.id, V3.translation([0, 0, 0]));
          }
          m.purge?.();
        });
        return { solid: solids === parts.length, n: parts.length, lay };
      },
      done: (r) => {
        focusView();
        if (!r) return;
        scheduleInfo(); view.invalidate();
        if (r.edited) { import('./grid-bin-words.js').then((W) => print(W.binWord('gridbin.edit.done'))); return; }
        const L = r.lay, n1 = (v) => (Math.round(v * 10) / 10).toLocaleString(document.documentElement.lang || 'en'), msg = [mnt.t('gridbin.done', { n: r.n })];
        if (L) {   // 0.14 MW.474
          msg.push(mnt.t('ppp.done', { n: new Set(L.plan.plate.filter((x) => x !== null)).size, from: L.first + 1, w: n1(L.bed[0]), d: n1(L.bed[1]), own: mnt.t('ppp.bed.' + L.from) }));
          if (L.from === 'own') msg.push(mnt.t('ppp.nostage'));
          if (L.oversize.length) msg.push(mnt.t('ppp.oversize', { list: L.oversize.map((i) => i + 1).join(', ') }));
          if (L.over.length) msg.push(mnt.t('ppp.over', { n: L.over.length }));
        }
        print(msg.join(' '));
        if (L) setTimeout(() => print(msg.join(' ')), 400);   // the first-model hint rewrites the line after a change: say it again
      } });
  }
  // ---- 0.16 MW.1532: Tool tray… (tool-tray-mc.js) ----
  async function toolTrayDialog() {
    closeMenus(); tools.escape();
    (await import('./tool-tray-mc.js')).openToolTray({ mnt, model, host, print, afterHistory, scheduleInfo, view, focusView, root });
  }
  // ---- 3D text (0.4 M11): a dialog, then the text as a component that lies on the face you click ----
  let textLast = { text: '', height: null, depth: 0 };
  function text3dDialog() {
    const u = model.units;
    const field = (id, label, inp) => [el('label', { for: id }, label), inp];
    const txt = el('textarea', { id: 'mc-t3-text', className: 'mc-input', rows: 3, maxLength: 400, spellcheck: false }, textLast.text);
    const h = el('input', { type: 'text', id: 'mc-t3-h', className: 'mc-input', value: formatLength(textLast.height ?? mnt.modelFormat?.textHeight ?? (u === 'ft-in' || u === 'in' ? 0.3048 : 0.3), u), autocomplete: 'off', dataset: { comma: '' } });
    const dpt = el('input', { type: 'text', id: 'mc-t3-d', className: 'mc-input', value: formatLength(textLast.depth, u), autocomplete: 'off', dataset: { comma: '' } });
    const err = el('p', { className: 'mc-note', role: 'alert' });
    const form = el('form', { method: 'dialog' },
      el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-t3-h2' }, mnt.t('app.text3d.h'))),
      el('div', { className: 'mc-dialog-text mc-props' }, ...field('mc-t3-text', mnt.t('app.text3d.text'), txt), ...field('mc-t3-h', mnt.t('app.text3d.height'), h), ...field('mc-t3-d', mnt.t('app.text3d.depth'), dpt)),
      el('p', { className: 'mc-note' }, mnt.t('app.text3d.note')), err,
      el('div', { className: 'mc-dialog-foot' },
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, mnt.t('app.btn.cancel')),
        el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok' }, mnt.t('app.text3d.place'))));
    const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-t3-h2' }, form);
    let go = null;
    form.addEventListener('submit', (e) => {
      const text = txt.value.replace(/\s+$/, ''), H = parseLength(h.value, u), D = dpt.value.trim() === '' ? 0 : parseLength(dpt.value, u);
      if (!text.trim()) { e.preventDefault(); err.textContent = mnt.t('app.text3d.empty'); txt.focus(); return; }
      if (!(H > 0)) { e.preventDefault(); err.textContent = mnt.t('app.text3d.badh'); h.focus(); return; }
      if (D === null || !(D >= 0)) { e.preventDefault(); err.textContent = mnt.t('app.text3d.badd'); dpt.focus(); return; }
      go = { text, height: H, depth: D };
    });
    dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
    dlg.addEventListener('close', () => { dlg.remove(); focusView(); if (go) placeText(go); });
    root.append(dlg);
    dlg.showModal();
    txt.focus();
  }
  async function placeText(o) {
    textLast = o;
    let M, T3;
    try { print(mnt.t('app.text3d.loading')); [T3, M] = await Promise.all([import('./text3d.js'), mnt.solidsLib().then((L) => L.manifold())]); }
    catch { print(mnt.t('app.solid.noload')); return; }
    let defId;
    try { defId = model.change(mnt.t('app.undo.text3d'), (m) => T3.textDef(M, m, o.text, { height: o.height, depth: o.depth }).id, []); }
    catch (err) { print(err.message); return; }
    afterHistory();
    setTool('place', { defId, align: true, hint: () => mnt.t('app.text3d.where') });
    print(mnt.t('app.text3d.where'));
  }

  return { problemList, renderInfo, askText, printView, placeStarter, terrainFromSelection, terrainGridDialog, storeysDialog, scaleByDialog, scaleEachDialog, scatterCopiesDialog, gameSetDialog, wrapDialog, woodJointDialog, moldDialog, punchDialog, sweptSolidDialog, channelDialog, supportRibDialog, flexiLinksDialog, blockBuildDialog, pictureSolidDialog, vaseDialog, pictureFrameDialog, gridBinDialog, toolTrayDialog, text3dDialog };
}
