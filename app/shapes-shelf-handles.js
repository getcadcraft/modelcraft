/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-handles.js: size handles on a placed Shapes shelf shape (0.15 MW.608). Select one placed shape that still has its
 * recipe (MeshDef.shape, kept in the model file) and a small square appears at the end of each of its sizes that has a direction
 * (width, depth, height, radius, thickness): drag it and the shape is rebuilt as you go, the size and its value shown beside the
 * handle. The maths is shapes-shelf-place.js (handlePoint, localDrag, sizeFromDrag); this file only reads the pointer, draws and
 * edits the model. The whole drag is one undo step. Sizes snap to a tenth-of-the-size step; Alt turns snapping off. A shape
 * that was edited as plain geometry since (push/pull, a modifier on its mesh) has no handles; a shape that was turned, moved
 * or scaled keeps them in its own axes. With the shelf's "From the middle" switch on, the middle of the shape stays where it is
 * during the drag (the placement moves as the shape grows). Works with the Select tool and the Shapes tool; mouse and pen (touch is not built).
 *
 *   mountShapeHandles({ ui, host, view, model, tools, t })   once, after the view and the pointer code exist
 *   shapeHandlesOf(model, path, sel)                         the handles now (or null): {iid, def, id, sizes, W, list:[{k, p, axis, value, param}]}
 *
 * Adds `handles-size` to window events: `cc-mc-shape-sizes` {id, sizes} when a drag ends, so the shelf's panel follows.
 */
import { handleSizes, handlePoint, localDrag, sizeFromDrag, shapeMesh, meshSig, recipeOf, keepMiddle, keepFarEnd, middleRate, loadFromMiddle } from './shapes-shelf-place.js';
import { makeShape, clampSizes, shapeProblem } from './shapes-shelf.js';
import { shWord } from './shapes-shelf-words.js';
import { apply, applyDir, mmul, norm, lineLine, dot, sub } from './vec.js';
import { formatLength } from './units.js';
import { niceStep } from './view-floor-mc.js';

const sigCache = new WeakMap();   // Mesh → {v, sig}
const sigOf = (mesh) => { const c = sigCache.get(mesh); if (c && c.v === mesh.v) return c.sig; const sig = meshSig(mesh); sigCache.set(mesh, { v: mesh.v, sig }); return sig; };

/** The size handles of the one selected placement, or null: {iid, def, id, sizes, W (shape → world), list}. */
export function shapeHandlesOf(model, path, sel) {
  if (!sel || sel.length !== 1 || sel[0].t !== 'i') return null;
  const ctx = model.context(path) || model.context([]);
  const inst = ctx?.def.insts.get(sel[0].id), def = inst && model.def(inst.def), sh = def?.shape;
  if (!sh || !def.mesh || def.mods?.length || def.curve || sigOf(def.mesh) !== sh.sig) return null;
  const hs = handleSizes(sh.id);
  if (!hs.length) return null;
  const W = mmul(ctx.m, inst.m), list = [];
  for (const h of hs) {
    const lp = handlePoint(sh.id, sh.sizes, h.k);
    if (!lp || !Number.isFinite(sh.sizes[h.k]) || h.whole?.fixed?.(sh.sizes)) continue;
    const dirV = h.dir === 'z' ? [0, 0, 1] : h.dir === 'y' ? [0, 1, 0] : [1, 0, 0];
    list.push({ k: h.k, p: apply(W, lp), axis: norm(applyDir(W, dirV)), value: sh.sizes[h.k], param: h.param, whole: h.whole });
  }
  return list.length ? { iid: sel[0].id, def, id: sh.id, sizes: sh.sizes, W, list } : null;
}

