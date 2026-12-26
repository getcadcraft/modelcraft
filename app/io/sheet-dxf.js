/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: DXF group codes and names; nothing here is read on screen. */
/**
 * sheet-dxf.js: one sheet as DXF R12 at full paper size in millimeters, a layer for each kind of line (outline, crease, hidden,
 * cut, fill, dimensions, text, title block), and for what is drawn on the page a layer for each pen width (PEN_025) and one for
 * tables; a drawn arc is an ARC. Text stays text. A picture of a shaded view cannot go into this format: its frame is
 * drawn instead. White areas (paper) are left out so they cover nothing in a drafting program. DOM-free.
 *
 *   sheetDxf(page) → string          page = sheetItems() of the sheet
 */
import { earcut } from '../earcut.js';
import { insideLoop } from './view-cut.js';
import { LAYERS } from './sheet-export.js';

const df = (x) => String(+x.toFixed(6) || 0);
const BASIC = [[255, 0, 0], [255, 255, 0], [0, 255, 0], [0, 255, 255], [0, 0, 255], [255, 0, 255], [0, 0, 0], [128, 128, 128], [192, 192, 192]];
function aci(hex) {
  const c = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  let best = 7, d = Infinity;
  BASIC.forEach((b, i) => { const e = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2 + (b[2] - c[2]) ** 2; if (e < d) { d = e; best = i + 1; } });
  return best;
}
const paper = (hex) => !hex || [1, 3, 5].every((k) => parseInt(hex.slice(k, k + 2), 16) >= 250);
/** A DXF ARC turns counterclockwise with y up, the page's angles the other way. → [start, end] in degrees. */
export function dxfAngles({ a0, sweep }) {
  const deg = (r) => (((Math.round(((r * 180) / Math.PI) * 1e6) / 1e6) % 360) + 360) % 360;
  return sweep > 0 ? [deg(-(a0 + sweep)), deg(-a0)] : [deg(-a0), deg(-(a0 + sweep))];
}
/** DXF text: what is not ASCII goes as \U+XXXX; a % pair would be read as a code. */
export const dxfText = (s) => String(s).replace(/%%/g, '% %').replace(/[\u0000-\u001f]/g, ' ').replace(/[^\x20-\x7e]/gu, (c) => (c.codePointAt(0) > 0xffff ? '?' : '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')));

