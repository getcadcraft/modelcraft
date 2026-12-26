/* SPDX-License-Identifier: Apache-2.0 */
/**
 * comp-attrs-ui.js — the two boxes of a component with attributes (0.16; the store and formulas are comp-attrs.js):
 *   attributes  the table of the component (name, kind, usual value, which size it is) and the rules for its parts
 *   options     the values of the selected copy: a list for a choice, a box for a length or a number
 * ctx (info-ui.js): { model, t, el, root, host, print, afterHistory, focusView, ctxDef }.
 */
import { AXES, KINDS, PROPS, NEEDS_AXIS, cleanAttrs, attrNameProblem, originOf, buildParam, rebuildCopies, evaluator, lengthText, ownText } from './comp-attrs.js';
import { partsOf } from './dynamic.js';
import { nameKey } from './variables.js';
import { formatLength } from './units.js';

function dialog(ctx, id, title, body, apply, wide) {
  const { el, t, root, focusView } = ctx;
  const err = el('p', { className: 'mc-note mc-dialog-text', role: 'alert', dataset: { attrsError: '' } });
  const form = el('form', { method: 'dialog', noValidate: true },
    el('div', { className: 'mc-dialog-head' }, el('h2', { className: 'mc-h', id }, title)),
    ...body, err,
    el('div', { className: 'mc-dialog-foot' },
      el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { key: 'cancel' } }, t('app.btn.cancel')),
      el('button', { type: 'submit', className: 'btn-plot btn-sm-cc', value: 'ok' }, t('app.attrs.apply'))));
  const dlg = el('dialog', { className: wide ? 'mc-dialog mc-dialog-wide' : 'mc-dialog', 'aria-labelledby': id }, form);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    try { apply(); dlg.close(); } catch (x) { err.textContent = x.message; }
  });
  dlg.addEventListener('click', (e) => { if (e.target.closest('button[data-key="cancel"]')) dlg.close(); });
  dlg.addEventListener('close', () => { dlg.remove(); focusView(); });
  root.append(dlg);
  dlg.showModal();
  return dlg;
}

