---
title: Make materials with nodes
summary: Build a material from textures, pictures and math in the Shading workspace, see it in the view as you go, and paint faces with it.
section: tasks
order: 62
keywords: shading, inside, tinted glass, water, smoke, fog, wax, leaf, jade, translucent, subsurface, glow, edit outside, external editor, picture program, image editor, round trip, guide, uv outline, bake, baking, texture baking, ambient occlusion, ao, curvature, normal bake, high poly, low poly, light map, decal, decals, sticker, logo, label, texture painting, paint texture, brush, material, materials, materialx, mtlx, openpbr, standard surface, material library, librarycraft, texture set, pbr, import textures, zip, cc0, drag, node, nodes, node editor, shader, texture, procedural, noise, checker, voronoi, cells, waves, bricks, tiles, wood, marble, gradient, dirt, edge wear, color ramp, mix, bump, normal map, roughness, metalness, opacity, cut-out, emission, glow, displacement, box mapping, triplanar, uv, picture, image texture, openpbr, erase texture paint, fill an island, eyedropper, save picture as png, paint across seams, color by height, slope, position, normal, terrain, snow line
---

A material made in the **Shading** workspace belongs to the file. It is a small graph: **nodes** that make textures, pictures and numbers, linked into the **Material output**, whose inputs are the surface's look — base color, roughness, metalness, normal, opacity, emission and the rest of the OpenPBR model. You paint faces with it like any library material, and every change shows in the view at once.

## Open it

Pick {{ui:Shading}} in the Workspace list. The 3D view keeps the top of the screen and the **node editor** takes the bottom. The panel on the right lists the file's own materials.

- {{ui:New material}} makes a gray one with only its Material output.
- **Make an editable copy of a library material** turns brick, wood, tile and the rest into a graph you can change: its texture comes through a Library texture node, its bumps through a Bump node.
- {{ui:Paint with it}} paints the selected faces or groups, or picks the material for the Paint tool. The Paint tool's materials also list the file's own under **In this file**.
- {{ui:Duplicate}} and {{ui:Delete}} work on the material you are editing. Deleting cannot be undone: faces painted with it show the default color until you paint them again.

## Materials from the library

The panel's **Material library (Library)** lists the library's materials, each with a preview rendered by CadCraft's path tracer. They are texture sets released under CC0, credited to the people who made them.

- Click one to bring it into the file (its pictures come with it) and, with faces or groups selected, paint them.
- Drag one onto a face or a group in the view to paint just that.
- It becomes one of the file's materials: change its nodes like any other. Its credit shows in the panel and stays in the file.

## Import a texture set

{{ui:Pictures or a zip…}} or {{ui:A folder…}} under **Import a texture set** makes a material from a set of maps. The maps are found by the words in their file names: color, albedo, diffuse or basecolor; roughness (or gloss, turned into roughness); metalness or metallic; normal (OpenGL or DirectX, from `gl` / `dx` in the name); height or displacement; ambient occlusion; opacity; emission. Packed maps (ARM, ORM) are left out. The tile starts at 1 × 1 m: set its real size on the Material output. Height goes to displacement with its scale at 0 — raise the scale to use it on meshes.

## MaterialX

MaterialX is the open format other 3D and rendering programs use to pass materials along.

- {{ui:Export as MaterialX…}} saves the material you are editing: its values, and every texture as a PNG picture beside the `.mtlx` file (in a zip). Choose the shader it is written as: **OpenPBR Surface** (MaterialX 1.39, the same model ModelCraft uses) or **Standard Surface** (MaterialX 1.38, which more programs read today). The textures are placed by UV coordinates in meters; box and triplanar placement are written as UV.
- {{ui:Import MaterialX…}} (or {{ui:From a folder…}}) reads `.mtlx` files with OpenPBR, Standard Surface, UsdPreviewSurface or glTF PBR shaders. Give it the pictures as well, or a zip of everything: a picture is found by its path, its name, or its name with another picture type (a `.exr` the file names can come as a `.jpg` beside it). Textures, normal maps, arithmetic, mixes and displacement come in as nodes; anything else keeps its value, and the status line says what was left out.

## Decals

A decal is a picture laid onto a surface — a logo, a sign, a label, a stain — with a material of its own.

- Set **Width of a new decal**, then {{ui:Place a decal…}} (or {{ui:Decal}} on the toolbar), choose a PNG, JPEG or WebP picture and click a face. The picture is projected onto the surfaces there, keeping its proportions; transparent parts of a PNG stay see-through.
- It belongs to the group or component you clicked in and moves with it. It covers the faces inside its box that face the same way, and stops at the edges of what it lies on.
- Each decal gets its own material, named **Decal: <picture>**, in the file's list: edit it like any other (roughness, a bump, a glow). {{ui:Material}} beside the decal opens it.
- Beside each decal: its width (the height follows the picture), {{ui:Turn}} (a quarter turn) and {{ui:Delete}}. Decals are kept with the file's materials, outside Undo.
- They show in the shaded view, in fast renders and in high-quality pictures.

