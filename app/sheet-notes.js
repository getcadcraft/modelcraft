/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: SVG markup and file keys; every word on the page comes from the caller. */
/**
 * sheet-notes.js: what explains a view on a sheet: chains of dimensions, detail callouts, notes with leaders and section marks.
 * DOM-free. Everything is drawn in paper millimeters (y down) and tied to points of the model through the view, so it follows the
 * model. Numbers are 64-bit.
 *   note  { id, view, kind: 'chain',   pts: [anchor…], axis: 'x'|'y'|'aligned', off (mm from the first point to the line) }
 *         { id, view, kind: 'callout', at: anchor, r (meters in the model), target (the detail view's id) }
 *         { id, view, kind: 'note',    at: anchor, dx, dy (mm from the point to the words), text }
 *   anchor {p: [x,y,z]} plus {path, v} when it sits on a corner (as a model dimension's end; model.endAt() follows it), or
 *          {path, mv} on a corner of a mesh. anchorAt() reads where it is now.
 * Section marks are not stored: they are made from the model's section planes that a view sees edge on, and point at the sheet
 * where a view of that section is placed.
 */
import { Camera } from './camera.js';
import { CAP } from './annoscale.js';
import { NOTE_KINDS, AXES, ENDS, DETAIL_SCALE, MAX_NOTES, MAX_POINTS, defaultStyle, cleanStyle, cleanNotes, nextNoteId } from './sheet-note-data.js';
import { resolveSource, sceneModel, scenePlanes, extent } from './sheet-views.js';

