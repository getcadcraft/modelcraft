---
title: Picture frame
summary: Make a frame for a picture of a typed size, with a moulding profile, an outer edge and a rabbet for glass, mat and backing, as a closed solid ready to print.
section: tasks
order: 106
keywords: edit frame, swap width and height, two pictures, double frame, hinged frame, book frame, stand, picture frame, photo frame, frame, moulding, molding, profile, rabbet, glass, mat, backing, arch, oval, rounded, turn tabs, turn buttons, print in place, keyhole, hanging, miter, split, 3d print
---

{{ui:Picture frame…}} makes a frame that fits a print or a photo of the size you type, with room for the glass, a mat and the backing. The frame is one closed solid, so it passes the print check and saves as STL and 3MF.

## Make one

1. Open {{ui:Picture frame…}} from the {{ui:Tools}} menu, or search for it (try "frame" or "moulding").
2. Choose the {{ui:Layout}}: {{ui:One picture}}, {{ui:Two, side by side}} or {{ui:Two, hinged}}. Then pick a paper size, or type the {{ui:Picture width}} and {{ui:Picture height}}; with two pictures both have this size. {{ui:Swap}} trades the width and the height. The preview, in gray, turns when you drag it. Under it you read the outside size, the volume and the size of the step for the picture.
3. Choose the outline, the profile and the edge, and type the glass, mat and backing thicknesses.
4. Click {{ui:Make}}. The frame lies on the ground with its back down, ready to print that way. All of it is one undo step.

## Change a frame you made

The settings stay with the frame. Select it and choose {{ui:Edit frame}}, from the right-click menu or from its card in {{ui:Entity info}}. The same window opens filled in; {{ui:Update}} rebuilds the frame where it stands, with the same turn, name, tag and color, as one undo step. The four pieces of a split frame are changed together. If you edited the shape by hand, you are asked before it is rebuilt. A frame made before this was added has no settings, so {{ui:Edit frame}} is not offered for it.

## Swap width and height

{{ui:Swap}}, beside the size boxes, turns a portrait frame into a landscape one. The top stays at the top, so hangers and an arch stay up. A shape that cannot be made the other way round (an arch must be at least half as high as the picture is wide, plus 2 mm) says why and nothing changes. With a paper size chosen, the swap gives that paper lying down.

## Two pictures

**{{ui:Two, side by side}}** is one frame with two openings and a shared {{ui:Middle bar}}. The bar's width is the face you see between the pictures: twice the lip plus 6 mm to start with, never less than twice the lip plus 2 mm. It is as high as the moulding and has a step on each side. Each opening gets its own turn tab slots or turn buttons: along the top and bottom, and twice as many on the outer side, because the middle bar is too narrow for them. Keyholes sit in the top bar of the whole frame. Rectangle and rounded rectangle only, and no {{ui:Split}}.

**{{ui:Two, hinged}}** is two frames joined by a hinge printed in place, its pin upright. Each knuckle stands on a small column from the back, and the pin lies level with the front of the moulding, so the pair folds until the two fronts meet, with the pictures inside. {{ui:Knuckles}} is an odd number from 3 to 15 (5 to start with), {{ui:Play}} the gap in the hinge (0.3 mm), and {{ui:Hinge length}} starts at 60 % of the frame's height. The window says at which openings the pair stands on a shelf, and {{ui:Opened}} turns one frame in the preview, to look only: the pair is always made flat. Hangers and {{ui:Split}} are not offered, and the outline is a rectangle or a rounded rectangle.

## The choices

