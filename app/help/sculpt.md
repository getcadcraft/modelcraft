---
title: Sculpt a mesh
summary: Shape a mesh like clay with brushes — draw, clay, smooth, grab, drag, spike, attract, inflate, crease, pinch, flatten, color — protect parts with a mask, mirror across X, Y and Z, and add or take away detail where you sculpt.
section: tasks
order: 63
keywords: sculpt, sculpting, brush, brushes, clay, draw, smooth, grab, drag, spike, attract, shrink, bubble, color, reduce, inflate, crease, pinch, flatten, mask, symmetry, mirror, detail, dynamic topology, pen, pressure, tablet, stylus
---

The Sculpt workspace shapes a mesh with brushes, as with clay: drag across the surface and it rises, sinks, smooths or follows the pointer under a round brush, strongest in the middle and fading to nothing at its rim.

## Start

Select a mesh and pick {{ui:Sculpt}} in the Workspace list. A group or component becomes a mesh first, as in the Mesh workspace. Brushes work on the mesh's vertices, so a mesh with more of them takes finer shapes: subdivide it first (the Mesh workspace's {{ui:Subdivide}}, or a Subdivision surface modifier you Apply), or turn {{ui:Detail}} on.

## Brushes

| Brush | Key | What it does |
| --- | --- | --- |
| {{ui:Draw}} | {{key:D}} | Raises the surface under the brush |
| {{ui:Clay}} | {{key:C}} | Builds up flat layers, filling dips first |
| {{ui:Smooth}} | {{key:S}} | Evens out bumps; hold {{key:Shift}} to smooth with any brush |
| {{ui:Grab}} | {{key:G}} | Pulls the surface along with the pointer |
| {{ui:Inflate}} | {{key:I}} | Swells the surface out along its own direction |
| {{ui:Crease}} | {{key:Shift+C}} | Cuts a sharp groove |
| {{ui:Pinch}} | {{key:P}} | Draws the surface towards the brush's middle |
| {{ui:Flatten}} | {{key:T}} | Presses the surface towards its average plane |
| {{ui:Mask}} | {{key:M}} | Paints a mask that protects the surface from the other brushes |
| {{ui:Drag}} | | Pulls a limb out: like Grab, but the vertices are taken again at every step from where the brush is now, so what follows the pointer is not limited to what was under the first touch |
| {{ui:Spike}} | | Raises sharp points along the surface direction (a sharper falloff than Draw) |
| {{ui:Attract}} | | Pulls the surface onto another mesh: pick it under {{ui:Target mesh}} in the panel (it must be a mesh in the same group). With none picked, it pulls towards the brush's middle |
| {{ui:Shrink smooth}} | | Smooths by moving each vertex towards its neighbours' mean; the volume gets smaller |
| {{ui:Bubble smooth}} | | Smooths, then moves back along the normals by the mean push, so the volume under the brush stays (to within a percent or so) |
| {{ui:Color}} | | Paints the mesh's colors with the color set in the panel, the same colors the Paint tool writes ({{ui:Take away}} erases to white) |

The new brushes have no keys; pick them in the toolbar or the panel.

Hold {{key:Ctrl}} while stroking to work the other way (lower instead of raise, a ridge instead of a groove, remove the mask), or turn {{ui:Take away}} on.

## Size and strength

The brush's size is in pixels on the screen, so it feels the same however far you zoom: {{key:[}} and {{key:]}} make it smaller and bigger, {{key:Shift+[}} and {{key:Shift+]}} change its strength. The panel shows both.

With a pen on a tablet, pressing harder makes the brush bigger and stronger; the panel turns either off.

## Mirror, mask and detail

- {{ui:Mirror across X}}, {{ui:Mirror across Y}} and {{ui:Mirror across Z}} (the panel has a tick for each; {{key:X}} switches X) sculpt the mirrored sides at once, up to eight dabs with all three on. A dab on a mirror plane is made once. Files and scripts that set mirror to X only keep working.
- The mask shows darker while you sculpt. {{ui:Clear mask}} ({{key:Alt+M}}) takes it off, {{ui:Invert mask}} ({{key:Ctrl+I}}) masks what was free and frees what was masked. The mask is kept with the mesh.
- {{ui:Detail}} adds triangles where you sculpt: edges longer than the size set in the panel (pixels on the screen) are split under the brush. It needs a mesh of triangles, and asks to make one first.

- {{ui:Reduce}} takes triangles away: under the brush, edges shorter than the length typed in the panel (pixels on the screen) are collapsed, shortest first, at most 400 a dab. It leaves alone edges at a border, masked vertices, and any collapse that would turn a triangle over or pinch the surface. **Reduce takes vertices away for good**, so keep its length shorter than Detail's: edges that Detail split are about half as long, so a Reduce length of three quarters of Detail's takes them away again when you smooth over the place. The panel shows the triangle count. Not tried: strokes across a mirror plane with Reduce on, and meshes over two million triangles.

Each stroke is one undo step.

:::note
Sculpting by levels (multiresolution) is not built. A Remesh (the Mesh workspace) evens the whole mesh out again.
:::

To color the shape you made, see [Paint colors onto a mesh](topic:paint-colors).

See also [Edit a mesh](topic:mesh-edit), [Meshes](topic:meshes) and [Modifiers on a mesh](topic:modifiers).

A shape made with Inflate (see [Curves](topic:curves)) is linked to its curve; sculpting it asks first, then ends the link.
