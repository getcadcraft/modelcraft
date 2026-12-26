/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pane-marks-mc.js — 0.17 RH.1: the marks of the other views of a four-view window. The axes, the guide lines and the tint of
 * selected faces are part of the 3-D scene, so every view has them already. What the live view draws on its 2-D overlay is drawn
 * here on each other view, by that view's own camera: guide points and the current selection. No tool previews, hover or
 * pointer marks: those belong to the view the pointer is in.
 *
 *   drawPaneMarks(view, cam, g)   view: the View3D · cam: the pane's camera, sized like the live view · g: the pane canvas's context
 */
export function drawPaneMarks(view, cam, g) {
  const u = view.ui();
  if (u.present) return;   // presentation view: the model only, as in the live view
  const ctx = view.model.context(u.path) || view.model.context([]);
  const own = view.cam;
  g.save();
  view.cam = cam;   // the view's own drawing helpers (seg, cross, drawSel) read view.cam
  try {
    g.setTransform(g.canvas.width / view.w, 0, 0, g.canvas.height / view.h, 0, 0);
    const vp = cam.viewProj();
    const line = (a, b, color, width = 1.5, dash = null) => {
      const s = view.seg(a, b, vp);
      if (!s) return;
      g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []);
      g.beginPath(); g.moveTo(s[0][0], s[0][1]); g.lineTo(s[1][0], s[1][1]); g.stroke();
    };
    if (u.guidesOn !== false) for (const gp of view.model.guides.values()) if (gp.kind === 'point') view.cross(g, cam.project(gp.p, vp), view.c.ink2);
    view.drawSel(g, u.sel, ctx, line, view.c.sel, 2.5, false, true);
    // the Line up card's one shape that stays, as in the live view
    if (u.anchor != null) view.drawSel(g, [{ t: 'i', id: u.anchor }], ctx, (a, b, color) => line(a, b, color, 3.5), view.c.magenta || view.c.section, 3.5);
  } finally {
    view.cam = own;
    g.restore();
  }
}
