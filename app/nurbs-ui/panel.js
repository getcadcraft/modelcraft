/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: every word comes from the host's t() (keys nurbs.ui.*, nurbs.cmd.*, nurbs.panel.*, nurbs.err.*). */
/**
 * panel.js — cc-nurbs-ui (0.8 round 3, model_PART_3; SU.747b mount): the Surfaces panel, one for every host (ModelCraft first, then
 * PartCraft and SuperCad Studio). Commands, what each still needs, its options, the curves and surfaces (pick, hide, rename, delete),
 * the continuity table, the view mode and STEP / IGES / .ccnurbs in and out. With layers (a .3dm's, MW.1742) the list is grouped by layer,
 * with an eye for each layer; each solid has an eye too. The host hands over very little; the geometry is cc-nurbs'.
 *
 *   mountSurfacesPanel(box, host) → { refresh(), dispose() }
 *   host = {
 *     t(key, vars),                         the app's words
 *     session,                              a session.js Session (the patch set and its history)
 *     view: { mode, cvs, comb, iso }, setView(v),   how the display draws (shaded | zebra | curvature; control nets; the curvature comb;
 *                                           n isocurves each way, 0 = off). A host that keeps only mode and cvs just has no comb or isocurves.
 *     combReport() → { items, kMax, rMin } | null   the numbers of the comb shown (optional; the panel prints them under the view row)
 *     collecting(on),                       a command is waiting for picks: the host turns 3D picking on (optional)
 *     pickPoints() → Promise<[[x,y,z] mm]>  points clicked in the view (optional; typed points always work)
 *     save(name, text, type),               a download / save dialog
 *     threedm(file) → { doc, report }, threedmOut(objects, userText, layers) → bytes    a .3dm in and out (optional, MW.947 / MW.948)
 *     open(exts) → Promise<{ name, text }>  a file chosen by the person (optional)
 *     base() → the file's base name,  print(text) → the status line,  range() → the curvature range shown (optional)
 *     manifold() → Promise<the mesh engine (manifold-3d)>   for the solid Booleans (0.9 DC.54); loaded on the first Boolean (optional:
 *                                           without it the Boolean buttons say the engine is missing)
 *     scan: { get() → { positions (mm), indices } | null }    the scan mesh to fit surfaces to (0.9 SU.1082): optional; the Scan group shows with it
 *     edges: { picks() → [label], remove(i), get() → env.edges (tools.js § curve.edges) | null, done() }   edges and faces picked on the host's
 *                                           bodies for Curve from edges (MW.259): optional; without it the command takes surfaces' borders
 *     bake: { label, run(solidId) }         a host's own step for a solid (PartCraft: Bake into the part) — optional
 *     groups: [[labelKey, [command id]]] | () => the same     more button groups, after the panel's own (0.12): for commands the
 *                                           host put in the command table it hands the session (a command that is not in the table
 *                                           gets no button; a group with none is not drawn). Read at every draw, so a host may
 *                                           return different groups as its own state changes. Optional.
 *   }
 * Every change goes through the session (one history step); the host listens to session.onChange to redraw and save.
 */
import { readNumber } from './session.js';

const GROUPS = [
  ['nurbs.ui.g.curves', ['curve.points', 'curve.path', 'curve.arc3', 'curve.line', 'curve.cvs', 'curve.formula', 'curve.join', 'curve.split', 'curve.insertKnot', 'curve.removeKnot', 'curve.elevate', 'curve.reduce', 'curve.rebuild', 'curve.match', 'curve.blend', 'curve.tween', 'curve.edges', 'curve.project', 'curve.pull', 'curve.intersect']],
  ['nurbs.ui.g.surfaces', ['surface.loft', 'surface.planar', 'surface.ruled', 'surface.extrude', 'surface.revolve', 'surface.sweep1', 'surface.sweep2', 'surface.network', 'surface.coons', 'surface.fill_hole', 'surface.points', 'surface.fromNet', 'surface.offset', 'surface.extend', 'surface.rebuild', 'surface.insertKnot', 'surface.elevate', 'surface.reverseNormal', 'surface.fair', 'surface.isocurve', 'surface.unroll']],
  ['nurbs.ui.g.match', ['surface.match', 'surface.blend']],
  ['nurbs.ui.g.trim', ['surface.trimRect', 'surface.trimCircle', 'surface.trimCurve', 'surface.trimSurface', 'surface.trimSolid', 'surface.untrim']],
  ['nurbs.ui.g.solids', ['solid.box', 'solid.cylinder', 'solid.sphere', 'sheet.stitch', 'sheet.unstitch', 'solid.make', 'solid.union', 'solid.subtract', 'solid.intersect', 'solid.fillet', 'solid.fillet_edges', 'solid.chamfer_edges', 'surface.fillet_between', 'solid.thicken']],
];
const SCAN_GROUP = ['nurbs.ui.g.scan', ['scan.fit', 'scan.solid']];
const CAGE_GROUP = ['nurbs.ui.g.cage', ['cage.surfaces']];   // 0.9 D9.8: a host with polygon meshes offers it
const ON_GROUP = ['nurbs.ui.g.on_surface', ['curve.onSurface', 'curve.offsetSurface']];   // 0.15 MW.755: a host where a surface can be clicked offers it (host.onSurface)
// MW.1633: English for the words this file may meet before the language files have them (source: words.json, tools/nurbs/lang.mjs)
const NEW_WORDS = {
  "nurbs.ui.exact.left_limit_apart": "Solids of the file not kept as solids, because they share a face with another solid or are over the limit of 1,000 solids: {n}",   // MW.1816
  "nurbs.ui.exact.left_curves": "Curves that would not read: {n}",   // MW.1816
  "nurbs.ui.exact.curves": "Curves that came in as well: {n}.",   // MW.1816
  "nurbs.ui.exact.odd": "Solids to check before you use them, because their faces and their edges in the file do not agree: {n}.",   // MW.1816
  "nurbs.ui.opt.endkind.G3": "Curvature change (G3)",   // MW.1713
  "nurbs.ui.loft.G3": "{side}: curvature change matched to the surface edge, largest angle {angle}°, gap {gap} mm, curvature difference {dk} per mm.",   // MW.1713
  "nurbs.ui.loft.level": "Curvature change difference {dk3} per mm². Reached: {level}.",   // MW.1713
  "nurbs.ui.loft.reached.G3": "curvature change (G3)",   // MW.1713
  "nurbs.ui.loft.reached.G2": "curvature (G2)",   // MW.1713
  "nurbs.ui.loft.reached.G1": "tangent (G1)",   // MW.1713
  "nurbs.ui.loft.reached.G0": "position only (G0)",   // MW.1713
  "nurbs.ui.loft.reached.none": "not joined",   // MW.1713
  "nurbs.cmd.stitch": "Stitch surfaces",   // MW.1723
  "nurbs.cmd.unstitch": "Unstitch edges",   // MW.1724
  "nurbs.ui.unstitch.hint": "Pick the two faces that meet at each edge to open, clicking near the edge. A solid becomes a sheet; the faces stay one body.",   // MW.1724
  "nurbs.ui.unstitch.more": "Ready. Press Make to open these edges, or pick two more faces (edges picked: {n}).",   // MW.1724
  "nurbs.ui.unstitch.done": "{name}: edges opened: {opened}. The body now has opened edges: {edges}, open border runs: {runs} (an opened edge counts once for each face).",   // MW.1724
  "nurbs.ui.unstitch.parts": "No shared edge joins its {parts} parts, and they stay one body.",   // MW.1724
  "nurbs.ui.stitch.reopen": "A picked or shown sheet has opened edges ({n}). Stitch closes them.",   // MW.1724
  "nurbs.ui.stitch.reclosed": "Opened edges closed: {n}.",   // MW.1724
  "nurbs.ui.sheet.opened": "opened edges: {n}",   // MW.1724
  "nurbs.err.unstitch_none": "Pick the two faces that meet at each edge to open. Nothing was changed.",   // MW.1724
  "nurbs.err.unstitch_loose": "{name} is a loose surface: only an edge between two faces of a sheet or a solid can be opened. Nothing was changed.",   // MW.1724
  "nurbs.err.unstitch_one_face": "That edge lies inside one face, {name}: an edge to open lies between two faces. Nothing was changed.",   // MW.1724
  "nurbs.err.unstitch_two": "{a} and {b} are faces of two different bodies. Nothing was changed.",   // MW.1724
  "nurbs.err.unstitch_no_edge": "{a} and {b} share no edge. Nothing was changed.",   // MW.1724
  "nurbs.err.unstitch_which": "{a} and {b} share {n} edges: click the faces in the view close to the edge you mean. Nothing was changed.",   // MW.1724
  "nurbs.err.unstitch_already": "The edge between {a} and {b} is already open. Nothing was changed.",   // MW.1724
  "nurbs.err.sheet_opened": "The sheet {sheet} has opened edges: {n}. Close them with Stitch surfaces first. Nothing was changed.",   // MW.1724
  "nurbs.ui.opt.keep_surface": "Keep as surface",   // MW.1723
  "nurbs.ui.stitch.hint": "Stitch sews every shown surface that is not in a solid, or only the ones you pick. Closed result: a solid, unless Keep as surface is ticked.",   // MW.1723
  "nurbs.ui.stitch.more": "Ready. Press Make to sew every shown surface, or pick the ones to sew first ({have} picked).",   // MW.1723
  "nurbs.ui.stitch.sheet_open": "{name}: {faces} surfaces sewn into one sheet, {joined} joined edges, {open} open edges.",   // MW.1723
  "nurbs.ui.stitch.sheet_closed": "{name}: {faces} surfaces sewn into one closed surface body, {joined} joined edges, {open} open edges.",   // MW.1723
  "nurbs.ui.stitch.gaps": "It closes only within {tol} mm, which is too loose for a solid, so it is kept as a surface.",   // MW.1723
  "nurbs.ui.stitch.solid": "{faces} surfaces sewn, {joined} joined edges, {open} open edges: closed, so a solid was made, volume {volume} mm³.",   // MW.1723
  "nurbs.ui.sheets": "Sheets",   // MW.1723
  "nurbs.ui.sheet.meta": "{n} surfaces · {state}",   // MW.1723
  "nurbs.ui.sheet.open": "open",   // MW.1723
  "nurbs.ui.sheet.closed": "closed",   // MW.1723
  "nurbs.ui.sheet.face_of": "face of {name}",   // MW.1723
  "nurbs.ui.sheet.select": "Show this sheet in the view",   // MW.1723
  "nurbs.ui.sheet.hide": "Hide the sheet",   // MW.1723
  "nurbs.ui.sheet.show": "Show the sheet",   // MW.1723
  "nurbs.ui.sheet.rename": "Rename the sheet",   // MW.1723
  "nurbs.ui.sheet.move": "Move the sheet",   // MW.1723
  "nurbs.ui.sheet.move_go": "Move",   // MW.1723
  "nurbs.ui.sheet.ungroup": "Ungroup into loose surfaces",   // MW.1723
  "nurbs.ui.sheet.delete": "Delete the sheet and its surfaces",   // MW.1723
  "nurbs.ui.sheet.make_solid": "Make solid",   // MW.1723
  "nurbs.err.stitch_one": "Stitch needs at least two surfaces. Nothing was changed.",   // MW.1723
  "nurbs.err.stitch_tol": "The tolerance is a number above 0, up to {max} mm. Nothing was changed.",   // MW.1723
  "nurbs.err.stitch_alone": "{name} stands alone: the smallest gap to another surface is {gap} mm, and the tolerance is {tol} mm. Nothing was changed.",   // MW.1723
  "nurbs.err.stitch_touch": "{name} stands alone: it only touches the others at a point or crosses them ({gap} mm, tolerance {tol} mm) and shares no edge. Nothing was changed.",   // MW.1723
  "nurbs.err.stitch_no_edge": "{name} stands alone: it has no free edge to sew. Nothing was changed.",   // MW.1723
  "nurbs.err.stitch_groups": "These surfaces make more than one sheet: {name} is {gap} mm from the first group (tolerance {tol} mm). Stitch each group by itself. Nothing was changed.",   // MW.1723
  "nurbs.err.sheet_part": "Some of these are faces of the sheet {sheet}. Pick the whole sheet, or ungroup it first. Nothing was changed.",   // MW.1723
  "nurbs.err.no_shell": "That sheet is no longer there.",   // MW.1723
  "nurbs.err.make_open": "These surfaces do not close a volume: {edges} edges stay open (they must meet within {gap} mm). Stitch surfaces can sew them as a sheet that stays open. Nothing was changed.",   // MW.1723
  "nurbs.ui.poles.more": "and {n} more",   // MW.1694
  "nurbs.ui.poles.count": "{n} control points",   // MW.1694
  "nurbs.ui.poles.block": "{n} control points: rows {r0} to {r1}, columns {c0} to {c1}",   // MW.1694
  "nurbs.ui.poles.widen_row": "Row",   // MW.1694
  "nurbs.ui.poles.widen_col": "Column",   // MW.1694
  "nurbs.ui.poles.widen_grow": "Grow",   // MW.1694
  "nurbs.ui.poles.widen_all": "All",   // MW.1694
  "nurbs.ui.poles.widen_row_tip": "Pick the whole rows of the picked points",   // MW.1694
  "nurbs.ui.poles.widen_col_tip": "Pick the whole columns of the picked points",   // MW.1694
  "nurbs.ui.poles.widen_grow_tip": "Add the neighbors of every picked point, one step in U and V",   // MW.1694
  "nurbs.ui.poles.widen_all_tip": "Pick every control point of this surface",   // MW.1694
  "nurbs.ui.poles.hint_box": "Click a control point or a net line (Shift adds, Ctrl removes). Double-click a point for its row, with Alt its column. Drag a box over several.",   // MW.1694
  "nurbs.cmd.fillet_between": "Fillet between surfaces",   // MW.1671
  "nurbs.ui.fb.first": "Click the first surface in the view, on the part to keep.",   // MW.1671
  "nurbs.ui.fb.second": "Click the second surface in the view, on the part to keep. The ball goes between the two places you click.",   // MW.1671
  "nurbs.ui.fb.ready": "Ready. The arrows show the side of each surface the ball goes on. The strip is a circular arc.",   // MW.1671
  "nurbs.ui.fb.opt.radius": "Radius (mm)",   // MW.1671
  "nurbs.ui.fb.opt.flip_a": "Flip the first side",   // MW.1671
  "nurbs.ui.fb.opt.flip_b": "Flip the second side",   // MW.1671
  "nurbs.ui.fb.opt.trim": "Trim",   // MW.1671
  "nurbs.ui.fb.opt.carry": "Carry on over smooth faces",   // MW.1671
  "nurbs.ui.fb.opt.one": "One surface",   // MW.1671
  "nurbs.ui.fb.opt.tol": "Tolerance (mm)",   // MW.1671
  "nurbs.ui.opt.fbtrim.both": "Both",   // MW.1671
  "nurbs.ui.opt.fbtrim.a": "First only",   // MW.1671
  "nurbs.ui.opt.fbtrim.b": "Second only",   // MW.1671
  "nurbs.ui.opt.fbtrim.none": "None",   // MW.1671
  "nurbs.ui.fb.name": "Fillet",   // MW.1671
  "nurbs.ui.fb.done": "Fillet of radius {r} mm: {n} strip surfaces over {a} and {b} faces, {len} mm long. Largest gap {ga} mm to the first and {gb} mm to the second surface, angle {angle}° at the edges (tolerance {tol} mm).",   // MW.1671
  "nurbs.ui.fb.closed": "The strip closes on itself.",   // MW.1671
  "nurbs.ui.fb.dropped": "Faces the fillet used up entirely were removed: {n}.",   // MW.1671
  "nurbs.ui.fb.stop_crease": "It stopped where {name} and {other} meet with a crease of {angle}°.",   // MW.1671
  "nurbs.ui.fb.stop_tight": "It stopped before {name}, which bends too tightly for this radius: the largest radius that fits is {radius} mm.",   // MW.1671
  "nurbs.ui.fb.note_carried": "On {name} the cut was carried straight on to the edge past the end of the fillet.",   // MW.1671
  "nurbs.ui.fb.note_whole": "{name} was left whole: the fillet line does not cut across it.",   // MW.1671
  "nurbs.ui.fb.one_no": "One surface was not possible within the tolerance, so there is one surface for each pair of faces.",   // MW.1671
  "nurbs.err.fb_radius": "Type a radius above zero.",   // MW.1671
  "nurbs.err.fb_same": "The two picks are the same smooth sheet, so there is no corner to round. Pick two surfaces that meet or cross at an angle.",   // MW.1671
  "nurbs.err.fb_solid": "{name} is a face of a solid. Use Fillet two faces or Fillet several edges for a solid.",   // MW.1671
  "nurbs.err.fb_none": "A ball of radius {radius} mm cannot touch both surfaces on the chosen sides. Turn a side with Flip the first side or Flip the second side, or use a larger radius.",   // MW.1671
  "nurbs.err.fb_tight": "{name} bends too tightly for this radius. The largest radius that fits is {radius} mm.",   // MW.1671
  "nurbs.ui.trim_surf.done_sheets": "The first sheet is trimmed: {a} mm² left (the second is unchanged, {b} mm²). The crossing line is {len} mm long, within {mm} mm of both sheets.",   // MW.1646
  "nurbs.ui.trim_surf.done_sheets_both": "Both sheets are trimmed: {a} mm² and {b} mm² left. The crossing line is {len} mm long, within {mm} mm of both sheets.",   // MW.1646
  "nurbs.ui.trim_surf.removed": "Surfaces removed because they lay wholly on the dropped side: {n}.",   // MW.1646
  "nurbs.err.trim_same_sheet": "The second click is on the same sheet as the first: those surfaces are joined edge to edge. Pick a surface that crosses the first one.",   // MW.1646
  "nurbs.err.trim_branches": "The crossing line branches or crosses itself, so there is no one side to keep. Nothing was changed.",   // MW.1646
  "nurbs.err.trim_along_join": "The other sheet runs along the join between {a} and {b} for part of the way, so the cut there is not clear. Move one sheet slightly. Nothing was changed.",   // MW.1646
  "nurbs.ui.thicken.more": "Ready. Pick more surfaces that join it edge to edge if you like ({have} picked), then press Make.",   // MW.1643
  "nurbs.ui.solid.thicken_done_sheet": "{what}: {n} surfaces made one solid, thickness measured {least} to {most} mm, volume {volume} mm³; the offset faces are within {off} mm (chord tolerance {tol} mm).",   // MW.1643
  "nurbs.err.sheet_apart": "{name} does not meet {other} or the surfaces joined to it along an edge. Pick surfaces that join edge to edge. Nothing was changed.",   // MW.1643
  "nurbs.err.sheet_branch": "Three or more of the picked surfaces meet along one edge of {name}. A sheet can join only two along an edge. Nothing was changed.",   // MW.1643
  "nurbs.err.sheet_flip": "The picked surfaces cannot all be turned to face one way (at {name}), so there is no one side to thicken towards. Nothing was changed.",   // MW.1643
  "nurbs.err.thicken_crease": "{a} and {b} meet with a crease of {angle}°. Thicken needs smooth joins (at most {limit}°). Nothing was changed.",   // MW.1643
  "nurbs.ui.loft.center": "Centerline",
  "nurbs.ui.loft.center_none": "None",
  "nurbs.ui.loft.center_pick": "Pick the centerline",
  "nurbs.ui.loft.center_armed": "Click the curve the loft is to follow, in the view or with Pick in the list.",
  "nurbs.ui.loft.center_clear": "Clear centerline",
  "nurbs.ui.loft.center_done": "Follows the centerline: {n} outlines in between, within {mm} mm.",
  "nurbs.err.center_corner": "The centerline has a corner of {deg} degrees at ({x}, {y}, {z}). Round it, or draw the curve so that it runs on smoothly.",
  "nurbs.err.center_closed": "A closed curve cannot be the centerline of a loft. Use an open curve.",
  "nurbs.err.center_miss": "The centerline does not reach section {n}: it has to cross its plane, near the section.",
  "nurbs.err.center_order": "The centerline reaches the sections out of order, or two at the same place. Pick them in the order the curve passes them.",
  "nurbs.err.center_tight": "At ({x}, {y}, {z}) the centerline bends with a radius of {r} mm, tighter than the outline is wide on the inside. Use smaller sections or a wider bend.",
  "nurbs.err.center_point": "The point has to be at the end of the centerline. It is {d} mm from the nearer end.",
  "nurbs.err.center_is_section": "The centerline is also picked as a section. Pick another curve for one of them.",
  "nurbs.ui.loft.more": "Ready. Pick more curves in order if you like ({have} picked), then press Make.",
  "nurbs.ui.loft.point": "Point (x, y, z) mm",
  "nurbs.ui.loft.point.pick": "Pick a point",
  "nurbs.ui.loft.point_at": "Point",
  "nurbs.ui.loft.point_at.start": "At the start",
  "nurbs.ui.loft.point_at.end": "At the end",
  "nurbs.ui.loft.tip": "Tip",
  "nurbs.ui.loft.tip.sharp": "Sharp",
  "nurbs.ui.loft.tip.rounded": "Rounded",
  "nurbs.ui.loft.fullness": "Fullness (1 = usual)",
  "nurbs.ui.loft.round": "{side}: rounded tip.",
  "nurbs.ui.opt.to_point": "End in a point",
  "nurbs.err.loft_point_flat": "The point lies in the plane of the section next to it (or on its line). Move the point off it.",
  "nurbs.err.loft_point_both": "A loft can end in a point at one end only.",
  "nurbs.err.loft_point_middle": "A point can only be the first or the last section.",
  "nurbs.err.loft_point_alone": "A loft to a point needs at least one curve section.",
  "nurbs.err.loft_point_xyz": "The point needs three numbers: x, y, z.",
  "nurbs.err.loft_point_tip": "The tip is Sharp or Rounded.",
  "nurbs.err.loft_point_fullness": "Fullness is a number above 0, up to 100.",
  "nurbs.err.loft_point_cond": "The end that is a point takes no end condition. Set it to Free.",
  "nurbs.err.sweep_point_closed": "A closed rail has no far end for a point. Pick an open rail or untick End in a point.",
  "nurbs.err.sweep_point_apart": "To end in a point the two rails must meet at their far ends.",
  "nurbs.err.rails_meet_end": "The rails meet at their far ends. Tick End in a point.",
};
const fmt = (v, d = 4) => (Number.isFinite(v) ? String(Math.round(v * 10 ** d) / 10 ** d) : '—');

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'data') for (const [dk, dv] of Object.entries(v)) e.dataset[dk] = dv;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}

