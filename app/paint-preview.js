/* SPDX-License-Identifier: Apache-2.0 */
/**
 * paint-preview.js: what a color looks like on the selection, before the click (0.16).
 * The preview is its own set of meshes laid over the selected faces and placements. It reads the model and never writes it:
 * no undo step, no dirty mark, nothing saved or shared. The group is in the scene only while the main view draws (show), so
 * pictures, floating views and exports never carry it.
 *
 *   paintPreviewPlan(…)                         → paint-preview-plan.js (pure): what to draw
 *   mountPaintPreview({ view, model })          → { start(plan, stillValid), drop(), get on() }  (also set as view.paintPv)
 */
import * as THREE from 'three';

export function mountPaintPreview({ view, model }) {
  const root = new THREE.Group();
  root.visible = false;
  view.scene.add(root);
  let made = [], valid = null, faceSel = [];
  const mats = new WeakMap();   // the view's material → the same one, a hair closer to the eye
  const nearer = (m) => {
    let x = mats.get(m);
    if (!x) {
      x = m.clone();
      x.onBeforeCompile = m.onBeforeCompile; x.customProgramCacheKey = m.customProgramCacheKey;
      x.clippingPlanes = m.clippingPlanes;
      x.polygonOffset = true; x.polygonOffsetFactor = 0.75; x.polygonOffsetUnits = 0;   // the faces underneath use 1, edges 0
      mats.set(m, x);
    }
    x.opacity = m.opacity; x.transparent = m.transparent;
    return x;
  };
  /** The view's geometry for a definition, built apart from its cache: the caller frees it. */
  const geometry = (def, dflt) => {
    if (def.mesh) return view.meshGeometry(def, dflt);
    const g = view.geometryOf(def, dflt);
    for (const [k, v] of view.cache) if (v === g) view.cache.delete(k);
    return g;
  };
  /** The same definition with other faces (a selection, or its own colors taken away). Nothing of it is written. */
  const standIn = (def, faces) => Object.create(def, { id: { value: 'paint-preview:' + def.id }, faces: { value: faces } });
  const recolor = (f, c) => ({ ...f, color: c || undefined });

  function add(def, dflt, parent) {
    const g = geometry(def, dflt);
    made.push(g);
    const st = view.style, m = view._matSet.on, real = st.mode === 'realistic' && !!view.real;
    const surfaced = st.mode === 'shaded' || st.mode === 'realistic', shade = st.shadows || real;
    const put = (geo, mat) => { const o = new THREE.Mesh(geo, nearer(mat)); o.renderOrder = 1; o.receiveShadow = shade; parent.add(o); };
    if (!g.hasFaces) return;
    put(g.faces, m.front);
    if (m.back) put(g.faces, m.back);
    for (const x of g.mats || []) {
      let t = surfaced && !x.id.startsWith('uv:') ? view.textures?.material(x.id, real) : null;
      if (def.maps && view.mapMaterial && (t || (x.id === 'bake:' && surfaced))) t = view.mapMaterial(t, def.maps);
      put(x.geometry, t ? (x.tinted ? view.tintedMaterial(t) : t) : m.front);
      const bm = t ? m.texBack : m.back;
      if (bm) put(x.geometry, bm);
    }
  }
  const group = (inst, parent) => {
    const grp = new THREE.Group();
    grp.matrixAutoUpdate = false;
    grp.matrix.fromArray(view.displayM?.has(inst.def) ? mul4(inst.m, view.displayM.get(inst.def)) : inst.m);
    parent.add(grp);
    return grp;
  };

  function clear() {
    for (const g of made) { g.faces?.dispose(); g.edges?.dispose(); for (const x of g.mats || []) x.geometry.dispose(); }
    made = []; faceSel = [];
    root.clear();
  }
  const api = {
    get on() { return !!valid; },
    /** The selected faces, drawn as an outline by the overlay while the preview is on (their tint is put away). */
    get faces() { return faceSel; },
    /** Show `plan` until drop(), or until stillValid() says the model, selection or tool is no longer what it was. */
    start(plan, stillValid) {
      api.drop();
      if (!plan || plan.over || !view._matSet || view.style.mode === 'wire' || view.style.mode === 'hidden') return false;
      let at = root;
      for (const inst of plan.chain) at = group(inst, at);
      const cutters = model.cutterDefs ? model.cutterDefs() : new Set(), offTags = model.hiddenTags ? model.hiddenTags() : new Set();
      if (plan.faces.length) {
        const picked = new Map(plan.faces.map((id) => [id, recolor(plan.def.faces.get(id), plan.c)]));
        add(standIn(plan.def, picked), plan.dflt, at);
        faceSel = plan.faces.map((id) => ({ t: 'f', id }));
      }
      const walk = (inst, dflt, parent, depth, strip) => {
        const d = model.def(inst.def);
        if (!d || inst.hidden || depth > 32 || (inst.tag && offTags.has(inst.tag))) return;
        const grp = group(inst, parent);
        if (!d.lattice && !cutters.has(d.id)) add(strip && plan.own.has(d.id) ? standIn(d, new Map([...d.faces].map(([id, f]) => [id, recolor(f, null)]))) : d, dflt, grp);
        for (const k of d.insts.values()) walk(k, k.color || dflt, grp, depth + 1, false);
      };
      for (const iid of plan.insts) walk(plan.def.insts.get(iid), plan.c || plan.dflt, at, 0, true);
      valid = stillValid;
      view.invalidate();
      return true;
    },
    drop() {
      if (!valid) return false;
      valid = null;
      root.visible = false;
      clear();
      view.invalidate();
      return true;
    },
    /** Called by the view around its own draw of the scene: → false when there is no preview. */
    show(on) {
      if (on && valid && !valid()) api.drop();
      if (!valid) return false;
      root.visible = on;
      const tint = view.extras.children.find((o) => o.userData.selFill);
      if (tint) tint.visible = !on;
      return true;
    },
  };
  view.paintPv = api;
  return api;
}

function mul4(a, b) {
  const r = new Array(16);
  for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + rr] * b[c * 4 + k]; r[c * 4 + rr] = s; }
  return r;
}
