---
title: ModelCraft settings
summary: Pick the key style you know, make a trackpad orbit and pan without the camera buttons, and turn snapping and solid collisions on or off.
section: reference
order: 5
keywords: light graphics, drawn with, slow view, decimal comma, typing numbers, semicolon, settings, preferences, controls, key style, keymap, shortcuts, blender, trackpad, touchpad, scroll, orbit, pinch, snap, snapping, collide, collision, overlap, intersect, pass through, search settings, find a setting, sound, tone, chime, beep, notification, job finished, lighting, lights, light sources, fill light, back light, main light, surrounding light, brighten shadow side
---

Open {{ui:Settings}} with the gear in the app bar or {{key:Mod+,}}. The first tab, {{ui:ModelCraft}}, holds the settings that belong to this app; {{ui:General}} holds the ones every CadCraft app shares (theme, toolbar, panels). ModelCraft's settings exist only in the app: you change them here, and this browser remembers them.

## Controls: which keys and mouse buttons

Two key styles. Switch them here, with {{ui:Keys: Push-pull}} / {{ui:Keys: Modeler}} at the bottom right of the view, or at the end of the toolbar's {{ui:More}} menu:

- **Push-pull style** (the start; the letters of push-pull modelers such as SketchUp): a letter picks a tool — {{key:L}} line, {{key:R}} rectangle, {{key:P}} push/pull, {{key:M}} move, {{key:Q}} rotate, {{key:S}} scale, {{key:G}} make component. See [Keys and mouse actions](topic:keyboard).
- **Modeler style** (the keys of mesh modelers such as Blender): select first, then act on the selection straight away. {{key:G}} moves it, {{key:R}} rotates it and {{key:S}} scales it from where the pointer is — no first click. While it moves, {{key:X}}, {{key:Y}} or {{key:Z}} locks the red, green or blue axis, a typed number sets the distance (or degrees, or factor), and a click or {{key:Enter}} puts it down; {{key:Esc}} or a right-click puts it back. Then you are back in {{ui:Select}}.

