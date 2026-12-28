---
title: Get started with ModelCraft
summary: What ModelCraft is for, how to open it, and your first box from a rectangle to a saved model.
section: start
order: 10
keywords: start, first model, begin, tutorial, introduction, box, massing, 3d, push pull, quick start, guided, guide, beginner, new to 3d, list of files, file list, CSV, spreadsheet, file register
---

ModelCraft is a 3D modeler for early design: massing studies, room layouts, quick building forms and the shadows they cast. You draw flat shapes, pull them up into solids, and keep working on them by drawing on their faces. It runs in your web browser, and your models stay on your computer.

If you have used SketchUp, most of what you know carries over: the same tool letters, push/pull, a value box for exact sizes, groups and components. [Coming from other modelers](topic:coming-from) lists what is different.

## Open ModelCraft

1. Open ModelCraft in a current version of Chrome, Edge, Firefox or Safari. See [Browsers and computers](common:browsers).
2. Wait for the 3D view to appear: a light (or dark) area in the middle with a card titled "Start modeling".

The screen has a toolbar along the top, the {{ui:Outliner}} and {{ui:Components}} on the left, the 3D view in the middle, {{ui:Entity info}}, {{ui:Style}} and {{ui:Scenes}} on the right, and a status bar along the bottom with the value box and the units. [The ModelCraft screen](topic:workspace) explains each part.

