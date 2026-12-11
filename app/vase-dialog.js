/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vase-dialog.js — Vase and pot… (0.13 MW.101; maths in vase-solid.js). One <dialog>: Body (with a drawn profile),
 * Cross-section and Top cross-section, Twist, Pattern, Wall, Drain holes, Foot, Saucer, Lid; a turnable grey preview, a line
 * of sizes, and a warning line. OK places the vase, the saucer (under it) and the lid (beside it) as groups, one undo step.
 * Lengths are typed in the unit the app shows (parseLength), built in millimetres. Last settings kept in localStorage.
 * ctx = {root, t, units, formatLength, parseLength, solidsLib, placeParts, pickOutline, say, done}.
 */
import { el } from './ui-util.js';
import { vaseSolid, saucerSolid, lidSolid, BODIES, SECTIONS, PATTERNS } from './vase-solid.js';

const STORE = 'mc.vase.v1';
const DEFAULTS = {
  body: 'belly', height: 120, width: 90, footW: 60, mouthW: 70,
  section: 'round', top: 'same', sides: 8, rounding: 0, starPts: 5, starDepth: 0.3, waveN: 6, waveDepth: 0.15,
  twist: 0, pattern: 'none', patCount: 12, patDepth: 2,
  wall: 'hollow', wallT: 2, floor: 2, holes: 0, holeDia: 8, holeMid: false, midDia: 12, circle: 0, start: 0,
  foot: false, footH: 5, inset: 3, saucer: false, sGap: 3, sRim: 12, lid: false, lGap: 0.4, lLip: 8, knob: false,
  points: [[0, 0.65], [0.35, 1], [0.75, 0.8], [1, 0.75]],
};
const LEN = ['height', 'width', 'footW', 'mouthW', 'wallT', 'floor', 'holeDia', 'midDia', 'circle', 'footH', 'inset', 'sGap', 'sRim', 'lGap', 'lLip', 'patDepth'];

