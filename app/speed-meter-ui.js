/* SPDX-License-Identifier: Apache-2.0 */
/**
 * speed-meter-ui.js: the Speed meter's box in a corner of the 3D view (0.13 MW.117; the numbers are speed-meter.js).
 *
 *   const sm = mountSpeedMeter({ view, stage, t, print, button, on, onChange })
 *   sm.set(true | false)   show or hide; sm.isOn()
 *
 * While shown, view.onFrame times each drawn frame (the view draws only when asked; the meter starts no loop of its own) and one
 * timer, twice a second, fills the lines: renderer.info.render (triangles, draw calls of the last frame) and renderer.info.memory
 * (geometries, textures). The memory figure walks the scene at most once every 2 s and is an estimate of what the model's buffers
 * and textures hold, never what the card uses. Nothing here calls view.invalidate(): the box must not measure itself. When
 * hidden the hook is unset and the timer stopped. The box ignores the pointer except on its two buttons.
 */
import { Meter, memoryEstimate, bytesText } from './speed-meter.js';

const REFRESH_MS = 500, MEMORY_MS = 2000, W = 120, H = 28;
const SVG = 'http://www.w3.org/2000/svg';

/** Walks a three.js scene once: the geometries (each buffer once) and textures, as memoryEstimate wants them. */
export function sceneMemory(scene) {
  const seenBuf = new Set(), seenTex = new Set(), geometries = [], textures = [];
  const bufOf = (a) => (a && a.isInterleavedBufferAttribute ? a.data?.array : a?.array);
  const addBuf = (arr, into) => { if (arr && arr.length != null && arr.BYTES_PER_ELEMENT && !seenBuf.has(arr)) { seenBuf.add(arr); into.push({ count: arr.length, itemSize: 1, bytesPerElement: arr.BYTES_PER_ELEMENT }); } };
  const addTex = (tex) => {
    if (!tex || !tex.isTexture || seenTex.has(tex)) return;
    seenTex.add(tex);
    const im = tex.image || (tex.source && tex.source.data);
    const w = im?.width ?? im?.videoWidth ?? 0, h = im?.height ?? im?.videoHeight ?? 0;
    if (w > 0 && h > 0) textures.push({ width: w, height: h, mipmaps: !!tex.generateMipmaps && tex.minFilter !== 1003 && tex.minFilter !== 1006, bytesPerPixel: 4 });
  };
  const seenGeo = new Set();
  scene.traverse((o) => {
    const g = o.geometry;
    if (g && !seenGeo.has(g)) {
      seenGeo.add(g);
      const attrs = [];
      for (const name of Object.keys(g.attributes || {})) addBuf(bufOf(g.attributes[name]), attrs);
      let indexCount = 0, indexBytes = 0;
      if (g.index?.array && !seenBuf.has(g.index.array)) { seenBuf.add(g.index.array); indexCount = g.index.array.length; indexBytes = g.index.array.BYTES_PER_ELEMENT; }
      geometries.push({ attributes: attrs, indexCount, indexBytes });
    }
    if (o.isInstancedMesh && o.instanceMatrix) { const a = []; addBuf(o.instanceMatrix.array, a); if (a.length) geometries.push({ attributes: a }); }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) for (const k of Object.keys(m)) { const v = m[k]; if (v && v.isTexture) addTex(v); }
  });
  addTex(scene.background); addTex(scene.environment);
  return { geometries, textures };
}

