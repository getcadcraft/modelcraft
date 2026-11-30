---
title: Robot cells: getting started
summary: Load a robot from a URDF file with its meshes, build a cell around it, teach points and check a program for collisions, joint limits, singular poses and cycle time, then save it as a file or run it against a simulated PLC. A design and learning aid: it does not run a robot.
section: start
order: 1
keywords: robot, robot cell, URDF, mesh, STL, collision, interference, joint limit, singularity, path planning, cycle time, offline program, PLC, signals, add-on
---

## What you'll do

1. Switch the add-on on in {{ui:Settings}} › {{ui:Add-ons}}, then open the **Robot cells** tab. It opens with a sample cell: a six-joint arm, a bench, a post and a gripper.
2. Under **Robot and cell**, drag the time slider to see the arm at any moment of the program. Parts that touch turn red.
3. Under **Program**, press **Check the program**. Read the cycle time, then the list of problems: each names the line, the two parts that touch, and when in the move it happens.
4. Press **Program with a collision**, then **Check the program**, to see what a collision report looks like.
5. To use your own robot, press **Open a URDF file and its meshes** and pick the URDF together with its STL files.

## Teaching a program

One statement a line:

- `point NAME joints a b c …` teaches a point as joint values (degrees; metres for a slide).
- `point NAME pose x y z` or `point NAME pose x y z roll pitch yaw` teaches a tool point in the cell (metres and degrees). The joint values come from inverse kinematics, and a point out of reach is reported.
- `movej NAME` moves all joints together, `movel NAME` moves the tool point in a straight line, and `movep NAME` finds a collision-free path (a planned move). Add `speed 50` for half speed.
- `out N on` and `out N off` set a robot output, `waitin N on` waits for an input (add `timeout 5` for seconds), `wait 0.5` pauses.

## What is checked

Along every move the program is sampled (every 0.02 rad of any joint, every 0.01 m of a straight move) and every sample is checked for: the robot touching the cell, the tool touching the cell or the robot, the robot touching itself (links that share a joint are not tested), a joint outside its limit, and a pose near a singularity. Because samples are checked, a shape thinner than the step can be missed; the step is printed under the cycle time.

The cycle time adds the time of each move and each wait. A joint move takes as long as its slowest joint needs on a trapezoid speed profile; a straight move is limited by the tool point speed and by the joint speeds along the path.

## The PLC in the loop

Open **Cell signals and the PLC**. The signals your program uses are listed with the declarations to paste into your PLC program; write the body, press **Run with the PLC**, and the robot and the soft PLC run on one clock. A robot waiting for an input the PLC never sets is reported as a stall, with the line.

Only the soft PLC is wired here. Connecting the same signals to a real controller is not part of this add-on yet and has not been tested.

## Programs out

Under **Programs out** save the checked program as a step list, a JSON program, a ROS joint trajectory or a script for six-joint arms. Each carries a note that it was generated here and must be simulated and verified on your own controller.

## Real PLC link, robot folders, weld and paint, zones and calibration

Four more folds sit under **Programs out**:

- **Real PLC link** wires the program's signals to a PLC over Modbus TCP. Pick **Stand-in in this page** to try it with no device, tick **Allow writes to the PLC**, and press **Run against the PLC**. **PLC through Studio** talks to a PLC on your network through the Studio app. Reading works for any device. Writing works only to a device you have named under **Device writes** (its address and port, approved in a Studio window): writes are off for every device until then, the line says **Writes are ON** while any device is allowed, every write is logged (**Show the write log**), and **Turn off** puts a device back at once. A refused write says which setting to change. The address table shows which coil carries which signal.
- **OPC UA**, in the same fold, connects to an OPC UA server (binary, security None, anonymous): **Connect and browse** lists its nodes, **Read** and **Write** take a node id such as `ns=2;s=Cell/Setpoint`. The stand-in is a small server in this page. A write needs the same two yeses as Modbus. Tested against a test server, never against a real controller.
- **Robot package folder** opens a folder from a robot maker or your team: URDF files, their meshes, package.xml and joint_limits.yaml. Pick the robot to use. xacro files must be expanded to URDF first.
- **Welding and painting** makes a weld program for a seam (heat input shown) or a paint program for a flat patch (film thickness shown) and adds it to the program text, so the usual checks run on it.
- **Safety zones and calibration** checks the program against keep-out and speed zones, gives a minimum distance for a sensor, and fits measured points to the model to move the robot base.

These are aids: nothing here runs a robot or replaces a safety assessment.
