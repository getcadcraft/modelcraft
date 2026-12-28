---
title: Sheets
summary: Put scaled views of the model on a page with a title block, keep them current as the model changes, and print or save them.
section: tasks
order: 121
keywords: draw, line, arc, table, schedule, arch, pen, dashed, dxf, layers, vector pdf, drawing set, sheet, sheets, layout, page, title block, viewport, view, scale, 1:100, elevation, plan, presentation, construction drawing, print, pdf, svg, a3, letter, tabloid, caption, sheet number
---

A **sheet** is a page with a title block and views of your model. Sheets are saved in the `.modelcraft` file.

## Set up the views first

A view on a sheet shows a [scene](topic:scenes), with its camera, hidden objects, tags and section cut. You can also use a standard view (Front, Back, Left, Right, Top, Iso), which shows what the model shows now.

A view can be **to scale** only when it is not in perspective. For a scaled elevation, turn {{ui:Perspective}} off, look straight at the side you want, and add a scene. A perspective scene says "not to scale" under it.

## Make a sheet

1. In the toolbar's {{ui:Workspace}} list, choose {{ui:Sheets}}. The page appears where the 3D view was.
2. Click {{ui:New sheet}}. The panel on the right has the page size (A4 to A0, Letter, Tabloid, ANSI C and D, ARCH A to E and E1), the orientation, the title block, the sheet title and the sheet number.
3. Under {{ui:Views}}, choose a scene or view, a style and a scale, and click {{ui:Add view}}.

The styles are:

- **Hidden line** and **Hidden line, hidden edges dashed**: a line drawing that stays sharp at any zoom, with the pens of [the view as a line drawing](topic:export-model).
- **Shaded**, **X-ray** and **Wireframe**: a picture from the 3D view, made at up to 200 dots per inch.

## Place and change views

- Drag a view to move it. With a view chosen, the arrow keys move it 1 mm, or 10 mm with {{key:Shift}}. {{key:Delete}} removes it.
- The panel has the chosen view's scene, style, scale, place and caption. A perspective view also has a width and a height.
- A view to scale takes the size the model needs at that scale. If it is larger than the page, choose a smaller scale such as 1:200.

The caption under each view gives its name and scale.

## Dimensions, callouts and notes

Choose a view (click it on the page, or its name in the panel). Under {{ui:Dimensions and notes}} are the three things you can put on it. They are tied to corners of the model, so they follow when you change it. A view in perspective takes none, because it is not to scale.

- **Dimension chain:** click {{ui:Dimension chain}}, then click the points one after another along the wall, and click {{ui:Finish chain}} or press {{key:Enter}}. Each piece shows its real length in the model's unit, at any scale. A click near a corner takes the corner (a filled mark); elsewhere it places a free point (an empty mark) that does not follow the model. The panel has the line's direction and its offset from the first point.
- **Detail callout:** click {{ui:Detail callout}}, click the middle of the detail, then click again to set the size of the circle. A 1:10 view of that spot is added to the sheet, captioned {{ui:Detail 1}} and so on, and the callout carries the same number and the sheet number. The panel has the circle's radius. Removing the callout removes its view, and removing the view removes the callout.
- **Note:** type the words under {{ui:Note text}}, click {{ui:Note}}, click the point, then click where the words go.

{{key:Esc}} gives up while placing. Each one is listed in the panel with a {{ui:Remove}} button. {{ui:Note style (all sheets)}} sets the text height, the line ends (arrow, tick or dot) and their size for the whole set.

## Section marks

A [section plane](topic:sections) that a view sees edge on is drawn on it as a section line with a mark at each end. The arrows point the way the section looks. The upper half of the mark is the section's letter: its name when that is short, or the last short word of it ("Section 1" reads 1). The lower half is the number of the sheet where a view of that section is placed: a scene saved with that plane cutting. It reads - while there is none.

A view of an upright section is captioned with its letter, such as "Section A–A", unless you type a caption. Rename the plane and the marks and the caption follow. A level cut (a floor plan) keeps its scene's name. Untick {{ui:Section marks}} to leave them off one view. A section box places no marks.

## Draw on the sheet

Lines, arcs and tables can be drawn on the page itself. They belong to the sheet, not to the model, so they do not move when the model changes. Choose a tool in the toolbar or under {{ui:Draw on the sheet}} in the panel.

