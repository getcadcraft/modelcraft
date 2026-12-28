---
title: Split a big model for printing
summary: Cut a model too big for your printer into pieces that fit the bed, with pegs, keys, dovetails, dowel or magnet holes, jigsaw tabs or interlocking teeth and the joint's number on both faces, and download every piece and an assembly sheet in one zip.
section: tasks
order: 104
keywords: 3d print, teeth, interlocking teeth, finger joint, sawtooth, box joint, jigsaw, puzzle, interlocking tabs, split, slant, slanted cut, angled cut, oblique, splitter, cut, too big, bed size, build volume, pieces, parts, connectors, pegs, keys, dovetail, dowel, magnet, clearance, tolerance, part numbers, assembly, exploded view, zip, stl, 3mf, licence, license, usb key, dongle, snap fins, snap fit, click together, no glue
---

When a model is bigger than your printer's bed, **Split for printing** cuts it into pieces that fit, adds connectors so the pieces line up when you put them together, and engraves the same number on both faces of every joint. Open {{ui:Export}} › {{ui:Check for 3D printing (STL or 3MF)…}}; the dialog's **Print tools** line has {{ui:Split for printing}}. It opens as a card over the view.

To cut a painted model into one piece per color instead, see [Split by color](topic:paint-colors#split-by-color).

It works on what prints: the selection, or everything shown when nothing is selected. What prints must be a closed solid; if the check finds holes, use [Repair](topic:print-tools#repair) first.

It runs in ModelCraft, on your computer: no license server, no USB key, nothing uploaded.

Splitting for printing adds connectors and makes print files. To cut one mesh once with any plane, without connectors, use Plane cut in the Mesh workspace: see [Editing meshes](topic:mesh-edit#plane-cut).

## How to cut

- **Fit the bed, fewest pieces**: give the bed's width, depth and height (they start from {{ui:Settings}} › ModelCraft › 3D printer). The card says how many pieces it takes and how big each is; it cuts the model into equal pieces, as few as fit. A piece may lie on its side in the files if that is what makes it fit. The connectors that stand out of a piece count toward its size.
- **At places I give**: pick the axis to cut across and type where, in millimeters from the low end of the model, with commas or semicolons between (`100, 200` makes three pieces). With a decimal comma, use semicolons: `100,5; 200`.
  **Slant** turns the cuts by up to 60° about one of the two other axes (a cut across Z slanted about X, for example): each slanting cut runs through the model's middle line at its place, gives the pieces more gluing area and hides the joint better on a sloping surface. Connectors stand square to the cut.

The cut planes are drawn round the model as dashed lines while the card is open.

Tick {{ui:See-through}} (0.15, in the lab) to look inside while you set up the cut: what is being cut is drawn see-through, so inner walls, a pin inside a hollow part, the cut planes and the connector rings all show. The tick is off until you set it and this browser remembers it. It only changes the view: nothing is saved in the file and there is no undo step. Closing the card, opening another print tool or {{ui:Split the model}} puts the normal look back.

## Connectors

Each place where two pieces touch gets connectors, placed by themselves where there is the most room: at least the **least wall** plus the **clearance** plus their own size away from the outside, and far enough from every other cut that two holes never meet. On a long face two connectors are spread along it, so the pieces can't turn.

- **Round pegs**: a peg on one piece (chamfered at the tip), a hole on the other.
- **Square keys**: the same, square, so a piece can only go on one way round.
- **Dovetails**: a tongue that slides into a slot from the side. Where one end of the slot would meet another cut, the dovetail stops short and slides in from the open end. Dovetails suit cuts in one direction (a row of slices); in a grid, use pegs or dowels.
- **Dowel holes**: a hole on each side; the pins are printed too (in the zip).
- **Magnet pockets**: a pocket on each side for a round magnet of the diameter and thickness you give. Check the poles before gluing them in.
- **Jigsaw tabs** (0.15, in the lab): a rounded tab (a neck and a round head) on one piece and the matching pocket in the other, cut straight through the thickness of a flat part. The pieces slide together from the face and then lie locked flat: they can't be pulled apart sideways. Give the **head diameter** (8 mm to start), the **neck width** (0.55 × the head until you type one), the **tab length** across the cut (head plus neck until you type one), how many **tabs per joint** (2 to start) and the **depth**: 0 goes all the way through; a number makes the tab that deep, sliding in from the top face and stopping. The **clearance** is the gap all round the tab. A joint too narrow or a piece too short for the head with the least wall round it gets no tab, and the card says so. Jigsaw tabs are made for plates; on thick or round shapes use pegs or dowels. Where a model's cuts give different slide directions the card warns that the pieces may not all go together.
- **None (glue)**.

The **clearance** is the gap on each side between a peg and its hole (0.2 mm to start). It is true to the number you give: round holes are made a little larger so their flat sides, not their corners, keep that gap. Raise it if your printer's parts come out tight.

When a joint has no room for a connector (a thin wall, a small touching area), the card says so: glue that one.

## Teeth along the cut

(0.16, in the lab.) Pick **Teeth** and the whole cut becomes a toothed line instead of a few pegs: the two pieces mesh along the full joint, like the fingers of a box joint, so they cannot slide sideways and they glue over a much bigger area.

- **Shape**: **Square fingers** (flat tops, straight sides) or **Sawtooth** (pointed teeth). A pointed tip thinner than a nozzle does not print, so each sawtooth tip is cut flat at 0.4 mm.
- **Teeth**: how many teeth along the joint, counting the teeth of both pieces together (6 gives 3 fingers on one piece and 3 on the other). **0** works it out from the **Tooth width**: as many as fit, at least 2. The line under the numbers says, for example, "6 teeth of 20 mm" before you run it.
- **Tooth width**: the width of one tooth at the cut, in mm (10 to start). Used when **Teeth** is 0.
- **Depth**: how far a tooth reaches across the cut (6 mm to start). The teeth sit on the cut plane, so each piece gets half the depth added on its side and loses half on the other.
- **Run along**: the way the teeth run along the cut, so they alternate across the other direction. **Automatic** is the long way of the joint; X, Y, Z are offered only for axes that lie in the cut. On a thick block, run along the thickness and the teeth alternate across the thickness instead of across the width.
- **Clearance**: the gap at every flank and every tooth tip, 0.2 mm to start. A tooth is made 2 × clearance narrower than its slot, the same way a peg is smaller than its hole.

**How the pieces print and go together.** The teeth are cut straight through the part, in the direction the pieces slide together. Lay each piece with that direction up and neither piece has an overhang, so nothing needs supports. Slide the pieces together along that direction, or press them straight in from the side.

**When a joint stays flat.** If the joint is too short for two teeth at least as wide as the **least wall** (2 mm to start), it gets no teeth, the card says "no room for a connector here" and the cut is flat: glue it. Near another cut the teeth stop short, so two sets of teeth never meet at a corner. Teeth take the whole joint, so **Connectors by hand** is off for them, and a **slanted cut** is refused in words: set the slant to 0.

**Several cuts.** Parallel cuts all get teeth. When the cuts run in two directions the teeth slide along the direction both cuts share (up through a flat plate). When they run in three, only the cuts of the first direction get teeth, the others stay flat, and the card says so.

## Snap fins

(0.16, in the lab.) Pick **Snap fins** and each joint gets pairs of thin springy fins that click into a slot, so the halves hold without glue. One piece carries the fins, each with a rounded bump on its outer face near the tip and a chamfered tip. The other has a slot with a matching dimple in each wall. Push the halves **straight together**: the fins bend toward each other going in, and the bumps click into the dimples.

- **Fin length** (8 mm to start), from the cut face to the tip.
- **Fin thickness** (1.2 mm) and **Fin width** (5 mm).
- **Hold** (0.4 mm): the height of the bump. A bigger hold grips harder and bends the fins further.
- **Gap between the fins** (1.6 mm): the room the fins bend into. It must be at least twice the hold plus 0.2 mm, or the fins would touch before the bumps are through; the window says so and will not split.
- **Clearance** (0.2 mm): the room on every side of the fins in the slot. A hold no bigger than the clearance will not click, and the window says so.
- **Pairs per joint** (2): how many pairs of fins go on each joint.

**Strain.** The line under the numbers says how far each fin bends and the strain at its root, for example "Each fin bends 0.4 mm: strain 1.5 %". It is that of a straight cantilever: 150 × thickness × bend ÷ distance², with the distance measured from the cut to the middle of the bump, and the whole hold taken as the bend. It is an estimate: the real part depends on the material and how it was printed. When it passes the **Strain limit** (2 % to start) the window and the result say "Fins bend more than the limit"; the split still runs. Brittle print plastics take about 1 to 2 %, tough ones about 3 to 5 %, flexible ones far more: check the data for the material you print. To lower the strain, make the fins longer or thinner, or the hold smaller.

**Which way to print.** A fin standing on a cut face prints across its layers and is weak there. Keep the fins at least 1.2 mm thick, or turn the piece in your slicer so the fins lie along the layers.

**Where they go.** A face too small for the slot with the least wall round it gets no fins, and the card says so: glue that joint. The cut must be straight: a **slanted cut** is refused in words, so set the slant to 0. **Connectors by hand** works as for the other kinds.

## Part numbers

With **Engrave the joint numbers on both faces** on, each joint gets the number of its two pieces, such as `3-4`, engraved 0.6 mm deep on both faces, reading the right way round on each. The numbers start 5 mm high and get smaller to fit, down to 2.5 mm; a joint with no room for its number is listed. Pieces are numbered from the bottom layer up.

## Preview, download, split the model

1. {{ui:Preview}} cuts the model and says how many pieces, joints and connectors there are, whether every piece passes the 3D-print check and fits the bed, and lists each piece's size. A ring marks each connector and number in the view.
2. {{ui:Download the pieces (.zip)}} saves one zip: a file per piece (STL or 3MF, as you choose under **Files**), each standing on the bed; the dowel pins; and the **assembly sheet** — a picture of the pieces pulled apart with their numbers (`assembly.svg` and `assembly.png`) and a list of the pieces and joints (`assembly.txt`).
3. {{ui:Split the model}} puts the pieces in the model in place of the selected groups or components, named as on the assembly sheet, in one step: {{ui:Undo}} puts the original back. It needs the groups or components to split selected; the download works on whatever prints.

## Move the connectors yourself

After a preview, **Connectors by hand** lets you correct where the connectors go:

- {{ui:Move one}}: click a red ring in the view (it turns green), then click where it should go on the cut.
- {{ui:Add one}}: click in the view where a connector should go. It goes on the cut plane your click reaches, between the two pieces there.
- {{ui:Remove one}}: click a red ring to take that connector away.

Each change is checked again like the automatic ones: a spot too near the outline, another cut or another connector is not made, and the card says so. {{ui:Automatic again}} forgets your places. They are kept while the model, the selection and the cuts stay as they are.

A preview stays until the model, the selection or a setting changes; then the card asks you to preview again.

Tick **One piece per plate** above the buttons before you press the split button, and each piece (and each loose pin, beside the piece it joins) goes on a print plate of its own, in the middle: see [the print stage](topic:print-stage).

:::note
Every piece is checked as the 3D-print check would check it before you download. Your slicer still decides how each piece prints: look at each one there, and print one joint first to see how your printer handles the clearance.
:::

To make a mold to cast copies of a part instead of printing it in pieces, see [Mold from a solid](topic:mold-from-a-solid).
