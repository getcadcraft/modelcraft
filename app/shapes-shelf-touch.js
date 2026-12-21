/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shapes-shelf-touch.js (0.16 MW.1091): the press-and-hold-then-drag rule for a finger or a pen on the Shapes shelf, with no DOM so
 * Node can test it. Feed it down / move / up / cancel; it answers 'wait' | 'scroll' | 'drag' | 'drop' | 'none'.
 *   - a move beyond `slop` before `holdMs` is a scroll (the browser keeps the gesture; the helper is finished)
 *   - staying within `slop` for `holdMs` arms the drag; from then every move answers 'drag' and up answers 'drop'
 *   - up before the hold is over is a tap ('none'); cancel ends everything with 'none'
 * `armed(t)` lets a timer ask whether the hold time has passed without a move.
 */
export function touchDrag({ holdMs = 250, slop = 10 } = {}) {
  let st = 'idle', x0 = 0, y0 = 0, t0 = 0;   // idle | holding | armed | done
  const far = (x, y) => Math.hypot(x - x0, y - y0) > slop;
  const api = {
    get state() { return st; },
    down(x, y, t) { st = 'holding'; x0 = x; y0 = y; t0 = t; return 'wait'; },
    move(x, y, t) {
      if (st === 'holding') {
        if (t - t0 >= holdMs) { st = 'armed'; return 'drag'; }
        if (far(x, y)) { st = 'done'; return 'scroll'; }
        return 'wait';
      }
      if (st === 'armed') return 'drag';
      return 'none';
    },
    /** The hold time has passed with no move: arm it. */
    arm(t) { if (st === 'holding' && t - t0 >= holdMs) { st = 'armed'; return true; } return false; },
    up(x, y, t) {
      const was = st;
      st = 'done';
      if (was === 'armed') return 'drop';
      if (was === 'holding' && t - t0 >= holdMs) return 'drop';
      return 'none';
    },
    cancel() { st = 'done'; return 'none'; },
  };
  return api;
}
