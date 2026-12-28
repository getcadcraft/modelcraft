---
title: Supports, wall thickness, hollowing and repair
summary: See where a print needs supports and about how much, find walls too thin to print, hollow a part to a wall thickness with drain holes, and repair a mesh with every fix listed.
section: tasks
order: 103
keywords: 3d print, flexi, flexi links, articulated, print in place, links, hinge, support rib, break-off support, tilted print, print on edge, supports, support preview, overhang, tree supports, column supports, wall thickness, thin walls, too thin, nozzle, hollow, hollowing, shell, drain hole, resin, repair, fix mesh, non-manifold, flipped faces, holes, small shells, self-intersection, overlap, join
---

Four tools for getting a model ready for a 3D printer. Open {{ui:Export}} › {{ui:Check for 3D printing (STL or 3MF)…}}; the dialog's **Print tools** line has {{ui:Supports preview}}, {{ui:Wall thickness}}, {{ui:Hollow}} and {{ui:Repair}}. Each opens as a card over the view; {{ui:Close}} (the cross) takes it and its marks away. One card shows at a time.

Each tool works on what prints: the selection, or everything shown when nothing is selected. {{ui:Hollow}} and {{ui:Repair}} need one group, component or mesh selected, because they change it.

## Supports preview

The faces that lean out more than the **overhang angle** from upright are shaded red, and simple supports are drawn from them (orange) down to the bed, or to the part of the model below them.

- **Overhang angle**: 45° is what most printers manage without support. Raise it for a printer that bridges well.
- **Columns**: a straight column every 3 mm under each overhang. The estimate counts them as a 15% support pattern.
- **Tree**: nearby points join one trunk under their middle; no branch leans more than 45°. Trees usually take less material, and touch the bed in fewer places.

The card says how much surface needs support, how many support points there are and about how much material they take. Supports that stand on the model (not the bed) are counted: they leave marks there. With a printer bed chosen in {{ui:Settings}}, the bed is drawn under the model.

:::note
This is a preview, not a slicer: your slicer decides the real supports. On a very large overhang the support points are spread wider so the preview stays quick; the card says so.
:::

## Support rib

A part that leans, such as a flat sign printed standing on its long edge and tipped back 30°, can print without the slicer's supports if one thin wall stands under it. The **support rib** is that wall: it stands on the bed, stops a small **gap** below the part, and touches the part only at a row of small teeth, so it snaps off after printing.

Select one solid and choose {{ui:Solids}} › {{ui:Support rib…}} (or search for support, rib, break-off, tilted or lean). The line in the window gives the rib's length, greatest height, volume and number of teeth, and is worked out again on every change.

- **Direction**: along the longest side of the part seen from above, or along X or Y. For a leaning sign choose the direction across the lean: the wall's top then slopes with the face.
- **Shift**: moves the rib sideways from the middle. **Ribs** and **Spacing** make several, spaced evenly about the shift.
- **Thickness** and **Foot**: the wall is thin so it breaks; the foot is a wider, low strip on the bed so the wall stays up while printing.
- **Gap** and **Teeth**: the wall stops a gap below the part; a tooth every so many millimeters bridges that gap and reaches 0.05 mm into the part. If the rib sticks too hard, enlarge the gap or space the teeth wider or thinner. If it lets go, make the gap smaller or add teeth.
- **Stand on the ground plane**: off, the bed is the lowest point of the solid; on, the ribs reach down to the ground plane.

The rib is refused when the part already stands on the bed along the line, when more than one thing is selected, or when the selection is not a closed solid.

:::note
The figures are starting values: tune them on your printer. The rib is a solid of its own, in a new group beside the part; print it with the part. It does not follow the part if you move or turn the part later: make it again. The part itself is not changed.
:::

## Flexi links

A flat part, such as a snake or a fish drawn in outline and pushed up a few millimeters, can be cut into a chain of links that bends as soon as it is lifted off the bed. Every cut gets a joint that is printed in place: nothing is assembled.

Select one solid and choose {{ui:Solids}} › {{ui:Flexi links…}} (or search for flexi, articulated, links, chain, print in place, hinge or snake). The window says how many links and joints you get and the thinnest wall, and works it out again after every change (a very detailed part has a {{ui:Work out}} button). {{ui:Make links}} changes the part into the links in one step. It stays one object with its name, color, tag and place. If the part is a component, only the copy you selected changes. No setting is changed.

**The joint.** Seen from above, one link ends in a narrow **neck** carrying a round **head**. The next link holds that head in a pocket with a mouth narrower than the head, so the head can turn but cannot pull out. In height, the head sits in the middle of the part, and the next link closes over and under it.

- **Direction**: the chain runs along the longest side, along X or along Y. The part's height is Z, as it lies on the bed. Every cut is straight across.
- **Divide by**: a number of links of equal length (2 to 200), or a least length for each link. The window starts with about one link for every 20 mm, up to 20.
- **Gap**: the open space between two links (0.6 mm to start).
- **Head** and **Neck**: the diameter of the head (5 mm) and the width of the neck (2.4 mm).
- **Clearance**: the space all round the head in its pocket (0.35 mm). Less makes a stiffer joint that may fuse; more makes a looser one.
- **Cover**: the material left over and under the pocket (1.2 mm).
- **Swing**: how far the mouth lets the neck turn to each side (10°). A bigger swing opens the mouth, so the head is held by less. The most is 45°.

Lengths are typed and shown in the model's units.

The cut faces are square, so on a wide part they touch before the joint reaches its swing. A wider gap lets each joint bend further.

