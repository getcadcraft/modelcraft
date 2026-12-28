/* SPDX-License-Identifier: Apache-2.0 */
/**
 * input-modelcraft.js — ModelCraft's command registry for the shell's input engine (0.5 track IP.3; engine
 * assets/js/app-input.js + app-input-ui.js, map docs/apps/app-input.md; manifest "input": "input-modelcraft.js").
 * DOM-free data, plus hooks() which runs only on the page.
 *
 * COMMANDS: every toolbar command (ui.inc $__tools and the Export, Solids, Edit › More and Views menus) and the status
 * bar's Snap and Collide. Each clicks the app's own button (one code path for every style). defKeys = the keys ModelCraft
 * gives with its push-pull key set (modelcraft.js's keydown handler, settings.keys 'sketchup'). Labels: `input.cmd.<id>`.
 *
 * STYLES (named for a way of working, never a product):
 *   ModelCraft  today's toolbar and keys (the push-pull key set)
 *   Push-pull   a menu bar (File, Edit, View, Camera, Draw, Tools, Window) and a row of the main tools, with the push-pull keys
 *   Modeler     a header menu bar (File, Edit, View, Select, Add, Object, Mesh) and the modeler key set: W select, G / R / S
 *               grab, rotate and scale at once, E push/pull, B rectangle, X delete, A select all, Shift+D duplicate, Ctrl+G group
 *   Beginner    (0.7 LC.21, session print-07) a ribbon whose first tab is a few big buttons: shapes to drop, holes, move /
 *               turn / size, align, Group (holes cut into the shapes), Check for 3D printing; every other tool on the next
 *               tabs, small. Its own commands (group `beginner`, ui.inc's hidden [data-beginner] buttons, beginner-mc.js) are
 *               `optional`, so no other style has to place them: every other style is unchanged. The right button orbits,
 *               the middle pans.
 * These fold in ModelCraft's older "Keys" setting (Settings › ModelCraft, the status bar's Keys select, Edit › More): one
 * source of truth, the menu style. A style built on Modeler makes ModelCraft read keys the modeler way (settings.keys
 * 'blender'); every other style the push-pull way ('sketchup'); choosing a key set in the old places picks the matching
 * style (modelcraft.js syncKeyStyle). The keys a key set gives ModelCraft itself (KEYSETS) are left to the app, so its
 * own context keys (G grabs at once, X/Y/Z lock an axis while moving, Tab opens a group) keep working.
 * Mouse: the 3D view's middle and right buttons follow the style (orbit / pan / zoom / none / menu; Shift swaps orbit and
 * pan); the wheel's direction and speed. Settings › ModelCraft › Scrolling (mouse / trackpad / automatic) stays the app's.
 * 0.7.1 (session 071-keys; docs/0.7.1.md 71.14–71.16):
 *   - Esc and the arrow keys are commands (edit.cancel, aids.lock-*, camera.nudge-*): `keep` (a style saved before keeps
 *     them; a key moves them only once the command has another), `whileBusy` (they reach a running tool); cancel is
 *     `essential` (Customize warns when no key cancels and offers Esc back). Select none lost its fixed Esc (cancel does it).
 *   - Bindable view commands: Delete guides, Hide rest of model (while a group is open), Show hidden objects, X-ray.
 *   - MOUSE_MENU: the right button's default is the context menu for what is under the pointer (ModelCraft, Push-pull,
 *     Modeler); Shift + middle (and the Pan tool) pan. Beginner keeps its right-drag orbit. The Mouse tab still offers pan.
 *   - The workspaces' toolbar buttons (Mesh, Curve, UV, Sculpt, Shading, Animate, Render; WS_TOOLS) are commands too, a group
 *     per workspace: a menu each in Push-pull and Modeler, a Workspaces tab in Beginner. No keys (the workspaces keep their own).
 */

import { setMouse } from './input-mouse.js';
import { heldClass, classUrl } from './class-link.js';   // MW.1350
import { settingsFile } from './settings-file.js';   // MW.1685

const C = (id, group, icon, sel, more = {}) => ({ id, group, icon, sel, label: 'input.cmd.' + id, defKeys: [], ...more });
const A = (act) => `.mc-tools [data-act="${act}"]`;
const TL = (tool) => `.mc-tools [data-tool="${tool}"]`;
const X = (fmt) => `.mc-tools [data-export="${fmt}"]`;
/**
 * 0.7.1: the workspaces' own toolbar groups (workspaces.js toolbarGroups; ws-<id>.js), in the page from the start and hidden
 * until that workspace opens; a button only acts in its own workspace (hidden = off, as the toolbar shows it). Command
 * `<workspace>.<name>` clicks `[data-cmd="<workspace>-<name>"]`, group = the workspace. [workspace, [[toolbar group, [[name,
 * icon], …]], …]] in the toolbar's order; keep it in step with each ws-<id>.js's groups (browser-input-apps.mjs checks).
 */
const WS_TOOLS = [
  ['mesh', [
    ['select', [['mode-vert', 'dot'], ['mode-edge', 'slash-lg'], ['mode-face', 'square-fill'], ['select-all', 'check2-all'], ['select-linked', 'diagram-2'], ['select-loop', 'arrow-repeat'], ['select-ring', 'circle'], ['paint-select', 'brush'], ['lasso-select', 'bounding-box-circles'], ['take-set', 'collection'], ['select-more', 'plus-circle'], ['select-less', 'dash-circle']]],
    ['transform', [['grab', 'arrows-move'], ['rotate', 'arrow-clockwise'], ['scale', 'arrows-angle-expand'], ['edge-slide', 'arrow-left-right'], ['prop-toggle', 'bullseye']]],
    ['shape', [['extrude', 'box-arrow-up'], ['inset', 'bounding-box-circles'], ['bevel', 'bezier'], ['loopcut', 'distribute-vertical'], ['knife', 'scissors'], ['bisect', 'slash-square'], ['plane-cut', 'layers-half'], ['spin', 'arrow-counterclockwise'], ['subdivide', 'grid-3x3'], ['crease', 'vector-pen']]],
    ['join', [['merge', 'intersect'], ['dissolve', 'eraser'], ['fill', 'square'], ['grid-fill', 'grid'], ['bridge', 'bezier2'], ['flip', 'arrow-down-up'], ['smooth', 'droplet'], ['separate', 'box-arrow-up-right'], ['delete', 'trash']]],
    ['mesh', [['add', 'plus-square'], ['remesh', 'grid-3x3-gap'], ['quadremesh', 'grid'], ['done', 'box-arrow-left']]],
  ]],
  ['curve', [
    ['points', [['select-all', 'check2-all'], ['extrude', 'plus-circle'], ['subdivide', 'three-dots'], ['delete', 'trash'], ['grab', 'arrows-move'], ['rotate', 'arrow-clockwise'], ['scale', 'arrows-angle-expand']]],
    ['spline', [['cyclic', 'arrow-repeat'], ['reverse', 'arrow-left-right'], ['handles-auto', 'bezier'], ['handles-vector', 'slash-lg'], ['handles-free', 'vector-pen'], ['free-new', 'pencil-square']]],
    ['type', [['type-bezier', 'bezier2'], ['type-nurbs', 'activity'], ['type-poly', 'graph-up']]],
    ['curve', [['add', 'plus-square'], ['to-mesh', 'box'], ['done', 'box-arrow-left']]],
  ]],
  ['uv', [
    ['select', [['mode-edge', 'slash-lg'], ['mode-face', 'square-fill'], ['select-all', 'check2-all'], ['select-linked', 'diagram-2']]],
    ['seams', [['seam-mark', 'scissors'], ['seam-clear', 'eraser'], ['seam-sharp', 'bezier2'], ['seam-islands', 'bounding-box']]],
    ['unwrap', [['unwrap', 'map'], ['unwrap-conformal', 'map-fill'], ['project-box', 'box'], ['project-cylinder', 'cup'], ['project-sphere', 'globe'], ['project-view', 'camera']]],
    ['arrange', [['pack', 'grid-1x2'], ['rotate90', 'arrow-clockwise'], ['flip-u', 'symmetry-vertical']]],
    ['show', [['checker', 'grid-3x3'], ['stretch', 'thermometer-half'], ['done', 'box-arrow-left']]],
  ]],
  ['sculpt', [
    ['brush', [['draw', 'brush'], ['clay', 'layers'], ['smooth', 'droplet'], ['grab', 'hand-index'], ['inflate', 'circle'], ['crease', 'slash-lg'], ['pinch', 'arrows-angle-contract'], ['flatten', 'dash-lg'], ['mask', 'mask']]],
    ['options', [['invert', 'dash-circle'], ['symmetry', 'symmetry-vertical'], ['detail', 'triangle'], ['mask-clear', 'eraser'], ['mask-invert', 'circle-half'], ['done', 'box-arrow-left']]],
  ]],
  ['shading', [
    ['material', [['new', 'plus-square'], ['duplicate', 'copy'], ['delete', 'trash'], ['paint', 'paint-bucket']]],
    ['nodes', [['add', 'node-plus'], ['frame', 'fullscreen']]],
    ['surface', [['decal', 'sticky'], ['texpaint', 'brush']]],
    ['done', [['done', 'box-arrow-left']]],
  ]],
  ['animate', [
    ['keys', [['keytransform', 'arrows-move'], ['keycam', 'camera-video'], ['auto', 'record-circle'], ['delete', 'trash']]],
    ['play', [['prev', 'skip-start-fill'], ['play', 'play-fill'], ['stop', 'pause-fill'], ['next', 'skip-end-fill']]],
    ['views', [['keys', 'list-ul'], ['curves', 'bezier'], ['clips', 'collection']]],
    ['rig', [['addbone', 'plus-lg'], ['pose', 'person-arms-up'], ['paint', 'brush'], ['autoweights', 'magic']]],
    ['physics', [['bake', 'lightning-charge']]],
  ]],
  ['render', [
    ['render', [['pause', 'pause-circle'], ['region', 'bounding-box'], ['region-clear', 'x-square'], ['focus', 'bullseye']]],
  ]],
];
const WS_IDS = WS_TOOLS.map(([ws]) => ws);
/** A workspace's command ids, a list per toolbar group. */
const wsGroups = (ws) => WS_TOOLS.find(([w]) => w === ws)[1].map(([, items]) => items.map(([n]) => ws + '.' + n));

