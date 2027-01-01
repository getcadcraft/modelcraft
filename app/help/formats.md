---
title: File formats in detail
summary: Exactly what each format ModelCraft opens, imports and exports keeps, converts and leaves out.
section: reference
order: 50
keywords: formats, file types, vrml, wrl, amf, scad, csg, script, modelcraft, json, 3dm, nurbs, skp, collada, dae, obj, mtl, gltf, glb, stl, step, stp, ap214, ap242, ply, alembic, abc, cache, fbx, 3mf, ifc, dwg, dxf, units, axes, y up, z up, millimeters, limits, nastran, nas, bdf, analysis mesh, finite element
---

ModelCraft's model is in meters with Z (blue) up. Every format below is converted to or from that.

## ModelCraft (.modelcraft)

| What | Details |
|---|---|
| Open | {{ui:Open}} ({{key:Mod+O}}) or drop on the view. Files ending in `.json` are accepted too |
| Save | {{ui:Save}} ({{key:Mod+S}}), as a download |
| Keeps | Everything: geometry, faces and their colors, materials and imported textures, lamps, soft edges, groups, components, names, guides, scenes, the units, and the last camera and style |
| Leaves out | The undo history |
| Limit | 200 MB |

A file saved by a newer ModelCraft than yours is refused: "This model was saved by a newer ModelCraft (file version …). Update ModelCraft to open it." A file that is not a ModelCraft model says "This file is not a ModelCraft model (it is not JSON)." or "This is not a ModelCraft file we can open: …".

### The checksum in a saved file (lab build)

Every `.modelcraft` file saved here carries one line with a checksum of its own content (SHA-256). It tells whether the file is still exactly as it was written: whole, and not changed.

The line is the first one after the opening `{`: `"checksum": "sha256:…",`. Older versions of ModelCraft ignore it.

- When you open a file whose line does not fit its content, a message says that it was changed or cut short after it was saved. The file opens as it is.
- A file without the line (saved by an older version or by another program) opens without a message.
- The line is renewed at every save, so a file you edit here and save again is whole again.
- The sum is over the bytes of the file. A tool that rewrites the file, also one that only changes the line ends (CR LF and LF), makes it read as changed.
- It finds accidents: a broken download, a cut copy, a stray edit. It does not say who saved the file, and anyone who changes a file can write a new line.
- To check files without opening them, use `cadcraft verify` from the CadCraft command-line package for shells: it prints match, changed, no checksum or not readable for each file.

## USD (.usd, .usda, .usdc, .usdz)

Saved as `.usdz`, the file is Y up (viewers on phones); `.usda` and `.usdc` are Z up, unless you choose otherwise in {{ui:Save as}}.

Open, import, and {{ui:Save as}} or {{ui:Export}} › {{ui:USD (.usda, .usdc, .usdz)…}}. A USD file ModelCraft saved opens again with nothing lost; other programs' USD files open as meshes, groups, components, lamps and cameras. See [Save, open and export USD](topic:usd).

## Collada (.dae)

Import and export. The best format for trading models with other 3D modelers.

- **Export:** Collada 1.4.1, Z up, meters. One geometry per group or component definition; components are written once and placed by reference, so they stay shared. Faces with holes or concave outlines are split into triangles. Colors become materials. Loose edges are written as lines. Names that are not valid in the format are adjusted, and the exact name is kept alongside it.
- **Import:** triangles, polygons (with holes), triangle fans and strips become faces; lines become edges. Node transforms, the file's up axis and its unit are applied. A node placed in several places, or a geometry used by several nodes, comes in as a component; other nodes come in as groups. Material colors (diffuse) become face colors.
- **Not imported:** textures, skins and morphs, cameras, lights, some transform types (look-at and skew), and references to other files. The status bar counts them.
- **Lost on export:** which edges are soft. **On import,** triangulated surfaces stay triangles, with the diagonals softened so flat areas still read as one surface.

## OBJ (.obj, .mtl)

Import and export.

