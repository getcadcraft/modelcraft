/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grid-bin-dialog.js — Grid bin and baseplate… (0.13 MW.102; maths in grid-bin-solid.js). One <dialog>: what to make (Bin,
 * Open box, Baseplate), the fields of that kind, a Fit page (clearance and hole sizes, with Reset), a turnable grey preview,
 * a line of sizes, and for a baseplate the pieces drawn in plan. OK places each solid as its own group, one undo step.
 * Lengths are typed in the unit the app shows (parseLength), built in millimetres. Last settings kept in localStorage.
 * ctx = {root, t, units, formatLength, parseLength, cutTris, joinTris, placeParts, say, done}.
 */
import { el } from './ui-util.js';
import { pref as platePref } from './plate-pieces-mc.js';   // 0.14 MW.474: One piece per plate
import { binSolid, baseplateSolids, cleanFit, GRID, MAX_BIN_UNITS, MAX_PLATE_UNITS, GROUP_MAX_TRIS } from './grid-bin-solid.js';

const STORE = 'mc.gridbin.v1';
const KINDS = ['bin', 'open', 'plate'];
const DEFAULTS = {
  kind: 'bin', u: 2, v: 1, n: 3, lip: true, nx: 1, ny: 1, wall: GRID.wall, divider: GRID.divider, floor: GRID.floor, scoop: false, shelf: false, holes: 'none',
  openH: 30, margin: GRID.margin, plateMode: 'plain', plateFloor: GRID.plateFloor, split: false, bedW: 220, bedD: 220, tabs: true, tabGap: GRID.tabGap,
  clearance: GRID.clearance, magnetD: GRID.magnetD, magnetH: GRID.magnetH, screwD: GRID.screwD, screwH: GRID.screwH,
};
const LEN = ['wall', 'divider', 'floor', 'openH', 'margin', 'plateFloor', 'bedW', 'bedD', 'tabGap', 'clearance', 'magnetD', 'magnetH', 'screwD', 'screwH'];
const FITKEYS = ['clearance', 'magnetD', 'magnetH', 'screwD', 'screwH'];
const PIECE_GAP = 15;

