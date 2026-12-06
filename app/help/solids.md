---
title: Solid tools: union, subtract, intersect
summary: Join closed groups and components into one, cut one out of another, or keep only what they share.
section: tasks
order: 46
keywords: solid, solids, solid inspector, not solid, fix solid, hole, stray edge, inside out, union, join, combine, merge, subtract, difference, cut, hole, intersect, intersection, boolean, outer shell, punch, stamp, cut through, cookie cutter, die, blocks, bricks, cubes, voxel, studs, toy bricks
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

They become one solid, in one group. Where they overlapped, the faces inside are gone.

## Subtract

1. {{ui:Solids}} › {{ui:Subtract}}.
2. Click the solid to **take away** (the cutter).
3. Click the solid to **cut**.

What is left of the second solid stays; the cutter is used up. For example, to make a hole through a block, draw a post through it, make the post a group, then subtract the post from the block.

## Punch

Select two or more solids: the **first** one you click is the punch, the others are cut. Then {{ui:Solids}} › {{ui:Punch…}}.

The punch's **shadow** is the outline you see when you look at it straight along one axis. A ring has a ring-shaped shadow, so it cuts a ring and leaves the middle plug as a loose piece in the same group. Choose the {{ui:Direction}} (along X, Y or Z), and the shadow is cut through each of the other solids from end to end, wherever the punch stands in front of it: above, below, beside or half inside.

- {{ui:Gap}} grows the outline all round (round corners), for a hole that is a little bigger than the punch.
- {{ui:Keep the punch}} (on) leaves the punch where it is, so you can move it and punch again. Off, it is removed.
- The window says how many solids are cut and how much volume is taken away, and names the solids the outline misses. Those stay as they are.
- Each cut solid keeps its group, name, color, tag and place. The whole punch is one undo step.

It differs from Subtract in one sentence: Subtract takes away only the overlap and uses up the cutter, Punch cuts the outline all the way through and keeps the punch.

The holes do not remember the punch: move it later and the old holes stay. Punch again for a new one. The selection keeps the order you clicked in, so click the punch first.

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

## Intersect

Select two or more solids, then {{ui:Solids}} › {{ui:Intersect}}. Only the part they all share is kept.

## Wood joints

Two boards that meet can be joined with a tenon and its mortise, a housing or a rebate: see [Wood joint](topic:wood-joints).

## Things to know

- The result is a new group. It keeps the name, color and tag of the first solid (for Subtract: the one you cut). Colors painted on its faces are not kept.
- Flat sides of the result are single faces. Round sides come out as the flat facets they were drawn with.
- If a group or component is not a solid, the tool says which one and changes nothing. Look for a missing face or a stray face inside it.
- Inside an open group, the tools work on the groups and components in that group.
- Each tool is one undo step.
- The first time you use a solid tool, its engine (manifold-3d) loads, which can take a moment.
