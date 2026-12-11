---
title: Save views as scenes
summary: Save a camera and style as a scene, update and rename it, and step or play through scenes to present a design.
section: tasks
order: 120
keywords: scene, view, saved view, camera, presentation, animation, play, slideshow, page up, page down, tabs, walkthrough, picture, preview, thumbnail, hide tabs
---

A **scene** remembers a camera position, a style and what is hidden: where you are looking from, perspective or parallel, the face style, edges, the sun settings, hidden groups, tags turned off and the section cut. Scenes are saved in the `.modelcraft` file.

## Add a scene

1. Set up the view: orbit, zoom, pick a style, set the sun.
2. In the {{ui:Scenes}} panel on the right, click {{ui:Add scene}}.

   The scene appears in the list, named "Scene 1", "Scene 2" and so on, and as a tab across the top of the 3D view. The status bar says "Scene 1 saved: this camera, style and what is hidden."

## Go to a scene

- Click its tab over the 3D view, or its name in the {{ui:Scenes}} list.
- Or press {{key:PageDown}} for the next scene and {{key:PageUp}} for the previous one. {{ui:Next}} and {{ui:Previous}} under the list do the same.

The camera glides to the scene in a little over half a second. If your computer is set to reduce motion, it jumps there instead.

## See a scene before you go to it

Scene pictures and the switch that hides the scene tabs are in the lab build (0.14).

The row of scene tabs, with the picture on hover and the switch that hides it, belongs to the classic layout. Other layouts, such as PRO-cad1 Ribbon, have view tabs of their own instead, and those show no picture: there, look for the pictures in the {{ui:Scenes}} list, which is in the Browser panel.

Each scene keeps a small picture of its view. Rest the pointer on a scene tab and the picture shows under it, with the scene's name; move away and it goes. With the keyboard, put the focus on a tab; on a touch screen, hold your finger on it (lifting it does not change scene).

- The picture is taken when you add a scene or click Update. Your camera does not move.
- A small **clock** mark on a tab means the model changed after the picture was taken. Go to the scene and the picture is taken again.
- Scenes from a model saved without pictures get theirs one at a time while the app is idle. Until then the card says "No picture yet."
- The picture shows the model as the presentation view does: no axes, guides or selection, and no matched photograph behind it.

Above the {{ui:Scenes}} list, {{ui:Show as}} lists the scenes as {{ui:Names only}}, {{ui:Small pictures}} or {{ui:Large pictures}}. The choice is remembered on this computer.

## Hide the scene tabs

Choose {{ui:Views}}, then {{ui:Scene tabs}}, or clear {{ui:Tabs over the view}} above the Scenes list. The choice is saved with the model, so hiding or showing them counts as a change to save. {{key:PageDown}}, {{key:PageUp}} and {{ui:Play}} work either way.

## Change, rename or delete a scene

Each scene in the list has three small buttons after its name:

- **Update** (the circular arrows): saves the current camera, style and what is hidden into that scene. "Scene 2 updated."
- **Rename** (the pencil): opens a "Rename scene" dialog. Type the new name and click {{ui:Save}}.
- **Delete** (the trash can): removes the scene. "Scene 2 deleted. Ctrl+Z brings it back."

Adding, updating, renaming and deleting scenes are steps in undo, like changes to the model.

A scene made with [Match photo](topic:match-photo) also holds a photograph behind the model. Choosing it brings the photo back; orbiting hides it.

## Lock a scene's camera

When you render the same view again and again as the design changes, lock that scene's camera so the view never moves by accident.

1. In the {{ui:Scenes}} list, click the **lock** button (the open padlock) after the scene's name. It closes, and the scene's tab over the 3D view shows a small padlock. The status bar says "Scene 2: camera locked."
2. Go to the scene whenever you want to render: the camera goes back to exactly the saved view, so pictures made from it line up with the earlier ones.

While the camera is locked, **Update** still saves the style and what is hidden into the scene, but the camera stays where it was, even if you have orbited away. Click the padlock again to unlock it; Update then saves the current view again. Locking and unlocking are steps in undo, and the lock is saved in the `.modelcraft` file.

## Present

1. Add two or more scenes.
2. Click {{ui:Play}} under the list. ModelCraft moves to the next scene every few seconds and goes back to the first after the last.
3. Click {{ui:Stop}} (the same button) or press {{key:Esc}} to stop.

For a sun study, add one scene per hour with only the {{ui:Time}} changed, then play them. See [Styles and sun shadows](topic:styles-shadows#a-sun-study).

To present without the bars, press {{key:Ctrl+Shift+F}} twice: full screen, then full screen with the bars hidden. The scene tabs stay over the view unless you [hid them](topic:scenes#hide-the-scene-tabs).

## What a scene shows

A scene remembers what was hidden when you saved it: groups and components you [hid](topic:hide-isolate), [tags](topic:tags) you turned off, and which [section plane](topic:sections) cuts. Going to the scene hides and shows them again. So one scene can show the whole house, the next the house with the roof's tag off, the next a section through it.

Hidden loose faces and edges are not part of scenes. Going to a scene does not make an undo step. Scenes saved by an earlier build of ModelCraft leave what is hidden as it is; click Update to save it into them.

## Export an animation

{{ui:Export animation}}, under the list, plays the scenes from the first to the last, moving the camera smoothly between them, and saves the film as a **WebM** video (two seconds' move and a short pause per scene). It records the view as you see it, at its size on screen, in [presentation view](topic:styles-shadows#presentation-view) (no axes, guides or selection). Press {{key:Esc}} or click the button again to stop without saving. WebM plays in browsers and VLC, and video editors convert it.

For a rendered walkthrough (sky, sun, shadows, materials) at a size you choose, use {{ui:Render video…}} instead: with no animation keys it takes the scenes, in order, as the camera's path. See [Animate the camera and objects](topic:animation).

## Things to know

- A scene's picture is saved in the `.modelcraft` file and adds at most about 20 kB per scene.
- Changing the style or moving the camera after going to a scene does not change the scene until you click Update.
- Scenes are not exported to Collada, OBJ, glTF, STL or IFC.
