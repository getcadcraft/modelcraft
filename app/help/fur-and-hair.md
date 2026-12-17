---
title: Fur and hair
summary: Put fur or hair on a mesh, comb it, paint bald patches, render single strands, and turn it into cards.
section: tasks
order: 65
keywords: fur, hair, strands, groom, comb, curl, clump, frizz, rug, carpet, pelt, brush, bristles, animal, cards
---

**Fur and hair** (in the lab build) grows strands on a mesh: animals, rugs, brushes. The strands are not stored. They grow from a few settings and a **seed** number every time, on the surface as it is now, so the fur follows the mesh when you change it, shape it or pose it.

## Add fur

1. Select one object, for example a ball.
2. Right-click it and choose {{ui:Fur and hair}}. In a layout with toolbars it is also in the {{ui:Grow}} menu beside the drawing tools. A drawn group or component becomes a mesh first.
3. In Entity info, set {{ui:Strands per m²}}, {{ui:Length}} and {{ui:Strand radius}}.
4. Drag {{ui:Curl}}, {{ui:Curl turns}}, {{ui:Clumping}} and {{ui:Frizz}}, and pick a {{ui:Root color}} and a {{ui:Tip color}}.

A coat holds at most 100,000 strands. Entity info says when your density asks for more. It covers the whole object: to keep part of it bare, paint the density there to 0%. Grown plants, curves and soft shapes cannot take fur. {{ui:Remove fur}} takes it off again.

## Comb it

1. Press {{ui:Comb}} in Entity info.
2. Drag over the fur. The strands under the brush, and their neighbors, lie down the way you drag.
3. {{ui:Brush size}} sets how far a stroke reaches. Each stroke is one undo step; Esc takes back the stroke you are making.

{{ui:Clear comb}} makes the hair stand out again.

## Paint length and density

1. Press {{ui:Paint length}} or {{ui:Paint density}}.
2. Set {{ui:Paint to}}: 0% makes a bald patch, 50% halves it.
3. Drag over the mesh. Hold Shift to paint back to full.

The paint is kept on the mesh's vertices, so a finer mesh takes finer detail. {{ui:Clear paint}} brings everything back to full.

## Render it

{{ui:Render}} draws every strand as a thin round curve with its own highlight. Engines that only know triangles draw each strand as a flat strip. The shaded view shows the same strands as lit lines, thinner than in a render.

## Posing

Fur on a rigged mesh, or on a mesh with shape keys, moves with it. The comb turns with the surface.

## Cards

{{ui:Convert to cards}} makes one flat strip for each tuft, as an ordinary mesh you can export to tools that take only faces, and takes the fur off the mesh. The strips are plain color, without a strand picture.

Other file formats and 3D printing take the mesh without its strands: convert to cards first if the fur has to go with it. Saving your model keeps the fur.

## Worked example: a furry ball

This shows what each tool does. The pictures use the ribbon layout.

1. Open {{ui:Shapes}}, choose {{ui:Sphere}} and click the ground (see [Shapes](topic:shapes)). Press {{key:Esc}}, right-click the ball and choose {{ui:Fur and hair}}. About 6,000 strands appear, and their settings are lower down in Entity info.

## Comb the ball

2. Look at the ball from the front. Press {{ui:Comb}} and drag across the ball from left to right three times: near the top of the middle, across the middle and below it. The fur lies down the way you dragged. {{key:Mod+Z}} takes back one stroke.

## Shave a patch

3. Press {{ui:Paint length}}, leave {{ui:Paint to}} at 0% and drag a short way near the top. Hold Shift and drag to grow it back.

## Render the ball

4. Orbit until you like the view, then choose {{ui:Render a picture…}} with {{ui:Mode}} set to {{ui:High quality (path traced)}}. Each strand catches the light and the coat casts a shadow.

## Good to know

- The same settings and seed give the same strands again, so a saved model opens with the coat you left.
- Change the ball's size or shape and the fur follows.
