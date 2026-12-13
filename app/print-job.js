/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: no words; the page writes them */
/**
 * print-job.js — Check for 3D printing in the page's worker pool (FX.641, owner 2026-11-28: "extremely large files will really
 * be important to have this visual cue"). DOM-free. The page gathers the printer mesh (print-mc.js printTriangles →
 * print3d.js meshFromTriangles) and the pool runs the check here, so the page keeps drawing its progress and can stop it.
 *
 *   printCheckJob({ positions, indices, colors, bed }, ctx) → print3d.js printCheck's report (its mesh's arrays go back moved)
 *     ctx.progress(fraction, stage)  stage 'weld' | 'edges' | 'shape' | 'cross' (print3d.js)
 *     ctx.cancelled()                Stop on the page: printCheck throws code 'cancelled'
 */
import { printCheck } from './print3d.js';

export function printCheckJob({ positions, indices, colors = null, groups = null, bed = null }, ctx) {
  return printCheck({ positions, indices, colors, groups }, { bed, progress: (f, stage) => ctx.progress(f, stage), cancelled: () => ctx.cancelled() });
}
