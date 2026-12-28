---
title: Grow and blades
summary: Grow trees, shrubs, palms and vines from branching rules, and grass or reeds on your own faces, from a seed you can repeat.
section: tasks
order: 64
keywords: grow, tree, plant, shrub, conifer, broadleaf, palm, vine, hedge, lawn, grass, meadow, reeds, blades, planting, landscape, seed, branching
---

**Grow** makes planting inside your model. A plant is a few settings and a **seed** number: the same settings and seed always give the same plant, and the next seed gives another one like it. Change a setting and it grows again.

The {{ui:Grow}} menu is beside the drawing tools: {{ui:Broadleaf}}, {{ui:Conifer}}, {{ui:Shrub}}, {{ui:Palm}}, a vine along a curve, and {{ui:Lawn}}, {{ui:Meadow}} or {{ui:Reeds}} on picked faces.

## A tree

1. Choose {{ui:Grow}} then {{ui:Broadleaf}}. The tree appears on the ground in the middle of the view, picked.
2. In Entity info, type {{ui:Seed}} or press {{ui:Next seed}} until you like its shape.
3. Drag {{ui:Branch angle}}, {{ui:Droop}} and {{ui:Toward light}}; the tree follows while you drag, and each drag is one undo step.
4. Set {{ui:Height}}, {{ui:Trunk radius}}, {{ui:Forking levels}}, {{ui:Branches per fork}} and the leaves.

The wood is one closed skin: branches are joined to the branch they leave. Leaves are flat cards.

Step by step: [a tree](topic:guide-tree) and [ground with grass](topic:guide-terrain-grass).

## A lawn

1. Draw the ground as a face, and pick it (or pick a group, whose upward faces are used).
2. Choose {{ui:Grow}} then {{ui:Lawn on the picked faces}} (or Meadow or Reeds).
3. In Entity info choose {{ui:Density}} Low, Medium or High, or type the number of blades per m². Set blade height and width, {{ui:Bend}} and {{ui:Clumping}}.

The line under the settings counts the blades and triangles. One object holds at most 200,000 blades; for more ground, grow several. Blades keep the shape the faces had when you picked them: if you change the ground, grow them again.

## A hedge

1. Choose {{ui:Grow}} then {{ui:Shrub}}. Set its height, and raise {{ui:Leaves per twig}} until it looks dense.
2. In the Modifiers section add an {{ui:Array}} along the line of the hedge, with a spacing a little less than the shrub's width.
3. To vary the shrubs instead, grow two or three with different seeds and place them in turn.

## A vine

Draw the way it should climb with a line, arc or freehand tool, pick it, then choose {{ui:Grow}} then {{ui:Vine along the picked curve}}. The stem keeps to what you drew.

## Good to know

- A grown object is an ordinary object: move it, copy it, make it a component, or scatter copies of it with the scatter tool.
- It shows in the model view, the live view, Render and exports.
- {{ui:Convert to mesh}} turns it into a mesh you can edit point by point. The settings are then gone.
- There is no wind animation.
- For strands on a mesh, such as an animal's coat or a rug, see [Fur and hair](topic:fur-and-hair).
