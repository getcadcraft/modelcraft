---
title: Grid bin and baseplate
summary: Make storage bins and baseplates that fit the 42 mm storage grid, with compartments, magnet and screw holes, and baseplates split to fit your printer, each as a closed solid.
section: tasks
order: 105
keywords: grid, bin, baseplate, sorting tray, dividers, draw compartments, compartment layout, saved layout, label, label slot, label pocket, outside label, stacked bins, printed label, storage, drawer, organizer, compartments, magnets, screw holes, 42 mm, split, puzzle tabs, 3d print, pull ridge, finger ridge, grip, handle, pull out, shelf, drawer front, finger scoop, scoop radius, wedge label, sloped label, angled label, label holder, edit label text, fit a drawer, fill the drawer, drawer size, tool tray, tool insert, pocket, grip recess, shadow board, photo of tools
---

{{ui:Grid bin and baseplate…}} makes storage bins and baseplates that fit the 42 mm storage grid, from a few typed numbers. Each bin and each baseplate piece is one closed solid, so each passes the print check and saves as STL and 3MF.

## The grid in two sentences

The grid is a 42 mm square for every unit. A bin has a stepped foot under each unit and a baseplate has a matching socket for each unit, so a bin stands in the plate (and on another bin) with a small clearance all round. Heights count in units of 7 mm.

## Make one

1. Open {{ui:Grid bin and baseplate…}} from the {{ui:Tools}} menu or the {{ui:Add}} menu, or search for it (try "bin", "baseplate", "storage", "grid" or "drawer").
2. Choose {{ui:What to make}}. The gray preview turns when you drag it. Under it you read the outside size, the number of triangles and the volume; for a baseplate you also see the number of pieces and a picture of the pieces from above.
3. Click {{ui:Make}}. Every solid is placed as its own group, flat on the ground, in one undo step. A bin is centered on the origin; a baseplate starts at the origin, and its pieces are placed side by side with a 15 mm gap.

## The three kinds

- **Bin**: units wide and deep (1 to 8), the height in 7 mm units, a stacking lip on or off, compartments (see below) with a wall and a divider thickness, a floor height, finger scoops in each compartment (see below), a label (see below), and holes in the feet: none, magnets, screws or both. It can also have a pull ridge on the outside of any wall (see below). The lip is 4.4 mm high and stands above the height you chose, so a bin 3 units high with a lip is 25.4 mm tall.
- **Open box**: the same feet and floor, with walls up to a typed outside height in mm. It has no lip. It is the floor for a box of your own, or a sorting tray when you draw its compartments from above (see below).
- **Baseplate**: units wide and deep (1 to 12), a margin to fill a drawer (one figure for every side, or {{ui:Margin by side}} once {{ui:Fill the drawer}} has set it), and either a plain frame that is open through the middle, or a floor under the sockets with magnet holes, screw holes or both. The floor under the sockets is 3.4 mm to start (2.4 mm for the magnet and 1 mm of material).


## Fit a drawer

In the lab only for now. In {{ui:Baseplate}}, open {{ui:Fit a drawer}} and type the inside {{ui:Drawer width}} and {{ui:Drawer depth}} you measured. The line under them says how many whole units fit and what is left over: a drawer of 370 × 290 mm takes 8 × 6 units (336 × 252 mm) with 34 mm left in width and 38 mm in depth.

{{ui:Fill the drawer}} sets the units and turns the left-over space into margins: {{ui:Shared on each side}} puts half on each side, {{ui:All on one side (right and back)}} puts it all there. The margins stay in {{ui:Margin by side}}, where you can change each one; typing in the single margin field again sets every side to that figure.

The filled plate is exactly as large as the drawer you typed. If it has to drop in freely, type a little under the measured size. One plate takes at most 12 units each way; for a longer drawer the window says how many millimeters are left for a second plate, which you make separately. A drawer smaller than one unit (42 mm) takes none.

## Compartments drawn from above

In the lab only for now. {{ui:Compartments}} has two choices. {{ui:Equal sizes}} (the starting choice) asks how many compartments across and along, all the same size. {{ui:Drawn from above}} shows the inside of the bin or open box as a grid of small cells, the back at the top, for a sorting tray or an organizer with long and short places.

