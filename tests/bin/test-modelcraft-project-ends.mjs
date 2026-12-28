#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-project-ends.mjs — MW.1731: where a projected or pulled curve ends (modelcraft/dev/nurbs/project.js, DOM-free):
 * at the edge of the face, on the whole surface including what a trim took away, or carried on past the border by a typed reach.
 * Checked by numbers: where the pieces end, how much lies off the face, that the carried-on copy is the same surface where the two
 * overlap and is as long as asked, that an arc stays on its circle, closed surfaces and poles, the tool command, the panel's
 * fields, drop-down and result line (drawn on a stand-in for the page) and the words.
 *   node bin/test-modelcraft-project-ends.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };
const attempt = (f) => { try { return f(); } catch (e) { return { error: e.code || e.message, pieces: [], ids: [] }; } };

const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const N = await load('nurbs/index.js');
const { Session } = await load('nurbs-ui/session.js');
const { surface: S, curve: C, construct: K, fit: F, trim: T, project: P, tools: TL, doc: D } = N;

const TOL = 0.01, DOWN = [0, 0, -1];
const sample = (c, n = 400) => { const [a, b] = C.domain(c); return Array.from({ length: n + 1 }, (_, i) => C.point(c, a + (b - a) * i / n)); };
const span = (r, k) => { const v = r.pieces.flatMap((p) => sample(p.curve)).map((p) => p[k]); return v.length ? [Math.min(...v), Math.max(...v)] : [NaN, NaN]; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const near = (a, b, t = 0.05) => Math.abs(a - b) <= t;
const show = (r) => r.error || JSON.stringify({ n: r.pieces.length, off: r.off, borders: r.borders });
const run = (curve, s, trim, o) => attempt(() => P.projectCurve(curve, s, trim, { dir: DOWN, tol: TOL, ...o }));
const pull = (curve, s, trim, o) => attempt(() => P.pullCurve(curve, s, trim, { tol: TOL, ...o }));

// a flat plate 100 × 60 at z = 0 with a round hole, and a line above it that starts on it, crosses the hole and runs past the x = 100 edge
const plate = K.ruled(C.line([0, 0, 0], [100, 0, 0]), C.line([0, 60, 0], [100, 60, 0])).surface;
const holed = T.addLoop(plate, null, T.circleLoop(plate, 0.5, 0.5, 0.1, 128), { hole: true });   // 10 × 6 half axes round (50, 30)
const line = C.line([10, 30, 20], [130, 30, 20]);
const before = JSON.stringify(plate);

let r = run(line, plate, holed, {});
let [lo, hi] = span(r, 0);
ok(r.pieces.length === 2 && near(lo, 10) && near(hi, 100), 'edge (the default): two pieces, stopping at the hole and at the border', show(r) + ' ' + lo + '…' + hi);
ok(r.off === undefined && r.extent === undefined, 'edge: the result is as before', show(r));
ok(run(line, plate, holed, { extent: 'edge' }).pieces.length === 2, 'edge: named, the same');

r = run(line, plate, holed, { extent: 'whole' });
[lo, hi] = span(r, 0);
ok(r.pieces.length === 1 && near(lo, 10) && near(hi, 100), 'whole: one piece across the hole, stopping at the border of the surface', show(r) + ' ' + lo + '…' + hi);
ok(near(r.off, 20), 'whole: 20 mm of it lies off the face (the hole)', show(r));

r = run(line, plate, holed, { extent: 'beyond', reach: 15 });
[lo, hi] = span(r, 0);
ok(r.pieces.length === 1 && near(lo, 10) && near(hi, 115), 'beyond 15: one piece that ends 15 mm past the border', show(r) + ' ' + lo + '…' + hi);
ok(near(r.off, 35) && r.borders === 4, 'beyond 15: 20 mm over the hole and 15 mm past the border; four borders carried on', show(r));
ok(Math.max(...sample(r.pieces[0]?.curve || C.line([0, 0, 1], [1, 0, 1])).map((p) => Math.abs(p[2]))) <= TOL, 'beyond: a plane stays a plane');
r = run(line, plate, holed, { extent: 'beyond', reach: 50 });
ok(near(span(r, 0)[1], 130), 'beyond 50: the whole curve lands, it ends where the curve does', show(r));
r = run(C.line([120, 30, 20], [180, 30, 20]), plate, null, { extent: 'beyond', reach: 50 });
ok(r.pieces.length === 1 && near(span(r, 0)[0], 120) && near(span(r, 0)[1], 150) && near(r.off, 30), 'beyond 50: a curve wholly past the border lands on the carried part', show(r) + ' ' + span(r, 0));
ok(JSON.stringify(plate) === before, 'the surface given is not changed');

// the carried-on copy: the same surface where they overlap, and longer by the reach along the middle of each border
const bump = { degU: 3, degV: 3, knotsU: [0, 0, 0, 0, 2, 5, 5, 5, 5], knotsV: [0, 0, 0, 0, 1, 1, 1, 1], cvs: [0, 1, 2, 3, 4].map((i) => [0, 1, 2, 3].map((j) => [i * 20, j * 15, (i === 2 && j === 1) ? 12 : i + j])), w: null };
const arc = K.revolve(C.line([0, 30, 0], [100, 30, 0]), [0, 0, 0], [1, 0, 0], Math.PI / 2).surface;
const rounded1 = K.revolve(C.line([0, 1, 0], [100, 1, 0]), [0, 0, 0], [1, 0, 0], Math.PI / 2).surface;
const disk = K.revolve(C.line([0, 0, 0], [30, 0, 0]), [0, 0, 0], [0, 0, 1], Math.PI / 2).surface;   // a quarter disk: its straight sides fan out from the middle
const along = (s, dir, fixed, from, to) => { let q = null, L = 0; for (let k = 0; k <= 400; k++) { const x = from + (to - from) * k / 400, p = S.point(s, dir === 'u' ? x : fixed, dir === 'u' ? fixed : x); if (q) L += dist(p, q); q = p; } return L; };
for (const [name, s, borders] of [['freeform', bump, 4], ['cylinder arc', arc, 4], ['quarter disk', disk, 3]]) {
  const far = attempt(() => P.carriedOn(s, 25));
  let worst = far.error ? Infinity : 0, short = [];
  if (!far.error) {
    const [ua, ub] = S.domainU(s), [va, vb] = S.domainV(s), [bu, bv] = far.box;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) worst = Math.max(worst, dist(S.point(s, ua + (ub - ua) * i / 6, va + (vb - va) * j / 6), S.point(far.surface, bu[0] + (bu[1] - bu[0]) * i / 6, bv[0] + (bv[1] - bv[0]) * j / 6)));
    const mu = (bu[0] + bu[1]) / 2, mv = (bv[0] + bv[1]) / 2;
    for (const [dir, fixed, from, to] of [['u', mv, 0, bu[0]], ['u', mv, bu[1], 1], ['v', mu, 0, bv[0]], ['v', mu, bv[1], 1]]) if (to - from > 1e-9) short.push(along(far.surface, dir, fixed, from, to));
  }
  ok(worst < 1e-8, 'carried on: the ' + name + ' is where it was inside its own box', far.error || String(worst));
  ok(far.borders === borders && short.length === borders && short.every((L) => near(L, 25, 0.01)), 'carried on: the ' + name + ' gets 25 mm along the middle of each border', far.error || JSON.stringify(short));
}
// a plate with unevenly spaced control points: its polynomial turns round 1.25 mm past one border
const uneven = K.ruled({ deg: 2, knots: [0, 0, 0, 1, 1, 1], cvs: [[0, 0, 0], [90, 0, 0], [100, 0, 0]], w: null }, { deg: 2, knots: [0, 0, 0, 1, 1, 1], cvs: [[0, 60, 0], [90, 60, 0], [100, 60, 0]], w: null }).surface;
ok(attempt(() => P.carriedOn(uneven, 1)).borders === 4 && attempt(() => P.carriedOn(uneven, 20)).error === 'nurbs.err.project_reach', 'a reach that would turn the surface back on itself is refused', attempt(() => P.carriedOn(uneven, 20)).error || 'taken');
// a fold away from the sides and the measured line is found too: only this plate's lines near v = 0.25 turn back
const inner = { degU: 2, degV: 4, knotsU: [0, 0, 0, 1, 1, 1], knotsV: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1], cvs: [0, 1, 2].map((i) => [50, 100, 50, 50, 50].map((x, j) => [[0, x, 100][i], j * 15, 0])), w: null };
ok(attempt(() => P.carriedOn(inner, 30)).borders === 4 && attempt(() => P.carriedOn(inner, 50)).error === 'nurbs.err.project_reach', 'a fold between those lines is refused too', attempt(() => P.carriedOn(inner, 50)).error || 'taken');

