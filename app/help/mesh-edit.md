---
title: Edit a mesh in the Mesh workspace
summary: Select a mesh's vertices, edges and faces, move them, and extrude, inset, bevel, cut, merge, fill and bridge them, with either key style.
section: tasks
order: 59
keywords: mesh, edit mode, mesh workspace, vertex, vertices, edge, edges, face, faces, extrude, inset, bevel, loop cut, knife, bisect, spin, merge, dissolve, fill, grid fill, bridge, subdivide, slide, proportional editing, falloff, workspace
---

The **Mesh** workspace edits a [mesh](topic:meshes) point by point: its vertices, edges and faces. Push/pull geometry stays in the **Model** workspace.

## Open it

- Pick {{ui:Mesh}} in the {{ui:Workspace}} list in the toolbar, after File, Edit and Camera. The selected mesh opens for editing; a selected group or component is turned into a mesh first (one undo step).
- Or double-click a mesh, or, with the modeler keys, select it and press {{key:Tab}}.
- With nothing selected, the panel offers meshes to add: plane, grid, cube, circle, cylinder, cone, sphere, ico sphere and torus. A new one goes where the view is looking and opens for editing.

{{ui:Back to Model}} (or the list, {{key:Tab}} with the modeler keys, {{key:Esc}} with nothing selected with the push/pull keys) goes back to Model with the mesh selected. While the Mesh workspace is open, the rest of the model is faded and Model's drawing tools are put away.

## Select

| Do | To |
|---|---|
| {{key:1}} {{key:2}} {{key:3}} | Select vertices, edges or faces |
| Click | Select one; {{key:Shift}}+click adds or removes |
| Drag a box | Select what is inside and seen; {{key:Shift}} adds, {{key:Ctrl}} removes |
| {{key:Alt}}+click an edge, or double-click it | Its edge loop (a face loop in face mode; the whole border on an open edge) |
| {{key:Ctrl}}+{{key:Alt}}+click an edge | Its edge ring |
| Triple-click | Everything joined to it |

The {{ui:Select}} group also has {{ui:All}}, {{ui:Linked}}, {{ui:Loop}}, {{ui:Ring}}, {{ui:More}} and {{ui:Less}}.

## Paint select

To pick an irregular patch, choose {{ui:Paint select}} in the {{ui:Select}} group, or press {{key:C}}. A circle follows the pointer. It takes what the mode selects: points, edges or faces.

- **Drag** over the mesh to select what is under the circle; {{key:Ctrl}}+drag takes it away again. A fast drag leaves no gaps.
- **The wheel**, or {{key:[}} and {{key:]}}, makes the circle smaller or larger (the panel also has its size in pixels).
- **{{key:Ctrl}}+{{key:Z}}** undoes the last stroke only, and each stroke is one step. {{key:Esc}} ends Paint select (with the Blender-style mouse buttons a right click does too).
- **Only what faces the view** (on by default, in the panel under {{ui:Paint select}}) skips points, edges and faces turned away from you or hidden behind nearer faces. Turn it off and the circle takes everything under it, the back of the mesh too: orbit to see. With X-ray on, nothing is skipped.

A face is taken when its centre is under the circle, an edge when its middle is, a point when it is.

## Lasso select

To pick what lies inside a shape you draw, choose {{ui:Lasso select}} in the {{ui:Select}} group, or press {{key:W}}. Press and drag round what you want; when you let go the loop closes itself and the points, edges or faces of the current mode that lie inside it are selected (a face when its centre is inside, an edge when its middle is, a point when it is).

- **Polygon**: tick {{ui:Lasso: click corners (Polygon)}} in the panel, or press {{key:P}} while Lasso select is on, to click the corners of an outline instead of dragging. Each click adds a corner and a line follows the pointer. A double click, {{key:Enter}} or a click near the first corner closes the outline. {{key:Backspace}} removes the last corner. Good for outlines along straight edges. A crossing outline counts by the even-odd rule.
- Hold {{key:Alt}} to use the other form for as long as it is held: in Freehand, corners; in Polygon, a freehand drag.
- Plain replaces the selection, {{key:Shift}} adds to it and {{key:Ctrl}} takes away.
- {{key:Esc}} while drawing drops the loop and changes nothing. {{key:Esc}} again, or a right click, ends Lasso select.
- It uses the same **Only what faces the view** option as Paint select: on, the far side and what is hidden are skipped; off, the loop takes the back of the mesh too.
- The loop is drawn on top of the view and leaves no mark. Orbit with the usual mouse button as always. Dragging from empty space with no tool still draws a box.
- {{key:Ctrl}}+{{key:Z}} undoes the last lasso only.

## Selection sets

A selection set keeps a patch under a name, to come back to. Select some points, edges or faces, type a name in {{ui:Selection sets}} in the panel and choose {{ui:New from selection}}. A set holds one kind of element.

