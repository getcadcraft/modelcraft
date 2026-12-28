/* SPDX-License-Identifier: Apache-2.0 */
/**
 * flexi-links.js — Flexi links (0.14 MW.150): a flat solid cut into links with a joint printed in place at every cut. No DOM;
 * the work is done by manifold-3d (the module `M` is handed in, as punch-solid.js does). Millimetres, Z up as modelled.
 *
 * The joint, seen from above, at a cut station x (the gap runs from x to x + gap): link A (before) ends in a NECK that crosses
 * the gap and carries a round HEAD inside link B (after). B has a POCKET: head and neck grown by `clear` all round, with a
 * mouth that lets the neck turn `swing` degrees each way about the vertical line through the head's centre. The mouth at B's
 * cut face is narrower than the head, so the head cannot pull out. In height, head and neck fill the middle band (from
 * cover + clear above the underside to cover + clear below the top); the pocket is `clear` taller at each end.
 *
 *   planCuts(bbox, {axis: 'x'|'y', links | linkLength | at: [..], gap, head}) → {ok: true, cuts} | {ok: false, code, at?}
 *       bbox = {min: [x, y, z], max}. A cut is the station where the gap starts. Codes: bad · no-cuts (fewer than two links)
 *       · too-close (a cut nearer than head + gap + 3 to an end or to the cut before it; `at` = that station).
 *   headSeat({head, neck, clear, swing}) → {d, mouth, grip} | null
 *       d = how far the head's centre sits behind B's face, mouth = the opening at that face, grip = (head − mouth) / 2.
 *       d is head / 2 (the whole head inside B) unless the swing makes the mouth too wide there; then the head sits nearer
 *       the face. null: no place gives a mouth narrower than the head.
 *   flexiLinks(M, tris, {axis, cuts, gap, head, neck, clear, cover, swing})
 *       → {ok: true, tris, links, joints: [{at, made, why?}], stats: {pieces, thinnestWall, volume, grip}}
 *       | {ok: false, code, joints?}
 *       why: 'narrow' | 'low' (that cut is not made: the solid is left whole there).
 *       code: bad · loose (the head would pull out) · too-fine · not-solid · many-pieces (already loose pieces) ·
 *       no-cuts (not one joint can be made; `joints` says why) · not-separate (the links did not come apart cleanly).
 */
export const FLEXI_MAX_TRIS = 200000;
export const WALL = 1.2;          // mm of material kept beside and behind a pocket
export const MIN_BAND = 1.6;      // mm, the least height of a head
export const MIN_GRIP = 0.05;     // mm a side the head must be wider than the mouth
const GOOD_GRIP = 0.2;            // the head moves toward the face only when it would hold by less than this
const SEG = 96;                   // corners of a head (a multiple of 4: the extremes are exact)

export const DEFAULTS = Object.freeze({ gap: 0.6, head: 5, neck: 2.4, clear: 0.35, cover: 1.2, swing: 10 });

// the chain's direction becomes X: a quarter turn about Z (keeps up and the handedness, exact)
const TO = { x: (p) => [p[0], p[1], p[2]], y: (p) => [p[1], -p[0], p[2]] };
const FROM = { x: (q) => [q[0], q[1], q[2]], y: (q) => [-q[1], q[0], q[2]] };

export function planCuts(bbox, { axis = 'x', links = null, linkLength = null, at = null, gap = DEFAULTS.gap, head = DEFAULTS.head } = {}) {
  if (!TO[axis] || !(gap > 0) || !(head > 0)) return { ok: false, code: 'bad' };
  const k = axis === 'x' ? 0 : 1;
  const lo = bbox.min[k], hi = bbox.max[k], L = hi - lo, least = head + gap + 3;
  let cuts;
  if (at) cuts = at.slice().sort((a, b) => a - b);
  else {
    let n;
    if (links !== null) n = links;
    else if (linkLength !== null && linkLength > 0) n = Math.floor((L + gap) / (linkLength + gap) + 1e-9);   // each link at least that long
    else return { ok: false, code: 'bad' };
    if (!Number.isInteger(n) || n < 0 || n > 200) return { ok: false, code: 'bad' };
    if (n < 2) return { ok: false, code: 'no-cuts' };
    const each = (L - (n - 1) * gap) / n;
    cuts = [];
    for (let i = 1; i < n; i++) cuts.push(lo + i * each + (i - 1) * gap);
  }
  if (!cuts.length) return { ok: false, code: 'no-cuts' };
  for (let i = 0; i < cuts.length; i++) {
    const c = cuts[i];
    if (!Number.isFinite(c)) return { ok: false, code: 'bad' };
    const before = i ? c - cuts[i - 1] : c - lo;
    if (before < least - 1e-9 || hi - c < least - 1e-9) return { ok: false, code: 'too-close', at: c };
  }
  return { ok: true, cuts };
}

