---
title: Swept solid: the space a solid passes through
summary: Slide a solid along a line or turn it about an axis, and get one new solid of all the space it passes through.
section: tasks
order: 47
keywords: swept solid, sweep, swept volume, slide, turn, swing, rotate, clearance, door swing, drawer, lever, space needed, interference, envelope of motion
---

**Swept solid** takes one solid, moves it, and makes a new solid of every place it was on the way. Use it for the room a cabinet door, a drawer or a lever needs: check it against what is beside it, or subtract it from a neighbor.

The command is in the {{ui:Solids}} menu in the {{ui:Organize}} group: {{ui:Swept solid…}} (or search for sweep, swing or clearance). In the PRO-cad1 Ribbon layout it is {{ui:Swept solid}} on the {{ui:More tools}} tab, in the {{ui:Edit}} panel (scroll the ribbon to the right if it is out of sight). This command is in the lab build. Select **one** solid first: a group or component whose faces close a volume. The window stays beside the view, so you can still look around.

## Slide

1. Set {{ui:Move}} to {{ui:Slide}}.
2. Type how far to move it {{ui:Along X}}, {{ui:Along Y}} and {{ui:Along Z}}, or choose {{ui:From two points}} and click where the move starts and where it ends.
3. Check the volume and the dashed outline of the end position, then {{ui:Make}}.

For example, a cube of 20 mm slid 30 mm along X gives a block 50 × 20 × 20 mm.

## Turn

1. Set {{ui:Move}} to {{ui:Turn}}.
2. Choose the {{ui:Axis}}: {{ui:Along Z}}, {{ui:Along X}} or {{ui:Along Y}} through the point in {{ui:Through X}}, {{ui:Through Y}} and {{ui:Through Z}} (the window starts at the solid's lowest corner), or {{ui:Two picked points}} and {{ui:Pick two points}}, for example along a hinge.
3. Type the {{ui:Angle (degrees)}}, up to a full turn (a larger number counts as a full turn). A negative angle turns the other way.
4. {{ui:Make}}.

Typed lengths and coordinates use the axes of the group you are editing. {{ui:Cancel}} or {{key:Esc}} closes the window and makes nothing; while you are picking points, {{key:Esc}} stops the picking first.

## How close a turn is

The result is made of **flat facets**. A slide of a faceted solid needs no steps. A turn is made from small equal steps, and the window says how many, how far the result may lie **inside** the true swept space (curves cut short) and how far **outside** it. {{ui:Largest gap}} starts at 0.1 mm (0.004" when the model is in feet or inches); type a smaller one, down to 0.001 mm, for more steps and a closer result. A turn has at most 360 steps, so on a very large solid read the figures the window gives, which are the ones really reached. For a clearance check, allow for the inside figure. Corners are also tidied by a few thousandths of a millimeter.

## What you get

- A new solid named "Swept" and the original's name. The original stays where it was.
- One undo step: {{key:Ctrl+Z}} removes the new solid.
- It is an ordinary solid: it is saved with the model, and {{ui:Subtract}}, {{ui:Union}} and the 3D printing tools work with it.
- A group made of several solids is swept as the space they fill together.
- A very fine result (more than 20,000 triangles, mostly from turning curved shapes) is kept as a **mesh** instead, and the status line says so.

## Refused

An open shape (a face missing), a distance or angle of zero, two axis points in the same place, and a solid of more than 60,000 triangles (simplify it first). Large or curved solids can take several seconds, and the window does not respond while it works.

## Not made

Sweeping along a curve, true curved faces, and a result that follows the original when you change it later.

See also [Solid tools](topic:solids).