/** MW.947: what came of a .3dm's exact curves and surfaces (nurbs/from3dm.js's report), in words. */
export function report3dm(t, r, file) {
  if (!r.surfaces && !r.curves) return t('nurbs.ui.3dm.none', { file });
  const more = [['open', r.openBodies + r.unstitched], ['meshes', r.meshes], ['failed', r.failed], ['other', r.other], ['kept_hidden', r.hidden], ['mitered', r.mitered], ['truncated', r.truncated ? 1 : 0]]
    .filter(([, n]) => n).map(([k, n]) => t('nurbs.ui.3dm.' + k, { n }));
  return [t('nurbs.ui.3dm.report', { file, surfaces: r.surfaces, trimmed: r.trimmed, curves: r.curves, solids: r.solids }), ...more].join(' ');
}

/** MW.1210: the status line for an IGES or STEP file read with exact surfaces (convert/exact.js exactFromEngine's answer): solids, faces, what was left out. */
export function exactLeft(t, r) {
  const kindWord = (k) => String(k).replace(/[^a-z0-9_]/g, '').replace(/_/g, ' ').slice(0, 40);
  return [...(r.left || []).map((x) => (x.kind === 'unread' ? t('nurbs.ui.exact.left_unread', { n: x.n }) : x.kind === 'limit_items' || x.kind === 'limit_solid' ? t('nurbs.ui.exact.left_' + x.kind, { n: x.n }) : t('nurbs.ui.exact.left_kind', { n: x.n, kind: kindWord(x.kind) }))),
    ...(r.open ? [t('nurbs.ui.exact.left_open', { n: r.open })] : []), ...(r.apart ? [t('nurbs.ui.exact.left_limit_apart', { n: r.apart })] : []), ...(r.curves ? [t('nurbs.ui.exact.left_curves', { n: r.curves })] : [])];
}
/** A STEP file as the panel's own reader took it, in exactLine's terms (step.js lostIn). A group of faces that does not close is no solid: its faces stay loose, as in convert/exact.js. */
export function readOwnStep(N, text) {
  const report = {}, all = N.step.readStep(text, report), lost = N.step.lostIn(all, report), solids = N.solid.solids(all).filter((b) => !lost.loose.includes(b.id));
  const doc = lost.loose.length ? { ...all, solids } : all;
  return { doc, solids: solids.length, faces: doc.items.filter((i) => i.kind === 'surface').length, items: doc.items.length, left: lost.unread ? [{ kind: 'unread', n: lost.unread }] : [], open: lost.open, apart: lost.apart, curves: lost.curves, odd: lost.odd };
}
export function exactLine(t, r, file) {
  const n = (k, c) => t('nurbs.ui.exact.' + k + (c === 1 ? '_one' : '_other'), { n: c });
  const left = exactLeft(t, r);
  const curves = r.items - r.faces;
  return t('nurbs.ui.exact.report', { file, solids: n('solids', r.solids), faces: n('faces', r.faces), left: left.length ? left.join('; ') : t('nurbs.ui.exact.left_none') })
    + (curves > 0 ? ' ' + t('nurbs.ui.exact.curves', { n: curves }) : '') + (r.odd ? ' ' + t('nurbs.ui.exact.odd', { n: r.odd }) : '');
}

/** MW.1210: true when an IGES file's directory lists entities our own reader does not take: a plane (108), surfaces of revolution or ruled (118, 120, 122, 114) or the analytic surfaces (190 to 198). */
export const igesHoldsMore = (text) => {
  const OTHER = new Set([108, 114, 118, 120, 122, 190, 192, 194, 196, 198]);
  for (const l of String(text).split(/\r?\n/)) {
    if (l.length < 73 || l[72] !== 'D') continue;
    const seq = parseInt(l.slice(73, 80), 10);
    if (seq % 2 === 1 && OTHER.has(parseInt(l.slice(0, 8), 10))) return true;   // the first line of each directory entry begins with its entity type
  }
  return false;
};

