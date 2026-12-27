/* SPDX-License-Identifier: Apache-2.0 */
/**
 * component-scad-mc.js — a component made from a .scad script (MW.1101): the values at the top of the script are fields in Entity
 * info, and a change runs the script again. The record kept on the definition is `def.made` with add-on '' and kind 'scad'
 * (component-made.js: the script text, the files given with it, the values); the shape is the definition's own faces, so an older
 * ModelCraft still opens the file and shows it. All copies of the component share one definition, so they change together.
 *
 *   importScad({ model, host, file, companions, name, bytesOf, print, ctx }) → { def: null, report } | null (null: import it the usual way)
 *   rebuildScad(model, defId, { src?, values? }, label) → true | false (the reason: failureOf)
 *   scadBox(model, d, env) → nodes for Entity info          pickMain(list, first) → the main file of the .scad files given together
 * The script runs with our own interpreter (io/meshfmt/read-scad.js) on the page, bounded by steps and by SCAD_MS; the fields are
 * disabled while it runs. Script and values come from files: cleaned on read (component-made.js), never evaluated as code.
 */
import { addBody } from './addon-bodies-mc.js';
import { fillDef } from './component-kinds-mc.js';
import { setModifiers } from './group-mods.js';
import { isStacked } from './model.js';
import { cleanScad, SCAD_MAX_SRC } from './component-made.js';
import { scadValues } from './io/meshfmt/read-scad.js';
import { ident } from './vec.js';
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { active as commaRule, pointed, says } from './decimal-comma.js';   // MW.1746

export const SCAD_MS = 20000;
const running = new Set();     // "model uid/def id" being rebuilt: its fields are disabled
const failures = new Map();    // key → why the last change could not be built
const drafts = new Map();      // key → the script text in the Edit script box (open while there is one)
const keyOf = (model, id) => model.uid + '/' + id;
export const failureOf = (model, id) => failures.get(keyOf(model, id)) || '';
export const isBusy = (model, id) => running.has(keyOf(model, id));
export const isScad = (made) => !!made && made.kind === 'scad' && made.addon === '' && !!made.scad;

/** Run the script → { bodies, notes } in millimetres, Z up (the reader's own unit); throws the reader's message. */
export async function runScad(scad) {
  const [{ readScad }, { manifold }] = await Promise.all([import('./io/meshfmt/read-scad.js'), import('./solids.js')]);
  await new Promise((r) => typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 0));   // the page paints first
  const S = await readScad(new TextEncoder().encode(scad.src), { manifold: await manifold(), files: scad.files, values: scad.values, ms: SCAD_MS });
  const m = S.meshes[0]; if (!m) throw new Error(tr('app.kind.empty'));
  const bodies = [{ mesh: { positions: Array.from(m.P), indices: Array.from(m.idx) } }];
  return { bodies, notes: Object.keys(S.notes || {}).filter((n) => !/^color\(\) is not applied/.test(n)) };
}

const madeOf = (name, scad) => ({ addon: '', addonName: '', kind: 'scad', label: String(name).slice(0, 60), inputs: {}, specs: [], scad });

/** The files given with a script, by name → text; the script that no other includes is the main one ('' when unclear → `first`). */
export function pickMain(list, first) {
  if (list.length < 2) return list[0]?.name || first;
  const base = (n) => String(n).split(/[\\/]/).pop().toLowerCase();
  const used = new Set();
  for (const f of list) for (const m of String(f.text).matchAll(/\b(?:include|use)\s*<([^>]{1,300})>/g)) used.add(base(m[1].trim()));
  const free = list.filter((f) => !used.has(base(f.name)));
  if (free.length === 1) return free[0].name;
  return list.find((f) => f.name === first)?.name || list[0].name;
}

/** The .scad files of a .zip (stored or deflated) → [{ name, text }] (at most 20, each up to the script cap). */
export async function scadFilesOfZip(bytes) {
  const { inflate } = await import('./io/meshfmt/core.js');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = [];
  let e = -1; for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65600); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) return out;
  let p = dv.getUint32(e + 16, true); const n = Math.min(dv.getUint16(e + 10, true), 2000);
  for (let i = 0; i < n && p + 46 <= bytes.length && dv.getUint32(p, true) === 0x02014b50; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/\.scad$/i.test(name) || /(^|\/)\.\.(\/|$)/.test(name) || usize > SCAD_MAX_SRC || out.length >= 20) continue;
    const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true); const raw = bytes.subarray(ds, ds + csize);
    try { const data = method === 0 ? raw : method === 8 ? await inflate(raw, 'deflate-raw') : null; if (data) out.push({ name: name.split('/').pop(), text: new TextDecoder().decode(data) }); } catch { /* an entry that cannot be read is left out */ }
  }
  return out;
}

