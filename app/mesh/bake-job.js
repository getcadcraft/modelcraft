/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: no words; the page writes them */
/**
 * mesh/bake-job.js — the map bake in the page's worker pool (0.15 MW.633: "the bake off the page"). DOM-free; imports only
 * bake-core.js, so the worker does not load the model. The page packs the two meshes (bake-maps.js bakePack) and moves the
 * arrays here; progress and Stop go through the pool (ctx.progress / ctx.cancelled).
 *
 *   bakeJob({ high, low, size, rays, margin, maps, reach, aoDist }, ctx) → bake-core.js bakeCore's result (its pictures go back moved)
 */
import { bakeCore } from './bake-core.js';

export async function bakeJob({ high, low, size, rays, margin, maps, reach, aoDist }, ctx) {
  const signal = { get cancelled() { return ctx.cancelled(); } };
  // a turn of the event loop now and then, so the worker can take the page's Stop message between two bursts of rays
  let last = 0;
  const pause = () => { const t = Date.now(); if (t - last < 25) return Promise.resolve(); return new Promise((res) => setTimeout(() => { last = Date.now(); res(); }, 0)); };
  return bakeCore({ high, low }, { size, rays, margin, maps, reach, aoDist, signal, pause, progress: (f) => ctx.progress(f) });
}
