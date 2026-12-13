/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf.js — the recipes behind the Shapes shelf (0.14 MW.445, lane 1). DOM-free, no imports.
 *
 * A recipe is a small pure function from sizes to a closed solid, with the list of its sizes (name, default, limits).
 * Units are the model's (metres in ModelCraft), Z up. A shape stands on the ground: lowest point at z = 0, centred on
 * x = 0 and y = 0 (a recipe that is long in one direction says so in its sizes).
 *
 *   SHAPES                         [{id, group, params:[{k, def, min, max, int}], make(p)}] in shelf order
 *   GROUPS                         group ids in shelf order: basic, flat, signs, building
 *   shapeSizes(id)                 the size list of one recipe (a copy), or null
 *   defaultSizes(id)               {k: default}
 *   clampSizes(id, sizes)          every size forced into its limits (a missing or non-number size takes the default)
 *   makeShape(id, sizes)           {pts:[[x,y,z]], faces:[[i,…]]} outward counter-clockwise polygon faces, closed; faces may
 *                                  be concave (the caller triangulates); null for an unknown id
 *   solidCheck(solid)              {closed, volume, bbox, errors:[codes]} — every edge shared by two faces in opposite
 *                                  directions, volume (signed, outward = positive), no collapsed face
 *
 * Sizes are named by code (width, height, depth, size, thickness, points, sides …); the app words them through its lang
 * files. Letters and digits go through text3d.js and are not here.
 */

const TAU = Math.PI * 2;
const L = (k, def, min = 0.001, max = 1000) => ({ k, def, min, max });
const N = (k, def, min, max) => ({ k, def, min, max, int: true });
const R = (k, def, min, max) => ({ k, def, min, max });   // a ratio

/* ---------- building blocks ---------- */

const area2 = (loop) => { let a = 0; for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
const ccw = (loop) => (area2(loop) < 0 ? loop.slice().reverse() : loop);
const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const circle = (r, n, phase = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(phase + (TAU * i) / n), r * Math.sin(phase + (TAU * i) / n)]);

/** Scale and move a 2D outline so its box is w x h, centred on x = 0, lowest y = 0. */
function fit(loop, w, h) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of loop) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const sx = w / (x1 - x0 || 1), sy = h / (y1 - y0 || 1), cx = (x0 + x1) / 2;
  return loop.map(([x, y]) => [(x - cx) * sx, (y - y0) * sy]);
}

/** A closed outline (any simple polygon) pushed up from z = 0 to z = h. */
function extrude(loop, h) {
  const P = ccw(loop), n = P.length, pts = [], faces = [];
  P.forEach(([x, y]) => pts.push([x, y, 0]));
  P.forEach(([x, y]) => pts.push([x, y, h]));
  faces.push(Array.from({ length: n }, (_, i) => n - 1 - i));   // bottom, facing down
  faces.push(Array.from({ length: n }, (_, i) => n + i));       // top
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([i, j, n + j, n + i]); }
  return { pts, faces };
}

/** An outline drawn in x (across) and z (up), pushed through y from -d/2 to d/2: its lowest point at z = 0. */
function extrudeXZ(loop, d) {
  const s = extrude(loop, d);
  // (x, y, z) from the z-extrusion becomes (x, z - d/2, y): a mirror, so every face is turned round
  return { pts: s.pts.map(([x, y, z]) => [x, z - d / 2, y]), faces: s.faces.map((f) => f.slice().reverse()) };
}

/**
 * A solid of revolution about the z axis. `prof` is the outline in (r, z), walked counter-clockwise with r >= 0 (up on the
 * outside); with `closed` false it starts and ends on the axis (r = 0), with `closed` true it is a ring (a tube, a torus).
 */
function revolve(prof, n, { closed = false, phase = 0 } = {}) {
  const pts = [], idx = [];
  for (const [r, z] of prof) {
    if (r <= 1e-12) { idx.push(pts.length); pts.push([0, 0, z]); } else {
      const base = pts.length;
      for (let k = 0; k < n; k++) pts.push([r * Math.cos(phase + (TAU * k) / n), r * Math.sin(phase + (TAU * k) / n), z]);
      idx.push(base);
    }
  }
  const ring = (i) => prof[i][0] > 1e-12, faces = [];
  const at = (i, k) => (ring(i) ? idx[i] + (k % n) : idx[i]);
  const seg = (a, b) => {
    for (let k = 0; k < n; k++) {
      if (ring(a) && ring(b)) faces.push([at(a, k), at(a, k + 1), at(b, k + 1), at(b, k)]);
      else if (ring(a)) faces.push([at(a, k), at(a, k + 1), at(b, 0)]);
      else if (ring(b)) faces.push([at(a, 0), at(b, k + 1), at(b, k)]);
    }
  };
  for (let i = 0; i + 1 < prof.length; i++) seg(i, i + 1);
  if (closed) seg(prof.length - 1, 0);
  return { pts, faces };
}

