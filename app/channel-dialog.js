/* SPDX-License-Identifier: Apache-2.0 */
/**
 * channel-dialog.js — Channel… (0.14 MW.151; routing and cutting in channel-route.js). One <dialog> for ONE solid and a drawn
 * line (one loose edge, or a chain of them): the line's two end points say where the channel goes in and comes out. Diameter,
 * Wall, Smallest bend, Keep the centre line, Remove the drawn line. Work out routes and cuts on the side and shows the figures
 * or says why not; OK is off until that has been done for the numbers shown.
 *   chainFrom(def, eids) → {ok, first: vid, last: vid} | {ok: false}          one open chain of edges that bound no face
 *   setFrom({t, sel, def, isSolid, nameOf}) → {ok, solid: iid, eids, ends: [p, p]} | {ok: false, message}
 *   openChannelDialog({root, t, units, formatLength, parseLength, say, M, C, sel, def, isSolid, nameOf, tris(iid),
 *                      apply({solid, eids, tris, path, keep, remove, diameter, stats}), done(r|null)})
 *     tris(iid), the end points and the result are in the model's unit (metres); the routing is done in millimetres.
 */
import { el } from './ui-util.js';

export function chainFrom(def, eids) {
  const onFace = new Set();
  for (const f of def.faces.values()) for (const l of f.loops) for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; onFace.add(a < b ? a + ':' + b : b + ':' + a); }
  const at = new Map();
  for (const id of eids) {
    const e = def.edges.get(id);
    if (!e || onFace.has(e.a < e.b ? e.a + ':' + e.b : e.b + ':' + e.a)) return { ok: false };
    for (const [v, w] of [[e.a, e.b], [e.b, e.a]]) (at.get(v) || at.set(v, []).get(v)).push(w);
  }
  const ends = [...at.keys()].filter((v) => at.get(v).length === 1).sort((a, b) => a - b);
  if (ends.length !== 2 || [...at.values()].some((n) => n.length > 2)) return { ok: false };
  const seen = new Set([ends[0]]), todo = [ends[0]];
  while (todo.length) for (const w of at.get(todo.pop())) if (!seen.has(w)) { seen.add(w); todo.push(w); }
  return seen.size === at.size ? { ok: true, first: ends[0], last: ends[1] } : { ok: false };   // the earlier point drawn is the first
}

export function setFrom(ctx) {
  const { t, sel, def } = ctx;
  const solids = [...new Set(sel.filter((s) => s.t === 'i').map((s) => s.id))];
  const eids = [...new Set(sel.filter((s) => s.t === 'e').map((s) => s.id))];
  if (solids.length !== 1 || !eids.length || sel.some((s) => s.t !== 'i' && s.t !== 'e')) return { ok: false, message: t('chn.err.select') };
  if (!ctx.isSolid(solids[0])) return { ok: false, message: t('chn.err.solid', { name: ctx.nameOf(solids[0]) }) };
  const c = chainFrom(def, eids);
  if (!c.ok) return { ok: false, message: t('chn.err.chain') };
  return { ok: true, solid: solids[0], eids, ends: [def.verts.get(c.first).slice(), def.verts.get(c.last).slice()] };
}

