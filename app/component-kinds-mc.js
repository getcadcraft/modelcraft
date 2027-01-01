/* SPDX-License-Identifier: Apache-2.0 */
/**
 * component-kinds-mc.js — ModelCraft's component kinds from add-ons (MW.593): `api.components.addKind`, the Place tool of each
 * kind, the rebuild of a component from its inputs and the inputs in Entity info. Manifest permission "components".
 *
 *   api.components.addKind({ id, name, icon?, inputs: [{ key, label, type, default, min?, max?, integer?, options? }],
 *                            module: './build.js', fn: 'build' }) → a function that takes the kind away
 *
 * The add-on's module exports fn(inputs, ctx) → a body or an array of bodies, in millimetres, Z up:
 *   { positions: [x, y, z …], indices: [a, b, c …], color? } · { mesh: {positions, indices}, color? } · { box: [x0,y0,z0,x1,y1,z1] } · { prism: {pts, z0, z1} }
 * It runs in a worker of its own (the sealed run of api.jobs, addons.js jobsHost), never on the page, and is stopped after BUILD_MS.
 *
 * The record kept on the definition is component-made.js (`def.made`); the shape is the definition's own faces, so a file opened
 * without the add-on still shows and exports it. All copies of a component share one definition, so they rebuild together.
 */
import { numberTyped, countTyped, thousandsWords } from './typed-number.js';
import { jobsHost } from './addons.js';
import { addBody } from './addon-bodies-mc.js';
import { setModifiers } from './group-mods.js';
import { isStacked, mergeCoplanar, edgeChain, chainThrough } from './model.js';
import { INPUT_TYPES, MAX_INPUTS, KEY_RE, KIND_RE, cleanSpec, cleanValue } from './component-made.js';
import { Tool, registerTool } from './tools.js';
import { translation, apply, invert } from './vec.js';
import { formatLength, parseLength } from './units.js';
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';

export const PERMISSION = 'components';
export const BUILD_MS = 5000;
const MM = 1000;

const kinds = new Map();      // "addon/kind" → { addon, addonName, id, name, icon, specs, defaults, run(inputs) }
const failures = new Map();   // "model uid/def id" → why the last change could not be built
const turns = new Map();      // def key → the newest rebuild asked for
let env = null;               // the page's end: { model, host, tools, setTool, print, scheduleInfo, afterHistory }

/** The page gives its end once (modelcraft.js). */
export function mountKinds(e) { env = e; }
export const kindOf = (made) => (made ? kinds.get(made.addon + '/' + made.kind) || null : null);

// ------------------------------------------------------------------ the add-on's side

// i18n-ignore: developer errors for add-on authors
const bad = (why) => { throw new Error('components.addKind: ' + why); };

/** Check a kind as the add-on gave it → the record kept (without run). */
export function cleanKind(def) {
  if (!def || typeof def !== 'object') bad('a kind');   // i18n-ignore: developer error for add-on authors
  if (!KIND_RE.test(String(def.id))) bad('id (lower case letters, digits, hyphens)');   // i18n-ignore: developer error for add-on authors
  if (typeof def.name !== 'string' || !def.name.trim()) bad('name');   // i18n-ignore: developer error for add-on authors
  if (typeof def.build === 'function' || typeof def.module !== 'string') bad('module: the path of a module of the add-on that exports build(inputs, ctx)');   // i18n-ignore: developer error for add-on authors
  const list = def.inputs === undefined ? [] : def.inputs;
  if (!Array.isArray(list) || list.length > MAX_INPUTS) bad('inputs');   // i18n-ignore: developer error for add-on authors
  const specs = [], defaults = {}, seen = new Set();
  for (const raw of list) {
    if (!raw || !KEY_RE.test(String(raw.key)) || seen.has(raw.key)) bad('input key ' + (raw && raw.key));   // i18n-ignore: developer error for add-on authors
    if (!INPUT_TYPES.includes(raw.type)) bad('input type ' + raw.type);   // i18n-ignore: developer error for add-on authors
    const s = cleanSpec(raw);
    if (!s) bad('input ' + raw.key);   // i18n-ignore: developer error for add-on authors
    const free = s.type === 'curve' || s.type === 'face';
    const v = cleanValue(s.type, raw.default === undefined && free ? null : raw.default);
    if (v === undefined || problemOf(s, v)) bad('default of ' + raw.key);   // i18n-ignore: developer error for add-on authors
    seen.add(s.key); specs.push(s); defaults[s.key] = v;
  }
  return { id: String(def.id), name: def.name.trim().slice(0, 60), icon: typeof def.icon === 'string' ? def.icon : 'bricks', specs, defaults, module: def.module, fn: def.fn === undefined ? 'build' : String(def.fn) };
}

