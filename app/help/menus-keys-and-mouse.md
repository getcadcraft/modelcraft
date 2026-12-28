---
title: Menus, keys and mouse
summary: Pick a menu style that matches the modeler you already know, give any command your own key, move commands between menus, and set what the wheel and the middle and right mouse buttons do.
section: reference
order: 6
keywords: menu style, menus, menu bar, toolbar, keyboard shortcuts, hotkeys, keys, key style, keymap, customize, remap, rebind, mouse, wheel, invert, zoom direction, middle button, right button, orbit, pan, export, import, switching, familiar, push-pull, modeler
---

ModelCraft's tools are the same whichever way you reach them. A **menu style** decides where they sit on screen, what they are called there and which keys run them. Choose one in {{ui:Settings}} ({{key:Mod+,}}) › {{ui:ModelCraft}} › {{ui:Menus, keys and mouse}}; the change is immediate, and this browser remembers it.

## The styles

| Style | What you get |
|---|---|
| {{ui:ModelCraft}} | ModelCraft's own toolbar (File, Edit, Camera, the Workspace list, then Draw, Modify and Organize) and its single-letter keys: {{key:L}} line, {{key:R}} rectangle, {{key:P}} push/pull, {{key:M}} move, {{key:Q}} rotate, {{key:S}} scale, {{key:E}} eraser, {{key:O}} orbit. The start. |
| {{ui:Push-pull}} | A menu bar (File, Edit, View, Camera, Draw, Tools, Window) over a row of the main tools, with the same single-letter keys. |
| {{ui:Modeler}} | A header menu bar (File, Edit, View, Select, Add, Object, Mesh) and the keys of mesh modelers: {{key:W}} select, {{key:G}} grab, {{key:R}} rotate and {{key:S}} scale the selection at once ({{key:X}}, {{key:Y}} or {{key:Z}} locks an axis while it moves), {{key:E}} push/pull, {{key:B}} rectangle, {{key:X}} delete, {{key:A}} select all, {{key:Alt+A}} none, {{key:Shift+D}} duplicate, {{key:Mod+G}} group, {{key:H}} hide. The middle button orbits; {{key:Shift}} and the middle button pan, {{key:Mod}} and the middle button zoom; the right button cancels what a tool is doing. |
| {{ui:Beginner}} | A ribbon whose {{ui:Make}} tab is a few big buttons: shapes to drop, holes, move, turn and size, align, {{ui:Group}} (holes cut into the shapes) and the check for 3D printing; every other tool on the {{ui:More tools}} tab. The right button orbits, the middle button pans. See [The Beginner style](topic:beginner). |

The key style you may know from {{ui:Keys}} at the bottom right of the view and from {{ui:Edit}} › {{ui:More}} is the same choice: picking the modeler keys there picks the {{ui:Modeler}} style, and picking the push-pull keys leaves it for the {{ui:ModelCraft}} style. If you had chosen the modeler keys in an older version, ModelCraft opens in the {{ui:Modeler}} style once, by itself.

:::tip
A key that belongs to the push-pull keys but that your style gives another command does nothing, and the status line says where its command went ("In Modeler, Push/pull is E"). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} and the arrows always keep their meaning, numbers go to the value box (in the {{ui:Modeler}} style, {{ui:Views on the number row}} in Settings gives 1, 3, 5, 7 and the period key to the views instead, but never while a tool is busy or a value is being typed, and a digit you bound yourself keeps your command), and while a tool is moving something its own keys win.
:::

## Make it your own

1. Pick the style closest to what you want, then click {{ui:Customize…}}.
2. On {{ui:Keys and menus}}, find a command (the search box helps). {{ui:Add a key}} and press the key. Click a key to take it off.
3. With a menu bar, {{ui:Where it sits}} moves the command to another menu, or to {{ui:Keys only}}.
4. On {{ui:Mouse}}, set the wheel and what the buttons do in the 3D view.
5. Give it a name and click {{ui:Save}}.

Saving a built-in style makes your own copy ("My Modeler"); the built-in one never changes. Your copy reads keys the way the style it started from does: one made from {{ui:Modeler}} keeps the grab, rotate and scale keys working at once.

## Mouse

- **Mouse wheel**: {{ui:Scroll up zooms in}} (the start) or {{ui:Scroll up zooms out}}, and how fast. A trackpad pinch always zooms the way your fingers move.
- **Drag in the 3D view**: {{ui:Each view's own}} keeps ModelCraft's buttons (the middle button orbits, the right button or {{key:Shift}} and the middle button pan). Or set the middle and right buttons to orbit, pan, zoom or nothing; {{key:Shift}} with the button swaps orbit and pan. The left button always belongs to the tool in use.
- **Trackpads**: {{ui:Settings}} › {{ui:ModelCraft}} › {{ui:Scrolling}} still decides whether two fingers orbit (trackpad) or zoom (mouse). See [Orbit, pan and zoom](topic:orbit-pan-zoom).
- **How a drag turns** (in the lab only): upright, free or around the vertical only is chosen under {{ui:Settings}} › {{ui:ModelCraft}}, and **Level view** is in {{ui:Views}}. See [Choose how the view turns](topic:orbit-pan-zoom#choose-how-the-view-turns).

## Take it with you

{{ui:Export}} saves the style in use as a small `.ccinput.json` file; {{ui:Import…}} adds one, from another computer or from a colleague. An imported file can only point at ModelCraft's own commands: anything else in it is left out and counted in the status line. {{ui:Delete this style}} removes one of your own.

### As a plain list

In the lab build, {{ui:Save keys as text}} writes the keys of the style in use as a text file, one line each: `key = command`, for example `Ctrl+Shift+L = Line`. Lines that start with `#` or `;` are comments. Change or add lines, then {{ui:Read keys from text}} says what would be new, what would replace another key, what is the same and which lines are refused, with their line numbers; nothing changes until you press {{ui:Read them}}.

A command named in the file gets exactly the keys the file lists for it (three at most); commands the file does not name keep theirs. A command is matched by the name shown in {{ui:Customize…}} or by its identifier. Keys the browser keeps, such as `Ctrl+W`, are refused. Reading into a built-in style makes your own copy, and {{ui:Undo reading keys}} puts things back until you change the style again. A file holds up to 2,000 lines of 200 characters.

:::note
These settings stay in this browser. {{ui:Use this style in every app}} under the style cards makes every app open in its matching style: {{ui:Push-pull}} goes with the other apps' menu-bar styles. {{ui:Modeler}} has no counterpart in the other apps, so it stays a ModelCraft choice.
:::

Related: [Keys and mouse actions](topic:keyboard) · [ModelCraft settings](topic:settings) · [Coming from other modelers](topic:coming-from)

## For whoever hosts a copy

{{ui:Export settings}} writes the menu style, layout, your own shapes, the hidden shelf tabs and the ModelCraft options to one file (`….modelcraft-settings.json`). It does not carry the printer, the curve quality or keyboard keys. Whoever hosts a copy of ModelCraft can name that file in `host.json` beside the app as the profile people start with, and fix some of its options: the menu style, `layout`, `myShapes`, `hiddenShapeTabs`, `sizeFromMiddle` and the option names inside the file. See [the Beginner style](topic:beginner#for-whoever-hosts-a-copy-hostjson). It is a setting of the copy, not a lock, and the desktop Studio does not read it. The same file can [hide single tools](topic:beginner#tools-the-host-has-hidden); a hidden tool's key still works unless the file says otherwise.
