---
title: Nodes: build a model by wiring
summary: Wire numbers into points, points into curves, curves into surfaces. Change a number and everything downstream rebuilds. Every node is also a line of CraftScript, and the graph is saved in the file.
section: tasks
order: 107
keywords: nodes, node editor, drag, handles, arrows, gizmo, move a point, visual scripting, parametric, graph, wires, ports, free-form, freeform, nurbs, loft, extrude, revolve, circle, curve, surface, series, range, random, list, repeat zone, loop, iterate, iteration, feedback, passes, tolerance, relax, grow, script, craftscript, grasshopper, stop, cancel, progress, working out, long solve, cores, frozen
---

The **Nodes** editor builds geometry by wiring boxes together. Each box (a node) does one small job: make a number, a point, a circle, a loft. You connect the result of one to the input of the next, and the model follows when you change a number at the start.

Open it from the right-hand panel: {{ui:Nodes}} › {{ui:Nodes…}}. A file that already has a graph opens it by itself. It is a window over the 3D view: drag its title bar to move it, drag its corner to resize it.

## Wiring

1. Pick a node from the list on the left (type in the search box to narrow it, <kbd>Enter</kbd> adds the first match). It appears in the middle of the canvas.
2. Drag from a round **output** dot on the right of one node to a round **input** dot on the left of another. The dot turns green when it fits and red when it does not; point at it for the reason.
3. An input with nothing connected shows a box for a typed value. Type a number and press <kbd>Tab</kbd>: the result rebuilds.
4. The small circle in a node's title bar is its **eye**. A node with the eye on is drawn in the 3D view, as lines for curves, shaded for surfaces, dots for points.

Drag a node by its title bar. Drag the background to pan, turn the wheel to zoom. <kbd>Delete</kbd> removes the selected node. {{ui:Tidy}} arranges the nodes in columns, {{ui:Fit}} brings them all into view, {{ui:Undo}} and {{ui:Redo}} step through your edits.

## Drag in the 3D view

A node with its eye on, once you select it (click its title bar), has arrows in the 3D view for the values you typed:

- A **Point** has three arrows, one for each of x, y and z.
- A point setting of another node, such as a circle's center or a line's ends, has the same three arrows.
- A **Circle**, **Arc**, **Point on a circle** or **Sphere solid** has an arrow for its radius; a **Cylinder solid** has one for its radius and one for its height.
- An **Offset surface** has an arrow for its distance, and a **Box solid** one for each side of its size.

Drag an arrow and the number in the node and everything downstream follow. The value moves in round steps that get finer as you zoom in; hold <kbd>Shift</kbd> to drag freely. A radius or height stops at 0.001 mm. Let go to keep the value, or press <kbd>Esc</kbd> while dragging to put it back. {{ui:Undo}} in the Nodes window takes back a whole drag in one step.

A value that comes in on a wire has no arrow: change it where it starts. Directions, angles and fillet radii have no arrow either: type them in the node. Where a node runs once for each item of a list, or inside a Repeat zone, the arrow stands at the first item. Select nothing (click the background of the Nodes canvas) or close the window and the arrows go away. Turning, panning, zooming and picking work as usual; only a press on an arrow drags it. A solid is not drawn by itself: wire it into **Solid to mesh** and switch that node's eye on to see it change, with the solid node's own eye on for its arrows. An arrow that points straight at you is hidden: turn the view a little.

## Types and units

Ports have a type: number, yes/no, point, vector, curve, surface, mesh, solid, or "geometry" for any of those. A point can feed a vector input and back. Numbers carry a unit: a **length** is in millimeters and an **angle** is in degrees. A length cannot feed an angle, and a length times a length (an area) is refused, so a wrong wire is stopped when you make it.

A square dot is a **list**. When a list reaches a single-value input the node runs once for each item, and its result becomes a list. The shorter list repeats its last item. For example, a **Series** of heights into **Move** makes a stack of copies.

## Solids and Booleans as nodes

