/* SPDX-License-Identifier: Apache-2.0 */
/**
 * surfaces-bake-mc.js — MW.1742: what "Add to the model" carries with a solid of the Surfaces panel: the colour of each face,
 * the layer of its first face that shows as a tag ("Parent::Child", switched off when the layer is) and, when no face shows, its
 * hidden state. DOM-free.
 *
 *   solidLook(N, doc, faceIds, triFace) → { paint: [colour per triangle | null], tag: name | null, tagHidden, ownHidden, hidden }
 *     faceIds = the solid's faces in order; triFace = each triangle's place in that list (cc-nurbs solid.mesh)
 *   markBaked(model, container, instanceId, look) → 'hidden' | 'tag' | 'both' | null (what keeps the new group from showing)
 */

export function solidLook(N, doc, faceIds, triFace) {
  const faces = faceIds.map((id) => N.doc.item(doc, id)).filter(Boolean);
  const colors = faces.map((f) => N.doc.itemColor(doc, f));
  const lead = faces.find((f) => !N.doc.itemHidden(doc, f)) || faces.find((f) => N.doc.layerHidden(doc, f.layer)) || faces[0];
  const li = lead?.layer;
  const tag = li === undefined ? '' : N.doc.layerPath(doc, li).replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  const name = tag.length > 80 ? '…' + tag.slice(-79) : tag;   // a tag's name is at most 80: the end says which layer
  return {
    paint: Array.from(triFace, (f) => colors[f] || null),
    tag: name || null, tagHidden: N.doc.layerHidden(doc, li),
    ownHidden: faces.length > 0 && faces.every((f) => f.hidden),
    hidden: faces.length > 0 && faces.every((f) => N.doc.itemHidden(doc, f)),
  };
}

export function markBaked(model, container, instanceId, look) {
  const inst = container.insts.get(instanceId);
  if (!inst) return null;
  let off = false;
  if (look.tag) {
    let g = model.tag(look.tag);
    if (!g && model.tags.length < 1000) { g = look.tagHidden ? { name: look.tag, hidden: true } : { name: look.tag }; model.tags.push(g); }
    if (g) { inst.tag = g.name; off = !!g.hidden; }
  }
  // hidden itself; or its layer is off and no switched-off tag says so (the tag was there already, shown)
  if (look.ownHidden || (look.hidden && !off)) { inst.hidden = true; return off ? 'both' : 'hidden'; }
  return off ? 'tag' : null;
}
