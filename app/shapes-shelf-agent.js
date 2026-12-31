/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — tool names, descriptions and results are read by the assistant program, not shown to the person. */
/**
 * shapes-shelf-agent.js (0.16 MW.1438): the assistant tools for the Shapes shelf, registered by agents.js. DOM-free.
 *
 *   shelfShape(model, iid)     {inst, def, id, sizes} when placement iid of the model is a shelf shape still as its recipe
 *                              made it, else null
 *   shapeInfo(model, iid)      {shape, fields} for model_describe, or null
 *   shapeList(unit)            every recipe with its fields, units, limits and choices
 *   addShape(model, a, unit)   / resizeShape(model, a, unit): call inside model.change
 *   shelfTools(ctx)            the three tool definitions
 */
import { SHAPES, clampSizes, makeShape, wholeSizes, shapeProblem } from './shapes-shelf.js';
import { shWord, problemWords } from './shapes-shelf-words.js';
import { shapeMesh, recipeOf, meshSig } from './shapes-shelf-place.js';
import { startSizes } from './shapes-shelf-extra.js';
import { markCutter } from './shapes-shelf-cut.js';
import { wholeScale, wholeType, remake } from './shapes-shelf-resize.js';
import { isStacked } from './model.js';
import { mmul, translation, invert } from './vec.js';
import { parseLength, formatLength } from './units.js';
import { t } from './i18n.js';

const byId = new Map(SHAPES.map((s) => [s.id, s]));
// the names the shelf shows for these, where the recipe's own are short codes
const STUD_NAMES = { nx: 'across', ny: 'along', bscale: 'scale' };
const ALIAS = { arrow: { headl: 'headLength' }, doubleArrow: { headl: 'headLength' }, egg: { split: 'splitHeight', toothd: 'toothDepth', basew: 'baseWidth', holed: 'holeDiameter' }, studBrick: STUD_NAMES, studHoles: STUD_NAMES, studUnder: STUD_NAMES, studsOnly: STUD_NAMES, curvedArrow: { shaft: 'shaftWidth', headw: 'headWidth', headl: 'headLength' }, houseRoof: { walllength: 'wallLength', wallwidth: 'wallWidth', roofpitch: 'pitch', eaves: 'thickness', upperpitch: 'upperPitch', breakat: 'break', hipped: 'hippedPart', seatdepth: 'seatDepth', seatclear: 'seatClearance' } };
const fieldName = (id, k) => ALIAS[id]?.[k] || k;
const choiceName = (k, c) => (k === 'kind' ? c.replace(/kind$/, '') : k === 'bscale' ? c.replace(/^x(\d+)$/, '$1x') : c === 'halfhip' ? 'half-hip' : c === 'straightedge' ? 'straight' : c);
const kind = (p) => (p.choices ? 'choice' : p.angle ? 'angle' : p.int ? 'count' : !p.len && p.max <= 1 ? 'ratio' : 'length');
const title = (id) => shWord('sh.shape.' + id.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()));

/** A length as text in the model's unit, in mm where that would round it. */
function text(v, unit) {
  const s = formatLength(v, unit), back = parseLength(s, unit);
  return back === null || Math.abs(back - v) > 1e-9 ? +(v * 1000).toFixed(4) + ' mm' : s;
}
const value = (id, p, v, unit) => (p.choices ? choiceName(p.k, p.choices[v]) : p.auto && !v ? 'auto' : kind(p) === 'length' ? text(v, unit) : v);
const values = (id, sizes, unit) => Object.fromEntries(byId.get(id).params.map((p) => [fieldName(id, p.k), value(id, p, sizes[p.k], unit)]));

export function shapeList(unit) {
  return SHAPES.map((s) => ({
    shape: s.id, group: s.group, name: title(s.id), ...(s.cutter ? { cutter: true } : {}),
    fields: s.params.map((p) => {
      const u = kind(p);
      return { field: fieldName(s.id, p.k), type: u, default: value(s.id, p, p.def, unit),
        ...(p.choices ? { choices: p.choices.map((c) => choiceName(p.k, c)) } : u === 'length' ? { min: text(p.min, unit), max: text(p.max, unit) } : { min: p.min, max: p.max }),
        ...(p.auto ? { auto: true } : {}), ...(p.angle ? { unit: 'degrees' } : {}), ...(s.whole?.[p.k] ? { wholeCount: true } : {}) };
    }),
  }));
}

