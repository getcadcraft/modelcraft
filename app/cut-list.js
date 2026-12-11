/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cut-list.js: the groups and components of a model as boards and sheets (0.14 MW.247). No DOM; the panel is
 * cut-list-panel.js, the named sizes lumber-sizes.js. Lengths are meters, 64-bit throughout.
 *
 *   readParts(model, {ids, path, inside, autoNames}) → {parts, flat, empty, loose, cut}
 *       ids: placements of the context at `path` (null: every placement of the model). A group with no faces of its own,
 *       only groups, is a folder: its groups are the parts. `inside`: how many further levels of groups to look into
 *       (a group with faces AND groups then gives its own faces as one part and each group inside as more).
 *       part = {size: [thickness, width, length] (the box in the part's own axes, scale included), name, material
 *       (the paint covering most area, or null), def, ref: {path, id} (what to select)}
 *   groupParts(parts) → lines: the same material and sizes within 0.5 mm, and the same definition or the same name
 *   cutReport(lines, opts) → {boards, sheets, sticks, over, buy, materials, totals}
 *   cutCsv(report, {length, tr, matName, sep}) → CSV text (sep '\t': the same rows for the clipboard)
 */
import { faceArea, isStacked } from './model.js';
import { mmul, ident, apply } from './vec.js';
import { lumberFor } from './lumber-sizes.js';

export const IN = 0.0254, FT = 0.3048;          // exact by definition
export const SAME = 0.0005;                     // two sizes within 0.5 mm are the same
export const SHEET_WIDE = 0.3;                  // thin AND wider than this is a sheet
export const FLAT = 0.0001;                     // thinner than this is a drawing, not a part
export const MAX_PARTS = 100000;
const MAX_DEPTH = 32;
const EPS = 1e-9;

const IMPERIAL = new Set(['in', 'ft', 'ft-in', 'yd', 'mi', 'mil']);
export const isImperial = (units) => IMPERIAL.has(units);
/** Lumber names show by themselves in inch and foot models. */
export const namesByDefault = (units) => units === 'in' || units === 'ft' || units === 'ft-in';

// ---- reading the parts -------------------------------------------------------------------------------------------------

/** The upper triangle R of the linear part of m = Q·R (Gram-Schmidt): R·p are p's coordinates along the part's own axes. */
function ownFrame(m) {
  const c = [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : null; };
  const x = unit(c[0]);
  const y = x && unit([0, 1, 2].map((k) => c[1][k] - dot(c[1], x) * x[k]));
  if (!y) return m.slice(0, 12).concat([0, 0, 0, 1]);   // a flattened placement: measure it where it lies
  const q = [x, y, [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]];
  const r = ident();
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) r[col * 4 + row] = col < row ? 0 : dot(q[row], c[col]);
  return r;
}

function reader(model, off) {
  const pts = new Map(), areas = new Map(), boxes = new Map();
  const shown = (inst) => !inst.hidden && !(inst.tag && off.has(inst.tag));
  const kids = (d) => [...d.insts].filter(([, i]) => shown(i) && model.def(i.def));
  /** The points the faces of a definition use. */
  const points = (d) => {
    let p = pts.get(d.id);
    if (!p) {
      const used = new Set();
      for (const f of d.faces.values()) if (!f.hidden) for (const loop of f.loops) for (const v of loop) used.add(v);
      pts.set(d.id, p = [...used].map((v) => d.verts.get(v)));
    }
    return p;
  };
  /** The box of the faces of d (with the groups inside it, unless own only) under the matrix a. */
  const grow = (box, d, a, own, depth) => {
    for (const p of points(d)) {
      const q = apply(a, p);
      for (let k = 0; k < 3; k++) { if (q[k] < box[k]) box[k] = q[k]; if (q[k] > box[k + 3]) box[k + 3] = q[k]; }
    }
    if (!own && depth < MAX_DEPTH) for (const [, i] of kids(d)) grow(box, model.def(i.def), mmul(a, i.m), false, depth + 1);
  };
  const size = (d, m, own) => {
    const r = ownFrame(m), key = d.id + (own ? '!' : '') + '|' + r.map((v) => Math.round(v * 1e9)).join(',');
    let s = boxes.get(key);
    if (s === undefined) {
      const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      const linear = r.slice(); linear[12] = linear[13] = linear[14] = 0;
      grow(box, d, linear, own, 0);
      s = box[0] <= box[3] ? [box[3] - box[0], box[4] - box[1], box[5] - box[2]].sort((a, b) => a - b) : null;
      boxes.set(key, s);
    }
    return s && s.slice();
  };
  /** Area by paint over the faces (null key: unpainted). */
  const paint = (d, inherited, own, out, depth) => {
    let a = areas.get(d.id);
    if (!a) {
      a = new Map();
      for (const f of d.faces.values()) if (!f.hidden) a.set(f.color || null, (a.get(f.color || null) || 0) + faceArea(d, f));
      areas.set(d.id, a);
    }
    for (const [c, v] of a) out.set(c || inherited, (out.get(c || inherited) || 0) + v);
    if (!own && depth < MAX_DEPTH) for (const [, i] of kids(d)) paint(model.def(i.def), i.color || inherited, false, out, depth + 1);
    return out;
  };
  const material = (d, inherited, own) => {
    let best = null, most = -1;
    for (const [c, v] of paint(d, inherited, own, new Map(), 0)) if (v > most + EPS) { best = c; most = v; }
    return best;
  };
  return { shown, kids, size, material };
}

