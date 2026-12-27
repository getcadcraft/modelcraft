/* SPDX-License-Identifier: Apache-2.0 */
/**
 * punch-solid.js — Punch (0.13 MW.107): the outline of one solid cut straight through another along X, Y or Z. No DOM; the
 * work is done by manifold-3d (the module `M` is handed in, as wood-joint.js does). Lengths in the model's own unit
 * (metres in ModelCraft); the 1 µm grid is solids.js's.
 *
 *   punchThrough(M, punchTris, targetTris, {axis: 'x'|'y'|'z', gap = 0}) → {ok: true, tris, stats} | {ok: false, code}
 *     Both are given as triangles where they stand. The axis is turned into Z by a cyclic swap of coordinates (exact, keeps
 *     the handedness), both are moved near their common middle (32-bit vertices), the punch's shadow on the XY plane is taken
 *     (holes kept, so a ring punches a ring), grown by `gap` (round join) when gap > 0, stood from 1 unit-thousandth below
 *     the target's lowest Z to the same above its highest, taken out of the target, turned back and put on a 1 µm grid.
 *     Codes: too-fine (a punch of over 200000 triangles) · not-solid (a side does not close a volume) · miss (the shadow
 *     does not meet the target) · nothing-left · bad (axis or gap).
 *     stats: removed (volume taken away), pieces (loose pieces left), triangles, volume (left).
 *
 * The caller (info-ui.js) puts the triangles back as the target's new shape, so the target keeps group, name, colour, tag, place.
 */
export const PUNCH_MAX_TRIS = 200000;

// cyclic swaps: the axis becomes Z, a pure renaming of coordinates
const TO = { x: (p) => [p[1], p[2], p[0]], y: (p) => [p[2], p[0], p[1]], z: (p) => [p[0], p[1], p[2]] };
const FROM = { x: (q) => [q[2], q[0], q[1]], y: (q) => [q[1], q[2], q[0]], z: (q) => [q[0], q[1], q[2]] };

function toManifold(M, tris, o) {
  const key = new Map(), verts = [], idx = [];
  const vid = (p) => {
    const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const k = q.map((x) => Math.round(x * 1e7)).join(',');   // weld to 0.1 µm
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

const volumeOf = (tris) => {
  let v = 0;
  for (const [a, b, c] of tris) v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  return v;
};

export function punchThrough(M, punchTris, targetTris, { axis = 'z', gap = 0 } = {}) {
  if (!TO[axis] || !(gap >= 0) || !Number.isFinite(gap)) return { ok: false, code: 'bad' };
  if (punchTris.length > PUNCH_MAX_TRIS) return { ok: false, code: 'too-fine' };
  const pt = punchTris.map((t) => t.map(TO[axis])), tt = targetTris.map((t) => t.map(TO[axis]));
  tt.ids = targetTris.ids;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const ts of [pt, tt]) for (const tri of ts) for (const p of tri) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  const o = lo.map((v, k) => (v + hi[k]) / 2);
  let zlo = Infinity, zhi = -Infinity;
  for (const tri of tt) for (const p of tri) { if (p[2] < zlo) zlo = p[2]; if (p[2] > zhi) zhi = p[2]; }
  const made = [];
  try {
    const A = toManifold(M, pt, o), B = toManifold(M, tt, o);
    if (A) made.push(A); if (B) made.push(B);
    if (!A || !B) return { ok: false, code: 'not-solid' };
    let shadow = A.project(); made.push(shadow);
    if (gap > 0) { const g = shadow.offset(gap, 'Round', 2, 64); made.push(g); shadow = g; }
    if (shadow.isEmpty()) return { ok: false, code: 'miss' };
    const z0 = zlo - o[2] - 0.001, z1 = zhi - o[2] + 0.001;
    const cutter = M.Manifold.extrude(shadow, z1 - z0).translate([0, 0, z0]);
    made.push(cutter);
    const r = B.subtract(cutter); made.push(r);
    if (r.isEmpty()) return { ok: false, code: 'nothing-left' };
    // back from 32-bit floats: each corner on a 1 µm grid of the model, relative to o again, then the axes back
    const g = r.getMesh();
    const r6 = (v, k) => Math.round((o[k] + v) * 1e6) / 1e6;
    const P = (i) => FROM[axis]([r6(g.vertProperties[i * g.numProp], 0), r6(g.vertProperties[i * g.numProp + 1], 1), r6(g.vertProperties[i * g.numProp + 2], 2)]);
    const tris = [];
    for (let i = 0; i < g.triVerts.length; i += 3) {
      const a = P(g.triVerts[i]), b = P(g.triVerts[i + 1]), c = P(g.triVerts[i + 2]);
      const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
      if (!same(a, b) && !same(b, c) && !same(a, c)) tris.push([a, b, c]);
    }
    // volumes by the triangles themselves, taken round the middle so a far-off model keeps its digits
    const oo = FROM[axis](o);
    const near = (ts) => ts.map((t) => t.map((p) => [p[0] - oo[0], p[1] - oo[1], p[2] - oo[2]]));
    const before = Math.abs(volumeOf(near(targetTris))), after = Math.abs(volumeOf(near(tris)));
    if (Math.abs(before - after) <= before * 1e-9) return { ok: false, code: 'miss' };
    return { ok: true, tris, stats: { removed: before - after, volume: after, pieces: r.decompose().map((m) => (made.push(m), 1)).length, triangles: tris.length } };
  } finally {
    for (const m of made) m.delete?.();
  }
}
