/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — words go through ccShellT when the page's catalog has the key; the English here stands in until then. */
/**
 * host-file.js — the host file (MW.1685): an optional `host.json` beside the app's index.html, one section for each app:
 *   { "modelcraft": { "class": "beginner", "profile": "school.json", "profileWins": true, "fixed": ["scroll"] }, "partcraft": { … } }
 * MW.1813: a section may also give "hide" (tool or command ids whose buttons leave the screen; keys and typed names still run
 * them unless "fixed" also holds "hide:<id>") and "setups" (named overrides of the section's keys; the page picks one with
 * ?host=<name>, and its copy record is kept per setup: `cc-host:<folder>:<setup>:<key>`).
 * A setting of the copy, not a lock. A classic script, written into <head> (app-shell.inc, devshell/render.php) so the read
 * starts before anything else does; the app's modules await window.ccHostReady before they read their settings. Node reads
 * it too (tools/modelcraft-test/test-host-file.mjs): with no page it only sets globalThis.ccHostFile.
 *
 * The person's own stored settings are never written over. While a host file holds values, the keys it reaches are read
 * from and written to a second record of this copy (localStorage `cc-host:<folder>:<key>`); take the host file away and
 * the first record is read again, untouched.
 *
 *   window.ccHost { done, problems[], app, held(), heldClass(search), menuStyle(), layout(), isFixed(name), lock(obj, refuse),
 *                   checkNames(names), own(key), picked(), pick(), refuse(), note(), show(), values, fixed, wins, hasProfile,
 *                   hidden(), isHidden(id), hidesNode(node), refusesTool(id), setup(), sweep() }
 */
