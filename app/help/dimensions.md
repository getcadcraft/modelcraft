---
title: Dimension and resize what you drew
summary: Place dimensions between corners, on arcs and circles, or between two edges; type a new length to resize the model. Retype an edge's length or a group's width, depth and height in Entity info.
section: tasks
order: 85
keywords: dimension, dimensions, resize, change size, edit size, length, width, depth, height, stretch, driving dimension, annotate, measure, after the fact, radius, diameter, angle, angular, arc, circle, R, Ø
---

Sizes in ModelCraft are not fixed once something is drawn. A dimension shows a length on the model, and typing a new length into it resizes the model to match. You can also retype an edge's length, or a group's width, depth and height, in {{ui:Entity info}}.

## Place a dimension

1. Press {{key:D}}, or click {{ui:Dimension}} in the toolbar.
2. Click a corner to measure from. It snaps to corners, midpoints and edges, as drawing does.
3. Click the second corner.

   Or click once on an **edge** (the tip says "On edge") to dimension that whole edge in one click.
4. Move the pointer to where the dimension line should go, and click. You can also type the offset, such as `0.5m`, and press {{key:Enter}}.

   The dimension line stays level for a level edge, unless you are looking at it from the side. For an upright edge it stays in the upright plane that faces you best.

The status bar says "Dimension 4 m." Dimensions show their length in the model's unit and update when you change the unit in the picker.

## Radius, diameter and angle

The same {{ui:Dimension}} tool dimensions round things and angles:

- **An arc:** click the arc. The tip says {{ui:Radius}}. Move the pointer to where the text should go and click: the dimension reads **R 1.5 m**.
- **A circle:** click the circle. You get a **diameter** (**Ø 3 m**) with a line across the circle through its center. Polygons work the same way, with their corners on the circle.
- **The angle between two edges:** click one edge, then click a second edge that meets it at a corner (while you are over it, the tip says {{ui:Angle between the edges}}). Then move into the angle you want, and click. Inside the corner you get the angle between the edges; move to one side and you get the angle beside it (for example 150° instead of 30°). How far from the corner you click sets where the arc goes; or type that distance.

To switch a radius to a diameter or back, select the dimension and choose in {{ui:Show as}} in {{ui:Entity info}}.

**Resizing with them:** type a new radius or diameter right after placing one, or select it later and type. The arc or circle keeps its center and changes size; a face it bounds (a disc, the end of a slot) changes with it. Two things only measure:

- **An angle dimension** never changes the model. To change an angle, rotate the edges with {{ui:Rotate}}.
- **The circle at the end of a cylinder** (a circle you pulled with {{ui:Push/pull}}) cannot be resized from its dimension, because its sides would have to change too. Scale the cylinder instead, about its axis.

## Resize the model with a dimension

Right after placing a dimension, type a new length and press {{key:Enter}}: `6m`, `12'`, `3500` in a millimeter model. The model changes to that size.

Later, at any time:

1. With {{ui:Select}}, click the dimension's text or line. {{ui:Entity info}} says **Dimension** and shows its {{ui:Length}}.
2. Type the new length and press {{key:Enter}}. You can type straight into the value box, or into the {{ui:Length}} box in {{ui:Entity info}}.

### What moves

The second corner you clicked moves, and so does everything beyond it:

- **Both corners on one piece** (a box's width, a wall's height): the side at the moving corner slides out or in, and faces joined to it stretch. A box stays a closed solid, and anything sitting wholly on that side, such as a window component, moves with it.
- **The corners on two separate pieces** (the gap between two boxes): the moving corner's piece moves whole, and the gap changes.
- **The moving corner inside a group or component** that the other corner is not in: the whole group moves.
- **Both corners inside the same group or component**: it is stretched inside. A component changes everywhere it is placed, as editing it always does.

To change which end moves, select the dimension and choose in {{ui:Moves}} in {{ui:Entity info}}:

| Choice | What happens |
|---|---|
| {{ui:Second end}} (the default) | The end you clicked second moves |
| {{ui:First end}} | The end you clicked first moves |
| {{ui:Both ends (centered)}} | Each end moves half the change, so the middle stays put |

### When a resize is refused

ModelCraft changes nothing and says why in the status bar:

- "a face would bend out of its plane": the dimension runs at a slant across the shape. Dimension along an edge, or along red, green or blue.
- "a face would shrink to nothing or turn inside out": the new length is too short for the shape.
- "the end that moves is not on a corner of the model": that end was placed in empty space or on the middle of an edge. Choose the other end in {{ui:Moves}}, or place the dimension on two corners.
- "a length must be above zero".

Every resize is one step: {{key:Mod+Z}} undoes it.

## Retype a size in Entity info

You don't always need a dimension:

- **An edge:** select it. Its {{ui:Length}} in {{ui:Entity info}} is a box you can type into. Typing a length into the value box works too. The end further along red, then green, then blue moves, and what is joined to it stretches. For example, retyping the front bottom edge of a box makes the box wider to the right.
- **A group or component:** select it. {{ui:Width (red)}}, {{ui:Depth (green)}} and {{ui:Height (blue)}} are boxes. Its far side (right, back, top) moves. These are the group's own axes, before any rotation you gave it.

