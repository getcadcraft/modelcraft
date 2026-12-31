---
title: The Beginner style
summary: A few big buttons to start 3D modeling: drop shapes, make holes, move and align, group so the holes cut, and check the result for 3D printing.
section: start
order: 12
keywords: class link, classroom, teacher, students, beginner, beginners, easy, simple, first model, kids, school, shapes, box, cylinder, sphere, cone, roof, hole, holes, cut, subtract, align, align to one shape, centers on a side, mirror across one shape, from the middle, resize from the center, line up, stack, put beside, gap, group, drop to the ground, menu style, ribbon
---

New to 3D? The **Beginner** menu style puts a few big buttons on the first tab, so you can build things from shapes and holes before you learn to draw faces and push them up. Choose it in {{ui:Settings}} ({{key:Mod+,}}) › {{ui:ModelCraft}} › {{ui:Menus, keys and mouse}} › {{ui:Beginner}}. Every other style stays as it was; switch back at any time.

## Build with shapes

1. Click a shape on the {{ui:Make}} tab: {{ui:Box}}, {{ui:Cylinder}}, {{ui:Sphere}}, {{ui:Cone}} or {{ui:Roof}}. Each is 20 mm across.
2. Click where it goes: on the ground, or on a face of another shape (it stands on that face). Then click the opposite corner to set its size, or click the same spot again for the small shape. {{key:Shift}} keeps the sides equal; {{key:Ctrl}} sizes it from the center. {{key:Esc}} stops.

   If the second click is in line with the first, along the red or the green axis, the shape would have no width or no depth. Nothing is placed and a message says so. Click again to one side of that line.
3. For more, open {{ui:Shapes}} in the {{ui:Draw}} group: a shelf of ready shapes, letters and digits, starter models and your own kept shapes (see [Shapes](topic:shapes)).
4. Click a shape to select it, then {{ui:Move}}, {{ui:Rotate}} or {{ui:Scale}} it. Type a size while you move or scale to be exact.

To give a shape its size as you place it, click one corner, then the opposite corner. That second click may be straight up the screen from the first: the shape then reaches the place under the pointer, on the ground or on a sloping face. In line with a side of the shape (along the red or the green axis, or straight up a wall) there would be no width or no depth, so click to one side of that line.

## Make holes

A hole is a shape that cuts into the shapes it is grouped with.

- Drop a {{ui:Box hole}} or a {{ui:Round hole}} (they are gray), or select any shape and click {{ui:Make it a hole}}. {{ui:Make it solid}} turns a hole back into a shape.
- Place the hole where it should cut: through a shape, or partly into it.
- Select the shapes and the holes ({{key:Shift}}+click adds one), then click {{ui:Group}}. The holes are cut out and the result is one part. {{key:Mod+Z}} takes it apart again.

With no hole in the selection, {{ui:Group}} makes an ordinary group.

Several holes can be joined into one with {{ui:Combine meshes}}, and split again with {{ui:Separate}}; they stay holes. See [Meshes](topic:meshes).

## Line things up

Select two or more shapes, then use the align buttons: their arrows list {{ui:Align left}} / {{ui:Align centers (red)}} / {{ui:Align right}}, the same along green (front, middle, back) and blue (bottoms, middles, tops). They line up with the outside of the whole selection. {{ui:Drop to the ground}} sets each selected shape back on the ground.

### Put middles on a side

Hold {{key:Ctrl}} (Cmd on a Mac) while you click an align button and the **middle** of each moving shape goes to that side (or middle), not the shape's own side. So two small cylinders on a plate can stand with their middles on the plate's left edge: choose the plate as the one shape that stays (below), then {{key:Ctrl}}+click {{ui:Align left}}. Without it, sides meet sides as before.

### Line up with one shape that stays

To keep a shape where it is, such as a base plate, and move the others to it, select the shapes and click {{ui:Line up…}}. Under {{ui:Align to}} choose {{ui:One shape}}. The shape you selected last is outlined: it does not move. Click another selected shape to choose that one instead.

- The align buttons now line the other shapes up with the sides or the middle of the outlined shape.
- {{ui:Stack}} puts each of the others on top of it, centered on it or keeping its place seen from above. Each goes on the outlined shape, not on one another, so several centered shapes share one spot.
- {{ui:Beside}} sets them to its left, right, front or back, one after another in the order they stand, with the {{ui:Gap}} you type between them (0 at the start). A number is in the model's unit; you can type a unit too, such as 5 mm.

The choice lasts until you select something else. Each press is one step to undo ({{key:Mod+Z}}). The outer box along the red, green and blue axes is what lines up, so a turned shape lines up by its widest points.

## Mirror across one shape

To mirror shapes about one of them, such as two arms about a body:

1. Select the shapes, the one in the middle included, and click {{ui:Mirror across one shape…}} (on the {{ui:Make}} tab, or beside the Flip tools under {{ui:More tools}}).
2. Click the shape that stays. It is outlined and does not change. Click another selected shape to choose that one instead.
3. Choose {{ui:Red}}, {{ui:Green}} or {{ui:Blue}} under {{ui:Mirror along}}, then {{ui:Flip}} or {{ui:Flipped copy}}.

The other shapes are mirrored across the plane through the middle of the outlined shape's box, in the same way [Flip](topic:rotate-scale#flip) mirrors. {{ui:Flip}} moves them, {{ui:Flipped copy}} leaves them and adds mirrored copies. One {{key:Mod+Z}} takes it back.

