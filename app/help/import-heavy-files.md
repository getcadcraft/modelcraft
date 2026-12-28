---
title: Reduce a heavy file as it comes in
summary: When an imported file holds more triangles than a limit, ModelCraft asks whether to bring it in as it is or reduce it to a share or a number of triangles, object by object.
section: tasks
order: 103
keywords: stop, cancel, opening a large file, level of detail, frame rate, slow view, zoom out, import, reduce, decimate, heavy, triangles, polygons, lighter, simplify, large file, glTF, OBJ, STL, FBX, 3dm, STEP, limit, undo
---

A scan or a CAD export can hold millions of triangles. When a file you import holds more than the limit in Settings (two million to start with), ModelCraft stops after reading it and asks what to do.

## Choose

1. Import a file, for example with File > Import.
2. In the **Heavy file** window you see how many triangles came in and in how many objects.
3. Pick **Reduce it** and either a **share to keep** (percent) or a **number of triangles to keep**, or pick **Bring it in as it is**.
4. Tick **Remember this choice for the next import** if you want the same answer next time, then choose **Continue**.
5. The reduction runs off the page, so ModelCraft stays usable. **Stop** ends it and the file stays as it came in.
6. The status line says how many triangles came in and how many were kept.

## What Reduce does

- It uses the same method as the Decimate modifier: it removes the triangles that change the shape least.
- It works object by object. Small objects keep their triangles and the heavy ones give most: every object keeps at most the same number, chosen so the total matches your share or number.
- Open borders, edges between two materials, sharp edges and texture seams stay exactly where they are, so outlines, color regions and UVs do not move.
- A closed surface stays closed: the status line shows the open edges before and after.
- Names, groups, placements and materials stay. A corner keeps its own UV.
- A face with more than three corners comes out as triangles.
- Positions are kept in 64-bit numbers. The outside size of an object can still shrink a little where the surface is curved, because the corners that move are pulled towards the surface, not outwards.
- The count you asked for is a goal. When borders, material edges and seams hold more triangles than that, the result is higher, and the status line says the real number.

## Undo and settings

Reduce is one more undo step called **Reduce import**: Edit > Undo brings the full objects back. Objects with modifiers, a lattice or a curve are left as they are, and so are objects that are not meshes (the SketchUp reader draws its faces as plain geometry, not as meshes). Animated meshes are left as they are.

Settings > Heavy files on import sets the limit, and whether ModelCraft asks, never reduces, or always reduces (with a share you set). A setting that reduces without asking removes triangles for good in what you import from then on, apart from Undo.

## Heavy objects in the 3D view

An object you keep whole can still draw quickly. When an object holds more than 100,000 triangles (and no more than 1,500,000), ModelCraft makes two simpler copies of it in the background, with about a quarter and about a sixteenth of the triangles. The 3D view draws a copy while the object is small on screen and the full object again as you come closer. The status line says when the copies are ready.

- **Only drawing changes.** Picking, snapping, measuring, saving, export and PNG pictures of the view use the full object. The object in the file is not touched.
- **Setting:** Settings > Heavy objects in the 3D view. **Balanced** is the start. **Late, for the best looks** swaps to a copy only when the object is very small, **Early, for the most speed** swaps sooner, and **Off** always draws every triangle. The choice is kept on this computer.
- **Memory:** the copies take extra memory. They are never saved, and they are dropped when the object is hidden, deleted or changed, or the setting is off.
- Every triangle is drawn while a section cut or section box is on, in the Wire look, with soft edges shown dashed, and for the object you are editing.
- Objects with painted colors, a paint mask or baked pictures, curve objects and lattices are always drawn full.
- To take triangles out of a file for good as it comes in, use **Reduce** above.

## Stop a file that is still opening (in the lab)

A file that takes more than a moment to open shows a card with its name, what is happening and a {{ui:Stop}} button ({{key:Esc}} does the same). The 3D view stays live while an import is read, so you can look around your model.

- **Which files.** Imports of glTF, GLB, OBJ, STL, PLY, STEP, 3DM, DXF, DWG, SKP, Collada, FBX, Alembic, USD, NASTRAN, `.sc` and `.solidcraft` designs, Unity packages and the other scene formats, and opening a `.modelcraft` or USD model.
- **Stop** during reading leaves your model as it was: nothing is added, there is no undo step, and you can import the same file again.
- **The last step cannot be stopped.** Placing the read objects into the model holds the window for a moment, so Stop goes away and the card says so. To take back a finished import, use Edit > Undo.
- **A large `.modelcraft` model** is read off the page, so the window keeps drawing. Stop leaves your open model, its undo steps and its file name. Once ModelCraft starts putting the new model in place it cannot be stopped, and the card says {{ui:Putting the model in place}}.
- **Their own Stop.** IFC and the formats read by the conversion engine (IGES and others) have their own panel with {{ui:Cancel}}.
- **No Stop** for OpenSCAD scripts, files that an add-on reads, or when your browser cannot start a background reader (the card then says that reading cannot be stopped).
- A glTF file packed with Draco compression is read the older way, without the card.
