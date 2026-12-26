/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wood-joint-dialog.js — Wood joint… (0.13 MW.106; maths in wood-joint.js). One <dialog> for two selected solids that meet: which
 * board gets the tongue (Swap), Kind (Mortise and tenon · Housing · Rebate), the figures for that kind, Fit (gap, bottom gap),
 * a stats line and a small picture along the seat's v axis. OK hands both boards' new triangles to ctx.apply in one step; the
 * boards do not remember the joint.
 *   pairFrom(ctx)  → {ok, ids: [a, b], trisA, trisB} | {ok: false, message}   (exactly two placements, both solids)
 *   openWoodJointDialog({root, t, model, path, sel, units, formatLength, parseLength, formatVolume, say, M, W, isSolid(iid),
 *                        tris(iid), nameOf(iid), apply({ids, a, b, stats, tongueId}), done(r|null)})
 */
import { el } from './ui-util.js';
import { active as commaRule, pointed, says } from './decimal-comma.js';   // MW.1746

export function pairFrom(ctx) {
  const { t, sel } = ctx;
  const items = sel.filter((s) => s.t === 'i');
  if (sel.length !== 2 || items.length !== 2 || items[0].id === items[1].id) return { ok: false, message: t('wj.err.count') };
  for (const s of items) if (!ctx.isSolid(s.id)) return { ok: false, message: t('wj.err.solid', { name: ctx.nameOf(s.id) }) };
  return { ok: true, ids: [items[0].id, items[1].id], trisA: ctx.tris(items[0].id), trisB: ctx.tris(items[1].id) };
}

const seatMessage = (t, code) => t('wj.err.' + code);

