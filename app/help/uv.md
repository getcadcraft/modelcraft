---
title: Lay out a mesh's UVs
summary: Mark seams, unwrap, project and pack a mesh's texture coordinates in the UV workspace, check them with a checker and the stretch colors, and make a second UV set for baked light.
section: tasks
order: 61
keywords: bake, baking, bake maps, normal map, ambient occlusion, occlusion map, high to low, high poly, low poly, uv, uvs, unwrap, unwrapping, seam, seams, texture, texture coordinates, atlas, pack, packing, island, islands, checker, stretch, distortion, lightmap, lightmap uv, second uv set, baked light, uv2, texcoord_1, overlap, margin, game engine, box projection, cylinder projection, sphere projection, conformal, angle based, lscm, abf, paint in the uv view, texture painting, paint on the picture
---

A texture is a flat picture; a mesh is not flat. Its **UVs** say where each corner of each face sits on the picture. The UV workspace makes them: you cut the mesh open along **seams**, lay the pieces flat (**unwrap**), and fit them into the square (**pack**).

## Open it

Select a mesh and pick {{ui:UV}} in the Workspace list. A group or component becomes a mesh first, as in the Mesh workspace. The 3D view moves to the left half; the **UV editor** on the right shows the mesh's faces laid out on the texture square. Selecting works as in the Mesh workspace, and what you select in one view is selected in the other.

## Mark seams

Seams are where the mesh may be cut open; they show red in both views.

- Select edges ({{ui:Edge}}, or {{key:2}}) and press {{ui:Mark seam}} ({{key:Ctrl+E}}). {{ui:Clear seam}} ({{key:Ctrl+Shift+E}}) takes them off.
- {{ui:Seams at sharp}} marks every sharp edge and every edge where faces meet at more than 60°: a box falls into its six sides.
- {{ui:Seams from UVs}} marks seams where the UVs already break, for example after a projection.

A closed piece needs seams to lie flat: a ball needs at least one cut, a tube a cut along its length.

## Unwrap

Select the faces to lay out (or none, for the whole mesh) and press {{ui:Unwrap}} ({{key:U}}). Each piece between seams is laid flat, keeping its angles as true as it can (angle-based flattening), then the pieces are packed into the square. {{ui:Conformal}} unwraps by least-squares conformal maps instead: quicker, a little less true on strongly curved pieces. A shape that can be made from a flat sheet, such as a cylinder's side cut once, unwraps with no stretch at all.

## Project

For simple shapes a projection is often enough:

| Projection | What it does |
| --- | --- |
| {{ui:Box}} | Each face onto the side of a box it faces most |
| {{ui:Cylinder}} | Round the blue axis: across is the angle round, up is the height |
| {{ui:Sphere}} | From the center: across is the angle round, up is the latitude |
| {{ui:From view}} | As the faces are seen in the 3D view now |

A face across the cylinder's or the sphere's join is kept in one piece, so its UVs can run a little past the right edge of the square; textures repeat there.

## Arrange

- {{ui:Pack}} fits the pieces (islands) into the square at one texel size, each turned to take the least room. The panel sets the space left between them.
- {{ui:Turn 90°}} and {{ui:Mirror}} turn or mirror the selected faces' UVs.
- In the UV editor, drag a selected face to move the selection's UVs, or point at the editor and press {{key:R}} or {{key:S}} then move to turn or scale them (a click keeps it, {{key:Esc}} cancels). {{key:G}} moves without dragging. Double-click a face (or {{key:L}}) to select its whole island. The wheel zooms; drag with the middle or right button to pan; {{key:F}} fits the square again.

Every change is one undo step.

## Check them

- {{ui:Checker}} shows a labeled checker on the mesh in its UVs: even, square checks mean the texture lies evenly; the labels show which way it runs.
- {{ui:Stretch}} colors each face by how much its UVs stretch it: blue none, through green, to red a lot. The panel chooses whether that measures **angles bent** or **size changed**, and shows the average.

## A second UV set for baked light

The first set may use one piece of the texture many times, for example both sides of a crate. A game engine that bakes light into a picture needs a layout where **nothing overlaps**. That is the second set. The panel's {{ui:Second UV set}} part makes and looks after it.

1. Choose the {{ui:Picture size (pixels)}} of the light picture and the {{ui:Margin between islands (pixels)}}. 1024 and 4 are a usual start. The margin may be up to 64, and no more than a tenth of the picture size.
2. Press {{ui:Make}}. The whole mesh is laid out, whatever is selected. Where the mesh has a first set, its islands are used: islands that lie over each other, or over themselves, are taken apart, and squashed or folded faces are unwrapped again. Where it has none, the mesh is unwrapped, cut at sharp edges (a ball or a tube is cut by the side each face looks at). Every island gets the same texel size and at least the margin to its neighbors and to the edge of the square.