1. Type {{ui:Grid cells across}} and {{ui:Grid cells along}} (1 to 12 each). Every cell starts as its own compartment.
2. Drag from one cell to another to join everything between them into one compartment. A compartment is always a rectangle: if the drag touches part of a joined compartment, the whole of it is taken in.
3. Click a joined compartment to split it into single cells again. {{ui:Reset to even}} splits them all.
4. With the keyboard: the arrows move from cell to cell, Shift with the arrows selects, and Enter joins the selection or splits the compartment.

Each compartment is numbered, back left first. A divider of the {{ui:Divider}} thickness stands between two compartments. {{ui:Finger scoops}} and the {{ui:Label}} choice apply to every compartment, in a bin and in an open box: each gets its own scoops at its own sides, and its own shelf or slot (an outside pocket or a sloped holder is one per bin). When you make the grid smaller, the drawing is shown cut off at the edge; nothing is lost until you change it.

**An example: a screw tray with one long place and eight small ones.** Choose {{ui:Bin}} or {{ui:Open box}}, set the width to 3 units and the depth to 2, and set {{ui:Compartments}} to {{ui:Drawn from above}}. Type 4 grid cells across and 3 along. Drag along the top row from the first cell to the last: the count under the drawing reads 9 compartments, one long one at the back and eight small ones. Type "Screws" as the layout name, click {{ui:Save layout}}, then {{ui:Make}}.

**Keep a layout.** Type a {{ui:Layout name}} and click {{ui:Save layout}}. Choose it under {{ui:Saved layouts}} to use it on any other bin or open box: the grid cells come with it, and the compartments stretch to the size of that bin. {{ui:Delete}} removes the chosen one. Layouts are kept in this browser, beside the window's other settings.

### Dividers where you want them

In the lab only for now. Compartments need not be equal: every divider line of the drawing can be put where you want it. With {{ui:Equal sizes}} the drawing shows too; moving a divider there turns the compartments into {{ui:Drawn from above}} with the dividers where you put them, and the window says so.

1. Click a divider line. The whole grid line lights up, also where compartments are joined across it. A line with every cell joined across it has no wall and cannot be picked.
2. Type {{ui:Distance from the left wall}} (for a line across, {{ui:Distance from the front wall}}), or {{ui:Compartment before it}}. A bare number is in the model's unit; a unit may be typed, such as 12.5, 20mm, 3/4" or 1.5in. The distance runs from the inner face of the wall to the middle of the divider. The compartment before it is the clear width between the divider before (or the wall) and this one, so it is half the divider less than the distance for the first compartment.
3. Or drag the line. The length shows beside the pointer. It catches at even spacing and at whole millimeters (sixteenths of an inch in an inch model); hold {{key:Alt}} to move it freely.
4. {{key:Tab}} goes from box to box and on to the next divider, across from the left and then from the front, so a whole layout can be typed without the mouse.

{{ui:Equal}} puts all dividers evenly spaced again. No compartment can be narrower than twice the wall, and dividers cannot cross: a place past the limit stops there and the window names the smallest compartment. More cells across or along split the widest one; fewer take out the last divider.

A saved layout keeps each divider as a share of the inside, not as a length, so it stretches to a bin of another size. Scoops, label shelves and label slots follow each compartment's new width.

**Change a bin already placed.** Select it and click {{ui:Edit bin…}} in {{ui:Entity info}}. The window opens with the bin's settings; {{ui:Change bin}} remakes it where it stands, as one undo step. Shape changes you made to the bin by hand are replaced, and label plates already placed stay as they are. Bins placed before this have no settings kept.

Very small compartments have not been tried on a printer. A compartment must be at least twice the wall across inside, a label slot needs much more (see below), and a very large bin with many compartments can reach the triangle limit, which the window says.

## Finger scoops

A finger scoop is a rounded fill from the wall down to the floor, so that small parts slide up and out under a finger. In the {{ui:Finger scoops}} row tick the sides of each compartment that get one: {{ui:Front}}, {{ui:Back}}, {{ui:Left}} and {{ui:Right}}. The front is the wall nearest you in the first view, the one with {{ui:Slot at the front}}.

