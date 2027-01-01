/* SPDX-License-Identifier: Apache-2.0 */
/**
 * block-build-dialog.js — Build from blocks… (0.13 MW.112; maths in block-build.js). One <dialog>: Kind (Blocks · Bricks), the
 * sizes, One solid for each brick, Hide the original, read-outs worked out on open and on each change (300 ms after the last
 * key; "Working…" above 50 000 cells), Copy the list, Save the list as CSV, OK. The result is a copy and does not follow the
 * original. The model is in metres: every length typed or shown is in the model's units; the brick starting sizes are millimetres.
 *   collect(ctx) → {ok, iids, tris, size} | {ok:false, message}
 *   openBlockBuildDialog({root, t, model, path, sel, units, formatLength, parseLength, formatVolume, say, B, limits:{tris, faces},
 *                         isSolid(iid), tris(iid), nameOf(iid), copy(text) → Promise, save(text, file, type), place(res, {hide, iids}), done(r|null)})
 */
import { numberTyped, thousandsWords } from './typed-number.js';
import { el } from './ui-util.js';

export const EACH_MAX = 2000, SPIN_CELLS = 50000;

export function collect(ctx) {
  const { t, sel } = ctx;
  if (!sel.length) return { ok: false, message: t('bb.err.none') };
  if (sel.some((s) => s.t !== 'i')) return { ok: false, message: t('bb.err.face') };
  const iids = [...new Set(sel.map((s) => s.id))];
  const bad = iids.find((id) => !ctx.isSolid(id));
  if (bad !== undefined) return { ok: false, message: t('bb.err.solid', { name: ctx.nameOf(bad) }) };
  const tris = [];
  for (const id of iids) for (const tr of ctx.tris(id)) tris.push(tr);
  if (!tris.length) return { ok: false, message: t('bb.err.none') };
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const tr of tris) for (const p of tr) for (let a = 0; a < 3; a++) { if (p[a] < lo[a]) lo[a] = p[a]; if (p[a] > hi[a]) hi[a] = p[a]; }
  return { ok: true, iids, tris, lo, hi, size: [0, 1, 2].map((a) => hi[a] - lo[a]) };
}

/** 1, 2, 5 × 10^n at or above v (for a size to type) — or the nearest of them when `up` is false. */
export function tidy(v, up = false) {
  if (!(v > 0)) return 1;
  const e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e);
  const steps = [1, 2, 2.5, 5, 10];
  const pick = up ? steps.find((s) => s >= m * (1 - 1e-9)) : steps.reduce((b, s) => (Math.abs(Math.log(s / m)) < Math.abs(Math.log(b / m)) ? s : b));
  return pick * Math.pow(10, e);
}

