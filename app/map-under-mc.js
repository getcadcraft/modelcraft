/* SPDX-License-Identifier: Apache-2.0 */
/**
 * map-under-mc.js — "Map under the model…" (roadmap MW.534), ModelCraft's side: the dialog, the tiles, the picture over the flat
 * square in the view, the credit line and what goes in the file. The sizes and the model part are map-under.js.
 *
 * Network: tiles are asked only when the person presses "Place the map" or "Load the map", or when a file is opened whose map
 * comes from a server this computer has placed a map from before (so a file from someone else cannot make the app call a server
 * by itself). No cookies, no referrer. There is no built-in map source: the person gives the tile address.
 *
 *   mountMapUnder({ root, stage, model, view, t, print, origin, afterPlace, afterHistory, focusView })
 *     → { open(), toJSON(), load(raw), state(), record() }
 */
import * as THREE from 'three';
import * as B from './basemap.js';
import { el } from './ui-util.js';
import { parseLength, formatLength } from './units.js';
import { planSquare, placeSquare, placedKeys, shownSquares, readRecords, cleanRecord, newKey, estimateKeptBytes, MIN_SIDE, MAX_SIDE, DEFAULT_SIDE, MAX_LAT, MAX_ZOOM } from './map-under.js';

const STORE = 'cc-mc-mapunder';   // this computer's last tile address and credit, and the servers it placed maps from
const ACTIVE = 6;
const FETCH_OPTS = { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'default' };
const PLAIN = '#d8d9d3';

const memory = () => { try { const s = JSON.parse(localStorage.getItem(STORE)) || {}; return { url: String(s.url || ''), credit: String(s.credit || ''), hosts: Array.isArray(s.hosts) ? s.hosts.filter((h) => typeof h === 'string') : [] }; } catch { return { url: '', credit: '', hosts: [] }; } };
const hostOf = (url) => { try { return new URL(url.replace(/\{-?\w+\}/g, '0')).host; } catch { return ''; } };
function remember(rec) {
  const m = memory(), h = hostOf(rec.url);
  try { localStorage.setItem(STORE, JSON.stringify({ url: rec.url, credit: rec.credit, hosts: [h, ...m.hosts.filter((x) => x !== h)].slice(0, 20) })); } catch { /* private window or storage full */ }
}
const mb = (bytes) => (bytes < 104857.6 ? (Math.max(1, Math.round(bytes / 1024)) + ' KB') : (bytes / 1048576).toFixed(1) + ' MB');

/** One tile → an ImageBitmap; throws an Error with `.status` for an HTTP answer. */
async function fetchTile(url, signal) {
  const r = await fetch(url, { ...FETCH_OPTS, signal });
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });   // i18n-ignore: reworded by why()
  const type = (r.headers.get('content-type') || '').toLowerCase();
  if (!type.startsWith('image/')) throw Object.assign(new Error('not a picture'), { notPicture: true });   // i18n-ignore: reworded by why()
  return createImageBitmap(await r.blob());
}

/**
 * The square's picture from the tiles → { canvas, got, total, plan, error }. A server with no level that fine answers 404 for
 * every tile: the next coarser level is asked (up to four times).
 */
export async function joinTiles(rec, { signal, progress = () => {} } = {}) {
  let maxZoom = MAX_ZOOM;
  for (let tries = 0; ; tries++) {
    const plan = planSquare(rec, { maxZoom });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = plan.px;
    const g = canvas.getContext('2d');
    g.fillStyle = PLAIN; g.fillRect(0, 0, plan.px, plan.px);
    g.imageSmoothingQuality = 'high';
    let next = 0, done = 0, got = 0, error = null, dead = 0;
    const one = async () => {
      while (next < plan.tiles.length) {
        const tl = plan.tiles[next++];
        if (signal?.aborted) throw new DOMException('stopped', 'AbortError');
        if (dead >= 8 && !got) return;   // nothing comes back: do not ask for hundreds more
        try {
          const img = await fetchTile(B.xyzUrl(rec.url, plan.z, tl.x, tl.y), signal);
          // whole-pixel edges with half a pixel of overlap, so no hairline shows between neighbours
          g.drawImage(img, tl.u, tl.v, tl.w + 0.5, tl.h + 0.5);
          img.close?.(); got++;
        } catch (e) { if (e?.name === 'AbortError') throw e; error = e; dead++; }
        progress(++done, plan.tiles.length);
      }
    };
    await Promise.all(Array.from({ length: ACTIVE }, one));
    if (!got && error?.status === 404 && tries < 4 && plan.z > 0) { maxZoom = plan.z - 1; continue; }
    return { canvas, got, total: plan.tiles.length, plan, error };
  }
}

