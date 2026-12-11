---
title: The Beginner style
summary: A few big buttons to start 3D modeling: drop shapes, make holes, move and align, group so the holes cut, and check the result for 3D printing.
section: start
order: 12
keywords: beginner, beginners, easy, simple, first model, kids, school, shapes, box, cylinder, sphere, cone, roof, hole, holes, cut, subtract, align, align to one shape, line up, stack, put beside, gap, group, drop to the ground, menu style, ribbon
---

New to 3D? The **Beginner** menu style puts a few big buttons on the first tab, so you can build things from shapes and holes before you learn to draw faces and push them up. Choose it in {{ui:Settings}} ({{key:Mod+,}}) › {{ui:ModelCraft}} › {{ui:Menus, keys and mouse}} › {{ui:Beginner}}. Every other style stays as it was; switch back at any time.

## Build with shapes

1. Click a shape on the {{ui:Make}} tab: {{ui:Box}}, {{ui:Cylinder}}, {{ui:Sphere}}, {{ui:Cone}} or {{ui:Roof}}. Each is 20 mm across.
2. Click where it goes: on the ground, or on a face of another shape (it stands on that face). {{key:Esc}} stops.
3. For more, open {{ui:Shapes}} in the {{ui:Draw}} group: a shelf of ready shapes, letters and digits, starter models and your own kept shapes (see [Shapes](topic:shapes)).
4. Click a shape to select it, then {{ui:Move}}, {{ui:Rotate}} or {{ui:Scale}} it. Type a size while you move or scale to be exact.

## Make holes

A hole is a shape that cuts into the shapes it is grouped with.

- Drop a {{ui:Box hole}} or a {{ui:Round hole}} (they are gray), or select any shape and click {{ui:Make it a hole}}. {{ui:Make it solid}} turns a hole back into a shape.
- Place the hole where it should cut: through a shape, or partly into it.
- Select the shapes and the holes ({{key:Shift}}+click adds one), then click {{ui:Group}}. The holes are cut out and the result is one part. {{key:Mod+Z}} takes it apart again.

With no hole in the selection, {{ui:Group}} makes an ordinary group.

## Line things up

Select two or more shapes, then use the align buttons: their arrows list {{ui:Align left}} / {{ui:Align centers (red)}} / {{ui:Align right}}, the same along green (front, middle, back) and blue (bottoms, middles, tops). They line up with the outside of the whole selection. {{ui:Drop to the ground}} sets each selected shape back on the ground.

### Line up with one shape that stays

To keep a shape where it is, such as a base plate, and move the others to it, select the shapes and click {{ui:Line up…}}. Under {{ui:Align to}} choose {{ui:One shape}}. The shape you selected last is outlined: it does not move. Click another selected shape to choose that one instead.

- The align buttons now line the other shapes up with the sides or the middle of the outlined shape.
- {{ui:Stack}} puts each of the others on top of it, centered on it or keeping its place seen from above. Each goes on the outlined shape, not on one another, so several centered shapes share one spot.
- {{ui:Beside}} sets them to its left, right, front or back, one after another in the order they stand, with the {{ui:Gap}} you type between them (0 at the start). A number is in the model's unit; you can type a unit too, such as 5 mm.

The choice lasts until you select something else. Each press is one step to undo ({{key:Mod+Z}}). The outer box along the red, green and blue axes is what lines up, so a turned shape lines up by its widest points.

## Check it for printing

{{ui:Check for 3D printing…}} on the {{ui:Make}} tab checks the model and downloads it for your printer. See [Get a model ready for 3D printing](topic:print-3d) and [Supports, wall thickness, hollowing and repair](topic:print-tools).

## Lessons

Press {{ui:Lessons}} in the app bar for short guided lessons. Each step ticks itself off when your model shows it was done, however you did it.

- **Your first model**: draw a rectangle, pull it into a box, group it and check it for printing.
- **Cut a hole**: draw a circle on a face and push it right through.
- **Get ready to print**: run the check for 3D printing, fix or accept what it finds, and save an STL or 3MF file.

Press {{ui:Start}} on a lesson. Tick {{ui:Mentor mode}} to get a {{ui:Give me a hint}} button that names the tool to use and makes its button pulse for three seconds (a step done by clicking in the view has no button). A finished lesson earns a badge. Your progress stays in this browser.

## The other tabs

{{ui:View}} has the camera: orbit, pan, zoom, zoom to everything, and the standard views. {{ui:More tools}} has every other ModelCraft tool, small. With this style the **right** mouse button orbits and the **middle** button pans; the wheel zooms.

:::tip
Want ModelCraft to walk you through drawing your own first part instead? Use the [guided first model](topic:getting-started#let-modelcraft-guide-your-first-model).
:::

Related: [Menus, keys and mouse](topic:menus-keys-and-mouse) · [Groups and components](topic:groups-components)
