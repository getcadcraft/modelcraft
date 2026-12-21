---
title: Paint colors onto a mesh
summary: Brush colors straight onto a mesh, fill a lasso loop or a height band, smooth, erase and pick, mirrored across X if you like. The colors are saved with the model and go out in glTF, FBX, OBJ and 3MF.
section: tasks
order: 64
keywords: lasso fill, lasso paint, height band, level painting, color by height, multi color print, filament, obj colors, 3mf colors, paint colors, paint colours, vertex colors, vertex colours, vertex paint, color brush, brush color, airbrush, soft edge, linear edge, rendered colors, render painted colors, fill mesh, pick color, eyedropper, mirror, symmetry, glb, gltf, fbx, texture without uv, unwrap
---

**Paint colors** brushes color straight onto a [mesh](topic:meshes), with no unwrapping and no picture: a green creature with a soft yellow belly, a part marked red where it needs work.

It is not the [Paint tool](topic:paint), which gives a whole face one color or material.

## Start

1. Open the mesh in the Mesh workspace (select it and pick {{ui:Mesh}} in the Workspace list or on the {{ui:Workspaces}} tab, or double-click it).
2. Pick {{ui:Paint colors}}. The side panel headed {{ui:Paint colors}} shows the brush.
3. Choose a color and drag on the mesh.

{{ui:Paint colors}} again, {{ui:Back to editing}} or {{key:Esc}} takes you back to the mesh's vertices, edges and faces.

:::tip
Colors sit on the corners of the faces, so a mesh with more faces takes finer detail. If the brush paints in big patches, go back, select all, and {{ui:Subdivide}}.
:::

## Try it: a green creature

Ten minutes with a sphere shows most of the brush. The steps use the PRO-cad1 Ribbon layout; in the other layouts the same buttons are in the Mesh workspace's toolbar.

1. In a new model, open the {{ui:Workspaces}} tab and pick {{ui:Mesh}}. In the side panel, pick {{ui:Sphere}}.
2. In the ribbon, pick {{ui:All}}, then {{ui:Subdivide}}, so the colors have more corners to sit on.
3. Click {{ui:Front}} on the view cube, then {{ui:Zoom extents}} under the view.
4. Pick {{ui:Paint colors}}. Choose a green in {{ui:Color}} and press {{ui:Fill}}. The whole sphere turns green.
5. Choose a yellow, leave {{ui:Edge}} on {{ui:Soft}}, and set {{ui:Size (pixels on screen)}} to about a fifth of the sphere's width. Drag across the lower front a few times. The belly fades into the green.
6. Choose black, set {{ui:Edge}} to {{ui:Even}}, make the brush small and tick {{ui:Mirror across X}}. Click once where one eye goes: both eyes appear.
7. Press {{key:Mod+Z}} if a stroke went wrong: each one is a single undo step. Press {{ui:Back to editing}} when you are done.
8. To take the creature elsewhere, open the {{ui:More tools}} tab and pick {{ui:Export glTF binary}} in the {{ui:Export}} group at the right end of the ribbon (in the other layouts, {{ui:Export}} › {{ui:glTF binary (.glb)}}). The colors go with it.

## The brush

| Setting | What it does |
| --- | --- |
| {{ui:Paint}} | Lays the color, one even coat per stroke: dwelling in one place adds nothing |
| {{ui:Blend}} | The color builds up the longer you go over a place |
| {{ui:Smooth}} | Softens the change between colors; the average color stays the same |
| {{ui:Erase}} | Takes the color back to white, which is unpainted |
| {{ui:Soft}} edge | Full in the middle, fading to nothing at the rim |
| {{ui:Linear}} edge | Full in the middle, fading in a straight line to nothing at the rim: half strength at half the radius. Paint, Blend, Smooth and Erase all use it the same way |
| {{ui:Even}} edge | The same strength right to the rim |
| {{ui:Hard faces}} edge | Colors each face whose middle is under the brush, and the face you point at, so colors meet cleanly on edges |

{{ui:Size}} is in pixels on the screen ({{key:[}} and {{key:]}}); {{ui:Strength}} is how far a stroke goes towards the color ({{key:Shift+[}} and {{key:Shift+]}}). {{ui:Mirror across X}} ({{key:X}}) paints both sides across red at once. Each stroke is one undo step.

## Lasso fill and height band

The list {{ui:Drag paints}} at the top of the panel says what a drag does: {{ui:Brush}}, {{ui:Lasso fill}} or {{ui:Height band}}. The last two color **whole faces**, those whose middle is inside, so [subdivide](topic:meshes) a coarse mesh first. Each drag is one undo step, and {{ui:Erase}} takes the color off the same way. A worked example with pictures: [Paint a block in three colors](topic:color-print).

- {{ui:Lasso fill}}: drag a loop on screen and let go. Faces turned away from you, or hidden behind others, are left alone; tick {{ui:Through the model}} to color those too.
- {{ui:Height band}}: press on the mesh at one height, drag to another and let go. Or type {{ui:From height}} and {{ui:To height}} (measured up from the ground, Z) and press {{ui:Paint band}}. The boxes start at the mesh's lowest and highest points, then keep the last band painted on it.

## Fill and pick

- {{ui:Fill}} colors the whole mesh with the brush's color. Select some faces before you pick {{ui:Paint colors}} and the button reads {{ui:Fill picked faces}}: it colors just those.
- {{ui:Pick color}}, then a click on the mesh, takes the color under the pointer. {{key:Alt}}-click does the same. With the modeler keys {{key:Alt}} turns the view, so use the button.

## Show

{{ui:Show}} changes only what you see, for every painted mesh in the view. It changes nothing on the mesh or in your files, and it goes back to {{ui:Over the material}} when you reload.

| Show | What you see |
| --- | --- |
| {{ui:Over the material}} | The colors multiplied with the color or texture under them. On an unpainted or white face you see them as picked |
| {{ui:Colors alone}} | The colors on plain white, without materials or textures |
| {{ui:Off}} | The materials as if nothing had been brushed |

Colors a file brought in with its meshes show the same way.

### In a rendered picture

[Rendered pictures](topic:render) show the painted colors: the color multiplies the color of the material or the texture under it, before the light falls on it, in the fast render and in high quality. A render has no look of its own for {{ui:Colors alone}}: both {{ui:Over the material}} and {{ui:Colors alone}} give the same picture, with the colors over the material. {{ui:Off}} renders the materials as if nothing had been brushed. A mesh that was never painted renders exactly as before. Light paths that bend through glass (caustics) read the painted surface without its colors.

## In files

- The ModelCraft file keeps the colors.
- **glTF (.glb)** and **FBX** write them as vertex colors, and importing the file brings them back.
- **PLY** and **USD** write them too. **STL** writes one color per triangle. **Collada**, **DWG** and **DXF** do not. See [File formats in detail](topic:formats).
- **3MF** and **OBJ** take one color per triangle or face: the average of its corners, over the material under it. A model is brought down to at most **16 brushed colors** (the most used stay, the others take the nearest), and the status line says how many there are. In OBJ, a face whose triangles differ is written as triangles. In the 3MF colors list you can merge further, name each color and give it a [filament number](topic:print-3d).

:::note
Modifiers and later mesh edits may need a touch-up where they make new faces.
:::

See also [Sculpt a mesh](topic:sculpt), [Meshes](topic:meshes) and [Not built yet](topic:not-built-yet).