export function readParts(model, { ids = null, path = [], inside = 0, autoNames = [] } = {}) {
  const off = model.hiddenTags(), R = reader(model, off);
  const out = { parts: [], flat: 0, empty: 0, loose: 0, cut: false };
  const auto = new RegExp('^(' + ['Group', 'Component', 'Mesh', ...autoNames].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')#\\d+$');
  const nameOf = (inst, d) => inst.name || (auto.test(d.name || '') ? '' : d.name || '');
  const add = (d, inst, m, color, ref, own) => {
    if (out.parts.length >= MAX_PARTS) { out.cut = true; return; }
    const size = R.size(d, m, own);
    if (!size) { out.empty++; return; }
    if (size[0] < FLAT) { out.flat++; return; }
    out.parts.push({ size, name: nameOf(inst, d), material: R.material(d, color, own), def: d.id + (own ? '!' : ''), ref });
  };
  // lock: inside a modifier stack the placements are the stack's own; the thing to select is the stack
  const visit = (iid, inst, m0, at, color0, levels, depth, lock) => {
    const d = model.def(inst.def);
    if (!d || !R.shown(inst) || depth > MAX_DEPTH || out.cut) return;
    const m = mmul(m0, inst.m), color = inst.color || color0, ref = lock || { path: at, id: iid }, kids = R.kids(d);
    const faces = d.faces.size > 0;
    const into = () => {
      const next = lock || (isStacked(d) ? ref : null);
      for (const [k, i] of kids) visit(k, i, m, [...at, iid], color, faces ? levels - 1 : levels, depth + 1, next);
    };
    if (!faces && kids.length) { into(); return; }
    if (!faces) { out.empty++; return; }
    if (kids.length && levels > 0) { add(d, inst, m, color, ref, true); into(); return; }
    add(d, inst, m, color, ref, false);
  };
  const c = ids ? model.context(path) : null;
  const def = c ? c.def : model.root;
  const want = ids && c ? ids.filter((id) => def.insts.has(id)) : [...def.insts.keys()];
  for (const iid of want) visit(iid, def.insts.get(iid), c ? c.m : ident(), c ? path.slice() : [], null, inside, 0, null);
  if (!ids) out.loose = model.root.faces.size;
  return out;
}

// ---- equal parts -------------------------------------------------------------------------------------------------------

const near = (a, b) => a.every((v, k) => Math.abs(v - b[k]) <= SAME + EPS);

export function groupParts(parts) {
  const lines = [], byKey = new Map();
  // lines are looked up by material and length bucket, so thousands of parts do not each read every line
  const bucket = (p, d) => (p.material || '') + '|' + (Math.round(p.size[2] / SAME) + d);
  for (const p of parts) {
    let line = null;
    for (const d of [0, -1, 1]) {
      line = (byKey.get(bucket(p, d)) || []).find((l) => near(l.size, p.size) && (l.defs.has(p.def) || l.name === p.name));
      if (line) break;
    }
    if (line) {
      line.count++; line.parts.push(p); line.defs.add(p.def);
      if (line.name !== p.name) line.mixed = true;
      continue;
    }
    line = { size: p.size.slice(), name: p.name, material: p.material, count: 1, parts: [p], defs: new Set([p.def]) };
    lines.push(line);
    const k = bucket(p, 0);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(line);
  }
  for (const l of lines) if (l.mixed) l.name = '';
  return lines;
}

// ---- the figures -------------------------------------------------------------------------------------------------------

