/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bake-maps-dialog.js — Bake maps… in the UV workspace (0.14 MW.596). One <dialog>: the detailed mesh (any other mesh of the
 * model), the UV set of the simple mesh (the second when it has one), size 512–4096, which maps (normal, occlusion, color),
 * rays for the occlusion, margin. Bake closes the dialog and runs on the shell's working card (app-busy.js: ring, stage, progress,
 * Stop) with the sums in a worker of the page's pool (mesh/bake-job.js, 0.15 MW.633: the page stays free); Stop brings the dialog
 * back as it was. The pictures (PNG) are kept in the model like imported ones and set on the simple mesh — normal and occlusion as
 * its maps (def.maps), color as the paint of its faces — in one undo step. Color is baked only into the first UV set (the paint of
 * the faces is read through it). No pool (a browser without workers) = the same sums here, the card kept, Stop between bursts.
 *   openBakeDialog({host, root, defId, tool}) → dialog | null
 */
import { el } from './ui-util.js';
import { bakePack, bakeCore, bakeError, BAKE } from './mesh/bake-maps.js';
import { imagePaint } from './model.js';

const SIZES = [512, 1024, 2048, 4096];
const BAKE_JOB = new URL('./mesh/bake-job.js', import.meta.url).href;
let poolP = null;
const jobPool = () => (poolP ||= import('./compute/runtime.js').then((r) => r.pagePool()).catch(() => null));
const mem = { size: 1024, rays: BAKE.def.rays, margin: BAKE.def.margin, normal: true, ao: true, color: true };

