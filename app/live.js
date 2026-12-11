/* SPDX-License-Identifier: Apache-2.0 */
/**
 * live.js — ModelCraft's Studio Live adapter (0.5 LV.22, session live-apps; spec docs/STUDIO-LIVE-SPEC.md § 4, keys and
 * `touched` rules docs/LIVE-PROTOCOL.md § 6). DOM-free: tools/live-apps-test/test-state-apps-live.mjs drives it in Node
 * with ModelCraft's own Model (model.js) against the real session server.
 *
 *   const live = createLive(model)   → the adapter (spec § 4);  live.bind(client) / live.unbind()
 *   createLiveAdapter({ host })      → Studio's entry point, for window.modelcraft
 *
 * The model is ModelCraft's native JSON (model.toJSON(): groups and components as `defs`, each with its own vertices,
 * edges, faces and placements). Every edit is already one step with a copy before and after (model.change / commit); the
 * ops are their difference, through the state core (live-state.js):
 *   - a group's (or component's) **geometry** — vertices, edges, faces, curves — is one structural op: sticky geometry only
 *     makes sense whole, so when two people reshape the same group at once the second is refused and taken back. Different
 *     groups merge freely: that is how a team works on one model (each in their own group);
 *   - **placements** (a group placed in another: where, name, colour, hidden, tag), names of groups, guides, dimensions and
 *     section planes merge per item and field: two people moving two placed groups both keep theirs;
 *   - scenes, tags, storeys, units, the drawing axes travel whole (the later one wins).
 * Ids: each person's new definitions, guides and placed things number from their own range (client c: c × 1e6 + n);
 * `nextId` and each definition's `next` are personal. The m3d kernel's own (CadCraft's 3D tab) model travels with the
 * CadCraft drawing instead (cadcraft/dev/live.js, op m3d).
 */

import { pack, unpack, joinPageInvite } from './live-client.js';
import { stateCore, messages, canonical } from './live-state.js';
import { t } from './i18n.js';
import { attachPresence } from './live-presence.js';
import { mmul as mmul4 } from './vec.js';
import { dot3 as dot, sub3 as sub } from './geom-vec.js';   // shared helpers (0.11 PERF.74)

export const SCHEMA = 1;
export const ID_BLOCK = 1e6;
const CORE = stateCore({
  lists: { defs: 'id', 'defs/*/insts': 'id', guides: 'id', dims: 'id', sections: 'id' },
  atomic: { 'defs/*': { geo: ['verts', 'edges', 'faces', 'splines'] } },
  personal: ['nextId', 'defs/*/next'],
  depth: 1,
  // a placement names the definition it places: that one must still be there
  refs: (op) => (op.path[0] === 'defs' && op.v && typeof op.v === 'object' && typeof op.v.def === 'string' ? ['e:defs/#' + op.v.def] : op.path[op.path.length - 1] === 'def' && typeof op.v === 'string' ? ['e:defs/#' + op.v] : []),
});

