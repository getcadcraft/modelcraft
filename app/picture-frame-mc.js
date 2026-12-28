/* SPDX-License-Identifier: Apache-2.0 */
/**
 * picture-frame-mc.js — Picture frame's ModelCraft side: open the window, place the frame (or the four pieces of a split one) in
 * one undo step, keep its settings on the definition (def.made, kind 'pictureframe'; picture-frame-record.js), Edit frame
 * (rebuild in place: the same placement, name, tag and color) and the frame's card in Entity info.
 * env = {mnt, model, host, print, afterHistory, scheduleInfo, view, focusView, root}.
 */
import { el } from './ui-util.js';
import { formatLength, parseLength } from './units.js';
import { translation } from './vec.js';
import * as PS from './print-solid.js';
import { GROUP_MAX_TRIS } from './picture-frame-solid.js';
import { openPictureFrameDialog } from './picture-frame-dialog.js';

/** The record of a placed frame, or null. */
export const frameOf = (d) => (d?.made?.kind === 'pictureframe' ? d.made.frame : null);

/** Three numbers that move when the shape is edited by hand. */
function sigOf(d) {
  let c = 0;
  if (d.mesh) {
    const vs = []; let f = 0;
    for (let i = 0; i < d.mesh.nf; i++) { if (d.mesh.faceDead(i)) continue; f++; d.mesh.faceVerts(i, vs); for (const v of vs) { const p = d.mesh.pos(v); c += p[0] + 2 * p[1] + 3 * p[2]; } }
    return { f, v: 0, c };
  }
  for (const [, p] of d.verts) c += p[0] + 2 * p[1] + 3 * p[2];
  return { f: d.faces.size, v: d.verts.size, c };
}
export function editedSince(d) {
  const was = frameOf(d)?.sig;
  if (!was) return false;
  const now = sigOf(d);
  return now.f !== was.f || now.v !== was.v || (!d.mesh && d.insts.size > 0) || Math.abs(now.c - was.c) > 1e-5;
}

/** Do the triangles the group's faces are drawn and saved with leave a hole? */
function holed(m, d) {
  const iid = m.place(m.root, d.id, translation([0, 0, 0]));
  const tris = PS.placementTris(m, m.root, iid), e = new Map(), key = (p) => p.map((x) => Math.round(x * 1e6)).join(',');
  m.root.insts.delete(iid);
  for (const t of tris) {
    const [a, b, c] = t.map(key);
    if (a === b || b === c || a === c) continue;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) e.set(p + '>' + q, (e.get(p + '>' + q) || 0) + 1);
  }
  for (const [k, n] of e) { const [p, q] = k.split('>'); if (n !== 1 || e.get(q + '>' + p) !== 1) return true; }
  return false;
}

/**
 * A definition for one part: a solid group, or a mesh when there are too many triangles. A shape with two openings can also
 * defeat the joining of flat neighbors (holes in the faces' own triangles), and then it stays a mesh, which is closed.
 */
function defFor(m, pt, check) {
  const tris = pt.tris.map((tr) => tr.map((p) => [(p[0] + (pt.dx || 0)) / 1000, (p[1] + (pt.dy || 0)) / 1000, (p[2] + (pt.dz || 0)) / 1000]));
  let { def } = PS.solidFromTris(m, tris, pt.name, { max: GROUP_MAX_TRIS });
  if (def && check && holed(m, def)) { m.defs.delete(def.id); def = null; }
  return { def: def || m.newMeshDef(PS.meshFromTris(tris, { sharpDeg: 30 }), pt.name), solid: !!def };
}

/** The placements of the frame that `update` names: the selected one, and the other pieces of its split set, by piece number. */
function members(m, ctxDef, update) {
  const sel = ctxDef.insts.get(update.iid), rec = frameOf(sel && m.def(sel.def)), out = new Map();
  if (!sel || !rec) return null;
  if (rec.set) for (const [iid, inst] of ctxDef.insts) { const r = frameOf(m.def(inst.def)); if (r?.set === rec.set && !out.has(r.piece ?? 0)) out.set(r.piece ?? 0, iid); }
  out.set(rec.piece ?? 0, update.iid);
  return { rec, sel, out };
}

