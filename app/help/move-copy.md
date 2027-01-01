---
title: Move, copy and make arrays
summary: Move things by clicking or by an exact distance, copy them with a modifier key, and make a row of evenly spaced copies.
section: tasks
order: 50
keywords: move, align, catch, snap to sides, line up, centers, copy, duplicate, array, row, spacing, divide, offset, stretch, columns, repeat, multiple copy, scatter, random, seed, sunflower, spiral, distribute, position, coordinates, place by numbers, turning point
---

{{ui:Move}} ({{key:M}}) moves whatever is selected from one point to another. Holding a modifier key makes it a copy, and after a copy you can type how many more you want.

## Move something

1. Select what you want to move (see [Select things](topic:select)). If nothing is selected, Move takes the thing you click on.
2. Press {{key:M}}.
3. Click a point to move from. Pick something meaningful, such as a corner: that point will land exactly where you click next.
4. Move the pointer. The selection follows. It snaps to points, edges and the red, green and blue directions like a line does.
5. Click where the point goes, or type a distance and press {{key:Enter}}.

   The status bar's tip returns to "Click a point to move from…" for the next move.

A typed distance goes in the direction you are pointing. You can also type an exact offset, `<2m,0,0>` (2 m along red), or an exact destination for the point you picked, `[0,0,0]` (the origin). See [Type exact sizes](topic:value-box).

To move along one axis only, press an arrow key after the first click: {{key:Right}} locks to red, {{key:Left}} to green, {{key:Up}} to blue. Press the same arrow again to unlock.

