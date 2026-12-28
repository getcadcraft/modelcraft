---
title: Write an add-on for ModelCraft: assistant tools
summary: For add-on authors and the people who use add-ons - an add-on can offer its own tools to a connected assistant, and only after you allow it.
section: reference
order: 38
keywords: add-on, addon, api, hatch patterns, hatches, location, latitude, longitude, coordinate system, map system, easting, northing, EPSG, survey data, component kinds, stair, louvre, values, assistant tools, tools, grant, permission, allow, revoke, developer, mcp, 1.6
---

## Assistant tools from an add-on

An add-on can offer tools of its own to the assistants and scripts you allow in Settings › Assistants. Each tool is named `addon_<add-on id>_<name>`. The first one in ModelCraft is `print_check` of the 3D Print add-on (the check for 3D printing of everything shown, as numbers: size, volume, problems and warnings).

- Nothing is offered until you allow it: {{ui:Settings}} › **Add-ons** › **Assistant tools from add-ons** lists every add-on that offers tools, with the tool names, and a box to tick for each.
- Your choice is kept in this browser, for that add-on and that version. When the add-on is updated, or its package changes between signed and unsigned, it is not offered again until you tick it again.
- Unticking takes the tools away at once. Switching the add-on off takes them away too.
- Settings › Assistants still decides whether assistants may connect at all and what they may do: an edit tool from an add-on needs the same permission as any other edit.
- What a tool answers may hold text from your file, so it is always marked as untrusted.

## Return a card

A tool can answer with a `card` beside its other values. The Ask box draws it under the tool step: the person sees it, and the model reads the rest of the result without it. `print_check` of the 3D Print add-on does this. Needs add-on API 1.9; an older host hands the card to the assistant as plain values.

```js
return { faces: 6, card: {
  title: 'Exact build',                       // needed
  rows: [['Exact solid', 'Yes']],             // name and value
  table: { head: ['Counted', 'Number'], body: [['Faces', '6']] },
  picture: { mime: 'image/png', data: base64 },
} };
```

- Text only: give numbers as strings. Markup is shown as the characters typed, and any other field (links, buttons, HTML) is dropped.
- At most: title 80 characters, 12 rows, a table of 6 columns by 20 lines, 60 characters in a cell, one PNG or JPEG picture up to 300 KB of base64, one card for each result. A card over a limit is cut, and says so.
- The box names your add-on on the card. A card's picture is kept only while the page is open.
- Use your language file (`api.t`) for the words on the card.

## Component kinds

An add-on can give ModelCraft a new kind of thing, a stair or a louvre, that you place and then change by its values instead of by pushing faces.

1. Each kind has its own button on the toolbar, under the add-on's name. Press it and click where the thing goes. Some kinds are built on a face or along a line of edges: select that first, and the thing is made there without a second click. To choose another later, press {{ui:Pick}} beside that value in {{ui:Entity info}} and click the face or an edge.
2. Select it: {{ui:Entity info}} lists its values. Type a new one and the shape is built again in place, as one undo step. If it cannot be built, the old shape stays and the reason is shown.
3. It is a component like any other: move it, copy it, paint it, cut it, or add [modifiers](topic:modifiers) such as Mirror. All copies share their values; {{ui:Make unique}} separates one.

Painting or editing single faces inside it is replaced the next time a value changes. Paint the component itself to keep the color.

The values and the last shape are kept in the file. Without the add-on the shape still shows and exports, and Entity info names the add-on that changes it.

## Write it in TypeScript

This is in the lab build. The types of the add-on API are in `https://getcadcraft.com/assets/scripts/addon-api.d.ts`: one interface for every app (`BimcraftAddonApi`, `PartcraftAddonApi`, `AddonApi` for the calls all apps share and so on), and the manifest. The guide's `template-ts/` folder is a starter add-on that uses them: `npm run check` lists type errors as `file:line:col message`, `npm test` tries it without the app, and `npm run pack` turns it into JavaScript and makes the zip. A packed add-on is plain JavaScript like any other.

