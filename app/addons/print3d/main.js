/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the 3D Print add-on (roadmap PS.1, PS.15; docs/0.9-PRINT-STAGE.md) on the shared add-on API 1.0: a Print stage button in the toolbar and ?printstage=<uuid>&item_v=<n>
 * from a Library item's page. Everything loads on first use. ModelCraft's own code is not changed; print-host.js is its side, lib/printstage's copy in printstage/ everything else.
 * CadCraft basic comes with it. Every other slicer is an add-on of its own, off until someone wants it (owner, 2026-11-04); the card offers them through MORE.
 */
const MORE = [{ addon: 'slicer-kiri', engine: 'kiri', name: 'Kiri:Moto' }, { addon: 'slicer-prusaslicer', engine: 'prusaslicer', name: 'PrusaSlicer' }, { addon: 'slicer-orcaslicer', engine: 'orcaslicer', name: 'OrcaSlicer' }];
const tag = (name, props = {}, ...kids) => {
  const node = document.createElement(name);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && k !== 'list') node[k] = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat()) if (c != null && c !== false) node.append(c);
  return node;
};

/** Check for 3D printing, as numbers: the core's own check (print3d.js) on everything shown, against the bed in Settings. Millimetres; changes nothing. */
async function printSummary() {
  const mc = window.modelcraft;
  if (!mc) throw new Error('ModelCraft is not ready.');
  const [P, { printTriangles }, PP] = await Promise.all([import('../../print3d.js'), import('../../print-mc.js'), import('../../printprep.js')]);
  const { tris } = printTriangles(mc.model);
  const bed = PP.bedSize(mc.settings?.bed, mc.settings?.bedOwn);
  const mesh = P.meshFromTriangles(tris);
  // in the page's worker pool where there is one (print-job.js, as the dialog does), so a large model does not hold the page
  let rep = null;
  const pool = mesh.indices.length ? await import('../../compute/runtime.js').then((r) => r.pagePool()).catch(() => null) : null;
  if (pool) { try { rep = await pool.run(new URL('../../print-job.js', import.meta.url).href, 'printCheckJob', { positions: mesh.positions, indices: mesh.indices, colors: mesh.colors, groups: mesh.groups, bed }, { priority: 5 }); } catch (e) { console.warn('print check in a worker failed, checking here', e); } }
  rep ||= P.printCheck(mesh, { bed });
  const kinds = (list) => list.map((x) => ({ kind: x.kind, count: x.n ?? null }));
  return { ready: rep.ok, fullyChecked: rep.checked, triangles: rep.triangles, shells: rep.shells, sizeMm: rep.size, volumeMm3: rep.volume, areaMm2: rep.triangles ? rep.area : 0,
    bedMm: bed, overhangAreaMm2: rep.overhangArea, problems: kinds(rep.problems), warnings: kinds(rep.warnings) };
}

export function activate(api) {
  const t = (k, v) => api.t(k, v);
  let stage = null;
  async function open() {
    const mc = window.modelcraft;
    if (!mc) return null;
    if (!stage) {
      const { mountPrintStage } = await import('./print-host.js');
      stage = mountPrintStage({
        anchor: document.querySelector('[data-guide]'), model: mc.model, view: mc.view, cam: mc.cam, host: mc.host, t, el: tag, print: mc.print, fileName: () => mc.fileName,
        load: (k) => api.storage.get(k), save: (k, v) => api.storage.set(k, v),
        docData: window.ccDocData?.('print3d') || null, over: mc.ui?.over || null, tool: () => mc.tools?.name,   // several plates: kept in the model file
        moreLinks: () => {
          const reg = window.ccAddons?.loader;
          // i18n-ignore: printer model name, as the maker writes it
          return reg?.setEnabled && !(window.ccPrintLinks || []).some((l) => l.id === 'bambu-p2s') ? [{ addon: 'printer-bambu', name: 'Bambu Lab P2S', add: () => reg.setEnabled('printer-bambu', true) }] : [];
        },
        moreSlicers: () => {
          const reg = window.ccAddons?.loader, on = new Set((window.ccPrintSlicers || []).map((d) => d.id));
          return reg?.setEnabled ? MORE.filter((m) => !on.has(m.engine)).map((m) => ({ ...m, add: () => reg.setEnabled(m.addon, true) })) : [];
        },
      });
    }
    window.ccPrintStageBed = () => stage.stage.job().bed;   // 0.14 MW.474: the bed One piece per plate lays plates by
    window.ccPrintStageBeds = () => stage.stage.beds();   // the same per plate, when plates have printers of their own
    stage.open();
    return stage;
  }
  api.ui.toolbarGroup({ id: 'print3d', label: t('ps.title'), tools: [{ id: 'stage', label: t('ui.printstage'), icon: 'bi-printer', title: t('ui.printstage.title'), run: () => open() }] });
  const q = new URLSearchParams(location.search), uuid = q.get('printstage');
  if (uuid !== null) {
    const go = () => open().then((s) => { if (s && /^[0-9a-f-]{36}$/i.test(uuid)) s.addItem(uuid, Number(q.get('item_v')) || 1); });
    if (window.modelcraft) go(); else addEventListener('load', go, { once: true });
  }
  // MW.599 (add-on API 1.6): one read tool for a connected assistant, offered only after the person allows it (Settings › Add-ons). A host without api.tools: nothing happens.
  if (api.tools && typeof api.tools.add === 'function') {
    try { api.tools.add({ name: 'print_check', title: t('tool.check.title'), group: 'read', description: t('tool.check.desc'), run: () => printSummary() }); } catch { /* a name already added */ }
  }
  api.onDeactivate(() => { stage?.dispose(); stage = null; });
}
