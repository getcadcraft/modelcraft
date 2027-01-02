/* SPDX-License-Identifier: Apache-2.0 AND ISC */
/**
 * earcut.js — polygon-with-holes triangulation (a copy of ModelCraft's earcut.js, for cc-usd's callers: caps of extruded
 * sections in DetailCraft, faces with holes). No DOM, no dependency.
 * Written after the algorithm of mapbox/earcut (ISC licence, © Mapbox): holes are bridged into
 * the outer ring, then ears are clipped; when clipping stalls, local self-intersections are
 * cured and the polygon is split along a valid diagonal. The z-order hash is left out (faces
 * here are small). Three things are our own. A corner that lies in a straight line between its neighbors is left out while ears are
 * clipped, and put back at the end (putBack), so the triangles meet every piece of the outline. An ear is not clipped where a corner
 * lies on its side but for the last digits (HAIR). And the bridge to a hole stops at the first corner it meets (nearest).
 *
 *   earcut(flat, holeIndices) → [i0, i1, i2, …]   flat = [x0, y0, x1, y1, …] (2D)
 *   every triangle turns counterclockwise (x right, y up), whichever way the outline runs. Rely on that, not on a triangle's own
 *   area: where corners lie in a line but for the last digits, its sign is chance, and one triangle turned over is a crack
 *
 * The functions below follow mapbox/earcut closely, so its licence applies to them:
 * ISC License — Copyright (c) 2016, Mapbox.
 * Permission to use, copy, modify, and/or distribute this software for any purpose with or without
 * fee is hereby granted, provided that the above copyright notice and this permission notice appear
 * in all copies. THE SOFTWARE IS PROVIDED "AS IS" AND ISC DISCLAIMS ALL WARRANTIES WITH REGARD TO
 * THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL
 * ISC BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT,
 * NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE
 * OF THIS SOFTWARE.
 */

export function earcut(data, holeIndices = [], dim = 2) {
  left = [];
  const hasHoles = holeIndices.length;
  const outerLen = hasHoles ? holeIndices[0] * dim : data.length;
  let outerNode = linkedList(data, 0, outerLen, dim, true);
  const triangles = [];
  if (!outerNode || outerNode.next === outerNode.prev) return triangles;
  if (hasHoles) outerNode = eliminateHoles(data, holeIndices, outerNode, dim);
  earcutLinked(outerNode, triangles, dim, 0);
  return left.length ? putBack(data, dim, triangles) : triangles;
}

let left = [];   // the corners the running call has left out of a line, each with its neighbors then: [a, b, c]

/**
 * The triangles with the corners that were left out of a straight line. Without them the triangle beside that line has one long
 * side where the faces next to it, or the triangles across, have two short ones: a crack. So the long side is divided there.
 * A line with no triangle beside it, as where two outlines lie on each other, keeps a triangle of no area.
 */
function putBack(data, dim, triangles) {
  const N = data.length / dim, at = new Map(), same = new Int32Array(N);   // corners in one place count as one
  for (let i = 0; i < N; i++) { const k = (data[i * dim] + 0) + ',' + (data[i * dim + 1] + 0); if (!at.has(k)) at.set(k, i); same[i] = at.get(k); }
  const tris = [], sides = new Map(), side = (a, b) => same[a] * N + same[b];
  const note = (i) => { for (let k = 0; k < 3; k++) sides.set(side(tris[i][k], tris[i][(k + 1) % 3]), i); };
  for (let i = 0; i < triangles.length; i += 3) { tris.push(triangles.slice(i, i + 3)); note(tris.length - 1); }
  const far = (a, b) => Math.hypot(data[a * dim] - data[b * dim], data[a * dim + 1] - data[b * dim + 1]);
  // each as [u, v, w]: u → v its long side, w the corner between them; those left out last lie beside a triangle first
  let wait = left.map(([a, b, c]) => { const ab = far(a, b), bc = far(b, c), ca = far(c, a); return ca >= ab && ca >= bc ? [c, a, b] : ab >= bc ? [a, b, c] : [b, c, a]; }).reverse();
  for (let more = true; more && wait.length;) {
    more = false;
    wait = wait.filter(([u, v, w]) => {
      const i = sides.get(side(v, u));
      if (i === undefined) return true;
      const t = tris[i], k = [0, 1, 2].find((j) => side(t[j], t[(j + 1) % 3]) === side(v, u));
      if (k === undefined) return true;   // that one was divided since
      const x = t[(k + 2) % 3], [b, a] = [t[k], t[(k + 1) % 3]];
      more = true;
      if (same[x] === same[w]) { tris[i] = []; return false; }   // it runs out to the corner and back: nothing is left of it
      tris[i] = [b, w, x]; note(i);
      tris.push([w, a, x]); note(tris.length - 1);
      return false;
    });
  }
  return [...tris, ...wait].flat();
}

