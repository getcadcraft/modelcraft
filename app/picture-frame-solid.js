/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: Error.message text for developers and Node tests; the dialog shows the keyed sentence frame.err.<code> chosen by e.code */
/**
 * picture-frame-solid.js — Picture frame (0.14 MW.463): a frame for a picture of a typed size. A moulding section (one of nine
 * profiles, five outer edges) is swept round an outline (rectangle with mitred corners, rounded rectangle, arch, oval), with a
 * rabbet at the back for glass, mat and backing. DOM-free, no imports; lengths in millimetres, z up, the back on z = 0, the
 * picture's centre on the z axis, the viewer looking down on the front.
 *
 *   The section is measured by s (outward from the window edge, 0 at the window, the lip wide to the picture's edge) and z.
 *   The lip overlaps the picture by `lip`; the rabbet wall stands `clear` outside the picture; the rabbet is `depth` deep from the
 *   back (glass + mat + backing + 1 mm). The frame prints back down on the plate: the front is an upward face everywhere, so only
 *   an undercut in the profile leans over nothing; any such face flatter than `maxOverhang` is made steeper and the result says so
 *   (stats.flattened). The lip bridges the rabbet by lip + clear (stats.bridge).
 *
 *   frameSolid(o)       → {tris, stats, rings, spots} one closed skin (o.cut / o.join needed only for tabs and hangers)
 *   buttons (with tabs): at each place a turn button printed in place instead of the recess: a pocket in the back, a pin with a wide
 *                         head, and a flat bar with `play` all round. The bar lies flush with the back, turns a quarter over the
 *                         backing, and the step is 2 mm deeper than the backing (not 1) so the bar rests on it. Needs o.cut and o.join.
 *   splitFrame(f, o)    → [{tris, name, dx, dy}] four pieces cut at the miters (the four places on an oval) with a pair of
 *                         pegs and sockets at each joint; o.cut(keep, cutters) subtracts, o.join([a, b…]) unites
 *   sectionOf(o)        → {pts, flattened, overhang, ...} the closed section polygon, for tests and the preview
 *   Refusals throw an Error with .code: size, radius, rabbet, profile, outline, tabs, hang, split, cut.
 */
export const MAX_TRIS = 100000;
export const GROUP_MAX_TRIS = 8000;
/** 0.16 MW.1018: what hangs the frame: nothing, one keyhole in the middle of the top bar, or two. */
export const HANGERS = ['none', 'middle', 'two'];
export const PROFILES = ['flat', 'bevel', 'cove', 'ogee', 'round', 'step', 'scoop', 'reverse', 'bead2'];
export const EDGES = ['square', 'chamfer', 'round', 'bead', 'step'];
export const OUTLINES = ['rect', 'rounded', 'arch', 'oval'];
export const PAPERS = { A6: [105, 148], A5: [148, 210], A4: [210, 297], A3: [297, 420], '4x6': [101.6, 152.4], '5x7': [127, 177.8], '8x10': [203.2, 254] };
export const LIP_T = 1.2;   // the lip is never thinner than this over the rabbet
/** Turn button (mm): bar width and length, thickness, pin and head; `wall` is the least frame left outside a pocket. */
export const BUTTON = { w: 6, len: 18, t: 2, pinR: 1.2, headT: 0.8, headOver: 0.5, wall: 1.2, playMin: 0.1, playMax: 0.5 };
/** True when the back of this frame is wide enough for a turn button. */
export const buttonsFit = (o) => o.mouldW - (o.lip + o.clear) >= BUTTON.w + 0.5;

const refuse = (code, msg, extra = {}) => Object.assign(new Error(msg), { code }, extra);
const TAU = Math.PI * 2;

/** [width, height] in mm for a paper size name, or null. */
export function paperSize(name) { return PAPERS[name] ? PAPERS[name].slice() : null; }

/* ---------- the nine profiles: polylines in a unit box, x = 0 at the window going out to 1, y = 0 low to 1 high ---------- */
const arc = (cx, cy, r, a0, a1, n) => { const out = []; for (let i = 0; i <= n; i++) { const a = ((a0 + (a1 - a0) * (i / n)) * Math.PI) / 180; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return out; };
const fn = (f, n = 16) => { const out = []; for (let i = 0; i <= n; i++) out.push([i / n, f(i / n)]); return out; };

export function profileUnit(kind) {
  switch (kind) {
    case 'flat': return [[0, 1], [1, 1]];
    case 'bevel': return [[0, 0], [1, 1]];
    case 'reverse': return [[0, 1], [1, 0.15]];
    case 'cove': return fn((x) => 1 - Math.sqrt(Math.max(0, 1 - x * x)), 16).map(([x, y]) => [x, Math.min(1, y)]);
    case 'ogee': return fn((x) => x * x * (3 - 2 * x), 16);
    case 'round': return fn((x) => 0.15 + 0.85 * Math.sqrt(Math.max(0, 1 - (2 * x - 1) * (2 * x - 1))), 20);
    case 'step': return [[0, 0.35], [0.33, 0.35], [0.33, 0.7], [0.66, 0.7], [0.66, 1], [1, 1]];
    // a scoop with a curled lip: the lip leans out over the groove, an undercut
    case 'scoop': return [[0, 0.75], [0.07, 0.35], [0.2, 0.1], [0.4, 0.08], [0.55, 0.2], [0.66, 0.5], [0.7, 0.8], [0.6, 0.9], [0.74, 1], [1, 1]];
    // two beads, each a little more than a half-round
    case 'bead2': {
      const b1 = arc(0.25, 0.45, 0.23, 200, -20, 14), b2 = arc(0.75, 0.45, 0.23, 200, -20, 14);
      return [[0, 0.3], ...b1.map(([x, y]) => [x, y + 0.3]).slice(0, 15), [0.5, 0.3], ...b2.map(([x, y]) => [x, y + 0.3]).slice(0, 15), [1, 0.3]]
        .reduce((out, p) => { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9) out.push(p); return out; }, []);
    }
    default: throw refuse('profile', 'unknown profile ' + kind);
  }
}