export const COMMANDS = [
  C('file.new', 'file', 'bi-file-earmark-plus', A('new')),
  C('file.open', 'file', 'bi-folder2-open', A('open'), { defKeys: ['Ctrl+O'] }),
  C('file.open-no-points', 'file', 'bi-folder2', A('open-no-points')),   // 0.15 MW.731
  C('file.save', 'file', 'bi-download', A('save'), { defKeys: ['Ctrl+S'] }),
  C('file.import', 'file', 'bi-box-arrow-in-down', A('import')),
  C('file.import-sketch', 'file', 'bi-camera', A('import-sketch')),   // 0.8 EG.36 (round 3): a sketch photo onto the ground (sketch-photo-mc.js)
  C('file.saveas', 'file', 'bi-file-earmark-arrow-down', A('saveas'), { defKeys: ['Ctrl+Shift+S'] }),   // 0.7 XF.9 (session usd)
  C('export.bdf', 'export', 'bi-box-arrow-up-right', X('bdf')),
  C('file.close', 'file', 'bi-x-square', A('close')),   // 0.12 FX.666 (m-1711): close the open model
  C('file.model-info', 'file', 'bi-info-circle', A('model-info')),   // 0.7.1 71.13 (File › Model)
  C('file.preferences', 'file', 'bi-gear', A('preferences')),
  C('export.glb', 'export', 'bi-box-arrow-up-right', X('glb')),
  C('export.gltf', 'export', 'bi-box-arrow-up-right', X('gltf')),   // 0.16 MW.1714: glTF as text
  C('export.view-svg', 'export', 'bi-filetype-svg', X('view-svg'), { label: 'vs.open' }),   // the view as an SVG with layers, registered 2026-12-10
  C('export.dae', 'export', 'bi-box-arrow-up-right', X('dae')),
  C('export.obj', 'export', 'bi-box-arrow-up-right', X('obj')),
  C('export.stl', 'export', 'bi-box-arrow-up-right', X('stl')),
  C('export.ply', 'export', 'bi-box-arrow-up-right', X('ply')),   // 0.7 XF.3's PLY (session interchange; registered by session usd)
  C('export.wrl', 'export', 'bi-box-arrow-up-right', X('wrl')),   // 0.16 MW.1087: VRML and AMF (io/mesh-writers.js)
  C('export.amf', 'export', 'bi-box-arrow-up-right', X('amf')),
  C('export.scad', 'export', 'bi-box-arrow-up-right', X('scad')),   // 0.16 MW.1195
  C('export.fbx', 'export', 'bi-box-arrow-up-right', X('fbx')),   // 0.13 ORS5.2: FBX binary 7.4 (io/fbx-export.js over lib/fbx)
  C('export.fbx-z', 'export', 'bi-box-arrow-up-right', X('fbx-z')),   // 0.16 MW.1104: the same file, Z up
  C('export.usd', 'export', 'bi-box-arrow-up-right', X('usd')),   // 0.7 XF.8 (session usd)
  C('export.print3d', 'export', 'bi-printer', X('print3d')),
  C('export.ifc', 'export', 'bi-building', X('ifc')),
  C('export.ifc43', 'export', 'bi-building', X('ifc43')),   // 0.11 IFC43.2: the same file as IFC 4.3
  C('export.step', 'export', 'bi-box-arrow-up-right', X('step')),   // 0.14 CVT.1: the model's flat faces
  C('export.iges', 'export', 'bi-box-arrow-up-right', X('iges')),
  C('export.fcstd', 'export', 'bi-box-arrow-up-right', X('fcstd')),   // 0.14 CVT.1: new CAD files from this model
  C('export.sldprt', 'export', 'bi-box-arrow-up-right', X('sldprt')),
  C('export.f3d', 'export', 'bi-box-arrow-up-right', X('f3d')),
  C('export.3dm', 'export', 'bi-box-arrow-up-right', X('3dm')),
  C('export.usd-exact', 'export', 'bi-box-arrow-up-right', X('usd-exact')),
  C('export.original', 'export', 'bi-file-earmark-arrow-down', X('original')),   // 0.14 CVT.1: the opened file, byte for byte
  C('export.ifc-engine', 'export', 'bi-building', X('ifc-engine')),   // 0.14 CVT.1: IFC from the conversion engine's model of an imported file
  C('export.storeys', 'export', 'bi-layers', A('storeys')),
  C('export.massing', 'export', 'bi-buildings', A('massing')),   // 0.10 BK.44: push / pull massing as options for BimCraft (massing-mc.js)
  C('file.link-save-back', 'file', 'bi-box-arrow-up-right', A('link-save-back'), { label: 'partlink.mc.menu' }),   // 0.11 SU.1814: File › Export › Save back to BimCraft (part-link-mc.js; same id as PartCraft's)
  C('export.dwg', 'export', 'bi-file-earmark-ruled', X('dwg')),
  C('export.dxf', 'export', 'bi-file-earmark-ruled', X('dxf')),
  C('export.png', 'export', 'bi-image', X('png')),
  C('export.png2', 'export', 'bi-images', X('png2')),
  C('export.four-views', 'export', 'bi-grid', X('four-views')),   // 0.14 MW.282: four-views-dialog.js
  C('export.pdf', 'export', 'bi-file-earmark-pdf', X('pdf')),
  C('export.print', 'export', 'bi-printer', X('print')),
  C('export.render', 'export', 'bi-camera', X('render')),
  C('export.live', 'export', 'bi-play-btn', X('live'), { label: 'rt.menu' }),   // 0.7 RT.3 (session realtime): the live view
  C('export.live-window', 'export', 'bi-window-stack', X('live-window'), { label: 'rt.menu.window' }),
  C('export.video', 'export', 'bi-camera-reels', X('video')),   // 0.6 LC.10 (session lc-model)

  C('draw.line', 'draw', 'bi-slash-lg', TL('line'), { defKeys: ['L'] }),
  C('modify.faceangle', 'modify', 'bi-triangle', TL('faceangle'), { label: 'ui.tool.faceangle' }),   // 0.14 MW.505, registered 2026-12-10
  C('draw.rect', 'draw', 'bi-square', TL('rect'), { defKeys: ['R'] }),
  C('draw.circle', 'draw', 'bi-circle', TL('circle'), { defKeys: ['C'] }),
  C('draw.polygon', 'draw', 'bi-hexagon', TL('polygon'), { defKeys: ['N'] }),
  C('draw.arc', 'draw', 'bi-bezier2', TL('arc'), { defKeys: ['A'] }),
  C('draw.arcc', 'draw', 'bi-pie-chart', TL('arcc')),
  // 0.9 FX.137: the ten arc methods (lib/arcs), each its own tool, chosen from the Draw group's Arc methods menu
  C('draw.arc-3p', 'draw', 'bi-bezier2', TL('arc3p')),
  C('draw.arc-sce', 'draw', 'bi-bezier2', TL('arcsce')),
  C('draw.arc-sca', 'draw', 'bi-bezier2', TL('arcsca')),
  C('draw.arc-scl', 'draw', 'bi-bezier2', TL('arcscl')),
  C('draw.arc-sea', 'draw', 'bi-bezier2', TL('arcsea')),
  C('draw.arc-sed', 'draw', 'bi-bezier2', TL('arcsed')),
  C('draw.arc-ser', 'draw', 'bi-bezier2', TL('arcser')),
  C('draw.arc-cse', 'draw', 'bi-bezier2', TL('arccse')),
  C('draw.arc-csa', 'draw', 'bi-bezier2', TL('arccsa')),
  C('draw.arc-csl', 'draw', 'bi-bezier2', TL('arccsl')),
  C('draw.curve', 'draw', 'bi-bezier', TL('curve')),
  C('draw.freehand', 'draw', 'bi-pencil', TL('freehand')),   // 0.14 MW.347: freehand-tool.js
  C('draw.shapes', 'draw', 'bi-shapes', TL('shapes')),   // 0.14 MW.445: the Shapes shelf (shapes-shelf-tool.js)
  C('draw.text3d', 'draw', 'bi-fonts', A('text3d')),
  C('draw.grid-bin', 'draw', 'bi-grid-3x3-gap', A('grid-bin')),   // 0.13 MW.102: a storage bin or baseplate on the 42 mm grid
  C('draw.tool-tray', 'draw', 'bi-inboxes', A('tool-tray')),   // 0.16 MW.1532: a tray or grid block with a pocket for each tool
  C('draw.picture-frame', 'draw', 'bi-aspect-ratio', A('picture-frame')),   // 0.14 MW.463: a frame for a picture of a typed size
  C('draw.vase', 'draw', 'bi-cup', A('vase')),   // 0.13 MW.101: a vase or plant pot made into printable solids
  C('draw.picture-solid', 'draw', 'bi-image', A('picture-solid')),   // 0.13 MW.95: a picture made into a thin printable solid
  ...[['broadleaf', 'tree'], ['conifer', 'tree-fill'], ['shrub', 'flower1'], ['palm', 'flower3'], ['vine', 'bezier2'], ['fur', 'cloud'], ['lawn', 'grid-3x3-gap'], ['meadow', 'flower2'], ['reeds', 'distribute-vertical']].map(([k, icon]) => C('draw.grow-' + k, 'draw', 'bi-' + icon, A('grow-' + k))),   // Grow menu (grow/): plants, fur and blades

  C('modify.select', 'modify', 'bi-cursor', TL('select')),
  C('modify.push', 'modify', 'bi-box-arrow-up', TL('push'), { defKeys: ['P'] }),
  C('modify.follow', 'modify', 'bi-arrow-90deg-up', TL('follow')),
  C('modify.paint', 'modify', 'bi-paint-bucket', TL('paint'), { defKeys: ['B'] }),
  C('modify.offset', 'modify', 'bi-bounding-box', TL('offset'), { defKeys: ['F'] }),
  C('modify.move', 'modify', 'bi-arrows-move', TL('move'), { defKeys: ['M'] }),
  C('modify.rotate', 'modify', 'bi-arrow-repeat', TL('rotate'), { defKeys: ['Q'] }),
  C('modify.scale', 'modify', 'bi-arrows-angle-expand', TL('scale'), { defKeys: ['S'] }),
  C('edit.scatter-copies', 'edit', 'bi-grid-3x3-gap', A('scatter-copies')),   // 0.13 MW.116: copies spread over faces or the ground, from a seed
  C('modify.scale-each', 'modify', 'bi-aspect-ratio', A('scale-each')),   // 0.13 MW.66: each object about its own middle
  C('modify.scale-by', 'modify', 'bi-aspect-ratio', A('scale-by')),   // 0.8 SU.934: factors per axis, shrinkage allowance
  C('modify.erase', 'modify', 'bi-eraser', TL('erase'), { defKeys: ['E'] }),
  C('modify.tape', 'modify', 'bi-rulers', TL('tape'), { defKeys: ['T'] }),
  C('modify.protractor', 'modify', 'bi-compass', TL('protractor')),
  C('modify.divide', 'modify', 'bi-distribute-horizontal', TL('divide')),   // 0.7 MC-DIVIDE
  C('modify.loopcut', 'modify', 'bi-distribute-vertical', TL('loopcut')),   // DC.118
  C('modify.dim', 'modify', 'bi-arrow-left-right', TL('dim'), { defKeys: ['D'] }),
  C('modify.leader', 'modify', 'bi-chat-left-text', TL('leader'), { defKeys: ['K'] }),   // 0.14 MW.416: leader text

  C('organize.component', 'organize', 'bi-boxes', A('component'), { defKeys: ['G'] }),
  C('organize.group', 'organize', 'bi-collection', A('group'), { defKeys: ['Shift+G'] }),
  C('organize.furnish', 'organize', 'bi-lamp', A('furnish')),   // 0.8 EG.60 (round 3): furnish-mc.js
  C('organize.cut-list', 'organize', 'bi-list-columns', A('cut-list')),   // 0.14 MW.247: cut-list-panel.js
  C('organize.variables', 'organize', 'bi-braces', A('variables')),   // 0.14 MW.274: variables-ui.js
  C('organize.model-report', 'organize', 'bi-table', A('model-report')),   // 0.14 MW.283: model-report-panel.js
  C('organize.explode', 'organize', 'bi-grid-3x3-gap', A('explode')),
  C('organize.separate', 'organize', 'bi-box-arrow-up-right', A('mesh-separate')),
  C('organize.combine', 'organize', 'bi-union', A('mesh-combine')),
  C('organize.union', 'organize', 'bi-union', A('solid-union')),
  C('organize.subtract', 'organize', 'bi-subtract', A('solid-subtract')),
  C('organize.intersect', 'organize', 'bi-intersect', A('solid-intersect')),
  C('organize.trim', 'organize', 'bi-back', A('solid-trim')),   // 0.14 MW.229
  C('organize.split', 'organize', 'bi-exclude', A('solid-split')),
  C('organize.split-keep', 'organize', 'bi-toggles', A('solid-split-keep')),   // 0.15 MW.629
  C('organize.shell', 'organize', 'bi-bounding-box', A('solid-shell')),
  C('organize.stretch', 'organize', 'bi-arrows-expand', A('solid-stretch')),   // 0.15 MW.893

  C('edit.undo', 'edit', 'bi-arrow-counterclockwise', A('undo'), { defKeys: ['Ctrl+Z'] }),
  C('edit.redo', 'edit', 'bi-arrow-clockwise', A('redo'), { defKeys: ['Ctrl+Y', 'Ctrl+Shift+Z'] }),
  C('edit.repeat-last', 'edit', 'bi-arrow-repeat', A('repeat-last'), { defKeys: ['Ctrl+Shift+Y'] }),   // 0.13 ORS4.35
  C('edit.restore-point-save', 'edit', 'bi-bookmark-plus', A('restore-point-save')),
  C('edit.restore-points', 'edit', 'bi-bookmarks', A('restore-points')),
  C('edit.revert-saved', 'edit', 'bi-arrow-counterclockwise', A('revert-saved')),
  C('edit.soften-edges', 'edit', 'bi-circle-half', A('soften-edges')),   // 0.14 MW.237
  C('edit.weld-edges', 'edit', 'bi-bezier2', A('weld-edges')),
  C('edit.explode-curve', 'edit', 'bi-scissors', A('explode-curve')),
  C('edit.recipe-mirror', 'edit', 'bi-symmetry-vertical', A('recipe-mirror')),   // 0.16 MW.1095 (recipe-ui.js)
  C('edit.recipe-array', 'edit', 'bi-layout-three-columns', A('recipe-array')),
  C('edit.recipe-radial', 'edit', 'bi-arrow-repeat', A('recipe-radial')),
  C('edit.recipe-cut', 'edit', 'bi-subtract', A('recipe-cut')),
  C('edit.recipe-back', 'edit', 'bi-arrow-counterclockwise', A('recipe-back')),
  C('camera.soft-dashed', 'camera', 'bi-border-style', '.mc-tools [data-soft-dashed]'),
  C('edit.copy', 'edit', 'bi-copy', A('copy'), { defKeys: ['Ctrl+C'] }),
  C('edit.paste', 'edit', 'bi-clipboard-plus', A('paste'), { defKeys: ['Ctrl+V'] }),
  C('edit.cut', 'edit', 'bi-scissors', A('cut'), { defKeys: ['Ctrl+X'] }),
  C('edit.paste-in-place', 'edit', 'bi-clipboard-check', A('paste-in-place'), { defKeys: ['Ctrl+Shift+V'] }),
  C('edit.duplicate', 'edit', 'bi-files', A('duplicate'), { defKeys: ['Ctrl+D'] }),
  C('edit.delete', 'edit', 'bi-trash', A('delete'), { defKeys: ['Delete'], fixed: true }),
  C('edit.hide', 'edit', 'bi-eye-slash', A('hide')),
  C('edit.isolate', 'edit', 'bi-bullseye', A('isolate')),
  C('edit.unhide-all', 'edit', 'bi-eye', A('unhide-all')),
  C('edit.invert-hidden', 'edit', 'bi-arrow-left-right', A('invert-hidden')),   // 0.15 MW.720
  C('edit.flip-x', 'edit', 'bi-symmetry-vertical', A('flip-x')),
  C('edit.flip-y', 'edit', 'bi-symmetry-vertical', A('flip-y')),
  C('edit.flip-z', 'edit', 'bi-symmetry-horizontal', A('flip-z')),
  C('edit.flipcopy-x', 'edit', 'bi-symmetry-vertical', A('flipcopy-x')),
  C('edit.flipcopy-y', 'edit', 'bi-symmetry-vertical', A('flipcopy-y')),
  C('edit.flipcopy-z', 'edit', 'bi-symmetry-horizontal', A('flipcopy-z')),
  C('edit.intersect-model', 'edit', 'bi-intersect', A('intersect-model')),
  C('edit.intersect-sel', 'edit', 'bi-intersect', A('intersect-sel')),
  C('edit.contours', 'edit', 'bi-layers', A('contours')),   // 0.13 MW.57
  C('edit.game-set', 'edit', 'bi-controller', A('game-set')),   // 0.14 MW.149: levels of detail and collision shapes for a game engine
  C('edit.round-corner', 'edit', 'bi-app', A('round-corner')),   // MW.1533: round or chamfer picked edges of a solid
  C('edit.punch', 'edit', 'bi-bullseye', A('punch')),   // 0.13 MW.107: the outline of the first solid cut straight through the others
  C('edit.channel', 'edit', 'bi-bezier2', A('channel')),   // 0.14 MW.151: a routed round tunnel for a cable through a solid
  C('edit.swept-solid', 'edit', 'bi-fast-forward', A('swept-solid')),   // 0.14 MW.122: the space a solid passes through when slid or turned
  C('print.support-rib', 'edit', 'bi-bar-chart-steps', A('support-rib')),   // 0.13 MW.111: a thin break-off wall under a tilted part
  C('print.flexi-links', 'edit', 'bi-link-45deg', A('flexi-links')),   // 0.14 MW.150: a flat solid cut into links with a joint printed in place
  C('edit.mold', 'edit', 'bi-box-seam', A('mold')),   // 0.14 MW.457: two mold halves with keys, a pour hole and vents, or a pouring frame
  C('edit.woodjoint', 'edit', 'bi-bricks', A('woodjoint')),   // 0.13 MW.106: a tenon and its mortise, a housing or a rebate between two boards
  C('edit.block-build', 'edit', 'bi-bricks', A('block-build')),   // 0.13 MW.112: the solid again as stacked cubes or studded bricks
  C('edit.wrap', 'edit', 'bi-bounding-box-circles', A('wrap')),   // 0.13 MW.105: the convex hull or the box round the selection
  C('edit.inflate', 'edit', 'bi-cloud', A('inflate')),   // 0.13 MW.84: a closed curve becomes a soft pillow shape
  C('camera.match-photo', 'camera', 'bi-image', '.mc-tools [data-match-photo]'),   // 0.13 MW.23: set the 3D camera to a photograph
  C('camera.stereo', 'camera', 'bi-badge-3d', '.mc-tools [data-stereo]'),   // 0.13 MW.44: red and cyan 3D view
  C('edit.terrain-contours', 'edit', 'bi-globe', A('terrain-contours')),
  C('edit.terrain-grid', 'edit', 'bi-grid-3x3', A('terrain-grid')),
  C('edit.map-under', 'edit', 'bi-map', A('map-under')),   // MW.534
  C('edit.sculpt', 'edit', 'bi-brush', A('sculpt')),
  C('edit.axes-place', 'edit', 'bi-plus-lg', A('axes-place')),
  C('edit.axes-face', 'edit', 'bi-bounding-box-circles', A('axes-face')),
  C('edit.axes-reset', 'edit', 'bi-arrow-counterclockwise', A('axes-reset')),
  C('edit.frame-face', 'edit', 'bi-bounding-box', A('frame-face')),   // 0.14 MW.473
  C('edit.frame-reset', 'edit', 'bi-bounding-box-circles', A('frame-reset')),
  C('edit.select-all', 'edit', 'bi-check2-all', A('select-all'), { defKeys: ['Ctrl+A'] }),
  C('edit.select-none', 'edit', 'bi-x-square', A('select-none')),
  C('edit.select-same-look', 'edit', 'bi-palette2', A('select-same-look')),   // 0.13 ORS4.34
  C('edit.select-similar-solids', 'edit', 'bi-intersect', A('select-similar-solids')),   // 0.13 MW.110
  C('edit.my-objects', 'edit', 'bi-box-seam', A('my-objects')),   // 0.13 PO.3: My objects
  C('edit.select-near', 'edit', 'bi-bullseye', A('select-near')),   // 0.16 MW.1196: Find nearby
  C('edit.select-sharp-edges', 'edit', 'bi-bounding-box', A('select-sharp-edges')),   // 0.7.1: Esc belongs to edit.cancel (it deselects too)
  C('edit.cancel', 'edit', 'bi-x-circle', A('cancel'), { defKeys: ['Escape'], essential: true, whileBusy: true, keyOnly: true }),   // 0.7.1 MC-KEYS-META
  C('edit.delete-guides', 'edit', 'bi-eraser', A('del-guides')),   // 0.7.1 MC-KEYS-COMMANDS
  C('edit.keys-pushpull', 'edit', 'bi-keyboard', A('keys-sketchup')),
  C('edit.keys-modeler', 'edit', 'bi-keyboard', A('keys-blender')),

  C('camera.orbit', 'camera', 'bi-arrow-clockwise', TL('orbit'), { defKeys: ['O'] }),
  C('camera.pan', 'camera', 'bi-arrows-move', TL('pan'), { defKeys: ['H'] }),
  C('camera.zoom', 'camera', 'bi-zoom-in', TL('zoom'), { defKeys: ['Z'] }),
  C('camera.extents', 'camera', 'bi-arrows-fullscreen', A('extents'), { defKeys: ['Shift+Z'] }),
  C('camera.section', 'camera', 'bi-scissors', TL('section')),
  C('camera.sectionbox', 'camera', 'bi-box', TL('sectionbox')),   // 0.14 MW.317
  C('camera.iso', 'camera', 'bi-badge-3d', '.mc-tools [data-view="iso"]'),
  C('camera.top', 'camera', 'bi-square', '.mc-tools [data-view="top"]'),
  C('camera.front', 'camera', 'bi-layout-sidebar-inset', '.mc-tools [data-view="front"]'),
  C('camera.right', 'camera', 'bi-layout-sidebar-inset-reverse', '.mc-tools [data-view="right"]'),
  C('camera.back', 'camera', 'bi-layout-sidebar', '.mc-tools [data-view="back"]'),
  C('camera.left', 'camera', 'bi-layout-sidebar', '.mc-tools [data-view="left"]'),
  C('camera.bottom', 'camera', 'bi-square', '.mc-tools [data-view="bottom"]'),
  C('camera.persp', 'camera', 'bi-camera', '.mc-tools [data-persp]'),
  C('camera.level', 'camera', 'bi-align-middle', A('level-view')),   // MW.1782
  C('camera.views4', 'camera', 'bi-grid', '.mc-tools [data-views4]'),   // 0.9 RH.1: Top, Perspective, Front and Right at once
  C('view.float', 'camera', 'bi-window-plus', '.mc-tools [data-float-view]'),   // 0.14 MW.156
  C('camera.present', 'camera', 'bi-easel', '.mc-tools [data-present]', { defKeys: ['Shift+P'] }),
  C('camera.preview', 'camera', 'bi-arrows-fullscreen', '.mc-tools [data-preview]', { defKeys: ['Shift+W'] }),   // 0.16 MW.1285
  C('camera.sec-planes', 'camera', 'bi-slash-square', '.mc-tools [data-sec-planes]'),
  C('camera.sec-cuts', 'camera', 'bi-scissors', '.mc-tools [data-sec-cuts]'),
  C('camera.timeline', 'camera', 'bi-film', '.mc-tools [data-timeline-toggle]'),   // 0.6 LC.10
  C('camera.vr', 'camera', 'bi-headset-vr', '.mc-tools [data-xr-enter]'),   // 0.6 LC.19
  C('camera.ar', 'camera', 'bi-phone', '[data-ar-enter]'),   // 0.8 EG.21: the model at full size on site, through a phone   // i18n-ignore (a selector)
  C('camera.guide', 'camera', 'bi-signpost-2', '.mc-tools [data-guide-open]'),   // 0.6 LC.21
  // 0.9 FX.31: play or pause the animation (the timeline's own button); Space does it by itself while the timeline is open
  C('camera.play', 'camera', 'bi-play-fill', '[data-tl-play]', { keyOnly: true }),
  // 0.7.1 MC-KEYS-COMMANDS: view toggles (the Views menu)
  C('camera.xray', 'camera', 'bi-transparency', '.mc-tools [data-xray]'),
  C('camera.render-frame', 'camera', 'bi-aspect-ratio', '.mc-tools [data-render-frame]'),   // 0.13 ORS4.44
  C('camera.floor-grid', 'camera', 'bi-grid-3x3', '.mc-tools [data-floor-grid]'),   // 0.13 ORS4.33
  C('camera.axes', 'camera', 'bi-plus-slash-minus', '.mc-tools [data-hide-axes]'),
  C('view.speed-meter', 'camera', 'bi-speedometer2', '.mc-tools [data-speed-meter]'),   // 0.13 MW.117
  C('camera.spin', 'camera', 'bi-arrow-repeat', '.mc-tools [data-spin]'),
  C('camera.split', 'camera', 'bi-window-split', '.mc-tools [data-split-views]'),
  C('camera.refpics', 'camera', 'bi-image', '.mc-tools [data-refpic-menu]'),   // 0.13 ORS4.40
  C('camera.trace-frames', 'camera', 'bi-film', A('trace-frames')),   // 0.16 MW.1363
  C('camera.hide-rest', 'camera', 'bi-box', '.mc-tools [data-hide-rest]'),
  C('camera.hidden-objects', 'camera', 'bi-eye', '.mc-tools [data-show-hidden]'),
  C('camera.scene-tabs', 'camera', 'bi-layout-three-columns', '.mc-tools [data-scene-tabs]', { label: 'ui.views.scene_tabs' }),   // 2026-12-10 (test-app-input): View-menu switches that had no command
  C('camera.pinned-sizes', 'camera', 'bi-rulers', '.mc-tools [data-pinned-sizes]', { label: 'ui.views.pinned_sizes' }),
  C('camera.pivot-marks', 'camera', 'bi-crosshair', '.mc-tools [data-pivot-marks]'),
  C('camera.height-pane', 'camera', 'bi-arrows-vertical', '.mc-tools [data-height-pane]'),
  // 0.7.1 MC-KEYS-META: what the arrow keys do (hidden buttons, ui.inc); Shift + an arrow pans
  ...[['left', 'ArrowLeft'], ['right', 'ArrowRight'], ['up', 'ArrowUp'], ['down', 'ArrowDown']].map(([d, k]) =>
    C('camera.nudge-' + d, 'camera', 'bi-arrow-' + d, A('nudge-' + d), { defKeys: ['Shift+' + k], keep: true, whileBusy: true, keyOnly: true })),

  // 0.8 D8.4: orbit on its own, so a style can put the axis locks and the orbit on different keys (the arrows are still the
  // defaults of aids.lock-*, which orbit when no tool is running); no default keys, never locks
  ...['left', 'right', 'up', 'down'].map((d) => C('camera.orbit-' + d, 'camera', 'bi-arrow-' + d + '-circle', A('orbit-' + d), { keep: true, whileBusy: true, keyOnly: true })),
  // MW.1692: a degree at a time (the step is a setting); held, the view keeps turning (fine-turn.js). English until a translation run adds the keys
  ...['left', 'right', 'up', 'down'].map((d) => C('camera.turn-' + d, 'camera', 'bi-chevron-' + d, A('turn-' + d), {
    defKeys: ['Alt+Arrow' + d[0].toUpperCase() + d.slice(1)], keep: true, whileBusy: true, keyOnly: true })),

  // 0.7 LC.21 (session print-07): the Beginner style's own commands (hidden buttons in ui.inc; beginner-mc.js does the work)
  ...[['box', 'bi-box'], ['cylinder', 'bi-database'], ['sphere', 'bi-circle-fill'], ['cone', 'bi-triangle'], ['roof', 'bi-house'],
    ['hole-box', 'bi-square-half'], ['hole-cylinder', 'bi-circle-half'], ['hole', 'bi-dash-square-dotted'], ['solid', 'bi-square-fill'],
    ['group', 'bi-collection'], ['align-left', 'bi-align-start'], ['align-centerx', 'bi-align-center'], ['align-right', 'bi-align-end'],
    ['align-front', 'bi-align-top'], ['align-centery', 'bi-align-middle'], ['align-back', 'bi-align-bottom'],
    ['align-bottom', 'bi-arrow-bar-down'], ['align-centerz', 'bi-distribute-vertical'], ['align-top', 'bi-arrow-bar-up'],
    ['distribute-x', 'bi-distribute-horizontal'], ['distribute-y', 'bi-distribute-horizontal'], ['distribute-z', 'bi-distribute-vertical'], ['drop', 'bi-download'],
    ['alignto', 'bi-pin-angle'], ['mirrorto', 'bi-symmetry-vertical'], ['stack-center', 'bi-stack'], ['stack-keep', 'bi-layers'], ['beside-left', 'bi-box-arrow-left'],
    ['beside-right', 'bi-box-arrow-right'], ['beside-front', 'bi-box-arrow-down-left'], ['beside-back', 'bi-box-arrow-up-right']]
    .map(([id, icon]) => C('beginner.' + id, 'beginner', icon, `.mc-tools [data-beginner="${id}"]`, { optional: true })),

  C('aids.snap', 'aids', 'bi-magnet', '[data-mc-toggle="snap"]'),
  C('aids.collide', 'aids', 'bi-bricks', '[data-mc-toggle="collide"]'),
  // 0.7.1 MC-KEYS-META: an arrow key locks an axis while a tool runs, else orbits that way (hidden buttons, ui.inc)
  ...[['red', 'ArrowRight', 'bi-arrow-right'], ['green', 'ArrowLeft', 'bi-arrow-left'], ['blue', 'ArrowUp', 'bi-arrow-up'], ['edge', 'ArrowDown', 'bi-arrow-down']].map(([a, k, icon]) =>
    C('aids.lock-' + a, 'aids', icon, A('lock-' + a), { defKeys: [k], keep: true, whileBusy: true, keyOnly: true })),

  // 0.7.1: the Mesh, Curve, UV, Sculpt, Shading, Animate and Render workspaces' toolbar buttons (WS_TOOLS); no keys of their own
  // here (each workspace keeps its own keys while it is open: ws-<id>.js keydown)
  ...WS_TOOLS.flatMap(([ws, groups]) => groups.flatMap(([, items]) => items.map(([n, icon]) => C(ws + '.' + n, ws, 'bi-' + icon, `.mc-tools [data-cmd="${ws}-${n}"]`)))),

  C('app.settings', 'app', 'bi-gear', '[data-settings-open]', { defKeys: ['Ctrl+,'], keyOnly: true }),
  C('app.palette', 'app', 'bi-search', '[data-palette-open]', { defKeys: ['Ctrl+K'], keyOnly: true }),
  C('app.help', 'app', 'bi-question-circle', '[data-help-open]', { defKeys: ['F1'], keyOnly: true }),
  C('app.about', 'app', 'bi-info-circle', '[data-about-open]', { keyOnly: true }),   // ABT.1: opens the shell's About dialog
];
export const GROUPS = ['file', 'export', 'draw', 'modify', 'organize', 'edit', 'camera', 'aids', 'app', 'beginner', ...WS_IDS];

