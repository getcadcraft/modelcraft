---
title: A layered wall in section
summary: Draw a wall as one solid, give it plaster, brick and insulation layers, and cut it to see each one.
section: tasks
order: 50
keywords: layered wall, wall layers, build-up, buildup, composite wall, plaster, brick, insulation, section hatch, wall section, construction layers
---

*(0.16, in the lab)* In this walkthrough you draw a wall 2000 mm long, 300 mm thick and 2500 mm high as one solid, give it three layers, and cut it to see them. The layers are set in the {{ui:Build-up}} box of {{ui:Entity info}}.

## Draw the wall

1. In the units list at the right end of the status bar, choose **mm**. This changes the units the model shows and reads.
2. Press {{key:R}} for {{ui:Rectangle}}, click on the ground, move the pointer away, type `2000,300` and press {{key:Enter}}.
3. Press {{key:P}} for {{ui:Push/pull}}, click the rectangle, move the pointer up, type `2500` and press {{key:Enter}}.
4. Press {{key:Space}} for the {{ui:Select}} tool, press {{key:Mod+A}} to select everything, then press {{key:Shift+G}} to make the wall a group.

## Give it a build-up

1. With the group selected, find **Build-up** in {{ui:Entity info}} and choose {{ui:New build-up…}} from its list.
2. Look at the three starting layers: white stucco 20 mm, red brick, and oak boards 100 mm. The brick has {{ui:Rest}} ticked, so it takes the 180 mm that the others leave. To change a layer, pick another material or type another thickness.
3. Click {{ui:Pick the face it is measured from}}, then click the long face of the wall that looks toward you. The first layer in the list lies on that face. {{ui:Flip}} runs the layers the other way.

## Cut through it

1. Start the section plane tool: **Section plane** on the {{ui:More tools}} tab of the ribbon, or {{ui:Section}} in the {{ui:Camera}} group of the toolbar.
2. Click the top face of the wall.
3. Press {{key:Space}} and click the outline of the plane to select it.
4. In {{ui:Entity info}}, type `1250` in {{ui:Along its arrows}} and press {{key:Enter}}. The wall is cut half way up.
5. Look down on the cut. Each layer has its own material's hatch, with a line between layers.

## Read the layers

Select the wall again. Under the small cross-section in {{ui:Entity info}}, the list gives each layer's thickness and volume.

## Good to know

- The layers show while {{ui:Cut face fill}} of the section plane is {{ui:By material}}.
- A build-up is shared. An edit changes every object that uses it, in one undo step.
- The outside faces keep their paint. The layers show only where a section cuts.
- For curved walls, components, section styles and drawings, see [Layers inside a solid](topic:sections#layers-inside-a-solid-build-ups).
