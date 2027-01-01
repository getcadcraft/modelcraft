---
title: Model on a site plan from a DWG or DXF
summary: Bring a CAD site or floor plan in as lines on the ground, answer the units question, and trace it into faces and masses.
section: tasks
order: 100
keywords: site plan, dwg, dxf, cad, import, sketch, sketch photo, hand sketch, napkin sketch, photo, paper, pen colours, dynamic blocks, visibility states, text, hatch, spline, ellipse, 3d face, trace, floor plan, lot, property line, units, underlay, context, pen colors
---

ModelCraft can bring in the lines of a 2D CAD drawing, a site plan or a floor plan, and lay them on the ground so you can model on top of them.

## Import the drawing

1. Click {{ui:Import}} in the {{ui:File}} group (or drop the file on the 3D view).
2. Pick a `.dwg` or `.dxf` file.

   A large DWG takes a moment: the status bar says "Reading plan.dwg…" until it is in.

3. If the drawing does not say what its units are, a dialog titled "Drawing units" asks: "What is one drawing unit?" Choose {{ui:Inches}}, {{ui:Feet}}, {{ui:Millimeters}} or {{ui:Meters}}. Most US site plans are drawn in feet, architectural plans in inches, and metric plans in millimeters.

4. A dialog titled "How the drawing comes in" asks what text, dimensions and hatches become (see **Choose how text, dimensions and hatches come in** below). Your choices are remembered; the first choice in each list is how a drawing came in before the choices existed.

   The drawing arrives as a group of edges on the ground, selected, and the view zooms to it. The status bar says how many edges came in, for example "Imported site.dwg: 1697 edges on the ground, in a group. Explode it to draw on it directly."

## What comes in

- Lines, polylines (including their arcs), circles and arcs, and blocks with everything in them, from **model space** only. Curves become short straight pieces.
- Lines, polylines, arcs, circles, ellipses and splines land flat on the ground, as edges.
- **Hatches** become faces on the ground, with their islands as holes, so you can push/pull a hatched area straight away.
- **3D faces** and solid fills become faces; 3D faces keep their heights, in blocks too.
- **Text** (by default; see below for the other choices) (single-line text, multiline text and attribute values) is drawn as edges in a simple single-stroke lettering, at the text's own height, angle and alignment. Its font is not the drawing's, so the words may run a little longer or shorter. Characters the lettering has no shape for are drawn as small boxes and counted.
- **Dimensions** (by default) are drawn as the drawing shows them (their lines, arrowheads and text, as edges and faces).

## Choose how text, dimensions and hatches come in

Before a DWG or DXF is read into the model, {{ui:How the drawing comes in}} asks:

- **Text:** {{ui:Letters drawn as lines}} (the single-stroke lettering above), {{ui:Text labels}} (each text becomes a leader text label of the model, with the same words, at the text's insertion point), {{ui:Flat plates}} (each line of text becomes one flat face the size of its words; the letters themselves are not drawn) or {{ui:Leave out}}.
- **Dimensions:** {{ui:Lines}} (as drawn), {{ui:Dimensions}} (each linear or aligned dimension becomes a dimension of the model between the same two points, so it shows its length; radius, diameter, angle and ordinate dimensions have no such form and come in as lines, and the status bar counts them) or {{ui:Leave out}}.
- **Hatches:** {{ui:One filled face}} (the face with its holes), {{ui:Lines}} (only the outline, as edges) or {{ui:Leave out}}.
- **Keep each block as its own group** (on by default): every block placed in model space comes in as its own group, named after the block, so you can select it. Its layer, block name, attribute tags and values and its handle are kept and shown, read only, in Entity info under {{ui:From the drawing}}; they are saved in the model file. Loose lines are in the main group, whose box lists the layers they were on. Layers do not become tags.

The status bar ends with a note of what the choices changed: labels and dimensions made, plates, dimensions drawn as lines, blocks kept as groups, and what was left out. Not kept: extended data that other programs' add-ons write into a drawing. A drawing font we do not carry is not used for the letters in any case: lettering is always the single-stroke font.
- **Dynamic blocks** come in as the drawing shows them: each placed block in the visibility state it was saved with, and only that state's lines. The status bar lists them with the states shown and the other states each one has, for example "Receptacle shown as Duplex ×38, GFI ×7 (states: Duplex, GFI)". ModelCraft does not switch states.
- **3D solids, regions and bodies** (the drawing's ACIS data) come in as their own groups: a closed solid as a solid, a region or open body as faces. Flat faces come in whole; curved faces (cylinders, cones, spheres, tori, simple spline surfaces) as small triangles with soft edges between them, so only the solid's own edges show. A face on another kind of surface is left out and listed: "Not drawn yet (3D solids): …".
- Not imported: points, tables, multileaders, images and other object types. The status bar lists them by type, such as "Not imported: 12 POINT." Anything on a layout (paper space) is left out too, without being listed.
- Layers are not kept: all lines come in alike.

If the drawing is far from its origin (state plane coordinates, for instance), it still imports, but it may land far from ModelCraft's origin. Drawings reaching more than 10,000 km from their origin are refused: move the drawing nearer to 0,0 in the CAD program first.

## How finely curved faces of 3D solids are drawn

When the DWG or DXF holds 3D solids from another program, the import asks {{ui:Curved faces of the 3D solids}} before it reads them: **Coarse** (15° between pieces, fewer triangles), **Normal** (7.5°, as before), **Fine** (3.75°, rounder, heavier) or **Custom** with three limits: the angle between neighboring pieces in degrees, the distance from the true face and the longest edge, both in the file's units (0 means no limit). The dialog says about how many triangles the choice comes to, and the status bar says how many came in. Flat faces never change, and faces always meet without gaps.

If a very fine choice would pass 2 million triangles for one solid, the import says "Limit reached", names the setting it used instead and leaves no face out. The choice is kept in ModelCraft's settings (Settings › ModelCraft), not written into the file. A finer choice makes a heavier model. It is not offered for STEP or other 3D formats, and not per solid.

## Trace it into faces

The imported lines rarely close neatly into faces by themselves. Two ways to work:

**Keep the plan as an underlay (recommended)**

1. Leave the plan as its own group.
2. Draw your building on top with {{ui:Rectangle}} and {{ui:Line}}, snapping to the plan's corners ("Endpoint") and edges ("On edge").
3. Push/pull your faces up. The plan stays untouched underneath, and you can erase the whole group later with one click.

Snapping works across groups: you can snap to the plan's corners without opening it.

**Draw on the plan's own lines**

1. Select the plan group and click {{ui:Explode}}. Its lines become loose edges.
2. Where a closed outline should be a face, draw one line over any of its edges with {{ui:Line}}, from corner to corner. When the outline is closed and flat, the face usually fills in. If it doesn't, look for a gap or an overlap in the outline and draw over it.
3. Push/pull it.

This works best on a clean plan. On a busy survey, tracing on top is faster.

## Troubles

- "This is a binary DXF. Save it as ASCII DXF and try again." Save the DXF again from the CAD program as ASCII (text).
- "…has no lines, arcs or circles in model space to bring in." The drawing is probably all on layouts, or all text and hatches.
- "This drawing could not be read (…). It may be damaged, or saved in a DWG version the reader does not handle…" The brackets say why, for example "DWG version AC1009 is not supported". Save it as a DXF, or as a DWG from AutoCAD 2000 to 2018, from the CAD program.
- The plan is the wrong size: you picked the wrong unit. Undo ({{key:Mod+Z}}) and import again, or [scale](topic:rotate-scale) the group by the right factor (12 between feet and inches, 25.4 between inches and millimeters).

To turn contour lines into ground you can sculpt, see [Terrain](topic:terrain).

## From a photo of a hand sketch

**File › Import a sketch photo…** takes a photo of a sketch on paper (JPEG, PNG or TIFF, straight from a phone is fine) and makes the same kind of edges on the ground. Say which paper it is (or let it find the sheet, taken as A4) and the sketch's scale, 1 : 100 for example. The paper's edge is found and the photo straightened, the ink is traced into lines and arcs, and each pen color (black, red, blue, green) becomes a group of its own with a tag (**Sketch black**, **Sketch red**, …), all inside one group named after the photo. It is one undo step, and everything happens on this computer: nothing is sent anywhere.

When no paper edge can be found the whole photo is taken as the sheet and the status line says so: measure something you know and scale the group if it is off. Trace the lines into faces as above.
