---
title: A tree, step by step
summary: Grow a broadleaf tree, and make a close-up leaf that light shows through.
section: tasks
order: 67
keywords: guide, tree, broadleaf, leaf, leaves, plant, nature, glow
---

A tree with [Grow](topic:grow-and-blades) and a [material with an inside](topic:shading#inside-a-material).

![A broadleaf tree grown 4 m high](guide-tree.webp)

1. Choose {{ui:Grow}} then {{ui:Broadleaf}}. A tree appears on the ground, picked.
2. In Entity info, press {{ui:Next seed}} until you like its shape.
3. Set {{ui:Height}} to 4 m and {{ui:Forking levels}} to 3. Drag {{ui:Branch angle}} and {{ui:Droop}}.
4. For a close-up leaf that light shows through, draw a small leaf outline as a face, 150 mm long, and pull it 1 mm with {{ui:Push/Pull}} so it is a closed body. Grow's own leaves are flat cards: they have no inside, so they cannot glow from behind.
5. Open the Shading workspace, under {{ui:New material with an inside}} choose **Leaf**, and paint the leaf body with it.
6. Add a lamp behind the leaf and {{ui:Render}} at high quality: the leaf lights up from behind.

## With the assistant

No assistant tool grows a tree yet; do steps 1 to 3 yourself. For the leaf: `box_add` with size 150 mm, 1 mm, 90 mm makes a flat closed body, `materials_list` and `paint` put the leaf material on, and `render_still` renders.