export function mountSurfacesPanel(box, host) {
  const { session: S } = host;
  // MW.1633: words newer than the app's language files are shown in English until the translation run has written them
  const t = (k, v) => { const s = host.t(k, v); return s === k && NEW_WORDS[k] ? NEW_WORDS[k].replace(/\{(\w+)\}/g, (m, n) => (v && n in v ? String(v[n]) : m)) : s; };
  S.external = () => (host.edges && S.cmd === 'curve.join' ? host.edges.picks().length : 0);   // MW.739
  const N = S.N;
  const errText = (e) => (e ? t(e.key, e.vars || {}) : '');
  let error = null, note = '', busy = false, lastScan = null, devOn = true, lastUnroll = null, paper = 'A4';
  const root = h('div', { class: 'nui', data: { nurbsPanel: '' } });
  box.replaceChildren(root);
  // Tab out of a box whose new value draws the panel again: the control that was next is gone by then, so the one drawn in its place gets the focus
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    const stops = () => [...root.querySelectorAll('button, input, select, textarea, summary')].filter((x) => !x.disabled && x.getClientRects().length);
    const mark = (x) => x.id || (Object.keys(x.dataset).length ? x.tagName + JSON.stringify(x.dataset) : '');
    const list = stops(), at = list.indexOf(e.target), next = at < 0 ? null : list[at + (e.shiftKey ? -1 : 1)];
    if (!next || !mark(next)) return;
    setTimeout(() => {   // after the browser has moved on
      const page = root.ownerDocument;
      if (next.isConnected || (page.activeElement && page.activeElement !== page.body)) return;
      const same = stops().find((x) => mark(x) === mark(next));
      same?.focus(); same?.select?.();
    }, 0);
  });

  /** The host's own button groups (host.groups), read at every draw: only well-formed ones, only commands the table has. */
  const extraGroups = () => {
    let list;
    try { list = typeof host.groups === 'function' ? host.groups() : host.groups; } catch { list = null; }
    if (!Array.isArray(list)) return [];
    return list.filter((g) => Array.isArray(g) && typeof g[0] === 'string' && Array.isArray(g[1])).map(([g, ids]) => [g, ids.filter((id) => typeof id === 'string' && N.tools.COMMANDS[id])]).filter(([, ids]) => ids.length);
  };
  // a box was read: a refusal is shown, a value that is taken removes the one before it (without a redraw, so a click on its way still lands)
  const taken = (e) => { error = e; if (e) render(); else root.querySelector('[data-nurbs-error]')?.remove(); };
  const say = (text) => { note = text; host.print?.(text); render(); };   // shown at once (a run has already redrawn before its line is known)
  const runIt = async () => {
    const cmd = S.cmd, def = N.tools.COMMANDS[cmd];
    if (def.engine === 'manifold' && !S.env.manifold) {   // the mesh engine is loaded on the first Boolean only
      if (!host.manifold) { error = { key: 'nurbs.err.bool_engine' }; render(); return; }
      busy = true; say(t('nurbs.ui.solid.loading')); render();
      try { S.env.manifold = await host.manifold(); } catch { error = { key: 'nurbs.err.bool_engine' }; busy = false; render(); return; } finally { busy = false; }
      if (S.cmd !== cmd) { render(); return; }
    }
    if (def.cage) { const m = host.cage && host.cage.get(); if (!m) { error = { key: 'nurbs.ui.cage.none' }; render(); return; } S.env.cage = m; }
    if (cmd === 'curve.edges') {   // MW.259: the host's picked body edges, and the words the new curves are named with
      const names = Object.fromEntries(['line', 'arc', 'circle', 'fit', 'side', 'joined', 'border'].map((k) => [k, t('nurbs.ui.edges.name.' + k)]));
      let got = null;
      try { got = host.edges ? host.edges.get() : null; } catch (e) { error = { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } }; render(); return; }
      S.env.edges = { ...(got || {}), names };
    }
    if (cmd === 'curve.intersect') S.env.names = { intersect: t('nurbs.ui.intersect.name') };
    if (cmd === 'curve.project' || cmd === 'curve.pull') {   // MW.409: the view's direction (host.viewDir(), optional) and the words a new curve is named with
      S.env.names = { on: t('nurbs.ui.project.on') };
      if (cmd === 'curve.project') { let vd = null; try { vd = host.viewDir ? host.viewDir() : null; } catch { vd = null; } S.env.view = vd; }
    }
    if (cmd === 'surface.trimSurface') S.env.names = { crossing: t('nurbs.ui.trim_surf.name') };
    if (cmd === 'surface.fillet_between') S.env.names = { fillet: t('nurbs.ui.fb.name') };   // MW.1671
    if (cmd === 'surface.extend') S.env.names = { extend: t('nurbs.ui.extend.name') };   // MW.1368: what the added strip is called
    if (cmd === 'curve.onSurface' || cmd === 'curve.offsetSurface') S.env.names = { curve: t('nurbs.ui.onsurf.name'), offset: t('nurbs.ui.onsurf.offset_name') };   // MW.755
    if (def.scan) { const m = host.scan && host.scan.get(); if (!m) { error = { key: 'nurbs.ui.scan.none' }; render(); return; } S.env.scan = m; }
    if (cmd === 'curve.join') {   // MW.739: the host's picked body edges and sketch curves join the same curve
      let got = null;
      try { got = host.edges ? host.edges.get() : null; } catch (e) { error = { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } }; render(); return; }
      S.env.join = { ...(got || {}), names: Object.fromEntries(['line', 'arc', 'circle', 'fit'].map((k) => [k, t('nurbs.ui.edges.name.' + k)])) };
    }
    const r = S.run(t(def.label));
    delete S.env.join; delete S.env.scan; delete S.env.cage; delete S.env.edges; delete S.env.names; delete S.env.view;
    if (!r.ok) { error = r.error; render(); return; }
    error = null;
    const rep = r.report || {};
    if (rep.arc3) {   // MW.1089
      const q = rep.arc3, c = q.center.map((v) => fmt(v, 4)).join(', ');
      say(t(q.whole ? 'nurbs.ui.arc3.whole' : 'nurbs.ui.arc3.done', { r: fmt(q.radius, 6), c, angle: fmt(q.angle * 180 / Math.PI, 4), len: fmt(q.length, 4) }));
      return;
    }
    if (rep.line) { say(t('nurbs.ui.line.done', { len: fmt(rep.line.length, 4) })); return; }
    if (rep.path) {   // MW.739: what the path is made of; the radius is read off the arcs themselves
      const p = rep.path;
      say(t(p.arcs ? 'nurbs.ui.path.done' : 'nurbs.ui.path.sharp', { lines: p.lines, arcs: p.arcs, r: fmt(p.radius, 6), len: fmt(p.length, 4) }) + (p.closed ? ' ' + t('nurbs.ui.path.closed') : ''));
      return;
    }
    if (rep.join) {   // MW.739: how many went into one curve; with Smooth, how far the corners moved (rounded up, never under)
      const j = rep.join;
      host.edges?.done?.();
      say(t('nurbs.ui.join.done', { n: j.count }) + (j.closed ? ' ' + t('nurbs.ui.join.closed') : '')
        + (j.fitted ? ' ' + t('nurbs.ui.join.fitted', { mm: fmt(Math.ceil(j.fitted * 1e6) / 1e6, 6) }) : '')
        + (!j.smooth ? '' : ' ' + t(j.rounded ? 'nurbs.ui.join.smoothed' : 'nurbs.ui.join.no_corners', { n: j.rounded, mm: fmt(Math.min(Math.ceil(j.moved * 1e4) / 1e4, j.tol), 4) }))
        + (j.kept ? ' ' + t('nurbs.ui.join.kept', { n: j.kept }) : ''));
      return;
    }
    if (rep.onSurface) {   // MW.755: the curve's length and the greatest measured distance from the surface (rounded up)
      const o = rep.onSurface;
      say(t('nurbs.ui.onsurf.done', { n: o.points, len: fmt(o.length, 3), mm: fmt(Math.max(Math.ceil(o.deviation * 1e6) / 1e6, 1e-6), 6), tol: o.tol }) + (o.closed ? ' ' + t('nurbs.ui.onsurf.closed') : '') + (o.face ? ' ' + t('nurbs.ui.onsurf.face_added') : '')
        + (o.joints || []).map((j) => ' ' + (j.straight ? t('nurbs.ui.onsurf.joint_straight', { side: t('nurbs.ui.sub.' + j.side) })
          : t('nurbs.ui.onsurf.joint', { side: t('nurbs.ui.sub.' + j.side), k: fmt(j.mine, 6), r: fmt(1 / j.mine, 3), pct: fmt(Math.max(Math.ceil(j.percent * 1e3) / 1e3, 0.001), 3) }))).join(''));   // MW.810
      return;
    }
    if (rep.surfaceOffset) {
      const o = rep.surfaceOffset;
      say(t('nurbs.ui.onsurf.offset_done', { d: fmt(o.mm, 4), len: fmt(o.length, 3), mm: fmt(Math.max(Math.ceil(o.deviation * 1e6) / 1e6, 1e-6), 6), tol: o.tol }));
      return;
    }
    if (rep.scan) {   // a scan fit: what was measured, in words (mesh-to-surface only)
      lastScan = rep.scan;
      const sc = rep.scan;
      if (host.cloud) host.cloud(devOn && sc.map ? sc.map : null, sc.tol);   // the deviation map, drawn in the view
      say(t('nurbs.ui.scan.done', { n: sc.patches, tris: sc.triangles, covered: fmt(sc.covered * 100, 1), rms: fmt(sc.rms, 4), max: fmt(sc.max, 4), tol: sc.tol, within: fmt(sc.within * 100, 1) })
        + (sc.fillets && sc.fillets.length ? ' ' + t('nurbs.ui.scan.fillets', { n: sc.fillets.length }) : '')
        + (sc.pieces && sc.pieces.length ? ' ' + t('nurbs.ui.scan.unfitted', { n: sc.pieces.length }) : ''));
      return;
    }
    if (rep.cage) {   // a SubD cage: how many quads became exact surfaces and why the others did not
      const c = rep.cage;
      say(t('nurbs.ui.cage.done', { n: c.patches, quads: c.quads }) + (c.boundary ? ' ' + t('nurbs.ui.cage.boundary', { n: c.boundary }) : '') + (c.valence ? ' ' + t('nurbs.ui.cage.valence', { n: c.valence }) : '') + (c.open ? ' ' + t('nurbs.ui.cage.open', { n: c.open }) : ''));
      return;
    }
    if (rep.op) {   // a Boolean: what was measured, in words
      say((rep.method === 'exact' ? t('nurbs.ui.solid.bool_exact', { what: t(def.label), faces: rep.faces, volume: fmt(rep.volume, 2) })   // KRN.1: no triangles went into it
        : t('nurbs.ui.solid.bool_done', { what: t(def.label), faces: rep.faces, volume: fmt(rep.volume, 2), dev: fmt(rep.deviation, 4), res: fmt(Math.max(1e-6, Math.ceil(rep.residual * 1e6) / 1e6), 6), tol: rep.tol }))
        + ' ' + t(rep.closedAgain ? 'nurbs.ui.solid.closes' : 'nurbs.ui.solid.open_again', { n: rep.openAgain ?? 0, volume: fmt(rep.volumeAgain, 2) })
        + (rep.fillet && rep.fillet.section === 'chamfer' ? ' ' + t('nurbs.ui.solid.chamfer_done', { n: rep.fillets.length, d: fmt(rep.fillet.radius, 3) }) + cornerLines(rep) : '')
        + (rep.fillet && rep.fillet.section !== 'chamfer' ? ' ' + t(rep.fillet.radius2 !== rep.fillet.radius ? 'nurbs.ui.solid.fillet_var' : 'nurbs.ui.solid.fillet_done', { r: fmt(rep.fillet.radius, 3), r2: fmt(rep.fillet.radius2, 3), dev: fmt(Math.max(...(rep.fillets || [rep.fillet]).map((x) => x.deviation), 1e-6), 6), angle: fmt(Math.max(...(rep.fillets || [rep.fillet]).map((x) => x.tangent)), 4), n: rep.fillet.stations }) : '')
        + (rep.fillet && rep.fillet.section && rep.fillet.section !== 'chamfer' ? ' ' + t('nurbs.ui.solid.fillet_section', { section: t('nurbs.ui.opt.section.' + rep.fillet.section).toLowerCase(), rho: rep.fillet.rho != null ? ' ' + t('nurbs.ui.solid.fillet_rho', { rho: fmt(rep.fillet.rho, 3) }) : rep.fillet.weight != null ? ' ' + t('nurbs.ui.solid.fillet_weight', { weight: fmt(rep.fillet.weight, 3) }) : '', two: rep.fillet.distance2 ? ' ' + t('nurbs.ui.solid.fillet_two', { d1: fmt(rep.fillet.radius, 3), d2: fmt(rep.fillet.distance2, 3) }) : '', curv: fmt(Math.max(...(rep.fillets || [rep.fillet]).map((x) => x.curvature ?? 0)), 4) }) : '')
        + ((held) => (held.length ? ' ' + t('nurbs.ui.solid.fillet_held', { max: fmt(Math.floor(Math.min(...held) * 100 + 1e-6) / 100, 2) }) : ''))((rep.fillet ? rep.fillets || [rep.fillet] : []).map((x) => x.weightHeld).filter((x) => x > 0))   // MW.1525
        + (rep.fillet && rep.fillet.law ? ' ' + (rep.fillet.law.points
          ? t('nurbs.ui.solid.fillet_law', { law: t('nurbs.ui.opt.law.' + rep.fillet.law.law).toLowerCase(), radii: rep.fillet.law.points.map((q) => fmt(q.measured, 3)).join(', ') }) + (rep.fillet.law.taper ? ' ' + t('nurbs.ui.solid.fillet_taper', { mm: fmt(rep.fillet.law.taper, 2) }) : '')
          : t('nurbs.ui.solid.fillet_width', { w: fmt(rep.fillet.law.width, 3), min: fmt(rep.fillet.law.minChord, 4), max: fmt(rep.fillet.law.maxChord, 4) })) : '')
        + (rep.chain ? ' ' + t('nurbs.ui.solid.chain', { n: rep.chain.edges, length: fmt(rep.chain.length, 2), closed: rep.chain.closed ? t('nurbs.ui.solid.chain_closed') : '', points: rep.chain.points.length ? t('nurbs.ui.solid.chain_points', { list: rep.chain.points.map((q) => fmt(q.t * 100, 1) + ' %: ' + fmt(q.radius, 3) + ' → ' + (q.measured == null ? '–' : fmt(q.measured, 3))).join('; ') }) : '', dev: fmt(Math.max(rep.chain.worstDeviation, 1e-6), 6), jump: fmt(rep.chain.worstJump, 4), joints: rep.chain.joints.length }) : '')
        + (rep.fillets && rep.fillets.length > 1 && rep.fillet.section !== 'chamfer' ? ' ' + t('nurbs.ui.solid.fillet_edges', { n: rep.fillets.length, corners: rep.corners && rep.corners.some((c) => c.kind !== 'setback') ? t('nurbs.ui.solid.fillet_corners', { sphere: rep.corners.filter((c) => c.kind === 'sphere').length, mitre: rep.corners.filter((c) => c.kind === 'mitre').length }) : '' }) + cornerLines(rep) : ''));
      return;
    }
    if (rep.kind === 'shorter') { say(t('nurbs.ui.extend.shorter', { mm: fmt(rep.taken, 4) })); return; }   // MW.1624
    if (rep.kind === 'upTo' || rep.kind === 'upToStrip') {
      say(t(rep.kind === 'upToStrip' ? 'nurbs.ui.extend.strip_to' : rep.moved < 0 ? 'nurbs.ui.extend.back_to' : 'nurbs.ui.extend.longer_to', { mm: fmt(Math.abs(rep.moved), 4) })
        + (rep.trimEdge ? ' ' + t('nurbs.ui.extend.trim_edge') : ''));
      return;
    }
    if (rep.kind === 'straight' && rep.meets) {   // MW.1368: how the added strip meets the surface, measured along the edge
      const m = rep.meets;
      say(t(m.cls === 'G1' ? 'nurbs.ui.extend.smooth' : m.cls === 'G0' ? 'nurbs.ui.extend.corner' : 'nurbs.ui.extend.apart', { angle: fmt(m.angle, 2), gap: fmt(m.gap, 5) })
        + (rep.fitError > rep.tol ? ' ' + t('nurbs.ui.extend.fit', { mm: fmt(Math.ceil(rep.fitError * 1e6) / 1e6, 6), tol: rep.tol }) : ''));
      return;
    }
    if (rep.fromNet) {   // MW.1367: what was built, and how close it is to what was asked for
      const r = rep.fromNet, up = (x) => (x < 1e-9 ? '0' : fmt(Math.ceil(x * 1e6) / 1e6, 6)), m = r.match;   // rounding noise reads as 0; anything real is rounded up
      say(t('nurbs.ui.from_net.done', { nu: r.nu, nv: r.nv, du: r.du, dv: r.dv, area: fmt(r.area, 4) })
        + ' ' + (r.through ? t('nurbs.ui.from_net.through', { mm: up(r.deviation) }) : t('nurbs.ui.from_net.control'))
        + (r.turned ? ' ' + t('nurbs.ui.from_net.turned', { n: r.turned }) : '')
        + (r.weightsUnused ? ' ' + t('nurbs.ui.from_net.weights_unused') : '')
        + (m ? ' ' + t('nurbs.ui.from_net.match', { name: m.name, mm: up(m.distance) }) : '')
        + (r.source === 'table' && !r.through && (!m || m.evened) ? ' ' + t('nurbs.ui.from_net.evened') : ''));
      return;
    }
    if (rep.rebuildSurface) {   // MW.1035: the new size, degree and spans, the size before, and the greatest distance (rounded up, never under)
      const r = rep.rebuildSurface, up = Math.ceil(r.deviation * 1e6) / 1e6;
      say(t('nurbs.ui.rebuild_surface.done', { nu: r.nu, nv: r.nv, du: r.du, dv: r.dv, su: r.spansU, sv: r.spansV, wnu: r.was.nu, wnv: r.was.nv, wdu: r.was.du, wdv: r.was.dv, mm: fmt(up, 6) })
        + (r.tol != null ? ' ' + t('nurbs.ui.rebuild_surface.within', { tol: fmt(r.tol, 6) }) : ''));
      return;
    }
    if (rep.rebuild) {   // MW.259: the control points kept and the greatest distance from the curve as it was (rounded up, never under)
      const r = rep.rebuild, up = Math.ceil(r.deviation * 1e6) / 1e6;
      say(t('nurbs.ui.rebuild.done', { n: r.points, was: r.was, mm: fmt(r.tol != null ? Math.min(up, r.tol) : up, 6) }));
      return;
    }
    if (rep.edges) {   // MW.259: how many curves, which are exact, which were fitted and how closely
      const e = rep.edges;
      host.edges?.done?.();
      say(t('nurbs.ui.edges.done', { n: e.count, closed: e.closed })
        + (e.radii.length ? ' ' + t('nurbs.ui.edges.radii', { r: e.radii.map((x) => fmt(x, 4)).join(', ') }) : '')
        + (e.fitted ? ' ' + t('nurbs.ui.edges.fitted', { n: e.fitted, mm: fmt(Math.ceil(e.maxDeviation * 1e6) / 1e6, 6) }) : '')
        + (e.holesLeft ? ' ' + t('nurbs.ui.edges.holes_left', { n: e.holesLeft }) : ''));
      return;
    }
    if (rep.scatter) {   // MW.1390: Surface from points: the distances, and which point is furthest (it is lit in the view)
      const q = rep.scatter, up = (v) => fmt(Math.ceil(v * 1e6) / 1e6, 6);
      say(t('nurbs.ui.scatter.done', { n: q.points, max: up(q.max), mean: up(q.mean), at: q.at + 1, p: q.furthest.map((v) => fmt(v, 4)).join(', ') })
        + (q.max > q.tol ? ' ' + t('nurbs.ui.scatter.over', { tol: q.tol }) : ''));
      return;
    }
    if (cmd === 'surface.coons') { say(patchText(t(def.label), rep)); return; }
    if (rep.fill) {   // MW.1538: what each edge and the worst seam measure; where the shown surfaces now close, the offer to join them
      fillOffer = rep.fill.join ? { ids: rep.fill.join, doc: S.doc } : null;
      say(t('nurbs.ui.done', { what: t(def.label) }) + ' ' + fillLines(rep.fill).join(' '));
      render(); return;
    }
    if (rep.rails) { say(sweepText(t(def.label), rep)); return; }   // MW.1379
    if (rep.planar) {   // 0.13 MW.41: how many faces, their areas, how flat the curves were
      const P = rep.planar;
      say(t('nurbs.ui.planar.done', { n: P.faces, area: P.areas.map((x) => fmt(x, 2)).join(' + '), flat: fmt(P.flatness, 4) }));
      return;
    }
    if (rep.start && rep.end && rep.start.cls !== undefined && rep.want !== undefined) {   // MW.421: a blend curve: what each end reached, measured
      const side = (e) => t('nurbs.ui.blend.end', { got: e.cls === 'none' ? '—' : e.cls, gap: fmt(e.gap, 5), angle: fmt(e.angle, 4), dk: fmt(e.dk, 6) })
        + (e.dk1 !== undefined ? ' ' + t('nurbs.ui.blend.rates', { r1: fmt(e.dk1, 6), r2: fmt(e.dk2, 6) }) : '');
      say(t('nurbs.ui.done', { what: t(def.label) }) + ' ' + t('nurbs.ui.blend.first') + ' ' + side(rep.start) + ' ' + t('nurbs.ui.blend.second') + ' ' + side(rep.end)
        + (rep.bulgeClamped ? ' ' + t('nurbs.ui.blend.clamped', { lo: N.match.BLEND_HI_BULGE.min, hi: N.match.BLEND_HI_BULGE.max }) : ''));
      return;
    }
    if (rep.start && rep.end && (rep.copies !== undefined || rep.start.kind !== 'free' || rep.end.kind !== 'free')) {   // 0.14 MW.408: how the loft leaves its ends, with what was measured
      const lines = [];
      if (rep.copies !== undefined) lines.push(t('nurbs.ui.loft.center_done', { n: rep.copies, mm: fmt(Math.max(Math.ceil(rep.deviation * 1e4) / 1e4, 1e-4), 4) }));   // along a centerline
      for (const side of ['start', 'end']) {
        const e = rep[side];
        if (e.kind === 'free') continue;
        const v = { side: t('nurbs.ui.loft.side.' + side), s: fmt(e.strength, 3), x: e.dir ? fmt(e.dir[0], 3) : '', y: e.dir ? fmt(e.dir[1], 3) : '', z: e.dir ? fmt(e.dir[2], 3) : '',
          angle: fmt(e.angle, 4), gap: fmt(e.gap, 5), dk: fmt(e.dk, 6) };
        lines.push(t('nurbs.ui.loft.' + e.kind, v));
        // MW.1713: the fourth number and the level reached, for every end that meets a surface
        if (e.level !== undefined) lines.push(t('nurbs.ui.loft.level', { dk3: fmt(e.dk3, 6), level: t('nurbs.ui.loft.reached.' + e.level) }));
      }
      say(t('nurbs.ui.done', { what: t(def.label) }) + ' ' + lines.join(' '));
      return;
    }
    if (rep.unroll) {   // 0.14 MW.285: the numbers, in words, and the card that saves the flat piece
      const u = rep.unroll, un = u.unit;
      lastUnroll = u;
      say(t('nurbs.ui.unroll.done', { w: fmt(u.width, 2) + ' ' + un, h: fmt(u.height, 2) + ' ' + un, flat: fmt(u.areaFlat, 1), surf: fmt(u.areaSurface, 1), stretch: fmt(u.stretch * 100, 2) })
        + (u.folds ? ' ' + t('nurbs.ui.unroll.folds', { n: u.folds }) : '') + (u.carried ? ' ' + t('nurbs.ui.unroll.carried', { n: u.carried }) : '')
        + (u.offSurface > 0.05 ? ' ' + t('nurbs.ui.unroll.off', { mm: fmt(u.offSurface, 3) + ' ' + un }) : '') + (u.trimmed ? ' ' + t('nurbs.ui.unroll.trimmed') : '')
        + (u.seam ? ' ' + t('nurbs.ui.unroll.seam') : '') + (u.approx ? ' ' + t('nurbs.ui.unroll.approx') : ''));
      return;
    }
    if (rep.wrapBack) { say(t('nurbs.ui.wrap.done', { n: rep.wrapBack.count, mm: fmt(Math.max(rep.wrapBack.deviation, 1e-6), 6) })); return; }
    if (rep.fair) {   // 0.15 ORS4.37: what the fairing moved and how rough it was before and after (measured numbers only)
      const f = rep.fair;
      say(t(f.passes ? 'nurbs.ui.fair.done' : 'nurbs.ui.fair.none', { n: f.passes, moved: fmt(f.moved, 4), tol: fmt(f.tol, 4), before: fmt(f.before, 3), after: fmt(f.after, 3), pct: fmt(f.reduced * 100, 1) }) + ' ' + t('nurbs.ui.fair.stop.' + f.stopped));
      return;
    }
    if (rep.isocurve) {   // 0.13 MW.118: how many curves, and that a trim is not followed
      say(t('nurbs.ui.iso.done', { n: rep.isocurve.count }) + (rep.isocurve.trimmed ? ' ' + t('nurbs.ui.iso.trimmed') : ''));
      return;
    }
    if (rep.intersect) say(t('nurbs.ui.intersect.done', { n: rep.intersect.n, mm: fmt(Math.max(rep.intersect.deviation, 1e-6), 6) }) + (rep.intersect.trimmed ? ' ' + t('nurbs.ui.intersect.trimmed') : ''));
    if (rep.intersect) return;
    if (rep.trimSurface) {   // 0.16: the line's length on the first surface, how far it is from both, the areas left
      const q = rep.trimSurface;
      const word = q.sheets ? (q.both ? 'done_sheets_both' : 'done_sheets') : q.both ? 'done_both' : 'done';   // MW.1646
      say(t('nurbs.ui.trim_surf.' + word, { len: fmt(q.length, 4), mm: fmt(Math.max(q.dev, 1e-6), 6), a: fmt(q.areaA, 1), b: fmt(q.areaB, 1) })
        + (q.sheets && q.sheets.removed ? ' ' + t('nurbs.ui.trim_surf.removed', { n: q.sheets.removed }) : '')
        + (q.carried > 0 ? ' ' + t('nurbs.ui.trim_surf.carried', { mm: fmt(q.carried, 3) }) : '') + (q.kept ? ' ' + t('nurbs.ui.trim_surf.kept') : ''));
      return;
    }
    if (rep.trimSolid) {   // MW.1736: what is left, how long the cut is, or why nothing changed
      const q = rep.trimSolid, word = !q.left ? 'dropped_' : q.cut || q.removed ? 'done_' : 'kept_';
      say(t('nurbs.ui.trim_solid.' + word + q.keep, { a: fmt(q.area, 1), len: fmt(q.length, 4) }) + (q.left && q.removed ? ' ' + t('nurbs.ui.trim_surf.removed', { n: q.removed }) : ''));
      return;
    }
    if (rep.filletBetween) {   // MW.1671: what was measured on the strip, then why it stopped, if it did
      const q = rep.filletBetween, mm = (x) => fmt(Math.max(x, 1e-6), 6);
      say([t('nurbs.ui.fb.done', { r: fmt(q.radius, 4), n: q.strips.length, a: q.facesA, b: q.facesB, len: fmt(q.length, 3), ga: mm(q.gapA), gb: mm(q.gapB), angle: fmt(q.angle, 3), tol: q.tol }),
        q.closed ? t('nurbs.ui.fb.closed') : '', q.dropped ? t('nurbs.ui.fb.dropped', { n: q.dropped }) : '', q.one === false ? t('nurbs.ui.fb.one_no') : '',
        ...q.stops.map((s) => t('nurbs.ui.fb.stop_' + s.why, s)), ...q.notes.map((s) => t('nurbs.ui.fb.note_' + s.note, s))].filter(Boolean).join(' '));
      return;
    }
    if (rep.project) {   // MW.409: pieces, the greatest measured distance from the surface, what was left out and why
      const p = rep.project;
      say(t('nurbs.ui.project.done', { what: t(def.label), n: p.pieces, mm: fmt(Math.max(p.deviation, 1e-6), 6), tol: p.tol }) + (p.silhouette ? ' ' + t('nurbs.ui.project.silhouette') : '') + (p.missed ? ' ' + t('nurbs.ui.project.missed', { n: p.missed }) : '')
        + (p.extent ? ' ' + t('nurbs.ui.project.' + (p.noBorder ? 'whole' : p.extent), { reach: p.reach, mm: fmt(p.off, 3) }) : '') + (p.noBorder ? ' ' + t('nurbs.ui.project.no_border') : ''));   // MW.1731: with no border, the whole surface is all there is
      return;
    }
    if (rep.formula) {   // MW.424: samples, control points, the measured error; sweeps made earlier are not rebuilt
      const f = rep.formula;
      say(t('nurbs.ui.formula.done', { n: f.points, cvs: f.cvs, err: fmt(f.error, 5), tol: f.tol, closed: f.closed ? t('nurbs.ui.formula.closed') : '' }));
      return;
    }
    if (rep.tween) {   // DC.131: how many curves, matched how
      const w = rep.tween;
      say(t('nurbs.ui.tween.done', { n: w.count, how: t('nurbs.ui.opt.match.' + w.match).toLowerCase() }) + (w.reversed ? ' ' + t('nurbs.ui.tween.turned') : '') + (w.deviation > 0 ? ' ' + t('nurbs.ui.tween.dev', { mm: fmt(w.deviation) }) : ''));
      return;
    }
    if (rep.unstitch) {   // MW.1724
      say(rep.unstitch.bodies.map((b) => t('nurbs.ui.unstitch.done', { name: b.name || b.id, opened: rep.unstitch.opened, edges: b.edges, runs: b.runs }) + (b.parts > 1 ? ' ' + t('nurbs.ui.unstitch.parts', { parts: b.parts }) : '')).join(' '));
      return;
    }
    if (rep.stitch) {   // MW.1723
      const x = rep.stitch, v = { name: x.name, faces: x.faces, joined: x.joined, open: x.open };
      say((x.kind === 'solid' ? t('nurbs.ui.stitch.solid', { ...v, volume: fmt(x.volume, 2) }) : t(x.closed ? 'nurbs.ui.stitch.sheet_closed' : 'nurbs.ui.stitch.sheet_open', v) + (x.gaps ? ' ' + t('nurbs.ui.stitch.gaps', { tol: x.tol }) : '')) + (x.reclosed ? ' ' + t('nurbs.ui.stitch.reclosed', { n: x.reclosed }) : ''));   // MW.1724
      return;
    }
    if (rep.sheet) { say(t('nurbs.ui.solid.thicken_done_sheet', { what: t(def.label), n: rep.sheet, least: fmt(rep.least, 3), most: fmt(rep.most, 3), volume: fmt(rep.volume, 2), off: fmt(Math.max(rep.offset, 1e-6), 6), tol: rep.tol })); return; }   // MW.1643
    if (rep.thickness !== undefined && rep.sides) { say(t('nurbs.ui.solid.thicken_done_two', { what: t(def.label), a: fmt(rep.sides[0], 3), b: fmt(rep.sides[1], 3), volume: fmt(rep.volume, 2), off: fmt(Math.max(rep.offset, 1e-6), 6), tol: rep.tol })); return; }   // MW.771
    if (rep.thickness !== undefined) { say(t('nurbs.ui.solid.thicken_done', { what: t(def.label), t: fmt(rep.thickness, 3), volume: fmt(rep.volume, 2), off: fmt(Math.max(rep.offset, 1e-6), 6), tol: rep.tol })); return; }
    if (rep.closed !== undefined && rep.volume !== undefined) { say(t('nurbs.ui.solid.made', { what: t(def.label), volume: fmt(rep.volume, 2), area: fmt(rep.area, 2), tol: rep.tol })); return; }
    const dev = rep.deviation ?? rep.maxDeviation ?? rep.error;
    say(t('nurbs.ui.done', { what: t(def.label) }) + (Number.isFinite(dev) ? ' ' + t('nurbs.ui.deviation', { mm: fmt(dev) }) : ''));
  };
  /** MW.1379: a sweep that meets its neighbours: per rail what was asked and what was measured, and how far the matching moved it. */
  function sweepText(what, rep) {
    const lines = rep.rails.map((e) => {
      const n = e.index, want = t('nurbs.ui.opt.continuity.' + e.want);
      if (e.note === 'no_neighbour') return t('nurbs.ui.sweep.none', { n, want });
      if (e.note === 'off_rail') return t('nurbs.ui.sweep.off', { n, want });
      if (!e.neighbour) return t('nurbs.ui.sweep.g0', { n });
      return t('nurbs.ui.sweep.rail', { n, want, got: e.got === 'none' ? '—' : e.got, before: fmt(e.gapBefore, 5), gap: fmt(e.gap, 5), angle: fmt(e.angle, 4), dk: fmt(e.dk, 6) }) + (e.note === 'short' ? ' ' + t('nurbs.ui.patch.short') : '');
    });
    return t('nurbs.ui.done', { what }) + (Number.isFinite(rep.deviation) ? ' ' + t('nurbs.ui.deviation', { mm: fmt(rep.deviation) }) : '') + ' ' + lines.join(' ')
      + (rep.moved > 1e-9 ? ' ' + t('nurbs.ui.sweep.moved', { mm: fmt(rep.moved, 4) }) : '');
  }
  /** MW.348: Patch: what each edge was asked for and what was measured; MW.1258: the triangle, the crown and the height reached. */
  function patchText(what, rep) {
    const edges = rep.patch ? rep.patch.map((e) => (e.note === 'no_neighbour'
      ? t('nurbs.ui.patch.none', { n: e.index, want: t('nurbs.ui.opt.continuity.' + e.want) })
      : e.neighbour ? t('nurbs.ui.patch.edge', { n: e.index, want: t('nurbs.ui.opt.continuity.' + e.want), got: e.got === 'none' ? '—' : e.got, gap: fmt(e.gap, 5), angle: fmt(e.angle, 4), dk: fmt(e.dk, 6) }) + (e.note === 'short' ? ' ' + t('nurbs.ui.patch.short') : '')
      : t('nurbs.ui.patch.g0', { n: e.index }))).join(' ') : '';
    return t('nurbs.ui.done', { what }) + (edges ? ' ' + edges : Number.isFinite(rep.deviation) ? ' ' + t('nurbs.ui.deviation', { mm: fmt(rep.deviation) }) : '')
      + (rep.corner ? ' ' + t('nurbs.ui.patch.three_done') : '')
      + (rep.crown ? ' ' + t('nurbs.ui.patch.crown_done', { crown: fmt(rep.crown, 4), height: fmt(rep.height, 4) }) : '');
  }
  // MW.1538: Fill hole: the report (one line per outer edge and one for the worst seam, in the words Patch uses), the live
  // preview worked out a moment after the picks or numbers change, and the join offered when the shown surfaces close
  let fillOffer = null, fillShown = null, fillTimer = 0, fillWaiting = null;
  function fillLines(f) {
    const word = { position: 'G0', tangent: 'G1', curvature: 'G2' };
    const lines = f.edges.map((e) => t('nurbs.ui.fill.edge_line', { n: e.index, want: t('nurbs.ui.opt.continuity.' + word[e.match]), gap: fmt(e.gap, 5), angle: e.match === 'position' ? '—' : fmt(e.angle, 4), dk: e.match === 'curvature' ? fmt(e.dk, 6) : '—' })
      + ' ' + t(e.met ? 'nurbs.ui.fill.met' : 'nurbs.ui.patch.short'));
    lines.push(t('nurbs.ui.fill.seam', { angle: fmt(f.seam.angle, 4), gap: fmt(f.seam.gap, 5) }) + ' ' + t(f.seam.met ? 'nurbs.ui.fill.met' : 'nurbs.ui.patch.short'));
    if (f.folded) lines.push(t('nurbs.ui.fill.folded'));
    lines.push(t('nurbs.ui.fill.confirm'));
    return lines;
  }
  const fillKey = () => JSON.stringify([S.picks, S.opts]);
  function fillPreview() {
    if (S.cmd !== 'surface.fill_hole' || S.need()) { fillShown = null; if (S.previewDoc) { S.previewDoc = null; S.onChange('preview'); } return null; }
    const key = fillKey();
    if (!fillShown || fillShown.key !== key || fillShown.doc !== S.doc) {
      // a redraw of the panel must not put the wait off again and again: only new picks or numbers restart it
      if (!fillWaiting || fillWaiting.key !== key || fillWaiting.doc !== S.doc) {
      clearTimeout(fillTimer);
      fillWaiting = { key, doc: S.doc };
      fillTimer = setTimeout(() => {
        fillWaiting = null;
        if (S.cmd !== 'surface.fill_hole' || S.need()) return;
        const r = S.previewFill();
        fillShown = { key: fillKey(), doc: S.doc, report: r.report, error: r.error };
        S.previewDoc = r.doc || null;
        S.onChange('preview'); render();
      }, 250);
      }
      return h('p', { class: 'nui-note', data: { nurbsFillPreview: 'working' }, text: t('nurbs.ui.fill.working') });
    }
    if (fillShown.error) return h('p', { class: 'nui-note', data: { nurbsFillPreview: 'error' }, text: t(fillShown.error.key, fillShown.error.vars) });
    return h('div', { data: { nurbsFillPreview: 'ok' } }, h('p', { class: 'nui-need', text: t('nurbs.ui.fill.preview') }), ...fillLines(fillShown.report).map((x) => h('p', { class: 'nui-note', text: x })));
  }
  function fillCard() {
    if (!fillOffer || S.cmd || !fillOffer.ids.every((id) => N.doc.item(S.doc, id)) || fillOffer.doc !== S.doc) return null;
    return h('div', { class: 'nui-card', data: { nurbsFillJoin: '' } },
      h('p', { class: 'nui-note', text: t('nurbs.ui.fill.closes') }),
      h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsJoinSolid: '' }, onclick: () => { const r = S.joinFill(fillOffer.ids, t('nurbs.cmd.solid_make')); fillOffer = null; if (!r.ok) error = r.error; else say(t('nurbs.ui.fill.joined')); render(); } }, t('nurbs.ui.fill.join')));
  }
  /** The height of a fill: a slider over half the ring's size either way, and the number. */
  function heightField(id, f, set) {
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of S.picks) {
      try { const g = N.tools.pick(S.doc, p.sub ? p.id + '.' + p.sub : p.id); for (const q of N.curve.tessellate(g, { tol: 0.5 }).points) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); } } catch { /* an item that went away */ }
    }
    const r = Number.isFinite(hi[0]) ? Math.max(1, Math.round(Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2)) : 10;
    const box = h('input', { id, class: 'nui-input', type: 'text', inputmode: 'decimal', value: String(f.value), data: { nurbsOpt: f.name }, onchange: (e) => set(e.target.value) });
    const slide = h('input', { type: 'range', min: String(-r), max: String(r), step: 'any', value: String(f.value), 'aria-label': t('nurbs.ui.opt.height'), data: { nurbsFillSlider: '' }, oninput: (e) => { box.value = e.target.value; }, onchange: (e) => set(e.target.value) });
    return h('span', { class: 'nui-fill-height' }, slide, box);
  }
  /** MW.1258: the crown of a surface made by Patch, on its row in the list. */
  function crownRow(it) {
    if (!it.patch) return null;
    const id = 'nui-crown-' + it.id;
    return h('span', { class: 'nui-crown' }, h('label', { for: id, text: t('nurbs.ui.opt.crown') }),
      h('input', { id, class: 'nui-input', type: 'text', inputmode: 'decimal', value: String(it.patch.crown || 0), data: { nurbsCrown: it.id },
        onchange: (e) => {
          const r = S.setCrown(it.id, e.target.value, t('nurbs.cmd.coons'));
          if (!r.ok) { error = r.error; render(); return; }
          error = null; say(patchText(t('nurbs.cmd.coons'), { ...r.report, crown: r.report.crown || 0 }));
        } }));
  }
  const moreCurves = () => S.cmd === 'surface.coons' && S.picks.length === 3;   // MW.1258: three curves are enough, a fourth may follow
  const needText = (n) => t('nurbs.ui.need.' + (n.kind === 'target' && host.targets ? 'target_part' : n.kind), { n: n.n, have: n.have });   // MW.1624: a host with its own faces and planes says so

  // MW.424: Curve from formulas: the preview line (samples, control points, the distance to the formulas), recomputed 300 ms after typing stops
  let previewTimer = 0;
  const previewLine = () => {
    const o = S.opts;
    try {
      const r = N.formula.curveFromFormulas({ x: o.x, y: o.y, z: o.z, t0: o.t0, t1: o.t1, names: o.names, tol: Number(o.tol) }).report.formula;
      return { ok: true, text: t('nurbs.ui.formula.ok', { n: r.points, cvs: r.cvs, err: fmt(r.error, 5), tol: r.tol, closed: r.closed ? t('nurbs.ui.formula.closed') : '' }) };
    } catch (e) { return { ok: false, text: t(e && e.code ? e.code : 'nurbs.ui.err.failed', (e && e.vars) || { error: String(e?.message || e) }) }; }
  };
  const showPreview = () => { const el = root.querySelector('[data-nurbs-preview]'); if (!el) return; const p = previewLine(); el.textContent = p.text; el.dataset.nurbsPreview = p.ok ? 'ok' : 'error'; };
  let typing = null;   // the number the box held before the typing the preview follows: it stays when what is typed is refused
  const putBack = () => { if (typing && typing.opts === S.opts) S.opts[typing.name] = typing.v; typing = null; };
  function previewSoon(name, text) {
    if (name) { if (typing?.opts !== S.opts) typing = { opts: S.opts, name, v: S.opts[name] }; const r = readNumber(text); S.opts[name] = r.error ? typing.v : r.v; }
    clearTimeout(previewTimer); previewTimer = setTimeout(showPreview, 300);
  }
  /** MW.739: the host's reference points and sketch points, added to the point list from a list (a click in the view snaps to them too). */
  function refSelect() {
    if (!(S.cmd === 'curve.path' || S.cmd === 'curve.points' || S.cmd === 'curve.arc3' || S.cmd === 'curve.line' || S.cmd === 'surface.points') || !host.refPoints) return null;
    const list = host.refPoints();
    if (!list.length) return null;
    return h('select', { class: 'select-cc', data: { nurbsRefPoint: '' }, 'aria-label': t('nurbs.ui.points.ref_add'),
      onchange: (e) => { if (e.target.value !== '') S.setPoints([...(S.points || []), list[Number(e.target.value)].p]); } },
      h('option', { value: '', text: t('nurbs.ui.points.ref_add') }), ...list.map((q, i) => h('option', { value: String(i), text: q.label })));
  }
  /** MW.1330: what was measured at each set-back corner (numbered as the corner rows were). */
  function cornerLines(rep) {
    const list = (rep.corners || []).filter((c) => c.edges >= 3).sort((p, q) => p.point[2] - q.point[2] || p.point[1] - q.point[1] || p.point[0] - q.point[0]);
    const up = (x, d) => fmt(Math.ceil(x * 10 ** d) / 10 ** d, d);   // never under
    return list.map((c, i) => {
      if (c.kind !== 'setback') return '';
      const s = c.setbacks.map((v) => fmt(v, 3)).join(' / ');
      return ' ' + (c.flat ? t('nurbs.ui.corner.done_flat', { n: i + 1, s })
        : c.angle == null ? t('nurbs.ui.corner.done_bevel', { n: i + 1, s, gap: up(c.gap, 6) })
          : t('nurbs.ui.corner.done', { n: i + 1, s, gap: up(c.gap, 6), angle: up(c.angle, 2) }))
        + (c.folded ? ' ' + t('nurbs.ui.corner.folded') : '');
    }).join('');
  }
  /** MW.1330: Fillet / Chamfer several edges: a row for each corner where three picked edges meet. */
  function cornerBox() {
    const list = S.cornerList();
    if (!list.length) return null;
    const act = taken;
    const num = (id, label, value, placeholder, data, on) => [h('label', { for: id, text: label }), h('input', { id, class: 'nui-input', type: 'text', inputmode: 'decimal', value: String(value), placeholder: String(placeholder), data, onchange: (e) => on(e.target.value) })];
    const chamfer = S.cmd === 'solid.chamfer_edges';
    return h('div', { class: 'nui-corners', data: { nurbsCorners: '' } },
      h('p', { class: 'nui-need', text: t('nurbs.ui.corner.hint') }),
      ...list.map((c, i) => {
        const names = c.edges.map((e) => e.name).join('; ');
        const light = { onpointerenter: () => S.hoverCorner(c.point), onpointerleave: () => S.hoverCorner(null), onfocusin: () => S.hoverCorner(c.point), onfocusout: () => S.hoverCorner(null) };
        const head = h('label', { for: 'nui-corner-' + i, text: t('nurbs.ui.corner.n', { n: i + 1 }), title: names });
        if (c.why) return h('div', { class: 'nui-field', data: { nurbsCorner: String(i) }, ...light }, head, h('p', { class: 'nui-note', text: t('nurbs.ui.corner.why_' + c.why, { angle: c.angle }) }));
        const def = c.edges.map((e) => e.def);
        return h('div', { class: 'nui-field', data: { nurbsCorner: String(i) }, ...light }, head,
          h('select', { id: 'nui-corner-' + i, class: 'select-cc', data: { nurbsCornerSet: String(i) }, onchange: (e) => act(S.setCorner(c.key, 'on', e.target.value === 'set')) },
            h('option', { value: 'asis', selected: !c.on, text: t('nurbs.ui.corner.asis') }), h('option', { value: 'set', selected: c.on, text: t('nurbs.ui.corner.setback') })),
          c.on ? num('nui-corner-d' + i, t('nurbs.ui.corner.distance'), c.distance, def.every((v) => v === def[0]) ? def[0] : def.join(' / '), { nurbsCornerDistance: String(i) }, (v) => act(S.setCorner(c.key, 'distance', v))) : null,
          h('details', { class: 'nui-corner-edges', open: c.open, data: { nurbsCornerEdges: String(i) }, ontoggle: (e) => S.setCorner(c.key, 'open', e.target.open) },
            h('summary', { text: t('nurbs.ui.corner.edges') }),
            ...c.edges.map((e, k) => h('div', { class: 'nui-field', data: { nurbsCornerEdge: i + '-' + k } },
              h('p', { class: 'nui-note', text: e.name + ' — ' + t('nurbs.ui.corner.least', { least: fmt(e.least, 2) }) }),
              ...num('nui-corner-r' + i + '-' + k, t(chamfer ? 'nurbs.ui.corner.edge_distance' : 'nurbs.ui.corner.edge_radius'), e.own, fmt(e.radius, 3), { nurbsEdgeRadius: i + '-' + k }, (v) => act(S.setCorner(c.key, 'radius', v, e.key))),
              ...(c.on ? num('nui-corner-s' + i + '-' + k, t('nurbs.ui.corner.edge_setback'), e.each, c.distance === '' ? e.def : c.distance, { nurbsEdgeSetback: i + '-' + k }, (v) => act(S.setCorner(c.key, 'each', v, e.key))) : [])))));
      }));
  }
  // 0.16 MW.1496: Shift+click Run (or Shift+Enter in a box of the card) runs the command and starts it again with the same numbers
  // and nothing picked; Escape leaves it. A host asks for it with `restartable`.
  let restarted = null;
  const runKeep = async (again) => {
    if (!again || !host.restartable) { restarted = null; await runIt(); return; }
    const cmd = S.cmd, kept = JSON.parse(JSON.stringify(S.opts));
    for (const k of ['name', 'curve', 'chain', 'points']) delete kept[k];
    await runIt();
    if (error || S.cmd !== null || !S.start(cmd)) return;
    for (const k of Object.keys(kept)) if (k in S.opts) S.opts[k] = kept[k];
    restarted = cmd;
    S.onChange('pick');
  };
  if (host.restartable) {
    const onKey = (e) => {
      if (!root.isConnected) return;
      if (e.key === 'Escape') { if (restarted && S.cmd === restarted && !S.picks.length) { e.preventDefault(); S.cancel(); } restarted = null; return; }
      if (e.key !== 'Enter' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const run = root.querySelector('[data-nurbs-run]'), tag = e.target?.tagName;
      if (!run || run.disabled || tag === 'TEXTAREA' || tag === 'BUTTON' || ((tag === 'INPUT' || tag === 'SELECT') && !root.contains(e.target))) return;
      e.preventDefault(); e.stopPropagation();
      if (tag === 'INPUT') e.target.blur();   // the number in the box is set first
      runKeep(true);
    };
    root.ownerDocument.addEventListener('keydown', onKey, true);
  }

  /** MW.1633: the Loft card's optional point: typed, picked in the view or taken from the host's points; at which end; how the tip is. */
  function loftPointBox() {
    if (S.cmd !== 'surface.loft') return null;
    const p = S.opts.point, act = taken, snake = (x) => x.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
    const sel = (key, options) => h('select', { id: 'nui-loft-' + key, class: 'select-cc', data: { nurbsLoft: key }, onchange: (e) => act(S.setLoftPoint(key, e.target.value)) },
      ...options.map((o) => h('option', { value: o, selected: o === S.opts[key], text: t('nurbs.ui.loft.' + snake(key) + '.' + o) })));
    const box = h('input', { id: 'nui-loft-point', class: 'nui-input', type: 'text', value: p ? p.join(', ') : '', placeholder: 'x, y, z', data: { nurbsLoft: 'point' }, onchange: (e) => act(S.setLoftPoint('point', e.target.value)) });
    const refs = host.refPoints ? host.refPoints() : [];
    const field = (key, label, input) => h('div', { class: 'nui-field' }, h('label', { for: 'nui-loft-' + key, text: t(label) }), input);
    return h('div', { class: 'nui-points', data: { nurbsLoftPoint: '' } },
      field('point', 'nurbs.ui.loft.point', box),
      refs.length ? h('select', { class: 'select-cc', data: { nurbsLoftRefPoint: '' }, 'aria-label': t('nurbs.ui.points.ref_add'), onchange: (e) => { if (e.target.value !== '') act(S.setLoftPoint('point', refs[Number(e.target.value)].p)); } },
        h('option', { value: '', text: t('nurbs.ui.points.ref_add') }), ...refs.map((q, i) => h('option', { value: String(i), text: q.label }))) : null,
      host.pickPoints ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsLoftPick: '' }, disabled: busy,
        onclick: async () => { busy = true; render(); try { const got = await host.pickPoints(1); if (got && got.length) error = S.setLoftPoint('point', got[0]); } finally { busy = false; render(); } } }, t('nurbs.ui.loft.point.pick')) : null,
      p ? h('div', { class: 'nui-fields' },
        field('pointAt', 'nurbs.ui.loft.point_at', sel('pointAt', ['start', 'end'])),
        field('tip', 'nurbs.ui.loft.tip', sel('tip', ['sharp', 'rounded'])),
        S.opts.tip === 'rounded' ? field('fullness', 'nurbs.ui.loft.fullness', h('input', { id: 'nui-loft-fullness', class: 'nui-input', type: 'text', inputmode: 'decimal', value: String(S.opts.fullness), data: { nurbsLoft: 'fullness' }, onchange: (e) => act(S.setLoftPoint('fullness', e.target.value)) })) : null) : null);
  }

  /** Loft's centerline row: its name, Pick the centerline and Clear centerline. */
  function loftCenterBox() {
    if (S.cmd !== 'surface.loft') return null;
    const it = S.opts.centerline ? N.doc.item(S.doc, S.opts.centerline) : null;
    const set = (v) => { error = S.setLoftCenter(v); if (error) render(); };
    return h('div', { class: 'nui-points', data: { nurbsLoftCenter: '' } },
      h('div', { class: 'nui-field' }, h('label', { text: t('nurbs.ui.loft.center') }), ' ', h('span', { data: { nurbsCenterName: '' }, text: it ? it.name || it.id : t('nurbs.ui.loft.center_none') })),
      S.opts.armCenter ? h('p', { class: 'nui-need', data: { nurbsCenterArmed: '' }, text: t('nurbs.ui.loft.center_armed') }) : null,
      h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsCenterPick: '' }, 'aria-pressed': S.opts.armCenter ? 'true' : 'false', onclick: () => set('pick') }, t('nurbs.ui.loft.center_pick')),
      it ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsCenterClear: '' }, onclick: () => set('') }, t('nurbs.ui.loft.center_clear')) : null);
  }

  function commandCard() {
    if (!S.cmd) return null;
    const cmd = N.tools.COMMANDS[S.cmd], n = S.need();
    const fields = S.fields().map((f) => {
      const id = 'nui-opt-' + f.name;
      let input;
      const set = (text) => { putBack(); taken(S.setOption(f.name, text)); };
      if (f.kind === 'endpick' || f.kind === 'endmatch') {   // MW.755: an end of another curve, and how closely to follow it
        const self = S.opts.curve;
        const list = f.kind === 'endmatch' ? ['G0', 'G1', 'G2'].map((o) => [o, t('nurbs.ui.onsurf.match.' + o)])
          : [['', t('nurbs.ui.onsurf.free')], ...S.doc.items.filter((i) => i.kind === 'curve' && i.id !== self).flatMap((i) => ['start', 'end'].map((e) => [i.id + '.' + e, (i.name || i.id) + ' · ' + t('nurbs.ui.sub.' + e)]))];
        input = h('select', { id, class: 'select-cc', data: { nurbsOpt: f.name }, onchange: (e) => set(e.target.value) }, ...list.map(([v, text]) => h('option', { value: v, selected: v === f.value, text })));
      } else if (f.kind === 'height') input = heightField(id, f, set);
      else if (f.kind === 'continuity' || f.kind === 'along' || f.kind === 'extent' || f.kind === 'frame' || f.kind === 'dir' || f.kind === 'match' || f.kind === 'method' || f.kind === 'sizeby' || f.kind === 'endkind' || f.kind === 'section' || f.kind === 'size' || f.kind === 'fbtrim' || f.kind === 'trimkeep' || f.kind === 'law' || f.kind === 'netsrc' || f.kind === 'netpts' || f.kind === 'extkind' || f.kind === 'extvary' || f.kind === 'extto' || f.kind === 'extagainst') {
        const iso = S.cmd === 'surface.isocurve';
        const opts = f.kind === 'continuity' ? S.continuityChoices(f.name) : f.kind === 'frame' ? ['rmf', 'fixed'] : f.kind === 'match' ? ['param', 'length'] : f.kind === 'method' ? ['count', 'tolerance'] : f.kind === 'sizeby' ? ['points', 'spans'] : f.kind === 'section' ? ['circular', 'conic', 'curvature', 'tangent'] : f.kind === 'size' ? ['radius', 'points', 'width'] : f.kind === 'law' ? ['smooth', 'linear'] : f.kind === 'fbtrim' ? ['both', 'a', 'b', 'none'] : f.kind === 'trimkeep' ? ['inside', 'outside'] : f.kind === 'netsrc' ? ['curves', 'table', 'flat'] : f.kind === 'netpts' ? ['control', 'surface'] : f.kind === 'extkind' ? ['natural', 'straight'] : f.kind === 'extvary' ? ['linear', 'smooth'] : f.kind === 'extto' ? ['length', 'target'] : f.kind === 'extagainst' ? ['pick', 'x', 'y', 'z'] : f.kind === 'endkind' ? ['free', 'normal', 'direction', 'tangent', 'curvature', 'G3'] : f.kind === 'along' ? ['x', 'y', 'z', '-x', '-y', '-z', 'view', 'typed'] : f.kind === 'extent' ? ['edge', 'whole', 'beyond'] : iso ? ['u', 'v', 'both'] : ['u', 'v'];
        const patchEdge = /^continuity[1-8]$/.test(f.name);   // MW.348: Patch: Position / Tangent / Curvature, the edge's curve highlighted while the box has focus
        input = h('select', { id, class: 'select-cc', data: { nurbsOpt: f.name }, onchange: (e) => set(e.target.value), onfocus: patchEdge ? () => S.setFocus(f.name) : undefined, onblur: patchEdge ? () => S.setFocus(null) : undefined },
          ...opts.map((o) => h('option', { value: o, selected: o === f.value, disabled: f.kind === 'section' && o === 'circular' && S.opts.distance2 > 0, title: f.kind === 'section' && o === 'circular' && S.opts.distance2 > 0 ? t('nurbs.ui.err.section_two') : undefined, text: f.kind === 'continuity' ? (o === 'same' ? t('nurbs.ui.opt.continuity.same') : patchEdge ? t('nurbs.ui.opt.continuity.' + o) : o) : t(iso ? 'nurbs.ui.iso.dir.' + o : 'nurbs.ui.opt.' + f.kind + '.' + o) })));
      } else if (f.kind === 'bool') input = h('input', { id, type: 'checkbox', checked: !!f.value, data: { nurbsOpt: f.name }, onchange: (e) => set(e.target.checked ? 'true' : 'false') });
      else input = h('input', { id, class: 'nui-input', type: 'text', inputmode: f.kind === 'vec3' || f.kind === 'pair' || f.kind === 'text' ? 'text' : 'decimal', value: Array.isArray(f.value) ? f.value.join(', ') : String(f.value), data: { nurbsOpt: f.name }, 'data-comma': f.name === 't0' || f.name === 't1', 'data-comma-rows': f.kind === 'vec3' || f.kind === 'pair' || f.name === 'names', oninput: S.cmd === 'curve.formula' ? (e) => { S.opts[f.name] = f.kind === 'text' ? e.target.value : S.opts[f.name]; previewSoon(f.kind === 'text' ? null : f.name, e.target.value); } : undefined, onchange: (e) => set(e.target.value), onfocus: f.name === 'radius' || f.name === 'distance2' ? () => S.setFocus(f.name) : undefined, onblur: f.name === 'radius' || f.name === 'distance2' ? () => S.setFocus(null) : undefined });
      const sweepRail = f.kind === 'continuity' && (S.cmd === 'surface.sweep1' || S.cmd === 'surface.sweep2') ? (S.cmd === 'surface.sweep1' ? 'nurbs.ui.opt.sweep_rail' : 'nurbs.ui.opt.sweep_' + f.name) : null;   // MW.1379
      return h('div', { class: 'nui-field' }, h('label', { for: id, text: f.edge ? t('nurbs.ui.fill.edge', { n: f.edge }) : t(sweepRail || (S.cmd === 'surface.rebuild' && (f.name === 'by' || f.name === 'method' || ((f.name === 'nu' || f.name === 'nv') && S.opts.by === 'spans')) ? 'nurbs.ui.opt.rs_' + f.name + (f.name === 'nu' || f.name === 'nv' ? '_spans' : '') : (S.cmd === 'surface.fillet_between' ? 'nurbs.ui.fb.opt.' : S.cmd === 'surface.trimSurface' ? 'nurbs.ui.trim_surf.opt.' : S.cmd === 'surface.trimSolid' ? 'nurbs.ui.trim_solid.opt.' : S.cmd === 'surface.isocurve' ? 'nurbs.ui.iso.opt.' : S.cmd === 'surface.fromNet' ? 'nurbs.ui.from_net.opt.' : 'nurbs.ui.opt.') + f.name.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()))) }), input);
    });
    // MW.413: Fillet › Radius at points: a row for each place along the edge (percent, radius) with add and remove; they are drawn on the edge
    const pointList = S.opts.size === 'points' && Array.isArray(S.opts.points) ? h('div', { class: 'nui-pointrows', data: { nurbsPointRows: '' } },
      h('p', { class: 'nui-need', text: t('nurbs.ui.fp.hint') }),
      ...S.opts.points.map((q, i) => h('div', { class: 'nui-field', data: { nurbsPointRow: String(i) } },
        h('label', { for: 'nui-fp-t' + i, text: Number.isInteger(q.joint) ? t('nurbs.ui.chain.joint_at', { n: q.joint }) : t('nurbs.ui.fp.at') }),
        h('input', { id: 'nui-fp-t' + i, class: 'nui-input', type: 'text', inputmode: 'decimal', value: String(Math.round(q.t * 1e6) / 1e4), data: { nurbsPointAt: String(i) }, onchange: (e) => taken(S.setPoint(i, 'percent', e.target.value)) }),
        h('label', { for: 'nui-fp-r' + i, text: t('nurbs.ui.fp.radius') }),
        h('input', { id: 'nui-fp-r' + i, class: 'nui-input', type: 'text', inputmode: 'decimal', value: String(q.radius), data: { nurbsPointRadius: String(i) }, onchange: (e) => taken(S.setPoint(i, 'radius', e.target.value)) }),
        h('button', { type: 'button', class: 'nui-icon', 'aria-label': t('nurbs.ui.fp.remove'), title: t('nurbs.ui.fp.remove'), data: { nurbsPointRemove: String(i) }, onclick: () => S.removePoint(i) }, h('i', { class: 'bi bi-x', 'aria-hidden': 'true' })))),
      h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPointAdd: '' }, onclick: () => { error = S.addPoint(); if (error) render(); } }, t('nurbs.ui.fp.add'))) : null;
    // MW.1137: a run of edges that flow into each other: the tick One setting along the chain, and a radius at each joint
    const runSt = S.cmd === 'solid.fillet_edges' ? S.runState() : { run: false };
    const chainBox = runSt.run ? h('div', { class: 'nui-chain', data: { nurbsChain: '' } },
      h('label', { class: 'nui-check' }, h('input', { type: 'checkbox', checked: S.chainTick(), data: { nurbsChainTick: '' }, onchange: (e) => S.setChain(e.target.checked) }), ' ', t('nurbs.ui.chain.tick')),
      h('p', { class: 'nui-need', text: t(S.chainTick() ? 'nurbs.ui.chain.on' : 'nurbs.ui.chain.off', { n: runSt.edges, length: fmt(runSt.length, 2), deg: N.blend.CHAIN_DEGREES }) }),
      S.chainTick() ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsJointRows: '' }, title: t('nurbs.ui.chain.joints.tip'), onclick: () => { error = S.jointRows(); render(); } }, t('nurbs.ui.chain.joints')) : null) : null;
    const corners = cornerBox();
    // MW.545: Swap sides (a round with two distances): the radius box and the second distance trade numbers; the picked faces keep their order
    const swapBtn = 'distance2' in S.opts ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsSwapSides: '' }, disabled: !(S.opts.distance2 > 0), title: t('nurbs.ui.swap_sides.tip'),
      onclick: () => { error = S.swapSides(); if (error) render(); } }, h('i', { class: 'bi bi-arrow-left-right', 'aria-hidden': 'true' }), ' ', t('nurbs.ui.swap_sides')) : null;
    const onSurf = S.cmd === 'curve.onSurface';   // MW.755: its points are clicked on the surface, never typed in space
    const wantsPoints = !onSurf && cmd.needs.some((x) => x.kind === 'points');
    const pts = wantsPoints ? h('div', { class: 'nui-points' },
      h('label', { for: 'nui-pts', text: t('nurbs.ui.points.label') }),
      h('textarea', { id: 'nui-pts', class: 'nui-input', rows: 3, data: { nurbsPoints: '' }, 'data-comma-rows': true, value: (S.points || []).map((p) => p.join(', ')).join('\n'), placeholder: '0, 0, 0\n50, 0, 10\n100, 0, 0',
        onchange: (e) => {
          const rows = e.target.value.split(/\n|;/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[\s,]+/).map(Number));
          if (e.commaUnclear || rows.some((r) => r.length < 2 || r.length > 3 || r.some((v) => !Number.isFinite(v)))) { error = { key: 'nurbs.ui.err.points' }; render(); return; }
          S.setPoints(rows.map((r) => (r.length === 2 ? [r[0], r[1], 0] : r)));
        } }),
      refSelect(),
      host.pickPoints ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPickPoints: '' }, disabled: busy,
        onclick: async () => { busy = true; render(); try { const p = await host.pickPoints(); if (p && p.length) S.setPoints(p); } finally { busy = false; render(); } } }, t('nurbs.ui.points.pick')) : null) : null;
    // MW.739: the host's sketch curves, to add to Join from a list as well as by a click
    const sketchSel = () => {
      const list = S.cmd === 'curve.join' && host.edges && host.edges.sketchCurves ? host.edges.sketchCurves() : [];
      return list.length ? h('select', { class: 'select-cc', data: { nurbsSketchCurve: '' }, 'aria-label': t('nurbs.ui.join.sketch_add'), onchange: (e) => { const i = e.target.value; if (i !== '') host.edges.addSketchCurve(list[Number(i)].key); } },
        h('option', { value: '', text: t('nurbs.ui.join.sketch_add') }), ...list.map((c, i) => h('option', { value: String(i), text: c.label }))) : null;
    };
    // a textarea takes its text from the property, not the attribute: points picked or added from the list show in the box
    const area = pts && pts.querySelector('textarea');
    if (area) area.value = (S.points || []).map((p) => p.join(', ')).join('\n');
    // MW.1367: Surface from a net: the table, chosen as a file or typed; what is in the box is what gets built
    const netBoxes = S.cmd === 'surface.fromNet' && S.opts.source === 'table' ? h('div', { class: 'nui-points', data: { nurbsNetTable: '' } },
      h('label', { for: 'nui-net-text', text: t('nurbs.ui.from_net.table') }),
      h('textarea', { id: 'nui-net-text', class: 'nui-input', rows: 6, data: { nurbsNetText: '' }, placeholder: 'row,column,weight,x,y,z\n0,0,1,0,0,0\n0,1,1,0,30,0', oninput: (e) => { S.netText = e.target.value; } }),
      host.open ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsNetOpen: '' }, onclick: async () => {
        const f = await host.open(['.csv', '.tsv', '.txt']);
        if (!f || S.cmd !== 'surface.fromNet') return;
        if (f.text.length > 2e7) { error = { key: 'nurbs.err.too_big' }; render(); return; }
        S.netText = f.text; error = null; render(); say(t('nurbs.ui.from_net.loaded', { file: f.name }));
      } }, t('nurbs.ui.from_net.choose')) : null) : null;
    if (netBoxes) netBoxes.querySelector('textarea').value = S.netText || '';
    const picks = S.picks.length ? h('ol', { class: 'nui-picks', data: { nurbsPicks: '' } }, ...S.picks.map((p) => h('li', { text: (p.name || N.doc.item(S.doc, p.id)?.name || p.id) + (p.sub ? ' · ' + t('nurbs.ui.sub.' + p.sub) : '') }))) : null;
    // MW.259: Curve from edges also lists what is picked on the host's bodies
    const isEdges = S.cmd === 'curve.edges';
    const bodyPicks = (isEdges || S.cmd === 'curve.join') && host.edges ? host.edges.picks() : [];
    const edgeList = bodyPicks.length ? h('ol', { class: 'nui-picks', data: { nurbsEdgePicks: '' } }, ...bodyPicks.map((label, i) => h('li', {}, label + ' ',
      h('button', { type: 'button', class: 'nui-icon', 'aria-label': t('nurbs.ui.edges.drop'), title: t('nurbs.ui.edges.drop'), data: { nurbsEdgeDrop: String(i) }, onclick: () => host.edges.remove(i) }, h('i', { class: 'bi bi-x', 'aria-hidden': 'true' }))))) : null;
    const nothing = isEdges && !S.picks.length && !bodyPicks.length;
    const needLine = isEdges ? t(host.edges ? 'nurbs.ui.edges.need_body' : 'nurbs.ui.edges.need', { have: S.picks.length + bodyPicks.length })
      : onSurf ? t(n ? 'nurbs.ui.need.on_surface' : 'nurbs.ui.onsurf.ready', { have: (S.points || []).length })
      : S.cmd === 'surface.fillet_between' ? t('nurbs.ui.fb.' + (!n ? 'ready' : n.have === 0 ? 'first' : 'second'))   // MW.1671
      : S.cmd === 'surface.trimSurface' && n ? t('nurbs.ui.trim_surf.' + (n.have === 0 ? 'first' : S.opts.both ? 'second' : 'cutter'))   // the click also says which side stays
      : S.cmd === 'surface.trimSolid' && n ? t('nurbs.ui.trim_solid.' + (n.have === 0 ? 'first' : 'second'))   // MW.1736
      : n ? needText(n) : S.cmd === 'surface.coons' && S.picks.length === 3 ? t('nurbs.ui.patch.three_ready') : S.cmd === 'surface.fromNet' ? t(S.opts.source === 'curves' ? 'nurbs.ui.from_net.more' : S.opts.source === 'table' ? 'nurbs.ui.from_net.table_hint' : 'nurbs.ui.from_net.flat_hint', { have: S.picks.length })
      : S.cmd === 'surface.fill_hole' ? t('nurbs.ui.fill.count', { n: S.picks.length })
      : S.cmd === 'surface.loft' ? t('nurbs.ui.loft.more', { have: S.picks.filter((q) => !q.sub).length })   // MW.1633
      : S.cmd === 'solid.thicken' ? t('nurbs.ui.thicken.more', { have: S.picks.length })   // MW.1643
      : S.cmd === 'sheet.stitch' ? t('nurbs.ui.stitch.more', { have: S.picks.length })   // MW.1723
      : S.cmd === 'sheet.unstitch' ? t('nurbs.ui.unstitch.more', { n: S.picks.length / 2 })   // MW.1724
      : S.extra() ? t('nurbs.ui.need.more_' + S.extra(), { have: S.picks.length + (S.cmd === 'curve.join' ? bodyPicks.length : 0) }) : t('nurbs.ui.ready');
    return h('div', { class: 'nui-card', data: { nurbsCmd: S.cmd } },
      h('h3', { class: 'nui-h', text: t(cmd.label) }),
      h('p', { class: 'nui-need', data: { nurbsNeed: nothing ? 'edges' : n ? n.kind : 'ready' }, text: needLine }),
      S.cmd === 'sheet.stitch' ? h('p', { class: 'nui-note', data: { nurbsStitchHint: '' }, text: t('nurbs.ui.stitch.hint') }) : null,   // MW.1723
      S.cmd === 'sheet.stitch' && openedToStitch() ? h('p', { class: 'nui-note', data: { nurbsStitchReopen: '' }, text: t('nurbs.ui.stitch.reopen', { n: openedToStitch() }) }) : null,   // MW.1724
      S.cmd === 'sheet.unstitch' ? h('p', { class: 'nui-note', data: { nurbsUnstitchHint: '' }, text: t('nurbs.ui.unstitch.hint') }) : null,   // MW.1724
      S.cmd === 'curve.formula' ? h('p', { class: 'nui-note', text: t('nurbs.ui.formula.hint') }) : null,
      S.cmd === 'surface.extend' && S.opts.to === 'length' && S.opts.kind === 'natural' ? h('p', { class: 'nui-note', data: { nurbsExtendHint: '' }, text: t('nurbs.ui.extend.hint_length') }) : null,   // MW.1624
      S.cmd === 'surface.extend' && S.opts.to === 'target' && host.targets ? host.targets.row(h) : null,
      S.cmd === 'surface.points' ? h('p', { class: 'nui-note', text: t('nurbs.ui.scatter.hint') }) : null,
      S.cmd === 'curve.join' && host.edges ? h('p', { class: 'nui-note', text: t('nurbs.ui.join.hint') }) : null,
      onSurf ? h('p', { class: 'nui-note', text: t('nurbs.ui.onsurf.hint') }) : null,
      S.cmd === 'curve.offsetSurface' ? h('p', { class: 'nui-note', text: t('nurbs.ui.onsurf.offset_hint') }) : null,
      onSurf && (S.points || []).length ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsOnDrop: '' }, onclick: () => host.onSurface.drop() }, t('nurbs.ui.onsurf.drop')) : null,
      picks, loftCenterBox(), loftPointBox(), edgeList, sketchSel(), pts, fields.length ? h('div', { class: 'nui-fields' }, ...fields) : null, netBoxes, chainBox, corners, swapBtn, pointList,
      S.cmd === 'curve.formula' ? h('p', { class: 'nui-note', data: { nurbsPreview: 'ok' }, text: previewLine().text }) : null,
      fillPreview(),
      h('div', { class: 'nui-row' },
        h('button', { type: 'button', class: 'btn-plot btn-sm-cc', data: { nurbsRun: '' }, disabled: !!n || busy || nothing, onclick: (e) => runKeep(e.shiftKey) }, t('nurbs.ui.run')),
        S.picks.length ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', onclick: () => S.unpick() }, t('nurbs.ui.back')) : null,
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsCancel: '' }, onclick: () => { error = null; S.cancel(); } }, t('nurbs.ui.cancel'))));
  }

  /** 0.14 MW.285: the last unrolled piece: save it (DXF, SVG, tiled PDF at 1:1) or carry curves drawn on it back. */
  function unrollCard() {
    if (!lastUnroll) return null;
    const u = lastUnroll, g = u.geometry, base = host.base() + '-flat';
    const save = (kind) => {
      try {
        if (kind === 'pdf') {
          const r = N.unrollOut.toPdfTiled(g, { unit: u.unit, paper });
          host.save(base + '.pdf', r.text, 'application/pdf');
          say(t('nurbs.ui.unroll.pages', { file: base + '.pdf', n: r.pages, paper: r.paper }));
        } else {
          host.save(base + '.' + kind, kind === 'dxf' ? N.unrollOut.toDxf(g, { unit: u.unit }) : N.unrollOut.toSvg(g, { unit: u.unit }), kind === 'dxf' ? 'image/vnd.dxf' : 'image/svg+xml');
          say(t('nurbs.ui.unroll.saved', { file: base + '.' + kind, w: fmt(u.width, 2), h: fmt(u.height, 2), unit: u.unit }));
        }
      } catch (e) { error = { key: 'nurbs.ui.err.failed', vars: { error: String(e?.message || e) } }; render(); }
    };
    return h('div', { class: 'nui-card', data: { nurbsUnroll: '' } },
      h('h3', { class: 'nui-h', text: t('nurbs.ui.unroll.save') }),
      h('p', { class: 'nui-note', data: { nurbsUnrollNumbers: '' }, text: t('nurbs.ui.unroll.done', { w: fmt(u.width, 2) + ' ' + u.unit, h: fmt(u.height, 2) + ' ' + u.unit, flat: fmt(u.areaFlat, 1), surf: fmt(u.areaSurface, 1), stretch: fmt(u.stretch * 100, 2) }) }),
      h('div', { class: 'nui-row' },
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsUnrollSave: 'dxf' }, onclick: () => save('dxf') }, t('nurbs.ui.unroll.dxf')),
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsUnrollSave: 'svg' }, onclick: () => save('svg') }, t('nurbs.ui.unroll.svg')),
        h('select', { class: 'select-cc', data: { nurbsUnrollPaper: '' }, 'aria-label': t('nurbs.ui.unroll.pdf'), onchange: (e) => { paper = e.target.value; } },
          ...Object.keys(N.unrollOut.PAPERS).map((p) => h('option', { value: p, selected: p === paper, text: p }))),
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsUnrollSave: 'pdf' }, onclick: () => save('pdf') }, t('nurbs.ui.unroll.pdf'))),
      h('div', { class: 'nui-row' },
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsUnrollWrap: '' }, title: t('nurbs.ui.unroll.wrap_hint'), onclick: () => { error = null; S.start('surface.wrapBack'); } }, t('nurbs.ui.unroll.wrap'))));
  }

  // MW.772: Move points: pick on the net (the view), then drag an arrow or type a distance
  const move = { dir: 'n', dist: '10' };
  const upTo = (x) => fmt(Math.ceil(x * 1e6) / 1e6, 6);   // the furthest the surface moved: rounded up, never under
  const poleLine = (r) => t('nurbs.ui.poles.done', { n: r.moved, d: fmt(r.distance, 6), dir: r.dir.toUpperCase(), max: upTo(r.max) });
  const typedDistance = (text) => (String(text).trim() ? readNumber(text, 'nurbs.err.pole_value') : { error: { key: 'nurbs.err.pole_value' } });
  function runMove() {
    const d = typedDistance(move.dist);
    if (d.error) { error = d.error; render(); return; }
    const r = S.movePoles(move.dir, d.v, t('nurbs.cmd.move_poles'));
    if (!r.ok) { error = r.error; render(); return; }
    error = null; say(poleLine(r.report));
  }
  /** MW.1694: "40 control points: rows 2 to 5, columns 0 to 9" when the pick is a full block, else the count. */
  function poleSummary(list) {
    const rows = [...new Set(list.map((q) => q[0]))].sort((a, b) => a - b), cols = [...new Set(list.map((q) => q[1]))].sort((a, b) => a - b);
    const run = (a) => a[a.length - 1] - a[0] === a.length - 1;
    return rows.length * cols.length === list.length && run(rows) && run(cols)
      ? t('nurbs.ui.poles.block', { n: list.length, r0: rows[0], r1: rows[rows.length - 1], c0: cols[0], c1: cols[cols.length - 1] })
      : t('nurbs.ui.poles.count', { n: list.length });
  }
  function poleSection(it) {
    S.poleTarget = it.id;   // MW.1694: the surface a box drag picks from when no point is picked yet
    if (!host.poles) return null;
    const p = S.poles && S.poles.id === it.id ? S.poles : null;
    const head = h('h4', { class: 'nui-h', text: t('nurbs.ui.poles.title') });
    if (!netOn(it.id) && !host.view.cvs) return h('div', { data: { nurbsPoles: 'off' } }, head, h('p', { class: 'nui-note', text: t('nurbs.ui.poles.show') }));
    return h('div', { class: 'nui-points', data: { nurbsPoles: String(p ? p.list.length : 0) } }, head,
      h('p', { class: 'nui-note', text: t(p ? 'nurbs.ui.poles.picked' : 'nurbs.ui.poles.hint_box', { n: p ? p.list.length : 0 }) }),
      p && p.list.length > 12 ? h('p', { class: 'nui-note', data: { nurbsPoleSummary: '' }, text: poleSummary(p.list) }) : null,   // MW.1694
      p ? h('table', { class: 'nui-edges', data: { nurbsPoleTable: '' } },
        h('thead', {}, h('tr', {}, ...[t('nurbs.ui.poles.row'), t('nurbs.ui.poles.col'), 'x', 'y', 'z', t('nurbs.ui.poles.weight')].map((x) => h('th', { scope: 'col', text: x })))),
        h('tbody', {}, ...p.list.slice(0, 12).map(([i, j]) => h('tr', { data: { nurbsPole: i + ',' + j } },
          ...[i, j, ...it.surface.cvs[i][j].map((x) => fmt(x, 6)), fmt(it.surface.w ? it.surface.w[i][j] : 1, 6)].map((x) => h('td', { class: 'tabular', text: String(x) })))))) : null,
      p && p.list.length > 12 ? h('p', { class: 'nui-note', data: { nurbsPoleMore: '' }, text: t('nurbs.ui.poles.more', { n: p.list.length - 12 }) }) : null,
      p ? h('div', { class: 'nui-fields' },
        h('label', { for: 'nui-move-dir', text: t('nurbs.ui.poles.dir') }),
        h('select', { id: 'nui-move-dir', class: 'select-cc', data: { nurbsMoveDir: '' }, onchange: (e) => { move.dir = e.target.value; } },
          ...N.tools.POLE_DIRS.map((d) => h('option', { value: d, selected: d === move.dir, text: d.toUpperCase() }))),
        h('label', { for: 'nui-move-dist', text: t('nurbs.ui.poles.dist') }),
        h('input', { id: 'nui-move-dist', class: 'nui-input', type: 'text', inputmode: 'decimal', value: move.dist, data: { nurbsMoveDist: '' }, oninput: (e) => { move.dist = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); move.dist = e.target.value; runMove(); } } })) : null,
      p ? h('div', { class: 'nui-row' },
        h('button', { type: 'button', class: 'btn-plot btn-sm-cc', data: { nurbsMove: '' }, onclick: runMove }, t('nurbs.ui.poles.move')),
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsMoveClear: '' }, onclick: () => S.clearPoles() }, t('nurbs.ui.poles.clear')),
        ...['row', 'col', 'grow', 'all'].map((k) => h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPoleWiden: k }, title: t('nurbs.ui.poles.widen_' + k + '_tip'),   // MW.1694
          disabled: S.poleWiden(k).length === p.list.length, onclick: () => S.widenPoles(k) }, t('nurbs.ui.poles.widen_' + k)))) : null);
  }

  // MW.1749: the control point moves kept on the shown surface: change a distance, delete a move, or bake them all in. A host may give
  // the distance box (host.keptBox, e.g. one that takes a formula).
  function keptChange(r, label, done = '') {
    if (r.error) { error = r.error; render(); return; }
    error = null; note = '';   // the line of an earlier move tells of a shape that is no longer there
    S.push(r.doc, label);
    if (r.stale || done) say(r.stale ? t('nurbs.ui.kept.stale') : done); else render();
  }
  function keptSection(it) {
    const list = it.moves?.list;
    if (!list) return null;
    const set = (m, k) => (d) => keptChange(N.moves.setDistance(S.doc, it.id, m.id, d, N.tools.movedNet), t('nurbs.ui.kept.undo_change'), t('nurbs.ui.kept.changed', { n: k + 1, d: fmt(d, 6) }));
    const row = (m, k) => {
      const words = t('nurbs.ui.kept.move', { n: k + 1, p: m.poles.length, dir: m.dir.toUpperCase() });
      const given = host.keptBox?.(m, set(m, k), words);
      const box = given ? given.box : h('input', { id: 'nui-kept-' + m.id, class: 'nui-input', type: 'text', inputmode: 'decimal', value: fmt(m.distance, 6),
        onchange: (e) => { const d = typedDistance(e.target.value); if (d.error) { error = d.error; render(); return; } set(m, k)(d.v); } });
      box.dataset.nurbsKeptDistance = m.id;
      return [h('label', { for: box.id, text: given ? given.label : words }),
        h('div', { class: 'nui-row', data: { nurbsKeptMove: m.id } }, box,
          h('button', { type: 'button', class: 'btn-line btn-sm-cc', 'aria-label': t('nurbs.ui.kept.delete_n', { n: k + 1 }), data: { nurbsKeptDelete: m.id }, onclick: () => keptChange(N.moves.remove(S.doc, it.id, m.id, N.tools.movedNet), t('nurbs.ui.kept.undo_delete')) }, t('nurbs.ui.kept.delete')))];
    };
    return h('div', { class: 'nui-kept', data: { nurbsKept: String(list.length) } },
      h('h4', { class: 'nui-h', text: t('nurbs.ui.kept.title') }),
      h('p', { class: 'nui-note', text: t('nurbs.ui.kept.hint') }),
      h('div', { class: 'nui-fields' }, ...list.flatMap(row)),
      h('div', { class: 'nui-row' }, h('button', { type: 'button', class: 'btn-line btn-sm-cc', title: t('nurbs.ui.kept.bake_hint'), data: { nurbsKeptBake: '' }, onclick: () => keptChange({ doc: N.moves.bake(S.doc, it.id) }, t('nurbs.ui.kept.undo_bake')) }, t('nurbs.ui.kept.bake'))));
  }

  // 0.14 MW.349: Control net. The ticks and the Show all box live in the view (host.view.net), the numbers and the check here.
  const net = host.netState || { sel: null, tol: 0.001, check: null };   // MW.1749: a host that keeps it keeps the chosen surface
  const netView = (patch) => host.setView({ ...host.view, net: { on: [], all: false, ...(host.view.net || {}), tol: net.tol, ...patch } });
  const netOn = (id) => !!(host.view.net && (host.view.net.all || (host.view.net.on || []).includes(id)));
  const netCsv = (sf) => N.analysis.netTable(sf);   // MW.1367: the writer sits with its reader
  function netLine(label, ref) {
    return h('li', { class: 'nui-net-line', data: { nurbsNetLine: ref.kind } }, h('button', { type: 'button', class: 'btn-line btn-sm-cc', onclick: () => { netView({ focus: ref }); host.zoomTo?.(netBox(ref)); } }, label));
  }
  function netBox(ref) {   // the points a fault is made of, for a host that can zoom to them (mm)
    const it = N.doc.item(S.doc, ref.id); if (!it) return null;
    const c = it.surface.cvs;
    if (ref.kind === 'doubled') return [c[ref.a.i][ref.a.j], c[ref.b.i][ref.b.j]];
    if (ref.kind === 'crease') return ref.dir === 'u' ? c[ref.index] : c.map((r) => r[ref.index]);
    return N.curve.tessellate(N.surface.isoCurve(it.surface, ref.dir === 'u' ? 'u' : 'v', ref.knot), { tol: 0.5 }).points;
  }
  function netCard() {
    const list = S.doc.items.filter((i) => i.kind === 'surface');
    if (!list.length) return null;
    if (S.poles && S.poles.id !== net.picked) net.sel = S.poles.id;   // MW.772: the card follows a point picked in the view
    net.picked = S.poles ? S.poles.id : null;
    if (!net.sel || !list.some((i) => i.id === net.sel)) net.sel = list[0].id;
    const it = N.doc.item(S.doc, net.sel), c = N.analysis.controlNet(it.surface);
    const chk = net.check && net.check.id === it.id && net.check.geom === it.surface ? net.check.r : null;
    const nm = (id) => N.doc.item(S.doc, id)?.name || id;
    const dirName = (d) => t('nurbs.ui.net.dir_' + d);
    const lists = chk ? [
      h('p', { class: 'nui-note', data: { nurbsNetSummary: '' }, text: t('nurbs.ui.net.summary', { d: chk.doubled.length, c: chk.creases.length, k: chk.spareKnots.length, tol: chk.tol }) }),
      chk.poles.length ? h('p', { class: 'nui-note', text: t('nurbs.ui.net.poles', { n: chk.poles.length }) }) : null,
      chk.doubled.length ? h('div', {}, h('h4', { class: 'nui-h', text: t('nurbs.ui.net.doubled') }), h('ul', { class: 'nui-list', data: { nurbsNetDoubled: '' } }, ...chk.doubled.map((d) => netLine(t('nurbs.ui.net.doubled_line', { a: d.a.i + ',' + d.a.j, b: d.b.i + ',' + d.b.j, mm: fmt(d.dist, 6) }), { id: it.id, kind: 'doubled', a: d.a, b: d.b })))) : null,
      chk.creases.length ? h('div', {}, h('h4', { class: 'nui-h', text: t('nurbs.ui.net.creases') }), h('ul', { class: 'nui-list', data: { nurbsNetCreases: '' } }, ...chk.creases.map((k) => netLine(t('nurbs.ui.net.crease_line', { dir: dirName(k.dir), n: k.index, deg: fmt(k.angle, 1) }), { id: it.id, kind: 'crease', dir: k.dir, index: k.index })))) : null,
      chk.spareKnots.length ? h('div', {}, h('h4', { class: 'nui-h', text: t('nurbs.ui.net.spare') }), h('ul', { class: 'nui-list', data: { nurbsNetSpare: '' } }, ...chk.spareKnots.map((k) => netLine(t('nurbs.ui.net.spare_line', { dir: dirName(k.dir), at: fmt(k.knot, 5), mm: fmt(k.error, 7) }), { id: it.id, kind: 'knot', dir: k.dir, knot: k.knot })))) : null,
    ] : [];
    return h('div', { class: 'nui-card', data: { nurbsNet: '' } },
      h('h3', { class: 'nui-h', text: t('nurbs.ui.net.title') }),
      h('div', { class: 'nui-row' },
        h('label', { class: 'nui-inline' }, h('input', { type: 'checkbox', checked: netOn(it.id), disabled: !!(host.view.net && host.view.net.all), data: { nurbsNetTick: it.id },
          onchange: (e) => { const on = new Set((host.view.net && host.view.net.on) || []); if (e.target.checked) on.add(it.id); else on.delete(it.id); netView({ on: [...on] }); } }), ' ', t('nurbs.ui.net.show')),
        h('label', { class: 'nui-inline' }, h('input', { type: 'checkbox', checked: !!(host.view.net && host.view.net.all), data: { nurbsNetAll: '' }, onchange: (e) => netView({ all: e.target.checked }) }), ' ', t('nurbs.ui.net.all')),
        list.length > 1 ? h('select', { class: 'select-cc', data: { nurbsNetSel: '' }, 'aria-label': t('nurbs.ui.net.surface'), onchange: (e) => { net.sel = e.target.value; render(); } }, ...list.map((s) => h('option', { value: s.id, selected: s.id === net.sel, text: s.name || s.id }))) : null),
      h('p', { class: 'nui-meta', data: { nurbsNetNumbers: '' }, text: t('nurbs.ui.net.numbers', { name: nm(it.id), du: c.degreeU, dv: c.degreeV, nu: c.countU, nv: c.countV, n: c.points.length }) + (c.rational ? ' · ' + t('nurbs.panel.rational') : '') }),
      h('p', { class: 'nui-meta', data: { nurbsNetKnots: '' }, text: t('nurbs.ui.net.knots', { ku: c.knotsU.map((x) => fmt(x, 4)).join(' '), kv: c.knotsV.map((x) => fmt(x, 4)).join(' ') }) }),
      it.trim ? h('p', { class: 'nui-note', text: t('nurbs.ui.net.untrimmed') }) : null,
      h('div', { class: 'nui-fields' },
        h('label', { for: 'nui-net-tol', text: t('nurbs.ui.net.tol') }),
        h('input', { id: 'nui-net-tol', class: 'nui-input', type: 'text', inputmode: 'decimal', value: String(net.tol), data: { nurbsNetTol: '' },
          onchange: (e) => { const r = readNumber(e.target.value, 'nurbs.err.net_option'); if (r.v > 0 && r.v < 1e6) { net.tol = r.v; error = null; } else error = r.error || { key: 'nurbs.err.net_option' }; render(); } })),
      h('div', { class: 'nui-row' },
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsNetCheck: '' }, onclick: () => {
          try { net.check = { id: it.id, geom: it.surface, r: N.tools.run(S.doc, 'surface.net_check', { surface: it.id, tol: net.tol }).report.netCheck }; error = null; netView({}); }
          catch (e) { error = { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } }; render(); }
        } }, t('nurbs.ui.net.check')),
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsNetRemove: '' }, disabled: !!S.cmd, onclick: () => {
          try {
            if (!N.tools.run(S.doc, 'surface.net_check', { surface: it.id, tol: net.tol }).report.netCheck.spareKnots.length) { error = null; say(t('nurbs.ui.net.none_spare')); return; }
            S.start('surface.remove_spare_knots'); S.opts.tol = net.tol; S.pick({ id: it.id });
            const r = S.run(t('nurbs.ui.net.remove'));
            if (!r.ok) { error = r.error; S.cancel(); render(); return; }
            error = null; net.check = null;
            say(t('nurbs.ui.net.removed', { n: r.report.spareKnots.removed, mm: fmt(Math.max(r.report.spareKnots.maxMovement, 1e-9), 9), tol: net.tol }));
          } catch (e) { error = { key: e && e.code ? e.code : 'nurbs.ui.err.failed', vars: (e && e.vars) || { error: String(e?.message || e) } }; render(); }
        } }, t('nurbs.ui.net.remove')),
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsNetCsv: '' }, onclick: () => { host.save((host.base() || 'surface') + '-' + (it.name || it.id) + '-net.csv', netCsv(it.surface), 'text/csv'); say(t('nurbs.ui.net.saved', { n: c.points.length })); } }, t('nurbs.ui.net.csv'))),
      poleSection(it),
      keptSection(it),   // MW.1749
      ...lists);
  }

  function itemRows() {
    if (!S.doc.items.length) return h('p', { class: 'nui-note', data: { nurbsEmpty: '' }, text: t('nurbs.ui.empty') });
    const n = S.cmd ? S.need() : null;
    const arm = S.cmd === 'surface.loft' && S.opts.armCenter;
    const want = arm ? 'curve' : n && n.kind !== 'points' ? n.kind : (S.cmd && !n ? (S.extra() || (moreCurves() ? 'curve' : null) || (S.cmd === 'surface.fill_hole' ? 'ring' : null) || (S.cmd === 'curve.project' || S.cmd === 'curve.pull' ? 'any' : null)) : null);   // curve | surface | edge | end (solid: the Solids list)
    const itemRow = (it, grouped) => {
      const row = N.tools.panel({ ...S.doc, items: [it], links: [] }).items[0];
      const deg = Array.isArray(row.degree) ? row.degree.join(' × ') : row.degree, cvs = Array.isArray(row.cvs) ? row.cvs.join(' × ') : row.cvs;
      const pickBtns = [];
      if (want === 'ring' && it.kind === 'curve') pickBtns.push(h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPick: it.id }, disabled: S.picks.some((p) => p.id === it.id), onclick: () => S.pick({ id: it.id }) }, t('nurbs.ui.pick')));   // MW.1538: a loose curve
      if ((want === 'edge' || want === 'ring') && it.kind === 'surface') for (const e of N.surface.EDGES) pickBtns.push(h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPick: it.id + '.' + e }, onclick: () => S.pick({ id: it.id, sub: e }) }, t('nurbs.ui.sub.' + e)));
      else if (want === 'target') { if (it.id !== S.picks[0]?.id) pickBtns.push(h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPick: it.id }, onclick: () => S.pick({ id: it.id }) }, t('nurbs.ui.pick'))); }   // MW.1624
      else if (want === 'end' && it.kind === 'curve') for (const e of ['start', 'end']) pickBtns.push(h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPick: it.id + '.' + e }, onclick: () => S.pick({ id: it.id, sub: e }) }, t('nurbs.ui.sub.' + e)));
      else if (S.cmd === 'surface.trimSurface' && (!S.picks.length || S.opts.both)) { /* the side is wanted: click the surface in the view */ }
      else if (S.cmd === 'surface.trimSolid' && N.solid.solidOf(S.doc, it.id)) { /* MW.1736: a face of a solid is not what gets cut */ }
      else if (want && (want === it.kind || (want === 'any' && (it.kind === 'curve' || it.kind === 'surface')))) pickBtns.push(h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPick: it.id }, disabled: !arm && S.picks.some((p) => p.id === it.id) && !((S.cmd === 'solid.fillet_edges' || S.cmd === 'solid.chamfer_edges') && !(S.picks.length % 2 === 1 && S.picks.at(-1).id === it.id)) && S.cmd !== 'sheet.unstitch', onclick: () => S.pick({ id: it.id }) }, t('nurbs.ui.pick')));   // Fillet several edges: a face may be in several pairs
      const off = !it.hidden && N.doc.layerHidden(S.doc, it.layer);   // MW.1742: not shown because its layer is off
      return h('li', { class: 'nui-item' + (grouped ? ' nui-inlayer' : ''), data: { nurbsItem: it.id, kind: it.kind }, ondblclick: it.formula ? () => { error = null; S.editFormula(it.id); } : undefined, title: it.formula ? t('nurbs.ui.formula.edit') : undefined },
        h('span', { class: 'nui-name', text: it.name || it.id, title: it.id }),
        h('span', { class: 'nui-meta', text: t('nurbs.ui.kind.' + it.kind) + ' · ' + t('nurbs.panel.degree') + ' ' + deg + ' · ' + t('nurbs.panel.cvs') + ' ' + cvs + (row.rational ? ' · ' + t('nurbs.panel.rational') : '') + (it.formula ? ' · ' + t('nurbs.ui.formula.from') : '') + (it.trim ? ' · ' + t('nurbs.ui.trimmed', { holes: it.trim.holes.length }) : '') + (N.solid.shellWith(S.doc, it.id) ? ' · ' + t('nurbs.ui.sheet.face_of', { name: N.solid.shellWith(S.doc, it.id).name || N.solid.shellWith(S.doc, it.id).id }) : '') + (N.solid.solidOf(S.doc, it.id) ? ' · ' + t('nurbs.ui.solid.face_of', { name: N.solid.solidOf(S.doc, it.id).name || N.solid.solidOf(S.doc, it.id).id }) : '') + (off ? ' · ' + t('nurbs.ui.layer.off') : '') }),
        h('span', { class: 'nui-acts' }, ...pickBtns,
          it.formula ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsFormulaEdit: it.id }, onclick: () => { error = null; S.editFormula(it.id); } }, t('nurbs.ui.formula.edit')) : null,
          h('button', { type: 'button', class: 'nui-icon', title: t(it.hidden ? 'nurbs.ui.show' : 'nurbs.ui.hide'), 'aria-label': t(it.hidden ? 'nurbs.ui.show' : 'nurbs.ui.hide'), data: { nurbsHide: it.id }, onclick: () => S.setHidden(it.id, !it.hidden, t('nurbs.ui.hide')) }, h('i', { class: 'bi ' + (it.hidden ? 'bi-eye-slash' : 'bi-eye'), 'aria-hidden': 'true' })),
          h('button', { type: 'button', class: 'nui-icon', title: t('nurbs.ui.rename'), 'aria-label': t('nurbs.ui.rename'), onclick: () => { const v = window.prompt(t('nurbs.ui.rename'), it.name || ''); if (v != null) S.rename(it.id, v, t('nurbs.ui.rename')); } }, h('i', { class: 'bi bi-pencil', 'aria-hidden': 'true' })),
          h('button', { type: 'button', class: 'nui-icon', title: t('nurbs.ui.delete'), 'aria-label': t('nurbs.ui.delete'), data: { nurbsDelete: it.id }, onclick: () => S.remove(it.id, t('nurbs.ui.delete')) }, h('i', { class: 'bi bi-trash', 'aria-hidden': 'true' }))),
        crownRow(it));
    };
    return h('ul', { class: 'nui-list nui-items', data: { nurbsItems: '' } }, ...(S.doc.layers ? layerRows(itemRow) : S.doc.items.map((it) => itemRow(it, false))));
  }

  /** MW.1742: the items under their layers, a layer's sub-layers after it; a layer is listed when something is on it or under it. */
  function layerRows(itemRow) {
    const layers = S.doc.layers, on = layers.map(() => []), loose = [], under = layers.map(() => []), roots = [];
    for (const it of S.doc.items) (on[it.layer] || loose).push(it);
    layers.forEach((l, i) => (layers[l.parent] ? under[l.parent] : roots).push(i));
    // each layer before its sub-layers, walked with a stack: a file can nest its layers thousands deep
    const order = [], up = new Map();   // up: the layer each one was reached from
    for (const first of [...roots, ...layers.keys()]) {   // every layer, so that those naming each other as parents still show
      const stack = [[first, null]];
      while (stack.length) {
        const [i, from] = stack.pop();
        if (up.has(i)) continue;
        up.set(i, from); order.push(i);
        for (let k = under[i].length - 1; k >= 0; k--) stack.push([under[i][k], i]);
      }
    }
    const listed = on.map((x) => x.length > 0);
    for (const i of order.slice().reverse()) if (listed[i] && up.get(i) !== null) listed[up.get(i)] = true;
    const out = order.filter((i) => listed[i]).flatMap((i) => [layerRow(i, on[i].length), ...on[i].map((it) => itemRow(it, true))]);
    if (loose.length) out.push(h('li', { class: 'nui-item nui-layer', data: { nurbsLayer: '' } }, h('span', { class: 'nui-name', text: t('nurbs.ui.layer.none') })), ...loose.map((it) => itemRow(it, true)));
    return out;
  }
  function layerRow(i, count) {
    const l = S.doc.layers[i], name = N.doc.layerPath(S.doc, i) || t('nurbs.ui.layer.unnamed', { n: i + 1 });
    const swatch = h('span', { class: 'nui-swatch', 'aria-hidden': 'true' });
    if (l.color) swatch.style.background = l.color;
    const say = t(l.hidden ? 'nurbs.ui.layer.show' : 'nurbs.ui.layer.hide', { name });
    return h('li', { class: 'nui-item nui-layer', data: { nurbsLayer: String(i) } },
      h('span', { class: 'nui-name' }, swatch, name),
      h('span', { class: 'nui-meta', text: t('nurbs.ui.layer.count', { n: count }) + (!l.hidden && N.doc.layerHidden(S.doc, i) ? ' · ' + t('nurbs.ui.layer.off') : '') }),
      h('span', { class: 'nui-acts' },
        h('button', { type: 'button', class: 'nui-icon', title: say, 'aria-label': say, data: { nurbsLayerHide: String(i) }, onclick: () => S.setLayerHidden(i, !l.hidden, t('nurbs.ui.hide')) }, h('i', { class: 'bi ' + (l.hidden ? 'bi-eye-slash' : 'bi-eye'), 'aria-hidden': 'true' }))));
  }

  /** The solids: each a group of faces that closes. Pick one for a Boolean; Ungroup keeps the faces; Delete removes them too. */
  function solidRows() {
    const list = N.solid.solids(S.doc);
    if (!list.length) return h('p', { class: 'nui-note', data: { nurbsNoSolids: '' }, text: t('nurbs.ui.solid.none') });
    const n = S.cmd ? S.need() : null, want = n && (n.kind === 'solid' || n.kind === 'target');
    const eye = (b) => {   // MW.1742: closed when every face of the solid is hidden itself
      const faces = b.faces.map((id) => N.doc.item(S.doc, id)).filter(Boolean), shut = faces.length > 0 && faces.every((f) => f.hidden);
      return h('button', { type: 'button', class: 'nui-icon', title: t(shut ? 'nurbs.ui.show' : 'nurbs.ui.hide'), 'aria-label': t(shut ? 'nurbs.ui.show' : 'nurbs.ui.hide'), data: { nurbsSolidHide: b.id }, onclick: () => S.setSolidHidden(b.id, !shut, t('nurbs.ui.hide')) }, h('i', { class: 'bi ' + (shut ? 'bi-eye-slash' : 'bi-eye'), 'aria-hidden': 'true' }));
    };
    const layerOff = (b) => b.faces.every((id) => N.doc.layerHidden(S.doc, N.doc.item(S.doc, id)?.layer));
    return h('ul', { class: 'nui-list nui-items', data: { nurbsSolids: '' } }, ...list.map((b) => h('li', { class: 'nui-item', data: { nurbsSolid: b.id } },
      h('span', { class: 'nui-name', text: b.name || b.id, title: b.id }),
      h('span', { class: 'nui-meta', text: t('nurbs.ui.solid.faces', { n: b.faces.length }) + (layerOff(b) ? ' · ' + t('nurbs.ui.layer.off') : '') }),
      h('span', { class: 'nui-acts' },
        want ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPick: b.id }, disabled: S.picks.some((p) => p.id === b.id), onclick: () => S.pick({ id: b.id }) }, t('nurbs.ui.pick')) : null,
        host.bake ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsBake: b.id }, disabled: busy, onclick: () => host.bake.run(b.id) }, host.bake.label) : null,
        eye(b),
        h('button', { type: 'button', class: 'nui-icon', title: t('nurbs.ui.solid.ungroup'), 'aria-label': t('nurbs.ui.solid.ungroup'), data: { nurbsUngroup: b.id }, onclick: () => S.removeSolid(b.id, {}, t('nurbs.ui.solid.ungroup')) }, h('i', { class: 'bi bi-box-arrow-up', 'aria-hidden': 'true' })),
        h('button', { type: 'button', class: 'nui-icon', title: t('nurbs.ui.solid.delete'), 'aria-label': t('nurbs.ui.solid.delete'), data: { nurbsSolidDelete: b.id }, onclick: () => S.removeSolid(b.id, { faces: true }, t('nurbs.ui.solid.delete')) }, h('i', { class: 'bi bi-trash', 'aria-hidden': 'true' }))))));
  }

  /** MW.1723: the stitched sheets, one row each: shown, hidden, renamed, moved, ungrouped and deleted as one. */
  let moving = null;   // the sheet whose Move boxes are open
  /** MW.1724: the opened edges of the sheets a Stitch would sew now. */
  function openedToStitch() {
    const mine = (b) => (S.picks.length ? b.faces.some((f) => S.picks.some((p) => p.id === f)) : b.faces.some((f) => !N.doc.item(S.doc, f)?.hidden));
    return N.solid.shells(S.doc).filter(mine).reduce((n, b) => n + (b.open?.length || 0), 0);
  }
  function sheetRows() {
    const list = N.solid.shells(S.doc);
    if (!list.length) return null;
    const icon = (key, data, name, onclick) => h('button', { type: 'button', class: 'nui-icon', title: t(key), 'aria-label': t(key), data, onclick }, h('i', { class: 'bi ' + name, 'aria-hidden': 'true' }));
    return h('ul', { class: 'nui-list nui-items', data: { nurbsSheets: '' } }, ...list.map((b) => {
      const hidden = b.faces.every((f) => N.doc.item(S.doc, f)?.hidden);
      const boxes = moving === b.id ? ['x', 'y', 'z'].map((a) => h('input', { type: 'number', step: 'any', value: '0', class: 'nui-input', 'aria-label': a.toUpperCase() + ' (mm)', title: a.toUpperCase() + ' (mm)', data: { nurbsSheetMoveBy: a } })) : null;
      return h('li', { class: 'nui-item', data: { nurbsSheet: b.id, closed: String(b.closed) } },
        h('button', { type: 'button', class: 'nui-name' + (S.sel === b.id ? ' is-on' : ''), 'aria-pressed': String(S.sel === b.id), title: t('nurbs.ui.sheet.select'), data: { nurbsSheetSelect: b.id }, onclick: () => { if (!S.cmd) { S.select(b.id); render(); } else if (S.extra() === 'surface' && S.cmd !== 'sheet.unstitch') S.pick({ id: b.faces.find((f) => !S.picks.some((p) => p.id === f)) }); } }, b.name || b.id),
        h('span', { class: 'nui-meta', text: t('nurbs.ui.sheet.meta', { n: b.faces.length, state: t(b.closed ? 'nurbs.ui.sheet.closed' : 'nurbs.ui.sheet.open') }) + (b.open?.length ? ' · ' + t('nurbs.ui.sheet.opened', { n: b.open.length }) : '') }),   // MW.1724
        h('span', { class: 'nui-acts' },
          S.cmd && S.cmd !== 'sheet.unstitch' && S.extra() === 'surface' ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsPick: b.id }, disabled: b.faces.every((f) => S.picks.some((p) => p.id === f)), onclick: () => S.pick({ id: b.faces.find((f) => !S.picks.some((p) => p.id === f)) }) }, t('nurbs.ui.pick')) : null,
          b.closed ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsSheetSolid: b.id }, onclick: () => { error = null; const r = S.makeSolid(b.id, t('nurbs.ui.sheet.make_solid')); if (!r.ok) error = r.error; else say(t('nurbs.ui.solid.made', { what: t('nurbs.ui.sheet.make_solid'), volume: fmt(r.report.volume, 2), area: fmt(r.report.area, 2), tol: r.report.tol })); render(); } }, t('nurbs.ui.sheet.make_solid')) : null,
          icon(hidden ? 'nurbs.ui.sheet.show' : 'nurbs.ui.sheet.hide', { nurbsSheetHide: b.id }, hidden ? 'bi-eye-slash' : 'bi-eye', () => S.hideSheet(b.id, !hidden, t('nurbs.ui.hide'))),
          icon('nurbs.ui.sheet.rename', { nurbsSheetRename: b.id }, 'bi-pencil', () => { const v = window.prompt(t('nurbs.ui.rename'), b.name || ''); if (v != null) S.renameSheet(b.id, v, t('nurbs.ui.rename')); }),
          icon('nurbs.ui.sheet.move', { nurbsSheetMove: b.id }, 'bi-arrows-move', () => { moving = moving === b.id ? null : b.id; render(); }),
          icon('nurbs.ui.sheet.ungroup', { nurbsSheetUngroup: b.id }, 'bi-box-arrow-up', () => S.removeSheet(b.id, {}, t('nurbs.ui.solid.ungroup'))),
          icon('nurbs.ui.sheet.delete', { nurbsSheetDelete: b.id }, 'bi-trash', () => S.removeSheet(b.id, { faces: true }, t('nurbs.ui.delete')))),
        boxes ? h('span', { class: 'nui-crown' }, ...boxes, h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsSheetMoveGo: b.id }, onclick: () => { const by = boxes.map((i) => Number(i.value)); moving = null; if (!S.moveSheet(b.id, by, t('nurbs.ui.sheet.move'))) render(); } }, t('nurbs.ui.sheet.move_go'))) : null);
    }));
  }

  /** The last scan fit: one row per face, the fit error measured against the scan (mesh to surface). */
  function scanTable() {
    if (!lastScan || !lastScan.list || !lastScan.list.length) return null;
    return h('div', { class: 'nui-scan', data: { nurbsScan: '' } },
      h('h3', { class: 'nui-h', text: t('nurbs.ui.scan.title') }),
      h('table', { class: 'nui-edges', data: { nurbsScanTable: '' } },
        h('thead', {}, h('tr', {}, ...['nurbs.ui.scan.face', 'nurbs.ui.scan.kind', 'nurbs.ui.scan.tris', 'nurbs.ui.scan.rms', 'nurbs.ui.scan.max', 'nurbs.ui.scan.within'].map((k) => h('th', { scope: 'col', text: t(k) })))),
        h('tbody', {}, ...lastScan.list.map((p) => h('tr', { data: { nurbsScanRow: p.id, ok: p.max <= lastScan.tol ? '1' : '0' } },
          h('td', { text: p.name }), h('td', { text: t('nurbs.ui.scan.k.' + p.kind)
            + (p.blend ? ' · ' + (p.blend.from != null ? t('nurbs.ui.scan.blendvar', { a: fmt(p.blend.from, 3), b: fmt(p.blend.to, 3) }) : t('nurbs.ui.scan.blend', { r: fmt(p.blend.radius, 3) })) + ' (' + p.blend.between.join(', ') + ')' : p.radius != null && p.kind !== 'freeform' ? ' · ' + t('nurbs.ui.scan.radius', { r: fmt(p.radius, 3) }) : '')
            + (p.ring != null ? ' · ' + t('nurbs.ui.scan.ring', { R: fmt(p.ring, 3) }) : '')
            + (p.halfAngle != null ? ' · ' + t('nurbs.ui.scan.halfangle', { a: fmt(p.halfAngle, 2) }) : '')
            + (p.trimmed ? ' · ' + t('nurbs.ui.scan.trimmed') : '') }), h('td', { class: 'tabular', text: String(p.tris) }),
          h('td', { class: 'tabular', text: fmt(p.rms, 4) }), h('td', { class: 'tabular', text: fmt(p.max, 4) }), h('td', { class: 'tabular', text: fmt(p.within * 100, 1) + ' %' }))))),
      host.cloud && lastScan.map && lastScan.map.length ? h('label', { class: 'nui-inline' }, h('input', { type: 'checkbox', checked: devOn, data: { nurbsDevmap: '' }, onchange: (e) => { devOn = e.target.checked; host.cloud(devOn ? lastScan.map : null, lastScan.tol); render(); } }), ' ', t('nurbs.ui.scan.devmap')) : null,
      host.cloud && devOn && lastScan.map && lastScan.map.length ? h('p', { class: 'nui-note', data: { nurbsDevlegend: '' }, text: t('nurbs.ui.scan.devlegend', { tol: lastScan.tol }) }) : null,
      lastScan.pieces && lastScan.pieces.length ? h('p', { class: 'nui-note', text: t('nurbs.ui.scan.unfitted_list', { list: lastScan.pieces.map((u) => t('nurbs.ui.scan.u.' + u.reason, { tris: u.tris })).join('; ') }) }) : null,
      h('p', { class: 'nui-note', text: t('nurbs.ui.scan.note', { ign: fmt((lastScan.ignored || 0) * 100, 1) }) }));
  }

  function edgeTable() {
    const p = N.tools.panel(S.doc);
    if (!p.edges.length) return h('p', { class: 'nui-note', text: t('nurbs.panel.none') });
    const name = (id) => N.doc.item(S.doc, id)?.name || id;
    return h('table', { class: 'nui-edges', data: { nurbsEdges: '' } },
      h('thead', {}, h('tr', {}, ...['nurbs.ui.edge', 'nurbs.panel.want', 'nurbs.panel.got', 'nurbs.panel.gap', 'nurbs.panel.angle', 'nurbs.panel.dk'].map((k) => h('th', { scope: 'col', text: t(k) })))),
      h('tbody', {}, ...p.edges.map((e) => h('tr', { data: { nurbsEdge: e.a + '.' + e.edgeA + '|' + e.b + '.' + e.edgeB, ok: rank(e.got) >= rank(e.want) ? '1' : '0' } },
        h('td', { text: name(e.a) + ' ' + e.edgeA + ' · ' + name(e.b) + ' ' + e.edgeB }), h('td', { text: e.want }), h('td', { text: e.got === 'none' ? '—' : e.got }),
        h('td', { class: 'tabular', text: fmt(e.gap) }), h('td', { class: 'tabular', text: fmt(e.angle, 3) }), h('td', { class: 'tabular', text: fmt(e.dk, 5) })))));
  }
  const rank = (c) => ({ none: -1, G0: 0, G1: 1, G2: 2, G3: 3 }[c] ?? -1);

  async function importFile() {
    if (!host.open) return;
    const f = await host.open(['.step', '.stp', '.igs', '.iges', '.ccnurbs', ...(host.threedm ? ['.3dm'] : [])]);
    if (!f) return;
    try {
      const ext = (f.name.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();   // MW.948: ".3dm" has a digit
      let exact = null;   // MW.947: a .3dm's curves and surfaces as they are (the host reads the file)
      if (ext === '3dm') { say(t('nurbs.ui.3dm.reading', { file: f.name })); render(); await new Promise((done) => setTimeout(done, 30)); exact = await host.threedm(f.file); }
      if (exact && !exact.doc.items.length) { error = null; say(report3dm(t, exact.report, f.name)); render(); return; }
      const isIges = ext === 'igs' || ext === 'iges', isStep = ext === 'step' || ext === 'stp';
      let doc = exact ? exact.doc : null, eng = null, own = null;   // eng: MW.1210, the host's exact reader (the conversion engine) took the file; own: ours took a STEP file
      const viaHost = async () => { say(t('nurbs.ui.exact.reading', { file: f.name })); render(); await new Promise((done) => setTimeout(done, 30)); eng = await host.exact(f.file || f); doc = eng.doc; };
      if (!doc) {
        try { doc = isIges ? N.iges.readIges(f.text) : ext === 'ccnurbs' ? N.doc.fromJSON(f.text) : (own = readOwnStep(N, f.text)).doc; } catch (e) {
          if (!(host.exact && (isIges || isStep))) throw e;   // our reader refused it (an IGES of analytic surfaces answers iges_empty or iges_pointer): the host's exact reader may take it
          try { await viaHost(); } catch (e2) { throw e2 && e2.code && e2.code.startsWith('nurbs.ui.exact.') ? e2 : e; }
        }
        if (!eng && host.exact && isIges && igesHoldsMore(f.text)) { const own = doc; try { await viaHost(); } catch { doc = own; eng = null; } }   // entities of ours-not-read: the exact reader reads the whole file
        if (!eng && host.exact && isStep && !doc.items.length) await viaHost();
      }
      const r = S.importDoc(doc, t('nurbs.ui.import'));
      if (!r.ok) { error = r.error; render(); return; }
      error = null; say(eng || (own && (own.faces || exactLeft(t, own).length)) ? exactLine(t, eng || own, f.name) : exact ? report3dm(t, exact.report, f.name) : t('nurbs.ui.imported', { n: r.n, file: f.name }));
    } catch (e) { error = e && e.code ? { key: e.code, vars: e.vars } : { key: 'nurbs.ui.err.failed', vars: { error: String(e?.message || e) } }; render(); }
  }
  /** MW.948: the curves, surfaces, holes and solids as a .3dm (nurbs/to3dm.js; the host writes the file). */
  async function export3dm() {
    const file = host.base() + '.3dm';
    try {
      const { objects, layers, report, userText } = N.to3dm.to3dm(S.doc);
      host.save(file, await host.threedmOut(objects, userText, layers), 'application/octet-stream');   // MW.1340 user text, MW.1742 layers
      say(t('nurbs.ui.3dm.saved', { file, surfaces: report.surfaces + report.breps - report.solids, curves: report.curves, solids: report.solids }));
    } catch (e) { error = { key: 'nurbs.ui.err.failed', vars: { error: String(e?.message || e) } }; render(); }
  }
  function exportAs(kind) {
    if (!S.doc.items.length) { error = { key: 'nurbs.ui.err.export_empty' }; render(); return; }
    if (kind === '3dm') { export3dm(); return; }
    const name = host.base();
    const sr = kind === 'step' ? N.step.writeStepReport(S.doc, { name }) : kind === 'iges' ? N.iges.writeIgesReport(S.doc, { name }) : null;   // solids as closed shells (STEP 0.9 SU.747c; IGES entity 186 the same day)
    const out = kind === 'step' ? [sr.text, name + '.step', 'model/step']
      : kind === 'iges' ? [sr.text, name + '.igs', 'model/iges'] : [N.doc.toJSON(S.doc), name + '.ccnurbs', 'application/json'];
    host.save(out[1], out[0], out[2]);
    const shells = sr ? sr.solids.filter((x) => x.closed).length : 0, open = sr ? sr.solids.length - shells : 0;
    const unseen = sr ? S.doc.items.filter((it) => N.doc.itemHidden(S.doc, it)).length : 0;   // MW.1742: STEP and IGES carry no hidden state
    say(t('nurbs.ui.exported', { file: out[1] }) + (sr && sr.solids.length ? ' ' + t('nurbs.ui.exported_shells', { n: shells, open }) : '') + (unseen ? ' ' + t('nurbs.ui.exported_hidden', { n: unseen }) : ''));   // IGES carries trimmed faces as entity 144 since 0.9 (DC.54)
  }

  // a render can remove the focused field, whose blur fires its change, which renders again: never nest, render once more after
  let rendering = false, again = false;
  /** 0.16 MW.945: the whole body (the mesh the Scan group reads) unfolded into flat pieces (unfold.js, loaded on first use). With no such
   *  mesh, the one solid the list shows, by the triangles the host's bake takes. */
  async function unfoldBody() {
    const told = error; error = null;
    let mesh = host.scan.get();
    if (!mesh) {
      const list = N.solid.solids(S.doc), shown = list.filter((b) => N.solid.facesOf(S.doc, b.id).some((f) => !N.doc.itemHidden(S.doc, f)));
      if (shown.length !== 1) error = shown.length ? { key: 'nurbs.err.net_several', vars: { n: shown.length } } : { key: list.length ? 'nurbs.err.net_hidden' : 'nurbs.err.net_empty' };
      else try { mesh = N.solid.mesh(S.doc, shown[0].id); } catch (e) { error = e && e.code ? { key: e.code, vars: e.vars } : { key: 'nurbs.ui.err.failed', vars: { error: String(e?.message || e) } }; }
    }
    if (told || error) render();   // the words of the last try go when this one works
    if (!mesh) return;
    const { openUnfold } = await import('./unfold.js');
    openUnfold({ N, t, mesh, save: (name, text, type) => host.save(name, text, type), say: (text) => host.print?.(text), fmt });
  }
  function render() {
    if (rendering) { again = true; return; }
    rendering = true;
    try { draw(); } finally { rendering = false; }
    if (again) { again = false; queueMicrotask(render); }
  }
  function draw() {
    typing = null;   // the boxes are drawn with what S.opts holds now, so nothing may be put back behind them
    const v = host.view;
    const kr = v.mode === 'curvature' && host.range ? host.range() : null;
    const cr = v.comb && host.combReport ? host.combReport() : null;
    const combNote = !v.comb ? '' : cr && cr.kMax > 0 ? t('nurbs.ui.comb_note', { n: cr.items, k: fmt(cr.kMax, 6), r: fmt(cr.rMin, 4) }) : cr ? t('nurbs.ui.comb_flat', { n: cr.items }) : '';
    root.replaceChildren(...[   // null entries are left out: replaceChildren(null) would write the word "null"
      h('div', { class: 'nui-row nui-top' },
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsUndo: '' }, disabled: !S.canUndo, onclick: () => { const l = S.undo(); if (l) say(t('nurbs.ui.undid', { what: l })); } }, h('i', { class: 'bi bi-arrow-counterclockwise', 'aria-hidden': 'true' }), ' ', t('nurbs.ui.undo')),
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsRedo: '' }, disabled: !S.canRedo, onclick: () => { const l = S.redo(); if (l) say(t('nurbs.ui.redid', { what: l })); } }, h('i', { class: 'bi bi-arrow-clockwise', 'aria-hidden': 'true' }), ' ', t('nurbs.ui.redo')),
        h('label', { class: 'nui-inline' }, t('nurbs.ui.view') + ' ',
          h('select', { class: 'select-cc', data: { nurbsMode: '' }, onchange: (e) => host.setView({ ...host.view, mode: e.target.value }) },
            ...['shaded', 'zebra', 'curvature'].map((m) => h('option', { value: m, selected: v.mode === m, text: t('nurbs.ui.mode.' + m) })))),
        h('label', { class: 'nui-inline' }, h('input', { type: 'checkbox', checked: !!v.cvs, data: { nurbsCvs: '' }, onchange: (e) => host.setView({ ...host.view, cvs: e.target.checked }) }), ' ', t('nurbs.ui.cvs')),
        h('label', { class: 'nui-inline' }, h('input', { type: 'checkbox', checked: !!v.comb, data: { nurbsComb: '' }, onchange: (e) => host.setView({ ...host.view, comb: e.target.checked }) }), ' ', t('nurbs.ui.comb')),
        h('label', { class: 'nui-inline' }, t('nurbs.ui.iso') + ' ',
          h('select', { class: 'select-cc', data: { nurbsIso: '' }, onchange: (e) => host.setView({ ...host.view, iso: Number(e.target.value) }) },
            ...[0, 4, 8, 16, 32].map((n) => h('option', { value: String(n), selected: (v.iso || 0) === n, text: n ? String(n) : t('nurbs.ui.iso_off') }))))),
      v.comb && v.len !== undefined ? h('div', { class: 'nui-row', data: { nurbsCombSet: '' } },   // 0.14 MW.535: tooth length and density (a host that keeps neither shows no sliders)
        ...[['len', 0.02, 0.5, 0.01, (x) => Math.round(x * 100) + ' %', 'nurbs.ui.comb_len'], ['dens', 8, 256, 1, (x) => String(Math.round(x)), 'nurbs.ui.comb_dens']].map(([k, lo, hi, st, show, lab]) => {
          const out = h('output', { text: show(v[k]) });
          return h('label', { class: 'nui-inline' }, t(lab) + ' ', h('input', { type: 'range', min: String(lo), max: String(hi), step: String(st), value: String(v[k]), data: { nurbsComb: k },
            oninput: (e) => { out.textContent = show(Number(e.target.value)); host.setView({ ...host.view, [k]: Number(e.target.value), live: true }); } }), ' ', out);
        })) : null,
      v.comb && combNote ? h('p', { class: 'nui-note', data: { nurbsCombNote: '' }, text: combNote }) : null,
      kr ? h('p', { class: 'nui-note', data: { nurbsRange: '' }, text: t('nurbs.ui.krange', { min: fmt(kr.min, 6), max: fmt(kr.max, 6) }) }) : null,
      ...[...GROUPS, ...(host.onSurface ? [ON_GROUP] : []), ...(host.scan ? [SCAN_GROUP] : []), ...(host.cage ? [CAGE_GROUP] : []), ...extraGroups()].map(([g, ids]) => h('div', { class: 'nui-group', data: { nurbsGroup: g } }, h('h3', { class: 'nui-h', text: t(g) }),
        h('div', { class: 'nui-cmds' }, ...ids.map((id) => h('button', { type: 'button', class: 'btn-line btn-sm-cc' + (S.cmd === id ? ' is-on' : ''), 'aria-pressed': String(S.cmd === id), data: { nurbsStart: id },
          onclick: () => { error = null; if (S.cmd === id) S.cancel(); else S.start(id); } }, t(N.tools.COMMANDS[id].label))),
          g === 'nurbs.ui.g.surfaces' && host.scan ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsUnfold: '' }, title: t('nurbs.ui.unfold.tip'), onclick: unfoldBody }, t('nurbs.ui.unfold.title')) : null))),
      commandCard(),
      fillCard(),
      netCard(),
      error ? h('p', { class: 'nui-error', role: 'alert', data: { nurbsError: error.key }, text: errText(error) }) : null,
      note && !error ? h('p', { class: 'nui-note', 'aria-live': 'polite', text: note }) : null,
      scanTable(), unrollCard(),
      h('h3', { class: 'nui-h', text: t('nurbs.ui.items') }), itemRows(),
      N.solid.shells(S.doc).length ? h('h3', { class: 'nui-h', text: t('nurbs.ui.sheets') }) : null, sheetRows(),
      h('h3', { class: 'nui-h', text: t('nurbs.ui.solids') }), solidRows(),
      h('h3', { class: 'nui-h', text: t('nurbs.panel.edges') }), edgeTable(), h('p', { class: 'nui-note', text: t('nurbs.panel.note', { n: 33 }) }),
      h('div', { class: 'nui-row' },
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsExport: 'step' }, onclick: () => exportAs('step') }, t('nurbs.ui.export.step')),
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsExport: 'iges' }, onclick: () => exportAs('iges') }, t('nurbs.ui.export.iges')),
        host.threedmOut ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsExport: '3dm' }, onclick: () => exportAs('3dm') }, t('nurbs.ui.export.3dm')) : null,
        h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsExport: 'ccnurbs' }, onclick: () => exportAs('ccnurbs') }, t('nurbs.ui.export.ccnurbs')),
        host.open ? h('button', { type: 'button', class: 'btn-line btn-sm-cc', data: { nurbsImport: '' }, onclick: importFile }, t('nurbs.ui.import')) : null)].filter((x) => x != null));
    const need = S.cmd ? S.need() : null;
    host.collecting?.(!!(S.cmd && ((need && need.kind !== 'points') || (!need && (S.extra() || moreCurves())))));
  }
  render();
  /** MW.772: an arrow was dragged in the view: the result line (or why it did not move). */
  const poleMoved = (r) => { if (r.error) { error = r.error; host.print?.(errText(r.error)); render(); } else { error = null; say(poleLine(r.report)); } };
  return { refresh: render, poleMoved, dispose: () => { host.collecting?.(false); host.cloud?.(null); root.remove(); } };
}
