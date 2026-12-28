/* SPDX-License-Identifier: Apache-2.0 */
/**
 * soft/formula.js — a soft shape typed as a formula in x, y, z. No DOM. Our own small reader: the text is read into a tree of
 * closures; nothing a person typed (or a file carries) is ever run as program text, and it can reach only its own x, y, z and
 * parameters. It is total: no loops or assignments, and length, depth and size are bounded.
 *
 *   numbers · x y z · pi · named parameters · + - * / ^ · brackets
 *   sin cos tan abs sqrt exp log floor (1) · min max (2 or more) · mod pow (2) · clamp mix smoothstep (3)
 *   length(x, y, z) · noise(x, y, z) (-1 to 1, the noise the Displace modifier uses)
 *
 *   readFormula(text) → {ok: true, names: [parameter], make(values) → f(x, y, z)} | {ok: false, error: {code, pos, name}}
 *       pos = the character (from 1) where it went wrong; codes: empty long deep big char number end expected unknown args names
 *   starter(id, s) → {expr, scale, params: [{name, value, min, max}]} for a box of half side s;  STARTERS = the ids
 */
import { noise3 } from '../mesh/modifiers.js';

export const LIMITS = Object.freeze({ length: 1000, depth: 40, nodes: 400, names: 12 });
const HUGE = 1e30;

const F1 = new Map([['sin', Math.sin], ['cos', Math.cos], ['tan', Math.tan], ['abs', Math.abs], ['sqrt', Math.sqrt], ['exp', Math.exp], ['log', Math.log], ['floor', Math.floor]]);
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const F3 = new Map([
  ['clamp', clamp],
  ['mix', (a, b, t) => a + (b - a) * t],
  ['smoothstep', (a, b, v) => { const t = clamp((v - a) / (b - a || 1e-30), 0, 1); return t * t * (3 - 2 * t); }],
  ['length', (a, b, c) => Math.sqrt(a * a + b * b + c * c)],
  ['noise', (a, b, c) => (Math.abs(a) < 1e9 && Math.abs(b) < 1e9 && Math.abs(c) < 1e9 ? noise3(a, b, c, 1) : 0)],
]);
const F2 = new Map([['mod', (a, b) => (b === 0 ? 0 : a - b * Math.floor(a / b))], ['pow', Math.pow]]);
const MANY = new Map([['min', Math.min], ['max', Math.max]]);
export const isReserved = (n) => n === 'x' || n === 'y' || n === 'z' || n === 'pi' || F1.has(n) || F2.has(n) || F3.has(n) || MANY.has(n);
export const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,23}$/;

class Bad extends Error { constructor(code, pos, name = '') { super(code); this.code = code; this.pos = pos; this.who = name; } }

