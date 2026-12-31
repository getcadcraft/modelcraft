#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-arrow-exact.mjs — MW.1739: the head length of the straight and the double arrow of the Shapes shelf, and the three
 * arrows as exact bodies (modelcraft/dev/shapes-shelf-exact.js, DOM-free). Known answers worked out by hand: today's outlines on
 * Auto, a typed length, its limits, the assistant's fields; volumes, faces, places, mirrored and scaled placements, what is refused,
 * and the STEP file, whose arcs are read here from its text.
 *   node bin/test-modelcraft-arrow-exact.mjs [--verbose]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/modelcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === '' ? '' : ' — ' + detail)); } };
const close = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, what, `${a}, want ${b}`);
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const EN = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));

const S = await load('shapes-shelf.js'), P = await load('shapes-shelf-place.js'), A = await load('shapes-shelf-agent.js'), X = await load('shapes-shelf-exact.js');
const { Model } = await load('model.js'), V = await load('vec.js'), N = await load('nurbs/index.js'), { Session } = await load('nurbs-ui/session.js');
(await load('i18n.js')).init({ locale: 'en', strings: EN });

// ---- the head length: Auto is the arrow there was before (corners written down from release 0.16.1) ----
const corners = (id, sizes) => { const s = S.makeShape(id, sizes); return s.pts.slice(0, s.pts.length / 2).map((p) => p.slice(0, 2)); };
const same = (got, want, what) => ok(got.length === want.length && got.every((p, i) => Math.hypot(p[0] - want[i][0], p[1] - want[i][1]) < 1e-12), what, JSON.stringify(got));
const straight = (neck) => [[-0.7, 0.24], [neck, 0.24], [neck, 0], [0.7, 0.4], [neck, 0.8], [neck, 0.56], [-0.7, 0.56]];
const both = (n) => [[-0.8, 0], [-0.8 + n, -0.4], [-0.8 + n, -0.16], [0.8 - n, -0.16], [0.8 - n, -0.4], [0.8, 0], [0.8 - n, 0.4], [0.8 - n, 0.16], [-0.8 + n, 0.16], [-0.8 + n, 0.4]];
const old = { arrow: { width: 1.4, height: 0.8, shaft: 0.4, thickness: 0.2 }, doubleArrow: { width: 1.6, height: 0.8, shaft: 0.4, thickness: 0.2 } };   // sizes as an older file keeps them
same(corners('arrow', old.arrow), straight(0.14), 'an arrow kept without a head length is as it was');
same(corners('doubleArrow', old.doubleArrow), both(0.4), 'and so is a double arrow');
for (const id of ['arrow', 'doubleArrow']) {
  const q = S.shapeSizes(id).find((p) => p.k === 'headl');
  ok(q && q.auto && q.def === 0 && q.len && q.word === 'headlength', id + ': a head length beside the other sizes, Auto to begin with');
  same(corners(id, S.defaultSizes(id)), corners(id, old[id]), id + ': on Auto the head is the one there was');
  ok(P.handleSizes(id).map((h) => h.k).join() === 'width,height,thickness', id + ': the handles are the same', P.handleSizes(id).map((h) => h.k).join());
}
same(corners('arrow', { ...old.arrow, headl: 0.3 }), straight(0.4), 'a typed head length of 0.3: the head starts 0.3 before the tip');
same(corners('doubleArrow', { ...old.doubleArrow, headl: 0.25 }), both(0.25), 'both heads of the double arrow are 0.25 long');
close(S.clampSizes('arrow', { ...old.arrow, headl: 5 }).headl, 0.9 * 1.4, 1e-12, 'arrow: a tenth of the width stays shaft');
close(S.clampSizes('doubleArrow', { ...old.doubleArrow, headl: 5 }).headl, 0.45 * 1.6, 1e-12, 'double arrow: the two heads together leave a tenth');
close(S.clampSizes('arrow', { ...old.arrow, headl: 0.0001 }).headl, 0.0005, 1e-12, 'a head is at least 0.5 mm long');
for (const id of ['arrow', 'doubleArrow']) for (const width of [0.001, 0.02, 1000]) for (const headl of [0, 0.0001, 0.01, 1000]) {
  const sizes = S.clampSizes(id, { ...old[id], width, headl }), c = S.solidCheck(S.makeShape(id, sizes));
  ok(!c.errors.length && JSON.stringify(S.clampSizes(id, sizes)) === JSON.stringify(sizes), `${id} ${width} wide, head ${headl}: one closed body, and the limits settle at once`, c.errors.join());
  ok(headl > 0 === sizes.headl > 0, `${id} ${width} wide, head ${headl}: Auto stays Auto`);
}