- **Line:** click where it starts, then where it ends. The next line starts where this one ended: click the same point again, or press {{key:Esc}} or {{key:Enter}}, to stop. {{ui:Undo}} takes back the last line and goes on from where it started.
- **Arc:** click one end, then the other, then a point the arc goes through.
- A point snaps to the end of a line or arc, or to a corner of a table. A line, and the second point of an arc, also snaps to level, upright or 45 degrees when it is close to one; hold {{key:Shift}} to keep to them.
- **Pen width** (0.13 to 1 mm) and **Dashed** set what is drawn next, or change the line or arc that is picked. A table has a pen width too.
- **Table:** click where its top left corner goes. It starts with 4 rows of 3 columns. Double-click a cell to type in it: {{key:Enter}} goes to the cell below, {{key:Tab}} to the cell on the right. Paste cells copied from a spreadsheet to fill the table from that cell on; it grows as far as it needs. The panel adds and removes rows and columns and sets a column's width or a row's height in millimeters. With the table picked, you can also drag its column and row lines. Table text is the height set under {{ui:Note style (all sheets)}}.

**Select** picks what is on the page: a line, arc or table, a dimension chain, callout or note, or a view. Drag it to move it (a callout takes the point you drop it on, and its detail view follows), move it with the arrow keys (1 mm, or 10 mm with {{key:Shift}}), or remove it with {{key:Delete}}. {{ui:Undo}} takes any of this back.

A file with drawn items or ARCH paper needs a ModelCraft that knows them: an older one says the model was saved by a newer ModelCraft.

## Keep them current

Change the model, then go back to {{ui:Sheets}}: every view is drawn again. A scene you update is followed too. If you delete a scene, its view says that the scene is gone. {{ui:Undo}} undoes sheet changes like any other.

## Title block

There are two: **A-series**, a block in the lower right corner, and **Inch sizes** (Letter, Tabloid, ANSI and ARCH), a strip along the bottom. A new page size takes the matching one, and you can choose {{ui:None}}.

{{ui:Project}}, {{ui:Company}}, {{ui:Drawn by}}, {{ui:Checked by}} and {{ui:Date}} are the same on every sheet. An empty Project takes the file name; an empty Company or Drawn by takes Model info. The sheet number counts itself (S-01, S-02) unless you type one. The scale box shows the scale of the views, or "As noted" when they differ.

## Print or save

Under {{ui:Print and save}}, choose which {{ui:Sheets}} to hand over: {{ui:All sheets}}, {{ui:The sheet shown}}, or {{ui:A list of sheets}} typed by their place in the set, such as 1, 3-4.

- {{ui:Save PDF}} makes one PDF with a page for each chosen sheet, at its own size. Lines stay lines with their pen weights, text stays text you can select and search (the font is inside the file), and shaded views are pictures at up to 200 dots per inch.
- {{ui:Print…}} opens your browser's print window with one page per chosen sheet. Print at 100 % so the scales stay true.
- {{ui:Save this sheet as DXF}} saves the sheet shown at full paper size, in millimeters, with a layer for each kind of line: OUTLINE, CREASE, HIDDEN, CUT, FILL, DIMENSIONS, TEXT and TITLEBLOCK. Lines and arcs drawn on the page go on a layer for their pen width, such as PEN_025 for 0.25 mm, with arcs as true arcs, and tables on TABLE. Text, including the title block and table text, stays text.
- {{ui:Save this sheet as SVG}} saves the page in millimeters.

A DXF holds no pictures: a shaded, X-ray or wireframe view leaves only its frame and caption. Use a hidden line style for views you want to edit there.

(In the lab.) **To hand over a set:** choose {{ui:All sheets}} and click {{ui:Save PDF}}; then show each sheet you also need as a drawing file and click {{ui:Save this sheet as DXF}}. {{ui:Save PDF}} and {{ui:Save DXF}} are in the toolbar too.

- The files are named after the model. A PDF of several sheets ends in `-sheets.pdf`; a PDF of one sheet, and a DXF, end in the sheet number, such as `-S-01.dxf`.
- The PDF's font does not have every writing system. A character it lacks shows as ?, and the message after saving says how many.
- A list with a number that is not a sheet of the set saves nothing; the message says which positions there are.

## Good to know

- For a DXF or PDF of the 3D view alone, at model size, use [the view as a line drawing](topic:export-model).
- A very large model takes longer to draw as a line drawing; a shaded view is quicker. To see how long one view takes, save it as [a line drawing](topic:export-model#how-long-a-view-takes).
- A file with sheets opens in ModelCraft 0.16 and later.
