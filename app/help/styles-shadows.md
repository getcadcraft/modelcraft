---
title: Styles and sun shadows
summary: Show the model shaded, as hidden lines, as a wireframe or see-through, and study the shadows it casts at any date, time and place.
section: tasks
order: 110
keywords: grid from below, ground from underneath, underside, fade grid, presentation view, clean view, hide guides, hide axes, style, shaded, hidden line, wireframe, x-ray, edges, shadows, sun, sun study, solar, date, time, latitude, longitude, time zone, north
---

The {{ui:Style}} panel on the right changes how the model is drawn. Nothing in it changes the model itself, and it is not part of undo. Each [scene](topic:scenes) remembers its own style, and the file remembers the style you had when you saved.

## Faces

Choose one in the {{ui:Faces}} list:

| Style | Looks like |
|---|---|
| {{ui:Shaded}} | Solid faces, lit softly. Faces seen from behind are blue-gray. Imported colors show. |
| {{ui:Hidden line}} | Faces in the background color with edges in ink: a clean line drawing with hidden lines removed. White on {{ui:Paper}}, dark on {{ui:Model}}. |
| {{ui:Wireframe}} | Edges only. Faces are not drawn, but they still count when you click and snap: you cannot pick through them. |
| {{ui:X-ray}} | See-through faces, to see what is behind or inside. As in wireframe, clicks and snaps still stop at the nearest face. |

{{ui:Show edges}} turns the edges on or off in every style except {{ui:Wireframe}}. With it off, {{ui:Hidden line}} shows almost nothing, since its faces match the background. Soft edges, such as the sides of a pulled circle, are never drawn.

## Turn on sun shadows

1. Tick {{ui:Sun shadows}}. The sun settings below it become active, and the model casts shadows on itself and on the ground.
2. Set the place:
   - {{ui:Latitude}}: north is positive, south negative (New York is about 40.7, Sydney about -33.9).
   - {{ui:Longitude}}: east is positive, west negative (New York is about -74.0).
   - {{ui:UTC offset}}: the site's offset from UTC in hours, such as `-5` for New York in winter. ModelCraft does not apply daylight saving time; use `-4` for New York in summer.
3. Set the {{ui:Date}} (month and day) and drag the {{ui:Time}} slider. The time moves in 15-minute steps and shows next to the slider, such as "3:00 pm".

A line under the settings says where the sun is, such as "Sun 52° up, 250° from north. North is the green axis." At night it says "The sun is down at this time."

In the render window, {{ui:Warmth (K)}} colors this sun and {{ui:Shadow softness}} softens the edges of its shadows, in the view too (see [Render](topic:render)).

A new model starts with the sun on June 21 at 3:00 pm, at latitude 40, longitude -105, UTC offset -7.