/* ---------- section ---------- */
const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Walk back from the end of a polyline by arc length c: {head: points up to the cut (cut point last), p: the cut point, v: the unit direction at the end}. */
function trimEnd(path, c) {
  let left = c; const out = path.slice();
  while (out.length > 1) {
    const a = out[out.length - 2], b = out[out.length - 1], L = segLen(a, b);
    if (L > left + 1e-9) { const k = left / L; out[out.length - 1] = [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k]; return out; }
    left -= L; out.pop();
  }
  return out;
}

function segCross(p1, p2, p3, p4) {
  const d = (a, b, c) => (c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0]);
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4), e = 1e-9;
  return ((d1 > e && d2 < -e) || (d1 < -e && d2 > e)) && ((d3 > e && d4 < -e) || (d3 < -e && d4 > e));
}
export function simplePolygon(P) {
  const n = P.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; if (segCross(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n])) return false; }
  return true;
}

function check(o) {
  const num = (v) => Number.isFinite(v);
  const { picW, picH } = o;
  const maxW = o.twin ? 2100 : 1000;   // the side-by-side layout sweeps one outline round both pictures (picture-frame-two.js)
  if (!(picW >= 10 && picW <= maxW && picH >= 10 && picH <= 1000)) throw refuse('size', 'the picture must be 10 to 1000 mm each way', { min: 10, max: 1000 });
  for (const k of ['mouldW', 'mouldH']) if (!(o[k] > 0)) throw refuse('profile', 'the moulding width and height must be above zero');
  if (!PROFILES.includes(o.profile)) throw refuse('profile', 'unknown profile ' + o.profile);
  if (!EDGES.includes(o.edge)) throw refuse('profile', 'unknown edge ' + o.edge);
  if (!OUTLINES.includes(o.outline)) throw refuse('outline', 'unknown outline ' + o.outline);
  for (const k of ['glassT', 'matT', 'backT', 'lip', 'clear']) if (!(num(o[k]) && o[k] >= 0)) throw refuse('rabbet', 'the ' + k + ' must be zero or more');
  if (!(o.lip >= 1)) throw refuse('rabbet', 'the lip must be at least 1 mm', { min: 1 });
}

/**
 * The closed section in (s, z) turned counter-clockwise, ready to be swept. Throws 'rabbet' when the moulding is too small for
 * the glass and backing, 'profile' when an edge or profile makes a shape that crosses itself.
 */
