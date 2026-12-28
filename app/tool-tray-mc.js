/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tool-tray-mc.js — the Tool tray's ModelCraft side (0.16 MW.1532): open the window, place the tray as one solid group in one
 * undo step, keep its settings and tools on the definition (def.made, kind 'tooltray'), the card in Entity info and Update.
 * env = {mnt, model, host, print, afterHistory, scheduleInfo, view, focusView, root}.
 */
import { el } from './ui-util.js';
import { trayWord } from './tool-tray-words.js';
import { meshDef, softenEdges, solidInfo } from './model.js';
import { solidFromTris, booleanTris } from './print-solid.js';
import { translation } from './vec.js';
import { parseLength } from './units.js';

/** A group definition of faces for the tray's triangles (mm). Traced outlines can defeat the joining of flat neighbours;
 *  then the faces are kept as they are, with the flat joins soft. Refuses 'open' when neither gives a closed solid. */
export function trayDef(m, tris, name) {
  const g = (x) => Math.round(x * 1e3) / 1e6;   // mm → m on the 1 µm grid
  const polys = tris.map((t) => t.map((p) => [g(p[0]), g(p[1]), g(p[2])]));
  const made = solidFromTris(m, polys, name);
  if (made.def) return made.def;
  const d = meshDef(m, polys, name, 'group');
  softenEdges(d, [...d.edges.keys()], 30);
  if (!solidInfo(d).closed) { m.defs.delete(d.id); throw Object.assign(new Error('open'), { code: 'open' }); }
  return d;
}

const sigOf = (d) => {
  let c = 0;
  for (const [, p] of d.verts) c += p[0] + 2 * p[1] + 3 * p[2];   // moves with any one corner
  return { f: d.faces.size, v: d.verts.size, c };
};
/** Has the tray's shape been edited by hand since it was made? */
export function editedSince(d) {
  const was = d.made?.tray?.sig;
  if (!was) return false;
  const now = sigOf(d);
  return now.f !== was.f || now.v !== was.v || d.insts.size > 0 || Math.abs(now.c - was.c) > 1e-6;
}

export async function openToolTray(env, update = null) {
  const { mnt, model, host, print, afterHistory, scheduleInfo, view, focusView, root } = env;
  let M, UI, T;
  try {
    print(mnt.t('tooltray.loading'));
    [UI, T] = await Promise.all([import('./tool-tray-dialog.js'), import('./tool-tray-solid.js')]);
    M = await (await mnt.solidsLib()).manifold();
  } catch (e) { print(mnt.t('gridbin.err.lib', { error: e.message })); focusView(); return; }
  const was = update ? model.def(update.defId) : null;
  if (update && !was?.made?.tray) return;
  print('');
  UI.openToolTrayDialog({
    root, t: mnt.t, units: model.units, parseLength, M, mode: update ? 'update' : 'new', start: was ? structuredClone(was.made.tray) : null,
    make(settings, items, source) {
      const made = T.traySolid({ M, settings, items, join: (list) => booleanJoin(M, list), cut: (keep, list) => booleanCut(M, keep, list) });
      // the file or the open group may have changed while the window was open
      if (update && model.context(host.path)?.def.insts.get(update.iid)?.def !== update.defId) throw new Error(mnt.t('tooltray.gone'));
      let failed = null;
      model.change(mnt.t(update ? 'tooltray.undo.update' : 'tooltray.undo'), (m) => {
        const ctxDef = m.context(host.path).def;
        const old = update ? m.def(update.defId) : null;
        let d;
        try { d = trayDef(m, made.tris, old ? old.name : mnt.t('tooltray.name')); } catch (e) { failed = e; return; }
        d.made = { addon: '', addonName: '', kind: 'tooltray', label: mnt.t('tooltray.name'), inputs: {}, specs: [], tray: { settings, items, source, sig: sigOf(d) } };
        if (!old) { m.place(ctxDef, d.id, translation([0, 0, 0])); return; }
        if (old.texScale) d.texScale = old.texScale;
        // paint laid on the faces themselves stays when the whole tray had one colour
        const paint = new Set([...old.faces.values()].map((f) => f.color || ''));
        if (paint.size === 1 && [...paint][0]) for (const f of d.faces.values()) f.color = [...paint][0];
        ctxDef.insts.get(update.iid).def = d.id;
        m.purge?.();
      });
      if (failed) throw failed;
      return { stats: made.stats, items: items.length };
    },
    done(r) {
      focusView();
      if (!r) return;
      afterHistory(); scheduleInfo(); view.invalidate();
      print(mnt.t(update ? 'tooltray.updated' : 'tooltray.done', { n: r.items }));
    },
  });
}