{
  // a 5 m arrow with a 3 m head, and a width that cannot be read: the head goes by the 5 m that stay, not by the usual 1.4 m
  const now = { width: 5, height: 2, shaft: 0.4, headl: 3, thickness: 0.2 }, typed = Object.fromEntries(Object.entries(now).map(([k, v]) => [k, String(v)]));
  const r = P.typedSizes('arrow', { ...typed, width: '5 by 2' }, (text) => (/^[\d.]+$/.test(text) ? Number(text) : null), now);
  ok(r.errors.join() === 'width' && r.sizes.width === 5 && r.sizes.headl === 3, 'a width that cannot be read leaves the typed head length alone', JSON.stringify(r));
}

// ---- the assistant ----
const refused = (fn, re, what) => { let said = ''; try { fn(); } catch (e) { said = e.message; } ok(re.test(said), what, said || 'not refused'); };
{
  const m = new Model(), field = (id) => A.shapeList('mm').find((s) => s.shape === id).fields.find((f) => f.field === 'headLength');
  ok(['arrow', 'doubleArrow'].every((id) => field(id)?.type === 'length' && field(id).auto && field(id).default === 'auto'), 'shapes_list: headLength, a length, auto by default', JSON.stringify(field('arrow')));
  const a = m.change('a', (mm) => A.addShape(mm, { shape: 'arrow', fields: { width: 200, height: 100 } }, 'mm'));
  ok(a.made.headLength === 'auto', 'shape_add says that the head length is auto', JSON.stringify(a.made));
  const b = m.change('b', (mm) => A.resizeShape(mm, { id: a.id, fields: { headLength: 50 } }, 'mm'));
  ok(b.made.headLength === '50 mm', 'shape_resize takes a head length', JSON.stringify(b.made));
  refused(() => m.change('c', (mm) => A.resizeShape(mm, { id: a.id, fields: { headLength: 190 } }, 'mm')), /headLength is held at 180 mm/, 'one too long is refused with the longest there is');
  ok(m.change('d', (mm) => A.resizeShape(mm, { id: a.id, fields: { headLength: 'auto' } }, 'mm')).made.headLength === 'auto', 'and auto brings the usual head back');
}

