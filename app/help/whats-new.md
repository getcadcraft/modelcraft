---
title: What's new in 0.12.1
summary: A patch release to 0.12: a guided tour, menus that stay on screen, a full-screen crosshair, tear-off toolbars, the finished PRO-cad1 layout with a compact ribbon, a faster first paint and new Settings.
section: start
order: 5
keywords: whats new, what's new, 0.12.1, patch, release notes, changelog, changes, version, new features, guided tour, tour, start card, menus, crosshair, tear-off toolbars, pro-cad1, ribbon, compact ribbon, settings, tooltips, units, add-ons, problems panel, pen, stylus
---

This is what changed in ModelCraft 0.12.1, a patch release to 0.12. It switches on a set of interface features that were finished but until now ran only in our test builds. Everything in 0.12 is still there: see What's new in 0.12 (earlier).

## Fixed

- **Add-ons.** ModelCraft told add-ons it offered add-on API 1.4, so add-ons that ask for 1.5 were refused. It now offers 1.5.

## Getting around

- **A guided tour.** "I'm new…" walks you through the app on your first session, from the start card.
- **Menus that stay on screen.** Menus and pop-up panels move back inside the window instead of running off an edge. When the toolbars leave the drawing too little room on a short or zoomed window, the app offers to tighten the layout (one row of tools, a folded ribbon, then icons only). Nothing changes without your Yes.
- **Tear-off toolbars.** In the classic layout, a toolbar's "…" pulls it into its own window.
- **A full-screen crosshair**, with its own switch in Settings.
- **Type anywhere.** In layouts with a docked command line (Duncan, Rhino), start typing with the pointer over the drawing and the letters land in the command line, with the matching commands listed above it.
- **Tooltips in two stages:** the tool's name and shortcut first, one line of description a moment later.
- **Units on import.** A file with no units set asks for its units once, and the answer is kept for that file.

## The finished PRO-cad1 layout

- Smaller typed fields, fonts and close, pin and menu marks in panels; one zoom, one inset and one text size for panels and menus.
- A panel's caret folds only its own section, and what you left open stays open next time.
- The ribbon gets ‹ › scroll buttons when its tools run past the edge, a group's close mark that shows when you point at the group, and shorter labels. With Settings › Toolbar buttons › Icons only, the whole ribbon gets compact.
- Menus, pop-ups and dialogs have drop shadows.
- Pick a layout for this app only or for every app. Toolbar rows (Wrap, 1 row, Automatic) work inside a layout's tool rows.
- The window paints faster at start: the layout's frame is drawn from the first bytes of the page and the app bar stays up while the layout loads.

## Settings

- The sections sit in a new order: Interface first, then Language and units, Input, Other; Input devices is under Input.
- Hardware specs shows the exact report the app would send before you share it.
- The view cube sits at the top or the bottom, the same in every app.
- One list of every "Don't show this again" and "Don't ask again", each with Show again.

## Add-ons and more

- The add-ons on your account load in every app when you are signed in, and an add-on can no longer start twice after a reload.
- An add-on that opens its own screen clears the start card.
- A new version of the Problems panel, one shared pen and stylus handler, About › Report a problem that can add the steps you took, the icon set on every button, and larger icons in the browser tab.

## In the lab build (0.15)

- **Filament numbers stay with the model.** The filament number of each color in {{ui:Check for 3D printing}} is now saved in the model file. See [Check for 3D printing](topic:print-3d).
- **Print settings saved under a name.** On the Print stage, save quality, infill, supports, brim and the rest as a named set and pick it later. See [Print stage](topic:print-stage).
- **Lessons: Show me.** On the running step, a drawn pointer glides to what to press next, or to the face to click. It presses nothing. See [Lessons](topic:getting-started#lessons).
- **Entry stair.** ModelCraft Shapes: an entry stair with a landing, solid or open, with handrails. See [Shapes](topic:shapes#entry-stair).
- **Thicken both ways (Surfaces).** Thicken into a solid takes a second thickness for the other side, or Symmetric to share the thickness half on each side.
- **Move surface control points (Surfaces).** With a surface's control net shown, click a point (Shift adds), then drag its U, V or N arrow or type a distance along U, V, N, X, Y or Z. Trims follow, one Undo step, and the result line says how far the surface moved at most.
- Harness in 3-D: click points on the model to lead a bundle through them and click faces to hold it with clips; move or remove them, with Undo. A turn tighter than the bend radius is opened out where there is room.
- Harness in 3-D: place a splice or an inline device such as a fuse on a bundle with a slider; the wire list shows each wire in pieces, and the parts list counts them.
- Harness in 3-D: a route can be a hose, a ribbon cable or a strip with its own size and smallest bend radius; flat ones lie on the faces they follow, and lengths and cut lengths are listed by kind.

- PartCraft and ModelCraft: Open without restore points opens a design as it is now and leaves its kept versions out. See [Open, save, import and export](topic:files#restore-points-revert-and-repeat).
- PartCraft and ModelCraft: Invert hidden shows what is hidden and hides what is shown, in one step. See [Hide, isolate and unhide](topic:hide-isolate#invert-hidden).
- ModelCraft: baked normal and occlusion maps show in the 3D view, the Fast render and the High quality (path traced) render, and go out with FBX; Bake maps runs in a worker on the working card with progress and Stop. See [Bake maps](topic:uv#bake-maps).
- **Colors in a 3MF.** Each group or component goes into the file as an object of its own, and painted patches keep their colors, for multi-color printing. Before the download you can keep the colors (with a name for each, merged down to fewer if you like) or write one color. See [Get a model ready for 3D printing](topic:print-3d).
- ModelCraft: attach worksheets, pictures and PDFs to a model; they travel inside the file. See [Attach files to a model](topic:files#attach-files-to-a-model).
- **Find a command finds a command by the word another program uses, opens when you type over the view (an option), and keeps up to six pinned commands.** See [Keyboard](topic:keyboard).
- **Map under the model.** A street or aerial map from your own tile address lies on the ground at true size, north up, around your site (in the lab). See [Put a map under the model](topic:map-under-the-model).

## In the 0.14 lab build

- ModelCraft Rotate: an Axis choice (Edge, Two points) turns a body about the point and axis you choose, such as a lid about its hinge edge.
- Harness in 3-D: lead a bundle through points you place and hold it with clips on the parts; clips are counted in the parts list.
- Mesh edit: Lasso select picks faces, edges or points inside a loop you draw, and Take set selects the whole named set an element belongs to.
- Surfaces fillet: Swap sides for a round with two distances.
- Surfaces: Control net shows a surface's control points, saves them as a table and checks for doubled points, kinks and spare knots.
- Render queue: Finish now keeps a running picture as it is and goes on to the next.
- Rendering: glass and gem looks have a Dispersion setting, so light splits into colors.
- ModelCraft: components can stand on the face you place them on, also inside a group, and a component made to stretch can fit the face's size.
- ModelCraft: Set face angle turns a face about one of its edges to an angle or a pitch, and the faces next to it stay flat and joined.
- Every app: Esc stops slow work, the same as the Stop button on the working card.
- My objects: sort your objects into folders, drag one from the list into the ModelCraft view, and keep a folder on this computer to use it offline.
- Import: a heavy file can be reduced as it comes in, to a share or a number of triangles, keeping objects, materials and UVs.
