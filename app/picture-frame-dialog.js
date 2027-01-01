/* SPDX-License-Identifier: Apache-2.0 */
/**
 * picture-frame-dialog.js — Picture frame… (0.14 MW.463; maths in picture-frame-solid.js). One <dialog>: the picture (a paper size
 * or typed sizes), the outline, the moulding profile and outer edge, the rabbet (glass, mat, backing, lip, clearance), the overhang
 * limit, turn tabs, keyhole hangers and a split into four pieces; a turnable grey preview, a line of sizes and a warning line.
 * OK places the frame (or its four pieces, laid apart) as groups, one undo step. Lengths are typed in the unit the app shows
 * (parseLength) and built in millimetres. Last settings kept in localStorage.
 * ctx = {root, t, units, formatLength, parseLength, solidsLib, cutTris, joinTris, placeParts, say, done, mode, start}; start is the
 * record of the frame being changed (mode 'update').
 */
import { numberTyped, thousandsWords } from './typed-number.js';
import { el } from './ui-util.js';
import { splitFrame, PROFILES, EDGES, OUTLINES, PAPERS, HANGERS } from './picture-frame-solid.js';
import { layoutSolid, openedRight, middleWidth, LAYOUTS, HINGE } from './picture-frame-two.js';

const STORE = 'mc.pframe.v1';
const DEFAULTS = {
  paper: 'custom', picW: 100, picH: 150, outline: 'rect', cornerR: 15, profile: 'ogee', mouldW: 20, mouldH: 12, edge: 'round',
  glassT: 2, matT: 0, backT: 3, lip: 5, clear: 0.5, maxOverhang: 45, tabs: 0, buttons: false, play: 0.3, hangers: 'none', split: false,
  layout: 'one', middleW: 0, knuckles: HINGE.n, hingePlay: HINGE.play, hingeL: 0,
};
const LEN = ['picW', 'picH', 'cornerR', 'mouldW', 'mouldH', 'glassT', 'matT', 'backT', 'lip', 'clear', 'play', 'middleW', 'hingePlay', 'hingeL'];

