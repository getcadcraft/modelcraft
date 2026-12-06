/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clarify-mc.js: ModelCraft's side of "clarify selection" (0.13 MW.12; the list itself is clarify-pick.js, shared with PartCraft).
 * gather = infer.js pickAll (every face the pointer's ray crosses, edges and corners within the pick box even behind a face, the
 * objects) through the selection filter's kinds; show = light the row and draw the model see-through (the X-ray style) while a row
 * that has something in front of it is on; pick = set the selection the way a click in the Select tool does.
 */
import { mountClarify } from './clarify-pick.js';
import { pickAll } from './infer.js';

export function mountClarifyMC({ root, t, ui, host, view, tools }) {
  const r1 = (x) => +x.toFixed(3);
  let saved = null;
  const rect = () => ui.over.getBoundingClientRect();
  function gather(cx, cy) {
    const r = rect(), x = cx - r.left, y = cy - r.top;
    const rad = tools.touch ? 14 : host.pickRadius?.() ?? 7;
    const hits = pickAll(host.scene(), host.cam, x, y, { path: host.path, radius: rad, allow: host.selAllow?.() || null });
    const ctx = host.model.context(host.path) || host.model.context([]);
    return hits.map((h) => {
      const s = h.sel;
      if (s.t === 'f') return { icon: 'square', label: t('clarify.kind.face', { name: '' }).trim(), detail: '', sel: s, tris: h.face?.tris };
      if (s.t === 'e') return { icon: 'slash-lg', label: t('clarify.kind.edge'), sel: s };
      if (s.t === 'v') return { icon: 'record-circle', label: t('clarify.kind.vertex'), detail: s.p.map(r1).join(', '), sel: s };
      const inst = ctx.def.insts.get(s.id);
      const name = inst?.name || host.model.defs?.get(inst?.def)?.name || '';
      return { icon: 'box', label: t('clarify.kind.object', { name }).trim(), sel: s };
    });
  }
  function xray(on) {
    if (on && !saved) { saved = view.style.mode; view.style = { ...view.style, mode: 'xray' }; view.invalidate(); }
    else if (!on && saved) { view.style = { ...view.style, mode: saved }; saved = null; view.invalidate(); }
  }
  function show(item, nearer) {
    xray(nearer.length > 0);
    host.overlay({ hover: item.sel, ...(item.tris ? { faces: item.tris } : {}) });
  }
  function clear() { xray(false); host.overlay(null); }
  function pick(item) {
    host.setSel([item.sel]);
  }
  const c = mountClarify({
    root, t, gather, show, clear, pick,
    canUse: () => tools.name === 'select' && !tools.tool.busy && !host.presenting?.(),
  });
  host.clarifyOpen = () => c.isOpen();
  host.clarifyHolding = () => c.holding();
  return c;
}