// ModelCraft's own keys = the registry's (the push-pull key set; what the app does with no profile at all)
const DEFAULT_KEYS = Object.fromEntries(COMMANDS.filter((c) => c.defKeys.length && !c.fixed).map((c) => [c.id, c.defKeys.slice()]));
const CTRL_KEYS = Object.fromEntries(Object.entries(DEFAULT_KEYS).filter(([, k]) => k.every((x) => /^(Ctrl|F\d)/.test(x))));
// 0.7.1: Esc and the arrows, the same in every key set
const NAV_KEYS = Object.fromEntries(COMMANDS.filter((c) => (c.keep || c.essential) && c.defKeys.length).map((c) => [c.id, c.defKeys.slice()]));
// the modeler key set (modelcraft.js, settings.keys 'blender')
const MODELER_KEYS = {
  ...CTRL_KEYS, ...NAV_KEYS,
  'modify.select': ['W'], 'draw.line': ['L'], 'draw.rect': ['B'], 'draw.circle': ['C'], 'draw.polygon': ['N'], 'modify.push': ['E'],
  'modify.tape': ['T'], 'modify.dim': ['D'], 'modify.move': ['G'], 'modify.rotate': ['R'], 'modify.scale': ['S'],
  'camera.extents': ['Shift+C'], 'edit.select-all': ['A', 'Ctrl+A'], 'edit.hide': ['H'], 'edit.isolate': ['Shift+H'], 'edit.unhide-all': ['Alt+H'],
  'edit.duplicate': ['Shift+D', 'Ctrl+D'], 'organize.group': ['Ctrl+G'], 'organize.component': ['Ctrl+Shift+G'], 'camera.present': ['Shift+P'], 'camera.preview': ['Shift+W'],
};
/**
 * What each key set makes ModelCraft do by itself (modelcraft.js keydown): combo → command id, or '*' for a key the app
 * handles in its own way that no single command stands for (X deletes, Alt+A selects nothing, Home frames everything).
 * hooks().keepKey leaves these to the app while the style in use gives that key the same command.
 */
