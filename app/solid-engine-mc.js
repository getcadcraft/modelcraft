/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solid-engine-mc.js — ModelCraft's status-bar engine selector (owner 2026-12-27): the built-in mesh engine and the engines of the
 * add-ons the person has switched on. With no engine add-on on, it shows the mesh engine alone.
 */
import { engines, current, prefer, engineLabel } from './solid-engines.js';

export function mountEnginePick(select, t) {
  if (!select) return;
  const show = () => {
    select.replaceChildren(...engines().map((e) => new Option(engineLabel(t, e.id), e.id)));
    select.value = current().id;
    select.hidden = false;
  };
  select.addEventListener('change', () => {
    prefer(select.value);
    window.dispatchEvent(new CustomEvent('cc-exact-solids', { detail: { pick: select.value } }));   // the Surfaces panel reads the pick again
  });
  window.addEventListener('cc-exact-solids', show);
  show();
}
