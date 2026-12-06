/* SPDX-License-Identifier: Apache-2.0 */
/**
 * speed-meter.js: the numbers behind the Speed meter in the 3D view (0.13 MW.117). No DOM, no three.js.
 *
 *   const m = Meter();
 *   m.frame(tStart, tEnd)     once per drawn frame (milliseconds, performance.now()); the view draws only when asked, so there is no
 *                             steady loop: frames come while the person orbits or edits, and stop when they stop
 *   m.read(now)               → { state: 'drawing' | 'resting', fps, frameMs, worstMs, graph: [ms…] }
 *   m.reset()
 *   memoryEstimate({ geometries, textures })   → { geometryBytes, textureBytes, total }
 *   bytesText(n, t?)          → "12.4 MB" (t(key, {n}) from the language file; English words when t is missing)
 *
 * Frames belong to one run when their starts are less than RUN_GAP (250 ms) apart. fps is the rate over the last second of the run
 * (frames − 1 over the time they span, so a run younger than a second is not under-counted); a run of one frame has no rate.
 * When the last frame ended more than REST_AFTER (500 ms) ago the state is 'resting' and fps and frameMs are null: the view is
 * idle, which is not 0 frames per second. frameMs = the gap between the starts of the last two frames of the run. worstMs = the
 * longest of the last 5 s (a gap in a run, or the time one draw itself took). graph = the gaps of the last 10 s, at most 300.
 *
 * memoryEstimate counts what the model's buffers and textures hold: attributes count × itemSize × bytesPerElement, the index
 * indexCount × indexBytes, a texture width × height × bytesPerPixel (× 4/3 with mipmaps). It is an estimate of the page's data, not
 * what the graphics card uses (a browser does not say).
 */
export const RUN_GAP = 250, REST_AFTER = 500, WORST_SPAN = 5000, GRAPH_SPAN = 10000, GRAPH_MAX = 300;

export function Meter() {
  let frames = [];   // { s, e, gap } gap = ms since the previous start inside the same run, else null
  const prune = (now) => { const cut = now - GRAPH_SPAN - 1000; if (frames.length && frames[0].e < cut) frames = frames.filter((f) => f.e >= cut); };
  return {
    frame(tStart, tEnd) {
      if (!Number.isFinite(tStart) || !Number.isFinite(tEnd)) return;
      const last = frames[frames.length - 1];
      const gap = last && tStart - last.s >= 0 && tStart - last.s < RUN_GAP ? tStart - last.s : null;
      frames.push({ s: tStart, e: Math.max(tEnd, tStart), gap });
      prune(tEnd);
    },
    reset() { frames = []; },
    read(now) {
      const out = { state: 'resting', fps: null, frameMs: null, worstMs: 0, graph: [] };
      let worst = 0;
      const graph = [];
      for (const f of frames) {
        if (f.e > now) continue;
        if (now - f.e <= WORST_SPAN) worst = Math.max(worst, f.e - f.s, f.gap ?? 0);
        if (f.gap != null && now - f.e <= GRAPH_SPAN) graph.push(f.gap);
      }
      out.worstMs = worst;
      out.graph = graph.length > GRAPH_MAX ? graph.slice(graph.length - GRAPH_MAX) : graph;
      let i = frames.length - 1;
      while (i >= 0 && frames[i].e > now) i--;
      if (i < 0 || now - frames[i].e > REST_AFTER) return out;
      const lastF = frames[i];
      if (lastF.gap == null) return out;   // one frame alone: nothing to measure yet
      // walk back through the run, within the last second
      let n = 1, first = lastF, j = i;
      while (j > 0 && frames[j].gap != null && lastF.s - frames[j - 1].s < 1000) { j--; n++; first = frames[j]; }
      const span = lastF.s - first.s;
      out.state = 'drawing';
      out.fps = span > 0 ? Math.round((n - 1) / span * 10000) / 10 : null;
      out.frameMs = lastF.gap;
      return out;
    },
  };
}

/** → { geometryBytes, textureBytes, total }; bad or missing figures count as 0. */
export function memoryEstimate({ geometries = [], textures = [] } = {}) {
  const num = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
  let geometryBytes = 0, textureBytes = 0;
  for (const g of geometries) {
    for (const a of g.attributes || []) geometryBytes += num(a.count) * num(a.itemSize) * num(a.bytesPerElement);
    geometryBytes += num(g.indexCount) * num(g.indexBytes);
  }
  for (const x of textures) {
    const b = num(x.width) * num(x.height) * num(x.bytesPerPixel);
    textureBytes += x.mipmaps ? b * 4 / 3 : b;
  }
  textureBytes = Math.round(textureBytes);
  return { geometryBytes, textureBytes, total: geometryBytes + textureBytes };
}

const UNITS = [['speed.meter.unit.gb', 'GB', 1e9], ['speed.meter.unit.mb', 'MB', 1e6], ['speed.meter.unit.kb', 'KB', 1e3], ['speed.meter.unit.b', 'B', 1]];
/** 12400000 → "12.4 MB" (decimal units: 1 MB = 1,000,000 bytes). */
export function bytesText(n, t) {
  const v = Number.isFinite(n) && n > 0 ? n : 0;
  const [key, word, size] = UNITS.find((u) => v >= u[2]) || UNITS[3];
  const x = v / size;
  const s = size === 1 ? String(Math.round(x)) : new Intl.NumberFormat(undefined, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(x);
  return t ? t(key, { n: s }) : `${s} ${word}`;
}
