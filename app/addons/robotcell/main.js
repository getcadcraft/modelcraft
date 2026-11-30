/* SPDX-License-Identifier: Apache-2.0 */
/**
 * main.js — the Robot cells add-on (0.12 EC.19, add-on API 1.3). The same file in every host; the app's own part is host.js.
 * Off until the person switches it on (Settings › Add-ons). The engine is lib/robotcell (collision, program, planner, signals) over lib/motion and lib/plc,
 * copied byte for byte by `node tools/robotcell/sync.mjs`. Everything is calculated in the page; nothing is sent anywhere and no robot is contacted.
 */
import { mountPanel } from './lib/robotcell/panel.js';
import { mountExtras } from './lib/robotcell/panel2.js';
import { makeHost } from './host.js';

function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function activate(api) {
  const host = makeHost(api);
  let source = null;
  try { if (api.problems && typeof api.problems.source === 'function') source = api.problems.source({ id: 'robotcell', label: api.t('robotcell.name') }); } catch { source = null; }
  const ctx = { api, host, panel: null, extras: null };
  api.ui.panelTab({
    id: 'robotcell', title: api.t('robotcell.name'),
    render: (body) => {
      const root = document.createElement('div');
      root.setAttribute('data-robotcell-panel', '');
      body.append(root);
      ctx.panel = mountPanel(root, { t: api.t, storage: api.storage, download, problems: source, notes: host.notes });
      ctx.extras = mountExtras(root.querySelector('.robotcell-panel'), { api: ctx.panel, t: api.t, download });
    },
  });
  window.ccRobotCell = ctx;   // the tests and a lab pass reach the add-on here
  api.onDeactivate(() => { try { ctx.panel && ctx.panel.unmount(); } catch { /* the tab is gone already */ } if (window.ccRobotCell === ctx) delete window.ccRobotCell; });
}