/** A flat frame between an outer and an inner outline of the same number of corners (both counter-clockwise), height h. */
function frame(outer, inner, h) {
  const O = ccw(outer), I = ccw(inner), n = O.length, pts = [], faces = [];
  O.forEach(([x, y]) => pts.push([x, y, 0]));
  I.forEach(([x, y]) => pts.push([x, y, 0]));
  O.forEach(([x, y]) => pts.push([x, y, h]));
  I.forEach(([x, y]) => pts.push([x, y, h]));
  const o0 = 0, i0 = n, o1 = 2 * n, i1 = 3 * n;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    faces.push([o1 + k, o1 + j, i1 + j, i1 + k]);   // top
    faces.push([o0 + k, i0 + k, i0 + j, o0 + j]);   // bottom
    faces.push([o0 + k, o0 + j, o1 + j, o1 + k]);   // outside
    faces.push([i0 + j, i0 + k, i1 + k, i1 + j]);   // the hole's wall, facing in
  }
  return { pts, faces };
}

const frameXZ = (outer, inner, d) => {
  const s = frame(outer, inner, d);
  return { pts: s.pts.map(([x, y, z]) => [x, z - d / 2, y]), faces: s.faces.map((f) => f.slice().reverse()) };
};

const rrect = (w, h, r, seg = 8) => {   // a rectangle with round corners, centred on x = 0, lowest y = 0
  r = Math.min(r, w / 2, h / 2);
  if (r <= 1e-9) return [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
  return [...arc(w / 2 - r, r, r, r, -Math.PI / 2, 0, seg), ...arc(w / 2 - r, h - r, r, r, 0, Math.PI / 2, seg), ...arc(-w / 2 + r, h - r, r, r, Math.PI / 2, Math.PI, seg), ...arc(-w / 2 + r, r, r, r, Math.PI, 1.5 * Math.PI, seg)];
};

const SEG = 48;   // sides of a round shape

/* ---------- the recipes ---------- */

const defs = [];
/* A size with a direction can be dragged in the view (MW.608): dir 'x' | 'y' | 'z' | 'r' (outwards from the shape's own
 * axis) and `half`: true when the size is measured across the middle (a width is twice the way the handle is from the middle). */
const DIRS = { width: ['x', 1], size: ['x', 1], run: ['x', 1], depth: ['y', 1], length: ['y', 1], height: ['z', 0], thickness: ['z', 0], radius: ['r', 0] };
const withDir = (q) => { const d = DIRS[q.k]; return d && !q.dir ? { ...q, dir: d[0], half: !!d[1] } : q; };
const add = (id, group, params, make) => defs.push({ id, group, params: params.map(withDir), make });

// basic
add('box', 'basic', [L('width', 1), L('depth', 1), L('height', 1)], (p) => extrude([[-p.width / 2, -p.depth / 2], [p.width / 2, -p.depth / 2], [p.width / 2, p.depth / 2], [-p.width / 2, p.depth / 2]], p.height));
add('cylinder', 'basic', [L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], [p.radius, 0], [p.radius, p.height], [0, p.height]], SEG));
add('cone', 'basic', [L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], [p.radius, 0], [0, p.height]], SEG));
add('sphere', 'basic', [L('radius', 0.5)], (p) => revolve(arc(0, p.radius, p.radius, p.radius, -Math.PI / 2, Math.PI / 2, 24).map(([x, z], i, a) => [i === 0 || i === a.length - 1 ? 0 : x, z]), SEG));
add('halfSphere', 'basic', [L('radius', 0.5)], (p) => revolve([[0, 0], ...arc(0, 0, p.radius, p.radius, 0, Math.PI / 2, 12).map(([x, z], i, a) => [i === a.length - 1 ? 0 : x, z])], SEG));
add('pyramid', 'basic', [L('width', 1), L('height', 1)], (p) => revolve([[0, 0], [p.width / Math.SQRT2, 0], [0, p.height]], 4, { phase: Math.PI / 4 }));
add('wedge', 'basic', [L('width', 1), L('depth', 1), L('height', 1)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height]], p.depth));
add('tube', 'basic', [L('radius', 0.5), R('wall', 0.2, 0.02, 0.9), L('height', 1)], (p) => frame(circle(p.radius, SEG), circle(p.radius * (1 - p.wall), SEG), p.height));
add('torus', 'basic', [L('radius', 0.5), R('ratio', 0.25, 0.05, 0.95)], (p) => { const r = p.radius * p.ratio, Rr = p.radius - r; return revolve(arc(Rr, r, r, r, -Math.PI / 2, 1.5 * Math.PI, 16).slice(0, -1), SEG, { closed: true }); });
add('prism', 'basic', [N('sides', 6, 3, 64), L('radius', 0.5), L('height', 1)], (p) => extrude(circle(p.radius, p.sides, Math.PI / 2), p.height));
add('capsule', 'basic', [L('radius', 0.25), L('length', 1, 0.002, 1000)], (p) => {
  const r = p.radius, len = Math.max(p.length, 2 * r + 1e-6);
  const top = arc(0, len - r, r, r, 0, Math.PI / 2, 10).map(([x, z], i, a) => [i === a.length - 1 ? 0 : x, z]);
  const bot = arc(0, r, r, r, -Math.PI / 2, 0, 10).map(([x, z], i) => [i === 0 ? 0 : x, z]);
  return revolve([...bot, ...top], SEG);
});
add('frustum', 'basic', [L('radius', 0.5), R('top', 0.5, 0.05, 0.95), L('height', 1)], (p) => revolve([[0, 0], [p.radius, 0], [p.radius * p.top, p.height], [0, p.height]], SEG));
add('bipyramid', 'basic', [N('sides', 4, 3, 64), L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], [p.radius, p.height / 2], [0, p.height]], p.sides));
add('bowl', 'basic', [L('radius', 0.5), R('wall', 0.1, 0.02, 0.5)], (p) => {
  const ro = p.radius, ri = ro * (1 - p.wall), outer = arc(0, ro, ro, ro, -Math.PI / 2, 0, 12), inner = arc(0, ro, ri, ri, 0, -Math.PI / 2, 12);
  // out along the underside, up the outer wall to the rim, down the inside to the centre of the floor
  return revolve([[0, 0], ...outer.slice(1), ...inner.slice(0, -1), [0, ro - ri]], SEG);
});
add('spindle', 'basic', [L('radius', 0.3), L('height', 1)], (p) => revolve([[0, 0], ...arc(0, 0, p.radius, p.height / 2, -Math.PI / 2, Math.PI / 2, 14).slice(1, -1).map(([x, z]) => [x, z + p.height / 2]), [0, p.height]], SEG));