export function openVaseDialog(ctx) {
  const { root, t, units: u, formatLength, parseLength } = ctx;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const S = { ...DEFAULTS, ...saved };
  // settings kept before the hole layout: 1 hole = the middle one, n holes = n on the automatic circle
  if (saved.holeMid === undefined && saved.holes !== undefined) { const n = Math.round(Number(saved.holes) || 0); S.holeMid = n === 1; S.midDia = S.holeDia; if (n === 1) S.holes = 0; }
  S.points = (Array.isArray(S.points) && S.points.length >= 3 && S.points.length <= 12 ? S.points : DEFAULTS.points).map((p) => [Number(p[0]), Number(p[1])]);
  let outline = null, outlineN = 0, built = null, yaw = -0.6, pitch = 0.35, timer = 0, verdict = null;
  const mmTxt = (v) => formatLength(v / 1000, u);
  const f = {};   // field elements by key
  const input = (key, extra = {}) => { const v = key === 'circle' && !(S.circle > 0) ? '' : LEN.includes(key) ? mmTxt(S[key]) : String(S[key]); return (f[key] = el('input', { type: 'text', className: 'mc-input', value: v, autocomplete: 'off', dataset: { vField: key }, ...extra })); };
  const choice = (key, items, pre) => { const s = (f[key] = el('select', { className: 'mc-select', dataset: { vField: key } }, ...items.map((k) => el('option', { value: k }, t(pre + k))))); s.value = S[key]; return s; };
  const check = (key) => { const c = (f[key] = el('input', { type: 'checkbox', dataset: { vField: key } })); c.checked = !!S[key]; return c; };
  const row = (key, label, ...kids) => { const r = el('div', { className: 'mc-row', dataset: { vRow: key } }, el('span', { className: 'k' }, label), ...kids); (f['row.' + key] = r); return r; };
  // i18n-ignore: CSS style text
  const head = (txt) => el('h3', { className: 'mc-h', style: 'margin:.6em 0 .2em' }, txt);

  const body = choice('body', BODIES, 'vase.body.');
  const secSel = choice('section', SECTIONS, 'vase.sec.');
  const topSel = choice('top', ['same', ...SECTIONS.filter((k) => k !== 'outline'), 'outline'], 'vase.top.');
  const patSel = choice('pattern', PATTERNS, 'vase.pat.');
  const wallSel = choice('wall', ['hollow', 'solid'], 'vase.wall.');
  const pick = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { vPick: '' } }, t('vase.pick'));
  const outLine = el('span', { className: 'mc-note', role: 'status', dataset: { vOutline: '' } });
  const canvasD = el('canvas', { width: 180, height: 200, className: 'mc-vase-draw', role: 'img', 'aria-label': t('vase.draw.label'), dataset: { vDraw: '' }, style: 'background:#fff;border:1px solid #888;touch-action:none;max-width:100%' });
  const prev = el('canvas', { width: 280, height: 280, className: 'mc-vase-prev', role: 'img', 'aria-label': t('vase.preview'), dataset: { vPreview: '' }, style: 'background:#f4f4f4;border:1px solid #888;touch-action:none;max-width:100%;cursor:grab' });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { vLine: '' } });
  const warn = el('p', { className: 'mc-note', role: 'status', dataset: { vWarn: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { vErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { vApply: '' } }, t('vase.apply'));

  const sections = [
    head(t('vase.h.body')), row('body', t('vase.body'), body), row('height', t('vase.height'), input('height')), row('width', t('vase.width'), input('width')),
    row('footW', t('vase.footw'), input('footW')), row('mouthW', t('vase.mouthw'), input('mouthW')),
    row('draw', t('vase.draw'), canvasD), el('p', { className: 'mc-note', dataset: { vRow: 'drawnote' } }, t('vase.draw.note')),
    head(t('vase.h.section')), row('section', t('vase.section'), secSel), row('top', t('vase.top'), topSel),
    row('sides', t('vase.sides'), input('sides', { inputMode: 'numeric' })), row('rounding', t('vase.rounding'), input('rounding')),
    row('starPts', t('vase.starpts'), input('starPts', { inputMode: 'numeric' })), row('starDepth', t('vase.stardepth'), input('starDepth')),
    row('waveN', t('vase.waven'), input('waveN', { inputMode: 'numeric' })), row('waveDepth', t('vase.wavedepth'), input('waveDepth')),
    row('outline', t('vase.outline'), pick, outLine),
    head(t('vase.h.twist')), row('twist', t('vase.twist'), input('twist', { inputMode: 'numeric' })),
    head(t('vase.h.pattern')), row('pattern', t('vase.pattern'), patSel), row('patCount', t('vase.patcount'), input('patCount', { inputMode: 'numeric' })), row('patDepth', t('vase.patdepth'), input('patDepth')),
    head(t('vase.h.wall')), row('wall', t('vase.wallkind'), wallSel), row('wallT', t('vase.wallt'), input('wallT')), row('floor', t('vase.floor'), input('floor')),
    head(t('vase.h.holes')), row('holeMid', t('vase.holemid'), check('holeMid')), row('midDia', t('vase.middia'), input('midDia')),
    row('holes', t('vase.holes'), input('holes', { inputMode: 'numeric' })), row('holeDia', t('vase.holedia'), input('holeDia')),
    row('circle', t('vase.circle'), input('circle')), row('start', t('vase.start'), input('start')),
    head(t('vase.h.foot')), row('foot', t('vase.foot'), check('foot')), row('footH', t('vase.footh'), input('footH')), row('inset', t('vase.inset'), input('inset')),
    head(t('vase.h.saucer')), row('saucer', t('vase.saucer'), check('saucer')), row('sGap', t('vase.sgap'), input('sGap')), row('sRim', t('vase.srim'), input('sRim')),
    head(t('vase.h.lid')), row('lid', t('vase.lid'), check('lid')), row('lGap', t('vase.lgap'), input('lGap')), row('lLip', t('vase.llip'), input('lLip')), row('knob', t('vase.knob'), check('knob')),
  ];

  const num = (key, what) => { const v = Number(String(f[key].value).replace(',', '.')); if (!Number.isFinite(v)) throw Object.assign(new Error(what), { code: 'num', what: key }); return v; };
  const len = (key) => { const v = parseLength(f[key].value, u); if (v === null || !(v * 1000 >= 0)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v * 1000; };
  const read = () => {
    const o = {
      body: body.value, height: len('height'), width: len('width'), footW: len('footW'), mouthW: len('mouthW'),
      section: secSel.value, top: topSel.value, twist: num('twist'), pattern: patSel.value, patCount: num('patCount'), patDepth: len('patDepth'),
      hollow: wallSel.value === 'hollow', wall: len('wallT'), floor: len('floor'),
    };
    if (o.body === 'drawn') o.points = S.points;
    const opt = { sides: num('sides'), rounding: Math.min(1, Math.max(0, num('rounding'))), points: num('starPts'), depth: num('starDepth'), count: num('waveN') };
    // star and wave read "depth" differently: give each its own
    const so = (k) => (k === 'star' ? { points: opt.points, depth: opt.depth } : k === 'wave' ? { count: opt.count, depth: Math.min(0.9, num('waveDepth')) } : k === 'polygon' ? { sides: opt.sides, rounding: opt.rounding } : k === 'outline' ? { points: outline } : {});
    o.sectionOpt = so(o.section);
    o.topOpt = so(o.top === 'same' ? o.section : o.top);
    if (o.top === 'same') { o.top = o.section; }
    if (o.hollow) {
      const cnt = Math.round(num('holes')), mid = f.holeMid.checked;
      if (cnt > 25 || cnt < 0) throw Object.assign(new Error('holes'), { code: 'holes25', max: 25 });
      if (mid || cnt > 0) {
        o.holes = { mid, midDia: mid ? len('midDia') : 0, count: cnt, dia: cnt > 0 ? len('holeDia') : 0, circle: String(f.circle.value).trim() === '' ? 0 : len('circle'), start: num('start') };
      }
    }
    if (f.foot.checked) o.foot = { height: len('footH'), inset: len('inset') };
    return o;
  };
  const saveState = () => {
    const out = { ...S };
    for (const k of Object.keys(DEFAULTS)) {
      if (k === 'points') continue;
      const e = f[k]; if (!e) continue;
      if (e.type === 'checkbox') out[k] = e.checked;
      else if (k === 'circle' && String(e.value).trim() === '') out[k] = 0;
      else if (LEN.includes(k)) { const v = parseLength(e.value, u); if (v !== null && v >= 0) out[k] = v * 1000; }
      else if (e.tagName === 'SELECT') out[k] = e.value;
      else { const v = Number(String(e.value).replace(',', '.')); if (Number.isFinite(v)) out[k] = v; }
    }
    try { localStorage.setItem(STORE, JSON.stringify(out)); } catch { /* storage off */ }
  };
  const say = (e) => {
    const p = { min: e.min != null ? +(+e.min).toFixed(2) : '', max: e.maxRows ?? (e.max != null ? +(+e.max).toFixed(1) : ''), count: e.count ?? '', triangles: e.triangles ?? '', limit: 100000, angle: e.angle != null ? Math.round(e.angle) : '', what: e.what ? t('vase.f.' + String(e.what).toLowerCase()) : '', error: e.message };
    return t('vase.err.' + (e.code || 'x'), p);
  };

  /** A preview of the grey solid: painter's order, flat shading, turned with the pointer. */
  const draw = (tris) => {
    const g = prev.getContext('2d'), W = prev.width, Hh = prev.height;
    g.clearRect(0, 0, W, Hh);
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const tr of tris) for (const p of tr) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const c = lo.map((v, k) => (v + hi[k]) / 2), size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), k = (Math.min(W, Hh) * 0.86) / size;
    const proj = (p) => {
      const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
      const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      return [W / 2 + x1 * k, Hh / 2 - (z * cp - y1 * sp) * k, y1 * cp + z * sp];
    };
    const L = [-0.4, -0.5, 0.75], ll = Math.hypot(...L);
    const list = [];
    for (const tr of tris) {
      const a = proj(tr[0]), b = proj(tr[1]), d = proj(tr[2]);
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - a[0], vy = d[1] - a[1];
      if (ux * vy - uy * vx > 0) continue;   // facing away (screen y is down)
      const e1 = [tr[1][0] - tr[0][0], tr[1][1] - tr[0][1], tr[1][2] - tr[0][2]], e2 = [tr[2][0] - tr[0][0], tr[2][1] - tr[0][1], tr[2][2] - tr[0][2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const lx = nx * cy - ny * sy, ly = nx * sy + ny * cy, lz = nz;
      const ex = lx, ey = ly * cp + lz * sp, ez = -ly * sp + lz * cp;   // the normal in view space (y toward the viewer)
      const sh = Math.max(0, (ex * L[0] + ey * L[1] + ez * L[2]) / ll);
      list.push([a, b, d, (a[2] + b[2] + d[2]) / 3, sh]);
    }
    list.sort((p, q) => q[3] - p[3]);
    for (const [a, b, d, , sh] of list) {
      const v = Math.round(90 + 140 * sh);
      g.fillStyle = `rgb(${v},${v},${v})`; g.strokeStyle = g.fillStyle; g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill(); g.stroke();
    }
  };

  /** The drawn profile: x = radius (0 at the left), y = height (the foot at the bottom). */
  const drawProfile = () => {
    const g = canvasD.getContext('2d'), W = canvasD.width, Hh = canvasD.height, pad = 12;
    g.clearRect(0, 0, W, Hh);
    const X = (r) => pad + r * (W - 2 * pad), Y = (fr) => Hh - pad - fr * (Hh - 2 * pad);
    g.strokeStyle = '#bbb'; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(1)); g.stroke();
    const pts = S.points.slice().sort((a, b) => a[0] - b[0]);
    g.strokeStyle = '#333'; g.lineWidth = 1.5; g.beginPath();
    pts.forEach(([fr, r], i) => (i ? g.lineTo(X(r), Y(fr)) : g.moveTo(X(r), Y(fr)))); g.stroke();
    g.fillStyle = '#c33';
    for (const [fr, r] of pts) { g.beginPath(); g.arc(X(r), Y(fr), 4, 0, 7); g.fill(); }
    canvasD._map = { X, Y, W, Hh, pad };
  };
  let dragI = -1;
  const pos = (ev) => { const b = canvasD.getBoundingClientRect(), m = canvasD._map; const px = (ev.clientX - b.left) * (canvasD.width / b.width), py = (ev.clientY - b.top) * (canvasD.height / b.height); return { r: Math.min(1, Math.max(0, (px - m.pad) / (m.W - 2 * m.pad))), fr: Math.min(1, Math.max(0, (m.Hh - m.pad - py) / (m.Hh - 2 * m.pad))), px, py }; };
  const near = (ev) => { const m = canvasD._map, p = pos(ev); let best = -1, bd = 10; S.points.forEach(([fr, r], i) => { const d = Math.hypot(m.X(r) - p.px, m.Y(fr) - p.py); if (d < bd) { bd = d; best = i; } }); return best; };
  canvasD.addEventListener('pointerdown', (ev) => {
    const i = near(ev);
    if (i >= 0) { dragI = i; canvasD.setPointerCapture(ev.pointerId); return; }
    const p = pos(ev), pts = S.points.slice().sort((a, b) => a[0] - b[0]);
    if (S.points.length >= 12) return;
    // a click on the line adds a point there
    for (let k = 0; k < pts.length - 1; k++) {
      if (p.fr >= pts[k][0] && p.fr <= pts[k + 1][0]) {
        const w = (p.fr - pts[k][0]) / ((pts[k + 1][0] - pts[k][0]) || 1), rr = pts[k][1] + w * (pts[k + 1][1] - pts[k][1]), m = canvasD._map;
        if (Math.abs(m.X(rr) - p.px) < 12) { S.points = [...pts, [p.fr, rr]]; dragI = S.points.length - 1; canvasD.setPointerCapture(ev.pointerId); body.value = 'drawn'; changed(); }
        break;
      }
    }
  });
  canvasD.addEventListener('pointermove', (ev) => {
    if (dragI < 0) return;
    const p = pos(ev), P = S.points[dragI];
    P[1] = p.r;
    const fs = S.points.map((q) => q[0]), end = P[0] <= Math.min(...fs) + 1e-9 || P[0] >= Math.max(...fs) - 1e-9;
    if (!end) P[0] = p.fr;
    body.value = 'drawn'; changed();
  });
  canvasD.addEventListener('pointerup', () => { dragI = -1; });
  canvasD.addEventListener('dblclick', (ev) => {
    const i = near(ev);
    if (i < 0 || S.points.length <= 3) return;
    S.points.splice(i, 1); body.value = 'drawn'; changed();
  });
  let turn = null;
  prev.addEventListener('pointerdown', (ev) => { turn = [ev.clientX, ev.clientY]; prev.setPointerCapture(ev.pointerId); prev.style.cursor = 'grabbing'; });
  prev.addEventListener('pointermove', (ev) => { if (!turn) return; yaw += (ev.clientX - turn[0]) * 0.01; pitch = Math.max(-1.4, Math.min(1.4, pitch + (ev.clientY - turn[1]) * 0.01)); turn = [ev.clientX, ev.clientY]; if (built) draw(built.preview); });
  prev.addEventListener('pointerup', () => { turn = null; prev.style.cursor = 'grab'; });

  const build = (final, M) => {
    const o = read();
    o.n = final ? 96 : 48;
    o.rows = final ? Math.max(20, Math.min(80, Math.round(o.height / 3 / 20) * 20)) : 20;
    if (o.section === 'outline' || o.top === 'outline') { if (!outline) throw Object.assign(new Error('outline'), { code: 'nooutline' }); }
    const wantHoles = !!o.holes;
    if (final && o.holes) { o.cut = (keep, cutters) => ctx.cutTris(M, keep, cutters); } else if (o.holes) { o.holesPlanOnly = true; }
    const vase = vaseSolid(o);
    const parts = { vase };
    if (f.saucer.checked) parts.saucer = saucerSolid(vase, { gap: len('sGap'), rim: len('sRim'), wall: o.wall >= 0.4 ? o.wall : 2, floor: o.floor });
    if (f.lid.checked && o.hollow) parts.lid = lidSolid(vase, { gap: len('lGap'), lipDepth: len('lLip'), cap: Math.max(o.wall, 2), knob: f.knob.checked, knobDia: Math.min(16, o.mouthW * 0.5), knobHeight: 10 });
    return { o, wantHoles, parts, preview: [...vase.tris, ...(parts.saucer ? parts.saucer.tris.map((tr) => tr.map((p) => [p[0], p[1], p[2] - parts.saucer.stats.floor])) : []).map((tr) => tr.map((p) => [p[0], p[1], p[2] + 0]))] };
  };
  const refresh = () => {
    // what is offered
    const kind = secSel.value, topK = topSel.value, solid = wallSel.value === 'solid', bd = body.value;
    const show = (k, v) => { f['row.' + k].hidden = !v; };
    show('footW', bd !== 'straight'); show('mouthW', bd === 'barrel' || bd === 'belly' || bd === 'tulip' || bd === 'bottle');
    show('draw', bd === 'drawn'); root.querySelector('[data-v-row="drawnote"]') && (root.querySelector('[data-v-row="drawnote"]').hidden = bd !== 'drawn');
    const any = (k) => kind === k || topK === k || (topK === 'same' && kind === k);
    show('sides', any('polygon')); show('rounding', any('polygon')); show('starPts', any('star')); show('starDepth', any('star')); show('waveN', any('wave')); show('waveDepth', any('wave'));
    show('outline', any('outline'));
    show('patCount', patSel.value !== 'none'); show('patDepth', patSel.value !== 'none');
    show('wallT', !solid); show('floor', !solid); for (const k of ['holeMid', 'midDia', 'holes', 'holeDia', 'circle', 'start']) show(k, !solid);
    show('midDia', !solid && f.holeMid.checked); show('lid', !solid);
    show('lGap', !solid && f.lid.checked); show('lLip', !solid && f.lid.checked); show('knob', !solid && f.lid.checked);
    show('footH', f.foot.checked); show('inset', f.foot.checked); show('sGap', f.saucer.checked); show('sRim', f.saucer.checked);
    err.textContent = ''; warn.textContent = ''; built = null; ok.disabled = true;
    outLine.textContent = outline ? t('vase.outline.have', { n: outlineN }) : t('vase.outline.none');
    try {
      const b = build(false);
      built = b; ok.disabled = false;
      draw(b.preview);
      const s = b.parts.vase.stats;
      const fin = estimate(b);
      line.textContent = t('vase.size', { w: mmTxt(s.width), d: mmTxt(s.depth), h: mmTxt(s.height), n: fin, v: s.volume.toFixed(1) }) + (s.thinnest != null ? ' ' + t('vase.thin', { t: s.thinnest.toFixed(2) }) : ' ' + t('vase.solidtop')) + ' ' + t('vase.over', { a: Math.round(s.overhang) }) + ' ' + t(fin > 8000 ? 'vase.mesh' : 'vase.group');
      const w = [];
      if (s.thinnest != null && s.thinnest < 0.8) w.push(t('vase.warn.thin', { t: s.thinnest.toFixed(2) }));
      if (s.overhang > 50) w.push(t('vase.warn.over', { a: Math.round(s.overhang) }));
      if (s.held) w.push(t('vase.warn.held'));
      const hi = b.parts.vase.rings.holes;
      if (hi && hi.left.length) {
        const why = [...new Set(hi.left.map((x) => x.why))].map((c) => t('vase.left.' + c)).join(', ');
        line.textContent += ' ' + t('vase.left', { made: hi.made.length, asked: hi.asked, left: hi.left.length, why });
      }
      warn.textContent = w.join(' ');
    } catch (e) {
      line.textContent = '';
      err.textContent = e.code === 'num' ? t('vase.err.num', { what: t('vase.f.' + String(e.what).toLowerCase()) }) : e.code === 'nooutline' ? t('vase.err.nooutline') : say(e);
    }
  };
  /** The triangle count the full-size build will have (the preview is coarser): counted from the real sizes, no mesh made. */
  const estimate = (b) => {
    const s = b.parts.vase.stats, n = 96, rows = Math.max(20, Math.min(80, Math.round(b.o.height / 3 / 20) * 20)), hollow = b.o.hollow;
    const ratio = (n * rows * (hollow ? 4 : 2)) / (48 * 20 * (hollow ? 4 : 2));
    return Math.round(s.triangles * ratio);
  };
  const changed = () => { drawProfile(); clearTimeout(timer); timer = setTimeout(refresh, 120); };
  for (const k of Object.keys(f)) {
    if (k.startsWith('row.')) continue;
    const e = f[k];
    e.addEventListener(e.tagName === 'SELECT' || e.type === 'checkbox' ? 'change' : 'input', changed);
  }
  const takeOutline = () => {
    const r = ctx.pickOutline?.();
    if (r && r.points) { outline = r.points; outlineN = r.points.length; if (secSel.value !== 'outline') secSel.value = 'outline'; refresh(); } else { err.textContent = t('vase.err.pickfail'); }
  };
  pick.addEventListener('click', takeOutline);

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-vase-h' }, t('vase.h'))),
    el('div', { className: 'mc-dialog-text mc-props', style: 'max-height:62vh;overflow:auto' }, prev, line, warn, err, ...sections, el('p', { className: 'mc-note' }, t('vase.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-vase-h', dataset: { dialog: 'vase' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!built) { e.preventDefault(); return; } go = true; saveState(); });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', async () => {
    clearTimeout(timer);
    dlg.remove();
    if (!go) { ctx.done(null); return; }
    let r = null;
    try {
      let M = null;
      const needCut = built.wantHoles;
      if (needCut) { ctx.say?.(t('vase.loading')); const L = await ctx.solidsLib(); M = await L.manifold(); }
      const b = build(true, M), P = b.parts;
      const lift = P.saucer ? P.saucer.stats.floor : 0;
      const gap = 15, wMax = Math.max(P.vase.stats.width, P.saucer ? P.saucer.stats.width : 0);
      const place = [{ tris: P.vase.tris, name: t('vase.name'), dz: lift }];
      if (P.saucer) place.push({ tris: P.saucer.tris, name: t('vase.name.saucer'), dz: 0 });
      if (P.lid) place.push({ tris: P.lid.tris, name: t('vase.name.lid'), dx: wMax / 2 + P.lid.stats.width / 2 + gap, dz: 0 });
      r = await ctx.placeParts(place);
      r.stats = P.vase.stats; r.parts = place.length;
    } catch (e) { ctx.say?.(e.code ? say(e) : t('vase.err.place', { error: e.message })); }
    ctx.done(r);
  });
  drawProfile();
  refresh();
  root.append(dlg);
  dlg.showModal();
  body.focus();
  return dlg;
}
