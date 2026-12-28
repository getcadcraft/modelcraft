<?php
// SPDX-License-Identifier: Apache-2.0
/**
 * settings.inc — ModelCraft's own panel of the Settings dialog (core/components/app-settings.inc includes it,
 * as the "ModelCraft" tab). modelcraft.js reads and stores the fields (localStorage modelcraft.settings) and
 * resets them on "cc-settings-reset".
 *   keys      Push-pull style (default) / Modeler style (stored "sketchup" / "blender"): shortcut keys and mouse buttons
 *   scroll    auto (default) / mouse (the wheel zooms) / trackpad (two fingers orbit, Shift pans, pinch zooms)
 *   touch2    two fingers pan (default; three orbit) / two fingers orbit (three pan); both pinch-zoom
 *   snap      snap to points, edges and axes (default on; also the Snap button in the status bar)
 *   collide   solids stop where they touch instead of passing through (default on; also the status bar button)
 *   corner    corner indicator: view cube (default) / axis icon / none
 *   cursor    crosshair + pick box size, as CadCraft's: small / medium (default) / large / full screen (cursor-mc.js)
 *   (own key) Offset crosshair for fingers: localStorage modelcraft.touchCrosshair (touch-crosshair-ui.js), off at the start
 *   orbitAt   orbit about the model point under the cursor ('cursor', default) / the view centre ('centre'); orbitSpeed, panSpeed 0.25–3
 *   (no key) Rendering › Your machine: read-only, filled by compute-mc.js (0.7 CU.1)
 *   bed       3D printer bed for Check for 3D printing: '' (not set, default) / 180 / 220 / 256 / 300 (printprep.js BEDS) /
 *             custom (Enter your own: bedOwn [width, depth, height] mm, each 10–5000)
 *   newGrid   the ground grid in new models (FX.1194; on at the start)
 *   (own key) New models: localStorage modelcraft.template (0.7.1 71.13, model-info.js); File › Model › Preferences… opens this tab
 *   stepMm    STEP files stay in millimeters instead of the model's unit (step-unit.js, MW.1740; off at the start)
 * Product names here only describe whose controls these resemble (nominative, plain text).
 */
?>
<fieldset data-sec-group="keys" data-sec-group-label="<?= Lang::e('set.group.keys') ?>" class="shell-set" data-mc-settings>
  <legend><?= Lang::e('set.controls') ?></legend>
  <div class="shell-seg mc-set-seg2" role="radiogroup" aria-label="<?= Lang::e('set.controls') ?>">
    <label><input type="radio" name="mcKeys" value="sketchup"> <i class="bi bi-box" aria-hidden="true"></i> <?= Lang::e('set.controls.sketchup') ?></label>
    <label><input type="radio" name="mcKeys" value="blender"> <i class="bi bi-badge-3d" aria-hidden="true"></i> <?= Lang::e('set.controls.blender') ?></label>
  </div>
  <p class="shell-hint-text" data-mc-keys-hint></p>
</fieldset>
<fieldset data-sec-group="pointer" data-sec-group-label="<?= Lang::e('set.group.pointer') ?>" class="shell-set">
  <legend><?= Lang::e('set.scroll') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.scroll') ?>">
    <label><input type="radio" name="mcScroll" value="auto"> <i class="bi bi-magic" aria-hidden="true"></i> <?= Lang::e('set.scroll.auto') ?></label>
    <label><input type="radio" name="mcScroll" value="mouse"> <i class="bi bi-mouse" aria-hidden="true"></i> <?= Lang::e('set.scroll.mouse') ?></label>
    <label><input type="radio" name="mcScroll" value="trackpad"> <i class="bi bi-hand-index" aria-hidden="true"></i> <?= Lang::e('set.scroll.trackpad') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.scroll.hint') ?></p>
</fieldset>
<fieldset data-sec-group="pointer" class="shell-set">
  <legend><?= Lang::e('set.touch2') ?></legend>
  <div class="shell-seg mc-set-seg2" role="radiogroup" aria-label="<?= Lang::e('set.touch2') ?>">
    <label><input type="radio" name="mcTouch2" value="pan"> <i class="bi bi-arrows-move" aria-hidden="true"></i> <?= Lang::e('set.touch2.pan') ?></label>
    <label><input type="radio" name="mcTouch2" value="orbit"> <i class="bi bi-arrow-repeat" aria-hidden="true"></i> <?= Lang::e('set.touch2.orbit') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.touch2.hint') ?></p>