function linkedList(data, start, end, dim, clockwise) {
  let last;
  if (clockwise === (signedArea(data, start, end, dim) > 0)) {
    for (let i = start; i < end; i += dim) last = insertNode(i / dim | 0, data[i], data[i + 1], last);
  } else {
    for (let i = end - dim; i >= start; i -= dim) last = insertNode(i / dim | 0, data[i], data[i + 1], last);
  }
  if (last && equals(last, last.next)) { removeNode(last); last = last.next; }
  return last;
}

function filterPoints(start, end) {
  if (!start) return start;
  if (!end) end = start;
  let p = start, again;
  do {
    again = false;
    if (!p.steiner && (equals(p, p.next) || area(p.prev, p, p.next) === 0)) {
      if (!p.gone && !equals(p, p.next) && !equals(p, p.prev) && !equals(p.prev, p.next)) left.push([p.prev.i, p.i, p.next.i]);
      removeNode(p);
      p = end = p.prev;
      if (p === p.next) break;
      again = true;
    } else p = p.next;
  } while (again || p !== end);
  return end;
}

function earcutLinked(ear, triangles, dim, pass) {
  if (!ear) return;
  let stop = ear;
  while (ear.prev !== ear.next) {
    const prev = ear.prev, next = ear.next;
    if (isEar(ear, pass ? 0 : HAIR)) {
      triangles.push(prev.i, ear.i, next.i);
      removeNode(ear);
      ear = next.next;
      stop = next.next;
      continue;
    }
    ear = next;
    if (ear === stop) {
      if (!pass) earcutLinked(filterPoints(ear), triangles, dim, 1);
      else if (pass === 1) { ear = cureLocalIntersections(filterPoints(ear), triangles); earcutLinked(ear, triangles, dim, 2); }
      else if (pass === 2) splitEarcut(ear, triangles, dim);
      break;
    }
  }
}

const HAIR = 1e-12;   // how far off a line (part of the length) a corner may lie by rounding, in a wall at an angle

/** Can `ear` be cut off? Not with a corner inside, nor, to `tol`, with one on its sides: cut there, the outline would cross itself by a hair. */
function isEar(ear, tol) {
  const a = ear.prev, b = ear, c = ear.next;
  if (area(a, b, c) >= 0) return false;
  const ax = a.x, bx = b.x, cx = c.x, ay = a.y, by = b.y, cy = c.y;
  const x0 = Math.min(ax, bx, cx), y0 = Math.min(ay, by, cy), x1 = Math.max(ax, bx, cx), y1 = Math.max(ay, by, cy);
  const e = tol * Math.max((ax - bx) ** 2 + (ay - by) ** 2, (bx - cx) ** 2 + (by - cy) ** 2, (cx - ax) ** 2 + (cy - ay) ** 2), g = Math.sqrt(tol * e);
  let p = c.next;
  while (p !== a) {
    if (p.x >= x0 - g && p.x <= x1 + g && p.y >= y0 - g && p.y <= y1 + g &&
        pointInTriangleExceptFirst(ax, ay, bx, by, cx, cy, p.x, p.y, e) && area(p.prev, p, p.next) >= 0) return false;
    p = p.next;
  }
  return true;
}

