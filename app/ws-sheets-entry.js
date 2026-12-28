/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws-sheets-entry.js: the Sheets workspace's place in the switcher and on the tool bar. Its code (ws-sheets.js with the drawing,
 * notes and export modules) loads the first time the workspace is opened, so a start that never opens Sheets does not wait for it.
 */
import { registerWorkspace } from './workspaces.js';
import { busy } from './app-busy.js';

let mod = null, loading = null, open = null;   // the loaded code, its promise, the host while Sheets is the open workspace

function load(t) {
  return (loading ??= busy({ title: t('sheets.ws.name'), stop: false, sound: false }, () => import('./ws-sheets.js'))
    .then((m) => (mod = m), (e) => { loading = null; throw e; }));
}
/** Run `fn(code)` now, or once the code is in (only while Sheets is still the open workspace). */
function withCode(host, fn) {
  if (mod) return fn(mod);
  load(host.t).then((m) => { if (open === host) fn(m); }, (e) => host.print(e.message));
  return undefined;
}

const G = (cmd, icon) => ({ cmd: 'sheets-' + cmd, icon, labelKey: 'sheets.ws.cmd.' + cmd, titleKey: 'sheets.ws.cmd.' + cmd + '.title' });
let entered = false;
const DRAW = ['sheets-select', 'sheets-line', 'sheets-arc', 'sheets-table'];   // the Draw tools (sheet-draw-ui.js TOOLS)
function ready(m, host) { if (!entered) { entered = true; m.enter(host); } return m; }

export const SHEETS_WS = registerWorkspace({
  id: 'sheets', labelKey: 'sheets.ws.name', icon: 'file-earmark-ruled',
  groups: [{ labelKey: 'sheets.ws.group', items: [G('new', 'file-earmark-plus'), G('view', 'window-plus'), G('print', 'printer'), G('pdf', 'file-earmark-pdf'), G('dxf', 'file-earmark-arrow-down')] },
    { labelKey: 'sheets.ws.draw', items: [G('select', 'cursor'), G('line', 'slash-lg'), G('arc', 'bezier2'), G('table', 'table')] }],
  enter(host) {
    open = host; entered = false;
    if (mod) ready(mod, host);
    else withCode(host, (m) => { ready(m, host); host.renderPanel(); });
    return true;
  },
  exit() { open = null; if (entered) { entered = false; mod.leave(); } },
  command(cmd, host) {
    if (!['sheets-new', 'sheets-view', 'sheets-print', 'sheets-pdf', 'sheets-dxf', ...DRAW].includes(cmd)) return false;
    withCode(host, (m) => ready(m, host).command(cmd));
    return true;
  },
  renderPanel(host, box) {
    if (mod) return ready(mod, host).panel(host, box);
    return host.t('sheets.ws.heading');   // the panel fills in when the code arrives (enter)
  },
  keydown(ev) { return mod && entered ? mod.keydown(ev) : false; },   // the sheet's own keys, once its code is in
  toolState(cmd, host) {
    if (DRAW.includes(cmd)) return mod && entered ? mod.toolState(cmd) : { ok: !!host.model.sheets.list.length, why: '', pressed: false };
    return ['sheets-print', 'sheets-pdf', 'sheets-dxf'].includes(cmd) && !host.model.sheets.list.length ? { ok: false, why: '' } : { ok: true };
  },
});
