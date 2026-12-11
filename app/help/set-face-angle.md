---
title: Set a face's angle
summary: Turn a flat face about one of its edges to an angle or a pitch, with the faces next to it staying joined, with the Set face angle tool.
section: tasks
order: 34
keywords: face angle, set angle, roof pitch, pitch, slope, tilt a face, lean a face, hinge, 4 in 12, percent slope, draft angle, turn a face
---

{{ui:Set face angle}} turns a flat face about one of its own edges, the **hinge**. Every face next to it keeps its own plane and grows or shrinks to meet the turned face, so the solid stays closed and nothing folds. A roof slope gets a new pitch and the gable ends, the ridge and the other slope follow. The side of a box leans and its top stays level.

(Move and Rotate of a face do something different: the faces next to it stretch and fold. See [Move and copy](topic:move-copy).)

## Turn a face

1. Click {{ui:Set face angle}} in the toolbar (or select a face first, then click it).
2. Click a flat face. The lowest edge of the face is offered as the hinge and drawn bold. The value box shows the face's angle from level.
3. To use another edge, point at it and click. Otherwise click anywhere to start turning.
4. Move the pointer: the face turns about the hinge, in whole degrees, and the value box shows the angle from level. Click to set it.

It is one undo step. {{key:Esc}} cancels.

## Type an angle or a pitch

After you have picked the face, type in the value box and press {{key:Enter}}:

| Type | Means |
|---|---|
| `45` or `45°` | 45 degrees from level |
| `6 in 12` or `6:12` | a pitch: 6 up for every 12 across, 26.57° |
| `25%` | 25 up for every 100 across, 14.04° |
| `+10` or `-10` | turn 10° more, or 10° less, than now. A plus turns toward the side the face faces |

An angle from level is from 0° to 90°. To lean a face past upright, type a change with a sign. A hinge that is not level has no single "angle from level" across it: pick a level edge, or type a change.

An upright side face, typed 80, leans inward (its top gets shorter).

## When it is refused

A turn that would make a face next to it vanish, turn inside out or cross itself, or the solid pass through itself, is refused, and the tip says which face stops it. Nothing changes. Also refused: a curved (soft) edge round the face or at its corner, a neighbor that is not flat, planes that never meet, and a neighbor lying in the same plane as the face (erase the edge between them first).

## Things to know

- Angles are worked in double precision. A point counts as on a plane within 10 micrometers.
- A face with a hole: the hole's corners are held by the walls round the hole, and move in the turned plane with them. Faces with holes are not yet checked on many shapes.
- Inside a group, level means level in the group's own space. Open the group first (double-click it).
- Several faces turned to one pitch at once, and a pitch kept as a value you edit later, are not built.
