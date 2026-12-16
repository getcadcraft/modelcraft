---
title: Write an add-on for ModelCraft: assistant tools
summary: For add-on authors and the people who use add-ons - an add-on can offer its own tools to a connected assistant, and only after you allow it.
section: reference
order: 38
keywords: add-on, addon, api, assistant tools, tools, grant, permission, allow, revoke, developer, mcp, 1.6
---

## Assistant tools from an add-on

An add-on can offer tools of its own to the assistants and scripts you allow in Settings › Assistants. Each tool is named `addon_<add-on id>_<name>`. The first one in ModelCraft is `print_check` of the 3D Print add-on (the check for 3D printing of everything shown, as numbers: size, volume, problems and warnings).

- Nothing is offered until you allow it: {{ui:Settings}} › **Add-ons** › **Assistant tools from add-ons** lists every add-on that offers tools, with the tool names, and a box to tick for each.
- Your choice is kept in this browser, for that add-on and that version. When the add-on is updated, or its package changes between signed and unsigned, it is not offered again until you tick it again.
- Unticking takes the tools away at once. Switching the add-on off takes them away too.
- Settings › Assistants still decides whether assistants may connect at all and what they may do: an edit tool from an add-on needs the same permission as any other edit.
- What a tool answers may hold text from your file, so it is always marked as untrusted.

## For add-on authors

Ask for add-on API 1.6, or check `api.tools` before using it, so the add-on still works in an older version:

```js
if (api.tools) api.tools.add({ name: 'count', title: 'Count things', group: 'read', description: 'Counts things. Changes nothing.', run: () => ({ count: 3 }) });
```

- `api.tools.add` takes `name` (lower case letters, digits and `_`), `description`, `group` (`read`, `edit`, `save` or `export`), an optional `title` and `inputSchema`, and `run(args)`. It returns a function that takes the tool away.
- An edit tool is one undo step, however many changes it makes: one {{ui:Undo}} takes all of it back.
- `api.tools.granted()` tells your add-on whether the person has allowed its tools, so it can say so in its own panel.
- The rest of the add-on API is described in the public guide at `https://github.com/getcadcraft/addons` (`docs/GUIDE.md`).
