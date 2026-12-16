---
title: Vase and pot
summary: Make a vase or plant pot, a lamp shade or a night light for a 3D printer from a body shape, a cross-section, twist and a pattern, each as closed solids.
section: tasks
order: 104
keywords: vase, pot, plant pot, planter, flower pot, saucer, lid, drain holes, twist, ribs, vase mode, spiral, cross-section, star, polygon, 3d print, lamp shade, lampshade, shade, night light, lamp, straight end, collar, hose, stub, seat, adapter, reducer, neck
---

{{ui:Vase and pot…}} makes a vase or a plant pot from a few choices and typed sizes. {{ui:Make}} at the top of the window also gives a {{ui:Lamp shade}} or a {{ui:Night light}} (below). The vase, the saucer and the lid are each one closed solid, so each passes the print check and saves as STL and 3MF.

## Make one

1. Open {{ui:Vase and pot…}} from the {{ui:Tools}} menu, or search for it (try "vase", "pot", "planter", "lamp shade" or "night light"). Leave {{ui:Make}} on {{ui:Vase or pot}}.
2. The choices run in order. The preview, in gray, turns when you drag it; under it you read the size, the number of triangles, the volume, the thinnest wall and the steepest overhang.
3. Click {{ui:Make}}. The vase stands on the ground; a saucer goes under it and a lid beside it (not on it, so both print flat). All of it is one undo step.

## The choices

- **Body**: {{ui:Straight}}, {{ui:Cone}}, {{ui:Barrel}}, {{ui:Belly}}, {{ui:Tulip}} and {{ui:Bottle}} are shapes made from the {{ui:Height}}, the {{ui:Widest width}}, the {{ui:Width at the foot}} and the {{ui:Width at the mouth}} you type. The widest width is the outside size. With {{ui:Drawn in the window}} you draw the profile: drag a point, click on the line to add one, double-click a point to remove it (3 to 12 points). The widest point is the widest width you typed. The curve does not overshoot, and no radius falls under the wall plus 1 mm: a point dragged to 0 is held there, and the window says so.
- **Straight pieces**: {{ui:Straight piece at the foot}} and {{ui:Straight piece at the mouth}}, two lengths that keep an end upright (both 0 to start with). See **Straight pieces at the ends** below.
- **Cross-section**: {{ui:Round}}, {{ui:Polygon}} (3 to 12 sides, corner rounding 0 to 1), {{ui:Star}}, {{ui:Wave}} or a picked outline. {{ui:Top cross-section}} lets the body blend from one to another on the way up; "Same as below" keeps one. The top one uses the same sides, points and counts. For a picked outline, select one face or a closed curve in the model first, open the window, and press {{ui:Pick outline}}. An outline that a line from its middle crosses twice is refused in words.
- **Twist**: the whole vase turns up to 720 degrees from foot to mouth; ribs turn with it.
- **Pattern**: {{ui:Ribs}} up the wall, {{ui:Rings}} round it, or a {{ui:Diamond}} grid, with a count and a depth. The depth goes inward, so the widths you typed stay the outside sizes.
- **Wall**: {{ui:Hollow}} with a {{ui:Wall}} (at least 0.4 mm) and a {{ui:Floor}}, or {{ui:Solid (for vase mode)}}: one closed solid with a flat top, with no holes and no lid offered.
- **Drain holes**: through the floor. Tick {{ui:Middle hole}} for one in the middle, with its own {{ui:Middle hole diameter}}. {{ui:Holes}} puts up to 25 more on a circle, each of the {{ui:Hole diameter}}; the {{ui:Circle diameter}} sets that circle (empty = automatic, a little over half way to the wall) and the {{ui:Start angle}} turns the first hole to that many degrees, so you can keep a hole off a foot. The middle hole is placed first, then the ring in order from the start angle. A ring hole is left out when under 1 mm would stay to the edge of the floor, to the middle hole or to the hole before it; the line under the preview then reads, for example, "9 of 12 holes made: 3 left out", with the reason. The pot is refused only when none of the holes fits. Settings kept from before this layout still give the same holes (one hole = the middle one; more = that many on the automatic circle). The holes are cut with ModelCraft's own solid library, which loads when you press {{ui:Make}}.
- **Foot**: a ring of the height and inset you type under the floor. A set-in foot leans outwards, so it adds to the steepest overhang.
- **Saucer**: a dish whose floor is the {{ui:Gap round the foot}} wider than the widest outline of the foot, all round, with a rim of the height you type. The vase is lifted by the saucer's floor so it sits in it. The window does not check that a wide belly clears the rim.
- **Lid**: a cap with a lip that goes into the mouth, the {{ui:Gap at the lip}} smaller than the inner mouth. The lip follows the cross-section and the twist at the mouth, so a star vase has a star lip. A {{ui:Knob}} is optional. A lid needs a hollow vase.

## Straight pieces at the ends

Type a length in {{ui:Straight piece at the foot}}, {{ui:Straight piece at the mouth}} or both, for example to push a hose over an end, to fit a stub into it, or to seat one part on another. The lengths are in millimeters when the model is in millimeters; 0 (or an empty box) means no piece.

