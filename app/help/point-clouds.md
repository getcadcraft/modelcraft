---
title: Open a point cloud scan and model over it
summary: With the Point clouds add-on, open a LAS, LAZ, E57, PLY or XYZ scan in ModelCraft, draw and measure on its points, place it and keep it linked to the model. In the lab.
section: tasks
order: 63
keywords: gaussian splat, splat, spz, ksplat, point cloud, scan, lidar, laser scan, las, laz, e57, ply, xyz, pts, pcd, ptx, snap, scan point, tape measure, model over, as-built, survey, place the scan, section box, add-on
---

This is in the lab build of ModelCraft (0.16). The {{ui:Point clouds}} add-on does the work; adding it to ModelCraft from the Library is not available yet.

## What you'll do

Open a laser or photo scan of a room or a site, draw your model on top of its points, and check sizes against it. The file is read in your browser; nothing is uploaded.

## Steps

1. Open the scan: {{ui:File}} > {{ui:Import}} or {{ui:Open}}, or drag the file onto the view. LAS, LAZ, E57, XYZ, PTS, PCD and PTX open as a point cloud. A PLY opens as a cloud when it holds only points; a PLY with faces comes in as a [mesh](topic:meshes).
2. If the add-on is off, ModelCraft asks to switch it on: choose {{ui:Switch on and open}}. If it is not added, ModelCraft offers to open its Library page.
3. If the file does not say its units, answer the question about them (meters, feet or US survey feet).
4. Draw with any tool. Over a scan point the pointer snaps to it and says {{ui:Scan point}}. Where the points are sparse it lands on a flat surface fitted through the points around it and says {{ui:Surface of the scan}}. A shape started on a wall or floor takes that surface's plane.
5. Use {{ui:Tape Measure}} to measure between two scan points.

## Example: the floor of a scanned room

1. Drag the room's scan onto the view. Use {{ui:Zoom to the cloud}} in the {{ui:Point clouds}} tab to frame it.
2. Pick the rectangle tool. Click one corner of the floor when the pointer says {{ui:Scan point}}, then the opposite corner. You get a level rectangle that follows the scanned floor.
3. Pick {{ui:Tape Measure}} and click two opposite corners to read the diagonal. Compare it with a size you know from the room.
4. Save the model.

## Place the scan

In the {{ui:Point clouds}} tab, {{ui:Place the scan}} moves it along X, Y and Z, turns it about the vertical and scales it. {{ui:Show the scan}} hides it (a hidden scan is not snapped to) and {{ui:Reset place}} puts it back. The section cut and section box cut the scan as they cut the model, and {{ui:Clean}} deletes or crops points.

## Save and reopen

The model file keeps a link to the scan and the place you gave it. In the same browser the scan comes back by itself; on another computer, open the scan file again and it goes back to its place.

To carry the scan inside the model, turn on {{ui:Keep the scan in the model file}} and save. The scan is stored compressed and may take up to 8 MB; a larger one stays linked only. The file is kept as you opened it, including points removed with {{ui:Clean}}. A model keeps one scan.

## Open a Gaussian splat capture

A Gaussian splat capture (`.splat`, `.spz`, `.ksplat`, or a PLY written in the splat layout) is a scene made of soft colored ellipses, not of dots. With the add-on on, {{ui:Import…}} or a drop draws the capture as true splats: closed colored surfaces that you can orbit. With the add-on off, you are offered to switch it on; if you decline, the capture opens as colored marks as before.

- It is listed in the {{ui:Point clouds}} tab under {{ui:Gaussian splat captures}} with its count, for example "4,704 splats". {{ui:Hide}} and {{ui:Show}} act on the whole capture, {{ui:Zoom to the cloud}} frames it, and {{ui:Remove}} takes it out.
- Captures carry no unit. ModelCraft asks (meters, feet or US survey feet) when the file does not say. Captures are mostly Y down; the capture is stood up on the ground and centered. Move, turn about the vertical and scale are in the same section, with {{ui:Reset the place}}.
- {{ui:Show as points}} draws the same capture as plain colored points of the tab's point size. If the view cannot draw splats, the capture opens as points and the tab says why.
- The section cut and the section box cut a capture: a splat is cut as a whole, by its center.
- A capture of more than 1,000,000 splats is thinned evenly to that budget (250,000 on a phone) and the tab says "Showing 1,000,000 of 3,000,000 splats". Splats with a zero size, a zero rotation or a value that is not a number are left out and counted.
- The model file keeps the link and the place, not the capture. The capture's file stays in this browser's storage; if it is gone when you open the model, the tab says so. One {{ui:Undo}} takes the import back.
- A capture takes placement, hiding, framing and cuts. Cleaning, classes, surfaces, snapping and the tape work on scans, not on a splat capture.
- A glass pane or a faded object in front of a capture does not tint it: splats are drawn after the model's transparent parts, so the capture shows on top of such a pane.
- Not drawn: color that changes with the viewing direction (only the base color is used). Splats are blended in the order of the eye; very close captures can show a little popping while the order is made again.

## Limits

- A snapped point is only as good as the scan: scans have noise and gaps. Check important sizes on site.
- Meters are assumed unless the file says feet or you answer otherwise. Coordinates are not reprojected.
- A scan whose coordinates do not overlap the model is centered on it, with its lowest point on the ground.
- The model's own corners and edges win over scan points, and points behind a face of the model are not snapped to.
- A surface within 3 degrees of level or upright is taken as exactly level or upright.
- At most 3 million points are kept from a PCD, PTX, XYZ or PTS file.
- {{ui:Zoom Extents}} frames the model, not the scan.

The add-on's settings (where tiles are stored, color, point size) are in its tab. Nothing else in ModelCraft changes when it is on.