// flat-based (an outline pushed up by a thickness)
const flat = (id, params, loop) => add(id, 'flat', [...params, L('thickness', 0.2)], (p) => extrude(loop(p), p.thickness));
flat('star', [N('points', 5, 3, 24), L('size', 1), R('inner', 0.45, 0.15, 0.9)], (p) => {
  const pts = [], R0 = p.size / 2;
  for (let i = 0; i < p.points * 2; i++) { const a = Math.PI / 2 + (Math.PI * i) / p.points, r = i % 2 ? R0 * p.inner : R0; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
  return pts;
});
add('ring', 'flat', [L('size', 1), R('wall', 0.25, 0.03, 0.9), L('thickness', 0.2)], (p) => frame(circle(p.size / 2, SEG), circle((p.size / 2) * (1 - p.wall), SEG), p.thickness));
add('ovalRing', 'flat', [L('width', 1.4), L('height', 1), R('wall', 0.25, 0.03, 0.9), L('thickness', 0.2)], (p) => frame(arc(0, 0, p.width / 2, p.height / 2, 0, TAU, SEG).slice(0, -1), arc(0, 0, (p.width / 2) * (1 - p.wall), (p.height / 2) * (1 - p.wall), 0, TAU, SEG).slice(0, -1), p.thickness));
flat('heart', [L('width', 1), L('height', 0.9)], (p) => fit(Array.from({ length: 72 }, (_, i) => { const t = (TAU * i) / 72; return [16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]; }), p.width, p.height));
flat('arrow', [L('width', 1.4), L('height', 0.8), R('shaft', 0.4, 0.1, 0.8)], (p) => {
  const w = p.width, h = p.height, s = (h * p.shaft) / 2;   // the head starts 60% of the way along
  const neck = w * 0.1;
  return fit([[-w / 2, h / 2 - s], [neck, h / 2 - s], [neck, 0], [w / 2, h / 2], [neck, h], [neck, h / 2 + s], [-w / 2, h / 2 + s]], w, h);
});
flat('cross', [L('size', 1), R('arm', 0.33, 0.1, 0.8)], (p) => {
  const a = (p.size * p.arm) / 2, s = p.size / 2;
  return [[-a, 0], [a, 0], [a, s - a], [s, s - a], [s, s + a], [a, s + a], [a, 2 * s], [-a, 2 * s], [-a, s + a], [-s, s + a], [-s, s - a], [-a, s - a]];
});
flat('gear', [N('teeth', 12, 6, 60), L('size', 1), R('tooth', 0.18, 0.05, 0.4)], (p) => {
  const pts = [], ro = p.size / 2, rr = ro * (1 - p.tooth), pitch = TAU / p.teeth;
  for (let i = 0; i < p.teeth; i++) { const a = i * pitch; for (const [f, r] of [[0, rr], [0.15, ro], [0.45, ro], [0.6, rr]]) pts.push([r * Math.cos(a + f * pitch), r * Math.sin(a + f * pitch)]); }
  return pts;
});
flat('drop', [L('width', 0.7), L('height', 1)], (p) => fit(Array.from({ length: 64 }, (_, i) => { const t = (TAU * i) / 64; return [Math.sin(t) * Math.sin(t / 2), Math.cos(t)]; }), p.width, p.height));
flat('crescent', [L('size', 1), R('thickness_ratio', 0.55, 0.45, 0.9)], (p) => {
  const Ro = 1, rho = 0.8, t = p.thickness_ratio, d = rho - Ro * (1 - t);
  const xs = (d * d + Ro * Ro - rho * rho) / (2 * d), ys = Math.sqrt(Math.max(0, Ro * Ro - xs * xs));
  const a0 = Math.atan2(ys, xs), pb = Math.atan2(ys, xs - d), pa = -pb;
  const outer = arc(0, 0, Ro, Ro, a0, TAU - a0, 40), inner = arc(d, 0, rho, rho, pa, pb - TAU, 40);
  return fit([...outer.slice(0, -1), ...inner.slice(0, -1)], p.size, p.size);
});
flat('bubble', [L('width', 1.2), L('height', 0.9), R('tail', 0.25, 0.1, 0.5)], (p) => {
  const th = p.height * p.tail, bh = p.height - th, body = rrect(p.width, bh, bh * 0.3, 6).map(([x, y]) => [x, y + th]);
  // the tail drops from the bottom edge near the left; the bottom edge runs left to right in a counter-clockwise outline
  const bottom = body.filter(([, y]) => Math.abs(y - th) < 1e-9);
  const xL = bottom.reduce((m, [x]) => Math.min(m, x), Infinity), xR = bottom.reduce((m, [x]) => Math.max(m, x), -Infinity);
  const t0 = xL + (xR - xL) * 0.18, t1 = t0 + (xR - xL) * 0.16, out = [];
  let done = false;
  for (let i = 0; i < body.length; i++) {
    out.push(body[i]);
    const nx = body[(i + 1) % body.length];
    if (!done && Math.abs(body[i][1] - th) < 1e-9 && Math.abs(nx[1] - th) < 1e-9 && nx[0] > body[i][0] && body[i][0] <= t0 && nx[0] >= t1) { out.push([t0, th], [t0 - (t1 - t0) * 0.2, 0], [t1, th]); done = true; }
  }
  return out;
});
flat('roundedRect', [L('width', 1.2), L('height', 0.8), R('corner', 0.25, 0.02, 0.5)], (p) => rrect(p.width, p.height, Math.min(p.width, p.height) * p.corner));
flat('ellipse', [L('width', 1.4), L('height', 1)], (p) => arc(0, p.height / 2, p.width / 2, p.height / 2, 0, TAU, SEG).slice(0, -1));
flat('semicircle', [L('width', 1)], (p) => arc(0, 0, p.width / 2, p.width / 2, 0, Math.PI, 32));
flat('trapezoid', [L('width', 1.2), L('height', 0.7), R('top', 0.5, 0.05, 0.95)], (p) => [[-p.width / 2, 0], [p.width / 2, 0], [(p.width * p.top) / 2, p.height], [(-p.width * p.top) / 2, p.height]]);
flat('lShape', [L('width', 1), L('height', 1), R('arm', 0.35, 0.1, 0.9)], (p) => { const a = p.width * p.arm, b = p.height * p.arm; return [[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, b], [-p.width / 2 + a, b], [-p.width / 2 + a, p.height], [-p.width / 2, p.height]]; });
flat('tShape', [L('width', 1), L('height', 1), R('arm', 0.3, 0.1, 0.8)], (p) => { const a = (p.width * p.arm) / 2, b = p.height * p.arm; return [[-a, 0], [a, 0], [a, p.height - b], [p.width / 2, p.height - b], [p.width / 2, p.height], [-p.width / 2, p.height], [-p.width / 2, p.height - b], [-a, p.height - b]]; });
flat('uShape', [L('width', 1), L('height', 1), R('arm', 0.3, 0.1, 0.45)], (p) => { const a = p.width * p.arm, b = p.height * p.arm; return [[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height], [p.width / 2 - a, p.height], [p.width / 2 - a, b], [-p.width / 2 + a, b], [-p.width / 2 + a, p.height], [-p.width / 2, p.height]]; });
flat('chevron', [L('width', 1), L('height', 1), R('arm', 0.3, 0.1, 0.6)], (p) => { const a = p.height * p.arm; return [[-p.width / 2, 0], [0, p.height - a], [p.width / 2, 0], [p.width / 2, a], [0, p.height], [-p.width / 2, a]]; });
flat('bolt', [L('width', 0.6), L('height', 1)], (p) => fit([[0.1, 1], [-0.45, 0.1], [-0.05, 0.1], [-0.2, -1], [0.45, -0.05], [0.05, -0.05], [0.25, 1]], p.width, p.height));
flat('diamond', [L('width', 0.8), L('height', 1.2)], (p) => [[0, 0], [p.width / 2, p.height / 2], [0, p.height], [-p.width / 2, p.height / 2]]);

// building
add('stairs', 'building', [N('steps', 5, 2, 40), L('width', 1), L('run', 2), L('height', 1)], (p) => {
  const loop = [[-p.run / 2, 0]], dx = p.run / p.steps, dz = p.height / p.steps;
  for (let i = 0; i < p.steps; i++) loop.push([-p.run / 2 + i * dx, (i + 1) * dz], [-p.run / 2 + (i + 1) * dx, (i + 1) * dz]);
  loop.push([p.run / 2, 0]);
  return extrudeXZ(loop.filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-12), p.width);
});
add('arch', 'building', [L('width', 2), L('height', 2.5), L('depth', 0.4), R('opening', 0.5, 0.1, 0.9)], (p) => {
  const ri = Math.min((p.width * p.opening) / 2, p.height * 0.8), c = p.height * 0.8 - ri;   // the opening's crown stays under the top
  const loop = [[-p.width / 2, 0], [-ri, 0], [-ri, c], ...arc(0, c, ri, ri, Math.PI, 0, 20).slice(1, -1), [ri, c], [ri, 0], [p.width / 2, 0], [p.width / 2, p.height], [-p.width / 2, p.height]];
  return extrudeXZ(loop, p.depth);
});
add('roof', 'building', [L('width', 2), L('length', 3), L('height', 1)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [0, p.height]], p.length));
add('wallOpening', 'building', [L('width', 3), L('height', 2.5), L('depth', 0.2), R('opening', 0.35, 0.1, 0.8)], (p) => {
  const ow = p.width * p.opening, oh = p.height * 0.5, ox0 = -ow / 2, oz0 = p.height * 0.3;
  return frameXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height], [-p.width / 2, p.height]], [[ox0, oz0], [ox0 + ow, oz0], [ox0 + ow, oz0 + oh], [ox0, oz0 + oh]], p.depth);
});
add('column', 'building', [L('radius', 0.25), L('height', 3)], (p) => {
  const r = p.radius, h = p.height, b = Math.min(h * 0.08, r), c = Math.min(h * 0.08, r);
  return revolve([[0, 0], [r * 1.5, 0], [r * 1.5, b], [r, b * 1.6], [r, h - c * 1.6], [r * 1.5, h - c], [r * 1.5, h], [0, h]], SEG);
});
add('ziggurat', 'building', [N('levels', 4, 2, 20), L('width', 2), L('height', 1.5)], (p) => steppedPyramid(p.levels, p.width, p.height));
add('iBeam', 'building', [L('width', 0.3), L('height', 0.5), L('length', 3), R('web', 0.2, 0.05, 0.6)], (p) => {
  const f = p.height * 0.12, w = (p.width * p.web) / 2;
  return extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, f], [w, f], [w, p.height - f], [p.width / 2, p.height - f], [p.width / 2, p.height], [-p.width / 2, p.height], [-p.width / 2, p.height - f], [-w, p.height - f], [-w, f], [-p.width / 2, f]], p.length);
});

