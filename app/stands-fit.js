/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stands-fit.js — "Fit again" for a placed component that stands on a face (0.14 MW.518). DOM-free: tools/modelcraft-test/test-stands-on.mjs runs it.
 *
 *   refit(model, path, iid, sc) → {ok, size} | {ok: false, why: 'face'|'small'|'none'}
 *     The copy `iid` placed in the open context `path`: find the face behind its back side (a ray from inside the copy, outward-back,
 *     that leaves out the copy's own faces), measure the face again and stretch the copy's original to it (stands-on.js fitSize), keeping
 *     the copy's turn and putting the middle of its back on the middle of the rectangle. One model.change = one undo step.
 *   `sc` is infer.js's scene (sceneOf(model)): sc.hit(ray, filter).
 */
import { stretchDef } from './dynamic.js';
import { fitSize, standsOf, STAND_BACK } from './stands-on.js';
import { apply, applyDir, mmul, invert, norm, add, sub, mul } from './vec.js';

const startsWith = (p, q) => q.length <= p.length && q.every((x, i) => p[i] === x);

export function refit(model, path, iid, sc, label = 'Fit to the face') {
  const ctx = model.context(path), inst = ctx.def.insts.get(iid), d = inst && model.def(inst.def);
  const st = d && standsOf(model, d);
  if (!st || !st.fit || !d.dyn) return { ok: false, why: 'none' };
  const src = model.def(d.dyn.src);
  const box = model.bbox(d), sbox = src && model.bbox(src);
  if (!box || !sbox) return { ok: false, why: 'none' };
  const W = mmul(ctx.m, inst.m), a = STAND_BACK.indexOf(st.back) < 0 ? 2 : { x: 0, y: 1, z: 2 }[st.back];
  const cols = [0, 1, 2].map((k) => norm(applyDir(W, [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0])));
  const b = a === 2 ? 1 : 2, c = 3 - a - b;
  const f = { cols, a, b, c };
  const anchor = [0, 1, 2].map((k) => (k === a ? box.min[k] : (box.min[k] + box.max[k]) / 2));
  const pa = apply(W, anchor), N = cols[a];
  const reach = Math.max(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2], 1e-3);
  const origin = add(pa, mul(N, 0.01 * reach));   // a hair inside the copy, so its own back faces are the ones to leave out
  const own = [...path, iid];
  const hit = sc.hit({ o: origin, d: mul(N, -1) }, (fo) => !startsWith(fo.path, own));
  if (!hit) return { ok: false, why: 'face' };
  const z = fitSize(sbox, st, f, hit.f.tris, hit.p);
  if (!z) return { ok: false, why: 'small' };
  model.change(label, (m) => {
    const cdef = m.context(path).def, i = cdef.insts.get(iid);
    const nd = stretchDef(m, m.def(src.id), z.size, m.uniqueName(src.name.replace(/#\d+$/, '')));
    const nb = m.bbox(nd);
    const an = [0, 1, 2].map((k) => (k === a ? nb.min[k] : (nb.min[k] + nb.max[k]) / 2));
    let t = z.centre.slice();
    for (let k = 0; k < 3; k++) t = sub(t, mul(cols[k], an[k]));
    const Wn = [cols[0][0], cols[0][1], cols[0][2], 0, cols[1][0], cols[1][1], cols[1][2], 0, cols[2][0], cols[2][1], cols[2][2], 0, t[0], t[1], t[2], 1];
    i.def = nd.id;
    i.m = mmul(invert(m.context(path).m), Wn);
    m.purge();
  }, [ctx.def.id]);
  return { ok: true, size: z.size, exact: z.rect.exact };
}
