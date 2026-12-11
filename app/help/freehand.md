---
title: Freehand
summary: Draw by hand in the 3D view; the stroke becomes a smooth curve with few points, and a closed stroke becomes a face you can pull up into a solid at once.
section: tasks
order: 63
keywords: freehand, sketch, scribble, draw by hand, pencil, pen, finger, stroke, smooth, smoothing, curve, closed curve, snap, straight line, circle, pull up, push pull, solid
---

{{ui:Freehand}} is in the lab build.

Freehand draws the way you would on paper: press, drag, let go. The stroke becomes one smooth curve with few points, in the place where you drew it, so you can edit it like any curve afterwards.

## Draw a stroke

1. Choose {{ui:Freehand}} in the toolbar (the {{ui:Draw}} group, next to {{ui:Curve}}). In a menu-bar layout it is in the {{ui:Draw}} or {{ui:Add}} menu, and you can find it with the command search.
2. Press on the ground, on a work plane, or on a flat face. The first point decides the plane: a face gives its own plane, anywhere else the drawing plane (level, or the model's moved axes).
3. Drag. The stroke is the pointer's path on that plane. On a curved surface it is drawn on the plane under the first point.
4. Let go. The curve is drawn: one undo step.

It works with a mouse, a finger and a pen. A click with no drag draws nothing. {{key:Esc}} while drawing throws the stroke away.

## Close it into a face

End the stroke near where it began (the first point lights up as you come near) and the curve closes, and the closed curve becomes a face. Draw inside a face and the face is divided.

## Pull up after drawing

The small panel in the top left corner of the view has {{ui:Pull up after drawing}}. Switched on, a stroke that closes into a face hands the face to {{ui:Push/Pull}} at once: the face follows the pointer upwards, and a click or a typed height makes it a solid. Drawing and pulling are two undo steps, so one undo takes the height away and leaves the face.

Switched on, drawing a closed stroke also changes the tool you are in: it ends in Push/Pull. Switch it off to stay in Freehand.

## Smoothing

{{ui:Smoothing}} says how closely the curve keeps to your hand, from 1 to 10. At 1 the curve follows every wobble with more points; at 10 it smooths the wobble away with fewest points. The curve never strays from your stroke by more than a small distance on the screen that grows with the setting: about 2 pixels at 1 and 18 pixels at 10. A change applies to the next stroke.

## Snap to a straight line or a circle

With {{ui:Snap to a straight line or a circle}} on, a stroke that is nearly straight becomes one straight line, and a closed stroke that is nearly round becomes a circle with its center and radius, as the {{ui:Circle}} tool draws it (24 sides). Switch it off to keep every curve as drawn.

## Good to know

- The settings are kept in this browser, not in the model file. A model with Freehand curves opens in older builds as ordinary curves.
- The curve is a normal {{ui:Curve}}: select it and use the {{ui:Curve}} tool's edit to move its points.
- Not included: pen pressure as line width, and freehand on a mesh as sculpting (use [Sculpt](topic:sculpt) for that).