{{ui:Radius}} is one size for all of them. Leave it empty for the automatic size: half the depth inside the bin, at most 12 mm. A radius never takes more than half of a compartment across, or a quarter when the opposite side has a scoop too, and it stays 1 mm under the rim's base. When a typed radius is too large the window makes it smaller and says the size it used.

A scoop at the back and the fixed label shelf are in the same place, so the two together are refused. Two opposite scoops need compartments at least 4 mm across.

## Labels

{{ui:Label}} decides how a bin is named:

- {{ui:None}}: nothing.
- {{ui:Fixed shelf at the back}} (the starting choice): a slanted shelf in each column of compartments to stick or write a label on.
- {{ui:Slot at the front}} or {{ui:Slot at the back}}: a ledge just under the rim with two side walls and two small lips. A separately printed label plate slides in toward the wall and can be swapped later. Each column of compartments has its own slot.
- {{ui:Pocket outside, front}} or {{ui:Pocket outside, back}}: a recess in the outside of that wall for one label plate (see below).
- {{ui:Sloped holder outside a wall}}: a wedge on the outside of one wall with a sloped face that holds one label plate (see below).

With a slot, type the words in {{ui:Label text}}. A plate is made beside the bin for each name, sized to the slot: "M3 screws" makes one, "M3, M4, M5" makes three. Separate names with commas or semicolons (a comma between two digits, as in 1,5, stays part of the name), and type | to start a second line. With the box empty you get one blank plate. Up to 24 plates are made at once. When there are several columns of compartments, the plates are not tied to a particular slot: put each where you want it. In a drawn layout every compartment has its own slot, sized to it: the first name makes the plate for compartment 1, the second for compartment 2 and so on; with the box empty you get one blank plate of each size.

{{ui:Letters}} are {{ui:Raised}} or {{ui:Cut in}}, 0.6 mm either way, on a 1.2 mm plate. Choose the {{ui:Letter height}} (6 mm to start) and the {{ui:Letter weight}}. The letters are the app's own single-line shapes; other fonts are not offered, and a character they do not have shows as a small box. A name that does not fit is made smaller, and the window says which one and how high it came out. It also warns when letters are so small or thin that they may not print.

The {{ui:Label clearance}} on the {{ui:Fit}} page (0.2 mm to start) is the play around the plate and above it. **The fit has not been tried on a printer.** Printers differ: print one bin and one plate first, then make the clearance larger if the plate is tight or smaller if it rattles. Print the bin and the plates upright as they are placed; the lips are a 1 mm overhang.

A slot needs compartments at least 10 mm deep and 14 mm wide inside, and a bin tall enough for the ledge (2 units with the usual floor).

### A pocket in the outside of the wall

In the lab only for now. {{ui:Pocket outside, front}} and {{ui:Pocket outside, back}} put the label where you can read it while bins stand stacked on a shelf: a recess in the middle of the outside of that wall, with a lip 0.8 mm thick along each side and a pad inside the bin, so that at least the wall thickness (0.8 mm or more) stays behind the pocket. Nothing stands out past the wall, so bins still stand side by side. The pocket is as wide as the inside of the bin less 4 mm at each end, at most 80 mm, and starts 1 mm above the top of the feet (or 1 mm above a pull ridge on that wall, see below).

One plate is made beside the bin, for the name in {{ui:Label text}} (type | for a second line). An outside pocket holds one label, however many compartments there are, so a second name is refused. {{ui:Letters}}, {{ui:Letter height}}, {{ui:Letter weight}} and {{ui:Label clearance}} work as for a slot.

For example, a parts bin that says what it holds:

1. Open {{ui:Grid bin and baseplate…}}, choose {{ui:Bin}}, and set it 2 units wide, 1 deep and 3 high.
2. Under {{ui:Label}} choose {{ui:Pocket outside, front}}.
3. Type "M3 screws" in {{ui:Label text}} and click {{ui:Make}}. The bin has the recess in the middle of its front wall, and the plate lies beside it.

The window keeps the choice for next time, with its other settings. A front scoop can be on with a pocket at the front.

