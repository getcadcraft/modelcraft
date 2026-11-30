/* SPDX-License-Identifier: Apache-2.0 */
/**
 * surfaces.js — the Exact Solids add-on in the Surfaces panel (0.12 KRN.1 phase 3; the same file in every host: PartCraft,
 * ModelCraft, and through them SuperCad Studio). The panel (nurbs-ui) runs every command through cc-nurbs' tools.run; a host hands
 * the panel a tools.run that asks this file first while the add-on is on. What goes through the kernel contract (kernel/ = lib/kernel):
 *   Union / Subtract / Intersect      registry.pick({ boolean, exact, surfaces }) → the `nurbs` engine's boolean (exact where cc-nurbs
 *                                     has the curves; a refused pair takes its mesh path and the result says approximate)
 *   Fillet between faces, Fillet several edges (corner blends), Chamfer edges, Shell
 *                                     the solid is handed to the `smlib` engine as exact topology ('krn.nurbs': no triangles), the
 *                                     feature is made there, and the result comes back as exact, named faces with their topology.
 *                                     A result that holds a fitted edge cannot come back exactly: a fillet then falls back to
 *                                     cc-nurbs' own (and says so); a chamfer or a shell is refused in words. Nothing is passed off.
 * The smlib engine's WebAssembly is fetched when one of those four commands is started (prepare) or run, never before.
 *
 *   makeSurfaces(X) → { commands(N), run(N, doc, id, args, env, hooks), prepare(N, cmd), loaded(N), groups(), mesh(N, doc, id, tol) }
 *     X = the add-on's { t(key, vars), why(code, vars) }; hooks = { status(text), picks() → the panel session's picks }
 */
import * as KRN from '../../kernel/index.js';
import { createNurbsEngine } from '../../kernel/engine-nurbs.js';
import { createSmlibEngine } from '../../kernel-smlib/index.js';

export const SMLIB_URL = '/assets/vendor/smlib/current/smlib.mjs';
/** Relative to this file so a packed edition or Studio loads its own copy (FX.505); a Library-added copy runs from blob: URLs where new URL(.., import.meta.url) throws, so it falls back to the site address. */
const SMLIB_AT = (() => { try { return new URL('../../../../../' + SMLIB_URL.slice('/assets/'.length), import.meta.url).href; } catch { return new URL(SMLIB_URL, globalThis.location.href).href; } })();
const BOOL = { 'solid.union': 'union', 'solid.subtract': 'subtract', 'solid.intersect': 'intersect' };
const FEATURE = { 'solid.fillet': 'fillet', 'solid.fillet_edges': 'fillet', 'solid.chamfer_edges': 'chamfer', 'solid.shell': 'shell' };
/** The two commands the add-on adds (labels are the add-on's own words: a host's t() sends keys that start with xs. here). */
const EXTRA = {
  'solid.chamfer_edges': { label: 'xs.surf.chamfer', needs: [], more: 'surface', options: { distance: 2 } },
  'solid.shell': { label: 'xs.surf.shell', needs: [], more: 'surface', options: { thickness: 2 } },
};
const coded = (code, vars = {}) => Object.assign(new Error(code), { code, vars });