export { NOTE_KINDS, AXES, ENDS, DETAIL_SCALE, MAX_NOTES, MAX_POINTS, defaultStyle, cleanStyle, cleanNotes, nextNoteId };

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const f = (v) => String(Math.round(v * 1000) / 1000 || 0);
const esc = (s) => String(s).replace(/[\u0000-\u001f\ufffe\uffff]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const applyM = (m, q) => [m[0] * q[0] + m[4] * q[1] + m[8] * q[2] + m[12], m[1] * q[0] + m[5] * q[1] + m[9] * q[2] + m[13], m[2] * q[0] + m[6] * q[1] + m[10] * q[2] + m[14]];
/** Where an anchor is now. A mesh corner keeps its last known place when the mesh no longer has it. */
export function anchorAt(model, a) {
  if (a.mv === undefined) return model.endAt(a);
  const ctx = model.context(a.path), mesh = ctx?.def.mesh;
  if (mesh && a.mv * 3 + 2 < mesh.P.length) a.p = applyM(ctx.m, [mesh.P[a.mv * 3], mesh.P[a.mv * 3 + 1], mesh.P[a.mv * 3 + 2]]);
  return a.p;
}

// ---- which callout, which section ----
/** Every callout of the set in order, with its number: [{ n, sheet, note }]. */
export function callouts(sheets) {
  const out = [];
  for (const s of sheets.list) for (const note of s.notes || []) if (note.kind === 'callout') out.push({ n: out.length + 1, sheet: s, note });
  return out;
}
/** The callout that a detail view belongs to, or null. */
export const calloutOf = (sheets, sheet, viewId) => callouts(sheets).find((c) => c.sheet.id === sheet.id && c.note.target === viewId) || null;

/** The letter a section goes by: a short name as it is, else the short last word of it, else the whole name. */
export function sectionCode(name) {
  const s = String(name ?? '').trim();
  if (s.length <= 4) return s;
  const m = /\s(\S{1,4})$/.exec(s);
  return m ? m[1] : s;
}
/** The section plane a view's scene cuts with (and no box over it): its id, or null. */
export function viewSection(model, view) {
  const r = resolveSource(model, view.src);
  if (!r) return null;
  const vis = r.vis;
  if (!vis || vis.cuts === false || vis.box?.on) return null;
  return vis.section !== null && vis.section !== undefined && model.sections.has(vis.section) ? vis.section : null;
}
/** Where the view of section `id` is placed: { sheet, view } (the first in the set) or null. */
export function sectionPlace(model, sheets, id) {
  for (const sheet of sheets.list) for (const view of sheet.views) if (!view.detail && viewSection(model, view) === id) return { sheet, view };
  return null;
}

// ---- the view as a map between the model and the paper ----
/**
 * A parallel, to-scale view as a map. null for a perspective, a scene that is gone, or a view that shows nothing.
 * { k (paper mm per model meter), x, y (center, mm), w, h (mm), ext: {cx, cy}, ax, target, planes, vis, toPage(p) }
 */
export function viewMap(model, sheets, sheet, view) {
  const r = resolveSource(model, view.src);
  if (!r || r.cam.persp !== false) return null;
  const c = new Camera();
  c.set(r.cam);
  const ax = c.axes(), target = c.target.slice(), k = 1000 / view.scale;
  const flat = (p) => { const w = sub(p, target); return [dot(w, ax.x), dot(w, ax.y)]; };
  let ext, w, h;
  if (view.detail) {
    const co = calloutOf(sheets, sheet, view.id);
    if (!co) return null;
    const [cx, cy] = flat(anchorAt(model, co.note.at));
    ext = { cx, cy }; w = h = Math.min(2000, 2 * co.note.r * k);
  } else {
    const e = extent(model, view.src);
    if (!e) return null;
    ext = { cx: e.cx, cy: e.cy }; w = e.w * k + 1; h = e.h * k + 1;
  }
  const map = { k, x: view.x, y: view.y, w, h, ext, ax, target, planes: scenePlanes(model, r.vis), vis: r.vis };
  map.toPage = (p) => { const [X, Y] = flat(p); return [map.x + (X - ext.cx) * k, map.y - (Y - ext.cy) * k]; };
  return map;
}

/**
 * The point of the model under paper point [px, py]: the nearest corner within tol mm (of those the section keeps, the nearest to
 * the eye), as an anchor tied to it; else a free point on the view's plane. → { anchor, tied }
 */
export function snapPoint(model, map, [px, py], tol = 2) {
  let best = null;
  const take = (p, path, key, v) => {
    const [x, y] = map.toPage(p), d = Math.hypot(x - px, y - py);
    if (d > tol || map.planes.some((pl) => dot(pl.n, p) > pl.d + 1e-6)) return;
    const near = Math.round(d * 20), z = dot(sub(p, map.target), map.ax.z);
    if (!best || near < best.near || (near === best.near && z > best.z)) best = { near, z, anchor: { p, path: path.slice(), [key]: v } };
  };
  sceneModel(model, map.vis).walkShown((def, m, path) => {
    if (def.mesh) {
      const M = def.mesh, cs = [], seen = new Set();
      for (let fi = 0; fi < M.nf; fi++) {
        if (M.fFl[fi] & 1) continue;
        cs.length = 0; M.faceCorners(fi, cs);
        for (const h of cs) { const v = M.hV[h]; if (!seen.has(v)) { seen.add(v); take(applyM(m, [M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]]), path, 'mv', v); } }
      }
    } else for (const [v, q] of def.verts) take(applyM(m, q), path, 'v', v);
  });
  if (best) return { anchor: best.anchor, tied: true };
  const X = (px - map.x) / map.k + map.ext.cx, Y = map.ext.cy - (py - map.y) / map.k;
  return { anchor: { p: map.target.map((t, i) => t + map.ax.x[i] * X + map.ax.y[i] * Y) }, tied: false };
}

// ---- chains ----
/** The direction of a chain's line on paper. */
export function chainDir(axis, P) {
  if (axis === 'y') return [0, 1];
  if (axis === 'aligned') { const dx = P[1][0] - P[0][0], dy = P[1][1] - P[0][1], l = Math.hypot(dx, dy); if (l > 1e-9) return [dx / l, dy / l]; }
  return [1, 0];
}
/**
 * A chain's line and lengths: { pts (paper), on (their feet on the line, in order along it), u, n, lengths (model meters, between
 * neighbors) }. A length is the distance along the line's direction.
 */