/** First fit, longest pieces first: a piece goes on the first stick with room, else on a new one of the shortest stock that holds it. */
function sticksFor(lengths, stock) {
  const sizes = [...stock].sort((a, b) => a - b), sticks = [], over = [];
  for (const len of [...lengths].sort((a, b) => b - a)) {
    const on = sticks.find((s) => s.left >= len - SAME);
    if (on) { on.left -= len; continue; }
    const take = sizes.find((s) => s >= len - SAME);
    if (take === undefined) over.push(len);
    else sticks.push({ stock: take, left: take - len });
  }
  const counts = new Map();
  for (const s of sticks) counts.set(s.stock, (counts.get(s.stock) || 0) + 1);
  return { counts: [...counts].sort((a, b) => a[0] - b[0]), over };
}

/**
 * opts: imperial (board feet, else cubic meters) · names (lumber names; board feet then use the nominal sizes) ·
 * sheetMax (a part no thicker than this AND wider than 300 mm is a sheet) · stock [lengths] · sheet [width, length] ·
 * waste (percent) · priceLumber (per board foot or cubic meter, null: no price) · priceSheet (per sheet, null)
 */
export function cutReport(lines, { imperial = false, names = false, sheetMax = 0.02, stock = [], sheet = [1.2192, 2.4384], waste = 0, priceLumber = null, priceSheet = null } = {}) {
  const factor = 1 + Math.max(0, waste || 0) / 100;
  const boards = [], sheets = [];
  for (const l of lines) {
    const [t, w, len] = l.size;
    if (t <= sheetMax + EPS && w > SHEET_WIDE + EPS) {
      const each = w * len;
      sheets.push({ ...l, areaEach: each, area: each * l.count });
      continue;
    }
    const lumber = names ? lumberFor(t, w) : null;
    let each;
    if (!imperial) each = t * w * len;
    else if (lumber) each = (lumber.nt * lumber.nw * (len / IN)) / 144;
    else each = ((t / IN) * (w / IN) * (len / IN)) / 144;
    boards.push({ ...l, lumber, basis: imperial && lumber ? 'nominal' : 'measured', each, qty: each * l.count });
  }
  const order = (a, b) => a.size[0] - b.size[0] || a.size[1] - b.size[1] || b.size[2] - a.size[2];
  boards.sort(order); sheets.sort(order);

  // sticks to buy, per cross section (a named size, or the measured one) and material
  const sections = [];
  for (const b of boards) {
    let s = sections.find((x) => x.material === b.material && (x.lumber || b.lumber ? x.lumber?.name === b.lumber?.name : Math.abs(x.t - b.size[0]) <= SAME + EPS && Math.abs(x.w - b.size[1]) <= SAME + EPS));
    if (!s) sections.push(s = { t: b.size[0], w: b.size[1], lumber: b.lumber, material: b.material, lengths: [] });
    for (let i = 0; i < b.count; i++) s.lengths.push(b.size[2]);
  }
  const sticks = [], over = [];
  for (const s of sections) {
    if (!stock.length) break;
    const r = sticksFor(s.lengths, stock);
    for (const [len, count] of r.counts) sticks.push({ t: s.t, w: s.w, lumber: s.lumber, material: s.material, stock: len, count });
    for (const len of r.over) over.push({ t: s.t, w: s.w, lumber: s.lumber, material: s.material, length: len });
  }

  // sheets to buy, per thickness and material, by area (not a layout of the pieces)
  const buy = [];
  const [sw, sl] = [Math.min(...sheet), Math.max(...sheet)];
  for (const p of sheets) {
    let b = buy.find((x) => x.material === p.material && Math.abs(x.t - p.size[0]) <= SAME + EPS);
    if (!b) buy.push(b = { t: p.size[0], material: p.material, area: 0, count: 0, tooBig: 0 });
    b.area += p.area;
    if (p.size[1] > sw + SAME || p.size[2] > sl + SAME) b.tooBig += p.count;
  }
  for (const b of buy) b.count = sw * sl > 0 ? Math.ceil((b.area * factor) / (sw * sl) - 1e-9) : 0;

  const money = (qty, price) => (price === null || !Number.isFinite(price) ? null : qty * price);
  const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
  const totalsOf = (bs, ps, buys) => {
    const volume = sum(bs, (b) => b.qty), n = sum(buys, (b) => b.count);
    const costLumber = bs.length ? money(volume * factor, priceLumber) : null, costSheet = ps.length ? money(n, priceSheet) : null;
    return {
      pieces: sum(bs, (b) => b.count) + sum(ps, (p) => p.count), volume, volumeWaste: volume * factor, area: sum(ps, (p) => p.area), sheets: n,
      costLumber, costSheet, cost: costLumber === null && costSheet === null ? null : (costLumber || 0) + (costSheet || 0),
      unpriced: (bs.length > 0 && costLumber === null) || (ps.length > 0 && costSheet === null),
    };
  };
  const mats = [...new Set([...boards, ...sheets].map((x) => x.material))];
  const materials = mats.map((m) => ({ material: m, ...totalsOf(boards.filter((b) => b.material === m), sheets.filter((p) => p.material === m), buy.filter((b) => b.material === m)) }));
  return { imperial, names, waste: Math.max(0, waste || 0), boards, sheets, sticks, over, buy, materials, totals: totalsOf(boards, sheets, buy) };
}

