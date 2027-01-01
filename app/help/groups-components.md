---
title: Groups and components
summary: Keep objects from sticking together, edit one copy to change them all, and use the Outliner and Components panels.
section: tasks
order: 70
keywords: stands on a face, fit to the face, opening, window, cut a hole, wall, group, component, make group, make component, explode, make unique, outliner, instances, copies, block, nested, edit group, place
---

Loose geometry in ModelCraft sticks together: lines that touch split each other, and faces that share an edge move together. That is what makes drawing on faces work, but it also means a box drawn against another box merges with it. **Groups** and **components** keep things apart.

- A **group** wraps some geometry so it acts as one object. Nothing outside it can stick to it.
- A **folder** is only a heading in the {{ui:Outliner}}: it orders the list and lets you select, hide or lock what is in it, but it does not move or edit anything as one object. See [Folders](topic:groups-components#folders).
- A **component** is a group that can be placed many times. Every copy shares the same contents: edit one and they all change. Use components for anything repeated: windows, columns, desks, trees.

## Make a group or a component

1. Select the geometry. A triple-click on a face selects the whole connected object; a window drag selects everything in the box.
2. Press {{key:Shift+G}} for a group, or {{key:G}} for a component. You can also click {{ui:Group}} or {{ui:Component}} in the toolbar's {{ui:Organize}} group, or {{ui:Make group (Shift+G)}} or {{ui:Make component (G)}} in {{ui:Entity info}}.

   The status bar says "Grouped as Group#1." or "Made component Component#1.", the new object is selected, and it appears in the {{ui:Outliner}}.

3. To name it, type a name in the {{ui:Name}} field of {{ui:Entity info}} and press {{key:Enter}} or click away.

Selecting a face brings its edges along. If nothing is selected, the status bar says "Select some geometry first (drag a window, or triple-click to select everything connected)."

You can also group groups: select several groups and press {{key:Shift+G}}. The {{ui:Outliner}} shows the nesting.

:::note
The key letters match SketchUp's defaults: {{key:G}} makes a component, {{key:Shift+G}} a group.
:::

## Edit inside a group or component

1. Double-click it (in the view or in the {{ui:Outliner}}), or select it and click {{ui:Edit}} in {{ui:Entity info}}.

   The rest of the model fades, the axes move to the group's own axes, and the {{ui:Outliner}} reads "Editing: Model › Group#1". The status bar says "Editing Group#1. Esc or double-click outside closes it."

2. Draw, push/pull, move and erase as usual. Everything you do stays inside the group.
3. Close it: press {{key:Esc}} (twice if something is selected), double-click empty space, or click {{ui:Close group}} in the {{ui:Outliner}}.

While a component is open, every copy of it changes as you work.

## Place more copies of a component

- Copy it with {{ui:Move}} and {{key:Ctrl}} (see [Move and copy](topic:move-copy)). Each copy is another placement of the same component.
- Or click {{ui:Place}} next to it in the {{ui:Components}} panel, then click where it goes. Its origin, the lowest corner of the box around what you selected when you made it, lands where you click. Until then the component itself follows the pointer, see-through (a very big one shows its edges or a dashed box, as when you paste). The tool then returns to {{ui:Select}}.

{{ui:Components}} shows how many copies are placed ("4×"), and the {{ui:Outliner}} shows the count after the name.

## Find every copy

To see how many times a component is placed, and select every copy, open **Model info**, then **Size**, pick the component's box and press **Where used**. The copies are selected in the model and the status line gives the count.

## List the parts to buy

For a model built from boards, [Cut list](topic:cut-list) lists the groups and components with their sizes, lumber names, board feet and totals.

## Rearrange in the Outliner

Drag a row in the {{ui:Outliner}} to change where it belongs. Nothing moves in the view: a group keeps its place in the model, and with it its name, its own color, its tag, building class and data.

- **Into a group:** drop it on the middle of a group's row (the row gets a dashed outline). It goes inside, last.
- **In a different order:** drop it on the top or bottom edge of a row (a line shows there). It goes just before or after that row, inside the same group as that row, so this also puts it into a group at a chosen place.
- **Out to the top level:** drop it on the {{ui:Outliner}} heading. It goes last.

Each drop is one step: {{key:Mod+Z}} puts it back. {{key:Esc}} during a drag drops nothing. A group can't go inside itself or inside a group it holds. Dragging is off while {{ui:Find by name}} has text in it.

The sort choice above the list can group a level by tag, with a heading per tag; see [Tags](topic:tags).

## Folders

Sixty loose objects are hard to find. A **folder** files them in the {{ui:Outliner}} so you can find, hide and protect them together, without grouping them.

1. Click {{ui:New folder}} above the list (or right-click the list and choose it). The new folder's name is open for typing: type it and press {{key:Enter}}.
2. Drag rows onto the folder's row to file them. Drag a folder onto another folder to nest it, or onto the {{ui:Outliner}} heading to bring it to the top level. Drop a row between two rows outside the folder to take it out.
3. Click the folder to select everything in it, including the folders inside. Its eye hides all of them; if only some are hidden it shows a mixed mark, and a click shows them all.
4. Its lock keeps what is inside from being picked in the view: a click, a window drag and {{ui:Select all}} skip those objects, and the status bar says which folder holds them. Selecting from the list still works so you can look at them. Moving, deleting or changing a locked object is refused with the folder's name; unlock the folder first.
5. {{key:F2}} renames a folder, the arrow opens and closes it, and the trash can deletes it. Deleting a folder moves what is in it up one level; no object is deleted.

Folders are not groups: a folder holds no position, does not change how objects are edited or moved, and does not stick them together. The sort choice keeps folders first, with the rows sorted inside them, and {{ui:Find by name}} finds a folder by its name. Each action is one undo step. Folders are saved in the ModelCraft file, with their order, which are open and which are locked; they are not kept in other file formats.

:::touch
Hold a finger on a row for a moment, then drag it. A quick swipe scrolls the list instead.
:::

## A component that stands on a face

Select a component and set {{ui:Stands on}} in {{ui:Entity info}}: {{ui:Any face}}, {{ui:Upright faces}} (within 0.5 degrees of vertical) or {{ui:Level faces}} (within 0.5 degrees of level). {{ui:Back side}} says which side of the component lies on the face (its bottom by default). Every copy shares the setting; {{ui:Make unique}} separates it.

- **Placing and pasting:** the component lies flat on the face under the pointer, turned to it, before you click. This works on a face inside a group or component that is not open. Over empty space or a face of the wrong kind it is placed as usual.
- **Moving:** with {{ui:Move}} the placed copy slides on its face and turns with the next face you reach. The tip says "On a face".
- **Fit to the face:** for a component made of parts that can stretch (see {{ui:Stretch this copy}}, no modifier stack), tick {{ui:Fit to the face}} and type a {{ui:Margin}}. A copy placed on a face takes the face's width and height less the margin on each side; its fixed parts keep their size, and its thickness is unchanged. A face that is not a rectangle uses the largest rectangle about your click, and says so.
- **Fit again** (in {{ui:Entity info}} of the fitted copy) measures the face again after you changed it. It is not automatic.

Curved surfaces are made of triangles here: the component stands on the flat triangle under the pointer.

## A component that cuts its own opening

In the lab build, a window or other component can cut the hole it needs, and the hole follows it.

1. Select the component, set {{ui:Stands on}} (for a window, {{ui:Upright faces}}) and {{ui:Back side}} (the side that lies on the wall).
2. Set {{ui:Cuts an opening}} to {{ui:Size of its back}}.
3. Place it on a wall. The opening goes through the face it stands on and the parallel face behind it, with side faces in the wall's color. A single face with nothing behind it just gets a hole.

- **It follows.** Move the component and the hole moves; the old place closes. Change its width or height (with [attributes](topic:groups-components#components-with-attributes-and-formulas), {{ui:Stretch this copy}} or {{ui:Scale}}) and the hole changes with it. Delete it and the wall is whole again. Every copy cuts its own. The hole and the change that made it are one undo step.
- **The hole belongs to the component.** Its edges and side faces cannot be selected, pushed, erased or painted. They are drawn and you can snap to them.
- **Another shape.** Open the component, click a face that is parallel to its back and click {{ui:Use as the opening outline}} in {{ui:Entity info}}. When the component's size changes, the distances from that outline to the sides of the component stay.
- **Sunk into the wall.** A component pushed into the wall (no deeper than the component is) still cuts from that face.
- **When it cannot cut,** {{ui:Entity info}} says why: the component is not on a flat face; the opening would touch the edge of the face or another opening (so a door down to the floor edge does not cut: draw the wall a little below, or cut that opening [by hand](topic:openings)); the far side is not flat and wide enough behind it; the wall is thicker than 2 m; or the wall is part of a component with several copies.
- A line you draw from a corner of the hole to the edge of the wall joins the hole to the wall; the hole is then no longer closed up when the component moves. Erase such lines first.

## Components with attributes and formulas

In the lab build, one component can cover a family of sizes: a cabinet that you give a width, a height and a door choice, and whose parts follow. Make the parts groups or components inside the component, and draw it at its usual size. For a worked example from the first rectangle, see [A cabinet with sizes you type](topic:components-with-attributes).

1. Select the component and click {{ui:Attributes…}} in {{ui:Entity info}}.
2. Under {{ui:Attributes}}, click {{ui:Add size attributes}} to get width, depth and height, or {{ui:Add attribute}} for your own. Each has a name (letters, digits and _), a kind ({{ui:Length}}, {{ui:Number}} or {{ui:Choice}}), a usual value and, for a length, the direction whose size it sets. It can also have a label (what {{ui:Options…}} shows instead of the name) and, for a length or number, the least and most it may be. A value outside them is refused, also from the {{ui:Scale}} tool.
3. Under {{ui:Rules for the parts}}, click {{ui:Add rule}}, pick a part, pick what the rule sets and type its formula.
4. Click {{ui:Apply}}. The selected copy is made from the table; {{ui:Options…}} appears.

A rule can set a part's position, its size, the number of copies and their spacing along red, green or blue (copies with no spacing sit end to end; a spacing with no number of copies gives as many as fit), whether it is hidden, and its color or material. Positions are measured from the component's axes. A part with a size or copies rule stays where it starts along that direction unless a position rule moves it. A part with no rule follows [the stretch rules](topic:groups-components#a-component-that-stands-on-a-face) when a size changes.

### Formulas

- A formula may use other attributes, the model's variables, numbers, lengths with units, `+ - * /`, brackets, `abs`, `round`, `floor` and `ceil`. Nothing else runs: a formula is only read as arithmetic.
- A bare number is in the unit the model had when the table was first applied (it stays so when the component goes to another model) where it stands for a length: `width - 36`. Where it multiplies or divides it is a plain factor: `2 * 18mm`.
- A number of copies must be a plain number: write `floor(height / 400mm)`, a length divided by a length.
- Compare with `= != < > <= >=`, and choose with `?` and `:`. Examples: `doors = none` hides a door; `finish = oak ? #b08050 : #ffffff` colors it.

A cabinet with shelves: the right side's position along red is `width - 18`, the shelf's size along red is `width - 2 * 18mm`, its copies along blue are an attribute `shelves` with the value `floor(height / 400mm)`, and their spacing is `(height - 18mm) / (shelves + 1)`.

### Options of one copy

Select a copy and click {{ui:Options…}}. A choice is a list; a length or number takes a value or a formula. Only that copy changes, so two copies can have different widths. A box left as it was keeps the usual value.

With size attributes, {{ui:Stretch this copy}} sets them, and the {{ui:Scale}} tool changes them instead of stretching the shapes: pull a side handle of the selected copy and its width changes while the boards keep their thickness. A direction with no size attribute does not change. This applies when one such copy is selected; with more than one thing selected, Scale resizes the shapes as usual.

Attributes are saved in the file and go with a copy when you paste it into another model or keep it under **My shapes** (the [Shapes](topic:shapes) shelf). Changing the table makes every copy with its own values again from it, so changes made by hand inside those copies are lost.

### Limits

- Up to 100 attributes and 500 rules for a component, and up to 500 copies of a part.
- A formula sees the attributes of its own component and the model's variables, not those of another component.
- A part that is itself a component with attributes is sized as a plain part.
- [My objects](topic:my-objects) holds single objects, not components: keep a component under **My shapes**, or copy and paste it.
- Formulas do not set the opening apart from the size: it follows the size attributes (see [the opening](topic:groups-components#a-component-that-cuts-its-own-opening)).

## A component made from a script

A `.scad` script that you import is one component whose values are fields in {{ui:Entity info}}; changing one runs the script again for every copy. See [.scad scripts](topic:scad-scripts).

## Make one copy different

Select the copy and click {{ui:Make unique}} in {{ui:Entity info}} (shown when the component is placed more than once). That copy gets its own definition, named like the original with a new number. Edit it without touching the others.

## Turn a group into a component

Select the group and click {{ui:Make component}} in {{ui:Entity info}}. It gets a new name, such as Component#2, even if you had named the group; type the name again in {{ui:Name}}.

## Explode

Select a group or component and click {{ui:Explode}} (in the toolbar or in {{ui:Entity info}}). Its contents become loose geometry in the place it was, and stick to what they touch. Groups inside it stay groups. What had its color from the group or component keeps it.

## Solid and volume

When you select a group or component, {{ui:Entity info}} shows **Solid: Yes** if its faces close up with no gaps (every edge is shared by exactly two faces) and there are no groups nested inside it. Then it also shows the **volume**. A box, a wall with a window cut through it, and a pulled cylinder are solids; a box with its top erased is not.

## When the last copy goes

Erasing the last copy of a component also removes it from the {{ui:Components}} panel. {{key:Mod+Z}} brings it back.

## Things to know

- Copies of a **group** made with Move share their contents in this build, like component copies do: editing one changes the others. To make one independent, click {{ui:Make component}}, then {{ui:Make unique}}. See [Troubleshooting](topic:troubleshooting#editing-one-group-changed-another).
- A component cuts an opening only when you set it to (see [the opening](topic:groups-components#a-component-that-cuts-its-own-opening)). The {{ui:Shapes}} shelf (see [Shapes](topic:shapes)) has ready shapes, letters, starter models and your own kept shapes. Other components you make yourself, or import them.
- Imported files arrive as a group. Collada files keep their own groups and components inside it.
