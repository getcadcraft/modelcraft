/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mesh/sets.js — named selection sets kept with a mesh (0.14), DOM-free. A set is one attribute layer of the mesh
 * (mesh.js attributes) named `set.<kind>.<name>`: kind v / e / f (points, edges, faces), 1 where an element belongs.
 * Because it is a layer, a set goes into the file with the mesh, follows the elements through every edit that keeps them
 * (move, scale, extrude where the old faces remain) and is undone with the step that changed it. Names are kept as letters
 * a–z, digits and - _ . : (capitals become small letters, spaces become -), at most 48 long.
 *
 *   listSets(mesh) → [{name, kind: 'vert'|'edge'|'face', attr, count}]      (count: live members)
 *   cleanName(text) → the name a text becomes, or '' when nothing is left
 *   createSet(mesh, name, kind, ids) · assignSet(mesh, name, ids) · addToSet(mesh, name, ids) · takeFromSet(mesh, name, ids)
 *   renameSet(mesh, from, to) · deleteSet(mesh, name) · members(mesh, name) → ids · dropEmpty(mesh) → names dropped
 * Call the changing ones inside a mesh edit (model.meshEdit) so they are one undo step. Errors are MeshError codes:
 * 'set_name' (nothing usable in the name), 'set_exists', 'set_missing', 'limit'.
 */
import { MeshError } from '../mesh.js';

const KIND = { vert: ['v', 'vertex'], edge: ['e', 'edge'], face: ['f', 'face'] };
const OF_LETTER = { v: 'vert', e: 'edge', f: 'face' };
const RE = /^set\.([vef])\.(.+)$/;
export const MAX_NAME = 48;

export function cleanName(text) {
  const s = String(text ?? '').toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9_.:-]/g, '').replace(/^[^a-z0-9]+/, '').slice(0, MAX_NAME);
  return s;
}
const alive = (m, kind, i) => (kind === 'vert' ? i < m.nv && !m.vertDead(i) : kind === 'edge' ? i < m.nh && !m.heDead(i) : i < m.nf && !m.faceDead(i));
const sizeOf = (m, kind) => (kind === 'vert' ? m.nv : kind === 'edge' ? m.nh : m.nf);

export function listSets(m) {
  const out = [];
  for (const attr of m.attrNames()) {
    const k = RE.exec(attr);
    if (!k) continue;
    const kind = OF_LETTER[k[1]], a = m.attrArray(attr);
    let count = 0;
    for (let i = 0, n = sizeOf(m, kind); i < n; i++) if (a[i] && alive(m, kind, i) && (kind !== 'edge' || m.edgeOf(i) === i)) count++;
    out.push({ name: k[2], kind, attr, count });
  }
  return out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
const find = (m, name) => listSets(m).find((s) => s.name === name) || null;
function need(m, name) { const s = find(m, name); if (!s) throw new MeshError('set_missing'); return s; }

export function members(m, name) {
  const s = need(m, name), a = m.attrArray(s.attr), out = [];
  for (let i = 0, n = sizeOf(m, s.kind); i < n; i++) if (a[i] && alive(m, s.kind, i) && (s.kind !== 'edge' || m.edgeOf(i) === i)) out.push(i);
  return out;
}
function put(m, s, ids, val) {
  const a = m.attrArray(s.attr);
  for (const i of ids) if (alive(m, s.kind, i) && !!a[i] !== !!val) m.setAttr(s.attr, i, [val]);
}
export function createSet(m, name, kind, ids) {
  const n = cleanName(name);
  if (!n) throw new MeshError('set_name');
  if (!KIND[kind]) throw new MeshError('bad');
  if (find(m, n)) throw new MeshError('set_exists');
  const attr = `set.${KIND[kind][0]}.${n}`;
  m.addAttr(attr, KIND[kind][1], 1, 'i32');
  put(m, { attr, kind }, ids, 1);
  return n;
}
export function assignSet(m, name, ids) {
  const s = need(m, name), a = m.attrArray(s.attr);
  for (let i = 0, n = sizeOf(m, s.kind); i < n; i++) if (a[i]) m.setAttr(s.attr, i, [0]);
  put(m, s, ids, 1);
}
export function addToSet(m, name, ids) { put(m, need(m, name), ids, 1); }
export function takeFromSet(m, name, ids) { put(m, need(m, name), ids, 0); }
export function deleteSet(m, name) { m.removeAttr(need(m, name).attr); }
export function renameSet(m, from, to) {
  const s = need(m, from), n = cleanName(to);
  if (!n) throw new MeshError('set_name');
  if (n === from) return n;
  if (find(m, n)) throw new MeshError('set_exists');
  const ids = members(m, from);
  m.removeAttr(s.attr);
  createSet(m, n, s.kind, []);
  const t = find(m, n);
  put(m, t, ids, 1);
  return n;
}
/** Remove sets that no longer have a live element (after Remesh or a delete). → their names. */
export function dropEmpty(m) {
  const gone = [];
  for (const s of listSets(m)) if (!s.count) { m.removeAttr(s.attr); gone.push(s.name); }
  return gone;
}
