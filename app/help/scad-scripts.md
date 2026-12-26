---
title: .scad scripts
summary: Open a .scad script as one component whose values at the top become fields in Entity info, and change them to run the script again.
section: tasks
order: 71
keywords: scad, script, parametric, parameters, variables, fields, entity info, include, use, minkowski, import, zip, edit script
---

A **.scad script** is a short text file that describes a solid with code: `cube`, `cylinder`, `difference` and so on, with numbers at the top that set its size. ModelCraft runs the script with its own reader (millimeters, Z up) and keeps the script with the shape, so you can change those numbers later.

## Open a script

1. Choose {{ui:Import}} and pick the `.scad` file, or drop it on the view.
2. The script comes in as **one component**, selected, at the origin. A script that makes several objects is still one component.
3. Open {{ui:Entity info}}. The values at the top of the script are fields.

## The values become fields

ModelCraft reads the plain assignments at the top of the file, before the first `module` or `function`:

```
// Width of the box
width = 40; // [10:100]
lid = true;
/* [Style] */
style = "round"; // [round, square]
/* [Hidden] */
secret = 3;
```

- A number with `// [10:100]` (or `// [10:5:100]`, with a step) is a **slider and a box**. Without a comment it is a box.
- `true` or `false` is a **tick**.
- A comment such as `// [round, square]` or `// [1:Small, 2:Large]` makes a **list**; the word after the colon is what you see.
- Text in quotes is a text box. A list of up to four numbers, `[1, 2, 3]`, is a box of numbers separated by commas or semicolons (with a decimal comma, use semicolons: `1,5; 2; 3`).
- A comment line directly above gives the **label**; without one the name is used.
- `/* [Style] */` starts a **group** with that heading. Everything after `/* [Hidden] */` is not shown.
- A value that is worked out from others (`depth = width * 2;`) is not a field. At most 60 fields are shown.

## Change a value

Change a field and the script runs again. The fields are off while it runs, and the status line says when it is done. The shape is rebuilt where it stood; its color, place, scale and modifiers stay. It is **one undo step**: {{ui:Undo}} brings back the old value and shape.

All copies of the component share one definition, so they change together. Use {{ui:Make unique}} to change one copy alone.

If the script cannot run (for example a typing mistake), the message names the line and the shape stays as it was.

## Edit script

{{ui:Edit script}} opens the text of the script in a box. Change it and choose {{ui:Run}} to build the shape again, or {{ui:Cancel}}. The fields follow the new text. Edits you made by hand to the faces are replaced.

## Several files

A script can use other files with `include <parts.scad>` (its statements run in place) or `use <parts.scad>` (only its modules and functions are taken). Pick the files together when you choose {{ui:Import}}, or put them in a `.zip`: the script that the others include is the main file; if that is not clear, the first one picked is. The message says which. A file that was not given is named and skipped; the rest still builds. Files nest up to 8 deep, and a file that includes itself is refused.

`minkowski()` of shapes that are all convex (a cube and a sphere, for example) is worked out exactly: a 10 mm cube and a sphere of radius 2 give a rounded cube 14 mm across.

## What does not run

`text()`, `import()`, `surface()`, `projection()` and `resize()` are skipped and named in the message. A `minkowski()` of a shape that is not convex is read as a union. `color()` is not applied. A script longer than 200 kB comes in as plain geometry, without fields. A script that runs for more than 20 seconds or 3 million steps is stopped.

## Things to know

- The script is kept in the saved file, so the fields are there when you open it. An older ModelCraft still opens the file and shows the shape; it does not show the fields.
- Number fields run the script when you leave the box or press Enter, and a slider when you let go.
- Other formats: see [File formats in detail](topic:formats) and [Groups and components](topic:groups-components).