- **Import:** drop the `.obj` together with its `.mtl` and texture pictures (or import the `.obj` alone: it comes in with no materials, and the status bar names the `.mtl` it wanted). Read as meters with Y up. Each object (`o`, else `g`) becomes a [mesh](topic:meshes), its faces kept as they are (quads stay quads). Texture coordinates, normals and per-vertex colors are kept. A material's color picture (`map_Kd`, PNG, JPEG or WebP) comes in as a texture, with its scale and offset options; otherwise its color (`Kd`). Edges where the file's normals break are hard; with no normals, the file's smoothing groups decide. Other maps (bump, normal), points, lines and curves are counted and left out. OBJ has no unit, so a model made in millimeters or inches arrives at the wrong size (except an OBJ from PartCraft or ModelCraft, which names its unit in a comment and comes in at its true size): scale it after import (see [Rotate and scale](topic:rotate-scale#fix-an-import-that-came-in-the-wrong-size)).
- **Export:** meters, Y up, world coordinates. One object per group placement; components are written out in full at every placement. Meshes keep their own faces, texture coordinates and normals; faces joined by [soft edges](topic:soften) get a normal per corner. When the model has colors, a `.mtl` downloads beside the `.obj`. When it has imported textures, the `.obj`, the `.mtl` and the pictures download together as one `.zip`.
- **Limit:** 2 million vertices or faces; 64 MB of text.

## glTF (.glb, .gltf)

Import and export, glTF 2.0.

- **Import:** a `.glb`, or a `.gltf` together with its `.bin` and texture files: drop them on the view all at once (or pick the `.glb`). A `.gltf` given alone names the file it needs: "This .gltf file needs "…": open the .glb version, or drop the .gltf together with its files."
  - **Meshes** come in as [meshes](topic:meshes), one per mesh in the file, with the file's normals, texture coordinates and vertex colors kept on them. Edges where the file's normals break are hard; the rest are soft. A mesh used in several places stays shared.
  - **Nodes** become groups, named as in the file. Instanced meshes (EXT_mesh_gpu_instancing) come in as one mesh placed many times.
  - **Materials:** a base color texture (PNG, JPEG or WebP) comes in as a texture, placed by the file's texture coordinates (with any texture transform), and is kept when you save; otherwise the base color. Metal, roughness, normal maps, glass, clear coat, sheen and the other material extensions are read but not kept yet: the status bar says so.
  - **Lights** (KHR_lights_punctual): point and spot lights become [lamps](topic:lights). Directional lights are counted: the sun lights the model.
  - **Cameras** become [scenes](topic:scenes).
  - **Skinned characters** come in standing as the file rests them; their bones and animations, and morph targets, are counted and not kept yet.
  - **Compressed files** (Draco, meshopt) and quantized data are read. The decoders load only for a file that needs them.
  - Points and lines are counted and left out (a mesh holds faces). KTX2 textures are left out; the faces keep their color.