// a quarter cylinder (axis X, radius 30): a line across it, past the side border; a long reach keeps to the circle
const quarter = arc;
const mid = S.point(quarter, 0.5, 0.5), sy = Math.sign(mid[1]), sz = Math.sign(mid[2]);
const across = C.line([50, -29 * sy, 80 * sz], [50, 29 * sy, 80 * sz]);
const hit = (o) => run(across, quarter, null, { dir: [0, 0, -sz], ...o });
r = hit({});
const edgeSpan = span(r, 1);
ok(r.pieces.length === 1 && near(Math.min(Math.abs(edgeSpan[0]), Math.abs(edgeSpan[1])), 0), 'quarter cylinder, edge: stops at the side border', show(r) + ' ' + edgeSpan);
for (const reach of [10, 50, 100, 400]) {
  r = hit({ extent: 'beyond', reach });
  const pts = r.pieces.flatMap((p) => sample(p.curve));
  const radius = pts.length ? Math.max(...pts.map((p) => Math.abs(Math.hypot(p[1], p[2]) - 30))) : Infinity;
  ok(radius <= TOL, 'beyond ' + reach + ' on an arc: every point stays on the circle', show(r) + ' ' + radius);
  // reach mm of arc past the side border is reach / 30 rad; the line reaches 29 mm the other side, asin(29 / 30)
  const turned = Math.min(reach / 30, Math.asin(29 / 30));
  const got = Math.max(...pts.map((p) => -p[1] * sy));
  ok(near(got, 30 * Math.sin(turned), 0.05) && near(r.off, 30 * turned), 'beyond ' + reach + ' on an arc: ends ' + reach + ' mm round, or with the curve, and that much is off the face', show(r) + ' ' + got);
}

