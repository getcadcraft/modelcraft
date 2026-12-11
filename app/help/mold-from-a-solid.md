---
title: Mold from a solid
summary: Make a two-part mold with keys, a pour hole and vents round a closed solid, or an open pouring frame for silicone, and see the faces that cannot release first.
section: tasks
order: 48
keywords: mold, mould, casting, cast, silicone, resin, pour, pour hole, sprue, vent, keys, registration, two-part mold, parting plane, undercut, draft, shrink, shrinkage, pouring frame, copies, duplicate, knob, figure
---

**Mold from a solid** takes one closed solid and makes what you need to cast copies of it: the two halves of a mold, with pegs that line them up, a hole to pour through and vents for the air; or an open box to pour silicone round the original. The solid is kept; the result is new solids.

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

## What can go wrong

The mold is made with the same mesh solids as [Solids](topic:solids), so what stops them stops this: a solid that is not closed, or faces of two solids lying exactly on each other. Then nothing is changed and the message says what was found. A parting plane that misses the solid leaves one half empty: move it inside. A very thin wall, or a pour hole wider than the wall, can leave a half that cannot be kept; try a thicker wall.

On a curved solid the halves keep one face per triangle where merging flat faces would fold a sliver; they are still closed solids.

Not built yet: a stepped or curved parting surface, slides and cores for deep undercuts, stamp and die sets, and a fill simulation. See [Not built yet](topic:not-built-yet).