How the plate goes in depends on the stacking lip:

- **With the lip**, the lip is left exactly as it is, so the pocket is closed at the top, just under it. Bow the plate a little and let its two ends spring in behind the side lips. To change the label, bow it again and lift it out.
- **Without the lip** (and in an open box with a drawn layout), the pocket is open at the rim: slide the plate down into it from the top.

The pocket needs a bin 2 units high or more (a rim at least 13.35 mm up with the lip, 12.15 mm without it), and compartments along that wall deep enough to hold the pad and still be twice the wall across. **The pocket and its plate have not been tried on a printer**, and neither has bowing the plate in: print one bin and one plate first.

### A sloped holder outside the wall

In the lab only for now. {{ui:Sloped holder outside a wall}} puts the label on a face that leans toward you, so that you can read it from above and in front: a wedge under the rim on the outside of the wall you choose in {{ui:Holder wall}}. It is offered for a bin and for an open box.

{{ui:Angle from upright}} is how far the face leans, 30 to 60 degrees (45 to start). The top of the wedge is 1 mm under the rim (under the lip, when there is one), the face has a slot for the plate (12 mm high with two side lips and a floor the plate rests on, when the plate is bowed in), and the underside comes back to the wall at 45 degrees, so it should print without supports with the bin upright. The lips and rails are overhangs of at most 1 mm. The wedge is as long as the straight part of the wall less 1 mm at each end, at most 80 mm.

One plate is made beside the bin, for the name in {{ui:Label text}} (type | for a second line). {{ui:Plate goes in}} says how it gets into the slot:

- {{ui:Bowed in}} (to start): the slot is open at its top end and has a lip down each side. **The wall goes on above the holder, so the plate cannot slide down the slope from above:** put it in by bowing it a little and letting its two ends spring in behind the side lips. The open top end leaves its edge free, to push it out with a fingernail.
- {{ui:From the left}} or {{ui:From the right}}, as seen standing in front of the holder's wall, outside the bin: the slot is open at that end and closed at the other. A rail along its upper long edge and one along its lower long edge each cover the plate by 0.8 mm, so the plate cannot come out toward you or up the slope; it only slides along the wall. The plate is stiff and plain, as long as the slot and 11 mm high (letters are made smaller to fit between the rails). A low bump with sloping sides on the slot floor near the open end, as high as the plate's play (0.2 mm, at most 0.3), takes up the slack as the plate rides over it. **Keep that side free, about the plate's length, to slide the plate in and out**; the note under the rows and the size line say which end is open. The holder itself is the same size as with {{ui:Bowed in}}.

**The holder and its plate have not been tried on a printer**, and neither has the sliding fit or the bump: print one bin and one plate first, and change {{ui:Label clearance}} on the {{ui:Fit}} page if the plate is too tight or too loose.

**The holder leaves the bin's grid square.** At 45 degrees it stands about 11.7 mm out from the wall (about 9 mm at 30 degrees, 14 mm at 60), and the size line shows the real size. Keep the next square free on that side, or put that side at the open front of a shelf or drawer.

A bin needs 4 height units or more (with the usual floor and gap); the window says the least height when it is too low. A holder and a pull ridge cannot be on the same wall; a ridge on another wall is fine. A bin above stands on the lip as usual: its feet are clear of the wedge below.

## Change a plate's text afterwards

In the lab only for now. Each label plate keeps its words and its sizes. Click one plate: {{ui:Entity info}} has a box, {{ui:Text}}, with the words on it (up to 24 characters; | starts a second line). Type new words and press Enter, or click elsewhere. The plate is made again where it lies, with the same size, letters and color, and its name follows. One {{ui:Undo}} brings the old words back. When the words are too long to print legibly, or hold a semicolon or a comma between names, the window says so and the plate stays as it was. With several plates selected there is no box. Plates made before this have no {{ui:Text}} box: make them again to get it.

## A pull ridge

In the lab only for now. A pull ridge is a rib on the outside of a wall, near its foot, to draw a bin out of a shelf by. A bin or open box has one row, {{ui:Pull ridge}}, with a height in mm for each wall: {{ui:Front}}, {{ui:Back}}, {{ui:Left}} and {{ui:Right}}. Type 0 (the starting value) for no ridge on that wall. The front is the wall with {{ui:Slot at the front}}. A baseplate has no ridges.

