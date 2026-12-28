---
title: Cut a mesh with a plane
summary: Cut a mesh right through with a flat plane and keep one side, the other, or both as two objects, worked through on a ring. In the lab.
section: tasks
order: 59
keywords: plane cut, cut in half, cut a mesh, slice, section, halve, trim a mesh, flat bottom, close the cut, capped, two objects, mesh
---

**Plane cut** cuts a [mesh](topic:meshes) right through with a flat plane: to halve a shape, give it a flat base, or take off the part you do not want. It is in the lab. This page cuts a ring in half; all the settings are in [Editing meshes](topic:mesh-edit#plane-cut).

## Try it: half a ring

The steps use the PRO-cad1 Ribbon layout; in the other layouts **Plane cut** is in the Mesh workspace's toolbar, beside {{ui:Bisect}}.

### Add a ring and start the cut

In a new model, open the {{ui:Workspaces}} tab and pick {{ui:Mesh}}. In the side panel, pick {{ui:Torus}}, then press {{ui:Zoom extents}} under the view. Press **Plane cut** in the {{ui:Shape}} group. The side panel now holds the cut's settings.

### Place the plane

Under **Across the axis** choose **X**, then press **Through the middle**. A see-through sheet stands across the ring, with an arrow showing which side is "this side". The part that would be removed is tinted. To move the sheet, drag it along the arrow.

### Choose what to keep

Under **Keep**, press **Other side**. The tint moves to the other half. **Close the cut** is already ticked, because the ring is a closed mesh. You may need to scroll the panel down to reach these.

### Cut

Press **Cut**, or {{key:Enter}}. Half the ring is left, and each open end is closed with a flat face. {{key:Mod+Z}} brings the whole ring back in one step.

## Keep both halves instead

Press **Both (two objects)** under **Keep** before you cut. The ring becomes two objects, the second named after the first with (2), both in the same place. Go {{ui:Back to Model}} and move one to see them apart.

## Other ways to set the plane

- **Two clicks** across the view: the plane runs along the line, as you see it.
- **A flat face**: click a flat face of any object to use its plane.
- **Three points**: click three points that are not in one line.