/** RGBA bytes (rows top first) → base64 PNG. */
async function png(rgba, size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  img.data.set(rgba);
  g.putImageData(img, 0, 0);
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
const average = (rgba) => {
  let r = 0, g = 0, b = 0; const n = rgba.length / 4, step = Math.max(1, Math.floor(n / 4096));
  let k = 0; for (let i = 0; i < n; i += step) { r += rgba[i * 4]; g += rgba[i * 4 + 1]; b += rgba[i * 4 + 2]; k++; }
  const h = (v) => Math.round(v / k).toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
};

export function openBakeDialog({ host, root, defId, tool }) {
  const { t, model } = host;
  const low = tool.mesh, lowDef = model.defs.get(defId);
  const highs = [...model.defs.values()].filter((d) => d.mesh && d.id !== defId && d.id !== 'root' && d.mesh.triangulate().n > 0);
  if (!highs.length) { host.print(t('app.bake.no_high')); return null; }
  const second = low.hasAttr('uv.1');
  const sel = el('select', { className: 'mc-select', dataset: { bkHigh: '' }, 'aria-label': t('app.bake.high') }, highs.map((d) => el('option', { value: d.id }, d.name || d.id)));
  const setSel = el('select', { className: 'mc-select', dataset: { bkSet: '' }, 'aria-label': t('app.bake.set') }, el('option', { value: 'uv' }, t('app.bake.set.first')), ...(second ? [el('option', { value: 'uv.1' }, t('app.bake.set.second'))] : []));
  if (second) setSel.value = 'uv.1';
  if (!low.hasAttr('uv') && !second) { host.print(t('app.bake.no_uv')); return null; }
  if (!low.hasAttr('uv')) setSel.value = 'uv.1';
  const sizeSel = el('select', { className: 'mc-select', dataset: { bkSize: '' }, 'aria-label': t('app.bake.size') }, SIZES.map((n) => el('option', { value: String(n) }, n + ' × ' + n)));
  sizeSel.value = String(mem.size);
  const chk = (key, label) => { const i = el('input', { type: 'checkbox', dataset: { bkMap: key } }); i.checked = mem[key]; return el('label', { className: 'mc-row' }, i, ' ', t(label)); };
  const num = (key, label, [lo, hi]) => { const i = el('input', { type: 'number', className: 'mc-input mc-num', value: String(mem[key]), min: String(lo), max: String(hi), step: '1', dataset: { bk: key }, 'aria-label': t(label) }); return [el('div', { className: 'mc-row' }, el('span', { className: 'k' }, t(label)), i), i]; };
  const [raysRow, raysIn] = num('rays', 'app.bake.rays', BAKE.rays), [marginRow, marginIn] = num('margin', 'app.bake.margin', BAKE.margin);
  const field = (label, ...k) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...k);
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { bkLine: '' } });
  const go = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { bkGo: '' } }, t('app.bake.go'));
  const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { bkCancel: '' } }, t('app.btn.cancel'));
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-bk-h' }, t('app.bake.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      field(t('app.bake.low'), el('span', { className: 'v' }, lowDef?.name || '')), field(t('app.bake.high'), sel), field(t('app.bake.set'), setSel), field(t('app.bake.size'), sizeSel),
      chk('normal', 'app.bake.map.normal'), chk('ao', 'app.bake.map.ao'), chk('color', 'app.bake.map.color'), raysRow, marginRow,
      line, el('p', { className: 'mc-note' }, t('app.bake.note'))),
    el('div', { className: 'mc-dialog-foot' }, cancel, go));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-bk-h', dataset: { dialog: 'bake' } }, form);
  let working = false, keep = false;
  const maps = () => ({ normal: dlg.querySelector('[data-bk-map="normal"]').checked, ao: dlg.querySelector('[data-bk-map="ao"]').checked, color: dlg.querySelector('[data-bk-map="color"]').checked });
  let last = 0;
  const pause = () => { const now = performance.now(); if (now - last < 30) return Promise.resolve(); return new Promise((res) => setTimeout(() => { last = performance.now(); res(); }, 0)); };
  // colour is read back through the first UV set (the paint of the faces), so only that set bakes it
  const colorBox = dlg.querySelector('[data-bk-map="color"]');
  const syncColor = () => { const off = setSel.value === 'uv.1' && low.hasAttr('uv'); colorBox.disabled = off; colorBox.checked = off ? false : mem.color; };
  setSel.addEventListener('change', syncColor); syncColor();
  const fmt = (n) => n.toLocaleString();
  go.addEventListener('click', async () => {
    if (working) return;
    const high = model.defs.get(sel.value)?.mesh, want = maps();
    if (!high) return;
    if (!want.normal && !want.ao && !want.color) { line.textContent = t('app.bake.none'); return; }
    const err = bakeError(low, high, { layer: setSel.value });
    if (err) { line.textContent = t('app.bake.err.' + err); return; }
    Object.assign(mem, { size: Number(sizeSel.value), rays: Number(raysIn.value), margin: Number(marginIn.value), ...want });
    const layer = setSel.value, opts = { size: mem.size, rays: mem.rays, margin: mem.margin, maps: want };
    working = true; go.disabled = true; line.textContent = '';
    keep = true; dlg.close(); keep = false;   // the card sits over the page: a modal dialog would hide it
    let r = null;
    try {
      const { busy } = await import('./app-busy.js');
      r = await busy({ title: t('app.bake.busy.h'), delayMs: 0 }, async (job) => {
        job.stage(t('app.bake.busy.stage'));
        const tris = low.triangulate().n;
        job.count(t('app.bake.busy.tris', { n: tris, count: fmt(tris) }));
        job.progress(null);
        let pack = bakePack(low, high, { layer });
        const pool = await jobPool();
        if (pool) {
          try {
            return await pool.run(BAKE_JOB, 'bakeJob', { high: pack.high, low: pack.low, ...opts }, { priority: 5, signal: job.signal, transfer: pack.transfer, onProgress: (f) => job.progress(f) });
          } catch (e) {
            if (e?.code === 'cancelled' || job.signal.aborted) return { cancelled: true };
            console.warn('the bake in a worker failed, baking here', e);
            pack = bakePack(low, high, { layer });   // the first arrays were moved to the worker
          }
        }
        job.canStop(true);
        return bakeCore({ high: pack.high, low: pack.low }, { ...opts, signal: { get cancelled() { return job.signal.aborted; } }, pause, progress: (f) => job.progress(f) });
      });
    } catch (e) {
      working = false; go.disabled = false; root.append(dlg); dlg.showModal();
      line.textContent = String(e?.message || '').startsWith('bake:') ? t('app.bake.err.' + e.message.slice(5)) : t('app.bake.err.failed');
      return;
    }
    if (r.cancelled) { working = false; go.disabled = false; root.append(dlg); dlg.showModal(); line.textContent = t('app.bake.cancelled'); host.print(t('app.bake.cancelled')); return; }
    try {
      const base = lowDef?.name || 'Mesh', ids = {};
      for (const [k, key, label] of [['normal', 'normal', 'normal'], ['ao', 'occlusion', 'occlusion'], ['color', 'color', 'color']]) {
        if (!r[k]) continue;
        ids[key] = model.addImage({ name: base + ' ' + label, mime: 'image/png', data: await png(r[k], r.size), avg: key === 'color' ? average(r[k]) : null });
        if (key === 'color') ids.avg = average(r[k]);
      }
      model.meshEdit(defId, t('app.bake.undo'), (m, d) => {
        const mp = { ...(d.maps || {}) };
        if (ids.normal) mp.normal = ids.normal;
        if (ids.occlusion) mp.occlusion = ids.occlusion;
        if (layer === 'uv.1' && (ids.normal || ids.occlusion)) mp.set = 'uv.1'; else if (ids.normal || ids.occlusion) delete mp.set;
        d.maps = Object.keys(mp).length ? mp : null;
        if (ids.color) { const pi = m.paintIndex(imagePaint(ids.color, [1, 0, 0, 0], [0, 1, 0, 0], ids.avg)); for (let f = 0; f < m.nf; f++) if (!m.faceDead(f)) m.setFaceMat(f, pi); }
      });
      host.print(t('app.bake.done', { n: Object.keys(ids).filter((k) => k !== 'avg').length, hits: Math.round(100 * r.hits / Math.max(1, r.texels)) }));
      host.changed?.();
      working = false; dlg.remove();
    } catch (e) {
      working = false; go.disabled = false; root.append(dlg); dlg.showModal();
      line.textContent = t('app.bake.err.failed');
    }
  });
  cancel.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { if (!keep && !working) dlg.remove(); });
  root.append(dlg);
  dlg.showModal();
  return dlg;
}
