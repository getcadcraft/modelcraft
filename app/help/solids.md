---
title: Solid tools: union, subtract, intersect, trim, split, outer shell, stretch
summary: Join closed groups and components, cut one with another, split them where they overlap, or keep one clean outer skin.
section: tasks
order: 46
keywords: round corner, fillet, chamfer, rounded edge, bevel a solid, solid, solids, solid inspector, not solid, fix solid, hole, stray edge, inside out, union, join, combine, merge, subtract, difference, cut, hole, intersect, intersection, boolean, outer shell, trim, split, mortise, tenon, hollow, cavity, 3D print, overlapping, punch, stamp, cut through, cookie cutter, die, blocks, bricks, cubes, voxel, studs, toy bricks, channel, tunnel, cable, wire, lead, duct, stretch, lengthen, shorten, repeat, longer, shorter
---

The solid tools combine **solids**: groups and components whose faces close a volume, with every edge joining exactly two faces. {{ui:Entity info}} says {{ui:Solid}}: {{ui:Yes}} for one, and shows its volume.

They are in the {{ui:Solids}} menu in the {{ui:Organize}} group.

## When something is not a solid

Select the group or component. When it is not a solid, {{ui:Entity info}} says why, for example "Not a solid: 4 edges border a hole · 1 stray edge":

| Problem | What it means |
|---|---|
| Edges border a hole | A face is missing |
| Edges shared by three faces or more | A face divides the inside, or two shapes touch along an edge |
| Faces inside the shape | A wall left inside the volume |
| Stray edges | Lines that bound no face |
| Faces turned inside out | Their front faces in, against their neighbors |

{{ui:Show problems}} opens it with those edges and faces selected, so you can see them. {{ui:Fix}} mends the simple cases in one undo step: it removes stray edges and faces inside the shape, turns faces the right way out, and closes holes whose rim lies flat. Anything it cannot mend safely (a hole that is not flat, an edge shared by many faces) it leaves for you, and says what is left.

## Union

1. Select two or more solids (click one, {{key:Ctrl}}+click the others).
2. {{ui:Solids}} › {{ui:Union}}.

They become one solid: the **first** one you clicked takes the shape of all of them and the others are used up. Where they overlapped, the faces inside are gone.

Solids join where they overlap or where their faces lie against each other. Those that stand apart, or meet only along a line or at a corner, do not join: they become separate bodies in the one object, and the status line says how many. {{ui:Entity info}} says {{ui:Solid}}: {{ui:Yes}} for it all the same, because every body in it is closed. {{ui:Undo}} gives you the solids back.

Round sides stay smooth after Union, Subtract and Intersect: triangles that were one curved surface in the solids you started with (neighbours less than 25° apart) stay soft-edged and shade smooth, and the seam where two different surfaces meet stays a sharp line. A flat side is still one face. Meshes of more than 200,000 triangles have not been tried.

## Subtract

1. {{ui:Solids}} › {{ui:Subtract}}.
2. Click the solid to **take away** (the cutter).
3. Click the solid to **cut**.

What is left of the second solid stays; the cutter is used up. For example, to make a hole through a block, draw a post through it, make the post a group, then subtract the post from the block.

To cut with several solids at once, select all the cutters first, choose {{ui:Subtract}}, then click the solid to cut. A cutter that does not touch it is left where it is, and the status line says how many were. A group or component of solids counts as one cutter: all of them cut.

A cut that goes right through can leave separate bodies in the one object. The status line says how many, after Intersect, Trim and Split too.

## Punch

Select two or more solids: the **first** one you click is the punch, the others are cut. Then {{ui:Solids}} › {{ui:Punch…}}.

The punch's **shadow** is the outline you see when you look at it straight along one axis. A ring has a ring-shaped shadow, so it cuts a ring and leaves the middle plug as a loose piece in the same group. Choose the {{ui:Direction}} (along X, Y or Z), and the shadow is cut through each of the other solids from end to end, wherever the punch stands in front of it: above, below, beside or half inside.

- {{ui:Gap}} grows the outline all round (round corners), for a hole that is a little bigger than the punch.
- {{ui:Keep the punch}} (on) leaves the punch where it is, so you can move it and punch again. Off, it is removed.
- Faces keep their paint. The walls of a hole take the punch's color when the punch is one color all over.
- The window says how many solids are cut and how much volume is taken away, and names the solids the outline misses. Those stay as they are.
- Each cut solid keeps its group, name, color, tag and place. The whole punch is one undo step.

It differs from Subtract in one sentence: Subtract takes away only the overlap and uses up the cutter, Punch cuts the outline all the way through and keeps the punch.

