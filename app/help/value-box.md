---
title: Type exact sizes in the value box
summary: Every way to type lengths, sizes, points, offsets, angles, sides and copies, and how units and bare numbers are read.
section: reference
order: 40
keywords: value box, measurements box, vcb, type, exact, dimension, length, units, feet, inches, metric, millimeters, coordinates, offset, array, sides, angle, decimal comma, typed center, rotate about a typed point
---

The value box sits in the status bar at the bottom, with a label that changes with the tool. While you work it shows the live size; at any moment you can type an exact one.

## How to type

1. Start the action with a click (the first corner, the face, the point to move from).
2. Type. You don't need to click the value box: a digit or one of `. , - ' " [ < ( = * /` sends your typing there.
3. Press {{key:Enter}}.

Press {{key:Esc}} in the value box to clear it and go back to the view. On a touch screen, tap the value box to bring up the keyboard.

In a narrow window, on a phone and in the {{ui:Focus}} style the status bar is folded away. The value box then comes up at the bottom of the view as soon as you type a size, and goes away after {{key:Enter}} or {{key:Esc}}. If ModelCraft has something to say about the value, the message stays until your next click or key. {{ui:Status}} in the bar at the bottom of a narrow window shows the whole status bar.

If ModelCraft cannot read what you typed, the status bar says "Type a length such as 3m, 10'6" or 4m,3m." If the tool cannot use it, it says "That did not work: …" with the reason.

## Lengths

| Type | Means |
|---|---|
| `3m` `320cm` `3200mm` | Meters, centimeters, millimeters |
| `10'` `10ft` `10 feet` | Feet |
| `6"` `6in` `6 inches` | Inches |
| `10'6"` `10' 6"` `10'-6 1/2"` | Feet and inches, with a fraction |
| `6 1/2"` `6-1/2"` `3/4"` | Inches with a fraction |
| `1.5ft` `.5m` | Decimals with a unit |
| `120` | A bare number, in the model's unit |

**A bare number uses the model's unit**, as shown in the picker at the bottom right: inches in a feet-and-inches model (so `120` is 10 feet), millimeters in a millimeter model, and so on. Typing a unit always wins, whatever the model's unit. Curly quotes and prime marks (’ ” ′ ″) are read as feet and inches too.

