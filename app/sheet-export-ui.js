/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-export-ui.js: sheets out of the Sheets workspace: which sheets (all, the one shown, or a list), one vector PDF of them,
 * and the shown sheet as DXF. The pages come from the workspace (ctx.pageOf), so the files show what the page shows.
 *   ctx = { host, sheets(), current(), pageOf(sheet) → SVG text }
 */
import { sheetItems, pickSheets } from './io/sheet-export.js';
import { sheetsPdf } from './io/sheet-pdf.js';
import { sheetDxf } from './io/sheet-dxf.js';
import { readTtf } from './report/pdf-font.js';
import { sheetNumber } from './sheet-model.js';

const FONT_URL = new URL('../../../vendor/liberation-sans/2.1.5/LiberationSans-Regular.ttf', import.meta.url);
// which sheets, kept for the visit
const pick = { which: 'all', list: '' };
let busy = false, font = null;

/** The sheets to print or save, or null (and a word to the person) when the typed list is not one. */
export function chosenSheets(ctx) {
  const list = ctx.sheets().list;
  if (pick.which === 'one') { const s = ctx.current(); return s ? [s] : null; }
  if (pick.which === 'all') return list.length ? list.slice() : null;
  const at = pickSheets(pick.list, list.length);
  if (!at) { ctx.host.print(ctx.host.t('sheets.export.badlist', { total: list.length })); return null; }
  return at.map((i) => list[i]);
}

async function loadFont() {
  if (!font) {
    const res = await fetch(FONT_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    font = readTtf(new Uint8Array(await res.arrayBuffer()));
  }
  return font;
}
async function image(href) {
  const img = new Image();
  img.src = href;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, rgb = new Uint8Array(c.width * c.height * 3);
  for (let i = 0, o = 0; i < d.length; i += 4) { rgb[o++] = d[i]; rgb[o++] = d[i + 1]; rgb[o++] = d[i + 2]; }
  return { w: c.width, h: c.height, rgb };
}
const deflate = typeof CompressionStream === 'function'
  ? async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
  : null;

async function run(ctx, job) {
  if (busy) return;
  busy = true;
  try { await job(); } catch (e) { ctx.host.print(ctx.host.t('sheets.export.failed', { error: e.message })); } finally { busy = false; }
}

export function savePdf(ctx) {
  return run(ctx, async () => {
    const list = chosenSheets(ctx);
    if (!list) return;
    const { host } = ctx;
    host.print(host.t('sheets.export.working'));
    const pages = [];
    for (const sheet of list) pages.push(sheetItems(await ctx.pageOf(sheet)));
    const out = await sheetsPdf(pages, { font: await loadFont(), image, deflate, title: ctx.sheets().project || host.fileBase });
    const one = list.length === 1 ? '-' + sheetNumber(ctx.sheets(), list[0]) : '-sheets';
    await host.download(out.bytes, host.fileBase + one + '.pdf', 'application/pdf');
    host.print(out.missing ? host.t('sheets.export.missing', { n: out.missing }) : host.t('sheets.export.pdf.done', { n: list.length }));
  });
}

export function saveDxf(ctx) {
  return run(ctx, async () => {
    const sheet = ctx.current();
    if (!sheet) return;
    const { host } = ctx, page = sheetItems(await ctx.pageOf(sheet));
    const number = sheetNumber(ctx.sheets(), sheet);
    await host.download(sheetDxf(page), host.fileBase + '-' + number + '.dxf', 'application/dxf');
    host.print(host.t(page.items.some((i) => i.kind === 'image') ? 'sheets.export.dxf.pictures' : 'sheets.export.dxf.done', { number }));
  });
}

/** The panel's lines: which sheets the print and PDF buttons take. */
export function exportChoice(ctx, box) {
  const { el, t, renderPanel } = ctx.host;
  const select = el('select', { className: 'mc-select', dataset: { sh: 'which' } }, ...['all', 'one', 'some'].map((k) => el('option', { value: k }, t('sheets.export.' + k))));
  select.value = pick.which;
  select.addEventListener('change', () => { pick.which = select.value; renderPanel(); });
  box.append(el('h3', { className: 'mc-h' }, t('sheets.export.h')), el('label', { className: 'mc-sheets-row' }, el('span', { className: 'k' }, t('sheets.export.which')), select));
  if (pick.which === 'some') {
    const input = el('input', { type: 'text', className: 'mc-input', dataset: { sh: 'which-list' }, value: pick.list, placeholder: '1, 3-4' });
    input.addEventListener('input', () => { pick.list = input.value; });
    input.addEventListener('keydown', (e) => e.stopPropagation());
    box.append(el('label', { className: 'mc-sheets-row' }, el('span', { className: 'k' }, t('sheets.export.list')), input));
  }
}
