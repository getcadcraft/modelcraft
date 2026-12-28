---
title: Ground with grass, step by step
summary: Make stepped ground from a formula and grow a lawn on top of it.
section: tasks
order: 66
keywords: guide, terrain, ground, grass, lawn, meadow, terraces, hill, nature, landscape
---

Stepped ground with [Soft shapes](topic:soft-shapes), then [Grow](topic:grow-and-blades).

![Stepped ground with grass growing on the faces that look up](guide-terrain-grass.webp)

1. With nothing selected, right-click and choose {{ui:Add soft shapes}}, then {{ui:Add formula}}.
2. Pick the first ball in the list and press {{ui:Delete}}. Pick the formula shape and set its {{ui:Box size}} to 6 m, 6 m, 2 m.
3. Under {{ui:Ready formulas}} choose **Terraces**. `k` sets how wide the steps wander (try 0.6), `h` how high they climb (try 0.8), `n` how many steps (try 4).
4. Press {{ui:Convert to mesh}}.
5. Select the object and choose {{ui:Grow}} then {{ui:Lawn on the picked faces}}. The faces that look up get grass.
6. In Entity info choose {{ui:Density}} Low first, then raise it. The line under the settings counts blades and triangles.
7. Scatter a few [rocks](topic:guide-rock) over the ground with {{ui:Scatter copies…}}.

## With the assistant

The tools for this: `soft_formula_add` (ready `terraces`, size 6 m, params `k` 0.6, `h` 0.8, `n` 4), then `paint` for the ground color. Growing and scattering have no assistant tool; do steps 4 to 7 yourself.
