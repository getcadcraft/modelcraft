/* SPDX-License-Identifier: Apache-2.0 */
/**
 * picture-frame-dialog.js — Picture frame… (0.14 MW.463; maths in picture-frame-solid.js). One <dialog>: the picture (a paper size
 * or typed sizes), the outline, the moulding profile and outer edge, the rabbet (glass, mat, backing, lip, clearance), the overhang
 * limit, turn tabs, keyhole hangers and a split into four pieces; a turnable grey preview, a line of sizes and a warning line.
 * OK places the frame (or its four pieces, laid apart) as groups, one undo step. Lengths are typed in the unit the app shows
 * (parseLength) and built in millimetres. Last settings kept in localStorage.
 * ctx = {root, t, units, formatLength, parseLength, solidsLib, cutTris, joinTris, placeParts, say, done}.
 */
import { el } from './ui-util.js';
import { frameSolid, splitFrame, PROFILES, EDGES, OUTLINES, PAPERS, HANGERS } from './picture-frame-solid.js';

const STORE = 'mc.pframe.v1';
const DEFAULTS = {
  paper: 'custom', picW: 100, picH: 150, outline: 'rect', cornerR: 15, profile: 'ogee', mouldW: 20, mouldH: 12, edge: 'round',
  glassT: 2, matT: 0, backT: 3, lip: 5, clear: 0.5, maxOverhang: 45, tabs: 0, hangers: 'none', split: false,
};
const LEN = ['picW', 'picH', 'cornerR', 'mouldW', 'mouldH', 'glassT', 'matT', 'backT', 'lip', 'clear'];

