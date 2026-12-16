/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/paint-export.js — brushed colors (a mesh's `color` layer, mesh/paint.js) as one color per triangle, for files that
 * hold a color per triangle or per face (3MF, OBJ). 0.15 MW.746. DOM-free.
 *
 *   brushedTriangles(mesh, baseHex(face) → '#rrggbb' | null) → { T (mesh.triangulate()), hex: [color | null] } | null
 *     A triangle's color is the mean of its three corners (in linear light), over the face's own paint as the view draws
 *     it. null for a triangle nobody brushed (all corners white), and for a face whose paint only stands in for imported
 *     corner colors (paint.js standIn): those keep the face's paint, as before. → null when nothing was brushed.
 */
import { cornerColor, standIn, srgbToLinear, colorToHex } from './paint.js';

export const BRUSH_MAX = 16;   // colors a brushed model is brought down to (print3d.js limitColors)
const HEX = /^#[0-9a-f]{6}$/i;
const WHITE_AT = 0.999;

export function brushedTriangles(mesh, baseHex = () => null) {
  if (!mesh?.hasAttr?.('color')) return null;
  const a = mesh.attrArray('color'), T = mesh.triangulate(), hex = new Array(T.n).fill(null), c = [0, 0, 0, 0];
  const bases = new Map(), stands = new Map();
  let any = false;
  for (let i = 0; i < T.n; i++) {
    const f = T.face[i];
    let r = 0, g = 0, b = 0, painted = false;
    for (let k = 0; k < 3; k++) {
      cornerColor(a, T.tri[i * 3 + k], c);
      r += c[0]; g += c[1]; b += c[2];
      if (c[0] < WHITE_AT || c[1] < WHITE_AT || c[2] < WHITE_AT) painted = true;
    }
    if (!painted) continue;
    if (!stands.has(f)) stands.set(f, standIn(mesh, f));
    if (stands.get(f)) continue;
    if (!bases.has(f)) {
      const h = baseHex(f);
      bases.set(f, HEX.test(h || '') ? [1, 3, 5].map((o) => srgbToLinear(parseInt(h.slice(o, o + 2), 16) / 255)) : [1, 1, 1]);
    }
    const m = bases.get(f);
    hex[i] = colorToHex([(r / 3) * m[0], (g / 3) * m[1], (b / 3) * m[2]]);
    any = true;
  }
  return any ? { T, hex } : null;
}
