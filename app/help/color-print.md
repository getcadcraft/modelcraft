---
title: Paint a block in three colors for a multi-color print
summary: A worked example in the lab build. Color a cube with a fill, a height band and a lasso loop, give each color a filament number and download the 3MF.
section: tasks
order: 103
keywords: tutorial, multi color print, multicolor, two color print, three color print, 3mf colors, filament number, paint colors, lasso fill, height band, color by height, 3d printing
---

In this example, in the lab build, you make a cube with a yellow body, a blue base and a red patch on its front, and save it as a 3MF that lists the three colors in the order of your filaments. [Paint colors](topic:paint-colors) and [Get a model ready for 3D printing](topic:print-3d) describe every setting. The steps and pictures use the PRO-cad1 Ribbon layout.

## Make a cube with enough faces

1. In a new model, open the {{ui:Workspaces}} tab and pick {{ui:Mesh}}. In the side panel, pick {{ui:Cube}}.
2. In the ribbon, pick {{ui:All}}, then {{ui:Subdivide}}. Do this **three times**. {{ui:Lasso fill}} and {{ui:Height band}} color whole faces, so the faces set how fine the edges between colors can be.
3. Press {{key:Esc}}, then click {{ui:Zoom extents}} under the view.

The cube is 2 m across. That keeps the example easy to see; your slicer can scale it down to print it.

## Color the body

1. Pick {{ui:Paint colors}}. The side panel shows the brush.
2. Choose a yellow in {{ui:Color}} and press {{ui:Fill}}. The whole cube takes the color.

## Add a blue base by height

1. Set {{ui:Drag paints}} to {{ui:Height band}} and choose a blue.
2. Leave {{ui:From height}} at 0. Type **500mm** in {{ui:To height}} and press {{key:Tab}}. It shows in your model's unit.
3. Press {{ui:Paint band}}. The lowest quarter of the cube turns blue.

You can also drag on the mesh from one height to another instead of typing.

## Add a red patch with a lasso

1. Set {{ui:Drag paints}} to {{ui:Lasso fill}} and choose a red.
2. On the front of the cube, drag a loop above the blue base and let go. Every face whose middle is inside the loop turns red. Faces turned away from you are left alone.

If the patch is not the one you wanted, press {{key:Mod+Z}} once and draw the loop again.

## Give each color a filament number

1. Open the {{ui:Make}} tab and pick {{ui:Check for 3D printing (STL or 3MF)…}} in the {{ui:Check}} group. The line at the top should read "Ready to print".
2. Under **Colors in the 3MF**, keep {{ui:Colors: keep}}. Three colors are listed, each with its number of triangles.
3. Type the {{ui:Filament}} number each color is loaded as on your printer: here yellow 1, blue 2 and red 3.
4. Click {{ui:Download 3MF}}. The status line says the brushed colors are in the file as 3 colors.

To print each color as its own solid instead, see [Split by color](topic:paint-colors#split-by-color).

## In your slicer

Open the 3MF and check which filament each color got. The file holds the colors in filament-number order, but a slicer decides for itself how to match them to its filaments. We have not opened these files in any slicer yet.

## If something differs

- **The edges between colors look stepped**: they follow the faces. Undo back, subdivide once more, and paint again.
- **A filament number is not used**: give the colors the numbers you want, for example red 4. The unused numbers are written as gray placeholders, so red stays fourth.
- **You want fewer filaments**: set {{ui:Merge close colors down to}} in the same window, or give two colors the same number.
- **Your filaments are other shades**: add them under {{ui:My spools}} in the same window and snap the close colors to them. See [My spools](topic:print-3d#my-spools).
