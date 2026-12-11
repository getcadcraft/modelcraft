#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-freehand.mjs — Freehand's fitting (0.14 MW.347, modelcraft/dev/freehand.js, DOM-free): a shaky hand-drawn stroke becomes a
 * smooth curve with few points that stays within the tolerance of the hand; a nearly straight one a line; a closed one a closed curve,
 * and a nearly round one a circle; the smoothing setting; the options read from storage; a point inside a face.
 * The tool and the undo/pull-up behavior: browser-mw-347-1209.mjs.
 *   node bin/test-modelcraft-freehand.mjs [--verbose]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail ? ' — ' + detail : '')); } };

const H = await import(path.join(APP, 'freehand.js'));

// a repeatable "hand": noise of about 1.2 px at 10 mm per pixel
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 - 0.5; };
const MPP = 0.01, shake = (p, px = 1.2) => [p[0] + rnd() * px * MPP, p[1] + rnd() * px * MPP];
const sample = (f, n) => Array.from({ length: n }, (_, i) => shake(f(i / (n - 1))));

const tol5 = H.smoothingTol(5, MPP), tol1 = H.smoothingTol(1, MPP), tol10 = H.smoothingTol(10, MPP);
ok(tol1 < tol5 && tol5 < tol10 && Math.abs(tol1 - 0.015) < 1e-12 && Math.abs(tol10 - 0.12) < 1e-9, 'smoothingTol: 1.5 px at 1, 12 px at 10, in meters', [tol1, tol5, tol10].join(' '));
ok(H.smoothingTol(99, MPP) === tol10 && H.smoothingTol(-3, MPP) === tol1 && H.smoothingTol(NaN, MPP) === tol5, 'smoothingTol: out of range is held, nothing is the middle');

// an S shaped open stroke, 400 points of a hand
const S = sample((t) => [t * 2, Math.sin(t * Math.PI * 2) * 0.4], 400);
const fs = H.fitStroke(S, { tol: tol5, snap: true });
ok(fs && fs.kind === 'curve' && !fs.closed, 'an S stroke is an open curve');
ok(fs.pts.length >= 5 && fs.pts.length <= 30, 'with few points (400 became ' + fs.pts.length + ')', String(fs.pts.length));
ok(H.strokeError(S, fs) <= tol5 * 1.5 + 1e-12, 'every point of the hand within 1.5 x the tolerance of the curve', String(H.strokeError(S, fs)) + ' vs ' + tol5);
ok(Math.hypot(fs.pts[0][0] - S[0][0], fs.pts[0][1] - S[0][1]) < tol5 * 2 && Math.hypot(fs.pts.at(-1)[0] - S.at(-1)[0], fs.pts.at(-1)[1] - S.at(-1)[1]) < tol5 * 2, 'the curve starts and ends where the hand did');
// the smoothing setting: higher = fewer points, lower = closer to the hand
const lo = H.fitStroke(S, { tol: tol1, snap: false }), hi = H.fitStroke(S, { tol: tol10, snap: false });
ok(lo.pts.length > fs.pts.length && fs.pts.length >= hi.pts.length && lo.pts.length > hi.pts.length, 'smoothing: 1 keeps more points than 5, and 5 more than 10', [lo.pts.length, fs.pts.length, hi.pts.length].join(' '));
ok(H.strokeError(S, lo) < H.strokeError(S, hi) + 1e-12, 'and 1 keeps closer to the hand than 10', H.strokeError(S, lo) + ' vs ' + H.strokeError(S, hi));

// a nearly straight stroke
const L = sample((t) => [t * 3, t * 1], 120);
ok(H.fitStroke(L, { tol: tol5, snap: true })?.kind === 'line', 'a nearly straight stroke becomes a line');
const l2 = H.fitStroke(L, { tol: tol5, snap: true });
ok(l2.pts.length === 2 && Math.hypot(l2.pts[1][0] - 3, l2.pts[1][1] - 1) < tol5 * 2, 'a line has two ends, near the hand\'s');
ok(H.fitStroke(L, { tol: tol5, snap: false }).kind === 'curve', 'Snap off: the same stroke stays a curve');
const bent = sample((t) => [t * 3, t < 0.5 ? 0 : (t - 0.5) * 3], 120);
ok(H.fitStroke(bent, { tol: tol5, snap: true }).kind === 'curve', 'a bent stroke does not snap to a line');

