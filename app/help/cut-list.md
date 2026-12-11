---
title: Cut list
summary: Turn the groups and components of a model into a list of boards and sheets, with lumber names, board feet, what to buy and the totals.
section: tasks
order: 71
keywords: cut list, cutlist, lumber, board feet, board foot, 2x4, 1x6, parts list, shopping list, bill of materials, plywood, sheet goods, stock length, waste, price, cost, CSV, woodworking
---

{{ui:Cut list}} is in the lab build.

If you model a bench, a shed or a shelf from boards, the cut list tells you what to buy: how many of each size and length, the board feet and the cost.

## Open it

Make each board a [group or component](topic:groups-components). Then choose {{ui:Model}} › {{ui:Cut list…}}. In the ribbon layout it is on the {{ui:More tools}} tab, in the {{ui:Organize}} group. In a menu-bar layout it is in the {{ui:Tools}} or {{ui:Object}} menu.

With groups selected, only those are listed; with nothing selected, the whole model. {{ui:Whole model}} and {{ui:Selection}} switch between the two. The list follows the model while you work. Hidden objects, and objects on a hidden tag, are left out.

## What counts as a part

- Each group or component is a part. A group that holds only other groups is a folder: the groups inside it are the parts.
- A group with faces of its own and groups inside it is one part. Raise {{ui:Look inside groups (levels)}} to count them apart, one level at a time.
- Loose faces that are not in a group are not listed; the panel says how many there are.

## Sizes

A part is measured as the box around it **along its own axes**, so turning a board does not change its size. The smallest side is the thickness, the middle one the width, the largest the length.

The axes are the ones the group was made with. If you draw a board at a slant and then group it, its box is bigger than the board: draw it square, group it, then turn it. A part that is not box-shaped (a curved leg, a notched board) is measured by that box, not by its outline.

Parts of the same material and size (within 0.5 mm) share a line when they are copies of one object or have the same name.

## Lumber names

In a model in inches or feet, a part whose thickness and width are within 1/32" of a common North American softwood size gets its trade name: 1x2, 1x3, 1x4, 1x6, 1x8, 1x10, 1x12, 2x2, 2x3, 2x4, 2x6, 2x8, 2x10, 2x12, 4x4, 4x6 and 6x6. A 2x4 measures 1 1/2" × 3 1/2". Anything else is shown as measured. In a metric model, tick {{ui:Lumber names}} to see them.

## Board feet and cubic meters

- **Named lumber** counts by its **nominal** size, as lumber is sold: a 2x4 that is 96" long is 2 × 4 × 96 / 144 = 5.33 board feet, although the wood in it measures less.
- **Other boards** count by their measured size.
- **Metric models** show cubic meters, always from the measured sizes.

The note under the list says which one is used. Untick {{ui:Lumber names}} for measured board feet everywhere.

## Sheet goods

A part no thicker than the limit (20 mm to start) and wider than 300 mm is listed under {{ui:Sheet goods}} by area. Type another limit in {{ui:Sheet: no thicker than}}.

## What to buy

- **Boards:** each length goes on the stock lengths (8, 10, 12, 14 and 16 feet, or 2.4 to 4.8 m; type your own). Longest pieces first, each on the first stick with room, else a new stick of the shortest length that holds it. Saw cuts are **not** taken off, so two 48" pieces are counted as one 8-foot stick: add a stick, or type slightly shorter stock lengths, if the cut matters.
- **Sheets:** counted by area for each thickness and material, with the waste. The pieces are **not** laid out on the sheet, so you may need more.

## Waste and prices

Type a waste percent and a price per board foot (or cubic meter) and per sheet. The totals show each material and all of them. Lumber cost is board feet with waste × price; sheet cost is the number of sheets × price.

These settings are saved in the model file, so changing one marks the model as changed.

## Use the list

- Click a line to select its parts. If they sit inside different groups, one group's worth is selected and the message says how many.
- {{ui:Copy}} puts the list on the clipboard, ready to paste into a spreadsheet.
- {{ui:Save CSV}} saves the lines, what to buy and the totals as a file.
- {{ui:Place in the model}} makes the list flat text in the model: click where it goes. It does not update later. The letters are the 3D text letters, so long lists are cut short.
