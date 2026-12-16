---
title: Take a site from CivilCraft
summary: Open the address-to-site file CivilCraft makes and add the buildings and the parcel round it as masses and a site line, only the ones you tick.
section: tasks
order: 101
keywords: site, civilcraft, address, parcel, roads, streets, paths, water, lake, river, park, green areas, neighbouring buildings, masses, context, ccsite, open data, openstreetmap, neighboring buildings
---

CivilCraft can look up an address and save what the open data sources know round it: neighboring buildings, the parcel, and flood, zoning and soil outlines. ModelCraft takes that file as suggestions. Nothing is added until you say so.

## Bring the file in

1. In CivilCraft, send the site to ModelCraft, or save the file (it ends in `.ccsite.json`).
2. In ModelCraft, open or drop the file. A list opens with a tick box for each building and for the parcel.
3. Type a height for the buildings the source gave none for. A line beside each says where its height came from: its number of levels at 3 m each, or the height you typed.
4. Press {{ui:Add the ticked ones}}.

The ticked buildings become extruded masses in one component, and the parcel becomes a line round the site. All of it is one undo step. The address point sits at the origin, in meters east and north of it.

## Roads and paths

When the file holds streets and paths, the list has one more line for them, ticked to start with. They come in as flat surfaces of their width on the ground, together in one component called Roads that you can hide or delete, in the same undo step as the rest. A width the map did not give is estimated from the number of lanes or the kind of road, and the list says how many are.

## Water and green areas

When the file holds water and green areas, the list has a line for each, ticked to start with. They come in flat on the ground as two components, Water (blue) and Green areas (green), with islands and clearings left open. Click the eye beside a component in the Outliner to hide it. They are part of the same undo step as the rest, and they are not drawn on the terrain's height: the model's site is flat.

Flood, zoning and soil outlines are listed for information only; they are not drawn.

The data comes from open sources and carries its attribution at the bottom of the list. Heights that were not given are assumptions, so check them before you rely on them.

## A map under the site

[Put a map under the model](topic:map-under-the-model) lays a street or aerial map from your own tile address under the buildings. The latitude and longitude are filled in from the site file.
