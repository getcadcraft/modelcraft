/* SPDX-License-Identifier: Apache-2.0 */
/**
 * decimal-comma.js — a decimal comma typed in a size box is read as a decimal (MW.1746). The one reader for typed boxes,
 * with PartCraft's rule, except that a sum such as 2,5m-1m is never one number. It holds when the app's language writes
 * decimals with a comma and the setting is on. It does not change how values are shown. Files, scripts and the assistant
 * tools keep the point.
 *
 *   writesComma(lang)      does the language write 2,5 for two and a half
 *   useSetting(() => on)   the app's setting
 *   useSelectOnEntry(() => on)   the app's setting "select the whole value when I enter a size box"
 *   active()               the rule holds now
 *   typed(text)            "2,5" → "2.5": one number with one comma, with or without a unit; anything else as typed
 *   pointed(text, sep)     values typed in one box: each one between the separators goes through typed()
 *   valueText(text)        what was typed in the value box: values apart by ";" or ", ", also inside [ ] and < >
 *   commaRows(text)        a typed table or list, its values apart by spaces, ";" or ", ": each one through typed(); what is in brackets stays
 *   unclearRow(text)       a points box holds a row such as "0,0, 10", which could be three numbers or two
 *   settingValues(text)    "name=value" settings: the rule for the values, the commas between the settings stay
 *   pointWords(key, words) a points box's label and error, with a hint to put spaces between the numbers of a point
 *   says(label)            the label of a box that takes several values, saying ";" goes between them
 *   takesNumber(el)        a number box, or a text box marked inputmode decimal or numeric, or data-comma
 *   mount(where)           every <input> that takes a number, in a document or a panel, reads through typed(). For a module that
 *                          cannot import this one, a list box marked data-comma-rows (nurbs-ui/) or data-comma-settings
 *                          (twin/ui.js) is rewritten with points when it changes
 */
import { locale, t } from './i18n.js';

export function writesComma(lang = locale()) {
  try { return new Intl.NumberFormat(lang).formatToParts(1.5).some((p) => p.type === 'decimal' && p.value === ','); }
  catch { return false; }
}
let setting = () => true, selectOnEntry = () => true;
export const useSetting = (read) => { setting = read; };
export const useSelectOnEntry = (read) => { selectOnEntry = read; };
export const enabled = () => setting() !== false;
export const active = () => enabled() && writesComma();
// An assistant's ui_type (host.js) sets a box and sends its events itself (see mount()). What it wrote is read as written,
// also by what reads it later (a preview's timer, a dialog as it closes), until a person types or presses something.
let scripted = false;
const reading = () => active() && !scripted;

