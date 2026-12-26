/* SPDX-License-Identifier: Apache-2.0 */
/**
 * site-ctx-mc.js — CivilCraft's "Address to site" file taken as SUGGESTIONS in ModelCraft (0.8 EG.63, session part-model_PART_4; civil_PART_4's reader is
 * site-context.js, byte-identical across apps). A `.ccsite.json` handed over (?handoff=…) or opened/dropped lists the buildings and the parcel round the
 * address, a checkbox each, the height typed for buildings whose height the source did not give; flood, zoning and soil are information. Nothing is added
 * until "Add the ticked ones": every ticked building becomes an extruded mass (one component, one placement), the parcel becomes a site line, roads, water and
 * green areas become flat surfaces on the ground (one component each, so each can be hidden), ALL in one undo step.
 * Coordinates arrive in metres east/north of the address point; the model is in metres, so the address point sits at the origin.
 *
 *   isSiteFile(file) → boolean
 *   buildSite(model, kept, { defaultHeight, names }) → { masses, parcel }      call inside model.change; DOM-free
 *   mountSiteContext({ model, t, print, afterHistory, keepSite?, host? }) → { receive(file) → Promise<boolean> }   true = a site file, handled here
 */
import { readContext, proposals, pick, buildSite as buildSiteRecord, roadStrip } from './site-context.js';
import { addPolygon, addEdge, pushPull, vAdd, fAdd } from './model.js';
import { ident } from './vec.js';
import { ringArea as area } from './geom2d.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)

export const isSiteFile = (file) => /\.ccsite\.json$/i.test(file?.name || '');

const ccw = (P) => (area(P) < 0 ? P.slice().reverse() : P);
// 0.15 MW.799: the flat context areas of a site file, one component each (hide it to hide them); just above the ground and under the road surfaces (0.02 m)
const AREAS = [{ kind: 'green', z: 0.01, color: '#2e9d57' }, { kind: 'water', z: 0.015, color: '#7fb8e6' }];

/** Build the accepted proposals into the model. Returns the placed instances. Call inside model.change. */
export function buildSite(model, kept, { defaultHeight = 6, names = {} } = {}) {
  const ctx = model.context([]).def;
  const out = { masses: 0, parcel: 0, roads: 0, water: 0, green: 0, ids: [] };
  const buildings = kept.filter((p) => p.kind === 'building' && p.ring && p.ring.length >= 3);
  if (buildings.length) {
    const c = model.newDef('component', model.uniqueName(names.buildings || 'site'));
    for (const p of buildings) {
      const ring = ccw(p.ring).map((q) => [q[0], q[1], 0]);
      const had = new Set(c.faces.keys());
      addPolygon(c, ring);
      const fid = [...c.faces.keys()].filter((k) => !had.has(k)).pop();   // the face just drawn
      if (fid === undefined) continue;
      pushPull(c, fid, p.height > 0 ? p.height : defaultHeight);
      out.masses++;
    }
    c.starter = 'site:buildings';
    out.ids.push(model.place(ctx, c.id, ident()));
  }
  for (const { kind, z, color } of AREAS) {   // faces made directly (outline and holes), so areas that overlap stay separate and are not cut into one another
    const list = kept.filter((p) => p.kind === kind && p.ring && p.ring.length >= 3);
    if (!list.length) continue;
    const c = model.newDef('component', model.uniqueName(names[kind] || 'site'));
    for (const p of list) {
      const loops = [ccw(p.ring), ...(p.holes || []).map((h) => ccw(h).slice().reverse())];
      fAdd(c, loops.map((l) => l.map((q) => vAdd(c, [q[0], q[1], z]))), color);
      out[kind]++;
    }
    c.starter = 'site:' + kind;
    out.ids.push(model.place(ctx, c.id, ident()));
  }
  const roads = kept.filter((p) => p.kind === 'road' && p.line && p.line.length >= 2);   // 0.14 MW.585: flat road surfaces on the ground, one component the person can hide
  if (roads.length) {
    const c = model.newDef('component', model.uniqueName(names.roads || 'site'));
    for (const p of roads) {
      const ring = roadStrip(p.line, (p.width > 0 ? p.width : 4) / 2); if (!ring) continue;
      const pts = ring.slice(0, -1).map((q) => [q[0], q[1], 0.02]);
      const had = new Set(c.faces.keys());
      addPolygon(c, area(pts) < 0 ? pts.slice().reverse() : pts);
      if ([...c.faces.keys()].some((k) => !had.has(k))) out.roads++;
    }
    c.starter = 'site:roads';
    out.ids.push(model.place(ctx, c.id, ident()));
  }
  const parcel = kept.find((p) => p.kind === 'parcel' && p.ring && p.ring.length >= 3);
  if (parcel) {
    const d = model.newDef('component', model.uniqueName(names.parcel || 'site'));
    const ring = ccw(parcel.ring).map((q) => [q[0], q[1], 0]);
    for (let i = 0; i < ring.length; i++) addEdge(d, ring[i], ring[(i + 1) % ring.length], { faces: false });
    d.starter = 'site:parcel';
    out.ids.push(model.place(ctx, d.id, ident()));
    out.parcel = 1;
  }
  return out;
}