/** The selected placement, its definition and the original that carries the attributes. */
function target(ctx, iid) {
  const def0 = ctx.ctxDef(), inst = def0.insts.get(iid);
  const def = inst && ctx.model.def(inst.def);
  return def ? { def, src: originOf(ctx.model, def) } : null;
}
/** The definition the edit changes besides the ones it makes. */
const baseName = (src) => src.name.replace(/#\d+$/, '');

export function attrsDialog(ctx, iid) {
  const { el, t, model, host, print, afterHistory } = ctx;
  const got = target(ctx, iid);
  if (!got) return;
  const { src } = got;
  const parts = partsOf(model, src);
  if (!parts.length) { print(t('m3d.attrs.err.empty')); return; }
  const count = new Map();
  const partName = new Map(parts.map((p) => {
    const n = p.inst.name || model.def(p.inst.def)?.name || '';
    const i = (count.get(n) || 0) + 1; count.set(n, i);
    return [p.iid, i > 1 ? `${n} (${i})` : n];
  }));
  const input = (value, label, key, attrs = {}) => el('input', { type: 'text', className: 'mc-input', value, 'aria-label': label, autocomplete: 'off', spellcheck: false, dataset: { [key]: '', mcNames: '', ...(/^(aText|aMin|aMax|rText)$/.test(key) ? { comma: '' } : {}) }, ...attrs });   // MW.1746: data-comma reads 2,5
  const select = (options, value, label, key) => {
    const s = el('select', { className: 'mc-select', 'aria-label': label, dataset: { [key]: '' } }, ...options.map(([v, words]) => el('option', { value: v }, words)));
    s.value = value;
    return s;
  };
  const drop = (row) => el('button', { type: 'button', className: 'mc-linkbtn', onclick: () => row.remove() }, t('app.attrs.remove'));
  const attrBox = el('div', { className: 'mc-attr-rows', dataset: { attrRows: '' } });
  const ruleBox = el('div', { className: 'mc-attr-rows', dataset: { ruleRows: '' } });
  function attrRow(a) {
    const row = el('div', { className: 'mc-attr-row' });
    const name = input(a.name, t('app.attrs.name'), 'aName', { placeholder: t('app.attrs.name') });
    const kind = select(KINDS.map((k) => [k, t('app.attrs.kind.' + k)]), a.kind, t('app.attrs.kind'), 'aKind');
    const text = input(a.text, t('app.attrs.value'), 'aText', { placeholder: t('app.attrs.value') });
    const choices = input((a.choices || []).join(', '), t('app.attrs.choices'), 'aChoices', { placeholder: t('app.attrs.choices') });
    const axis = select([['', t('app.attrs.axis.none')], ...AXES.map((x) => [x, t('app.attrs.axis.' + x)])], a.axis || '', t('app.attrs.axis'), 'aAxis');
    const label = input(a.label || '', t('app.attrs.label'), 'aLabel', { placeholder: t('app.attrs.label') });
    const min = input(a.min || '', t('app.attrs.min'), 'aMin', { placeholder: t('app.attrs.min') });
    const max = input(a.max || '', t('app.attrs.max'), 'aMax', { placeholder: t('app.attrs.max') });
    const show = () => { choices.hidden = kind.value !== 'choice'; axis.hidden = kind.value !== 'length'; min.hidden = max.hidden = kind.value === 'choice'; };
    kind.addEventListener('change', show); show();
    row.append(name, kind, text, choices, label, min, max, axis, drop(row));
    attrBox.append(row);
    return row;
  }
  const PROP_KEYS = PROPS.flatMap((p) => (NEEDS_AXIS.has(p) ? AXES.map((a) => p + '.' + a) : [p]));
  const propName = (key) => { const [p, a] = key.split('.'); return a ? t('app.attrs.prop.' + p, { axis: t('app.attrs.color.' + a) }) : t('app.attrs.prop.' + p); };
  function ruleRow(r) {
    const row = el('div', { className: 'mc-attr-row' });
    const part = select(parts.map((p) => [String(p.iid), partName.get(p.iid)]), String(r.part ?? parts[0].iid), t('app.attrs.part'), 'rPart');
    const prop = select(PROP_KEYS.map((k) => [k, propName(k)]), r.prop ? (r.axis ? r.prop + '.' + r.axis : r.prop) : 'size.x', t('app.attrs.prop'), 'rProp');
    const text = input(r.text || '', t('app.attrs.formula'), 'rText', { placeholder: t('app.attrs.formula') });
    row.append(part, prop, text, drop(row));
    ruleBox.append(row);
    return row;
  }
  for (const a of src.attrs?.list || []) attrRow(a);
  for (const r of src.attrs?.rules || []) ruleRow(r);
  const addAttr = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { addAttr: '' }, onclick: () => attrRow({ name: '', kind: 'length', text: '' }).querySelector('input').focus() }, t('app.attrs.add'));
  const addSizes = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { addSizes: '' }, onclick: () => {
    const B = model.bbox(src);
    const have = [...attrBox.children].map((row) => row.querySelector('[data-a-axis]').value);
    AXES.forEach((ax, k) => { if (!have.includes(ax)) attrRow({ name: t('app.attrs.size.' + ax), kind: 'length', text: lengthText(B.max[k] - B.min[k], model.units), axis: ax }); });
  } }, t('app.attrs.add_sizes'));
  const addRule = el('button', { type: 'button', className: 'btn-line btn-sm-cc', dataset: { addRule: '' }, onclick: () => ruleRow({}).querySelector('[data-r-text]').focus() }, t('app.attrs.add_rule'));

  function read() {
    const list = [], seen = new Set();
    for (const row of attrBox.children) {
      const v = (k) => row.querySelector(`[data-a-${k}]`).value.trim();
      const name = v('name');
      if (!name && !v('text')) continue;
      const bad = attrNameProblem(name);
      if (bad) throw new Error(bad);
      if (seen.has(nameKey(name))) throw new Error(t('m3d.attrs.err.twice', { name }));
      seen.add(nameKey(name));
      const kind = v('kind');
      list.push({ name, kind, text: v('text'), label: v('label'), ...(kind === 'choice' ? {} : { min: v('min'), max: v('max') }), ...(kind === 'choice' ? { choices: v('choices').split(',').map((c) => c.trim()).filter(Boolean) } : {}), ...(kind === 'length' && v('axis') ? { axis: v('axis') } : {}) });
    }
    const axes = list.map((a) => a.axis).filter(Boolean);
    if (new Set(axes).size < axes.length) throw new Error(t('m3d.attrs.err.axis_twice'));
    const rules = [...ruleBox.children].map((row) => {
      const [prop, axis] = row.querySelector('[data-r-prop]').value.split('.');
      return { part: Number(row.querySelector('[data-r-part]').value), prop, axis, text: row.querySelector('[data-r-text]').value.trim() };
    }).filter((r) => r.text);
    return cleanAttrs({ list, rules, units: src.attrs?.units || model.units });
  }
  function apply() {
    const attrs = read();
    // a refusal inside the change puts the model back as it was
    model.change(t('app.undo.attrs'), (m) => {
      const def0 = m.context(host.path).def, i = def0.insts.get(iid), s = m.def(src.id);
      if (attrs) s.attrs = attrs; else delete s.attrs;
      rebuildCopies(m, s);
      // the original shows as it was drawn: the selected placement of it gets a copy made from the table
      if (attrs && i.def === s.id) i.def = buildParam(m, s, null, m.uniqueName(baseName(s))).id;
      m.purge();
    });
    print(t('app.attrs.done', { name: src.name }));
    afterHistory();
  }
  dialog(ctx, 'mc-attrs-h2', t('app.attrs.h', { name: src.name }), [
    el('p', { className: 'mc-note mc-dialog-text' }, t('app.attrs.note')),
    ...(src.attrs?.units && src.attrs.units !== model.units ? [el('p', { className: 'mc-note mc-dialog-text' }, t('app.attrs.units', { unit: src.attrs.units }))] : []),
    el('div', { className: 'mc-dialog-text' },
      el('h3', { className: 'mc-h' }, t('app.attrs.list')), attrBox, el('div', { className: 'mc-actions' }, addAttr, addSizes),
      el('h3', { className: 'mc-h' }, t('app.attrs.rules')), ruleBox, el('div', { className: 'mc-actions' }, addRule)),
  ], apply, true);
}