:::note
ModelCraft needs WebGL, the 3D drawing feature of your browser. If the middle of the screen stays empty and the tools do nothing, see [Troubleshooting](topic:troubleshooting#the-3d-view-is-blank).
:::

**Recent files on the start screen** appear as tiles with a small picture of each file as it looked at its last save; the two buttons beside {{ui:Recent files}} switch to a plain list and back. The pictures stay on this computer, are never sent anywhere, and go when you take a file off the list. {{ui:Add a description}} under a tile or row takes one line of your own words (up to 200 characters); it is kept with that file's entry on this computer only, not written into the file. Files are listed in Chrome, Edge and CadCraft Studio; where saving is a download, the picture goes to the file you opened. Press Enter to keep a description, or Escape to leave it as it was. The start screen shows the six newest files and remembers for each app whether you chose tiles or the list. A file not saved since the pictures arrived shows a plain icon until its next save. In the lab build, {{ui:Sort}} beside the two view buttons puts the files shown in another order: {{ui:Last used}}, {{ui:Name (A to Z)}}, {{ui:Name (Z to A)}} or {{ui:Oldest first}} (numbers in names count as numbers). It changes the order only, never which files are shown; the choice is kept for this app on this computer, and {{ui:Save list}} keeps its own order (every file, newest first). A phone's short start card does not show it. In the lab build, {{ui:Find}} in the same heading narrows the list as you type: a file stays when every word you type is in its name, its folder or its description (capitals and accents do not matter), and the matching letters of the name are marked. It searches all the files of this app that the recent list keeps (up to the twenty), including those past the number shown, in the order {{ui:Sort}} chooses, and a line says how many match. {{key:Esc}} or the × button empties the box, and it starts empty after a reload. It does not look inside files, in the Documents panel or in your account. A phone's short start card does not show it. In the lab build, {{ui:Save list}} under the list saves recent-files.csv, a spreadsheet file with one line for each file of this app in the recent list: name, folder, size in bytes, last changed, last opened, last saved here and your description. It includes the files past those shown, up to the twenty the app keeps, so it is a list of recent files and not of every file in a folder. In a browser the file is downloaded and the folder column is empty; CadCraft Studio asks where to save it. A file saved as a download has no size. Text that a spreadsheet would run as a formula is kept as text, with an apostrophe in front. A phone's short start card does not show the button. Above it, **Open now** names the files open in this window (when there are two or more; a click goes to that one), and **Last session** brings back the files that were open when the app was last closed, with **Reopen all** and a button for each; the browser may ask to allow each file again, a file that is gone says so, and the list is offered once. **Clear the list** empties it too.

## Check the units first

Look at the bottom right corner. The units picker shows what lengths are measured in.

- A new model starts in **feet and inches** when your browser is set to the United States (also Liberia and Myanmar), and in **millimeters** everywhere else.
- To change it, choose another unit in the picker: {{ui:ft and in}}, {{ui:in}}, {{ui:m}}, {{ui:cm}} or {{ui:mm}}. The model itself does not change size; only how lengths are shown and how bare numbers are read.

A number you type without a unit uses the model's unit. In a feet-and-inches model a bare number is **inches**, so `120` means 10 feet.

## Let ModelCraft guide your first model

New to 3D? On the {{ui:Start modeling}} card, click {{ui:Guided first model}} (it is also in {{ui:Views}}). A small card walks you through four steps, from a flat rectangle to a model ready for a 3D printer:

1. Draw a rectangle on the ground.
2. Pull it up into a box.
3. Make the box one object (a group).
4. Check it for 3D printing, then download a 3MF or STL file.

The card watches the model, not the buttons: it moves on when the step is done, however you did it, and goes back a step when you undo. {{ui:Pick the tool}} picks the tool for you. Close it at any time with the {{ui:×}}.

## Draw your first box

1. Press {{key:R}} for the {{ui:Rectangle}} tool, or click {{ui:Rectangle}} in the {{ui:Draw}} group of the toolbar.
2. Click once on the ground near the middle of the view. That is the first corner.
3. Move the pointer away. A rectangle follows it, and the value box at the bottom (labeled {{ui:Dimensions}}) shows its size.
4. Type the size and press {{key:Enter}}: for example `4m,3m`, or `16',12'` in feet and inches. You don't need to click in the value box first; typing a number sends it there.

   You get a flat rectangle on the ground. It is a **face**: a surface with edges around it.

5. Press {{key:P}} for {{ui:Push/pull}}.
6. Click the rectangle, move the pointer up, and click again. Or click the rectangle and type a height, such as `3m` or `10'`, then press {{key:Enter}}.

   The rectangle becomes a box with a top, a bottom and four sides.

7. Press {{key:Space}} to go back to {{ui:Select}}, then click the top of the box. {{ui:Entity info}} on the right shows its area.

:::tip
You can also drag instead of clicking twice: press on the first corner, drag, and release on the second. Both ways work for every drawing tool.
:::

## Look around

- **Orbit:** drag with the middle mouse button (the wheel), or press {{key:O}} and drag with the left button.
- **Pan:** drag with the right button, or with the middle button while you hold {{key:Shift}}.
- **Zoom:** turn the wheel. It zooms toward whatever is under the pointer.
- **See everything:** press {{key:Shift+Z}}, or click {{ui:Extents}}.

On a trackpad or a touch screen the gestures are different. See [Orbit, pan and zoom](topic:orbit-pan-zoom).

## Undo

Press {{key:Mod+Z}} to undo and {{key:Mod+Y}} to redo, or use {{ui:Undo}} and {{ui:Redo}} in the toolbar. ModelCraft remembers the last 200 steps while the model is open. The history is not saved in the file.

## Save your model

1. Click {{ui:Save}} in the {{ui:File}} group, or press {{key:Mod+S}}.
2. The browser downloads a file named after your model, such as `Untitled.modelcraft`. The status bar says where it went: "Saved Untitled.modelcraft to your downloads."

**Saving is a download.** Each save makes a new copy in your downloads folder; it does not overwrite the file you opened. To keep a tidy project folder, move or rename the file there yourself. [Open, save, import and export](topic:files) explains why and what else you can do.

:::warning
ModelCraft does not save on its own. If you close the tab with unsaved changes, the browser asks first ("Leave site?"). Choose to stay, then save.
:::

## Get help

Press {{key:F1}} or click {{ui:Help}} in the app bar to open this help beside the model. It works with no connection. Press {{key:F1}} again, or {{key:Esc}} inside the help, to close it. See [Using this help](common:help).

## Lessons

Press {{ui:Lessons}} in the app bar for short guided lessons. Each step ticks itself off when your model shows it was done, however you did it.

- **Your first model**: draw a rectangle, pull it into a box, group it and check it for printing.
- **Cut a hole**: draw a circle on a face and push it right through.
- **Get ready to print**: run the check for 3D printing, fix or accept what it finds, and save an STL or 3MF file.

Press {{ui:Start}} on a lesson. Tick {{ui:Mentor mode}} to get a {{ui:Give me a hint}} button that names the tool to use and makes its button pulse for three seconds (a step done by clicking in the view has no button). A finished lesson earns a badge. Your progress stays in this browser.

In the lab build, {{ui:Show me}} on the running step draws a pointer from the panel to what to press next, switching to the Model workspace, ribbon tab or menu that holds it when needed. Once the right tool is on, it points at the face to click, or says what to click. It only points: it presses nothing and leaves your model as it is. Any click or key removes it. When the Lessons panel would cover the spot, the panel moves to the other side. When a floating card lies over the button, Show me says so: close the card and press it again. If your system asks for reduced motion, the pointer appears on the target without gliding.

In the lab build, {{ui:Tour of the screen}} shows you where things are on the screen you have. Open it from {{ui:Help}} or from the quiet link on the start card; it never opens by itself. A card and a pointer go to each area in turn: the tools, the 3D view, the outliner, Properties, command search and Help, saying what each is for. A stop that your layout does not show is skipped, so it follows the layout you chose. {{ui:Next}} and {{ui:Back}} step through it, and so do the right and left arrow keys; {{ui:Close}} or Esc ends it. The card stays clear of what it points at and fits a narrow window. It presses nothing and changes no file, setting or Undo step. If your system asks for reduced motion, the pointer appears without gliding.

In the lab build, a first start offers a short card: {{ui:Show me around}} opens it, and its second step, {{ui:Choose your layout}}, draws up to four screen layouts with the one in use selected. Pick one and the app changes at once; going on without a pick keeps what you have. The last step offers the {{ui:Tour of the screen}} for the layout you chose. The first thing you draw closes the card, and on a phone the layout step is left out.

## Where to go next

- [Draw faces with lines, rectangles and circles](topic:draw-faces)
- [Push and pull faces into solids](topic:push-pull)
- [Type exact sizes in the value box](topic:value-box)
- [Every key and mouse action](topic:keyboard)