// where the curve meets the surface itself, the carried-on part does not take the piece away from it
const rounded = K.revolve(C.line([0, 2, 0], [100, 2, 0]), [0, 0, 0], [1, 0, 0], Math.PI / 2).surface;   // radius 2: 10 mm goes all the way round
const onIt = C.line([50, 1.8 * sy, 9 * sz], [50, 0.2 * sy, 9 * sz]);
const e1 = run(onIt, rounded, null, { dir: [0, 0, -sz] }), b1 = run(onIt, rounded, null, { dir: [0, 0, -sz], extent: 'beyond' });
ok(b1.pieces.length === 1 && b1.off === 0 && near(span(b1, 2)[0], span(e1, 2)[0]) && near(span(b1, 2)[1], span(e1, 2)[1]), 'a rounded edge: a curve on the face stays there, none of it counted off', show(b1) + ' ' + span(b1, 2));
const b2 = pull(C.line([50, 2.4, 0.3], [50, 0.3, 2.4]), rounded, null, { extent: 'beyond', reach: 25 });
ok(b2.pieces.length === 1 && b2.off === 0, 'the same pulled: none of it off the face', show(b2));
const trough = K.revolve(C.line([0, -30, 0], [100, -30, 0]), [0, 0, 0], [1, 0, 0], Math.PI).surface;   // half a tube, open upwards or downwards
const low = S.point(trough, 0.5, 0.5)[2] < 0 ? trough : K.revolve(C.line([0, 30, 0], [100, 30, 0]), [0, 0, 0], [1, 0, 0], Math.PI).surface;
const over = C.line([50, -20, 60], [50, 20, 60]);
const e2 = run(over, low, null, {}), b3 = run(over, low, null, { extent: 'beyond', reach: 30 });
ok(b3.pieces.length === 1 && b3.off === 0 && near(span(b3, 2)[1], span(e2, 2)[1]) && span(b3, 2)[1] < 0, 'half a tube from above: the piece stays on the face, not on the part carried over the top', show(b3) + ' ' + span(b3, 2) + ' ' + span(e2, 2));
// three quarters of a tube: past its top border the line carries on over the top instead of dropping to the far side
const three = K.revolve(C.line([0, 0, 30], [100, 0, 30]), [0, 0, 0], [1, 0, 0], 1.5 * Math.PI).surface;
const sideOfGap = Math.sign(S.point(three, 0.5, 0.5)[1]) || -1;   // the side of the top that the face covers
for (const [name, c] of [['from the face', C.line([50, 20 * sideOfGap, 80], [50, -20 * sideOfGap, 80])], ['from past the border', C.line([50, -20 * sideOfGap, 80], [50, 20 * sideOfGap, 80])]]) {
  const b = run(c, three, null, { extent: 'beyond', reach: 40 }), pts = b.pieces.flatMap((p) => sample(p.curve));
  ok(b.pieces.length === 1 && pts.every((p) => p[2] > 0) && near(Math.min(...pts.map((p) => p[1])), -20) && near(Math.max(...pts.map((p) => p[1])), 20) && near(b.off, 30 * Math.asin(20 / 30)), 'three quarters of a tube, a line ' + name + ': one piece over the top', show(b) + ' ' + span(b, 1) + ' ' + span(b, 2));
}