export function optionsDialog(ctx, iid) {
  const { el, t, model, host, print, afterHistory } = ctx;
  const got = target(ctx, iid);
  if (!got?.src.attrs) return;
  const { def, src } = got;
  const own = def.dyn?.values || {};
  const E = (() => { try { return evaluator(model, src, own); } catch { return null; } })();
  const fields = src.attrs.list.map((a, k) => {
    const id = 'mc-opt-' + k, now = own[a.name] ?? a.text;
    const box = a.kind === 'choice'
      ? el('select', { id, className: 'mc-select', dataset: { opt: a.name } }, ...a.choices.map((c) => el('option', { value: c }, c)))
      : el('input', { type: 'text', id, className: 'mc-input', autocomplete: 'off', spellcheck: false, dataset: { opt: a.name, mcNames: '', comma: '' } });
    box.value = a.kind === 'choice' ? a.choices.find((c) => nameKey(c) === nameKey(now)) ?? a.choices[0] : now;
    let note = '';
    try {
      const v = E?.value(a.name);
      if (v?.kind === 'length' && formatLength(v.value, model.units) !== now) note = formatLength(v.value, model.units);
      else if (v?.kind === 'number' && String(v.value) !== now) note = String(+v.value.toPrecision(12));
    } catch { note = ''; }
    return { a, box, shown: box.value, label: el('label', { for: id }, a.label || a.name), cell: note ? el('span', { className: 'mc-inline' }, box, ' = ' + note) : box };
  });
  function apply() {
    const values = {};
    for (const f of fields) {
      const v = f.box.value.trim();
      const usual = f.a.kind === 'choice' ? nameKey(v) === nameKey(f.a.text) : v === f.a.text;
      // an untouched box keeps the text the copy already had (its unit is already written)
      if (v && !usual) values[f.a.name] = f.box.value === f.shown ? v : ownText(f.a.kind, v, model.units);
    }
    if (fields.every((f) => f.box.value === f.shown)) return;
    model.change(t('app.undo.attr_values'), (m) => {
      const i = m.context(host.path).def.insts.get(iid);
      i.def = buildParam(m, m.def(src.id), values, m.uniqueName(baseName(src))).id;
      m.purge();
    });
    print(t('app.attrs.values_done', { name: src.name }));
    afterHistory();
  }
  const dlg = dialog(ctx, 'mc-opt-h2', t('app.attrs.options_h', { name: src.name }), [
    el('div', { className: 'mc-dialog-text mc-props mc-attr-opts' }, ...fields.flatMap((f) => [f.label, f.cell])),
    el('p', { className: 'mc-note mc-dialog-text' }, t('app.attrs.options_note')),
  ], apply);
  dlg.querySelector('input,select')?.focus();
}