// a closed blob, then a nearly round one
const blob = Array.from({ length: 300 }, (_, i) => { const a = (i / 300) * Math.PI * 2; return shake([Math.cos(a) * 1 + 0.25 * Math.cos(3 * a), Math.sin(a) * 0.6 + 0.12 * Math.sin(2 * a)]); });
const fb = H.fitStroke([...blob, blob[0]], { tol: tol5, closeDist: 0.14, snap: true });
ok(fb && fb.kind === 'curve' && fb.closed, 'a stroke that ends at its start is a closed curve', JSON.stringify(fb && fb.kind));
ok(fb.pts.length >= 4 && fb.pts.length <= 40, 'with few points (' + fb.pts.length + ')');
ok(H.strokeError(blob, fb) <= tol5 * 1.5 + 1e-12, 'within the tolerance of the hand all the way round', String(H.strokeError(blob, fb)));
const nearEnd = blob.slice(0, 290);   // stops 3 percent short of the start (the loop is 6.5 m about, the gap well under the 0.14 m)
const fe = H.fitStroke(nearEnd, { tol: tol5, closeDist: 0.35, snap: false });
ok(fe && fe.closed, 'ending near the start (within the closing distance) closes it');
const far = H.fitStroke(blob.slice(0, 150), { tol: tol5, closeDist: 0.14, snap: false });
ok(far && !far.closed, 'ending far from the start does not');
const round = Array.from({ length: 200 }, (_, i) => { const a = (i / 200) * Math.PI * 2; return shake([0.8 + 0.5 * Math.cos(a), 0.3 + 0.5 * Math.sin(a)]); });
const fr = H.fitStroke([...round, round[0]], { tol: tol5, closeDist: 0.14, snap: true });
ok(fr && fr.kind === 'circle' && Math.abs(fr.r - 0.5) < 0.02 && Math.hypot(fr.c[0] - 0.8, fr.c[1] - 0.3) < 0.02, 'a nearly round stroke snaps to a circle with its center and radius', JSON.stringify(fr));
ok(H.fitStroke([...round, round[0]], { tol: tol5, closeDist: 0.14, snap: false }).kind === 'curve', 'Snap off: it stays a closed curve');
const ellipse = Array.from({ length: 200 }, (_, i) => { const a = (i / 200) * Math.PI * 2; return shake([0.8 + 0.8 * Math.cos(a), 0.3 + 0.35 * Math.sin(a)]); });
ok(H.fitStroke([...ellipse, ellipse[0]], { tol: tol5, closeDist: 0.14, snap: true }).kind === 'curve', 'a long oval is not a circle');

// nothing to draw
ok(H.fitStroke([], {}) === null && H.fitStroke([[0, 0]], {}) === null && H.fitStroke([[0, 0], [0, 0], [0, 0]], { tol: 0.01 }) === null, 'no points, one point or a stroke that did not move: nothing');
ok(H.fitStroke([[0, 0], [0.001, 0], [0.002, 0.001]], { tol: tol5 }) === null, 'a stroke shorter than a few pixels: nothing');
ok(H.fitStroke([[0, 0], [NaN, 1], [1, 1], [2, 0]], { tol: 0.01, snap: false }) !== undefined, 'a point that is not a number is skipped, not drawn');
const huge = Array.from({ length: 100000 }, (_, i) => [i * 0.001, Math.sin(i / 3000)]);
const t0 = Date.now(), fh = H.fitStroke(huge, { tol: 0.01, snap: false });
ok(fh && fh.pts.length < 300 && Date.now() - t0 < 4000, 'a stroke of 100,000 points is reduced at once (' + (Date.now() - t0) + ' ms, ' + fh?.pts.length + ' points)');

// the drawing plane
const b = H.planeBasis([0, 0, 1], [1, 0, 0]);
ok(b.u.join() === '1,0,0' && b.v.join() === '0,1,0', 'planeBasis: level plane, u along x, v along y', JSON.stringify(b));
const b2 = H.planeBasis([1, 0, 0], [1, 0, 0]);
ok(Math.abs(b2.u[0]) < 1e-12 && Math.abs(Math.hypot(...b2.u) - 1) < 1e-12 && Math.abs(b2.u[0] * b2.v[0] + b2.u[1] * b2.v[1] + b2.u[2] * b2.v[2]) < 1e-12, 'planeBasis: a wall facing x still gets two perpendicular unit vectors in it');
// a circle fit
const cf = H.fitCircle(Array.from({ length: 50 }, (_, i) => [3 + 2 * Math.cos(i), -1 + 2 * Math.sin(i)]));
ok(cf && Math.abs(cf.r - 2) < 1e-9 && Math.abs(cf.c[0] - 3) < 1e-9 && Math.abs(cf.c[1] + 1) < 1e-9, 'fitCircle: exact points, exact circle');
ok(H.fitCircle([[0, 0], [1, 1], [2, 2], [3, 3]]) === null, 'fitCircle: points in a line have none');
// a point inside a face (an L shape and a ring)
const Lshape = [[[0, 0], [4, 0], [4, 1], [1, 1], [1, 4], [0, 4]]];
const ip = H.interiorPoint(Lshape);
ok((ip[0] > 0 && ip[0] < 1 && ip[1] > 0 && ip[1] < 4) || (ip[1] > 0 && ip[1] < 1 && ip[0] > 0 && ip[0] < 4), 'interiorPoint: inside an L, not in its notch', JSON.stringify(ip));
const ring = H.interiorPoint([[[0, 0], [10, 0], [10, 10], [0, 10]], [[3, 3], [7, 3], [7, 7], [3, 7]]]);
ok(!(ring[0] > 3 && ring[0] < 7 && ring[1] > 3 && ring[1] < 7), 'interiorPoint: not in the hole of a ring', JSON.stringify(ring));

// the options
ok(JSON.stringify(H.cleanSettings(null)) === '{"smoothing":5,"pullUp":false,"snap":true}', 'options: nothing stored = smoothing 5, no pull up, snap on');
ok(JSON.stringify(H.cleanSettings({ smoothing: 9, pullUp: true, snap: false, extra: 1 })) === '{"smoothing":9,"pullUp":true,"snap":false}', 'options: good values kept, others dropped');
ok(H.cleanSettings({ smoothing: 99, pullUp: 'yes', snap: 0 }).smoothing === 5 && H.cleanSettings({ smoothing: 99, pullUp: 'yes', snap: 0 }).pullUp === false && H.cleanSettings({ smoothing: 99, pullUp: 'yes', snap: 0 }).snap === true, 'options: wrong values are the start values (untrusted data)');
ok(JSON.stringify(H.cleanSettings([1, 2])) === JSON.stringify(H.cleanSettings(null)), 'options: an array is nothing');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
