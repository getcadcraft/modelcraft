#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-inflate.mjs — Inflate (0.13 MW.84), mesh/inflate.js and its curve glue, DOM-free, light (a second or two).
 *   node bin/test-modelcraft-inflate.mjs [--build dev]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft', bi > 0 ? process.argv[bi + 1] : 'dev');
const { inflateOutline, inflateCurve, curveOutlines, outlineProblem, cleanInflate, effectiveCurve } = await import(path.join(APP, 'mesh/inflate.js'));
const { newCurve, cleanCurve, curveMesh } = await import(path.join(APP, 'mesh/curve.js'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; if (process.argv.includes('--verbose')) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m); } };
const circ = (r, n = 48, rev = false, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => { const t = (rev ? -1 : 1) * 2 * Math.PI * i / n; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
const zs0 = (m) => { const out = []; for (let v = 0; v < m.nv; v++) { if (m.vertDead?.(v)) continue; out.push(m.pos(v)[2]); } return out; };
const same = (a, b, tol) => Math.abs(a - b) <= tol;

const closed = (m, name) => { const I = m.info(); ok(I.closed && I.boundary === 0 && I.loose === 0 && I.volume > 0, `${name}: closed, no open edge, no loose point, positive volume (${I.faces} faces)`); return I; };
const shapes = {
  circle: [circ(0.5)],
  ring: [circ(0.5), circ(0.2, 32, true)],
  L: [[[0, 0], [1, 0], [1, 0.3], [0.3, 0.3], [0.3, 1], [0, 1]]],
  'two islands': [circ(0.3, 32, false, -0.5, 0), [[0.1, -0.3], [0.8, -0.3], [0.8, 0.3], [0.5, 0.3], [0.5, 0], [0.1, 0]]],
};
for (const [name, loops] of Object.entries(shapes)) for (const sides of ['both', 'one']) for (const profile of ['round', 'flat', 'pointed']) {
  const m = inflateOutline(loops, { height: 0.2, profile, sides, detail: 0.05 });
  closed(m, `${name} / ${sides} / ${profile}`);
}

// the middle of a circle (r 0.5, height 0.2)
for (const [profile, lo] of [['round', 0.17], ['flat', 0.19], ['pointed', 0.17]]) {
  const m = inflateOutline([circ(0.5, 64)], { height: 0.2, profile, detail: 0.04 }), bb = m.bounds(), b = [bb.min, bb.max];
  ok(b[1][2] > lo && b[1][2] <= 0.2 + 1e-9, `circle ${profile}: top ${b[1][2].toFixed(4)} (0.2 wanted, relaxed)`);
  ok(same(b[0][2], -b[1][2], 1e-9), `circle ${profile}: both sides mirror`);
}
// round vs flat vs pointed volume order: flat fullest, pointed least
const vol = (p) => inflateOutline([circ(0.5, 64)], { height: 0.2, profile: p, detail: 0.04 }).info().volume;
ok(vol('flat') > vol('round') && vol('round') > vol('pointed'), 'volume: flat > round > pointed');
// one side: a flat back at z = 0, nothing below
{
  const m = inflateOutline([circ(0.5, 64)], { height: 0.2, sides: 'one', detail: 0.04 }), bb = m.bounds(), b = [bb.min, bb.max];
  ok(same(b[0][2], 0, 1e-12) && b[1][2] > 0.17, `one side: back flat at 0, top ${b[1][2].toFixed(3)}`);
}
// share: height as a share of 2 D (the widest part)
{
  const m = inflateOutline([circ(0.5, 64)], { height: 0.5, heightMode: 'share', detail: 0.04 }), bb = m.bounds(), b = [bb.min, bb.max];
  ok(b[1][2] > 0.45 && b[1][2] <= 0.5 + 1e-9, `share 0.5 of 2 D = ${b[1][2].toFixed(3)} (about 0.5)`);
}
// ring: the hole stays open (no point inside the hole is a vertex; the shape stays closed with genus 1: V − E + F = 0)
{
  const m = inflateOutline(shapes.ring, { height: 0.2, detail: 0.05 }), I = m.info();
  ok(I.verts - I.edges + I.faces === 0, `ring: Euler number 0 (a torus): ${I.verts - I.edges + I.faces}`);
  let inHole = 0; for (let v = 0; v < m.nv; v++) { if (m.vertDead?.(v)) continue; const p = m.pos(v); if (Math.hypot(p[0], p[1]) < 0.19) inHole++; }
  ok(inHole === 0, 'ring: no point inside the hole');
}
// leaf: highest where widest, low at the tip
{
  const leaf = []; const N = 80;
  for (let i = 0; i < N; i++) { const t = (i / N) * 2 * Math.PI; const x = Math.cos(t), w = Math.sin(t) * 0.45 * (1 - 0.5 * (x + 1) / 2) * (1 + 0); leaf.push([x, w]); }
  const m = inflateOutline([leaf], { height: 0.3, detail: 0.05 });
  closed(m, 'leaf');
  const high = (x0, x1) => { let h = 0; for (let v = 0; v < m.nv; v++) { if (m.vertDead?.(v)) continue; const p = m.pos(v); if (p[0] >= x0 && p[0] <= x1 && p[2] > h) h = p[2]; } return h; };
  ok(high(-0.5, 0.2) > 0.25 && high(0.93, 1.01) < 0.5 * high(-0.5, 0.2), `leaf: ${high(-0.5, 0.2).toFixed(3)} at the wide part, ${high(0.93, 1.01).toFixed(3)} near the tip`);
}
// detail scales the points: half the spacing, about four times the faces
{
  const a = inflateOutline([circ(0.5, 64)], { detail: 0.1 }).info().faces, b = inflateOutline([circ(0.5, 64)], { detail: 0.05 }).info().faces;
  ok(b / a > 2.8 && b / a < 4.6, `points scale with detail: ${a} faces at 0.1, ${b} at 0.05`);
}
// refusals
const code = (f) => { try { f(); return null; } catch (e) { return e.code || e.message; } };
ok(code(() => inflateOutline([[[0, 0], [1, 1], [1, 0], [0, 1]]])) === 'crossing', 'a bow-tie outline is refused as crossing');
ok(code(() => inflateOutline([[[0, 0], [1, 0]]])) === 'empty', 'two points are refused');
ok(outlineProblem([circ(0.5), circ(0.2, 32, true)]) === null, 'a ring has no problem');
ok(code(() => inflateOutline([circ(1000, 64)], { detail: 0.001 })) === 'toomany', 'too fine a detail is refused, not hung');
const open = newCurve('bezier', 1);
ok(code(() => curveOutlines(open)) === 'open', 'an open curve is refused');
const bent = newCurve('bezier-circle', 1); bent.splines[0].points[1].p[2] = 0.3; bent.splines[0].points[1].hl[2] = 0.3; bent.splines[0].points[1].hr[2] = 0.3;
ok(code(() => curveOutlines(bent)) === 'notflat', 'a curve bent out of its plane is refused');
const self = newCurve('bezier-circle', 1); self.splines[0].type = 'poly'; self.splines[0].points = [[0, 0, 0], [1, 1, 0], [1, 0, 0], [0, 1, 0]].map((p) => ({ p, hl: p, hr: p, h: 'auto', w: 1, radius: 1, tilt: 0 }));
ok(code(() => inflateCurve(self, {})) === 'crossing', 'a curve that crosses itself is refused');
// a curve: bezier circle, settings kept through cleanCurve; curveMesh makes it; followed source swaps the splines
{
  const c = newCurve('bezier-circle', 1); c.inflate = { height: 0.5, heightMode: 'share', profile: 'flat', sides: 'one', detail: 0.05, follow: true, src: 'd1' };
  const k = cleanCurve(c);
  ok(k.inflate && k.inflate.profile === 'flat' && k.inflate.sides === 'one' && k.inflate.src === 'd1', 'cleanCurve keeps the inflate settings');
  const m = curveMesh(k), I = m.info();
  ok(I.closed && I.faces > 200, `curveMesh of an inflated circle: closed, ${I.faces} faces`);
  const big = newCurve('bezier-circle', 2), defs = new Map([['d1', { curve: big }]]);
  ok(effectiveCurve(defs, k).splines === big.splines, 'following: the source splines are used');
  ok(effectiveCurve(defs, { ...k, inflate: { ...k.inflate, follow: false } }).splines === k.splines, 'not following: its own');
  ok(cleanInflate({ height: -4, profile: 'x', detail: 'a' }).profile === 'round', 'cleanInflate: bad values fall back');
  ok(cleanCurve({ ...c, inflate: 'junk' }).inflate === undefined, 'cleanCurve drops a junk inflate');
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
