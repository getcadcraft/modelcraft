---
title: Shapes
summary: A shelf of 70 ready shapes, letters and digits, five starter models and your own kept shapes to click or drag into the model, with sizes you can type.
section: tasks
order: 64
keywords: hide tabs, choose tabs, choose groups, sections, shorter shelf, classroom, head form, head, helmet, mask, mannequin, wig stand, cosplay, trapezohedron, die, dice, d10, recently used, recent, last used, history, logo, svg, png, jpg, keychain, shapes, shelf, letters, digits, numbers, starter models, my shapes, keep selection, name tag, key ring, phone stand, small house, pot, primitives, box, cylinder, cone, sphere, pyramid, wedge, torus, star, heart, gear, stairs, entry stair, porch steps, landing, handrail, railing, stringer, open tread, front door, grated deck, grating, platform, walkway, catwalk, toe plate, kick plate, ladder opening, guard rail, arch, brick capping, wall capping, coping, stretcher course, brick arch, bricks on edge, key brick, wedge joint, voussoir, segmental arch, opening, roof, column, insert, size, ready made, library
---

{{ui:Shapes}} is in the lab build.

Shapes is a shelf of ready things. Pick a picture, put it in the model, and type the sizes you want.

## Put a shape in the model

1. Choose {{ui:Shapes}} in the toolbar (the {{ui:Draw}} group, after {{ui:Freehand}}). In a menu-bar layout it is in the {{ui:Draw}} or {{ui:Add}} menu, and you can find it with the command search. A panel opens in the top left corner of the view.
2. Pick a group: {{ui:Basic solids}} (box, cylinder, cone, sphere, half sphere, pyramid, wedge, tube, torus, prism, capsule, truncated cone, double pyramid, trapezohedron, head form and more), {{ui:Flat shapes}} (star, ring, heart, arrow, cross, gear, speech bubble and more, each with a thickness) {{ui:Signs}} (plus, double arrow, slot, triangle, right triangle, parallelogram) or {{ui:Building pieces}} (stairs, entry stair, grated deck, brick arch, brick capping, arch, ramp, quarter pipe, prism with a roof, roof, wall with opening, column, stepped pyramid, I-beam). The shelf also has an egg, a paraboloid, a half tube, a wedge with a round back, a pencil, an hourglass, a vase, a square frustum, a hollow dome, a square ring, a gear blank, a hexagon nut blank and an arc band. Or type a name in {{ui:Search shapes}}.
3. Click a picture to choose it, then click on the ground or on a face in the view. Or drag the picture into the view and let go. On a touch screen or with a pen, press and hold the picture for a moment, then drag it into the view and lift: a copy of the picture follows your finger a little above it, and the shape lands under the finger. A quick swipe on the shelf scrolls it instead, and lifting over the shelf or a panel places nothing. Or press {{ui:Insert in the middle of the view}}.

The shape stands on what is under the pointer: on the ground it stands up straight, on a face it stands along that face. Each shape is one undo step, a mesh object you can move, rotate, scale, paint and edit like any other.

## Choose which tabs show

{{ui:Choose tabs}}, at the end of the row of tabs, lets you make the row shorter, for example for a class that only needs a few groups.

1. Choose {{ui:Shapes}}, then {{ui:Choose tabs}}. A list opens under the row, with a box for every tab.
2. Untick the tabs you do not want. Each leaves the row at once. If you untick the tab you are looking at, the first tab still shown opens.
3. Tick a box to bring its tab back, or press {{ui:Show all}}. {{ui:Choose tabs}} closes the list again, and so does {{key:Esc}} while you are on the button or in the list. With the keyboard, {{key:Tab}} reaches the button and each box, and {{key:Space}} presses or ticks it.

One tab must stay, so the last ticked box cannot be unticked.

Hiding a tab takes nothing away. {{ui:Search shapes}} still finds its shapes, starter models and kept shapes, and a result from a hidden tab says which tab it is on. Placing it works as usual and the tab stays hidden. {{ui:Recently used}} still lists what you placed from hidden tabs.

The name box for keeping a shape is on the {{ui:My shapes}} tab, so tick that tab again when you want to keep something new. If you hide {{ui:My shapes}} in one window while another window still shows it, keeping a shape there shows the tab for the moment, and your choice stays as it was.

The choice is stored in this browser on this computer, like the {{ui:Recently used}} list. It is not saved in the model, so it does not go to someone you send the file to. In a private window, or when the browser's store is full, it may last only until you close or reload the page.

## Change the sizes

