/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: SVG element and attribute names and DXF layer names; nothing here is read on screen. */
/**
 * sheet-export.js: the page of a sheet (the SVG sheet-model.js makes) as a flat list of shapes, texts and pictures in page
 * millimeters (y down), each with the layer it belongs to. The PDF and DXF writers read this list, so they show what the page
 * shows. It reads only our own SVG: g, svg (with viewBox), rect, line, circle, polygon, polyline, path (M L Z), text, image.
 * DOM-free. A drawn arc carries its circle (data-arc) and becomes cubic pieces of 45 degrees or less, which a PDF draws.
 *
 *   sheetItems(svg) → { w, h, items }
 *     path  { kind, cmds: [['M',x,y] | ['L',x,y] | ['C',x1,y1,x2,y2,x,y] | ['Z']], circle?: {x,y,r}, arc?: {x,y,r,a0,sweep}, fill, stroke, width, dash, cap, opacity, layer, clip }
 *     text  { kind, x, y, size, anchor, angle (degrees, clockwise), fit (mm or null), text, fill, layer, clip }
 *     image { kind, x, y, w, h, href, layer, clip }           clip = [x, y, w, h] | null
 *   pickSheets('1, 3-4', count) → [0, 2, 3] | null (not a list of sheets)
 */
export const LAYERS = ['OUTLINE', 'CREASE', 'HIDDEN', 'CUT', 'FILL', 'DIMENSIONS', 'TEXT', 'TITLEBLOCK'];
const VIEW_LAYER = { edges: 'CREASE', outline: 'OUTLINE', cut: 'CUT', hidden: 'HIDDEN', fill: 'FILL', faces: 'FILL', 'shadows-ground': 'FILL' };
/** The layer of a line or arc drawn on the page: one for each pen width, PEN_025 = 0.25 mm. */
export const penLayer = (mm) => 'PEN_' + String(Math.round(Number(mm) * 100) || 25).padStart(3, '0');

export function pickSheets(words, count) {
  const out = new Set();
  for (const part of String(words).split(/[,;]/)) {
    if (!part.trim()) continue;
    const m = /^\s*(\d{1,4})\s*(?:[-–]\s*(\d{1,4}))?\s*$/.exec(part);
    if (!m) return null;
    const a = Number(m[1]), b = m[2] === undefined ? a : Number(m[2]);
    if (a < 1 || b < a || b > count) return null;
    for (let i = a; i <= b; i++) out.add(i - 1);
  }
  return out.size ? [...out].sort((a, b) => a - b) : null;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (s) => s.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (all, e) => (e[0] === '#' ? String.fromCodePoint(Number(e[1] === 'x' ? '0x' + e.slice(2) : e.slice(1))) : ENT[e] ?? all));

/** Our SVG as a tree { tag, attr, kids, text }. */
function parse(svg) {
  const root = { tag: '', attr: {}, kids: [], text: '' }, stack = [root];
  const re = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<(\/?)([A-Za-z][\w:-]*)((?:\s+[^\s=<>/]+\s*=\s*"[^"]*")*)\s*(\/?)>|([^<]+)/g;
  for (let m; (m = re.exec(svg));) {
    const top = stack[stack.length - 1];
    if (m[5] !== undefined) { top.text += unescape(m[5]); continue; }
    if (!m[2]) continue;
    if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
    const node = { tag: m[2], attr: {}, kids: [], text: '' };
    for (const a of m[3].matchAll(/([^\s=]+)\s*=\s*"([^"]*)"/g)) node.attr[a[1]] = a[1] === 'href' ? a[2] : unescape(a[2]);
    top.kids.push(node);
    if (!m[4]) stack.push(node);
  }
  return root;
}

// affine [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const scaleOf = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
const nums = (s) => (String(s ?? '').match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) || []).map(Number);
const num = (s, d = 0) => { const n = parseFloat(s); return Number.isFinite(n) ? n : d; };