export function mountShapeHandles({ ui, host, view, model, tools, t }) {
  const over = ui.over;
  let hot = -1, drag = null;
  const active = () => tools.name === 'select' || tools.name === 'shapes';
  const now = () => (active() ? shapeHandlesOf(model, host.path, host.sel) : null);
  const pos = (e) => { const r = over.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const nameOf = (id) => shWord('sh.shape.' + id.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()));
  const label = (H, i) => textOf(H.list[i]);
  // a whole count reads "5 studs"; a length "Width: 2 m"
  const textOf = (h) => (h.whole ? t('sh.count.' + h.whole.word, { n: h.value }) : shWord('sh.size.' + h.k) + ': ' + (h.param?.angle ? +h.value.toFixed(1) + '°' : formatLength(h.value, model.units)));

  const hit = (H, p, touch) => {
    const vp = host.cam.viewProj();
    let best = -1, bd = touch ? 20 : 9;
    H.list.forEach((h, i) => { const s = host.cam.project(h.p, vp); if (s) { const d = Math.hypot(s[0] - p.x, s[1] - p.y); if (d < bd) { bd = d; best = i; } } });
    return best;
  };

  // ---- drawing (the view's own hook for the app's marks) ----
  const before = view.drawExtra;
  view.drawExtra = (g, project, c) => {
    before?.(g, project, c);
    const H = drag ? drag.H : now();
    if (!H) return;
    g.save();
    H.list.forEach((h, i) => {
      const s = project(h.p);
      if (!s) return;
      const on = drag ? drag.i === i : hot === i;
      g.setLineDash([]); g.lineWidth = 1.5; g.strokeStyle = c.sel; g.fillStyle = on ? c.sel : c.bg;
      g.fillRect(s[0] - 5, s[1] - 5, 10, 10); g.strokeRect(s[0] - 5, s[1] - 5, 10, 10);
      if (on) {
        g.font = '12px system-ui, sans-serif'; g.textBaseline = 'middle';
        const txt = textOf(h), w = g.measureText(txt).width;
        g.fillStyle = c.bg; g.globalAlpha = 0.85; g.fillRect(s[0] + 9, s[1] - 10, w + 8, 20); g.globalAlpha = 1;
        g.fillStyle = c.ink; g.fillText(txt, s[0] + 13, s[1]);
      }
    });
    g.restore();
  };

  // ---- the drag ----
  const rebuild = (sizes, first) => {
    const { H } = drag, id = H.id, path = host.path.slice(), iid = H.iid;
    const solid = makeShape(id, sizes);
    if (!solid) return false;
    const fn = (m) => {
      const c = m.context(path) || m.context([]), inst = c.def.insts.get(iid);
      if (!inst) throw new Error('gone');
      const old = m.def(inst.def), md = m.newMeshDef(shapeMesh(solid), old?.name);
      md.shape = recipeOf(id, sizes, md.mesh);
      if (drag.centre && old?.mesh) inst.m = keepMiddle(inst.m, old.mesh, md.mesh);   // amendLast starts again from before the drag
      else inst.m = keepFarEnd(inst.m, id, drag.from, sizes, drag.k);
      inst.def = md.id;
      m.purge();
    };
    try {
      if (first) { model.change(t('sh.handle.undo', { name: nameOf(id) }), fn); drag.step = model.lastStep(); return true; }
      if (!model.amendLast(drag.step, fn)) return false;
      drag.step = model.lastStep();
      return true;
    } catch { return false; }
  };
  const move = (e) => {
    const d = drag, p = pos(e), ray = host.cam.ray(p.x, p.y);
    const L = lineLine(ray.o, ray.d, d.P0, d.axis);
    if (!L) return;
    if (d.s0 === null) d.s0 = L.s;
    const dw = [d.axis[0] * (L.s - d.s0), d.axis[1] * (L.s - d.s0), d.axis[2] * (L.s - d.s0)];
    const step = e.altKey ? 0 : niceStep(d.from[d.k] > 0 ? d.from[d.k] : d.H.list[d.i].param.def);
    const v = sizeFromDrag(d.H.id, d.k, d.from, localDrag(dw, d.W0), step, d.rate);
    if (v === null || (!d.moved && Math.abs(v - d.from[d.k]) < 1e-12)) return;
    if (d.last !== null && Math.abs(v - d.last) < 1e-12) return;
    const sizes = clampSizes(d.H.id, { ...d.from, [d.k]: v });
    // sizes the recipe refuses are not taken: the shape stays as it was and the reason is said
    const bad = shapeProblem(d.H.id, sizes);
    if (bad) { host.print?.(shWord('sh.roof.bad.' + bad)); return; }
    if (!rebuild(sizes, !d.moved)) { end(false); return; }
    d.moved = true; d.last = v;
    const H = shapeHandlesOf(model, host.path, [{ t: 'i', id: d.H.iid }]);
    if (H) { drag.H = H; H.list.forEach((h) => { if (h.k === d.k) h.value = sizes[d.k]; }); }
    host.changed?.();
    host.print?.(label(drag.H, d.i));
    view.invalidate();
  };
  const end = (keep = true) => {
    const d = drag;
    drag = null;
    if (!d) return;
    try { over.releasePointerCapture(d.pid); } catch { /* not captured */ }
    if (d.moved && keep) {
      const sh = d.H.def && model.def(model.context(host.path)?.def.insts.get(d.H.iid)?.def)?.shape;
      if (sh) window.dispatchEvent(new CustomEvent('cc-mc-shape-sizes', { detail: { id: sh.id, sizes: { ...sh.sizes } } }));
    }
    host.changed?.();
    view.invalidate();
  };

  // ---- pointer: before the tools see it (the stage is above the view's own surface in the capture phase) ----
  const stage = ui.stage;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== over || e.button !== 0 || e.pointerType === 'touch' || drag || tools.tool?.busy) return;
    const H = now();
    if (!H) return;
    const p = pos(e), i = hit(H, p, false);
    if (i < 0) return;
    e.stopPropagation(); e.preventDefault();
    const h = H.list[i], ray = host.cam.ray(p.x, p.y), L = lineLine(ray.o, ray.d, h.p, h.axis);
    try { over.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ }
    let centre = false;
    try { centre = loadFromMiddle(window.localStorage); } catch { /* no store: off */ }
    drag = { H, i, k: h.k, P0: h.p, axis: h.axis, W0: H.W, from: { ...H.sizes }, centre, rate: centre ? middleRate(H.id, H.sizes, h.k) : null, s0: L ? L.s : null, moved: false, last: null, step: null, pid: e.pointerId };
    host.print?.(h.param.angle ? shWord('sh.roof.handle') : t(h.whole ? 'sh.handle.hint-whole' : centre ? 'sh.handle.hint-middle' : 'sh.handle.hint', { size: shWord('sh.size.' + (h.param.word || h.k)) }));
    view.invalidate();
  }, true);
  stage.addEventListener('pointermove', (e) => {
    if (drag) { if (e.pointerId !== drag.pid) return; e.stopPropagation(); move(e); return; }
    if (e.target !== over || e.pointerType === 'touch') return;
    const H = now(), i = H ? hit(H, pos(e), false) : -1;
    if (i !== hot) { hot = i; over.style.cursor = i >= 0 ? 'ew-resize' : ''; view.invalidate(); }
  }, true);
  const up = (e) => { if (drag && e.pointerId === drag.pid) { e.stopPropagation(); end(true); } };
  stage.addEventListener('pointerup', up, true);
  stage.addEventListener('pointercancel', up, true);
  window.addEventListener('keydown', (e) => { if (drag && e.key === 'Escape') { e.stopPropagation(); if (drag.moved) { const d = drag; drag = null; try { over.releasePointerCapture(d.pid); } catch { /* */ } model.undo(); host.changed?.(); view.invalidate(); } else end(false); } }, true);
  return { handles: now, get dragging() { return !!drag; } };
}