- Over a piece the outer skin is a plain upright wall. It has the width of that end: the {{ui:Width at the foot}} or the {{ui:Width at the mouth}}. A {{ui:Cone}} runs from the foot width to the {{ui:Widest width}}, so its mouth piece has the widest width; a {{ui:Straight}} body has that width at both ends; a drawn profile gives its own first and last value.
- A piece has the cross-section of that end with no blend, and no twist inside it: the foot piece is not turned, the mouth piece has the full twist.
- Ribs, rings and diamonds stop at the piece. Their depth runs down to zero over the last level before it, so the skin stays closed.
- The pieces are part of the {{ui:Height}}. Body shape, blend, twist and pattern use what is left: the height less the foot ring and the two pieces. When you change the height, the pieces stay as typed.
- The shaped part keeps at least a fifth of the height, and never less than 5 mm. Longer pieces are refused, and the message gives the most the two may be together.
- The line under the two boxes gives the inside width over each piece: the outside width less two walls. That is the size a hose or stub meets. When the cross-section at that end is not round, the line also says how wide a round part may be to go in. A solid vase has no inside width.
- A lid's lip goes into the straight mouth. If the {{ui:Lip depth}} is more than the mouth piece, it reaches on into the shaped part.
- A lamp shade and a night light take the pieces too.

The two lengths are kept with your other last-used settings. A taper or barbs on a piece, a thread, a straight piece in the middle of the body and a bead at the end are not made. The fit of a printed piece depends on your printer and material, and has not been checked with a print.

## Lamp shade

Choose {{ui:Lamp shade}} under {{ui:Make}}. The body, cross-section, twist, pattern and {{ui:Wall}} are the vase's own. The shade is hollow and open at both ends: no floor, drain holes, foot, saucer or lid.

**Measure your lamp holder** before you start. The starting numbers in the window are ours, not a standard.

- **Ring for the lamp holder**: a flat ring at the {{ui:Top}} or the {{ui:Bottom}} with a round hole of the {{ui:Hole for the lamp holder}} diameter. You type the {{ui:Ring width}} and the {{ui:Ring and spoke thickness}}. 3 to 8 spokes of the {{ui:Spoke width}} reach the wall. Ring, spokes and wall are one closed solid.
- **Bulb, for clearance only**: with {{ui:Draw a bulb}} ticked (it is to start with), type the {{ui:Bulb diameter}}, the {{ui:Bulb length}} and, in {{ui:Bulb base below or above the ring}}, how far its base sits from the ring. A plain bulb shape is drawn in yellow in the preview. It is never placed in the model. Under the preview you read the **smallest gap** between that bulb and the inside of the wall and the spokes (the ring is not counted, as the holder sits in it). A warning shows when the gap is under your {{ui:Least gap}}, or when the two overlap. This is a geometry check against the number you type.
- The window refuses, in words: a hole wider than the shade at the ring, a ring that does not fit inside it, spokes wider than fit round the ring, and a wall under 0.4 mm.

{{ui:Make}} places the shade as one object; a shade has many triangles, so it is normally a mesh. With the ring at the top, turn the shade over in your slicer to print it ring down.

Nothing is claimed about heat, fire or electrical safety: the shade is a plastic shape, and the instructions of the lamp holder, the bulb and the printing material decide what may sit near them.

## Night light

Choose {{ui:Night light}} under {{ui:Make}} to build a light body round a small low-voltage light you already have, such as a little USB light. **Measure your light** first.

{{ui:Make}} places two closed solids side by side, in one undo step:

- **Shade**: the shape you chose, closed at the top with the wall's thickness, with no ring.
- **Base**: a short puck with the shade's cross-section at the foot and a raised lip that goes inside the shade with the {{ui:Gap at the lip}}. In the top of the lip is a round pocket of the {{ui:Pocket diameter}} and {{ui:Pocket depth}} for the light. A notch of the {{ui:Cable notch width}} and {{ui:Cable notch height}}, cut down from the top towards the front, lets the cable out under the shade.

{{ui:Base height under the shade}} and {{ui:Lip height}} set the base. Under the preview you read the pocket, the gap at the lip, the wall round the pocket, the thinnest wall and the steepest overhang. The window refuses, in words: a pocket wider than the base less the walls, a pocket deeper than the base, a notch wider than the pocket, a notch taller than the base, and a notch so low that the shade would close it.

To see them together, move the shade onto the lip of the base. To print the shade with its closed end down, turn it over in your slicer.

## Walls and overhangs for printing

The window warns when the thinnest wall is under 0.8 mm or an overhang is over 50 degrees from the vertical. The thinnest wall is measured on the real shape, not only taken from the typed number: a star gets thinner at its tips. The wall is set in along the surface, so a sloping wall keeps the thickness you typed.

For printing in vase mode (one spiral line, no infill), choose {{ui:Solid (for vase mode)}}: the slicer makes the single wall. The solid has a flat top for that. A hollow vase is printed with normal walls.

## Size

A vase is built with 96 points round and one level about every 3 mm (20 to 80 levels). ModelCraft holds a solid of at most 100,000 triangles; a vase needs about 15,000 to 25,000, so it is placed as a mesh (above 8,000 triangles): still closed and printable, but you cannot push and pull its faces. The window says which you will get.

## What it does not do

Handles and spouts, a picture or text on the wall, and opening the settings again after the solids are made are not built (the last settings you used are kept for the next time).

For lamps, none of these is made: a base that holds a bulb holder, anything sized from a lamp-cap standard, a holder thread, any part that carries mains voltage, wiring, a list of named bulb or holder sizes, and a light in the rendered picture.

A printed sample (on a lamp or round a light), vase mode in a slicer, and the Studio windows have not been checked here. See [Get a model ready for 3D printing](topic:print-3d) and [Picture to print](topic:picture-to-print). Storage bins and baseplates are made with [Grid bin and baseplate](topic:grid-bin-and-baseplate).