export function openChannelDialog(ctx) {
  const { root, t, units, C, M } = ctx;
  const set = setFrom(ctx);
  if (!set.ok) { ctx.say?.(set.message); ctx.done(null); return null; }
  const fl = (mm) => ctx.formatLength(mm / 1000, units);
  const down = (mm) => fl(Math.floor(mm * 10) / 10);   // a limit that is offered must itself work: round down
  const src = ctx.tris(set.solid), mmTris = src.map((tri) => tri.map((p) => [p[0] * 1000, p[1] * 1000, p[2] * 1000]));
  mmTris.ids = src.ids;
  const ends = set.ends.map((p) => [p[0] * 1000, p[1] * 1000, p[2] * 1000]);
  const input = (key, mm) => el('input', { type: 'text', className: 'mc-input', value: fl(mm), autocomplete: 'off', inputMode: 'decimal', dataset: { chn: key }, 'aria-label': t('chn.' + key) });
  const diameter = input('diameter', 6), wall = input('wall', 2), bend = input('bend', 15);
  const tick = (key, on) => { const c = el('input', { type: 'checkbox', dataset: { chn: key } }); c.checked = on; return c; };
  const keep = tick('keep', false), remove = tick('remove', true);
  const who = el('p', { className: 'mc-note span', dataset: { chn: 'who' } }, t('chn.who', { name: ctx.nameOf(set.solid) }));
  const line = el('p', { className: 'mc-note span', role: 'status', dataset: { chn: 'line' } });
  const err = el('p', { className: 'mc-note span', role: 'alert', dataset: { chn: 'err' } });
  const work = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { chn: 'work' } }, t('chn.work'));
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { chn: 'apply' } }, t('chn.apply'));
  const field = (label, box) => [el('span', { className: 'k' }, label), box];   // label and field in the form's two columns
  let cur = null, timer = 0, closed = false;
  const reset = () => { clearTimeout(timer); cur = null; ok.disabled = true; work.disabled = false; line.textContent = ''; err.textContent = ''; };

  const run = (d, w, b) => {
    const r = C.routeChannel(mmTris, ends[0], ends[1], { diameter: d, wall: w, bend: b });
    if (!r.ok) {
      const x = r.detail || {};
      if (r.code === 'off-surface') return { message: t('chn.err.off.' + x.end, { d: fl(x.off) }) };
      if (r.code === 'no-way') return { message: x.wall === null ? t('chn.err.noway.none') : t('chn.err.noway', { wall: down(x.wall) }) };
      if (r.code === 'too-tight') return { message: t('chn.err.tight', { r: down(x.radius) }) };
      return { message: t('chn.err.' + r.code) };
    }
    const c = C.cutChannel(M, mmTris, r.path, d);
    if (!c.ok) return { message: t('chn.err.' + c.code) };
    return { r, c };
  };
  const workOut = () => {
    reset();
    const [d, w, b] = [diameter, wall, bend].map((i) => ctx.parseLength(i.value, units));
    if (d === null || w === null || b === null || !(d > 0) || !(w >= 0) || !(b >= 0)) { err.textContent = t('chn.err.bad'); return; }
    line.textContent = t('chn.working'); work.disabled = true;
    timer = setTimeout(() => {   // so the window paints "Working…" first
      if (closed) return;
      let out;
      try { out = run(d * 1000, w * 1000, b * 1000); } catch { out = { message: t('chn.err.failed') }; }
      work.disabled = false; line.textContent = '';
      if (out.message) { err.textContent = out.message; return; }
      const s = out.r.stats;
      const straight = !(s.tightestBend < 100 * s.length);
      line.textContent = t(straight ? 'chn.line.straight' : 'chn.line', { length: fl(s.length), wall: fl(s.thinnestWall), bend: straight ? '' : fl(s.tightestBend), grid: fl(s.cell) });
      cur = { tris: out.c.tris.map((tri) => tri.map((p) => [p[0] / 1000, p[1] / 1000, p[2] / 1000])), path: C.thinPath(out.r.path, d * 1000 / 3).map((p) => [p[0] / 1000, p[1] / 1000, p[2] / 1000]), diameter: d, stats: s };
      ok.disabled = false; ok.focus();
    }, 30);
  };
  work.addEventListener('click', workOut);
  for (const i of [diameter, wall, bend]) {
    i.addEventListener('input', reset);
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !cur) { e.preventDefault(); workOut(); } });
  }

  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-chn-h' }, t('chn.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      who, ...field(t('chn.diameter'), diameter), ...field(t('chn.wall'), wall), ...field(t('chn.bend'), bend),
      el('label', { className: 'span' }, keep, ' ', t('chn.keep')), el('label', { className: 'span' }, remove, ' ', t('chn.remove')),
      line, err, el('p', { className: 'mc-note span' }, t('chn.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), work, ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-chn-h', dataset: { dialog: 'channel' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    closed = true; clearTimeout(timer);
    dlg.remove();
    if (!go || !cur) { ctx.done(null); return; }
    ctx.done(ctx.apply({ solid: set.solid, eids: set.eids, keep: keep.checked, remove: remove.checked, ...cur }));
  });
  reset();
  root.append(dlg);
  dlg.showModal();
  diameter.focus();
  return dlg;
}