// 0.15 MW.608: 22 more ready shapes (egg … squareFrustum); the plain outlines in the new group "signs"
const centred = (loop) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of loop) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return loop.map(([x, y]) => [x - (x0 + x1) / 2, y - (y0 + y1) / 2]); };
const flatIn = (group, id, params, loop) => add(id, group, [...params, L('thickness', 0.2)], (p) => extrude(loop(p), p.thickness));
add('egg', 'basic', [L('radius', 0.35), L('height', 1)], (p) => revolve(Array.from({ length: 25 }, (_, i) => { const t = -Math.PI / 2 + (Math.PI * i) / 24; return [i === 0 || i === 24 ? 0 : p.radius * Math.cos(t) * (1 - 0.22 * Math.sin(t)), (p.height * (1 + Math.sin(t))) / 2]; }), SEG));
add('paraboloid', 'basic', [L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], ...Array.from({ length: 16 }, (_, i) => [p.radius * Math.sqrt((i + 1) / 16), (p.height * (i + 1)) / 16]), [0, p.height]], SEG));
add('halfTube', 'basic', [L('radius', 0.5), R('wall', 0.2, 0.02, 0.9), L('height', 1)], (p) => extrude(centred([...arc(0, 0, p.radius, p.radius, 0, Math.PI, 24), ...arc(0, 0, p.radius * (1 - p.wall), p.radius * (1 - p.wall), Math.PI, 0, 24)]), p.height));
add('roundWedge', 'basic', [L('width', 1), L('depth', 1), L('height', 1)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], ...arc(-p.width / 2, 0, p.width, p.height, 0, Math.PI / 2, 16).slice(1)], p.depth));
add('pencil', 'basic', [L('radius', 0.15), L('height', 1.5), R('tip', 0.2, 0.05, 0.6)], (p) => revolve([[0, 0], [p.radius, 0], [p.radius, p.height * (1 - p.tip)], [0, p.height]], 6));
add('hourglass', 'basic', [L('radius', 0.5), L('height', 1)], (p) => revolve([[0, 0], ...Array.from({ length: 17 }, (_, i) => { const u = i / 16; return [p.radius * (0.3 + 0.7 * (2 * Math.abs(u - 0.5)) ** 2), p.height * u]; }), [0, p.height]], SEG));
add('vase', 'basic', [L('radius', 0.4), L('height', 1.2)], (p) => revolve([[0, 0], ...Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [p.radius * (0.6 + 0.4 * Math.sin(Math.PI * u * 1.6 + 0.4)), p.height * u]; }), [0, p.height]], SEG));
add('squareFrustum', 'basic', [L('width', 1), R('top', 0.5, 0.05, 0.95), L('height', 1)], (p) => revolve([[0, 0], [p.width / Math.SQRT2, 0], [(p.width * p.top) / Math.SQRT2, p.height], [0, p.height]], 4, { phase: Math.PI / 4 }));
add('domeShell', 'basic', [L('radius', 0.5), R('wall', 0.1, 0.02, 0.5)], (p) => { const ro = p.radius, ri = ro * (1 - p.wall); return revolve([...arc(0, 0, ri, ri, Math.PI / 2, 0, 12).map(([x, z], i) => [i === 0 ? 0 : x, z]), ...arc(0, 0, ro, ro, 0, Math.PI / 2, 12).map(([x, z], i, a) => [i === a.length - 1 ? 0 : x, z])], SEG); });
add('squareRing', 'flat', [L('size', 1), R('wall', 0.25, 0.03, 0.9), L('thickness', 0.2)], (p) => { const s = p.size / 2, i = s * (1 - p.wall); return frame([[-s, -s], [s, -s], [s, s], [-s, s]], [[-i, -i], [i, -i], [i, i], [-i, i]], p.thickness); });
add('gearBlank', 'flat', [N('teeth', 12, 6, 60), L('size', 1), R('tooth', 0.18, 0.05, 0.4), R('bore', 0.25, 0.05, 0.6), L('thickness', 0.2)], (p) => {
  const outer = [], ro = p.size / 2, rr = ro * (1 - p.tooth), pitch = TAU / p.teeth;
  for (let i = 0; i < p.teeth; i++) for (const [f, r] of [[0, rr], [0.15, ro], [0.45, ro], [0.6, rr]]) outer.push([r * Math.cos(i * pitch + f * pitch), r * Math.sin(i * pitch + f * pitch)]);
  return frame(outer, circle(rr * p.bore * 2 > 0 ? rr * p.bore : 0.01, outer.length), p.thickness);
});
add('hexNut', 'flat', [L('size', 1), R('bore', 0.5, 0.1, 0.8), L('thickness', 0.5)], (p) => {
  const R0 = p.size / 2, hex = circle(R0, 6, 0), outer = [];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) { const a = hex[i], b = hex[(i + 1) % 6], u = k / 4; outer.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
  return frame(outer, circle((R0 * Math.sqrt(3) / 2) * p.bore, outer.length), p.thickness);
});
flatIn('signs', 'plus', [L('width', 1), L('height', 1), R('arm', 0.33, 0.1, 0.8)], (p) => { const a = (p.width * p.arm) / 2, b = (p.height * p.arm) / 2, X = p.width / 2, Y = p.height / 2; return [[-a, -Y], [a, -Y], [a, -b], [X, -b], [X, b], [a, b], [a, Y], [-a, Y], [-a, b], [-X, b], [-X, -b], [-a, -b]]; });
flatIn('signs', 'doubleArrow', [L('width', 1.6), L('height', 0.8), R('shaft', 0.4, 0.1, 0.8)], (p) => { const w = p.width / 2, h = p.height / 2, s = h * p.shaft, n = p.width * 0.25; return [[-w, 0], [-w + n, -h], [-w + n, -s], [w - n, -s], [w - n, -h], [w, 0], [w - n, h], [w - n, s], [-w + n, s], [-w + n, h]]; });
flatIn('signs', 'slot', [L('width', 1.4), L('height', 0.5)], (p) => rrect(p.width, p.height, p.height / 2, 10).map(([x, y]) => [x, y - p.height / 2]));
flatIn('signs', 'triangle', [L('width', 1), L('height', 0.9)], (p) => [[-p.width / 2, -p.height / 2], [p.width / 2, -p.height / 2], [0, p.height / 2]]);
flatIn('signs', 'rightTriangle', [L('width', 1), L('height', 0.9)], (p) => [[-p.width / 2, -p.height / 2], [p.width / 2, -p.height / 2], [-p.width / 2, p.height / 2]]);
flatIn('signs', 'parallelogram', [L('width', 1.4), L('height', 0.7), R('skew', 0.2, 0.02, 0.4)], (p) => { const k = p.width * p.skew; return [[-p.width / 2, -p.height / 2], [p.width / 2 - k, -p.height / 2], [p.width / 2, p.height / 2], [-p.width / 2 + k, p.height / 2]]; });
flatIn('flat', 'arcBand', [L('size', 1.4), R('wall', 0.25, 0.05, 0.9), N('angle', 180, 30, 330)], (p) => { const a = (p.angle * Math.PI) / 360, ro = p.size / 2, ri = ro * (1 - p.wall); return centred([...arc(0, 0, ro, ro, -a, a, 32), ...arc(0, 0, ri, ri, a, -a, 32)]); });
add('ramp', 'building', [L('width', 1), L('run', 2), L('height', 0.8), R('landing', 0.25, 0.05, 0.6)], (p) => extrudeXZ([[-p.run / 2, 0], [p.run / 2, 0], [p.run / 2, p.height], [p.run / 2 - p.run * p.landing, p.height]], p.width));
add('gable', 'building', [L('width', 1.5), L('length', 2), L('height', 1.6), R('wall', 0.6, 0.1, 0.9)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height * p.wall], [0, p.height], [-p.width / 2, p.height * p.wall]], p.length));
add('quarterPipe', 'building', [L('width', 1.5), L('depth', 1), L('height', 1)], (p) => extrudeXZ([[-p.width / 2, 0], [p.width / 2, 0], [p.width / 2, p.height], ...arc(-p.width / 2, p.height, p.width, p.height, 0, -Math.PI / 2, 16).slice(1, -1)], p.depth));

