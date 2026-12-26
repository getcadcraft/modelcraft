/* SPDX-License-Identifier: Apache-2.0 */
/**
 * variables-ui.js: the model's variables on screen (0.14 MW.274). The store and its rules are variables.js.
 *   mountVariables(ctx) → {open()}   ctx = {ui, model, host, tools, view, print, t, focusView, changed}
 *   - tells units.js where typed lengths find the names (the value box, the Info panel's lengths and every length field);
 *   - while typing in the value box or a size field: a list that completes names (Tab or a click) and the result
 *     before Enter;
 *   - Model › Variables…: a panel over the view (not modal) to add, rename, change and delete them, and CSV out and in.
 * "Last used" is what was typed in this page's session; it is not saved.
 */
import { el } from './ui-util.js';
import { valueText } from './decimal-comma.js';   // MW.1746
import { setLengthNames, variableNames, variableContext, calcLength, parseValue, formatLength } from './units.js';
import { addVariable, setText, renameVariable, removeVariable, importRows, parseCsv, toCsv, evalAll, usedIn, nameKey, closest } from './variables.js';

const FIELDS = '[data-vcb], [data-mc-len], [data-mc-names]';
const WORD_AT_END = /[\p{L}_][\p{L}\p{M}\p{N}_]*$/u;

