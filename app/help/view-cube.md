---
title: The view cube
summary: Click a face, edge or corner of the cube in the corner of the view to look from there, drag it to orbit, turn the compass ring, step around a face-on view, and go home.
section: tasks
order: 11
keywords: view cube, viewcube, cube, compass, north, home view, standard views, top, front, right, iso, corner, edge, orbit, rotate view, axis icon, corner indicator, navigation
---

The view cube sits at the top right of the 3D view. It turns with the view, so it always shows which way you are looking: {{ui:Top}} is up, {{ui:Front}} faces south (you look north, along the green axis, when you look at it), {{ui:Right}} faces east (red axis). It stays see-through until you point at it.

## Look from a side, an edge or a corner

1. Point at the cube. The part under the pointer lights up: the middle of a face, an edge (it lights on both faces that share it) or a corner (on all three faces).
2. Click it. The view turns to look from there, keeping the same middle and zoom.

There are 26 places to click: 6 faces ({{ui:Top}}, {{ui:Bottom}}, {{ui:Front}}, {{ui:Back}}, {{ui:Left}}, {{ui:Right}}), 12 edges and 8 corners. A corner gives the classic three-quarter view; an edge looks halfway between two faces.

Clicking {{ui:Front}} is the same as {{ui:Views}}, {{ui:Front}} in the toolbar, without the zoom to fit. {{ui:Views}} still zooms to the whole model.

## Orbit by dragging the cube

Drag the cube to turn the view, the same as orbiting in the view itself. A drag is never taken as a click, so you can grab the cube anywhere.

## The compass ring

The ring under the cube carries N, E, S and W.

- **Drag the ring** to turn the model about the vertical axis, as if it stood on a turntable. The ring follows the pointer.
- **Click a letter** to look from that side, keeping how steeply you look down. In a view from straight above, the letter you click goes to the bottom of the screen.

## Face-on views: arrows

When you look straight at a face, small arrows appear round the cube:

- The four **triangles** bring the face on that side to the front: the triangle above the cube shows the face that was at the top, and so on.
- The two **curved arrows** at the top right turn the picture a quarter turn clockwise or counter-clockwise, without changing which face you look at. Use them to turn a plan so that a long wall runs across the screen.

## Home

The house button at the top left of the cube goes back to the three-quarter {{ui:Iso}} view and fits the whole model in. {{key:Home}} does the same while the cube has the keyboard focus.

## With the keyboard

{{key:Tab}} to the cube, then:

| Key | Does |
|---|---|
| {{key:left}} / {{key:right}} | choose a side, edge or corner round the cube, in eighth-turn steps (screen readers say which) |
| {{key:up}} / {{key:down}} | choose a higher or lower one, up to {{ui:Top}} or down to {{ui:Bottom}} |
| {{key:Enter}} or {{key:Space}} | look from the one chosen |
| {{key:Shift+left}} / {{key:Shift+right}} | turn the view a quarter turn about the vertical axis |
| {{key:Home}} | the home view |
| {{key:Esc}} | leave the cube |

Keys pressed on the cube stay with the cube: they do not start ModelCraft tools.

## Put the cube where you want it

Rest the pointer on the cube: a small dotted grip shows at its top edge. Drag the grip to move the cube anywhere in the view. Near a corner, the middle of an edge or an edge (within about 24 px) it snaps there with the usual margin; anywhere else it stays free. Dragging the cube itself still turns the view, and a click still picks a side. The axis icon stays where it is; drop the cube on it and the two swap sides.

The place is kept as a fraction of the view, so it holds when the window changes size and the cube never leaves the view. Each view of a split window uses the same place, and this browser remembers it.

When a card or a button lies where the cube sits, such as the [guided first model](topic:getting-started#let-modelcraft-guide-your-first-model) in a narrow window, the cube steps aside to the nearest free place and goes back when there is room again; your own place is kept. With no free place left, it goes under the card until you close the card. The axis icon does the same.

With the keyboard: Tab to the grip, press {{key:Enter}} to start moving, use the arrow keys ({{key:Shift}} for bigger steps), then {{key:Enter}} to drop the cube or {{key:Esc}} to cancel.

To put it back, double-click the grip or press **Reset place** (it shows while the cube is off its corner). Choosing the cube at the top or the bottom in {{ui:Settings}} also puts it in that corner and clears the free place.

## Axis icon or nothing instead

Open {{ui:Settings}} ({{key:Mod+,}}), the {{ui:ModelCraft}} tab, and set **Corner indicator** to {{ui:View cube}} (the start), {{ui:Axis icon}} (a small X, Y, Z marker at the bottom left: X red, Y green, Z blue) or {{ui:None}}. This browser remembers the choice. See [ModelCraft settings](topic:settings#corner-indicator).

:::note
ModelCraft has no roll: away from straight-down and straight-up views, up on the screen is always up in the model. The cube and the curved arrows can turn a plan view; they cannot tip a side view onto its edge.
:::

## Views side by side

{{ui:View}}, {{ui:Views side by side…}} shows two, three or four views at once. The first is the one you work in. Each of the others has its own list (top, front, right and so on, or the same as the main view) and a {{ui:Linked}} switch: a linked view follows the main view's center and zoom; an unlinked one you turn by dragging, slide with the right button and zoom with the wheel. {{ui:Own window}} shows a view in a window of its own. Give a set a name and press {{ui:Save}} to use it again; sets are kept in this browser.
