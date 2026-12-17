/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-mount.js — ModelCraft attaches the shell's seven modules (0.8 round 3, model_PART_3; docs/apps/shell-modules.md § Mounting): calc
 * sheets (EG.18), design reasons (EG.34), running totals (EG.30), lessons (EG.23), Suggest (AC.12), the activity log (AC.13) and the Ask
 * box (AC.8). The block in mountShellModules is the doc's, unchanged; modelHost() is what ModelCraft hands over as `host`.
 *
 *   mountModelShell(mc) — mc = { model, control, selection() → host.sel, setSel(sel), describe(s) → label, name(), path(), changed(),
 *                                onSelection(fn) → off, guideFacts() → { face, solid, group, print }, onFile(fn): the page tells of open / new }
 *     → { host, opened(), save(file) (adds `calcs` / `reasons` to the file object), load(file), tool(name) }
 * Calc sheets and reasons are kept in the .modelcraft file under `calcs` and `reasons` (optional keys, no new file version), outside the
 * model's undo like `info` and `format`: a sheet or a reason is never taken back by Ctrl+Z on the geometry. The edits they drive go
 * through model.change (one undo step). ModelCraft has no named parameters, no cost, carbon, weight or time it can stand behind yet:
 * `params` and `totals` are not handed over (the modules say so in their panels).
 */
import * as UNITS from './unit-table.js';
import { assistantPrefs, ASSIST_KEY, getHost } from './host.js';
import { faceTris } from './model.js';
import { t as tr } from './i18n.js';
import { modelLessons, LESSON_POINTS } from './lessons-data.js';   // 0.14 MW.223: the lessons and the questions their steps ask
import { modelShowMe } from './lessons-show.js';   // MW.780: "Show me" on the running step
import { screenTour } from './screen-tour-stops.js';   // MW.874: the stops of the Tour of the screen
import { mountShellModules as mountCore } from './shell-mount-core.js';   // the doc's block, shared (0.11 PERF.74)

/** The doc's block, now the shared shell-mount-core.js (0.11 PERF.74), with this app's words for "a file was opened". */
export function mountShellModules(host) { return mountCore(host, { opened: () => tr('shellmount.file.opened') }); }

const KIND = { i: 'group', f: 'face', e: 'edge', d: 'dimension', s: 'section', g: 'guide' };

/** DI.1: what ModelCraft counts. The model is in metres. Triangles are counted from the shown geometry once per change, only while there is some. */
function docInfoOf(mc) {
  const model = mc.model;
  let memo = { v: -1, n: 0 };
  return {
    read: () => {
      let groups = 0;
      for (const d of model.defs.values()) groups += d.insts.size;
      if (memo.v !== model.version) {
        let n = 0;
        model.walk((def) => { if (def.mesh) { n += (def.shown?.triangulate?.().tri.length || 0) / 3; return; } for (const f of def.faces.values()) n += faceTris(def, f).length; });
        memo = { v: model.version, n: Math.floor(n) };
      }
      const bb = model.bbox(), counts = { groups };
      if (memo.n) counts.triangles = memo.n;
      return { units: 'm', path: mc.path() || mc.name(), extents: bb ? { min: bb.min, max: bb.max } : null, counts };
    },
  };
}

/** What ModelCraft hands over (the doc's table, § 3). */
export function modelHost(mc, keep) {
  const model = mc.model;
  const ASSIST = () => assistantPrefs(getHost({ app: 'modelcraft' }));
  let packText = '';   // ModelCraft's skill pack (AC.5) once there is one: the Ask box sends it with each question
  import('../../../js/skill-packs.js').then((m) => { packText = (m.PACKS || []).filter((x) => x.app === 'modelcraft').map((x) => x.skill).join('\n\n'); }, () => {});
  const one = (s) => ({ kind: KIND[s.t] || 'item', id: s.t + ':' + s.id, label: String(mc.describe(s) || '').replace(/\.$/, '').slice(0, 80) });
  const host = {
    control: mc.control,
    units: UNITS,
    step: (label, fn) => { const r = model.change(label, () => fn()); mc.changed(); return r; },
    file: { set: (key, json) => keep(key, json) },
    docinfo: docInfoOf(mc),
    selection: () => { const s = mc.selection()[0]; return s ? one(s) : null; },
    onSelection: (fn) => mc.onSelection(fn),
    selectedIds: () => mc.selection().map((s) => one(s).id),   // 0.14 MW.589
    select: (el) => {
      const m = el && typeof el.id === 'string' && /^([ifedsg]):(.+)$/.exec(el.id);
      if (m) mc.setSel([{ t: m[1], id: /^\d+$/.test(m[2]) ? +m[2] : m[2] }]);
    },
    ...modelLessons(tr, mc),
    rev: () => model.version,
    document: () => ({ docId: mc.name(), path: mc.path() || '', name: mc.name(), fresh: !!mc.untitled?.() }),   // fresh: never saved, nothing is kept for it (MW.1006)
    dirty: () => !!mc.model.dirty,   // 2026-11-09: the tab title's unsaved mark (assets/js/app-doc-title.js)
    perms: {
      get: () => ASSIST(),
      set: (rec) => { try { localStorage.setItem(ASSIST_KEY + 'modelcraft', JSON.stringify(rec)); } catch { /* private mode */ } },
    },
    undoTo: (i) => { let n = 0; while (model.undoStack.length > i && model.canUndo() && n++ < 200) model.undo(); mc.changed(); },
    version: () => String(model.version),
    askContext: () => { const all = mc.selection(); return { file: mc.name(), selection: all.length ? all.slice(0, 20).map(one) : null, ...(all.length > 20 ? { selectionMore: all.length - 20 } : {}) }; },   // 0.14 MW.214: up to 20, not the first only
    skillPack: () => packText,
  };
  return host;
}

