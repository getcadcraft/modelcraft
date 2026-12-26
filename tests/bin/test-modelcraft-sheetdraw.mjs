#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: light
/**
 * What is drawn on a sheet (MW.1744, sheet-draw.js), without a browser: lines, arcs through three points and tables kept in the
 * file, snapping, picking, cells pasted from a spreadsheet, ARCH paper, and the drawing in the page, the PDF and the DXF.
 *   node bin/test-modelcraft-sheetdraw.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/modelcraft/dev');
const imp = (f) => import(pathToFileURL(path.join(APP, f)).href);
let pass = 0, fail = 0;
const ok = (c, what, d) => { if (c) pass++; else { fail++; console.log('  FAIL  ' + what + (d !== undefined ? ' - ' + JSON.stringify(d).slice(0, 300) : '')); } };
const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

(await imp('i18n.js')).init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const M = await imp('model.js'), S = await imp('sheet-model.js'), D = await imp('sheet-draw.js'), X = await imp('io/sheet-export.js');
const { sheetDxf, dxfAngles } = await imp('io/sheet-dxf.js'), { sheetsPdf } = await imp('io/sheet-pdf.js');
const { readTtf } = await imp('report/pdf-font.js'), { saveVersion } = await imp('model-info.js');

// ---- paper ----
ok(['ARCH A', 'ARCH B', 'ARCH C', 'ARCH D', 'ARCH E', 'ARCH E1'].every((s) => S.SHEET_SIZES.includes(s)), 'ARCH A to E and E1 are page sizes', S.SHEET_SIZES);
ok(S.pageMm({ size: 'ARCH D', orient: 'landscape' }).join() === '914.4,609.6' && S.pageMm({ size: 'ARCH E1', orient: 'portrait' }).join() === '762,1066.8'
  && S.pageMm({ size: 'ARCH A', orient: 'landscape' }).join() === '304.8,228.6', 'ARCH sizes in mm', S.pageMm({ size: 'ARCH E1', orient: 'portrait' }));
ok(S.blockFor('ARCH C') === 'us' && S.blockFor('ANSI A') === 'us' && S.blockFor('A1') === 'a', 'ARCH takes the inch title block');

// ---- the file ----
let sh = S.emptySheets();
const added = S.addSheet(sh, { size: 'A3' });
sh = S.setSheet(added.sheets, added.id, { draw: [
  { kind: 'line', a: [10, 10], b: [60, 10], pen: 0.5 },
  { kind: 'arc', a: [10, 40], m: [20, 30], b: [30, 40], pen: 0.35, dash: true },
  { kind: 'table', x: 100, y: 20, cols: [30, 20], rows: [8, 8], cells: [['A', 'B'], ['C']] },
  { kind: 'line', a: [5, 5], b: [5, 5] },
  { kind: 'arc', a: [0, 0], m: [5, 0], b: [10, 0] },
  { kind: 'oval', a: [0, 0], b: [1, 1] },
  { kind: 'line', a: [0, 0], b: [1, 'x'] },
] });
const draw = sh.list[0].draw;
ok(draw.length === 3 && draw.map((d) => d.id).join() === 'd1,d2,d3', 'bad items are left out and each has an id', draw);
ok(draw[2].cells.length === 2 && draw[2].cells[1].join() === 'C,' && D.cleanDraw([{ kind: 'line', a: [0, 0], b: [1, 0], pen: 9 }])[0].pen === 0.25, 'cells squared; an unknown pen is 0.25 mm');
ok(!('draw' in S.cleanSheets({ list: [{ id: 's1', size: 'A3', draw: [] }] }).list[0]), 'a sheet with nothing drawn keeps no list');

const m = new M.Model();
m.change('sheets', (x) => { x.sheets = sh; }, []);
const j = JSON.parse(JSON.stringify(m.toJSON()));
ok(j.version === 5 && saveVersion(m) === 5, 'a drawn sheet is file version 5', j.version);
const back = new M.Model(); back.load(j);
ok(JSON.stringify(back.sheets) === JSON.stringify(m.sheets), 'saved and reopened: the drawing is back', back.sheets.list[0]?.draw);
const plain = new M.Model();
plain.change('s', (x) => { x.sheets = S.addSheet(S.emptySheets(), { size: 'A3' }).sheets; }, []);
ok(plain.toJSON().version === 4 && saveVersion(plain) === 4, 'sheets with nothing drawn stay version 4');
plain.change('s', (x) => { x.sheets = S.addSheet(x.sheets, { size: 'ARCH D' }).sheets; }, []);
ok(plain.toJSON().version === 5 && saveVersion(plain) === 5, 'ARCH paper is version 5: an older build would turn it into A3');
m.undo();
ok(m.sheets.list.length === 0, 'one undo step');

// ---- arcs ----
const half = D.arcOf([10, 0], [0, 10], [-10, 0]);
ok(half && close(half.cx, 0) && close(half.cy, 0) && close(half.r, 10) && close(half.sweep, Math.PI), 'a half circle through three points', half);
ok(close(D.arcOf([10, 0], [0, -10], [-10, 0]).sweep, -Math.PI), 'through the other side it turns the other way');
const big = D.arcOf([10, 0], [-10, 0], [0, -10]);
ok(close(big.sweep, 1.5 * Math.PI) && D.arcPath(big) === 'M10 0A10 10 0 1 1 0 -10', 'a three quarter arc is flagged large', D.arcPath(big));
ok(D.arcOf([0, 0], [5, 0], [10, 0]) === null && D.flat([0, 0], [5, 0.001], [10, 0]), 'no arc through points in a line');

// ---- snapping and picking ----
const ends = D.cleanDraw([{ kind: 'line', a: [10, 10], b: [60, 10] }, { kind: 'table', x: 100, y: 100, cols: [20], rows: [10], cells: [['']] }]);
let s = D.snapAt(ends, [60.8, 10.6], { tol: 2 });
ok(s.kind === 'end' && s.p.join() === '60,10', 'a click near an end takes it', s);
ok(D.snapAt(ends, [119.5, 110.4]).p.join() === '120,110', 'and a table corner');
s = D.snapAt(ends, [80, 52], { from: [30, 50] });
ok(s.kind === 'angle' && s.p.join() === '80,50', 'nearly level is level', s);
ok(D.snapAt(ends, [31, 90], { from: [30, 50] }).p.join() === '30,90', 'nearly upright is upright');
s = D.snapAt(ends, [71, 89], { from: [30, 50] });
ok(s.kind === 'angle' && close(s.p[0] - 30, s.p[1] - 50, 0.002), 'nearly 45 degrees is 45', s);
s = D.snapAt(ends, [80, 70], { from: [30, 50] });
ok(s.kind === '' && s.p.join() === '80,70', 'else as clicked', s);
ok(D.snapAt(ends, [80, 70], { from: [30, 50], lock: true }).kind === 'angle', 'Shift keeps to the angles');

const over = D.cleanDraw([{ kind: 'table', x: 0, y: 0, cols: [50], rows: [20], cells: [['']] }, { kind: 'line', a: [0, 10], b: [50, 10] }, { kind: 'arc', a: [60, 20], m: [70, 10], b: [80, 20] }]);
ok(D.hitDraw(over, [25, 10.8]).kind === 'line' && D.hitDraw(over, [25, 4]).kind === 'table', 'a click near a line takes it, else the table');
ok(D.hitDraw(over, [70, 10.5]).id === over[2].id && D.hitDraw(over, [70, 30]) === null, 'an arc is picked only where it runs');
const moved = D.moveDrawn(draw[1], 5, -2);
ok(moved.a.join() === '15,38' && moved.m.join() === '25,28' && moved.b.join() === '35,38', 'an arc moves whole', moved);
ok(JSON.stringify(D.moveOnPage(draw[1], 5, -2, 420, 297)) === JSON.stringify(moved), 'a move on the page is as asked');
const held = D.moveOnPage(draw[0], 1000, -1000, 420, 297), corner = D.moveOnPage(draw[2], -500, 500, 420, 297);
ok(held.a.join() === '395,0' && held.b.join() === '445,0', 'a move past the edge stops with the middle of the item on the page', held);
ok(corner.x === -25 && corner.y === 289, 'a table too', corner);
const outside = { ...draw[2], x: 400 };   // the table's middle is already past the right edge of the page
ok(D.moveOnPage(outside, 0, 5, 420, 297).x === 400 && D.moveOnPage(outside, 5, 0, 420, 297).x === 400 && D.moveOnPage(outside, -30, 0, 420, 297).x === 370, 'a middle already past an edge moves only back', outside);

// ---- tables ----
const block = D.parseCells('Room\tArea\r\n"Hall, west"\t12 m²\r\n"Two\nlines"\t"a ""b"""\r\n');
ok(JSON.stringify(block) === JSON.stringify([['Room', 'Area'], ['Hall, west', '12 m²'], ['Two lines', 'a "b"']]), 'cells as a spreadsheet copies them', block);
ok(D.parseCells('5" pipe\t2').join() === '5" pipe,2', 'a quote inside the words is text');
let t = D.pasteCells(D.newTable(10, 10, 2, 2), 1, 1, block);
ok(t.rows.length === 4 && t.cols.length === 3 && t.cells[1][1] === 'Room' && t.cells[3][2] === 'a "b"' && t.cells[0].join('') === '', 'a paste grows the table', t);
t = D.insertRow(t, 1);
ok(t.rows.length === 5 && t.cells[1].join('') === '' && t.cells[2][1] === 'Room', 'a row is added');
t = D.removeRow(t, 1);
ok(t.rows.length === 4 && t.cells[1][1] === 'Room', 'and removed');
t = D.removeCol(D.insertCol(t, 0), 0);
ok(t.cols.length === 3 && t.cells[1][1] === 'Room', 'a column added and removed');
t = D.sizeTable(D.sizeTable(t, { col: 1 }, 55), { row: 0 }, 1);
ok(t.cols[1] === 55 && t.rows[0] === 3, 'a width set; a height no less than the least', [t.cols, t.rows]);
ok(D.removeRow(D.newTable(0, 0, 1, 1), 0).rows.length === 1, 'the last row stays');
ok(D.borderAt(t, [t.x + 30, t.y + 1]).col === 0 && D.borderAt(t, [t.x + 5, t.y + 3]).row === 0 && D.borderAt(t, [t.x + 5, t.y + 1.5], 0.5) === null, 'the lines that drag a size');
ok(D.borderAt(D.newTable(0, 0), [15, 3.5], 6) === null && D.borderAt(D.newTable(0, 0), [15, 6], 6).row === 0, 'a border takes a fifth of its row at most: the inside of a cell stays free to move the table');
ok(/textLength="27\.6"/.test(D.itemSvg({ id: 'd8', kind: 'table', x: 0, y: 0, cols: [30], rows: [7], cells: [['COUNTERSUNK SCREW M8X20']], pen: 0.25 }, 1.52)), 'capitals are measured wider, and squeezed before they cross the line');
ok(D.cellAt(t, [t.x + 40, t.y + 4]).c === 1 && D.cellAt(t, [t.x + 40, t.y + 4]).r === 1 && D.cellAt(t, [t.x - 5, t.y]) === null, 'the cell under a point');
ok(/textLength="7\.6"/.test(D.itemSvg({ id: 'd9', kind: 'table', x: 0, y: 0, cols: [10], rows: [8], cells: [['A long word in a narrow cell']], pen: 0.25 })), 'words too long for a cell are squeezed into it');

// ---- the page, DXF and PDF ----
const sheet = sh.list[0];
const svg = S.sheetSvg(sheet, [], { title: 'S-01', over: D.drawnSvg(sheet.draw, 2) });
ok(svg.includes('<path d="M10 40A10 10 0 0 1 30 40" data-arc='), 'the arc is a true arc in the SVG', svg.slice(svg.indexOf('data-draw="d2"'), svg.indexOf('data-draw="d2"') + 160));
const page = X.sheetItems(svg);
const pen50 = page.items.filter((i) => i.layer === 'PEN_050');
ok(pen50.length === 1 && pen50[0].width === 0.5 && pen50[0].cmds.length === 2, 'the line on the layer of its pen', pen50);
const arcIt = page.items.find((i) => i.arc);
ok(arcIt && arcIt.layer === 'PEN_035' && arcIt.dash.join() === '3,1.5' && close(arcIt.arc.r, 10) && arcIt.cmds.filter((c) => c[0] === 'C').length === 4, 'the dashed arc with its circle and four curve pieces', arcIt);
let from = arcIt.cmds[0].slice(1), worst = 0;
for (const [, x1, y1, x2, y2, x, y] of arcIt.cmds.slice(1)) {
  worst = Math.max(worst, Math.abs(Math.hypot((from[0] + 3 * x1 + 3 * x2 + x) / 8 - 20, (from[1] + 3 * y1 + 3 * y2 + y) / 8 - 40) - 10));
  from = [x, y];
}
ok(worst < 1e-3, 'the curve pieces stay on the circle', worst);
const table = page.items.filter((i) => i.layer === 'TABLE');
ok(table.filter((i) => i.kind === 'path').length === 3 && table.filter((i) => i.kind === 'text').map((i) => i.text).join() === 'A,B,C', 'the table: its lines and words', table.map((i) => i.kind + (i.text || '')));

const dxf = sheetDxf(page), rows = dxf.split('\r\n'), ents = [];
for (let i = 0; i + 1 < rows.length; i += 2) { if (Number(rows[i]) === 0) ents.push({ type: rows[i + 1] }); else if (ents.length) ents[ents.length - 1][rows[i]] = rows[i + 1]; }
const layers = ents.filter((e) => e.type === 'LAYER').map((e) => e['2']);
ok(['PEN_035', 'PEN_050', 'TABLE', 'TITLEBLOCK', 'DIMENSIONS'].every((l) => layers.includes(l)), 'DXF layers for the pens and the table', layers);
const a = ents.find((e) => e.type === 'ARC');
// DXF y is up: the arc from (10,40) over (20,30) to (30,40) is the upper half circle about (20, 297 - 40)
ok(a && a['8'] === 'PEN_035' && a['6'] === 'DASHED' && +a['10'] === 20 && +a['20'] === 257 && +a['40'] === 10 && +a['50'] === 0 && +a['51'] === 180, 'a DXF ARC', a);
ok(dxfAngles({ a0: 0, sweep: -Math.PI / 2 }).join() === '0,90', 'an arc turning left on screen', dxfAngles({ a0: 0, sweep: -Math.PI / 2 }));
ok(ents.filter((e) => e.type === 'TEXT' && e['8'] === 'TABLE').map((e) => e['1']).join() === 'A,B,C', 'table words as DXF text');

const font = readTtf(fs.readFileSync(path.join(ROOT, 'public_html/assets/vendor/liberation-sans/2.1.5/LiberationSans-Regular.ttf')));
const pdf = await sheetsPdf([page], { font });
const text = Buffer.from(pdf.bytes).toString('latin1');
ok(pdf.missing === 0 && / c$/m.test(text) && text.includes('[8.504 4.252] 0 d'), 'the PDF has the curve and the dashes');

console.log('\nsheet drawing: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
