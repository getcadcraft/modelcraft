/* SPDX-License-Identifier: Apache-2.0 */
/**
 * refpic-mc.js: reference pictures on a plane, ModelCraft's side (0.13 ORS4.40, session model-13). The geometry is lib/refpic
 * (./refpic.js, a byte copy via tools/refpic/sync.mjs). What is ModelCraft's here, and only here:
 *   - the list lives in the .modelcraft file through the doc-data hook (addons.refpics = { list }): pictures stay in the file, outside the
 *     model (never in a solid, an export or a render); its own undo, 30 steps;
 *   - each picture is a textured quad in the live view (view.scene), behind the model's lines, never picked, never snapped to;
 *   - the panel (the "Reference pictures" section): add from a file (cut to 2048 px, kept as JPEG or PNG), place on the ground, a wall
 *     or the selected face, show / hide, lock, opacity, brightness, contrast, width, turn, flip, move (two clicks on the plane), scale (two clicks and the real
 *     distance typed), straighten (four clicks on the corners of something of known size) and delete;
 *   - one point-picking tool ('refpts'): clicks go onto the picture's plane by the camera ray, nothing else.
 *
 *   mountRefPics({ box, model, host, view, cam, tools, docData, t, print, askText, units }) -> { pics(), refresh(), api }
 *   window.modelcraft.refpics (tests) = that object once mounted.
 */
import * as THREE from 'three';
import * as R from './refpic.js';
import { Tool, registerTool } from './tools.js';
import { rayPlane, apply, applyNormal } from './vec.js';
import { faceNormal } from './model.js';
import { parseLength, formatLength } from './units.js';
import { typed, pointed, says } from './decimal-comma.js';   // MW.1746

const MAX_PX = 2048;
const HISTORY = 30;

/** Clicks on a plane: each click is where the camera ray meets it. Enter ends early only when `need` clicks are in. */
class RefPointsTool extends Tool {
  constructor(T, name, arg = {}) { super(T, name); this.arg = arg; this.pts = []; }
  get hint() { return this.arg.hint ? this.arg.hint(this.pts.length) : ''; }
  at(ev) { const pl = this.arg.plane, r = this.h.cam.ray(ev.x, ev.y), g = rayPlane(r.o, r.d, { n: pl.n, d: pl.n[0] * pl.o[0] + pl.n[1] * pl.o[1] + pl.n[2] * pl.o[2] }); return g && g.t > 0 ? g.p : null; }
  move(ev) { const p = this.at(ev); this.h.overlay({ marker: p ? { p, kind: 'plane' } : null, points: this.pts }); }
  down(ev) {
    const p = this.at(ev);
    if (!p) return;
    this.pts.push(p);
    this.busy = true;
    if (this.pts.length >= this.arg.need) { const done = this.arg.done, pts = this.pts; this.pts = []; this.busy = false; this.arg.done = null; this.T.set('select'); done?.(pts); } else this.h.tip(this.hint);
  }
  cancel() { const done = this.arg.done; this.arg.done = null; this.pts = []; done?.(null); super.cancel(); }
}
registerTool('refpts', RefPointsTool);

const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
    else if (k === 'data') for (const [dk, dv] of Object.entries(v)) e.dataset[dk] = dv;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
};

/** Read a picture file as { data (a data URL), iw, ih, img }: cut to MAX_PX on its long side; photos become JPEG, small PNGs stay PNG. */
export async function loadPictureFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Object.assign(new Error('refpic.err.file'), { code: 'refpic.err.file' })); i.src = url; });
    let iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) throw Object.assign(new Error('refpic.err.file'), { code: 'refpic.err.file' });
    const k = Math.min(1, MAX_PX / Math.max(iw, ih));
    iw = Math.max(1, Math.round(iw * k)); ih = Math.max(1, Math.round(ih * k));
    const cv = document.createElement('canvas'); cv.width = iw; cv.height = ih;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0, iw, ih);
    let data;
    if (file.type === 'image/png' && k === 1 && file.size <= 1.5 * 1024 * 1024) data = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(file); });
    else { data = cv.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88); }
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(data)) throw Object.assign(new Error('refpic.err.file'), { code: 'refpic.err.file' });
    if (data.length > R.MAX_PIC_BYTES) { data = cv.toDataURL('image/jpeg', 0.7); if (data.length > R.MAX_PIC_BYTES) throw Object.assign(new Error('refpic.err.big'), { code: 'refpic.err.big' }); }
    return { data, iw, ih };
  } finally { URL.revokeObjectURL(url); }
}

