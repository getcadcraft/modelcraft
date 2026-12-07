# Stretch a column and keep its volume

app: modelcraft
version: 0.13
status: ready
license: Apache-2.0

## What it does

Deform is a new modifier in 0.13 that bends, twists, tapers or stretches a mesh without changing it until you press Apply. Here the 360 mm column of the sample file is stretched by a factor of 0.5: it becomes 1.5 times as tall and thinner across, and its volume stays the same.

`modelcraft-split.modelcraft` is a public sample file (two parts in millimeters: a 300 mm cube and a 120 mm by 360 mm column). It is free to use.

## Run it

1. Open ModelCraft (in the browser at https://getcadcraft.com/use/modelcraft, or in CadCraft Studio). Press **Open** (the folder button at the top left) and choose `modelcraft-split.modelcraft`.
2. Click the tall orange column. In **Entity info** press **Convert to mesh**. (Tip: drag the divider above Browser downward to give Entity info more room.)
3. Under Modifiers choose **Add a modifier…** then **Deform (twist, bend, taper, stretch)**.
4. Set **Kind** to **Stretch**, leave **Axis** at **Z (blue)**, type `0.5` in **Factor** and press Tab. The column grows in the view; nothing is changed yet.
5. Press **Apply**.

## What you should see

Entity info before Apply, and after:

```
                 before      after
Width (red)      120 mm      98 mm
Depth (green)    120 mm      98 mm
Height (blue)    360 mm      540 mm
Volume           4045393 mm³ 4045393 mm³
```

The Modifiers list is empty again: the stretch is now part of the mesh.

![The stretched column in ModelCraft 0.13](screenshot.png)
