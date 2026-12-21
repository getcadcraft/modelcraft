/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-hatch.js (0.16): a section hatch as line segments on the cut plane, so a line drawing keeps it as vectors. The kinds and the
 * spacing are those of section-hatch.js; the points are placed from the model's origin, so the pattern does not move with the view.
 * DOM-free, 64-bit.
 *
 *   hatchSegments(kind, loops, scale) → [[[u,v],[u,v]]…]   loops = the cap's loops in plane coordinates (holes included: even-odd)
 */
import { SPACING_M } from '../section-hatch.js';
import { isCustomKind, familyGeom, halfWidth, dashRuns } from '../section-hatch-custom.js';   // 0.16 MW.1103

const MAX_LINES = 4000;   // per loop set: a very large cut takes a wider pattern instead of an endless file

/** The stretches of segment a→b inside the loops (even-odd). */
export function clipToLoops(a, b, loops) {
  const dx = b[0] - a[0], dy = b[1] - a[1], ts = [];
  for (const lp of loops) {
    for (let i = 0; i < lp.length; i++) {
      const p = lp[i], r = lp[(i + 1) % lp.length];
      const sp = dx * (p[1] - a[1]) - dy * (p[0] - a[0]), sr = dx * (r[1] - a[1]) - dy * (r[0] - a[0]);
      if ((sp > 0) === (sr > 0)) continue;   // half open: a corner on the line is counted once
      const t = sp / (sp - sr), x = p[0] + (r[0] - p[0]) * t, y = p[1] + (r[1] - p[1]) * t;
      ts.push(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy));
    }
  }
  ts.sort((x, y) => x - y);
  const out = [];
  for (let i = 0; i + 1 < ts.length; i += 2) {
    const t0 = Math.max(0, ts[i]), t1 = Math.min(1, ts[i + 1]);
    if (t1 - t0 > 1e-9) out.push([[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1]]);
  }
  return out;
}

/**
 * 0.16 MW.1103: a pattern of an add-on as segments: each family's lines clipped to the loops, dashes cut along the line from its
 * foot point at the origin. A very large cut takes wider spacing (and longer dashes) instead of an endless file.
 */
export function customSegments(lines, loops, scale, box) {
  const [x0, y0, x1, y1] = box, out = [], cs = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
  for (const f of lines) {
    const g = familyGeom(f, scale);
    const ds = cs.map(([u, v]) => u * g.nx + v * g.ny), ts = cs.map(([u, v]) => u * g.dx + v * g.dy);
    const lo = Math.min(...ds), hi = Math.max(...ds), ta = Math.min(...ts) - g.sp, tb = Math.max(...ts) + g.sp;
    let sp = g.sp;
    while ((hi - lo) / sp > MAX_LINES) sp *= 2;
    let P = g.on + g.offd;
    while (f.dash && (tb - ta) / P > MAX_LINES) { P *= 2; }
    const k = P / (g.on + g.offd || 1);
    for (let n = Math.ceil((lo - g.off) / sp); n * sp + g.off <= hi; n++) {
      const d = n * sp + g.off, a = [d * g.nx + ta * g.dx, d * g.ny + ta * g.dy], b = [d * g.nx + tb * g.dx, d * g.ny + tb * g.dy];
      for (const [p, q] of clipToLoops(a, b, loops)) {
        if (!f.dash) { out.push([p, q]); continue; }
        const t0 = p[0] * g.dx + p[1] * g.dy, t1 = q[0] * g.dx + q[1] * g.dy;
        for (const [r0, r1] of dashRuns(Math.min(t0, t1), Math.max(t0, t1), g.on * k, g.offd * k)) out.push([[d * g.nx + r0 * g.dx, d * g.ny + r0 * g.dy], [d * g.nx + r1 * g.dx, d * g.ny + r1 * g.dy]]);
      }
    }
  }
  return out;
}