export function chainGeometry(model, map, note) {
  const P = note.pts.map((a) => map.toPage(anchorAt(model, a)));
  const u = chainDir(note.axis, P), n = [-u[1], u[0]], o = P[0];
  const rows = P.map((p) => ({ p, s: (p[0] - o[0]) * u[0] + (p[1] - o[1]) * u[1] })).sort((a, b) => a.s - b.s);
  const on = rows.map((r) => [o[0] + u[0] * r.s + n[0] * note.off, o[1] + u[1] * r.s + n[1] * note.off]);
  const lengths = [];
  for (let i = 1; i < rows.length; i++) lengths.push((rows[i].s - rows[i - 1].s) / map.k);
  return { pts: rows.map((r) => r.p), on, u, n, lengths };
}
/** A first offset that puts the line gap mm outside the points, on the side away from the view's middle. */
export function chainOffset(map, anchors, axis, model, gap = 8) {
  const P = anchors.map((a) => map.toPage(anchorAt(model, a)));
  const u = chainDir(axis, P), n = [-u[1], u[0]], o = P[0];
  const d = P.map((p) => (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1]);
  const mid = (map.x - o[0]) * n[0] + (map.y - o[1]) * n[1], away = d.reduce((a, b) => a + b, 0) / d.length >= mid;
  return Math.round((away ? Math.max(...d) + gap : Math.min(...d) - gap) * 10) / 10;
}

