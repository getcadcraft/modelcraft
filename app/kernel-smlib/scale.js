/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scale.js — working scale. SMLib's zone tolerance is absolute (1e-5 mm, meant for models of 0.5 to 500 mm). A Boolean on a small
 * model, or with features a hair apart, is run on the kernel's own uniformly scaled copies, where that tolerance is small against
 * the model, and the result is scaled back. This file holds the rules (which scales, when, and what a result must pass); index.js
 * runs them. No geometry is made here.
 */

/** Extents (mm) a scaled run aims the model at, finest first. */
export const TARGETS = [3e4, 1e4, 1e3];
/** A model under this extent is below the kernel's default size range: scaled first. */
export const SMALL = 1;
/** Vertex coordinates apart by more than HAIR_LO and less than HAIR_HI are two features a hair apart: run again scaled. */
export const HAIR_LO = 1e-9, HAIR_HI = 1e-4;
/** A result thinner than this share of the model is run again scaled, and the two compared. */
export const THIN = 1e-3;
/** A vertex of one operand within NEAR times the model's size of a face of the other, not on it (operands of at most NEAR_FACES
 *  faces): the Boolean is run again scaled and the two compared. */
export const NEAR = 1e-5, NEAR_FACES = 8;
/** A thin result is also made with the operands' tolerance tied to how thin it is: the kernel fits a curve of intersection to
 *  within the bodies' tolerance of both surfaces, and where the surfaces meet at a shallow angle (a thin result) the curve can
 *  then lie far further off sideways, which a thin body's volume and area feel (two crossed cylinders overlapping by 0.01:
 *  area 7e-7 off and the volume 1.5e-6 apart between orientations; with the tolerance times 3e-4, both under 1e-8).
 *  The factor: the result's thinnest extent over the model's, never under TIGHT_LEAST. */
export const TIGHT_LEAST = 1e-4;
export const tight = (thin, E) => Math.max(TIGHT_LEAST, Math.min(1, thin / E));
/** Results of at most this many faces are always held against their box (a tight box takes the kernel time on large ones). */
export const BOX_FACES = 16;

export const span = (box) => Math.max(box.hi[0] - box.lo[0], box.hi[1] - box.lo[1], box.hi[2] - box.lo[2]);
export const thinnest = (box) => Math.min(box.hi[0] - box.lo[0], box.hi[1] - box.lo[1], box.hi[2] - box.lo[2]);
export const hull = (a, b) => ({ lo: a.lo.map((x, i) => Math.min(x, b.lo[i])), hi: a.hi.map((x, i) => Math.max(x, b.hi[i])) });

/** The scale factors (powers of two, so a coordinate scales and scales back without rounding) for a model of extent E. */
export function factors(E) {
  if (!(E > 0) || !Number.isFinite(E)) return [];
  return [...new Set(TARGETS.map((t) => 2 ** Math.round(Math.log2(t / E))))].filter((k) => k > 1);
}

/**
 * A necessary condition every Boolean result meets, whatever its shape: its box is the hull of the operands' (union), inside
 * both (intersect), inside the first (subtract). A result that does not is not the result.
 */
export function boxFault(res, a, b, op, slack) {
  const inside = (p, q) => p.lo.every((x, i) => x >= q.lo[i] - slack) && p.hi.every((x, i) => x <= q.hi[i] + slack);
  if (op === 'union') { const h = hull(a, b); return inside(res, h) && inside(h, res) ? null : 'bool_box'; }
  if (op === 'subtract') return inside(res, a) ? null : 'bool_box';
  return inside(res, a) && inside(res, b) ? null : 'bool_box';
}

/** A primitive with a side, radius or height under this (mm) is at the kernel's tolerance: it is built scaled and scaled back. */
export const THIN_PRIMITIVE = 1e-3;

/** The power of two a primitive is built at: 1 unless its smallest length is under THIN_PRIMITIVE, then enough to make it 1. */
export function primitiveScale(lengths) {
  const least = Math.min(...lengths.filter((x) => x > 0));
  return least < THIN_PRIMITIVE ? 2 ** Math.ceil(Math.log2(1 / least)) : 1;
}
