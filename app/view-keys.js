/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-keys.js (0.14 MW.480): which standard-view key a key press is, for the Modeler key set. DOM-free.
 * The number pad (1 front, 3 right, 7 top, with Ctrl or Cmd back, left and bottom; 5 perspective; period zooms to the
 * selection) always counts; the digits above the letters count only when "Views on the number row" is on. The key is read by
 * its physical place (`code`), so every layout gives the same views.
 *   viewKey({ code, ctrl, alt, shift }, { rowOn, busy }) -> { view } | { persp: true } | { frame: true } | null
 */
const PAD = { Numpad1: '1', Numpad3: '3', Numpad7: '7', Numpad5: '5', NumpadDecimal: '.' };
const ROW = { Digit1: '1', Digit3: '3', Digit7: '7', Digit5: '5', Period: '.' };
const PLAIN = { 1: 'front', 3: 'right', 7: 'top' };
const MOD = { 1: 'back', 3: 'left', 7: 'bottom' };

export function viewKey(e, { rowOn = false, busy = false } = {}) {
  const code = e && e.code;
  if (!code) return null;
  const pad = PAD[code], row = rowOn && !e.alt && !e.shift ? ROW[code] : undefined;
  const key = pad || row;
  if (!key) return null;
  // the pad: Ctrl+pad views work while a tool runs (as before); the plain pad keys and every row key wait for a free tool
  if (busy && (row || !e.ctrl)) return null;
  if (e.ctrl) return MOD[key] ? { view: MOD[key] } : null;
  if (key === '.') return { frame: true };
  if (key === '5') return { persp: true };
  return { view: PLAIN[key] };
}