const keyset = (keys, extra = {}) => {
  const m = new Map(Object.entries(extra));
  for (const [id, ks] of Object.entries(keys)) for (const k of ks) if (!m.has(k)) m.set(k, id);
  return m;
};
export const KEYSETS = {
  sketchup: keyset(DEFAULT_KEYS),
  blender: keyset(MODELER_KEYS, { X: '*', 'Alt+A': '*', Home: '*' }),
};

const m = (label, items) => ({ label: 'input.m.' + label, items });
const EXPORTS = ['export.glb', 'export.gltf', 'export.dae', 'export.obj', 'export.stl', 'export.ply', 'export.wrl', 'export.amf', 'export.scad', 'export.bdf', 'export.fbx', 'export.fbx-z', 'export.usd', 'export.ifc', 'export.ifc43', 'export.step', 'export.iges', 'export.fcstd', 'export.sldprt', 'export.f3d', 'export.3dm', 'export.usd-exact', 'export.original', 'export.ifc-engine', 'export.storeys', 'export.massing', 'file.link-save-back', 'export.dwg', 'export.dxf'];
const IMAGES = ['export.view-svg', 'export.png', 'export.png2', 'export.four-views', 'export.pdf', 'export.print', 'export.print3d', 'export.render', 'export.video'];
const FLIPS = ['edit.flip-x', 'edit.flip-y', 'edit.flip-z', 'edit.flipcopy-x', 'edit.flipcopy-y', 'edit.flipcopy-z'];
const RECIPE_CMDS = ['edit.recipe-mirror', 'edit.recipe-array', 'edit.recipe-radial', 'edit.recipe-cut', 'edit.recipe-back'];   // 0.16 MW.1095
const VIEWS = ['camera.iso', 'camera.top', 'camera.front', 'camera.right', 'camera.back', 'camera.left', 'camera.bottom'];
const APP = ['app.settings', 'app.palette', 'app.help', 'app.about'];
// 0.7.1: a menu per workspace (its toolbar groups between separators), for the menu-bar styles
const WS_MENUS = WS_IDS.map((ws) => m('ws-' + ws, wsGroups(ws).flatMap((ids, i) => (i ? ['-', ...ids] : ids))));
// the Beginner style (0.7 LC.21): a ribbon tab of big buttons, then every other tool, small, by group
const rtab = (label, panels) => ({ label: 'input.m.' + label, panels: panels.map(([l, items, more]) => ({ label: 'input.m.' + l, items, ...(more ? { more } : {}) })) });
const B = (id) => 'beginner.' + id;
const BEGINNER_MAKE = [
  // owner 2026-12-13: the basic drawing, push/pull and solid tools belong on Make, front and center, not under More tools
  // (anything placed here drops out of More tools by itself: beginnerRest's `placed`)
  // owner 2026-12-13: every way to draw an arc in one dropdown under Arc (they leave More tools with it)
  ['b-draw', [...['draw.line', 'draw.rect', 'draw.circle', 'draw.polygon'].map((id) => ({ id, size: 'sm' })),
    { split: ['draw.arc', 'draw.arcc', 'draw.arc-3p', 'draw.arc-sce', 'draw.arc-sca', 'draw.arc-scl', 'draw.arc-sea', 'draw.arc-sed', 'draw.arc-ser',
      'draw.arc-cse', 'draw.arc-csa', 'draw.arc-csl'], size: 'sm' }]],
  ['b-modify', [{ id: 'modify.push', size: 'lg' }, ...['modify.faceangle', 'modify.follow', 'modify.offset', 'modify.paint', 'modify.scale-each'].map((id) => ({ id, size: 'sm' }))]],
  ['b-shapes', [B('box'), B('cylinder'), B('sphere'), B('cone'), B('roof')]],
  ['b-holes', [{ id: B('hole-box'), size: 'lg' }, { id: B('hole-cylinder'), size: 'lg' }, { id: B('hole'), size: 'sm' }, { id: B('solid'), size: 'sm' }]],
  ['b-arrange', [{ id: 'modify.select', size: 'lg' }, { id: 'modify.move', size: 'lg' }, { id: 'modify.rotate', size: 'lg' }, { id: 'modify.scale', size: 'lg' },
    // owner 2026-12-13: ONE large Align with every way to line up and spread out in its dropdown (it was three small splits); a menu split:
    // the button only opens the list (the owner: "Align with no action")
    { split: ['align-left', 'align-right', 'align-front', 'align-back', 'align-top', 'align-bottom', 'align-centerx', 'align-centery', 'align-centerz',
      'distribute-x', 'distribute-y', 'distribute-z'].map(B), size: 'lg', menu: { label: 'input.m.b-align' } }, { id: B('drop'), size: 'sm' },
    { id: B('alignto'), size: 'sm' }, { id: B('mirrorto'), size: 'sm' }, { split: [B('stack-center'), B('stack-keep')], size: 'sm' }, { split: [B('beside-right'), B('beside-left'), B('beside-front'), B('beside-back')], size: 'sm' }]],
  ['b-organize', ['organize.union', 'organize.subtract', 'organize.intersect', 'organize.trim', 'organize.split', 'organize.split-keep',
    'organize.separate', 'organize.combine', 'organize.shell', 'organize.stretch'].map((id) => ({ id, size: 'sm' }))],
  ['b-group', [{ id: B('group'), size: 'lg' }, { id: 'organize.explode', size: 'sm' }, { id: 'edit.delete', size: 'sm' }]],
  ['b-check', ['export.print3d']],
];
// 0.7.1: the workspaces' tools on their own tab: a group per workspace, the first tool of each toolbar group shown, the rest
// under the group's arrow
const BEGINNER_WS = WS_IDS.map((ws) => { const gs = wsGroups(ws); return ['ws-' + ws, gs.map((ids) => ({ id: ids[0], size: 'sm' })), gs.flatMap((ids) => ids.slice(1))]; });
const BEGINNER_FILE = ['file.new', 'file.open', 'file.open-no-points', 'file.save', 'file.saveas', 'file.close', '-', 'file.import', 'file.import-sketch', '-', ...EXPORTS, '-', ...IMAGES, '-', 'file.model-info', 'file.preferences', '-', ...APP];
const BEGINNER_VIEW = [['b-camera', ['camera.orbit', 'camera.pan', 'camera.zoom', 'camera.extents']], ['b-views', [...VIEWS, 'camera.persp'].map((id) => ({ id, size: 'sm' }))]];
function beginnerRest() {
  // FX.750: the Export items stay in the File menu AND get their own panel (b-export) so a ribbon layout, which has no such menu, carries them
  const placed = new Set([...BEGINNER_FILE.filter((id) => !String(id).startsWith('export.')), ...[...BEGINNER_MAKE, ...BEGINNER_VIEW].flatMap(([, items]) => items.flatMap((it) => (typeof it === 'string' ? [it] : it.split || [it.id])))]);
  const rest = COMMANDS.filter((c) => !c.keyOnly && !c.optional && !placed.has(c.id));
  return ['draw', 'modify', 'organize', 'edit', 'camera', 'aids', 'export'].map((g) => {
    const ids = rest.filter((c) => c.group === g).map((c) => c.id);
    if (g === 'edit') { const at = ids.lastIndexOf('edit.flipcopy-z'); ids.splice(at < 0 ? ids.length : at + 1, 0, B('mirrorto')); }   // beside Flip and Flipped copy
    return g === 'export' ? ['b-export', ids.slice(0, 3).map((id) => ({ id, size: 'sm' })), ids.slice(3)]   // the rest under the panel's arrow
      : ['b-' + g, ids.map((id) => ({ id, size: 'sm' }))];
  }).filter(([, items]) => items.length);
}

