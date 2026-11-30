/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cursor-mc.js — ModelCraft's drawn crosshair and pick box, the same sizes and shapes as CadCraft's (view.js CURSOR_SIZES).
 * Three absolutely placed elements beside the overlay canvas, moved by transform: a pointer move redraws nothing of the 3D view.
 * Settings › ModelCraft › Cursor: small / medium (default) / large / full screen; Settings › General › Full-screen crosshair
 * (app-crosshair.js, every app) wins over it. The pick tolerance follows the box.
 * Shapes, as CadCraft's: lines + box with the Select tool; the box alone while a tool is picking an object; the lines alone
 * while it takes points. With the camera tools, during a camera drag and under the sculpt brush the ordinary pointer shows.
 */
export const CURSOR_SIZES = { small: { arm: 20, box: 7, pick: 5 }, medium: { arm: 40, box: 9, pick: 7 }, large: { arm: 90, box: 13, pick: 9 }, full: { arm: 0, box: 9, pick: 7, full: true } };

const NONE = new Set(['orbit', 'pan', 'zoom', 'sculpt']);
const OBJECT_ALWAYS = new Set(['erase', 'paint', 'pick']);
const OBJECT_FIRST = new Set(['push', 'offset', 'follow']);   // they take an object first, then a distance or a path

/** What the cursor shows for a tool: 'idle' (lines + box) | 'select' (box) | 'point' (lines) | null (the ordinary pointer). */
export function cursorMode(name, busy = false) {
  if (NONE.has(name)) return null;
  if (name === 'select') return 'idle';
  return OBJECT_ALWAYS.has(name) || (OBJECT_FIRST.has(name) && !busy) ? 'select' : 'point';
}

export function mountCursor({ over, tools, settings, cameraDragging = () => false }) {
  const doc = over.ownerDocument, win = doc.defaultView;
  const make = (cls) => { const d = doc.createElement('div'); d.className = 'mc-xhair ' + cls; d.setAttribute('aria-hidden', 'true'); d.setAttribute('data-ws-keep', ''); d.hidden = true; return d; };
  const clip = make('mc-xhair-clip'), h = make('mc-xhair-h'), v = make('mc-xhair-v'), box = make('mc-xhair-box');
  for (const d of [h, v, box]) { d.hidden = false; clip.append(d); }
  over.after(clip);
  over.setAttribute('data-own-crosshair', '');   // app-crosshair.js leaves this view alone: the full-screen lines are drawn here
  let at = null, client = null, buttons = 0;

  const spec = () => (doc.documentElement.dataset.ccCrosshair === 'full' ? CURSOR_SIZES.full : CURSOR_SIZES[settings.cursor] || CURSOR_SIZES.medium);
  const hide = () => { clip.hidden = true; over.classList.remove('mc-xhair-on'); };
  function draw() {
    const mode = cursorMode(tools.name, !!tools.tool?.busy);
    if (!at || !mode || (buttons & 6) || cameraDragging()) { hide(); return; }
    const c = spec(), W = over.clientWidth, H = over.clientHeight, x = Math.round(at.x), y = Math.round(at.y);
    Object.assign(clip.style, { left: over.offsetLeft + 'px', top: over.offsetTop + 'px', width: W + 'px', height: H + 'px' });
    const lines = c.full || mode !== 'select', L = c.full ? Math.max(W, H) : c.arm;
    h.hidden = v.hidden = !lines;
    h.style.width = v.style.height = 2 * L + 1 + 'px';
    h.style.transform = `translate(${x - L}px, ${y}px)`;
    v.style.transform = `translate(${x}px, ${y - L}px)`;
    box.hidden = mode === 'point';
    box.style.width = box.style.height = c.box + 'px';
    box.style.transform = `translate(${x - (c.box - 1) / 2}px, ${y - (c.box - 1) / 2}px)`;
    clip.hidden = false;
    over.classList.add('mc-xhair-on');
  }
  /** Draw again after what changed has settled (a tool, a click, a key); drop it when something now covers the view. */
  const refresh = () => win.requestAnimationFrame(() => {
    if (client && doc.elementFromPoint(client.x, client.y) !== over) at = null;
    draw();
  });
  const move = (e) => {
    // a finger covers its own crosshair (the loupe shows what is under it; the offset crosshair sends mouse moves)
    if (e.pointerType === 'touch') { at = client = null; hide(); return; }
    const r = over.getBoundingClientRect();
    at = { x: e.clientX - r.left, y: e.clientY - r.top }; client = { x: e.clientX, y: e.clientY }; buttons = e.buttons;
    draw();
  };
  over.addEventListener('pointermove', move);
  over.addEventListener('pointerdown', move);
  over.addEventListener('pointerup', (e) => { buttons = e.buttons; refresh(); });
  over.addEventListener('pointerleave', () => { at = client = null; hide(); });
  // a menu or dialog that opens under a still pointer sends no pointerleave
  doc.addEventListener('pointermove', (e) => { if (at && e.target !== over) { at = client = null; hide(); } }, true);
  doc.addEventListener('keyup', refresh, true);
  doc.addEventListener('click', refresh, true);
  win.addEventListener('blur', () => { at = client = null; hide(); });
  win.addEventListener('cc-crosshair', draw);

  return { refresh, spec };
}