/** Why a value does not fit its input ('' = it does): 'min' | 'max' | 'option'. */
export function problemOf(s, v) {
  if (typeof v === 'number') {
    if (s.min !== undefined && v < s.min) return 'min';
    if (s.max !== undefined && v > s.max) return 'max';
  }
  if (s.type === 'choice' && !s.options.some((o) => o.value === v)) return 'option';
  return '';
}

/** The sealed run: the add-on's module in a worker, stopped after `ms`. */
export function runnerFor(urlFor, module, fn, { workerUrl = null, makeWorker = null, ms = BUILD_MS } = {}) {
  const jobs = jobsHost(urlFor, { workerUrl, makeWorker });
  return async (inputs) => {
    const stop = new AbortController();
    let slow = false;
    const timer = setTimeout(() => { slow = true; stop.abort(); }, ms);
    try {
      return await jobs.run(module, fn, structuredClone(inputs), { signal: stop.signal });
    } catch (e) {
      if (slow) throw new Error(tr('app.kind.slow', { n: Math.round(ms / 1000) }));
      throw e;
    } finally { clearTimeout(timer); }
  };
}

/** What api.components is for one add-on. `base` = the loader's base API (url, ui, onDeactivate, log). */
export function makeComponentsApi(base, addon, ui, opts = {}) {
  let group = null;
  const mine = () => [...kinds.values()].filter((k) => k.addon === addon.id);
  const toolbar = () => {
    if (group) group.remove();
    group = null;
    const list = mine();
    if (!list.length || !ui || typeof document === 'undefined') return;
    group = ui.toolbarGroup({ id: 'kinds', label: addon.manifest.name, tools: list.map((k) => ({ id: k.id, label: k.name, title: tr('app.kind.place', { name: k.name }), icon: k.icon, draw: false, run: () => placeKind(k.addon + '/' + k.id) })) });
  };
  const redraw = () => { env?.scheduleInfo(); };
  base.onDeactivate(() => {
    for (const k of mine()) kinds.delete(addon.id + '/' + k.id);
    toolbar(); redraw();
  });
  return {
    addKind(def) {
      const k = cleanKind(def);
      const run = runnerFor((p) => base.url(p), k.module, k.fn, opts);
      const key = addon.id + '/' + k.id;
      kinds.set(key, { ...k, addon: addon.id, addonName: addon.manifest.name, run });
      toolbar(); redraw();
      return () => { if (kinds.delete(key)) { toolbar(); redraw(); } };
    },
  };
}

// ------------------------------------------------------------------ the shape

/** What build() returned → bodies addBody reads; throws when there is no shape. */
export function bodiesOf(r) {
  const list = Array.isArray(r) ? r : r && Array.isArray(r.meshes) ? r.meshes : [r];
  const out = list.slice(0, 2000).filter((b) => b && typeof b === 'object').map((b) => {
    const m = b.positions ? b : b.mesh;
    if (!m) return b;
    return { color: b.color, mesh: { positions: Array.from(m.positions || []), indices: Array.from(m.indices || []) } };
  });
  if (!out.length) throw new Error(tr('app.kind.empty'));
  return out;
}