export function createLive(model, opts = {}) {
  let client = null, g = 0, queued = false;
  /** Every world matrix a definition is drawn at (root: the identity), at most 1000 (a big array is still "here"). */
  function worldsOf(defId) {
    const out = [];
    model.walk((d, wm) => { if (out.length >= 1000) return false; if (d.id === defId) out.push(wm); return true; });
    return out;
  }
  const json = () => model.toJSON();
  const num = (s) => +String(s).replace(/^\D+/, '');
  /** New ids from this client's range: the model's nextId and every definition's next. */
  function claimIds() {
    if (!client || !client.c) return;
    const lo = client.c * ID_BLOCK, hi = lo + ID_BLOCK, inR = (n) => n > lo && n < hi;
    let top = lo + 1;
    for (const d of model.defs.values()) {
      if (inR(num(d.id))) top = Math.max(top, num(d.id) + 1);
      let nx = lo + 1;
      for (const m of [d.verts, d.edges, d.faces, d.insts, d.splines]) if (m) for (const k of m.keys()) if (inR(+k)) nx = Math.max(nx, +k + 1);
      d.next = Math.max(nx, inR(d.next) ? d.next : 0);
    }
    for (const m of [model.guides, model.dims, model.sections]) for (const k of m.keys()) if (inR(+k)) top = Math.max(top, +k + 1);
    model.nextId = Math.max(top, inR(model.nextId) ? model.nextId : 0);
  }
  /** After the session: numbering goes on above every id in the model (as opening a file does). */
  function releaseIds() {
    let top = model.nextId;
    for (const d of model.defs.values()) {
      top = Math.max(top, num(d.id) + 1 || 0);
      let nx = d.next;
      for (const m of [d.verts, d.edges, d.faces, d.insts, d.splines]) if (m) for (const k of m.keys()) nx = Math.max(nx, +k + 1);
      d.next = nx;
    }
    for (const m of [model.guides, model.dims, model.sections]) for (const k of m.keys()) top = Math.max(top, +k + 1);
    model.nextId = top;
  }
  function put(j) {
    const keepNext = new Map([...model.defs].map(([id, d]) => [id, d.next]));
    const nextId = model.nextId;
    model.restore(JSON.stringify(j));
    model.nextId = nextId;
    for (const [id, d] of model.defs) if (keepNext.has(id)) d.next = keepNext.get(id);
    claimIds();
    model.version++; model.dirty = true;
  }
  const live = {
    app: 'modelcraft', schema: SCHEMA, model, onApplied: null,
    get client() { return client; },
    onLocalChange(cb) { live.report = cb; },
    // presence (0.6 LC.19, session lc-model): only design review in a headset (xr/xr-session.js) sends any — heads, hands and
    // pointers of the people in VR; the client keeps the newest of each peer and hands them here
    others: new Map(),
    drawPresence(peers) { live.others = new Map(peers); },
    // merged: the shared layer's pointer (sp, cur, sel) and the headset's `xr` travel in one presence (0.9 SU.1112)
    setPresence(p) { client?.setPresence({ ...(client.lastPresence || {}), ...p }); },
    peers() { return live.others; },
    nameOf(c) { const p = client && client.peers && client.peers.get(c); return (p && p.name) || t('live.someone'); },
    apply(ops) {
      // a tool previewing (push / pull, move: begin → preview… → commit) redraws from its starting copy on every frame:
      // others' edits go into that copy too, so neither the preview nor its step loses them
      const base = model._base;
      if (base !== null && base !== undefined) { const b = JSON.parse(base); CORE.apply(b, ops); model._base = JSON.stringify(b); }
      const keep = model._base;
      const j = json();
      CORE.apply(j, ops);
      put(j);
      model._base = keep;
      if (!queued) { queued = true; Promise.resolve().then(() => { queued = false; live.onApplied?.(); }); }
    },
    invert(ops) { return CORE.invert(json(), ops); },
    touched: (ops) => CORE.touched(ops),
    /**
     * EG.41 (0.8 round 3, model_PART_3; studio/hub/live/assistant-scope.js): where a step landed, on the model as it is now (after the
     * step), in plan — `box` = [x0, y0, x1, y1] metres of what the ops touch, `sheet` '' (ModelCraft has one place, the model). A
     * placement counts where it now sits, a definition's geometry everywhere it is placed; a removal, guides, dimensions, sections,
     * scenes, tags or units can't be pinned to a place: box null (under an area the hub then refuses it, never lets it through).
     */
    where(ops) {
      let box = null, unknown = false, any = false;
      const grow = (bb) => { if (bb) box = box ? [Math.min(box[0], bb.min[0]), Math.min(box[1], bb.min[1]), Math.max(box[2], bb.max[0]), Math.max(box[3], bb.max[1])] : [bb.min[0], bb.min[1], bb.max[0], bb.max[1]]; };
      const idOf = (seg) => (typeof seg === 'string' && seg[0] === '#' ? seg.slice(1) : null);
      for (const op of ops || []) {
        if (!op || typeof op !== 'object' || !op.o || op.o === 'g') continue;
        any = true;
        const p = Array.isArray(op.path) ? op.path : [];
        if (op.o === 'del' || p[0] !== 'defs') { unknown = true; continue; }
        if (p.length === 1) continue;   // a new definition: its placement, in the same step, says where
        const d = model.defs.get(idOf(p[1]));
        if (!d) { unknown = true; continue; }
        if (p[2] === 'insts') {
          const raw = p.length >= 4 ? idOf(p[3]) : op.id, inst = d.insts.get(+raw) || d.insts.get(raw);
          const placed = inst && model.defs.get(inst.def);
          if (!placed) { unknown = true; continue; }
          for (const wm of worldsOf(d.id)) grow(model.bbox(placed, mmul4(wm, inst.m)));
        } else for (const wm of worldsOf(d.id)) grow(model.bbox(d, wm));
      }
      if (!any) return null;
      return { sheet: '', box: unknown ? null : box };
    },
    sheetLabel: () => t('live.where.model'),
    /** What the person is looking at (the page's view footprint in plan), for "Give it what I'm looking at". */
    ...(typeof opts.here === 'function' ? { here: () => { try { return opts.here(); } catch { return null; } } } : {}),
    /** The host's checks: no placement of a definition that is gone, and no group placed inside itself. */
    validate(ops) {
      const j = CORE.apply(json(), ops);
      const ids = new Set(j.defs.map((d) => d.id));
      if (!ids.has('root')) return 'invalid';
      const kids = new Map(j.defs.map((d) => [d.id, (d.insts || []).map((i) => i.def)]));
      for (const [, list] of kids) for (const d of list) if (!ids.has(d)) return 'invalid';
      const state = new Map();
      const visit = (id) => { if (state.get(id) === 1) return false; if (state.get(id) === 2) return true; state.set(id, 1); for (const k of kids.get(id) || []) if (!visit(k)) return false; state.set(id, 2); return true; };
      for (const id of ids) if (!visit(id)) return 'invalid';
      return null;
    },
    snapshot() { return pack({ v: SCHEMA, model: model.snapshot() }); },
    load(bytes) {
      const s = unpack(bytes);
      if (!s || s.v !== SCHEMA || typeof s.model !== 'string') throw new Error('live snapshot: unknown format');   // i18n-ignore (protocol)
      model.restore(s.model);
      model.undoStack = []; model.redoStack = [];
      claimIds();
      model.version++;
      live.onApplied?.('load');
    },
    hash() { const j = json(); delete j.nextId; for (const d of j.defs) delete d.next; return canonical(j); },
    /** One finished step of the model (its copies before and after). */
    step(label, before, after) {
      if (!client || before === after) return;
      const a = JSON.parse(before), b = JSON.parse(after);
      const ops = CORE.diff(a, b);
      if (!ops.length) return;
      const mark = { o: 'g', g: 's' + (++g) };
      client.localChange({ label: label || '', ops: [mark, ...ops], inverse: [mark, ...CORE.diff(b, a)] });
    },
    bind(c) {
      client = c;
      model.undoStack = []; model.redoStack = [];
      claimIds();
      c.on('welcome', () => claimIds());
      // every step of the model goes out: change() and commit() leave it on top of the undo stack
      const orig = { change: model.change, commit: model.commit, undo: model.undo, redo: model.redo, canUndo: model.canUndo, canRedo: model.canRedo };
      const sendTop = () => { const top = model.undoStack[model.undoStack.length - 1]; if (top && !top.live) { top.live = true; live.step(top.label, top.before, top.after); } };
      model.change = function (label, fn, scope) { const r = orig.change.call(model, label, fn, scope); sendTop(); return r; };
      model.commit = function (label) { const r = orig.commit.call(model, label); sendTop(); return r; };
      const topLabel = (st) => (st.length ? st[st.length - 1].label || '' : '');
      model.undo = () => { const l = topLabel(client.undoStack); return client.undo() ? l : null; };
      model.redo = () => { const l = topLabel(client.redoStack); return client.redo() ? l : null; };
      model.canUndo = () => !!client && (client.canUndo() || client.pending.some((p) => p.kind === 'do'));
      model.canRedo = () => !!client && client.canRedo();
      live.restore = () => { for (const k of Object.keys(orig)) delete model[k]; };
      return live;
    },
    unbind() { live.restore?.(); releaseIds(); model.undoStack = []; model.redoStack = []; client = null; },
    afterApply() { if (!queued) { queued = true; Promise.resolve().then(() => { queued = false; live.onApplied?.(); }); } },
  };
  return live;
}