export function sectionOf(o) {
  check(o);
  const lip = o.lip, clear = o.clear, W = o.mouldW, H = o.mouldH, maxO = Math.min(85, Math.max(5, o.maxOverhang ?? 45));
  const depth = o.glassT + o.matT + o.backT + (o.deep || (o.buttons && o.tabs > 0 && buttonsFit(o)) ? BUTTON.t : 1), sr = lip + clear, z0 = depth + LIP_T;
  if (!(W >= sr + 3)) throw refuse('rabbet', 'the moulding is too narrow: the lip and clearance leave under 3 mm of back', { need: sr + 3 });
  if (!(H >= z0 + 0.6)) throw refuse('rabbet', 'the moulding is too low for the glass, mat and backing', { need: z0 + 0.6, depth });
  // the front, from the window out
  let front = profileUnit(o.profile).map(([x, y]) => [x * W, z0 + y * (H - z0)]);
  // overhang: a face that leans back toward the window while going up is under nothing; flatter than the limit is made steeper
  let flattened = false, shift = 0; const tanM = Math.tan((maxO * Math.PI) / 180);
  const fixed = [front[0].slice()];
  for (let i = 1; i < front.length; i++) {
    let ds = front[i][0] - front[i - 1][0]; const dz = front[i][1] - front[i - 1][1];
    if (ds < -1e-9) {
      const ang = Math.atan2(-ds, Math.abs(dz));
      if (ang > (maxO * Math.PI) / 180 + 1e-9) { const nd = Math.abs(dz) * tanM; shift += -ds - nd; ds = -nd; flattened = true; }
    }
    fixed.push([fixed[i - 1][0] + ds, front[i][1]]);
  }
  front = fixed;
  const end = front[front.length - 1][0];
  if (flattened && Math.abs(end - W) > 1e-9) { const k = W / end; front = front.map(([s, z]) => [s * k, z]); }
  // the outer edge: the corner between the wall and the front is treated
  const zEnd = front[front.length - 1][1];
  let head = front;
  const c = o.edge === 'square' ? 0 : Math.min(o.edgeSize ?? 2.5, W * 0.3, (zEnd - 0.4) * 0.6);
  if (o.edge !== 'square' && c >= 0.3) {
    const V = [W, zEnd], Q = [W, zEnd - c];
    const cutC = trimEnd(front, c), P = cutC[cutC.length - 1];
    if (o.edge === 'bead') {
      // a rolled corner with a small groove behind it
      const ga = trimEnd(front, c * 2.0), gb = trimEnd(front, c * 1.2), A = ga[ga.length - 1], Bp = gb[gb.length - 1];
      head = [...ga, [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2 - c * 0.45], Bp, P];
    } else head = cutC;
    if (o.edge === 'chamfer') head = [...head, Q];
    else if (o.edge === 'round' || o.edge === 'bead') { const m = 8; for (let i = 1; i <= m; i++) { const t = i / m; head = [...head, [(1 - t) * (1 - t) * P[0] + 2 * t * (1 - t) * V[0] + t * t * Q[0], (1 - t) * (1 - t) * P[1] + 2 * t * (1 - t) * V[1] + t * t * Q[1]]]; } }
    else { const zz = P[1] - c * 0.5; head = [...head, [P[0], zz], [W, zz]]; }
  } else head = front;
  // the polygon, counter-clockwise: back (rabbet wall to the outside), the outer wall, the front back to the window, the window wall, the rabbet ceiling
  const front2 = head.slice().reverse();   // outer → window
  const raw = [[sr, 0], [W, 0], ...front2, [0, depth], [sr, depth]];
  const pts = raw.filter((p, i) => { const q = raw[(i + raw.length - 1) % raw.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-7; });
  if (!simplePolygon(pts)) throw refuse('profile', 'this profile and edge cross themselves at this size: make the moulding wider or the edge smaller');
  // the steepest downward-facing face: on the counter-clockwise polygon those run toward +s; not the plate side, not the rabbet ceiling
  let overhang = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ds = b[0] - a[0], dz = b[1] - a[1];
    const flatAt = (z) => Math.abs(a[1] - z) < 1e-9 && Math.abs(b[1] - z) < 1e-9;
    if (ds > 1e-9 && !flatAt(0) && !flatAt(depth)) overhang = Math.max(overhang, (Math.atan2(ds, Math.abs(dz)) * 180) / Math.PI);
  }
  return { pts, depth, sr, z0, flattened, overhang, bridge: sr };
}

/* ---------- the outline family ---------- */
export function geom(o) {
  const a = o.picW / 2, b = o.picH / 2, lip = o.lip;
  const kind = o.outline;
  if (kind === 'rect') { if (!(a - lip >= 1 && b - lip >= 1)) throw refuse('size', 'the lip is wider than the picture allows'); return { kind, a, b }; }
  if (kind === 'rounded') {
    const R = o.cornerR ?? 10;
    if (!(R > lip + 0.3)) throw refuse('radius', 'the corner radius must be more than the lip', { min: lip + 0.3 });
    if (!(R <= Math.min(a, b) - 0.1)) throw refuse('radius', 'the corner radius is too big for the picture', { max: Math.min(a, b) - 0.1 });
    return { kind, a, b, R };
  }
  if (kind === 'arch') {
    if (!(o.picH - a >= 2)) throw refuse('size', 'an arch must be at least half as high as it is wide plus 2 mm', { min: a + 2 });
    if (!(a - lip > 0.3)) throw refuse('radius', 'the lip is wider than the arch allows', { max: a - 0.3 });
    return { kind, a, b, yc: b - a };
  }
  const rmin = a >= b ? (b * b) / a : (a * a) / b;
  if (!(rmin - lip > 0.3)) throw refuse('radius', 'the oval turns too tightly for this lip', { max: rmin - 0.3 });
  return { kind, a, b };
}

/** Points of the outline offset by t (negative inside the picture's edge); the same count for every t. */
function ringAt(G, t, n) {
  const { a, b } = G, P = [];
  if (G.kind === 'rect') return [[a + t, -(b + t)], [a + t, b + t], [-(a + t), b + t], [-(a + t), -(b + t)]];
  if (G.kind === 'rounded') {
    const r = G.R + t, cx = a - G.R, cy = b - G.R;
    const corner = (sx, sy, a0) => { for (let i = 0; i <= n; i++) { const ph = ((a0 + (90 * i) / n) * Math.PI) / 180; P.push([sx * cx + r * Math.cos(ph), sy * cy + r * Math.sin(ph)]); } };
    corner(1, -1, -90); corner(1, 1, 0); corner(-1, 1, 90); corner(-1, -1, 180);
    return P;
  }
  if (G.kind === 'arch') {
    const r = a + t, m = Math.max(8, n * 3);
    P.push([r, -(b + t)]);
    for (let i = 0; i <= m; i++) { const ph = (Math.PI * i) / m; P.push([r * Math.cos(ph), G.yc + r * Math.sin(ph)]); }
    P.push([-r, -(b + t)]);
    return P;
  }
  const m = Math.max(24, n * 8);
  for (let j = 0; j < m; j++) {
    const th = (TAU * j) / m, c = Math.cos(th), s = Math.sin(th), l = Math.hypot(b * c, a * s);
    P.push([a * c + (t * b * c) / l, b * s + (t * a * s) / l]);
  }
  return P;
}

