# Box volume

app: modelcraft
version: 0.13
status: ready
license: Apache-2.0

## What it does

Draws a rectangle from typed sizes, pulls it up into a box with Push/pull, makes the box one group and reads its volume from Entity info. It shows that every size in ModelCraft can be typed, with a unit, and that the model checks itself: the box is a closed solid and its volume is worked out for you. `box-volume.modelcraft` is the model saved from these steps (made in ModelCraft itself, free to use); you do not need it to follow along.

## Run it

1. Open ModelCraft (in the browser at https://getcadcraft.com/use/modelcraft, or in CadCraft Studio). Close the "Start modeling" card with its x, and in the units picker at the bottom right choose **m**.
2. Press R for the Rectangle tool and click once on the ground. Type `4m,3m` and press Enter.
3. Press P for Push/pull, click the rectangle, type `2.5m` and press Enter.
4. Press Space to go back to Select, press Ctrl+A to select everything, then press Shift+G (or the **Group** button).
5. Read **Entity info** on the left.

## What you should see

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

![A 4 m by 3 m by 2.5 m box and its volume in ModelCraft 0.13](screenshot.png)