</fieldset>
<?php /* 0.7.1 MC-ORBIT-CURSOR: orbit about the point under the cursor (on by default) and the orbit / pan speeds (0.25–3, 1 = as before) */ ?>
<fieldset data-sec-group="pointer" class="shell-set">
  <legend><?= Lang::e('set.nav') ?></legend>
  <label class="shell-check"><input type="checkbox" name="mcOrbitAt"> <?= Lang::e('set.nav.cursor') ?></label>
  <label class="shell-check"><input type="checkbox" name="mcOrbitSel"> <?= Lang::e('set.nav.selection') ?></label>
  <div class="shell-row"><?php /* MW.1782: how a drag turns the view */ ?>
    <label for="mc-set-orbit-style"><?= Lang::e('mw1782.style') ?></label>
    <select id="mc-set-orbit-style" name="mcOrbitStyle" class="field-cc">
      <option value="upright"><?= Lang::e('mw1782.style.upright') ?></option>
      <option value="free"><?= Lang::e('mw1782.style.free') ?></option>
      <option value="vertical"><?= Lang::e('mw1782.style.vertical') ?></option>
    </select>
  </div>
  <p class="shell-hint-text"><?= Lang::e('mw1782.style.hint') ?></p>
  <div class="shell-row">
    <label for="mc-set-orbit-speed"><?= Lang::e('set.nav.orbit_speed') ?></label>
    <span class="shell-range"><input type="range" id="mc-set-orbit-speed" name="mcOrbitSpeed" min="0.25" max="3" step="0.25"><output for="mc-set-orbit-speed" class="tabular" data-mc-out="orbitSpeed"></output></span>
  </div>
  <div class="shell-row"><?php /* MW.1692: English until a translation run adds the keys */ ?>
    <label for="mc-set-fine-step"><?= Lang::has('set.nav.fine_step') ? Lang::e('set.nav.fine_step') : 'Fine turn step (degrees)' ?></label>
    <input type="number" id="mc-set-fine-step" name="mcFineStep" min="0.1" max="5" step="0.1" inputmode="decimal" class="field-cc">
  </div>
  <p class="shell-hint-text"><?= Lang::has('set.nav.fine_step_hint') ? Lang::e('set.nav.fine_step_hint') : 'Alt with an arrow key turns the view by this much, whatever the orbit speed; held, the view keeps turning.' ?></p>
  <div class="shell-row">
    <label for="mc-set-pan-speed"><?= Lang::e('set.nav.pan_speed') ?></label>
    <span class="shell-range"><input type="range" id="mc-set-pan-speed" name="mcPanSpeed" min="0.25" max="3" step="0.25"><output for="mc-set-pan-speed" class="tabular" data-mc-out="panSpeed"></output></span>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.nav.hint') ?></p>
</fieldset>
<fieldset data-sec-group="pointer" class="shell-set">
  <legend><?= Lang::e('set.cursor') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.cursor_size') ?>">
    <label><input type="radio" name="mcCursor" value="small"> <i class="bi bi-plus" aria-hidden="true"></i> <?= Lang::e('set.small') ?></label>
    <label><input type="radio" name="mcCursor" value="medium"> <i class="bi bi-plus-lg" aria-hidden="true"></i> <?= Lang::e('set.medium') ?></label>
    <label><input type="radio" name="mcCursor" value="large"> <i class="bi bi-crosshair" aria-hidden="true"></i> <?= Lang::e('set.large') ?></label>
    <label><input type="radio" name="mcCursor" value="full"> <i class="bi bi-border-inner" aria-hidden="true"></i> <?= Lang::e('set.full_screen') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.crosshair_pick_box_drawing') ?></p>
