/* SPDX-License-Identifier: Apache-2.0 */
/**
 * trace-frames-ui.js — Trace a moving picture (MW.1363): load an animated GIF, draw over it frame by frame, save a flipbook.
 * The model part is trace-frames.js, the GIF reader gif-read.js, the writer gif-write.js. Loaded on first use, or at once
 * when an opened file carries a tracing (addons.trace).
 *
 * The frame being drawn on is the open group, so what is drawn goes into it; every other frame is hidden by its tag. The
 * onion skin and Play are drawn here into view.scene from the model's own data: nothing of them is picked, snapped to or saved.
 *
 *   mountTrace(ctx) → { open(), list(), enter(name), show(i), step(d), play(), stop(), done(), copy(all), clear(), flipbook(), state(), makeFlipbook(opts) }
 *   window.modelcraft.trace (tests) = that object once mounted.
 */
import * as THREE from 'three';
import * as T from './trace-frames.js';
import { readGif } from './gif-read.js';
import { gifEncoder, gifPalette } from './gif-write.js';
import { createVideoSink, videoSupport, even } from './render/video.js';
import { imageTexture } from './render/three-mats.js';
import { paintHex } from './model.js';
import { add, mul, dot, sub } from './vec.js';

const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'data') for (const [a, b] of Object.entries(v)) e.dataset[a] = b;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
};

const mb = (chars) => (chars / 1048576).toFixed(chars < 1048576 * 10 ? 2 : 1);
const secs = (ms) => (ms / 1000).toFixed(2);

