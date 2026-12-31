---
title: Open, save, import and export
summary: The ModelCraft file, what you can bring in and send out, where files go, and what changes offline and between browsers.
section: start
order: 30
keywords: file size, big file, size map, what makes the file big, open, save, import, export, file, 3dm, skp, recover, autosave, recent, desktop, open in 3d, handoff, download, modelcraft file, dae, collada, obj, gltf, glb, stl, step, stp, ifc, dwg, dxf, formats, offline, save as, restore points, open without restore points, remove all points
---

ModelCraft reads and writes files on your computer. Nothing is uploaded: a file you open is read inside your browser, and a file you save is a download. See [Where your files go](common:your-files).

## Formats at a glance

| Format | Open | Import | Export | What it is for |
|---|---|---|---|---|
| ModelCraft (`.modelcraft`) | yes | no | {{ui:Save}} | Your working file. Keeps everything. |
| USD (`.usd`, `.usda`, `.usdc`, `.usdz`) | yes | yes | {{ui:Save as}}, {{ui:Export}} | Rendering and scene-assembly programs. ModelCraft's own USD keeps everything. See [Save, open and export USD](topic:usd). |
| SketchUp (`.skp`) | no | yes | no | Bringing in models from SketchUp. Keeps groups, components, colors, textures on faces, tags and soft edges. See [Bring in an SKP model](topic:import-sketchup-files). |
| Collada (`.dae`) | no | yes | yes | Trading models with other 3D modelers. Keeps groups, components and colors. |
| OBJ (`.obj`) | no | yes | yes | Rendering and visualization programs. |
| glTF (`.glb`, `.gltf`) | no | yes | `.glb` only | Web viewers, game engines, AR. |
| STL (`.stl`) | no | yes | yes | 3D printing (in millimeters). |
| PLY (`.ply`) | no | yes | yes | Meshes with colors: scans, color printing. |
| Gaussian splats (`.splat` `.spz` `.ksplat`, and a PLY in the splat layout) | no | yes | no | Colored marks, or true splats with the Point clouds add-on: see [Open a point cloud scan and model over it](topic:point-clouds). |
| NASTRAN mesh (`.nas`, `.bdf`, `.dat`) | yes | yes | `.bdf` | Analysis meshes, in millimeters with Z up (lab build). See [File formats](topic:formats). |
| FBX (`.fbx`) | no | yes | yes | Models from and for animation and game programs (read: FBX 2011 and newer; written: binary FBX 7.4). |
| Alembic (`.abc`) | no | yes | no | Geometry caches, at their first sample. |
| STEP (`.step`, `.stp`) | no | yes | yes (lab build) | Parts from part modelers and suppliers, as closed meshes at their true size. Export writes flat faces in the model’s unit. See [File formats](topic:formats). |
| SolidCraft (`.sc`, `.solidcraft`) | no | yes | no | A design's saved solids, each body its own shape, closed where the body is closed, ready for the print stage. Dimensions and history stay in the file: open it in PartCraft to change them. See [File formats](topic:formats). |
| IGES, FreeCAD, SolidWorks part, Fusion, Inventor, CATIA part, NX, Creo, ACIS, Alibre, IronCAD, Solid Edge, Creo View, eDrawings | no | yes | no | Solids as triangle meshes through the conversion engine (lab build). See [File formats](topic:formats). |
| `.3dm` | no | yes | yes (lab build) | NURBS models: polysurfaces, meshes, curves, blocks and layers, as meshes, edges, components and tags. See [Bring in a .3dm model](topic:import-3dm-files). |
| 3MF (`.3mf`) | no | no | yes | 3D printing, with colors (in millimeters). From {{ui:Check for 3D printing (STL or 3MF)…}}: see [Get a model ready for 3D printing](topic:print-3d). |
| IFC (`.ifc`, `.ifczip`) | yes | yes | `.ifc` only | BIM programs, and BimCraft. Opening or importing one brings the building in by level and class (lab build; the report can tag by layer or not at all), see [File formats](topic:formats#ifc-ifc). Lamps are written as light fixtures (tick {{ui:Lights}} in the Export menu); only BimCraft reads them back. |
| DWG (`.dwg`) | no | yes | yes | A site plan or floor plan to model on; sending the model to a CAD program. |
| DXF (`.dxf`) | no | yes | yes | The same, for any CAD program. |

[File formats in detail](topic:formats) lists exactly what each format keeps and leaves out.

## The ModelCraft file

{{ui:Close}} in the {{ui:File}} group closes the open model and leaves an empty one, asking first when there are unsaved changes.

A `.modelcraft` file keeps the whole model: geometry, groups, components, guides, scenes, the units, and the camera and style you were using when you saved. It does not keep the undo history.

### Open a model

1. Click {{ui:Open}} in the {{ui:File}} group, or press {{key:Mod+O}}.
2. If the model on screen has unsaved changes, ModelCraft asks: "This model has changes that are not saved. Save a copy first?" Choose {{ui:Save a copy}}, {{ui:Discard changes}} or {{ui:Cancel}}.
3. Pick the `.modelcraft` file.

The model opens in the units it was saved in, with the camera it was saved with. You can also drop a `.modelcraft` file onto the 3D view, or click one in the list of recent files on the start card (browsers that can reopen a file, and the desktop app).

:::desktop
In the desktop app, double-clicking a `.modelcraft` file opens it in ModelCraft, and so does **Open with** on a Collada, OBJ, glTF, DWG or DXF file (it is imported into a new model).
:::

### Save a model

Click {{ui:Save}} or press {{key:Mod+S}}. The browser downloads `<name>.modelcraft`, where the name is the file you opened, or "Untitled" for a new model.

:::desktop
In the desktop app, {{ui:Save}} writes the file you opened in place. A new model asks where to save it.
:::

- {{ui:Save as}} ({{key:Mod+Shift+S}}) saves a copy as a `.modelcraft` file or as [USD](topic:usd); where the browser can, it asks for the name and the place. Otherwise rename the downloaded file: the next save after you open the renamed file uses the new name.
- Each save is a new download. Depending on the browser's settings, it goes straight to your downloads folder or asks where to save. If a file with that name is already there, most browsers add a number, such as `Untitled (1).modelcraft`.

:::chromium
To choose the folder every time, open the browser's settings, search for "downloads" and turn on "Ask where to save each file before downloading".
:::

:::firefox
To choose the folder every time, open **Settings**, then **General**, and under "Downloads" choose "Always ask you where to save files".
:::

:::safari
To change where downloads go, open **Safari**, then **Settings**, then **General**, and set "File download location".
:::

### If the file changed on disk

In CadCraft Studio, the desktop app, {{ui:Save}} writes into the file you opened. If another program or computer has written that file since you opened or last saved it, Studio asks before it writes anything and gives the time of the change: {{ui:Save over it}} writes your model over the changed file, {{ui:Save as a new file}} keeps the changed file and asks where to save yours (suggested: the name with " (2)"), and {{ui:Cancel}} writes nothing and leaves your model unsaved. A file that nobody else touched saves without a question. In a browser {{ui:Save}} downloads a copy, so the file you opened is never written over. This is in the 0.16 lab build.

### Start a new model

Click {{ui:New}}. If there are unsaved changes, ModelCraft asks first. A new model starts empty, in your locale's unit (feet and inches in the United States, millimeters elsewhere), with no scenes.

### If the browser closes before you save

ModelCraft keeps a copy of unsaved work in your browser a couple of seconds after each change. The copy is written in the background, so a big model does not hold you up while it is kept. If the tab or the browser closes before you save, the next time you open ModelCraft it asks "Recover your work?". Recovering opens the model as it was, not yet saved to a file: save it to keep it. See [Recover your work](common:recover).

### From CadCraft: Open in ModelCraft

In the CadCraft drafting app, **View**, then **More**, then **Open in ModelCraft** hands the open drawing to ModelCraft in a new tab, as a DWG. It arrives the way an imported DWG does: lines on the ground, in a group, ready to model on. Nothing is uploaded; the file passes through your browser's own storage.

### What makes the file big

A large model is slow to save, and it helps to know why. **Model info**, then **Size**, draws the file as boxes: the bigger the box, the more of the saved file it takes. Pictures, components, groups, meshes, materials, scenes and the loose geometry at the top level each get a color, and a legend sits under the map. A component placed fifty times is one box, marked "placed 50 times", because the file keeps it once.

- **Click a box** to pick it. For a group or a component, its placements are also selected in the model and shown in the Outliner. The Size window does not block the model while this tab is open, so you can keep working beside it.
- **Double-click a box**, or press {{key:Enter}}, to go inside it and see its parts. The line above the map shows where you are; click an earlier step, or press {{key:Backspace}}, to go back out.
- **Arrow keys** move between boxes. Each box has a spoken name with its size and its share of the part around it.
- **Largest things** lists the twenty biggest things with name, kind, size and share. Click a heading to sort by size, name or kind; click a row to mark its box in the map.
- **Where used** selects the placements of the picked group or component. **Purge unused** removes groups and components that are not placed anywhere; **Undo** brings them back.

The sizes are those of the text Save writes, which is not compressed, so the total is the size of the saved file (the File section shows the same number). Very small parts, under 0.2% of the box they sit in, are gathered in one **Other** box. ModelCraft has no picture resize yet, so a large picture cannot be shrunk from here; replace it with a smaller one.

### Attach files to a model

A model can carry other files with it: a lesson worksheet, a data sheet, a picture, a PDF. The list is the {{ui:Attachments}} section of the right panel; click its heading if it is closed. Attached files are new in 0.15 and are in the lab.

1. Click {{ui:Add files…}}, or drop files on the list.
2. Type in a name box to rename a file.
3. {{ui:Open a copy}} shows a PDF, a picture or a plain text file in a new tab. For any other kind of file the button reads {{ui:Save to open}}: save it, then open it with the program you use for it.
4. {{ui:Save a copy}} saves the file as it was attached. The × button takes it out of the model.

Adding, renaming and removing are one {{ui:Undo}} step each. The files travel inside the `.modelcraft` file (and inside ModelCraft's own USD), so anyone you send the model to gets them too.

- One file can be at most 10 MB, and all the files of a model at most 25 MB together, in up to 100 files. The list says which file was refused and why.
- Other export formats do not carry them.
- An earlier ModelCraft opens the model but does not keep the attached files when it saves.

**Duplicate a file** (lab build). Each recent file has a {{ui:Duplicate}} button beside the remove button; with the keyboard focus on the file, Ctrl+D (Cmd+D on a Mac) does the same. The copy is byte for byte the same file, named "name copy" (then "name copy 2"), keeps your description, goes to the top of the list and is not opened. In CadCraft Studio and the desktop apps it is written straight into the original's folder. In a browser the save window opens in that folder with the name filled in, because a page may not write beside a file without it; the browser may first ask to read the file, and Cancel leaves everything as it was. A downloaded file has no folder, so its button is greyed and says why: open it and use {{ui:Save as}}. A file you saved as a download is listed only in a place left over beside files that can be reopened.

**Rename, delete and the file's menu** (lab build). Right-click a recent file (on a touch screen press and hold it; with the keyboard press the menu key or Shift+F10) for **Open**, **Duplicate**, **Rename…**, **Delete…** and **Remove from this list**. **Rename…** (or F2 on the file) turns the name into a text box: Enter renames the file itself, Esc leaves it. The ending stays as it is, and a file of the same name is never replaced. Where the browser cannot rename a file where it is, **Save under the new name** opens the save window, writes the file there and then removes the old one. **Delete…** (or the Delete key on the file) asks first, then removes the file from the computer, not only the entry, and it cannot be undone. **Remove from this list** leaves the file where it is. A file that is open in this window has to be closed first. An action that cannot work is greyed and says why: a downloaded file, for one, is out of the app's reach.

## Import

Importing adds a file to the model you have open; it does not replace it.

1. Click {{ui:Import}} in the {{ui:File}} group, or drop the file on the 3D view.
2. Pick a SketchUp, Collada, OBJ, glTF, FBX, PLY, STL, Alembic, STEP, `.3dm`, USD, DWG or DXF file.

   The file arrives as **one group**, selected, and the view zooms to show it. The status bar says what came in, and lists anything it could not import, such as "Not imported: 2 texture".

3. To work on its geometry directly, double-click the group to edit inside it, or click {{ui:Explode}}.

Some things to know:

- **Size and up direction:** Collada files say their unit and which axis is up, and ModelCraft converts them. glTF is always in meters. OBJ files carry no unit: ModelCraft reads them as meters, with Y up. If an OBJ comes in 1000 times too big or too small, use [Scale](topic:rotate-scale) with a factor such as `0.001` or `1000`.
- **DWG and DXF** come in as lines (edges) on the ground; hatches and 3D faces come in as faces. If the drawing does not say its unit, a dialog titled "Drawing units" asks what one drawing unit is. A second dialog, {{ui:How the drawing comes in}}, lets you choose what text, dimensions and hatches become (letters as lines, text labels, flat plates, or left out; lines, dimensions or left out; one filled face, lines or left out) and keeps each block's layer, name, attributes and handle under {{ui:From the drawing}} in Entity info. See [Model on a site plan](topic:site-plan).
- **Limits:** files over 300 MB are refused for import, and over 200 MB for opening. Files with more than 2 million vertices or faces are refused as too big. An OBJ over 64 MB is refused before it is read. Text files (Collada, OBJ, ASCII STL, USD text) are read a piece at a time, about 4 MB, so no single block of text holds a whole file; a 16 MB OBJ used about 0.5 GB of memory while it opened in our test.

## Export

1. Click {{ui:Export}} in the {{ui:File}} group.
2. Choose a format: {{ui:glTF binary (.glb)}}, {{ui:Collada (.dae)}}, {{ui:OBJ (.obj)}}, {{ui:STL for printing (.stl, millimeters)}}, {{ui:PLY with colors (.ply)}}, {{ui:NASTRAN mesh (.bdf)}} (lab build), {{ui:USD (.usda, .usdc, .usdz)…}}, {{ui:IFC for BimCraft (.ifc)}}, {{ui:DWG for CAD (.dwg, 2004)}} or {{ui:DXF for CAD (.dxf, R12)}}.

{{ui:DWG}} and {{ui:DXF}} first ask {{ui:How faces are written}}: {{ui:Separate 3D faces}} (every triangle a 3D face, as before), {{ui:One mesh per group}} (the faces of each group, per colour, as one polyface mesh: a polyline with the mesh flag in DXF R12, which has no other mesh, and a polyface mesh in DWG) or {{ui:Edges only}} (the lines of the edges, no faces). When the model has a subdivided object, choose {{ui:Smooth result}} (the shape as it shows) or {{ui:Control cage}} (the coarse mesh before the subdivision). Your choice is remembered.

The browser downloads the file, named like the model. The whole model is exported, not just the selection. glTF, Collada and OBJ files are written in the background, so ModelCraft keeps working while a big model exports; the download starts when the file is ready. An empty model is not exported: "The model is empty: draw something first." See [Export a model for other programs](topic:export-model).

## Online and offline

Everything in ModelCraft runs on your computer. Once the app is loaded, modeling and saving work without a connection.

The parts that read and write other programs' files are not downloaded at the start, so that ModelCraft starts sooner. They load when a file first needs them:

- **Export.** Soon after something is in the model, the parts for glTF, Collada, OBJ, STL, PLY, FBX, IFC and DXF load by themselves, one after another. If the connection is lost after that, these exports still work.
- **Import, and the other export formats.** Be online the first time you use a format in a tab.

With the app saved for offline use, these parts are on your computer from the start. When a part cannot be loaded, the status line says so, no file is written and the model stays as it is: see [Troubleshooting](topic:troubleshooting#the-part-of-modelcraft-for-this-format-could-not-be-loaded).

To open ModelCraft with no connection at all, save it for offline use while you are online:

1. Click {{ui:Save for offline}} in the app bar at the top.
2. The button counts up ("Saving 40 of 212") while it saves. ModelCraft saves its own files (its DWG reader among them), this help and the 3D library, so it can take a while.
3. When the button reads {{ui:Offline ready}}, ModelCraft opens from the same address with no connection, and DWG import works offline too.

Click {{ui:Offline ready}} later for {{ui:Save again (get the newest version)}} or {{ui:Remove the offline copy}}. If the button reads {{ui:Could not save}}, some files did not download: check the connection and click it to try again. {{ui:Offline not available}} means this browser window cannot keep a copy (private windows and some managed computers). See [Working offline](common:offline).

Cloud saving is not available yet. Every model lives where you save it.

:::offline
You are offline. You can keep modeling and saving. Unless the app bar shows {{ui:Offline ready}}, don't reload this tab until you are online again.
:::

## Desktop app

:::desktop
You are using ModelCraft in CadCraft Studio, the desktop app with all eight apps. Files open and save where you choose.
:::

## Restore points, Revert and Repeat

- {{ui:Save a restore point...}} (Edit menu) keeps a named copy of the whole model inside the open file. {{ui:Restore points...}} lists them with the date, the time and its time zone; {{ui:Bring back}} puts one back as a single step, so {{ui:Undo}} returns to where you were. You can rename or delete a point. A file holds up to 20 points and about 6 MB of them; when a new point does not fit you are told and nothing is thrown away. Points are saved with the file (save it to keep them) and are not part of undo or of exports.
- {{ui:Revert to the saved file}} puts the model back as it was when you last saved or opened it. It is one step too, so Undo brings your edits back. A model that was never saved has nothing to go back to. It restores the model; the view and the settings stay as they are.
- {{ui:Open without restore points}} (beside {{ui:Open}} in the File menu; in the toolbar layout, under Edit) opens a model as it is now and leaves its restore points out (in the lab, 0.15). The status line says how many were left out and their size. The file on your disk is not changed by opening it. The first {{ui:Save}} asks whether to save without them, to save as a new file (named with "(copy)"), or to cancel. It takes a ModelCraft model file only. The points are limited to about 6 MB, so this makes a file a few megabytes smaller at most; it does not remove an unlimited history. Models from a cloud folder, autosave copies and very large files have not been tried with it.
- **Remove all points** (in the lab, 0.15), in the Restore points list, asks first and then removes every point. It cannot be undone, and the file changes only when you save.
- {{ui:Repeat the last command}} (Edit menu, Ctrl+Shift+Y) runs the last toolbar or menu command again. Undo, Redo, Select all, Cancel and the restore commands are not repeated.

:::web
ModelCraft runs in the browser on Mac, Windows and Linux, and in CadCraft Studio, the desktop app with all eight apps in one install, from getcadcraft.com/download.
:::
