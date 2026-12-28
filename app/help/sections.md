---
title: Section planes: cut the model open
summary: Place a section plane to see inside the model, slide it through, reverse it or turn the cut off.
section: tasks
order: 49
keywords: section, section plane, section cut, cut, cutaway, clip, inside, floor plan, slice, cross section, build-up, wall layers
---

A section plane cuts the model open, so you can see and work inside it: a floor plan of a house, the inside of a cabinet. The model is not changed; the cut is only a view.

## Place one

1. Click {{ui:Section}} in the {{ui:Camera}} group.
2. Click a face. The plane is placed on that face, with four arrows pointing at you.

   Click away from any face for a plane square to the direction you look in most. Press an arrow key first to stand it square to red ({{key:Right}}), green ({{key:Left}}) or blue ({{key:Up}}) instead.

The side the arrows point at is **cut away**. A plane placed on a face cuts nothing yet: slide it into the model.

## Slide it, reverse it, turn it off

Click the plane's outline to select it. In {{ui:Entity info}}:

- {{ui:Along its arrows}} says where it sits. Type a new distance and press {{key:Enter}} to slide it through the model; typing `-1m` on a plane you placed on a front face moves it 1 m into the model.
- {{ui:Reverse}} turns the arrows round, so the other side is cut away.
- {{ui:Active (cuts the model)}}: one plane cuts at a time. Tick another plane's box, or place a new one, and that one cuts instead.
- Rename it in {{ui:Name}}; delete it with {{key:Delete}} or the {{ui:Eraser}}.

Where the plane passes through a closed solid, the cut is filled: with the hatch of what the solid is made of (see Hatch by material below), or in a dark color when it has no material hatch. Geometry that is not closed (a single face, an open box) is cut but not filled. To give the cut of some objects a look of their own, see Section styles below.

## Section styles

A section style is a named look for the cut face: a fill color (or no fill) and an outline with a color and a weight. Make them once, give them to many objects or to a tag, and change a style once to change every cut that uses it.

1. Select a section plane. In {{ui:Entity info}}, under **Section styles**, click {{ui:New style}}. Name it, then set the fill, the outline and its weight.
2. Give it to objects: select groups or components and choose it in **Section style** in {{ui:Entity info}}, or select them and click {{ui:Give to selection}} on the style. To give it to a tag, choose it in the tag's row in the Tags panel (the choice shows once there is a style).
3. Place the plane through them: each cut shows its style.

Which look a cut gets, first one that applies:

1. the style of the object itself (the innermost group or component that has one);
2. the style of its tag;
3. the look of the section plane, as before.

Notes:

- Deleting a style puts the objects and tags that had it back to the plane's look. One {{key:Ctrl+Z}} brings the style and every assignment back.
- {{ui:Fill}} off draws the outline alone.
- {{ui:Show layers}} (on to start) lets a solid with a build-up show its layers under the style, with the style's outline. Off, it shows as one fill.
- The outline weight is a thousandth of the model's size for each step, so it grows as you zoom in, and it is hidden in the [presentation view](topic:styles-shadows#presentation-view).
- Styles are saved in the ModelCraft file. A file made before styles open unchanged.
- Only closed solids are filled. A section style on an object wins over the material hatch (a build-up of layers still shows while Show layers is on).

## Hatch by material

*(0.15, in the lab)* The cut face of a solid is drawn the way a section drawing shows what it is made of: concrete as speckle, brick as courses, wood as grain, earth, insulation, and plain diagonal or crossed lines.

1. Select a section plane. In {{ui:Entity info}}, under **Section hatch**, {{ui:Cut face fill}} says how the whole model is filled:
   - **By material**: each cut takes the hatch of its solid's material.
   - **One color**: every cut is the plane's dark fill, as before.
   - **One hatch**: every cut gets the same hatch, set below the choice.