const booleanJoin = (M, list) => booleanTris(M, list, [], 'union');
const booleanCut = (M, keep, list) => booleanTris(M, [keep], list, 'subtract');

/** The tray's card in Entity info: what it is, where its outlines came from, and Change settings. */
export function trayCard(env, d, iid) {
  const { mnt, root } = env, tray = d.made.tray, S = tray.settings;
  const size = S.kind === 'block' ? S.u + ' × ' + S.v + ' × ' + S.n : S.l + ' × ' + S.w + ' × ' + S.h + ' mm';
  const open = () => openToolTray(env, { defId: d.id, iid });
  const btn = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { trayChange: '' } }, mnt.t('tooltray.card.change'));
  btn.addEventListener('click', () => {
    const now = env.model.def(d.id);   // as it is at this moment (undo puts back another object)
    if (!now) return;
    if (!editedSince(now)) { open(); return; }
    let go = false;
    const no = el('button', { type: 'button', className: 'btn-line btn-sm-cc' }, mnt.t('app.btn.cancel'));
    const yes = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { trayRebuild: '' } }, mnt.t('tooltray.edited.go'));
    const dlg = el('dialog', { className: 'mc-dialog', 'aria-label': mnt.t('tooltray.title') },
      el('p', { className: 'mc-note mc-dialog-text', style: 'padding:1rem' }, mnt.t('tooltray.edited')), el('div', { className: 'mc-dialog-foot' }, no, yes));
    no.addEventListener('click', () => dlg.close());
    yes.addEventListener('click', () => { go = true; dlg.close(); });
    dlg.addEventListener('close', () => { dlg.remove(); if (go) open(); });
    root.append(dlg);
    dlg.showModal();
  });
  // holes under the feet: what was cut, with the sizes (the counts follow holesOf in tool-tray-solid.js)
  const feet = S.kind === 'block' && S.holes !== 'none' ? 4 * S.u * S.v : 0;
  const magnets = S.holes === 'screw' ? 0 : feet, screws = S.holes === 'magnet' || (S.holes === 'both' && S.screwH <= S.magnetH) ? 0 : feet;
  const sizes = { magnets, screws, total: magnets + screws, md: S.magnetD, mh: S.magnetH, sd: S.screwD, sh: S.screwH };
  const holeLine = !feet ? null : trayWord('tooltray.card.' + (magnets && screws ? 'both' : magnets ? 'magnet' : 'screw'), sizes);
  return el('div', { className: 'mc-props', dataset: { trayCard: '' } },
    el('span', { className: 'k' }, mnt.t('tooltray.card.kind')), el('span', { className: 'v' }, mnt.t('tooltray.kind.' + S.kind) + ', ' + size),
    el('span', { className: 'k' }, mnt.t('tooltray.card.tools')), el('span', { className: 'v' }, String(tray.items.length) + (tray.source ? ' (' + tray.source + ')' : '')),
    ...(holeLine ? [el('span', { className: 'k' }, trayWord('tooltray.card.holes')), el('span', { className: 'v', dataset: { trayHoles: '' } }, holeLine)] : []),
    el('div', { className: 'span' }, btn));
}