The holes do not remember the punch: move it later and the old holes stay. Punch again for a new one. The selection keeps the order you clicked in, so click the punch first.

## Channel

A round tunnel through a solid for a cable or a lead, from one point of its surface to another, found for you.

1. With the {{ui:Line}} tool, draw a line from where the channel goes in to where it comes out, with both ends on the solid. It may run straight through the air or the solid: only its two end points count. A chain of several edges works too.
2. Select the solid and the line, then {{ui:Solids}} › {{ui:Channel…}} (or search for channel, tunnel, cable, wire, lead or duct).
3. Type the {{ui:Diameter}}, the {{ui:Wall}} (the least material left outside the channel) and the {{ui:Smallest bend}} (a radius). They start at 6 mm, 2 mm and 15 mm.
4. Press {{ui:Work out}}, read the figures, then press {{ui:OK}}. {{ui:OK}} stays off until the way has been worked out for the numbers shown.

How the way is found: the solid is divided into small cubes and the way is chosen through the cubes that lie deep enough, preferring the deepest, so it keeps to the middle of the material. It is then rounded into bends and checked.

The window shows the length of the channel, its thinnest wall, its tightest bend and the size of the grid. A grid cube is usually about 1/96 of the solid's longest side and never smaller than a quarter of the diameter, so a long solid gets a coarser grid. The way is found on that grid, so the wall can fall short of the one you typed by up to about one grid cell; the figure shown is the one to go by. At each end the channel runs straight in from the surface until it is deep enough; those two short lead-ins are left out of the thinnest wall.

- {{ui:Keep the centre line}} adds the middle line of the channel to the drawing as edges.
- {{ui:Remove the drawn line}} (on) erases the line you drew.
- OK changes the shape of the solid in one undo step. It keeps its name, place and tag. Faces keep their paint, the wall of the channel takes it when every face shows the same one, and a copy of a component becomes its own shape.
- The channel is not remembered as a channel: to change it, Undo and run it again.
- The way and the figures are worked out in 64-bit numbers. The cut itself is made by the solid engine, which works in 32-bit numbers and can provide less mathematical precision; corners are set on a 0.001 mm grid.
- The first end is the point of the line you drew first.

Channel says why it cannot: an end of the line is not on the solid; there is no way with this wall (with the wall that would work); the solid is too thin, or an edge too near, where the channel goes in or comes out; or the bends come out tighter than asked (with the radius reached; a channel that has to turn right back on itself is the usual case). It also refuses a channel that would cut the solid into pieces. It needs exactly one solid and one line.

Not built: several channels that avoid each other, a square or flat section, pockets for connectors at the ends, way points set in between, and the same in PartCraft.

## Build from blocks

Select one or more solids, then {{ui:More}} › {{ui:Build from blocks…}} (or search for blocks, bricks, cubes, voxel, pixel or studs). It remakes the solid as a **copy** made of small pieces, in a new group named like the original with ", blocks" or ", bricks" after it. Choose the {{ui:Kind}}:

- **Blocks**: a stack of equal cubes. {{ui:Size}} is the edge of one cube; it starts at the longest side divided by 40.
- **Bricks**: studded bricks laid in courses, each course turned a quarter turn from the one below, with a list: how many bricks of each size. {{ui:Stud pitch}}, {{ui:Course height}}, {{ui:Stud across}} and {{ui:Stud high}} start at 8 mm, 9.6 mm, 4.8 mm and 1.7 mm; they are starting sizes, change them to suit your bricks. {{ui:Scale}} multiplies all four. Studs stand only where nothing is above a brick.

The window shows the cells along X, Y and Z, how many blocks or bricks, and how many triangles, and works them out again 300 ms after you stop typing. {{ui:Copy the list}} puts the lines on the clipboard; {{ui:Save the list as CSV}} saves a file with the columns width, length and count.

- A cell is filled when its **middle** is inside the solid. A wall thinner than one cell can therefore come out with gaps, and a thin plate can vanish. Use a smaller size.
- More than 200 cells along the longest side is refused; the window says the smallest size to type. So is a result too big to keep as a solid.
- {{ui:One solid for each brick}} makes every brick a solid of its own (same-shaped bricks share one shape). Above 2000 bricks it is off and grayed: each course is then one solid with its studs. In that form the studs are separate closed prisms standing a hair into the slab, not one mesh with it.
- Cubes that touch only along an edge or at a corner would not print as one piece: they are made as separate solids, and the window says so.
- {{ui:Hide the original}} hides the original in the same step, so one Undo brings it back and removes the copy.