/** Stacked square slabs, each smaller than the one under it, as one closed solid (side faces, a ledge at each step). */
function steppedPyramid(levels, width, height) {
  const pts = [], faces = [], dz = height / levels, inset = width / 2 / levels;
  const ring = (z, half) => { const b = pts.length; [[-half, -half], [half, -half], [half, half], [-half, half]].forEach(([x, y]) => pts.push([x, y, z])); return b; };
  // for each level: bottom ring (outer of this level) and top ring; the ledge joins the top ring to the next level's bottom ring
  const rows = [];
  for (let i = 0; i < levels; i++) { const half = width / 2 - i * inset; rows.push([ring(i * dz, half), ring((i + 1) * dz, half)]); }
  faces.push([rows[0][0] + 3, rows[0][0] + 2, rows[0][0] + 1, rows[0][0]]);   // bottom
  for (let i = 0; i < levels; i++) {
    const [b, t] = rows[i];
    for (let k = 0; k < 4; k++) faces.push([b + k, b + (k + 1) % 4, t + (k + 1) % 4, t + k]);
    if (i + 1 < levels) { const nb = rows[i + 1][0]; for (let k = 0; k < 4; k++) faces.push([t + k, t + (k + 1) % 4, nb + (k + 1) % 4, nb + k]); }
  }
  const top = rows[levels - 1][1];
  faces.push([top, top + 1, top + 2, top + 3]);
  return { pts, faces };
}

