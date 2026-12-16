---
title: Meshes
summary: Turn a group or component into a mesh — the kind of object 3D content tools model with — and back into push/pull geometry.
section: tasks
order: 58
keywords: mesh, meshes, polygon, polygons, n-gon, quad, quads, vertices, half-edge, uv, uvs, convert, convert to mesh, convert to geometry, subdivision, sculpt, modeling, 3d content, separate, loose pieces, combine, join meshes, hole, holes
---

ModelCraft has two kinds of geometry. **Push/pull geometry** is what you draw: flat faces that stick together, cut each other and heal. A **mesh** is the kind of object 3D content tools model with: faces with any number of corners, each corner able to carry its own texture coordinates (UVs), normals and colors, and each vertex values such as weights. A mesh is placed like a group or component, and sits beside push/pull geometry in the same model.

## Turn a group or component into a mesh

1. Select a group or component.
2. In {{ui:Entity info}}, click {{ui:Convert to mesh}}.

Its faces become the mesh's faces (a face with holes comes in as triangles), hard edges stay sharp, soft edges shade smoothly, and paint, materials and imported textures stay on their faces. Groups and components inside it are joined into the one mesh. Loose edges are left out: a mesh keeps faces. Every placement of a component shows the mesh. It is one undo step.

## What Entity info shows

Select a mesh to see its faces, vertices and edges, whether it is a closed solid (and its volume), and its size as placed. A mesh with open edges says how many.

## Turn a mesh back into push/pull geometry

Select the mesh and click {{ui:Convert to geometry}}. Flat faces come back as they were; a face whose corners are not in one plane comes back as triangles. Sharp edges are hard, the others soft. {{ui:Explode}} puts a mesh's faces straight into the group around it.

## Separate loose pieces, combine meshes

A mesh that is made of pieces that do not share a point, an imported file with several parts in it for example, can be split: select it and click {{ui:Separate}} in {{ui:Entity info}} (or {{ui:Separate loose pieces}} in the {{ui:Edit}} menu or the right-click menu). Each piece becomes a mesh object of its own, numbered after the original, in the same place, with its paint, materials, UVs, colors and modifiers. Pieces that touch without sharing a point count as separate. A mesh of more than 10,000 pieces is refused. It is one undo step.

To join meshes, select two or more of them and click {{ui:Combine meshes}}. The new mesh takes the name, place and axes of the first one you selected, and every face keeps its paint. If one of them has modifiers, or shape keys or a skeleton that move it, ModelCraft asks first: combining applies them, so the shape stays and they can no longer be changed. Baked maps are not carried over. It is one undo step.

A hole stays a hole (see [Beginner](topic:beginner) › Make holes). The pieces of a separated hole are holes, and so is a mesh that {{ui:Separate}} takes faces from a hole into. Combining holes makes one hole. If you select holes and solids together, ModelCraft asks whether the result is a solid or a hole; {{ui:Cancel}} leaves everything as it was. The ready-made {{ui:Box hole}} and {{ui:Round hole}} need no conversion: combine or separate them as they are, and they become meshes in the same step. When a hole is among them, ready-made solid shapes can be combined too.

Apart from those ready-made shapes, both work on mesh objects. Turn a group or component into a mesh first. Curve objects and lattice cages are not separated or combined. Separate is also refused while shape keys or a skeleton move the mesh. The new objects do not take over shape keys, a skeleton or the animation tracks of the old ones, so separate or combine before you set those up.

To try it: add two mesh shapes apart from each other, select both and click {{ui:Combine meshes}}. You have one mesh. Click {{ui:Separate}} and you have two objects again, numbered after the first.

## Things to know

- Double-click a mesh to [edit its vertices, edges and faces](topic:mesh-edit) in the Mesh workspace. Convert it to geometry to edit it with push/pull; move, rotate, scale, copy, paint, hide and tag it like any group.
- Exports, 3D printing, renders and VR see a mesh as its faces.
- You can brush colors straight onto a mesh: [Paint colors onto a mesh](topic:paint-colors).
- A file that holds a mesh is saved as a newer version of the `.modelcraft` file, so ModelCraft 0.6 and older can't open it; files without a mesh open in them as before. Convert meshes to geometry first to share a file with someone on an older version.
- Undo on a mesh keeps only what each step changed, so even a very large mesh undoes quickly.

See also [Groups and components](topic:groups-components) and [Not built yet](topic:not-built-yet).
