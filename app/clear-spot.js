/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clear-spot.js: what is only drawn over the view keeps off the buttons and cards there. The names of the four views (viewports-mc.js) lay
 * over the selection filter's button, and in a small window the view cube lay over the first-model guide's button.
 *
 *   clearSpot(box, room, taken, { gap, down })   the free place nearest to a box: { x, y }, or null when the room has none (DOM-free)
 *   drawArea(stage)            the drawing area inside the stage, in the stage's px
 *   boxesOver(stage, sel)      the boxes of what is shown over the view, in the same px
 *   watchOver(stage, fn)       fn() after something over the view came, went, grew or moved, before it is drawn; returns stop()
 *   keepCubeClear(stage)       the view cube (or the axis icon) steps aside while a card or a button lies where it sits, then goes back
 */
const CUBE = ':scope > :is(.cc-vc, .cc-axes)', BUTTONS = ':scope > :is(.mc-hint, .mc-guide, .mc-scenebar, .mc-touchbar, .mc-gridbtn, .mc-uv), :scope > .sf > .sf-btn';   // i18n-ignore: selectors
export const NAMES_KEEP_OFF = ':scope > :is(.cc-vc, .cc-axes, .mc-scenebar), :scope > .sf > .sf-btn';   // i18n-ignore: selectors

const over = (a, b, gap) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** Boxes are { x, y, w, h }. A box that touches nothing stays; else the shortest way to a place `gap` clear of everything, a px down or up counted `down` times. */
export function clearSpot(box, room, taken, { gap = 8, down = 1 } = {}) {
  if (!taken.some((b) => over(box, b, 0))) return { x: box.x, y: box.y };
  const xs = [box.x], ys = [box.y];
  for (const b of taken) { xs.push(b.x + b.w + gap, b.x - gap - box.w); ys.push(b.y + b.h + gap, b.y - gap - box.h); }
  xs.push(room.x, room.x + room.w - box.w); ys.push(room.y, room.y + room.h - box.h);   // a box that starts partly outside the room can still come in
  let best = null, least = Infinity;
  for (const x of xs) for (const y of ys) {
    const way = Math.abs(x - box.x) + down * Math.abs(y - box.y);
    if (way >= least || x < room.x || y < room.y || x + box.w > room.x + room.w || y + box.h > room.y + room.h) continue;
    if (taken.some((b) => over({ ...box, x, y }, b, gap - 0.01))) continue;
    best = { x, y }; least = way;
  }
  return best;
}

/** A layout reserves space for its tool strip, tabs and bars (--ws-sl, --ws-st + --ws-vt …); no layout = all of the stage. */
export function drawArea(stage) {
  const cs = getComputedStyle(stage), px = (n) => parseFloat(cs.getPropertyValue(n)) || 0;
  const l = px('--ws-sl'), r = px('--ws-sr'), tp = px('--ws-st') + px('--ws-vt'), b = px('--ws-sb') + px('--ws-vb');
  return { x: l, y: tp, w: Math.max(1, (stage.clientWidth || 1) - l - r), h: Math.max(1, (stage.clientHeight || 1) - tp - b) };
}

const boxIn = (stage, n) => { const s = stage.getBoundingClientRect(), r = n.getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height }; };
const all = (stage, sel) => [...(stage.querySelectorAll?.(sel) || [])];
export const boxesOver = (stage, sel) => all(stage, sel).map((n) => boxIn(stage, n)).filter((b) => b.w > 0 && b.h > 0);

export function watchOver(stage, fn) {
  const run = () => { look(); fn(); };
  const sizes = new ResizeObserver(run), marks = new MutationObserver(run), seen = new Set();
  const attributes = { attributes: true, attributeFilter: ['class', 'style', 'hidden'] };
  function look() {   // cards are made when they are first opened
    for (const n of all(stage, CUBE + ', ' + BUTTONS)) if (!seen.has(n)) { seen.add(n); sizes.observe(n); marks.observe(n, attributes); }
  }
  sizes.observe(stage); marks.observe(stage, { childList: true, ...attributes });
  look();
  return () => { sizes.disconnect(); marks.disconnect(); };
}

export function keepCubeClear(stage) {
  const aside = new Map();   // the cube → how far it stands from its own place
  function step() {
    const room = drawArea(stage), taken = boxesOver(stage, BUTTONS);
    for (const n of all(stage, CUBE)) {
      const was = aside.get(n) || { x: 0, y: 0, z: '' }, at = boxIn(stage, n);
      if (!at.w || !at.h) continue;
      const own = { ...at, x: at.x - was.x, y: at.y - was.y };
      // while its grip is dragged it is where it will land; with no free place it goes under the card, so the card's buttons can be used
      const to = n.classList.contains('is-moving') ? own : clearSpot(own, room, taken);
      const now = to ? { x: Math.round(to.x - own.x), y: Math.round(to.y - own.y), z: '' } : { x: 0, y: 0, z: '1' };
      if (now.x === was.x && now.y === was.y && now.z === was.z) continue;
      aside.set(n, now);
      n.style.translate = now.x || now.y ? now.x + 'px ' + now.y + 'px' : '';   // viewcube.js places it with left and top
      n.style.zIndex = now.z;
    }
  }
  step();
  return watchOver(stage, step);
}