- **Export** (`.glb`): glTF 2.0 binary, meters, Y up. One mesh per definition, so components stay shared. Meshes keep their normals, texture coordinates and vertex colors; a [second UV set](topic:uv#a-second-uv-set-for-baked-light) is written as TEXCOORD_1; faces joined by [soft edges](topic:soften) carry smooth normals. Colors and materials become materials (a material as its color); imported textures are written as textures. Lamps that are on become point and spot lights (area lamps have no glTF equivalent and are left out); scenes become cameras. Loose edges are left out. A shape that lies more than 1 km from the origin of its group is written near 0, and its node moves it back, so it keeps its sizes. That works for a shape that lies out there as a whole: one that reaches from the origin to far away is written as it is, so make the far part a group of its own.
- **Limit:** files up to 300 MB; about 130 million numbers of geometry.

## STL (.stl)

Import and export.

- **Import:** binary or ASCII. STL has no unit: it is read as **millimeters**, the way printers and ModelCraft's own export write it; a PartCraft or ModelCraft STL whose header names meters or inches is read in that unit. Corners at the same point are joined, so a closed part comes in as a closed [mesh](topic:meshes). Colors in the file (the VisCAM / SolidView and the Materialize conventions) paint the faces.
- **Export,** for 3D printing: binary STL, **millimeters** (unless you choose another [unit](topic:formats#the-unit-of-mesh-files-and-gltf-text)), Z up. Triangles only: groups and loose edges are left out. Painted faces carry their color in the VisCAM / SolidView convention, which other programs ignore if they don't read it. Export closed solids for a clean print. An STL file keeps about seven digits, so more than 1 km from the origin its points sit on coarse steps (about a tenth of a millimeter at 1 km, half a millimeter at 5 km): the status bar says so, and a model near the origin has its true sizes.

## NASTRAN mesh (.nas, .bdf)

Import and export analysis meshes written as NASTRAN bulk data (a text file).

- **Import:** open or drop the `.nas`, `.bdf` or `.dat` file. Read: nodes (`GRID`), shell elements (`CTRIA3`, `CTRIA6`, `CQUAD4`, `CQUAD8`), solid elements (`CTETRA`, `CPENTA`, `CHEXA`, with or without midside nodes) and property numbers (`PSHELL`, `PSOLID`); short, long and comma-separated lines. The format states no unit and no up axis: the numbers are read as **millimeters with Z up**. With up to 50 solid elements, each one comes in as its own object; with more, you get the outer faces for each property number. A curved face is split at its midside nodes. Any other card (materials, loads, supports) is not imported, and the status bar counts each by its name. Coordinate systems are not applied. Include files are not followed and superelements are not read; their cards are counted with the others. This import is in the lab build.
- **Limits:** files up to 200 MB, with up to 5 million nodes and 5 million elements. A file that is not plain text is refused.
- **Export:** {{ui:Export}} › {{ui:NASTRAN mesh (.bdf)}} writes every face as a shell element (`CTRIA3` or `CQUAD4`) in millimeters. ModelCraft has surfaces only, so no solid elements are written. Add a material and the real shell thickness in your analysis program.

## STEP (.step, .stp)

Import and export. STEP is what part modelers and suppliers send: AP203, AP214 and AP242 files.

- **Import:** ModelCraft reads the file itself, in the page, and turns every solid into a closed [mesh](topic:meshes) of triangles: flat faces stay flat, curved faces (cylinders, cones, spheres, tori, B-spline surfaces) become many small flat ones, with the edges inside one curved face soft and the edges between two faces sharp. STEP files say their unit; the model comes in at its true size. An assembly comes in with every part where the file places it, each part its own mesh in a group named after the file. Colors, part names of the assembly tree and tolerances (PMI) are not read.
- **Export:** {{ui:Export}} › {{ui:STEP (.step)}} writes the model’s flat faces (AP214), and **STEP…** in the Surfaces panel writes its curves and surfaces (AP242). Both are written in the model’s unit: see [The unit of a STEP file](topic:export-model#the-unit-of-a-step-file).
- **Messages:** what was skipped or drawn coarser is added to the status line ("Notes: …"); a file with no solid, a damaged file or one past the limits says why and adds nothing.
- **Limit:** files up to 300 MB; 400 000 faces and 8 million triangles.

## Other CAD files

Import only, in the lab build: IGES, FreeCAD, SolidWorks parts, Fusion, Inventor, CATIA parts, NX, Creo, ACIS, Alibre, IronCAD, Solid Edge, Creo View and eDrawings. `.igs` `.iges` `.fcstd` `.sldprt` `.f3d` `.f3z` `.ipt` `.iam` `.CATPart` `.prt` `.sat` `.sab` `.smt` `.smb` `.ad_prt` `.ics` `.par` `.psm` `.asm` `.pvz` `.eprt` `.easm`

- **Import:** the CadCraft conversion engine reads the file in your browser (nothing is uploaded) and hands it over as STEP, which comes in like any STEP file: solids as triangle meshes at their true size. The first file of a format fetches that format's reader, a few megabytes.
- **While it reads:** A panel over the drawing says that the reader for its type is being set up, shows the step now running and the time so far, and has **Cancel**. It can take a while, longer the first time for a format, when the reader downloads. Creo and Solid Edge both use `.asm` for assemblies: the first bytes of the file decide which reader gets it.
- **The report:** after the import, a dialog says what was not carried (feature history, sketches, colors and more), whether any shape did not close, and how many public files the reader was tried on. **Save report** keeps the full list.
- Solid Edge, Creo View and eDrawings have only been tried on small test files made for testing, none saved by those programs; the one Solid Edge file had no faces and showed nothing.
- Some readers have been tried on one or two files. Compare the result with the original before you rely on it.

## SolidCraft (.sc, .solidcraft)

Import only. A SolidCraft design file saves the finished solids of the design beside its feature list.

- **Import:** ModelCraft reads the saved solids and makes every body its own [mesh](topic:meshes) in a group named after the design, named and colored as in the design, placed as the design places it, in **millimeters**. Flat faces stay flat, curved faces become many small flat ones (within a small distance of the exact face), and a body that is closed in the file comes in closed, so it passes {{ui:Check for 3D printing…}}. One undo step.
- **What stays in the file:** the design's dimensions and feature history do not come in, only the shapes. To change a dimension, open the file in PartCraft.
- **Messages:** the status line says how many bodies came in and how many are closed, and names what was left out: hidden bodies, bodies that could not be read, face colors (one color per body comes in). A file with no saved solids, such as the plain `.solidcraft` text form, says so and adds nothing.
- **Versions:** ModelCraft reads the body layout that SolidCraft 0.68 writes (the newest version we tried) and the one before it. Bodies saved in any other layout are left out, and the status line names the layout.

## .3dm

Import; export in the lab build. `.3dm` files hold NURBS models: polysurfaces, surfaces, meshes, curves and blocks.

- **Import:** ModelCraft reads the file itself, in the page. Meshes come in as they are; every face of a polysurface or extrusion comes from the render mesh saved with it in the file, else ModelCraft tessellates it (planes, NURBS surfaces, surfaces of revolution, extruded curves, extrusions; trimmed by their edges, closed polysurfaces as closed meshes). Curves become edges, blocks become components (blocks in blocks kept), layers become tags (hidden when off), the object's color (its own, its layer's or its material's) paints its faces. The file says its unit; the model comes in at its true size. Step by step: [Bring in a .3dm model](topic:import-3dm-files).
- **Messages:** the status line says how many faces came from saved meshes and how many were tessellated, and names what was left out: points, point clouds, text, dimensions, hatches, lights, SubD objects, faces on surface kinds not read yet, linked blocks.
- **With exact surfaces (in the lab):** a file with curves or surfaces asks first. **As meshes** is the import above; **With exact surfaces** puts the curves, trimmed surfaces and solids into the Surfaces panel as they are: see [Open a .3dm with exact surfaces](topic:nurbs-surfaces#open-a-3dm-with-exact-surfaces).
- **Limit:** files up to 300 MB.
- **Export (in the lab):** {{ui:Export}}, then {{ui:Rhino (.3dm)}}, writes the model's faces as meshes with paint colors, and tags as layers, in millimeters. Exact curves and surfaces are saved from the Surfaces workspace with {{ui:.3dm…}}. See [Export a model](topic:export-model#save-a-3dm-file).

## PLY (.ply)

Import and export, for meshes with colors (scans, 3D printing in color, other modelers).

- **Import:** ASCII and binary. Faces become a [mesh](topic:meshes) with their normals, texture coordinates and vertex colors kept; each face is painted the nearest of 4,096 colors so you see the colors now. PLY has no unit or axis convention: coordinates come in as they are (meters, Z up). A PLY with points only is a point cloud: it opens with the Point clouds add-on, which snaps and measures on its points (so do LAS, LAZ, E57, XYZ, PTS, PCD and PTX). See [Open a point cloud scan](topic:point-clouds).
- **Export:** binary PLY with positions, normals and colors (and texture coordinates when the model has them), in meters, Z up. A model reaching more than 1 km from the origin has its positions written as double, so they stay exact.

## OpenSCAD scripts (.scad)

- **Open:** {{ui:Import}}. A `.scad` script comes in as one component whose values at the top are fields in {{ui:Entity info}}. See [.scad scripts](topic:scad-scripts) for the fields, other files it includes, and what does not run.

## Script files (.scad) and .csg

Open and save. A text script of shapes, read by script-based modelers.

- **Save:** {{ui:Export}} › {{ui:SCAD script, for script-based modelers (.scad)}}. One `module` for each top-level group and for each component, each holding one `polyhedron` in its main paint color, then the calls at the end. A component placed more than once is written **once** and called once for each place, each call inside its own `multmatrix`. The first lines are comments: the model's name, "millimeters, Z up", and the counts. The file is always millimeters and Z up, whatever the {{ui:Up axis}} choice says.
- **It is the shape, not the steps.** Every object is written as its triangles. A component that was made from a script (Import of a `.scad` file, with its values as fields) is written as its shape too, not as the script it came from.
- **Open shapes.** Faces that close no volume are still written; the status line says how many shapes are open, and the file has a comment `// OPEN:` above each one. A script modeler will not treat those as solids, and nothing is healed here.
- **Open:** {{ui:Import}} reads `.scad` files and `.csg` files (the tree files such programs save, the same language). Each comes in as one component that keeps its text: {{ui:Edit script}} in Entity info changes it and runs it again. A file with no values at the top has no fields, only the Edit script button.
- **Colors do not come back.** Our own reader does not apply `color`, so a model saved here and opened again has its shape and size but no paint. Shapes that touch come back as one, since the script is a union.


## VRML (.wrl) and AMF (.amf)

Open and save. Two plain-text mesh formats that many viewers, 3D printing programs and other modelers read.

- **Open:** {{ui:Import}} (or drop the file on the view). VRML 97 and VRML 1.0 ascii (`.wrl`, also `.wrz`) and AMF (`.amf`, plain or zipped) come in as one group with one mesh for each object or shape, in its color. VRML numbers are meters unless the file says another unit in its second line (ours do); AMF names its unit. VRML is Y up and comes in Z up. A VRML 1.0 file is read in file order, as the format says: a Separator keeps what is inside it (moves, turns, colors) from the shapes after it, a Group does not. Not read from a VRML 1.0 file, and said in the import report: textures, lines, points, lights, cameras and Inline files; normals are computed.
- **Save:** {{ui:Export}} › {{ui:VRML, for viewers and other 3D programs (.wrl)}} or {{ui:AMF, for 3D printing and other 3D programs (.amf)}}. One shape (VRML) or object (AMF) for each top-level group or component, and one more, named Model, for faces drawn loose in the model. Each has its main paint color, the color that covers most of its surface: **a face painted another color keeps the main color in these files**. VRML is written in meters, Y up (the VRML standard); AMF in millimeters, as plain XML (not zipped), both unless you choose another [unit](topic:formats#the-unit-of-mesh-files-and-gltf-text). Hidden items are written too, as in OBJ.
- With nothing to write (an empty model, or only edges) the status line says so and no file is made.
- Not written: normals, textures and materials other than the color.

### Which way is up in the files

The Export menu has {{ui:Up axis}} with {{ui:As each format expects}}, {{ui:Y up}} and {{ui:Z up}}. It applies to OBJ, STL, PLY, VRML, AMF and Collada (.dae); the two FBX entries keep their own axes and GLB is always Y up. The model is Z up. As each format expects writes today's files: STL, PLY, AMF and Collada stand on Z, OBJ and VRML stand on Y. The choice only turns the file (never a mirror, so sizes, volume and the way out of every face stay), is kept in this browser, and the status line says which axis the file has.

### The unit of mesh files, and glTF text

The Export menu has {{ui:Unit}} with {{ui:As each format expects}}, {{ui:Millimeters}}, {{ui:Meters}} and {{ui:Inches}}. It applies to STL, OBJ, VRML and AMF. As each format expects writes today's files: STL and AMF in millimeters, OBJ and VRML in meters. The file of the 3D printing check stays in millimeters. STL and OBJ have no standard unit: ModelCraft writes it into the STL header or the OBJ comment and reads it back; other programs ignore it.

- {{ui:glTF unit}} is for GLB and glTF text: {{ui:Meters (standard)}} or {{ui:Millimeters}}. The glTF unit is the meter: other programs will read millimeter numbers as meters, 1000 times larger. A millimeter file carries a note in `asset.extras`.
- {{ui:Export}} › {{ui:glTF text, one self-contained file (.gltf)}} writes the same content as the `.glb` (materials, colors, textures, lamps) as readable text with the data inside it, with nothing beside it.
- Both choices are kept in this browser.

## FBX (.fbx)

Import and export. FBX 7 files (from 2011 on), binary or ASCII, are read by ModelCraft's own reader; export writes binary FBX 7.4.

- Meshes come in as [meshes](topic:meshes) with their normals, texture coordinates (every UV set) and vertex colors; a mesh several objects use stays shared. Objects become groups with their transforms (pivots, offsets and pre-rotations included).
- Materials: the diffuse texture — embedded in the file, or a picture dropped together with the `.fbx` — comes in as a texture (TGA pictures are kept as PNG); otherwise the diffuse color. A picture connected as normal map or as ambient color comes in as the mesh's normal or occlusion [map](topic:uv#bake-maps). Other material settings wait for the new material model.
- The file's up axis and unit are applied: everything comes in Z up, in meters.
- Point and spot lights become [lamps](topic:lights) (an FBX intensity of 100 is ModelCraft's default lamp, 800 lumens: FBX intensities have no unit). Cameras become [scenes](topic:scenes).
- Skinned characters come in at rest; bones and animations are counted and not kept yet. Directional and area lights, and geometry other than meshes (NURBS, curves), are counted and left out.
- FBX 6 and older files are refused: save them again as FBX 2011 or newer.
- **Export:** {{ui:Export}} › {{ui:FBX with colors (.fbx)}} writes one binary FBX 7.4 file with the meshes, their normals and texture coordinates (a [second UV set](topic:uv#a-second-uv-set-for-baked-light) as a second UV layer), one material per paint with its base color, the names of groups and components as named objects, and the nesting of the model as the file's tree. A component placed several times stays one shared mesh. The file is in the model's own unit (the unit is written in the file, so a program that converts to its own unit gets the real size) and Y up; the file says so in its settings. {{ui:FBX with colors, Z up (.fbx)}} writes the same file Z up (UpAxis 2 in its settings), with nothing turned, for a program that stands models up along Z; the Y up entry is unchanged, and you choose the one your program expects. Hidden placements and hidden faces are left out. A mesh with [baked maps](topic:uv#bake-maps) takes its pictures with it: the color picture, the normal map and the occlusion map (connected as the material's ambient color) are held inside the `.fbx`, and the download is a `.zip` with the `.fbx` and the pictures beside it. Unzip it before use; ModelCraft opens the `.fbx` with the maps on the mesh. Other pictures (textures) are not written: a face painted with a picture carries the picture's average color; export glTF to keep them. The base color is written as linear values, the way ModelCraft reads them back; if another program shows a color a little differently, check one color there the first time.

## Painted colors

Colors brushed onto a mesh with [Paint colors](topic:paint-colors), and the vertex colors a file brought in:

- **ModelCraft, glTF (.glb) and FBX** keep them, corner by corner. In an FBX file, faces with no material get a white one so the colors read true.
- **PLY** writes them as point colors, and **USD** as display colors (without transparency).
- **STL** writes one color per triangle (that of its first corner).
- **OBJ** and **3MF** write one color per face or triangle (the average of its corners), at most 16 brushed colors.
- **Collada, DWG and DXF** do not write them.

## Alembic (.abc)

Import only: geometry caches from animation and effects programs.

- Meshes (polygon and subdivision meshes) come in as [meshes](topic:meshes), with their texture coordinates and normals; transforms become groups. Alembic is Y up and is turned to Z up; meters.
- A cache with many samples (an animation) comes in at its first sample; the status bar says how many it has.
- Points, curves, NURBS surfaces, cameras and lights are counted and left out. Files in the old HDF5 layout are refused: save them again as an Ogawa Alembic file.

{{ui:Check for 3D printing (STL or 3MF)…}} checks the shape first and writes the selection, or everything shown. See [Get a model ready for 3D printing](topic:print-3d).

## 3MF (.3mf)

Export only, from {{ui:Check for 3D printing (STL or 3MF)…}}. 3MF core: one mesh in **millimeters**, Z up, with its colors as materials. Most slicers read it, and unlike STL it says its unit. Hidden things are left out. See [Get a model ready for 3D printing](topic:print-3d).

## DWG and DXF export (.dwg, .dxf)

For CAD programs. The model is written in its own unit: inches for feet-and-inches models, otherwise millimeters, centimeters or meters (the status bar names it).

- **Faces** become 3D faces (triangles). Lines inside a face, and soft edges, are written invisible, so the faces look like ModelCraft's.
- **Loose edges** become lines.
- **Groups and components** become blocks: a component is written once and placed as often as it is used, turned and mirrored copies included. A group that was stretched after it was turned (so it is slanted) is written out in place instead.
- **Colors:** DWG keeps each face's color exactly; DXF uses the nearest of the 255 standard CAD colors.
- **Versions:** DWG is written as AutoCAD 2004 (AC1018), which CAD programs from 2004 on open. DXF is R12 (AC1009), the version every CAD program reads; R12 has no unit field, so tell the CAD program which unit to use.
- **Not written:** guides, dimensions, scenes, and the camera.

## IFC from an imported CAD file

For a file the conversion engine opened, {{ui:Export}} > **IFC from the opened file (conversion engine)** writes it as IFC 4 from the engine's own model of the file (lab build).

- It is the file as it was read: changes you make after opening are not in it. ModelCraft's own IFC exports write the model as it is now.
- Every body is one element. Bodies made only of flat and cylindrical faces are written as **exact faces**. Every other body is written as triangles: **closed triangles**, or **open triangles** when gaps remain (do not rely on a volume taken from those).
- A box after saving says how many parts were written each way. In the file, each element's property set `CadCraft_Convert` says the same.
- The button appears once a file has been opened through the engine. After a reload, open the file again first.

## IFC (.ifc)

**Opening** (lab build). {{ui:Open}}, {{ui:Import}} or drop an IFC file (IFC2X3, IFC4 or IFC 4.3) to bring a building model in to render, present and model around. It is added to the model on screen. A zipped `.ifczip` opens the same way; the XML form (`.ifcxml`) is not read here. Files over 300 MB are refused.

1. Choose {{ui:Import}} and pick the `.ifc` file. Wait for the report, read it and close it.
2. In the {{ui:Outliner}}, open the file's group, then a level, and click a door.
3. Read its values under **From the IFC file** in Entity info.
4. In {{ui:Tags}}, hide the walls tag to look inside; show it again when you are done.

- The file becomes one group, with a group per level in it, and in each level every element as a named group.
- Each element is tagged by its class (Walls, Doors, Windows, Slabs and so on). Hide a tag in {{ui:Tags}} to hide that class.
- **Tags** in the report chooses how the elements are tagged: **By class** (the default), **By layer** (the layers the file's author sorted it by, such as `A-WALL-EXT`) or **None**. Changing it is one step of its own that Undo takes back, and the choice is kept for the next file you open. An element on no layer gets no tag under By layer. Layer names are cut to 80 characters and at most 500 layers are read. A file with no layers says so and By layer is off. Tags of your own are kept: one named like a layer is used, and it stays when you switch away; only the tags the import made are removed once nothing uses them.
- Walls, slabs, doors, windows and the other classes ModelCraft knows also get that building class, so they export as such again.
- Select an element (open its level group first) to read its class, layer, type, mark, level, materials, property and quantity values under **From the IFC file** in Entity info. They are read-only.
- A level with more than 500 elements lists them in the Outliner once you open it.
- A shape used many times is stored once. Sizes are true: the file's units become meters. A model placed more than 10 km from the origin is moved there, and the report says by how much.
- A panel shows the progress, with Cancel; a report then says what came in. Undo removes it in one step.
- Not brought in: grids, annotations, spaces and the file's drawings. Materials keep their names and colors; see-through ones come in solid. Changes are not written back into the file you opened.

**Exporting**, for BimCraft and other BIM programs. IFC4 with a project, a site, a building and its storeys. Each top-level group or component becomes one building element with its name (of its building class when it has one, else a generic proxy); closed ones are written as solid shapes (faceted breps), open ones as surface models; holes in faces are kept. Loose geometry at the top level becomes one element called "Loose geometry". Materials and the properties read from an IFC file are not written.

**Storeys:** {{ui:Export}} › {{ui:IFC storeys…}} lists them, each with a name and an elevation ({{ui:Add storey}}, or {{ui:Guess from the model}}, which makes one storey for each height your top-level groups stand on). On export, each group or component goes on the storey at or below its lowest point, and keeps its place. With no storeys, everything goes on one storey, "Level 1", at 0. The storeys are saved in the ModelCraft file.

## DWG (.dwg) and DXF (.dxf)

Import as lines on the ground (hatches and 3D faces as faces); export as described above. See [Model on a site plan](topic:site-plan).

- **Read:** lines, polylines (with arcs), 3D polylines, circles, arcs, and block references including arrays, from model space. Invisible objects (such as the hidden states of a dynamic block) are left out. Curves become 48 straight pieces per full turn.
- **Read since 0.4:** splines and ellipses (as edges), text, multiline text and attribute values (as edges in a single-stroke lettering), hatches (faces with holes), 3D faces and solid fills (faces), and dimensions (drawn from the drawing's own dimension blocks).
- **Blocks:** 3D faces and solids in a block take its whole placement: its height, its scale in each direction, its tilt and its mirroring. Lines, curves, text and hatches go on the ground as they are seen from above, also when they are drawn on a tilted plane. Solid fills lie flat at their own elevation. A hatch, solid fill or text plate standing upright has no area from above: it is left out and counted.
- **Read since 0.7:** 3D solids, regions and bodies (their ACIS data, DWG and DXF of every version), each as its own group, closed ones as solids. Faces on surfaces other than planes, cylinders, cones, spheres, tori and simple spline surfaces are left out and listed.
- **Not read:** points, tables, multileaders, images, and anything in paper space.
- **Units:** taken from the drawing when it says. If not, ModelCraft asks.
- **DXF** must be ASCII. Binary DXF is refused.
- **DWG** files from AutoCAD R13 up to the current format (AutoCAD 2018 and later; AC1012 to AC1032) are read by ModelCraft's own DWG reader, in the page; it is part of ModelCraft, so it works offline whenever ModelCraft does. Older versions (R12 and before) and badly damaged files cannot be read; save them as DXF.
- **Limits:** coordinates more than 10,000 km from the origin, or more than 2 million line pieces, are refused.

## SKP files

{{ui:Import}} (or drop the file on the view) reads SketchUp files with ModelCraft's own reader, in the page: nothing is uploaded, and it works offline whenever ModelCraft does. Tested with files from SketchUp 3, 6, 7, 2014, 2017, 2018, 2020, 2025 and 2026; other versions should open too, but have not been tried yet. The model comes in as one group named after the file. One {{key:Mod+Z}} takes it away again. Step by step: [Bring in an SKP model](topic:import-sketchup-files).

- **Kept:** faces with their holes, groups (as groups) and components (as components, shared), their names and placements, colors, tags on groups and components, edges that are not part of a face, and soft and smooth edges, so curved surfaces stay smooth.
- **Colors:** a face's own material gives its color. A material painted on a group or component becomes that placement's paint, so faces inside with no color of their own take it, as in SketchUp; a component painted two colors stays one component.
- **Tags** on groups and components become ModelCraft tags, shown or hidden as they were. Tags on loose faces and edges are not kept (ModelCraft tags groups and components only); the status bar counts them.
- **Hidden things come in hidden** (faces, edges, groups, components, and faces and edges on a hidden tag), so you see what SketchUp showed; {{ui:Unhide all}} shows them.
- **Textures:** a face painted with a textured material keeps its texture, placed as in the file, and the ModelCraft file keeps the image. A texture on a whole group or component, a texture missing from the file, or an image browsers can't show (such as a Photoshop file) keeps only its material's color.
- **Left out, and counted in the status bar:** images placed in the model. Text, dimensions, guides, section planes, scenes and styles are not read.
- **Units:** SketchUp files are in inches inside; ModelCraft converts them, so sizes come out right in any unit.
- **Saving `.skp`** is not built. To take a model back to SketchUp, export Collada (`.dae`).

## Animated GIF (.gif) and MP4

GIF in: [Trace a moving picture](topic:trace-a-moving-picture) reads an animated GIF, every frame with its delay. GIF and MP4 out: the same tool saves your drawings as a flipbook.

## Not supported

ModelCraft cannot save 3DS or SketchUp (`.skp`) files.
