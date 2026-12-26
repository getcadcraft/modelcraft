/* SPDX-License-Identifier: Apache-2.0 */
/**
 * picture-solid-dialog.js — Picture to print… (0.13 MW.95; maths in picture-solid.js). One <dialog>: the picture (a file),
 * width, thinnest, thickest, Dark is thick / Light is thick, smoothing, quality, shape and angle, frame, foot. A grey preview
 * drawn from the grid that will be built (light = thin), the size, the triangle count. OK places one solid as a group named
 * after the file, one undo step. Lengths are typed in the unit the app shows (parseLength), built in millimetres.
 * ctx = {root, t, model, path, say, done, units, formatLength, parseLength, solidsLib, placeSolid}.
 */
import { el } from './ui-util.js';
import { pictureGrid, pictureSolid, maxCols, GROUP_MAX_TRIS } from './picture-solid.js';

const MAX_SIDE = 4096;
const QUALITY = { draft: 60, normal: 100 };

/** A File → {values: Float32Array grey 0…1 (0.299 R + 0.587 G + 0.114 B over white), w, h, name} (rows top-down). */
export async function readPicture(file) {
  const bmp = await createImageBitmap(file), srcW = bmp.width, srcH = bmp.height;
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const px = g.getImageData(0, 0, w, h).data, values = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = px[i * 4 + 3] / 255;
    values[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255 * a + (1 - a);
  }
  return { values, w, h, name: file.name.replace(/\.[^.]+$/, '') || 'Picture', srcW, srcH };
}

