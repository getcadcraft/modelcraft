---
title: What's new in 0.11 (earlier)
summary: Importing big glTF and OBJ models no longer freezes the page, autosave writes only the change, Push/Pull says what it touches, and Ctrl copies while rotating.
section: start
order: 6
keywords: whats new 0.11, earlier release, whats new, what's new, 0.11, release notes, changelog, changes, version, new features, import, gltf, obj, freeze, big models, autosave, bimcraft element, part links, send to modelcraft, save back to bimcraft, push pull, stopped where it touches, rotate, ctrl copy, snap, move, dock, interface style, icons, theme
---

This is what changed in ModelCraft in CadCraft Studio 0.11, compared with 0.10. It is a small release for this app: big imports and autosave, a BimCraft element round trip, and fixes to Push/Pull and Rotate.

## New

### Big models, faster

Measured on our workstation, on the same files before and after.

- **Imports no longer freeze the page.** The longest freeze went from about 333 ms to 66 to 70 ms on a 10.7 MB glTF, and from about 450 ms to 78 to 84 ms on a 500,000-face OBJ. The whole import takes as long as before.
- **Autosave writes the change, not the model.** After one edit on a 400 MB glTF, the next autosave writes 2,200 bytes instead of 305 MB.

### Working with BimCraft

- **Send a BimCraft element to ModelCraft**, design and check it here, and save it back in step. See [Design a BimCraft element and save it back](topic:bim-element).

## Fixed

- {{ui:Push/pull}} stopped with "stopped where it touches" and did not say what it touches. See [Push and pull faces into solids](topic:push-pull).
- Ctrl did not copy while rotating (it did while moving), and moving would not snap to some points. See [Rotate and scale](topic:rotate-scale).

## In every app

- **One dock manager.** A ribbon set becomes a palette and back, and any tool group docks to an edge of the model, tabs, floats or takes its own window. See [Dock a group of tools beside the drawing, and bring your windows back](common:dock-tool-groups).
- **Arrange by dragging** and save it as your own layout, and each app keeps its own layout. See [Arrange your own layout and save your setups](common:layout-own).
- **Interface style** is the one name in {{ui:Settings}} for the choice of arrangement. See [Pick an interface style](common:interface-styles).
- **The command line** can sit in the status strip, float, take its own window or hide.
- **One set of icons** in every layout, and **sun and moon** buttons for the light and dark theme. See [One set of icons in every layout](common:icons-one-set) and [Light and dark: the sun and the moon](common:theme-light-dark).
- A menu or pop-up no longer falls off an edge of its panel or the window.

## Said plainly

- The total import time did not drop; only the longest freeze did.
- The first autosave of a big model still writes the whole file; only the saves after it write just the change.
- The new tools were checked by automated tests in a browser, not yet by a person on a real project.
- Languages beyond English are machine drafts, and some words new in 0.11 are still English only.

For the version before this one, see [What's new in 0.10](topic:whats-new-0-10).