/** The fields an assistant gave, over `from`, as recipe sizes; a field or a value the shelf would not take is refused. */
function readFields(id, fields, from, unit) {
  const s = byId.get(id), out = { ...from }, given = [];
  for (const [name, v] of Object.entries(fields || {})) {
    const p = s.params.find((q) => fieldName(id, q.k) === name);
    if (!p) throw new Error('"' + name + '" is not a field of ' + id + '. Its fields: ' + s.params.map((q) => fieldName(id, q.k)).join(', ') + '.');
    let n;
    if (p.choices) {
      n = typeof v === 'number' ? v : p.choices.findIndex((c, i) => [c, choiceName(p.k, c), String(i)].includes(String(v).toLowerCase()) || [c, choiceName(p.k, c)].includes(String(v)));
      if (!Number.isInteger(n) || n < 0 || n >= p.choices.length) throw new Error(name + ' is one of ' + p.choices.map((c) => choiceName(p.k, c)).join(', ') + '.');
    } else {
      const u = kind(p), str = String(v).trim();
      if (p.auto && str.toLowerCase() === 'auto') n = 0;
      else if (u === 'length') n = parseLength(str, unit);
      else if (u === 'ratio') n = str.endsWith('%') ? Number(str.slice(0, -1)) / 100 : Number(str || NaN);
      else if (u === 'angle') n = Number(str.replace(/\s*(°|deg(rees)?)$/i, '') || NaN);
      else n = Number(str || NaN);
      if (n === null || !Number.isFinite(n) || (p.int && !Number.isInteger(n))) throw new Error(name + ': "' + v + '" is not ' + (u === 'length' ? 'a length.' : p.int ? 'a whole number.' : 'a number.'));
      if (!(p.auto && n === 0) && (n < p.min - 1e-12 || n > p.max + 1e-12)) throw new Error(name + ' goes from ' + (u === 'length' ? text(p.min, unit) + ' to ' + text(p.max, unit) : p.min + ' to ' + p.max) + '.');
    }
    out[p.k] = n;
    given.push(p);
  }
  const sizes = clampSizes(id, out);
  for (const p of given) if (Math.abs(sizes[p.k] - out[p.k]) > 1e-9) throw new Error(fieldName(id, p.k) + (s.limits ? ' is held at ' + value(id, p, sizes[p.k], unit) + ' by the other sizes.' : ' is fixed at ' + value(id, p, sizes[p.k], unit) + ' for this kind.'));
  const bad = shapeProblem(id, sizes);
  if (bad) throw new Error(problemWords(bad, (v) => text(Math.ceil(v * 1e4) / 1e4, unit)));
  return sizes;
}

export function shelfShape(model, iid) {
  const inst = model.root.insts.get(iid), d = inst && model.def(inst.def), sh = d?.shape;
  if (!sh || !byId.has(sh.id) || !d.mesh || isStacked(d) || d.mods?.length || d.curve || meshSig(d.mesh) !== sh.sig) return null;
  return { inst, def: d, id: sh.id, sizes: sh.sizes };
}
export function shapeInfo(model, iid, unit = model.units || 'm') {
  const q = shelfShape(model, iid);
  return q ? { shape: q.id, fields: values(q.id, clampSizes(q.id, q.sizes), unit) } : null;
}

const colLen = (m, j) => Math.hypot(m[4 * j], m[4 * j + 1], m[4 * j + 2]);
/** A placed shelf shape's lengths along its own axes. */
function extent(model, q) {
  const b = q.def.mesh.bounds();
  return [0, 1, 2].map((j) => (b.max[j] - b.min[j]) * colLen(q.inst.m, j));
}
const answer = (model, iid, unit) => {
  const q = shelfShape(model, iid);
  if (!q) return { id: iid };
  return { id: iid, shape: q.id, made: values(q.id, q.sizes, unit), size: extent(model, q).map((v) => text(v, unit)) };
};
const madeLine = (model, iid) => {
  const q = shelfShape(model, iid);
  return q && q.sizes.plates !== undefined && wholeSizes(q.id) ? { line: 'made again as ' + q.sizes.nx + ' × ' + q.sizes.ny + ' studs, ' + q.sizes.plates + (q.sizes.plates === 1 ? ' plate' : ' plates') } : {};
};

export function addShape(model, { shape, fields, at, name }, unit) {
  if (!byId.has(shape)) throw new Error('There is no shelf shape "' + shape + '" (shapes_list lists them).');
  let kept = null;
  try { kept = globalThis.localStorage; } catch { /* no store: the usual fit */ }
  const sizes = readFields(shape, fields, startSizes(shape, kept), unit);
  const p = [0, 1, 2].map((i) => (at && at.length > i ? parseLength(String(at[i]), unit) : 0));
  if (p.some((v) => v === null || !Number.isFinite(v))) throw new Error('at is [x, y] or [x, y, z] in lengths.');
  const d = model.newMeshDef(shapeMesh(makeShape(shape, sizes)), name || title(shape));
  d.shape = recipeOf(shape, sizes, d.mesh);
  const iid = model.place(model.root, d.id, translation(p));
  markCutter(model, model.root, iid, shape);
  return { ...answer(model, iid, unit), ...madeLine(model, iid) };
}

