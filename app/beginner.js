/* SPDX-License-Identifier: Apache-2.0 */
/**
 * beginner.js — what the Beginner menu style adds to ModelCraft (0.7 LC.21 item 2, session print-07): shapes to drop,
 * holes that subtract when grouped, aligning, dropping to the ground. DOM-free; beginner-mc.js wires it to the page and
 * input-modelcraft.js's Beginner style puts it on big buttons. Every other style is untouched (its commands are optional).
 *
 *   SHAPES                         ['box', 'cylinder', 'sphere', 'cone', 'roof', 'hole-box', 'hole-cylinder']
 *   SIZE                           0.02 m: every shape is 20 mm across and high, standing on z = 0, centred on its origin
 *   buildShape(m, id, name)        → a new group definition (call inside model.change; place it with the Place tool). Its
 *                                  `starter` marks it: 'beginner-<shape>' (a solid shape) or 'beginner-hole-<shape>'
 *   HOLE                           'beginner-hole': a definition whose `starter` is HOLE or starts with 'beginner-hole-' is a
 *                                  hole (`starter` is saved in the file for every definition, so a hole stays a hole)
 *   isHole(model, inst)            → is that placement a hole?
 *   setHole(m, ctxDef, iids, on)   placements → holes (on) or solids (off), inside model.change. A hole is painted HOLE_COLOR
 *                                  (a beginner shape's faces, else the placement's paint); back to solid: its shape colour
 *                                  (beginner shapes) or no paint. A component placed elsewhere too becomes a hole there
 *                                  as well (it is one thing). → how many changed
 *   solidsAndHoles(model, ctxDef, iids) → {solids: [iid], holes: [iid]}
 *   placementBox(model, ctxDef, iid) → {min, max} in the open context's coordinates
 *   align(m, ctxDef, iids, axis, where, {anchor, centres}?)   axis 0 | 1 | 2 (x red, y green, z blue), where 'min' | 'mid' | 'max':
 *                                  every placement moved so its box's min / middle / max meets the selection box's, or,
 *                                  with `anchor` (an id among iids), the anchor's; the anchor stays put. With `centres` (Ctrl or Cmd held on the
 *                                  button) each moving box's MIDDLE goes to that side or middle instead. → moved count
 *   mirrorAcross(m, ctxDef, iids, axis, {anchor, copy})   every other placement mirrored (copy: a mirrored copy added) across
 *                                  the plane through the middle of the anchor's box, square to `axis`, with Flip's own code;
 *                                  the anchor does not change. → the selection of what was mirrored [{t: 'i', id}]
 *   stack(m, ctxDef, iids, {anchor, plan: 'keep' | 'center'})   each other placement moved so its bottom is on the anchor's
 *                                  top ('center': also centred on it in red and green). → moved count
 *   beside(m, ctxDef, iids, {anchor, axis: 0 | 1, side: -1 | 1, gap})   the others set in a row on that side of the anchor,
 *                                  in the order they stand now, `gap` metres between; other axes unchanged. → moved count
 *   dropToGround(m, ctxDef, iids)  each placement moved down (or up) so it stands on z = 0. → moved count
 */
import { addPolygon, pushPull, rectPts, ngonPts, paintFaces, meshDef, softenEdges, flipSel } from './model.js';

export const SIZE = 0.02;
export const HOLE = 'beginner-hole';
export const HOLE_COLOR = '#9aa5b1';
export const SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'roof', 'hole-box', 'hole-cylinder'];
export const SHAPE_COLORS = { box: '#c0392b', cylinder: '#e67e22', sphere: '#2e86de', cone: '#27ae60', roof: '#8e44ad' };
const S = SIZE, R = SIZE / 2;

