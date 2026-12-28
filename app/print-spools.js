/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — DOM-free: it returns codes and rows; every word a person reads comes from the app (t()), e.g. the header words handed to spoolsCsv. */
/**
 * print-spools.js — the person's own filament spools and the colors of a 3MF (0.16 MW.1446). DOM-free.
 * A spool is { id, name, maker, material, color '#rrggbb' }. The list is the person's own, read as untrusted input.
 *   cleanSpools(v) → the list made safe (at most 1,000 lines; a line with a bad color is dropped)
 *   spoolsCsv(list, head) → CSV text; head = the four column words [name, color, maker, material]
 *   readSpoolsCsv(text) → the list
 *   colorGap(a, b) → the CIEDE2000 difference of two sRGB colors '#rrggbb'
 *   nearest(color, spools, { limit }) → { spool, gap, word: 'same'|'close'|'far' } or null with no spools
 *   snapColors([{ color, n }], spools, { limit, picks }) → { map, names, left, joined }
 * PartCraft holds a copy (tools/modelcraft-test/print3d-sync.mjs).
 */
export const SNAP_LIMIT = 6;
export const SAME_LIMIT = 1;
export const SPOOL_MAX = 1000;
const HEX = /^#[0-9a-f]{6}$/i;
const NAME_MAX = 80, TAG_MAX = 40;

/** '#rrggbb', 'rrggbb' or 'r,g,b' (0…255) → '#rrggbb' in lower case, else null. */
export function spoolColor(v) {
  const s = String(v ?? '').trim();
  if (/^#?[0-9a-f]{6}$/i.test(s)) return '#' + s.replace('#', '').toLowerCase();
  const m = /^(\d{1,3})\s*[,;]\s*(\d{1,3})\s*[,;]\s*(\d{1,3})$/.exec(s);
  if (!m || m.slice(1).some((x) => Number(x) > 255)) return null;
  return '#' + m.slice(1).map((x) => Number(x).toString(16).padStart(2, '0')).join('');
}

const word = (v, max) => String(typeof v === 'string' || typeof v === 'number' ? v : '').replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim().slice(0, max);

export function cleanSpools(v) {
  if (!Array.isArray(v)) return [];
  const out = [], ids = new Set();
  let next = 1;
  for (const x of v) {
    if (out.length >= SPOOL_MAX) break;
    const color = x && typeof x === 'object' ? spoolColor(x.color) : null;
    if (!color) continue;
    let id = typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id) ? x.id : '';
    while (!id || ids.has(id)) id = 's' + next++;
    ids.add(id);
    out.push({ id, name: word(x.name, NAME_MAX) || color, maker: word(x.maker, TAG_MAX), material: word(x.material, TAG_MAX), color });
  }
  return out;
}

