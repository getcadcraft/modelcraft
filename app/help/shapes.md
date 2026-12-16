---
title: Shapes
summary: A shelf of 66 ready shapes, letters and digits, five starter models and your own kept shapes to click or drag into the model, with sizes you can type.
section: tasks
order: 64
keywords: recently used, recent, last used, history, logo, svg, png, jpg, keychain, shapes, shelf, letters, digits, numbers, starter models, my shapes, keep selection, name tag, key ring, phone stand, small house, pot, primitives, box, cylinder, cone, sphere, pyramid, wedge, torus, star, heart, gear, stairs, entry stair, porch steps, landing, handrail, railing, stringer, open tread, front door, grated deck, grating, platform, walkway, catwalk, toe plate, kick plate, ladder opening, guard rail, arch, roof, column, insert, size, ready made, library
---

{{ui:Shapes}} is in the lab build.

Shapes is a shelf of ready things. Pick a picture, put it in the model, and type the sizes you want.

## Put a shape in the model

1. Choose {{ui:Shapes}} in the toolbar (the {{ui:Draw}} group, after {{ui:Freehand}}). In a menu-bar layout it is in the {{ui:Draw}} or {{ui:Add}} menu, and you can find it with the command search. A panel opens in the top left corner of the view.
2. Pick a group: {{ui:Basic solids}} (box, cylinder, cone, sphere, half sphere, pyramid, wedge, tube, torus, prism, capsule and more), {{ui:Flat shapes}} (star, ring, heart, arrow, cross, gear, speech bubble and more, each with a thickness) {{ui:Signs}} (plus, double arrow, slot, triangle, right triangle, parallelogram) or {{ui:Building pieces}} (stairs, entry stair, grated deck, arch, ramp, quarter pipe, prism with a roof, roof, wall with opening, column, stepped pyramid, I-beam). The shelf also has an egg, a paraboloid, a half tube, a wedge with a round back, a pencil, an hourglass, a vase, a square frustum, a hollow dome, a square ring, a gear blank, a hexagon nut blank and an arc band. Or type a name in {{ui:Search shapes}}.
3. Click a picture to choose it, then click on the ground or on a face in the view. Or drag the picture into the view and let go. Or press {{ui:Insert in the middle of the view}}.

The shape stands on what is under the pointer: on the ground it stands up straight, on a face it stands along that face. Each shape is one undo step, a mesh object you can move, rotate, scale, paint and edit like any other.

## Change the sizes

Under the pictures are the sizes of the chosen shape (width, height, radius, number of sides or points, wall thickness and so on). Type a new value and press {{key:Enter}}. It applies to the shape you have just placed, as long as you have not done anything newer, and to the shapes you place next. Lengths are typed in the unit the model shows, with units if you like (`250 mm`); a share such as a wall thickness is typed as a percentage (`20 %`). A value outside what the shape can have is brought back inside its limits, and one that is not a number is refused and the old one kept.

Once you choose another tool, or click on something else and do more work, the sizes stop changing that shape: use {{ui:Undo}}, or change it with the other tools.

## Entry stair

{{ui:Entry stair}}, under {{ui:Building pieces}}, is a short flight up to a landing at a raised door. The door goes against the landing's far end.

1. Choose {{ui:Shapes}}, then {{ui:Building pieces}}, then {{ui:Entry stair}}.
2. Type {{ui:Height}}, the height of the door threshold above the ground. The line under the sizes says how many steps that makes and how high each one is: 0.6 m makes 4 steps of 150 mm, the last one onto the landing.
3. Click the ground, or drag the picture into the view.

| Size | What it does | Starts at |
|---|---|---|
| {{ui:Height}} | Ground to the top of the landing | 0.6 m |
| {{ui:Width}} | Across the stair | 1.2 m |
| {{ui:Landing depth}} | From the top step to the door | 1.2 m |
| {{ui:Highest step}} | The steps are made no higher than this | 175 mm |
| {{ui:Steps}} | {{ui:Auto}} works them out from the two heights; a typed number is used as it is | {{ui:Auto}} |
| {{ui:Tread depth}} | The depth of each step | 280 mm |
| {{ui:Treads}} | {{ui:Solid}}, or {{ui:Open on stringers}}: flat treads on two sloping side beams, with legs under the landing | {{ui:Solid}} |
| {{ui:Handrails}} | {{ui:None}}, {{ui:Left going up}}, {{ui:Right going up}} or {{ui:Both sides}} | {{ui:Both sides}} |
| {{ui:Handrail height}} | Above the front edges of the steps and above the landing | 0.9 m |
| {{ui:Rail thickness}} | The diameter of the rail; the posts are a little thinner | 50 mm |

