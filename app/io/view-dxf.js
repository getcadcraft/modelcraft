/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-dxf.js (0.16): a line drawing of the view (view-svg.js's `drawing`) as DXF R12 with a layer and a linetype per kind:
 * OUTLINE, CREASE, HIDDEN, CUT (lines) and FILL (solid triangles and hatch lines). A parallel view is written at full size (the
 * page millimetres times the scale) in the model's unit; a perspective view in page size. DOM-free.
 *
 *   drawingDxf(drawing, { units: 'm'|'mm'|'cm'|'in'|'ft-in' }) → string
 */
import { earcut } from '../earcut.js';
import { insideLoop } from './view-cut.js';

const UNITS = { 'ft-in': [1 / 25.4, 1, 0], in: [1 / 25.4, 1, 0], mm: [1, 4, 1], cm: [0.1, 5, 1], m: [0.001, 6, 1] };   // per millimetre, $INSUNITS, $MEASUREMENT
const df = (x) => String(+x.toFixed(9) || 0);
const BASIC = [[255, 0, 0], [255, 255, 0], [0, 255, 0], [0, 255, 255], [0, 0, 255], [255, 0, 255], [0, 0, 0], [128, 128, 128], [192, 192, 192]];
function aci(hex) {
  const c = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  let best = 7, d = Infinity;
  BASIC.forEach((b, i) => { const e = (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2 + (b[2] - c[2]) ** 2; if (e < d) { d = e; best = i + 1; } });
  return best;
}
const LINETYPES = { solid: ['CONTINUOUS', 'Solid line', []], dashed: ['DASHED', 'Dashed __ __ __', [1.5, -1]], dotted: ['DOTTED', 'Dotted . . . .', [0.2, -0.8]] };   // i18n-ignore: written into the file

export function drawingDxf(dw, { units = 'm' } = {}) {
  const [perMm, insunits, metric] = UNITS[units] || UNITS.m;
  const k = perMm * (dw.scale || 1), H = dw.height;
  const X = (x) => df(x * k), Y = (y) => df((H - y) * k);
  const L = [];
  const w = (c, v) => { L.push(String(c), String(v)); };
  const layers = [['OUTLINE', 'outline'], ['CREASE', 'crease'], ['HIDDEN', 'hidden'], ['CUT', 'cut'], ['FILL', 'fill']];
  w(0, 'SECTION'); w(2, 'HEADER'); w(9, '$ACADVER'); w(1, 'AC1009'); w(9, '$INSUNITS'); w(70, insunits); w(9, '$MEASUREMENT'); w(70, metric);
  w(9, '$LTSCALE'); w(40, df((dw.scale || 1) * perMm * 2)); w(0, 'ENDSEC');
  w(0, 'SECTION'); w(2, 'TABLES');
  w(0, 'TABLE'); w(2, 'LTYPE'); w(70, 3);
  for (const [name, desc, dash] of Object.values(LINETYPES)) {
    w(0, 'LTYPE'); w(2, name); w(70, 0); w(3, desc); w(72, 65); w(73, dash.length); w(40, df(dash.reduce((a, d) => a + Math.abs(d), 0)));
    for (const d of dash) w(49, df(d));
  }
  w(0, 'ENDTAB');
  // 0.16 MW.1442: a layer for each material of a band (R12 names: capitals, digits, _ - $)
  const bandLayer = (name) => (String(name).toUpperCase().replace(/[^A-Z0-9$-]+/g, '_').replace(/^_+|_+$/g, '') || 'LAYER').slice(0, 31);
  const bands = [...new Set(dw.fills.filter((g) => g.layer !== undefined).map((g) => bandLayer(g.layer)))].filter((n) => !layers.some(([l]) => l === n));
  w(0, 'TABLE'); w(2, 'LAYER'); w(70, layers.length + bands.length);
  for (const [name, kind] of layers) {
    const pen = dw.pens[kind];
    w(0, 'LAYER'); w(2, name); w(70, 0); w(62, aci(pen.color)); w(6, LINETYPES[pen.style || 'solid'][0]);
    if (pen.w) w(370, Math.round(pen.w * 100));
  }
  for (const name of bands) { w(0, 'LAYER'); w(2, name); w(70, 0); w(62, aci(dw.pens.fill.color)); w(6, LINETYPES.solid[0]); }
  w(0, 'ENDTAB'); w(0, 'ENDSEC');
  w(0, 'SECTION'); w(2, 'ENTITIES');
  const line = (layer, s, color) => { w(0, 'LINE'); w(8, layer); if (color) w(62, color); w(10, X(s[0])); w(20, Y(s[1])); w(30, 0); w(11, X(s[2])); w(21, Y(s[3])); w(31, 0); };
  let fillLayer = 'FILL';
  const solid = (a, b, c, color) => {
    w(0, 'SOLID'); w(8, fillLayer); w(62, color);
    [a, b, c, c].forEach((p, i) => { w(10 + i, X(p[0])); w(20 + i, Y(p[1])); w(30 + i, 0); });
  };
  for (const g of dw.fills) {
    // the cap outlines of one object, holes put back with the loop round them (a hatched cut keeps its paper clear)
    fillLayer = g.layer !== undefined ? bandLayer(g.layer) : 'FILL';
    if (!g.kind || g.kind === 'solid') {
      for (const p of g.paths) {
        const outer = p.loops.slice().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
        const holes = outer.slice(1).filter((h) => insideLoop(outer[0], mid(h)));
        const pts = [outer[0], ...holes].flat(), at = [];
        let n = outer[0].length;
        for (const h of holes) { at.push(n); n += h.length; }
        const idx = earcut(pts.flat(), at);
        for (let i = 0; i + 2 < idx.length; i += 3) solid(pts[idx[i]], pts[idx[i + 1]], pts[idx[i + 2]], aci(p.color));
        for (const other of outer.slice(1).filter((h) => !holes.includes(h))) { const q = earcut(other.flat()); for (let i = 0; i + 2 < q.length; i += 3) solid(other[q[i]], other[q[i + 1]], other[q[i + 2]], aci(p.color)); }
      }
    }
    for (const s of g.hatch) line(fillLayer, s, aci(g.hatchColor));
    // a band's closed outline on its material's layer, and the lines between the bands with the cut lines
    if (g.layer !== undefined) for (const p of g.paths) for (const lp of p.loops) lp.forEach((a, i) => { const b = lp[(i + 1) % lp.length]; line(fillLayer, [a[0], a[1], b[0], b[1]]); });
    if (g.between) for (const s of g.between) line('CUT', s);
  }
  for (const [name, kind] of layers) if (kind !== 'fill') for (const g of dw.lines[kind]) for (const s of g.segs) line(name, s);
  w(0, 'ENDSEC'); w(0, 'EOF');
  return L.join('\r\n') + '\r\n';
}
function area(lp) { let s = 0; for (let i = 0; i < lp.length; i++) { const a = lp[i], b = lp[(i + 1) % lp.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
/** A point just inside a loop's first edge. */
function mid(lp) {
  const a = lp[0], b = lp[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = area(lp) > 0 ? 1e-4 : -1e-4;
  return [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / l) * s, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / l) * s];
}
