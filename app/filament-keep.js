/* SPDX-License-Identifier: Apache-2.0 */
/**
 * filament-keep.js — 0.15 MW.796: the filament number per color kept in the design file (`filaments`: { '#rrggbb': 1…32 }).
 * Untrusted when read: only hex color keys and whole numbers 1 to 32 (print3d.js FILAMENT_MAX) are kept. DOM-free.
 * PartCraft holds a copy (tools/modelcraft-test/print3d-sync.mjs).
 */
const HEX = /^#[0-9a-f]{6}$/i;
const MAX = 32;
const MAX_COLORS = 512;

/** → a clean object with lower-case keys in a stable order; {} for anything else. */
export function cleanFilaments(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = new Map();
  for (const [k, v] of Object.entries(raw)) {
    if (out.size >= MAX_COLORS) break;
    if (HEX.test(k) && Number.isInteger(v) && v >= 1 && v <= MAX) out.set(k.toLowerCase(), v);
  }
  return Object.fromEntries([...out].sort(([a], [b]) => (a < b ? -1 : 1)));
}