Drag the squares on a selected stair to change its height, width and landing depth.

A solid stair without handrails is one solid. With handrails or open treads, the posts, rails, treads and stringers are separate closed pieces that run into each other; the print check passes them and a slicer joins them. The sizes are those of a real stair, so for a model building scale it down with {{ui:Scale}}. At small scales such as 1:50 the rails, posts and open treads get very thin: look at the print check, or choose {{ui:Solid}} and {{ui:None}}. The stair runs straight; it does not turn at the landing.

## Grated deck

{{ui:Grated deck}}, under {{ui:Building pieces}}, is a platform of bars in a frame, with railings, toe plates and an opening for a ladder. It comes in as one closed solid, ready for the print check.

1. Choose {{ui:Shapes}}, then {{ui:Building pieces}}, then {{ui:Grated deck}}.
2. Click the ground, or drag the picture into the view. It starts 2 m long and 1 m wide, with railings at the front, left and right and a ladder opening in the front one. The back is open.
3. Type new sizes under the pictures and press {{key:Enter}}. The line under the sizes says how many bars the deck has and the gap between them.

| Size | What it does | Starts at |
|---|---|---|
| {{ui:Length}}, {{ui:Width}} | The outside of the deck | 2 m, 1 m |
| {{ui:Thickness}} | The depth of the deck | 30 mm |
| {{ui:Frame width}} | The band round the edge | 50 mm |
| {{ui:Bar width}} | The width of each bar | 8 mm |
| {{ui:Gap between bars}} | The smallest gap. As many bars as fit are used and spread evenly, so the real gap can be a little wider | 30 mm |
| {{ui:Bars run}} | {{ui:Along the length}} or {{ui:Across}} | {{ui:Along the length}} |
| {{ui:Deck}} | {{ui:Open grating}}, or {{ui:Raised bars on a solid plate}}: the lower half of the deck is solid and the frame and bars stand on it | {{ui:Open grating}} |
| {{ui:Railing, front}}, {{ui:Railing, back}}, {{ui:Railing, left}}, {{ui:Railing, right}} | A railing on that edge: square posts, a top rail and a middle rail | front, left, right |
| {{ui:Railing height}} | From the top of the deck to the top of the rail | 1 m |
| {{ui:Post spacing}} | The posts are spread evenly, no farther apart than this | 1 m |
| {{ui:Rail and post size}} | The side of the square posts and rails | 40 mm |
| {{ui:Toe plate, front}}, {{ui:Toe plate, back}}, {{ui:Toe plate, left}}, {{ui:Toe plate, right}} | A low upright plate along that edge, as thick as a bar | front, left, right |
| {{ui:Toe plate height}} | Above the deck | 100 mm |
| {{ui:Ladder opening}} | The edge whose railing and toe plate are broken in the middle, or {{ui:None}} | {{ui:Front}} |
| {{ui:Opening width}} | The clear width between the two posts at the opening | 0.6 m |
| {{ui:Smallest printable size}} | For the warning below | 0.8 mm |

The front is the edge you see in the front view, the back is opposite it, and left and right are as seen from the front. You can turn the shape after placing it.

A deck gets at most 400 bars; a smaller bar and gap than that gives wider gaps, and the panel says so. A very narrow opening width or a very short edge still keeps a post on each side.

**Thin parts.** When the bars (and so the toe plates) or the posts and rails are thinner than the {{ui:Smallest printable size}}, a warning says so under the sizes and on the command line. It does not stop you. It compares the sizes as they are in the model: if you scale the deck down afterwards with {{ui:Scale}}, work out the new sizes, or check the thin walls in the 3D print tools. The deck's sizes are free choices; they are not checked against any building rule.

Drag the squares on a selected deck to change its length, width and thickness.

## Letters and digits

Pick {{ui:Letters and digits}} for the 36 pieces A to Z and 0 to 9. Click one, then click the ground or a face, drag it in, or press {{ui:Insert in the middle of the view}}. Each is a solid piece made from the letter's outline, lying flat on the ground (or on the face you click), centered on the point. Under the pictures, {{ui:Height}} is the height of the letter and {{ui:Depth}} is how far it stands up; they apply to the next letters you place. The solid library loads the first time. For a whole word or line, use {{ui:3D Text}}.

## Starter models

