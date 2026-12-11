---
title: Building class and status
summary: Tell a group or component what it is (wall, slab, column, door…) and whether it is new, existing or to be demolished, and have the IFC file say so, with measured quantities.
section: tasks
order: 73
keywords: building class, class, wall, slab, roof, column, beam, stair, ramp, railing, door, window, covering, furniture, footing, status, new, existing, demolish, IFC, element, quantities, volume, area, outliner, sort
---

{{ui:Building class}} is in the lab build.

A group or component can be told what it is. Until now every object was written to IFC as a generic element; with a class it is written as a wall, a slab, a column and so on, on its storey, with its status and with quantities measured from its shape.

## Set the class and the status

1. Select a group or component, or several at once ({{key:Ctrl}}+click adds more).
2. In {{ui:Entity info}}, under {{ui:Tag}}, choose a {{ui:Building class}}: Wall, Slab, Roof, Column, Beam, Stair, Ramp, Railing, Door, Window, Covering, Furniture, Footing, or {{ui:Plain object}} for none.
3. Choose a {{ui:Status}}: New, Existing, To demolish, or {{ui:Not set}}.

With several objects selected, one choice sets all of them, as one undo step. If they differ, the box says {{ui:Different}} until you choose. The class and status belong to the placement: two copies of one component can be different classes. Copies of a placement keep them.

They are saved in the model file. An older ModelCraft opens the file and ignores them; a file with none opens as it always did.

## In the Outliner

Choose {{ui:Building class}} in the sort choice above the list: the list reads as headings, one per class in the order above with {{ui:Plain object}} last, each with its count and its objects by name. Click a heading to select all of them. The choice is kept in this browser only, like the other sorts.

## What the IFC file holds

{{ui:Export}} › {{ui:IFC for BimCraft (.ifc)}} (and the IFC 4.3 one) writes:

- **The element.** A wall is an IfcWall, a slab an IfcSlab, and so on; furniture is IfcFurniture. An object with no class is the generic building element it was.
- **The storey.** Each element is on the storey its lowest point is in.
- **The status** in the element's common property set (for a wall, Pset_WallCommon): NEW, EXISTING or DEMOLISH. With no status, no set.
- **Quantities** in a quantity set named BaseQuantities: the **volume** (only for a closed solid), the **surface area**, and where the shape makes them plain, the **length**, **thickness** and **height**. A quantity that cannot be measured honestly is left out, never guessed: an open shape has no volume; an L-shaped slab has volume and area but no single length or thickness; a block that is turned in the plan is measured along its own sides, but one that is tilted over is not given a height.
- **A folder.** A top-level group that holds no shapes of its own, only groups, and has classed groups inside it is a folder: the groups inside it are the elements. Anything else inside a group is part of that group's one element.

After the file is written the status line says how many of each class went out.

How lengths are read: a block is "plain" when its closed solid fills at least 90 % of the box round it along its own axes and it stands upright. Then a wall has length (the longer side), thickness (the shorter) and height; a slab, covering or roof has length and, when it is thin, thickness; a footing and a beam have length and height; a column has height; a door or window has height, width (its length) and thickness, and its overall height and width are filled in.

Not included: types, materials as layers, and openings cut by doors and windows. The files were checked against the IFC4 schema and read back by our own reader; other programs are not tested.
