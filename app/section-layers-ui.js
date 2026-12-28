/* SPDX-License-Identifier: Apache-2.0 */
/**
 * section-layers-ui.js (0.16 MW.1442): the Build-up box in Entity info of a solid group or component: choose a named build-up or
 * make one, edit its layers (material, thickness or Rest, order), see it across, pick the face it is measured from, flip it, and
 * read each layer's thickness and volume. A named build-up is shared: an edit changes every object that uses it, one undo step.
 * A component keeps the choice on its definition (all copies follow), a group on the placement. Words: app.buildup.*.
 */
import { el } from './ui-util.js';
import { MATERIALS, material, documentMaterials } from './render/materials.js';
import { formatLength, formatVolume, parseLength } from './units.js';
import { LAYERS_MIN, LAYERS_MAX, buildUpByName, assignOf, addBuildUp, setLayers, renameBuildUp, freeName, isSolid, defaultFrom, hitFace, layered, volumes } from './section-layers.js';
import { boxContains } from './section-box.js';

/** The words of a material ('mat:<id>' or null), with `t`. */
export function materialName(t, key) {
  if (!key) return t('app.buildup.own');
  const id = key.slice(4), w = t('render.mat.' + id);
  return w && w !== 'render.mat.' + id ? w : material(id)?.name || id;
}

const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const STARTER = [
  { material: 'mat:stucco-white', thickness: 0.02 },
  { material: 'mat:brick-red', thickness: 'rest' },
  { material: 'mat:wood-oak', thickness: 0.1 },
];