The copy does not follow the original: change the original and build again. Not made: slopes, thin plates and other special bricks, colors from the original, building steps, a check that the bricks hold together.

## Round corner

{{ui:Round corner}} rounds or chamfers the edges of a solid, inside and outside. It is in the {{ui:Solids}} menu.

1. Start the tool and click the edges of **one** solid. A group does not have to be opened. Each click adds an edge; a click on a picked edge takes it off. Edges you had already selected in an open group are taken over.
2. In the row beside the status line choose {{ui:Round}} or {{ui:Chamfer}}, the {{ui:Size}} and, for a round, the {{ui:Segments}} (2 to 24, 8 to start). You can also type the size and press {{key:Enter}}, or drag from a picked edge.
3. The result shows while you choose. Press {{key:Enter}} or {{ui:Apply}}; {{key:Esc}} leaves the solid as it was. The whole change is one undo step.

**Size.** A round of size r is an arc of radius r that runs smoothly into both faces: on a square edge it leaves each face at r from the edge. A chamfer takes the size from the edge on each face.

**Faceted rims.** One click on a rim of a round shape takes every piece of the rim (pieces that turn less than 20° into each other). Untick {{ui:Whole run}}, or hold {{key:Alt}} while clicking, to take one piece.

**Where edges meet.**

| Picked edges at the corner | What you get |
|---|---|
| Three, all outside or all inside | A ball corner: part of a sphere of the same radius |
| Three, two of one kind and one of the other, the odd one square to the face the other two share | A smooth ring-shaped patch that runs into all three rounds |
| Two, one edge left sharp | The two rounds meet along the sharp edge |
| Any other mix, and four or more | The solid is closed, but the corner is not a ball |

A chamfered corner of three edges is closed with a flat triangle.

**When a size does not fit,** the tool says so and names the largest size that does. It never cuts the size down by itself. A corner may use at most half of the face beside the edge, which keeps the other half for the opposite edge.

The new faces take the color of the larger face beside the edge. When the solid is a component, every copy changes. An edge of loose faces, or of a shape with a hole in its surface, is refused: make a closed shape a group first. A mesh, a soft shape or an object with modifiers is refused too. A mesh has its own [Bevel](topic:mesh-edit).

**For example,** in a model set to millimetres, draw a cube of 100 mm and make it a group. Start {{ui:Round corner}}, click one edge, type 10 in {{ui:Size}} beside the status line and press {{key:Enter}}. Select the group: {{ui:Entity info}} shows the volume about 2,200 mm³ less than the cube's 1,000,000 mm³. Undo, then do the same with {{ui:Chamfer}}: it takes off 5,000 mm³. A size of 60 on that edge is refused: 50 is the largest that fits.

## Intersect

Select two or more solids, then {{ui:Solids}} › {{ui:Intersect}}. Only the part they all share is kept.

## Trim

Trim cuts one solid with another and **keeps the cutter**.

1. {{ui:Solids}} › {{ui:Trim}}.
2. Click the solid that cuts.
3. Click the solid to cut.

What is left of the second solid takes its place, with its name, color and tag. The first one is not touched. If you select the two first (click one, {{key:Ctrl}}+click the other), Trim runs at once and the one you clicked **first** cuts.

For example, a mortise: push the tenon into the board where the joint goes, choose {{ui:Trim}}, click the tenon, then the board. The board now has the mortise and the tenon is still there. Move it away to see. One {{ui:Undo}} gives the board back.

## Split

Split cuts two overlapping solids where they cross.

1. Select the two solids and choose {{ui:Solids}} › {{ui:Split}}, or choose {{ui:Split}} first and click one, then the other.

You get up to three groups: the part only the first one holds (with its name, color and tag), the part only the second one holds (with its own), and the part both hold, named like "Board ∩ Tenon" in the first one's color and tag. A part that would be empty is not made. For example, two 2 m cubes that share a 1 m corner become two groups of 7 m³ and one of 1 m³: 15 m³ together, the same as their union.

### Several cutters