/**
 * MW.223: "the next button pointed out". The shell's Hint button (mentor mode) shows the words; here the button for the current step
 * pulses for three seconds (the .cc-lesson-point look in the app's css). A step done by clicking in the view has no button; a button that
 * is not on screen in this layout (a folded group) is not pointed at, the words still say where it is. Returns the element or null.
 */
export function pointAtStep(doc = document) {
  const cur = window.ccLessons && ccLessons.state().current;
  const sels = cur && LESSON_POINTS[cur.lesson + '/' + cur.step];
  if (!sels) return null;
  for (const s of sels) {
    let el = doc.querySelector(s);
    const dt = el && el.closest('details:not([open])');
    if (dt) el = dt.querySelector(':scope > summary');   // inside a closed menu: point at the menu
    if (!el || el.disabled || !(el.offsetWidth || el.offsetHeight)) continue;
    doc.querySelectorAll('.cc-lesson-point').forEach((x) => x.classList.remove('cc-lesson-point'));
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    el.classList.add('cc-lesson-point');
    setTimeout(() => el.classList.remove('cc-lesson-point'), 3000);
    return el;
  }
  return null;
}
let pointerOn = false;
/** Once per page: pressing the shell's Hint button points at the step's button (the engine runs its own handler first; this listens after it). */
function lessonPointer() {
  if (pointerOn) return;
  pointerOn = true;
  const show = () => window.ccLessons?.setShowMe?.(modelShowMe(tr));   // MW.780
  if (window.ccLessons) show(); else document.addEventListener('cc-lessons-ready', show, { once: true });
  const tour = () => window.ccScreenTour?.set(screenTour(tr));   // MW.874: Help and the start card get "Tour of the screen"
  if (window.ccScreenTour) tour(); else document.addEventListener('cc-lessons-ready', tour, { once: true });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-k="hint"]')) pointAtStep(); });
}

/** Mounts everything; the page calls opened() after a file opens or New, save(file) / load(file) in its two file places, tool(name) on a command. */
export function mountModelShell(mc) {
  const kept = { calcs: null, reasons: null, docinfo: null };
  const keep = (key, json) => { if (!(key in kept)) return; kept[key] = json || null; mc.model.dirty = true; mc.changed(); };
  const host = modelHost(mc, keep);
  mountShellModules(host);
  const reload = () => {
    if (window.ccCalc) ccCalc.load(kept.calcs);
    if (window.ccReasons) ccReasons.load(kept.reasons);
    if (window.ccDocInfo) ccDocInfo.load(kept.docinfo);
  };
  document.addEventListener('cc-calc-ready', reload, { once: true });
  document.addEventListener('cc-reasons-ready', reload, { once: true });
  document.addEventListener('cc-docinfo-ready', reload, { once: true });
  // MW.223: look again until no step ticks, so what is already there shows ticked at once. Not during a tool's preview: a Push/pull still
  // under the pointer is not done yet.
  const look = () => { if (window.ccLessons && !mc.model.previewing) for (let i = 0; i < 8 && ccLessons.emit('model', {}); i++); };
  lessonPointer();
  return {
    host,
    /** A file was read: its sheets and reasons (untrusted: the modules clean them). */
    load(file) { kept.calcs = file && typeof file.calcs === 'object' ? file.calcs : null; kept.reasons = file && typeof file.reasons === 'object' ? file.reasons : null; kept.docinfo = file && file.docinfo && typeof file.docinfo === 'object' ? file.docinfo : null; reload(); },
    /** A new file or another one opened: Suggest drops what it had pending, lessons look again. */
    opened() { if (host.fileOpened) host.fileOpened(tr('mc.shell.opened')); look(); },
    /** The page writes the file object: the sheets and reasons go in (null = the key is not written, so an old file stays as it was). */
    save(file, { stamp = false } = {}) {
      const c = window.ccCalc ? ccCalc.save() : kept.calcs, r = window.ccReasons ? ccReasons.save() : kept.reasons;
      if (c) file.calcs = c;
      if (r) file.reasons = r;
      // DI.1: the drawing details, with this save's time when it is a Save (stamp); the autosave and other reads of the file take
      // them as they are, so the save count is the person's saves; a file whose details were never written is left as it was
      const di = window.ccDocInfo ? (ccDocInfo.state().written ? (stamp ? ccDocInfo.save() : ccDocInfo.info.save()) : null) : kept.docinfo;
      if (di) file.docinfo = di;
      return file;
    },
    changed() { look(); if (window.ccTotals) ccTotals.invalidate?.(); },
    tool(name) { host.emit?.('tool', { name }); },
  };
}