// long reaches: the copy stays the same circle, a small round takes the default reach, a cone with its tip gets the reach on its
// open sides, and a conic is not carried off to infinity and back
const longArc = attempt(() => P.carriedOn(arc, 500));
let astray = longArc.error ? Infinity : 0;
if (!longArc.error) for (let i = 0; i <= 200; i++) for (const u of [0, 0.3, 1]) { const p = S.point(longArc.surface, u, i / 200); astray = Math.max(astray, Math.abs(Math.hypot(p[1], p[2]) - 30)); }
ok(astray < 1e-6, 'an arc carried on 500 mm stays on its circle', longArc.error || String(astray));
ok(attempt(() => P.carriedOn(rounded1, 10)).borders === 4, 'a 1 mm round takes the default reach', attempt(() => P.carriedOn(rounded1, 10)).error);
const cone = K.revolve(C.line([20, 0, 0], [0, 0, 30]), [0, 0, 0], [0, 0, 1], Math.PI / 2).surface;
const coned = attempt(() => P.carriedOn(cone, 30));
const sides = coned.error ? [] : [along(coned.surface, 'v', (coned.box[0][0] + coned.box[0][1]) / 2, 0, coned.box[1][0]), along(coned.surface, 'v', (coned.box[0][0] + coned.box[0][1]) / 2, coned.box[1][1], 1)];
ok(coned.borders === 3 && sides.every((L) => near(L, 30, 0.01)), 'a quarter cone with its tip: 30 mm on each open side', coned.error || JSON.stringify(sides));
const conic = K.extrude({ deg: 2, knots: [0, 0, 0, 1, 1, 1], cvs: [[0, 0, 0], [10, 0, 0], [10, 0, 10]], w: [1, 3, 1] }, [0, 60, 0]).surface;
const bent = attempt(() => P.carriedOn(conic, 100));
ok(!bent.error && bent.surface.w.every((row) => row.every((x) => x > 0)), 'a conic carried on 100 mm keeps to its own branch', bent.error || 'weights');

// a reach longer than the gap: the carried-on copy laps the face, and only the part over the gap counts as off it
const gapTube = K.revolve(C.line([0, 30, 0], [100, 30, 0]), [0, 0, 0], [1, 0, 0], 1.5 * Math.PI).surface;
const roundIt = (a0, a1) => F.interpolate(Array.from({ length: 41 }, (_, i) => { const a = (a0 + (a1 - a0) * i / 40) * Math.PI / 180; return [20 + 60 * i / 40, 30 * Math.cos(a), 30 * Math.sin(a)]; }), 3);
for (const [a0, a1] of [[200, 410], [410, 200]]) {
  const c = roundIt(a0, a1), gap = C.arcLength(c) * 90 / 210;
  const b = pull(c, gapTube, null, { extent: 'beyond', reach: 100 });
  ok(b.pieces.length === 1 && near(b.off, gap, 0.05), 'a pull round a three-quarter tube, ' + a0 + ' to ' + a1 + ' degrees: off the face over the gap only', show(b) + ' ' + gap);
}

// a curve hundreds of times longer than the surface: its samples are capped, so they lie far apart, and it is still one piece
const chip = K.ruled(C.line([0, 0, 0], [1, 0, 0]), C.line([0, 0.6, 0], [1, 0.6, 0])).surface;
const long = run(C.line([0.1, 0.3, 5], [260, 0.3, 5]), chip, null, { extent: 'beyond', reach: 300 });
ok(long.pieces.length === 1 && near(span(long, 0)[1], 260) && near(long.off, 259), 'a curve far longer than a small surface: one piece to its end', show(long) + ' ' + span(long, 0));

