---
title: Soft shapes
summary: Make creatures, rocks and flowing forms from balls, capsules and boxes that melt into each other and stay editable.
section: tasks
order: 63
keywords: soft shapes, organic, blob, blobby, metaball, metaballs, implicit, creature, rock, ball, capsule, box, blend, melt, carve, groove, fineness, skin
---

**Soft shapes** are balls, capsules and boxes that melt into one skin. You move and size the shapes, not the points of a mesh, and the skin follows. The skin is always a closed solid, so it can be printed.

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

## Use the result

A soft shapes object is saved with the model and stays editable. Modifiers work on it, and exports and printing use the skin as it shows.

{{ui:Convert to mesh}} turns it into an ordinary mesh for sculpting, painting or editing faces. The shapes are then gone (Undo brings them back).
