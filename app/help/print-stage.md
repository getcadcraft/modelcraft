---
title: Put things on the print bed and send them to a printer
summary: Add Library items or your own model to your printer's bed, arrange them, look through the sliced layers, and send the print over USB or the network, or save the G-code, without exporting an STL first.
section: tasks
order: 105
keywords: printer for each plate, two printers, print stage, 3d print, printer, bed, plates, several plates, arrange on plates, save all plates, kit, send to 3d printer, slicer, gcode, g-code, usb, klipper, moonraker, octoprint, prusalink, library, arrange, fit all, layer preview, infill, supports, tree supports, filament, vase mode, spiral, pause, magnet, nut, stronger region, modifier, 3mf, pla, petg, add-on, 3d print add-on
---

The {{ui:Print stage}} lays things out on your printer's bed, slices them and sends them to the printer. You do not export a file first. It belongs to the 3D Print add-on, which is on by default.

:::note
Nothing has been printed on a real printer with this yet. The slicer is new: watch the first layers of your first print, and use the layer preview before you send.
:::

## What you'll do

Put a model on the bed, check that it fits, look at the sliced layers, and send it to a printer or save the G-code.

## Steps

1. Click {{ui:Print stage}} in the toolbar. A card opens over the view and a dashed outline shows your bed.
2. Under **Add from the Library**, type a name in the search box, press {{ui:Search}} and press {{ui:Add}} on a result. The item lands on the bed at full size, or scaled down to fit. Anything you have already drawn or imported and can see in the view is on the bed too.
3. Under **On the bed**, check the size of each item. An item marked **Off the bed** needs to be moved. Move, rotate and scale things in the view with the usual tools.
4. Press {{ui:Arrange on the bed}} to spread the items out, or {{ui:Fit all on the bed}} to scale them down until they fit.
5. Under **Your printer**, pick the **Bed** size or one of the printer profiles.
6. Under **Print settings**, pick the **Material**, the **Quality** and the **Infill %**, and tick **Add supports under overhangs** if the shape needs them (see **Supports: columns or tree** below).
7. Press {{ui:Preview layers}} and move the **Layer** slider to look through the sliced layers. If you change the stage or the settings afterwards, press {{ui:Preview layers}} again.
8. Under **Connection**, pick {{ui:USB cable}}, {{ui:Klipper (Moonraker)}}, {{ui:OctoPrint}} or {{ui:PrusaLink}}. For USB press {{ui:Connect}}. For a network printer type its **Address** (and the **API key** if it asks), then press {{ui:Test the connection}}.
9. Press {{ui:Send to 3D printer}}. The card asks whether the bed is clear and the right material is loaded, and shows the time, the material and the temperatures. Confirm to send.

You get a message that the printer is starting. {{ui:Stop the print}} turns the heaters, fan and motors off. If you only want a file, press {{ui:Save the G-code instead}}.

## More than one plate

For a kit that does not fit in one run, the stage can hold several plates. Each is the size of your **Bed**, or of its own printer's bed (see below), and they stand side by side with a number in front of each.

1. Type the space to leave between things in **Gap (mm)** (5 to start with), then press {{ui:Arrange on plates}}. Things are laid out row by row, and a new plate is added when one is full. This sets the number of plates to what is needed. Something larger than the bed is named and left beside the plates.
2. The card has a button for each plate with the number of things on it. Press one to make that plate current. With the Select tool you can also click a plate's number or outline in the view.
3. A thing belongs to the plate its center is over, so drag it in the view to move it to another plate. With **Collide** on (bottom right) a drag stops against solids in its way; turn it off to pass them. A plate where boxes overlap says it is too full.
4. {{ui:Arrange on the bed}}, {{ui:Fit all on the bed}}, {{ui:Preview layers}}, {{ui:Save the G-code instead}} and {{ui:Send to 3D printer}} work on the current plate only. In the G-code, positions are measured from that plate's own corner. After {{ui:Preview layers}} the card gives that plate's print time and material.
5. To save every plate at once, pick **Save all as** (G-code, 3MF or STL) and press {{ui:Save all plates}}. You get one zip with a file for each plate, named after your model: `-plate-1`, `-plate-2` and so on. Empty plates are left out. G-code is prepared with the slicer you picked.

{{ui:Add plate}} adds an empty one. **Remove plate** removes the current one: what was on it goes beside the plates, in front of them, and the later plates move up with their things and their printers. Anything beside the plates is listed in the card and is not printed.