</fieldset>
<fieldset data-sec-group="pointer" class="shell-set" data-numpad-set>
  <legend><?= Lang::e('numpad.set.legend') ?></legend>
  <select class="select-cc" data-cc-numpad aria-label="<?= Lang::e('numpad.set.legend') ?>">
    <option value="auto"><?= Lang::e('numpad.set.auto') ?></option>
    <option value="always"><?= Lang::e('numpad.set.always') ?></option>
    <option value="never"><?= Lang::e('numpad.set.never') ?></option>
  </select>
  <p class="shell-hint-text"><?= Lang::e('numpad.set.hint') ?></p>
</fieldset>
<fieldset data-sec-group="pointer" class="shell-set" data-touch-crosshair-set>
  <legend><?= Lang::e('touchx.set.legend') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('touchx.set.legend') ?>">
    <label><input type="radio" name="ccTouchx" value="auto"> <i class="bi bi-magic" aria-hidden="true"></i> <?= Lang::e('touchx.set.auto') ?></label>
    <label><input type="radio" name="ccTouchx" value="on"> <i class="bi bi-hand-index" aria-hidden="true"></i> <?= Lang::e('touchx.set.on') ?></label>
    <label><input type="radio" name="ccTouchx" value="off"> <i class="bi bi-x-lg" aria-hidden="true"></i> <?= Lang::e('touchx.set.off') ?></label>
  </div>
  <div class="shell-seg mc-set-seg2" role="radiogroup" aria-label="<?= Lang::e('touchx.set.side') ?>">
    <label><input type="radio" name="ccTouchxSide" value="left"> <i class="bi bi-arrow-up-left" aria-hidden="true"></i> <?= Lang::e('touchx.set.side.left') ?></label>
    <label><input type="radio" name="ccTouchxSide" value="right"> <i class="bi bi-arrow-up-right" aria-hidden="true"></i> <?= Lang::e('touchx.set.side.right') ?></label>
  </div>
  <label class="d-flex align-items-center gap-2"><span><?= Lang::e('touchx.set.distance') ?></span>
    <input type="range" class="form-range" name="ccTouchxDistance" min="24" max="240" step="4" value="72" style="max-width: 14rem">
    <output data-touch-crosshair-distance></output></label>
  <p class="shell-hint-text"><?= Lang::e('touchx.set.hint') ?></p>
</fieldset>
<fieldset data-sec-group="pointer" class="shell-set">
  <legend><?= Lang::e('set.snap') ?></legend>
  <label class="shell-check"><input type="checkbox" name="mcSnap"> <?= Lang::e('set.snap.snap') ?></label>
  <label class="shell-check"><input type="checkbox" name="mcCollide"> <?= Lang::e('set.snap.collide') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.snap.hint') ?></p>
  <label class="shell-check"><input type="checkbox" name="mcCatchSides"> <?= Lang::e('set.snap.catchsides') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.snap.catchsides.hint') ?></p>
</fieldset>
<?php /* 0.14 MW.212: a typed 3x or /3 after copying one group or component keeps an Array modifier instead of separate copies (off at the start) */ ?>
<fieldset data-sec-group="pointer" class="shell-set">
  <legend><?= Lang::e('set.arrays') ?></legend>
  <label class="shell-check"><input type="checkbox" name="mcLiveArrays"> <?= Lang::e('set.arrays.live') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.arrays.hint') ?></p>
</fieldset>
<?php /* owner 2026-12-12: entering a size box selects its content (on at the start) */ ?>
<fieldset data-sec-group="pointer" class="shell-set">
  <legend><?= Lang::e('set.sizesel') ?></legend>
  <label class="shell-check"><input type="checkbox" name="mcSelectSize"> <?= Lang::e('set.sizesel.on') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.sizesel.hint') ?></p>
</fieldset>
<?php /* MW.1746: a decimal comma typed in a size box, in a language that writes one (on at the start) */ ?>
<fieldset data-sec-group="pointer" class="shell-set">
  <legend><?= Lang::e('set.typing') ?></legend>
  <label class="shell-check"><input type="checkbox" name="mcDecimalComma"> <?= Lang::e('set.typing.comma') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.typing.hint') ?></p>
