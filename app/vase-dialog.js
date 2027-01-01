/* SPDX-License-Identifier: Apache-2.0 */
/**
 * vase-dialog.js — Vase and pot… (0.13 MW.101; maths in vase-solid.js). One <dialog>: Body (with a drawn profile),
 * Cross-section and Top cross-section, Twist, Pattern, Wall, Drain holes, Foot, Saucer, Lid; a turnable grey preview, a line
 * of sizes, and a warning line. OK places the vase, the saucer (under it) and the lid (beside it) as groups, one undo step.
 * Lengths are typed in the unit the app shows (parseLength), built in millimetres. Last settings kept in localStorage.
 * ctx = {root, t, units, formatLength, parseLength, solidsLib, placeParts, pickOutline, cutTris, unionTris, say, done}.
 * 0.15 MW.806: "Make" at the top also gives a lamp shade (fitter ring on spokes, a bulb drawn for clearance) or a night light
 * (base and shade; maths in lamp-solid.js). Those two are built at full size for the preview, with the solid library.
 * 0.16 MW.1371: "Lamp base" (baseSolids): base, cover and clamp bar for a bought holder, with the shade and bulb drawn over it.
 * 0.15: two straight pieces (at the foot, at the mouth) within the height, with a line saying their inside widths.
 */
import { numberTyped, thousandsWords } from './typed-number.js';
import { el } from './ui-util.js';
import { vaseSolid, saucerSolid, lidSolid, straightFacts, BODIES, SECTIONS, PATTERNS } from './vase-solid.js';
import { shadeSolid, nightSolids, baseSolids, SOCKETS, bulbShape, bulbGap } from './lamp-solid.js';

const STORE = 'mc.vase.v1';
const KINDS = ['vase', 'lamp', 'base', 'night'];
const DEFAULTS = {
  kind: 'vase', ringAt: 'top', hole: 40, ringW: 6, ringT: 3, spokes: 4, spokeW: 4, bulb: true, bulbDia: 60, bulbLen: 90, bulbFrom: 10, least: 10,
  baseH: 12, lipH: 4, lipGap: 0.3, pocket: 30, pocketD: 8, notchW: 5, notchH: 6,
  body: 'belly', height: 120, width: 90, footW: 60, mouthW: 70, footStraight: 0, mouthStraight: 0,
  section: 'round', top: 'same', sides: 8, rounding: 0, starPts: 5, starDepth: 0.3, waveN: 6, waveDepth: 0.15,
  twist: 0, pattern: 'none', patCount: 12, patDepth: 2,
  wall: 'hollow', wallT: 2, floor: 2, holes: 0, holeDia: 8, holeMid: false, midDia: 12, circle: 0, start: 0,
  foot: false, footH: 5, inset: 3, saucer: false, sGap: 3, sRim: 12, lid: false, lGap: 0.4, lLip: 8, knob: false,
  points: [[0, 0.65], [0.35, 1], [0.75, 0.8], [1, 0.75]],
  // the lamp base (MW.1371); the holder sizes are starting values to be measured over
  lbShape: 'round', lbH: 70, lbFootW: 120, lbTopW: 100, lbCorner: 15, lbWall: 2.4, lbSocket: 'e27', lbMount: 'cup', lbSeat: SOCKETS.e27.seat, lbSeatD: SOCKETS.e27.seatDepth, lbClamp: false,
  lbTube: 10.5, lbNutShape: 'hex', lbNut: 18, lbNutD: 6, lbCord: 8, lbExit: 'side', lbGrip: 'bar', lbGrommet: 12, lbWeight: 'round', lbWeightD: 40, lbWeightW: 40, lbWeightL: 30, lbWeightH: 15,
  lbClear: 0.3, lbCollar: false, lbShade: true, lbUp: 20,
};
const LB_LEN = ['lbH', 'lbFootW', 'lbTopW', 'lbCorner', 'lbWall', 'lbSeat', 'lbSeatD', 'lbTube', 'lbNut', 'lbNutD', 'lbCord', 'lbGrommet', 'lbWeightD', 'lbWeightW', 'lbWeightL', 'lbWeightH', 'lbClear', 'lbUp'];
const LEN = ['height', 'width', 'footW', 'mouthW', 'wallT', 'floor', 'holeDia', 'midDia', 'circle', 'footH', 'inset', 'sGap', 'sRim', 'lGap', 'lLip', 'patDepth',
  'hole', 'ringW', 'ringT', 'spokeW', 'bulbDia', 'bulbLen', 'bulbFrom', 'least', 'baseH', 'lipH', 'lipGap', 'pocket', 'pocketD', 'notchW', 'notchH', 'footStraight', 'mouthStraight', ...LB_LEN];

