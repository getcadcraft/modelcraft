/* SPDX-License-Identifier: Apache-2.0 */
/**
 * four-views-gl.js: Four views in one picture (0.14 MW.282): the drawing. The figures are four-views.js. Each of the four views is
 * drawn by the page's own renderer into an off-screen target three times: the colors, then the depth and surface direction of
 * the same view; four-views.js turns those into soft corner shading and an outline, and the four are laid out on one canvas with
 * their names and scale bars. Nothing in the model or the page's view changes (the renderer's size, target and the scene's flags
 * are put back, also when something fails).
 *
 *   makeFourViews({view, model, t, formatLength, opts, progress}) → Promise<{canvas, blob(), width, height, seconds, software, covered}>
 *       opts = {size: 0..2, background: 'white' | 'view' | 'clear', names, scaleBar, look: 'materials' | 'clay', corner, persp}
 *   isSoftwareRenderer(renderer) → true when the page draws with no graphics card
 */
import * as THREE from 'three';
import { Camera } from './camera.js';
import { invert } from './vec.js';
import { planViews, shadeView, SIZES, niceLength, usable } from './four-views.js';

const CLAY = '#d9d4ca';
const IMPERIAL = new Set(['in', 'ft', 'ft-in', 'yd', 'mi', 'mil']);

export function isSoftwareRenderer(renderer) {
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    return /swiftshader|llvmpipe|software|basic render|softpipe|mesa offscreen/i.test(name);
  } catch { return false; }
}

const DEPTH = {
  uniforms: { uZmin: { value: 0 }, uRange: { value: 1 }, uOrtho: { value: 0 } },
  vertexShader: `varying float vZ; varying vec3 vN; varying vec3 vP;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; vP = mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uZmin; uniform float uRange; uniform float uOrtho; varying float vZ; varying vec3 vN; varying vec3 vP;
void main() {
  float d = clamp((vZ - uZmin) / uRange, 0.0, 0.9999);
  float v = floor(d * 65535.0 + 0.5);
  float hi = floor(v / 256.0); float lo = v - hi * 256.0;
  vec3 n = normalize(vN);
  vec3 ray = uOrtho > 0.5 ? vec3(0.0, 0.0, -1.0) : normalize(vP);
  if (dot(n, ray) > 0.0) n = -n;
  gl_FragColor = vec4(hi / 255.0, lo / 255.0, n.x * 0.5 + 0.5, n.y * 0.5 + 0.5);
}`,
};

const tick = () => new Promise((r) => setTimeout(r, 0));