A joint needs a part at least head + 2 × clearance + 2.4 mm wide at the cut, and at least 2 × cover + 2 × clearance + 1.6 mm high. With the starting values that is 8.1 mm wide and 4.7 mm high. A cut where the part is narrower, lower, or has a hole or notch where the joint would go is listed in the window and **not made**: the part stays whole there. If no joint can be made, {{ui:Make links}} stays off.

Each cut also has to be at least head + gap + 3 mm (8.6 mm with the starting values) from either end and from the next cut. When one is closer, the window says so: use fewer or longer links, or a smaller head. A part of more than 200,000 triangles is too fine for this tool.

:::note
Print it flat as it lies, without supports. The part of a link over each head is a short bridge. The clearances are starting values: print a short piece with two or three links on your printer first.
:::

The window refuses a selection that is not exactly one closed solid, a solid already in several loose pieces, and a joint that would not hold.

There is no way back from links to the whole part except Undo. Colors painted on single faces are not kept. Not available: cuts that are not straight across, joints that swing up and down, a chain that follows a curve.

## Wall thickness

Each face is measured straight through the solid to the other side. Walls under the **thinnest wall to allow** are red, and walls under one and a half times it are orange: they print, but may come out weak.

The thin areas are listed, thinnest first, with how thin and how large each is. {{ui:Show}} turns the camera to it.

A printer can't make a wall thinner than about two widths of its nozzle: 0.8 mm for the common 0.4 mm nozzle (the start). Resin printers manage less; check your printer's guide.

On a very large model only some faces cast a ray, and the others take their neighbors' thickness; the card says how many were measured.

### Gaps too narrow to print

**Narrowest gap (mm)**, on the same card (lab build, 0.16), finds slots and slits that could close up in printing. It starts at 0.4 mm; type 0 to 10, and 0 turns it off. Each face is measured straight out to the face opposite (within 60° of facing it). The sides of a gap under the limit are **blue**; a wall that is both too thin and at a gap shows red. Each side is listed as "Gap 0.30 mm at (x, y, z)", in millimeters, with {{ui:Show}}.

Not built: a gap is found where the middle of a triangle looks across it, so faces that overlap only near their edges can be missed.

## Hollow

Hollowing keeps the outside as it is and takes out the inside, leaving walls as thick as you ask. Resin prints use less resin and pull less on the build plate; filament prints use less plastic than infill would.

1. Select the group, component or mesh, then open {{ui:Hollow}}.
2. Set the **wall** (2 mm to start) and how wide the **drain holes** are.
3. For a resin print, click {{ui:Place a drain hole}}, then click the model's outside where it goes: low down, near the build plate, so the liquid resin runs out. Place as many as you need; each shows as a blue circle and is listed with {{ui:Remove}}.
4. {{ui:Preview}} says how much the hollowing takes out.
5. {{ui:Hollow it}} makes the change: one step that {{key:Mod+Z}} undoes.

The result is one closed solid that the 3D-print check accepts: ModelCraft checks it first and changes nothing if it would not pass. Where the model is thinner than two walls, it stays solid. The result is a group whose flat sides are single faces, so you can keep modeling it with {{ui:Push/pull}}; a curved part hollowed on the fine grid usually has too many faces for that and becomes a mesh instead, and the status line says which.

:::tip
For most shapes the inside is the outside moved in by exactly the wall. Where corners or thin parts make that impossible, ModelCraft follows the outside at the wall's distance on a fine grid instead; the card then says how close it is (to within a fraction of a millimeter).
:::

## Repair

{{ui:Repair}} looks at the selected part the way a printer's slicer will, fixes what it can fix safely and lists every fix:

| It fixes | What that means |
|---|---|
| Triangles with no area | left out |
| A triangle drawn twice | one copy kept; a face drawn back to back with itself (no thickness) is removed |
| Loose pieces under 0.5 mm | removed |
| Triangles facing the wrong way | turned to match their neighbors |
| Holes, flat or not | closed with a fan of new triangles from the middle of each hole |
| A piece inside out | turned outward (a hollow inside another piece is left as it is: it is meant to face in) |

{{ui:Fix the safe ones}} makes all of them in one step that {{key:Mod+Z}} undoes, and the status line lists each fix. The fixed part becomes a group whose flat sides are single faces. If it still does not close up (something under **Left for you** remains), or it would have too many faces for a group, it becomes a mesh instead: its faces stay triangles, and flat sides still look flat. The status line says which. {{ui:Join overlapping parts}} works the same way.

What can't be fixed safely is listed under **Left for you** and marked in purple in the view, with {{ui:Show}}:

- **Edges where three or more faces meet**: decide which face belongs and erase the others.
- **A piece passing through itself**: move or redraw that part. See [Intersect faces](topic:intersect).
- **Holes too big or too tangled to close**: draw faces across them.
- **Separate pieces that overlap**: slicers merge them anyway. {{ui:Join overlapping parts}} makes them one closed body (it rebuilds the faces where they meet, so it is a separate button, never done for you).

For push/pull groups you can also fix one at a time in {{ui:Entity info}} › {{ui:Show problems}} / {{ui:Fix}}, which keeps the faces you drew. See [Solid tools](topic:solids).

Related: [Get a model ready for 3D printing](topic:print-3d) · [Vase and pot](topic:vase-and-pot) · [Grid bin and baseplate](topic:grid-bin-and-baseplate) · [Tool tray](topic:grid-bin-and-baseplate#tool-tray) · [The Beginner style](topic:beginner) · [Not built yet](topic:not-built-yet#3d-printing)
