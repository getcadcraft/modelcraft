---
title: What your machine renders with
summary: Settings › Rendering shows the graphics, processor cores and memory this browser lets the app use, and the level that sets where rendering starts.
section: reference
order: 60
keywords: your machine, graphics card, gpu, webgpu, webgl, processor, cpu, cores, threads, memory, ram, shared memory, isolation, tier, level, speed, slow, rendering speed, laptop, fps, frame rate, speed meter, performance, graphics memory, slow view
---

Open {{ui:Settings}} ({{key:Mod+,}}), stay on this app's own tab and scroll to {{ui:Rendering}}. {{ui:Your machine}} lists what this browser lets the app use for rendering. Nothing in it leaves your computer.

| Row | What it means |
|---|---|
| {{ui:Graphics}} | The graphics card the browser reports. "WebGPU" means it can do all the rendering work; "WebGL 2 only" means the live view and {{ui:Render a picture…}} use it (high quality with the WebGL path tracer), while rendering in the view and the render queue, which need WebGPU, are not offered; a software stand-in means everything runs on the processor |
| {{ui:Processor}} | How many processor cores the browser reports |
| {{ui:Memory}} | About how much memory the computer has, when the browser says. Some browsers do not |
| {{ui:Shared memory}} | Whether the page may share memory between its workers. On, every core can work on one copy of a scene; off, each needs its own copy, so a large scene fits on fewer cores at once |
| {{ui:Fast processor code}} | Whether the browser runs the faster WebAssembly code. Without it a slower fallback is used |
| {{ui:Level}} | {{ui:Graphics card, high}}, {{ui:Graphics card, basic}} or {{ui:Processor only}}, with the reason under it |

## The level

The level sets where the [live view](topic:live-view) starts ({{ui:For this computer}}), how many scattered items it draws, and how many faces a [subdivision surface](topic:modifiers#subdivision-surface) may show in the view, so that a laptop with a built-in graphics chip or no graphics card at all stays responsive. A built-in or phone graphics chip, or 4 GB of memory or less, never gets {{ui:Graphics card, high}}.

:::note
Browsers differ. The same computer can show WebGPU in one browser and "WebGL 2 only" in another. On Linux most browsers have no WebGPU yet.
:::

## Speed meter

When orbiting feels slow, choose {{ui:View}} › {{ui:Speed meter}} (or search for fps, frame rate, speed, performance or graphics memory). A small box appears at the bottom left of the 3D view. It is off to start, and your choice is kept on this computer.

| Line | What it means |
|---|---|
| {{ui:Frames per second}} | How many frames the view draws each second while you orbit, pan or edit. It turns to the warning color under 30 and the error color under 15, and its tooltip says the same in words |
| {{ui:Slowest frame}} | The longest time one frame took in the last five seconds |
| {{ui:Triangles}}, {{ui:Draw calls}} | What the last frame drew. Fewer of either makes a frame cheaper |
| {{ui:Geometries}}, {{ui:Textures}} | How many of each the graphics side holds |
| {{ui:Graphics memory}} | An estimate: the size of the model's buffers and textures added up. It is not what the graphics card has or uses, because a browser does not tell a page that |

The line says {{ui:Resting}} when nothing has been drawn for half a second. The view draws only when something changes, so while the model stands still there is no frame rate; that is not "0". The small graph under the lines shows the frame times of the last ten seconds. {{ui:Copy}} puts the lines on the clipboard as text, with the app version and the graphics renderer the browser reports, to paste into a report. The cross closes the box. The box never takes the mouse from the view except on its two buttons.

If the rate is low, look at the level above and the graphics row: a software stand-in or {{ui:Processor only}} is slow by nature. Fewer triangles and draw calls (hide what you do not need, use components for repeated parts) help most.

Not built: the true memory use of the card, the meter in the other apps, a log saved to a file.