The plates are saved with the model, so choosing or changing a plate marks the model as changed. Models without plates open with the one bed. Undo puts moved things back but does not change the number of plates. If you pick another bed size, or open the model with another one picked, things move with their plates and the card says so.

**One piece per plate.** When you split a model for printing, or a baseplate in {{ui:Grid bin and baseplate}}, tick **One piece per plate** and each piece goes square in the middle of a plate of its own, flat on the bed, and the number of plates grows to match. Plates that already hold things are kept: the pieces start on the next free plate. The print stage's bed decides the plates; the message after placing names the bed used and says so when it differs from the split's own. A piece larger than the bed is named and left beside the plates, and a loose pin goes beside the piece it joins. If the print stage has not been opened, the plates show once you open it. The switch is off when you open the card, and Undo takes all the pieces away in one step (the plate count stays).

Faces that are not in a group are printed with the plate they lie on, but Arrange does not move them: make them a group first.

### A printer for each plate

The **Bed** you pick under **Your printer** is the stage's printer. A plate can have one of its own: make the plate current and choose it in **Printer for plate 2** (or whichever number). **As the stage** takes it off again.

- The plate is drawn with that printer's bed, and its button shows the size. Things on it stay with the plate, and are moved onto the new bed where they would hang over its edge.
- A thing too wide, deep or tall for the printer is named, and marked **Off the bed** in the list.
- {{ui:Arrange on the bed}}, {{ui:Arrange on plates}}, {{ui:Preview layers}}, saving and {{ui:Send to 3D printer}} use the plate's bed. {{ui:Arrange on plates}} puts a thing on the first plate it fits and keeps a plate you gave a printer, even if it stays empty.
- The plate is sliced with that printer's nozzle width and its own start, end and pause G-code. Start and end G-code you edited belong to the stage's printer. **Material**, **Quality** and the other print settings are the same for every plate.
- Saved file names end in the printer's short name, such as `-plate-2-small`.

The app has one printer connection. Before you send a plate that has its own printer, make sure the connected printer is that one; the question before sending names it. A printer add-on's connection (such as Bambu Lab P2S) refuses a plate set to another printer, and a resin printer does not slice a plate set to a filament printer.

The printer of a plate is saved with the model. A model saved without it opens with the stage's printer on all plates. No plate has been printed on a real printer yet. Round beds and more than twenty plates have not been tried.

## Supports: columns or tree

Tick **Add supports under overhangs** under **Print settings** when part of the shape hangs in the air. Then pick the **Support style**:

- **Columns** (the usual, and what saved settings keep) fills the space under an overhang with thin straight lines, down to the bed or to the part below.
- **Tree** grows thin branches from points under the overhang. They lean by at most 40 degrees as they go down, join into thicker trunks and keep about half a millimeter clear of the part's sides, so it usually takes less material. A branch that finds no way round stands on the part.

Both stop one layer short of the overhang so they break off. {{ui:Preview layers}} draws the supports in green. With Tree, the files and settings for other slicers ask them for their own tree supports: PrusaSlicer's organic style, and the tree type in OrcaSlicer and Bambu Studio. Their branches will not look like ours. Kiri:Moto uses its own supports. Studio versions that do not know this setting yet slice with the other program's usual supports, and the card says so after {{ui:Preview layers}}.

No tree support has been tried on a real printer yet: look through the layer preview, and watch that thin branches stay stuck to the bed.

## Settings saved under a name

Set up **Quality**, **Infill %**, brim, supports and the rest, type a name in **Name these settings** under **Print settings** and press **Save settings as**. The set appears in the list: press its name to put those values back. A set with the same name is replaced, and **Remove** takes one off the list after asking you. The list is kept in this browser and holds up to 100 sets; a name can be up to 60 characters.

A set holds quality, infill, supports and their style, skirt, brim, bridging and seam. It does not hold the material, the printer, the bed, the printer's address or any start, end or pause G-code, so choose those as usual.

## Brim and parts that may lift

Under **Print settings**, **Brim width in mm** adds loops round the first layer that touch the part and stick it to the bed. Leave it at 0 for none; up to 20 mm. With a brim on, the skirt is not printed. The stage also checks each item: one taller than 3 times its narrower side (measured on its bounding box) gets the line “may lift off the bed” and a {{ui:Use a brim}} button that sets the brim to 5 mm. A brim that is already set silences the line.