// ---- the exact bodies ----
const place = (id, sizes, W = V.ident(), name = 'Arrow') => X.exactBody(N, { id, sizes: { ...S.defaultSizes(id), ...sizes }, W, name });
const stepOf = (doc) => { const w = N.step.writeStep(doc); return typeof w === 'string' ? w : w.text; };
/** Still true planes and cylinders once Surfaces has taken it in, and in the STEP file saved from there. */
const staysExact = (r) => { const s = new Session(N); s.importDoc(r.doc, 'x'); const b = s.doc.solids?.[0]; return !!b && N.solid.exactWhy(s.doc, b.id) === null && !/B_SPLINE|POLYLINE/.test(stepOf(s.doc)); };
const kinds = (r) => N.solid.solid(r.doc, r.id).brep.surfaces.map((s) => s.kind);
const CURVED = { radius: 0.04, sweep: 120, shaft: 0.008, headw: 0.02, headl: 0.018, thickness: 0.003, heads: 0 };   // millimeters worked out by hand, in meters here
{
  const a = place('arrow', { width: 0.1, height: 0.06, shaft: 0.5, headl: 0.04, thickness: 0.01 });
  // shaft 60 x 30, head 60 x 40 / 2, 10 thick
  ok(!a.problem && a.flat === 9 && a.round === 0 && kinds(a).every((k) => k === 'plane'), 'straight arrow: nine flat faces', JSON.stringify([a.problem, a.flat, a.round]));
  close(a.volume, 10 * (60 * 30 + (60 * 40) / 2), 1e-6, 'straight arrow: 30000 mm³');
  const d = place('doubleArrow', { width: 0.1, height: 0.06, shaft: 0.5, headl: 0.03, thickness: 0.01 });
  ok(d.flat === 12 && d.round === 0, 'double arrow: twelve flat faces');
  close(d.volume, 10 * (40 * 30 + 2 * (60 * 30) / 2), 1e-6, 'double arrow: 30000 mm³');
  for (const heads of [0, 1]) {
    const c = place('curvedArrow', { ...CURVED, heads }), n = heads + 1, brep = N.solid.solid(c.doc, c.id).brep;
    ok(!c.problem && c.flat === 4 + n && c.round >= 2 + 2 * n, `curved arrow, ${n} head(s): flat ends and head backs, round sides`, JSON.stringify([c.problem, c.flat, c.round]));
    // shaft: width x (arc - heads x head length); each head: head width x head length / 2; 3 thick
    const want = 3 * (8 * ((40 * 2 * Math.PI) / 3 - n * 18) + (n * 20 * 18) / 2);
    close(c.volume, want, want * 1e-5, `curved arrow, ${n} head(s): the volume of the true arrow`);
    const r = brep.surfaces.filter((s) => s.kind === 'cylinder').map((s) => s.r);
    ok([36, 44].every((w) => r.some((v) => Math.abs(v - w) < 1e-9)), `curved arrow, ${n} head(s): the shaft is two true cylinders of radius 36 and 44`, r.join());
  }
  // the outline: every side of a head stays within a hundredth of a millimeter of the true curve and has no corner on the way
  const out = X.exactOutline('curvedArrow', CURVED), mid = S.curvedArrowMiddle(CURVED);
  ok(out.every((g, i) => g.b === out[(i + 1) % out.length].a || Math.hypot(g.b[0] - out[(i + 1) % out.length].a[0], g.b[1] - out[(i + 1) % out.length].a[1]) < 1e-12), 'the outline is closed');
  const half = Math.PI / 3, head = 18 / 40;
  let worst = 0, seen = 0, bend = 0;
  const heading = (g, p) => { const v = [p[0] - g.c[0], p[1] - g.c[1]], l = Math.hypot(...v); return [(-v[1] / l) * g.turn, (v[0] / l) * g.turn]; };
  out.forEach((g, i) => {
    if (!g.c || [0.036, 0.044].some((r) => Math.abs(g.r - r) < 1e-12)) return;
    const from = Math.atan2(g.a[1] - g.c[1], g.a[0] - g.c[0]);
    let turn = Math.atan2(g.b[1] - g.c[1], g.b[0] - g.c[0]) - from;
    turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
    for (let k = 0; k <= 8; k++) {
      const a = from + (turn * k) / 8, x = g.c[0] + g.r * Math.cos(a) + mid[0], y = g.c[1] + g.r * Math.sin(a) + mid[1];
      const t = (Math.atan2(y, x) - (half - head)) / head, side = Math.hypot(x, y) - 0.04;   // 0 at the back of the head, 1 at the tip
      worst = Math.max(worst, Math.abs(Math.abs(side) - 0.01 * (1 - t))); seen++;
    }
    const nx = out[i + 1];
    if (nx?.c && Math.hypot(g.b[0] + mid[0], g.b[1] + mid[1]) !== 0.04 && Math.abs(Math.hypot(g.b[0] + mid[0], g.b[1] + mid[1]) - 0.04) > 1e-9) { const p = heading(g, g.b), q = heading(nx, nx.a); bend = Math.max(bend, Math.abs(p[0] * q[1] - p[1] * q[0])); }
  });
  ok(seen > 30 && worst < 1.2e-5, 'the sides of the head are arcs within 0.012 mm of the true curve', `${seen} points, ${worst * 1000} mm`);
  ok(bend < 1e-9, 'and each arc runs into the next without a corner', bend);
}
// every size the shelf takes
for (const id of X.EXACT_SHAPES) {
  const q = S.shapeSizes(id), sets = { default: {}, smallest: Object.fromEntries(q.map((p) => [p.k, p.min])), largest: Object.fromEntries(q.map((p) => [p.k, p.max])) };
  if (id === 'curvedArrow') sets['nearly round'] = { radius: 0.006, sweep: 340, shaft: 0.004, headw: 0.0118, headl: 0.008, thickness: 0.002, heads: 1 };
  for (const [n, sizes] of Object.entries(sets)) {
    const r = place(id, sizes), c = S.solidCheck(S.makeShape(id, { ...S.defaultSizes(id), ...sizes }));
    ok(!r.problem && staysExact(r) && Math.abs(r.volume / (c.volume * 1e9) - 1) < 0.01, `${id} ${n}: one closed exact solid as large as the shape`, JSON.stringify([r.problem, r.volume, c.volume * 1e9]));
  }
}

