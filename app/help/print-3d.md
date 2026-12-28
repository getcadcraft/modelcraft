---
title: Get a model ready for 3D printing
summary: Check that a model is closed and faces the right way, see its size, base and overhangs, fix what is wrong, and download it as STL or 3MF for your slicer.
section: tasks
order: 102
keywords: 3d print, 3d printing, printer, print, slicer, stl, 3mf, colors in 3mf, multi color print, multicolor, filament, one color, merge colors, watertight, closed, manifold, solid, holes, inside out, overhang, supports, base, bed, millimeters, export, fix, repair, hollow, bed size, beginner, wall thickness, print tools
---

A 3D printer's slicer needs a closed shape: no holes, every face pointing out, nothing passing through itself. {{ui:Export}} › {{ui:Check for 3D printing (STL or 3MF)…}} looks for exactly that before you download the file.

## Check and download

1. Select what you want to print: one or more groups or components, or some faces. With nothing selected, everything shown prints.
2. Click {{ui:Export}} in the {{ui:File}} group, then {{ui:Check for 3D printing (STL or 3MF)…}}.

   The dialog starts with one line: "Ready to print", how many things to fix before printing, or how many to look at first. Each problem has three parts: what is wrong, why it matters, and what to do. Then come the size in millimeters, the volume, the number of triangles and your printer bed.

3. If the dialog lists things to fix, click {{ui:Fix what can be fixed}} (see below). The check runs again by itself.
4. Click {{ui:Download 3MF}} or {{ui:Download STL}}.

What prints is what you see: hidden faces, hidden groups and components, and anything on a hidden tag are left out. Sizes are always in millimeters, the unit slicers expect, whatever unit the model shows.

:::tip
Prefer 3MF when your slicer reads it: it keeps the colors and the units. STL has neither, and slicers assume millimeters.
:::

A 3MF puts each top-level group or component in as an object of its own, with its name, and loose geometry as one more object. Every color of the file is in one color list. Above the download buttons, **Colors: keep** shows each color with a swatch, a name box (the name goes into the file) and its triangle count; **Merge close colors down to** (2 to 16) takes the color on the fewest triangles and joins it to the color nearest to it, again and again until that many are left; **one color** writes no color at all. The choice is remembered in this browser. Some slicers ask you to assign a filament to each object or color; the objects arrive named and separate. A slicer project file with filament settings is not written.

Colors brushed with [Paint colors](topic:paint-colors) are in the list too, one color per triangle, at most 16 of them; the line above the list says how many colors the file will hold.

**Filament numbers.** Each color has a {{ui:Filament}} box (1 to 32). The file lists its colors in that order, and a number nothing uses is written as a gray placeholder, so later ones keep their place: give red 3 with 1 and 2 unused and red is listed third. Colors without a number take the lowest free ones (shown gray in their boxes), and two colors with one number print as one. Numbers are remembered in this browser for the same colors. The model also keeps them in its own file (lab build): they are written when you close {{ui:Check for 3D printing}} after changing one, or when you download the 3MF, and they are outside Undo. Save the model to keep them. When you open the model elsewhere the file's numbers show first; a color the file does not name takes the number this browser remembers, if the file does not use it. An older ModelCraft cannot open a model that holds filament numbers ({{ui:Save as}} has a copy for 0.10 and older, without them). A worked example with pictures: [Paint a block in three colors](topic:color-print). The 3MF itself only holds the order: whether your slicer matches it to its filaments depends on the slicer, so check the assignment there.

## My spools

In the lab build (0.16), a 3MF color choice can be matched to the filament you own.