export function buildUpBox(ctx, d, inst, iid) {
  const { model, host, mnt, tools, syncTool, afterHistory, scheduleInfo, print } = ctx;
  const t = (k, v) => mnt.t(k, v);
  const assign = assignOf(d, inst);
  const solid = !d.mesh && !d.insts.size && isSolid(d);
  if (d.mesh || (!solid && !assign)) return null;
  const u = model.units || 'm';
  const box = el('div', { className: 'mc-secstyles mc-buildup', dataset: { buildUp: '' } }, el('h4', {}, t('app.buildup.title')));
  if (!solid) { box.append(el('p', { className: 'mc-note' }, t('app.buildup.not_solid'))); return box; }
  const onDef = d.kind === 'component' && !inst.buildUp;
  const defId = d.id;
  /** One undo step, then the panel again. */
  const go = (label, fn) => { try { model.change(t(label), fn, null); } catch (e) { print(e.message); } afterHistory(); scheduleInfo(); };
  const place = (m) => ({ def: m.def(defId), inst: m.context(host.path).def.insts.get(iid) });
  /** Give this object the assignment `a` (null: none): a component on its definition, a group on its placement. */
  const give = (m, a) => {
    const o = place(m);
    if (!a) { delete o.inst.buildUp; delete o.def.buildUp; return; }
    if (d.kind === 'component' && !o.inst.buildUp) o.def.buildUp = a;
    else o.inst.buildUp = a;
  };
  const current = () => ({ ...(assign || {}) });

  const choose = el('select', { className: 'mc-select', dataset: { buChoose: '' }, 'aria-label': t('app.buildup.choose') },
    el('option', { value: '' }, t('app.buildup.none')),
    ...model.buildUps.map((b) => el('option', { value: 'n:' + b.name }, b.name)),
    el('option', { value: 'new' }, t('app.buildup.new')));
  choose.value = assign && buildUpByName(model, assign.name) ? 'n:' + assign.name : '';
  choose.addEventListener('change', () => {
    const v = choose.value;
    go('app.buildup.undo.give', (m) => {
      if (!v) return give(m, null);
      const name = v === 'new' ? addBuildUp(m, freeName(m, t('app.buildup.default_name')), STARTER)?.name : v.slice(2);
      if (name) give(m, { name, from: assign?.from || defaultFrom(m.def(defId)), ...(assign?.flip ? { flip: true } : {}) });
    });
  });
  box.append(el('div', { className: 'mc-inline' }, choose));

  const bu = assign && buildUpByName(model, assign.name);
  if (!bu) { box.append(el('p', { className: 'mc-note' }, t('app.buildup.hint'))); return box; }

  const name = el('input', { type: 'text', className: 'mc-input', value: bu.name, maxLength: 60, dataset: { buName: '' }, 'aria-label': t('app.buildup.name') });
  name.addEventListener('change', () => {
    const v = name.value.trim();
    if (!v || v === bu.name) { name.value = bu.name; return; }
    if (buildUpByName(model, v)) { print(t('app.buildup.name_taken')); name.value = bu.name; return; }
    go('app.buildup.undo.edit', (m) => renameBuildUp(m, bu.name, v));
  });
  box.append(el('div', { className: 'mc-inline' }, el('label', {}, t('app.buildup.name') + ' '), name));

  // the layers
  const edit = (fn) => { const layers = bu.layers.map((l) => ({ ...l })); fn(layers); go('app.buildup.undo.edit', (m) => setLayers(m, bu.name, layers)); };
  const used = new Set([...MATERIALS.map((x) => x.id), ...(documentMaterials ? [...documentMaterials()].map((x) => x.id) : []), ...bu.layers.map((l) => l.material && l.material.slice(4)).filter(Boolean)]);
  const matKeys = [...used].map((id) => 'mat:' + id);
  bu.layers.forEach((l, i) => {
    const mat = el('select', { className: 'mc-select', dataset: { buMat: String(i) }, 'aria-label': t('app.buildup.material', { n: i + 1 }) },
      el('option', { value: '' }, t('app.buildup.own')), ...matKeys.map((k) => el('option', { value: k }, materialName(t, k))));
    mat.value = l.material || '';
    mat.addEventListener('change', () => edit((L) => { L[i].material = mat.value || null; }));
    const rest = l.thickness === 'rest';
    const th = el('input', { type: 'text', className: 'mc-input', value: rest ? '' : formatLength(l.thickness, u), disabled: rest, spellcheck: false, autocomplete: 'off', size: 8, dataset: { buThick: String(i) }, 'aria-label': t('app.buildup.thickness', { n: i + 1 }) });
    th.addEventListener('change', () => {
      const v = parseLength(th.value, u);
      if (v === null || !(v > 0)) { print(t('app.len.bad')); th.value = formatLength(l.thickness, u); return; }
      edit((L) => { L[i].thickness = v; });
    });
    const rc = el('input', { type: 'checkbox', checked: rest, disabled: !rest && bu.layers.some((x) => x.thickness === 'rest'), dataset: { buRest: String(i) } });
    rc.addEventListener('change', () => edit((L) => { L[i].thickness = rc.checked ? 'rest' : 0.1; }));
    const b = (key, attr, off, fn) => el('button', { type: 'button', className: 'mc-linkbtn', disabled: off, dataset: { [attr]: String(i) }, onclick: fn }, t(key));
    box.append(el('div', { className: 'mc-secstyle-row', dataset: { buLayer: String(i) } },
      el('div', { className: 'mc-inline' }, mat),
      el('div', { className: 'mc-inline' }, th, ' ', el('label', { className: 'mc-check' }, rc, ' ' + t('app.buildup.rest'))),
      el('div', { className: 'mc-inline' },
        b('app.buildup.up', 'buUp', i === 0, () => edit((L) => { [L[i - 1], L[i]] = [L[i], L[i - 1]]; })), ' ',
        b('app.buildup.down', 'buDown', i === bu.layers.length - 1, () => edit((L) => { [L[i + 1], L[i]] = [L[i], L[i + 1]]; })), ' ',
        b('app.buildup.remove', 'buRemove', bu.layers.length <= LAYERS_MIN, () => edit((L) => { L.splice(i, 1); })))));
  });
  box.append(el('div', { className: 'mc-inline' },
    el('button', { type: 'button', className: 'mc-linkbtn', disabled: bu.layers.length >= LAYERS_MAX, dataset: { buAdd: '' }, onclick: () => edit((L) => { L.push({ material: null, thickness: 0.02 }); }) }, t('app.buildup.add')), ' ',
    el('button', { type: 'button', className: 'mc-linkbtn', dataset: { buDup: '' }, onclick: () => go('app.buildup.undo.dup', (m) => {
      const copy = addBuildUp(m, freeName(m, bu.name), bu.layers);
      if (copy) give(m, { ...current(), name: copy.name });
    }) }, t('app.buildup.duplicate'))));

  // the face it is measured from
  const here = model.context(host.path);
  const wm = mul(here.m || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], inst.m);
  const info = layered(model, d, wm, assign);
  const lost = !info || info.lost;
  box.append(el('p', { className: 'mc-note', dataset: { buFace: lost ? 'lost' : 'ok' } }, t(lost ? 'app.buildup.face_lost' : info.ref.flat ? 'app.buildup.face_flat' : 'app.buildup.face_curved')));
  const flip = el('input', { type: 'checkbox', checked: !!assign.flip, dataset: { buFlip: '' } });
  flip.addEventListener('change', () => go('app.buildup.undo.flip', (m) => { const a = current(); if (flip.checked) a.flip = true; else delete a.flip; give(m, a); }));
  const pick = el('button', { type: 'button', className: 'mc-linkbtn', dataset: { buPick: '' }, onclick: () => {
    tools.set('pick', { hint: () => t('app.buildup.pick.hint'), face: (ray) => {
      const cut = model.activeCut?.(), sbox = model.activeBox?.();
      const keep = (p) => (!cut || (p[0] - cut.p[0]) * cut.n[0] + (p[1] - cut.p[1]) * cut.n[1] + (p[2] - cut.p[2]) * cut.n[2] <= 1e-9) && (!sbox || boxContains(sbox, p));
      const local = hitFace(model.def(defId), wm, ray, keep);
      if (!local) { print(t('app.buildup.pick.bad')); return false; }
      go('app.buildup.undo.face', (m) => give(m, { ...current(), from: local }));
      return true;
    } });
    syncTool?.();
  } }, t('app.buildup.pick'));
  box.append(el('div', { className: 'mc-inline' }, pick, ' ', el('label', { className: 'mc-check' }, flip, ' ' + t('app.buildup.flip'))));

  if (!lost) {
    const ivs = info.ivs, total = info.ref.total;
    // across: the layers in order from the face, as wide as they are thick
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 200 34'); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t('app.buildup.preview'));
    svg.dataset.buPreview = '';
    let x = 0;
    for (const iv of ivs) {
      const w = total > 0 ? (iv.thickness / total) * 200 : 0, r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      for (const [k, v] of Object.entries({ x, y: 1, width: w, height: 32, fill: (iv.material && material(iv.material.slice(4))?.color) || '#8d96a0', stroke: '#2f3842', 'stroke-width': 0.7 })) r.setAttribute(k, String(v));
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = materialName(t, iv.material) + ' ' + formatLength(iv.thickness, u);
      r.append(title); svg.append(r); x += w;
    }
    box.append(svg);
    const vol = volumes(info);
    const list = el('ul', { className: 'mc-note', dataset: { buVolumes: vol.about ? 'about' : 'exact' } });
    ivs.forEach((iv, i) => list.append(el('li', {}, t(vol.about ? 'app.buildup.row_about' : 'app.buildup.row', { name: iv.name || materialName(t, iv.material), thickness: formatLength(iv.thickness, u), volume: formatVolume(Math.max(0, vol.vols[i]), u) }))));
    box.append(list);
  }
  if (model.sectionHatch.mode !== 'material') box.append(el('p', { className: 'mc-note', dataset: { buMode: '' } }, t('app.buildup.mode_note')));
  box.append(el('p', { className: 'mc-note' }, t(onDef ? 'app.buildup.note_component' : 'app.buildup.note')));
  return box;
}