/* ---------- mesh helper ---------- */
function builder() {
  const V = [], tris = [];
  const add = (pts, z) => pts.map(([x, y], j) => { V.push([x, y, Array.isArray(z) ? z[j] : z]); return V.length - 1; });
  const T = (a, b, c) => { if (a !== b && b !== c && a !== c) tris.push([a, b, c]); };
  const strip = (a, b) => { const n = a.length; for (let j = 0; j < n; j++) { const j1 = (j + 1) % n; T(a[j], a[j1], b[j1]); T(a[j], b[j1], b[j]); } };
  const out = () => {
    let r = tris.map(([a, b, c]) => [V[a].slice(), V[b].slice(), V[c].slice()]);
    if (volume(r) < 0) r = r.map(([a, b, c]) => [a, c, b]);
    return r;
  };
  return { V, add, T, strip, out };
}

export function volume(tris) {
  let v = 0;
  for (const [a, b, c] of tris) v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  return v;
}

function extent(tris) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  return { width: hi[0] - lo[0], depth: hi[1] - lo[1], height: hi[2] - lo[2], lo, hi };
}

/** A prism on a convex plan polygon from z0 to z1 (a fan on each cap): a cutter. */
export function prism(poly, z0, z1) {
  const B = builder(), lo = B.add(poly, z0), hi = B.add(poly, z1), n = poly.length;
  B.strip(lo, hi);
  const cl = B.V.push([poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n, z0]) - 1;
  const ch = B.V.push([poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n, z1]) - 1;
  for (let j = 0; j < n; j++) { const j1 = (j + 1) % n; B.T(cl, lo[j1], lo[j]); B.T(ch, hi[j], hi[j1]); }
  return B.out();
}

/** A cylinder from p0 to p1 (3D points), radius r. */
export function cylinder(p0, p1, r, seg = 16) {
  const ax = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...ax), d = ax.map((v) => v / L);
  const h = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  let u = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul);
  const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const V = [], tris = [];
  const ring = (p) => [...Array(seg)].map((_, j) => { const a = (TAU * j) / seg; V.push(p.map((c, k) => c + r * (Math.cos(a) * u[k] + Math.sin(a) * w[k]))); return V.length - 1; });
  const A = ring(p0), B = ring(p1); V.push(p0.slice()); const ca = V.length - 1; V.push(p1.slice()); const cb = V.length - 1;
  for (let j = 0; j < seg; j++) { const j1 = (j + 1) % seg; tris.push([A[j], A[j1], B[j1]], [A[j], B[j1], B[j]], [ca, A[j1], A[j]], [cb, B[j], B[j1]]); }
  let out = tris.map(([a, b, c]) => [V[a].slice(), V[b].slice(), V[c].slice()]);
  if (volume(out) < 0) out = out.map(([a, b, c]) => [a, c, b]);
  return out;
}

