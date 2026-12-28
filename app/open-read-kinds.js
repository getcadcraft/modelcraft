/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: file readers put together; their messages come from the readers' own t() calls. */
/**
 * open-read-kinds.js: the reading half of Open and Import for the formats that are not meshes (0.16), DOM-free, so that
 * open-read-worker.js can do it off the page and Stop on the card can end it. Putting what was read into the model stays on the
 * page (import-ui.js). open-read.js runs the same code on the page when no worker can start.
 *   run(kind, bytes, name, { companions: [{ name, bytes }] }) → plain data
 */
const text = (bytes) => new Blob([bytes]).text();
const companion = (list) => { const by = new Map((list || []).map((f) => [String(f.name).toLowerCase(), f.bytes])); return (u) => by.get(String(u).split(/[\\/]/).pop().toLowerCase()) || null; };
const coded = (code, vars) => Object.assign(new Error(code), { code, vars });

export const KINDS = {
  async step(bytes) { return { read: (await import('./io/step-import.js')).readStepFile(bytes) }; },
  async '3dm'(bytes) { return { scene: (await import('./io/3dm-import.js')).read3dmFile(bytes) }; },
  async dxf(bytes) { return { plan: (await import('./io.js')).parseDXF(await text(bytes)) }; },
  async dwg(bytes) {
    const [{ t }, { dwgVersion }] = await Promise.all([import('./i18n.js'), import('./dwg-reader.js')]);
    if (!/^AC\d{4}$/.test(new TextDecoder().decode(bytes.subarray(0, 6)))) throw new Error(t('m3d.dwg.this_is_not_a_dwg_drawing'));
    const m = (await import('./dwg/read.js')).readDwg(bytes);   // never throws on a damaged file: report.notes says why
    if (!m.blocks.length) throw new Error(t('m3d.dwg.unreadable', { why: m.report.notes[0] || t('m3d.dwg.unknown_reason'), version: dwgVersion(bytes) || t('m3d.dwg.unknown') }));
    return { dwg: m };
  },
  async dae(bytes) {
    const { parseDAE } = await import('./io.js');
    return { doc: parseDAE(await text(bytes)) };
  },
  async skp(bytes) { return { skp: await (await import('./skp/read.js')).readSkp(bytes) }; },
  async scene(bytes, name) { return { scene: await (await import('./io/meshfmt-import.js')).readScene(name, bytes) }; },
  async abc(bytes) { return { abc: (await import('./io/abc.js')).readAbc(bytes) }; },
  async fbx(bytes, name, { companions }) {
    const [{ parseFbx }, { readFbxScene }] = await Promise.all([import('./io/fbx-parse.js'), import('./io/fbx-import.js')]);
    const find = companion(companions);
    return { scene: await readFbxScene(parseFbx(bytes), { resolve: async (u) => find(u) }) };
  },
  async unity(bytes) {
    const { unpackUnity } = await import('./io/meshfmt/read-unity.js');
    const pkg = await unpackUnity(bytes);
    const fbx = pkg.models.filter((a) => /\.fbx$/i.test(a.path)).slice(0, 40);
    const [{ parseFbx }, { readFbxScene }] = await Promise.all([import('./io/fbx-parse.js'), import('./io/fbx-import.js')]);
    const got = [];
    for (const a of fbx) { try { got.push([{ path: a.path }, await readFbxScene(parseFbx(a.bytes), { resolve: async () => null })]); } catch { /* a model that cannot be read is left out */ } }
    return { got, models: pkg.models.length, assets: pkg.assets.length };
  },
  async nas(bytes) { return { mesh: (await import('./nastran/index.js')).readBdf(bytes) }; },
  async usd(bytes, name, { companions }) {
    const { readUsdScene } = await import('./usd-modelcraft.js');
    const find = companion(companions);
    return { scene: readUsdScene(bytes, { name, read: (n) => find(n) }) };
  },
  /** Our own USD or someone else's, opened as a model (File > Open). */
  async usdOpen(bytes, name) { const r = (await import('./usd-modelcraft.js')).openUsd(bytes, { name }); return { file: r.file, report: r.report }; },
  async sc(bytes) {
    const SC = await import('./io/sc-import.js');
    try { return { design: await SC.readScFile(bytes) }; } catch (err) { throw err && err.code ? coded(err.code, err.vars) : err; }
  },
  /** A .modelcraft file (or its .json): parsed here; the worker hands it over in pieces (open-read-worker.js). */
  async model(bytes) { return { json: await (await import('./textin.js')).readJsonFile(new Blob([bytes])) }; },
};

export function run(kind, bytes, name, data = {}) { return KINDS[kind](bytes, name, data); }
