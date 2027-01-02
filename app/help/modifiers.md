---
title: Modifiers on a mesh, a group or a component
summary: Scale, mirror, array, smooth, bevel, cut and bend a mesh without changing it, and repeat or scale a group or component with the same stack; make it permanent when you are ready.
section: tasks
order: 60
keywords: triangle count, triangles, thin walls, modifier, modifiers, stack, group, component, scale, bake, edit source, non-destructive, mirror, array, radial array, subdivision, subdivision surface, smooth, bevel, solidify, thickness, boolean, cut, displace, noise, weld, decimate, simplify, lattice, cage, curve deform, bend, shrinkwrap, deform, twist, taper, stretch, pattern, wireframe, struts, perforated, lampshade, balls, dual, relief, knurl, knurling, grip, honeycomb, bumps, cells, bricks, wood grain, grain, board, own part, color, grooves, picture, height map, emboss, texture as shape, roof tiles, roof, shingles, model house, down the slope, apply, mask, part of the surface, limit, region, band, texture area, only inside
---

A component an add-on [builds from values](topic:addon-api#component-kinds) takes modifiers too and can still be changed by its values.

A **modifier** changes what a mesh shows without changing the mesh itself. Mirror one half of a part and model only that half; round a box with a subdivision surface and keep editing the box. Modifiers sit in a **stack** and work in order, top to bottom. What you see, export, print and render is the mesh with every modifier that is on.

## Add a modifier

1. Select a mesh. In the Model workspace its **Modifiers** section is in {{ui:Entity info}}; in the Mesh workspace it is in the panel on the right.
2. Pick one from {{ui:Add a modifier…}}. It goes to the bottom of the stack.
3. Change its settings below its name. Lengths take the same values as the Value box, so `600mm`, `2'6"` and `(6m)/4` all work.

Every change is one undo step: {{key:Mod+Z}} takes it back.

## The buttons on each modifier

- The checkbox turns it on or off.
- The screen button shows or hides it in the view (it stays in the stack).
- The camera button shows or hides it in rendered pictures and videos, so a modifier can be for renders only (or for the view only).
- The arrows move it up or down the stack. Order matters: mirror then subdivide gives a smooth seam, subdivide then mirror does not.
- {{ui:Apply}} makes the shape part of the mesh: the modifiers above it and this one are done to the mesh itself and leave the stack. It is one undo step.
- The cross removes it.

## The modifiers

| Modifier | What it does |
| --- | --- |
| Scale | Scales about the object's origin, a factor for red, green and blue. On a group or component too. |
| Mirror | Adds a mirrored copy across red, green or blue through the mesh's origin, and joins the halves where they meet: two sides that lie on each other go. A group or component takes it too, without joining. |
| Array | Copies in a line (a step of its own size times the numbers you give, plus a fixed step), round an axis, or along a curve in the model. {{ui:Join where copies meet}} makes one mesh of copies that touch: two sides that lie on each other go. A group or component takes the line, without joining. |
| Subdivision surface | Smooths the mesh by Catmull-Clark subdivision. Sharp edges stay creased. Renders can use more levels than the view. |
| Bevel | Rounds every edge sharper than the angle you give. |
| Solidify | Gives a surface a thickness and closes the rim. A thickness below zero goes the other way. |
| Boolean | Cuts away, joins or keeps the overlap with another object in the model. Both need to be closed solids. Faces keep their paint; cut faces take the other object's. |
| Displace | Moves the surface in or out by smooth noise. The same seed gives the same bumps every time. |
| Weld | Joins vertices closer than a distance. Two solids in the mesh that touch become one: the two sides that lie on each other go. A part thinner than the distance is pressed flat, so type a smaller distance for thin parts. |
| Decimate | Keeps a share of the triangles, or a number of them, removing the ones that change the shape least (see below). To reduce a file as it is imported, see [Reduce a heavy file as it comes in](topic:import-heavy-files). |
| Smooth | Relaxes the vertices toward their neighbors. |
| Lattice | Bends the mesh with a cage: move the cage's points and the mesh follows. |
| Curve deform | Bends the mesh along a curve in the model, along red, green or blue. |
| Shrinkwrap | Moves every vertex onto the nearest point of another object. |
| Deform | Twists, bends, tapers or stretches the mesh along red, green or blue by an angle or a factor you type. See below. |
| Relief | Raises a pattern or a picture from the surface, or sinks it in, as real shape. See below. |
| Pattern | Turns the surface into struts, a perforated or honeycomb skin, or balls at its points. See below. |

## Decimate to a triangle count

Set {{ui:Keep by}} to {{ui:Triangle count}} and type the number in {{ui:Triangles}}, for example `2000`. The line below the setting says how many triangles came out. {{ui:Share}} keeps a fraction instead (`0.5` is half).

With a triangle count, walls are kept apart: no step is taken that would open a hole or make two walls cross or touch, so a box or tube with thin walls stays closed with two separate faces to each wall. Where that rules out going any lower, the reduction stops and says the number it reached. It takes longer than a share; a big mesh is worked out in the background and shows {{ui:Reducing…}} meanwhile.

On curved walls much thinner than the triangles are wide, the inner and outer faces can move farther apart than they were: check the wall thickness before printing or machining such a part. A share does not check walls: on thin curved walls a very low share can let them cross.

## Deform: twist, bend, taper, stretch

Pick {{ui:Deform (twist, bend, taper, stretch)}}, then a **Kind** and an **Axis**, and type the angle or factor. The mesh keeps its own shape until you press {{ui:Apply}}.

- **Twist** turns each slice about the axis by a share of the angle, from nothing at the start to the whole angle at the end. 90 on blue turns the top a quarter against the bottom; the height does not change.
- **Bend** curls the axis into a circular arc of the angle you type, towards the first of the other two axes (for blue that is red, for red green, for green blue), and keeps the length along the middle. 180 on a long bar turns the ends to face each other.
- **Taper** scales the cross-section from 1 at the start to the **Factor** at the end: 0.5 makes the end half as wide and deep, 1 changes nothing.
- **Stretch** makes the axis longer by the factor and thinner across so the volume stays the same: 0.5 makes it 1.5 times as tall, 0 changes nothing.
- **Starts at** and **Ends at** (0 to 1 along the axis) limit where it works. The part before is left as it is; the part after is carried along without further change.
- **Leave … alone** keeps one of the other two axes at its old value.

Twist, taper and stretch work about the object's own axis through its origin, like Scale. The angle goes from −3600 to 3600 degrees. A mesh with no length along the axis shows as it is, with a note. Deform is not offered on a group or a component (those take Scale, Mirror and Array only).

Not yet tried: animating the settings, very dense meshes, touch. A copy of ModelCraft from before this modifier leaves a Deform out of a file it opens.

## Relief: a pattern as real shape

A **Relief** moves the points of the surface, so the pattern is part of the shape: it is in the export, the print check and the print, not just painted on. A grip gets knurling, the back of a stand a honeycomb, a plaque a raised picture. Relief is in the lab build.

1. Select a mesh (turn a group or component into one first with {{ui:Convert to mesh}}) and pick {{ui:Relief (pattern or picture)}} from {{ui:Add a modifier…}}.
2. Pick the **Pattern**: Grooves, Knurling (diamonds), Honeycomb, Bumps, Cells, Bricks, Wood grain, Roof tiles, Picture or From the material.
3. Type the **Pattern size** (one repeat: one diamond, one hexagon across, one brick long, one copy of the picture wide) and the **Depth**. A positive depth stands out; a negative one such as `-0.3mm` goes in.
4. If it says the mesh is too coarse, press {{ui:Add Subdivision above}}. A relief can only move points that are there.

**Try it: a knurled knob.** In a millimeter model, draw a circle of radius `20mm` ({{key:C}}) and push/pull it up `20mm` ({{key:P}}). Triple-click it, press {{key:Shift+G}}, then click {{ui:Convert to mesh}} in {{ui:Entity info}}. Add the Relief, leave the pattern on Knurling, type a size of `2mm` and a depth of `0.5mm`, and press {{ui:Add Subdivision above}}. The result is a closed mesh of about 74,000 triangles with diamonds all over it, the top and bottom too: with no mask a Relief works on the whole surface.

- **Sharpness** goes from soft slopes (0) to steep sides with flat tops (1). Roof tiles have no Sharpness setting.
- **Angle** turns the pattern. **Seed** picks another arrangement of Cells, or another board of Wood grain; the same seed gives the same cells or grain every time. **Wood grain** is long, slightly wavy lines with one or two knots, running along the length of the pattern; the lines do not repeat inside one size, and **Angle** turns them.
- **Lay** {{ui:From three sides}} measures the pattern along red, green and blue from the corner of the mesh and blends where the surface turns. It needs no preparation; round a cylinder the pattern changes over in four narrow bands. {{ui:Along the UVs}} follows the mesh's UVs (see [UV unwrapping](topic:uv)): stretched UVs stretch the pattern. {{ui:Evenly on a ball}} lays the pattern on the directions from the middle of the mesh, so it is the same size from pole to pole with no star of slivers at the top: use it for a ball knob or a dome. It takes the mean radius of the mesh as the ball, so the size means millimeters on that ball; it nudges the size so that a whole number of repeats fits across each side, and says so under the settings when the change is over 5 percent. On a shape that is far from round (a long bar) it says that From three sides fits better. A file saved with this lay and opened in a ModelCraft from before it shows the pattern From three sides. {{ui:Down the slope}} runs the pattern downhill on every sloped face, on both sides of a ridge: lengths are measured along the slope, so they do not stretch when the pitch is steeper, and upright walls run straight down. A face that is level (within 5 degrees) is measured from above, turned by **Angle**.
- **Picture** takes a PNG or JPEG: light is high, dark is low, color is read as lightness. The picture is kept in the file. Its shape is kept, so a size of 100 mm gives a copy 100 mm wide, starting at the lower left corner of each side.
- The small square shows the pattern (light stands out, dark goes in). Under it is the number of triangles of the result.
- Several Reliefs in one stack add up; turn one off to take only its pattern away.

{{ui:Add Subdivision above}} adds a Subdivision surface with {{ui:Keep the shape (no rounding)}} ticked, which cuts the faces finer without rounding the box or cylinder. Fine meshes are big: a knurl of 2 mm on a small part is tens or hundreds of thousands of triangles. A deep sunk pattern on a thin wall can cut through it; run [Check and download](topic:print-3d) before printing.

**From the material.** The grain of a wood or the joints of a brick wall that you see painted on the object become real shape, in the export and in the print. The heights come from the material itself: what is light in its height picture stands out, so brick and tile joints are sunk and the grain stands up.

1. Paint the object, or single faces, with a material that has a height picture: woods, bricks, tiles, stone, roofing and the other patterned ones, or your own material with its displacement connected.
2. Select the mesh (turn a group or component into one first with {{ui:Convert to mesh}}) and press {{ui:Relief from the material}} under the modifiers, or pick it from the right-click menu. That adds the Relief and, when the mesh is too coarse, a Subdivision that keeps the shape, in one go. (Picking {{ui:From the material}} in the pattern list of a Relief you already have does the same job without the Subdivision.)
3. Set the **Depth**. A negative depth turns it over: joints stand out.

- The relief lies exactly where the material is drawn, so there is no pattern size, angle or lay to set. To make the grain or the bricks smaller or bigger, change {{ui:Material scale}} in {{ui:Entity info}}. The library's materials are the size of a building (one tile of oak boards is about 2.4 × 0.84 m), so on a small object turn Material scale down: at 10% the boards of oak are 14 mm wide.
- **Each face takes its own material**: a face you painted takes that one, the others take the object's. A face with a plain color, a picture, or a material with no height picture (most metals and smooth finishes, or one with only a normal map) stays flat. When nothing has a height, the panel says so.
- Change the paint, the material or Material scale and the relief follows.
- When copies of one mesh are painted differently, the mesh can have only one shape: it follows the material the object had when you added the Relief. The panel names it; {{ui:Refresh}} takes the material of the object you have selected. Faces you painted keep their own.
- While the Relief is on, a render does not push the surface out a second time for a material that has a displacement.
- Limits: a joint narrower than the edges of the mesh comes out uneven (about 0.8 mm edges on a 100 mm object), and at most about 300,000 triangles are made in one go. A file with this pattern opened in an older ModelCraft shows Knurling instead.

**Roof tiles.** For the roof of a model house: S-shaped tiles, a wide shallow pan and then a narrower raised roll, in courses that step down onto each other. The courses are not shifted sideways, so the rolls run in straight lines from ridge to eave.

- The **Pattern size** is the width of one tile; a course is 1.4 times as long. The **Depth** is the height of the roll with its lap; the lap step is a third of the roll's height.
- Choosing Roof tiles switches {{ui:Lay}} from {{ui:From three sides}} to {{ui:Down the slope}}, because from three sides the courses would climb one side of a roof. You can set it back.
- With Down the slope, courses are counted from the lowest point of the mesh measured down each slope, so the lowest course is a whole tile with its lap edge on the eave. So the eave must be the lowest thing on that side: a wall joined into the same mesh moves the courses. The tiles are centred across the roof, so both side edges cut the same part of a tile.
- Leave **Angle** at 0: turning tilts the courses.
- The relief covers the whole surface, the underside and the ends too. To shape the top of the roof only, use {{ui:Only inside}} (below).
- For a print: nothing overhangs. The lap is a step, as wide as one edge of the mesh, so press {{ui:Add Subdivision above}} when it says the mesh is too coarse. Large roofs with small tiles may need the button twice and give many triangles.

**The pattern as a part of its own.** Tick {{ui:Pattern as its own part}} and pick a {{ui:Part color}}: the body's points do not move, and the raised pattern, wherever it stands above a small threshold, becomes a closed shape of its own sitting on the body, so a print can take the pattern in a second color or material. While the Relief is live the part is shown in the same mesh, in its color. {{ui:Apply}} then makes two ordinary meshes: the body unchanged and the part, in its color and moved to the side, with one undo step to bring the modifier back; Save as 3MF writes both. The tick is grey when the depth is negative: a pattern sunk in has nothing standing up to make a part of.

**On part of the surface only.** Make a second object that reaches over the part you want shaped, for example a box round the upper half of the knob. In the Relief, choose it under {{ui:Only inside}}: the pattern is raised only where the surface is inside that shape.

- {{ui:Side}}: {{ui:Inside}} shapes what is inside the mask, {{ui:Outside}} everything else.
- {{ui:Fade distance}} is a length. With 0 the pattern stops at once; with `3mm` it grows from nothing at the surface of the mask to the full depth 3 mm away from it.
- The mask must be closed. A group or component counts as all its closed meshes together: inside any of them is inside. A mask that is not closed is not used, and a line under the settings says so.
- Move or change the mask and the pattern follows. Delete it and the pattern covers the whole surface again; {{ui:Undo}} brings both back.
- The mask is an ordinary object: it is not hidden for you. Hide it, or leave it out of what you print.
- The edge of the patterned area follows the points of the mesh, so a coarse mesh gives a ragged edge. A finer {{ui:Add Subdivision above}} (more levels) cures it.

**Your own starting pattern.** Set up a Relief the way you usually want it and press {{ui:Save as default}}. Every Relief you add by hand from then on, in this model or any other, starts with those settings: the pattern, its size, depth, sharpness, angle, lay and seed, and the part settings. The picture and the {{ui:Only inside}} object (with its side and fade distance) are not kept, because they belong to one model; a default saved on {{ui:Picture}} starts with no picture chosen. {{ui:Reset defaults}} goes back to Knurling, 5 mm, 0.5 mm; it is grey while nothing is saved. Neither button changes the model. The default is kept in this browser, not in the model file, so another browser or computer has its own, and clearing the browser's data removes it. Scripts, recipes and AI assistants always start from the standard settings, so they give the same result on every computer.

Not yet there: picking faces or painting the area for a relief, a picture as the mask, or a relief on push/pull geometry without converting it to a mesh. Not yet tried: meshes above a million triangles, or a saved default in the desktop app or by touch.

## Pattern: struts, holes and balls

A **Pattern** opens the surface of a mesh or turns it into struts, so a lampshade, a vase sleeve or a light bracket can be printed light and airy. It is in the lab build.

1. Select a mesh and pick {{ui:Pattern (struts, holes, balls)}} from {{ui:Add a modifier…}}.
2. Pick the **Kind**:
   - **Wireframe**: a strut of the **Thickness** you type on every edge, round or square, with a joint (a small ball, or a cube for square struts) at every point so the struts meet cleanly. **Detail** sets the sides of a round strut. {{ui:Only the outline edges}} leaves out the edges between faces that lie flat together (the diagonals of a triangulated side), so a cube gets its twelve struts.
   - **Perforated skin**: every face gets a round hole of the **Hole size** you type, kept inside a **Wall** left at each edge, and the skin gets the **Thickness** inward, along the normals as Solidify does. The inside shows through the holes.
   - **Honeycomb**: the same, with the hole the shape of the face drawn in by half the wall. Tick {{ui:Use the dual of the mesh}} first to turn a triangle mesh into mostly six-sided cells (an icosphere gives twelve five-sided ones among them).
   - **Balls at the points**: a ball of the **Ball size** at every point; tick {{ui:With struts}} to add the wireframe between them.
3. {{ui:Count as flat under (degrees)}} is how much two neighboring faces may bend and still be treated as one flat face. A gently curved surface is not merged into one piece.

Under the settings it says how many triangles the result will have **before** it runs. Over 400,000 it waits and asks: press {{ui:Run anyway}} or {{ui:Cancel}} (which switches the modifier off). While a big one is being worked out, the button {{ui:Working… Cancel}} stops it the same way.

After it runs, it says **Closed** or how many open edges there are; open edges come from open borders in the mesh you started with. Faces too small or thin for a hole are left whole and counted. {{ui:Join into one shape}} (on by default) joins the struts into one closed shape with the mesh boolean; with too many pieces (over 3,000), or if the joining fails, the struts stay as overlapping closed pieces and it says so: most slicers print that fine. {{ui:Apply}} makes it permanent like any modifier.

Not yet tried: meshes with open borders, faces of very uneven size (a hole is sized for each face's own room, not one size across all of them). Not built: the same in PartCraft. A copy of ModelCraft from before this modifier shows it as unknown in a file it opens.

## On a group or a component

A group or component can keep a recipe too, so a lamp's shade can be a **Scale** and an **Array** of one shade, and changing a number changes the lamp.

1. Select a group or component. In {{ui:Entity info}} its **Modifiers** section lists the stack (empty at first).
2. Pick {{ui:Scale}} or {{ui:Array}} from {{ui:Add a modifier…}}. The group becomes a component that is **the original, placed by the stack**. The original is kept: edit it and every copy follows at once.
3. Scale takes a factor for red, green and blue (`1, 1, 2` doubles the height). Array takes the number of copies and, {{ui:In a line}}, a step as a share of the result's size so far and an extra step in lengths, or turns the copies {{ui:Around an axis}} (below).

The stack runs top to bottom on the original's own axes about its origin, so order matters: an Array of three copies 3 m apart, then Scale 2 on red, puts the copies 6 m apart; Scale first and then the Array keeps them 3 m apart. The checkbox, the arrows and the cross work as on a mesh; the view and camera buttons and Apply on one modifier do not, because a stack on a group is one thing.

- {{ui:Edit source}} opens the original in place. Changes show in every copy; closing it returns to where you were.
- {{ui:Bake modifiers}} makes the result plain edges and faces and takes the stack away, in one undo step. Copies that overlap stay as separate geometry: Bake is not a union.
- Copies of the component share the recipe; {{ui:Make unique}} separates it (the original stays shared).
- The stack is saved in the file, carried by copy and paste and by undo, and Purge unused keeps the original. A program that does not know modifiers still shows the copies.
- Until Bake, the result cannot be entered, exploded, resized or stretched: it would be rebuilt on the next change. Each says so.
- The limits are 32 modifiers and 1,000 copies. A component made to stretch (Stretch) and a stack cannot share a definition yet.

### In one step: Mirror, Array, Array around an axis and Cut as a recipe

Select what you drew (loose faces and edges, a group, a component or several things), right-click, choose {{ui:Recipe}} and pick one of four commands. Each makes the result **in one step**, as one component that is kept by its recipe, and opens its settings under {{ui:Modifiers}} in {{ui:Entity info}}. The same commands are in {{ui:Edit}} › {{ui:More}} and in the command search ({{key:Ctrl+K}}).

- {{ui:Mirror as a recipe}}: the other half appears across the green-blue plane through the original's origin, and {{ui:Across X (red)}} is ticked. Draw half a bracket, select it and mirror it; edit the source and both halves follow.
- {{ui:Array as a recipe}}: three copies in a line, one size of the result apart. Change {{ui:Copies}} or the step in Entity info.
- {{ui:Array around an axis as a recipe}}: six copies in a ring about the blue axis through the original's origin. {{ui:Pick}} moves the center.
- {{ui:Cut as a recipe}}: a Boolean that cuts the original with a second solid. It asks for the cutter in {{ui:Object}} under Modifiers; both must be closed solids, and the solid tools load the first time (nothing is made if they cannot).

If the selection is not one group or component, it is first made into a group (as {{key:G}} does), **in the same undo step**: one Undo gives back the loose faces, with no group left behind. A group's origin is the lowest corner of what was grouped, so the mirror plane and the ring's center start there. A component that already has a stack takes the new item **under** the ones it has. A component made to stretch is refused, with the words the Modifiers section uses.

{{ui:Back to the original}} (in the same menus, when a recipe is selected) takes the recipe away in one undo step and puts the original back as an ordinary group where the result's origin is. It differs from {{ui:Bake modifiers}}, which keeps the result as plain geometry and loses the original. Another placement of the same component keeps its recipe (as with {{ui:Make unique}}), and the status line says how many do.

**Try it.** Draw half a bracket as loose faces away from the origin, select it, right-click, {{ui:Recipe}} › {{ui:Mirror as a recipe}}. Open the source with {{ui:Edit source}}, push a face, close it: both halves change. Then {{ui:Back to the original}}.

### Copies around an axis

Set {{ui:Arrange}} to {{ui:Around an axis}} for bolt holes on a circle, chairs round a table or the spokes of a wheel. The copies stay live: change a number at any time.

- {{ui:Copies}} counts the original too.
- {{ui:Angle (degrees)}} with {{ui:Fill the angle}} on is the whole angle the copies share: 360 spaces them evenly round a circle, 180 puts the first and last at the two ends of a half circle. With it off, the angle is the step from one copy to the next.
- {{ui:Axis}} is the original's own red, green or blue.
- {{ui:Center}} is the point the axis passes through, measured from the original's own origin (a group's origin is the lowest corner of what you grouped). {{ui:Pick}} takes it from one click in the model; {{key:Esc}} cancels.

Two arrays in one stack multiply: a row and then a turn gives a ring of rows. {{ui:Entity info}} says what each array makes; click that line to go to its settings.

**Try it.** Draw a small box away from the origin, make it a group ({{key:G}}), add {{ui:Array}}, set {{ui:Arrange}} to {{ui:Around an axis}} and {{ui:Copies}} to 8, press {{ui:Pick}} and click the origin: eight boxes in a ring. Change Copies to 12.

A file with an array around an axis, opened in an earlier release, shows all the copies, but the group no longer has its modifiers there.

### Mirror on a group or a component

Pick {{ui:Mirror}} from {{ui:Add a modifier…}} and tick {{ui:Across X (red)}}, {{ui:Across Y (green)}} or {{ui:Across Z (blue)}}. The mirror image of the original is added across the plane through the original's own origin (a group's origin is the lowest corner of what you grouped) that is square to that axis. The original stays, so edit it and the mirrored half follows. Two axes make four copies, three make eight. The copies are placed, not joined: halves that touch stay two pieces with a shared face. Order matters as for any item: Mirror before Scale mirrors the original, Scale then Mirror mirrors the scaled one (the origin stays put either way).

