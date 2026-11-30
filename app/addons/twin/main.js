/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — the panel's words are lib/twin's (words.js) through api.t; this file only wires the host. */
/**
 * main.js — the Digital twin add-on for ModelCraft (0.9 TW), on the shared add-on API: a thin adapter over lib/twin (synced into ../../twin/ by tools/twin/sync.mjs; nobody edits that copy). It hands the
 * shared panel the Material flow code and layout, the 3D view, the model's bodies and timeline, and the video encoder. Settings go in the .modelcraft file (window.ccDocData('twin'), key 'setup').
 * The flow code is imported from the flow add-on's folder: it works whether or not that add-on is switched on, but laying a layout out by hand needs it on.
 */
import * as THREE from 'three';
import { mountTwin, CSS } from '../../twin/ui.js';
import { faceTable } from '../../twin/behaviours.js';
import { MeshPicker } from '../../mesh/pick.js';
import { partsOf, regionsOf } from './parts.js';
import { TwinView } from '../../twin/view3d.js';
import { Sim, simulate } from '../../flow/sim.js';
import { buildGraph, cleanLayout, newLayout, addAfter, connect } from '../../flow/layout.js';
import { defaults } from '../../flow/catalog.js';
import { makePlayer } from '../../flow/playback.js';
import * as ANIM from '../../render/anim.js';
import { videoSupport, createVideoSink } from '../../render/video.js';

/** Column-major 4x4: A · B, and the inverse of a placement (null when it has none). */
const mul4 = (A, B) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += A[k * 4 + r] * B[c * 4 + k]; return o; };
function inv4(m) {
  const a = Array.from(m), n = 4, I = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (r === c ? 1 : 0))), A = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => a[c * 4 + r]));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (!(Math.abs(A[p][c]) > 1e-12)) return null;
    [A[c], A[p]] = [A[p], A[c]]; [I[c], I[p]] = [I[p], I[c]];
    const d = A[c][c]; for (let k = 0; k < n; k++) { A[c][k] /= d; I[c][k] /= d; }
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; if (f) for (let k = 0; k < n; k++) { A[r][k] -= f * A[c][k]; I[r][k] -= f * I[c][k]; } }
  }
  const o = new Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = I[r][c]; return o;
}