/** Import a .scad script as ONE component with fields; null when it is too big for that (the caller imports it the usual way). */
export async function importScad({ model, host, file, companions, name, bytesOf, print, ctx }) {
  const text = async (f) => new TextDecoder().decode(await bytesOf(f));
  const src = await text(file);
  if (src.length > SCAD_MAX_SRC) { print(tr('app.scad.toobig', { file: file.name, kb: Math.round(SCAD_MAX_SRC / 1000) })); return null; }
  const list = [{ name: file.name, text: src }];
  for (const f of companions || []) if (f !== file && f.name !== file.name && /\.scad$/i.test(f.name) && list.length < 20) { const t = await text(f); if (t.length <= SCAD_MAX_SRC) list.push({ name: f.name, text: t }); }
  const mainName = pickMain(list, file.name), main = list.find((f) => f.name === mainName) || list[0];
  const scad = cleanScad({ src: main.text, files: Object.fromEntries(list.filter((f) => f !== main).map((f) => [f.name, f.text])), values: {} });
  if (!scad) return null;
  print(tr('app.scad.building', { name }));
  let built; try { built = await runScad(scad); } catch (e) { throw new Error(String((e && e.message) || e)); }
  const label = main === list[0] ? name : main.name.replace(/\.[^.]+$/, '').slice(0, 80);
  const ctxId = model.context(host.path).def.id; let faces = 0;
  const r = model.change(ctx.t('app.undo.import_scene', { format: 'SCAD' }), (m) => {
    const d = m.newDef('component', m.uniqueName(label)); fillDef(d, built.bodies); d.made = madeOf(label, scad); faces = d.faces.size;
    m.place(m.context(host.path).def, d.id, ident()); return { def: null, report: {} };
  }, [ctxId]);
  const n = scadValues(scad.src).values.length;
  print(tr('app.scad.imported', { file: file.name, faces, n }) + (list.length > 1 ? ' ' + tr('app.scad.main', { main: main.name, n: list.length - 1 }) : '')
    + (built.notes.length ? ' ' + tr('app.scad.notes', { notes: built.notes.slice(0, 3).join('; ') }) : ''));
  return r;
}

/** Run the script with `src` and `values` laid over what the component has: ONE undo step; a failure leaves the shape as it was. */
export async function rebuildScad(model, defId, patch, label) {
  const d = model.def(defId); if (!d || !isScad(d.made)) return false;
  const key = keyOf(model, defId), uid = model.uid, old = d.made.scad;
  const src = typeof patch.src === 'string' ? patch.src : old.src;
  const have = new Set(scadValues(src).values.map((v) => v.key));
  const values = {}; for (const [k, v] of Object.entries({ ...old.values, ...(patch.values || {}) })) if (have.has(k)) values[k] = v;
  const next = cleanScad({ src, files: old.files, values });
  running.add(key);
  try {
    if (!next) throw new Error(tr('app.scad.empty'));
    const built = await runScad(next);
    if (model.uid !== uid || !model.def(defId) || !isScad(model.def(defId).made)) return false;
    model.change(label, (m) => {
      const dd = m.def(defId); fillDef(dd, built.bodies); dd.made = { ...dd.made, scad: next };
      for (const s of m.defs.values()) if (isStacked(s) && s.mods.src === defId) { setModifiers(m, s, s.mods.ops); delete s.boolFresh; }
    });
    failures.delete(key); return true;
  } catch (e) { failures.set(key, String((e && e.message) || e).slice(0, 400)); return false; }
  finally { running.delete(key); }
}

