/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mold-dialog.js — Mold from a solid… (0.14 MW.457; maths in mold-solid.js). One <dialog> for one selected closed solid: Mold
 * (two halves) or Pouring frame; pull direction, parting plane (a slider and a typed value), wall, shrink (a list of materials
 * that knows nothing about yours, and a typed percent that always wins), keys, pour hole, vents, layout. A small picture shows
 * the solid with the faces that cannot release in red, and the caught area, as the plane or the direction changes.
 * Stamp and die (0.16 MW.1172): two blocks that press a sheet into the top of the solid; its figures are kept for next time.
 *   openMoldDialog({root, t, model, path, sel, units, formatLength, parseLength, formatVolume, say, M, L,
 *                   isSolid(iid), tris(iid), nameOf(iid), faceDir() → [x,y,z] | null, apply(r) → ids | null, done(r | null)})
 */
import { el } from './ui-util.js';

const DIRS = { 'z+': [0, 0, 1], 'z-': [0, 0, -1], 'x+': [1, 0, 0], 'x-': [-1, 0, 0], 'y+': [0, 1, 0], 'y-': [0, -1, 0] };
const IN3 = 1.6387064e-5;   // m³ in a cubic inch (ModelCraft's own unit is the metre)
const STORE = 'mc-mold-stamp';

