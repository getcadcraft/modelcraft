---
title: Freeform surfaces (NURBS)
summary: Smooth curves and surfaces for product shells, car bodies and boat hulls — loft, sweep, curve networks, patches from three or four edges with a crown, blends, trims — with G0, G1 and G2 continuity measured on the exact surfaces, solids with union, subtract and intersect, zebra and curvature views, faces fitted to a scan with the error measured, and STEP or IGES files.
section: tasks
order: 106
keywords: stitch, sew, sheet body, open shell, keep as surface, loft to a point, cone, dome, rounded tip, pointed tip, sweep to a point, end in a point, horn, leaf, surface from points, fit a surface, loose points, scattered points, trim by a surface, trim by a solid, keep inside, keep outside, trim two surfaces, mutual trim, crossing line, surface from a net, control point grid, point grid, flat grid, net table, csv surface, unfold, unfold body, paper model, glue tabs, tween, in between, curves between two curves, nurbs, scan, reverse engineering, fit, mesh to surface, point cloud, stl, trim, trimmed, hole, cut, solid, solids, boolean, union, subtract, intersect, difference, sew, closed, freeform, free-form, surface, surfaces, b-spline, bspline, curve, spline, loft, sweep, rail, network, coons, patch, crown, dome, three sided, triangle patch, blend, match, continuity, g0, g1, g2, tangent, curvature, zebra, control points, move control points, drag points, pick a row, pick a column, box select control points, grow selection, edit surface shape, pull point, knots, degree, step, iges, class a, isocurve, isoparametric curve, curve on surface, extract curve, u, v, curve from edges, border, boundary curve, rebuild curve, tolerance, simplify curve, fewer control points, project curve, projection, pull curve, curve onto surface, wrap curve, extend surface, extend up to, up to surface, set edge back, negative length, loft along a centerline, centerline
---

The **Surfaces** panel makes smooth curves and surfaces of the kind used for product shells, car bodies and boat hulls: NURBS, the same math other surface modelers use. Everything is measured on the exact surfaces, never on the triangles you see. Sizes in the panel are in **millimeters**, whatever unit the model shows.

Open it from the right-hand panel: {{ui:Surfaces}} › {{ui:Open the Surfaces panel}}. A model that already has surfaces opens it by itself. To see everything the panel shows, together with the model, press {{key:Shift+Z}} or click {{ui:Extents}}.

## How a command works

1. Press a command (for example **Loft**). The panel says what it still needs: points, curves, a surface edge or a curve end.
2. Pick them: click them in the 3D view, or press **Pick** (or the edge and end buttons) beside each one in the list. For an edge, click near that edge of the surface.
3. Check the options (degree, tolerance, continuity, …) and press **Make**.

