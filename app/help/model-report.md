---
title: Model report
summary: Add up what a model is made of, the area, the volume and the counts by tag, by material or by component, and save the table as a CSV file.
section: tasks
order: 72
keywords: model report, report, quantities, area, volume, surface area, count, totals, by tag, by material, by component, schedule, takeoff, CSV, spreadsheet, copies
---

{{ui:Model report}} is in the lab build.

The report adds up what the model is made of. Use it to check a figure, to hand quantities to a spreadsheet, or to find a stray piece: an odd number can be clicked to see what it counts.

## Open it

Choose {{ui:Model}} › {{ui:Model report…}}. In the ribbon layout it is on the {{ui:More tools}} tab, in the {{ui:Organize}} group. In a menu-bar layout it is in the {{ui:Tools}} or {{ui:Object}} menu. You can also find it with the command search.

The panel stays open beside the model, and the numbers follow the model while you work.

## Three ways to group

Pick one in {{ui:Group by}}.

- **Tag.** For each tag: the area of its faces, the volume of the closed solids on it, and how many groups and components it holds. A group or component with no tag of its own counts under the tag of the group around it, because it is shown and hidden with it. What has no tag at all is on the {{ui:Untagged}} line.
- **Material.** For each paint, a color or a material: the area painted with it and the volume of the solids that carry it. A face counts under its own paint, otherwise the paint of the group or component around it, otherwise {{ui:Default}}. A solid with several paints gives its whole volume to the one that covers most of it, so the lines add up to the total. Both sides of a face have the same paint in ModelCraft, so each face is counted once.
- **Component.** For each component: its name, how many copies are placed, the area and volume of one copy and of all the copies. Copies are counted through every group and component around them. A component inside another component is counted again in the outer one, so these lines do not add up to the total; the foot of the table is the whole model.

## What the figures are

- **Area** is the area of the faces, each face once. A scaled group or component counts at its scaled size, even when it is stretched more in one direction than another.
- **Volume** belongs to a group, component or mesh whose faces form a closed shell. A shape that is not closed has no volume: it shows a dash and is counted in {{ui:Open}}, and the note under the table gives the number.
- **Round shapes.** A cylinder, a tube or a round hole that is still whole is measured from its true circles, not from the flat sides it is drawn with, and {{ui:Entity info}} says {{ui:Volume (true curves)}}. This covers the Mesh workspace's Cylinder, the Shapes shelf's Cylinder and Tube, and a drawn circle pushed or pulled. Their areas are worked out from the same circles (in the report by material or tag, when the shape has one paint); other areas are those of the flat faces.
- Faces that are not in any group are counted in the area; the note says how many.
- The figures use the units of the model: square feet and cubic feet in a feet or inches model, square and cubic meters in a metric one. A volume too small to show that way, here or in {{ui:Entity info}}, is written in a smaller unit (cubic feet or inches, cm³ or mm³) or with more decimals, so a small part does not read 0.
- The {{ui:Total}} line at the foot is the whole of what is counted.

## Hidden things and the selection

Hidden objects, objects on a hidden tag and hidden faces are left out. Tick {{ui:Count hidden things}} to count them.

{{ui:Whole model}} counts everything. {{ui:Selection}} counts only what is selected in the open group, with everything inside it. Select first, then click {{ui:Selection}}.

## Find what a number counts

Click a line to select what it counts. If the things sit inside different groups, one group's worth is selected and the message says how many of the total. A line for a tag selects the groups and components that carry the tag. A line for a material selects the groups and components with faces in that paint.

## Take it away

- {{ui:Copy}} puts the table on the clipboard, ready to paste into a spreadsheet.
- {{ui:Save as CSV}} saves the table as shown, with its head row and the totals.

The report only reads the model: it changes nothing, so it has nothing to undo.

## What it does not do

It does not give prices or weights, and it does not cover several files at once. Very large models, several million faces, may take a moment; above two million placements the report stops counting and says so.
