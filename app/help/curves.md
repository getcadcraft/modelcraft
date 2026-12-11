---
title: Curve objects
summary: Draw Bézier, NURBS and straight-segment curves, give them a thickness, a width or a taper, fill flat ones, set text as a curve, and turn them into meshes.
section: tasks
order: 62
keywords: curve, curves, bezier, nurbs, spline, splines, path, tube, pipe, cable, rope, bevel, extrude, taper, tilt, radius, fill, profile, text, letters, logo, curve to mesh
---

A **curve object** is a curve that makes a shape: a tube along it (bevel), a band (extrude), a tapering horn (taper), or — when it is flat and closed — a filled plate or letters. The shape follows the curve: move a point and the tube moves with it. When the shape is right, turn it into a mesh.

## Add a curve

Pick {{ui:Curve}} in the Workspace list and press {{ui:Add}}:

| Kind | What it is |
| --- | --- |
| Bézier curve, Bézier circle | Passes through its points; each point has two handles that set the curve's direction |
| NURBS curve, NURBS circle, Path | Smooth, drawn towards its points (it starts and ends on its end points); each point has a weight |
| Text | Your text as flat, filled letter outlines |

A new curve gets a thin tube so it can be seen and picked; set its bevel depth to 0 for a bare curve.

You can also start from something drawn: select an arc, a circle, a polygon or a drawn curve in the Model workspace and press {{ui:Make a curve object}} in Entity info. The drawn lines stay.

## Edit the points

Double-click a curve object (or select it and pick {{ui:Curve}}) to edit it.

- Click a point or handle (Shift adds or removes); drag it to move it. Drag on empty space to select with a box.
- {{ui:Extend}} ({{key:E}}, or {{key:Ctrl}}+click) adds a point after the selected end, at the pointer.
- {{ui:Subdivide}} ({{key:W}}) puts a point between each pair of selected neighbors; a Bézier keeps its shape.
- {{ui:Move}}, {{ui:Turn}}, {{ui:Scale}} move the selected points with the pointer (modeler keys {{key:G}} {{key:R}} {{key:S}}, push/pull keys {{key:M}} {{key:Q}} {{key:S}}); click to keep, {{key:Esc}} to cancel.
- {{ui:Close}} ({{key:C}}) closes an open spline or opens a closed one; {{ui:Reverse}} ({{key:Shift+R}}) runs it the other way.
- Bézier handles: {{ui:Smooth}} ({{key:V}}) places them for a smooth curve, {{ui:Corner}} ({{key:Shift+V}}) points them at the neighbors, {{ui:Free}} ({{key:Alt+V}}) leaves them where you put them. Dragging a handle makes it free.
- {{ui:Bézier}}, {{ui:NURBS}} and {{ui:Poly}} change the selected splines' type, keeping the points.

Every change is one undo step.

## Corners as you draw

Hold Ctrl and drag on empty space to put a point where you pressed and pull its handle toward the pointer. Normally the point stays smooth. Switch on {{ui:Free handles on new points}} (the Spline group) and the new point gets free handles on both sides: the one you pull follows the pointer, the other keeps the direction and length the smooth point would have had, so the curve has a corner there. The switch is kept in this app's settings, off by default, and changes only points made after it. To turn many existing points into corners at once, select them and press {{ui:Free}} (Alt+V): all of them change in one undo step.

## Shape

The settings are in the panel (and in Entity info in the Model workspace):

- **Shape:** 3D curves go any way; a flat curve stays in its own plane and can be filled.
- **Fill closed splines** (flat): the outlines become a plate; an outline inside another is a hole, so letters keep their holes.
- **Extrude:** half the band's width (open or 3D curves), or half the plate's thickness (filled).
- **Bevel depth** and **roundness:** a round tube along the curve (with extrude: a rounded band); on a filled shape, a rounded edge.
- **Close the ends:** caps on an open tube.
- **Taper along it:** scales evenly along each spline, for example `1, 0.2` for a horn, `0, 1, 0` for a spindle.
- **Smoothness** and, for NURBS, **order**: how finely it is drawn, and how smooth (2 straight … 6 smoothest).
- With points selected: **radius** (the tube's thickness there, times the bevel), **tilt** (turns the band about the curve) and, for NURBS, **weight**.

Modifiers work on top of a curve object as on a mesh: an Array along it, a Mirror, a Subdivision surface. See [Modifiers on a mesh](topic:modifiers).

## Inflate a closed curve

Draw the outline of a cushion, a leaf or a soft logo and get the puffed-up solid in one step. Open a closed, flat curve object in the Curve workspace (a Bézier circle, a closed spline, text as a curve) and choose {{ui:Inflate}}; it is also in the Draw group of the Model workspace when one closed flat curve object is selected.

A new object appears beside the curve while a panel stays open; change it live, then {{ui:OK}} keeps it as one undo step, {{ui:Cancel}} leaves nothing.

- **Height:** a length, or a share of the widest part (**Height is** a share: 0.5 makes a circle a ball).
- **Profile:** Round (a soft lens), Flat top (a cushion with a level middle) or Pointed (a tent). It is highest where the shape is widest and low at a narrow tip.
- **Sides:** both sides, or one side with a flat back.
- **Detail:** the spacing of the points. Smaller is smoother and makes many more triangles; shapes narrower than the spacing come out flat.
- **Follow the curve:** while ticked, editing the curve rebuilds the shape. Editing the shape itself in the Mesh or Sculpt workspace asks first, then ends the link (it cannot be linked again).

Outlines with holes (a ring, the letter O) stay open in the middle. The result is a closed mesh with no open edges, so the print check accepts it. The faces are triangles, also at the rim. Inflate refuses, with a message and nothing made, a curve that is open, bent out of its plane or crossing itself.

Not built: different heights at marked points. Not tried: outlines of more than 5,000 points and text with many small islands.

## Turn it into a mesh

{{ui:To mesh}} (in the Curve workspace or in Entity info, {{ui:Curve to mesh}}) makes the curve object the mesh it shows now; its modifiers stay on top. Then edit it in the Mesh workspace. Undo turns it back.

To get curves out of a solid, cut it at levels with [Contours](topic:contours-from-objects).

See also [Meshes](topic:meshes) and [Edit a mesh](topic:mesh-edit).
