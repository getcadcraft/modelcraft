/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gif-read.js — an animated GIF to composed RGBA frames (MW.1363), written from the published GIF87a / GIF89a format. No DOM.
 *
 *   readGif(bytes, { maxFrames = 240, maxSide = 1024, onFrame }) → { width, height, loop, frames: [{ rgba, delayMs }], notes }
 *     rgba is the whole canvas as it looks while that frame shows (Uint8ClampedArray, width × height × 4).
 *     onFrame(rgba, delayMs, i, n, width, height): when given, each frame is handed over as it is composed and NOT kept (frames[i].rgba is
 *     null), so a long animation never holds all its pictures at once.
 *     width / height are the size of the frames given back (after maxSide); sourceWidth / sourceHeight the file's.
 *     loop: null = plays once, 0 = for ever, n = n more times.  notes: [{ code, ... }] limits that were applied.
 *
 * Errors are thrown as Error with .code: 'not-gif' · 'truncated' · 'too-big' (over 64 megapixels) · 'no-frames' · 'bad-data'.
 * Delays of 0 or 1 hundredths are read as 100 ms, as browsers do. Disposal 2 clears to see-through, 3 restores.
 */

export const MAX_CANVAS = 64e6;

const fail = (code) => { const e = new Error('gif ' + code); e.code = code; throw e; };

/** Walk the blocks without unpacking any picture → { frames: [descriptor], loop, width, height, gct }. */
function scan(b) {
  if (b.length < 6 || b[0] !== 0x47 || b[1] !== 0x49 || b[2] !== 0x46 || b[3] !== 0x38 || (b[4] !== 0x37 && b[4] !== 0x39) || b[5] !== 0x61) fail('not-gif');
  if (b.length < 13) fail('truncated');
  const u16 = (p) => b[p] | (b[p + 1] << 8);
  const width = u16(6), height = u16(8);
  if (!width || !height) fail('bad-data');
  if (width * height > MAX_CANVAS) fail('too-big');
  let at = 13;
  let gct = null;
  if (b[10] & 0x80) { const n = 2 << (b[10] & 7); if (at + 3 * n > b.length) fail('truncated'); gct = b.subarray(at, at + 3 * n); at += 3 * n; }
  const need = (n) => { if (at + n > b.length) fail('truncated'); };
  const skipBlocks = () => { for (;;) { need(1); const n = b[at++]; if (!n) return; need(n); at += n; } };
  const frames = [];
  let loop = null, gce = null;
  for (;;) {
    need(1);
    const id = b[at++];
    if (id === 0x3b) break;
    if (id === 0x21) {
      need(1);
      const label = b[at++];
      if (label === 0xf9) {
        need(1);
        const n = b[at];
        if (n >= 4) { need(n + 1); const f = b[at + 1]; gce = { disposal: (f >> 2) & 7, transparent: f & 1 ? b[at + 4] : -1, delay: u16(at + 2) }; }
        skipBlocks();
      } else if (label === 0xff) {
        need(1);
        const n = b[at];
        need(n + 1);
        const app = String.fromCharCode(...b.subarray(at + 1, at + 1 + n));
        at += n + 1;
        if (app === 'NETSCAPE2.0' || app === 'ANIMEXTS1.0') {
          for (;;) { need(1); const m = b[at++]; if (!m) break; need(m); if (m >= 3 && b[at] === 1) loop = u16(at + 1); at += m; }
        } else skipBlocks();
      } else skipBlocks();   // comment, plain text
    } else if (id === 0x2c) {
      need(9);
      const f = { x: u16(at), y: u16(at + 2), w: u16(at + 4), h: u16(at + 6), interlace: !!(b[at + 8] & 0x40), lct: null, ...(gce || { disposal: 0, transparent: -1, delay: 0 }) };
      const packed = b[at + 8];
      at += 9;
      gce = null;
      if (packed & 0x80) { const n = 2 << (packed & 7); need(3 * n); f.lct = b.subarray(at, at + 3 * n); at += 3 * n; }
      if (f.w * f.h > MAX_CANVAS) fail('too-big');
      need(1);
      f.minSize = b[at++];
      f.data = at;
      skipBlocks();
      frames.push(f);
    } else fail('bad-data');
  }
  if (!frames.length) fail('no-frames');
  return { width, height, gct, loop, frames };
}

/** The sub-blocks starting at `at`, joined. */
function joined(b, at) {
  let size = 0;
  for (let p = at; b[p]; p += b[p] + 1) size += b[p];
  const out = new Uint8Array(size);
  let o = 0;
  for (let p = at; b[p]; p += b[p] + 1) { out.set(b.subarray(p + 1, p + 1 + b[p]), o); o += b[p]; }
  return out;
}