A second line is about wide flat parts. The stage looks at the faces lying on the bed: when their outline has a sharp outward corner (a turn of about 60 degrees or more; a corner rounded to a radius of 5 mm or more does not count) and measures more across than 150 mm in PLA or PETG, or 80 mm in ABS, it names the part and says its corners may lift, with the same {{ui:Use a brim}} button. TPU gets no such line, and neither does a part while a brim is on. Holes and inward corners are not counted. These limits are a rule of thumb, not a calculation: whether a print lifts also depends on the bed surface, the temperatures and draughts round the printer.

Tick {{ui:Add a brim by itself when a part may lift}}, just under the brim width, to have the brim chosen for you. While the brim width is 0, each plate whose printed things trip either check above is sliced, previewed, sent and saved (G-code and 3MF) with a 5 mm brim, and the stage says so by name instead of showing {{ui:Use a brim}}. A brim width you type yourself is always used as typed, and the number in the box is never changed. The tick is kept in this browser and is off until you tick it.

The first save link is {{ui:Save as 3MF}}, and {{ui:Save all plates}} starts on 3MF; the format you choose there is kept.

## Vase mode, pauses and stronger regions

These are in the card under **Vase mode, pauses and stronger regions**, and each plate keeps its own. CadCraft basic slices them. Other slicers in the **Slicer** list leave them out of their G-code, and the card says so.

**Vase mode** prints the solid bottom layers, then the outside wall only, rising in one spiral. The walls, top layers, infill and supports under **Print settings** are not used while it is ticked. It suits one outline per layer with walls that stay within about 50 degrees of upright: the card warns after {{ui:Preview layers}} when there is more than one outline or a steeper lean.

**Pauses** stop the printer so you can drop in a magnet or a nut. When a pocket with a floor gets covered over, the card offers that height: press {{ui:Add pause}}. Or type a height under **Pause at height (mm)**, or move the layer slider in the preview and press {{ui:Pause before this layer}}. The pause goes before the first layer that reaches the height. The line sent is `M601` (`PAUSE` for the Klipper printer profile). Change it under {{ui:Start and end G-code}} › **Pause**, and check that your printer really stops on it: some ignore it.

**Stronger regions** give part of the print its own walls and infill, for example round a screw boss. Press {{ui:Add a box region}}, then drag the box in the small view from above (drag a corner to size it), or type its place and size. You can also pick a thing on the bed as the region: it then marks the region and is not printed itself. Inside a region, CadCraft basic adds walls on top of the print's own and fills with the region's infill. It does not take walls away.

## Advanced settings

Open {{ui:Advanced}} under the print settings to set what the material and quality would otherwise decide: {{ui:Layer height (mm)}}, {{ui:Top layers}}, {{ui:Bottom layers}}, {{ui:Nozzle temperature (°C)}}, {{ui:Bed temperature (°C)}}, {{ui:Fan (%)}}, {{ui:Retraction (mm)}}, and the speeds: {{ui:Speed, inner walls (mm/s)}}, {{ui:First layer speed (mm/s)}}, {{ui:Outer wall speed (mm/s)}}, {{ui:Infill speed (mm/s)}}, {{ui:Travel speed (mm/s)}} and {{ui:Retraction speed (mm/s)}}. {{ui:Lift on travel (mm)}} raises the nozzle by that much after a retraction and lowers it again before the filament is pushed back (0 is off, and vase mode never lifts). {{ui:Line width (mm)}} runs from 0.6 to 2 times the nozzle, and {{ui:Infill angle (°)}} turns the infill lines, the next layer crossing at 90° to it.

Every box starts empty and shows, in gray, the figure it follows. Type a number to use your own. It stays when you change the material or quality, it is saved with the part, and settings saved under a name keep it. Empty a box to follow again, or press {{ui:Clear all}} to empty them all. With nothing typed the G-code is the same as before these boxes existed. Our own slicer uses every one of them, and they are written into a 3MF (the table below says which other programs read each one). The group is hidden when the stage is linked to an outside slicer program, which has its own.

The first layer speed is the speed of every move on the first layer. The first layer's own height is worked out from the nozzle and has no box. A typed figure applies to the whole part, not to a single stronger region.

## Walls

{{ui:Quality}} sets the number of walls (the outlines printed round each layer): 2 for Draft and Normal, 3 for Fine. Type a number from 1 to 8 in {{ui:Walls (empty = as Quality says)}} to use your own; it stays when you change Quality. Empty the field to follow Quality again. Settings saved under a name do not hold this number.

## Settings inside the 3MF

