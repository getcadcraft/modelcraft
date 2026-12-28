---
title: Rotate and scale
summary: Turn things about a point by clicking or by typing degrees, and resize them evenly by a factor.
section: tasks
order: 60
keywords: scale grips, stretch, non-uniform, per axis, flip, mirror, mirrored copy, flip along, rotate, turn, angle, degrees, protractor, scale, resize, enlarge, shrink, factor, uniform scale, scale each, random size, gradient, vary an array, pivot, turning point, origin of rotation, position, coordinates, place by numbers, rotate about a typed point, hinge, turn about an edge, turn about a diagonal, axis
---

## Rotate

{{ui:Rotate}} ({{key:Q}}) turns the selection about a center point. It takes three clicks: the center, a starting direction, and the end direction.

1. Select what you want to turn. If nothing is selected, Rotate takes the thing you click first.
2. Press {{key:Q}}. A ring follows the pointer, showing the plane you will turn in.
3. Click the center of rotation, or type it as `[x,y,z]` and press {{key:Enter}}: `[0,0,0]` is the origin. With a selection made, the typed point works like a click there; inside an open group the numbers are the group's own.
   - On the ground or in empty space, the ring lies flat (blue): the turn is about a vertical axis, like turning a building on its site.
   - On a face, the ring lies in that face's plane: the turn is about the face's own direction. Click on a wall to turn something about a horizontal axis.
4. Click a point that sets where the angle starts, for example along an edge of the thing you are turning.
5. Move the pointer around the center. The angle shows in the tip and in the value box ({{ui:Angle}}). It clicks into steps of 15° when you get close to one.
6. Click to finish, or type the angle in degrees and press {{key:Enter}}: `90`, `45`, `-30`.

   Positive angles turn counterclockwise, seen from the side the ring faces.

Press {{key:Ctrl}} (or {{key:Alt}}) while you rotate to turn a **copy** and leave the original where it is, as with Move; the tip says whether copy is on, and pressing the key again turns it off. Type `3x` straight after a rotated copy for more copies around the same center, or `/3` to divide the angle.

