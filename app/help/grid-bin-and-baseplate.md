---
title: Grid bin and baseplate
summary: Make storage bins and baseplates that fit the 42 mm storage grid, with compartments, magnet and screw holes, and baseplates split to fit your printer, each as a closed solid.
section: tasks
order: 105
keywords: grid, bin, baseplate, storage, drawer, organizer, compartments, magnets, screw holes, 42 mm, split, puzzle tabs, 3d print
---

{{ui:Grid bin and baseplate…}} makes storage bins and baseplates that fit the 42 mm storage grid, from a few typed numbers. Each bin and each baseplate piece is one closed solid, so each passes the print check and saves as STL and 3MF.

## The grid in two sentences

The grid is a 42 mm square for every unit. A bin has a stepped foot under each unit and a baseplate has a matching socket for each unit, so a bin stands in the plate (and on another bin) with a small clearance all round. Heights count in units of 7 mm.

## Make one

1. Open {{ui:Grid bin and baseplate…}} from the {{ui:Tools}} menu or the {{ui:Add}} menu, or search for it (try "bin", "baseplate", "storage", "grid" or "drawer").
2. Choose {{ui:What to make}}. The gray preview turns when you drag it. Under it you read the outside size, the number of triangles and the volume; for a baseplate you also see the number of pieces and a picture of the pieces from above.
3. Click {{ui:Make}}. Every solid is placed as its own group, flat on the ground, in one undo step. A bin is centered on the origin; a baseplate starts at the origin, and its pieces are placed side by side with a 15 mm gap.

## The three kinds

- **Bin**: units wide and deep (1 to 8), the height in 7 mm units, a stacking lip on or off, compartments across and along with a wall and a divider thickness, a floor height, a scoop at the front of each compartment, a label shelf at the back, and holes in the feet: none, magnets, screws or both. The lip is 4.4 mm high and stands above the height you chose, so a bin 3 units high with a lip is 25.4 mm tall.
- **Open box**: the same feet and floor, with walls up to a typed outside height in mm. It has no lip and no dividers: it is the floor for a box of your own.
- **Baseplate**: units wide and deep (1 to 12), a margin on every side to fill a drawer, and either a plain frame that is open through the middle, or a floor under the sockets with magnet holes, screw holes or both. The floor under the sockets is 3.4 mm to start (2.4 mm for the magnet and 1 mm of material).

## Split to fit the printer

Tick {{ui:Split to fit the printer bed}} and type the bed width and depth. The plate is cut on grid lines into the fewest pieces that each fit, and the window says how many. A plate of 5 × 4 units is 210 × 168 mm and fits a 220 mm bed whole, so then it stays one piece. Margins go with the outer pieces. A bed too small for one unit is refused in words.

{{ui:Puzzle tabs between pieces}} puts one dovetail tab per unit on one piece of each cut and the matching socket in its neighbor, with the {{ui:Gap around a tab}} you type (0.15 mm to start). The tabs sit in the rib between two cells, so they make a piece 1.6 mm longer on that side; the window keeps that inside the bed.

With **One piece per plate** ticked (it shows when Split is on), each piece is placed in the middle of a print plate of its own instead of side by side: see [the print stage](topic:print-stage). The plates use the print stage's bed.

## The Fit page

{{ui:Fit}} holds the numbers that decide how well things fit: the clearance on each side of a bin (0.25 mm to start, so a 1 × 1 bin is 41.5 mm wide), the magnet hole diameter and depth (6.5 mm and 2.4 mm) and the screw hole diameter and depth (3 mm and 6 mm). {{ui:Reset to the table}} brings the starting values back. These values change the size of what is made: a clearance of 0.4 mm makes the 1 × 1 bin 41.2 mm wide. Every size of the grid lives in one table in the program, and these are the ones you may type over.

**These sizes are ours, written down from the published description of the grid, and they are untested on a print.** Print one 1 × 1 bin and one 1 × 1 plate first, try the bin in the plate, and change the clearance or the hole sizes on the Fit page if it is too loose or too tight.

## Seating a bin on a plate

The feet are made to sit 0.1 mm lower than the bottom of the plate, so the foot's slope and the socket's slope are 0.25 mm apart all the way up and the bin's body rests on the top of the plate. To check it in the model, move the bin onto the plate and 0.1 mm down. A second bin stands on the lip of the first with its feet 0.1 mm above the rim's base. The lip is kept 0.4 mm thick at the rim, so in the top 0.4 mm of the lip the clearance shrinks from 0.25 mm to 0.05 mm.

## What is not built

Half-unit and odd sizes, bins with slanted or round walls, lids, weighted baseplates, and opening the settings again after the solids are made. Not tried: a printed bin on a bought or a printed baseplate, magnets pressed into the holes, and the Studio windows.

Related: [Get a model ready for 3D printing](topic:print-3d) · [Supports, wall thickness, hollowing and repair](topic:print-tools) · [Vase and pot](topic:vase-and-pot)
