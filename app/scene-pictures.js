/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scene-pictures.js (0.14 MW.267): the small picture each scene keeps, the DOM-free part.
 *
 *   In the file a scene may have `pic: {u, m}`: `u` a WebP or JPEG data URL of at most PIC_MAX_CHARS characters (so fifty scenes add
 *   at most a megabyte), `m` the model's fingerprint (modelMark) when it was taken. An optional key: older files open unchanged.
 *   In the page the pictures are kept beside the scene records, not in them (a record holds only a short `pid`), so undo copies do not
 *   carry them: adopt() moves them out after a file opens, forFile() puts them back for saving. A new picture from Add or Update gets a
 *   new pid, so Undo brings the earlier picture back with the earlier scene.
 */
export const PIC_MAX_CHARS = 20000;   // model.js cleanScene holds the same cap
export const PIC_WIDTH = 240;

let n = 0;
const session = Math.floor(Math.random() * 36 ** 6).toString(36);
export const newPid = () => 'p' + session + (++n).toString(36);

/** Move pictures out of the scene records into `store` and give every record a pid. Changes the records in place (not an edit of the model). */
export function adopt(scenes, store) {
  for (const s of scenes) {
    if (s.pic) {
      if (!s.pid || (store.has(s.pid) && store.get(s.pid).u !== s.pic.u)) s.pid = newPid();
      store.set(s.pid, s.pic);
      delete s.pic;
    } else if (!s.pid) s.pid = newPid();
  }
}

/** The scene records as the file keeps them: the picture back on its record, the pid left out. */
export function forFile(scenes, store) {
  return scenes.map((s) => {
    const { pid, pic, ...rest } = s;
    const p = (pid && store.get(pid)) || pic;
    return p ? { ...rest, pic: { u: p.u, m: p.m } } : rest;
  });
}

// ---- the model's fingerprint: what a picture would show, apart from what a scene itself saves (camera, style, hidden placements and tags) ----
const mix = (h, x) => Math.imul(h ^ x, 0x01000193) >>> 0;
const num = (h, x) => mix(h, Math.round(x * 1e5) | 0);
const str = (h, s) => { for (let i = 0; i < s.length; i++) h = mix(h, s.charCodeAt(i)); return h; };
const val = (h, v) => (v === undefined || v === null ? mix(h, 1) : str(h, typeof v === 'string' ? v : JSON.stringify(v)));

/** A short hex fingerprint of what is placed from the top of the model. The same after saving and opening again. */
export function modelMark(model) {
  const memo = new Map();
  const ofDef = (def, depth) => {
    let h = memo.get(def.id);
    if (h !== undefined) return h;
    h = 0x811c9dc5;
    memo.set(def.id, h);
    if (def.mesh) {
      const S = def.shown, P = S.P;
      for (let v = 0; v < S.nv; v++) if (!S.vertDead(v)) h = num(num(num(h, P[v * 3]), P[v * 3 + 1]), P[v * 3 + 2]);
      h = mix(h, S.faceCount | 0);
    } else {
      // sums, so the order things are kept in does not matter
      let sum = 0;
      for (const p of def.verts.values()) sum = (sum + num(num(num(0x811c9dc5, p[0]), p[1]), p[2])) >>> 0;
      h = mix(h, sum); sum = 0;
      for (const f of def.faces.values()) {
        const { loops, ...look } = f;
        let a = 0x811c9dc5;
        for (const l of loops) for (const id of l) { const p = def.verts.get(id); if (p) a = num(num(num(a, p[0]), p[1]), p[2]); }
        for (const k of Object.keys(look).sort()) a = val(str(a, k), look[k]);
        sum = (sum + a) >>> 0;
      }
      h = mix(mix(h, sum), def.edges.size);
    }
    let sum = 0;
    for (const inst of def.insts.values()) {
      const d = model.defs.get(inst.def);
      let a = d && depth < 32 ? ofDef(d, depth + 1) : 0;
      for (const x of inst.m) a = num(a, x);
      sum = (sum + val(a, inst.color)) >>> 0;
    }
    h = mix(h, sum);
    memo.set(def.id, h);
    return h;
  };
  let h = ofDef(model.root, 0);
  for (const s of model.sections ? model.sections.values() : []) { for (const x of [...s.p, ...s.n]) h = num(h, x); }
  return h.toString(16).padStart(8, '0');
}