With {{ui:Arrays made with Rotate and Move stay live}} turned on ({{ui:Settings}} › ModelCraft; off at the start), a typed count after copying one group or component makes an [Array modifier](topic:modifiers#on-a-group-or-a-component) around an axis instead of separate copies: rotate a copy by 30°, type `11x`, and the group holds 12 copies 30° apart, still editable. The turn has to be about the group's own red, green or blue axis; if it is not, you get separate copies and a message saying so.

Like Move, rotating part of connected geometry twists the faces attached to it. Group things first to turn them whole.

:::note
The tip says arrow keys pick the rotation axis, but in this build they orbit the view instead before the first click. To choose the axis, click the center on a face that faces the way you want. See [Not built yet](topic:not-built-yet).
:::

### A turning point you type

Select one group or component and open {{ui:Entity info}}. Under the sizes, {{ui:Position}} shows:

- {{ui:Pivot X}}, {{ui:Pivot Y}}, {{ui:Pivot Z}}: the object's turning point. It starts at the middle of the bottom of the object's box, and a small cross marks it in the view. Type a value to move the point; the object stays where it is.
- {{ui:Position X}}, {{ui:Position Y}}, {{ui:Position Z}}: the same point, read as the place of the object. Type a value and the object moves so that its turning point lands there.
- {{ui:Turn by}}: type an angle in degrees (`90`, `-30`), choose {{ui:Blue}}, {{ui:Red}} or {{ui:Green}}, and press {{ui:Turn}} or {{key:Enter}}. The object turns about the cross.
- {{ui:Reset pivot}}: shown once you have set a point; it goes back to the middle of the bottom.

Lengths may be below zero, and the numbers are in the axes of the group you are working in. The point belongs to that one placement: it moves, turns and scales with it, a copy keeps it, two placements of a component each have their own, and it is saved with the model. Retyping the object's width, depth or height does not move the point. A mesh has no Position block, and an object in a locked Outliner folder shows it read only.

The cross shows while that one object is selected and no tool is drawing its own marks on the view. It is left out of saved pictures. A positive angle in {{ui:Turn by}} turns counterclockwise, seen looking back along the axis (for blue, from above). Each value you type is one undo step.

A turning point you have set stays marked when the object is not selected, with a small faint cross, so you can see which objects turn about a point of their own. Only the groups and components of the open group are marked (up to 500), not objects nested inside them; hidden objects are not marked. The faint cross cannot be clicked: a click goes to what is behind it. It is not in saved pictures, rendered pictures or exported files. {{ui:Views}} › {{ui:Turning point markers}} turns the faint crosses off; the choice lasts while the page is open.

For example, to stand the corner edge of a 200 × 100 × 10 mm plate at X 500: make the plate a group at the origin and select it, type `0` in {{ui:Pivot X}} (the cross moves to the middle of the left edge; the plate stays), then type `500` in {{ui:Position X}}.

### Turn about a point and axis you choose

Beside the value box, the {{ui:Axis}} choice appears while Rotate is the tool. It sets where the turn's axis comes from. The turn always goes through the center you click.

- {{ui:Auto}}: as before: the arrow-key lock, the face under the center, or the blue axis.
- {{ui:Edge}}: after the center, click a straight edge. The axis runs along that edge. To swing a lid about its hinge, click the hinge's corner as the center, click the hinge edge, click a starting direction, then type `90`.
- {{ui:Two points}}: after the center, click a second point. The axis is the line from the center to it, so a turn about a diagonal needs two corners.

Typed angles and the copy key ({{key:Ctrl}}) work the same in every choice. Changing the choice cancels a turn that is under way. The choice stays until you change it, and it is not saved with the model.

### Drag the turn ring

Once the center (and, with {{ui:Edge}} or {{ui:Two points}}, the axis) is set, a ring appears in the plane square to the axis, with a small grab point on it. Press on the grab point and drag round the ring: the selection turns about the axis, the value box shows the angle as you go, and letting go finishes the turn as one undo step. The angle moves in 15° steps; hold {{key:Shift}} to turn by any angle. {{key:Ctrl}} or {{key:Alt}} held at the press turns a copy, and `3x` or `/3` afterwards makes more copies, as with the clicks.

The three-click way still works: click a point anywhere else instead of the grab point, then click again or type the angle. Dragging on the ring does not orbit the view. If you look at the ring edge-on, the angle follows the pointer's turn on the screen instead, so the turn stays steady.

## Scale

{{ui:Scale}} ({{key:S}}) resizes the selection. Select what you want to resize first, then press {{key:S}}: small squares (grips) appear on the corners, the edges and the middles of the sides of its box.

### Stretch or scale with the grips

- A **corner** grip scales evenly in every direction, about the opposite corner.
- The grip in the middle of a **side** stretches along that direction only, about the opposite side: make a box longer without making it taller.
- The grip in the middle of a **box edge** stretches in the two directions across it.
- Hold {{key:Ctrl}} when you click a grip to scale about the middle of the box instead.

Click a grip, move the pointer, and click again; or click the grip and type a factor (`2` doubles, `0.5` halves) and press {{key:Enter}}. To give each direction its own factor, type three, for red, green and blue: `2,1,0.5`. Inside an open group, the directions are the group's own.

### Scale about any point

Click anywhere other than a grip to scale evenly about a point of your own. It takes three clicks:

1. Select what you want to resize. If nothing is selected, Scale takes the thing you click first.
2. Press {{key:S}}.
3. Click the point that stays put (not on a grip), for example a bottom corner.
4. Click a reference point. Its distance from the first point counts as 1×.
5. Move the pointer toward or away from the first point. The factor shows in the tip and in the value box ({{ui:Scale}}).
6. Click to finish, or type a factor and press {{key:Enter}}: `2` doubles the size, `0.5` halves it.

### Scale to an exact size

To make something an exact length, work out the factor: new length divided by current length. In the three-click mode the value box does arithmetic, so type `4.2/3.6` to make a 3.6 m wall 4.2 m long. A grip's value box takes plain numbers only: work the factor out first (4.2 divided by 3.6 is about 1.1667). Select the edge first to read its current length in {{ui:Entity info}}.

### Fix an import that came in the wrong size

OBJ files have no unit, so a model drawn in millimeters comes in 1000 times too big. Select the imported group, press {{key:S}}, click a corner grip, and type `0.001` and press {{key:Enter}}. For a model drawn in inches, type `0.0254`.

## Things to know

- Scaling about a point with the three clicks is uniform. To stretch in one direction only, use a side or edge grip (see above).
- Scaling a group or component changes the copy you scaled; other copies of a component keep their size.
- Press {{key:Esc}} before the last click to cancel.

## Scale each

When forty trees, fins or tiles made with an array look too alike, select them all and open {{ui:Scale each…}} (Tools menu, or search for it). Every selected group, component or closed solid is resized about its own point, not about one point for the whole selection.

1. Select the objects. Loose faces that are not a closed solid are left out, and the dialog says how many.
2. Open {{ui:Scale each…}} and choose how: {{ui:The same factor}}, {{ui:Random between two factors}} or {{ui:Gradient}}. A factor can be `1.2`, `120%` or `+20%`.
3. For random, type the two factors and a seed. The same seed always gives the same sizes; {{ui:New seed}} gives others. For a gradient, choose where it runs: from one end of the selection to the other, along red, green or blue, or away from the middle (smallest in the middle).
4. Choose {{ui:All three directions}} or {{ui:Height only}}, and what stays put: the object's middle, the middle of its base (it keeps standing on the ground) or its own origin.
5. The sizes show as you change the fields. {{ui:Cancel}} puts everything back; {{ui:Scale each}} keeps it as one undo step.

A component is resized only where you scaled it: its other placements and the component itself stay as they are. A turned object is scaled along the open group's axes, so it can come out sheared.

## Flip

{{ui:Edit}} › {{ui:More}} › {{ui:Flip along red}}, {{ui:Flip along green}} or {{ui:Flip along blue}} mirrors the selection in place, through the middle of its box: a left-hand stair becomes a right-hand one. Faces keep facing out, and a group or component is mirrored as a whole (its insides are not rewritten).

{{ui:Flipped copy along red}} (and green, blue) leaves the original where it is and puts a mirrored copy beside it, across the far side of the selection's box: the other door of a pair, the other wing of a building. Loose geometry touching there joins the original, as touching geometry always does; make the original a group first to keep them apart.

Inside an open group, red, green and blue are the group's own axes.

To mirror shapes across one chosen shape instead of across the middle of the whole selection, use {{ui:Mirror across one shape…}} in the [Beginner style](topic:beginner#mirror-across-one-shape).

:::note
A ready shape from the Shapes shelf has its own size handles. With {{ui:From the middle}} on in the Shapes panel, they and the typed sizes keep the middle of the shape in place, also up and down. See [Resize from the middle](topic:beginner#resize-from-the-middle).
:::
