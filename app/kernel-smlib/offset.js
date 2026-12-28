// SPDX-License-Identifier: Apache-2.0
// offset.js — offsets with round corners, walls (openings, a thickness per face) and thickened sheets, all made by SMLib and each
// handed out only after it is checked against the source: every point of the result is where the definition says it may be, and
// every point the definition puts on the boundary is there. A result that fails a check is refused. DOM-free.

import { createProfileOps } from './profile-solid.js';
import { roundGrown } from './offset-round.js';

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

/** At most `n` of the items, evenly. */
const thin = (list, n) => { if (list.length <= n) return list; const step = list.length / n; return Array.from({ length: n }, (_, i) => list[Math.floor(i * step)]); };

/** An offset every way refuses on a model over WORK_OVER across is asked again of a copy scaled to about WORK_SIZE (mm). */
const WORK_OVER = 150, WORK_SIZE = 32;

export function createOffsetOps(K) {
  const { KernelError, call, entry, adopt, finish, drop, tessellate, meshCheck, topoOf, edges, fail } = K;
  const no = (why, more = {}) => new KernelError('krn.err.failed', { cause: 'offset_' + why, vars: more });
  const profile = createProfileOps(K);
  const topoLiteOf = (s) => call('topology', s.h, false);
  /** A way through the section (profile-solid.js): a body it cannot read is a way not taken. */
  const bySection = (made) => () => { const h = made(); if (h === null) throw no('kernel'); return h; };

  const meshOf = (s) => tessellate(s.handle, { angle: 3 * Math.PI / 180 }).mesh;
  /** Vertices of a mesh, and its triangles' centers with their normals (outward on a solid). */
  function samples(mesh, n = 400) {
    const P = mesh.positions, I = mesh.indices, pt = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
    const verts = [];
    for (let i = 0; i < P.length / 3; i++) verts.push(pt(i));
    const tris = [];
    for (let t = 0; t < I.length; t += 3) {
      const a = pt(I[t]), b = pt(I[t + 1]), c = pt(I[t + 2]), m = cross(sub(b, a), sub(c, a)), l = len(m);
      if (l > 1e-12) tris.push({ p: [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3), n: [m[0] / l, m[1] / l, m[2] / l], face: mesh.triFace[t / 3] });
    }
    return { verts: thin(verts, n), tris: thin(tris, n), mesh };
  }
  /** Which of the points lie inside the closed mesh (even-odd along a ray no edge of a drawing is likely to lie on). */
  function insideMesh(mesh, pts) {
    const P = mesh.positions, I = mesh.indices, d = [0.5266403, 0.6691134, 0.5243371];
    return pts.map((o) => {
      let hits = 0;
      for (let t = 0; t < I.length; t += 3) {
        const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2];
        const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
        const h = cross(d, e2), det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
        if (Math.abs(det) < 1e-14) continue;
        const v = [o[0] - P[a], o[1] - P[a + 1], o[2] - P[a + 2]], u = (v[0] * h[0] + v[1] * h[1] + v[2] * h[2]) / det;
        if (u < 0 || u > 1) continue;
        const q = cross(v, e1), w = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
        if (w < 0 || u + w > 1) continue;
        if ((e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 0) hits++;
      }
      return hits % 2 === 1;
    });
  }
  /** Points inside the triangles whose longest edge is over `long`: the middles of a grid of up to 8 x 8 pieces of each. */
  function within(mesh, long, most = 1500) {
    const P = mesh.positions, I = mesh.indices, pt = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]], out = [];
    for (let t = 0; t < I.length; t += 3) {
      const a = pt(I[t]), b = pt(I[t + 1]), c = pt(I[t + 2]), l = Math.max(len(sub(b, a)), len(sub(c, b)), len(sub(a, c)));
      const n = Math.min(8, Math.ceil(l / long));
      for (let i = 0; i < n && n > 1; i++) for (let j = 0; i + j < n; j++) {
        const u = (i + 1 / 3) / n, v = (j + 1 / 3) / n;
        out.push([0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u + (c[k] - a[k]) * v));
      }
    }
    return thin(out, most);
  }
  const distances = (s, faces, pts) => call('facesDistance', s.h, faces, pts.flat()).d;
  const allFaces = (s) => Array.from({ length: call('stats', s.h).faces }, (_, i) => i);
  const nearest = (s, pts) => { const f = allFaces(s); return distances(s, f, pts).map((row) => Math.min(...row)); };

  const sizeOf = (verts) => { const lo = [1e300, 1e300, 1e300], hi = [-1e300, -1e300, -1e300]; for (const p of verts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } return len(sub(hi, lo)); };

  /** The mesh's signed volume; refused when the mesh is not closed. (The kernel's own integral of a spline body takes seconds:
   *  the checks read the mesh.) */
  function closed(mesh) { const c = meshCheck(mesh); if (!c.closed) throw no('open'); return c.volume; }

  /**
   * The offset by d is the level set of the distance to the source on the side of d. Checked: the result's mesh is closed; each
   * of its points is |d| from the source (round) or no nearer than |d| (sharp); each point |d| along the normal from the source
   * whose distance to the source is |d| lies on the result; the volume moved the right way.
   */
  function checkOffset(src, res, d, round) {
    const a = Math.abs(d), S = samples(meshOf(src)), rm = meshOf(res), R = samples(rm, 600);
    const v = closed(rm);
    const slack = Math.max(5e-4, sizeOf(S.verts) * 2e-6);
    for (const x of nearest(src, R.verts)) if (x < a - slack || (round && x > a + slack)) throw no('cuts', { distance: x, want: a });
    // the middles of the triangles too: a hole or a chord across missing material shows there and not at any corner
    const sag = (sizeOf(S.verts) + a) * 1e-3;
    for (const x of nearest(src, R.tris.map((t) => t.p))) if (x < a - sag - slack || (round && x > a + sag + slack)) throw no('cuts', { distance: x, want: a });
    // and inside the large triangles (a flat face's mesh has none of its own corners there: a filled dimple showed nowhere else)
    for (const x of nearest(src, within(rm, a / 2))) if (x < a - sag - slack || (round && x > a + sag + slack)) throw no('cuts', { distance: x, want: a });
    const near = slack + a * 0.01;
    const want = S.tris.map((t) => [0, 1, 2].map((k) => t.p[k] + d * t.n[k]));
    const off = nearest(src, want);
    const owed = want.filter((_, i) => off[i] >= a - a * 0.003 - slack);
    if (owed.length) for (const x of nearest(res, owed)) if (x > near) throw no('missing', { distance: x });
    const v0 = closed(meshOf(src));
    if (!(v > 0 && (d > 0 ? v > v0 : v < v0))) throw no('empty');
  }

  /** Run make(); finish and check what it made. A refused or failed result is dropped. */
  function checked(t0, make, name, opts, aka, check, extra = {}) {
    let res;
    try { res = finish(t0, make(), name, opts, extra, aka); } catch (e) { if (e instanceof KernelError && e.vars && e.vars.cause === 'not_solid') throw no('empty'); throw e; }
    try { check(entry(res.solid)); } catch (e) { try { drop(entry(res.solid)); } catch (_) { /* gone */ } throw e; }
    return res;
  }

  /** The source's shells as sets of face indices (faces joined by a shared edge). */
  function shellsOf(topo) {
    const root = topo.faces.map((_, i) => i), find = (i) => (root[i] === i ? i : (root[i] = find(root[i]))), at = new Map();
    topo.faces.forEach((f, i) => { for (const l of f.loops) for (const c of l) { const e = Math.abs(c) - 1; if (at.has(e)) root[find(i)] = find(at.get(e)); else at.set(e, i); } });
    const out = new Map();
    topo.faces.forEach((_, i) => { const r = find(i); if (!out.has(r)) out.set(r, []); out.get(r).push(i); });
    return [...out.values()];
  }
  /** The solid one shell of the topology bounds (turned over when it bounded a void). */
  function shellSolid(topo, faces, flip) {
    const fs = faces.map((i) => topo.faces[i]).map((f) => ({ name: f.name, s: f.s, out: flip ? -f.out : f.out, loops: flip ? f.loops.map((l) => l.map((c) => -c).reverse()) : f.loops }));
    const usedE = [...new Set(fs.flatMap((f) => f.loops.flat().map((c) => Math.abs(c) - 1)))].sort((x, y) => x - y);
    const usedV = [...new Set(usedE.flatMap((i) => topo.edges[i].v))].sort((x, y) => x - y);
    const eAt = new Map(usedE.map((i, k) => [i, k + 1])), vAt = new Map(usedV.map((i, k) => [i, k]));
    return call('importSolid', {
      vertices: usedV.map((i) => topo.vertices[i]),
      edges: usedE.map((i) => { const { c, t, v } = topo.edges[i]; return { c, t, v: v.map((x) => vAt.get(x)) }; }),
      faces: fs.map((f) => ({ ...f, loops: f.loops.map((l) => l.map((c) => Math.sign(c) * eAt.get(Math.abs(c) - 1))) })),
    }).solid;
  }

  /** A solid with voids offset shell by shell: the outside by d, each void's own solid by -d, then the voids cut out again. */
  function byShells(src, d, round, tag) {
    const topo = topoOf(src), shells = shellsOf(topo);
    if (shells.length < 2) return null;
    const boxes = shells.map((s) => { const lo = [1e300, 1e300, 1e300], hi = [-1e300, -1e300, -1e300]; for (const i of s) { const p = topo.faces[i].at; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } } return len(sub(hi, lo)); });
    const outer = boxes.indexOf(Math.max(...boxes));
    const made = [], held = [];
    // each shell is a solid of its own and is offset every way a whole solid is (and checked against that shell)
    const offsetOf = (faces, flip, by) => {
      // the shell copied inside the kernel where it can be (its faces keep their own surfaces); else written out and read back
      let h = null;
      if (K.has && K.has('shellBody')) { try { h = call('shellBody', src.h, faces).solid; } catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; } }
      const part = adopt(h === null ? shellSolid(topo, faces, flip) : h, src.name); held.push(part);
      const res = offset(0, part, by, round ? 'round' : 'sharp', tag, { measure: false });
      const got = entry(res.solid); held.push(got);
      return got.h;
    };
    try {
      let out = offsetOf(shells[outer], false, d);
      for (let i = 0; i < shells.length; i++) if (i !== outer) { out = call('boolean', out, offsetOf(shells[i], true, -d), 1, false).solid; made.push(out); }
      made.splice(made.indexOf(out), 1);
      return out;
    } finally {
      for (const h of made) try { call('dispose', h); } catch (_) { /* gone */ }
      for (const e of held) try { drop(e); } catch (_) { /* gone */ }
    }
  }

  /** The whole solid offset by d, corners 'round' (every point within, or at least, |d|) or 'sharp' (faces extended). */
  function offset(t0, s, d, corners, tag, opts) {
    if (!(isNum(d) && d !== 0)) throw fail('distance');
    const round = corners !== 'sharp';
    const ways = [
      ['kernel', () => call('offsetBrep', s.h, d, !round, tag).solid],
      ['shells', () => { const h = byShells(s, d, round, tag); if (h === null) throw no('kernel'); return h; }],
      // a turned or extruded body: the same offset worked in its section
      ['section', bySection(() => profile.offset(s.h, topoLiteOf(s), d, !round, tag))],
    ];
    // a convex body with flat faces, sharp or shrunk (shrunk, it has no corner to round): what lies behind every one of its
    // planes moved by d
    if ((!round || d < 0) && typeof K.planes === 'function') ways.push(['planes', () => { const h = K.planes(s, d); if (h === null) throw no('kernel'); return h; }]);
    // grown with round corners: the sharp offset, then every edge it has that the source's grew into rounded by d
    if (round && d > 0) ways.push(['filleted', () => {
      const sharp = call('offsetBrep', s.h, d, true, tag).solid;
      try { return call('fillet', sharp, edgesConvex(sharp), d, 1, tag).solid; } finally { call('dispose', sharp); }
    }]);
    // a convex body grown: written from its topology, face by face, tube by tube and corner by corner
    if (round && d > 0) ways.push(['written', () => {
      const t = roundGrown(topoLiteOf(s), d);
      if (!t) throw no('kernel');
      return call('importSolid', t).solid;
    }]);
    let first = null;
    for (const [way, make] of ways) {
      try { return checked(t0, make, s.name, opts, s.aka, (r) => checkOffset(s, r, d, round), { offset: d, corners: round ? 'round' : 'sharp', way }); }
      catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; first = first || e; }
    }
    // a model far above the sizes the kernel's tolerances are made for (scale.js): the same offset asked of a copy scaled to the
    // working size (a power of two), scaled back, and checked against the source at its own size like any other way
    if (!opts.scaledFrom && typeof K.module().scaled === 'function') {
      const E = call('modelExtent', s.h).size, k = E > WORK_OVER ? 2 ** Math.round(Math.log2(WORK_SIZE / E)) : 1;
      if (k < 1) {
        try {
          return checked(t0, () => {
            const small = adopt(call('scaled', s.h, k).solid, s.name);
            let got = null;
            try { got = entry(offset(0, small, d * k, corners, tag, { measure: false, scaledFrom: k }).solid); return call('scaled', got.h, 1 / k).solid; }
            finally { for (const x of [small, got]) if (x) try { drop(x); } catch (_) { /* gone */ } }
          }, s.name, opts, s.aka, (r) => checkOffset(s, r, d, round), { offset: d, corners: round ? 'round' : 'sharp', way: 'scaled', scale: k });
        } catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; }
      }
    }
    throw first;
  }

  /** The edges of a solid with flat faces only (others: not tried). */
  function edgesConvex(h) {
    const t = call('topology', h, false);
    if (t.faces.some((f) => f.s.kind !== 'plane')) throw no('kernel');
    return t.edges.map((_, i) => i);
  }

  /**
   * A wall as the source less its cavity (inward, t > 0), or the grown source less the source (outward, t < 0). Every face keeps
   * a wall of t (or its own thickness, `own`: Map face index -> t); the faces in `open` are not walls. Corners sharp.
   */
  function wall(t0, s, open, t, own, tag, opts) {
    const faces = allFaces(s), inward = t > 0, a = Math.abs(t);
    const kept = faces.filter((i) => !open.includes(i)), thick = (i) => (own.has(i) ? own.get(i) : a);
    if (!kept.length) throw fail('open');
    const attempts = [];
    const all = (dist) => ({ idx: [...own.keys(), ...open], by: [...own.values(), ...open.map(() => dist)] });
    if (!open.length && !own.size) attempts.push(() => call('offsetBrep', s.h, -t, true, tag).solid);
    // where the kernel rounds nothing, its round offset is the sharp one (and it can do apexes the extended one cannot)
    if (!open.length && !own.size) attempts.push(() => {
      const r = call('offsetBrep', s.h, -t, false, tag).solid;
      if (call('topology', r, false).faces.some((f) => f.name.startsWith(tag + '.blend'))) { call('dispose', r); throw no('round'); }
      return r;
    });
    const deep = Math.max(a, ...own.values());
    if (open.length || own.size) for (const dist of open.length ? [-deep, -deep * 1.5, -deep * 3] : [0]) {
      const { idx, by } = all(inward ? dist : -dist);
      attempts.push(() => call('offsetWall', s.h, -t, idx, by, tag).solid);
    }
    const known = attempts.length;
    let first = null;
    for (const cavity of attempts) {
      let c = null, h = null;
      try {
        c = cavity();
        call('topology', c, false).faces.forEach((f, i) => call('setFaceName', c, i, `${tag}.${inward ? 'inner' : 'outer'}:${f.name}`));
        const make = () => (inward ? call('boolean', s.h, c, 1, false).solid : call('boolean', c, s.h, 1, false).solid);
        return checked(t0, make, s.name, opts, s.aka, (r) => checkWall(s, r, kept, thick, inward), { wall: t, way: 'cut' });
      } catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; first = first || e; }
      finally { if (c !== null) try { call('dispose', c); } catch (_) { /* gone */ } }
    }
    // a turned or extruded body: the wall worked in its section (the faces that cross or close up trimmed exactly)
    try {
      const make = bySection(() => profile.wall(s.h, topoLiteOf(s), open, thick, inward, tag));
      return checked(t0, make, s.name, opts, s.aka, (r) => checkWall(s, r, kept, thick, inward), { wall: t, way: 'section' });
    } catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; first = first || e; }
    throw first;
  }

  /** The distance from p to the whole surface a plane, sphere or cylinder record names (others: no answer). */
  function beside(r, p) {
    if (r.kind === 'plane') { const n = r.n, l = len(n); return Math.abs((p[0] - r.o[0]) * n[0] + (p[1] - r.o[1]) * n[1] + (p[2] - r.o[2]) * n[2]) / l; }
    if (r.kind === 'sphere') return Math.abs(len(sub(p, r.o)) - r.r);
    if (r.kind === 'cylinder') { const l = len(r.z), z = r.z.map((v) => v / l), q = sub(p, r.o), h = q[0] * z[0] + q[1] * z[1] + q[2] * z[2]; return Math.abs(len([q[0] - h * z[0], q[1] - h * z[1], q[2] - h * z[2]]) - r.r); }
    return Infinity;
  }

  /**
   * Checks of a wall: closed; every point of the result is on the source or keeps its distance from every kept face (the wall is
   * nowhere thinner than asked); every point a face's thickness along its normal, keeping that distance from all kept faces and
   * clear of the source's boundary, is on the result (the wall is nowhere thicker).
   */
  function checkWall(src, res, kept, thick, inward, seam = 0) {
    const open = allFaces(src).filter((i) => !kept.includes(i));
    const S = samples(meshOf(src));
    const rm = meshOf(res), R = samples(rm, 600);
    // (seam: open edges the mesh may keep. The kernel's own shell of a solid lying on the Front plane is sound and measures right, yet
    // the mesher leaves one edge of it apart at every chord; the walls are checked all the same)
    const c = meshCheck(rm);
    if (!c.closed && !(c.openEdges <= seam && !c.flippedEdges)) throw no('open');
    const v = c.volume;
    const size = sizeOf(S.verts), slack = Math.max(1e-4, size * 2e-6);
    // an offset face of a plane, sphere or cylinder lies on that surface moved by the face's thickness, not merely near it (an
    // inner sphere came back as a fitted surface a thousandth off and passed the looser checks)
    {
      const names = call('topology', res.h, false).faces.map((f) => f.name), source = topoOf(src).faces, P = rm.positions;
      const twin = names.map((name) => { const m = /\.(?:inner|outer):(.*)$/.exec(name || ''); const k = m ? source.findIndex((f) => f.name === m[1]) : -1; return k >= 0 && kept.includes(k) && beside(source[k].s, [0, 0, 0]) !== Infinity ? k : -1; });
      for (let t = 0; t < rm.triFace.length; t++) {
        const k = twin[rm.triFace[t]];
        if (k < 0) continue;
        for (let j = 0; j < 3; j++) { const i = 3 * rm.indices[3 * t + j], off = Math.abs(beside(source[k].s, [P[i], P[i + 1], P[i + 2]]) - thick(k)); if (off > slack) throw no('not_offset', { distance: off }); }
      }
    }
    // an outward wall's rim lies in the opening's surface beyond the source, nearer the walls than the thickness
    const rim = new Set();
    if (!inward) {
      const names = call('topology', res.h, false).faces.map((f) => f.name), P = rm.positions;
      for (let k = 0; k < rm.triFace.length; k++) if (/\.rim/.test(names[rm.triFace[k]])) for (let j = 0; j < 3; j++) { const v = rm.indices[3 * k + j]; rim.add([P[3 * v], P[3 * v + 1], P[3 * v + 2]].join()); }
    }
    const onSource = nearest(src, R.verts), toKept = distances(src, kept, R.verts);
    R.verts.forEach((p, i) => {
      if (onSource[i] <= slack || rim.has(p.join())) return;
      const short = Math.max(...toKept[i].map((x, k) => thick(kept[k]) - x));
      if (short > slack) throw no('thin', { short });
    });
    // no more of it either: a point off the source lies within a kept face's thickness of that face's whole surface (a sharp
    // corner is at that distance of each surface it joins). Asked only where every kept surface is one that can be measured.
    const whole = kept.map((i) => topoOf(src).faces[i].s);
    if (whole.every((f) => f.kind === 'plane' || f.kind === 'sphere' || f.kind === 'cylinder')) {
      R.verts.forEach((p, i) => {
        if (onSource[i] <= slack || rim.has(p.join())) return;
        const over = Math.min(...whole.map((f, k) => beside(f, p) - thick(kept[k])));
        if (over > slack + thick(kept[0]) * 0.01) throw no('thick', { over });
      });
    }
    // an inward wall's rim is what is left of the opened faces: a rim that lies anywhere else closes the wall short of them
    // (flat openings are left as the kernel closes them: there the opened face itself bounds the cavity)
    if (inward && open.some((i) => topoOf(src).faces[i].s.kind !== 'plane')) {
      const names = call('topology', res.h, false).faces.map((f) => f.name), P = rm.positions, I = rm.indices, mids = [];
      for (let k = 0; k < rm.triFace.length; k++) if (/\.rim/.test(names[rm.triFace[k]])) mids.push([0, 1, 2].map((c) => (P[3 * I[3 * k] + c] + P[3 * I[3 * k + 1] + c] + P[3 * I[3 * k + 2] + c]) / 3));
      // (the opening's whole surface, past the face's own bounds: a rim may run on where a rounded edge was)
      const some = thin(mids, 300), d = some.length ? distances(src, open, some) : [], surf = topoOf(src).faces;
      some.forEach((p, i) => {
        const off = Math.min(...open.map((f, k) => Math.min(d[i][k], beside(surf[f].s, p))));
        if (off > slack + size * 2e-3) throw no('rim', { distance: off });
      });
    }
    // the kept faces themselves still bound the result: a wall is the source with material taken from behind them (or added
    // before them), so a result without one of them is not that wall (seen: the cavity handed out in place of the wall, the
    // Boolean having kept the wrong side; it passed every check above)
    {
      const on = thin(S.tris.filter((t) => kept.includes(t.face)).map((t) => t.p), 300);
      if (on.length) for (const x of nearest(res, on)) if (x > slack + size * 1e-3) throw no('face_lost', { distance: x });
    }
    const want = [], of = [];
    for (const t of S.tris) {
      if (!kept.includes(t.face)) continue;
      const by = (inward ? -1 : 1) * thick(t.face);
      want.push([0, 1, 2].map((k) => t.p[k] + by * t.n[k])); of.push(t.face);
    }
    if (want.length) {
      // a triangle's middle lies off a curved face by the mesh's sag, which on a large face with a thin wall is more than the
      // band below allows (no point was owed then, and a solid with no cavity at all passed): each point is set at the
      // thickness from its own face, along the same normal
      {
        const first = distances(src, kept, want), n = S.tris.filter((t) => kept.includes(t.face));
        want.forEach((p, i) => { const off = thick(of[i]) - first[i][kept.indexOf(of[i])], dir = inward ? -1 : 1; if (Math.abs(off) < 0.25 * thick(of[i])) for (let k = 0; k < 3; k++) p[k] += dir * off * n[i].n[k]; });
      }
      const dk = distances(src, kept, want), da = nearest(src, want);
      // an outward wall ends where it meets the openings' surfaces, which run on past their faces: near an opening nothing is owed
      const near = !inward && open.length ? distances(src, open, want).map((row, i) => Math.min(...row) <= thick(of[i]) * 1.01) : [];
      // (inward) a point beyond an opening is no part of the solid: nothing is owed there
      const within = inward && open.length ? insideMesh(S.mesh, want) : null;
      const owed = want.filter((_, i) => !near[i] && (!within || within[i]) && da[i] > slack + thick(of[i]) * 0.02 && dk[i].every((x, k) => x >= thick(kept[k]) * 0.997 - slack) && Math.abs(dk[i][kept.indexOf(of[i])] - thick(of[i])) < thick(of[i]) * 0.003 + slack);
      if (owed.length) for (const [i, x] of nearest(res, owed).entries()) if (x > slack + Math.max(...kept.map(thick)) * 0.01) throw no('missing', { distance: x });
    }
    if (!(v > 0) || (inward && !(v < closed(meshOf(src)) * (1 + 1e-6)))) throw no('empty');
  }

  /**
   * A sheet (open body) made into a solid `thickness` thick: > 0 along its faces' normals, < 0 against them; both: half each
   * way. corners 'round' or 'sharp' at the creases of a sheet of several faces.
   */
  function thicken(t0, s, thickness, both, corners, tag, opts) {
    if (!(isNum(thickness) && thickness !== 0)) throw fail('thickness');
    const round = corners === 'round', a = Math.abs(thickness), side = thickness > 0 ? 1 : -1;
    // a sphere offset inward to its center or past it is nothing the kernel's offset can carry (it stops the module): there only
    // the section is asked
    const degenerate = thickness < 0 && topoOf(s).faces.some((f) => f.s.kind === 'sphere' && f.s.r <= a * (both ? 0.5 : 1) * (1 + 1e-9));
    let base = s.h, made = null;
    try {
      if (both && !degenerate) { made = call('offsetSheet', s.h, -thickness / 2, true, tag).solid; base = made; }
      const check = (r) => checkThick(s, r, a, both, side, round);
      const ways = [];
      // (both ways) the middle step may hand back its sheet turned over: the second sign is tried and the check decides
      for (const d of degenerate ? [] : both ? [thickness, -thickness] : [thickness]) {
        ways.push(['kernel', () => checked(t0, () => call('thickenSheet', base, d, !round, tag).solid, s.name, opts, s.aka, check, { thickness, way: 'kernel' })]);
        if (round) ways.push(['filleted', () => rounded(t0, s, base, d, a, tag, opts, check)]);
      }
      const normalOf = (face) => { const hit = samples(meshOf(s), 1e9).tris.filter((x) => x.face === face); return hit.length ? { p: hit[hit.length >> 1].p, n: hit[hit.length >> 1].n } : null; };
      ways.push(['section', () => checked(t0, bySection(() => profile.thicken(s.h, topoLiteOf(s), thickness, both, round, tag, normalOf)), s.name, opts, s.aka, check, { thickness, way: 'section' })]);
      let first = degenerate ? no('degenerate') : null;
      for (const [, make] of ways) {
        try { return make(); } catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; first = first || e; }
      }
      throw first;
    } finally { if (made !== null) try { call('dispose', made); } catch (_) { /* gone */ } }
  }

  /** Round creases made as a user makes them: the sharp wall, then the kernel's fillet of radius t on every edge that lies
   *  farther from the sheet than t (the corners where extended faces met). */
  function rounded(t0, sheetEntry, base, d, t, tag, opts, check) {
    const sharp = finish(t0, call('thickenSheet', base, d, true, tag).solid, sheetEntry.name, { measure: false }, {}, sheetEntry.aka);
    try {
      const rows = edges(sharp.solid).edges, mid = rows.map((e) => e.at);
      const far = mid.length ? nearest(sheetEntry, mid) : [];
      const pick = rows.filter((_, i) => far[i] > t * (1 + 1e-3)).map((e) => e.index);
      if (!pick.length) throw no('round');
      return checked(t0, () => call('fillet', entry(sharp.solid).h, pick, t, 1, tag).solid, sheetEntry.name, opts, sheetEntry.aka, check, { thickness: d, way: 'filleted' });
    } finally { try { drop(entry(sharp.solid)); } catch (_) { /* gone */ } }
  }

  /** Checks of a thickened sheet: closed; no point farther from the sheet than a sharp corner can put it; every point the
   *  thickness along the sheet's normals that keeps that distance from the sheet is on the result, and so is the sheet's side. */
  function checkThick(sheet, res, t, both, side, round) {
    const sm = meshOf(sheet), S = samples(sm), rm = meshOf(res), R = samples(rm, 600);
    const v = closed(rm);
    const size = sizeOf(S.verts), slack = Math.max(1e-4, size * 2e-6), reach = both ? t / 2 : t;
    const most = round ? reach * (1 + 1e-3) : reach * Math.SQRT2 * 1.5;
    for (const x of nearest(sheet, R.verts)) if (x > most + slack) throw no('far', { distance: x });
    const want = [];
    for (const tri of S.tris) for (const by of both ? [t / 2, -t / 2] : [side * t]) want.push([0, 1, 2].map((k) => tri.p[k] + by * tri.n[k]));
    const d = nearest(sheet, want), owed = want.filter((_, i) => d[i] >= reach * 0.98 - slack);
    if (!owed.length) throw no('missing');
    if (owed.length) for (const x of nearest(res, owed)) if (x > slack + reach * 0.02) throw no('missing', { distance: x });
    if (!both) { const base = nearest(res, S.tris.map((x) => x.p)); if (base.some((x) => x > slack + t * 0.02)) throw no('missing'); }
    if (!(v > 0)) throw no('empty');
  }

  const done = (h, name) => { const e = adopt(h, name); e.sheet = true; return { ok: true, engine: K.id, sheet: true, solid: e.handle }; };
  /** An open body to thicken: 'extrude' { profile, direction, distance }, 'revolve' { profile, base, axis, angle }, 'planar'
   *  { profile } (closed loops in one plane; inner ones are holes), 'sew' { sheets } (handles of this engine's sheets). */
  function sheet(kind, a, curves, tag) {
    if (kind === 'extrude') return done(call('sheetExtrude', curves(a.profile), a.direction, a.distance, tag).solid, tag);
    if (kind === 'revolve') return done(call('sheetRevolve', curves(a.profile), a.base, a.axis, a.angle === undefined ? 2 * Math.PI : a.angle, tag).solid, tag);
    if (kind === 'planar') return done(call('sheetPlanar', curves(a.profile), tag).solid, tag);
    if (kind === 'sew') return done(call('sheetSew', a.sheets.map((x) => entry(x).h), tag).solid, tag);
    throw fail('kind');
  }

  /**
   * The wall worked in its section, for a kernel shell that came out with fitted (spline) faces on a turned or extruded body: the
   * section's faces are the true surfaces. Checked as any wall; null when the body is not one of the two shapes or it fails.
   */
  function exactWall(t0, s, open, t, tag, opts) {
    const inward = t > 0, a = Math.abs(t), kept = allFaces(s).filter((i) => !open.includes(i)), thick = () => a;
    let res = null;
    try {
      res = checked(t0, bySection(() => profile.wall(s.h, topoLiteOf(s), open, thick, inward, tag)), s.name, opts, s.aka, (r) => checkWall(s, r, kept, thick, inward), { wall: t, way: 'section' });
    } catch (e) { if (!(e instanceof KernelError) || e.code === 'krn.err.not_ready' || (e.vars && e.vars.cause === 'engine_crash')) throw e; return null; }
    if (res.method === 'exact') return res;
    drop(entry(res.solid));
    return null;
  }

  return { offset, wall, thicken, sheet, checkWall, checked, exactWall };
}
