/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-modelcraft-usd-copy-colors.mjs: the copies of one component keep their own colors when a USD file is imported.
 *
 * In USD the copies share one prototype, and each copy can be bound to a material of its own, which the parts of the prototype with no material
 * take. The importer painted the shared prototype with the first copy's material, so every copy came in with that color. The color is now on the
 * copy, so exploding a copy has to keep it.
 *
 *   node bin/test-modelcraft-usd-copy-colors.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const app = (p) => import(pathToFileURL(path.join(APP, p)).href);
const VERBOSE = process.argv.includes('--verbose');
let pass = 0, fail = 0;
const ok = (c, what, detail) => { if (c) { pass++; if (VERBOSE) console.log('  ok    ' + what); } else { fail++; console.log('  FAIL  ' + what + (detail === undefined ? '' : ' - ' + JSON.stringify(detail))); } };
(await app('i18n.js')).init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, addPolygon, pushPull, rectPts } = await app('model.js');
const { saveUsd, importUsd, readUsdScene } = await app('usd-modelcraft.js');
const { worldFaces } = await app('io/ply.js');

const at = (x, y = 0, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
/** What is seen: for each whole-meter step along X, the colors of the faces that start there ('-' = unpainted), and their area. */
function seen(model) {
  const out = {};
  worldFaces(model, (c) => {
    const [a, b, d] = c.map((q) => q.pos), x = Math.floor(Math.min(a[0], b[0], d[0]) / 10 + 1e-6) * 10;
    const u = b.map((v, k) => v - a[k]), w = d.map((v, k) => v - a[k]);
    const area = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    const col = c[0].col ? '#' + c[0].col.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') : '-';
    ((out[x] ||= {})[col] = (out[x][col] || 0) + area);
  }, { triangles: true });
  return Object.entries(out).sort((a, b) => a[0] - b[0]).map(([x, c]) => x + ': ' + Object.entries(c).sort().map(([k, v]) => k + ' ' + +v.toFixed(3)).join(', ')).join(' | ');
}
const text = async (d) => (typeof d === 'string' ? new TextEncoder().encode(d) : d instanceof Uint8Array ? d : new Uint8Array(await d.arrayBuffer()));
const read = (bytes) => { const m = new Model(), r = importUsd(m, bytes, 'x'); m.place(m.root, r.def.id, at(0)); return { m, r, components: [...m.defs.values()].filter((d) => d.kind === 'component').length }; };
const cube = (d, x, color = null) => { const had = new Set(d.faces.keys()); addPolygon(d, rectPts([x, 0, 0], [1, 0, 0], [0, 1, 0], 1, 1)); pushPull(d, [...d.faces.keys()].find((k) => !had.has(k)), 1); if (color) for (const [k, f] of d.faces) if (!had.has(k)) f.color = color; };

console.log('ModelCraft\'s own USD, imported');
for (const [what, make] of [
  ['two copies, red and green', (m) => { const c = m.newDef('component', 'Box'); cube(c, 0); ['#ff0000', '#00ff00'].forEach((p, i) => { m.root.insts.get(m.place(m.root, c.id, at(i * 10))).color = p; }); }],
  ['the first copy plain, the second red', (m) => { const c = m.newDef('component', 'Box'); cube(c, 0); m.place(m.root, c.id, at(0)); m.root.insts.get(m.place(m.root, c.id, at(10))).color = '#ff0000'; }],
  ['a painted part keeps its paint in a painted copy', (m) => { const c = m.newDef('component', 'Box'); cube(c, 0); cube(c, 3, '#0000ff'); m.root.insts.get(m.place(m.root, c.id, at(0))).color = '#ff0000'; m.place(m.root, c.id, at(10)); }],
  ['copies in a painted group take the group\'s color, one has its own', (m) => {
    const c = m.newDef('component', 'Box'), g = m.newDef('group', 'Group'); cube(c, 0);
    m.place(g, c.id, at(0)); g.insts.get(m.place(g, c.id, at(10))).color = '#00ff00';
    m.root.insts.get(m.place(m.root, g.id, at(0))).color = '#ff0000'; m.place(m.root, c.id, at(20));
  }],
]) {
  const m = new Model(); make(m);
  for (const format of ['usda', 'usdc', 'usdz']) {
    const r = read(await text(saveUsd(m.toJSON(), m, { format, name: 'x' }).data));
    ok(seen(r.m) === seen(m) && r.components === 1, `${what} (.${format}), still one component`, { want: seen(m), got: seen(r.m), components: r.components });
  }
}

console.log('USD of another program');
{
  const MAT = (n, rgb) => `def Material "${n}" { token outputs:surface.connect = </W/M/${n}/S.outputs:surface>
      def Shader "S" { uniform token info:id = "UsdPreviewSurface"
        color3f inputs:diffuseColor = (${rgb})
        token outputs:surface } }`;
  const QUAD = (n, x, more = '') => `def Mesh "${n}" { int[] faceVertexCounts = [4]
      int[] faceVertexIndices = [0, 1, 2, 3]
      point3f[] points = [(${x}, 0, 0), (${x + 1}, 0, 0), (${x + 1}, 1, 0), (${x}, 1, 0)]
      ${more} }`;
  const COPY = (n, x, bind, { type = 'Xform', ref = '/P/Part', look = '', body = '' } = {}) => `def ${type} "${n}" (instanceable = true
      references = <${ref}>
      ${look ? `variants = { string look = "${look}" }` : ''}) { ${bind ? `rel material:binding = </W/M/${bind}>` : ''}
      ${body}
      double3 xformOp:translate = (${x}, 0, 0)
      uniform token[] xformOpOrder = ["xformOp:translate"] }\n`;
  const file = (part, copies, groupBind = '', protos = '') => new TextEncoder().encode(`#usda 1.0
( defaultPrim = "W"
  metersPerUnit = 1
  upAxis = "Z" )
class "P" { ${protos || `def Xform "Part" { ${part} }`} }
def Xform "W" { ${groupBind ? `rel material:binding = </W/M/${groupBind}>` : ''}
  def Scope "M" { ${MAT('Red', '1, 0, 0')}
    ${MAT('Green', '0, 1, 0')}
    ${MAT('Blue', '0, 0, 1')} }
  ${copies} }
`);
  const check = (what, bytes, want, components) => { const r = read(bytes); ok(seen(r.m) === want && r.components === components, what, { want, got: seen(r.m), components: r.components }); };
  const two = COPY('A', 0, 'Red') + '\n' + COPY('B', 10, 'Green');
  check('two copies bound to their own materials', file(QUAD('Q', 0), two), '0: #ff0000 1 | 10: #00ff00 1', 1);
  check('a part bound inside the prototype keeps its material', file(QUAD('Q', 0) + QUAD('R', 2, 'rel material:binding = </W/M/Blue>'), two), '0: #0000ff 1, #ff0000 1 | 10: #0000ff 1, #00ff00 1', 1);
  check('a material on the group above: for the copies without one', file(QUAD('Q', 0), COPY('A', 0, '') + COPY('B', 10, 'Green'), 'Blue'), '0: #0000ff 1 | 10: #00ff00 1', 1);
  const tint = 'color3f[] primvars:displayColor = [(1, 1, 0)] ( interpolation = "constant" )';
  check('display color: shows in a copy with no material, hidden by a copy\'s material', file(QUAD('Q', 0, tint), COPY('A', 0, '') + COPY('B', 10, 'Green') + COPY('C', 20, 'Red')), '0: #ffff00 1 | 10: #00ff00 1 | 20: #ff0000 1', 2);
  check('the same with the copies in another order', file(QUAD('Q', 0, tint), COPY('A', 0, 'Green') + COPY('B', 10, '') + COPY('C', 20, 'Red')), '0: #00ff00 1 | 10: #ffff00 1 | 20: #ff0000 1', 2);
  check('a display color for each face, in a group in the part, beside a plain mesh', file(`def Xform "G" { ${QUAD('Q', 0, tint.replace('constant', 'uniform'))} ${QUAD('R', 2)} }`, two + COPY('C', 20, '')), '0: #ff0000 2 | 10: #00ff00 2 | 20: #ffff00 1, - 1', 2);
  check('a part with a material and a display color needs no second component', file(QUAD('Q', 0, tint + '\nrel material:binding = </W/M/Blue>'), COPY('A', 0, '') + COPY('B', 10, 'Green')), '0: #0000ff 1 | 10: #0000ff 1', 1);
  check('a part bound to a material that is not there keeps its display color, in a copy as outside one', file(QUAD('Q', 0, tint + '\nrel material:binding = </W/M/None>'), two + `def Xform "G" { rel material:binding = </W/M/Red>\n ${QUAD('Q', 20, tint + '\nrel material:binding = </W/M/None>')} }`), '0: #ffff00 1 | 10: #ffff00 1 | 20: #ffff00 1', 1);
  check('and beside a part that takes the copy\'s', file(QUAD('Q', 0, tint + '\nrel material:binding = </W/M/None>') + QUAD('R', 2, tint), two), '0: #ff0000 1, #ffff00 1 | 10: #00ff00 1, #ffff00 1', 1);
  check('the copies are meshes themselves', file('', COPY('A', 0, 'Red', { type: 'Mesh' }) + COPY('B', 10, 'Green', { type: 'Mesh' }), '', QUAD('Part', 0)), '0: #ff0000 1 | 10: #00ff00 1', 1);
  check('a copy in a copy', file('', two, '', `def Xform "Part" { ${COPY('N', 0, 'Blue', { ref: '/P/Sub' })}${COPY('N2', 3, '', { ref: '/P/Sub' })} } def Xform "Sub" { ${QUAD('Q', 0, tint)} }`), '0: #0000ff 1, #ff0000 1 | 10: #0000ff 1, #00ff00 1', 1);
  const scatter = (more) => `def PointInstancer "PI" { rel prototypes = [</P/Part/PI/Pr>]
      int[] protoIndices = [0, 0]
      point3f[] positions = [(0, 0, 0), (3, 0, 0)]
      ${QUAD('Pr', 0, more)} }`;
  check('a point instancer in the copies', file(scatter(''), two), '0: #ff0000 2 | 10: #00ff00 2', 2);
  check('a point instancer with a display color in the copies', file(scatter(tint), two), '0: #ff0000 2 | 10: #00ff00 2', 2);
  const looks = (bind) => `def Xform "Part" ( variants = { string look = "red" }
      prepend variantSets = "look" ) { ${QUAD('Q', 0)}
      variantSet "look" = { "red" { ${bind('Red')} }
        "green" { ${bind('Green')} } } }`;
  for (const [what, bind] of [['the part', (m) => `over "Q" { rel material:binding = </W/M/${m}> }`], ['its root', (m) => `rel material:binding = </W/M/${m}>`]])
    check('copies that differ by a variant, which binds ' + what, file('', COPY('A', 0, '', { look: 'red' }) + COPY('B', 10, '', { look: 'green' }) + COPY('C', 20, '', { look: 'red' }), '', looks(bind)), '0: #ff0000 1 | 10: #00ff00 1 | 20: #ff0000 1', 2);
  const own = read(file(`rel material:binding = </P/Part/Own>\n ${MAT('Own', '1, 0, 0').replaceAll('/W/M/', '/P/Part/')}\n${QUAD('Q', 0)}`, [0, 1, 2, 3].map((i) => COPY('A' + i, i * 10, '')).join('')));
  ok(seen(own.m) === '0: #ff0000 1 | 10: #ff0000 1 | 20: #ff0000 1 | 30: #ff0000 1' && own.r.report.materials === 1, 'a material inside the component is read and counted once', { got: seen(own.m), materials: own.r.report.materials });
  for (const first of ['A', 'B']) {
    const h = read(file('', ['A', 'B'].map((n, i) => COPY(n, i * 10, 'Red', { body: n === first ? 'token visibility = "invisible"' : '' })).join(''), '', `def Xform "Part" { ${COPY('N', 0, '', { ref: '/P/Sub' })} } def Xform "Sub" { ${QUAD('Q', 0)} }`));
    const copies = [...h.r.def.insts.values()], all = copies.length === 1 ? [...h.m.defs.get(copies[0].def).insts.values()] : copies, inner = h.m.defs.get(all[0].def);
    ok(all.length === 2 && all.map((i) => !!i.hidden).join() === [first === 'A', first === 'B'].join() && ![...inner.insts.values()].some((i) => i.hidden), 'one copy hidden: only that one, ' + first, { copies: all.map((i) => !!i.hidden), inside: [...inner.insts.values()].map((i) => !!i.hidden) });
  }
  check('a mesh outside any copy takes the material above it, as before', file('', `def Xform "G" { rel material:binding = </W/M/Red>\n ${QUAD('Q', 0)} }`), '0: #ff0000 1', 0);
  const s = readUsdScene(file(QUAD('Q', 0), two)), proto = [...s.protos.values()][0], copies = s.root.children[0].children.filter((n) => n.proto);
  ok(s.protos.size === 1 && proto.children[0].mesh.materials.length === 0 && copies.map((n) => n.material).join() === '/W/M/Red,/W/M/Green', 'the scene: a bare prototype, and a material on each copy', copies.map((n) => n.material));
}

console.log('exploding a painted copy');
{
  const m = new Model(), c = m.newDef('component', 'Box'), inner = m.newDef('group', 'Inner');
  cube(c, 0); cube(c, 3, '#0000ff'); cube(inner, 0); m.place(c, inner.id, at(6)); c.insts.get(m.place(c, inner.id, at(8))).color = '#00ff00';
  const id = m.place(m.root, c.id, at(0)); m.root.insts.get(id).color = '#ff0000'; m.place(m.root, c.id, at(10));
  const before = seen(m); m.explode(m.root, id);
  ok(seen(m) === before && before.includes('#ff0000 12') && m.root.faces.size === 12, 'its faces and groups look the same, and the other copy too', { before, after: seen(m) });
}

console.log(`test-modelcraft-usd-copy-colors: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
