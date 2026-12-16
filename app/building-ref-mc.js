/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: a host window's hand-over; ModelCraft says nothing to the person here. */
/**
 * building-ref-mc.js — a whole building shown beside the model as a read-only reference (FX.1296, SuperCad Studio's request s-2910).
 * The host window (SuperCad Studio) reads the building's triangles out of BimCraft's open model and hands them over; this draws them as grey, translucent three.js
 * objects BESIDE the model, exactly like the neighbors of a Part link (part-link-mc.js contextObject): never picked, never snapped to, never saved, never in an
 * export. `set()` again replaces what is shown (the building changed); `clear()` takes it away. Metres, Z up, the model's own axes.
 *
 *   mountBuildingRef({ view, THREE }) → { set({ name, positions (Float32Array xyz metres), indices (Uint32Array) }) → { triangles }, clear(), state() → { shown, triangles, name } }
 *   window.modelcraft.buildingRef is this object.
 */
export function mountBuildingRef({ view, THREE }) {
  let group = null, info = { shown: false, triangles: 0, name: '' };
  const drop = () => { if (group) { view.scene.remove(group); group.traverse?.((o) => { o.geometry?.dispose?.(); }); group = null; } };
  function set({ name = '', positions, indices }) {
    drop();
    if (!positions || !indices || !indices.length) { info = { shown: false, triangles: 0, name: '' }; view.invalidate?.(); return { triangles: 0 }; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(positions), 3));   // copies made in THIS window: the arrays come from the host window, and three.js tests `instanceof Float32Array` (a typed array of another window fails it)
    geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(indices), 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
    const lineMat = new THREE.LineBasicMaterial({ color: 0x6b7680, transparent: true, opacity: 0.6 });
    const m = new THREE.Mesh(geo, mat); m.name = name || 'building'; m.userData.readOnly = true; m.raycast = () => {};
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), lineMat); e.raycast = () => {};
    group = new THREE.Group(); group.name = 'building-reference'; group.userData.readOnly = true; group.add(m, e);
    view.scene.add(group); view.invalidate?.();
    info = { shown: true, triangles: indices.length / 3, name };
    return { triangles: info.triangles };
  }
  function clear() { drop(); info = { shown: false, triangles: 0, name: '' }; view.invalidate?.(); }
  return { set, clear, state: () => ({ ...info }) };
}
