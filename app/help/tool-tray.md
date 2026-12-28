---
title: Make a tool tray
summary: Make a tray with a pocket for each tool from a drawing or a photo, add grip recesses, and change the tray later.
section: tasks
order: 106
keywords: tool tray, tool insert, shadow board, pocket, grip recess, finger recess, drawer organizer, photo of tools, svg, grid block, 3d print
---

In this walkthrough you make a tray with a pocket for a screwdriver, a wrench and a hex key, then loosen the fit. It uses a small drawing, so your result matches the pictures. {{ui:Tool tray…}} is in the {{ui:Tools}} and {{ui:Add}} menus and on the {{ui:More tools}} ribbon tab. It is in the lab only for now.

Designer is responsible for confirming values.

## Save the practice drawing

Copy these lines into a plain text editor and save the file as `tools.svg`. The drawing is in millimeters.

```
<svg xmlns="http://www.w3.org/2000/svg" width="200mm" height="140mm" viewBox="0 0 200 140">
  <path d="M22 14 H86 L92 23 H180 V31 H92 L86 40 H22 Q10 40 10 27 Q10 14 22 14 Z"/>
  <path d="M14 58 L30 55 L44 66 H146 L160 55 L176 58 L162 68 V76 L176 86 L160 89 L146 78 H44 L30 89 L14 86 L28 76 V68 Z"/>
  <path d="M20 104 H112 V112 H30 V134 H20 Z"/>
</svg>
```

## Bring in the outlines

1. Open {{ui:Tool tray…}}.
2. Under {{ui:Source}}, choose {{ui:SVG drawing}}.
3. Choose `tools.svg`. The message reads that three outlines were found, and each shape appears on the tray top with its grip recess. It also says that Tool 3 does not fit yet, because the starting tray is too narrow for all three.

## Arrange and size the tray

1. Set {{ui:Width}} to 170 mm, which is more room than the tools need.
2. Set {{ui:Pocket depth}} to 12 mm. Leave {{ui:Clearance}} at 0.5 mm, which is the room around each tool.
3. Click {{ui:Arrange}}. The tools are packed with the {{ui:Gap between tools}} between them, and no pocket is red.
4. Click {{ui:Fit tray to tools}}. The tray's length and width change to hold the arrangement.
5. To move one tool, drag it in the preview. Turn it with the blue handle. Drag a white dot to move that tool's grip recess along the outline.

## Make the tray

1. Click {{ui:Make tray}}. The window closes and the tray is in the model as one closed solid.
2. Orbit to look into the pockets. Each pocket is 12 mm deep, and each recess reaches the pocket floor so a finger gets under the tool.

## Change the fit later

1. Select the tray. {{ui:Entity info}} shows {{ui:Change settings}}.
2. Click {{ui:Change settings}}. The window opens with your tools and sizes.
3. Set {{ui:Clearance}} to 1 mm and click {{ui:Update}}. Each pocket grows by 0.5 mm all round and the tray stays where it is.
4. If you prefer the old fit, {{ui:Undo}} once brings it back.

## Use your own tools

Lay your tools on a sheet of white paper, hold the camera square over the sheet and use light from above. Choose {{ui:Photo on paper}} as the {{ui:Source}}, pick the {{ui:Paper size}}, then choose the photo. The paper gives the scale at the paper's height, so a tall tool comes out larger than it is. Check a pocket against the real tool before you print the whole tray.

## Good to know

- A pocket that is too deep, reaches past the edge or runs into another pocket is refused, with the tool's name. When a tool does not fit, make the tray larger and click {{ui:Arrange}} again before {{ui:Fit tray to tools}}.
- The photo itself is not kept in the model. To trace it again, choose it again.
- A tray made as a {{ui:Grid block}} can have magnet or screw holes under its feet, with the sizes of the storage bin: choose them in {{ui:Holes in the feet}}. See [The tray and its pockets](topic:grid-bin-and-baseplate#tool-tray).
- All the settings, the photo tips and the grid block that sits on a baseplate are in [Tool tray](topic:grid-bin-and-baseplate#tool-tray).
- To check the solid before printing, see [Supports, wall thickness, hollowing and repair](topic:print-tools).
