---
title: Contours: outlines of an object at set levels
summary: Cut the selected objects at a typed spacing into closed curves, one group per object, and lay them flat and numbered to cut from card and stack.
section: tasks
order: 63
keywords: contours, contour lines, outlines, slice, slices, levels, layers, cross sections, card, cardboard, stack, laser cutter, hill, hull, figure, topographic, model maker
---

Contours cuts an object at level planes a set distance apart and keeps each cut as a closed curve. It is the way to get the outlines of a hill, a hull or a figure every 3 mm, to cut from card and stack. The object itself is not changed.

## Make contours

1. Select one or more objects (meshes, groups or components).
2. Choose {{ui:Contours…}} (Edit, More).
3. Type the **spacing** between levels. Leave **Start at the lowest point** on to cut first one spacing above the object's lowest point, or turn it off and type the **first level**.
4. Choose the **direction**: up (blue) cuts with horizontal planes; along red or green cuts with upright ones.
5. Press {{ui:Make contours}}.

The dialog counts the levels as you type. Each selected object gets a group named "<object> contours" holding one curve object per cut at its true height. Selecting several objects gives one group each. It is one undo step, and the objects are untouched.

## Which levels

- Levels are the first level plus whole spacings: first, first + spacing, and so on, up to but not including the highest point (the top face is not an outline).
- A level that passes exactly through a vertex or along a flat face is counted as just above it, so a level on the top face of a box gives the box's outline and a level on its floor gives nothing.
- The most is 2,000 levels per object. If the spacing would make more, you are told how many before anything is cut, and nothing is made.
- Cuts are made in the open group's own directions (the whole model's when no group is open).

## Open objects

If an object is not closed (a box with no top), a cut through it is an open curve, not a loop. The status line says how many cuts are open. Turn on **Join open cuts** and type the largest gap to close: cuts whose ends are that close are joined and closed, the rest stay open and are still counted.

## Lay flat and numbered

Turn on **Also lay them flat and numbered** for a second group, "<object> contours flat": the outlines of every level moved onto the ground side by side in rows, each with its number under it (1 for the lowest). A hole stays inside its outline. The numbers are text curves, so they cut with the outlines.

## Things to know

- The curves are poly curves in the [Curve workspace](topic:curves): edit, offset or turn them into meshes there.
- The contours are made once. They do not follow the object when it changes: make them again.
- Saving the outlines as a drawing: curve objects are not written to DXF or SVG by the export commands yet, so this topic cannot promise that route.
- The cut is a set of flat curves, not slices with a thickness.
- Not looked at yet: objects of more than a million faces. A long run shows a progress card with Stop; stopping adds nothing.

See also [Section planes](topic:sections), which show a cut without keeping it, [Curve objects](topic:curves) and [Wrap](topic:wrap), the hull or box round objects.
