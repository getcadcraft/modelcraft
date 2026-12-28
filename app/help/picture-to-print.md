---
title: Picture to print
summary: Turn a photo into a thin plate that shows the picture when light shines through it (a lithophane), or a drawing into a raised relief, flat or curved, with an optional frame.
section: tasks
order: 103
keywords: picture to print, lithophane, photo, relief, depth, thickness, backlit, lamp, window, nightlight, curved, tube, frame, foot, grey picture, 3d print, white filament, gray picture
---

{{ui:Picture to print…}} makes one closed solid from a picture. Where the picture is dark the plate is thick and lets little light through; where it is light the plate is thin and glows. Stand it in a window or round a lamp and the picture appears. People call this a lithophane. Turned the other way (light is thick) a line drawing becomes a raised relief on a plate.

## Make one

1. Open {{ui:Picture to print…}} from the {{ui:Tools}} menu, or search for it (try "lithophane").
2. Choose the {{ui:Picture}}. Any picture your browser can open works; color is read as gray.
3. Type the {{ui:Width}}. The height follows from the picture's shape.
4. Set {{ui:Thinnest}} and {{ui:Thickest}}. For white filament, 0.8 mm and 3 mm are a good start: thinner than about 0.8 mm does not print well, and thicker than about 3 mm blocks nearly all light. The thinnest value must be at least 0.4 mm.
5. Choose {{ui:Dark is thick}} for a picture seen against light, or {{ui:Light is thick}} for a raised relief.
6. Choose the {{ui:Smoothing}} (0 to 3 cells of blur) and the {{ui:Quality}}.
7. The preview is drawn from the numbers that will be built: dark is thick, light is thin. Under it you read the number of cells, the size and the number of triangles. Click {{ui:Make}}.

To raise the grain or joints of a material you painted on an object, use a [Relief modifier](topic:modifiers#relief-a-pattern-as-real-shape) with {{ui:From the material}} instead.

The plate lies flat on the ground, picture side up, and is one undo step. Run {{ui:Check for 3D printing (STL or 3MF)…}} on it as on any model, then download STL or 3MF.

## Quality

A cell is one point of the surface. {{ui:Draft}} has 60 cells across, {{ui:Normal}} 100 and {{ui:Fine}} as many as the solid can hold, up to 200. ModelCraft holds a solid of at most 100,000 triangles, so a curved plate (which has a second, inside surface) gets fewer cells than a flat one. A picture bigger than that is averaged down, never picked pixel by pixel; a very big picture is first reduced to 4096 pixels on its long side, and the window says so. A cell may not be smaller than 0.1 mm.

A solid of faces is only made up to 8,000 triangles (a flat plate of about 60 × 45 cells, a curved one about 45 × 35): above that the surface is too fine to be edited as faces, and building them would take minutes. It is then placed as a mesh: still closed, still passes the print check and saves as STL and 3MF, but you cannot push and pull its faces. The window says which you will get.

## The curved shape

{{ui:Curved}} bends the plate round a vertical axis, with the picture on the outside and a smooth inside, and the length of the inside equal to the width you typed. Type the {{ui:Angle round}} from 30 to 360 degrees. At 360 the plate closes into a tube with no seam, for a lamp. A curve so tight that the inside radius is not above the thickest part is refused, in words.

## Frame and foot

A frame is a border of the {{ui:Frame width}} you type, at the {{ui:Frame thickness}}, all round the picture. It lies inside the width you typed: with width 100 and a 5 mm frame, the plate stays 100 mm wide and the picture inside is 90 mm wide. Leave the frame width at 0 for none.

A flat plate can have a {{ui:Foot so it stands}}: a strip along the bottom edge, thicker than the plate, joined to it as one solid. Turn the plate upright when you slice it.

## Printing it

Print the plate standing up, so the layers run across the picture and the thin parts are not warped. Use white or light filament and a slicer setting of 100% infill (the plate is thin). Try a small test plate first: how light reads through a given filament needs your own trial.

## What it does not do

Color prints, a sphere or a free curved surface, a holder for a lamp, and opening the settings again after the solid is made are not built. A printed sample has not been checked here. See [Get a model ready for 3D printing](topic:print-3d). A vase or plant pot is made with [Vase and pot](topic:vase-and-pot). A frame for the picture is made with [Picture frame](topic:picture-frame).