## Paint on the texture

{{ui:Paint texture}} (or {{ui:Paint}} under **Paint on the texture**) turns the pointer into a round brush. Drag on a face that wears one of this file's materials: the brush paints the picture behind its base color.

- On a mesh it paints along the mesh's UVs (unwrap it in the UV workspace first); on other faces it paints across the face, so the painting repeats with the material's tile.
- A material whose base color is a plain color gets a new 512 × 512 picture of that color the first time you paint it. A material whose base color comes from other nodes needs a Picture node linked to Base color.
- One stroke crosses seams: the brush is a ball in space, so it paints every face it touches, also a face whose piece lies somewhere else on the picture. The paint runs a few pixels past the edge of each island into the empty part of the picture, so no line shows there.
- Set the brush color, size (in picture pixels), strength and hardness in the panel. {{ui:Undo stroke}} or Ctrl+Z (while painting) takes back a stroke, up to the last 20.
- **Pick a color:** hold Alt and click the painted picture, or choose {{ui:Pick a color}} under **Tool**. The brush takes the color of the painted texel under the pointer (not the lit color on screen).
- **Erase:** choose {{ui:Erase (back to how it was)}}. The brush paints back toward the picture as it was when you began painting it in this session.
- **Fill:** choose {{ui:Fill an island}} and click a face. The whole UV island that face belongs to fills with the brush color and strength, a few texels past its edge so no gap shows. Tick **Fill the whole picture** to fill all of it.
- {{ui:Save picture as PNG}} downloads the painted picture, named after the material.
- The same brush works on the flat picture in the UV workspace: see [Paint in the UV view](topic:uv#paint-in-the-uv-view).
- Pictures are 512 × 512. Larger pictures and resizing a picture are not built yet.
- The painted picture is saved in the file. Library materials can't be painted: make an editable copy first.

## Edit a picture in another program

A label needs a logo, or a texture needs touching up: send the picture to the picture program you like and take it back, without importing it again.

1. In the {{ui:Shading}} panel, the open material's pictures are listed under **Pictures**. Press {{ui:Edit outside}} beside one. (With a painted face selected in the model, **Selected face** offers the same for the picture behind its material's base color.)
2. Save the PNG where you like. A bar at the top of the panel names the file.
3. Open that file in your picture program, change it and save it there. The model shows the new picture about a second later, on every material that uses it. Save as often as you like. {{ui:Reload now}} reads the file again at once.
4. Press {{ui:Finish}}. One {{ui:Undo}} brings the first picture back, and {{ui:Redo}} the edited one. {{ui:Cancel}} puts the first picture back and adds no undo step.

