/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-pdf.js (0.16): a line drawing of the view (view-svg.js's `drawing`) as a one-page vector PDF. The page is the drawing's page
 * in millimetres, so a parallel view at 1:N measures true at 100 % print size. DOM-free; our own writer, no library.
 *
 *   drawingPdf(drawing, { caption }) → Uint8Array
 */
import { dashOf } from './view-pens.js';

const PT = 72 / 25.4;
const f = (v) => String(Math.round(v * 1000) / 1000 || 0);
const rgb = (hex) => [1, 3, 5].map((k) => f(parseInt(hex.slice(k, k + 2), 16) / 255)).join(' ');

export function drawingPdf(dw, { caption = '' } = {}) {
  const W = dw.width * PT, H = dw.height * PT;
  const X = (x) => f(x * PT), Y = (y) => f(H - y * PT);
  const out = ['1 J 1 j'];
  const loops = (ls) => { for (const lp of ls) { lp.forEach((p, i) => out.push(X(p[0]) + ' ' + Y(p[1]) + (i ? ' l' : ' m'))); out.push('h'); } };
  const fill = (p) => { out.push(rgb(p.color) + ' rg ' + rgb(p.color) + ' RG ' + f(0.05 * PT) + ' w'); loops(p.loops); out.push('B*'); };
  const stroke = (segs) => { for (const s of segs) out.push(X(s[0]) + ' ' + Y(s[1]) + ' m ' + X(s[2]) + ' ' + Y(s[3]) + ' l'); out.push('S'); };
  if (dw.shadows.length) {
    out.push('q /Sh gs 0 0 0 rg');   // i18n-ignore: PDF drawing operators
    for (const g of dw.shadows) { loops(g.loops); out.push('f'); }
    out.push('Q');
  }
  for (const g of dw.faces) for (const p of g.paths) fill(p);
  for (const g of dw.fills) {
    for (const p of g.paths) fill(p);
    if (g.hatch.length) { out.push(rgb(g.hatchColor) + ' RG ' + f(0.13 * PT) + ' w'); stroke(g.hatch); }
  }
  // 0.16 MW.1442: where one layer meets the next, half the cut's weight
  for (const g of dw.fills) if (g.between) { out.push(rgb(g.betweenColor) + ' RG ' + f((dw.pens.cut.w / 2) * PT) + ' w'); stroke(g.between); }
  for (const kind of ['crease', 'outline', 'cut', 'hidden']) {
    const pen = dw.pens[kind], dash = dashOf(pen), groups = dw.lines[kind].filter((g) => g.segs.length);
    if (!groups.length) continue;
    out.push('q ' + rgb(pen.color) + ' RG ' + f(pen.w * PT) + ' w' + (dash ? ' [' + dash.map((d) => f(d * PT)).join(' ') + '] 0 d' + (pen.style === 'dashed' ? ' 0 J' : '') : ''));
    for (const g of groups) stroke(g.segs);
    out.push('Q');
  }
  if (caption) {
    const text = String(caption).replace(/[^\x20-\x7e\xa0-\xff]/g, '?').replace(/[\\()]/g, (c) => '\\' + c);
    out.push('0 0 0 rg BT /F1 8 Tf ' + f(10 * PT) + ' ' + f(3.5 * PT) + ' Td (' + text + ') Tj ET');   // i18n-ignore: PDF drawing operators
  }
  const enc = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
  const content = enc(out.join('\n'));
  const parts = [], offsets = [];
  let size = 0;
  const put = (b) => { parts.push(b); size += b.length; };
  const obj = (n, head, stream = null) => {
    offsets[n] = size;
    put(enc(n + ' 0 obj\n' + head + '\n'));
    if (stream) { put(enc('stream\n')); put(stream); put(enc('\nendstream\n')); }
    put(enc('endobj\n'));
  };
  put(enc('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(W) + ' ' + f(H) + '] /Resources << /Font << /F1 4 0 R >> /ExtGState << /Sh << /ca ' + f(dw.shadowOpacity) + ' >> >> >> /Contents 5 0 R >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(5, '<< /Length ' + content.length + ' >>', content);
  const xref = size;
  let x = 'xref\n0 6\n0000000000 65535 f \n';
  for (let n = 1; n <= 5; n++) x += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
  put(enc(x + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n'));
  const bytes = new Uint8Array(size);
  let o = 0;
  for (const p of parts) { bytes.set(p, o); o += p.length; }
  return bytes;
}