export function openPictureSolidDialog(ctx) {
  const { root, t, units: u, formatLength, parseLength } = ctx;
  const mm = (v) => formatLength(v / 1000, u);
  let pic = null, built = null;
  const input = (key, value, extra = {}) => el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', dataset: { pField: key, comma: '' }, ...extra });   // MW.1746: data-comma reads 2,5
  const choice = (key, items, pre) => el('select', { className: 'mc-select', dataset: { pField: key } }, ...items.map((k) => el('option', { value: k }, t(pre + k))));
  const file = el('input', { type: 'file', accept: 'image/*', className: 'mc-input', dataset: { pField: 'file' }, 'aria-label': t('pic.file') });
  const width = input('width', mm(100)), thin = input('tmin', mm(0.8)), thick = input('tmax', mm(3));
  const deep = choice('deep', ['dark', 'light'], 'pic.deep.');
  const smooth = choice('smooth', ['0', '1', '2', '3'], 'pic.smooth.');
  const quality = choice('quality', ['draft', 'normal', 'fine'], 'pic.q.'); quality.value = 'normal';
  const shape = choice('shape', ['flat', 'curved'], 'pic.shape.');
  const angle = input('angle', '180', { inputMode: 'numeric' });
  const fw = input('fw', mm(0)), ft = input('ft', mm(3));
  const foot = el('input', { type: 'checkbox', dataset: { pField: 'foot' } });
  const fd = input('fd', mm(8)), fl = input('fl', mm(6));
  const preview = el('canvas', { className: 'mc-pic-prev', width: 2, height: 2, role: 'img', 'aria-label': t('pic.preview'), dataset: { pPreview: '' }, style: 'max-width:100%;max-height:200px;image-rendering:pixelated;background:#fff;border:1px solid #888' });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { pLine: '' } });
  const sizeLine = el('p', { className: 'mc-note', role: 'status', dataset: { pSize: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { pErr: '' } });
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const rows = { angle: field(t('pic.angle'), angle), foot: [field(t('pic.foot.depth'), fd), field(t('pic.foot.length'), fl)] };
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { pApply: '' } }, t('pic.apply'));

  const len = (inp, what) => { const v = parseLength(inp.value, u); if (v === null || !(v * 1000 >= 0)) throw Object.assign(new Error(what), { code: 'num', what }); return v * 1000; };
  /** Read the fields and build the solid without the foot union (the foot's own box adds twelve triangles). */
  const build = (withUnion) => {
    if (!pic) throw Object.assign(new Error('nopic'), { code: 'nopic' });
    const o = { width: len(width, 'width'), tMin: len(thin, 'tmin'), tMax: len(thick, 'tmax'), shape: shape.value, angle: Number(angle.value) };
    const fwv = len(fw, 'fw');
    if (fwv > 0) o.frame = { width: fwv, thickness: len(ft, 'ft') };
    if (foot.checked && o.shape === 'flat') { o.foot = { depth: len(fd, 'fd'), length: len(fl, 'fl') }; o.union = withUnion || ((ts) => ts[0].concat(ts[1])); }
    const aspect = pic.h / pic.w;
    const cap = maxCols(aspect, o.shape, !!o.frame, !!o.foot);
    let cols = quality.value === 'fine' ? Math.min(200, cap) : Math.min(QUALITY[quality.value], cap);
    const grid = pictureGrid(pic.values, pic.w, pic.h, { cols, smooth: Number(smooth.value), deep: deep.value });
    return { grid, o, res: pictureSolid(grid, o), cap };
  };
  const draw = (b) => {
    const { grid, o } = b, { cols, rows: rws } = grid;
    preview.width = cols; preview.height = rws;
    const g = preview.getContext('2d'), img = g.createImageData(cols, rws), cell = o.width / (cols - 1);
    for (let j = 0; j < rws; j++) for (let i = 0; i < cols; i++) {
      let tt = grid.t[j * cols + i];
      if (o.frame) { const x = i * cell, y = j * cell, H = (rws - 1) * cell; if (x < o.frame.width - 1e-9 || x > o.width - o.frame.width + 1e-9 || y < o.frame.width - 1e-9 || y > H - o.frame.width + 1e-9) tt = Math.min(1, (o.frame.thickness - o.tMin) / (o.tMax - o.tMin)); }
      const v = Math.round(255 * (1 - tt));   // thick = dark, thin = light: how it looks against light
      const k = (j * cols + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  };
  const say = (e) => {
    const p = { min: e.min != null ? +e.min : '', max: e.maxCols ?? '', cell: e.cell != null ? +e.cell.toFixed(3) : '', radius: e.radius != null ? +e.radius.toFixed(2) : '', what: e.what ? t('pic.f.' + e.what) : '', triangles: e.triangles ?? '', limit: 100000 };
    return t('pic.err.' + (e.code || 'grid'), p);
  };
  const refresh = () => {
    rows.angle.hidden = shape.value !== 'curved';
    for (const r of rows.foot) r.hidden = shape.value !== 'flat' || !foot.checked;
    foot.closest('.mc-row').hidden = shape.value !== 'flat';
    err.textContent = ''; built = null; ok.disabled = true;
    if (!pic) { line.textContent = t('pic.choose'); sizeLine.textContent = ''; return; }
    try {
      const b = build();
      built = b; ok.disabled = false; draw(b);
      const s = b.res.stats;
      line.textContent = t('pic.cells', { cols: b.grid.cols, rows: b.grid.rows, w: pic.srcW, h: pic.srcH, cell: +s.cell.toFixed(3) });
      const mesh = s.triangles > GROUP_MAX_TRIS;   // above this the result is placed as a mesh (see picture-solid.js)
      sizeLine.textContent = t('pic.size', { w: mm2(s.width), h: mm2(s.height), d: mm2(s.depth), n: s.triangles }) + ' ' + t(mesh ? 'pic.mesh' : 'pic.solid') + (pic.srcW > pic.w || pic.srcH > pic.h ? ' ' + t('pic.reduced', { w: pic.w, h: pic.h }) : '');
    } catch (e) {
      line.textContent = ''; sizeLine.textContent = '';
      err.textContent = e.code === 'nopic' ? '' : e.code === 'num' ? t('pic.err.num', { what: t('pic.f.' + e.what) }) : say(e);
    }
  };
  const mm2 = (v) => formatLength(v / 1000, u);
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    try { pic = await readPicture(f); } catch { pic = null; err.textContent = t('pic.err.read'); return; }
    refresh();
  });
  for (const i of [width, thin, thick, deep, smooth, quality, shape, angle, fw, ft, foot, fd, fl]) i.addEventListener(i.tagName === 'SELECT' || i.type === 'checkbox' ? 'change' : 'input', refresh);

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-pic-h' }, t('pic.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      field(t('pic.file'), file), field(t('pic.width'), width), field(t('pic.tmin'), thin), field(t('pic.tmax'), thick), field(t('pic.deep'), deep),
      field(t('pic.smooth'), smooth), field(t('pic.quality'), quality), field(t('pic.shape'), shape), rows.angle,
      field(t('pic.fw'), fw), field(t('pic.ft'), ft), field(t('pic.foot'), foot), ...rows.foot,
      preview, line, sizeLine, el('p', { className: 'mc-note' }, t('pic.note')), err),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-pic-h', dataset: { dialog: 'picture-solid' } }, form);
  let go = null;
  form.addEventListener('submit', (e) => {
    if (!built) { e.preventDefault(); return; }
    go = true;
  });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', async () => {
    dlg.remove();
    if (!go) { ctx.done(null); return; }
    let r = null;
    try {
      let b = built;
      if (b.o.foot) { ctx.say?.(t('pic.loading')); const L = await ctx.solidsLib(), M = await L.manifold(), PS = await import('./print-solid.js'); b = build((ts) => PS.booleanTris(M, ts, [], 'union')); }
      r = await ctx.placeSolid(b.res.tris, pic.name);
      r.stats = b.res.stats; r.name = pic.name;
    } catch (e) { ctx.say?.(e.code === 'foot' ? say(e) : t('pic.err.place', { error: e.message })); }
    ctx.done(r);
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  file.focus();
  return dlg;
}