{{ui:Starter models}} has five small things to start from: {{ui:Name tag}}, {{ui:Key ring}}, {{ui:Phone stand}}, {{ui:Small house}} and {{ui:Pot}}. Placing one puts a copy in the model as a group of ready shapes (a phone stand is a base, a lip and a leaning back). It is your copy: open the group, resize a part, delete a part or change them like anything else. The parts are not joined into one solid. Their sizes are fixed when you place them; scale the group to change them. The {{ui:Name tag}} can also carry a name and a logo (below).

## A name and a logo on the name tag

Choose {{ui:Starter models}}, then {{ui:Name tag}}. Under the pictures you can give the tag a name, a logo, or both, before you place it. With neither, you get the plain tag.

1. Type a {{ui:Name}} (up to 40 characters, one line). {{ui:Letter height}} is the height of a capital letter.
2. Under {{ui:Logo}}, choose a file: SVG, PNG or JPG. Then pick {{ui:Logo position}} (left of, right of or above the name) and type the {{ui:Logo height}}.
3. {{ui:Raised by}} is how far the letters and the logo stand up from the plate.
4. Look at the preview, then click on the ground or on a face, drag the {{ui:Name tag}} picture into the view, or press {{ui:Insert in the middle of the view}}.

The plate grows to hold what is on it and is never smaller than the plain tag (90 by 50 mm, 3 mm thick). The ring stays at the left end, and on a tag with a name or logo it overlaps the plate, so the two print as one. The tag comes in as one group: the plate, the ring, the name and the logo are each their own solid, so you can paint them different colors. Placing it is one undo step, and {{ui:My shapes}} keeps a copy with its name and logo.

What becomes the logo:

- **SVG**: the filled, closed shapes. A white shape on top of another cuts a hole in it. Lines without a fill, open paths, gradients and text are left out, and the command line says how many. Turn text into paths in your drawing program first.
- **PNG or JPG**: the dark areas. A transparent background counts as white. A clean two-tone picture works best; the outline follows the picture to about a pixel. A light logo on a dark background comes out as a dark slab with the logo cut out, so invert it first.

A file may be up to 1 MB (SVG) or 8 MB and 25 million pixels (PNG, JPG), and a logo with very fine detail is refused. The file is read in your browser and is not sent anywhere. Changing these fields does not change a tag already placed; place it again, or use {{ui:Undo}} first. The settings are kept for this visit only.

The letters are drawn with the same single-line font as {{ui:3D Text}}; its lines are about a seventh of the letter height wide, so letters under 5 mm may be too fine to print.

## Size by dragging

Select one placed shape (with {{ui:Select}} or while the shelf is open) and a small square appears at the end of each size that has a direction: width, depth, height, radius, thickness or landing depth. Drag a square and the shape is rebuilt as you go, with the size and its value shown beside it; the panel shows the same sizes afterwards. Sizes snap to a tenth of the size; hold Alt for no snapping. A size stops at the limit of the shape. Esc puts it back, and one Undo puts back a whole drag. A shape you turned, moved or scaled keeps its handles in its own directions. Sizes with no direction (a number of points or sides) stay in the panel. A shape you edited as plain geometry (push/pull, modifiers) has no handles any more; place it again to size it. Dragging handles is for a mouse or pen; on a touch screen type the sizes in the panel.

## Recently used

The {{ui:Recently used}} tab holds the last 12 different things you placed from the shelf, newest first: shapes, letters and digits, starter models and your kept shapes. Placing something again moves it to the front; it is listed once. Choosing a shape or a letter there brings back the sizes it was placed with, so it comes in the same way again. A kept shape you rename shows its new name, and one you delete leaves the list. {{ui:Clear}} empties the list; it removes nothing from your models or from {{ui:My shapes}}.

The list is stored in this browser on this computer, so it is not on another computer or in another browser. In a private window, or when the browser's store is full, the list may last only until you close or reload the page.

## My shapes

Select one or more things in the model, open {{ui:My shapes}}, type a name and press {{ui:Keep selection}}. It appears on the shelf with a picture and can be placed like any other shape (a click, a drag, or {{ui:Insert in the middle of the view}}); what you place is a copy of what you kept. The pencil renames it, the bin deletes it from the shelf (copies already in your models stay). Kept shapes are stored in this browser on this computer, up to 60 of them and at most 1.5 MB each, so they are not on another computer or in another browser. A copy you place is part of the model file as usual. Searching also finds your kept shapes.

## Good to know

- The choice and the sizes typed in the panel are kept for this visit only. A placed shape keeps its shape and sizes in the model file.
- The picture of a kept shape is its outline seen from the front right and above.