// ---- text and CSV ------------------------------------------------------------------------------------------------------

/** One field (RFC 4180); text that a spreadsheet would run as a formula gets a leading apostrophe. Tabbed text is not quoted. */
function cell(v, sep = ',') {
  let s = v === null || v === undefined ? '' : String(v);
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = '\'' + s;
  if (sep === '\t') return s.replace(/[\t\r\n]+/g, ' ');
  return /[",\r\n]|^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const round = (v, n) => (v === null || v === undefined ? '' : Number(v.toFixed(n)));

/** The figures of a report in the units shown: board feet (2 places) or cubic meters (4), square feet or square meters. */
export const volumeText = (v, imperial) => v.toFixed(imperial ? 2 : 4);
export const areaValue = (a, imperial) => (imperial ? a / (FT * FT) : a);
export const areaText = (a, imperial) => String(Number(areaValue(a, imperial).toFixed(2)));

/** The CSV file. `length(m)` writes a size; `tr(key, vars)` the words; `matName(paint)` a material's name. */
export function cutCsv(r, { length, tr, matName, sep = ',' }) {
  const imp = r.imperial, vol = tr(imp ? 'cutl.col.bf' : 'cutl.col.m3'), area = tr(imp ? 'cutl.col.sqft' : 'cutl.col.m2');
  const rows = [];
  const row = (...c) => rows.push(c.map((v) => cell(v, sep)).join(sep));
  const vplaces = imp ? 2 : 4;
  if (r.boards.length) {
    row(tr('cutl.boards'));
    row(tr('cutl.col.size'), tr('cutl.col.name'), tr('cutl.col.material'), tr('cutl.col.count'), tr('cutl.col.t'), tr('cutl.col.w'), tr('cutl.col.l'), vol, tr('cutl.col.basis'));
    for (const b of r.boards) row(b.lumber ? b.lumber.name : length(b.size[0]) + ' x ' + length(b.size[1]), b.name, matName(b.material), b.count, ...b.size.map(length), round(b.qty, vplaces), tr('cutl.basis.' + b.basis));
  }
  if (r.sheets.length) {
    row(); row(tr('cutl.sheets'));
    row(tr('cutl.col.name'), tr('cutl.col.material'), tr('cutl.col.count'), tr('cutl.col.t'), tr('cutl.col.w'), tr('cutl.col.l'), area);
    for (const p of r.sheets) row(p.name, matName(p.material), p.count, ...p.size.map(length), round(areaValue(p.area, imp), 2));
  }
  if (r.sticks.length || r.over.length || r.buy.length) {
    row(); row(tr('cutl.buy'));
    row(tr('cutl.col.size'), tr('cutl.col.material'), tr('cutl.col.stock'), tr('cutl.col.count'));
    for (const s of r.sticks) row(s.lumber ? s.lumber.name : length(s.t) + ' x ' + length(s.w), matName(s.material), length(s.stock), s.count);
    for (const s of r.over) row(s.lumber ? s.lumber.name : length(s.t) + ' x ' + length(s.w), matName(s.material), tr('cutl.over', { len: length(s.length) }), '');
    for (const b of r.buy) row(tr('cutl.sheet_of', { t: length(b.t) }), matName(b.material), '', b.count);
  }
  row(); row(tr('cutl.totals'));
  row(tr('cutl.col.material'), tr('cutl.col.count'), vol, tr('cutl.col.waste', { n: r.waste }), area, tr('cutl.col.sheets'), tr('cutl.col.cost'));
  const total = (name, m) => row(name, m.pieces, round(m.volume, vplaces), round(m.volumeWaste, vplaces), round(areaValue(m.area, imp), 2), m.sheets, round(m.cost, 2));
  for (const m of r.materials) total(matName(m.material), m);
  total(tr('cutl.total'), r.totals);
  return (sep === ',' ? '\ufeff' : '') + rows.join('\r\n') + '\r\n';
}