export async function makeFourViews({ view, model, t, formatLength, opts = {}, progress = () => {} }) {
  const t0 = performance.now();
  const bb = model.bbox();
  if (!usable(bb)) throw new Error(t('fv.err.empty'));
  const [W, H] = SIZES[Math.max(0, Math.min(SIZES.length - 1, opts.size | 0))];
  const plan = planViews(bb, { width: W, height: H, corner: opts.corner, persp: opts.persp !== false, names: opts.names !== false, scaleBar: opts.scaleBar !== false });
  const imperial = IMPERIAL.has(model.units);
  const r = view.renderer, scene = view.scene;
  const saved = { target: r.getRenderTarget(), over: scene.overrideMaterial, bg: scene.background, clear: r.getClearColor(new THREE.Color()), alpha: r.getClearAlpha(), hidden: [], swapped: null };
  const hide = (o) => { if (o && o.visible) { saved.hidden.push(o); o.visible = false; } };
  const out = document.createElement('canvas');
  out.width = plan.width; out.height = plan.height;
  const g = out.getContext('2d');
  const bgView = view.c?.bg || '#f3f6f8';
  let covered = 0;
  try {
    // what a picture never shows: the ground and its shadow, axes, guides, selection, what Paste carries, edge lines and points
    for (const o of [view.ground, view.extras, view.curveGroup, view.editGroup, view.ghost]) hide(o);
    if (view.style.mode !== 'shaded') { saved.swapped = view.styledRoot('shaded'); view.root.visible = false; scene.add(saved.swapped); }
    const roots = [view.root, saved.swapped].filter(Boolean);
    for (const root of roots) root.traverse((o) => { if (o.isLine || o.isPoints) hide(o); });
    scene.background = new THREE.Color(1, 1, 1);
    r.setClearColor(0xffffff, 1);
    const clayMat = opts.look === 'clay' ? new THREE.MeshLambertMaterial({ color: CLAY, side: THREE.DoubleSide }) : null;
    const depthMat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(DEPTH.uniforms), vertexShader: DEPTH.vertexShader, fragmentShader: DEPTH.fragmentShader, side: THREE.DoubleSide });
    const tc = new THREE.Camera();
    tc.matrixAutoUpdate = false;
    const draw = (json, w, h, near, far, rt) => {
      const sc = new Camera();
      sc.set(json); sc.setSize(w, h); sc.near = near; sc.far = far;
      tc.matrix.fromArray(invert(sc.view()));
      tc.matrixWorldNeedsUpdate = true;
      tc.updateMatrixWorld(true);
      tc.projectionMatrix.fromArray(sc.proj());
      tc.projectionMatrixInverse.copy(tc.projectionMatrix).invert();
      r.setRenderTarget(rt);
      r.clear();
      r.render(scene, tc);
      return sc;
    };
    const read = (rt, w, h) => {
      const buf = new Uint8Array(w * h * 4);
      r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
      const flipped = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) flipped.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      return flipped;
    };
    // the background of the whole picture
    if (opts.background === 'white') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, plan.width, plan.height); }
    else if (opts.background === 'view') { g.fillStyle = bgView; g.fillRect(0, 0, plan.width, plan.height); }
    const dark = opts.background === 'view' && /^#(1|2|3)/i.test(bgView) ? '#e6ebf0' : '#17202b';
    for (const [k, c] of plan.cells.entries()) {
      progress(k + 1, plan.cells.length, t(('fv.name.' + c.id)));
      await tick();
      const { w, h } = c.box;
      const cr = plan.radius * 1.15, dist = Math.hypot(...c.cam.eye.map((v, i) => v - c.cam.target[i]));
      const zmin = Math.max(0, dist - cr), range = Math.max(2 * cr, 1e-6);
      // 1: the colors, smoothed by the card's own multisampling
      const rtc = new THREE.WebGLRenderTarget(w, h, { samples: 4, depthBuffer: true, stencilBuffer: false });
      rtc.texture.colorSpace = THREE.SRGBColorSpace;
      scene.overrideMaterial = clayMat;
      draw(c.cam, w, h, c.near, c.far, rtc);
      const color = read(rtc, w, h);
      rtc.dispose();
      // 2: the depth and the way the surface faces
      const rtd = new THREE.WebGLRenderTarget(w, h, { samples: 0, depthBuffer: true, stencilBuffer: false });
      depthMat.uniforms.uZmin.value = zmin; depthMat.uniforms.uRange.value = range; depthMat.uniforms.uOrtho.value = c.cam.persp ? 0 : 1;
      scene.overrideMaterial = depthMat;
      draw(c.cam, w, h, c.near, c.far, rtd);
      const packed = read(rtd, w, h);
      rtd.dispose();
      scene.overrideMaterial = null;
      await tick();
      // 3: the soft shading and the outline
      const res = shadeView({ color, packed, w, h, zmin, range, pxPerM: c.pxPerM, radius: plan.radius, persp: !!c.cam.persp, midZ: dist, line: Math.max(1, Math.round(Math.min(plan.width, plan.height) / 700)) });
      if (opts.raw === 'color') for (let i = 0; i < color.length; i++) res.rgba[i] = color[i];   // a check of the colors pass alone (not offered in the window)
      covered += res.covered;
      const tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      tmp.getContext('2d').putImageData(new ImageData(res.rgba, w, h), 0, 0);
      g.drawImage(tmp, c.box.x, c.box.y);
      // the name and the scale bar
      const fs = Math.max(12, Math.round(plan.height * 0.026));
      g.fillStyle = dark; g.strokeStyle = dark; g.textBaseline = 'top'; g.textAlign = 'left';
      // i18n-ignore-start: canvas font descriptions, not words
      if (c.label) { g.font = `600 ${fs}px sans-serif`; g.fillText(t('fv.name.' + c.id), c.label.x, c.label.y); }
      if (c.bar) {
        const len = niceLength(c.box.w * 0.3 / plan.scale, imperial), px = len * plan.scale, y = c.bar.y;
        g.lineWidth = Math.max(2, Math.round(plan.height / 600));
        g.beginPath(); g.moveTo(c.bar.x, y); g.lineTo(c.bar.x + px, y); g.moveTo(c.bar.x, y - fs * 0.3); g.lineTo(c.bar.x, y + fs * 0.3); g.moveTo(c.bar.x + px, y - fs * 0.3); g.lineTo(c.bar.x + px, y + fs * 0.3); g.stroke();
        g.font = `${Math.round(fs * 0.8)}px sans-serif`; g.fillText(formatLength(len, model.units), c.bar.x + px + fs * 0.4, y - fs * 0.4);
      }
      // i18n-ignore-end
    }
  } finally {
    scene.overrideMaterial = saved.over;
    scene.background = saved.bg;
    r.setRenderTarget(saved.target);
    r.setClearColor(saved.clear, saved.alpha);
    for (const o of saved.hidden) o.visible = true;
    if (saved.swapped) { scene.remove(saved.swapped); view.root.visible = true; }
    view.invalidate?.();
  }
  return {
    canvas: out, width: plan.width, height: plan.height, covered, software: isSoftwareRenderer(r), seconds: (performance.now() - t0) / 1000,
    blob: () => new Promise((ok, fail) => out.toBlob((b) => (b ? ok(b) : fail(new Error('toBlob'))), 'image/png')),   // i18n-ignore: a media type
    plan,
  };
}