/** Byte order mark, CRLF, and a leading ' before a cell that a spreadsheet would read as a formula (the rules of the vault's list CSV). */
export function spoolsCsv(list, head) {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = [head, ...cleanSpools(list).map((s) => [s.name, s.color, s.maker, s.material])];
  return '\ufeff' + lines.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** Cells of CSV text; the separator is the one the first line holds more of outside quotes. */
function cells(text) {
  const s = String(text ?? '').replace(/^\ufeff/, '');
  let commas = 0, semis = 0, q = false;
  for (const c of s) {
    if (c === '"') q = !q;
    else if (!q && (c === '\n' || c === '\r')) { if (commas || semis) break; } else if (!q && c === ',') commas++; else if (!q && c === ';') semis++;
  }
  const sep = semis > commas ? ';' : ',';
  const rows = [];
  let row = [], cur = '';
  q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && !cur.trim()) { q = true; cur = ''; }
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { row.push(cur); cur = ''; rows.push(row); row = []; if (c === '\r' && s[i + 1] === '\n') i++; }
    else cur += c;
    if (rows.length > SPOOL_MAX + 100) break;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

// head words in English; `head` (the app's own words, in its language) is accepted as well
const HEADS = { name: ['name'], color: ['color', 'colour', 'hex', 'rgb'], maker: ['maker', 'brand'], material: ['material', 'type'] };
const KEYS = ['name', 'color', 'maker', 'material'];

export function readSpoolsCsv(text, head = null) {
  const rows = cells(text);
  if (!rows.length) return [];
  const words = KEYS.map((k, i) => [...HEADS[k], ...(head?.[i] ? [String(head[i]).trim().toLowerCase()] : [])]);
  const first = rows[0].map((c) => c.trim().toLowerCase());
  const at = words.map((w) => first.findIndex((c) => w.includes(c)));
  const headed = at[1] >= 0 && !spoolColor(rows[0][at[1]]);
  const cols = headed ? at : [0, 1, 2, 3];
  // an r,g,b color written without quotes would split: with no head, three number cells after the name are one color
  const body = headed ? rows.slice(1) : rows.map((r) => (!spoolColor(r[1]) && spoolColor(r.slice(1, 4).join(',')) ? [r[0], r.slice(1, 4).join(','), ...r.slice(4)] : r));
  const value = (r, i) => { const v = cols[i] >= 0 ? r[cols[i]] ?? '' : ''; return /^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v; };
  return cleanSpools(body.map((r) => Object.fromEntries(KEYS.map((k, i) => [k, value(r, i)]))));
}

/** sRGB '#rrggbb' → CIE Lab, D65. */
export function labOf(hex) {
  const lin = [1, 3, 5].map((k) => { const c = parseInt(hex.slice(k, k + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const X = (0.4124564 * lin[0] + 0.3575761 * lin[1] + 0.1804375 * lin[2]) / 0.95047, Y = 0.2126729 * lin[0] + 0.7151522 * lin[1] + 0.072175 * lin[2], Z = (0.0193339 * lin[0] + 0.119192 * lin[1] + 0.9503041 * lin[2]) / 1.08883;
  const f = (v) => (v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

/** CIEDE2000 (kL = kC = kH = 1) of two Lab colors, as published by the CIE; angles in degrees. */
export function deltaE2000([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180, p7 = 25 ** 7;
  const Cm = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + p7)));
  const x1 = (1 + G) * a1, x2 = (1 + G) * a2;
  const C1 = Math.hypot(x1, b1), C2 = Math.hypot(x2, b2);
  const hue = (b, a) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const h1 = hue(b1, x1), h2 = hue(b2, x2);
  const dL = L2 - L1, dC = C2 - C1;
  let dh = 0;
  if (C1 * C2 !== 0) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * rad);
  const Lm = (L1 + L2) / 2, Cp = (C1 + C2) / 2;
  let hm = h1 + h2;
  if (C1 * C2 !== 0) hm = Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2;
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hm - 275) / 25) ** 2));
  const RC = 2 * Math.sqrt(Cp ** 7 / (Cp ** 7 + p7));
  const SL = 1 + 0.015 * (Lm - 50) ** 2 / Math.sqrt(20 + (Lm - 50) ** 2);
  const SC = 1 + 0.045 * Cp, SH = 1 + 0.015 * Cp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}

export const colorGap = (a, b) => deltaE2000(labOf(a), labOf(b));

export function nearest(color, spools, { limit = SNAP_LIMIT } = {}) {
  if (!HEX.test(color || '') || !spools?.length) return null;
  const lab = labOf(color);
  let spool = null, gap = Infinity;
  for (const s of spools) { const d = deltaE2000(lab, labOf(s.color)); if (d < gap) { gap = d; spool = s; } }
  return { spool, gap, word: gap < SAME_LIMIT ? 'same' : gap < limit ? 'close' : 'far' };
}

/**
 * The colors of a print against the spools. A color nearer than `limit` to a spool takes it; `picks` { color: spool id } are colors the
 * person gave a spool by hand (they win, however far); with `all: false` only the picks apply.
 *   → map { from: to } (only colors that change), names { to: spool name }, left [colors with no spool near enough],
 *     joined [[colors that land on one spool]]
 */
export function snapColors(list, spools, { limit = SNAP_LIMIT, picks = null, all = true } = {}) {
  const map = {}, names = {}, left = [], by = new Map();
  for (const { color } of list) {
    const picked = picks?.[color] ? spools.find((s) => s.id === picks[color]) : null;
    const near = picked || !all ? null : nearest(color, spools, { limit });
    const to = picked || (near && near.word !== 'far' ? near.spool : null);
    if (!to && all) left.push(color);
    const end = to ? to.color : color;
    if (to) { if (end !== color) map[color] = end; names[end] ??= to.name; }
    by.set(end, [...(by.get(end) || []), color]);
  }
  return { map, names, left, joined: [...by.values()].filter((g) => g.length > 1) };
}
