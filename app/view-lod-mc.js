/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-lod-mc.js — the levels of detail of heavy objects, on the view's side (MW.716; the rule and the job are view-lod.js).
 *
 *   const lod = createViewLod({ view, t, print })
 *   lod.set('off' | 'fine' | 'balanced' | 'fast')
 *   lod.begin()                       at the start of the view's own build
 *   lod.note(def, g, parent, from)    a placement whose meshes and lines are parent.children[from…]
 *   lod.end()                         copies of what is no longer drawn (hidden, deleted, rebuilt) are dropped
 *   const restore = lod.apply(skip)   swaps the simpler copies in for this frame's draw; restore() puts the full ones back
 *
 * The full geometry is on the objects at every other moment, so picks, section cuts, PNG pictures and the other views of the
 * model use it. Copies are made one object at a time in the page's worker pool and kept in memory only.
 */
import * as three from 'three';
import { LOD_MIN_TRIS, LOD_MAX_TRIS, LOD_QUALITIES, pickLevel, screenPx } from './view-lod.js';

const trisOf = (geo) => ((geo.index ? geo.index.count : geo.attributes.position?.count) || 0) / 3;
const partsOf = (g) => [g.faces, ...g.mats.map((m) => m.geometry)];

export function createViewLod({ view, t, print }) {
  let quality = 'balanced', items = [], busy = null;
  const made = new Map();   // g → { mv, levels: null while making, at: Map(placement → level) }

  function drop(g) {
    const rec = made.get(g);
    if (!rec) return;
    made.delete(g);
    rec.ctl?.abort();
    for (const l of rec.levels || []) { for (const x of l.parts) x.dispose(); l.edges.dispose(); }
  }

  /** May this object be drawn with a simpler copy at all? */
  function eligible(def, g) {
    if (g.lodFit === undefined) {
      const n = g.hasFaces && !g.pending ? partsOf(g).reduce((s, x) => s + trisOf(x), 0) : 0;
      g.lodFit = n >= LOD_MIN_TRIS && n <= LOD_MAX_TRIS;
      g.lodTris = n;
    }
    return g.lodFit && !g.paintKey && !g.masked && !def.lattice && !def.curve && !def.soft && !def.grow && !def.maps && !g.mats.some((m) => m.id.startsWith('uv:'));
  }

  function sphereOf(g) {
    if (g.lodSphere && g.lodSphere.mv === g.mv) return g.lodSphere;
    const box = new three.Box3();
    for (const geo of partsOf(g)) if (geo.attributes.position?.count) { geo.computeBoundingBox(); box.union(geo.boundingBox); }
    const s = box.getBoundingSphere(new three.Sphere());
    return (g.lodSphere = { mv: g.mv, centre: s.center, radius: s.radius });
  }

  async function make(def, g, rec) {
    busy = rec;
    rec.ctl = new AbortController();
    const t0 = performance.now();
    try {
      const rt = await import('./compute/runtime.js');
      const pool = await rt.pagePool({ sceneBytes: 0 });
      if (made.get(g) !== rec) return;
      const parts = partsOf(g).map((geo) => ({
        positions: geo.attributes.position.array.slice(), colors: geo.attributes.color.array.slice(),
        uvs: geo.attributes.uv ? geo.attributes.uv.array.slice() : null, indices: geo.index ? geo.index.array.slice() : null,
      }));
      // an object that draws nearly every one of its edges (faceted files) keeps that look in its copies
      const lines = (g.edges.attributes.position?.count || 0) / 2;
      const args = { parts, edges: lines > 0, allEdges: lines > g.lodTris * 0.75 };
      const transfer = parts.flatMap((p) => [p.positions, p.colors, p.uvs, p.indices].filter(Boolean).map((a) => a.buffer));
      const r = await pool.run(rt.jobUrl('../view-lod.js'), 'lodJob', args, { priority: 1, transfer, signal: rec.ctl.signal });
      if (made.get(g) !== rec) return;
      rec.levels = r.levels.map((l) => ({
        tris: l.tris,
        parts: l.parts.map((p) => {
          const geo = new three.BufferGeometry();
          geo.setAttribute('position', new three.BufferAttribute(p.positions, 3));
          geo.setAttribute('normal', new three.BufferAttribute(p.normals, 3));
          geo.setAttribute('color', new three.BufferAttribute(p.colors, 3));
          if (p.uvs) geo.setAttribute('uv', new three.BufferAttribute(p.uvs, 2));
          return geo;
        }),
        edges: new three.BufferGeometry().setAttribute('position', new three.BufferAttribute(l.edges, 3)),
      }));
      if (rec.levels.length) {
        print(t('view.lod.ready', { name: def.name || t('view.lod.unnamed'), full: g.lodTris.toLocaleString(), less: rec.levels.map((l) => l.tris.toLocaleString()).join(' / '), s: ((performance.now() - t0) / 1000).toFixed(1) }));
        view.invalidate();
      }
    } catch (e) {
      if (made.get(g) === rec) { rec.levels = []; if (e?.code !== 'cancelled') console.warn('view levels of detail', e); }
    } finally {
      busy = null;
      view.invalidate();   // the next object waiting can start
    }
  }

  return {
    get quality() { return quality; },
    set(v) {
      const q = v === 'off' || LOD_QUALITIES[v] ? v : 'balanced';
      if (q === quality) return;
      quality = q;
      if (q === 'off') for (const g of [...made.keys()]) drop(g);
      view.builtFor = null;   // the next draw builds again, so the objects are noted (or forgotten)
      view.invalidate();
    },
    begin() { items = []; },
    note(def, g, parent, from) {
      if (quality !== 'off' && eligible(def, g)) items.push({ def, g, objs: parent.children.slice(from), parent });
    },
    end() {
      const live = new Set(items.map((i) => i.g));
      for (const g of [...made.keys()]) if (!live.has(g)) drop(g);
    },
    /** For tests and the console: what the last draw used. */
    state() { return { quality, objects: items.length, ready: [...made.values()].filter((r) => r.levels?.length).length, making: !!busy, drawn: this.drawn || [] }; },
    apply(skip = () => false) {
      const undo = [];
      this.drawn = [];
      if (quality === 'off' || !items.length) return null;
      const n = new Map();
      for (const { def, g, objs, parent } of items) {
        if (skip(def)) continue;
        let rec = made.get(g);
        if (rec && rec.mv !== g.mv) { drop(g); rec = undefined; }   // its points moved: the copies are stale
        const s = sphereOf(g), m = parent.matrixWorld;
        const c = s.centre.clone().applyMatrix4(m);
        const px = screenPx([c.x, c.y, c.z], s.radius * m.getMaxScaleOnAxis(), view.cam);
        if (!rec) {
          // made when it first gets small enough to want one (with some room to spare), one object at a time
          if (!busy && px < LOD_QUALITIES[quality][0] * 1.5) { rec = { mv: g.mv, levels: null, at: new Map() }; made.set(g, rec); make(def, g, rec); }
          this.drawn.push(0);
          continue;
        }
        if (!rec.levels?.length) { this.drawn.push(0); continue; }
        const k = n.get(g) || 0;   // the placements of one definition keep their own level (the gap needs the last one)
        n.set(g, k + 1);
        const level = pickLevel(rec.at.get(k) || 0, px, quality, rec.levels.length);
        rec.at.set(k, level);
        this.drawn.push(level);
        if (!level) continue;
        const l = rec.levels[level - 1], full = partsOf(g);
        for (const o of objs) {
          const i = o.geometry === g.edges ? -1 : full.indexOf(o.geometry);
          if (o.geometry !== g.edges && i < 0) continue;
          undo.push([o, o.geometry]);
          o.geometry = i < 0 ? l.edges : l.parts[i];
        }
      }
      return undo.length ? () => { for (const [o, geo] of undo) o.geometry = geo; } : null;
    },
  };
}