A height is 2 to 15 mm. The ridge starts 1 mm above the top of the feet, runs along the straight part of the wall (74 mm on a wall 2 units long) and ends 1 mm short of each rounded corner. Its underside slopes at 45 degrees, so it should print without supports with the bin upright.

It stands 3 mm out from the wall. {{ui:Ridge reach}} on the {{ui:Fit}} page changes that (1 to 6 mm). A low ridge stands out less, so that an upright face of 1 mm is kept: a ridge 2.5 mm high stands out 1.5 mm.

**A ridge leaves the bin's grid square.** The wall is 0.25 mm inside the edge of the square, so a ridge that stands 3 mm out reaches 2.75 mm into the next square, and the size line shows the bin 3 mm deeper or wider on that side. Keep the next square free above the baseplate, or put that side at the open front of a shelf or drawer. Two ridged walls facing each other in neighboring squares would run into each other.

The top of the ridge must stay 1 mm under the rim (under the lip, when there is one): a 5 mm ridge needs a bin 2 units high, and the window says the least height when a bin is too low. With a label pocket on the same wall, the pocket starts 1 mm above the ridge, so its plate is shorter and the bin must be taller (3 units for a 5 mm ridge). A pocket on another wall does not move.

For example: choose {{ui:Bin}}, set it 2 units wide, 1 deep and 3 high, type 5 in {{ui:Front}} under {{ui:Pull ridge}} and click {{ui:Make}}. The bin is 83.5 mm wide and 44.5 mm deep.

**The ridge has not been tried on a printer.**

## Split to fit the printer

Tick {{ui:Split to fit the printer bed}} and type the bed width and depth. The plate is cut on grid lines into the fewest pieces that each fit, and the window says how many. A plate of 5 × 4 units is 210 × 168 mm and fits a 220 mm bed whole, so then it stays one piece. Margins go with the outer pieces. A bed too small for one unit is refused in words.

{{ui:Puzzle tabs between pieces}} puts one dovetail tab per unit on one piece of each cut and the matching socket in its neighbor, with the {{ui:Gap around a tab}} you type (0.15 mm to start). The tabs sit in the rib between two cells, so they make a piece 1.6 mm longer on that side; the window keeps that inside the bed.

With **One piece per plate** ticked (it shows when Split is on), each piece is placed in the middle of a print plate of its own instead of side by side: see [the print stage](topic:print-stage). The plates use the print stage's bed.

## The Fit page

{{ui:Fit}} holds the numbers that decide how well things fit: the clearance on each side of a bin (0.25 mm to start, so a 1 × 1 bin is 41.5 mm wide), the magnet hole diameter and depth (6.5 mm and 2.4 mm) the screw hole diameter and depth (3 mm and 6 mm), and {{ui:Ridge reach}} (3 mm). {{ui:Reset to the table}} brings the starting values back. These values change the size of what is made: a clearance of 0.4 mm makes the 1 × 1 bin 41.2 mm wide. Every size of the grid lives in one table in the program, and these are the ones you may type over.

**These sizes are ours, written down from the published description of the grid, and they are untested on a print.** Print one 1 × 1 bin and one 1 × 1 plate first, try the bin in the plate, and change the clearance or the hole sizes on the Fit page if it is too loose or too tight.

## Seating a bin on a plate

The feet are made to sit 0.1 mm lower than the bottom of the plate, so the foot's slope and the socket's slope are 0.25 mm apart all the way up and the bin's body rests on the top of the plate. To check it in the model, move the bin onto the plate and 0.1 mm down. A second bin stands on the lip of the first with its feet 0.1 mm above the rim's base. The lip is kept 0.4 mm thick at the rim, so in the top 0.4 mm of the lip the clearance shrinks from 0.25 mm to 0.05 mm.

## Tool tray