/* ---------- the public side ---------- */

export const SHAPES = defs;
export const GROUPS = ['basic', 'flat', 'signs', 'building'];
const byId = new Map(defs.map((d) => [d.id, d]));

export const shapeSizes = (id) => (byId.has(id) ? byId.get(id).params.map((q) => ({ ...q })) : null);
export const defaultSizes = (id) => { const d = byId.get(id); return d ? Object.fromEntries(d.params.map((q) => [q.k, q.def])) : null; };
export function clampSizes(id, sizes = {}) {
  const d = byId.get(id);
  if (!d) return null;
  const out = {};
  for (const q of d.params) {
    let v = Number(sizes?.[q.k]);
    if (!Number.isFinite(v)) v = q.def;
    if (q.int) v = Math.round(v);
    out[q.k] = Math.max(q.min, Math.min(q.max, v));
  }
  return out;
}
export function makeShape(id, sizes) {
  const d = byId.get(id);
  return d ? d.make(clampSizes(id, sizes)) : null;
}

export function solidCheck(s) {
  const errors = [], E = new Map();
  for (const f of s.faces) {
    if (f.length < 3 || new Set(f).size !== f.length) { errors.push('collapsedFace'); continue; }
    for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], k = a + '>' + b; E.set(k, (E.get(k) || 0) + 1); }
  }
  let closed = true;
  for (const [k, n] of E) { const [a, b] = k.split('>'); if (n !== 1 || E.get(b + '>' + a) !== 1) { closed = false; break; } }
  if (!closed) errors.push('notClosed');
  let vol = 0;
  for (const f of s.faces) for (let i = 1; i + 1 < f.length; i++) {
    const A = s.pts[f[0]], B = s.pts[f[i]], C = s.pts[f[i + 1]];
    vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
  }
  if (!(vol > 0)) errors.push('notOutward');
  const bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const p of s.pts) for (let a = 0; a < 3; a++) { if (!Number.isFinite(p[a])) errors.push('notFinite'); bbox.min[a] = Math.min(bbox.min[a], p[a]); bbox.max[a] = Math.max(bbox.max[a], p[a]); }
  return { closed, volume: vol, bbox, errors: [...new Set(errors)] };
}
