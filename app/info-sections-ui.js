/* SPDX-License-Identifier: Apache-2.0 */
/**
 * info-sections-ui.js: info-ui.js's 10 bindings for this topic, moved out of mountInfo() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountInfoSections(ctx) is called once by mountInfo(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables mountInfo() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { thousandsWords } from './typed-number.js';
import { exactDef } from './curves/round.js';
import { gridLabelRow } from './grid-label-ui.js';
import { binWord } from './grid-bin-words.js';
import { setZone } from './scale-zones.js';
import { isMaterialPaint, hiddenCount, setCurveRadius, faceArea, reverseFaces, solidInfo, isStacked, solidProblems } from './model.js';
import { material } from './render/materials.js';
import { formatLength, formatArea, formatVolume, parseLength } from './units.js';
import { el } from './ui-util.js';
import { pivotRows } from './pivot-ui.js';   // MW.1014
import { dist, dot, add, mul } from './vec.js';
import { canModify } from './group-mods.js';
import { standsPanel, markFaceButton } from './stands-on-ui.js';   // 0.14 MW.518
import { drawingPanel } from './drawing-data-ui.js';   // 0.14 MW.389
import { ifcPanel } from './ifc-data-ui.js';   // 0.16: elements opened from IFC
import { modPanel } from './mesh/mod-panel.js';
import { isScad } from './component-made.js';   // MW.1101: a .scad component's fields (component-scad-mc.js) load when one is first shown
import { busy } from './app-busy.js';
import { inputsBox } from './component-kinds-mc.js';   // MW.593: the inputs of a component an add-on's kind built
import { angleLayout, formatDeg } from './infer.js';
import { placementStyleRow, sectionStylesBox } from './section-styles-ui.js';   // 0.14 MW.487
import { sectionHatchBox } from './section-hatch-ui.js';   // 0.15 MW.417
import { buildUpBox } from './section-layers-ui.js';   // 0.16 MW.1442
import { PIN_AXES, pinsOf, togglePin } from './pinned-sizes.js';   // 0.14 MW.466

let scadUi = null, scadLoading = null;
/** The fields of a .scad component: at once when the code is in, else after it (the panel is drawn again). */
function scadFields(model, d, env, title) {
  if (scadUi) return scadUi.scadBox(model, d, env);
  scadLoading ??= busy({ title, stop: false, sound: false }, () => import('./component-scad-mc.js'))
    .then((m) => { scadUi = m; env.scheduleInfo(); }, (e) => { scadLoading = null; env.print(e.message); });
  return [];
}

/** Does this object wear a material with an inside while it has a hole (the renderer then draws it as without one)? */
function openWithInside(d, paint) {
  const has = (p) => isMaterialPaint(p) && !!material(p.slice(4))?.inside;
  let any = has(paint);
  if (d.mesh) { const R = d.rendered; for (let f = 0; !any && f < R.nf; f++) any = !R.faceDead(f) && has(R.facePaint(f)); }
  else any = any || [...d.faces.values()].some((f) => has(f.color));
  if (!any) return false;
  if (d.mesh) return !d.rendered.info().closed;
  const p = solidProblems(d);
  return !!(p.holes.length || p.extra.length);
}

