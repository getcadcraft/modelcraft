---
title: Keys and mouse actions
summary: Every keyboard shortcut, mouse action, trackpad gesture and touch gesture in ModelCraft, grouped by what they do.
section: reference
order: 10
keywords: keyboard, shortcuts, keys, hotkeys, mouse, trackpad, touch, gestures, cheat sheet, ctrl, command, arrow keys
---

These are the push-pull keys, the ones ModelCraft starts with. For the other style, see [Modeler keys](topic:keyboard#modeler-keys) below and [ModelCraft settings](topic:settings).

Shortcuts work when the 3D view or a toolbar button has focus. If you just typed in a panel field or changed a list in {{ui:Style}}, click in the 3D view first, or your keys go to that field. See [Keys, mice and trackpads](common:keys) for how keys are written on each computer.

## Tools

| Key | Tool |
|---|---|
| {{key:Space}} | {{ui:Select}} |
| {{key:L}} | {{ui:Line}} |
| {{key:R}} | {{ui:Rectangle}} |
| {{key:C}} | {{ui:Circle}} |
| {{key:N}} | {{ui:Polygon}} |
| {{key:A}} | {{ui:Arc}} |
| {{key:F}} | {{ui:Offset}} |
| {{key:B}} | {{ui:Paint}} |
| {{key:P}} | {{ui:Push/pull}} |
| {{key:M}} | {{ui:Move}} |
| {{key:Q}} | {{ui:Rotate}} |
| {{key:S}} | {{ui:Scale}} |
| {{key:E}} | {{ui:Eraser}} |
| {{key:T}} | {{ui:Tape}} measure |
| {{key:D}} | {{ui:Dimension}} |
| {{key:O}} | {{ui:Orbit}} |
| {{key:H}} | {{ui:Pan}} |
| {{key:Z}} | {{ui:Zoom}} |

Tool letters work without modifier keys only: {{key:Shift}} with a letter does nothing, except the ones below.

## Model and file

| Key | Does |
|---|---|
| {{key:G}} | Make component from the selection |
| {{key:Shift+G}} | Make group from the selection |
| {{key:Shift+Z}} | Zoom extents (the whole model) |
| {{key:Shift+F}} | Selection filter: step through faces, edges, vertices, objects and back to everything. {{key:Shift+Alt+F}} turns it off. See [Select things](topic:select) |
| {{key:Shift+L}} | List everything under the pointer, see through to what is behind, and pick it (or hold the left button still for half a second). See [Select things](topic:select) |
| {{key:Mod+Z}} | Undo |
| {{key:Mod+Y}} or {{key:Mod+Shift+Z}} | Redo |
| {{key:Mod+S}} | Save (downloads the `.modelcraft` file) |
| {{key:Mod+O}} | Open a model |
| {{key:Mod+A}} | Select everything (in the open group, if one is open) |
| {{key:Mod+C}} | Copy the selection |
| {{key:Mod+X}} | Cut the selection |
| {{key:Mod+V}} | Paste: the copy follows the pointer, click where it goes |
| {{key:Mod+Shift+V}} | Paste in place (where it was copied from) |
| {{key:Mod+D}} | Duplicate: a copy moves with the pointer, click to put it down |
| {{key:Delete}} or {{key:Backspace}} | Erase the selection |
| {{key:PageDown}} / {{key:PageUp}} | Next / previous scene |
| {{key:F1}} | Open or close this help (also {{ui:Help}} in the app bar; {{key:Esc}} inside the help closes it) |
| {{key:Ctrl+Shift+F}} | Screen mode: full screen, then bars hidden, then normal (Control on a Mac too) |

The File menu (and the Help menu of the menu styles) also holds {{ui:About ModelCraft}}, which shows the version and edition you are running, a link to the app's page and a {{ui:Report a problem}} button; the command palette finds it too. In the lab build, {{ui:Report a problem}} also asks what kind of report it is ({{ui:A problem}}, {{ui:An idea}} or {{ui:A question}}) and has two boxes, both off until you tick them: {{ui:Attach the activity log}} (what the page noted: errors with file names only, the Problems list, your steps if that box is ticked; never your email, keys, paths, what you typed into a drawing or the file's contents; {{ui:See what is sent}} shows the exact text) and {{ui:Attach a copy of the open file}} (the whole file, as Save would write it now, with its name and size beside the box; a file over the limit is not sent and the rest of the report still goes; the box is grayed with the reason when no file is open). Only our staff see them and they are deleted after 14 days. Nothing is read or sent until you press {{ui:Send}}.