/* ---------- the frame ---------- */
export function frameSolid(o = {}) {
  const O = { glassT: 2, matT: 0, backT: 3, lip: 5, clear: 0.5, maxOverhang: 45, mouldW: 20, mouldH: 12, profile: 'ogee', edge: 'round', outline: 'rect', ...o };
  const sec = sectionOf(O), G = geom(O), n = O.n ?? 12;
  const B = builder();
  const ids = sec.pts.map(([s, z]) => B.add(ringAt(G, s - O.lip, n), z));
  for (let k = 0; k < ids.length; k++) B.strip(ids[k], ids[(k + 1) % ids.length]);
  let tris = B.out();
  const spots = {};
  const backW = O.mouldW - sec.sr;
  // turn tabs: a recess at the back beside the rabbet wall
  const withButtons = !!(O.buttons && O.tabs > 0 && buttonsFit(O));
  if (withButtons) {
    const play = O.play ?? 0.3;
    if (!(play >= BUTTON.playMin - 1e-9 && play <= BUTTON.playMax + 1e-9)) throw refuse('play', 'the play round the pin must be 0.1 to 0.5 mm', { min: BUTTON.playMin, max: BUTTON.playMax });
    if (typeof O.cut !== 'function' || typeof O.join !== 'function') throw refuse('cut', 'the turn buttons need the solid library');
  }
  if (O.tabs > 0 && !withButtons) {
    if (typeof O.cut !== 'function') throw refuse('cut', 'the tabs need the solid library');
    const L = Math.min(8, backW - 3), W = 14, D = Math.min(2, sec.z0 - 1);
    if (!(L >= 3 && D >= 0.8)) throw refuse('tabs', 'the back is too narrow for turn tabs', { max: backW });
    const t = sec.sr + 1 + L / 2 - O.lip, list = tabSpots(G, O, t, Math.round(O.tabs), W);
    // each recess on a side is set a little further out than the one before (0.12 mm steps), so no two share a straight line along the
    // back: a flat face with several square holes in line would otherwise be cut into triangles that run past the next hole's corners
    const cnt = Math.max(1, Math.round(O.tabs));
    list.forEach((sp, i) => { const o = 0.12 * (i % cnt); sp.x += sp.nx * o; sp.y += sp.ny * o; });
    spots.tabs = list;
    for (const sp of list) {
      const ex = [-sp.ny, sp.nx], c = [sp.x, sp.y], poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [c[0] + sp.nx * j * L / 2 + ex[0] * i * W / 2, c[1] + sp.ny * j * L / 2 + ex[1] * i * W / 2]);
      tris = O.cut(tris, prism(poly, -1, D));
    }
  }
  // hangers in the back of the top bar: one keyhole in the middle, or two (0.16 MW.1018; `hang: true` is the older way to ask for one)
  const hangers = O.hangers ?? (O.hang ? 'middle' : 'none');
  if (!HANGERS.includes(hangers)) throw refuse('hang', 'unknown hangers choice');
  if (hangers !== 'none') {
    const two = hangers === 'two';
    if (two && G.kind !== 'rect' && G.kind !== 'rounded') throw refuse('hang', 'two keyholes need a straight top bar', { why: 'hang_top' });
    if (typeof O.cut !== 'function') throw refuse('cut', 'the hanging slot needs the solid library');
    const hd = Math.min(8, backW - 4), slot = backW - hd - 2.5, D = Math.min(3, sec.z0 - 1);
    if (!(hd >= 4 && slot >= 3 && D >= 0.8)) throw refuse('hang', 'the back is too narrow for a keyhole slot', { max: backW });
    const yAt = (s) => { const t = s - O.lip; return G.kind === 'arch' ? G.yc + G.a + t : G.b + t; };
    const yHead = yAt(sec.sr + 1 + hd / 2), yTop = yHead + slot;
    let xs = [0];
    if (two) {
      // a quarter of the outer width from the middle, kept 6 mm clear of the inside corners (and so away from a split frame's cuts)
      const straight = G.kind === 'rounded' ? G.a - G.R : G.a;
      const x = Math.min((G.a + O.mouldW - O.lip) / 2, straight - 6 - hd / 2);
      if (!(x >= hd / 2 + 3)) throw refuse('hang', 'the top bar is too short for two keyholes', { why: 'hang_short' });
      xs = [-x, x];
    }
    for (const x of xs) {
      const head = cylinder([x, yHead, -1], [x, yHead, D], hd / 2, 24);
      const bar = prism([[x - hd * 0.25, yHead], [x + hd * 0.25, yHead], [x + hd * 0.25, yTop], [x - hd * 0.25, yTop]], -1, D);
      tris = O.cut(O.cut(tris, head), bar);
    }
    const made = xs.map((x) => ({ x, y: yHead, dia: hd, slot }));
    if (!two) spots.hang = made[0];
    spots.hangs = made;
  }
  // turn buttons, after the hangers so that they keep clear of the keyholes
  let buttons = 0, buttonsLeft = 0;
  if (withButtons) {
    const play = O.play ?? 0.3, list = buttonSpots(G, O, sec, play, spots.hangs ?? []);
    buttons = list.spots.length; buttonsLeft = list.left; spots.buttons = list.spots;
    for (const b of list.spots) {
      const m = buttonSolids(b, play, O.cut);
      tris = O.join([O.cut(tris, m.pocket), m.pin, m.head]).concat(m.bar);
    }
  } else if (O.buttons && O.tabs > 0) buttonsLeft = (G.kind === 'arch' ? 3 : 4) * Math.round(O.tabs);
  if (tris.length > MAX_TRIS) throw refuse('size', 'this makes more than ' + MAX_TRIS + ' triangles', { triangles: tris.length });
  const ex = extent(tris);
  const stats = { width: ex.width, depth: ex.depth, height: ex.height, triangles: tris.length, volume: volume(tris) / 1000, flattened: sec.flattened, overhang: sec.overhang, bridge: sec.bridge, rabbetDepth: sec.depth, rabbetW: O.picW + 2 * O.clear, rabbetH: O.picH + 2 * O.clear, windowW: O.picW - 2 * O.lip, windowH: O.picH - 2 * O.lip, backW, mesh: tris.length > GROUP_MAX_TRIS, buttons, buttonsLeft, buttonsNarrow: !!(O.buttons && O.tabs > 0 && !withButtons) };
  return { tris, stats, rings: { geom: G, sec, outer: ringAt(G, O.mouldW - O.lip, n), O }, spots };
}

/** Where turn-tab recesses go at ring offset t: [{x, y, nx, ny}] with the outward normal. */
export function tabSpots(G, O, t, cnt, W) {
  const out = [];
  const line = (len, mk) => { const U = len - W / 2 - 3; if (!(U > 0)) throw refuse('tabs', 'a side is too short for turn tabs', { max: len }); for (let i = 0; i < cnt; i++) out.push(mk(cnt === 1 ? 0 : -U + (2 * U * i) / (cnt - 1))); };
  if (G.kind === 'rect' || G.kind === 'rounded') {
    const sx = G.kind === 'rounded' ? G.a - G.R : G.a + t, sy = G.kind === 'rounded' ? G.b - G.R : G.b + t;
    line(sx, (u) => ({ x: u, y: -(G.b + t), nx: 0, ny: -1 }));
    line(sy, (u) => ({ x: G.a + t, y: u, nx: 1, ny: 0 }));
    line(sx, (u) => ({ x: u, y: G.b + t, nx: 0, ny: 1 }));
    line(sy, (u) => ({ x: -(G.a + t), y: u, nx: -1, ny: 0 }));
  } else if (G.kind === 'arch') {
    const half = (G.yc + G.b + t) / 2, mid = (G.yc - (G.b + t)) / 2;
    line(G.a + t, (u) => ({ x: u, y: -(G.b + t), nx: 0, ny: -1 }));
    line(half, (u) => ({ x: G.a + t, y: mid + u, nx: 1, ny: 0 }));
    line(half, (u) => ({ x: -(G.a + t), y: mid + u, nx: -1, ny: 0 }));
  } else {
    const m = cnt * 4;
    for (let j = 0; j < m; j++) {
      const th = (TAU * (j + 0.5)) / m, c = Math.cos(th), s = Math.sin(th), l = Math.hypot(G.b * c, G.a * s);
      out.push({ x: G.a * c + (t * G.b * c) / l, y: G.b * s + (t * G.a * s) / l, nx: (G.b * c) / l, ny: (G.a * s) / l });
    }
  }
  return out;
}

