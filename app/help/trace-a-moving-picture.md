---
title: Trace a moving picture
summary: Load an animated GIF, draw over it frame by frame with onion skin, play your drawings and save them as a flipbook GIF or MP4.
section: tasks
order: 126
keywords: trace, animated gif, gif, frames, flipbook, onion skin, rotoscope, frame by frame, animation, mp4, draw over video
---

{{ui:Trace a moving picture…}} turns each frame of an animated GIF into a see-through board. All boards stand at the same place. You draw over one frame at a time, and what you draw stays with that frame.

## Load a GIF

1. Choose {{ui:Views}} › {{ui:Trace a moving picture…}} and pick a `.gif` file.
2. The window says how many frames there are, their size in pixels, how long they play and how much they add to the model file.
3. Set the {{ui:Board width}} (at first one pixel of the picture is 10 mm) and where the board stands: on the drawing plane (the ground, unless an arrow key chose another plane) or upright facing you.
4. Click {{ui:Make the boards}}. One Undo takes the whole tracing away again.

Limits: at most 240 frames (a longer GIF keeps frames spread evenly and the same total time) and 1024 pixels on the longer side (a larger one is made smaller). A model file keeps at most 256 pictures and 96 MB of them, so a large animation is refused with a note. Frames with the same picture are stored once. A frame delay of 0 or 1 hundredths of a second plays as 100 ms, as in browsers.

## Draw frame by frame

While you trace, a bar runs along the bottom of the view.

- {{ui:Previous frame (comma)}} and {{ui:Next frame (period)}}, or the comma and period keys, step through the frames.
- Draw with any drawing tool. The frame shown is the open group, so your lines and faces go into it. The picture itself cannot be picked, moved or erased while you trace.
- {{ui:Onion before}} and {{ui:after}} show up to three earlier and later frames faint, with their drawings; {{ui:Strength}} sets how strong.
- {{ui:Copy to next}} copies your drawing into the next frame without replacing what is there. {{ui:Copy to all after}} copies it into every later frame. Each is one Undo.
- {{ui:Clear my drawing}} takes your drawing off this frame and leaves the picture.
- {{ui:Pictures}} shows or hides the pictures, to see your drawing alone.
- {{ui:Play}} shows the frames with your drawings at the file's own timing, over and over if the GIF repeats. {{ui:Stop}} returns to the frame.
- {{ui:Done}} puts the layer switches back. Frames other than the first have their tags hidden, so the model shows one clean picture; the Tags list can show others.

The model file keeps the boards, your drawings and the timing. Open it again and choose {{ui:Trace a moving picture…}}: {{ui:Continue}} goes on where you left off.

## Save a flipbook

Click {{ui:Save flipbook…}}.

| Setting | What it does |
|---|---|
| {{ui:File}} | GIF, or MP4 video (greyed where the browser cannot make MP4) |
| {{ui:Show}} | Your drawing over the pictures, or your drawing only |
| {{ui:Background}} | The color behind clear parts. {{ui:See-through background (GIF)}} leaves them clear instead |
| {{ui:Size}} | The picture's own, half or double |
| {{ui:View}} | Straight at the board, or the current view |
| {{ui:Timing}} | The delays from the GIF, or one time for every frame |
| {{ui:Repeat}} | A GIF that plays over and over |

The flipbook shows the frame's picture and the lines and faces you drew, in their colors, without light or shadows. Other objects in the model are not in it. An MP4 has one fixed frame rate: the longest step that fits all delays, at most 50 frames a second, with frames repeated; delays are fitted to 10 ms. A GIF holds at most 256 colors.
