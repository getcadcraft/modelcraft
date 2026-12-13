---
title: Sketch Pro mode
summary: One ribbon of drawing tools, single-letter keys, and sizes you can type during or just after a tool.
section: reference
order: 8
keywords: sketch pro, mode, ribbon, drawing tools, shortcuts, keys, value box, retype, push pull, rectangle, circle, move, copy, array, axis lock
---

{{ui:Sketch Pro}} is a mode for drawing and modeling in one place. Switch it with the {{ui:Sketch Pro}} button in the status bar; it reads {{ui:Sketch Pro: on}} while the mode is on, and this browser remembers it. It is also a menu style in {{ui:Settings}}. Switching it off brings back the style you used before.

## The ribbon

The first tab holds the tools in working order: select, erase, paint and component; line, arc, rectangle, circle and polygon; push/pull, move, rotate, scale, offset and follow me; tape measure, dimension and text; orbit, pan, zoom and zoom extents. You draw flat shapes and solids in the same view. The other tabs hold every other command.

## Keys

{{key:Space}} select, {{key:L}} line, {{key:A}} arc, {{key:R}} rectangle, {{key:C}} circle, {{key:N}} polygon, {{key:P}} push/pull, {{key:M}} move, {{key:Q}} rotate, {{key:S}} scale, {{key:F}} offset, {{key:T}} tape measure, {{key:D}} dimension, {{key:K}} text, {{key:B}} paint, {{key:E}} eraser, {{key:G}} component, {{key:O}} orbit, {{key:H}} pan, {{key:Z}} zoom, {{key:Shift+Z}} zoom extents.

## Exact sizes

Type a value while a tool runs and press {{key:Enter}}. In this mode you can also type it just after the operation, before doing anything else:

| After | Type | What changes |
|---|---|---|
| Rectangle | `4m,3m` | both sides |
| Circle or polygon | `2m` or `24s` | the radius or the number of sides |
| Push/pull | `500mm` | the distance |
| Move or copy | `2m` | the distance, in the same direction |
| Rotate | `45` | the angle |
| Offset | `100mm` | the distance, on the same side |

A minus sign turns a push/pull or an offset the other way.

## Locking, copying and repeating

- While a tool runs, the arrow keys lock it: {{key:Right}} red, {{key:Left}} green, {{key:Up}} blue, {{key:Down}} parallel to the last edge you touched. {{key:Shift}} holds the direction you have.
- Double-click a face with push/pull to repeat the last distance.
- Press {{key:Mod}} during move or rotate to copy. Then type `3x` for three copies, or `/3` to divide the distance.
- Drag with the middle button to orbit, add {{key:Shift}} to pan, and turn the wheel to zoom at the pointer.
