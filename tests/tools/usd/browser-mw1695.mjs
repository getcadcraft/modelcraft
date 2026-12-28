#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * browser-mw1695.mjs — MW.1695 in the real /lab/partcraft and /lab/modelcraft pages: the save window shows the up axis, a .usdz
 * comes out Y up, the choice and the setting hold, and the Y-up file opens again in both apps.
 *   node tools/usd/browser-mw1695.mjs        (on the lab server)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, labCookie } from '../gpu-remote/browser.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(REPO, 'tmp/shots/mw1695'), DL = path.join(REPO, 'tmp/mw1695-browser');
fs.mkdirSync(OUT, { recursive: true }); fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
const U = await import(path.join(REPO, 'lib/usd/index.js'));
const DEV = path.join(REPO, 'public_html/assets/apps/partcraft/dev');
(await import(path.join(DEV, 'i18n.js'))).init({ locale: 'en', strings: JSON.parse(fs.readFileSync(path.join(DEV, 'lang/en.json'), 'utf8')) });
const P = await import(path.join(DEV, 'part.js')), A = await import(path.join(DEV, 'assembly.js')), Vx = await import(path.join(DEV, 'vec.js'));
const F = await import(path.join(REPO, 'tools/partcraft-test/fixtures.mjs'));

let pass = 0, fail = 0;
const ok = (c, m, d = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (d ? ' - ' + d : '')); } };

/** Volume and centre of mass of closed triangle soup (flat points, indices). */
const mass = (p, ix) => { let v = 0; const c = [0, 0, 0]; for (let t = 0; t < ix.length; t += 3) { const [a, b, d] = [0, 1, 2].map((k) => ix[t + k] * 3); const w = (p[a] * (p[b + 1] * p[d + 2] - p[b + 2] * p[d + 1]) - p[a + 1] * (p[b] * p[d + 2] - p[b + 2] * p[d]) + p[a + 2] * (p[b] * p[d + 1] - p[b + 1] * p[d])) / 6; v += w; for (let k = 0; k < 3; k++) c[k] += w * (p[a + k] + p[b + k] + p[d + k]) / 4; } return { v, c: c.map((x) => x / v) }; };
const readFile = (f) => {
  const bytes = fs.readFileSync(f);
  const stage = U.openStage('a.usdz', { read: (n) => (n === 'a.usdz' ? bytes : null) });
  const p = [], ix = [];
  const walk = (prim) => { if (prim.typeName === 'Mesh') { const m = U.meshOf(prim), W = U.worldMatrix(prim), base = p.length / 3; for (let k = 0; k < m.points.length; k += 3) for (let r = 0; r < 3; r++) p.push((W[r] * m.points[k] + W[4 + r] * m.points[k + 1] + W[8 + r] * m.points[k + 2] + W[12 + r]) * 1000); let at = 0; for (const c of m.counts) { for (let k = 1; k + 1 < c; k++) ix.push(base + m.indices[at], base + m.indices[at + k], base + m.indices[at + k + 1]); at += c; } } for (const c of prim.children) walk(c); };
  for (const c of stage.root.children) if (c.specifier !== 'class') walk(c);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  p.forEach((v, k) => { lo[k % 3] = Math.min(lo[k % 3], v); hi[k % 3] = Math.max(hi[k % 3], v); });
  return { up: stage.meta.upAxis, size: hi.map((v, k) => +(v - lo[k]).toFixed(3)), ...mass(p, ix) };
};
const noNext = (j) => j.replace(/"next":\d+,/g, '');   // ModelCraft draws each definition's next id at random per session
const near = (a, b, e = 0.05) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < e);