export function resizeShape(model, { id, fields, size, factors }, unit) {
  let q = shelfShape(model, id);
  if (!q) throw new Error(model.root.insts.has(id) ? id + ' is not a shelf shape that can be made again (it was not added from the shelf, or its geometry was edited since).' : 'There is no group or component ' + id + ' in the model (model_describe lists them).');
  if ([fields, size, factors].filter((v) => v !== undefined).length !== 1) throw new Error('Give one of fields, size or factors.');
  const whole = !!wholeSizes(q.id), at = q.inst.m.slice(12, 15);
  const S = (f) => [f[0], 0, 0, 0, 0, f[1], 0, 0, 0, 0, f[2], 0, 0, 0, 0, 1];
  if (fields !== undefined) {
    const sizes = readFields(q.id, fields, q.sizes, unit);
    remake(model, { inst: q.inst, d: q.def, id: q.id }, sizes, q.inst.m.slice());
  } else if (size !== undefined) {
    const want = ['x', 'y', 'z'].map((k) => (size[k] === undefined ? null : parseLength(String(size[k]), unit)));
    if (want.every((v) => v === null) || want.some((v, i) => size['xyz'[i]] !== undefined && !(v > 0))) throw new Error('size is {x, y, z} with one or more lengths above zero.');
    want.forEach((v, axis) => {
      if (v === null) return;
      q = shelfShape(model, id);
      if (whole) {
        if (!wholeType(model, model.root, id, axis, v)) throw new Error('This shape has no count along ' + 'xyz'[axis] + '.');
      } else {
        const f = [1, 1, 1];
        f[axis] = v / extent(model, q)[axis];
        q.inst.m = mmul(q.inst.m, S(f));
      }
    });
  } else {
    const f = typeof factors === 'number' ? [factors, factors, factors] : factors;
    if (!f.every((v) => v > 0 && Number.isFinite(v))) throw new Error('factors are above zero.');
    if (whole) {
      wholeScale(model, model.root, id, mmul(q.inst.m, mmul(S(f), invert(q.inst.m))));
      const inst = model.root.insts.get(id), m = inst.m.slice();
      [m[12], m[13], m[14]] = at;   // the middle of the base stays
      inst.m = m;
    } else q.inst.m = mmul(q.inst.m, S(f));
  }
  const scaled = !whole && fields === undefined ? { note: 'The shape is scaled; its field values are unchanged.' } : {};
  return { ...answer(model, id, unit), ...madeLine(model, id), ...scaled, asked: fields !== undefined ? { fields } : size !== undefined ? { size } : { factors } };
}

export function shelfTools({ model, edit, PREFIX }) {
  const unit = () => model.units || 'm';
  const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
  const lenAny = { anyOf: [{ type: 'number' }, { type: 'string', minLength: 1, maxLength: 40 }] };
  const fields = { type: 'object', description: 'Field values by the names shapes_list gives; lengths in the display unit or text with a unit. A studded brick: across and along (studs), plates, kind, scale, fit. studHoles, studUnder and studsOnly take across, along, scale, fit.' };
  return [
    { name: 'shapes_list', group: 'read', title: 'List shelf shapes', description: 'Every shape of the Shapes shelf with its fields: type (length, count, ratio or choice), default, limits and choices. shape_add takes them.',
      run: async () => ({ units: unit(), shapes: shapeList(unit()) }) },
    { name: 'shape_add', group: 'edit', rollbackPreview: true, title: 'Add a shelf shape', description: 'Add a shape of the Shapes shelf (shapes_list) standing on `at`, with field values (the rest keep their defaults). The pieces shapes_list marks cutter (studHoles, studUnder) are placed as holes: move one against a solid and subtract it, or group the two. A studded brick comes in whole studs and plates; with no fit given it starts from the fit this browser keeps for new bricks (0.1 mm unless the person changed it). One undo step. → the new id and the sizes made.',
      inputSchema: obj({ shape: { description: 'The shelf shape\'s name, from shapes_list (studBrick is the studded brick).', type: 'string', maxLength: 60 }, fields, at: { description: 'Where the middle of its base stands, [x, y] or [x, y, z] in the display unit (default the origin).', type: 'array', items: lenAny, minItems: 2, maxItems: 3 }, name: { description: 'Name of the new shape.', type: 'string', maxLength: 80 } }, ['shape']),
      run: async (a) => ({ ...edit('shape', (m) => addShape(m, a, unit())), undo: PREFIX + 'shape' }) },
    { name: 'shape_resize', group: 'edit', rollbackPreview: true, title: 'Resize a shelf shape', description: 'Resize a placed shelf shape (id from model_describe, which says its fields). Give one of: fields (new values), size (lengths along its own axes) or factors (one number or [x, y, z], along its own axes). A studded brick is made again in the nearest whole studs and plates; the answer says what was made and what was asked. One undo step.',
      inputSchema: obj({ id: { description: 'The shape\'s id, from model_describe.', type: 'integer', minimum: 1 }, fields, size: { description: 'Lengths along the shape\'s own axes: x (width), y (depth), z (height, the studs on top counted).', ...obj({ x: lenAny, y: lenAny, z: lenAny }) }, factors: { description: 'Scale factors along the shape\'s own axes.', anyOf: [{ type: 'number', exclusiveMinimum: 0 }, { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 3, maxItems: 3 }] } }, ['id']),
      run: async (a) => ({ ...edit('resize shape', (m) => resizeShape(m, a, unit())), undo: PREFIX + 'resize shape' }) },
  ];
}