export function headSeat({ head, neck, clear, swing }) {
  const R = head / 2, th = (swing * Math.PI) / 180, s = Math.tan(th), k = (neck / 2 + clear) / Math.cos(th), Rc = R + clear;
  // half the opening at a face d in front of the head's centre: the swung neck's mouth, or the round of the pocket itself
  const half = (d) => Math.max(d * s + k, d < Rc ? Math.sqrt(Rc * Rc - d * d) : 0);
  let d = R;
  if (R - half(d) < GOOD_GRIP) {
    // the narrowest opening: where the mouth and the round are equally wide
    const disc = s * s * k * k - (1 + s * s) * (k * k - Rc * Rc);
    const best = disc > 0 ? Math.min(R, Math.max(0, (-s * k + Math.sqrt(disc)) / (1 + s * s))) : R;
    const want = s > 0 ? (R - GOOD_GRIP - k) / s : R;
    d = Math.min(R, Math.max(best, want));
  }
  const h = half(d);
  return R - h >= MIN_GRIP - 1e-9 ? { d, mouth: 2 * h, grip: R - h } : null;
}

function toManifold(M, tris, o) {
  const key = new Map(), verts = [], idx = [];
  const vid = (p) => {
    const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const k = q.map((x) => Math.round(x * 1e4)).join(',');   // weld to 0.1 µm
    let i = key.get(k);
    if (i === undefined) { i = verts.length / 3; key.set(k, i); verts.push(q[0], q[1], q[2]); }
    return i;
  };
  const fid = [];   // MW.1741: tris.ids keep two paints on one flat side apart
  tris.forEach((tri, k) => {
    const a = vid(tri[0]), b = vid(tri[1]), c = vid(tri[2]);
    if (a !== b && b !== c && a !== c) { idx.push(a, b, c); if (tris.ids) fid.push(tris.ids[k]); }
  });
  if (!idx.length) return null;
  const mesh = new M.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(idx), ...(tris.ids ? { faceID: new Uint32Array(fid) } : {}) });
  mesh.merge();
  let man;
  try { man = new M.Manifold(mesh); } catch { return null; }   // the constructor throws on an open or crossed mesh
  if (man.status() !== 'NoError' || man.isEmpty()) { man.delete?.(); return null; }
  return man;
}