Under the pictures are the sizes of the chosen shape (width, height, radius, number of sides or points, wall thickness and so on). Type a new value and press {{key:Enter}}. It applies to the shape you have just placed, as long as you have not done anything newer, and to the shapes you place next. Lengths are typed in the unit the model shows, with units if you like (`250 mm`); a share such as a wall thickness is typed as a percentage (`20 %`). A value outside what the shape can have is brought back inside its limits, and one that is not a number is refused and the old one kept.

Once you choose another tool, or click on something else and do more work, the sizes stop changing that shape: use {{ui:Undo}}, or change it with the other tools.

## Trapezohedron

{{ui:Trapezohedron}}, under {{ui:Basic solids}}, is the shape of many-sided dice: two points joined by flat kite faces. {{ui:Sides}} goes from 3 to 24 and gives twice that many faces, so 5 (where it starts) makes a ten-faced die. With 3 it is a block of six rhombs. {{ui:Width}}, {{ui:Depth}} and {{ui:Height}} are the outside sizes; with width and depth equal, all the faces are the same.

Type the sizes under the pictures, or drag the handles of the placed shape to change its width, depth and height. {{ui:Search shapes}} finds it by its name, not by "die" or "dice".

It stands on a point. To print it resting on a face, turn it with {{ui:Rotate}}. It comes without numbers; add them with {{ui:3D Text}}. Like every shelf shape it is a mesh object: to use it with the [solid tools](topic:solids), for example to cut it out of a block, first press {{ui:Convert to geometry}} in {{ui:Entity info}}.

## Head form

{{ui:Head form}}, under {{ui:Basic solids}}, is a smooth head without a face on a short neck, for helmets, masks, wig stands and display heads. It is a simple form, not a scan of a head. It comes in at adult size, facing the front view. The panel shows lengths in the model's unit, so in a model set to meters 155 mm reads 0.155 m.

| Size | What it does | Starts at |
|---|---|---|
| {{ui:Width}} | Ear to ear | 155 mm |
| {{ui:Depth}} | Front to back | 195 mm |
| {{ui:Height}} | Chin to the top of the head | 230 mm |
| {{ui:Brow below top}} | How far below the top the widest ring sits, as a share of the height (20 to 60 %) | 38 % |
| {{ui:Jaw width}} | The width at the chin, as a share of the width (30 to 100 %) | 60 % |
| {{ui:Neck length}} | Below the chin; 0 leaves the neck off | 60 mm |
| {{ui:Neck width}} | As a share of the width (30 to 95 %) | 70 % |
| {{ui:Flat top}} | The share of the height cut flat off the top (0 to 30 %), for printing the head upside down. The cut always stays above the brow | 0 % |

The whole form is the neck plus the height tall, less the flat cut. The line under the sizes gives the distance round the head at the brow.

To fit it to a real head, measure with a soft tape and calipers, or a ruler held between two books:

1. {{ui:Width}}: the widest distance from side to side above the ears.
2. {{ui:Depth}}: from the middle of the forehead to the back of the head.
3. {{ui:Height}}: from under the chin to the top of the head.
4. Measure round the head just above the eyebrows. Type the sizes, then adjust width and depth until the line under them matches your tape.

To make a helmet:

1. Place the head form. Type width, depth and height a little larger than the head, to leave room for padding.
2. Hollow it: select it, and under {{ui:Modifiers}} in {{ui:Entity info}} add {{ui:Solidify}}. Type the wall thickness, for example `4 mm` (it starts at 50 mm), and press {{ui:Apply}}. The wall goes inward, so the outside keeps your sizes. See [Modifiers on a mesh](topic:modifiers).
3. Press {{ui:Convert to geometry}} in {{ui:Entity info}}. The head becomes a group the [solid tools](topic:solids) can use.
4. Draw a box where the face or neck opening goes, make it a group, and take it away from the head with {{ui:Subtract}} (first pick the box, then the head).

For a mannequin or wig stand, leave it solid. Drag the squares on a selected head to change its width, depth and height.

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

## Brick arch

{{ui:Brick arch}}, under {{ui:Building pieces}}, is an arch of bricks standing on edge over an opening, in one to three rings, with a key brick at the top of each ring. It comes in as one closed solid.

1. Choose {{ui:Shapes}}, then {{ui:Building pieces}}, then {{ui:Brick arch}}.
2. Click the ground, or drag the picture into the view, or press {{ui:Insert in the middle of the view}}.
3. Type new sizes under the pictures and press {{key:Enter}}. The line under the sizes says how many bricks each ring has and how many there are in all.