/** GIF's variable-width LZW → `count` palette indexes. A full table without a clear code stays at 12 bits. */
function unlzw(data, minSize, count) {
  if (minSize < 1 || minSize > 11) fail('bad-data');
  const clear = 1 << minSize, end = clear + 1;
  const prefix = new Int16Array(4096), suffix = new Uint8Array(4096), first = new Uint8Array(4096), length = new Uint16Array(4096);
  for (let i = 0; i < clear; i++) { suffix[i] = first[i] = i; length[i] = 1; prefix[i] = -1; }
  const out = new Uint8Array(count);
  let size = minSize + 1, next = end + 1, old = -1, bits = 0, held = 0, at = 0, o = 0;
  while (o < count) {
    while (held < size) { if (at >= data.length) fail('truncated'); bits |= data[at++] << held; held += 8; }
    const code = bits & ((1 << size) - 1);
    bits >>>= size; held -= size;
    if (code === clear) { size = minSize + 1; next = end + 1; old = -1; continue; }
    if (code === end) break;
    if (code > next || (code === next && old < 0)) fail('bad-data');
    if (old >= 0 && next < 4096) {
      prefix[next] = old; first[next] = first[old]; length[next] = length[old] + 1;
      suffix[next] = code === next ? first[old] : first[code];
      next++;
      if (next === 1 << size && size < 12) size++;
    }
    const n = length[code];
    for (let c = code, p = o + n - 1; c >= 0; c = prefix[c], p--) if (p < count) out[p] = suffix[c];
    o += n;
    old = code;
  }
  if (o < count) fail('truncated');
  return out;
}

/** The order rows arrive in for an interlaced picture: every 8th from 0, every 8th from 4, every 4th from 2, every 2nd from 1. */
export function interlaceRows(h) {
  const out = [];
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = start; y < h; y += step) out.push(y);
  return out;
}

/** Box filter down to w × h; colors are weighted by alpha, so a see-through neighbor does not darken an edge. */
export function scaleDown(src, sw, sh, w, h) {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * sh) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * sh) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * sw) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * sw) / w));
      let r = 0, g = 0, b = 0, a = 0;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        const k = (j * sw + i) * 4, al = src[k + 3];
        r += src[k] * al; g += src[k + 1] * al; b += src[k + 2] * al; a += al;
      }
      const o = (y * w + x) * 4;
      if (a) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; out[o + 3] = a / ((y1 - y0) * (x1 - x0)); }
    }
  }
  return out;
}

export function readGif(bytes, { maxFrames = 240, maxSide = 1024, onFrame = null } = {}) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const g = scan(b);
  const { width: sw, height: sh } = g;
  const total = g.frames.length;
  const notes = [];
  const delays = g.frames.map((f) => (f.delay <= 1 ? 100 : f.delay * 10));
  // which source frames are kept: all, or `maxFrames` spread evenly; a dropped frame's time goes to the one kept before it
  const n = Math.min(total, Math.max(1, maxFrames));
  const keep = new Map();
  for (let i = 0; i < n; i++) keep.set(Math.floor((i * total) / n), 0);
  let cur = 0;
  for (let i = 0; i < total; i++) { if (keep.has(i)) cur = i; keep.set(cur, keep.get(cur) + delays[i]); }
  if (n < total) notes.push({ code: 'thinned', from: total, to: n });
  const k = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  if (k < 1) notes.push({ code: 'scaled', fromW: sw, fromH: sh, toW: w, toH: h });
  if (total === 1) notes.push({ code: 'single' });
  const canvas = new Uint8ClampedArray(sw * sh * 4);
  const frames = [];
  let out = 0;
  let last = 0;
  for (const i of keep.keys()) last = i;
  for (let fi = 0; fi <= last; fi++) {
    const f = g.frames[fi];
    const pal = f.lct || g.gct;
    if (!pal) fail('bad-data');
    let before = null;
    if (f.disposal === 3) before = canvas.slice();
    if (f.w && f.h) {
      const px = unlzw(joined(b, f.data), f.minSize, f.w * f.h);
      const rows = f.interlace ? interlaceRows(f.h) : null;
      for (let r = 0; r < f.h; r++) {
        const y = f.y + (rows ? rows[r] : r);
        if (y >= sh) continue;
        for (let x = 0, x1 = Math.min(f.w, sw - f.x); x < x1; x++) {
          const c = px[r * f.w + x];
          if (c === f.transparent || c * 3 + 2 >= pal.length) continue;
          const o = (y * sw + f.x + x) * 4;
          canvas[o] = pal[c * 3]; canvas[o + 1] = pal[c * 3 + 1]; canvas[o + 2] = pal[c * 3 + 2]; canvas[o + 3] = 255;
        }
      }
    }
    if (keep.has(fi)) {
      const rgba = k < 1 ? scaleDown(canvas, sw, sh, w, h) : canvas.slice();
      const delayMs = keep.get(fi);
      if (onFrame) { onFrame(rgba, delayMs, out, n, w, h); frames.push({ rgba: null, delayMs }); } else frames.push({ rgba, delayMs });
      out++;
    }
    if (f.disposal === 2) {
      for (let y = f.y; y < Math.min(sh, f.y + f.h); y++) canvas.fill(0, (y * sw + f.x) * 4, (y * sw + Math.min(sw, f.x + f.w)) * 4);
    } else if (before) canvas.set(before);
  }
  return { width: w, height: h, sourceWidth: sw, sourceHeight: sh, loop: g.loop, total, frames, notes };
}
