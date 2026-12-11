---
title: Name your sizes with variables
summary: Set a size such as shelf = 18mm once, then type its name in the value box and size fields, for example =width-2*shelf.
section: reference
order: 41
keywords: variables, parameters, named size, name a value, formula, equals, =width, csv, shelf, value box, calculation, reuse a size
---

Variables are in the lab build.

A variable is a size with a name. A cabinet maker sets `shelf` to 18 mm and `width` to 900 mm once, then types `=width-2*shelf` while drawing each inner panel.

## Worked example: a shelf board from three sizes

The inner shelf of a 900 mm wide bookcase with 18 mm sides, in a millimeter model.

1. Open {{ui:Variables…}} and add `width` = `900mm`, `shelf` = `18mm` and `depth` = `300mm`.
2. Choose {{ui:Rectangle}} and click the origin. Move the pointer out across the ground between the red and green axes, type `=width-2*shelf,depth` and, when the line beside the box reads 864 mm, 300 mm, press {{key:Enter}}.
3. Choose {{ui:Push/pull}}, click the face, pull it up a little, type `=shelf` and press {{key:Enter}}. The board is 864 mm × 300 mm × 18 mm.

## Add a variable

1. Choose {{ui:Model}} › {{ui:Variables…}}. In the PRO-cad1 Ribbon layout it is on the {{ui:More tools}} tab, under {{ui:Organize}}. In a menu-bar layout it is in the {{ui:Tools}} or {{ui:Object}} menu.
2. Type a name and a value, then press {{key:Enter}} or {{ui:Add}}.

A value is a length (`2.4m`, `6 1/2"`), a plain number (`3`), or a calculation that may use other variables (`width/2`). The panel shows what each one works out to, and what you last typed that used it since you opened the page. The panel stays open while you draw.

**Names** are letters (in any alphabet), digits and `_`, not starting with a digit. Capitals do not matter. A name that would be read as something else is refused: a unit such as `m`, `mm`, `ft` or `in`, `x3`, `e3`, or `abs`, `round`, `ceil` and `floor`.

A number with no unit is read in the model's unit when it is used as a length, so it changes meaning if you change the unit. Give lengths a unit.

## Use it

Type the name where a length goes, in the value box or a length field: `=width/2`. See [Variables in the value box](topic:value-box#variables). A length times a number is a length; two lengths multiplied are an area and are refused.

## Change, rename, delete

Edit the name or the value in the list, or press the × on a row. This changes **nothing already drawn**: each size was worked out when you typed it. A rename also rewrites the name inside other variables' values. A value that would make a loop (`width` using `half`, which uses `width`) is refused. If you delete a variable that others use, they show that it is missing. {{ui:Undo}} takes a change back.

## CSV

{{ui:Copy as CSV}} copies one `name,value` line for each variable. {{ui:Paste from CSV}} opens a box: paste lines (from a spreadsheet too) and choose {{ui:Add these}}. New names are added, known ones get the new value, and lines that cannot be used are listed with the reason.

Variables are saved with the model. They are not shared between models.
