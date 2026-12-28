---
title: Soft shapes
summary: Make creatures, rocks and flowing forms from balls, capsules, boxes and formulas that melt into each other and stay editable.
section: tasks
order: 63
keywords: soft shapes, organic, blob, blobby, metaball, metaballs, implicit, creature, rock, ball, capsule, box, blend, melt, carve, groove, fineness, skin, formula, equation, field, gyroid, schwarz, minimal surface, lattice, terraces, waves, twisted column, noise
---

**Soft shapes** are balls, capsules, boxes and formulas that melt into one skin. You move and size the shapes, not the points of a mesh, and the skin follows. The skin is always a closed solid, so it can be printed.

## Make one

With nothing selected, right-click in the Model workspace and choose {{ui:Add soft shapes}} (the Mesh workspace has the same button). One ball appears in the middle of the view, on the ground.

In Entity info, {{ui:Add ball}}, {{ui:Add capsule}} and {{ui:Add box}} add a shape beside the one you picked. A capsule is a rod with round ends.

## Move and size

Double-click the skin, or press {{ui:Move and size shapes}}.

- Drag a shape by its skin or its center handle to move it. A capsule has a handle at each end.
- Drag the small handle to size it. A box grows evenly; type its three sizes in the panel to change one side.
- Click empty space or press {{key:Esc}} to finish.

Each drag is one undo step. The skin is made a little coarser while you drag and sharpens when you let go.

## Settings

- {{ui:Blend radius}}: how far apart two shapes start to melt together. 0 gives crisp joins. A shape can have its own.
- {{ui:Fineness}}: how many cells the skin has along its longest side (16 to 256). Higher is smoother and has more faces.
- {{ui:Action}}: {{ui:Add}} joins the shape, {{ui:Carve}} takes it away (a capsule carves a groove), {{ui:Keep overlap}} keeps only what is inside it. Shapes work from the top of the list down.
- A box can also have rounded edges and be turned.

## A shape from a formula

Press {{ui:Add formula}} to add a shape that you type. The formula gives a number for every point: the shape is solid where the number is below 0. It is cut off at a box, shown when the shape is picked, and it blends, carves and keeps like the other shapes.

- `x`, `y` and `z` are measured from the middle of the box, along its own sides, **in meters**, whatever unit the model shows.
- You can write numbers, named parameters, `+ - * / ^`, brackets, `pi`, and the functions `sin cos tan abs min max sqrt exp log floor mod pow clamp mix smoothstep length(x,y,z) noise(x,y,z)`. Angles are in radians. `noise` gives a steady bumpy number from -1 to 1. There is no implied times sign: write `2*x`.
- A ball of radius r is `length(x, y, z) - r`.
- Every other name becomes a **parameter** with a slider and its lowest and highest values. A formula holds 12 at most, and 1000 characters.
- {{ui:Ready formulas}}: ball, plane waves, gyroid, Schwarz surface, rough ball, twisted column, terraces.
- {{ui:Box size}} and {{ui:Turn}} set the box. {{ui:Scale to distance}} multiplies the formula's value. Blending works on distances, so if a blend looks too wide or too sharp, change this number: a value that grows fast wants a small scale.
- If the formula cannot be read, the panel says at which character, and the shape adds nothing until it is fixed.

The skin is made of small cells, and detail finer than a cell breaks up: the panel says the cell size. A formula uses a fineness of 160 at most.

A formula in a file is only read, never run as a program. A ModelCraft from before formula shapes opens the file without them, and saving there loses them.

## Guides

Step by step: [a rock](topic:guide-rock), [ground with grass](topic:guide-terrain-grass), [a tree](topic:guide-tree) and [a cloud](topic:guide-cloud).

## Use the result

A soft shapes object is saved with the model and stays editable. Modifiers work on it, and exports and printing use the skin as it shows.

{{ui:Convert to mesh}} turns it into an ordinary mesh for sculpting, painting or editing faces. The shapes are then gone (Undo brings them back).