/* ---------- turn buttons ---------- */
/** The convex outline of circles of radius r round the given centers (u, v), counter-clockwise; `outside` keeps the polygon outside the circles. */
function roundHull(centers, r, outside) {
  const N = 32, R = outside ? r / Math.cos(Math.PI / N) : r, P = [];
  for (const [x, y] of centers) for (let i = 0; i < N; i++) P.push([x + R * Math.cos((TAU * i) / N), y + R * Math.sin((TAU * i) / N)]);
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(P), ...half(P.slice().reverse())];
}
const REACH = BUTTON.len - BUTTON.w;   // from the pin to the center of the far round end

/** A button's own frame: u along the frame side, v toward the window; the pin at (0, 0). */
const place = (b, poly) => poly.map(([u, v]) => [b.x - b.ny * u - b.nx * v, b.y + b.nx * u - b.ny * v]);

/** Everything the bar passes over on its quarter turn, plus the play: the pocket's outline. */
function pocketOutline(b, play) {
  const c = [[0, 0]];
  for (let i = 0; i <= 12; i++) { const a = (Math.PI / 2) * (i / 12); c.push([REACH * Math.cos(a), REACH * Math.sin(a)]); }
  return place(b, roundHull(c, BUTTON.w / 2 + play, true));
}

/** The bar's outline, drawn along the frame (turned = 0) or a quarter turned over the backing (turned = 1). */
export function barOutline(b, turned = 0) {
  return place(b, roundHull([[0, 0], turned ? [0, REACH] : [REACH, 0]], BUTTON.w / 2, false));
}

/** {pocket (cutter), pin, head (joined to the frame), bar (its own shell)} for one button. */
export function buttonSolids(b, play, cut) {
  const { pinR, headT, headOver, t } = BUTTON, floor = t + play, seg = 32, out = 1 / Math.cos(Math.PI / seg);
  const headR = pinR + play + headOver;
  const cyl = (r, z0, z1) => cylinder([b.x, b.y, z0], [b.x, b.y, z1], r, seg);
  let bar = prism(barOutline(b), 0, t);
  bar = cut(bar, cyl((pinR + play) * out, -1, t + 1));
  bar = cut(bar, cyl((headR + play) * out, -1, headT + play));
  return { pocket: prism(pocketOutline(b, play), -1, floor), pin: cyl(pinR, headT - 0.2, floor + 0.3), head: cyl(headR, 0, headT), bar };
}

/** Do two convex polygons come closer than `gap`? (separating axes of both) */
function tooNear(A, B, gap) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-9) continue;
    const nx = (q[1] - p[1]) / L, ny = (p[0] - q[0]) / L;
    const span = (S) => S.reduce((r, s) => { const d = s[0] * nx + s[1] * ny; return [Math.min(r[0], d), Math.max(r[1], d)]; }, [Infinity, -Infinity]);
    const a = span(A), b = span(B);
    if (a[0] - b[1] >= gap || b[0] - a[1] >= gap) return false;
  }
  return true;
}