export function openPictureFrameDialog(ctx) {
  const { root, t, units: u, formatLength, parseLength } = ctx;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  if (saved.hangers === undefined && saved.hang) saved.hangers = 'middle';   // 0.16 MW.1018: settings kept with the older tick
  delete saved.hang;
  const start = ctx.start;
  const S = start ? { ...DEFAULTS, ...start.settings, paper: start.paper || 'custom' } : { ...DEFAULTS, ...saved };
  let built = null, yaw = -0.6, pitch = 0.6, timer = 0, lib = null, loading = null, opened = 180;
  // 0 stands for "work it out": the middle bar from the lip, the hinge length from the frame's height
  const auto = { middleW: !(S.middleW > 0), hingeL: !(S.hingeL > 0) };
  const mmTxt = (v) => formatLength(v / 1000, u);
  const f = {};
  const shown = new Map();   // a length field's text as filled in, and the exact millimetres behind it
  const input = (key, extra = {}) => {
    const text = LEN.includes(key) ? mmTxt(S[key]) : String(S[key]);
    if (LEN.includes(key)) shown.set(key, [text, S[key]]);
    return (f[key] = el('input', { type: 'text', className: 'mc-input', value: text, autocomplete: 'off', dataset: { fField: key, comma: '' }, ...extra }));   // MW.1746: data-comma reads 2,5
  };
  const choice = (key, items, pre) => { const s = (f[key] = el('select', { className: 'mc-select', dataset: { fField: key } }, ...items.map((k) => el('option', { value: k }, t(pre + k.toLowerCase()))))); s.value = items.includes(S[key]) ? S[key] : items[0]; return s; };
  const check = (key) => { const c = (f[key] = el('input', { type: 'checkbox', dataset: { fField: key } })); c.checked = !!S[key]; return c; };
  const row = (key, label, ...kids) => { const r = el('div', { className: 'mc-row', dataset: { fRow: key } }, el('span', { className: 'k' }, label), ...kids); (f['row.' + key] = r); return r; };
  // i18n-ignore: CSS style text
  const head = (txt) => el('h3', { className: 'mc-h', style: 'margin:.6em 0 .2em;grid-column:1/-1' }, txt);

  const paper = choice('paper', ['custom', ...Object.keys(PAPERS)], 'frame.paper.');
  const paperName = (v) => v.replace(':lying', '');
  /** The paper lying down (after a swap) is an entry of its own, added when it is used. */
  const lying = (name) => {
    const v = name + ':lying';
    if (![...paper.options].some((o) => o.value === v)) paper.append(el('option', { value: v }, t('frame.paper.lying', { paper: t('frame.paper.' + name.toLowerCase()) })));
    return v;
  };
  if (S.paper.endsWith(':lying') && PAPERS[paperName(S.paper)]) paper.value = lying(paperName(S.paper));
  const layoutSel = choice('layout', LAYOUTS, 'frame.layout.');
  const swap = el('button', { type: 'button', className: 'btn-line btn-xs-cc', 'aria-label': t('frame.swap'), style: 'white-space:nowrap;flex:0 0 auto', dataset: { fSwap: '' } }, el('i', { className: 'bi bi-arrow-left-right', 'aria-hidden': 'true' }), ' ' + t('frame.swap.short'));
  const standLine = el('p', { className: 'mc-note', role: 'status', style: 'grid-column:1/-1', dataset: { fStand: '' } });
  const hangNote = el('p', { className: 'mc-note', style: 'grid-column:1/-1', dataset: { fHangNote: '' } }, t('frame.hinge.nohang'));
  const slider = el('input', { type: 'range', min: '0', max: '180', step: '1', value: '180', 'aria-label': t('frame.opened'), dataset: { fOpened: '' } });
  const sliderVal = el('span', { dataset: { fOpenedValue: '' } }, '180°');
  const sliderRow = el('label', { className: 'mc-note', dataset: { fOpenedRow: '' } }, t('frame.opened') + ' ', slider, ' ', sliderVal);
  const outlineSel = choice('outline', OUTLINES, 'frame.outline.');
  const profileSel = choice('profile', PROFILES, 'frame.profile.');
  const edgeSel = choice('edge', EDGES, 'frame.edge.');
  const prev = el('canvas', { width: 300, height: 300, className: 'mc-vase-prev', role: 'img', 'aria-label': t('frame.preview'), dataset: { fPreview: '' }, style: 'background:#f4f4f4;border:1px solid #888;touch-action:none;max-width:100%;cursor:grab' });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { fLine: '' } });
  const warn = el('p', { className: 'mc-note', role: 'status', dataset: { fWarn: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { fErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { fApply: '' } }, t('frame.apply'));

  const sections = [
    head(t('frame.h.picture')), row('paper', t('frame.paper'), paper), row('picW', t('frame.picw'), input('picW')), row('picH', t('frame.pich'), input('picH'), swap),
    row('layout', t('frame.layout'), layoutSel), row('middleW', t('frame.middle'), input('middleW')),
    row('knuckles', t('frame.knuckles'), input('knuckles', { inputMode: 'numeric' })), row('hingePlay', t('frame.hingeplay'), input('hingePlay')), row('hingeL', t('frame.hingel'), input('hingeL')), standLine,
    head(t('frame.h.outline')), row('outline', t('frame.outline'), outlineSel), row('cornerR', t('frame.cornerr'), input('cornerR')),
    head(t('frame.h.moulding')), row('profile', t('frame.profile'), profileSel), row('mouldW', t('frame.mouldw'), input('mouldW')), row('mouldH', t('frame.mouldh'), input('mouldH')), row('edge', t('frame.edge'), edgeSel),
    head(t('frame.h.rabbet')), row('glassT', t('frame.glasst'), input('glassT')), row('matT', t('frame.matt'), input('matT')), row('backT', t('frame.backt'), input('backT')),
    row('lip', t('frame.lip'), input('lip')), row('clear', t('frame.clear'), input('clear')), row('maxOverhang', t('frame.maxover'), input('maxOverhang', { inputMode: 'numeric' })),
    head(t('frame.h.options')), row('tabs', t('frame.tabs'), input('tabs', { inputMode: 'numeric' })), row('buttons', t('frame.buttons'), check('buttons')), row('play', t('frame.play'), input('play')),
    (f.btnNote = el('p', { className: 'mc-note', style: 'grid-column:1/-1', dataset: { fButtonsNote: '' } }, t('frame.buttons.note'))), row('hangers', t('frame.hangers'), choice('hangers', HANGERS, 'frame.hangers.')), hangNote, row('split', t('frame.split'), check('split')),
  ];

  const num = (key) => { const v = numberTyped(f[key].value); if (!Number.isFinite(v)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v; };
  const len = (key) => {
    const was = shown.get(key);
    if (was && was[0] === f[key].value) return was[1];
    const v = parseLength(f[key].value, u); if (v === null || !(v * 1000 >= 0)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v * 1000;
  };
  const read = () => ({
    picW: len('picW'), picH: len('picH'), outline: outlineSel.value, cornerR: len('cornerR'), profile: profileSel.value, edge: edgeSel.value,
    mouldW: len('mouldW'), mouldH: len('mouldH'), glassT: len('glassT'), matT: len('matT'), backT: len('backT'), lip: len('lip'), clear: len('clear'),
    maxOverhang: num('maxOverhang'), tabs: Math.max(0, Math.min(6, Math.round(num('tabs')))), hangers: layoutSel.value === 'hinge' ? 'none' : f.hangers.value, split: f.split.checked, buttons: f.buttons.checked, play: len('play'),
    layout: layoutSel.value, ...(layoutSel.value === 'side' ? { middleW: auto.middleW ? 0 : len('middleW') } : {}),
    ...(layoutSel.value === 'hinge' ? { knuckles: Math.round(num('knuckles')), hingePlay: len('hingePlay'), hingeL: auto.hingeL ? 0 : len('hingeL') } : {}),
  });
  const saveState = () => {
    const out = { ...S };
    for (const k of Object.keys(DEFAULTS)) {
      const e = f[k]; if (!e) continue;
      if (e.type === 'checkbox') out[k] = e.checked;
      else if (LEN.includes(k)) { const v = parseLength(e.value, u); if (v !== null && v >= 0) out[k] = v * 1000; }
      else if (e.tagName === 'SELECT') out[k] = e.value;
      else { const v = numberTyped(e.value); if (Number.isFinite(v)) out[k] = v; }
    }
    for (const k of ['middleW', 'hingeL']) if (auto[k]) out[k] = 0;
    try { localStorage.setItem(STORE, JSON.stringify(out)); } catch { /* storage off */ }
  };
  const say = (e) => {
    const p = { min: e.min != null ? +(+e.min).toFixed(1) : '', max: e.max != null ? +(+e.max).toFixed(1) : '', need: e.need != null ? +(+e.need).toFixed(1) : '', depth: e.depth != null ? +(+e.depth).toFixed(1) : '', triangles: e.triangles ?? '', limit: 100000, what: e.what ? t('frame.f.' + String(e.what).toLowerCase()) : '', error: e.message };
    return t('frame.err.' + (e.why || e.code || 'x'), p);
  };

  /** A preview of the grey solid: painter's order, flat shading, turned with the pointer. */
  const draw = (tris) => {
    const g = prev.getContext('2d'), W = prev.width, Hh = prev.height;
    g.clearRect(0, 0, W, Hh);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const tr of tris) for (const p of tr) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const c = lo.map((v, k) => (v + hi[k]) / 2), size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), k = (Math.min(W, Hh) * 0.86) / size;
    const proj = (p) => {
      const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
      const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      return [W / 2 + x1 * k, Hh / 2 - (z * cp - y1 * sp) * k, y1 * cp + z * sp];
    };
    const L = [-0.4, -0.5, 0.75], ll = Math.hypot(...L), list = [];
    for (const tr of tris) {
      const a = proj(tr[0]), b = proj(tr[1]), d = proj(tr[2]);
      if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) continue;   // facing away (screen y is down)
      const e1 = [tr[1][0] - tr[0][0], tr[1][1] - tr[0][1], tr[1][2] - tr[0][2]], e2 = [tr[2][0] - tr[0][0], tr[2][1] - tr[0][1], tr[2][2] - tr[0][2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const lx = nx * cy - ny * sy, ly = nx * sy + ny * cy, lz = nz;
      const ex = lx, ey = ly * cp + lz * sp, ez = -ly * sp + lz * cp;
      list.push([a, b, d, (a[2] + b[2] + d[2]) / 3, Math.max(0, (ex * L[0] + ey * L[1] + ez * L[2]) / ll)]);
    }
    list.sort((p, q) => q[3] - p[3]);
    for (const [a, b, d, , sh] of list) {
      const v = Math.round(90 + 140 * sh);
      g.fillStyle = `rgb(${v},${v},${v})`; g.strokeStyle = g.fillStyle; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill(); g.stroke();
    }
  };
  let turn = null;
  prev.addEventListener('pointerdown', (ev) => { turn = [ev.clientX, ev.clientY]; prev.setPointerCapture(ev.pointerId); prev.style.cursor = 'grabbing'; });
  const picture = () => (built.frame.hinge && opened < 180 ? built.frame.shells.a.concat(openedRight(built.frame, opened)) : built.frame.tris);
  prev.addEventListener('pointermove', (ev) => { if (!turn) return; yaw += (ev.clientX - turn[0]) * 0.01; pitch = Math.max(-1.4, Math.min(1.4, pitch + (ev.clientY - turn[1]) * 0.01)); turn = [ev.clientX, ev.clientY]; if (built) draw(picture()); });
  slider.addEventListener('input', () => { opened = Number(slider.value); sliderVal.textContent = opened + '°'; if (built) draw(picture()); });
  prev.addEventListener('pointerup', () => { turn = null; prev.style.cursor = 'grab'; });

  // the preview has no solid library: a stand-in that hands the solid back runs every check (tabs, hangers) without cutting
  // (two pictures need the real joins, so the library is loaded for them)
  const real = (o) => { o.cut = (keep, cutters) => ctx.cutTris(lib, keep, cutters); o.join = (list) => ctx.joinTris(lib, list); };
  const build = () => { const o = read(); o.n = 14; if (o.layout !== 'one' && lib) real(o); else { o.cut = (keep) => keep; o.join = (list) => list.flat(1); } const frame = layoutSolid(o); return { o, frame }; };
  const loadLib = () => (loading ||= (async () => { lib = await (await ctx.solidsLib()).manifold(); })().then(() => refresh(), (e) => { loading = null; err.textContent = t('frame.err.place', { error: e.message }); }));
  /** What the two-picture rows show when nothing is typed: the bar from the lip, the hinge from the height. */
  const fillAuto = () => {
    const mm = (k) => { try { return len(k); } catch { return null; } };
    const set = (k, v) => { if (!auto[k] || v === null || document.activeElement === f[k]) return; const text = mmTxt(v); f[k].value = text; shown.set(k, [text, v]); };
    const lip = mm('lip'), picH = mm('picH'), w = mm('mouldW');
    if (lip !== null) set('middleW', middleWidth({ lip }));
    if (lip !== null && picH !== null && w !== null) {
      const tall = picH + 2 * (w - lip), R = outlineSel.value === 'rounded' ? mm('cornerR') : null;
      set('hingeL', Math.min(HINGE.share * tall, R === null ? tall - 2 : picH - 2 * R));
    }
  };
  const refresh = () => {
    const show = (k, v) => { f['row.' + k].hidden = !v; };
    show('cornerR', outlineSel.value === 'rounded'); show('play', f.buttons.checked); f.btnNote.hidden = !f.buttons.checked; show('picW', true); show('picH', true);
    const layout = layoutSel.value, hinge = layout === 'hinge';
    show('middleW', layout === 'side'); show('knuckles', hinge); show('hingePlay', hinge); show('hingeL', hinge);
    standLine.hidden = !hinge; sliderRow.hidden = !hinge; hangNote.hidden = !hinge; f.hangers.disabled = hinge;
    fillAuto();
    err.textContent = ''; warn.textContent = ''; standLine.textContent = ''; built = null; ok.disabled = true;
    if (layout !== 'one' && !lib) { line.textContent = t('frame.loading'); loadLib(); return; }
    try {
      const b = build();
      built = b; ok.disabled = false;
      draw(picture());
      if (b.frame.hinge) standLine.textContent = b.frame.stand ? t('frame.stand', { from: b.frame.stand.from, to: b.frame.stand.to }) : t('frame.stand.never');
      const s = b.frame.stats;
      line.textContent = t('frame.size', { w: mmTxt(s.width), d: mmTxt(s.depth), h: mmTxt(s.height), v: s.volume.toFixed(1), rd: mmTxt(s.rabbetDepth), rw: mmTxt(s.rabbetW), rh: mmTxt(s.rabbetH) }) + ' ' + t(s.triangles > 8000 ? 'frame.mesh' : 'frame.group');
      const w = [];
      if (b.o.buttons) {
        if (!(b.o.tabs > 0)) w.push(t('frame.buttons.none'));
        else if (s.buttonsNarrow) w.push(t('frame.buttons.narrow'));
        else {
          line.textContent += ' ' + t('frame.buttons.count', { n: s.buttons });
          if (s.buttonsLeft) w.push(t('frame.buttons.left', { n: s.buttonsLeft }));
        }
      }
      if (s.flattened) w.push(t('frame.warn.flat', { a: Math.round(b.o.maxOverhang) }));
      w.push(t('frame.note.bridge', { b: mmTxt(s.bridge) }));
      warn.textContent = w.join(' ');
    } catch (e) {
      line.textContent = '';
      err.textContent = e.code === 'num' ? [t('frame.err.num', { what: t('frame.f.' + String(e.what).toLowerCase()) }), thousandsWords(f[e.what]?.value)].filter(Boolean).join(' ') : say(e);
    }
  };
  const changed = () => { clearTimeout(timer); timer = setTimeout(refresh, 120); };
  paper.addEventListener('change', () => {
    const p = PAPERS[paperName(paper.value)];
    if (p) {
      const flip = paper.value.endsWith(':lying');
      for (const [k, v] of [['picW', p[flip ? 1 : 0]], ['picH', p[flip ? 0 : 1]]]) { f[k].value = mmTxt(v); shown.set(k, [f[k].value, v]); }
    }
  });
  for (const k of ['picW', 'picH']) f[k].addEventListener('input', () => { paper.value = 'custom'; });
  for (const k of ['middleW', 'hingeL']) f[k].addEventListener('input', () => { auto[k] = false; });
  // Swap: the two sizes trade places; a shape that cannot be made that way round says why and nothing changes
  swap.addEventListener('click', () => {
    const before = [f.picW.value, f.picH.value, paper.value, shown.get('picW'), shown.get('picH')];
    const flip = () => {
      f.picW.value = before[1]; f.picH.value = before[0];
      shown.set('picW', before[4]); shown.set('picH', before[3]);
      if (PAPERS[paperName(before[2])]) paper.value = before[2].endsWith(':lying') ? paperName(before[2]) : lying(before[2]);
    };
    const undo = () => { f.picW.value = before[0]; f.picH.value = before[1]; paper.value = before[2]; shown.set('picW', before[3]); shown.set('picH', before[4]); };
    let now = null;
    flip();
    try { now = read(); build(); } catch (e) {
      undo();
      const arch = now?.outline === 'arch' && now.picH - now.picW / 2 < 2;
      refresh();
      err.textContent = arch ? t('frame.swap.arch') : t('frame.swap.no', { why: e.code === 'num' ? t('frame.err.num', { what: t('frame.f.' + String(e.what).toLowerCase()) }) : say(e) });
      return;
    }
    changed();
  });
  for (const k of Object.keys(f)) {
    if (k.startsWith('row.') || k === 'btnNote') continue;
    const e = f[k];
    e.addEventListener(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', changed);
  }

  if (start) ok.textContent = t('frame.update');
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-pframe-h' }, t('frame.h'))),
    el('div', { className: 'mc-dialog-text mc-props', style: 'max-height:62vh;overflow:auto' }, prev, el('div', { style: 'grid-column:span 1' }, line, warn, err, sliderRow), ...sections, el('p', { className: 'mc-note', style: 'grid-column:1/-1' }, t('frame.note.kept'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-pframe-h', dataset: { dialog: 'pframe' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!built) { e.preventDefault(); return; } go = true; saveState(); });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', async () => {
    clearTimeout(timer);
    dlg.remove();
    if (!go) { ctx.done(null); return; }
    let r = null;
    try {
      const o = read();
      o.n = 16;
      const record = { settings: { ...o }, paper: paper.value };
      delete record.settings.n;
      const need = o.layout !== 'one' || o.tabs > 0 || o.hangers !== 'none' || o.split;
      if (need) {
        ctx.say?.(t('frame.loading'));
        const L = await ctx.solidsLib(), M = await L.manifold();
        o.cut = (keep, cutters) => ctx.cutTris(M, keep, cutters);
        o.join = (list) => ctx.joinTris(M, list);
      }
      const frame = layoutSolid(o);
      let place;
      if (o.split) place = splitFrame(frame, o).map((p, i) => ({ tris: p.tris, name: t('frame.name.piece', { n: i + 1 }), dx: p.dx, dy: p.dy, dz: 0 }));
      else place = [{ tris: frame.tris, name: t('frame.name'), dx: 0, dy: 0, dz: 0 }];
      r = await ctx.placeParts(place, record);
      r.stats = frame.stats; r.parts = place.length;
      if (frame.stats.buttons) ctx.say?.(t('frame.buttons.count', { n: frame.stats.buttons }));
    } catch (e) { ctx.say?.(e.code ? say(e) : t('frame.err.place', { error: e.message })); }
    ctx.done(r);
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  profileSel.focus();
  return dlg;
}
