/* SPDX-License-Identifier: Apache-2.0 */
/**
 * settings-file.js — MW.1685: ModelCraft's whole settings file (Settings › ModelCraft › Menus, keys and mouse › Export
 * settings), the file a host file's "profile" names, and how the host's fixed options are shown in Settings.
 * buildValues() is DOM-free (tools/modelcraft-test/test-host-file.mjs).
 */
export const FORMAT = 'modelcraft-settings';
/** Names kept outside `modelcraft.settings`, and where (the same table as host-file.js). */
export const OUTSIDE = { layout: 'cc-workspace', myShapes: 'cc-mc-my-shapes', hiddenShapeTabs: 'cc-mc-hidden-tabs', sizeFromMiddle: 'cc-mc-size-from-middle' };
/** Not carried: the keys follow the menu style, and the printer and curve quality belong to the computer. */
const LEFT_OUT = new Set(['keys', 'bedOwn', 'bed', 'acisQuality']);

export function buildValues({ settings, style, storage }) {
  const values = {};
  for (const [k, v] of Object.entries(settings || {})) if (!LEFT_OUT.has(k)) values[k] = v;
  const menu = style?.builtin ? style.id : style?.base;
  if (menu) values.menuStyle = menu;
  for (const [name, key] of Object.entries(OUTSIDE)) {
    let text = null;
    try { text = storage?.getItem(key) ?? null; } catch { /* private window */ }
    if (text === null || text === '') continue;
    if (name === 'layout') values[name] = text;
    else if (name === 'sizeFromMiddle') values[name] = text === '1';
    else { try { values[name] = JSON.parse(text); } catch { /* not readable: left out */ } }
  }
  return values;
}

const words = (t, key, english) => { const r = t ? t(key) : key; return r && r !== key ? r : english; };

export const settingsFile = {
  label: (t) => words(t, 'mc.host.export', 'Export settings'),   // i18n-ignore: stands in until the catalog has the key
  build(o) {
    return { name: 'school.modelcraft-settings.json', text: JSON.stringify({ format: FORMAT, version: 1, app: 'modelcraft', values: buildValues(o) }, null, 2) };
  },
};

/** Settings controls of each fixed option. */
const CONTROL = {
  keys: 'mcKeys', scroll: 'mcScroll', touch2: 'mcTouch2', snap: 'mcSnap', catchSides: 'mcCatchSides', collide: 'mcCollide',
  liveArrays: 'mcLiveArrays', selectSizeOnEntry: 'mcSelectSize', newGrid: 'mcNewGrid', reduceMode: 'mcReduceMode', viewLod: 'mcViewLod',
  reduceLimit: 'mcReduceLimit', reduceShare: 'mcReduceShare', viewsOnRow: 'mcViewsRow', corner: 'mcCorner', cursor: 'mcCursor',
  bed: 'mcBed', bedOwn: 'mcBedOwn', orbitAt: 'mcOrbitAt', orbitSel: 'mcOrbitSel', orbitStyle: 'mcOrbitStyle', orbitSpeed: 'mcOrbitSpeed', panSpeed: 'mcPanSpeed',
  fineStep: 'mcFineStep',
  gridBelow: 'mcGridBelow', stepMm: 'mcStepMm',
};
export const SELECTORS = {
  ...Object.fromEntries(Object.entries(CONTROL).map(([k, n]) => [k, '[name="' + n + '"]'])),
  layout: 'input[name="workspace"], [data-ws-trigger]',
  acisQuality: '[data-mc-acis-quality] input, [data-mc-acis-quality] select',
};

export function mountHostSettings(dlg) {
  const show = () => { if (dlg.open) window.ccHost.disable(dlg, SELECTORS); };
  new MutationObserver(() => { show(); setTimeout(show, 100); }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
}