export function openPictureFrameDialog(ctx) {
  const { root, t, units: u, formatLength, parseLength } = ctx;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  if (saved.hangers === undefined && saved.hang) saved.hangers = 'middle';   // 0.16 MW.1018: settings kept with the older tick
  delete saved.hang;
  const S = { ...DEFAULTS, ...saved };
  let built = null, yaw = -0.6, pitch = 0.6, timer = 0;
  const mmTxt = (v) => formatLength(v / 1000, u);
  const f = {};
  const input = (key, extra = {}) => (f[key] = el('input', { type: 'text', className: 'mc-input', value: LEN.includes(key) ? mmTxt(S[key]) : String(S[key]), autocomplete: 'off', dataset: { fField: key, comma: '' }, ...extra }));   // MW.1746: data-comma reads 2,5
  const choice = (key, items, pre) => { const s = (f[key] = el('select', { className: 'mc-select', dataset: { fField: key } }, ...items.map((k) => el('option', { value: k }, t(pre + k.toLowerCase()))))); s.value = items.includes(S[key]) ? S[key] : items[0]; return s; };
  const check = (key) => { const c = (f[key] = el('input', { type: 'checkbox', dataset: { fField: key } })); c.checked = !!S[key]; return c; };
  const row = (key, label, ...kids) => { const r = el('div', { className: 'mc-row', dataset: { fRow: key } }, el('span', { className: 'k' }, label), ...kids); (f['row.' + key] = r); return r; };
  // i18n-ignore: CSS style text
  const head = (txt) => el('h3', { className: 'mc-h', style: 'margin:.6em 0 .2em;grid-column:1/-1' }, txt);

  const paper = choice('paper', ['custom', ...Object.keys(PAPERS)], 'frame.paper.');
  const outlineSel = choice('outline', OUTLINES, 'frame.outline.');
  const profileSel = choice('profile', PROFILES, 'frame.profile.');
  const edgeSel = choice('edge', EDGES, 'frame.edge.');
  const prev = el('canvas', { width: 300, height: 300, className: 'mc-vase-prev', role: 'img', 'aria-label': t('frame.preview'), dataset: { fPreview: '' }, style: 'background:#f4f4f4;border:1px solid #888;touch-action:none;max-width:100%;cursor:grab' });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { fLine: '' } });
  const warn = el('p', { className: 'mc-note', role: 'status', dataset: { fWarn: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { fErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { fApply: '' } }, t('frame.apply'));

  const sections = [
    head(t('frame.h.picture')), row('paper', t('frame.paper'), paper), row('picW', t('frame.picw'), input('picW')), row('picH', t('frame.pich'), input('picH')),
    head(t('frame.h.outline')), row('outline', t('frame.outline'), outlineSel), row('cornerR', t('frame.cornerr'), input('cornerR')),
    head(t('frame.h.moulding')), row('profile', t('frame.profile'), profileSel), row('mouldW', t('frame.mouldw'), input('mouldW')), row('mouldH', t('frame.mouldh'), input('mouldH')), row('edge', t('frame.edge'), edgeSel),
    head(t('frame.h.rabbet')), row('glassT', t('frame.glasst'), input('glassT')), row('matT', t('frame.matt'), input('matT')), row('backT', t('frame.backt'), input('backT')),
    row('lip', t('frame.lip'), input('lip')), row('clear', t('frame.clear'), input('clear')), row('maxOverhang', t('frame.maxover'), input('maxOverhang', { inputMode: 'numeric' })),
    head(t('frame.h.options')), row('tabs', t('frame.tabs'), input('tabs', { inputMode: 'numeric' })), row('hangers', t('frame.hangers'), choice('hangers', HANGERS, 'frame.hangers.')), row('split', t('frame.split'), check('split')),
  ];

  const num = (key) => { const v = Number(String(f[key].value).replace(',', '.')); if (!Number.isFinite(v)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v; };
  const len = (key) => { const v = parseLength(f[key].value, u); if (v === null || !(v * 1000 >= 0)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v * 1000; };
  const read = () => ({
    picW: len('picW'), picH: len('picH'), outline: outlineSel.value, cornerR: len('cornerR'), profile: profileSel.value, edge: edgeSel.value,
    mouldW: len('mouldW'), mouldH: len('mouldH'), glassT: len('glassT'), matT: len('matT'), backT: len('backT'), lip: len('lip'), clear: len('clear'),
    maxOverhang: num('maxOverhang'), tabs: Math.max(0, Math.min(6, Math.round(num('tabs')))), hangers: f.hangers.value, split: f.split.checked,
  });
  const saveState = () => {
    const out = { ...S };
    for (const k of Object.keys(DEFAULTS)) {
      const e = f[k]; if (!e) continue;
      if (e.type === 'checkbox') out[k] = e.checked;
      else if (LEN.includes(k)) { const v = parseLength(e.value, u); if (v !== null && v >= 0) out[k] = v * 1000; }
      else if (e.tagName === 'SELECT') out[k] = e.value;
      else { const v = Number(String(e.value).replace(',', '.')); if (Number.isFinite(v)) out[k] = v; }
    }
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
  prev.addEventListener('pointermove', (ev) => { if (!turn) return; yaw += (ev.clientX - turn[0]) * 0.01; pitch = Math.max(-1.4, Math.min(1.4, pitch + (ev.clientY - turn[1]) * 0.01)); turn = [ev.clientX, ev.clientY]; if (built) draw(built.frame.tris); });
  prev.addEventListener('pointerup', () => { turn = null; prev.style.cursor = 'grab'; });

  // the preview has no solid library: a stand-in that hands the solid back runs every check (tabs, hangers) without cutting
  const build = () => { const o = read(); o.n = 14; o.cut = (keep) => keep; const frame = frameSolid(o); return { o, frame }; };
  const refresh = () => {
    const show = (k, v) => { f['row.' + k].hidden = !v; };
    show('cornerR', outlineSel.value === 'rounded'); show('picW', true); show('picH', true);
    err.textContent = ''; warn.textContent = ''; built = null; ok.disabled = true;
    try {
      const b = build();
      built = b; ok.disabled = false;
      draw(b.frame.tris);
      const s = b.frame.stats;
      line.textContent = t('frame.size', { w: mmTxt(s.width), d: mmTxt(s.depth), h: mmTxt(s.height), v: s.volume.toFixed(1), rd: mmTxt(s.rabbetDepth), rw: mmTxt(s.rabbetW), rh: mmTxt(s.rabbetH) }) + ' ' + t(s.triangles > 8000 ? 'frame.mesh' : 'frame.group');
      const w = [];
      if (s.flattened) w.push(t('frame.warn.flat', { a: Math.round(b.o.maxOverhang) }));
      w.push(t('frame.note.bridge', { b: mmTxt(s.bridge) }));
      warn.textContent = w.join(' ');
    } catch (e) {
      line.textContent = '';
      err.textContent = e.code === 'num' ? t('frame.err.num', { what: t('frame.f.' + String(e.what).toLowerCase()) }) : say(e);
    }
  };
  const changed = () => { clearTimeout(timer); timer = setTimeout(refresh, 120); };
  paper.addEventListener('change', () => {
    const p = PAPERS[paper.value];
    if (p) { f.picW.value = mmTxt(p[0]); f.picH.value = mmTxt(p[1]); }
  });
  for (const k of ['picW', 'picH']) f[k].addEventListener('input', () => { paper.value = 'custom'; });
  for (const k of Object.keys(f)) {
    if (k.startsWith('row.')) continue;
    const e = f[k];
    e.addEventListener(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', changed);
  }

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-pframe-h' }, t('frame.h'))),
    el('div', { className: 'mc-dialog-text mc-props', style: 'max-height:62vh;overflow:auto' }, prev, el('div', { style: 'grid-column:span 1' }, line, warn, err), ...sections, el('p', { className: 'mc-note', style: 'grid-column:1/-1' }, t('frame.note'))),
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
      const need = o.tabs > 0 || o.hangers !== 'none' || o.split;
      if (need) {
        ctx.say?.(t('frame.loading'));
        const L = await ctx.solidsLib(), M = await L.manifold();
        o.cut = (keep, cutters) => ctx.cutTris(M, keep, cutters);
        o.join = (list) => ctx.joinTris(M, list);
      }
      const frame = frameSolid(o);
      let place;
      if (o.split) place = splitFrame(frame, o).map((p, i) => ({ tris: p.tris, name: t('frame.name.piece', { n: i + 1 }), dx: p.dx, dy: p.dy, dz: 0 }));
      else place = [{ tris: frame.tris, name: t('frame.name'), dx: 0, dy: 0, dz: 0 }];
      r = await ctx.placeParts(place);
      r.stats = frame.stats; r.parts = place.length;
    } catch (e) { ctx.say?.(e.code ? say(e) : t('frame.err.place', { error: e.message })); }
    ctx.done(r);
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  profileSel.focus();
  return dlg;
}