(function (g) {
  'use strict';
  const FILE = 'host.json';
  const LIMIT_MS = 3000;
  const APPS = ['cadcraft', 'bimcraft', 'civilcraft', 'detailcraft', 'markupcraft', 'modelcraft', 'partcraft', 'takeoffcraft'];
  const CLASSES = { modelcraft: ['beginner'] };
  const SECTION_KEYS = ['class', 'profile', 'profileWins', 'fixed', 'hide', 'setups'];
  const SETUP_KEYS = ['class', 'profile', 'profileWins', 'fixed', 'hide'];
  const SETUP_NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
  const MAX_HIDE = 400, MAX_SETUPS = 40;
  const FORMATS = { modelcraft: 'modelcraft-settings', partcraft: 'partcraft-settings' };
  // profile names that are not in the app's `<app>.settings` record, and the storage key each lives in
  const OUTSIDE = {
    modelcraft: { layout: 'cc-workspace', myShapes: 'cc-mc-my-shapes', hiddenShapeTabs: 'cc-mc-hidden-tabs', sizeFromMiddle: 'cc-mc-size-from-middle' },
    partcraft: { layout: 'cc-workspace' },
  };
  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const json = (s) => { try { return JSON.parse(s); } catch (e) { return undefined; } };
  const short = (s) => String(s).replace(/[^\w.+ -]/g, '?').slice(0, 40);

  /** The keys of one section or setup that are well formed; the rest are reported (`at` names the place). */
  function readKeys(s, app, at, bad) {
    const got = {};
    if (own(s, 'class')) { if ((CLASSES[app] || []).includes(s.class)) got.cls = s.class; else bad('value', { key: at + '.class' }); }
    if (own(s, 'profile')) {
      // a plain file name beside host.json: no folders, no other site
      if (typeof s.profile === 'string' && /^[\w][\w .+-]{0,120}\.json$/.test(s.profile) && !s.profile.includes('..')) got.profile = s.profile; else bad('value', { key: at + '.profile' });
    }
    if (own(s, 'profileWins')) { if (typeof s.profileWins === 'boolean') got.profileWins = s.profileWins; else bad('value', { key: at + '.profileWins' }); }
    if (own(s, 'fixed')) {
      if (Array.isArray(s.fixed) && s.fixed.every((x) => typeof x === 'string')) got.fixed = [...new Set(s.fixed)].slice(0, 300); else bad('value', { key: at + '.fixed' });
    }
    if (own(s, 'hide')) {
      if (Array.isArray(s.hide) && s.hide.length <= MAX_HIDE && s.hide.every((x) => typeof x === 'string' && x)) got.hide = [...new Set(s.hide)]; else bad('value', { key: at + '.hide' });
    }
    return got;
  }

  /**
   * The text of host.json → { cls, profile, profileWins, fixed[], hide[], setup, problems[] } for one app; `setup` = the name the
   * page asked for (?host=). A setup replaces the section's own values key by key. A problem is [code, vars].
   */
  function parse(text, app, setup) {
    const out = { cls: null, profile: null, profileWins: false, fixed: [], hide: [], setup: null, problems: [] };
    const bad = (code, vars) => out.problems.push([code, vars || {}]);
    let j;
    try { j = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { bad('json'); return out; }
    if (!isObj(j)) { bad('json'); return out; }
    for (const k of Object.keys(j)) if (!APPS.includes(k)) bad('key', { key: short(k) });
    const s = own(j, app) ? j[app] : {};
    if (!isObj(s)) { bad('value', { key: app }); return out; }
    for (const k of Object.keys(s)) if (!SECTION_KEYS.includes(k)) bad('key', { key: short(app + '.' + k) });
    Object.assign(out, readKeys(s, app, app, bad));
    const named = new Map();
    if (own(s, 'setups')) {
      const all = isObj(s.setups) ? Object.keys(s.setups) : null;
      if (!all || all.length > MAX_SETUPS) bad('value', { key: app + '.setups' });
      else for (const name of all) {
        const at = app + '.setups.' + short(name), u = s.setups[name];
        if (!SETUP_NAME.test(name) || !isObj(u)) { bad('value', { key: at }); continue; }
        for (const k of Object.keys(u)) if (!SETUP_KEYS.includes(k)) bad('key', { key: short(at + '.' + k) });
        named.set(name, readKeys(u, app, at, bad));
      }
    }
    if (setup !== undefined && setup !== null && setup !== '') {
      if (named.has(setup)) { Object.assign(out, named.get(setup)); out.setup = setup; } else bad('setup', { key: short(setup) });
    }
    return out;
  }

  /** The text of the profile file → { values } or { problem }. */
  function readProfile(text, app) {
    let j;
    try { j = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (e) { return { problem: 'json' }; }
    if (!isObj(j) || j.format !== FORMATS[app] || j.app !== app || j.version !== 1) return { problem: 'format' };
    const v = app === 'partcraft' ? j.profiles?.[0]?.values : j.values;
    if (!isObj(v)) return { problem: 'format' };
    return { values: v };
  }

  /**
   * One stored record seen through the host: what the app reads (effective) and what the copy keeps of a write (keep).
   * `person` = the person's own stored text, `copy` = this copy's stored text (both may be null). `object` records are JSON
   * objects of many options; the others hold one option's value as text.
   */
  function effective({ object, person, copy, values, fixed, wins, name }) {
    if (object) {
      const p = isObj(json(person)) ? json(person) : {}, c = isObj(json(copy)) ? json(copy) : {};
      const out = wins ? { ...p, ...values, ...c } : { ...values, ...p, ...c };
      for (const k of fixed) { if (own(values, k)) out[k] = values[k]; else delete out[k]; }
      return person === null && copy === null && !Object.keys(out).length ? null : JSON.stringify(out);
    }
    const prof = own(values, name) ? asText(values[name]) : null;
    if (fixed.has(name)) return prof;
    if (copy !== null) return copy;
    return wins ? (prof ?? person) : (person ?? prof);
  }
  const asText = (v) => (v === null || v === undefined ? null : typeof v === 'string' ? v : typeof v === 'boolean' ? (v ? '1' : '0') : JSON.stringify(v));
  /** The copy's record after the app wrote `text`: for an object record only what differs from what it would read with no copy. */
  function keepObject({ person, text, values, fixed, wins }) {
    const w = json(text);
    if (!isObj(w)) return null;
    const p = isObj(json(person)) ? json(person) : {};
    const base = wins ? { ...p, ...values } : { ...values, ...p };
    const diff = {};
    for (const k of Object.keys(w)) if (!fixed.has(k) && !same(w[k], base[k])) diff[k] = w[k];
    return JSON.stringify(diff);
  }

  /** Where one copy's own record lives: per setup, and without one the key MW.1685 used. */
  const recordPrefix = (folder, setup) => 'cc-host:' + folder + ':' + (setup ? setup + ':' : '');
  /** The "hide:<id>" entries of "fixed" (a hidden tool that is also refused) apart from the fixed options. */
  function splitFixed(fixed) {
    const options = [], refused = [];
    for (const f of fixed) { if (String(f).startsWith('hide:')) { if (f.length > 5) refused.push(f.slice(5)); } else options.push(f); }
    return { options, refused };
  }

  g.ccHostFile = { FILE, LIMIT_MS, APPS, OUTSIDE, parse, readProfile, effective, keepObject, recordPrefix, splitFixed };
  const doc = g.document, app = g.ccHostApp;
  if (!doc || !app || g.ccHost) return;

  const state = { cls: null, profile: null, fixed: new Set(), wins: false, values: {}, hide: new Set(), refused: new Set(), setup: null };
  let wanted = null;
  try { wanted = new URLSearchParams(g.location.search).get('host'); } catch (e) { wanted = null; }
  const said = [];   // [code, vars]
  const T = (key, english, vars) => {
    let r = g.ccShellT ? g.ccShellT(key, vars) : key;
    if (r === key) r = english.replace(/\{(\w+)\}/g, (m, k) => (own(vars, k) ? String(vars[k]) : m));
    return r;
  };
  const WORDS = {
    json: '{file}: the file is not readable JSON, so it was left out.',
    key: '{file}: unknown entry "{key}". The rest of the file holds.',
    value: '{file}: "{key}" has a value this app does not take. The rest of the file holds.',
    format: '{file}: this is not a settings file of this app, so it was left out.',
    missing: '{file}: the profile file could not be read.',
    status: '{file}: the server answered {status}, so it was left out.',
    slow: '{file} did not answer within {seconds} seconds; the app started without it.',
    name: '{file}: unknown option "{key}". The rest of the file holds.',
    tool: '{file}: no tool is called "{key}". The rest of the file holds.',
    setup: '{file}: no setup is called "{key}". The setup of this copy holds.',
  };
  const words = ([code, vars]) => T('host.problem.' + code, WORDS[code], { file: FILE, ...vars });
  let problemSource = null, told = 0, listening = false;
  function tell() {
    // the Problems list may come after this: it says when it is there
    if (!g.ccProblems && !listening && said.length) { listening = true; doc.addEventListener('cc-problems-ready', tell, { once: true }); }
    if (g.ccProblems && !problemSource && said.length) problemSource = g.ccProblems.source({ id: 'host.file', kind: 'check', label: T('host.problem.label', 'Host file') });
    problemSource?.set(said.map((p, i) => ({ code: 'host.file.' + p[0], id: 'host.file:' + i, severity: 'warning', text: words(p), about: [] })));
    for (; told < said.length; told++) console.warn(words(said[told]));
  }
  const problem = (code, vars) => { said.push([code, vars || {}]); if (api.done) tell(); };

  const style = doc.createElement('style');
  style.textContent = 'html.cc-host-wait body>:not(.spl):not(script){visibility:hidden!important}[data-host-line]{display:block}';
  (doc.head || doc.documentElement).appendChild(style);
  doc.documentElement.classList.add('cc-host-wait');
  let shown = false;
  const show = () => { if (!shown) { shown = true; try { sweep(); } finally { doc.documentElement.classList.remove('cc-host-wait'); } } };

  // ---- the line that says why something cannot be changed ----
  const note = () => T('host.set', 'Set by the host of this copy');
  let lastRefused = 0;
  function refuse() {
    lastRefused = Date.now();
    const hooks = g.ccInputHooks || {};
    // after the handler that asked has said its own words
    setTimeout(() => { (g.ccInputHooks || hooks).status?.(note(), true); g.ccShellScreen?.say?.(note()); }, 0);
  }

  const api = {
    app, done: false, problems: said, show, note, refuse,
    get values() { return state.values; }, get fixed() { return state.fixed; }, get wins() { return state.wins; }, get hasProfile() { return !!state.profile; },
    refusedSince: (t) => lastRefused >= t,
    /** The ids of the tools the host hides (a new Set each call). */
    hidden: () => new Set(state.hide),
    get hides() { return state.hide.size; },
    isHidden: (id) => state.hide.has(id),
    /** Is this element the button of a hidden tool? */
    hidesNode(node) { const sel = selector(); try { return !!sel && !!node?.matches?.(sel); } catch (e) { return false; } },
    /** A hidden tool that "fixed" also holds as "hide:<id>": keys, typed names and commands are refused. */
    refusesTool: (id) => state.refused.has(id),
    /** For an app's own key handlers: is the button they stand for a refused tool's? Then the host line is said. */
    refusedAction(buttonSelector) {
      if (!state.refused.size) return false;
      const byId = new Map(commands().map((c) => [c.id, c]));
      let el = null;
      try { el = doc.querySelector(buttonSelector); } catch (e) { el = null; }
      if (!el) return false;
      for (const id of state.refused) { const own = byId.get(id)?.sel; try { if (own && el.matches(own)) { refuse(); return true; } } catch (e) { /* not a selector here */ } }
      return false;
    },
    /** The setup the page chose (?host=), or null. */
    setup: () => state.setup,
    sweep,
    /** True when settings are kept in this copy's own record (a profile or fixed options): account sync stays off then. */
    get apart() { return !!state.profile || state.fixed.size > 0; },
    /** The class this window is held in: from the host file, else from the address (?class=). The one answer for everyone. */
    heldClass(search) {
      if (state.cls) return state.cls;
      let v = null;
      try { v = new URLSearchParams(String(search ?? g.location.search)).get('class'); } catch (e) { v = null; }
      return (CLASSES[app] || []).includes(v) ? v : null;
    },
    fromHost: () => !!state.cls,
    isFixed: (name) => state.fixed.has(name),
    /** The menu style the host sets: { style, fixed, wins } or null. */
    menuStyle() {
      const v = typeof state.values.menuStyle === 'string' ? state.values.menuStyle : null;
      const fixed = state.fixed.has('menuStyle');
      return v || fixed ? { style: v, fixed, wins: state.wins } : null;
    },
    /** The layout the host holds this window in, or null (not fixed). */
    layout: () => (state.fixed.has('layout') ? (typeof state.values.layout === 'string' ? state.values.layout : 'standard') : null),
    /** Has the person picked a menu style in this copy (so a later start keeps their pick)? */
    picked: () => { try { return g.localStorage.getItem(prefix + 'picked') === '1'; } catch (e) { return false; } },
    pick: () => { try { g.localStorage.setItem(prefix + 'picked', '1'); } catch (e) { /* this visit */ } },
    own: (key) => { try { return realGet.call(g.localStorage, key) !== null; } catch (e) { return false; } },
    /** Hold the fixed options of the app's live settings object: any write (Settings, a key, a command, an import) is refused. */
    lock(settings) {
      for (const name of state.fixed) {
        if (!own(settings, name)) continue;
        const kept = JSON.stringify(settings[name]);
        Object.defineProperty(settings, name, {
          enumerable: true, configurable: false,
          get: () => (kept === undefined ? undefined : JSON.parse(kept)),
          set: (v) => { if (JSON.stringify(v) !== kept) refuse(); },
        });
      }
    },
    /** The app's own option names: a fixed or profile name that is none of them (nor a shared one) is reported. */
    checkNames(names) {
      const known = new Set([...names, ...Object.keys(OUTSIDE[app] || {}), 'menuStyle']);
      for (const n of new Set([...state.fixed, ...Object.keys(state.values)])) if (!known.has(n)) problem('name', { key: short(n) });
      tell();
    },
    /** Show the fixed options disabled, with the line. selectors: { option: CSS selector inside root }. */
    disable(root, selectors) {
      if (!root) return;
      for (const name of state.fixed) {
        const sel = selectors[name];
        if (!sel) continue;
        const els = [...root.querySelectorAll(sel)];
        for (const el of els) { el.disabled = true; el.setAttribute('data-host-fixed', name); el.title = note(); }
        const last = els[els.length - 1];
        if (!last || root.querySelector('[data-host-line="' + name + '"]')) continue;
        const p = doc.createElement('span');
        p.className = 'shell-hint-text';
        p.setAttribute('data-host-line', name);
        p.setAttribute('role', 'note');
        p.textContent = note();
        (last.closest('label') || last).after(p);
      }
    },
  };
  g.ccHost = api;

  // ---- hidden tools ----
  const commands = () => g.ccInput?.commands || [];
  const esc = (v) => String(v).replace(/["\\]/g, '\\$&');
  let selCache = null, selFor = -1;
  /** One selector list for every button of the hidden tools: the app's own, the menu styles' and the layouts'. */
  function selector() {
    const list = commands();
    if (selCache !== null && selFor === list.length) return selCache;
    const byId = new Map(list.map((c) => [c.id, c])), parts = [];
    for (const id of state.hide) {
      const q = esc(id);
      for (const a of ['data-cmd', 'data-ws-command', 'data-tbx-tool', 'data-ws-file-cmd', 'data-ws-file-action']) parts.push('[' + a + '="' + q + '"]');
      const m = /^(cmd|pcbtn):(.+)$/.exec(id), w = /^(ws|pcws):(.+)$/.exec(id);
      if (m) parts.push('[role="toolbar"] [data-cmd="' + esc(m[2]) + '"]');
      if (w) parts.push('select[data-workspace] option[value="' + esc(w[2]) + '"]');
      const own = byId.get(id)?.sel;
      if (own) { try { doc.querySelector(own); parts.push(own); } catch (e) { /* a selector this browser does not read */ } }
    }
    selFor = list.length;
    return (selCache = parts.join(','));
  }
  const KEEP_OUT = 'dialog[data-app-settings], table, [data-host-list]';
  const BOXES = '.cc-in-menu, .cc-in-split, .cc-in-panel, .cc-in-group, [role="group"], details.tr-more, .ws-stack, .ws-group';
  const ITEMS = 'button, [role="menuitem"], select, input';
  /** Mark the buttons of hidden tools (nothing is removed), then every menu and group that has nothing else left. */
  function sweep() {
    if (!state.hide.size || !doc.body) return;
    const sel = selector();
    if (!sel) return;
    let list;
    try { list = doc.querySelectorAll(sel); } catch (e) { return; }
    for (const el of list) if (!el.hasAttribute('data-host-hidden') && !el.closest(KEEP_OUT)) el.setAttribute('data-host-hidden', '');
    const boxes = [...doc.querySelectorAll(BOXES)].reverse();   // inner ones first
    for (const box of boxes) {
      if (box.closest(KEEP_OUT)) continue;
      const items = box.querySelectorAll(ITEMS);
      const empty = items.length > 0 && [...items].every((n) => n.closest('[data-host-hidden], [data-host-empty]'));
      if (empty !== box.hasAttribute('data-host-empty')) box.toggleAttribute('data-host-empty', empty);
    }
  }
  let sweepQueued = false;
  function sweepSoon() {
    if (sweepQueued) return;
    sweepQueued = true;
    g.requestAnimationFrame(() => { sweepQueued = false; sweep(); });
  }
  /** Ids no tool has, once the app has given its commands. */
  function checkTools() {
    const known = new Set(commands().map((c) => c.id));
    const has = (sel) => { try { return !!doc.querySelector(sel); } catch (e) { return false; } };
    for (const id of new Set([...state.hide])) {
      if (known.has(id) || id.startsWith('addon:')) continue;
      const m = /^(cmd|pcbtn):(.+)$/.exec(id), w = /^(ws|pcws):(.+)$/.exec(id);
      if (m && has('[role="toolbar"] [data-cmd="' + esc(m[2]) + '"]')) continue;
      if (w && has('select[data-workspace] option[value="' + esc(w[2]) + '"]')) continue;
      problem('tool', { key: short(id) });
    }
  }
  /** The line in Settings, with the list on a click. */
  function hiddenLine(dlg) {
    if (!state.hide.size || dlg.querySelector('[data-host-list]')) return;
    const known = [...state.hide].filter((id) => g.ccInput?.labelOf?.(id) || /^(cmd|pcbtn|ws|pcws|addon):/.test(id));
    if (!known.length) return;
    const box = doc.createElement('details');
    box.setAttribute('data-host-list', '');
    box.className = 'shell-hint-text';
    const head = doc.createElement('summary');
    head.textContent = known.length === 1 ? T('host.hide.one', 'The host of this copy has hidden 1 tool') : T('host.hide.many', 'The host of this copy has hidden {n} tools', { n: known.length });
    const ul = doc.createElement('ul');
    for (const id of known) { const li = doc.createElement('li'); li.textContent = g.ccInput?.labelOf?.(id) || id.replace(/^\w+:/, ''); li.setAttribute('data-host-tool', id); ul.appendChild(li); }
    box.append(head, ul);
    // under the dialog's title bar, not inside it
    const title = dlg.querySelector('h2, h3');
    const head2 = title?.closest('.modal-header, header') || (title && title.parentElement !== dlg ? title.parentElement : title);
    box.style.padding = '.25rem 1rem';
    if (head2) head2.after(box); else dlg.prepend(box);
  }
  function startHidden() {
    const css = doc.createElement('style');
    css.textContent = '[data-host-hidden],[data-host-empty]{display:none!important}';
    (doc.head || doc.documentElement).appendChild(css);
    // a refused tool stays refused however its button is reached (the app's own key handlers click it)
    doc.addEventListener('click', (e) => {
      if (!state.refused.size) return;
      const byId = new Map(commands().map((c) => [c.id, c]));
      for (const id of state.refused) {
        const own = byId.get(id)?.sel;
        let hit = false;
        try { hit = !!e.target?.closest?.('[data-cmd="' + esc(id) + '"]') || (!!own && !!e.target?.closest?.(own)); } catch (err) { hit = false; }
        if (hit) { e.preventDefault(); e.stopImmediatePropagation(); refuse(); return; }
      }
    }, true);
    const watch = () => {
      new g.MutationObserver((list) => {
        sweepSoon();
        for (const m of list) if (m.type === 'attributes' && m.target.matches?.('dialog[data-app-settings][open]')) hiddenLine(m.target);
      }).observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
      sweep();
    };
    if (doc.body) watch(); else doc.addEventListener('DOMContentLoaded', watch, { once: true });
    const ready = () => { selCache = null; checkTools(); sweep(); };
    if (g.ccInput) ready(); else g.addEventListener('cc-input-ready', () => g.setTimeout(ready, 0), { once: true });
  }
  /** A chosen setup travels with the links and address changes inside this app. */
  function keepSetup() {
    const carry = (url) => {
      try {
        const u = new URL(url, g.location.href);
        if (u.origin !== g.location.origin || !u.pathname.startsWith(folder) || u.searchParams.has('host')) return url;
        u.searchParams.set('host', state.setup);
        return u.href;
      } catch (e) { return url; }
    };
    for (const n of ['pushState', 'replaceState']) {
      const real = g.history?.[n];
      if (real) g.history[n] = function (data, title, url) { return real.call(this, data, title, url === undefined || url === null ? url : carry(url)); };
    }
    for (const type of ['click', 'auxclick']) doc.addEventListener(type, (e) => {
      const a = e.target?.closest?.('a[href]');
      if (a && !a.hasAttribute('download') && !a.getAttribute('href').startsWith('#')) a.href = carry(a.getAttribute('href'));
    }, true);
    const open = g.open?.bind(g);
    if (open) g.open = (url, target, features) => open(url ? carry(url) : url, target, features);
  }

  // ---- the second record of this copy ----
  const Store = g.Storage && g.Storage.prototype;
  const realGet = Store?.getItem, realSet = Store?.setItem, realRemove = Store?.removeItem;
  let folder = '/';
  try { folder = new URL('.', doc.baseURI).pathname; } catch (e) { folder = '/'; }
  let prefix = recordPrefix(folder, null);
  function overlay() {
    if (!Store || !state.profile && !state.fixed.size) return;
    const settingsKey = app + '.settings';
    const keys = new Map([[settingsKey, null]]);
    for (const [name, key] of Object.entries(OUTSIDE[app] || {})) if (own(state.values, name) || state.fixed.has(name)) keys.set(key, name);
    // the menu style and the family for every app: only kept apart (app-input-ui.js applies the host's style)
    for (const key of [app + '.input', 'cc-input-family']) if (api.menuStyle()) keys.set(key, '');
    if (keys.has('cc-workspace')) keys.set('cc-workspace-app', '');
    const local = (s) => s === g.localStorage;
    const read = (s, key) => {
      const name = keys.get(key), person = realGet.call(s, key), copy = realGet.call(s, prefix + key);
      // the host's layout holds against one kept for this app alone
      if (key === 'cc-workspace-app' && (state.fixed.has('layout') || (state.wins && own(state.values, 'layout')))) return copy;
      if (name === '') return copy ?? person;
      // a layout kept for this app alone would win over the one the host gave
      return effective({ object: name === null, person, copy, values: state.values, fixed: state.fixed, wins: state.wins, name });
    };
    Store.getItem = function (key) { return local(this) && keys.has(key) ? read(this, key) : realGet.call(this, key); };
    Store.setItem = function (key, value) {
      if (!local(this) || !keys.has(key)) return realSet.call(this, key, value);
      const name = keys.get(key), text = String(value);
      if (name && state.fixed.has(name)) { if (text !== read(this, key)) refuse(); return undefined; }
      if (name === null) {
        const kept = keepObject({ person: realGet.call(this, key), text, values: state.values, fixed: state.fixed, wins: state.wins });
        return realSet.call(this, prefix + key, kept ?? text);
      }
      return realSet.call(this, prefix + key, text);
    };
    Store.removeItem = function (key) {
      if (!local(this) || !keys.has(key)) return realRemove.call(this, key);
      const name = keys.get(key);
      if (name && state.fixed.has(name)) { refuse(); return undefined; }
      // "removed" in this copy is an empty entry of its own, never the person's record gone
      return name === null || name === '' ? realRemove.call(this, prefix + key) : realSet.call(this, prefix + key, '');
    };
    // "the profile wins at each start": what was changed in an earlier visit gives way
    if (state.wins) {
      try {
        for (const [key, name] of keys) {
          if (name === null) {
            const c = json(realGet.call(g.localStorage, prefix + key));
            if (!isObj(c)) continue;
            for (const k of Object.keys(state.values)) delete c[k];
            realSet.call(g.localStorage, prefix + key, JSON.stringify(c));
          } else if ((name && own(state.values, name)) || (key === 'cc-workspace-app' && own(state.values, 'layout'))) realRemove.call(g.localStorage, prefix + key);
        }
      } catch (e) { /* private window */ }
    }
  }

  // ---- reading the files ----
  async function get(name, signal) {
    let res;
    try { res = await fetch(new URL(name, doc.baseURI).href, { cache: 'no-store', priority: 'high', signal }); } catch (e) { return { failed: e?.name === 'AbortError' ? 'slow' : 'net' }; }
    if (res.status === 404 || res.status === 410) return { none: true };
    if (!res.ok) return { status: res.status };
    let text;
    try { text = await res.text(); } catch (e) { return { failed: signal.aborted ? 'slow' : 'net' }; }
    if (/^\s*</.test(text) && /html/i.test(res.headers.get('content-type') || '')) return { none: true };   // a server that answers its front page for a missing file
    return { text };
  }
  async function load() {
    const t0 = g.performance?.now?.() ?? 0;
    // the limit is on the server's answer: a page busy compiling can run this timer before it has handled an answer that came long ago
    const stop = new AbortController();
    let waiting = true, timer = 0;
    // one turn of grace: an answer that is already here, waiting for a busy page to handle it, still counts
    const limit = () => { clearTimeout(timer); waiting = true; timer = setTimeout(() => { timer = setTimeout(() => { if (waiting) stop.abort(); }, 300); }, LIMIT_MS); };
    const ask = async (name) => { limit(); const r = await get(name, stop.signal); waiting = false; clearTimeout(timer); return r; };
    try {
      const file = await ask(FILE);
      api.ms = Math.round((g.performance?.now?.() ?? 0) - t0);
      // the lab holds no host file, and its "not found" is a made page that can queue for seconds behind the app's own files: said only for a real copy
      if (file.failed === 'slow') { if (!g.ccHostLab) problem('slow', { seconds: LIMIT_MS / 1000 }); }
      else if (file.status) problem('status', { status: file.status });
      if (!file.text && file.text !== '') return;
      const h = parse(file.text, app, wanted);
      for (const p of h.problems) problem(...p);
      state.cls = h.cls;
      state.wins = h.profileWins;
      const f = splitFixed(h.fixed);
      state.fixed = new Set(f.options);
      state.refused = new Set(f.refused);
      state.hide = new Set([...h.hide, ...f.refused]);
      state.setup = h.setup;
      prefix = recordPrefix(folder, state.setup);
      if (state.setup) keepSetup();
      if (state.hide.size) startHidden();
      if (h.profile) {
        const pf = await ask(h.profile);
        if (pf.text === undefined) problem(pf.failed === 'slow' ? 'slow' : 'missing', { file: h.profile, seconds: LIMIT_MS / 1000 });
        else {
          const r = readProfile(pf.text, app);
          if (r.problem) problem(r.problem, { file: h.profile });
          else { state.values = r.values; state.profile = h.profile; }
        }
      }
      overlay();
      if (state.cls) doc.documentElement.setAttribute('data-cc-class', state.cls);
    } finally { clearTimeout(timer); }
  }
  g.ccHostReady = load().catch((e) => { console.warn('host file', e); }).then(() => {
    api.done = true;
    // nothing to hold: the page shows at once. Something held: the app shows it once it has applied it (show()).
    const holds = state.cls || state.profile || state.fixed.size || state.hide.size;
    if (!holds) show(); else setTimeout(show, 6000);
    if (said.length) tell();
  });
})(typeof window !== 'undefined' ? window : globalThis);
