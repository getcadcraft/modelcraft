---
title: Exact Solids: Booleans and fillets on exact solids
summary: Switch the Exact Solids add-on on and the solid tools of the Surfaces panel run through one kernel contract. Booleans are exact where the surfaces allow it, and fillets with corner blends, chamfers and shells come from the SMLib engine as exact named faces. What is exact, what is not, and what is refused.
section: start
order: 1
keywords: exact solids, exact kernel, solid kernel, surfaces, solids, union, subtract, intersect, fillet, corner blend, chamfer, shell, smlib, add-on
---

## What it is

The Surfaces panel has a Solids group: Box, Cylinder, Sphere, Union, Subtract, Intersect, two fillets and Thicken. Exact Solids is an add-on for those tools. It is free and it is off until you add it and switch it on in {{ui:Settings}} › {{ui:Add-ons}} › {{ui:Exact Solids}}. Switched off again, the panel works as it did.

It comes with two engines; you do not add them yourself. The CadCraft solid engine does the Booleans. The SMLib engine makes fillets with corner blends, chamfers and shells; it is fetched when you start one of those for the first time, not when the page opens.

## What changes

- {{ui:Union}}, {{ui:Subtract}} and {{ui:Intersect}} go through the kernel contract. On planes, cylinders, cones, spheres and tori the result is exact where the engine has a form for the meeting curve: the new edges are true lines, circles and ellipses, and the volume is computed from the surfaces. Where it has none (two cones that do not share an axis, most cuts through a torus, surfaces that only touch), the Boolean is done on triangles as before and the line says approximate.
- {{ui:Fillet between faces}} and {{ui:Fillet several edges}} are made by the SMLib engine. Edges that meet get a true corner blend, and the result comes back as exact faces with names such as fillet.fillet and fillet.corner.
- While the add-on is on, the panel has an {{ui:Exact Solids}} group with two buttons: {{ui:Chamfer edges (Exact Solids)}} and {{ui:Shell (Exact Solids)}}. Pick the faces first: two faces for each edge to chamfer, or for a shell the faces to open. Both are made by the SMLib engine. With the add-on off, the group is not there.

## Where exact stops

Where two rounds meet at a corner whose third edge is sharp, the SMLib engine fits the meeting curve. Such a result cannot come back as exact faces, so the fillet is made by the CadCraft engine's own fillet instead, and the status line says so.

A chamfer or a shell the SMLib engine refuses is not made, and the status line says why.

A solid must be exact to start with: one made by the Solids group's own tools is, one made from free-form surfaces is not.

The model's own solids (Push/Pull, the Solid tools on groups) are not changed by this add-on. Bake still makes a mesh group from a Surfaces solid.
