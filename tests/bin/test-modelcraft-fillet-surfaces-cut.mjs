#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-fillet-surfaces-cut.mjs — what Fillet between surfaces leaves of the two surfaces (modelcraft/dev/nurbs/filletsheet.js,
 * DOM-free), against areas worked out by hand: a pipe that runs into a pipe, posts, balls and rings, wherever their seam lies; a line
 * that does not part a closed surface; cuts that would end on a hole; cuts carried on to a slanted outline; a face past the end of the
 * strip; and the plain cases, which stay as they were.
 *   node bin/test-modelcraft-fillet-surfaces-cut.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };

const N = await import(pathToFileURL(path.join(APP, 'nurbs/index.js')).href);
const { curve: C, construct: K, surface: S, trim: T, tools: TL, doc: D } = N;

const TAU = 2 * Math.PI;
const plane = (a, b, c, d) => { const r = K.planarPatch([a, b, c, d]); return r.surface || r; };
const flat = (x0, y0, x1, y1, z = 0) => plane([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
const wall = (x0, y0, x1, y1, z0, z1) => plane([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]);
/** A pipe from `at` along `dir` (its length); its circle, and so its seam, starts at the direction x. */
const pipe = (at, dir, r, x, y) => K.extrude(C.arc(at, x, y, r, 0, TAU), dir).surface;
/** A post along z from z0 to z1, its seam `turn` degrees from the x axis. */
const post = (r, z0, z1, turn = 0) => { const c = Math.cos(turn / 360 * TAU), s = Math.sin(turn / 360 * TAU); return pipe([0, 0, z0], [0, 0, z1 - z0], r, [c, s, 0], [-s, c, 0]); };
const box = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];   // shares of a surface's parameters
const hole = (...at) => ({ outer: null, holes: [box(...at)] });

/** One fillet: a and b are [which surface, the point clicked]. → what is left of every surface, in mm² */
function fillet(surfaces, a, b, radius, opts = {}) {
  let doc = D.newDoc();
  const ids = surfaces.map((s, i) => { const x = D.add(doc, 'surface', s.surface || s, { name: 'S' + (i + 1) }); doc = s.trim ? D.setTrim(x.doc, x.id, s.trim) : x.doc; return x.id; });
  const click = ([i, p]) => { const f = S.closestPoint(D.item(doc, ids[i]).surface, p); return [f.u, f.v]; };
  const area = (d, id) => { const it = D.item(d, id); return it ? T.area(it.surface, it.trim || null, { tol: 0.005 }) : 0; };
  const before = JSON.stringify(doc);
  let r = null;
  try { r = TL.run(doc, 'surface.fillet_between', { a: ids[a[0]], b: ids[b[0]], pickA: click(a), pickB: click(b), radius, ...opts }); } catch (e) { return { error: e.code || e.stack, left: [], whole: '', q: {} }; }
  ok(JSON.stringify(doc) === before, 'the doc given is not changed');
  const q = r.report.filletBetween, named = (note) => q.notes.filter((n) => n.note === note).map((n) => n.name).join();
  return { q, left: ids.map((id) => area(r.doc, id)), whole: named('whole'), carried: named('carried'), closed: q.closed };
}
/** left: mm² of each surface (null = not looked at); whole: the surfaces the result line says were left whole; carried: cut on past the strip. */
function expect(what, r, left, { whole = '', carried = '', closed = null } = {}) {
  ok(!r.error, what + ': made', r.error);
  if (r.error) return;
  left.forEach((want, i) => { if (want !== null) ok(Math.abs(r.left[i] - want) <= Math.max(0.05, want * 5e-4), `${what}: ${want.toFixed(1)} mm² of surface ${i + 1} is left`, r.left[i].toFixed(1)); });
  ok(r.whole === whole, `${what}: ${whole ? whole + ' is named as left whole' : 'nothing is left whole'}`, r.whole);
  ok(r.carried === carried, `${what}: ${carried ? 'the cut of ' + carried + ' is carried on' : 'no cut is carried on'}`, r.carried);
  if (closed !== null) ok(r.closed === closed, `${what}: the strip ${closed ? 'closes on itself' : 'has two ends'}`);
}

// ---- a tee: a pipe of radius 10 stands on a pipe of radius 20, 120 long, ball radius 2. The ball's center is 22 from the axis of the
// large pipe and 12 from that of the small one, which gives the touch line on each, and the areas as plain integrals
const mean = (f, n = 2000) => { let s = 0; for (let i = 0; i < n; i++) s += f((i + 0.5) / n); return s / n; };
const opening = 20 * mean((x) => { const w = (x - 0.5) * Math.PI, sin = 12 * Math.sin(w) / 22; return 2 * (12 * Math.cos(w)) ** 2 / (22 * Math.sqrt(1 - sin * sin)); }) * Math.PI;
const teeLeft = [TAU * 20 * 120 - opening, TAU * 10 * (50 - mean((x) => Math.sqrt(22 ** 2 - (12 * Math.sin(x * TAU)) ** 2)))];
const tee = (deg) => { const w = deg / 360 * TAU, c = Math.cos(w), s = Math.sin(w); return [pipe([-60, 0, 0], [120, 0, 0], 20, [0, c, s], [0, -s, c]), post(10, 0, 50, deg)]; };
ok(Math.abs(teeLeft[0] - 14651) < 1, 'a tee: about 14,651 of the 15,080 mm² are left', String(teeLeft[0]));
for (const [where, deg] of [['on the far side', -90], ['through the middle of the opening', 90], ['off its middle', 80]]) {
  expect('a tee, the seam ' + where, fillet(tee(deg), [0, [40, 0, 20]], [1, [10, 0, 40]], 2), teeLeft, { closed: true });
}
// the inside of the opening, which the seam divides in two: no one trim shows both halves
expect('a tee, the part inside kept', fillet(tee(90), [0, [1, 1, 20]], [1, [10, 0, 40]], 2), [TAU * 20 * 120, null], { whole: 'S1' });

// ---- a round post through a plate, ball radius 3: a ring of radius 13 on the plate, a cut 3 mm up all round the post
const plate = flat(-30, -30, 30, 30), onPlate = [0, [25, 3, 0]], onPost = [1, [9, 4, 15]], ring = 3600 - Math.PI * 169, shaft = TAU * 10 * 17;
for (const turn of [0, 77]) expect(`a post, its seam at ${turn}°`, fillet([plate, post(10, -20, 20, turn)], onPlate, onPost, 3), [ring, shaft], { closed: true });
expect('a post, trim the plate only', fillet([plate, post(10, -20, 20)], onPlate, onPost, 3, { trim: 'a' }), [ring, TAU * 400]);
expect('a post with a window', fillet([plate, { surface: post(10, -20, 20), trim: hole(0.25, 0.7, 0.5, 0.8) }], onPlate, onPost, 3), [ring, shaft - 5 * Math.PI * 4], { closed: true });
expect('three quarters of a post', fillet([plate, { surface: post(10, -20, 20), trim: { outer: box(0.25, 0, 1, 1), holes: [] } }], [0, [-25, 3, 0]], [1, [-9, 4, 15]], 3), [3600, shaft * 0.75], { whole: 'S1', closed: false });
// the plate reaches only part of the way round: the cut is carried on round the post, whichever side its seam is on
for (const turn of [0, 180]) expect(`a post half on a plate, its seam at ${turn}°`, fillet([flat(0, -30, 30, 30), post(10, -20, 20, turn)], onPlate, onPost, 3), [ring / 2, shaft], { carried: 'S2', closed: false });
expect('a post on the corner of a plate', fillet([flat(0, 0, 30, 30), post(10, -20, 20, 200)], [0, [22, 22, 0]], [1, [7, 7, 15]], 3), [ring / 4, shaft], { carried: 'S2' });

// on a slanted plate the two ends go on along straight lines: these meet where the plate rises away from its edge, not where it rises along it
{
  const slanted = (x, y, high, turn) => [plane([0, -30, -30 * y], [30, -30, 30 * x - 30 * y], [30, 30, 30 * x + 30 * y], [0, 30, 30 * y]), post(10, -high / 2, high / 2, turn)];
  for (const rise of [0.1, -0.1]) {
    const z = (w) => 13 * rise * Math.cos(w) + 3 * Math.hypot(1, rise), end = Math.acos(-3 * rise / (13 * Math.hypot(1, rise))), more = Math.PI - end;
    const under = 2 * end * mean((x) => z(end * x)) + 2 * more * (z(end) - 13 * rise * Math.sin(end) * more / 2);
    for (const turn of [0, 180]) {   // straight in the surface's own parameters, which is not quite straight round the post: within 3 mm²
      const what = `a post half on a plate that rises ${rise} away from its edge, the seam at ${turn}°`, r = fillet(slanted(rise, 0, 40, turn), [0, [25, 3, 25 * rise]], onPost, 3), want = 10 * (TAU * 20 - under);
      expect(what, r, [null, null], { carried: 'S2', closed: false });
      ok(Math.abs(r.left[1] - want) < 3, `${what}: about ${want.toFixed(0)} mm² of the post is left`, String(r.left[1]));
    }
  }
  for (const [x, y, high, turn] of [[0, 0.01, 1000, 0], [0, 0.1, 1000, 180], [0.02, 0.05, 40, 0]]) expect(`a post ${high} high half on a plate that rises ${y} along its edge, the seam at ${turn}°`, fillet(slanted(x, y, high, turn), [0, [25, 3, 25 * x + 3 * y]], onPost, 3), [null, TAU * 10 * high], { whole: 'S2' });
}

// ---- a ball of radius 20 with a post through its middle, over its pole and across its seam: caps of a height worked out by hand
{
  const ball = K.revolve(C.arc([0, 0, 0], [0, 0, -1], [1, 0, 0], 20, 0, Math.PI), [0, 0, 0], [0, 0, 1]).surface;
  const h = Math.sqrt(22 ** 2 - 8 ** 2), left = [TAU * 20 * (20 + 20 * h / 22), TAU * 6 * (50 - h)];
  expect('a ball and a post on its pole', fillet([ball, post(6, 0, 50)], [0, [20, 0, 0]], [1, [6, 0, 40]], 2), left, { closed: true });
  expect('a ball and a post on its seam', fillet([ball, pipe([0, 0, 0], [50, 0, 0], 6, [0, 1, 0], [0, 0, 1])], [0, [0, 0, 20]], [1, [40, 6, 0]], 2), left, { closed: true });
}
{   // a ring is closed both ways: the strip closes over its seam, and one line round it does not part it
  const torus = K.revolve(C.circle([30, 0, 0], [0, 1, 0], 10), [0, 0, 0], [0, 0, 1]).surface;
  expect('a ring lying in a plate', fillet([torus, flat(-60, -60, 60, 60)], [0, [37, 0, 7]], [1, [55, 0, 0]], 3), [4 * Math.PI ** 2 * 300, 14400 - Math.PI * (30 + Math.sqrt(160)) ** 2], { whole: 'S1', closed: true });
}
// a line along a pipe does not part it: it was cut from the line to its seam
expect('a pipe half sunk in a plate', fillet([pipe([-40, 0, 0], [80, 0, 0], 10, [0, 0, 1], [0, -1, 0]), flat(-50, -30, 50, 30)], [0, [0, 7, 7]], [1, [0, 25, 0]], 3), [TAU * 800, 100 * (30 - Math.sqrt(160))], { whole: 'S1', carried: 'S2' });

// ---- cuts that would end on a hole, or run over one: that surface is left whole and named
const up = wall(0, 0, 100, 0, 0, 30), onFlat = [0, [20, 20, 0]], onUp = [1, [20, 0, 15]];
expect('a hole in the way', fillet([{ surface: flat(0, 0, 100, 40), trim: hole(0.45, 0.05, 0.55, 0.4) }, up], onFlat, onUp, 5), [3860, 2500], { whole: 'S1', carried: 'S2' });
expect('a hole smaller than a step', fillet([{ surface: flat(0, 0, 100, 40), trim: hole(0.603, 0.12, 0.605, 0.13) }, up], onFlat, onUp, 5), [4000 - 0.08, 2500], { whole: 'S1' });
expect('a hole smaller than a step under the strip round a post', fillet([{ surface: plate, trim: hole(0.7125, 0.4958, 0.7208, 0.5042) }, post(10, -20, 20)], onPlate, onPost, 3), [3600 - 3600 * 0.0083 * 0.0084, shaft], { whole: 'S1', closed: true });
const short = wall(0, -10, 0, 10, -30, 30), onShort = [1, [0, 0, 20]];
expect('a hole past the end of the strip', fillet([{ surface: plate, trim: hole(0.4, 0.8, 0.8, 0.9) }, short], [0, [20, 0, 0]], onShort, 5), [3600 - 144, 500], { whole: 'S1' });
expect('a hole beside the line stays', fillet([{ surface: flat(0, 0, 100, 40), trim: hole(0.45, 0.5, 0.55, 0.8) }, up], onFlat, onUp, 5), [3500 - 120, 2500]);

// ---- carried straight on to the outline, also a slanted one: heights 58 and 48 mm, 25 mm apart
expect('carried on to a slanted outline', fillet([{ surface: flat(-60, -60, 60, 60), trim: { outer: [[0.25, 0.2], [0.75, 0.3], [0.75, 0.7], [0.25, 0.8]], holes: [] } }, short], [0, [20, 0, 0]], onShort, 5), [25 * (58 + 48) / 2, 500], { carried: 'S1' });
// a small face joined past the end of the strip is not under it: it was taken for used up and removed
expect('a face past the end of the strip', fillet([flat(0, 0, 30, 40), flat(30, 0, 36, 10), wall(0, 0, 30, 0, 0, 30)], [0, [15, 20, 0]], [2, [15, 0, 25]], 12), [30 * 28, 60, 30 * 18]);

// ---- right before, and the same now
expect('two flats that cross', fillet([plate, wall(0, -30, 0, 30, -30, 30)], [0, [20, 0, 0]], onShort, 5), [1500, 1500], { closed: false });
expect('carried on across a plate', fillet([plate, short], [0, [20, 0, 0]], onShort, 5), [1500, 500], { carried: 'S1' });
expect('carried on to a straight outline', fillet([{ surface: flat(-60, -60, 60, 60), trim: { outer: box(0.25, 0.25, 0.75, 0.75), holes: [] } }, short], [0, [20, 0, 0]], onShort, 5), [1500, 500], { carried: 'S1' });
expect('three faces and two', fillet([flat(0, 0, 30, 40), flat(30, 0, 70, 40), flat(70, 0, 100, 40), wall(0, 0, 55, 0, 0, 30), wall(55, 0, 100, 0, 0, 30)], [0, [15, 20, 0]], [3, [25, 0, 15]], 5), [1050, 1400, 1050, 1375, 1125]);
{
  const r = fillet([flat(0, 0, 100, 2), flat(0, 2, 100, 40), wall(0, 0, 100, 0, 0, 30)], [1, [50, 20, 0]], [2, [50, 0, 15]], 5);
  expect('a narrow face under the strip', r, [0, 3500, 2500]);
  ok(r.q.dropped === 1, 'a narrow face under the strip is used up and removed', String(r.q.dropped));
}
expect('round a corner of radius 10', fillet([flat(-10, -10, 60, 60), wall(0, 0, 30, 0, 0, 30), K.extrude(C.arc([30, 10, 0], [0, -1, 0], [1, 0, 0], 10, 0, Math.PI / 2), [0, 0, 30]).surface, wall(40, 10, 40, 50, 0, 30)], [0, [15, 25, 0]], [1, [15, 0, 15]], 4),
  [46 * 56 - (4 - Math.PI) * 9, 30 * 26, 5 * Math.PI * 26, 40 * 26], { carried: 'S1' });

console.log('modelcraft fillet between surfaces, what is left: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
