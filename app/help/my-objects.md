---
title: Your own objects in ModelCraft
summary: Keep objects in a private list that only you can see, put one into the model as a 3D shape, or save it back out as an object file.
section: tasks
order: 150
keywords: library, my objects, private objects, object file, item.json, put in the model, 3d shape, box, mesh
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

## What {{ui:Put it in the model}} does

The object's 3D shape (a box, or a mesh) becomes one group at the top level of the model, at the place and size the object file gives. Object files are in millimeters; ModelCraft turns them into the model's own units, so a sink 431.8 mm wide is 0.4318 m wide in a model in meters. The group is selected, and one {{ui:Undo}} takes it away. Move, rotate or scale it like any other group.

An object that is only a flat drawing has no 3D shape. Nothing is added, and ModelCraft says so. {{ui:Save the file}} still works for it.

## What {{ui:Save the file}} does

It downloads the object as `<name>.item.json`. Open that file in an app that places objects (CadCraft, BimCraft, PartCraft) under {{ui:Files}} in its Library panel.

## Good to know

- Objects stay on your account, not in the model file you are working on. A group you put in the model is an ordinary group, not a link back to the object.
- {{ui:Sign out of the library}} forgets the sign-in in this browser tab.
- Objects kept in one app are there in every app that has My objects.