In the lab only for now. {{ui:Tool tray…}} (the {{ui:Tools}} and {{ui:Add}} menus, or search "tool tray") makes a tray, or a solid block on the 42 mm grid, with a pocket cut to the outline of each tool. Designer is responsible for confirming values. For a first tray step by step, with pictures, see [Make a tool tray](topic:tool-tray).

### Outlines from a photo

Lay the tools on a sheet of paper and photograph them. Choose the photo and the {{ui:Paper size}} (A4, Letter, or {{ui:Other size}} with its width and length): the paper gives the scale.

- Use white paper, light from above, and flat tools. Hold the camera square over the sheet.
- The paper gives the scale at the paper's height. A tall tool comes out larger than it is: check its pocket and lower the {{ui:Clearance}} if needed.
- The sheet is straightened and every dark piece on it becomes an outline. If the sheet is not found (a tool over its edge, a light table), click {{ui:Click the paper's corners}} and then the four corners.
- {{ui:Lighter / Darker}} changes what counts as a tool and traces again. {{ui:Outline smoothing}} (0.3 mm to start) makes the outline simpler; it only ever moves outward.
- A tool touching the paper's edge is marked as cut off.

### Outlines from a drawing

Choose {{ui:SVG drawing}}. Every closed shape is one tool; shapes inside another are ignored. Open paths are left out and listed. A file with its own units is read at its size; for a file without, choose what {{ui:One unit is}} (1 millimeter to start).

### The tray and its pockets

- {{ui:Kind}}: {{ui:Tray}} (length, width, height, corner radius) or {{ui:Grid block}} (units wide and deep, height in 7 mm units, with the feet of a bin, so it sits on a baseplate).
- Each pocket is the outline grown by the {{ui:Clearance}} (0.5 mm to start), cut from the top to the {{ui:Pocket depth}}, or to the tool's {{ui:Own depth}}. At least the {{ui:Floor thickness}} stays; under a grid block it is counted from the top of the feet.
- {{ui:Grip recesses}}: none, one or two opposite. A round recess of the {{ui:Recess diameter}} (22 mm to start) goes to the pocket's depth in the middle of the longest side. Drag its white dot along the outline.
- Move a tool by dragging it (or with the arrow keys), turn it with the blue handle (Shift for 15° steps) or by typing {{ui:Turn}}, {{ui:Mirror}} it or {{ui:Remove}} it.
- {{ui:Arrange}} packs the tools with the {{ui:Gap between tools}} and names those that do not fit. {{ui:Fit tray to tools}} sets the tray's size or the block's units (and the height when a pocket needs it) to hold the arrangement.
- A pocket that would be too deep, reach past the edge, or run into another is refused, with the tool's name.
- A grid block can have {{ui:Holes in the feet}}, four under each unit, as a bin does: {{ui:None}} (to start), {{ui:Magnets}}, {{ui:Screws}}, or {{ui:Magnets and screws}} (a magnet hole with a screw hole going on above it). The sizes start at the bin's: magnet 6.5 mm across and 2.4 mm deep, screw 3 mm across and 6 mm deep, and can be typed over (the magnet hole fits a foot up to 7 mm across). At least 0.6 mm must stay between the deepest hole and the lowest pocket floor, so a deep pocket and a deep screw hole can be refused: make the pocket shallower, the block taller or the holes shallower. A tray that is not a grid block has no feet and no holes. {{ui:Entity info}} lists the holes and their sizes.

### Change it later

The tray keeps its settings and tools in the model file. Select it: {{ui:Entity info}} shows {{ui:Change settings}}, which opens the window with everything, and {{ui:Update}} rebuilds the tray where it is, with its name and material, in one undo step. A tray you changed by hand since (push/pull, a cut) asks first. The photo itself is not kept: choose it again to trace again.

## What is not built

Half-unit and odd sizes, bins with slanted or round walls, lids, weighted baseplates, and opening a bin's settings again after the solids are made (only a label plate's text can be changed, and not on plates made earlier). Not tried: a printed bin on a bought or a printed baseplate, magnets pressed into the holes, and the Studio windows.

Related: [Get a model ready for 3D printing](topic:print-3d) · [Supports, wall thickness, hollowing and repair](topic:print-tools) · [Vase and pot](topic:vase-and-pot)