/** Replace the definition's own geometry with the bodies (inside model.change: a throw leaves the old shape). */
export function fillDef(def, bodies) {
  for (const k of ['verts', 'edges', 'faces', 'insts', 'splines']) def[k].clear();
  def._ek = null;
  let tris = 0;
  for (const b of bodies) {
    const had = new Set(def.faces.keys());
    tris += addBody(def, b);
    if (tris > 60000) throw new Error(tr('app.kind.big'));
    // a body without a colour of its own takes the component's paint
    if (!/^#[0-9a-f]{6}$/i.test(String(b.color))) for (const [id, f] of def.faces) if (!had.has(id)) delete f.color;
  }
  if (!def.faces.size) throw new Error(tr('app.kind.empty'));
  mergeCoplanar(def, [...def.edges.keys()]);
}

const madeOf = (k, inputs) => ({ addon: k.addon, addonName: k.addonName, kind: k.id, label: k.name, inputs: structuredClone(inputs), specs: structuredClone(k.specs) });

/** A new component of kind `k` with these inputs, as one undo step → its definition id. */
export function newKindDef(model, k, inputs, bodies, label) {
  return model.change(label, (m) => {
    const d = m.newDef('component', m.uniqueName(k.name));
    fillDef(d, bodies);
    d.made = madeOf(k, inputs);
    return d.id;
  });
}

/** Give a built component new inputs and the shape build() made for them: one undo step, modifier stacks on it follow. */
export function applyBuild(model, defId, k, inputs, bodies, label) {
  model.change(label, (m) => {
    const d = m.def(defId);
    fillDef(d, bodies);
    d.made = madeOf(k, inputs);
    for (const s of m.defs.values()) if (isStacked(s) && s.mods.src === defId) { setModifiers(m, s, s.mods.ops); delete s.boolFresh; }
  });
}

/** Build with `patch` laid over the component's inputs, then change it. → true, or false with the reason kept for Entity info. */
export async function rebuild(model, defId, patch, label) {
  const d = model.def(defId), k = kindOf(d?.made);
  if (!k) return false;
  const key = model.uid + '/' + defId, turn = (turns.get(key)?.turn || 0) + 1;
  const inputs = { ...k.defaults };
  for (const s of k.specs) { const v = keptValue(s, d.made); if (v !== undefined && !problemOf(s, v)) inputs[s.key] = v; }
  Object.assign(inputs, turns.get(key)?.patch, patch);   // a change typed while the last one is still building keeps it
  turns.set(key, { turn, patch: { ...turns.get(key)?.patch, ...patch } });
  const uid = model.uid;
  try {
    const bodies = bodiesOf(await k.run(inputs));
    if (turns.get(key)?.turn !== turn) return false;
    turns.delete(key);
    if (model.uid !== uid || !model.def(defId)?.made) return false;   // another file, or the component is gone
    applyBuild(model, defId, k, inputs, bodies, label);
    failures.delete(key);
    return true;
  } catch (e) {
    if (turns.get(key)?.turn !== turn) return false;
    turns.delete(key);
    failures.set(key, String((e && e.message) || e).slice(0, 300));
    return false;
  }
}
// a kept value that still fits the input (a newer add-on may have changed its type)
const keptValue = (s, made) => cleanValue(s.type, made.inputs[s.key]);
export const failureOf = (model, defId) => failures.get(model.uid + '/' + defId) || '';

// ------------------------------------------------------------------ placing

/** The points (metres, open context) a face or a chain of edges has. */
function faceAt(def, fid) { const f = def.faces.get(fid); return f ? { pts: f.loops[0].map((v) => def.verts.get(v)), closed: true } : null; }
function curveAt(def, eids) {
  if (!eids.length) return null;
  try { const c = edgeChain(def, eids.length === 1 ? chainThrough(def, eids[0]) : eids); return { pts: c.verts.map((v) => def.verts.get(v)), closed: c.closed }; } catch { return null; }
}
const inMm = (got, o) => ({ pts: got.pts.map((p) => [0, 1, 2].map((i) => (p[i] - o[i]) * MM)), closed: got.closed });

/** The Place tool of a kind: build with the usual values, then the component is carried to where it goes. */
export async function placeKind(key) {
  const k = kinds.get(key);
  if (!k || !env) return;
  const { model, host, print, setTool, afterHistory } = env;
  const ctx = model.context(host.path).def, inputs = structuredClone(k.defaults);
  // a curve or face input takes what is selected, and the component then stands where that is
  let origin = null;
  for (const s of k.specs) {
    if (s.type !== 'curve' && s.type !== 'face') continue;
    const got = s.type === 'face' ? faceAt(ctx, host.sel.find((x) => x.t === 'f')?.id) : curveAt(ctx, host.sel.filter((x) => x.t === 'e').map((x) => x.id));
    if (!got) continue;
    origin ||= got.pts[0].slice();
    inputs[s.key] = inMm(got, origin);
  }
  print(tr('app.kind.building', { name: k.name }));
  let bodies;
  try { bodies = bodiesOf(await k.run(inputs)); } catch (e) { print(tr('app.kind.failed', { name: k.name, why: String((e && e.message) || e) })); return; }
  const wasDirty = model.dirty;
  let defId;
  try { defId = newKindDef(model, k, inputs, bodies, tr('app.kind.undo.place', { name: k.name })); } catch (e) { print(tr('app.kind.failed', { name: k.name, why: e.message })); return; }
  const step = model.lastStep();
  if (origin) {
    let iid;
    model.change(tr('app.kind.undo.place', { name: k.name }), (m) => { iid = m.place(m.context(host.path).def, defId, translation(origin)); }, [model.context(host.path).def.id]);
    host.setSel([{ t: 'i', id: iid }]);
    afterHistory();
    return;
  }
  afterHistory();
  const hint = () => tr('app.kind.where', { name: k.name });
  setTool('place', { defId, hint, discard: () => { if (!model.instanceCounts().get(defId) && model.discardStep(step, wasDirty)) afterHistory(); } });
  print(hint());
}

// ------------------------------------------------------------------ picking a curve or a face for an input

class KindPickTool extends Tool {
  constructor(T, name, arg) { super(T, name); this.arg = arg || {}; }
  get hint() { return this.arg.prompt || ''; }
  move(ev) { const s = this.T.pickAt(ev); this.h.overlay(s && (s.t === 'f' || s.t === 'e') ? { hover: s } : null); }
  up(ev) {
    if (ev.dragged) return;
    const s = this.T.pickAt(ev);
    if (!s || s.t !== (this.arg.type === 'face' ? 'f' : 'e')) return;
    const def = this.T.ctx().def;
    const got = s.t === 'f' ? faceAt(def, s.id) : curveAt(def, [s.id]);
    this.T.set('select');
    if (got) this.arg.done(got);
  }
  key(k) { if (k !== 'Enter') return false; this.T.set('select'); return true; }
  escapeStep() { this.T.set('select'); return true; }
}
registerTool('kindpick', KindPickTool);

// ------------------------------------------------------------------ Entity info

const unit = (model) => model.units;

/**
 * The inputs of the component `d` (def.made), selected as placement `inst` of the open context. With the add-on on: fields that
 * rebuild it. Without: the values, and which add-on changes them.
 */
export function inputsBox(model, host, d, inst) {
  const made = d.made, k = kindOf(made);
  const box = el('div', { className: 'mc-props mc-kind', dataset: { kindBox: made.kind } });
  box.append(el('span', { className: 'k' }, tr('app.kind.kind')), el('span', { className: 'v' }, made.label));
  const specs = k ? k.specs : made.specs;
  const label = tr('app.kind.undo.change', { name: made.label });
  const set = async (key, v) => {
    env?.print(tr('app.kind.building', { name: made.label }));
    const ok = await rebuild(model, d.id, { [key]: v }, label);
    env?.print(ok ? '' : tr('app.kind.failed', { name: made.label, why: failureOf(model, d.id) }));
    env?.afterHistory();
  };
  for (const s of specs) {
    const id = 'mc-kind-' + s.key, v = keptValue(s, made) ?? k?.defaults[s.key];
    const shown = v === undefined || v === null ? tr('app.kind.none') : s.type === 'length' ? formatLength(v / MM, unit(model)) : s.type === 'angle' ? +v.toPrecision(12) + '°' : s.type === 'number' ? String(+v.toPrecision(12))
      : s.type === 'bool' ? tr(v ? 'app.yes' : 'app.no') : s.type === 'choice' ? s.options.find((o) => o.value === v)?.label || v : tr('app.kind.points', { n: v.pts.length });
    if (!k) { box.append(el('span', { className: 'k' }, s.label), el('span', { className: 'v', dataset: { kindValue: s.key } }, shown)); continue; }
    box.append(el('label', { for: id }, s.label));
    if (s.type === 'choice') {
      const f = el('select', { id, className: 'mc-select' }, ...s.options.map((o) => el('option', { value: o.value }, o.label)));
      f.value = v;
      f.addEventListener('change', () => set(s.key, f.value));
      box.append(f);
    } else if (s.type === 'bool') {
      const f = el('input', { type: 'checkbox', id, checked: !!v });
      f.addEventListener('change', () => set(s.key, f.checked));
      box.append(el('label', { className: 'mc-check' }, f));
    } else if (s.type === 'curve' || s.type === 'face') {
      const b = el('button', { type: 'button', id, className: 'mc-linkbtn', title: tr('app.kind.pick.' + s.type) }, shown + ' · ' + tr('app.kind.pick'));
      b.addEventListener('click', () => env?.setTool('kindpick', {
        type: s.type, prompt: tr('app.kind.pick.' + s.type),
        done: (got) => {
          const inv = invert(inst.m);   // the picked points, in the component's own axes
          if (inv) set(s.key, inMm({ pts: got.pts.map((p) => apply(inv, p)), closed: got.closed }, [0, 0, 0]));
        },
      }));
      box.append(b);
    } else {
      const f = el('input', { type: 'text', id, className: 'mc-input', value: shown, spellcheck: false, autocomplete: 'off', dataset: { mcNames: '', comma: '' } });
      f.addEventListener('change', () => {
        const raw = f.value.trim().replace(/°$/, '');
        let n = s.type === 'length' ? parseLength(f.value, unit(model)) : raw === '' ? null : s.integer ? countTyped(raw) : numberTyped(raw);
        if (n === null || !Number.isFinite(n)) { env?.print((s.type !== 'length' && thousandsWords(raw)) || tr('app.kind.bad', { name: s.label })); f.value = shown; return; }
        if (s.type === 'length') n = Number((n * MM).toPrecision(15));
        if (s.integer) n = Math.round(n);
        const why = problemOf(s, n);
        if (why) {
          const lim = why === 'min' ? s.min : s.max;
          env?.print(tr('app.kind.' + why, { name: s.label, v: s.type === 'length' ? formatLength(lim / MM, unit(model)) : String(lim) }));
          f.value = shown; return;
        }
        set(s.key, n);
      });
      box.append(f);
    }
  }
  const nodes = [box];
  const why = k && failureOf(model, d.id);
  if (why) nodes.push(el('p', { className: 'mc-note', role: 'alert', dataset: { kindError: '' } }, tr('app.kind.failed', { name: made.label, why })));
  if (!k) nodes.push(el('p', { className: 'mc-note', dataset: { kindMissing: '' } }, tr('app.kind.missing', { addon: made.addonName })));
  else nodes.push(el('p', { className: 'mc-note' }, tr('app.kind.note')));
  return nodes;
}