const human = (k) => { const s = String(k).replace(/_+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
const show = (v) => (Array.isArray(v) ? v.join(', ') : String(v));
const parseVec = (txt, n) => { const p = String(txt).split(/[,\s;]+/).filter(Boolean).map(Number); return p.length === n && p.every(Number.isFinite) ? p : null; };

/** The fields (and Edit script) of the component `d` for Entity info. env = { print, afterHistory, scheduleInfo }. */
export function scadBox(model, d, env) {
  const made = d.made, scad = made.scad, key = keyOf(model, d.id), busy = running.has(key);
  const label = tr('app.scad.undo', { name: made.label });
  const box = el('div', { className: 'mc-props mc-kind', dataset: { scadBox: '' } });
  box.append(el('span', { className: 'k' }, tr('app.kind.kind')), el('span', { className: 'v' }, tr('app.scad.kind')));
  const go = async (patch) => {
    env.print(tr('app.scad.building', { name: made.label }));
    const p = rebuildScad(model, d.id, patch, label); env.scheduleInfo();   // the fields turn off while it runs
    const ok = await p;
    env.print(ok ? tr('app.scad.rebuilt', { name: made.label }) : tr('app.scad.failed', { name: made.label, why: failureOf(model, d.id) }));
    if (ok) drafts.delete(key);
    env.afterHistory(); env.scheduleInfo();
    return ok;
  };
  let group = null;
  for (const v of scadValues(scad.src).values) {
    if (v.group && v.group !== group) { group = v.group; box.append(el('span', { className: 'k mc-scad-group', dataset: { scadGroup: v.group } }, v.group), el('span', { className: 'v' })); }
    const id = 'mc-scad-' + v.key, cur = scad.values[v.key] !== undefined && typeof scad.values[v.key] === typeof v.value && (v.type !== 'vector' || scad.values[v.key].length === v.value.length) ? scad.values[v.key] : v.value;
    box.append(el('label', { for: id }, v.type === 'vector' && !v.options ? says(v.label || human(v.key)) : v.label || human(v.key)));
    const dis = busy ? { disabled: true } : {}, set = (x) => go({ values: { [v.key]: x } });
    if (v.options) {
      const f = el('select', { id, className: 'mc-select', dataset: { scadKey: v.key }, ...dis }, ...v.options.map((o) => el('option', { value: String(o.value) }, o.label)));
      f.value = String(cur); f.addEventListener('change', () => set(v.type === 'number' ? Number(f.value) : f.value)); box.append(f);
    } else if (v.type === 'boolean') {
      const f = el('input', { type: 'checkbox', id, checked: !!cur, dataset: { scadKey: v.key }, ...dis });
      f.addEventListener('change', () => set(f.checked)); box.append(el('label', { className: 'mc-check' }, f));
    } else if (v.type === 'number') {
      const num = el('input', { type: 'number', id, className: 'mc-input', value: String(cur), step: v.step !== undefined ? String(v.step) : 'any', dataset: { scadKey: v.key }, ...dis });
      const wrap = el('span', { className: 'mc-scad-num' });
      if (v.min !== undefined && v.max !== undefined) {
        const r = el('input', { type: 'range', min: String(v.min), max: String(v.max), step: v.step !== undefined ? String(v.step) : String((v.max - v.min) / 100 || 1), value: String(cur), 'aria-label': v.label || human(v.key), dataset: { scadRange: v.key }, ...dis });
        r.addEventListener('input', () => { num.value = r.value; }); r.addEventListener('change', () => set(Number(r.value)));
        num.addEventListener('input', () => { if (num.value !== '') r.value = num.value; }); wrap.append(r);
      }
      num.addEventListener('change', () => { const n = Number(num.value); if (num.value.trim() === '' || !Number.isFinite(n)) { env.print(tr('app.kind.bad', { name: v.label || human(v.key) })); num.value = String(cur); return; } set(n); });
      wrap.append(num); box.append(wrap);
    } else {
      const f = el('input', { type: 'text', id, className: 'mc-input', value: show(cur), spellcheck: false, autocomplete: 'off', dataset: { scadKey: v.key }, ...dis });
      f.addEventListener('change', () => {
        if (v.type === 'vector') { const p = parseVec(pointed(f.value, /(\s*;\s*|,\s+|\s+)/), v.value.length); if (!p) { env.print(tr(commaRule() ? 'app.scad.vector.semi' : 'app.scad.vector', { name: v.label || human(v.key), n: v.value.length })); f.value = show(cur); return; } set(p); } else set(f.value);
      });
      box.append(f);
    }
  }
  const nodes = [box];
  const edit = el('button', { type: 'button', className: 'mc-linkbtn', dataset: { scadEdit: '' }, ...(busy ? { disabled: true } : {}) }, tr('app.scad.edit'));
  edit.addEventListener('click', () => { drafts.set(key, drafts.get(key) ?? scad.src); env.scheduleInfo(); });
  if (busy) nodes.push(el('p', { className: 'mc-note', role: 'status', dataset: { scadBusy: '' } }, tr('app.scad.running', { name: made.label })));
  const why = failureOf(model, d.id);
  if (why) nodes.push(el('p', { className: 'mc-note', role: 'alert', dataset: { scadError: '' } }, tr('app.scad.failed', { name: made.label, why })));
  if (drafts.has(key)) {
    const ta = el('textarea', { className: 'mc-input', rows: 12, maxLength: SCAD_MAX_SRC, spellcheck: false, 'aria-label': tr('app.scad.edit'), dataset: { scadText: '' }, ...(busy ? { disabled: true } : {}) }); ta.value = drafts.get(key);
    ta.style.width = '100%'; ta.style.fontFamily = 'monospace'; ta.addEventListener('input', () => drafts.set(key, ta.value));
    const run = el('button', { type: 'button', className: 'btn-line', dataset: { scadRun: '' }, ...(busy ? { disabled: true } : {}) }, tr('app.scad.run'));
    run.addEventListener('click', () => go({ src: ta.value }));
    const cancel = el('button', { type: 'button', className: 'btn-line', dataset: { scadCancel: '' } }, tr('app.btn.cancel'));
    cancel.addEventListener('click', () => { drafts.delete(key); env.scheduleInfo(); });
    nodes.push(el('div', { className: 'mc-scad-edit' }, ta, el('div', { className: 'row' }, run, cancel)));
  } else nodes.push(edit);
  nodes.push(el('p', { className: 'mc-note' }, tr('app.scad.note')));
  return nodes;
}