// closed curves: the two ends of one loop can fall on two sheets (a part of the surface, and the copy passing over it), and no
// piece may bridge them. A channel: a flange over the edge of a floor, a wall between them.
const channel = K.extrude(C.polyline([[0, 0, 10], [-10, 0, 10], [-10, 0, 0], [10, 0, 0]]), [0, 20, 0]).surface;
const stray = (r, reach, srf) => { const copy = attempt(() => P.carriedOn(srf, reach)).surface; return !copy || r.error || !r.pieces.length ? Infinity : Math.max(...r.pieces.flatMap((p) => sample(p.curve, 100).map((q) => S.closestPoint(copy, q).d))); };
for (const [name, r, reach, srf] of [
  ['a circle projected on a channel', run(C.circle([3, 10, 30], [0, 0, 1], 9), channel, null, { extent: 'beyond', reach: 10 }), 10, channel],
  ['a circle pulled onto a channel', pull(C.circle([3, 10, 6], [0, 0, 1], 3), channel, null, { extent: 'beyond', reach: 5 }), 5, channel],
  ['a circle over a three-quarter tube, both senses', run(C.circle([20, -25, 80], [0, 0, 1], 30), three, null, { both: true, extent: 'beyond', reach: 10 }), 10, three],
]) {
  const d = stray(r, reach, srf);
  ok(d < 0.05, name + ': every piece lies on the surface or its copy', show(r) + ' stray ' + d);
}
const dome = K.revolve(C.arc([0, 0, 0], [1, 0, 0], [0, 0, 1], 8, Math.PI / 6, Math.PI / 3), [0, 0, 0], [0, 0, 1], Math.PI / 2).surface;
ok(attempt(() => P.carriedOn(dome, 70)).borders === 4, 'a small dome takes a long reach', attempt(() => P.carriedOn(dome, 70)).error);

// a curve along the border of a face whose outer loop is the whole patch is on the face
const framed = { outer: [[0, 0], [1, 0], [1, 1], [0, 1]], holes: holed.holes };
for (const [name, c] of [['y = 60', C.line([0, 60, 20], [100, 60, 20])], ['x = 100', C.line([100, 10, 20], [100, 50, 20])]]) {
  const b = run(c, plate, framed, { extent: 'whole' });
  ok(b.pieces.length === 1 && b.off === 0, 'a curve along the border ' + name + ': none of it off the face', show(b));
}

// pull: the nearest point, past the border too
r = pull(C.line([60, 30, 5], [130, 30, 5]), plate, null, {});
ok(near(span(r, 0)[1], 100), 'pull, edge: stops at the border', show(r));
r = pull(C.line([60, 30, 5], [130, 30, 5]), plate, null, { extent: 'beyond', reach: 12 });
ok(near(span(r, 0)[1], 112) && near(r.off, 12), 'pull, beyond 12: ends 12 mm past the border', show(r) + ' ' + span(r, 0));
r = pull(C.line([20, 30, 5], [80, 30, 5]), plate, holed, { extent: 'whole' });
ok(r.pieces.length === 1 && near(r.off, 20), 'pull, whole: across the hole in one piece', show(r));

// closed both ways (a torus) and poles (a sphere): nothing to carry on past
const torus = K.revolve(C.circle([40, 0, 0], [0, 1, 0], 10), [0, 0, 0], [0, 0, 1], 2 * Math.PI).surface;
const sphere = K.revolve(C.arc([0, 0, 0], [1, 0, 0], [0, 0, 1], 30, -Math.PI / 2, Math.PI / 2), [0, 0, 0], [0, 0, 1], 2 * Math.PI).surface;
for (const [name, s, x] of [['torus', torus, 40], ['sphere', sphere, 0]]) {
  const c = C.circle([x, 0, 80], [0, 0, 1], 6);
  const e = run(c, s, null, {}), b = run(c, s, null, { extent: 'beyond', reach: 10 });
  ok(b.borders === 0 && b.pieces.length === e.pieces.length && e.pieces.length > 0 && b.off === 0, 'a ' + name + ' has no border: as at the edge', show(e) + ' ' + show(b));
}
// a full cylinder is closed one way only: two borders
const tube = K.revolve(C.line([0, 30, 0], [100, 30, 0]), [0, 0, 0], [1, 0, 0], 2 * Math.PI).surface;
ok(attempt(() => P.carriedOn(tube, 10)).borders === 2, 'a full cylinder: its two ends are carried on, its seam is not');
ok(attempt(() => P.carriedOn(plate, 0)).error === 'nurbs.err.length', 'a reach of nothing is refused');
ok(run(line, plate, null, { extent: 'further' }).error === 'nurbs.err.project_extent', 'an unknown choice is refused');