- The bar says how it is working. Where the browser can watch a file (Chrome and Edge on a computer), it watches the file you saved. Elsewhere the PNG is downloaded, and you drop the edited file on the bar or press {{ui:Choose a file…}}. The same box helps if a program's save does not show.
- A PNG, JPEG or WebP comes back. Another size is taken, and the bar says so. A file that is not a picture, is too large for the model file to keep, or has gone is named on the bar, and the model keeps the last good picture.
- While a picture is out, the brush does not paint on it. Leaving the Shading workspace finishes the visit. Saving the model keeps the picture you see at that moment.
- Once a changed picture comes back, {{ui:Undo stroke}} no longer takes back brush strokes painted on it before.
- In a live session, {{ui:Finish}} keeps the new picture, but Undo cannot take it back.
- {{ui:Save a guide}} saves a second PNG: the picture with the outline of the selected face (or of a selected mesh's UVs) drawn over it, to show where things will land. A face wider than one tile has its outline folded onto the picture. The outline follows the face, not any repeating or turning done by nodes. Edit the picture itself, not the guide.
- One picture is out at a time here (all the pictures of a selection can go out together, see below). ModelCraft does not start the other program, and a layered file has to be saved as one of the three formats.

### Every picture of the selection

Send out all the pictures that the selected objects show, edit them, and take them back in one visit and one {{ui:Undo}}.

1. Select objects (groups and components too) or faces. In the {{ui:Shading}} panel press {{ui:Edit their pictures outside}} under **Pictures of the selection**, and choose a folder. The button shows when the selection uses at least one picture of your file.
2. Each picture is written into the folder as a PNG under its own name (with a number if the name is taken; files already there are left alone). Pictures painted straight on faces and pictures read by materials are all included.
3. Edit the files in your picture programs and save them under the same names. The list marks what has come back with **Changed**, and the model follows. A picture that objects outside the selection also use says so: they change too.
4. Press {{ui:Finish}}: one {{ui:Undo}} brings all the first pictures back, {{ui:Redo}} all the new ones. {{ui:Cancel}} puts the first pictures back and adds no undo step.

- Where the app cannot use a folder, press {{ui:Download}} beside each picture, edit it, then drop the edited files on the list or press {{ui:Choose files…}}. A file is matched to its picture by name.
- A file that is too large or not a picture is named, and the other pictures carry on.
- Textures of the built-in materials are not pictures of your file; the list only counts them.
- While the list is open, those pictures cannot be painted and the one-picture {{ui:Edit outside}} is off. Leaving Shading finishes the visit.
- In a live session {{ui:Finish}} keeps the new pictures, but Undo cannot take them back.

## Bake textures

**Bake textures** writes what the shape and the scene give a surface into pictures along a mesh's UVs.

- Select a mesh that has UVs (unwrap it in the UV workspace), tick the maps and press {{ui:Bake}}:
  - **Ambient occlusion** — how open each point is: corners, creases and places under other things get darker. Everything shown in the model shades it, up to the occlusion distance.
  - **Curvature** — bright along outside edges, dark in inside corners, mid gray on flat and gently curved parts, over the edge width you set.
  - **Normals from the high-detail object** — select a detailed copy too: its surface detail is written as a normal map for the simpler one (the object with fewer triangles is baked onto). The search distance is how far apart the two surfaces may be.
  - **Lighting** — the sun of the model's place and date (Style) with its shadows, plus the sky, as a light map.
- The pictures join the file and appear in Picture nodes. If the material you are editing has a **Dirt and edge wear** node, it reads the new occlusion and curvature at once.
- More rays per texel make smoother occlusion and lighting and take longer. Baking runs on the computer's processor cores in the background; {{ui:Stop baking}} stops it.

## Build a graph

1. {{ui:Add a node…}} (or {{key:Shift+A}} in the node editor) adds a node in the middle of the editor.
2. Drag from an output dot (on a node's right) to an input dot (on a node's left) to link them. A second link into an input replaces the first; drag a linked input away to unlink it.
3. Inputs that are not linked show their value: type a number or pick a color. Settings sit at the bottom of each node.

Drag a node by its title to move it, drag empty space to pan, and use the wheel to zoom. {{key:Delete}} removes the selected nodes or link, {{key:Mod+Z}} undoes, {{key:Mod+D}} duplicates, {{key:F}} shows every node. Every change is one undo step of the node editor. The model's own undo does not change materials.

| Nodes | What they make |
|---|---|
| Texture coordinates | Where on the tile a point is: repeat it, offset it, turn it a quarter. |
| Value, Color | A number, a color. |
| Position, Surface direction, Height, Slope | Values of the surface itself: see [Color by height, slope and position](topic:shading#color-by-height-slope-and-position). |
| Picture | A picture of the file (one that came with an imported model, or one you added with {{ui:Add a picture…}}). Choose **Colors** for a photo and **Data** for a roughness or normal map. |
| Library texture | A library material's texture, roughness and height. |
| Checker, Noise | Squares; smooth fractal noise with its detail, roughness and seed. |
| Voronoi cells, Waves, Gradient | Cells (distance to the nearest point, the edges between cells, a color per cell); bands across, up or diagonal, as sine, saw or triangle, bent by noise; linear, quadratic, radial and spherical gradients. |
| Bricks, Tiles | Rows of bricks with a running offset, or a grid of tiles: colors, mortar or grout, a gap and a bevel in meters, a height for bumps, a random number per piece. |
| Wood, Marble | Rings along the grain with fine fibers; veins bent by turbulence. |
| Dirt and edge wear | Wears convex edges and dirties hollows from a mesh's curvature and occlusion pictures ([Bake textures](topic:shading#bake-textures) makes them; or set its two picture settings, in the mesh's UV layout: place the material by UV coordinates). Without them it changes nothing. |
| Mix colors, Color ramp, Hue/saturation/value, Brightness and contrast, Invert, Gamma, Separate and Combine RGB | Color work. |
| Math, Map range | Arithmetic on numbers (add, multiply, power, smooth step and more). |
| Bump, Normal map | A normal from a height (Bump) or from a normal-map picture (Normal map: pick the green channel's direction). |

## Color by height, slope and position

Four input nodes read the surface itself, so a shape gets believable color with no painting: a hill is green where it is flat, gray where it is steep and white near the top.

- **Height**: meters up (**Meters**), and the same as 0 to 1 between **Lowest** and **Highest**.
- **Slope**: the angle from straight up in degrees (**Angle from up**: 0 is a flat floor, 90 a wall, 180 a ceiling), and 0 to 1 from flat to upright.
- **Position**: X, Y and Z in meters, between **Lowest** and **Highest**. Values outside that range stay at its ends.
- **Surface direction (normal)**: which way the surface faces, as X, Y and Z.

Link **Position** into the coordinates of a texture such as Noise to place it by X and Y in meters, with no UVs.

**Measured from** chooses what the values belong to. **Object** measures from the origin and along the axes of the group or component, so moving or turning it keeps its colors. **World** measures in the model, so moving it changes them. Loose faces that are not in a group have no origin of their own: moving them changes their colors either way.

For a ready-made one, choose **Terrain by height and slope** under **Make an editable copy of a built-in material** in the Shading panel, then {{ui:Paint with it}}. It is green on flat ground, turns gray between 25° and 35° of slope and white between 1.9 m and 2.1 m above the object's origin. To move the snow line, change **B** and **C** of the second Math (smooth step) node, and keep **Highest** of the Height node above them.

These colors show the same in the shaded view, fast renders and high-quality pictures. Some limits:

- One material can follow **two** values (for example height and slope). With more, the extra ones are held at the middle and the panel says so.
- Each vertex gets its values and they blend across the face. Height and position are exact; slope on a smoothed surface follows its smoothed directions.
- Textures such as Noise in the same material are read along those values, not along the surface. Normal and displacement are not used.
- MaterialX export writes plain colors for these materials.

## The Material output

Its settings say how the texture lies on surfaces:

- **Tile width** and **Tile height**: how many meters one tile of the texture covers. Everything a graph makes repeats across the tile with no seam.
- **Stretch X**, **Stretch Y** and **Stretch Z** (0.1 to 10, 1 is none): the picture is that many times longer along that direction of the object's own axes, so it stays with the object when you turn it. With **Box** or **Triplanar**, X 3 makes checks or grain three times longer along X on the faces that hold X, and leaves the face square to X as it was. With **UV coordinates**, Stretch X works across the picture and Stretch Y up it; Stretch Z does nothing and is switched off. **Keep the three stretches equal** makes all three the same while it is ticked. Bumps and grooves stretch with the picture, and displacement follows it. In the 3D view and the fast render, box and triplanar placing have no blend between sides, so slanted and curved surfaces can differ from High quality, and the slope of bumps there follows the stretch only with UV placing. A MaterialX export writes the stretch for UV placing only.
- **Placed by**: **UV coordinates** follow faces (push/pull faces: along each face; meshes: their UVs, one UV unit = one tile), **Box** projects from the nearest of the three axes, **Triplanar** blends the three projections on surfaces that lean (**Blend sharpness**: higher is a harder blend).
- **Normal strength** scales the normal input. **Displacement scale** sets how far the displacement input moves a mesh's vertices.
- {{ui:More inputs}} shows the rest of the OpenPBR inputs: coat, fuzz, subsurface, thin film, transmission and their colors.

## Inside a material

A material can say what it is like inside its body. Open the material and use {{ui:Inside}} in the panel, or pick one under {{ui:New material with an inside}}: tinted glass, water, smoke, wax, leaf or jade.

- {{ui:Light passes through}} with a {{ui:Tint}} and {{ui:Tint reached after}}: light has the tint color after traveling that far inside, and keeps darkening beyond (Beer's law). The same glass 100 mm thick is darker than 10 mm thick. Bending at the surface follows the material's refraction index.
- {{ui:Fog: light travels}}: a uniform haze inside the body. The number is how far light goes, on average, before it is scattered; 0 is none. It scatters mostly forward, as haze and smoke do, so a lamp behind shows a soft halo. The path tracer follows the scattered light from bounce to bounce, so dense fog needs more samples and can look darker than it should.
- {{ui:Glow from behind}} with {{ui:Glow fades over}}: light behind a thin part shows through it, as in wax, a leaf or jade. It is an estimate: the renderer measures how thick the body is under each point and looks for a light on the far side, dimmed by that thickness. It is not a full simulation of light spreading inside, and it is not used together with tint or fog.

These need a **closed** body: an open one renders as without an inside, and Entity info says so. They show in {{ui:Render}} at high quality. The views and the fast render show a flat tint for see-through materials and nothing for glow or fog. Another object fully inside such a body is not fogged along the way to it.

## In high-quality pictures

The path tracer reads the base color, roughness, metalness, opacity, normal and emission from the graph as they change across the surface. Any other input you link (a coat that varies, for example) is used at its average; the panel says which. A cut-out from an opacity texture shows its shape, and its shadow is evenly see-through. A glowing texture lights what it faces, without being sampled as a lamp.

**Displacement** moves the vertices of meshes only, so add a Subdivision modifier for detail ([Modifiers](topic:modifiers)). Push/pull faces keep their shape and get the bumps from the normal.

:::tip
On a computer with WebGPU the graph is worked out on the graphics card; without it, on the processor. The result is the same.
:::