const browser = await launch({ webgl: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
await ctx.addCookies(labCookie());
const problems = [];
const newPage = async (url) => {
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push(url + ' console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push(url + ' pageerror: ' + e.message));
  page.on('response', (r) => { if (r.status() >= 400) console.log('  (' + r.status() + ' ' + r.url().slice(0, 120) + ')'); });
  await new Promise((r) => setTimeout(r, 8000));   // the lab server limits a burst of module requests
  await page.goto('https://getcadcraft.com' + url, { waitUntil: 'load', timeout: 120000 });
  return page;
};
const download = async (page, fn, name) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), fn()]); const f = path.join(DL, name || d.suggestedFilename()); await d.saveAs(f); return f; };
let step = 'start';
const ONLY_PAINT = process.argv.includes('--paint');   // the ModelCraft save and reopen part alone
try {
  if (!ONLY_PAINT) {
  console.log('\n== PartCraft');
  const pc = await newPage('/lab/partcraft?space=paper');
  await pc.waitForFunction(() => !!window.partcraft, null, { timeout: 90000 });
  const br = F.lBracket();
  const built = async (page) => { await page.waitForTimeout(500); await page.waitForFunction(() => window.partcraft.regen?.mesh?.indices?.length > 0, null, { timeout: 60000 }); };
  step = 'open bracket';
  await pc.evaluate((t) => window.partcraft.openText(t, 'Bracket.partcraft.json'), P.toJSON(br));
  await built(pc);
  const orig = await pc.evaluate(() => { const r = window.partcraft.regen; return { p: Array.from(r.mesh.positions), i: Array.from(r.mesh.indices), v: r.stats.volume }; });
  const om = mass(orig.p, orig.i);
  const menu = async (page, cmd) => { await page.click('[data-export-menu] > summary'); await page.click(`[data-export-menu] [data-cmd="${cmd}"]`); };
  const save = async (page, axis, name) => {
    await menu(page, 'export-usd');
    await page.waitForSelector('[data-usd-up]');
    const shown = await page.inputValue('[data-usd-up]');
    if (axis) await page.selectOption('[data-usd-up]', axis);
    if (name === 'y.usdz') await page.screenshot({ path: path.join(OUT, '01-partcraft-save-window.png') });
    const f = await download(page, () => page.click('dialog button[data-key="export"]'), name);
    return { shown, f, ...readFile(f) };
  };
  step = 'save y';
  const y = await save(pc, null, 'y.usdz');
  ok(y.shown === 'y' && y.up === 'Y', 'the save window shows Y up and the .usdz is Y up', y.shown + ' ' + y.up);
  ok(near(y.size, [20, 40, 10]), 'the tall side (PartCraft Y) lies along the file Y: ' + y.size);
  ok(Math.abs(y.v / orig.v - 1) < 0.001 && near(y.c, om.c), `volume ${y.v.toFixed(1)} = the part's ${orig.v.toFixed(1)}, same centre of mass (not mirrored)`);
  step = 'save z';
  const z = await save(pc, 'z', 'z.usdz');
  ok(z.up === 'Z' && near(z.size, [20, 10, 40]) && z.v > 0, 'changed to Z up for one save: ' + z.up + ' ' + z.size);
  ok((await save(pc, null, 'again.usdz')).shown === 'y', 'that change was for one file only');
  step = 'setting z';
  await pc.waitForSelector('[data-mesh-up]', { state: 'attached', timeout: 20000 });
  await pc.evaluate(() => { const s = document.querySelector('[data-mesh-up]'); s.value = 'z'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  const forced = await save(pc, null, 'forced.usdz');
  ok(forced.shown === 'z' && forced.up === 'Z', 'Up axis setting Z up: the window starts at Z and the file is Z up', forced.shown);
  await pc.evaluate(() => { const s = document.querySelector('[data-mesh-up]'); s.value = 'auto'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  step = 'reopen in partcraft';
  const p2 = await newPage('/lab/partcraft?space=paper');
  await p2.waitForFunction(() => !!window.partcraft, null, { timeout: 90000 });
  await p2.setInputFiles('[data-file]', y.f);
  for (let k = 0; k < 90; k++) {
    await p2.waitForTimeout(1000);
    const btn = p2.locator('dialog[open] button.is-primary');
    if (await btn.count()) { await btn.first().click(); continue; }
    if (await p2.evaluate(() => window.partcraft.regen?.mesh?.indices?.length > 0)) break;
  }
  const back = await p2.evaluate(() => { const r = window.partcraft.regen; return { p: Array.from(r.mesh.positions), i: Array.from(r.mesh.indices), box: r.stats.bbox }; });
  const bm = mass(back.p, back.i), size = back.box.max.map((v, k) => v - back.box.min[k]);
  ok(near(size, [20, 40, 10]) && Math.abs(bm.v / orig.v - 1) < 0.001 && near(bm.c, om.c), 'PartCraft opens the Y-up file: the same box, volume and centre of mass (the hole at the same end): ' + size.map((v) => v.toFixed(2)) + ' ' + bm.c.map((v) => v.toFixed(2)));
  await p2.screenshot({ path: path.join(OUT, '02-partcraft-reopened.png') });
  await p2.close();
  step = 'assembly';
  const asm = A.newAssembly('Two');
  const a1 = A.insertPart(asm, br);
  A.insertPart(asm, null, { pid: a1.part, place: Vx.translation([100, 0, 0]) });
  const pa = await newPage('/lab/partcraft?space=paper');
  await pa.waitForFunction(() => !!window.partcraft, null, { timeout: 90000 });
  await pa.evaluate((t) => window.partcraft.openText(t, 'Two.partcraft-asm.json'), A.toJSON(asm));
  await pa.waitForTimeout(4000);
  const as = await save(pa, null, 'asm.usdz');
  ok(as.shown === 'y' && as.up === 'Y' && near(as.size, [120, 40, 10]) && Math.abs(as.v / (2 * orig.v) - 1) < 0.001, 'an assembly: Y up, two brackets 100 mm apart: ' + as.size);
  await pa.close();
  await pc.close();

  console.log('\n== ModelCraft');
  step = 'open in modelcraft';
  const mc = await newPage('/lab/modelcraft?space=paper');
  await mc.waitForFunction(() => !!window.modelcraft, null, { timeout: 90000 });
  await mc.setInputFiles('[data-file-open]', y.f);
  await mc.waitForFunction(() => window.modelcraft.model.defs.size > 1, null, { timeout: 60000 });
  const seen = await mc.evaluate(() => {
    const m = window.modelcraft.model, p = [], ix = [];
    for (const d of m.defs.values()) if (d.mesh) { const a = d.mesh.toArrays(), base = p.length / 3; p.push(...a.p); let at = 0; for (const c of a.fc) { for (let k = 1; k + 1 < c; k++) ix.push(base + a.fi[at], base + a.fi[at + k], base + a.fi[at + k + 1]); at += c; } }
    return { p: p.map((v) => v * 1000), ix };
  });
  const sm = mass(seen.p, seen.ix);
  // ModelCraft is Z up: (x, y, z) of PartCraft stands at (x, -z, y)
  ok(Math.abs(sm.v / orig.v - 1) < 0.001 && near(sm.c, [om.c[0], -om.c[2], om.c[1]]), 'ModelCraft opens the Y-up file standing Z up, not mirrored: ' + sm.c.map((v) => v.toFixed(2)));
  await mc.close();

  }
  console.log('\n== ModelCraft: paint, and the remembered choice');
  step = 'modelcraft paint';
  const m2 = await newPage('/lab/modelcraft?space=paper');
  await m2.waitForFunction(() => !!window.modelcraft, null, { timeout: 90000 });
  // an L block with one red face, made here so the page only has to open it
  const M = await import(path.join(REPO, 'public_html/assets/apps/modelcraft/dev/model.js'));
  const lm = new M.Model();
  lm.change('L', () => {
    const root = lm.defs.get('root');
    M.addPolygon(root, [[0, 0, 0], [2, 0, 0], [2, 1, 0], [0.8, 1, 0], [0.8, 4, 0], [0, 4, 0]], [0, 0, 1]);
    M.pushPull(root, [...root.faces.keys()][0], 1);
    [...root.faces.values()][2].color = '#ff0000';
    lm.makeGroup(root, [...root.faces.keys()].map((id) => ({ t: 'f', id })), 'group', 'Bracket');
  });
  const lfile = path.join(DL, 'painted.modelcraft');
  fs.writeFileSync(lfile, JSON.stringify(lm.toJSON()));
  await m2.setInputFiles('[data-file-open]', lfile);
  await m2.waitForFunction(() => window.modelcraft.model.defs.size > 1, null, { timeout: 90000 });
  const want = await m2.evaluate(() => JSON.stringify(window.modelcraft.model.toJSON().defs));
  const mcSave = async (key, choose, shot) => {
    await m2.click('.mc-tools [data-act="saveas"]');
    await m2.waitForSelector('dialog.mc-dialog [data-usd-up]');
    const shown = await m2.inputValue('dialog.mc-dialog [data-usd-up]');
    if (choose) await m2.selectOption('dialog.mc-dialog [data-usd-up]', choose);
    if (shot) await m2.screenshot({ path: path.join(OUT, shot) });
    const f = await download(m2, () => m2.click(`dialog.mc-dialog button[data-key="${key}"]`), (choose || 'auto') + '.' + key);
    return { shown, f, ...readFile(f) };
  };
  const u = await mcSave('usdz', null, '03-modelcraft-save-as.png');
  ok(u.shown === 'auto' && u.up === 'Y', 'ModelCraft Save as › .usdz is Y up (choice: as each format expects)', u.up);
  const t = await mcSave('usda', null);
  ok(t.up === 'Z', '.usda stays Z up');
  const m3 = await newPage('/lab/modelcraft?space=paper');
  await m3.waitForFunction(() => !!window.modelcraft, null, { timeout: 90000 });
  await m3.waitForTimeout(3000);
  await m3.setInputFiles('[data-file-open]', u.f);
  let opened = false;
  for (let k = 0; k < 45 && !opened; k++) {
    await m3.waitForTimeout(1000);
    opened = noNext(await m3.evaluate(() => JSON.stringify(window.modelcraft.model.toJSON().defs))) === noNext(want);
    if (!opened && k === 30) console.log('  (after 30 s: ' + await m3.evaluate(() => window.modelcraft.ui.msg.textContent + ' | dialog: ' + (document.querySelector('dialog[open]')?.textContent || '')) + ')');
    if (!opened && k > 5 && await m3.locator('dialog[open] button[data-key="discard"]').count()) await m3.click('dialog[open] button[data-key="discard"]');
  }
  const got = await m3.evaluate(() => JSON.stringify(window.modelcraft.model.toJSON().defs));
  if (noNext(got) !== noNext(want)) console.log('  want ' + want.slice(0, 700) + '\n  got  ' + got.slice(0, 700) + '\n  msg ' + await m3.evaluate(() => window.modelcraft.ui.msg.textContent));
  ok(noNext(got) === noNext(want) && got.includes('#ff0000'), 'the Y-up .usdz opens as the same model, the painted face with it');
  await m3.screenshot({ path: path.join(OUT, '04-modelcraft-reopened.png') });
  await m3.close();
  const forcedZ = await mcSave('usdz', 'z');
  ok(forcedZ.up === 'Z', 'Z up chosen: the .usdz is Z up');
  const kept = await mcSave('usdc', null);
  ok(kept.shown === 'z' && kept.up === 'Z', 'the choice is remembered', kept.shown);
  await m2.evaluate(() => localStorage.removeItem('modelcraft.usdUp'));
  await m2.close();
} catch (e) {
  fail++;
  console.log('  FAIL at ' + step + ': ' + String(e.stack || e).slice(0, 600));
} finally {
  await browser.close();
}
const real = problems.filter((p) => !/status of (429|404)/.test(p));   // the server's rate limit and the optional /lab/host.json; their URLs are printed above
ok(!real.length, 'no console errors' + (real.length ? ': ' + real.slice(0, 4).join(' | ') : ''));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
