/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: STEP file content. */
/**
 * step-unit.js — a STEP file in the unit of the model (MW.1740; DOM-free). Every writer here works in millimeters, and a STEP
 * text on its way to another format stays in millimeters. So the unit is the one last step a STEP file takes on its way out: the
 * length unit of the unit context is named anew and every length is written in it. The entities are those of ISO 10303-41
 * (si_unit, conversion_based_unit, measure_with_unit) and -42 (geometry; what a pcurve's two parameters measure follows its
 * surface), in the text form of ISO 10303-21. Numbers are rewritten where they stand: names, ids, colors, directions in space,
 * angles, knots and weights are left as written (a direction drawn on a cylinder or a cone is turned with its parameters).
 * PartCraft has the same writer; keep the two alike.
 *
 *   stepUnitOf(model) → 'mm' | 'cm' | 'm' | 'in' | 'ft'   from model.units: feet-inches is written in inches; yards, miles, mils,
 *        micrometers and kilometers, and everything while the setting keeps millimeters, in millimeters
 *   inUnit(text, unit, { exact }) → { text, unit, why? }   `unit` is what the returned text is in. A text that holds a number this
 *        module cannot say is a length or not is returned as it was: unit 'mm', `why` = that entity's name, or 'text' when it does
 *        not read. A text whose own unit is not the millimeter (already converted, or another program's) is returned as it was: unit
 *        null, why 'unit'. Lengths are written to 15 digits; `exact` (the Surfaces panel's file, read back as exact surfaces) gives
 *        a length more digits where 15 would not read back as the same millimeters
 *   stepUnitPref   the app's setting "STEP files in millimeters" ({ keepMm: () => boolean })
 */

/** Millimeters in one of the units a STEP file is written in. */
export const STEP_UNIT_MM = Object.freeze({ mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 });
const CONVERSION_NAME = { in: 'INCH', ft: 'FOOT' };
const SI_PREFIX = { cm: '.CENTI.', m: '$' };

export const stepUnitPref = { keepMm: () => false };

export function stepUnitOf(model) {
  if (stepUnitPref.keepMm()) return 'mm';
  const u = model?.units;
  return u === 'ft-in' ? 'in' : Object.hasOwn(STEP_UNIT_MM, u) ? u : 'mm';
}

// ------------------------------------------------------------------------------------------------ reading the records

const TOKEN = /\s+|\/\*[\s\S]*?\*\/|('(?:[^']|'')*')|(#\d+)|(!?[A-Za-z_][A-Za-z0-9_-]*)|([+-]?\d+(?:\.\d*)?(?:[Ee][+-]?\d+)?)|(\.[A-Za-z0-9_]+\.|"[0-9A-Fa-f]*"|[$*])|([()=,;])/y;

/** One statement up to its ";" — strings and comments may hold one of their own. Each piece reads one way only, so a text without
 *  ";" fails at once (a comment ends at its first "*\/"; a lazy pattern could end it at any later one and tried them all). */
const STATEMENT = /(?:[^'/;]+(?![^'/;])|'[^']*'|\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\/|\/(?!\*))*;/y;
const LEAD = /(?:\s+|\/\*[\s\S]*?\*\/)*/y;
const ID = /#(\d+)\s*=/y;

/** One instance between "=" (text[from]) and ";" (text[to]) → { parts: [{ name, args }], from, to }; throws when it does not read.
 *  An argument is { n: true, s, e, real } (a number at text[s..e]), { r: '#4' }, an array, { name, args } (a typed value) or {}. */
