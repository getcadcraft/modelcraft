/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grid-label-ui.js — the Text row in Entity info for one Grid bin label plate (def.gridLabel; component-made.js cleans it).
 * Enter, or leaving the field, makes the plate again with the sizes it was made with and the new words, where it lies: same
 * placement (position, rotation, material), one undo step. When the words cannot be made, the sentence says why and nothing
 * changes.
 */
import { el } from './ui-util.js';

export const MAX_TEXT = 24;

export function gridLabelRow(props, ctx) {
  const { mnt, d } = ctx, was = d.gridLabel.text;
  const inp = el('input', { type: 'text', id: 'mc-gridlabel', className: 'mc-input', value: was, maxLength: MAX_TEXT, autocomplete: 'off', spellcheck: false, dataset: { gridLabel: '' } });
  let busy = false;   // also stays set once the plate is made again: the panel is redrawn and this box is finished with
  const go = async () => {
    const text = inp.value.slice(0, MAX_TEXT).trim();
    if (busy || text === was) return;
    busy = true;
    let made = false;
    try { made = await remake(ctx, text); } finally { busy = made; }
    if (!made) inp.value = was;
  };
  inp.addEventListener('change', go);
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); go(); }
    if (e.key === 'Escape') { inp.value = was; inp.blur(); }
  });
  props.append(el('label', { for: 'mc-gridlabel' }, mnt.t('gridbin.plate.text')), inp);
}

/** Make the plate of placement ctx.iid again with `text`. → true when the model was changed. */
async function remake({ mnt, model, host, d, iid, print, afterHistory, scheduleInfo }, text) {
  const [GS, PS, T3, V3, { textStrokes }] = await Promise.all([import('./grid-bin-solid.js'), import('./print-solid.js'), import('./text3d.js'), import('./vec.js'), import('./strokefont.js')]);
  const keep = d.gridLabel;
  let tris;
  try {
    const L = await mnt.solidsLib(), M = await L.manifold();
    const solid = (s, height, weight) => {   // one line of the app's own letters, z 0 to 1 (as the Grid bin window makes them)
      const cs = T3.textOutlines(M, s, { height, weight }), man = M.Manifold.extrude(cs, 1), g = man.getMesh(), out = [];
      const P = (i) => [0, 1, 2].map((k) => Math.round(g.vertProperties[i * g.numProp + k] * 1e5) / 1e5);
      for (let i = 0; i < g.triVerts.length; i += 3) out.push([P(g.triVerts[i]), P(g.triVerts[i + 1]), P(g.triVerts[i + 2])]);
      cs.delete?.(); man.delete?.();
      return out;
    };
    const lines = GS.pocketWords(text)[0];
    const made = GS.labelSolid({ ...keep.size, lines, font: { strokes: (s, h) => textStrokes(s, { h }), solid },
      join: (list) => PS.booleanTris(M, list, [], 'union'), cut: (a, b) => PS.booleanTris(M, [a], [b], 'subtract') });
    // letters that would have to be made smaller than can be printed do not fit
    if (made.stats.letter > 0 && made.stats.letter < Math.min(GS.GRID.letterMin, keep.size.height) - 1e-9) { print(mnt.t('gridbin.err.text.fit')); return false; }
    tris = made.tris;
    // the plate lies where the old one does: its middle across, its near edge and its underside
    const bb = model.bbox(d), ox = ((bb.min[0] + bb.max[0]) / 2) * 1000, oy = bb.min[1] * 1000, oz = bb.min[2] * 1000;
    tris = tris.map((t) => t.map((p) => [(p[0] + ox) / 1000, (p[1] + oy) / 1000, (p[2] + oz) / 1000]));
    const name = lines.length ? mnt.t('gridbin.name.label', { text: lines.join(' ') }) : mnt.t('gridbin.name.blank');
    // the file or the open group may have changed while the letters were being made
    if (model.context(host.path)?.def.insts.get(iid)?.def !== d.id) return false;
    model.change(mnt.t('gridbin.plate.undo'), (m) => {
      const ctxDef = m.context(host.path).def, inst = ctxDef.insts.get(iid);
      let nd = PS.solidFromTris(m, tris, name, { max: GS.GROUP_MAX_TRIS }).def;
      if (!nd) nd = m.newMeshDef(PS.meshFromTris(tris, { sharpDeg: 30 }), name);
      nd.gridLabel = { ...structuredClone(keep), text: lines.join('|') };
      if (d.texScale) nd.texScale = d.texScale;
      // paint laid on the faces themselves stays when the whole plate had one colour
      const paint = d.faces ? new Set([...d.faces.values()].map((f) => f.color || '')) : null;
      if (paint?.size === 1 && !nd.mesh && [...paint][0]) for (const f of nd.faces.values()) f.color = [...paint][0];
      inst.def = nd.id;
      m.purge?.();
    });
    afterHistory(); scheduleInfo();
    if (made.stats.shrunk) print(mnt.t('gridbin.warn.shrunk', { text: lines.join(' '), size: +made.stats.letter.toFixed(2) + ' mm' }));
    return true;
  } catch (e) {
    print(e.code ? mnt.t('gridbin.err.' + (e.pocket ? 'text.one' : e.code), { max: e.max ?? '', min: e.min ?? '', triangles: e.triangles ?? '', limit: 100000, what: '', error: e.message }) : mnt.t('gridbin.err.place', { error: e.message }));
    return false;
  }
}
