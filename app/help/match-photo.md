---
title: Match photo to the 3D view
summary: Set the camera of the 3D view to a photograph by dragging guide lines onto its edges, then model over it or show a design in it.
section: tasks
order: 125
keywords: match photo, photo, photograph, camera match, perspective, vanishing point, lens, backdrop, background picture, model over a photo
---

**Match photo** works out where a photograph was taken from and what lens it had, so the model's axes lie on the photo. Use it to model over a photo of a building or a room, or to show a design in its setting. To draw on a flat picture placed in the model (a plan, a sketch), use [reference pictures](topic:guides-measure#reference-pictures) instead: that picture sits in the model, while a matched photo sets the camera.

## Match a photo

1. Switch to a single view (the four-view window is not used for this).
2. Choose {{ui:Views}} › {{ui:Match photo…}} and pick a PNG, JPEG or WebP file. A picture over the size limit is refused in the same words as for reference pictures.
3. The photo fills the 3D view, shown in its own shape with the model drawn on top.
4. Drag the ends of the two **red** guide lines onto two edges that run along the red axis in the real scene, and the two **green** lines onto edges along the green axis. Put the black ring on the point that is the model's origin.
5. Watch the colored axes and the white ground grid: they follow the lines while you drag, and the 3D view's camera follows too.
6. Click {{ui:Done}}. A scene named "Photo match: <file name>" is saved, with the camera, the photo and its strength. It is one step in undo.

Long edges that start far apart give the best match. Lines drawn short or close together make the lens angle uncertain, and the panel says so.

## Options

- **Red, green and blue pairs**: each pair is two guide lines on edges along that axis; switch any two or all three on. The blue pair is for vertical edges. With three pairs the app also finds the photo's principal point and says whether the photo looks cropped.
- **Lens**: normally worked out from the lines. For a front-on picture, where the edges of a pair never meet, type the vertical angle or a 35 mm-equivalent focal length instead.
- **Set the scale from a segment**: drag the yellow segment onto an edge along an axis and type its true length. Without it the camera keeps its current distance from the origin.
- **Flip**: two readings fit the lines equally well, with the red and green axes turned half a turn about blue. If the axes point the wrong way, click {{ui:Flip}}.
- **Photo strength**: how strongly the photo shows behind the model (100 % by default).

## After Done

Orbiting, panning, zooming or choosing a view button leaves the matched camera and hides the photo. Choose the scene (its tab or its name in the {{ui:Scenes}} list) to bring camera and photo back. The crosshair button on the scene's row, {{ui:Edit match}}, shows the guide lines again; Done saves the changes into that scene. The photo is kept in the `.modelcraft` file, inside the scene. See [Save views as scenes](topic:scenes).

## What can go wrong

Refusals are given in words in the panel:

- *The lines of one pair run parallel in the photo*: a front-on picture. Type the lens.
- *The two directions cannot be square*: the lines are on the wrong edges.
- *Two pairs run the same way*: they must follow different edges.
- *Set the origin first*: drag the black ring onto the model's corner.

## Not tested, not done

- Lens distortion is not corrected: a wide-angle photo bends straight edges and the match will be off at the edges.
- A photo cropped off-center, matched with only two pairs, will be off, and with two pairs the app cannot tell. Add the blue pair to check.
- Projecting the photo onto the model's faces as a texture is not done.
- The magnifier at a dragged end, the X-ray switch, undo of each handle move, and saving a picture with the photo behind the model are not built yet.
- Not tried in VR and AR views.