// ---- drawing ----
const FONT = 'font-family="Helvetica, Arial, sans-serif" fill="#000" stroke="none"';
const text = (x, y, s, mm, extra = '') => '<text x="' + f(x) + '" y="' + f(y) + '" font-size="' + f(mm / CAP) + '" ' + FONT + ' text-anchor="middle"' + extra + '>' + esc(s) + '</text>';
const ln = (a, b, w = 0.18) => '<line x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '" stroke="#000" stroke-width="' + w + '"/>';
const poly = (pts) => '<polygon points="' + pts.map((p) => f(p[0]) + ',' + f(p[1])).join(' ') + '" fill="#000" stroke="none"/>';
const add = (a, d, s) => [a[0] + d[0] * s, a[1] + d[1] * s];
/** The mark at the end of a line: tip = the point, d = unit vector from the line out to the tip. */
function endMark(tip, d, style) {
  const s = style.size, n = [-d[1], d[0]];
  if (style.end === 'dot') return '<circle cx="' + f(tip[0]) + '" cy="' + f(tip[1]) + '" r="' + f(s / 4) + '" fill="#000"/>';
  if (style.end === 'tick') return ln(add(add(tip, d, s / 2.8), n, s / 2.8), add(add(tip, d, -s / 2.8), n, -s / 2.8), 0.35);
  return poly([tip, add(add(tip, d, -s), n, s / 5), add(add(tip, d, -s), n, -s / 5)]);
}
export function chainSvg(model, map, note, style, fmt) {
  const g = chainGeometry(model, map, note);
  let out = '';
  g.on.forEach((q, i) => {
    const p = g.pts[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > 1.5) { const d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; out += ln(add(p, d, 1), add(q, d, 1.2)); }
  });
  out += ln(g.on[0], g.on[g.on.length - 1]);
  let angle = Math.atan2(g.u[1], g.u[0]) * 180 / Math.PI;
  if (angle > 89.999 || angle <= -90.001) angle -= 180 * Math.sign(angle);
  const rad = angle * Math.PI / 180, up = [Math.sin(rad), -Math.cos(rad)];
  g.lengths.forEach((m, i) => {
    const a = g.on[i], b = g.on[i + 1], c = add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], up, 0.8);
    out += '<g data-length="' + f(m) + '">' + text(c[0], c[1], fmt(m), style.text, ' transform="rotate(' + f(angle) + ' ' + f(c[0]) + ' ' + f(c[1]) + ')"') + '</g>';
  });
  g.on.forEach((q, i) => {
    if (i > 0) out += endMark(q, g.u, style);
    if (style.end === 'arrow' && i < g.on.length - 1) out += endMark(q, [-g.u[0], -g.u[1]], style);
    if (style.end !== 'arrow' && i === 0) out += endMark(q, g.u, style);
  });
  return '<g data-note="' + esc(note.id) + '" data-kind="chain">' + out + '</g>';
}
/** A circle split by a line: the upper word over the lower one. */
function bubble(c, r, upper, lower, mm) {
  const fit = (s, size) => (String(s).length * size * 0.8 > r * 1.8 ? ' textLength="' + f(r * 1.7) + '" lengthAdjust="spacingAndGlyphs"' : '');
  const small = mm * 0.75;
  return '<circle cx="' + f(c[0]) + '" cy="' + f(c[1]) + '" r="' + f(r) + '" fill="#fff" stroke="#000" stroke-width="0.35"/>' + ln([c[0] - r, c[1]], [c[0] + r, c[1]])
    + '<g data-mark="code">' + text(c[0], c[1] - 0.8, upper, mm, fit(upper, mm)) + '</g>'
    + '<g data-mark="sheet">' + text(c[0], c[1] + small + 0.8, lower, small, fit(lower, small)) + '</g>';
}
const bubbleR = (style) => Math.max(4, style.text * 2);
export function calloutSvg(model, map, note, style, number, sheetNo) {
  const c = map.toPage(anchorAt(model, note.at)), r = note.r * map.k, br = bubbleR(style);
  const d = [Math.SQRT1_2, -Math.SQRT1_2], edge = add(c, d, r), at = add(c, d, r + br + 5);
  return '<g data-note="' + esc(note.id) + '" data-kind="callout">'
    + '<circle cx="' + f(c[0]) + '" cy="' + f(c[1]) + '" r="' + f(r) + '" fill="none" stroke="#000" stroke-width="0.35" stroke-dasharray="3 1.5"/>'
    + ln(edge, add(at, d, -br), 0.25) + bubble(at, br, number, sheetNo, style.text) + '</g>';
}
export function noteSvg(model, map, note, style) {
  const p = map.toPage(anchorAt(model, note.at)), t = [p[0] + note.dx, p[1] + note.dy];
  const side = note.dx >= 0 ? 1 : -1, elbow = [t[0] - side * 2, t[1]];
  const l = Math.hypot(p[0] - elbow[0], p[1] - elbow[1]);
  const mark = l > 1e-6 ? endMark(p, [(p[0] - elbow[0]) / l, (p[1] - elbow[1]) / l], { ...style, end: style.end === 'dot' ? 'dot' : 'arrow' }) : '';
  return '<g data-note="' + esc(note.id) + '" data-kind="note">' + ln(p, elbow, 0.25) + ln(elbow, t, 0.25) + mark
    + '<text x="' + f(t[0] + side * 0.8) + '" y="' + f(t[1] + style.text / 2) + '" font-size="' + f(style.text / CAP) + '" ' + FONT + ' text-anchor="' + (side > 0 ? 'start' : 'end') + '">' + esc(note.text) + '</text></g>';
}

