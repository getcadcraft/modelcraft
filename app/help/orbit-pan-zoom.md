---
title: Orbit, pan and zoom
summary: Move around the model with a mouse, a trackpad, a touch screen or the keyboard, and jump to standard views.
section: tasks
order: 10
keywords: turning style, free orbit, roll, level view, turntable orbit, upright, around the vertical, float a view, floating view, second view, second monitor, another screen, new window, orbit, pan, zoom, long press, three fingers, two fingers, tap, navigate, camera, view, rotate view, trackpad, touch, pinch, middle button, zoom extents, perspective, parallel, top view, iso
---

You can move the camera at any time, even in the middle of drawing a line or pushing a face: the tool waits where it was.

## With a three-button mouse

| To | Do this |
|---|---|
| Orbit | Drag with the middle button (press the wheel) |
| Pan | Drag with the right button, or hold {{key:Shift}} and drag with the middle button. Pressing or letting go of {{key:Shift}} during a drag switches between orbit and pan |
| Zoom | Turn the wheel. It zooms toward the face under the pointer, or toward the point under it at the depth of the view's center |
| See the whole model | {{key:Shift+Z}} or {{ui:Extents}} |

{{ui:Extents}} fits everything that shows: the model, and the curves, surfaces and solids of the [Surfaces](topic:nurbs-surfaces) panel, whether or not they were added to the model. The standard views below fit the same. A curve or surface hidden in that panel does not count.

Orbit turns the view around the part of the model under the pointer, so that point stays where it is while everything turns around it. Over empty space it turns around the center of the view. Pan keeps the point you grabbed under the pointer.

To always orbit around the center of the view, or to make orbit and pan faster or slower, open {{ui:Settings}} ({{key:Mod+,}}), {{ui:ModelCraft}} tab, **Orbit and pan**. The speeds apply to the mouse, the trackpad, touch and the arrow keys.

A right-click without dragging does nothing; ModelCraft has no right-click menu.

## Without a middle button

Use the camera tools in the toolbar, or the keyboard:

1. Press {{key:O}} (or click {{ui:Orbit}}) and drag with the left button to orbit. Hold {{key:Shift}} during the drag to pan.
2. Press {{key:H}} (or click {{ui:Pan}}) and drag to pan.
3. Press {{key:Z}} (or click {{ui:Zoom}}) and drag up to zoom in, down to zoom out.
4. Press {{key:Space}} to go back to {{ui:Select}}, or press the key of the tool you want next.

The camera tools replace the tool you were using. To look around in the middle of an operation without losing it, use the keyboard instead:

- The arrow keys orbit.
- {{key:Shift}} with the arrow keys pans.

