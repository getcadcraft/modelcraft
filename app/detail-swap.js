/* SPDX-License-Identifier: Apache-2.0 */
/**
 * detail-swap.js — the two levels of detail of a plant: the model keeps the light component (starter.js), and pictures and the
 * scene hand-off draw the detailed plant of detail.js in its place. Nothing here is saved in the file. DOM-free.
 *
 *   plantOf(model, def, species?) → {slug, fit: [kx, ky, kz], colors: {bark?, leaves?, flowers?}, bare} | null
 *       Is this component a tree or shrub we know (its `starter` mark and its groups' face counts say so), untouched in shape?
 *       `fit` takes the detailed plant at its kind size, in meters, to the component's own size; `colors` are the parts the
 *       component wears in other colors than its stand-in (a season, a repaint); `bare` = its leaves are gone (winter).
 *   detailParts(found, seed) → [{color, positions (meters), indices}]
 *   detailModel(model, species?) → the model, or a view of it with the plants' definitions swapped (for the USD and glTF writers)
 *   speciesFor(model) → Promise<Map key → species>   the plant list, read only when the model holds a plant of it
 */
import { entourage } from './entourage.js';
import { detailedPlant, lightPlant, DETAIL_KINDS, detailSlugFor, plantSlugFor, plantLook } from './detail.js';
import { stageScale } from './plants/plants.js';   // "Show planting at"

const ITEMS = new Map([...entourage(), ...DETAIL_KINDS.filter((k) => k.starter).map((k) => lightPlant(k.slug)), lightPlant('climber-leaf')].map((e) => [e.slug, e]));
const ROLE = { trunk: 'bark', leaves: 'leaves', needles: 'leaves', fronds: 'leaves', flowers: 'flowers' };
const trisOf = (p) => (p.I || p.indices).length / 3;

function extent(pts, min, max) {
  for (const q of pts) for (let a = 0; a < 3; a++) { if (q[a] < min[a]) min[a] = q[a]; if (q[a] > max[a]) max[a] = q[a]; }
}
const box = () => [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];

/** The component's groups matched to an item's parts in order (a part may be missing or hidden); null when they differ. */
function match(model, def, item) {
  const found = [];
  let at = 0;
  for (const inst of def.insts.values()) {
    const d = model.defs.get(inst.def);
    if (!d || d.mesh || d.insts.size) return null;
    while (at < item.parts.length && trisOf(item.parts[at]) !== d.faces.size) at++;
    if (at >= item.parts.length) return null;
    if (!inst.hidden) found.push({ part: item.parts[at], inst, d });
    at++;
  }
  return found.length ? found : null;
}

export function plantOf(model, def, species = null, stage = 'mature') {
  const s = def && typeof def.starter === 'string' ? def.starter : '';
  if (!s || def.kind !== 'component' || def.faces.size || !def.insts.size) return null;
  let item = null, parts = null, slug = null, look = null, grown = null;
  if (s.startsWith('plant:')) {
    const sp = species && species.get(s.slice(6));
    for (const it of ITEMS.values()) {
      if (it.cat !== 'site/landscape') continue;
      const p = match(model, def, it);
      if (p && (!parts || p.length > parts.length)) { item = it; parts = p; }
    }
    if (!item) return null;
    const mature = sp && sp.size && sp.size.mature;
    slug = sp ? plantSlugFor({ type: sp.type, form: sp.form, foliage: sp.foliage, h: mature?.h, s: mature?.s, botanical: sp.botanical }) : detailSlugFor(item.slug);
    look = sp ? plantLook(sp) : null;   // the species' own leaf and flower colors
    grown = sp ? stageScale(sp, stage) : null;   // a stage resizes the plant; a scaled placement keeps its own factor on top
  } else {
    const key = s.startsWith('ent-') ? s.slice(4) : s.startsWith('scene:') ? s.split(':')[1] : '';
    item = ITEMS.get(key);
    slug = item && detailSlugFor(item.slug);
    parts = slug ? match(model, def, item) : null;
  }
  if (!slug || !parts) return null;
  // the component's size against its stand-in's: measured on the first group it shows, so a bare winter tree fits too
  const [min, max] = box(), [pmin, pmax] = box();
  const first = parts[0], m = first.inst.m;
  extent([...first.d.verts.values()].map((v) => [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r])), min, max);
  // 0.17 drew the fern and the agave with their leaves starting 13 to 15 % up: one in a saved file keeps its height
  if (/^shrub-(fern|agave)$/.test(item.slug) && min[2] > 0.13 * max[2] && min[2] < 0.15 * max[2]) min[2] = 0;
  const P = first.part.P || first.part.positions;
  for (let i = 0; i < P.length; i += 3) extent([[P[i] / 1000, P[i + 1] / 1000, P[i + 2] / 1000]], pmin, pmax);
  const [imin, imax] = box();
  for (const p of item.parts) { const Q = p.P || p.positions; for (let i = 0; i < Q.length; i += 3) extent([[Q[i] / 1000, Q[i + 1] / 1000, Q[i + 2] / 1000]], imin, imax); }
  const size = DETAIL_KINDS.find((k) => k.slug === slug).size;
  const fit = [0, 1, 2].map((a) => {
    const k = (max[a] - min[a]) / ((pmax[a] - pmin[a]) || 1);
    const whole = (a === 2 ? imax[a] : imax[a] - imin[a]) * k;   // meters the whole stand-in would take here
    return whole / (size[a] / 1000);
  });
  if (!fit.every((k) => Number.isFinite(k) && k > 0)) return null;
  if (grown) { fit[0] *= grown.s; fit[1] *= grown.s; fit[2] *= grown.h; }
  const colors = {};
  for (const { part, d } of parts) {
    const role = ROLE[part.name], c = d.faces.values().next().value?.color;
    if (role && typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) && c.toLowerCase() !== part.color.toLowerCase()) colors[role] = c.toLowerCase();
  }
  const hasLeaves = item.parts.some((p) => ROLE[p.name] === 'leaves');
  return { slug, fit, colors, look, bare: hasLeaves && !parts.some((p) => ROLE[p.part.name] === 'leaves') };
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** A shade keeps its step from the plant's main color when that color is changed. */
const shade = (own, base, wanted) => { const a = rgb(own), b = rgb(base), w = rgb(wanted); return hex(w.map((v, i) => (v * (a[i] + 8)) / (b[i] + 8))); };