/** Section planes the view sees edge on, as lines across it: [{ id, code, a, b (paper), look (paper unit vector), place }]. */
export function sectionMarks(model, sheets, map, over = 6) {
  const out = [];
  for (const [id, s] of model.sections) {
    if (Math.abs(dot(s.n, map.ax.z)) > 0.02) continue;
    // in view coordinates (X right, Y up, about the target) the plane is the line a·X + b·Y = c
    const a = dot(s.n, map.ax.x), b = dot(s.n, map.ax.y), c = dot(s.n, sub(s.p, map.target)), l = Math.hypot(a, b);
    if (l < 1e-9) continue;
    const o = [(a * c) / (l * l), (b * c) / (l * l)], d = [-b / l, a / l];
    const half = [(map.w / 2 + over) / map.k, (map.h / 2 + over) / map.k], mid = [map.ext.cx, map.ext.cy];
    let t0 = -Infinity, t1 = Infinity, hit = true;
    for (let i = 0; i < 2; i++) {
      if (Math.abs(d[i]) < 1e-12) { if (Math.abs(o[i] - mid[i]) > half[i]) hit = false; continue; }
      const x = (mid[i] - half[i] - o[i]) / d[i], y = (mid[i] + half[i] - o[i]) / d[i];
      t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y));
    }
    if (!hit || !(t1 > t0)) continue;
    const page = (t) => [map.x + (o[0] + d[0] * t - map.ext.cx) * map.k, map.y - (o[1] + d[1] * t - map.ext.cy) * map.k];
    let p = page(t0), q = page(t1);
    if (p[0] > q[0] + 1e-9 || (Math.abs(p[0] - q[0]) <= 1e-9 && p[1] < q[1])) [p, q] = [q, p];
    // the arrows point the way the section looks: at what is kept, against n
    out.push({ id, code: sectionCode(s.name), a: p, b: q, look: [-a / l, b / l], place: sectionPlace(model, sheets, id) });
  }
  return out;
}
export function markSvg(mark, style, sheetNo) {
  const r = bubbleR(style), l = Math.hypot(mark.b[0] - mark.a[0], mark.b[1] - mark.a[1]) || 1;
  const u = [(mark.b[0] - mark.a[0]) / l, (mark.b[1] - mark.a[1]) / l];
  let out = '<line x1="' + f(mark.a[0]) + '" y1="' + f(mark.a[1]) + '" x2="' + f(mark.b[0]) + '" y2="' + f(mark.b[1]) + '" stroke="#000" stroke-width="0.35" stroke-dasharray="8 2 1.5 2"/>';
  for (const [end, dir] of [[mark.a, -1], [mark.b, 1]]) {
    const c = add(end, u, dir * r), n = [-mark.look[1], mark.look[0]];
    out += poly([add(c, mark.look, r * 1.7), add(add(c, n, r), mark.look, 0), add(add(c, n, -r), mark.look, 0)]) + bubble(c, r, mark.code, sheetNo, style.text);
  }
  return '<g data-section="' + mark.id + '">' + out + '</g>';
}

/** How far down the page the view's section marks and chains reach (mm), so the caption can go below them; 0 = no further than the view. */
export function notesLow(model, sheets, sheet, view, style) {
  const map = viewMap(model, sheets, sheet, view);
  if (!map) return 0;
  let low = 0;
  if (!view.detail && view.marks !== false) for (const m of sectionMarks(model, sheets, map)) low = Math.max(low, Math.max(m.a[1], m.b[1]) + 2 * bubbleR(style));
  for (const n of sheet.notes || []) if (n.view === view.id && n.kind === 'chain') { const g = chainGeometry(model, map, n); for (const q of g.on) low = Math.max(low, q[1] + style.text); }
  return low;
}

/**
 * Everything that is drawn over one view, as SVG in page millimeters. opts: { style, fmt(meters) → text, numberOf(sheet) → text,
 * none (the text for a section that is on no sheet) }
 */
export function notesSvg(model, sheets, sheet, view, { style, fmt, numberOf, none = '-' }) {
  const map = viewMap(model, sheets, sheet, view);
  if (!map) return '';
  let out = '';
  if (!view.detail && view.marks !== false) for (const m of sectionMarks(model, sheets, map)) out += markSvg(m, style, m.place ? numberOf(m.place.sheet) : none);
  const calls = callouts(sheets);
  for (const n of sheet.notes || []) {
    if (n.view !== view.id) continue;
    if (n.kind === 'chain') out += chainSvg(model, map, n, style, fmt);
    else if (n.kind === 'note') out += noteSvg(model, map, n, style);
    else out += calloutSvg(model, map, n, style, calls.find((c) => c.sheet.id === sheet.id && c.note.id === n.id)?.n ?? '', numberOf(sheet));
  }
  return out;
}