Type numbers without a thousands mark: `1000`, not `1,000`. Most boxes for one number take `2,5` as well as `2.5`, but `1,000` could mean a thousand or one, so the panel refuses it, names both numbers and changes nothing. In a language that writes decimals with a comma, `1,000` is 1 (see [A decimal comma](topic:value-box#a-decimal-comma)). In a box for several numbers, such as `x, y, z`, a comma goes between the numbers.

Curves from points take the points typed one per line (`x, y, z` in mm), or **Pick points in the view**: each click uses the same snapping as the drawing tools; press <kbd>Enter</kbd> or double-click to finish, <kbd>Esc</kbd> to stop.

## Curves

- **Curve through points** passes through every point. **Curve by control points** follows a cage of points instead.
- **Insert knot**, **Raise degree** and **Lower degree** change how a curve is described without moving it (lowering refuses when the curve would move more than the tolerance). **Rebuild curve** works **By count** (the number of control points you type) or **To a tolerance** (0.14, in the lab: the fewest control points that stay within that distance, with the ends, their directions and sharp corners kept); the result line says the control points kept and the greatest distance.
- **Match curve** makes one curve's end meet another's with G0 (touching), G1 (same direction) or G2 (same curvature too). **Blend curve** adds a new curve between two ends, G0 to G4, each end with its own choice; with G3 or G4 the bulge is held between 0.4 and 1.6.
- **Path with corner radii** (0.15, in the lab) joins straight runs through your points with an exact arc at each corner: give the points in order and the **Radius** in mm (0 keeps sharp corners). A radius that does not fit is refused, naming the corner.
- **Arc through three points** and **Line between two points** (0.16, in the lab) make a curve anywhere in space from typed or clicked points: the arc starts at the first point, passes the second and ends at the third, and says its radius, center, angle and length (**Whole circle** gives the full circle). Three points on one line, or equal points, are refused; give exactly three points to the arc and two to the line. Both can be the rail of Sweep along one rail.
- **Join curves** takes curves that meet, in any order (0.15, in the lab). **Smooth the corners** (off to start with) rounds the sharp ones within the distance you give, and the result line states the greatest distance moved. **Split curve** cuts one in two.
- **Curve from edges** (0.14, in the lab) copies the border of the surfaces you pick as curves: a curve on each of the four edges, or the outline a surface is trimmed to (tick **Holes too** for its holes). Press **Make**; one Undo takes them all back. The curves do not follow the surface later.
- **Tween curves** (0.12) makes a number of curves in between two curves you pick: type **how many** (1 to 500) and how points are matched. **Parameter** (the default) makes both curves compatible without changing their shape and blends them exactly, so two circles give circles of the sizes in between. **Arc length** pairs the points at the same share of each curve's length and fits the result within the tolerance. **Refit** fits each new curve again with fewer control points within the tolerance. If the two curves run opposite ways the second is turned round, so there is no twist. The new curves are added as curves and both picked curves stay; the result line says how many were made and the largest fitting error.

## Curve from formulas (0.14, in the lab)

**Curve from formulas** draws a 3D curve from the maths of it: type x(t), y(t) and z(t), the range of t and, if you like, named numbers, and the curve appears, ready to sweep along or loft through.

- Each box is a formula of **t**. Operators: `+ - * / ^` and brackets. Known: `pi`, `e`, your named numbers, and the functions `sin cos tan asin acos atan atan2 sqrt abs exp ln log min max`. **Angles are in radians.** Write decimals with a point; a comma separates the arguments of a function (`atan2(y, x)`). The range boxes take formulas too (`6*pi`).
- **Named numbers** are typed as `r = 30; k = 2` and may be used in all three boxes. Change one and run again: the curve is rebuilt in place.
- While you type, a preview line (after a short pause) says how many samples were checked, how many control points the curve needs and the largest distance between the curve and your formulas. The curve is refused if that distance would be over the **Tolerance** (default 0.01 mm).
- A formula that has no finite value somewhere in the range (such as `1/t` through 0), or that jumps, is refused with a message that names the value of t. Shorten the range to leave the gap out.
- A curve that ends where it starts comes out closed, with no gap.
- The curve keeps its formulas and its range, and they are saved in the file. **Double click** the curve in the list (or press **Edit formulas**) to open the boxes again.
- Example, a spring whose pitch grows: x = `20*cos(t)`, y = `20*sin(t)`, z = `2*t + 0.05*t^2`, t from `0` to `6*pi`. It starts at (20, 0, 0) and rises 55.46 mm. Draw a small circle at the start, square to the curve, and use **Sweep along one rail** to make the coil.
- A surface made earlier along the curve is **not rebuilt** when you change the curve: run the sweep again. Editing a curve's control points by hand (insert knot, raise degree and so on) turns it into an ordinary curve, and it no longer remembers its formulas.
- Not built: using a part's parameters by name inside the formulas.

## Surfaces

- **Loft** through two or more curves, **Ruled surface** between two, **Extrude curve**, **Revolve curve**.
- **Sweep along one rail** carries a profile along a path without twisting it; **Sweep along two rails** keeps the profile's ends on both rails. Sweeps are fitted: the status line says how close it stayed to the true sweep.

  **Meets its neighbor** (0.16, in the lab). Where a rail lies on the edge of a surface, **Rail meets its neighbor** (one rail) or **Rail 1** and **Rail 2 meets its neighbor** (two rails) sets how the new surface joins that surface: **Position** (the edges lie together), **Tangent** (no crease) or **Curvature** (it also bends like the neighbor). The box in focus draws its rail bold. The surface beside the rail is found by itself, when one of its edges lies along the whole rail; take the rail from it with **Curve from edges**. With Tangent or Curvature, the profile direction is raised to a higher degree where a straight or simple profile has nothing that can bend, and the rows next to the rail are moved. The result line gives, rail by rail, what was asked and what was measured (gap before and after, tangent angle, curvature difference) and how far the matching moved the swept surface. A rail with no surface along it stays at Position and the line says so, as does a result that falls short of what was asked. A neighbor edge that was trimmed away is refused. With one rail, the side matched is the end of the profile that lies on the rail. The join is kept as a link, so **Problems** lists it if the neighbor is later changed.

  **Try it.** Make two flat sheets: **Curve through points** `0, -40, 0` and `0, 0, 0`, then **Extrude curve** with direction `100, 0, 0`; the same with `0, 40, 12` and `0, 74.641, 32` (a sheet tilted 30°). Run **Curve from edges** on each sheet, draw a line from `0, 0, 0` to `0, 40, 12`, then **Sweep along two rails**: pick the line, the floor sheet's edge at y = 0 and the tilted sheet's edge at y = 40. With Position on both rails the measured angles are about 16.7° and 13.3°. With Tangent on both they are 0°, and the surface moves by up to about 1.25 mm; look at the joins with the **Zebra** view.
- **Surface from a curve network** passes through a grid of curves (the first picks are the profiles, the rest the guides). **Patch from four edges** fills four curves that meet at their corners. Each edge has its own box, **Edge 1** to **Edge 4** (in the order you picked the curves), set to **Position**, **Tangent** or **Curvature**; the box in focus draws its curve bold in the view. Where a surface lies along an edge and the box says Tangent or Curvature, the patch is matched to it (opposite edges first, then the other pair) and stays linked: if you later change that surface, **Problems** lists the edge with a **Match** fix. The result line gives, edge by edge, what was asked and what was measured (gap, angle, curvature difference); an edge with no surface along it stays at Position and the line says so, and an edge that reached less than asked says that too. Each box is for one edge; curvature on all four at once is not yet checked.

  **Three curves and the crown** (0.16, in the lab). Three curves that close a triangle also make a patch: pick them and run. The fourth side is shrunk to the corner the second and third curve share, so there are three **Edge** boxes. **Crown (mm)** lifts the middle of the patch by that much while every edge stays on its curve; a negative number dishes it and 0 is the plain patch. The middle moves along the patch's own normal there, to the +Z side of the patch, or, where the patch's normal there has no Z part (a level patch in a Y-up part), to the +Y side, then +X. An edge matched to a neighbor keeps its tangent (**Tangent**) or its curvature (**Curvature**) with the crown on. The result line says the height reached. A surface made this way keeps a **Crown (mm)** box on its row in the list, also after the part is saved and opened again: type a new number and the patch is made again from its curves (one undo step), so a later change to those curves is taken in. The box goes away once the surface is edited another way (moved control points, **Match surface**, a transform), and it cannot be changed when one of its curves has been deleted. Not built: a crown on surfaces made by other commands, a crown that is off center or along a chosen direction, and a crown on a fill of five or more edges (use its **Height**).
  **Fill hole** (0.16, in the lab) fills a hole bounded by **five to eight edges** (three and four edges belong to **Patch from four edges**). Pick the edges in any order: click near a surface edge in the view or use its edge button in the list, and pick a loose curve with its **Pick** button or in the view. The panel counts them. Each edge has its own box: **Tangent** to start where a surface is beside it (**Position** or **Curvature** can be chosen), and **Position** only for a loose curve. **Height (mm)** (a slider and a number, 0 to start) moves the middle of the fill off the level the neighbors lead to; positive goes to the side the neighboring surfaces face, negative the other way, and with no neighbor the sides follow the order of the edges. A preview with its report appears before you press **Make**. The result is one surface for each edge, kept as a set: deleting one deletes the set, picking one for **Solid from surfaces** picks them all, and one Undo removes them. The surfaces are solved together so that they meet each other tangent.
  The report has one line for each edge (what was asked, then the measured gap, tangent angle and curvature difference) and one for the worst seam between the new surfaces. **Met.** means within 0.01 mm, 0.1° and, for Curvature, 0.001 1/mm or 1 %; **Less than asked.** means the limit was not reached and the number shows by how much, and the surfaces are still made. A warning says so if a surface folds over, which happens where the ring turns inward at a corner. Designer is responsible for confirming values. Where the surfaces shown then close into a solid (for example a box with a five-sided opening), **Join to a solid** appears.
  Fill hole is refused, in words, for fewer than five or more than eight edges, edges that do not close within 0.01 mm, two edges that run straight into each other at a corner, and a surface edge that is partly trimmed away (make a curve of it and pick the curve).
- **Match surface** makes a surface edge meet a neighbor with G0, G1 or G2 (a patch from four edges does this for each edge as it is made); **Blend surface** adds a surface between two edges.
- **Offset surface**, **Rebuild surface**, and knots and degree for surfaces.
- **Extend surface** (0.16, in the lab): pick an edge and a **Length (mm)**, then choose the **Kind**. **Curving on** (the default) carries the surface on as it was going and replaces it. **Straight on** adds a new flat-running strip beside the surface and leaves the surface as it was. With Straight on, **Angle (degrees)** 0 keeps the strip tangent to the surface; an angle up to 90 tilts it toward the front of the surface, a negative one toward the back. **Length at the end** (blank = the same) makes the length change along the edge, **Evenly** or **Eased** (gently at both ends), measured by distance along the edge from the end the edge starts at. Example: on a flat patch 100 by 60, take a long edge, Straight on, length 20: a strip 20 wide in the same plane, area 2000. With angle 30 the far edge is 10 above the patch and 17.32 out, and the result line says the two meet with a corner of 30 degrees. With length at the end 40 the strip is 20 wide at one end and 40 at the other, area 3000. Undo removes the strip in one step. An edge that has shrunk to a point, or that a trim does not reach all along, is refused.
- **Extend surface, back or up to** (0.16, in the lab): with **Curving on**, a negative **Length (mm)** sets the edge back by that amount, measured along the middle of the surface (a strip cannot be negative). **To: Up to** takes the edge to a target instead of a length: click a surface, a curve or a solid of this panel (a body of the model is a mesh: turn it into surfaces first, for example with SubD cage or Scan fit). **Target** can also be **Plane across X**, **Y** or **Z**, at the distance in **Plane at (mm)** (0 is a base plane). The surface is carried on as far as needed; if the target already crosses it, the edge is set back to it. With **Straight on**, a strip from the edge ends on the target; **Length at the end** and **Changes** are not used with Up to. The target must cross the whole width, from one side edge to the other, or nothing changes and the panel says so. Where the new edge cannot be made a true edge of the surface, it is a trim edge and the result line says so; Match, Blend and Extend then still see the surface’s own edge behind it. Holes of a trim keep their place; a new edge that would run through a hole is refused. The target is used once: changing it later does not move the edge. Example: a flat patch 100 by 50 and an upright surface 30 beyond its long edge: Up to gives 100 by 80; Length -20 gives 100 by 30.

### Surface from points (0.16, in the lab)

**Surface from points** (Surfaces group) lays one smooth surface across loose points, in any order: they need not form a grid.

1. Start the command and give **6 or more points**: type them, one per line (x, y, z in mm), or press {{ui:Pick points in the view}} and click them, then press Enter or double click to finish. {{ui:Add a reference or sketch point…}} takes a point that is already in the model.
2. **Tolerance (mm)** is how close the surface should come to every point. **Smoothness** (1 to start with) evens out rough measured points: raise it by factors of ten, and the surface may pass further from them.
3. Press **Make**. The result line gives the largest and the mean distance from the points to the surface, and names the furthest point by its number, which is lit in the view. If the largest distance is more than the tolerance, the line says so; the surface is still made.

The surface covers the smallest rectangle round the points in the plane that fits them best, so it can reach a little past the outer points; trim or thicken it as any other surface. One **Undo** removes it. It does not follow the points afterwards.

Nothing is made for fewer than 6 points, more than 2000, points all on one line, or two points one above the other (seen across that plane): one surface cannot pass through both, so split such a shape into parts.

**Try it.** Type `0, 0, 0`, `50, 0, 0`, `100, 0, 0`, `0, 50, 0`, `50, 50, 10`, `100, 50, 0`, `0, 100, 0`, `50, 100, 0` and `100, 100, 0`, then Make: a shallow dome through all nine.

### Surface from a net (0.16, in the lab)

**Surface from a net** makes a B-spline sheet from a grid of points. Choose a **Source**:

- **Picked curves**: two or more curves with the same number of control points. Their control points are the rows, in the order you pick the curves. A curve drawn the other way round is turned round so the net does not twist, and the result line says how many were.
- **Table file**: the table that **Control net** saves (row, column, weight, x, y, z, one point a line). **Choose a table file** reads it into the box, where you can change numbers or type the whole table. A spreadsheet's semicolons or tabs, and then decimal commas, are read too. A table holds no knots or degrees: the knots are evenly spaced and the degrees are the ones on the card. Where a surface with the very same net is already there, the line gives the difference between the two.
- **Flat grid**: **Rows** and **Points in a row** evenly spaced over **Size along X** and **Size along Y**, on the XY plane from the origin.

**Degree across rows** and **Degree along rows** start at 3 and are lowered to one less than the number of points where there are fewer. **Points are** chooses between **Control points** (the points are the surface's control net, so the surface is drawn toward the inner ones without touching them) and **On the surface** (the surface passes through every point; weights are not used, and the line gives the greatest distance).

For example, a **Flat grid** of 4 by 4 over 90 by 90 makes a flat sheet of 8100 mm² with points 30 mm apart. Raise its four inner points by 20 mm (under **Control net**) and the middle of the sheet stands 11.25 mm high while the corners stay at 0.

Every row needs the same number of points, with at least two rows and two points in a row. The sheet is open: this command does not make a surface that closes on itself.

## How a loft leaves its ends

In the lab (0.14): a loft through curves can leave its first and last curve in these ways. In the **Loft** card, **Start** and **End** each offer:

- **Free** (the default): no condition, the surface is the one you had before.
- **Square to the section**: the surface leaves straight out of the curve's plane, so a loft from a big circle to a small one becomes a bell instead of a cone. The curve must be flat; if it is not, the card says so.
- **Along a direction**: type the direction (x, y, z); the surface leaves the curve that way.
- **Tangent to a surface**, **Curvature with a surface** or **Curvature change (G3)**: the curve at that end must be an edge curve of a surface (use **Curve from edges** or **Isocurve** to get one). Pick that surface's edge when the card asks, and the loft runs on from the surface; with Curvature the bend matches as well. The card shows the largest angle, the gap and, for Curvature, the curvature difference, measured on the finished surfaces, and the join is listed in the continuity table.

- **Curvature change (G3)**: as Curvature, and the bend also changes at the same rate as on the surface beside it, so reflections run across the joint without a visible change. Pick the surface's edge as for the others. It works best with a surface of degree 3 or more, without a crease near the edge, and with Strength near 1. The card adds a fourth number, the **curvature change difference** (per mm²: how differently the two surfaces' bends change going across the joint), and **Reached**: curvature change (G3), curvature (G2), tangent (G1) or position (G0). G3 counts as reached when the fourth number is 0.00001 per mm² or less, or within 1 % of the larger rate, at all 33 places measured along the joint. When it is not reached nothing is refused: the loft is built as closely as it could be and the card says which level it got to. The fourth number and the level are shown for Tangent and Curvature ends too, so you can compare. G3 makes a surface with many more control points.

**Strength** says how far the surface keeps its leaving direction: 1 is as far as the next curve is away, 2 twice that, 0 means Free. Not built: end conditions on the Loft feature of the PartCraft history, conditions along the sides. Untested: closed lofts and lofts through more than 50 curves.

## A loft or a sweep that ends in a point

In the lab (0.17). A **Loft** can start or end in a point, and both sweeps can run down to a point.

**Loft to a point.** In the **Loft** card, type **Point (x, y, z)** in mm, or press **Pick a point** and click in the view (a corner of a body is taken exactly). **Point** says whether it comes before the first curve or after the last. **Tip** is **Sharp** (a cone: the surface runs straight into the point) or **Rounded** (a dome: the surface is smooth over the top, square to the line from the middle of the next curve to the point). **Fullness** makes a rounded tip blunter (above 1) or slimmer (below 1). With a point, one curve is enough; you can pick as many curves as you like, in order, for example a square, a circle above it and a point above that. Curves must be curves of the Surfaces list: take a body's edges with **Curve from edges** first. The end that is a point has no Start or End choice.

**Try it.** Draw a circle of radius 30 with **Curve from formulas** (x = `30*cos(t)`, y = `30*sin(t)`, z = `0`, t from `0` to `2*pi`), press **Loft**, type the point `0, 0, 50`, pick the circle and press **Make**: a cone. Choose **Rounded** for a dome. To close it, make a disc from the same circle with **Flat surface**, then pick the cone and the disc in **Solid from surfaces**: they join into a solid that STEP keeps closed. The sharp cone's area is 5,495 mm², 8,322 mm² with the disc.

**Sweep to a point.** Tick **End in a point**. Along one rail the profile shrinks evenly and closes on the far end of the rail: a horn. Along two rails the rails must meet at their far ends, and the profile closes where they meet: a leaf or a claw. With **Keep height** ticked too, the height runs down evenly to nothing.

**It refuses, and says why:** a point in the plane of the curve next to it, a point with no curve, a point on a closed rail's sweep, and two rails that meet with **End in a point** off or that stay apart with it on. A point at both ends is not built in the Surfaces workspace.

## A loft along a centerline

In the lab (0.17). A **Loft** can follow a curve that runs through its sections: a bent tube, a horn round a bend, a duct that changes from round to square as it turns.

In the **Loft** card, pick the section curves in order, then press **Pick the centerline** and click the curve (in the view, or with **Pick** in the list). The row shows its name; **Clear centerline** takes it away. Press **Make**. The line under the card says how many outlines were placed in between and how far the surface is from them at most (the aim is 0.01 mm).

- Each section keeps its place. A flat section belongs where the centerline crosses its plane; another one at the point of the curve nearest its middle. A section does not have to be square to the curve: it stays as you drew it.
- Between the sections the outline is blended as in a plain loft and carried along the curve without twisting. The surface passes through every section you drew.
- A centerline drawn the other way round is simply turned. **Start** and **End** work as in any loft; next to an end that has a condition the surface eases into the curve.
- A loft may end in a point if the centerline ends at that point (within 0.001 mm).
- Sections must be curves of the Surfaces list: take body edges or sketch curves with **Curve from edges** first.

**Try it.** With **Curve from formulas** make three curves. Circle A: x = `10*cos(t)`, y = `0`, z = `10*sin(t)`, t from `0` to `2*pi`. The centerline: x = `80 - 80*cos(t)`, y = `80*sin(t)`, z = `0`, t from `0` to `pi/2`. Circle B: x = `80`, y = `80 + 10*cos(t)`, z = `10*sin(t)`, t from `0` to `2*pi`. Press **Loft**, pick A and B, **Pick the centerline**, click the arc and press **Make**: a bent tube of about 7,896 mm². Make B with 5 in place of 10 and the tube becomes a horn that narrows evenly. Without the centerline the same two circles give a straight, slanted tube.

**It refuses, and says why:** a centerline with a corner or one that is closed; a section the curve does not reach; sections the curve passes out of order, or two at one place; a bend tighter than the outline is wide on its inner side; a point that is not at the end of the curve; the centerline also picked as a section. A corner or a tight bend is marked in the view.

**Not the same as** a sweep, which carries one profile along a rail, or the centerline of the solid **Loft** in the part history, which builds a solid from sketches. Not built: guide curves beside a centerline, a closed loft along a centerline.

## Checking the quality

The **Shared edges** table lists every edge two surfaces share, with the gap (mm), the angle between them (°) and the curvature jump (1/mm), and whether that makes it G0, G1 or G2. An edge worse than you asked for is also in **Problems** (the ⚠ button in the app bar) with a **Match** fix.

**Show as** › **Zebra stripes** and **Curvature (Gaussian)** come from the exact surface: stripes that run on unbroken across an edge mean G1; stripes that also keep their width mean G2. Curvature is blue where the surface is a saddle, red where it is a dome and white where it is flat. **Control points** draws the control nets.

G0–G2 are measured at 33 points per edge. G3 and G4 are measured for **Blend curve** only (the first and second change of curvature along the arc, at both ends). Surface G3 and "class A" quality are not measured and are not claimed.

### Curvature comb and isocurves

Two check boxes sit beside **Show as**.

- **Curvature comb** draws a comb on every curve and on the four edges of every surface: at 65 points along the curve, a tooth pointing away from the center of the bend, as long as the curvature there. One scale serves every comb, chosen so that the longest tooth is a tenth of the longest curve, so you can compare curves with each other; a line joins the tooth tips. Under the check box the panel prints the largest curvature (1/mm) and the radius it means (mm). A straight curve has no teeth. The numbers come from the exact curve, not from the drawn lines.
- **Isocurves** draws 4, 8, 16 or 32 lines each way on every shown surface (lines of constant u and of constant v, evenly spaced in the surface's own parameters). They show how the surface is laid out and where it is dense or stretched.

Both only change how you look; they are not saved in the file. Hidden items show neither.

### Reverse normal

**Reverse normal** (in the Surfaces group) turns a surface over: the same shape, with the side that faced you now the back. Pick the surface and press Run. A trim follows the surface. A face of a solid is not turned over (a solid's faces always point out of it), and the panel says so. Undo gives the first side back.

### Fair a surface

**Fair surface** (in the Surfaces group) smooths a wavy surface within a tolerance you type. Pick the surface, type the largest distance it may move (Tolerance, in mm), and press Run. The inner control points move toward the average of their neighbors, pass after pass, while the surface stays within the tolerance of the one you started with; the edges do not move, so the joints with neighboring surfaces stay put. The panel then says how many passes it made, how far the surface moved at most, and the roughness before and after. Roughness here means how fast the bending changes over the surface (in 1/m²): a plane and a sphere are 0, a wavy sheet is large. It is a measured number for comparing a surface with its own faired version, not a surface quality class. It stops when the next pass would leave the tolerance, when another pass gains nothing, or at the number of passes you set (Most passes). A face of a solid is not faired. Undo gives the first surface back.

### Rebuild a surface

Start **Rebuild surface** and pick the surface. Choose how in **Rebuild** and, for **By count**, how you give the size in **Size as**:

- **Control points** (the way it always was) gives the surface the number of **Control points in u** and **in v** you type; each must be at least the degree plus 1, or nothing is done and the panel says so.
- **Spans** counts the pieces between knots instead: the surface gets spans plus degree control points in each direction, so 6 × 4 spans of degree 3 make 9 × 7 control points.
- **To a tolerance** finds the fewest control points of the degrees you give that stay within the **Tolerance** (mm) of the surface as it is.

**Tolerance** with By count: leave it at 0 to rebuild whatever the distance; type a value to keep the new surface only when it stays that close. When it does not, nothing changes, there is no new step in the history, and the message names the distance reached and the distance you allowed.

The result line gives the new control points, degrees and spans, the size before, and the greatest distance from the surface as it was (rounded up), with "Within the n mm allowed" when you typed a tolerance. The distance is measured, not proved: on a grid of at least 8 points in each span of both surfaces, with the worst places searched again. The result is fitted from points, so a surface with weights comes back without weights. A trimmed surface keeps its trim and the trim stays in the same place; a trimmed surface whose parameters do not run from 0 to 1 is refused, with a message that says so.

### Pull out an isocurve

**Isocurve** (in the Surfaces group) keeps the curve of a surface at a place you type as a curve of its own. Use it as a rail or a section for another command, or to measure along the surface. Pick the surface, choose the options and press Run.

- **Direction**: **Along u** gives a curve that runs in the u direction, **Along v** one that runs in the v direction, **Both** makes the two sets.
- **Where (0 to 1)**: the share of the surface's own range in the other direction (0.5 is half way). It is used when **How many** is 1; outside 0 to 1 it is refused in words and nothing is made.
- **How many** (1 to 64): with more than one, the curves are spread evenly. **Include the edges** on puts the first and last on the two edges; off leaves the edges out.

The curves are exact (no points are fitted) and each is a free curve in the list: every curve command accepts it. The curve does not follow the surface when the surface changes later. On a trimmed surface the curve runs over the whole surface under the trim, and the panel says so. A face of a solid is allowed; the solid does not change. Undo removes all the curves of one run.

Not built: a curve tied to the surface, a click on the surface to say where, isocurves in a PartCraft sketch, a curve cut to the trim.

## Trim a surface

The **Trim** group cuts a surface without changing its shape: the surface keeps all its control points, and only the part inside the outline is shown, counted and written. **Trim to a rectangle** and **Trim with a circle** work on a share (0 to 1) of the surface in each direction, so they need no picking in the view; **Trim by a curve** takes a closed curve that lies on the surface (it is projected into the surface, and refused in words when it is open or more than the tolerance away). Tick **Cut a hole** to remove the inside of the outline; leave it off to keep only the inside. A surface can have one kept outline and any number of holes; an outline that crosses another is refused. **Remove the trim** shows the whole surface again. The cut edges follow the outline exactly; the panel's Undo takes a trim back like any other step.

STEP carries the trim as the face's bounds and IGES as a trimmed surface (entity 144); both read it back.

### Trim by a surface (0.16, in the lab)

**Trim by a surface** cuts two surfaces against each other along the line where they cross. Choose it in the {{ui:Trim}} group, click the first surface **on the side you want to keep**, click the second one the same way, and press {{ui:Make}}. Both stay whole surfaces underneath, so **Remove the trim** brings either of them back, and one Undo takes the whole step back.

- **Trim both** (on) cuts both. Turn it off to cut only the first surface; the second is only the cutter.
- **Keep the crossing line as a curve** adds the line to the list, for a sweep or any other curve command.
- **Tolerance (mm)**: how closely the trim outline follows the line. The result gives the line's length, its greatest measured distance from both surfaces and the areas left.

**Try it.** Make a flat sheet 100 by 100 and a second sheet 120 wide and 80 high standing through its middle, 40 above and 40 below. Click the flat sheet on one half and the standing sheet above the flat one: an L of two half sheets is left, 5000 and 4800 mm². The standing sheet sticks out 10 mm past the flat sheet on each side, so there the cut is carried straight on to its edges, and the result says so. That is done only for a straight line that stops short by no more than a quarter of its length.

Refused, in words, with nothing changed: surfaces that do not cross, or only touch; a line that stops inside a surface that is to be cut (extend the other surface first, or turn **Trim both** off and cut the other one); several separate crossing lines with Trim both on (with it off, the line nearest your click is used); a line that runs through a hole, or across the seam of a closed surface such as a full tube or a revolved shape. The two trimmed sheets are not joined into one.

**Sheets of several surfaces** (0.16, in the lab). Surfaces that are joined edge to edge count as one sheet: a click on any one of them takes the whole sheet (all shown surfaces joined to it that are not part of a solid), and the second click looks through it. The crossing line is followed from surface to surface, the side you click stays on every surface it reaches, a surface that lies wholly on the other side is removed, and the kept surfaces stay separate surfaces that still share their edges. One Undo takes the whole step back. The line must cross right through both sheets (only the first with **Trim both** off); where a sheet ends before the other one's outer edge, a straight last stretch is carried on as above, but never past a join inside a sheet. If the kept part of one surface is in two places, a second surface is added for it. **Try it.** Make a flat sheet, a quarter round and an upright sheet in a row, and cross them with two upright sheets joined at an angle: click the flat sheet on one side and the angled sheets above it.

Also refused on sheets, with nothing changed: two clicks on the same sheet; a line that branches; a line that runs along the join between two surfaces for part of its way (the two are named).

### Trim by a solid

**Trim by a solid** cuts a surface, or a sheet of several joined surfaces, along every line where it passes through the faces of a solid. Choose it in the {{ui:Trim}} group, click the surface, then click a face of the solid (or use **Pick** beside the solid in the list), choose the **Part to keep** (**Inside the solid** or **Outside the solid**) and press {{ui:Make}}. The solid does not change. Several crossings are cut in one step, and one Undo takes the whole step back.

- A click takes the whole sheet: the shown surfaces joined edge to edge to the one you click.
- A kept part that ends up in several places becomes one surface for each, and a part that hangs together only across the seam of a closed surface comes out as two or more surfaces that meet there. A trimmed surface stays whole underneath, so **Remove the trim** brings it back.
- A surface wholly on the side to keep is left as it is. One wholly on the other side is removed.
- **Tolerance (mm)**: how closely the trim outline follows the cut.

**Try it.** Make a box solid of 100 mm and a flat surface at half its height that sticks out on all four sides. Trim it by the box, keeping the inside: a square of 10,000 mm² is left. Undo, choose **Outside the solid**, and the frame around the box is left.

A surface that only rests on the solid with an edge or a corner counts as outside. It is refused, with nothing changed, when part of it lies on a face of the solid, when it meets the solid at too flat an angle, when a line cannot be followed, and for some lines that run through the pole of a ball surface or the tip of a cone surface. Not tried: imported surfaces and solids, and solids of more than 200 faces.

## Put a curve onto a surface

**Project curve onto surface** throws a curve onto a surface along a direction (X, Y, Z or their opposites, the way the view looks, or three typed numbers) and keeps what lands as a new curve named "Curve on Surface". **Pull curve onto surface** moves every point of the curve to the nearest point of the surface instead, so it does not need a direction. Both leave the curve and the surface as they were.

Pick a curve, then a surface; more curves or surfaces may follow, and every curve is put onto every surface. A curve that only partly lands on the surface gives an open piece that ends on the surface's border (**Carried on**, below, can take it past); a curve that lands in several places (or on the near and far side of a closed surface) gives one piece for each. Without **Both senses** only the nearest hit in the chosen direction counts (**Carried on**, below, has its own rule); with it every hit along the line counts, in both senses. With **Where the piece ends** left at **At the edge**, a part of the surface that was cut away by a trim takes no curve. Where the direction runs along the surface the place is ill-conditioned: the piece stops there and the card says so. The card shows how many pieces were made and the greatest measured distance of the new curves from the surface; a curve that does not reach the surface adds nothing and says so (with **Carried on**, reaching the part carried on counts too). The new curves can be used like any other: **Trim by a curve**, **Loft**, **Sweep**.

**Where the piece ends** says what happens to a curve that runs past the edge of the face, with Project and with Pull:

- **At the edge** stops the piece there, as the trim leaves it.
- **Whole surface** uses the parts a trim took away too, holes included, up to the surface's own border; where such a part lies in front of the face, the piece goes there.
- **Carried on** does the same and goes on past the border, onto a copy of the surface continued by **Reach past the border** (in mm). The copy follows the surface's own run, the same way **Extend surface** does: a plane stays a plane and an arc stays on its circle. The reach is measured along the middle of each border, so on a surface that fans out it is shorter at one end of a border and longer at the other. Trims are not followed. Where the curve meets the surface itself, the piece goes there and the copy takes it on from there. On a folded or rolled surface the copy can pass between the curve and another part of the surface: a piece already carried on stays on the copy there. A side where the surface closes on itself or comes to a point has no border to carry on past, and the card says so when there is none at all. A reach the surface cannot be carried by (it would turn back on itself, or go round many times) is refused: type a shorter one.

The surface itself does not change. With **Whole surface** and **Carried on** the card also says how much of the new curves lies off the face. Their distance from the surface is measured from the surface the curve was put on, carried on or not. A long reach on a freely curved surface can bend far away from the surface or back across it; look at the result.

Not built: projecting onto faces of a solid outside the Surfaces workspace, a projected curve that follows later changes, curves in space as sketches. Untested: surfaces with a pole, more than 100 surfaces at once, a curve that runs along the direction.

## Solids and Booleans

The **Solids** group turns surfaces into closed bodies and combines them. A solid here is a set of the panel's own surfaces that together close a volume; its faces stay exact NURBS surfaces with their trims.

- **Box solid**, **Cylinder solid** and **Sphere solid** make one from typed sizes (in mm): a box of six flat faces, a cylinder of a round side and two flat ends trimmed to the circle, a sphere of one revolved surface.
- **Solid from surfaces** groups surfaces you made yourself. Pick them, or pick none to use every shown surface that is not in a solid yet. They are sewn together within the tolerance: if they do not close, nothing changes and the panel says how many edges stay open and how close they must meet.
- **Union**, **Subtract** (the second solid is taken away from the first) and **Intersect** (only what both share) take two solids: click a face of each in the view, or press **Pick** in the **Solids** list. Tick **Keep the two solids** to leave them beside the result.

A Boolean keeps every face on its own exact surface and cuts it with new trim outlines along the intersection. The result line gives the measured numbers: how far the solid engine's points had to move to sit on the exact surfaces (never more than the tolerance), how close the intersection points are to both surfaces (usually a few millionths of a millimeter), the volume, and whether the new faces close again when they are sewn afresh from their exact surfaces. Volumes are measured on triangles within the tolerance (0.05 mm unless you set another), so a sphere's or cylinder's volume reads slightly under the exact one: a smaller tolerance comes closer. A Boolean that cannot be done cleanly (the solids share nothing, an outline would cross itself) is refused in words and changes nothing. One Boolean is one step of the panel's **Undo**.

In the **Solids** list, **Ungroup** keeps the faces as plain surfaces; the bin removes the solid and its faces.

**Add to the model** (in the **Solids** list) puts a copy of the solid into the model as one closed group, its faces as triangles within 0.05 mm, in one step of the model's Undo. It then works with the model's own **Union**, **Subtract** and **Intersect**, push-pull and the 3D-print check; the exact solid stays in the panel.

## Fillets and thickening

**Fillet between faces** rounds the edge where two faces of one solid meet: pick the two faces (in the view, or with **Pick** in the list), type the **radius** and, for a radius that changes along the edge, the **radius at the end** (0 keeps one radius). A ball of that radius is rolled along the edge touching both faces; with **Section** on **Circular** (the default) the fillet is the exact circular arc it leaves at each point, joined into one surface, and the two faces are trimmed where the ball touches them. An outside edge loses material, an inside corner gains it. The result line gives what was measured: how far the fillet surface is from the rolling ball between the points it was built from (points are added until it is within a quarter of the tolerance), the largest angle between the fillet and each face along the touch lines, and the same numbers as a Union. A radius that does not fit (the ball would leave a face, or a face curves tighter than the radius) is refused, naming the face, and nothing changes.

**Section and second distance** (0.14, in the lab). **Section** chooses the shape of the round between the touch lines, which stay where the ball puts them: **Circular** is the plain arc; **Conic** is a flatter or sharper round set by **Rho** (0.05 to 0.95: 0.5 is a parabola, lower is flatter and takes more away, higher is sharper and takes less); **Curvature** is a round whose curvature at each touch line equals that of the face, so the stripes of a zebra check cross the line without a kink (a circular round has a jump of about 1 / radius there on a flat face). **Tangent** is a round with a **weight** (0.2 to 3): 1 is the circular arc, more keeps to the faces longer before it turns, less turns early. A weight an edge cannot take is held back and the result line says the largest it takes. Tangent works with two distances; it is refused with radius points and a constant width. It is the one shaped section that also works with **one setting along a run** of edges that flow into each other; keep that tick on for such a run. Type a **second distance** above 0 to let the round reach that far onto the second face while the radius box is the reach on the first face: no ball is used, the touch point on each face is that far from the edge, measured along the face in the plane square to the edge (on a curved face, such as the wall of a round boss, along its curve), and Circular is greyed (use Conic, Curvature or Tangent). A face that ends before the distance is refused, and a second distance does not go with **one setting along a run**: untick it. Where several rounded edges meet at a corner, rounds with two distances are mitered (a crease, not a blended corner). On some crossing curved walls the solid engine cannot cut a shaped round; it then says so and changes nothing. Other sections than Circular meet at a corner as a crease, never as a sphere patch. The result line names the section and gives the **curvature difference** across the touch lines, measured on the exact surfaces (1 / mm), next to the angle. Not checked: radii under 0.1 mm.

**Swap sides** (0.14, in the lab). When the long side of a round with two distances lands on the wrong face, click **Swap sides** beside the second distance (it works while the second distance is above 0). The radius box and the second distance trade numbers, and the preview follows; the picked faces keep their order. Click into the radius box to see the first face tinted with its number on it, and into the second distance to see the second face. With several edges picked, each edge is swapped on its own first and second face. 

**Radius at points and constant width** (0.14, in the lab). Under the radius box, **Size** chooses how the round is sized: **Radius** (as before), **Radius at points** or **Constant width**. For points, a list gives rows of a place along the edge in percent (from the edge's first end) and the radius there; **Add a point** puts a new one in the widest gap and the cross removes one. The ends use the **Radius** and **Radius at the end** boxes; the round passes through every typed radius, and the points are drawn on the edge in the view. **Smooth** joins the radii with a curve that never swells past the larger of two neighbours or shrinks below the smaller, **Straight** joins them with straight runs. A radius of 0 is allowed only at 0 % or 100 %: the round then tapers out, and its stations stop a small distance short of that end (8 % of the edge) rather than build a section of no size. A radius of 0 anywhere else, points out of order and two at one place are refused. **Constant width** keeps the chord between the two touch lines at the typed width: at each station the ball radius is solved from that station's own touch points and normals (flat or curved faces), starting from the previous station; if no radius fits, the faces are named and nothing changes. The result line gives the radius measured on the built round at each point, or the smallest and largest chord for a width. Points and width exclude each other and the second distance, and are built for the circular section only. On several rounded edges they apply to every picked edge, and are refused on an edge that ends in a rounded corner. A closed edge (all the way round) takes points too (see Along a run of edges), but not two different end radii or a constant width. The typed points are not kept with the file, only the round they made. Not checked: very short edges with a taper (the stations may then be too small to cut), faces that curve sharply across the edge, a width close to the most the faces allow.

**Along a run of edges** (0.16, in the lab). Pick the faces of two or more edges that follow each other and flow into each other without a corner (the straight sides and the arc round a block's top, or the rim of a slot) and the tick **One setting along the chain** shows; it starts ticked when the edges are a run. The edges are put in order for you (the order you picked them in does not matter) and one round is made along all of them, so the radius does not jump where one edge meets the next. The rows of **Radius at points** then give places in percent of the whole run's length, the **Radius** box is the radius at the start and **Radius at the end** the radius at the end. **A radius at each joint** makes a row for each joint (for a run that closes on itself, from its start; for an open run, the joints between edges) at the radius above; type the radius of each row. A run that goes all the way round has no ends: the **Radius** is the radius where no point is set, the smooth setting leaves the start with the same value and slope on both sides, and the straight setting joins the last point to the first. The result line gives the run's length, each place with the radius typed and the radius measured on the built surface, the worst deviation from the ideal ball and the worst jump of the radius at a joint. Edges that meet at more than **1 degree** (a square corner, for example), edges that do not join end to end, three edges that meet at one point, and a run that is not all outside edges are refused, naming the faces; nothing changes. Untick the box to give each edge its own setting, as before. A radius of 0 is not allowed on a run that goes all the way round. Not built: inside (concave) runs, and a constant width or two distances along a run. Check the result line: it says when the finished solid does not close again.

**Fillet several edges** rounds many edges in one step: pick the two faces of the first edge, then the two faces of the next, and so on (a face may be in several pairs, for example the top face of a box in four of them); all edges get the radius you type. Each rounding is worked out on the solid as it was, then they are cut one after the other, so the order does not matter. Where two rounded edges meet at a corner whose other edges stay sharp, the two fillets run into each other along their intersection curve (a crease). Where three rounded outside edges of three flat faces square to each other meet with one radius, the corner is one **sphere patch** tangent to all three fillets (untick **Corners** to get the creased corner instead); an edge must be at least twice the radius long where both its ends are such corners. The result line says how many edges were rounded and how the corners came out. Inside edges can be rounded together as well, but a result that does not close again is only reported (the line says it), so check it.

**Fillet between surfaces** (0.16, in the lab) rounds two surfaces that are not faces of one solid. Start it, click the first surface **on the part to keep**, click the second one the same way, type the **radius** and press **Make**. The ball goes between the two places you click: an arrow on each surface shows its side, and **Flip the first side** or **Flip the second side** turns it (**Pick** in the list takes the middle of a surface). The two surfaces may cross, meet at an edge, or stand apart by less than the diameter of the ball. A new strip surface of circular arcs is made, and each surface is trimmed back to the line where the ball touches it; **Trim** chooses **Both**, **First only**, **Second only** or **None**. The result line gives what was measured: the largest gap between the strip and each surface, the largest angle at the two edges, and the **tolerance** used.

With **Carry on over smooth faces** ticked (it starts ticked) the fillet goes on, on either side or both, over every face that joins the picked one along an edge with no crease (the normals within 1 degree), face after face, and each face crossed is trimmed. It ends at a free edge, or where the run comes back to its start (the strip then closes on itself). It stops, keeping the strip made so far and saying why, at a crease (the two surfaces and the angle are named) or before a face that bends too tightly for the radius (the face and the largest radius that fits are named). Where a surface goes on past the end of the fillet, the cut is carried straight on to its edge and the line says so; a surface the line cannot cut across is left whole and named. A surface closed on itself, such as a pipe, a round post or a ball, is cut all the way round, or gets an opening where a smaller one runs into it; a post that is only partly on a plate is cut on round the rest of the way where the two ends, carried straight on, meet. A closed surface that one line does not part (a line along a pipe, or once round a ring) is left whole and named too, and so is a surface whose cut would end on the edge of a hole or run over one. A face the fillet covers completely is removed; one past the end of the fillet stays. **One surface** joins the strips into one; without it there is one strip for each pair of faces. One **Undo** takes the whole step back. If the ball cannot touch both surfaces on those sides, nothing changes. **Try it.** Cross a flat sheet with an upright one, click each on one side, and use radius 5.

Only the circular section is built here, with one radius; the other sections, radius points and set-back corners belong to the fillets of a solid. Where the crossing has several separate lines, the one nearest your clicks is filleted.

**Thicken into a solid** gives a surface a thickness: pick it, type the **thickness**, and tick **Other side** to grow it the other way. To grow it both ways, type a **second thickness** for the opposite side (0 keeps one side), or tick **Symmetric** to share the thickness equally, half on each side; Symmetric does not use the second thickness or Other side, so their boxes are hidden. Each offset face is fitted to the surface and measured against it (the result line gives the largest difference from the thickness, the worse of the two sides); walls follow every edge and every trim outline. If the surface curves tighter than the thickness on a side that grows, or another part of it lies closer than the offsets reach, it is refused, naming the surface and the place, and nothing changes.

**Several surfaces at once.** A sheet made of several surfaces that meet edge to edge and run smoothly into each other (a flat, a bend and another flat, for example) can be thickened into one solid: start **Thicken into a solid**, pick the first surface, then the others, and press **Make**. An edge may meet only part of a neighbour's edge. **Other side** and a one-sided thickness are counted from the normal of the first surface picked; the other surfaces are turned to agree with it, so their own normals do not matter. **Symmetric** and the second thickness work as for one surface. Walls are built only round the outer edge of the sheet and round its holes. The surfaces are replaced by the solid in one step, so one **Undo** brings them back. The result line gives the thickness measured on the result (least and most) and the volume. It is refused, with nothing changed, when two surfaces meet with a crease of more than 0.5° (the line names both and gives the angle), when a surface does not share an edge with the others (touching at a corner is not enough), when three surfaces share one edge, or when the faces do not close into a solid.

## Stitch surfaces into a sheet

In the lab (0.17). **Stitch surfaces** (Solids group of the Surfaces panel) sews surfaces that meet edge to edge into **one sheet body**, which may stay open: an open box, a half tube, a tray. It is listed under **Sheets** with the number of surfaces and whether it is **open** or **closed**. A sheet is not a solid.

Pick the surfaces (in the view or with **Pick** in the list), or pick none to take every shown surface that is not in a solid. **Tolerance (mm)** is how far apart two edges may be and still be sewn (0.05 to start). Every surface must share an edge with another within it, or nothing is made and the message names the surface that stands alone and the smallest gap found. Two separate groups are refused too: stitch each by itself. The result line gives the surfaces, the joined edges and the open edges.

- Open edges are left: the result is an open sheet.
- No open edge and **Keep as surface** off: the result is a solid, as **Solid from surfaces** makes it.
- No open edge and **Keep as surface** on: a closed sheet. Its **Make solid** button makes the solid later.
- Closed only within a tolerance looser than a solid allows (0.05 mm): it is kept as a closed sheet, and the result line says so.

**On the sheet's row:** click its name to show it in the view; hide, rename, move (type X, Y and Z in mm), **Ungroup** (the surfaces come loose again) or delete it, each as one step of Undo. While a command waits for surfaces, clicking any face of a sheet picks the whole sheet; click that face again for the face alone.

**Tools on a sheet.** **Thicken into a solid** takes a sheet as one pick when its joins are smooth; a creased sheet, such as an open box, is refused. **Trim by a surface** and **Fillet between surfaces** treat its faces as joined. **Solid from surfaces** takes a sheet only as a whole. STEP writes a sheet as one shell (a closed sheet as a closed shell, not as a solid) and reads an open shell of several faces back as one sheet. IGES and .3dm carry the faces without the sheet.

**Try it.** Make five squares of 100 mm forming a box without a lid (for example with **Flat surface**) and press **Stitch surfaces**, then **Make**: one sheet, 5 surfaces, 4 open edges. Add the sixth square, stitch with **Keep as surface** ticked, then press **Make solid**: a solid of 1,000,000 mm³.

A part that holds a sheet is saved as a newer file version: an older PartCraft says so and does not open it. An older ModelCraft opens the surfaces loose.

## Unstitch edges of a sheet or a solid

In the lab (0.16). **Unstitch edges** (Solids group of the Surfaces panel) opens chosen edges of a sheet or a solid. The faces stay **one body**.

An edge is named by the two faces that share it. Pick the first face and then the second, for each edge to open, in the view or with **Pick** in the list, then press **Make**. When two faces share more than one edge (a tube made of two halves), click both faces in the view close to the edge you mean.

- A solid becomes a **sheet** with the same faces and name. It has no volume any more.
- Opened edges are drawn as lines. The sheet's row says how many edges are open. Each opened edge is a border of both of its faces, so it counts as two open border runs.
- **Thicken**, **Trim by a surface**, **Fillet between surfaces** and STEP treat an opened edge as a border.
- If the opened edges leave two groups of faces that share no edge, both stay in the one sheet, and the result line says so.
- **Stitch surfaces** closes the opened edges again (it says so before you press **Make**). **Solid from surfaces** and **Make solid** are offered again when none are left.
- Refused, with nothing changed: an edge that is already open, two picks of the same face, two faces that share no edge, faces of two bodies, and loose surfaces.

Saved files keep the opened edges. STEP writes the sheet as one open shell; the opened edges are not marked in STEP, IGES or .3dm, so a file read back and stitched joins them again.

**Try it.** Make a box solid. Unstitch the four edges round the top face: one sheet of 6 surfaces with 4 opened edges. Then **Stitch surfaces**: the solid again.

## Undo, the file, STEP and IGES

The panel has its own **Undo** and **Redo** (one step per command). The surfaces are saved in the `.modelcraft` file with the model; they are not part of the model's own undo, like the file's materials.

**STEP…** (AP242) and **IGES…** save the curves and surfaces exactly as they are (B-spline curves and surfaces, nothing turned into triangles). A STEP file is written in the model’s unit (see [The unit of a STEP file](topic:export-model#the-unit-of-a-step-file)), an IGES file in millimeters. Each surface is its own face, with its trim; a solid is written as one closed shell, each edge shared by its two faces as other CAD programs expect (the status line says how many solids went out that way). In IGES the same solid is one manifold solid B-rep (entity 186 over closed shell 514, faces 510, loops 508, one edge list 504 and one vertex list 502); a solid whose faces do not pair up edge for edge is written as separate faces, and the line says so. **Import…** reads such a solid back as a solid, from STEP and from IGES. A side that runs to a point, such as the side of a cone or a nose, comes back whole from a STEP file saved here, at any tilt and in any unit. In 0.17 and earlier a tilted one could come in with that side missing. The file itself was right: import it again. It reads curves and surfaces written this way, and `.ccnurbs` patch sets; other programs' STEP solids open with File › Import as meshes.

**.3dm…** (lab build) saves them for free-form modelers, in millimeters: curves and untrimmed surfaces with their own control points and knots, a trimmed surface with its holes, and each solid as one solid whose faces share their edges where their boundaries meet point for point. Trim edges run as they do here, as straight pieces between points of the surface, except rims that follow a surface's own edge circle, which stay exact circles. The files were checked with an open library for the format, not yet in a modeling program.

## Surfaces from a scan (reverse engineering)

Select the scanned mesh in the model (nothing selected means everything shown), open **Surfaces**, and in the **Scan** group choose **Fit surfaces to the scan**. The tool looks for **planes**, **cylinders**, **spheres** and **cones** (the exact surfaces a machined part is made of; each row shows the radius or half-angle it found), finds **fillets** (rounded edges and corners: a small cylinder or sphere that runs tangent into two or more other faces, shown with its radius and the faces it joins), **rim fillets** (a torus: the rounded edge where a flat face meets a cylinder or cone, shown with its radius and its ring radius) and **variable fillets** (a rounded edge whose radius changes along it, shown with the radius at each end), finds **tori anywhere** (a bent tube or a ring, whole or a part of one, at any angle, with or without straight legs; the row shows the tube radius and the ring radius), fits **one free-form patch** to a smooth, gently curved piece, and cuts every face to the outline of the part of the scan it came from, so holes and corners stay. Options: the **tolerance** (how far, in mm, a scan point may be from a plane or cylinder and still belong to it, and the target for a free-form patch), the **smallest piece** (a share of the surface area) and the **most faces**. The same scan and options always give the same faces.

The result is a table, one row per face: its kind, how many triangles it came from, and the error **measured from the scan to the face** (rms, the largest, and the share of points within the tolerance). The points measured are the scan's vertices and the middle of each triangle. The error is not measured the other way (face to scan), so a face that reaches beyond the scan would not show. The note under the table also says how much of the area was too small to fit. In the view, the scan points are colored by their **deviation map**: blue on the face, green halfway to the tolerance, red at the tolerance or more (untick **Show the deviation map** to hide it). Pieces that fold back on themselves (a closed tube fitted with free-form patches, for example) are listed as not fitted, never forced into one surface.

**Stitch the surfaces to a solid** sews every shown surface that is not in a solid into one closed solid. Scan faces meet only to within the scan's own error, so it tries the smallest join distance that closes (never more than the **stitch distance** you set) and refuses in words when the faces do not close. It never patches over a gap. A box with rounded edges stitches when its fillets were found as faces of their own; the join distance that closed is in the result. The solid then works with Union, Subtract, Intersect and **Add to the model**.

What it does not do: a **torus** is looked for after planes, cylinders, spheres and cones and taken only when it explains clearly more of the scan, so a short or slight bend (under 20° round the ring, or too small a share of a large scan) can be missed or come out as another surface; an open tube stays open, so **Stitch** closes it only when its ends are capped; a **variable fillet** only along a fairly straight edge (its sections are cut square to one direction); elsewhere they come out as free-form patches when smooth enough and are left out otherwise; spheres, cones and fillets are found by random sampling, so a very small one (a few triangles) can be missed; the deviation map shows the distance from the scan to the faces, not the other way; very large scans (over 300,000 triangles) are refused here. Faces of a full-turn cylinder are cut around holes, with the seam put where no hole is. Check every face against your scan before relying on it.

## Surfaces from a SubD cage

Select a mesh object made of quads (for example **Add › Grid** in the Mesh workspace, shaped as you like), open **Surfaces**, and in the **SubD cage** group choose **SubD cage to exact surfaces**. The mesh is read as a subdivision cage: every quad whose four corners each have four edges, with its neighbors all round, becomes one bicubic B-spline surface that is exactly the smooth (Catmull–Clark) surface of the cage there, not an approximation, and neighboring surfaces meet smoothly. The result line says how many quads became surfaces and why the others did not: quads on the border of the mesh, quads that touch a corner with three, five or more edges, and quads whose neighbors do not close up. The base mesh is used, not the result of its modifiers. The surfaces are ordinary surfaces of the panel: check them, trim them, and **Export › STEP** or **IGES** writes them exactly.

## Import an IGES or STEP file with exact surfaces

{{ui:Import…}} in the Surfaces panel reads an IGES or STEP file with its planes, cylinders, cones, spheres, tori and B-spline faces, each with its trim, and the closed bodies as solids, in millimeters. When the panel's own reader cannot take the file whole (an IGES file of analytic surfaces, or a STEP file it refuses), the conversion engine reads it and the panel takes the result, one Undo step. The status line says how many solids and faces came in and what was left out: a surface kind that is not known, faces and curves that do not read, groups of faces that do not close (they stay in the panel as separate faces, not as a solid), solids that share a face with another one (only the first is kept as a solid), and the limits of 5,000 curves and surfaces and 500 faces in one solid. It also says how many solids to check before you use them, when the faces and the edges the file gives for a solid do not agree. Trims are fine polygons on the exact surface. Importing an IGES or STEP file as flat faces from the main {{ui:Import}} stays as it was.

## Open a .3dm with exact surfaces

{{ui:Import…}} in the Surfaces panel takes a `.3dm` file as well as STEP, IGES and `.ccnurbs`. Opening a `.3dm` in the app also offers **With exact surfaces**, which opens the {{ui:Surfaces}} section of the right-hand panel if it is folded. Either way the file's own geometry comes in, one Undo step:

- **Curves** (lines, arcs, circles, polylines, NURBS, joined curves) as NURBS curves with the same points.
- **Surfaces** (NURBS, planes, revolutions, sums, extrusions and their flat caps) as NURBS surfaces with the same points. Each face keeps its trim: the trim loops are fine polygons drawn on the exact surface, as every trim here is.
- **Solids**: a closed polysurface or capped extrusion whose faces sew closed comes in as a solid. STEP export writes it as a closed solid with its exact surfaces.
- Blocks are placed where the file puts them, and sizes are converted to millimeters.

Objects keep their names, and (0.16, in the lab) their colors, layers and hidden states:

- **Colors**: each curve, surface and solid shows in the color it had, its own or its layer's. A color taken from a material comes in as the object's own color (untested).
- **Layers**: the list groups the items by layer; a layer under another is named "Parent::Child". The eye beside a layer shows or hides what is on it and on the layers under it, and each solid has its own eye. A locked layer is not kept as locked.
- **Hidden objects**, and objects on a layer that is off, come in hidden rather than being left out. An object's own eye shows a hidden object; the layer's eye shows what a layer that is off hides. The parts of a block placed on such a layer are hidden one by one. A color too dark to see is drawn dark gray.
- **Add to the model** (in the **Solids** list) gives the group the colors of the solid's faces and puts it under a tag named after its layer. If the layer was off, a new tag is switched off too; under an existing tag that shows, the group itself is hidden. A hidden solid goes in as a hidden group.
- **.3dm…** writes the layers, colors and hidden states again. A solid is written as one object, with the layer and color of its first face that shows, and is hidden only when none of its faces does.
- A surface made by a Boolean, a fillet or **Thicken into a solid** keeps the color of what it was made from, and its layer unless that layer is off. It shows even if what it was made from was hidden.
- **STEP…** and **IGES…** include hidden objects, and the status line says how many.

The status line counts what came in and what did not. Mesh objects, points, SubD and notes are left out. A body whose faces do not sew closed (seen on some small, many-faced parts) stays as separate exact surfaces. Extrusions with slanted (mitered) ends come in with square ends. Placed blocks arrive as separate surfaces and curves. A body of more than 500 faces is not sewn into a solid. The panel holds at most 5,000 curves and surfaces; from a larger file only the first part comes in, and the status line says so.

## Unroll a surface flat

**Unroll flat** lays a cylinder, a cone or any ruled surface flat at true size: the flat piece to cut, with its outline and fold lines.

1. Choose **Unroll flat**, pick the surface and, if you like, curves lying on it (they are carried to the flat piece).
2. Set **Fold line spacing** (0 draws none) and press **Make**. The flat piece appears beside the surface, on the ground plane, as curves: the outline, the fold lines and the carried curves.
3. The card says the size of the piece, the area on the flat piece and on the surface, and the largest **stretch**: how far any edge had to change length. A cylinder or cone gives 0 %.

A surface curved both ways (a sphere patch) cannot lie flat without stretching: Unroll refuses and says by how much. Tick **Flatten a doubly curved surface approximately** to flatten it anyway; the stretch is reported and the piece is marked as an approximation. A surface that closes on itself (a whole cylinder) is cut along its seam, and the card says so. A trimmed surface unrolls to its trim outline, holes included.

**Save the flat piece** writes the outline, fold lines and carried curves at 1:1 in the document unit: **DXF** (layers CUT, FOLD and MARK), **SVG** (the unit is stated in the file) or **PDF, tiled**: pages of the chosen sheet with an overlap, a cross at each corner and the page label, to print and join; the page size is chosen beside the button.

**Wrap back onto the surface** carries curves drawn on the flat piece back onto the surface: pick the surface, then the curves. The card of the result gives the largest distance of the new curve from the surface. A closed curve made this way can be used with **Trim by a curve** to cut a hole.

Unroll makes no tabs; to unfold a whole body with tabs use **Unfold body** below. For a sheet metal part use the sheet metal tools instead.

## Control net

The **Control net** card shows the control points of a surface and the lines between them, drawn over the surface. Tick **Show the net of this surface** (or **Show all**) and it follows every edit. Lines along u and along v have two colours.

The card lists the degree along u and v, the number of control points each way and the knots. The net is that of the whole untrimmed surface, also where a trim cuts it away.

**Save as CSV** writes one line for each control point: row, column (both counted from 0), weight, x, y, z.

**Check control net** looks for three things, within the **Tolerance** you type (millimetres):

- **Doubled points**: two control points closer than the tolerance. They are ringed in the view. A whole edge row or column of the net that is one point is a pole, as at the tip of a cone: it is named but not counted as a fault.
- **Uneven creases**: a row or column whose turning angle against its two neighbours is more than 5 times the typical (lower quartile) angle of that direction and more than 2 degrees, and at least as sharp as its neighbours. It is drawn in a warning colour.
- **Spare knots**: a knot whose removal moves the surface by less than the tolerance, measured on a dense sample. Drawn as a dashed isocurve.

Click a line of a list to mark it in the view. **Remove spare knots** takes out every spare knot in one undo step and says how many went and the greatest movement, which is never above the tolerance. The surface changes by that much, so set the tolerance to what you can accept.

### Moving control points

(0.15, in the lab) With the net of a surface shown, click a control point in the view to pick it; **Shift** and a click adds a point, or drops one already picked. The card lists the picked points (row, column, x, y, z, weight) and the view shows three arrows.

(0.16, in the lab) Several points can be picked at once. A **row** is every point with the same row number in the table, a **column** every point with the same column number.

- **Double-click** a point to pick its row; hold **Alt** and double-click to pick its column.
- **Click a net line** between two points to pick every point along that line. A click within 9 pixels of a point picks the point, and an arrow of the handle is taken before a line under it.
- **Drag a box**: press away from the points, lines and arrows and drag. Every control point inside the box is picked, **the ones behind the surface too**. With several nets shown, the box picks from the surface you already have points on, or else the one chosen in the Control net card. A click without a drag does what it did before. The middle button still turns the view; a drag with **Alt** held is left to the view too. Esc while dragging gives the box up; touch drags are left to the view.
- With a box, a line or a double-click, **Shift** adds to the pick, **Ctrl** (**Cmd** on a Mac) takes away, and neither replaces it. **Ctrl** and a click also drops a single point.
- Under the table, **Row** and **Column** widen the pick to the whole rows or columns of the points picked, **Grow** adds the neighbors of every picked point (one step in U and in V) and **All** picks every point of the surface.
- On a closed surface, such as a tube, the two copies of a point on the seam are picked and dropped together, so a move does not open the seam.
- With more than 12 points picked the table lists the first 12 and says how many more there are; above it is the count, with the rows and columns when the pick is a full block.
- Picking is not an Undo step.

- **Drag an arrow** (U, V or N) to move the picked points along it, or choose a **Direction** (U, V, N, X, Y or Z), type a **Distance (mm)** and click **Move**. A negative distance goes the other way.
- **U** and **V** follow the net: from the neighbouring point on one side to the neighbour on the other. **N** is the surface normal where the control point acts. **X**, **Y** and **Z** are the fixed axes. With several points picked, each moves in its own direction, read before anything moves. The arrows show the average.
- Points that lie on each other, as at the tip of a cone, move together. Weights do not change. A trim stays on the surface and follows it.
- The result line says how far the surface itself moved at most.
- One drag or one **Move** is one step of the panel's **Undo**.
- A face of a solid is refused: ungroup the solid first.
- Picking waits while a surface command is collecting its picks. Curves drawn on the surface earlier and surfaces that meet it are not rebuilt: check the continuity table afterwards.

### Kept moves

(0.17, in the lab) Each **Move** and each drag of an arrow is also kept on the surface, as a list in the **Control net** card, so it can be changed later. A line of the list gives the number of points picked and the direction; the box beside it holds the distance in millimeters.

- Type a new distance and press Enter: the surface is shaped again from the net it had before the first move, with every move made again in order. U, V and N are read off the net as it is at that move, so an earlier move that is changed can turn the later ones along them a little.
- **Delete** takes one move out. **Bake in** keeps the shape and forgets the moves.
- Each of these is one step of the panel's **Undo**.
- Any other change to the shape, such as a rebuild, a knot inserted or the surface stitched into a solid, bakes the list in. **Undo** brings the list back.
- Curves and surfaces made from the surface earlier are not rebuilt.
- A list holds at most 200 moves; after that the oldest becomes part of the starting net.
- The distance is a plain number here. In PartCraft it can also be a formula with the parameters of the part.

The list is saved in the `.modelcraft` file and is there again when the file is opened. STEP, IGES and .3dm files, and a patch set you import, carry the shape only. A surface with kept moves takes about twice the room in the model file, which holds up to 8 MB of surfaces. When they fit only without some of the lists, the file keeps every shape and leaves out the longest lists, and the status line names their surfaces. To make room, **Bake in** the lists you no longer need.

**Try it.** Make a **Flat grid** of 4 by 4 with **Surface from a net**, show its net and pick an inner control point. Choose direction **Z**, type 10 and click **Move**. Under **Kept moves**, change the 10 to 20: the point now stands 20 mm up, not 30.

## Unfold a whole body

**Unfold body** (in the lab; in the Surfaces group) lays the whole body flat for paper, card or sheet: joined pieces with cut lines, fold lines, glue tabs and matching numbers. It reads the built part (PartCraft) or the selected mesh, or everything shown (ModelCraft), in millimeters. Nothing in the model is changed.

In ModelCraft, when the model shows no body, or what is selected in it has no faces, it takes the solid in the panel's **Solids** list instead, by the triangles **Add to the model** would make. It takes one solid: with several in the list, hide all but the one to unfold with the eye beside each name. When the model does show a body, add the solid with **Add to the model** and select it there first.

1. Press **Unfold body**. The pieces are drawn: black lines are cut, blue dashed lines are mountain folds, red dash-dot lines are valley folds, thin gray lines are the gentle bends of curved sides.
2. Click a fold line to cut there, or a cut edge to join there. Shift+click a cut edge to move its tabs to the other side. **Automatic cuts** forgets these choices.
3. Choose tabs on or off, their width and shape (trapezoid, triangle or square), edge numbers, and whether the bend lines go into the files.
4. Save **DXF** (layers CUT, FOLD, and MARK for the numbers; VALLEY and BEND when used), **SVG** or **PDF, tiled**, all at true size.

The summary gives the pieces, faces, folds and tabs, the size of the drawing and the largest stretch: how much a flat straight edge differs from the curved line on the body it stands for. A body curved both ways, such as a sphere, comes out as strips side by side (gores). Flat faces keep their exact size; curved ones are the flat strips of the body's mesh. Faces that would cover each other start a new piece, and the length of edge with no room for a tab is given so you can tape it. Bodies of more than 20,000 triangles are refused. The whole body is unfolded; picking single faces is not possible.

## Not built yet

Rounding edges that meet in a corner of curved faces or with different radii (a vertex blend), a fillet between faces that do not meet, an inside fillet that ends on a slanted or curved face, and Booleans and fillets computed on the surfaces without triangles (here the solid engine works on triangles within the tolerance, and every point is then put back on the exact surfaces).

Trim by a surface does not take a crossing line that runs across the seam of a closed surface or through a hole, several separate lines at once with Trim both on, or a curved line that stops short of an edge; it does not join the two trimmed sheets into one. Not tried on sheets: imported surfaces, surfaces with holes across a join, and sheets of more than a few surfaces.
