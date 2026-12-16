---
title: Put a map under the model
summary: Lay a square of street or aerial map on the ground at true size, north up, from a tile address of your own.
section: tasks
order: 102
keywords: map, basemap, base map, map under, underlay, aerial, satellite, street map, tiles, tile server, xyz, latitude, longitude, location, context, neighbors, neighbours, roofs, streets, site, credit, attribution, offline
---

{{ui:Edit}} › {{ui:More}} › {{ui:Map under the model…}} puts a flat square of map under your design, so you see the street and the neighbors' roofs at true size and the right way round.

## Place the map

1. Type the latitude and longitude of the model's origin, in degrees (north and east are positive). When the model holds a [site from CivilCraft](topic:site-from-civilcraft), both are filled in.
2. Type the tile address of a map you may use, with `{z}`, `{x}` and `{y}` (or `{-y}`) where the zoom, column and row go. **No map source is built in.** Check the source's terms first.
3. Type the credit line the source asks for.
4. Choose the side of the square (100 m to 5 km, 500 m to start) and the height it lies at.
5. Press {{ui:Place the map}}.

The square is centered on the model's origin, with north along the green axis and east along the red one. It is one object with four corners: measure from it, snap to it, hide it in the Outliner, or delete it. Choosing the command again replaces it, and one Undo takes the step back. The picture is at most 4096 pixels a side.

The credit line shows in the bottom left corner of the view while the map is shown, and on pictures of the view you export.

## Keep in the file

With {{ui:Keep in the file}} ticked, the picture is saved inside the model and shows with no connection. The dialog says about how much it adds to the file. Use it only if the source's terms allow keeping copies.

Without it, the file keeps the tile address, the square and the credit, and the map is fetched again when you open the file. With no connection the square is plain and a note says why, with a {{ui:Load the map}} button.

## What it asks of the internet

Placing the map sends requests for the tiles of the square to the server in your tile address, without cookies. A file you open asks its server by itself only if you have placed a map from that server on this computer before; otherwise the note names the server and waits for {{ui:Load the map}}. The tile address is saved in the model file, including any key in it, so do not share a file whose address holds a key of yours.

The server must allow other websites to read its tiles. If it does not, no tile loads and the dialog says so.

## How true the size is

Web map tiles stretch with latitude. ModelCraft corrects for it at the middle of the square, so the sides are true there. Towards the north and south edges the scale drifts: about 1 m at the edge of a 5 km square at 50° latitude, about 3 m at 70°. The accuracy of what the map shows is the source's own.

## Not covered

- The map is flat: it is not draped on terrain.
- WMS and WMTS services are not offered here, only tile addresses.
- The map is drawn in the view and on exported pictures of it, not by the renderer and not in exported models.
- In a live session the others see the plain square.
