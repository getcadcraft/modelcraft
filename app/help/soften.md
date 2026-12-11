---
title: Soften and smooth edges
summary: Hide the edges between faces that meet at a shallow angle, so curved shapes read as one smooth surface, in ModelCraft and in exported files.
section: tasks
order: 52
keywords: soften, smooth, soft edges, smooth shading, hide edges, facets, faceted, curved, normals, harden, angle, slider, preview, dashed, coplanar, imported
---

A curved shape in ModelCraft is made of flat faces. **Soft** edges between those faces are not drawn, and the faces they join are shaded as one smooth surface, so a 24-sided cylinder looks round.

When you pull a circle up with {{ui:Push/pull}}, its sides are softened for you. For other shapes, soften by angle.

## Soften with the slider

The slider panel and the dashed display below are in the lab build.

1. Select what to soften: faces and edges, or a group or component (every edge in it, groups inside it too). Imported STL, OBJ and glTF models work the same way. Inside an open group with nothing selected, the whole group is taken.
2. Choose {{ui:Edit}} › {{ui:More}} › {{ui:Soften edges…}}, or {{ui:Slider…}} beside {{ui:Soften up to}} in {{ui:Entity info}}. In the PRO-cad1 Ribbon layout, {{ui:Soften edges…}} is on the {{ui:More tools}} tab, in the {{ui:Edit}} panel (scroll the ribbon to the right if it is out of sight).
3. Drag the slider, or type an angle. The view shows the result while you drag; you can still turn and zoom.
4. Click {{ui:Apply}} to keep it (one undo step). {{ui:Cancel}} or {{key:Esc}} leaves the model as it was.

- {{ui:Smooth the shading}}: on, the faces joined by a softened edge shade as one surface. Off, the edges are hidden and the faces keep flat shading; edges in the selection that turn more than the angle are then shown, also ones you had hidden. Mesh objects, such as imports, always shade smooth across a soft edge.
- {{ui:Soften edges in one plane}}: on, edges whose two faces lie flat in one plane are softened at any angle, even 0. Off, those edges are left as they are.
- With more than 50,000 edges to work on, the view updates when you let go of the slider.
- A component's copies all change together. Groups made by modifiers are left as they are.

## See and pick soft edges

Turn on {{ui:Views}} › {{ui:Soft edges dashed}} (in the PRO-cad1 Ribbon layout: {{ui:More tools}} tab, {{ui:Camera}} panel). Soft and hidden edges are drawn as dashed lines, and in the group you have open you can click or box-select them, for example to delete one or unhide it. The switch is off when ModelCraft starts and is not saved in the file. In a mesh object the dashed lines show only; pick its edges in the Mesh workspace.

## Soften without a preview

1. Select what to soften: faces and edges, or a group or component (all of its edges).
2. In {{ui:Entity info}}, type an angle in {{ui:Soften up to}}, such as `20`, and click {{ui:Soften}}.

Every edge in the selection whose two faces turn by that angle or less becomes soft; edges with a sharper turn become hard. A 12-sided prism's sides turn by 30° and its rims by 90°, so `31` softens only the sides.

{{ui:Harden all}} makes every edge in the selection hard again. Each is one undo step.

## Things to know

- Only edges between exactly two faces are softened. Loose edges stay as they are.
- Smooth shading works across soft edges only: a face with no soft edge shades flat.
- Soft edges are kept in the ModelCraft file. **glTF (.glb)** and **OBJ** exports carry the smooth shading (a normal per corner), so other programs show the same surface. Collada and STL export flat faces.
- Soft edges are not drawn in any face style, {{ui:X-ray}} and {{ui:Wireframe}} too. {{ui:Soft edges dashed}} shows them.
