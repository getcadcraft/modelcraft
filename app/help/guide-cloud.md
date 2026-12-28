---
title: A cloud, step by step
summary: Make a puff of cloud from a formula with fog inside it.
section: tasks
order: 68
keywords: guide, cloud, smoke, fog, haze, sky, puff, nature
---

A cloud is a soft closed shape with [fog inside](topic:shading#inside-a-material).

![A soft puff of cloud rendered against the sky](guide-cloud.webp)

1. With nothing selected, right-click and choose {{ui:Add soft shapes}}, then {{ui:Add formula}}. Delete the first ball in the list.
2. Set the formula's {{ui:Box size}} to 2 m, 2 m, 1.2 m and choose **Rough ball** under {{ui:Ready formulas}}. Try `r` 0.55, `a` 0.25, `k` 3.
3. Raise the cloud: drag it up, or type its {{ui:Center}} height.
4. Open the Shading workspace and under {{ui:New material with an inside}} choose **Smoke**. Set {{ui:Fog: light travels}} to 100 mm and the {{ui:Fog color}} to white.
5. Paint the cloud with that material.
6. Look up at the cloud from low down, so it stands against the sky, and {{ui:Render}} at high quality with a clear sky. A thicker part is denser; a shorter fog distance makes a more solid cloud.

For a whole sky of clouds, the Render window has its own cloud and fog settings, which need no shape.

## With the assistant

The tools for this: `soft_formula_add` (ready `rough`, size 2 m, params `r` 0.55, `a` 0.25, `k` 3, at a height of 3 m), then `paint` with the smoke material's id from `materials_list` (make the material yourself first, step 4), then `render_still`.
