---
title: Use ModelCraft with an AI assistant
summary: Let your own AI assistant or script look at the model and build simple solids: permissions, connecting through CadCraft Studio, and the activity log.
section: tasks
order: 125
keywords: ai, assistant, agent, mcp, model context protocol, script, automation, modeling, box, cylinder, render, render queue, permissions, disconnect, activity, suggest, suggestions, kept suggestions, drafts, reopen, closed the app, come back later, ask box, thinking depth, auto, low, medium, high
---

## What you will learn

How to let an AI assistant (or a script you wrote) work with ModelCraft, and how to decide what it is allowed to touch.

ModelCraft has **no AI of its own** and sends nothing anywhere. You bring the assistant: any program that speaks the Model Context Protocol (MCP). ModelCraft only gives it tools, and you choose which.

## Turn it on

1. Open {{ui:Settings}} (the gear in the app bar, or {{key:Mod+,}}) and go to the {{ui:ModelCraft}} tab.
2. Under {{ui:Assistants}}, tick **Let AI assistants and scripts use ModelCraft**. It is off until you do.
3. Choose what it may do: **Read** is ticked to start with; tick **Edit**, **Save** or **Export** only when you need them.

Tools outside the permissions you ticked are not offered to the assistant, and if it asks for one anyway, ModelCraft refuses and writes it in the activity log. Turning the switch off ends every connection at once; {{ui:Reset ModelCraft settings}} turns it off too.

## Connect your assistant

Assistants connect through **CadCraft Studio** on your computer: Studio runs a small server only this computer can reach, protected by a token it makes each time it starts. In Studio, choose {{ui:Connect an assistant}} and copy the address and the token into your assistant (Studio shows the exact settings to paste). Never share the token.

:::note
A browser tab can't open a connection for an assistant: in the browser apps the switch has no effect until you use CadCraft Studio on your computer.
:::

## Let it only suggest (in the lab)

To check an assistant's changes before they are made, open the {{ui:Suggestions}} panel (search commands for "Suggestions" if its button is not in the top bar) and, under **In this file**, choose **Assistants may only suggest here**. The file needs to have been saved. Its changes then wait in the panel until you accept or reject them.

What you have not decided is kept in this browser, not in the file, and offered again when you open the file: **Bring back** lists it as waiting and **Discard** removes it. It is kept for 30 days, for up to 20 files; a file never saved keeps none.

## You stay in charge

- **Every change is one undo step**, labeled with the assistant's name for it (for example "Assistant: box"). {{key:Mod+Z}} takes back the assistant's last change as a whole.
- **You know when one is connected.** A button in the app bar names the assistant while it is connected; click it to see what it may do, or to **Disconnect** it.
- **Activity.** {{ui:Settings}} › {{ui:ModelCraft}} › {{ui:Assistants}} › {{ui:Activity}} lists every call: when, which tool, done or refused. {{ui:Save the log}} keeps a copy.

## The Ask box: how deeply it thinks

The four levels are in the lab build (0.17). Open the Ask box with the speech-bubble button in the app bar; the buttons show under the question when your own model answers.

When your own model answers the Ask box (your key, or a model on your computer), four buttons sit beside {{ui:Ask}}: **Auto**, **Low**, **Medium** and **High**. Auto is the start value, and the box remembers your choice in this browser, for each app on its own. A choice of Quick you had made before is now Low, and Thorough is now High.

- **Auto** asks the model for nothing about thinking: it uses its own default. Your own step limit applies and no picture is taken.
- **Low** keeps a question to at most 6 tool steps, **Medium** to at most 10 (or your own limit when that is lower), and each asks the provider for its low or medium level of thinking where the model has levels.
- **High** asks for the high level, uses your own step limit, may take up to five minutes, and after a change sends one picture of the view to your own model (and nowhere else) to check the result.
- **What it costs.** Thinking uses extra tokens: up to about 2,000 a call for Low, 8,000 for Medium and 24,000 for High. The limits count this in the worst-case cost before each call, and the line under the buttons says it. A model that refuses the setting is asked again without it, and a model on your computer is never sent it.

## What an assistant can ask for