**Try it.** Draw a box away from the origin, make it a group ({{key:G}}), add {{ui:Mirror}} and tick {{ui:Across X (red)}}: the box appears again on the other side of the green-blue plane through the group's origin, touching the first along that plane.

### Boolean on a group or a component

Pick {{ui:Boolean}} from {{ui:Add a modifier…}}, choose {{ui:Operation}} ({{ui:Difference}} cuts the cutter away, {{ui:Union}} joins, {{ui:Intersect}} keeps the overlap) and pick the cutter in {{ui:Object}}: another group or component in the model. Both must be **closed solids** (every edge joins exactly two faces); if one is not, a message names it and nothing changes. The cutter stays in the model and is drawn as an **outline** while it cuts. Move it, resize it or edit the original and the result follows, in the same undo step. Turn the Boolean off and the original is back; turn it on and the cut is back.

The stack then holds the **computed result** as ordinary faces, saved with the file (so it opens at once, and an earlier release shows it as a plain group). Items above Boolean make the body that is cut (a Scale first, or an Array of copies); items below repeat the result and join the copies. {{ui:Edit source}} pauses the cut and shows the original; leave it and the cut is worked out again on what you changed. {{ui:Bake modifiers}} keeps the result as plain geometry and drops the stack.

**Try it.** Make two overlapping boxes into components, select the first, add {{ui:Boolean}}, set {{ui:Object}} to the second: the first is cut by the second, which turns into an outline. Move the second and watch the notch follow.

