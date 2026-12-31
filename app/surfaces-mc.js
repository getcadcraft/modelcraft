/* SPDX-License-Identifier: Apache-2.0 */
/**
 * surfaces-mc.js — ModelCraft's thin adapter for the Surfaces panel (0.8 round 3, model_PART_3; SU.747b, cc-nurbs mounted). The panel,
 * its session and its three.js drawing are the shared cc-nurbs-ui (./nurbs-ui/, byte copies of lib/nurbs-ui via tools/nurbs-ui/sync.mjs);
 * the geometry is cc-nurbs (./nurbs/, copies of lib/nurbs via tools/nurbs/sync.mjs). What is ModelCraft's here, and only here:
 *   - the patch set is kept in the .modelcraft file through the doc-data hook (`addons.nurbs` = { doc }), outside the model's undo like the
 *     file's materials; the panel has its own Undo / Redo (one step per command);
 *   - the model is in metres and cc-nurbs in millimetres (display scale 0.001; picked points × 1000);
 *   - picking in 3D: a click on the view while a command waits for a curve, surface, edge or end (capture phase, before the tools), and
 *     a point-picking tool ('nurbspts') that uses ModelCraft's own snapping (Tools.snap);
 *   - continuity problems go to the shell's Problems (source 'modelcraft.nurbs', fix "Match" = surface.match, one panel undo step);
 *   - solids (0.9 DC.54, session nurbs-09): the Booleans run on ModelCraft's own manifold-3d (solids.js, loaded on the first one), and
 *     "Add to the model" makes a NURBS solid one closed group of the model (its faces as triangles within 0.05 mm), through the same
 *     bake the node editor uses (modelcraft.js bakeNodeMeshes: ONE model undo step); the patch set keeps the exact solid.
 *
 *   - scan fit (0.9 SU.1082, session reverse-nurbs-09): the Scan group fits planes, cylinders and free-form patches to the selected mesh
 *     (or everything shown) through `scan()` → { positions (mm), indices }; the numbers come from cc-nurbs reverse.js.
 *
 *   - SubD cage (0.9 D9.8): `cage()` → { verts (mm), quads } of the selected mesh; each regular quad becomes an exact bicubic surface (cc-nurbs cage.js).
 *
 *   mountSurfacesMc({ box, model, view, cam, tools, docData, t, print, save, open, base, afterDraw, redrawn, bake, scan, cage }) → { session, display, panel, refresh(), box() }
 *   redrawn() runs when what is drawn may have changed; box() → { min, max } of it in the model's meters, null when nothing is (Zoom extents)
 *   window.modelcraft.surfaces (tests) = that object once mounted.
 */
import * as THREE from 'three';
import { inUnit, stepUnitOf } from './step-unit.js';   // MW.1740
import * as N from './nurbs/index.js';
import { Session } from './nurbs-ui/session.js';
import { NurbsDisplay, polePress, boxPress } from './nurbs-ui/display.js';
import { mountSurfacesPanel } from './nurbs-ui/panel.js';
import { pointWords } from './decimal-comma.js';   // MW.1746
import { Tool, registerTool } from './tools.js';
import { solidLook } from './surfaces-bake-mc.js';   // MW.1742
import { keepInFile } from './surfaces-file-mc.js';   // MW.1749

const MM = 1000;   // model metres → cc-nurbs millimetres

/** Point picking with ModelCraft's inference: each click adds the snapped point; Enter / double click finishes, Esc cancels. */
class NurbsPointsTool extends Tool {
  constructor(T, name, arg = {}) { super(T, name); this.arg = arg; this.pts = []; }
  get hint() { return this.arg.hint ? this.arg.hint(this.pts.length) : ''; }
  get lockable() { return true; }
  move(ev) { const r = this.snap(ev, { from: this.pts.length ? this.pts[this.pts.length - 1] : null }); this.h.overlay({ marker: this.marker(r), points: this.pts }); }
  down(ev) {
    const r = this.snap(ev, { from: this.pts.length ? this.pts[this.pts.length - 1] : null });
    if (!r || !r.p) return;
    const last = this.pts[this.pts.length - 1];
    if (ev.count >= 2 || (last && Math.hypot(r.p[0] - last[0], r.p[1] - last[1], r.p[2] - last[2]) < 1e-9)) { this.finish(); return; }
    this.pts.push(r.p.slice());
    this.busy = true;   // the page's Enter calls finish() on a busy tool
    if (this.arg.max && this.pts.length >= this.arg.max) { this.finish(); return; }   // MW.1633: one point wanted: one click
    this.h.tip(this.hint);
  }
  snap(ev, opts) { return this.T.snap(ev, opts); }
  finish() { const pts = this.pts, done = this.arg.done; this.pts = []; this.busy = false; this.arg.done = null; done?.(pts); this.T.set('select'); }
  cancel() { const done = this.arg.done; this.arg.done = null; done?.(null); super.cancel(); }
}
registerTool('nurbspts', NurbsPointsTool);