function inPolygon(p, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < ((P[j][0] - P[i][0]) * (p[1] - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
}

/**
 * Where the turn buttons go: {spots: [{x, y, nx, ny}] (the pin and the outward normal), left: how many found no room}. A button
 * that would break the outer wall, meet another pocket or a keyhole, or (split frames) lie near a cut is moved along its side
 * toward the middle; if no place fits it is left out and counted.
 */
export function buttonSpots(G, O, sec, play, hangs, plan = null) {   // plan: how many on [bottom, right, top, left]
  const r = BUTTON.w / 2 + play, backW = O.mouldW - sec.sr, cnt = Math.max(1, Math.round(O.tabs));
  const d = Math.min(8, backW - r / Math.cos(Math.PI / 32) - 0.05 - Math.min(BUTTON.wall, Math.max(0.2, backW - r - 2)));
  if (!(d >= BUTTON.pinR + 0.5)) return { spots: [], left: (G.kind === 'arch' ? 3 : 4) * cnt };
  const t = sec.sr + d - O.lip, limit = ringAt(G, O.mouldW - O.lip - Math.min(BUTTON.wall, Math.max(0.2, backW - r - 2)) + 0.02, 40);
  const along = REACH + 2 * r, mid = REACH / 2;   // the pocket's length along the side, and its middle measured from the pin
  const sides = [];   // {n: [nx, ny], at(c): pin for a pocket middle at c, U: the farthest pocket middle}
  const straight = (nx, ny, cx, cy, half) => sides.push({ U: half - along / 2, at: (c) => ({ x: cx - ny * (c - mid), y: cy + nx * (c - mid), nx, ny }) });
  if (G.kind === 'rect' || G.kind === 'rounded') {
    const hx = G.kind === 'rounded' ? G.a - G.R + d : G.a + O.clear, hy = G.kind === 'rounded' ? G.b - G.R + d : G.b + O.clear;
    straight(0, -1, 0, -(G.b + t), hx); straight(1, 0, G.a + t, 0, hy); straight(0, 1, 0, G.b + t, hx); straight(-1, 0, -(G.a + t), 0, hy);
  } else if (G.kind === 'arch') {
    const lo = -(G.b + t), hy = (G.yc - lo) / 2;
    straight(0, -1, 0, lo, G.a + O.clear); straight(1, 0, G.a + t, (G.yc + lo) / 2, hy); straight(-1, 0, -(G.a + t), (G.yc + lo) / 2, hy);
  } else {
    // the oval: a quarter of the way round counts as a side
    const point = (th) => { const c = Math.cos(th), s = Math.sin(th), l = Math.hypot(G.b * c, G.a * s); return { x: G.a * c + (t * G.b * c) / l, y: G.b * s + (t * G.a * s) / l, nx: (G.b * c) / l, ny: (G.a * s) / l }; };
    for (const th0 of [1.5 * Math.PI, 0, 0.5 * Math.PI, Math.PI]) {
      const c = Math.cos(th0), s = Math.sin(th0), speed = Math.hypot(G.a * s, G.b * c), half = (speed * Math.PI) / 4;
      sides.push({ U: half - along / 4, at: (u) => point(th0 + (u - mid) / speed) });
    }
  }
  const splitPlanes = O.split ? cuts(G) : null, clearCut = Math.max(3, Math.min(8, 0.4 * backW)) + 1;
  const planes = splitPlanes ? [0, 1, 2, 3].map((j) => {
    const a = splitPlanes.rays[j], b = splitPlanes.rays[(j + 1) % 4];
    return [[a.u[1], -a.u[0], a.u[1] * a.O[0] - a.u[0] * a.O[1]], [-b.u[1], b.u[0], -b.u[1] * b.O[0] + b.u[0] * b.O[1]], ...splitPlanes.extra[j]];
  }) : null;
  // a keyhole and its slot: a box up from the head
  const holes = hangs.map((h) => { const k = h.dia / 2; return [[h.x - k, h.y - k], [h.x + k, h.y - k], [h.x + k, h.y + h.slot + k], [h.x - k, h.y + h.slot + k]]; });
  const taken = [], spots = [];
  let left = 0;
  const fits = (b) => {
    const P = pocketOutline(b, play);
    // only the outer wall is checked: what reaches past the window side is over the open rabbet
    if (!P.every((p) => inPolygon(p, limit))) return null;
    if (taken.some((q) => tooNear(P, q, 1.2)) || holes.some((q) => tooNear(P, q, 1))) return null;
    if (planes && !planes.some((hs) => hs.every(([nx, ny, c]) => P.every((p) => nx * p[0] + ny * p[1] - c <= -clearCut)))) return null;
    return P;
  };
  for (const [k, side] of sides.entries()) {
    const per = plan ? plan[k] : cnt;
    for (let i = 0; i < per; i++) {
      const U = side.U;
      const want = per === 1 || U <= 0 ? 0 : -U + (2 * U * i) / (per - 1);
      let got = null;
      const max = Math.max(0, U) * 2 + 8;
      for (let step = 0; step <= max && !got; step += 1) {
        for (const c of step === 0 ? [want] : [want + (want > 0 ? -step : step), want + (want > 0 ? step : -step)]) {
          if (Math.abs(c) > Math.max(0, U) + 1e-9) continue;
          const b = side.at(c), P = fits(b);
          if (P) { got = b; taken.push(P); break; }
        }
      }
      if (got) spots.push(got); else left++;
    }
  }
  return { spots, left };
}

/* ---------- splitting ---------- */
const clipHalf = (poly, [nx, ny, c]) => {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], dp = nx * p[0] + ny * p[1] - c, dq = nx * q[0] + ny * q[1] - c;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
};

/** The four cuts (counter-clockwise from the upper right): [{O: point on the line, u: outward direction}], and extra half-planes per piece. */
function cuts(G) {
  const r2 = Math.SQRT1_2;
  if (G.kind === 'rect' || G.kind === 'rounded') {
    const cx = G.kind === 'rounded' ? G.a - G.R : G.a, cy = G.kind === 'rounded' ? G.b - G.R : G.b;
    return { rays: [{ O: [cx, cy], u: [r2, r2] }, { O: [-cx, cy], u: [-r2, r2] }, { O: [-cx, -cy], u: [-r2, -r2] }, { O: [cx, -cy], u: [r2, -r2] }], extra: [[], [], [], []] };
  }
  if (G.kind === 'arch') {
    return { rays: [{ O: [0, G.yc], u: [r2, r2] }, { O: [0, G.yc], u: [-r2, r2] }, { O: [-G.a, -G.b], u: [-r2, -r2] }, { O: [G.a, -G.b], u: [r2, -r2] }], extra: [[], [[1, 0, 0]], [], [[-1, 0, 0]]] };
  }
  const l = Math.hypot(G.a, G.b), ca = G.a / l, sa = G.b / l;
  return { rays: [{ O: [0, 0], u: [ca, sa] }, { O: [0, 0], u: [-ca, sa] }, { O: [0, 0], u: [-ca, -sa] }, { O: [0, 0], u: [ca, -sa] }], extra: [[], [], [], []] };
}

export function splitFrame(frame, o = {}) {
  const G = frame.rings.geom, O = frame.rings.O, sec = frame.rings.sec;
  if (typeof o.cut !== 'function' || typeof o.join !== 'function') throw refuse('cut', 'splitting needs the solid library');
  const { rays, extra } = cuts(G), BIG = Math.max(O.picW, O.picH) * 3 + 200;
  const zTop = O.mouldH + 1;
  const keyR = Math.min(3, Math.max(1.2, (sec.z0 - 0.5) * 0.28)), gapK = 0.25;
  const backW = O.mouldW - sec.sr;
  if (!(backW >= 2 * keyR + 2)) throw refuse('split', 'the moulding is too narrow for keys', { max: backW });
  // key places on each cut: where the ray meets the ring in the middle of the back
  const hit = (ray, ring) => {
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], ex = q[0] - p[0], ey = q[1] - p[1], den = ray.u[0] * ey - ray.u[1] * ex;
      if (Math.abs(den) < 1e-12) continue;
      const tt = ((p[0] - ray.O[0]) * ey - (p[1] - ray.O[1]) * ex) / den, uu = ((p[0] - ray.O[0]) * ray.u[1] - (p[1] - ray.O[1]) * ray.u[0]) / den;
      if (tt > 0 && uu >= -1e-9 && uu <= 1 + 1e-9) return [ray.O[0] + ray.u[0] * tt, ray.O[1] + ray.u[1] * tt];
    }
    return null;
  };
  const pieces = [], keyPos = [];
  const sKey = backW >= 4 * keyR + 6 ? [sec.sr + backW * 0.3, sec.sr + backW * 0.7] : [sec.sr + backW / 2];
  const keyLen = Math.max(3, Math.min(8, 0.4 * backW));
  for (let k = 0; k < 4; k++) {
    const ps = sKey.map((s) => hit(rays[k], ringAt(G, s - O.lip, 40))).filter(Boolean);
    if (ps.length !== sKey.length) throw refuse('split', 'a cut misses the frame');
    keyPos.push(ps);
  }
  // piece j lies between ray j (on its left) and ray j + 1 (on its right): frame ∩ a wedge, made as frame − (frame − wedge)
  for (let j = 0; j < 4; j++) {
    const a = rays[j], b = rays[(j + 1) % 4];
    const ha = [a.u[1], -a.u[0], a.u[1] * a.O[0] - a.u[0] * a.O[1]];
    const hb = [-b.u[1], b.u[0], -b.u[1] * b.O[0] + b.u[0] * b.O[1]];
    // frame ∩ wedge: take away what lies beyond each of the wedge's half-planes (one plane at a time, so the cuts stay clean)
    const hs = [ha, hb, ...extra[j]];
    let kept = [[-BIG, -BIG], [BIG, -BIG], [BIG, BIG], [-BIG, BIG]];
    for (const h of hs) kept = clipHalf(kept, h);
    if (kept.length < 3) throw refuse('split', 'the cuts leave no piece');
    let tr = frame.tris;
    for (const h of hs) {
      const away = clipHalf([[-BIG, -BIG], [BIG, -BIG], [BIG, BIG], [-BIG, BIG]], [-h[0], -h[1], -h[2]]);
      if (away.length >= 3) tr = o.cut(tr, prism(away, -2, zTop + 1));
    }
    pieces.push(tr);
  }
  // keys: on cut k the piece before it carries pegs that go into sockets in piece k
  const adds = pieces.map(() => []), subs = pieces.map(() => []);
  const zc = Math.min(sec.z0 - 0.4, 6) / 2 + 0.2;
  for (let k = 0; k < 4; k++) {
    const nrm = [-rays[k].u[1], rays[k].u[0]];
    for (const p of keyPos[k]) {
      adds[(k + 3) % 4].push(cylinder([p[0] - nrm[0] * 1.5, p[1] - nrm[1] * 1.5, zc], [p[0] + nrm[0] * keyLen, p[1] + nrm[1] * keyLen, zc], keyR, 16));
      subs[k].push(cylinder([p[0] - nrm[0] * 0.01, p[1] - nrm[1] * 0.01, zc], [p[0] + nrm[0] * (keyLen + 0.5), p[1] + nrm[1] * (keyLen + 0.5), zc], keyR + gapK, 16));
    }
  }
  const out = [];
  for (let j = 0; j < 4; j++) {
    let tr = pieces[j];
    for (const s of subs[j]) tr = o.cut(tr, s);
    if (adds[j].length) tr = o.join([tr, ...adds[j]]);
    const ex = extent(tr), c = [(ex.lo[0] + ex.hi[0]) / 2, (ex.lo[1] + ex.hi[1]) / 2], l = Math.hypot(c[0], c[1]) || 1, gap = o.gap ?? 15;
    out.push({ tris: tr, index: j, dx: (c[0] / l) * gap, dy: (c[1] / l) * gap, stats: { triangles: tr.length, volume: volume(tr) / 1000 } });
  }
  return out;
}