function prism(d, pts, h) {
  addPolygon(d, pts);
  pushPull(d, [...d.faces.keys()][0], h);
}
const MAKE = {
  box: (m, name) => { const d = m.newDef('group', name); prism(d, rectPts([-R, -R, 0], [1, 0, 0], [0, 1, 0], S, S), S); return d; },
  cylinder: (m, name) => { const d = m.newDef('group', name); prism(d, ngonPts([0, 0, 0], [0, 0, 1], [1, 0, 0], R, 32), S); return d; },
  cone: (m, name) => {
    const n = 32, base = ngonPts([0, 0, 0], [0, 0, 1], [1, 0, 0], R, n), apex = [0, 0, S];
    const polys = [{ loops: [base.slice().reverse()] }];
    for (let i = 0; i < n; i++) polys.push({ loops: [[base[i], base[(i + 1) % n], apex]] });
    return meshDef(m, polys, name, 'group');
  },
  sphere: (m, name) => {
    const seg = 24, rings = 12, polys = [];
    const p = (i, j) => { const th = Math.PI * i / rings, ph = 2 * Math.PI * j / seg; return [R * Math.sin(th) * Math.cos(ph), R * Math.sin(th) * Math.sin(ph), R - R * Math.cos(th)]; };
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
      const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), dd = p(i, j + 1);
      // wound outward (counter-clockwise seen from outside); the poles' quads lose their zero-length side
      if (i === 0) polys.push({ loops: [[a, c, b]] });
      else if (i === rings - 1) polys.push({ loops: [[a, dd, b]] });
      else polys.push({ loops: [[a, dd, c, b]] });
    }
    return meshDef(m, polys, name, 'group');
  },
  roof: (m, name) => {
    // a triangle across red (x), pulled along green (y) from −R to +R
    const d = m.newDef('group', name);
    addPolygon(d, [[-R, -R, 0], [R, -R, 0], [0, -R, S]]);
    pushPull(d, [...d.faces.keys()][0], S);
    let lo = Infinity;
    for (const p of d.verts.values()) lo = Math.min(lo, p[1]);
    if (lo < -R - 1e-9) for (const [id, p] of d.verts) d.verts.set(id, [p[0], p[1] + S, p[2]]);   // it went the other way
    return d;
  },
};

export function buildShape(m, id, name) {
  const hole = id.startsWith('hole-'), base = hole ? id.slice(5) : id;
  if (!MAKE[base]) throw new Error('unknown shape ' + id);   // i18n-ignore: a programming error
  const d = MAKE[base](m, name);
  d.starter = (hole ? HOLE + '-' : 'beginner-') + base;
  paintFaces(d, [...d.faces.keys()], hole ? HOLE_COLOR : SHAPE_COLORS[base]);
  softenEdges(d, [...d.edges.keys()], 30);   // a round side shades smooth; a box's corners stay sharp
  return d;
}

const holeDef = (d) => !!d && (d.starter === HOLE || String(d.starter || '').startsWith(HOLE + '-'));
export const isHole = (model, inst) => !!inst && holeDef(model.def(inst.def));

export function setHole(m, ctxDef, iids, on) {
  let n = 0;
  for (const iid of iids) {
    const inst = ctxDef.insts.get(iid), d = inst && m.def(inst.def);
    if (!d || holeDef(d) === !!on) continue;
    if (on) {
      const shape = /^beginner-(\w+)$/.exec(d.starter || '')?.[1] || null;
      d.starter = shape ? HOLE + '-' + shape : HOLE;
      if (shape) paintFaces(d, [...d.faces.keys()], HOLE_COLOR); else inst.color = HOLE_COLOR;
    } else {
      const shape = /^beginner-hole-(\w+)$/.exec(d.starter)?.[1] || null;
      if (shape && SHAPE_COLORS[shape]) { d.starter = 'beginner-' + shape; paintFaces(d, [...d.faces.keys()], SHAPE_COLORS[shape]); }
      else { delete d.starter; if (inst.color === HOLE_COLOR) delete inst.color; }
    }
    n++;
  }
  return n;
}

export function solidsAndHoles(model, ctxDef, iids) {
  const solids = [], holes = [];
  for (const iid of iids) { const inst = ctxDef.insts.get(iid); if (inst) (isHole(model, inst) ? holes : solids).push(iid); }
  return { solids, holes };
}

export function placementBox(model, ctxDef, iid) {
  const inst = ctxDef.insts.get(iid), d = inst && model.def(inst.def);
  return d ? model.bbox(d, inst.m) : null;
}

function moveBy(inst, dx, dy, dz) { const q = inst.m.slice(); q[12] += dx; q[13] += dy; q[14] += dz; inst.m = q; }

const boxesOf = (m, ctxDef, iids) => iids.map((iid) => [iid, placementBox(m, ctxDef, iid)]).filter(([, b]) => b);
const mid = (b, axis) => (b.min[axis] + b.max[axis]) / 2;
/** Moves a placement by the offsets that are more than rounding. → 1 if it moved */
function nudge(ctxDef, iid, d) {
  const v = d.map((x) => (Math.abs(x) < 1e-9 ? 0 : x));
  if (!v.some(Boolean)) return 0;
  moveBy(ctxDef.insts.get(iid), v[0], v[1], v[2]);
  return 1;
}

