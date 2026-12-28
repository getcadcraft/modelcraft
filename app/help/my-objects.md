---
title: Your own objects in ModelCraft
summary: Keep objects in a private list that only you can see, sort them into folders, put one into the model or drag it onto the view, keep a folder on this computer for offline use, or save one out as an object file.
section: tasks
order: 150
keywords: library, my objects, folders, drag into the model, offline, keep on this computer, private objects, object file, item.json, put in the model, 3d shape, box, mesh, library folder, shared folder, synced folder, no sign-in
---

## What you'll do

My objects is your own list of Library objects. Only you (and staff, for takedowns) can see it. ModelCraft lists them and keeps them for you; {{ui:Put it in the model}} adds one to the model, and {{ui:Save the file}} gives one back as an object file that another app's Library takes.

## Steps

1. Open {{ui:Edit}}, then {{ui:More}}, then {{ui:My objects}}. In a menu-bar style it is in the {{ui:Edit}} menu (the {{ui:Select}} menu in the Modeler style); in the Beginner style it is on the {{ui:Edit}} tab.
2. If it asks, choose {{ui:Sign in to the library}} and approve the sign-in in the window that opens. The sign-in lasts for this browser session.
3. To add an object, choose {{ui:Keep a file}} and pick an object file (`.json`, the file an object is saved as in the Library). Pick several at once to keep them together.
4. Search by name, maker or model, and read the object's drawing, maker, model and version on its card.
5. Choose {{ui:Put it in the model}} or {{ui:Save the file}} on a card.
6. To take an object out of the list, choose {{ui:Remove}} and confirm. The number above the list shows how many you keep.

## Folders

Sort your objects into folders, up to four levels deep.

1. Choose {{ui:New folder}} and type a name (1 to 40 characters, no "/"). Choose the plus button on a folder to make one inside it.
2. Drag an object, or a whole folder, onto a folder row to move it there. Drop on {{ui:All objects (top level)}} to take it out of its folder. If you would rather not drag, use {{ui:Move to}} on the card.
3. {{ui:Rename}} changes a folder's name. {{ui:Remove folder}} removes the folder only: its objects move up one level and none are deleted.
4. Search looks through every folder and shows where each match is.

Folders are saved on your account, so the same folders show in every app that has My objects. An empty folder is only a name kept in this browser until it holds an object.

## Drag an object into the view

Drag a card out of the list and drop it on the 3D view. The panel steps aside while you drag. The object lands on the face under the pointer, standing on its base, or on the ground when nothing is under the pointer. It is one group, selected, and one {{ui:Undo}} takes it away. If you let go somewhere else, the panel comes back. {{ui:Put it in the model}} still works as before.

## Keep a folder on this computer

On a folder, choose {{ui:Keep on this computer}}. ModelCraft stores the object files of that folder, and the folders inside it, in this browser. A mark shows next to the folder with the room it takes. This changes nothing on your account.

- With no connection, the list shows the folders you kept, and {{ui:Put it in the model}} and {{ui:Save the file}} work for them. Moving, renaming and removing wait until you are back online.
- {{ui:Refresh}} (online) fetches the folder again and brings in changes.
- {{ui:Stop keeping}} deletes the stored copy and frees the room.
- If the browser has no room, or refuses to store files (a private window, or storage turned off), ModelCraft says so and stores nothing.
- The copy is in this browser on this computer only. To use it you still sign in to the library in the tab first; clear the browser's site data, or choose {{ui:Stop keeping}}, to remove it.

## What {{ui:Put it in the model}} does

The object's 3D shape (a box, or a mesh) becomes one group at the top level of the model, at the place and size the object file gives. Object files are in millimeters; ModelCraft turns them into the model's own units, so a sink 431.8 mm wide is 0.4318 m wide in a model in meters. The group is selected, and one {{ui:Undo}} takes it away. Move, rotate or scale it like any other group.

An object that is only a flat drawing has no 3D shape. Nothing is added, and ModelCraft says so. {{ui:Save the file}} still works for it.

## What {{ui:Save the file}} does

It downloads the object as `<name>.item.json`. Open that file in an app that places objects (CadCraft, BimCraft, PartCraft) under {{ui:Files}} in its Library panel.

## A library folder, with no sign-in

ModelCraft can also keep your own objects as files in a folder you choose, with no sign-in. Put the folder somewhere a sync program or a shared drive already copies, and your other computers see the same objects. This works in Chromium-based browsers (Chrome, Edge) and in the desktop app; where a browser cannot open a folder, the button is not shown.

1. In {{ui:My objects}}, choose {{ui:Choose a library folder…}} and pick the folder. Its objects are listed at once, under the folder's name, with its own folders up to four levels.
2. Use, search, {{ui:Save the file}}, {{ui:Move to}}, dragging onto a folder, {{ui:New folder}}, {{ui:Rename}} and {{ui:Remove folder}} work as they do for account objects. Here the folders are real folders, and {{ui:Remove}} on a card deletes that file (it asks first).
3. {{ui:Keep a file}} writes the object into the folder, named after the object. It never writes over a file: a second one is named `name (2).item.json`.
4. {{ui:Refresh}} reads the folder again; it is also read each time the panel opens.
5. The folder is remembered in this browser. On a later visit the browser may ask for permission again: choose the folder's line once. {{ui:Stop using this folder}} forgets it and deletes nothing.

With the folder open and the library signed in, both lists show, each card is marked {{ui:Folder}} or {{ui:Account}}, and {{ui:Keep a file}} asks where to keep it.

Know what the folder does and does not do:

- A sync program copies the folder; the panel itself does not sync anything.
- When two computers change the same object at once, the sync program leaves a second copy. It is listed with the mark {{ui:a copy left by a sync program}}; nothing is merged or deleted for you.
- Up to 2,000 objects are listed and a file may be up to 2 MB. Files beyond that are counted as not listed, and other `.json` files are counted as skipped. They are left as they are.
- Anyone who can open the folder can read and change the files in it.
- Renaming or removing a folder here moves the object files only. Other files stay where they are, and the panel says how many folders stayed. In the desktop app, a folder left empty is not listed.
- {{ui:Keep on this computer}} belongs to account folders only; it is not offered for the folder you chose.
- Each app remembers its own folder. Choose the same one in another app to see the same objects there.

## Good to know

- Account objects stay on your account, not in the model file you are working on. A group you put in the model is an ordinary group, not a link back to the object.
- {{ui:Sign out of the library}} forgets the sign-in in this browser tab.
- Account objects kept in one app are there in every app that has My objects.
- To keep a selection of this model for use again, and to place ready shapes, letters and starter models, see [Shapes](topic:shapes).
