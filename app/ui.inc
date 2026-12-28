<?php
// SPDX-License-Identifier: Apache-2.0
/**
 * ModelCraft UI (rendered inside app-shell.inc; $app, $__area, $__build and $__manifest are set).
 * Server-rendered: toolbar, panels, value box and status bar. modelcraft.js runs the model.
 * Models open and save on this computer; nothing here posts anywhere.
 *
 *   top     toolbar (role=toolbar, a direct child of <main> so the screen modes hide it)
 *   left    outliner (groups and components in the model) · component definitions
 *   stage   the 3D view (WebGL canvas + a 2D overlay for inference markers and previews)
 *   right   entity info · style (shaded / hidden line / wireframe / x-ray, edges, shadows + sun) · scenes
 *   under   the animation timeline (0.6 LC.10; hidden until Views › Timeline)
 *   bottom  status: inference tip, messages, the value box (Length / Distance / …), Snap and Collide, units
 * Titles and hints show the SketchUp-style keys; modelcraft.js rewrites them when Settings › Controls is
 * Blender style (data-keys-* marks what it rewrites).
 */
Lang::use($__build); echo Lang::bootTag();   // language files (docs/LANG.md); harmless once app-shell.inc does it
/** Lang::e() text whose fills are trusted markup (<kbd>): the text is escaped, then each fill put in. */
$__lx = static function (string $key, array $html): string {
    $mark = [];
    foreach (array_keys($html) as $i => $k) $mark[$k] = "\u{E000}" . $i . "\u{E001}";
    return strtr(Lang::e($key, $mark), array_combine(array_values($mark), array_values($html)));
};
// "Massing to BimCraft" (0.10 BK.44): sent in a new tab only where BimCraft is open in this area and the build it runs here takes
// a building mass (manifest "accepts": ["mass"], as CivilCraft's "Develop in BimCraft" asks); else the dialog saves the IFC file.
$__bim = Catalog::app('bimcraft');
$__bimBuild = $__bim && Catalog::openIn($__bim, $__area['key']) ? AppBuilds::resolve($__bim['slug'], $__area['key']) : null;
$__bimUrl = $__bimBuild && in_array('mass', $__bimBuild['manifest']['accepts'] ?? [], true) ? $__area['path'] . '/' . $__bim['slug'] : '';
$__tools = [
    'File' => [   // i18n-ignore: the group's key (its aria-label, which the shell's toolbar arrangement saves); the visible name is ui.tb.group.*
        ['act', 'new', 'file-earmark-plus', Lang::t('ui.tool.new'), Lang::t('ui.tool.new.title')],
        ['act', 'open', 'folder2-open', Lang::t('ui.tool.open'), Lang::t('ui.tool.open.title')],
        ['act', 'save', 'download', Lang::t('ui.tool.save'), Lang::t('ui.tool.save.title')],
        ['act', 'saveas', 'file-earmark-arrow-down', Lang::t('usd.save_as'), Lang::t('usd.save_as.title')],
        ['act', 'close', 'x-square', Lang::t('ui.tool.close'), Lang::t('ui.tool.close.title')],   // 0.12 FX.666 (m-1711)
        ['act', 'import', 'box-arrow-in-down', Lang::t('ui.tool.import'), Lang::t('ui.tool.import.title')],
        ['act', 'import-sketch', 'camera', Lang::t('ui.tool.import_sketch'), Lang::t('ui.tool.import_sketch.title')],   // 0.8 EG.36 (round 3)
    ],
    'Draw' => [   // i18n-ignore: group key
        ['tool', 'line', 'slash-lg', Lang::t('ui.tool.line'), Lang::t('ui.tool.line.title')],
        ['tool', 'rect', 'square', Lang::t('ui.tool.rect'), Lang::t('ui.tool.rect.title')],
        ['tool', 'circle', 'circle', Lang::t('ui.tool.circle'), Lang::t('ui.tool.circle.title')],
        ['tool', 'polygon', 'hexagon', Lang::t('ui.tool.polygon'), Lang::t('ui.tool.polygon.title')],
        ['tool', 'arc', 'bezier2', Lang::t('ui.tool.arc'), Lang::t('ui.tool.arc.title')],
        ['tool', 'arcc', 'pie-chart', Lang::t('ui.tool.arcc'), Lang::t('ui.tool.arcc.title')],
        ['tool', 'curve', 'bezier', Lang::t('ui.tool.curve'), Lang::t('ui.tool.curve.title')],
        ['tool', 'freehand', 'pencil', Lang::t('ui.tool.freehand'), Lang::t('ui.tool.freehand.title')],   // 0.14 MW.347
        ['tool', 'shapes', 'shapes', Lang::t('ui.tool.shapes'), Lang::t('ui.tool.shapes.title')],   // 0.14 MW.445
        ['act', 'text3d', 'fonts', Lang::t('ui.tool.text3d'), Lang::t('ui.tool.text3d.title')],
        ['act', 'picture-solid', 'image', Lang::t('pic.open'), Lang::t('pic.open.title')],   // 0.13 MW.95
        ['act', 'vase', 'cup', Lang::t('vase.open'), Lang::t('vase.open.title')],   // 0.13 MW.101
        ['act', 'picture-frame', 'aspect-ratio', Lang::t('frame.open'), Lang::t('frame.open.title')],   // 0.14 MW.463
        ['act', 'grid-bin', 'grid', Lang::t('gridbin.open'), Lang::t('gridbin.open.title')],   // 0.13 MW.102
        ['act', 'tool-tray', 'grid', Lang::t('tooltray.menu'), Lang::t('tooltray.menu.title')],   // 0.16 MW.1532
        ['act', 'inflate', 'balloon', Lang::t('ui.tool.inflate'), Lang::t('ui.tool.inflate.title')],   // 0.13 MW.84
    ],
    'Modify' => [   // i18n-ignore: group key
        ['tool', 'select', 'cursor', Lang::t('ui.tool.select'), Lang::t('ui.tool.select.title')],
        ['tool', 'push', 'box-arrow-up', Lang::t('ui.tool.push'), Lang::t('ui.tool.push.title')],
        ['tool', 'follow', 'arrow-90deg-up', Lang::t('ui.tool.follow'), Lang::t('ui.tool.follow.title')],
        ['tool', 'paint', 'paint-bucket', Lang::t('ui.tool.paint'), Lang::t('ui.tool.paint.title')],
        ['tool', 'offset', 'bounding-box', Lang::t('ui.tool.offset'), Lang::t('ui.tool.offset.title')],
        ['tool', 'divide', 'distribute-horizontal', Lang::t('ui.tool.divide'), Lang::t('ui.tool.divide.title')],
        ['tool', 'loopcut', 'distribute-vertical', Lang::t('ui.tool.loopcut'), Lang::t('ui.tool.loopcut.title')],   // DC.118
        ['tool', 'faceangle', 'triangle', Lang::t('ui.tool.faceangle'), Lang::t('ui.tool.faceangle.title')],   // 0.14 MW.505
        ['tool', 'move', 'arrows-move', Lang::t('ui.tool.move'), Lang::t('ui.tool.move.title')],
        ['tool', 'rotate', 'arrow-repeat', Lang::t('ui.tool.rotate'), Lang::t('ui.tool.rotate.title')],
        ['tool', 'scale', 'arrows-angle-expand', Lang::t('ui.tool.scale'), Lang::t('ui.tool.scale.title')],
        ['act', 'scale-by', 'aspect-ratio', Lang::t('sx.scale.open'), Lang::t('sx.scale.open.title')],   // 0.8 SU.934
        ['act', 'scatter-copies', 'grid-3x3-gap', Lang::t('scatter.copies.open'), Lang::t('scatter.copies.open.title')],   // 0.13 MW.116
        ['act', 'game-set', 'controller', Lang::t('gs.open'), Lang::t('gs.open.title')],   // 0.14 MW.149
        ['act', 'scale-each', 'aspect-ratio', Lang::t('sx.each.open'), Lang::t('sx.each.open.title')],   // 0.13 MW.66
        ['act', 'wrap', 'bounding-box-circles', Lang::t('wrap.open'), Lang::t('wrap.open.title')],   // 0.13 MW.105
        ['tool', 'erase', 'eraser', Lang::t('ui.tool.erase'), Lang::t('ui.tool.erase.title')],
        ['tool', 'tape', 'rulers', Lang::t('ui.tool.tape'), Lang::t('ui.tool.tape.title')],
        ['tool', 'protractor', 'compass', Lang::t('ui.tool.protractor'), Lang::t('ui.tool.protractor.title')],
        ['tool', 'dim', 'arrow-left-right', Lang::t('ui.tool.dim'), Lang::t('ui.tool.dim.title')],
        ['tool', 'leader', 'chat-left-text', Lang::t('ui.tool.leader'), Lang::t('ui.tool.leader.title')],
    ],
    'Organize' => [   // i18n-ignore: group key
        ['act', 'component', 'boxes', Lang::t('ui.tool.component'), Lang::t('ui.tool.component.title')],
        ['act', 'group', 'collection', Lang::t('ui.tool.group'), Lang::t('ui.tool.group.title')],
        ['act', 'furnish', 'lamp', Lang::t('ui.tool.furnish'), Lang::t('ui.tool.furnish.title')],   // 0.8 EG.60 (round 3)
        ['act', 'explode', 'grid-3x3-gap', Lang::t('ui.tool.explode'), Lang::t('ui.tool.explode.title')],
    ],
    'Edit' => [   // i18n-ignore: group key
        ['act', 'undo', 'arrow-counterclockwise', Lang::t('ui.tool.undo'), Lang::t('ui.tool.undo.title')],
        ['act', 'redo', 'arrow-clockwise', Lang::t('ui.tool.redo'), Lang::t('ui.tool.redo.title')],
        ['act', 'copy', 'copy', Lang::t('ui.tool.copy'), Lang::t('ui.tool.copy.title')],
        ['act', 'paste', 'clipboard-plus', Lang::t('ui.tool.paste'), Lang::t('ui.tool.paste.title')],
    ],
    'Camera' => [   // i18n-ignore: group key
        ['tool', 'orbit', 'arrow-clockwise', Lang::t('ui.tool.orbit'), Lang::t('ui.tool.orbit.title')],
        ['tool', 'pan', 'arrows-move', Lang::t('ui.tool.pan'), Lang::t('ui.tool.pan.title')],
        ['tool', 'zoom', 'zoom-in', Lang::t('ui.tool.zoom'), Lang::t('ui.tool.zoom.title')],
        ['act', 'extents', 'arrows-fullscreen', Lang::t('ui.tool.extents'), Lang::t('ui.tool.extents.title')],
        ['tool', 'section', 'scissors', Lang::t('ui.tool.section'), Lang::t('ui.tool.section.title')],
    ],
];
$__views = ['iso', 'top', 'front', 'right', 'back', 'left', 'bottom'];   // labels: ui.views.<name>
?>
<main id="main" class="mc" data-modelcraft<?php if ($__bimUrl): ?> data-bim-url="<?= e($__bimUrl) ?>" data-bim-app="<?= e($__bim['name']) ?>"<?php endif; ?>>
  <h1 class="visually-hidden"><?= Lang::e('ui.page.h1', ['app' => $app['name']]) ?></h1>

  <div class="mc-tools" role="toolbar" aria-label="<?= Lang::e('ui.tb.aria') ?>">
    <?php $__tools = array_merge(array_flip(['File', 'Edit', 'Camera']), $__tools); // ORS4 menu (owner 2026-11-27): File first, then Edit and View; each group keeps its key ?>
    <?php foreach ($__tools as $__group => $__items): ?>
      <div class="mc-tool-group" role="group" aria-label="<?= e($__group) ?>">
        <span class="mc-tool-label" aria-hidden="true"><?= Lang::e('ui.tb.group.' . strtolower($__group)) ?></span>
        <div class="mc-tool-row">
          <?php foreach ($__items as [$__kind, $__key, $__icon, $__label, $__title]): ?>
            <button type="button" class="mc-tool" data-<?= $__kind === 'tool' ? 'tool' : 'act' ?>="<?= e($__key) ?>" title="<?= e($__title) ?>"<?= $__kind === 'tool' ? ' aria-pressed="false"' : '' ?>>
              <i class="bi bi-<?= e($__icon) ?>" aria-hidden="true"></i><span><?= e($__label) ?></span>
            </button>
          <?php endforeach; ?>
          <?php if ($__group === 'Draw'): /* i18n-ignore: a group key */ ?>
            <?php /* 0.9 FX.137: the ten arc methods (lib/arcs), one tool each; a button here is a tool button like the rest */ ?>
            <details class="mc-menu" data-arc-menu>
              <summary class="mc-tool" title="<?= Lang::e('ui.tool.arcm.title') ?>"><i class="bi bi-bezier2" aria-hidden="true"></i><span><?= Lang::e('ui.tool.arcm') ?></span></summary>
              <div class="mc-menu-list" role="menu">
                <?php foreach (['3p', 'sce', 'sca', 'scl', 'sea', 'sed', 'ser', 'cse', 'csa', 'csl'] as $__am): ?>
                  <button type="button" role="menuitem" data-tool="arc<?= $__am ?>" title="<?= Lang::e('ui.tool.arc' . $__am . '.title') ?>" aria-pressed="false"><?= Lang::e('ui.tool.arc' . $__am) ?></button>
                <?php endforeach; ?>
              </div>
            </details>
          <?php endif; ?>
          <?php if ($__group === 'Draw'): /* i18n-ignore: a group key */ ?>
            <?php /* Grow (grow/): plants from branching rules and blades on faces, from a seed */ ?>
            <details class="mc-menu" data-grow-menu>
              <summary class="mc-tool" title="<?= Lang::e('app.grow.menu.title') ?>"><i class="bi bi-tree" aria-hidden="true"></i><span><?= Lang::e('app.grow.menu') ?></span></summary>
              <div class="mc-menu-list" role="menu">
                <?php foreach (['broadleaf', 'conifer', 'shrub', 'palm'] as $__gp): ?>
                  <button type="button" role="menuitem" data-act="grow-<?= $__gp ?>"><?= Lang::e('app.grow.preset.' . $__gp) ?></button>
                <?php endforeach; ?>
                <button type="button" role="menuitem" data-act="grow-vine"><?= Lang::e('app.grow.menu.vine') ?></button>
                <button type="button" role="menuitem" data-act="grow-fur"><?= Lang::e('app.fur.menu') ?></button>
                <hr>
                <?php foreach (['lawn', 'meadow', 'reeds'] as $__gp): ?>
                  <button type="button" role="menuitem" data-act="grow-<?= $__gp ?>"><?= e(str_replace('{name}', Lang::t('app.grow.preset.' . $__gp), Lang::t('app.grow.menu.blades'))) ?></button>
                <?php endforeach; ?>
              </div>
            </details>
          <?php endif; ?>
          <?php if ($__group === 'File'): /* i18n-ignore: a group key */ ?>
            <details class="mc-menu" data-export-menu>
              <summary class="mc-tool" title="<?= Lang::e('ui.export.title') ?>"><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i><span><?= Lang::e('ui.export') ?></span></summary>
              <div class="mc-menu-list" role="menu">
                <button type="button" role="menuitem" data-export="glb"><?= Lang::e('ui.export.glb') ?></button>
                <button type="button" role="menuitem" data-export="gltf"><?= htmlspecialchars(Lang::has('mw1714.menu.gltf') ? Lang::t('mw1714.menu.gltf') : 'glTF text, one self-contained file (.gltf)', ENT_QUOTES) ?></button><?php /* 0.16 MW.1714; the English here stands until the keys are in lang/en.json */ ?>
                <button type="button" role="menuitem" data-export="dae"><?= Lang::e('ui.export.dae') ?></button>
                <button type="button" role="menuitem" data-export="obj"><?= Lang::e('ui.export.obj') ?></button>
                <button type="button" role="menuitem" data-export="stl"><?= Lang::e('ui.export.stl') ?></button>
                <button type="button" role="menuitem" data-export="ply"><?= Lang::e('ui.export.ply') ?></button>
                <button type="button" role="menuitem" data-export="wrl" title="<?= Lang::e('ui.export.wrl.tip') ?>"><?= Lang::e('ui.export.wrl') ?></button><?php /* 0.16 MW.1087 */ ?>
                <button type="button" role="menuitem" data-export="amf" title="<?= Lang::e('ui.export.amf.tip') ?>"><?= Lang::e('ui.export.amf') ?></button>
                <button type="button" role="menuitem" data-export="scad" title="<?= Lang::e('ui.export.scad.tip') ?>"><?= Lang::e('ui.export.scad') ?></button><?php /* 0.16 MW.1195 */ ?>
                <button type="button" role="menuitem" data-export="bdf"><?= Lang::e('nas.menu') ?></button>
                <button type="button" role="menuitem" data-export="fbx"><?= Lang::e('ui.export.fbx') ?></button><?php /* 0.13 ORS5.2 */ ?>
                <button type="button" role="menuitem" data-export="fbx-z"><?= Lang::e('ui.export.fbx-z') ?></button><?php /* 0.16 MW.1104 */ ?>
                <button type="button" role="menuitem" data-export="usd"><?= Lang::e('usd.menu.export') ?></button>
                <button type="button" role="menuitem" data-export="print3d"><?= Lang::e('ui.export.print3d') ?></button>
                <button type="button" role="menuitem" data-export="ifc"><?= Lang::e('ui.export.ifc') ?></button>
                <label class="mc-check" title="<?= Lang::e('ui.export.lights.tip') ?>"><input type="checkbox" data-export-lights checked> <?= Lang::e('ui.export.lights') ?></label><?php /* 0.14 MW.394 */ ?>
                <label class="mc-check" title="<?= Lang::e('ui.export.up.tip') ?>"><?= Lang::e('ui.export.up') ?> <select data-export-up><option value="auto"><?= Lang::e('ui.export.up.auto') ?></option><option value="y"><?= Lang::e('ui.export.up.y') ?></option><option value="z"><?= Lang::e('ui.export.up.z') ?></option></select></label><?php /* 0.16 MW.1142 */ ?>
                <label class="mc-check" title="<?= htmlspecialchars(Lang::has('mw1714.unit.tip') ? Lang::t('mw1714.unit.tip') : 'The unit of the numbers in STL, OBJ, VRML and AMF files. The file only names it in a header or comment, which other programs ignore (AMF and VRML name a unit they can read).', ENT_QUOTES) ?>"><?= htmlspecialchars(Lang::has('mw1714.unit.label') ? Lang::t('mw1714.unit.label') : 'Unit', ENT_QUOTES) ?> <select data-export-unit><option value="auto"><?= htmlspecialchars(Lang::has('mw1714.unit.auto') ? Lang::t('mw1714.unit.auto') : 'As each format expects', ENT_QUOTES) ?></option><option value="mm"><?= htmlspecialchars(Lang::has('mw1714.unit.mm') ? Lang::t('mw1714.unit.mm') : 'Millimeters', ENT_QUOTES) ?></option><option value="m"><?= htmlspecialchars(Lang::has('mw1714.unit.m') ? Lang::t('mw1714.unit.m') : 'Meters', ENT_QUOTES) ?></option><option value="in"><?= htmlspecialchars(Lang::has('mw1714.unit.in') ? Lang::t('mw1714.unit.in') : 'Inches', ENT_QUOTES) ?></option></select></label>
                <label class="mc-check" title="<?= htmlspecialchars(Lang::has('mw1714.gltf.tip') ? Lang::t('mw1714.gltf.tip') : 'For GLB and glTF text. The glTF unit is the meter: other programs will read millimeter numbers as meters.', ENT_QUOTES) ?>"><?= htmlspecialchars(Lang::has('mw1714.gltf.label') ? Lang::t('mw1714.gltf.label') : 'glTF unit', ENT_QUOTES) ?> <select data-export-gltf-unit><option value="m"><?= htmlspecialchars(Lang::has('mw1714.gltf.m') ? Lang::t('mw1714.gltf.m') : 'Meters (standard)', ENT_QUOTES) ?></option><option value="mm"><?= htmlspecialchars(Lang::has('mw1714.gltf.mm') ? Lang::t('mw1714.gltf.mm') : 'Millimeters', ENT_QUOTES) ?></option></select></label>
                <div class="mc-check" data-gltf-note><small><?= htmlspecialchars(Lang::has('mw1714.gltf.note') ? Lang::t('mw1714.gltf.note') : 'Other programs read glTF numbers as meters.', ENT_QUOTES) ?></small></div>
                <button type="button" role="menuitem" data-export="ifc43"><?= Lang::e('ui.export.ifc43') ?></button>
                <?php foreach (['step' => 'step', 'iges' => 'iges', 'fcstd' => 'fcstd', 'sldprt' => 'sldprt', 'f3d' => 'f3d', '3dm' => 'rhino', 'usd-exact' => 'usd'] as $__cmd => $__kind): /* 0.14 CVT.1: new CAD files from this model */ ?>
                <button type="button" role="menuitem" data-export="<?= $__cmd ?>" title="<?= Lang::e($__kind === 'rhino' ? 'app.export.3dm_title' : 'convert.write.menu_title.' . $__kind) /* MW.948: our own .3dm writer */ ?>"><?= Lang::e('convert.write.menu.' . $__kind) ?></button>
                <?php endforeach; ?>
                <button type="button" role="menuitem" data-export="original" title="<?= Lang::e('convert.original.menu_title') ?>"><?= Lang::e('convert.original.menu') ?></button>
                <button type="button" role="menuitem" data-export="ifc-engine" data-engine-ifc hidden title="<?= Lang::e('convert.ifc.menu_title') ?>"><?= Lang::e('convert.ifc.menu') ?></button><?php /* 0.14 CVT.1: shown once a CAD file was imported through the conversion engine */ ?>
                <button type="button" role="menuitem" data-act="storeys"><?= Lang::e('ui.export.storeys') ?></button>
                <button type="button" role="menuitem" data-act="massing"><?= Lang::e('ui.export.massing') ?></button>
                <?php /* 0.11 SU.1814 (su-finish-11): part-link-mc.js. Works only for a group that came from BimCraft's Part links. */ ?>
                <button type="button" role="menuitem" data-act="link-save-back" title="<?= Lang::e('partlink.mc.menu_title') ?>"><?= Lang::e('partlink.mc.menu') ?></button>
                <button type="button" role="menuitem" data-export="dwg"><?= Lang::e('ui.export.dwg') ?></button>
                <button type="button" role="menuitem" data-export="dxf"><?= Lang::e('ui.export.dxf') ?></button>
                <hr>
                <button type="button" role="menuitem" data-export="png"><?= Lang::e('ui.export.png') ?></button>
                <button type="button" role="menuitem" data-export="png2"><?= Lang::e('ui.export.png2') ?></button>
                <?php /* 0.14 MW.282: four-views-dialog.js */ ?>
                <button type="button" role="menuitem" data-export="four-views"><?= Lang::e('fv.open') ?></button>
                <?php /* 0.14 MW.443: view-svg-dialog.js */ ?>
                <button type="button" role="menuitem" data-export="view-svg"><?= Lang::e('vs.open') ?></button>
                <button type="button" role="menuitem" data-export="pdf"><?= Lang::e('ui.export.pdf') ?></button>
                <button type="button" role="menuitem" data-export="print"><?= Lang::e('ui.export.print') ?></button>
                <hr>
                <button type="button" role="menuitem" data-export="render"><?= Lang::e('ui.export.render') ?></button>
                <button type="button" role="menuitem" data-export="live"><?= Lang::e('rt.menu') ?></button>
                <button type="button" role="menuitem" data-export="live-window"><?= Lang::e('rt.menu.window') ?></button>
                <button type="button" role="menuitem" data-export="video"><?= Lang::e('ui.export.video') ?></button>
              </div>
            </details>
            <?php /* 0.7.1 71.13: Model info (per model, saved in the file) and Preferences (Settings › ModelCraft) */ ?>
            <details class="mc-menu" data-model-menu>
              <summary class="mc-tool" title="<?= Lang::e('ui.modelmenu.title') ?>"><i class="bi bi-info-circle" aria-hidden="true"></i><span><?= Lang::e('ui.modelmenu') ?></span></summary>
              <div class="mc-menu-list" role="menu">
                <button type="button" role="menuitem" data-act="model-info"><?= Lang::e('ui.modelmenu.info') ?></button>
                <?php /* 0.14 MW.247: cut-list-panel.js */ ?>
                <button type="button" role="menuitem" data-act="cut-list"><?= Lang::e('cutl.open') ?></button>
                <?php /* 0.14 MW.283: model-report-panel.js */ ?>
                <button type="button" role="menuitem" data-act="model-report"><?= Lang::e('mrep.open') ?></button>
                <?php /* 0.14 MW.274: variables-ui.js */ ?>
                <button type="button" role="menuitem" data-act="variables"><?= Lang::e('ui.modelmenu.vars') ?></button>
                <button type="button" role="menuitem" data-act="preferences"><?= Lang::e('ui.modelmenu.prefs') ?></button>
              </div>
            </details>
          <?php endif; ?>
          <?php if ($__group === 'Organize'): /* i18n-ignore: a group key */ ?>
            <details class="mc-menu" data-solid-menu>
              <summary class="mc-tool" title="<?= Lang::e('ui.solids.title') ?>"><i class="bi bi-union" aria-hidden="true"></i><span><?= Lang::e('ui.solids') ?></span></summary>
              <div class="mc-menu-list" role="menu">
                <button type="button" role="menuitem" data-act="solid-union"><?= Lang::e('ui.solids.union') ?></button>
                <button type="button" role="menuitem" data-act="solid-subtract"><?= Lang::e('ui.solids.subtract') ?></button>
                <button type="button" role="menuitem" data-act="round-corner"><?= Lang::e('m3d.rc.open') ?></button>
                <button type="button" role="menuitem" data-act="punch"><?= Lang::e('pu.open') ?></button>
                <button type="button" role="menuitem" data-act="channel"><?= Lang::e('chn.open') ?></button>
                <button type="button" role="menuitem" data-act="solid-intersect"><?= Lang::e('ui.solids.intersect') ?></button>
                <button type="button" role="menuitem" data-act="solid-trim"><?= Lang::e('ui.solids.trim') ?></button>
                <button type="button" role="menuitem" data-act="solid-split"><?= Lang::e('ui.solids.split') ?></button>
                <button type="button" role="menuitem" data-act="solid-split-keep"><?= Lang::e('ui.solids.splitkeep') ?></button>
                <button type="button" role="menuitem" data-act="solid-shell"><?= Lang::e('ui.solids.shell') ?></button>
                <button type="button" role="menuitem" data-act="solid-stretch"><?= Lang::e('ui.solids.stretch') ?></button>
                <button type="button" role="menuitem" data-act="woodjoint"><?= Lang::e('wj.open') ?></button>
                <button type="button" role="menuitem" data-act="mold"><?= Lang::e('mold.open') ?></button>
                <button type="button" role="menuitem" data-act="swept-solid"><?= Lang::e('sw.open') ?></button>
                <button type="button" role="menuitem" data-act="support-rib"><?= Lang::e('sr.open') ?></button>
                <button type="button" role="menuitem" data-act="flexi-links"><?= Lang::e('flx.open') ?></button>
              </div>
            </details>
          <?php endif; ?>
          <?php if ($__group === 'Edit'): /* i18n-ignore: a group key */ ?>
            <details class="mc-menu" data-edit-menu>
              <summary class="mc-tool" title="<?= Lang::e('ui.editmenu.title') ?>"><i class="bi bi-three-dots" aria-hidden="true"></i><span><?= Lang::e('ui.editmenu') ?></span></summary>
              <div class="mc-menu-list" role="menu">
                <button type="button" role="menuitem" data-act="repeat-last"><?= Lang::e('restore.repeat') ?> <kbd>Ctrl+Shift+Y</kbd></button>
                <button type="button" role="menuitem" data-act="restore-point-save"><?= Lang::e('restore.menu.save') ?></button>
                <button type="button" role="menuitem" data-act="restore-points"><?= Lang::e('restore.menu.list') ?></button>
                <button type="button" role="menuitem" data-act="open-no-points"><?= Lang::e('restore.menu.open_no_points') ?></button><?php /* 0.15 MW.731 */ ?>
                <button type="button" role="menuitem" data-act="revert-saved"><?= Lang::e('restore.menu.revert') ?></button>
                <hr>
                <button type="button" role="menuitem" data-act="cut"><?= Lang::e('ui.editmenu.cut') ?> <kbd>Ctrl+X</kbd></button>
                <button type="button" role="menuitem" data-act="copy"><?= Lang::e('ui.editmenu.copy') ?> <kbd>Ctrl+C</kbd></button>
                <button type="button" role="menuitem" data-act="paste"><?= Lang::e('ui.editmenu.paste') ?> <kbd>Ctrl+V</kbd></button>
                <button type="button" role="menuitem" data-act="paste-in-place"><?= Lang::e('ui.editmenu.paste_in_place') ?> <kbd>Ctrl+Shift+V</kbd></button>
                <button type="button" role="menuitem" data-act="duplicate"><?= Lang::e('ui.editmenu.duplicate') ?> <kbd data-keys-kbd="duplicate">Ctrl+D</kbd></button>
                <button type="button" role="menuitem" data-act="delete"><?= Lang::e('ui.editmenu.delete') ?> <kbd data-keys-kbd="delete">Delete</kbd></button>
                <hr>
                <button type="button" role="menuitem" data-act="hide"><?= Lang::e('ui.editmenu.hide') ?> <kbd data-keys-kbd="hide"></kbd></button>
                <button type="button" role="menuitem" data-act="isolate"><?= Lang::e('ui.editmenu.isolate') ?> <kbd data-keys-kbd="isolate"></kbd></button>
                <button type="button" role="menuitem" data-act="unhide-all"><?= Lang::e('ui.editmenu.unhide_all') ?> <kbd data-keys-kbd="unhide"></kbd></button>
                <button type="button" role="menuitem" data-act="invert-hidden" title="<?= Lang::e('ui.editmenu.invert_hidden.title') ?>"><?= Lang::e('ui.editmenu.invert_hidden') ?></button>
                <button type="button" role="menuitem" data-act="soften-edges"><?= Lang::e('ui.editmenu.soften') ?></button>
                <button type="button" role="menuitem" data-act="weld-edges"><?= Lang::e('ui.editmenu.weld') ?></button>
                <button type="button" role="menuitem" data-act="explode-curve"><?= Lang::e('ui.editmenu.explode_curve') ?></button>
                <button type="button" role="menuitem" data-act="mesh-separate"><?= Lang::e('ui.editmenu.separate') ?></button>
                <button type="button" role="menuitem" data-act="mesh-combine"><?= Lang::e('ui.editmenu.combine') ?></button>
                <button type="button" role="menuitem" data-act="del-guides"><?= Lang::e('ui.editmenu.delete_guides') ?></button>
                <hr>
                <button type="button" role="menuitem" data-act="flip-x"><?= Lang::e('ui.editmenu.flip_x') ?></button>
                <button type="button" role="menuitem" data-act="flip-y"><?= Lang::e('ui.editmenu.flip_y') ?></button>
                <button type="button" role="menuitem" data-act="flip-z"><?= Lang::e('ui.editmenu.flip_z') ?></button>
                <button type="button" role="menuitem" data-act="flipcopy-x"><?= Lang::e('ui.editmenu.flipcopy_x') ?></button>
                <button type="button" role="menuitem" data-act="flipcopy-y"><?= Lang::e('ui.editmenu.flipcopy_y') ?></button>
                <button type="button" role="menuitem" data-act="flipcopy-z"><?= Lang::e('ui.editmenu.flipcopy_z') ?></button>
                <button type="button" role="menuitem" data-act="recipe-mirror" title="<?= Lang::e('app.recipe.title') ?>"><?= Lang::e('app.recipe.mirror') ?></button><?php /* 0.16 MW.1095 */ ?>
                <button type="button" role="menuitem" data-act="recipe-array" title="<?= Lang::e('app.recipe.title') ?>"><?= Lang::e('app.recipe.array') ?></button>
                <button type="button" role="menuitem" data-act="recipe-radial" title="<?= Lang::e('app.recipe.title') ?>"><?= Lang::e('app.recipe.radial') ?></button>
                <button type="button" role="menuitem" data-act="recipe-cut" title="<?= Lang::e('app.recipe.title') ?>"><?= Lang::e('app.recipe.cut') ?></button>
                <button type="button" role="menuitem" data-act="recipe-back" title="<?= Lang::e('app.recipe.back.title') ?>"><?= Lang::e('app.recipe.back') ?></button>
                <hr>
                <button type="button" role="menuitem" data-act="intersect-model"><?= Lang::e('ui.editmenu.intersect_model') ?></button>
                <button type="button" role="menuitem" data-act="intersect-sel"><?= Lang::e('ui.editmenu.intersect_sel') ?></button>
                <hr>
                <button type="button" role="menuitem" data-act="contours"><?= Lang::e('ui.editmenu.contours') ?></button>
                <button type="button" role="menuitem" data-act="wrap"><?= Lang::e('wrap.open') ?></button>
                <button type="button" role="menuitem" data-act="block-build" title="<?= Lang::e('bb.open.title') ?>"><?= Lang::e('bb.open') ?></button>
                <button type="button" role="menuitem" data-act="terrain-contours"><?= Lang::e('ui.editmenu.terrain_contours') ?></button>
                <button type="button" role="menuitem" data-act="terrain-grid"><?= Lang::e('ui.editmenu.terrain_grid') ?></button>
                <button type="button" role="menuitem" data-act="map-under"><?= Lang::e('mapunder.menu') ?></button>
                <button type="button" role="menuitem" data-act="sculpt"><?= Lang::e('ui.editmenu.sculpt') ?></button>
                <hr>
                <button type="button" role="menuitem" data-act="axes-place"><?= Lang::e('ui.editmenu.axes_place') ?></button>
                <button type="button" role="menuitem" data-act="axes-face"><?= Lang::e('ui.editmenu.axes_face') ?></button>
                <button type="button" role="menuitem" data-act="axes-reset"><?= Lang::e('ui.editmenu.axes_reset') ?></button>
                <button type="button" role="menuitem" data-act="frame-face"><?= Lang::e('ui.editmenu.frame_face') ?></button>
                <button type="button" role="menuitem" data-act="frame-reset"><?= Lang::e('ui.editmenu.frame_reset') ?></button>
                <hr>
                <button type="button" role="menuitem" data-act="select-all"><?= Lang::e('ui.editmenu.select_all') ?> <kbd data-keys-kbd="all">Ctrl+A</kbd></button>
                <button type="button" role="menuitem" data-act="select-none"><?= Lang::e('ui.editmenu.select_none') ?> <kbd data-keys-kbd="none">Esc</kbd></button>
                <button type="button" role="menuitem" data-act="select-same-look"><?= Lang::e('ui.editmenu.select_same_look') ?></button>
                <button type="button" role="menuitem" data-act="select-similar-solids"><?= Lang::e('sim.open') ?></button>
                <button type="button" role="menuitem" data-act="select-sharp-edges"><?= Lang::e('ui.editmenu.select_sharp') ?></button>
                <button type="button" role="menuitem" data-act="select-near"><?= Lang::e('input.cmd.edit.select-near') ?></button>
                <hr>
                <button type="button" role="menuitem" data-act="my-objects" title="<?= Lang::e('myobj.tool.title') ?>"><?= Lang::e('myobj.title') ?></button>
                <hr>
                <button type="button" role="menuitemradio" aria-checked="true" data-act="keys-sketchup"><?= Lang::e('ui.editmenu.keys_sketchup') ?></button>
                <button type="button" role="menuitemradio" aria-checked="false" data-act="keys-blender"><?= Lang::e('ui.editmenu.keys_blender') ?></button>
              </div>
            </details>
          <?php endif; ?>
          <?php if ($__group === 'Camera'): /* i18n-ignore: a group key */ ?>
            <details class="mc-menu" data-view-menu>
              <summary class="mc-tool" title="<?= Lang::e('ui.views.title') ?>"><i class="bi bi-camera" aria-hidden="true"></i><span><?= Lang::e('ui.views') ?></span></summary>
              <div class="mc-menu-list" role="menu">
                <?php foreach ($__views as $__k): ?>
                  <button type="button" role="menuitem" data-view="<?= e($__k) ?>"><?= Lang::e('ui.views.' . $__k) ?></button>
                <?php endforeach; ?>
                <button type="button" role="menuitem" data-act="level-view"><?= Lang::e('mw1782.level') ?></button>
                <hr>
                <button type="button" role="menuitem" data-match-photo title="<?= Lang::e('ui.views.match.title') ?>"><?= Lang::e('ui.views.match') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="true" data-persp><?= Lang::e('ui.views.persp') ?></button>
                <?php /* 0.13 MW.44: red and cyan 3D (stereo-view.js); how you look, not saved */ ?>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-stereo><?= Lang::e('ui.views.stereo') ?></button>
                <div class="mc-stereo-opts" data-stereo-opts hidden>
                  <label><span><?= Lang::e('ui.views.stereo.strength') ?></span> <input type="range" min="0" max="300" step="5" value="100" data-stereo-strength> <output data-stereo-strength-out>100%</output></label>
                  <label><span><?= Lang::e('ui.views.stereo.depth') ?></span> <input type="range" min="25" max="400" step="5" value="100" data-stereo-depth> <output data-stereo-depth-out>100%</output></label>
                  <label><span><?= Lang::e('ui.views.stereo.tone') ?></span> <select class="field-cc" data-stereo-tone><option value="grey"><?= Lang::e('ui.views.stereo.tone.grey') ?></option><option value="colour"><?= Lang::e('ui.views.stereo.tone.colour') ?></option></select></label>
                </div>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-views4><?= Lang::e('ui.views.four') ?> <kbd>Ctrl+M</kbd></button>
                <?php /* 0.14 MW.156: a view of the model in its own window (float-view-mc.js); the open ones are listed under it */ ?>
                <button type="button" role="menuitem" data-float-view title="<?= Lang::e('ui.float.menu.title') ?>"><?= Lang::e('ui.float.menu') ?></button>
                <div class="mc-float-list" data-float-list hidden></div>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-present><?= Lang::e('ui.views.present') ?> <kbd>Shift+P</kbd></button>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-preview><?= Lang::e('ui.views.preview') ?> <kbd>Shift+W</kbd></button>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-timeline-toggle><?= Lang::e('ui.views.timeline') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="true" data-scene-tabs><?= Lang::e('ui.views.scene_tabs') ?></button>
                <button type="button" role="menuitem" data-xr-enter aria-disabled="true"><?= Lang::e('ui.views.vr') ?></button>
                <button type="button" role="menuitem" data-ar-enter aria-disabled="true"><?= Lang::e('ui.views.ar') ?></button>
                <button type="button" role="menuitem" data-guide-open><?= Lang::e('ui.views.guide') ?></button>
                <hr>
                <?php /* 0.7.1 MC-KEYS-COMMANDS: view toggles a key can reach (input-modelcraft.js camera.xray / hide-rest / hidden-objects) */ ?>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-xray><?= Lang::e('ui.views.xray') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-hide-rest><?= Lang::e('ui.views.hide_rest') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-show-hidden><?= Lang::e('ui.views.hidden') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-soft-dashed><?= Lang::e('ui.views.soft_dashed') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="true" data-pinned-sizes><?= Lang::e('ui.views.pinned_sizes') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="true" data-pivot-marks><?= Lang::e('ui.views.pivot_marks') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-height-pane><?= Lang::e('ui.views.height_pane') ?></button>
                <?php /* 0.13 ORS4.33: floor grid, axes, turntable (view-floor-mc.js) */ ?>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-floor-grid><?= Lang::e('ui.views.floor_grid') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-render-frame><?= Lang::e('ui.views.render_frame') ?></button>
                <?php /* 0.13 MW.117: Speed meter (speed-meter-ui.js); the choice is kept on this computer */ ?>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-speed-meter title="<?= Lang::e('ui.views.speed_meter.title') ?>"><?= Lang::e('ui.views.speed_meter') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="true" data-hide-axes><?= Lang::e('ui.views.axes') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="false" data-spin><?= Lang::e('ui.views.spin') ?></button>
                <button type="button" role="menuitem" data-split-views><?= Lang::e('ui.views.split') ?></button>
                <button type="button" role="menuitem" data-refpic-menu><?= Lang::e('refpic.menu') ?></button>
                <button type="button" role="menuitem" data-act="trace-frames"><?= Lang::e('tr.menu') ?></button>
                <hr>
                <button type="button" role="menuitemcheckbox" aria-checked="true" data-sec-planes><?= Lang::e('ui.views.sec_planes') ?></button>
                <button type="button" role="menuitemcheckbox" aria-checked="true" data-sec-cuts><?= Lang::e('ui.views.sec_cuts') ?></button>
              </div>
            </details>
          <?php endif; ?>
        </div>
      </div>
    <?php endforeach; ?>
    <input type="file" class="visually-hidden" accept=".modelcraft,.json,.usd,.usda,.usdc,.usdz,.ifc,.ifczip" tabindex="-1" aria-hidden="true" data-file-open>
    <input type="file" class="visually-hidden" accept=".ifc,.ifczip,.skp,.dae,.obj,.glb,.gltf,.dwg,.dxf,.ccbundle,.ply,.stl,.abc,.fbx,.usd,.usda,.usdc,.usdz,.step,.stp,.3dm,.sc,.solidcraft,.igs,.iges,.fcstd,.sldprt,.f3d,.f3z,.ipt,.iam,.catpart,.prt,.ics,.sat,.sab,.smt,.smb,.ad_prt,.par,.psm,.asm,.pvz,.eprt,.easm,.stpz,.3dxml,.x_t,.x_b,.xmt_txt,.xmt_bin,.3ds,.wrl,.x3d,.off,.amf,.vtk,.vtu,.vtp,.splat,.spz,.wrz,.blend,.scad,.csg,.zip,.u3d,.pdf,.unitypackage,.ksplat,.b3d,.rlf,.prisma,.nas,.bdf,.dat,.las,.laz,.e57,.xyz,.pts,.pcd,.ptx,.--help" tabindex="-1" aria-hidden="true" multiple data-file-import>
    <?php /* 0.7 LC.21 (session print-07): the Beginner menu style's own commands (input-modelcraft.js, beginner-mc.js) — clicked by that style only */ ?>
    <?php foreach (['box', 'cylinder', 'sphere', 'cone', 'roof', 'hole-box', 'hole-cylinder', 'hole', 'solid', 'group', 'align-left', 'align-centerx', 'align-right', 'align-front', 'align-centery', 'align-back', 'align-bottom', 'align-centerz', 'align-top', 'distribute-x', 'distribute-y', 'distribute-z', 'drop', 'alignto', 'mirrorto', 'stack-center', 'stack-keep', 'beside-left', 'beside-right', 'beside-front', 'beside-back'] as $__b): ?>
      <button type="button" hidden data-input-only data-beginner="<?= e($__b) ?>"><?= Lang::e('input.cmd.beginner.' . $__b) ?></button>
    <?php endforeach; ?>
    <?php /* 0.7.1 MC-KEYS-META: what Esc and the arrow keys do, as commands a style can give other keys (clicked by the input engine only) */ ?>
    <?php foreach (['cancel' => 'edit.cancel', 'lock-red' => 'aids.lock-red', 'lock-green' => 'aids.lock-green', 'lock-blue' => 'aids.lock-blue', 'lock-edge' => 'aids.lock-edge', 'nudge-left' => 'camera.nudge-left', 'nudge-right' => 'camera.nudge-right', 'nudge-up' => 'camera.nudge-up', 'nudge-down' => 'camera.nudge-down', 'orbit-left' => 'camera.orbit-left', 'orbit-right' => 'camera.orbit-right', 'orbit-up' => 'camera.orbit-up', 'orbit-down' => 'camera.orbit-down', 'turn-left' => 'camera.turn-left', 'turn-right' => 'camera.turn-right', 'turn-up' => 'camera.turn-up', 'turn-down' => 'camera.turn-down'] as $__a => $__c): ?>
      <button type="button" hidden data-input-only data-act="<?= e($__a) ?>"><?= Lang::e('input.cmd.' . $__c) ?></button>
    <?php endforeach; ?>
  </div>

  <aside class="mc-panel mc-left" aria-label="<?= Lang::e('ui.left.aria') ?>">
    <section class="mc-sec">
      <div class="mc-sec-head" data-tree-top title="<?= Lang::e('ui.outliner.top_title') ?>">
        <h2 class="mc-h"><?= Lang::e('ui.outliner') ?></h2>
        <button type="button" class="mc-linkbtn" data-close-ctx hidden title="<?= Lang::e('ui.outliner.close') ?>"><i class="bi bi-box-arrow-left" aria-hidden="true"></i> <?= Lang::e('ui.outliner.close') ?></button>
      </div>
      <p class="mc-crumbs" data-crumbs></p>
      <input type="search" class="mc-input mc-tree-search" data-tree-search placeholder="<?= Lang::e('ui.outliner.search') ?>" aria-label="<?= Lang::e('ui.outliner.search') ?>" autocomplete="off" spellcheck="false" hidden>
      <ul class="mc-tree" data-tree></ul>
      <p class="mc-note" data-tree-empty data-keys-note="tree"><?= $__lx('ui.outliner.empty', ['comp' => '<kbd>G</kbd>', 'group' => '<kbd>Shift</kbd>+<kbd>G</kbd>']) ?></p>
    </section>
    <section class="mc-sec" data-objsets-sec data-af-free><?php /* 0.14 MW.379: objects kept by name; drawn by object-sets-ui.js */ ?>
      <div class="mc-sec-head">
        <h2 class="mc-h"><?= Lang::e('mc379.title') ?></h2>
        <button type="button" class="mc-linkbtn" data-objsets-save title="<?= Lang::e('mc379.save.tip') ?>"><i class="bi bi-bookmark-plus" aria-hidden="true"></i> <?= Lang::e('mc379.save') ?></button>
      </div>
      <div class="mc-objsets" data-objsets></div>
      <p class="mc-note" data-objsets-empty><?= Lang::e('mc379.empty') ?></p>
    </section>
    <section class="mc-sec">
      <div class="mc-sec-head">
        <h2 class="mc-h"><?= Lang::e('ui.comps') ?></h2>
        <button type="button" class="mc-linkbtn" data-starter title="<?= Lang::e('ui.comps.starter') ?>"><i class="bi bi-grid" aria-hidden="true"></i> <?= Lang::e('ui.comps.starter') ?></button>
      </div>
      <ul class="mc-list" data-comps></ul>
      <p class="mc-note" data-comps-empty data-keys-note="comps"><?= $__lx('ui.comps.empty', ['key' => '<kbd>G</kbd>']) ?></p>
    </section>
  </aside>

  <section class="mc-stage" aria-label="<?= Lang::e('ui.stage.aria') ?>" data-stage>
    <canvas class="mc-canvas" data-gl aria-hidden="true"></canvas>
    <canvas class="mc-canvas mc-over" data-over tabindex="0" aria-label="<?= Lang::e('ui.stage.canvas') ?>"></canvas>
    <div class="mc-hint" data-hint>
      <div class="mc-hint-head">
        <p class="mc-hint-h"><?= Lang::e('ui.hint.h') ?></p>
        <button type="button" class="mc-hint-close" data-hint-close aria-label="<?= Lang::e('ui.hint.close') ?>" title="<?= Lang::e('ui.hint.close') ?>"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </div>
      <ul data-keys-hint>
        <li><?= $__lx('ui.hint.rect', ['key' => '<kbd>R</kbd>', 'eg' => '<kbd>4m,3m</kbd>', 'enter' => '<kbd>Enter</kbd>']) ?></li>
        <li><?= $__lx('ui.hint.push', ['key' => '<kbd>P</kbd>']) ?></li>
        <li><?= $__lx('ui.hint.tools', ['l' => '<kbd>L</kbd>', 'c' => '<kbd>C</kbd>', 'm' => '<kbd>M</kbd>', 'ctrl' => '<kbd>Ctrl</kbd>', 't' => '<kbd>T</kbd>']) ?></li>
        <li><?= $__lx('ui.hint.group', ['comp' => '<kbd>G</kbd>', 'group' => '<kbd>Shift</kbd>+<kbd>G</kbd>']) ?></li>
        <li><?= $__lx('ui.hint.camera', ['shift' => '<kbd>Shift</kbd>']) ?></li>
        <li><?= Lang::e('ui.hint.local') ?></li>
      </ul>
      <p class="mc-hint-guide d-flex flex-wrap gap-2"><button type="button" class="btn-line btn-sm-cc" data-hint-sample><i class="bi bi-lightning-charge" aria-hidden="true"></i> <?= Lang::e('ui.hint.trysample') ?></button><button type="button" class="btn-line btn-sm-cc" data-guide-open><i class="bi bi-signpost-2" aria-hidden="true"></i> <?= Lang::e('ui.hint.tour') ?></button></p>
      <div data-recent-files data-max="6"></div>
    </div>
    <?php /* The guided first model (0.6 LC.21, session model-part-extra_PART_2): firstmodel.js reads the steps from the model; modelcraft.js fills the card. */ ?>
    <section class="mc-guide tour-toast" data-guide hidden aria-labelledby="mc-guide-h" aria-live="polite"></section>
    <?php /* FX.1194: an always-visible switch for the floor grid (the View menu entry stays); the choice is kept on this computer, never in the file */ ?>
    <button type="button" class="mc-gridbtn" data-grid-btn aria-pressed="false" aria-label="<?= Lang::e('ui.views.grid_btn') ?>" title="<?= Lang::e('ui.views.grid_btn.title') ?>"><i class="bi bi-grid-3x3" aria-hidden="true"></i></button>
    <button type="button" class="mc-preview-exit btn-line btn-sm-cc" data-preview-exit><i class="bi bi-fullscreen-exit" aria-hidden="true"></i> <?= Lang::e('ui.preview.exit') ?></button>
    <div class="mc-drop" data-drop hidden><span><i class="bi bi-box-arrow-in-down-right" aria-hidden="true"></i> <?= Lang::e('ui.drop') ?></span></div>
    <div class="mc-scenebar" data-scenebar hidden></div>
    <div class="mc-touchbar" data-touchbar role="toolbar" aria-label="<?= Lang::e('ui.touch.aria') ?>" hidden>
      <button type="button" class="mc-tool" data-touch="done"><i class="bi bi-check-lg" aria-hidden="true"></i><span><?= Lang::e('ui.touch.done') ?></span></button>
      <button type="button" class="mc-tool" data-touch="cancel"><i class="bi bi-x-lg" aria-hidden="true"></i><span><?= Lang::e('ui.touch.cancel') ?></span></button>
      <button type="button" class="mc-tool" data-touch="undo"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i><span><?= Lang::e('ui.touch.undo') ?></span></button>
    </div>
  </section>

  <?php /* Animation (0.6 LC.10, session lc-model): the timeline under the view, built by timeline.js; hidden until Views › Timeline.
     data-phone="keep" (0.6.1 FIX-TIMELINE-PHONE): on a phone it stays under the view as on a desktop, never a phone sheet (a
     sheet button for a section that is `hidden` opened a sheet 0 px tall). */ ?>
  <section class="mc-timeline" data-timeline data-phone="keep" aria-label="<?= Lang::e('ui.timeline.aria') ?>" hidden></section>

  <aside class="mc-panel mc-right" aria-label="<?= Lang::e('ui.right.aria') ?>">
    <section class="mc-sec">
      <h2 class="mc-h" data-info-h><?= Lang::e('ui.info') ?></h2>
      <div data-info></div>
    </section>
    <section class="mc-sec" data-af-id="colors">
      <h2 class="mc-h" id="mc-colors-h"><?= Lang::e('ui.colors') ?></h2>
      <div class="mc-palette" data-palette role="radiogroup" aria-labelledby="mc-colors-h"></div>
      <p class="mc-note" data-palette-note><?= Lang::e('ui.colors.note') ?></p>
    </section>
    <?php /* Materials (0.5 RC.7, session render): the library in render/materials.js, built by modelcraft.js "Materials". */ ?>
    <section class="mc-sec">
      <h2 class="mc-h" id="mc-mats-h"><?= Lang::e('ui.materials') ?></h2>
      <div class="mc-matlib" data-matlib role="radiogroup" aria-labelledby="mc-mats-h"></div>
      <p class="mc-note"><?= Lang::e('ui.materials.note') ?></p>
    </section>
    <?php /* Lights (0.5 RC.11 (d), session render): lamps for rendered pictures; modelcraft.js "Lights". */ ?>
    <section class="mc-sec" data-lights-sec>
      <h2 class="mc-h" id="mc-lights-h"><?= Lang::e('ui.lights') ?></h2>
      <div class="mc-lights-add" role="group" aria-labelledby="mc-lights-h">
        <button type="button" class="btn-line btn-sm-cc btn-xs-cc" data-light-add="point"><i class="bi bi-lightbulb" aria-hidden="true"></i> <?= Lang::e('ui.lights.point') ?></button>
        <button type="button" class="btn-line btn-sm-cc btn-xs-cc" data-light-add="spot"><i class="bi bi-lamp" aria-hidden="true"></i> <?= Lang::e('ui.lights.spot') ?></button>
        <button type="button" class="btn-line btn-sm-cc btn-xs-cc" data-light-add="area"><i class="bi bi-grid-3x3" aria-hidden="true"></i> <?= Lang::e('ui.lights.area') ?></button>
      </div>
      <div class="mc-row mc-beams" data-beams-row>
        <label class="mc-check"><input type="checkbox" data-beams-on> <?= Lang::e('ui.lights.beams') ?></label>
        <label for="mc-haze"><?= Lang::e('ui.lights.haze') ?></label>
        <input type="range" id="mc-haze" min="0" max="100" step="1" value="40" data-beams-haze title="<?= Lang::e('ui.lights.haze.tip') ?>">
        <output data-beams-haze-out>40</output>
      </div>
      <ul class="mc-list mc-lights" data-lights aria-labelledby="mc-lights-h"></ul>
      <div class="mc-props" data-light-edit hidden></div>
      <p class="mc-note" data-sun-lux role="status"></p><?php /* 0.14 MW.394: the sun's lux on level ground, written by paint-lights-ui.js */ ?>
      <p class="mc-note"><?= Lang::e('ui.lights.note') ?></p>
    </section>
    <section class="mc-sec">
      <h2 class="mc-h" id="mc-tags-h"><?= Lang::e('ui.tags') ?></h2>
      <ul class="mc-list mc-tags" data-tags aria-labelledby="mc-tags-h"></ul>
      <button type="button" class="mc-linkbtn" data-tag-add title="<?= Lang::e('ui.tags.add') ?>"><i class="bi bi-plus-lg" aria-hidden="true"></i> <?= Lang::e('ui.tags.add') ?></button>
      <p class="mc-note"><?= Lang::e('ui.tags.note') ?></p>
    </section>
    <section class="mc-sec">
      <h2 class="mc-h"><?= Lang::e('ui.style') ?></h2>
      <div class="mc-props" data-style>
        <label for="mc-mode"><?= Lang::e('ui.style.faces') ?></label>
        <select id="mc-mode" class="mc-select" data-style-mode>
          <option value="shaded"><?= Lang::e('ui.style.mode.shaded') ?></option>
          <option value="realistic"><?= Lang::e('ui.style.mode.realistic') ?></option>
          <option value="hidden"><?= Lang::e('ui.style.mode.hidden') ?></option>
          <option value="wire"><?= Lang::e('ui.style.mode.wire') ?></option>
          <option value="xray"><?= Lang::e('ui.style.mode.xray') ?></option>
        </select>
        <label for="mc-quality"><?= Lang::e('ui.style.quality') ?></label>
        <div class="mc-row">
          <input type="range" id="mc-quality" min="0" max="3" step="1" value="0" data-style-quality disabled title="<?= Lang::e('ui.style.quality.title') ?>">
          <output for="mc-quality" data-style-quality-out><?= Lang::e('ui.style.quality.low') ?></output>
        </div>
        <span class="k"><?= Lang::e('ui.style.edges') ?></span>
        <label class="mc-check"><input type="checkbox" data-style-edges checked> <?= Lang::e('ui.style.edges.show') ?></label>
        <span class="k"><?= Lang::e('ui.style.shadows') ?></span>
        <label class="mc-check"><input type="checkbox" data-style-shadows> <?= Lang::e('ui.style.shadows.sun') ?></label>
      </div>
      <fieldset class="mc-props mc-sun" data-sun disabled>
        <legend class="visually-hidden"><?= Lang::e('ui.sun') ?></legend>
        <label for="mc-sun-month"><?= Lang::e('ui.sun.date') ?></label>
        <div class="mc-row">
          <select id="mc-sun-month" class="mc-select" data-sun-month>
            <?php for ($__i = 1; $__i <= 12; $__i++): ?>
              <option value="<?= $__i ?>"><?= Lang::e('ui.sun.month.' . $__i) ?></option>
            <?php endfor; ?>
          </select>
          <input type="number" class="mc-input mc-num" min="1" max="31" step="1" aria-label="<?= Lang::e('ui.sun.day') ?>" data-sun-day>
        </div>
        <label for="mc-sun-hour"><?= Lang::e('ui.sun.time') ?></label>
        <div class="mc-row">
          <input type="range" id="mc-sun-hour" min="0" max="23.75" step="0.25" data-sun-hour>
          <output class="mc-out" data-sun-hour-out></output>
        </div>
        <label for="mc-sun-lat"><?= Lang::e('ui.sun.lat') ?></label>
        <input type="number" id="mc-sun-lat" class="mc-input" min="-90" max="90" step="0.01" data-sun-lat>
        <label for="mc-sun-lon"><?= Lang::e('ui.sun.lon') ?></label>
        <input type="number" id="mc-sun-lon" class="mc-input" min="-180" max="180" step="0.01" data-sun-lon>
        <label for="mc-sun-tz"><?= Lang::e('ui.sun.tz') ?></label>
        <input type="number" id="mc-sun-tz" class="mc-input" min="-14" max="14" step="0.5" data-sun-tz>
        <p class="mc-note span" data-sun-info></p>
      </fieldset>
    </section>
    <?php /* Surfaces (0.8 SU.747b, round 3 model_PART_3): NURBS curves and untrimmed surfaces — the shared panel (nurbs-ui/), loaded by surfaces-mc.js on first use. */ ?>
    <section class="mc-sec" data-nurbs-sec>
      <h2 class="mc-h" id="mc-nurbs-h"><?= Lang::e('nurbs.ui.title') ?></h2>
      <div data-nurbs aria-labelledby="mc-nurbs-h">
        <p class="mc-note"><?= Lang::e('nurbs.ui.intro') ?></p>
        <button type="button" class="btn-line btn-sm-cc btn-xs-cc" data-nurbs-open><i class="bi bi-bezier2" aria-hidden="true"></i> <?= Lang::e('nurbs.ui.open') ?></button>
      </div>
    </section>
    <?php /* Reference pictures (0.13 ORS4.40, session model-13): pictures on a plane to draw over, kept in the file; refpic-mc.js builds the panel on first use. */ ?>
    <section class="mc-sec" data-refpic-sec>
      <h2 class="mc-h" id="mc-refpic-h"><?= Lang::e('refpic.title') ?></h2>
      <div data-refpic aria-labelledby="mc-refpic-h">
        <p class="mc-note"><?= Lang::e('refpic.intro') ?></p>
        <button type="button" class="btn-line btn-sm-cc btn-xs-cc" data-refpic-open><i class="bi bi-image" aria-hidden="true"></i> <?= Lang::e('refpic.open') ?></button>
      </div>
    </section>
    <?php /* Nodes (0.8 DC.54, round 3 nodes_PART_3): the node editor — a window over the view, loaded by nodes-mc.js on first use. */ ?>
    <section class="mc-sec" data-nodes-sec>
      <h2 class="mc-h" id="mc-nodes-h"><?= Lang::e('nodes.title') ?></h2>
      <div aria-labelledby="mc-nodes-h">
        <p class="mc-note"><?= Lang::e('nodes.intro') ?></p>
        <button type="button" class="btn-line btn-sm-cc btn-xs-cc" data-nodes-open><i class="bi bi-diagram-3" aria-hidden="true"></i> <?= Lang::e('nodes.open') ?></button>
      </div>
    </section>
    <?php /* Issues (0.6 LC.19, session lc-model): placed in VR (Views › Review in VR), saved as BCF; xr-mc.js builds the list. */ ?>
    <section class="mc-sec" data-issues>
      <h2 class="mc-h" id="mc-issues-h"><?= Lang::e('ui.issues') ?></h2>
      <ul class="mc-list mc-issues" data-issues-list aria-labelledby="mc-issues-h"></ul>
      <p class="mc-note" data-issues-empty><?= Lang::e('ui.issues.empty') ?></p>
      <button type="button" class="btn-line btn-sm-cc btn-xs-cc" data-issues-bcf disabled><?= Lang::e('ui.issues.bcf') ?></button>
    </section>
    <?php /* 0.15 MW.691: files attached to the model (attachments-ui.js draws the list). */ ?>
    <section class="mc-sec" data-attach-sec data-af-id="attachments">
      <h2 class="mc-h"><?= Lang::e('attach.title') ?></h2>
      <div data-attach></div>
    </section>
    <section class="mc-sec" data-af-id="scenes">
      <div class="mc-sec-head">
        <h2 class="mc-h"><?= Lang::e('ui.scenes') ?></h2>
        <button type="button" class="mc-linkbtn" data-scene-add title="<?= Lang::e('ui.scenes.add') ?>"><i class="bi bi-plus-lg" aria-hidden="true"></i> <?= Lang::e('ui.scenes.add') ?></button>
      </div>
      <div class="mc-scene-viewrow" data-scene-viewrow hidden>
        <label><?= Lang::e('ui.scenes.view') ?>
          <select class="field-cc" data-scene-view>
            <option value="names"><?= Lang::e('ui.scenes.view.names') ?></option>
            <option value="small"><?= Lang::e('ui.scenes.view.small') ?></option>
            <option value="large"><?= Lang::e('ui.scenes.view.large') ?></option>
          </select></label>
        <label><input type="checkbox" data-scene-tabs-check checked> <?= Lang::e('ui.scenes.tabs') ?></label>
      </div>
      <ol class="mc-scenes" data-scenes></ol>
      <p class="mc-note" data-scenes-empty><?= $__lx('ui.scenes.empty', ['up' => '<kbd>Page Up</kbd>', 'down' => '<kbd>Page Down</kbd>']) ?></p>
      <div class="mc-scene-nav" data-scene-nav hidden>
        <button type="button" class="btn-line btn-sm-cc" data-scene-prev><i class="bi bi-chevron-left" aria-hidden="true"></i> <?= Lang::e('ui.scenes.prev') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-scene-play aria-pressed="false"><i class="bi bi-play-fill" aria-hidden="true"></i> <?= Lang::e('ui.scenes.play') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-scene-next><?= Lang::e('ui.scenes.next') ?> <i class="bi bi-chevron-right" aria-hidden="true"></i></button>
        <button type="button" class="btn-line btn-sm-cc" data-scene-record aria-pressed="false" title="<?= Lang::e('ui.scenes.record.title') ?>"><i class="bi bi-camera-reels" aria-hidden="true"></i> <?= Lang::e('ui.scenes.record') ?></button>
      </div>
    </section>
  </aside>

  <footer class="mc-status" aria-label="<?= Lang::e('ui.status.aria') ?>">
    <span class="mc-tip" data-tip aria-live="polite"></span>
    <span class="mc-msg" data-msg aria-live="polite"></span>
    <form class="mc-vcb" data-vcb-form autocomplete="off">
      <label for="mc-vcb" class="mc-vcb-label" data-vcb-label><?= Lang::e('ui.vcb') ?></label>
      <input type="text" id="mc-vcb" class="mc-vcb-input" data-vcb spellcheck="false" autocapitalize="off" inputmode="text" data-numpad data-numpad-abc="event" data-numpad-keys="x , &#39; &quot;" data-numpad-units="mm cm m">
      <button type="button" class="mc-toggle mc-vcb-kbd btn-line btn-xs-cc" data-vcb-kbd aria-pressed="false" title="<?= Lang::e('ui.vcb.kbd.title') ?>" hidden><?= Lang::e('ui.vcb.kbd') ?></button>
    </form>
    <label class="visually-hidden" for="mc-engine"><?= Lang::e('engine.pick') ?></label>
    <select id="mc-engine" class="mc-select mc-units" data-mc-engine title="<?= Lang::e('engine.pick') ?>" hidden></select>
    <label class="visually-hidden" for="mc-keys"><?= Lang::e('ui.keys') ?></label>
    <select id="mc-keys" class="mc-select mc-units" data-mc-keys title="<?= Lang::e('ui.keys.title') ?>">
      <option value="sketchup"><?= Lang::e('ui.keys.sketchup') ?></option>
      <option value="blender"><?= Lang::e('ui.keys.blender') ?></option>
    </select>
    <button type="button" class="mc-toggle btn-line btn-xs-cc" data-mc-toggle="snap" aria-pressed="true" title="<?= Lang::e('ui.snap.title') ?>"><?= Lang::e('ui.snap') ?></button>
    <button type="button" class="mc-toggle btn-line btn-xs-cc" data-mc-toggle="collide" aria-pressed="true" title="<?= Lang::e('ui.collide.title') ?>"><?= Lang::e('ui.collide') ?></button>
    <label class="visually-hidden" for="mc-units"><?= Lang::e('ui.units') ?></label>
    <select id="mc-units" class="mc-select mc-units" data-units>
      <optgroup label="<?= Lang::e('ui.units.imperial') ?>">
        <option value="ft-in"><?= Lang::e('ui.units.ftin') ?></option>
        <option value="in">in</option><?php /* i18n-ignore: a unit symbol */ ?>
        <option value="ft">ft</option><?php /* i18n-ignore: a unit symbol */ ?>
        <option value="yd">yd</option><?php /* i18n-ignore: a unit symbol */ ?>
        <option value="mi">mi</option><?php /* i18n-ignore: a unit symbol */ ?>
        <option value="mil">mil</option><?php /* i18n-ignore: a unit symbol */ ?>
      </optgroup>
      <optgroup label="<?= Lang::e('ui.units.metric') ?>">
        <option value="um">µm</option><?php /* i18n-ignore: a unit symbol */ ?>
        <option value="mm">mm</option><?php /* i18n-ignore: a unit symbol */ ?>
        <option value="cm">cm</option><?php /* i18n-ignore: a unit symbol */ ?>
        <option value="m">m</option><?php /* i18n-ignore: a unit symbol */ ?>
        <option value="km">km</option><?php /* i18n-ignore: a unit symbol */ ?>
      </optgroup>
    </select>
  </footer>
</main>