/** Studio's entry point: the adapter for the model open in this window (window.modelcraft), or null. */
export function createLiveAdapter({ host } = {}) {
  const app = globalThis.modelcraft;
  if (!app || !app.model) return null;
  const a = createLive(app.model, { here: app.here });
  a.onApplied = () => { try { app.afterHistory?.(); app.view?.invalidate?.(); } catch (e) { console.error(e); } };
  const lv = host && host.live;
  if (lv && lv.on) {
    let offs = [];
    const say = (m) => { try { app.print ? app.print(m) : null; } catch { /* no message line */ } };
    const off = lv.on((c) => {
      if (c && c.adapter === a) { a.bind(c); offs = messages(c, say); offs.push(attachPresence(c, a, presenceView(app), { t })); app.live = a; }
      else if (!c && a.client) { offs.forEach((f) => f()); a.unbind(); app.live = null; off(); }
    });
  }
  return a;
}

/** A browser opening a link with #live=<code> (a page a host serves on the LAN) or ?live=<ROOM>#<secret> joins. */
/**
 * Where ModelCraft's pointer is and where others' go (0.9 SU.1112, live-presence.js): model metres on the plane through
 * the view's centre, facing the camera; the selection as its bounding box (tools.selBox, in the open group's world).
 */
export function presenceView(app) {
  const cam = () => app.cam;
  return {
    // 0.9 ED.1: follow a view — ModelCraft's own camera (camera.js: eye, target, fov, persp)
    snap() { const c = cam(); if (!c || !c.eye) return null; return c.persp === false ? { k: '3d', e: c.eye, t: c.target, o: 1, z: c.height } : { k: '3d', e: c.eye, t: c.target, f: c.fov }; },
    apply(vw) {
      const c = cam(); if (!c || !c.set || !vw || vw.k !== '3d') return false;
      c.set({ eye: vw.e, target: vw.t, fov: vw.f || c.fov, persp: !vw.o });
      if (vw.o && vw.z && c.persp === false) { const d = vw.z / (2 * Math.tan((c.fov * Math.PI) / 360)), dir = [c.eye[0] - c.target[0], c.eye[1] - c.target[1], c.eye[2] - c.target[2]], n = Math.hypot(...dir) || 1; c.eye = c.target.map((v, i) => v + (dir[i] / n) * d); }
      if (app.view && app.view.invalidate) app.view.invalidate();
      return true;
    },
    get el() { return app.view && (app.view.over || app.view.gl); },
    toModel(x, y, w) {
      const c = cam();
      if (!c || !c.ray) return null;
      const k0 = c.w / (w || c.w), r = c.ray(x * k0, y * k0), n = c.axes().z;
      const den = dot(n, r.d);
      if (Math.abs(den) < 1e-12) return null;
      const k = dot(n, sub(c.target, r.o)) / den;
      return Number.isFinite(k) ? [r.o[0] + r.d[0] * k, r.o[1] + r.d[1] * k, r.o[2] + r.d[2] * k] : null;
    },
    toScreen(p, w) {
      const c = cam();
      const s = c && c.project ? c.project([p[0], p[1], p[2] || 0]) : null;
      if (!s || s[2] < -1 || s[2] > 1) return null;
      const k = (w || c.w) / c.w;
      return [s[0] * k, s[1] * k];
    },
    selection: () => { const b = app.tools && app.tools.selBox ? app.tools.selBox() : null; return b ? [[...b.min, ...b.max]] : []; },
    hidden: () => { const e = app.view && (app.view.over || app.view.gl); return !e || !e.isConnected || e.offsetParent === null; },
  };
}

export async function joinFromPage(app, fileHost, w = globalThis) {
  return joinPageInvite(app, fileHost, w, createLiveAdapter, () => t('live.guest'));
}
