# ModelCraft examples

Small things you can run in ModelCraft in a minute, then read and change. Each one is a folder in [`examples/`](examples/) with the file to open or load, the steps, and what you should see when it works.

| [![Box volume, in ModelCraft](examples/model-box-volume/screenshot.png)](examples/model-box-volume/) | [![Contours of a column every 30 mm, in ModelCraft](examples/model-contours/screenshot.png)](examples/model-contours/) | [![Stretch a column and keep its volume, in ModelCraft](examples/model-deform-stretch/screenshot.png)](examples/model-deform-stretch/) |
|---|---|---|
| **[Box volume](examples/model-box-volume/)** | **[Contours of a column every 30 mm](examples/model-contours/)** | **[Stretch a column and keep its volume](examples/model-deform-stretch/)** |

## Run one now

Nothing to install: ModelCraft runs in the browser, and your files stay on your computer. This is **[Box volume](examples/model-box-volume/)**.

1. Open ModelCraft (in the browser at https://getcadcraft.com/use/modelcraft, or in CadCraft Studio). Close the "Start modeling" card with its x, and in the units picker at the bottom right choose **m**.
2. Press R for the Rectangle tool and click once on the ground. Type `4m,3m` and press Enter.
3. Press P for Push/pull, click the rectangle, type `2.5m` and press Enter.
4. Press Space to go back to Select, press Ctrl+A to select everything, then press Shift+G (or the **Group** button).
5. Read **Entity info** on the left.

The box, selected, and in Entity info:

```
Group
Solid   Yes
Volume  30 m³
Width (red)    4 m
Depth (green)  3 m
Height (blue)  2.5 m
```

4 × 3 × 2.5 = 30. Change the height in Entity info and the volume follows.

## The examples

| Example | What it shows |
|---|---|
| [Box volume](examples/model-box-volume/) | Draws a rectangle from typed sizes, pulls it up into a box with Push/pull, makes the box one group and reads its volume from Entity info. |
| [Contours of a column every 30 mm](examples/model-contours/) | Contours (new in 0.13) cuts an object at level planes a set distance apart and keeps each cut as a closed curve, one object per level, in a group of its own. |
| [Stretch a column and keep its volume](examples/model-deform-stretch/) | Deform is a new modifier in 0.13 that bends, twists, tapers or stretches a mesh without changing it until you press Apply. |

Every example was run on ModelCraft 0.13 in the browser, and its page quotes what the app showed.

## More, outside this repository

The [examples repository](https://github.com/getcadcraft/examples) holds the examples of all eight apps, with recipes for the command line and for your own AI assistant.

## Add your own

An example is a folder with a `README.md` (what it does, how to run it, what you should see), the file to open or load and a `screenshot.png`. Open a pull request, or send it to us at [getcadcraft.com/suggest](https://getcadcraft.com/suggest). Examples here are Apache-2.0, like the rest of the repository.