function readOne(text, from, to) {
  let at = from;
  const fail = () => { throw new Error('unreadable'); };
  const next = () => {
    for (;;) {
      if (at > to) return fail();
      TOKEN.lastIndex = at;
      const m = TOKEN.exec(text);
      if (!m) return fail();
      const s = at;
      at = TOKEN.lastIndex;
      if (m[1] !== undefined) return { k: 'str', s };
      if (m[2] !== undefined) return { k: 'ref', v: m[2], s };
      if (m[3] !== undefined) return { k: 'word', v: m[3], s };
      if (m[4] !== undefined) return { k: 'num', s, e: at, real: m[4].includes('.') };
      if (m[5] !== undefined) return { k: 'other', s };
      if (m[6] !== undefined) return { k: m[6], s };
    }
  };
  const list = () => {   // after "(": the arguments up to the matching ")"
    const out = [];
    for (let t = next(); ; t = next()) {
      if (t.k === ')') return out;
      if (t.k === ',') continue;
      if (t.k === '(') out.push(list());
      else if (t.k === 'num') out.push({ n: true, s: t.s, e: t.e, real: t.real });
      else if (t.k === 'ref') out.push({ r: t.v });
      else if (t.k === 'word') { if (next().k !== '(') fail(); out.push({ name: t.v, args: list() }); }
      else out.push({});
    }
  };
  const parts = [];
  const named = (word) => { if (next().k !== '(') fail(); parts.push({ name: word, args: list() }); };
  let u = next();
  if (u.k === 'word') { named(u.v); u = next(); }
  else if (u.k === '(') {   // a complex instance: (A(…)B(…))
    for (u = next(); u.k === 'word'; u = next()) named(u.v);
    if (u.k !== ')') fail();
    u = next();
  }
  if (u.k !== ';' || u.s !== to || !parts.length) fail();
  return { parts, from, to };
}

/** The DATA instances of a Part 21 text, each read when it is asked for, so a large file is not held twice over.
 *  → { records: { ids(), get(ref), having(word) }, end: where the last ENDSEC starts, last: the highest id } | null. */
function readRecords(text) {
  const spans = new Map();
  let at = 0, end = -1, last = 0;
  for (;;) {
    LEAD.lastIndex = at;
    LEAD.exec(text);
    const s = LEAD.lastIndex;
    if (s >= text.length) break;
    STATEMENT.lastIndex = s;
    if (!STATEMENT.exec(text)) return null;
    at = STATEMENT.lastIndex;
    ID.lastIndex = s;
    const m = ID.exec(text);
    if (m) { spans.set('#' + m[1], [ID.lastIndex, at - 1]); last = Math.max(last, Number(m[1])); }
    else if (text.startsWith('ENDSEC', s)) end = s;
  }
  const get = (ref) => { const sp = spans.get(ref); return sp ? readOne(text, sp[0], sp[1]) : undefined; };
  /** The instances whose text holds a word (read only those). */
  function* having(word) { for (const [ref, [from, to]] of spans) if (text.slice(from, to).includes(word)) yield get(ref); }
  return end < 0 ? null : { records: { ids: () => spans.keys(), get, having }, end, last };
}

const partOf = (rec, name) => rec?.parts.find((p) => p.name === name) || null;
const eachRef = (v, fn) => {
  if (Array.isArray(v)) for (const x of v) eachRef(x, fn);
  else if (v?.r) fn(v.r);
  else if (v?.args) eachRef(v.args, fn);
};
const eachNumber = (v, fn) => {
  if (Array.isArray(v)) for (const x of v) eachNumber(x, fn);
  else if (v?.n) fn(v);
  else if (v?.args) eachNumber(v.args, fn);
};

// ------------------------------------------------------------------------------------------------ what measures a length

