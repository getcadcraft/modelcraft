---
title: Put things on the print bed and send them to a printer
summary: Add Library items or your own model to your printer's bed, arrange them, look through the sliced layers, and send the print over USB or the network, or save the G-code, without exporting an STL first.
section: tasks
order: 105
keywords: print stage, 3d print, printer, bed, plates, several plates, arrange on plates, save all plates, kit, send to 3d printer, slicer, gcode, g-code, usb, klipper, moonraker, octoprint, prusalink, library, arrange, fit all, layer preview, infill, supports, filament, pla, petg, add-on, 3d print add-on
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
6. Under **Print settings**, pick the **Material**, the **Quality** and the **Infill %**, and tick **Add supports under overhangs** if the shape needs them.
7. Press {{ui:Preview layers}} and move the **Layer** slider to look through the sliced layers. If you change the stage or the settings afterwards, press {{ui:Preview layers}} again.
8. Under **Connection**, pick {{ui:USB cable}}, {{ui:Klipper (Moonraker)}}, {{ui:OctoPrint}} or {{ui:PrusaLink}}. For USB press {{ui:Connect}}. For a network printer type its **Address** (and the **API key** if it asks), then press {{ui:Test the connection}}.
9. Press {{ui:Send to 3D printer}}. The card asks whether the bed is clear and the right material is loaded, and shows the time, the material and the temperatures. Confirm to send.

You get a message that the printer is starting. {{ui:Stop the print}} turns the heaters, fan and motors off. If you only want a file, press {{ui:Save the G-code instead}}.

## More than one plate

For a kit that does not fit in one run, the stage can hold several plates. Each is the size of your **Bed**, and they stand side by side with a number in front of each.

1. Type the space to leave between things in **Gap (mm)** (5 to start with), then press {{ui:Arrange on plates}}. Things are laid out row by row, and a new plate is added when one is full. This sets the number of plates to what is needed. Something larger than the bed is named and left beside the plates.
2. The card has a button for each plate with the number of things on it. Press one to make that plate current. With the Select tool you can also click a plate's number or outline in the view.
3. A thing belongs to the plate its center is over, so drag it in the view to move it to another plate. With **Collide** on (bottom right) a drag stops against solids in its way; turn it off to pass them. A plate where boxes overlap says it is too full.
4. {{ui:Arrange on the bed}}, {{ui:Fit all on the bed}}, {{ui:Preview layers}}, {{ui:Save the G-code instead}} and {{ui:Send to 3D printer}} work on the current plate only. In the G-code, positions are measured from that plate's own corner. After {{ui:Preview layers}} the card gives that plate's print time and material.
5. To save every plate at once, pick **Save all as** (G-code, 3MF or STL) and press {{ui:Save all plates}}. You get one zip with a file for each plate, named after your model: `-plate-1`, `-plate-2` and so on. Empty plates are left out. G-code is prepared with the slicer you picked.

{{ui:Add plate}} adds an empty one. **Remove plate** removes the current one: what was on it goes beside the plates, in front of them, and the later plates move up with their things. Anything beside the plates is listed in the card and is not printed.

The plates are saved with the model, so choosing or changing a plate marks the model as changed. Models without plates open with the one bed. Undo puts moved things back but does not change the number of plates. If you pick another bed size, or open the model with another one picked, things move with their plates and the card says so.

**One piece per plate.** When you split a model for printing, or a baseplate in {{ui:Grid bin and baseplate}}, tick **One piece per plate** and each piece goes square in the middle of a plate of its own, flat on the bed, and the number of plates grows to match. Plates that already hold things are kept: the pieces start on the next free plate. The print stage's bed decides the plates; the message after placing names the bed used and says so when it differs from the split's own. A piece larger than the bed is named and left beside the plates, and a loose pin goes beside the piece it joins. If the print stage has not been opened, the plates show once you open it. The switch is off when you open the card, and Undo takes all the pieces away in one step (the plate count stays).

Faces that are not in a group are printed with the plate they lie on, but Arrange does not move them: make them a group first. There is one printer and one set of print settings for all plates. Round beds and more than twenty plates have not been tried.

## Brim and parts that may lift

Under **Print settings**, **Brim width in mm** adds loops round the first layer that touch the part and stick it to the bed. Leave it at 0 for none; up to 20 mm. With a brim on, the skirt is not printed. The stage also checks each item: one taller than 3 times its narrower side (measured on its bounding box) gets the line “may lift off the bed” and a {{ui:Use a brim}} button that sets the brim to 5 mm. Nothing changes when a brim is already set. Sharp thin corners are not checked yet.

## Settings inside the 3MF

When you save all plates as 3MF, each 3MF also carries the print settings (layer height, walls, top and bottom layers, infill, supports, skirt or brim, temperatures, speeds and start and end G-code) as plain text under `Metadata/`, in two forms that other slicers read. Open the 3MF there and the settings are already chosen. This is written only for 3MF; G-code and STL are as before.

## Notes

- USB needs Chrome or Edge on a computer, and the page must stay open until the print ends. Closing it stops the stream.
- A network printer has to allow this site (in Moonraker add it to `cors_domains`; in OctoPrint turn on CORS and copy an API key). Your browser may ask to reach devices on your network.
- Nothing connects or sends without your click.
- The slicer list is under **Slicer**. {{ui:CadCraft basic (included, fastest)}} is built in. Kiri:Moto, PrusaSlicer, OrcaSlicer and the Bambu Lab P2S are add-ons of their own that you switch on from the card or under {{ui:Settings}} › {{ui:Add-ons}}. PrusaSlicer and OrcaSlicer use your own copy and work from CadCraft Studio on a computer.
- Pieces that are not closed solids are left out, and the card tells you how much of the shape that is.
- For resin printers, see [Slice for a resin printer](topic:resin-printing). To check or repair a model first, see [Supports, wall thickness, hollowing and repair](topic:print-tools).