While a drawing tool is in the middle of an operation (after its first click), the arrow keys lock directions instead of orbiting. See [Inference and snapping](topic:inference#lock-a-direction).

## On a trackpad

The easiest way: open {{ui:Settings}} ({{key:Mod+,}}), {{ui:ModelCraft}} tab, and set Scrolling to **Trackpad** (or leave it on "Work it out"). Then swipe with two fingers to orbit, hold {{key:Shift}} and swipe to pan, and pinch to zoom — no camera buttons. See [ModelCraft settings](topic:settings#scrolling-mouse-wheel-or-trackpad).

With Scrolling set to **Mouse wheel**:

:::mac
- **Zoom:** scroll with two fingers, or pinch. Both zoom toward the pointer.
- **Pan:** press with two fingers (a secondary click) and keep the fingers down while you drag. Turn on "Secondary click" in **System Settings**, then **Trackpad**, if two-finger click does nothing.
- **Orbit:** press {{key:O}} and drag with one finger, or use the arrow keys.
- Holding {{key:Ctrl}} while you click may not count as a right-click in ModelCraft, depending on the browser: it can act as a click with {{key:Ctrl}} held instead. Use the two-finger press to pan.
:::

:::windows linux
- **Zoom:** scroll with two fingers. Pinch zooms too where the touchpad driver sends it as a scroll with {{key:Ctrl}}.
- **Pan:** drag with the right button (on many touchpads, press the lower-right corner and drag), or press {{key:H}} and drag.
- **Orbit:** press {{key:O}} and drag, or use the arrow keys.
:::

With Mouse wheel, two-finger scrolling zooms; it does not pan. That is the opposite of many web pages, and it is how the mouse wheel behaves in most 3D modelers.

:::tip
{{key:Space}} picks the {{ui:Select}} tool in ModelCraft. Holding {{key:Space}} and dragging does not pan, as it does in some other apps.
:::

## On a touch screen

:::touch
- **One finger** uses the current tool: **tap** to click, **press and drag** to draw or drag.
- While a drawing tool's finger is down, a **loupe** above it shows what is under the finger, so you can see the endpoint, midpoint or edge it snaps to before you lift.
- **Hold still** for half a second to finish what the tool is doing, as {{key:Enter}} does: a curve, a line chain. With nothing going on, holding still and then dragging the same finger **orbits** until you lift it.
- **Two fingers** dragged together **pan**; **pinch** to zoom. Both work in one gesture.
- **Three fingers** dragged together **orbit**.
- To swap them (two fingers orbit, three pan), open {{ui:Settings}}, {{ui:ModelCraft}} tab, Touch screen.
- Putting a second finger down **cancels** what the first finger started (a rectangle half drawn, a push/pull in progress). Lift your fingers and start again.
- A small bar at the bottom of the view has **Done** ({{key:Enter}}), **Cancel** ({{key:Esc}}) and **Undo**, for when there is no keyboard.
- Snapping and picking reach a little further than with a mouse, and the buttons are bigger, so a finger can hit them.
:::

:::mouse
On a touch screen, one finger uses the current tool (tap to click, hold still to finish, or hold still and drag to orbit), two fingers pan and pinch to zoom, three fingers orbit, and a small bar offers Done, Cancel and Undo.
:::

## Turn the view about the selection

When you work on one small part of a large model, select it and turn the view round it. Open {{ui:Settings}} ({{key:Mod+,}}), {{ui:ModelCraft}} tab, **Orbit and pan**, and tick **Orbit about the selection** (off at the start; it is kept for next time).

With it on and something selected, every orbit turns about the middle of the selection's box, wherever the pointer is: mouse, trackpad, two or three fingers, the arrow keys, dragging the view cube and a 3D mouse. The marker shows the point. With nothing selected, orbit turns as before, about the point under the pointer. Pan and zoom do not change.

## Choose how the view turns

In the lab only: open {{ui:Settings}} ({{key:Mod+,}}), {{ui:ModelCraft}} tab, **Orbit and pan**, and pick from **Turning the view**. It is kept for next time.

| Choice | What a drag does |
|---|---|
| **Upright** (the start) | The vertical stays upright on screen, and the view stops at straight up and straight down |
| **Free** | The view turns about its own sideways and up directions. It goes over the top and on, and a curved drag rolls the horizon |
| **Around the vertical only** | Only the left and right part of the drag counts: the view goes round the vertical axis, and the height and tilt of your eye stay |

The choice applies to the mouse, a trackpad, touch, the arrow keys, dragging the view cube, a 3D mouse and floating views, and it still turns about the point under the pointer or about the selection. With Around the vertical only, the up and down arrow keys do nothing.

**Level view**, in the {{ui:Views}} menu, stands a tilted view upright again without moving your eye or the point you look at. Clicking a face, edge or corner of the view cube levels it too, and so does changing from Free to another choice. A scene saved with a tilted view comes back tilted. The {{ui:Turntable}} keeps the tilt.

## Standard views

1. Click {{ui:Views}} in the toolbar's {{ui:Camera}} group.
2. Choose {{ui:Iso}}, {{ui:Top}}, {{ui:Front}}, {{ui:Right}}, {{ui:Back}}, {{ui:Left}} or {{ui:Bottom}}.

The view turns to that direction and fits the whole model. {{ui:Front}} looks north, along the green axis; {{ui:Top}} looks straight down with north up.

The view cube at the top right of the view does the same in one click, plus edges and corners, a compass ring to turn the model and a home button. See [The view cube](topic:view-cube).

## Perspective and parallel projection

Choose {{ui:Views}}, then {{ui:Perspective}}. A check mark means perspective is on. With it off, the view is a parallel (orthographic) projection: lines that are parallel in the model stay parallel on screen, which is what you want for elevations from {{ui:Front}} or {{ui:Right}}. The status bar says "Perspective." or "Parallel projection."

Each scene remembers whether it was in perspective. See [Save views as scenes](topic:scenes).

## A view in its own window

In the lab only: choose {{ui:Views}}, then {{ui:Float a view}}, to open another view of the model in a window of its own: drag it to a second screen and keep working in the main window. It starts as a copy of what you are looking at, and it follows every edit. In the PRO-cad1 Ribbon layout, {{ui:Float a view}} is on the {{ui:More tools}} tab, in the {{ui:Camera}} panel (scroll the ribbon to the right if it is out of sight).

In that window:

- Drag to orbit, drag with the right button to pan, and turn the wheel to zoom. Hold {{key:Shift}} while you drag with the left button to pan.
- {{ui:Top}}, {{ui:Front}}, {{ui:Right}} and {{ui:Perspective}} look from there and fit the model; {{ui:Zoom to fit}} frames the model from where you are.
- The display style list gives this view its own style (for example {{ui:Wireframe}} while the main view stays {{ui:Shaded}}). {{ui:As the main view}} follows the main window again.
- Type in the name box to rename the view.
- {{ui:Put back}}, or the window's close button, closes it. The {{ui:Views}} menu also lists the open views with {{ui:Put back}}.

A floating view is for looking: you cannot pick or draw in it, and it shows no dimensions or selection marks. Keys you press there, such as {{key:Mod+Z}}, act on the model as in the main window. Up to three can be open at once.

The names, cameras and styles of the open views are saved when you save the model; a view you have put back is not. Opening another model closes the floating views. When you open a model that was saved with them, a line at the bottom of the view offers to open them, because a browser opens windows only when you click. If it opens only one, click again for the rest, or allow pop-up windows for this site. {{ui:Not now}} hides the line.

Floating a view changes none of your settings.

## Preview: only the model

{{key:Shift+W}} (or {{ui:Views}} › {{ui:Preview}}) hides the bars and panels so the view fills the window; orbit, pan and zoom work as before. See [Preview](topic:styles-shadows#preview).

## Floor grid, axes and the turntable

Three more switches sit in the {{ui:Views}} menu. They change how you look at the model; none of them is saved in the file.

- {{ui:Floor grid}} draws a grid of lines on the floor of the drawing axes (the red-green plane), with the two lines through the origin drawn stronger. The lines are 1, 2 or 5 times a power of ten apart, chosen so that about ten fit across the model, and the grid reaches past the model on every side. If you moved the axes ([Move and turn the drawing axes](topic:axes)), the grid moves with them.
- {{ui:Axes}} shows or hides the red, green and blue axis lines. They are on to start with, and a presentation view hides them anyway.
- {{ui:Turntable}} turns the view slowly (15 degrees a second) round the middle of the view, like a part on a turntable, and keeps the distance and the height. Touch the view or press any key and it stops where it is.
