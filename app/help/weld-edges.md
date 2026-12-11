---
title: Weld edges into one curve
summary: Join lines and arcs that meet end to end, so one click selects the whole outline, and break it apart again.
section: tasks
order: 36
keywords: weld, weld edges, join lines, join segments, polyline, one curve, outline, trace, explode curve, path, follow me
---

{{ui:Weld edges}} and {{ui:Explode curve}} are in the lab build.

A traced outline or a path made of several lines is easier to work with as one curve: one click selects all of it, ready for [Follow me](topic:follow-me).

## Weld

1. Select the edges. Hold {{key:Ctrl}} to add one at a time, or drag a box round them.
2. Choose {{ui:Edit}} › {{ui:More}} › {{ui:Weld edges}} (also in the right-click menu). In the PRO-cad1 Ribbon layout it is on the {{ui:More tools}} tab, in the {{ui:Edit}} panel, with {{ui:Explode curve}} beside it.

Edges that meet end to end become one curve; separate chains become one curve each, and a chain that closes on itself becomes a closed curve. An arc or curve you include is taken whole.

## Where lines branch

If three or more of the selected edges meet at one point, ModelCraft does not guess which way the curve should go: the edges joined to that point are left as they are, the message counts the branching points and they are marked in the view until you move the pointer. Select just one way through and weld again.

## Take it apart

Select the curve and choose {{ui:Edit}} › {{ui:More}} › {{ui:Explode curve}}. Each segment selects on its own again.

## What to know

- Welding only groups edges. Nothing moves, faces stay as they are, and Push/pull works on the outline as before.
- A welded arc or smooth curve becomes part of the new curve: it no longer has its own radius or editable points. Undo brings them back; Explode curve gives plain segments.
- Each of these is one undo step.
