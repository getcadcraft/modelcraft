/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tool-tray-dialog.js — the Tool tray window (0.16 MW.1532; maths in tool-tray-solid.js and tool-tray-outlines.js). One
 * <dialog>: where the outlines come from (a photo of the tools on a sheet of paper, or an SVG drawing), the sizes, a flat
 * preview of the tray top where each tool is moved, turned and its grip recesses dragged, and a list of the tools. Lengths are
 * shown in exact millimetres and may be typed in any unit the app knows.
 * ctx = {root, t, units, parseLength, M, mode: 'new' | 'update', start: {settings, items, source} | null,
 *        make(settings, items, source) → {ok} | throws (with .code), done(made)}.
 */
import { el } from './ui-util.js';
import { trayWord } from './tool-tray-words.js';
import { cleanSettings, cleanItem, transform, autoRecess, nearestShare, recessPoints, bodyOf, pocketShape, checkTray, arrange, fitToTools } from './tool-tray-solid.js';
import { PAPER, MAX_TOOLS, paperCorners, orderCorners, snapCorners, straighten, sheetOutlines, svgOutlines } from './tool-tray-outlines.js';

const STORE = 'mc.tooltray.v1';
const KEEP = ['kind', 'l', 'w', 'h', 'radius', 'floor', 'u', 'v', 'n', 'clearance', 'depth', 'gap', 'recessD', 'holes', 'magnetD', 'magnetH', 'screwD', 'screwH'];
const LEN = ['l', 'w', 'h', 'radius', 'floor', 'clearance', 'depth', 'gap', 'recessD', 'magnetD', 'magnetH', 'screwD', 'screwH'];
const mmText = (v) => +(+v).toFixed(3) + ' mm';
const HOLE_LABEL = { magnetD: 'gridbin.magnetd', magnetH: 'gridbin.magneth', screwD: 'gridbin.screwd', screwH: 'gridbin.screwh' };
const CANVAS_W = 560, MAX_PHOTO_PX = 4000;