function cureLocalIntersections(start, triangles) {
  let p = start;
  do {
    const a = p.prev, b = p.next.next;
    if (!equals(a, b) && intersects(a, p, p.next, b) && locallyInside(a, b) && locallyInside(b, a)) {
      // the outline crosses itself here, and the piece beyond the crossing can run the other way
      const wide = Math.max((a.x - p.x) ** 2 + (a.y - p.y) ** 2, (b.x - p.x) ** 2 + (b.y - p.y) ** 2, (a.x - b.x) ** 2 + (a.y - b.y) ** 2);
      if (area(a, p, b) > 1e-9 * wide) triangles.push(b.i, p.i, a.i); else triangles.push(a.i, p.i, b.i);
      removeNode(p);
      removeNode(p.next);
      p = start = b;
    }
    p = p.next;
  } while (p !== start);
  return filterPoints(p);
}

function splitEarcut(start, triangles, dim) {
  let a = start;
  do {
    let b = a.next.next;
    while (b !== a.prev) {
      if (a.i !== b.i && isValidDiagonal(a, b)) {
        let c = splitPolygon(a, b);
        a = filterPoints(a, a.next);
        c = filterPoints(c, c.next);
        earcutLinked(a, triangles, dim, 0);
        earcutLinked(c, triangles, dim, 0);
        return;
      }
      b = b.next;
    }
    a = a.next;
  } while (a !== start);
}

function eliminateHoles(data, holeIndices, outerNode, dim) {
  const queue = [];
  for (let i = 0, n = holeIndices.length; i < n; i++) {
    const start = holeIndices[i] * dim;
    const end = i < n - 1 ? holeIndices[i + 1] * dim : data.length;
    const list = linkedList(data, start, end, dim, false);
    if (!list) continue;
    if (list === list.next) list.steiner = true;
    queue.push(getLeftmost(list));
  }
  queue.sort((a, b) => (a.x - b.x) || (a.y - b.y));
  for (const h of queue) outerNode = eliminateHole(h, outerNode);
  return outerNode;
}

function eliminateHole(hole, outerNode) {
  const bridge = nearest(hole, findHoleBridge(hole, outerNode), outerNode);
  if (!bridge) return outerNode;
  const bridgeReverse = splitPolygon(bridge, hole);
  filterPoints(bridgeReverse, bridgeReverse.next);
  return filterPoints(bridge, bridge.next);
}

function findHoleBridge(hole, outerNode) {
  let p = outerNode;
  const hx = hole.x, hy = hole.y;
  let qx = -Infinity, m;
  if (equals(hole, p)) return p;
  do {
    if (equals(hole, p.next)) return p.next;
    if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
      const x = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y);
      if (x <= hx && x > qx) {
        qx = x;
        m = p.x < p.next.x ? p : p.next;
        if (x === hx) return m;
      }
    }
    p = p.next;
  } while (p !== outerNode);
  if (!m) return null;
  const stop = m, mx = m.x, my = m.y;
  let tanMin = Infinity;
  p = m;
  do {
    if (hx >= p.x && p.x >= mx && hx !== p.x &&
        pointInTriangle(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
      const tan = Math.abs(hy - p.y) / (hx - p.x);
      if (locallyInside(p, hole) && (tan < tanMin || (tan === tanMin && (p.x > m.x || (p.x === m.x && sectorContainsSector(m, p)))))) {
        m = p;
        tanMin = tan;
      }
    }
    p = p.next;
  } while (p !== stop);
  return m;
}

/** The corner nearest the hole's own that lies on the way to `m` but for the last digits: a bridge past it would cut it off. */
function nearest(hole, m, outerNode) {
  if (!m) return m;
  const dx = m.x - hole.x, dy = m.y - hole.y, L = dx * dx + dy * dy;
  let best = m, least = 1, p = outerNode;
  do {
    const ux = p.x - hole.x, uy = p.y - hole.y, t = (ux * dx + uy * dy) / L;
    if (t > 1e-9 && t < least - 1e-9 && Math.abs(ux * dy - uy * dx) < HAIR * L && locallyInside(p, hole)) { best = p; least = t; }
    p = p.next;
  } while (p !== outerNode);
  return best;
}

