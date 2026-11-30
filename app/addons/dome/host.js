/* SPDX-License-Identifier: Apache-2.0 */
/**
 * host.js — the Dome generator's adapter for ModelCraft (copied from tools/dome/src/dome/hosts/modelcraft.js by tools/dome/sync.mjs). 0.12 DOME.7, lane hosts-finish.
 *
 * ModelCraft's add-on API 1.4 model host takes DISPLAY BODIES (api.model.addBodies: coloured triangle meshes in millimetres, z up, put in ONE group of the model's own
 * geometry, one undo step, replaced by name). Every piece of the dome (a revolved profile, an extruded floor, a mesh, a bar) is turned into a closed triangle mesh by
 * lib/tess.js, one body per element (footing, slab, stem, shell, foam, floors, bars, doors, windows), under the 60,000-triangle limit of one call: the steps round a
 * turn go 96, 48, 24, then the form membrane and the bars are left out and the status line says so, then the big meshes of an oval, long or joined plan are thinned.
 * The group is named "dome-<name>", so placing the same name again replaces it and nothing else; Remove takes that group out. They are bodies ModelCraft can
 * select, measure, hide by tag, render and export (OBJ, glTF, STL) like its own geometry; they are not editable solids and do not follow the panel afterwards.
 *
 * 0.12 DOME.13 (hosts2): the skin (every IfcCovering of the list: foam, membrane, the entry's) is its own sub-group of the group (`in`), so "Hide the skin" / "Show the skin" can address it
 * through api.model.setVisible(['<group>/<sub-group name>'], visible) where ModelCraft offers it: ModelCraft's own Hide (the Outliner's eye stays true; one undo step; kept in the file). Placing again
 * (Keep in step too) makes new placements, so the host hides the skin again when the person had hidden it.
 */
import { tessElements } from './lib/tess.js';
import { keepInStep, say } from './lib/keepstep.js';

const slug = (s) => String(s || 'dome').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'dome';
export const groupId = (name) => 'dome-' + slug(name);

export function makeHost(api) {
  const t = api.t;
  const caps = () => { try { return api.model && typeof api.model.capabilities === 'function' ? api.model.capabilities() : []; } catch { return []; } };
  const skinName = () => t('dome.mod.skin.group');
  const canHide = () => typeof api.model.setVisible === 'function';
  let skinHidden = false;   // 0.12 DOME.13: hidden through ModelCraft's own Hide (an undo step there, kept in the file), see api.model.setVisible
  const countSkin = (result) => result.built.elements.filter((e) => e.ifc === 'IFCCOVERING').length;
  async function skin(result, hide) {
    const g = groupId(result.design.name);
    if (!countOf(g) || !canHide()) return 0;
    return api.model.setVisible([g + '/' + skinName()], !hide) > 0 ? Math.max(1, countSkin(result)) : 0;
  }
  const need = () => { if (!caps().includes('bodies')) throw new Error(t('dome.mod.nobodies')); };
  const countOf = (g) => { try { const x = api.model.bodies().find((b) => b.group === g); return x ? x.count : 0; } catch { return 0; } };
  async function placeBodies(result) {
    need();
    const g = groupId(result.design.name), at = result.at || [0, 0];
    const r = tessElements(result.built.elements, { maxTriangles: 55000 });
    // 0.12 DOME.13: the skin (foam and membrane, the entry's too: every IfcCovering of the list) is its own sub-group (`in`), so Hide the skin can address it
    const skinKeys = new Set(result.built.elements.filter((e) => e.ifc === 'IFCCOVERING').map((e) => e.key));
    const bodies = r.items.filter((x) => x.mesh.indices.length >= 3).map((x) => ({ name: x.name, color: x.color, opacity: x.alpha, mesh: x.mesh, ...(skinKeys.has(x.key) ? { in: skinName() } : {}) }));
    const hadSkin = bodies.some((b) => b.in);
    await api.model.addBodies(g, bodies, { name: t('dome.mod.group', { name: result.design.name || t('dome.name') }), label: t('dome.mod.place.label'), at: [at[0], at[1], 0] });
    if (skinHidden && hadSkin && canHide()) api.model.setVisible([g + '/' + skinName()], false);   // placing again replaced the group: the skin stays hidden if the person had hidden it
    return t('dome.mod.placed', { n: bodies.length, tri: r.triangles.toLocaleString('en-US') }) + (r.skipped.length ? ' ' + t('dome.mod.skipped') : '') + (r.thinned ? ' ' + t('dome.mod.thinned') : '');
  }
  // 0.12 DOME.11 "Keep in step": bodies already placed (the group of this name) follow later changes of the panel; one addBodies call is one undo step and replaces the group
  const keeper = keepInStep({
    exists: (result) => countOf(groupId(result.design.name)) > 0,
    replace: placeBodies,
    onDone: (msg) => { say(api, t('dome.keep.done', { what: msg })); },
    onError: (e) => { say(api, t('dome.keep.failed', { why: String((e && e.message) || e) })); },
  });
  return {
    id: 'modelcraft',
    notes: [t('dome.mod.note')],
    options: [{ id: 'keep', label: t('dome.keep.label'), title: t('dome.keep.help') }],
    onResult: (result, info) => keeper.push(result, info, !!(result.hostOptions && result.hostOptions.keep)),
    actions: [
      { id: 'place', label: t('dome.mod.place'), async run(result) { keeper.mark(result); return placeBodies(result); } },
      ...(canHide() ? [
        { id: 'skin-hide', label: t('dome.mod.skin.hide'), async run(result) { const n = await skin(result, true); skinHidden = n > 0; return n ? t('dome.mod.skin.hidden', { n }) : t('dome.mod.none'); } },
        { id: 'skin-show', label: t('dome.mod.skin.show'), async run(result) { const n = await skin(result, false); skinHidden = false; return n ? t('dome.mod.skin.shown') : t('dome.mod.none'); } },
      ] : []),
      { id: 'remove', label: t('dome.mod.remove'), async run(result) {
        need();
        const g = groupId(result.design.name), n = countOf(g);
        skinHidden = false;
        const was = await api.model.removeBodies(g, { label: t('dome.mod.remove.label') });
        return was ? t('dome.mod.removed', { n }) : t('dome.mod.none');
      } },
    ],
  };
}
