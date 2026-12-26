/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grow/grow-panel.js — a grown object's settings in Entity info. A slider shows its effect while it moves (ctx.live) and
 * is one undo step when let go (ctx.done); every other field is one step (ctx.change).
 *
 *   growPanel(ctx) → element   ctx = {def, el, t, units, formatLength, parseLength, print, facts, change(fn), live(fn), done()}
 */
import { LIMITS as PL } from './branching.js';
import { LIMITS as BL, BLADE_PRESETS, DENSITIES } from './blades.js';

export function growPanel(ctx) {
  const { def, el, t } = ctx, g = def.grow, blades = g.kind === 'blades';
  const box = el('section', { className: 'mc-mods mc-grow', dataset: { grow: def.id } }, el('h3', { className: 'mc-h' }, t(blades ? 'app.grow.h.blades' : 'app.grow.h.plant')));
  const rows = [];
  const row = (id, label, control) => rows.push(el('label', { for: id, className: 'k' }, label), el('span', { className: 'v' }, control));
  const bad = () => ctx.print(t('app.grow.err.number'));
  const text = (id, value, apply) => {
    const inp = el('input', { type: 'text', id, className: 'mc-input', value, spellcheck: false, dataset: { comma: '' } });   // MW.1746: data-comma reads 2,5
    inp.addEventListener('change', () => apply(inp.value.trim()));
    return inp;
  };
  const count = (id, key, [lo, hi]) => row(id, t('app.grow.' + key), text(id, String(g[key]), (s) => {
    const v = Number(s);
    if (s === '' || !(v >= lo && v <= hi)) { ctx.print(t('app.grow.err.range', { min: lo, max: hi })); return; }
    ctx.change((x) => { x[key] = Math.round(v); });
  }));
  const length = (id, key, [lo, hi]) => row(id, t('app.grow.' + key), text(id, ctx.formatLength(g[key], ctx.units), (s) => {
    const v = ctx.parseLength(s, ctx.units);
    if (v === null || !(v >= lo && v <= hi)) { bad(); return; }
    ctx.change((x) => { x[key] = v; });
  }));
  const slider = (id, key, lo, hi, step, show) => {
    const out = el('output', { for: id }, show(g[key]));
    const inp = el('input', { type: 'range', id, min: String(lo), max: String(hi), step: String(step), value: String(g[key]) });
    inp.addEventListener('input', () => { const v = Number(inp.value); out.textContent = show(v); ctx.live((x) => { x[key] = v; }); });
    inp.addEventListener('change', () => ctx.done());
    row(id, t('app.grow.' + key), el('span', { className: 'mc-grow-slide' }, inp, out));
  };
  const colour = (id, key) => {
    const inp = el('input', { type: 'color', id, value: g[key] });
    inp.addEventListener('change', () => ctx.change((x) => { x[key] = inp.value; }));
    row(id, t('app.grow.' + key), inp);
  };
  const percent = (v) => Math.round(v * 100) + '%';

  count('mc-grow-seed', 'seed', [0, PL.seed]);
  if (blades) {
    const sel = el('select', { id: 'mc-grow-amount', className: 'mc-select' }, ...Object.keys(DENSITIES).map((k) => el('option', { value: k }, t('app.grow.amount.' + k))), el('option', { value: 'own' }, t('app.grow.amount.own')));
    const base = BLADE_PRESETS[g.preset].density;
    sel.value = Object.keys(DENSITIES).find((k) => Math.abs(base * DENSITIES[k] - g.density) < 1e-9) || 'own';
    sel.addEventListener('change', () => { if (sel.value !== 'own') ctx.change((x) => { x.density = base * DENSITIES[sel.value]; }); });
    row('mc-grow-amount', t('app.grow.amount'), sel);
    row('mc-grow-density', t('app.grow.density'), text('mc-grow-density', String(g.density), (s) => {
      const v = Number(s);
      if (!(v >= BL.density[0] && v <= BL.density[1])) { ctx.print(t('app.grow.err.range', { min: BL.density[0], max: BL.density[1] })); return; }
      ctx.change((x) => { x.density = v; });
    }));
    length('mc-grow-height', 'height', BL.height);
    length('mc-grow-width', 'width', BL.width);
    slider('mc-grow-bend', 'bend', 0, 1, 0.01, percent);
    slider('mc-grow-clump', 'clump', 0, 1, 0.01, percent);
    colour('mc-grow-colour', 'colour');
  } else {
    const palm = g.preset === 'palm', vine = g.preset === 'vine';
    if (!(vine && g.path)) length('mc-grow-height', 'height', PL.height);
    length('mc-grow-radius', 'radius', PL.radius);
    slider('mc-grow-angle', 'angle', PL.angle[0], PL.angle[1], 1, (v) => Math.round(v) + '°');
    slider('mc-grow-droop', 'droop', 0, 1, 0.01, percent);
    slider('mc-grow-upward', 'upward', 0, 1, 0.01, percent);
    if (!palm && !vine && g.preset !== 'conifer') count('mc-grow-levels', 'levels', PL.levels);
    count('mc-grow-branches', 'branches', PL.branches);
    count('mc-grow-leaves', 'leaves', PL.leaves);
    length('mc-grow-leafSize', 'leafSize', PL.leafSize);
    colour('mc-grow-leaf', 'leaf');
    colour('mc-grow-bark', 'bark');
  }
  box.append(el('div', { className: 'mc-props mc-mod-props' }, ...rows));
  box.append(el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { growNext: '' }, onclick: () => ctx.change((x) => { x.seed = (x.seed + 1) % (PL.seed + 1); }) }, t('app.grow.next_seed')));
  const F = ctx.facts;
  box.append(el('p', { className: 'mc-note', dataset: { growMade: '' } }, blades
    ? t('app.grow.made.blades', { blades: F.blades, triangles: F.triangles, ms: F.ms })
    : t('app.grow.made.plant', { triangles: F.triangles, leaves: F.leaves, ms: F.ms })));
  if (blades && F.wanted > F.blades) box.append(el('p', { className: 'mc-note' }, t('app.grow.capped', { max: BL.blades, wanted: F.wanted })));
  box.append(el('button', { type: 'button', className: 'btn-line btn-sm-cc btn-xs-cc', dataset: { growMesh: '' }, onclick: () => ctx.toMesh() }, t('app.grow.to_mesh')));
  if (blades) box.append(el('p', { className: 'mc-note' }, t('app.grow.note.surface')));
  box.append(el('p', { className: 'mc-note' }, t('app.grow.note.regrow')));
  return box;
}
