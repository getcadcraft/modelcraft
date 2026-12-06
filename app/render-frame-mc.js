/* SPDX-License-Identifier: Apache-2.0 */
/**
 * render-frame-mc.js: the render frame guide (0.13 ORS4.44, session model-13): a frame in the 3D view showing what the picture will
 * contain. The renderer keeps the view's HEIGHT (the same vertical angle, render-mc.js camSpec) and takes the picture's aspect for the
 * width, so a picture narrower than the view shows the middle of it, and a wider one shows more at the sides than the view does.
 *
 *   frameRect(W, H, aspect)  -> { x, y, w, h, wider }   the picture's frame in a view of W x H pixels: full height, width H * aspect,
 *                              centred; `wider` when the picture is wider than the view (the frame is then the whole view)
 *   drawFrame(g, W, H, aspect, colors, label)           shades what the picture leaves out, outlines the frame and writes the size
 */
export function frameRect(W, H, aspect) {
  const a = aspect > 0 && Number.isFinite(aspect) ? aspect : W / H;
  const w = H * a;
  if (w >= W) return { x: 0, y: 0, w: W, h: H, wider: w > W * (1 + 1e-9) };
  return { x: (W - w) / 2, y: 0, w, h: H, wider: false };
}
export function drawFrame(g, W, H, aspect, c, label) {
  const r = frameRect(W, H, aspect);
  g.save(); g.setLineDash([]);
  g.fillStyle = 'rgba(0,0,0,0.28)';
  if (r.x > 0) { g.fillRect(0, 0, r.x, H); g.fillRect(r.x + r.w, 0, W - r.x - r.w, H); }
  g.lineWidth = 1.5; g.strokeStyle = c.sel || c.ink;
  g.strokeRect(r.x + 0.75, r.y + 0.75, r.w - 1.5, r.h - 1.5);
  if (label) { g.font = '12px sans-serif'; g.fillStyle = c.sel || c.ink; g.textBaseline = 'top'; g.fillText(label, r.x + 8, r.y + 8); }
  g.restore();
  return r;
}
