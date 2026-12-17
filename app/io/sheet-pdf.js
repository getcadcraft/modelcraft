/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: PDF operators and object names; nothing here is read on screen. */
/**
 * sheet-pdf.js: sheets as one vector PDF, a page for each at its true size. Lines stay lines with their pen widths, text is
 * text in an embedded font (selectable and searchable), pictures of shaded views are images. DOM-free; our own writer.
 *
 *   await sheetsPdf(pages, { font, image, deflate, title }) → { bytes, missing }
 *     pages    [sheetItems() of each sheet]
 *     font     readTtf() of the font to embed
 *     image    async (href) → { w, h, rgb: Uint8Array (w*h*3) } | null
 *     deflate  async (bytes) → zlib-wrapped bytes (optional)
 */
import { FontUse, fontObjects } from '../report/pdf-font.js';

const PT = 72 / 25.4;
const f = (v) => String(Math.round(v * 1000) / 1000 || 0);
const rgb = (hex) => [1, 3, 5].map((k) => f(parseInt(hex.slice(k, k + 2), 16) / 255)).join(' ');
const enc = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);

export async function sheetsPdf(pages, { font, image = async () => null, deflate = null, title = '' } = {}) {
  const use = new FontUse(font), images = new Map(), alphas = new Map();
  let missing = 0;
  for (const p of pages) {
    for (const it of p.items) if (it.kind === 'image' && !images.has(it.href)) images.set(it.href, { name: 'I' + images.size, data: await image(it.href) });
  }
  const contents = pages.map((page) => {
    const H = page.h, X = (x) => f(x * PT), Y = (y) => f((H - y) * PT), out = ['1 j'];
    let clip = null;
    const clipTo = (c) => {
      const key = c ? c.map(f).join(' ') : null;
      if (key === clip) return;
      if (clip !== null) out.push('Q');
      if (key !== null) out.push('q ' + X(c[0]) + ' ' + Y(c[1] + c[3]) + ' ' + f(c[2] * PT) + ' ' + f(c[3] * PT) + ' re W n');
      clip = key;
    };
    let state = '';
    for (const it of page.items) {
      const before = clip;
      clipTo(it.clip);
      if (clip !== before) state = '';
      if (it.kind === 'image') {
        const im = images.get(it.href);
        if (im.data) out.push('q ' + f(it.w * PT) + ' 0 0 ' + f(it.h * PT) + ' ' + X(it.x) + ' ' + Y(it.y + it.h) + ' cm /' + im.name + ' Do Q');
        continue;
      }
      if (it.kind === 'text') {
        const t = use.encode(it.text);
        missing += t.missing;
        const size = it.size, natural = (t.width / 1000) * size;
        const tz = it.fit && natural > 0 ? it.fit / natural : 1, wide = natural * tz;
        const back = it.anchor === 'middle' ? wide / 2 : it.anchor === 'end' ? wide : 0;
        const r = (it.angle * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
        out.push(rgb(it.fill) + ' rg BT /F1 ' + f(size * PT) + ' Tf ' + f(tz * 100) + ' Tz ' + f(c) + ' ' + f(-s) + ' ' + f(s) + ' ' + f(c) + ' ' + X(it.x - back * c) + ' ' + Y(it.y - back * s) + ' Tm ' + (t.ops || '<' + t.hex + '> Tj') + ' ET');
        state = '';
        continue;
      }
      const pen = (it.stroke ? rgb(it.stroke) + ' RG ' + f(it.width * PT) + ' w [' + (it.dash ? it.dash.map((d) => f(d * PT)).join(' ') : '') + '] 0 d ' + (it.cap === 'round' ? 1 : 0) + ' J ' : '') + (it.fill ? rgb(it.fill) + ' rg' : '');
      if (pen !== state) { out.push(pen); state = pen; }
      const through = it.fill && it.opacity < 1;
      if (through) {
        const a = f(it.opacity);
        if (!alphas.has(a)) alphas.set(a, 'A' + alphas.size);
        out.push('q /' + alphas.get(a) + ' gs');
      }
      for (const c of it.cmds) {
        if (c[0] === 'M') out.push(X(c[1]) + ' ' + Y(c[2]) + ' m');
        else if (c[0] === 'L') out.push(X(c[1]) + ' ' + Y(c[2]) + ' l');
        else if (c[0] === 'C') out.push(X(c[1]) + ' ' + Y(c[2]) + ' ' + X(c[3]) + ' ' + Y(c[4]) + ' ' + X(c[5]) + ' ' + Y(c[6]) + ' c');
        else out.push('h');
      }
      out.push(it.fill && it.stroke ? 'B*' : it.fill ? 'f*' : 'S');
      if (through) out.push('Q');
    }
    clipTo(null);
    return enc(out.join('\n'));
  });

  // objects: 1 catalog, 2 pages, 3 resources, 4 info, 5..9 the font, then pictures, then two for each page
  const objects = new Map();
  let next = 5;
  const fonts = await fontObjects(use, next, deflate);
  for (const o of fonts.objects) objects.set(o.n, Array.isArray(o.parts) ? o.parts : [o.parts]);
  next += fonts.objects.length;
  const stream = async (dict, bytes) => {
    const data = deflate ? await deflate(bytes) : bytes;
    return ['<< ' + dict + '/Length ' + data.length + (deflate ? ' /Filter /FlateDecode' : '') + ' >>\nstream\n', data, '\nendstream'];
  };
  const xobjects = [];
  for (const im of images.values()) {
    if (!im.data) continue;
    objects.set(next, await stream('/Type /XObject /Subtype /Image /Width ' + im.data.w + ' /Height ' + im.data.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 ', im.data.rgb));
    xobjects.push('/' + im.name + ' ' + next++ + ' 0 R');
  }
  const kids = [];
  for (let i = 0; i < pages.length; i++) {
    const page = next++, body = next++;
    kids.push(page + ' 0 R');
    objects.set(page, ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(pages[i].w * PT) + ' ' + f(pages[i].h * PT) + '] /Resources 3 0 R /Contents ' + body + ' 0 R >>']);
    objects.set(body, await stream('', contents[i]));
  }
  objects.set(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
  objects.set(2, ['<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>']);
  objects.set(3, ['<< /Font << /F1 5 0 R >>' + (xobjects.length ? ' /XObject << ' + xobjects.join(' ') + ' >>' : '')
    + (alphas.size ? ' /ExtGState << ' + [...alphas].map(([a, n]) => '/' + n + ' << /ca ' + a + ' >>').join(' ') + ' >>' : '') + ' >>']);
  const hex = [...title].map((c) => c.codePointAt(0)).filter((c) => c < 0x10000).map((c) => c.toString(16).padStart(4, '0')).join('');
  objects.set(4, ['<< /Title <FEFF' + hex + '> >>']);

  const parts = [], offsets = [];
  let size = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc(x) : x; parts.push(b); size += b.length; };
  put('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n');
  for (let n = 1; n < next; n++) {
    offsets[n] = size;
    put(n + ' 0 obj\n');
    for (const part of objects.get(n)) put(part);
    put('\nendobj\n');
  }
  const xref = size;
  put('xref\n0 ' + next + '\n0000000000 65535 f \n');
  for (let n = 1; n < next; n++) put(String(offsets[n]).padStart(10, '0') + ' 00000 n \n');
  put('trailer\n<< /Size ' + next + ' /Root 1 0 R /Info 4 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  const bytes = new Uint8Array(size);
  let o = 0;
  for (const p of parts) { bytes.set(p, o); o += p.length; }
  return { bytes, missing };
}