## Resize from the middle

A shape from the {{ui:Shapes}} shelf normally stays standing on its base when you change a size. Tick {{ui:From the middle}} under the sizes in the Shapes panel and the **middle** of the shape stays where it is instead: for sizes typed in the panel and for the small square handles on a selected shape. This holds for the height too, so a taller shape grows up and down and can reach below the ground (use {{ui:Drop to the ground}} to set it back). The switch is remembered in this browser until you untick it. It does not change the grips of {{ui:Scale}}, where {{key:Ctrl}} on a grip still scales about the middle.

## Check it for printing

{{ui:Check for 3D printing…}} on the {{ui:Make}} tab checks the model and downloads it for your printer. See [Get a model ready for 3D printing](topic:print-3d) and [Supports, wall thickness, hollowing and repair](topic:print-tools).

## Lessons

Press {{ui:Lessons}} in the app bar for short guided lessons. Each step ticks itself off when your model shows it was done, however you did it.

- **Your first model**: draw a rectangle, pull it into a box, group it and check it for printing.
- **Cut a hole**: draw a circle on a face and push it right through.
- **Get ready to print**: run the check for 3D printing, fix or accept what it finds, and save an STL or 3MF file.

Press {{ui:Start}} on a lesson. Tick {{ui:Mentor mode}} to get a {{ui:Give me a hint}} button that names the tool to use and makes its button pulse for three seconds (a step done by clicking in the view has no button). A finished lesson earns a badge. Your progress stays in this browser.

In the lab build, {{ui:Show me}} on the running step draws a pointer from the panel to what to press next, switching to the Model workspace, ribbon tab or menu that holds it when needed. Once the right tool is on, it points at the face to click, or says what to click. It only points: it presses nothing and leaves your model as it is. Any click or key removes it. When the Lessons panel would cover the spot, the panel moves to the other side. When a floating card lies over the button, Show me says so: close the card and press it again. If your system asks for reduced motion, the pointer appears on the target without gliding.

## A link for a class

A teacher or whoever hosts ModelCraft can hand out one address that opens it in the Beginner style and keeps it there.

:::tip
**Try it**

1. Open {{ui:Settings}} › {{ui:ModelCraft}} › {{ui:Menus, keys and mouse}} and press {{ui:Copy a class link}}.
2. Paste the address into a new window. The Beginner buttons are there, and the status row reads {{ui:Class link: Beginner style}}.
3. Open ModelCraft without the link: your own style is as you left it.
:::

In a window opened by the link:

- The menu style stays {{ui:Beginner}}, the key choice is held with it, and your own keys cannot be edited. The standard screen layout is used, so no other layout covers the buttons.
- No guided tour or offer of help starts by itself. Help topics still open.
- Release notes and news are left out, and so are links to other sites and anything that would open a new browser tab. {{ui:Massing to BimCraft…}} saves its file instead.
- Saving, opening, exporting, the workspaces and add-ons you already have work as usual.

The limits, plainly: the link holds the style for that window only, and it stores nothing in the browser. It is not a lock. Anyone can open ModelCraft without the link, or remove `?class=beginner` from the address, and get the usual app.

## The other tabs

{{ui:View}} has the camera: orbit, pan, zoom, zoom to everything, and the standard views. {{ui:More tools}} has every other ModelCraft tool, small. With this style the **right** mouse button orbits and the **middle** button pans; the wheel zooms.

:::tip
Want ModelCraft to walk you through drawing your own first part instead? Use the [guided first model](topic:getting-started#let-modelcraft-guide-your-first-model).
:::

Related: [Menus, keys and mouse](topic:menus-keys-and-mouse) · [Groups and components](topic:groups-components)

## For whoever hosts a copy: `host.json`

If you host your own copy of ModelCraft (the browser edition), a file named `host.json` beside its `index.html` can make the Beginner style the rule for every window, without handing out a link:

`{ "modelcraft": { "class": "beginner" } }`

The same file can name a **profile**, a settings file that people start with, and list **fixed** options that cannot be changed in that copy. Make the profile in {{ui:Settings}} › {{ui:ModelCraft}} › {{ui:Menus, keys and mouse}} › {{ui:Export settings}}. `INSTALL.md` in the edition has the examples. A fixed option is shown in Settings, disabled, with the line {{ui:Set by the host of this copy}}. What a person had stored before comes back when the file is removed.

This is a setting of the copy, **not a lock**. The desktop Studio does not read it.

## Tools the host has hidden

A `host.json` can also take single tools off the screen: `{ "modelcraft": { "hide": ["draw.circle", "export.stl"] } }`. Their buttons leave the toolbar, ribbon, toolbox and menus in every menu style and layout, and {{ui:Settings}} says {{ui:The host of this copy has hidden n tools}}; click the line for the list. A hidden tool's key and typed name still run it, unless `fixed` also holds `hide:` and the id (`"hide:draw.circle"`): then they are refused with {{ui:Set by the host of this copy}}. A key that does its job without the tool's button (for example one that deletes or hides what is selected) still works.

The file can hold **setups**, one for each page or class: `"setups": { "short": { "hide": ["draw.circle"] } }`. Open the app with `?host=short` in its address to use it. A setup may give `class`, `profile`, `profileWins`, `fixed` and `hide`, and each replaces the file's own value. An address without `?host=`, or with a name the file does not list, uses the file's own values. `INSTALL.md` says how your own server can give each person a different file.