export function flexiLinks(M, tris, opts = {}) {
  const { axis = 'x', cuts = [], gap, head, neck, clear, cover, swing } = { ...DEFAULTS, ...opts };
  if (!TO[axis] || ![gap, head, neck, clear, cover, swing, ...cuts].every(Number.isFinite)
    || !(gap > 0 && head > 0 && neck > 0 && neck < head && clear > 0 && cover > 0 && swing >= 0 && swing < 60)) return { ok: false, code: 'bad' };
  if (!cuts.length) return { ok: false, code: 'no-cuts', joints: [] };
  const seat = headSeat({ head, neck, clear, swing });
  if (!seat) return { ok: false, code: 'loose' };
  if (tris.length > FLEXI_MAX_TRIS) return { ok: false, code: 'too-fine' };
  if (!tris.length) return { ok: false, code: 'not-solid' };

  const tt = tris.map((t) => t.map(TO[axis]));
  tt.ids = tris.ids;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const tri of tt) for (const p of tri) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  const o = lo.map((v, k) => Math.round(((v + hi[k]) / 2) * 1000) / 1000);   // near the middle, on the 1 µm grid (32-bit vertices)

  const made = [];
  const keep = (m) => { made.push(m); return m; };
  const extrude = (section, z0, z1) => keep(keep(M.Manifold.extrude(section, z1 - z0)).translate([0, 0, z0]));
  const rect = (x0, x1, y0, y1) => keep(new M.CrossSection([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]]));
  const slab = (man, x0, x1) => keep(keep(man.trimByPlane([1, 0, 0], x0)).trimByPlane([-1, 0, 0], -x1));
  try {
    const whole = toManifold(M, tt, o);
    if (!whole) return { ok: false, code: 'not-solid' };
    keep(whole);
    const shells = whole.decompose().map(keep);
    if (shells.length !== 1) return { ok: false, code: 'many-pieces' };

    const R = head / 2, Rc = R + clear, halfNeed = Rc + WALL;
    const th = (swing * Math.PI) / 180, k0 = neck / 2 / Math.cos(th), far = seat.d + gap + R + clear;
    let rest = whole, thinnest = Infinity;
    const links = [], joints = [], pairs = [];
    for (const at of cuts.slice().sort((a, b) => a - b)) {
      const x = at - o[0], xb = x + gap, hx = xb + seat.d;
      const no = (why) => joints.push({ at, made: false, why });
      // the section each side of the gap: the part of Y and Z that both have
      const ends = [slab(rest, x - 0.004, x - 0.002), slab(rest, xb + 0.002, xb + 0.004)];
      if (ends.some((s) => s.isEmpty())) { no('narrow'); continue; }
      const bx = ends.map((s) => s.boundingBox());
      const y0 = Math.max(bx[0].min[1], bx[1].min[1]), y1 = Math.min(bx[0].max[1], bx[1].max[1]);
      const z0 = Math.max(bx[0].min[2], bx[1].min[2]), z1 = Math.min(bx[0].max[2], bx[1].max[2]);
      if (y1 - y0 < 2 * halfNeed - 2e-3) { no('narrow'); continue; }
      if (z1 - z0 < 2 * cover + 2 * clear + MIN_BAND - 2e-3) { no('low'); continue; }
      const yc = (y0 + y1) / 2;
      const A = keep(rest.trimByPlane([-1, 0, 0], -x)), B = keep(rest.trimByPlane([1, 0, 0], xb));
      // B must be solid all round the pocket, and A where the neck starts (a taper, a hole or a notch is not)
      const e = 0.01;
      const round = (r) => keep(keep(M.CrossSection.circle(r, SEG)).translate([hx, yc]));
      const need = keep(round(halfNeed - e).add(rect(xb + e, hx, yc - halfNeed + e, yc + halfNeed - e)));
      const needBlock = slab(extrude(need, z0 + e, z1 - e), xb + e, hx + halfNeed);
      const rootBlock = extrude(rect(x - 0.5, x - e, yc - neck / 2, yc + neck / 2), z0 + cover + clear, z1 - cover - clear);
      const lacks = (block, from) => keep(block.subtract(from)).volume() > 1e-3;
      if (lacks(needBlock, B) || lacks(rootBlock, A)) { no('narrow'); continue; }

      // the mouth: the neck swung each way about the head's centre
      const wide = k0 + far * Math.tan(th);
      const mouth = keep(new M.CrossSection([[[hx, yc - k0], [hx, yc + k0], [hx - far, yc + wide], [hx - far, yc - wide]]]));
      const pocket2 = keep(keep(round(R).add(mouth)).offset(clear, 'Round', 2, SEG));
      const pocket = extrude(pocket2, z0 + cover, z1 - cover);
      const head2 = keep(round(R).add(rect(x - 0.5, hx, yc - neck / 2, yc + neck / 2)));   // starts 0.5 inside A
      const tongue = extrude(head2, z0 + cover + clear, z1 - cover - clear);
      const Bp = keep(B.subtract(pocket));
      links.push(keep(A.add(tongue)));
      pairs.push(links.length - 1);
      rest = Bp;
      thinnest = Math.min(thinnest, cover, (y1 - y0) / 2 - Rc);
      joints.push({ at, made: true });
    }
    const n = joints.filter((j) => j.made).length;
    if (!n) return { ok: false, code: 'no-cuts', joints };
    links.push(rest);
    // no head may be fused with its pocket
    for (const i of pairs) if (keep(links[i].intersect(links[i + 1])).volume() > 1e-6) return { ok: false, code: 'not-separate', joints };
    const out = keep(M.Manifold.compose(links));
    const pieces = out.decompose().map(keep).length;
    if (pieces !== n + 1) return { ok: false, code: 'not-separate', joints };

    // back from 32-bit floats: each corner on a 1 µm grid of the model, then the axes back
    const g = out.getMesh();
    const r3 = (v, k) => Math.round((o[k] + v) * 1000) / 1000;
    const P = (i) => FROM[axis]([r3(g.vertProperties[i * g.numProp], 0), r3(g.vertProperties[i * g.numProp + 1], 1), r3(g.vertProperties[i * g.numProp + 2], 2)]);
    const result = [];
    for (let i = 0; i < g.triVerts.length; i += 3) {
      const a = P(g.triVerts[i]), b = P(g.triVerts[i + 1]), c = P(g.triVerts[i + 2]);
      const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
      if (!same(a, b) && !same(b, c) && !same(a, c)) result.push([a, b, c]);
    }
    // the volume by the triangles themselves, taken round the middle so a far-off model keeps its digits
    const oo = FROM[axis](o);
    let volume = 0;
    for (const t of result) {
      const [a, b, c] = t.map((p) => [p[0] - oo[0], p[1] - oo[1], p[2] - oo[2]]);
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    }
    return { ok: true, tris: result, links: n + 1, joints, stats: { pieces, thinnestWall: Math.round(thinnest * 1000) / 1000, volume, grip: seat.grip } };
  } finally {
    for (const m of made) m.delete?.();
  }
}