To place a group or component by numbers, select it and type a {{ui:Position}} in {{ui:Entity info}}: it moves so that its [turning point](topic:rotate-scale#a-turning-point-you-type) lands there.

## Lift to the height of another object

After the first click of {{ui:Move}}, press {{key:Up}} to keep the move on the blue axis, then lift. When the bottom, middle or top of what you lift comes level with the bottom, middle or top of another object near it, the move catches there. A thin outline is drawn round both boxes at that height, and the status line says which pair caught, such as "Bottom at the top of Table." When several are close, the nearest wins.

In the lab only for now. Tick {{ui:Views}} › {{ui:Height pane}} to see the caught height as a see-through pane: a level rectangle over both boxes that reaches a little past them, with a line where its height cuts the objects under it. It shows only while a catch holds, so it goes when you lift on past the level, hold {{key:Shift}}, press {{key:Esc}} or finish the move. It is off at first and stays as you set it on this computer. Pictures, renders, presentation view and drawing sheets never show it. In a model with very many faces the pane is drawn without the cut lines.

- Hold {{key:Shift}} to lift freely, with no catches. ({{key:Ctrl}} means copy while moving.)
- A typed distance is used exactly as typed.
- A corner or midpoint you point at still sets the height, as before.
- Other groups and components of the open group count, and each connected piece of loose geometry. Objects more than three widths of what you lift away sideways do not.
- The catches use each object's box in the axes of the open group, so a turned table catches at its box. With the model's axes tipped, or snapping switched off, there are no catches.
- A single placed component that stands on faces follows the face under the pointer instead.
- The catches are not offered for the {{ui:Rotate}} or {{ui:Scale}} tools. Sideways, sides and centers catch as described below.

It is one undo step, like any move.

## Sides and centers catch while you drag

In the lab only for now. While you move something, its left side, right side or center catches the left side, right side or center of another object when they come within a few pixels, and the same front to back and, when the move goes up or down, bottom to top. A thin line is drawn through both where they line up. Click there (or let go of the mouse, if you are dragging) and the two are exactly equal.

- Hold {{key:Alt}} to let go of the catch.
- A corner, a midpoint or an edge you point at wins over the catch, and a typed distance is used as typed.
- The nearest match on each direction wins. Up to 200 objects near by are looked at.
- The catch uses each object's box in the axes of the open group. With snapping switched off there is none.
- {{ui:Catch on sides and centers}} in the settings turns it off. While it is on, {{key:Alt}} pressed during a move lets go of the catch instead of switching to copying.

## Moving part of a shape stretches it

Geometry that is not grouped is connected. If you select one face or a few edges and move them, the faces attached to them stretch to follow. Move the top face of a box to the side and the box leans; move one edge of the roof and the roof changes pitch. Faces that can no longer stay flat fold into triangles.

To move a whole object without stretching it, select all of it first (triple-click it), or better, make it a group or component (see [Groups and components](topic:groups-components)).

## Copy something

1. Select what you want to copy.
2. Press {{key:M}}.
3. Hold {{key:Ctrl}} (or {{key:Alt}}) and click the point to move from. On a Mac, {{key:Mod}} or {{key:Alt}} does the same. The tip says "Ctrl moves instead", which means you are copying.

   You can also press and release {{key:Ctrl}} after the first click to switch between moving and copying ({{key:Alt}} does this too while {{ui:Catch on sides and centers}} is off).

4. Click where the copy goes, or type a distance and press {{key:Enter}}.

   The original stays where it was, and the copy is selected.

## Copy, cut, paste and duplicate

- {{key:Mod+C}} copies the selection, {{key:Mod+X}} cuts it (copies, then erases), {{ui:Copy}} and {{ui:Paste}} are also buttons in the toolbar's {{ui:Edit}} group, and {{ui:More}} beside them has cut, paste in place and duplicate.
- {{key:Mod+V}} pastes: the copy itself follows the pointer, see-through with its edges drawn, snapping to the model like any tool, and a click puts it down where you see it, with its lowest corner at the point. {{key:Esc}} cancels. A copy of more than 20,000 triangles shows its edges only, and one of more than 60,000 edges a dashed box around it; the tip at the bottom of the window says which. This preview is in the lab.
- {{key:Mod+Shift+V}} pastes in place, exactly where the copy came from — useful for moving something into a group you have opened.
- {{key:Mod+D}} ({{key:Shift+D}} in the Modeler style) duplicates: a copy is made and moves with the pointer at once; click to put it down, type a distance, or press {{key:Esc}} to drop it. Right after, type `3x` for more copies in a row.

A pasted group becomes a new group. A pasted component is another placement of the same component, so editing one still changes them all. Copies also paste into another ModelCraft tab in this browser (they come in as new definitions there, with their pictures and tag colors). When a copy is too large to hand to other tabs, or its pictures are, the status bar says so; this tab still pastes all of it. Pasted into another model, an object with modifiers previews as its plain mesh, without them. You cannot turn the copy before the click: put it down, then rotate it (see [Rotate and scale](topic:rotate-scale)).

## A row of copies

Right after a copy, while {{ui:Move}} is still the tool:

- Type `3x` (or `*3`) and press {{key:Enter}} for three copies in a row, each at the same spacing as the first copy. You get three new copies besides the original.
- Type `/3` and press {{key:Enter}} to divide instead: three copies spread evenly from the original to where you put the first copy, the last one at that spot. Use this to fill a span: place one copy at the far end, then divide.

You can type a different number right after: `5x` replaces the `3x` row. The tip reminds you: "Copied. Type 3x for more copies in a row, or /3 to divide the distance."

To keep a row editable, turn on {{ui:Arrays made with Rotate and Move stay live}} in {{ui:Settings}} › ModelCraft (off at the start). Then, after copying **one group or component**, `3x` or `/3` gives that group an [Array modifier](topic:modifiers#on-a-group-or-a-component) instead of making separate copies: change the count or the spacing later in {{ui:Entity info}}, or {{ui:Bake modifiers}} for plain geometry. Anything else (loose geometry, several things at once, a group that already has modifiers) is copied as before.

### Example: columns every 6 meters

1. Make a column and make it a component ({{key:G}}), so all copies change together later.
2. Press {{key:M}}, hold {{key:Ctrl}} and click the column's base corner.
3. Move along the red axis and type `6m`, then {{key:Enter}}.
4. Type `4x` and {{key:Enter}}. You have five columns, 6 m apart.

An array of identical copies can be made to differ: select them all and use {{ui:Scale each…}} (see Rotate and scale) to resize each one about its own middle, at random or as a gradient.

## Scatter copies

Guides that end with scattering: [a rock](topic:guide-rock) and [ground with grass](topic:guide-terrain-grass).

One pebble, one stud or one small plant, and you want two hundred of them over a surface, not in rows. Make the thing a group or component, select the faces it should stand on (or select nothing), and choose {{ui:Scatter copies…}} (Edit and Object menus). The window lists the groups and components of the group you are editing: tick what to copy, and give each a weight (weights 3 and 1 give about three copies of the first for each of the second). Things you had selected are ticked already. The faces you had selected are the area; with none selected, the copies stand on the ground, on a circle or a rectangle about the group's own origin.

Three layouts:

- **Random**: places chosen at random over the area, more of them where the faces are larger. Give a number of copies, or copies per square meter, and a least distance if no two may stand closer. If the area has no room, the window says how many could not be placed.
- **Sunflower**: the seed-head pattern. Copy number k stands at k × 137.5° and a distance of spacing × √k from the middle of the area; copies that would fall outside the faces are left out, and the window says how many.
- **Spiral**: copies along a spiral with a number of turns, from one radius to another, a step apart (the straight distance between neighbors). With a rise per turn the spiral climbs in the air; with rise 0 the copies are dropped onto the faces.

**Try it.** Draw a 2 m square face and a small cone, and make the cone a group. Select the square face and choose {{ui:Scatter copies…}}. Tick the cone, choose Random, set count 50, least distance 100 mm, seed 7, and press OK: fifty cones stand on the face, none closer than 100 mm, and one {{ui:Undo}} removes them all. Do it again with seed 7 for the same places, or seed 8 for others. Then choose Sunflower with count 200 and spacing 60 mm for the seed-head pattern about the middle of the face. On a smaller face the window tells you how many fall outside before you press OK.

**Tufts.** {{ui:Copies in a tuft}} (1 to 50) turns each place into a small cluster: the first copy stands on the place itself, the others at seeded spots within {{ui:Tuft radius}} of it, measured in the plane of that place and spread evenly over the disc. All three layouts take tufts. 50 places with 5 in a tuft and a radius of 0.3 m make 250 copies, and the line under the fields says 250 before anything is built. Places × copies is checked against the most allowed (20000) and refused in words with the full number. The places do not move when you change the tuft. Tufts near an edge may reach past it by the tuft radius, since a spot keeps to the plane of its place and is not cut to the faces.

**A pattern across the area.** {{ui:Pattern strength}} (0 to 100 %) makes size, turn and tilt follow a smooth pattern, so copies that stand close together are alike and the differences come in patches, instead of every copy being independent. {{ui:Patch size}} (shown when the strength is above 0) is about how wide a patch is; it must be above 0. At 100 % size, turn and tilt follow patterns of their own (not the same patches); at 50 % they lie halfway between the pattern and the independent differences; at 0 the result is what it was without a pattern, copy for copy. The pattern is fixed by the seed. With Random, {{ui:Thickness follows the pattern}} makes the copies stand thick in some patches and thin in others; the number you typed is still reached when there is room, and what could not be placed is reported as usual. Sunflower and Spiral leave this tick off, since their layout fixes where the copies stand.

**Seed.** The places and the differences come from a number, the seed. The same seed and settings give the same result, so you can come back to it; {{ui:New seed}} picks another. The places and the variation have separate streams, so changing the size range or the turn does not move any copy.

**How each copy differs.** A size factor between two numbers, a turn about its own upright axis (up to the angle you give either way), a tilt up to an angle, and "bigger outwards" to make copies larger (or smaller) away from the middle. Copies stand square to the face; tick Upright to stand them along the vertical even on a sloping face.

The window works out "n copies" on every change without building anything. Above 5000 it warns you; above 20000 it refuses and tells you the number. OK builds one new group that holds the copies, as one undo step, and selects it. {{ui:Scatter again}} takes a new seed and replaces the group it has just made (again one undo step each). A group you copy is turned into a component first, so the copies are instances of one definition and the file stays small; the original stays where it is.

This is different from the live view's Scatter, which only draws library plants, rocks and people in the live view: see [Scatter plants, rocks and people](topic:live-view#scatter-plants-rocks-and-people). Scatter copies makes real copies in the model.

Not built: branching forms such as trees and corals, scattering along a drawn curve, copies that keep away from other objects, a pattern taken from a picture, a scatter that can be changed later. Faces are taken in the group you are editing; faces of a group you have not opened are not used.

## Things to know

- Press {{key:Esc}} before the second click to cancel; everything goes back where it was.
- Move works inside the group you are editing. To move a whole group, close it first and select it from outside.
- With **Collide** on (bottom right, and in [ModelCraft settings](topic:settings#solids-stop-where-they-touch)), a move stops where the selection touches another solid instead of passing through it. Click {{ui:Collide}} to turn it off for a move that should go through.
- To put a copy inside another group: copy it, open the other group, and paste ({{key:Mod+Shift+V}} keeps it in the same place).

- To lean or tilt a face without stretching and folding the faces next to it, use [Set a face's angle](topic:set-face-angle): the neighbors keep their planes and stay joined.