export function align(m, ctxDef, iids, axis, where, { anchor = null, centres = false } = {}) {
  const boxes = boxesOf(m, ctxDef, iids);
  if (boxes.length < 2) return 0;
  const fixed = anchor == null ? null : boxes.find(([iid]) => iid === anchor);
  if (anchor != null && !fixed) return 0;
  let lo = Infinity, hi = -Infinity;
  for (const [, b] of fixed ? [fixed] : boxes) { lo = Math.min(lo, b.min[axis]); hi = Math.max(hi, b.max[axis]); }
  const target = where === 'min' ? lo : where === 'max' ? hi : (lo + hi) / 2;
  let n = 0;
  for (const [iid, b] of boxes) {
    if (iid === anchor) continue;
    const at = !centres && where === 'min' ? b.min[axis] : !centres && where === 'max' ? b.max[axis] : mid(b, axis);
    const v = [0, 0, 0]; v[axis] = target - at;
    n += nudge(ctxDef, iid, v);
  }
  return n;
}

/** Distribute (owner 2026-12-13): spread three or more shapes along one axis with equal gaps between them. The two outermost
 *  stay where they are; the ones between keep their order (by their near edge) and move along that axis only. → how many moved */
export function distribute(m, ctxDef, iids, axis) {
  const boxes = boxesOf(m, ctxDef, iids).sort((p, q) => p[1].min[axis] - q[1].min[axis] || mid(p[1], axis) - mid(q[1], axis));
  if (boxes.length < 3) return 0;
  const first = boxes[0][1], last = boxes[boxes.length - 1][1];
  const sizes = boxes.reduce((s, [, b]) => s + (b.max[axis] - b.min[axis]), 0);
  const gap = (Math.max(last.max[axis], first.max[axis]) - first.min[axis] - sizes) / (boxes.length - 1);
  let edge = first.max[axis] + gap, n = 0;
  for (const [iid, b] of boxes.slice(1, -1)) {
    const v = [0, 0, 0]; v[axis] = edge - b.min[axis];
    n += nudge(ctxDef, iid, v);
    edge += b.max[axis] - b.min[axis] + gap;
  }
  return n;
}

export function stack(m, ctxDef, iids, { anchor, plan = 'keep' }) {
  const boxes = boxesOf(m, ctxDef, iids), fixed = boxes.find(([iid]) => iid === anchor);
  if (!fixed) return 0;
  const a = fixed[1], center = plan === 'center';
  let n = 0;
  for (const [iid, b] of boxes) {
    if (iid === anchor) continue;
    n += nudge(ctxDef, iid, [center ? mid(a, 0) - mid(b, 0) : 0, center ? mid(a, 1) - mid(b, 1) : 0, a.max[2] - b.min[2]]);
  }
  return n;
}

export function beside(m, ctxDef, iids, { anchor, axis, side, gap = 0 }) {
  const boxes = boxesOf(m, ctxDef, iids), fixed = boxes.find(([iid]) => iid === anchor);
  if (!fixed) return 0;
  const s = side < 0 ? -1 : 1;
  // the one furthest toward the other side goes next to the anchor, so the row keeps the order they stand in
  const rest = boxes.filter(([iid]) => iid !== anchor).sort((p, q) => s * (mid(p[1], axis) - mid(q[1], axis)));
  let edge = s > 0 ? fixed[1].max[axis] : fixed[1].min[axis], n = 0;
  for (const [iid, b] of rest) {
    const v = [0, 0, 0];
    v[axis] = edge + s * gap - (s > 0 ? b.min[axis] : b.max[axis]);
    n += nudge(ctxDef, iid, v);
    edge += s * (gap + b.max[axis] - b.min[axis]);
  }
  return n;
}

export function mirrorAcross(m, ctxDef, iids, axis, { anchor, copy = false }) {
  const fixed = placementBox(m, ctxDef, anchor);
  const others = iids.filter((iid) => iid !== anchor && ctxDef.insts.has(iid));
  if (!fixed || !iids.includes(anchor) || !others.length) return [];
  const c = [0, 1, 2].map((a) => mid(fixed, a)), n = [0, 0, 0];
  n[axis] = 1;
  return flipSel(ctxDef, others.map((id) => ({ t: 'i', id })), c, n, copy);
}

export function dropToGround(m, ctxDef, iids) {
  let n = 0;
  for (const iid of iids) {
    const b = placementBox(m, ctxDef, iid);
    if (!b || Math.abs(b.min[2]) < 1e-9) continue;
    moveBy(ctxDef.insts.get(iid), 0, 0, -b.min[2]);
    n++;
  }
  return n;
}