export function activate(api) {
  const id = (api.addon && api.addon.id) || 'twin';
  const docApi = typeof window.ccDocData === 'function' ? window.ccDocData(id) : null;
  const flowDoc = typeof window.ccDocData === 'function' ? window.ccDocData('flow') : null;
  const style = document.createElement('style'); style.setAttribute('data-addon', id); style.textContent = CSS; document.head.append(style);
  const mc = () => window.modelcraft;

  let own = null;   // a layout loaded while Material flow is off: it stays in the model file so switching flow on finds it
  const layout = () => {
    if (window.ccFlow && typeof window.ccFlow.layout === 'function') return window.ccFlow.layout();
    if (own) return own;
    const raw = flowDoc ? flowDoc.data('layout') : null;
    return raw ? cleanLayout(raw).layout : null;
  };
  const listeners = new Set();
  let seen = '';
  const sig = () => { const l = layout(); return l ? JSON.stringify(l.items) : ''; };
  const setLayout = (L) => {
    if (window.ccFlow && typeof window.ccFlow.load === 'function') window.ccFlow.load(L);
    else { own = cleanLayout(L).layout; if (flowDoc) flowDoc.setData('layout', own); }
    seen = sig();   // our own change: the panel knows, and the watch below must not throw away a run made right after it
  };
  if (flowDoc) flowDoc.onOpen(() => { own = null; for (const f of listeners) f(); });

  const hideFlow = (hide) => {
    const s = mc()?.view?.scene; if (!s) return;
    for (const name of ['flow-layout', 'flow-playback']) { const g = s.getObjectByName(name); if (g) g.visible = !hide; }
    mc().view.invalidate();
  };
  // TW.13: a joint moves the model's own part in the view through ModelCraft's display hook (view3d.js setDisplayMatrix: display only, never saved, not in
  // undo), in place of the library's moving copy; the part goes home when the joint is home, the run is dropped, the show is switched off or the add-on goes.
  // The parts a joint carries (behaviour.carries) come in the same list, already moved along (lib/twin jobs.js carriedPoses).
  const moved = new Set();   // definition ids this add-on has given a display matrix
  const canMove = () => typeof mc()?.view?.setDisplayMatrix === 'function';
  const sendHome = () => { const v = mc()?.view; if (v && typeof v.setDisplayMatrix === 'function') for (const d of moved) v.setDisplayMatrix(d, null); moved.clear(); };
  const movePart = (poses) => {
    const v = mc()?.view, want = new Map();
    for (const p of poses || []) {
      if (p.moved === false || (p.moved === undefined && !(Math.abs(p.value - p.home) > 1e-9))) continue;   // at rest (a carried part too: TW.13 carriedPoses)
      const part = partList().find((q) => q.key === p.part), inv = part && inv4(part.M);
      if (inv) want.set(p.part, mul4(inv, p.matrix));   // the joint's motion in the part's own frame: M⁻¹ · (M · J)
    }
    for (const d of [...moved]) if (!want.has(d)) { v.setDisplayMatrix(d, null); moved.delete(d); }
    for (const [d, J] of want) if (v.setDisplayMatrix(d, J)) moved.add(d);
  };
  const view = {
    make: () => {
      const v = mc()?.view; if (!v || !v.scene) return null;
      const tv = new TwinView(THREE, v.scene, () => v.invalidate());
      if (canMove()) {
        const { drawFrame, dispose } = tv;
        tv.drawJoints = (poses) => movePart(poses);
        tv.drawFrame = function (frame, ...rest) { if (!frame) sendHome(); return drawFrame.call(this, frame, ...rest); };
        tv.clearFrame = function () { sendHome(); return TwinView.prototype.clearFrame.call(this); };
        tv.dispose = function () { sendHome(); return dispose.call(this); };
      }
      return tv;
    },
    hideFlow, redraw: () => { const v = mc()?.view; if (v && typeof v.draw === 'function') v.draw(); }, canvas: () => mc()?.ui?.gl || null,
  };
  const model = api.model && typeof api.model.addBodies === 'function' ? {
    addBodies: (g, b, o) => api.model.addBodies(g, b, o), removeBodies: (g, o) => api.model.removeBodies(g, o),
    /** name of each sub-group → its placement's path in the model (what the timeline keys on). */
    paths(group) {
      const out = new Map(), m = mc().model, tag = (api.addon?.manifest?.name || 'Digital twin') + ' / ' + group;
      for (const [iid, inst] of m.root.insts) {
        if (inst.tag !== tag) continue;
        const d = m.defs.get(inst.def);
        for (const [sid, sub] of d.insts) { const sd = m.defs.get(sub.def); if (sd) out.set(sd.name, [iid, sid]); }
      }
      return out;
    },
  } : null;
  const timeline = { lib: ANIM, anim: () => mc()?.timeline?.anim || null, load: (a) => { const tl = mc()?.timeline; if (tl) tl.load(a); } };
  const download = (name, data, type) => {
    const blob = data instanceof Blob ? data : new Blob([data], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  const pickFile = (accept) => new Promise((resolve) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept;
    inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; if (!f || f.size > 8e6) { resolve(null); return; } resolve({ name: f.name, text: await f.text() }); });
    inp.click();
  });
  let lastSetup = '';
  const load = () => { const s = docApi ? docApi.data('setup') : api.storage.get('setup'); lastSetup = JSON.stringify(s || null); return s; };
  const save = (s) => { const j = JSON.stringify(s); if (j === lastSetup) return; lastSetup = j; if (docApi) docApi.setData('setup', s); else api.storage.set('setup', s); };


  // ---- behaviours on imported parts (TW.13): the parts are the model's mesh definitions; a face is a smooth region of the mesh (an imported STEP face is one) ----
  const cache = new Map();   // part key → { v, topo, regions, faces } (rebuilt when the mesh changes)
  const pickers = new Map();
  const partList = () => { const m = mc()?.model; return m ? partsOf(m) : []; };
  const regionsFor = (part) => {
    const c = cache.get(part.key);
    if (c && c.mesh === part.mesh && c.v === part.mesh.v && c.topo === part.mesh.topo) return c;
    const regions = regionsOf(part.mesh), faces = faceTable(regions.soup);
    const n = { mesh: part.mesh, v: part.mesh.v, topo: part.mesh.topo, regions, faces }; cache.set(part.key, n); return n;
  };
  const pickerFor = (part) => {
    let pk = pickers.get(part.key);
    if (!pk || pk.mesh !== part.mesh || !pk.fresh() || pk.m.some((x, i) => x !== part.M[i])) { pk = new MeshPicker(part.mesh, part.M); pickers.set(part.key, pk); }
    return pk;
  };
  /** The nearest face of any part under a world ray: { part, face (the table's id) } | null. */
  const hitRay = (ray) => {
    let best = null;
    for (const part of partList()) {
      const h = pickerFor(part).hit(ray); if (!h) continue;
      const R = regionsFor(part), id = R.regions.regionOfFace[h.f];
      if (id >= 0 && (!best || h.t < best.t)) best = { part: part.key, face: id, t: h.t };
    }
    return best;
  };
  let pickOff = null;
  const stopPick = () => { if (pickOff) { pickOff(); pickOff = null; } };
  const behaviours = {
    parts: () => partList().map((p) => ({ key: p.key, name: p.name })),
    faces: (key) => { const p = partList().find((q) => q.key === key); return p ? regionsFor(p).faces : []; },
    /** The part's triangles in its own frame (metres) for a copy drawn in a joint's pose: { positions, tris } | null. */
    soup: (key) => { const p = partList().find((q) => q.key === key); if (!p) return null; const r = regionsFor(p).regions.soup; return { positions: r.positions, tris: r.tris }; },
    matrix: (key) => { const p = partList().find((q) => q.key === key); return p ? p.M : null; },
    stopPick,
    pick(cb) {
      stopPick();
      const cv = mc()?.ui?.gl, cam = mc()?.cam; if (!cv || !cam) { cb(null); return; }
      const done = (hit) => { stopPick(); cb(hit); };
      const down = (e) => {
        e.preventDefault(); e.stopPropagation();
        const r = cv.getBoundingClientRect(), hit = hitRay(cam.ray(e.clientX - r.left, e.clientY - r.top));
        done(hit ? { part: hit.part, face: hit.face } : null);
      };
      const key = (e) => { if (e.key === 'Escape') done(null); };
      const host2 = cv.parentElement || cv;   // whatever sits over the canvas (overlays) is under this one: it sees the press first
      host2.addEventListener('pointerdown', down, true); window.addEventListener('keydown', key, true);
      pickOff = () => { host2.removeEventListener('pointerdown', down, true); window.removeEventListener('keydown', key, true); };
    },
  };

  let ui = null, el0 = null;
  const host = {
    t: (k, v) => api.t(k, v), flow: { Sim, simulate, buildGraph, cleanLayout, newLayout, addAfter, connect, defaults, makePlayer },
    layout, setLayout, onLayout: (f) => listeners.add(f), flowOn: () => !!window.ccFlow, load, save, view, model, timeline,
    video: { support: videoSupport, sink: createVideoSink }, behaviours, download, pickFile, confirm: (q) => window.confirm(q),
  };
  if (docApi) docApi.onOpen(() => { if (ui) ui.load(load()); });
  api.ui.panelSection({ id, title: api.t('twin.title'), side: 'right', render(el) {
    if (ui && el0 === el) { ui.refresh(); return; }
    if (ui) ui.destroy();
    el0 = el; ui = mountTwin(el, host);
  } });
  // an edit made in Material flow while the panel is open: pick it up now and then (cheap: a string of the items)
  let partSig = '';
  const watch = setInterval(() => {
    const ps = partList().map((p) => p.key + ':' + p.mesh.v + ':' + p.mesh.topo).join('|');
    if (ps !== partSig) { const first = partSig === ''; partSig = ps; if (!first && ui) { ui.bhRecheck(); ui.refresh(); } }
    const s = sig(); if (s !== seen) { const first = seen === ''; seen = s; if (!first) for (const f of listeners) f(); } }, 1000);
  seen = sig();
  window.ccTwin = { ui: () => ui, host, hitRay };
  api.onDeactivate(() => { stopPick(); sendHome(); clearInterval(watch); if (ui) ui.destroy(); ui = null; hideFlow(false); style.remove(); delete window.ccTwin; });
}