export function openVaseDialog(ctx) {
  const { root, t, units: u, formatLength, parseLength } = ctx;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const S = { ...DEFAULTS, ...saved };
  // settings kept before the hole layout: 1 hole = the middle one, n holes = n on the automatic circle
  if (saved.holeMid === undefined && saved.holes !== undefined) { const n = Math.round(Number(saved.holes) || 0); S.holeMid = n === 1; S.midDia = S.holeDia; if (n === 1) S.holes = 0; }
  S.points = (Array.isArray(S.points) && S.points.length >= 3 && S.points.length <= 12 ? S.points : DEFAULTS.points).map((p) => [Number(p[0]), Number(p[1])]);
  let outline = null, outlineN = 0, built = null, yaw = -0.6, pitch = 0.35, timer = 0, verdict = null, lib = null, libAsked = false, closed = false;
  const mmTxt = (v) => formatLength(v / 1000, u);
  const f = {};   // field elements by key
  const input = (key, extra = {}) => { const v = key === 'circle' && !(S.circle > 0) ? '' : LEN.includes(key) ? mmTxt(S[key]) : String(S[key]); return (f[key] = el('input', { type: 'text', className: 'mc-input', value: v, autocomplete: 'off', dataset: { vField: key, comma: '' }, ...extra })); };   // MW.1746: data-comma reads 2,5
  const choice = (key, items, pre) => { const s = (f[key] = el('select', { className: 'mc-select', dataset: { vField: key } }, ...items.map((k) => el('option', { value: k }, t(pre + k))))); s.value = S[key]; return s; };
  const check = (key) => { const c = (f[key] = el('input', { type: 'checkbox', dataset: { vField: key } })); c.checked = !!S[key]; return c; };
  const row = (key, label, ...kids) => { const r = el('div', { className: 'mc-row', dataset: { vRow: key } }, el('span', { className: 'k' }, label), ...kids); (f['row.' + key] = r); return r; };
  // i18n-ignore: CSS style text
  const head = (txt, key) => { const h = el('h3', { className: 'mc-h', style: 'margin:.6em 0 .2em' }, txt); if (key) f['row.' + key] = h; return h; };
  const kindSel = choice('kind', KINDS, 'vase.kind.');
  const ringSel = choice('ringAt', ['top', 'bottom'], 'vase.ringat.');
  const gapLine = el('p', { className: 'mc-note', role: 'status', dataset: { vGap: '' } });
  const noteLine = el('p', { className: 'mc-note', dataset: { vNote: '' } }, t('vase.note'));
  const num1 = (key, label) => row(key, t(label), input(key));
  const pickOf = (key, items) => choice(key, items, 'vase.' + key.toLowerCase() + '.');
  const lbShape = pickOf('lbShape', ['round', 'square', 'vase']), lbSocket = pickOf('lbSocket', Object.keys(SOCKETS)), lbMount = pickOf('lbMount', ['cup', 'tube']);
  const lbNutShape = pickOf('lbNutShape', ['hex', 'round']), lbExit = pickOf('lbExit', ['side', 'under']), lbGrip = pickOf('lbGrip', ['bar', 'grommet']), lbWeight = pickOf('lbWeight', ['round', 'rect', 'none']);
  const lbRow = (key, ...kids) => row(key, t('vase.' + key.toLowerCase()), ...(kids.length ? kids : [input(key)]));
  const baseRows = [
    head(t('vase.h.lbase'), 'hLb'), lbRow('lbShape', lbShape), lbRow('lbH'), lbRow('lbFootW'), lbRow('lbTopW'), lbRow('lbCorner'), lbRow('lbWall'),
    head(t('vase.h.holder'), 'hHolder'), lbRow('lbSocket', lbSocket), lbRow('lbMount', lbMount), lbRow('lbSeat'), lbRow('lbSeatD'), lbRow('lbClamp', check('lbClamp')),
    lbRow('lbTube'), lbRow('lbNutShape', lbNutShape), lbRow('lbNut'), lbRow('lbNutD'),
    head(t('vase.h.cord'), 'hCord'), lbRow('lbCord'), lbRow('lbExit', lbExit), lbRow('lbGrip', lbGrip), lbRow('lbGrommet'),
    head(t('vase.h.under'), 'hUnder'), lbRow('lbWeight', lbWeight), lbRow('lbWeightD'), lbRow('lbWeightW'), lbRow('lbWeightL'), lbRow('lbWeightH'), lbRow('lbClear'),
    head(t('vase.h.onit'), 'hOnIt'), lbRow('lbCollar', check('lbCollar')), lbRow('lbShade', check('lbShade')), lbRow('lbUp'),
  ];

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
  const straightLine = el('p', { className: 'mc-note', role: 'status', dataset: { vStraight: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { vErr: '' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { vApply: '' } }, t('vase.apply'));

  const sections = [
    ...baseRows,
    head(t('vase.h.body'), 'hBody'), row('body', t('vase.body'), body), row('height', t('vase.height'), input('height')), row('width', t('vase.width'), input('width')),
    row('footW', t('vase.footw'), input('footW')), row('mouthW', t('vase.mouthw'), input('mouthW')),
    row('footStraight', t('vase.straightfoot'), input('footStraight')), row('mouthStraight', t('vase.straightmouth'), input('mouthStraight')), straightLine,
    row('draw', t('vase.draw'), canvasD), el('p', { className: 'mc-note', dataset: { vRow: 'drawnote' } }, t('vase.draw.note')),
    head(t('vase.h.section'), 'hSection'), row('section', t('vase.section'), secSel), row('top', t('vase.top'), topSel),
    row('sides', t('vase.sides'), input('sides', { inputMode: 'numeric' })), row('rounding', t('vase.rounding'), input('rounding')),
    row('starPts', t('vase.starpts'), input('starPts', { inputMode: 'numeric' })), row('starDepth', t('vase.stardepth'), input('starDepth')),
    row('waveN', t('vase.waven'), input('waveN', { inputMode: 'numeric' })), row('waveDepth', t('vase.wavedepth'), input('waveDepth')),
    row('outline', t('vase.outline'), pick, outLine),
    head(t('vase.h.twist'), 'hTwist'), row('twist', t('vase.twist'), input('twist', { inputMode: 'numeric' })),
    head(t('vase.h.pattern'), 'hPattern'), row('pattern', t('vase.pattern'), patSel), row('patCount', t('vase.patcount'), input('patCount', { inputMode: 'numeric' })), row('patDepth', t('vase.patdepth'), input('patDepth')),
    head(t('vase.h.wall'), 'hWall'), row('wall', t('vase.wallkind'), wallSel), row('wallT', t('vase.wallt'), input('wallT')), row('floor', t('vase.floor'), input('floor')),
    head(t('vase.h.holes'), 'hHoles'), row('holeMid', t('vase.holemid'), check('holeMid')), row('midDia', t('vase.middia'), input('midDia')),
    row('holes', t('vase.holes'), input('holes', { inputMode: 'numeric' })), row('holeDia', t('vase.holedia'), input('holeDia')),
    row('circle', t('vase.circle'), input('circle')), row('start', t('vase.start'), input('start')),
    head(t('vase.h.foot'), 'hFoot'), row('foot', t('vase.foot'), check('foot')), row('footH', t('vase.footh'), input('footH')), row('inset', t('vase.inset'), input('inset')),
    head(t('vase.h.saucer'), 'hSaucer'), row('saucer', t('vase.saucer'), check('saucer')), row('sGap', t('vase.sgap'), input('sGap')), row('sRim', t('vase.srim'), input('sRim')),
    head(t('vase.h.lid'), 'hLid'), row('lid', t('vase.lid'), check('lid')), row('lGap', t('vase.lgap'), input('lGap')), row('lLip', t('vase.llip'), input('lLip')), row('knob', t('vase.knob'), check('knob')),
    head(t('vase.h.ring'), 'hRing'), row('ringAt', t('vase.ringat'), ringSel), num1('hole', 'vase.hole'), num1('ringW', 'vase.ringw'), num1('ringT', 'vase.ringt'),
    row('spokes', t('vase.spokes'), input('spokes', { inputMode: 'numeric' })), num1('spokeW', 'vase.spokew'),
    head(t('vase.h.bulb'), 'hBulb'), row('bulb', t('vase.bulb'), check('bulb')), num1('bulbDia', 'vase.bulbdia'), num1('bulbLen', 'vase.bulblen'), num1('bulbFrom', 'vase.bulbfrom'), num1('least', 'vase.least'),
    head(t('vase.h.base'), 'hBase'), num1('pocket', 'vase.pocket'), num1('pocketD', 'vase.pocketd'), num1('notchW', 'vase.notchw'), num1('notchH', 'vase.notchh'),
    num1('baseH', 'vase.baseh'), num1('lipH', 'vase.liph'), num1('lipGap', 'vase.lipgap'),
  ];

  const num = (key, what) => { const v = numberTyped(f[key].value); if (!Number.isFinite(v)) throw Object.assign(new Error(what), { code: 'num', what: key }); return v; };
  const len = (key) => { const v = parseLength(f[key].value, u); if (v === null || !(v * 1000 >= 0)) throw Object.assign(new Error(key), { code: 'num', what: key }); return v * 1000; };
  const read = () => {
    const o = {
      body: body.value, height: len('height'), width: len('width'), footW: len('footW'), mouthW: len('mouthW'),
      section: secSel.value, top: topSel.value, twist: num('twist'), pattern: patSel.value, patCount: num('patCount'), patDepth: len('patDepth'),
      hollow: wallSel.value === 'hollow', wall: len('wallT'), floor: len('floor'),
    };
    for (const k of ['footStraight', 'mouthStraight']) o[k] = String(f[k].value).trim() === '' ? 0 : len(k);   // an empty box is no piece
    if (o.body === 'drawn') o.points = S.points;
    const opt = { sides: num('sides'), rounding: Math.min(1, Math.max(0, num('rounding'))), points: num('starPts'), depth: num('starDepth'), count: num('waveN') };
    // star and wave read "depth" differently: give each its own
    const so = (k) => (k === 'star' ? { points: opt.points, depth: opt.depth } : k === 'wave' ? { count: opt.count, depth: Math.min(0.9, num('waveDepth')) } : k === 'polygon' ? { sides: opt.sides, rounding: opt.rounding } : k === 'outline' ? { points: outline } : {});
    o.sectionOpt = so(o.section);
    o.topOpt = so(o.top === 'same' ? o.section : o.top);
    if (o.top === 'same') { o.top = o.section; }
    if (o.hollow && kindSel.value === 'vase') {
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
      else if ((k === 'circle' || k === 'footStraight' || k === 'mouthStraight') && String(e.value).trim() === '') out[k] = 0;
      else if (LEN.includes(k)) { const v = parseLength(e.value, u); if (v !== null && v >= 0) out[k] = v * 1000; }
      else if (e.tagName === 'SELECT') out[k] = e.value;
      else { const v = numberTyped(e.value); if (Number.isFinite(v)) out[k] = v; }
    }
    try { localStorage.setItem(STORE, JSON.stringify(out)); } catch { /* storage off */ }
  };
  /** The longest pair that works, never rounded up by the unit the app shows. */
  const longest = (max) => { let v = Math.floor(max * 10 + 1e-6) / 10; while (v > 0 && parseLength(mmTxt(v), u) * 1000 > max + 1e-6) v = Math.max(0, v - 0.1); return mmTxt(v); };
  const say = (e) => {
    if (e.code === 'straight') return e.max >= 0.1 ? t('vase.err.straight', { max: longest(e.max) }) : t('vase.err.straightnone');
    const p = { min: e.min != null ? +(+e.min).toFixed(2) : '', max: e.maxRows ?? (e.max != null ? +(+e.max).toFixed(1) : ''), count: e.count ?? '', triangles: e.triangles ?? '', limit: 100000, angle: e.angle != null ? Math.round(e.angle) : '', what: e.what ? t('vase.f.' + String(e.what).toLowerCase()) : '', error: e.message };
    return t('vase.err.' + (e.code || 'x'), p);
  };

  /** A preview of the grey solid: painter's order, flat shading, turned with the pointer. */
  const draw = (tris, over, ghost) => {
    const g = prev.getContext('2d'), W = prev.width, Hh = prev.height;
    g.clearRect(0, 0, W, Hh);
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const set of [tris, over || [], ghost || []]) for (const tr of set) for (const p of tr) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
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
    if (ghost) {   // the shade on a lamp base: see-through, never made with it
      g.fillStyle = 'rgba(70,110,170,.07)';
      for (const tr of ghost) { const a = proj(tr[0]), b = proj(tr[1]), d = proj(tr[2]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill(); }
    }
    if (over) {   // the bulb: seen through the shade, never part of it
      g.beginPath();
      for (const tr of over) {
        const a = proj(tr[0]), b = proj(tr[1]), d = proj(tr[2]);
        if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0) continue;
        g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.closePath();
      }
      g.fillStyle = 'rgba(235,170,0,.55)'; g.fill();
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
  prev.addEventListener('pointermove', (ev) => { if (!turn) return; yaw += (ev.clientX - turn[0]) * 0.01; pitch = Math.max(-1.4, Math.min(1.4, pitch + (ev.clientY - turn[1]) * 0.01)); turn = [ev.clientX, ev.clientY]; if (built) draw(built.preview, built.bulbTris, built.ghost); });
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
  const bulbMesh = (b) => {
    const prof = bulbShape(b), N = 32, out = [], P = (i, j) => { const [r, tt] = prof[i], a = (2 * Math.PI * j) / N; return [r * Math.cos(a), r * Math.sin(a), b.z0 + b.dir * tt]; };
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < N; j++) {
      const q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)];
      if (b.dir < 0) q.reverse();
      out.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    }
    return out;
  };
  /** The lamp base with its cover and clamp bar; the shade (ring at the bottom, resting on the top face) and the bulb are drawn only. */
  const buildBase = (M, o) => {
    const lbl = (k) => (String(f[k].value).trim() === '' ? 0 : len(k));
    const vaseO = { ...o };
    const bo = { ...(lbShape.value === 'vase' ? vaseO : {}), shape: lbShape.value, height: len('lbH'), footW: lbShape.value === 'vase' ? o.footW : len('lbFootW'), topW: lbShape.value === 'vase' ? 0 : len('lbTopW'),
      corner: lbShape.value === 'square' ? lbl('lbCorner') : 0, wall: len('lbWall'), mount: lbMount.value, clamp: f.lbClamp.checked, cord: len('lbCord'), exit: lbExit.value, grip: lbGrip.value,
      weight: lbWeight.value, clear: len('lbClear'), union: (list) => ctx.unionTris(M, list), cut: (keep, cutters) => ctx.cutTris(M, keep, cutters) };
    delete bo.holes; delete bo.foot; delete bo.n; delete bo.rows;
    if (lbMount.value === 'cup') Object.assign(bo, { seat: len('lbSeat'), seatDepth: len('lbSeatD') });
    else Object.assign(bo, { tube: len('lbTube'), nutShape: lbNutShape.value, nut: len('lbNut'), nutDepth: len('lbNutD') });
    if (lbGrip.value === 'grommet') bo.grommet = len('lbGrommet');
    if (lbWeight.value === 'round') Object.assign(bo, { weightD: len('lbWeightD'), weightH: len('lbWeightH') });
    if (lbWeight.value === 'rect') Object.assign(bo, { weightW: len('lbWeightW'), weightL: len('lbWeightL'), weightH: len('lbWeightH') });
    if (f.lbCollar.checked) bo.collar = { hole: len('hole'), thick: len('ringT') };
    const r = baseSolids(bo), H = r.stats.height;
    let shade = null, shadeErr = null, ghost = null;
    if (f.lbShade.checked) {
      try {
        shade = shadeSolid({ ...o, hollow: true, wall: len('wallT'), foot: undefined, holes: undefined, union: bo.union, ring: { at: 'bottom', hole: len('hole'), width: len('ringW'), thick: len('ringT') }, spokes: { count: num('spokes'), width: len('spokeW') } });
        ghost = shade.tris.map((tr) => tr.map((p) => [p[0], p[1], p[2] + H]));
      } catch (e) { shadeErr = e; }
    }
    let gap = null, bulbTris = null;
    if (f.bulb.checked) {
      const b = { dia: len('bulbDia'), length: len('bulbLen'), dir: 1, z0: H + len('lbUp') };
      const near = shade ? r.base.tris.concat(shade.inside.map((tr) => tr.map((p) => [p[0], p[1], p[2] + H]))) : r.base.tris;
      gap = bulbGap(near, b);
      bulbTris = bulbMesh(b);
    }
    const dx = r.base.stats.width / 2 + r.cover.stats.width / 2 + 15;
    const dxBar = r.bar ? dx + r.cover.stats.width / 2 + r.bar.stats.width / 2 + 15 : 0;
    const beside = (tris, x) => tris.map((tr) => tr.map((p) => [p[0] + x, p[1], p[2]]));
    const preview = [...r.base.tris, ...beside(r.cover.tris, dx), ...(r.bar ? beside(r.bar.tris, dxBar) : [])];
    return { o: bo, kind: 'base', parts: { base: r.base, cover: r.cover, ...(r.bar ? { bar: r.bar } : {}) }, info: r.stats, dx, dxBar, preview, bulbTris, ghost, shadeErr, gap, least: f.bulb.checked ? len('least') : 0 };
  };
  /** The lamp shade or the night light, at the size it will be made (no coarser preview). */
  const buildLight = (M) => {
    const o = read();
    o.hollow = true; delete o.holes; delete o.foot;
    o.wall = len('wallT');
    if ((o.section === 'outline' || o.top === 'outline') && !outline) throw Object.assign(new Error('outline'), { code: 'nooutline' });
    if (kindSel.value === 'base') return buildBase(M, o);
    if (kindSel.value === 'lamp') {
      o.union = (list) => ctx.unionTris(M, list);
      o.ring = { at: ringSel.value, hole: len('hole'), width: len('ringW'), thick: len('ringT') };
      o.spokes = { count: num('spokes'), width: len('spokeW') };
      const shade = shadeSolid(o);
      let gap = null, bulbTris = null;
      if (f.bulb.checked) {
        const atTop = ringSel.value === 'top', dir = atTop ? -1 : 1, from = len('bulbFrom');
        const b = { dia: len('bulbDia'), length: len('bulbLen'), dir, z0: atTop ? shade.stats.ringZ[0] - from : shade.stats.ringZ[1] + from };
        gap = bulbGap(shade.inside, b);
        bulbTris = bulbMesh(b);
      }
      return { o, kind: 'lamp', parts: { shade }, preview: shade.tris, bulbTris, gap, least: f.bulb.checked ? len('least') : 0 };
    }
    o.cut = (keep, cutters) => ctx.cutTris(M, keep, cutters);
    o.base = { height: len('baseH'), lip: len('lipH'), gap: len('lipGap'), pocket: len('pocket'), depth: len('pocketD'), notchW: len('notchW'), notchH: len('notchH') };
    const n = nightSolids(o);
    const dx = n.shade.stats.width / 2 + n.base.stats.width / 2 + 15;
    return { o, kind: 'night', parts: { shade: n.shade, base: n.base }, dx, preview: [...n.shade.tris, ...n.base.tris.map((tr) => tr.map((p) => [p[0] + dx, p[1], p[2]]))] };
  };
  /** The line under the two lengths: the inside width over each straight piece. */
  const showStraight = (o) => {
    const s = straightFacts({ ...o, n: 96 }), out = [];
    for (const [k, p] of [['foot', s.foot], ['mouth', s.mouth]]) {
      if (!p || p.inside === null) continue;
      out.push(t('vase.straight.' + k, { d: mmTxt(p.inside), w: mmTxt(p.outside) }));
      if (p.fits < p.inside - 0.05) out.push(t('vase.straight.fits', { d: mmTxt(p.fits) }));
    }
    if (!o.hollow && (s.foot || s.mouth)) out.push(t('vase.straight.solid'));
    straightLine.textContent = out.join(' ');
  };
  const statsText = (s) => t('vase.size', { w: mmTxt(s.width), d: mmTxt(s.depth), h: mmTxt(s.height), n: s.triangles, v: s.volume.toFixed(1) }) + ' ' + t(s.mesh ? 'vase.mesh' : 'vase.group');
  const showBase = (b) => {
    const i = b.info, bs = b.parts.base.stats, w = [];
    let text = t('vase.name.lbase') + ': ' + statsText(bs) + ' ' + t('vase.name.cover') + ': ' + statsText(b.parts.cover.stats);
    text += ' ' + (i.mount === 'cup' ? t('vase.base.seat', { d: mmTxt(i.seat), h: mmTxt(i.seatDepth) }) : t('vase.base.tube', { d: mmTxt(i.tube) }));
    text += ' ' + (i.turn ? t('vase.base.turn', { w: mmTxt(i.cord), r: mmTxt(i.turn) }) : t('vase.base.straight', { w: mmTxt(i.cord) }));
    text += ' ' + t(i.supports ? (i.collar ? 'vase.base.supcollar' : 'vase.base.supseat') : 'vase.base.nosup');
    if (i.wantedCollar && !i.collar) text += ' ' + t('vase.base.nocollar');
    if (i.exit === 'under') text += ' ' + t('vase.base.underfeet', { w: mmTxt(i.cord) });
    if (i.overhang > 50) w.push(t('vase.warn.over', { a: Math.round(i.overhang) }));
    if (b.shadeErr) text += ' ' + t('vase.base.noshade', { why: say(b.shadeErr) });
    if (b.gap !== null) {
      gapLine.textContent = t('vase.base.gap', { g: b.gap.toFixed(2) });
      if (b.gap <= 0) w.push(t('vase.base.hit', { g: (-b.gap).toFixed(2) }));
      else if (b.gap < b.least) w.push(t('vase.base.near', { g: b.gap.toFixed(2), least: +b.least.toFixed(2) }));
      if (b.gap < b.least) gapLine.style.color = '#b00020';
    }
    line.textContent = text;
    warn.textContent = w.join(' ');
  };
  const showLight = (b) => {
    if (b.kind === 'base') { showBase(b); return; }
    const s = b.parts.shade.stats;
    let text = (b.kind === 'night' ? t('vase.name.nshade') + ': ' : '') + statsText(s) + ' ' + t('vase.thin', { t: s.thinnest.toFixed(2) }) + ' ' + t('vase.over', { a: Math.round(s.overhang) });
    const w = [];
    if (s.thinnest < 0.8) w.push(t('vase.warn.thin', { t: s.thinnest.toFixed(2) }));
    if (s.overhang > 50) w.push(t('vase.warn.over', { a: Math.round(s.overhang) }));
    if (s.held) w.push(t('vase.warn.held'));
    if (b.kind === 'lamp') {
      text += ' ' + t('vase.lamp.inner', { d: s.inner.toFixed(2) });
      if (b.gap !== null) {
        gapLine.textContent = t('vase.lamp.gap', { g: b.gap.toFixed(2) });
        if (b.gap <= 0) w.push(t('vase.lamp.hit', { g: (-b.gap).toFixed(2) }));
        else if (b.gap < b.least) w.push(t('vase.lamp.near', { g: b.gap.toFixed(2), least: +b.least.toFixed(2) }));
      }
    } else {
      const bs = b.parts.base.stats;
      text += ' ' + t('vase.name.base') + ': ' + statsText(bs) + ' ' + t('vase.night.pocket', { p: mmTxt(bs.pocket), d: mmTxt(bs.pocketDepth), g: bs.gap.toFixed(2), w: bs.wall.toFixed(2) });
    }
    line.textContent = text;
    warn.textContent = w.join(' ');
  };
  const refresh = () => {
    if (closed) return;
    // what is offered
    const mk = kindSel.value, isVase = mk === 'vase', kind = secSel.value, topK = topSel.value, solid = isVase && wallSel.value === 'solid', bd = body.value;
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
    gapLine.style.color = '';
    show('height', true); show('width', true);
    for (const k of ['hBody', 'body', 'draw', 'hSection', 'section', 'top', 'hTwist', 'twist', 'hPattern', 'pattern', 'hWall', 'footStraight', 'mouthStraight']) if (k !== 'draw') show(k, true);
    show('footH', f.foot.checked); show('inset', f.foot.checked); show('sGap', f.saucer.checked); show('sRim', f.saucer.checked);
    // what a kind does not use is hidden
    if (!isVase) for (const k of ['wall', 'floor', 'holeMid', 'midDia', 'holes', 'holeDia', 'circle', 'start', 'foot', 'footH', 'inset', 'saucer', 'sGap', 'sRim', 'lid', 'lGap', 'lLip', 'knob']) show(k, false);
    for (const k of ['hHoles', 'hFoot', 'hSaucer', 'hLid']) show(k, isVase);
    for (const k of ['hRing', 'ringAt', 'hole', 'ringW', 'ringT', 'spokes', 'spokeW', 'hBulb', 'bulb', 'bulbDia', 'bulbLen', 'bulbFrom', 'least']) show(k, mk === 'lamp');
    for (const k of ['bulbDia', 'bulbLen', 'bulbFrom', 'least']) show(k, mk === 'lamp' && f.bulb.checked);
    for (const k of ['hBase', 'pocket', 'pocketD', 'notchW', 'notchH', 'baseH', 'lipH', 'lipGap']) show(k, mk === 'night');
    // the lamp base
    const lb = mk === 'base', shp = lbShape.value, cup = lbMount.value === 'cup', wk = lbWeight.value;
    for (const k of ['hLb', 'lbShape', 'lbH', 'lbWall', 'hHolder', 'lbSocket', 'lbMount', 'hCord', 'lbCord', 'lbExit', 'lbGrip', 'hUnder', 'lbWeight', 'lbClear', 'hOnIt', 'lbCollar', 'lbShade']) show(k, lb);
    show('lbFootW', lb && shp !== 'vase'); show('lbTopW', lb && shp !== 'vase'); show('lbCorner', lb && shp === 'square');
    for (const k of ['lbSeat', 'lbSeatD', 'lbClamp']) show(k, lb && cup);
    for (const k of ['lbTube', 'lbNutShape', 'lbNut', 'lbNutD']) show(k, lb && !cup);
    show('lbGrommet', lb && lbGrip.value === 'grommet');
    show('lbWeightD', lb && wk === 'round'); show('lbWeightW', lb && wk === 'rect'); show('lbWeightL', lb && wk === 'rect'); show('lbWeightH', lb && wk !== 'none');
    show('lbUp', lb && f.bulb.checked);
    if (lb) {
      for (const k of ['hBulb', 'bulb']) show(k, true);
      for (const k of ['bulbDia', 'bulbLen', 'least']) show(k, f.bulb.checked);
      for (const k of ['hole', 'ringT']) show(k, f.lbCollar.checked || f.lbShade.checked);
      for (const k of ['ringW', 'spokes', 'spokeW']) show(k, f.lbShade.checked);
      show('hRing', f.lbCollar.checked || f.lbShade.checked);
      // the vase's own body fields: they shape the base with "From the vase outline", and the shade drawn on it
      const body = shp === 'vase' || f.lbShade.checked;
      for (const k of ['hBody', 'body', 'width', 'hSection', 'section', 'top', 'hTwist', 'twist', 'hPattern', 'pattern', 'footStraight', 'mouthStraight']) show(k, body);
      show('height', f.lbShade.checked); show('hWall', f.lbShade.checked); show('wallT', f.lbShade.checked);
      if (!body) for (const k of ['footW', 'mouthW', 'draw', 'sides', 'rounding', 'starPts', 'starDepth', 'waveN', 'waveDepth', 'outline', 'patCount', 'patDepth']) show(k, false);
      if (!body) { const n = root.querySelector('[data-v-row="drawnote"]'); if (n) n.hidden = true; }
    }
    noteLine.textContent = t(isVase ? 'vase.note' : mk === 'lamp' ? 'vase.note.lamp' : lb ? 'vase.note.lbase' : 'vase.note.night');
    err.textContent = ''; warn.textContent = ''; gapLine.textContent = ''; straightLine.textContent = ''; built = null; ok.disabled = true;
    outLine.textContent = outline ? t('vase.outline.have', { n: outlineN }) : t('vase.outline.none');
    if (!isVase && !lib) {
      line.textContent = t('vase.lib');
      if (!libAsked) {
        libAsked = true;
        (async () => { const L = await ctx.solidsLib(); lib = await L.manifold(); refresh(); })().catch((e) => { libAsked = false; line.textContent = ''; err.textContent = t('vase.err.place', { error: e.message }); });
      }
      return;
    }
    try {
      if (!isVase) {
        const b = buildLight(lib);
        built = b; ok.disabled = false;
        draw(b.preview, b.bulbTris, b.ghost);
        showLight(b);
        if (b.kind !== 'base') showStraight(b.o);
        return;
      }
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
      showStraight(b.o);
    } catch (e) {
      line.textContent = ''; gapLine.textContent = '';
      draw([]);
      err.textContent = e.code === 'num' ? [t('vase.err.num', { what: t('vase.f.' + String(e.what).toLowerCase()) }), thousandsWords(f[e.what]?.value)].filter(Boolean).join(' ') : e.code === 'nooutline' ? t('vase.err.nooutline') : say(e);
    }
  };
  /** The triangle count the full-size build will have (the preview is coarser): counted from the real sizes, no mesh made. */
  const estimate = (b) => {
    const s = b.parts.vase.stats, n = 96, rows = Math.max(20, Math.min(80, Math.round(b.o.height / 3 / 20) * 20)), hollow = b.o.hollow;
    const cuts = (b.o.footStraight > 0) + (b.o.mouthStraight > 0);   // the extra rings where a straight piece ends
    const ratio = (n * (rows + cuts) * (hollow ? 4 : 2)) / (48 * (20 + cuts) * (hollow ? 4 : 2));
    return Math.round(s.triangles * ratio);
  };
  const changed = () => { drawProfile(); clearTimeout(timer); timer = setTimeout(refresh, 120); };
  // picking a cap fills the seat with its starting sizes, to be measured over (before the refresh listener below)
  lbSocket.addEventListener('change', () => { const c = SOCKETS[lbSocket.value]; f.lbSeat.value = mmTxt(c.seat); f.lbSeatD.value = mmTxt(c.seatDepth); });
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
    // i18n-ignore: CSS style text (one column: each heading stays over its own fields)
    el('div', { className: 'mc-dialog-text mc-props', style: 'max-height:62vh;overflow:auto;grid-template-columns:minmax(0,1fr)' }, row('kind', t('vase.kind'), kindSel), prev, line, gapLine, warn, err, ...sections, noteLine),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-vase-h', dataset: { dialog: 'vase' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!built) { e.preventDefault(); return; } go = true; saveState(); });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', async () => {
    clearTimeout(timer);
    closed = true;
    dlg.remove();
    if (!go) { ctx.done(null); return; }
    let r = null;
    try {
      if (built.kind) {
        const P = built.parts;
        const place = built.kind === 'base' ? [{ tris: P.base.tris, name: t('vase.name.lbase') }, { tris: P.cover.tris, name: t('vase.name.cover'), dx: built.dx }, ...(P.bar ? [{ tris: P.bar.tris, name: t('vase.name.bar'), dx: built.dxBar }] : [])]
          : built.kind === 'lamp' ? [{ tris: P.shade.tris, name: t('vase.name.shade') }]
          : [{ tris: P.shade.tris, name: t('vase.name.nshade') }, { tris: P.base.tris, name: t('vase.name.base'), dx: built.dx }];
        r = await ctx.placeParts(place);
        r.stats = (P.shade || P.base).stats; r.parts = place.length;
        ctx.done(r);
        return;
      }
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
