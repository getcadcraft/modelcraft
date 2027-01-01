---
title: Export a model for other programs
summary: Choose the right export for rendering, the web, 3D printing, BIM and BimCraft, and check what each one keeps.
section: tasks
order: 130
keywords: step, step unit, inches, feet, svg, vector, layers, layered svg, print, 3mf, pdf, paper, image, png, picture, screenshot, render, save view, export, share, render, rendering, gltf, glb, collada, dae, obj, stl, 3d print, ifc, bim, bimcraft, send, other software, game, game engine, level of detail, LOD, collision, UCX, UBX, low poly, reduce
---

Export makes a copy of the model in another format. Keep your `.modelcraft` file too: it is the only file that keeps everything, and the only one ModelCraft opens directly.

## Export

1. Save first ({{key:Mod+S}}), so your working file is safe.
2. Click {{ui:Export}} in the {{ui:File}} group.
3. Choose the format. The browser downloads it, named like the model.

The whole model is exported. To export one part, save, erase the rest, export, then undo or reopen.

## CAD formats (lab build)

{{ui:Export}} also writes **STEP**, **IGES**, **FreeCAD (.FCStd)**, **SolidWorks part (.sldprt)**, **Fusion design (.f3d)** and **USD with B-rep data (.usda)** from the model as it is.

