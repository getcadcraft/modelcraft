---
title: Move and turn the drawing axes
summary: Turn the red, green and blue axes to match a building that is not square to them, or align them to a face, so drawing and typing follow it.
section: tasks
order: 54
keywords: axes, drawing axes, origin, align axes, rotate axes, turn axes, reset axes, angled building, skewed, ucs, coordinate system
---

The red, green and blue axes guide everything you draw: rectangles line up with them, lines lock to them, and the ground is the red–green plane. When a building sits at an angle (a site plan that is not square to north, a wing turned 30°), move the axes onto it, so drawing follows its walls. The model itself does not move.

All three commands are in {{ui:Edit}} › {{ui:More}}.

## Place axes

1. {{ui:Edit}} › {{ui:More}} › {{ui:Place axes}}.
2. Click where the origin goes, such as a corner of the building.
3. Click a point along the new red axis, such as further along a wall.
4. Click a point toward the new green axis. Green is made square to red, and blue stands square to both.

The axes are drawn in their new place. A rectangle you now draw on the ground, or type as `4m,3m`, runs along the turned red and green; the arrow keys lock to them; and the origin snap is at the new origin.

## Align axes to a face

Select one face, then {{ui:Edit}} › {{ui:More}} › {{ui:Align axes to face}}. Blue then points out of the face, red runs along its longest edge, and the origin is at that edge's start. Use it to draw on a sloping roof as if it were the ground.

## An object's own frame

A group, component or solid has its own red, green and blue axes too, and its box and sizes are measured along them. When an object lies at an odd angle (an imported mesh, or a part grouped after turning it), its box is a big slanted one and Scale stretches it askew. {{ui:Edit}} › {{ui:More}} › {{ui:Align frame to face}} fixes that: open the object (double-click it), select one flat face, and run the command. Blue points out of the face, red runs along its longest edge, and the origin is the lowest corner of the object's box. A solid that is not a group yet is made into a group first. A face that is not flat is refused with the reason.

Nothing moves: every copy of a component stays where it is, and the box, Entity info's sizes and the scale grips now follow the new frame. {{ui:Reset frame}} levels the frame with the model's axes again. Each is one undo step.

This is not {{ui:Align axes to face}}: that turns the *drawing* axes of the model, where you draw; Align frame to face turns the object's *own* axes and leaves the drawing axes alone. 

An imported mesh (an STL or OBJ that came in turned) takes a new frame the same way: open it, select one flat face, run the command. The triangles stay exactly where they are; their points are written in the new axes and the object's placement turns by the same amount, so Move, Rotate and the size handles then work along the new axes. Normals stay correct, and it is one undo step that is kept in the file. The mesh's modifiers stay where they were: Subdivision, Bevel, Solidify, Weld, Decimate and Smooth need no change, and a Mirror whose plane is also a plane of the new axes is carried over (the mirrored half does not move; the frame's origin slides onto the plane). A mesh with Scale, Array, Displace, Boolean, Curve, Deform or a Mirror whose plane would slant is refused with the reason: apply or remove the modifier first, or pick a face square to the mirror plane. A mesh tied to a curve, a lattice cage, shape keys or a skin is refused with the reason: apply or remove that first.

## Reset axes

{{ui:Edit}} › {{ui:More}} › {{ui:Reset axes}} puts them back where the model began.

## Things to know

- Inside an open group or component, its own axes are used (they turn with it); the model's axes apply at the top level.
- The axes are saved in the ModelCraft file, and each change is one undo step.
- Exports and the standard views ({{ui:Top}}, {{ui:Front}}…) still use the model's own directions.
