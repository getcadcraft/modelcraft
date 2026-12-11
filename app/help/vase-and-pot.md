---
title: Vase and pot
summary: Make a vase or plant pot for a 3D printer from a body shape, a cross-section, twist and a pattern, with drain holes, a foot, a saucer and a lid, each as a closed solid.
section: tasks
order: 104
keywords: vase, pot, plant pot, planter, flower pot, saucer, lid, drain holes, twist, ribs, vase mode, spiral, cross-section, star, polygon, 3d print
---

{{ui:Vase and pot…}} makes a vase or a plant pot from a few choices and typed sizes. The vase, the saucer and the lid are each one closed solid, so each passes the print check and saves as STL and 3MF.

## Make one

1. Open {{ui:Vase and pot…}} from the {{ui:Tools}} menu, or search for it (try "vase", "pot" or "planter").
2. The choices run in order. The preview, in gray, turns when you drag it; under it you read the size, the number of triangles, the volume, the thinnest wall and the steepest overhang.
3. Click {{ui:Make}}. The vase stands on the ground; a saucer goes under it and a lid beside it (not on it, so both print flat). All of it is one undo step.

## The choices

- **Body**: {{ui:Straight}}, {{ui:Cone}}, {{ui:Barrel}}, {{ui:Belly}}, {{ui:Tulip}} and {{ui:Bottle}} are shapes made from the {{ui:Height}}, the {{ui:Widest width}}, the {{ui:Width at the foot}} and the {{ui:Width at the mouth}} you type. The widest width is the outside size. With {{ui:Drawn in the window}} you draw the profile: drag a point, click on the line to add one, double-click a point to remove it (3 to 12 points). The widest point is the widest width you typed. The curve does not overshoot, and no radius falls under the wall plus 1 mm: a point dragged to 0 is held there, and the window says so.
- **Cross-section**: {{ui:Round}}, {{ui:Polygon}} (3 to 12 sides, corner rounding 0 to 1), {{ui:Star}}, {{ui:Wave}} or a picked outline. {{ui:Top cross-section}} lets the body blend from one to another on the way up; "Same as below" keeps one. The top one uses the same sides, points and counts. For a picked outline, select one face or a closed curve in the model first, open the window, and press {{ui:Pick outline}}. An outline that a line from its middle crosses twice is refused in words.
- **Twist**: the whole vase turns up to 720 degrees from foot to mouth; ribs turn with it.
- **Pattern**: {{ui:Ribs}} up the wall, {{ui:Rings}} round it, or a {{ui:Diamond}} grid, with a count and a depth. The depth goes inward, so the widths you typed stay the outside sizes.
- **Wall**: {{ui:Hollow}} with a {{ui:Wall}} (at least 0.4 mm) and a {{ui:Floor}}, or {{ui:Solid (for vase mode)}}: one closed solid with a flat top, with no holes and no lid offered.
- **Drain holes**: through the floor. Tick {{ui:Middle hole}} for one in the middle, with its own {{ui:Middle hole diameter}}. {{ui:Holes}} puts up to 25 more on a circle, each of the {{ui:Hole diameter}}; the {{ui:Circle diameter}} sets that circle (empty = automatic, a little over half way to the wall) and the {{ui:Start angle}} turns the first hole to that many degrees, so you can keep a hole off a foot. The middle hole is placed first, then the ring in order from the start angle. A ring hole is left out when under 1 mm would stay to the edge of the floor, to the middle hole or to the hole before it; the line under the preview then reads, for example, "9 of 12 holes made: 3 left out", with the reason. The pot is refused only when none of the holes fits. Settings kept from before this layout still give the same holes (one hole = the middle one; more = that many on the automatic circle). The holes are cut with ModelCraft's own solid library, which loads when you press {{ui:Make}}.
- **Foot**: a ring of the height and inset you type under the floor. A set-in foot leans outwards, so it adds to the steepest overhang.
- **Saucer**: a dish whose floor is the {{ui:Gap round the foot}} wider than the widest outline of the foot, all round, with a rim of the height you type. The vase is lifted by the saucer's floor so it sits in it. The window does not check that a wide belly clears the rim.
- **Lid**: a cap with a lip that goes into the mouth, the {{ui:Gap at the lip}} smaller than the inner mouth. The lip follows the cross-section and the twist at the mouth, so a star vase has a star lip. A {{ui:Knob}} is optional. A lid needs a hollow vase.

## Walls and overhangs for printing

The window warns when the thinnest wall is under 0.8 mm or an overhang is over 50 degrees from the vertical. The thinnest wall is measured on the real shape, not only taken from the typed number: a star gets thinner at its tips. The wall is set in along the surface, so a sloping wall keeps the thickness you typed.

For printing in vase mode (one spiral line, no infill), choose {{ui:Solid (for vase mode)}}: the slicer makes the single wall. The solid has a flat top for that. A hollow vase is printed with normal walls.

## Size

A vase is built with 96 points round and one level about every 3 mm (20 to 80 levels). ModelCraft holds a solid of at most 100,000 triangles; a vase needs about 15,000 to 25,000, so it is placed as a mesh (above 8,000 triangles): still closed and printable, but you cannot push and pull its faces. The window says which you will get.

## What it does not do

Handles and spouts, a picture or text on the wall, and opening the settings again after the solids are made are not built (the last settings you used are kept for the next time). A printed sample, vase mode in a slicer, and the Studio windows have not been checked here. See [Get a model ready for 3D printing](topic:print-3d) and [Picture to print](topic:picture-to-print). Storage bins and baseplates are made with [Grid bin and baseplate](topic:grid-bin-and-baseplate).
