---
title: Select things
summary: Click, double-click and triple-click, drag a window or a crossing box, add and remove with modifier keys, filter what can be picked (faces, edges, vertices, objects), and delete.
section: tasks
order: 45
keywords: select, selection, selection filter, filter, vertices, faces, edges, objects, window, crossing, add to selection, deselect, select all, triple click, double click, delete, erase, similar, alike, same shape, select by size, look-alike, duplicates
---

{{ui:Select}} ({{key:Space}}) is the tool ModelCraft starts with, and the one {{key:Esc}} brings you back to. Selected things turn blue, and {{ui:Entity info}} on the right says what they are.

## Click

| Do this | Selects |
|---|---|
| Click a face or an edge | That face or edge |
| Click a group or component | The whole group or component |
| Double-click a face | The face and its edges |
| Double-click an edge | The edge and the faces on either side |
| Double-click a group or component | Opens it for editing (see [Groups and components](topic:groups-components)) |
| Triple-click a face or edge | Everything connected to it: the whole object |
| Click empty space | Nothing (clears the selection) |
| Double-click empty space while editing a group | Closes the group |

Edges are easier to hit than faces: when the pointer is within a few pixels of an edge, the click takes the edge.

## Drag a box

- **Left to right** draws a solid box: a **window** selection. Only things wholly inside it are selected.
- **Right to left** draws a dashed box: a **crossing** selection. Anything the box touches is selected, and a face is selected when the box sits entirely inside it.

A group or component counts as one thing: a window must hold all of it, a crossing only has to touch it.

## Add and remove

Hold a key while you click or drag:

| Key | Effect |
|---|---|
| {{key:Shift}} | Toggles: adds what is not selected, removes what is |
| {{key:Mod}} | Adds |
| {{key:Shift}} and {{key:Mod}} together | Removes |

To select everything in the model (or everything in the group you are editing), press {{key:Mod+A}}.

## Clear the selection

Press {{key:Esc}} (with {{ui:Select}} as the tool), or click empty space.

## Delete what is selected

Press {{key:Delete}} or {{key:Backspace}}. Faces, edges, groups and guides in the selection are removed in one step; {{key:Mod+Z}} brings them back.

Deleting an edge removes the faces that need it, unless the edge only separated two faces in the same plane: then the two faces join into one. Deleting a face leaves its edges. See [Erase and clean up](topic:erase).

## Filter what the pointer can pick

The button **Select: All** at the top left of the view limits the {{ui:Select}} tool to the kinds you choose: **Faces**, **Edges**, **Vertices** and **Objects** (groups and components). Click it for a menu with a check box for each kind, or press {{key:Shift+F}} to step through them one at a time and back to All. {{key:Shift+Alt+F}} goes straight back to All.

While the filter is on, the button turns solid and reads **Select: Edges only**, an outline runs round the view, and the message line says what can be picked. Hover and click follow it: what lights up under the pointer is what a click takes, and a box drag takes only those kinds.

| Kind | What it does |
|---|---|
| Faces | Only faces. An edge near the pointer is passed over to the face behind it |
| Edges | Only edges. An edge hidden behind a face is not offered |
| Vertices | The ends of edges, within a few pixels of the pointer, drawn as a dot (a ring while you only hover). A selected vertex has no size to move or copy; it marks a place. A window takes every vertex inside it |
| Objects | Only groups and components: a click on any face or edge of one takes the whole group |

## Pick what is hidden behind something

Press {{key:Shift+L}} with the pointer over the place, or press the left button and hold it still for half a second, to open a list of everything under the pointer, nearest first: **Face**, **Edge**, **Corner** (a vertex) and **Object**. It is the 3D cousin of {{ui:List at the pointer}} in CadCraft. It works with the {{ui:Select}} tool, in the open group.

- The row you are on is outlined in the view. {{key:Down}} and {{key:Up}} (or {{key:Tab}} and {{key:Shift+Tab}}) move through the list, and so does pointing at a row.
- On a row that has something in front of it, the model is drawn see-through (the X-ray style), so you can see the face, edge or corner you are on. The style goes back when the list closes.
- {{key:Enter}} or a click on a row selects it. {{key:Esc}} or a click elsewhere closes the list and selects nothing.
- It follows the selection filter above: with a filter on, only those kinds are listed; with it off, every kind is. Edges and corners that a face hides are listed too. A group you have not opened is one object.