Limits: the cutter's first placement is the one that cuts; faces keep their paint and cut faces take the cutter's; a cutter that is itself the result of a stack works one level at a time; very heavy solids take a moment, and the solid tools load the first time you use them.

## Subdivision surface

Subdivision smooths a mesh by Catmull-Clark: every face becomes four-sided faces, and each level makes four times as many. A box with two or three levels already reads as a rounded shape, and you keep editing the box.

- **Levels in the view** sets how smooth it is.
- **Levels in renders** sets how smooth rendered pictures and videos are; renders can use more levels than the view.
- **Renders on the true smooth surface** puts a rendered mesh's points on the limit surface the levels tend to, so even two levels render as smooth as many.
- **Keep the shape (no rounding)** only cuts the faces finer: nothing moves. Use it under a [Relief](topic:modifiers#relief-a-pattern-as-real-shape) or a [Deform](topic:modifiers#deform-twist-bend-taper-stretch).
- **Creases** keep edges sharp: in the Mesh workspace select edges and use {{ui:Crease}} (1 stays sharp, 0.5 rounds a little, 0 is smooth). See [Edit a mesh](topic:mesh-edit).
- **Lower the view level on a big mesh:** when the levels you ask for would give more faces than this computer's view handles well, the view shows a lower level and says which. {{ui:Apply}} always uses every level. How many faces is set by your machine's class in {{ui:Settings}} › Rendering › Your machine.
- Open borders keep their corners and stay on their edges' line.

## Bend with a lattice cage

1. Add a {{ui:Lattice}} modifier and press {{ui:Add a lattice cage round the mesh}}. A cage of 3 × 3 × 3 points appears round the mesh, drawn as wires.
2. Open the cage in the Mesh workspace (double-click it) and move its points. The mesh follows smoothly.

:::tip
A cage is a mesh like any other: hide it with its tag when you are done.
:::

## Big meshes

Small stacks are worked out at once. A big one is worked out in the background on every core of your computer: the view keeps showing the last result until the new one is ready. Booleans load the solid modeler the first time; the view says so for a moment.

## What modifiers do not do yet

- Weights per vertex (a falloff painted on the mesh) for Displace, Smooth and Shrinkwrap.
- Modifiers other than Scale and the Array (in a line or around an axis) on push/pull geometry (groups and components): turn it into a mesh first ({{ui:Convert to mesh}}). An Array along a curve, Bend and Taper on groups are not there.
