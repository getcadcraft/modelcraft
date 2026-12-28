/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: cc-kernel-smlib is a library; its errors are codes (krn.err.*), the host words them. */
/**
 * blend-feature.js — cc-kernel-smlib: feature('chamfer' | 'fillet') done edge by edge with blend.js.
 *
 *   'chamfer' { edges, distance, distance2?, angle?, distanceEnd?, side? }
 *       distance: on face `side` (a face name); distance2: on the other face; angle (radians): the chamfer's angle with face
 *       `side`, instead of distance2; distanceEnd: the distance on `side` at the edge's end, running linearly along a straight edge.
 *       With only `distance` this is the fallback for SMLib's chamfer, taken only where the faces are square (same meaning there).
 *   'fillet'  { edges, radius }
 */
import { sectionBlend, edgeSection } from './blend.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export function blendFeature(api, name, solid, args, opts) {
  const no = (why) => new api.KernelError('krn.err.failed', { cause: 'blend_' + why, vars: {} });
  const bad = (arg) => new api.KernelError('krn.err.args', { arg });
  const num = (x) => typeof x === 'number' && Number.isFinite(x) && x > 0;
  const fillet = name === 'fillet';
  const radii = fillet && args.radii !== undefined ? args.radii : null;
  if (radii && !(Array.isArray(radii) && radii.length >= 2 && radii.every((q, i) => Array.isArray(q) && (num(q[1]) || (q[1] === 0 && (i === 0 || i === radii.length - 1))) && radii.some((x) => num(x[1])) && q[0] >= 0 && q[0] <= 1 && (!i || q[0] > radii[i - 1][0])) && radii[0][0] === 0 && radii[radii.length - 1][0] === 1)) throw bad('radii');
  // a fillet of another section than a circle: { rho } a conic, { g2: true } a quartic with no curvature at either end, or
  // { controls: [[a, b]] } a Bezier section (a along face `side`, b along the other, from the edge)
  const section = fillet && args.section !== undefined ? args.section : null;
  if (section) {
    const pair = (q) => Array.isArray(q) && q.length === 2 && q.every((v) => typeof v === 'number' && Number.isFinite(v));
    const kinds = [section.rho !== undefined, section.g2 === true, section.controls !== undefined].filter(Boolean).length;
    if (kinds !== 1 || radii) throw bad('section');
    if (section.rho !== undefined && !(num(section.rho) && section.rho < 1)) throw bad('section');
    const c = section.controls;
    if (c !== undefined && !(Array.isArray(c) && c.length >= 3 && c.every(pair) && c[0][0] > 0 && c[0][1] === 0 && c[c.length - 1][0] === 0 && c[c.length - 1][1] > 0)) throw bad('section');
    if (args.distance2 !== undefined && !num(args.distance2)) throw bad('distance2');
  }
  const d = radii ? Math.max(...radii.map((q) => q[1])) : section ? (section.controls ? 1 : args.distance) : fillet ? args.radius : args.distance;
  if (!num(d)) throw bad(fillet && !section ? 'radius' : 'distance');
  const picked = api.select(solid, args.edges, !!args.chain);
  const rows = api.edges(solid).edges;
  const wanted = picked.map((i) => rows.find((e) => e.index === i));
  if (wanted.some((e) => !e)) throw bad('edges');
  const equal = args.distance2 === undefined && args.angle === undefined && args.distanceEnd === undefined;
  if (!fillet && args.distance2 !== undefined && !num(args.distance2)) throw bad('distance2');
  if (args.angle !== undefined && !(num(args.angle) && args.angle < Math.PI)) throw bad('angle');
  if (args.distanceEnd !== undefined && !num(args.distanceEnd)) throw bad('distanceEnd');
  const spec = section ? { kind: 'fillet', section, d1: d, d2: args.distance2, side: args.side } : fillet ? { kind: 'fillet', radius: d, radii } : { kind: 'chamfer', d1: d, d2: args.distance2, angle: args.angle, d1End: args.distanceEnd, side: args.side };
  // Edges that meet are rounded one after another only where they run on tangent: at a true corner a round needs a corner patch.
  if (section && wanted.length > 1) throw no('section_one_edge');
  if (fillet && wanted.length > 1) {
    const ends = [];
    for (const e of wanted) if (Math.hypot(...sub(e.a, e.b)) > 0) ends.push({ p: e.a, e }, { p: e.b, e });
    const topo = api.topology(solid);
    const tangent = (i, p) => {
      const c = topo.edges[i].c;
      if (c.kind !== 'line' && c.kind !== 'circle') throw no('corner');
      if (c.kind === 'line') return c.d;
      const q = sub(p, c.c), t = Math.atan2(dot(q, c.y), dot(q, c.x));
      return [0, 1, 2].map((k) => -Math.sin(t) * c.x[k] + Math.cos(t) * c.y[k]);
    };
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
      if (ends[i].e === ends[j].e || Math.hypot(...sub(ends[i].p, ends[j].p)) > 1e-7) continue;
      if (!(Math.abs(dot(tangent(ends[i].e.index, ends[i].p), tangent(ends[j].e.index, ends[j].p))) > 1 - 1e-9)) throw no('corner');
    }
  }
  if (!fillet && equal) {
    const topo = api.topology(solid);
    for (const e of wanted) { const G = edgeSection(topo, e.index, args.side); if (Math.abs(dot2(G.S[0].n, G.S[1].n)) > 1e-9) throw no('not_square'); }
  }
  let cur = solid, res = null;
  try {
    for (const e of wanted) {
      const i = cur === solid ? e.index : api.select(cur, [{ at: e.at }])[0];
      const next = sectionBlend(api, cur, i, spec);
      if (cur !== solid) api.dispose(cur);
      cur = next.solid; res = next;
    }
  } catch (err) { if (cur !== solid) api.dispose(cur); throw err; }
  res.picked = picked.length;
  return api.finish(res, opts);
}
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