The other lights of the view can be set one by one: see [Light sources](topic:settings#light-sources).

## The grid and ground from below

Looking up at a model from underneath, the floor grid and the ground can be quietened: {{ui:Settings}} › {{ui:ModelCraft}} › {{ui:Grid and ground from below}}, a slider from 0 to 100 % (100 % at the start, which changes nothing). It is in the lab build of ModelCraft. From below, the shadows on the ground fade by the setting (gone at 0 %) and the grid lines thin, down to a third of their strength at 0 %, so the lines alone remain. The model, section fills and scenes are not changed, nothing changes while you look from above, and through the edge-on angle the change is eased over a few degrees. In a perspective view your eye also has to be below the grid. This browser remembers the setting; it is not saved in the model.

## Point the model north

ModelCraft's north is always the **green axis**. To study a real site, turn the model so its north side faces along green: select everything ({{key:Mod+A}}), press {{key:Q}}, click a center on the ground, and turn it by the site's angle from north (see [Rotate and scale](topic:rotate-scale)).

## A sun study

1. Set up the place and the date.
2. Add a scene ({{ui:Add scene}} in {{ui:Scenes}}).
3. Move the time slider, then add another scene. Repeat for each hour you want.
4. Click {{ui:Play}} to step through them. See [Save views as scenes](topic:scenes).

## Things to know

- Shadows can look jagged on a very large model, since one shadow map covers the whole model.
- Shadows are not drawn in {{ui:Wireframe}}.
- The sun position follows the NOAA solar calculation and is accurate to a fraction of a degree, which is plenty for massing studies. Atmospheric refraction is ignored, so very low sun angles near sunrise and sunset can be off slightly.

## Presentation view

{{ui:Views}} › {{ui:Presentation view}} (or {{key:Shift+P}}) shows only the model: the axes, guide lines and guide points, section planes' outlines (the cut stays), lamps' marks, the box of an open group, the snapping marks and tips, and the selection highlight all go. Use it to look at the model clearly, or before a screenshot. Tools still work, and still snap; you just do not see the marks. Press {{key:Shift+P}} again to bring them back. Dimensions stay, as they are part of the drawing. While you are editing inside a group, the rest of the model no longer fades: it shows as it is, textures included.

## Preview

{{ui:Views}} › {{ui:Preview}} (or {{key:Shift+W}}) hides everything round the model: the title bar, the toolbar, the panels on both sides, the timeline and the status row. The view fills the window. The floor grid, the axes and the view cube stay, and you can orbit, pan, zoom, pick and draw as usual.

A tool you start from its key brings only its own options, floating at the top right: its line of help and the {{ui:Measurements}} box (the box's caption may read {{ui:Distance}} or {{ui:Length}}). {{ui:Paint}} also floats the colors and materials, and {{ui:Lights}} the lamps; with these two the line and box sit at the bottom left.

Press {{key:Shift+W}} again, or {{key:Esc}} when no tool is running, and everything comes back as it was. On a touch screen or a narrow window an {{ui:Exit preview}} button sits in the top left corner. Preview is not saved: the app always opens with its panels.

Preview and {{ui:Presentation view}} are different things, and you can have both on. Preview hides the controls around the view. Presentation view hides the marks inside it, such as guides and the selection highlight. In the Mesh workspace {{key:Shift+W}} works the same; its own panel does not float.

## Red and cyan 3D view

In the lab only: {{ui:Views}} › {{ui:Red and cyan 3D}} shows the model in depth for someone wearing paper glasses with a **red lens over the left eye and a cyan lens over the right**. Orbit, pan and zoom as usual: the model stands out of the screen while you move. Without glasses you see red and cyan fringes along the edges.

Two sliders and a choice appear under the item while it is on:

- {{ui:Eye distance}}: how far apart the two eyes are, as a share of the usual (100% is one thirtieth of the depth). Turn it up for more depth, to 0% for a flat picture with no fringes.
- {{ui:Depth}}: the distance at which an object has no fringe at all, as a share of the distance to the point you orbit. Things nearer than that come out of the screen; things farther go behind it. Move it until the part you are showing sits on the screen.
- {{ui:Colors}}: {{ui:Gray}} draws each eye in gray, which keeps the picture clean through the glasses. {{ui:Color}} keeps a little of the model's colors.

Good to know:

- It needs the **perspective** view ({{ui:Views}} › {{ui:Perspective}}). Switching to a parallel view turns it off and says so; it cannot be turned on while the view is parallel.
- It works with {{ui:Faces}} styles shaded, hidden line, wireframe and X-ray, and with shadows. The model is drawn twice per picture, so a very large model draws more slowly with it on; with it off nothing changes.
- It is how you look at the model now: kept for this session, not saved in the file, and not stored in scenes. Clicking, snapping and the marks on the drawing work on the middle view, so they land where the pointer is.
- {{ui:Image of the view (.png)}} saves what is shown, fringes included. Turn the view off and the picture is the plain one again.
- Not included: side-by-side or headset stereo, other glasses colors, and the four-view window (its other views are drawn flat).