</fieldset>
<?php /* MW.716: heavy objects that are small on screen are drawn with simpler copies (view-lod-mc.js) */ ?>
<fieldset data-sec-group="keys" class="shell-set" data-mc-view-lod>
  <legend><?= Lang::e('set.viewlod') ?></legend>
  <label><?= Lang::e('set.viewlod.mode') ?>
    <select class="select-cc" name="mcViewLod">
      <option value="off"><?= Lang::e('set.viewlod.off') ?></option>
      <option value="fine"><?= Lang::e('set.viewlod.fine') ?></option>
      <option value="balanced" selected><?= Lang::e('set.viewlod.balanced') ?></option>
      <option value="fast"><?= Lang::e('set.viewlod.fast') ?></option>
    </select></label>
  <p class="shell-hint-text"><?= Lang::e('set.viewlod.hint') ?></p>
</fieldset>
<?php /* 0.14 MW.512: a file with more triangles than the limit asks whether to reduce it (or always does, or never) */ ?>
<fieldset data-sec-group="keys" class="shell-set" data-mc-reduce>
  <legend><?= Lang::e('set.reduce') ?></legend>
  <label><?= Lang::e('set.reduce.limit') ?> <input type="number" class="field-cc" name="mcReduceLimit" min="0" max="1000000000" step="1000"></label>
  <label><?= Lang::e('set.reduce.mode') ?>
    <select class="select-cc" name="mcReduceMode">
      <option value="ask"><?= Lang::e('set.reduce.mode.ask') ?></option>
      <option value="keep"><?= Lang::e('set.reduce.mode.keep') ?></option>
      <option value="reduce"><?= Lang::e('set.reduce.mode.reduce') ?></option>
    </select></label>
  <label><?= Lang::e('set.reduce.share') ?> <input type="number" class="field-cc" name="mcReduceShare" min="1" max="99" step="1"></label>
  <p class="shell-hint-text"><?= Lang::e('set.reduce.hint') ?></p>
</fieldset>
<?php /* 0.14 MW.480: the Modeler's view keys on the digits above the letters (shown with the Modeler keys; off at the start) */ ?>
<fieldset data-sec-group="keys" class="shell-set" hidden>
  <legend><?= Lang::e('set.viewsrow') ?></legend>
  <label class="shell-check"><input type="checkbox" name="mcViewsRow"> <?= Lang::e('set.viewsrow.on') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.viewsrow.hint') ?></p>
</fieldset>
<fieldset data-sec-group="screen" data-sec-group-label="<?= Lang::e('set.group.screen') ?>" class="shell-set">
  <legend><?= Lang::e('set.corner') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.corner') ?>">
    <label><input type="radio" name="mcCorner" value="cube"> <i class="bi bi-box" aria-hidden="true"></i> <?= Lang::e('set.corner.cube') ?></label>
    <label><input type="radio" name="mcCorner" value="axes"> <i class="bi bi-arrows-move" aria-hidden="true"></i> <?= Lang::e('set.corner.axes') ?></label>
    <label><input type="radio" name="mcCorner" value="none"> <i class="bi bi-slash-circle" aria-hidden="true"></i> <?= Lang::e('set.corner.none') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.corner.hint') ?></p>
</fieldset>
<?php /* MW.1729: view-lights-ui.js fills this; modelcraft.js stores it (lights3d) */ ?>
<fieldset data-sec-group="screen" class="shell-set" data-mc-lights>
  <legend><?= Lang::has('mw1729.look') ? Lang::e('mw1729.look') : '3D look' ?></legend>
  <div data-view-lights></div>
</fieldset>
<?php /* 0.7 CU.1 (session compute): what this machine can render with; compute-mc.js fills it from compute/probe.js */ ?>
<?php /* MW.1551: modelcraft.js fills and stores this */ ?>
<fieldset data-sec-group="screen" class="shell-set">
  <legend><?= Lang::e('mw1551.title') ?></legend>
  <span class="shell-range"><input type="range" id="mc-set-grid-below" name="mcGridBelow" min="0" max="100" step="5" aria-label="<?= Lang::e('mw1551.title') ?>"><output for="mc-set-grid-below" class="tabular" data-mc-gridbelow-out></output></span>
  <p class="shell-hint-text"><?= Lang::e('mw1551.hint') ?></p>