/** The part of the segment a..b inside the box, or null. */
export function clipSegment(a, b, box) {
  if (!box) return [a, b];
  const d = [b[0] - a[0], b[1] - a[1]];
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 2; i++) {
    const lo = box[i], hi = box[i] + box[i + 2];
    if (Math.abs(d[i]) < 1e-12) { if (a[i] < lo - 1e-9 || a[i] > hi + 1e-9) return null; continue; }
    const x = (lo - a[i]) / d[i], y = (hi - a[i]) / d[i];
    t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y));
  }
  if (t1 - t0 <= 1e-12) return null;
  const p = (t) => [a[0] + d[0] * t, a[1] + d[1] * t];
  return [t0 === 0 ? a : p(t0), t1 === 1 ? b : p(t1)];
}
/** A loop cut down to the box. */
function clipLoop(loop, box) {
  if (!box) return loop;
  let out = loop;
  for (const [i, limit, keepAbove] of [[0, box[0], true], [0, box[0] + box[2], false], [1, box[1], true], [1, box[1] + box[3], false]]) {
    const inside = (p) => (keepAbove ? p[i] >= limit : p[i] <= limit), next = [];
    for (let k = 0; k < out.length; k++) {
      const a = out[k], b = out[(k + 1) % out.length], ia = inside(a), ib = inside(b);
      if (ia) next.push(a);
      if (ia !== ib) { const t = (limit - a[i]) / (b[i] - a[i]); next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    out = next;
    if (out.length < 3) return null;
  }
  return out;
}
/** The path's runs: [{ pts, closed }]; curves as straight pieces. */
function runs(cmds) {
  const out = [];
  let cur = null;
  for (const c of cmds) {
    if (c[0] === 'M') out.push(cur = { pts: [[c[1], c[2]]], closed: false });
    else if (c[0] === 'L') cur?.pts.push([c[1], c[2]]);
    else if (c[0] === 'C' && cur) {
      const a = cur.pts[cur.pts.length - 1];
      for (let i = 1; i <= 8; i++) {
        const t = i / 8, u = 1 - t;
        cur.pts.push([0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * c[1 + k] + 3 * u * t * t * c[3 + k] + t * t * t * c[5 + k]));
      }
    } else if (c[0] === 'Z' && cur) cur.closed = true;
  }
  return out;
}
const area = (l) => { let s = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

export function sheetDxf(page) {
  const H = page.h, L = [];
  const w = (c, v) => { L.push(String(c), String(v)); };
  const pt = (n, p) => { w(10 + n, df(p[0])); w(20 + n, df(H - p[1])); w(30 + n, 0); };
  w(0, 'SECTION'); w(2, 'HEADER'); w(9, '$ACADVER'); w(1, 'AC1009'); w(9, '$INSUNITS'); w(70, 4); w(9, '$MEASUREMENT'); w(70, 1);
  w(9, '$EXTMIN'); pt(0, [0, H]); w(9, '$EXTMAX'); pt(0, [page.w, 0]); w(9, '$LTSCALE'); w(40, 2); w(0, 'ENDSEC');
  w(0, 'SECTION'); w(2, 'TABLES');
  w(0, 'TABLE'); w(2, 'LTYPE'); w(70, 2);
  for (const [name, desc, dash] of [['CONTINUOUS', 'Solid line', []], ['DASHED', 'Dashed __ __ __', [1.5, -1]]]) {
    w(0, 'LTYPE'); w(2, name); w(70, 0); w(3, desc); w(72, 65); w(73, dash.length); w(40, df(dash.reduce((a, d) => a + Math.abs(d), 0)));
    for (const d of dash) w(49, df(d));
  }
  w(0, 'ENDTAB');
  const layers = [...LAYERS, ...[...new Set(page.items.map((i) => i.layer))].filter((l) => !LAYERS.includes(l)).sort()];
  w(0, 'TABLE'); w(2, 'LAYER'); w(70, layers.length);
  for (const name of layers) {
    const first = page.items.find((i) => i.layer === name && (i.stroke || (i.kind === 'path' && !paper(i.fill))));
    w(0, 'LAYER'); w(2, name); w(70, 0); w(62, first ? aci(first.stroke || first.fill) : 7); w(6, name === 'HIDDEN' ? 'DASHED' : 'CONTINUOUS');
    if (first?.width) w(370, Math.round(first.width * 100));
  }
  w(0, 'ENDTAB');
  w(0, 'TABLE'); w(2, 'STYLE'); w(70, 1); w(0, 'STYLE'); w(2, 'STANDARD'); w(70, 0); w(40, 0); w(41, 1); w(50, 0); w(71, 0); w(42, 2.5); w(3, 'txt'); w(4, ''); w(0, 'ENDTAB');
  w(0, 'ENDSEC');
  w(0, 'SECTION'); w(2, 'ENTITIES');
  const head = (type, layer) => { w(0, type); w(8, layer); };
  const line = (layer, a, b, dashed, color, clip) => {
    const s = clipSegment(a, b, clip);
    if (!s) return;
    head('LINE', layer);
    if (dashed) w(6, 'DASHED');
    if (color) w(62, color);
    pt(0, s[0]); pt(1, s[1]);
  };
  const solid = (layer, a, b, c, color) => { head('SOLID', layer); w(62, color); [a, b, c, c].forEach((p, i) => pt(i, p)); };

  for (const it of page.items) {
    if (it.kind === 'text') {
      const c = it.clip;
      if (c && (it.x < c[0] || it.x > c[0] + c[2] || it.y < c[1] || it.y > c[1] + c[3])) continue;
      const height = it.size * 0.718, natural = it.text.length * it.size * 0.55;   // cap height of the page's font
      const justify = it.anchor === 'middle' ? 1 : it.anchor === 'end' ? 2 : 0;
      head('TEXT', it.layer); pt(0, [it.x, it.y]); w(40, df(height)); w(1, dxfText(it.text));
      if (Math.abs(it.angle) > 1e-6) w(50, df(-it.angle));
      if (it.fit && natural > it.fit) w(41, df(it.fit / natural));
      if (justify) { w(72, justify); pt(1, [it.x, it.y]); }
      continue;
    }
    if (it.kind === 'image') {
      const p = [[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h]];
      for (let i = 0; i < 4; i++) line(it.layer, p[i], p[(i + 1) % 4], false, 0, it.clip);
      continue;
    }
    const all = runs(it.cmds);
    if (it.fill && !paper(it.fill)) {
      // the loops of one path, holes put back with the loop round them
      const layer = it.layer === 'OUTLINE' ? 'FILL' : it.layer;
      let loops = all.map((r) => clipLoop(r.pts, it.clip)).filter((l) => l && l.length >= 3).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
      while (loops.length) {
        const outer = loops.shift();
        const holes = loops.filter((h) => insideLoop(outer, [(h[0][0] + h[1][0] + h[2][0]) / 3, (h[0][1] + h[1][1] + h[2][1]) / 3]));
        loops = loops.filter((l) => !holes.includes(l));
        const pts = [outer, ...holes].flat(), starts = [];
        let n = outer.length;
        for (const h of holes) { starts.push(n); n += h.length; }
        const idx = earcut(pts.flat(), starts);
        for (let i = 0; i + 2 < idx.length; i += 3) solid(layer, pts[idx[i]], pts[idx[i + 1]], pts[idx[i + 2]], aci(it.fill));
      }
    }
    // a face's hairline in its own color only closes seams on screen: not a line of the drawing
    if (!it.stroke || (it.fill && it.stroke === it.fill && it.width <= 0.051)) continue;
    const dashed = !!it.dash;
    if (it.circle && (!it.clip || clipSegment([it.circle.x, it.circle.y], [it.circle.x, it.circle.y + 1e-3], it.clip))) {
      head('CIRCLE', it.layer); if (dashed) w(6, 'DASHED'); pt(0, [it.circle.x, it.circle.y]); w(40, df(it.circle.r));
      continue;
    }
    if (it.arc) {
      const [from, to] = dxfAngles(it.arc);
      head('ARC', it.layer); if (dashed) w(6, 'DASHED'); pt(0, [it.arc.x, it.arc.y]); w(40, df(it.arc.r)); w(50, df(from)); w(51, df(to));
      continue;
    }
    for (const r of all) {
      for (let i = 0; i + 1 < r.pts.length; i++) line(it.layer, r.pts[i], r.pts[i + 1], dashed, 0, it.clip);
      if (r.closed && r.pts.length > 2) line(it.layer, r.pts[r.pts.length - 1], r.pts[0], dashed, 0, it.clip);
    }
  }
  w(0, 'ENDSEC'); w(0, 'EOF');
  return L.join('\r\n') + '\r\n';
}