1. Under the color list, open **My spools**. Pick a color, type a name (the maker and material are optional) and press **Add spool**. Change a spool in place or remove it with **×**. The list is kept in this browser, is the same in ModelCraft and PartCraft, and is never written into the design. **Save as CSV** and **Read a CSV…** move it to another browser; a CSV has the columns name, color (#rrggbb or r,g,b), maker and material, and reading one adds to the list.
2. Beside each color you then see the nearest spool, the two colors side by side, and **same**, **close** or **far**. The difference is measured the way people see it (CIEDE2000): under 1 is the same, under 6 is close. Screen colors are only a guide to what a filament looks like when printed.
3. **Snap close colors to my spools** changes every close color to its spool's color and puts the spool's name in the name box, unless you typed a name. Colors far from every spool stay and are listed. Two colors that land on one spool print as one, and keep the lower of their filament numbers.
4. To give one color a spool by hand, however far it is, click the color in the list and then a square under it.
5. **Undo the snap** puts the colors of the design back.

Snapping changes what is written into the 3MF only, not the design. Like the other color choices it is remembered in this browser, so it applies again the next time you open the window until you undo it.

## What the check looks for

These stop a print or spoil it, and make the dialog say "Not ready to print":

| Problem | What it means | What to do |
|---|---|---|
| A face on one side only | A hole: an edge has a face on one side and nothing on the other | Draw the missing face (a line across the gap often closes it), or use {{ui:Fix}} (below) |
| Shared by three or more faces | Faces meet in a fin or a wall inside a solid | Erase the inner face |
| Faces facing opposite ways | Some faces point in, some out | Select the faces that face in and click {{ui:Reverse face}} in {{ui:Entity info}} |
| Inside out | A whole closed part points inward | Select its faces and reverse them |
| Passes through itself | One part folds through itself | {{ui:Edit}} › {{ui:More}} › {{ui:Intersect with model}}, then erase what is inside. See [Intersect faces](topic:intersect) |

These are warnings: the model prints, but have a look first.

- **Separate parts overlap**, or **meet face to face**: slicers usually merge them into one. For a cleaner file, join them with {{ui:Solids}} › {{ui:Union}}. See [Solid tools](topic:solids).
- **Nothing lies flat at the bottom**: turn the model so a face rests on the bed, or the slicer will add supports or a raft.
- **Leans out more than 45° from upright**: those faces need support. The dialog says how much of the surface does.
- **Under 1 mm across**: probably modeled in the wrong unit. Check the unit in the status bar.

A hollow part (a closed shell inside another) is fine: its faces point into the hollow, and its volume is taken away.

## Fix the problems

Under **Where the problems are**, the dialog names each group or component that has something wrong (loose faces not in a group are listed as "Faces not in a group"), with what is wrong in it. A component placed several times is listed once: fixing it fixes every copy.

- {{ui:Show}} opens that group and selects the edges and faces that are wrong, so they show highlighted.
- {{ui:Fix what can be fixed}} fixes all of them at once: it closes holes whose edges lie flat, removes faces inside the shape and stray edges, and turns faces the right way out. It is one step: {{key:Mod+Z}} undoes it. The check then runs again and shows what is left.

What it can't fix (a hole whose edges don't lie flat, a part passing through itself) stays in the list with what to do by hand. {{ui:Repair}} under **Print tools** goes further: it closes holes that aren't flat, removes stray pieces and doubled faces, and lists every fix. See [Supports, wall thickness, hollowing and repair](topic:print-tools#repair). You can also fix one group at a time: select it, then use {{ui:Show problems}} and {{ui:Fix}} in {{ui:Entity info}}. See [Solid tools](topic:solids).

## A hollow part

{{ui:Hollow}} under **Print tools** hollows a part to the wall thickness you give, with drain holes where you click. See [Hollow](topic:print-tools#hollow).

You can also draw the hollow yourself: a closed group inside the part, not touching it, with all its faces reversed so they face into the hollow. The check counts it as a hollow and takes its volume away; it is not listed as something to fix.

## Your printer's bed

Choose your printer's bed size in {{ui:Settings}} › {{ui:ModelCraft}} › {{ui:3D printer bed}}. The check then warns when the model is larger than the bed, turned either way on it. See [Settings](topic:settings#3d-printer-bed).

## Print tools

Under the dialog's findings, **Print tools** opens {{ui:Supports preview}} (where supports go and about how much), {{ui:Wall thickness}} (walls too thin to print, and in the lab build gaps too narrow), {{ui:Hollow}} and {{ui:Repair}}. See [Supports, wall thickness, hollowing and repair](topic:print-tools). {{ui:Split for printing}} cuts a model too big for the bed into pieces with connectors and numbered joints: see [Split a big model for printing](topic:print-split). {{ui:Picture to print…}} makes a photo into a thin plate for a printer: see [Picture to print](topic:picture-to-print). {{ui:Vase and pot…}} makes a printable vase or plant pot, with a saucer and a lid: see [Vase and pot](topic:vase-and-pot).

For a grip, a honeycomb, a raised picture, or the grain and joints of a painted material that print as shape, add a [Relief modifier](topic:modifiers#relief-a-pattern-as-real-shape) to a mesh before you check.

## Not checked

The check does not slice: tiny details your nozzle cannot draw and the real supports are your slicer's. See [Not built yet](topic:not-built-yet#3d-printing).