export function openBlockBuildDialog(ctx) {
  const { root, t, units, B } = ctx;
  const got = collect(ctx);
  if (!got.ok) { ctx.say?.(got.message); ctx.done(null); return null; }
  const fl = (v) => ctx.formatLength(v, units);
  const MM = 0.001;
  // a size to type: in the model's units when they can say it (ft and in round 0.2 mm to nothing), else in millimetres
  const typeable = (v) => {
    const txt = fl(v), back = ctx.parseLength(txt, units);
    if (back !== null && back >= v * (1 - 1e-6)) return txt;
    const mm = Math.ceil(v / MM * 1000 - 1e-6) / 1000;
    return mm + ' mm';
  };
  const longest = Math.max(...got.size);
  const txt = (key, v, label) => el('input', { type: 'text', className: 'mc-input', value: v, autocomplete: 'off', inputMode: 'decimal', dataset: { bb: key }, 'aria-label': label });
  const kind = el('select', { className: 'mc-select', dataset: { bb: 'kind' }, 'aria-label': t('bb.kind') },
    el('option', { value: 'blocks' }, t('bb.kind.blocks')), el('option', { value: 'bricks' }, t('bb.kind.bricks')));
  const f = {
    size: txt('size', fl(tidy(longest / 40)), t('bb.size')),
    pitch: txt('pitch', fl(B.BRICK_DEFAULTS.pitch * MM), t('bb.pitch')), course: txt('course', fl(B.BRICK_DEFAULTS.course * MM), t('bb.course')),
    sd: txt('stud-d', fl(B.BRICK_DEFAULTS.stud.d * MM), t('bb.stud.across')), sh: txt('stud-h', fl(B.BRICK_DEFAULTS.stud.h * MM), t('bb.stud.high')),
    scale: txt('scale', '1', t('bb.scale')),
  };
  const each = el('input', { type: 'checkbox', dataset: { bb: 'each' } }); each.checked = true;
  const eachLabel = el('label', { className: 'mc-row' }, each, ' ', t('bb.each'));
  const hide = el('input', { type: 'checkbox', dataset: { bb: 'hide' } }); hide.checked = false;
  const line = el('p', { className: 'mc-note', role: 'status', dataset: { bb: 'line' } });
  const list = el('pre', { className: 'mc-note', dataset: { bb: 'list' }, style: 'margin:0;max-height:8em;overflow:auto' });
  const err = el('p', { className: 'mc-note', role: 'alert', dataset: { bb: 'err' } });
  const ok = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok', dataset: { bb: 'apply' } }, t('bb.apply'));
  const copyBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { bb: 'copy' } }, t('bb.copy'));
  const csvBtn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { bb: 'csv' } }, t('bb.csv'));
  const field = (label, ...kids) => el('div', { className: 'mc-row' }, el('span', { className: 'k' }, label), ...kids);
  // the starting sizes are exact millimetres; the field shows them rounded to the model's units, and the exact number stays in use
  // until the person types something else in that field
  const start = { size: tidy(longest / 40), pitch: B.BRICK_DEFAULTS.pitch * MM, course: B.BRICK_DEFAULTS.course * MM, 'stud-d': B.BRICK_DEFAULTS.stud.d * MM, 'stud-h': B.BRICK_DEFAULTS.stud.h * MM };
  const shown = {}; for (const [key, inp] of [['size', f.size], ['pitch', f.pitch], ['course', f.course], ['stud-d', f.sd], ['stud-h', f.sh]]) shown[key] = inp.value;
  const val = (key, inp) => (inp.value === shown[key] ? start[key] : ctx.parseLength(inp.value, units));
  const rowsBlocks = [field(t('bb.size'), f.size)];
  const rowsBricks = [field(t('bb.pitch'), f.pitch), field(t('bb.course'), f.course), field(t('bb.stud.across'), f.sd), field(t('bb.stud.high'), f.sh), field(t('bb.scale'), f.scale), eachLabel];
  let cur = null, timer = null, seq = 0;
  const run = () => {
    const k = kind.value;
    if (k === 'blocks') {
      const s = val('size', f.size);
      if (s === null || !(s > 0)) return { bad: true };
      const g = B.fillGrid(got.tris, { cell: [s, s, s] });
      if (!g.ok) return g.code === 'too-many' ? { limit: true, size: tidy(g.cell[0], true), cells: g.cells } : { bad: true };
      if (!g.filled) return { empty: true };
      const bt = B.blocksTris(g);
      const worst = Math.max(...bt.pieces.map((p) => p.length));
      const rects = bt.rects;
      const over = Math.max(worst / ctx.limits.tris, rects / (ctx.limits.faces * 1.0));
      if (over > 1) return { limit2: true, size: tidy(s * Math.sqrt(over) * 1.05, true), tris: worst };
      return { kind: k, g, cell: s, count: g.filled, tris: bt.tris.length, pieces: bt.pieces, touching: bt.touching, counts: null };
    }
    const sc = numberTyped(f.scale.value);
    const pitch = val('pitch', f.pitch), course = val('course', f.course);
    const sd = val('stud-d', f.sd), sh = val('stud-h', f.sh);
    if (![pitch, course, sd, sh].every((v) => v !== null && v > 0) || !(sc > 0) || !Number.isFinite(sc) || sd >= pitch) return { bad: true };
    // on the 1 µm grid solids are kept on (print-solid.js), so a brick's size stays what it says and the volume check holds
    const snap = (v) => Math.round(v * 1e6) / 1e6;
    const P = snap(pitch * sc), C = snap(course * sc), stud = { d: snap(sd * sc), h: snap(sh * sc) };
    if (!(P > 0 && C > 0 && stud.d > 0 && stud.h > 0)) return { bad: true };
    const g = B.fillGrid(got.tris, { cell: [P, P, C] });
    if (!g.ok) return g.code === 'too-many' ? { limit: true, size: tidy(g.cell[0] / sc, true), cells: g.cells, pitchLimit: true } : { bad: true };
    if (!g.filled) return { empty: true };
    const lay = B.layBricks(g, { widths: [2, 1], lengths: [8, 6, 4, 3, 2, 1] });
    const bigN = lay.bricks.length > EACH_MAX;
    const eachOn = each.checked && !bigN;
    let tris = 0;
    const info = { kind: k, g, P, C, stud, lay, eachOn, bigN, count: lay.bricks.length, counts: lay.counts };
    if (eachOn) {
      // the triangles of the distinct brick shapes, counted once, times how often each stands
      const seen = new Map(); tris = 0;
      for (const b of lay.bricks) {
        const open = B.openTops(g, b), key = b.dir + b.w + 'x' + b.l + ':' + open.map((x) => (x ? 1 : 0)).join('');
        if (!seen.has(key)) seen.set(key, B.brickTris({ i: 0, j: 0, k: 0, w: b.w, l: b.l, dir: b.dir }, { pitch: P, course: C, stud, openTop: open }).length);
        tris += seen.get(key);
      }
      info.tris = tris;
    } else {
      info.courses = [];
      let worst = 0;
      for (let kk = 0; kk < g.nz; kk++) {
        const c = B.courseTris(g, kk, { pitch: P, course: C, stud, origin: g.origin });
        tris += c.tris.length;
        info.courses.push(c);
      }
      worst = Math.max(...info.courses.map((c) => c.tris.length));
      const over = worst / ctx.limits.tris;
      if (over > 1) return { limit2: true, size: tidy(pitch * Math.sqrt(over) * 1.05, true), tris: worst, pitchLimit: true };
      info.tris = tris;
    }
    return info;
  };
  const refresh = () => {
    const my = ++seq;
    cur = null; ok.disabled = true; err.textContent = ''; copyBtn.disabled = csvBtn.disabled = true;
    const k = kind.value;
    rowsBlocks.forEach((r) => { r.hidden = k !== 'blocks'; }); rowsBricks.forEach((r) => { r.hidden = k !== 'bricks'; });
    let r = null;
    const work = () => {
      if (my !== seq) return;
      try { r = run(); } catch (e) { r = { bad: true, e }; }
      if (my !== seq) return;
      list.textContent = '';
      if (r.bad) { line.textContent = ''; err.textContent = (k === 'bricks' && thousandsWords(f.scale.value)) || t('bb.bad'); return; }
      if (r.empty) { line.textContent = ''; err.textContent = t('bb.err.empty'); return; }
      if (r.limit) { line.textContent = ''; err.textContent = t('bb.err.many', { size: typeable(r.size), n: B.MAX_CELLS }); return; }
      if (r.limit2) { line.textContent = ''; err.textContent = t('bb.err.big', { tris: r.tris, size: typeable(r.size) }); return; }
      cur = r;
      const g = r.g;
      line.textContent = t(k === 'blocks' ? 'bb.line.blocks' : 'bb.line.bricks', { nx: g.nx, ny: g.ny, nz: g.nz, n: r.count, tris: r.tris })
        + (r.touching ? ' ' + t('bb.touching', { n: r.pieces.length }) : '');
      if (k === 'bricks') list.textContent = B.countsText(r.counts);
      eachLabel.style.opacity = r.bigN ? '0.5' : '';
      each.disabled = !!r.bigN;
      if (r.bigN) { each.checked = false; err.textContent = t('bb.each.many', { n: EACH_MAX }); }
      ok.disabled = false; copyBtn.disabled = csvBtn.disabled = k !== 'bricks';
    };
    // a size that would take more than 50 000 cells says so while it works
    let cells = 0;
    try {
      const s = k === 'blocks' ? val('size', f.size) : val('pitch', f.pitch);
      if (s > 0) cells = got.size[0] / s * (got.size[1] / s) * (got.size[2] / (k === 'blocks' ? s : (val('course', f.course) || s)));
    } catch { /* the work will say what is wrong */ }
    line.textContent = cells > SPIN_CELLS ? t('bb.working') : '';
    clearTimeout(timer);
    timer = setTimeout(work, 300);
  };
  for (const c of [kind, each]) c.addEventListener('change', refresh);
  for (const c of Object.values(f)) c.addEventListener('input', refresh);
  copyBtn.addEventListener('click', async () => { if (!cur?.counts) return; try { await ctx.copy(B.countsText(cur.counts)); ctx.say?.(t('bb.copied')); } catch { ctx.say?.(t('bb.copy.fail')); } });
  csvBtn.addEventListener('click', () => { if (cur?.counts) ctx.save(B.countsCsv(cur.counts), t('bb.csv.file') + '.csv', 'text/csv'); });
  const form = el('form', { method: 'dialog' },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-bb-h' }, t('bb.h'))),
    el('div', { className: 'mc-dialog-text mc-props' },
      field(t('bb.kind'), kind), ...rowsBlocks, ...rowsBricks,
      el('label', { className: 'mc-row' }, hide, ' ', t('bb.hide')),
      line, list, el('div', { className: 'mc-row' }, copyBtn, csvBtn), err, el('p', { className: 'mc-note' }, t('bb.note'))),
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')), ok));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-labelledby': 'mc-bb-h', dataset: { dialog: 'block-build' } }, form);
  let go = false;
  form.addEventListener('submit', (e) => { if (!cur) { e.preventDefault(); return; } go = true; });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => {
    clearTimeout(timer); seq++;
    dlg.remove();
    if (!go || !cur) { ctx.done(null); return; }
    ctx.done(ctx.place(cur, { hide: hide.checked, iids: got.iids }));
  });
  refresh();
  root.append(dlg);
  dlg.showModal();
  kind.focus();
  return dlg;
}
