---
title: Components that stretch
summary: Make one copy of a component wider, deeper or taller while its parts keep their sizes: a longer table with the same legs, a taller bookshelf with its shelves spread out, a railing whose posts repeat.
section: tasks
order: 41
keywords: protected zone, keep size, scale, hole, dynamic component, stretch, resize component, parametric, named sizes, repeat, array, legs, shelves, railing, rules, variables
---

Scaling a component makes everything in it bigger, legs and rails too. **Stretch this copy** changes a component's width, depth or height while each part follows a rule: a table top grows, its legs keep their thickness and stay at the ends.

It works on components made of parts, that is, groups or components inside the component, as every [starter library](topic:starter) thing is.

## Protected zones: keep a region's size while scaling

A protected zone is a box you draw round a part of an object that must not change size, for example a screw hole in a plate. The rest of the object is scaled as usual.

1. Draw a box round the region, high and wide enough to hold all of it.
2. Select the box and make it a group.
3. With the group selected, tick {{ui:Keep this region's size}} under {{ui:Protected zone}} in {{ui:Entity info}}.
4. Select the object and scale it with the {{ui:Scale}} tool (drag a grip, or type a factor) or with {{ui:Scale by factors}}.

What is inside the box moves as one block, by where the middle of the box goes, so a hole stays round and keeps its diameter. The box moves along and keeps its size. Untick the box to scale everything again. One {{ui:Undo}} takes a scale back, and the zone is saved with the file.

- Edges that cross the box are cut where they cross it, and a face that would no longer be flat is split into triangles. The area between the box and the rest of the object is what stretches.
- The box is measured along the axes of the open group. It can be hidden and still works. A zone that the object does not reach changes nothing.
- Nothing is scaled, and a message says why, when zones overlap or touch, when the object would shrink into a zone, or when a zone reaches a mesh or a shape worked out from another object.
- Scaling a group or component with a zone changes its own shape; other copies of a component stay as they were.
- Selecting only the zone's box and scaling it resizes the zone.

## Stretch a copy

1. Select the component.
2. In {{ui:Entity info}}, click {{ui:Stretch this copy…}}.
3. Type the new {{ui:Width (red)}}, {{ui:Depth (green)}} and {{ui:Height (blue)}}, and click {{ui:Stretch}}.

Only that copy changes: it becomes a component of its own, which remembers the original it came from. Stretch it again at any time, and it is worked out afresh from the original, so nothing drifts. Other copies of the original stay as they were.

## The rules

Open the component (double-click it) and select one of its parts. {{ui:Entity info}} shows {{ui:When the component stretches}}, with a rule along red, green and blue:

| Rule | What the part does | For example |
|---|---|---|
| {{ui:Stretch}} | Grows with the component; its distances to both sides stay | A table top |
| {{ui:Stay at the start}} / {{ui:Stay at the end}} | Keeps its size and its distance to that side | Legs |
| {{ui:Move in proportion}} | Keeps its size; its middle moves in proportion | Shelves, a door handle |
| {{ui:Scale in proportion}} | Its place and size both in proportion | The steps of a stair |
| {{ui:Repeat}} | Copies of it, every so often ({{ui:Every}}), from where it starts to the far side | The posts of a railing |

{{ui:Automatic}} (the start) works one out and shows which: {{ui:Stretch}} when the part spans the component, {{ui:Move in proportion}} when it sits about in the middle, otherwise it stays at the side it is nearer to.

## Things to know

- The parts' own shapes are shared, so a stretched copy is light. Editing a part changes it in every copy.
- A stretched copy does not follow later changes to the original's rules or layout: stretch it again to bring them in.
- Faces drawn loose in the component (not in a part) keep their size; make them a part to have them follow.
- Rules and what each copy was stretched from are saved in the ModelCraft file.
