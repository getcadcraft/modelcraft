---
title: Digital twin: give a part from a STEP file a job
summary: Make a face of an imported part a conveyor surface, a joint or a sensor. The part is not changed; the job is saved with the file.
section: tasks
order: 60
keywords: step, imported cad, conveyor surface, joint, sensor, behaviour, face, axis, limit, photo-eye, behavior
---

An imported part is just shape. Under {{ui:Behaviors on imported parts}} you tell the twin what a face of it does. The part is not edited. The job is saved in the model file and the run reads it.

## Add a job

1. Import a STEP file into ModelCraft.
2. Choose the {{ui:Job}}: {{ui:Conveyor surface}}, {{ui:Joint}} or {{ui:Sensor}}.
3. Press {{ui:Pick a face}} and click a face of the part in the view. Esc stops picking.
4. Fill in the few numbers that job needs and press {{ui:Add this job}}.

| Job | The face | You set |
|---|---|---|
| Conveyor surface | A flat face that points up | Which way it moves loads (along or across its long side, either way) and the speed in meters a second |
| Joint | A flat face (its normal is the axis) or a round face (its axis) | Turning or sliding, the lowest and highest value, where it starts, the rate. Degrees for turning, meters for sliding |
| Sensor | A flat face | How far it looks out, in meters. The beam leaves the face along its normal |

A conveyor surface is treated as the smallest rectangle that holds the face, along the direction you chose. A face that points down is refused, and so is one tilted across the direction (the direction has to run along the slope). The message says which.

## Test a job

{{ui:Test}} runs it with the load size and friction from {{ui:Will the load ride?}}.

- A conveyor surface: a load starts at rest at the near end and is timed to the far end, beside the time the friction formula gives. A load already at belt speed is timed too.
- A joint: moved to its highest value at its rate; it stops at its limit and says so.
- A sensor: a load is put on the first conveyor surface and the beam reports when it breaks and clears.

The solver carries a load about 3 % faster than the belt, so times can come out a little short of the formula.

## When the part changes

If you import an edited version of the part, press {{ui:Check against the part again}}. A job finds its face again when the same plane or axis is in the same place. It says whether the face was found as it was, found under a new number, or found with a different size. If no face fits, or two fit equally well, the job stays in the file, does nothing, and says why. Pick the face again to repair it. Nothing is guessed.

## Let Material flow read the job

Each job in the list has a {{ui:Material flow item}} choice. Pick an item of the Material flow layout and its numbers come from the job:

- A conveyor job gives a belt (or incline) its length, as long as the face is along the belt, and its speed. The items after it move along, so the layout still joins up.
- A joint gives a station or transfer its time: one swing out to the far limit and back, twice the travel divided by the rate.
- A sensor gives a photo-eye its place on the belt it is on, where its beam meets that belt. The belt must be a conveyor job too.

Under the job the panel says what Material flow read, or why it could not (switched off, item missing, wrong kind of item, face not found). The flow layout itself is not changed: the link is kept with the job. Run again after you change a link.

## Joints in the view

When a run is playing, a joint that is linked to a flow item moves while a load is on that item. It leaves its start toward the farther limit at its rate and comes back at its rate after the load has gone. The part itself moves in the view. This is only how it is drawn: the model file and the undo history do not change, and the part is back where it was when the joint is home, the run is dropped, {{ui:Draw as equipment}} is switched off or the add-on is switched off.

## Parts a joint carries

A joint can take other parts with it, like a gripper on an arm or a box on a lift. In the list, each joint has {{ui:Carries (move with this joint in the view)}} with a tick box for every other part. Tick the parts it carries.

- A carried part moves exactly as the joint's part does: turned about the same axis, or slid the same distance.
- A carried part can have a joint of its own. Its axis is carried along, so its own motion is added on top. A part it carries in turn follows both.
- If two joints list each other, each part still moves once; the loop is not followed round.
- The ticks are saved with the joint in the model file. A part that is no longer in the model is skipped, and the joint says so, until it comes back.

## Round faces

A hole or shaft is read as a round face when every point of it sits on one circle. That holds even when the importer cut it into slanted triangles. The axis is then fitted to the points, not just taken from the triangles' directions, so a joint turns about the true axis. A face that is only nearly round, such as an oval hole, a fillet corner or a cone, stays a plain "other" face and cannot be a joint axis.

## What this does not do

Carrying is drawn in the view only: a conveyor surface or sensor on a carried part stays where it is in the physics check. Jobs not linked to a Material flow item only run in the physics check on the part itself. This is not a safety validation.