export function openWoodJointDialog(ctx) {
  const { root, t, units, W, M } = ctx;
  const pair = pairFrom(ctx);
  if (!pair.ok) { ctx.say?.(pair.message); ctx.done(null); return null; }
  let seat = W.findSeat(pair.trisA, pair.trisB, { M });
  if (!seat.ok) { ctx.say?.(seatMessage(t, seat.code)); ctx.done(null); return null; }
  let swapped = false;
  const fl = (v) => ctx.formatLength(v, units);
  // joint volumes are small: cubic inches or cubic centimetres, not the model's cubic feet or metres
  const fv = (v) => ctx.formatVolume(v, ['ft-in', 'ft', 'yd', 'mi', 'in', 'mil'].includes(units) ? 'in' : 'cm');
  // the thickness of the other board under the tongue, to start the figures from
  const probe = (s) => { const r = W.jointSolids(M, pair.trisA, pair.trisB, s, { kind: 'tenon', shoulders: 0, through: true }); return r.ok ? r.stats.through : (r.through ?? 0); };
  const nice = (v) => Math.max(0.001, Math.round(v * 1000) / 1000);
  const startFigures = () => {
    const s0 = seat.rect ? Math.min(seat.rect.u1 - seat.rect.u0, seat.rect.v1 - seat.rect.v0) : Math.sqrt(seat.area);
    const th = probe(seat);
    return { shoulder: nice(s0 / 4), length: nice(th / 2 || s0), depth: nice((th || s0) / 3) };
  };
  const st = startFigures();
  const input = (value, name, label) => el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', inputMode: 'decimal', dataset: { wj: name }, 'aria-label': label });
  const kind = el('select', { className: 'mc-select', dataset: { wj: 'kind' }, 'aria-label': t('wj.kind') },
    el('option', { value: 'tenon' }, t('wj.kind.tenon')), el('option', { value: 'housing' }, t('wj.kind.housing')), el('option', { value: 'rebate' }, t('wj.kind.rebate')));
  const shoulders = input(fl(st.shoulder), 'shoulders', t('wj.shoulders'));
  if (commaRule()) shoulders.inputMode = 'text';   // MW.1746: a decimal keypad has no ";" or space to part several values with
  const length = input(fl(st.length), 'length', t('wj.length'));
  const depth = input(fl(st.depth), 'depth', t('wj.depth'));
  const through = el('input', { type: 'checkbox', dataset: { wj: 'through' } });
  const gap = input(fl(0), 'gap', t('wj.gap'));
  const bgap = input(fl(0), 'bottomgap', t('wj.bottomgap'));
  const who = el('span', { className: 'mc-note', dataset: { wj: 'who' } });
  const swap = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { wj: 'swap' } }, t('wj.swap'));
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { wj: 'line' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { wj: 'err' } });
  const svgNS = 'http://www.w3.org/2000/svg';
  const pic = document.createElementNS(svgNS, 'svg');
  pic.setAttribute('viewBox', '0 0 300 150'); pic.setAttribute('class', 'mc-wj-pic'); pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', t('wj.pic'));
  // i18n-ignore: CSS style text
  pic.dataset.wj = 'pic'; pic.style.width = '100%'; pic.style.maxWidth = '360px'; pic.style.border = '1px solid var(--mc-border, #8886)';
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { wj: 'apply' } }, t('wj.apply'));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const rows = {
    shoulders: field(says(t('wj.shoulders')), shoulders), length: field(t('wj.length'), length), depth: field(t('wj.depth'), depth),
    through: el('label', { className: 'mc-row' }, through, ' ', t('wj.through')), gap: field(t('wj.gap'), gap), bgap: field(t('wj.bottomgap'), bgap),
  };
  let cur = null;
  const names = () => {
    const tongueId = seat.tongue === 'a' ? pair.ids[0] : pair.ids[1], hostId = seat.tongue === 'a' ? pair.ids[1] : pair.ids[0];
    return { tongueId, hostId, tongue: ctx.nameOf(tongueId), host: ctx.nameOf(hostId) };
  };
  const len = (el0) => ctx.parseLength(el0.value, units);
  const readShoulders = () => {
    const text = pointed(shoulders.value.trim(), /(\s*;\s*|,\s+|\s+)/);   // MW.1746: 2,5 mm is one figure
    // one figure (with its unit), or four separated by commas, semicolons or spaces
    let parts;
    if (/[;,]/.test(text)) parts = text.split(/\s*[;,]\s*/).filter(Boolean);
    else if (ctx.parseLength(text, units) !== null) parts = [text];
    else parts = text.match(/[-+]?\d*\.?\d+\s*(?:mm|cm|km|m|in|ft|yd|"|')?/gi) || [];
    if (parts.length !== 1 && parts.length !== 4) return null;
    const v = parts.map((p) => ctx.parseLength(p, units));
    if (v.some((x) => x === null || !(x >= 0))) return null;
    return v.length === 1 ? v[0] : v;
  };
  const draw = (o, r) => {
    while (pic.firstChild) pic.removeChild(pic.firstChild);
    const pl = seat.plane, n = pl.n, u = pl.u;
    const proj = (tris) => { let n0 = Infinity, n1 = -Infinity, u0 = Infinity, u1 = -Infinity; for (const tri of tris) for (const p of tri) { const d = [p[0] - pl.o[0], p[1] - pl.o[1], p[2] - pl.o[2]]; const a = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], b = d[0] * u[0] + d[1] * u[1] + d[2] * u[2]; n0 = Math.min(n0, a); n1 = Math.max(n1, a); u0 = Math.min(u0, b); u1 = Math.max(u1, b); } return { n0, n1, u0, u1 }; };
    const tb = proj(seat.tongue === 'a' ? pair.trisA : pair.trisB), hb = proj(seat.tongue === 'a' ? pair.trisB : pair.trisA);
    const nl = Math.min(tb.n0, hb.n0), nh = Math.max(tb.n1, hb.n1), ul = Math.min(tb.u0, hb.u0), uh = Math.max(tb.u1, hb.u1);
    const sc = Math.min(280 / Math.max(nh - nl, 1e-9), 130 / Math.max(uh - ul, 1e-9));
    const X = (a) => 10 + (a - nl) * sc, Y = (b) => 140 - (b - ul) * sc;
    const rect = (a0, a1, b0, b1, attrs) => { const e = document.createElementNS(svgNS, 'rect'); e.setAttribute('x', X(a0)); e.setAttribute('y', Y(b1)); e.setAttribute('width', Math.max(0.5, (a1 - a0) * sc)); e.setAttribute('height', Math.max(0.5, (b1 - b0) * sc)); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); pic.appendChild(e); };
    rect(hb.n0, hb.n1, hb.u0, hb.u1, { fill: '#c9b48a', stroke: '#6b5a3a', 'data-part': 'host' });
    rect(tb.n0, tb.n1, tb.u0, tb.u1, { fill: '#b3cde0', stroke: '#2f5f80', 'fill-opacity': '0.85', 'data-part': 'tongue' });
    if (r && r.ok) {
      const ub = seat.rect ? [seat.rect.u0, seat.rect.u1] : [Math.min(...seat.outline.map((p) => p[0])), Math.max(...seat.outline.map((p) => p[0]))];
      const g = o.gap || 0, w = r.stats;
      const sh = Array.isArray(o.shoulders) ? [o.shoulders[3], o.shoulders[1]] : [o.shoulders || 0, o.shoulders || 0];
      const t0 = ub[0] + (seat.rect ? sh[0] : 0), t1 = ub[1] - (seat.rect ? sh[1] : 0);
      rect(0, w.pocketDepth, t0 - g, t1 + g, { fill: 'none', stroke: '#c0392b', 'stroke-dasharray': '4 3', 'data-part': 'pocket' });
      rect(0, w.length, t0, t1, { fill: '#2f7fb0', stroke: '#1b4d6b', 'data-part': 'tenon' });
    }
  };
  const refresh = () => {
    const k = kind.value, tenon = k === 'tenon', thr = tenon && through.checked;
    rows.shoulders.hidden = !tenon; rows.through.hidden = !tenon; rows.length.hidden = !tenon || thr; rows.depth.hidden = tenon;
    rows.bgap.hidden = thr;
    const nm = names();
    who.textContent = t('wj.who', { tongue: nm.tongue, host: nm.host });
    cur = null; line.textContent = ''; err.textContent = '';
    const o = { kind: k, gap: len(gap), bottomGap: thr ? 0 : len(bgap) };
    if (tenon) { o.shoulders = readShoulders(); if (o.shoulders === null) { err.textContent = t('wj.bad.shoulders'); ok.disabled = true; draw(o, null); return; } }
    if (thr) o.through = true; else { const l = len(tenon ? length : depth); o.length = l; }
    if (o.gap === null || o.bottomGap === null || !(o.gap >= 0) || !(o.bottomGap >= 0) || (!thr && !(o.length > 0))) { err.textContent = t('wj.bad'); ok.disabled = true; draw(o, null); return; }
    const r = W.jointSolids(M, pair.trisA, pair.trisB, seat, o);
    draw(o, r);
    if (!r.ok) {
      err.textContent = r.code === 'too-long' ? t('wj.err.too-long', { through: fl(r.through ?? 0) }) : t('wj.err.' + r.code);
    } else {
      cur = { r, o }; const s = r.stats;
      line.textContent = t(tenon ? 'wj.line.tenon' : 'wj.line.' + k, { w: fl(s.tongueWidth), h: fl(s.tongueHeight), len: fl(s.length), depth: fl(s.pocketDepth), add: fv(s.added), cut: fv(s.removed) })
        + (s.inset ? ' ' + t('wj.inset') : '') + (seat.ambiguous ? ' ' + t('wj.ambiguous') : '');
    }
    ok.disabled = !cur;
  };
  swap.addEventListener('click', () => {
    const s2 = W.findSeat(pair.trisA, pair.trisB, { M, swap: !swapped });
    if (!s2.ok) { refresh(); err.textContent = t(s2.code === 'no-swap' ? 'wj.err.no-swap' : 'wj.err.' + s2.code, { name: names().host }); return; }
    swapped = !swapped; seat = s2;
    refresh();
  });
  kind.addEventListener('change', refresh);
  for (const i of [shoulders, length, depth, gap, bgap]) i.addEventListener('input', refresh);
  through.addEventListener('change', refresh);
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-wj-h' }, t('wj.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      el('div', { className: 'mc-row' }, el('span', { className: 'k' }, t('wj.tongue')), who, ' ', swap),
      field(t('wj.kind'), kind), rows.shoulders, rows.length, rows.through, rows.depth, rows.gap, rows.bgap,
      line, err, pic, el('p', { className: 'mc-note' }, t('wj.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-wj-h', dataset: { dialog: 'woodjoint' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (!go || !cur) { ctx.done(null); return; }
    const nm = names();
    ctx.done(ctx.apply({ ids: pair.ids, a: cur.r.a, b: cur.r.b, stats: cur.r.stats, kind: cur.o.kind, tongueId: nm.tongueId, tongueName: nm.tongue, hostName: nm.host }));
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  kind.focus();
  return dlg;
}