export function openGridBinDialog(ctx) {
  const { root, t, units: u, formatLength, parseLength } = ctx;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const S = { ...DEFAULTS, ...saved };
  if (!KINDS.includes(S.kind)) S.kind = 'bin';
  S.perPlate = platePref.perPlate;   // remembered for the visit, not saved with the sizes
  let built = null, yaw = -0.6, pitch = 0.5, timer = 0, page = 'make';
  // the grid is in millimetres and its fit values need every digit (0.25, 4.65): shown in exact mm, never rounded to the display places
  const mmTxt = (v) => +(+v).toFixed(4) + ' mm';
  void formatLength;
  const f = {};
  const input = (key, extra = {}) => (f[key] = el('input', { type: 'text', className: 'mc-input', value: LEN.includes(key) ? mmTxt(S[key]) : String(S[key]), autocomplete: 'off', dataset: { gField: key }, ...extra }));
  const choice = (key, items, pre) => { const s = (f[key] = el('select', { className: 'mc-select', dataset: { gField: key } }, ...items.map((k) => el('option', { value: k }, t(pre + k))))); s.value = S[key]; return s; };
  const check = (key) => { const c = (f[key] = el('input', { type: 'checkbox', dataset: { gField: key } })); c.checked = !!S[key]; return c; };
  const row = (key, label, ...kids) => (f['row.' + key] = el('div', { className: 'mc-row', dataset: { gRow: key } }, el('span', { className: 'k' }, label), ...kids));
  // i18n-ignore: CSS style text
  const head = (key, txt) => (f['row.' + key] = el('h3', { className: 'mc-h', style: 'margin:.6em 0 .2em', dataset: { gRow: key } }, txt));
  const cnt = { inputMode: 'numeric' };

  const kindSel = choice('kind', KINDS, 'gridbin.kind.');
  const holesSel = choice('holes', ['none', 'magnet', 'screw', 'both'], 'gridbin.holes.');
  const plateSel = choice('plateMode', ['plain', 'magnet', 'screw', 'both'], 'gridbin.plate.');
  const prev = el('canvas', { width: 300, height: 260, className: 'mc-gridbin-prev', role: 'img', 'aria-label': t('gridbin.preview'), dataset: { gPreview: '' }, style: 'background:#f4f4f4;border:1px solid #888;touch-action:none;max-width:100%;cursor:grab' });
  const plan = el('canvas', { width: 300, height: 120, className: 'mc-gridbin-plan', role: 'img', 'aria-label': t('gridbin.plan'), dataset: { gPlan: '' }, style: 'background:#fff;border:1px solid #888;max-width:100%' });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { gLine: '' } });
  const pieces = el('p', { className: 'mc-note', role: 'status', dataset: { gPieces: '' } });
  const warn = el('p', { className: 'mc-note', role: 'status', dataset: { gWarn: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { gErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { gApply: '' } }, t('gridbin.apply'));
  const reset = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gReset: '' } }, t('gridbin.fit.reset'));
  const tabMake = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gPage: 'make' }, 'aria-pressed': 'true' }, t('gridbin.page.make'));
  const tabFit = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { gPage: 'fit' }, 'aria-pressed': 'false' }, t('gridbin.page.fit'));

  const sections = [
    el('div', { className: 'mc-row', dataset: { gRow: 'pages' } }, tabMake, tabFit),
    row('kind', t('gridbin.kind'), kindSel),
    row('u', t('gridbin.u', { max: MAX_BIN_UNITS }), input('u', cnt)), row('v', t('gridbin.v', { max: MAX_BIN_UNITS }), input('v', cnt)),
    row('n', t('gridbin.n'), input('n', cnt)), row('openH', t('gridbin.openh'), input('openH')),
    row('lip', t('gridbin.lip'), check('lip')),
    row('nx', t('gridbin.nx'), input('nx', cnt)), row('ny', t('gridbin.ny'), input('ny', cnt)),
    row('wall', t('gridbin.wall'), input('wall')), row('divider', t('gridbin.divider'), input('divider')), row('floor', t('gridbin.floor'), input('floor')),
    row('scoop', t('gridbin.scoop'), check('scoop')), row('shelf', t('gridbin.shelf'), check('shelf')),
    row('holes', t('gridbin.holes'), holesSel),
    row('plateMode', t('gridbin.platemode'), plateSel), row('plateFloor', t('gridbin.platefloor'), input('plateFloor')),
    row('margin', t('gridbin.margin'), input('margin')),
    row('split', t('gridbin.split'), check('split')), row('perPlate', t('ppp.label'), check('perPlate')), row('bedW', t('gridbin.bedw'), input('bedW')), row('bedD', t('gridbin.bedd'), input('bedD')),
    row('tabs', t('gridbin.tabs'), check('tabs')), row('tabGap', t('gridbin.tabgap'), input('tabGap')),
    head('h.fit', t('gridbin.h.fit')), el('p', { className: 'mc-note', dataset: { gRow: 'fitnote' } }, t('gridbin.fit.note')),
    row('clearance', t('gridbin.clearance'), input('clearance')), row('magnetD', t('gridbin.magnetd'), input('magnetD')), row('magnetH', t('gridbin.magneth'), input('magnetH')),
    row('screwD', t('gridbin.screwd'), input('screwD')), row('screwH', t('gridbin.screwh'), input('screwH')),
    el('div', { className: 'mc-row', dataset: { gRow: 'resetrow' } }, reset),
  ];
  f['row.fitnote'] = sections.find((e) => e.dataset && e.dataset.gRow === 'fitnote');
  f['row.pages'] = sections[0]; f['row.resetrow'] = sections[sections.length - 1];

  const num = (key) => { const v = Number(String(f[key].value).replace(',', '.')); if (!Number.isFinite(v)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v; };
  const len = (key) => { const v = parseLength(f[key].value, u); if (v === null || !(v * 1000 >= 0)) throw Object.assign(new Error(key), { code: 'num', what: key }); return Math.round(v * 1e9) / 1e6; };
  const readFit = () => cleanFit(Object.fromEntries(FITKEYS.map((k) => [k, len(k)])));
  const read = () => {
    const kind = kindSel.value, fit = readFit();
    if (kind === 'plate') {
      const mode = plateSel.value, o = { u: Math.round(num('u')), v: Math.round(num('v')), margin: len('margin'), fit, tabs: f.tabs.checked, tabGap: len('tabGap'), join: ctx.joinTris, cut: ctx.cutTris };
      if (mode !== 'plain') { o.floor = len('plateFloor'); o.holes = mode; }
      if (f.split.checked) o.bed = { w: len('bedW'), d: len('bedD') };
      return { kind, o };
    }
    const o = { kind, u: Math.round(num('u')), v: Math.round(num('v')), wall: len('wall'), floor: len('floor'), holes: holesSel.value, fit, join: ctx.joinTris, cut: ctx.cutTris };
    if (kind === 'bin') Object.assign(o, { n: Math.round(num('n')), lip: f.lip.checked, nx: Math.round(num('nx')), ny: Math.round(num('ny')), divider: len('divider'), scoop: f.scoop.checked, shelf: f.shelf.checked });
    else o.height = len('openH');
    return { kind, o };
  };
  const saveState = () => {
    const out = { ...S };
    for (const k of Object.keys(DEFAULTS)) {
      const e = f[k]; if (!e) continue;
      if (e.type === 'checkbox') out[k] = e.checked;
      else if (LEN.includes(k)) { const v = parseLength(e.value, u); if (v !== null && v >= 0) out[k] = Math.round(v * 1e9) / 1e6; }
      else if (e.tagName === 'SELECT') out[k] = e.value;
      else { const v = Number(String(e.value).replace(',', '.')); if (Number.isFinite(v)) out[k] = v; }
    }
    try { localStorage.setItem(STORE, JSON.stringify(out)); } catch { /* storage off */ }
  };
  const say = (e) => {
    const p = { min: e.min != null ? +(+e.min).toFixed(2) : '', max: e.max != null ? +(+e.max).toFixed(1) : '', triangles: e.triangles ?? '', limit: 100000, what: e.what ? t('gridbin.f.' + String(e.what).toLowerCase()) : '', error: e.message };
    return t('gridbin.err.' + (e.code || 'x'), p);
  };

  /** A preview of the grey solids: painter's order, flat shading, turned with the pointer. */
  const draw = (tris) => {
    const g = prev.getContext('2d'), W = prev.width, Hh = prev.height;
    g.clearRect(0, 0, W, Hh);
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const tr of tris) for (const p of tr) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const c = lo.map((v, k) => (v + hi[k]) / 2), size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), k = (Math.min(W, Hh) * 0.9) / size;
    const proj = (p) => {
      const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
      const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      return [W / 2 + x1 * k, Hh / 2 - (z * cp - y1 * sp) * k, y1 * cp + z * sp];
    };
    const L = [-0.4, -0.5, 0.75], ll = Math.hypot(...L), list = [];
    for (const tr of tris) {
      const a = proj(tr[0]), b = proj(tr[1]), d = proj(tr[2]);
      if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) continue;
      const e1 = [tr[1][0] - tr[0][0], tr[1][1] - tr[0][1], tr[1][2] - tr[0][2]], e2 = [tr[2][0] - tr[0][0], tr[2][1] - tr[0][1], tr[2][2] - tr[0][2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const lx = nx * cy - ny * sy, ly = nx * sy + ny * cy;
      const sh = Math.max(0, (lx * L[0] + (ly * cp + nz * sp) * L[1] + (-ly * sp + nz * cp) * L[2]) / ll);
      list.push([a, b, d, (a[2] + b[2] + d[2]) / 3, sh]);
    }
    list.sort((p, q) => q[3] - p[3]);
    for (const [a, b, d, , sh] of list) {
      const v = Math.round(90 + 140 * sh);
      g.fillStyle = `rgb(${v},${v},${v})`; g.strokeStyle = g.fillStyle; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill(); g.stroke();
    }
  };
  /** The pieces of a baseplate in plan, numbered. */
  const drawPlan = (parts) => {
    const g = plan.getContext('2d'), W = plan.width, Hh = plan.height;
    g.clearRect(0, 0, W, Hh);
    if (!parts) return;
    let x1 = 0, y1 = 0;
    for (const p of parts) { x1 = Math.max(x1, p.stats.hi[0]); y1 = Math.max(y1, p.stats.hi[1]); }
    const k = Math.min((W - 10) / x1, (Hh - 10) / y1);
    g.strokeStyle = '#333'; g.fillStyle = '#333'; g.font = '11px sans-serif';
    parts.forEach((p, i) => {
      const x = 5 + p.stats.lo[0] * k, y = Hh - 5 - p.stats.hi[1] * k;
      g.fillStyle = i % 2 ? '#dde' : '#eed'; g.fillRect(x, y, p.stats.width * k, p.stats.depth * k);
      g.strokeRect(x, y, p.stats.width * k, p.stats.depth * k);
      g.fillStyle = '#333'; g.fillText(String(i + 1), x + 4, y + 13);
    });
  };

  /** What to place: each solid as its own part, pieces side by side with a gap, flat on z = 0. */
  const makeParts = (b) => {
    if (b.kind !== 'plate') return [{ tris: b.res.tris, name: t('gridbin.name.' + b.kind), dx: 0, dy: 0, dz: 0 }];
    const n = b.res.length;
    return b.res.map((p, i) => ({ tris: p.tris, name: n === 1 ? t('gridbin.name.plate') : t('gridbin.name.piece', { i: i + 1, n }), dx: p.index[0] * PIECE_GAP, dy: p.index[1] * PIECE_GAP, dz: 0 }));
  };
  const build = () => {
    const { kind, o } = read();
    if (typeof ctx.cutTris !== 'function') throw Object.assign(new Error('lib'), { code: 'cut' });
    const res = kind === 'plate' ? baseplateSolids(o) : binSolid(o);
    return { kind, o, res };
  };
  const refresh = () => {
    const kind = kindSel.value, plate = kind === 'plate', bin = kind === 'bin', open = kind === 'open', fitPage = page === 'fit';
    const show = (k, v) => { f['row.' + k].hidden = !v || (k !== 'pages' && k !== 'kind' ? false : false); };
    for (const k of Object.keys(f)) if (k.startsWith('row.')) f[k].hidden = true;
    const on = (...ks) => { for (const k of ks) f['row.' + k].hidden = false; };
    on('pages');
    if (fitPage) on('h.fit', 'fitnote', ...FITKEYS, 'resetrow');
    else {
      on('kind', 'u', 'v');
      if (bin) on('n', 'lip', 'nx', 'ny', 'wall', 'divider', 'floor', 'scoop', 'shelf', 'holes');
      if (open) on('openH', 'wall', 'floor', 'holes');
      if (plate) { on('plateMode', 'margin', 'split', 'tabs'); if (plateSel.value !== 'plain') on('plateFloor'); if (f.split.checked) on('bedW', 'bedD', 'perPlate'); if (f.tabs.checked && f.split.checked) on('tabGap'); }
    }
    void show;
    tabMake.setAttribute('aria-pressed', String(!fitPage)); tabFit.setAttribute('aria-pressed', String(fitPage));
    f.u.closest('.mc-row').querySelector('.k').textContent = t('gridbin.u', { max: plate ? MAX_PLATE_UNITS : MAX_BIN_UNITS });
    f.v.closest('.mc-row').querySelector('.k').textContent = t('gridbin.v', { max: plate ? MAX_PLATE_UNITS : MAX_BIN_UNITS });
    err.textContent = ''; warn.textContent = ''; pieces.textContent = ''; built = null; ok.disabled = true;
    try {
      const b = build();
      built = b; ok.disabled = false;
      const parts = makeParts(b);
      const sh = parts.map((p) => p.tris.map((tr) => tr.map((q) => [q[0] + p.dx, q[1] + p.dy, q[2]]))).flat();
      draw(sh);
      if (plate) {
        drawPlan(b.res);
        const all = b.res, tri = all.reduce((a, p) => a + p.stats.triangles, 0), vol = all.reduce((a, p) => a + p.stats.volume, 0);
        const wd = Math.max(...all.map((p) => p.stats.width)), dp = Math.max(...all.map((p) => p.stats.depth)), hh = Math.max(...all.map((p) => p.stats.height));
        pieces.textContent = t('gridbin.pieces', { n: all.length, w: all.map((p) => p.cells.join('×')).join(', ') });
        line.textContent = t('gridbin.size.plate', { w: mmTxt(wd), d: mmTxt(dp), h: mmTxt(hh), n: tri, v: vol.toFixed(1) }) + ' ' + t(all.some((p) => p.stats.triangles > GROUP_MAX_TRIS) ? 'gridbin.mesh' : 'gridbin.group');
        const bed = b.o.bed;
        if (bed && all.length === 1) warn.textContent = t('gridbin.warn.whole');
      } else {
        drawPlan(null);
        const s = b.res.stats;
        line.textContent = t('gridbin.size', { w: mmTxt(s.width), d: mmTxt(s.depth), h: mmTxt(s.height), n: s.triangles, v: s.volume.toFixed(1) }) + ' ' + t(s.triangles > GROUP_MAX_TRIS ? 'gridbin.mesh' : 'gridbin.group');
      }
    } catch (e) {
      line.textContent = ''; drawPlan(null);
      err.textContent = e.code === 'num' ? t('gridbin.err.num', { what: t('gridbin.f.' + String(e.what).toLowerCase()) }) : say(e);
    }
  };
  const changed = () => { clearTimeout(timer); timer = setTimeout(refresh, 150); };
  for (const k of Object.keys(f)) {
    if (k.startsWith('row.')) continue;
    const e = f[k];
    e.addEventListener(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', changed);
  }
  const goPage = (p) => { page = p; refresh(); };
  tabMake.addEventListener('click', () => goPage('make'));
  tabFit.addEventListener('click', () => goPage('fit'));
  reset.addEventListener('click', () => { for (const k of FITKEYS) f[k].value = mmTxt(GRID[k]); refresh(); });
  let turn = null;
  prev.addEventListener('pointerdown', (ev) => { turn = [ev.clientX, ev.clientY]; prev.setPointerCapture(ev.pointerId); prev.style.cursor = 'grabbing'; });
  prev.addEventListener('pointermove', (ev) => { if (!turn) return; yaw += (ev.clientX - turn[0]) * 0.01; pitch = Math.max(-1.4, Math.min(1.4, pitch + (ev.clientY - turn[1]) * 0.01)); turn = [ev.clientX, ev.clientY]; if (built) { const parts = makeParts(built); draw(parts.map((p) => p.tris.map((tr) => tr.map((q) => [q[0] + p.dx, q[1] + p.dy, q[2]]))).flat()); } });
  prev.addEventListener('pointerup', () => { turn = null; prev.style.cursor = 'grab'; });

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-gridbin-h' }, t('gridbin.h'))),
    el('div', { className: 'mc-dialog-text mc-props', style: 'max-height:62vh;overflow:auto' }, prev, plan, line, pieces, warn, err, ...sections, el('p', { className: 'mc-note' }, t('gridbin.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-gridbin-h', dataset: { dialog: 'gridbin' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!built) { e.preventDefault(); return; } go = true; platePref.perPlate = f.perPlate.checked; saveState(); });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', async () => {
    clearTimeout(timer);
    dlg.remove();
    if (!go || !built) { ctx.done(null); return; }
    let r = null;
    try { r = await ctx.placeParts(makeParts(built), built.kind === 'plate' && f.split.checked && f.perPlate.checked ? { perPlate: true, bed: [built.o.bed.w, built.o.bed.d] } : {}); r.stats = built.kind === 'plate' ? built.res[0].stats : built.res.stats; } catch (e) { ctx.say?.(e.code ? say(e) : t('gridbin.err.place', { error: e.message })); }
    ctx.done(r);
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  kindSel.focus();
  return dlg;
}