export function openMoldDialog(ctx) {
  const { root, t, units, L, M } = ctx;
  const items = ctx.sel.filter((s) => s.t === 'i');
  if (items.length !== 1 || ctx.sel.length !== 1) { ctx.say?.(t('mold.err.count')); ctx.done(null); return null; }
  const iid = items[0].id, name = ctx.nameOf(iid);
  if (!ctx.isSolid(iid)) { ctx.say?.(t('app.solid.open', { name })); ctx.done(null); return null; }
  const tris = ctx.tris(iid);
  const fl = (v) => ctx.formatLength(v, units);
  const D = L.MOLD_DEFAULTS;
  const input = (value, key, label) => el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', inputMode: 'decimal', dataset: { mold: key }, 'aria-label': label });
  const select = (key, label, opts) => el('select', { className: 'mc-select', dataset: { mold: key }, 'aria-label': label }, ...opts.map(([v, text]) => el('option', { value: v }, text)));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);

  const mode = select('mode', t('mold.mode'), [['mold', t('mold.mode.mold')], ['frame', t('mold.mode.frame')], ['stamp', t('mold.mode.stamp')]]);
  const faceDir = ctx.faceDir?.() || null;
  const pull = select('pull', t('mold.pull'), [['z+', t('mold.pull.z+')], ['z-', t('mold.pull.z-')], ['x+', t('mold.pull.x+')], ['x-', t('mold.pull.x-')], ['y+', t('mold.pull.y+')], ['y-', t('mold.pull.y-')], ...(faceDir ? [['face', t('mold.pull.face')]] : [])]);
  const slider = el('input', { type: 'range', min: '0', max: '1000', value: '500', className: 'mc-range', dataset: { mold: 'plane-slider' }, 'aria-label': t('mold.plane') });
  const plane = input('', 'plane', t('mold.plane'));
  const wall = input(fl(D.wall), 'wall', t('mold.wall'));
  const shrink = input('0', 'shrink', t('mold.shrink'));
  const mat = select('material', t('mold.material'), [['custom', t('mold.mat.custom')], ...L.SHRINK_MATERIALS.map((m) => [m.id, t('mold.mat.' + m.id) + ' ' + m.percent + ' % (' + t('mold.mat.' + m.source) + ')'])]);
  const key = select('key', t('mold.key'), [['cone', t('mold.key.cone')], ['round', t('mold.key.round')], ['none', t('mold.key.none')]]);
  const keyD = input(fl(D.keyR * 2), 'keyd', t('mold.keyd'));
  const gap = input(fl(D.gap), 'gap', t('mold.gap'));
  const pourD = input(fl(D.pourD), 'poured', t('mold.poured'));
  const pour = select('pour', t('mold.pour'), [['u+', t('mold.pour.side', { n: 1 })], ['u-', t('mold.pour.side', { n: 2 })], ['v+', t('mold.pour.side', { n: 3 })], ['v-', t('mold.pour.side', { n: 4 })], ['top', t('mold.pour.top')]]);
  const ventD = input(fl(D.ventD), 'ventd', t('mold.ventd'));
  const vent = select('vent', t('mold.vent'), [['top', t('mold.vent.top')], ['local', t('mold.vent.local')], ['none', t('mold.vent.none')]]);
  const layout = select('layout', t('mold.layout'), [['open', t('mold.layout.open')], ['place', t('mold.layout.place')]]);
  const fwall = input(fl(0.005), 'fwall', t('mold.fwall'));
  const ffloor = input(fl(0.005), 'ffloor', t('mold.ffloor'));
  const fclear = input(fl(0.005), 'fclear', t('mold.fclear'));
  // ---- stamp and die: last figures (lengths in metres) come back
  const S = L.STAMP_DEFAULTS;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const len = (k, d) => (Number.isFinite(saved[k]) && saved[k] >= 0 ? saved[k] : d);
  const one = (k, list, d) => (list.includes(saved[k]) ? saved[k] : d);
  const sgap = input(fl(len('sheet', S.sheet)), 'sgap', t('mold.stamp.gap'));
  const swall = input(fl(len('wall', S.wall)), 'swall', t('mold.stamp.wall'));
  const sbase = input(fl(len('base', S.base)), 'sbase', t('mold.stamp.base'));
  const skey = select('skey', t('mold.stamp.pegs'), [['none', t('mold.stamp.pegs.none')], ['cone', t('mold.stamp.pegs.cone')], ['round', t('mold.stamp.pegs.round')]]);
  const sgrip = select('sgrip', t('mold.stamp.grip'), [['none', t('mold.stamp.grip.none')], ['bar', t('mold.stamp.grip.bar')]]);
  skey.value = one('key', ['none', 'cone', 'round'], S.key); sgrip.value = one('grip', ['none', 'bar'], S.grip);
  const autoStep = L.stampStep(tris);
  let typedStep = len('step', 0);   // 0: follow the solid
  const sstep = input(fl(typedStep || autoStep), 'sstep', t('mold.stamp.step'));
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { mold: 'line' } });
  const under = el('p', { className: 'mc-note', role: 'status', dataset: { mold: 'under' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { mold: 'err' } });
  const svgNS = 'http://www.w3.org/2000/svg';
  const pic = document.createElementNS(svgNS, 'svg');
  pic.setAttribute('viewBox', '0 0 300 200'); pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', t('mold.pic'));
  // i18n-ignore: CSS style text
  pic.dataset.mold = 'pic'; pic.style.width = '100%'; pic.style.maxWidth = '360px'; pic.style.border = '1px solid var(--mc-border, #8886)';
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { mold: 'apply' } }, t('mold.apply'));
  const rows = {
    pull: field(t('mold.pull'), pull), plane: field(t('mold.plane'), slider, ' ', plane), wall: field(t('mold.wall'), wall),
    shrink: field(t('mold.shrink'), shrink, ' ', mat), key: field(t('mold.key'), key), keyD: field(t('mold.keyd'), keyD), gap: field(t('mold.gap'), gap),
    pourD: field(t('mold.poured'), pourD), pour: field(t('mold.pour'), pour), ventD: field(t('mold.ventd'), ventD), vent: field(t('mold.vent'), vent), layout: field(t('mold.layout'), layout),
    fwall: field(t('mold.fwall'), fwall), ffloor: field(t('mold.ffloor'), ffloor), fclear: field(t('mold.fclear'), fclear),
    sgap: field(t('mold.stamp.gap'), sgap), swall: field(t('mold.stamp.wall'), swall), sbase: field(t('mold.stamp.base'), sbase), skey: field(t('mold.stamp.pegs'), skey),
    sgrip: field(t('mold.stamp.grip'), sgrip), sstep: field(t('mold.stamp.step'), sstep),
  };
  const moldRows = ['plane', 'wall', 'shrink', 'key', 'keyD', 'gap', 'pourD', 'pour', 'ventD', 'vent', 'layout'], frameRows = ['fwall', 'ffloor', 'fclear'];
  const stampRows = ['sgap', 'swall', 'sbase', 'skey', 'sgrip', 'sstep'], shared = ['keyD', 'gap', 'layout'];   // the mold's rows a stamp also has

  const dirNow = () => (pull.value === 'face' ? faceDir : DIRS[pull.value]);
  let lo = 0, hi = 1, cur = null, lastDir = null;
  const range = () => {   // the extent of the solid along the pull
    const w = dirNow();
    lo = Infinity; hi = -Infinity;
    for (const tri of tris) for (const p of tri) { const s = p[0] * w[0] + p[1] * w[1] + p[2] * w[2]; if (s < lo) lo = s; if (s > hi) hi = s; }
  };
  let planeS = null;   // the plane, exactly: the shown text is rounded, so the figures come from here, not from the field
  const planeValue = () => ctx.parseLength(plane.value.trim(), units);
  const setPlane = (s) => { planeS = s; plane.value = fl(s - lo); slider.value = String(Math.round(1000 * (s - lo) / Math.max(hi - lo, 1e-12))); };
  const abs = () => planeS;
  const num = (el0) => ctx.parseLength(el0.value, units);
  const area = (a) => { const mm2 = a * 1e6; return mm2 >= 1e4 ? (mm2 / 100).toFixed(1) + ' cm²' : mm2.toFixed(1) + ' mm²'; };

  // the picture: the solid from a corner of the pull frame, painter's order, caught faces red
  const draw = (res) => {
    while (pic.firstChild) pic.removeChild(pic.firstChild);
    const w = dirNow(), F = L.pullFrame(w, [0, 0, 0]);
    const yaw = 0.6, pitch = 0.45, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const proj = (p) => {
      const x = p[0] * F.u[0] + p[1] * F.u[1] + p[2] * F.u[2], y = p[0] * F.v[0] + p[1] * F.v[1] + p[2] * F.v[2], z = p[0] * F.w[0] + p[1] * F.w[1] + p[2] * F.w[2];
      const a = x * cy - y * sy, b = x * sy + y * cy;
      return [a, z * cp - b * sp, b * cp + z * sp];   // screen x, screen up, depth
    };
    let list = res.pieces;
    const step = Math.max(1, Math.ceil(list.length / (res.share === undefined ? 4000 : 16000)));   // a stamp's picture keeps every face: gaps in a flat dome read as holes
    if (step > 1) list = list.filter((_, i) => i % step === 0 || _.red);
    const rec = list.map((pc) => { const q = pc.tri.map(proj); return { q, red: pc.red, d: (q[0][2] + q[1][2] + q[2][2]) / 3 }; }).sort((a, b) => a.d - b.d);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const r of rec) for (const p of r.q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const sc = Math.min(280 / Math.max(x1 - x0, 1e-9), 180 / Math.max(y1 - y0, 1e-9));
    const X = (a) => 10 + (a - x0) * sc, Y = (b) => 190 - (b - y0) * sc;
    for (const r of rec) {
      const e = document.createElementNS(svgNS, 'polygon');
      e.setAttribute('points', r.q.map((p) => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' '));
      e.setAttribute('fill', r.red ? '#d62d20' : '#a9b7c4'); e.setAttribute('stroke', r.red ? '#d62d20' : '#a9b7c4'); e.setAttribute('stroke-width', '0.4');
      if (r.red) e.setAttribute('data-red', '1');
      pic.appendChild(e);
    }
  };

  const refresh = () => {
    err.textContent = ''; line.textContent = ''; cur = null;
    const frameMode = mode.value === 'frame', stampMode = mode.value === 'stamp';
    for (const k of moldRows) rows[k].hidden = frameMode || (stampMode && !shared.includes(k));
    for (const k of frameRows) rows[k].hidden = !frameMode;
    for (const k of stampRows) rows[k].hidden = !stampMode;
    if (stampMode && skey.value === 'none') { rows.keyD.hidden = true; rows.gap.hidden = true; }
    rows.pull.querySelector('.k').textContent = stampMode ? t('mold.stamp.press') : t('mold.pull');
    pull.setAttribute('aria-label', stampMode ? t('mold.stamp.press') : t('mold.pull'));
    pic.setAttribute('aria-label', stampMode ? t('mold.stamp.pic') : t('mold.pic'));
    for (const [row, field0, plainKey, stampKey] of [[rows.keyD, keyD, 'mold.keyd', 'mold.stamp.pegd'], [rows.gap, gap, 'mold.gap', 'mold.stamp.peggap'], [rows.layout, layout, 'mold.layout', 'mold.stamp.layout']]) {
      const word = t(stampMode ? stampKey : plainKey);
      row.querySelector('.k').textContent = word; field0.setAttribute('aria-label', word);
    }
    note.textContent = stampMode ? t('mold.stamp.note') : t('mold.note');
    const w = dirNow();
    const dk = w.join(',');
    if (dk !== lastDir) { lastDir = dk; range(); setPlane(L.bestPlane(tris, w)); }
    if (stampMode) { refreshStamp(w); return; }
    const s = abs();
    const res = L.undercuts(tris, w, s === null ? (lo + hi) / 2 : s);
    draw(res);
    under.textContent = frameMode ? '' : (res.area > 0 ? t('mold.under', { area: area(res.area), up: area(res.upper), down: area(res.lower) }) : t('mold.under.none'));
    if (frameMode) {
      const o = { dir: w, wall: num(fwall), floor: num(ffloor), clearance: num(fclear) };
      if (!(o.wall > 0) || !(o.floor > 0) || !(o.clearance >= 0)) { err.textContent = t('mold.bad'); ok.disabled = true; return; }
      const r = L.pouringFrame(M, tris, o);
      if (!r.ok) { err.textContent = t('mold.err.' + r.code); ok.disabled = true; return; }
      cur = { frame: true, o, r };
      line.textContent = t('mold.line.frame', { w: fl(r.stats.outer[0]), d: fl(r.stats.outer[1]), h: fl(r.stats.outer[2]), ml: (r.stats.volume * 1e6).toFixed(1), in3: (r.stats.volume / IN3).toFixed(2) });
      ok.disabled = false;
      return;
    }
    const sh = parseFloat(shrink.value.replace(',', '.'));
    const o = { dir: w, s, wall: num(wall), shrink: sh, key: key.value, keyR: (num(keyD) || 0) / 2, gap: num(gap), pourD: num(pourD), ventD: num(ventD), vent: vent.value, pour: pour.value, layout: layout.value };
    o.keyH = o.keyR * 1.5;
    if (s === null || !(o.wall > 0) || !Number.isFinite(sh) || !(o.gap >= 0) || !(o.pourD > 0) || !(o.ventD > 0) || (o.key !== 'none' && !(o.keyR > 0))) { err.textContent = t('mold.bad'); ok.disabled = true; return; }
    if (s <= lo || s >= hi) { err.textContent = t('mold.err.split'); ok.disabled = true; return; }
    cur = { frame: false, o };
    line.textContent = t('mold.line.mold', { wall: fl(o.wall), shrink: String(sh), up: area(res.upper), down: area(res.lower) });
    ok.disabled = false;
  };
  let uc = null, ucDir = null;
  const refreshStamp = (w) => {
    const dk = w.join(',');
    if (dk !== ucDir) { ucDir = dk; uc = L.stampUndercuts(tris, w); }
    draw(uc);
    under.textContent = uc.area > 0 ? t('mold.stamp.under', { area: area(uc.area), percent: (uc.share * 100).toFixed(1) }) : t('mold.stamp.under.none');
    const o = {
      dir: w, sheet: num(sgap), wall: num(swall), base: num(sbase), step: typedStep, key: skey.value, keyR: (num(keyD) || 0) / 2, gap: num(gap),
      grip: sgrip.value, layout: layout.value,
    };
    o.keyH = o.keyR * 1.5;
    const stepOk = typedStep > 0 || sstep.value.trim() === fl(autoStep) || !sstep.value.trim();
    if (!(o.sheet >= 0 && o.sheet <= 0.010000001) || !(o.wall > 0) || !(o.base > 0) || !stepOk || (o.key !== 'none' && (!(o.keyR > 0) || !(o.gap >= 0)))) { err.textContent = t('mold.stamp.bad'); ok.disabled = true; return; }
    const g = L.stampGrid(tris, w, o.wall, typedStep || autoStep);
    line.textContent = t('mold.stamp.line', { step: fl(typedStep || autoStep), n: g.triangles.toLocaleString('en-US') });
    if (g.fit !== null) { err.textContent = t('mold.stamp.err.detail', { step: fl(g.fit) }); ok.disabled = true; return; }
    cur = { stamp: true, o };
    ok.disabled = false;
  };
  const keep = (o) => {
    try { localStorage.setItem(STORE, JSON.stringify({ sheet: o.sheet, wall: o.wall, base: o.base, step: o.step, key: o.key, grip: o.grip })); } catch { /* storage off */ }
  };
  mode.addEventListener('change', refresh);
  pull.addEventListener('change', refresh);
  slider.addEventListener('input', () => { const sv = Number(slider.value); setPlane(lo + (hi - lo) * sv / 1000); slider.value = String(sv); refresh(); });
  plane.addEventListener('input', () => { const v = planeValue(); planeS = v === null ? null : lo + v; if (v !== null) slider.value = String(Math.round(1000 * v / Math.max(hi - lo, 1e-12))); refresh(); });   // a typed value is taken as typed
  mat.addEventListener('change', () => { const m = L.SHRINK_MATERIALS.find((x) => x.id === mat.value); if (m) shrink.value = String(m.percent); refresh(); });
  shrink.addEventListener('input', () => { mat.value = 'custom'; refresh(); });   // a typed value always wins
  for (const i of [wall, keyD, gap, pourD, ventD, fwall, ffloor, fclear]) i.addEventListener('input', refresh);
  for (const i of [key, pour, vent, layout, skey, sgrip]) i.addEventListener('change', refresh);
  for (const i of [sgap, swall, sbase]) i.addEventListener('input', refresh);
  sstep.addEventListener('input', () => { const v = num(sstep); typedStep = v > 0 ? v : 0; refresh(); });

  const note = el('p', { className: 'mc-note' }, t('mold.note'));
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-mold-h' }, t('mold.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      el('p', { className: 'mc-note' }, t('mold.of', { name })),
      // the stamp's rows stand among the mold's, so that each kind reads in its own order
      field(t('mold.mode'), mode), rows.pull, rows.sgap, rows.swall, rows.sbase, rows.plane, rows.wall, rows.shrink, rows.key, rows.skey, rows.keyD, rows.gap, rows.sgrip, rows.sstep,
      rows.pourD, rows.pour, rows.ventD, rows.vent, rows.layout, rows.fwall, rows.ffloor, rows.fclear, under, line, err, pic, note),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-mold-h', dataset: { dialog: 'mold' } }, form);
  let go = false, made = null;
  form.addEventListener('submit', (e) => {
    if (!cur) { e.preventDefault(); return; }
    if (cur.stamp) {   // the two blocks take a moment: say so, let it paint, then make them
      e.preventDefault();
      const o = cur.o;
      ok.disabled = true; line.textContent = t('mold.stamp.working');
      setTimeout(() => {
        if (!dlg.isConnected || !dlg.open) return;
        let r;
        try { r = L.stampAndDie(M, tris, o); } catch { r = { ok: false, code: 'failed' }; }
        if (!r.ok) {
          ok.disabled = false; line.textContent = '';
          err.textContent = r.code === 'detail' ? t('mold.stamp.err.detail', { step: fl(r.step) }) : r.code === 'pegs' ? t('mold.stamp.err.pegs') : r.code === 'bad' ? t('mold.stamp.bad') : t('mold.err.' + r.code);
          return;
        }
        keep(o);
        made = { stamp: true, r, o };
        go = true;
        dlg.close();
      }, 30);
      return;
    }
    // make it here, so a refusal stays in the dialog
    try {
      const r = cur.frame ? cur.r : L.makeMold(M, tris, cur.o);
      if (!r.ok) { e.preventDefault(); err.textContent = t('mold.err.' + r.code); return; }
      made = { frame: cur.frame, r, o: cur.o };
      go = true;
    } catch (x) { e.preventDefault(); err.textContent = t('mold.err.failed'); }
  });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (!go || !made) { ctx.done(null); return; }
    ctx.done(ctx.apply({ id: iid, name, ...made }));
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  mode.focus();
  return dlg;
}