:::warning
A **period** is always a decimal mark: `2.5m`. In a language that writes decimals with a comma, a single number typed with one comma is a decimal too: `2,5` is 2.5, and two values are then separated by a semicolon, `4;3`. In other languages a comma separates two values, so `2,5` means 2 and 5. See [A decimal comma](topic:value-box#a-decimal-comma).
:::

## A decimal comma

When ModelCraft runs in a language that writes decimals with a comma, a single number typed with one comma is read as a decimal, in the value box and in the other boxes that take a size, an angle or a factor: `2,5` is 2.5, `2,5m` is 2.5 m and `=2,5` is 2.5.

| Type | Means |
|---|---|
| `2,5` | 2.5 |
| `4;3` or `4, 3` | Two values |
| `2,5m;1,2m` | 2.5 m and 1.2 m |
| `[1,5;0;3]` | A point |

- Where one box takes several values, a semicolon separates them, and the box says so. A comma followed by a space separates them too.
- In a sum or a formula, write decimals with a period: `2.5+1`. There a comma still separates values or the arguments of a function, so `2,5+1` is two values.
- A value made of two numbers, such as feet and inches, takes periods: `5' 2.5"`.
- Type numbers without a thousands mark: `1000,5`, not `1.000,5`.
- In the Surfaces points box a line, or a semicolon, is one point. Put spaces between its numbers: `0 0,5 10`.
- A touch screen's number keyboard has no semicolon: tap {{ui:abc}} for letters.
- Shown values do not change. Files, scripts and assistant tools keep the period.

{{ui:Settings}} › {{ui:ModelCraft}} › {{ui:Typing numbers}} switches the rule off. It is on at the start.

In other languages a box for one plain number takes `2,5` as 2.5 too. A price, a volume, a weight, a material scale or the size of a shape is refused when it is typed as `1,000`, which could mean 1000 or 1.000: type it without the comma. The number of copies to scatter may be typed as `1,000`.

## Calculations

Any length can be a calculation: add `+`, subtract `-`, multiply `*`, divide `/`, and use brackets. No calculator needed.

| Type | Means |
|---|---|
| `2.5/3` | A third of 2.5 (in the model's unit) |
| `12'6"+3/4"` | 12' 6 3/4" |
| `(24'-0")/3` | 8' |
| `2*450mm` | 900 mm |
| `4+7/16` | 4 7/16" in a feet-and-inches model |
| `3m-25cm` | 2.75 m |

A bare number is in the model's unit when it is a length (`2.5/3` in a meter model is 0.833 m), and a plain factor when it multiplies or divides one (`2*450mm`). Angles and factors take calculations too: `90/2` is 45°. Two lengths multiplied make an area, not a length, so `2m*3m` is refused.

If ModelCraft can't work it out, the status bar says what is wrong and where, for example "Division by zero (character 4)." A bracket also starts the value box, so you can begin with `(`.

These keep their own meaning: `/3`, `3x` and `*3` after a copy, `24s` for sides, and `/3` with an edge selected (it [divides the edge](topic:divide)).

## Variables

Give a size a name once, then type the name where a length goes (in the lab build). Add them with {{ui:Model}} › {{ui:Variables…}} (see [Name your sizes with variables](topic:variables)).

| Type | With width = 2.4 m and shelf = 18 mm |
|---|---|
| `=width/2` | 1.2 m |
| `width-2*shelf` | 2.364 m |
| `=width/2,shelf*10` | A rectangle 1.2 m by 180 mm |

Letters in the view are tool shortcuts, so start with {{key:=}} (or click the value box first). While you type, a list offers the names that fit: press {{key:Tab}} or click one. The result shows beside the box before you press {{key:Enter}}. A name that does not exist is refused, with the closest one offered.

The same works in the lengths of the {{ui:Entity info}} panel and the stretch sizes. What is drawn does not follow a variable afterwards: the value is worked out once, when you press {{key:Enter}}.

## Per tool

| Tool | Label | Type |
|---|---|---|
| {{ui:Line}} | {{ui:Length}} | A length (toward the pointer), or a point or offset (below) |
| {{ui:Rectangle}} | {{ui:Dimensions}} | Two lengths: `4m,3m`, `12',10'`. A semicolon works too: `4m;3m`, and it is the mark to use with a decimal comma: `2,5m;1,2m` |
| {{ui:Circle}}, {{ui:Polygon}} | {{ui:Sides}}, then {{ui:Radius}} | Before the first click, the number of sides: `12s` or `12` (3 to 999). After it, the radius |
| {{ui:Push/pull}} | {{ui:Distance}} | A length. A negative one goes the other way |
| {{ui:Move}} | {{ui:Distance}} | A length (toward the pointer), or a point or offset. After a copy: `3x`, `*3`, `/3` |
| {{ui:Rotate}} | {{ui:Angle}} | Degrees: `90`, `-45`, `22.5` |
| {{ui:Scale}} | {{ui:Scale}} | A factor above 0: `2`, `0.5`, `1.25` |
| {{ui:Tape}} | {{ui:Offset}} or {{ui:Length}} | A length |
| {{ui:Divide}} | {{ui:Parts}} | How many equal parts: `5`, `5s` or `/5` (2 to 1000). See [Divide an edge or curve into equal parts](topic:divide) |
| {{ui:Loop cut}} | {{ui:Cuts}} | `40%` (a share of the edge), a distance, `3s` (three cuts) or `/4` (four equal parts). See [Add a band of edges with Loop cut](topic:loop-cut) |
| {{ui:Dimension}} | {{ui:Offset}}, then {{ui:Length}} | Where the dimension line goes; right after placing, a new length resizes the model |
| {{ui:Select}} | {{ui:Value}} | With one dimension or edge selected, a new length resizes the model. See [Dimension and resize](topic:dimensions) |

## Points and offsets

For {{ui:Line}} and {{ui:Move}}, after the first click:

- `[x,y,z]` goes to that exact point in the model (in the group's own axes when you are editing inside a group). Example: `[0,0,3m]` is 3 m straight above the origin.
- `<dx,dy,dz>` goes that far from the first point along red, green and blue. Example: `<0,0,10'>` is 10 feet straight up.

Each of the three values can have its own unit: `<12',0,6">`.

For {{ui:Rotate}}, before the first click: `[x,y,z]` is the center of rotation, the same point a click there would give. See [A turning point you type](topic:rotate-scale#a-turning-point-you-type).

## Copies after a move

Right after a copy with {{ui:Move}}:

| Type | Makes |
|---|---|
| `3x` or `*3` | 3 copies in a row at the same spacing |
| `/3` | 3 copies spread evenly from the original to the first copy |

Up to 500 copies. See [Move, copy and make arrays](topic:move-copy#a-row-of-copies).

## Typed lengths need a direction

A single typed length goes the way the pointer is pointing from the first click. If you type right after clicking, before moving at all, there is no direction yet and nothing happens. Move the pointer a little toward where you want to go, then type.

## The model's unit

Change the unit in the picker at the bottom right: {{ui:ft and in}}, in, ft, yd, mi, mil, µm, mm, cm, m or km, as far as they are switched on in {{ui:Settings}} › {{ui:General}} › {{ui:Units}} (the model's own unit is always there). A length typed with any unit's mark is read in that unit. See [Units, typed values and the unit lists](common:unit-lists). It changes how lengths are shown and how bare numbers are read; the model stays the same size. The unit is saved in the file.

How sizes are shown:

| Unit | Lengths | Areas | Volumes |
|---|---|---|---|
| ft and in | `10' 6 1/2"` (to 1/16") | sq ft | cu ft |
| in | `126 1/2"` | sq in | cu in |
| m | `3.2 m` | m² | m³ |
| cm | `320 cm` | cm² | cm³ |
| mm | `3200 mm` | m² from 0.01 m², else mm² | m³ from 0.01 m³, else mm³ |

A volume too small to show that way is written in a smaller unit (cubic feet or inches, cm³ or mm³) or with more decimals, so a small part does not read 0.

A new model starts in feet and inches when the browser's language is set to a US region (and Liberia and Myanmar), and in millimeters everywhere else. A unit starred in {{ui:Settings}} › {{ui:General}} › {{ui:Units}} is used instead, when ModelCraft has it. Or change the picker after {{ui:New}}.
