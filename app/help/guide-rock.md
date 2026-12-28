---
title: A rock, step by step
summary: Shape a rough rock from a formula, give it stone, and scatter small ones round it.
section: tasks
order: 65
keywords: guide, rock, stone, boulder, pebble, rough ball, noise, nature, landscape
---

A rock in a few minutes, with [Soft shapes](topic:soft-shapes).

![A rough gray rock made from the Rough ball formula](guide-rock.webp)

1. With nothing selected, right-click in the Model workspace and choose {{ui:Add soft shapes}}. One ball appears.
2. In Entity info, press {{ui:Add formula}}. Pick the formula shape in the list and set its {{ui:Box size}} to 1 m, 1 m, 1 m.
3. Under {{ui:Ready formulas}} choose **Rough ball**. Its sliders are `r` (the size, try 0.35), `a` (how bumpy, try 0.08) and `k` (how fine the bumps are, try 6). These are in meters and per meter.
4. Pick the first ball in the list and press {{ui:Delete}} so only the rock is left.
5. Drag `a` and `k` until it looks right. For a flatter stone, set the box height to 0.5 m.
6. To make pebbles to scatter, press {{ui:Convert to mesh}}, then select the rock and open the Shading workspace. Under {{ui:Make an editable copy of a built-in material}} choose **Fieldstone**, then press {{ui:Paint with it}}.
7. Draw a ground face, select it and choose {{ui:Scatter copies…}} with the rock ticked, 30 copies, random, seed 7. See [Scatter copies](topic:move-copy#scatter-copies).

## With the assistant

The tools for this: `soft_formula_add` (ready `rough`, size 1 m, params `r` 0.35, `a` 0.08, `k` 6), `materials_list` and `paint` for the stone. Scattering has no assistant tool; do step 7 yourself.