The line under the buttons says how much of the square is used and whether anything overlaps.

- {{ui:Set}} {{ui:1}} | {{ui:2}} chooses the set shown. While set 2 is shown, the editor, Unwrap, the projections, Pack, Turn, Mirror, Checker and Stretch all work on set 2, so you can move its islands by hand.
- {{ui:Check}} looks again for overlaps. A pair of islands that share area counts once, and so does an island that lies over itself; islands that only touch do not count. On meshes over 100,000 faces the line waits for this button.
- {{ui:Copy from first}} puts set 1 into set 2 as it is, overlaps and all.
- {{ui:Remove}} takes set 2 off the mesh.

{{ui:Make}} replaces whatever set 2 held; none of these change set 1. Each is one undo step. Set 2 is saved with the model and goes out in [glTF and FBX](topic:formats). Both formats number their sets from the first, so a mesh with only a second set is written with that layout as its first set too. Faces added to the mesh afterwards have no place in the layout: press {{ui:Make}} again.

## Paint in the UV view

Paint straight onto the flat picture, with the UV outline over it. The mesh needs UVs and a face wearing one of the file's materials (give it one in the [Shading workspace](topic:shading)). The view shows that material's picture: the selected face's material, else the first one found on the mesh.

1. In the panel, under **Paint on the picture**, press {{ui:Paint in this view}}.
2. Drag on the picture. The tools are the ones of [Paint on the texture](topic:shading#paint-on-the-texture): {{ui:Paint}}, {{ui:Erase (back to how it was)}}, {{ui:Fill an island}} and {{ui:Pick a color}} (or hold Alt), with the same size, strength and hardness.
3. The model shows the stroke when you let go. {{ui:Undo stroke}} or Ctrl+Z takes one stroke back.

While painting, right-drag pans and the wheel zooms; the left button no longer selects. Press {{ui:Stop painting}} or Esc to select again. A material with a plain color gets its picture with the first stroke. Painting uses the first UV set.

## Bake maps

Baking moves the detail of a heavy mesh onto a simple one, for a game or the web. The simple mesh needs UVs (set 1, or set 2 where it has one that does not overlap); the detailed mesh is any other mesh in the model.

1. Open the simple mesh in the UV workspace and click {{ui:Bake maps…}}.
2. Choose the {{ui:Detailed mesh}}, the {{ui:UV set}} and the {{ui:Picture size}} (512 to 4096). Tick the maps you want: {{ui:Normal}}, {{ui:Ambient occlusion}} and {{ui:Color}} (color is baked only into the first set, because the paint of the faces reads that one, so its box is off when you pick the second). {{ui:Rays for occlusion}} sets how smooth the occlusion is (more is slower), and {{ui:Margin (pixels)}} (8 is usual) grows the picture outward past the islands so no seam lines show.
3. Click {{ui:Bake}}. The dialog steps aside and a working card shows what it is doing, how far it has got and the time so far, while the sums run off the page in a worker: the drawing stays free to look around in. {{ui:Stop}} (or Esc) ends the bake, changes nothing and brings the dialog back as you left it.

For each texel a ray is sent along the simple mesh's normal both ways to the detailed mesh; the nearest hit gives its normal (kept in the simple mesh's own tangent space), how open to the sky it is, and its color (the face paint, or its painted colors). The pictures are kept in the model like imported ones. Normal and occlusion belong to the mesh and show on it in the 3D view, and glTF writes them as the material's normal and occlusion textures (a file opened again has them back). Color replaces the paint of the mesh's faces with the picture. The whole bake is one undo step.

The maps show in the 3D view (shaded style), in the Fast render and in the High quality (path traced) render, and they follow the UV set they were baked in. The normal map tilts the surface shading; occlusion darkens only the light that comes from all round (the sky), not the sun or a lamp. In the High quality render the pictures are used at 512 by 512, and a mesh with a library material keeps that material's own look without the maps. [FBX export](topic:formats#fbx-fbx) takes them with it, and opening that file again puts them back on the mesh. Keep the detailed mesh near the simple one: a ray reaches about a tenth of the detailed mesh's size each way.

See also [Edit a mesh](topic:mesh-edit), [Meshes](topic:meshes) and [Modifiers on a mesh](topic:modifiers).