export function mountRefPics({ box, model, host, view, cam, tools, docData, t, print, askText }) {
  const store = docData.forAddon('refpics');
  let pics = [], past = [], future = [], panel = null, quiet = false, picking = null;
  const group = new THREE.Group(); group.name = 'refpics';
  view.scene.add(group);
  const meshes = new Map();   // id -> { mesh, data, key }
  const loader = new THREE.TextureLoader();

  const save = () => { if (!quiet) store.setData('list', pics.length ? pics : null); };
  const snapshot = () => { past.push(pics); if (past.length > HISTORY) past.shift(); future = []; };
  const set = (next, say) => { snapshot(); pics = next; save(); draw(); refresh(); if (say) print(say); };
  const upd = (id, f, say) => set(pics.map((p) => (p.id === id ? f(p) : p)), say);
  const find = (id) => pics.find((p) => p.id === id);
  const errMsg = (e) => t(e && e.code && String(e.code).startsWith('refpic.') ? e.code : 'refpic.err.failed', (e && e.vars) || { error: String(e?.message || e) });

  /** The picture's brightness and contrast (the view only): its texture draws a canvas made again only when a value changes; the stored
   *  `data` is never written. */
  function tone(m, p) {
    const tex = m.tex;
    if (!tex) return;
    const key = R.adjustKey(p);
    if (m.key === key) return;
    const img = m.img;
    let src = img;
    if (key) {
      src = document.createElement('canvas'); src.width = img.naturalWidth || img.width; src.height = img.naturalHeight || img.height;
      const g = src.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, src.width, src.height);
      R.adjustPixels(d.data, p);
      g.putImageData(d, 0, 0);
    }
    tex.dispose(); tex.image = src; tex.needsUpdate = true;
    m.key = key;
  }
  /** While a slider is dragged: show the value at once (the release makes the undo step). */
  let preview = null;
  function showPreview(p) {
    const asked = preview !== null;
    preview = p;
    if (!asked) requestAnimationFrame(() => { const q = preview; preview = null; if (!q) return; const m = meshes.get(q.id); if (m) { tone(m, q); view.invalidate(); } });
  }

  // ---- the live view ----
  function draw() {
    const live = new Set();
    for (const p of pics) {
      live.add(p.id);
      let m = meshes.get(p.id);
      if (!m || m.data !== p.data) {
        if (m) { m.mesh.material.map?.dispose(); m.mesh.material.dispose(); m.mesh.geometry.dispose(); group.remove(m.mesh); }
        const mat = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, toneMapped: false });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
        geo.setIndex([0, 2, 1, 0, 3, 2]);
        const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = -2; mesh.frustumCulled = false; mesh.userData.refpic = p.id;
        group.add(mesh); m = { mesh, data: p.data, tex: null, img: null, key: '' }; meshes.set(p.id, m);
        const made = m;
        loader.load(p.data, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; made.tex = tex; made.img = tex.image; mat.map = tex; mat.needsUpdate = true; const now = find(p.id); if (now) tone(made, now); view.invalidate(); });
      }
      const a = m.mesh.geometry.attributes.position, c = R.corners(p);
      c.forEach((q, i) => a.setXYZ(i, q[0], q[1], q[2])); a.needsUpdate = true;
      m.mesh.geometry.computeBoundingSphere();
      m.mesh.material.opacity = p.opacity; m.mesh.visible = !p.hidden;
      tone(m, p);
    }
    for (const [id, m] of [...meshes]) if (!live.has(id)) { m.mesh.material.map?.dispose(); m.mesh.material.dispose(); m.mesh.geometry.dispose(); group.remove(m.mesh); meshes.delete(id); }
    view.invalidate();
  }

  // ---- planes ----
  function selectedFacePlane() {
    const sel = host.sel.find((s) => s.t === 'f'), ctx = model.context(host.path);
    if (!sel || !ctx) return null;
    const f = ctx.def.faces.get(sel.id);
    if (!f) return null;
    const o = apply(ctx.m, ctx.def.verts.get(f.loops[0][0])), n = applyNormal(ctx.m, faceNormal(ctx.def, f));
    return R.planeFrame(o, n);
  }
  const PLANES = {
    ground: () => R.planeFrame([0, 0, 0], [0, 0, 1]),
    front: () => R.planeFrame([0, 0, 0], [0, -1, 0]),
    right: () => R.planeFrame([0, 0, 0], [1, 0, 0]),
    face: () => selectedFacePlane(),
  };
  const planeKey = () => panel?.dataset.plane || 'ground';
  const newId = () => 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

  // ---- commands ----
  async function addFile(file) {
    try {
      const kind = planeKey(), plane = PLANES[kind]?.();
      if (!plane) { print(t('refpic.err.no_face')); return; }
      const { data, iw, ih } = await loadPictureFile(file);
      const bb = model.bbox(), span = bb ? Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]) : 0;
      const width = Math.max(1, span > 0 ? span : 10);
      // where the view looks: the centre of the model on the plane (the picture sits behind what is drawn, not off to one side)
      const tg = cam.target, d = [tg[0] - plane.o[0], tg[1] - plane.o[1], tg[2] - plane.o[2]];
      const cx = d[0] * plane.x[0] + d[1] * plane.x[1] + d[2] * plane.x[2], cy = d[0] * plane.y[0] + d[1] * plane.y[1] + d[2] * plane.y[2];
      const p = R.newPic({ id: newId(), name: file.name.replace(/\.[A-Za-z0-9]+$/, '').slice(0, 80), data, iw, ih, plane, width, center: [cx, cy] });
      set([...pics, p], t('refpic.added', { name: p.name || p.id, width: formatLength(width, model.units) }));
    } catch (e) { print(errMsg(e)); }
  }
  function pickOn(p, need, hint) {
    return new Promise((resolve) => {
      picking = p.id;
      tools.set('refpts', { plane: p.plane, need, hint, done: (pts) => { picking = null; refresh(); resolve(pts); } });
      host.focusView?.();
      refresh();
    });
  }
  async function doMove(id) {
    const p = find(id); if (!p || p.locked) return;
    const pts = await pickOn(p, 2, (n) => t(n ? 'refpic.move.to' : 'refpic.move.from'));
    if (pts) upd(id, (q) => R.moveBy(q, pts[0], pts[1]), t('refpic.moved'));
  }
  async function doScale(id) {
    const p = find(id); if (!p || p.locked) return;
    const pts = await pickOn(p, 2, (n) => t(n ? 'refpic.scale.second' : 'refpic.scale.first'));
    if (!pts) return;
    const txt = await askText(t('refpic.scale.h'), t('refpic.scale.label'), '');
    if (txt === null || txt === undefined) { print(t('refpic.cancelled')); return; }
    const real = parseLength(typed(String(txt)), model.units);
    try {
      const r = R.scaleBy2(p, pts[0], pts[1], real ?? NaN);
      upd(id, () => r.pic, t('refpic.scaled', { factor: String(Math.round(r.factor * 1e6) / 1e6), width: formatLength(r.pic.width, model.units) }));
    } catch (e) { print(errMsg(e)); }
  }
  async function imageData(p) {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = p.data; });
    const cv = document.createElement('canvas'); cv.width = p.iw; cv.height = p.ih;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, p.iw, p.ih);
    return { w: p.iw, h: p.ih, data: g.getImageData(0, 0, p.iw, p.ih).data };
  }
  async function doStraighten(id) {
    const p = find(id); if (!p || p.locked) return;
    const pts = await pickOn(p, 4, (n) => t('refpic.straight.n', { n: n + 1, of: 4, corner: t('refpic.corner.' + ['tl', 'tr', 'br', 'bl'][Math.min(3, n)]) }));
    if (!pts) return;
    const txt = await askText(t('refpic.straight.h'), says(t('refpic.straight.label')), '');
    if (txt === null || txt === undefined) { print(t('refpic.cancelled')); return; }
    const parts = pointed(String(txt), /(\s*(?:x|×|by|;)\s*|,\s+)/i).split(/\s*(?:x|×|by|,|;)\s*/i).filter(Boolean);   // MW.1746
    const rw = parts.length === 2 ? parseLength(parts[0], model.units) : null, rh = parts.length === 2 ? parseLength(parts[1], model.units) : null;
    if (!(rw > 0 && rh > 0)) { print(t('refpic.err.size_text')); return; }
    try {
      const quad = pts.map((w) => R.worldToPic(p, w));
      const img = await imageData(p);
      const out = R.rectify(img, quad, rw, rh, { maxPx: MAX_PX });
      const cv = document.createElement('canvas'); cv.width = out.w; cv.height = out.h;
      cv.getContext('2d').putImageData(new ImageData(out.data, out.w, out.h), 0, 0);
      let data = cv.toDataURL('image/png');
      if (data.length > R.MAX_PIC_BYTES) data = cv.toDataURL('image/jpeg', 0.88);
      if (data.length > R.MAX_PIC_BYTES) throw Object.assign(new Error('refpic.err.big'), { code: 'refpic.err.big' });
      // the straightened picture lies where the four clicks were: centred on them, its top edge along the first two corners
      const c = [0, 1, 2, 3].reduce((s, i) => [s[0] + pts[i][0] / 4, s[1] + pts[i][1] / 4, s[2] + pts[i][2] / 4], [0, 0, 0]);
      const d = [c[0] - p.plane.o[0], c[1] - p.plane.o[1], c[2] - p.plane.o[2]];
      const e = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]];
      const ang = (Math.atan2(e[0] * p.plane.y[0] + e[1] * p.plane.y[1] + e[2] * p.plane.y[2], e[0] * p.plane.x[0] + e[1] * p.plane.x[1] + e[2] * p.plane.x[2]) * 180) / Math.PI;
      upd(id, (q) => ({ ...q, data, iw: out.w, ih: out.h, width: rw, cx: d[0] * q.plane.x[0] + d[1] * q.plane.x[1] + d[2] * q.plane.x[2], cy: d[0] * q.plane.y[0] + d[1] * q.plane.y[1] + d[2] * q.plane.y[2], angle: ang, flipH: false, flipV: false }),
        t('refpic.straightened', { w: formatLength(rw, model.units), h: formatLength(rh, model.units) }));
    } catch (e) { print(errMsg(e)); }
  }
  const undo = () => { const s = past.pop(); if (!s) return false; future.push(pics); pics = s; save(); draw(); refresh(); print(t('refpic.undone')); return true; };
  const redo = () => { const s = future.pop(); if (!s) return false; past.push(pics); pics = s; save(); draw(); refresh(); return true; };
  const remove = (id) => { const p = find(id); if (p) set(pics.filter((q) => q.id !== id), t('refpic.deleted', { name: p.name || p.id })); };
  const replace = (id, kind) => { const p = find(id), plane = PLANES[kind]?.(); if (!p || p.locked) return; if (!plane) { print(t('refpic.err.no_face')); return; } upd(id, (q) => ({ ...q, plane, cx: 0, cy: 0, angle: 0 }), t('refpic.placed', { where: t('refpic.plane.' + kind) })); };

  // ---- the panel ----
  function toneSlider(p, key, set, label) {
    const value = h('output', { class: 'rp-value', data: { refpicValue: key } }, String(p[key] || 0));
    return h('label', { class: 'rp-line rp-tone' }, label + ' ',
      h('input', { type: 'range', min: '-100', max: '100', step: '1', value: String(p[key] || 0), disabled: p.locked || picking != null, data: { refpic: key },
        oninput: (e) => { value.textContent = e.target.value; const now = find(p.id); if (now) showPreview(set(preview && preview.id === p.id ? preview : now, Number(e.target.value))); },
        onchange: (e) => { preview = null; upd(p.id, (q) => set(q, Number(e.target.value))); } }),
      value);
  }
  function row(p) {
    const btn = (key, label, on, extra = {}) => h('button', { type: 'button', class: 'btn-line btn-sm-cc btn-xs-cc' + (key === 'delete' ? ' btn-danger' : '') + (extra.pressed ? ' is-on' : ''), 'aria-pressed': extra.pressed == null ? null : String(extra.pressed), disabled: extra.disabled, data: { refpic: key }, title: extra.title, onclick: on }, label);
    const dis = p.locked || picking != null;
    const num = (key, value, step, on, min) => h('input', { type: 'number', class: 'mc-input', value: String(value), step: String(step), min, disabled: dis, data: { refpic: key }, onchange: (e) => { const v = Number(e.target.value); if (Number.isFinite(v)) { try { on(v); } catch (er) { print(errMsg(er)); refresh(); } } else refresh(); } });
    return h('div', { class: 'rp-row', data: { refpicRow: p.id } },
      h('div', { class: 'rp-name' }, h('strong', { text: p.name || p.id }), ' ', h('span', { class: 'mc-note', text: t('refpic.meta', { w: formatLength(p.width, model.units), h: formatLength(R.heightOf(p), model.units), px: p.iw + ' x ' + p.ih }) })),
      h('div', { class: 'rp-line' },
        btn('hide', p.hidden ? t('refpic.show') : t('refpic.hide'), () => upd(p.id, (q) => ({ ...q, hidden: !q.hidden })), { pressed: p.hidden, disabled: picking != null }),
        btn('lock', p.locked ? t('refpic.unlock') : t('refpic.lock'), () => upd(p.id, (q) => ({ ...q, locked: !q.locked })), { pressed: p.locked, disabled: picking != null }),
        btn('delete', t('refpic.delete'), () => remove(p.id), { disabled: dis })),
      h('label', { class: 'rp-line' }, t('refpic.opacity') + ' ',
        h('input', { type: 'range', min: '5', max: '100', value: String(Math.round(p.opacity * 100)), disabled: picking != null, data: { refpic: 'opacity' }, onchange: (e) => upd(p.id, (q) => R.setOpacity(q, Number(e.target.value) / 100)), oninput: (e) => { const m = meshes.get(p.id); if (m) { m.mesh.material.opacity = Number(e.target.value) / 100; view.invalidate(); } } })),
      toneSlider(p, 'brightness', R.setBrightness, t('refpic.brightness')),
      toneSlider(p, 'contrast', R.setContrast, t('refpic.contrast')),
      h('div', { class: 'rp-line' }, btn('tone-reset', t('refpic.tone_reset'), () => upd(p.id, R.resetTone), { disabled: dis || !R.adjustKey(p), title: t('refpic.tone_reset.title') })),
      h('div', { class: 'rp-line' },
        h('label', {}, t('refpic.width') + ' ', num('width', Math.round(p.width * 1e6) / 1e6, 'any', (v) => upd(p.id, (q) => R.setWidth(q, v), t('refpic.width_set')), '0')),
        h('label', {}, t('refpic.angle') + ' ', num('angle', Math.round(p.angle * 1e6) / 1e6, 'any', (v) => upd(p.id, (q) => R.turnBy({ ...q, angle: 0 }, v)), null))),
      h('div', { class: 'rp-line' },
        btn('fliph', t('refpic.flip_h'), () => upd(p.id, (q) => R.flip(q, 'h')), { pressed: p.flipH, disabled: dis }),
        btn('flipv', t('refpic.flip_v'), () => upd(p.id, (q) => R.flip(q, 'v')), { pressed: p.flipV, disabled: dis }),
        btn('turn', t('refpic.turn90'), () => upd(p.id, (q) => R.turnBy(q, 90)), { disabled: dis })),
      h('div', { class: 'rp-line' },
        btn('move', t('refpic.move'), () => doMove(p.id), { disabled: dis }),
        btn('scale', t('refpic.scale'), () => doScale(p.id), { disabled: dis, title: t('refpic.scale.title') }),
        btn('straighten', t('refpic.straighten'), () => doStraighten(p.id), { disabled: dis, title: t('refpic.straighten.title') })),
      h('div', { class: 'rp-line' }, t('refpic.place_on') + ' ',
        ...['ground', 'front', 'right', 'face'].map((k) => btn('place-' + k, t('refpic.plane.' + k), () => replace(p.id, k), { disabled: dis }))));
  }
  function refresh() {
    if (!panel) return;
    const keep = planeKey();
    const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true', data: { refpicFile: '' }, onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) addFile(f); } });
    panel.replaceChildren(...[
      h('p', { class: 'mc-note', text: t('refpic.intro') }),
      h('div', { class: 'rp-line' },
        h('label', {}, t('refpic.plane.label') + ' ',
          h('select', { class: 'select-cc', data: { refpicPlane: '' }, onchange: (e) => { panel.dataset.plane = e.target.value; } },
            ...['ground', 'front', 'right', 'face'].map((k) => h('option', { value: k, selected: k === keep, text: t('refpic.plane.' + k) })))),
        h('button', { type: 'button', class: 'btn-plot btn-sm-cc btn-xs-cc', disabled: picking != null, data: { refpicAdd: '' }, onclick: () => file.click() }, t('refpic.add')), file),
      pics.length ? null : h('p', { class: 'mc-note', data: { refpicNone: '' }, text: t('refpic.none') }),
      ...pics.map(row),
      h('div', { class: 'rp-line' },
        h('button', { type: 'button', class: 'btn-line btn-sm-cc btn-xs-cc', disabled: !past.length, data: { refpicUndo: '' }, onclick: undo }, t('refpic.undo')),
        h('button', { type: 'button', class: 'btn-line btn-sm-cc btn-xs-cc', disabled: !future.length, data: { refpicRedo: '' }, onclick: redo }, t('refpic.redo')))].filter(Boolean));
    panel.dataset.plane = keep;
  }
  panel = h('div', { class: 'rp', data: { refpicPanel: '', plane: 'ground' } });
  box.replaceChildren(panel);

  // ---- the file ----
  const load = () => {
    quiet = true;
    try {
      const r = R.cleanPics(store.data('list'));
      pics = r.pics; past = []; future = [];
      if (r.dropped.length) print(t('refpic.dropped', { n: r.dropped.length }));
    } finally { quiet = false; }
    draw(); refresh();
  };
  store.onOpen(load);
  load();

  const api = { pics: () => pics, refresh, add: addFile, move: doMove, scale: doScale, straighten: doStraighten, undo, redo, remove, find, group, set: (next) => set(next) };
  return api;
}