Select the solid first, then two or more cutters (click the solid, then {{key:Ctrl}}+click each cutter) and choose {{ui:Split}}. The solid becomes the piece left after all the cutters, plus one piece for each cutter it overlaps ("Block ∩ C1", and so on, in the solid's color and tag). The cutters stay whole, exactly as they were. Pieces that overlap each other (two cutters that cross inside the solid) share that volume.

Use the command "Split: keep the cutter whole" to choose: automatic (the cutters stay whole when there are two or more), on, or off. Off gives the two-way division above and takes exactly two solids. The setting lasts for the session and is not saved in the file. An open surface cannot be a cutter yet.

## Outer shell

Outer shell joins the selected solids and removes everything closed inside them, leaving one clean outer skin.

1. Select one or more solids.
2. {{ui:Solids}} › {{ui:Outer shell}}.

The result is one group with the name, color and tag of the first one you selected. Hollows inside a solid are filled, and so is a space that is only closed in once the solids are joined. For example, before 3D printing, select a pile of overlapping blocks, some of them hollow, and run Outer shell: the printer gets one body with no walls inside. Solids that do not touch, or meet only along a line or at a corner, stay separate bodies in the same group, and the status line says how many. One solid with nothing inside is left alone.

Trim, Split and Outer shell work on solids only, not on open surfaces. Solids that only touch along a face count as not overlapping for Trim and Split.

## Stretch

Stretch makes one solid longer or shorter between two cuts, square to an axis.

1. Select one solid (a group or a component).
2. {{ui:Solids}} › {{ui:Stretch}}.
3. Choose the {{ui:Axis}}: red, green or blue of the open context, or {{ui:Two points}} (click {{ui:Pick two points}}, then click the two points in the view; the axis runs from the first to the second, so it works on a turned bar).
4. Type the places of the {{ui:First cut at}} and {{ui:Second cut at}}, and the {{ui:New distance between the cuts}}. Dashed lines in the view show the two cut planes and the outline of the result.
5. Choose the {{ui:Fill}} and click {{ui:Stretch}}.

The solid is cut at both planes into a start, a slice and an end. The end moves by the new distance less the old one. The three fills:

- **Draw out the section.** The outline at the first cut is drawn out over the new distance; the slice is dropped. Shorter than before works the same way, and a new distance of 0 joins the two ends.
- **Repeat the slice.** The slice is copied end to end as many whole times as fit in the new distance ("7 repeats and 3.2 mm plain"). What is left, less than one slice, is drawn out as a plain bar from the outline at the second cut, so the plain part sits against the end that moves. It needs the same outline at both cuts, to about 2 µm; otherwise the copies would not join and Stretch says so. A hole, rib or pattern that sits wholly between the cuts is repeated; move a cut if one of them runs through a feature.
- **Plain (remove the pattern).** The same shape as drawing out, for taking a texture or pattern out of the slice. The new distance starts as the slice length, so the slice keeps its length and everything in it is gone.

The result is one closed solid in the place of the old one, with its name, color and tag, and is one undo step. The solid must come out as one closed piece, or nothing changes. A negative distance, cuts outside the solid, or cuts the wrong way round are refused with the reason. Curved sides stay smooth across the joins. Faces keep their colors and a picture moves with the part it is on; a part that is drawn out takes the colors round the cut it is drawn from. Only the selected placement changes: a component placed more than once becomes its own solid, and the other copies stay as they were. Stretch works on solids only, not on open surfaces.

## Wood joints

Two boards that meet can be joined with a tenon and its mortise, a housing or a rebate: see [Wood joint](topic:wood-joints).

## Swept solid

The space a solid passes through when it is slid or turned, such as the swing of a door: see [Swept solid](topic:swept-solid).

## Things to know

- Union, Subtract and Intersect change the first solid (for Subtract: the one you cut) where it is. It stays the same object: its name, tag, folder, building class, user text, section style, pins, its place in object sets and scenes, the group it is in and the dimensions on corners that are still there. Modifiers on it, or the recipe of a ready-made part, are applied for good; attribute values stay but no longer resize it. A component placed more than once becomes its own shape here, and the other copies stay as they were. A mesh object stays a mesh. A hidden first solid is shown again. An object that came over a live link is no longer linked: the next update from the other program adds a fresh copy beside the result.
- Trim, Split and Outer shell make new groups with the name, color and tag of the solid they came from (Outer shell: of the first one you selected).
- Faces keep the paint of the solid they came from, and cut faces take the paint of the cutter. Where faces of two solids lie on each other, the first one's paint shows. A solid with no color of its own takes the color of the object the result is.
- Flat sides of the result are single faces. Round sides come out as the flat facets they were drawn with.
- If a group or component is not a solid, the tool says which one and changes nothing. Look for a missing face or a stray face inside it.
- Inside an open group, the tools work on the groups and components in that group.
- Each tool is one undo step.
- The first time you use a solid tool, its engine (manifold-3d) loads, which can take a moment.
- To cast copies of a solid, see [Mold from a solid](topic:mold-from-a-solid): two mold halves with keys, a pour hole and vents, or a pouring frame.
