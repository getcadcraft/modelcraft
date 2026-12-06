---
title: Wrap: the convex hull or the box round the selection
summary: Make one new closed solid round the selected objects, either the smallest dent-free shape that holds them all or the box round them.
section: tasks
order: 64
keywords: wrap, convex hull, hull, convex, envelope, bounding box, box round, shrink wrap, enclosure, cover, blank
---

Wrap makes one new solid round everything you select. The **convex hull** is the smallest shape without a dent that holds all of it, like cling film pulled tight: four round posts standing in a rectangle give a block with rounded corners, and a ball half sunk in the top of a cylinder gives a dome on a cylinder with no groove where they meet. The **box** is the plain box with sides along the red, green and blue axes.

## Make a wrap

1. Select the objects, groups or faces to wrap.
2. Choose {{ui:Wrap…}} (Edit, More; or search for wrap, hull or bounding box).
3. Choose the **Shape**: Convex hull or Box.
4. For a box, type a **Margin**: how much bigger it is on every side (2 adds 4 to each size).
5. Leave **Keep the originals** on to put the new solid beside them, or turn it off to replace them.
6. Read the line in the dialog: the corners, the triangles and the size it will have. Press {{ui:Wrap}}.

The solid is a group named "Wrap", selected when it is made, and it is one undo step. The hull is made where the objects are seen, also when a group inside another group has been moved or turned.

## Things to know

- The Wrap solid is separate. It does not follow the originals when they change: wrap again.
- All the flat sides are whole flat faces. A cube's hull is 12 triangles, with no stray lines.
- Things that lie in one plane (a single flat face) have no solid to wrap: the dialog says so. Box with a margin still works for them.
- Curves and lines alone have nothing to wrap.
- Uses: a blank to cut from, a cover, a quick enclosure to check a fit. Check it with Print check like any solid.
- Not looked at yet: very large selections. A box turned to the tightest fit and a hull that follows the originals are not made.

See also [Contours](topic:contours-from-objects) and [Scale](topic:scale-factors).
