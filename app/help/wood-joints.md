---
title: Wood joint: a tenon and its mortise, a housing or a rebate
summary: Cut a tenon on the end of one board and the mortise for it in the other, or let the end into a housing or a rebate, between two boards that meet.
section: tasks
order: 65
keywords: wood joint, joinery, mortise, tenon, mortise and tenon, housing, dado, rebate, rabbet, groove, shoulder, table, cabinet, shelf, rail, leg, fit, gap
---

Wood joint joins two boards the way a woodworker would. Draw each board as a group (or component) that is a closed solid, with the flat end of one lying against a flat face of the other. Select both and choose {{ui:Wood joint…}} (the {{ui:Solids}} menu, or search for joint, mortise, tenon, housing or rebate). The command finds the end by itself, shows which board gets the **tongue**, and cuts both boards in one step.

## The three kinds

**Mortise and tenon.** The end of one board gets a tenon and the other board gets the mortise for it. Type the **Shoulders**: one figure for all four sides, or four figures for top, right, bottom and left (top is up when the board stands). Type the **Tenon length**, or tick **Through** for the full thickness of the other board: the tenon then ends flush with its far face.

Example: a table rail 40 × 90 whose end lies against the side of a leg. Shoulders 10 and length 30 give a tenon 20 × 70 and 30 long on the rail, and a mortise of the same size in the leg.

**Housing** (also called a dado). The whole end goes into a groove in the other board, to a typed **Depth**. Example: an 18 mm shelf with its end against a cabinet side, depth 6: the shelf grows 6 longer and the side gets a groove 6 deep the size of the shelf end.

**Rebate** (also called a rabbet). The same as a housing, but the end reaches an edge of the other board, so the cut is open on that side. If the end does not reach an edge, the window says it is a housing.

## Fit

- **Gap all round** (0 to start) makes the pocket larger than the tongue on every side. Use about 0.1 to 0.3 for a printed joint, so the parts go together after printing; use 0 for a joint you will cut with a router and glue.
- **Gap at the bottom** keeps room at the end of a blind pocket, for glue or for a tenon that is a little too long. It does not apply to Through.

The window shows the size of the tongue and the depth of the pocket before you press {{ui:Make joint}}, with a small picture of the two boards seen from the side, the tongue in blue and the pocket dashed.

## Which board gets the tongue

When both boards could take it, the board whose touching side is smaller gets the tongue. Press {{ui:Swap}} to give it to the other; if the other board has no flat end that fits, the window says so.

## What is refused, and why

- Not exactly two boards, or a board that is not a closed solid: Entity info says {{ui:Solid}}: {{ui:No}}. Fix it first.
- Boards that do not touch on flat sides, or already overlap: move them so the end of one lies against a face of the other.
- Shoulders that leave no tongue, a blind length that comes out of the far side (choose Through), a pocket that would cut the other board in two pieces.

Nothing is changed when a joint is refused.

## Things to know

- Both boards keep their own group, place, name, color and tag. Faces keep their paint, and a board that is one color all over has it on its tongue or pocket too. The result is one undo step.
- The joint does not follow the boards afterwards. If you move a board, undo and make the joint again.
- Not made: dovetails, finger joints, dowels and biscuits, round or wedged tenons, joints on a mitered or curved end, a cutting list.
- Check the boards with Print check like any solid.