export function makeSurfaces(X) {
  const kits = new WeakMap();   // a host's cc-nurbs namespace → its registry and engines
  let anyLoaded = false;
  function kit(N, manifold = null) {
    let k = kits.get(N);
    if (!k) { k = { reg: KRN.createRegistry(), nurbs: null, smlib: null, loading: null, manifold: null, commands: null }; kits.set(N, k); }
    if (!k.nurbs || (manifold && k.manifold !== manifold)) {
      // the engine is made again once the host's mesh module is there: a Boolean cc-nurbs refuses then takes its mesh path (and says so)
      if (k.nurbs) k.reg.unregister('nurbs');
      k.manifold = manifold || k.manifold;
      k.nurbs = k.reg.register(createNurbsEngine(N, k.manifold ? { manifold: k.manifold } : {}));
    }
    return k;
  }
  function loadSmlib(N) {
    const k = kit(N);
    if (!k.smlib) k.smlib = k.reg.register(createSmlibEngine({ nurbs: N, load: () => import(SMLIB_AT).then((m) => m.default()) }));
    if (!k.smlib.loaded && !k.loading) k.loading = k.smlib.ready().then((e) => { anyLoaded = true; return e; }).catch(() => null).finally(() => { k.loading = null; });
    return k.loading || Promise.resolve(k.smlib);
  }
  /** krn.err.* → the code cc-nurbs would have thrown (the panel words those), or the add-on's own line. */
  function recode(e) {
    if (!e || typeof e.code !== 'string' || !e.code.startsWith('krn.err.')) return e;
    const v = e.vars || {};
    if (e.code === 'krn.err.failed' && typeof v.cause === 'string' && v.cause.startsWith('nurbs.err.')) return coded(v.cause, v.vars || {});
    if (e.code === 'krn.err.not_exact' || e.code === 'krn.err.unsupported') return coded('nurbs.err.bool_engine', { why: v.why || '' });
    return coded('xs.surf.refused.line', { why: X.why(e.code === 'krn.err.failed' ? v.cause : e.code.slice(8), v.vars || v) });
  }
  /** The engine's solid back into the panel's patch set as a solid of named faces with its topology (cc-nurbs' own functions). */
  function putBack(N, doc, E, h, remove, name, tol) {
    const d = E.docOf(h), src = N.solid.solid(d.doc, d.id), its = N.solid.facesOf(d.doc, d.id);
    let out = doc;
    for (const sid of remove) out = N.solid.removeSolid(out, sid, { faces: true });
    const r = N.solid.addFaces(out, its.map((it) => ({ surface: it.surface, trim: it.trim || null, name: it.name || '' })), name, tol);
    const topo = N.solid.topologyOf(d.doc, d.id), nits = N.solid.facesOf(r.doc, r.id);
    out = topo ? { ...r.doc, solids: r.doc.solids.map((b) => (b.id === r.id ? { ...b, brep: N.brep.withSig(topo, nits) } : b)) } : r.doc;
    return { doc: out, id: r.id, ids: N.solid.solid(out, r.id).faces, src };
  }
  const classesOf = (N, doc, ids) => [...new Set(ids.flatMap((sid) => N.solid.facesOf(doc, sid).map((it) => { const g = N.analytic.recognise(it.surface).kind; return g === 'other' ? 'nurbs' : g; })))];
  const engineWord = (id) => X.t('surf.engine.' + (id === 'smlib' ? 'smlib' : id === 'mesh' ? 'mesh' : 'nurbs'));
  const num = (v, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d);

  function boolean(N, doc, id, args, env, hooks) {
    const k = kit(N, env && env.manifold), tol = args.tol || N.solid.TOL, what = X.t('surf.what.' + BOOL[id]);
    if (!N.solid.solid(doc, args.a) || !N.solid.solid(doc, args.b)) return N.tools.run(doc, id, args, env);   // cc-nurbs words a missing solid
    const classes = classesOf(N, doc, [args.a, args.b]);
    const E = k.reg.pick({ boolean: true, exact: true, surfaces: classes, prefer: ['nurbs'] }) || k.reg.pick({ boolean: true, prefer: ['nurbs'] });
    if (!E || typeof E.adopt !== 'function') return N.tools.run(doc, id, args, env);
    let ha = null, hb = null, res;
    try {
      ha = E.adopt(doc, args.a); hb = E.adopt(doc, args.b);
      res = E.boolean(ha, hb, BOOL[id], { tol, name: args.name || N.solid.solid(doc, args.a).name || '' });
    } catch (e) { throw recode(e); } finally { for (const h of [ha, hb]) if (h) E.dispose(h); }
    const back = putBack(N, doc, E, res.solid, args.keep ? [] : [args.a, args.b], args.name || N.solid.solid(doc, args.a).name || '', tol);
    E.dispose(res.solid);
    const exact = res.method === 'exact';
    hooks && hooks.status && hooks.status(exact
      ? X.t('surf.bool', { what, engine: engineWord(res.engine), method: X.t('surf.method.exact'), faces: res.faces, volume: num(res.volume) })
      : X.t('surf.bool.approx', { what, engine: engineWord(res.engine), why: X.why(res.why), tol, volume: num(res.volume) }));
    const report = { op: BOOL[id], method: exact ? 'exact' : 'mesh', why: res.why, faces: res.faces, volume: res.volume, area: res.area, tol, deviation: res.deviation || 0, residual: res.residual || 0,
      closedAgain: !!(res.display && res.display.closed), openAgain: 0, volumeAgain: res.display ? res.display.volume : res.volume, triangles: res.display ? res.display.triangles : 0, engine: res.engine, contract: KRN.CONTRACT };
    return { doc: back.doc, ids: back.ids, report, problems: [] };
  }

  function feature(N, doc, id, args, env, hooks) {
    const kind = FEATURE[id], what = X.t('surf.' + kind), k = kit(N, env && env.manifold), E = k.nurbs, own = N.tools.COMMANDS[id] ? () => N.tools.run(doc, id, args, env) : null;
    // the faces picked: a pair per edge (fillet, chamfer), or the faces to open (shell)
    const picked = id === 'solid.fillet' ? [args.a, args.b] : Array.isArray(args.faces) && args.faces.length ? args.faces : ((hooks && hooks.picks && hooks.picks()) || []).map((p) => p.id);
    if (!picked.length || (kind !== 'shell' && picked.length % 2)) throw coded(own ? 'nurbs.err.fillet_none' : 'xs.surf.pick_faces', { what });
    const sa = N.solid.solidOf(doc, picked[0]);
    if (!sa || picked.some((f) => { const s = N.solid.solidOf(doc, f); return !s || s.id !== sa.id; })) { if (own) return own(); throw coded('xs.surf.pick_solid', { what }); }
    const refuse = (why, vars) => { if (own) { const r = own(); hooks && hooks.status && hooks.status(X.t('surf.own', { what, why: X.why(why, vars) })); return r; } throw coded('xs.surf.refused.line', { what, why: X.why(why, vars) }); };
    if (N.solid.exactWhy(doc, sa.id)) return refuse(N.solid.exactWhy(doc, sa.id));
    const S = k.smlib;
    if (!S || !S.loaded) { loadSmlib(N); throw coded('xs.surf.loading', {}); }
    // the names the smlib engine will know the faces by (convert.js fromCcNurbs: a name several faces share gets .f<k>)
    const its = N.solid.facesOf(doc, sa.id), raw = its.map((it, i) => it.name || 'f' + i), count = new Map();
    for (const n of raw) count.set(n, (count.get(n) || 0) + 1);
    const names = raw.map((n, i) => (count.get(n) > 1 ? n + '.f' + i : n)), nameOf = (fid) => names[sa.faces.indexOf(fid)];
    const tol = args.tol || N.solid.TOL, tag = kind === 'fillet' ? 'fillet' : kind === 'chamfer' ? 'chamfer' : 'shell';
    let h = null, hs = null, hr = null, back = null, res;
    try {
      h = E.adopt(doc, sa.id);
      hs = S.importSolid(E.exportSolid(h, { as: ['krn.nurbs'] }), { measure: false }).solid;
      if (kind === 'shell') res = S.feature('shell', hs, { open: picked.map(nameOf), thickness: args.thickness, name: tag });
      else {
        const edges = [];
        for (let i = 0; i < picked.length; i += 2) edges.push({ faces: [nameOf(picked[i]), nameOf(picked[i + 1])] });
        res = S.feature(kind, hs, { edges, ...(kind === 'fillet' ? { radius: args.radius } : { distance: args.distance }), chain: true, name: tag });
      }
      hr = res.solid;
      const data = S.exportSolid(hr, { as: ['krn.nurbs'], tol });
      if (!data['krn.nurbs']) return refuse((data.notes && data.notes['krn.nurbs']) || res.why || 'spline_geometry');
      const rb = E.importSolid(data, { require: 'exact', tol });
      back = putBack(N, doc, E, rb.solid, [sa.id], sa.name || '', tol);
      const tm = E.tessellate(rb.solid, { tol });
      E.dispose(rb.solid);
      const made = N.solid.facesOf(back.doc, back.id).map((it) => it.name).filter((n) => n && n.startsWith(tag + '.'));
      hooks && hooks.status && hooks.status(X.t('surf.feature', { what, method: X.t('surf.method.exact'), faces: rb.faces, volume: num(rb.volume), names: made.slice(0, 4).join(', ') + (made.length > 4 ? ' …' : '') }));
      const report = { op: kind, method: 'exact', faces: rb.faces, volume: rb.volume, area: rb.area, tol, deviation: 0, residual: 0, closedAgain: !!tm.closed, openAgain: 0, volumeAgain: tm.volume, triangles: tm.triangles, engine: 'smlib', contract: KRN.CONTRACT, made };
      return { doc: back.doc, ids: back.ids, report, problems: [] };
    } catch (e) {
      if (e && typeof e.code === 'string' && e.code.startsWith('krn.err.')) { const v = e.vars || {}; return refuse(e.code === 'krn.err.failed' ? String(v.cause || 'error').replace(/^nurbs\.err\./, '') : e.code === 'krn.err.not_exact' ? (v.why || 'spline_geometry') : e.code.slice(8), v.vars || v); }
      throw e;
    } finally {
      if (h) E.dispose(h);
      for (const x of [hs, hr]) if (x) { try { S.dispose(x); } catch { /* gone */ } }
    }
  }

  return {
    /** The panel's command table while the add-on is on: cc-nurbs' own plus Chamfer edges and Shell. */
    commands(N) { const k = kit(N); return k.commands || (k.commands = Object.freeze({ ...N.tools.COMMANDS, ...EXTRA })); },
    run(N, doc, id, args = {}, env = {}, hooks = null) {
      if (BOOL[id]) return boolean(N, doc, id, args, env, hooks);
      if (FEATURE[id]) return feature(N, doc, id, args, env, hooks);
      return N.tools.run(doc, id, args, env);
    },
    /** A command was started: the four that need the smlib engine fetch it now, so it is there when Run is pressed. */
    prepare(N, cmd) { return FEATURE[cmd] ? loadSmlib(N) : Promise.resolve(null); },
    loaded(N) { const k = kits.get(N); return !!(k && k.smlib && k.smlib.loaded); },
    /** Is the smlib engine there for any host of this window (a test waits on it; the panel says "press Run again" until it is). */
    smlibLoaded: () => anyLoaded,
    engines(N) { return kit(N).reg.engines(); },
    /** The button groups the add-on adds to the Surfaces panel (nurbs-ui host.groups): its two commands. */
    groups: () => [['xs.surf.group', Object.keys(EXTRA)]],
    /** A solid's display mesh through the kernel contract (a host's Bake): { positions, indices, report } as cc-nurbs' solid.mesh gives. */
    mesh(N, doc, id, tol) {
      const E = kit(N).nurbs, h = E.adopt(doc, id);
      try {
        const r = E.tessellate(h, { tol });
        return { positions: r.mesh.positions, indices: r.mesh.indices, report: { closed: r.closed, triangles: r.triangles, volume: r.volume, area: r.area }, engine: r.engine };
      } catch (e) { throw recode(e); } finally { E.dispose(h); }
    },
  };
}