// the command: the choice goes through, the result line's numbers come back, the default is as before
let doc = D.newDoc();
let x = D.add(doc, 'surface', plate, { name: 'Plate' }); doc = x.doc; const sid = x.id;
doc = { ...doc, items: doc.items.map((i) => (i.id === sid ? { ...i, trim: holed } : i)) };
x = D.add(doc, 'curve', line, { name: 'Line' }); doc = x.doc; const cid = x.id;
x = D.add(doc, 'surface', torus, { name: 'Ring' }); doc = x.doc; const ring = x.id;
const cmd = (id, o) => attempt(() => TL.run(doc, id, { curves: [cid], surfaces: [sid], ...o }));
let c = cmd('curve.project', {});
ok(c.ids.length === 2 && !c.report.project.extent, 'the command as before: two pieces', c.error);
c = cmd('curve.project', { extent: 'whole' });
ok(c.ids.length === 1 && c.report.project.extent === 'whole' && near(c.report.project.off, 20), 'the command, whole', c.error || JSON.stringify(c.report));
c = cmd('curve.project', { extent: 'beyond', reach: 15 });
ok(c.ids.length === 1 && near(c.report.project.off, 35) && c.report.project.reach === 15 && c.report.project.noBorder === false, 'the command, beyond', c.error || JSON.stringify(c.report));
c = cmd('curve.pull', { extent: 'beyond', reach: 15 });
ok(c.ids.length === 1 && c.report.project.extent === 'beyond', 'the command, pull beyond', c.error || JSON.stringify(c.report));
x = D.add(doc, 'curve', C.circle([40, 0, 80], [0, 0, 1], 6), { name: 'Round' }); doc = x.doc; const round = x.id;
x = D.add(doc, 'surface', K.ruled(C.line([0, 500, 0], [10, 500, 0]), C.line([0, 510, 0], [10, 510, 0])).surface, { name: 'Away' }); doc = x.doc;
c = cmd('curve.project', { curves: [round], surfaces: [ring, x.id], extent: 'beyond', reach: 15 });
ok(c.report?.project.missed === 1 && c.report.project.noBorder === true, 'the command: a surface the curve misses is not the one said to be carried on', c.error || JSON.stringify(c.report));

// the panel: the field, the reach only for Carried on, and Isocurve's own tick box left as it was
const session = new Session(N, { doc });
for (const id of ['curve.project', 'curve.pull']) {
  session.start(id);
  const names = () => session.fields().map((f) => f.name);
  ok(names().includes('extent') && !names().includes('reach') && session.opts.extent === 'edge', id + ': Where the piece ends, at the edge, no reach box', names().join(' '));
  ok(session.setOption('extent', 'beyond') === null && names().includes('reach'), id + ': Carried on shows the reach', names().join(' '));
  ok(session.setOption('reach', '12,5') === null && session.opts.reach === 12.5 && session.setOption('reach', '0') !== null, id + ': the reach is a length over zero');
  ok(session.setOption('extent', 'sideways') !== null && session.opts.extent === 'beyond', id + ': an unknown choice is not taken');
  session.cancel();
}
session.start('surface.isocurve');
ok(session.fields().find((f) => f.name === 'ends')?.kind === 'bool' && session.setOption('ends', 'true') === null && session.opts.ends === true && session.setOption('ends', 'false') === null && session.opts.ends === false, 'Isocurve: Include the edges is still a tick box', JSON.stringify(session.fields()));
session.cancel();

