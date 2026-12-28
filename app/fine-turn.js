/* SPDX-License-Identifier: Apache-2.0 */
/**
 * fine-turn.js — turn a 3D view a degree at a time from the keyboard, and keep turning while the key is held (MW.1692).
 * DOM-light and import-free. Canonical: lib/fine-turn/; copies: `node tools/fine-turn/sync.mjs` (ModelCraft, PartCraft).
 *
 *   createFineTurn({ step, turn, win })   → { start(dir, ev), stop(), held }
 *     step()          the degrees of one press
 *     turn(dir, deg)  turn the view; dir = 'left' | 'right' | 'up' | 'down'. false = the view may not turn (the hold ends)
 *     start(dir, ev)  one press at once; with a keydown `ev` the view then turns at RATE after DELAY until the key or one
 *                     of the modifiers held with it is let go, or the window loses the focus. Repeats of the key are ignored.
 */
export const DELAY = 300;     // ms before a held key starts to run (so a tap is exactly one step)
export const RATE = 30;       // degrees a second while held, whatever the keyboard's repeat rate
const MAX_FRAME = 2000;       // ms: a longer stall turns no further than this

export const STEP_DEF = 1, STEP_MIN = 0.1, STEP_MAX = 5;
export const okStep = (v) => typeof v === 'number' && Number.isFinite(v) && v >= STEP_MIN && v <= STEP_MAX;
export const cleanStep = (v, d = STEP_DEF) => (okStep(v) ? v : d);

export function createFineTurn({ step, turn, win = globalThis.window }) {
  let held = null, timer = 0, raf = 0, last = 0, altUsed = false;

  function stop() {
    held = null;
    if (timer) { win.clearTimeout(timer); timer = 0; }
    if (raf) { win.cancelAnimationFrame(raf); raf = 0; }
  }
  /** Turn for the time held up to `to` (by the clock and the events' own times, so a slow page changes nothing). → false when refused. */
  function advance(to) {
    const dt = Math.max(0, Math.min(to - last, MAX_FRAME));
    if (!dt) return true;
    last = to;
    return turn(held.dir, RATE * dt / 1000) !== false;
  }
  function frame() {
    raf = 0;
    if (!held) return;
    if (!advance(win.performance.now())) { stop(); return; }
    raf = win.requestAnimationFrame(frame);
  }
  /** The key let go at `at`: the part of the hold no frame has drawn yet, then stop. A tap (shorter than DELAY) adds nothing. */
  function release(at) {
    advance(at);
    stop();
  }
  win.addEventListener('keyup', (e) => {
    // a lone Alt let go after a turn would put the focus on the browser's menu
    if (e.key === 'Alt' && altUsed) { altUsed = false; e.preventDefault(); }
    if (held && (e.code === held.code || held.mods.includes(e.key))) release(e.timeStamp || win.performance.now());
  }, true);
  win.addEventListener('keydown', (e) => { if (held && held.mods.includes('Alt') && !e.altKey) stop(); }, true);
  win.addEventListener('blur', () => { altUsed = false; stop(); });
  win.document?.addEventListener('visibilitychange', () => { if (win.document.hidden) stop(); });

  return {
    stop,
    get held() { return !!held; },
    start(dir, ev = null) {
      if (ev?.altKey) altUsed = true;
      if (ev?.repeat || (held && ev?.code === held.code && dir === held.dir)) return;
      stop();
      if (turn(dir, step()) === false || !ev?.code) return;
      const mods = [ev.altKey && 'Alt', ev.shiftKey && 'Shift', ev.ctrlKey && 'Control', ev.metaKey && 'Meta'].filter(Boolean);
      held = { dir, code: ev.code, mods };
      last = (ev.timeStamp || win.performance.now()) + DELAY;   // the hold counts from here
      timer = win.setTimeout(() => {
        timer = 0;
        raf = win.requestAnimationFrame(frame);
      }, DELAY);
    },
  };
}