export function mountSiteContext({ model, t, print, afterHistory = () => {}, units = () => 'm', keepSite = () => {} }) {
  async function receive(file) {
    if (!isSiteFile(file)) return false;
    const r = readContext(await file.text());
    if (!r.ok) { print(t('model.sitectx.bad.' + r.why)); return true; }
    show(r.ctx);
    return true;
  }
  function show(ctx) {
    document.querySelector('[data-sitectx-dialog]')?.remove();
    const doc = document, dlg = doc.createElement('dialog');
    dlg.className = 'mc-dialog'; dlg.dataset.sitectxDialog = ''; dlg.setAttribute('aria-label', t('model.sitectx.title'));
    dlg.style.cssText = 'max-width:34rem;width:calc(100vw - 2rem);max-height:80vh;overflow:auto';
    const add = (tag, text, cls) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; dlg.append(n); return n; };
    add('h2', t('model.sitectx.title'), 'mc-h');
    add('p', t('model.sitectx.lead', { lat: ctx.origin.lat.toFixed(5), lon: ctx.origin.lon.toFixed(5), n: ctx.items.length }), 'mc-note');
    const hl = doc.createElement('label'); hl.append(t('model.sitectx.height') + ' ');
    const hin = doc.createElement('input'); hin.type = 'text'; hin.className = 'mc-input'; hin.value = '6'; hin.dataset.sitectxHeight = ''; hin.dataset.comma = ''; hl.append(hin); dlg.append(hl);
    const list = doc.createElement('div'); dlg.append(list);
    let props = proposals(ctx);
    const boxes = [];
    const fmt = (m) => (Math.round(m * 10) / 10) + ' m';
    const draw = () => {
      const h = parseFloat(String(hin.value).replace(',', '.'));
      props = proposals(ctx, { defaultHeight: Number.isFinite(h) && h > 0 ? h : 6 });
      list.replaceChildren(); boxes.length = 0;
      const roadList = props.filter((p) => p.kind === 'road');
      if (roadList.length) {
        const lab = doc.createElement('label'); lab.style.display = 'block';
        const cb = doc.createElement('input'); cb.type = 'checkbox'; cb.checked = true; cb.value = '__roads'; cb.dataset.sitectxRoads = '';
        const est = roadList.filter((p) => p.estimated).length;
        lab.append(cb, ' ', t('model.sitectx.item.roads', { n: roadList.length, est })); list.append(lab); boxes.push(cb);
      }
      for (const { kind } of AREAS) {
        const n = props.filter((p) => p.kind === kind).length;
        if (!n) continue;
        const lab = doc.createElement('label'); lab.style.display = 'block';
        const cb = doc.createElement('input'); cb.type = 'checkbox'; cb.checked = true; cb.value = '__' + kind; cb.dataset.sitectxAreas = kind;
        lab.append(cb, ' ', t('model.sitectx.item.' + kind, { n })); list.append(lab); boxes.push(cb);
      }
      for (const p of props) {
        if (p.kind === 'road' || p.kind === 'water' || p.kind === 'green') continue;
        if (!p.adds) { const li = doc.createElement('p'); li.className = 'mc-note'; li.textContent = t('model.sitectx.info.' + p.kind, { label: p.label || p.name || p.id }); list.append(li); continue; }
        const lab = doc.createElement('label'); lab.style.display = 'block';
        const cb = doc.createElement('input'); cb.type = 'checkbox'; cb.checked = true; cb.value = p.id; cb.dataset.sitectxItem = p.id;
        const sp = doc.createElement('span');
        sp.textContent = p.kind === 'parcel' ? t('model.sitectx.item.parcel', { name: p.name || p.id }) : t('model.sitectx.item.building', { name: p.name || p.id, h: fmt(p.height) }) + (p.assumed ? ' ' + t('model.sitectx.assumed.' + p.assumed) : '');
        lab.append(cb, ' ', sp); list.append(lab); boxes.push(cb);
      }
    };
    hin.addEventListener('change', draw); draw();
    add('p', t('model.sitectx.attr', { a: ctx.attribution.join('; ') }), 'mc-note');
    const row = doc.createElement('div'), ok = doc.createElement('button'), no = doc.createElement('button');
    ok.type = no.type = 'button'; ok.className = 'btn-plot btn-sm-cc'; no.className = 'btn-line btn-sm-cc';
    ok.dataset.sitectxAdd = ''; ok.textContent = t('model.sitectx.add'); no.textContent = t('model.sitectx.cancel');
    ok.addEventListener('click', () => {
      const ticked = boxes.filter((b) => b.checked).map((b) => b.value), kept = pick(props, ticked).concat(props.filter((p) => ['road', 'water', 'green'].includes(p.kind) && ticked.includes(p.kind === 'road' ? '__roads' : '__' + p.kind)));
      if (!kept.length) { print(t('model.sitectx.none')); return; }
      let res = null;
      model.change(t('model.sitectx.undo'), (m) => { res = buildSite(m, kept, { defaultHeight: props.find((p) => p.assumed === 'default')?.height || 6, names: { buildings: t('model.sitectx.name.buildings'), parcel: t('model.sitectx.name.parcel'), roads: t('model.sitectx.name.roads'), water: t('model.sitectx.name.water'), green: t('model.sitectx.name.green') } }); });
      afterHistory();
      // 0.8 EG.63: the model remembers the site it was placed in (address, sources with day + licence, outlines), saved with the file
      keepSite(buildSiteRecord({ address: ctx.address || '', origin: ctx.origin, radius: ctx.radius, items: ctx.items, attribution: ctx.attribution, sources: ctx.sources || [], info: ctx.info || [], now: ctx.made ? new Date(ctx.made + 'T12:00:00Z') : new Date() }));
      dlg.close(); dlg.remove();
      print(t('model.sitectx.done', { b: res?.masses || 0, p: res?.parcel || 0 }) + (res?.water || res?.green ? ' ' + t('model.sitectx.done.areas', { water: res.water, green: res.green }) : ''));
    });
    no.addEventListener('click', () => { dlg.close(); dlg.remove(); });
    row.append(ok, ' ', no); dlg.append(row);
    doc.body.append(dlg); dlg.showModal();
  }
  const api = { receive, show };
  if (typeof window !== 'undefined') window.modelcraftSiteContext = api;   // for tests
  return api;
}