{{ui:Save as 3MF}}, and {{ui:Save all plates}} as 3MF, write the print settings into the file: layer height, walls, top and bottom layers, infill, supports, skirt or brim, temperatures, speeds, start and end G-code, vase mode, and the pauses. Each plate's 3MF has its own pauses and regions.

The two families of slicers keep stronger regions differently, so when you have regions pick **Regions in the 3MF for**: {{ui:PrusaSlicer}} or {{ui:OrcaSlicer or Bambu Studio}}. Without regions, one file does for both.

| Program | Settings | Vase mode | Pauses | Stronger regions |
| --- | --- | --- | --- | --- |
| PrusaSlicer 2.9.7 | read | read | read | read, from the PrusaSlicer file |
| OrcaSlicer 2.4.2 | read | read | read | read, from the OrcaSlicer file |
| Bambu Studio 2.9.2 | not taken | not taken | not taken | read, from the OrcaSlicer file |
| Cura and others | not written for them | no | no | no |

Advanced settings in the 3MF: layer height, temperatures, retraction length, first layer, outer wall, infill and travel speed, retraction speed, lift on travel, line width, infill angle and the seam position are written under the public setting names of both families. Sliced from the command line, PrusaSlicer 2.9.7 and OrcaSlicer 2.4.2 opened the file and read the layer height, first layer speed, travel speed and lift on travel; PrusaSlicer also the retraction length. Bambu Studio 2.9.2 opened it and kept its own settings. The other figures are written under the same public names but were not checked one by one. The choice of bridges is written to our own settings part only, and no other program reads it. Our own parts, `Metadata/cc-print.ini` and `Metadata/cc-process.json`, always carry every setting.

These three programs were tried by slicing our files from their command line, not by opening them on screen, and other versions have not been tried. They may show their own notice about settings from another program. Bambu Studio kept its own settings: set vase mode, the pause and the print settings there by hand. Its command line did not slice the vase file at all. G-code and STL do not carry any of this beyond what is printed.

**More settings for the slicer** (in the lab), under the print settings: your own name and value lines, written into both settings files of the 3MF after ours. A line with the name of one of ours takes its place. A named set keeps them.

## Printing in several colors: what purging costs

When the plate holds two or more colors, press {{ui:Preview layers}}: under the layers the card adds a block {{ui:Printing in several colors}} with a line such as "2 colors, 50 color changes: about 6.2 g and 50 min more if printed in color", and the totals with them. Nothing is shown, and nothing changes, when the plate has one color.

How it is counted:

- The colors are the ones on the surface of what is on the bed: a color given to a face or to a whole object. A thing with no color counts as a color of its own only when other things have one. A color inside a closed body is not seen.
- Layer by layer, the plate needs one change less than the number of colors in that layer, and one more when a layer cannot begin with the color the layer before it ended on. A part wholly in one color above another is one change, not one for every layer. Two parts of different colors side by side at the same height change about once for every layer they share.
- Extra material is the number of changes times {{ui:Purge per change (mm³)}} times the density of the material. Extra time is the number of changes times {{ui:Seconds per change}}.

The two numbers start at values of our own (100 mm³ and 60 seconds) as a place to begin: replace them with the figures of the slicer and printer you use. They are kept in this browser and change only this estimate, nothing in the G-code. With several plates, the figure is for the plate you are on.

Not figured: the shape of a purge tower, flushing into infill, and a different amount for each pair of colors. {{ui:Save G-code}} and {{ui:Send to 3D printer}} still print one material; the line is an estimate and says so. In vase mode the top of a part is not printed, so a color only on its top does not count.

## Notes

- USB needs Chrome or Edge on a computer, and the page must stay open until the print ends. Closing it stops the stream.
- A network printer has to allow this site (in Moonraker add it to `cors_domains`; in OctoPrint turn on CORS and copy an API key). Your browser may ask to reach devices on your network.
- Nothing connects or sends without your click.
- The slicer list is under **Slicer**. {{ui:CadCraft basic (included, fastest)}} is built in. Kiri:Moto, PrusaSlicer, OrcaSlicer and the Bambu Lab P2S are add-ons of their own that you switch on from the card or under {{ui:Settings}} › {{ui:Add-ons}}. PrusaSlicer and OrcaSlicer use your own copy and work from CadCraft Studio on a computer.
- Pieces that are not closed solids are left out, and the card tells you how much of the shape that is.
- For resin printers, see [Slice for a resin printer](topic:resin-printing). To check or repair a model first, see [Supports, wall thickness, hollowing and repair](topic:print-tools).
