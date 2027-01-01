---
title: Light a model with lamps
summary: Put lamps, spotlights and light panels in a model so rendered pictures can show rooms at night or lit interiors, with soft shadows.
section: tasks
order: 113
keywords: beam, beams, haze, stage, cone, light, lights, lamp, lamps, lighting, bulb, ceiling light, spotlight, downlight, light panel, area light, lumens, brightness, color temperature, warm, night, interior, render
---

Lamps light [rendered pictures](topic:render). The model in the 3D view is not lit by them, and each lamp shows there as a small mark in its own color. To see where a spotlight points and how wide it spreads while you work, turn on [the beams](topic:lights#see-the-beams).

## Add a lamp

1. In the {{ui:Lights}} section on the right, click {{ui:Lamp}}, {{ui:Spotlight}} or {{ui:Light panel}}.
2. Click where it goes. Snapping works as when drawing.
   - On a ceiling or wall a **lamp** hangs 25 cm off the face, on the side you are looking from; a **light panel** lies on the face and shines away from it.
   - A **spotlight** takes two clicks: where it is, then what it points at.

The new lamp is selected in {{ui:Lights}}, ready to change.

## Change a lamp

Click a lamp's name in {{ui:Lights}}, or its mark in the view with {{ui:Select}} (the {{ui:Lights}} section opens if it is folded). Then:

| Setting | What it does |
|---|---|
| {{ui:Brightness (lumens)}} | How much light it gives. A household bulb is about 800 lumens; a bright ceiling panel 3000 |
| {{ui:Lux at the distance below}} | The same brightness as the light that lands on a surface facing the lamp, at the distance in the next box (1 m to start). Type lux and the lumens follow; type lumens and the lux follow |
| {{ui:Distance for the lux (on the lamp's axis)}} | How far from the lamp, along the way it points, the lux is given |
| {{ui:Color}} | {{ui:Warm}} (a home bulb), {{ui:Neutral}} or {{ui:Daylight}}, or any color |
| {{ui:Beam (degrees)}} | A spotlight's cone, edge to edge |
| {{ui:Bulb size}}, {{ui:Width}}, {{ui:Depth}} | Bigger bulbs and panels give softer shadows |
| {{ui:Red (x)}}, {{ui:Green (y)}}, {{ui:Height}} | Where it is |

How the two brightness boxes relate (the formula is shown under them for the lamp you picked):

- **Lamp:** lumens = 4π × lux × distance². A 800 lumen lamp gives about 64 lux at 1 m; 200 lux at 2 m needs about 10 050 lumens.
- **Spotlight:** lumens = solid angle × lux × distance², where the solid angle of the cone is 2π × (1 − cos(half the beam angle)). A narrow beam gives more lux for the same lumens.
- **Light panel:** an approximation, lumens = π × lux × distance². It holds when you are a few times the panel's size away; closer, the real lux is lower.

Under the lamps, a line gives the **sun and sky** on level ground in lux for the sun in {{ui:Style}} (a clear-sky estimate). It falls as the sun is lowered and reads zero when the sun is down.

The tick beside a lamp's name switches it on or off. {{ui:Delete the light}} removes it. Each change is one step: {{key:Ctrl+Z}} undoes it. Lamps are saved in the `.modelcraft` file.

## See the beams

Tick {{ui:Show beams}} in {{ui:Lights}} and each spotlight that is on shows in the 3D view as a soft cone of haze in the lamp's color. It starts at the lamp, runs along where the lamp points, opens as wide as {{ui:Beam (degrees)}} and stops at the first thing it meets, or after 10 m in open space. Floors and objects stay visible through it.

- {{ui:Haze}} (0 to 100) sets how strong the beams look. At 0 they are gone. A brighter lamp shows a stronger beam.
- The beam follows the lamp as you move it, turn it, change its color or width, switch it off or solo it, and while an [animation](topic:animate) plays.
- {{ui:Show beams}} and {{ui:Haze}} are saved in the file, and each is one undo step. A [scene](topic:scenes) saved with beams on keeps its own setting and brings it back when you pick it.
- A picture saved from the view includes the beams. [Rendered pictures](topic:render) do not use them: they have real fog lit by the lamps.
- Clicks go through the beams, so they never get in the way of selecting.

Only spotlights show a beam; lamps and light panels do not.

## Pictures at night

In {{ui:Render a picture…}}, tick {{ui:Use another date and time for this picture}} and pick an evening hour. With the sun down the sky goes dark and only the lamps light the model. Raise {{ui:Brightness}} in the dialog if the picture is too dark, or add lamps.

:::tip
For a room seen from inside, put the camera inside the room (orbit and zoom in, or a [scene](topic:scenes)), add a lamp on the ceiling and render at night. In the {{ui:Fast}} mode corners away from a lamp stay darker than in a photo; the [high-quality mode](topic:render#high-quality) lets the light bounce off the walls.
:::