## Esc

{{key:Esc}} backs out one level each time you press it:

1. Cancels what the tool is in the middle of (a line being drawn, a push/pull, a move). Everything goes back.
2. Switches to {{ui:Select}}.
3. Clears the selection.
4. Closes the group you are editing.

It also stops scenes from playing. In the value box, {{key:Esc}} clears what you typed and returns to the view.

## While a tool is working

| Key | Does |
|---|---|
| A digit, or one of `. , - ' " [ < * /` | Starts typing in the value box |
| {{key:Enter}} | Applies what you typed in the value box |
| {{key:Right}} | Locks to the red axis (press again to unlock) |
| {{key:Left}} | Locks to the green axis |
| {{key:Up}} | Locks to the blue axis |
| {{key:Down}} | Locks parallel to the last edge you hovered before the first click |
| Hold {{key:Shift}} | Holds the direction you are snapped to, while held |
| {{key:Ctrl}}, {{key:Mod}} or {{key:Alt}} (Move) | Switches between moving and copying |

Arrow-key locks work in {{ui:Line}}, {{ui:Move}}, {{ui:Scale}} and {{ui:Tape}} (when measuring from a point), after the first click. In {{ui:Rectangle}}, {{ui:Circle}} and {{ui:Polygon}} the arrow keys choose the plane the shape lies on ({{key:Right}} red, {{key:Left}} green, {{key:Up}} blue), before or after the first click; see [Choose the plane with an arrow key](topic:draw-faces#choose-the-plane-with-an-arrow-key). {{ui:Push/pull}} always moves along the face's direction and has no locks. In {{ui:Rotate}} the arrow keys show a "Locked" message after the first click but do not change the turn.

## Arrow keys at other times

When no tool is in the middle of something, the arrow keys move the camera:

| Key | Does |
|---|---|
| {{key:Left}} {{key:Right}} {{key:Up}} {{key:Down}} | Orbit |
| {{key:Shift}} with an arrow | Pan |
| {{key:Alt}} with an arrow (Option on a Mac) | Turn the view one degree |

The one-degree turn works while a tool is drawing or moving too: it does not lock an axis, and the step you are in goes on. Hold the keys and the view keeps turning at a steady 30° a second after a short pause; let go of either key to stop. It turns about the same point as the plain arrows, and **Orbit speed** does not change it. Set the size of a press with **Fine turn step** (1° at the start, from 0.1° to 5°) in {{ui:Settings}} ({{key:Mod+,}}), {{ui:ModelCraft}} tab, beside **Orbit speed**. In a value box or a text box the keys do what they did before.

The four commands, **Turn the view one degree left**, **right**, **up** and **down**, can be given other keys where the other keys are changed (menu style › Customize). Some systems take {{key:Alt}} with an arrow before the page sees it: give them other keys there.

## Mouse

| Action | Does |
|---|---|
| Click | Uses the current tool |
| Press, drag, release | Same as two clicks (for drawing tools); a box selection (for {{ui:Select}}); erases along the way (for {{ui:Eraser}}) |
| Double-click | {{ui:Select}}: face with its edges, edge with its faces, opens a group; empty space closes the group. {{ui:Push/pull}}: repeats the last distance |
| Triple-click | {{ui:Select}}: everything connected |
| {{key:Shift}} + click | {{ui:Select}}: toggle in and out of the selection |
| {{key:Mod}} + click | {{ui:Select}}: add to the selection |
| {{key:Shift}} + {{key:Mod}} + click | {{ui:Select}}: remove from the selection |
| Middle-button drag | Orbit, with any tool |
| {{key:Shift}} + middle-button drag | Pan, with any tool |
| Right-button drag | Pan, with any tool |
| Wheel | Zoom toward the pointer |

There is no right-click menu.

## Trackpad

What a two-finger swipe does depends on {{ui:Settings}} › {{ui:ModelCraft}} › Scrolling:

| Gesture | Trackpad (or worked out) | Mouse wheel |
|---|---|---|
| Two-finger swipe | Orbit | Zoom toward the pointer |
| {{key:Shift}} + two-finger swipe | Pan | Zoom |
| Pinch | Zoom toward the pointer | Zoom toward the pointer |
| Two-finger press and drag (secondary click held) | Pan | Pan |

See [Orbit, pan and zoom](topic:orbit-pan-zoom#on-a-trackpad) and [ModelCraft settings](topic:settings#scrolling-mouse-wheel-or-trackpad).

## Modeler keys

With {{ui:Settings}} › {{ui:ModelCraft}} › Controls set to Modeler style:

| Key | Does |
|---|---|
| {{key:W}} or {{key:Space}} | {{ui:Select}} |
| {{key:L}} / {{key:B}} / {{key:C}} / {{key:N}} | {{ui:Line}} / {{ui:Rectangle}} / {{ui:Circle}} / {{ui:Polygon}} |
| {{key:E}} | {{ui:Push/pull}} (extrude) |
| {{key:T}} | {{ui:Tape}} measure |
| {{key:D}} | {{ui:Dimension}} |
| {{key:G}} | Move the selection at once, from the pointer |
| {{key:R}} | Rotate the selection about its middle (blue axis) |
| {{key:S}} | Scale the selection about its middle |
| {{key:X}} / {{key:Y}} / {{key:Z}} while moving or rotating | Lock the red / green / blue axis (again to unlock) |
| Click or {{key:Enter}} | Put it down |
| {{key:Esc}} or right-click | Put it back |
| {{key:Shift+D}} | Duplicate and move the copy |
| {{key:X}} or {{key:Delete}} | Delete the selection |
| {{key:A}} / {{key:Alt+A}} | Select all / select nothing |
| {{key:Tab}} | Open the selected group or component; again to close it |
| {{key:Mod+G}} / {{key:Mod+Shift+G}} | Make group / make component |
| Numpad {{key:1}} / {{key:3}} / {{key:7}}, or the number row when {{ui:Views on the number row}} is on | Front / right / top view ({{key:Mod}} for back / left / bottom) |
| Numpad {{key:5}}, or the number row when {{ui:Views on the number row}} is on | Perspective on or off |
| Numpad {{key:.}}, or the period key when {{ui:Views on the number row}} is on | Zoom to the selection |
| {{key:Home}} or {{key:Shift+C}} | Zoom extents |
| {{key:Shift+Tab}} | Snapping on or off |
| Middle-button drag / with {{key:Shift}} / with {{key:Mod}} | Orbit / pan / zoom |
| {{key:Alt}} + drag / {{key:Alt+Shift}} + drag | Orbit / pan (no middle button needed) |

With the {{ui:Modeler}} style, {{ui:Settings}} › {{ui:Views on the number row}} (off at the start) puts those views on the digits above the letters, for a keyboard without a number pad. Until it is on, those digits start a typed value, as in the other styles; once it is on they pick views, except while a tool is busy or a value is being typed, when they still go to the value box.

Copy, paste, undo, save and open keep the keys listed above. Typed values, the value box and {{ui:Push/pull}} work the same in both styles.

## Touch screen

| Gesture | Does |
|---|---|
| Tap | A click with the current tool |
| Double-tap | A double-click |
| Press, drag, lift | Same as press, drag, release with a mouse |
| Two fingers: pinch | Zoom |
| Two fingers: move together | Pan (Settings › ModelCraft › Touch screen can make it Orbit) |
| Three fingers: move together | Orbit (Pan when two fingers orbit) |
| Hold one finger still | Finishes the tool, as Enter; with nothing going on, then drag to orbit |
| A second finger during a one-finger action | Cancels that action |
| {{ui:Orbit}} tool, then drag one finger | Orbit |

To type a value on a touch screen, tap the value box at the bottom. A tap with a finger or a pen on a value box opens our own **number pad** beside the box: digits, the decimal point, minus, `+ * / ( )`, Backspace (hold it to repeat), {{ui:Clear}}, {{ui:Next}} and {{ui:Enter}}. In the value box it also has `x`, the comma, the foot and inch marks and the units mm, cm and m, so `200,100`, `3x` and `5'6"` can be typed. Number boxes in dialogs open it too.
- {{ui:Enter}} does what the Enter key does in that box. {{ui:Next}} takes the value and goes to the next value box, as Tab does.
- The first key replaces the value of a box you have just tapped. Tap in the box again to put the caret where you want it.
- {{ui:abc}} closes the pad and lets the device's own keyboard come for that box, for names, variables and formulas. The pad is back after you leave the box.
- The ✕ button, the Esc key or a tap outside the pad and the box closes it. Drag the bar at the top to move it; it stays there until you close the app.
- A mouse click never opens the pad.

{{ui:Number pad on touch}} in Settings chooses {{ui:Auto}}, {{ui:Always}} or {{ui:Never}}. With {{ui:Auto}}, typing on a real keyboard closes the pad and keeps it closed until you close the app.

The {{ui:abc}} button beside the value box and the {{ui:abc}} key on the pad are the same choice: the value box then uses the device's keyboard, on this device, until you tap the button beside the box again.

## Where Move lives

Move lives in the {{ui:Move}} tool, key {{key:M}}: pick what to move, click a base point, then a second point or type a distance. See [Move, copy and make arrays](topic:move-copy).

## When the working card is up

While the working card is on screen, {{key:Esc}} does what its Stop button does: it stops that job (the newest card, if several are up). It does nothing to a card that has no Stop button, and a text box or a dialog that has the focus keeps its own {{key:Esc}}. Work that never opens the card is not covered.

Some long jobs that run in the background, such as reading a Revit or STEP file with its add-on, also have a {{ui:Hide}} button on the card. Press it to keep working: the card becomes a small pill at the bottom right that says how many jobs run, with the newest one's name and progress. Press the pill (or reach it with {{key:Tab}} and press {{key:Enter}}) to list the jobs, each with {{ui:Stop}} where it can be stopped, and {{ui:Show}} to bring its card back. {{key:Esc}} closes the list and never stops a hidden job. When a hidden job ends, is stopped or fails, a short note says so, and the sound for long jobs plays if you turned it on in Settings. A job that needs the whole window has no {{ui:Hide}}.

## Find a command: other words, pins, typing over the view

{{key:Ctrl+K}} opens Find a command. Besides a command's own name it knows the words other programs use for it, such as "pad" or "pocket", and the line under the name says **matches: the word**. A match on the name itself always ranks first, and every word you type must still match. The word lists are a first guess from common usage and have not yet been checked with daily users of those programs.

- **Pin** a command with the star on its row: up to six, shown first when the box is empty. Drag a pinned row, or press {{key:Alt+Up}} or {{key:Alt+Down}}, to reorder them. Pins are kept in this browser, for each app.
- **Options** are behind the gear in the box. **Open by typing** (off by default): with the view focused and no box or command line waiting for typing, a letter opens the box with that letter. A single-key command of your key set always wins, so that letter still runs the command. **Open at the pointer** opens the box where the pointer is, kept inside the window. **Your own words** adds a word of yours for a command, and removes it again.

Reading another program's shortcut or alias file is not built.