export function readFormula(text) {
  const src = typeof text === 'string' ? text : '';
  if (!src.trim()) return { ok: false, error: { code: 'empty', pos: 1, name: '' } };
  if (src.length > LIMITS.length) return { ok: false, error: { code: 'long', pos: LIMITS.length + 1, name: '' } };
  let at = 0, nodes = 0, depth = 0;
  const names = [];
  const space = () => { while (at < src.length && ' \t\r\n'.includes(src[at])) at++; };
  const peek = () => { space(); return src[at] || ''; };
  const need = (ch) => { if (peek() !== ch) throw new Bad('expected', at + 1, ch); at++; };
  const node = (f) => { if (++nodes > LIMITS.nodes) throw new Bad('big', at + 1); return f; };
  const deeper = () => { if (++depth > LIMITS.depth) throw new Bad('deep', at + 1); };

  // each f takes (x, y, z, p): p = the parameters' values, in the order of `names`
  // (a long chain of + or * nests as deep as it is long: bounded by LIMITS.nodes)
  function sum() {
    let a = product();
    for (;;) {
      const op = peek();
      if (op !== '+' && op !== '-') return a;
      at++;
      const l = a, r = product();
      a = node(op === '+' ? (x, y, z, p) => l(x, y, z, p) + r(x, y, z, p) : (x, y, z, p) => l(x, y, z, p) - r(x, y, z, p));
    }
  }
  function product() {
    let a = unary();
    for (;;) {
      const op = peek();
      if (op !== '*' && op !== '/') return a;
      at++;
      const l = a, r = unary();
      a = node(op === '*' ? (x, y, z, p) => l(x, y, z, p) * r(x, y, z, p) : (x, y, z, p) => l(x, y, z, p) / r(x, y, z, p));
    }
  }
  function unary() {
    const op = peek();
    if (op === '-' || op === '+') {
      at++; deeper();
      const a = unary();
      depth--;
      return op === '+' ? a : node((x, y, z, p) => -a(x, y, z, p));
    }
    return power();
  }
  function power() {
    const a = atom();
    if (peek() !== '^') return a;
    at++; deeper();
    const b = unary();
    depth--;
    return node((x, y, z, p) => Math.pow(a(x, y, z, p), b(x, y, z, p)));
  }
  function atom() {
    const c = peek(), start = at;
    if (c === '(') {
      at++; deeper();
      const a = sum();
      need(')'); depth--;
      return a;
    }
    if (/[0-9.]/.test(c)) {
      const m = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(at));
      const v = m ? Number(m[0]) : NaN;
      if (!Number.isFinite(v)) throw new Bad('number', start + 1);
      at += m[0].length;
      return node(() => v);
    }
    if (/[A-Za-z_]/.test(c)) {
      const word = /^[A-Za-z0-9_]+/.exec(src.slice(at))[0];
      at += word.length;
      if (word === 'x') return node((x) => x);
      if (word === 'y') return node((x, y) => y);
      if (word === 'z') return node((x, y, z) => z);
      if (word === 'pi') return node(() => Math.PI);
      if (peek() === '(') return call(word, start);
      if (isReserved(word)) throw new Bad('expected', at + 1, '(');
      if (!NAME_RE.test(word)) throw new Bad('unknown', start + 1, word.slice(0, 24));
      let i = names.indexOf(word);
      if (i < 0) {
        if (names.length >= LIMITS.names) throw new Bad('names', start + 1, word);
        i = names.push(word) - 1;
      }
      return node((x, y, z, p) => p[i]);
    }
    throw new Bad(c ? 'char' : 'end', at + 1, c);
  }
  function call(word, start) {
    if (!(F1.has(word) || F2.has(word) || F3.has(word) || MANY.has(word))) throw new Bad('unknown', start + 1, word.slice(0, 24));
    at++; deeper();
    const args = [sum()];
    while (peek() === ',') {
      at++;
      if (args.length >= 16) throw new Bad('args', start + 1, word);
      args.push(sum());
    }
    need(')'); depth--;
    const want = F1.has(word) ? 1 : F2.has(word) ? 2 : F3.has(word) ? 3 : 0;
    if (want ? args.length !== want : args.length < 2) throw new Bad('args', start + 1, word);
    const [a, b, c] = args;
    if (want === 1) { const f = F1.get(word); return node((x, y, z, p) => f(a(x, y, z, p))); }
    if (want === 2) { const f = F2.get(word); return node((x, y, z, p) => f(a(x, y, z, p), b(x, y, z, p))); }
    if (want === 3) { const f = F3.get(word); return node((x, y, z, p) => f(a(x, y, z, p), b(x, y, z, p), c(x, y, z, p))); }
    const f = MANY.get(word);
    return node(args.reduce((l, r) => (l ? (x, y, z, p) => f(l(x, y, z, p), r(x, y, z, p)) : r), null));
  }

  let tree;
  try {
    tree = sum();
    if (peek()) throw new Bad('char', at + 1, src[at]);
  } catch (e) {
    if (!(e instanceof Bad)) return { ok: false, error: { code: 'deep', pos: at + 1, name: '' } };
    return { ok: false, error: { code: e.code, pos: e.pos, name: e.who } };
  }
  return {
    ok: true,
    names,
    make(values = []) {
      const p = Float64Array.from(names, (n, i) => (Number.isFinite(values[i]) ? values[i] : 0));
      // never NaN or endless: what cannot be worked out is empty space
      return (x, y, z) => { const v = tree(x, y, z, p); return v > HUGE ? HUGE : v < -HUGE ? -HUGE : v === v ? v : HUGE; };
    },
  };
}

const par = (name, value, min, max) => ({ name, value, min, max });
const round = (v) => Number(v.toPrecision(3));
/** The ready formulas; every length follows the box's half side s. */
const READY = {
  ball: (s) => ({ expr: 'length(x, y, z) - r', scale: 1, params: [par('r', round(s * 0.8), 0, round(s))] }),
  waves: (s) => ({ expr: 'z - a * sin(x * k) * cos(y * k)', scale: 0.5, params: [par('a', round(s * 0.2), 0, round(s * 0.6)), par('k', round(4 / s), round(1 / s), round(10 / s))] }),
  gyroid: (s) => ({ expr: 'abs(sin(x*k)*cos(y*k) + sin(y*k)*cos(z*k) + sin(z*k)*cos(x*k)) - t', scale: round(s / 6), params: [par('k', round(Math.PI * 1.5 / s), round(1 / s), round(8 / s)), par('t', 0.5, 0.15, 1.2)] }),
  schwarz: (s) => ({ expr: 'abs(cos(x*k) + cos(y*k) + cos(z*k)) - t', scale: round(s / 6), params: [par('k', round(Math.PI * 1.5 / s), round(1 / s), round(8 / s)), par('t', 0.6, 0.2, 1.5)] }),
  rough: (s) => ({ expr: 'length(x, y, z) - r + a * noise(x * k, y * k, z * k)', scale: 0.6, params: [par('r', round(s * 0.7), 0, round(s)), par('a', round(s * 0.15), 0, round(s * 0.4)), par('k', round(3 / s), round(1 / s), round(10 / s))] }),
  column: (s) => ({ expr: 'max(abs(x*cos(z*turn) - y*sin(z*turn)), abs(x*sin(z*turn) + y*cos(z*turn))) - w', scale: 0.6, params: [par('w', round(s * 0.4), 0, round(s * 0.7)), par('turn', round(1.5 / s), 0, round(5 / s))] }),
  terraces: (s) => ({ expr: 'z - floor(noise(x*k, y*k, 0.5) * n) / n * h', scale: 0.5, params: [par('k', round(1.5 / s), round(0.5 / s), round(5 / s)), par('h', round(s * 0.7), 0, round(s)), par('n', 4, 1, 12)] }),
};
export const STARTERS = Object.freeze(Object.keys(READY));
export const starter = (id, s) => (Object.hasOwn(READY, id) ? READY[id] : READY.ball)(s);