- The model goes out as its flat faces. A STEP file is written in the model’s unit (see [The unit of a STEP file](topic:export-model#the-unit-of-a-step-file)), the other formats in millimeters. A closed shape is a solid, an open one a surface. A curve is written as its facets. Loose edges, guides, colors, materials and the group structure are not written.
- Each file is read back and its faces and volume compared. When something is missing, a box says what and asks before anything is saved.
- A FreeCAD document was checked in FreeCAD. **SolidWorks and Fusion files have not been opened in those programs.** USD (a triangle mesh with B-rep data beside it) was checked with Pixar's USD library, not in a modeling program.
- If you try one, please [tell us whether it opened](https://getcadcraft.com/share-testfiles?tag=cvt-write).

### The unit of a STEP file

A STEP file names its length unit and holds its numbers in it. {{ui:STEP (.step)}} in the {{ui:Export}} menu and **STEP…** in the **Surfaces** panel write the unit the model is set to in the units picker: millimeters, centimeters, meters, inches or feet. A model in feet and inches is written in inches. A model in yards, miles, mils, micrometers or kilometers is written in millimeters. The **Surfaces** panel takes its sizes in millimeters whatever unit the model shows, so its file holds them converted: a radius of 25.4 is written as 1 in a file in inches.

To keep millimeters in every STEP file, tick {{ui:Write STEP files in millimeters}} in Settings › ModelCraft. The other formats are not changed by this.

### Save a .3dm file

{{ui:Export}}, then {{ui:Rhino (.3dm)}}, writes **.3dm**, for free-form modelers, with ModelCraft's own writer (lab build): the model's faces as meshes, one for each group or component placement, named for it, in millimeters. Paint colors are kept (faces of another color go as a mesh of their own), and tags become layers; material data and images are not written. Opened in ModelCraft again, what had no paint has none, unless its tag has a color: the layer then has that color, and the import paints with it. Corners are then within a thousandth of a millimeter of their place, also far from the origin. [User text](topic:import-3dm-files#user-text-016-in-the-lab) on objects and on the document is written back. For **exact curves and surfaces**, save from the **Surfaces** workspace with its **.3dm…** button: see [Surfaces](topic:nurbs-surfaces). The status bar says how many meshes and triangles went out. The list above is about the other CAD formats; the .3dm file was checked with an open library for the format, not yet in a free-form modeling program.

**Original file, unchanged** saves the CAD file you imported again, byte for byte. **Your changes are not in it.** It is kept only until the page is closed or reloaded.

## Which format

| You want to | Choose | Notes |
|---|---|---|
| Open it in another 3D modeler | {{ui:Collada (.dae)}} | Keeps groups, nested groups, components (shared, not copied), names and colors. Z up, meters. |
| Give it to a free-form modeler | {{ui:Rhino (.3dm)}} | Lab build. Meshes with paint colors, tags as layers, millimeters. See [Save a .3dm file](topic:export-model#save-a-3dm-file). |
| Use it in an animation or game program | {{ui:FBX with colors (.fbx)}} | Names, nesting, shared components, normals, texture coordinates and one color per paint, in the model's unit, Y up. Pictures are written only for a mesh with [baked maps](topic:uv#bake-maps), and then the download is a `.zip`. |
| Render it, or use it in a visualization program | {{ui:OBJ (.obj)}} or {{ui:glTF binary (.glb)}} | OBJ is the most widely read; it writes each group placement as a separate object, puts colors in an .mtl file beside it (keep the two together), and has no shared components. glTF keeps components and colors. |
| Put it on the web, in a game engine or in AR | {{ui:glTF binary (.glb)}} | One file with everything in it. |
| Print it in 3D | {{ui:Check for 3D printing (STL or 3MF)…}} | Checks the model is closed and faces the right way, then writes STL or 3MF in millimeters. A 3MF can keep the colors, each group or component an object of its own, for printing in several colors. See [Get a model ready for 3D printing](topic:print-3d). {{ui:STL for printing (.stl, millimeters)}} writes the whole model without the check. |
| Hand the surfaces to an analysis program | {{ui:NASTRAN mesh (.bdf)}} | Lab build. Every face as a shell element in millimeters, no solid elements. See [File formats](topic:formats). |
| Open it in BimCraft or another BIM program | {{ui:IFC for BimCraft (.ifc)}} or {{ui:IFC 4.3 for BimCraft (.ifc)}} | Each top-level group or component becomes one building element. The first writes IFC4; the second writes the same file as IFC 4.3: it is written as IFC4, then moved to 4.3 with every value checked against the 4.3 schema, and the status bar says how many notes the move had. |

The status bar confirms each export, for example "Exported House.stl (millimeters)." or "Exported House.dae (Collada 1.4.1, Z up, meters; components stay shared)."

## A script of the shapes (.scad)

{{ui:Export}} › {{ui:SCAD script, for script-based modelers (.scad)}} saves a text script: a module for each group and each component, and a call for each place a component stands (written once, called many times). Millimeters, Z up, always. It is the shape and not the steps that made it. Shapes that are not closed are written and counted in the status line. Our own Import reads the file back at the same size, without the colors. See [Formats](topic:formats).

## Before you export

- **Group your objects.** Collada, glTF and IFC keep groups and components as separate objects. Loose geometry goes out as one lump; in IFC it becomes one element called "Loose geometry".
- **Name them.** Group and component names go into Collada and IFC, so a wall called "North wall" arrives as "North wall".
- **Check face direction.** Faces showing blue-gray on the outside will point inward in the export. Fix them with {{ui:Reverse face}} (see [Erase and clean up](topic:erase#a-face-facing-the-wrong-way)).
- **For printing,** make the parts closed solids: select each group and check that {{ui:Entity info}} says "Solid: Yes". Then scale the model to the printed size, or scale it in the printer software.

## Send a model to BimCraft

1. Make each building part a group or component and name it.
2. Choose {{ui:Export}}, then {{ui:IFC for BimCraft (.ifc)}} (IFC4) or {{ui:IFC 4.3 for BimCraft (.ifc)}}.
3. Open the downloaded `.ifc` file in BimCraft.

For concept massing, use {{ui:Export}} › {{ui:Massing to BimCraft…}} instead: each group goes as a massing option with floors, floor areas and volume. See [Send massing to BimCraft](topic:massing-to-bimcraft).

The plain IFC export has no direct link between the two apps. Without [building classes](topic:building-class) every element is a generic building element proxy with no type or properties: it carries shape and name only; with them an element is a wall, a slab and so on, with its status and measured quantities. Closed groups become solid shapes; open ones become surfaces.

## Lines without faces

Edges that are not part of any face (guide-like lines, an imported site plan) go into OBJ and Collada as lines. glTF and STL have no place for them and leave them out. Guides and scenes are not exported to any format.

## Game engine set

A game wants more than the model: simpler copies to draw when an object is far away (levels of detail), and a plain shape to bump into (a collision shape). {{ui:Game engine set…}} makes both from the groups and components you select, and names them so that a game engine can tell which is which.

1. Select one or more groups or components. Loose faces and edges have to be grouped first.
2. Choose {{ui:Game engine set…}} (in the {{ui:Modify}} tools, in the Edit or Object menu, or search for "LOD" or "collision").
3. Choose how many {{ui:Levels of detail}} (0 to 4) and the percent of the triangles each keeps. It starts with three levels at 50, 25 and 12 percent.
4. Choose the {{ui:Collision shape}}.
5. Read the table and click {{ui:OK}}. One {{key:Mod+Z}} undoes it.

**The table** gives the triangles of each level and how far it {{ui:Strays by}}: the largest distance from 2,000 points spread over the original surface to the simpler one. It is measured at those points only, so a small spike between them can be missed. The simpler copies are made by joining the ends of the edges that matter least, first. Open edges, borders between two colors and texture seams are held where they are, so a very low percent can stop above the number asked for. Above 100,000 triangles the table is worked out when you press {{ui:Work out}}.

**Collision shapes:**

| Choice | What is made | Name |
|---|---|---|
| {{ui:None}} | Nothing | |
| {{ui:Box}} | One box round the object, along the object's own axes | `UBX_Crate_01` |
| {{ui:One convex hull}} | One shape stretched tight round the whole object | `UCX_Crate_01` |
| {{ui:A hull for each loose piece}} | A hull round every unconnected part, up to 32 | `UCX_Crate_01`, `UCX_Crate_02`… |

A hull is convex: it has no dents. A hollow or L-shaped object is covered roughly, with the hollow filled in. For a closer fit, model the object as separate pieces and give each its own hull.

**Names and tags.** The object becomes `Crate_LOD0`, the simpler copies `Crate_LOD1`, `Crate_LOD2` and so on, standing in the same place. Names keep letters, digits and `_`; anything else becomes `_`, and the window says so. The copies go on the tag {{ui:Levels of detail}} and the shapes on the tag {{ui:Collision}}, and both tags are hidden, so the model looks as before. Switch a tag on in {{ui:Tags}} to look at them. A component placed more than once gets its own copy for the selected placement.

**Run it again** on the object ending in `_LOD0` to replace its set, for example with fewer levels. The set is found by its names, so keep them as they are. The copies do not follow later changes to the object: run it again after editing.

**Export.** When a model has a set, {{ui:FBX with colors (.fbx)}} and {{ui:glTF binary (.glb)}} first ask {{ui:Write the game engine set}}. Ticked, the levels and shapes are written although their tags are hidden; not ticked, they are left out. OBJ, PLY and Collada write every object, hidden ones too: export those before making a set, or delete the set. Painted corner colors and a second UV set stay on the original and are not copied to the levels.

Not made: a dented object cut into several convex pieces, round (sphere or capsule) collision shapes, the glTF level-of-detail extension, switching levels by distance in ModelCraft's own view, and reducing the mesh you are editing.

## Save the view as an image

{{ui:Export}} › {{ui:Image of the view (.png)}} saves exactly what the 3D view shows, at its size on screen. {{ui:Image at twice the size (.png)}} saves it twice as wide and twice as tall (for print or a sharp slide), with dimensions and marks redrawn at that size rather than stretched.

For a picture that looks like daylight (sky, sun, soft shadows, glass), use {{ui:Export}} › {{ui:Render a picture…}} instead: see [Render a picture](topic:render).

For a clean picture, turn on [presentation view](topic:styles-shadows#presentation-view) ({{key:Shift+P}}) first: the axes, guides, section outlines and the selection are left out. Set up the camera, style and shadows the way you want them, or go to a [scene](topic:scenes); to save a moving film of your scenes, use {{ui:Export animation}} in the {{ui:Scenes}} panel.

## The view as a line drawing (SVG, PDF, DXF)

To hand over pages with title blocks as one PDF or as DXF, use [Sheets](topic:sheets).

{{ui:Export}} › {{ui:The view as a line drawing (SVG, PDF, DXF)…}} saves the view as clean vectors: a sheet to print at a scale, or layers to finish in a drawing program or a CAD program. (In the lab.) Choose:

- **Page.** The size of the drawing and a margin, or A4, A3, A2, A1 or Letter.
- **Scale.** In a parallel view (perspective off) the drawing is in millimetres at 1 : the number you give, so a 1 m box is 100 mm wide at 1 : 10 seen straight on. A perspective view has no scale: it is fitted to the page.
- **Pens.** The weight in millimetres, the line style (solid, dashed, dotted) and the color of each kind of line: cut lines, outline, edges and hidden lines; and the color of a plain cut fill. The pens are kept with the model, so the next drawing and the next person use the same ones. Changing them and saving a file is one Undo step.
- **Hidden edges.** Left out, or drawn with the hidden pen.
- **Shadows.** The shadow of each object on the ground from the sun of the view, in its own layer, with some see-through.
- **Shade the faces by the sun**, or write each face in its plain color.

Then press {{ui:Save the SVG}}, {{ui:Save the PDF}} or {{ui:Save the DXF}}.

### With a section

While a [section box or section plane](topic:sections) cuts the view, the drawing is cut the same way. Lines behind the cut are worked out from what is left, each cut closed solid is filled (with its [section hatch](topic:sections#hatch-by-material), drawn as lines, or with the plain fill color) and the edge of the cut is drawn with the cut pen. A shape that is not closed is cut but not filled.

### What each file holds

- **SVG:** one layer for each of shadows on the ground, faces, section fill, edges, outline, section cut and hidden edges, from the back to the front; inside each layer one group per object, with the object's name. A layer with nothing in it is left out.
- **PDF:** one page of vectors, the size of the drawing or of the page you chose. Print it at 100 % ("actual size") and a parallel view measures true at its scale; a line under the drawing gives the file name and the scale.
- **DXF:** the layers OUTLINE, CREASE, HIDDEN, CUT and FILL, each with its linetype, color and line weight. A parallel view is written at full size in the model's unit, so it can be dimensioned in a CAD program; a perspective view is written at page size. Faces that are not cut and shadows are not in the DXF.

Faces that lie in one plane and have one color are one path: a box side is one path. A face that cannot be seen is not written. Faces are written back to front, so what is in front covers what is behind; faces that cut through each other are not split. A picture on a face is written as its mean color. Not written: the pictures themselves, soft shadows, shadows that fall on faces, see-through faces and [section styles](topic:sections#section-styles) (a cut takes the hatch or the plain fill). The file is made on your computer; with a large model, a note first says it will be big, and Stop ends the work at any time.

### How long a view takes

After a view is made, a line under the buttons says how long it took and how much is in it, such as "Made in 1.8 s: 12,400 faces, 3,150 lines". (In the lab.) The faces are those of the model that were read, before flat ones are joined; the lines are the straight pieces drawn. The time is for making the drawing, not for saving the file.

While a view of more than 50,000 faces is made, the same place names the step at work. **Stop** ends it: nothing is saved, and the window is ready again. With hidden edges drawn dashed there are more lines to write, so it usually takes somewhat longer than with them left out. A larger model takes longer: on a fast computer about 1 second for 100,000 faces and about 5 seconds for 500,000, and more on a slower one. A model made of very many separate objects (tens of thousands) is slow to show and to stop; groups placed many times are lighter.

## Four views in one picture

{{ui:Export}} › {{ui:Four views in one picture…}} makes the picture a design review asks for: the model seen from the front, the right, the top and a corner, side by side in one image. (This build is the lab build.)

Choose:

- **Size.** 1600 × 1200, 2400 × 1800 or 3200 × 2400 pixels.
- **Background.** White, the color of the view, or see-through (the picture then has no background at all).
- **Colors.** The materials in their own colors, or everything in one clay color.
- **Names and scale bars.** Each view can carry its name, and the three flat views a scale bar with a round length.
- **Corner view.** Which corner it looks from (the front, right and above; the front, left and above; the back, right and above; the back, left and above), and whether it has perspective.

Front, Right and Top are drawn **without perspective, at one scale**, so you can compare them: a length that is 100 pixels in one is 100 pixels in the others. The corner view keeps the direction and perspective you chose and fills its own space.

Click {{ui:Make the picture}}, look at the preview, then {{ui:Save the PNG}}. Change a choice and make it again; the model itself is never changed.

The look is plain: soft shading where surfaces meet in corners and creases, and a dark outline round the model and along its sharp edges. Everything is drawn on your own computer. On a computer with no graphics card it takes longer, and the window says so.

An [assistant or script](topic:use-with-ai-assistants) can ask for the same picture and gets the image back.

A group that is open for editing shows the rest of the model faded: close it first to picture the whole model. Hidden things are left out. Not included: other sets of views, section cuts, and a sheet with a title block.

## Print the view, or save it as a PDF

- {{ui:Export}} › {{ui:PDF of the view (.pdf)}} saves a one-page PDF: the view at twice its screen size, with its dimensions, on an A4 page (Letter when the model is in feet and inches), landscape, with a line under it giving the file name, the date and the unit.
- {{ui:Export}} › {{ui:Print the view…}} puts the same page in front of your browser's print dialog. Choose a printer, or "Save as PDF".

The page shows the view as it is: there is no scale on a perspective view. For a drawing to scale, switch {{ui:Perspective}} off and look from {{ui:Top}} or {{ui:Front}}, and add [dimensions](topic:dimensions) for the sizes that matter. [Presentation view](topic:styles-shadows#presentation-view) leaves out the axes, guides and the selection; dimensions stay.