The key style is the same choice as the menu style: the Modeler key style is the {{ui:Modeler}} menu style, and picking one picks the other. See [Menus, keys and mouse](topic:menus-keys-and-mouse). The full Modeler list is in [Keys and mouse actions](topic:keyboard#modeler-keys). The tooltips on the toolbar and the start card follow the style you pick.

With the {{ui:Modeler}} style, {{ui:Views on the number row}} (off at the start; shown only with that style) puts front, right, top, perspective and zoom to the selection on {{key:1}}, {{key:3}}, {{key:7}}, {{key:5}} and the period key above the letters, for a keyboard without a number pad. See [Keys and mouse actions](topic:keyboard#modeler-keys). In the lab.

## Scrolling: mouse wheel or trackpad

- **Work it out** (the start): ModelCraft watches the scrolling. Sideways or fine-grained scrolling, as a trackpad sends, orbits; whole wheel notches zoom.
- **Mouse wheel**: scrolling always zooms toward the pointer.
- **Trackpad**: swipe with two fingers to orbit, hold {{key:Shift}} and swipe to pan, pinch to zoom. You never need the {{ui:Orbit}}, {{ui:Pan}} or {{ui:Zoom}} buttons.

A pinch zooms in every choice. If "Work it out" guesses wrong for your mouse or trackpad, pick the one you have.

:::tip
In the Modeler style you can also orbit by holding {{key:Alt}} and dragging, and pan with {{key:Alt+Shift}} and a drag — handy on a laptop without a middle button.
:::

## Snapping

**Snap to points, edges and axes** (on at the start) pulls the pointer to endpoints, midpoints, edges, guides and the red, green and blue axes — see [Inference](topic:inference). Turn it off when you want to place something freely near other geometry without it jumping. Faces, the ground and the axis locks still work with snapping off.

The {{ui:Snap}} button at the bottom right of the view does the same for this session's work (it is saved too). In the Modeler style, {{key:Shift+Tab}} switches it.

**Catch on sides and centers** (in the lab; on at the start): while you move something with {{ui:Move}}, its sides and center line up with those of objects near it. It changes one key: while it is on, {{key:Alt}} pressed during a move lets go of the catch and no longer turns the move into a copy. Press {{key:Ctrl}} for that. See [Move and copy](topic:move-copy#sides-and-centers-catch-while-you-drag).

## Solids stop where they touch

**Stop solids where they touch** (on at the start) keeps a wall from being dragged through another wall. With {{ui:Move}} (and {{key:G}}, and paste-then-move with {{key:Mod+D}}) the selection slides up to the other solid and stops touching it; with {{ui:Push/pull}} a face stops where it meets another solid. Resting on something and sliding along it are fine — only passing into the inside is stopped. Things that already overlap when you start can still be pulled apart.

To push something through on purpose, click {{ui:Collide}} at the bottom right (or clear the setting), make the move, and click it again.

:::note
Collisions are checked for moves and push/pull. {{ui:Rotate}} and {{ui:Scale}} do not check them yet, and loose geometry that touches still joins up, as it always has: keep separate things in [groups](topic:groups-components) so they stay separate.
:::

## Typing numbers: a decimal comma

**Read a decimal comma: 2,5 is two and a half** (on at the start). When ModelCraft runs in a language that writes decimals with a comma, a single number typed with one comma in a box that takes a size, an angle or a factor is read as a decimal, and several values in one box are separated by a semicolon. Formulas keep the comma between the arguments of a function, files and scripts keep the period, and shown values do not change. See [A decimal comma](topic:value-box#a-decimal-comma).

## Arrays made with Move and Rotate

{{ui:Arrays made with Rotate and Move stay live}} is off at the start: typing `3x` or `/3` after a copy makes separate copies. Turn it on and, when you copied one group or component, the typed count makes an [Array modifier](topic:modifiers#on-a-group-or-a-component) on it instead, so you can change the count, spacing or angle later in {{ui:Entity info}}. The copies are then not separate things until you {{ui:Bake modifiers}}.

## 3D printer bed

The size of your printer's bed: {{ui:Not set}} (the start), 180 × 180 × 180, 220 × 220 × 250, 256 × 256 × 256 or 300 × 300 × 400 mm, or {{ui:Enter your own}}. With {{ui:Enter your own}}, give the width, depth and height of your printer's build volume in millimeters, each from 10 to 5000. [Check for 3D printing](topic:print-3d) then says when a model is larger than the bed; with {{ui:Not set}}, the size is not checked.

## Light sources {#light-sources}

{{ui:Settings}} › {{ui:ModelCraft}} › {{ui:3D look}} › {{ui:Light sources}} (lab build) sets the four lights of the modeling view one by one:

- {{ui:Main}}: the sun light of the view.
- {{ui:Fill}}: a weaker light that lifts the side the main light leaves dark. Off at the start.
- {{ui:Back}}: a light from behind the model that picks out its outline. Off at the start.
- {{ui:Surrounding}}: the soft light that comes from all around.

Each has a tick to switch it off and a {{ui:Strength}} from 0 to 3. {{ui:Main}}, {{ui:Fill}} and {{ui:Back}} also have {{ui:Direction around}} (positive to the right; 0° is your side with {{ui:My view}}, the front of the model with {{ui:The model}}), {{ui:Direction up}} and {{ui:Fixed to}}: {{ui:My view}} (the light travels with you) or {{ui:The model}} (a lit face stays lit). The main light starts fixed to the model.

{{ui:Balanced}} switches all four on: main 1.1, fill 0.5 from the other side and lower, back 0.4 from behind and above, surrounding 1.0. {{ui:Defaults}} puts the picture back exactly as it was.

While {{ui:Sun shadows}} are on, the date, time and place decide where the main light comes from, so its direction is greyed; its strength and the other lights still apply. The {{ui:Realistic}} style has its own sun and sky, so these lights do not apply there. They do not apply in the safe view either. This browser remembers them; they are not saved in the model. Pictures made by Render do not change.

## Drawn with

Under {{ui:3D graphics}}. {{ui:Drawn with}} says how the 3D view is drawn: {{ui:For this computer}} (the step ModelCraft settled on here), the graphics card, {{ui:Light graphics}}, safe graphics, or the processor with no graphics card. {{ui:Light graphics}} is for speed on a modest graphics chip: the view starts again with no smoothed edges, shadows or sharp high-density drawing, and {{ui:Realistic}} draws with plain surfaces. Safe graphics is for a view that will not draw right. See [When the 3D view does not start](topic:3d-view-will-not-start#when-the-3d-view-does-not-start).

## STEP files

{{ui:Write STEP files in millimeters}} is off at the start: a STEP file is then in the unit the model is set to. Turn it on to keep millimeters in every STEP file. See [The unit of a STEP file](topic:export-model#the-unit-of-a-step-file).

## Orbit and pan

**Orbit about what is under the cursor** (on at the start): orbit turns around the part of the model under the pointer, and pan keeps that point under the pointer; over empty space both use the center of the view. Turn it off to always orbit around the center of the view. **Orbit speed** and **Pan speed** go from 0.25× to 3× (1× is the start) and apply to the mouse, the trackpad, touch and the arrow keys. See [Orbit, pan and zoom](topic:orbit-pan-zoom).

**Turning the view** (in the lab only) chooses how a drag turns: **Upright** (the start), **Free** or **Around the vertical only**. See [Choose how the view turns](topic:orbit-pan-zoom#choose-how-the-view-turns).

## Cursor

The crosshair and pick box in the 3D view: **Small**, **Medium** (the start), **Large** or **Full screen** (the lines run edge to edge, to check what lines up). A bigger pick box also picks from a little farther away. With the {{ui:Select}} tool you see the lines and the box; while a tool picks an object, the box alone; while it takes points, the lines alone. The orbit, pan and zoom tools, a camera drag and the sculpt brush show the ordinary pointer.

**Offset crosshair for fingers** (off at the start): on a touch screen, one finger moves a crosshair set off from it, so the finger does not cover the point. Press **Click** (hold it to drag) or tap with a second finger to pick. A long press or **Enter** finishes what the tool is doing. You can choose the side and the distance.

## Corner indicator

What shows in the corner of the 3D view: **View cube** (the start; top right — click a face, edge or corner to look from there, drag it to orbit, drag its compass ring to turn the model), **Axis icon** (a small X, Y, Z marker at the bottom left that turns with the view: X red, Y green, Z blue) or **None**. See [The view cube](topic:view-cube).

## Sound when a long job ends

Under {{ui:Global}}, {{ui:Play a short tone when a long job ends}} (off at the start; one choice for every app in this browser) plays two rising notes when a job that showed the working card (such as the 3D print check, contours from objects or an add-on's job) finishes, and one low note when it was stopped or failed. {{ui:After at least (seconds)}} (20 at the start, 5 to 600) keeps shorter jobs silent, and {{ui:Try it}} plays the finished tone. Renders (a picture or a frame sequence) play it too, once for the whole job. A browser may keep a tab you have not clicked in silent.

## Search the settings

Type in the **Search settings** box at the top of {{ui:Settings}} (or press {{key:Ctrl+F}} while Settings is open) to find a setting without knowing which tab or section it is in. The search looks at the setting's name, its help text and the name of the section it sits in, on both tabs. Each word you type narrows the list; a section whose own name matches shows everything in it. While you search, the list of sections steps aside and every match is shown one after the other, with folded parts that hold a match opened. If nothing matches, Settings says "No settings match". Press {{key:Esc}} to clear the box (press it again to close Settings), or pick a tab to go back to the normal view.