</fieldset>
<fieldset data-sec-group="screen" class="shell-set" data-compute-set>
  <legend><?= Lang::e('compute.set.title') ?></legend>
  <p class="shell-hint-text"><strong><?= Lang::e('compute.card.title') ?></strong><br><?= Lang::e('compute.card.lede') ?></p>
  <div data-compute-card><p class="shell-hint-text"><?= Lang::e('compute.card.wait') ?></p></div>
  <?php /* 0.7 CU.7: other computers on the network — filled only inside CadCraft Studio, which can find them (lan-ui.js) */ ?>
  <div data-compute-lan hidden></div>
</fieldset>
<?php /* 0.7: the first-model tour (the guided first model, 0.6 LC.21): again now, and whether it starts by itself the first time */ ?>
<fieldset data-sec-group="help" data-sec-group-label="<?= Lang::e('set.group.help') ?>" class="shell-set">
  <legend><?= Lang::e('set.tour') ?></legend>
  <p><button type="button" class="btn-line btn-sm-cc" data-set-tour><?= Lang::e('set.tour.again') ?></button></p>
  <p class="shell-hint-text"><?= Lang::e('set.tour.hint') ?></p>
  <label class="shell-check"><input type="checkbox" name="mcTourAuto" data-tour-auto> <?= Lang::e('set.tour.auto') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.tour.auto.hint') ?></p>
</fieldset>
<?php /* AI assistants and scripts (0.4 part 2 X.7, session agents): host.js fills this with Settings › Assistants (off by default) */ ?>
<div data-sec-group="help" data-assistants-settings></div>
<?php /* 0.7.1 71.13: New models start from the open model's units, display and location (localStorage modelcraft.template; model-info.js) */ ?>
<fieldset data-sec-group="files" data-sec-group-label="<?= Lang::e('set.group.files') ?>" class="shell-set" data-mc-template>
  <legend><?= Lang::e('set.newmodels') ?></legend>
  <p class="shell-hint-text" data-mc-template-state></p>
  <p class="shell-btns">
    <button type="button" class="btn-line btn-sm-cc" data-mc-template-save><?= Lang::e('set.newmodels.save') ?></button>
    <button type="button" class="btn-line btn-sm-cc" data-mc-template-clear><?= Lang::e('set.newmodels.clear') ?></button>
  </p>
  <p class="shell-hint-text"><?= Lang::e('set.newmodels.hint') ?></p>
  <label class="shell-check"><input type="checkbox" name="mcNewGrid"> <?= Lang::e('set.newmodels.grid') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.newmodels.grid.hint') ?></p>
</fieldset>
<fieldset data-sec-group="files" class="shell-set">
  <legend><?= Lang::e('set.printbed') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.printbed') ?>">
    <?php foreach (['', '180', '220', '256', '300', 'custom'] as $__b): /* printprep.js BEDS: sizes only */ ?>
      <label><input type="radio" name="mcBed" value="<?= e($__b) ?>"> <?= Lang::e('set.printbed.' . ($__b === '' ? 'none' : $__b)) ?></label>
    <?php endforeach; ?>
  </div>
  <div class="mc-set-bed" role="group" aria-label="<?= Lang::e('set.printbed.custom') ?>" data-mc-bed-own hidden>
    <?php foreach (['width', 'depth', 'height'] as $__k): ?>
      <label><?= Lang::e('set.printbed.' . $__k) ?> <input type="number" class="field-cc" name="mcBedOwn" min="10" max="5000" step="any" inputmode="decimal"></label>
    <?php endforeach; ?>
  </div>
  <p class="shell-hint-text" role="alert" data-mc-bed-bad hidden><?= Lang::e('set.printbed.bad') ?></p>
  <p class="shell-hint-text"><?= Lang::e('set.printbed.hint') ?></p>
</fieldset>
<?php /* MW.1740: the unit of exported STEP files (step-unit.js) */ ?>
<fieldset data-sec-group="files" class="shell-set">
  <legend><?= Lang::e('set.stepmm') ?></legend>
  <label class="shell-check"><input type="checkbox" name="mcStepMm"> <?= Lang::e('set.stepmm.on') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.stepmm.hint') ?></p>
</fieldset>