export function mountSpeedMeter({ view, stage, t, print, button, on = false, onChange }) {
  const meter = Meter();
  let box = null, timer = 0, shown = false, lastMem = null, memAt = -1e9, noInfoSaid = false;
  const els = {};
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function build() {
    box = el('section', 'mc-speed'); box.setAttribute('data-speed-meter-box', ''); box.setAttribute('aria-label', t('speed.meter.aria'));
    const head = el('div', 'mc-speed-head');
    head.append(el('span', 'mc-speed-h', t('speed.meter.h')));
    const copy = el('button', 'mc-speed-btn btn-line btn-xs-cc', t('speed.meter.copy')); copy.type = 'button'; copy.setAttribute('data-speed-copy', ''); copy.title = t('speed.meter.copy.title');
    const close = el('button', 'mc-speed-btn btn-icon-cc', ''); close.type = 'button'; close.setAttribute('data-speed-close', ''); close.title = close.ariaLabel = t('speed.meter.close');
    const x = el('i', 'bi bi-x-lg'); x.setAttribute('aria-hidden', 'true'); close.append(x);
    head.append(copy, close);
    const list = el('dl', 'mc-speed-list');
    for (const [k, label] of [['fps', 'speed.meter.fps'], ['worst', 'speed.meter.worst'], ['tris', 'speed.meter.tris'], ['calls', 'speed.meter.calls'], ['geos', 'speed.meter.geos'], ['texs', 'speed.meter.texs'], ['mem', 'speed.meter.mem']]) {
      const dt = el('dt', '', t(label)), dd = el('dd', '', '–'); dd.setAttribute('data-speed', k);
      els[k] = dd; list.append(dt, dd);
    }
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'mc-speed-graph'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t('speed.meter.graph'));
    const path = document.createElementNS(SVG, 'path'); path.setAttribute('fill', 'none'); path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '1');
    svg.append(path); els.path = path; els.svg = svg;
    box.append(head, list, svg);
    copy.addEventListener('click', () => doCopy());
    close.addEventListener('click', () => api.set(false, true));
    stage.append(box);
  }

  let lines = [];
  function refresh() {
    if (!shown) return;
    const now = performance.now(), r = meter.read(now);
    const dash = '–', n = (x) => (x == null ? dash : Number(x).toLocaleString());
    const info = view.renderer?.info;
    if (!info && !noInfoSaid) { noInfoSaid = true; print?.(t('speed.meter.noinfo')); }
    if (r.state === 'resting') { els.fps.textContent = t('speed.meter.resting'); els.fps.className = ''; els.fps.title = t('speed.meter.resting.title'); }
    else {
      const f = r.fps, cls = f == null ? '' : f < 15 ? 'mc-speed-bad' : f < 30 ? 'mc-speed-warn' : '';
      els.fps.textContent = f == null ? dash : t('speed.meter.fps.value', { n: f.toFixed(0) });
      els.fps.className = cls;
      els.fps.title = f == null ? '' : f < 15 ? t('speed.meter.fps.bad') : f < 30 ? t('speed.meter.fps.warn') : t('speed.meter.fps.good');
    }
    els.worst.textContent = r.worstMs > 0 ? t('speed.meter.ms', { n: r.worstMs.toFixed(1) }) : dash;
    els.tris.textContent = info ? n(info.render.triangles) : dash;
    els.calls.textContent = info ? n(info.render.calls) : dash;
    els.geos.textContent = info ? n(info.memory.geometries) : dash;
    els.texs.textContent = info ? n(info.memory.textures) : dash;
    if (view.scene && now - memAt >= MEMORY_MS) { memAt = now; try { lastMem = memoryEstimate(sceneMemory(view.scene)); } catch { lastMem = null; } }
    els.mem.textContent = lastMem ? t('speed.meter.mem.value', { n: bytesText(lastMem.total, t) }) : t('speed.meter.mem.none');
    // sparkline: frame times, the tallest 100 ms or the slowest, whichever is larger
    const g = r.graph, top = Math.max(100, ...g);
    els.path.setAttribute('d', g.length < 2 ? '' : g.map((v, i) => `${i ? 'L' : 'M'}${(i / (g.length - 1) * W).toFixed(1)} ${(H - 1 - Math.min(v, top) / top * (H - 2)).toFixed(1)}`).join(''));
    lines = [
      `${t('speed.meter.fps')}: ${els.fps.textContent}`, `${t('speed.meter.worst')}: ${els.worst.textContent}`,
      `${t('speed.meter.tris')}: ${els.tris.textContent}`, `${t('speed.meter.calls')}: ${els.calls.textContent}`,
      `${t('speed.meter.geos')}: ${els.geos.textContent}`, `${t('speed.meter.texs')}: ${els.texs.textContent}`, `${t('speed.meter.mem')}: ${els.mem.textContent}`,
    ];
  }

  async function rendererName() {
    try { const { machine } = await import('./compute-mc.js'); const { facts } = await machine(); return facts?.webgl2?.renderer || facts?.gpu?.description || facts?.gpu?.device || ''; } catch { return ''; }
  }
  const appVersion = () => { try { return new URL(import.meta.url).pathname.split('/').filter(Boolean).slice(-2, -1)[0] || ''; } catch { return ''; } };

  async function doCopy() {
    refresh();
    // i18n-ignore: a template of keyed words, the app name, version and renderer name; no bare words
    const head = `${t('speed.meter.h')} – ModelCraft ${appVersion()} – ${(await rendererName()) || t('speed.meter.renderer.unknown')}`;
    const text = [head, ...lines].join('\n');
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* nothing more to try */ }
      ta.remove();
    }
    print?.(t('speed.meter.copied'));
  }

  const api = {
    isOn: () => shown,
    set(v, say) {
      v = !!v;
      if (v === shown) { button?.setAttribute('aria-checked', String(shown)); return; }
      shown = v;
      button?.setAttribute('aria-checked', String(shown));
      if (shown) {
        if (!box) build();
        box.hidden = false; meter.reset(); memAt = -1e9; noInfoSaid = false;
        view.onFrame = (a, b) => meter.frame(a, b);
        timer = setInterval(refresh, REFRESH_MS);
        refresh();
        if (say) print?.(t('speed.meter.on'));
      } else {
        view.onFrame = null; clearInterval(timer); timer = 0;
        if (box) box.hidden = true;
        if (say) print?.(t('speed.meter.off'));
      }
      onChange?.(shown);
    },
  };
  button?.addEventListener('click', () => { document.querySelectorAll('details.mc-menu[open]').forEach((d) => { d.open = false; }); api.set(!shown, true); });
  if (on) api.set(true);
  return api;
}