The **Solids** group makes closed bodies from the same exact surfaces as the Surfaces panel: **Box solid**, **Cylinder solid** and **Sphere solid** (sizes in mm), **Union**, **Subtract** and **Intersect** (the second solid is taken from the first; the tolerance is how far the solid engine's triangles may be from the exact surfaces), **Fillet between faces** (the faces by their number in the solid, 1 for its first; a radius and, above 0, a radius at the end), **Solid volume** (mm³) and **Solid to mesh** (to see or bake it). A solid has its own port type: a point or a number cannot be wired into a solid input, and the dot stays red. The Boolean and Fillet nodes use the program's own solid engine, loaded the first time the editor opens.

## Repeat a part of the graph

A **Repeat zone** runs some of your nodes many times, and each pass starts from what the pass before made. Use it to stack treads into a stair, turn each floor of a tower a little more than the one below, grow a shape step by step, or nudge a set of points until they settle.

1. Pick {{ui:Repeat zone}} from the list. Two nodes appear, **Repeat zone start** and **Repeat zone end**, inside a tinted frame.
2. Wire what you want to begin with into the start's {{ui:Value 1}}, and type how many passes in {{ui:Count}} (0 to 1000).
3. Wire the start's {{ui:Value 1}} output through your nodes, and the result into the end's {{ui:Value 1}}. The nodes in between are the zone. What reaches the end is fed back to the start for the next pass.
4. Take the results from the end. {{ui:Value 1}} is the last pass; {{ui:All 1}} is a list with the result of every pass. Switch on the end's eye to see them.

For example, a **Point** through **Move** by (0, 0, 200) with a count of 5 gives five points 200 mm apart in {{ui:All 1}}, the last at 1000 mm. Point at the end's read-out to see what each pass made.

Up to four values can go round together ({{ui:Value 1}} to {{ui:Value 4}}), and the start's {{ui:Pass}} output is the number of the current pass, from 1. A value that does not change from pass to pass, such as a step length, can be wired straight into a node inside the zone.

### Stop when it settles

Type a number above 0 in the end's {{ui:Tolerance}} and the zone stops as soon as the largest change between two passes is below it. It measures numbers (the difference) and points (the distance); curves, surfaces and other shapes are not measured. 0 turns it off.

The end says what ended the run: the count, the tolerance, or a size limit. The limits are 1000 passes, 20,000 node runs in one zone (passes times the nodes inside it), and 100,000 values kept in the lists of passes.

### What a zone does not allow

- A node inside the zone cannot feed a node outside it. Take the value out through the Repeat end. To put one more node between two steps, wire it into the end first, then feed it.
- A zone cannot sit inside another zone. One zone can follow another.
- A Repeat start and end work as a pair. If you delete one of them, delete the other and add a new zone.

In {{ui:Script}} view the zone is a `for` loop. Keep its `% zone` and `% loop` comments: they are how the script is read back into the zone. A version of the program without Repeat zones opens the rest of the graph and says it left out two items; if it saves the file again, the zone is gone.

## Errors

A node that cannot do its job says why under its name, in red ("The radius must be above zero."), and the nodes after it wait. The same message is a Problem in the Problems panel, so you can find it from there.

## Long solves

A graph that takes a while keeps the window free. After a moment a line appears at the bottom of the Nodes window, such as **Working out: 12 of 40 nodes**, with the current pass while a Repeat zone runs, and a {{ui:Stop}} button. <kbd>Esc</kbd> stops too.

- A stopped solve changes nothing: the model and the read-outs stay at the last finished result, and the line says so. Press {{ui:Work out again}}, or make any edit, to start again.
- Editing while a solve runs stops it and starts with your change. While you drag an arrow in the 3D view, each running solve finishes before the next one starts.
- {{ui:Cores to use}}, in the window's top bar, sets how many processor cores may share the work. It starts at every core your computer has but one, 16 at most; a lower number you choose is kept. With 2 or more, slow nodes, the solid nodes among them, are worked out in the background, side by side when they sit on separate branches. A node that has not run yet is judged by its kind and the size of what goes into it. Each core that is busy needs memory of its own, so choose fewer if your computer runs short. With 1, everything is worked out in one place. The results and the Problems are the same either way. The setting is remembered on this device; a computer with two cores or fewer does not show it.
- A node that is being worked out in the background stops at once, even in the middle of one large Boolean. A step that is worked out in the window itself (with 1 core, a step judged to be quick, or a Boolean when the background could not load the solid engine) stops only between nodes, list items and Repeat passes. One very large step splits over no more than one core, and drawing a very large result still happens in the window.

## Every node is a line of script

Press {{ui:Script}} to see the graph as CraftScript: one line per node, such as `n3 = nd_circle(n2, n1, [0 0 1]);`. Edit the text and press {{ui:Make the graph from this script}} to bring it back as a graph. The same `nd_` functions work in a CraftScript in PartCraft, so a graph can be run, looped or tested there. Random numbers always take a **seed**, so the same graph gives the same result on every computer.

## Saved with the file

The graph is saved in the model file. The nodes make curves, surfaces and meshes of their own: they do not change the model's faces until you ask.

## Bake to model

Switch on the eye of a node that makes a surface or a mesh, then press {{ui:Bake to model}} in the Nodes window. Each shown surface or mesh becomes a group of faces in the model, in meters, that you can edit like any other. It is one undo step. The graph stays, but the copy no longer follows it: change a number and bake again for a new one. Points and curves are not solids, so they are left out, and the message says how many.