export function mountInfoSections(ctx) {
  const { setInfoTitle, model, unhideEverything, host, tools, syncTool, ui, divideAsk, curveObjectFrom, scheduleInfo, meshInfo, explodeSel, groupModCtx, convertToMesh, cam, eraseSelection, syncSectionMenu, afterHistory, print, makeGroup, solidCheck, softenRow, tagPicker, partRules, stretchDialog, attrsBox, mnt, root, view, focusView } = ctx;

  // ---- the Info panel, one section per selection kind (PERF.78, perf-finish-11 r2: was one 200-line if / else-if chain in renderInfo;
  // each body below is that branch unchanged). P = the panel renderInfo builds: units, the open definition, the selection, the rows and buttons. ----
  /** Nothing selected: the whole model. */
  function infoModel(P) {
    const { u, row, btn, notes } = P;
    setInfoTitle(mnt.t('app.info.model'));
    // 0.16 MW.1340: the document's user text (from a .3dm file), when the model has some
    if (model.docUserText.length) textBox(notes, model.docUserText, (label, next) => { model.change(mnt.t(label), (m) => m.setDocUserText(next), []); scheduleInfo(); }, { data: { docText: '' }, title: 'ccdm.app.doc.title', none: 'ccdm.app.ut.none', note: 'ccdm.app.doc.note' });
    let faces = 0, edges = 0;
    model.walk((d) => { faces += d.faces.size; edges += [...d.edges.values()].filter((e) => !e.soft).length; });
    const counts = model.instanceCounts();
    row(mnt.t('app.info.faces'), String(faces));
    row(mnt.t('app.info.edges'), String(edges));
    row(mnt.t('app.info.groups'), String([...model.defs.values()].filter((d) => d.kind === 'group').length));
    row(mnt.t('app.info.components'), mnt.t('app.info.components.n', { n: [...model.defs.values()].filter((d) => d.kind === 'component').length, placed: [...model.defs.values()].filter((d) => d.kind === 'component').reduce((n, d) => n + (counts.get(d.id) || 0), 0) }));
    row(mnt.t('app.info.guides'), String(model.guides.size));
    if (model.dims.size) row(mnt.t('app.info.dims'), String(model.dims.size));
    const nh = hiddenCount(model);
    if (nh) { row(mnt.t('app.info.hidden'), String(nh)); btn(mnt.t('ui.editmenu.unhide_all'), unhideEverything); }
    const bb = model.bbox();
    if (bb) row(mnt.t('app.info.size'), [0, 1, 2].map((k) => formatLength(bb.max[k] - bb.min[k], u)).join(' × '));
    if (model.guides.size) btn(mnt.t('app.info.del_guides'), () => { model.change(mnt.t('app.undo.del_guides'), (m) => { m.guides = new Map(); }, []); host.setSel([]); });
    if (model.dims.size) btn(mnt.t('app.info.del_dims'), () => { model.change(mnt.t('app.undo.del_dims'), (m) => { m.dims = new Map(); }, []); host.setSel([]); });
  }
  /** One whole arc, circle, polygon or curve (0.4 M3). */
  function infoCurve(P, cid, ci) {
    const { u, def, row, btn, lenBox, notes } = P;
    setInfoTitle(mnt.t('app.info.curve.' + (['arc', 'circle', 'polygon'].includes(ci.kind) ? ci.kind : 'curve')));
    const round = ci.round && ci.kind !== 'curve';   // 0.14 MW.237: four welded corners lie on a circle too; a curve has no radius to set
    if (round && ci.flat) lenBox(mnt.t('app.info.radius'), 'mc-radius', ci.radius, (L) => model.change(mnt.t('app.info.radius'), (m) => setCurveRadius(m.context(host.path).def, cid, L), [model.context(host.path).def.id]));
    else if (round) row(mnt.t('app.info.radius'), formatLength(ci.radius, u));
    row(ci.kind === 'polygon' ? mnt.t('app.info.sides') : mnt.t('app.info.segments'), String(ci.segs));
    if (ci.kind === 'arc' && ci.round) row(mnt.t('app.info.angle'), (Math.round((ci.sweep * 180) / Math.PI * 100) / 100) + '°');
    row(mnt.t('app.info.length'), formatLength(ci.length, u));
    if (ci.kind === 'curve' && def.splines.has(cid)) { row(mnt.t('app.info.points'), String(def.splines.get(cid).pts.length)); btn(mnt.t('app.info.edit_points'), () => { tools.set('curve', { edit: cid }); syncTool(); ui.over.focus({ preventScroll: true }); }); }
    if (round && !ci.flat) notes.push(el('p', { className: 'mc-note' }, mnt.t('app.info.radius.fixed')));
    btn(mnt.t('app.info.divide'), divideAsk);   // 0.7 MC-DIVIDE
    btn(mnt.t('app.info.curve.object'), () => curveObjectFrom(cid, ci));   // 0.7 MD.6
  }
  /** One face. */
  function infoFace(P) {
    const { u, def, sel, row, btn } = P;
    const f = def.faces.get(sel[0].id);
    setInfoTitle(mnt.t('app.info.face'));
    if (f) { row(mnt.t('app.info.area'), formatArea(faceArea(def, f), u)); row(mnt.t('app.info.holes'), String(f.loops.length - 1)); row(mnt.t('app.info.color'), mnt.colorLabel(f.color)); }
    btn(mnt.t('app.info.reverse'), () => { model.change(mnt.t('app.info.reverse'), (m) => reverseFaces(m.context(host.path).def, [sel[0].id]), [model.context(host.path).def.id]); });
    const mark = host.path.length ? markFaceButton({ model, host, mnt, scheduleInfo, print }, sel[0].id) : null;   // 0.16: openings.js
    if (mark) btn(mark.label, mark.run);
  }
  /** One edge. */
  function infoEdge(P) {
    const { def, sel, btn, lenBox, notes } = P;
    const e = def.edges.get(sel[0].id);
    setInfoTitle(mnt.t('app.info.edge'));
    if (e) lenBox(mnt.t('app.info.length'), 'mc-edgelen', dist(def.verts.get(e.a), def.verts.get(e.b)), (L) => model.change(mnt.t('app.undo.edge_length'), (m) => m.setEdgeLength(host.path, sel[0].id, L), [model.context(host.path).def.id]));
    if (e) notes.push(el('p', { className: 'mc-note' }, mnt.t('app.info.edge.note')));
    if (e) btn(mnt.t('app.info.divide'), divideAsk);   // 0.7 MC-DIVIDE
  }
  /** 0.14 MW.415: the user text of one placement (kept from a .3dm file): edit a value or key, add, remove; one undo step each. */
  function userTextBox(notes, iid, inst) {
    const commit = (label, next) => { model.change(mnt.t(label), (m) => m.setUserText(m.context(host.path).def, iid, next), [model.context(host.path).def.id]); scheduleInfo(); };
    textBox(notes, inst.userText || [], commit, { data: { userText: '' }, title: 'ccdm.app.ut.title', none: 'ccdm.app.ut.none', note: 'ccdm.app.ut.note3' });
  }
  /** The key and value rows of one user text list (a placement's, or the document's: 0.16 MW.1340). */
  function textBox(notes, list, commit, w) {
    const box = el('div', { className: 'mc-usertext', dataset: w.data }, el('h4', {}, mnt.t(w.title)));
    const clash = (key, except) => list.some((x, n) => n !== except && x.key === key);
    list.forEach((e, n) => {
      const k = el('input', { type: 'text', className: 'mc-input', value: e.key, maxLength: 200, dataset: { utKey: String(n) }, 'aria-label': mnt.t('ccdm.app.ut.key') });
      const v = el('input', { type: 'text', className: 'mc-input', value: e.value, maxLength: 4000, dataset: { utValue: String(n) }, 'aria-label': mnt.t('ccdm.app.ut.value') });
      const edit = () => {
        const key = k.value.trim(), value = v.value.trim();
        if (!key) { print(mnt.t('ccdm.app.ut.empty')); k.value = e.key; return; }
        if (clash(key, n)) { print(mnt.t('ccdm.app.ut.dup')); k.value = e.key; return; }
        if (key === e.key && value === e.value) return;
        commit('ccdm.app.ut.undo_edit', list.map((x, q) => (q === n ? { ...x, key, value } : x)));
      };
      k.addEventListener('change', edit); v.addEventListener('change', edit);
      const rm = el('button', { type: 'button', className: 'mc-linkbtn', dataset: { utRemove: String(n) }, onclick: () => commit('ccdm.app.ut.undo_remove', list.filter((_, q) => q !== n)) }, mnt.t('ccdm.app.ut.remove'));
      box.append(el('div', { className: 'mc-inline' }, k, ' ', v, ' ', rm));
    });
    if (!list.length) box.append(el('p', { className: 'mc-note' }, mnt.t(w.none)));
    const nk = el('input', { type: 'text', className: 'mc-input', maxLength: 200, placeholder: mnt.t('ccdm.app.ut.new_key'), dataset: { utNewKey: '' }, 'aria-label': mnt.t('ccdm.app.ut.new_key') });
    const nv = el('input', { type: 'text', className: 'mc-input', maxLength: 4000, placeholder: mnt.t('ccdm.app.ut.value'), dataset: { utNewValue: '' }, 'aria-label': mnt.t('ccdm.app.ut.value') });
    const add = el('button', { type: 'button', className: 'mc-linkbtn', dataset: { utAdd: '' }, onclick: () => {
      const key = nk.value.trim();
      if (!key) { print(mnt.t('ccdm.app.ut.empty')); return; }
      if (clash(key, -1)) { print(mnt.t('ccdm.app.ut.dup')); return; }
      commit('ccdm.app.ut.undo_add', [...list, { key, value: nv.value.trim() }]);
    } }, mnt.t('ccdm.app.ut.add'));
    box.append(el('div', { className: 'mc-inline' }, nk, ' ', nv, ' ', add), el('p', { className: 'mc-note' }, mnt.t(w.note)));
    notes.push(box);
  }
  /** 0.14 MW.466: the pin beside a size (pressed = this size stays drawn in the view); it joins the value cell just added to the rows. */
  function pinButton(props, iid, q) {
    const axis = PIN_AXES[q], inst = model.context(host.path)?.def.insts.get(iid);
    if (!inst) return;
    const on = pinsOf(inst).includes(axis), v = props.lastElementChild;
    const btn = el('button', { type: 'button', className: 'mc-icon btn-icon-cc mc-pin', tabIndex: -1, dataset: { pin: axis }, title: mnt.t(on ? 'app.pin.unpin' : 'app.pin.pin'), 'aria-label': mnt.t(on ? 'app.pin.unpin' : 'app.pin.pin'), onclick: () => {
      const defId = model.context(host.path).def.id;
      model.change(mnt.t(on ? 'app.undo.unpin_size' : 'app.undo.pin_size'), (m) => { const i = m.context(host.path).def.insts.get(iid); if (i) togglePin(i, axis); }, [defId]);
      afterHistory();
    } }, el('i', { className: 'bi ' + (on ? 'bi-pin-angle-fill' : 'bi-pin-angle'), 'aria-hidden': 'true' }));
    btn.setAttribute('aria-pressed', String(on));
    const wrap = el('span', { className: 'mc-pinwrap' });
    v.replaceWith(wrap); wrap.append(v, btn);
  }
  /** One group, component or mesh placement. */
  function infoPlacement(P) {
    const { u, def, sel, props, row, btn, lenBox, notes } = P;
    const inst = def.insts.get(sel[0].id), d = inst && model.def(inst.def);
    if (d) {
      const counts = model.instanceCounts();
      setInfoTitle(d.mesh ? mnt.t('app.info.mesh') : d.kind === 'component' ? mnt.t('app.info.component') : mnt.t('app.info.group'));
      // a part inside an open component: how it follows when the component is stretched (0.4 M26)
      if (host.path.length && def.kind === 'component') partRules(props, def, sel[0].id);
      row(mnt.t('app.info.color'), mnt.colorLabel(inst.color));
      tagPicker(props, [inst]);
      // a protected zone keeps its size when the object it reaches is scaled (scale-zones.js)
      if (d && !d.mesh) {
        const zb = el('input', { type: 'checkbox', id: 'mc-zone', checked: !!inst.zone });
        zb.addEventListener('change', () => { model.change(mnt.t(zb.checked ? 'app.undo.zone_on' : 'app.undo.zone_off'), (m) => setZone(m.context(host.path).def, [sel[0].id], zb.checked), [model.context(host.path).def.id]); scheduleInfo(); });
        props.append(el('span', { className: 'k' }, mnt.t('app.info.zone')), el('label', { className: 'mc-check' }, zb, ' ' + mnt.t('app.info.zone.check')));
        if (inst.zone) notes.push(el('p', { className: 'mc-note' }, mnt.t('app.info.zone.note')));
      }
      placementStyleRow(props, { model, host, mnt, afterHistory, scheduleInfo }, def, [sel[0].id]);   // 0.14 MW.487
      props.append(el('label', { for: 'mc-defname' }, mnt.t('app.info.name')));
      const inp = el('input', { type: 'text', id: 'mc-defname', className: 'mc-input', value: d.name, maxLength: 120 });
      inp.addEventListener('change', () => { const v = inp.value.trim().slice(0, 120); if (v && v !== d.name) model.change(mnt.t('app.scene.rename'), (m) => { m.def(d.id).name = v; }, [d.id]); scheduleInfo(); });
      props.append(inp);
      if (d.gridLabel) gridLabelRow(props, { mnt, model, host, d, iid: sel[0].id, print, afterHistory, scheduleInfo });   // a Grid bin label plate's own text
      if (d.gridBin) {   // MW.1705: a placed Grid bin opens in its window again
        const eb = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gridBinEdit: '' }, onclick: () => mnt.editGridBin(sel[0].id) }, binWord('gridbin.edit.btn'));
        props.append(el('span', { className: 'k' }, binWord('gridbin.edit.row')), el('span', {}, eb));
      }
      if (d.kind === 'component' || (d.mesh && (counts.get(d.id) || 0) > 1)) row(mnt.t('app.info.placed'), mnt.t('app.info.placed.n', { n: counts.get(d.id) || 0 }));
      const made = (isStacked(d) ? model.def(d.mods.src) : d)?.made;   // MW.593: also through a modifier stack on it
      // 0.16 MW.1532: a Tool tray's card (loaded when one is first shown)
      if (made?.kind === 'tooltray' && !isStacked(d)) {
        const slot = el('div', {});
        import('./tool-tray-mc.js').then((TT) => slot.append(TT.trayCard({ mnt, model, host, print, afterHistory, scheduleInfo, view, focusView, root }, d, sel[0].id)), (e) => print(e.message));
        notes.push(slot);
      } else if (made?.kind === 'pictureframe') {
        if (!isStacked(d)) {
          const slot = el('div', {});
          import('./picture-frame-mc.js').then((PF) => slot.append(PF.frameCard({ mnt, model, host, print, afterHistory, scheduleInfo, view, focusView, root }, d, sel[0].id)), (e) => print(e.message));
          notes.push(slot);
        }
      } else if (made && made.kind !== 'tooltray') { const md = isStacked(d) ? model.def(d.mods.src) : d; notes.push(...(isScad(made) ? scadFields(model, md, { print, afterHistory, scheduleInfo }, mnt.t('app.scad.kind')) : inputsBox(model, host, md, inst))); }
      // a material with an inside (shading/inside.js) needs a closed body
      if (openWithInside(d, inst.color)) notes.push(el('p', { className: 'mc-note', dataset: { insideOpen: '' } }, mnt.t('app.info.inside_open')));
      // owner 2026-12-12: Material scale: how large the pattern of a material is drawn on this object (100% = the material's own size)
      const scaleRow = (d) => {
        const cur = Math.round((d.texScale || 1) * 10000) / 100;
        props.append(el('label', { for: 'mc-texscale' }, mnt.t('app.info.matscale')));
        const ms = el('input', { type: 'text', id: 'mc-texscale', className: 'mc-input', value: cur + '%', spellcheck: false, autocomplete: 'off', title: mnt.t('app.info.matscale.title'), dataset: { comma: '' } });   // MW.1746: data-comma reads 2,5
        ms.addEventListener('focus', () => { if (host.selectSizeOnEntry?.() !== false) setTimeout(() => { if (document.activeElement === ms) ms.select(); }, 0); });
        ms.addEventListener('change', () => {
          const v = thousandsWords(ms.value) ? NaN : parseFloat(ms.value.replace(',', '.').replace('%', ''));
          if (!(v >= 1 && v <= 100000)) { print(thousandsWords(ms.value) || mnt.t('app.info.matscale.bad')); ms.value = cur + '%'; return; }
          model.change(mnt.t('app.undo.matscale'), (m) => { const dd = m.def(d.id); if (v === 100) delete dd.texScale; else dd.texScale = v / 100; }, [d.id]);
          afterHistory(); scheduleInfo();
        });
        props.append(ms);
      };
      // MW.1787: a mesh takes it too (a block painted with a wood, turned into Relief)
      if (d.mesh && (isMaterialPaint(inst.color) || d.mesh.paints.some((p) => isMaterialPaint(p)))) scaleRow(d);
      if (d.mesh) { meshInfo(d, inst, sel[0].id, counts, { row, btn, notes, u, lenBox }); userTextBox(notes, sel[0].id, inst); const ip = ifcPanel({ mnt }, inst); if (ip) notes.push(ip); }   // 0.16: an element that is one shape (a wall) shows its IFC data too
      else {
      const s = solidInfo(d);
      row(mnt.t('app.info.solid'), s.closed && !d.insts.size ? mnt.t('app.yes') : mnt.t('app.no'));
      if (s.closed && !d.insts.size) {
        const k = Math.cbrt(Math.abs(inst.m[0] * (inst.m[5] * inst.m[10] - inst.m[9] * inst.m[6]) - inst.m[4] * (inst.m[1] * inst.m[10] - inst.m[9] * inst.m[2]) + inst.m[8] * (inst.m[1] * inst.m[6] - inst.m[5] * inst.m[2])));
        const exact = exactDef(d);
        row(mnt.t(exact ? 'app.info.volume.curve' : 'app.info.volume'), formatVolume((exact ? exact.volume : s.volume) * k * k * k, u));
      }
      const bb = model.bbox(d);
      // the size as placed: the definition's own size times this placement's scale along each of its axes
      const sc = [0, 1, 2].map((q) => Math.hypot(inst.m[q * 4], inst.m[q * 4 + 1], inst.m[q * 4 + 2]));
      if (bb) [mnt.t('app.info.width'), mnt.t('app.info.depth'), mnt.t('app.info.height')].forEach((lb, q) => {
        const own = bb.max[q] - bb.min[q], placed = own * sc[q];
        if (isStacked(d) || (d.made && d.made.kind !== 'pictureframe')) row(lb, formatLength(placed, u));   // 0.8 GH.2: the stack decides the size (change a factor); MW.593: so do a built component's inputs
        else if (placed > 1e-6) lenBox(lb, 'mc-size' + q, placed, (L) => model.change(mnt.t(d.kind === 'component' ? 'app.undo.resize_component' : 'app.undo.resize_group'), (m) => m.setDefSize(d.id, q, L / sc[q]), [d.id]));
        else row(lb, formatLength(0, u));
        pinButton(props, sel[0].id, q);
      });
      // MW.1014: Pivot, Position and Turn by (meshes have none)
      pivotRows({ model, host, mnt, print, afterHistory, ui }, { props, notes, iid: sel[0].id, d, u });
      if (isMaterialPaint(inst.color) || [...d.faces.values()].some((f) => isMaterialPaint(f.color))) scaleRow(d);
      const stacked = isStacked(d);   // 0.8 GH.2
      // 0.14 MW.212: what each array makes, with a link to its box under Modifiers (the one place it is changed)
      if (stacked) d.mods.ops.forEach((op, i) => {
        if (op.type !== 'array' || !op.on) return;
        const p = op.params;
        const words = p.mode === 'radial'
          ? mnt.t(p.fill === false ? 'app.gmod.sum.step' : 'app.gmod.sum.fill', { n: p.count, angle: +p.angle.toPrecision(10), axis: mnt.t('app.mod.o.' + p.axis) })
          : mnt.t('app.gmod.sum.row', { n: p.count });
        props.append(el('span', { className: 'k' }, mnt.t('app.mod.type.array')), el('span', { className: 'v' }, el('button', { type: 'button', className: 'mc-linkbtn', dataset: { arraySum: String(i) }, onclick: (e) => {
          const box = e.currentTarget.closest('[data-panel], aside, body').querySelector('#mc-mod-' + i + '-count');
          box?.scrollIntoView({ block: 'center' }); box?.focus();
        } }, words)));
      });
      if (!stacked && !(s.closed && !d.insts.size)) solidCheck(d, sel[0].id, notes);
      if (!stacked) softenRow(props, () => ({ defId: d.id, eids: [...d.edges.keys()] }));
      // 0.4 M26: a component made of parts stretches its parts by their rules, for this copy only
      if (!stacked && d.kind === 'component' && (d.insts.size || d.dyn)) btn(mnt.t('app.dyn.stretch'), () => stretchDialog(sel[0].id));
      // 0.16: attributes and formulas; the values of this copy
      if (!stacked && d.kind === 'component' && (d.insts.size || d.dyn)) {
        if (((d.dyn && model.def(d.dyn.src)) || d).attrs) btn(mnt.t('app.attrs.options'), () => attrsBox('optionsDialog', sel[0].id));
        btn(mnt.t('app.attrs.edit'), () => attrsBox('attrsDialog', sel[0].id));
      }
      if (d.dyn) notes.push(el('p', { className: 'mc-note' }, mnt.t(model.def(d.dyn.src)?.attrs ? 'app.attrs.is' : 'app.dyn.is', { name: model.def(d.dyn.src)?.name || '' })));
      if (!stacked) { btn(mnt.t('app.info.edit'), () => host.openContext([...host.path, sel[0].id])); btn(mnt.t('app.info.explode'), explodeSel); }
      if (stacked || canModify(d)) notes.push(modPanel(groupModCtx(d.id, sel[0].id)));   // 0.8 GH.2
      if (!stacked) { const bb2 = buildUpBox({ model, host, mnt, tools, syncTool, afterHistory, scheduleInfo, print }, d, inst, sel[0].id); if (bb2) notes.push(bb2); }   // 0.16 MW.1442: layers inside the solid
      userTextBox(notes, sel[0].id, inst);   // 0.15 FX.1104: after the modifier stack (it was above it and pushed the stack below the fold)
      { const ip = ifcPanel({ mnt }, inst); if (ip) notes.push(ip); }   // 0.16: class, type, materials and properties of an element opened from IFC
      { const dp = drawingPanel({ mnt }, d); if (dp) notes.push(dp); }   // 0.14 MW.389: layer, block, attributes, handle of an imported drawing
      if (d.kind === 'component' && !d.mesh) notes.push(standsPanel({ model, host, mnt, scheduleInfo, print, afterHistory }, d, sel[0].id));   // 0.14 MW.518
      if (d.kind === 'component' && (counts.get(d.id) || 0) > 1) btn(mnt.t('app.info.make_unique'), () => { model.change(mnt.t('app.info.make_unique'), (m) => m.makeUnique(m.context(host.path).def, sel[0].id), [model.context(host.path).def.id]); scheduleInfo(); });
      if (d.kind === 'group' && !stacked) btn(mnt.t('app.undo.make_component'), () => { model.change(mnt.t('app.undo.make_component'), (m) => { const dd = m.def(d.id); dd.kind = 'component'; dd.name = m.uniqueName(mnt.t('app.info.component')); }, [d.id]); scheduleInfo(); });
      if (!stacked) btn(mnt.t('app.info.mesh.convert'), () => convertToMesh(sel[0].id));
      }
    }
  }
  /** One dimension. */
  function infoDim(P) {
    const { u, sel, props, row, btn, lenBox, notes } = P;
    const dm = model.dims.get(sel[0].id), id = sel[0].id;
    setInfoTitle(mnt.t({ rad: 'app.info.dim.rad', dia: 'app.info.dim.dia', ang: 'app.info.dim.ang' }[dm?.kind] || 'app.info.dim'));
    if (dm?.kind === 'lead') {
      // 0.14 MW.416: Leader text: its words and the end mark; each change is one undo step
      setInfoTitle(mnt.t('app.info.leader'));
      props.append(el('label', { for: 'mc-leadtext' }, mnt.t('app.info.leader.text')));
      const ti = el('input', { type: 'text', id: 'mc-leadtext', className: 'mc-input', value: dm.text || '', maxLength: 200, spellcheck: false, autocomplete: 'off' });
      ti.addEventListener('change', () => { const v = ti.value.trim(); if (!v) { ti.value = dm.text || ''; return; } model.change(mnt.t('app.undo.leader_text'), (m) => { m.dims.get(id).text = v; }, []); scheduleInfo(); });
      props.append(ti);
      props.append(el('label', { for: 'mc-leadend' }, mnt.t('app.info.leader.end')));
      const es = el('select', { id: 'mc-leadend', className: 'mc-select' }, ...['arrow', 'dot', 'none'].map((k) => el('option', { value: k }, mnt.t('app.info.leader.end.' + k))));
      es.value = dm.end;
      es.addEventListener('change', () => { model.change(mnt.t('app.undo.leader_end_mark'), (m) => { m.dims.get(id).end = es.value; }, []); scheduleInfo(); });
      props.append(es);
      notes.push(el('p', { className: 'mc-note' }, mnt.t('app.info.leader.note')));
    } else if (dm && (dm.kind === 'rad' || dm.kind === 'dia')) {
      // 0.4 M5: a radius or diameter; retyping it gives the curve a new size about its centre
      const g = model.radialAt(dm.c), dia = dm.kind === 'dia';
      if (g?.live && g.flat) lenBox(mnt.t(dia ? 'app.info.diameter' : 'app.info.radius'), 'mc-dimlen', dia ? 2 * g.r : g.r, (L) => model.change(mnt.t('app.undo.dim_length'), (m) => m.setDimLength(id, L), model.dimScope(id)));
      else if (g) row(mnt.t(dia ? 'app.info.diameter' : 'app.info.radius'), formatLength(dia ? 2 * g.r : g.r, u));
      props.append(el('label', { for: 'mc-dimkind' }, mnt.t('app.info.dim.show')));
      const ks = el('select', { id: 'mc-dimkind', className: 'mc-select' }, el('option', { value: 'rad' }, mnt.t('app.info.radius')), el('option', { value: 'dia' }, mnt.t('app.info.diameter')));
      ks.value = dm.kind;
      ks.addEventListener('change', () => { model.change(mnt.t('app.undo.dim_kind'), (m) => { m.dims.get(id).kind = ks.value; }, []); scheduleInfo(); });
      props.append(ks);
      notes.push(el('p', { className: 'mc-note' }, mnt.t(!g?.live ? 'app.info.dim.rad_gone' : g.flat ? 'app.info.dim.rad_note' : 'app.info.dim.rad_fixed')));
    } else if (dm?.kind === 'ang') {
      const l = angleLayout(model.dimEnds(dm), dm.off, cam);
      row(mnt.t('app.info.angle'), mnt.t('m3d.dim.angle', { deg: formatDeg((l.L * 180) / Math.PI) }));
      notes.push(el('p', { className: 'mc-note' }, mnt.t('m3d.model.dim_angle_only')));
    } else if (dm) {
      const [pa, pb] = model.dimEnds(dm), attached = !!(dm.a.path && dm.b.path);
      lenBox(mnt.t('app.info.length'), 'mc-dimlen', dist(pa, pb), (L) => model.change(mnt.t('app.undo.dim_length'), (m) => m.setDimLength(id, L), model.dimScope(id)));
      props.append(el('label', { for: 'mc-dimmove' }, mnt.t('app.info.dim.moves')));
      const mv = el('select', { id: 'mc-dimmove', className: 'mc-select' },
        el('option', { value: 'b' }, mnt.t('app.info.dim.b')), el('option', { value: 'a' }, mnt.t('app.info.dim.a')), el('option', { value: 'both' }, mnt.t('app.info.dim.both')));
      mv.value = dm.move;
      mv.addEventListener('change', () => { model.change(mnt.t('app.undo.dim_end'), (m) => { m.dims.get(id).move = mv.value; }, []); scheduleInfo(); });
      props.append(mv);
      notes.push(el('p', { className: 'mc-note' }, attached
        ? mnt.t('app.info.dim.note')
        : mnt.t('app.info.dim.free')));
    }
    btn(mnt.t('app.info.delete'), eraseSelection);
  }
  /** One section plane. */
  function infoSection(P) {
    const { u, sel, props, btn, notes } = P;
    // a section plane (0.4 M7): active or not, its name, where it sits along its arrows, reverse, delete
    const id = sel[0].id, sp = model.sections.get(id);
    setInfoTitle(mnt.t('app.info.section'));
    if (sp) {
      props.append(el('label', { for: 'mc-secname' }, mnt.t('app.info.name')));
      const nm = el('input', { type: 'text', id: 'mc-secname', className: 'mc-input', value: sp.name, maxLength: 80 });
      nm.addEventListener('change', () => { const v = nm.value.trim().slice(0, 80); if (v && v !== sp.name) model.change(mnt.t('app.scene.rename'), (m) => { m.sections.get(id).name = v; }, []); scheduleInfo(); });
      props.append(nm);
      props.append(el('span', { className: 'k' }, mnt.t('app.info.section.cut')));
      const act = el('input', { type: 'checkbox', id: 'mc-secact', checked: model.activeSection === id });
      act.addEventListener('change', () => { model.change(mnt.t('app.undo.sec_active'), (m) => { m.activeSection = act.checked ? id : null; if (act.checked) m.sectionView.cuts = true; }, []); syncSectionMenu(); afterHistory(); });
      props.append(el('label', { className: 'mc-check' }, act, ' ' + mnt.t('app.info.section.active')));
      // its place along the arrows, from the model's origin: retype to slide it through the model
      const at = dot(sp.p, sp.n);
      props.append(el('label', { for: 'mc-secat' }, mnt.t('app.info.section.at')));
      const inp = el('input', { type: 'text', id: 'mc-secat', className: 'mc-input', value: formatLength(at, u), spellcheck: false, autocomplete: 'off', dataset: { comma: '' } });
      inp.addEventListener('change', () => {
        // a length, which may be below zero (the far side of the origin)
        const neg = /^\s*-/.test(inp.value), L0 = parseLength(inp.value.replace(/^\s*-/, ''), u), L = L0 === null ? null : neg ? -L0 : L0;
        if (L === null || !Number.isFinite(L)) { print(mnt.t('app.len.bad')); inp.value = formatLength(at, u); return; }
        model.change(mnt.t('app.undo.sec_move'), (m) => { const s = m.sections.get(id); s.p = add(s.p, mul(s.n, L - dot(s.p, s.n))); }, []);
        print(mnt.t('app.sec.moved', { name: sp.name, len: formatLength(L, u) }));
        afterHistory();
      });
      props.append(inp);
      notes.push(el('p', { className: 'mc-note' }, mnt.t('app.info.section.note')));
      notes.push(sectionStylesBox({ model, host, mnt, afterHistory, scheduleInfo, print }));   // 0.14 MW.487
      notes.push(sectionHatchBox({ model, mnt, afterHistory, scheduleInfo, print }));   // 0.15 MW.417
      btn(mnt.t('app.info.section.reverse'), () => { model.change(mnt.t('app.undo.sec_reverse'), (m) => { const s = m.sections.get(id); s.n = mul(s.n, -1); }, []); afterHistory(); });
    }
    btn(mnt.t('app.info.delete'), eraseSelection);
  }
  /** One guide line or point. */
  function infoGuide(P) {
    const { sel, btn } = P;
    const g = model.guides.get(sel[0].id);
    setInfoTitle(g?.kind === 'point' ? mnt.t('app.info.guide_point') : mnt.t('app.info.guide_line'));
    btn(mnt.t('app.info.delete'), eraseSelection);
  }
  /** Several things, or one of a kind with no section of its own. */
  function infoMany(P, { nF, nE, nI, nG, nD }) {
    const { u, def, sel, props, row, btn } = P;
    setInfoTitle(mnt.t('app.info.selected', { n: sel.length }));
    if (nF) row(mnt.t('app.info.faces'), String(nF));
    if (nE) row(mnt.t('app.info.edges'), String(nE));
    if (nI) row(mnt.t('app.info.groups_components'), String(nI));
    if (nI) tagPicker(props, sel.filter((x) => x.t === 'i').map((x) => def.insts.get(x.id)).filter(Boolean));
    if (nI) placementStyleRow(props, { model, host, mnt, afterHistory, scheduleInfo }, def, sel.filter((x) => x.t === 'i').map((x) => x.id));   // 0.14 MW.487
    if (nG) row(mnt.t('app.info.guides'), String(nG));
    if (nD) row(mnt.t('app.info.dims'), String(nD));
    if (nF) { let a = 0; for (const s of sel) if (s.t === 'f') { const f = def.faces.get(s.id); if (f) a += faceArea(def, f); } row(mnt.t('app.info.total_area'), formatArea(a, u)); }
    if (nF || nE) softenRow(props, () => {
      // the selected edges, and every edge of the selected faces
      const ids = new Set(sel.filter((x) => x.t === 'e').map((x) => x.id));
      const want = new Set();
      for (const s of sel) if (s.t === 'f') { const f = def.faces.get(s.id); if (f) for (const l of f.loops) for (let i = 0; i < l.length; i++) want.add([l[i], l[(i + 1) % l.length]].sort().join('|')); }
      if (want.size) for (const [eid, e] of def.edges) if (want.has([e.a, e.b].sort().join('|'))) ids.add(eid);
      return { path: host.path.slice(), eids: [...ids] };
    });
    btn(mnt.t('app.info.make_component_key'), () => makeGroup('component'));
    btn(mnt.t('app.info.make_group_key'), () => makeGroup('group'));
  }
  /** One selected thing of this kind (host.sel[0].t) -> its section. */
  const INFO_ONE = { f: infoFace, e: infoEdge, i: infoPlacement, d: infoDim, s: infoSection, g: infoGuide };

  return { infoModel, infoCurve, infoMany, INFO_ONE };
}