// 0.9 RH.1 (2026-11-09): the Rhino key set. Rhino is driven from a command line, so single letters are NOT bound: they start typing a
// command (the profile has commandLine: true). Only keys the program itself gives are bound here; a key without a ModelCraft command is left out.
const RHINO_KEYS = {
  ...CTRL_KEYS, ...NAV_KEYS,
  'organize.group': ['Ctrl+G'], 'organize.explode': ['Ctrl+Shift+G'], 'edit.hide': ['Ctrl+H'], 'edit.unhide-all': ['Ctrl+Alt+H'],
  'aids.snap': ['F9'], 'camera.views4': ['Ctrl+M'], 'camera.extents': ['Ctrl+Shift+E'],
};
// Rhino's own command names → the ModelCraft command that does the closest thing (at most 4 words each, 16 characters)
const RHINO_TYPED = {
  'file.new': ['New'], 'file.open': ['Open'], 'file.save': ['Save'], 'file.saveas': ['SaveAs'], 'file.import': ['Import'], 'file.preferences': ['Options'],
  'edit.undo': ['Undo'], 'edit.redo': ['Redo'], 'edit.copy': ['Copy'], 'edit.cut': ['Cut'], 'edit.paste': ['Paste'], 'edit.duplicate': ['Duplicate'],
  'edit.delete': ['Delete', 'Erase'], 'edit.hide': ['Hide'], 'edit.unhide-all': ['Show', 'ShowAll'], 'edit.isolate': ['Isolate'],
  'edit.select-all': ['SelAll'], 'edit.select-none': ['SelNone', 'Unselect'],
  // i18n-ignore: command-search keywords: English words matched against what a person types, not shown
  'draw.shapes': ['Shapes', 'Shapes shelf', 'Ready shapes', 'Primitives', 'Box', 'Cylinder', 'Sphere', 'Cone', 'Insert shape', 'Library of shapes'], 'draw.freehand': ['Freehand', 'Sketch', 'Scribble', 'Pencil', 'Draw by hand', 'Sketch curve'], 'draw.line': ['Line', 'Polyline'], 'draw.rect': ['Rectangle'], 'draw.circle': ['Circle'], 'draw.arc': ['Arc'], 'draw.polygon': ['Polygon'], 'draw.curve': ['Curve', 'InterpCrv'], 'draw.text3d': ['Text'], 'draw.picture-solid': ['Lithophane', 'Relief', 'Photo'], 'draw.picture-frame': ['Picture frame', 'Frame', 'Moulding', 'Photo frame'], 'draw.vase': ['Vase', 'Pot', 'Planter', 'Lamp shade', 'Lampshade', 'Night light', 'Lamp'], 'edit.scatter-copies': ['Scatter', 'Spread', 'Random copies', 'Sunflower', 'Spiral', 'Phyllotaxis', 'Distribute', 'Seed'], 'view.float': ['Float view', 'Second view', 'New window', 'Second monitor', 'Another screen', 'Viewport'], 'view.speed-meter': ['FPS', 'Frame rate', 'Speed', 'Performance', 'Slow', 'Graphics memory', 'Meter'],
  // i18n-ignore: command-search keywords: English words matched against what a person types, not shown
  'export.four-views': ['Four views', 'Views', 'Elevations', 'Front right top', 'Design review', 'Picture', 'Sheet', 'Orthographic'], 'organize.model-report': ['Model report', 'Report', 'Quantities', 'Areas', 'Volumes', 'Totals by tag', 'Totals by material', 'Component count', 'Schedule', 'CSV'], 'organize.cut-list': ['Cut list', 'Lumber', 'Board feet', 'Parts list', 'Shopping list', 'Boards', 'Bill of materials'], 'organize.variables': ['Variables', 'Parameters', 'Named sizes', 'Values', 'Formulas'], 'edit.select-near': ['Near', 'Nearby', 'Close', 'Close to', 'Within a distance', 'Neighbors', 'Clearance', 'Find nearby'], 'edit.select-similar-solids': ['Similar', 'Alike', 'Same shape', 'Same size', 'Select by size', 'Look-alike', 'Duplicates'], 'edit.channel': ['Channel', 'Tunnel', 'Cable', 'Wire', 'Lead', 'Duct', 'Hole along a path'], 'print.support-rib': ['Support', 'Rib', 'Break-off', 'Breakaway', 'Tilted', 'On edge', 'Lean', 'Support rib'], 'print.flexi-links': ['Flexi', 'Articulated', 'Links', 'Chain', 'Print in place', 'Hinge', 'Snake'], 'edit.game-set': ['Game', 'Game engine', 'Level of detail', 'LOD', 'Collision', 'Reduce', 'Low poly'], 'edit.round-corner': ['Round corner', 'Fillet', 'Chamfer', 'Bevel', 'Round edge', 'Rounded corner'], 'edit.punch': ['Punch', 'Stamp', 'Cut through', 'Cookie cutter', 'Die'], 'edit.swept-solid': ['Sweep', 'Swept volume', 'Slide', 'Turn', 'Swing', 'Clearance', 'Space it passes through'], 'edit.mold': ['Mold', 'Mould', 'Cast', 'Casting', 'Silicone', 'Pour', 'Sprue', 'Vent', 'Two-part mold', 'Pouring frame'], 'edit.woodjoint': ['Joint', 'Joinery', 'Mortise', 'Tenon', 'Housing', 'Dado', 'Rebate', 'Rabbet', 'Wood joint'], 'edit.block-build': ['Blocks', 'Bricks', 'Cubes', 'Voxel', 'Pixel', 'Studs', 'Toy bricks', 'Build from blocks'], 'edit.wrap': ['Wrap', 'Hull', 'Convex', 'Envelope', 'Bounding box', 'Shrink'], 'draw.tool-tray': ['Tool tray', 'Tool insert', 'Insert', 'Pocket', 'Shadow board', 'Drawer', 'Organizer', 'Holder'], 'draw.grid-bin': ['Bin', 'Baseplate', 'Storage', 'Grid', 'Gridfinity', 'Drawer'],
  'modify.move': ['Move'], 'modify.rotate': ['Rotate'], 'modify.scale': ['Scale'], 'modify.offset': ['Offset'], 'modify.push': ['Extrude', 'PushPull', 'ExtrudeSrf'],
  'modify.tape': ['Distance', 'Length'], 'modify.protractor': ['Angle'], 'modify.dim': ['Dim', 'DimAligned'], 'modify.leader': ['Leader', 'MLeader'], 'modify.select': ['Select'], 'modify.paint': ['Paint'],
  'organize.group': ['Group'], 'organize.explode': ['Ungroup', 'Explode'], 'organize.union': ['BooleanUnion'], 'organize.subtract': ['BooleanDiff'], 'organize.intersect': ['BooleanInter'], 'organize.trim': ['Trim solids', 'BooleanTrim'], 'organize.stretch': ['Stretch', 'Stretch solid', 'Lengthen', 'Shorten', 'Repeat section'], 'organize.split': ['BooleanSplit', 'Split solids'], 'organize.shell': ['Outer shell', 'Shell'],   // i18n-ignore: command-search keywords, matched against typing, not shown
  'beginner.box': ['Box'], 'beginner.sphere': ['Sphere'], 'beginner.cylinder': ['Cylinder'], 'beginner.cone': ['Cone'],
  'camera.orbit': ['RotateView', 'Orbit'], 'camera.pan': ['Pan'], 'camera.zoom': ['Zoom'], 'camera.extents': ['ZoomExtents', 'ZE'],
  'camera.top': ['Top'], 'camera.front': ['Front'], 'camera.right': ['Right'], 'camera.left': ['Left'], 'camera.back': ['Back'], 'camera.bottom': ['Bottom'], 'camera.persp': ['Perspective'],
  'camera.views4': ['4View', 'Maximize'], 'aids.snap': ['Snap', 'Osnap'], 'app.help': ['Help'],
};