// one number with one comma: after "name =" or "=", a ⌀ or R, a sign; a unit mark after it, or feet and inches written
// together (2,5'-6"). "10, 20", "1,2,3", "max(2,5)" and a sum such as "2,5m-1m" are not.
const MARK = /[A-Za-zµ°%"'′″”’](?:[A-Za-zµ°%"'′″”’²³·.]|\^[23]|[23](?!\d))*/.source;
const FEET = /(?:['′’]-?|ft)\d+(?:\.\d+)?(?:\/\d+)?(?:in(?:ch(?:es)?)?|["″”]|'')?/.source;
const ONE = new RegExp(/^\s*(?:(?:[A-Za-z_]\w*\s*)?=\s*)?(?:[⌀Øø]\s*|[Rr]\s*(?=[\d,]))?[-+−]?\s*(?:\d+)?,\d+(?:[eE][-+]?\d+)?/.source + `(?:\\s*(?:${FEET}|${MARK}))?\\s*$`);
const FLOAT = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/;
export const typed = (text) => (reading() && ONE.test(text) ? String(text).replace(',', '.') : String(text ?? ''));
// a value in a list may keep the comma that follows it: "0,4," is "0.4,"
const word = (w) => (w.endsWith(',') ? typed(w.slice(0, -1)) + ',' : typed(w));

/** `sep` is a regular expression with one group round the separators, so they come back as they were typed. */
export function pointed(text, sep = /(\s*;\s*|,\s+)/) {
  if (!reading()) return String(text ?? '');
  return String(text ?? '').split(sep).map((part, i) => (i % 2 ? part : word(part))).join('');
}
// ";" parts values, and so does a comma with a space after it; "=" and the brackets of a point stay round the number
export function valueText(text) {
  if (!reading()) return String(text ?? '');
  return String(text ?? '').split(/(;|,(?=\s))/).map((part, i) => {
    if (i % 2) return part;
    const [, open, body, close] = part.match(/^(\s*(?:=\s*)?[[<]?\s*)(.*?)(\s*[\]>]?\s*)$/s);
    return open + typed(body) + close;
  }).join('');
}
export function commaRows(text) {
  let depth = 0;   // inside brackets a comma may part a function's arguments: max( 2,5 )
  return String(text ?? '').replace(/[()\n]|[^\s;()]+/g, (w) => {
    if (w === '(') depth++; else if (w === ')') depth--; else if (w === '\n') depth = 0;
    else if (depth <= 0) return word(w);   // "0,5, 360"
    return w;
  });
}
// In a points box two numbers are a point too. So "0,0, 10", which with every comma parting is the point 0 0 10, is not guessed
// to be 0,0 and 10: a row with ", " in it that reads as two numbers, and as three when every comma parts, is refused.
export const unclearRow = (text) => String(text ?? '').split(/[\n;]/).some((row) => {
  const count = (s) => s.split(/[\s,]+/).filter(Boolean).length;
  return /,(?:\s|$)/.test(row.trim()) && count(row) === 3 && count(commaRows(row)) === 2;
});
// "conv1.speed=0,8; station-1.servers=2": only what follows "=" is a number; the ";" goes on as the "," such a list is saved with
export const settingValues = (text) => (reading() ? String(text ?? '').replace(/(=\s*-?\d*),(\d+)(?!\d|[.,]\d)/g, '$1.$2').replace(/;/g, ',') : String(text ?? ''));
// a points box takes ";" between points, so its label and error say how the numbers of one point part
const POINT_KEYS = ['nurbs.ui.points.label', 'nurbs.ui.err.points'];
export const pointWords = (key, words) => (active() && POINT_KEYS.includes(key) ? `${words} ${t('app.input.point_spaces')}` : words);
export const says = (label) => (active() ? `${label} ${t('app.input.semicolon')}` : label);

// ── the boxes ──
// A number box (<input type="number">) cannot be typed with a comma: an English browser drops it, so "2,5" becomes 25.
// While it has the focus it is a text box that answers like a number box; it is a number box again when the focus leaves.
const native = (el) => Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
const routed = new WeakSet();

const isNumberBox = (el) => el?.tagName === 'INPUT' && el.type === 'number';
// a browser set to a comma language shows 2,5 in its number boxes and takes the comma: those are left alone
const browserTakesComma = () => new Intl.NumberFormat().format(1.5).includes(',');
// data-comma marks a box that takes a number or a formula: it keeps the whole keyboard on a touch screen
const isTextSizeBox = (el) => el?.tagName === 'INPUT' && el.type === 'text'
  && (/^(?:decimal|numeric)$/.test(el.getAttribute('inputmode') || '') || el.hasAttribute('data-comma'));
// a one-line list box: it reads through commaRows() while it is typed in too (a formula's preview)
const isListBox = (el) => el?.tagName === 'INPUT' && el.type === 'text' && el.hasAttribute('data-comma-rows');
export const takesNumber = (el) => isNumberBox(el) || isTextSizeBox(el);

/** A text box: its value is read through the rule; what it shows stays as typed. */
function routeText(el) {
  if (routed.has(el)) return;
  routed.add(el);
  const d = native(el);
  const get = () => { const raw = d.get.call(el); return isTextSizeBox(el) ? typed(raw) : isListBox(el) ? commaRows(raw) : raw; };   // a mark may be taken off again
  Object.defineProperty(el, 'value', { configurable: true, get, set: (v) => d.set.call(el, v) });
}

/** One arrow press, by the box's own step, min and max (a text box has no arrows of its own). */
function stepped(el, up) {
  const p = el.ownerDocument.createElement('input');
  p.type = 'number';
  p.min = el.min; p.max = el.max; p.step = el.step === 'any' ? '' : el.step;
  p.value = el.value || '0';
  if (up) p.stepUp(); else p.stepDown();
  return p.value;
}

function numberAsText(el) {
  const d = native(el), inputmode = el.getAttribute('inputmode'), width = el.style.width, px = el.offsetWidth;
  el.type = 'text';
  // the decimal keypad of some phones has no minus: only a box that takes no negative number gets it
  if (!inputmode && parseFloat(el.min) >= 0) el.setAttribute('inputmode', 'decimal');
  if (px) el.style.width = px + 'px';   // style sheets size number boxes by their type
  const read = () => { const s = typed(d.get.call(el)).trim(); return FLOAT.test(s) ? s : ''; };   // as a number box: "" when it is no number
  Object.defineProperties(el, {
    value: { configurable: true, get: read, set: (v) => d.set.call(el, v) },
    valueAsNumber: { configurable: true, get: () => (read() === '' ? NaN : Number(read())), set: (n) => d.set.call(el, Number.isFinite(+n) ? String(+n) : '') },
    validity: { configurable: true, get: () => { const bad = d.get.call(el).trim() !== '' && read() === ''; return { badInput: bad, valid: !bad }; } },
  });
  const key = (e) => {
    if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || el.readOnly) return;
    e.preventDefault();
    d.set.call(el, stepped(el, e.key === 'ArrowUp'));
    fire(el, 'input'); fire(el, 'change');
  };
  // as a number box, it takes no letters or signs of a unit
  const only = (e) => { const s = e.data ?? e.dataTransfer?.getData('text/plain'); if (s && /[^\d.,eE+\-\s]/.test(s)) e.preventDefault(); };
  const leave = () => {
    if (el.ownerDocument.activeElement === el) return;   // the window lost the focus, not the box
    const raw = d.get.call(el), v = read();
    if (v === '' && raw.trim() !== '') return;   // not a number: keep what was typed in view, and read it as none
    el.removeEventListener('focusout', leave);
    el.removeEventListener('keydown', key);
    el.removeEventListener('beforeinput', only);
    delete el.value; delete el.valueAsNumber; delete el.validity;
    el.type = 'number';
    d.set.call(el, v === '' ? '' : String(Number(v)) === v ? v : String(Number(v)));
    if (inputmode === null) el.removeAttribute('inputmode');
    el.style.width = width;
    routed.delete(el);
  };
  routed.add(el);
  el.addEventListener('keydown', key);
  el.addEventListener('beforeinput', only);
  el.addEventListener('focusout', leave);
}

let own = false;   // set while this file sends events itself (a step by the arrow keys): they are the person's doing
const fire = (el, type) => {
  own = true;
  try { el.dispatchEvent(new (el.ownerDocument.defaultView.Event)(type, { bubbles: true })); } finally { own = false; }
};

/** Route every box of a document, or of a panel that can move to its own window, when it takes the focus. */
export function mount(where, { browserComma = browserTakesComma() } = {}) {
  let onArrows = null;   // the number box whose own arrows were pressed: it stays as it is
  let pressed = null;    // the box under the pointer press that is giving the focus
  let caretAt = null;    // where in its text that press fell, read while it was still a number box
  const asNumber = (el) => active() && !browserComma && isNumberBox(el) && !el.readOnly;
  const byPerson = (e) => { if (e.isTrusted !== false) scripted = false; };
  where.addEventListener('pointerdown', (e) => {
    const el = e.target;
    byPerson(e);
    onArrows = pressed = caretAt = null;
    if (!isNumberBox(el)) return;
    const hit = el.ownerDocument.caretPositionFromPoint?.(e.clientX, e.clientY);
    caretAt = hit?.offsetNode === el ? hit.offset : null;
    pressed = el;
    const s = el.ownerDocument.defaultView.getComputedStyle(el), rtl = s.direction === 'rtl';
    // the arrows are 15 px wide, just inside the border and padding, one line of text tall and halfway up; a press anywhere
    // else, give or take a pixel, is a press in the text. The box is measured where it is on screen (Chromium's clientWidth
    // for a number box leaves the padding out; a panel may be zoomed)
    const px = (v) => parseFloat(v) || 0;
    const box = el.getBoundingClientRect(), scale = box.width / el.offsetWidth || 1;
    const edge = px(rtl ? s.borderLeftWidth : s.borderRightWidth) + px(rtl ? s.paddingLeft : s.paddingRight);
    const inward = (rtl ? e.clientX - box.left : box.right - e.clientX) / scale - edge;   // from where the arrows begin
    const line = Math.max(px(s.lineHeight), 1.2 * px(s.fontSize));   // never less than "normal", which is about 1.2
    const middle = (box.height / scale + px(s.borderTopWidth) + px(s.paddingTop) - px(s.borderBottomWidth) - px(s.paddingBottom)) / 2;
    const beyond = Math.abs((e.clientY - box.y) / scale - middle) > line / 2 + 1;   // above or below the arrows
    const finger = e.pointerType === 'touch' || e.pointerType === 'pen';   // a tap meets no arrows
    if (!finger && !beyond && inward >= -1 && inward < 16) onArrows = el;
    else if (el.ownerDocument.activeElement === el && asNumber(el)) {   // pressed again after its arrows
      numberAsText(el);
      const to = caretAt ?? native(el).get.call(el).length;   // a change of type drops the caret at the start
      el.setSelectionRange(to, to);
    }
  }, true);
  where.addEventListener('pointerup', () => { pressed = null; }, true);
  // after its arrows the box is still a number box, with no caret to be read: typing a number starts it again, as after Tab
  where.addEventListener('keydown', (e) => {
    const el = e.target;
    byPerson(e);
    if (!/^[\d.,-]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || !asNumber(el)) return;
    numberAsText(el);
    el.select();   // the key then types over it by itself, so input and change follow as for any typing
  }, true);
  // An "input" event that a script sent. Into the box with the focus it is an assistant typing (host.js ui_type: value, input,
  // change, Enter): read as written from here to the next thing a person does. Into another box it is a layout's info box
  // handing over what was typed there (app-workspace-extras.js): that box is read by the rule.
  where.addEventListener('input', (e) => {
    const el = e.target;
    if (own) return;
    if (e.isTrusted !== false) { scripted = false; return; }
    if (el?.ownerDocument?.activeElement === el) scripted = true;
    else if (active() && isTextSizeBox(el)) routeText(el);
  }, true);
  // before the box's own handler reads it
  where.addEventListener('change', (e) => {
    const el = e.target, rows = el?.hasAttribute?.('data-comma-rows');
    if (!active() || !(rows || el?.hasAttribute?.('data-comma-settings'))) return;
    const d = native(el), was = d.get.call(el), read = rows ? commaRows(was) : settingValues(was);
    if (rows && unclearRow(was)) e.commaUnclear = true;   // nurbs-ui/panel.js takes no points from a row that could be two things
    if (read !== was) d.set.call(el, read);
  }, true);
  where.addEventListener('focusin', (e) => {
    const el = e.target, arrows = onArrows === el, byPointer = pressed === el, at = caretAt;
    onArrows = pressed = null;
    if (!active()) return;
    // a one-line list box and a box of settings say ";" here; a text area of rows says in its own words that a line is one row
    const told = el?.hasAttribute?.('data-comma-settings') || (el?.tagName === 'INPUT' && el.hasAttribute('data-comma-rows'));
    if (told && !el.title) el.title = t('app.input.semicolon');
    if (isNumberBox(el)) {
      if (arrows || browserComma || routed.has(el)) return;
      numberAsText(el);
      // A change of type drops the caret at the start. Pressed with "select the whole value" off, it goes where the press fell.
      if (byPointer && !selectOnEntry()) { const to = at ?? native(el).get.call(el).length; el.setSelectionRange(to, to); return; }
      el.select();
      if (byPointer) {   // the press's own release must not undo that
        const keep = (m) => m.preventDefault();
        el.addEventListener('mouseup', keep, { once: true });
        // if it was released outside, a later release stays free: cancelled on the arrows, they would go on stepping
        el.addEventListener('pointerdown', () => el.removeEventListener('mouseup', keep), { once: true });
      }
    } else if (isTextSizeBox(el) || isListBox(el)) routeText(el);
  }, true);
}
