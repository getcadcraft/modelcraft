---
title: Mold from a solid
summary: Make a two-part mold with keys, a pour hole and vents round a closed solid, an open pouring frame for silicone, or a stamp and its die for pressing sheet, and see the faces that cannot release first.
section: tasks
order: 48
keywords: mold, mould, casting, cast, silicone, resin, pour, pour hole, sprue, vent, keys, registration, two-part mold, parting plane, undercut, draft, shrink, shrinkage, pouring frame, copies, duplicate, knob, figure, stamp, die, stamp and die, press, emboss, embossing, punch, forming, sheet, leather, foil, paper, clay
---

**Mold from a solid** takes one closed solid and makes what you need to cast copies of it: the two halves of a mold, with pegs that line them up, a hole to pour through and vents for the air; or an open box to pour silicone round the original. It also makes a [stamp and its die](topic:mold-from-a-solid#a-stamp-and-its-die), two blocks that press a sheet into a shape. The solid is kept; the result is new solids.

The command is in the {{ui:Solids}} menu: {{ui:Mold from a solid…}} (or search for mold, cast, silicone or sprue). Select **one** solid first: a group or component whose faces close a volume. If it is not closed, the tool names it and changes nothing (see Solid in {{ui:Entity info}}, and [Solids](topic:solids)). This command is in the lab build.

## Two-part mold

- **Pull direction**: the way the halves come off the solid: up, down, along X or Y.
- **Parting plane**: where the two halves meet, as a height from the lowest point along the pull. It starts at the largest cross-section along the pull (found by sampling). The slider moves it; typing a length sets it exactly.
- **Wall round the solid**, and **Shrink (%)**: the cavity is the solid scaled up by the shrink about its center, so the cast comes out at the right size after it shrinks. The list of materials only fills the percent; each figure in it is marked *not checked*, because ModelCraft knows nothing about your material. Type your own percent and it always wins.
- **Keys**: a cone or a round peg and socket at each corner of the parting face, with a **gap** between key and socket. A corner with no room (too close to the cavity, or wall too thin) gets none; the message says how many were made. If none fit, make the wall thicker or the key smaller.
- **Pour hole**: a channel with a funnel at the outside, from the cavity out through the wall. By default it lies on the parting plane, so both halves open it; or choose a hole straight up from the highest point of the cavity. **Vents**: thin channels straight up from the highest point, or from each local high point (up to four).
- **Halves**: *laid open* turns the upper half over and puts it beside the lower one, keys and sockets facing up; *closed, in place* leaves both where the mold is.

The result is two new solids (lower half and upper half) and the solid you started with. One Undo takes both away.

## Undercuts first

While the dialog is open, the small picture shows the solid with the faces that cannot release in **red**, and the area caught is in a line below it. A face is caught when it points against the way its half has to leave: above the plane the half leaves along the pull, below it the other way. It updates when you move the plane or turn the pull. It is a warning, not a stop: you can still make the mold. A body of revolution split along its own axis has no undercut; the same body pulled sideways with the plane off the axis does.

## Pouring frame

Choose **Pouring frame** for an open box round the solid: you type the wall, the floor and the clearance between the solid and the sides (and the top). The line shows the silicone it takes, the inside of the box minus the solid, in milliliters and cubic inches. For a 50 mm cube with 5 mm wall, floor and clearance the inside is 60 × 60 × 55 mm, so 198 − 125 = 73 ml.

## A stamp and its die

This is not casting: nothing is poured. A **die** is a block that carries the shape; a **stamp** is the block that comes down on it. Lay a sheet or a soft material between them and press: it takes the shape. It suits thin leather, foil, paper, felt, clay or wax rolled flat. Choose {{ui:Make}}: {{ui:Stamp and die}}.

- **Press direction**: the way the stamp lifts off the die. The die gets the shape as seen from this side.
- **Gap (the sheet)**: the thickness of what you press, 0 to 10 mm. The two faces are that far apart **square to the surface**, on the flat, on the slopes and in the corners. Moving a copy of the die up by the gap would leave only about 0.7 of it on a 45 degree slope; the stamp face is instead the die face with a ball of that radius rolled over it. With a gap of 0 the blocks close face on face, which is what you want to emboss paper under a press.
- **Wall round the shape** and **Base thickness**: the flat rim round the shape, and the die under the lowest point of the solid (and the stamp over its highest face). They start at 10 mm and 5 mm, and the gap at 1 mm.
- **Guide pegs**: cones or round pegs on the corners of the die's rim, sockets in the stamp. {{ui:Peg diameter}} starts at 6 mm and {{ui:Gap between peg and socket}} at 0.3 mm. A corner that has no flat rim gets none. If fewer than two corners have room, nothing is made: widen the wall or make the pegs smaller.
- **Grip on the stamp**: {{ui:Bar}} adds a bar across the back that sticks out at two sides. It is level with the back, so the back still lies flat.
- **Detail (sampling step)**: the faces are built on a square grid with this spacing. It starts at 0.4 mm, or a 300th of the longest side if that is larger. Halving the step makes about four times the triangles and takes longer; the dialog shows the count, and refuses more than 600,000. Features smaller than the step are lost. Flat ground may be merged, so the result can have fewer triangles than shown.
- **Blocks**: *laid open* turns the stamp over beside the die, both backs at one level; *closed, in place* leaves them as they meet.

**Undercuts.** A press moves straight, so it cannot follow the shape under an overhang. Those faces are red in the picture, a line gives their share of the surface, and the die is filled straight down under them. The flat bottom of the solid is the base and is not counted.

The two results are meshes, each one closed solid. **Print** each with its flat back on the bed; neither needs supports. A printed die takes hand pressure or a vise, not a press brake: use thick bases and much infill. These blocks have not been tried on a printer or in a press.

**Steps.** Select the solid, choose {{ui:Mold from a solid…}}, set {{ui:Make}} to {{ui:Stamp and die}}, choose the press direction and type the thickness of your sheet as the gap, look for red faces in the picture, then press {{ui:Make}}. One Undo takes both blocks away.

Not built: a cutting edge round the shape, several stations in one tool, and the allowances of metal tooling (spring back, thinning, draw beads).

## What can go wrong

The mold is made with the same mesh solids as [Solids](topic:solids), so what stops them stops this: a solid that is not closed, or faces of two solids lying exactly on each other. Then nothing is changed and the message says what was found. A parting plane that misses the solid leaves one half empty: move it inside. A very thin wall, or a pour hole wider than the wall, can leave a half that cannot be kept; try a thicker wall.

On a curved solid the halves keep one face per triangle where merging flat faces would fold a sliver; they are still closed solids.

Not built yet: a stepped or curved parting surface, slides and cores for deep undercuts, and a fill simulation. See [Not built yet](topic:not-built-yet).