export const STYLES = {
  modelcraft: {
    format: 'cadcraft-input', version: 1, id: 'modelcraft', name: 'input.style.modelcraft', builtin: true, layout: 'toolbar',
    keys: DEFAULT_KEYS,
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle', 'right'], orbit3d: null },   // null: middle orbits, Shift + middle pans, right = the context menu (0.7.1)
  },
  pushpull: {
    format: 'cadcraft-input', version: 1, id: 'pushpull', name: 'input.style.pushpull', builtin: true, layout: 'menubar',
    menus: [
      m('file', ['file.new', 'file.open', 'file.open-no-points', 'file.save', 'file.saveas', 'file.close', '-', 'file.import', 'file.import-sketch', '-', ...EXPORTS, '-', ...IMAGES, '-', 'file.model-info', 'file.preferences', '-', ...APP]),
      m('edit', ['edit.undo', 'edit.redo', 'edit.repeat-last', 'edit.restore-point-save', 'edit.restore-points', 'edit.revert-saved', '-', 'edit.cut', 'edit.copy', 'edit.paste', 'edit.paste-in-place', 'edit.duplicate', 'edit.scatter-copies', 'edit.game-set', 'edit.delete', '-', 'edit.select-all', 'edit.select-none', 'edit.select-same-look', 'edit.select-similar-solids', 'edit.select-sharp-edges', 'edit.select-near', '-', 'edit.my-objects', '-', 'edit.hide', 'edit.isolate', 'edit.unhide-all', 'edit.invert-hidden', 'edit.soften-edges', 'edit.weld-edges', 'edit.explode-curve', 'edit.delete-guides', 'edit.frame-face', 'edit.frame-reset', '-', 'organize.component', 'organize.group', 'organize.explode', 'organize.separate', 'organize.combine', 'organize.furnish', '-', 'edit.intersect-model', 'edit.intersect-sel']),
      m('view', ['camera.present', 'camera.preview', 'camera.level', '-', 'camera.xray', 'camera.hide-rest', 'camera.hidden-objects', 'camera.soft-dashed', 'camera.scene-tabs', 'camera.pinned-sizes', 'camera.pivot-marks', 'camera.height-pane', 'camera.floor-grid', 'camera.render-frame', 'view.speed-meter', 'camera.axes', 'camera.spin', 'camera.split', 'camera.refpics', 'camera.trace-frames', '-', 'camera.sec-planes', 'camera.sec-cuts', '-', 'camera.timeline', 'camera.vr', 'camera.ar', 'camera.guide', '-', 'export.live', 'export.live-window']),
      m('camera', ['camera.orbit', 'camera.pan', 'camera.zoom', 'camera.extents', '-', ...VIEWS, '-', 'camera.persp', 'camera.views4', 'view.float', 'camera.match-photo', 'camera.stereo']),
      m('draw', ['draw.line', 'draw.arc', 'draw.arcc', 'draw.arc-3p', 'draw.arc-sce', 'draw.arc-sca', 'draw.arc-scl', 'draw.arc-sea', 'draw.arc-sed', 'draw.arc-ser', 'draw.arc-cse', 'draw.arc-csa', 'draw.arc-csl', 'draw.curve', 'draw.freehand', 'draw.shapes', '-', 'draw.rect', 'draw.circle', 'draw.polygon']),
      m('tools', ['modify.select', 'modify.erase', 'modify.paint', '-', 'modify.move', 'modify.push', 'modify.rotate', 'modify.follow', 'modify.scale', 'modify.scale-by', 'modify.scale-each', 'modify.offset', 'modify.divide', 'modify.loopcut', 'modify.faceangle', '-', 'organize.union', 'organize.subtract', 'organize.intersect', 'organize.trim', 'organize.split', 'organize.split-keep', 'organize.shell', 'organize.stretch', 'edit.round-corner', 'edit.punch', 'edit.channel', 'edit.mold', 'edit.woodjoint', 'edit.swept-solid', 'print.support-rib', 'print.flexi-links', '-', ...FLIPS, '-', ...RECIPE_CMDS, '-', 'modify.tape', 'modify.dim', 'modify.leader', 'modify.protractor', 'draw.text3d', 'draw.picture-solid', 'draw.vase', 'draw.grow-broadleaf', 'draw.grow-conifer', 'draw.grow-shrub', 'draw.grow-palm', 'draw.grow-vine', 'draw.grow-fur', 'draw.grow-lawn', 'draw.grow-meadow', 'draw.grow-reeds', 'draw.picture-frame', 'draw.grid-bin', 'draw.tool-tray', 'edit.axes-place', 'edit.axes-face', 'edit.axes-reset', '-', 'camera.section', 'camera.sectionbox', '-', 'organize.cut-list', 'organize.variables', 'organize.model-report', '-', 'edit.contours', 'edit.wrap', 'edit.inflate', 'edit.block-build', 'edit.terrain-contours', 'edit.terrain-grid', 'edit.map-under', 'edit.sculpt']),
      ...WS_MENUS,   // 0.7.1
      m('window', ['aids.snap', 'aids.collide', '-', 'edit.keys-pushpull', 'edit.keys-modeler']),
    ],
    bar: ['modify.select', 'modify.erase', 'modify.paint', '-', 'draw.line', 'draw.arc', 'draw.rect', 'draw.circle', '-', 'modify.push', 'modify.move', 'modify.rotate', 'modify.scale', 'modify.offset', '-', 'modify.tape', 'modify.dim', '-', 'camera.orbit', 'camera.pan', 'camera.zoom', 'camera.extents', '-', 'edit.undo', 'edit.redo'],
    keys: { ...DEFAULT_KEYS },
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle', 'right'], orbit3d: { left: 'none', middle: 'orbit', right: 'menu' } },   // 0.7.1: right was pan
  },
  modeler: {
    format: 'cadcraft-input', version: 1, id: 'modeler', name: 'input.style.modeler', builtin: true, layout: 'menubar',
    menus: [
      m('file', ['file.new', 'file.open', 'file.open-no-points', 'file.save', 'file.saveas', 'file.close', '-', 'file.import', 'file.import-sketch', '-', ...EXPORTS, '-', ...IMAGES, '-', 'file.model-info', 'file.preferences', '-', ...APP]),
      m('edit', ['edit.undo', 'edit.redo', 'edit.repeat-last', 'edit.restore-point-save', 'edit.restore-points', 'edit.revert-saved', '-', 'edit.cut', 'edit.copy', 'edit.paste', 'edit.paste-in-place', '-', 'edit.my-objects', '-', 'aids.snap', 'aids.collide', '-', 'edit.keys-pushpull', 'edit.keys-modeler']),
      m('view', ['camera.orbit', 'camera.pan', 'camera.zoom', 'camera.extents', '-', ...VIEWS, '-', 'camera.persp', 'camera.views4', 'view.float', 'camera.match-photo', 'camera.stereo', 'camera.present', 'camera.preview', 'camera.level', '-', 'camera.xray', 'camera.hide-rest', 'camera.hidden-objects', 'camera.soft-dashed', 'camera.scene-tabs', 'camera.pinned-sizes', 'camera.pivot-marks', 'camera.height-pane', 'camera.floor-grid', 'camera.render-frame', 'view.speed-meter', 'camera.axes', 'camera.spin', 'camera.split', 'camera.refpics', 'camera.trace-frames', '-', 'camera.sec-planes', 'camera.sec-cuts', '-', 'camera.timeline', 'camera.vr', 'camera.ar', 'camera.guide', '-', 'export.live', 'export.live-window']),
      m('select', ['modify.select', 'edit.select-all', 'edit.select-none', 'edit.select-same-look', 'edit.select-similar-solids', 'edit.select-sharp-edges', 'edit.select-near', '-', 'edit.hide', 'edit.isolate', 'edit.unhide-all', 'edit.invert-hidden', 'edit.soften-edges', 'edit.weld-edges', 'edit.explode-curve', '-', 'edit.delete-guides']),
      m('add', ['draw.line', 'draw.arc', 'draw.arcc', 'draw.arc-3p', 'draw.arc-sce', 'draw.arc-sca', 'draw.arc-scl', 'draw.arc-sea', 'draw.arc-sed', 'draw.arc-ser', 'draw.arc-cse', 'draw.arc-csa', 'draw.arc-csl', 'draw.curve', 'draw.freehand', 'draw.shapes', 'draw.rect', 'draw.circle', 'draw.polygon', 'draw.text3d', 'draw.picture-solid', 'draw.picture-frame', 'draw.vase', 'draw.grow-broadleaf', 'draw.grow-conifer', 'draw.grow-shrub', 'draw.grow-palm', 'draw.grow-vine', 'draw.grow-fur', 'draw.grow-lawn', 'draw.grow-meadow', 'draw.grow-reeds', 'draw.grid-bin', 'draw.tool-tray', '-', 'modify.tape', 'modify.protractor', 'modify.dim', 'modify.leader', 'camera.section', 'camera.sectionbox']),
      m('object', ['modify.move', 'modify.rotate', 'modify.scale', 'modify.scale-by', 'modify.scale-each', '-', 'edit.duplicate', 'edit.scatter-copies', 'edit.game-set', 'edit.delete', '-', ...FLIPS, '-', ...RECIPE_CMDS, '-', 'organize.group', 'organize.component', 'organize.explode', 'organize.separate', 'organize.combine', 'organize.furnish', '-', 'organize.union', 'organize.subtract', 'organize.intersect', 'organize.trim', 'organize.split', 'organize.split-keep', 'organize.shell', 'organize.stretch', 'edit.round-corner', 'edit.punch', 'edit.channel', 'edit.mold', 'edit.woodjoint', 'edit.swept-solid', 'print.support-rib', 'print.flexi-links', '-', 'edit.axes-place', 'edit.axes-face', 'edit.axes-reset', 'edit.frame-face', 'edit.frame-reset', '-', 'organize.cut-list', 'organize.variables', 'organize.model-report']),
      m('mesh', ['modify.push', 'modify.follow', 'modify.offset', 'modify.divide', 'modify.loopcut', 'modify.faceangle', 'modify.erase', 'modify.paint', '-', 'edit.intersect-model', 'edit.intersect-sel', '-', 'edit.contours', 'edit.wrap', 'edit.inflate', 'edit.block-build', 'edit.terrain-contours', 'edit.terrain-grid', 'edit.map-under', 'edit.sculpt']),
      ...WS_MENUS,   // 0.7.1
    ],
    bar: ['modify.select', 'modify.move', 'modify.rotate', 'modify.scale', '-', 'modify.push', 'draw.line', 'draw.rect', 'draw.circle', '-', 'modify.tape', 'modify.dim', '-', 'camera.orbit', 'camera.pan', 'camera.zoom', 'camera.extents', '-', 'edit.undo', 'edit.redo'],
    labels: { 'modify.move': 'input.lbl.modeler.move', 'modify.push': 'input.lbl.modeler.push', 'modify.divide': 'input.lbl.modeler.divide' },
    keys: MODELER_KEYS,
    // the middle button orbits (Shift + middle pans, Ctrl + middle zooms); the right button cancels a running tool, else
    // opens the context menu (0.7.1; it did nothing)
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle'], orbit3d: { left: 'none', middle: 'orbit', right: 'menu' } },
  },
  // 0.9 RH.1: for people who model from a command line (see RHINO_KEYS); the app's own toolbar stays, the Rhino layout brings the menus
  rhino: {
    format: 'cadcraft-input', version: 1, id: 'rhino', name: 'input.style.rhino', builtin: true, layout: 'toolbar', commandLine: true,
    keys: RHINO_KEYS, typed: Object.fromEntries(Object.entries(RHINO_TYPED).map(([id, w]) => [id, w.map((x) => x.toUpperCase())])),
    // the right button turns the view (Shift pans, the wheel zooms); the middle button pans
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle', 'right'], orbit3d: { left: 'none', middle: 'pan', right: 'orbit' } },
  },
  beginner: {
    format: 'cadcraft-input', version: 1, id: 'beginner', name: 'input.style.beginner', builtin: true, layout: 'ribbon',
    menus: [m('file', BEGINNER_FILE)],
    quick: ['file.new', 'file.open', 'file.save', 'edit.undo', 'edit.redo'],
    tabs: [rtab('b-make', BEGINNER_MAKE), rtab('b-view', BEGINNER_VIEW), rtab('b-more', beginnerRest()), rtab('b-workspaces', BEGINNER_WS)],
    keys: { ...DEFAULT_KEYS },
    // the right button orbits and the middle pans, as most beginner 3D tools do; the wheel zooms
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle', 'right'], orbit3d: { left: 'none', middle: 'pan', right: 'orbit' } },
  },
};
export const STYLE_ORDER = ['modelcraft', 'pushpull', 'modeler', 'rhino', 'beginner'];

