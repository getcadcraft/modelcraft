/* SPDX-License-Identifier: Apache-2.0 */
/**
 * contours-mc.js — Contours (0.13 MW.57): the page side of contours.js. A dialog (spacing, first level or the lowest point,
 * direction, join open cuts, lay flat), then for each selected object a group "<object> contours" of closed poly curve objects
 * at their true height, and with Lay flat a second group with the same outlines on the ground and a number each. One undo step;
 * the objects themselves are not touched. Work happens in the open group's coordinates (its world, when no group is open).
 *   openContours({ root, t, model, path, sel, units, formatLength, parseLength, say, host (for text), done(result|null) })
 */
import { el } from './ui-util.js';

const MAX = 2000;
const AXES = [['z', 'app.contours.axis.z'], ['x', 'app.contours.axis.x'], ['y', 'app.contours.axis.y']];
const AI = { x: 0, y: 1, z: 2 };

export function openContours(ctx) {
  const { root, t, model, path, formatLength, parseLength } = ctx, u = model.units;
  const pc = model.context(path);
  const items = [];
  for (const s of ctx.sel) {
    const inst = s.t === 'i' && pc?.def.insts.get(s.id), d = inst && model.def(inst.def);
    if (!d || inst.hidden) continue;
    const bb = model.bbox(d, inst.m);
    if (bb) items.push({ iid: s.id, inst, def: d, name: d.name || t('app.contours.object'), bb });
  }
  if (!items.length) { ctx.say?.(t('app.contours.none')); ctx.done(null); return null; }
  const top = Math.max(...items.map((i) => i.bb.max[2] - i.bb.min[2]));
  const nice = (x) => { const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
  const input = (data, value, extra = {}) => el('input', { type: 'text', className: 'mc-input', value, autocomplete: 'off', inputMode: 'decimal', dataset: { [data]: '' }, ...extra });
  const sp = input('cSpacing', formatLength(top > 0 ? nice(top / 10) : 1, u), { 'aria-label': t('app.contours.spacing') });
  const low = el('input', { type: 'checkbox', dataset: { cLowest: '' } }); low.checked = true;
  const first = input('cFirst', formatLength(0, u), { 'aria-label': t('app.contours.first') }); first.disabled = true;
  const dir = el('select', { className: 'mc-select', dataset: { cAxis: '' }, 'aria-label': t('app.contours.axis') }, ...AXES.map(([k, key]) => el('option', { value: k }, t(key))));
  const join = el('input', { type: 'checkbox', dataset: { cJoin: '' } });
  const tol = input('cTol', formatLength(top > 0 ? nice(top / 100) : 0.01, u), { 'aria-label': t('app.contours.tol') }); tol.disabled = true;
  const flat = el('input', { type: 'checkbox', dataset: { cFlat: '' } });
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { cLine: '' } });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { cErr: '' } });
  const read = () => {
    const spacing = parseLength(sp.value, u), f = low.checked ? 'lowest' : parseLength(first.value, u), tl = parseLength(tol.value, u);
    if (!(spacing > 0)) return { error: t('app.contours.bad_spacing') };
    if (f !== 'lowest' && !Number.isFinite(f)) return { error: t('app.contours.bad_first') };
    if (join.checked && !(tl >= 0)) return { error: t('app.contours.bad_tol') };
    return { spacing, first: f, axis: dir.value, join: join.checked, tol: tl, flat: flat.checked };
  };
  const count = async (r) => {
    const L = await import('./contours.js'), a = AI[r.axis];
    return items.map((i) => L.countLevels(i.bb.min[a], i.bb.max[a], r));
  };
  const refresh = async () => {
    const r = read();
    if (r.error) { line.textContent = ''; return; }
    const n = await count(r), most = Math.max(...n);
    line.textContent = most > MAX ? t('app.contours.too_many', { n: most, max: MAX }) : t('app.contours.levels', { n: n.reduce((x, y) => x + y, 0) });
  };
  low.addEventListener('change', () => { first.disabled = low.checked; refresh(); });
  join.addEventListener('change', () => { tol.disabled = !join.checked; });
  for (const i of [sp, first, dir]) i.addEventListener('input', refresh);
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-ct-h' }, t('app.contours.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      el('p', { className: 'mc-note' }, t('app.contours.note', { n: items.length })),
      field(t('app.contours.spacing'), sp),
      el('label', { className: 'mc-check' }, low, ' ', t('app.contours.lowest')),
      field(t('app.contours.first'), first),
      field(t('app.contours.axis'), dir),
      el('label', { className: 'mc-check' }, join, ' ', t('app.contours.join')),
      field(t('app.contours.tol'), tol),
      el('label', { className: 'mc-check' }, flat, ' ', t('app.contours.flat')),
      line, err),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')),
      el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { cApply: '' } }, t('app.contours.make'))));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-ct-h', dataset: { dialog: 'contours' } }, form);
  let go = null;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();   // decided below, after the level count (the dialog stays open on a refusal)
    const r = read();
    if (r.error) { err.textContent = r.error; return; }
    const n = await count(r), most = Math.max(...n);
    if (most > MAX) { err.textContent = t('app.contours.too_many', { n: most, max: MAX }); ctx.say?.(t('app.contours.too_many', { n: most, max: MAX })); return; }
    go = r; dlg.close();
  });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', async () => {
    dlg.remove();
    if (!go) { ctx.done(null); return; }
    let out = null;
    try { out = await run(ctx, items, go); } catch (e) { ctx.say?.(e.message); }
    ctx.done(out);
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  sp.focus(); sp.select();
  return dlg;
}