export function mountMapUnder({ root, stage, model, view, t, print, origin = () => null, afterPlace = () => {}, afterHistory = () => {}, focusView = () => {} }) {
  const records = new Map();     // key → record, kept for undo and redo of this session
  const pictures = new Map();    // key → { status: 'loading'|'ok'|'off'|'ask'|'none', tex, note }
  const meshes = new Map();      // placement index → mesh
  const group = new THREE.Group(); group.name = 'map-under';
  view.scene.add(group);
  let squares = [], seenVersion = -1, noteEl = null, noteKey = '';

  const why = (e) => (e?.status ? t('mapunder.err.status', { status: e.status }) : e?.notPicture ? t('mapunder.err.not_picture') : navigator.onLine === false ? t('mapunder.err.offline') : t('mapunder.err.unreachable'));

  function textureOf(source) {
    const tex = source instanceof HTMLCanvasElement ? new THREE.CanvasTexture(source) : new THREE.Texture(source);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
    return tex;
  }
  function setPicture(key, p) {
    pictures.get(key)?.tex?.dispose();
    pictures.set(key, p);
    seenVersion = -1;
    view.invalidate();
  }

  /** Fetch (or read back) the picture of a square that is shown and has none yet. */
  async function load(key, { asked = false } = {}) {
    const rec = records.get(key);
    if (!rec) { setPicture(key, { status: 'none', note: t('mapunder.note.no_source') }); return; }
    if (rec.picture) {
      setPicture(key, { status: 'loading' });
      const img = new Image();
      img.onload = () => setPicture(key, { status: 'ok', tex: textureOf(img) });
      img.onerror = () => setPicture(key, { status: 'off', note: t('mapunder.note.bad_picture') });
      img.src = rec.picture;
      return;
    }
    if (!asked && !memory().hosts.includes(hostOf(rec.url))) { setPicture(key, { status: 'ask', note: t('mapunder.note.ask', { host: hostOf(rec.url) }) }); return; }
    setPicture(key, { status: 'loading', note: t('mapunder.note.loading') });
    try {
      const r = await joinTiles(rec);
      if (!r.got) { setPicture(key, { status: 'off', note: t('mapunder.note.not_loaded', { why: why(r.error) }) }); print(pictures.get(key).note); return; }
      if (asked) remember(rec);
      setPicture(key, { status: 'ok', tex: textureOf(r.canvas), note: r.got < r.total ? t('mapunder.note.holes', { n: r.total - r.got, total: r.total }) : '' });
    } catch (e) { setPicture(key, { status: 'off', note: t('mapunder.note.not_loaded', { why: why(e) }) }); }
  }

  /** Called before every frame of the view: the pictures follow their squares (moved, hidden, deleted, undone). */
  function sync() {
    if (model.version !== seenVersion) {
      seenVersion = model.version;
      squares = shownSquares(model);
      for (const s of squares) if (!pictures.has(s.key)) queueMicrotask(() => { if (!pictures.has(s.key)) load(s.key); });
    }
    const wire = view.style?.mode === 'wire';
    let n = 0;
    const credits = [];
    let note = null;
    for (const s of squares) {
      const rec = records.get(s.key), pic = pictures.get(s.key);
      if (pic?.note && !note) note = { key: s.key, text: pic.note, button: pic.status === 'off' || pic.status === 'ask' };
      if (wire || !rec || pic?.status !== 'ok') continue;
      let mesh = meshes.get(n);
      if (!mesh) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
        geo.setIndex([0, 1, 2, 0, 2, 3]);
        // drawn before the faces, which are pushed back a little (view3d.js), so the picture covers its own square and lines stay on top
        mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }));
        mesh.renderOrder = -1; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
        mesh.userData.mapUnder = true;
        group.add(mesh); meshes.set(n, mesh);
      }
      const h = rec.side / 2, a = mesh.geometry.attributes.position;
      if (mesh.userData.shape !== rec.side + ':' + rec.height) {
        [[-h, -h], [h, -h], [h, h], [-h, h]].forEach(([x, y], i) => a.setXYZ(i, x, y, rec.height));
        a.needsUpdate = true; mesh.geometry.computeBoundingSphere(); mesh.userData.shape = rec.side + ':' + rec.height;
      }
      if (mesh.material.map !== pic.tex) { mesh.material.map = pic.tex; mesh.material.needsUpdate = true; }
      mesh.material.clippingPlanes = view.clip || null;
      mesh.matrix.fromArray(s.m); mesh.matrixWorldNeedsUpdate = true; mesh.visible = true;
      if (rec.credit) credits.push(rec.credit);
      n++;
    }
    for (const [i, mesh] of meshes) if (i >= n) mesh.visible = false;
    view.credit = [...new Set(credits)].join('; ');
    showNote(note);
  }

  function showNote(note) {
    const key = note ? note.key + '|' + note.text : '';
    if (key === noteKey) return;
    noteKey = key;
    noteEl?.remove(); noteEl = null;
    if (!note) return;
    noteEl = el('div', { className: 'mc-mapunder-note', role: 'status', 'data-mapunder-note': '' }, el('span', {}, note.text));
    if (note.button) noteEl.append(el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', 'data-mapunder-load': '', onclick: () => load(note.key, { asked: true }) }, t('mapunder.note.load')));
    stage.append(noteEl);
  }

  // ---------------------------------------------------------------- the dialog
  /** The record of the square that is in the model now, or null. */
  function record() {
    const keys = placedKeys(model);
    for (const k of keys) if (records.has(k)) return records.get(k);
    return null;
  }

  function open() {
    root.querySelector('[data-mapunder-dialog]')?.remove();
    const was = record(), site = origin(), mem = memory();
    const field = (name, label, value, attrs = {}) => {
      const input = el('input', { type: 'text', className: 'field-cc', id: 'mc-mu-' + name, ['data-mu-' + name]: '', value, autocomplete: 'off', spellcheck: false, ...attrs });
      return { input, row: el('label', { className: 'mc-field' }, el('span', {}, label), input) };
    };
    const at = was ? { lat: was.lat, lon: was.lon } : site;
    const lat = field('lat', t('mapunder.lat'), at ? String(at.lat) : '', { inputMode: 'decimal' });
    const lon = field('lon', t('mapunder.lon'), at ? String(at.lon) : '', { inputMode: 'decimal' });
    const url = field('url', t('mapunder.url'), was?.url ?? mem.url, { placeholder: 'https://tiles.example.org/{z}/{x}/{y}.png' });
    const credit = field('credit', t('mapunder.credit'), was?.credit ?? mem.credit);
    const side = field('side', t('mapunder.side'), String(was?.side ?? DEFAULT_SIDE), { inputMode: 'decimal' });
    const height = field('height', t('mapunder.height'), formatLength(was?.height ?? 0, model.units), { 'data-comma': '' });   // MW.1746
    const keep = el('input', { type: 'checkbox', 'data-mu-keep': '', id: 'mc-mu-keep' });
    keep.checked = was?.keep === true;
    const size = el('p', { className: 'mc-note', 'data-mu-size': '' });
    const err = el('p', { className: 'mc-note mc-mapunder-err', role: 'alert', 'data-mu-err': '' });
    const busy = el('p', { className: 'mc-note', role: 'status', 'data-mu-busy': '' });
    let running = null;

    const num = (s) => { const v = String(s).trim().replace(/−/g, '-').replace(',', '.'); return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : NaN; };
    const sideValue = () => parseLength(side.input.value, 'm');
    /** The dialog's fields → { rec } or { error }. */
    const read = () => {
      const la = num(lat.input.value), lo = num(lon.input.value), s = sideValue(), h = parseLength(height.input.value, model.units);
      if (!(Math.abs(la) <= MAX_LAT)) return { error: t('mapunder.err.lat', { max: MAX_LAT }) };
      if (!(Math.abs(lo) <= 180)) return { error: t('mapunder.err.lon') };
      let template;
      try { template = B.checkTemplate(url.input.value); } catch (e) { return { error: e.message }; }
      if (s === null || !(s >= MIN_SIDE - 1e-6 && s <= MAX_SIDE + 1e-6)) return { error: t('mapunder.err.side', { min: MIN_SIDE, max: MAX_SIDE }) };
      if (h === null || Math.abs(h) > 1e5) return { error: t('mapunder.err.height') };
      return { rec: { key: newKey(), lat: la, lon: lo, side: Math.min(MAX_SIDE, Math.max(MIN_SIDE, s)), height: h, url: template, credit: B.clean(credit.input.value, 300), keep: false, picture: '' } };
    };
    const estimate = () => {
      const la = num(lat.input.value), s = sideValue();
      if (!(Math.abs(la) <= MAX_LAT) || !(s >= MIN_SIDE && s <= MAX_SIDE)) { size.textContent = ''; return; }
      const p = planSquare({ lat: la, lon: num(lon.input.value) || 0, side: s });
      size.textContent = t(keep.checked ? 'mapunder.size.keep' : 'mapunder.size.fetch', { px: p.px, mb: mb(estimateKeptBytes(p.px)), tiles: p.tiles.length, res: (p.metresPerPixel).toFixed(2) });
    };
    for (const f of [lat, lon, side]) f.input.addEventListener('input', estimate);
    keep.addEventListener('change', estimate);

    const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', 'data-mu-place': '' }, t(was ? 'mapunder.replace' : 'mapunder.place'));
    const form = el('form', { method: 'dialog' },
      el('div', { className: 'mc-dialog-head dlg-head-cc' }, el('h2', { className: 'mc-h', id: 'mc-mu-h' }, t('mapunder.title'))),
      el('div', { className: 'dlg-body-cc' },
        el('p', { className: 'mc-note' }, t(was ? 'mapunder.lead.replace' : site ? 'mapunder.lead.site' : 'mapunder.lead')),
        lat.row, lon.row, url.row, el('p', { className: 'mc-note' }, t('mapunder.url.help')), credit.row, side.row, height.row,
        el('label', { className: 'mc-mapunder-keep' }, keep, ' ', t('mapunder.keep')),
        el('p', { className: 'mc-note' }, t('mapunder.keep.help')), size, busy, err),
      el('div', { className: 'mc-dialog-foot dlg-foot-cc' },
        el('button', { type: 'button', className: 'btn-line btn-sm-cc', 'data-mu-cancel': '', onclick: () => dlg.close() }, t('app.btn.cancel')), ok));
    const dlg = el('dialog', { className: 'mc-dialog mc-mapunder', 'aria-labelledby': 'mc-mu-h', 'data-mapunder-dialog': '' }, form);

    async function place() {
      err.textContent = ''; busy.textContent = '';
      const r = read();
      if (!r.rec) { err.textContent = r.error; return; }
      const rec = r.rec, ctrl = new AbortController();
      running = ctrl; ok.disabled = true;
      let res, data = '';
      try {
        busy.textContent = t('mapunder.busy', { done: 0, total: planSquare(rec).tiles.length });
        res = await joinTiles(rec, { signal: ctrl.signal, progress: (done, total) => { busy.textContent = t('mapunder.busy', { done, total }); } });
        if (!res.got) { err.textContent = t('mapunder.err.nothing', { why: why(res.error) }); return; }
        if (keep.checked) {
          if (res.got < res.total) { err.textContent = t('mapunder.err.keep_holes', { n: res.total - res.got, total: res.total }); return; }
          data = res.canvas.toDataURL('image/jpeg', 0.85);
          if (!B.checkImageData(data)) { err.textContent = t('mapunder.err.keep_big', { mb: mb(B.MAX_IMAGE_BYTES) }); return; }
          rec.keep = true; rec.picture = data;
        }
        if (ctrl.signal.aborted) return;
        const clean = cleanRecord(rec);
        if (!clean) { err.textContent = t('mapunder.err.height'); return; }
        const empty = model.context([]).def.faces.size === 0 && model.context([]).def.insts.size === 0;
        records.set(clean.key, clean);
        setPicture(clean.key, { status: 'ok', tex: textureOf(res.canvas), note: res.got < res.total ? t('mapunder.note.holes', { n: res.total - res.got, total: res.total }) : '' });
        try { model.change(t('mapunder.undo'), (m) => placeSquare(m, clean, t('mapunder.name'))); }
        catch (e) { err.textContent = e.message; records.delete(clean.key); return; }
        remember(clean);
        afterHistory();
        dlg.close();
        afterPlace({ empty });
        print(t('mapunder.done', { side: formatLength(clean.side, model.units) }) + (clean.keep ? ' ' + t('mapunder.done.kept', { mb: mb(clean.picture.length) }) : ''));
      } catch (e) {
        if (e?.name !== 'AbortError') err.textContent = t('mapunder.err.failed', { why: String(e?.message || e).slice(0, 160) });
      } finally { running = null; ok.disabled = false; busy.textContent = ''; }
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!running) place(); });
    dlg.addEventListener('close', () => { running?.abort(); dlg.remove(); focusView(); });
    root.append(dlg);
    dlg.showModal();
    (at ? url.input : lat.input).focus();
    estimate();
  }

  // ---------------------------------------------------------------- the file
  return {
    open,
    record,
    /** The file's `mapUnder`, or null when no map square is in the model. */
    toJSON() {
      const maps = [...placedKeys(model)].map((k) => records.get(k)).filter(Boolean);
      return maps.length ? { v: 1, maps } : null;
    },
    /** A newly opened file's `mapUnder` (untrusted), or null for a new model. */
    load(raw) {
      for (const p of pictures.values()) p.tex?.dispose();
      records.clear(); pictures.clear(); squares = []; seenVersion = -1;
      for (const r of readRecords(raw)) records.set(r.key, r);
      for (const mesh of meshes.values()) mesh.visible = false;
      view.credit = ''; showNote(null);
      view.invalidate();
    },
    sync,
    /** For the browser test: what is drawn. */
    state: () => ({
      squares: squares.map((s) => ({ key: s.key, status: pictures.get(s.key)?.status ?? null, note: pictures.get(s.key)?.note || '', px: pictures.get(s.key)?.tex?.image?.width || 0 })),
      meshes: [...meshes.values()].filter((m) => m.visible).length, credit: view.credit || '',
    }),
  };
}
