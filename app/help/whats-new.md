---
title: What's new in 0.12.1
summary: A patch release to 0.12: a guided tour, menus that stay on screen, a full-screen crosshair, tear-off toolbars, the finished PRO-cad1 layout with a compact ribbon, a faster first paint and new Settings.
section: start
order: 5
keywords: whats new, what's new, 0.12.1, patch, release notes, changelog, changes, version, new features, guided tour, tour, start card, menus, crosshair, tear-off toolbars, pro-cad1, ribbon, compact ribbon, settings, tooltips, units, add-ons, problems panel, pen, stylus
---

This is what changed in ModelCraft 0.12.1, a patch release to 0.12. It switches on a set of interface features that were finished but until now ran only in our test builds. Everything in 0.12 is still there: see What's new in 0.12 (earlier).

## In the lab build (0.16)
- **Gaussian splat captures draw as true splats.** With the {{ui:Point clouds}} add-on on, a `.splat`, `.spz`, `.ksplat` or splat-layout PLY capture is drawn as soft colored ellipses blended back to front, with its own row in the tab: hide, zoom, place, {{ui:Show as points}}, and cut by the section. See [Open a point cloud scan and model over it](topic:point-clouds).
- **Say what kind of report it is, and attach the log and a copy of the file.** {{ui:Report a problem}} (in {{ui:About}}) has three choices above the text, {{ui:A problem}}, {{ui:An idea}} and {{ui:A question}}, and two boxes you tick: {{ui:Attach the activity log}} (with {{ui:See what is sent}}) and {{ui:Attach a copy of the open file}} (your open model file, with its size). They travel in one zip that only our staff see, kept 14 days; nothing is sent until {{ui:Send}}.
- **Interface size: Automatic.** {{ui:Settings}} › {{ui:General}} › {{ui:Interface size}} has a new last entry, {{ui:Automatic}}: the bars, panels, dialogs and the touch toolbar take a size from the width of your display (90 % on a 13 inch laptop, 100 % on a 1920 monitor, 120 % from 2400 points, 130 % from 3200), a line under the list says which, and the size follows when you move the window to another screen. A size you chose before is never changed. Every app follows the choice.
- **IGES and STEP files import with exact surfaces.** {{ui:Import…}} in the Surfaces panel reads an IGES or STEP file with every face on its true surface (planes, cylinders, cones, spheres, tori, B-spline) and its trim, closed bodies as solids, in one Undo step; the status line says what was left out. See [Surfaces](topic:nurbs-surfaces).
- **Quad remesh.** In the Mesh workspace, {{ui:Quad remesh…}} (beside {{ui:Remesh}}) makes the whole mesh again as mostly four-sided faces of even size that follow the shape, close to the number of faces you type, with ticks to follow sharp or selected edges and a guide curve. One undo step.
- **Find nearby.** {{ui:Find nearby…}} (Edit and Select menus) lists the objects within a distance of the selected one, nearest first, by the gap between surfaces (not boxes); touching ones come first. Click a line to see the two closest points, {{ui:Select all}} to select them. See [Select](topic:select#find-nearby).
- **Save a model as a .scad script; .csg files open.** {{ui:Export}} › {{ui:SCAD script, for script-based modelers (.scad)}} writes a module for each group and component, a component placed several times once with a call for each place. Millimeters, Z up. {{ui:Import}} opens `.csg` files beside `.scad`. See [Formats](topic:formats).
- **VRML 1.0 files open too.** {{ui:Import}} reads `.wrl` files that start `#VRML V1.0 ascii`, beside VRML 97 and X3D: the shapes (faces, Cube, Sphere, Cylinder, Cone) come in at the size, place and color the file gives, including a color for each face. Textures, lines, lights and Inline files are not read, and the import report says so.
- **A wood grain pattern for Relief, and the raised pattern as a part of its own.** Modifiers, Relief has {{ui:Wood grain}} (long wavy lines with a knot or two; {{ui:Seed}} gives another board), and {{ui:Pattern as its own part}} with a {{ui:Part color}}: the body stays as it is, and Apply makes the pattern a second mesh in that color.
- **Scatter copies in tufts, and size, turn and tilt that follow a smooth pattern.** {{ui:Scatter copies…}} has {{ui:Copies in a tuft}} with a {{ui:Tuft radius}}, {{ui:Pattern strength}} with a {{ui:Patch size}} so that near copies are alike, and a tick {{ui:Thickness follows the pattern}} for thick and thin patches. See [Move and copy](topic:move-copy#scatter-copies).
- **A straight-line brush edge for Paint colors, and the painted colors in rendered pictures.** {{ui:Paint colors}} has a {{ui:Linear}} edge that fades in a straight line from the middle to the rim, for Paint, Blend, Smooth and Erase. {{ui:Render a picture…}} now shows the painted colors over the material; {{ui:Show}} › {{ui:Off}} renders without them. See [Paint colors](topic:paint-colors).
- **One fillet along a run of edges, a radius at each joint, and radius points round a rim.** ModelCraft: in Surfaces, Fillet several edges: pick the faces of edges that flow into each other and the tick {{ui:One setting along the chain}} makes one round along all of them; {{ui:A radius at each joint}} makes a row for each joint; the radius points work on an edge that goes all the way round (the rim of a cylinder) too. Edges that meet at more than 1 degree are refused, naming the faces.
- **Choose Y up or Z up for the mesh files you save.** {{ui:Export}} has {{ui:Up axis}}: OBJ, STL, PLY, VRML, AMF and Collada follow it; As each format expects keeps every file as it was; the FBX entries stay as they are.
- **A Glowing look for colors: surfaces that light the scene in renders.** {{ui:Render a picture…}} › {{ui:Materials}}: a color set to {{ui:Glowing}} gets a {{ui:Brightness}} (Soft, Bright, Very bright or a number from 10 to 100,000 cd/m²). In high quality it lights the walls, floor and objects near it in its own color, and the light mixer lists {{ui:Glowing surfaces}}; the fast render shows it bright and lights nothing else, and says so.
- **Scans in the rendered picture.** With the Point clouds add-on, {{ui:Render a picture…}} has {{ui:Show scans in the picture}} and {{ui:Dot size (mm)}}: each point of a shown scan is a small colored dot, in the fast render and in high quality, hidden behind your model and shaded by it. Up to 2,000,000 points are drawn.
- **Teeth along the cut when you split for printing.** {{ui:Split for printing}} has a new connector, {{ui:Teeth}}: the two pieces mesh along the whole cut with square fingers or sawtooth teeth. Set the number of teeth (or their width), the depth and which way they run; the clearance is the gap at every flank. See [Teeth along the cut](topic:print-split).
- **Hatch patterns and the place of the model for add-ons.** An add-on can add section hatch patterns of its own, which appear in the hatch lists and in the cut, in pictures and in line drawings; another can read the model's latitude, longitude and time zone and convert points to and from them.
- **The values of a .scad script as fields.** {{ui:Import}} a `.scad` script and it comes in as one component: the numbers, ticks and choices at the top of the script are fields in {{ui:Entity info}}, and changing one runs the script again in one undo step. {{ui:Edit script}} changes the text, files it includes can be picked with it or zipped, and `minkowski()` of convex shapes now works. See [.scad scripts](topic:scad-scripts).
- **A picture at the horizon.** Render, High quality, with the physical sky or a sky picture: {{ui:Horizon picture}} › {{ui:Choose a picture…}} sets hills or a skyline around the model where the sky meets the ground, lit like the sky, with {{ui:Turn}} and {{ui:Height}}; {{ui:Remove}} brings the plain horizon back. See [A picture at the horizon](topic:render#a-picture-at-the-horizon).
- **Arc through three points and Line between two points.** ModelCraft Surfaces: {{ui:Arc through three points}} (with **Whole circle**) and {{ui:Line between two points}} make curves in space from typed or clicked points, and can be the rail of a sweep. See [Arc through three points and Line](topic:nurbs-surfaces#arc-through-three-points-and-line).
- **Drag a shape in with a finger or a pen.** On a touch screen, press and hold a picture on the {{ui:Shapes}} shelf for a quarter of a second, then drag it into the view and lift: the shape lands under the finger like a mouse drop. A quick swipe still scrolls the shelf.
- **Mirror, Array, Array around an axis and Cut as one step.** Select what you drew, right-click, {{ui:Recipe}}: the result is one component kept by its recipe, in one undo step; {{ui:Back to the original}} brings the original back as a plain group. See [In one step](topic:modifiers#in-one-step-mirror-array-array-around-an-axis-and-cut-as-a-recipe).
- **FBX with colors, Z up.** Export has a second FBX entry that writes the file Z up (UpAxis 2) beside the Y up one, for programs that stand models up along Z; the status line ends "Z up.".
- **Save a model as VRML or AMF.** {{ui:Export}} › {{ui:VRML, for viewers and other 3D programs (.wrl)}} or {{ui:AMF, for 3D printing and other 3D programs (.amf)}} write one shape or object for each top-level group or component, in its main color; import the file again and it comes back the same size. See [VRML and AMF](topic:formats#vrml-wrl-and-amf-amf).
- **Print stage: a brim by itself, and 3MF first.** Tick **Add a brim by itself when a part may lift** and parts that may lift are saved with a 5 mm brim without pressing **Use a brim**; **Save as 3MF** is now the first save link. See [Print stage](topic:print-stage).
- **Ribbon cables and strips open out over an edge.** Harness in 3-D add-on: a band that folds over an edge goes round an arc of its smallest bend radius, clear of the part, and the panel says how much the length changed; where there is no room the fold stays sharp and is reported. See Hoses, ribbon cables and strips.
- **ModelCraft: an opened IFC file tagged by class, by layer, or not at all.** The report has **Tags**: By class, By layer or None; change it afterwards with one Undo step, and the choice is kept. Entity info shows the layer. See [File formats](topic:formats#ifc-ifc).
- **Advanced print settings.** PartCraft, ModelCraft and BimCraft: open **Advanced** in the Print stage to type layer height, first layer, outer wall, infill and travel speed, retraction length and speed, lift on travel, line width, infill angle and temperatures. An empty box follows the material and quality, and the figures go into the G-code and the 3MF. See [Advanced settings](topic:print-stage#advanced-settings).
- **Rebuild a surface by spans or control points, kept only within your tolerance.** ModelCraft: **Rebuild surface** takes its size as control points or as spans, can find the fewest control points within a tolerance, and when you type a tolerance it keeps the new surface only if it stays that close, else it says how far it got and changes nothing. See [Rebuild a surface](topic:nurbs-surfaces#rebuild-a-surface).
- **ModelCraft picture frame: one or two keyhole hangers.** {{ui:Hangers}} takes the place of the hanging-slot tick. See [Picture frame](topic:picture-frame#the-choices).

- **ModelCraft: a turning point you type.** Entity info shows a group or component's pivot and position, moves or turns it by typed numbers, and Rotate takes a typed `[x,y,z]` center. See [Rotate and scale](topic:rotate-scale#a-turning-point-you-type).
- **ModelCraft grid bins: finger scoops, a sloped label holder and editable label plates.** Scoops on any side of a compartment with one radius, a sloped holder outside a wall, and a plate's text can be changed afterwards. See [Grid bin and baseplate](topic:grid-bin-and-baseplate#finger-scoops).
- ModelCraft add-ons can add kinds of components that you place and then change by their inputs. See [Write an add-on](topic:addon-api#component-kinds).
- **ModelCraft grid bins: pull ridge.** A rib on the outside of any wall to draw a bin out of a shelf by, with a height for each wall. See [Grid bin and baseplate](topic:grid-bin-and-baseplate#a-pull-ridge).
- **Assistant suggestions you have not decided are kept** in this browser and offered again when you open the file: **Bring back** or **Discard**. A file never saved keeps none. See [Let it only suggest](topic:use-with-ai-assistants).
- **Save the list of recent files.** {{ui:Save list}} under {{ui:Recent files}} on the start screen downloads a spreadsheet file with each file's name, folder, size, dates and your description. See [Get started](topic:getting-started).
- **ModelCraft Shapes: choose which tabs show.** {{ui:Choose tabs}} hides the groups you do not need; the search still finds everything. See [Shapes](topic:shapes#choose-which-tabs-show).
- **ModelCraft: Head form.** A smooth head without a face, for helmets, masks and display heads, on the Shapes shelf under {{ui:Basic solids}}. See [Shapes](topic:shapes#head-form).
- **ModelCraft: Trapezohedron.** The many-sided die shape with kite faces, 3 to 24 sides, on the Shapes shelf under {{ui:Basic solids}}. See [Shapes](topic:shapes#trapezohedron).
- **ModelCraft: choose what draws the live view.** {{ui:Drawn with}} picks WebGPU or WebGL 2, and the pick is kept on this computer. See [What draws the view](topic:live-view#what-draws-the-view).
- **ModelCraft: Fur and hair.** Grow strands on a mesh, comb them, paint bald patches, render them one by one, and turn them into cards. See [Fur and hair](topic:fur-and-hair).
- **ModelCraft opens IFC.** {{ui:Open}}, {{ui:Import}} or drop an `.ifc` or `.ifczip` file: a group for each level, elements tagged by class, with their properties to read. See [File formats](topic:formats#ifc-ifc).
- **ModelCraft Sheets: vector PDF and layered DXF.** Save chosen sheets or the whole set as one PDF, or a sheet as DXF with a layer for each kind of line. See [Sheets](topic:sheets#print-or-save).
- **ModelCraft Sheets: section marks, dimension chains, detail callouts.** Also notes with leaders on the views of a sheet. See [Sheets](topic:sheets).
- **ModelCraft: Sheets.** Pages with a title block and views of the model to scale, in line or shaded styles, that follow the model; print them or save a page as SVG. See [Sheets](topic:sheets).
- **ModelCraft: point clouds with snapping.** With the Point clouds add-on, open a LAS, LAZ, E57, PLY or XYZ scan, draw and measure on its points, and keep the scan linked to the model, or choose to keep it inside the model file. See [Open a point cloud scan](topic:point-clouds).
- **Save .3dm.** ModelCraft: {{ui:Export}}, then {{ui:Rhino (.3dm)}}, writes the model's faces as meshes with paint colors and tags as layers; exact curves and surfaces are saved from the Surfaces workspace. See [Export a model](topic:export-model#save-a-3dm-file).
- **An assistant or script can work the window itself: list and press buttons, run commands, type answers and take a picture of the window.** It is off until you tick **Press buttons and take pictures of the window** under Assistants in Settings. See [Use ModelCraft with an assistant](topic:use-with-ai-assistants).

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

- ModelCraft: vector line drawings with section fills, layered DXF. The view saves as SVG, PDF at scale or DXF, with a pen for each kind of line. See [The view as a line drawing](topic:export-model#the-view-as-a-line-drawing-svg-pdf-dxf).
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