/** IP.4: each style's family. Push-pull is the menu-bar member; Modeler has no counterpart in the other apps (no family:
 *  "Use this style in every app" is off for it). */
export const FAMILY = { modelcraft: 'own', pushpull: 'menus' };   // Beginner (0.7 LC.21) has no counterpart in the other apps either
export const STORE = 'modelcraft.input';
/** 0.7.1 MC-RIGHTCLICK-MENU: the 3D view has a context menu, so 'menu' is a mouse action here. */
export const MOUSE_MENU = true;

/** The key set (settings.keys) a style stands for: Modeler and the person's styles built on it → 'blender'. */
export function keySetOf(profile) {
  if (!profile) return 'sketchup';
  return (profile.builtin ? profile.id : profile.base) === 'modeler' ? 'blender' : 'sketchup';
}

/**
 * The page side the shell asks for (app-input-ui.js). modelcraft.js sets window.ccInputHooks = { status, busy } and
 * window.modelcraft.syncKeyStyle (the old Keys setting follows the style in use).
 */
export function hooks({ t } = {}) {
  // MW.363: the words other programs use for these commands (palette-words.json; command id → words) for Find a command
  fetch(new URL('./palette-words.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).then((m) => { if (m && window.ccPalette) window.ccPalette.setWords(m); }).catch(() => {});
  const norm = (k) => String(k);
  const held = heldClass(location.search);   // MW.1350: opened by a class link; MW.1685: or the host file says so
  return {
    // the style this window keeps (nothing about styles is stored while it does), else the way to hand the link out
    hold: held ? { style: held, note: 'mc.class.held', text: globalThis.ccHost?.fromHost?.() ? globalThis.ccHost.note() : null } : null,
    // MW.1685: the whole settings file, the one a host file's "profile" names
    exportSettings: globalThis.ccHost ? { label: () => settingsFile.label(t), build: (style) => settingsFile.build({ settings: window.modelcraft?.settings, style, storage: localStorage }) } : null,
    classLink: held ? null : { url: () => classUrl(location.href), button: 'mc.class.copy', done: 'mc.class.copied', failed: 'mc.class.failed' },
    toolbar: () => document.querySelector('body > main > .mc-tools'),
    // a key the app's own key set handles, given the same command by the style in use: the app does it (its context
    // keys included); anything else goes through the style
    keepKey(combo) {
      // 0.15 FX.1271: a digit (or Shift+digit: * and ( start a calculation) while what was just made can still be adjusted by typing
      // (a dimension just placed, a push/pull just finished, a copy just placed) goes to the value box, not to a docked command line
      if (/^(Shift\+)?[0-9]$/.test(combo) && window.modelcraft?.tools?.canType?.()) return true;
      const p = window.ccInput?.current();
      if (!p) return false;
      const set = KEYSETS[keySetOf(p)];
      const id = set.get(norm(combo));
      if (!id) return false;
      if (id === '*') return true;
      return (p.keys?.[id] || []).includes(combo);
    },
    // 0.7 LC.21: the Beginner style's own commands are hidden buttons (data-input-only): hidden is not "off" for them
    why(cmd, b, generic) {
      if (cmd.id === 'app.about' && !b && document.querySelector('[data-about]')) return '';   // ABT.1: the shell's About button exists only inside the Help panel; the event opens the same dialog
      if (b && b.hasAttribute('data-input-only') && !b.disabled && b.getAttribute('aria-disabled') !== 'true') return '';
      // 0.7.1: a workspace's tool while that workspace is closed: say which one to open
      const g = b?.closest('[data-workspace-group]');
      if (g?.hidden && t) return t('input.why.ws', { ws: t('input.grp.' + g.dataset.workspaceGroup) });
      return generic(cmd, b);
    },
    async prepare(cmd) {
      if (cmd.id === 'app.about' && !document.querySelector('[data-about-open]')) window.dispatchEvent(new CustomEvent('cc-about-open'));   // ABT.1
      return '';
    },
    mouse(mm) {
      setMouse(mm);
      queueMicrotask(() => window.modelcraft?.syncKeyStyle?.());   // the style in use decides the key set
    },
  };
}