Press {{key:Enter}} to apply, or {{key:Esc}} to put the old value back.

## Dimensions follow the model

A dimension is attached to the two corners it was placed on (an angle: to its corner and the far ends of its two edges; a radius or diameter: to its arc or circle). Move, push/pull or resize the geometry, and the dimension follows and shows the new length. It stays attached when you make the geometry into a group or component.

If an end was placed somewhere that isn't a corner (on a face, or in empty space), or its corner is erased, that end stays where it was. The dimension still measures, but it can only resize from its other end.

## Leader text (0.14, in the lab)

A leader text is a note with an arrow pinned to a point, for saying what a thing is.

1. Choose {{ui:Leader text}} beside {{ui:Dimension}}, or press {{key:K}}.
2. Click the point the note is about. It snaps like a dimension does.
3. Click where the words should go, type them and press {{key:Enter}}. {{key:Esc}} cancels.

The line, the arrow and the words show in the view, with the words facing you at the same size as dimension text. The arrow end is attached to the corner you clicked, like a dimension end: move, push/pull or resize the model and it stays on that corner, and the words keep their distance from it.

- **Change the words:** double click them, or retype them in {{ui:Entity info}}.
- **Move the words:** drag them. The arrow end stays where it is.
- **Move the arrow end:** drag it. It snaps to a new point and the words stay put.
- **Arrow, dot or none:** choose the end mark in {{ui:Entity info}}.
- **Remove:** select it and press {{key:Delete}}.

Every change is one undo step. Leader texts are drawn on {{ui:Export}}, {{ui:PDF of the view}} and {{ui:Print the view}}, and they are saved in the `.modelcraft` file; an older ModelCraft opens the file without them.

Not built yet: several lines of words with formats, several arrows from one note, text styles, and leaders or dimensions brought in from other modelers' files.

## Keep a size on screen

A pinned size is a note, not a dimension: it never changes the model. To keep a group's or component's size in view while you work on something else:

1. Select the group or component. {{ui:Entity info}} shows {{ui:Width (red)}}, {{ui:Depth (green)}} and {{ui:Height (blue)}}, each with a pin button beside it.
2. Click the pin beside a size. The button stays pressed, and a thin line with end ticks and the size in your units is drawn along that side of the object.
3. Click empty space. The size stays. Move, turn, scale or edit the object, or undo: the size follows and reads the new value. A turned object reads its true size along its own side.

- Click the pin again to take the size off. Pinning and unpinning are undo steps.
- Click the number to select the object.
- {{ui:Pinned sizes}} in the {{ui:View}} menu turns every pinned size off and on (on by default; this is how you look at the model, kept for this session).
- Nothing snaps to a pinned size, and it is not exported to other formats.
- Pins are saved in the `.modelcraft` file only for objects that have them; an older ModelCraft opens the file without them. A copy of a pinned object starts unpinned. Objects that are hidden, or on a hidden tag, show no pinned size.

Not built yet: pinned angles, and a pinned size of one face or edge.

## Dimensions from an imported model

Importing a `.skp` file brings its linear dimensions and text labels in, attached to the corners they measure. See [Import SketchUp files](topic:import-sketchup-files).

## Dimensions behind the model

Dimensions and leader texts are normally drawn over everything, so you can always read them. To have the model hide them, open {{ui:Model info}}, choose {{ui:Precision and text}}, and set {{ui:Dimensions behind the model}} to {{ui:Hide}}. The default is {{ui:Show}}. The choice is saved in the `.modelcraft` file.

With {{ui:Hide}} on:

- The parts of a dimension line, extension line, arc or leader that the model covers are not drawn, and neither is a tick, arrow or dot whose end is covered.
- The figure or the words are drawn when their spot is in the clear, and not otherwise. The spot is the middle of the words, so a box of text next to an edge can overlap the model a little.
- A dimension is not hidden by the faces it measures.
- Clicking where a hidden part would be picks the model. A **selected** dimension is drawn whole, so you can edit it.
- Hidden objects, objects on a hidden tag, guides and what a section cut takes away hide nothing. The filled face of a cut does hide what is behind it.
- {{ui:Wireframe}}, {{ui:X-ray}} and the red and cyan 3D view show through, so nothing hides there.
- {{ui:Export}}, {{ui:PDF of the view}} and {{ui:Print the view}} show what the view shows.

While you turn or move the view, the last result is kept; it is worked out again as soon as the view rests. With very many dimensions on a very heavy model, any that could not be worked out in time are drawn whole.

Not built yet: drawing the hidden parts dashed, and choosing for one dimension alone.

## Remove dimensions

- One dimension: select it and press {{key:Delete}}, or click it with the {{ui:Eraser}}.
- All dimensions: with nothing selected, click {{ui:Delete all dimensions}} in {{ui:Entity info}}.

Dimensions are saved in the `.modelcraft` file. They are not exported to other formats, which carry only the 3D model. A file with dimensions still opens in an older ModelCraft, without them.
