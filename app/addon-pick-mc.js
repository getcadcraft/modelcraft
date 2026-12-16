// SPDX-License-Identifier: Apache-2.0
/**
 * addon-pick-mc.js — one click on the model for an add-on (add-on API 1.7 `api.model.pickPoint`, 0.14 MW.507). A view tool of its own: the next click on the model
 * answers with the point (snapped as the drawing tools snap) and the face's direction towards the viewer, then the Select tool comes back. Esc, Enter, the
 * signal, another pick or another tool end it with null. Loaded by modelcraft.js the first time an add-on asks.
 */
import { Tool, registerTool } from './tools.js';
import { infer } from './infer.js';

class AddonPickTool extends Tool {
  constructor(T, name, arg) { super(T, name); this.answer = arg?.answer || null; this.prompt = arg?.prompt || ''; }
  get hint() { return this.prompt; }
  /** The answer is given once. */
  end(hit) { const a = this.answer; this.answer = null; a?.(hit); }
  /** The point under the pointer on the model, and the direction of the face there; null off the model. */
  spot(ev) {
    let r = this.T.snap(ev);
    if (!r.face) {   // snapped to something beside the face (the ground, a lone edge): take the face the ray meets
      const hit = infer(this.h.scene(), this.h.cam, ev.x, ev.y, { snap: false, axes: this.T.axes(), ...this.T.groundOpts() });
      if (hit.face) r = hit; else if (r.kind !== 'endpoint' && r.kind !== 'midpoint' && r.kind !== 'edge') return null;
    }
    let n = r.face?.n || null;
    if (n) {
      const ray = this.h.cam.ray(ev.x, ev.y);
      if (n[0] * ray.d[0] + n[1] * ray.d[1] + n[2] * ray.d[2] > 0) n = [-n[0], -n[1], -n[2]];
    }
    return { r, n };
  }
  move(ev) { const s = this.spot(ev); this.h.overlay(s ? { marker: this.marker(s.r), tip: s.r.tip } : null); }
  up(ev) {
    if (ev.dragged) return;
    const s = this.spot(ev);
    if (!s) return;   // beside the model: go on waiting
    this.end({ point: s.r.p.map((v) => v * 1000), normal: s.n ? [...s.n] : null });   // the kernel is in meters, add-ons speak millimeters
    this.T.set('select');
  }
  finish() { this.end(null); this.T.set('select'); return true; }
  escapeStep() { return this.finish(); }
  key(k) { return k === 'Enter' ? this.finish() : false; }
  cancel() { this.end(null); }
}
registerTool('addonpick', AddonPickTool);

/** Ask `tools` for one click → Promise<{ point, normal } | null>. */
export function pickOnModel(tools, { prompt = '', signal = null } = {}) {
  return new Promise((resolve) => {
    if (signal?.aborted) { resolve(null); return; }
    let done = false;
    const stop = () => { if (!done && tools.tool === tool) tools.set('select'); };
    const answer = (hit) => { done = true; signal?.removeEventListener('abort', stop); window.removeEventListener('keydown', enter, true); resolve(hit); };
    const enter = (e) => {
      if (e.key !== 'Enter' || e.target?.closest?.('button, input, select, textarea, a[href], summary') || tools.tool !== tool) return;
      e.preventDefault(); e.stopPropagation(); tool.finish();
    };
    const tool = tools.set('addonpick', { answer, prompt });
    signal?.addEventListener('abort', stop);
    window.addEventListener('keydown', enter, true);
  });
}