function transform(m, words) {
  for (const t of String(words || '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const v = nums(t[2]);
    if (t[1] === 'translate') m = mul(m, [1, 0, 0, 1, v[0], v[1] || 0]);
    else if (t[1] === 'scale') m = mul(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
    else if (t[1] === 'matrix') m = mul(m, v);
    else if (t[1] === 'rotate') {
      const r = (v[0] * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), cx = v[1] || 0, cy = v[2] || 0;
      m = mul(mul(mul(m, [1, 0, 0, 1, cx, cy]), [c, s, -s, c, 0, 0]), [1, 0, 0, 1, -cx, -cy]);
    }
  }
  return m;
}

/** A color as #rrggbb, or null for none. */
function color(c) {
  if (!c || c === 'none' || c === 'transparent') return null;
  if (/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(c)) return ('#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]).toLowerCase();
  const rgb = /^rgb\(([^)]*)\)$/.exec(c);
  if (rgb) return '#' + nums(rgb[1]).slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  return '#000000';
}

const PASS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'fill-opacity', 'font-size', 'text-anchor'];
const KAPPA = 0.5522847498307936;

export function sheetItems(svg) {
  const top = parse(svg).kids.find((k) => k.tag === 'svg');
  if (!top) return { w: 0, h: 0, items: [] };
  const box = nums(top.attr.viewBox), w = box[2], h = box[3], items = [];

  const walk = (node, m, style, layer, clip) => {
    const a = node.attr, tag = node.tag;
    if (tag === 'title' || tag === 'defs' || a['data-hit'] !== undefined || a['data-paper'] !== undefined) return;
    const st = { ...style };
    for (const k of PASS) if (a[k] !== undefined) st[k] = a[k];
    if (a['data-block'] !== undefined) layer = 'TITLEBLOCK';
    else if (a['data-view'] !== undefined) layer = 'OUTLINE';
    else if (a['data-layer'] !== undefined) layer = VIEW_LAYER[a['data-layer']] || layer;
    else if (a['data-caption'] !== undefined) layer = 'TEXT';
    else if (a['data-note'] !== undefined) layer = a['data-kind'] === 'note' ? 'NOTE' : 'DIMENSIONS';
    else if (a['data-section'] !== undefined) layer = 'DIMENSIONS';
    else if (a['data-draw'] !== undefined) layer = a['data-kind'] === 'table' ? 'TABLE' : penLayer(a['data-pen']);
    m = transform(m, a.transform);
    const on = (words) => (layer === 'NOTE' ? (words ? 'TEXT' : 'DIMENSIONS') : layer);

    if (tag === 'svg') {
      const x = num(a.x), y = num(a.y), bw = num(a.width, w), bh = num(a.height, h), vb = nums(a.viewBox);
      if (a.overflow === 'hidden') {
        const [x0, y0] = at(m, x, y), [x1, y1] = at(m, x + bw, y + bh);
        clip = [x0, y0, x1 - x0, y1 - y0];
      }
      if (vb.length === 4) {
        const k = Math.min(bw / vb[2], bh / vb[3]);
        m = mul(m, [k, 0, 0, k, x + (bw - vb[2] * k) / 2 - vb[0] * k, y + (bh - vb[3] * k) / 2 - vb[1] * k]);
      } else m = mul(m, [1, 0, 0, 1, x, y]);
    }

    if (tag === 'image') {
      const x = num(a.x), y = num(a.y), [x0, y0] = at(m, x, y), [x1, y1] = at(m, x + num(a.width), y + num(a.height));
      // preserveAspectRatio="none": the picture fills its box, but the nested svg around it keeps one scale for both ways
      items.push({ kind: 'image', x: x0, y: y0, w: x1 - x0, h: y1 - y0, href: a.href || a['xlink:href'] || '', layer: on(false), clip });
      return;
    }
    if (tag === 'text') {
      const x = num(a.x), y = num(a.y), [px, py] = at(m, x, y), k = scaleOf(m);
      const words = node.text + node.kids.map((c) => c.text).join('');
      if (words.trim()) {
        items.push({
          kind: 'text', x: px, y: py, size: num(st['font-size'], 3) * k, anchor: st['text-anchor'] || 'start',
          angle: (Math.atan2(m[1], m[0]) * 180) / Math.PI, fit: a.textLength ? num(a.textLength) * k : null, text: words,
          fill: color(st.fill ?? '#000000') || '#000000', layer: on(true), clip,
        });
      }
      return;
    }

    let cmds = null, circle = null, arc = null, open = false;
    const P = (x, y) => at(m, x, y);
    const run = (pts, close) => [...pts.map((p, i) => [i ? 'L' : 'M', ...P(p[0], p[1])]), ...(close ? [['Z']] : [])];
    if (tag === 'rect') {
      const x = num(a.x), y = num(a.y), rw = num(a.width), rh = num(a.height);
      if (rw > 0 && rh > 0) cmds = run([[x, y], [x + rw, y], [x + rw, y + rh], [x, y + rh]], true);
    } else if (tag === 'line') { cmds = run([[num(a.x1), num(a.y1)], [num(a.x2), num(a.y2)]], false); open = true; }
    else if (tag === 'polygon' || tag === 'polyline') {
      const v = nums(a.points), pts = [];
      for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]);
      if (pts.length > 1) cmds = run(pts, tag === 'polygon');
    } else if (tag === 'path' && a['data-arc'] !== undefined) {
      const [cx, cy, r, a0, sweep] = nums(a['data-arc']);
      // the written sweep is rounded, so a whole number of eighths is not taken as one piece more
      const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 4) - 1e-6)), step = sweep / n, k = (4 / 3) * Math.tan(step / 4) * r;
      const on = (t) => [cx + r * Math.cos(t), cy + r * Math.sin(t)], go = (t) => [-k * Math.sin(t), k * Math.cos(t)];
      cmds = [['M', ...P(...on(a0))]];
      for (let i = 0; i < n; i++) {
        const t0 = a0 + step * i, t1 = t0 + step, p0 = on(t0), p1 = on(t1), d0 = go(t0), d1 = go(t1);
        cmds.push(['C', ...P(p0[0] + d0[0], p0[1] + d0[1]), ...P(p1[0] - d1[0], p1[1] - d1[1]), ...P(...p1)]);
      }
      const [x, y] = P(cx, cy);
      arc = { x, y, r: r * scaleOf(m), a0, sweep };
      open = true;
    } else if (tag === 'path') {
      cmds = [];
      for (const s of String(a.d || '').matchAll(/([MLZ])([^MLZ]*)/g)) {
        if (s[1] === 'Z') { cmds.push(['Z']); continue; }
        const v = nums(s[2]);
        for (let i = 0; i + 1 < v.length; i += 2) cmds.push([s[1] === 'M' && !i ? 'M' : 'L', ...P(v[i], v[i + 1])]);
      }
    } else if (tag === 'circle') {
      const x = num(a.cx), y = num(a.cy), r = num(a.r), k = r * KAPPA;
      if (r > 0) {
        const c = (x1, y1, x2, y2, x3, y3) => ['C', ...P(x + x1, y + y1), ...P(x + x2, y + y2), ...P(x + x3, y + y3)];
        cmds = [['M', ...P(x + r, y)], c(r, k, k, r, 0, r), c(-k, r, -r, k, -r, 0), c(-r, -k, -k, -r, 0, -r), c(k, -r, r, -k, r, 0), ['Z']];
        const [cx, cy] = P(x, y);
        circle = { x: cx, y: cy, r: r * scaleOf(m) };
      }
    } else {
      for (const k of node.kids) walk(k, m, st, layer, clip);
      return;
    }
    if (!cmds || !cmds.length) return;
    const k = scaleOf(m), fill = open ? null : color(st.fill ?? '#000000'), stroke = color(st.stroke);
    if (!fill && !stroke) return;
    const dash = st['stroke-dasharray'] && st['stroke-dasharray'] !== 'none' ? nums(st['stroke-dasharray']).map((v) => v * k) : null;
    items.push({
      kind: 'path', cmds, ...(circle ? { circle } : {}), ...(arc ? { arc } : {}), fill, stroke, width: stroke ? num(st['stroke-width'], 1) * k : 0,
      dash: dash && dash.length ? dash : null, cap: st['stroke-linecap'] || 'butt', opacity: num(st['fill-opacity'], 1), layer: on(false), clip,
    });
  };
  for (const k of top.kids) walk(k, [1, 0, 0, 1, 0, 0], {}, 'TITLEBLOCK', null);
  return { w, h, items };
}