const CACHE = new Map();   // the last plants drawn (a handful: each is some tens of thousands of triangles)
function plant(slug, seed, look) {
  const k = slug + '|' + seed + '|' + (look ? look.leaf + look.flower : '');
  let p = CACHE.get(k);
  if (p) CACHE.delete(k);
  else p = detailedPlant(slug, seed, look);
  CACHE.set(k, p);
  if (CACHE.size > 12) CACHE.delete(CACHE.keys().next().value);
  return p;
}

export function detailParts(found, seed = 1) {
  const p = plant(found.slug, seed, found.look);
  const main = (role) => p.parts.find((x) => x.name === role)?.color;
  const base = { bark: main('bark'), leaves: main('leaves'), flowers: main('flowers') };
  const out = [];
  for (const x of p.parts) {
    const role = x.name.startsWith('leaves') ? 'leaves' : x.name.startsWith('flowers') ? 'flowers' : x.name === 'bark' ? 'bark' : '';
    if (found.bare && (role === 'leaves' || role === 'flowers' || x.name === 'fruit')) continue;
    const color = role && found.colors[role] && base[role] ? shade(x.color, base[role], found.colors[role]) : x.color;
    out.push({ name: x.name, color, positions: x.positions.map((v) => v / 1000), indices: x.indices });
  }
  return out;
}

export const colorsKey = (found) => [found.bare ? 'bare' : '', found.colors.bark || '', found.colors.leaves || '', found.colors.flowers || '', found.look?.leaf || '', found.look?.flower || ''].join(',');
const scaleM = ([x, y, z]) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export const fitMatrix = (found) => scaleM(found.fit);

export function detailModel(model, species = null, stage = 'mature') {
  const defs = new Map(model.defs);
  const made = new Map();
  let changed = false;
  const blank = (id, kind, name) => ({ id, kind, name, next: 1, verts: new Map(), edges: new Map(), faces: new Map(), insts: new Map(), splines: new Map() });
  for (const def of model.defs.values()) {
    const found = plantOf(model, def, species, stage);
    if (!found) continue;
    const key = found.slug + '|' + colorsKey(found);   // the shared mesh; each component's own fit is its placement
    let d = made.get(key);
    if (!d) {
      d = blank('detail' + made.size, 'group', def.name);
      let n = 0, f = 0;
      for (const part of detailParts(found, 1)) {
        const P = part.positions, at = n;
        for (let i = 0; i < P.length; i += 3) d.verts.set(++n, [P[i], P[i + 1], P[i + 2]]);
        const I = part.indices;
        for (let i = 0; i < I.length; i += 3) d.faces.set(++f, { loops: [[at + I[i] + 1, at + I[i + 1] + 1, at + I[i + 2] + 1]], color: part.color });
      }
      made.set(key, d);
      defs.set(d.id, d);
    }
    const proxy = blank(def.id, 'component', def.name);
    proxy.insts.set(1, { def: d.id, m: fitMatrix(found), name: def.name, hidden: false, color: null, tag: '' });
    defs.set(def.id, proxy);
    changed = true;
  }
  if (!changed) return model;
  const view = Object.create(model);
  Object.defineProperty(view, 'defs', { value: defs });
  return view;
}

export async function speciesFor(model) {
  if (![...model.defs.values()].some((d) => typeof d.starter === 'string' && d.starter.startsWith('plant:'))) return null;
  try { const { plantList } = await import('./starter.js'); return new Map((await plantList()).map((s) => [s.key, s])); } catch { return null; }
}

/** The approximate years of the Young and Established stages for the plants of this model, or null with none (the Render dialog). */
export async function stageYears(model, species) {
  if (!species) return null;
  const used = [...model.defs.values()].map((d) => (typeof d.starter === 'string' && d.starter.startsWith('plant:') ? species.get(d.starter.slice(6)) : null)).filter(Boolean);
  if (!used.length) return null;
  const { yearsRange } = await import('./plants/plants.js');
  return { young: yearsRange(used, 'young'), established: yearsRange(used, 'established') };
}