export function hatchSegments(kind, loops, scale = 1, lines = null) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const lp of loops) for (const [u, v] of lp) { x0 = Math.min(x0, u); y0 = Math.min(y0, v); x1 = Math.max(x1, u); y1 = Math.max(y1, v); }
  if (!(x1 > x0) || !(y1 > y0) || kind === 'solid' || kind === 'none') return [];
  if (isCustomKind(kind)) return lines ? customSegments(lines, loops, scale, [x0, y0, x1, y1]) : [];
  let s = SPACING_M * scale;
  while ((x1 - x0 + y1 - y0) / s > MAX_LINES) s *= 2;
  const out = [];
  const seg = (a, b) => { out.push(...clipToLoops(a, b, loops)); };
  const fr = (z) => z - Math.floor(z);
  // lines u + sign·v = k·s·step
  const slant = (sign, step, dashed) => {
    const lo = Math.min(x0 + sign * y0, x0 + sign * y1), hi = Math.max(x1 + sign * y0, x1 + sign * y1);
    for (let k = Math.ceil(lo / (s * step)); k * s * step <= hi; k++) {
      const c = k * s * step, a = [c - sign * (y0 - s), y0 - s], b = [c - sign * (y1 + s), y1 + s];
      if (!dashed) { seg(a, b); continue; }
      const n = Math.ceil((y1 - y0 + 2 * s) / s);
      for (let i = 0; i < n; i += 2) seg([c - sign * (y0 - s + i * s), y0 - s + i * s], [c - sign * (y0 - s + (i + 1) * s), y0 - s + (i + 1) * s]);
    }
  };
  // rows of a polyline y = base + f(x)
  const rows = (period, step, f) => {
    for (let k = Math.floor((y0) / period) - 1; k * period <= y1 + period; k++) {
      let prev = null;
      for (let x = x0; ; x += step) {
        const p = [Math.min(x, x1), k * period + f(Math.min(x, x1), k)];
        if (prev && p[0] > prev[0]) seg(prev, p);
        prev = p;
        if (x >= x1) break;
      }
    }
  };
  if (kind === 'diagonal') slant(1, 1);
  else if (kind === 'crossed') { slant(1, 1); slant(-1, 1); }
  else if (kind === 'earth') slant(1, 1, true);
  else if (kind === 'brick') {
    for (let k = Math.floor(y0 / s); k * s <= y1; k++) {
      seg([x0 - s, k * s], [x1 + s, k * s]);
      const shift = (((k % 2) + 2) % 2) * s;
      for (let m = Math.floor((x0 - shift) / (2 * s)); m * 2 * s + shift <= x1; m++) seg([m * 2 * s + shift, k * s], [m * 2 * s + shift, (k + 1) * s]);
    }
  } else if (kind === 'wood') rows(2 * s, s, (x) => 0.7 * s * Math.sin((x / s) * 0.35) + 0.3 * s * Math.sin((x / s) * 0.9));
  else if (kind === 'insulation') rows(2 * s, s / 0.7, (x) => 2 * s * Math.abs(fr((x / s) * 0.35) - 0.5));
  else if (kind === 'concrete') {
    const cell = s / 0.6, hash = (a, b) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
    if (((x1 - x0) / cell) * ((y1 - y0) / cell) <= MAX_LINES * 4) {
      for (let iy = Math.floor(y0 / cell); iy * cell <= y1; iy++) for (let ix = Math.floor(x0 / cell); ix * cell <= x1; ix++) {
        const cx = (ix + 0.25 + 0.5 * hash(ix, iy)) * cell, cy = (iy + 0.25 + 0.5 * hash(ix + 7, iy + 3)) * cell, r = (0.1 + 0.08 * hash(ix + 3, iy + 7)) * cell;
        const t = [0, 1, 2].map((i) => [cx + r * Math.cos(i * 2.0944 + ix), cy + r * Math.sin(i * 2.0944 + ix)]);
        for (let i = 0; i < 3; i++) seg(t[i], t[(i + 1) % 3]);
      }
    } else slant(1, 2);
  }
  return out;
}
