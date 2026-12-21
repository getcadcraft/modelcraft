/* SPDX-License-Identifier: Apache-2.0 */
/**
 * recipe-ui.js — the commands of recipe-commands.js on the open model (0.16 MW.1095): Mirror, Array, Array around an axis and Cut as a
 * recipe, and Back to the original. mountRecipes(mnt) → { run(kind), menu() }:
 *   run('mirror' | 'array' | 'radial' | 'cut' | 'back')   what the right-click menu's Recipe items and the command search call (ST.recipe)
 *   menu() → the Recipe item for the right-click menu ({ k, icon, label, sub: [items] }), or null when nothing is selected
 * One undo step each: the group (when the selection is loose geometry) is made inside the same change as the item.
 */
import { makeRecipe, backToOriginal, stackedAt, RECIPES } from './recipe-commands.js';

const LABEL = { mirror: 'app.recipe.mirror', array: 'app.recipe.array', radial: 'app.recipe.radial', cut: 'app.recipe.cut', back: 'app.recipe.back' };
const ICON = { mirror: 'bi-symmetry-vertical', array: 'bi-layout-three-columns', radial: 'bi-arrow-repeat', cut: 'bi-subtract', back: 'bi-arrow-counterclockwise' };

export function mountRecipes(mnt) {
  const { ST, model, host, print, afterHistory, scheduleInfo, view, ctxDef } = mnt, t = mnt.t;
  const picked = () => host.sel.filter((s) => s.t === 'e' || s.t === 'f' || s.t === 'i');
  const refresh = () => { view.builtFor = null; afterHistory(); scheduleInfo(); view.invalidate(); };

  async function run(kind) {
    const parent = ctxDef(), sel = picked();
    if (kind === 'back') {
      const iid = stackedAt(model, parent, sel);
      if (!iid) { print(t('app.recipe.not_stacked')); return; }
      let r;
      try { r = model.change(t(LABEL.back), (m) => backToOriginal(m, m.context(host.path).def, iid)); } catch (e) { if (e?.locked) return; print(e.message); return; }
      host.setSel([{ t: 'i', id: r.iid }]);
      refresh();
      print(t('app.recipe.back.done', { name: r.src.name }) + (r.others ? ' ' + t('app.recipe.back.others', { n: r.others }) : ''));
      return;
    }
    if (!RECIPES.includes(kind)) return;
    if (!sel.length) { print(t('app.group.none')); return; }
    if (kind === 'cut') { try { await ST.groupBool.ensure(); } catch (e) { print(e.message); return; } }   // the solid tools first: without them nothing is made
    let r;
    try { r = model.change(t(LABEL[kind]), (m) => makeRecipe(m, m.context(host.path).def, sel, kind)); } catch (e) { if (e?.locked) return; print(e.message); return; }
    host.setSel([{ t: 'i', id: r.iid }]);
    refresh();
    print(t('app.recipe.done.' + kind));
  }

  function menu() {
    const sel = picked();
    if (!sel.length) return null;
    const sub = RECIPES.map((k) => ({ k: 'recipe-' + k, icon: ICON[k], label: t(LABEL[k]), run: () => { run(k); } }));
    if (stackedAt(model, ctxDef(), sel)) sub.push({ k: 'recipe-back', icon: ICON.back, label: t(LABEL.back), run: () => { run('back'); } });
    return { k: 'recipe', icon: 'bi-journal-code', label: t('app.recipe.menu'), sub };
  }
  ST.recipe = run;
  return { run, menu };
}