/** Which arguments of an entity are lengths (ISO 10303-42). An argument that is a list is a length in every entry. */
const LENGTHS = {
  CARTESIAN_POINT: [1], VECTOR: [2], CIRCLE: [2], ELLIPSE: [2, 3], HYPERBOLA: [2, 3], PARABOLA: [2], CYLINDRICAL_SURFACE: [2], SPHERICAL_SURFACE: [2], CONICAL_SURFACE: [2],
  TOROIDAL_SURFACE: [2, 3], DEGENERATE_TOROIDAL_SURFACE: [2, 3], OFFSET_SURFACE: [2], OFFSET_CURVE_3D: [2],
  BLOCK: [2, 3, 4], RIGHT_CIRCULAR_CYLINDER: [2, 3], RIGHT_CIRCULAR_CONE: [2, 3], SPHERE: [1], TORUS: [2, 3],
  COORDINATES_LIST: [2], CARTESIAN_POINT_LIST_3D: [1],
};
/** Entities whose numbers are never lengths: directions, colors, shares, knots, weights, curve parameters, unit algebra. */
const UNITLESS = new Set(['DIRECTION', 'COLOUR_RGB', 'DIMENSIONAL_EXPONENTS', 'DERIVED_UNIT_ELEMENT', 'SURFACE_STYLE_TRANSPARENT',
  'SURFACE_STYLE_REFLECTANCE_AMBIENT', 'SURFACE_STYLE_REFLECTANCE_AMBIENT_DIFFUSE', 'SURFACE_STYLE_REFLECTANCE_AMBIENT_DIFFUSE_SPECULAR', 'B_SPLINE_CURVE_WITH_KNOTS', 'B_SPLINE_SURFACE_WITH_KNOTS', 'RATIONAL_B_SPLINE_CURVE',
  'RATIONAL_B_SPLINE_SURFACE', 'TRIMMED_CURVE']);
const MILLIMETRE = /SI_UNIT\s*\(\s*\.MILLI\.\s*,\s*\.METRE\.\s*\)/;
const MEASURE = /MEASURE_WITH_UNIT$|^MEASURE_REPRESENTATION_ITEM$/;

/** What the two parameters of a surface are multiplied by when lengths are multiplied by k; null = not known. */
function surfaceFactors(records, ref, k, depth = 0) {
  const rec = records.get(ref);
  if (!rec || depth > 4) return null;
  const is = (...names) => names.some((n) => partOf(rec, n));
  if (is('PLANE')) return [k, k];
  if (is('CYLINDRICAL_SURFACE', 'CONICAL_SURFACE')) return [1, k];   // an angle round the axis, a length along it
  // two angles, knots, or multiples of a vector that is itself scaled
  if (is('SPHERICAL_SURFACE', 'TOROIDAL_SURFACE', 'DEGENERATE_TOROIDAL_SURFACE', 'SURFACE_OF_REVOLUTION', 'SURFACE_OF_LINEAR_EXTRUSION',
    'B_SPLINE_SURFACE', 'B_SPLINE_SURFACE_WITH_KNOTS', 'BEZIER_SURFACE', 'UNIFORM_SURFACE', 'QUASI_UNIFORM_SURFACE')) return [1, 1];
  const on = partOf(rec, 'OFFSET_SURFACE') || partOf(rec, 'RECTANGULAR_TRIMMED_SURFACE') || partOf(rec, 'CURVE_BOUNDED_SURFACE');   // as its basis
  return on ? surfaceFactors(records, on.args[1]?.r, k, depth + 1) : null;
}

// ------------------------------------------------------------------------------------------------ the one unit writer

/** A number as Part 21 writes a REAL: a point always, E for the exponent. `digits` 0 = every digit it has. */
const real = (v, digits = 15) => {
  const s = String(digits ? Number(v.toPrecision(digits)) : v);
  return s.includes('e') ? s.toUpperCase().replace(/^(-?\d+)E/, '$1.E') : s.includes('.') ? s : s + '.';
};

export function inUnit(text, unit = 'mm', { exact = false } = {}) {
  const mm = STEP_UNIT_MM[unit];
  if (!mm || mm === 1) return { text, unit: 'mm' };
  try { return rewritten(text, unit, mm, exact); } catch { return { text, unit: 'mm', why: 'text' }; }
}