function place(env, parts, record, update) {
  const { mnt, model, host } = env;
  if (update && !members(model, model.context(host.path).def, update)) throw new Error(mnt.t('frame.gone'));
  let solids = 0, first = null;
  model.change(mnt.t(update ? 'frame.undo.update' : 'frame.undo'), (m) => {
    const ctxDef = m.context(host.path).def;
    const found = update ? members(m, ctxDef, update) : null;
    const set = parts.length > 1 ? found?.rec.set || 'f' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36) : null;
    const seat = found ? { m: found.sel.m.slice(), color: found.sel.color, tag: found.sel.tag } : null;
    const used = new Set();
    parts.forEach((pt, i) => {
      const oldIid = !found ? null : parts.length === 1 ? update.iid : found.out.get(i);
      const inst = oldIid ? ctxDef.insts.get(oldIid) : null, old = inst ? m.def(inst.def) : null;
      // the name stays (also over a change from one piece to four and back, then it is the new shape's own name)
      const sameShape = old && (frameOf(old)?.piece === undefined) === !set;
      const { def: d, solid } = defFor(m, sameShape ? { ...pt, name: old.name } : pt, (record.settings.layout || 'one') !== 'one');
      if (solid) solids++;
      d.made = { addon: '', addonName: '', kind: 'pictureframe', label: mnt.t('frame.name'), inputs: {}, specs: [], frame: { v: 1, ...structuredClone(record), ...(set ? { set, piece: i } : {}), sig: sigOf(d) } };
      if (old) {
        if (old.texScale) d.texScale = old.texScale;
        // paint laid on the faces themselves stays when the whole frame had one color
        const paint = old.mesh || d.mesh ? null : new Set([...old.faces.values()].map((f) => f.color || ''));
        if (paint && paint.size === 1 && [...paint][0]) for (const f of d.faces.values()) f.color = [...paint][0];
        inst.def = d.id; used.add(oldIid); first ||= oldIid;
        return;
      }
      const iid = m.place(ctxDef, d.id, seat ? seat.m : translation([0, 0, 0]));
      if (seat) { const n = ctxDef.insts.get(iid); if (seat.color) n.color = seat.color; if (seat.tag) n.tag = seat.tag; }
      first ||= iid;
    });
    // pieces the new frame no longer has
    if (found) for (const iid of found.out.values()) if (!used.has(iid)) ctxDef.insts.delete(iid);
    m.purge?.();
  });
  return { solid: solids === parts.length, n: parts.length, iid: first };
}

/** Open the window. `update` = {iid} changes the frame at that placement of the open context. */
export function openPictureFrame(env, update = null) {
  const { mnt, model, host, print, afterHistory, scheduleInfo, view, focusView, root } = env;
  let start = null;
  if (update) {
    const inst = model.context(host.path).def.insts.get(update.iid);
    start = frameOf(inst && model.def(inst.def));
    if (!start) return;
    start = structuredClone(start);
  }
  openPictureFrameDialog({
    root, t: mnt.t, units: model.units, formatLength, parseLength, say: print, solidsLib: mnt.solidsLib, mode: update ? 'update' : 'new', start,
    cutTris: (M, keep, cutters) => PS.booleanTris(M, [keep], [cutters], 'subtract'),
    joinTris: (M, list) => PS.booleanTris(M, list, [], 'union'),
    placeParts: async (parts, record) => place(env, parts, record, update),
    done: (r) => {
      focusView();
      if (!r) return;
      if (update) { afterHistory(); host.setSel([{ t: 'i', id: r.iid }]); }
      scheduleInfo(); view.invalidate();
      print(mnt.t(update ? 'frame.updated' : 'frame.done', { n: r.parts }));
    },
  });
}

/** Edit frame for the placement `iid`: asks first when the shape was changed by hand. */
export function editFrame(env, iid) {
  const { mnt, model, host, root } = env;
  const inst = model.context(host.path).def.insts.get(iid), d = inst && model.def(inst.def);
  if (!frameOf(d)) return;
  const open = () => openPictureFrame(env, { iid });
  if (!editedSince(d)) { open(); return; }
  let go = false;
  const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc' }, mnt.t('app.btn.cancel'));
  const yes = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { frameRebuild: '' } }, mnt.t('frame.edited.go'));
  const dlg = el('dialog', { className: 'mc-dialog', 'aria-label': mnt.t('frame.edit') },
    el('p', { className: 'mc-note mc-dialog-text', style: 'padding:1rem' }, mnt.t('frame.edited')), el('div', { className: 'mc-dialog-foot' }, no, yes));
  no.addEventListener('click', () => dlg.close());
  yes.addEventListener('click', () => { go = true; dlg.close(); });
  dlg.addEventListener('close', () => { dlg.remove(); if (go) open(); });
  root.append(dlg);
  dlg.showModal();
}

/** The frame's card in Entity info: what it is and Edit frame. */
export function frameCard(env, d, iid) {
  const { mnt } = env, S = frameOf(d).settings, u = env.model.units;
  const btn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { frameEdit: '' } }, mnt.t('frame.edit'));
  btn.addEventListener('click', () => editFrame(env, iid));
  return el('div', { className: 'mc-props', dataset: { frameCard: '' } },
    el('span', { className: 'k' }, mnt.t('frame.card.picture')), el('span', { className: 'v' }, formatLength(S.picW / 1000, u) + ' × ' + formatLength(S.picH / 1000, u)),
    el('span', { className: 'k' }, mnt.t('frame.layout')), el('span', { className: 'v' }, mnt.t('frame.layout.' + (S.layout || 'one'))),
    el('div', { className: 'span' }, btn));
}
