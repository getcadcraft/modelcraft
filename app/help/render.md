---
title: Render a picture of the model
summary: Make a picture that looks like daylight: sky, sun from your model's place and date, soft shadows, glass and metal looks, then save it as a PNG.
section: tasks
order: 112
keywords: render, field of view, fov, lens, ready camera, aerial, outside, inside, sunset, dusk, day, light by name, dispersion, abbe number, gem, diamond, crystal, preset, presets, scene preset, interior, exterior, section view, night, one click, rendering, path tracing, path traced, ray tracing, global illumination, reflections, refraction, high quality, photo, photoreal, realistic, picture, image, png, still, sky, sun, daylight, shadows, soft shadows, ambient occlusion, glass, metal, glossy, materials, exposure, brightness, overcast, dusk, studio, presentation, fog, haze, mist, smoke, cloud, volume, light shafts, god rays, caustics, adaptive sampling, noise, clouds, cloudy sky, blue sky, cloud seed
---

{{ui:Render a picture…}} makes a picture of the view that looks like daylight rather than a drawing: a sky, the sun where your model's place and date put it, soft shadows, light from the whole sky that darkens corners and gaps, and colors that can look like glass, metal or gloss paint. The model is not changed.

## Render the view

1. Set up the view the way you want the picture: orbit, zoom, pick a [scene](topic:scenes), hide what should not show. The picture uses the view's own camera.
2. Click {{ui:Export}} in the {{ui:File}} group, then {{ui:Render a picture…}}.
3. Pick a {{ui:Scene}} if the one pressed is not what you want (see [Scene presets](topic:render#scene-presets-a-good-picture-in-one-click)), choose the {{ui:Size}}, then click {{ui:Render}}.

   The picture fills in as it renders and gets smoother with each pass. {{ui:Stop}} (or {{key:Esc}}) ends it early and keeps the picture so far.

4. Click {{ui:Save}} to download it (a PNG unless {{ui:Save as}} says otherwise).

:::tip
Start with {{ui:Draft}} at {{ui:The view's size}} to check the camera and the look, then render {{ui:Good}} or {{ui:Best}} at a bigger size for the final picture.
:::

## Scene presets: a good picture in one click

The top of the dialog has four {{ui:Scene}} buttons. Each sets the sky, the brightness, the ground, the edge lines, the quality and the sun in one click, so there is nothing to learn before the first picture. Click one, then {{ui:Render}}.

| Scene | What it sets | Use it for |
|---|---|---|
| {{ui:Exterior}} | Clear sky, the model's own sun, ground on | The building from outside |
| {{ui:Interior}} | Overcast sky (even light, no hard sun patches), half a stop brighter | A view from inside a room |
| {{ui:Section view}} | White studio, no ground, edge lines in the fast render | A model cut by a section |
| {{ui:Night}} | The sun down (midnight in midwinter for the site's half of the world), one stop brighter | Lamps lighting the model. With no lamps the picture is dark |

- {{ui:Pick for this view}} chooses for you: {{ui:Section view}} when a section cut is on, {{ui:Interior}} when the camera is inside the model, otherwise {{ui:Exterior}}. The first time you open the dialog it starts this way by itself.
- Every setting stays below and can be changed. Once you change one the scene sets, no button is pressed and the line under the buttons says the settings are your own. Click the scene again to put its values back.
- A scene does not touch the engine, the mode, the size, the materials, the camera or the lamps.

:::note
The scenes give the same values in ModelCraft and BimCraft. How the finished picture looks depends on your model and your graphics card.
:::

## Field of view, ready cameras and lights by name

Under the Scene buttons the dialog has three more groups:

- {{ui:Light}}: {{ui:Day}}, {{ui:Overcast}}, {{ui:Sunset}}, {{ui:Dusk}} and {{ui:Night}} set the sky, the sun's height and direction, and the brightness together, over the scene you chose. Every setting stays below and can be changed; once you change one, no light is pressed. {{ui:Night}} also switches the model's lamps on and says how many; with no lamps it says so and the picture is dark. Switching lamps on changes the model, so they stay on after you close the dialog; Undo switches them off again, and the other four lights leave lamps as they are. The sun's height comes from the model's place and date; with no place it is a plain guess.
- {{ui:Field of view (degrees, across)}}: type the angle the camera sees across the picture, 15 to 100 degrees, and the {{ui:Lens (mm)}} beside it follows (a 35 mm film equivalent); type the lens and the angle follows. Below 15 or above 100 the number is kept to the nearest allowed angle and a hint says so. It sets the view's own camera, so it works in the fast render and the path tracer, and the 3D view changes as you type.
- {{ui:Keep the size}} (ticked to start, remembered with the dialog): as the angle or lens changes, the camera moves closer or farther along its line to the point it looks at, so the model there keeps its size on screen and only the perspective changes. In ModelCraft one {{ui:Undo}} puts the camera and the angle back together. If the camera would have to be closer or farther than the view allows, the angle stays where it was and the status line says why. With the tick off the camera stays put and the model changes size. In a parallel view the tick is greyed; it still keeps the scale as set. The ready cameras and saved scenes keep their own place and angle.
- {{ui:Ready cameras}}: {{ui:Outside, front}}, {{ui:Outside, back}}, {{ui:Outside, left}}, {{ui:Outside, right}}, {{ui:Aerial}} and {{ui:Inside}} put the view where that camera stands and save it as a [scene](topic:scenes) of the same name, listed with your other scenes. Each press saves one more (a second {{ui:Aerial}} is saved as "Aerial 2"), and Undo removes it. The outside cameras stand at eye height (1.6 m), look level so walls stay upright, and step back until the whole model is in view. {{ui:Aerial}} looks down 30° from the front-right corner with the whole model in view. {{ui:Inside}} stands in the middle of the model at eye height, 75° across. The outside cameras and {{ui:Inside}} also turn {{ui:Two-point perspective (vertical lines stay vertical)}} on, and {{ui:Aerial}} turns it off.

"Front" is the side seen looking along +Y (the model's −Y side, which faces south when north is +Y); a turned north set in the file is not read. Left and right are as you see them standing in front. A very long or L-shaped building is fitted by its box, so an inner corner can still hide something. The field of view stays as you typed it for the outside views.

## Settings

| Setting | What it does |
|---|---|
| {{ui:Size}} | The view's size, twice the view's size, Full HD, 4K or a square. Fixed sizes keep the view's camera and show more or less at the sides |
| {{ui:Mode}} | {{ui:Fast}}, or {{ui:High quality (path traced)}} (below) with its {{ui:Time limit}} |
| {{ui:Quality}} | How many passes (or, in high quality, samples) are averaged: {{ui:Draft}} 16, {{ui:Good}} 64, {{ui:Best}} 256. More passes give smoother shadows and edges and take longer |
| {{ui:Sky}} | {{ui:Clear sky}}, {{ui:Overcast}} (soft light, faint shadows), {{ui:Dusk}} (low, warm light) or {{ui:White studio}} (a plain white background) |
| {{ui:Sun}} | The sun comes from the date, time and place in {{ui:Style}} › sun. Tick {{ui:Use another date and time for this picture}} to try another time without changing the model's style |
| {{ui:Warmth (K)}} | The color temperature of the sun and sky light, 2500 to 10000. 6500 leaves it as it is; lower is warmer, higher is cooler. Lamps keep their own color. The view's sun takes the same color |
| {{ui:Shadow softness}} | 0 to 100: the size of the sun. 50 is the usual sun, 0 gives hard edges, 100 very soft ones. A sky picture alone is blurred above 50 instead. With sun shadows on, the view's shadow edges follow |
| {{ui:Brightness}} | Lighter or darker, in steps (stops) |
| {{ui:Ground under the model}} | A ground that takes the shadows and fades into the horizon. Turn it off for a model that floats |
| {{ui:Show scans in the picture}} | With a scan shown: its points as colored dots (see [Scans in the picture](topic:render#scans-in-the-picture)) |
| {{ui:Draw edges}} | Draws the model's edges thinly over the picture, for a drawn look |

When the sun is below the horizon at the chosen time it is night: the sky goes dark and the model's [lamps](topic:lights) light it. The dialog says so.

The settings are saved in the `.modelcraft` file, so the next picture of the same model starts where you left off.

## Scans in the picture

With the Point clouds add-on and a scan shown, {{ui:Scans}} appears in the dialog. {{ui:Show scans in the picture}} draws each point of the scan as a small dot in its own color, in the fast render and in high quality, and hides the dots behind your model. The dots are matte and are lit by the sun, sky and lamps like the model: they give off no light of their own, so a scan taken in a dark room looks as bright as the scene makes it, not as it was scanned. Colors are reduced to 64 shades a channel (the nearest is within 4 of 255); a scan without colors is gray.

{{ui:Dot size (mm)}} empty is Automatic: dots are about 2.6 times the scan's own point spacing, which closes the gaps between points. Type a size in millimeters for larger dots that fill gaps and blur detail, or smaller ones that show the points. Up to 2,000,000 points are drawn: a larger scan is thinned evenly and the dialog says "Drawing 2,000,000 of 6,400,000 points" (for example), so the picture still reads as the room. Drawing takes memory and time: a big scan makes the high-quality picture slower to start.

The scan is drawn where it sits (as the add-on's Place the scan has put it), clipped by the section cut or box as on screen; a hidden scan is not drawn. The dots face the camera of the picture, so a video made from the Render dialog draws no scan, and a queued picture keeps its dots when you reload the page. Turn {{ui:Show scans in the picture}} off and the picture is the model alone, exactly as before.

## Make colors look like glass or metal

Under {{ui:Materials}}, every color on screen has a look: {{ui:Matte}}, {{ui:Satin}}, {{ui:Glossy}}, {{ui:Metal}}, {{ui:Polished metal}}, {{ui:Glass}}, {{ui:Frosted glass}} or {{ui:Glowing}}. {{ui:Glowing}} makes the color shine as a light of its own: choose it and a {{ui:Brightness}} control appears, with the steps {{ui:Soft}} (300), {{ui:Bright}} (1,500) and {{ui:Very bright}} (10,000) or a number of your own from 10 to 100,000, in candela per square meter (cd/m²). In the high-quality render a glowing color lights the walls, floor and things near it in its own color, darker with distance and with soft shadows behind objects; twice the number lights them about twice as much. With light mixing on, the mixer lists it as {{ui:Glowing surfaces}}, so you can turn it down alone. In the fast render a glowing color is drawn bright but lights nothing else, and a line under it says so. {{ui:Unpainted faces}} are the faces with no color of their own.

To make windows glass, [paint](topic:paint) the window panes one color, then set that color to {{ui:Glass}}. Glass lets the sky and what is behind it show through, tinted by its color, and reflects the sky.

:::note
In the {{ui:Fast}} mode, glass and metal reflect the sky, not the rest of the model, and light does not bend through glass. The {{ui:High quality (path traced)}} mode below does both.
:::

### Dispersion: colors in glass and gems

Under a {{ui:Glass}} or {{ui:Frosted glass}} color, {{ui:Dispersion}} makes the glass split light into colors, so a gem sparkles or a glass edge shows a faint rainbow. Choose {{ui:None}} (the default: the picture is the same as before and takes the same time), {{ui:Glass}} (Abbe number 59), {{ui:Crystal}} (36), {{ui:Diamond}} (55, and the material also gets the index 2.42) or {{ui:Own number}} (an Abbe number from 10 to 100; a lower number gives stronger color). The Abbe number is the usual measure of how much a glass spreads colors. The values are from published optical data: window glass n 1.52, V 59; lead crystal n 1.55, V 36; diamond n 2.417, V 55. For a ready gem, pick {{ui:Diamond}} in the material library.

- A dispersive color is treated as a solid, so the shape should be closed (a stone, a bottle, a block of glass). A flat pane shows no color.
- Dispersion shows only in {{ui:High quality (path traced)}} on the graphics card. The picture is grainier at the same number of passes: use a higher {{ui:Quality}} or let it run longer. The default is not raised for you.
- {{ui:Caustics}} do not split colors yet: the light patches they trace stay white.
- The setting is kept with the other material settings of the picture. Exporting to glTF writes it as the dispersion extension.

## High quality

Choose {{ui:Mode}} › {{ui:High quality (path traced)}} for a picture that follows light the way a camera sees it:

- light bounces between surfaces, so a room lit through a window, or by a lamp, is lit all round and colors bleed onto their neighbors;
- glass is real glass: light bends through it and it reflects the model;
- metal and polished surfaces reflect the rest of the model;
- light panels light as panels, with soft shadows.

It is much slower than {{ui:Fast}}: each pass traces every pixel's light again. The picture starts grainy and clears as samples add up, so start small ({{ui:The view's size}}, {{ui:Draft}}) and choose a {{ui:Time limit}}: when it runs out, the picture so far is kept. {{ui:Stop}} keeps it too. The first pass waits while the browser prepares the path tracer.

Where the browser has WebGPU, the path tracer is CadCraft's own and runs on the graphics card; the line under the picture says {{ui:Path traced on the graphics card (WebGPU)}}. After {{ui:Stop}} or the time limit, {{ui:Resume}} carries on with the same picture until it has all its samples; changing a setting or pressing {{ui:Render}} again starts afresh. Without WebGPU the picture is path traced with WebGL instead (the line says so) and {{ui:Resume}} is not offered.

:::linux
Firefox and most Chrome setups on Linux have no WebGPU yet, so high quality uses WebGL there.
:::

In this mode edges are not drawn, library textures show their color and roughness but not their bumps (a [material made with nodes](topic:shading#in-high-quality-pictures) shows its normal and bumps), and a section cut is made on the model before the picture starts.

{{ui:Denoise (clears the grain left after the samples)}} is on by default: when the picture is done, or stopped, the grain that is left is cleared by a neural network made for this (Intel Open Image Denoise's published network, run on your own computer: on the graphics card, else on the processor). A picture with few samples comes out clean; {{ui:Show}} › {{ui:The picture before denoising}} shows it as rendered. {{ui:Denoise on}}, beside it, says which part of the computer does that: {{ui:Automatic}} (the graphics card when it can be used, else the processor), {{ui:Graphics card}} or {{ui:Processor}}. The processor gives the same picture and leaves the graphics card to other programs, but takes longer, minutes for a large picture; {{ui:Stop}} ends it and keeps the grain. With {{ui:Graphics card}} chosen and none that can be used, the picture keeps its grain and the line under it says so. The choice also applies to the render queue and to a re-mixed picture. Pictures traced without WebGPU are not denoised.

## Render in the view

The {{ui:Render}} workspace runs the path tracer in the view itself: orbit, edit the model or change a light and it starts again at once. {{ui:Region}}: drag a rectangle and only it renders; {{ui:Whole view}} goes back. {{ui:Focus}}: click what should be sharp, and depth of field focuses there. {{ui:Detail}} sets how many of the view's pixels it renders (fewer is faster). {{ui:Pause}} stops and goes on. It needs WebGPU: without it the workspace says so, and {{ui:Export}} › {{ui:Render a picture…}} still works.

## Skies and light profiles on the graphics card

With WebGPU, high quality has two more skies:

- {{ui:Physical sky}} works the daylight out from the sun's height: a deep blue overhead, a pale band at the horizon, and a sun that turns warmer and dimmer as it gets low. {{ui:Haze}} goes from a very clear day (2) to a hazy one (10).
- {{ui:Sky picture (HDRI)}} lights the model with a panorama picture of a real place. {{ui:Choose a picture…}} takes an equirectangular `.hdr` or `.exr` file; {{ui:Turn}} turns it round the model and {{ui:Picture brightness}} makes it brighter or darker. The picture carries its own sun, so the model's sun is not added. It is kept only while the page is open: after reopening, choose it again.

Each lamp in the {{ui:Lamps}} list can take a maker's light profile: {{ui:IES profile…}} reads an IES (LM-63) file and the lamp then throws its light the way that fitting does (a narrow downlight, a wall washer). Every lamp with that name uses it, and the lamp keeps its own brightness. Click the profile's name to stop using it.

Windows of clear glass help the sky's light find its way into a room, so indoor pictures under a sky clear sooner.

The {{ui:Fast}} mode and the WebGL path tracer show the {{ui:Physical sky}} and {{ui:Sky picture (HDRI)}} as a clear sky and ignore light profiles.

## Clouds and the blue overhead

With the {{ui:Physical sky}}, four controls sit under {{ui:Haze}}:

- {{ui:Clouds}} sets how much of the sky fair-weather clouds cover. At 0 % the sky is clear. More cover dims the direct sun, so shadows get softer and then faint.
- {{ui:Cloud size}} goes from many small clouds to a few large ones.
- {{ui:Seed}} is a number that picks the clouds: the same number draws the same ones, another number draws others.
- {{ui:Blue overhead}} makes the blue high in the sky deeper. The sky near the horizon stays as it was.

The clouds are part of the sky: they light the scene and show in glass and shiny surfaces, but they cast no cloud-shaped shadows on the ground. With {{ui:Clouds}} above 0, the sky's {{ui:Turn}} slider also shows and turns them round the model. They are drawn by the high-quality render on the graphics card only; the fast render, the WebGL engine and the view do not show them, and there are no other cloud kinds and no moving clouds.

## A picture at the horizon

With {{ui:Physical sky}} or {{ui:Sky picture (HDRI)}}, {{ui:Horizon picture}} sets a picture of hills or a skyline around the model, where the sky meets the ground. Press {{ui:Choose a picture…}} and take a PNG, JPEG or WebP file (not SVG, up to 64 MB). A wide, low picture works best, for example 6000 × 500 pixels, with the sky part left transparent so the real sky shows through; a picture with no transparent part fades out over its top degree. It wraps once around the model: {{ui:Turn}} says where its left edge starts, and {{ui:Height}} (2° to 45°) how high above the horizon its top row reaches. {{ui:Remove}} brings the plain horizon back.

The picture is lit like the sky: its brightness follows the sky's, so a dusk sky gives a darker band than noon, and it shows in reflections. The sun is a separate light, so the picture never hides it, and a low sun behind the picture still lights the model: the picture does not cast shadows. Only the high-quality render on the graphics card and the render in the view draw it; the {{ui:Fast}} mode and the WebGL path tracer do not show it. It goes with the physical sky and sky pictures only. The picture is kept while the page is open, not saved: after a reload the name is shown and you choose the file again. The band is stored as fine as the sky is, so it looks soft in a close view; it is a backdrop, not a sharp picture.

## The camera

{{ui:Camera}} sets the picture up like a photograph:

- {{ui:Exposure}}: keep the {{ui:Brightness slider}}, or choose {{ui:Camera settings}} and set the {{ui:Aperture (f-stop)}}, {{ui:Shutter speed}} and {{ui:ISO}} as on a camera; the EV next to them is the usual exposure value. f/16 at 1/100 s and ISO 100 matches a sunny day; a darker scene wants a wider aperture, a slower shutter or a higher ISO. This works in every mode.
- {{ui:Depth of field}} blurs what is nearer or farther than the {{ui:Focus distance (m)}} as a lens of that f-stop would (leave it empty to focus on what is in the middle of the view); {{ui:Aperture shape}} gives out-of-focus highlights a round or bladed shape.
- {{ui:Two-point perspective (vertical lines stay vertical)}} levels the camera and shifts the picture, as an architectural tilt-shift lens does, so walls do not lean when you look up or down at a building.
- {{ui:White balance}} sets which light color shows as white: lower (for example 3000 K) for warm lamp light, higher for shade and overcast days.
- {{ui:Projection}}: {{ui:360° panorama}} makes a 2:1 picture of everything round the camera for panorama viewers; {{ui:360° stereo panorama}} stacks a left-eye and a right-eye panorama for headsets; {{ui:Cube map (6 faces)}} makes six square views in a 3 × 2 grid. The width comes from {{ui:Size}}.

Projection, depth of field, two-point perspective and white balance need the path tracer on the graphics card (WebGPU), so they show only in {{ui:High quality}}.

## Finish the picture

{{ui:Picture}} grades the high-quality picture like a photograph, and every control changes the finished picture at once, without rendering again:

- {{ui:Look (view transform)}}: {{ui:ACES filmic}} (the picture as before), {{ui:AgX}} (softer, keeps color in very bright light), {{ui:Filmic}} (a gentle film curve) or {{ui:Standard}} (plain, bright light clips to white).
- {{ui:Contrast}} and {{ui:Highlight compression}} (brings back detail in very bright parts).
- {{ui:Bloom}} (a soft glow round bright light), {{ui:Glare}} with its {{ui:Glare streaks}} (star rays from the brightest points) and {{ui:Vignette}} (darker corners).
- {{ui:Color table (.cube)…}} applies a color grade from a `.cube` file, with its {{ui:Color table strength}}; like a sky picture it is kept only while the page is open.

## Save the picture

{{ui:Save as}} next to {{ui:Save}} chooses the file: {{ui:PNG}}, {{ui:JPEG}} or {{ui:WebP}} for sharing (JPEG and WebP only where the browser can write them), and after a high-quality render on the graphics card also:

- {{ui:PNG, 16 bits}}: the graded picture with finer steps between shades, for printing or further editing.
- {{ui:EXR, every layer (32-bit float)}}: the picture as rendered (linear light, no grade) with every render element and light group as its own layer, for compositing programs.
- {{ui:Render file (.ccrender, to grade again later)}}: everything the dialog needs to mix and grade the picture again. {{ui:Open a render file…}} brings it back, with its mix and its grade, without rendering.

## Keep a picture and compare, copy, and a background picture

{{ui:Keep this picture}} holds the finished picture while you change the settings and render again. After the next render {{ui:Compare}} shows the kept picture on the left and the new one on the right with a sliding divider: drag it, or use the arrow keys, to see what changed. Pictures of different sizes are compared at the new picture's shape, and the dialog says so. {{ui:Copy picture}} puts the shown picture on the clipboard (the browser may ask first).

{{ui:Background picture}}, in the dialog under {{ui:Ground under the model}}, puts a photo or drawing behind the model. Choose a PNG, JPEG or WebP; it is cropped to the shape of the rendered picture, never stretched. The render's sky and ground are replaced by it, the model is drawn over it, and the shadow the model throws on the ground is kept: {{ui:Ground shadow strength}} sets how dark it falls on your picture. It works with Fast and with High quality. The picture is used by this dialog only and is not saved in the file; choose {{ui:Remove}} to go back to the sky. Glass keeps what it shows of the rendered sky, and if you switch {{ui:Ground under the model}} off there is no shadow to keep.

## Mix the lights after the render

Turn on {{ui:Light mixing (change each light's color and brightness after the render)}} before you press {{ui:Render}}. When the picture is done (or stopped), {{ui:Mix the picture}} lists its lights in groups: the sky, the sun, and the lamps by name (every lamp with the same name is one group). Switch a group off, give it a color, or make it brighter or darker, and the picture changes at once, without rendering again. {{ui:Save mix}} keeps the mix under a name to choose again later; {{ui:As rendered}} goes back to the picture as it was made. {{ui:Save}} saves the mixed picture.

{{ui:Render elements (albedo, normals, depth, diffuse, specular, transmission, emission, IDs)}} keeps the picture's parts as well. {{ui:Show}} switches the view to one of them: the surface colors (albedo), the normals, the depth, the diffuse, specular and transmitted light (each direct and indirect), what glows and the sky, and a color per object or per material for making masks.

Both keep extra layers on the graphics card. At large sizes a graphics card may not have room; the dialog says so and a smaller size works.

## The render queue

After a high-quality setup, {{ui:Add this picture to the queue}} under {{ui:Render queue}} keeps the picture as it is set now; the video dialog's {{ui:Add this animation to the queue}} does the same for a whole animation, path traced frame by frame. {{ui:Start the queue}} renders them one after another on this computer, and {{ui:Save}} beside each finished one downloads it. Closing the page keeps the queue: open the same model and it goes on where it stopped. While a picture renders, the list shows the passes made and, after the second pass, about how long is left. {{ui:Finish now}} beside a running picture keeps it as it is: it ends after the pass in work (with a long pass that can take a moment), the picture so far is cleaned up and saved the same way as a full one, it reads {{ui:Done, 3 of 10 passes}} (grainier than a full render), and the queue goes on to the next job. For an animation, {{ui:Finish now}} ends after the frame in work and closes the video with the frames made so far. {{ui:Stop the queue}} is different: it pauses and nothing is kept as done. The queue needs WebGPU.

A connected assistant can start a picture here without waiting for it: the job appears in this list (shown with High quality), and the assistant can ask how far it is, fetch the picture or stop it (a stopped job reads **Stopped**).

## Fog, smoke, noise and caustics

These live in {{ui:Fog, smoke and noise}} and work in {{ui:High quality}} on the graphics card; the other engines leave them out.

- {{ui:Fog and haze}} fills the air up to a height with a mist that the sun, the sky and lamps light. {{ui:How far you can see, in meters}} sets how thick it is (about 100 m is a light haze, 20 m a thick fog), {{ui:Fog height above the ground, in meters}} is where it ends, and {{ui:Light shafts}} is how much the mist glows toward the light. Sunlight leaves the fog at its top, so where sun comes through a window or between buildings you see it as shafts of light.
- {{ui:Smoke or cloud}} adds one volume of smoke or cloud lit like the fog. {{ui:Kind}} is a {{ui:Cloud}}, a {{ui:Smoke column}} or {{ui:From a volume file (.ccvol)}}, CadCraft's own grid format. {{ui:Detail}} and {{ui:Variation}} change a made cloud or column, {{ui:Size of its longest side, in meters (0 = the size of the model)}}, {{ui:Move X (m)}}, {{ui:Move Y (m)}}, {{ui:Move Z (m)}} and {{ui:Turn}} place it (it starts in the middle of the model), {{ui:Thickness}} makes it denser, {{ui:Forward glow}} makes it brighter toward the light, and {{ui:Color}} tints it. A volume file is kept only while the page is open, like a sky picture.
- {{ui:Stop early where the picture is clean (adaptive sampling)}} gives no more samples to pixels that have settled, so the rest of the picture finishes sooner. {{ui:Noise to accept}} is how much grain is left when a pixel stops. The line under the picture says how many samples a pixel got on average.
- {{ui:Caustics (light bent by glass or bounced by mirrors)}} traces light from the lamps and the sun, so the bright patch under a glass ball or a mirror's light on a wall comes out clean instead of grainy. It is off while fog, smoke, {{ui:Mix the lights after the render}} or render elements are on, and it is made for pictures, not for 360° pictures, animations or the Render workspace.

## Pictures from the command line, with no window (in the lab)

For pictures made by a script or on a server, the CadCraft command line renders a model file with no screen and no graphics card. This is in the lab and not yet part of the published command line package. The command line needs Node.js 20 or newer.

1. Save the model in ModelCraft with the view and the {{ui:Render}} settings you want, or export it as glTF or OBJ.
2. Run the command in the folder that holds the file:

```
cadcraft render house.modelcraft -o house.png --width 1280 --height 720 --samples 64
```

3. Watch the sample count it prints, then open the picture it names when it ends.

- It reads `.modelcraft`, `.gltf`, `.glb` and `.obj` files (up to 200 MB) and writes `.png` or `.exr`.
- `--width` and `--height` set the size, from 16 to 8192 pixels: 1280 × 720 if you leave both out, and with only one the other follows at 16:9.
- A `.bin`, `.mtl` or picture file that a glTF or OBJ names is looked for in the model's own folder, not in folders under it: put them beside the model.
- `--scene "Front"` renders a saved [scene](topic:scenes). Without it, the picture is of the view saved in the file; a file with no saved view (glTF, OBJ) is framed to show the whole model.
- `--samples` sets how many samples each pixel gets (the file's {{ui:Quality}} if you leave it out). `--seconds 10` stops after about ten seconds with what it has: a whole picture, with more grain. Every pixel always gets at least one sample. The limit covers the tracing only: smoothing the noise comes after it and can take as long again or longer on a busy computer, so add `--no-denoise` when the total time matters.
- `--no-denoise` keeps the grain. `--denoise-on auto|processor|card` takes the same words as {{ui:Denoise on}}: the command line always works on the processor, so `auto` and `processor` do the same, and `card` leaves the grain and says why.
- `--threads` sets how many processor threads it uses (all of them by default).
- The sky, exposure, ground, sun and other {{ui:Render}} settings are the ones saved in the model.

It traces the light the same way as {{ui:High quality}} does, on the processor, so it is slower than a graphics card. A sky picture or volume file chosen in the window is not kept in the model, so it is not used. Sharp light patterns through glass (caustics) are not traced here. Pictures that are not PNG or JPEG show as plain faces, and glTF files with Draco compression are refused.

### The animation as numbered pictures

`--frames` takes a folder in place of `-o` and writes the model's [animation](topic:animation) as `frame-0001.png`, `frame-0002.png` and so on. Frame 1 is the start of the animation, and both ends are pictures: two seconds at 12 frames a second are 25 frames.

```
cadcraft render house.modelcraft --frames out --fps 12 --width 640 --height 360 --samples 16
```

- The camera follows the camera keys on the timeline, with its lens; groups and components with keys are where the timeline puts them; animated lamps change too. Shape keys and skinned meshes do not move.
- A model with no keys but two or more [scenes](topic:scenes) is filmed along them, as {{ui:From scenes}} does. With neither, the command says there is no animation and writes nothing.
- `--fps` is the frame rate (the one saved with the animation, else 24). `--from` and `--to` are times in seconds, and `--every 6` takes every sixth frame. The numbers stay those of the whole animation, so parts made in separate runs fit together.
- Frames already in the folder are kept and counted, so a stopped run goes on where it left off. `--overwrite` writes them again: use it after changing the model or a setting, or old and new pictures are mixed.
- `--seconds` is a time limit for each frame. `--format exr` writes EXR. A line is printed for each frame, and after the first an estimate of the time left.
- The `-o` options for size, samples, threads and smoothing work the same. While only the camera moves the model is prepared once; a frame in which something else moved is prepared again.

## How long it takes

The picture is made on your own computer, by its graphics card; nothing is uploaded. How long it takes depends on that card. Time grows with the passes and the pixels: {{ui:Best}} has 16 times the passes of {{ui:Draft}}, and a 4K picture has about four times the pixels of Full HD. A computer without a graphics card still renders, more slowly.

:::note
If the dialog says the browser can't render pictures, the browser has no WebGL 2. Update it, or turn on hardware acceleration in its settings.
:::