- {{ui:Take set}} (in the {{ui:Select}} group and in this panel) works from the selection: it selects, whole, every set of the current mode that holds any selected element. If none does, the status line says the selection is in no set.
- {{ui:Select}} replaces the selection with the set (and switches to its kind); {{ui:Add to selection}} and {{ui:Take from selection}} add its elements to the selection or take them out.
- {{ui:Assign}} replaces the set by what is selected now; {{ui:Rename}} uses the name in the field; {{ui:Delete}} removes the set. Each is one undo step.
- Names keep letters a to z, digits and - _ . : (capitals become small letters, spaces become -; up to 48 characters).

Sets are saved in the ModelCraft file with the mesh. They follow their elements through edits that keep them: moving, scaling, bending. After an {{ui:Extrude}} the set holds the pulled-out faces and the side faces made along them. A set whose elements are all gone, for example after {{ui:Remesh}}, or after the faces are deleted, is dropped, and the panel says so. A set cannot be made for you by material or angle yet: see [Not built yet](topic:not-built-yet).

## Move, rotate, scale

{{ui:Move}}, {{ui:Rotate}} and {{ui:Scale}} start from the pointer: move it, then click or press {{key:Enter}} to put the selection down, or {{key:Esc}} to cancel. {{key:X}}, {{key:Y}} or {{key:Z}} (or the arrow keys) lock an axis. Type a distance, an angle or a factor for an exact one — [calculations](topic:value-box#calculations) work too.

**Proportional editing** ({{ui:Proportional}}, or the panel): vertices near the selection follow a move, less the further they are, up to the reach you set, with the falloff you choose. Turn on {{ui:Only along the mesh}} to measure along edges rather than straight.

{{ui:Slide}} moves a selected edge loop along the edges beside it.

## Change the shape

| Tool | Does |
|---|---|
| {{ui:Extrude}} | Pulls the selected faces out along their normal, with new side faces (or makes faces from open border edges). Type the distance |
| {{ui:Inset}} | A band inside the selected faces' outline; press {{key:I}} again for each face on its own |
| {{ui:Bevel}} | (To round or chamfer the edges of a solid that is not a mesh, use [Round corner](topic:solids#round-corner).) Cuts the selected edges (or, {{key:Ctrl}}+{{key:Shift}}+{{key:B}}, vertices) at a width; the wheel or the plus and minus keys add segments for a rounded edge |
| {{ui:Loop cut}} | Point at an edge: new loops across the ring of four-sided faces; the wheel sets how many; click to cut |
| {{ui:Knife}} | Click points on edges or corners; {{key:Enter}} cuts straight across the faces between them, as you see them |
| {{ui:Bisect}} | Draw a line on screen: the selected faces (or all) are cut along it. It adds edges only; to take a part away use Plane cut |
| **Plane cut** | Cuts the mesh right through with a plane and keeps one side, the other or both. See [below](topic:mesh-edit#plane-cut) |
| {{ui:Spin}} | Turns the selected faces or open edges round the blue axis in steps (the wheel sets them); a full turn closes |
| {{ui:Subdivide}} | Cuts the selected edges in two; whole faces become a grid |
| {{ui:Merge}} | The selected vertices become one, at their center |
| {{ui:Dissolve}} | Takes the selection out but keeps the surface: faces join |
| {{ui:Fill}} | A face across a selected open border (or between two open edges) |
| {{ui:Grid fill}} | Fills an open border with an even number of edges with a grid of quads |
| {{ui:Bridge}} | Joins two selected open edge loops with faces |
| {{ui:Crease}} | How sharp the selected edges stay when the mesh is smoothed by a Subdivision surface: move away from the center, use the wheel (steps of 0.1) or type 0 to 1. The panel shows the selected edges' crease and takes a typed value too. Creased edges are drawn in magenta |
| {{ui:Flip}}, {{ui:Smooth}}, {{ui:Delete}} | Turn faces over; smooth vertices toward their neighbors; delete by the select mode |
| {{ui:Separate}} | Separate selection: the selected faces leave this mesh and become a mesh object of their own, in the same place, with their paint, UVs and modifiers. The rest stays. At least one face must stay behind. Faces taken from a hole become a hole too. See [Meshes](topic:meshes) |

Each is one undo step. Texture coordinates, colors and weights follow onto the new faces and vertices.

## Plane cut

**Plane cut** (beside {{ui:Bisect}}) cuts a mesh through with a flat plane. (In the lab. A worked example with pictures: [Cut a mesh with a plane](topic:plane-cut).) With faces selected it cuts only those; with none selected it cuts the whole mesh. With several mesh objects selected (and none being edited) it cuts each of them with the same plane, in one undo step.

**Set the plane** in one of four ways:

- **Two clicks** across the view: the plane runs along the line you draw, as you see it.
- **A flat face**: click a flat face of any object and the plane takes its place.
- **Three points**: click three points on the plane (they snap to corners and edges).
- **Typed**: choose the axis X, Y or Z and type a distance, then **Set plane**, or press **Through the middle**.

The plane shows as a see-through sheet with an arrow. Drag the sheet, or type a length in the value box, to move it along the arrow. Type angles and press **Turn** to tilt it; **Flip the arrow** swaps the two sides.

**Keep** chooses what stays: **This side** (where the arrow points), **Other side** or **Both (two objects)**. Clicking the mesh on either side of the sheet picks that side. The part that will be removed is tinted. With Both, the object keeps its name and the second one is named after it with (2), in the same place, group and tag.

**Close the cut** covers the opening with flat faces; it starts ticked for a closed mesh and clear for an open one. An outline with a hole in it (a tube cut across) is closed with a ring of triangles. Where the mesh was already open, the opening cannot be closed, and the status line says how many were left. The new faces take the paint of the faces beside them.

{{key:Enter}} or **Cut** applies it, as one undo step. {{key:Esc}} or **Cancel** leaves the mesh as it was. A plane that misses, or only touches the mesh, changes nothing.

**Modifiers.** The cut is made on the mesh before its modifiers, and each half keeps them. A cut that would come back mirrored by a Mirror modifier asks to apply the modifiers first. Meshes with a lattice, a deform or a recipe are refused, for the same reasons as [Separate](topic:meshes).

## Remesh

{{ui:Remesh}} makes the whole mesh again as even triangles of one size, asked for when you press it (smaller is finer and slower). It closes holes, joins pieces that overlap, and evens out a mesh that sculpting has stretched. Sharp edges come out very slightly rounded. UVs, paint and creases start again. One undo step.

## Quad remesh

{{ui:Quad remesh…}} makes the whole mesh again as mostly four-sided faces of even size, in rows that follow the shape, lying on the old surface. Use it to turn a sculpt, a scan or a mesh of triangles into a clean mesh you can go on to edit or smooth. In the Mesh workspace, with a mesh open, press it and fill in:

- **Faces:** about how many faces to make (20 to 200,000). The result is close to the number you type, usually within a few percent and always asked to be within ten; the status line tells how many were made, how many of them are four-sided, and what was lost. It starts at the nearest of 500, 1,000, 2,000, 5,000 and 10,000 to a quarter of the triangles there are.
- **Follow sharp and creased edges:** rows run along the edges you marked sharp or creased and new points land on them. It is off, with the reason shown, when the mesh has none. Hard edges can still come out very slightly short of exact at a corner.
- **Follow the selected edges:** rows run along the edges selected before you pressed the command (they are read first). Off, with the reason, when none are selected.
- **Guide curve:** none, or a curve of the model; rows run along it and across it.

Some faces come out three-sided where the rows have to turn (the poles of a ball, where guides cross), and a few five-sided points are normal there; they are not removed. A mesh with holes, pieces that overlap or faces that pass through each other: use {{ui:Remesh}} first, which closes and joins it, then Quad remesh. Pieces are not joined by it, and a piece smaller than about four faces across may be left out (the status line says so). UVs, paint, creases and selection sets are not kept and start again. The result replaces the mesh in one undo step; to keep the old one, duplicate it first. It does not make a result with no three-sided face at all, keep symmetry, or take a density painted by hand.

## Retopology

To build a new, cleaner mesh over a detailed one (a sculpt, a scan) by hand, choose the detailed one under {{ui:Retopology}} › **Build on** in the panel, then:

- **Snap moved points onto it:** points you move, and edges you extrude, land on its surface.
- **Put the selected points on it** moves the selected points onto it now (one undo step).
- **Show this mesh's edges in front** draws the mesh you are building over the surface, so you can see it.

To have the new faces made for you instead, use {{ui:Quad remesh…}}.

## Adjust the last operation

After {{ui:Inset}}, {{ui:Bevel}}, {{ui:Loop cut}}, {{ui:Subdivide}}, {{ui:Smooth}}, {{ui:Grid fill}} or {{ui:Spin}}, the panel shows its settings (width, segments, profile, cuts …). Change one and the operation is done again from where it started, still one undo step.

## Keys

| | Push/pull keys | Modeler keys |
|---|---|---|
| Move, rotate, scale | {{key:M}} {{key:Q}} {{key:S}} | {{key:G}} {{key:R}} {{key:S}} ({{key:G}} twice slides) |
| Extrude, inset | {{key:P}}, {{key:F}} | {{key:E}}, {{key:I}} |
| Delete | {{key:E}} or {{key:Delete}} | {{key:X}} or {{key:Delete}} |
| Crease | {{key:Shift+C}} | {{key:Shift+E}} |
| Select all, none, invert | {{key:Ctrl+A}}, {{key:Esc}}, {{key:Ctrl+I}} | {{key:A}}, {{key:Alt+A}}, {{key:Ctrl+I}} |
| Paint select | {{key:C}} | {{key:C}} |
| Lasso select | {{key:W}} | {{key:W}} |
| Both | {{key:Ctrl+B}} bevel, {{key:Ctrl+R}} loop cut, {{key:K}} knife | the same, and {{key:F}} fill, {{key:M}} merge, {{key:Ctrl+X}} dissolve, {{key:L}} / {{key:Ctrl+L}} linked, {{key:Alt+N}} flip, {{key:O}} proportional, {{key:Shift+V}} vertex slide |

See also [Meshes](topic:meshes), [Modifiers on a mesh](topic:modifiers) and [Not built yet](topic:not-built-yet).
