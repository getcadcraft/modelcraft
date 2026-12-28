/* SPDX-License-Identifier: Apache-2.0 */
/**
 * color-split-ui.js — Split by color, the panel (0.16 MW.1426): the colors, the base, the depth, the gap, a preview, and what
 * comes out. One panel for ModelCraft (the print tools' card) and PartCraft (a window; a byte copy through
 * tools/modelcraft-test/print-split-sync.mjs). The work is color-split.js.
 *
 *   colorSplitUI(h) → {nodes(), reset(), state}
 *   h = { el, t, cls: {btn, main, note, input, row},
 *         input() → {mesh (welded, mm), colors (per triangle, three corners), sig, settings?, update?} | null,
 *         manifold() → Promise, print(msg), redraw(), save(file, bytes, mime), stem(), bed() → [x, y, z],
 *         filaments: {get() → {hex: n}, set(map)},
 *         apply?(solids, settings), canApply?() → bool, fit?(solid), preview?(list | null: [{color, mesh, offset}]) }
 */
import { COLOR_SPLIT_DEFAULTS, colorRegions, splitByColor, namedColor, solidsOf, colorFiles, colorThreeMF, cleanSettings } from './color-split.js';
import { zipStored } from './print3d.js';

export function colorSplitUI(h) {
  const { el, t } = h;
  const cls = { btn: 'btn-line btn-sm-cc', main: 'btn-plot btn-sm-cc', note: 'mc-note', input: 'mc-input', row: 'mc-ptool-row', ...h.cls };
  const s = { ...COLOR_SPLIT_DEFAULTS, join: {}, base: null, apart: 0, format: 'stl', busy: false, result: null, key: '', regions: null, rkey: '', error: null, from: '' };
  const loc = () => { const l = (typeof document !== 'undefined' && document.documentElement.lang) || 'en'; return l === 'en-XA' ? 'en' : l; };
  const n1 = (v) => (Math.round(v * 10) / 10).toLocaleString(loc()), n0 = (v) => Math.round(v).toLocaleString(loc()), n2 = (v) => (Math.round(v * 100) / 100).toLocaleString(loc());

  const settings = () => cleanSettings(s);
  const regionKey = (src) => src.sig + JSON.stringify([s.tolerance, s.minPatch, s.join, s.base]);
  const splitKey = (src) => regionKey(src) + JSON.stringify([s.mode, s.depth, s.most, s.least, s.gap]);
  const errText = (e) => (e?.code && ['open', 'one', 'thin', 'wrap', 'piece', 'many'].includes(e.code)
    ? t('cs.err.' + e.code, { color: e.color ? colorName(e.color) : '', thickness: n2(e.thickness || 0), count: e.count || 0, least: n2(2 * s.least) })
    : t('cs.err.failed', { error: e?.message || String(e) }));
  const colorName = (hex) => t('cs.color.' + namedColor(hex));
  /** One name per solid, base first: the color's word, the code beside it when two share the word. */
  const namesFor = (hexes) => {
    const words = hexes.map(colorName);
    return words.map((w, i) => (words.indexOf(w) !== words.lastIndexOf(w) ? w + ' ' + hexes[i] : w));
  };
  const solids = (res) => solidsOf(res, namesFor([res.base.color, ...res.pieces.map((p) => p.color)]));

  function regionsOf(src) {
    const key = regionKey(src);
    if (s.rkey === key) return s.regions;
    s.rkey = key; s.regions = null; s.error = null;
    try { s.regions = colorRegions(src.mesh, src.colors, s); } catch (e) { s.error = e; }
    return s.regions;
  }
  async function compute() {
    const src = h.input();
    if (!src) return null;
    const key = splitKey(src);
    if (s.result && s.key === key) return s.result;
    const regions = regionsOf(src);
    if (!regions) throw s.error;
    h.print(t('cs.working'));
    await new Promise((r) => setTimeout(r, 30));
    const res = await splitByColor(await h.manifold(), src.mesh, regions, settings());
    s.result = res; s.key = key;
    return res;
  }
  const current = () => { const src = h.input(); return src && s.result && s.key === splitKey(src) ? s.result : null; };

  /** The pieces drawn apart: each moved out from the body's middle. */
  function show() {
    if (!h.preview) return;
    const res = current();
    if (!res) { h.preview(null); return; }
    const mid = (mesh) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; mesh.positions.forEach((v, i) => { const k = i % 3; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }); return { c: lo.map((v, k) => (v + hi[k]) / 2), d: Math.hypot(...hi.map((v, k) => v - lo[k])) }; };
    const all = solids(res), whole = mid({ positions: all.flatMap((x) => Array.from(x.mesh.positions)) });
    h.preview(all.map((x) => {
      if (x.base) return { color: x.color, mesh: x.mesh, offset: [0, 0, 0] };
      const m = mid(x.mesh).c, dir = m.map((v, k) => v - whole.c[k]);
      const len = Math.hypot(...dir);
      const out = len > 1e-6 ? dir.map((v) => v / len) : [0, 0, 1];
      return { color: x.color, mesh: x.mesh, offset: out.map((v) => v * s.apart / 100 * whole.d * 0.6) };
    }));
  }

  async function act(what, arg) {
    if (s.busy) return;
    s.busy = true; h.redraw();
    try {
      const res = await compute();
      if (!res) return;
      const list = solids(res), stem = h.stem();
      const safe = stem.replace(/[^\p{L}\p{N}._ -]+/gu, '_') || 'model';
      if (what === 'preview') h.print(t('cs.result', { n: res.pieces.length }));
      else if (what === '3mf') {
        const file = safe + '-colors.3mf';
        h.save(file, colorThreeMF(list, { name: stem, filaments: h.filaments.get() }), 'model/3mf');
        h.print(t('cs.saved', { file }));
      } else if (what === 'files') {
        const file = safe + '-colors.zip';
        h.save(file, zipStored(colorFiles(list, { format: s.format, stem: safe })), 'application/zip');
        h.print(t('cs.saved', { file }));
      } else if (what === 'apply') await h.apply(list, settings());
      else if (what === 'fit') await h.fit(list[arg], list, settings());
    } catch (e) { h.print(errText(e)); } finally { s.busy = false; h.redraw(); }
  }

  const changed = () => { h.redraw(); };
  const button = (name, label, fn, main = false, off = false, title = '') => el('button', { type: 'button', className: main ? cls.main : cls.btn, dataset: { csAct: name }, disabled: s.busy || off, title, onclick: fn }, label);
  const radio = (name, value, label, on, fn) => el('label', { className: 'mc-ptool-opt', style: 'margin-right:.75em' }, el('input', { type: 'radio', name: 'cs-' + name, value, checked: on, onchange: fn }), ' ', label, ' ');
  const number = (name, label, value, min, max, step, fn) => el('label', { className: 'mc-ptool-num', style: 'margin-right:.75em' }, label, ' ',
    el('input', { type: 'number', className: cls.input, name: 'mcPtool-cs-' + name, value: String(value), min: String(min), max: String(max), step: String(step), dataset: { csInput: name },
      onchange: (e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= min && v <= max) fn(v); changed(); } }), ' ');
  const note = (text, data) => el('p', { className: cls.note, ...(data ? { dataset: data } : {}) }, text);

  /** The panel's rows for what is selected now. */
  function nodes() {
    const src = h.input();
    if (!src) { h.preview?.(null); return [el('p', { dataset: { csResult: 'empty' } }, t('cs.empty'))]; }
    // a piece of an earlier split brings its settings with it
    if (src.settings && s.from !== src.from) { s.from = src.from; Object.assign(s, cleanSettings(src.settings)); }
    else if (!src.settings) s.from = '';
    const R = regionsOf(src), out = [el('p', {}, t('cs.intro'))];
    out.push(el('div', { className: cls.row },
      number('tolerance', t('cs.tolerance'), s.tolerance, 0, 100, 1, (v) => { s.tolerance = v; }),
      number('patch', t('cs.patch'), s.minPatch, 0, 1e6, 0.5, (v) => { s.minPatch = v; })));
    if (Object.keys(s.join).length) out.push(el('p', {}, button('unjoin', t('cs.unjoin'), () => { s.join = {}; changed(); })));
    if (!R) { h.preview?.(null); out.push(el('p', { dataset: { csResult: s.error?.code || 'failed' } }, errText(s.error))); return out; }
    const kept = h.filaments.get();
    const names = namesFor(R.palette.map((c) => c.hex));
    out.push(el('ul', { className: 'mc-ptool-list', style: 'list-style:none;padding-left:0', dataset: { csColors: String(R.palette.length) } }, ...R.palette.map((c, i) => el('li', { dataset: { csColor: c.hex } },
      el('span', { style: 'display:inline-block;width:1em;height:1em;border:1px solid currentColor;background:' + c.hex, 'aria-hidden': 'true' }), ' ',
      t('cs.color.line', { name: names[i], area: n0(c.area), n: c.patches }), ' ',
      radio('base', c.hex, t('cs.base'), i === R.base, () => { s.base = c.hex; changed(); }),
      el('label', { className: 'mc-ptool-num' }, t('cs.filament'), ' ',
        el('input', { type: 'number', className: cls.input, style: 'width:4.5em', name: 'mcPtool-cs-fil' + i, min: '1', max: '32', step: '1', value: kept[c.hex] ? String(kept[c.hex]) : '', dataset: { csFilament: c.hex },
          onchange: (e) => { const v = Number(e.target.value), map = { ...h.filaments.get() }; if (Number.isInteger(v) && v >= 1 && v <= 32) map[c.hex] = v; else delete map[c.hex]; h.filaments.set(map); changed(); } })), ' ',
      R.palette.length > 1 ? el('select', { dataset: { csMerge: c.hex }, 'aria-label': t('cs.merge', { name: names[i] }), onchange: (e) => { if (e.target.value) { s.join = { ...s.join, [c.hex]: e.target.value }; if (s.base === c.hex) s.base = null; changed(); } } },
        el('option', { value: '' }, t('cs.merge.none')), ...R.palette.map((o, k) => (k === i ? null : el('option', { value: o.hex }, t('cs.merge.into', { name: names[k] })))).filter(Boolean)) : null))));
    if (R.palette.length < 2) { h.preview?.(null); out.push(el('p', { dataset: { csResult: 'one' } }, t('cs.err.one'))); return out; }
    out.push(el('fieldset', { className: cls.row }, el('legend', {}, t('cs.depth')),
      ...['typed', 'auto', 'through'].map((m) => radio('mode', m, t('cs.depth.' + m), s.mode === m, () => { s.mode = m; changed(); }))));
    out.push(el('div', { className: cls.row },
      s.mode === 'typed' ? number('depth', t('cs.mm.depth'), s.depth, 0.01, 10000, 0.1, (v) => { s.depth = v; }) : null,
      s.mode === 'auto' ? number('most', t('cs.mm.most'), s.most, 0.01, 10000, 0.1, (v) => { s.most = v; }) : null,
      s.mode === 'auto' ? number('least', t('cs.mm.least'), s.least, 0.01, 10000, 0.1, (v) => { s.least = v; }) : null,
      number('gap', t('cs.mm.gap'), s.gap, 0, 1, 0.05, (v) => { s.gap = v; })));
    if (s.mode === 'auto') out.push(note(t('cs.depth.auto.how')));
    out.push(note(t('cs.gap.how')));

    const res = current();
    if (s.result && !res) out.push(note(t('cs.stale'), { csResult: 'stale' }));
    if (res) {
      const list = solids(res), total = list.length > 1 ? res.base.volume + res.pieces.reduce((a, p) => a + p.volume, 0) : res.base.volume;
      out.push(el('p', { dataset: { csResult: 'split' } }, t('cs.result', { n: res.pieces.length })));
      out.push(el('ol', { className: 'mc-ptool-list', dataset: { csPieces: '' } }, ...list.map((x, i) => {
        const p = x.base ? res.base : res.pieces[i - 1];
        return el('li', { dataset: { csPiece: x.color, csVolume: String(p.volume) } }, t(x.base ? 'cs.line.base' : p.depth === null ? 'cs.line.through' : 'cs.line.piece', { name: x.name, v: n1(p.volume), d: n2(p.depth || 0) }));
      })));
      out.push(el('p', { dataset: { csTotal: String(total), csBody: String(res.body) } }, t('cs.total', { v: n1(total), body: n1(res.body) })));
      for (const nt of res.notes) out.push(note(t('cs.note.' + nt.code), { csNote: nt.code }));
      if (h.preview) out.push(el('label', { className: 'mc-ptool-num' }, t('cs.apart'), ' ', el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(s.apart), name: 'mcPtool-cs-apart', dataset: { csApart: '' }, oninput: (e) => { s.apart = Number(e.target.value); show(); } })));
      const bed = h.bed();
      const big = list.map((x, i) => ({ x, i })).filter(({ x }) => {
        const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        x.mesh.positions.forEach((v, i) => { const k = i % 3; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; });
        const size = hi.map((v, k) => v - lo[k]).sort((a, b) => a - b), room = [...bed].sort((a, b) => a - b);
        return size.some((v, k) => v > room[k] + 1e-6);
      });
      if (big.length) {
        out.push(note(t('cs.big', { w: n0(bed[0]), d: n0(bed[1]), t: n0(bed[2]) }), { csBig: String(big.length) }));
        if (h.fit) out.push(el('div', { className: 'mc-actions' }, ...big.map(({ x, i }) => button('fit', t('cs.fit', { name: x.name }), () => act('fit', i)))));
      }
    }
    show();
    out.push(el('div', { className: 'mc-actions' },
      button('preview', t(s.busy ? 'cs.working' : 'cs.preview'), () => act('preview')),
      h.apply ? button('apply', t(src.update ? 'cs.update' : 'cs.apply'), () => act('apply'), true, h.canApply && !h.canApply(), h.canApply && !h.canApply() ? t('cs.pick') : '') : null));
    if (h.apply && h.canApply && !h.canApply()) out.push(note(t('cs.pick')));
    out.push(el('fieldset', { className: cls.row }, el('legend', {}, t('cs.files')),
      radio('format', 'stl', 'STL', s.format === 'stl', () => { s.format = 'stl'; }), radio('format', '3mf', '3MF', s.format === '3mf', () => { s.format = '3mf'; })));
    out.push(el('div', { className: 'mc-actions' }, button('3mf', t('cs.one3mf'), () => act('3mf')), button('files', t('cs.percolor'), () => act('files'))));
    out.push(note(t('cs.how')));
    return out.filter(Boolean);
  }
  const reset = () => { s.result = null; s.key = ''; s.rkey = ''; s.regions = null; };
  return { nodes, reset, state: s };
}