const sectorContainsSector = (m, p) => area(m.prev, m, p.prev) < 0 && area(p.next, m, m.next) < 0;

function getLeftmost(start) {
  let p = start, leftmost = start;
  do {
    if (p.x < leftmost.x || (p.x === leftmost.x && p.y < leftmost.y)) leftmost = p;
    p = p.next;
  } while (p !== start);
  return leftmost;
}

function pointInTriangle(ax, ay, bx, by, cx, cy, px, py, e = 0) {
  return (cx - px) * (ay - py) >= (ax - px) * (cy - py) - e &&
         (ax - px) * (by - py) >= (bx - px) * (ay - py) - e &&
         (bx - px) * (cy - py) >= (cx - px) * (by - py) - e;
}
function pointInTriangleExceptFirst(ax, ay, bx, by, cx, cy, px, py, e) {
  return !(ax === px && ay === py) && pointInTriangle(ax, ay, bx, by, cx, cy, px, py, e);
}

function isValidDiagonal(a, b) {
  return a.next.i !== b.i && a.prev.i !== b.i && !intersectsPolygon(a, b) &&
    ((locallyInside(a, b) && locallyInside(b, a) && middleInside(a, b) &&
      (area(a.prev, a, b.prev) || area(a, b.prev, b))) ||
     (equals(a, b) && area(a.prev, a, a.next) > 0 && area(b.prev, b, b.next) > 0));
}

const area = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
const equals = (p1, p2) => p1.x === p2.x && p1.y === p2.y;

function intersects(p1, q1, p2, q2) {
  const o1 = sign(area(p1, q1, p2)), o2 = sign(area(p1, q1, q2)), o3 = sign(area(p2, q2, p1)), o4 = sign(area(p2, q2, q1));
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, q2, q1)) return true;
  if (o3 === 0 && onSegment(p2, p1, q2)) return true;
  if (o4 === 0 && onSegment(p2, q1, q2)) return true;
  return false;
}
const onSegment = (p, q, r) => q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y);
const sign = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);

function intersectsPolygon(a, b) {
  let p = a;
  do {
    if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && intersects(p, p.next, a, b)) return true;
    p = p.next;
  } while (p !== a);
  return false;
}
const locallyInside = (a, b) => (area(a.prev, a, a.next) < 0
  ? area(a, b, a.next) >= 0 && area(a, a.prev, b) >= 0
  : area(a, b, a.prev) < 0 || area(a, a.next, b) < 0);

function middleInside(a, b) {
  let p = a, inside = false;
  const px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
  do {
    if (((p.y > py) !== (p.next.y > py)) && p.next.y !== p.y && (px < (p.next.x - p.x) * (py - p.y) / (p.next.y - p.y) + p.x)) inside = !inside;
    p = p.next;
  } while (p !== a);
  return inside;
}

function splitPolygon(a, b) {
  const a2 = createNode(a.i, a.x, a.y), b2 = createNode(b.i, b.x, b.y), an = a.next, bp = b.prev;
  a.next = b; b.prev = a;
  a2.next = an; an.prev = a2;
  b2.next = a2; a2.prev = b2;
  bp.next = b2; b2.prev = bp;
  return b2;
}

function insertNode(i, x, y, last) {
  const p = createNode(i, x, y);
  if (!last) { p.prev = p; p.next = p; }
  else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p; }
  return p;
}
function removeNode(p) { p.next.prev = p.prev; p.prev.next = p.next; p.gone = true; }   // (a hole's bridge may be looked at again after it has gone)
const createNode = (i, x, y) => ({ i, x, y, prev: null, next: null, steiner: false, gone: false });

function signedArea(data, start, end, dim) {
  let sum = 0;
  for (let i = start, j = end - dim; i < end; i += dim) {
    sum += (data[j] - data[i]) * (data[i + 1] + data[j + 1]);
    j = i;
  }
  return sum;
}
