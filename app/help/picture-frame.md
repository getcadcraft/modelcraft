---
title: Picture frame
summary: Make a frame for a picture of a typed size, with a moulding profile, an outer edge and a rabbet for glass, mat and backing, as a closed solid ready to print.
section: tasks
order: 106
keywords: picture frame, photo frame, frame, moulding, molding, profile, rabbet, glass, mat, backing, arch, oval, rounded, turn tabs, keyhole, hanging, miter, split, 3d print
---

{{ui:Picture frame…}} makes a frame that fits a print or a photo of the size you type, with room for the glass, a mat and the backing. The frame is one closed solid, so it passes the print check and saves as STL and 3MF.

## Make one

1. Open {{ui:Picture frame…}} from the {{ui:Tools}} menu, or search for it (try "frame" or "moulding").
2. Pick a paper size, or type the {{ui:Picture width}} and {{ui:Picture height}}. The preview, in gray, turns when you drag it. Under it you read the outside size, the volume and the size of the step for the picture.
3. Choose the outline, the profile and the edge, and type the glass, mat and backing thicknesses.
4. Click {{ui:Make}}. The frame lies on the ground with its back down, ready to print that way. All of it is one undo step.

## The choices

- **Picture**: {{ui:Paper size}} fills the two sizes for A6, A5, A4, A3, 4 × 6, 5 × 7 and 8 × 10 inches; typing a size makes it {{ui:Typed size}} again.
- **Outline**: {{ui:Rectangle, mitred corners}}, {{ui:Rounded rectangle}} (with a {{ui:Corner radius}}), {{ui:Arch}} (a rectangle with a half-round top as wide as the picture) or {{ui:Oval}}. The moulding follows the outline all the way round, the same width everywhere.
- **Moulding profile**: {{ui:Flat}}, {{ui:Bevel}}, {{ui:Cove}}, {{ui:Ogee}}, {{ui:Round}}, {{ui:Step}}, {{ui:Scoop (undercut)}}, {{ui:Reverse bevel}} and {{ui:Double bead}}, drawn into the {{ui:Moulding width}} and {{ui:Moulding height}} you type. {{ui:Outer edge}} is {{ui:Square}}, {{ui:Chamfer}}, {{ui:Round}}, {{ui:Bead}} or {{ui:Step}}.
- **Rabbet for glass, mat and backing**: the step at the back is as deep as the glass, mat and backing together plus 1 mm. {{ui:Lip over the picture}} is how far the frame overlaps the picture at the front (5 mm to start with). {{ui:Clearance round the picture}} makes the step a little bigger than the picture, 0.5 mm to start with. The opening at the back is the picture plus the clearance on each side.
- **Overhang limit**: the frame prints back down, so the front faces upward everywhere. Only an undercut in a profile (the {{ui:Scoop (undercut)}} one has a curled lip) leans out over nothing. A face that leans out more than the limit (45° to start with) is made steeper, and the window says the profile was flattened.
- **Turn tab slots per side**: small recesses at the back, beside the step, for the tabs that hold the backing. They are cut by the solid library, so they are made when you click {{ui:Make}}, not shown in the preview.
- **Hangers** (in the lab build): {{ui:None}}, {{ui:Keyhole in the middle}} or {{ui:Two keyholes}}. A keyhole is a slot in the back of the top bar: the screw head goes into the round end and the frame slides down onto the narrow slot. Two keyholes are a quarter of the outer width each side of the middle, closer together on a small frame so they stay 6 mm clear of the inside corners; they need a straight top (a rectangle or rounded rectangle). When there is no room, a notice says why and {{ui:Make}} stays off. With turn tabs on the top side, check in the model that a tab recess does not run into a keyhole.
- **Split into four pieces with keys**: for a frame bigger than your printer. The cuts are the mitres at the four corners of a rectangle or rounded rectangle, and four places on an arch or an oval. Each joint has two pegs on one piece and two sockets in the next. The four pieces are laid apart, a little way from where they belong.

## Good to know

- Printed back down, the lip over the step is a short bridge, as long as the lip plus the clearance. The window says how long.
- The frame is refused in words when the moulding is too narrow or too low for the glass, mat, backing and lip, when a corner or curve is tighter than the lip, or when a profile and edge would cross themselves at that size.
- Lengths are typed in the unit the app shows and made exactly. The settings are not opened again after the frame is made, but the last ones used are kept.

## Not built yet

Your own profiles, a mat as a second piece, and a stand are not built. See [Not built yet](topic:not-built-yet#3d-printing).

Related: [Get a model ready for 3D printing](topic:print-3d) · [Picture to print](topic:picture-to-print) · [Vase and pot](topic:vase-and-pot) · [Grid bin and baseplate](topic:grid-bin-and-baseplate)