2. Under By material, every material the file uses has a row: the hatch kind, its line color and its scale. Change a row and the cut follows at once. {{ui:Use the material's own}} puts a row back to what the material's kind gives.

*(0.16, in the lab)* An add-on that asks for hatch patterns adds its own to every hatch list, under its own name. The file keeps the lines of the ones in use, so the cut looks the same without the add-on. See Hatch patterns in the add-on help.

Good to know:

- A material with no row takes the hatch of its kind: concrete, brick, wood, earth (ground), insulation; stone and metal get lines. Tile, glass and plain colors keep the dark fill. **None** is the dark fill, **Solid tone** fills in the line color.
- A solid takes the material that covers most of its face area, unless it has a build-up of layers (below). A solid inside another solid and your own hatch drawings are not built.
- The hatch belongs to the drawing: it is saved in the file, so everyone who opens it sees the same cut. A Library material is never changed; the file keeps its own row. A file made before this opens as One color; a new model starts as By material. Changing the setting is one undo step.
- The pattern keeps its real size on the cut face (a spacing of 5 cm times the scale), turns with the plane and stays put when you zoom or orbit. It is in pictures, the PDF and the print of the view, and in the [line drawing](topic:export-model#the-view-as-a-line-drawing-svg-pdf-dxf) as lines.
- A hatched cut is drawn light with dark lines, so it reads on screen and on paper.

## Layers inside a solid: build-ups

*(0.16, in the lab)* A wall that is one solid can still be plaster, brick and insulation where a section cuts it. A **build-up** is a named set of 2 to 12 layers, each with a material and a thickness. For a worked example, see [A layered wall in section](topic:layered-wall).

1. Select a group or component that is a closed solid, with nothing placed inside it. In {{ui:Entity info}}, under **Build-up**, choose {{ui:New build-up…}} (or one you made before). A new one starts with three layers (white stucco 20 mm, red brick as the rest, oak boards 100 mm), measured from the largest face.
2. Set each layer's material and thickness. Tick {{ui:Rest}} on one layer to give it whatever thickness the others leave. Move layers up or down, add and remove them.
3. Click {{ui:Pick the face it is measured from}}, then the face the first layer lies on. {{ui:Flip}} runs the layers the other way.
4. Cut through the solid with a section plane or the section box. Each layer shows with its own hatch, with a line between layers, and openings through the solid cut every layer.

- The face may be flat, or a curved wall made of soft-edged facets; on a curved wall the layers are arcs.
- Without a Rest layer the layers end where their thicknesses end, and what is left shows the object's own material.
- The list under the preview gives each layer's thickness and volume. "about" marks a volume worked out from slices of a curved solid.
- A build-up is shared: an edit changes every object that uses it, in one undo step. {{ui:Duplicate build-up}} makes a separate copy.
- On a component the choice belongs to the component, so all its copies follow. On a group it belongs to that group.
- Layers show only when {{ui:Cut face fill}} is {{ui:By material}}. {{ui:One color}} and {{ui:One hatch}} fill the whole cut as they do for any solid. A file made before hatching opens as One color.
- Paint on the outside faces is not changed.
- If an edit removes the face the layers were measured from, the object shows one fill and Entity info asks you to pick the face again.
- Pictures, print and the [line drawing](topic:export-model#the-view-as-a-line-drawing-svg-pdf-dxf) show the layers. In the SVG and DXF each band is a closed region on a layer named by its material.
- The file keeps build-ups. A version of ModelCraft from before them opens the file and shows one fill; saved there, the build-ups are not kept.

## Section box

A section box cuts the model on six sides at once, so you can look at one room, one joint or one storey. It keeps what is **inside** the box, and nothing is deleted.

1. Choose {{ui:Section box}}. The first time, the box closes round what you have selected (groups and components), or round the whole model when nothing is selected.
2. Drag the square handle in the middle of a face to move that face along its own direction. Type a distance while you point at a handle to place the face exactly. A face stops a small distance before the opposite one, so the box cannot turn inside out.
3. Drag the round handle on the top edge to turn the box about the vertical. Double-click a square handle to put that face back to the model's extent.

In the Entity info panel, with nothing selected, **Section box** has an on/off tick, {{ui:Fit to selection}}, {{ui:Fit to model}}, six typed distances and the turn in degrees. Each section plane has a tick "on in this scene".

- Cut solids are filled, and what lies outside the box cannot be clicked, snapped to or measured.
- The box is saved in the ModelCraft file, and each scene keeps it (on or off) and the active section plane; click a scene and the cut comes back or goes away. A file made before the box opens unchanged.
- While the box is on it wins over a section plane: the plane is drawn as off and the status line says so. Several section planes at once are not built.
- Images, PDF, the print view and the [line drawing](topic:export-model#the-view-as-a-line-drawing-svg-pdf-dxf) (SVG, PDF, DXF) show the cut. Exported model files (glTF, STL and the rest) always contain the whole model.
- Every change of the box is one undo step.

## Show and hide

In {{ui:Views}}:

- {{ui:Show section planes}} hides the planes' outlines and arrows (the cut stays).
- {{ui:Show section cuts}} turns the cut off and shows the whole model, without deleting the planes.

[Presentation view](topic:styles-shadows#presentation-view) hides the outlines too.

## Things to know

- What is cut away cannot be clicked or snapped to, so you can draw on what the cut shows.
- Section planes, which one is active and the two switches are saved in the ModelCraft file. Each change is one undo step.
- Exports always contain the whole model: a section is a view, not an edit.
- To keep the cut as curves, use [Contours](topic:contours-from-objects).
