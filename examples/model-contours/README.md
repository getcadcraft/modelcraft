# Contours of a column every 30 mm

app: modelcraft
version: 0.13
status: ready
license: Apache-2.0

## What it does

Contours (new in 0.13) cuts an object at level planes a set distance apart and keeps each cut as a closed curve, one object per level, in a group of its own. It is how you get the outlines to cut from card and stack. The column of the sample file is 360 mm tall, so a 30 mm spacing gives 11 levels.

`modelcraft-split.modelcraft` is a public sample file (two parts in millimeters: a 300 mm cube and a 120 mm by 360 mm column). It is free to use.

## Run it

1. Open ModelCraft (in the browser at https://getcadcraft.com/use/modelcraft, or in CadCraft Studio). Press **Open** (the folder button at the top left) and choose `modelcraft-split.modelcraft`.
2. Click the tall orange column.
3. Open the **More tools** tab and press **Contours…**.
4. Type `30` in **Spacing between levels** and press Tab. The dialog says "11 levels."
5. Press **Make contours**, then open the **Outliner** tab on the left.

## What you should see

A new group **Column contours** with one curve object for each level; the rings show on the column. The column itself is not changed. The Outliner lists:

```
Column contours
  Column at 30 mm
  Column at 60 mm
  Column at 90 mm
  Column at 120 mm
  Column at 150 mm
  Column at 180 mm
  Column at 210 mm
  Column at 240 mm
  Column at 270 mm
  Column at 300 mm
  Column at 330 mm
```

The top face (360 mm) is not an outline, so the last level is 330 mm.

![Eleven contour curves of the column in ModelCraft 0.13](screenshot.png)
