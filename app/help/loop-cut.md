---
title: Add a band of edges with Loop cut
summary: Cut a ring of faces with a new loop of edges, such as the rings on a cylinder, so each band can be pushed, pulled or scaled.
section: tasks
order: 34
keywords: loop cut, edge loop, ring, band, bands, cylinder, rings, groove, add edges, cut faces, split faces, slide, number of cuts, plug
---

{{ui:Loop cut}} adds a real loop of edges across a ring of four-sided faces. Use it where you need a band to work on: the insulating rings of a plug on a cylinder, a stripe round a column, a groove along a box.

## Cut a ring

1. Open the group or component that holds the shape (double-click it), then click {{ui:Loop cut}} in the toolbar.
2. Point at an edge, or at a face: the tool takes the edge of that face nearest the pointer. A line shows where the cut will run through the ring of faces around it.
3. Slide along the edge to place the cut. Near the middle it snaps to exactly half. Turn the mouse wheel for more cuts: they split the edge into equal parts.
4. Click. The cut is one undo step, and the new edges are left selected.

On a cylinder you pulled up from a circle, point at the side. The seams between its sides are smooth edges that cannot be pointed at, so pointing near a seam stands for it, and the ring runs all the way round.

## Type it exactly

With the pointer over an edge (or one edge selected), type in the value box and press {{key:Enter}}. It cuts at once:

| Type | What it does |
|---|---|
| `40%` | One cut at that share of the edge, measured from the end nearer the pointer |
| `12mm` | One cut that far from the nearer end (a plain number is in the model's unit) |
| `3s` | Three cuts, in equal parts. The number stays for the next cuts, until you type `1s` |
| `/4` | Four equal parts, which is three cuts |

Every edge of the ring gets the same share, so on edges of different lengths the distance holds for the one you pointed at.

## Work on the bands

The new edges are hard edges, so the faces between them are bands of their own. Click {{ui:Push/pull}} and pull a band face out, or leave the new edges selected and use {{ui:Scale}} or {{ui:Move}}: scaling the loop of a cylinder about its axis makes a ring that stands out (or a groove, below 1), and moving it slides the ring along.

## What counts as a ring

The cut runs through each four-sided face that is flat and has no hole, by the edge opposite the one it came in by, until it reaches a face with more or fewer sides (the end of a cylinder), or comes back to where it began. An edge between faces of other shapes has no ring, and the tip says so. A mesh object is cut in the Mesh workspace instead, where {{ui:Loop cut}} is among its tools.

See also [Push and pull faces into solids](topic:push-pull), [Divide an edge or curve into equal parts](topic:divide), [Type exact sizes in the value box](topic:value-box) and [Edit a mesh in the Mesh workspace](topic:mesh-edit).