/** JPEG and PNG by the browser (it turns a phone's photo upright); TIFF by the app's own reader. */
async function readPhoto(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if ((bytes[0] === 0x49 && bytes[1] === 0x49) || (bytes[0] === 0x4d && bytes[1] === 0x4d)) return (await import('./raster/index.js')).readScan(bytes, 0, {});
  const bmp = await createImageBitmap(file), k = Math.min(1, MAX_PHOTO_PX / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), c = new OffscreenCanvas(w, h), g = c.getContext('2d');
  g.drawImage(bmp, 0, 0, w, h);
  const rgba = g.getImageData(0, 0, w, h).data, data = new Uint8Array(w * h * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { data[j] = rgba[i]; data[j + 1] = rgba[i + 1]; data[j + 2] = rgba[i + 2]; }
  bmp.close?.();
  return { w, h, channels: 3, data };
}

export function openToolTrayDialog(ctx) {
  const { root, t, units, parseLength, M } = ctx;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  let S = cleanSettings(ctx.start ? ctx.start.settings : saved);
  let items = (ctx.start?.items || []).map(cleanItem).filter(Boolean);
  let source = ctx.start?.source || '';
  let sel = items.length ? 0 : -1;
  let img = null, corners = null, picking = null, svgText = null;
  let shapes = [], problems = [], view = { k: 1, ox: 0, oy: 0 }, drag = null;

  const f = {};
  const field = (key, extra = {}) => (f[key] = el('input', { type: 'text', className: 'mc-input', autocomplete: 'off', value: LEN.includes(key) ? mmText(S[key]) : String(S[key]), dataset: { tField: key }, ...extra }));
  const row = (key, label, ...kids) => (f['row.' + key] = el('label', { className: 'mc-row', dataset: { tRow: key } }, el('span', { className: 'k', style: 'flex:0 0 11em' }, label), ...kids));
  const select = (name, values, pre) => el('select', { className: 'mc-select', dataset: { tField: name } }, ...values.map((v) => el('option', { value: v }, t(pre + v))));
  const note = (extra = {}) => el('p', { className: 'mc-note', ...extra });
  const button = (key, label, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-cc', dataset: { [key]: '' } }, label);
  const h3 = (txt) => el('h3', { className: 'mc-h', style: 'margin:.6em 0 .2em' }, txt);

  /* ---------- the source ---------- */
  const srcSel = select('source', ['photo', 'drawing'], 'tooltray.source.');
  const photoIn = el('input', { type: 'file', className: 'mc-input', accept: '.jpg,.jpeg,.png,.tif,.tiff,image/jpeg,image/png', dataset: { tPhoto: '' }, 'aria-label': t('tooltray.photo') });
  const svgIn = el('input', { type: 'file', className: 'mc-input', accept: '.svg,image/svg+xml', dataset: { tSvg: '' }, 'aria-label': t('tooltray.drawing') });
  const paperSel = select('paper', ['a4', 'letter', 'other'], 'tooltray.paper.');
  const paperW = el('input', { type: 'text', className: 'mc-input', value: '297 mm', dataset: { tField: 'paperW' }, 'aria-label': t('tooltray.paper.w') });
  const paperH = el('input', { type: 'text', className: 'mc-input', value: '420 mm', dataset: { tField: 'paperH' }, 'aria-label': t('tooltray.paper.h') });
  const tolIn = el('input', { type: 'text', className: 'mc-input', value: '0.3 mm', dataset: { tField: 'tol' } });
  const shiftIn = el('input', { type: 'range', min: '-90', max: '90', step: '1', value: '0', dataset: { tField: 'shift' } });
  const cornerBtn = button('tCorners', t('tooltray.corners'));
  const photoView = el('canvas', { width: 300, height: 200, dataset: { tPhotoView: '' }, role: 'img', 'aria-label': t('tooltray.photo.view'), style: 'max-width:100%;border:1px solid #888;touch-action:none;background:#eee' });
  const unitSel = select('svgUnit', ['mm', 'inch', 'px'], 'tooltray.unit.');
  const srcMsg = note({ role: 'status', dataset: { tSrcMsg: '' } });
  const otherRow = el('div', { className: 'mc-row' }, paperW, el('span', {}, '×'), paperH);
  const unitRow = row('unit', t('tooltray.unit'), unitSel);
  const photoBox = el('div', {},
    row('photo', t('tooltray.photo'), photoIn), row('paper', t('tooltray.paper'), paperSel), otherRow,
    row('tol', t('tooltray.tol'), tolIn), row('shift', t('tooltray.shift'), shiftIn),
    el('div', { className: 'mc-row' }, cornerBtn), photoView, note({}), note({}));
  photoBox.lastChild.textContent = t('tooltray.photo.tips');
  photoBox.lastChild.previousSibling.textContent = t('tooltray.photo.scale');
  const drawBox = el('div', {}, row('drawing', t('tooltray.drawing'), svgIn), unitRow);

  /* ---------- sizes ---------- */
  const kindSel = select('kind', ['tray', 'block'], 'tooltray.kind.');
  kindSel.value = S.kind;
  f.holes = select('holes', ['none', 'magnet', 'screw', 'both'], 'gridbin.holes.');
  f.holes.value = S.holes;
  const sizeBox = el('div', {},
    row('kind', t('tooltray.kind'), kindSel),
    row('l', t('tooltray.l'), field('l')), row('w', t('tooltray.w'), field('w')), row('h', t('tooltray.h'), field('h')), row('radius', t('tooltray.radius'), field('radius')),
    row('u', t('tooltray.u'), field('u', { inputMode: 'numeric' })), row('v', t('tooltray.v'), field('v', { inputMode: 'numeric' })), row('n', t('tooltray.n'), field('n', { inputMode: 'numeric' })),
    row('floor', t('tooltray.floor'), field('floor')), row('clearance', t('tooltray.clearance'), field('clearance')), row('depth', t('tooltray.depth'), field('depth')),
    row('recessD', t('tooltray.recessD'), field('recessD')), row('gap', t('tooltray.gap'), field('gap')),
    row('holes', t('gridbin.holes'), f.holes),
    row('magnetD', t('gridbin.magnetd'), field('magnetD')), row('magnetH', t('gridbin.magneth'), field('magnetH')),
    row('screwD', t('gridbin.screwd'), field('screwD')), row('screwH', t('gridbin.screwh'), field('screwH')));

  /* ---------- the tray top, the list, the tool picked ---------- */
  const top = el('canvas', { width: CANVAS_W, height: 360, dataset: { tPreview: '' }, tabIndex: 0, role: 'application', 'aria-label': t('tooltray.preview'), style: 'max-width:100%;border:1px solid #888;background:#fff;touch-action:none' });
  const list = el('div', { dataset: { tList: '' }, style: 'max-height:9em;overflow:auto;border:1px solid var(--grid);padding:.2em' });
  const one = el('div', { dataset: { tOne: '' } });
  const arrangeBtn = button('tArrange', t('tooltray.arrange')), fitBtn = button('tFit', t('tooltray.fit'));
  const info = note({ role: 'status', dataset: { tLine: '' } });
  const err = note({ role: 'alert', dataset: { tErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { tApply: '' } }, t(ctx.mode === 'update' ? 'tooltray.update' : 'tooltray.make'));
  const cancel = button('tCancel', t('app.btn.cancel'));

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-tt-h' }, t('tooltray.title'))),
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:1rem;padding:0 1rem;align-items:flex-start' },
      el('div', { style: 'flex:1 1 19rem;min-width:0;font-size:.875rem' }, h3(t('tooltray.h.source')), row('source', t('tooltray.source'), srcSel), photoBox, drawBox, srcMsg, h3(t('tooltray.h.size')), sizeBox),
      el('div', { style: 'flex:2 1 24rem;min-width:0;font-size:.875rem' }, h3(t('tooltray.h.top')), top, el('div', { className: 'mc-row' }, arrangeBtn, fitBtn), note({}), h3(t('tooltray.h.tools')), list, one)),
    el('div', { style: 'padding:0 1rem' }, info, err, note({ dataset: { tDesigner: '' } })),
    el('div', { className: 'mc-dialog-foot' }, cancel, ok));
  form.querySelector('[data-t-designer]').textContent = t('tooltray.designer');
  arrangeBtn.parentNode.nextSibling.textContent = t('tooltray.preview.help');
  const dlg = el('dialog', { className: 'mc-dialog mc-tooltray', 'aria-labelledby': 'mc-tt-h', style: 'width:min(62rem,calc(100vw - 1rem));max-height:calc(100vh - 1rem);overflow:auto' }, form);

  /* ---------- reading the fields ---------- */
  const lengthOf = (input, what) => {
    const v = parseLength(input.value, units === 'm' || units === 'cm' || units === 'ft-in' || units === 'in' ? units : 'mm');
    if (v === null || !Number.isFinite(v) || v < 0) throw Object.assign(new Error(what), { code: 'num', what });
    return Math.round(v * 1e9) / 1e6;
  };
  const read = () => {
    const raw = { kind: kindSel.value };
    for (const key of KEEP.slice(1)) {
      if (key === 'holes') raw[key] = f[key].value;
      else if (LEN.includes(key)) raw[key] = lengthOf(f[key], t(HOLE_LABEL[key] || 'tooltray.' + key));
      else {
        const v = Number(f[key].value);
        if (!Number.isFinite(v)) throw Object.assign(new Error(key), { code: 'num', what: t('tooltray.' + key) });
        raw[key] = v;
      }
    }
    return cleanSettings(raw);
  };
  const show = () => { for (const key of KEEP.slice(1)) f[key].value = LEN.includes(key) ? mmText(S[key]) : String(S[key]); kindSel.value = S.kind; };

  /* ---------- words for what stops it ---------- */
  const nameOf = (i) => items[i]?.name || t('tooltray.tool', { n: i + 1 });
  const words = (p) => {
    const vars = { name: p.i === undefined ? '' : nameOf(p.i), other: p.j === undefined ? '' : nameOf(p.j), max: p.max ?? '', what: p.what ?? '', depth: p.depth ?? '', floor: p.floor ?? '', need: p.need ?? '' };
    return p.code === 'holes' || p.code === 'holefit' ? trayWord('tooltray.err.' + p.code, vars) : t('tooltray.err.' + p.code, vars);
  };

  /* ---------- the preview ---------- */
  const toScreen = (x, y) => [view.ox + x * view.k, view.oy - y * view.k];
  const toTray = (e) => {
    const r = top.getBoundingClientRect(), sx = (e.clientX - r.left - top.clientLeft) * top.width / (top.clientWidth || top.width), sy = (e.clientY - r.top - top.clientTop) * top.height / (top.clientHeight || top.height);
    return [(sx - view.ox) / view.k, (view.oy - sy) / view.k, sx, sy];
  };
  const polys = (cs) => cs.toPolygons().map((p) => p.map((q) => [q[0], q[1]]));
  const reshape = (only = -1) => {
    if (only < 0 || shapes.length !== items.length) shapes = items.map((it) => { const cs = pocketShape(M, S, it), p = polys(cs); cs.delete?.(); return p; });
    else { const cs = pocketShape(M, S, items[only]); shapes[only] = polys(cs); cs.delete?.(); }
  };
  const handleAt = (i) => {
    let y1 = -Infinity;
    for (const p of shapes[i] || []) for (const q of p) y1 = Math.max(y1, q[1]);
    return [items[i].x, y1 + 22 / view.k];
  };
  const draw = () => {
    const B = bodyOf(S), g = top.getContext('2d');
    // room round the body for tools lying outside it
    let ex = B.w / 2, ey = B.d / 2;
    if (!drag) {
      for (const list2 of shapes) for (const p of list2) for (const q of p) { ex = Math.max(ex, Math.abs(q[0])); ey = Math.max(ey, Math.abs(q[1])); }
      const h = Math.round(Math.max(220, Math.min(420, (CANVAS_W * (ey + 12)) / (ex + 12))));
      if (top.height !== h) top.height = h;
      view = { k: Math.min((top.width - 16) / (2 * ex), (top.height - 40) / (2 * ey)), ox: top.width / 2, oy: top.height / 2 + 10 };
    }
    g.clearRect(0, 0, top.width, top.height);
    const path = (pts) => { pts.forEach(([x, y], i) => { const [a, b] = toScreen(x, y); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.closePath(); };
    const [x0, y0] = toScreen(-B.w / 2, B.d / 2), r = Math.max(0, B.r) * view.k;
    g.fillStyle = '#d9d9d4'; g.strokeStyle = '#333'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x0, y0, B.w * view.k, B.d * view.k, r); g.fill(); g.stroke();
    if (S.kind === 'block') {
      g.setLineDash([4, 4]); g.strokeStyle = '#999'; g.lineWidth = 1;
      for (let i = 1; i < S.u; i++) { const x = (i - S.u / 2) * 42; g.beginPath(); g.moveTo(...toScreen(x, -B.d / 2)); g.lineTo(...toScreen(x, B.d / 2)); g.stroke(); }
      for (let j = 1; j < S.v; j++) { const y = (j - S.v / 2) * 42; g.beginPath(); g.moveTo(...toScreen(-B.w / 2, y)); g.lineTo(...toScreen(B.w / 2, y)); g.stroke(); }
      g.setLineDash([]);
    }
    const bad = new Set(problems.flatMap((p) => [p.i, p.j].filter((v) => v !== undefined)));
    items.forEach((it, i) => {
      g.beginPath(); for (const p of shapes[i] || []) path(p);
      g.fillStyle = bad.has(i) ? 'rgba(200,40,40,.35)' : i === sel ? 'rgba(30,90,200,.3)' : 'rgba(70,70,70,.25)';
      g.strokeStyle = bad.has(i) ? '#b00' : i === sel ? '#1e5ac8' : '#333'; g.lineWidth = i === sel ? 2 : 1;
      g.fill(); g.stroke();
      g.beginPath(); path(it.pts.map(transform(it))); g.setLineDash([3, 3]); g.lineWidth = 1; g.stroke(); g.setLineDash([]);
      g.fillStyle = '#111'; g.font = '12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(nameOf(i), ...toScreen(it.x, it.y));
      for (const [x, y] of recessPoints(it)) { g.beginPath(); g.arc(...toScreen(x, y), 5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = i === sel ? '#1e5ac8' : '#333'; g.lineWidth = 2; g.stroke(); }
      if (i === sel) {
        const [hx, hy] = handleAt(i), [a, b] = toScreen(hx, hy);
        g.beginPath(); g.moveTo(a, b); g.lineTo(a, b + 14); g.strokeStyle = '#1e5ac8'; g.lineWidth = 1; g.stroke();
        g.beginPath(); g.arc(a, b, 6, 0, 7); g.fillStyle = '#1e5ac8'; g.fill();
      }
    });
    top.dataset.view = JSON.stringify(view);
    // where the handles are, in the picture's own pixels (the browser test drags them)
    top.dataset.marks = JSON.stringify({ turn: items[sel] ? toScreen(...handleAt(sel)) : null, recess: items.map((it) => recessPoints(it).map(([x, y]) => toScreen(x, y))) });
  };

  /* ---------- the list and the tool picked ---------- */
  const listDraw = () => {
    list.replaceChildren(...items.map((it, i) => {
      const b = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { tPick: String(i) }, 'aria-pressed': String(i === sel), style: 'margin:.1em' }, nameOf(i) + (it.cut ? ' — ' + t('tooltray.cutoff') : ''));
      b.addEventListener('click', () => { sel = i; listDraw(); draw(); });
      return b;
    }));
    if (!items.length) list.append(note({}));
    if (!items.length) list.firstChild.textContent = t('tooltray.notools');
    oneDraw();
  };
  const oneDraw = () => {
    one.replaceChildren();
    const it = items[sel];
    if (!it) return;
    const txt = (key, value, apply) => {
      const inp = el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', dataset: { tTool: key } });
      inp.addEventListener('change', () => { try { apply(inp); err.textContent = ''; } catch (e) { err.textContent = words(e); return; } edited(); });
      return row('tool.' + key, t('tooltray.one.' + key), inp);
    };
    const mm = (inp) => {
      const s = inp.value.trim(), neg = s.startsWith('-'), v = lengthOf({ value: neg ? s.slice(1) : s }, inp.value);
      return neg ? -v : v;
    };
    const rec = select('recess', ['0', '1', '2'], 'tooltray.recess.');
    rec.value = String(it.recess);
    rec.addEventListener('change', () => { it.recess = Number(rec.value); it.at = [null, null]; edited(); });
    const mir = el('input', { type: 'checkbox', dataset: { tTool: 'mirror' } });
    mir.checked = it.mirror;
    mir.addEventListener('change', () => { it.mirror = mir.checked; edited(); });
    const del = button('tRemove', t('tooltray.remove'));
    del.addEventListener('click', () => { items.splice(sel, 1); sel = Math.min(sel, items.length - 1); edited(); });
    const nm = el('input', { type: 'text', className: 'mc-input', value: nameOf(sel), maxLength: 60, dataset: { tTool: 'name' } });
    nm.addEventListener('change', () => { it.name = nm.value.trim().slice(0, 60); listDraw(); draw(); });
    one.append(
      row('tool.name', t('tooltray.one.name'), nm),
      txt('x', mmText(it.x), (i) => { it.x = mm(i); }),
      txt('y', mmText(it.y), (i) => { it.y = mm(i); }),
      txt('angle', +it.angle.toFixed(2) + '°', (i) => { const v = Number(i.value.replace('°', '').replace(',', '.')); if (!Number.isFinite(v)) throw { code: 'num', what: t('tooltray.one.angle') }; it.angle = v % 360; }),
      txt('depth', it.depth === null ? '' : mmText(it.depth), (i) => { it.depth = i.value.trim() === '' ? null : mm(i) || null; }),
      row('tool.recess', t('tooltray.one.recess'), rec),
      row('tool.mirror', t('tooltray.one.mirror'), mir),
      el('div', { className: 'mc-row' }, del));
  };

  /** After any change: the problems, the line of sizes, the pictures. */
  const check = () => {
    problems = items.length ? checkTray(M, S, items) : [];
    err.textContent = problems.slice(0, 3).map(words).join(' ');
    const B = bodyOf(S), n = +B.w.toFixed(2) + ' × ' + +B.d.toFixed(2) + ' × ' + +B.h.toFixed(2) + ' mm';
    info.textContent = t('tooltray.line', { size: n, n: items.length });
    ok.disabled = !items.length;
  };
  const edited = () => { reshape(); check(); listDraw(); draw(); };
  const settingsChanged = () => {
    try { S = read(); } catch (e) { err.textContent = words(e); return false; }
    visible(); edited();
    return true;
  };
  const visible = () => {
    const block = kindSel.value === 'block';
    for (const k of ['l', 'w', 'h', 'radius']) f['row.' + k].hidden = block;
    for (const k of ['u', 'v', 'n', 'holes']) f['row.' + k].hidden = !block;
    const holes = block ? f.holes.value : 'none';
    for (const k of ['magnetD', 'magnetH']) f['row.' + k].hidden = !(holes === 'magnet' || holes === 'both');
    for (const k of ['screwD', 'screwH']) f['row.' + k].hidden = !(holes === 'screw' || holes === 'both');
    const photo = srcSel.value === 'photo';
    photoBox.hidden = !photo; drawBox.hidden = photo;
    otherRow.hidden = paperSel.value !== 'other';
  };
  for (const key of KEEP.slice(1)) f[key].addEventListener('change', settingsChanged);
  kindSel.addEventListener('change', settingsChanged);
  srcSel.addEventListener('change', () => { visible(); srcMsg.textContent = ''; });

  /* ---------- new outlines ---------- */
  const load = (found, src) => {
    // a tool found again (a new threshold) keeps what was set for it
    const old = items.filter((it) => it.from);
    items = found.slice(0, MAX_TOOLS).map((o, i) => {
      const was = old.find((p) => Math.hypot(p.from[0] - o.x, p.from[1] - o.y) < 8);
      const it = cleanItem({ name: was?.name || t('tooltray.tool', { n: i + 1 }), pts: o.pts, x: o.x, y: o.y, cut: o.cut, ...(was ? { mirror: was.mirror, depth: was.depth, recess: was.recess, angle: was.angle } : {}) });
      return it && Object.assign(it, { from: [o.x, o.y] });
    }).filter(Boolean);
    source = src; sel = items.length ? 0 : -1;
    const msg = [t('tooltray.found', { n: items.length })];
    if (items.length) {
      const a = arrange(M, S, items);
      items = a.items;
      msg.push(a.unfit.length ? t('tooltray.unfit', { names: a.unfit.map(nameOf).join(', ') }) : t('tooltray.arranged'));
    }
    const cut = items.map((it, i) => (it.cut ? nameOf(i) : null)).filter(Boolean);
    if (cut.length) msg.push(t('tooltray.cut', { names: cut.join(', ') }));
    srcMsg.textContent = msg.join(' ');
    edited();
    return msg;
  };

  const paperNow = () => (paperSel.value === 'other' ? { w: lengthOf(paperW, t('tooltray.paper.w')), h: lengthOf(paperH, t('tooltray.paper.h')) } : PAPER[paperSel.value]);
  const photoDraw = () => {
    const g = photoView.getContext('2d');
    if (!img) { photoView.hidden = true; return; }
    photoView.hidden = false;
    const k = 640 / Math.max(img.w, img.h);
    photoView.width = Math.round(img.w * k); photoView.height = Math.round(img.h * k);
    const d = g.createImageData(photoView.width, photoView.height);
    for (let y = 0; y < photoView.height; y++) for (let x = 0; x < photoView.width; x++) {
      const i = (Math.min(img.h - 1, Math.floor(y / k)) * img.w + Math.min(img.w - 1, Math.floor(x / k))) * img.channels, o = (y * photoView.width + x) * 4;
      d.data[o] = img.data[i]; d.data[o + 1] = img.data[i + (img.channels > 1 ? 1 : 0)]; d.data[o + 2] = img.data[i + (img.channels > 1 ? 2 : 0)]; d.data[o + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    const pts = picking || corners || [];
    g.strokeStyle = '#1e5ac8'; g.fillStyle = '#1e5ac8'; g.lineWidth = 2;
    if (pts.length === 4) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k))); g.closePath(); g.stroke(); }
    for (const p of pts) { g.beginPath(); g.arc(p.x * k, p.y * k, 4, 0, 7); g.fill(); }
  };
  let photoName = '';
  const trace = () => {
    if (!img || !corners) return;
    let paper;
    try { paper = paperNow(); if (!(paper.w >= 30 && paper.h >= 30 && paper.w <= 2000 && paper.h <= 2000)) throw { code: 'num', what: t('tooltray.paper') }; } catch (e) { err.textContent = words(e); return; }
    let tol = 0.3;
    try { tol = Math.min(5, lengthOf(tolIn, t('tooltray.tol'))); } catch (e) { err.textContent = words(e); return; }
    const sheet = straighten(img, corners, paper);
    if (!sheet) { srcMsg.textContent = t('tooltray.badcorners'); return; }
    load(sheetOutlines(sheet, { shift: Number(shiftIn.value), tolMm: tol }), photoName);
  };
  const busy = async (fn) => {
    srcMsg.textContent = t('tooltray.reading');
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    try { await fn(); } catch (e) { srcMsg.textContent = t('tooltray.failed', { error: String(e?.message || e) }); }
  };
  photoIn.addEventListener('change', () => busy(async () => {
    const file = photoIn.files?.[0];
    if (!file) return;
    img = await readPhoto(file); photoName = file.name; picking = null; shiftIn.value = '0';
    const c = paperCorners(img);
    corners = c.corners;
    if (c.found) { trace(); photoDraw(); }
    else { picking = []; photoDraw(); srcMsg.textContent = t('tooltray.nosheet'); }
  }));
  cornerBtn.addEventListener('click', () => { if (!img) { srcMsg.textContent = t('tooltray.photofirst'); return; } picking = []; photoDraw(); srcMsg.textContent = t('tooltray.click'); });
  photoView.addEventListener('pointerdown', (e) => {
    if (!picking || !img) return;
    const r = photoView.getBoundingClientRect(), k = img.w / (photoView.clientWidth || photoView.width);
    picking.push({ x: (e.clientX - r.left - photoView.clientLeft) * k, y: (e.clientY - r.top - photoView.clientTop) * k });
    if (picking.length === 4) {
      corners = snapCorners(img, orderCorners(picking), 3 * k); picking = null; photoDraw();
      busy(async () => { trace(); });
    } else { photoDraw(); srcMsg.textContent = t('tooltray.click.more', { n: 4 - picking.length }); }
  });
  for (const c of [paperSel, paperW, paperH, tolIn, shiftIn]) c.addEventListener('change', () => { visible(); if (img && corners) busy(async () => { trace(); }); });

  const readDrawing = () => {
    if (svgText === null) return;
    const out = svgOutlines(svgText.text, { unitMm: { mm: 1, inch: 25.4, px: 25.4 / 96 }[unitSel.value] });
    unitRow.hidden = out.unit !== 'px';
    const msg = load(out.loops, svgText.name);
    for (const o of out.open) msg.push(t('tooltray.open', { n: o.n, length: Math.round(o.length), x: Math.round(o.x), y: Math.round(o.y) }));
    srcMsg.textContent = msg.join(' ');
  };
  svgIn.addEventListener('change', () => busy(async () => {
    const file = svgIn.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) throw new Error(t('tooltray.big'));
    svgText = { text: await file.text(), name: file.name };
    items = [];
    readDrawing();
  }));
  unitSel.addEventListener('change', () => { items = []; busy(async () => readDrawing()); });

  /* ---------- dragging ---------- */
  const inPoly = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  top.addEventListener('pointerdown', (e) => {
    const [x, y, sx, sy] = toTray(e), close = (p) => { const [a, b] = toScreen(p[0], p[1]); return Math.hypot(a - sx, b - sy) <= 9; };
    drag = null;
    if (sel >= 0 && items[sel] && close(handleAt(sel))) drag = { mode: 'turn', i: sel, from: Math.atan2(y - items[sel].y, x - items[sel].x), angle: items[sel].angle };
    for (let i = items.length - 1; i >= 0 && !drag; i--) recessPoints(items[i]).forEach((p, k) => { if (!drag && close(p)) drag = { mode: 'recess', i, k }; });
    for (let i = items.length - 1; i >= 0 && !drag; i--) if ((shapes[i] || []).some((p) => inPoly([x, y], p))) drag = { mode: 'move', i, dx: x - items[i].x, dy: y - items[i].y };
    if (!drag) return;
    e.preventDefault(); top.setPointerCapture(e.pointerId);
    sel = drag.i; listDraw(); draw();
  });
  top.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [x, y] = toTray(e), it = items[drag.i];
    if (drag.mode === 'move') { it.x = +(x - drag.dx).toFixed(2); it.y = +(y - drag.dy).toFixed(2); }
    else if (drag.mode === 'turn') { const a = drag.angle + ((Math.atan2(y - it.y, x - it.x) - drag.from) * 180) / Math.PI; it.angle = +(((e.shiftKey ? Math.round(a / 15) * 15 : a) % 360 + 360) % 360).toFixed(1); }
    else {
      // the outline as it lies has the same way round as the tool's own, so the share is the same on both
      const at = autoRecess(it.pts, it.recess).map((v, k) => it.at[k] ?? v);
      at[drag.k] = nearestShare(it.pts.map(transform(it)), [x, y]);
      it.at = [at[0] ?? null, at[1] ?? null];
    }
    reshape(drag.i); draw();
  });
  const drop = () => { if (!drag) return; drag = null; edited(); };
  top.addEventListener('pointerup', drop);
  top.addEventListener('pointercancel', drop);
  top.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!step || !items[sel]) return;
    e.preventDefault(); e.stopPropagation();
    const k = e.shiftKey ? 10 : 1;
    items[sel].x = +(items[sel].x + step[0] * k).toFixed(2); items[sel].y = +(items[sel].y + step[1] * k).toFixed(2);
    edited();
  });

  arrangeBtn.addEventListener('click', () => {
    if (!settingsChanged() || !items.length) return;
    const a = arrange(M, S, items);
    items = a.items; edited();
    srcMsg.textContent = a.unfit.length ? t('tooltray.unfit', { names: a.unfit.map(nameOf).join(', ') }) : t('tooltray.arranged');
  });
  fitBtn.addEventListener('click', () => {
    if (!settingsChanged() || !items.length) return;
    const r = fitToTools(M, S, items);
    S = r.settings; items = r.items; show(); visible(); edited();
  });

  let made = null;
  const close = () => dlg.close();
  cancel.addEventListener('click', close);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.submitter !== ok || !settingsChanged()) return;
    if (problems.length) return;   // the words are under the preview
    try {
      made = ctx.make(S, items.map(cleanItem), source);
    } catch (x) {
      err.textContent = x.code ? words(x) : t('tooltray.failed', { error: x.message });
      return;
    }
    try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(KEEP.map((k) => [k, S[k]])))); } catch { /* private window: the sizes are not kept */ }
    close();
  });
  dlg.addEventListener('close', () => { dlg.remove(); ctx.done(made); });
  root.append(dlg);
  dlg.showModal();
  visible(); photoDraw(); edited();
}