export function mountVariables(ctx) {
  const { ui, model, host, tools, view, print, t, focusView } = ctx;
  let cache = null;
  const names = () => {
    if (!cache || cache.vars !== model.variables || cache.unit !== model.units) cache = { vars: model.variables, unit: model.units, names: variableNames(model.variables, model.units) };
    return cache.names;
  };
  setLengthNames(names);

  const lastUsed = new Map();   // key → what was typed
  const used = (text) => { for (const k of usedIn(String(text).replace(/=/g, ' '), model.variables)) lastUsed.set(k, String(text).trim()); };
  const number = (v) => String(Number(v.toPrecision(15)));

  /** A store refusal in words. */
  const why = (r) => {
    if (r.code === 'loop') return t('vars.err.loop', { chain: r.chain.join(' → ') });
    if (r.code === 'name') { const near = closest(r.text, model.variables.map((v) => v.name)); return t(near ? 'm3d.vars.err.name_near' : 'm3d.vars.err.name', { text: r.text, near }); }
    if (r.code === 'broken') return t('m3d.vars.err.broken', { text: r.text });
    if (/^(badname_|exists$|novalue$|full$)/.test(r.code)) return t('vars.err.' + r.code, { text: r.text });
    return t('calc.err.' + r.code, { pos: (r.pos || 0) + 1, text: r.text });
  };

  // ---- completion and the result before Enter ----
  let pop = null, field = null, items = [], at = 0;
  const hide = () => { pop?.remove(); pop = null; field = null; items = []; };
  const wordAt = (inp) => {
    const head = inp.value.slice(0, inp.selectionStart ?? inp.value.length);
    const m = WORD_AT_END.exec(head);
    if (!m) return null;
    const before = head.slice(0, m.index);
    return /[\d.'"]\s*$/.test(before) ? null : { text: m[0], from: m.index, to: head.length };   // "3m", "6 in": a unit
  };
  const preview = (inp, completing) => {
    const text = inp === ui.vcb ? valueText(inp.value.trim()) : inp.value.trim();   // MW.1746: as Enter will read it
    if (!text || !(text.startsWith('=') || usedIn(text.replace(/=/g, ' '), model.variables).length || /[\d)]\s*[-+*/(]\s*[\p{L}\d(.]/u.test(text))) return null;
    if (/[-+*/(,;=<[]$/.test(text)) return null;   // not finished yet
    const u = model.units, vcb = inp === ui.vcb;
    let words, bad = false;
    if (vcb) {
      const v = parseValue(text, u);
      if (!v) return null;
      const angle = tools.name === 'rotate' || tools.name === 'protractor' || tools.tool.role === 'angle', factor = tools.name === 'scale';
      if (v.kind === 'error') { words = v.message; bad = true; }
      else if (v.kind === 'list') words = v.vs.map((x) => formatLength(x, u)).join(', ');
      else if (v.kind === 'abs' || v.kind === 'rel') words = v.p.map((x) => formatLength(x, u)).join(', ');
      else if (v.kind === 'len') words = (angle || factor) && v.num !== null ? number(v.num) + (angle ? '°' : '') : formatLength(v.v, u);
      else if (v.kind === 'num') words = number(v.v);
      else return null;
    } else {
      const c = calcLength(text, u);
      if (!c) return null;
      if (c.ok) words = formatLength(c.value, u); else { words = c.message; bad = true; }
    }
    if (bad && completing) return null;   // the word being typed still has names to complete it
    return { words: bad ? words : t('vars.result.preview', { value: words }), bad };
  };
  const take = (name) => {
    const inp = field, w = inp && wordAt(inp);
    if (!w) return;
    inp.focus();
    inp.setSelectionRange(w.from, w.to);
    // insertText counts as typing, so a size field still sends its change event
    if (!document.execCommand('insertText', false, name)) { inp.setRangeText(name, w.from, w.to, 'end'); inp.dispatchEvent(new Event('input', { bubbles: true })); }
  };
  const show = (inp) => {
    const w = wordAt(inp), key = w ? nameKey(w.text) : '';
    items = w ? model.variables.filter((v) => nameKey(v.name).startsWith(key) && nameKey(v.name) !== key).slice(0, 8) : [];
    const p = preview(inp, items.length > 0);
    if (!items.length && !p) { hide(); return; }
    field = inp;
    at = Math.min(at, Math.max(0, items.length - 1));
    if (!pop) pop = el('div', { className: 'mc-vars-pop', dataset: { varsPop: '' } });
    const lookup = names();
    const list = items.length ? el('ul', { role: 'listbox', 'aria-label': t('vars.complete') }, ...items.map((v, i) => {
      const got = lookup?.(v.name);
      const li = el('li', { role: 'option', 'aria-selected': String(i === at), dataset: { varsName: v.name } }, el('b', {}, v.name),
        el('span', {}, got && !got.broken ? (got.unit ? formatLength(got.value, model.units) : number(got.value)) : v.text));
      li.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); take(v.name); });
      return li;
    })) : '';
    pop.replaceChildren(p ? el('p', { className: p.bad ? 'is-bad' : '', role: 'status', dataset: { varsPreview: '' } }, p.words) : '', list);
    const home = inp.closest('dialog') || document.body;
    if (pop.parentNode !== home) home.append(pop);
    const b = inp.getBoundingClientRect();
    pop.style.left = Math.max(4, Math.min(b.left, window.innerWidth - pop.offsetWidth - 4)) + 'px';
    pop.style.top = (b.top > pop.offsetHeight + 8 ? b.top - pop.offsetHeight - 4 : b.bottom + 4) + 'px';
  };
  const ours = (e) => (e.target instanceof HTMLInputElement && e.target.matches(FIELDS) ? e.target : null);
  document.addEventListener('input', (e) => { const inp = ours(e); if (inp) { at = 0; show(inp); } });
  document.addEventListener('focusout', (e) => { if (e.target === field) hide(); });
  document.addEventListener('keydown', (e) => {
    if (!pop || e.target !== field) return;
    if (items.length && e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); take(items[at].name); }
    else if (items.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); e.stopPropagation(); at = (at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length; show(field); }
    else if (items.length && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); }
    else if (e.key === 'Enter' || e.key === 'Escape') hide();
  }, true);
  // what was applied counts as a use: the value box empties when its text was taken
  document.addEventListener('submit', (e) => {
    if (e.target !== ui.vcbForm) return;
    const text = ui.vcb.value;
    hide();
    setTimeout(() => { if (!ui.vcb.value) used(text); }, 0);
  }, true);
  document.addEventListener('change', (e) => { const inp = ours(e); if (inp && inp !== ui.vcb && calcLength(inp.value, model.units)?.ok) used(inp.value); }, true);

  // ---- the panel ----
  let panel = null;
  const apply = (next) => {
    model.change(t('vars.undo'), (m) => { m.variables = next; }, []);
    ctx.changed();
  };

  function open() {
    if (panel) { panel.focus(); return; }
    let seen = '', timer = 0;
    const status = el('p', { className: 'mc-note', role: 'status', 'aria-live': 'polite', dataset: { vars: 'status' } });
    const body = el('div', { dataset: { vars: 'list' } });
    const say = (text, bad = false) => { status.textContent = text; status.classList.toggle('is-bad', bad); if (!bad) print(text); };
    const input = (key, label, attrs = {}) => el('input', { type: 'text', className: 'mc-input', autocomplete: 'off', spellcheck: false, 'aria-label': label, dataset: { vars: key, ...(key.endsWith('value') ? { comma: '' } : {}) }, ...attrs });   // MW.1746: values, not names, read 2,5
    const newName = input('new-name', t('vars.name'), { placeholder: t('vars.name'), maxLength: 64 });
    const newText = input('new-value', t('vars.value'), { placeholder: t('vars.value'), maxLength: 500 });
    const add = el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', dataset: { vars: 'add' } }, t('vars.add'));
    const form = el('form', { className: 'mc-vars-add' }, newName, newText, add);
    const csv = el('textarea', { className: 'mc-input', rows: 4, id: 'mc-vars-csv', spellcheck: false, dataset: { vars: 'csv' } });
    const go = el('button', { type: 'button', className: 'btn-plot btn-sm-cc', dataset: { vars: 'paste-go' } }, t('vars.paste.go'));
    const pasteBox = el('div', { className: 'mc-vars-paste', hidden: true }, el('label', { for: 'mc-vars-csv', className: 'mc-note' }, t('vars.paste.label')), csv, go);
    const copy = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { vars: 'copy' } }, t('vars.copy'));
    const paste = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { vars: 'paste' } }, t('vars.paste'));
    const x = el('button', { type: 'button', className: 'mc-vars-x', 'aria-label': t('vars.close'), dataset: { vars: 'close' } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
    // data-keys-through: with the panel open, keys in the view still start the value box
    const dlg = el('dialog', { className: 'mc-dialog mc-vars', 'aria-labelledby': 'mc-vars-h', tabindex: -1, dataset: { keysThrough: '' } },
      el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id: 'mc-vars-h' }, t('vars.title')), x),
      el('div', { className: 'mc-dialog-text' },
        el('p', { className: 'mc-note' }, t('vars.intro')), body, form, status, pasteBox,
        el('p', { className: 'mc-note' }, t('vars.note')),
        el('p', { className: 'mc-note' }, t('vars.note.save'))),
      el('div', { className: 'mc-dialog-foot' }, paste, copy));

    const done = (r, message) => {
      if (!r.ok) { say(why(r), true); render(); return false; }
      apply(r.vars);
      say(message);
      render();
      return true;
    };
    const row = (v, values, errors) => {
      const key = nameKey(v.name), got = values.get(key), err = errors.get(key);
      const nm = input('name', t('vars.name'), { value: v.name, maxLength: 64 });
      const tx = input('value', t('vars.value'), { value: v.text, maxLength: 500 });
      nm.addEventListener('change', () => {
        const r = renameVariable(model.variables, v.name, nm.value, variableContext(model.units));
        if (r.ok && lastUsed.has(key)) lastUsed.set(nameKey(nm.value), lastUsed.get(key));
        done(r, t('vars.set', { name: nm.value.trim(), value: v.text }));
      });
      tx.addEventListener('change', () => done(setText(model.variables, v.name, tx.value, variableContext(model.units)), t('vars.set', { name: v.name, value: tx.value.trim() })));
      const del = el('button', { type: 'button', className: 'mc-vars-x btn-icon-cc', 'aria-label': t('vars.delete', { name: v.name }), dataset: { vars: 'delete' } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
      del.addEventListener('click', () => done(removeVariable(model.variables, v.name), t('vars.deleted', { name: v.name })));
      const result = got ? (got.unit ? formatLength(got.value, model.units) : number(got.value)) : why(err);
      return el('tr', { dataset: { varsRow: v.name } }, el('td', {}, nm), el('td', {}, tx),
        el('td', {}, el('span', { className: got ? '' : 'is-bad', dataset: { vars: 'result' } }, result),
          el('span', { className: 'mc-vars-used', dataset: { vars: 'used' } }, t('vars.used') + ': ' + (lastUsed.get(key) || t('vars.used.none')))),
        el('td', {}, del));
    };
    const stamp = () => [model.uid, model.version, model.units, [...lastUsed].join()].join('|');
    function render() {
      seen = stamp();
      if (!model.variables.length) { body.replaceChildren(el('p', { className: 'mc-note', dataset: { vars: 'none' } }, t('vars.none'))); return; }
      const { values, errors } = evalAll(model.variables, variableContext(model.units).atom, { plain: variableContext(model.units).plain });
      body.replaceChildren(el('table', { className: 'mc-vars-table' },
        el('thead', {}, el('tr', {}, ...[t('vars.name'), t('vars.value'), t('vars.result'), ''].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, ...model.variables.map((v) => row(v, values, errors)))));
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = newName.value.trim(), text = newText.value.trim();
      if (done(addVariable(model.variables, name, text, variableContext(model.units)), t('vars.set', { name, value: text.replace(/^=\s*/, '') }))) { newName.value = ''; newText.value = ''; newName.focus(); }
    });
    copy.addEventListener('click', async () => {
      const text = toCsv(model.variables);
      try { await navigator.clipboard.writeText(text); say(t('vars.copied', { n: model.variables.length })); }
      catch { pasteBox.hidden = false; csv.value = text; csv.select(); say(t('vars.copy.failed'), true); }
    });
    paste.addEventListener('click', () => { pasteBox.hidden = !pasteBox.hidden; if (!pasteBox.hidden) { csv.value = ''; csv.focus(); } });
    go.addEventListener('click', () => {
      const r = importRows(model.variables, parseCsv(csv.value), variableContext(model.units));
      if (r.added || r.changed) apply(r.vars);
      const parts = [t('vars.paste.done', { added: r.added, changed: r.changed })];
      if (r.skipped.length) parts.push(t('vars.paste.skipped', { list: r.skipped.slice(0, 10).map((s) => s.name + ' (' + why(s) + ')').join('; ') }));
      say(parts.join(' '), r.skipped.length > 0);
      if (!r.skipped.length) pasteBox.hidden = true;
      render();
    });
    function close() {
      if (!panel) return;
      panel = null;
      clearInterval(timer);
      hide();
      dlg.close();
      dlg.remove();
      view.invalidate();
      focusView();
    }
    x.addEventListener('click', close);
    dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
    // what happens in the panel is not a click, a key or a wheel turn in the view
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'dblclick', 'contextmenu']) dlg.addEventListener(type, (e) => e.stopPropagation());
    panel = dlg;
    ui.stage.append(dlg);
    dlg.show();
    render();
    newName.focus();
    timer = setInterval(() => { if (stamp() !== seen && !body.contains(document.activeElement)) render(); }, 300);
  }

  return { open };
}