export function mountSurfacesMc({ box, model, view, cam, tools, docData, t, print, save, open, base, afterDraw, over, redrawn = () => {}, bake = null, scan = null, cage = null }) {
  const store = docData.forAddon('nurbs');
  let viewOpts = { mode: 'shaded', cvs: false };
  let src = null, panel = null, collecting = false, quiet = false;
  const display = new NurbsDisplay(THREE, N, view.scene, { scale: 1 / MM });
  const label = (l) => t('nurbs.ui.undo.label') + ': ' + l;
  // ---- 0.12 KRN.1 phase 3: the Exact Solids add-on (addons/exact-solids, off unless added). While it is on (window.ccExactSolids), the
  // panel's solid commands run through the kernel contract (the add-on's surfaces.js): Booleans by the registry's pick(), fillets with
  // corner blends, chamfers and shells by the smlib engine. The panel (nurbs-ui) is not changed: it is handed a cc-nurbs namespace whose
  // tools.run and command table ask the add-on first; while the add-on is off both pass straight through to cc-nurbs.
  const xs = () => { try { const X = globalThis.ccExactSolids; return X && X.on && X.surfaces && localStorage.getItem('cc.solid.engine') !== 'mesh' ? X : null; } catch { return null; } };
  const xsHooks = { status: (text) => { setTimeout(() => print(text), 0); }, picks: () => session.picks };
  const NK = { ...N, tools: { ...N.tools,
    get COMMANDS() { const X = xs(); return X ? X.surfaces.commands(N) : N.tools.COMMANDS; },
    run: (doc, id, args, env) => { const X = xs(); return X ? X.surfaces.run(N, doc, id, args, env, xsHooks) : N.tools.run(doc, id, args, env); } } };
  const tx = (k, v) => { const X = typeof k === 'string' && k.startsWith('xs.') ? xs() : null; return X ? X.t(k.slice(3), v) : pointWords(k, t(k, v)); };   // MW.1746: pointWords
  const session = new Session(NK, {
    onChange: (why) => {
      if (why === 'cmd') { const X = xs(); if (X && session.cmd) { X.surfaces.prepare(N, session.cmd); X.startSurfaces = (cmd) => session.start(cmd); } }   // Exact Solids: a fillet, chamfer or shell fetches its engine when it is started
      // MW.1742: a set past what the model file holds for the panel is said, not dropped in silence (hidden objects count too)
      if (why === 'doc' && !quiet) toFile();
      draw();
      if (why === 'doc' || why === 'load') redrawn();
      if (why === 'focus') return;   // MW.545: the panel keeps the box that has focus
      panel?.refresh();
      if (why === 'doc' || why === 'load') src?.invalidate();
    },
  });
  let without = '';   // the surfaces whose kept moves the file has no room for, as last said
  const toFile = () => {
    const left = keepInFile(N, store, session.doc), names = left ? left.slice(0, 3).join(', ') + (left.length > 3 ? ', …' : '') : '';
    if (!left) setTimeout(() => print(t('nurbs.ui.too_big')), 0);
    else if (names && left.join('\n') !== without) setTimeout(() => print(t('nurbs.ui.kept.not_in_file', { names })), 0);
    without = left ? left.join('\n') : '';
  };
  /** The file's patch set (untrusted: cc-nurbs cleans it; a broken one is left out and said). */
  const fromFile = () => {
    const j = store.data('doc');
    quiet = true; without = '';
    try { session.load(j && typeof j === 'object' ? j : null); } catch (e) { session.load(null); print(t(e && e.code ? e.code : 'nurbs.ui.err.failed', (e && e.vars) || { error: String(e?.message || e) })); }
    finally { quiet = false; }
  };
  // MW.772: where a place in mm shows, and the pointer, both in the camera's pixels
  const poleProject = (p) => cam.project([p[0] / MM, p[1] / MM, p[2] / MM]);
  const pointerAt = (ev) => { const r = over.getBoundingClientRect(); return [(ev.clientX - r.left) * (cam.w / r.width), (ev.clientY - r.top) * (cam.h / r.height)]; };
  const shown = () => over.getClientRects().length > 0 && box.getClientRects().length > 0;   // the handle and picks only while the panel shows
  function draw(doc = null) {
    const picks = session.cmd ? session.picks : [];
    display.draw(doc || session.fillView || session.doc, { ...viewOpts, poles: session.cmd ? null : session.poles, picks, tol: 0.05, marks: session.marks(), sides: session.sides() });
    display.fitHandle(poleProject);
    display.view(cam.eye.slice());
    view.invalidate();
  }
  let handleAt = '';
  afterDraw.add(() => {
    const zebra = display.view(cam.eye.slice()), key = JSON.stringify([cam.eye, cam.target, cam.height, cam.w, cam.h]), turned = display.handle && key !== handleAt;
    handleAt = key;
    if (turned) display.fitHandle(poleProject);
    if (zebra || turned) view.invalidate();
  });

  // ---- picking in the view while a command waits (capture phase: the tools never see the click) ----
  const ray = new THREE.Raycaster();
  const onDown = (ev) => {
    if (ev.button === 0 && !session.cmd && tools.name === 'select' && shown() && polePress(ev, {
      session, display, project: poleProject, at: pointerAt, label: t('nurbs.cmd.move_poles'), hold: () => {}, preview: (doc) => { draw(doc); }, moved: (r) => panel.poleMoved(r) })) return;
    // MW.1694: with nothing else waiting for the press, a drag from here boxes control points; a click without a drag stays the tool's
    if (ev.button === 0 && !session.cmd && !collecting && tools.name === 'select' && !tools.tool.busy && shown()) boxPress(ev, {
      session, display, project: poleProject, at: pointerAt, box: over, listed: () => !!tools.tool.h.clarifyOpen?.(),
      takeover: () => { const T = tools.tool; T.start = null; T.ld = null; T.busy = false; T.h.overlay(null); } });
    if (!collecting || ev.button !== 0 || tools.name === 'nurbspts') return;
    const r = over.getBoundingClientRect(), x = (ev.clientX - r.left) * (cam.w / r.width), y = (ev.clientY - r.top) * (cam.h / r.height);
    const q = cam.ray(x, y);
    ray.set(new THREE.Vector3(...q.o), new THREE.Vector3(...q.d));
    ray.params.Line = { threshold: cam.pixelSize(cam.target) * 6 };
    const hit = display.pick(ray, { skip: session.pickSkip });
    if (!hit) {   // MW.1624: Up to, a click on a body of the model: it is a mesh, so say what to do with it
      if (!session.wantsTarget) return;
      const meshes = [];
      view.root.traverse((o) => { if (o.isMesh && o.visible) meshes.push(o); });
      view.root.updateMatrixWorld(true);
      if (ray.intersectObjects(meshes, false).length) { ev.stopPropagation(); ev.preventDefault(); print(t('nurbs.err.extend_mesh')); }
      return;
    }
    ev.stopPropagation(); ev.preventDefault();
    if (!session.pick(hit) && !session.pick({ id: hit.id })) print(t('nurbs.ui.pick.miss'));
  };
  over.addEventListener('pointerdown', onDown, true);

  // MW.1740: the panel's STEP file is in the model's unit. cc-nurbs writes millimeters, so this is the last step before the download
  // (`exact`: the panel's Import… reads the file back as exact surfaces)
  const saveFile = (name, text, type) => {
    if (!/\.(step|stp)$/i.test(name)) return save(name, text, type);
    const r = inUnit(text, stepUnitOf(model), { exact: true });
    if (r.why) setTimeout(() => print(t('app.export.step_mm_kept', { why: r.why })), 0);   // after the panel's own status line
    return save(name, r.text, type);
  };

  const host = {
    groups: () => { const X = xs(); return X && X.surfaces.groups ? X.surfaces.groups() : []; },   // 0.12: the Exact Solids add-on's buttons (Chamfer edges, Shell)
    t: tx, poles: true, session, get view() { return viewOpts; },
    setView: (v) => { viewOpts = { mode: ['shaded', 'zebra', 'curvature'].includes(v.mode) ? v.mode : 'shaded', cvs: !!v.cvs, comb: !!v.comb, iso: [0, 4, 8, 16, 32].includes(v.iso) ? v.iso : 0, net: v.net && typeof v.net === 'object' ? v.net : null }; draw(); panel?.refresh(); },   // 0.13 ORS4.37: the curvature comb and the isocurves
    viewDir: () => { const d = [cam.target[0] - cam.eye[0], cam.target[1] - cam.eye[1], cam.target[2] - cam.eye[2]]; return d.some((x) => x) ? d : null; },   // 0.14 MW.409: Project curve along the view
    collecting: (on) => { if (on !== collecting) { collecting = on; if (on) print(t('nurbs.ui.pick.hint')); } },
    pickPoints: (max = 0) => new Promise((resolve) => {
      tools.set('nurbspts', { max, hint: (n) => t(session.cmd === 'surface.points' ? 'nurbs.ui.scatter.pick_hint' : 'nurbs.ui.points.hint', { n }), done: (pts) => resolve(pts ? pts.map((p) => p.map((v) => Math.round(v * MM * 1e6) / 1e6)) : null) });
      over.focus({ preventScroll: true });
    }),
    save: saveFile, open, base, print, range: () => display.range(), combReport: () => display.combReport(),
    exact: async (file) => { const [X, C] = await Promise.all([import('./convert/exact.js'), import('./convert/cue.js')]); return X.exactFromEngine(file, { cue: () => C.openCue({ t: tx, module: X.exactKind(file.name) === 'step' ? 'step' : 'iges' }) }); },   // MW.1210: an IGES or STEP file our own readers cannot take whole is read with exact surfaces (conversion engine, then our STEP reader)
    threedm: async (file) => (await import('./exact-3dm.js')).exactFrom3dm(N, file),   // MW.947: Import takes a .3dm's curves and surfaces
    threedmOut: async (objects, userText, layers) => (await import('./io/3dm/write.js')).write3dm({ application: 'ModelCraft', objects, userText, layers }),   // MW.948 (layers: MW.1742)
    cloud: (map, tol) => { display.setCloud(map, tol); view.invalidate(); },   // the scan fit's deviation map (0.9 round 2)
    cage: cage ? { get: cage } : null,   // 0.9 D9.8: SubD cage to exact surfaces (the selected mesh's quads, mm)
    scan: scan ? { get: scan } : null,   // 0.9 SU.1082: Fit surfaces to the selected mesh (mm)
    manifold: () => import('./solids.js').then((L) => L.manifold()),
    bake: bake ? {
      label: t('nurbs.ui.solid.bake_mc'),
      run: (id) => {
        try {
          const b = N.solid.solid(session.doc, id), m = N.solid.mesh(session.doc, id, { tol: 0.05 });
          const look = solidLook(N, session.doc, b.faces, m.triFace);   // MW.1742: colours, the layer as a tag, hidden
          const me = { positions: m.positions, indices: m.indices, name: b.name || t('nurbs.ui.solid.bake_name', { id }), ...look };
          bake([me]);
          print(t('nurbs.ui.solid.baked_mc', { name: b.name || id, n: m.indices.length / 3, volume: Math.round(m.report.volume * 100) / 100 })
            + (me.unseen ? ' ' + t('nurbs.ui.solid.baked_' + me.unseen, { tag: me.tag }) : ''));
        } catch (e) { print(t(e && e.code ? e.code : 'nurbs.ui.err.failed', (e && e.vars) || { error: String(e?.message || e) })); }
      },
    } : null,
  };
  panel = mountSurfacesPanel(box, host);
  // 0.12 KRN.1 phase 3c: the add-on's buttons come and go with its switch (the panel reads host.groups at every draw)
  if (typeof window !== 'undefined') window.addEventListener('cc-exact-solids', () => { try { panel.refresh(); } catch { /* the panel is gone */ } });
  { const X = xs(); if (X) X.startSurfaces = (cmd) => session.start(cmd); }
  store.onOpen(() => fromFile());
  fromFile();

  // ---- continuity as shared Problems (rule 29) ----
  const go = () => {
    const P = window.ccProblems;
    if (!P) return;
    src = P.source({ id: 'modelcraft.nurbs', kind: 'check', label: t('nurbs.ui.title'),
      run: () => (session.doc.items.some((i) => i.kind === 'surface') ? N.doc.continuity(session.doc).problems : []),
      fix: async (p, f) => {
        if (f.action !== 'nurbs.match') return false;
        const r = session.match(f.args, label(t('nurbs.cmd.match_surface')));
        if (!r.ok) print(t(r.error.key, r.error.vars));
        return r.ok;
      } });
    src.invalidate();
  };
  if (document.getElementById('cc-problems')) { if (window.ccProblems) go(); else document.addEventListener('cc-problems-ready', go, { once: true }); }

  /** The drawn curves and surfaces as one box; a hidden item, and one on a hidden layer, does not count. */
  const drawnBox = () => {
    const bb = new THREE.Box3();
    for (const { obj } of display.cache.values()) {
      if (!obj.visible) continue;
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();   // kept with the geometry until the item changes
      const b = obj.geometry.boundingBox;
      if ([...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite)) bb.union(b);   // one too large to draw must not take the camera with it
    }
    return bb.isEmpty() ? null : { min: bb.min.toArray(), max: bb.max.toArray() };
  };

  return { session, display, panel, box: drawnBox, refresh: () => { draw(); panel.refresh(); }, newFile: () => { quiet = true; session.load(null); quiet = false; } };
}