Faces, edges and vertices are taken from the open context: a group you have not opened counts as one object. The filter works in the {{ui:Select}} tool; the drawing and editing tools pick what they need. Nothing is remembered: a new session starts with the filter off.

## Select inside a group

Clicking a group selects the whole group. To select a face inside it, double-click the group to open it, then click. While a group is open, clicks only reach what is inside it; everything else is faded. Press {{key:Esc}} with nothing selected, or double-click empty space, to close it.

The {{ui:Outliner}} on the left selects groups and components by name, which helps when they are hidden behind other things.

## Select by look and by sharpness

Two commands in the {{ui:Edit}} menu select many things at once without changing them.

- {{ui:Select faces with the same look}}: select one face first. Every face in the open group (or the model) that has the same color or the same material is then selected. Faces with no color count as one look, so selecting a plain face finds every plain face. Hidden faces are left out. Nothing is painted; this only selects, so you can move, hide or delete them, or open {{ui:Entity info}}.
- {{ui:Select sharp edges...}} asks for an angle and selects every edge where its two faces turn away from each other by more than that many degrees. 0 is flat and 90 is a square corner, so 30 finds the corners and leaves gentle curves alone. The angle you typed is offered again next time. Edges of a single face, soft edges, hidden edges and edges where three or more faces meet have no one angle and are not counted. An object made as a mesh says so and points you to the Mesh workspace.

## Select similar solids

{{ui:Select similar solids…}} (Edit and Select menus; search for similar, alike, same shape or select by size) picks solids in the open group by what they are, not by how they look. Select one or more solids first, then choose By.

- **Same shape** selects every solid whose volume, surface area and three principal sizes agree with a selected solid within the Tolerance (a percent of the larger figure; 1 is a good start). A copy, a solid drawn again and a solid turned any way are alike. A solid scaled by 2 is not, and neither is a box 12 high beside one 10 high until the tolerance is wide enough. A mirror image counts as alike: the figures cannot tell it apart.
- **Size** selects by Volume or by Longest side, Smaller than, Larger than or Between. The values start from the first selected solid, in the model's units (volume in cubes of the unit shown). The longest side is the longest side of the box round the solid as it stands, so turning a solid can change it; volume does not change.

The window says how many solids are found as you change it. {{ui:Select}} sets the selection (the solids you started with stay in it for Same shape); nothing in the model changes and there is nothing to undo. Selected things that are not closed solids are left out and the window says how many. Only solids placed in the open group are looked at, not groups inside groups, and hidden solids are left out.

In a [mesh](topic:mesh-edit) being edited, [Paint select](topic:mesh-edit#paint-select) picks points, edges or faces with a circle, [Lasso select](topic:mesh-edit#lasso-select) with a loop you draw, and [Selection sets](topic:mesh-edit#selection-sets) keep a patch under a name.

## Find nearby

{{ui:Find nearby…}} (Edit and Select menus; search for near, close to or within a distance) lists the objects within a distance of the one you selected, nearest first. Select one group or component, choose the command, type the distance in the model's unit and press {{ui:Find}}.

- **What counts as near.** The gap between the surfaces: the least distance between any face of the selected object and any face of the other. It is not the distance between boxes, so a long bar lying across a corner at 120 mm is listed at 150 mm even though its box overlaps the other's, and a bar whose box overlaps but whose surface stays 300 mm away is not.
- **Touching.** An object that meets or crosses the selected one is listed first as touching, at distance 0. An object that lies wholly inside another does not touch it: its gap is the distance to the inner wall.
- **The list.** Each placed copy has its own line with its own distance. Click a line to select that object and draw a line between the two closest points. {{ui:Select all}} selects every object in the list and leaves the object you searched from unselected, through the ordinary selection, so Hide, Move and Make group see it.
- **Only one level.** In a group open for editing the search looks at the objects of that group, as selection does. Hidden objects and objects with no faces are left out, and the line says how many.

Nothing in the model changes and there is nothing to undo. With nothing selected, with faces selected instead of an object, or with more than one object selected, the status line says what to select. A distance of 0 or a word is refused in the field.

To keep a selection of objects under a name and pick it again later, see [Named selections](topic:named-selections).