export function mountTrace(ctx) {
  const { root, stage, model, host, view, cam, tools, docData, t, print, download, base, parseLength, formatLength } = ctx;
  const doc = docData.forAddon(T.TRACE_ID);
  const raw = () => doc.data('list') || [];
  const list = () => T.cleanTracings(raw(), model);
  const words = (k, v) => t('tr.name.' + k, v);
  let S = null;   // the tracing being worked on
  let S_keep = { before: 1, after: 1, strength: 0.45, pics: true };   // kept while the app is open

  // ---- see-through boards: a frame picture's material lets what is behind show through its clear parts ----
  const textures = view.textures;
  if (textures && !textures.traceWrapped) {
    textures.traceWrapped = true;
    const make = textures.material.bind(textures);
    textures.material = (key, pbr) => {
      const m = make(key, pbr);
      if (m && !m.userData.traceSeen && key.startsWith('img:') && raw().some((x) => (x.frames || []).some((f) => 'img:' + f.image === key))) {
        m.userData.traceSeen = true;
        Object.assign(m, { transparent: true, alphaTest: 0.01, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });   // a little back, so faces drawn on it win
        m.needsUpdate = true;
      }
      return m;
    };
  }
  const redraw = () => { view.builtFor = null; model.version++; view.invalidate(); };

  // ---- the overlay: onion skin and Play ----
  const group = new THREE.Group();
  group.name = 'trace-overlay';
  view.scene.add(group);
  const textureCache = new Map();
  const texture = (id) => {
    if (!textureCache.has(id) && model.images.get(id)) textureCache.set(id, imageTexture(model.images.get(id), () => view.invalidate()));
    return textureCache.get(id);
  };
  function emptyOverlay() {
    for (const o of [...group.children]) { group.remove(o); o.geometry.dispose(); o.material.dispose(); }
  }
  const corners = (rec) => [rec.o, add(rec.o, mul(rec.u, rec.width)), add(add(rec.o, mul(rec.u, rec.width)), mul(rec.v, rec.height)), add(rec.o, mul(rec.v, rec.height))];
  const normalOf = (rec) => [rec.u[1] * rec.v[2] - rec.u[2] * rec.v[1], rec.u[2] * rec.v[0] - rec.u[0] * rec.v[2], rec.u[0] * rec.v[1] - rec.u[1] * rec.v[0]];
  /** Triangles of a drawn face, triangulated as the board sees it. */
  function faceTriangles(rec, loops) {
    const flat = loops.map((l) => l.map((p) => new THREE.Vector2(dot(sub(p, rec.o), rec.u), dot(sub(p, rec.o), rec.v))));
    const all = loops.flat();
    return THREE.ShapeUtils.triangulateShape(flat[0], flat.slice(1)).map((tri) => tri.map((i) => all[i]));
  }
  function overlayFrame(rec, k, opacity, { behind, picture }) {
    const f = rec.frames[k], found = T.findFrame(model, f);
    if (!found) return;
    const n = normalOf(rec), eps = rec.width * 0.0008;
    if (picture && texture(f.image)) {
      const c = corners(rec), g = new THREE.BufferGeometry();
      const lift = mul(n, -eps * behind);
      const q = c.map((p) => add(p, lift));
      g.setAttribute('position', new THREE.Float32BufferAttribute([q[0], q[1], q[2], q[0], q[2], q[3]].flat(), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
      const mat = new THREE.MeshBasicMaterial({ map: texture(f.image), transparent: true, opacity, alphaTest: 0.01, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, mat);
      mesh.renderOrder = behind ? -1 - behind : -1;
      mesh.userData.trace = { frame: k, kind: 'picture', opacity };
      group.add(mesh);
    }
    const d = T.collectDrawing(model, found.def, f.pic);
    const up = mul(n, eps);
    if (d.faces.length) {
      for (const face of d.faces) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(faceTriangles(rec, face.loops).flatMap((tri) => tri.flatMap((p) => add(p, up))), 3));
        const mat = new THREE.MeshBasicMaterial({ color: paintHex(face.color) || '#d8d8d8', transparent: true, opacity: opacity * 0.6, depthWrite: false, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(g, mat);
        mesh.renderOrder = 2;
        mesh.userData.trace = { frame: k, kind: 'face', opacity };
        group.add(mesh);
      }
    }
    if (d.segs.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(d.segs.flatMap((s) => s.flatMap((p) => add(p, up))), 3));
      const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: view.c.ink, transparent: true, opacity }));
      lines.renderOrder = 3;
      lines.userData.trace = { frame: k, kind: 'lines', opacity };
      group.add(lines);
    }
  }
  function drawOverlay() {
    emptyOverlay();
    if (!S) return;
    const rec = S.rec, n = rec.frames.length;
    if (S.playing) overlayFrame(rec, S.at, 1, { behind: 0, picture: S_keep.pics });
    else for (let dist = Math.max(S_keep.before, S_keep.after); dist >= 1; dist--) {
      for (const [k, on] of [[S.i - dist, dist <= S_keep.before], [S.i + dist, dist <= S_keep.after]]) {
        if (on && k >= 0 && k < n) overlayFrame(rec, k, T.onionOpacity(S_keep.strength, dist), { behind: dist, picture: S_keep.pics });
      }
    }
    view.invalidate();
  }

  // ---- showing one frame ----
  function apply() {
    if (!S) return;
    const rec = list().find((x) => x.name === S.rec.name);
    if (!rec) { leave(false); return; }
    S.rec = rec;
    S.i = Math.min(S.i, rec.frames.length - 1);
    rec.frames.forEach((f, k) => {
      model.setTagHidden(f.tag, S.playing || k !== S.i);
      const fr = T.findFrame(model, f), pic = fr?.def.insts.get(fr.picIid);
      if (pic) { if (S_keep.pics) delete pic.hidden; else pic.hidden = true; }
    });
    const folder = rec.folder && model.folder(rec.folder);
    if (folder) folder.locked = true;
    const cur = T.findFrame(model, rec.frames[S.i]);
    if (cur && host.path[0] !== cur.iid) { host.path = [cur.iid]; host.sel = []; host.setSel([]); }
    redraw();
    S.seen = model.version;
    drawOverlay();
    syncStrip();
  }
  function watch() {
    if (!S) return;
    const cur = T.findFrame(model, S.rec.frames[S.i]);
    // an edit, an Undo or a Redo: hide what should be hidden again and redraw the faint neighbors
    if (model.version !== S.seen || (!S.playing && cur && host.path[0] !== cur.iid)) { tools.tool?.cancel?.(); apply(); }
    if (!S) return;   // the tracing is gone (its import undone): apply() left it
    S.raf = requestAnimationFrame(watch);
  }

  const origClose = host.closeContext.bind(host);
  host.closeContext = () => { if (S && host.path.length <= 1) return; origClose(); };

  function enter(name) {
    const rec = list().find((x) => x.name === name) || list()[0];
    if (!rec) return false;
    if (S) leave(true);
    tools.escape?.();
    S = { rec, i: 0, playing: false, at: 0, seen: -1, timer: 0, hidden: rec.frames.map((f) => !!model.tag(f.tag)?.hidden), path: host.path.slice() };
    buildStrip();
    apply();
    if (!S) return false;
    S.raf = requestAnimationFrame(watch);
    print(t('tr.say.tracing', { name: rec.name }));
    return true;
  }
  /** Leave tracing; `restore` puts the tags, the picture lock and the pictures back as they were. */
  function leave(restore) {
    if (!S) return;
    const was = S;
    S = null;
    cancelAnimationFrame(was.raf);
    clearTimeout(was.timer);
    strip?.remove();
    strip = null;
    emptyOverlay();
    if (restore) {
      was.rec.frames.forEach((f, k) => {
        model.setTagHidden(f.tag, was.hidden[k]);
        const fr = T.findFrame(model, f), pic = fr?.def.insts.get(fr.picIid);
        if (pic) delete pic.hidden;
      });
      const folder = was.rec.folder && model.folder(was.rec.folder);
      if (folder) folder.locked = false;
      host.path = [];
      host.setSel([]);
    }
    redraw();
    host.changed?.();
  }
  function show(i) {
    if (!S) return;
    stop();
    const n = S.rec.frames.length;
    tools.tool?.cancel?.();
    S.i = ((i % n) + n) % n;
    host.path = [];
    apply();
  }

  // ---- Play ----
  function play() {
    if (!S || S.playing) return;
    tools.tool?.cancel?.();
    const rec = S.rec, n = rec.frames.length;
    S.playing = true;
    S.at = S.i;
    S.log = [];
    let due = performance.now(), shown = 0;
    const total = rec.loop === null ? n : rec.loop === 0 ? Infinity : n * (rec.loop + 1);
    apply();
    const tick = () => {
      if (!S?.playing) return;
      S.log.push({ frame: S.at, at: performance.now() });
      drawOverlay();
      syncStrip();
      due += rec.frames[S.at].delayMs;
      S.timer = setTimeout(() => {
        shown++;
        if (shown >= total) { S.log.push({ frame: -1, at: performance.now() }); stop(); return; }
        S.at = (S.at + 1) % n;
        tick();
      }, Math.max(0, due - performance.now()));
    };
    tick();
  }
  function stop() {
    if (!S?.playing) return;
    clearTimeout(S.timer);
    S.playing = false;
    S.lastLog = S.log;
    apply();
  }

  // ---- drawings ----
  const frameDef = (k) => T.findFrame(model, S.rec.frames[k]);
  function change(label, fn) {
    const folder = S.rec.folder && model.folder(S.rec.folder);
    model.change(label, fn);
    if (folder) folder.locked = true;
    apply();
    host.changed?.();
  }
  function copy(all) {
    if (!S) return 0;
    stop();
    const from = frameDef(S.i), n = S.rec.frames.length;
    if (!from || !T.hasDrawing(from.def, S.rec.frames[S.i].pic)) { print(t('tr.say.nothing')); return 0; }
    if (S.i === n - 1) { print(t('tr.say.last')); return 0; }
    const to = [];
    for (let k = S.i + 1; k < (all ? n : S.i + 2); k++) to.push(k);
    const src = from.def.id, pic = S.rec.frames[S.i].pic;
    change(t('tr.undo.copy'), (m) => { for (const k of to) T.copyDrawing(m, m.def(src), pic, m.def(frameDef(k).def.id)); });
    print(to.length === 1 ? t('tr.say.copied', { n: to[0] + 1 }) : t('tr.say.copied_all', { n: to.length }));
    return to.length;
  }
  function clear() {
    if (!S) return;
    stop();
    const cur = frameDef(S.i), pic = S.rec.frames[S.i].pic;
    if (!cur || !T.hasDrawing(cur.def, pic)) { print(t('tr.say.nothing')); return; }
    change(t('tr.undo.clear'), (m) => T.clearDrawing(m, m.def(cur.def.id), pic));
  }

  // ---- the frame strip ----
  let strip = null, ui = null;
  function buildStrip() {
    strip?.remove();
    const btn = (key, label, on, title) => el('button', { type: 'button', class: 'btn-line btn-sm-cc btn-xs-cc', data: { tr: key }, onclick: on, title: title || label, 'aria-label': title || label }, label);
    const count = (key) => {
      const s = el('select', { class: 'mc-select', data: { tr: key }, onchange: () => { S_keep[key] = Number(s.value); drawOverlay(); } }, [0, 1, 2, 3].map((k) => el('option', { value: String(k) }, String(k))));
      s.value = String(S_keep[key]);
      return s;
    };
    const strength = el('input', { type: 'range', min: '10', max: '90', data: { tr: 'strength' }, 'aria-label': t('tr.strip.strength'), oninput: () => { S_keep.strength = Number(strength.value) / 100; drawOverlay(); } });
    strength.value = String(Math.round(S_keep.strength * 100));
    const pics = el('input', { type: 'checkbox', data: { tr: 'pics' }, onchange: () => { S_keep.pics = pics.checked; apply(); } });
    pics.checked = S_keep.pics;
    ui = {
      at: el('span', { data: { tr: 'at' }, role: 'status' }),
      play: btn('play', t('tr.strip.play'), () => (S.playing ? stop() : play())),
    };
    strip = el('div', { class: 'mc-trace', role: 'toolbar', 'aria-label': t('tr.strip.h') },
      btn('prev', '◀', () => show(S.i - 1), t('tr.strip.prev')), ui.at, btn('next', '▶', () => show(S.i + 1), t('tr.strip.next')), ui.play,
      el('label', {}, t('tr.strip.before'), count('before')), el('label', {}, t('tr.strip.after'), count('after')),
      el('label', {}, t('tr.strip.strength'), strength),
      btn('copy', t('tr.strip.copy'), () => copy(false), t('tr.strip.copy.title')), btn('copyall', t('tr.strip.copyall'), () => copy(true), t('tr.strip.copyall.title')),
      btn('clear', t('tr.strip.clear'), clear), el('label', {}, pics, t('tr.strip.pics')),
      btn('save', t('tr.strip.save'), () => flipbook()), btn('done', t('tr.strip.done'), () => leave(true)));
    stage.append(strip);
  }
  function syncStrip() {
    if (!S || !strip) return;
    ui.at.textContent = t('tr.strip.frame', { n: (S.playing ? S.at : S.i) + 1, total: S.rec.frames.length });
    ui.play.textContent = S.playing ? t('tr.strip.stop') : t('tr.strip.play');
  }
  window.addEventListener('keydown', (e) => {
    if (!S || e.ctrlKey || e.metaKey || e.altKey || (e.key !== ',' && e.key !== '.')) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"], dialog') || root.querySelector('dialog[open]') || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    show((S.playing ? S.at : S.i) + (e.key === '.' ? 1 : -1));
  }, true);
  // a new or opened file: the tracing of the old one is gone with it
  doc.onOpen(() => { if (S) leave(false); textureCache.clear(); for (const rec of raw()) for (const f of rec.frames || []) if (model.images.has(f.image)) view.textures?.material('img:' + f.image); redraw(); });

  // ---- dialogs ----
  function dialog(heading, body, buttons) {
    const d = el('dialog', { class: 'mc-dialog mc-trace-dlg' });
    const form = el('form', { method: 'dialog' }, el('div', { class: 'mc-dialog-head' }, el('h2', { class: 'mc-h' }, heading)),
      el('div', { class: 'mc-dialog-text' }, body), el('div', { class: 'mc-dialog-actions' }, el('button', { type: 'submit', class: 'btn-line btn-sm-cc', value: 'cancel', formnovalidate: true }, t('tr.cancel')), buttons));
    d.append(form);
    root.append(d);
    d.addEventListener('close', () => d.remove());
    d.showModal();
    return d;
  }
  const field = (label, ...kids) => el('div', { class: 'mc-row' }, el('span', { class: 'k' }, label), kids);

  function open() {
    const have = list();
    const file = el('input', { type: 'file', accept: '.gif,image/gif', data: { tr: 'file' } });
    const msg = el('p', { class: 'mc-note', role: 'status', data: { tr: 'msg' } });
    const d = dialog(t('tr.h'), [el('p', { class: 'mc-note' }, t('tr.intro')),
      have.map((r) => el('p', {}, el('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { tr: 'continue', name: r.name }, onclick: () => { d.close(); enter(r.name); } }, t('tr.continue', { name: r.name, n: r.frames.length })))),
      field(t('tr.file'), file), msg], []);
    file.addEventListener('change', async () => {
      const f = file.files[0];
      if (!f) return;
      msg.textContent = t('tr.reading');
      await new Promise((r) => setTimeout(r, 30));
      let got;
      try { got = decode(new Uint8Array(await f.arrayBuffer())); } catch (e) { msg.textContent = t('tr.err.' + (e.code || 'bad-data')); return; }
      d.close();
      confirm(f.name.replace(/\.gif$/i, ''), got);
    });
  }
  /** The GIF's frames as PNG, one at a time: the raw pictures are never all held. */
  function decode(bytes) {
    const canvas = document.createElement('canvas');
    const c = canvas.getContext('2d');
    const pngs = [];
    const g = readGif(bytes, { onFrame: (rgba, ms, i, n, w, h) => {
      canvas.width = w; canvas.height = h;
      c.putImageData(new ImageData(rgba, w, h), 0, 0);
      let r = 0, gr = 0, b = 0, seen = 0;
      for (let k = 0; k < rgba.length; k += 4 * 7) if (rgba[k + 3]) { r += rgba[k]; gr += rgba[k + 1]; b += rgba[k + 2]; seen++; }
      const hex = (v) => Math.round(v / (seen || 1)).toString(16).padStart(2, '0');
      const url = canvas.toDataURL('image/png');
      pngs.push({ data: url.slice(url.indexOf(',') + 1), avg: '#' + hex(r) + hex(gr) + hex(b) });
    } });
    return { ...g, pngs };
  }

  function confirm(name, g) {
    const added = g.pngs.reduce((a, p, i) => (g.pngs.findIndex((q) => q.data === p.data) === i ? a + p.data.length : a), 0);
    const total = g.frames.reduce((a, f) => a + f.delayMs, 0);
    const notes = g.notes.map((x) => t('tr.note.' + x.code, { from: x.from, to: x.to, w: x.fromW, h: x.fromH, tw: x.toW, th: x.toH }));
    const width = el('input', { type: 'text', class: 'mc-input', data: { tr: 'width' } });
    width.value = formatLength(T.defaultWidth(g.width), model.units);
    const plane = el('select', { class: 'mc-select', data: { tr: 'plane' } }, el('option', { value: 'ground' }, t('tr.plane.drawing')), el('option', { value: 'camera' }, t('tr.plane.upright')));
    const err = el('p', { class: 'mc-note', role: 'alert', data: { tr: 'err' } });
    const ok = el('button', { type: 'button', class: 'btn-plot btn-sm-cc', data: { tr: 'make' } }, t('tr.make'));
    const d = dialog(t('tr.h'), [
      el('p', { class: 'mc-note', data: { tr: 'info' } }, t('tr.info', { n: g.frames.length, w: g.width, h: g.height, s: secs(total), size: mb(added) })),
      notes.map((x) => el('p', { class: 'mc-note' }, x)),
      field(t('tr.width'), width), el('p', { class: 'mc-note' }, t('tr.width.note')), field(t('tr.plane'), plane), err], [ok]);
    ok.addEventListener('click', () => {
      const w = parseLength(width.value, model.units);
      if (!(w > 0)) { err.textContent = t('tr.bad_width'); return; }
      const over = T.overBudget(model, g.pngs.map((p) => p.data));
      if (over) { err.textContent = t('tr.over.' + over); return; }
      d.close();
      make(name, g, w, plane.value);
    });
  }

  function make(name, g, width, plane) {
    if (S) leave(true);
    const have = list();
    const nm = T.freeName(model, have, name);
    const normal = tools.planeDir?.() || null;
    const axes = T.boardAxes(plane === 'camera' ? 'camera' : normal ? 'plane' : 'ground', { eye: cam.eye, target: cam.target, normal });
    let rec;
    try {
      model.change(t('tr.undo.make'), (m) => {
        const frames = g.pngs.map((p, i) => ({ image: m.addImage({ name: nm + ' ' + (i + 1) + '.png', mime: 'image/png', data: p.data, avg: p.avg }), avg: p.avg, delayMs: g.frames[i].delayMs }));   // i18n-ignore: a file name
        rec = T.buildTracing(m, { name: nm, frames, w: g.width, h: g.height, width, axes, loop: g.loop, words });
      });
    } catch (e) { print(e.message); return false; }
    if (!doc.setData('list', [...have, rec])) { model.undo(); print(t('tr.over.size')); return false; }
    host.path = [];
    enter(nm);
    ctx.zoomExtents?.();
    host.changed?.();
    return true;
  }

  // ---- the flipbook ----
  const picture = (id) => new Promise((res, rej) => {
    const im = model.images.get(id), img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error(t('tr.err.bad-data')));
    img.src = 'data:' + im.mime + ';base64,' + im.data;
  });

  /** A picture laid over three projected corners (affine): one triangle of the grid used for the camera view. */
  function triangle(g, img, src, dst) {
    const [[x0, y0], [x1, y1], [x2, y2]] = src, [a, b, c] = dst;
    const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (!det) return;
    const m = (p0, p1, p2) => [((p1 - p0) * (y2 - y0) - (p2 - p0) * (y1 - y0)) / det, ((p2 - p0) * (x1 - x0) - (p1 - p0) * (x2 - x0)) / det];
    const [ax, cx] = m(a[0], b[0], c[0]), [ay, cy] = m(a[1], b[1], c[1]);
    const grow = (p) => { const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, l = Math.hypot(p[0] - mx, p[1] - my) || 1; return [p[0] + (p[0] - mx) / l * 0.6, p[1] + (p[1] - my) / l * 0.6]; };
    g.save();
    g.beginPath();
    [a, b, c].map(grow).forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.clip();
    g.transform(ax, ay, cx, cy, a[0] - ax * x0 - cx * y0, a[1] - ay * x0 - cy * y0);
    g.drawImage(img, 0, 0);
    g.restore();
  }

  /** Draw frame k as the flipbook shows it into a canvas context. */
  async function paintFrame(g, W, H, rec, k, o) {
    const f = rec.frames[k], found = T.findFrame(model, f);
    g.clearRect(0, 0, W, H);
    if (!o.clear) { g.fillStyle = o.background; g.fillRect(0, 0, W, H); }
    let project, depth;
    if (o.view === 'camera') {
      const vp = cam.viewProj();
      project = (p) => { const q = cam.project(p, vp); return q ? [(q[0] / cam.w) * W, (q[1] / cam.h) * H] : null; };
      depth = (p) => -(cam.project(p, vp)?.[2] ?? 0);
    } else {
      project = (p) => { const d = sub(p, rec.o); return [(dot(d, rec.u) / rec.width) * W, H - (dot(d, rec.v) / rec.height) * H]; };
      depth = (p) => dot(sub(p, rec.o), normalOf(rec));
    }
    if (o.pictures) {
      const img = await picture(f.image);
      g.imageSmoothingEnabled = !o.clear;
      if (o.view !== 'camera') g.drawImage(img, 0, 0, W, H);
      else {
        const N = 12, at = (i, j) => project(add(rec.o, add(mul(rec.u, (rec.width * i) / N), mul(rec.v, (rec.height * j) / N)))), px = (i, j) => [(img.width * i) / N, img.height * (1 - j / N)];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const tri of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) {
          const dst = tri.map((c) => at(...c));
          if (dst.every(Boolean)) triangle(g, img, tri.map((c) => px(...c)), dst);
        }
      }
    }
    const d = T.collectDrawing(model, found.def, f.pic);
    const faces = d.faces.map((x) => ({ ...x, z: x.loops[0].reduce((a, p) => a + depth(p), 0) / x.loops[0].length })).sort((a, b) => a.z - b.z);
    for (const face of faces) {
      g.beginPath();
      for (const l of face.loops) { const pts = l.map(project); if (pts.some((p) => !p)) continue; pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); }
      g.fillStyle = paintHex(face.color) || '#ffffff';
      g.fill('evenodd');
    }
    g.strokeStyle = '#141a22';
    g.lineWidth = Math.max(2, W / 250);
    g.lineCap = 'round';
    g.beginPath();
    for (const [a, b] of d.segs) { const p = project(a), q = project(b); if (p && q) { g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); } }
    g.stroke();
  }

  /** opts { format 'gif' | 'mp4', pictures, background, clear, scale, view 'straight' | 'camera', delayMs (null: the file's), loop, name } → { blob, ext, w, h, delays, seconds } */
  async function makeFlipbook(opts) {
    const o = { format: 'gif', pictures: true, background: '#ffffff', clear: false, scale: 1, view: 'straight', delayMs: null, loop: true, ...opts };
    const rec = (S && S.rec) || list().find((x) => x.name === o.name) || list()[0];
    if (!rec) throw new Error(t('tr.say.none'));
    if (o.format !== 'gif') o.clear = false;
    let W = Math.max(2, Math.round(rec.w * o.scale)), H = o.view === 'camera' ? Math.max(2, Math.round((W * cam.h) / cam.w)) : Math.max(2, Math.round(rec.h * o.scale));
    if (o.format === 'mp4') { W = even(W); H = even(H); }
    const canvas = el('canvas', { width: W, height: H });
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const delays = rec.frames.map((f) => o.delayMs || f.delayMs);
    const n = rec.frames.length;
    if (o.format === 'mp4') {
      const plan = T.videoPlan(delays);
      const sink = await createVideoSink({ kind: 'mp4', w: W, h: H, fps: plan.fps, app: 'ModelCraft' });
      let at = 0;
      try {
        for (let k = 0; k < n; k++) {
          await paintFrame(g, W, H, rec, k, o);
          for (let c = 0; c < plan.counts[k]; c++) await sink.add(canvas, at++);
        }
        const r = await sink.finish();
        return { blob: r.blob, ext: 'mp4', w: W, h: H, delays, seconds: plan.seconds };
      } catch (e) { sink.abort(); throw e; }
    }
    // GIF in two passes, so no more than a sample of the pixels is ever held: first choose the colors, then write
    const step = Math.max(1, Math.ceil((W * H * n) / 4e6)) | 1;
    const samples = [];
    for (let k = 0; k < n; k++) {
      await paintFrame(g, W, H, rec, k, o);
      const px = g.getImageData(0, 0, W, H).data;
      const some = [], seen = new Set();
      for (let i = 0; i < px.length; i += 4) {
        const key = ((px[i] >> 3) << 11) | ((px[i + 1] >> 3) << 6) | ((px[i + 2] >> 3) << 1) | (px[i + 3] >= 128 ? 1 : 0);
        if ((i / 4) % step === 0 || !seen.has(key)) { seen.add(key); some.push(px[i], px[i + 1], px[i + 2], px[i + 3]); }
      }
      samples.push(Uint8ClampedArray.from(some));
    }
    const palette = gifPalette(samples, { transparent: o.clear });
    const enc = gifEncoder({ w: W, h: H, palette, delayMs: delays[0], loop: o.loop ? 0 : null, transparent: o.clear });
    for (let k = 0; k < n; k++) {
      await paintFrame(g, W, H, rec, k, o);
      enc.add(g.getImageData(0, 0, W, H).data, delays[k]);
      if (k % 8 === 7) await new Promise((r) => setTimeout(r, 0));
    }
    return { blob: new Blob([enc.finish()], { type: 'image/gif' }), ext: 'gif', w: W, h: H, delays, seconds: delays.reduce((a, d) => a + d, 0) / 1000 };
  }

  function flipbook() {
    stop();
    const rec = (S && S.rec) || list()[0];
    if (!rec) { print(t('tr.say.none')); return; }
    const sel = (key, items) => el('select', { class: 'mc-select', data: { tr: key } }, items.map(([v, label]) => el('option', { value: v }, label)));
    const format = sel('format', [['gif', 'GIF'], ['mp4', 'MP4']]);
    const what = sel('what', [['over', t('tr.save.over')], ['mine', t('tr.save.mine')]]);
    const bg = el('input', { type: 'color', data: { tr: 'bg' }, value: '#ffffff' });
    const clearBox = el('input', { type: 'checkbox', data: { tr: 'seethrough' } });
    const size = sel('size', [['1', t('tr.save.size.own')], ['0.5', '×0.5'], ['2', '×2']]);
    const viewSel = sel('view', [['straight', t('tr.save.view.straight')], ['camera', t('tr.save.view.camera')]]);
    const timing = sel('timing', [['file', t('tr.save.timing.file')], ['typed', t('tr.save.timing.typed')]]);
    const delay = el('input', { type: 'number', class: 'mc-input', min: '20', max: '60000', step: '10', data: { tr: 'delay' } });
    delay.value = String(rec.frames[0].delayMs);
    const loop = el('input', { type: 'checkbox', data: { tr: 'loop' } });
    loop.checked = rec.loop !== null;
    const mp4Note = el('p', { class: 'mc-note', data: { tr: 'mp4note' } });
    const err = el('p', { class: 'mc-note', role: 'alert', data: { tr: 'err' } });
    const ok = el('button', { type: 'button', class: 'btn-plot btn-sm-cc', data: { tr: 'write' } }, t('tr.save.write'));
    const sync = () => {
      const gif = format.value === 'gif';
      clearBox.disabled = !gif;
      if (!gif) clearBox.checked = false;
      bg.disabled = clearBox.checked;
      delay.disabled = timing.value !== 'typed';
      loop.disabled = !gif;
    };
    for (const x of [format, clearBox, timing]) x.addEventListener('change', sync);
    const d = dialog(t('tr.save.h'), [
      field(t('tr.save.format'), format), mp4Note, field(t('tr.save.what'), what), field(t('tr.save.bg'), bg),
      el('p', {}, el('label', {}, clearBox, ' ', t('tr.save.clear'))), field(t('tr.save.size'), size), field(t('tr.save.view'), viewSel),
      field(t('tr.save.timing'), timing, delay), el('p', {}, el('label', {}, loop, ' ', t('tr.save.loop'))), err], [ok]);
    sync();
    videoSupport(even(rec.w), even(rec.h), 30).then((s) => {
      if (s.mp4) return;
      format.querySelector('option[value="mp4"]').disabled = true;
      mp4Note.textContent = t('tr.save.no_mp4');
    });
    ok.addEventListener('click', async () => {
      const ms = timing.value === 'typed' ? Math.round(Number(delay.value) / 10) * 10 : null;
      if (ms !== null && !(ms >= 20 && ms <= 60000)) { err.textContent = t('tr.save.bad_delay'); return; }
      ok.disabled = true;
      err.textContent = t('tr.save.working');
      try {
        const r = await makeFlipbook({ format: format.value, pictures: what.value === 'over', background: bg.value, clear: clearBox.checked, scale: Number(size.value), view: viewSel.value, delayMs: ms, loop: loop.checked });
        d.close();
        download(r.blob, (base() || rec.name) + '-flipbook.' + r.ext, r.blob.type);
        print(t('tr.save.done', { n: rec.frames.length, w: r.w, h: r.h, s: r.seconds.toFixed(2) }));
      } catch (e) { ok.disabled = false; err.textContent = e.message === 'no-encoder' ? t('tr.save.no_mp4') : t('tr.save.failed', { why: e.message }); }
    });
  }

  const api = {
    open, list, enter, show, play, stop, copy, clear, flipbook, makeFlipbook, done: () => leave(true), step: (d) => S && show(S.i + d),
    state: () => (S ? { name: S.rec.name, i: S.i, playing: S.playing, n: S.rec.frames.length, rec: S.rec, log: S.playing ? S.log : S.lastLog || [], overlay: group.children.map((o) => o.userData.trace) } : null),
  };
  return api;
}