- **Picture**: {{ui:Paper size}} fills the two sizes for A6, A5, A4, A3, 4 × 6, 5 × 7 and 8 × 10 inches; typing a size makes it {{ui:Typed size}} again.
- **Outline**: {{ui:Rectangle, mitred corners}}, {{ui:Rounded rectangle}} (with a {{ui:Corner radius}}), {{ui:Arch}} (a rectangle with a half-round top as wide as the picture) or {{ui:Oval}}. The moulding follows the outline all the way round, the same width everywhere.
- **Moulding profile**: {{ui:Flat}}, {{ui:Bevel}}, {{ui:Cove}}, {{ui:Ogee}}, {{ui:Round}}, {{ui:Step}}, {{ui:Scoop (undercut)}}, {{ui:Reverse bevel}} and {{ui:Double bead}}, drawn into the {{ui:Moulding width}} and {{ui:Moulding height}} you type. {{ui:Outer edge}} is {{ui:Square}}, {{ui:Chamfer}}, {{ui:Round}}, {{ui:Bead}} or {{ui:Step}}.
- **Rabbet for glass, mat and backing**: the step at the back is as deep as the glass, mat and backing together plus 1 mm. {{ui:Lip over the picture}} is how far the frame overlaps the picture at the front (5 mm to start with). {{ui:Clearance round the picture}} makes the step a little bigger than the picture, 0.5 mm to start with. The opening at the back is the picture plus the clearance on each side.
- **Overhang limit**: the frame prints back down, so the front faces upward everywhere. Only an undercut in a profile (the {{ui:Scoop (undercut)}} one has a curled lip) leans out over nothing. A face that leans out more than the limit (45° to start with) is made steeper, and the window says the profile was flattened.
- **Turn tab slots per side**: small recesses at the back, beside the step, for the tabs that hold the backing. They are cut by the solid library, so they are made when you click {{ui:Make}}, not shown in the preview.
- **Hangers** (in the lab build): {{ui:None}}, {{ui:Keyhole in the middle}} or {{ui:Two keyholes}}. A keyhole is a slot in the back of the top bar: the screw head goes into the round end and the frame slides down onto the narrow slot. Two keyholes are a quarter of the outer width each side of the middle, closer together on a small frame so they stay 6 mm clear of the inside corners; they need a straight top (a rectangle or rounded rectangle). When there is no room, a notice says why and {{ui:Make}} stays off. With turn tabs on the top side, check in the model that a tab recess does not run into a keyhole.
- **Split into four pieces with keys**: for a frame bigger than your printer. The cuts are the mitres at the four corners of a rectangle or rounded rectangle, and four places on an arch or an oval. Each joint has two pegs on one piece and two sockets in the next. The four pieces are laid apart, a little way from where they belong.

## Turn buttons printed in place

In the lab only for now. With {{ui:Turn tab slots per side}} at 1 or more, tick {{ui:Make the turn buttons}} to get small swiveling bars instead of the plain recesses. Each bar is 6 × 18 mm and 2 mm thick, sits flush in a pocket in the back and turns on a round pin with a wide head, so it cannot fall out. Turned a quarter, it reaches over the backing. {{ui:Play around the pin}} (0.3 mm to start, 0.1 to 0.5) is the gap round the pin and under the bar.

- The frame stays one object, and prints back down: every bar lies flat on the plate along the side.
- The step for the picture is made 1 mm deeper than without buttons, so the turned bar lies on the backing.
- A bar that would break the outer edge, meet a keyhole or another bar, or (split frames) lie near a cut is moved along its side; with no room it is left out, and the window says how many.
- When the back of the moulding is narrower than a bar, no buttons are made and the plain recesses stay.
- After printing, twist each bar gently to free it. How much play a printer needs has not been tried on a printer.

## Good to know

- Printed back down, the lip over the step is a short bridge, as long as the lip plus the clearance. The window says how long.
- The frame is refused in words when the moulding is too narrow or too low for the glass, mat, backing and lip, when a corner or curve is tighter than the lip, or when a profile and edge would cross themselves at that size.
- Lengths are typed in the unit the app shows and made exactly. The last settings used are kept for the next frame.
- Print a hinged pair flat, as it is made, then fold it once gently to free the hinge. The hinge has not been tried on a printer.

## Not built yet

Your own profiles, a mat as a second piece, and a stand for one frame are not built. The turn buttons have not been tried on a printer, so their fit and strength are not checked. See [Not built yet](topic:not-built-yet#3d-printing).

Related: [Get a model ready for 3D printing](topic:print-3d) · [Picture to print](topic:picture-to-print) · [Vase and pot](topic:vase-and-pot) · [Grid bin and baseplate](topic:grid-bin-and-baseplate)