// ---- where the shape stands ----
const turned = (() => { const c = Math.cos(0.7), s = Math.sin(0.7), z = V.norm([1, 2, 2]), x = V.norm(V.cross([0, 0, 1], z)), y = V.cross(z, x), u = x.map((v, k) => v * c + y[k] * s), w = x.map((v, k) => -v * s + y[k] * c); return [...u, 0, ...w, 0, ...z, 0, 3, -2, 5, 1]; })();
const scaled = (x, y, z) => V.mmul(turned, [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
const boxOf = (id, sizes, W) => { const lo = [Infinity, Infinity, Infinity], hi = lo.map((v) => -v); for (const p of S.makeShape(id, { ...S.defaultSizes(id), ...sizes }).pts) V.apply(W, p).forEach((v, k) => { lo[k] = Math.min(lo[k], v * 1000); hi[k] = Math.max(hi[k], v * 1000); }); return [...lo, ...hi]; };
for (const [id, sizes, tol] of [['arrow', { headl: 0.5 }, 1e-6], ['doubleArrow', {}, 1e-6], ['curvedArrow', CURVED, 0.15]]) {
  const one = place(id, sizes).volume;
  for (const [n, W, k] of [['turned and moved', turned, 1], ['mirrored', scaled(-1, 1, 1), 1], ['upside down by a mirror', scaled(1, 1, -1), 1], ['twice as large', scaled(2, 2, 2), 8], ['three times as thick', scaled(1, 1, 3), 3]]) {
    const r = place(id, sizes, W);
    if (r.problem) { ok(false, `${id} ${n}`, r.problem); continue; }
    const b = N.brep.bboxOf(N.solid.solid(r.doc, r.id).brep), want = boxOf(id, sizes, W);
    ok([...b.lo, ...b.hi].every((v, i) => Math.abs(v - want[i]) < tol), `${id} ${n}: where the shape is`, JSON.stringify([b.lo, b.hi, want]));
    close(r.volume / one, k, 1e-7, `${id} ${n}: ${k} times the volume, facing out`);
  }
}
for (const id of ['arrow', 'doubleArrow']) {
  const r = place(id, {}, scaled(2, 1, 1)), b = r.problem ? null : N.brep.bboxOf(N.solid.solid(r.doc, r.id).brep), want = boxOf(id, {}, scaled(2, 1, 1));
  ok(b && [...b.lo, ...b.hi].every((v, i) => Math.abs(v - want[i]) < 1e-6), `${id} stretched one way: exact too, all its faces are flat`, r.problem || '');
}
ok(place('curvedArrow', CURVED, scaled(2, 1, 1)).problem === 'uneven' && EN['sh.exact.bad.uneven'], 'a curved arrow stretched one way is refused in words: its sides are no circles');
ok(place('curvedArrow', CURVED, V.mmul(turned, [1, 0, 0, 0, 0, 1, 0, 0, 0.3, 0, 1, 0, 0, 0, 0, 1])).problem === 'uneven', 'and so is a slanted one');

// a short, shallow arc far from the origin has too few digits left to be kept as an arc: refused, never handed over as splines
{
  const thin = { radius: 0.2, sweep: 30, shaft: 0.005, headw: 0.008, headl: 0.008, thickness: 0.002 }, near = place('curvedArrow', thin), said = [];
  ok(!near.problem && staysExact(near), 'a small arrow near the origin is exact in Surfaces and in its STEP file', near.problem || '');
  for (const at of [[0, 0, 0], [31.7, -18.3, 2.4], [140.1, 77.7, 5.3], [1234.567, 891.011, 12.3]]) { const r = place('curvedArrow', thin, V.mmul(V.translation(at), turned)); said.push(r.problem || (staysExact(r) ? 'exact' : 'lost')); }
  ok(said[0] === 'exact' && said.includes('far') && said.every((w) => w === 'exact' || w === 'far'), 'far from it the arrow is exact or refused in words, never without its arcs', said.join());
}

// ---- a placed arrow, and one that was edited since ----
{
  const m = new Model();
  const id = m.change('a', (mm) => A.addShape(mm, { shape: 'curvedArrow', at: [1, 2, 0] }, 'm')).id, q = X.exactArrowOf(m, [], id);
  ok(q && q.id === 'curvedArrow' && q.name === 'Curved arrow' && q.W[12] === 1 && q.W[13] === 2, 'a placed arrow is found with its sizes and its place', JSON.stringify(q));
  const box = m.change('b', (mm) => A.addShape(mm, { shape: 'box' }, 'm')).id;
  ok(X.exactArrowOf(m, [], box) === null && X.exactArrowOf(m, [], 999) === null, 'another shape or nothing: none');
  const again = new Model(); again.load(JSON.parse(JSON.stringify(m.toJSON())));
  ok(X.exactArrowOf(again, [], id)?.sizes.radius === 0.6, 'still found after the file is saved and opened');
  const g = m.change('g', (mm) => mm.makeGroup(mm.root, [{ t: 'i', id }], 'group'));
  m.root.insts.get(g).m = V.mmul([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, 0, 0, 1], m.root.insts.get(g).m);
  const inner = [...m.def(m.root.insts.get(g).def).insts.keys()][0], w = X.exactArrowOf(m, [g], inner)?.W;
  ok(w && Math.hypot(w[12] - 11, w[13] - 2, w[14]) < 1e-9, 'in a group that was moved: the place in the model, not in the group', JSON.stringify(w));
  // a corner moved inside the box: the kept signature (box and counts) does not notice, the exact body would not be this shape
  const s = m.change('c', (mm) => A.addShape(mm, { shape: 'arrow' }, 'm')).id, mesh = m.def(m.root.insts.get(s).def).mesh;
  ok(X.exactArrowOf(m, [], s), 'a straight arrow');
  mesh.P[3] -= 0.1;
  ok(X.exactArrowOf(m, [], s) === null, 'an arrow with a corner moved by hand since is not made again from its sizes');
}

// ---- into Surfaces, and out as STEP ----
{
  const r = place('curvedArrow', { ...CURVED, heads: 1 }, turned, 'Turn left'), s = new Session(N), before = s.doc;
  const got = s.importDoc(r.doc, EN['sh.exact.undo']), b = s.doc.solids?.[0];
  ok(got.ok && s.doc.solids.length === 1 && b.name === 'Turn left' && b.faces.length === r.flat + r.round, 'Surfaces lists one solid with the name of the shape', JSON.stringify([got.ok, b?.name]));
  ok(N.solid.exactWhy(s.doc, b.id) === null, 'and it is still exact there', N.solid.exactWhy(s.doc, b.id));
  ok(s.undo() === EN['sh.exact.undo'] && s.doc.items.length === before.items.length, 'one Undo step there takes it out');
  const step = stepOf(r.doc), count = (w) => step.split(new RegExp(`=\\s*${w}\\s*\\(`)).length - 1;
  ok(count('MANIFOLD_SOLID_BREP') === 1 && count('CYLINDRICAL_SURFACE') === r.round && count('PLANE') === r.flat && !/B_SPLINE/.test(step), 'STEP: one closed solid of planes and cylinders, no splines', JSON.stringify([count('CYLINDRICAL_SURFACE'), count('PLANE')]));
  const radii = [...step.matchAll(/=\s*CIRCLE\s*\([^)]*,\s*([0-9.E+-]+)\s*\)/g)].map((q) => Number(q[1]));
  ok(radii.length === 2 * r.round && [36, 44].every((w) => radii.filter((v) => Math.abs(v - w) < 1e-6).length === 2), 'STEP: every round side is bounded by true arcs, 36 and 44 mm at the shaft', `${radii.length} arcs`);
  const back = N.step.readStep(step), bd = back.doc || back, bs = N.solid.solids(bd)[0];
  ok(bs && N.solid.exactWhy(bd, bs.id) === null && Math.abs(N.solid.measure(bd, bs.id).volume / r.volume - 1) < 1e-9, 'read back: the same exact solid');
}

// ---- the words ----
const keys = ['make', 'title', 'none', 'working', 'done', 'done.round', 'stays', 'undo', 'bad.uneven', 'bad.far', 'bad.failed'].map((k) => 'sh.exact.' + k);
ok(keys.every((k) => typeof EN[k] === 'string' && EN[k]), 'every word of the exact body is in the language file', keys.filter((k) => !EN[k]).join());
// the Help names the boxes and buttons as the app does
const help = fs.readFileSync(path.join(APP, 'help/shapes.md'), 'utf8').replace(/\r/g, ''), part = help.slice(help.indexOf('\n## Arrow and double arrow'), help.indexOf('\n## Trapezohedron'));
const words = new Set(Object.values(EN)), named = [...part.matchAll(/\{\{ui:([^}]+)\}\}/g)].map((q) => q[1]);
ok(/## An arrow as an exact body/.test(part) && named.includes(EN['sh.exact.make']) && named.every((w) => words.has(w)), 'the Help tells of the head length and the exact body, in the words of the app', named.filter((w) => !words.has(w)).join());

console.log(`${pass} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