function rewritten(text, unit, mm, exact) {
  const asIs = (why, u = 'mm') => ({ text, unit: u, why });
  const read = readRecords(text);
  if (!read) return asIs('text');
  const { records, end, last } = read;
  const edits = [];   // [from, to, new text]
  const write = (num, value, digits) => edits.push([num.s, num.e, real(value, digits)]);
  // A length in the new unit, at 15 digits, so a typed size stays as typed. `exact`: every digit where 15 would not read back as the
  // same number of millimeters, for readers that rounding can trip (nurbs/step.js lost a face over a seam point off in the 16th
  // digit until it made a flat trim loop flat; another copy of it may not do that yet)
  const length = (num) => {
    const x = Number(text.slice(num.s, num.e)), v = x / mm;
    write(num, v, exact && Number(v.toPrecision(15)) * mm !== x ? 0 : 15);
  };

  // ---- the length units the unit contexts name; each must be the millimeter, as our writers write it
  const units = new Set();
  for (const rec of records.having('GLOBAL_UNIT_ASSIGNED_CONTEXT')) {
    const g = partOf(rec, 'GLOBAL_UNIT_ASSIGNED_CONTEXT');
    if (g) eachRef(g.args, (r) => { if (partOf(records.get(r), 'LENGTH_UNIT')) units.add(r); });
  }
  if (!units.size) return asIs('unit', null);
  for (const u of units) {
    const si = partOf(records.get(u), 'SI_UNIT');
    if (!si || !MILLIMETRE.test(text.slice(records.get(u).from, records.get(u).to))) return asIs('unit', null);
  }

  // ---- curves drawn on surfaces (pcurves): their points are in the surface's own two parameters, not in space
  const flat = new Map();   // id of a 2D record → [ku, kv]
  const used = new Set();   // the definitional representations a pcurve names
  for (const rec of records.having('PCURVE')) {
    const pc = partOf(rec, 'PCURVE') || partOf(rec, 'DEGENERATE_PCURVE');
    if (!pc) continue;
    const def = pc.args[2]?.r, drawn = partOf(records.get(def), 'DEFINITIONAL_REPRESENTATION');
    const f = drawn && surfaceFactors(records, pc.args[1]?.r, 1 / mm);
    if (!f) return asIs('PCURVE');
    used.add(def);
    const stack = [];
    eachRef(drawn.args[1], (r) => stack.push(r));
    while (stack.length) {
      const r = stack.pop(), had = flat.get(r);
      if (had) { if (had[0] !== f[0] || had[1] !== f[1]) return asIs('PCURVE'); continue; }
      flat.set(r, f);
      for (const p of records.get(r)?.parts || []) eachRef(p.args, (x) => stack.push(x));
    }
  }

  for (const id of records.ids()) {
    const rec = records.get(id), two = flat.get(id);
    if (two) {   // in the parameters of a surface
      const [ku, kv] = two;
      if (ku === 1 && kv === 1) continue;
      for (const p of rec.parts) {
        const pair = (list) => Array.isArray(list) && list.length === 2 && list[0]?.n && list[1]?.n ? [Number(text.slice(list[0].s, list[0].e)), Number(text.slice(list[1].s, list[1].e))] : null;
        if (p.name === 'CARTESIAN_POINT') {
          const v = pair(p.args[1]);
          if (!v) return asIs('PCURVE');
          write(p.args[1][0], v[0] * ku); write(p.args[1][1], v[1] * kv);
        } else if (p.name === 'DIRECTION') {
          const v = pair(p.args[1]);
          if (!v) return asIs('PCURVE');
          if (ku === kv) continue;   // the same turn
          const x = v[0] * ku, y = v[1] * kv, len = Math.hypot(x, y);
          if (!(len > 0)) return asIs('PCURVE');
          write(p.args[1][0], x / len); write(p.args[1][1], y / len);
        } else if (p.name === 'CIRCLE' || p.name === 'ELLIPSE' || p.name === 'HYPERBOLA' || p.name === 'PARABOLA') {
          if (ku !== kv) return asIs('PCURVE');
          for (const i of LENGTHS[p.name]) eachNumber(p.args[i], (n) => write(n, Number(text.slice(n.s, n.e)) * ku));
        } else if (p.name === 'TRIMMED_CURVE' || (!UNITLESS.has(p.name) && p.name !== 'VECTOR')) {
          // a VECTOR keeps its magnitude: a curve on a surface need not run in step with the curve in space
          let numbers = p.name === 'TRIMMED_CURVE';
          eachNumber(p.args, (n) => { if (n.real) numbers = true; });
          if (numbers) return asIs(p.name);
        }
      }
      continue;
    }
    if (partOf(rec, 'DEFINITIONAL_REPRESENTATION') && !used.has(id)) return asIs('DEFINITIONAL_REPRESENTATION');

    // ---- in space. A measure carries its unit: only those in the context's unit change
    const measure = rec.parts.find((p) => MEASURE.test(p.name));
    let ours = true, measured = null;
    if (measure) {
      const all = rec.parts.flatMap((p) => p.args);
      eachRef(all, (r) => { if (units.has(r)) measured = r; });
      let other = false;
      eachRef(all, (r) => { if (!units.has(r) && records.get(r)?.parts.some((p) => /_UNIT$/.test(p.name))) other = true; });
      ours = !other;
    }
    for (const p of rec.parts) {
      if (p.name === 'RECTANGULAR_TRIMMED_SURFACE') {   // (name, basis, u1, u2, v1, v2, …): in the basis surface's parameters
        const f = surfaceFactors(records, p.args[1]?.r, 1 / mm);
        if (!f) return asIs(p.name);
        for (const i of [2, 3, 4, 5]) { const k = f[i < 4 ? 0 : 1]; if (k !== 1) eachNumber(p.args[i], (n) => write(n, Number(text.slice(n.s, n.e)) * k)); }
        continue;
      }
      if (p.name === 'DERIVED_UNIT_ELEMENT' && units.has(p.args[0]?.r)) return asIs('DERIVED_UNIT');   // an area or a volume in our unit
      const at = LENGTHS[p.name];
      if (at) {
        if (p.name === 'CARTESIAN_POINT' && p.args[1]?.length === 2) return asIs('CARTESIAN_POINT');
        for (const i of at) eachNumber(p.args[i], length);
        continue;
      }
      let unknown = false;
      const look = (v, typed) => {
        if (Array.isArray(v)) { for (const x of v) look(x, typed); return; }
        if (v?.args) { look(v.args, v.name); return; }
        if (!v?.n) return;
        if (typed && /LENGTH_MEASURE$/.test(typed)) { if (ours) length(v); return; }
        if (!v.real) return;
        if (typed && /(_MEASURE|^PARAMETER_VALUE)$/.test(typed)) return;   // an angle, a ratio, a mass
        if (measure) { if (measured) length(v); return; }   // OpenCASCADE writes a bare 25.4
        if (!UNITLESS.has(p.name)) unknown = true;
      };
      look(p.args, null);
      if (unknown) return asIs(p.name);
    }
  }

  // ---- the unit itself: a new prefix, or a conversion-based unit on a millimeter of its own
  let n = last;
  const extra = [];
  const add = (s) => { extra.push(`#${++n}=${s};`); return '#' + n; };
  let base = null, dim = null;
  for (const u of units) {
    const rec = records.get(u);
    if (SI_PREFIX[unit]) {
      const body = text.slice(rec.from, rec.to), m = /(SI_UNIT\s*\(\s*)\.MILLI\./.exec(body);
      const s = rec.from + m.index + m[1].length;
      edits.push([s, s + '.MILLI.'.length, SI_PREFIX[unit]]);
      continue;
    }
    base ||= add('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))');
    dim ||= add('DIMENSIONAL_EXPONENTS(1.,0.,0.,0.,0.,0.,0.)');
    const size = add(`LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(${real(mm)}),${base})`);
    edits.push([rec.from, rec.to, `(CONVERSION_BASED_UNIT('${CONVERSION_NAME[unit]}',${size})LENGTH_UNIT()NAMED_UNIT(${dim}))`]);
  }
  if (extra.length) edits.push([end, end, extra.join('\n') + '\n']);

  edits.sort((a, b) => a[0] - b[0]);
  const out = [];
  let from = 0;
  for (const [s, e, v] of edits) { out.push(text.slice(from, s), v); from = e; }
  out.push(text.slice(from));
  return { text: out.join(''), unit };
}