// drawn on a stand-in for the page: just enough of an element for the card
class El {
  constructor(tag) { this.nodeType = 1; this.tagName = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {}; this.value = undefined; }
  set textContent(t) { this.text = String(t); this.children = []; }
  get textContent() { return this.children.length ? this.children.map((c) => c.textContent).join('') : this.text || ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); }
  addEventListener(k, f) { this.listeners[k] = f; }
  append(...c) { this.children.push(...c); }
  replaceChildren(...c) { this.children = c; }
  remove() {}
  querySelector() { return null; }
  find(pred) { if (pred(this)) return this; for (const c of this.children) { const hit = c.find?.(pred); if (hit) return hit; } return null; }
}
globalThis.document = { createElement: (t) => new El(t), createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }) };
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
const t = (k, v = {}) => (typeof words[k] === 'string' ? words[k].replace(/\{(\w+)\}/g, (m, n) => (n in v ? String(v[n]) : m)) : '«' + k + '»');
const { mountSurfacesPanel } = await load('nurbs-ui/panel.js');
async function card(surfaceIds, pick) {
  const lines = [], box = new El('div');
  let panel = null;
  const s = new Session(N, { doc, onChange: (why) => { if (why !== 'focus') panel?.refresh(); } });
  panel = mountSurfacesPanel(box, { t, session: s, view: { mode: 'shaded', cvs: false }, setView() {}, collecting() {}, base: () => 'm', print: (x) => lines.push(x), viewDir: () => DOWN });
  s.start('curve.project'); s.pick({ id: cid }); for (const id of surfaceIds) s.pick({ id });
  const field = (name) => box.find((e) => e.dataset?.nurbsOpt === name);
  const choice = field('extent');
  const options = choice?.tagName === 'select' ? choice.children.map((o) => o.textContent) : [];
  const hidden = !field('reach');
  choice?.listeners.change({ target: { value: pick } });
  const reach = field('reach');
  await box.find((e) => e.dataset?.nurbsRun !== undefined)?.listeners.click({});
  return { options, hidden, reach: !!reach, line: lines.at(-1) || '' };
}
let shown = await card([sid], 'beyond');
ok(shown.options.join(' | ') === 'At the edge | Whole surface | Carried on', 'the panel: a drop-down with the three choices', shown.options.join(' | '));
ok(shown.hidden && shown.reach, 'the panel: the reach box appears when Carried on is picked', JSON.stringify(shown));
ok(shown.line.includes(t('nurbs.ui.project.beyond', { reach: 10, mm: '30' })), 'the panel: the result line says how far and how much is off', shown.line);
shown = await card([ring, sid], 'beyond');
ok(shown.line.includes('Surface carried on by 10 mm'), 'the panel: a ring and a plate, the plate was carried on', shown.line);
doc = { ...doc, items: doc.items.filter((i) => i.id !== sid) };
x = { id: round };
{
  const lines = [], box = new El('div');
  let panel = null;
  const s = new Session(N, { doc, onChange: (why) => { if (why !== 'focus') panel?.refresh(); } });
  panel = mountSurfacesPanel(box, { t, session: s, view: { mode: 'shaded', cvs: false }, setView() {}, collecting() {}, base: () => 'm', print: (v) => lines.push(v), viewDir: () => DOWN });
  s.start('curve.project'); s.pick({ id: x.id }); s.pick({ id: ring });
  s.setOption('extent', 'beyond');
  await box.find((e) => e.dataset?.nurbsRun !== undefined)?.listeners.click({});
  const line = lines.at(-1) || '';
  ok(line.includes(t('nurbs.ui.project.no_border')) && !line.includes('carried on by'), 'the panel: a ring alone, nothing to carry on past, and it does not say it did', line);
}
const keys = ['nurbs.ui.opt.extent', 'nurbs.ui.opt.extent.edge', 'nurbs.ui.opt.extent.whole', 'nurbs.ui.opt.extent.beyond', 'nurbs.ui.opt.reach', 'nurbs.ui.project.whole', 'nurbs.ui.project.beyond', 'nurbs.ui.project.no_border', 'nurbs.err.project_extent', 'nurbs.err.project_reach'];
for (const f of ['en.json', 'es-MX.json']) {
  const lang = JSON.parse(fs.readFileSync(path.join(APP, 'lang', f), 'utf8'));
  ok(keys.every((k) => typeof lang[k] === 'string'), f + ' has every new word', keys.filter((k) => !lang[k]).join(' '));
}

console.log('modelcraft project ends: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