| Tool | Permission | What it does |
|---|---|---|
| `app_info`, `model_describe` | Read | The model's unit, size, and every group and component with where it is, whether it is a closed solid and its volume |
| `view_screenshot` | Read | A picture of the 3D view as shown |
| `view_four_views` | Read | The front, right, top and a corner view of the model in one picture |
| `box_add`, `cylinder_add` | Edit | A box or a cylinder as a new group, at a place and size you or it give ("3m", "10'" or a number in the model's unit) |
| `shapes_list` | Read | Every shape of the {{ui:Shapes}} shelf with its fields, their limits and choices |
| `shape_add` | Edit | Adds a shelf shape by name, with field values, at a place. A studded brick takes studs across and along, plates, kind, scale and fit; a field or size the shelf would not take is refused |
| `shape_resize` | Edit | Changes a placed shelf shape: new field values, a length along one of its own axes, or scale factors. A studded brick is made again in whole studs and plates, and the answer says what was made. `model_describe` says which shelf shape an object is |
| `instance_move`, `instances_erase` | Edit | Moves or erases groups and components |
| `faces_list`, `materials_list` | Read | The faces of a group or of the loose geometry (each one's direction, area and center); the materials and colors it can paint with |
| `push_pull` | Edit | Pushes or pulls a face, as {{ui:Push/Pull}} does |
| `paint` | Edit | Paints faces or a whole group with a color or a material |
| `group_make` | Edit | Makes a group or a component of loose faces and groups |
| `scene_add`, `scene_show` | Edit | Saves the view as a scene; goes to a saved scene |
| `mesh_add` | Edit | A mesh object to start from (cube, sphere, cylinder …), as the Mesh workspace adds it |
| `modifiers_list`, `modifier_add`, `modifier_set`, `modifier_remove` | Read / Edit | A mesh's modifier stack: mirror, array, subdivision, bevel and the rest; nothing is applied for good |
| `usd_export` | Export | The model as OpenUSD (.usda, .usdc or .usdz), as saving the model as USD writes it ([USD](topic:usd)); to a folder you allowed in Studio, else a download |
| `view_render` | Read | A rendered picture from a named side (front, back, left, right, aerial or inside) in a named light (day, overcast, sunset, dusk or night), as the {{ui:Ready cameras}} and {{ui:Light}} buttons set them, except that night switches no lamp on: it shows the lamps already on. Up to 1600 pixels on the long side. The view and the model are left as they were |
| `render_still` | Export | A rendered picture of the view or of a saved scene, as the {{ui:Render}} dialog's {{ui:Render}} button makes it, with your Render settings unless it asks for others (a scene preset: exterior, interior, section, night or auto; fast or high quality, size, samples, sky); a PNG it can look at, or a PNG, EXR or render file in a folder you allowed in Studio ([Render a picture](topic:render)). With `wait: false` it answers at once with a job and renders in the background (see `render_status`; a path-traced job shows in the {{ui:Render queue}} with the dialog set to High quality, and without WebGPU, or with the quick renderer, a time limit, EXR or a render file, the job is kept in memory until you close the page). A file path or a download is then given to `render_result`, not here. A render the assistant waits for can be cancelled, and is not started while a background render of the assistant's waits or runs |
| `render_queue` | Export | Adds high-quality pictures to the Render dialog's queue (the view, or saved scenes) and runs the queue; the finished pictures go to a folder you allowed, or stay in the Render dialog's {{ui:Render queue}} for you. Needs WebGPU |
| `render_status` | Export | How far the renders are: each job waiting, running, done, failed or stopped, its passes and the time left. It changes nothing |
| `render_result` | Export | The finished picture of a job, or stops a waiting or running one; the other jobs go on. Jobs in the {{ui:Render queue}} stay until you remove them; of the jobs kept in memory, the last 8 finished are kept |
| `link_push` | Edit | Updates a model linked from another program (see [Keep a .3dm model live](topic:live-3dm-link)) |
| `link_status` | Read | Says whether a linked model is still here and when it last updated |
| `undo` | Edit | Takes back its own steps |

Solids an assistant makes come in as groups, so they never merge with what you drew. There is no tool that saves the model: saving stays with you, and exporting or rendering needs **Export** ticked. A render changes nothing in the model; rendering a saved scene moves the view to it, as {{ui:Scenes}} does.

**Cards.** A tool, above all one from an add-on, can answer with a card: a title, rows of values, a small table and a picture. In the Ask box the card shows under that step, names the add-on (or the app) it came from, and says when it was cut to fit. It is text and a picture only, with nothing to click. Your own model reads the rest of the answer, not the card. A card's picture is kept only while the page is open.

## If something doesn't work

- **The assistant sees no ModelCraft tools:** check that the switch is on in this window, and that the window is open in Studio.
- **"needs the edit permission":** tick **Edit** under {{ui:Assistants}}, then ask again.
- **"401" or "token" errors:** the token changed (Studio restarted, or {{ui:New token}}). Copy the new one into the assistant's settings.

## Pictures with no window (in the lab)

In the lab, and not yet part of the published packages: the CadCraft command line and its own assistant server (`cadcraft-mcp`) can render a model file on a computer with no screen and no graphics card, such as a server. You do not need ModelCraft or Studio open. The tool is `render_still` (permission **Export**): it takes a `.modelcraft`, `.gltf`, `.glb` or `.obj` file in a folder you allowed and writes a `.png` or `.exr` there, with `width`, `height`, `samples`, `scene`, `seconds`, `denoise` and `overwrite`. The `render_still` of an open ModelCraft window (in the table above) renders the model you have open instead. The tool `render_frames` (also **Export**) writes the model's animation as numbered pictures into a folder you allowed, at most 600 in one call. See [Render a picture](topic:render) for the command and what differs from the window.

## Ask from a Python notebook cell (in the lab)

With the Python scripting add-on, the **Notebook** tab of the Python panel has **Ask cells**. Press **Ask**, type a question and press the play button (or Ctrl+Enter). The question goes where your Ask box questions go and shows there with the others. The answer stays under the cell and is saved with the notebook.

1. Set up the Ask box first: your connected AI app, or your own AI key or a local model (**Settings**, **Assistants**, **Ask box**). With none set up, the cell says so and nothing is sent.
2. Tick **Send the project summary with the question** to send the summary of the open file with your words. **Insert project summary** adds the same lines as a text cell.
3. The cell shows that it is waiting. After two minutes the notebook goes on; a later answer still shows while the page is open. **Stop** ends the wait, and Python starts again with no names.

The assistant works under the same permissions as in the Ask box, so it can change the open file if you allow that. What it changes is undone separately from what your code cells change. The add-on asks for a permission to use your assistant, listed in Settings under **About this add-on**. The Notebook topic in the add-on's own help has the rest.

**Charts, graphs and a model on your computer (in the lab).** A table result in the notebook can also be shown as a line, bar, scatter or pie chart (**Show as: Table | Chart** under the table), and **Show as graph**, beside a code cell's run button, draws the cell's steps and the names passed between them. With the **Your own AI key** add-on in a browser, Ask cells can be answered by a model server on your own computer: choose **A model server on this computer** when you set it up, then **Find models**. No key is asked. The server must allow calls from a web page. The Notebook topic has the steps for charts and graphs.

## Start with what it can do, and long jobs

Before it begins, an assistant connected through Studio can ask for an overview: which apps are open and taking assistants, what you allowed in each, what each app's tools can read, change, save or export (one line on each), which of them only check, the units the app works in, the ready-made workflows that go with it, and which tools go together (for example: try a change with a preview first, then run a check). It is made from what the apps and your allowed add-ons offer right now, so it is never out of date.

The assistant also hears when that list changes. When you open an app, switch assistants on or off, change what is allowed, or allow or take back an add-on's tools, an assistant connected with Studio's connect command is told within a few seconds and asks for the new list by itself. One that connects by address and token sees the change the next time it asks.

Long jobs say how far they are and can be stopped. When an assistant gives up waiting for a long call, Studio stops waiting too and tells the app to stop. A change that is already being made is finished, never left half done, so it is still one step you can undo. The progress notes reach assistants that run the command-line server; through Studio they do not yet.

## For programmers: the address, the token and the messages

A program of your own can connect to ModelCraft through **CadCraft Studio** on the same computer, with plain HTTP. No window of ModelCraft is needed beyond having it open in Studio with assistants turned on.

- **The address and the token.** Open Studio's home window and go to **Connect your AI**: it shows the address (it looks like `http://127.0.0.1:47615/mcp`, only your own computer can reach it) and the token, with a Copy button. **New token** makes a new one and disconnects every program. Send the token in every request as `Authorization: Bearer <token>`; never put it in the address.
- **Asking: POST.** Send JSON-RPC messages (the Model Context Protocol) to the address with POST. First `initialize`: the answer carries the `Mcp-Session-Id` header; send it with every later request. Then `tools/list` and `tools/call` as an assistant would.
- **Listening: GET.** A GET to the same address with `Accept: text/event-stream` and your `Mcp-Session-Id` opens a stream that stays open. Studio sends a comment line every 15 seconds so you can tell it is alive. The stream ends when you send DELETE for the session, when you press **New token** or when Studio stops. Opening a second stream for the same session closes the first. Without a session the answer is 405.
- **The messages.** Each change is one event whose `data:` line is a JSON-RPC notification, method `notifications/cadcraft/changed`, with these `params`:

| Field | What it is |
|---|---|
| `seq` | A number that only goes up. Keep the last one you saw. |
| `app`, `file` | The app (`modelcraft`) and the file it shows. |
| `kind` | `added`, `changed`, `deleted`, `drag`, `selection`, `opened`, `saved`, `closed`, `undo` or `redo`. |
| `ids` | The ids of what changed, when the app can say (up to 50). |
| `step` | The name of the undo step, when there is one. |
| `final` | `true` on the last `drag` notice of a drag. While a drag goes on there is at most one notice every 250 ms. |
| `at` | When it happened (date and time, UTC). |

- **What you do by hand.** Clicking or picking something sends a `selection` notice with its ids. Dragging something so that the file changes sends a `drag` notice with `final: true` when you let go. Moving or turning the view, or a box selection, sends no `drag`.
- **Choosing what you get.** Call the tool `changes_watch` with `kinds` and/or `apps` to hear only those; call it with nothing to hear everything again.
- **After a break.** Call `changes_since` with the last `seq` you saw. It returns the notices of the last five minutes after that number, with `missed: true` when older ones were already dropped: then read the file again with the app's read tools.

Python (no packages to install):

```python
import json, urllib.request
URL, TOKEN = "http://127.0.0.1:47615/mcp", "paste-the-token-here"
def call(body, sid=None, accept="application/json"):
    h = {"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json", "Accept": accept}
    if sid: h["Mcp-Session-Id"] = sid
    return urllib.request.urlopen(urllib.request.Request(URL, json.dumps(body).encode(), h))
hello = {"protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "my-script", "version": "1"}}
sid = call({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": hello}).headers["Mcp-Session-Id"]
call({"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)
req = urllib.request.Request(URL, headers={"Authorization": "Bearer " + TOKEN,
                                           "Mcp-Session-Id": sid, "Accept": "text/event-stream"})
for line in urllib.request.urlopen(req):              # stays open: one line per piece of the stream
    if line.startswith(b"data:"):
        p = json.loads(line[5:])["params"]
        print(p["seq"], p["app"], p["kind"], p.get("ids"))
```

JavaScript (Node 18 or later):

```js
const URL = "http://127.0.0.1:47615/mcp", TOKEN = "paste-the-token-here";
const head = { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json", Accept: "application/json" };
const post = (body, sid) => fetch(URL, { method: "POST", headers: sid ? { ...head, "Mcp-Session-Id": sid } : head, body: JSON.stringify(body) });
const hello = { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "my-script", version: "1" } };
const sid = (await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: hello })).headers.get("mcp-session-id");
await post({ jsonrpc: "2.0", method: "notifications/initialized" }, sid);
const stream = await fetch(URL, { headers: { Authorization: "Bearer " + TOKEN, "Mcp-Session-Id": sid, Accept: "text/event-stream" } });
const text = new TextDecoder();
for await (const piece of stream.body) {               // stays open: pieces arrive as things change
  for (const line of text.decode(piece).split("\n")) {
    if (line.startsWith("data:")) { const p = JSON.parse(line.slice(5)).params; console.log(p.seq, p.app, p.kind, p.ids); }
  }
}
```

Change notices come from ModelCraft's tools (an assistant's edit) and from the undo steps you make by hand. The stream needs Studio 0.14 or later.

## For programmers: pictures of the window and pressing controls (in the lab)

An assistant or a script can also work ModelCraft's own window, as you would with a mouse and keyboard. This has its own switch in Settings, under Assistants: **Press buttons and take pictures of the window**. It is off until you tick it, and it is as strong as sitting at the keyboard: a pressed button or a typed command can edit, save and export, whatever the other boxes say. While it is off, each of these calls is refused and the answer says how to switch it on. No call can reach the Assistants switches themselves.

The calls go the same way as every other tool (`tools/call`, or `tools.call` on the control channel):

| Tool | What it does |
|---|---|
| `ui_list` | The app's commands and the controls on screen, each with an id, its kind, its label and its state. `filter` narrows the list. |
| `ui_run` | Starts a command by name: `{"command": "line"}`. |
| `ui_type` | Answers what the running command asks, for example `{"text": "0,0"}`. With an `id` it fills that box. Enter is pressed unless `enter` is `false`. |
| `ui_press` | Clicks a control: `{"id": "..."}` with an id from `ui_list`. |
| `ui_screenshot` | A PNG of the whole window (`"window"`), the drawing or model view (`"view"`), or one panel or control by its id. The browser does not ask to share the screen. |

The picture is drawn from the page itself, so a few things can differ from what is on your screen: pictures from other web sites and some decorations may be missing.

Each of these calls is listed in {{ui:Activity}} with the others. A project rule that narrows what assistants may do also takes this permission away. In the lab: the switch reaches ModelCraft in CadCraft Studio with a later Studio build, and Studio run with no display cannot be started with this permission.

## Several calls at once (in the lab)

An assistant can send up to 50 independent tool calls in one request with the `batch` tool. Each call is checked and answered on its own, as if it came alone: the same permissions, the same question before a save or an export, its own line in the activity log and its own undo step. The calls run in order, and none can use another's answer. A call that fails does not stop the others (unless the assistant asks the batch to stop at the first error), and nothing is taken back. One answer carries at most 12 pictures and about 4 MB, or about 60 KB through the connector for assistants outside the browser, which also starts no new call after 45 seconds. The calls whose results do not fit still run, and the assistant is told to ask for those alone.

## See also

- [Recipes for AI assistants](common:assistants-recipes): worked examples, each with the tools it calls.