While you develop, ModelCraft can load the `.ts` files themselves. It needs **developer mode** (in the console: `localStorage.setItem('cc-addons-dev', '1')`, then reload; remove the key to switch it off again) and a package that is not signed:

```js
await ccAddons.installPackage({ manifest: { ...manifest, entry: 'main.ts' }, files: { 'main.ts': '…', 'lib/more.ts': '…' } });
```

Reload after adding it. The TypeScript compiler is downloaded at that moment, and only then. Type errors do not stop the add-on: they are listed under its name in {{ui:Settings}}, then **Add-ons**, as `file:line message` (the first 20). Outside developer mode a `.ts` add-on is refused: TypeScript add-ons are packed to JavaScript before they are added.

## For add-on authors: component kinds

List `components` in the manifest's `permissions` (and `toolbar`), then:

```js
if (api.components) api.components.addKind({
  id: 'stair', name: 'Stair',
  inputs: [{ key: 'steps', label: 'Steps', type: 'number', integer: true, default: 10, min: 1, max: 40 }],
  module: 'build.js', fn: 'build',
});
```

- Input types: `length` (millimeters), `angle` (degrees), `number`, `choice` (with `options`), `bool`, `curve` and `face` (`{ pts, closed }` in millimeters in the component's own axes, or `null`).
- `build.js` exports `build(inputs, ctx)`, which returns a mesh `{ positions, indices, color? }` in millimeters with Z up, or an array of them. A box `{ box: [x0, y0, z0, x1, y1, z1] }` or a prism `{ prism: { pts, z0, z1 } }` also works.
- It runs in a worker of its own, away from the window, and is stopped after 5 seconds. A kind cannot hand ModelCraft a function to run in the window.
- Return corners shared between triangles, so the shape is a closed solid.

## Hatch patterns

*(0.16, in the lab)* An add-on can give {{ui:Section hatch}} patterns of its own. They appear in the hatch lists after the nine built-in ones, under the add-on's name, for {{ui:One hatch}} and for every material row, and the cut face shows them in the view, in pictures and in line drawings (SVG, sheets).

### For add-on authors: hatch patterns

List `hatches` in the manifest's `permissions`, then:

```js
if (api.hatches) api.hatches.add({
  id: 'herringbone', name: 'Herringbone',
  lines: [{ angle: 45, spacing: 40 }, { angle: -45, spacing: 40, offset: 5 }],
});
```

- A pattern is 1 to 6 families of parallel lines. Each has `angle` (degrees, -180 to 180), `spacing` (millimeters at scale 1, 0.5 to 500), `offset` (millimeters along the line's normal, default 0) and an optional `dash: [on, off]` in millimeters, counted along the line from the model's origin, so the pattern never moves with the view. The scale of the hatch multiplies every length.
- `id` is lower case letters, digits and hyphens (no `|` or `#`). A call that does not fit throws an error that names the field, such as `lines[0].spacing`.
- `api.hatches.add` returns a function that takes the pattern away; `api.hatches.list()` lists this add-on's patterns. Without the `hatches` permission there is no `api.hatches`.
- The file keeps the lines of every pattern it uses, so it shows the same cut when the add-on is removed. The list of patterns then drops it for other materials; a pattern whose lines are not in a file shows as diagonal, and the opening report says so.
- Not built: curves, dots or filled shapes in a pattern, and patterns in the other apps.

## Where the model is

*(0.16, in the lab)* The place of the model is the latitude, longitude and time zone in {{ui:Model info}}, {{ui:Location}}. An add-on with the `location` permission can read it, change it, and turn a point of the model into a longitude and latitude.

### For add-on authors: the place of the model

```js
const { lat, lon, tz } = api.model.location();
const [lon2, lat2] = api.model.toLonLat([1000000, 0]);   // 1,000 m east of the origin
const [x, y] = api.model.fromLonLat([lon2, lat2]);       // back, in millimeters
api.model.setLocation({ lat: 41.5, tz: -6 });            // one Undo step; Model info follows
const stop = api.model.onLocation((place) => console.log(place));
```

- Points are millimeters, east (x) and north (y) of the model's origin, which sits at the latitude and longitude of Model info. The rule is the one the map under the model uses (WGS 84 radii of curvature at the origin's latitude), and the two conversions are exact inverses: 1,000 m east at latitude 40 is about 0.01171 degrees of longitude.
- The model keeps no north angle, so `location()` has no `north`; north is +Y.
- `setLocation` takes any of `lat` (-90 to 90), `lon` (-180 to 180), `tz` (-14 to 14) and refuses others naming the field. The conversions are refused when the origin is north or south of 85 degrees. A longitude that passes the date line wraps into -180 to 180.

### Named map coordinate systems

*(0.16, in the lab; add-on API 1.8)* City and survey data usually comes as eastings and northings in a named system. An add-on with the `location` permission can ask for a system by its code and change points both ways. The list of systems is loaded on the first of these calls, so each returns a promise.

The place is the latitude and longitude you type in {{ui:Model info}}, under {{ui:Location}}. These calls change no setting and nothing in the model.

To try it, add the Location sample add-on (`examples/location` in the add-ons repository) and allow it the model's location:

1. Set the place in {{ui:Model info}}.
2. Press **Origin in a map system** on the toolbar.
3. Its panel section lists the systems that fit the place. Pick one to read the easting and northing of the model's origin. When the place changes, the numbers follow.

```js
if (api.model.toCrs) {                                             // add-on API 1.8
  const here = await api.model.crs.near();                         // [{ code, name, unit, area, shiftAccuracy }] that fit the model's place
  const hits = await api.model.crs.find('32613');                  // by code, or by words of a name
  const [e, n] = await api.model.toCrs(32613, [0, 0]);             // the model's origin, in the system's own unit
  const [x, y] = await api.model.fromCrs(32613, [e + 25, n]);      // back, in millimeters
}
```

- How close: the model is a flat plane laid on the ground at its origin. Within a few kilometers of the origin a round trip returns the same point within a millimeter, but a map system's own stretch is not applied to the model, so far from the origin eastings and northings drift from a survey's. The datum shift uses no grid files; `shiftAccuracy` says how good it is, in meters (`null` = not known). No heights.
- `unit` is `m`, `ft`, `ftUS` or `deg`. A point outside a system's `area` (west, south, east, north, in degrees) still gets an answer; check `area` if that matters.
- An unknown code, a point that is not two numbers, and an origin north or south of 85 degrees are refused.
- Not built: heights, datum grid files, a coordinate system kept with the model (ModelCraft keeps a place, not a system), and these calls in other apps.

## Ask the person's assistant

An add-on whose manifest lists `assistant` in `permissions` can put a question to the assistant the person set up for the Ask box, with `api.assistant.ask(text)`. Call it only when the person presses a button for it. The question shows in the Ask box history and runs under the same permissions and limits.

```js
const r = await api.assistant.ask('What should I check before I send this out?');
if (r.state === 'answer') show(r.text);
else if (r.state === 'waiting') r.onAnswer((a) => show(a.text || a.message));
else if (r.state === 'none') show('No assistant is set up.');
else show(r.message);
```

`waiting` means a connected AI app has not picked the question up yet. The answer is plain text: show it as text, never as HTML. A question longer than `api.assistant.limit` (2,000 characters) is cut. Ask `typeof api.assistant?.ask === 'function'` first, so your add-on still works in an older version.

## For add-on authors

Ask for add-on API 1.6, or check `api.tools` before using it, so the add-on still works in an older version:

```js
if (api.tools) api.tools.add({ name: 'count', title: 'Count things', group: 'read', description: 'Counts things. Changes nothing.', run: () => ({ count: 3 }) });
```

- `api.tools.add` takes `name` (lower case letters, digits and `_`), `description`, `group` (`read`, `edit`, `save` or `export`), an optional `title` and `inputSchema`, and `run(args)`. It returns a function that takes the tool away.
- An edit tool is one undo step, however many changes it makes: one {{ui:Undo}} takes all of it back.
- `api.tools.granted()` tells your add-on whether the person has allowed its tools, so it can say so in its own panel.
- The rest of the add-on API is described in the public guide at `https://github.com/getcadcraft/addons` (`docs/GUIDE.md`).
