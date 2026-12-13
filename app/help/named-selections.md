---
title: Named selections
summary: Keep the objects you have selected under a name in the file, pick them again with one click, show, hide, add to them and take from them.
section: tasks
order: 46
keywords: named selection, selection set, save selection, selections list, saved selection, select again, keep selection, highlight, hide objects, show objects, add to selection, remove from selection, lost
---

A **named selection** keeps a set of objects (groups, components and things you have placed) under a name, so you can select the same ones again in a click. The names are listed under **Selections**, below the Outliner in the left panel.

## Keep a selection

1. Select the objects.
2. Choose {{ui:Save selection…}}, type a name and press {{key:Enter}}. A name already used gets a number.

The row shows the name and how many objects it holds.

## Bring it back

- Click the row: the objects are selected. {{key:Shift}}+click adds them to what is selected now. When the set holds objects at different levels (some inside a group), the ones inside the same group as the first are selected, and the message says how many are elsewhere.
- The ⋯ button (or a right click) on a row opens its menu:
  - {{ui:Highlight}} lights the objects for a moment without keeping them selected.
  - {{ui:Hide}} and {{ui:Show}} hide or show the objects of the set. The row says how many are hidden.
  - {{ui:Add the selection}} puts the selected objects into the set; {{ui:Remove the selection}} takes them out. The set is not saved again and an object is never in it twice.
  - {{ui:Rename}} and {{ui:Delete}} change only the set; the objects stay.

Each change (saving, adding, removing, renaming, deleting, Hide and Show) is one undo step. Clicking a row and Highlight are not.

## When objects go

An object that is deleted is not guessed at: the row shows **n lost** beside the count, and {{ui:Remove lost}} in the menu clears them. Undo brings the object back, and the set finds it again.

## Sets in a mesh

Points, edges and faces of a mesh are kept as sets in [mesh edit](topic:mesh-edit), with the mesh. The list here holds whole objects. The wording is the same: select, add, take, rename, delete.

## In the file

The sets are saved with the model. An older file opens as it was, and an older version leaves the sets out. Sets are not shared between files.