/** A poly curve object's data from a loop (points in the group's coordinates). */
const polyCurve = (l) => ({
  dim: '3d', fill: false, extrude: 0, bevel: { depth: 0, resolution: 2 }, caps: true, taper: [1],
  splines: [{ type: 'poly', cyclic: !!l.closed, resolution: 1, order: 4, points: l.pts.map((p) => ({ p: p.slice(), hl: p.slice(), hr: p.slice(), h: 'vector', w: 1, radius: 1, tilt: 0 })) }],
});

async function run(ctx, items, o) {
  const { t, model, path, formatLength } = ctx, u = model.units;
  const [L, P, B, W] = await Promise.all([import('./contours.js'), import('./print-solid.js'), import('./app-busy.js'), import('./mesh.js')]);
  const pc = model.context(path);
  const made = [];   // per object: { item, levels, flat, labels }
  const stopped = await B.busy({ title: t('app.contours.busy'), delayMs: 200 }, async (job) => {
    for (let k = 0; k < items.length; k++) {
      const it = items[k];
      job.stage(t('app.contours.stage', { name: it.name, i: k + 1, n: items.length }));
      const tris = P.placementTris(model, pc.def, it.iid);
      await new Promise((r) => setTimeout(r, 0));   // let the card paint
      job.count(t('app.contours.tris', { n: tris.length }));
      const levels = L.sliceLevels(tris, { axis: o.axis, spacing: o.spacing, first: o.first, max: MAX, stop: () => job.stopped, progress: (d, n) => job.progress((k + d / Math.max(1, n)) / items.length) });
      if (job.stopped) return true;
      let open = 0;
      if (o.join) for (const lv of levels) { const j = L.joinOpen(lv.loops, o.tol); lv.loops = j.loops; }
      for (const lv of levels) open += lv.loops.filter((l) => !l.closed).length;
      made.push({ it, levels: levels.filter((lv) => lv.loops.length), open, flat: o.flat ? L.layFlat(levels.filter((lv) => lv.loops.length), Math.max(o.spacing, 1e-6), { axis: o.axis }) : null });
    }
    return false;
  });
  if (stopped) { ctx.say?.(t('app.contours.stopped')); return null; }
  // numbers as text curves (the Curve workspace's own), made before the one undo step
  let labelled = true;
  if (o.flat && ctx.host?.t) {
    const WS = await import('./ws-curve.js');
    for (const m of made) for (const f of m.flat) {
      const c = await WS.textCurve(ctx.host, f.label.text, f.label.height).catch(() => null);
      if (!c) { labelled = false; break; }
      let x0 = Infinity, x1 = -Infinity;
      for (const s of c.splines) for (const q of s.points) { x0 = Math.min(x0, q.p[0]); x1 = Math.max(x1, q.p[0]); }
      f.text = { curve: c, dx: Number.isFinite(x0) ? (x0 + x1) / 2 : 0 };
    }
  }
  const groups = [];
  let curves = 0, open = 0, none = 0;
  model.change(t('app.contours.undo'), (m) => {
    const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const parent = m.context(path).def;
    for (const { it, levels, flat, open: op } of made) {
      open += op;
      if (!levels.length) { none++; continue; }
      const g = m.newDef('group', t('app.contours.group', { name: it.name }));
      for (const lv of levels) lv.loops.forEach((l) => {
        const d = m.newMeshDef(new W.Mesh(), t('app.contours.curve', { name: it.name, level: formatLength(lv.level, u) }));
        d.curve = polyCurve(l); m.place(g, d.id, ident); curves++;
      });
      groups.push(m.place(parent, g.id, ident));
      if (flat?.length) {
        const fg = m.newDef('group', t('app.contours.group_flat', { name: it.name }));
        for (const f of flat) {
          f.loops.forEach((l) => { const d = m.newMeshDef(new W.Mesh(), t('app.contours.curve_n', { name: it.name, n: f.n })); d.curve = polyCurve(l); m.place(fg, d.id, ident); curves++; });
          if (f.text) {
            const d = m.newMeshDef(new W.Mesh(), t('app.contours.number', { n: f.n }));
            d.curve = f.text.curve;
            m.place(fg, d.id, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, f.label.at[0] - f.text.dx, f.label.at[1], 0, 1]);
          }
        }
        groups.push(m.place(parent, fg.id, ident));
      }
    }
  }, [pc.def.id]);
  if (!groups.length) { ctx.say?.(t('app.contours.nothing')); return { groups: 0, curves: 0, open: 0 }; }
  ctx.say?.(t('app.contours.done', { g: groups.length, n: curves }) + (open ? ' ' + t('app.contours.open', { n: open }) : '') + (none ? ' ' + t('app.contours.none_cut', { n: none }) : '') + (labelled ? '' : ' ' + t('app.contours.no_numbers')));
  return { groups, curves, open };
}