| Size | What it does | Starts at |
|---|---|---|
| {{ui:Span (clear width)}} | The width of the opening | 1 m |
| {{ui:Rise}} | The height of the curve as a share of half the span: 100 % is a half circle, less is a flatter segmental arch with one radius | 100 % |
| {{ui:Rings of bricks}} | 1, 2 or 3 arches, one over the other | 2 |
| {{ui:Brick length}} | The height of one ring | 215 mm |
| {{ui:Brick thickness}} | The thickness of a brick along the arc | 65 mm |
| {{ui:Depth}} | Through the wall | 102.5 mm |
| {{ui:Joint width}} | The mortar joint | 10 mm |
| {{ui:Joint setback}} | How far the joints are set back from both faces (at most a third of the depth) | 4 mm |
| {{ui:Straight legs}} | The height of straight brick courses under the curve, as wide as the rings; their bricks are not counted in the line under the sizes. With 0 the arch sits on the ground at the points where it starts to curve | 0 |
| {{ui:Piece}} | {{ui:Arch}}, or {{ui:Opening}} (see below) | {{ui:Arch}} |

Each ring has an odd number of bricks, so one brick, the key brick, sits exactly at the top. The number is the odd one closest to what the brick thickness and the joint give. The joints are wedge joints, as in cut and rubbed brickwork: every side of a brick points to the center of the arc, and the joint has its stated width at the underside of its ring. The underside, the top and the two ends of the arch are smooth. A line with a warning triangle appears when a ring's bricks come out much thinner or thicker than the brick thickness; the arch is still built. A ring has at most 199 bricks.

To cut the opening in a wall, keep the same sizes, set {{ui:Piece}} to {{ui:Opening}} and place it on the ground where the arch is to stand: it is the space under the arch, down to the ground, and it stands 1 mm out of each face of a wall as deep as {{ui:Depth}}. Then choose {{ui:Solids}}, then {{ui:Subtract}}, click the opening and then the wall. Placed at the same point as the arch, the hole lines up with the arch's underside. If your wall is not 102.5 mm thick, type its thickness as {{ui:Depth}} first.

The sizes are those of real brickwork. For a scale model, type the sizes at model scale, or build it full size and use {{ui:Scale}}.

## Brick capping

{{ui:Brick capping}}, under {{ui:Building pieces}}, finishes the top of a wall: courses of bricks laid along the wall, and on top of them a course of bricks standing on edge across it. Both ends are flat, at exactly the length you type, and the bricks that reach past an end are cut. It comes in as one closed solid, centered on the point you place it on, so on top of a wall of the same length and thickness it sits flush on all four sides.

1. Choose {{ui:Shapes}}, then {{ui:Building pieces}}, then {{ui:Brick capping}}.
2. Click the top of a wall or the ground, or drag the picture into the view, or press {{ui:Insert in the middle of the view}}.
3. Type new sizes under the pictures and press {{key:Enter}}. The line under the sizes says how many bricks each course has along one face, how many stand on edge, the height, and how many are cut.

| Size | What it does | Starts at |
|---|---|---|
| {{ui:Length}} | Along the wall | 2 m |
| {{ui:Wall thickness}} | The width of the capping | 215 mm |
| {{ui:Brick length}}, {{ui:Brick width}}, {{ui:Brick height}} | The size of one brick | 215, 102.5 and 65 mm |
| {{ui:Joint width}} | The mortar joint | 10 mm |
| {{ui:Joint setback}} | How far the joints are set back from the two long faces and the top | 4 mm |
| {{ui:Lengthwise courses}} | 0 to 6 courses under the top one | 2 |
| {{ui:Bricks on edge on top}} | The top course; with no lengthwise courses it is always there | Yes |
| {{ui:Course shift}} | How far each course is moved against the one below, as a share of a brick and its joint; 50 % is half a brick | 50 % |

The sizes are those of real brickwork, so for a scale model type them at model scale, or build it full size and use {{ui:Scale}}. A wall wider than one brick takes several rows side by side, and the last row is cut to fit; a wall thicker than a brick is long gets a second, part brick across the top course. The length can be 5 cm to 100 m and the wall thickness 2 cm to 2 m. The capping is straight, as wide as the wall, with no overhang and no corners. Drag the squares on a selected capping to change its length and wall thickness. To keep the model quick, a capping has at most 1500 bricks on edge and about 4000 in its lengthwise courses; a longer one is built to that length, and the line under the sizes says so.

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
