---
title: A cabinet with sizes you type
summary: A worked example in the lab build. Draw a small cabinet from four parts, give it a width, a height, a shelf count and a door choice, and make a row of different cabinets from the one component.
section: tasks
order: 71
keywords: component attributes, formulas, options, parametric, dynamic component, cabinet, shelves, sizes, hide, repeat, scale, choices
---

In this example, in the lab build, you make one cabinet component and then make cabinets of any width and height from it. The sides stay 18 mm thick, the shelves fill the space between them, taller cabinets get more shelves, and the door can be taken off. [Components with attributes and formulas](topic:groups-components#components-with-attributes-and-formulas) describes every setting. The steps and pictures use the PRO-cad1 Ribbon layout.

## Draw the four parts

Start a new model and choose {{ui:mm}} in the units picker at the bottom right. If {{ui:Collide}} beside it is on, click it to turn it off: with it on, a moved part stops where it touches another, and these parts must meet and overlap.

Draw each part the same way:

1. Choose {{ui:Rectangle}}, click a corner on the ground, move the pointer toward the red and green axes' positive side, type the two sizes and press {{key:Enter}}.
2. Choose {{ui:Push/pull}}, click the rectangle, move the pointer up, type the height and press {{key:Enter}}.
3. Choose {{ui:Select}}, triple-click the new box, click {{ui:Make group (Shift+G)}} in {{ui:Entity info}} and type the part's name in {{ui:Name}}.
4. Choose {{ui:Move}}, click the box's front left bottom corner (nearest the axis origin), type the point in the table and press {{key:Enter}}. The brackets mean an exact point.

Draw the left side first, with its first corner on the origin, so it needs no move. Draw the others on empty ground.

| Name | Rectangle | Height | Move its corner to |
|---|---|---|---|
| Left side | `18mm,300mm` | `800mm` | (already on the origin) |
| Right side | `18mm,300mm` | `800mm` | `[582mm,0mm,0mm]` |
| Shelf | `564mm,300mm` | `18mm` | `[18mm,0mm,200mm]` |
| Door | `600mm,18mm` | `800mm` | `[0mm,-18mm,0mm]` |

Then press {{key:Mod+A}}, click {{ui:Make component (G)}} in {{ui:Entity info}} and name it `Cabinet`.

## Type the attributes and rules

With the cabinet selected, click {{ui:Attributes…}} in {{ui:Entity info}}.

1. Click {{ui:Add size attributes}}. It adds width, depth and height with the sizes the cabinet has now.
2. Click {{ui:Add attribute}} three times and fill in:

| Name | Kind | Value | Choices |
|---|---|---|---|
| `shelves` | {{ui:Number}} | `floor(height / 400mm)` | |
| `doors` | {{ui:Choice}} | `one` | `one, none` |
| `finish` | {{ui:Choice}} | `white` | `white, oak` |

3. Under {{ui:Rules for the parts}}, click {{ui:Add rule}} for each line:

| Part | Rule sets | Formula |
|---|---|---|
| Right side | Position along red | `width - 18mm` |
| Shelf | Size along red | `width - 36mm` |
| Shelf | Position along blue | `(height - 18mm) / (shelves + 1)` |
| Shelf | Copies along blue | `shelves` |
| Shelf | Spacing along blue | `(height - 18mm) / (shelves + 1)` |
| Door | Size along red | `width` |
| Door | Hidden when | `doors = none` |
| Door | Color or material | `finish = oak ? #b08050 : #ffffff` |

4. Click {{ui:Apply}}. There are now two shelves, evenly spaced, and {{ui:Options…}} appears in {{ui:Entity info}}. A formula that cannot be read is named under the table and nothing changes.

## Give it other sizes

Click {{ui:Options…}}, type `900` for the width and `2000` for the height, choose `none` for the doors and click {{ui:Apply}}. The cabinet now has five shelves, each 864 mm wide, and its sides are still 18 mm thick.

## Pull it wider with Scale

With one cabinet selected, choose {{ui:Scale}}, click the small square in the middle of its red (width) side, move the pointer outward and click. The width attribute changes and the parts are made again, so the boards keep their thickness. {{key:Mod+Z}} puts the old width back.

## Make a row of cabinets

Copy the cabinet with {{ui:Move}} and {{key:Ctrl}} (see [Move and copy](topic:move-copy)), then give each copy its own {{ui:Options…}}: a narrow tall one with an oak door, a low wide open one, and so on. They are all the same component. If you later change a rule in {{ui:Attributes…}}, every copy is made again with its own values.

To use the cabinet in another model, copy and paste it, or keep it under **My shapes** on the [Shapes](topic:shapes) shelf.
